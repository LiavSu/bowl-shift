import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // כולל את קובץ התבנית בפריסת ה-API שממלא אותו
  outputFileTracingIncludes: {
    "/api/build-xlsx": ["./templates/**"],
  },
};

export default nextConfig;
