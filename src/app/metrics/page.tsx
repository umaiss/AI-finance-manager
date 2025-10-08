"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    BarChart3,
    TrendingUp,
    Activity,
    ArrowLeft,
    Monitor,
    Zap
} from "lucide-react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import MetricsPanel from "@/components/MetricsPanel";

export default function MetricsPage() {
    const router = useRouter();

    return (
        <div className="space-y-8">
            {/* Header */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center"
            >
                <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-2">
                    System Metrics & Observability
                </h1>
                <p className="text-gray-600 max-w-2xl mx-auto">
                    Monitor system performance, AI operations, and cost controls in real-time
                </p>
            </motion.div>

            {/* Quick Stats Cards */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="grid grid-cols-1 md:grid-cols-3 gap-6"
            >
                <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
                    <CardContent className="p-6 text-center">
                        <Activity className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                        <div className="text-2xl font-bold text-blue-800">Real-time</div>
                        <div className="text-sm text-blue-600">Live System Monitoring</div>
                    </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
                    <CardContent className="p-6 text-center">
                        <BarChart3 className="w-8 h-8 text-green-600 mx-auto mb-2" />
                        <div className="text-2xl font-bold text-green-800">AI Metrics</div>
                        <div className="text-sm text-green-600">LLM Performance Tracking</div>
                    </CardContent>
                </Card>

                <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
                    <CardContent className="p-6 text-center">
                        <Zap className="w-8 h-8 text-purple-600 mx-auto mb-2" />
                        <div className="text-2xl font-bold text-purple-800">Cost Control</div>
                        <div className="text-sm text-purple-600">Token Usage & Limits</div>
                    </CardContent>
                </Card>
            </motion.div>

            {/* Metrics Panel */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
            >
                <MetricsPanel />
            </motion.div>

            {/* Action Buttons */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="flex justify-center gap-4"
            >
                <Button
                    onClick={() => router.push("/analyze")}
                    variant="outline"
                    className="border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Analysis
                </Button>
                <Button
                    onClick={() => router.push("/")}
                    className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                >
                    Go Home
                </Button>
            </motion.div>
        </div>
    );
}
