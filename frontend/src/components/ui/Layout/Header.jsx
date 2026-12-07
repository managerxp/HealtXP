import React from "react";
import {
  Box,
  Flex,
  Text,
  Avatar,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
  HStack,
  useToast,
  useBreakpointValue,
} from "@chakra-ui/react";
import { FaBell, FaSignOutAlt, FaUser, FaCog } from "react-icons/fa";
import { useAuth } from "../../../context/AuthContext";

const Header = () => {
  const { user, logout } = useAuth();
  const toast = useToast();
  const isMobile = useBreakpointValue({ base: true, lg: false });
  const headerLeft = useBreakpointValue({ base: "0", lg: "260px" });

  const handleLogout = () => {
    logout();
    toast({
      title: "Logged out",
      description: "Session ended successfully.",
      status: "info",
      duration: 3000,
      isClosable: true,
    });
  };

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeStr = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const displayName = user?.name ? `Dr. ${user.name.split(" ")[0]}` : "Admin";

  return (
    <Box
      bg="white"
      borderBottom="1px solid #e8ecf1"
      px={isMobile ? "16px" : "24px"}
      h="52px"
      position="fixed"
      top="0"
      left={headerLeft}
      right="0"
      zIndex={isMobile ? "25" : "5"}
    >
      <Flex h="100%" justify="space-between" align="center">
        {/* ── Left: Greeting + Date ── */}
        <Box minW="0" flex="1">
          <HStack spacing="8px" align="baseline">
            <Text
              fontSize={isMobile ? "13px" : "14px"}
              fontWeight="600"
              color="#2c3e50"
              noOfLines={1}
              ml={isMobile ? "40px" : "0"}
            >
              {isMobile ? displayName : `Welcome, ${displayName}`}
            </Text>
            {!isMobile && (
              <>
                <Text fontSize="11px" color="#b0b8c4" fontWeight="400">
                  —
                </Text>
                <Text fontSize="11px" color="#7f8c9b" fontWeight="400">
                  {dateStr}
                </Text>
                <Text fontSize="11px" color="#b0b8c4" fontWeight="400">
                  ·
                </Text>
                <Text fontSize="11px" color="#7f8c9b" fontWeight="400">
                  {timeStr}
                </Text>
              </>
            )}
          </HStack>
        </Box>

        {/* ── Right: Notifications + Profile ── */}
        <HStack spacing={isMobile ? "6px" : "12px"} flexShrink={0}>
          {/* Notification bell */}
          <Box
            as="button"
            w="34px"
            h="34px"
            borderRadius="8px"
            display="flex"
            alignItems="center"
            justifyContent="center"
            position="relative"
            bg="transparent"
            border="none"
            cursor="pointer"
            _hover={{ bg: "#f5f7fa" }}
            transition="background 0.1s"
          >
            <Text fontSize="15px" color="#5f6b7a" lineHeight="1">
              🔔
            </Text>
            <Box
              position="absolute"
              top="5px"
              right="5px"
              w="8px"
              h="8px"
              borderRadius="50%"
              bg="#e74c3c"
              border="2px solid white"
            />
          </Box>

          {/* Divider */}
          {!isMobile && (
            <Box w="1px" h="24px" bg="#e8ecf1" />
          )}

          {/* Profile menu */}
          <Menu>
            <MenuButton>
              <HStack
                spacing="10px"
                cursor="pointer"
                px="6px"
                py="4px"
                borderRadius="8px"
                _hover={{ bg: "#f5f7fa" }}
                transition="background 0.1s"
              >
                {!isMobile && (
                  <Box textAlign="right">
                    <Text
                      fontSize="12px"
                      fontWeight="500"
                      color="#2c3e50"
                      lineHeight="1.3"
                    >
                      {user?.name || "Admin"}
                    </Text>
                    <Text
                      fontSize="10px"
                      color="#7f8c9b"
                      lineHeight="1.3"
                    >
                      {user?.role || "Administrator"}
                    </Text>
                  </Box>
                )}
                <Avatar
                  size="sm"
                  name={user?.name || "Admin"}
                  bg="#1a73e8"
                  color="white"
                  fontSize="11px"
                  fontWeight="600"
                />
              </HStack>
            </MenuButton>
            <MenuList
              boxShadow="0 4px 16px rgba(0,0,0,0.08)"
              border="1px solid #e8ecf1"
              borderRadius="10px"
              py="4px"
              minW="180px"
            >
              <MenuItem
                icon={<FaUser size={12} color="#7f8c9b" />}
                _hover={{ bg: "#f5f7fa" }}
                _focus={{ bg: "#f5f7fa" }}
                isDisabled
              >
                <Box>
                  <Text fontSize="12px" fontWeight="500" color="#2c3e50">
                    Profile
                  </Text>
                  <Text fontSize="10px" color="#b0b8c4">
                    Coming soon
                  </Text>
                </Box>
              </MenuItem>
              <MenuItem
                icon={<FaCog size={12} color="#7f8c9b" />}
                _hover={{ bg: "#f5f7fa" }}
                _focus={{ bg: "#f5f7fa" }}
                isDisabled
              >
                <Box>
                  <Text fontSize="12px" fontWeight="500" color="#2c3e50">
                    Settings
                  </Text>
                  <Text fontSize="10px" color="#b0b8c4">
                    Coming soon
                  </Text>
                </Box>
              </MenuItem>
              <MenuDivider borderColor="#e8ecf1" />
              <MenuItem
                icon={<FaSignOutAlt size={12} color="#e74c3c" />}
                onClick={handleLogout}
                _hover={{ bg: "#fef5f5" }}
                _focus={{ bg: "#fef5f5" }}
              >
                <Text fontSize="12px" fontWeight="500" color="#e74c3c">
                  Sign out
                </Text>
              </MenuItem>
            </MenuList>
          </Menu>
        </HStack>
      </Flex>
    </Box>
  );
};

export default Header;