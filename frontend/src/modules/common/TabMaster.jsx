import React, { useState, useEffect, useMemo, useCallback } from "react";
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
  Badge,
  Spinner,
  Center,
  Card,
  CardBody,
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
  Tooltip,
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
  ViewIcon,
  CheckIcon,
  CloseIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HamburgerIcon,
} from "@chakra-ui/icons";
import { FiRefreshCw, FiFolderPlus } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL;

const emptyTabForm = {
  tab_name: "",
  tab_code: "",
  tab_routes: "",
  section_id: "",
};

const emptyCategoryForm = {
  section_name: "",
  section_code: "",
  display_order: "",
};

const TabMaster = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const [tabs, setTabs] = useState([]);
  const [activeTabs, setActiveTabs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingTab, setEditingTab] = useState(null);
  const [formData, setFormData] = useState(emptyTabForm);
  const [deleteId, setDeleteId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Category Master (sidebar_sections)
  const [sideBarSections, setSideBarSections] = useState([]);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState(emptyCategoryForm);
  const [deleteCategoryId, setDeleteCategoryId] = useState(null);

  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();
  const {
    isOpen: isCatOpen,
    onOpen: onCatOpen,
    onClose: onCatClose,
  } = useDisclosure();
  const {
    isOpen: isCatDeleteOpen,
    onOpen: onCatDeleteOpen,
    onClose: onCatDeleteClose,
  } = useDisclosure();

  const cancelRef = React.useRef();
  const cancelCatRef = React.useRef();

  const fetchSidebarSections = useCallback(async () => {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/tab-master/sidebar-sections`
      );
      if (response.data?.success) {
        setSideBarSections(response.data.data || []);
      }
    } catch (error) {
      console.error(error);
      toast({
        title: "Failed to load tab categories",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  }, [toast]);

  const fetchAllTabs = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE_URL}/tab-master?hospital_id=${hospital_id}`
      );
      const data = await response.json();
      if (data.success) {
        setTabs(data.data || []);
      }
    } catch {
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
  }, [hospital_id, toast]);

  const fetchActiveTabs = useCallback(async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/tab-master/active?hospital_id=${hospital_id}`
      );
      const data = await response.json();
      if (data.success) {
        setActiveTabs(data.data || []);
      }
    } catch (error) {
      console.error("Error fetching active tabs:", error);
    }
  }, [hospital_id]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchAllTabs(), fetchActiveTabs(), fetchSidebarSections()]);
  }, [fetchAllTabs, fetchActiveTabs, fetchSidebarSections]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const filterList = useCallback(
    (list) => {
      const q = searchTerm.toLowerCase().trim();
      return list.filter((tab) => {
        if (categoryFilter && String(tab.section_id) !== String(categoryFilter)) {
          return false;
        }
        if (!q) return true;
        return (
          (tab.tab_name || "").toLowerCase().includes(q) ||
          (tab.tab_code || "").toLowerCase().includes(q) ||
          (tab.section_name || "").toLowerCase().includes(q) ||
          (tab.tab_routes && tab.tab_routes.toLowerCase().includes(q))
        );
      });
    },
    [searchTerm, categoryFilter]
  );

  const filteredTabs = useMemo(() => filterList(tabs), [tabs, filterList]);
  const filteredActiveTabs = useMemo(
    () => filterList(activeTabs),
    [activeTabs, filterList]
  );

  // Pagination logic
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentTabs = filteredTabs.slice(indexOfFirstItem, indexOfLastItem);
  const currentActiveTabs = filteredActiveTabs.slice(
    indexOfFirstItem,
    indexOfLastItem
  );
  const totalPages = Math.max(1, Math.ceil(filteredTabs.length / itemsPerPage));
  const totalActivePages = Math.max(
    1,
    Math.ceil(filteredActiveTabs.length / itemsPerPage)
  );

  const handleOpenCreateTab = () => {
    setEditingTab(null);
    setFormData(emptyTabForm);
    onOpen();
  };

  const handleOpenEditTab = (tab) => {
    setEditingTab(tab);
    setFormData({
      tab_name: tab.tab_name || "",
      tab_code: tab.tab_code || "",
      tab_routes: tab.tab_routes || "",
      section_id: tab.section_id || "",
    });
    onOpen();
  };

  const handleSaveTab = async () => {
    if (!formData.tab_name?.trim() || !formData.tab_code?.trim()) {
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
      setSaving(true);
      const url = editingTab
        ? `${API_BASE_URL}/tab-master/${editingTab.tab_id}`
        : `${API_BASE_URL}/tab-master?hospital_id=${hospital_id}`;
      const method = editingTab ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          section_id: formData.section_id ? Number(formData.section_id) : null,
        }),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Success",
          description: editingTab
            ? "Tab updated successfully"
            : "Tab created successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
        setFormData(emptyTabForm);
        setEditingTab(null);
        await refreshAll();
        onClose();
      } else {
        toast({
          title: "Error",
          description: data.message || "Failed to save tab",
          status: "error",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
      }
    } catch {
      toast({
        title: "Error",
        description: "Failed to save tab",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      setSaving(false);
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
        }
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
        await refreshAll();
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
    } catch {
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
        await refreshAll();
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
    } catch {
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

  // Category Master Handlers
  const handleOpenCreateCategory = () => {
    setEditingCategory(null);
    setCategoryForm(emptyCategoryForm);
    onCatOpen();
  };

  const handleOpenEditCategory = (cat) => {
    setEditingCategory(cat);
    setCategoryForm({
      section_name: cat.section_name || "",
      section_code: cat.section_code || "",
      display_order: cat.display_order != null ? String(cat.display_order) : "",
    });
    onCatOpen();
  };

  const handleSaveCategory = async () => {
    if (!categoryForm.section_name?.trim() || !categoryForm.section_code?.trim()) {
      toast({
        title: "Validation Error",
        description: "Category name and code are required",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        section_name: categoryForm.section_name.trim(),
        section_code: categoryForm.section_code.trim().toUpperCase(),
        display_order: categoryForm.display_order
          ? Number(categoryForm.display_order)
          : undefined,
      };
      const res = editingCategory
        ? await axios.put(
            `${API_BASE_URL}/tab-master/sidebar-sections/${editingCategory.section_id}`,
            payload
          )
        : await axios.post(
            `${API_BASE_URL}/tab-master/sidebar-sections`,
            payload
          );

      if (res.data?.success) {
        toast({
          title: "Success",
          description: editingCategory
            ? "Category updated successfully"
            : "Category created successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        onCatClose();
        setEditingCategory(null);
        setCategoryForm(emptyCategoryForm);
        await refreshAll();
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to save category",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteCategoryId) return;
    try {
      const res = await axios.delete(
        `${API_BASE_URL}/tab-master/sidebar-sections/${deleteCategoryId}`
      );
      if (res.data?.success) {
        toast({
          title: "Category Deleted",
          description: "Tab category deleted successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        onCatDeleteClose();
        setDeleteCategoryId(null);
        await refreshAll();
      }
    } catch (error) {
      toast({
        title: "Cannot Delete Category",
        description:
          error.response?.data?.message || "Failed to delete category",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    }
  };

  const TabsTable = ({ data, showActions = true }) => (
    <Box>
      {loading ? (
        <Center py={10}>
          <VStack spacing={4}>
            <Spinner size="xl" color="#111111" thickness="4px" />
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
            {(searchTerm || categoryFilter) && (
              <Text color="gray.400">
                Try adjusting your search or category filter
              </Text>
            )}
          </VStack>
        </Center>
      ) : (
        <Box
          overflowX="auto"
          borderRadius="16px"
          border="1px solid #EFEFEF"
        >
          <Table variant="simple" size="md">
            <Thead bg="#FAFAFC">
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
                  CATEGORY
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
                  _hover={{ bg: "#FAFAFC" }}
                  transition="background-color 0.2s"
                  borderBottom="1px solid #F2F2F5"
                >
                  <Td fontWeight="medium" color="gray.700" py={3.5}>
                    <Badge colorScheme="gray" variant="subtle" px={2} py={1}>
                      #{tab.tab_id}
                    </Badge>
                  </Td>
                  <Td fontWeight="semibold" color="#161616">
                    {tab.tab_name}
                  </Td>
                  <Td>
                    <Badge
                      colorScheme="purple"
                      variant="subtle"
                      px={3}
                      py={1}
                      borderRadius="full"
                    >
                      {tab.tab_code}
                    </Badge>
                  </Td>
                  <Td>
                    <VStack align="start" spacing={0}>
                      <Text fontSize="sm" fontWeight="600" color="#161616">
                        {tab.section_name || `Section #${tab.section_id || "-"}`}
                      </Text>
                      {tab.section_code && (
                        <Text fontSize="11px" color="#969696">
                          {tab.section_code}
                        </Text>
                      )}
                    </VStack>
                  </Td>
                  <Td maxW="220px">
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
                        borderRadius="full"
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
                              icon={<EditIcon />}
                              onClick={() => handleOpenEditTab(tab)}
                              _hover={{ bg: "gray.50" }}
                            >
                              Edit Tab
                            </MenuItem>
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
      )}
    </Box>
  );

  return (
    <Container maxW="100%" py={6} px={6}>
      {/* Header with Stats */}
      <VStack align="start" spacing={5} mb={6}>
        <Flex w="100%" justify="space-between" align="center" wrap="wrap" gap={4}>
          <Box>
            <Heading as="h1" size="lg" color="#161616" fontWeight="bold">
              Tab Master &amp; Category Master
            </Heading>
            <Text color="#969696" fontSize="sm" mt={1}>
              Manage navigation tabs, sidebar categories, and routes across RBAC
            </Text>
          </Box>
          <HStack spacing={3}>
            <Button
              leftIcon={<FiFolderPlus />}
              variant="outline"
              borderColor="#E5E5E5"
              bg="white"
              borderRadius="999px"
              size="sm"
              h="38px"
              px={4}
              onClick={handleOpenCreateCategory}
            >
              Add Category
            </Button>
            <Button
              leftIcon={<AddIcon />}
              bg="#111111"
              color="white"
              _hover={{ bg: "#262629" }}
              borderRadius="999px"
              size="sm"
              h="38px"
              px={5}
              onClick={handleOpenCreateTab}
            >
              Create New Tab
            </Button>
          </HStack>
        </Flex>

        <Grid
          templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }}
          gap={4}
          w="100%"
        >
          <GridItem>
            <Card bg="white" border="1px solid #EFEFEF" borderRadius="20px" boxShadow="none">
              <CardBody>
                <Stat>
                  <StatLabel color="#969696">Total Tabs</StatLabel>
                  <StatNumber color="#161616">{tabs.length}</StatNumber>
                  <StatHelpText color="#969696" mb={0}>
                    {activeTabs.length} active •{" "}
                    {tabs.length - activeTabs.length} inactive
                  </StatHelpText>
                </Stat>
              </CardBody>
            </Card>
          </GridItem>
          <GridItem>
            <Card bg="#EAF9E7" border="1px solid #D3F2CD" borderRadius="20px" boxShadow="none">
              <CardBody>
                <Stat>
                  <StatLabel color="#166534">Active Tabs</StatLabel>
                  <StatNumber color="#166534">{activeTabs.length}</StatNumber>
                  <StatHelpText color="#166534" mb={0}>
                    Available for employee &amp; role RBAC
                  </StatHelpText>
                </Stat>
              </CardBody>
            </Card>
          </GridItem>
          <GridItem>
            <Card bg="#F0EEFE" border="1px solid #E1DDFA" borderRadius="20px" boxShadow="none">
              <CardBody>
                <Stat>
                  <StatLabel color="#4A3FD1">Tab Categories</StatLabel>
                  <StatNumber color="#4A3FD1">{sideBarSections.length}</StatNumber>
                  <StatHelpText color="#4A3FD1" mb={0}>
                    Sidebar sections organizing all modules
                  </StatHelpText>
                </Stat>
              </CardBody>
            </Card>
          </GridItem>
        </Grid>
      </VStack>

      {/* Create/Edit Tab Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" bg="blackAlpha.400" />
        <ModalContent bg="white" borderRadius="20px" boxShadow="2xl">
          <ModalHeader borderBottom="1px solid #EFEFEF" py={5}>
            <Heading size="md" color="#161616">
              {editingTab ? "Edit Tab" : "Create New Tab"}
            </Heading>
          </ModalHeader>
          <ModalCloseButton color="gray.500" top={5} right={5} />
          <ModalBody py={6}>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel color="gray.700" fontWeight="600" mb={1}>
                  Tab Name
                </FormLabel>
                <Input
                  placeholder="e.g., Dashboard"
                  value={formData.tab_name}
                  onChange={(e) =>
                    setFormData({ ...formData, tab_name: e.target.value })
                  }
                  borderColor="#E5E5E5"
                  borderRadius="12px"
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel color="gray.700" fontWeight="600" mb={1}>
                  Tab Code
                </FormLabel>
                <Input
                  placeholder="e.g., 8.1 or dashboard"
                  value={formData.tab_code}
                  onChange={(e) =>
                    setFormData({ ...formData, tab_code: e.target.value })
                  }
                  borderColor="#E5E5E5"
                  borderRadius="12px"
                />
              </FormControl>

              <FormControl>
                <FormLabel color="gray.700" fontWeight="600" mb={1}>
                  Routes (Optional)
                </FormLabel>
                <Input
                  placeholder="e.g., /dashboard"
                  value={formData.tab_routes}
                  onChange={(e) =>
                    setFormData({ ...formData, tab_routes: e.target.value })
                  }
                  borderColor="#E5E5E5"
                  borderRadius="12px"
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel color="gray.700" fontWeight="600" mb={1}>
                  Tab Category (Sidebar Section)
                </FormLabel>
                <Select
                  placeholder="Select Category"
                  value={formData.section_id}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      section_id: e.target.value ? Number(e.target.value) : "",
                    })
                  }
                  borderColor="#E5E5E5"
                  borderRadius="12px"
                >
                  {sideBarSections.map((section) => (
                    <option key={section.section_id} value={section.section_id}>
                      {section.section_name} ({section.section_code})
                    </option>
                  ))}
                </Select>
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px solid #EFEFEF" py={4} gap={3}>
            <Button variant="outline" borderRadius="999px" onClick={onClose}>
              Cancel
            </Button>
            <Button
              bg="#111111"
              color="white"
              _hover={{ bg: "#262629" }}
              borderRadius="999px"
              onClick={handleSaveTab}
              isLoading={saving}
              px={6}
            >
              {editingTab ? "Update Tab" : "Create Tab"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Create/Edit Category Modal */}
      <Modal isOpen={isCatOpen} onClose={onCatClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" bg="blackAlpha.400" />
        <ModalContent bg="white" borderRadius="20px" boxShadow="2xl">
          <ModalHeader borderBottom="1px solid #EFEFEF" py={5}>
            <Heading size="md" color="#161616">
              {editingCategory ? "Edit Tab Category" : "Add Tab Category"}
            </Heading>
          </ModalHeader>
          <ModalCloseButton color="gray.500" top={5} right={5} />
          <ModalBody py={6}>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel fontWeight="600" mb={1}>
                  Category Name
                </FormLabel>
                <Input
                  placeholder="e.g., OPD Management"
                  value={categoryForm.section_name}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      section_name: e.target.value,
                    })
                  }
                  borderRadius="12px"
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontWeight="600" mb={1}>
                  Category Code
                </FormLabel>
                <Input
                  placeholder="e.g., OPD"
                  value={categoryForm.section_code}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      section_code: e.target.value.toUpperCase(),
                    })
                  }
                  borderRadius="12px"
                />
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="600" mb={1}>
                  Display Order
                </FormLabel>
                <Input
                  type="number"
                  placeholder="Auto"
                  value={categoryForm.display_order}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      display_order: e.target.value,
                    })
                  }
                  borderRadius="12px"
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter borderTop="1px solid #EFEFEF" py={4} gap={3}>
            <Button variant="outline" borderRadius="999px" onClick={onCatClose}>
              Cancel
            </Button>
            <Button
              bg="#111111"
              color="white"
              _hover={{ bg: "#262629" }}
              borderRadius="999px"
              onClick={handleSaveCategory}
              isLoading={saving}
              px={6}
            >
              {editingCategory ? "Update Category" : "Create Category"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Tab Confirmation Dialog */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay bg="blackAlpha.400" backdropFilter="blur(4px)">
          <AlertDialogContent bg="white" borderRadius="20px" boxShadow="2xl">
            <AlertDialogHeader fontSize="lg" fontWeight="bold" color="gray.800" py={5}>
              <HStack>
                <Box color="red.500">
                  <DeleteIcon />
                </Box>
                <Text>Delete Tab</Text>
              </HStack>
            </AlertDialogHeader>
            <AlertDialogBody color="gray.600" py={3}>
              Are you sure you want to delete this tab? This action cannot be undone.
            </AlertDialogBody>
            <AlertDialogFooter py={5} gap={3}>
              <Button ref={cancelRef} variant="outline" borderRadius="999px" onClick={onDeleteClose}>
                Cancel
              </Button>
              <Button colorScheme="red" borderRadius="999px" onClick={handleDeleteTab}>
                Delete Permanently
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>

      {/* Delete Category Confirmation Dialog */}
      <AlertDialog
        isOpen={isCatDeleteOpen}
        leastDestructiveRef={cancelCatRef}
        onClose={onCatDeleteClose}
      >
        <AlertDialogOverlay bg="blackAlpha.400" backdropFilter="blur(4px)">
          <AlertDialogContent bg="white" borderRadius="20px" boxShadow="2xl">
            <AlertDialogHeader fontSize="lg" fontWeight="bold" color="gray.800" py={5}>
              Delete Tab Category
            </AlertDialogHeader>
            <AlertDialogBody color="gray.600" py={3}>
              Are you sure you want to delete this category? Categories with existing tabs cannot be deleted.
            </AlertDialogBody>
            <AlertDialogFooter py={5} gap={3}>
              <Button ref={cancelCatRef} variant="outline" borderRadius="999px" onClick={onCatDeleteClose}>
                Cancel
              </Button>
              <Button colorScheme="red" borderRadius="999px" onClick={handleDeleteCategory}>
                Delete Category
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>

      {/* Main Content */}
      <Card
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="24px"
        boxShadow="none"
        mb={6}
      >
        <CardBody p={0}>
          {/* Search and Filters */}
          <Flex
            direction={{ base: "column", md: "row" }}
            justify="space-between"
            align={{ base: "stretch", md: "center" }}
            p={5}
            borderBottom="1px solid #EFEFEF"
            gap={3}
          >
            <HStack spacing={3} flex="1" wrap="wrap">
              <InputGroup maxW={{ base: "100%", md: "340px" }}>
                <InputLeftElement pointerEvents="none">
                  <SearchIcon color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search tabs by name, code, category, or route..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  borderColor="#E5E5E5"
                  borderRadius="999px"
                  bg="white"
                />
              </InputGroup>

              <Select
                placeholder="All Categories"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
                maxW={{ base: "100%", md: "230px" }}
                borderColor="#E5E5E5"
                borderRadius="999px"
              >
                {sideBarSections.map((sec) => (
                  <option key={sec.section_id} value={sec.section_id}>
                    {sec.section_name}
                  </option>
                ))}
              </Select>
            </HStack>

            <HStack spacing={3}>
              <Button
                leftIcon={<FiRefreshCw />}
                variant="outline"
                borderColor="#E5E5E5"
                borderRadius="999px"
                size="sm"
                onClick={refreshAll}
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
                maxW="140px"
                size="sm"
                borderRadius="999px"
                borderColor="#E5E5E5"
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
                <option value={200}>All ({tabs.length})</option>
              </Select>
            </HStack>
          </Flex>

          {/* Tabs + Category Master Section */}
          <Tabs variant="enclosed" colorScheme="purple">
            <TabList px={6} pt={4}>
              <Tab fontWeight="600" _selected={{ color: "#111111", borderBottomColor: "white" }}>
                All Tabs ({filteredTabs.length})
              </Tab>
              <Tab fontWeight="600" _selected={{ color: "#111111", borderBottomColor: "white" }}>
                Active Tabs ({filteredActiveTabs.length})
              </Tab>
              <Tab fontWeight="600" _selected={{ color: "#4A3FD1", borderBottomColor: "white" }}>
                Tab Category Master ({sideBarSections.length})
              </Tab>
            </TabList>

            <TabPanels>
              {/* All Tabs Panel */}
              <TabPanel px={6}>
                <TabsTable data={currentTabs} showActions={true} />

                {filteredTabs.length > 0 && (
                  <Flex
                    justify="space-between"
                    align="center"
                    mt={6}
                    pt={5}
                    borderTop="1px solid #EFEFEF"
                    wrap="wrap"
                    gap={3}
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
                        borderRadius="999px"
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
                              borderRadius="999px"
                              variant={
                                currentPage === pageNum ? "solid" : "outline"
                              }
                              bg={currentPage === pageNum ? "#111111" : "white"}
                              color={currentPage === pageNum ? "white" : "#161616"}
                              onClick={() => setCurrentPage(pageNum)}
                            >
                              {pageNum}
                            </Button>
                          );
                        }
                      )}
                      <IconButton
                        aria-label="Next page"
                        icon={<ChevronRightIcon />}
                        size="sm"
                        borderRadius="999px"
                        onClick={() =>
                          setCurrentPage((prev) =>
                            Math.min(prev + 1, totalPages)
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

                {filteredActiveTabs.length > 0 && (
                  <Flex
                    justify="space-between"
                    align="center"
                    mt={6}
                    pt={5}
                    borderTop="1px solid #EFEFEF"
                    wrap="wrap"
                    gap={3}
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
                        borderRadius="999px"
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
                              borderRadius="999px"
                              variant={
                                currentPage === pageNum ? "solid" : "outline"
                              }
                              bg={currentPage === pageNum ? "#111111" : "white"}
                              color={currentPage === pageNum ? "white" : "#161616"}
                              onClick={() => setCurrentPage(pageNum)}
                            >
                              {pageNum}
                            </Button>
                          );
                        }
                      )}
                      <IconButton
                        aria-label="Next page"
                        icon={<ChevronRightIcon />}
                        size="sm"
                        borderRadius="999px"
                        onClick={() =>
                          setCurrentPage((prev) =>
                            Math.min(prev + 1, totalActivePages)
                          )
                        }
                        isDisabled={currentPage === totalActivePages}
                        variant="outline"
                      />
                    </HStack>
                  </Flex>
                )}
              </TabPanel>

              {/* Category Master Panel */}
              <TabPanel px={6}>
                <Flex justify="space-between" align="center" mb={4}>
                  <Text fontSize="sm" color="#969696">
                    Categories organize tabs inside the sidebar and RBAC permission accordions.
                  </Text>
                  <Button
                    size="sm"
                    leftIcon={<FiFolderPlus />}
                    bg="#111111"
                    color="white"
                    borderRadius="999px"
                    _hover={{ bg: "#262629" }}
                    onClick={handleOpenCreateCategory}
                  >
                    New Category
                  </Button>
                </Flex>

                <Box overflowX="auto" borderRadius="16px" border="1px solid #EFEFEF">
                  <Table variant="simple" size="md">
                    <Thead bg="#FAFAFC">
                      <Tr>
                        <Th>ORDER</Th>
                        <Th>CATEGORY NAME</Th>
                        <Th>CODE</Th>
                        <Th>ASSIGNED TABS</Th>
                        <Th textAlign="center">ACTIONS</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {sideBarSections.map((sec) => (
                        <Tr key={sec.section_id} _hover={{ bg: "#FAFAFC" }}>
                          <Td fontWeight="600" color="#969696">
                            #{sec.display_order}
                          </Td>
                          <Td fontWeight="600" color="#161616">
                            {sec.section_name}
                          </Td>
                          <Td>
                            <Badge colorScheme="purple" borderRadius="full" px={3} py={1}>
                              {sec.section_code}
                            </Badge>
                          </Td>
                          <Td>
                            <Badge colorScheme="green" borderRadius="full" px={3} py={1}>
                              {sec.tab_count ?? 0} tabs
                            </Badge>
                          </Td>
                          <Td textAlign="center">
                            <HStack justify="center" spacing={2}>
                              <IconButton
                                aria-label="Edit category"
                                icon={<EditIcon />}
                                size="sm"
                                variant="ghost"
                                onClick={() => handleOpenEditCategory(sec)}
                              />
                              <IconButton
                                aria-label="Delete category"
                                icon={<DeleteIcon />}
                                size="sm"
                                variant="ghost"
                                color="red.500"
                                onClick={() => {
                                  setDeleteCategoryId(sec.section_id);
                                  onCatDeleteOpen();
                                }}
                              />
                            </HStack>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </CardBody>
      </Card>
    </Container>
  );
};

export default TabMaster;
