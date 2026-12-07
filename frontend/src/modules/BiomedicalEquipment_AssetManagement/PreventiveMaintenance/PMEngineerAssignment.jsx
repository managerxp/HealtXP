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
  Textarea,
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
  Radio,
  RadioGroup,
  Stack,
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
  FaCalendarDay,
  FaSort,
  FaSortUp,
  FaSortDown,
  FaCheckCircle,
  FaTimesCircle,
  FaUserCog,
  FaBuilding,
  FaCalendarWeek,
  FaUserTie,
} from "react-icons/fa";
import Select from "react-select";

import {
  pmEngineerAssignmentAPI,
  pmScheduleAPI,
  employeeAPI,
  vendormasterAPI,
} from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
/* 🔧 DATE FIX HELPER */
const toDateInputValue = (value) => {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string") return value.slice(0, 10);
  return "";
};

/* 🔧 DATE DISPLAY HELPER */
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

/* 🔧 DATE OVERDUE CHECK */
const isDateOverdue = (isoDate) => {
  if (!isoDate) return false;
  
  try {
    const date = new Date(isoDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    date.setHours(0, 0, 0, 0);
    return date < today;
  } catch (error) {
    return false;
  }
};

const PMEngineerAssignment = () => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isDeleteAlertOpen,
    onOpen: onDeleteAlertOpen,
    onClose: onDeleteAlertClose,
  } = useDisclosure();
  const cancelRef = React.useRef();
  
  const toast = useToast();
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [assignmentToDelete, setAssignmentToDelete] = useState(null);
  const isMounted = useRef(true);
  
  // Filter and Sort States
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "ascending" });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [assignmentType, setAssignmentType] = useState("");
  const [form, setForm] = useState({
    schedule_id: null,
    engineer_id: null,
    vendor_id: null,
    planned_visit_date: "",
    remarks: "",
  });
 const hospital_id = user?.hospital_id;
  /* ================= LOAD DATA ================= */
  const loadData = async () => {
    if (!isMounted.current) return;
    setLoading(true);
    try {
      const [assignments, schedulesRes, engineersRes, vendorsRes] = await Promise.all([
        pmEngineerAssignmentAPI.getAll(),
        pmScheduleAPI.getAll(),
        employeeAPI.getAllEmployees(hospital_id),
        vendormasterAPI.getActiveVendors(),
      ]);
      if (!isMounted.current) return;
      setList(assignments?.data || []);
      setSchedules(schedulesRes?.data || []);
      setEngineers(engineersRes?.data?.employees || []);
      setVendors(Array.isArray(vendorsRes?.data) ? vendorsRes.data : []);
    } catch (err) {
      if (!isMounted.current) return;
      showToast(
        "Failed to load assignment data",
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
  const scheduleOptions = useMemo(
    () =>
      schedules
        .filter((s) => s.is_active) //&& s.schedule_status !== "Completed"
        .map((s) => ({
          value: s.schedule_id,
          label: `${s.asset_name} (${s.frequency_name})`,
          subLabel: `Next PM: ${formatDateForDisplay(s.next_pm_date)}`,
          rawData: s,
        })),
    [schedules]
  );

  const engineerOptions = useMemo(
    () =>
      engineers.map((e) => ({
        value: e.employee_id,
        label: `${e.first_name} ${e.last_name}`,
        subLabel: `ID: ${e.employee_id} | ${e.department || "N/A"}`,
        rawData: e,
      })),
    [engineers]
  );

  const vendorOptions = useMemo(
    () =>
      vendors.map((v) => ({
        value: v.vendor_id,
        label: v.vendor_name,
        subLabel: `${v.supplier_type || "N/A"} | ${v.contact_person || "No contact"}`,
        rawData: v,
      })),
    [vendors]
  );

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

  /* ================= FILTER & SORT ================= */
  const filteredList = useMemo(() => {
    let filtered = list.filter(item => {
      const matchesSearch = searchTerm === "" ||
        item.asset_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.engineer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.vendor_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.frequency_name?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === "all" ||
        (statusFilter === "active" && item.is_active) ||
        (statusFilter === "inactive" && !item.is_active) ||
        (statusFilter === "overdue" && isDateOverdue(item.planned_visit_date));

      const matchesType = typeFilter === "all" ||
        (typeFilter === "engineer" && item.engineer_id) ||
        (typeFilter === "vendor" && item.vendor_id);

      return matchesSearch && matchesStatus && matchesType;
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
  }, [list, searchTerm, statusFilter, typeFilter, sortConfig]);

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

  /* ================= CHECK OWNER CHANGE ================= */
  const hasOwnerChanged = (row, form) => {
    if (!row) return false;

    if (row.engineer_id && form.engineer_id && String(row.engineer_id) !== String(form.engineer_id.value))
      return true;
    if (row.vendor_id && form.vendor_id && String(row.vendor_id) !== String(form.vendor_id.value))
      return true;
    if ((row.engineer_id && form.vendor_id) || (row.vendor_id && form.engineer_id))
      return true;

    return false;
  };

  /* ================= OPEN ADD ================= */
  const openAdd = () => {
    setEditingId(null);
    setAssignmentType("");
    setForm({
      schedule_id: null,
      engineer_id: null,
      vendor_id: null,
      planned_visit_date: new Date().toISOString().split("T")[0],
      remarks: "",
    });
    onOpen();
  };

  /* ================= OPEN EDIT ================= */
  const openEdit = (row) => {
    setEditingId(row.assignment_id);
    setAssignmentType(row.engineer_id ? "engineer" : "vendor");

    setForm({
      schedule_id: scheduleOptions.find((s) => String(s.value) === String(row.schedule_id)) || null,
      engineer_id: engineerOptions.find((e) => String(e.value) === String(row.engineer_id)) || null,
      vendor_id: vendorOptions.find((v) => String(v.value) === String(row.vendor_id)) || null,
      planned_visit_date: toDateInputValue(row.planned_visit_date),
      remarks: row.remarks || "",
    });
    onOpen();
  };

  /* ================= SAVE ================= */
  const save = async () => {
    if (!form.schedule_id || !form.planned_visit_date) {
      showToast("Required Fields Missing", "Schedule & Planned Visit Date are required", "warning");
      return;
    }

    if (!assignmentType) {
      showToast("Assignment Type Required", "Please select Engineer or Vendor", "warning");
      return;
    }

    if (assignmentType === "engineer" && !form.engineer_id) {
      showToast("Engineer Required", "Please select an engineer", "warning");
      return;
    }

    if (assignmentType === "vendor" && !form.vendor_id) {
      showToast("Vendor Required", "Please select a vendor", "warning");
      return;
    }

    const payload = {
      schedule_id: form.schedule_id.value,
      engineer_id: assignmentType === "engineer" ? form.engineer_id?.value : null,
      vendor_id: assignmentType === "vendor" ? form.vendor_id?.value : null,
      planned_visit_date: form.planned_visit_date,
      remarks: form.remarks,
    };

    setIsSaving(true);
    try {
      if (editingId) {
        const existingRow = list.find(r => String(r.assignment_id) === String(editingId));

        if (hasOwnerChanged(existingRow, form)) {
          await pmEngineerAssignmentAPI.add(payload);
          showToast("New Assignment Created", "Owner changed - new assignment created", "success");
        } else {
          await pmEngineerAssignmentAPI.update(editingId, {
            planned_visit_date: payload.planned_visit_date,
            remarks: payload.remarks,
          });
          showToast("Assignment Updated", "Assignment details updated successfully", "success");
        }
      } else {
        await pmEngineerAssignmentAPI.add(payload);
        showToast("Assignment Created", "New assignment created successfully", "success");
      }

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
    setAssignmentToDelete(row);
    onDeleteAlertOpen();
  };

  const handleDeleteConfirm = async () => {
    if (!assignmentToDelete) return;

    setIsDeleting(true);
    try {
      await pmEngineerAssignmentAPI.delete(assignmentToDelete.assignment_id);
      
      showToast(
        "Assignment Deleted",
        `Assignment for "${assignmentToDelete.asset_name}" has been deleted`,
        "success"
      );
      
      loadData();
    } catch (err) {
      showToast("Delete Failed", err?.response?.data?.error || "Failed to delete assignment", "error");
    } finally {
      setIsDeleting(false);
      onDeleteAlertClose();
      setAssignmentToDelete(null);
    }
  };

  /* ================= TOGGLE STATUS ================= */
  const toggleStatus = async (row) => {
    try {
      await pmEngineerAssignmentAPI.toggleStatus(row.assignment_id, {
        is_active: !row.is_active,
      });

      showToast(
        `Assignment ${row.is_active ? "Deactivated" : "Activated"}`,
        `Assignment for "${row.asset_name}" has been ${row.is_active ? "deactivated" : "activated"}`,
        "success"
      );

      loadData();
    } catch {
      showToast("Status Update Failed", "Failed to update assignment status", "error");
    }
  };

  return (
    <Box p={{ base: 4, md: 6 }} bg="gray.50" minH="100vh">
      {/* Header Section */}
      <Card mb={6} variant="elevated" boxShadow="md" borderRadius="xl">
        <CardBody>
          <VStack align="stretch" spacing={6}>
            <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
              <Box>
                <Heading size="lg" color="gray.700" mb={2}>
                  Engineer / Vendor Assignment
                </Heading>
                <Text color="gray.500" fontSize="md">
                  Assign maintenance tasks to internal engineers or external vendors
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
                Create Assignment
              </Button>
            </Flex>

            {/* Stats Grid */}
            <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap={4}>
              <Card bg="blue.50" border="1px" borderColor="blue.100">
                <CardBody>
                  <Flex align="center" justify="space-between">
                    <Box>
                      <Text color="gray.600" fontSize="sm">Total Assignments</Text>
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
                      <Text color="gray.600" fontSize="sm">Engineer Assignments</Text>
                      <Heading size="lg">{list.filter(l => l.engineer_id).length}</Heading>
                    </Box>
                    <Box color="green.500" fontSize="2xl">
                      <FaUserTie />
                    </Box>
                  </Flex>
                </CardBody>
              </Card>

              <Card bg="orange.50" border="1px" borderColor="orange.100">
                <CardBody>
                  <Flex align="center" justify="space-between">
                    <Box>
                      <Text color="gray.600" fontSize="sm">Vendor Assignments</Text>
                      <Heading size="lg">{list.filter(l => l.vendor_id).length}</Heading>
                    </Box>
                    <Box color="orange.500" fontSize="2xl">
                      <FaBuilding />
                    </Box>
                  </Flex>
                </CardBody>
              </Card>

              <Card bg="purple.50" border="1px" borderColor="purple.100">
                <CardBody>
                  <Flex align="center" justify="space-between">
                    <Box>
                      <Text color="gray.600" fontSize="sm">Overdue Visits</Text>
                      <Heading size="lg" color="red.600">
                        {list.filter(l => isDateOverdue(l.planned_visit_date)).length}
                      </Heading>
                    </Box>
                    <Box color="purple.500" fontSize="2xl">
                      <FaExclamationTriangle />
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
                  Search Assignments
                </FormLabel>
                <InputGroup size="lg">
                  <InputLeftElement pointerEvents="none">
                    <FaSearch color="gray.400" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by asset, engineer, vendor, or frequency..."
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
                  <option value="overdue">Overdue Only</option>
                </ChakraSelect>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="medium" color="gray.600">
                  Assignment Type
                </FormLabel>
                <ChakraSelect
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  size="lg"
                >
                  <option value="all">All Types</option>
                  <option value="engineer">Engineer Only</option>
                  <option value="vendor">Vendor Only</option>
                </ChakraSelect>
              </FormControl>
            </GridItem>

            <GridItem>
              <Button
                variant="outline"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("all");
                  setTypeFilter("all");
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
              No assignments found. Try adjusting your filters or create a new assignment.
            </Alert>
          ) : (
            <>
              <Box overflowX="auto">
                <Table variant="simple" size="md">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700">
                        <Flex align="center" gap={2} cursor="pointer" onClick={() => handleSort("asset_name")}>
                          Asset / Schedule
                          <SortIcon columnKey="asset_name" />
                        </Flex>
                      </Th>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700">
                        <Flex align="center" gap={2} cursor="pointer" onClick={() => handleSort("frequency_name")}>
                          Frequency
                          <SortIcon columnKey="frequency_name" />
                        </Flex>
                      </Th>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700">Assigned To</Th>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700">
                        <Flex align="center" gap={2} cursor="pointer" onClick={() => handleSort("planned_visit_date")}>
                          Planned Visit
                          <SortIcon columnKey="planned_visit_date" />
                        </Flex>
                      </Th>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700">Status</Th>
                      <Th py={4} fontSize="sm" fontWeight="bold" color="gray.700" textAlign="center">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {paginatedList.map((r) => {
                      const isOverdue = isDateOverdue(r.planned_visit_date);
                      const isEngineer = !!r.engineer_id;
                      
                      return (
                        <Tr
                          key={r.assignment_id}
                          _hover={{ bg: "gray.50" }}
                          transition="background 0.2s"
                          borderBottom="1px solid #E2E8F0"
                        >
                          <Td py={4}>
                            <VStack align="start" spacing={1}>
                              <Text fontWeight="semibold" color="gray.800">
                                {r.asset_name}
                              </Text>
                              <Text fontSize="sm" color="gray.500">
                                Schedule: {formatDateForDisplay(r.next_pm_date)}
                              </Text>
                              <Text fontSize="xs" color="gray.500">
                                Assigned: {formatDateForDisplay(r.assignment_date)}
                              </Text>
                            </VStack>
                          </Td>

                          <Td py={4}>
                            <Tag size="lg" colorScheme="blue" borderRadius="full" px={3} py={1}>
                              <TagLeftIcon as={FaCalendarAlt} />
                              <TagLabel>{r.frequency_name}</TagLabel>
                            </Tag>
                          </Td>

                          <Td py={4}>
                            <Flex align="center" gap={3}>
                              <Box color={isEngineer ? "green.500" : "orange.500"}>
                                {isEngineer ? <FaUserTie /> : <FaBuilding />}
                              </Box>
                              <VStack align="start" spacing={0}>
                                <Text fontWeight="medium" color="gray.800">
                                  {r.engineer_name || r.vendor_name}
                                </Text>
                                <Text fontSize="sm" color="gray.500">
                                  {isEngineer ? `ID: ${r.engineer_id}` : `Supplier: ${r.vendor_id}`}
                                </Text>
                              </VStack>
                            </Flex>
                          </Td>

                          <Td py={4}>
                            <Flex align="center" gap={2}>
                              <Box color={isOverdue ? "red.500" : "green.500"}>
                                <FaCalendarDay />
                              </Box>
                              <VStack align="start" spacing={0}>
                                <Text fontWeight="medium" color={isOverdue ? "red.600" : "gray.800"}>
                                  {formatDateForDisplay(r.planned_visit_date)}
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
                                    <FaCheckCircle /> {r.assignment_status || "Active"}
                                  </>
                                ) : (
                                  <>
                                    <FaTimesCircle /> {r.assignment_status || "Inactive"}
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
                                  aria-label="Edit assignment"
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
                                  aria-label="Delete assignment"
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
                      Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredList.length)} of {filteredList.length} assignments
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
                <FaUserCog />
              </Box>
              <Box>
                <Heading size="md">
                  {editingId ? "Edit Assignment" : "Create Assignment"}
                </Heading>
                <Text fontSize="sm" color="gray.500" mt={1}>
                  {editingId ? "Update assignment details" : "Assign maintenance task to engineer or vendor"}
                </Text>
              </Box>
            </Flex>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody py={6}>
            <VStack spacing={5}>
              <FormControl isRequired>
                <FormLabel fontWeight="medium" color="gray.700">
                  PM Schedule
                </FormLabel>
                <Select
                  options={scheduleOptions}
                  value={form.schedule_id}
                  isDisabled={!!editingId}
                  onChange={(opt) => setForm({ ...form, schedule_id: opt })}
                  styles={customSelectStyles}
                  placeholder="Select a PM schedule..."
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
                  Assignment Type
                </FormLabel>
                <RadioGroup
                  value={assignmentType}
                  onChange={(v) => {
                    setAssignmentType(v);
                    setForm({
                      ...form,
                      engineer_id: null,
                      vendor_id: null,
                    });
                  }}
                >
                  <Stack direction="row" spacing={6}>
                    <Radio value="engineer" colorScheme="green">
                      <Flex align="center" gap={2}>
                        <FaUserTie />
                        <Text>Engineer</Text>
                      </Flex>
                    </Radio>
                    <Radio value="vendor" colorScheme="orange">
                      <Flex align="center" gap={2}>
                        <FaBuilding />
                        <Text>Vendor</Text>
                      </Flex>
                    </Radio>
                  </Stack>
                </RadioGroup>
              </FormControl>

              {assignmentType === "engineer" && (
                <FormControl isRequired>
                  <FormLabel fontWeight="medium" color="gray.700">
                    Engineer
                  </FormLabel>
                  <Select
                    options={engineerOptions}
                    value={form.engineer_id}
                    onChange={(opt) => setForm({ ...form, engineer_id: opt })}
                    styles={customSelectStyles}
                    placeholder="Select an engineer..."
                    components={{ Option: CustomOption }}
                  />
                </FormControl>
              )}

              {assignmentType === "vendor" && (
                <FormControl isRequired>
                  <FormLabel fontWeight="medium" color="gray.700">
                    Vendor
                  </FormLabel>
                  <Select
                    options={vendorOptions}
                    value={form.vendor_id}
                    onChange={(opt) => setForm({ ...form, vendor_id: opt })}
                    styles={customSelectStyles}
                    placeholder="Select a vendor..."
                    components={{ Option: CustomOption }}
                  />
                </FormControl>
              )}

              <FormControl isRequired>
                <FormLabel fontWeight="medium" color="gray.700">
                  Planned Visit Date
                </FormLabel>
                <Input
                  type="date"
                  size="lg"
                  value={form.planned_visit_date}
                  onChange={(e) => setForm({ ...form, planned_visit_date: e.target.value })}
                  _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182CE" }}
                />
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="medium" color="gray.700">
                  Remarks
                </FormLabel>
                <Textarea
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  placeholder="Add any special instructions or notes..."
                  size="lg"
                  _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182CE" }}
                />
              </FormControl>

              {editingId && (
                <Card variant="outline" w="100%" bg="blue.50">
                  <CardBody>
                    <Text fontSize="sm" fontWeight="medium" mb={2}>
                      Current Assignment Information
                    </Text>
                    <Grid templateColumns="1fr 1fr" gap={3}>
                      <Box>
                        <Text fontSize="xs" color="gray.500">Assigned To</Text>
                        <Text fontSize="sm" fontWeight="medium">
                          {list.find(l => l.assignment_id === editingId)?.engineer_name || 
                           list.find(l => l.assignment_id === editingId)?.vendor_name}
                        </Text>
                      </Box>
                      <Box>
                        <Text fontSize="xs" color="gray.500">Status</Text>
                        <Badge
                          colorScheme={
                            list.find(l => l.assignment_id === editingId)?.is_active ? "green" : "red"
                          }
                        >
                          {list.find(l => l.assignment_id === editingId)?.assignment_status || 
                           (list.find(l => l.assignment_id === editingId)?.is_active ? "Active" : "Inactive")}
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
              {editingId ? "Update Assignment" : "Create Assignment"}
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
                  <Heading size="md">Delete Assignment</Heading>
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    This action cannot be undone
                  </Text>
                </Box>
              </Flex>
            </AlertDialogHeader>

            <AlertDialogBody py={6}>
              <VStack align="stretch" spacing={4}>
                <Text>
                  Are you sure you want to delete the assignment for{" "}
                  <strong>"{assignmentToDelete?.asset_name}"</strong>?
                </Text>
                
                {assignmentToDelete && (
                  <Card variant="outline" bg="red.50" borderColor="red.200">
                    <CardBody>
                      <VStack align="stretch" spacing={3}>
                        <Flex justify="space-between">
                          <Text fontWeight="medium">Asset:</Text>
                          <Text>{assignmentToDelete.asset_name}</Text>
                        </Flex>
                        <Flex justify="space-between">
                          <Text fontWeight="medium">Assigned To:</Text>
                          <Text>{assignmentToDelete.engineer_name || assignmentToDelete.vendor_name}</Text>
                        </Flex>
                        <Flex justify="space-between">
                          <Text fontWeight="medium">Planned Visit:</Text>
                          <Text color="red.600">{formatDateForDisplay(assignmentToDelete.planned_visit_date)}</Text>
                        </Flex>
                        <Flex justify="space-between">
                          <Text fontWeight="medium">Type:</Text>
                          <Badge colorScheme={assignmentToDelete.engineer_id ? "green" : "orange"}>
                            {assignmentToDelete.engineer_id ? "Engineer" : "Vendor"}
                          </Badge>
                        </Flex>
                      </VStack>
                    </CardBody>
                  </Card>
                )}

                <Alert status="warning" variant="subtle" borderRadius="md">
                  <AlertIcon />
                  <Text fontSize="sm">
                    Deleting this assignment will remove it from the system and cannot be recovered.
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
                Delete Assignment
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default PMEngineerAssignment;