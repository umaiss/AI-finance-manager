// src/app/layout.tsx
import "./globals.css";
import { cn } from "@/lib/utils";
import Navigation from "@/components/Navigation";

export const metadata = {
  title: "💰 AI Financial Planner",
  description: "LLM-assisted transaction analysis and visualization",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        className={cn(
          "min-h-screen bg-gradient-to-br from-indigo-50 via-white to-pink-50 text-gray-800"
        )}
      >
        <Navigation />
        <div className="max-w-6xl mx-auto py-6 px-4">{children}</div>
      </body>
    </html>
  );
}
