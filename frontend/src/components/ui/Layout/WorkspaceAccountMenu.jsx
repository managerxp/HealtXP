import { Menu, MenuButton, MenuItem, MenuList, useDisclosure } from "@chakra-ui/react";
import { Building2, ChevronDown, CircleUserRound, LogOut } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import MyClinics from "../MyClinics";

export default function WorkspaceAccountMenu({ compact = false }) {
  const { user, logout } = useAuth();
  const clinics = useDisclosure();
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
        <MenuItem borderRadius="10px" icon={<LogOut size={16} />} onClick={logout}>
          Sign out
        </MenuItem>
      </MenuList>
    </Menu>
    <MyClinics isOpen={clinics.isOpen} onClose={clinics.onClose} />
    </>
  );
}
