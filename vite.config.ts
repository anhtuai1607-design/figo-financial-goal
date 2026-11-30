import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

export default defineConfig(({ command }) => {
  if (
    command === "serve" &&
    process.env["PORT"] &&
    process.env["PORT"] === process.env["NGINX_PORT"]
  ) {
    process.env["PORT"] = process.env["DEFAULT_APP_PORT"] || "3000";
  }

  const devPort = Number(process.env["DEFAULT_APP_PORT"] || 3000);

  return {
    server: {
      host: "0.0.0.0",
      port: devPort,
      allowedHosts: true,
      warmup: {
        clientFiles: ["./src/client.tsx", "./src/router.tsx", "./src/routes/**/*.tsx"],
      },
    },
    environments: {
      client: {
        optimizeDeps: {
          entries: ["src/client.tsx", "src/router.tsx", "src/routes/**/*.tsx"],
        },
      },
    },
    plugins: [
      tsconfigPaths(),
      tailwindcss(),
      // Máy chủ có trang báo lỗi thân thiện.
      tanstackStart({ server: { entry: "server" } }),
      // Khi build trên Vercel, Nitro tự dùng cấu hình Vercel.
      nitro(),
      viteReact(),
    ],
  };
});
