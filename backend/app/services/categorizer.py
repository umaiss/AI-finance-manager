# backend/app/services/categorizer.py
import re
import pandas as pd
from typing import Dict, List, Optional, Tuple
from app.services.llm_categorizer import categorize_with_llm, Transaction, LLMCategorizationResult
from app.services.insights_generator import generate_financial_insights, TransactionSummary, SpendingInsights

# Define rules mapping (regex pattern -> category)
RULES = {
    r"PETROLEUM|FUEL|OIL|SHELL|PSO|ESSO|CITGO": "Transportation",
    r"CHEMIST|PHARMACY|PHARMACEUTICAL|MEDICINE|APOTHECARY": "Healthcare",
    r"STORE|MART|GROCERY|SUPERMARKET|CARREFOUR|WALMART|TESCO": "Food & Dining",
    r"UBER|CAREEM|TAXI|RIDE|LYFT": "Transportation",
    r"RESTAURANT|CAFE|FOOD|DINER|BISTRO": "Food & Dining",
    r"NETFLIX|SPOTIFY|SUBSCRIPTION|HULU|DISNEY": "Entertainment",
    r"ELECTRICITY|WATER BILL|INVOICE|BILL": "Utilities",
    r"INSURANCE|PREMIUM": "Insurance",
    r"SCHOOL|UNIVERSITY|TUITION|EDU": "Education",
    r"SALARY|PAYROLL|INCOME|DEPOSIT": "Income",
    r"INVESTMENT|STOCK|BOND|MUTUAL FUND": "Investment",
    r"SAVINGS|SAVE": "Savings",
    # Add more patterns as needed
}


def categorize_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """
    Takes a validated DataFrame with columns:
      date, description, amount, currency

    Returns a DataFrame with an added 'category' column.
    """
    df = df.copy()
    df["description"] = df["description"].fillna("").astype(str)

    # Default category
    df["category"] = "Unknown"

    # Apply rules sequentially
    for pattern, category in RULES.items():
        mask = df["description"].str.contains(pattern, case=False, na=False, regex=True)
        df.loc[mask, "category"] = category

    # Trim whitespace
    df["category"] = df["category"].str.strip()
    return df


def categorize_with_llm_enrichment_and_insights(
    df: pd.DataFrame, 
    provider_name: str = "OpenAI", 
    model: str = "gpt-3.5-turbo",
    use_llm: bool = True,
    generate_insights: bool = True
) -> Tuple[pd.DataFrame, Dict[str, int], Optional[SpendingInsights]]:
    """
    Enhanced categorization with LLM enrichment and AI-generated insights.
    
    Args:
        df: DataFrame with transaction data
        provider_name: LLM provider name
        model: LLM model name
        use_llm: Whether to use LLM for unknown transactions
        generate_insights: Whether to generate AI insights
    
    Returns:
        Tuple of (categorized_df, summary_dict, insights)
    """
    # First, apply rule-based categorization
    df_categorized = categorize_dataframe(df)
    
    # Add rationale column
    df_categorized["rationale"] = ""
    
    if not use_llm:
        # If LLM is disabled, map all Unknown to Miscellaneous
        df_categorized.loc[df_categorized["category"] == "Unknown", "category"] = "Miscellaneous"
        df_categorized.loc[df_categorized["category"] == "Miscellaneous", "rationale"] = "Rule-based categorization (LLM disabled)"
        
        summary = df_categorized.groupby("category")["amount"].sum().to_dict()
        
        # Generate insights if requested
        insights = None
        if generate_insights:
            try:
                transactions = [
                    TransactionSummary(
                        date=str(row["date"]),
                        description=str(row["description"]),
                        amount=float(row["amount"]),
                        currency=str(row["currency"]),
                        category=str(row["category"]),
                        rationale=str(row["rationale"])
                    )
                    for _, row in df_categorized.iterrows()
                ]
                insights = generate_financial_insights(transactions, summary, provider_name, model)
            except Exception as e:
                print(f"Failed to generate insights: {e}")
        
        return df_categorized, summary, insights
    
    # Find unknown transactions
    unknown_mask = df_categorized["category"] == "Unknown"
    unknown_transactions = df_categorized[unknown_mask]
    
    if len(unknown_transactions) == 0:
        # No unknown transactions, add rationale for rule-based categorizations
        df_categorized.loc[df_categorized["rationale"] == "", "rationale"] = "Rule-based categorization"
        
        summary = df_categorized.groupby("category")["amount"].sum().to_dict()
        
        # Generate insights if requested
        insights = None
        if generate_insights:
            try:
                transactions = [
                    TransactionSummary(
                        date=str(row["date"]),
                        description=str(row["description"]),
                        amount=float(row["amount"]),
                        currency=str(row["currency"]),
                        category=str(row["category"]),
                        rationale=str(row["rationale"])
                    )
                    for _, row in df_categorized.iterrows()
                ]
                insights = generate_financial_insights(transactions, summary, provider_name, model)
            except Exception as e:
                print(f"Failed to generate insights: {e}")
        
        return df_categorized, summary, insights
    
    try:
        # Convert unknown transactions to Transaction objects
        unknown_transaction_objects = [
            Transaction(
                date=str(row["date"]),
                description=str(row["description"]),
                amount=float(row["amount"]),
                currency=str(row["currency"])
            )
            for _, row in unknown_transactions.iterrows()
        ]
        
        # Get LLM categorizations
        llm_results = categorize_with_llm(
            unknown_transaction_objects, 
            provider_name, 
            model
        )
        
        # Apply LLM results back to DataFrame
        unknown_indices = df_categorized[unknown_mask].index
        for i, (idx, result) in enumerate(zip(unknown_indices, llm_results)):
            df_categorized.at[idx, "category"] = result.category
            df_categorized.at[idx, "rationale"] = result.rationale
        
        # Add rationale for rule-based categorizations (only those that weren't processed by LLM)
        rule_based_mask = (df_categorized["category"] != "Unknown") & (df_categorized["rationale"] == "")
        df_categorized.loc[rule_based_mask, "rationale"] = "Rule-based categorization"
        
    except Exception as e:
        # If LLM fails, fall back to Miscellaneous
        print(f"LLM categorization failed: {e}")
        df_categorized.loc[unknown_mask, "category"] = "Miscellaneous"
        df_categorized.loc[unknown_mask, "rationale"] = f"LLM failed, defaulted to Miscellaneous: {str(e)}"
    
    # Generate summary
    summary = df_categorized.groupby("category")["amount"].sum().to_dict()
    
    # Generate insights if requested
    insights = None
    if generate_insights:
        try:
            transactions = [
                TransactionSummary(
                    date=str(row["date"]),
                    description=str(row["description"]),
                    amount=float(row["amount"]),
                    currency=str(row["currency"]),
                    category=str(row["category"]),
                    rationale=str(row["rationale"])
                )
                for _, row in df_categorized.iterrows()
            ]
            insights = generate_financial_insights(transactions, summary, provider_name, model)
        except Exception as e:
            print(f"Failed to generate insights: {e}")
    
    return df_categorized, summary, insights


def get_categorization_stats(df: pd.DataFrame) -> Dict[str, int]:
    """Get statistics about categorization results."""
    categorized_df = categorize_dataframe(df)
    
    total_transactions = len(categorized_df)
    unknown_count = len(categorized_df[categorized_df["category"] == "Unknown"])
    categorized_count = total_transactions - unknown_count
    
    return {
        "total_transactions": total_transactions,
        "rule_categorized": categorized_count,
        "unknown_transactions": unknown_count,
        "categorization_rate": categorized_count / total_transactions if total_transactions > 0 else 0
    }
