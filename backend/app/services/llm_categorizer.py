# backend/app/services/llm_categorizer.py
import json
import logging
from typing import List, Dict, Any, Optional, Tuple
import httpx
from pydantic import BaseModel

from app.services.llm_config import get_provider_config, get_api_key, WHITELIST_CATEGORIES
from app.services.metrics_service import metrics_service
from app.services.cost_controller import cost_controller
from app.services.redis_cache import merchant_cache

logger = logging.getLogger(__name__)

class Transaction(BaseModel):
    date: str
    description: str
    amount: float
    currency: str
    category: Optional[str] = None

class LLMCategorizationResult(BaseModel):
    category: str
    rationale: str
    confidence: Optional[float] = None

class LLMCategorizer:
    def __init__(self, provider_name: str, model: str):
        self.provider_name = provider_name
        self.model = model
        self.provider_config = get_provider_config(provider_name, model)
        self.api_key = get_api_key(self.provider_config) if self.provider_config else None
        
        if not self.provider_config or not self.api_key:
            raise ValueError(f"Provider {provider_name} with model {model} is not available")

    def _create_system_prompt(self) -> str:
        """Create system prompt that enforces strict JSON output."""
        return f"""You are a financial transaction categorization expert. Your task is to categorize financial transactions into one of these predefined categories:

{', '.join(WHITELIST_CATEGORIES)}

IMPORTANT RULES:
1. You MUST respond with a valid JSON array only
2. Use ONLY the exact categories from the whitelist above
3. If unsure, use "Miscellaneous"
4. Provide a clear, specific rationale for each categorization
5. Consider the transaction description, amount, and context
6. Each transaction must have exactly one categorization

Response format (JSON array):
[
    {{
        "category": "Food & Dining",
        "rationale": "Transaction description indicates a restaurant purchase",
        "confidence": 0.9
    }},
    {{
        "category": "Transportation", 
        "rationale": "Description mentions gas station or fuel purchase",
        "confidence": 0.8
    }}
]

The confidence should be a number between 0 and 1 indicating how certain you are about the categorization."""

    def _create_user_message(self, transactions: List[Transaction]) -> str:
        """Create user message with unknown transactions."""
        if not transactions:
            return "No transactions to categorize."
        
        message = f"Please categorize these {len(transactions)} financial transactions:\n\n"
        for i, transaction in enumerate(transactions, 1):
            message += f"{i}. Date: {transaction.date}, Description: \"{transaction.description}\", Amount: {transaction.amount} {transaction.currency}\n"
        
        message += f"\nRespond with a JSON array containing exactly {len(transactions)} categorization objects in the same order as the transactions listed above."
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
            "temperature": self.provider_config.temperature
        }
        
        # Use custom base URL if available, otherwise default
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
            "temperature": self.provider_config.temperature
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

    def _validate_json_response(self, response: str) -> List[Dict[str, Any]]:
        """Validate and parse JSON response."""
        try:
            # Clean the response (remove any markdown formatting)
            cleaned_response = response.strip()
            
            # Remove markdown code blocks
            if cleaned_response.startswith("```json"):
                cleaned_response = cleaned_response[7:]
            elif cleaned_response.startswith("```"):
                cleaned_response = cleaned_response[3:]
            
            if cleaned_response.endswith("```"):
                cleaned_response = cleaned_response[:-3]
            
            # Remove any leading/trailing whitespace
            cleaned_response = cleaned_response.strip()
            
            logger.info(f"Cleaned LLM response: {cleaned_response[:200]}...")
            
            parsed = json.loads(cleaned_response)
            
            # Ensure it's a list
            if not isinstance(parsed, list):
                logger.warning("LLM response is not a list, converting to list")
                parsed = [parsed]
            
            # Validate each item in the response
            validated_items = []
            for i, item in enumerate(parsed):
                if not isinstance(item, dict):
                    logger.warning(f"Item {i} is not a dict: {item}")
                    validated_items.append({
                        "category": "Miscellaneous",
                        "rationale": "Invalid response format",
                        "confidence": 0.0
                    })
                    continue
                
                # Ensure required fields exist
                category = item.get("category", "Miscellaneous")
                rationale = item.get("rationale", "No rationale provided")
                confidence = item.get("confidence", 0.5)
                
                validated_items.append({
                    "category": category,
                    "rationale": rationale,
                    "confidence": confidence
                })
            
            return validated_items
            
        except json.JSONDecodeError as e:
            logger.error(f"JSON parsing error: {e}")
            logger.error(f"Raw response: {response}")
            raise ValueError(f"Invalid JSON response: {e}")
        except Exception as e:
            logger.error(f"Unexpected error parsing response: {e}")
            raise ValueError(f"Failed to parse response: {e}")

    def _apply_guardrails(self, categorization: Dict[str, Any]) -> LLMCategorizationResult:
        """Apply guardrails to categorization result."""
        category = categorization.get("category", "Miscellaneous")
        rationale = categorization.get("rationale", "No rationale provided")
        confidence = categorization.get("confidence", 0.5)
        
        # Clean and normalize category name
        category = str(category).strip()
        
        # Map common variations to whitelist categories
        category_mapping = {
            "food": "Food & Dining",
            "dining": "Food & Dining",
            "restaurant": "Food & Dining",
            "groceries": "Food & Dining",
            "grocery": "Food & Dining",
            "transport": "Transportation",
            "transportation": "Transportation",
            "gas": "Transportation",
            "fuel": "Transportation",
            "shopping": "Shopping",
            "retail": "Shopping",
            "entertainment": "Entertainment",
            "health": "Healthcare",
            "healthcare": "Healthcare",
            "medical": "Healthcare",
            "utilities": "Utilities",
            "bills": "Utilities",
            "insurance": "Insurance",
            "education": "Education",
            "school": "Education",
            "travel": "Travel",
            "income": "Income",
            "salary": "Income",
            "investment": "Investment",
            "savings": "Savings",
            "misc": "Miscellaneous",
            "miscellaneous": "Miscellaneous",
            "other": "Miscellaneous"
        }
        
        # Try to map to whitelist category
        if category.lower() in category_mapping:
            category = category_mapping[category.lower()]
        elif category not in WHITELIST_CATEGORIES:
            logger.warning(f"Invalid category '{category}' mapped to 'Miscellaneous'")
            category = "Miscellaneous"
            rationale = f"Original category '{categorization.get('category', 'Unknown')}' was invalid. {rationale}"
        
        # Ensure rationale is meaningful
        if not rationale or rationale.strip() == "" or rationale == "No rationale provided":
            rationale = f"AI categorized as '{category}' based on transaction description"
        
        return LLMCategorizationResult(
            category=category,
            rationale=rationale,
            confidence=confidence
        )

    def categorize_transactions(self, transactions: List[Transaction], max_retries: int = 3) -> List[LLMCategorizationResult]:
        """Categorize a list of transactions using LLM with Redis caching."""
        if not transactions:
            return []
        
        # Check cache first for each transaction
        cached_results = []
        uncached_transactions = []
        uncached_indices = []
        
        for i, transaction in enumerate(transactions):
            cached_category = merchant_cache.get_merchant_category(transaction.description)
            if cached_category:
                cached_results.append(LLMCategorizationResult(
                    category=cached_category["category"],
                    rationale=f"Cached: {cached_category['rationale']}",
                    confidence=cached_category.get("confidence", 0.9)
                ))
                logger.debug(f"Using cached category for: {transaction.description[:50]}...")
            else:
                cached_results.append(None)  # Placeholder
                uncached_transactions.append(transaction)
                uncached_indices.append(i)
        
        # If all transactions are cached, return cached results
        if not uncached_transactions:
            logger.info(f"All {len(transactions)} transactions found in cache")
            return cached_results
        
        logger.info(f"Found {len(cached_results) - len(uncached_transactions)} cached, "
                   f"{len(uncached_transactions)} need LLM processing")
        
        # Process uncached transactions with LLM
        llm_results = []
        if uncached_transactions:
            llm_results = self._process_with_llm(uncached_transactions, max_retries)
        
        # Merge cached and LLM results
        final_results = []
        llm_index = 0
        
        for i, result in enumerate(cached_results):
            if result is not None:
                # Use cached result
                final_results.append(result)
            else:
                # Use LLM result
                if llm_index < len(llm_results):
                    llm_result = llm_results[llm_index]
                    final_results.append(llm_result)
                    
                    # Cache the LLM result for future use
                    merchant_cache.set_merchant_category(
                        uncached_transactions[llm_index].description,
                        llm_result.category,
                        llm_result.rationale,
                        llm_result.confidence or 0.0,
                        self.provider_name,
                        self.model
                    )
                    
                    llm_index += 1
                else:
                    # Fallback
                    final_results.append(LLMCategorizationResult(
                        category="Miscellaneous",
                        rationale="No categorization available",
                        confidence=0.0
                    ))
        
        return final_results
    
    def _process_with_llm(self, transactions: List[Transaction], max_retries: int) -> List[LLMCategorizationResult]:
        """Process transactions with LLM (internal method)."""
        # Estimate tokens and cost before making API calls
        token_estimate = cost_controller.estimate_tokens_for_categorization(
            [{"description": t.description, "amount": t.amount, "date": t.date, "currency": t.currency} for t in transactions],
            self.provider_name,
            self.model
        )
        
        logger.info(f"Estimated tokens for LLM categorization: {token_estimate.total_tokens} "
                   f"(cost: ${token_estimate.estimated_cost_usd:.4f}, confidence: {token_estimate.confidence:.2f})")
        
        system_prompt = self._create_system_prompt()
        user_message = self._create_user_message(transactions)
        
        for attempt in range(max_retries):
            api_start_time = metrics_service.start_api_timer()
            
            try:
                logger.info(f"LLM categorization attempt {attempt + 1}/{max_retries}")
                logger.info(f"System prompt: {system_prompt[:200]}...")
                logger.info(f"User message: {user_message[:200]}...")
                
                response = self._call_llm_api(system_prompt, user_message)
                logger.info(f"Raw LLM response: {response[:500]}...")
                parsed_response = self._validate_json_response(response)
                
                # Ensure we have the right number of results
                if len(parsed_response) != len(transactions):
                    logger.warning(f"Expected {len(transactions)} categorizations, got {len(parsed_response)}")
                    # Pad with Miscellaneous if needed
                    while len(parsed_response) < len(transactions):
                        parsed_response.append({
                            "category": "Miscellaneous",
                            "rationale": "No categorization provided",
                            "confidence": 0.0
                        })
                    # Truncate if too many
                    parsed_response = parsed_response[:len(transactions)]
                
                # Apply guardrails
                results = [self._apply_guardrails(cat) for cat in parsed_response]
                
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
                
                logger.info(f"Successfully categorized {len(transactions)} transactions with LLM")
                return results
                
            except Exception as e:
                logger.error(f"Attempt {attempt + 1} failed: {e}")
                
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
                    "llm_categorization_error",
                    f"LLM categorization attempt {attempt + 1} failed: {e}",
                    {
                        "provider": self.provider_name,
                        "model": self.model,
                        "transaction_count": len(transactions),
                        "attempt": attempt + 1,
                        "max_retries": max_retries
                    }
                )
                
                if attempt == max_retries - 1:
                    # Last attempt failed, return default categorizations
                    logger.error("All LLM categorization attempts failed, using defaults")
                    return [
                        LLMCategorizationResult(
                            category="Miscellaneous",
                            rationale=f"LLM categorization failed: {str(e)}",
                            confidence=0.0
                        )
                        for _ in transactions
                    ]
                
                # Add stricter instructions for retry
                user_message += f"\n\nIMPORTANT: Respond with a valid JSON array containing exactly {len(transactions)} objects. Each object must have 'category', 'rationale', and 'confidence' fields. Use only the exact category names from the whitelist."

def categorize_with_llm(
    transactions: List[Transaction], 
    provider_name: str, 
    model: str,
    max_retries: int = 3
) -> List[LLMCategorizationResult]:
    """Convenience function to categorize transactions with LLM."""
    categorizer = LLMCategorizer(provider_name, model)
    return categorizer.categorize_transactions(transactions, max_retries)
