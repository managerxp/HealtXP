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
  Grid,
  GridItem,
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
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  FormErrorMessage,
  Textarea,
  Badge,
  Tag,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaEye,
  FaSlidersH,
  FaRulerCombined,
  FaLayerGroup,
  FaInfoCircle,
} from "react-icons/fa";
import { itemSpecsParameterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

// Common measurement units for quick selection
const PRESET_UNITS = [
  "V",
  "A",
  "W",
  "kW",
  "Hz",
  "kg",
  "g",
  "mg",
  "mm",
  "cm",
  "m",
  "L",
  "mL",
  "RPM",
  "bar",
  "psi",
  "°C",
  "dB",
  "%",
  "Pa",
  "lux",
  "mA",
];

const INITIAL_FORM = {
  parameter_name: "",
  parameter_unit: "",
  description: "",
};

const ItemSpecsParameterPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const toast = useToast();

  // Data states
  const [parameters, setParameters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Search, Filter & Pagination states
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    pages: 1,
  });

  // Modals
  const viewModal = useDisclosure();
  const formModal = useDisclosure();
  const deleteDialog = useDisclosure();
  const cancelDeleteRef = useRef();

  // Selected item states
  const [selectedParam, setSelectedParam] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [isEditing, setIsEditing] = useState(false);

  // Fetch specification parameters
  const fetchParameters = async () => {
    setLoading(true);
    try {
      const params = {
        hospital_id,
        page,
        limit: pageSize,
        search: searchTerm.trim() || undefined,
        sortBy: "created_at",
        sortOrder: "DESC",
      };

      const res = await itemSpecsParameterAPI.getAllParameters(params);

      if (res.data?.success) {
        setParameters(res.data.data || []);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        } else {
          setPagination({
            total: (res.data.data || []).length,
            page,
            limit: pageSize,
            pages: Math.ceil((res.data.data || []).length / pageSize) || 1,
          });
        }
      } else if (Array.isArray(res.data?.data)) {
        setParameters(res.data.data);
        setPagination({
          total: res.data.data.length,
          page,
          limit: pageSize,
          pages: Math.ceil(res.data.data.length / pageSize) || 1,
        });
      } else if (Array.isArray(res.data)) {
        setParameters(res.data);
        setPagination({
          total: res.data.length,
          page,
          limit: pageSize,
          pages: Math.ceil(res.data.length / pageSize) || 1,
        });
      }
    } catch (error) {
      console.error("Error fetching specification parameters:", error);
      toast({
        title: "Error",
        description:
          error.response?.data?.message ||
          "Failed to fetch specification parameters",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParameters();
  }, [hospital_id, page, pageSize]);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      setPage(1);
      fetchParameters();
    }, 350);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Helpers
  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getParamAvatar = (param) => {
    const colors = [
      "#1a73e8",
      "#0d9488",
      "#7c3aed",
      "#ea580c",
      "#dc2626",
      "#0284c7",
    ];
    const idVal = param?.id || param?.parameter_name?.length || 0;
    const color = colors[idVal % colors.length];

    return (
      <Avatar
        size="sm"
        name={param?.parameter_name || "Spec"}
        bg={color}
        color="white"
        fontWeight="600"
        fontSize="11px"
        icon={<FaSlidersH fontSize="12px" />}
      />
    );
  };

  // Form Validation
  const validateForm = () => {
    const errors = {};

    if (!formData.parameter_name.trim()) {
      errors.parameter_name = "Parameter name is required";
    }

    if (!formData.parameter_unit.trim()) {
      errors.parameter_unit = "Parameter unit is required (e.g. V, kg, mm, W)";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Form Handlers
  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedParam(null);
    setFormData(INITIAL_FORM);
    setFormErrors({});
    formModal.onOpen();
  };

  const handleOpenEdit = (param) => {
    setIsEditing(true);
    setSelectedParam(param);
    setFormData({
      parameter_name: param.parameter_name || "",
      parameter_unit: param.parameter_unit || "",
      description: param.description || "",
    });
    setFormErrors({});
    if (viewModal.isOpen) viewModal.onClose();
    formModal.onOpen();
  };

  const handleFormChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSaveParameter = async () => {
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please check all required fields.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        parameter_name: formData.parameter_name.trim(),
        parameter_unit: formData.parameter_unit.trim(),
        description: formData.description.trim() || null,
      };

      if (isEditing && selectedParam?.id) {
        await itemSpecsParameterAPI.updateParameter(selectedParam.id, payload);
        toast({
          title: "Parameter Updated",
          description: "Specification parameter updated successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        await itemSpecsParameterAPI.createParameter({
          hospital_id,
          ...payload,
        });
        toast({
          title: "Parameter Created",
          description: "New specification parameter registered successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      formModal.onClose();
      fetchParameters();
    } catch (error) {
      console.error("Error saving parameter:", error);
      toast({
        title: "Save Failed",
        description:
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Could not save specification parameter",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // View Handler
  const handleViewParam = (param) => {
    setSelectedParam(param);
    viewModal.onOpen();
  };

  // Delete Handlers
  const handleConfirmDelete = (param) => {
    setDeleteTarget(param);
    deleteDialog.onOpen();
  };

  const handleDeleteParam = async () => {
    if (!deleteTarget?.id) return;

    try {
      await itemSpecsParameterAPI.deleteParameter(deleteTarget.id);
      toast({
        title: "Parameter Removed",
        description: `Specification parameter "${deleteTarget.parameter_name}" deleted successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      deleteDialog.onClose();
      setDeleteTarget(null);
      fetchParameters();
    } catch (error) {
      console.error("Error deleting parameter:", error);
      toast({
        title: "Delete Failed",
        description:
          error.response?.data?.message ||
          "Could not delete specification parameter. It may be referenced in specification templates or item variant values.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    }
  };

  // UI styling tokens matching Patients.jsx
  const inputStyles = {
    bg: "#fafbfc",
    border: "1px solid #e8ecf1",
    borderRadius: "6px",
    fontSize: "12.5px",
    color: "#2c3e50",
    h: "34px",
    _hover: { borderColor: "#d0d5dd" },
    _focus: {
      borderColor: "#1a73e8",
      boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
      bg: "white",
    },
  };

  return (
    <Box>
      {/* ── Page Header (Identical pattern to Patients.jsx) ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#2c3e50"
              lineHeight="1.2"
            >
              Specification Parameters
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
                {pagination.total}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Manage technical specifications and measurement parameters for
            items and equipment
          </Text>
        </Box>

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
          onClick={handleOpenAdd}
        >
          New Parameter
        </Button>
      </Flex>

      {/* ── Search + Filter Bar ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
        wrap="wrap"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search parameters by name, measurement unit, description…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#2c3e50"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
          minW="240px"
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

        <Box
          w="1px"
          h="20px"
          bg="#e8ecf1"
          flexShrink={0}
          display={{ base: "none", md: "block" }}
        />

        <Text
          fontSize="11px"
          color="#7f8c9b"
          flexShrink={0}
          whiteSpace="nowrap"
        >
          {parameters.length} of {pagination.total} parameters
        </Text>
      </Flex>

      {/* ── Parameters Table / States ── */}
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
              Loading specification parameters…
            </Text>
          </VStack>
        </Flex>
      ) : parameters.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #e8ecf1"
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
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Parameter Name
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                  w="150px"
                >
                  Measurement Unit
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
                  w="160px"
                >
                  Facility
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                  w="120px"
                >
                  Created Date
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                  w="110px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {parameters.map((param) => {
                return (
                  <Tr
                    key={param.id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleViewParam(param)}
                  >
                    {/* Parameter Name */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        {getParamAvatar(param)}
                        <Box minW="0">
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                            noOfLines={1}
                          >
                            {param.parameter_name}
                          </Text>
                          <Text
                            fontSize="11px"
                            color="#7f8c9b"
                            lineHeight="1.3"
                            fontFamily="mono"
                          >
                            ID #{param.id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Measurement Unit */}
                    <Td py="10px">
                      <Flex
                        bg="#f1f5f9"
                        border="1px solid #e2e8f0"
                        borderRadius="4px"
                        px="8px"
                        py="2px"
                        display="inline-flex"
                        align="center"
                        gap="4px"
                      >
                        <Text
                          fontSize="11.5px"
                          fontWeight="600"
                          color="#0f172a"
                          fontFamily="mono"
                        >
                          {param.parameter_unit}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Description */}
                    <Td py="10px">
                      <Text
                        fontSize="12px"
                        color={param.description ? "#5f6b7a" : "#b0b8c4"}
                        lineHeight="1.3"
                        noOfLines={2}
                      >
                        {param.description || "—"}
                      </Text>
                    </Td>

                    {/* Facility */}
                    <Td py="10px">
                      <Text fontSize="12px" color="#2c3e50" lineHeight="1.3" noOfLines={1}>
                        {param.hospital_name || `Hospital #${param.hospital_id}`}
                      </Text>
                      {param.hospital_code && (
                        <Text fontSize="10.5px" color="#7f8c9b" fontFamily="mono">
                          {param.hospital_code}
                        </Text>
                      )}
                    </Td>

                    {/* Created Date */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(param.created_at)}
                      </Text>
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
                            onClick={() => handleViewParam(param)}
                            aria-label="View Details"
                          />
                        </Tooltip>

                        <Tooltip label="Edit Parameter" hasArrow placement="top">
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
                            onClick={() => handleOpenEdit(param)}
                            aria-label="Edit Parameter"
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
                            onClick={() => handleConfirmDelete(param)}
                            aria-label="Delete Parameter"
                          />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>

          {/* Pagination Bar */}
          <Flex
            px="16px"
            py="12px"
            borderTop="1px solid #e8ecf1"
            bg="#fafbfc"
            justify="space-between"
            align="center"
            wrap="wrap"
            gap="8px"
          >
            <HStack spacing="8px">
              <Text fontSize="11.5px" color="#7f8c9b">
                Page {pagination.page} of {pagination.pages || 1}
              </Text>
              <Text fontSize="11px" color="#cbd5e1">
                •
              </Text>
              <Text fontSize="11.5px" color="#7f8c9b">
                Showing {parameters.length} parameters
              </Text>
            </HStack>

            <HStack spacing="6px">
              <Button
                size="xs"
                h="26px"
                px="10px"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                borderRadius="5px"
                fontSize="11.5px"
                isDisabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                _hover={{ bg: "#f1f5f9" }}
              >
                Previous
              </Button>

              <Flex align="center" gap="4px" px="4px">
                {Array.from(
                  { length: Math.min(5, pagination.pages || 1) },
                  (_, i) => {
                    let pNum = i + 1;
                    if (pagination.pages > 5 && page > 3) {
                      pNum = page - 2 + i;
                      if (pNum > pagination.pages)
                        pNum = pagination.pages - (4 - i);
                    }
                    if (pNum <= 0 || pNum > pagination.pages) return null;

                    return (
                      <Button
                        key={pNum}
                        size="xs"
                        w="26px"
                        h="26px"
                        p={0}
                        borderRadius="5px"
                        fontSize="11.5px"
                        variant={page === pNum ? "solid" : "ghost"}
                        bg={page === pNum ? "#1a73e8" : "transparent"}
                        color={page === pNum ? "white" : "#5f6b7a"}
                        _hover={{ bg: page === pNum ? "#1557b0" : "#f1f5f9" }}
                        onClick={() => setPage(pNum)}
                      >
                        {pNum}
                      </Button>
                    );
                  }
                )}
              </Flex>

              <Button
                size="xs"
                h="26px"
                px="10px"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                borderRadius="5px"
                fontSize="11.5px"
                isDisabled={page >= (pagination.pages || 1)}
                onClick={() =>
                  setPage((p) => Math.min(pagination.pages || 1, p + 1))
                }
                _hover={{ bg: "#f1f5f9" }}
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
              <Icon as={FaSlidersH} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm
                ? "No specification parameters match your search"
                : "No specification parameters registered yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm
                ? "Try adjusting your search terms"
                : "Add your first parameter to configure item and equipment specifications"}
            </Text>
            {!searchTerm && (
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
                onClick={handleOpenAdd}
              >
                New Parameter
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ──────────────────────────────────────────────────────────
          1. VIEW PARAMETER DIALOG (Matching DialogModal pattern)
      ────────────────────────────────────────────────────────── */}
      <Modal
        onClose={viewModal.onClose}
        isOpen={viewModal.isOpen}
        isCentered
        size="lg"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #e8ecf1"
          maxW="680px"
          w="calc(100% - 48px)"
          maxH="calc(100vh - 80px)"
          my="auto"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #e8ecf1"
            align="center"
            gap="14px"
            flexShrink={0}
          >
            {selectedParam && getParamAvatar(selectedParam)}

            <Box flex="1" minW="0">
              <Text
                fontSize="18px"
                fontWeight="600"
                color="#2c3e50"
                lineHeight="1.3"
                noOfLines={1}
              >
                {selectedParam?.parameter_name || "Parameter Details"}
              </Text>
              <Text fontSize="12px" color="#7f8c9b" lineHeight="1.3" mt="2px">
                Measurement Unit:{" "}
                <Text as="span" fontWeight="600" color="#1a73e8" fontFamily="mono">
                  {selectedParam?.parameter_unit}
                </Text>{" "}
                • ID #{selectedParam?.id}
              </Text>
            </Box>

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

          {/* Body */}
          <Box
            px="24px"
            py="20px"
            overflowY="auto"
            flex="1"
            sx={{
              "&::-webkit-scrollbar": { width: "5px" },
              "&::-webkit-scrollbar-track": { background: "transparent" },
              "&::-webkit-scrollbar-thumb": {
                background: "#d0d5dd",
                borderRadius: "3px",
              },
              "&::-webkit-scrollbar-thumb:hover": { background: "#b0b8c4" },
            }}
          >
            {selectedParam && (
              <VStack spacing="20px" align="stretch">
                {/* Summary bar */}
                <Flex
                  gap="24px"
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
                      Unit
                    </Text>
                    <Text
                      fontSize="13px"
                      color="#0f172a"
                      fontWeight="600"
                      fontFamily="mono"
                    >
                      {selectedParam.parameter_unit}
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
                      Facility
                    </Text>
                    <Text fontSize="13px" color="#2c3e50" fontWeight="500">
                      {selectedParam.hospital_name || `#${selectedParam.hospital_id}`}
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
                      Created
                    </Text>
                    <Text fontSize="13px" color="#2c3e50" fontWeight="400">
                      {formatDate(selectedParam.created_at)}
                    </Text>
                  </Flex>
                </Flex>

                {/* Detailed Sections */}
                <VStack spacing="18px" align="stretch">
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
                      Specification Information
                    </Text>
                    <VStack align="stretch" spacing="0">
                      <Flex
                        justify="space-between"
                        py="8px"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                          Parameter Name
                        </Text>
                        <Text fontSize="13px" color="#2c3e50" fontWeight="500">
                          {selectedParam.parameter_name}
                        </Text>
                      </Flex>
                      <Flex
                        justify="space-between"
                        py="8px"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                          Measurement Unit
                        </Text>
                        <Text
                          fontSize="13px"
                          color="#2c3e50"
                          fontFamily="mono"
                          fontWeight="600"
                        >
                          {selectedParam.parameter_unit}
                        </Text>
                      </Flex>
                      <Flex
                        justify="space-between"
                        py="8px"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                          Parameter ID
                        </Text>
                        <Text fontSize="13px" color="#2c3e50" fontFamily="mono">
                          #{selectedParam.id}
                        </Text>
                      </Flex>
                    </VStack>
                  </Box>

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
                      Description & Notes
                    </Text>
                    <Box
                      p="12px"
                      bg="#fafbfc"
                      border="1px solid #e8ecf1"
                      borderRadius="6px"
                    >
                      <Text
                        fontSize="12.5px"
                        color={selectedParam.description ? "#2c3e50" : "#94a3b8"}
                        lineHeight="1.5"
                      >
                        {selectedParam.description ||
                          "No additional description entered for this specification parameter."}
                      </Text>
                    </Box>
                  </Box>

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
                      System & Audit Details
                    </Text>
                    <VStack align="stretch" spacing="0">
                      <Flex
                        justify="space-between"
                        py="8px"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                          Hospital / Organization
                        </Text>
                        <Text fontSize="13px" color="#2c3e50">
                          {selectedParam.hospital_name ||
                            `Hospital ID #${selectedParam.hospital_id}`}
                        </Text>
                      </Flex>
                      <Flex
                        justify="space-between"
                        py="8px"
                        borderBottom="1px solid #f0f2f5"
                      >
                        <Text fontSize="12px" fontWeight="500" color="#7f8c9b">
                          Last Updated
                        </Text>
                        <Text fontSize="13px" color="#2c3e50">
                          {formatDate(
                            selectedParam.updated_at || selectedParam.created_at
                          )}
                        </Text>
                      </Flex>
                    </VStack>
                  </Box>
                </VStack>
              </VStack>
            )}
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #e8ecf1"
            justify="flex-end"
            gap="10px"
            flexShrink={0}
          >
            <Button
              variant="outline"
              onClick={viewModal.onClose}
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
              _hover={{ bg: "#1557b0" }}
              _active={{ bg: "#0d47a1" }}
              onClick={() => handleOpenEdit(selectedParam)}
            >
              Edit Parameter
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          2. ADD / EDIT PARAMETER MODAL
      ────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={formModal.isOpen}
        onClose={formModal.onClose}
        isCentered
        size="lg"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #e8ecf1"
          maxW="640px"
          w="calc(100% - 48px)"
          maxH="calc(100vh - 80px)"
          my="auto"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #e8ecf1"
            align="center"
            gap="14px"
            flexShrink={0}
          >
            <Avatar
              size="sm"
              bg="#1a73e8"
              color="white"
              icon={<FaSlidersH fontSize="13px" />}
            />
            <Box flex="1" minW="0">
              <Text
                fontSize="16px"
                fontWeight="600"
                color="#2c3e50"
                lineHeight="1.3"
              >
                {isEditing
                  ? "Edit Specification Parameter"
                  : "New Specification Parameter"}
              </Text>
              <Text fontSize="11.5px" color="#7f8c9b" lineHeight="1.3" mt="2px">
                {isEditing
                  ? `Editing details for ${selectedParam?.parameter_name}`
                  : "Define technical measurement parameter name and standard unit"}
              </Text>
            </Box>

            <Badge
              bg={isEditing ? "#fef3c7" : "#e8f0fe"}
              color={isEditing ? "#d97706" : "#1a73e8"}
              borderRadius="4px"
              px="8px"
              py="3px"
              fontSize="10px"
              fontWeight="600"
              textTransform="uppercase"
            >
              {isEditing ? "Editing" : "New"}
            </Badge>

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

          {/* Form Body */}
          <Box
            px="24px"
            py="20px"
            overflowY="auto"
            flex="1"
            sx={{
              "&::-webkit-scrollbar": { width: "5px" },
              "&::-webkit-scrollbar-track": { background: "transparent" },
              "&::-webkit-scrollbar-thumb": {
                background: "#d0d5dd",
                borderRadius: "3px",
              },
              "&::-webkit-scrollbar-thumb:hover": { background: "#b0b8c4" },
            }}
          >
            <VStack spacing="18px" align="stretch">
              {/* Parameter Name */}
              <FormControl isRequired isInvalid={!!formErrors.parameter_name}>
                <FormLabel
                  fontSize="11.5px"
                  fontWeight="500"
                  color="#7f8c9b"
                  mb="4px"
                >
                  Parameter Name
                </FormLabel>
                <Input
                  placeholder="e.g. Operating Voltage, Max Temperature, Weight, Flow Rate"
                  value={formData.parameter_name}
                  onChange={(e) =>
                    handleFormChange("parameter_name", e.target.value)
                  }
                  maxLength={100}
                  sx={inputStyles}
                />
                {formErrors.parameter_name ? (
                  <FormErrorMessage fontSize="11px">
                    {formErrors.parameter_name}
                  </FormErrorMessage>
                ) : (
                  <Text fontSize="11px" color="#94a3b8" mt="3px">
                    Name must be unique within your facility
                  </Text>
                )}
              </FormControl>

              {/* Parameter Unit */}
              <FormControl isRequired isInvalid={!!formErrors.parameter_unit}>
                <FormLabel
                  fontSize="11.5px"
                  fontWeight="500"
                  color="#7f8c9b"
                  mb="4px"
                >
                  Measurement Unit
                </FormLabel>
                <Input
                  placeholder="e.g. V, Watt, kg, mm, RPM, °C, Litres, dB"
                  value={formData.parameter_unit}
                  onChange={(e) =>
                    handleFormChange("parameter_unit", e.target.value)
                  }
                  maxLength={100}
                  sx={inputStyles}
                />
                {formErrors.parameter_unit && (
                  <FormErrorMessage fontSize="11px">
                    {formErrors.parameter_unit}
                  </FormErrorMessage>
                )}

                {/* Quick Unit Presets */}
                <Box mt="8px">
                  <Text fontSize="10.5px" color="#7f8c9b" mb="6px">
                    Quick suggestions:
                  </Text>
                  <Wrap spacing="5px">
                    {PRESET_UNITS.map((unit) => (
                      <WrapItem key={unit}>
                        <Button
                          size="xs"
                          h="22px"
                          px="8px"
                          borderRadius="4px"
                          fontSize="10.5px"
                          fontWeight="500"
                          variant="outline"
                          borderColor={
                            formData.parameter_unit === unit
                              ? "#1a73e8"
                              : "#e2e8f0"
                          }
                          bg={
                            formData.parameter_unit === unit
                              ? "#e8f0fe"
                              : "#f8f9fb"
                          }
                          color={
                            formData.parameter_unit === unit
                              ? "#1a73e8"
                              : "#475569"
                          }
                          onClick={() => handleFormChange("parameter_unit", unit)}
                          _hover={{ bg: "#f1f5f9" }}
                        >
                          {unit}
                        </Button>
                      </WrapItem>
                    ))}
                  </Wrap>
                </Box>
              </FormControl>

              {/* Description */}
              <FormControl>
                <FormLabel
                  fontSize="11.5px"
                  fontWeight="500"
                  color="#7f8c9b"
                  mb="4px"
                >
                  Description (Optional)
                </FormLabel>
                <Textarea
                  placeholder="Provide brief context or standard testing notes for this specification parameter…"
                  value={formData.description}
                  onChange={(e) =>
                    handleFormChange("description", e.target.value)
                  }
                  rows={3}
                  bg="#fafbfc"
                  border="1px solid #e8ecf1"
                  borderRadius="6px"
                  fontSize="12.5px"
                  color="#2c3e50"
                  _hover={{ borderColor: "#d0d5dd" }}
                  _focus={{
                    borderColor: "#1a73e8",
                    boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
                    bg: "white",
                  }}
                />
              </FormControl>
            </VStack>
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #e8ecf1"
            justify="flex-end"
            gap="10px"
            flexShrink={0}
          >
            <Button
              variant="outline"
              onClick={formModal.onClose}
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
              px="18px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#1557b0" }}
              _active={{ bg: "#0d47a1" }}
              isLoading={isSubmitting}
              loadingText="Saving…"
              onClick={handleSaveParameter}
            >
              {isEditing ? "Save Changes" : "Create Parameter"}
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          3. DELETE ALERT DIALOG
      ────────────────────────────────────────────────────────── */}
      <AlertDialog
        isOpen={deleteDialog.isOpen}
        leastDestructiveRef={cancelDeleteRef}
        onClose={deleteDialog.onClose}
      >
        <AlertDialogOverlay bg="blackAlpha.200">
          <AlertDialogContent
            borderRadius="10px"
            boxShadow="0 8px 32px rgba(0,0,0,0.12)"
            border="1px solid #e8ecf1"
          >
            <AlertDialogHeader
              fontSize="13px"
              fontWeight="600"
              color="#2c3e50"
              pb="8px"
            >
              Delete Specification Parameter
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete parameter{" "}
              <Text as="span" fontWeight="600" color="#2c3e50">
                "{deleteTarget?.parameter_name}"
              </Text>
              ? This action cannot be undone and will permanently remove this
              specification parameter from the registry.
            </AlertDialogBody>

            <AlertDialogFooter pt="8px">
              <Button
                ref={cancelDeleteRef}
                onClick={deleteDialog.onClose}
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
                onClick={handleDeleteParam}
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

export default ItemSpecsParameterPage;
