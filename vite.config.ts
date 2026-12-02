import { defineConfig, type Plugin } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

function figoBuildVersionPlugin(buildId: string): Plugin {
  return {
    name: "figo-build-version",
    generateBundle() {
      const envName = (this as { environment?: { name?: string } }).environment?.name;
      if (envName && envName !== "client") return;
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ buildId }),
      });
    },
  };
}

export default defineConfig(({ command }) => {
  if (
    command === "serve" &&
    process.env["PORT"] &&
    process.env["PORT"] === process.env["NGINX_PORT"]
  ) {
    process.env["PORT"] = process.env["DEFAULT_APP_PORT"] || "3000";
  }

  const devPort = Number(process.env["DEFAULT_APP_PORT"] || 3000);
  const rawSha =
    process.env["VERCEL_GIT_COMMIT_SHA"] ||
    process.env["GITHUB_SHA"] ||
    process.env["CF_PAGES_COMMIT_SHA"];
  const appBuildId =
    command === "build" ? (rawSha ? rawSha.slice(0, 12) : `b-${Date.now().toString(36)}`) : "dev";

  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(appBuildId),
    },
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
      figoBuildVersionPlugin(appBuildId),
    ],
  };
});
