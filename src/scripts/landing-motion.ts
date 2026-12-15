/**
 * Scroll motion for the marketing homepage. Progressive enhancement only:
 * every element is fully visible and usable before (or without) this script.
 *
 * - Reveal: `[data-reveal]` elements fade up once as they enter the viewport
 *   (CSS contract in global.css, armed by `html[data-motion="ready"]`).
 * - Header: `data-scrolled` + a 2px reading-progress bar (`--mk-scroll`).
 * - Nav scroll-spy: `[data-spy="<section id>"]` links get `data-active`.
 * - Timeline: `[data-timeline]` gets `--mk-progress` (0..1) and its
 *   `[data-step]` children get `data-reached` as the line passes them.
 * - Parallax: `[data-parallax="<factor>"]` drift with scroll on wide screens.
 *
 * Never put `data-reveal` inside a Preact island: re-renders would drop the
 * `is-visible` class and hide the element again.
 */

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function initReveal(): void {
  const targets = document.querySelectorAll<HTMLElement>("[data-reveal]");
  if (reducedMotion || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );

  // Anything already on screen shows immediately, so nothing flashes.
  const fold = window.innerHeight;
  targets.forEach((el) => {
    if (el.getBoundingClientRect().top < fold) el.classList.add("is-visible");
    else observer.observe(el);
  });
  document.documentElement.dataset.motion = "ready";
}

function initScrollSpy(): void {
  const links = Array.from(document.querySelectorAll<HTMLElement>("[data-spy]"));
  if (!links.length || !("IntersectionObserver" in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of links) {
          link.dataset.active = String(link.dataset.spy === entry.target.id);
        }
      }
    },
    { rootMargin: "-45% 0px -50% 0px" },
  );

  for (const link of links) {
    const section = document.getElementById(link.dataset.spy ?? "");
    if (section) observer.observe(section);
  }
}

function initScrollEffects(): void {
  const header = document.querySelector<HTMLElement>("[data-mk-header]");
  const timelines = Array.from(document.querySelectorAll<HTMLElement>("[data-timeline]"));
  const parallax = reducedMotion
    ? []
    : Array.from(document.querySelectorAll<HTMLElement>("[data-parallax]"));
  const wide = window.matchMedia("(min-width: 1024px)");
  let queued = false;

  const update = () => {
    queued = false;
    const y = window.scrollY;
    const viewport = window.innerHeight;
    const max = document.documentElement.scrollHeight - viewport;

    if (header) {
      header.dataset.scrolled = String(y > 8);
      header.style.setProperty("--mk-scroll", max > 0 ? (y / max).toFixed(4) : "0");
    }

    for (const timeline of timelines) {
      const rect = timeline.getBoundingClientRect();
      // 0 when the timeline top reaches 80% of the viewport, 1 at 40%.
      const progress = Math.min(1, Math.max(0, (viewport * 0.8 - rect.top) / (rect.height + viewport * 0.4)));
      timeline.style.setProperty("--mk-progress", progress.toFixed(3));
      const steps = timeline.querySelectorAll<HTMLElement>("[data-step]");
      steps.forEach((step, index) => {
        const threshold = steps.length > 1 ? index / (steps.length - 1) : 0;
        step.dataset.reached = String(progress >= threshold - 0.001);
      });
    }

    if (wide.matches) {
      for (const el of parallax) {
        const factor = Number(el.dataset.parallax) || 0;
        el.style.setProperty("--mk-parallax", `${(y * factor).toFixed(1)}px`);
      }
    }
  };

  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  update();
}

function initMobileMenu(): void {
  const menu = document.querySelector<HTMLDetailsElement>("[data-mk-menu]");
  if (!menu) return;
  menu.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest("a")) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary")?.focus();
    }
  });
  window.matchMedia("(min-width: 768px)").addEventListener("change", (event) => {
    if (event.matches) menu.open = false;
  });
}

initReveal();
initScrollSpy();
initScrollEffects();
initMobileMenu();
