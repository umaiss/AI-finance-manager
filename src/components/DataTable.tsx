// src/components/DataTable.tsx
"use client";

import React from "react";
import { motion } from "framer-motion";

type Row = {
    date: string;
    description: string;
    amount: number;
    currency: string;
    category?: string;
    rationale?: string;
};

export default function DataTable({ rows }: { rows: Row[] }) {
    if (!rows || rows.length === 0) {
        return (
            <div className="flex items-center justify-center h-32 text-gray-500">
                <div className="text-center">
                    <div className="text-3xl mb-2">📋</div>
                    <p>No transactions to display</p>
                </div>
            </div>
        );
    }

    const formatAmount = (amount: number, currency: string) => {
        const isNegative = amount < 0;
        const absAmount = Math.abs(amount);
        return {
            formatted: `${currency} ${absAmount.toFixed(2)}`,
            isNegative
        };
    };

    const getCategoryColor = (category: string) => {
        const colors: { [key: string]: string } = {
            'Food & Dining': 'bg-red-100 text-red-800 border-red-200',
            'Transportation': 'bg-blue-100 text-blue-800 border-blue-200',
            'Shopping': 'bg-purple-100 text-purple-800 border-purple-200',
            'Entertainment': 'bg-pink-100 text-pink-800 border-pink-200',
            'Healthcare': 'bg-green-100 text-green-800 border-green-200',
            'Utilities': 'bg-yellow-100 text-yellow-800 border-yellow-200',
            'Income': 'bg-emerald-100 text-emerald-800 border-emerald-200',
            'Other': 'bg-gray-100 text-gray-800 border-gray-200',
        };
        return colors[category] || 'bg-gray-100 text-gray-800 border-gray-200';
    };

    return (
        <div className="overflow-hidden rounded-lg border border-gray-200 shadow-sm">
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gradient-to-r from-indigo-50 to-purple-50">
                        <tr>
                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                Date
                            </th>
                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                Description
                            </th>
                            <th className="px-6 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                Amount
                            </th>
                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                Category
                            </th>
                            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                Rationale
                            </th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                        {rows.map((row, index) => {
                            const { formatted, isNegative } = formatAmount(row.amount, row.currency);
                            return (
                                <motion.tr
                                    key={index}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    className="hover:bg-gray-50 transition-colors duration-200"
                                >
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                        {new Date(row.date).toLocaleDateString('en-US', {
                                            year: 'numeric',
                                            month: 'short',
                                            day: 'numeric'
                                        })}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-700 max-w-xs">
                                        <div className="truncate" title={row.description}>
                                            {row.description}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                                        <span className={`font-semibold ${isNegative ? 'text-red-600' : 'text-green-600'
                                            }`}>
                                            {isNegative ? '-' : '+'}{formatted}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                                        {row.category ? (
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getCategoryColor(row.category)}`}>
                                                {row.category}
                                            </span>
                                        ) : (
                                            <span className="text-gray-400 text-xs">Uncategorized</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-600 max-w-xs">
                                        <div className="truncate" title={row.rationale || "No rationale provided"}>
                                            {row.rationale || "No rationale provided"}
                                        </div>
                                    </td>
                                </motion.tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Footer with summary */}
            <div className="bg-gray-50 px-6 py-3 border-t border-gray-200">
                <div className="flex justify-between items-center text-sm text-gray-600">
                    <span>Showing {rows.length} transaction{rows.length !== 1 ? 's' : ''}</span>
                    <div className="flex gap-4">
                        <span>
                            Total: <span className="font-semibold">
                                {formatAmount(
                                    rows.reduce((sum, row) => sum + row.amount, 0),
                                    rows[0]?.currency || 'USD'
                                ).formatted}
                            </span>
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
