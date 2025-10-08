"use client";

import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import {
    Home,
    Upload,
    BarChart3,
    DollarSign,
    ArrowLeft,
    Activity
} from "lucide-react";

export default function Navigation() {
    const pathname = usePathname();
    const router = useRouter();

    const navItems = [
        { path: "/", label: "Home", icon: <Home className="w-4 h-4" /> },
        { path: "/upload", label: "Upload", icon: <Upload className="w-4 h-4" /> },
        { path: "/analyze", label: "Analysis", icon: <BarChart3 className="w-4 h-4" /> },
        { path: "/metrics", label: "Metrics", icon: <Activity className="w-4 h-4" /> },
    ];

    return (
        <motion.nav
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-200/50 shadow-sm"
        >
            <div className="max-w-6xl mx-auto px-4 py-4">
                <div className="flex items-center justify-between">
                    {/* Logo */}
                    <motion.div
                        className="flex items-center gap-2 cursor-pointer"
                        onClick={() => router.push("/")}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                    >
                        <div className="text-2xl">💰</div>
                        <span className="font-bold text-xl bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                            AI Financial Planner
                        </span>
                    </motion.div>

                    {/* Navigation Items */}
                    <div className="hidden md:flex items-center gap-2">
                        {navItems.map((item) => (
                            <Button
                                key={item.path}
                                variant={pathname === item.path ? "default" : "ghost"}
                                size="sm"
                                className={`flex items-center gap-2 ${pathname === item.path
                                    ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white"
                                    : "text-gray-600 hover:text-indigo-600 hover:bg-indigo-50"
                                    }`}
                                onClick={() => router.push(item.path)}
                            >
                                {item.icon}
                                {item.label}
                            </Button>
                        ))}
                    </div>

                    {/* Mobile Menu */}
                    <div className="md:hidden">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => router.push("/")}
                            className="flex items-center gap-2"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back
                        </Button>
                    </div>
                </div>

                {/* Mobile Navigation */}
                <div className="md:hidden mt-4 pt-4 border-t border-gray-200">
                    <div className="flex gap-2">
                        {navItems.map((item) => (
                            <Button
                                key={item.path}
                                variant={pathname === item.path ? "default" : "outline"}
                                size="sm"
                                className={`flex-1 flex items-center gap-2 ${pathname === item.path
                                    ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white"
                                    : ""
                                    }`}
                                onClick={() => router.push(item.path)}
                            >
                                {item.icon}
                                {item.label}
                            </Button>
                        ))}
                    </div>
                </div>
            </div>
        </motion.nav>
    );
}
