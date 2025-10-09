"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Loader2,
    BarChart3,
    Download,
    TrendingUp,
    DollarSign,
    PieChart,
    AlertCircle,
    CheckCircle,
    ArrowLeft,
    Eye,
    Calendar,
    Target,
    Brain,
    Zap
} from "lucide-react";
import CategoryChart from "@/components/CategoryChart";
import DataTable from "@/components/DataTable";
import InsightsPanel from "@/components/InsightsPanel";
import CacheDataPanel from "@/components/CacheDataPanel";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";

export default function AnalyzePage() {
    const [rows, setRows] = useState<any[]>([]);
    const [summary, setSummary] = useState<{ [key: string]: number }>({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [analysisComplete, setAnalysisComplete] = useState(false);
    const [llmStats, setLLMStats] = useState<any>(null);
    const [insights, setInsights] = useState<any>(null);
    const [insightsLoading, setInsightsLoading] = useState(false);
    const router = useRouter();

    const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

    useEffect(() => {
        const raw = sessionStorage.getItem("transactions_raw");
        const llmConfigRaw = sessionStorage.getItem("llm_config");

        if (!raw) {
            setError("Please upload a CSV first.");
            return;
        }

        const parsed = JSON.parse(raw);
        const llmConfig = llmConfigRaw ? JSON.parse(llmConfigRaw) : {
            provider_name: "OpenAI",
            model: "gpt-3.5-turbo",
            use_llm: true
        };

        if (!Array.isArray(parsed) || parsed.length === 0) {
            setError("No valid transactions found.");
            return;
        }

        (async () => {
            setLoading(true);
            try {
                const res = await fetch(`${API_URL}/categorize`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        rows: parsed,
                        provider_name: llmConfig.provider_name,
                        model: llmConfig.model,
                        use_llm: llmConfig.use_llm
                    }),
                });
                const json = await res.json();
                if (!res.ok) throw new Error(json.detail || "Failed to categorize");
                setRows(json.data);
                setSummary(json.summary);
                setLLMStats(json.stats);
                setInsights(json.insights || null);
                setAnalysisComplete(true);
            } catch (err: any) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const downloadCSV = () => {
        const csvRows = [
            ["date", "description", "amount", "currency", "category", "rationale"],
            ...rows.map((r) => [r.date, r.description, r.amount, r.currency, r.category || "", r.rationale || ""]),
        ];
        const csv = csvRows.map((r) => r.join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "transactions_categorized_with_insights.csv";
        a.click();
        URL.revokeObjectURL(url);
    };

    const getTotalSpending = () => {
        return Object.values(summary).reduce((sum, amount) => sum + Math.abs(amount), 0);
    };

    const getTopCategory = () => {
        const entries = Object.entries(summary);
        if (entries.length === 0) return null;
        return entries.reduce((max, [category, amount]) =>
            Math.abs(amount) > Math.abs(max[1]) ? [category, amount] : max
        );
    };

    const getTransactionCount = () => rows.length;

    const getDateRange = () => {
        if (rows.length === 0) return null;
        const dates = rows.map(r => new Date(r.date)).sort();
        return {
            start: dates[0].toLocaleDateString(),
            end: dates[dates.length - 1].toLocaleDateString()
        };
    };

    if (error) {
        return (
            <div className="space-y-8">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center"
                >
                    <div className="text-6xl mb-4">😔</div>
                    <h1 className="text-3xl font-bold text-gray-800 mb-4">Analysis Failed</h1>
                    <p className="text-gray-600 mb-8">{error}</p>
                    <div className="flex justify-center gap-4">
                        <Button
                            onClick={() => router.push("/upload")}
                            className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                        >
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            Upload Data
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => router.push("/")}
                        >
                            Go Home
                        </Button>
                    </div>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {/* Header */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center"
            >
                <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-2">
                    Financial Analysis
                </h1>
                <p className="text-gray-600 max-w-2xl mx-auto">
                    AI-powered insights into your spending patterns and financial behavior
                </p>
            </motion.div>

            {/* Loading State */}
            <AnimatePresence>
                {loading && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="text-center"
                    >
                        <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                            <CardContent className="py-12">
                                <div className="space-y-4">
                                    <Loader2 className="w-12 h-12 animate-spin text-indigo-600 mx-auto" />
                                    <h3 className="text-xl font-semibold text-gray-800">Analyzing Your Data</h3>
                                    <p className="text-gray-600">
                                        Our AI is categorizing your transactions and generating insights...
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Analysis Results */}
            <AnimatePresence>
                {!loading && !error && analysisComplete && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="space-y-8"
                    >
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.3 }}
                            >
                                <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
                                    <CardContent className="p-6 text-center">
                                        <DollarSign className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                                        <div className="text-2xl font-bold text-blue-800">
                                            ${getTotalSpending().toFixed(2)}
                                        </div>
                                        <div className="text-sm text-blue-600">Total Spending</div>
                                    </CardContent>
                                </Card>
                            </motion.div>

                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.4 }}
                            >
                                <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
                                    <CardContent className="p-6 text-center">
                                        <Calendar className="w-8 h-8 text-green-600 mx-auto mb-2" />
                                        <div className="text-2xl font-bold text-green-800">
                                            {getTransactionCount()}
                                        </div>
                                        <div className="text-sm text-green-600">Transactions</div>
                                    </CardContent>
                                </Card>
                            </motion.div>

                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.5 }}
                            >
                                <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
                                    <CardContent className="p-6 text-center">
                                        <Target className="w-8 h-8 text-purple-600 mx-auto mb-2" />
                                        <div className="text-2xl font-bold text-purple-800">
                                            {Object.keys(summary).length}
                                        </div>
                                        <div className="text-sm text-purple-600">Categories</div>
                                    </CardContent>
                                </Card>
                            </motion.div>

                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.6 }}
                            >
                                <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
                                    <CardContent className="p-6 text-center">
                                        <TrendingUp className="w-8 h-8 text-orange-600 mx-auto mb-2" />
                                        <div className="text-lg font-bold text-orange-800">
                                            {getTopCategory()?.[0] || "N/A"}
                                        </div>
                                        <div className="text-sm text-orange-600">Top Category</div>
                                    </CardContent>
                                </Card>
                            </motion.div>
                        </div>

                        {/* Success Message */}
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            transition={{ delay: 0.7 }}
                            className="flex items-center gap-2 text-green-600 bg-green-50 border border-green-200 rounded-lg p-4"
                        >
                            <CheckCircle className="w-5 h-5" />
                            <span className="font-medium">Analysis complete! Your transactions have been categorized and analyzed.</span>
                        </motion.div>

                        {/* LLM Stats */}
                        {llmStats && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.75 }}
                            >
                                <Card className="bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200">
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2 text-purple-700">
                                            <Brain className="w-5 h-5" />
                                            AI Categorization Results
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                            <div className="bg-white/60 rounded-lg p-4 text-center">
                                                <div className="text-2xl font-bold text-purple-800">
                                                    {llmStats.before_llm?.rule_categorized || 0}
                                                </div>
                                                <div className="text-sm text-purple-600">Rule-Based</div>
                                            </div>
                                            <div className="bg-white/60 rounded-lg p-4 text-center">
                                                <div className="text-2xl font-bold text-indigo-800">
                                                    {llmStats.before_llm?.unknown_transactions || 0}
                                                </div>
                                                <div className="text-sm text-indigo-600">Unknown (Before AI)</div>
                                            </div>
                                            <div className="bg-white/60 rounded-lg p-4 text-center">
                                                <div className="text-2xl font-bold text-green-800">
                                                    {llmStats.after_llm?.rule_categorized || 0}
                                                </div>
                                                <div className="text-sm text-green-600">Total Categorized</div>
                                            </div>
                                            <div className="bg-white/60 rounded-lg p-4 text-center">
                                                <div className="text-2xl font-bold text-orange-800">
                                                    {llmStats.llm_used ? llmStats.provider : 'Disabled'}
                                                </div>
                                                <div className="text-sm text-orange-600">AI Provider</div>
                                            </div>
                                        </div>
                                        {llmStats.llm_used && (
                                            <div className="mt-4 p-3 bg-white/40 rounded-lg">
                                                <p className="text-sm text-gray-700">
                                                    <Zap className="w-4 h-4 inline mr-1" />
                                                    AI Model: <span className="font-semibold">{llmStats.model}</span>
                                                </p>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </motion.div>
                        )}

                        {/* Chart Section */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.8 }}
                        >
                            <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-indigo-700">
                                        <PieChart className="w-5 h-5" />
                                        Spending Breakdown by Category
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <CategoryChart totals={summary} />
                                </CardContent>
                            </Card>
                        </motion.div>

                        {/* AI Insights Section */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.9 }}
                        >
                            <InsightsPanel
                                insights={insights}
                                loading={insightsLoading}
                                error={null}
                            />
                        </motion.div>

                        {/* Cache Data Section */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 1.0 }}
                        >
                            <CacheDataPanel />
                        </motion.div>

                        {/* Data Table Section */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 1.1 }}
                        >
                            <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="flex items-center gap-2 text-indigo-700">
                                            <Eye className="w-5 h-5" />
                                            Categorized Transactions
                                        </CardTitle>
                                        <Button
                                            onClick={downloadCSV}
                                            className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                                        >
                                            <Download className="w-4 h-4 mr-2" />
                                            Export Enhanced CSV
                                        </Button>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <DataTable rows={rows} />
                                </CardContent>
                            </Card>
                        </motion.div>

                        {/* Action Buttons */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 1.2 }}
                            className="flex justify-center gap-4"
                        >
                            <Button
                                onClick={() => router.push("/upload")}
                                variant="outline"
                                className="border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                            >
                                <ArrowLeft className="w-4 h-4 mr-2" />
                                Upload New Data
                            </Button>
                            <Button
                                onClick={() => router.push("/")}
                                className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                            >
                                Go Home
                            </Button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
