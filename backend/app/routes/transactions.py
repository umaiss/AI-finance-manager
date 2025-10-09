# backend/app/routes/transactions.py
import io
from typing import List, Dict, Any, Optional
import pandas as pd
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
import logging
from datetime import datetime, timezone

from app.services.categorizer import categorize_with_llm_enrichment_and_insights, get_categorization_stats
from app.services.llm_config import get_available_providers
from app.utils.csv_parser import parse_and_validate_csv
from app.services.metrics_service import metrics_service
from app.services.cost_controller import cost_controller
from app.services.redis_cache import merchant_cache

logger = logging.getLogger(__name__)

router = APIRouter()


class TransactionIn(BaseModel):
    date: str
    description: str
    amount: float
    currency: str


class CategorizeRequest(BaseModel):
    rows: List[TransactionIn] = Field(...)
    provider_name: Optional[str] = Field(default="OpenAI")
    model: Optional[str] = Field(default="gpt-3.5-turbo")
    use_llm: Optional[bool] = Field(default=True)
    generate_insights: Optional[bool] = Field(default=True)


class ProviderInfo(BaseModel):
    name: str
    model: str
    display_name: str


@router.post("/upload-csv")
async def upload_csv(file: UploadFile = File(...)):
    """
    Accept CSV file via multipart/form-data, parse & validate.
    Returns parsed rows (list of dicts) with metrics tracking.
    """
    start_time = metrics_service.start_processing_timer()
    
    try:
        contents = await file.read()
        try:
            df = pd.read_csv(io.BytesIO(contents))
        except Exception as e:
            metrics_service.log_error(
                "csv_parse_error",
                f"Unable to parse CSV: {e}",
                {"filename": file.filename, "file_size": len(contents)}
            )
            raise HTTPException(status_code=400, detail=f"Unable to parse CSV: {e}")

        valid_df = parse_and_validate_csv(df)  # may raise HTTPException on invalid
        rows = valid_df.to_dict(orient="records")
        
        # Record metrics
        processing_time = metrics_service.end_processing_timer(start_time)
        metrics_service.record_processing_metrics(
            total_rows=len(rows),
            unknown_rows=0,  # Not categorized yet
            categorized_rows=0,
            rule_based_categorized=0,
            llm_categorized=0,
            processing_time_ms=processing_time,
            batch_count=1,
            chunk_count=1
        )
        
        logger.info(f"CSV uploaded successfully: {len(rows)} rows processed in {processing_time:.2f}ms")
        
        return JSONResponse({
            "data": rows,
            "metrics": {
                "rows_processed": len(rows),
                "processing_time_ms": processing_time,
                "file_size_bytes": len(contents)
            }
        })
        
    except HTTPException:
        # Re-raise HTTP exceptions
        processing_time = metrics_service.end_processing_timer(start_time)
        metrics_service.record_system_request(success=False, processing_time_ms=processing_time)
        raise
    except Exception as e:
        # Log unexpected errors
        processing_time = metrics_service.end_processing_timer(start_time)
        metrics_service.log_error(
            "upload_error",
            f"Unexpected error during upload: {e}",
            {"filename": file.filename}
        )
        metrics_service.record_system_request(success=False, processing_time_ms=processing_time)
        raise HTTPException(status_code=500, detail=f"Internal server error: {e}")


@router.post("/categorize")
async def categorize(req: CategorizeRequest):
    """
    Enhanced categorization with LLM enrichment, cost controls, and metrics tracking.
    Accepts JSON body with rows (list of transactions) and LLM configuration.
    Returns categorized data + summary + statistics + cost analysis.
    """
    start_time = metrics_service.start_processing_timer()
    
    try:
        # Convert incoming rows to DataFrame
        try:
            df = pd.DataFrame([r.dict() for r in req.rows])
        except Exception as e:
            metrics_service.log_error(
                "payload_error",
                f"Invalid payload: {e}",
                {"row_count": len(req.rows) if req.rows else 0}
            )
            raise HTTPException(status_code=400, detail=f"Invalid payload: {e}")

        # Validate again (ensures numeric date/amount types)
        validated = parse_and_validate_csv(df)
        
        # Cost control and chunking
        rows_data = validated.to_dict(orient="records")
        chunks = cost_controller.calculate_chunks(rows_data)
        
        # Estimate costs for the operation
        total_estimated_cost = 0.0
        total_estimated_tokens = 0
        cost_summary = None
        
        if req.use_llm and chunks:
            # Estimate for first chunk (representative)
            token_estimate = cost_controller.estimate_tokens_for_categorization(
                chunks[0], req.provider_name, req.model
            )
            total_estimated_cost = token_estimate.estimated_cost_usd * len(chunks)
            total_estimated_tokens = token_estimate.total_tokens * len(chunks)
            
            # Get processing strategy
            strategy = cost_controller.get_processing_strategy(
                len(rows_data), total_estimated_cost, total_estimated_tokens
            )
            
            # Log cost decision
            cost_controller.log_cost_decision(
                "categorization",
                len(rows_data),
                total_estimated_cost,
                total_estimated_tokens,
                strategy["cost_approved"] and strategy["token_approved"]
            )
            
            # Get cost summary
            cost_summary = cost_controller.get_cost_summary(
                len(rows_data), chunks, token_estimate.estimated_cost_usd
            )
            
            # Add warnings if limits exceeded
            if not strategy["cost_approved"] or not strategy["token_approved"]:
                logger.warning(f"Cost limits exceeded: {strategy['warnings']}")

        # Get categorization stats before LLM processing
        pre_stats = get_categorization_stats(validated)

        # Process chunks
        all_categorized_data = []
        total_processing_time = 0
        successful_chunks = 0
        
        for i, chunk in enumerate(chunks):
            chunk_df = pd.DataFrame(chunk)
            chunk_start_time = metrics_service.start_processing_timer()
            
            try:
                # Apply enhanced categorization with LLM enrichment and insights
                categorized_df, summary, insights = categorize_with_llm_enrichment_and_insights(
                    chunk_df,
                    provider_name=req.provider_name,
                    model=req.model,
                    use_llm=req.use_llm,
                    generate_insights=req.generate_insights
                )
                
                all_categorized_data.append(categorized_df)
                successful_chunks += 1
                
                chunk_time = metrics_service.end_processing_timer(chunk_start_time)
                total_processing_time += chunk_time
                
                logger.info(f"Chunk {i+1}/{len(chunks)} processed successfully in {chunk_time:.2f}ms")
                
            except Exception as e:
                chunk_time = metrics_service.end_processing_timer(chunk_start_time)
                metrics_service.log_error(
                    "chunk_processing_error",
                    f"Failed to process chunk {i+1}: {e}",
                    {"chunk_index": i, "chunk_size": len(chunk)}
                )
                # Continue with other chunks
                continue

        if not all_categorized_data:
            raise HTTPException(status_code=500, detail="Failed to process any chunks")

        # Combine all chunks
        final_df = pd.concat(all_categorized_data, ignore_index=True)
        
        # Get final stats
        final_stats = get_categorization_stats(final_df)
        
        # Record comprehensive metrics
        processing_time = metrics_service.end_processing_timer(start_time)
        metrics_service.record_processing_metrics(
            total_rows=len(rows_data),
            unknown_rows=pre_stats["unknown_transactions"],
            categorized_rows=final_stats["rule_categorized"],
            rule_based_categorized=pre_stats["rule_categorized"],
            llm_categorized=final_stats["rule_categorized"] - pre_stats["rule_categorized"],
            processing_time_ms=processing_time,
            batch_count=1,
            chunk_count=len(chunks)
        )
        
        metrics_service.record_system_request(success=True, processing_time_ms=processing_time)

        rows = final_df.to_dict(orient="records")

        response_data = {
            "data": rows,
            "summary": final_df.groupby("category")["amount"].sum().to_dict(),
            "stats": {
                "before_llm": pre_stats,
                "after_llm": final_stats,
                "llm_used": req.use_llm,
                "provider": req.provider_name,
                "model": req.model,
                "chunks_processed": successful_chunks,
                "total_chunks": len(chunks)
            },
            "metrics": {
                "total_processing_time_ms": processing_time,
                "chunk_processing_time_ms": total_processing_time,
                "rows_processed": len(rows_data),
                "successful_chunks": successful_chunks,
                "failed_chunks": len(chunks) - successful_chunks
            }
        }

        # Add cost analysis if available
        if cost_summary:
            response_data["cost_analysis"] = cost_summary

        # Add insights if generated
        if insights:
            response_data["insights"] = {
                "summary": insights.summary,
                "budget_tip": insights.budget_tip,
                "tax_hint": insights.tax_hint
            }

        logger.info(f"Categorization completed: {len(rows)} rows in {processing_time:.2f}ms, "
                   f"{successful_chunks}/{len(chunks)} chunks successful")
        
        return JSONResponse(response_data)

    except HTTPException:
        # Re-raise HTTP exceptions
        processing_time = metrics_service.end_processing_timer(start_time)
        metrics_service.record_system_request(success=False, processing_time_ms=processing_time)
        raise
    except Exception as e:
        # Log unexpected errors
        processing_time = metrics_service.end_processing_timer(start_time)
        metrics_service.log_error(
            "categorization_error",
            f"Categorization failed: {e}",
            {"row_count": len(req.rows) if req.rows else 0, "use_llm": req.use_llm}
        )
        metrics_service.record_system_request(success=False, processing_time_ms=processing_time)
        raise HTTPException(status_code=500, detail=f"Categorization failed: {str(e)}")


@router.get("/providers")
async def get_providers():
    """
    Get list of available LLM providers and models.
    """
    available_providers = get_available_providers()
    return JSONResponse({
        "providers": available_providers,
        "default_provider": "OpenAI",
        "default_model": "gpt-3.5-turbo"
    })


@router.get("/categories")
async def get_categories():
    """
    Get list of whitelisted categories.
    """
    from app.services.llm_config import WHITELIST_CATEGORIES
    return JSONResponse({
        "categories": WHITELIST_CATEGORIES
    })


@router.get("/metrics")
async def get_metrics():
    """
    Get comprehensive system metrics and observability data.
    """
    try:
        metrics_summary = metrics_service.get_metrics_summary()
        return JSONResponse(metrics_summary)
    except Exception as e:
        logger.error(f"Failed to get metrics: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to retrieve metrics: {e}")


@router.post("/metrics/reset")
async def reset_metrics():
    """
    Reset all metrics (useful for testing or periodic resets).
    """
    try:
        metrics_service.reset_metrics()
        return JSONResponse({"message": "Metrics reset successfully"})
    except Exception as e:
        logger.error(f"Failed to reset metrics: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to reset metrics: {e}")


@router.get("/health")
async def health_check():
    """
    System health check endpoint with basic metrics.
    """
    try:
        metrics_summary = metrics_service.get_metrics_summary()
        
        # Calculate health score
        system_metrics = metrics_summary["system"]
        success_rate = system_metrics["success_rate"]
        
        health_status = "healthy"
        if success_rate < 90:
            health_status = "degraded"
        if success_rate < 70:
            health_status = "unhealthy"
        
        return JSONResponse({
            "status": health_status,
            "success_rate": success_rate,
            "total_requests": system_metrics["total_requests"],
            "uptime_hours": system_metrics["uptime_hours"],
            "timestamp": metrics_summary["system"]["last_reset"]
        })
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return JSONResponse({
            "status": "unhealthy",
            "error": str(e)
        }, status_code=500)


@router.get("/cache/stats")
async def get_cache_stats():
    """
    Get Redis cache statistics and information.
    """
    try:
        cache_stats = merchant_cache.get_cache_stats()
        cache_info = merchant_cache.get_cache_info()
        
        return JSONResponse({
            "cache_stats": cache_stats,
            "cache_info": cache_info,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
    except Exception as e:
        logger.error(f"Failed to get cache stats: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to retrieve cache stats: {e}")


@router.post("/cache/clear")
async def clear_cache(pattern: str = "*"):
    """
    Clear Redis cache entries matching pattern.
    """
    try:
        success = merchant_cache.clear_cache(pattern)
        if success:
            return JSONResponse({"message": f"Cache cleared successfully for pattern: {pattern}"})
        else:
            raise HTTPException(status_code=500, detail="Failed to clear cache")
    except Exception as e:
        logger.error(f"Failed to clear cache: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to clear cache: {e}")


@router.post("/cache/warm-up")
async def warm_up_cache():
    """
    Warm up cache with common merchant categorizations.
    """
    try:
        # Common merchant patterns for warm-up
        common_merchants = [
            {"description": "STARBUCKS COFFEE", "category": "Food & Dining", "rationale": "Coffee shop chain"},
            {"description": "MCDONALD'S", "category": "Food & Dining", "rationale": "Fast food restaurant"},
            {"description": "SHELL GAS STATION", "category": "Transportation", "rationale": "Gas station"},
            {"description": "UBER RIDE", "category": "Transportation", "rationale": "Ride sharing service"},
            {"description": "NETFLIX SUBSCRIPTION", "category": "Entertainment", "rationale": "Streaming service"},
            {"description": "AMAZON PURCHASE", "category": "Shopping", "rationale": "Online retailer"},
            {"description": "WALMART STORE", "category": "Shopping", "rationale": "Retail store"},
            {"description": "CVS PHARMACY", "category": "Healthcare", "rationale": "Pharmacy chain"},
            {"description": "ELECTRIC BILL", "category": "Utilities", "rationale": "Utility payment"},
            {"description": "INSURANCE PREMIUM", "category": "Insurance", "rationale": "Insurance payment"}
        ]
        
        warmed_count = merchant_cache.warm_up_cache(common_merchants)
        
        return JSONResponse({
            "message": f"Cache warmed up successfully",
            "merchants_cached": warmed_count,
            "total_attempted": len(common_merchants)
        })
    except Exception as e:
        logger.error(f"Failed to warm up cache: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to warm up cache: {e}")


@router.get("/cache/data")
async def get_cached_data():
    """
    Get all cached merchant data from Redis.
    """
    try:
        cached_data = merchant_cache.get_all_cached_data()
        
        return JSONResponse({
            "cached_merchants": cached_data,
            "total_cached": len(cached_data),
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
    except Exception as e:
        logger.error(f"Failed to get cached data: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to retrieve cached data: {e}")
