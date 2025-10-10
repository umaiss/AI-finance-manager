"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Activity,
    TrendingUp,
    Clock,
    DollarSign,
    AlertCircle,
    CheckCircle,
    RefreshCw,
    Zap,
    Database,
    BarChart3,
    Cpu,
    Server
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface MetricsData {
    processing: {
        total_rows_processed: number;
        unknown_rows: number;
        categorized_rows: number;
        rule_based_categorized: number;
        llm_categorized: number;
        total_processing_time_ms: number;
        average_processing_time_ms: number;
        batch_count: number;
        chunk_count: number;
    };
    api: {
        [key: string]: {
            provider: string;
            model: string;
            calls_made: number;
            successful_calls: number;
            failed_calls: number;
            success_rate: number;
            average_latency_ms: number;
            total_latency_ms: number;
            tokens_sent: number;
            tokens_received: number;
            estimated_cost_usd: number;
        };
    };
    system: {
        total_requests: number;
        successful_requests: number;
        failed_requests: number;
        success_rate: number;
        total_processing_time_ms: number;
        average_processing_time_ms: number;
        uptime_hours: number;
        last_reset: string;
    };
    cache: {
        hits: number;
        misses: number;
        sets: number;
        deletes: number;
        errors: number;
        hit_rate: number;
        total_requests: number;
    };
    errors: {
        total_errors: number;
        recent_errors: Array<{
            timestamp: string;
            error_type: string;
            error_message: string;
            context: any;
        }>;
    };
}

interface HealthData {
    status: string;
    success_rate: number;
    total_requests: number;
    uptime_hours: number;
    timestamp: string;
}

export default function MetricsPanel() {
    const [metrics, setMetrics] = useState<MetricsData | null>(null);
    const [health, setHealth] = useState<HealthData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

    const fetchMetrics = async () => {
        try {
            setLoading(true);
            const [metricsResponse, healthResponse] = await Promise.all([
                fetch(`${API_URL}/metrics`),
                fetch(`${API_URL}/health`)
            ]);

            if (!metricsResponse.ok || !healthResponse.ok) {
                throw new Error("Failed to fetch metrics");
            }

            const metricsData = await metricsResponse.json();
            const healthData = await healthResponse.json();

            setMetrics(metricsData);
            setHealth(healthData);
            setLastUpdated(new Date());
            setError(null);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const resetMetrics = async () => {
        try {
            const response = await fetch(`${API_URL}/metrics/reset`, {
                method: "POST"
            });

            if (!response.ok) {
                throw new Error("Failed to reset metrics");
            }

            // Refresh metrics after reset
            await fetchMetrics();
        } catch (err: any) {
            setError(err.message);
        }
    };

    useEffect(() => {
        fetchMetrics();
        // Auto-refresh every 30 seconds
        const interval = setInterval(fetchMetrics, 30000);
        return () => clearInterval(interval);
    }, []);

    const getHealthStatusColor = (status: string) => {
        switch (status) {
            case "healthy": return "text-green-600 bg-green-50 border-green-200";
            case "degraded": return "text-yellow-600 bg-yellow-50 border-yellow-200";
            case "unhealthy": return "text-red-600 bg-red-50 border-red-200";
            default: return "text-gray-600 bg-gray-50 border-gray-200";
        }
    };

    const getHealthIcon = (status: string) => {
        switch (status) {
            case "healthy": return <CheckCircle className="w-5 h-5" />;
            case "degraded": return <AlertCircle className="w-5 h-5" />;
            case "unhealthy": return <AlertCircle className="w-5 h-5" />;
            default: return <Activity className="w-5 h-5" />;
        }
    };

    if (loading && !metrics) {
        return (
            <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                <CardContent className="py-12">
                    <div className="flex items-center justify-center space-x-2">
                        <RefreshCw className="w-5 h-5 animate-spin text-indigo-600" />
                        <span className="text-gray-600">Loading system metrics...</span>
                    </div>
                </CardContent>
            </Card>
        );
    }

    if (error) {
        return (
            <Card className="bg-red-50 border-red-200">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-red-700">
                        <AlertCircle className="w-5 h-5" />
                        Metrics Error
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-red-600 mb-4">{error}</p>
                    <Button onClick={fetchMetrics} variant="outline" className="border-red-300 text-red-700 hover:bg-red-100">
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Retry
                    </Button>
                </CardContent>
            </Card>
        );
    }

    if (!metrics || !health) return null;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                        System Metrics & Observability
                    </h2>
                    <p className="text-gray-600">
                        Real-time monitoring of system performance and AI operations
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        onClick={fetchMetrics}
                        variant="outline"
                        size="sm"
                        className="border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                    >
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Refresh
                    </Button>
                    <Button
                        onClick={resetMetrics}
                        variant="outline"
                        size="sm"
                        className="border-red-200 text-red-700 hover:bg-red-50"
                    >
                        Reset Metrics
                    </Button>
                </div>
            </div>

            {/* Health Status */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <Card className={`border-2 ${getHealthStatusColor(health.status)}`}>
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                {getHealthIcon(health.status)}
                                <div>
                                    <h3 className="font-semibold text-lg">System Health: {health.status.toUpperCase()}</h3>
                                    <p className="text-sm opacity-80">
                                        Success Rate: {health?.success_rate?.toFixed(1)}% •
                                        Uptime: {health?.uptime_hours?.toFixed(1)}h •
                                        Requests: {health.total_requests}
                                    </p>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-sm opacity-80">
                                    Last Updated: {lastUpdated?.toLocaleTimeString()}
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>

            {/* Processing Metrics */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
            >
                <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-indigo-700">
                            <Database className="w-5 h-5" />
                            Processing Metrics
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                                <Database className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-blue-800">
                                    {metrics.processing.total_rows_processed.toLocaleString()}
                                </div>
                                <div className="text-sm text-blue-600">Total Rows Processed</div>
                            </div>

                            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                                <CheckCircle className="w-6 h-6 text-green-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-green-800">
                                    {metrics.processing.categorized_rows.toLocaleString()}
                                </div>
                                <div className="text-sm text-green-600">Categorized Rows</div>
                            </div>

                            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
                                <Zap className="w-6 h-6 text-purple-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-purple-800">
                                    {metrics.processing.llm_categorized.toLocaleString()}
                                </div>
                                <div className="text-sm text-purple-600">AI Categorized</div>
                            </div>

                            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 text-center">
                                <Clock className="w-6 h-6 text-orange-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-orange-800">
                                    {metrics.processing.average_processing_time_ms.toFixed(0)}ms
                                </div>
                                <div className="text-sm text-orange-600">Avg Processing Time</div>
                            </div>
                        </div>

                        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                                <div className="text-lg font-bold text-gray-800">
                                    {metrics.processing.batch_count}
                                </div>
                                <div className="text-sm text-gray-600">Total Batches</div>
                            </div>

                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                                <div className="text-lg font-bold text-gray-800">
                                    {metrics.processing.chunk_count}
                                </div>
                                <div className="text-sm text-gray-600">Total Chunks</div>
                            </div>

                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                                <div className="text-lg font-bold text-gray-800">
                                    {metrics.processing.unknown_rows.toLocaleString()}
                                </div>
                                <div className="text-sm text-gray-600">Unknown Rows</div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>

            {/* API Metrics */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
            >
                <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-indigo-700">
                            <BarChart3 className="w-5 h-5" />
                            API Performance Metrics
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {Object.keys(metrics.api).length === 0 ? (
                            <div className="text-center py-8 text-gray-500">
                                <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                                <p>No API calls recorded yet</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {Object.entries(metrics.api).map(([key, apiMetrics]) => (
                                    <div key={key} className="bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-lg p-4">
                                        <div className="flex items-center justify-between mb-3">
                                            <h4 className="font-semibold text-purple-800">
                                                {apiMetrics.provider} - {apiMetrics.model}
                                            </h4>
                                            <div className="text-sm text-purple-600">
                                                Success Rate: {apiMetrics.success_rate.toFixed(1)}%
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                            <div className="text-center">
                                                <div className="text-lg font-bold text-purple-800">
                                                    {apiMetrics.calls_made}
                                                </div>
                                                <div className="text-xs text-purple-600">Total Calls</div>
                                            </div>

                                            <div className="text-center">
                                                <div className="text-lg font-bold text-green-800">
                                                    {apiMetrics.successful_calls}
                                                </div>
                                                <div className="text-xs text-green-600">Successful</div>
                                            </div>

                                            <div className="text-center">
                                                <div className="text-lg font-bold text-orange-800">
                                                    {apiMetrics.average_latency_ms.toFixed(0)}ms
                                                </div>
                                                <div className="text-xs text-orange-600">Avg Latency</div>
                                            </div>

                                            <div className="text-center">
                                                <div className="text-lg font-bold text-blue-800">
                                                    ${apiMetrics.estimated_cost_usd.toFixed(4)}
                                                </div>
                                                <div className="text-xs text-blue-600">Total Cost</div>
                                            </div>
                                        </div>

                                        <div className="mt-3 grid grid-cols-2 gap-4 text-sm">
                                            <div className="text-gray-600">
                                                Tokens Sent: {apiMetrics.tokens_sent.toLocaleString()}
                                            </div>
                                            <div className="text-gray-600">
                                                Tokens Received: {apiMetrics.tokens_received.toLocaleString()}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </motion.div>

            {/* Cache Metrics */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
            >
                <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-indigo-700">
                            <Database className="w-5 h-5" />
                            Redis Cache Performance
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                                <CheckCircle className="w-6 h-6 text-green-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-green-800">
                                    {metrics.cache.hits.toLocaleString()}
                                </div>
                                <div className="text-sm text-green-600">Cache Hits</div>
                            </div>

                            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 text-center">
                                <AlertCircle className="w-6 h-6 text-orange-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-orange-800">
                                    {metrics.cache.misses.toLocaleString()}
                                </div>
                                <div className="text-sm text-orange-600">Cache Misses</div>
                            </div>

                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                                <TrendingUp className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-blue-800">
                                    {metrics.cache.hit_rate.toFixed(1)}%
                                </div>
                                <div className="text-sm text-blue-600">Hit Rate</div>
                            </div>

                            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
                                <Activity className="w-6 h-6 text-purple-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-purple-800">
                                    {metrics.cache.sets.toLocaleString()}
                                </div>
                                <div className="text-sm text-purple-600">Cache Sets</div>
                            </div>
                        </div>

                        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                                <div className="text-lg font-bold text-gray-800">
                                    {metrics.cache.total_requests.toLocaleString()}
                                </div>
                                <div className="text-sm text-gray-600">Total Cache Requests</div>
                            </div>

                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                                <div className="text-lg font-bold text-gray-800">
                                    {metrics.cache.deletes.toLocaleString()}
                                </div>
                                <div className="text-sm text-gray-600">Cache Deletes</div>
                            </div>

                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
                                <div className="text-lg font-bold text-gray-800">
                                    {metrics.cache.errors.toLocaleString()}
                                </div>
                                <div className="text-sm text-gray-600">Cache Errors</div>
                            </div>
                        </div>

                        {/* Cache Performance Indicator */}
                        <div className="mt-6 p-4 bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h4 className="font-semibold text-gray-800">Cache Performance</h4>
                                    <p className="text-sm text-gray-600">
                                        {metrics.cache.hit_rate >= 80
                                            ? "Excellent cache performance - most requests served from cache"
                                            : metrics.cache.hit_rate >= 60
                                                ? "Good cache performance - majority of requests served from cache"
                                                : metrics.cache.hit_rate >= 40
                                                    ? "Moderate cache performance - some requests served from cache"
                                                    : "Low cache performance - most requests require LLM processing"
                                        }
                                    </p>
                                </div>
                                <div className="text-right">
                                    <div className="text-2xl font-bold text-green-800">
                                        {metrics.cache.hit_rate.toFixed(1)}%
                                    </div>
                                    <div className="text-sm text-green-600">Hit Rate</div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
            >
                <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-indigo-700">
                            <Server className="w-5 h-5" />
                            System Overview
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                                <Activity className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-blue-800">
                                    {metrics.system.total_requests.toLocaleString()}
                                </div>
                                <div className="text-sm text-blue-600">Total Requests</div>
                            </div>

                            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                                <TrendingUp className="w-6 h-6 text-green-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-green-800">
                                    {metrics.system.success_rate.toFixed(1)}%
                                </div>
                                <div className="text-sm text-green-600">Success Rate</div>
                            </div>

                            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
                                <Clock className="w-6 h-6 text-purple-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-purple-800">
                                    {metrics.system.uptime_hours.toFixed(1)}h
                                </div>
                                <div className="text-sm text-purple-600">Uptime</div>
                            </div>

                            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 text-center">
                                <Cpu className="w-6 h-6 text-orange-600 mx-auto mb-2" />
                                <div className="text-2xl font-bold text-orange-800">
                                    {metrics.system.average_processing_time_ms.toFixed(0)}ms
                                </div>
                                <div className="text-sm text-orange-600">Avg Response Time</div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>

            {/* Error Logs */}
            {metrics.errors.total_errors > 0 && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                >
                    <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-red-700">
                                <AlertCircle className="w-5 h-5" />
                                Recent Errors ({metrics.errors.total_errors} total)
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-3">
                                {metrics.errors.recent_errors.slice(0, 5).map((error, index) => (
                                    <div key={index} className="bg-red-50 border border-red-200 rounded-lg p-3">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="font-medium text-red-800">{error.error_type}</span>
                                            <span className="text-xs text-red-600">
                                                {new Date(error.timestamp).toLocaleString()}
                                            </span>
                                        </div>
                                        <p className="text-sm text-red-700">{error.error_message}</p>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>
            )}
        </div>
    );
}
