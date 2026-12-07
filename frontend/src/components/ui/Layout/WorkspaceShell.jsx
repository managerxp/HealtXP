import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, MenuButton, MenuItem, MenuList } from "@chakra-ui/react";
import { ChevronDown, LogOut, PanelLeft, Search, LayoutGrid, House, Building2, Settings2, Stethoscope, Wallet, Boxes, Users, LifeBuoy, FlaskConical } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import logo from "../../../assets/VGHiMS_Logo.png";
import "./workspace.css";

const moduleIcons = {
  Overview: LayoutGrid, Hospitals: Building2, Configuration: Settings2,
  Workspace: LayoutGrid, "Patient Care": Stethoscope, Diagnostics: FlaskConical,
  Financial: Wallet, Facility: Building2, "Supply Chain": Boxes, Staff: Users, Support: LifeBuoy,
};

export default function WorkspaceShell({ modules, home, children }) {
  const { pathname, search } = useLocation();
  const { user, logout } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState("");
  const current = pathname + search;
  const active = modules.find(m => m.items.some(i => i.path === current))
    || modules.find(m => m.items.some(i => i.path === pathname));
  const sidebar = pathname !== home && active && active.items.length > 1;
  const items = active?.items.filter(i => (i.label + " " + (i.group || "")).toLowerCase().includes(filter.toLowerCase())) || [];
  return <div className="ws">
    <header className="ws-bar">
      <Link className="ws-brand" to={home}><img src={logo} alt="" />VGHIMS</Link>
      <Link className="ws-home" to={home} aria-label="Workspace home"><House size={18}/></Link>
      <nav className="ws-command" aria-label="Workspace navigation">
        <Menu placement="bottom-start" isLazy>
          <MenuButton className="ws-switch" aria-label="Choose module"><LayoutGrid size={17}/>{active?.label || "Modules"}<ChevronDown size={14}/></MenuButton>
          <MenuList className="ws-module-list" zIndex={30}>{modules.map(m => {
            const Icon = moduleIcons[m.label] || LayoutGrid;
            return <MenuItem as={Link} to={m.items[0].path} key={m.label} icon={<Icon size={17}/>}
              bg={m === active ? "blue.50" : undefined} color={m === active ? "blue.700" : undefined}
              onClick={() => {setExpanded(false); setFilter("");}}>{m.label}<small>{m.items.length}</small></MenuItem>;
          })}</MenuList>
        </Menu>
        <div className="ws-shortcuts">{(active?.items.length > 1 ? active.items : modules.flatMap(m => m.items))
          .filter(i => i.path !== home).slice(0, 5).map(i => <Link key={i.path} to={i.path} aria-current={i.path === current ? "page" : undefined}>{i.label}</Link>)}</div>
      </nav>
      <Menu><MenuButton className="ws-user" aria-label="Account menu">
        <span>{(user?.name || user?.role || "Admin").split(/\s+/).slice(0,2).map(s => s[0]).join("").toUpperCase()}</span>
        <b>{user?.name || user?.role || "Administrator"}</b><ChevronDown size={14}/>
      </MenuButton><MenuList><MenuItem icon={<LogOut size={16}/>} onClick={logout}>Sign out</MenuItem></MenuList></Menu>
    </header>
    <div className="ws-body">
      {sidebar && <aside className="ws-aside">
        <button className="ws-mobile" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><PanelLeft size={16}/>{active.label}<ChevronDown size={14}/></button>
        <nav aria-label={active.label} className={expanded ? "ws-sub open" : "ws-sub"}>
          <h2>{active.label}</h2>
          {active.items.length > 7 && <label className="ws-find"><Search size={15}/><input aria-label="Find a page" placeholder="Find a page" value={filter} onChange={e => setFilter(e.target.value)}/></label>}
          {items.map((i,index) => <React.Fragment key={i.path + index}>
            {i.group && items[index-1]?.group !== i.group && <h3>{i.group}</h3>}
            <Link to={i.path} aria-current={(i.path === current || (!active.items.some(j => j.path === current) && i.path === pathname)) ? "page" : undefined} onClick={() => setExpanded(false)}>{i.label}</Link>
          </React.Fragment>)}
          {!items.length && <small>No matching pages</small>}
        </nav>
      </aside>}
      <main className="ws-main">{children}</main>
    </div>
  </div>;
}
