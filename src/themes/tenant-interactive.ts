/**
 * Dependency-free progressive-enhancement runtime for portfolio themes.
 *
 * Works in two modes with one implementation:
 *  - Tenant pages: the compact `TENANT_INTERACTIVE_SCRIPT` IIFE below is
 *    inlined by `_tenant.astro` (allowlisted by middleware only when it
 *    carries `data-tenant-interactive` and no `src=`).
 *  - Preview islands (ThemeShowcase / PreSignupPreview / LivePreview):
 *    `initPortfolioInteractive(container)` is wired from a `useEffect`
 *    and returns a cleanup function.
 *
 * Content is fully visible without JS: the runtime only *arms* the CSS
 * reveal contract by setting `data-motion="ready"`, then reveals
 * `[data-reveal]` elements as they enter the viewport.
 */

type Scope = HTMLElement | Document;

function toArray<T extends Element>(list: NodeListOf<T> | Element[]): T[] {
  return Array.prototype.slice.call(list);
}

function parseCountValue(raw: string): { amount: number; suffix: string; grouped: boolean } | null {
  const match = raw.trim().match(/^([\d,]+)(.*)$/);
  if (!match) return null;
  const digits = match[1].replace(/,/g, "");
  if (!digits) return null;
  const amount = Number(digits);
  if (!Number.isFinite(amount)) return null;
  return { amount, suffix: match[2], grouped: match[1].includes(",") };
}

function formatCount(value: number, grouped: boolean): string {
  return grouped ? Math.round(value).toLocaleString("en-US") : String(Math.round(value));
}

export function initPortfolioInteractive(root?: Scope): () => void {
  if (typeof document === "undefined") return () => {};

  const scope: Scope = root ?? document;
  const doc: Document =
    scope instanceof Document
      ? scope
      : ((scope as HTMLElement).ownerDocument ?? document);
  const rootEl: HTMLElement | null =
    scope instanceof Document ? null : (scope as HTMLElement);
  const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
  const signal = ac?.signal;
  const listeners: Array<() => void> = [];
  const timers: Array<ReturnType<typeof setTimeout>> = [];
  const rafIds: Array<number> = [];

  const on = (
    target: Window | Document | HTMLElement | Element,
    type: string,
    handler: (e: never) => void,
    opts?: AddEventListenerOptions,
  ) => {
    const h = handler as EventListener;
    target.addEventListener(type, h, opts ?? (signal ? { signal } : undefined));
    if (!signal) listeners.push(() => target.removeEventListener(type, h));
  };

  const qsa = <T extends Element = Element>(selector: string): T[] =>
    toArray(scope.querySelectorAll(selector)) as T[];

  const findInScope = <T extends Element = Element>(selector: string): T | null =>
    qsa<T>(selector)[0] ?? null;

  // --- Motion arming -------------------------------------------------------
  const motionHost: HTMLElement | null = rootEl ?? doc.documentElement;
  motionHost.setAttribute("data-motion", "ready");

  // --- Scroll container (preview pane vs. full document) -------------------
  const isScrollable = (el: HTMLElement): boolean => {
    if (typeof getComputedStyle === "undefined") return el.scrollHeight > el.clientHeight;
    const oy = getComputedStyle(el).overflowY;
    return (oy === "auto" || oy === "scroll" || oy === "overlay") && el.scrollHeight > el.clientHeight;
  };
  let scrollContainer: HTMLElement | null = null;
  if (rootEl) {
    if (isScrollable(rootEl)) scrollContainer = rootEl;
    else {
      let node: HTMLElement | null = rootEl.parentElement;
      while (node && node !== doc.body) {
        if (isScrollable(node)) {
          scrollContainer = node;
          break;
        }
        node = node.parentElement;
      }
    }
  }
  const ioRoot: HTMLElement | null = scrollContainer;

  // --- Count-up ------------------------------------------------------------
  const counted = new WeakSet<Element>();
  const runCount = (el: Element) => {
    if (counted.has(el)) return;
    counted.add(el);
    const target = el as HTMLElement;
    const parsed = parseCountValue(target.textContent ?? "");
    if (!parsed || parsed.amount <= 0) return;
    const original = target.textContent ?? "";
    const duration = 1100;
    const t0 = performance.now?.() ?? Date.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      target.textContent = formatCount(parsed.amount * eased, parsed.grouped) + parsed.suffix;
      if (p < 1) {
        rafIds.push(requestAnimationFrame(tick));
      } else {
        target.textContent = original;
      }
    };
    if (typeof requestAnimationFrame === "function") rafIds.push(requestAnimationFrame(tick));
    else target.textContent = original;
  };

  // --- Reveal via IntersectionObserver --------------------------------------
  const revealEls = qsa("[data-reveal]");
  const withinViewport = (el: Element): boolean => {
    const rect = el.getBoundingClientRect();
    if (scrollContainer) {
      const box = scrollContainer.getBoundingClientRect();
      return rect.bottom > box.top && rect.top < box.bottom;
    }
    return rect.bottom > 0 && rect.top < window.innerHeight;
  };
  const observers: IntersectionObserver[] = [];
  const reveal = (el: Element) => {
    el.classList.add("is-visible");
    el.querySelectorAll("[data-count-value]").forEach(runCount);
    if (el.hasAttribute("data-count-value")) runCount(el);
  };
  if (typeof IntersectionObserver !== "undefined" && revealEls.length) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            reveal(entry.target);
            io.unobserve(entry.target);
          }
        }
      },
      { root: ioRoot, threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    observers.push(io);
    for (const el of revealEls) {
      if (withinViewport(el)) reveal(el);
      else io.observe(el);
    }
  } else {
    revealEls.forEach(reveal);
  }
  // Standalone counters (not nested under a reveal wrapper).
  qsa("[data-count-value]").forEach((el) => {
    if (withinViewport(el)) runCount(el);
    else if (typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) {
              runCount(e.target);
              io.disconnect();
            }
          }
        },
        { root: ioRoot, threshold: 0.4 },
      );
      observers.push(io);
      io.observe(el);
    } else runCount(el);
  });

  // --- Sticky nav elevation + active section --------------------------------
  const nav = findInScope("[data-site-nav]");
  const navLinks = qsa<HTMLAnchorElement>("[data-nav-link]");
  const sections = qsa("[data-section]");
  const updateNav = () => {
    const y = scrollContainer ? scrollContainer.scrollTop : window.scrollY || 0;
    if (nav) nav.setAttribute("data-scrolled", y > 24 ? "true" : "false");
    if (sections.length && navLinks.length) {
      const topOffset = scrollContainer
        ? scrollContainer.getBoundingClientRect().top + 160
        : 160;
      let activeId = "";
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= topOffset) activeId = section.id;
      }
      for (const link of navLinks) {
        const href = link.getAttribute("href") ?? "";
        const isActive = href === `#${activeId}` && activeId !== "";
        link.setAttribute("data-active", isActive ? "true" : "false");
        if (isActive) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      }
    }
  };
  const scrollTarget: Window | HTMLElement = scrollContainer ?? window;
  on(scrollTarget, "scroll", updateNav, { passive: true });
  updateNav();

  // --- Mobile drawer ---------------------------------------------------------
  const drawer = findInScope("[data-nav-drawer]");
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
    on(
      drawer,
      "click",
      (e: Event) => {
        if ((e.target as Element).closest("[data-nav-link], a")) setDrawer(false);
      },
    );
  }

  // --- Work filter pills ------------------------------------------------------
  const applyFilter = (filter: string) => {
    qsa("[data-filter-btn]").forEach((btn) => {
      const active = btn.getAttribute("data-filter") === filter;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.setAttribute("data-active", active ? "true" : "false");
    });
    qsa("[data-work-card]").forEach((card) => {
      const tags = (card.getAttribute("data-tags") ?? "")
        .split("|")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      const matches = filter === "all" || tags.includes(filter.toLowerCase());
      card.setAttribute("data-filtered-out", matches ? "false" : "true");
    });
  };
  qsa("[data-filter-btn]").forEach((btn) => {
    on(btn, "click", () => applyFilter(btn.getAttribute("data-filter") ?? "all"));
  });

  // --- Project case-study modal ----------------------------------------------
  const modal = findInScope<HTMLElement>("[data-project-modal]") ??
    (doc !== (scope as Document) ? null : null);
  const setText = (selector: string, value: string) => {
    const node = modal?.querySelector(selector);
    if (node) node.textContent = value;
    return node;
  };
  let lastTrigger: HTMLElement | null = null;
  const closeModal = () => {
    if (!modal) return;
    modal.setAttribute("hidden", "");
    modal.setAttribute("data-open", "false");
    if (doc.body) doc.body.style.overflow = "";
    lastTrigger?.focus?.();
  };
  const openModal = (trigger: HTMLElement) => {
    if (!modal) return;
    const card = trigger.closest("[data-work-card]") as HTMLElement | null;
    const source: HTMLElement = card ?? trigger;
    const title =
      source.getAttribute("data-project-title") ||
      card?.querySelector("[data-card-title]")?.textContent ||
      trigger.getAttribute("data-project-title") ||
      "";
    setText("[data-modal-title]", title.trim());
    setText(
      "[data-modal-subtitle]",
      (source.getAttribute("data-project-subtitle") || "").trim(),
    );
    const tagNode = setText("[data-modal-tag]", (source.getAttribute("data-project-tag") || "").trim());
    if (tagNode) (tagNode as HTMLElement).hidden = !(tagNode.textContent ?? "").trim();
    setText(
      "[data-modal-description]",
      (source.getAttribute("data-project-description") || "").trim(),
    );
    const coverSlot = modal.querySelector("[data-modal-cover]");
    const cover = card?.querySelector("[data-card-cover]");
    if (coverSlot) {
      coverSlot.textContent = "";
      if (cover) coverSlot.appendChild(cover.cloneNode(true));
    }
    const link = modal.querySelector<HTMLAnchorElement>("[data-modal-link]");
    const href = source.getAttribute("data-project-url") || "";
    if (link) {
      if (href.startsWith("https://")) {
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
    modal.querySelector<HTMLElement>("[data-project-close]")?.focus?.();
  };

  // --- Tabs -------------------------------------------------------------------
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
    on(btn, "click", () => applyTab(btn.getAttribute("data-tab") ?? ""));
  });

  // --- Copy buttons -------------------------------------------------------------
  qsa("[data-copy-text]").forEach((btn) => {
    on(btn, "click", async () => {
      const el = btn as HTMLElement;
      const text = el.getAttribute("data-copy-text") || el.textContent || "";
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      } catch {
        /* clipboard unavailable — still flash feedback below */
      }
      const original = el.textContent;
      el.textContent = "Copied ✓";
      el.setAttribute("data-copied", "true");
      const t = setTimeout(() => {
        el.textContent = original;
        el.removeAttribute("data-copied");
      }, 1400);
      timers.push(t);
    });
  });

  // --- Pointer spotlight ---------------------------------------------------------
  const glowEls = qsa("[data-glow-surface]");
  if (glowEls.length && typeof window !== "undefined") {
    const hoverOk =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(hover: hover)").matches;
    if (hoverOk) {
      for (const el of glowEls) {
        let scheduled = false;
        let lastX = 0;
        let lastY = 0;
        on(el, "pointermove", (e: PointerEvent) => {
          lastX = e.clientX;
          lastY = e.clientY;
          if (scheduled) return;
          scheduled = true;
          rafIds.push(
            requestAnimationFrame(() => {
              scheduled = false;
              const rect = el.getBoundingClientRect();
              if (!rect.width || !rect.height) return;
              const x = ((lastX - rect.left) / rect.width) * 100;
              const y = ((lastY - rect.top) / rect.height) * 100;
              (el as HTMLElement).style.setProperty("--mx", `${x.toFixed(1)}%`);
              (el as HTMLElement).style.setProperty("--my", `${y.toFixed(1)}%`);
            }),
          );
        });
      }
    }
  }

  // --- Delegated clicks: modal open/close (never block SafeLink anchors) -------
  on(scope === doc ? doc : (rootEl as HTMLElement), "click", (e: Event) => {
    const target = e.target as Element;
    if (!target.closest) return;
    if (target.closest("[data-project-close]") || target.closest("[data-modal-backdrop]")) {
      closeModal();
      return;
    }
    if (modal && target === modal) {
      closeModal();
      return;
    }
    const trigger = target.closest("[data-project-open]") as HTMLElement | null;
    if (!trigger) return;
    // Never intercept clicks on (or inside) a real anchor — SafeLink wins.
    if (target.closest("a") && trigger.tagName !== "A") return;
    if (trigger.tagName === "A") return;
    e.preventDefault();
    openModal(trigger);
  });

  on(doc, "keydown", (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      closeModal();
      setDrawer(false);
    }
  });

  // --- Cleanup -------------------------------------------------------------------
  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    ac?.abort();
    listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        /* noop */
      }
    });
    observers.forEach((io) => io.disconnect());
    timers.forEach((t) => clearTimeout(t));
    rafIds.forEach((id) => cancelAnimationFrame(id));
    if (doc.body && !scrollContainer) doc.body.style.overflow = "";
  };
}

/**
 * Compact self-invoking copy of the runtime above for `_tenant.astro`
 * (`<script is:inline data-tenant-interactive>`). Zero imports, no
 * `</script>` sequence, kept deliberately small.
 */
export const TENANT_INTERACTIVE_SCRIPT: string = `(function(){const D=document,q=s=>[...D.querySelectorAll(s)],set=(e,a,v)=>e&&e.setAttribute(a,v);
function cnt(el){if(el.dataset.done)return;el.dataset.done=1;const o=el.textContent||'',m=o.trim().match(/^[\d,]+/);if(!m)return;const n=+m[0].replace(/,/g,''),suf=o.trim().slice(m[0].length),grp=m[0].includes(','),t0=performance.now();if(!n)return;const f=t=>{const x=Math.min(1,(t-t0)/1100),v=Math.round(n*(1-Math.pow(1-x,3)));el.textContent=(grp?v.toLocaleString('en-US'):v)+suf;x<1?requestAnimationFrame(f):el.textContent=o};requestAnimationFrame(f)}
D.documentElement.setAttribute('data-motion','ready');
const nav=q('[data-site-nav]')[0],drawer=q('[data-nav-drawer]')[0],modal=q('[data-project-modal]')[0];let last=null;
const upd=()=>{set(nav,'data-scrolled',scrollY>24?'true':'false');let a='';q('[data-section]').forEach(s=>{if(s.getBoundingClientRect().top<=160)a=s.id});q('[data-nav-link]').forEach(l=>set(l,'data-active',a&&l.getAttribute('href')==='#'+a?'true':'false'))};addEventListener('scroll',upd,{passive:true});upd();
const closeM=()=>{if(!modal)return;set(modal,'hidden','');set(modal,'data-open','false');D.body.style.overflow='';last&&last.focus()};
const openM=tr=>{if(!modal)return;const c=tr.closest('[data-work-card]')||tr,g=a=>c.getAttribute(a)||'',st=(s,v)=>{const n=modal.querySelector(s);if(n)n.textContent=v.trim();return n};st('[data-modal-title]',g('data-project-title'));st('[data-modal-subtitle]',g('data-project-subtitle'));const tn=st('[data-modal-tag]',g('data-project-tag'));if(tn)tn.hidden=!tn.textContent.trim();st('[data-modal-description]',g('data-project-description'));const cs=modal.querySelector('[data-modal-cover]'),cv=c.querySelector&&c.querySelector('[data-card-cover]');if(cs){cs.textContent='';cv&&cs.appendChild(cv.cloneNode(true))}const lk=modal.querySelector('[data-modal-link]'),ur=g('data-project-url');if(lk){if(ur.startsWith('https://')){lk.setAttribute('href',ur);lk.removeAttribute('hidden')}else{lk.removeAttribute('href');set(lk,'hidden','')}}last=tr;modal.removeAttribute('hidden');set(modal,'data-open','true');D.body.style.overflow='hidden'};
D.addEventListener('click',e=>{const t=e.target;if(t.closest('[data-project-close]')||t.closest('[data-modal-backdrop]')||t===modal)return closeM();const tr=t.closest('[data-project-open]');if(!tr||tr.tagName==='A'||t.closest('a'))return;e.preventDefault();openM(tr)});
D.addEventListener('keydown',e=>{if(e.key==='Escape'){closeM();drawer&&set(drawer,'hidden','');q('[data-nav-toggle]').forEach(b=>set(b,'aria-expanded','false'))}});
q('[data-nav-toggle]').forEach(b=>b.addEventListener('click',()=>{if(!drawer)return;const o=drawer.hasAttribute('hidden');o?drawer.removeAttribute('hidden'):set(drawer,'hidden','');set(drawer,'data-open',o?'true':'false');set(b,'aria-expanded',o?'true':'false')}));
drawer&&drawer.addEventListener('click',e=>e.target.closest&&e.target.closest('a')&&set(drawer,'hidden',''));
q('[data-filter-btn]').forEach(b=>b.addEventListener('click',()=>{const f=b.getAttribute('data-filter')||'all';q('[data-filter-btn]').forEach(x=>{const a=x.getAttribute('data-filter')===f;set(x,'aria-pressed',a);set(x,'data-active',a)});q('[data-work-card]').forEach(c=>set(c,'data-filtered-out',f==='all'||(c.getAttribute('data-tags')||'').toLowerCase().split('|').some(x=>x.trim()===f.toLowerCase())?'false':'true'))}));
q('[data-tab-btn]').forEach(b=>b.addEventListener('click',()=>{const f=b.getAttribute('data-tab');q('[data-tab-btn]').forEach(x=>{const a=x.getAttribute('data-tab')===f;set(x,'aria-pressed',a);set(x,'data-active',a)});q('[data-tab-panel]').forEach(p=>{const a=p.getAttribute('data-tab-panel')===f;a?p.removeAttribute('hidden'):set(p,'hidden','');set(p,'data-active',a)})}));
q('[data-copy-text]').forEach(b=>b.addEventListener('click',()=>{const v=b.getAttribute('data-copy-text')||b.textContent,o=b.textContent,done=()=>{b.textContent='Copied ✓';setTimeout(()=>b.textContent=o,1400)};navigator.clipboard?.writeText(v).then(done).catch(done)}));
if(matchMedia('(hover: hover)').matches)q('[data-glow-surface]').forEach(el=>{let s=false,x=0,y=0;el.addEventListener('pointermove',e=>{x=e.clientX;y=e.clientY;if(s)return;s=true;requestAnimationFrame(()=>{s=false;const r=el.getBoundingClientRect();r.width&&(el.style.setProperty('--mx',((x-r.left)/r.width*100).toFixed(1)+'%'),el.style.setProperty('--my',((y-r.top)/r.height*100).toFixed(1)+'%'))})})});
const show=el=>{el.classList.add('is-visible');[...el.querySelectorAll('[data-count-value]')].forEach(cnt);el.hasAttribute('data-count-value')&&cnt(el)};const rev=q('[data-reveal]');
if('IntersectionObserver'in window){const io=new IntersectionObserver(es=>es.forEach(en=>en.isIntersecting&&(show(en.target),io.unobserve(en.target))),{threshold:.12,rootMargin:'0px 0px -8% 0px'});rev.forEach(el=>{const r=el.getBoundingClientRect();r.bottom>0&&r.top<innerHeight?show(el):io.observe(el)})}else rev.forEach(show);
})();`;
