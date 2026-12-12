/**
 * Shared guard for the ONE data: URL shape the product ever renders:
 * a client-compressed WebP avatar held in localStorage pre-signup.
 * `PortfolioSchemaV1` and the tenant renderer stay strictly https:-only;
 * this helper exists solely for the pre-signup preview path.
 */
export const MAX_WEBP_DATA_URL_LENGTH = 450_000;

const SAFE_WEBP_DATA_URL_RE = /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/;

/** True only for `data:image/webp;base64,...` within the size cap. */
export function isSafeWebpDataUrl(value: string): boolean {
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.length > MAX_WEBP_DATA_URL_LENGTH) return false;
  return SAFE_WEBP_DATA_URL_RE.test(value);
}
