import React, { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, MenuButton, MenuItem, MenuList, useMediaQuery, Drawer, DrawerOverlay, DrawerContent, DrawerHeader, DrawerBody, DrawerFooter, DrawerCloseButton } from "@chakra-ui/react";
import { ChevronDown, LogOut, PanelLeft, LayoutGrid, House, Building2, Settings2, Stethoscope, Wallet, Boxes, Users, LifeBuoy, FlaskConical } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import logo from "../../../assets/VGHiMS_Logo.png";
import "./workspace.css";
import NavigationShortcuts from "./NavigationShortcuts";

const moduleIcons = {
  Overview: LayoutGrid, Hospitals: Building2, Configuration: Settings2,
  Dashboard: LayoutGrid, OPD: Stethoscope, IPD: Building2, Lab: FlaskConical,
  Billing: Wallet, Hospital: Building2, Inventory: Boxes, HR: Users, Services: LifeBuoy,
};

function MobileNavigation({ modules, active, current, state, logout }) {
  const [open, setOpen] = useState(!state?.mobileMenuSelection);
  const [expanded, setExpanded] = useState(undefined);
  const trigger = useRef(null);
  const expandedLabel = expanded === undefined ? active?.label : expanded;

  function pageLink(item, parent, label = item.label) {
    const selected = parent === active && (item.path === current ||
      (!parent.items.some(page => page.path === current) && item.path === current.split("?")[0]));
    return <Link key={item.path} to={item.path} aria-current={selected ? "page" : undefined}
      state={{ navigationParent: parent.label, mobileMenuSelection: true }} onClick={() => setOpen(false)}>
      {label}
    </Link>;
  }

  return <>
    <button className="ws-menu-trigger" ref={trigger} aria-haspopup="dialog" aria-expanded={open}
      onClick={() => {setExpanded(active?.label); setOpen(true);}}><PanelLeft size={18}/>Menu</button>
    <Drawer isOpen={open} placement="left" onClose={() => setOpen(false)} finalFocusRef={trigger}>
      <DrawerOverlay/>
      <DrawerContent maxW="min(86vw, 320px)">
        <DrawerHeader borderBottomWidth="1px"><span className="ws-brand"><img src={logo} alt=""/>VGHIMS</span></DrawerHeader>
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
        <DrawerFooter justifyContent="flex-start" borderTopWidth="1px"><button className="ws-menu-logout" onClick={logout}><LogOut size={16}/>Sign out</button></DrawerFooter>
      </DrawerContent>
    </Drawer>
  </>;
}

export default function WorkspaceShell({ modules, home, children }) {
  const { pathname, search, state } = useLocation();
  const { user, logout } = useAuth();
  const [mobile] = useMediaQuery("(max-width: 760px)", { ssr: false });
  const current = pathname + search;
  const exact = modules.filter(m => m.items.some(i => i.path === current));
  const matches = exact.length ? exact : modules.filter(m => m.items.some(i => i.path === pathname));
  const active = matches.find(m => m.label === state?.navigationParent) || matches[0];
  const shortcuts = active?.hasChildren === false
    ? modules.filter(m => !m.hasChildren).map(m => m.items[0])
    : active?.items.length && (active.hasChildren || active.items.length > 1)
      ? active.items
      : modules.flatMap(m => m.items);
  return <div className="ws">
    {mobile ? <MobileNavigation modules={modules} active={active} current={current} state={state} logout={logout}/> : <header className="ws-bar">
      <Link className="ws-brand" to={home}><img src={logo} alt="" />VGHIMS</Link>
      <Link className="ws-home" to={home} aria-label="Workspace home"><House size={18}/></Link>
      <nav className="ws-command" aria-label="Workspace navigation">
        <Menu placement="bottom-start" isLazy>
          <MenuButton className="ws-switch" aria-label="Choose module"><LayoutGrid size={17}/>{active?.label || "Modules"}<ChevronDown size={14}/></MenuButton>
          <MenuList className="ws-module-list" zIndex={30}>{modules.map(m => {
            const Icon = moduleIcons[m.label] || LayoutGrid;
            return <MenuItem as={Link} to={m.items[0].path} state={{ navigationParent: m.label }} key={m.label} icon={<Icon size={17}/>}
              bg={m === active ? "blue.50" : undefined} color={m === active ? "blue.700" : undefined}>{m.label}{(m.hasChildren ?? m.items.length > 1) && <small>{m.items.length}</small>}</MenuItem>;
          })}</MenuList>
        </Menu>
        <NavigationShortcuts items={shortcuts.filter(item => item.path !== home)} current={current} parent={active?.label}/>
      </nav>
      <Menu><MenuButton className="ws-user" aria-label="Account menu">
        <span>{(user?.name || user?.role || "Admin").split(/\s+/).slice(0,2).map(s => s[0]).join("").toUpperCase()}</span>
        <b>{user?.name || user?.role || "Administrator"}</b><ChevronDown size={14}/>
      </MenuButton><MenuList><MenuItem icon={<LogOut size={16}/>} onClick={logout}>Sign out</MenuItem></MenuList></Menu>
    </header>}
    <div className="ws-body">
      <main className="ws-main">{children}</main>
    </div>
  </div>;
}
