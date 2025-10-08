# backend/app/services/cost_controller.py
import logging
from typing import List, Dict, Any, Tuple, Optional
from dataclasses import dataclass
import math

logger = logging.getLogger(__name__)

@dataclass
class CostLimits:
    """Configuration for cost controls."""
    max_rows_per_batch: int = 200
    max_tokens_per_request: int = 4000
    max_cost_per_request_usd: float = 0.10
    enable_chunking: bool = True
    enable_token_estimation: bool = True

@dataclass
class TokenEstimate:
    """Token usage estimation."""
    input_tokens: int
    output_tokens: int
    total_tokens: int
    estimated_cost_usd: float
    confidence: float  # 0.0 to 1.0

class CostController:
    """Service for managing costs and batch processing."""
    
    def __init__(self, limits: Optional[CostLimits] = None):
        self.limits = limits or CostLimits()
        
        # Token pricing (approximate rates as of 2024)
        self.token_pricing = {
            "OpenAI": {
                "gpt-3.5-turbo": {"input": 0.0015, "output": 0.002},  # per 1K tokens
                "gpt-4": {"input": 0.03, "output": 0.06},
            },
            "Anthropic": {
                "claude-3-haiku-20240307": {"input": 0.00025, "output": 0.00125},
                "claude-3-sonnet-20240229": {"input": 0.003, "output": 0.015},
            }
        }
    
    def should_chunk_data(self, total_rows: int) -> bool:
        """Determine if data should be chunked."""
        return self.limits.enable_chunking and total_rows > self.limits.max_rows_per_batch
    
    def calculate_chunks(self, data: List[Dict[str, Any]]) -> List[List[Dict[str, Any]]]:
        """Split data into chunks based on limits."""
        if not self.should_chunk_data(len(data)):
            return [data]
        
        chunk_size = self.limits.max_rows_per_batch
        chunks = []
        
        for i in range(0, len(data), chunk_size):
            chunk = data[i:i + chunk_size]
            chunks.append(chunk)
        
        logger.info(f"Split {len(data)} rows into {len(chunks)} chunks of max {chunk_size} rows each")
        return chunks
    
    def estimate_tokens_for_categorization(self, 
                                         transactions: List[Dict[str, Any]], 
                                         provider: str, 
                                         model: str) -> TokenEstimate:
        """Estimate token usage for categorization request."""
        if not self.limits.enable_token_estimation:
            return TokenEstimate(0, 0, 0, 0.0, 0.0)
        
        # Estimate input tokens
        system_prompt_tokens = 200  # Approximate system prompt length
        per_transaction_tokens = 50  # Approximate tokens per transaction
        
        input_tokens = system_prompt_tokens + (len(transactions) * per_transaction_tokens)
        
        # Estimate output tokens (JSON response)
        output_tokens = len(transactions) * 30  # Approximate tokens per categorization
        
        total_tokens = input_tokens + output_tokens
        
        # Calculate estimated cost
        estimated_cost = self._calculate_cost(provider, model, input_tokens, output_tokens)
        
        # Confidence based on transaction count (more transactions = lower confidence)
        confidence = max(0.5, 1.0 - (len(transactions) / 1000))
        
        return TokenEstimate(
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            total_tokens=total_tokens,
            estimated_cost_usd=estimated_cost,
            confidence=confidence
        )
    
    def estimate_tokens_for_insights(self, 
                                   transaction_count: int, 
                                   category_count: int,
                                   provider: str, 
                                   model: str) -> TokenEstimate:
        """Estimate token usage for insights generation."""
        if not self.limits.enable_token_estimation:
            return TokenEstimate(0, 0, 0, 0.0, 0.0)
        
        # Estimate input tokens
        system_prompt_tokens = 300  # Insights prompt is longer
        data_summary_tokens = 100 + (transaction_count * 2) + (category_count * 5)
        
        input_tokens = system_prompt_tokens + data_summary_tokens
        
        # Estimate output tokens (structured insights)
        output_tokens = 200  # Approximate tokens for insights response
        
        total_tokens = input_tokens + output_tokens
        
        # Calculate estimated cost
        estimated_cost = self._calculate_cost(provider, model, input_tokens, output_tokens)
        
        # Higher confidence for insights (more predictable)
        confidence = 0.8
        
        return TokenEstimate(
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            total_tokens=total_tokens,
            estimated_cost_usd=estimated_cost,
            confidence=confidence
        )
    
    def _calculate_cost(self, provider: str, model: str, input_tokens: int, output_tokens: int) -> float:
        """Calculate estimated cost for API call."""
        try:
            pricing = self.token_pricing.get(provider, {}).get(model, {})
            if not pricing:
                logger.warning(f"No pricing data for {provider}:{model}")
                return 0.0
            
            input_cost = (input_tokens / 1000) * pricing.get("input", 0)
            output_cost = (output_tokens / 1000) * pricing.get("output", 0)
            
            return input_cost + output_cost
        except Exception as e:
            logger.error(f"Error calculating cost: {e}")
            return 0.0
    
    def check_cost_limit(self, estimated_cost: float) -> Tuple[bool, str]:
        """Check if estimated cost exceeds limits."""
        if estimated_cost > self.limits.max_cost_per_request_usd:
            return False, f"Estimated cost ${estimated_cost:.4f} exceeds limit of ${self.limits.max_cost_per_request_usd:.4f}"
        return True, "Cost within limits"
    
    def check_token_limit(self, estimated_tokens: int) -> Tuple[bool, str]:
        """Check if estimated tokens exceed limits."""
        if estimated_tokens > self.limits.max_tokens_per_request:
            return False, f"Estimated tokens {estimated_tokens} exceeds limit of {self.limits.max_tokens_per_request}"
        return True, "Token count within limits"
    
    def get_processing_strategy(self, 
                              total_rows: int, 
                              estimated_cost: float,
                              estimated_tokens: int) -> Dict[str, Any]:
        """Get recommended processing strategy based on limits."""
        strategy = {
            "should_chunk": self.should_chunk_data(total_rows),
            "chunk_size": min(self.limits.max_rows_per_batch, total_rows),
            "estimated_chunks": math.ceil(total_rows / self.limits.max_rows_per_batch) if self.should_chunk_data(total_rows) else 1,
            "cost_approved": True,
            "token_approved": True,
            "warnings": [],
            "recommendations": []
        }
        
        # Check cost limits
        cost_ok, cost_message = self.check_cost_limit(estimated_cost)
        if not cost_ok:
            strategy["cost_approved"] = False
            strategy["warnings"].append(cost_message)
            strategy["recommendations"].append("Consider reducing batch size or disabling AI features")
        
        # Check token limits
        token_ok, token_message = self.check_token_limit(estimated_tokens)
        if not token_ok:
            strategy["token_approved"] = False
            strategy["warnings"].append(token_message)
            strategy["recommendations"].append("Consider reducing batch size or using a more efficient model")
        
        # Add recommendations based on data size
        if total_rows > 1000:
            strategy["recommendations"].append("Large dataset detected - consider processing in smaller batches")
        
        if estimated_cost > 0.05:  # More than 5 cents
            strategy["recommendations"].append("High cost operation - monitor usage carefully")
        
        return strategy
    
    def log_cost_decision(self, 
                         operation: str,
                         rows: int,
                         estimated_cost: float,
                         estimated_tokens: int,
                         approved: bool):
        """Log cost control decisions."""
        logger.info(f"Cost control decision for {operation}: "
                   f"rows={rows}, cost=${estimated_cost:.4f}, tokens={estimated_tokens}, "
                   f"approved={approved}")
    
    def get_cost_summary(self, 
                        total_rows: int,
                        chunks: List[List[Dict[str, Any]]],
                        estimated_cost_per_chunk: float) -> Dict[str, Any]:
        """Get cost summary for processing operation."""
        total_estimated_cost = estimated_cost_per_chunk * len(chunks)
        
        return {
            "total_rows": total_rows,
            "chunk_count": len(chunks),
            "rows_per_chunk": [len(chunk) for chunk in chunks],
            "estimated_cost_per_chunk": estimated_cost_per_chunk,
            "total_estimated_cost": total_estimated_cost,
            "cost_per_row": total_estimated_cost / total_rows if total_rows > 0 else 0,
            "limits": {
                "max_rows_per_batch": self.limits.max_rows_per_batch,
                "max_cost_per_request": self.limits.max_cost_per_request_usd,
                "max_tokens_per_request": self.limits.max_tokens_per_request
            }
        }

# Global cost controller instance
cost_controller = CostController()
