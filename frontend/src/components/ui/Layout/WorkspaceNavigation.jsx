import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  BedDouble,
  Bell,
  Boxes,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ClipboardList,
  Droplets,
  FlaskConical,
  HeartPulse,
  HelpCircle,
  Home,
  Landmark,
  LifeBuoy,
  LogOut,
  Pill,
  Printer,
  Search,
  Settings,
  Settings2,
  SlidersHorizontal,
  Stethoscope,
  Users,
  Utensils,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import WorkspaceAccountMenu from "./WorkspaceAccountMenu";
import { useAuth } from "../../../context/AuthContext";

const moduleIcons = {
  Overview: Home,
  Hospitals: Building2,
  Configuration: Settings2,
  Dashboard: Home,
  Patients: Users,
  "Patient Registration": ClipboardList,
  OPD: Stethoscope,
  IPD: BedDouble,
  Lab: FlaskConical,
  Billing: Wallet,
  Hospital: Building2,
  Inventory: Boxes,
  HR: Users,
  Services: LifeBuoy,
  "Finance & Accounting": Landmark,
  "Master Data": SlidersHorizontal,
  "Print Customization": Printer,
  "Inventory Master": Boxes,
  Pharmacy: Pill,
  "Doctor Shifts": CalendarDays,
  "Blood Bank": Droplets,
  Emergency: Activity,
  "Clinical Care": HeartPulse,
  "Dietary & Kitchen": Utensils,
  "Patient Services": ClipboardList,
  "Equipment & Facility": Wrench,
};

const hasChildren = (module) => module.hasChildren ?? module.items.length > 1;

function moduleForPath(modules, pathname, navigationParent) {
  const matched = modules.find((module) =>
    module.items.some(
      (item) =>
        item.path === pathname ||
        (item.path?.includes("/:") &&
          pathname.startsWith(item.path.slice(0, item.path.indexOf("/:")) + "/"))
    )
  );
  return modules.find((module) => module.label === navigationParent) || matched;
}

export default function WorkspaceNavigation({ modules, home }) {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const searchInputRef = useRef(null);

  const activeModule = moduleForPath(modules, pathname, state?.navigationParent);
  const activePage = activeModule?.items.find(
    (item) =>
      item.path === pathname ||
      (item.path?.includes("/:") &&
        pathname.startsWith(item.path.slice(0, item.path.indexOf("/:")) + "/"))
  );

  const [openModule, setOpenModule] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const opened = modules.find((module) => module.label === openModule);

  useEffect(() => {
    setOpenModule(null);
    setSearchTerm("");
    setSearchFocused(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setOpenModule(null);
        setSearchFocused(false);
        setShowShortcuts(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const allPages = useMemo(
    () =>
      modules.flatMap((mod) =>
        mod.items.map((item) => ({
          ...item,
          moduleLabel: mod.label,
        }))
      ),
    [modules]
  );

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return allPages
      .filter(
        (p) =>
          p.label.toLowerCase().includes(q) ||
          p.moduleLabel.toLowerCase().includes(q) ||
          p.path.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [allPages, searchTerm]);

  const settingsModule = useMemo(
    () =>
      modules.find((m) =>
        ["Master Data", "Configuration", "Hospital"].includes(m.label)
      ),
    [modules]
  );

  const toggleModule = (module) => {
    setOpenModule((current) => (current === module.label ? null : module.label));
  };

  return (
    <>
      <aside className="ws-rail" aria-label="Workspace navigation">
        <Link className="ws-rail-brand" to={home} aria-label="HealthXP home">
          {/* Pill / capsule emblem matching primary reference */}
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect
              x="5"
              y="13"
              width="12"
              height="7"
              rx="3.5"
              transform="rotate(-38 5 13)"
              fill="#A39AF5"
            />
            <rect
              x="12"
              y="20"
              width="14"
              height="7"
              rx="3.5"
              transform="rotate(-38 12 20)"
              fill="#FFFFFF"
            />
            <circle cx="9.5" cy="9.5" r="2.2" fill="#A6E89B" />
          </svg>
        </Link>

        <nav className="ws-rail-items" aria-label="Modules">
          {modules.map((module) => {
            const Icon = moduleIcons[module.label] || BriefcaseBusiness;
            const selected = module === activeModule;
            const expandable = hasChildren(module);

            return expandable ? (
              <button
                className={`ws-rail-item${selected ? " is-active" : ""}${
                  openModule === module.label ? " is-open" : ""
                }`}
                key={module.label}
                type="button"
                title={module.label}
                aria-label={`${openModule === module.label ? "Close" : "Open"} ${module.label} menu`}
                aria-expanded={openModule === module.label}
                onClick={() => toggleModule(module)}
              >
                <Icon size={19} strokeWidth={1.9} />
                <span className="ws-rail-tooltip">{module.label}</span>
              </button>
            ) : (
              <Link
                className={`ws-rail-item${selected ? " is-active" : ""}`}
                key={module.label}
                to={module.items[0].path}
                state={{ navigationParent: module.label }}
                title={module.label}
                aria-label={module.label}
              >
                <Icon size={19} strokeWidth={1.9} />
                <span className="ws-rail-tooltip">{module.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ws-rail-footer">
          {settingsModule && (
            <button
              type="button"
              className={`ws-rail-item${openModule === settingsModule.label ? " is-open" : ""}`}
              title="Settings & Masters"
              aria-label="Open settings and masters"
              onClick={() => toggleModule(settingsModule)}
            >
              <Settings size={18} strokeWidth={1.8} />
              <span className="ws-rail-tooltip">Settings & Masters</span>
            </button>
          )}
          <button
            type="button"
            className="ws-rail-item"
            title="Quick navigation help"
            aria-label="Quick navigation help"
            onClick={() => setShowShortcuts((v) => !v)}
          >
            <HelpCircle size={18} strokeWidth={1.8} />
            <span className="ws-rail-tooltip">Help & Shortcuts</span>
          </button>
          <button
            type="button"
            className="ws-rail-item"
            title="Sign out"
            aria-label="Sign out"
            onClick={logout}
          >
            <LogOut size={18} strokeWidth={1.8} />
            <span className="ws-rail-tooltip">Sign out</span>
          </button>
        </div>
      </aside>

      {opened && (
        <section className="ws-module-popover" aria-label={`${opened.label} pages`}>
          <header className="ws-module-popover-header">
            <div>
              <span>HealthXP Module</span>
              <h2>{opened.label}</h2>
            </div>
            <button
              type="button"
              className="ws-icon-button"
              aria-label="Close module menu"
              onClick={() => setOpenModule(null)}
            >
              <X size={16} />
            </button>
          </header>
          <nav className="ws-module-links" aria-label={`${opened.label} pages`}>
            {opened.items.map((item) => {
              const selected =
                item.path === pathname ||
                (item.path?.includes("/:") &&
                  pathname.startsWith(
                    item.path.slice(0, item.path.indexOf("/:")) + "/"
                  ));
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  state={{ navigationParent: opened.label }}
                  className={selected ? "is-active" : ""}
                  aria-current={selected ? "page" : undefined}
                  onClick={() => setOpenModule(null)}
                >
                  <span>{item.label}</span>
                  {selected && <span className="ws-module-current" />}
                </Link>
              );
            })}
          </nav>
        </section>
      )}

      {showShortcuts && (
        <section className="ws-module-popover" aria-label="Workspace shortcuts">
          <header className="ws-module-popover-header">
            <div>
              <span>HealthXP Guide</span>
              <h2>Quick Shortcuts</h2>
            </div>
            <button
              type="button"
              className="ws-icon-button"
              aria-label="Close help"
              onClick={() => setShowShortcuts(false)}
            >
              <X size={16} />
            </button>
          </header>
          <div style={{ padding: "12px 6px", fontSize: "12.5px", color: "#5C5C66", display: "grid", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Global search</span>
              <kbd style={{ padding: "3px 8px", borderRadius: "8px", background: "#F7F7F9", border: "1px solid #E5E5E5", fontSize: "11px", fontWeight: 700 }}>Ctrl + K</kbd>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Close menus</span>
              <kbd style={{ padding: "3px 8px", borderRadius: "8px", background: "#F7F7F9", border: "1px solid #E5E5E5", fontSize: "11px", fontWeight: 700 }}>Esc</kbd>
            </div>
            <p style={{ margin: "4px 0 0", color: "#969696", lineHeight: 1.45 }}>
              Click any icon on the dark left rail to switch modules or browse sub-pages.
            </p>
          </div>
        </section>
      )}

      <header className="ws-topbar">
        <div className="ws-topbar-left">
          <div className="ws-global-search">
            <Search size={17} color="#969696" strokeWidth={2} />
            <input
              ref={searchInputRef}
              type="search"
              placeholder="Search pages, modules, clinical workflows..."
              aria-label="Global workspace search"
              value={searchTerm}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <span className="ws-search-kbd">⌘K</span>

            {searchFocused && searchTerm.trim() !== "" && (
              <div className="ws-search-dropdown" role="listbox">
                {searchResults.length > 0 ? (
                  searchResults.map((item) => (
                    <button
                      key={`${item.moduleLabel}-${item.path}`}
                      type="button"
                      className="ws-search-result"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        navigate(item.path, {
                          state: { navigationParent: item.moduleLabel },
                        });
                        setSearchTerm("");
                        setSearchFocused(false);
                      }}
                    >
                      <strong>{item.label}</strong>
                      <span>{item.moduleLabel}</span>
                    </button>
                  ))
                ) : (
                  <div className="ws-search-empty">No matching pages found</div>
                )}
              </div>
            )}
          </div>

          {activeModule && pathname !== home && (
            <div className="ws-topbar-crumb" aria-label="Current location">
              <span>{activeModule.label}</span>
              {activePage && (
                <>
                  <i>/</i>
                  <strong>{activePage.label}</strong>
                </>
              )}
            </div>
          )}
        </div>

        <div className="ws-topbar-actions">
          <button
            type="button"
            className="ws-bell-btn"
            aria-label="Quick module shortcuts"
            title="Active module menu"
            onClick={() => activeModule && hasChildren(activeModule) && toggleModule(activeModule)}
          >
            <Bell size={18} strokeWidth={1.9} />
          </button>
          <WorkspaceAccountMenu />
        </div>
      </header>
    </>
  );
}
