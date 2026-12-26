import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// En producción el HTML lleva una política de contenido estricta: sin scripts ni estilos en línea y
// con conexiones solo hacia este mismo origen y hacia la API configurada. En desarrollo no se
// inyecta porque Vite necesita estilos en línea para el recambio en caliente.
function csp(apiUrl: string): Plugin {
  return {
    name: "atalaya-csp",
    apply: "build",
    transformIndexHtml(html) {
      const connect = ["'self'", apiUrl].filter(Boolean).join(" ");
      const policy = [
        "default-src 'none'",
        "script-src 'self'",
        "style-src 'self'",
        "img-src 'self' data:",
        `connect-src ${connect}`,
        "base-uri 'none'",
        "form-action 'none'",
      ].join("; ");
      return html.replace("<!--csp-->", `<meta http-equiv="Content-Security-Policy" content="${policy}" />`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const target = env.VITE_DEV_API ?? "http://127.0.0.1:8000";
  return {
    plugins: [react(), csp(env.VITE_API_URL ?? "")],
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: { "/api": { target, changeOrigin: false } },
    },
    build: { sourcemap: false, target: "es2022" },
    test: { environment: "node", include: ["tests/**/*.test.ts"] },
  };
});
