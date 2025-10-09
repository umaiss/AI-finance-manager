// src/components/CacheDataPanel.tsx
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Database,
    RefreshCw,
    Clock,
    Tag,
    TrendingUp,
    ShoppingCart,
    Car,
    Utensils,
    Heart,
    Home,
    Gamepad2,
    Shield,
    Zap,
    Package,
    Building2
} from 'lucide-react';

interface CachedMerchant {
    category: string;
    rationale: string;
    confidence: number;
    provider: string;
    model: string;
    cached_at: string;
    description_keywords: string[];
    cache_key: string;
}

interface CacheDataResponse {
    cached_merchants: CachedMerchant[];
    total_cached: number;
    timestamp: string;
}

const categoryIcons: Record<string, React.ReactNode> = {
    'Food & Dining': <Utensils className="w-4 h-4" />,
    'Transportation': <Car className="w-4 h-4" />,
    'Shopping': <ShoppingCart className="w-4 h-4" />,
    'Healthcare': <Heart className="w-4 h-4" />,
    'Entertainment': <Gamepad2 className="w-4 h-4" />,
    'Utilities': <Zap className="w-4 h-4" />,
    'Insurance': <Shield className="w-4 h-4" />,
    'Miscellaneous': <Package className="w-4 h-4" />,
    'Education': <Building2 className="w-4 h-4" />,
    'Income': <TrendingUp className="w-4 h-4" />,
    'Investment': <TrendingUp className="w-4 h-4" />,
    'Savings': <TrendingUp className="w-4 h-4" />
};

const categoryColors: Record<string, string> = {
    'Food & Dining': 'bg-orange-100 text-orange-800 border-orange-200',
    'Transportation': 'bg-blue-100 text-blue-800 border-blue-200',
    'Shopping': 'bg-purple-100 text-purple-800 border-purple-200',
    'Healthcare': 'bg-red-100 text-red-800 border-red-200',
    'Entertainment': 'bg-pink-100 text-pink-800 border-pink-200',
    'Utilities': 'bg-yellow-100 text-yellow-800 border-yellow-200',
    'Insurance': 'bg-green-100 text-green-800 border-green-200',
    'Miscellaneous': 'bg-gray-100 text-gray-800 border-gray-200',
    'Education': 'bg-indigo-100 text-indigo-800 border-indigo-200',
    'Income': 'bg-emerald-100 text-emerald-800 border-emerald-200',
    'Investment': 'bg-teal-100 text-teal-800 border-teal-200',
    'Savings': 'bg-cyan-100 text-cyan-800 border-cyan-200'
};

export default function CacheDataPanel() {
    const [cacheData, setCacheData] = useState<CacheDataResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchCacheData = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await fetch('http://localhost:8000/cache/data');
            if (!response.ok) {
                throw new Error('Failed to fetch cache data');
            }
            const data = await response.json();
            setCacheData(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to fetch cache data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCacheData();
    }, []);

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString();
    };

    const getProviderBadgeColor = (provider: string) => {
        switch (provider) {
            case 'cache':
                return 'bg-green-100 text-green-800 border-green-200';
            case 'OpenAI':
                return 'bg-blue-100 text-blue-800 border-blue-200';
            case 'Anthropic':
                return 'bg-purple-100 text-purple-800 border-purple-200';
            default:
                return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    const getConfidenceColor = (confidence: number) => {
        if (confidence >= 0.9) return 'text-green-600';
        if (confidence >= 0.7) return 'text-yellow-600';
        return 'text-red-600';
    };

    if (loading) {
        return (
            <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                <CardContent className="p-6">
                    <div className="flex items-center justify-center">
                        <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" />
                        <span className="ml-2 text-indigo-600">Loading cached data...</span>
                    </div>
                </CardContent>
            </Card>
        );
    }

    if (error) {
        return (
            <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                <CardContent className="p-6">
                    <div className="text-center text-red-600">
                        <p>Error: {error}</p>
                        <Button onClick={fetchCacheData} className="mt-2">
                            <RefreshCw className="w-4 h-4 mr-2" />
                            Retry
                        </Button>
                    </div>
                </CardContent>
            </Card>
        );
    }

    if (!cacheData) {
        return null;
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
        >
            <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-2 text-indigo-700">
                            <Database className="w-5 h-5" />
                            Redis Cache Data
                        </CardTitle>
                        <Button onClick={fetchCacheData} variant="outline" size="sm">
                            <RefreshCw className="w-4 h-4 mr-2" />
                            Refresh
                        </Button>
                    </div>
                </CardHeader>
                <CardContent>
                    {/* Summary Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                            <Database className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                            <div className="text-2xl font-bold text-blue-800">
                                {cacheData.total_cached}
                            </div>
                            <div className="text-sm text-blue-600">Total Cached</div>
                        </div>

                        <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                            <Clock className="w-6 h-6 text-green-600 mx-auto mb-2" />
                            <div className="text-2xl font-bold text-green-800">
                                {new Set(cacheData.cached_merchants.map(m => m.category)).size}
                            </div>
                            <div className="text-sm text-green-600">Categories</div>
                        </div>

                        <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
                            <Tag className="w-6 h-6 text-purple-600 mx-auto mb-2" />
                            <div className="text-2xl font-bold text-purple-800">
                                {cacheData.cached_merchants.reduce((acc, m) => acc + m.description_keywords.length, 0)}
                            </div>
                            <div className="text-sm text-purple-600">Keywords</div>
                        </div>
                    </div>

                    {/* Cached Merchants List */}
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold text-gray-800 mb-4">
                            Cached Merchant Categorizations
                        </h3>

                        <div className="grid gap-4 max-h-96 overflow-y-auto">
                            {cacheData.cached_merchants.map((merchant, index) => (
                                <motion.div
                                    key={merchant.cache_key}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    className="bg-gray-50 border border-gray-200 rounded-lg p-4"
                                >
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                            {categoryIcons[merchant.category] || <Package className="w-4 h-4" />}
                                            <Badge className={`${categoryColors[merchant.category] || categoryColors['Miscellaneous']}`}>
                                                {merchant.category}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Badge className={getProviderBadgeColor(merchant.provider)}>
                                                {merchant.provider}
                                            </Badge>
                                            <span className={`text-sm font-medium ${getConfidenceColor(merchant.confidence)}`}>
                                                {(merchant.confidence * 100).toFixed(0)}%
                                            </span>
                                        </div>
                                    </div>

                                    <p className="text-sm text-gray-700 mb-3">
                                        {merchant.rationale}
                                    </p>

                                    <div className="flex items-center justify-between">
                                        <div className="flex flex-wrap gap-1">
                                            {merchant.description_keywords.map((keyword, idx) => (
                                                <Badge key={idx} variant="outline" className="text-xs">
                                                    {keyword}
                                                </Badge>
                                            ))}
                                        </div>
                                        <div className="text-xs text-gray-500">
                                            {formatDate(merchant.cached_at)}
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>

                    {/* Cache Info */}
                    <div className="mt-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg">
                        <div className="flex items-center justify-between">
                            <div>
                                <h4 className="font-semibold text-gray-800">Cache Information</h4>
                                <p className="text-sm text-gray-600">
                                    Last updated: {formatDate(cacheData.timestamp)}
                                </p>
                            </div>
                            <div className="text-right">
                                <div className="text-sm text-gray-600">
                                    Cache Key Format: merchant:hash
                                </div>
                                <div className="text-xs text-gray-500">
                                    TTL: 30 days
                                </div>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </motion.div>
    );
}
