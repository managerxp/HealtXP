import { Menu, MenuButton, MenuItem, MenuList, useDisclosure } from "@chakra-ui/react";
import { BookOpen, Building2, ChevronDown, CircleUserRound, ClipboardCheck, DatabaseBackup, Rocket, Receipt, Link2, LogOut, ShieldCheck, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { API_ORIGIN } from "../../../utils/apiOrigin";
import { useAuth } from "../../../context/AuthContext";
import MyClinics from "../MyClinics";

export default function WorkspaceAccountMenu({ compact = false }) {
  const { user, logout } = useAuth();
  const clinics = useDisclosure();
  const roles = String(user?.role || "").toLowerCase().split(",").map((r) => r.trim());
  const isHospitalAdmin = !roles.includes("super admin") && (user?.is_admin === true || roles.includes("admin"));
  const name = user?.name || user?.role || "Administrator";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <>
    <Menu placement="bottom-end">
      <MenuButton
        className={compact ? "ws-mobile-account" : "ws-account"}
        aria-label={`Account menu for ${name}`}
      >
        {compact ? (
          <CircleUserRound size={22} />
        ) : (
          <span className="ws-account-inner">
            <span className="ws-account-avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="ws-account-copy">
              <b>{name}</b>
              <small>{user?.role || "Care team"}</small>
            </span>
            <ChevronDown size={15} className="ws-account-chevron" />
          </span>
        )}
      </MenuButton>
      <MenuList zIndex={60} borderRadius="16px" borderColor="#E5E5E5" p="6px">
        {compact && <div className="ws-account-name">{name}</div>}
        {user?.hospital_id && (
          <MenuItem borderRadius="10px" icon={<Building2 size={16} />} onClick={clinics.onOpen}>
            My clinics
          </MenuItem>
        )}
        {isHospitalAdmin && (
          <MenuItem as={Link} to="/branch-overview" borderRadius="10px" icon={<Building2 size={16} />}>
            Branch overview
          </MenuItem>
        )}
        {isHospitalAdmin && (
          <MenuItem as={Link} to="/patient-portal-link" borderRadius="10px" icon={<Link2 size={16} />}>
            Patient portal link
          </MenuItem>
        )}
        {isHospitalAdmin && (
          <MenuItem as={Link} to="/tds" borderRadius="10px" icon={<Receipt size={16} />}>
            TDS and tax statement
          </MenuItem>
        )}
        {isHospitalAdmin && (
          <MenuItem as={Link} to="/go-live" borderRadius="10px" icon={<Rocket size={16} />}>
            Go-live kit
          </MenuItem>
        )}
        {isHospitalAdmin && (
          <MenuItem as={Link} to="/autopilot" borderRadius="10px" icon={<Zap size={16} />}>
            Autopilot
          </MenuItem>
        )}
        {user?.hospital_id && (
          <MenuItem as={Link} to="/safety-registers" borderRadius="10px" icon={<ClipboardCheck size={16} />}>
            Safety registers (NABH)
          </MenuItem>
        )}
        {!user?.hospital_id && (
          <MenuItem as={Link} to="/backups" borderRadius="10px" icon={<DatabaseBackup size={16} />}>
            Backups
          </MenuItem>
        )}
        <MenuItem as={Link} to="/security" borderRadius="10px" icon={<ShieldCheck size={16} />}>
          Two-step login
        </MenuItem>
        <MenuItem as="a" href={`${API_ORIGIN}/uploads/manual/index.html`} target="_blank" rel="noopener" borderRadius="10px" icon={<BookOpen size={16} />}>
          User manual
        </MenuItem>
        <MenuItem borderRadius="10px" icon={<LogOut size={16} />} onClick={logout}>
          Sign out
        </MenuItem>
      </MenuList>
    </Menu>
    <MyClinics isOpen={clinics.isOpen} onClose={clinics.onClose} />
    </>
  );
}
