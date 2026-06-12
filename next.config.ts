import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // טופס המשמרות נשלח כתמונה דחוסה - מרחיבים את מגבלת ברירת המחדל (1MB)
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
