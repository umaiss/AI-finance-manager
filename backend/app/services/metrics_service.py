# backend/app/services/metrics_service.py
import time
import logging
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, field
from datetime import datetime, timezone
from collections import defaultdict
import threading
import json

logger = logging.getLogger(__name__)

@dataclass
class ProcessingMetrics:
    """Metrics for processing operations."""
    total_rows: int = 0
    unknown_rows: int = 0
    categorized_rows: int = 0
    rule_based_categorized: int = 0
    llm_categorized: int = 0
    processing_time_ms: float = 0.0
    batch_count: int = 0
    chunk_count: int = 0

@dataclass
class APIMetrics:
    """Metrics for API calls."""
    provider: str = ""
    model: str = ""
    calls_made: int = 0
    successful_calls: int = 0
    failed_calls: int = 0
    total_latency_ms: float = 0.0
    average_latency_ms: float = 0.0
    tokens_sent: int = 0
    tokens_received: int = 0
    estimated_cost_usd: float = 0.0

@dataclass
class CacheMetrics:
    """Metrics for cache operations."""
    hits: int = 0
    misses: int = 0
    sets: int = 0
    deletes: int = 0
    errors: int = 0
    hit_rate: float = 0.0

@dataclass
class SystemMetrics:
    """Overall system metrics."""
    total_requests: int = 0
    successful_requests: int = 0
    failed_requests: int = 0
    total_processing_time_ms: float = 0.0
    peak_memory_usage_mb: float = 0.0
    last_reset: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

class MetricsService:
    """Service for tracking metrics and observability."""
    
    def __init__(self):
        self._lock = threading.Lock()
        self._processing_metrics = ProcessingMetrics()
        self._api_metrics: Dict[str, APIMetrics] = defaultdict(APIMetrics)
        self._system_metrics = SystemMetrics()
        self._cache_metrics = CacheMetrics()
        self._error_logs: List[Dict[str, Any]] = []
        self._max_error_logs = 1000  # Keep last 1000 errors
        
    def start_processing_timer(self) -> float:
        """Start timing a processing operation."""
        return time.time()
    
    def end_processing_timer(self, start_time: float) -> float:
        """End timing and return duration in milliseconds."""
        return (time.time() - start_time) * 1000
    
    def record_processing_metrics(self, 
                                total_rows: int,
                                unknown_rows: int,
                                categorized_rows: int,
                                rule_based_categorized: int,
                                llm_categorized: int,
                                processing_time_ms: float,
                                batch_count: int = 1,
                                chunk_count: int = 1):
        """Record processing metrics."""
        with self._lock:
            self._processing_metrics.total_rows += total_rows
            self._processing_metrics.unknown_rows += unknown_rows
            self._processing_metrics.categorized_rows += categorized_rows
            self._processing_metrics.rule_based_categorized += rule_based_categorized
            self._processing_metrics.llm_categorized += llm_categorized
            self._processing_metrics.processing_time_ms += processing_time_ms
            self._processing_metrics.batch_count += batch_count
            self._processing_metrics.chunk_count += chunk_count
    
    def start_api_timer(self) -> float:
        """Start timing an API call."""
        return time.time()
    
    def record_api_call(self,
                       provider: str,
                       model: str,
                       start_time: float,
                       success: bool,
                       tokens_sent: int = 0,
                       tokens_received: int = 0,
                       estimated_cost_usd: float = 0.0):
        """Record an API call with metrics."""
        latency_ms = self.end_processing_timer(start_time)
        
        with self._lock:
            key = f"{provider}:{model}"
            metrics = self._api_metrics[key]
            
            if metrics.provider == "":
                metrics.provider = provider
                metrics.model = model
            
            metrics.calls_made += 1
            if success:
                metrics.successful_calls += 1
            else:
                metrics.failed_calls += 1
            
            metrics.total_latency_ms += latency_ms
            metrics.average_latency_ms = metrics.total_latency_ms / metrics.calls_made
            metrics.tokens_sent += tokens_sent
            metrics.tokens_received += tokens_received
            metrics.estimated_cost_usd += estimated_cost_usd
    
    def record_cache_operation(self, operation: str, success: bool = True):
        """Record cache operation metrics."""
        with self._lock:
            if operation == "hit":
                self._cache_metrics.hits += 1
            elif operation == "miss":
                self._cache_metrics.misses += 1
            elif operation == "set":
                self._cache_metrics.sets += 1
            elif operation == "delete":
                self._cache_metrics.deletes += 1
            elif operation == "error":
                self._cache_metrics.errors += 1
            
            # Update hit rate
            total_requests = self._cache_metrics.hits + self._cache_metrics.misses
            if total_requests > 0:
                self._cache_metrics.hit_rate = (self._cache_metrics.hits / total_requests) * 100
    
    def record_system_request(self, success: bool, processing_time_ms: float):
        """Record a system-level request."""
        with self._lock:
            self._system_metrics.total_requests += 1
            if success:
                self._system_metrics.successful_requests += 1
            else:
                self._system_metrics.failed_requests += 1
            self._system_metrics.total_processing_time_ms += processing_time_ms
    
    def log_error(self, 
                  error_type: str,
                  error_message: str,
                  context: Dict[str, Any],
                  safe_context: Optional[Dict[str, Any]] = None):
        """Log an error with safe context (no sensitive data)."""
        error_log = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "error_type": error_type,
            "error_message": error_message,
            "context": safe_context or self._sanitize_context(context),
            "system_metrics": self._get_current_system_metrics()
        }
        
        with self._lock:
            self._error_logs.append(error_log)
            # Keep only the most recent errors
            if len(self._error_logs) > self._max_error_logs:
                self._error_logs = self._error_logs[-self._max_error_logs:]
        
        # Also log to standard logger
        logger.error(f"Error logged: {error_type} - {error_message}", extra={
            "error_type": error_type,
            "safe_context": safe_context or self._sanitize_context(context)
        })
    
    def _sanitize_context(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Remove sensitive data from context."""
        sensitive_keys = {
            'api_key', 'password', 'token', 'secret', 'key',
            'description', 'content', 'message', 'text', 'data'
        }
        
        sanitized = {}
        for key, value in context.items():
            key_lower = key.lower()
            if any(sensitive in key_lower for sensitive in sensitive_keys):
                sanitized[key] = "[REDACTED]"
            elif isinstance(value, dict):
                sanitized[key] = self._sanitize_context(value)
            elif isinstance(value, list):
                sanitized[key] = [self._sanitize_context(item) if isinstance(item, dict) else "[REDACTED]" for item in value]
            else:
                sanitized[key] = value
        
        return sanitized
    
    def _get_current_system_metrics(self) -> Dict[str, Any]:
        """Get current system metrics snapshot."""
        with self._lock:
            return {
                "total_requests": self._system_metrics.total_requests,
                "successful_requests": self._system_metrics.successful_requests,
                "failed_requests": self._system_metrics.failed_requests,
                "uptime_hours": (datetime.now(timezone.utc) - self._system_metrics.last_reset).total_seconds() / 3600
            }
    
    def get_metrics_summary(self) -> Dict[str, Any]:
        """Get a comprehensive metrics summary."""
        with self._lock:
            return {
                "processing": {
                    "total_rows_processed": self._processing_metrics.total_rows,
                    "unknown_rows": self._processing_metrics.unknown_rows,
                    "categorized_rows": self._processing_metrics.categorized_rows,
                    "rule_based_categorized": self._processing_metrics.rule_based_categorized,
                    "llm_categorized": self._processing_metrics.llm_categorized,
                    "total_processing_time_ms": self._processing_metrics.processing_time_ms,
                    "average_processing_time_ms": (
                        self._processing_metrics.processing_time_ms / max(self._processing_metrics.batch_count, 1)
                    ),
                    "batch_count": self._processing_metrics.batch_count,
                    "chunk_count": self._processing_metrics.chunk_count
                },
                "api": {
                    provider_key: {
                        "provider": metrics.provider,
                        "model": metrics.model,
                        "calls_made": metrics.calls_made,
                        "successful_calls": metrics.successful_calls,
                        "failed_calls": metrics.failed_calls,
                        "success_rate": (
                            metrics.successful_calls / max(metrics.calls_made, 1) * 100
                        ),
                        "average_latency_ms": metrics.average_latency_ms,
                        "total_latency_ms": metrics.total_latency_ms,
                        "tokens_sent": metrics.tokens_sent,
                        "tokens_received": metrics.tokens_received,
                        "estimated_cost_usd": metrics.estimated_cost_usd
                    }
                    for provider_key, metrics in self._api_metrics.items()
                },
                "system": {
                    "total_requests": self._system_metrics.total_requests,
                    "successful_requests": self._system_metrics.successful_requests,
                    "failed_requests": self._system_metrics.failed_requests,
                    "success_rate": (
                        self._system_metrics.successful_requests / max(self._system_metrics.total_requests, 1) * 100
                    ),
                    "total_processing_time_ms": self._system_metrics.total_processing_time_ms,
                    "average_processing_time_ms": (
                        self._system_metrics.total_processing_time_ms / max(self._system_metrics.total_requests, 1)
                    ),
                    "uptime_hours": (datetime.now(timezone.utc) - self._system_metrics.last_reset).total_seconds() / 3600,
                    "last_reset": self._system_metrics.last_reset.isoformat()
                },
                "cache": {
                    "hits": self._cache_metrics.hits,
                    "misses": self._cache_metrics.misses,
                    "sets": self._cache_metrics.sets,
                    "deletes": self._cache_metrics.deletes,
                    "errors": self._cache_metrics.errors,
                    "hit_rate": self._cache_metrics.hit_rate,
                    "total_requests": self._cache_metrics.hits + self._cache_metrics.misses
                },
                "errors": {
                    "total_errors": len(self._error_logs),
                    "recent_errors": self._error_logs[-10:] if self._error_logs else []
                }
            }
    
    def reset_metrics(self):
        """Reset all metrics (useful for testing or periodic resets)."""
        with self._lock:
            self._processing_metrics = ProcessingMetrics()
            self._api_metrics.clear()
            self._system_metrics = SystemMetrics()
            self._cache_metrics = CacheMetrics()
            self._error_logs.clear()
            logger.info("Metrics reset successfully")

# Global metrics service instance
metrics_service = MetricsService()
