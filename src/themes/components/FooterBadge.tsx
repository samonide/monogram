export interface FooterBadgeProps {
  showBadge: boolean;
  class?: string;
  className?: string;
}

/** Server-derived attribution (plan-aware): themes pass the resolver's
 *  `showBadge`, never `profile.theme.hideFooterBadge` directly. */
export function FooterBadge({ showBadge, class: cls, className }: FooterBadgeProps) {
  if (!showBadge) return null;
  return (
    <footer class={cls ?? className ?? "mt-14 text-center text-sm text-slate-500"}>
      <a
        href="https://monogram-cv.pages.dev"
        target="_blank"
        rel="noopener noreferrer"
        class="hover:underline"
      >
        Built with monogram-cv.pages.dev
      </a>
    </footer>
  );
}
