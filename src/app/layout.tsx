import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PromptLens — Multi-LLM Token Analyzer & Prompt Optimizer",
  description: "Analyze prompt token usage across Gemini, ChatGPT and Claude, and get a clearer, optimized prompt.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
