import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { options, render as preactRender } from "preact";
import { render as renderToString } from "preact-render-to-string";
import {
  TENANT_INTERACTIVE_SCRIPT,
  bootPortfolioInteractive,
} from "../src/themes/tenant-interactive";
import { QrModal } from "../src/components/console/QrModal";
import { DashboardInquiries } from "../src/components/dashboard/DashboardInquiries";
import { AnalyticsSeoPanel } from "../src/components/dashboard/AnalyticsSeoPanel";
import { EditorLeftRail } from "../src/components/editor/EditorLeftRail";
import { THEME_LIST, buildDefaultPreviewProfile } from "../src/themes/registry";
import { makeValidProfile } from "./fixtures";

// --- Minimal Preact-compatible DOM harness (zero external deps, node env) ---
interface MockListener {
  fn: (event: unknown) => void;
}

class MockNode {
  nodeType = 1;
  tagName: string;
  attributes = new Map<string, string>();
  children: MockNode[] = [];
  parentNode: MockNode | null = null;
  style: Record<string, string> = {};
  classList = {
    _set: new Set<string>(),
    add: (c: string) => this.classList._set.add(c),
    remove: (c: string) => this.classList._set.delete(c),
    contains: (c: string) => this.classList._set.has(c),
  };
  listeners = new Map<string, MockListener[]>();
  textContentValue = "";
  value = "";
  checked = false;
  disabled = false;
  innerHTML = "";
  hidden = false;
  onclick: unknown = null;
  oninput: unknown = null;
  onchange: unknown = null;
  _doc: MockDocument;

  constructor(tagName: string, doc: MockDocument) {
    this.tagName = tagName.toUpperCase();
    this._doc = doc;
  }

  get ownerDocument() {
    return this._doc;
  }

  get parentElement() {
    return this.parentNode;
  }
  get childNodes() {
    return this.children;
  }
  get firstChild() {
    return this.children[0] ?? null;
  }
  get nextSibling(): MockNode | null {
    if (!this.parentNode) return null;
    const idx = this.parentNode.children.indexOf(this);
    return idx >= 0 ? (this.parentNode.children[idx + 1] ?? null) : null;
  }
  get textContent(): string {
    if (this.nodeType === 3) return this.textContentValue;
    return this.children.map((c) => c.textContent).join("") || this.textContentValue;
  }
  set textContent(v: string) {
    this.textContentValue = String(v ?? "");
    this.children = [];
  }
  get data() {
    return this.textContentValue;
  }
  set data(v: string) {
    this.textContentValue = String(v ?? "");
  }

  appendChild<T extends MockNode>(child: T): T {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  insertBefore<T extends MockNode>(child: T, ref: MockNode | null): T {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    if (!ref) {
      this.children.push(child);
      return child;
    }
    const idx = this.children.indexOf(ref);
    if (idx === -1) this.children.push(child);
    else this.children.splice(idx, 0, child);
    return child;
  }
  removeChild<T extends MockNode>(child: T): T {
    const idx = this.children.indexOf(child);
    if (idx >= 0) this.children.splice(idx, 1);
    child.parentNode = null;
    return child;
  }
  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }
  setAttribute(k: string, v: string) {
    this.attributes.set(k, String(v));
    if (k === "value") this.value = String(v);
    if (k === "disabled") this.disabled = true;
    if (k === "hidden") this.hidden = true;
    if (k === "class") {
      this.classList._set = new Set(String(v).split(/\s+/).filter(Boolean));
    }
  }
  getAttribute(k: string) {
    return this.attributes.get(k) ?? null;
  }
  hasAttribute(k: string) {
    return this.attributes.has(k);
  }
  removeAttribute(k: string) {
    this.attributes.delete(k);
    if (k === "disabled") this.disabled = false;
    if (k === "hidden") this.hidden = false;
  }
  setAttributeNS(_ns: string, k: string, v: string) {
    this.setAttribute(k, v);
  }
  removeAttributeNS(_ns: string, k: string) {
    this.removeAttribute(k);
  }
  addEventListener(type: string, fn: (event: unknown) => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type)!.push({ fn });
  }
  removeEventListener(type: string, fn: (event: unknown) => void) {
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(
      type,
      list.filter((l) => l.fn !== fn),
    );
  }
  dispatch(type: string, extra: Record<string, unknown> = {}) {
    let prevented = false;
    const event = {
      type,
      target: this,
      currentTarget: this,
      defaultPrevented: false,
      timeStamp: Date.now() + 1000,
      preventDefault() {
        prevented = true;
        this.defaultPrevented = true;
      },
      stopPropagation() {},
      ...extra,
    };
    const list = [...(this.listeners.get(type) ?? [])];
    for (const l of list) l.fn.call(this, event);
    return { event, prevented };
  }
  focus() {
    this._doc.activeElement = this;
  }
  contains(node: MockNode | null): boolean {
    if (!node) return false;
    if (node === this) return true;
    return this.children.some((c) => c.contains(node));
  }
  matches(selector: string): boolean {
    const parts = selector.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length > 1) return parts.some((p) => this.matches(p));
    const sel = parts[0] ?? "";
    if (!sel) return false;
    if (sel.includes(":not([disabled])") && this.disabled) return false;
    if (sel.includes(":not([tabindex='-1'])") && this.getAttribute("tabindex") === "-1") return false;
    const cleaned = sel.replace(/:not\([^)]*\)/g, "");
    const tagMatch = cleaned.match(/^[a-z0-9]+/i);
    if (tagMatch && this.tagName !== tagMatch[0].toUpperCase()) return false;
    for (const m of cleaned.matchAll(/\[([^\]=]+)(?:=['"]?([^'"\]]+)['"]?)?\]/g)) {
      const [, attr, val] = m;
      if (val === undefined) {
        if (!this.hasAttribute(attr)) return false;
      } else if (this.getAttribute(attr) !== val) {
        return false;
      }
    }
    return true;
  }
  querySelectorAll(selector: string): MockNode[] {
    const out: MockNode[] = [];
    const visit = (n: MockNode) => {
      for (const c of n.children) {
        if (c.nodeType === 1 && c.matches(selector)) out.push(c);
        visit(c);
      }
    };
    visit(this);
    return out;
  }
  querySelector(selector: string): MockNode | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  closest(selector: string): MockNode | null {
    let cur: MockNode | null = this;
    while (cur) {
      if (cur.nodeType === 1 && cur.matches(selector)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }
  getBoundingClientRect() {
    return { top: 0, left: 0, right: 100, bottom: 50, width: 100, height: 50 };
  }
}

class MockDocument {
  activeElement: MockNode | null = null;
  documentElement: MockNode;
  body: MockNode;
  listeners = new Map<string, MockListener[]>();
  ownerDocument: MockDocument | null = null;

  constructor() {
    this.documentElement = new MockNode("html", this);
    this.documentElement.clientHeight = 800;
    this.body = new MockNode("body", this);
    this.documentElement.appendChild(this.body);
    this.activeElement = this.body;
  }
  createElement(tag: string) {
    return new MockNode(tag, this);
  }
  createElementNS(_ns: string, tag: string) {
    return new MockNode(tag, this);
  }
  createTextNode(text: string) {
    const n = new MockNode("#text", this);
    n.nodeType = 3;
    n.textContentValue = text;
    return n;
  }
  addEventListener(type: string, fn: (event: unknown) => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type)!.push({ fn });
  }
  removeEventListener(type: string, fn: (event: unknown) => void) {
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(
      type,
      list.filter((l) => l.fn !== fn),
    );
  }
  dispatchKey(key: string, shiftKey = false) {
    let prevented = false;
    const event = {
      type: "keydown",
      key,
      shiftKey,
      target: this.activeElement,
      preventDefault() {
        prevented = true;
      },
    };
    for (const l of [...(this.listeners.get("keydown") ?? [])]) l.fn(event);
    return { prevented };
  }
  querySelectorAll(selector: string) {
    return this.documentElement.querySelectorAll(selector);
  }
  querySelector(selector: string) {
    return this.documentElement.querySelector(selector);
  }
}

declare module "./wave-3.test" {
  interface _unused {}
}
// Allow ad-hoc clientHeight on MockNode
interface MockNode {
  clientHeight?: number;
  scrollHeight?: number;
  scrollTop?: number;
}

const origWindow = globalThis.window;
const origDocument = globalThis.document;
const origFetch = globalThis.fetch;
const origDebounce = options.debounceRendering;
const origOptionsRaf = options.requestAnimationFrame;
const origRAF = globalThis.requestAnimationFrame;
const origEvent = globalThis.Event;

function installDom() {
  const doc = new MockDocument();
  const winListeners = new Map<string, MockListener[]>();
  const win = {
    innerHeight: 800,
    scrollY: 0,
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type)!.push({ fn });
    },
    removeEventListener: (type: string, fn: (e: unknown) => void) => {
      const list = winListeners.get(type);
      if (list) winListeners.set(type, list.filter((l) => l.fn !== fn));
    },
    dispatchKey: (key: string) => {
      let prevented = false;
      const event = {
        type: "keydown",
        key,
        preventDefault() {
          prevented = true;
        },
      };
      for (const l of [...(winListeners.get("keydown") ?? [])]) l.fn(event);
      return { prevented };
    },
    dispatchEvent: (type: string) => {
      for (const l of [...(winListeners.get(type) ?? [])]) l.fn({ type });
    },
    matchMedia: () => ({ matches: false }),
  };
  // Flush Preact renders synchronously; leave options.requestAnimationFrame alone
  // so useEffect runs AFTER refs and DOM commits (matching browser behavior).
  options.debounceRendering = (cb) => cb();
  (globalThis as unknown as Record<string, unknown>).document = doc;
  (globalThis as unknown as Record<string, unknown>).window = win;
  (globalThis as unknown as Record<string, unknown>).requestAnimationFrame = (cb: () => void) => {
    cb();
    return 1;
  };
  const mount = doc.createElement("div");
  doc.body.appendChild(mount);
  return { doc, win, mount };
}

function findButtonByText(root: MockNode, label: string): MockNode | undefined {
  return root.querySelectorAll("button").find((b) => b.textContent.trim() === label);
}

afterEach(() => {
  options.debounceRendering = origDebounce;
  options.requestAnimationFrame = origOptionsRaf;
  (globalThis as unknown as Record<string, unknown>).window = origWindow;
  (globalThis as unknown as Record<string, unknown>).document = origDocument;
  (globalThis as unknown as Record<string, unknown>).fetch = origFetch;
  (globalThis as unknown as Record<string, unknown>).requestAnimationFrame = origRAF;
  (globalThis as unknown as Record<string, unknown>).Event = origEvent;
  vi.restoreAllMocks();
});

async function flushEffects() {
  // Preact hooks flushes useEffect via setTimeout(fn, 35) when rAF is absent in Node.
  await new Promise((r) => setTimeout(r, 60));
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
}

describe("Wave 3 behavioral DOM tests", () => {
  it("QrModal: focuses Close on mount, traps Tab/Shift+Tab, closes on Escape, and restores focus to trigger", async () => {
    const { doc, mount } = installDom();
    const trigger = doc.createElement("button");
    trigger.textContent = "Share & QR";
    doc.body.appendChild(trigger);
    trigger.focus();

    const onClose = vi.fn();
    preactRender(
      <QrModal url="https://monogram-cv.pages.dev/p/jane" slug="jane" onClose={onClose} />,
      mount as unknown as Element,
    );
    await flushEffects();

    const dialog = mount.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    const buttons = dialog!.querySelectorAll("button");
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    expect(doc.activeElement).toBe(buttons[0]); // Close button focused

    // Shift+Tab from first element wraps to last
    const shiftTab = doc.dispatchKey("Tab", true);
    expect(shiftTab.prevented).toBe(true);
    expect(doc.activeElement).toBe(buttons[buttons.length - 1]);

    // Tab from last element wraps to first
    const forwardTab = doc.dispatchKey("Tab", false);
    expect(forwardTab.prevented).toBe(true);
    expect(doc.activeElement).toBe(buttons[0]);

    // Escape closes modal
    const esc = doc.dispatchKey("Escape");
    expect(esc.prevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);

    // Unmount restores focus back to trigger
    preactRender(null, mount as unknown as Element);
    expect(doc.activeElement).toBe(trigger);
  });

  it("DashboardInquiries: inline delete focuses Cancel, Escape cancels & restores Delete focus, Confirm sends DELETE", async () => {
    const { doc, win, mount } = installDom();
    const row = {
      id: "inq_42",
      name: "Alice Sender",
      email: "alice@example.com",
      organisation: "Clinic",
      phone: null,
      topic: "Speaking",
      message: "Hello from Wave 3 test",
      status: "unread" as const,
      createdAt: "2026-12-23T10:00:00Z",
    };
    const fetchSpy = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "DELETE") {
        return { ok: true, json: async () => ({ ok: true }) };
      }
      return { ok: true, json: async () => ({ inquiries: [row] }) };
    });
    (globalThis as unknown as Record<string, unknown>).fetch = fetchSpy;

    preactRender(
      <DashboardInquiries enabled={true} />,
      mount as unknown as Element,
    );
    await flushEffects();

    const deleteBtn = findButtonByText(mount, "Delete");
    expect(deleteBtn).toBeDefined();
    deleteBtn!.focus();

    // Open inline confirmation -> Cancel receives focus
    deleteBtn!.dispatch("click");
    await flushEffects();
    const cancelBtn = findButtonByText(mount, "Cancel");
    expect(cancelBtn).toBeDefined();
    expect(doc.activeElement).toBe(cancelBtn);

    // Move focus elsewhere, press global Escape -> closes confirm and restores Delete focus
    doc.body.focus();
    const esc = win.dispatchKey("Escape");
    expect(esc.prevented).toBe(true);
    await flushEffects();
    expect(findButtonByText(mount, "Confirm delete")).toBeUndefined();
    const restoredDeleteBtn = findButtonByText(mount, "Delete");
    expect(doc.activeElement).toBe(restoredDeleteBtn);

    // Re-open and click Confirm delete -> sends DELETE /api/inquiries/inq_42
    restoredDeleteBtn!.dispatch("click");
    await flushEffects();
    const confirmBtn = findButtonByText(mount, "Confirm delete");
    expect(confirmBtn).toBeDefined();
    confirmBtn!.dispatch("click");
    await flushEffects();

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/inquiries/inq_42",
      expect.objectContaining({ method: "DELETE" }),
    );
    expect(findButtonByText(mount, "Delete")).toBeUndefined();

    preactRender(null, mount as unknown as Element);
  });

  it("EditorLeftRail: accentInput syncs when profile.theme.accentColor changes", async () => {
    const { mount } = installDom();
    const noop = () => undefined;
    const renderRail = (accent: string) => {
      preactRender(
        <EditorLeftRail
          profile={makeValidProfile({
            theme: { id: "aurelia", accentColor: accent, hideFooterBadge: false },
          })}
          activeTab="styles"
          selectedNode="page"
          onTabChange={noop}
          onSelectNode={noop}
          onToggleVisibility={noop}
          onReorderSection={noop}
          onAddWorkItem={noop}
          onDuplicateWorkItem={noop}
          onDeleteWorkItem={noop}
          onChangeTheme={noop}
          onChangeAccent={noop}
          onChangeStyleToken={noop}
          onToggleFooterBadge={noop}
          onResetThemeDefaults={noop}
          onApplyAsset={noop}
        />,
        mount as unknown as Element,
      );
    };

    renderRail("#9F1D2C");
    await flushEffects();
    const hexInput = mount.querySelector('input[aria-label="Accent hex color"]');
    expect(hexInput?.value).toBe("#9F1D2C");

    // Simulate external theme switch / reset changing accentColor
    renderRail("#2563eb");
    await flushEffects();
    const updatedHexInput = mount.querySelector('input[aria-label="Accent hex color"]');
    expect(updatedHexInput?.value).toBe("#2563EB");

    preactRender(null, mount as unknown as Element);
  });

  it("TENANT_INTERACTIVE_SCRIPT matches bootPortfolioInteractive parity for inquiry form, tabs, and copy hooks", async () => {
    vi.useFakeTimers();
    try {
      const runHarness = (mode: "boot" | "script") => {
        const doc = new MockDocument();
        const form = doc.createElement("form");
        form.setAttribute("data-inquiry-form", "");
        const nameInput = doc.createElement("input");
        nameInput.setAttribute("name", "name");
        nameInput.value = "A"; // invalid (< 2 chars)
        const nameErr = doc.createElement("p");
        nameErr.setAttribute("data-inquiry-error-for", "name");
        nameErr.setAttribute("id", "err-name");
        nameErr.setAttribute("hidden", "");
        form.appendChild(nameInput);
        form.appendChild(nameErr);

        const tabBtn = doc.createElement("button");
        tabBtn.setAttribute("data-tab-btn", "");
        tabBtn.setAttribute("data-tab", "faq");
        const tabPanel = doc.createElement("div");
        tabPanel.setAttribute("data-tab-panel", "faq");
        tabPanel.setAttribute("hidden", "");

        const copyBtn = doc.createElement("button");
        copyBtn.setAttribute("data-copy-text", "hello@example.com");
        copyBtn.textContent = "Copy email";

        doc.body.appendChild(form);
        doc.body.appendChild(tabBtn);
        doc.body.appendChild(tabPanel);
        doc.body.appendChild(copyBtn);

        const origDoc = globalThis.document;
        const origWin = globalThis.window;
        (globalThis as unknown as Record<string, unknown>).document = doc;
        (globalThis as unknown as Record<string, unknown>).window = {
          matchMedia: () => ({ matches: false }),
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          scrollY: 0,
          innerHeight: 800,
        };
        try {
          if (mode === "boot") {
            bootPortfolioInteractive(doc as unknown as Document);
          } else {
            const runner = new Function("document", TENANT_INTERACTIVE_SCRIPT);
            runner(doc);
          }

          const submitRes = form.dispatch("submit");
          tabBtn.dispatch("click");
          copyBtn.dispatch("click");

          return {
            motion: doc.documentElement.getAttribute("data-motion"),
            submitPrevented: submitRes.prevented,
            nameInvalid: nameInput.getAttribute("aria-invalid"),
            nameErrorText: nameErr.textContent,
            tabPressed: tabBtn.getAttribute("aria-pressed"),
            panelActive: tabPanel.getAttribute("data-active"),
            panelHidden: tabPanel.hasAttribute("hidden"),
            copiedAttr: copyBtn.getAttribute("data-copied"),
            copiedLabel: copyBtn.textContent,
          };
        } finally {
          (globalThis as unknown as Record<string, unknown>).document = origDoc;
          (globalThis as unknown as Record<string, unknown>).window = origWin;
        }
      };

      const fromBoot = runHarness("boot");
      const fromScript = runHarness("script");
      expect(fromScript).toEqual(fromBoot);
      expect(fromScript.motion).toBe("ready");
      expect(fromScript.submitPrevented).toBe(true);
      expect(fromScript.nameInvalid).toBe("true");
      expect(fromScript.nameErrorText).toContain("2–80 characters");
      expect(fromScript.tabPressed).toBe("true");
      expect(fromScript.panelActive).toBe("true");
      expect(fromScript.panelHidden).toBe(false);
      expect(fromScript.copiedAttr).toBe("true");
      expect(fromScript.copiedLabel).toBe("Copied ✓");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Wave 3 static craft checks", () => {
  it("removes all window.confirm() calls from src/ and adds skip links to all 9 themes", () => {
    for (const rel of [
      "../src/components/dashboard/DashboardApp.tsx",
      "../src/components/editor/VisualEditorApp.tsx",
      "../src/components/dashboard/DashboardInquiries.tsx",
    ]) {
      const src = readFileSync(new URL(rel, import.meta.url), "utf8");
      expect(src).not.toContain("window.confirm(");
    }

    for (const theme of THEME_LIST) {
      const ThemeComponent = theme.Component;
      const html = renderToString(
        <ThemeComponent
          profile={buildDefaultPreviewProfile("doctor", theme.id)}
          showBadge={true}
        />,
      );
      expect(html, `${theme.id} missing skip link`).toContain("Skip to content");
    }
  });

  it("DashboardInquiries: ignores stale out-of-order refresh, aborts on unmount, and dedupes focus+visibilitychange", async () => {
    const { doc, win, mount } = installDom();
    const docListeners = new Map<string, Array<(e: unknown) => void>>();
    const origDocAdd = doc.addEventListener.bind(doc);
    const origDocRemove = doc.removeEventListener.bind(doc);
    (doc as unknown as Record<string, unknown>).visibilityState = "visible";
    doc.addEventListener = (type: string, fn: (e: unknown) => void) => {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type)!.push(fn);
      origDocAdd(type, fn);
    };
    doc.removeEventListener = (type: string, fn: (e: unknown) => void) => {
      const list = docListeners.get(type);
      if (list) docListeners.set(type, list.filter((f) => f !== fn));
      origDocRemove(type, fn);
    };

    const signals: Array<AbortSignal | undefined> = [];
    const resolvers: Array<(v: unknown) => void> = [];
    const fetchSpy = vi.fn((_url: string, init?: RequestInit) => {
      signals.push(init?.signal as AbortSignal | undefined);
      return new Promise((resolve) => {
        resolvers.push(resolve);
      });
    });
    (globalThis as unknown as Record<string, unknown>).fetch = fetchSpy;
    const onUnreadChange = vi.fn();

    // 1. Initial load (request #0 — stays pending)
    preactRender(
      <DashboardInquiries enabled={true} refreshTick={0} onUnreadChange={onUnreadChange} />,
      mount as unknown as Element,
    );
    await flushEffects();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // 2. Refresh tick triggers request #1 and aborts request #0
    preactRender(
      <DashboardInquiries enabled={true} refreshTick={1} onUnreadChange={onUnreadChange} />,
      mount as unknown as Element,
    );
    await flushEffects();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(signals[0]?.aborted).toBe(true);

    // Resolve newer request #1 first (1 unread, name "Newer")
    resolvers[1]({
      ok: true,
      json: async () => ({
        inquiries: [{
          id: "inq_new",
          name: "Newer Sender",
          email: "new@example.com",
          organisation: null,
          phone: null,
          topic: null,
          message: "Fresh",
          status: "unread",
          createdAt: "2026-12-23T12:00:00Z",
        }],
      }),
    });
    await flushEffects();
    expect(onUnreadChange).toHaveBeenLastCalledWith(1);
    expect(mount.textContent).toContain("Newer Sender");

    // Now resolve stale request #0 (0 unread, name "Stale") — must be ignored!
    resolvers[0]({
      ok: true,
      json: async () => ({
        inquiries: [{
          id: "inq_old",
          name: "Stale Sender",
          email: "old@example.com",
          organisation: null,
          phone: null,
          topic: null,
          message: "Old",
          status: "read",
          createdAt: "2026-12-23T09:00:00Z",
        }],
      }),
    });
    await flushEffects();
    expect(onUnreadChange).toHaveBeenCalledTimes(1);
    expect(mount.textContent).toContain("Newer Sender");
    expect(mount.textContent).not.toContain("Stale Sender");

    // 3. Wait past 500ms dedupe window, then fire back-to-back visibilitychange + focus -> only 1 fetch
    await new Promise((r) => setTimeout(r, 520));
    for (const fn of docListeners.get("visibilitychange") ?? []) fn({ type: "visibilitychange" });
    win.dispatchEvent("focus");
    await flushEffects();
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    // 4. Unmount aborts in-flight request #2
    expect(signals[2]?.aborted).toBe(false);
    preactRender(null, mount as unknown as Element);
    await flushEffects();
    expect(signals[2]?.aborted).toBe(true);
  });

  it("AnalyticsSeoPanel: emits onDirtyChange true on edit, false on save, and false on unmount; DashboardApp wires discard modal trap", async () => {
    const { mount } = installDom();
    const fetchSpy = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        range: "30d",
        totalViews: 0,
        viewsDeltaPct: null,
        totalInquiries: 0,
        unreadInquiries: 0,
        dailySeries: [],
        topReferrers: [],
      }),
    }));
    (globalThis as unknown as Record<string, unknown>).fetch = fetchSpy;
    const onDirtyChange = vi.fn();
    const onSaveSeo = vi.fn(async () => undefined);

    preactRender(
      <AnalyticsSeoPanel
        profile={makeValidProfile({ seo: { title: "Initial Title" } })}
        slug="jane-doe"
        appHost="monogram-cv.pages.dev"
        isPublished={true}
        onSaveSeo={onSaveSeo}
        onDirtyChange={onDirtyChange}
      />,
      mount as unknown as Element,
    );
    await flushEffects();

    const titleInput = mount.querySelector('input[type="text"]');
    expect(titleInput).not.toBeNull();
    titleInput!.value = "Edited Title";
    titleInput!.dispatch("input");
    await flushEffects();
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);

    const saveBtn = findButtonByText(mount, "Save SEO settings");
    expect(saveBtn).toBeDefined();
    saveBtn!.dispatch("click");
    await flushEffects();
    expect(onSaveSeo).toHaveBeenCalledTimes(1);
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);

    // Edit again and unmount -> resets dirty to false
    titleInput!.value = "Unsaved Title";
    titleInput!.dispatch("input");
    await flushEffects();
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    preactRender(null, mount as unknown as Element);
    await flushEffects();
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);

    // Verify DashboardApp & VisualEditorApp wire Keep editing focus, Tab trap, Escape restore, and dirty state
    const dashSrc = readFileSync(new URL("../src/components/dashboard/DashboardApp.tsx", import.meta.url), "utf8");
    expect(dashSrc).toContain("onDirtyChange={setDirty}");
    expect(dashSrc).toContain("keepEditingBtnRef.current?.focus()");
    expect(dashSrc).toContain("discardTriggerRef.current?.focus?.()");
    expect(dashSrc).toContain('event.key === "Tab" && discardDialogRef.current');

    const veSrc = readFileSync(new URL("../src/components/editor/VisualEditorApp.tsx", import.meta.url), "utf8");
    expect(veSrc).toContain("leaveKeepBtnRef.current?.focus()");
    expect(veSrc).toContain("leaveTriggerRef.current?.focus?.()");
    expect(veSrc).toContain('event.key === "Tab" && leaveDialogRef.current');
  });

  it("Aurelia & Monograph render real <main> landmarks after header; Folio, Nocturne & Salon omit skip links when disableIds=true", () => {
    for (const [id, mainId] of [
      ["aurelia", "aur-main"],
      ["monograph", "mono-main"],
    ] as const) {
      const meta = THEME_LIST.find((t) => t.id === id)!;
      const ThemeComponent = meta.Component;
      const html = renderToString(
        <ThemeComponent profile={buildDefaultPreviewProfile("doctor", id)} showBadge={true} />,
      );
      const headerClose = html.indexOf("</header>");
      const mainOpen = html.indexOf(`<main id="${mainId}">`);
      expect(mainOpen, `${id} missing <main id="${mainId}">`).toBeGreaterThan(-1);
      expect(mainOpen, `${id} <main> must come after </header>`).toBeGreaterThan(headerClose);
    }

    for (const id of ["folio", "nocturne", "salon"] as const) {
      const meta = THEME_LIST.find((t) => t.id === id)!;
      const ThemeComponent = meta.Component;
      const previewHtml = renderToString(
        <ThemeComponent
          profile={buildDefaultPreviewProfile("doctor", id)}
          showBadge={true}
          disableIds={true}
        />,
      );
      expect(previewHtml, `${id} must omit skip link when disableIds=true`).not.toContain("Skip to content");
    }

    const editorSrc = readFileSync(
      new URL("../src/components/dashboard/DashboardEditor.tsx", import.meta.url),
      "utf8",
    );
    expect(editorSrc).not.toContain("billingAvailable");
    expect(editorSrc).not.toContain("onUpgrade");
  });
});
