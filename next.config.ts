import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the LLM SDKs and the tokenizer on the Node.js server runtime (not bundled into client code).
  serverExternalPackages: ["js-tiktoken", "@google/genai"],
};

export default nextConfig;
