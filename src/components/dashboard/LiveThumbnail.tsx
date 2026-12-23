import { useEffect, useRef, useState } from "preact/hooks";
import type { PortfolioSchemaV1 as PortfolioProfile } from "../../lib/schema/portfolio";
import { THEME_REGISTRY } from "../../themes/registry";

const STAGE_WIDTH = 1280;
const STAGE_HEIGHT = 800;

export function computeThumbnailScale(boxWidth: number): number {
  if (!Number.isFinite(boxWidth) || boxWidth <= 0) return 0.3;
  return boxWidth / STAGE_WIDTH;
}

export interface LiveThumbnailProps {
  profile: PortfolioProfile;
  showBadge?: boolean;
  class?: string;
}

/**
 * Edge-to-edge 16:10 miniature portfolio preview scaled dynamically via
 * ResizeObserver so no blank right strip appears at any viewport width.
 */
export function LiveThumbnail({
  profile,
  showBadge,
  class: className = "",
}: LiveThumbnailProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.32);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const width = el.getBoundingClientRect().width;
      if (width > 0) setScale(computeThumbnailScale(width));
    };

    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    el.querySelectorAll("[aria-labelledby]").forEach((node) =>
      node.removeAttribute("aria-labelledby"),
    );
  }, [profile]);

  const ThemeComponent = THEME_REGISTRY[profile.theme.id].Component;

  return (
    <div
      ref={containerRef}
      data-live-thumb
      class={`relative aspect-[16/10] w-full overflow-hidden bg-[#0C0C0F] ${className}`}
      aria-hidden="true"
    >
      <div
        class="pointer-events-none select-none origin-top-left"
        style={{
          width: `${STAGE_WIDTH}px`,
          height: `${STAGE_HEIGHT}px`,
          transform: `scale(${scale})`,
        }}
      >
        <ThemeComponent
          profile={profile}
          showBadge={showBadge ?? !profile.theme.hideFooterBadge}
          disableIds={true}
        />
      </div>
    </div>
  );
}

export default LiveThumbnail;
