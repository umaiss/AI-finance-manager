// src/components/CategoryChart.tsx
"use client";

import React from "react";
import { Bar } from "react-chartjs-2";
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

type Props = {
    totals: { [category: string]: number };
};

export default function CategoryChart({ totals }: Props) {
    const labels = Object.keys(totals);
    const values = labels.map((l) => Math.abs(totals[l])); // Use absolute values for display

    // Generate colors dynamically
    const colors = [
        '#3B82F6', // blue
        '#10B981', // emerald
        '#F59E0B', // amber
        '#EF4444', // red
        '#8B5CF6', // violet
        '#06B6D4', // cyan
        '#84CC16', // lime
        '#F97316', // orange
        '#EC4899', // pink
        '#6B7280', // gray
    ];

    const data = {
        labels,
        datasets: [
            {
                label: "Spending ($)",
                data: values,
                backgroundColor: colors.slice(0, labels.length),
                borderColor: colors.slice(0, labels.length).map(color => color),
                borderWidth: 2,
                borderRadius: 8,
                borderSkipped: false,
            },
        ],
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false
            },
            title: {
                display: false
            },
            tooltip: {
                backgroundColor: 'rgba(0, 0, 0, 0.8)',
                titleColor: 'white',
                bodyColor: 'white',
                borderColor: 'rgba(255, 255, 255, 0.1)',
                borderWidth: 1,
                cornerRadius: 8,
                displayColors: true,
                callbacks: {
                    label: function (context: any) {
                        const value = context.parsed.y;
                        return `$${value.toFixed(2)}`;
                    }
                }
            },
        },
        scales: {
            x: {
                grid: {
                    display: false,
                },
                ticks: {
                    color: '#6B7280',
                    font: {
                        size: 12,
                        weight: 'normal' as const,
                    },
                },
            },
            y: {
                beginAtZero: true,
                grid: {
                    color: 'rgba(107, 114, 128, 0.1)',
                    drawBorder: false,
                },
                ticks: {
                    color: '#6B7280',
                    font: {
                        size: 12,
                        weight: 'normal' as const,
                    },
                    callback: function (value: any) {
                        return `$${value}`;
                    }
                },
            },
        },
        animation: {
            duration: 1000,
            easing: 'easeInOutQuart' as const,
        },
    };

    if (labels.length === 0) {
        return (
            <div className="flex items-center justify-center h-64 text-gray-500">
                <div className="text-center">
                    <div className="text-4xl mb-2">📊</div>
                    <p>No data available for visualization</p>
                </div>
            </div>
        );
    }

    return (
        <div className="relative">
            <div className="h-80">
                <Bar data={data} options={options} />
            </div>

            {/* Summary Stats */}
            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-blue-800">
                        ${values.reduce((sum, val) => sum + val, 0).toFixed(2)}
                    </div>
                    <div className="text-sm text-blue-600">Total Spending</div>
                </div>

                <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-green-800">
                        {labels.length}
                    </div>
                    <div className="text-sm text-green-600">Categories</div>
                </div>

                <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-purple-800">
                        ${(values.reduce((sum, val) => sum + val, 0) / labels.length).toFixed(2)}
                    </div>
                    <div className="text-sm text-purple-600">Avg per Category</div>
                </div>
            </div>
        </div>
    );
}
