import type { APIRoute } from "astro";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "../../../lib/db/schema";
import { D1PortfolioRepo } from "../../../lib/repos/d1-portfolio-repo";
import type { PortfolioRepo } from "../../../lib/repos/types";
import { validateSlug } from "../../../lib/schema/portfolio";

export const prerender = false;

export interface SlugCheckResult {
  slug: string;
  /** Format + reserved-blocklist validity. */
  valid: boolean;
  /** Valid and not already claimed (when a repo was consulted). */
  available: boolean;
  reserved: boolean;
  /** True when D1 availability was actually consulted. */
  checkedInDb: boolean;
  error: string | null;
}

/**
 * Pure slug evaluation: format + reserved list always; D1 availability
 * via PortfolioRepo when one is supplied.
 */
export async function evaluateSlug(
  rawSlug: string,
  repo: Pick<PortfolioRepo, "slugExists"> | null,
): Promise<SlugCheckResult> {
  const result = validateSlug(rawSlug);
  if (!result.ok) {
    return {
      slug: result.slug,
      valid: false,
      available: false,
      reserved: result.reserved,
      checkedInDb: false,
      error: result.error,
    };
  }
  if (!repo) {
    return {
      slug: result.slug,
      valid: true,
      available: true,
      reserved: false,
      checkedInDb: false,
      error: null,
    };
  }
  const taken = await repo.slugExists(result.slug);
  return {
    slug: result.slug,
    valid: true,
    available: !taken,
    reserved: false,
    checkedInDb: true,
    error: taken ? "Slug is already taken" : null,
  };
}

export const GET: APIRoute = async (context) => {
  const slug = new URL(context.request.url).searchParams.get("slug");
  if (slug === null || slug.trim() === "") {
    return Response.json(
      {
        slug: "",
        valid: false,
        available: false,
        reserved: false,
        checkedInDb: false,
        error: "Query parameter 'slug' is required",
      } satisfies SlugCheckResult,
      { status: 400 },
    );
  }

  let repo: Pick<PortfolioRepo, "slugExists"> | null = null;
  const env = (
    context.locals as App.Locals & {
      runtime?: { env?: Partial<Env> };
    }
  ).runtime?.env;
  if (env?.DB) {
    try {
      const db = drizzle(env.DB as D1Database) as unknown as DrizzleD1Database<typeof schema>;
      repo = new D1PortfolioRepo(db);
    } catch {
      repo = null;
    }
  }

  try {
    const result = await evaluateSlug(slug, repo);
    return Response.json(result, { status: 200 });
  } catch {
    return Response.json(
      {
        slug: slug.trim().toLowerCase(),
        valid: false,
        available: false,
        reserved: false,
        checkedInDb: repo !== null,
        error: "Availability check failed",
      } satisfies SlugCheckResult,
      { status: 500 },
    );
  }
};
