import React, { useState, useEffect, useRef, useCallback } from "react";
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
  Text,
  Flex,
  Input,
  InputGroup,
  InputLeftAddon,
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
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  FormHelperText,
  Textarea,
  Switch,
  Checkbox,
  Grid,
  Badge,
  Stack,
  Divider,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaEye,
  FaXRay,
  FaToggleOn,
  FaToggleOff,
} from "react-icons/fa";
import { radiologyMasterAPI } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";

// Modalities list with distinct visual accents
const MODALITIES = [
  { value: "X-Ray", label: "X-Ray", bg: "#e8f0fe", color: "#1a73e8", border: "#d2e3fc" },
  { value: "MRI", label: "MRI", bg: "#f3e8ff", color: "#7e22ce", border: "#e9d5ff" },
  { value: "CT Scan", label: "CT Scan", bg: "#ccfbf1", color: "#0f766e", border: "#99f6e4" },
  { value: "Ultrasound", label: "Ultrasound", bg: "#fef3c7", color: "#b45309", border: "#fde68a" },
  { value: "PET Scan", label: "PET Scan", bg: "#fee2e2", color: "#b91c1c", border: "#fecaca" },
  { value: "Mammography", label: "Mammography", bg: "#fce7f3", color: "#be185d", border: "#fbcfe8" },
  { value: "Fluoroscopy", label: "Fluoroscopy", bg: "#e0f2fe", color: "#0369a1", border: "#bae6fd" },
  { value: "DEXA Scan", label: "DEXA Scan", bg: "#dcfce7", color: "#15803d", border: "#bbf7d0" },
  { value: "Angiography", label: "Angiography", bg: "#ffedd5", color: "#c2410c", border: "#fed7aa" },
  { value: "Nuclear Medicine", label: "Nuclear Medicine", bg: "#ede9fe", color: "#6d28d9", border: "#ddd6fe" },
];

const getModalityTheme = (modality) => {
  const found = MODALITIES.find(
    (m) => m.value.toLowerCase() === (modality || "").trim().toLowerCase()
  );
  return found || { bg: "#f1f5f9", color: "#475569", border: "#e2e8f0" };
};

const formatCurrency = (amount, currency = "INR") => {
  if (amount === undefined || amount === null || amount === "") return "—";
  const num = parseFloat(amount);
  if (isNaN(num)) return "—";
  let symbol = currency ? `${currency} ` : "₹";
  if (currency === "INR" || currency === "₹") symbol = "₹";
  else if (currency === "USD" || currency === "$") symbol = "$";
  else if (currency === "EUR" || currency === "€") symbol = "€";
  else if (currency === "GBP" || currency === "£") symbol = "£";
  return `${symbol}${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDateTime = (dateString) => {
  if (!dateString) return "—";
  return new Date(dateString).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDate = (dateString) => {
  if (!dateString) return "—";
  return new Date(dateString).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const RadiologyManagement = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const currentUserId = user?.employee_id || user?.emp_id || user?.id || 1;
  const userCurrency = user?.currency || user?.currency_code || "INR";

  // Data & State
  const [radiologyList, setRadiologyList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [taxes, setTaxes] = useState([]);

  // Search, Filters & Pagination
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [modalityFilter, setModalityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10,
  });

  // Selection for bulk actions
  const [selectedIds, setSelectedIds] = useState([]);

  // Selected procedure for View / Edit / Delete
  const [selectedProcedure, setSelectedProcedure] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  // Modals disclosure
  const {
    isOpen: isViewOpen,
    onOpen: onViewOpen,
    onClose: onViewClose,
  } = useDisclosure();
  const {
    isOpen: isFormOpen,
    onOpen: onFormOpen,
    onClose: onFormClose,
  } = useDisclosure();
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();
  const {
    isOpen: isBulkDeleteOpen,
    onOpen: onBulkDeleteOpen,
    onClose: onBulkDeleteClose,
  } = useDisclosure();

  // Delete options
  const [isPermanentDelete, setIsPermanentDelete] = useState(false);
  const cancelDeleteRef = useRef();
  const cancelBulkDeleteRef = useRef();
  const toast = useToast();

  // Form State
  const [formData, setFormData] = useState({
    service_id: "",
    modality: "",
    radiology_name: "",
    price: "",
    service_name: "",
    currency: userCurrency,
    tax_id: "",
    valid_from: new Date().toISOString().split("T")[0],
    valid_to: "",
    description: "",
    is_active: true,
  });

  // Keep currency in sync with auth context when user data loads
  useEffect(() => {
    if (userCurrency && !selectedProcedure) {
      setFormData((prev) => ({
        ...prev,
        currency: userCurrency,
      }));
    }
  }, [userCurrency, selectedProcedure]);
  const [formErrors, setFormErrors] = useState({});

  // Debounced search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Fetch list
  const fetchRadiologyData = useCallback(async () => {
    if (!hospital_id) return;
    setLoading(true);
    try {
      const params = {
        hospital_id,
        page,
        limit,
      };

      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }
      if (modalityFilter !== "all") {
        params.modality = modalityFilter;
      }
      if (statusFilter !== "all") {
        params.is_active = statusFilter === "active";
      }

      const res = await radiologyMasterAPI.getAll(params);
      if (res.data?.success) {
        setRadiologyList(res.data.data || []);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        }
      }
    } catch (error) {
      console.error("Error fetching radiology data:", error);
      toast({
        title: "Error fetching procedures",
        description:
          error.response?.data?.message || "Failed to load radiology master records",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [hospital_id, page, limit, modalityFilter, statusFilter, debouncedSearch, toast]);

  // Fetch optional taxes
  const fetchTaxes = useCallback(async () => {
    try {
      if (!hospital_id) return;
      const res = await radiologyMasterAPI.getTaxes(hospital_id);
      if (res.data?.data) {
        setTaxes(res.data.data);
      }
    } catch {
      // Non-critical, ignore if tax module not configured
    }
  }, [hospital_id]);

  useEffect(() => {
    fetchRadiologyData();
    setSelectedIds([]);
  }, [fetchRadiologyData]);

  useEffect(() => {
    fetchTaxes();
  }, [fetchTaxes]);

  // Select all or toggle single row
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const allIds = radiologyList.map((r) => r.radiology_id);
      setSelectedIds(allIds);
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // View Procedure Details
  const handleViewProcedure = async (procedureId) => {
    setModalLoading(true);
    onViewOpen();
    try {
      const res = await radiologyMasterAPI.getById(procedureId);
      if (res.data?.success) {
        setSelectedProcedure(res.data.data);
      }
    } catch (error) {
      console.error("Error loading procedure details:", error);
      toast({
        title: "Error",
        description: "Failed to load complete procedure details",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      onViewClose();
    } finally {
      setModalLoading(false);
    }
  };

  // Open Create Form
  const handleOpenCreateModal = () => {
    setSelectedProcedure(null);
    setFormData({
      service_id: "",
      modality: "",
      radiology_name: "",
      price: "",
      service_name: "",
      currency: userCurrency,
      tax_id: "",
      valid_from: new Date().toISOString().split("T")[0],
      valid_to: "",
      description: "",
      is_active: true,
    });
    setFormErrors({});
    onFormOpen();
  };

  // Open Edit Form
  const handleOpenEditModal = (procedure) => {
    setSelectedProcedure(procedure);
    setFormData({
      service_id: procedure.service_id || "",
      modality: procedure.modality || "",
      radiology_name: procedure.radiology_name || "",
      price:
        procedure.service_price !== undefined && procedure.service_price !== null
          ? procedure.service_price
          : "",
      service_name: procedure.service_name || procedure.radiology_name || "",
      currency: procedure.service_currency || userCurrency,
      tax_id: procedure.tax_id || "",
      valid_from: procedure.service_valid_from
        ? procedure.service_valid_from.split("T")[0]
        : "",
      valid_to: procedure.service_valid_to
        ? procedure.service_valid_to.split("T")[0]
        : "",
      description: procedure.description || "",
      is_active: procedure.is_active !== undefined ? procedure.is_active : true,
    });
    setFormErrors({});
    onFormOpen();
  };

  // Validate form
  const validateForm = () => {
    const errors = {};
    if (!formData.modality.trim()) {
      errors.modality = "Modality is required";
    }
    if (!formData.radiology_name.trim()) {
      errors.radiology_name = "Procedure name is required";
    }

    if (!selectedProcedure) {
      // Creation validations (Auto service creation)
      if (
        formData.price === "" ||
        formData.price === null ||
        formData.price === undefined
      ) {
        errors.price = "Price is required to create a billing service";
      } else if (isNaN(parseFloat(formData.price)) || parseFloat(formData.price) < 0) {
        errors.price = "Price must be a valid non-negative number";
      }

      if (!formData.valid_from) {
        errors.valid_from = "Valid from date is required";
      }

      if (formData.valid_to && formData.valid_from && formData.valid_to < formData.valid_from) {
        errors.valid_to = "Valid to date cannot be earlier than Valid from date";
      }
    } else {
      // Edit validations
      if (
        formData.price !== "" &&
        (isNaN(parseFloat(formData.price)) || parseFloat(formData.price) < 0)
      ) {
        errors.price = "Price must be a valid non-negative number";
      }
      if (formData.valid_to && formData.valid_from && formData.valid_to < formData.valid_from) {
        errors.valid_to = "Valid to date cannot be earlier than Valid from date";
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit Create / Edit
  const handleSaveProcedure = async () => {
    if (!validateForm()) return;

    setActionLoading(true);
    try {
      if (selectedProcedure) {
        // UPDATE record
        const updatePayload = {
          modality: formData.modality,
          radiology_name: formData.radiology_name.trim(),
          description: formData.description.trim() || null,
          is_active: formData.is_active,
          updated_by: currentUserId,
          // Linked service updates
          price: formData.price !== "" ? parseFloat(formData.price) : undefined,
          service_name: formData.service_name.trim() || formData.radiology_name.trim(),
          currency: userCurrency || formData.currency || "INR",
          tax_id: formData.tax_id ? parseInt(formData.tax_id, 10) : null,
          valid_from: formData.valid_from || null,
          valid_to: formData.valid_to || null,
        };

        const res = await radiologyMasterAPI.update(
          selectedProcedure.radiology_id,
          updatePayload
        );

        if (res.data?.success) {
          toast({
            title: "Procedure updated",
            description: "Radiology procedure and service item updated successfully",
            status: "success",
            duration: 3000,
            isClosable: true,
          });
          onFormClose();
          fetchRadiologyData();
        }
      } else {
        // CREATE record (auto-create linked service)
        const createPayload = {
          modality: formData.modality,
          radiology_name: formData.radiology_name.trim(),
          hospital_id,
          description: formData.description.trim() || null,
          is_active: formData.is_active,
          created_by: currentUserId,
          price: parseFloat(formData.price),
          service_name: formData.service_name.trim() || formData.radiology_name.trim(),
          currency: userCurrency || "INR",
          valid_from: formData.valid_from || new Date().toISOString().split("T")[0],
          valid_to: formData.valid_to || null,
        };

        if (formData.tax_id) {
          createPayload.tax_id = parseInt(formData.tax_id, 10);
        }

        const res = await radiologyMasterAPI.create(createPayload);
        if (res.data?.success) {
          toast({
            title: "Procedure added",
            description: "New radiology procedure and service item created",
            status: "success",
            duration: 3000,
            isClosable: true,
          });
          onFormClose();
          fetchRadiologyData();
        }
      }
    } catch (error) {
      console.error("Save procedure error:", error);
      toast({
        title: "Action failed",
        description:
          error.response?.data?.message || "Failed to save radiology procedure",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle active/inactive status
  const handleToggleStatus = async (procedureId) => {
    try {
      const res = await radiologyMasterAPI.toggleStatus(procedureId, {
        updated_by: currentUserId,
      });

      if (res.data?.success) {
        const updatedStatus = res.data.data?.is_active;
        setRadiologyList((prev) =>
          prev.map((r) =>
            r.radiology_id === procedureId ? { ...r, is_active: updatedStatus } : r
          )
        );
        toast({
          title: updatedStatus ? "Procedure activated" : "Procedure deactivated",
          status: "success",
          duration: 2500,
          isClosable: true,
        });
      }
    } catch (error) {
      console.error("Error toggling status:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to toggle status",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Open Delete confirmation
  const handleConfirmDelete = (procedure) => {
    setSelectedProcedure(procedure);
    setIsPermanentDelete(false);
    onDeleteOpen();
  };

  // Perform Delete (Soft or Permanent)
  const handleDeleteProcedure = async () => {
    if (!selectedProcedure) return;
    setActionLoading(true);

    try {
      if (isPermanentDelete) {
        // Hard delete
        await radiologyMasterAPI.permanentDelete(selectedProcedure.radiology_id);
        toast({
          title: "Procedure permanently deleted",
          description: "Record has been permanently removed from database.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        // Soft delete (deactivate)
        await radiologyMasterAPI.delete(selectedProcedure.radiology_id, {
          updated_by: currentUserId,
        });
        toast({
          title: "Procedure removed",
          description: "Record deactivated successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      onDeleteClose();
      fetchRadiologyData();
    } catch (error) {
      console.error("Delete error:", error);
      toast({
        title: "Delete failed",
        description:
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Could not delete this radiology record",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setActionLoading(false);
      setSelectedProcedure(null);
    }
  };

  // Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setActionLoading(true);

    try {
      const res = await radiologyMasterAPI.bulkDelete({
        ids: selectedIds,
        updated_by: currentUserId,
      });

      toast({
        title: "Batch operation complete",
        description:
          res.data?.message || `${selectedIds.length} procedures deactivated successfully`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      setSelectedIds([]);
      onBulkDeleteClose();
      fetchRadiologyData();
    } catch (error) {
      console.error("Bulk delete error:", error);
      toast({
        title: "Bulk delete failed",
        description: error.response?.data?.message || "Failed to delete selected records",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setActionLoading(false);
    }
  };

  const isAllSelected =
    radiologyList.length > 0 && selectedIds.length === radiologyList.length;

  return (
    <Box>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Radiology Master
            </Heading>
            <Flex
              bg="#e8f0fe"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                {pagination.totalItems}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Manage imaging modalities, scan procedures, and service billing pricing
          </Text>
        </Box>

        <HStack spacing="10px">
          {selectedIds.length > 0 && (
            <Button
              bg="#fef2f2"
              color="#dc2626"
              size="sm"
              h="32px"
              px="12px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              leftIcon={<FaTrash fontSize="10px" />}
              _hover={{ bg: "#fee2e2" }}
              onClick={onBulkDeleteOpen}
            >
              Deactivate ({selectedIds.length})
            </Button>
          )}

          <Button
            bg="#1a73e8"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaPlus fontSize="10px" />}
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            transition="background 0.1s"
            onClick={handleOpenCreateModal}
          >
            New Procedure
          </Button>
        </HStack>
      </Flex>

      {/* ── Search + Filters Toolbar ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
        wrap={{ base: "wrap", md: "nowrap" }}
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by procedure name, modality, or service…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#2c3e50"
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
            bg="#e8ecf1"
            color="#7f8c9b"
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

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Modality Filter */}
        <Select
          size="xs"
          w="140px"
          h="28px"
          fontSize="12px"
          color="#2c3e50"
          borderRadius="6px"
          borderColor="#e8ecf1"
          value={modalityFilter}
          onChange={(e) => {
            setModalityFilter(e.target.value);
            setPage(1);
          }}
          flexShrink={0}
        >
          <option value="all">All Modalities</option>
          {MODALITIES.map((mod) => (
            <option key={mod.value} value={mod.value}>
              {mod.label}
            </option>
          ))}
        </Select>

        {/* Status Filter */}
        <Select
          size="xs"
          w="115px"
          h="28px"
          fontSize="12px"
          color="#2c3e50"
          borderRadius="6px"
          borderColor="#e8ecf1"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          flexShrink={0}
        >
          <option value="all">All Status</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          {radiologyList.length} of {pagination.totalItems}
        </Text>
      </Flex>

      {/* ── Table / Loading / Empty State ── */}
      {loading ? (
        <Flex justify="center" align="center" h="400px">
          <VStack spacing={3}>
            <Box
              w="24px"
              h="24px"
              border="2.5px solid #e8ecf1"
              borderTopColor="#1a73e8"
              borderRadius="50%"
              animation="spin 0.6s linear infinite"
              sx={{
                "@keyframes spin": { to: { transform: "rotate(360deg)" } },
              }}
            />
            <Text fontSize="12px" color="#7f8c9b">
              Loading radiology records…
            </Text>
          </VStack>
        </Flex>
      ) : radiologyList.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          overflow="hidden"
        >
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th w="36px" pl="14px" pr="6px" py="10px" borderBottom="1px solid #e8ecf1">
                  <Checkbox
                    size="sm"
                    colorScheme="blue"
                    isChecked={isAllSelected}
                    isIndeterminate={
                      selectedIds.length > 0 && selectedIds.length < radiologyList.length
                    }
                    onChange={handleSelectAll}
                  />
                </Th>
                <Th
                  py="10px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Procedure Name
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Modality
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Billing Service & Price
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Description
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Status
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                  w="120px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {radiologyList.map((record) => {
                const theme = getModalityTheme(record.modality);
                const isChecked = selectedIds.includes(record.radiology_id);

                return (
                  <Tr
                    key={record.radiology_id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    bg={isChecked ? "#f8faff" : "white"}
                    onClick={() => handleViewProcedure(record.radiology_id)}
                  >
                    {/* Checkbox */}
                    <Td
                      pl="14px"
                      pr="6px"
                      py="10px"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleSelectRow(record.radiology_id);
                      }}
                    >
                      <Checkbox
                        size="sm"
                        colorScheme="blue"
                        isChecked={isChecked}
                        onChange={() => handleToggleSelectRow(record.radiology_id)}
                      />
                    </Td>

                    {/* Procedure Name */}
                    <Td py="10px">
                      <HStack spacing="10px">
                        <Box
                          w="28px"
                          h="28px"
                          borderRadius="6px"
                          bg={theme.bg}
                          color={theme.color}
                          display="flex"
                          alignItems="center"
                          justifyContent="center"
                          flexShrink={0}
                        >
                          <Icon as={FaXRay} fontSize="12px" />
                        </Box>
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                          >
                            {record.radiology_name}
                          </Text>
                          <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                            ID #{record.radiology_id}
                            {record.service_id ? ` • Svc #${record.service_id}` : ""}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Modality */}
                    <Td py="10px">
                      <Flex
                        bg={theme.bg}
                        border={`1px solid ${theme.border}`}
                        borderRadius="4px"
                        px="8px"
                        py="2px"
                        display="inline-flex"
                        align="center"
                      >
                        <Text fontSize="11px" fontWeight="600" color={theme.color}>
                          {record.modality}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Billing Service & Price */}
                    <Td py="10px">
                      <HStack spacing="6px" wrap="wrap">
                        <Flex
                          bg="#f0fdf4"
                          border="1px solid #bbf7d0"
                          borderRadius="4px"
                          px="7px"
                          py="2px"
                          align="center"
                          gap="4px"
                        >
                          <Text fontSize="11.5px" fontWeight="600" color="#15803d">
                            {formatCurrency(record.service_price, record.service_currency || userCurrency)}
                          </Text>
                        </Flex>
                        {record.tax_percent !== undefined && record.tax_percent !== null && (
                          <Badge
                            bg="#f8fafc"
                            border="1px solid #e2e8f0"
                            color="#475569"
                            fontSize="9.5px"
                            fontWeight="500"
                            px="5px"
                            py="1px"
                            borderRadius="4px"
                          >
                            Tax: {record.tax_percent}%
                          </Badge>
                        )}
                      </HStack>
                      {record.service_name && record.service_name !== record.radiology_name && (
                        <Text fontSize="11px" color="#7f8c9b" mt="2px" noOfLines={1}>
                          {record.service_name}
                        </Text>
                      )}
                      {record.service_valid_from && (
                        <Text fontSize="10.5px" color="#94a3b8" mt="1px">
                          Valid: {formatDate(record.service_valid_from)}
                          {record.service_valid_to ? ` – ${formatDate(record.service_valid_to)}` : " onwards"}
                        </Text>
                      )}
                    </Td>

                    {/* Description */}
                    <Td py="10px" maxW="240px">
                      <Text fontSize="11.5px" color="#5f6b7a" noOfLines={1} lineHeight="1.3">
                        {record.description || "—"}
                      </Text>
                    </Td>

                    {/* Status */}
                    <Td py="10px">
                      <Flex align="center" gap="5px">
                        <Box
                          w="5px"
                          h="5px"
                          borderRadius="50%"
                          bg={record.is_active ? "#27ae60" : "#b0b8c4"}
                        />
                        <Text
                          fontSize="11px"
                          fontWeight="500"
                          color={record.is_active ? "#27ae60" : "#7f8c9b"}
                        >
                          {record.is_active ? "Active" : "Inactive"}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Actions */}
                    <Td py="10px" onClick={(e) => e.stopPropagation()}>
                      <HStack spacing="2px" justify="center">
                        <Tooltip label="View Details" hasArrow placement="top">
                          <IconButton
                            icon={<FaEye fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                            onClick={() => handleViewProcedure(record.radiology_id)}
                            aria-label="View"
                          />
                        </Tooltip>

                        <Tooltip label="Edit Procedure" hasArrow placement="top">
                          <IconButton
                            icon={<FaEdit fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#fef3c7", color: "#d97706" }}
                            onClick={() => handleOpenEditModal(record)}
                            aria-label="Edit"
                          />
                        </Tooltip>

                        <Tooltip
                          label={record.is_active ? "Deactivate" : "Activate"}
                          hasArrow
                          placement="top"
                        >
                          <IconButton
                            icon={
                              record.is_active ? (
                                <FaToggleOn fontSize="13px" color="#27ae60" />
                              ) : (
                                <FaToggleOff fontSize="13px" color="#94a3b8" />
                              )
                            }
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            borderRadius="6px"
                            _hover={{ bg: "#f1f5f9" }}
                            onClick={() => handleToggleStatus(record.radiology_id)}
                            aria-label="Toggle Status"
                          />
                        </Tooltip>

                        <Tooltip label="Delete" hasArrow placement="top">
                          <IconButton
                            icon={<FaTrash fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                            onClick={() => handleConfirmDelete(record)}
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

          {/* ── Table Pagination ── */}
          <Flex
            justify="space-between"
            align="center"
            px="16px"
            py="12px"
            borderTop="1px solid #e8ecf1"
            bg="#fafbfc"
          >
            <HStack spacing="12px">
              <Text fontSize="11.5px" color="#7f8c9b">
                Showing {(page - 1) * limit + 1}–
                {Math.min(page * limit, pagination.totalItems)} of {pagination.totalItems}{" "}
                procedures
              </Text>

              <HStack spacing="4px">
                <Text fontSize="11px" color="#7f8c9b">
                  Rows:
                </Text>
                <Select
                  size="xs"
                  w="65px"
                  h="24px"
                  fontSize="11px"
                  borderRadius="4px"
                  borderColor="#e8ecf1"
                  bg="white"
                  value={limit}
                  onChange={(e) => {
                    setLimit(parseInt(e.target.value, 10));
                    setPage(1);
                  }}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </Select>
              </HStack>
            </HStack>

            <HStack spacing="6px">
              <Button
                size="xs"
                h="26px"
                px="10px"
                borderRadius="6px"
                fontSize="11.5px"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                isDisabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                _hover={{ bg: "#f5f7fa" }}
              >
                Previous
              </Button>
              <Text fontSize="11.5px" fontWeight="500" color="#2c3e50" px="6px">
                {page} / {pagination.totalPages || 1}
              </Text>
              <Button
                size="xs"
                h="26px"
                px="10px"
                borderRadius="6px"
                fontSize="11.5px"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                isDisabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                _hover={{ bg: "#f5f7fa" }}
              >
                Next
              </Button>
            </HStack>
          </Flex>
        </Box>
      ) : (
        /* ── Empty State ── */
        <Flex
          justify="center"
          align="center"
          py="80px"
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #e8ecf1"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaXRay} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {debouncedSearch || modalityFilter !== "all" || statusFilter !== "all"
                ? "No procedures match your filter criteria"
                : "No radiology procedures configured"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {debouncedSearch || modalityFilter !== "all" || statusFilter !== "all"
                ? "Try adjusting your search terms or filters"
                : "Add your first procedure to enable orders and billing"}
            </Text>
            {!debouncedSearch && modalityFilter === "all" && statusFilter === "all" && (
              <Button
                bg="#1a73e8"
                color="white"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                leftIcon={<FaPlus fontSize="10px" />}
                _hover={{ bg: "#1557b0" }}
                mt="8px"
                onClick={handleOpenCreateModal}
              >
                New Procedure
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── View Procedure Modal (Matches Patients DialogModal style) ── */}
      <Modal isOpen={isViewOpen} onClose={onViewClose} isCentered size="xl">
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #e8ecf1"
          maxW="680px"
          w="calc(100% - 48px)"
          overflow="hidden"
        >
          {modalLoading || !selectedProcedure ? (
            <Flex justify="center" align="center" h="300px">
              <VStack spacing={3}>
                <Box
                  w="24px"
                  h="24px"
                  border="2.5px solid #e8ecf1"
                  borderTopColor="#1a73e8"
                  borderRadius="50%"
                  animation="spin 0.6s linear infinite"
                  sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }}
                />
                <Text fontSize="12px" color="#7f8c9b">
                  Loading details…
                </Text>
              </VStack>
            </Flex>
          ) : (
            <>
              {/* Modal Header */}
              <Flex
                px="24px"
                py="16px"
                borderBottom="1px solid #e8ecf1"
                align="center"
                gap="14px"
              >
                <Box
                  w="36px"
                  h="36px"
                  borderRadius="8px"
                  bg={getModalityTheme(selectedProcedure.modality).bg}
                  color={getModalityTheme(selectedProcedure.modality).color}
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  flexShrink={0}
                >
                  <Icon as={FaXRay} fontSize="16px" />
                </Box>

                <Box flex="1" minW="0">
                  <Text
                    fontSize="16px"
                    fontWeight="600"
                    color="#2c3e50"
                    lineHeight="1.3"
                    noOfLines={1}
                  >
                    {selectedProcedure.radiology_name}
                  </Text>
                  <Text fontSize="12px" color="#7f8c9b" lineHeight="1.3" mt="2px">
                    Modality: {selectedProcedure.modality} • ID #{selectedProcedure.radiology_id}
                  </Text>
                </Box>

                <Flex align="center" gap="5px" flexShrink={0}>
                  <Box
                    w="6px"
                    h="6px"
                    borderRadius="50%"
                    bg={selectedProcedure.is_active ? "#27ae60" : "#b0b8c4"}
                  />
                  <Text fontSize="11px" color="#7f8c9b">
                    {selectedProcedure.is_active ? "Active" : "Inactive"}
                  </Text>
                </Flex>

                <ModalCloseButton
                  position="static"
                  size="sm"
                  w="28px"
                  h="28px"
                  ml="8px"
                  color="#7f8c9b"
                  borderRadius="6px"
                  _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
                />
              </Flex>

              {/* Modal Body */}
              <Box px="24px" py="20px" maxH="calc(80vh - 120px)" overflowY="auto">
                <VStack spacing="20px" align="stretch">
                  {/* Summary Metric Ribbon */}
                  <Flex
                    gap="20px"
                    px="16px"
                    py="12px"
                    bg="#f8f9fb"
                    borderRadius="8px"
                    border="1px solid #e8ecf1"
                    align="center"
                    wrap="wrap"
                  >
                    <Flex align="center" gap="6px">
                      <Text
                        fontSize="10px"
                        color="#b0b8c4"
                        fontWeight="600"
                        textTransform="uppercase"
                        letterSpacing="0.04em"
                      >
                        Standard Price
                      </Text>
                      <Text fontSize="13px" color="#15803d" fontWeight="600">
                        {formatCurrency(
                          selectedProcedure.service_price,
                          selectedProcedure.service_currency || userCurrency
                        )}
                      </Text>
                    </Flex>

                    <Flex align="center" gap="6px">
                      <Text
                        fontSize="10px"
                        color="#b0b8c4"
                        fontWeight="600"
                        textTransform="uppercase"
                        letterSpacing="0.04em"
                      >
                        Service Item
                      </Text>
                      <Text fontSize="12.5px" color="#2c3e50" fontWeight="500">
                        {selectedProcedure.service_name || selectedProcedure.radiology_name}
                      </Text>
                    </Flex>

                    <Flex align="center" gap="6px">
                      <Text
                        fontSize="10px"
                        color="#b0b8c4"
                        fontWeight="600"
                        textTransform="uppercase"
                        letterSpacing="0.04em"
                      >
                        Category
                      </Text>
                      <Text fontSize="12.5px" color="#2c3e50" fontWeight="500">
                        {selectedProcedure.service_type || "radiology"}
                      </Text>
                    </Flex>
                  </Flex>

                  {/* Two-column layout matching Patients DialogModal */}
                  <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="24px">
                    {/* Left Column: Procedure Specs */}
                    <Box>
                      <Text
                        fontSize="10px"
                        fontWeight="600"
                        color="#b0b8c4"
                        textTransform="uppercase"
                        letterSpacing="0.08em"
                        mb="8px"
                        pb="8px"
                        borderBottom="1px solid #e8ecf1"
                      >
                        Procedure Specifications
                      </Text>

                      <VStack spacing="0" align="stretch">
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Procedure Name
                          </Text>
                          <Text fontSize="12.5px" color="#2c3e50" fontWeight="500">
                            {selectedProcedure.radiology_name}
                          </Text>
                        </Flex>

                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Modality
                          </Text>
                          <Text fontSize="12.5px" color="#2c3e50" fontWeight="500">
                            {selectedProcedure.modality}
                          </Text>
                        </Flex>

                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Procedure ID
                          </Text>
                          <Text fontSize="12.5px" color="#2c3e50">
                            #{selectedProcedure.radiology_id}
                          </Text>
                        </Flex>

                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Hospital
                          </Text>
                          <Text fontSize="12.5px" color="#2c3e50">
                            {selectedProcedure.hospital_name || `ID #${selectedProcedure.hospital_id}`}
                          </Text>
                        </Flex>
                      </VStack>
                    </Box>

                    {/* Right Column: Billing Integration */}
                    <Box>
                      <Text
                        fontSize="10px"
                        fontWeight="600"
                        color="#b0b8c4"
                        textTransform="uppercase"
                        letterSpacing="0.08em"
                        mb="8px"
                        pb="8px"
                        borderBottom="1px solid #e8ecf1"
                      >
                        Service & Billing
                      </Text>

                      <VStack spacing="0" align="stretch">
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Service ID
                          </Text>
                          <Text fontSize="12.5px" color="#2c3e50">
                            {selectedProcedure.service_id ? `#${selectedProcedure.service_id}` : "—"}
                          </Text>
                        </Flex>

                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Price
                          </Text>
                          <Text fontSize="12.5px" color="#15803d" fontWeight="600">
                            {formatCurrency(
                              selectedProcedure.service_price,
                              selectedProcedure.service_currency || userCurrency
                            )}
                          </Text>
                        </Flex>

                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Currency
                          </Text>
                          <Text fontSize="12.5px" color="#2c3e50">
                            {selectedProcedure.service_currency || userCurrency}
                          </Text>
                        </Flex>

                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Applicable Tax
                          </Text>
                          <Text fontSize="12.5px" color="#2c3e50">
                            {selectedProcedure.tax_name
                              ? `${selectedProcedure.tax_name} (${selectedProcedure.tax_percent}%)`
                              : "None (Exempt)"}
                          </Text>
                        </Flex>

                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Valid From
                          </Text>
                          <Text fontSize="12.5px" color="#2c3e50">
                            {formatDate(selectedProcedure.service_valid_from)}
                          </Text>
                        </Flex>

                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Valid To
                          </Text>
                          <Text fontSize="12.5px" color="#2c3e50">
                            {selectedProcedure.service_valid_to
                              ? formatDate(selectedProcedure.service_valid_to)
                              : "Ongoing / Open"}
                          </Text>
                        </Flex>

                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" color="#7f8c9b">
                            Billing Status
                          </Text>
                          <Text fontSize="12.5px" color="#15803d" fontWeight="500">
                            {selectedProcedure.service_id ? "Mapped & Ready" : "Unmapped"}
                          </Text>
                        </Flex>
                      </VStack>
                    </Box>
                  </Grid>

                  {/* Description Section */}
                  <Box>
                    <Text
                      fontSize="10px"
                      fontWeight="600"
                      color="#b0b8c4"
                      textTransform="uppercase"
                      letterSpacing="0.08em"
                      mb="8px"
                      pb="8px"
                      borderBottom="1px solid #e8ecf1"
                    >
                      Description & Clinical Instructions
                    </Text>
                    <Box
                      p="12px"
                      bg="#f8f9fb"
                      borderRadius="6px"
                      border="1px solid #e8ecf1"
                    >
                      <Text fontSize="12px" color="#475569" lineHeight="1.5">
                        {selectedProcedure.description || "No specific instructions or description provided for this procedure."}
                      </Text>
                    </Box>
                  </Box>

                  {/* Audit Trail */}
                  <Box>
                    <Text
                      fontSize="10px"
                      fontWeight="600"
                      color="#b0b8c4"
                      textTransform="uppercase"
                      letterSpacing="0.08em"
                      mb="8px"
                      pb="8px"
                      borderBottom="1px solid #e8ecf1"
                    >
                      Audit Trail
                    </Text>

                    <Grid templateColumns="1fr 1fr" gap="16px">
                      <Flex justify="space-between" py="6px" borderBottom="1px solid #f0f2f5">
                        <Text fontSize="11.5px" color="#7f8c9b">
                          Created By
                        </Text>
                        <Text fontSize="12px" color="#2c3e50">
                          {selectedProcedure.created_by_name || (selectedProcedure.created_by ? `Emp #${selectedProcedure.created_by}` : "System")}
                        </Text>
                      </Flex>

                      <Flex justify="space-between" py="6px" borderBottom="1px solid #f0f2f5">
                        <Text fontSize="11.5px" color="#7f8c9b">
                          Created At
                        </Text>
                        <Text fontSize="12px" color="#2c3e50">
                          {formatDateTime(selectedProcedure.created_at)}
                        </Text>
                      </Flex>

                      {selectedProcedure.updated_at && (
                        <>
                          <Flex justify="space-between" py="6px" borderBottom="1px solid #f0f2f5">
                            <Text fontSize="11.5px" color="#7f8c9b">
                              Updated By
                            </Text>
                            <Text fontSize="12px" color="#2c3e50">
                              {selectedProcedure.updated_by_name || (selectedProcedure.updated_by ? `Emp #${selectedProcedure.updated_by}` : "—")}
                            </Text>
                          </Flex>

                          <Flex justify="space-between" py="6px" borderBottom="1px solid #f0f2f5">
                            <Text fontSize="11.5px" color="#7f8c9b">
                              Updated At
                            </Text>
                            <Text fontSize="12px" color="#2c3e50">
                              {formatDateTime(selectedProcedure.updated_at)}
                            </Text>
                          </Flex>
                        </>
                      )}
                    </Grid>
                  </Box>
                </VStack>
              </Box>

              {/* Modal Footer */}
              <Flex
                px="24px"
                py="14px"
                borderTop="1px solid #e8ecf1"
                justify="flex-end"
                gap="10px"
              >
                <Button
                  variant="outline"
                  onClick={onViewClose}
                  size="sm"
                  h="32px"
                  px="16px"
                  borderRadius="6px"
                  fontSize="12px"
                  fontWeight="500"
                  borderColor="#d0d5dd"
                  color="#5f6b7a"
                  _hover={{ bg: "#f5f7fa" }}
                >
                  Close
                </Button>
                <Button
                  bg="#1a73e8"
                  color="white"
                  size="sm"
                  h="32px"
                  px="16px"
                  borderRadius="6px"
                  fontSize="12px"
                  fontWeight="500"
                  leftIcon={<FaEdit fontSize="10px" />}
                  _hover={{ bg: "#1557b0" }}
                  _active={{ bg: "#0d47a1" }}
                  onClick={() => {
                    onViewClose();
                    handleOpenEditModal(selectedProcedure);
                  }}
                >
                  Edit Procedure
                </Button>
              </Flex>
            </>
          )}
        </ModalContent>
      </Modal>

      {/* ── Add / Edit Procedure Modal ── */}
      <Modal isOpen={isFormOpen} onClose={onFormClose} isCentered size="lg">
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #e8ecf1"
          maxW="560px"
          w="calc(100% - 48px)"
          overflow="hidden"
        >
          <ModalHeader
            px="24px"
            py="16px"
            borderBottom="1px solid #e8ecf1"
            fontSize="15px"
            fontWeight="600"
            color="#2c3e50"
          >
            {selectedProcedure ? "Edit Radiology Procedure" : "New Radiology Procedure"}
          </ModalHeader>
          <ModalCloseButton
            top="14px"
            right="18px"
            size="sm"
            color="#7f8c9b"
            _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
          />

          <ModalBody px="24px" py="20px">
            <VStack spacing="14px" align="stretch">
              {/* Modality */}
              <FormControl isRequired isInvalid={!!formErrors.modality}>
                <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                  Imaging Modality
                </FormLabel>
                <Select
                  placeholder="Select modality (e.g. X-Ray, MRI, CT Scan)"
                  value={formData.modality}
                  onChange={(e) => {
                    setFormData({ ...formData, modality: e.target.value });
                    if (formErrors.modality) setFormErrors({ ...formErrors, modality: null });
                  }}
                  fontSize="12.5px"
                  h="36px"
                  borderRadius="6px"
                  borderColor="#d0d5dd"
                  _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                >
                  {MODALITIES.map((mod) => (
                    <option key={mod.value} value={mod.value}>
                      {mod.label}
                    </option>
                  ))}
                </Select>
                {formErrors.modality && (
                  <Text fontSize="11px" color="#dc2626" mt="4px">
                    {formErrors.modality}
                  </Text>
                )}
              </FormControl>

              {/* Procedure Name */}
              <FormControl isRequired isInvalid={!!formErrors.radiology_name}>
                <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                  Procedure / Scan Name
                </FormLabel>
                <Input
                  placeholder="e.g. Chest X-Ray PA View, MRI Brain Plain"
                  value={formData.radiology_name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData({
                      ...formData,
                      radiology_name: val,
                      // Auto-fill service_name if not customized
                      service_name:
                        formData.service_name === formData.radiology_name || !formData.service_name
                          ? val
                          : formData.service_name,
                    });
                    if (formErrors.radiology_name)
                      setFormErrors({ ...formErrors, radiology_name: null });
                  }}
                  fontSize="12.5px"
                  h="36px"
                  borderRadius="6px"
                  borderColor="#d0d5dd"
                  _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                />
                {formErrors.radiology_name && (
                  <Text fontSize="11px" color="#dc2626" mt="4px">
                    {formErrors.radiology_name}
                  </Text>
                )}
              </FormControl>

              {/* ── Billing Service Configuration (Auto-Created) ── */}
              {!selectedProcedure ? (
                <Box
                  p="14px"
                  bg="#f8fafc"
                  borderRadius="8px"
                  border="1px solid #e2e8f0"
                >
                  <Flex justify="space-between" align="center" mb="12px">
                    <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                      Billing Service Configuration
                    </Text>
                    <Badge colorScheme="blue" fontSize="10px" px="6px" py="1px" borderRadius="4px">
                      Auto-Created Service
                    </Badge>
                  </Flex>

                  <VStack spacing="12px" align="stretch">
                    {/* Price (Currency from Auth Context) */}
                    <FormControl isRequired isInvalid={!!formErrors.price}>
                      <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                        Service Price ({userCurrency})
                      </FormLabel>
                      <InputGroup>
                        <InputLeftAddon
                          h="36px"
                          fontSize="12px"
                          fontWeight="600"
                          bg="#f8fafc"
                          color="#475569"
                          borderColor="#d0d5dd"
                        >
                          {userCurrency}
                        </InputLeftAddon>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          value={formData.price}
                          onChange={(e) => {
                            setFormData({ ...formData, price: e.target.value });
                            if (formErrors.price) setFormErrors({ ...formErrors, price: null });
                          }}
                          fontSize="12.5px"
                          h="36px"
                          borderRadius="0 6px 6px 0"
                          borderColor="#d0d5dd"
                          _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        />
                      </InputGroup>
                      {formErrors.price && (
                        <Text fontSize="11px" color="#dc2626" mt="4px">
                          {formErrors.price}
                        </Text>
                      )}
                    </FormControl>

                    {/* Invoice Service Name & Applicable Tax */}
                    <Grid templateColumns={taxes.length > 0 ? "3fr 2fr" : "1fr"} gap="12px">
                      <FormControl>
                        <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                          Invoice Service Name
                        </FormLabel>
                        <Input
                          placeholder="Defaults to procedure name"
                          value={formData.service_name}
                          onChange={(e) =>
                            setFormData({ ...formData, service_name: e.target.value })
                          }
                          fontSize="12.5px"
                          h="36px"
                          borderRadius="6px"
                          borderColor="#d0d5dd"
                          _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        />
                      </FormControl>

                      {taxes.length > 0 && (
                        <FormControl>
                          <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                            Applicable Tax
                          </FormLabel>
                          <Select
                            placeholder="None (Exempt)"
                            value={formData.tax_id}
                            onChange={(e) => setFormData({ ...formData, tax_id: e.target.value })}
                            fontSize="12.5px"
                            h="36px"
                            borderRadius="6px"
                            borderColor="#d0d5dd"
                            _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                          >
                            {taxes.map((t) => (
                              <option key={t.tax_id} value={t.tax_id}>
                                {t.tax_name} ({t.tax_percent}%)
                              </option>
                            ))}
                          </Select>
                        </FormControl>
                      )}
                    </Grid>

                    {/* Validity Period: Valid From & Valid To */}
                    <Grid templateColumns="1fr 1fr" gap="12px">
                      <FormControl isRequired isInvalid={!!formErrors.valid_from}>
                        <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                          Valid From
                        </FormLabel>
                        <Input
                          type="date"
                          value={formData.valid_from}
                          onChange={(e) => {
                            setFormData({ ...formData, valid_from: e.target.value });
                            if (formErrors.valid_from)
                              setFormErrors({ ...formErrors, valid_from: null });
                          }}
                          fontSize="12.5px"
                          h="36px"
                          borderRadius="6px"
                          borderColor="#d0d5dd"
                          _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        />
                        {formErrors.valid_from && (
                          <Text fontSize="11px" color="#dc2626" mt="4px">
                            {formErrors.valid_from}
                          </Text>
                        )}
                      </FormControl>

                      <FormControl isInvalid={!!formErrors.valid_to}>
                        <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                          Valid To (Optional)
                        </FormLabel>
                        <Input
                          type="date"
                          min={formData.valid_from || undefined}
                          value={formData.valid_to}
                          onChange={(e) => {
                            setFormData({ ...formData, valid_to: e.target.value });
                            if (formErrors.valid_to)
                              setFormErrors({ ...formErrors, valid_to: null });
                          }}
                          fontSize="12.5px"
                          h="36px"
                          borderRadius="6px"
                          borderColor="#d0d5dd"
                          _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        />
                        {formErrors.valid_to && (
                          <Text fontSize="11px" color="#dc2626" mt="4px">
                            {formErrors.valid_to}
                          </Text>
                        )}
                      </FormControl>
                    </Grid>
                  </VStack>
                </Box>
              ) : (
                <Box
                  p="14px"
                  bg="#f8fafc"
                  borderRadius="8px"
                  border="1px solid #e2e8f0"
                >
                  <Flex justify="space-between" align="center" mb="12px">
                    <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                      Linked Billing Service Details
                    </Text>
                    {formData.service_id && (
                      <Badge colorScheme="blue" fontSize="10.5px" px="6px" py="1px" borderRadius="4px">
                        Service ID: #{formData.service_id}
                      </Badge>
                    )}
                  </Flex>

                  <VStack spacing="12px" align="stretch">
                    {/* Price (Currency from Auth Context) */}
                    <FormControl isInvalid={!!formErrors.price}>
                      <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                        Price ({userCurrency})
                      </FormLabel>
                      <InputGroup>
                        <InputLeftAddon
                          h="36px"
                          fontSize="12px"
                          fontWeight="600"
                          bg="#f8fafc"
                          color="#475569"
                          borderColor="#d0d5dd"
                        >
                          {userCurrency}
                        </InputLeftAddon>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          value={formData.price}
                          onChange={(e) => {
                            setFormData({ ...formData, price: e.target.value });
                            if (formErrors.price) setFormErrors({ ...formErrors, price: null });
                          }}
                          fontSize="12.5px"
                          h="36px"
                          borderRadius="0 6px 6px 0"
                          borderColor="#d0d5dd"
                          _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        />
                      </InputGroup>
                      {formErrors.price && (
                        <Text fontSize="11px" color="#dc2626" mt="4px">
                          {formErrors.price}
                        </Text>
                      )}
                    </FormControl>

                    {/* Tax Selection */}
                    {taxes.length > 0 && (
                      <FormControl>
                        <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                          Applicable Tax
                        </FormLabel>
                        <Select
                          placeholder="None (Exempt)"
                          value={formData.tax_id}
                          onChange={(e) => setFormData({ ...formData, tax_id: e.target.value })}
                          fontSize="12.5px"
                          h="36px"
                          borderRadius="6px"
                          borderColor="#d0d5dd"
                          _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        >
                          {taxes.map((t) => (
                            <option key={t.tax_id} value={t.tax_id}>
                              {t.tax_name} ({t.tax_percent}%)
                            </option>
                          ))}
                        </Select>
                      </FormControl>
                    )}

                    {/* Validity Period */}
                    <Grid templateColumns="1fr 1fr" gap="12px">
                      <FormControl>
                        <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                          Valid From
                        </FormLabel>
                        <Input
                          type="date"
                          value={formData.valid_from}
                          onChange={(e) => setFormData({ ...formData, valid_from: e.target.value })}
                          fontSize="12.5px"
                          h="36px"
                          borderRadius="6px"
                          borderColor="#d0d5dd"
                          _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        />
                      </FormControl>

                      <FormControl isInvalid={!!formErrors.valid_to}>
                        <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                          Valid To
                        </FormLabel>
                        <Input
                          type="date"
                          min={formData.valid_from || undefined}
                          value={formData.valid_to}
                          onChange={(e) => {
                            setFormData({ ...formData, valid_to: e.target.value });
                            if (formErrors.valid_to) setFormErrors({ ...formErrors, valid_to: null });
                          }}
                          fontSize="12.5px"
                          h="36px"
                          borderRadius="6px"
                          borderColor="#d0d5dd"
                          _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                        />
                        {formErrors.valid_to && (
                          <Text fontSize="11px" color="#dc2626" mt="4px">
                            {formErrors.valid_to}
                          </Text>
                        )}
                      </FormControl>
                    </Grid>
                  </VStack>
                </Box>
              )}

              {/* Description */}
              <FormControl>
                <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                  Clinical Description & Preparation Notes
                </FormLabel>
                <Textarea
                  placeholder="e.g. Fasting 4 hours required, remove metallic items..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  fontSize="12.5px"
                  borderRadius="6px"
                  borderColor="#d0d5dd"
                  rows={3}
                  _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                />
              </FormControl>

              {/* Active Switch */}
              <Flex align="center" justify="space-between" pt="4px">
                <Box>
                  <Text fontSize="12.5px" fontWeight="500" color="#2c3e50">
                    Active Status
                  </Text>
                  <Text fontSize="11px" color="#7f8c9b">
                    Enable procedure for doctor orders and billing selection
                  </Text>
                </Box>
                <Switch
                  isChecked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  colorScheme="blue"
                  size="md"
                />
              </Flex>
            </VStack>
          </ModalBody>

          <ModalFooter
            px="24px"
            py="14px"
            borderTop="1px solid #e8ecf1"
            gap="10px"
          >
            <Button
              variant="outline"
              onClick={onFormClose}
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              _hover={{ bg: "#f5f7fa" }}
            >
              Cancel
            </Button>
            <Button
              bg="#1a73e8"
              color="white"
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#1557b0" }}
              _active={{ bg: "#0d47a1" }}
              isLoading={actionLoading}
              onClick={handleSaveProcedure}
            >
              {selectedProcedure ? "Update Procedure" : "Create Procedure"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Delete Confirmation Dialog (Exact Patients style) ── */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelDeleteRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay bg="blackAlpha.200">
          <AlertDialogContent
            borderRadius="10px"
            boxShadow="0 8px 32px rgba(0,0,0,0.12)"
            border="1px solid #e8ecf1"
          >
            <AlertDialogHeader fontSize="13px" fontWeight="600" color="#2c3e50" pb="8px">
              Delete Radiology Procedure
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="12px">
              Are you sure you want to delete{" "}
              <Text as="span" fontWeight="600" color="#2c3e50">
                "{selectedProcedure?.radiology_name}"
              </Text>
              ?
              <Box mt="12px" p="10px" bg="#fafbfc" borderRadius="6px" border="1px solid #e8ecf1">
                <Checkbox
                  size="sm"
                  colorScheme="red"
                  isChecked={isPermanentDelete}
                  onChange={(e) => setIsPermanentDelete(e.target.checked)}
                >
                  <Text fontSize="11.5px" color="#b91c1c" fontWeight="500">
                    Permanent Deletion (Hard delete)
                  </Text>
                </Checkbox>
                <Text fontSize="11px" color="#7f8c9b" mt="4px" pl="20px">
                  {isPermanentDelete
                    ? "Warning: Will permanently remove procedure record if no historical orders exist."
                    : "Recommended: Soft deactivates procedure while preserving historical orders and billing records."}
                </Text>
              </Box>
            </AlertDialogBody>

            <AlertDialogFooter pt="8px">
              <Button
                ref={cancelDeleteRef}
                onClick={onDeleteClose}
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
                _hover={{ bg: "#b91c1c" }}
                isLoading={actionLoading}
                onClick={handleDeleteProcedure}
                ml="8px"
              >
                {isPermanentDelete ? "Permanently Delete" : "Deactivate"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>

      {/* ── Bulk Delete Confirmation Dialog ── */}
      <AlertDialog
        isOpen={isBulkDeleteOpen}
        leastDestructiveRef={cancelBulkDeleteRef}
        onClose={onBulkDeleteClose}
      >
        <AlertDialogOverlay bg="blackAlpha.200">
          <AlertDialogContent
            borderRadius="10px"
            boxShadow="0 8px 32px rgba(0,0,0,0.12)"
            border="1px solid #e8ecf1"
          >
            <AlertDialogHeader fontSize="13px" fontWeight="600" color="#2c3e50" pb="8px">
              Bulk Deactivate Procedures
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="8px">
              Are you sure you want to deactivate{" "}
              <Text as="span" fontWeight="600" color="#2c3e50">
                {selectedIds.length} selected procedures
              </Text>
              ? They will no longer appear for ordering until reactivated.
            </AlertDialogBody>

            <AlertDialogFooter pt="8px">
              <Button
                ref={cancelBulkDeleteRef}
                onClick={onBulkDeleteClose}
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
                _hover={{ bg: "#b91c1c" }}
                isLoading={actionLoading}
                onClick={handleBulkDelete}
                ml="8px"
              >
                Deactivate Selected
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default RadiologyManagement;