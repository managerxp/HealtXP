import { Menu, MenuButton, MenuItem, MenuList } from "@chakra-ui/react";
import { ChevronDown, CircleUserRound, LogOut } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";

export default function WorkspaceAccountMenu({ compact = false }) {
  const { user, logout } = useAuth();
  const name = user?.name || user?.role || "Administrator";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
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
        <MenuItem borderRadius="10px" icon={<LogOut size={16} />} onClick={logout}>
          Sign out
        </MenuItem>
      </MenuList>
    </Menu>
  );
}
