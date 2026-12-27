import ThemeToggle from "../ThemeToggle";
import { API_ORIGIN } from "../../../utils/apiOrigin";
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
  Clock,
  CreditCard,
  Crown,
  Droplets,
  FlaskConical,
  HeartPulse,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Home,
  Landmark,
  LifeBuoy,
  Pill,
  Printer,
  Search,
  Settings,
  Settings2,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  ChevronDown,
  PanelTop,
  Scissors,
  Users,
  Utensils,
  Wallet,
  Wrench,
  ShieldCheck,
  X,
  MessageCircle,
} from "lucide-react";
import WorkspaceAccountMenu from "./WorkspaceAccountMenu";
import { useAuth } from "../../../context/AuthContext";
import { api } from "../../../utils/api";
import healthxpLogo from "../../../assets/logo/healthxp-mark-light.svg";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.VITE_API_BASE_URL || API_ORIGIN) + "/api";

const moduleIcons = {
  Overview: Home,
  Hospitals: Building2,
  Plans: CreditCard,
  "My Plan": Crown,
  Settings: Settings,
  Configuration: Settings2,
  Dashboard: Home,
  Patients: Users,
  "Patient Registration": ClipboardList,
  OPD: Stethoscope,
  IPD: BedDouble,
  "Surgery & OT": Scissors,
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
  CSSD: ShieldCheck,
  "Doctor Shifts": CalendarDays,
  "Blood Bank": Droplets,
  Emergency: Activity,
  "Clinical Care": HeartPulse,
  "Dietary & Kitchen": Utensils,
  "Patient Services": ClipboardList,
  "Equipment & Facility": Wrench,
};

// the top menu: which side-rail modules sit under which top item (anything not listed lands in "More")
const TOP_GROUPS = [
  ["Overview", ["Dashboard"]],
  ["Patients", ["Patients", "Patient Registration"]],
  ["OPD", ["OPD"]],
  ["IPD", ["IPD"]],
  ["Surgery & OT", ["Surgery & OT"]],
  ["Diagnostics", ["Lab"]],
  ["Pharmacy", ["Pharmacy"]],
  ["Inventory & Assets", ["Inventory Master", "Inventory", "CSSD"]],
  ["HR", ["HR"]],
  ["Doctor Shifts", ["Doctor Shifts"]],
  ["Finance", ["Billing", "Services", "Finance & Accounting"]],
  ["Master Data", ["Master Data", "Hospital", "Print Customization"]],
  ["Settings", ["Settings"]],
];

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
  const { user } = useAuth();
  const searchInputRef = useRef(null);
  const notifContainerRef = useRef(null);

  const roleTokens = String(user?.role || "")
    .toLowerCase()
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);
  const isSuperAdmin = roleTokens.includes("super admin");
  const isHospitalAdmin =
    !isSuperAdmin && (user?.is_admin === true || roleTokens.includes("admin"));

  const activeModule = moduleForPath(modules, pathname, state?.navigationParent);
  const activePage = activeModule?.items.find(
    (item) =>
      item.path === pathname ||
      (item.path?.includes("/:") &&
        pathname.startsWith(item.path.slice(0, item.path.indexOf("/:")) + "/"))
  );

  // names beside the icons: on by default where there is room, and remembered per browser
  const [expanded, setExpanded] = useState(() => {
    const saved = localStorage.getItem("hx_nav");
    return saved ? saved === "expanded" : window.innerWidth >= 1100;
  });
  const toggleExpanded = () => setExpanded((value) => {
    localStorage.setItem("hx_nav", value ? "collapsed" : "expanded");
    return !value;
  });
  const [openModule, setOpenModule] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [subState, setSubState] = useState(null);

  const opened = modules.find((module) => module.label === openModule);

  // unread WhatsApp chats, checked whenever the page changes
  const [unreadChats, setUnreadChats] = useState(0);
  useEffect(() => {
    if (isSuperAdmin || !user?.hospital_id) return;
    api.get("/whatsapp-inbox/unread").then((r) => setUnreadChats(r.data.unread)).catch(() => {});
  }, [isSuperAdmin, user?.hospital_id, pathname]);

  useEffect(() => {
    setOpenModule(null);
    setSearchTerm("");
    setSearchFocused(false);
    setShowNotifications(false);
  }, [pathname]);

  useEffect(() => {
    if (!isHospitalAdmin || !user?.hospital_id) {
      setSubState(null);
      return;
    }
    let cancelled = false;
    fetch(`${API_BASE}/plans/subscription/${user.hospital_id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.success && data.data) {
          setSubState(data.data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isHospitalAdmin, user?.hospital_id, pathname]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setOpenModule(null);
        setSearchFocused(false);
        setShowShortcuts(false);
        setShowNotifications(false);
      }
    };
    const onDocClick = (e) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target)
      ) {
        setShowNotifications(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onDocClick);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, []);

  const effectiveSub = subState?.active_subscription || user?.subscription || null;
  const daysRemaining =
    subState?.days_remaining ?? effectiveSub?.days_remaining ?? null;
  const isExpiringSoon =
    isHospitalAdmin &&
    Boolean(
      subState?.is_expiring_soon ||
        effectiveSub?.is_expiring_soon ||
        (effectiveSub && typeof daysRemaining === "number" && daysRemaining <= 7)
    );

  const adminNotifications = useMemo(() => {
    if (!isHospitalAdmin) return [];
    const items = [];
    if (effectiveSub) {
      const rem = typeof daysRemaining === "number" ? daysRemaining : null;
      if (isExpiringSoon && rem !== null) {
        items.push({
          id: "sub-expiring",
          tone: "warning",
          title:
            rem === 0
              ? `${effectiveSub.plan_name} expires today`
              : `${effectiveSub.plan_name} expiring in ${rem} day${rem === 1 ? "" : "s"}`,
          detail:
            effectiveSub.expiry_alert_message ||
            `Renew or upgrade before ${new Date(effectiveSub.ends_at).toLocaleDateString()} to avoid interruption.`,
          actionLabel: "Open My Plan",
          actionPath: "/my-plan",
        });
      } else {
        items.push({
          id: "sub-countdown",
          tone: "info",
          title: `${effectiveSub.plan_name} Active`,
          detail:
            rem !== null
              ? `${rem} day${rem === 1 ? "" : "s"} remaining (valid until ${new Date(effectiveSub.ends_at).toLocaleDateString()}).`
              : `Valid until ${new Date(effectiveSub.ends_at).toLocaleDateString()}.`,
          actionLabel: "View My Plan",
          actionPath: "/my-plan",
        });
      }
    } else if (subState && !subState.has_active_subscription) {
      items.push({
        id: "sub-missing",
        tone: "warning",
        title: "No active subscription",
        detail: `Please choose a plan to keep your ${user?.facility_type === "clinic" ? "clinic" : "hospital"} workspace active.`,
        actionLabel: "Select Plan",
        actionPath: "/select-plan",
      });
    }
    return items;
  }, [isHospitalAdmin, effectiveSub, daysRemaining, isExpiringSoon, subState]);

  const urgentAlertCount = isHospitalAdmin
    ? adminNotifications.filter((n) => n.tone === "warning").length
    : 0;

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

  // top menu (default) or the side rail, remembered per browser
  const [menuTop, setMenuTop] = useState(() => localStorage.getItem("hx_menu") !== "side");
  const toggleMenuStyle = () => setMenuTop((v) => { localStorage.setItem("hx_menu", v ? "side" : "top"); return !v; });
  const [openTop, setOpenTop] = useState(null);
  const topNavRef = useRef(null);
  useEffect(() => setOpenTop(null), [pathname]);
  useEffect(() => {
    if (!openTop) return;
    const out = (e) => { if (topNavRef.current && !topNavRef.current.contains(e.target)) setOpenTop(null); };
    document.addEventListener("mousedown", out);
    return () => document.removeEventListener("mousedown", out);
  }, [openTop]);
  const topGroups = useMemo(() => {
    const used = new Set();
    const groups = TOP_GROUPS.map(([label, labels]) => {
      const ms = labels.map((l) => modules.find((m) => m.label === l)).filter(Boolean);
      ms.forEach((m) => used.add(m));
      return { label, modules: ms };
    }).filter((g) => g.modules.length);
    const rest = modules.filter((m) => !used.has(m));
    return rest.length ? [...groups, { label: "More", modules: rest }] : groups;
  }, [modules]);

  const topNav = (
    <nav className="ws-topnav" aria-label="Main menu" ref={topNavRef} onMouseLeave={() => setOpenTop(null)}>
      {topGroups.map((g, gi) => {
        const direct = g.modules.length === 1 && !hasChildren(g.modules[0]);
        const isActive = g.modules.includes(activeModule);
        if (direct) {
          return <Link key={g.label} className={`ws-topnav-item${isActive ? " is-active" : ""}`} to={g.modules[0].items[0].path} state={{ navigationParent: g.modules[0].label }}>{g.label}</Link>;
        }
        const open = openTop === g.label;
        return (
          <div key={g.label} className={`ws-topnav-slot${gi >= topGroups.length / 2 ? " is-right" : ""}`} onMouseEnter={() => setOpenTop(g.label)}>
            <button type="button" className={`ws-topnav-item${isActive ? " is-active" : ""}${open ? " is-open" : ""}`} aria-expanded={open} aria-haspopup="true"
              onClick={() => setOpenTop(open ? null : g.label)}>{g.label}<ChevronDown size={14} strokeWidth={2.2} /></button>
            {open && (
              <div className={`ws-mega${g.modules.length > 1 ? " is-multi" : ""}`} role="menu" aria-label={`${g.label} pages`}>
                {g.modules.map((m) => (
                  <div key={m.label} className="ws-mega-col">
                    {g.modules.length > 1 && hasChildren(m) && <h3>{m.label}</h3>}
                    <ul>
                      {m.items.map((item) => {
                        const selected = item.path === pathname;
                        return <li key={item.path}><Link role="menuitem" className={selected ? "is-active" : ""} to={item.path} state={{ navigationParent: m.label }} aria-current={selected ? "page" : undefined}>{item.label}</Link></li>;
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );

  const topbar = (
      <header className={`ws-topbar${menuTop ? " ws-topbar--top" : ""}`}>
        <div className="ws-topbar-left">
          {menuTop && (
            <Link className="ws-top-brand" to={home} aria-label={`${user?.hospital_name || "HealthXP"} home`}>
              <img src={user?.hospital_logo || healthxpLogo} alt="" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = healthxpLogo; }} />
              <span>{user?.hospital_name || "HealthXP"}</span>
            </Link>
          )}
          <div className="ws-global-search">
            <Search size={17} color="#6B6B75" strokeWidth={2} />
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
            <span className="ws-search-kbd">{/Mac|iP(hone|ad)/.test(navigator.platform) ? "⌘K" : "Ctrl K"}</span>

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
          <button type="button" className="ws-bell-btn" onClick={toggleMenuStyle} title={menuTop ? "Switch to the side menu" : "Switch to the top menu"} aria-label={menuTop ? "Switch to the side menu" : "Switch to the top menu"}>{menuTop ? <PanelLeftOpen size={18} strokeWidth={1.9} /> : <PanelTop size={18} strokeWidth={1.9} />}</button>
          <ThemeToggle className="ws-bell-btn" />
          <div className="ws-bell-wrap" ref={notifContainerRef}>
            <button
              type="button"
              className="ws-bell-btn"
              aria-label="Notifications"
              aria-expanded={showNotifications}
              title="Notifications"
              onClick={() => setShowNotifications((prev) => !prev)}
            >
              <Bell size={18} strokeWidth={1.9} />
              {urgentAlertCount > 0 && (
                <span className="ws-bell-badge" aria-label={`${urgentAlertCount} subscription alert`}>
                  {urgentAlertCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="ws-notif-popover" role="dialog" aria-label="Notifications">
                <div className="ws-notif-header">
                  <strong>Notifications</strong>
                  {isHospitalAdmin && urgentAlertCount > 0 && (
                    <span className="ws-notif-count">{urgentAlertCount} Alert</span>
                  )}
                </div>

                {adminNotifications.length > 0 ? (
                  <div className="ws-notif-list">
                    {adminNotifications.map((item) => (
                      <div
                        key={item.id}
                        className={`ws-notif-item ${item.tone === "warning" ? "is-warning" : "is-info"}`}
                      >
                        <div className="ws-notif-icon">
                          {item.tone === "warning" ? (
                            <ShieldAlert size={16} />
                          ) : (
                            <Clock size={16} />
                          )}
                        </div>
                        <div className="ws-notif-body">
                          <strong>{item.title}</strong>
                          <p>{item.detail}</p>
                          <button
                            type="button"
                            className="ws-notif-action"
                            onClick={() => {
                              setShowNotifications(false);
                              navigate(item.actionPath);
                            }}
                          >
                            {item.actionLabel} →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="ws-notif-empty">
                    <Sparkles size={18} color="#6B6B75" />
                    <p>No new notifications right now.</p>
                  </div>
                )}
              </div>
            )}
          </div>
          <WorkspaceAccountMenu />
        </div>
      </header>
  );

  if (menuTop) return <div className="ws-topwrap">{topbar}{topNav}</div>;

  return (
    <>
      <aside className={`ws-rail${expanded ? " is-expanded" : ""}`} aria-label="Workspace navigation">
        <Link className="ws-rail-brand" to={home} aria-label={`${user?.hospital_name || "HealthXP"} home`} title={user?.hospital_name || "HealthXP"}>
          <img src={user?.hospital_logo || healthxpLogo} alt={user?.hospital_name || "HealthXP"}
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = healthxpLogo; }} />
          {expanded && (
            <span className="ws-rail-name">
              {user?.hospital_name || "HealthXP"}
              {user?.hospital_name && <small>HealthXP</small>}
            </span>
          )}
        </Link>

        <nav className="ws-rail-items" aria-label="Modules">
          {!isSuperAdmin && user?.hospital_id && (
            <Link className="ws-rail-item" to="/whatsapp-inbox" title="WhatsApp inbox" aria-label={`WhatsApp inbox${unreadChats ? `, ${unreadChats} unread` : ""}`}>
              <MessageCircle size={18} strokeWidth={1.8} />
              {unreadChats > 0 && <span style={{ marginLeft: 4, background: "#0F766E", color: "#fff", borderRadius: 10, padding: "0 6px", fontSize: 11, fontWeight: 700 }}>{unreadChats}</span>}
              <span className="ws-rail-tooltip">WhatsApp inbox</span>
            </Link>
          )}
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
          <button
            type="button"
            className="ws-rail-item"
            title={expanded ? "Minimise sidebar" : "Expand sidebar"}
            aria-label={expanded ? "Minimise sidebar" : "Expand sidebar"}
            aria-expanded={expanded}
            onClick={toggleExpanded}
          >
            {expanded ? <PanelLeftClose size={18} strokeWidth={1.8} /> : <PanelLeftOpen size={18} strokeWidth={1.8} />}
            <span className="ws-rail-tooltip">{expanded ? "Minimise" : "Expand"}</span>
          </button>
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
              <kbd style={{ padding: "3px 8px", borderRadius: "8px", background: "#F7F7F9", border: "1px solid #E5E5E5", fontSize: "12px", fontWeight: 700 }}>Ctrl + K</kbd>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Close menus</span>
              <kbd style={{ padding: "3px 8px", borderRadius: "8px", background: "#F7F7F9", border: "1px solid #E5E5E5", fontSize: "12px", fontWeight: 700 }}>Esc</kbd>
            </div>
            <p style={{ margin: "4px 0 0", color: "#6B6B75", lineHeight: 1.45 }}>
              Click any icon on the dark left rail to switch modules or browse sub-pages.
            </p>
          </div>
        </section>
      )}

      {topbar}
    </>
  );
}
