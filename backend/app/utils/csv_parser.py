# backend/app/utils/csv_parser.py
from typing import List
import pandas as pd
from fastapi import HTTPException


REQUIRED_COLS = {"date", "description", "amount", "currency"}


def normalize_columns(df: pd.DataFrame) -> pd.DataFrame:
    # normalize header names to lowercase, strip whitespace
    df = df.copy()
    df.columns = [str(c).strip().lower() for c in df.columns]
    return df


def parse_and_validate_csv(df: pd.DataFrame) -> pd.DataFrame:
    """
    Normalizes header names, checks required columns, validates date and amount columns.
    Returns a cleaned DataFrame (with 'date' as ISO-string and 'amount' as float).
    Raises HTTPException(400) if validation fails.
    """
    if not isinstance(df, pd.DataFrame):
        raise HTTPException(status_code=400, detail="Uploaded content is not a valid CSV table")

    df = normalize_columns(df)

    missing = REQUIRED_COLS.difference(set(df.columns))
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing required columns: {', '.join(sorted(missing))}")

    # Check date column parseability
    df["date_parsed"] = pd.to_datetime(df["date"], errors="coerce")
    invalid_dates = df[df["date_parsed"].isna()]
    if not invalid_dates.empty:
        idxs = invalid_dates.index.tolist()[:5]
        raise HTTPException(
            status_code=400,
            detail=f"Found invalid/unparseable dates in rows: {idxs}. Please use YYYY-MM-DD or similar formats."
        )

    # Check amount numeric
    df["amount_parsed"] = pd.to_numeric(df["amount"], errors="coerce")
    invalid_amounts = df[df["amount_parsed"].isna()]
    if not invalid_amounts.empty:
        idxs = invalid_amounts.index.tolist()[:5]
        raise HTTPException(
            status_code=400,
            detail=f"Found invalid numeric amounts in rows: {idxs}. Ensure 'amount' is numeric."
        )

    # Check currency not empty
    empty_currency = df["currency"].astype(str).str.strip() == ""
    if empty_currency.any():
        idxs = df[empty_currency].index.tolist()[:5]
        raise HTTPException(
            status_code=400,
            detail=f"Found empty currency values in rows: {idxs}."
        )

    # Build cleaned DF with canonical columns
    clean_df = pd.DataFrame({
        "date": df["date_parsed"].dt.strftime("%Y-%m-%d"),
        "description": df["description"].astype(str),
        "amount": df["amount_parsed"].astype(float),
        "currency": df["currency"].astype(str),
    })

    return clean_df
