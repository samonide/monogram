import type { APIRoute } from "astro";

export const prerender = false;

export const GET: APIRoute = async () => {
  return Response.json(
    {
      ok: true,
      service: "monogram.cv",
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
};
