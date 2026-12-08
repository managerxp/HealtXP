import React, { useState, useEffect, useRef } from "react";
import {
  Box,
  Heading,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Avatar,
  Text,
  Flex,
  Input,
  HStack,
  VStack,
  useToast,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
  IconButton,
  Icon,
  Select,
  Tooltip,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Switch,
  Grid,
  GridItem,
  Spinner,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaEye,
  FaUserShield,
  FaWarehouse,
  FaCrown,
  FaPhone,
  FaEnvelope,
  FaBuilding,
  FaUserTie,
  FaChevronLeft,
  FaChevronRight,
  FaCheckCircle,
  FaExclamationTriangle,
} from "react-icons/fa";
import {
  storeInchargeAPI,
  storeMasterAPI,
  masterDataAPI,
  employeeAPI,
  api,
} from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const StoreInchargePage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || user?.hospitalId || 1;
  const currentUserId = user?.employee_id || user?.id || user?.user_id || null;

  const toast = useToast();

  // Incharge Records & Master Data State
  const [incharges, setIncharges] = useState([]);
  const [stores, setStores] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Pagination State
  const [searchTerm, setSearchTerm] = useState("");
  const [storeFilter, setStoreFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all"); // 'all', 'main', 'secondary'
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // View Details Modal State
  const [selectedIncharge, setSelectedIncharge] = useState(null);
  const {
    isOpen: isViewOpen,
    onOpen: onOpenView,
    onClose: onCloseView,
  } = useDisclosure();

  // Add / Edit Modal State
  const {
    isOpen: isFormOpen,
    onOpen: onOpenForm,
    onClose: onCloseForm,
  } = useDisclosure();
  const [isEditMode, setIsEditMode] = useState(false);

  // Department-dependent Employee Selection State inside Form
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [deptEmployees, setDeptEmployees] = useState([]);
  const [loadingDeptEmployees, setLoadingDeptEmployees] = useState(false);

  const [formData, setFormData] = useState({
    incharge_id: null,
    store_id: "",
    department: "",
    employee_id: "",
    is_main_incharge: false,
    is_active: true,
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Alert State
  const {
    isOpen: isDeleteOpen,
    onOpen: onOpenDelete,
    onClose: onCloseDelete,
  } = useDisclosure();
  const [inchargeToDelete, setInchargeToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const cancelDeleteRef = useRef();

  /* ------------------------------------------------------------
     1. FETCH INCHARGE LIST (From StoreIncharge Controller)
  ------------------------------------------------------------ */
  const fetchIncharges = async () => {
    if (!hospital_id) return;
    setLoading(true);
    try {
      const params = {
        hospital_id,
        page,
        limit,
      };

      if (searchTerm.trim()) {
        params.search = searchTerm.trim();
      }
      if (storeFilter !== "all") {
        params.store_id = storeFilter;
      }
      if (roleFilter !== "all") {
        params.is_main_incharge = roleFilter === "main";
      }
      if (statusFilter !== "all") {
        params.is_active = statusFilter === "active";
      }

      const response = await storeInchargeAPI.getStoreIncharges(params);
      const resData = response.data;
      const inchargeList = resData?.data || (Array.isArray(resData) ? resData : []);
      const pagination = resData?.pagination;

      setIncharges(inchargeList);
      if (pagination) {
        setTotalCount(pagination.total ?? inchargeList.length);
        setTotalPages(pagination.pages || 1);
      } else {
        setTotalCount(inchargeList.length);
        setTotalPages(Math.max(1, Math.ceil(inchargeList.length / limit)));
      }
    } catch (err) {
      console.error("Error fetching store incharges:", err);
      toast({
        title: "Error",
        description:
          err.response?.data?.message || "Failed to load store in-charges",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  /* ------------------------------------------------------------
     2. FETCH STORES & DEPARTMENTS
  ------------------------------------------------------------ */
  const fetchStores = async () => {
    try {
      const res = await storeMasterAPI.getAllStores({
        hospital_id,
        page: 1,
        limit: 100,
      });
      const storeList = res.data?.data || (Array.isArray(res.data) ? res.data : []);
      setStores(storeList);
    } catch (err) {
      console.error("Error fetching stores:", err);
    }
  };

  const fetchDepartments = async () => {
    try {
      const res = await masterDataAPI.getAllDepartments(hospital_id);
      const deptList =
        res.data?.departments || (Array.isArray(res.data) ? res.data : []);
      setDepartments(deptList);
    } catch (err) {
      console.error("Error fetching departments:", err);
    }
  };

  // Initial load
  useEffect(() => {
    fetchStores();
    fetchDepartments();
  }, [hospital_id]);

  // Fetch when filters or page change
  useEffect(() => {
    fetchIncharges();
  }, [hospital_id, page, storeFilter, roleFilter, statusFilter]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      fetchIncharges();
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  /* ------------------------------------------------------------
     3. DYNAMIC EMPLOYEE LOADING BASED ON SELECTED DEPARTMENT
  ------------------------------------------------------------ */
  const loadEmployeesForDepartment = async (deptName) => {
    if (!deptName) {
      setDeptEmployees([]);
      return;
    }
    setLoadingDeptEmployees(true);
    try {
      // Primary: department list endpoint
      const res = await employeeAPI.getEmployeesByDepartment(deptName);
      const list = Array.isArray(res.data)
        ? res.data
        : res.data?.employees || res.data?.data || [];

      // If department endpoint returned results, use them
      if (list && list.length > 0) {
        setDeptEmployees(list);
      } else {
        // Fallback: fetch all employees and filter client-side by department
        const allRes = await employeeAPI.getAllEmployees(hospital_id);
        const allList = allRes.data?.employees || allRes.data || [];
        const filtered = allList.filter(
          (emp) =>
            emp.department &&
            emp.department.toLowerCase() === deptName.toLowerCase()
        );
        setDeptEmployees(filtered);
      }
    } catch (err) {
      console.error("Error fetching employees for department:", err);
      // Fallback
      try {
        const allRes = await employeeAPI.getAllEmployees(hospital_id);
        const allList = allRes.data?.employees || allRes.data || [];
        const filtered = allList.filter(
          (emp) =>
            emp.department &&
            emp.department.toLowerCase() === deptName.toLowerCase()
        );
        setDeptEmployees(filtered);
      } catch (fallbackErr) {
        console.error("Fallback error loading employees:", fallbackErr);
        setDeptEmployees([]);
      }
    } finally {
      setLoadingDeptEmployees(false);
    }
  };

  /* ------------------------------------------------------------
     HELPERS & FORMATTERS
  ------------------------------------------------------------ */
  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getInchargeAvatar = (incharge) => {
    const colors = ["#111111", "#166534", "#4A3FD1", "#ea580c", "#dc2626"];
    const color = colors[(incharge.employee_id || 0) % colors.length];
    return (
      <Avatar
        size="sm"
        name={incharge.employee_name || `${incharge.first_name} ${incharge.last_name}`}
        bg={color}
        color="white"
        icon={<FaUserShield fontSize="14px" />}
      />
    );
  };

  /* ------------------------------------------------------------
     VIEW DETAILS MODAL HANDLER
  ------------------------------------------------------------ */
  const handleViewIncharge = (incharge) => {
    setSelectedIncharge(incharge);
    onOpenView();
  };

  /* ------------------------------------------------------------
     ADD / EDIT FORM HANDLERS
  ------------------------------------------------------------ */
  const handleOpenAddModal = () => {
    setIsEditMode(false);
    setSelectedDepartment("");
    setDeptEmployees([]);
    setFormData({
      incharge_id: null,
      store_id: "",
      department: "",
      employee_id: "",
      is_main_incharge: false,
      is_active: true,
    });
    setFormErrors({});
    onOpenForm();
  };

  const handleOpenEditModal = async (incharge) => {
    setIsEditMode(true);
    setFormErrors({});

    // If incharge has a department or we can find it
    const empDept = incharge.department || "";
    setSelectedDepartment(empDept);
    if (empDept) {
      loadEmployeesForDepartment(empDept);
    } else {
      // Load all employees as fallback so the current employee is available in the dropdown
      try {
        const allRes = await employeeAPI.getAllEmployees(hospital_id);
        const allList = allRes.data?.employees || allRes.data || [];
        setDeptEmployees(allList);
      } catch (err) {
        console.error(err);
      }
    }

    setFormData({
      incharge_id: incharge.incharge_id,
      store_id: incharge.store_id ? String(incharge.store_id) : "",
      department: empDept,
      employee_id: incharge.employee_id ? String(incharge.employee_id) : "",
      is_main_incharge: incharge.is_main_incharge ?? false,
      is_active: incharge.is_active ?? true,
    });

    if (isViewOpen) {
      onCloseView();
    }
    onOpenForm();
  };

  const handleDepartmentChange = (deptName) => {
    setSelectedDepartment(deptName);
    setFormData((prev) => ({
      ...prev,
      department: deptName,
      employee_id: "", // reset selected employee on department change
    }));
    if (formErrors.department) {
      setFormErrors((prev) => ({ ...prev, department: "" }));
    }
    loadEmployeesForDepartment(deptName);
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.store_id) {
      errors.store_id = "Please select a store";
    }
    if (!selectedDepartment && !isEditMode) {
      errors.department = "Please select a department first";
    }
    if (!formData.employee_id) {
      errors.employee_id = "Please select an employee";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitForm = async (e) => {
    if (e) e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const payload = {
        store_id: parseInt(formData.store_id, 10),
        employee_id: parseInt(formData.employee_id, 10),
        is_main_incharge: formData.is_main_incharge,
        is_active: formData.is_active,
      };

      if (isEditMode) {
        payload.updated_by = currentUserId;
        await storeInchargeAPI.updateStoreIncharge(formData.incharge_id, payload);
        toast({
          title: "In-Charge Updated",
          description: "Store in-charge assignment updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        payload.created_by = currentUserId;
        await storeInchargeAPI.createStoreIncharge(payload);
        toast({
          title: "In-Charge Assigned",
          description: "New store in-charge assigned successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      onCloseForm();
      fetchIncharges();
    } catch (err) {
      console.error("Error saving store incharge:", err);
      toast({
        title: "Assignment Error",
        description:
          err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to assign store in-charge",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ------------------------------------------------------------
     DELETE INCHARGE HANDLERS
  ------------------------------------------------------------ */
  const handleOpenDelete = (incharge) => {
    setInchargeToDelete(incharge);
    onOpenDelete();
  };

  const handleDeleteConfirm = async () => {
    if (!inchargeToDelete) return;
    setIsDeleting(true);
    try {
      await storeInchargeAPI.deleteStoreIncharge(inchargeToDelete.incharge_id);
      toast({
        title: "In-Charge Removed",
        description: `"${inchargeToDelete.employee_name}" removed from "${inchargeToDelete.store_name}"`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      onCloseDelete();
      setInchargeToDelete(null);
      fetchIncharges();
    } catch (err) {
      console.error("Error deleting store incharge:", err);
      toast({
        title: "Deletion Failed",
        description:
          err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to delete incharge assignment.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Find currently selected employee object for preview in Add/Edit form
  const selectedEmployeeObj = deptEmployees.find(
    (e) => String(e.employee_id) === String(formData.employee_id)
  );

  /* ------------------------------------------------------------
     RENDER: LOADING SPINNER
  ------------------------------------------------------------ */
  if (loading && incharges.length === 0) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #EFEFEF"
            borderTopColor="#111111"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{
              "@keyframes spin": { to: { transform: "rotate(360deg)" } },
            }}
          />
          <Text fontSize="12px" color="#969696">
            Loading store in-charges…
          </Text>
        </VStack>
      </Flex>
    );
  }

  /* ------------------------------------------------------------
     MAIN COMPONENT RENDER
  ------------------------------------------------------------ */
  return (
    <Box>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#161616"
              lineHeight="1.2"
            >
              Store In-Charge Management
            </Heading>
            <Flex
              bg="#F0EEFE"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#111111">
                {totalCount}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#969696">
            Assign department employees as store supervisors and manage permissions
          </Text>
        </Box>

        <Button
          bg="#111111"
          color="white"
          size="sm"
          h="32px"
          px="14px"
          borderRadius="6px"
          fontSize="12px"
          fontWeight="500"
          leftIcon={<FaPlus fontSize="10px" />}
          _hover={{ bg: "#262629" }}
          _active={{ bg: "#111111" }}
          transition="background 0.1s"
          onClick={handleOpenAddModal}
        >
          Assign In-Charge
        </Button>
      </Flex>

      {/* ── Search + Filters Toolbar ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        wrap={{ base: "wrap", md: "nowrap" }}
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="10px"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by employee, store, email, phone…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#161616"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
          minW="180px"
        />
        {searchTerm && (
          <Box
            as="button"
            w="16px"
            h="16px"
            borderRadius="4px"
            bg="#EFEFEF"
            color="#969696"
            fontSize="10px"
            fontWeight="700"
            display="flex"
            alignItems="center"
            justifyContent="center"
            cursor="pointer"
            border="none"
            onClick={() => setSearchTerm("")}
            _hover={{ bg: "#d0d5dd" }}
            lineHeight="1"
            flexShrink={0}
          >
            ×
          </Box>
        )}

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Store Filter */}
        <Select
          size="sm"
          w={{ base: "100%", md: "170px" }}
          h="30px"
          borderRadius="6px"
          borderColor="#EFEFEF"
          fontSize="12px"
          color="#161616"
          value={storeFilter}
          onChange={(e) => {
            setStoreFilter(e.target.value);
            setPage(1);
          }}
          _focus={{ borderColor: "#111111" }}
        >
          <option value="all">All Stores</option>
          {stores.map((s) => (
            <option key={s.store_id} value={s.store_id}>
              {s.store_name}
            </option>
          ))}
        </Select>

        {/* Role Type Filter */}
        <Select
          size="sm"
          w={{ base: "100%", md: "150px" }}
          h="30px"
          borderRadius="6px"
          borderColor="#EFEFEF"
          fontSize="12px"
          color="#161616"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          _focus={{ borderColor: "#111111" }}
        >
          <option value="all">All Roles</option>
          <option value="main">Main In-Charge Only</option>
          <option value="secondary">Secondary In-Charge</option>
        </Select>

        {/* Status Filter */}
        <Select
          size="sm"
          w={{ base: "100%", md: "125px" }}
          h="30px"
          borderRadius="6px"
          borderColor="#EFEFEF"
          fontSize="12px"
          color="#161616"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          _focus={{ borderColor: "#111111" }}
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} display={{ base: "none", md: "block" }} />

        <Text fontSize="11px" color="#969696" flexShrink={0} whiteSpace="nowrap">
          {incharges.length} of {totalCount}
        </Text>
      </Flex>

      {/* ── Store Incharges Table ── */}
      {incharges.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
          overflow="hidden"
        >
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th
                  py="10px"
                  pl="16px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  In-Charge Employee
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Store Assigned
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Contact
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Role Level
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Status
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Assigned On
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  w="100px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {incharges.map((incharge) => {
                const isActive = incharge.is_active;
                const isMain = incharge.is_main_incharge;

                return (
                  <Tr
                    key={incharge.incharge_id}
                    _hover={{ bg: "#F1F1F1" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleViewIncharge(incharge)}
                  >
                    {/* Employee info & Avatar */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        {getInchargeAvatar(incharge)}
                        <Box>
                          <HStack spacing="6px">
                            <Text
                              fontSize="12.5px"
                              fontWeight="500"
                              color="#161616"
                              lineHeight="1.3"
                            >
                              {incharge.employee_name ||
                                `${incharge.first_name || ""} ${incharge.last_name || ""}`.trim() ||
                                `Employee #${incharge.employee_id}`}
                            </Text>
                            {isMain && (
                              <Tooltip label="Main Store In-Charge" placement="top">
                                <Box color="#d97706">
                                  <FaCrown fontSize="11px" />
                                </Box>
                              </Tooltip>
                            )}
                          </HStack>
                          <Text fontSize="11px" color="#969696" lineHeight="1.3">
                            {incharge.designation || `EMP ID: #${incharge.employee_id}`}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Store Assigned */}
                    <Td py="10px">
                      <Box>
                        <HStack spacing="4px">
                          <Icon as={FaWarehouse} fontSize="11px" color="#969696" />
                          <Text
                            fontSize="12px"
                            fontWeight="500"
                            color="#161616"
                            lineHeight="1.3"
                          >
                            {incharge.store_name}
                          </Text>
                        </HStack>
                        <HStack spacing="6px" mt="2px">
                          {incharge.store_code && (
                            <Text
                              fontSize="10.5px"
                              color="#969696"
                              fontFamily="monospace"
                            >
                              {incharge.store_code}
                            </Text>
                          )}
                          {incharge.store_type && (
                            <Text fontSize="10.5px" color="#969696">
                              • {incharge.store_type}
                            </Text>
                          )}
                        </HStack>
                      </Box>
                    </Td>

                    {/* Contact */}
                    <Td py="10px">
                      <VStack align="start" spacing="2px">
                        {incharge.phone_number && (
                          <HStack spacing="5px">
                            <Icon as={FaPhone} fontSize="9px" color="#969696" />
                            <Text fontSize="11px" color="#5f6b7a" noOfLines={1}>
                              {incharge.phone_number}
                            </Text>
                          </HStack>
                        )}
                        {incharge.email && (
                          <HStack spacing="5px">
                            <Icon as={FaEnvelope} fontSize="9px" color="#969696" />
                            <Text fontSize="11px" color="#5f6b7a" noOfLines={1}>
                              {incharge.email}
                            </Text>
                          </HStack>
                        )}
                        {!incharge.phone_number && !incharge.email && (
                          <Text fontSize="11px" color="#b0b8c4">—</Text>
                        )}
                      </VStack>
                    </Td>

                    {/* Role Level */}
                    <Td py="10px">
                      {isMain ? (
                        <Flex
                          bg="#fef3c7"
                          border="1px solid #fde68a"
                          borderRadius="4px"
                          px="7px"
                          py="2px"
                          display="inline-flex"
                          align="center"
                          gap="4px"
                        >
                          <Icon as={FaCrown} fontSize="10px" color="#d97706" />
                          <Text fontSize="11px" fontWeight="600" color="#b45309">
                            Main In-Charge
                          </Text>
                        </Flex>
                      ) : (
                        <Flex
                          bg="#F0EEFE"
                          border="1px solid #bfdbfe"
                          borderRadius="4px"
                          px="7px"
                          py="2px"
                          display="inline-flex"
                          align="center"
                          gap="4px"
                        >
                          <Text fontSize="11px" fontWeight="500" color="#2563eb">
                            Secondary
                          </Text>
                        </Flex>
                      )}
                    </Td>

                    {/* Status */}
                    <Td py="10px">
                      <Flex align="center" gap="4px">
                        <Box
                          w="5px"
                          h="5px"
                          borderRadius="50%"
                          bg={isActive ? "#27ae60" : "#b0b8c4"}
                        />
                        <Text
                          fontSize="11px"
                          fontWeight="500"
                          color={isActive ? "#27ae60" : "#969696"}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Created Date */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(incharge.created_at)}
                      </Text>
                    </Td>

                    {/* Actions */}
                    <Td py="10px" onClick={(e) => e.stopPropagation()}>
                      <HStack spacing="2px" justify="center">
                        <Tooltip label="View details" hasArrow placement="top">
                          <IconButton
                            icon={<FaEye fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#F0EEFE", color: "#111111" }}
                            onClick={() => handleViewIncharge(incharge)}
                            aria-label="View"
                          />
                        </Tooltip>
                        <Tooltip label="Edit incharge" hasArrow placement="top">
                          <IconButton
                            icon={<FaEdit fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#fef3c7", color: "#d97706" }}
                            onClick={() => handleOpenEditModal(incharge)}
                            aria-label="Edit"
                          />
                        </Tooltip>
                        <Tooltip label="Remove incharge" hasArrow placement="top">
                          <IconButton
                            icon={<FaTrash fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                            onClick={() => handleOpenDelete(incharge)}
                            aria-label="Delete"
                          />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>
      ) : (
        /* ── Empty State ── */
        <Flex
          justify="center"
          align="center"
          py="80px"
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #EFEFEF"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaUserShield} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm || storeFilter !== "all" || roleFilter !== "all" || statusFilter !== "all"
                ? "No store in-charges match your search"
                : "No store in-charges assigned yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm || storeFilter !== "all" || roleFilter !== "all" || statusFilter !== "all"
                ? "Try adjusting your search terms or filters"
                : "Assign department employees to manage hospital stores"}
            </Text>
            {!(searchTerm || storeFilter !== "all" || roleFilter !== "all" || statusFilter !== "all") && (
              <Button
                bg="#111111"
                color="white"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                leftIcon={<FaPlus fontSize="10px" />}
                _hover={{ bg: "#262629" }}
                mt="8px"
                onClick={handleOpenAddModal}
              >
                Assign In-Charge
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── Pagination Bar ── */}
      {totalCount > 0 && (
        <Flex
          justify="space-between"
          align="center"
          mt="16px"
          px="4px"
          wrap="wrap"
          gap="10px"
        >
          <Text fontSize="11.5px" color="#969696">
            Showing{" "}
            <Text as="span" fontWeight="600" color="#161616">
              {(page - 1) * limit + 1}
            </Text>{" "}
            to{" "}
            <Text as="span" fontWeight="600" color="#161616">
              {Math.min(page * limit, totalCount)}
            </Text>{" "}
            of{" "}
            <Text as="span" fontWeight="600" color="#161616">
              {totalCount}
            </Text>{" "}
            in-charges
          </Text>

          <HStack spacing="4px">
            <Button
              size="xs"
              h="28px"
              px="8px"
              borderRadius="6px"
              fontSize="11.5px"
              fontWeight="500"
              variant="outline"
              borderColor="#EFEFEF"
              color="#5f6b7a"
              isDisabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              leftIcon={<FaChevronLeft fontSize="9px" />}
              _hover={{ bg: "#f5f7fa" }}
            >
              Previous
            </Button>

            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNumber = i + 1;
              if (totalPages > 5) {
                if (page > 3 && page < totalPages - 1) {
                  pageNumber = page - 2 + i;
                } else if (page >= totalPages - 1) {
                  pageNumber = totalPages - 4 + i;
                }
              }

              return (
                <Button
                  key={pageNumber}
                  size="xs"
                  w="28px"
                  h="28px"
                  minW="28px"
                  borderRadius="6px"
                  fontSize="11.5px"
                  fontWeight={page === pageNumber ? "600" : "500"}
                  bg={page === pageNumber ? "#111111" : "white"}
                  color={page === pageNumber ? "white" : "#5f6b7a"}
                  border="1px solid"
                  borderColor={page === pageNumber ? "#111111" : "#EFEFEF"}
                  _hover={page === pageNumber ? { bg: "#262629" } : { bg: "#f5f7fa" }}
                  onClick={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </Button>
              );
            })}

            <Button
              size="xs"
              h="28px"
              px="8px"
              borderRadius="6px"
              fontSize="11.5px"
              fontWeight="500"
              variant="outline"
              borderColor="#EFEFEF"
              color="#5f6b7a"
              isDisabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              rightIcon={<FaChevronRight fontSize="9px" />}
              _hover={{ bg: "#f5f7fa" }}
            >
              Next
            </Button>
          </HStack>
        </Flex>
      )}

      {/* ── View Details Modal ── */}
      <Modal isOpen={isViewOpen} onClose={onCloseView} size="md" isCentered>
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent
          borderRadius="10px"
          boxShadow="0 8px 32px rgba(0,0,0,0.12)"
          border="1px solid #EFEFEF"
          overflow="hidden"
        >
          <ModalHeader
            fontSize="14px"
            fontWeight="600"
            color="#161616"
            py="12px"
            px="16px"
            borderBottom="1px solid #EFEFEF"
            bg="#fafbfc"
          >
            <Flex justify="space-between" align="center" pr="24px">
              <HStack spacing="8px">
                <Icon as={FaUserShield} color="#111111" fontSize="13px" />
                <Text>Store In-Charge Details</Text>
              </HStack>
              {selectedIncharge && (
                <Flex align="center" gap="4px">
                  <Box
                    w="5px"
                    h="5px"
                    borderRadius="50%"
                    bg={selectedIncharge.is_active ? "#27ae60" : "#b0b8c4"}
                  />
                  <Text
                    fontSize="10.5px"
                    fontWeight="500"
                    color={selectedIncharge.is_active ? "#27ae60" : "#969696"}
                  >
                    {selectedIncharge.is_active ? "Active" : "Inactive"}
                  </Text>
                </Flex>
              )}
            </Flex>
          </ModalHeader>
          <ModalCloseButton top="10px" right="12px" fontSize="10px" color="#969696" />

          {selectedIncharge && (
            <ModalBody p="18px">
              <VStack align="stretch" spacing="14px">
                {/* Employee Profile Header Card */}
                <Box
                  p="12px"
                  bg="#F1F1F1"
                  borderRadius="8px"
                  border="1px solid #EFEFEF"
                >
                  <Flex align="center" gap="12px">
                    {getInchargeAvatar(selectedIncharge)}
                    <Box flex="1">
                      <HStack spacing="6px">
                        <Text
                          fontSize="14px"
                          fontWeight="600"
                          color="#161616"
                          lineHeight="1.2"
                        >
                          {selectedIncharge.employee_name ||
                            `${selectedIncharge.first_name} ${selectedIncharge.last_name}`}
                        </Text>
                        {selectedIncharge.is_main_incharge && (
                          <Badge
                            bg="#fef3c7"
                            color="#b45309"
                            border="1px solid #fde68a"
                            fontSize="10px"
                            px="6px"
                          >
                            Main
                          </Badge>
                        )}
                      </HStack>
                      <Text fontSize="11px" color="#969696" mt="2px">
                        {selectedIncharge.designation || "Employee"} • ID #{selectedIncharge.employee_id}
                      </Text>
                    </Box>
                  </Flex>
                </Box>

                {/* Details Grid */}
                <Grid templateColumns="repeat(2, 1fr)" gap="12px">
                  <GridItem
                    p="10px"
                    borderRadius="6px"
                    border="1px solid #f0f2f5"
                    bg="white"
                  >
                    <Text fontSize="10.5px" color="#969696" textTransform="uppercase" fontWeight="600" mb="2px">
                      Assigned Store
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#161616">
                      {selectedIncharge.store_name}
                    </Text>
                    {selectedIncharge.store_code && (
                      <Text fontSize="11px" color="#969696">
                        Code: {selectedIncharge.store_code}
                      </Text>
                    )}
                  </GridItem>

                  <GridItem
                    p="10px"
                    borderRadius="6px"
                    border="1px solid #f0f2f5"
                    bg="white"
                  >
                    <Text fontSize="10.5px" color="#969696" textTransform="uppercase" fontWeight="600" mb="2px">
                      Store Type
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#161616">
                      {selectedIncharge.store_type || "Store"}
                    </Text>
                  </GridItem>

                  <GridItem
                    p="10px"
                    borderRadius="6px"
                    border="1px solid #f0f2f5"
                    bg="white"
                  >
                    <Text fontSize="10.5px" color="#969696" textTransform="uppercase" fontWeight="600" mb="2px">
                      Contact Phone
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#161616">
                      {selectedIncharge.phone_number || "—"}
                    </Text>
                  </GridItem>

                  <GridItem
                    p="10px"
                    borderRadius="6px"
                    border="1px solid #f0f2f5"
                    bg="white"
                  >
                    <Text fontSize="10.5px" color="#969696" textTransform="uppercase" fontWeight="600" mb="2px">
                      Email Address
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#161616" noOfLines={1}>
                      {selectedIncharge.email || "—"}
                    </Text>
                  </GridItem>

                  <GridItem
                    p="10px"
                    borderRadius="6px"
                    border="1px solid #f0f2f5"
                    bg="white"
                  >
                    <Text fontSize="10.5px" color="#969696" textTransform="uppercase" fontWeight="600" mb="2px">
                      Specialization
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#161616">
                      {selectedIncharge.specialization || "General"}
                    </Text>
                  </GridItem>

                  <GridItem
                    p="10px"
                    borderRadius="6px"
                    border="1px solid #f0f2f5"
                    bg="white"
                  >
                    <Text fontSize="10.5px" color="#969696" textTransform="uppercase" fontWeight="600" mb="2px">
                      Hospital
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#161616">
                      {selectedIncharge.hospital_name || `Hospital #${selectedIncharge.hospital_id}`}
                    </Text>
                  </GridItem>
                </Grid>

                <Box px="2px">
                  <Text fontSize="10.5px" color="#969696">
                    Assigned on: {formatDate(selectedIncharge.created_at)}
                    {selectedIncharge.updated_at &&
                      selectedIncharge.updated_at !== selectedIncharge.created_at &&
                      ` • Modified: ${formatDate(selectedIncharge.updated_at)}`}
                  </Text>
                </Box>
              </VStack>
            </ModalBody>
          )}

          <ModalFooter
            py="10px"
            px="16px"
            borderTop="1px solid #EFEFEF"
            bg="#fafbfc"
          >
            <HStack spacing="8px" w="100%" justify="flex-end">
              <Button
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                onClick={onCloseView}
                _hover={{ bg: "#f5f7fa" }}
              >
                Close
              </Button>
              <Button
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                bg="#111111"
                color="white"
                leftIcon={<FaEdit fontSize="10px" />}
                _hover={{ bg: "#262629" }}
                onClick={() => handleOpenEditModal(selectedIncharge)}
              >
                Edit In-Charge
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Add / Edit Store In-Charge Modal ── */}
      <Modal isOpen={isFormOpen} onClose={onCloseForm} size="lg" isCentered>
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent
          as="form"
          onSubmit={handleSubmitForm}
          borderRadius="10px"
          boxShadow="0 8px 32px rgba(0,0,0,0.12)"
          border="1px solid #EFEFEF"
        >
          <ModalHeader
            fontSize="14px"
            fontWeight="600"
            color="#161616"
            py="12px"
            px="16px"
            borderBottom="1px solid #EFEFEF"
            bg="#fafbfc"
          >
            <HStack spacing="8px">
              <Icon
                as={isEditMode ? FaEdit : FaUserShield}
                color="#111111"
                fontSize="12px"
              />
              <Text>
                {isEditMode ? "Edit Store In-Charge" : "Assign Store In-Charge"}
              </Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton top="10px" right="12px" fontSize="10px" color="#969696" />

          <ModalBody p="20px">
            <VStack spacing="16px" align="stretch">
              {/* Store Selection */}
              <FormControl isRequired isInvalid={!!formErrors.store_id}>
                <FormLabel
                  fontSize="12px"
                  fontWeight="500"
                  color="#5f6b7a"
                  mb="4px"
                >
                  Select Hospital Store
                </FormLabel>
                <Select
                  placeholder="-- Select Store Location --"
                  value={formData.store_id}
                  onChange={(e) => {
                    setFormData({ ...formData, store_id: e.target.value });
                    if (formErrors.store_id) {
                      setFormErrors({ ...formErrors, store_id: "" });
                    }
                  }}
                  fontSize="12.5px"
                  borderRadius="6px"
                  borderColor="#d0d5dd"
                  _focus={{ borderColor: "#111111" }}
                >
                  {stores.map((store) => (
                    <option key={store.store_id} value={store.store_id}>
                      {store.store_name} ({store.store_type || "Store"})
                      {store.store_code ? ` - [${store.store_code}]` : ""}
                    </option>
                  ))}
                </Select>
                {formErrors.store_id && (
                  <Text fontSize="11px" color="#dc2626" mt="2px">
                    {formErrors.store_id}
                  </Text>
                )}
              </FormControl>

              {/* Department Selection (Step 1 of In-Charge selection) */}
              <FormControl isRequired isInvalid={!!formErrors.department}>
                <Flex justify="space-between" align="center" mb="4px">
                  <FormLabel
                    fontSize="12px"
                    fontWeight="500"
                    color="#5f6b7a"
                    mb="0"
                  >
                    1. Select Department
                  </FormLabel>
                  {loadingDeptEmployees && (
                    <HStack spacing="4px">
                      <Spinner size="xs" color="#111111" />
                      <Text fontSize="11px" color="#111111">
                        Loading employees…
                      </Text>
                    </HStack>
                  )}
                </Flex>
                <Select
                  placeholder="-- Select Department to Load Employees --"
                  value={selectedDepartment}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                  fontSize="12.5px"
                  borderRadius="6px"
                  borderColor="#d0d5dd"
                  _focus={{ borderColor: "#111111" }}
                >
                  {departments.map((dept) => (
                    <option key={dept.dept_id} value={dept.department}>
                      {dept.department}
                    </option>
                  ))}
                </Select>
                {formErrors.department && (
                  <Text fontSize="11px" color="#dc2626" mt="2px">
                    {formErrors.department}
                  </Text>
                )}
                <Text fontSize="11px" color="#969696" mt="3px">
                  First choose the department to filter eligible employees
                </Text>
              </FormControl>

              {/* Employee Selection (Step 2 of In-Charge selection) */}
              <FormControl isRequired isInvalid={!!formErrors.employee_id}>
                <FormLabel
                  fontSize="12px"
                  fontWeight="500"
                  color="#5f6b7a"
                  mb="4px"
                >
                  2. Select Employee (In-Charge)
                </FormLabel>
                <Select
                  placeholder={
                    !selectedDepartment
                      ? "-- First choose a department above --"
                      : loadingDeptEmployees
                      ? "Loading department employees..."
                      : deptEmployees.length === 0
                      ? "-- No employees found in this department --"
                      : "-- Select Employee as In-Charge --"
                  }
                  value={formData.employee_id}
                  isDisabled={!selectedDepartment || loadingDeptEmployees}
                  onChange={(e) => {
                    setFormData({ ...formData, employee_id: e.target.value });
                    if (formErrors.employee_id) {
                      setFormErrors({ ...formErrors, employee_id: "" });
                    }
                  }}
                  fontSize="12.5px"
                  borderRadius="6px"
                  borderColor="#d0d5dd"
                  _focus={{ borderColor: "#111111" }}
                >
                  {deptEmployees.map((emp) => (
                    <option key={emp.employee_id} value={emp.employee_id}>
                      {emp.full_name || `${emp.first_name} ${emp.last_name}`}
                      {emp.designation ? ` (${emp.designation})` : ""}
                      {emp.role ? ` - [${emp.role}]` : ""}
                    </option>
                  ))}
                </Select>
                {formErrors.employee_id && (
                  <Text fontSize="11px" color="#dc2626" mt="2px">
                    {formErrors.employee_id}
                  </Text>
                )}
              </FormControl>

              {/* Selected Employee Quick Preview Card */}
              {selectedEmployeeObj && (
                <Box
                  p="10px"
                  bg="#F1F1F1"
                  border="1px solid #EFEFEF"
                  borderRadius="6px"
                >
                  <Flex align="center" gap="10px">
                    <Avatar
                      size="xs"
                      name={
                        selectedEmployeeObj.full_name ||
                        `${selectedEmployeeObj.first_name} ${selectedEmployeeObj.last_name}`
                      }
                      bg="#111111"
                    />
                    <Box flex="1">
                      <Text fontSize="12px" fontWeight="600" color="#161616">
                        {selectedEmployeeObj.full_name ||
                          `${selectedEmployeeObj.first_name} ${selectedEmployeeObj.last_name}`}
                      </Text>
                      <Text fontSize="11px" color="#969696">
                        Designation: {selectedEmployeeObj.designation || "Staff"}
                        {selectedEmployeeObj.specialization
                          ? ` • ${selectedEmployeeObj.specialization}`
                          : ""}
                      </Text>
                    </Box>
                  </Flex>
                </Box>
              )}

              {/* Main Incharge Setting */}
              <Flex
                align="center"
                justify="space-between"
                p="10px 12px"
                bg="#fafbfc"
                border="1px solid #EFEFEF"
                borderRadius="6px"
              >
                <Box pr="12px">
                  <HStack spacing="6px">
                    <Icon as={FaCrown} color="#d97706" fontSize="12px" />
                    <Text fontSize="12px" fontWeight="600" color="#161616">
                      Primary / Main In-Charge
                    </Text>
                  </HStack>
                  <Text fontSize="11px" color="#969696" mt="2px">
                    When enabled, sets this user as the primary contact for this store
                    and demotes previous main in-charges.
                  </Text>
                </Box>
                <Switch
                  colorScheme="blue"
                  isChecked={formData.is_main_incharge}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      is_main_incharge: e.target.checked,
                    })
                  }
                />
              </Flex>

              {/* Active Status Setting */}
              <Flex
                align="center"
                justify="space-between"
                p="10px 12px"
                bg="#fafbfc"
                border="1px solid #EFEFEF"
                borderRadius="6px"
              >
                <Box>
                  <Text fontSize="12px" fontWeight="500" color="#161616">
                    Active Assignment
                  </Text>
                  <Text fontSize="11px" color="#969696">
                    Inactive in-charges cannot authorize transactions or approvals
                  </Text>
                </Box>
                <Switch
                  colorScheme="green"
                  isChecked={formData.is_active}
                  onChange={(e) =>
                    setFormData({ ...formData, is_active: e.target.checked })
                  }
                />
              </Flex>
            </VStack>
          </ModalBody>

          <ModalFooter
            py="10px"
            px="16px"
            borderTop="1px solid #EFEFEF"
            bg="#fafbfc"
          >
            <HStack spacing="8px">
              <Button
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                onClick={onCloseForm}
                _hover={{ bg: "#f5f7fa" }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                h="30px"
                px="16px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                bg="#111111"
                color="white"
                _hover={{ bg: "#262629" }}
                isLoading={isSubmitting}
                loadingText={isEditMode ? "Saving…" : "Assigning…"}
              >
                {isEditMode ? "Save Changes" : "Assign In-Charge"}
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Delete Confirmation Alert Dialog ── */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelDeleteRef}
        onClose={onCloseDelete}
        isCentered
      >
        <AlertDialogOverlay bg="blackAlpha.200">
          <AlertDialogContent
            borderRadius="10px"
            boxShadow="0 8px 32px rgba(0,0,0,0.12)"
            border="1px solid #EFEFEF"
          >
            <AlertDialogHeader
              fontSize="13px"
              fontWeight="600"
              color="#161616"
              pb="8px"
            >
              Remove Store In-Charge
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to remove{" "}
              <Text as="span" fontWeight="600" color="#161616">
                "{inchargeToDelete?.employee_name}"
              </Text>{" "}
              from{" "}
              <Text as="span" fontWeight="600" color="#161616">
                "{inchargeToDelete?.store_name}"
              </Text>
              ? This action will revoke their supervision role for this store.
            </AlertDialogBody>

            <AlertDialogFooter pt="8px">
              <Button
                ref={cancelDeleteRef}
                onClick={onCloseDelete}
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                _hover={{ bg: "#f5f7fa" }}
              >
                Cancel
              </Button>
              <Button
                bg="#dc2626"
                color="white"
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                onClick={handleDeleteConfirm}
                isLoading={isDeleting}
                loadingText="Removing…"
                ml={3}
                _hover={{ bg: "#b91c1c" }}
              >
                Remove
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default StoreInchargePage;
