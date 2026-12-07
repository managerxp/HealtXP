import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  Box,
  Button,
  Flex,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Input,
  Switch,
  Badge,
  useToast,
  Text,
  Card,
  CardBody,
  HStack,
  VStack,
  InputGroup,
  InputLeftElement,
  Select as ChakraSelect,
  Tooltip,
  Tag,
  TagLabel,
  TagLeftIcon,
  Grid,
  GridItem,
  Divider,
  Alert,
  AlertIcon,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  SkeletonCircle,
  SkeletonText,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaSearch,
  FaCalendarAlt,
  FaFilter,
  FaToggleOn,
  FaToggleOff,
  FaExclamationTriangle,
  FaCalendarCheck,
  FaCalendarDay,
  FaSort,
  FaSortUp,
  FaSortDown,
  FaCheckCircle,
  FaTimesCircle,
  FaCalendarWeek,
} from "react-icons/fa";
import Select from "react-select";
import { pmScheduleAPI, assetMasterAPI, pmFrequencyAPI } from "../../../utils/api";
// Helper function to format date for input field
const formatDateForInput = (isoDate) => {
  if (!isoDate) return "";
  return String(isoDate).split("T")[0];
};

// Helper function to format date for display
const formatDateForDisplay = (isoDate) => {
  if (!isoDate) return "N/A";
  
  try {
    const date = new Date(isoDate);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch (error) {
    return isoDate;
  }
};

// Helper function to check if date is overdue
const isDateOverdue = (isoDate) => {
  if (!isoDate) return false;
  
  try {
    const date = new Date(isoDate);
    const today = new Date();
    // Clear time for accurate comparison
    today.setHours(0, 0, 0, 0);
    date.setHours(0, 0, 0, 0);
    return date < today;
  } catch (error) {
    return false;
  }
};

const priorityOptions = [
  { value: "Low", label: "Low", color: "green" },
  { value: "Medium", label: "Medium", color: "orange" },
  { value: "High", label: "High", color: "red" },
];

const PMScheduleSetup = () => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isDeleteAlertOpen,
    onOpen: onDeleteAlertOpen,
    onClose: onDeleteAlertClose,
  } = useDisclosure();
  const cancelRef = React.useRef();

  const toast = useToast();

  const [list, setList] = useState([]);
  const [assets, setAssets] = useState([]);
  const [frequencies, setFrequencies] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "ascending" });
  const [currentPage, setCurrentPage] = useState(1);
  const [scheduleToDelete, setScheduleToDelete] = useState(null);
  const itemsPerPage = 10;
  const isMounted = useRef(true);

  const [form, setForm] = useState({
    asset_id: null,
    frequency_id: null,
    start_date: "",
    priority: "Medium",
  });

  /* ================= LOAD DATA ================= */
  const loadData = async () => {
    if (!isMounted.current) return;
    setLoading(true);
    try {
      const [pmRes, assetRes, freqRes] = await Promise.all([
        pmScheduleAPI.getAll(),
        assetMasterAPI.getAll(),
        pmFrequencyAPI.getAll(),
      ]);
      if (!isMounted.current) return;
      setList(pmRes?.data || []);
      //console.log(pmRes?.data);
      setAssets(Array.isArray(assetRes?.data?.data) ? assetRes.data.data.filter(a => a.asset_status === "Active") : []);
      setFrequencies(Array.isArray(freqRes?.data) ? freqRes.data.filter(f => f.status === true) : []);
      //console.log(setAssets);
    } catch (err) {
      if (!isMounted.current) return;
      showToast(
        "Failed to load PM schedule data",
        err?.response?.data?.error || "Please try again later",
        "error"
      );
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    loadData();
    return () => { isMounted.current = false; };
  }, []);

  /* ================= TOAST HELPER ================= */
  const showToast = (title, description, status) => {
    toast({
      title,
      description,
      status,
      duration: 3000,
      isClosable: true,
      position: "top-right",
    });
  };

  /* ================= OPTIONS ================= */
  const assetOptions = useMemo(() => 
    assets.map((a) => ({
      value: a.asset_id,
      label: a.asset_name || a.asset_code,
      subLabel: `${a.model || "N/A"} | SN: ${a.serial_number || "N/A"}`,
      rawData: a,
    })),
    [assets]
  );

  const frequencyOptions = useMemo(() => 
    frequencies.map((f) => ({
      value: f.frequency_id,
      label: `${f.frequency_name} (${f.frequency_interval} days)`,
      rawData: f,
    })),
    [frequencies]
  );


  /* ================= FILTER & SORT ================= */
  const filteredList = useMemo(() => {
    let filtered = list.filter(item => {
      const matchesSearch = searchTerm === "" ||
        item.asset_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.frequency_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.asset_code?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === "all" ||
        (statusFilter === "active" && item.is_active) ||
        (statusFilter === "inactive" && !item.is_active);

      const matchesPriority = priorityFilter === "all" ||
        item.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });

    if (sortConfig.key) {
      filtered.sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === "ascending" ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === "ascending" ? 1 : -1;
        }
        return 0;
      });
    }

    return filtered;
  }, [list, searchTerm, statusFilter, priorityFilter, sortConfig]);

  /* ================= PAGINATION ================= */
  const totalPages = Math.ceil(filteredList.length / itemsPerPage);
  const paginatedList = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredList.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredList, currentPage]);

  const handleSort = (key) => {
    let direction = "ascending";
    if (sortConfig.key === key && sortConfig.direction === "ascending") {
      direction = "descending";
    }
    setSortConfig({ key, direction });
  };

  const SortIcon = ({ columnKey }) => {
    if (sortConfig.key !== columnKey) return <FaSort style={{ opacity: 0.3 }} />;
    return sortConfig.direction === "ascending" ? <FaSortUp /> : <FaSortDown />;
  };

  /* ================= MODAL HANDLERS ================= */
  const openAdd = () => {
    setEditingId(null);
    setForm({
      asset_id: null,
      frequency_id: null,
      start_date: new Date().toISOString().split("T")[0],
      priority: "Medium",
    });
    onOpen();
  };

  const openEdit = (row) => {
    setEditingId(row.schedule_id);
    setForm({
      asset_id: assetOptions.find((a) => String(a.value) === String(row.asset_id)) || null,
      frequency_id: frequencyOptions.find((f) => String(f.value) === String(row.frequency_id)) || null,
      start_date: formatDateForInput(row.start_date) || "",
      priority: row.priority || "Medium",
    });
    onOpen();
  };

  /* ================= SAVE ================= */
  const save = async () => {
    if (!form.asset_id || !form.frequency_id || !form.start_date) {
      showToast("Required Fields Missing", "Asset, Frequency & Start Date are required", "warning");
      return;
    }

    const payload = {
      asset_id: form.asset_id.value,
      frequency_id: form.frequency_id.value,
      start_date: form.start_date,
      priority: form.priority,
    };

    setIsSaving(true);
    try {
      editingId
        ? await pmScheduleAPI.update(editingId, payload)
        : await pmScheduleAPI.add(payload);

      showToast(
        editingId ? "Schedule Updated" : "Schedule Added",
        editingId ? "PM Schedule has been updated successfully" : "New PM Schedule has been added successfully",
        "success"
      );

      onClose();
      loadData();
    } catch (err) {
      showToast("Operation Failed", err?.response?.data?.error || "Please try again", "error");
    } finally {
      setIsSaving(false);
    }
  };

  /* ================= DELETE ================= */
  const openDeleteDialog = (row) => {
    setScheduleToDelete(row);
    onDeleteAlertOpen();
  };

  const handleDeleteConfirm = async () => {
    if (!scheduleToDelete) return;

    setIsDeleting(true);
    try {
      await pmScheduleAPI.delete(scheduleToDelete.schedule_id);
      
      showToast(
        "Schedule Deleted",
        `PM Schedule for "${scheduleToDelete.asset_name}" has been deleted`,
        "success"
      );
      
      loadData();
    } catch (err) {
      showToast("Delete Failed", err?.response?.data?.error || "Failed to delete schedule", "error");
    } finally {
      setIsDeleting(false);
      onDeleteAlertClose();
      setScheduleToDelete(null);
    }
  };

  /* ================= TOGGLE STATUS ================= */
  const toggleStatus = async (row) => {
    try {
      await pmScheduleAPI.toggleStatus(row.schedule_id, {
        is_active: !row.is_active,
      });

      showToast(
        `Schedule ${row.is_active ? "Deactivated" : "Activated"}`,
        `PM Schedule for "${row.asset_name}" has been ${row.is_active ? "deactivated" : "activated"}`,
        "success"
      );

      loadData();
    } catch {
      showToast("Status Update Failed", "Failed to update schedule status", "error");
    }
  };

  /* ================= CUSTOM SELECT STYLES ================= */
  const customSelectStyles = {
    control: (base) => ({
      ...base,
      minHeight: "44px",
      borderColor: "#E2E8F0",
      "&:hover": {
        borderColor: "#3182CE",
      },
    }),
    option: (base, state) => ({
      ...base,
      backgroundColor: state.isSelected ? "#3182CE" : state.isFocused ? "#E2E8F0" : "white",
      color: state.isSelected ? "white" : "black",
      padding: "12px 16px",
    }),
  };

  const CustomOption = ({ innerProps, label, data }) => (
    <Box {...innerProps} p={3} _hover={{ bg: "gray.50" }} cursor="pointer">
      <Text fontWeight="medium">{label}</Text>
      {data.subLabel && (
        <Text fontSize="sm" color="gray.500" mt={1}>
          {data.subLabel}
        </Text>
      )}
    </Box>
  );

  return (
    <Box p={{ base: 4, md: 6 }} bg="gray.50" minH="100vh">
      {/* Header Section */}
      <Card mb={6} variant="elevated" boxShadow="md" borderRadius="xl">
        <CardBody>
          <VStack align="stretch" spacing={6}>
            <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
              <Box>
                <Heading size="lg" color="gray.700" mb={2}>
                  PM Schedule Setup
                </Heading>
                <Text color="gray.500" fontSize="md">
                  Manage and schedule preventive maintenance for assets
                </Text>
              </Box>
              <Button
                colorScheme="blue"
                leftIcon={<FaPlus />}
                onClick={openAdd}
                size="lg"
                px={8}
                _hover={{
                  transform: "translateY(-2px)",
                  boxShadow: "lg",
                }}
                transition="all 0.2s"
              >
                Add Schedule
              </Button>
            </Flex>

            {/* Stats Grid */}
            <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap={4}>
              <Card bg="blue.50" border="1px" borderColor="blue.100">
                <CardBody>
                  <Flex align="center" justify="space-between">
                    <Box>
                      <Text color="gray.600" fontSize="sm">Total Schedules</Text>
                      <Heading size="lg">{list.length}</Heading>
                    </Box>
                    <Box color="blue.500" fontSize="2xl">
                      <FaCalendarWeek />
                    </Box>
                  </Flex>
                </CardBody>
              </Card>

              <Card bg="green.50" border="1px" borderColor="green.100">
                <CardBody>
                  <Flex align="center" justify="space-between">
                    <Box>
                      <Text color="gray.600" fontSize="sm">Active Schedules</Text>
                      <Heading size="lg">{list.filter(l => l.is_active).length}</Heading>
                    </Box>
                    <Box color="green.500" fontSize="2xl">
                      <FaCheckCircle />
                    </Box>
                  </Flex>
                </CardBody>
              </Card>

              <Card bg="orange.50" border="1px" borderColor="orange.100">
                <CardBody>
                  <Flex align="center" justify="space-between">
                    <Box>
                      <Text color="gray.600" fontSize="sm">Overdue</Text>
                      <Heading size="lg" color="red.600">
                        {list.filter(l => isDateOverdue(l.next_pm_date)).length}
                      </Heading>
                    </Box>
                    <Box color="orange.500" fontSize="2xl">
                      <FaExclamationTriangle />
                    </Box>
                  </Flex>
                </CardBody>
              </Card>

              <Card bg="purple.50" border="1px" borderColor="purple.100">
                <CardBody>
                  <Flex align="center" justify="space-between">
                    <Box>
                      <Text color="gray.600" fontSize="sm">Showing</Text>
                      <Heading size="lg">{filteredList.length}</Heading>
                    </Box>
                    <Box color="purple.500" fontSize="2xl">
                      <FaFilter />
                    </Box>
                  </Flex>
                </CardBody>
              </Card>
            </Grid>
          </VStack>
        </CardBody>
      </Card>

      {/* Filter Section */}
      <Card mb={6} variant="elevated" borderRadius="xl">
        <CardBody>
          <Grid templateColumns={{ base: "1fr", md: "2fr 1fr 1fr auto" }} gap={4} alignItems="flex-end">
            <GridItem>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="medium" color="gray.600">
                  Search Schedules
                </FormLabel>
                <InputGroup size="lg">
                  <InputLeftElement pointerEvents="none">
                    <FaSearch color="gray.400" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by asset, frequency, or asset code..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                    bg="white"
                    _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182CE" }}
                  />
                </InputGroup>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="medium" color="gray.600">
                  Status
                </FormLabel>
                <ChakraSelect
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  size="lg"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Inactive Only</option>
                </ChakraSelect>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="medium" color="gray.600">
                  Priority
                </FormLabel>
                <ChakraSelect
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  size="lg"
                >
                  <option value="all">All Priorities</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </ChakraSelect>
              </FormControl>
            </GridItem>

            <GridItem>
              <Button
                variant="outline"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("all");
                  setPriorityFilter("all");
                  setSortConfig({ key: null, direction: "ascending" });
                  setCurrentPage(1);
                }}
                size="lg"
                width="full"
                leftIcon={<FaFilter />}
              >
                Reset Filters
              </Button>
            </GridItem>
          </Grid>
        </CardBody>
      </Card>

      {/* Main Table */}
      <Card variant="elevated" boxShadow="md" borderRadius="xl" overflow="hidden">
        <CardBody p={0}>
          {loading ? (
            <Box p={8}>
              <VStack spacing={4} align="stretch">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Flex key={i} align="center" gap={4} p={4}>
                    <SkeletonCircle size="12" />
                    <SkeletonText flex="1" noOfLines={2} />
                  </Flex>
                ))}
              </VStack>
            </Box>
          ) : paginatedList.length === 0 ? (
            <Alert status="info" variant="subtle" m={6}>
              <AlertIcon />
              No PM schedules found. Try adjusting your filters or add a new schedule.
            </Alert>
          ) : (
            <>
              <Box overflowX="auto">
                <Table variant="simple" size="md">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700">
                        <Flex align="center" gap={2} cursor="pointer" onClick={() => handleSort("asset_name")}>
                          Asset
                          <SortIcon columnKey="asset_name" />
                        </Flex>
                      </Th>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700">
                        <Flex align="center" gap={2} cursor="pointer" onClick={() => handleSort("frequency_name")}>
                          Frequency
                          <SortIcon columnKey="frequency_name" />
                        </Flex>
                      </Th>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700">
                        <Flex align="center" gap={2} cursor="pointer" onClick={() => handleSort("next_pm_date")}>
                          Next PM Date
                          <SortIcon columnKey="next_pm_date" />
                        </Flex>
                      </Th>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700">
                        <Flex align="center" gap={2} cursor="pointer" onClick={() => handleSort("priority")}>
                          Priority
                          <SortIcon columnKey="priority" />
                        </Flex>
                      </Th>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700">Status</Th>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700" textAlign="center">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {paginatedList.map((r) => {
                      const isOverdue = isDateOverdue(r.next_pm_date);
                      
                      return (
                        <Tr
                          key={r.schedule_id}
                          _hover={{ bg: "gray.50" }}
                          transition="background 0.2s"
                          borderBottom="1px solid #E2E8F0"
                        >
                          <Td py={4}>
                            <VStack align="start" spacing={1}>
                              <Text fontWeight="semibold" color="gray.800">
                                {r.asset_name || r.asset_code}
                              </Text>
                              <Text fontSize="sm" color="gray.500">
                                {r.model ? `${r.model} | SN: ${r.serial_number}` : "No details"}
                              </Text>
                            </VStack>
                          </Td>

                          <Td py={4}>
                            <Tag size="lg" colorScheme="blue" borderRadius="full" px={3} py={1}>
                              <TagLeftIcon as={FaCalendarAlt} />
                              <TagLabel>{r.frequency_name}</TagLabel>
                            </Tag>
                            <Text fontSize="sm" color="gray.500" mt={1}>
                              Every {r.frequency_interval} days
                            </Text>
                          </Td>

                          <Td py={4}>
                            <Flex align="center" gap={2}>
                              <Box color={isOverdue ? "red.500" : "green.500"}>
                                <FaCalendarDay />
                              </Box>
                              <VStack align="start" spacing={0}>
                                <Text fontWeight="medium" color={isOverdue ? "red.600" : "gray.800"}>
                                  {formatDateForDisplay(r.next_pm_date)}
                                </Text>
                                {isOverdue && (
                                  <Badge colorScheme="red" size="sm">
                                    Overdue
                                  </Badge>
                                )}
                              </VStack>
                            </Flex>
                          </Td>

                          <Td py={4}>
                            <Badge
                              colorScheme={
                                priorityOptions.find(p => p.value === r.priority)?.color || "gray"
                              }
                              px={3}
                              py={1}
                              borderRadius="full"
                              fontSize="sm"
                              fontWeight="medium"
                            >
                              {r.priority}
                            </Badge>
                          </Td>

                          <Td py={4}>
                            <Flex align="center" gap={3}>
                              <Badge
                                colorScheme={r.is_active ? "green" : "red"}
                                px={3}
                                py={1}
                                borderRadius="full"
                                fontSize="sm"
                                display="flex"
                                alignItems="center"
                                gap={2}
                              >
                                {r.is_active ? (
                                  <>
                                    <FaCheckCircle /> Active
                                  </>
                                ) : (
                                  <>
                                    <FaTimesCircle /> Inactive
                                  </>
                                )}
                              </Badge>
                            </Flex>
                          </Td>

                          <Td py={4}>
                            <Flex justify="center" gap={2}>
                              <Tooltip label="Toggle Status" placement="top">
                                <IconButton
                                  icon={r.is_active ? <FaToggleOff /> : <FaToggleOn />}
                                  onClick={() => toggleStatus(r)}
                                  colorScheme={r.is_active ? "orange" : "green"}
                                  variant="outline"
                                  size="sm"
                                  aria-label="Toggle status"
                                  _hover={{ transform: "scale(1.1)" }}
                                  transition="all 0.2s"
                                />
                              </Tooltip>

                              <Tooltip label="Edit" placement="top">
                                <IconButton
                                  icon={<FaEdit />}
                                  onClick={() => openEdit(r)}
                                  colorScheme="blue"
                                  variant="outline"
                                  size="sm"
                                  aria-label="Edit schedule"
                                  _hover={{ transform: "scale(1.1)" }}
                                  transition="all 0.2s"
                                />
                              </Tooltip>

                              <Tooltip label="Delete" placement="top">
                                <IconButton
                                  icon={<FaTrash />}
                                  onClick={() => openDeleteDialog(r)}
                                  colorScheme="red"
                                  variant="outline"
                                  size="sm"
                                  aria-label="Delete schedule"
                                  _hover={{ transform: "scale(1.1)" }}
                                  transition="all 0.2s"
                                />
                              </Tooltip>
                            </Flex>
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </Box>

              {/* Pagination */}
              {totalPages > 1 && (
                <Box borderTop="1px" borderColor="gray.200" p={4}>
                  <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
                    <Text color="gray.600" fontSize="sm">
                      Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredList.length)} of {filteredList.length} schedules
                    </Text>
                    <HStack spacing={2}>
                      <Button
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        isDisabled={currentPage === 1}
                        variant="outline"
                      >
                        Previous
                      </Button>
                      
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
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
                            onClick={() => setCurrentPage(pageNum)}
                            colorScheme={currentPage === pageNum ? "blue" : "gray"}
                            variant={currentPage === pageNum ? "solid" : "outline"}
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                      
                      <Button
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        isDisabled={currentPage === totalPages}
                        variant="outline"
                      >
                        Next
                      </Button>
                    </HStack>
                  </Flex>
                </Box>
              )}
            </>
          )}
        </CardBody>
      </Card>

      {/* Add/Edit Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
        <ModalOverlay backdropFilter="blur(2px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader bg="gray.50" borderTopRadius="xl" py={6}>
            <Flex align="center" gap={3}>
              <Box color="blue.500" fontSize="xl">
                <FaCalendarCheck />
              </Box>
              <Box>
                <Heading size="md">
                  {editingId ? "Edit PM Schedule" : "Add PM Schedule"}
                </Heading>
                <Text fontSize="sm" color="gray.500" mt={1}>
                  {editingId ? "Update schedule details" : "Create a new maintenance schedule"}
                </Text>
              </Box>
            </Flex>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody py={6}>
            <VStack spacing={5}>
              <FormControl isRequired>
                <FormLabel fontWeight="medium" color="gray.700">
                  Asset
                </FormLabel>
                <Select
                  options={assetOptions}
                  value={form.asset_id}
                  onChange={(opt) => setForm({ ...form, asset_id: opt })}
                  styles={customSelectStyles}
                  placeholder="Select an asset..."
                  components={{ Option: CustomOption }}
                  formatOptionLabel={({ label, subLabel }) => (
                    <Box>
                      <Text fontWeight="medium">{label}</Text>
                      {subLabel && (
                        <Text fontSize="sm" color="gray.500">
                          {subLabel}
                        </Text>
                      )}
                    </Box>
                  )}
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontWeight="medium" color="gray.700">
                  Frequency
                </FormLabel>
                <Select
                  options={frequencyOptions}
                  value={form.frequency_id}
                  onChange={(opt) => setForm({ ...form, frequency_id: opt })}
                  styles={customSelectStyles}
                  placeholder="Select a frequency..."
                  components={{ Option: CustomOption }}
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontWeight="medium" color="gray.700">
                  Start Date
                </FormLabel>
                <Input
                  type="date"
                  size="lg"
                  value={form.start_date}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182CE" }}
                />
                {editingId && (
                  <Text fontSize="sm" color="gray.500" mt={2}>
                    Current schedule started on: {formatDateForDisplay(
                      list.find(l => l.schedule_id === editingId)?.start_date
                    )}
                  </Text>
                )}
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="medium" color="gray.700">
                  Priority
                </FormLabel>
                <Select
                  options={priorityOptions}
                  value={priorityOptions.find((p) => p.value === form.priority)}
                  onChange={(opt) => setForm({ ...form, priority: opt.value })}
                  styles={customSelectStyles}
                  placeholder="Select priority..."
                />
              </FormControl>

              {editingId && (
                <Card variant="outline" w="100%" bg="blue.50">
                  <CardBody>
                    <Text fontSize="sm" fontWeight="medium" mb={2}>
                      Schedule Information
                    </Text>
                    <Grid templateColumns="1fr 1fr" gap={3}>
                      <Box>
                        <Text fontSize="xs" color="gray.500">Next PM Date</Text>
                        <Text fontSize="sm" fontWeight="medium">
                          {formatDateForDisplay(
                            list.find(l => l.schedule_id === editingId)?.next_pm_date
                          )}
                        </Text>
                      </Box>
                      <Box>
                        <Text fontSize="xs" color="gray.500">Status</Text>
                        <Badge
                          colorScheme={
                            list.find(l => l.schedule_id === editingId)?.is_active ? "green" : "red"
                          }
                        >
                          {list.find(l => l.schedule_id === editingId)?.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </Box>
                    </Grid>
                  </CardBody>
                </Card>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px" borderColor="gray.200" pt={4}>
            <Button variant="outline" mr={3} onClick={onClose} size="lg">
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              onClick={save}
              size="lg"
              px={8}
              isLoading={isSaving}
              loadingText="Saving..."
            >
              {editingId ? "Update Schedule" : "Save Schedule"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        isOpen={isDeleteAlertOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteAlertClose}
        isCentered
      >
        <AlertDialogOverlay backdropFilter="blur(2px)">
          <AlertDialogContent borderRadius="xl" mx={4}>
            <AlertDialogHeader borderBottom="1px" borderColor="gray.200" pb={3}>
              <Flex align="center" gap={3}>
                <Box color="red.500">
                  <FaExclamationTriangle size={24} />
                </Box>
                <Box>
                  <Heading size="md">Delete Schedule</Heading>
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    This action cannot be undone
                  </Text>
                </Box>
              </Flex>
            </AlertDialogHeader>

            <AlertDialogBody py={6}>
              <VStack align="stretch" spacing={4}>
                <Text>
                  Are you sure you want to delete the PM schedule for{" "}
                  <strong>"{scheduleToDelete?.asset_name}"</strong>?
                </Text>
                
                {scheduleToDelete && (
                  <Card variant="outline" bg="red.50" borderColor="red.200">
                    <CardBody>
                      <VStack align="stretch" spacing={3}>
                        <Flex justify="space-between">
                          <Text fontWeight="medium">Asset:</Text>
                          <Text>{scheduleToDelete.asset_name}</Text>
                        </Flex>
                        <Flex justify="space-between">
                          <Text fontWeight="medium">Frequency:</Text>
                          <Text>{scheduleToDelete.frequency_name}</Text>
                        </Flex>
                        <Flex justify="space-between">
                          <Text fontWeight="medium">Next PM Date:</Text>
                          <Text color="red.600">{formatDateForDisplay(scheduleToDelete.next_pm_date)}</Text>
                        </Flex>
                        <Flex justify="space-between">
                          <Text fontWeight="medium">Priority:</Text>
                          <Badge colorScheme={
                            priorityOptions.find(p => p.value === scheduleToDelete.priority)?.color || "gray"
                          }>
                            {scheduleToDelete.priority}
                          </Badge>
                        </Flex>
                      </VStack>
                    </CardBody>
                  </Card>
                )}

                <Alert status="warning" variant="subtle" borderRadius="md">
                  <AlertIcon />
                  <Text fontSize="sm">
                    Deleting this schedule will remove all associated maintenance records.
                  </Text>
                </Alert>
              </VStack>
            </AlertDialogBody>

            <AlertDialogFooter borderTop="1px" borderColor="gray.200" pt={4}>
              <Button
                ref={cancelRef}
                onClick={onDeleteAlertClose}
                variant="outline"
                mr={3}
                size="lg"
              >
                Cancel
              </Button>
              <Button
                colorScheme="red"
                onClick={handleDeleteConfirm}
                isLoading={isDeleting}
                loadingText="Deleting..."
                size="lg"
                leftIcon={<FaTrash />}
              >
                Delete Schedule
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default PMScheduleSetup;