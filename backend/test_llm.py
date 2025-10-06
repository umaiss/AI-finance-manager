#!/usr/bin/env python3
"""
Test script for LLM categorization
Run this to test if your OpenAI proxy is working correctly
"""

import os
import sys
import json
from dotenv import load_dotenv

# Add the backend app to the path
sys.path.append(os.path.join(os.path.dirname(__file__), 'app'))

from app.services.llm_categorizer import categorize_with_llm, Transaction
from app.services.llm_config import get_available_providers

# Load environment variables
load_dotenv()

def test_llm_categorization():
    """Test LLM categorization with sample data."""
    
    print("🔍 Testing LLM Categorization...")
    print("=" * 50)
    
    # Check available providers
    providers = get_available_providers()
    print(f"Available providers: {providers}")
    
    if not providers:
        print("❌ No providers available. Check your API keys in .env file")
        return
    
    # Test transactions
    test_transactions = [
        Transaction(
            date="2024-01-01",
            description="Starbucks Coffee",
            amount=-5.50,
            currency="USD"
        ),
        Transaction(
            date="2024-01-02", 
            description="Shell Gas Station",
            amount=-45.00,
            currency="USD"
        ),
        Transaction(
            date="2024-01-03",
            description="Amazon Purchase",
            amount=-89.99,
            currency="USD"
        )
    ]
    
    print(f"\n📊 Testing with {len(test_transactions)} transactions:")
    for i, tx in enumerate(test_transactions, 1):
        print(f"{i}. {tx.description} - ${tx.amount}")
    
    # Test categorization
    try:
        provider = providers[0]  # Use first available provider
        print(f"\n🤖 Using provider: {provider['display_name']}")
        
        results = categorize_with_llm(
            test_transactions,
            provider['name'],
            provider['model']
        )
        
        print("\n✅ Results:")
        print("-" * 50)
        for i, result in enumerate(results, 1):
            print(f"{i}. Category: {result.category}")
            print(f"   Rationale: {result.rationale}")
            print(f"   Confidence: {result.confidence}")
            print()
            
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    test_llm_categorization()
