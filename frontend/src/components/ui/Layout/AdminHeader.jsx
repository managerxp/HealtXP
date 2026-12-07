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
  Button,
  Badge,
  Icon,
  HStack,
  useBreakpointValue,
} from "@chakra-ui/react";
import { FaBell, FaUser, FaCog, FaSignOutAlt } from "react-icons/fa";
import { useAuth } from "../../../context/AuthContext";

const AdminHeader = ({ onLogout }) => {
  const { logout } = useAuth();
  const isMobile = useBreakpointValue({ base: true, lg: false });
  const headerLeft = useBreakpointValue({ base: "0", lg: "280px" });
  const headerPadding = useBreakpointValue({ base: "16px", lg: "24px" });
  const titleSize = useBreakpointValue({ base: "md", md: "lg", lg: "xl" });
  const showFullDate = useBreakpointValue({ base: false, md: true });

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
      return;
    }

    logout();
  };

  return (
    <Box
      bg="white"
      borderBottomWidth="1px"
      borderBottomColor="gray.200"
      px={headerPadding}
      py="16px"
      boxShadow="sm"
      position="fixed"
      top="0"
      left={headerLeft}
      right="0"
      zIndex={isMobile ? "25" : "5"}
    >
      <Flex justify="space-between" align="center" gap="8px">
        {/* Left side - Welcome message */}
        <Box flex="1" minW="0">
          <Text
            fontSize={titleSize}
            fontWeight="bold"
            color="gray.800"
            isTruncated={isMobile}
            ml={isMobile ? "48px" : "0"}
          >
            {isMobile
              ? "Welcome, Admin"
              : "Welcome back, Administrator"}
          </Text>
          {showFullDate && (
            <Text fontSize="sm" color="gray.600" ml={isMobile ? "48px" : "0"}>
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </Text>
          )}
        </Box>

        {/* Right side - Notifications and Profile */}
        <HStack spacing={isMobile ? "8px" : "16px"} flexShrink={0}>
          {/* Notifications */}
          <Button
            variant="ghost"
            size={isMobile ? "md" : "lg"}
            position="relative"
            _hover={{ bg: "gray.100" }}
            minW={isMobile ? "40px" : "auto"}
          >
            <Icon as={FaBell} boxSize={isMobile ? 4 : 5} color="gray.600" />
            <Badge
              position="absolute"
              top={isMobile ? "6px" : "8px"}
              right={isMobile ? "6px" : "8px"}
              bg="red.500"
              color="white"
              fontSize="xs"
              borderRadius="full"
              minW={isMobile ? "16px" : "18px"}
              h={isMobile ? "16px" : "18px"}
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              3
            </Badge>
          </Button>

          {/* Profile Menu */}
          <Menu>
            <MenuButton>
              <Flex align="center" gap={isMobile ? "8px" : "12px"} cursor="pointer">
                {!isMobile && (
                  <Box textAlign="right">
                    <Text fontSize="sm" fontWeight="medium" color="gray.700">
                      Super Admin User
                    </Text>
                    <Text fontSize="xs" color="gray.500">
                      Super Administrator
                    </Text>
                  </Box>
                )}
                <Avatar
                  size={isMobile ? "sm" : "md"}
                  name="Admin User"
                  bg="blue.500"
                  color="white"
                  border="2px solid"
                  borderColor="blue.200"
                />
              </Flex>
            </MenuButton>
            <MenuList boxShadow="lg" border="1px solid" borderColor="gray.200">
              <MenuItem icon={<FaUser />}>
                <Box>
                  <Text fontWeight="medium">Profile Settings</Text>
                </Box>
              </MenuItem>
              <MenuItem icon={<FaCog />}>
                <Box>
                  <Text fontWeight="medium">System Settings</Text>
                </Box>
              </MenuItem>
              <MenuDivider />
              <MenuItem
                icon={<FaSignOutAlt />}
                onClick={handleLogout}
                color="red.600"
                _hover={{ bg: "red.50" }}
              >
                <Text fontWeight="medium">Sign Out</Text>
              </MenuItem>
            </MenuList>
          </Menu>
        </HStack>
      </Flex>
    </Box>
  );
};

export default AdminHeader;