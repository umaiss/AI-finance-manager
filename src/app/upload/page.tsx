"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import {
    Loader2,
    Upload,
    FileSpreadsheet,
    CheckCircle,
    AlertCircle,
    ArrowRight,
    FileText,
    Download,
    Eye,
    Brain
} from "lucide-react";
import DataTable from "@/components/DataTable";
import LLMConfigPanel from "@/components/LLMConfigPanel";
import { motion, AnimatePresence } from "framer-motion";

interface LLMConfig {
    provider_name: string;
    model: string;
    use_llm: boolean;
}

export default function UploadPage() {
    const [rows, setRows] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [uploadSuccess, setUploadSuccess] = useState(false);
    const [dragActive, setDragActive] = useState(false);
    const [llmConfig, setLLMConfig] = useState<LLMConfig>({
        provider_name: "OpenAI",
        model: "gpt-3.5-turbo",
        use_llm: true
    });
    const fileInputRef = useRef<HTMLInputElement>(null);
    const router = useRouter();

    const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

    async function handleFile(file: File) {
        if (!file) return;

        setError(null);
        setUploadSuccess(false);
        setLoading(true);

        const formData = new FormData();
        formData.append("file", file);

        try {
            const res = await fetch(`${API_URL}/upload-csv`, {
                method: "POST",
                body: formData,
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.detail || "Invalid CSV");

            setRows(json.data);
            setUploadSuccess(true);
            sessionStorage.setItem("transactions_raw", JSON.stringify(json.data));
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) handleFile(file);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files[0];
        if (file && file.type === "text/csv") {
            handleFile(file);
        } else {
            setError("Please upload a CSV file");
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setDragActive(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setDragActive(false);
    };

    const downloadSampleCSV = () => {
        const sampleData = [
            ["date", "description", "amount", "currency"],
            ["2024-01-01", "Coffee Shop", "-5.50", "USD"],
            ["2024-01-02", "Salary Deposit", "3000.00", "USD"],
            ["2024-01-03", "Grocery Store", "-85.30", "USD"],
            ["2024-01-04", "Gas Station", "-45.00", "USD"],
            ["2024-01-05", "Restaurant", "-25.75", "USD"]
        ];

        const csv = sampleData.map(row => row.join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "sample_transactions.csv";
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleAnalyzeClick = () => {
        // Store LLM config in session storage
        sessionStorage.setItem("llm_config", JSON.stringify(llmConfig));
        router.push("/analyze");
    };

    return (
        <div className="space-y-8">
            {/* Header */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center"
            >
                <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-2">
                    Upload Your Transactions
                </h1>
                <p className="text-gray-600 max-w-2xl mx-auto">
                    Upload your bank statement or transaction CSV file to get started with AI-powered financial analysis
                </p>
            </motion.div>

            {/* LLM Configuration */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
            >
                <LLMConfigPanel
                    onConfigChange={setLLMConfig}
                    initialConfig={llmConfig}
                />
            </motion.div>

            {/* Upload Section */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
            >
                <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-indigo-700">
                            <FileSpreadsheet className="w-5 h-5" />
                            Upload CSV File
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {/* Drag & Drop Area */}
                        <div
                            className={`border-2 border-dashed rounded-lg p-8 text-center transition-all duration-300 ${dragActive
                                ? "border-indigo-500 bg-indigo-50"
                                : "border-gray-300 hover:border-indigo-400 hover:bg-gray-50"
                                }`}
                            onDrop={handleDrop}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                        >
                            <div className="space-y-4">
                                <div className="text-4xl">📁</div>
                                <div>
                                    <p className="text-lg font-medium text-gray-700">
                                        {dragActive ? "Drop your CSV file here" : "Drag & drop your CSV file here"}
                                    </p>
                                    <p className="text-gray-500 mt-1">or</p>
                                </div>
                                <Button
                                    onClick={() => fileInputRef.current?.click()}
                                    className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                                >
                                    <Upload className="w-4 h-4 mr-2" />
                                    Choose File
                                </Button>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".csv"
                                    onChange={handleFileInput}
                                    className="hidden"
                                />
                            </div>
                        </div>

                        {/* File Requirements */}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <h4 className="font-medium text-blue-800 mb-2 flex items-center gap-2">
                                <FileText className="w-4 h-4" />
                                File Requirements
                            </h4>
                            <ul className="text-sm text-blue-700 space-y-1">
                                <li>• File format: CSV (.csv)</li>
                                <li>• Required columns: date, description, amount, currency</li>
                                <li>• Date format: YYYY-MM-DD or MM/DD/YYYY</li>
                                <li>• Amount: Positive for income, negative for expenses</li>
                            </ul>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={downloadSampleCSV}
                                className="mt-3 border-blue-300 text-blue-700 hover:bg-blue-100"
                            >
                                <Download className="w-3 h-3 mr-1" />
                                Download Sample CSV
                            </Button>
                        </div>

                        {/* Status Messages */}
                        <AnimatePresence>
                            {loading && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="flex items-center gap-2 text-blue-600 bg-blue-50 border border-blue-200 rounded-lg p-3"
                                >
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Processing your CSV file...</span>
                                </motion.div>
                            )}

                            {error && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 rounded-lg p-3"
                                >
                                    <AlertCircle className="w-4 h-4" />
                                    <span>{error}</span>
                                </motion.div>
                            )}

                            {uploadSuccess && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="flex items-center gap-2 text-green-600 bg-green-50 border border-green-200 rounded-lg p-3"
                                >
                                    <CheckCircle className="w-4 h-4" />
                                    <span>File uploaded successfully! {rows.length} transactions found.</span>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </CardContent>
                </Card>
            </motion.div>

            {/* Preview Section */}
            <AnimatePresence>
                {rows.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ delay: 0.4 }}
                    >
                        <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-indigo-700">
                                    <Eye className="w-5 h-5" />
                                    Data Preview ({rows.length} transactions)
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-4">
                                    <DataTable rows={rows.slice(0, 10)} />

                                    {rows.length > 10 && (
                                        <p className="text-sm text-gray-500 text-center">
                                            Showing first 10 transactions. All {rows.length} transactions will be analyzed.
                                        </p>
                                    )}

                                    <div className="flex justify-center pt-4">
                                        <Button
                                            size="lg"
                                            onClick={handleAnalyzeClick}
                                            className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-8 py-3 text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-300"
                                        >
                                            <Brain className="w-5 h-5 mr-2" />
                                            Analyze with AI
                                            <ArrowRight className="w-5 h-5 ml-2" />
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
