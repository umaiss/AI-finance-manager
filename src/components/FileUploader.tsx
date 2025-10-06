// src/components/FileUploader.tsx
"use client";

import React, { useState } from "react";

type FileUploaderProps = {
    onUploaded: (rows: any[]) => void;
};

export default function FileUploader({ onUploaded }: FileUploaderProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

    async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
        setError(null);
        const file = e.target.files?.[0];
        if (!file) return;

        setLoading(true);

        try {
            const formData = new FormData();
            formData.append("file", file);

            const res = await fetch(`${API_URL}/upload-csv`, {
                method: "POST",
                body: formData,
            });

            const json = await res.json();
            if (!res.ok) {
                setError(json.detail || json.error || "Upload failed");
            } else {
                onUploaded(json.data || []);
            }
        } catch (err: any) {
            setError(err?.message || "Upload failed");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="p-4 border rounded-md">
            <label className="block mb-2 font-medium">Upload transactions CSV</label>
            <input type="file" accept=".csv,text/csv" onChange={handleFileChange} />
            {loading && <p className="text-sm mt-2">Uploading & parsing...</p>}
            {error && <p className="text-sm mt-2 text-red-600">Error: {error}</p>}
            <p className="text-xs mt-2 text-gray-500">
                Expected columns: <code>date, description, amount, currency</code>
            </p>
        </div>
    );
}
