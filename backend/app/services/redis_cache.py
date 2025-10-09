# backend/app/services/redis_cache.py
import json
import logging
import hashlib
import re
import os
from typing import Dict, List, Optional, Any, Tuple
from dataclasses import dataclass
import redis
from datetime import datetime, timezone, timedelta
from app.services.metrics_service import metrics_service

logger = logging.getLogger(__name__)

@dataclass
class CacheConfig:
    """Configuration for Redis cache."""
    host: str = "localhost"
    port: int = 6379
    db: int = 0
    password: Optional[str] = None
    decode_responses: bool = True
    socket_timeout: int = 5
    socket_connect_timeout: int = 5
    retry_on_timeout: bool = True
    max_connections: int = 20

@dataclass
class CacheStats:
    """Cache statistics."""
    hits: int = 0
    misses: int = 0
    sets: int = 0
    deletes: int = 0
    errors: int = 0

class MerchantCache:
    """Redis-based cache for merchant categorizations."""
    
    def __init__(self, config: Optional[CacheConfig] = None):
        # Use environment variables for Docker compatibility
        redis_url = os.getenv("REDIS_URL", "redis://localhost:6379")
        if redis_url.startswith("redis://"):
            # Parse Redis URL
            redis_url = redis_url.replace("redis://", "")
            if ":" in redis_url:
                host, port = redis_url.split(":")
                port = int(port)
            else:
                host = redis_url
                port = 6379
        else:
            host = os.getenv("REDIS_HOST", "localhost")
            port = int(os.getenv("REDIS_PORT", "6379"))
        
        self.config = config or CacheConfig(host=host, port=port)
        self.redis_client = None
        self.stats = CacheStats()
        self._connect()
        
        # Cache key prefixes
        self.MERCHANT_PREFIX = "merchant:"
        self.CATEGORY_PREFIX = "category:"
        self.INSIGHTS_PREFIX = "insights:"
        self.STATS_PREFIX = "stats:"
        
        # Cache TTL (Time To Live) in seconds
        self.MERCHANT_TTL = 86400 * 30  # 30 days
        self.CATEGORY_TTL = 86400 * 7   # 7 days
        self.INSIGHTS_TTL = 86400 * 3   # 3 days
        self.STATS_TTL = 3600           # 1 hour
    
    def _connect(self):
        """Connect to Redis server."""
        try:
            self.redis_client = redis.Redis(
                host=self.config.host,
                port=self.config.port,
                db=self.config.db,
                password=self.config.password,
                decode_responses=self.config.decode_responses,
                socket_timeout=self.config.socket_timeout,
                socket_connect_timeout=self.config.socket_connect_timeout,
                retry_on_timeout=self.config.retry_on_timeout,
                max_connections=self.config.max_connections
            )
            # Test connection
            self.redis_client.ping()
            logger.info(f"Connected to Redis at {self.config.host}:{self.config.port}")
        except Exception as e:
            logger.error(f"Failed to connect to Redis: {e}")
            self.redis_client = None
    
    def _is_connected(self) -> bool:
        """Check if Redis is connected."""
        if not self.redis_client:
            # Try to reconnect if client is None
            self._connect()
            return self.redis_client is not None
        try:
            self.redis_client.ping()
            return True
        except Exception:
            # Try to reconnect on failure
            logger.warning("Redis connection lost, attempting to reconnect...")
            self._connect()
            return self.redis_client is not None
    
    def _extract_merchant_keywords(self, description: str) -> List[str]:
        """Extract merchant keywords from transaction description."""
        if not description:
            return []
        
        # Clean and normalize description
        cleaned = re.sub(r'[^\w\s]', ' ', description.lower())
        words = cleaned.split()
        
        # Filter out common words and numbers
        stop_words = {
            'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
            'from', 'up', 'about', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
            'between', 'among', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
            'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must',
            'can', 'shall', 'pay', 'payment', 'card', 'debit', 'credit', 'transaction', 'purchase',
            'sale', 'pos', 'terminal', 'atm', 'withdrawal', 'deposit', 'transfer', 'online', 'web'
        }
        
        # Extract meaningful keywords (2+ characters, not numbers, not stop words)
        keywords = []
        for word in words:
            if (len(word) >= 2 and 
                not word.isdigit() and 
                word not in stop_words and
                not re.match(r'^\d+$', word)):
                keywords.append(word)
        
        return keywords[:5]  # Limit to top 5 keywords
    
    def _generate_cache_key(self, prefix: str, identifier: str) -> str:
        """Generate a cache key with prefix and identifier."""
        # Create a hash of the identifier for consistent key length
        hash_obj = hashlib.md5(identifier.encode('utf-8'))
        return f"{prefix}{hash_obj.hexdigest()}"
    
    def _generate_merchant_key(self, description: str) -> str:
        """Generate cache key for merchant categorization."""
        keywords = self._extract_merchant_keywords(description)
        merchant_id = " ".join(sorted(keywords))  # Sort for consistency
        return self._generate_cache_key(self.MERCHANT_PREFIX, merchant_id)
    
    def get_merchant_category(self, description: str) -> Optional[Dict[str, Any]]:
        """Get cached merchant categorization."""
        if not self._is_connected():
            self.stats.misses += 1
            return None
        
        try:
            cache_key = self._generate_merchant_key(description)
            cached_data = self.redis_client.get(cache_key)
            
            if cached_data:
                self.stats.hits += 1
                metrics_service.record_cache_operation("hit")
                logger.debug(f"Cache hit for merchant: {description[:50]}...")
                return json.loads(cached_data)
            else:
                self.stats.misses += 1
                metrics_service.record_cache_operation("miss")
                logger.debug(f"Cache miss for merchant: {description[:50]}...")
                return None
                
        except Exception as e:
            logger.error(f"Error getting merchant category from cache: {e}")
            self.stats.errors += 1
            metrics_service.record_cache_operation("error")
            return None
    
    def set_merchant_category(self, 
                            description: str, 
                            category: str, 
                            rationale: str,
                            confidence: float = 0.0,
                            provider: str = "",
                            model: str = "") -> bool:
        """Cache merchant categorization."""
        if not self._is_connected():
            return False
        
        try:
            cache_key = self._generate_merchant_key(description)
            cache_data = {
                "category": category,
                "rationale": rationale,
                "confidence": confidence,
                "provider": provider,
                "model": model,
                "cached_at": datetime.now(timezone.utc).isoformat(),
                "description_keywords": self._extract_merchant_keywords(description)
            }
            
            # Set with TTL
            self.redis_client.setex(
                cache_key, 
                self.MERCHANT_TTL, 
                json.dumps(cache_data)
            )
            
            self.stats.sets += 1
            metrics_service.record_cache_operation("set")
            logger.debug(f"Cached merchant category: {description[:50]}... -> {category}")
            return True
            
        except Exception as e:
            logger.error(f"Error setting merchant category in cache: {e}")
            self.stats.errors += 1
            metrics_service.record_cache_operation("error")
            return False
    
    def get_category_patterns(self, category: str) -> Optional[List[str]]:
        """Get cached patterns for a category."""
        if not self._is_connected():
            return None
        
        try:
            cache_key = self._generate_cache_key(self.CATEGORY_PREFIX, category)
            cached_data = self.redis_client.get(cache_key)
            
            if cached_data:
                self.stats.hits += 1
                return json.loads(cached_data)
            else:
                self.stats.misses += 1
                return None
                
        except Exception as e:
            logger.error(f"Error getting category patterns from cache: {e}")
            self.stats.errors += 1
            return None
    
    def set_category_patterns(self, category: str, patterns: List[str]) -> bool:
        """Cache patterns for a category."""
        if not self._is_connected():
            return False
        
        try:
            cache_key = self._generate_cache_key(self.CATEGORY_PREFIX, category)
            self.redis_client.setex(
                cache_key,
                self.CATEGORY_TTL,
                json.dumps(patterns)
            )
            
            self.stats.sets += 1
            logger.debug(f"Cached patterns for category: {category}")
            return True
            
        except Exception as e:
            logger.error(f"Error setting category patterns in cache: {e}")
            self.stats.errors += 1
            return False
    
    def get_insights_cache(self, transaction_hash: str) -> Optional[Dict[str, Any]]:
        """Get cached insights for similar transaction patterns."""
        if not self._is_connected():
            return None
        
        try:
            cache_key = self._generate_cache_key(self.INSIGHTS_PREFIX, transaction_hash)
            cached_data = self.redis_client.get(cache_key)
            
            if cached_data:
                self.stats.hits += 1
                return json.loads(cached_data)
            else:
                self.stats.misses += 1
                return None
                
        except Exception as e:
            logger.error(f"Error getting insights from cache: {e}")
            self.stats.errors += 1
            return None
    
    def set_insights_cache(self, 
                          transaction_hash: str, 
                          insights: Dict[str, Any]) -> bool:
        """Cache insights for transaction patterns."""
        if not self._is_connected():
            return False
        
        try:
            cache_key = self._generate_cache_key(self.INSIGHTS_PREFIX, transaction_hash)
            cache_data = {
                **insights,
                "cached_at": datetime.now(timezone.utc).isoformat()
            }
            
            self.redis_client.setex(
                cache_key,
                self.INSIGHTS_TTL,
                json.dumps(cache_data)
            )
            
            self.stats.sets += 1
            logger.debug(f"Cached insights for transaction pattern")
            return True
            
        except Exception as e:
            logger.error(f"Error setting insights in cache: {e}")
            self.stats.errors += 1
            return False
    
    def get_cache_stats(self) -> Dict[str, Any]:
        """Get cache statistics."""
        total_requests = self.stats.hits + self.stats.misses
        hit_rate = (self.stats.hits / total_requests * 100) if total_requests > 0 else 0
        
        return {
            "hits": self.stats.hits,
            "misses": self.stats.misses,
            "sets": self.stats.sets,
            "deletes": self.stats.deletes,
            "errors": self.stats.errors,
            "hit_rate": hit_rate,
            "total_requests": total_requests,
            "connected": self._is_connected()
        }
    
    def clear_cache(self, pattern: str = "*") -> bool:
        """Clear cache entries matching pattern."""
        if not self._is_connected():
            return False
        
        try:
            keys = self.redis_client.keys(pattern)
            if keys:
                deleted = self.redis_client.delete(*keys)
                self.stats.deletes += deleted
                logger.info(f"Cleared {deleted} cache entries matching pattern: {pattern}")
                return True
            return True
            
        except Exception as e:
            logger.error(f"Error clearing cache: {e}")
            self.stats.errors += 1
            return False
    
    def get_cache_info(self) -> Dict[str, Any]:
        """Get Redis cache information."""
        if not self._is_connected():
            return {"connected": False}
        
        try:
            info = self.redis_client.info()
            return {
                "connected": True,
                "redis_version": info.get("redis_version"),
                "used_memory_human": info.get("used_memory_human"),
                "connected_clients": info.get("connected_clients"),
                "total_commands_processed": info.get("total_commands_processed"),
                "keyspace": info.get("keyspace", {}),
                "stats": self.get_cache_stats()
            }
        except Exception as e:
            logger.error(f"Error getting cache info: {e}")
            return {"connected": False, "error": str(e)}
    
    def warm_up_cache(self, common_merchants: List[Dict[str, Any]]) -> int:
        """Warm up cache with common merchant categorizations."""
        if not self._is_connected():
            return 0
        
        warmed = 0
        for merchant in common_merchants:
            try:
                if self.set_merchant_category(
                    merchant["description"],
                    merchant["category"],
                    merchant.get("rationale", "Pre-cached merchant"),
                    merchant.get("confidence", 0.9),
                    merchant.get("provider", "cache"),
                    merchant.get("model", "pre-cached")
                ):
                    warmed += 1
            except Exception as e:
                logger.error(f"Error warming cache for merchant {merchant['description']}: {e}")
        
        logger.info(f"Warmed up cache with {warmed} merchant categorizations")
        return warmed
    
    def get_all_cached_data(self) -> List[Dict[str, Any]]:
        """Get all cached merchant data."""
        if not self._is_connected():
            return []
        
        try:
            # Get all merchant keys
            merchant_keys = self.redis_client.keys(f"{self.MERCHANT_PREFIX}*")
            cached_data = []
            
            for key in merchant_keys:
                try:
                    cached_value = self.redis_client.get(key)
                    if cached_value:
                        data = json.loads(cached_value)
                        # Add the original key for reference
                        data["cache_key"] = key
                        cached_data.append(data)
                except Exception as e:
                    logger.warning(f"Error parsing cached data for key {key}: {e}")
                    continue
            
            logger.info(f"Retrieved {len(cached_data)} cached merchant entries")
            return cached_data
            
        except Exception as e:
            logger.error(f"Error getting all cached data: {e}")
            return []

# Global cache instance
merchant_cache = MerchantCache()
