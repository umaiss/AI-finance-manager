"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Brain,
    Settings,
    CheckCircle,
    AlertCircle,
    Loader2,
    Sparkles,
    Zap
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Provider {
    name: string;
    model: string;
    display_name: string;
}

interface LLMConfig {
    provider_name: string;
    model: string;
    use_llm: boolean;
}

interface LLMConfigProps {
    onConfigChange: (config: LLMConfig) => void;
    initialConfig?: LLMConfig;
}

export default function LLMConfigPanel({ onConfigChange, initialConfig }: LLMConfigProps) {
    const [providers, setProviders] = useState<Provider[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [config, setConfig] = useState<LLMConfig>(
        initialConfig || {
            provider_name: "OpenAI",
            model: "gpt-3.5-turbo",
            use_llm: true
        }
    );

    const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

    useEffect(() => {
        fetchProviders();
    }, []);

    useEffect(() => {
        onConfigChange(config);
    }, [config, onConfigChange]);

    const fetchProviders = async () => {
        try {
            setLoading(true);
            const response = await fetch(`${API_URL}/providers`);
            if (!response.ok) throw new Error("Failed to fetch providers");

            const data = await response.json();
            setProviders(data.providers || []);

            // Set default if no providers available
            if (data.providers.length === 0) {
                setConfig(prev => ({ ...prev, use_llm: false }));
            }
        } catch (err: any) {
            setError(err.message);
            setConfig(prev => ({ ...prev, use_llm: false }));
        } finally {
            setLoading(false);
        }
    };

    const handleProviderChange = (provider: Provider) => {
        setConfig(prev => ({
            ...prev,
            provider_name: provider.name,
            model: provider.model
        }));
    };

    const handleLLMToggle = (use_llm: boolean) => {
        setConfig(prev => ({ ...prev, use_llm }));
    };

    const getProviderStatus = () => {
        if (loading) return { status: "loading", message: "Loading providers..." };
        if (error) return { status: "error", message: "Failed to load providers" };
        if (providers.length === 0) return { status: "warning", message: "No LLM providers configured" };
        return { status: "success", message: `${providers.length} provider(s) available` };
    };

    const status = getProviderStatus();

    return (
        <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-indigo-700">
                    <Brain className="w-5 h-5" />
                    AI Categorization Settings
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                {/* LLM Toggle */}
                <div className="flex items-center justify-between p-4 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-lg border border-purple-200">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-purple-100 rounded-lg">
                            <Sparkles className="w-5 h-5 text-purple-600" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-gray-800">AI-Powered Categorization</h3>
                            <p className="text-sm text-gray-600">
                                Use LLM to categorize unknown transactions
                            </p>
                        </div>
                    </div>
                    <Button
                        variant={config.use_llm ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleLLMToggle(!config.use_llm)}
                        className={config.use_llm ? "bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700" : ""}
                    >
                        {config.use_llm ? "Enabled" : "Disabled"}
                    </Button>
                </div>

                {/* Provider Status */}
                <AnimatePresence>
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className={`p-3 rounded-lg border ${status.status === "success"
                                ? "bg-green-50 border-green-200 text-green-700"
                                : status.status === "error"
                                    ? "bg-red-50 border-red-200 text-red-700"
                                    : status.status === "warning"
                                        ? "bg-yellow-50 border-yellow-200 text-yellow-700"
                                        : "bg-blue-50 border-blue-200 text-blue-700"
                            }`}
                    >
                        <div className="flex items-center gap-2">
                            {status.status === "loading" && <Loader2 className="w-4 h-4 animate-spin" />}
                            {status.status === "success" && <CheckCircle className="w-4 h-4" />}
                            {status.status === "error" && <AlertCircle className="w-4 h-4" />}
                            {status.status === "warning" && <AlertCircle className="w-4 h-4" />}
                            <span className="text-sm font-medium">{status.message}</span>
                        </div>
                    </motion.div>
                </AnimatePresence>

                {/* Provider Selection */}
                <AnimatePresence>
                    {config.use_llm && providers.length > 0 && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-4"
                        >
                            <div>
                                <h4 className="font-medium text-gray-800 mb-3">Select AI Provider</h4>
                                <div className="grid grid-cols-1 gap-2">
                                    {providers.map((provider) => (
                                        <motion.div
                                            key={`${provider.name}-${provider.model}`}
                                            whileHover={{ scale: 1.02 }}
                                            whileTap={{ scale: 0.98 }}
                                        >
                                            <Button
                                                variant={
                                                    config.provider_name === provider.name && config.model === provider.model
                                                        ? "default"
                                                        : "outline"
                                                }
                                                className={`w-full justify-start h-auto p-4 ${config.provider_name === provider.name && config.model === provider.model
                                                        ? "bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                                                        : "hover:bg-indigo-50"
                                                    }`}
                                                onClick={() => handleProviderChange(provider)}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-white/20 rounded-lg">
                                                        <Zap className="w-4 h-4" />
                                                    </div>
                                                    <div className="text-left">
                                                        <div className="font-semibold">{provider.display_name}</div>
                                                        <div className="text-xs opacity-80">
                                                            {provider.name} • {provider.model}
                                                        </div>
                                                    </div>
                                                </div>
                                            </Button>
                                        </motion.div>
                                    ))}
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Configuration Info */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h4 className="font-medium text-blue-800 mb-2 flex items-center gap-2">
                        <Settings className="w-4 h-4" />
                        Configuration Info
                    </h4>
                    <ul className="text-sm text-blue-700 space-y-1">
                        <li>• AI categorization is applied only to transactions that couldn't be categorized by rules</li>
                        <li>• Responses are validated and mapped to predefined categories</li>
                        <li>• Failed AI requests fallback to "Miscellaneous" category</li>
                        <li>• API keys must be configured in environment variables</li>
                    </ul>
                </div>
            </CardContent>
        </Card>
    );
}
