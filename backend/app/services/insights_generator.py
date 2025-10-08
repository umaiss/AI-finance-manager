# backend/app/services/insights_generator.py
import json
import logging
from typing import Dict, List, Any, Optional
import httpx
from pydantic import BaseModel

from app.services.llm_config import get_provider_config, get_api_key
from app.services.metrics_service import metrics_service
from app.services.cost_controller import cost_controller

logger = logging.getLogger(__name__)

class TransactionSummary(BaseModel):
    date: str
    description: str
    amount: float
    currency: str
    category: str
    rationale: str

class SpendingInsights(BaseModel):
    summary: str
    budget_tip: str
    tax_hint: str

class InsightsGenerator:
    def __init__(self, provider_name: str, model: str):
        self.provider_name = provider_name
        self.model = model
        self.provider_config = get_provider_config(provider_name, model)
        self.api_key = get_api_key(self.provider_config) if self.provider_config else None
        
        if not self.provider_config or not self.api_key:
            raise ValueError(f"Provider {provider_name} with model {model} is not available")

    def _create_insights_prompt(self, transactions: List[TransactionSummary], category_totals: Dict[str, float]) -> str:
        """Create system prompt for generating financial insights."""
        return """You are a financial advisor AI. Your task is to analyze transaction data and provide helpful insights.

IMPORTANT RULES:
1. You MUST respond with valid JSON only
2. Provide practical, actionable advice
3. Keep insights concise and clear
4. Base recommendations on the actual spending patterns

Response format (JSON):
{
    "summary": "3-line spending summary analyzing the user's financial patterns",
    "budget_tip": "1 specific budget tip based on their spending",
    "tax_hint": "1 generic tax-related hint for financial planning"
}

Guidelines:
- Summary: Analyze spending patterns, highlight top categories, note any concerning trends
- Budget tip: Give specific, actionable advice based on their actual spending
- Tax hint: Provide general tax planning advice (not specific tax advice)"""

    def _create_user_message(self, transactions: List[TransactionSummary], category_totals: Dict[str, float]) -> str:
        """Create user message with transaction data."""
        total_transactions = len(transactions)
        total_spent = sum(abs(tx.amount) for tx in transactions if tx.amount < 0)
        total_income = sum(tx.amount for tx in transactions if tx.amount > 0)
        
        message = f"""Analyze this financial data and provide insights:

TRANSACTION SUMMARY:
- Total transactions: {total_transactions}
- Total spent: ${total_spent:.2f}
- Total income: ${total_income:.2f}

SPENDING BY CATEGORY:
"""
        
        # Sort categories by spending amount (descending)
        sorted_categories = sorted(category_totals.items(), key=lambda x: abs(x[1]), reverse=True)
        
        for category, amount in sorted_categories:
            if amount < 0:  # Only show expenses
                message += f"- {category}: ${abs(amount):.2f}\n"
        
        message += f"\nRECENT TRANSACTIONS (last 10):\n"
        recent_transactions = transactions[-10:] if len(transactions) > 10 else transactions
        
        for tx in recent_transactions:
            message += f"- {tx.date}: {tx.description} (${tx.amount:.2f}) - {tx.category}\n"
        
        message += "\nProvide insights based on this spending pattern."
        return message

    def _call_openai_api(self, system_prompt: str, user_message: str) -> str:
        """Call OpenAI API."""
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }
        
        data = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message}
            ],
            "max_tokens": self.provider_config.max_tokens,
            "temperature": 0.3  # Lower temperature for more consistent insights
        }
        
        # Use custom base URL if available
        base_url = self.provider_config.base_url or "https://api.openai.com/v1"
        api_url = f"{base_url}/chat/completions"
        
        with httpx.Client() as client:
            response = client.post(
                api_url,
                headers=headers,
                json=data,
                timeout=30.0
            )
            response.raise_for_status()
            return response.json()["choices"][0]["message"]["content"]

    def _call_anthropic_api(self, system_prompt: str, user_message: str) -> str:
        """Call Anthropic API."""
        headers = {
            "x-api-key": self.api_key,
            "Content-Type": "application/json",
            "anthropic-version": "2023-06-01"
        }
        
        data = {
            "model": self.model,
            "system": system_prompt,
            "messages": [
                {"role": "user", "content": user_message}
            ],
            "max_tokens": self.provider_config.max_tokens,
            "temperature": 0.3
        }
        
        with httpx.Client() as client:
            response = client.post(
                "https://api.anthropic.com/v1/messages",
                headers=headers,
                json=data,
                timeout=30.0
            )
            response.raise_for_status()
            return response.json()["content"][0]["text"]

    def _call_llm_api(self, system_prompt: str, user_message: str) -> str:
        """Call the appropriate LLM API based on provider."""
        if self.provider_name == "OpenAI":
            return self._call_openai_api(system_prompt, user_message)
        elif self.provider_name == "Anthropic":
            return self._call_anthropic_api(system_prompt, user_message)
        else:
            raise ValueError(f"Unsupported provider: {self.provider_name}")

    def _validate_json_response(self, response: str) -> Dict[str, str]:
        """Validate and parse JSON response."""
        try:
            # Clean the response
            cleaned_response = response.strip()
            
            # Remove markdown code blocks
            if cleaned_response.startswith("```json"):
                cleaned_response = cleaned_response[7:]
            elif cleaned_response.startswith("```"):
                cleaned_response = cleaned_response[3:]
            
            if cleaned_response.endswith("```"):
                cleaned_response = cleaned_response[:-3]
            
            cleaned_response = cleaned_response.strip()
            
            logger.info(f"Cleaned insights response: {cleaned_response[:200]}...")
            
            parsed = json.loads(cleaned_response)
            
            # Validate required fields
            required_fields = ["summary", "budget_tip", "tax_hint"]
            for field in required_fields:
                if field not in parsed:
                    logger.warning(f"Missing field '{field}' in insights response")
                    parsed[field] = f"No {field.replace('_', ' ')} available"
            
            return parsed
            
        except json.JSONDecodeError as e:
            logger.error(f"JSON parsing error: {e}")
            logger.error(f"Raw response: {response}")
            raise ValueError(f"Invalid JSON response: {e}")
        except Exception as e:
            logger.error(f"Unexpected error parsing insights response: {e}")
            raise ValueError(f"Failed to parse insights response: {e}")

    def generate_insights(self, transactions: List[TransactionSummary], category_totals: Dict[str, float]) -> SpendingInsights:
        """Generate financial insights from transaction data with metrics tracking."""
        if not transactions:
            return SpendingInsights(
                summary="No transaction data available for analysis.",
                budget_tip="Start by tracking your expenses to get personalized budget advice.",
                tax_hint="Keep detailed records of all business and deductible expenses for tax season."
            )
        
        # Estimate tokens and cost before making API calls
        token_estimate = cost_controller.estimate_tokens_for_insights(
            len(transactions),
            len(category_totals),
            self.provider_name,
            self.model
        )
        
        logger.info(f"Estimated tokens for insights: {token_estimate.total_tokens} "
                   f"(cost: ${token_estimate.estimated_cost_usd:.4f}, confidence: {token_estimate.confidence:.2f})")
        
        api_start_time = metrics_service.start_api_timer()
        
        try:
            system_prompt = self._create_insights_prompt(transactions, category_totals)
            user_message = self._create_user_message(transactions, category_totals)
            
            logger.info("Generating financial insights...")
            logger.info(f"System prompt: {system_prompt[:200]}...")
            logger.info(f"User message: {user_message[:200]}...")
            
            response = self._call_llm_api(system_prompt, user_message)
            logger.info(f"Raw insights response: {response[:500]}...")
            
            parsed_response = self._validate_json_response(response)
            
            # Record successful API call metrics
            metrics_service.record_api_call(
                provider=self.provider_name,
                model=self.model,
                start_time=api_start_time,
                success=True,
                tokens_sent=token_estimate.input_tokens,
                tokens_received=token_estimate.output_tokens,
                estimated_cost_usd=token_estimate.estimated_cost_usd
            )
            
            return SpendingInsights(
                summary=parsed_response.get("summary", "Unable to generate spending summary."),
                budget_tip=parsed_response.get("budget_tip", "Consider tracking your expenses more closely."),
                tax_hint=parsed_response.get("tax_hint", "Keep receipts for all business-related expenses.")
            )
            
        except Exception as e:
            logger.error(f"Failed to generate insights: {e}")
            
            # Record failed API call metrics
            metrics_service.record_api_call(
                provider=self.provider_name,
                model=self.model,
                start_time=api_start_time,
                success=False,
                tokens_sent=token_estimate.input_tokens,
                tokens_received=0,
                estimated_cost_usd=0.0
            )
            
            # Log error with safe context
            metrics_service.log_error(
                "insights_generation_error",
                f"Failed to generate insights: {e}",
                {
                    "provider": self.provider_name,
                    "model": self.model,
                    "transaction_count": len(transactions),
                    "category_count": len(category_totals)
                }
            )
            
            # Return fallback insights
            return SpendingInsights(
                summary="Unable to generate AI insights due to technical issues.",
                budget_tip="Consider reviewing your spending patterns manually.",
                tax_hint="Keep detailed records of all expenses for tax purposes."
            )

def generate_financial_insights(
    transactions: List[TransactionSummary], 
    category_totals: Dict[str, float],
    provider_name: str, 
    model: str
) -> SpendingInsights:
    """Convenience function to generate financial insights."""
    generator = InsightsGenerator(provider_name, model)
    return generator.generate_insights(transactions, category_totals)
