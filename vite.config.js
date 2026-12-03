import { apiBase } from "./scripts/build-env.mjs";
import { defineConfig } from "vite";
import uniModule from "@dcloudio/vite-plugin-uni";

const uni = uniModule.default;

export default defineConfig({
  plugins: [uni()],
  define: {__API_BASE__: JSON.stringify(apiBase)},
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: {
      "/api": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/uploads": { target: "http://127.0.0.1:3000", changeOrigin: true },
    },
  },
});
