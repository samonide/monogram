/**
 * Single-source progressive-enhancement runtime for portfolio themes.
 *
 * The same self-contained function is:
 *  - called by preview islands via initPortfolioInteractive(container)
 *  - serialized with Function.prototype.toString() into TENANT_INTERACTIVE_SCRIPT
 *    for _tenant.astro's allowlisted inline <script data-tenant-interactive>.
 *
 * Content is fully visible without JS. The runtime only arms the CSS reveal
 * contract by setting data-motion="ready", reveals [data-reveal] as they enter
 * the viewport, and checks prefers-reduced-motion before count-ups,
 * scroll effects, progress markers or wipes.
 */
export function bootPortfolioInteractive(scope: Document | Element): () => void {
  const doc: Document = (scope as Element).ownerDocument ?? (scope as Document);
  const rootEl: Element | null = scope === doc ? null : (scope as Element);
  const qsa = (selector: string): Element[] =>
    Array.prototype.slice.call(scope.querySelectorAll(selector));
  const within = (selector: string): Element | null => qsa(selector)[0] ?? null;
  const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
  const signal = ac ? ac.signal : undefined;
  const listeners: Array<() => void> = [];
  const timers: Array<ReturnType<typeof setTimeout>> = [];
  const rafIds: number[] = [];
  const observers: IntersectionObserver[] = [];
  const counted = new WeakSet<Element>();
  const on = (
    target: EventTarget,
    type: string,
    handler: EventListener,
    options?: AddEventListenerOptions | boolean,
  ) => {
    const opts: AddEventListenerOptions = typeof options === "boolean" ? { capture: options } : { ...(options ?? {}) };
    if (signal) opts.signal = signal;
    target.addEventListener(type, handler, opts);
    if (!signal) listeners.push(() => target.removeEventListener(type, handler, options));
  };
  const reduced =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- Media failure fallback ----------------------------------------------
  const showMediaFallback = (img: Element) => {
    const slot = img.closest("[data-framed-media]");
    const fallback = slot ? slot.querySelector("[data-media-fallback]") : null;
    if (fallback) {
      fallback.removeAttribute("hidden");
      fallback.setAttribute("aria-hidden", "false");
    }
    if (img instanceof HTMLElement) img.hidden = true;
  };
  const onMediaError = (event: Event) => {
    const target = event.target as Element | null;
    if (target && target.matches && target.matches("img[data-media-img]")) {
      showMediaFallback(target);
    }
  };
  on(scope, "error", onMediaError, true);
  qsa("img[data-media-img]").forEach((img) => {
    const image = img as HTMLImageElement;
    if (image.complete && image.naturalWidth === 0) showMediaFallback(img);
  });

  // --- Inquiry form enhancement (plain HTML remains the baseline) ----------
  const fieldMessage = (field: string, value: string): string | null => {
    if (field === "name") {
      const v = value.trim();
      return v.length < 2 || v.length > 80 ? "Name must be 2–80 characters." : null;
    }
    if (field === "email") {
      const v = value.trim();
      return !v || v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
        ? "Enter a valid email address."
        : null;
    }
    if (field === "message") {
      const v = value.trim();
      return v.length < 10 || v.length > 2000 ? "Message must be 10–2000 characters." : null;
    }
    if (field === "organisation") {
      return value.trim().length > 120 ? "Organisation must be 120 characters or fewer." : null;
    }
    if (field === "phone") {
      const v = value.trim();
      return v && !/^\+[1-9]\d{7,14}$/.test(v)
        ? "Enter a phone number in international format (e.g. +447700900000)."
        : null;
    }
    return null;
  };
  qsa("form[data-inquiry-form]").forEach((node) => {
    const form = node as HTMLFormElement;
    const fields = ["name", "email", "message", "organisation", "phone", "topic", "consent"];
    const getControl = (field: string): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null =>
      form.querySelector('[name="' + field + '"]') as
        | HTMLInputElement
        | HTMLTextAreaElement
        | HTMLSelectElement
        | null;
    const setFieldError = (field: string, message: string | null) => {
      const control = getControl(field);
      const error = form.querySelector('[data-inquiry-error-for="' + field + '"]');
      if (control) {
        if (message) control.setAttribute("aria-invalid", "true");
        else control.removeAttribute("aria-invalid");
        if (error && error.id) {
          const existing = (control.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
          const next = existing.filter((id) => id !== error.id);
          if (message) next.push(error.id);
          if (next.length) control.setAttribute("aria-describedby", next.join(" "));
          else control.removeAttribute("aria-describedby");
        }
      }
      if (error) {
        error.textContent = message || "";
        if (message) error.removeAttribute("hidden");
        else error.setAttribute("hidden", "");
      }
    };
    const serverInvalid = form.querySelector('[aria-invalid="true"]') as HTMLElement | null;
    if (serverInvalid && serverInvalid.focus) serverInvalid.focus();
    on(form, "submit", (event: Event) => {
      if (form.getAttribute("data-submitting") === "true") {
        event.preventDefault();
        return;
      }
      fields.forEach((field) => setFieldError(field, null));
      const invalidControls: Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> = [];
      const markInvalid = (field: string, message: string) => {
        setFieldError(field, message);
        const control = getControl(field);
        if (control && invalidControls.length === 0) invalidControls.push(control);
      };
      fields.forEach((field) => {
        const control = getControl(field);
        if (!control) return;
        if (field === "consent") {
          const box = control as HTMLInputElement;
          if (!box.checked) markInvalid(field, "Please confirm you consent to your message being stored.");
          return;
        }
        if (field === "topic") return;
        const message = fieldMessage(field, control.value || "");
        if (message) markInvalid(field, message);
      });
      const firstInvalid = invalidControls[0] ?? null;
      if (firstInvalid) {
        event.preventDefault();
        if (typeof firstInvalid.focus === "function") firstInvalid.focus();
        return;
      }
      form.setAttribute("data-submitting", "true");
      form.setAttribute("aria-busy", "true");
      const button = form.querySelector("[data-inquiry-submit]") as HTMLButtonElement | null;
      if (button) button.disabled = true;
      const label = form.querySelector("[data-inquiry-submit-label]");
      if (label) label.textContent = "Sending…";
    });
  });

  // --- Motion arming + reveal -------------------------------------------------
  const motionHost = rootEl ?? doc.documentElement;
  motionHost.setAttribute("data-motion", "ready");

  const parseCountValue = (raw: string) => {
    const match = raw.trim().match(/^([\d,]+)(.*)$/);
    if (!match) return null;
    const digits = match[1].replace(/,/g, "");
    if (!digits) return null;
    const amount = Number(digits);
    if (!Number.isFinite(amount)) return null;
    return { amount, suffix: match[2], grouped: match[1].includes(",") };
  };
  const runCount = (el: Element) => {
    if (reduced || counted.has(el)) return;
    const target = el as HTMLElement;
    const original = target.textContent || "";
    const parsed = parseCountValue(original);
    if (!parsed || parsed.amount <= 0) return;
    if (!target.hasAttribute("aria-label")) target.setAttribute("aria-label", original);
    counted.add(el);
    const duration = 650;
    const t0 = (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const value = Math.round(parsed.amount * eased);
      target.textContent = (parsed.grouped ? value.toLocaleString("en-US") : String(value)) + parsed.suffix;
      if (p < 1 && typeof requestAnimationFrame === "function") {
        rafIds.push(requestAnimationFrame(tick));
      } else {
        target.textContent = original;
      }
    };
    if (typeof requestAnimationFrame === "function") rafIds.push(requestAnimationFrame(tick));
  };

  const isScrollable = (el: Element): boolean => {
    if (typeof getComputedStyle === "undefined") return false;
    const oy = getComputedStyle(el).overflowY;
    return (oy === "auto" || oy === "scroll" || oy === "overlay") && el.scrollHeight > el.clientHeight;
  };
  let scrollContainer: HTMLElement | null = null;
  if (rootEl && rootEl instanceof HTMLElement) {
    if (isScrollable(rootEl)) scrollContainer = rootEl;
    else {
      let node = rootEl.parentElement;
      while (node && node !== doc.body) {
        if (isScrollable(node)) { scrollContainer = node; break; }
        node = node.parentElement;
      }
    }
  }
  const viewportHeight = () =>
    scrollContainer ? scrollContainer.clientHeight : (window.innerHeight || doc.documentElement.clientHeight);
  const withinViewport = (el: Element): boolean => {
    const rect = el.getBoundingClientRect();
    if (scrollContainer) {
      const box = scrollContainer.getBoundingClientRect();
      return rect.bottom > box.top && rect.top < box.bottom;
    }
    return rect.bottom > 0 && rect.top < viewportHeight();
  };
  const revealEls = qsa("[data-reveal]");
  const reveal = (el: Element) => {
    el.classList.add("is-visible");
    const counts = el.querySelectorAll("[data-count-value]");
    for (let i = 0; i < counts.length; i += 1) runCount(counts[i]);
    if (el.hasAttribute("data-count-value")) runCount(el);
  };
  if (reduced) {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  } else if (typeof IntersectionObserver !== "undefined" && revealEls.length) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            reveal(entry.target);
            io.unobserve(entry.target);
          }
        });
      },
      { root: scrollContainer, threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    observers.push(io);
    revealEls.forEach((el) => {
      if (withinViewport(el)) reveal(el);
      else io.observe(el);
    });
  } else {
    revealEls.forEach(reveal);
  }

  // --- Scroll-derived motion (reduced-motion guarded) ----------------------
  const scrollTarget: EventTarget = scrollContainer ?? window;
  const scrollContainerOrDoc = (): HTMLElement => scrollContainer ?? doc.documentElement;
  const updateScrollMotion = () => {
    if (reduced) return;
    const host = scrollContainerOrDoc();
    const top = scrollContainer ? scrollContainer.scrollTop : (window.scrollY || host.scrollTop || 0);
    const vh = viewportHeight();
    const maxScroll = Math.max(1, (scrollContainer ? scrollContainer.scrollHeight : doc.documentElement.scrollHeight) - vh);
    const ratio = Math.max(0, Math.min(1, top / maxScroll));
    qsa("[data-editorial-progress]").forEach((el) => {
      (el as HTMLElement).style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    });
    qsa("[data-gallery-cover] img[data-media-img]").forEach((el) => {
      const rect = el.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)));
      const scale = 1.02 - 0.02 * progress;
      (el as HTMLElement).style.transform = "scale(" + scale.toFixed(4) + ")";
    });
    qsa("[data-progress-track]").forEach((track) => {
      const marker = track.querySelector("[data-progress-marker]");
      if (!marker) return;
      const rect = track.getBoundingClientRect();
      const passed = Math.max(0, Math.min(1, (vh - rect.top) / Math.max(1, rect.height + vh * 0.35)));
      (marker as HTMLElement).style.transform = "translate3d(0," + (passed * rect.height).toFixed(1) + "px,0)";
    });
  };
  let scrollScheduled = false;
  const scheduleScrollMotion = () => {
    if (reduced || scrollScheduled) return;
    scrollScheduled = true;
    if (typeof requestAnimationFrame === "function") {
      rafIds.push(
        requestAnimationFrame(() => {
          scrollScheduled = false;
          updateScrollMotion();
        }),
      );
    } else {
      scrollScheduled = false;
      updateScrollMotion();
    }
  };
  if (!reduced) {
    on(scrollTarget, "scroll", scheduleScrollMotion, { passive: true });
    on(window, "resize", scheduleScrollMotion, { passive: true });
    updateScrollMotion();
  }

  // --- Sticky nav elevation + active section (legacy contracts) -------------
  const nav = within("[data-site-nav]");
  const navLinks = qsa("[data-nav-link]") as HTMLAnchorElement[];
  const sections = qsa("[data-section]");
  const updateNav = () => {
    const y = scrollContainer ? scrollContainer.scrollTop : (window.scrollY || 0);
    if (nav) nav.setAttribute("data-scrolled", y > 24 ? "true" : "false");
    if (sections.length && navLinks.length) {
      const topOffset = scrollContainer ? scrollContainer.getBoundingClientRect().top + 160 : 160;
      let activeId = "";
      sections.forEach((section) => {
        if (section.getBoundingClientRect().top <= topOffset) activeId = section.id;
      });
      navLinks.forEach((link) => {
        const href = link.getAttribute("href") || "";
        const isActive = activeId !== "" && href === "#" + activeId;
        link.setAttribute("data-active", isActive ? "true" : "false");
        if (isActive) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    }
  };
  on(scrollTarget, "scroll", updateNav, { passive: true });
  updateNav();

  // --- Mobile drawer ---------------------------------------------------------
  const drawer = within("[data-nav-drawer]");
  const setDrawer = (open: boolean) => {
    if (!drawer) return;
    if (open) drawer.removeAttribute("hidden");
    else drawer.setAttribute("hidden", "");
    drawer.setAttribute("data-open", open ? "true" : "false");
    qsa("[data-nav-toggle]").forEach((t) =>
      t.setAttribute("aria-expanded", open ? "true" : "false"),
    );
  };
  qsa("[data-nav-toggle]").forEach((toggle) => {
    on(toggle, "click", () => {
      const open = drawer ? drawer.hasAttribute("hidden") : false;
      setDrawer(open);
    });
  });
  if (drawer) {
    on(drawer, "click", (event: Event) => {
      const target = event.target as Element;
      if (target.closest && target.closest("[data-nav-link], a")) setDrawer(false);
    });
  }

  // --- Work filter pills (legacy contracts) ----------------------------------
  const applyFilter = (filter: string) => {
    qsa("[data-filter-btn]").forEach((btn) => {
      const active = btn.getAttribute("data-filter") === filter;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.setAttribute("data-active", active ? "true" : "false");
    });
    qsa("[data-work-card]").forEach((card) => {
      const tags = (card.getAttribute("data-tags") || "")
        .split("|")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      const matches = filter === "all" || tags.includes(filter.toLowerCase());
      card.setAttribute("data-filtered-out", matches ? "false" : "true");
    });
  };
  qsa("[data-filter-btn]").forEach((btn) => {
    on(btn, "click", () => applyFilter(btn.getAttribute("data-filter") || "all"));
  });

  // --- Project modal (legacy contracts) --------------------------------------
  const modal = within("[data-project-modal]") as HTMLElement | null;
  const setText = (selector: string, value: string) => {
    const node = modal ? modal.querySelector(selector) : null;
    if (node) node.textContent = value;
    return node;
  };
  let lastTrigger: HTMLElement | null = null;
  const closeModal = () => {
    if (!modal) return;
    modal.setAttribute("hidden", "");
    modal.setAttribute("data-open", "false");
    if (doc.body && !scrollContainer) doc.body.style.overflow = "";
    if (lastTrigger && lastTrigger.focus) lastTrigger.focus();
  };
  const focusables = (container: Element): HTMLElement[] =>
    Array.prototype.slice.call(
      container.querySelectorAll("a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex='-1'])"),
    );
  const openModal = (trigger: HTMLElement) => {
    if (!modal) return;
    const card = trigger.closest("[data-work-card]") as HTMLElement | null;
    const source: HTMLElement = card || trigger;
    const getAttr = (name: string) => source.getAttribute(name) || "";
    const titleNode = setText("[data-modal-title]", getAttr("data-project-title"));
    if (!titleNode) {
      const cardTitle = card ? card.querySelector("[data-card-title]") : null;
      setText("[data-modal-title]", cardTitle ? cardTitle.textContent || "" : "");
    }
    setText("[data-modal-subtitle]", getAttr("data-project-subtitle"));
    const tagNode = setText("[data-modal-tag]", getAttr("data-project-tag"));
    if (tagNode) (tagNode as HTMLElement).hidden = !(tagNode.textContent || "").trim();
    setText("[data-modal-description]", getAttr("data-project-description"));
    const coverSlot = modal.querySelector("[data-modal-cover]");
    const cover = card ? card.querySelector("[data-card-cover]") : null;
    if (coverSlot) {
      coverSlot.textContent = "";
      if (cover) coverSlot.appendChild(cover.cloneNode(true));
    }
    const link = modal.querySelector("[data-modal-link]") as HTMLAnchorElement | null;
    const href = getAttr("data-project-url");
    if (link) {
      if (href.indexOf("https://") === 0) {
        link.setAttribute("href", href);
        link.removeAttribute("hidden");
      } else {
        link.removeAttribute("href");
        link.setAttribute("hidden", "");
      }
    }
    lastTrigger = trigger;
    modal.removeAttribute("hidden");
    modal.setAttribute("data-open", "true");
    if (doc.body && !scrollContainer) doc.body.style.overflow = "hidden";
    const closeBtn = modal.querySelector("[data-project-close]") as HTMLElement | null;
    if (closeBtn) closeBtn.focus();
  };

  // --- Tabs -----------------------------------------------------------------
  const applyTab = (tab: string) => {
    qsa("[data-tab-btn]").forEach((btn) => {
      const active = btn.getAttribute("data-tab") === tab;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.setAttribute("aria-selected", active ? "true" : "false");
      btn.setAttribute("data-active", active ? "true" : "false");
    });
    qsa("[data-tab-panel]").forEach((panel) => {
      const active = panel.getAttribute("data-tab-panel") === tab;
      if (active) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
      panel.setAttribute("data-active", active ? "true" : "false");
    });
  };
  qsa("[data-tab-btn]").forEach((btn) => {
    on(btn, "click", () => applyTab(btn.getAttribute("data-tab") || ""));
  });

  // --- Copy buttons ----------------------------------------------------------
  qsa("[data-copy-text]").forEach((btn) => {
    on(btn, "click", (event: Event) => {
      const el = btn as HTMLElement;
      const text = el.getAttribute("data-copy-text") || el.textContent || "";
      const done = () => {
        const original = el.textContent;
        el.textContent = "Copied ✓";
        el.setAttribute("data-copied", "true");
        const timer = setTimeout(() => {
          el.textContent = original;
          el.removeAttribute("data-copied");
        }, 1400);
        timers.push(timer);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(done);
      } else done();
      void event;
    });
  });

  // --- Pointer glow (legacy contracts) --------------------------------------
  const glowEls = qsa("[data-glow-surface]");
  if (glowEls.length && typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(hover: hover)").matches && !reduced) {
    glowEls.forEach((el) => {
      let scheduled = false;
      let lastX = 0;
      let lastY = 0;
      on(el, "pointermove", (event: Event) => {
        const pointer = event as PointerEvent;
        lastX = pointer.clientX;
        lastY = pointer.clientY;
        if (scheduled) return;
        scheduled = true;
        const apply = () => {
          scheduled = false;
          const rect = el.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const x = ((lastX - rect.left) / rect.width) * 100;
          const y = ((lastY - rect.top) / rect.height) * 100;
          (el as HTMLElement).style.setProperty("--mx", x.toFixed(1) + "%");
          (el as HTMLElement).style.setProperty("--my", y.toFixed(1) + "%");
        };
        if (typeof requestAnimationFrame === "function") rafIds.push(requestAnimationFrame(apply));
        else apply();
      });
    });
  }

  // --- Delegated modal clicks / keyboard ------------------------------------
  const clickScope: EventTarget = scope === doc ? doc : (rootEl as Element);
  on(clickScope, "click", (event: Event) => {
    const target = event.target as Element;
    if (!target || !target.closest) return;
    if (target.closest("[data-project-close]") || target.closest("[data-modal-backdrop]") || target === modal) {
      closeModal();
      return;
    }
    const trigger = target.closest("[data-project-open]") as HTMLElement | null;
    if (!trigger) return;
    if (target.closest("a") && trigger.tagName !== "A") return;
    if (trigger.tagName === "A") return;
    event.preventDefault();
    openModal(trigger);
  });
  on(doc, "keydown", (event: Event) => {
    const key = (event as KeyboardEvent).key;
    if (key === "Escape") {
      closeModal();
      setDrawer(false);
    }
    if (key === "Tab" && modal && !modal.hasAttribute("hidden")) {
      const items = focusables(modal);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = doc.activeElement;
      if ((event as KeyboardEvent).shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!(event as KeyboardEvent).shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  // --- Cleanup --------------------------------------------------------------
  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    if (ac) ac.abort();
    listeners.forEach((fn) => {
      try { fn(); } catch { /* noop */ }
    });
    observers.forEach((io) => io.disconnect());
    timers.forEach((t) => clearTimeout(t));
    rafIds.forEach((id) => {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(id);
    });
    if (doc.body && !scrollContainer) doc.body.style.overflow = "";
    if (rootEl) motionHost.removeAttribute("data-motion");
  };
}

export function initPortfolioInteractive(root?: HTMLElement | Document): () => void {
  if (typeof document === "undefined") return () => {};
  return bootPortfolioInteractive(root ?? document);
}

/**
 * Inline tenant script: static, bundler-safe JS string literal (NEVER use
 * `bootPortfolioInteractive.toString()` — Wrangler/esbuild `keepNames` injects
 * `__name(...)` wrappers that throw ReferenceError in the browser).
 * Self-contained, no imports, no "</script>" closing sequence.
 */
export const TENANT_INTERACTIVE_SCRIPT: string = `(function (scope) {
  var doc = scope.ownerDocument || scope;
  var rootEl = scope === doc ? null : scope;
  var qsa = function (selector) {
    return Array.prototype.slice.call(scope.querySelectorAll(selector));
  };
  var within = function (selector) {
    return qsa(selector)[0] || null;
  };
  var ac = typeof AbortController !== "undefined" ? new AbortController() : null;
  var signal = ac ? ac.signal : undefined;
  var listeners = [];
  var timers = [];
  var rafIds = [];
  var observers = [];
  var counted = typeof WeakSet !== "undefined" ? new WeakSet() : null;
  var on = function (target, type, handler, options) {
    var opts = typeof options === "boolean" ? { capture: options } : Object.assign({}, options || {});
    if (signal) opts.signal = signal;
    target.addEventListener(type, handler, opts);
    if (!signal) listeners.push(function () { target.removeEventListener(type, handler, options); });
  };
  var reduced =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- Media failure fallback ---
  var showMediaFallback = function (img) {
    var slot = img.closest ? img.closest("[data-framed-media]") : null;
    var fallback = slot ? slot.querySelector("[data-media-fallback]") : null;
    if (fallback) {
      fallback.removeAttribute("hidden");
      fallback.setAttribute("aria-hidden", "false");
    }
    if (typeof HTMLElement !== "undefined" && img instanceof HTMLElement) img.hidden = true;
  };
  on(scope, "error", function (event) {
    var target = event.target;
    if (target && target.matches && target.matches("img[data-media-img]")) {
      showMediaFallback(target);
    }
  }, true);
  qsa("img[data-media-img]").forEach(function (img) {
    if (img.complete && img.naturalWidth === 0) showMediaFallback(img);
  });

  // --- Inquiry form enhancement ---
  var fieldMessage = function (field, value) {
    var v = value.trim();
    if (field === "name") return v.length < 2 || v.length > 80 ? "Name must be 2–80 characters." : null;
    if (field === "email") {
      return !v || v.length > 254 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(v)
        ? "Enter a valid email address."
        : null;
    }
    if (field === "message") return v.length < 10 || v.length > 2000 ? "Message must be 10–2000 characters." : null;
    if (field === "organisation") return v.length > 120 ? "Organisation must be 120 characters or fewer." : null;
    if (field === "phone") {
      return v && !/^\\+[1-9]\\d{7,14}$/.test(v)
        ? "Enter a phone number in international format (e.g. +447700900000)."
        : null;
    }
    return null;
  };
  qsa("form[data-inquiry-form]").forEach(function (form) {
    var fields = ["name", "email", "message", "organisation", "phone", "topic", "consent"];
    var getControl = function (field) {
      return form.querySelector('[name="' + field + '"]');
    };
    var setFieldError = function (field, message) {
      var control = getControl(field);
      var error = form.querySelector('[data-inquiry-error-for="' + field + '"]');
      if (control) {
        if (message) control.setAttribute("aria-invalid", "true");
        else control.removeAttribute("aria-invalid");
        if (error && error.id) {
          var existing = (control.getAttribute("aria-describedby") || "").split(/\\s+/).filter(Boolean);
          var next = existing.filter(function (id) { return id !== error.id; });
          if (message) next.push(error.id);
          if (next.length) control.setAttribute("aria-describedby", next.join(" "));
          else control.removeAttribute("aria-describedby");
        }
      }
      if (error) {
        error.textContent = message || "";
        if (message) error.removeAttribute("hidden");
        else error.setAttribute("hidden", "");
      }
    };
    var serverInvalid = form.querySelector('[aria-invalid="true"]');
    if (serverInvalid && serverInvalid.focus) serverInvalid.focus();
    on(form, "submit", function (event) {
      if (form.getAttribute("data-submitting") === "true") {
        event.preventDefault();
        return;
      }
      fields.forEach(function (field) { setFieldError(field, null); });
      var invalidControls = [];
      var markInvalid = function (field, message) {
        setFieldError(field, message);
        var control = getControl(field);
        if (control && invalidControls.length === 0) invalidControls.push(control);
      };
      fields.forEach(function (field) {
        var control = getControl(field);
        if (!control) return;
        if (field === "consent") {
          if (!control.checked) markInvalid(field, "Please confirm you consent to your message being stored.");
          return;
        }
        if (field === "topic") return;
        var message = fieldMessage(field, control.value || "");
        if (message) markInvalid(field, message);
      });
      var firstInvalid = invalidControls[0] || null;
      if (firstInvalid) {
        event.preventDefault();
        if (typeof firstInvalid.focus === "function") firstInvalid.focus();
        return;
      }
      form.setAttribute("data-submitting", "true");
      form.setAttribute("aria-busy", "true");
      var button = form.querySelector("[data-inquiry-submit]");
      if (button) button.disabled = true;
      var label = form.querySelector("[data-inquiry-submit-label]");
      if (label) label.textContent = "Sending…";
    });
  });

  // --- Motion arming + reveal ---
  var motionHost = rootEl || doc.documentElement;
  if (motionHost && motionHost.setAttribute) motionHost.setAttribute("data-motion", "ready");

  var parseCountValue = function (raw) {
    var match = raw.trim().match(/^([\\d,]+)(.*)$/);
    if (!match) return null;
    var digits = match[1].replace(/,/g, "");
    if (!digits) return null;
    var amount = Number(digits);
    if (!Number.isFinite(amount)) return null;
    return { amount: amount, suffix: match[2], grouped: match[1].indexOf(",") !== -1 };
  };
  var runCount = function (el) {
    if (reduced || (counted && counted.has(el))) return;
    var original = el.textContent || "";
    var parsed = parseCountValue(original);
    if (!parsed || parsed.amount <= 0) return;
    if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", original);
    if (counted) counted.add(el);
    var duration = 650;
    var t0 = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
    var tick = function (now) {
      var p = Math.min(1, (now - t0) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      var value = Math.round(parsed.amount * eased);
      el.textContent = (parsed.grouped ? value.toLocaleString("en-US") : String(value)) + parsed.suffix;
      if (p < 1 && typeof requestAnimationFrame === "function") {
        rafIds.push(requestAnimationFrame(tick));
      } else {
        el.textContent = original;
      }
    };
    if (typeof requestAnimationFrame === "function") rafIds.push(requestAnimationFrame(tick));
  };

  var isScrollable = function (el) {
    if (typeof getComputedStyle === "undefined") return false;
    var oy = getComputedStyle(el).overflowY;
    return (oy === "auto" || oy === "scroll" || oy === "overlay") && el.scrollHeight > el.clientHeight;
  };
  var scrollContainer = null;
  if (rootEl && typeof HTMLElement !== "undefined" && rootEl instanceof HTMLElement) {
    if (isScrollable(rootEl)) scrollContainer = rootEl;
    else {
      var node = rootEl.parentElement;
      while (node && node !== doc.body) {
        if (isScrollable(node)) { scrollContainer = node; break; }
        node = node.parentElement;
      }
    }
  }
  var viewportHeight = function () {
    return scrollContainer ? scrollContainer.clientHeight : (window.innerHeight || doc.documentElement.clientHeight);
  };
  var withinViewport = function (el) {
    var rect = el.getBoundingClientRect();
    if (scrollContainer) {
      var box = scrollContainer.getBoundingClientRect();
      return rect.bottom > box.top && rect.top < box.bottom;
    }
    return rect.bottom > 0 && rect.top < viewportHeight();
  };
  var revealEls = qsa("[data-reveal]");
  var reveal = function (el) {
    el.classList.add("is-visible");
    var counts = el.querySelectorAll("[data-count-value]");
    for (var i = 0; i < counts.length; i += 1) runCount(counts[i]);
    if (el.hasAttribute("data-count-value")) runCount(el);
  };
  if (reduced) {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  } else if (typeof IntersectionObserver !== "undefined" && revealEls.length) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            reveal(entry.target);
            io.unobserve(entry.target);
          }
        });
      },
      { root: scrollContainer, threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    observers.push(io);
    revealEls.forEach(function (el) {
      if (withinViewport(el)) reveal(el);
      else io.observe(el);
    });
  } else {
    revealEls.forEach(reveal);
  }

  // --- Scroll-derived motion ---
  var scrollTarget = scrollContainer || (typeof window !== "undefined" ? window : doc);
  var updateScrollMotion = function () {
    if (reduced || typeof window === "undefined") return;
    var host = scrollContainer || doc.documentElement;
    var top = scrollContainer ? scrollContainer.scrollTop : (window.scrollY || (host && host.scrollTop) || 0);
    var vh = viewportHeight();
    var maxScroll = Math.max(1, (scrollContainer ? scrollContainer.scrollHeight : (doc.documentElement ? doc.documentElement.scrollHeight : 0)) - vh);
    var ratio = Math.max(0, Math.min(1, top / maxScroll));
    qsa("[data-editorial-progress]").forEach(function (el) {
      el.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    });
    qsa("[data-gallery-cover] img[data-media-img]").forEach(function (el) {
      var rect = el.getBoundingClientRect();
      var progress = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)));
      var scale = 1.02 - 0.02 * progress;
      el.style.transform = "scale(" + scale.toFixed(4) + ")";
    });
    qsa("[data-progress-track]").forEach(function (track) {
      var marker = track.querySelector("[data-progress-marker]");
      if (!marker) return;
      var rect = track.getBoundingClientRect();
      var passed = Math.max(0, Math.min(1, (vh - rect.top) / Math.max(1, rect.height + vh * 0.35)));
      marker.style.transform = "translate3d(0," + (passed * rect.height).toFixed(1) + "px,0)";
    });
  };
  var scrollScheduled = false;
  var scheduleScrollMotion = function () {
    if (reduced || scrollScheduled) return;
    scrollScheduled = true;
    if (typeof requestAnimationFrame === "function") {
      rafIds.push(requestAnimationFrame(function () {
        scrollScheduled = false;
        updateScrollMotion();
      }));
    } else {
      scrollScheduled = false;
      updateScrollMotion();
    }
  };
  if (!reduced && typeof window !== "undefined") {
    on(scrollTarget, "scroll", scheduleScrollMotion, { passive: true });
    on(window, "resize", scheduleScrollMotion, { passive: true });
    updateScrollMotion();
  }

  // --- Sticky nav elevation + active section ---
  var nav = within("[data-site-nav]");
  var navLinks = qsa("[data-nav-link]");
  var sections = qsa("[data-section]");
  var updateNav = function () {
    var y = scrollContainer ? scrollContainer.scrollTop : (typeof window !== "undefined" ? (window.scrollY || 0) : 0);
    if (nav) nav.setAttribute("data-scrolled", y > 24 ? "true" : "false");
    if (sections.length && navLinks.length) {
      var topOffset = scrollContainer ? scrollContainer.getBoundingClientRect().top + 160 : 160;
      var activeId = "";
      sections.forEach(function (section) {
        if (section.getBoundingClientRect().top <= topOffset) activeId = section.id;
      });
      navLinks.forEach(function (link) {
        var href = link.getAttribute("href") || "";
        var isActive = activeId !== "" && href === "#" + activeId;
        link.setAttribute("data-active", isActive ? "true" : "false");
        if (isActive) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    }
  };
  on(scrollTarget, "scroll", updateNav, { passive: true });
  updateNav();

  // --- Mobile drawer ---
  var drawer = within("[data-nav-drawer]");
  var setDrawer = function (open) {
    if (!drawer) return;
    if (open) drawer.removeAttribute("hidden");
    else drawer.setAttribute("hidden", "");
    drawer.setAttribute("data-open", open ? "true" : "false");
    qsa("[data-nav-toggle]").forEach(function (t) {
      t.setAttribute("aria-expanded", open ? "true" : "false");
    });
  };
  qsa("[data-nav-toggle]").forEach(function (toggle) {
    on(toggle, "click", function () {
      var open = drawer ? drawer.hasAttribute("hidden") : false;
      setDrawer(open);
    });
  });
  if (drawer) {
    on(drawer, "click", function (event) {
      var target = event.target;
      if (target && target.closest && target.closest("[data-nav-link], a")) setDrawer(false);
    });
  }

  // --- Work filter pills ---
  var applyFilter = function (filter) {
    qsa("[data-filter-btn]").forEach(function (btn) {
      var active = btn.getAttribute("data-filter") === filter;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.setAttribute("data-active", active ? "true" : "false");
    });
    qsa("[data-work-card]").forEach(function (card) {
      var tags = (card.getAttribute("data-tags") || "")
        .split("|")
        .map(function (t) { return t.trim().toLowerCase(); })
        .filter(Boolean);
      var matches = filter === "all" || tags.indexOf(filter.toLowerCase()) !== -1;
      card.setAttribute("data-filtered-out", matches ? "false" : "true");
    });
  };
  qsa("[data-filter-btn]").forEach(function (btn) {
    on(btn, "click", function () { applyFilter(btn.getAttribute("data-filter") || "all"); });
  });

  // --- Project modal ---
  var modal = within("[data-project-modal]");
  var setText = function (selector, value) {
    var node = modal ? modal.querySelector(selector) : null;
    if (node) node.textContent = value;
    return node;
  };
  var lastTrigger = null;
  var closeModal = function () {
    if (!modal) return;
    modal.setAttribute("hidden", "");
    modal.setAttribute("data-open", "false");
    if (doc.body && !scrollContainer) doc.body.style.overflow = "";
    if (lastTrigger && lastTrigger.focus) lastTrigger.focus();
  };
  var focusables = function (container) {
    return Array.prototype.slice.call(
      container.querySelectorAll("a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex='-1'])")
    );
  };
  var openModal = function (trigger) {
    if (!modal) return;
    var card = trigger.closest("[data-work-card]");
    var source = card || trigger;
    var getAttr = function (name) { return source.getAttribute(name) || ""; };
    var titleNode = setText("[data-modal-title]", getAttr("data-project-title"));
    if (!titleNode) {
      var cardTitle = card ? card.querySelector("[data-card-title]") : null;
      setText("[data-modal-title]", cardTitle ? cardTitle.textContent || "" : "");
    }
    setText("[data-modal-subtitle]", getAttr("data-project-subtitle"));
    var tagNode = setText("[data-modal-tag]", getAttr("data-project-tag"));
    if (tagNode) tagNode.hidden = !(tagNode.textContent || "").trim();
    setText("[data-modal-description]", getAttr("data-project-description"));
    var coverSlot = modal.querySelector("[data-modal-cover]");
    var cover = card ? card.querySelector("[data-card-cover]") : null;
    if (coverSlot) {
      coverSlot.textContent = "";
      if (cover) coverSlot.appendChild(cover.cloneNode(true));
    }
    var link = modal.querySelector("[data-modal-link]");
    var href = getAttr("data-project-url");
    if (link) {
      if (href.indexOf("https://") === 0) {
        link.setAttribute("href", href);
        link.removeAttribute("hidden");
      } else {
        link.removeAttribute("href");
        link.setAttribute("hidden", "");
      }
    }
    lastTrigger = trigger;
    modal.removeAttribute("hidden");
    modal.setAttribute("data-open", "true");
    if (doc.body && !scrollContainer) doc.body.style.overflow = "hidden";
    var closeBtn = modal.querySelector("[data-project-close]");
    if (closeBtn) closeBtn.focus();
  };

  // --- Tabs ---
  var applyTab = function (tab) {
    qsa("[data-tab-btn]").forEach(function (btn) {
      var active = btn.getAttribute("data-tab") === tab;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.setAttribute("aria-selected", active ? "true" : "false");
      btn.setAttribute("data-active", active ? "true" : "false");
    });
    qsa("[data-tab-panel]").forEach(function (panel) {
      var active = panel.getAttribute("data-tab-panel") === tab;
      if (active) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
      panel.setAttribute("data-active", active ? "true" : "false");
    });
  };
  qsa("[data-tab-btn]").forEach(function (btn) {
    on(btn, "click", function () { applyTab(btn.getAttribute("data-tab") || ""); });
  });

  // --- Copy buttons ---
  qsa("[data-copy-text]").forEach(function (btn) {
    on(btn, "click", function () {
      var text = btn.getAttribute("data-copy-text") || btn.textContent || "";
      var done = function () {
        var original = btn.textContent;
        btn.textContent = "Copied ✓";
        btn.setAttribute("data-copied", "true");
        var timer = setTimeout(function () {
          btn.textContent = original;
          btn.removeAttribute("data-copied");
        }, 1400);
        timers.push(timer);
      };
      if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(done);
      } else done();
    });
  });

  // --- Pointer glow ---
  var glowEls = qsa("[data-glow-surface]");
  if (glowEls.length && typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(hover: hover)").matches && !reduced) {
    glowEls.forEach(function (el) {
      var scheduled = false;
      var lastX = 0;
      var lastY = 0;
      on(el, "pointermove", function (event) {
        lastX = event.clientX;
        lastY = event.clientY;
        if (scheduled) return;
        scheduled = true;
        var apply = function () {
          scheduled = false;
          var rect = el.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          var x = ((lastX - rect.left) / rect.width) * 100;
          var y = ((lastY - rect.top) / rect.height) * 100;
          el.style.setProperty("--mx", x.toFixed(1) + "%");
          el.style.setProperty("--my", y.toFixed(1) + "%");
        };
        if (typeof requestAnimationFrame === "function") rafIds.push(requestAnimationFrame(apply));
        else apply();
      });
    });
  }

  // --- Delegated modal clicks / keyboard ---
  var clickScope = scope === doc ? doc : rootEl;
  on(clickScope, "click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest("[data-project-close]") || target.closest("[data-modal-backdrop]") || target === modal) {
      closeModal();
      return;
    }
    var trigger = target.closest("[data-project-open]");
    if (!trigger) return;
    if (target.closest("a") && trigger.tagName !== "A") return;
    if (trigger.tagName === "A") return;
    event.preventDefault();
    openModal(trigger);
  });
  on(doc, "keydown", function (event) {
    var key = event.key;
    if (key === "Escape") {
      closeModal();
      setDrawer(false);
    }
    if (key === "Tab" && modal && !modal.hasAttribute("hidden")) {
      var items = focusables(modal);
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      var active = doc.activeElement;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  // Expose noop reference checks cleanly without globals
  void listeners;
  void timers;
  void rafIds;
  void observers;
})(document);`;
