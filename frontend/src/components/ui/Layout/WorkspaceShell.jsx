import { WorkspacePages } from "../../../context/WorkspacePages";
import React, { Component, Suspense, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMediaQuery, Drawer, DrawerOverlay, DrawerContent, DrawerHeader, DrawerBody, DrawerCloseButton } from "@chakra-ui/react";
import { ChevronDown, Menu as Hamburger } from "lucide-react";
import logo from "../../../assets/logo/healthxp-mark-light.svg";
import "./workspace.css";
import ThemeToggle from "../ThemeToggle";
import { unbuiltPages } from "./unbuiltPages";
import WorkspaceAccountMenu from "./WorkspaceAccountMenu";
import WorkspaceNavigation from "./WorkspaceNavigation";
import ModeSwitch from "../ModeSwitch";
import { useAuth } from "../../../context/AuthContext";

// The hospital's own logo and name; HealthXP when it has none.
function Brand() {
  const { user } = useAuth();
  const name = user?.hospital_name || "HealthXP";
  return <><img src={user?.hospital_logo || logo} alt={name} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = logo; }}/><span className="ws-brand-name">{name}</span></>;
}

function MobileNavigation({ modules, active, current, home }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(undefined);
  const trigger = useRef(null);
  const expandedLabel = expanded === undefined ? active?.label : expanded;

  function pageLink(item, parent, label = item.label) {
    const selected = parent === active && (item.path === current ||
      (!parent.items.some(page => page.path === current) && item.path === current.split("?")[0]));
    return <Link key={item.path} to={item.path} aria-current={selected ? "page" : undefined}
      state={{ navigationParent: parent.label }} onClick={() => setOpen(false)}>
      {label}
    </Link>;
  }

  return <>
    <header className="ws-mobile-header">
      <button className="ws-menu-trigger" ref={trigger} aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={open}
        onClick={() => {setExpanded(active?.label); setOpen(true);}}><Hamburger size={23}/></button>
      <Link className="ws-brand" to={home} aria-label="Home"><Brand/></Link>
      <span style={{ display: "flex", gap: 8, alignItems: "center" }}><ModeSwitch /><ThemeToggle /><WorkspaceAccountMenu compact /></span>
    </header>
    <Drawer isOpen={open} placement="left" onClose={() => setOpen(false)} finalFocusRef={trigger}>
      <DrawerOverlay/>
      <DrawerContent maxW="min(86vw, 320px)">
        <DrawerHeader borderBottomWidth="1px"><span className="ws-brand"><Brand/></span></DrawerHeader>
        <DrawerCloseButton aria-label="Close navigation"/>
        <DrawerBody px={3} py={4}>
          <nav className="ws-mobile-tree" aria-label="Workspace modules">
            {modules.map(module => {
              if (!(module.hasChildren ?? module.items.length > 1)) return pageLink(module.items[0], module, module.label);
              const isExpanded = expandedLabel === module.label;
              return <div key={module.label}>
                <button aria-expanded={isExpanded} onClick={() => setExpanded(isExpanded ? null : module.label)}>
                  {module.label}<ChevronDown size={16}/>
                </button>
                {isExpanded && <div className="ws-mobile-children">{module.items.map(item => pageLink(item, module))}</div>}
              </div>;
            })}
          </nav>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  </>;
}

// One broken screen must not blank the whole app; the error clears when the path changes. Not keyed by path: that would
// remount every screen on each step and wipe a multi-step form (patient registration) between its steps.
class PageErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(prev) { if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return <div role="alert" style={{ padding: 24 }}>
      <h1>This page could not be shown</h1>
      <p>Something went wrong while loading it. Other pages still work.</p>
      <button type="button" onClick={() => window.location.reload()}>Try again</button>
    </div>;
  }
}

export default function WorkspaceShell({ modules, home, children }) {
  const { pathname, search, state } = useLocation();
  const [mobile] = useMediaQuery("(max-width: 760px)", { ssr: false });
  const current = pathname + search;
  const exact = modules.filter(m => m.items.some(i => i.path === current));
  const matches = exact.length ? exact : modules.filter(m => m.items.some(i => i.path === pathname));
  const active = matches.find(m => m.label === state?.navigationParent) || matches[0];
  return <div className="ws">
    {mobile ? (
      <MobileNavigation modules={modules} active={active} current={current} home={home}/>
    ) : (
      <WorkspaceNavigation modules={modules} home={home} />
    )}
    <div className="ws-body">
      <main className="ws-main">{unbuiltPages.test(pathname) && <p role="note" style={{ margin: "0 0 16px", padding: "12px 16px", borderRadius: 12, background: "#FFFBEB", color: "#7A4A00", border: "1px solid #F5D88A" }}>This screen is not connected yet: its data cannot be loaded or saved.</p>}<PageErrorBoundary resetKey={pathname}><WorkspacePages.Provider value={modules}><Suspense fallback={<div role="status">Loading...</div>}>{children}</Suspense></WorkspacePages.Provider></PageErrorBoundary></main>
    </div>
  </div>;
}
