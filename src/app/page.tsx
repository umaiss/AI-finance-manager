"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  BarChart3,
  Upload,
  TrendingUp,
  PieChart,
  FileSpreadsheet,
  Sparkles,
  ArrowRight,
  CheckCircle,
  DollarSign,
  Target
} from "lucide-react";

export default function HomePage() {
  const router = useRouter();

  const features = [
    {
      icon: <FileSpreadsheet className="w-6 h-6 text-blue-500" />,
      title: "Smart CSV Upload",
      description: "Upload your bank statements and transaction files"
    },
    {
      icon: <Sparkles className="w-6 h-6 text-purple-500" />,
      title: "AI Categorization",
      description: "Automatic transaction categorization using AI"
    },
    {
      icon: <PieChart className="w-6 h-6 text-green-500" />,
      title: "Visual Analytics",
      description: "Beautiful charts and spending insights"
    },
    {
      icon: <TrendingUp className="w-6 h-6 text-orange-500" />,
      title: "Financial Insights",
      description: "Track trends and optimize your spending"
    }
  ];

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <motion.main
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center min-h-[70vh] px-4"
      >
        {/* Main Hero Card */}
        <Card className="w-full max-w-4xl bg-gradient-to-br from-white/90 to-indigo-50/90 backdrop-blur-xl shadow-2xl border-0">
          <CardHeader className="text-center pb-8">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="mb-4"
            >
              <div className="text-6xl mb-4">💰</div>
              <CardTitle className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                AI Financial Planner
              </CardTitle>
            </motion.div>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed"
            >
              Transform your financial data into actionable insights. Upload your transactions,
              get AI-powered categorization, and visualize your spending patterns with beautiful analytics.
            </motion.p>
          </CardHeader>

          <CardContent className="space-y-8">
            {/* CTA Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="flex flex-col sm:flex-row justify-center gap-4"
            >
              <Button
                size="lg"
                className="flex items-center gap-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-8 py-4 text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-300"
                onClick={() => router.push("/upload")}
              >
                <Upload className="w-5 h-5" />
                Upload Your Data
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="flex items-center gap-3 border-2 border-indigo-200 text-indigo-700 hover:bg-indigo-50 px-8 py-4 text-lg font-semibold transition-all duration-300"
                onClick={() => router.push("/analyze")}
              >
                <BarChart3 className="w-5 h-5" />
                View Analysis
              </Button>
            </motion.div>

            {/* Features Grid */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-12"
            >
              {features.map((feature, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.9 + index * 0.1 }}
                  className="text-center p-4 rounded-lg hover:bg-white/50 transition-colors duration-300"
                >
                  <div className="flex justify-center mb-3">
                    {feature.icon}
                  </div>
                  <h3 className="font-semibold text-gray-800 mb-2">{feature.title}</h3>
                  <p className="text-sm text-gray-600">{feature.description}</p>
                </motion.div>
              ))}
            </motion.div>
          </CardContent>
        </Card>

        {/* How it Works Section */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
          className="mt-16 w-full max-w-4xl"
        >
          <Card className="bg-white/80 backdrop-blur-xl shadow-lg border-0">
            <CardHeader>
              <CardTitle className="text-center text-2xl font-bold text-gray-800 mb-2">
                How It Works
              </CardTitle>
              <p className="text-center text-gray-600">
                Get started in just 3 simple steps
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 1.3 }}
                  className="text-center"
                >
                  <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                    <Upload className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">1. Upload CSV</h3>
                  <p className="text-gray-600 text-sm">
                    Upload your bank statement or transaction CSV file
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1.4 }}
                  className="text-center"
                >
                  <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">2. AI Analysis</h3>
                  <p className="text-gray-600 text-sm">
                    Our AI automatically categorizes your transactions
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 1.5 }}
                  className="text-center"
                >
                  <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-green-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                    <BarChart3 className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">3. Get Insights</h3>
                  <p className="text-gray-600 text-sm">
                    View beautiful charts and spending analytics
                  </p>
                </motion.div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.main>
    </div>
  );
}
