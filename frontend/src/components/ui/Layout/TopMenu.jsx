// The top menu: a floating toolbar with a row of icon tabs under it. A tab opens a panel of grouped pages (hover, click or
// keyboard), the toolbar tucks away on scroll down, and narrow screens get a button that shows the tabs as a grid.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useMediaQuery } from "@chakra-ui/react";
import { Menu as Hamburger, X } from "lucide-react";
import "./topmenu.css";

// each entry gets the first of its letters nobody before it has taken (underlined on screen)
export function withShortcuts(list) {
  const used = new Set();
  return list.map((entry) => {
    const shortcut = [...entry.label.toLowerCase()].find((c) => /[a-z]/.test(c) && !used.has(c)) || "";
    used.add(shortcut);
    return { ...entry, shortcut };
  });
}

function Label({ label, shortcut }) {
  const i = shortcut ? label.toLowerCase().indexOf(shortcut) : -1;
  return <span className="vg-label">{i < 0 ? label : <>{label.slice(0, i)}<strong>{label[i]}</strong>{label.slice(i + 1)}</>}</span>;
}

// long lists are split so the panel stays short
function toColumns(sections, capacity, maxRows) {
  let rows = 5;
  const needed = () => sections.reduce((n, s) => n + Math.ceil(s.items.length / rows), 0);
  while (rows < maxRows && needed() > capacity) rows++;
  return sections.flatMap((s) => {
    const count = Math.ceil(s.items.length / rows);
    return Array.from({ length: count }, (_, part) => ({ title: s.title, part, items: s.items.slice(Math.ceil(part * s.items.length / count), Math.ceil((part + 1) * s.items.length / count)) }));
  });
}

function Panel({ tab, path, close, header, hover }) {
  const [tablet, laptop, desktop, wide, short, phone, extraWide] = useMediaQuery([
    "(min-width: 600px)", "(min-width: 810px)", "(min-width: 1010px)", "(min-width: 1200px)", "(max-height: 680px)", "(max-width: 540px)", "(min-width: 1350px)",
  ]);
  const capacity = extraWide ? 6 : wide ? 5 : desktop ? 4 : laptop ? 3 : tablet ? 2 : 1;
  // one column (phones) simply scrolls; paging there would hide most of a list
  const columns = capacity === 1 ? tab.sections.map((s) => ({ ...s, part: 0 })) : toColumns(tab.sections, capacity, short || phone ? 5 : 9);
  const perPage = capacity === 1 ? columns.length : capacity;
  const pages = Math.ceil(columns.length / perPage);
  const [first, setFirst] = useState(() => Math.max(0, columns.findIndex((c) => c.items.some((i) => i.path === path))));
  const page = Math.max(0, Math.min(pages - 1, Math.floor(first / perPage)));
  const visible = columns.slice(page * perPage, page * perPage + perPage);
  const panel = useRef(null);
  const Icon = tab.icon;

  // sit under the tab that opened it, without leaving the screen
  useLayoutEffect(() => {
    const box = header.current, trigger = box.querySelector(".vg-module[aria-expanded=true]"), el = panel.current;
    if (!trigger) return;
    const align = () => {
      el.style.setProperty("--nav-height", `${box.offsetHeight}px`);
      const rect = trigger.getBoundingClientRect(), center = rect.left + rect.width / 2 - box.getBoundingClientRect().left;
      const left = Math.max(12, Math.min(center - el.offsetWidth / 2, box.clientWidth - el.offsetWidth - 12));
      el.style.left = `${left}px`;
      el.style.setProperty("--pointer", `${Math.max(18, Math.min(el.offsetWidth - 18, center - left))}px`);
    };
    align();
    const watch = new ResizeObserver(align);
    watch.observe(box); watch.observe(el);
    return () => watch.disconnect();
  }, [header]);

  return (
    <section ref={panel} className="vg-panel" id="workspace-tasks" aria-label={`${tab.label} pages`} onPointerEnter={hover.cancel} onPointerLeave={hover.leave}
      style={{ width: 188 + Math.min(capacity, columns.length) * 218, "--columns": capacity === 1 ? 1 : visible.length }}>
      <div className="vg-art">
        <h2>{tab.label}</h2>
        <div className="vg-illustration" aria-hidden="true"><Icon size={68} strokeWidth={1.15} /></div>
      </div>
      <div className="vg-links">
        <div className="vg-task-columns">
          {visible.map((column, index) => (
            <section key={column.title + column.part}>
              <h3 className={index && column.part ? "is-continued" : undefined}>{column.title}</h3>
              {column.items.map((item) => (
                <Link className="vg-task" key={item.path} to={item.path} state={{ navigationParent: item.module }} onClick={close}
                  aria-label={item.label} aria-current={item.path === path ? "page" : undefined}>
                  <Label {...item} />
                </Link>
              ))}
            </section>
          ))}
        </div>
        {pages > 1 && (
          <div className="vg-pages">
            <button type="button" disabled={!page} onClick={() => setFirst((page - 1) * perPage)}>Previous</button>
            <span aria-live="polite">{page + 1} / {pages}</span>
            <button type="button" disabled={page === pages - 1} onClick={() => setFirst((page + 1) * perPage)}>Next</button>
          </div>
        )}
      </div>
    </section>
  );
}

// mouse users: a short pause opens a tab's panel, leaving closes it; a click keeps it open
function useHover(setOpen) {
  const timer = useRef(null), preview = useRef(null);
  const cancel = useCallback(() => clearTimeout(timer.current), []);
  useEffect(() => cancel, [cancel]);
  return {
    cancel,
    enter(e, id, selected) {
      if (e.pointerType !== "mouse") return;
      cancel();
      if (!selected) timer.current = setTimeout(() => { preview.current = id; setOpen(id); }, 110);
    },
    leave(e) {
      if (e.pointerType !== "mouse") return;
      cancel();
      if (preview.current) timer.current = setTimeout(() => {
        if (document.activeElement?.closest(".vg-panel")) return;
        preview.current = null; setOpen(null);
      }, 240);
    },
    toggle(id, selected) {
      cancel();
      setOpen(selected && preview.current !== id ? null : id);
      preview.current = null;
    },
  };
}

// scrolling down slides the toolbar out of the way; a small scroll up brings it back
function useToolbarScroll(header) {
  useLayoutEffect(() => {
    const el = header.current, toolbar = el.querySelector(".vg-toolbar");
    let distance = 0, collapsed = false, anchor = 0;
    const onScroll = () => {
      const y = Math.max(0, window.scrollY);
      anchor = collapsed ? Math.max(anchor, y) : Math.min(anchor, y);
      const hide = collapsed ? y > 6 && anchor - y < 10 : y >= distance && y - anchor >= 12;
      if (hide === collapsed) return;
      collapsed = hide; anchor = y;
      el.toggleAttribute("data-collapsed", hide);
    };
    const measure = () => { distance = toolbar.offsetHeight + 5; el.style.setProperty("--vg-toolbar-offset", `${distance}px`); onScroll(); };
    const watch = new ResizeObserver(measure);
    watch.observe(toolbar); measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { watch.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, [header]);
}

export default function TopMenu({ tabs, activeId, brand, children }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [compact] = useMediaQuery("(max-width: 1199px)", { ssr: false });
  const header = useRef(null);
  const hover = useHover(setOpen);
  const expanded = tabs.find((t) => t.id === open);
  const close = () => { hover.cancel(); setOpen(null); setMenuOpen(false); };
  useEffect(close, [pathname, compact]); // eslint-disable-line react-hooks/exhaustive-deps
  useToolbarScroll(header);

  useEffect(() => {
    const outside = (e) => { if (!header.current?.contains(e.target) || e.target.closest(".vg-toolbar:not(.vg-toggle)") && !e.target.closest(".vg-toggle")) { hover.cancel(); setOpen(null); if (!header.current?.contains(e.target)) setMenuOpen(false); } };
    // F2 goes to the menu; Alt+Shift+letter (or just the letter once inside) opens a tab; arrows move; a letter opens a page
    const keys = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) { header.current?.querySelector(".vg-module[aria-expanded=true]")?.focus(); close(); return; }
      const root = header.current, target = e.target;
      if (!root || e.defaultPrevented || e.ctrlKey || e.metaKey || target.isContentEditable || target.closest?.("input, textarea, select, [role=textbox], [role=combobox], [role=dialog], [role=menu]") || document.querySelector('[aria-modal="true"]')) return;
      const triggers = [...root.querySelectorAll(".vg-module")], letter = e.key.toLowerCase();
      const openTab = (button) => { e.preventDefault(); flushSync(() => { setMenuOpen(true); setOpen(null); }); button.focus(); if (button.tagName === "A") button.click(); else setOpen(button.dataset.id); };
      if (e.key === "F2") { e.preventDefault(); flushSync(() => setMenuOpen(true)); (triggers.find((b) => b.dataset.active === "true") || triggers[0])?.focus(); return; }
      const inMenu = root.contains(target) && target.closest(".vg-module, .vg-panel");
      if ((e.altKey && e.shiftKey) || (inMenu && !expanded && !e.altKey && /^[a-z]$/.test(letter))) {
        const button = triggers.find((b) => b.dataset.shortcut === letter);
        if (button) openTab(button);
        return;
      }
      if (!inMenu || e.altKey) return;
      const at = triggers.indexOf(target), links = [...root.querySelectorAll(".vg-panel .vg-task")];
      if (at >= 0 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        const next = triggers[(at + (e.key === "ArrowLeft" ? -1 : 1) + triggers.length) % triggers.length];
        if (expanded) setOpen(next.dataset.id || null);
        next.focus();
      } else if (at >= 0 && !expanded && e.key === "ArrowDown") openTab(target);
      else if (expanded && links.length && ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        const i = links.indexOf(target), forward = e.key === "ArrowDown" || e.key === "ArrowRight";
        links[e.key === "Home" ? 0 : e.key === "End" ? links.length - 1 : i < 0 ? (forward ? 0 : links.length - 1) : (i + (forward ? 1 : -1) + links.length) % links.length].focus();
      } else if (expanded && /^[a-z]$/.test(letter)) {
        const item = expanded.sections.flatMap((s) => s.items).find((i) => i.shortcut === letter);
        if (item) { e.preventDefault(); close(); navigate(item.path, { state: { navigationParent: item.module } }); }
      }
    };
    document.addEventListener("keydown", keys);
    document.addEventListener("pointerdown", outside);
    return () => { document.removeEventListener("keydown", keys); document.removeEventListener("pointerdown", outside); };
  });

  return (
    <div ref={header} className="vg-header no-print" data-compact={compact || undefined} data-menu-open={(compact && menuOpen) || undefined}>
      <header className="vg-toolbar">
        {compact && (
          <button type="button" className="vg-toggle" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="workspace-menu"
            onClick={() => { setOpen(null); setMenuOpen((v) => !v); }}>
            {menuOpen ? <X size={22} /> : <Hamburger size={22} />}
          </button>
        )}
        {brand}
        <span className="vg-key-help" title="Press F2, then an underlined letter. Use arrows and Enter. Escape closes the menu."><kbd>F2</kbd> Menu</span>
        {children}
      </header>
      <nav id="workspace-menu" className="vg-nav" aria-label="Main menu">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const items = tab.sections.flatMap((s) => s.items);
          const common = { className: "vg-module", "data-id": tab.id, "data-shortcut": tab.shortcut, "aria-keyshortcuts": tab.shortcut ? `Alt+Shift+${tab.shortcut.toUpperCase()}` : undefined };
          const inner = <><Icon size={20} aria-hidden="true" /><Label {...tab} /></>;
          // a tab with a single page is just a link
          if (items.length === 1) return <Link key={tab.id} {...common} to={items[0].path} state={{ navigationParent: items[0].module }} data-active={!expanded && activeId === tab.id} onClick={close}>{inner}</Link>;
          const selected = expanded?.id === tab.id;
          return (
            <button key={tab.id} type="button" {...common} data-active={selected || (!expanded && activeId === tab.id)} aria-expanded={selected}
              onPointerEnter={compact ? undefined : (e) => hover.enter(e, tab.id, selected)} onPointerLeave={compact ? undefined : hover.leave}
              onClick={() => hover.toggle(tab.id, selected)}>{inner}</button>
          );
        })}
      </nav>
      {expanded && <Panel key={expanded.id} tab={expanded} path={pathname} close={close} header={header} hover={hover} />}
    </div>
  );
}
