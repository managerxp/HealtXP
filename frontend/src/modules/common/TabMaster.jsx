import React, { useState, useEffect, useMemo } from "react";
import {
  Box,
  Button,
  Container,
  FormControl,
  FormLabel,
  Input,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  ModalFooter,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  useDisclosure,
  useToast,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  HStack,
  VStack,
  Heading,
  Text,
  Switch,
  Badge,
  Spinner,
  Center,
  Card,
  CardBody,
  CardHeader,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  InputGroup,
  InputLeftElement,
  IconButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
  Flex,
  Select,
  Stack,
  Tooltip,
  Icon,
  Grid,
  GridItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
} from "@chakra-ui/react";
import {
  EditIcon,
  DeleteIcon,
  AddIcon,
  SearchIcon,
  ChevronDownIcon,
  ViewIcon,
  CheckIcon,
  CloseIcon,
  RepeatIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HamburgerIcon,
} from "@chakra-ui/icons";
import { FiFilter, FiRefreshCw } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL;

const TabMaster = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const [tabs, setTabs] = useState([]);
  const [activeTabs, setActiveTabs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingTab, setEditingTab] = useState(null);
  const [formData, setFormData] = useState({
    tab_name: "",
    tab_code: "",
    tab_routes: "",
    section_id: "",
  });
  const [deleteId, setDeleteId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();
  const cancelRef = React.useRef();

  //state for sidebar section
  const [sideBarSections, setSideBarSections] = useState([]);

  // Fetch all tabs
  useEffect(() => {
    fetchAllTabs();
    fetchActiveTabs();
    fetchSidebarSections();
  }, []);

  //Sidebar Sections
  const fetchSidebarSections = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${API_BASE_URL}/tab-master/sidebar-sections`,
      );
      // console.log(response.data.data);
      setSideBarSections(response.data.data);
    } catch (error) {
      console.error(error);
      toast({
        title: "Failed to load sidebar sections",
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchAllTabs = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE_URL}/tab-master?hospital_id=${hospital_id}`,
      );
      const data = await response.json();
      if (data.success) {
        setTabs(data.data);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch tabs",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchActiveTabs = async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/tab-master/active?hospital_id=${hospital_id}`,
      );
      const data = await response.json();
      if (data.success) {
        setActiveTabs(data.data);
      }
    } catch (error) {
      console.error("Error fetching active tabs:", error);
    }
  };

  // Filter tabs based on search term
  const filteredTabs = useMemo(() => {
    if (!searchTerm) return tabs;
    const lowercasedSearch = searchTerm.toLowerCase();
    return tabs.filter(
      (tab) =>
        tab.tab_name.toLowerCase().includes(lowercasedSearch) ||
        tab.tab_code.toLowerCase().includes(lowercasedSearch) ||
        (tab.tab_routes &&
          tab.tab_routes.toLowerCase().includes(lowercasedSearch)),
    );
  }, [tabs, searchTerm]);

  const filteredActiveTabs = useMemo(() => {
    if (!searchTerm) return activeTabs;
    const lowercasedSearch = searchTerm.toLowerCase();
    return activeTabs.filter(
      (tab) =>
        tab.tab_name.toLowerCase().includes(lowercasedSearch) ||
        tab.tab_code.toLowerCase().includes(lowercasedSearch) ||
        (tab.tab_routes &&
          tab.tab_routes.toLowerCase().includes(lowercasedSearch)),
    );
  }, [activeTabs, searchTerm]);

  // Pagination logic
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentTabs = filteredTabs.slice(indexOfFirstItem, indexOfLastItem);
  const currentActiveTabs = filteredActiveTabs.slice(
    indexOfFirstItem,
    indexOfLastItem,
  );
  const totalPages = Math.ceil(filteredTabs.length / itemsPerPage);
  const totalActivePages = Math.ceil(filteredActiveTabs.length / itemsPerPage);

  const handleCreateTab = async () => {
    if (!formData.tab_name || !formData.tab_code) {
      toast({
        title: "Validation Error",
        description: "Tab name and code are required",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/tab-master?hospital_id=${hospital_id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        },
      );

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Success",
          description: "Tab created successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
        setFormData({ tab_name: "", tab_code: "", tab_routes: "" });
        fetchAllTabs();
        fetchActiveTabs();
        onClose();
      } else {
        toast({
          title: "Error",
          description: data.message,
          status: "error",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create tab",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    }
  };

  const handleToggleStatus = async (tabId, currentStatus) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/tab-master/${tabId}/status`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ is_active: !currentStatus }),
        },
      );

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Success",
          description: `Tab ${!currentStatus ? "activated" : "deactivated"} successfully`,
          status: "success",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
        fetchAllTabs();
        fetchActiveTabs();
      } else {
        toast({
          title: "Error",
          description: data.message,
          status: "error",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update tab status",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    }
  };

  const handleDeleteTab = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/tab-master/${deleteId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Success",
          description: "Tab deleted successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
        fetchAllTabs();
        fetchActiveTabs();
        onDeleteClose();
        setDeleteId(null);
      } else {
        toast({
          title: "Error",
          description: data.message,
          status: "error",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete tab",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    }
  };

  const TabsTable = ({ data, showActions = true }) => (
    <Box>
      {loading ? (
        <Center py={10}>
          <VStack spacing={4}>
            <Spinner size="xl" color="blue.500" thickness="4px" />
            <Text color="gray.500">Loading tabs...</Text>
          </VStack>
        </Center>
      ) : data.length === 0 ? (
        <Center py={10}>
          <VStack spacing={3}>
            <Box color="gray.300">
              <ViewIcon boxSize={12} />
            </Box>
            <Text color="gray.500" fontSize="lg">
              No tabs found
            </Text>
            {searchTerm && (
              <Text color="gray.400">Try adjusting your search terms</Text>
            )}
          </VStack>
        </Center>
      ) : (
        <>
          <Box
            overflowX="auto"
            borderRadius="lg"
            border="1px"
            borderColor="gray.200"
          >
            <Table variant="simple" size="md">
              <Thead bg="gray.50">
                <Tr>
                  <Th color="gray.600" fontWeight="semibold" py={4}>
                    ID
                  </Th>
                  <Th color="gray.600" fontWeight="semibold">
                    TAB NAME
                  </Th>
                  <Th color="gray.600" fontWeight="semibold">
                    TAB CODE
                  </Th>
                  <Th color="gray.600" fontWeight="semibold">
                    SECTION ID
                  </Th>
                  <Th color="gray.600" fontWeight="semibold">
                    ROUTES
                  </Th>
                  <Th color="gray.600" fontWeight="semibold">
                    STATUS
                  </Th>
                  {showActions && (
                    <Th
                      color="gray.600"
                      fontWeight="semibold"
                      textAlign="center"
                    >
                      ACTIONS
                    </Th>
                  )}
                </Tr>
              </Thead>
              <Tbody>
                {data.map((tab) => (
                  <Tr
                    key={tab.tab_id}
                    _hover={{ bg: "gray.50" }}
                    transition="background-color 0.2s"
                    borderBottom="1px"
                    borderColor="gray.100"
                  >
                    <Td fontWeight="medium" color="gray.700" py={4}>
                      <Badge colorScheme="gray" variant="subtle" px={2} py={1}>
                        #{tab.tab_id}
                      </Badge>
                    </Td>
                    <Td fontWeight="semibold" color="gray.800">
                      {tab.tab_name}
                    </Td>
                    <Td>
                      <Badge
                        colorScheme="blue"
                        variant="subtle"
                        px={3}
                        py={1}
                        borderRadius="md"
                      >
                        {tab.tab_code}
                      </Badge>
                    </Td>
                    <Td fontWeight="semibold" color="gray.800">
                      {tab.section_id}
                    </Td>
                    <Td maxW="200px">
                      <Tooltip
                        label={tab.tab_routes || "No routes defined"}
                        placement="top"
                      >
                        <Text
                          color="gray.600"
                          fontSize="sm"
                          noOfLines={1}
                          fontFamily="mono"
                        >
                          {tab.tab_routes || "—"}
                        </Text>
                      </Tooltip>
                    </Td>
                    <Td>
                      <HStack spacing={2}>
                        <Box
                          w="8px"
                          h="8px"
                          borderRadius="full"
                          bg={tab.is_active ? "green.500" : "red.500"}
                        />
                        <Badge
                          colorScheme={tab.is_active ? "green" : "red"}
                          variant="subtle"
                          px={3}
                          py={1}
                          borderRadius="md"
                          fontSize="xs"
                          fontWeight="semibold"
                        >
                          {tab.is_active ? "ACTIVE" : "INACTIVE"}
                        </Badge>
                      </HStack>
                    </Td>
                    {showActions && (
                      <Td>
                        <Flex justify="center">
                          <Menu>
                            <MenuButton
                              as={IconButton}
                              aria-label="Actions"
                              icon={<HamburgerIcon />}
                              variant="ghost"
                              size="sm"
                              color="gray.600"
                              _hover={{ bg: "gray.100" }}
                            />
                            <MenuList
                              minW="180px"
                              py={0}
                              borderColor="gray.200"
                              boxShadow="lg"
                            >
                              <MenuItem
                                icon={
                                  tab.is_active ? <CloseIcon /> : <CheckIcon />
                                }
                                onClick={() =>
                                  handleToggleStatus(tab.tab_id, tab.is_active)
                                }
                                _hover={{ bg: "gray.50" }}
                              >
                                {tab.is_active ? "Deactivate" : "Activate"}
                              </MenuItem>
                              <MenuDivider />
                              <MenuItem
                                icon={<DeleteIcon />}
                                color="red.500"
                                onClick={() => {
                                  setDeleteId(tab.tab_id);
                                  onDeleteOpen();
                                }}
                                _hover={{ bg: "red.50" }}
                              >
                                Delete
                              </MenuItem>
                            </MenuList>
                          </Menu>
                        </Flex>
                      </Td>
                    )}
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        </>
      )}
    </Box>
  );

  return (
    <Container maxW="100%" py={8} px={6}>
      {/* Header with Stats */}
      <VStack align="start" spacing={6} mb={8}>
        <VStack align="start" spacing={3}>
          <Heading as="h1" size="xl" color="gray.800" fontWeight="bold">
            Tab Master
          </Heading>
          <Text color="gray.600" fontSize="lg">
            Manage application tabs, routes, and navigation settings
          </Text>
        </VStack>

        <Grid
          templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }}
          gap={6}
          w="100%"
        >
          <GridItem>
            <Card bg="white" border="1px" borderColor="gray.200" boxShadow="sm">
              <CardBody>
                <Stat>
                  <StatLabel color="gray.600">Total Tabs</StatLabel>
                  <StatNumber color="gray.800">{tabs.length}</StatNumber>
                  <StatHelpText color="gray.500">
                    {activeTabs.length} active •{" "}
                    {tabs.length - activeTabs.length} inactive
                  </StatHelpText>
                </Stat>
              </CardBody>
            </Card>
          </GridItem>
          <GridItem>
            <Card bg="white" border="1px" borderColor="gray.200" boxShadow="sm">
              <CardBody>
                <Stat>
                  <StatLabel color="gray.600">Active Tabs</StatLabel>
                  <StatNumber color="green.600">{activeTabs.length}</StatNumber>
                  <StatHelpText color="gray.500">
                    Currently accessible in application
                  </StatHelpText>
                </Stat>
              </CardBody>
            </Card>
          </GridItem>
          <GridItem>
            <Card bg="white" border="1px" borderColor="gray.200" boxShadow="sm">
              <CardBody>
                <VStack align="start" spacing={3}>
                  <Text color="gray.600">Quick Actions</Text>
                  <Button
                    leftIcon={<AddIcon />}
                    colorScheme="blue"
                    size="md"
                    onClick={() => {
                      setFormData({
                        tab_name: "",
                        tab_code: "",
                        tab_routes: "",
                      });
                      setEditingTab(null);
                      onOpen();
                    }}
                    w="100%"
                  >
                    Create New Tab
                  </Button>
                </VStack>
              </CardBody>
            </Card>
          </GridItem>
        </Grid>
      </VStack>

      {/* Create/Edit Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay backdropFilter="blur(4px)" bg="blackAlpha.300" />
        <ModalContent bg="white" borderRadius="xl" boxShadow="2xl">
          <ModalHeader borderBottom="1px" borderColor="gray.200" py={6}>
            <Heading size="md" color="gray.800">
              {editingTab ? "Edit Tab" : "Create New Tab"}
            </Heading>
          </ModalHeader>
          <ModalCloseButton color="gray.500" top={6} right={6} />
          <ModalBody py={8}>
            <VStack spacing={6}>
              <FormControl isRequired>
                <FormLabel color="gray.700" fontWeight="600" mb={2}>
                  Tab Name
                </FormLabel>
                <Input
                  placeholder="e.g., Dashboard"
                  value={formData.tab_name}
                  onChange={(e) =>
                    setFormData({ ...formData, tab_name: e.target.value })
                  }
                  borderColor="gray.300"
                  _focus={{
                    borderColor: "blue.500",
                    boxShadow: "0 0 0 1px #3182CE",
                  }}
                  bg="white"
                  size="lg"
                  borderRadius="md"
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel color="gray.700" fontWeight="600" mb={2}>
                  Tab Code
                </FormLabel>
                <Input
                  placeholder="e.g., dashboard (used for internal reference)"
                  value={formData.tab_code}
                  onChange={(e) =>
                    setFormData({ ...formData, tab_code: e.target.value })
                  }
                  borderColor="gray.300"
                  _focus={{
                    borderColor: "blue.500",
                    boxShadow: "0 0 0 1px #3182CE",
                  }}
                  bg="white"
                  size="lg"
                  borderRadius="md"
                />
              </FormControl>

              <FormControl>
                <FormLabel color="gray.700" fontWeight="600" mb={2}>
                  Routes (Optional)
                </FormLabel>
                <Input
                  placeholder="e.g., /dashboard, /dashboard/overview (comma-separated)"
                  value={formData.tab_routes}
                  onChange={(e) =>
                    setFormData({ ...formData, tab_routes: e.target.value })
                  }
                  borderColor="gray.300"
                  _focus={{
                    borderColor: "blue.500",
                    boxShadow: "0 0 0 1px #3182CE",
                  }}
                  bg="white"
                  size="lg"
                  borderRadius="md"
                />
              </FormControl>

              {/* Sidebar Section  */}
              <FormControl isRequired>
                <FormLabel color="gray.700" fontWeight="600" mb={2}>
                  Sidebar Section
                </FormLabel>
                <Select
                  placeholder="Select Section"
                  value={formData.section_id}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      section_id: Number(e.target.value),
                    })
                  }
                >
                  {sideBarSections.map((section) => (
                    <option key={section.section_id} value={section.section_id}>
                      {section.section_name}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px" borderColor="gray.200" py={6}>
            <Button variant="outline" color="gray.600" onClick={onClose} mr={3}>
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              onClick={handleCreateTab}
              size="lg"
              px={8}
            >
              {editingTab ? "Update Tab" : "Create Tab"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay bg="blackAlpha.300" backdropFilter="blur(4px)">
          <AlertDialogContent bg="white" borderRadius="xl" boxShadow="2xl">
            <AlertDialogHeader
              fontSize="lg"
              fontWeight="bold"
              color="gray.800"
              py={6}
            >
              <HStack>
                <Box color="red.500">
                  <DeleteIcon />
                </Box>
                <Text>Delete Tab</Text>
              </HStack>
            </AlertDialogHeader>
            <AlertDialogBody color="gray.600" py={6}>
              <VStack align="start" spacing={4}>
                <Text>
                  Are you sure you want to delete this tab? This action cannot
                  be undone.
                </Text>
                <Text fontSize="sm" color="gray.500">
                  All associated routes and configurations will be removed.
                </Text>
              </VStack>
            </AlertDialogBody>
            <AlertDialogFooter py={6} gap={3}>
              <Button
                ref={cancelRef}
                variant="outline"
                color="gray.600"
                onClick={onDeleteClose}
              >
                Cancel
              </Button>
              <Button colorScheme="red" onClick={handleDeleteTab}>
                Delete Permanently
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>

      {/* Main Content */}
      <Card
        bg="white"
        border="1px"
        borderColor="gray.200"
        boxShadow="sm"
        mb={6}
      >
        <CardBody p={0}>
          {/* Search and Filters */}
          <Flex
            direction={{ base: "column", md: "row" }}
            justify="space-between"
            align={{ base: "stretch", md: "center" }}
            p={6}
            borderBottom="1px"
            borderColor="gray.200"
            gap={4}
          >
            <InputGroup maxW={{ md: "400px" }}>
              <InputLeftElement pointerEvents="none">
                <SearchIcon color="gray.400" />
              </InputLeftElement>
              <Input
                placeholder="Search tabs by name, code, or routes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                borderColor="gray.300"
                _focus={{ borderColor: "blue.500" }}
                bg="white"
              />
            </InputGroup>

            <HStack spacing={3}>
              <Button
                leftIcon={<FiRefreshCw />}
                variant="ghost"
                color="gray.600"
                onClick={fetchAllTabs}
                isLoading={loading}
              >
                Refresh
              </Button>
              <Select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                maxW="120px"
                borderColor="gray.300"
              >
                <option value={10}>10 per page</option>
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
              </Select>
            </HStack>
          </Flex>

          {/* Tabs Section */}
          <Tabs variant="enclosed" colorScheme="blue">
            <TabList px={6} pt={4}>
              <Tab
                color="gray.600"
                _selected={{
                  color: "blue.600",
                  borderColor: "blue.500",
                  borderBottomColor: "white",
                  fontWeight: "600",
                }}
                fontWeight="500"
                border="1px"
                borderColor="transparent"
                borderBottom="0"
                mr={2}
              >
                All Tabs ({filteredTabs.length})
              </Tab>
              <Tab
                color="gray.600"
                _selected={{
                  color: "blue.600",
                  borderColor: "blue.500",
                  borderBottomColor: "white",
                  fontWeight: "600",
                }}
                fontWeight="500"
                border="1px"
                borderColor="transparent"
                borderBottom="0"
              >
                Active Tabs ({filteredActiveTabs.length})
              </Tab>
            </TabList>

            <TabPanels>
              {/* All Tabs Panel */}
              <TabPanel px={6}>
                <TabsTable data={currentTabs} showActions={true} />

                {/* Pagination for All Tabs */}
                {filteredTabs.length > 0 && (
                  <Flex
                    justify="space-between"
                    align="center"
                    mt={6}
                    pt={6}
                    borderTop="1px"
                    borderColor="gray.200"
                  >
                    <Text color="gray.600" fontSize="sm">
                      Showing {indexOfFirstItem + 1} to{" "}
                      {Math.min(indexOfLastItem, filteredTabs.length)} of{" "}
                      {filteredTabs.length} tabs
                    </Text>
                    <HStack spacing={2}>
                      <IconButton
                        aria-label="Previous page"
                        icon={<ChevronLeftIcon />}
                        size="sm"
                        onClick={() =>
                          setCurrentPage((prev) => Math.max(prev - 1, 1))
                        }
                        isDisabled={currentPage === 1}
                        variant="outline"
                      />
                      {Array.from(
                        { length: Math.min(5, totalPages) },
                        (_, i) => {
                          let pageNum;
                          if (totalPages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= totalPages - 2) {
                            pageNum = totalPages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }

                          return (
                            <Button
                              key={pageNum}
                              size="sm"
                              variant={
                                currentPage === pageNum ? "solid" : "outline"
                              }
                              colorScheme={
                                currentPage === pageNum ? "blue" : "gray"
                              }
                              onClick={() => setCurrentPage(pageNum)}
                            >
                              {pageNum}
                            </Button>
                          );
                        },
                      )}
                      <IconButton
                        aria-label="Next page"
                        icon={<ChevronRightIcon />}
                        size="sm"
                        onClick={() =>
                          setCurrentPage((prev) =>
                            Math.min(prev + 1, totalPages),
                          )
                        }
                        isDisabled={currentPage === totalPages}
                        variant="outline"
                      />
                    </HStack>
                  </Flex>
                )}
              </TabPanel>

              {/* Active Tabs Panel */}
              <TabPanel px={6}>
                <TabsTable data={currentActiveTabs} showActions={false} />

                {/* Pagination for Active Tabs */}
                {filteredActiveTabs.length > 0 && (
                  <Flex
                    justify="space-between"
                    align="center"
                    mt={6}
                    pt={6}
                    borderTop="1px"
                    borderColor="gray.200"
                  >
                    <Text color="gray.600" fontSize="sm">
                      Showing {indexOfFirstItem + 1} to{" "}
                      {Math.min(indexOfLastItem, filteredActiveTabs.length)} of{" "}
                      {filteredActiveTabs.length} tabs
                    </Text>
                    <HStack spacing={2}>
                      <IconButton
                        aria-label="Previous page"
                        icon={<ChevronLeftIcon />}
                        size="sm"
                        onClick={() =>
                          setCurrentPage((prev) => Math.max(prev - 1, 1))
                        }
                        isDisabled={currentPage === 1}
                        variant="outline"
                      />
                      {Array.from(
                        { length: Math.min(5, totalActivePages) },
                        (_, i) => {
                          let pageNum;
                          if (totalActivePages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= totalActivePages - 2) {
                            pageNum = totalActivePages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }

                          return (
                            <Button
                              key={pageNum}
                              size="sm"
                              variant={
                                currentPage === pageNum ? "solid" : "outline"
                              }
                              colorScheme={
                                currentPage === pageNum ? "blue" : "gray"
                              }
                              onClick={() => setCurrentPage(pageNum)}
                            >
                              {pageNum}
                            </Button>
                          );
                        },
                      )}
                      <IconButton
                        aria-label="Next page"
                        icon={<ChevronRightIcon />}
                        size="sm"
                        onClick={() =>
                          setCurrentPage((prev) =>
                            Math.min(prev + 1, totalActivePages),
                          )
                        }
                        isDisabled={currentPage === totalActivePages}
                        variant="outline"
                      />
                    </HStack>
                  </Flex>
                )}
              </TabPanel>
            </TabPanels>
          </Tabs>
        </CardBody>
      </Card>
    </Container>
  );
};

export default TabMaster;
