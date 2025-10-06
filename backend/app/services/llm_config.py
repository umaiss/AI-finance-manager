# backend/app/services/llm_config.py
import os
from typing import Dict, List, Optional
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

class LLMProvider(BaseModel):
    name: str
    model: str
    api_key_env: str
    base_url: Optional[str] = None
    max_tokens: int = 1000
    temperature: float = 0.1

class LLMConfig(BaseModel):
    providers: List[LLMProvider]
    default_provider: str
    whitelist_categories: List[str]
    max_retries: int = 3

# Available LLM providers
AVAILABLE_PROVIDERS = [
    LLMProvider(
        name="OpenAI",
        model="gpt-3.5-turbo",
        api_key_env="OPENAI_API_KEY",
        max_tokens=1000,
        temperature=0.1
    ),
    LLMProvider(
        name="OpenAI",
        model="gpt-4",
        api_key_env="OPENAI_API_KEY",
        max_tokens=1000,
        temperature=0.1
    ),
    LLMProvider(
        name="Anthropic",
        model="claude-3-haiku-20240307",
        api_key_env="ANTHROPIC_API_KEY",
        max_tokens=1000,
        temperature=0.1
    ),
    LLMProvider(
        name="Anthropic",
        model="claude-3-sonnet-20240229",
        api_key_env="ANTHROPIC_API_KEY",
        max_tokens=1000,
        temperature=0.1
    ),
]

# Whitelist of allowed categories
WHITELIST_CATEGORIES = [
    "Food & Dining",
    "Transportation", 
    "Shopping",
    "Entertainment",
    "Healthcare",
    "Utilities",
    "Insurance",
    "Education",
    "Travel",
    "Income",
    "Investment",
    "Savings",
    "Miscellaneous"
]

# Default configuration
DEFAULT_CONFIG = LLMConfig(
    providers=AVAILABLE_PROVIDERS,
    default_provider="OpenAI",
    whitelist_categories=WHITELIST_CATEGORIES,
    max_retries=3
)

def get_provider_config(provider_name: str, model: str) -> Optional[LLMProvider]:
    """Get configuration for a specific provider and model."""
    for provider in AVAILABLE_PROVIDERS:
        if provider.name == provider_name and provider.model == model:
            # Create a copy and add custom base URL if available
            provider_copy = provider.copy()
            if provider_name == "OpenAI":
                custom_base_url = os.getenv("OPENAI_BASE_URL")
                if custom_base_url:
                    provider_copy.base_url = custom_base_url
            elif provider_name == "Anthropic":
                custom_base_url = os.getenv("ANTHROPIC_BASE_URL")
                if custom_base_url:
                    provider_copy.base_url = custom_base_url
            return provider_copy
    return None

def get_api_key(provider: LLMProvider) -> Optional[str]:
    """Get API key for a provider from environment variables."""
    return os.getenv(provider.api_key_env)

def is_provider_available(provider_name: str, model: str) -> bool:
    """Check if a provider is available (has API key configured)."""
    provider = get_provider_config(provider_name, model)
    if not provider:
        return False
    api_key = get_api_key(provider)
    return api_key is not None

def get_available_providers() -> List[Dict[str, str]]:
    """Get list of available providers with their models."""
    available = []
    for provider in AVAILABLE_PROVIDERS:
        if is_provider_available(provider.name, provider.model):
            available.append({
                "name": provider.name,
                "model": provider.model,
                "display_name": f"{provider.name} - {provider.model}"
            })
    return available
