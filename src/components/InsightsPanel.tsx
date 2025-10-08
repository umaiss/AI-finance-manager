"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Brain,
    Lightbulb,
    Receipt,
    TrendingUp,
    DollarSign,
    AlertCircle,
    CheckCircle
} from "lucide-react";
import { motion } from "framer-motion";

interface Insights {
    summary: string;
    budget_tip: string;
    tax_hint: string;
}

interface InsightsPanelProps {
    insights: Insights | null;
    loading?: boolean;
    error?: string | null;
}

export default function InsightsPanel({ insights, loading, error }: InsightsPanelProps) {
    if (loading) {
        return (
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <Card className="bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-purple-700">
                            <Brain className="w-5 h-5" />
                            Generating AI Insights...
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-2 text-purple-600">
                            <div className="w-4 h-4 border-2 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
                            <span>Analyzing your spending patterns...</span>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        );
    }

    if (error) {
        return (
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <Card className="bg-red-50 border-red-200">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-red-700">
                            <AlertCircle className="w-5 h-5" />
                            Insights Unavailable
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-red-600">{error}</p>
                    </CardContent>
                </Card>
            </motion.div>
        );
    }

    if (!insights) {
        return null;
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
        >
            {/* Main Insights Card */}
            <Card className="bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-purple-700">
                        <Brain className="w-5 h-5" />
                        AI Financial Insights
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* Spending Summary */}
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.1 }}
                        className="bg-white/60 rounded-lg p-4 border border-purple-200"
                    >
                        <div className="flex items-start gap-3">
                            <div className="p-2 bg-blue-100 rounded-lg">
                                <TrendingUp className="w-5 h-5 text-blue-600" />
                            </div>
                            <div className="flex-1">
                                <h3 className="font-semibold text-gray-800 mb-2">Spending Summary</h3>
                                <p className="text-gray-700 leading-relaxed">{insights.summary}</p>
                            </div>
                        </div>
                    </motion.div>

                    {/* Budget Tip */}
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.2 }}
                        className="bg-white/60 rounded-lg p-4 border border-green-200"
                    >
                        <div className="flex items-start gap-3">
                            <div className="p-2 bg-green-100 rounded-lg">
                                <Lightbulb className="w-5 h-5 text-green-600" />
                            </div>
                            <div className="flex-1">
                                <h3 className="font-semibold text-gray-800 mb-2">Budget Tip</h3>
                                <p className="text-gray-700 leading-relaxed">{insights.budget_tip}</p>
                            </div>
                        </div>
                    </motion.div>

                    {/* Tax Hint */}
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 }}
                        className="bg-white/60 rounded-lg p-4 border border-orange-200"
                    >
                        <div className="flex items-start gap-3">
                            <div className="p-2 bg-orange-100 rounded-lg">
                                <Receipt className="w-5 h-5 text-orange-600" />
                            </div>
                            <div className="flex-1">
                                <h3 className="font-semibold text-gray-800 mb-2">Tax Planning Hint</h3>
                                <p className="text-gray-700 leading-relaxed">{insights.tax_hint}</p>
                            </div>
                        </div>
                    </motion.div>
                </CardContent>
            </Card>

            {/* Success Message */}
            <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                transition={{ delay: 0.4 }}
                className="flex items-center gap-2 text-green-600 bg-green-50 border border-green-200 rounded-lg p-3"
            >
                <CheckCircle className="w-5 h-5" />
                <span className="font-medium">AI insights generated successfully!</span>
            </motion.div>
        </motion.div>
    );
}
