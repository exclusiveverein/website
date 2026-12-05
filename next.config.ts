import type { NextConfig } from "next";
// GitHub Pages: statischer Export, im Deploy unter /website
const basePath = process.env.BASE_PATH ?? "";
const config: NextConfig = { output: "export", basePath, env: { NEXT_PUBLIC_BASE_PATH: basePath }, images: { unoptimized: true } };
export default config;
