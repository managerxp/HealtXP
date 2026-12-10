import React from "react";
import { Link } from "react-router-dom";
import {
  Box,
  VStack,
  Text,
  Icon,
  Image,
  Flex,
  Heading,
  IconButton,
  useBreakpointValue,
  Drawer,
  DrawerBody,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
} from "@chakra-ui/react";
import {
  FaTachometerAlt,
  FaBars,
  FaSignOutAlt,
  FaPrint,
} from "react-icons/fa";
import { BsCurrencyExchange } from "react-icons/bs";
import { FaInfoCircle } from "react-icons/fa";
import Logo from "../../../assets/white_logo.png";
import { useAuth } from "../../../context/AuthContext";

// Admin Sidebar Tab Component
const AdminSidebarTab = ({ icon, label, isActive, onClick, path }) => (
  <Link
    to={path}
    onClick={onClick}
    style={{ textDecoration: "none", width: "100%" }}
  >
    <Flex
      align="center"
      p="12px 16px"
      mx="12px"
      my="4px"
      borderRadius="12px"
      role="group"
      cursor="pointer"
      bg={isActive ? "blue.500" : "transparent"}
      color={isActive ? "white" : "gray.700"}
      _hover={{
        bg: isActive ? "blue.600" : "blue.50",
        color: isActive ? "white" : "blue.600",
      }}
      transition="all 0.2s ease"
    >
      <Icon as={icon} mr="12px" fontSize="20px" />
      <Text fontWeight={isActive ? "semibold" : "medium"} fontSize="15px">
        {label}
      </Text>
      {isActive && (
        <Box
          ml="auto"
          w="4px"
          h="20px"
          bg="white"
          borderRadius="full"
        />
      )}
    </Flex>
  </Link>
);

// Main Admin Sidebar Content
const AdminSidebarContent = ({ activeTab, onTabChange, onLogout }) => {
  const adminTabs = [
    {
      tab_code: "dashboard",
      path: "/admin-dashboard",
      label: "Dashboard",
      icon: FaTachometerAlt,
    },
    {
      path: "/country-currency",
      label: "Country & Currency",
      icon: BsCurrencyExchange,
    },
    {
      path: "/hospital-info",
      label: "Hospital Info",
      icon: FaInfoCircle,
    },
    {
      path: "/admin-plans",
      label: "Plans",
      icon: FaPrint,
    },
    {
      path: "/customization/print-templates",
      label: "Print Customization",
      icon: FaPrint,
    },
  ];

  const handleTabClick = (path) => {
    onTabChange(path);
  };

  return (
    <>
      {/* Header with Logo */}
      <Box p="24px" bg="blue.600" color="white">
        <Flex align="center" gap="12px" mb="8px">
          <Image
            src={Logo}
            alt="VGHIMS Logo"
            boxSize="48px"
            objectFit="contain"
            filter="brightness(0) invert(1)"
          />
          <Heading size="lg" fontWeight="bold" letterSpacing="tight">
            VGHIMS
          </Heading>
        </Flex>
        <Text fontSize="13px" opacity={0.9} ml="4px">
          Admin Portal
        </Text>
      </Box>

      {/* Navigation Tabs */}
      <VStack spacing="4px" align="stretch" p="16px" flex="1">
        <Text
          fontSize="11px"
          fontWeight="bold"
          color="gray.500"
          textTransform="uppercase"
          letterSpacing="wider"
          mb="8px"
          px="12px"
        >
          Main Menu
        </Text>

        {adminTabs.map((tab) => (
          <AdminSidebarTab
            key={tab.tab_code}
            icon={tab.icon}
            label={tab.label}
            isActive={activeTab === tab.path}
            onClick={() => handleTabClick(tab.path)}
            path={tab.path}
          />
        ))}
      </VStack>

      {/* Logout Button at Bottom */}
      <Box p="16px" borderTop="1px solid" borderColor="gray.200" mt="auto">
        <Flex
          align="center"
          p="12px 16px"
          mx="0"
          borderRadius="12px"
          cursor="pointer"
          color="red.500"
          _hover={{
            bg: "red.50",
          }}
          transition="all 0.2s ease"
          onClick={onLogout}
        >
          <Icon as={FaSignOutAlt} mr="12px" fontSize="18px" />
          <Text fontWeight="medium" fontSize="14px">
            Logout
          </Text>
        </Flex>
      </Box>
    </>
  );
};

// Main Admin Sidebar Component (with responsive drawer)
const AdminSidebar = ({ isOpen, onToggle, activeTab, onTabChange, onLogout }) => {
  const { logout } = useAuth();
  const isMobile = useBreakpointValue({ base: true, lg: false });

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      logout();
    }

    if (isMobile && isOpen) {
      onToggle();
    }
  };

  // Handle tab click (close drawer on mobile)
  const handleTabClick = (path) => {
    onTabChange(path);
    if (isMobile && isOpen) {
      onToggle();
    }
  };

  // Mobile view - use Drawer
  if (isMobile) {
    return (
      <Drawer isOpen={isOpen} placement="left" onClose={onToggle} size="xs">
        <DrawerOverlay backdropFilter="blur(4px)" />
        <DrawerContent maxW="280px" height="100vh" overflowY="auto">
          <DrawerCloseButton color="white" zIndex={10} />
          <AdminSidebarContent
            activeTab={activeTab}
            onTabChange={handleTabClick}
            onLogout={handleLogout}
          />
        </DrawerContent>
      </Drawer>
    );
  }

  // Desktop view - fixed sidebar
  return (
    <Box
      w="280px"
      bg="white"
      borderRightWidth="1px"
      borderRightColor="gray.200"
      boxShadow="lg"
      position="fixed"
      top="0"
      left="0"
      height="100vh"
      overflowY="auto"
      zIndex="10"
      display="flex"
      flexDirection="column"
    >
      <AdminSidebarContent
        activeTab={activeTab}
        onTabChange={handleTabClick}
        onLogout={handleLogout}
      />
    </Box>
  );
};

// Hamburger Menu Button Component
export const AdminHamburgerButton = ({ onClick, isOpen }) => {
  const isMobile = useBreakpointValue({ base: true, lg: false });

  if (!isMobile) return null;

  return (
    <IconButton
      icon={<FaBars />}
      aria-label={isOpen ? "Close menu" : "Open menu"}
      onClick={onClick}
      position="fixed"
      top="16px"
      left="16px"
      zIndex="30"
      colorScheme="blue"
      size="lg"
      bg={isOpen ? "white" : "blue.500"}
      color={isOpen ? "blue.500" : "white"}
      _hover={{
        bg: isOpen ? "gray.100" : "blue.600",
      }}
      boxShadow="md"
    />
  );
};

export default AdminSidebar;