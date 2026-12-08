import { WorkspacePages } from "../../../context/WorkspacePages";
import React, { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMediaQuery, Drawer, DrawerOverlay, DrawerContent, DrawerHeader, DrawerBody, DrawerCloseButton } from "@chakra-ui/react";
import { ChevronDown, Menu as Hamburger } from "lucide-react";
import logo from "../../../assets/healthxp.png";
import "./workspace.css";
import WorkspaceAccountMenu from "./WorkspaceAccountMenu";
import WorkspaceNavigation from "./WorkspaceNavigation";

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
      <Link className="ws-brand" to={home} aria-label="HealthXP home"><img src={logo} alt="HealthXP"/>HealthXP</Link>
      <WorkspaceAccountMenu compact />
    </header>
    <Drawer isOpen={open} placement="left" onClose={() => setOpen(false)} finalFocusRef={trigger}>
      <DrawerOverlay/>
      <DrawerContent maxW="min(86vw, 320px)">
        <DrawerHeader borderBottomWidth="1px"><span className="ws-brand"><img src={logo} alt="HealthXP"/>HealthXP</span></DrawerHeader>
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
      <main className="ws-main"><WorkspacePages.Provider value={modules}>{children}</WorkspacePages.Provider></main>
    </div>
  </div>;
}
