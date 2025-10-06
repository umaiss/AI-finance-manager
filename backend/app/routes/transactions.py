# backend/app/routes/transactions.py
import io
from typing import List, Dict, Any, Optional
import pandas as pd
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.services.categorizer import categorize_with_llm_enrichment, get_categorization_stats
from app.services.llm_config import get_available_providers
from app.utils.csv_parser import parse_and_validate_csv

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


class ProviderInfo(BaseModel):
    name: str
    model: str
    display_name: str


@router.post("/upload-csv")
async def upload_csv(file: UploadFile = File(...)):
    """
    Accept CSV file via multipart/form-data, parse & validate.
    Returns parsed rows (list of dicts).
    """
    contents = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Unable to parse CSV: {e}")

    valid_df = parse_and_validate_csv(df)  # may raise HTTPException on invalid
    # Convert to serializable list of dicts
    rows = valid_df.to_dict(orient="records")
    return JSONResponse({"data": rows})


@router.post("/categorize")
async def categorize(req: CategorizeRequest):
    """
    Enhanced categorization with LLM enrichment for unknown transactions.
    Accepts JSON body with rows (list of transactions) and LLM configuration.
    Returns categorized data + summary + statistics.
    """
    # Convert incoming rows to DataFrame
    try:
        df = pd.DataFrame([r.dict() for r in req.rows])
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid payload: {e}")

    # Validate again (ensures numeric date/amount types)
    validated = parse_and_validate_csv(df)

    # Get categorization stats before LLM processing
    pre_stats = get_categorization_stats(validated)

    # Apply enhanced categorization with LLM enrichment
    try:
        categorized_df, summary = categorize_with_llm_enrichment(
            validated,
            provider_name=req.provider_name,
            model=req.model,
            use_llm=req.use_llm
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Categorization failed: {str(e)}")

    # Get final stats
    final_stats = get_categorization_stats(categorized_df)

    rows = categorized_df.to_dict(orient="records")

    return JSONResponse({
        "data": rows,
        "summary": summary,
        "stats": {
            "before_llm": pre_stats,
            "after_llm": final_stats,
            "llm_used": req.use_llm,
            "provider": req.provider_name,
            "model": req.model
        }
    })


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
