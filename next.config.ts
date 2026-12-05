import type { NextConfig } from "next";
// GitHub Pages: statischer Export, im Deploy unter /website
const config: NextConfig = { output: "export", basePath: process.env.BASE_PATH ?? "", images: { unoptimized: true } };
export default config;
