import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // כולל את קובץ התבנית בפריסת ה-API שממלא אותו
  outputFileTracingIncludes: {
    "/api/build-xlsx": ["./templates/**"],
  },
  experimental: {
    serverActions: {
      // טופס המשמרות נשלח כתמונה דחוסה - מרחיבים את מגבלת ברירת המחדל (1MB)
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
