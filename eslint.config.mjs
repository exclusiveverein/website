import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
const config = [...next, ...ts, { ignores: [".next/**", "out/**", "next-env.d.ts", "src/lib/database.types.ts", "supabase/functions/**"] }];
export default config;
