export const PENDING_THEME_KEY = "monogram:pending-theme";
export function savePendingTheme(themeId: string): void {
  try { if (typeof sessionStorage !== "undefined") sessionStorage.setItem(PENDING_THEME_KEY, themeId); } catch { /* ignore */ }
}
export function readPendingTheme(): string | null {
  try { return typeof sessionStorage !== "undefined" ? sessionStorage.getItem(PENDING_THEME_KEY) : null; } catch { return null; }
}
export function clearPendingTheme(): void {
  try { if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(PENDING_THEME_KEY); } catch { /* ignore */ }
}
