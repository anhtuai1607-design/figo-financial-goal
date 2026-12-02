import { createFileRoute } from "@tanstack/react-router";

function resolveCurrentBuildId(): string {
  const sha =
    process.env["VERCEL_GIT_COMMIT_SHA"] ||
    process.env["GITHUB_SHA"] ||
    process.env["CF_PAGES_COMMIT_SHA"];
  if (sha) return sha.slice(0, 12);
  return typeof __APP_BUILD_ID__ !== "undefined" ? __APP_BUILD_ID__ : "dev";
}

export const Route = createFileRoute("/api/version")({
  server: {
    handlers: {
      GET: async () => {
        return new Response(
          JSON.stringify({
            buildId: resolveCurrentBuildId(),
            ts: Date.now(),
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json; charset=utf-8",
              "cache-control": "no-store, no-cache, must-revalidate, max-age=0",
              pragma: "no-cache",
            },
          },
        );
      },
    },
  },
});
