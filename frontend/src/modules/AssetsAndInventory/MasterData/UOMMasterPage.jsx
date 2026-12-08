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
  HStack,
  VStack,
  Card,
  CardBody,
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
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  FormHelperText,
  FormErrorMessage,
  Textarea,
  Switch,
  SimpleGrid,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaEye,
  FaRulerCombined,
  FaCheckCircle,
  FaTimesCircle,
  FaRedo,
  FaBuilding,
} from "react-icons/fa";
import { UOMMasterAPI } from "../../../utils/api.js";
import { useAuth } from "../../../context/AuthContext.jsx";

const UOMMasterPage = () => {
  const toast = useToast();
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || user?.hospitalId || localStorage.getItem("hospital_id") || 1;

  // Data states
  const [uomList, setUomList] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search & Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("DESC");

  // Pagination states
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Detail Modal (View)
  const [selectedUOM, setSelectedUOM] = useState(null);
  const {
    isOpen: isViewOpen,
    onOpen: onViewOpen,
    onClose: onViewClose,
  } = useDisclosure();

  // Add/Edit Modal
  const {
    isOpen: isFormOpen,
    onOpen: onFormOpen,
    onClose: onFormClose,
  } = useDisclosure();
  const [formMode, setFormMode] = useState("add"); // 'add' | 'edit'
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    uom_name: "",
    unit: "",
    description: "",
    is_active: true,
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Alert Dialog
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const cancelDeleteRef = useRef();

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Fetch overall statistics
  const fetchStats = useCallback(async () => {
    if (!hospital_id) return;
    try {
      const response = await UOMMasterAPI.getAllUOM({
        hospital_id,
        limit: 1000,
      });
      const allData = response.data?.data || response.data || [];
      const activeCount = allData.filter((item) => item.is_active).length;
      const inactiveCount = allData.length - activeCount;

      setStats({
        total: response.data?.pagination?.total || allData.length,
        active: activeCount,
        inactive: inactiveCount,
      });
    } catch {
      // Non-critical background stats failure
    }
  }, [hospital_id]);

  // Fetch UOMs according to backend controller specifications
  const fetchUOMs = useCallback(
    async (showSilentLoading = false) => {
      if (!hospital_id) return;

      if (!showSilentLoading) {
        setLoading(true);
      } else {
        setIsRefreshing(true);
      }

      try {
        const queryParams = {
          hospital_id,
          page,
          limit: pageSize,
          sortBy,
          sortOrder,
        };

        if (debouncedSearch) {
          queryParams.search = debouncedSearch;
        }

        if (statusFilter === "active") {
          queryParams.is_active = true;
        } else if (statusFilter === "inactive") {
          queryParams.is_active = false;
        }

        const response = await UOMMasterAPI.getAllUOM(queryParams);
        const data = response.data?.data || response.data || [];
        const pagination = response.data?.pagination || {
          total: data.length,
          page: 1,
          limit: pageSize,
          pages: Math.max(1, Math.ceil(data.length / pageSize)),
        };

        setUomList(data);
        setTotalCount(pagination.total || 0);
        setTotalPages(pagination.pages || 1);

        // Fetch high-level statistics for the hospital
        fetchStats();
      } catch (error) {
        console.error("Error fetching UOMs:", error);
        toast({
          title: "Error",
          description:
            error.response?.data?.message || "Failed to load Unit of Measurement records",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [hospital_id, page, pageSize, debouncedSearch, statusFilter, sortBy, sortOrder, fetchStats, toast]
  );

  useEffect(() => {
    fetchUOMs();
  }, [fetchUOMs]);

  // Date and Time formatting
  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatTime = (dateString) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Avatar / Badge color helper
  const getUOMAvatar = (uom) => {
    const colors = [
      { text: "#111111", bg: "#F0EEFE", border: "#c2e7ff" },
      { text: "#166534", bg: "#ccfbf1", border: "#99f6e4" },
      { text: "#4A3FD1", bg: "#f3e8ff", border: "#e9d5ff" },
      { text: "#ea580c", bg: "#ffedd5", border: "#fed7aa" },
      { text: "#2563eb", bg: "#dbeafe", border: "#bfdbfe" },
      { text: "#059669", bg: "#d1fae5", border: "#a7f3d0" },
    ];
    const theme = colors[(uom?.uom_id || 0) % colors.length];
    const unitText = (uom?.unit || uom?.uom_name || "UM").slice(0, 3).toUpperCase();

    return (
      <Flex
        w="32px"
        h="32px"
        borderRadius="8px"
        bg={theme.bg}
        color={theme.text}
        border={`1px solid ${theme.border}`}
        align="center"
        justify="center"
        fontWeight="700"
        fontSize="11px"
        letterSpacing="0.04em"
        flexShrink={0}
      >
        {unitText}
      </Flex>
    );
  };

  // View Details Modal Trigger
  const handleViewUOM = (uom) => {
    setSelectedUOM(uom);
    onViewOpen();
  };

  // Open Add Modal
  const handleOpenAddModal = () => {
    setFormMode("add");
    setEditingId(null);
    setFormData({
      uom_name: "",
      unit: "",
      description: "",
      is_active: true,
    });
    setFormErrors({});
    onFormOpen();
  };

  // Open Edit Modal
  const handleOpenEditModal = (uom) => {
    setFormMode("edit");
    setEditingId(uom.uom_id);
    setFormData({
      uom_name: uom.uom_name || "",
      unit: uom.unit || "",
      description: uom.description || "",
      is_active: uom.is_active ?? true,
    });
    setFormErrors({});
    if (isViewOpen) {
      onViewClose();
    }
    onFormOpen();
  };

  // Validation
  const validateForm = () => {
    const errors = {};
    if (!formData.uom_name.trim()) {
      errors.uom_name = "UOM name is required";
    }
    if (!formData.unit.trim()) {
      errors.unit = "Unit symbol is required";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Save (Create or Update)
  const handleSaveUOM = async () => {
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      if (formMode === "edit") {
        const updatePayload = {
          uom_name: formData.uom_name.trim(),
          unit: formData.unit.trim(),
          description: formData.description.trim() || null,
          is_active: formData.is_active,
        };

        const res = await UOMMasterAPI.updateUOM(editingId, updatePayload);
        const updated = res.data?.data || res.data;

        setUomList((prev) =>
          prev.map((item) => (item.uom_id === editingId ? { ...item, ...updated } : item))
        );

        toast({
          title: "UOM Updated",
          description: "Unit of Measurement updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        const createPayload = {
          hospital_id: parseInt(hospital_id),
          uom_name: formData.uom_name.trim(),
          unit: formData.unit.trim(),
          description: formData.description.trim() || null,
          is_active: formData.is_active,
        };

        await UOMMasterAPI.createUOM(createPayload);

        toast({
          title: "UOM Created",
          description: "New Unit of Measurement added successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      onFormClose();
      fetchUOMs(true);
    } catch (error) {
      console.error("Error saving UOM:", error);
      const errorMsg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to save Unit of Measurement";

      if (error.response?.status === 409) {
        setFormErrors((prev) => ({
          ...prev,
          uom_name: errorMsg,
        }));
      }

      toast({
        title: "Operation Failed",
        description: errorMsg,
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Action Trigger
  const handlePromptDelete = (uom) => {
    setDeleteTarget(uom);
    onDeleteOpen();
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    setIsDeleting(true);
    try {
      await UOMMasterAPI.deleteUOM(deleteTarget.uom_id);

      setUomList((prev) =>
        prev.filter((item) => item.uom_id !== deleteTarget.uom_id)
      );

      toast({
        title: "UOM Removed",
        description: `UOM "${deleteTarget.uom_name}" deleted successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      onDeleteClose();
      setDeleteTarget(null);
      fetchUOMs(true);
    } catch (error) {
      console.error("Error deleting UOM:", error);
      const errorMsg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to delete Unit of Measurement";

      toast({
        title: "Delete Failed",
        description: errorMsg,
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Initial Full Screen Spinner
  if (loading && uomList.length === 0) {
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
            Loading UOM records…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box>
      {/* ── Page Header (Identical to Patients.jsx style) ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
              Unit of Measurement (UOM) Registry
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
            Manage measurement units, packaging symbols, and hospital inventory standards
          </Text>
        </Box>

        <HStack spacing="10px">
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
            New UOM
          </Button>
        </HStack>
      </Flex>

      {/* ── Summary / KPI Cards ── */}
      <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing="14px" mb="16px">
        {/* Total UOMs */}
        <Card
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
          boxShadow="none"
        >
          <CardBody p="14px 16px">
            <Flex align="center" justify="space-between">
              <Box>
                <Text
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  mb="4px"
                >
                  Total Units
                </Text>
                <Text fontSize="20px" fontWeight="700" color="#161616" lineHeight="1.2">
                  {stats.total}
                </Text>
              </Box>
              <Flex
                w="36px"
                h="36px"
                borderRadius="8px"
                bg="#F0EEFE"
                color="#111111"
                align="center"
                justify="center"
              >
                <Icon as={FaRulerCombined} boxSize={4} />
              </Flex>
            </Flex>
          </CardBody>
        </Card>

        {/* Active UOMs */}
        <Card
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
          boxShadow="none"
        >
          <CardBody p="14px 16px">
            <Flex align="center" justify="space-between">
              <Box>
                <Text
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  mb="4px"
                >
                  Active Units
                </Text>
                <Text fontSize="20px" fontWeight="700" color="#059669" lineHeight="1.2">
                  {stats.active}
                </Text>
              </Box>
              <Flex
                w="36px"
                h="36px"
                borderRadius="8px"
                bg="#ecfdf5"
                color="#059669"
                align="center"
                justify="center"
              >
                <Icon as={FaCheckCircle} boxSize={4} />
              </Flex>
            </Flex>
          </CardBody>
        </Card>

        {/* Inactive UOMs */}
        <Card
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
          boxShadow="none"
        >
          <CardBody p="14px 16px">
            <Flex align="center" justify="space-between">
              <Box>
                <Text
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  mb="4px"
                >
                  Inactive Units
                </Text>
                <Text fontSize="20px" fontWeight="700" color="#dc2626" lineHeight="1.2">
                  {stats.inactive}
                </Text>
              </Box>
              <Flex
                w="36px"
                h="36px"
                borderRadius="8px"
                bg="#fef2f2"
                color="#dc2626"
                align="center"
                justify="center"
              >
                <Icon as={FaTimesCircle} boxSize={4} />
              </Flex>
            </Flex>
          </CardBody>
        </Card>

        {/* Hospital Tenancy Info */}
        <Card
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
          boxShadow="none"
        >
          <CardBody p="14px 16px">
            <Flex align="center" justify="space-between">
              <Box>
                <Text
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  mb="4px"
                >
                  Hospital Context
                </Text>
                <Text
                  fontSize="13px"
                  fontWeight="600"
                  color="#161616"
                  lineHeight="1.2"
                  noOfLines={1}
                >
                  {uomList[0]?.hospital_name || `Hospital #${hospital_id}`}
                </Text>
                {uomList[0]?.hospital_code && (
                  <Text fontSize="11px" color="#969696" mt="2px">
                    Code: {uomList[0]?.hospital_code}
                  </Text>
                )}
              </Box>
              <Flex
                w="36px"
                h="36px"
                borderRadius="8px"
                bg="#f3e8ff"
                color="#4A3FD1"
                align="center"
                justify="center"
              >
                <Icon as={FaBuilding} boxSize={4} />
              </Flex>
            </Flex>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* ── Search + Filter Toolbar (Matches Patients.jsx) ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="10px"
        wrap="wrap"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by UOM name, unit symbol, description…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#161616"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
          minW="220px"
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

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />

        {/* Status Filter */}
        <Select
          size="xs"
          w="115px"
          h="28px"
          borderRadius="6px"
          borderColor="#EFEFEF"
          fontSize="11.5px"
          color="#5f6b7a"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          _focus={{ borderColor: "#111111", boxShadow: "none" }}
        >
          <option value="all">All Status</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
        </Select>

        {/* Sort Select */}
        <Select
          size="xs"
          w="140px"
          h="28px"
          borderRadius="6px"
          borderColor="#EFEFEF"
          fontSize="11.5px"
          color="#5f6b7a"
          value={`${sortBy}-${sortOrder}`}
          onChange={(e) => {
            const [field, order] = e.target.value.split("-");
            setSortBy(field);
            setSortOrder(order);
            setPage(1);
          }}
          _focus={{ borderColor: "#111111", boxShadow: "none" }}
        >
          <option value="created_at-DESC">Newest First</option>
          <option value="created_at-ASC">Oldest First</option>
          <option value="uom_name-ASC">Name (A–Z)</option>
          <option value="uom_name-DESC">Name (Z–A)</option>
          <option value="unit-ASC">Symbol (A–Z)</option>
          <option value="updated_at-DESC">Recently Updated</option>
        </Select>

        {/* Reload button */}
        <Tooltip label="Refresh records" hasArrow placement="top">
          <IconButton
            icon={<FaRedo fontSize="10px" />}
            size="xs"
            w="28px"
            h="28px"
            variant="ghost"
            color="#969696"
            borderRadius="6px"
            isLoading={isRefreshing}
            _hover={{ bg: "#f5f7fa", color: "#111111" }}
            onClick={() => fetchUOMs(true)}
            aria-label="Refresh UOM list"
          />
        </Tooltip>

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />

        <Text fontSize="11px" color="#969696" flexShrink={0} whiteSpace="nowrap">
          {totalCount} records
        </Text>
      </Flex>

      {/* ── Table Container ── */}
      {uomList.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
          overflow="hidden"
          boxShadow="none"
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
                  UOM Name
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Unit Symbol
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Description
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Hospital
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
                  Registered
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
              {uomList.map((uom) => {
                const isActive = uom.is_active;

                return (
                  <Tr
                    key={uom.uom_id}
                    _hover={{ bg: "#F1F1F1" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleViewUOM(uom)}
                  >
                    {/* UOM Name + Symbol Avatar */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        {getUOMAvatar(uom)}
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#161616"
                            lineHeight="1.3"
                          >
                            {uom.uom_name}
                          </Text>
                          <Text fontSize="11px" color="#969696" lineHeight="1.3">
                            ID #{uom.uom_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Unit Symbol */}
                    <Td py="10px">
                      <Flex
                        bg="#F0EEFE"
                        color="#1d4ed8"
                        border="1px solid #dbeafe"
                        borderRadius="4px"
                        px="8px"
                        py="2px"
                        display="inline-flex"
                        align="center"
                        fontSize="11px"
                        fontWeight="600"
                        letterSpacing="0.02em"
                      >
                        {uom.unit}
                      </Flex>
                    </Td>

                    {/* Description */}
                    <Td py="10px" maxW="280px">
                      <Text
                        fontSize="12px"
                        color="#5f6b7a"
                        lineHeight="1.3"
                        noOfLines={1}
                      >
                        {uom.description || "—"}
                      </Text>
                    </Td>

                    {/* Hospital Info */}
                    <Td py="10px">
                      <Text fontSize="12px" color="#161616" lineHeight="1.3">
                        {uom.hospital_name || `Hospital #${uom.hospital_id}`}
                      </Text>
                      {uom.hospital_code && (
                        <Text fontSize="10.5px" color="#969696" lineHeight="1.3">
                          {uom.hospital_code}
                        </Text>
                      )}
                    </Td>

                    {/* Status */}
                    <Td py="10px">
                      <Flex
                        bg={isActive ? "#ecfdf5" : "#f3f4f6"}
                        borderRadius="4px"
                        px="6px"
                        py="2px"
                        display="inline-flex"
                        align="center"
                        gap="4px"
                      >
                        <Box
                          w="4px"
                          h="4px"
                          borderRadius="50%"
                          bg={isActive ? "#10b981" : "#9ca3af"}
                        />
                        <Text
                          fontSize="11px"
                          fontWeight="500"
                          color={isActive ? "#047857" : "#4b5563"}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Registered Date */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(uom.created_at)}
                      </Text>
                      <Text fontSize="10px" color="#969696" lineHeight="1.3" mt="1px">
                        {formatTime(uom.created_at)}
                      </Text>
                    </Td>

                    {/* Actions (Identical to Patients.jsx) */}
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
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#F0EEFE", color: "#111111" }}
                            onClick={() => handleViewUOM(uom)}
                            aria-label="View UOM"
                          />
                        </Tooltip>

                        <Tooltip label="Edit UOM" hasArrow placement="top">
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
                            onClick={() => handleOpenEditModal(uom)}
                            aria-label="Edit UOM"
                          />
                        </Tooltip>

                        <Tooltip label="Delete UOM" hasArrow placement="top">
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
                            onClick={() => handlePromptDelete(uom)}
                            aria-label="Delete UOM"
                          />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>

          {/* ── Table Footer & Pagination ── */}
          <Flex
            px="16px"
            py="12px"
            borderTop="1px solid #EFEFEF"
            bg="#fafbfc"
            align="center"
            justify="space-between"
            wrap="wrap"
            gap="10px"
          >
            <HStack spacing="12px">
              <Text fontSize="12px" color="#969696">
                Showing {Math.min((page - 1) * pageSize + 1, totalCount)} to{" "}
                {Math.min(page * pageSize, totalCount)} of {totalCount} entries
              </Text>

              <HStack spacing="6px">
                <Text fontSize="11.5px" color="#969696">
                  Rows:
                </Text>
                <Select
                  size="xs"
                  w="65px"
                  h="26px"
                  borderRadius="5px"
                  borderColor="#EFEFEF"
                  fontSize="11.5px"
                  color="#5f6b7a"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(parseInt(e.target.value));
                    setPage(1);
                  }}
                  _focus={{ borderColor: "#111111", boxShadow: "none" }}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </Select>
              </HStack>
            </HStack>

            <HStack spacing="4px">
              <Button
                size="xs"
                h="26px"
                px="10px"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                borderRadius="5px"
                fontSize="11.5px"
                fontWeight="500"
                isDisabled={page <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                _hover={{ bg: "#f5f7fa" }}
              >
                Previous
              </Button>

              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                let pageNumber = i + 1;
                if (totalPages > 5 && page > 3) {
                  pageNumber = page - 2 + i;
                  if (pageNumber > totalPages) pageNumber = totalPages - (4 - i);
                }

                const isCurrent = page === pageNumber;
                return (
                  <Button
                    key={pageNumber}
                    size="xs"
                    w="26px"
                    h="26px"
                    minW="26px"
                    borderRadius="5px"
                    fontSize="11.5px"
                    fontWeight={isCurrent ? "600" : "400"}
                    bg={isCurrent ? "#111111" : "transparent"}
                    color={isCurrent ? "white" : "#5f6b7a"}
                    variant={isCurrent ? "solid" : "ghost"}
                    _hover={{ bg: isCurrent ? "#262629" : "#f5f7fa" }}
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber}
                  </Button>
                );
              })}

              <Button
                size="xs"
                h="26px"
                px="10px"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                borderRadius="5px"
                fontSize="11.5px"
                fontWeight="500"
                isDisabled={page >= totalPages}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                _hover={{ bg: "#f5f7fa" }}
              >
                Next
              </Button>
            </HStack>
          </Flex>
        </Box>
      ) : (
        /* ── Empty State (Matches Patients.jsx) ── */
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
              <Icon as={FaRulerCombined} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm ? "No units of measurement match your search" : "No UOM records found"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm
                ? "Try adjusting your search terms or filter criteria"
                : "Add your first unit of measurement to establish inventory standards"}
            </Text>
            {!searchTerm && (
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
                New UOM
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── View Detail Modal (Exact UI Pattern as DialogModal in Patients.jsx) ── */}
      <Modal onClose={onViewClose} isOpen={isViewOpen} isCentered size="lg">
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          maxW="560px"
          w="calc(100% - 48px)"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            gap="14px"
            flexShrink={0}
          >
            {selectedUOM && getUOMAvatar(selectedUOM)}

            <Box flex="1" minW="0">
              <Text
                fontSize="17px"
                fontWeight="600"
                color="#161616"
                lineHeight="1.3"
                noOfLines={1}
              >
                {selectedUOM?.uom_name || "UOM Details"}
              </Text>
              <Text fontSize="12px" color="#969696" lineHeight="1.3" mt="2px">
                Symbol: {selectedUOM?.unit} • UOM #{selectedUOM?.uom_id}
              </Text>
            </Box>

            {selectedUOM && (
              <Flex
                bg={selectedUOM.is_active ? "#ecfdf5" : "#f3f4f6"}
                borderRadius="4px"
                px="8px"
                py="3px"
                align="center"
                gap="5px"
                flexShrink={0}
              >
                <Box
                  w="5px"
                  h="5px"
                  borderRadius="50%"
                  bg={selectedUOM.is_active ? "#10b981" : "#9ca3af"}
                />
                <Text
                  fontSize="11px"
                  fontWeight="500"
                  color={selectedUOM.is_active ? "#047857" : "#4b5563"}
                >
                  {selectedUOM.is_active ? "Active" : "Inactive"}
                </Text>
              </Flex>
            )}

            <ModalCloseButton
              position="static"
              size="sm"
              w="28px"
              h="28px"
              ml="8px"
              color="#969696"
              borderRadius="6px"
              _hover={{ bg: "#f5f7fa", color: "#161616" }}
            />
          </Flex>

          {/* Body */}
          <Box px="24px" py="20px" overflowY="auto" maxH="70vh">
            {selectedUOM && (
              <VStack spacing="18px" align="stretch">
                {/* Summary Bar */}
                <Flex
                  gap="20px"
                  px="16px"
                  py="12px"
                  bg="#F1F1F1"
                  borderRadius="8px"
                  border="1px solid #EFEFEF"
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
                      Unit Code
                    </Text>
                    <Badge
                      bg="#F0EEFE"
                      color="#1d4ed8"
                      border="1px solid #dbeafe"
                      px="6px"
                      py="1px"
                      borderRadius="4px"
                      fontSize="11px"
                      fontWeight="600"
                    >
                      {selectedUOM.unit}
                    </Badge>
                  </Flex>

                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Hospital ID
                    </Text>
                    <Text fontSize="12px" color="#161616" fontWeight="500">
                      #{selectedUOM.hospital_id}
                    </Text>
                  </Flex>

                  {selectedUOM.hospital_code && (
                    <Flex align="center" gap="6px">
                      <Text
                        fontSize="10px"
                        color="#b0b8c4"
                        fontWeight="600"
                        textTransform="uppercase"
                        letterSpacing="0.04em"
                      >
                        Code
                      </Text>
                      <Text fontSize="12px" color="#161616" fontWeight="500">
                        {selectedUOM.hospital_code}
                      </Text>
                    </Flex>
                  )}
                </Flex>

                {/* Section: Measurement Specifications */}
                <Box>
                  <Text
                    fontSize="10px"
                    fontWeight="600"
                    color="#b0b8c4"
                    textTransform="uppercase"
                    letterSpacing="0.08em"
                    mb="8px"
                    pb="8px"
                    borderBottom="1px solid #EFEFEF"
                  >
                    Measurement Specifications
                  </Text>

                  <VStack spacing="2px" align="stretch">
                    <Flex justify="space-between" align="baseline" py="7px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696" mr="16px">
                        UOM Full Name
                      </Text>
                      <Text fontSize="12.5px" fontWeight="500" color="#161616">
                        {selectedUOM.uom_name}
                      </Text>
                    </Flex>

                    <Flex justify="space-between" align="baseline" py="7px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696" mr="16px">
                        Symbol / Code
                      </Text>
                      <Text fontSize="12.5px" fontWeight="600" color="#111111">
                        {selectedUOM.unit}
                      </Text>
                    </Flex>

                    <Flex justify="space-between" align="baseline" py="7px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696" mr="16px">
                        Description
                      </Text>
                      <Text fontSize="12.5px" color="#161616" textAlign="right">
                        {selectedUOM.description || "—"}
                      </Text>
                    </Flex>

                    <Flex justify="space-between" align="baseline" py="7px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696" mr="16px">
                        Operational Status
                      </Text>
                      <Text fontSize="12px" fontWeight="500" color={selectedUOM.is_active ? "#059669" : "#6b7280"}>
                        {selectedUOM.is_active ? "Active for Inventory" : "Inactive (Archived)"}
                      </Text>
                    </Flex>
                  </VStack>
                </Box>

                {/* Section: Facility & System Audit */}
                <Box>
                  <Text
                    fontSize="10px"
                    fontWeight="600"
                    color="#b0b8c4"
                    textTransform="uppercase"
                    letterSpacing="0.08em"
                    mb="8px"
                    pb="8px"
                    borderBottom="1px solid #EFEFEF"
                  >
                    Hospital & Audit Details
                  </Text>

                  <VStack spacing="2px" align="stretch">
                    <Flex justify="space-between" align="baseline" py="7px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696" mr="16px">
                        Hospital Facility
                      </Text>
                      <Text fontSize="12.5px" color="#161616">
                        {selectedUOM.hospital_name || `Hospital #${selectedUOM.hospital_id}`}
                      </Text>
                    </Flex>

                    <Flex justify="space-between" align="baseline" py="7px" borderBottom="1px solid #f0f2f5">
                      <Text fontSize="12px" fontWeight="500" color="#969696" mr="16px">
                        Created On
                      </Text>
                      <Text fontSize="12px" color="#5f6b7a">
                        {formatDate(selectedUOM.created_at)} {formatTime(selectedUOM.created_at)}
                      </Text>
                    </Flex>

                    <Flex justify="space-between" align="baseline" py="7px">
                      <Text fontSize="12px" fontWeight="500" color="#969696" mr="16px">
                        Last Updated
                      </Text>
                      <Text fontSize="12px" color="#5f6b7a">
                        {formatDate(selectedUOM.updated_at)} {formatTime(selectedUOM.updated_at)}
                      </Text>
                    </Flex>
                  </VStack>
                </Box>
              </VStack>
            )}
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #EFEFEF"
            justify="flex-end"
            gap="10px"
            flexShrink={0}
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
              bg="#111111"
              color="white"
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              leftIcon={<FaEdit fontSize="11px" />}
              _hover={{ bg: "#262629" }}
              _active={{ bg: "#111111" }}
              onClick={() => handleOpenEditModal(selectedUOM)}
            >
              Edit UOM
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ── Add / Edit Form Modal ── */}
      <Modal isOpen={isFormOpen} onClose={onFormClose} isCentered size="md">
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          overflow="hidden"
        >
          <ModalHeader
            px="24px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            fontSize="15px"
            fontWeight="600"
            color="#161616"
          >
            {formMode === "edit" ? "Edit Unit of Measurement" : "New Unit of Measurement"}
            <Text fontSize="12px" fontWeight="400" color="#969696" mt="2px">
              {formMode === "edit"
                ? "Update UOM standard symbol and specifications"
                : "Create a standard unit for items, stores, and inventory tracking"}
            </Text>
          </ModalHeader>
          <ModalCloseButton
            top="14px"
            right="14px"
            color="#969696"
            borderRadius="6px"
            _hover={{ bg: "#f5f7fa", color: "#161616" }}
          />

          <ModalBody px="24px" py="20px">
            <VStack spacing="16px" align="stretch">
              {/* UOM Name */}
              <FormControl isRequired isInvalid={!!formErrors.uom_name}>
                <FormLabel fontSize="12px" fontWeight="500" color="#161616" mb="6px">
                  UOM Name
                </FormLabel>
                <Input
                  value={formData.uom_name}
                  onChange={(e) => {
                    setFormData({ ...formData, uom_name: e.target.value });
                    if (formErrors.uom_name) {
                      setFormErrors({ ...formErrors, uom_name: "" });
                    }
                  }}
                  placeholder="e.g., Box, Kilogram, Milliliter, Vial, Tablet"
                  fontSize="12.5px"
                  borderRadius="6px"
                  borderColor={formErrors.uom_name ? "#dc2626" : "#EFEFEF"}
                  _focus={{
                    borderColor: "#111111",
                    boxShadow: "0 0 0 1px #111111",
                  }}
                  h="36px"
                />
                {formErrors.uom_name ? (
                  <FormErrorMessage fontSize="11px">
                    {formErrors.uom_name}
                  </FormErrorMessage>
                ) : (
                  <FormHelperText fontSize="11px" color="#969696">
                    Full name describing the measurement format
                  </FormHelperText>
                )}
              </FormControl>

              {/* Unit Symbol */}
              <FormControl isRequired isInvalid={!!formErrors.unit}>
                <FormLabel fontSize="12px" fontWeight="500" color="#161616" mb="6px">
                  Unit Symbol / Abbreviation
                </FormLabel>
                <Input
                  value={formData.unit}
                  onChange={(e) => {
                    setFormData({ ...formData, unit: e.target.value.toUpperCase() });
                    if (formErrors.unit) {
                      setFormErrors({ ...formErrors, unit: "" });
                    }
                  }}
                  placeholder="e.g., BOX, KG, ML, VIAL, TAB, PKT"
                  fontSize="12.5px"
                  fontWeight="600"
                  letterSpacing="0.04em"
                  borderRadius="6px"
                  borderColor={formErrors.unit ? "#dc2626" : "#EFEFEF"}
                  _focus={{
                    borderColor: "#111111",
                    boxShadow: "0 0 0 1px #111111",
                  }}
                  h="36px"
                />
                {formErrors.unit ? (
                  <FormErrorMessage fontSize="11px">
                    {formErrors.unit}
                  </FormErrorMessage>
                ) : (
                  <FormHelperText fontSize="11px" color="#969696">
                    Standard abbreviation used in requisitions, bills, and stock
                  </FormHelperText>
                )}
              </FormControl>

              {/* Description */}
              <FormControl>
                <FormLabel fontSize="12px" fontWeight="500" color="#161616" mb="6px">
                  Description
                </FormLabel>
                <Textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="e.g., Standard commercial box of 100 units, calibrated in metric units..."
                  fontSize="12.5px"
                  borderRadius="6px"
                  borderColor="#EFEFEF"
                  _focus={{
                    borderColor: "#111111",
                    boxShadow: "0 0 0 1px #111111",
                  }}
                  rows={3}
                />
                <FormHelperText fontSize="11px" color="#969696">
                  Optional notes or conversion details for staff
                </FormHelperText>
              </FormControl>

              {/* Status Switch */}
              <FormControl
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                bg="#F1F1F1"
                p="12px 14px"
                borderRadius="6px"
                border="1px solid #EFEFEF"
              >
                <Box>
                  <FormLabel fontSize="12px" fontWeight="500" color="#161616" mb="2px">
                    Active Status
                  </FormLabel>
                  <Text fontSize="11px" color="#969696">
                    {formData.is_active
                      ? "Available for selection in inventory & pharmacy"
                      : "Archived (hidden from active dropdowns)"}
                  </Text>
                </Box>
                <Switch
                  isChecked={formData.is_active}
                  onChange={(e) =>
                    setFormData({ ...formData, is_active: e.target.checked })
                  }
                  colorScheme="blue"
                />
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter
            px="24px"
            py="14px"
            borderTop="1px solid #EFEFEF"
            bg="#fafbfc"
          >
            <Button
              variant="outline"
              mr={3}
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
              bg="#111111"
              color="white"
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              isLoading={isSubmitting}
              _hover={{ bg: "#262629" }}
              _active={{ bg: "#111111" }}
              onClick={handleSaveUOM}
            >
              {formMode === "edit" ? "Update UOM" : "Save UOM"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Delete Confirmation Dialog (Exact pattern as Patients.jsx lines 752-811) ── */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelDeleteRef}
        onClose={onDeleteClose}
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
              Delete Unit of Measurement
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete{" "}
              <Text as="span" fontWeight="600" color="#161616">
                "{deleteTarget?.uom_name}" ({deleteTarget?.unit})
              </Text>
              ? This action cannot be undone. If this UOM is currently linked to
              active item masters or purchase records, deletion will be blocked by
              the database.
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
                isLoading={isDeleting}
                _hover={{ bg: "#b91c1c" }}
                onClick={handleConfirmDelete}
                ml="8px"
              >
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default UOMMasterPage;
