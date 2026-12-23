import type { APIRoute } from "astro";
import { getAppHost } from "../lib/api/runtime";

export const prerender = false;

export const GET: APIRoute = async ({ locals }) => {
  const runtimeEnv = (
    locals as App.Locals & { runtime?: { env?: Partial<Env> } }
  ).runtime?.env;
  const appHost = getAppHost(runtimeEnv ?? {});
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /dashboard",
    "Disallow: /admin",
    "Disallow: /api/",
    "Disallow: /preview",
    "",
    `Sitemap: https://${appHost}/sitemap.xml`,
    "",
  ].join("\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
