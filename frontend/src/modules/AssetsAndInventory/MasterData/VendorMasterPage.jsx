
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
  Select,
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
  Switch,
  Badge,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaEye,
  FaPhone,
  FaEnvelope,
  FaBuilding,
  FaMapMarkerAlt,
  FaIdCard,
  FaHashtag,
  FaCheckCircle,
  FaTimesCircle,
  FaGlobe,
  FaFileInvoice,
} from "react-icons/fa";
import { vendormasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

const INITIAL_FORM = {
  company_name: "",
  vendor_name: "",
  vendor_code: "",
  tax_no: "",
  contact_number: "",
  email: "",
  building_street: "",
  city: "",
  district: "",
  state: "",
  country: "India",
  pin_no: "",
  is_active: true,
};

const VendorMasterPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const toast = useToast();

  // Data states
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Search & Filter & Pagination states
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    pages: 1,
  });

  // Modal disclosures
  const viewModal = useDisclosure();
  const formModal = useDisclosure();
  const deleteDialog = useDisclosure();
  const cancelDeleteRef = useRef();

  // Active items for modals
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [isEditing, setIsEditing] = useState(false);

  // Fetch vendors from backend
  const fetchVendors = async () => {
    setLoading(true);
    try {
      const params = {
        hospital_id,
        page,
        limit: pageSize,
        search: searchTerm.trim() || undefined,
        is_active: statusFilter === "all" ? undefined : statusFilter === "active",
        sortBy: "created_at",
        sortOrder: "DESC",
      };

      const res = await vendormasterAPI.getAllVendors(params);

      if (res.data?.success) {
        setVendors(res.data.data || []);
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
        setVendors(res.data.data);
        setPagination({
          total: res.data.data.length,
          page,
          limit: pageSize,
          pages: Math.ceil(res.data.data.length / pageSize) || 1,
        });
      } else if (Array.isArray(res.data)) {
        setVendors(res.data);
        setPagination({
          total: res.data.length,
          page,
          limit: pageSize,
          pages: Math.ceil(res.data.length / pageSize) || 1,
        });
      }
    } catch (error) {
      console.error("Error fetching vendors:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to fetch vendors",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVendors();
  }, [hospital_id, page, pageSize, statusFilter]);

  // Debounced / triggered search
  useEffect(() => {
    const handler = setTimeout(() => {
      setPage(1);
      fetchVendors();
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

  const getVendorAvatar = (vendor) => {
    const colors = ["#111111", "#166534", "#4A3FD1", "#ea580c", "#dc2626", "#0284c7"];
    const idVal = vendor?.vendor_id || vendor?.vendor_name?.length || 0;
    const color = colors[idVal % colors.length];
    const name = vendor?.company_name || vendor?.vendor_name || "Vendor";

    return (
      <Avatar
        size="sm"
        name={name}
        bg={color}
        color="white"
        fontWeight="600"
        fontSize="11px"
      />
    );
  };

  // Form Validation
  const validateForm = () => {
    const errors = {};

    if (!formData.company_name.trim()) {
      errors.company_name = "Company name is required";
    }

    if (!formData.vendor_name.trim()) {
      errors.vendor_name = "Vendor / Contact name is required";
    }

    if (formData.email && formData.email.trim()) {
      if (!EMAIL_REGEX.test(formData.email.trim())) {
        errors.email = "Please enter a valid email address";
      }
    }

    if (formData.contact_number && formData.contact_number.trim()) {
      if (!PHONE_REGEX.test(formData.contact_number.trim())) {
        errors.contact_number = "Phone number must be between 7 and 20 digits/symbols";
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Form Actions
  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedVendor(null);
    setFormData(INITIAL_FORM);
    setFormErrors({});
    formModal.onOpen();
  };

  const handleOpenEdit = (vendor) => {
    setIsEditing(true);
    setSelectedVendor(vendor);
    setFormData({
      company_name: vendor.company_name || "",
      vendor_name: vendor.vendor_name || "",
      vendor_code: vendor.vendor_code || "",
      tax_no: vendor.tax_no || "",
      contact_number: vendor.contact_number || "",
      email: vendor.email || "",
      building_street: vendor.building_street || "",
      city: vendor.city || "",
      district: vendor.district || "",
      state: vendor.state || "",
      country: vendor.country || "India",
      pin_no: vendor.pin_no || "",
      is_active: vendor.is_active ?? true,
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

  const handleSaveVendor = async () => {
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please check all required and highlighted fields.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        company_name: formData.company_name.trim(),
        vendor_name: formData.vendor_name.trim(),
        vendor_code: formData.vendor_code.trim() || null,
        tax_no: formData.tax_no.trim() || null,
        contact_number: formData.contact_number.trim() || null,
        email: formData.email.trim() || null,
        building_street: formData.building_street.trim() || null,
        city: formData.city.trim() || null,
        district: formData.district.trim() || null,
        state: formData.state.trim() || null,
        country: formData.country.trim() || null,
        pin_no: formData.pin_no.trim() || null,
        is_active: formData.is_active,
      };

      if (isEditing && selectedVendor?.vendor_id) {
        await vendormasterAPI.updateVendor(selectedVendor.vendor_id, payload);
        toast({
          title: "Vendor Updated",
          description: "Vendor details have been saved successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        await vendormasterAPI.createVendor({
          hospital_id,
          ...payload,
        });
        toast({
          title: "Vendor Created",
          description: "New vendor registered successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      formModal.onClose();
      fetchVendors();
    } catch (error) {
      console.error("Error saving vendor:", error);
      toast({
        title: "Save Failed",
        description:
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Could not save vendor information",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // View action
  const handleViewVendor = (vendor) => {
    setSelectedVendor(vendor);
    viewModal.onOpen();
  };

  // Delete actions
  const handleConfirmDelete = (vendor) => {
    setDeleteTarget(vendor);
    deleteDialog.onOpen();
  };

  const handleDeleteVendor = async () => {
    if (!deleteTarget?.vendor_id) return;

    try {
      await vendormasterAPI.deleteVendor(deleteTarget.vendor_id);
      toast({
        title: "Vendor Removed",
        description: `Vendor "${deleteTarget.company_name}" has been deleted successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      deleteDialog.onClose();
      setDeleteTarget(null);
      fetchVendors();
    } catch (error) {
      console.error("Error deleting vendor:", error);
      toast({
        title: "Delete Failed",
        description:
          error.response?.data?.message ||
          "Could not delete vendor. They may be linked to active contracts or purchase orders.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    }
  };

  // Quick status toggle
  const handleToggleStatus = async (vendor, e) => {
    e.stopPropagation();
    try {
      await vendormasterAPI.updateVendor(vendor.vendor_id, {
        is_active: !vendor.is_active,
      });
      toast({
        title: "Status Changed",
        description: `Vendor is now ${!vendor.is_active ? "Active" : "Inactive"}.`,
        status: "info",
        duration: 2000,
        isClosable: true,
      });
      fetchVendors();
    } catch (error) {
      toast({
        title: "Status Update Failed",
        description: error.response?.data?.message || "Could not change status.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // UI styling tokens matching Patients.jsx
  const inputStyles = {
    bg: "#fafbfc",
    border: "1px solid #EFEFEF",
    borderRadius: "6px",
    fontSize: "12.5px",
    color: "#161616",
    h: "34px",
    _hover: { borderColor: "#d0d5dd" },
    _focus: {
      borderColor: "#111111",
      boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
      bg: "white",
    },
  };

  return (
    <Box>
      {/* ── Page Header (Identical to Patients.jsx) ── */}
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
              Vendor Registry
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
                {pagination.total}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#969696">
            Manage and view all registered vendor and supplier records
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
          onClick={handleOpenAdd}
        >
          New Vendor
        </Button>
      </Flex>

      {/* ── Search + Filters (Identical to Patients.jsx) ── */}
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
          placeholder="Search by vendor name, company, code, tax ID, phone, email, address…"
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

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Status Filter */}
        <Select
          size="xs"
          w="130px"
          h="28px"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          borderRadius="6px"
          borderColor="#EFEFEF"
          fontSize="11.5px"
          color="#161616"
          _focus={{ borderColor: "#111111" }}
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
        </Select>

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} display={{ base: "none", md: "block" }} />

        <Text fontSize="11px" color="#969696" flexShrink={0} whiteSpace="nowrap">
          {vendors.length} of {pagination.total} vendors
        </Text>
      </Flex>

      {/* ── Vendor Table / States ── */}
      {loading ? (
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
              Loading vendor records…
            </Text>
          </VStack>
        </Flex>
      ) : vendors.length > 0 ? (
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
                  Vendor / Company
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Code & Tax No
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Contact Info
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Location / Address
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
                  w="110px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {vendors.map((vendor) => {
                const isActive = vendor.is_active ?? true;
                const locationSummary = [
                  vendor.city,
                  vendor.state,
                  vendor.country,
                ]
                  .filter(Boolean)
                  .join(", ") || vendor.address || "—";

                return (
                  <Tr
                    key={vendor.vendor_id}
                    _hover={{ bg: "#F1F1F1" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleViewVendor(vendor)}
                  >
                    {/* Vendor / Company */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        {getVendorAvatar(vendor)}
                        <Box minW="0">
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#161616"
                            lineHeight="1.3"
                            noOfLines={1}
                          >
                            {vendor.company_name}
                          </Text>
                          <Text
                            fontSize="11px"
                            color="#969696"
                            lineHeight="1.3"
                            noOfLines={1}
                          >
                            Contact: {vendor.vendor_name}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Code & Tax No */}
                    <Td py="10px">
                      <VStack align="start" spacing="3px">
                        {vendor.vendor_code ? (
                          <Flex
                            bg="#f1f5f9"
                            borderRadius="4px"
                            px="6px"
                            py="1px"
                            align="center"
                            gap="4px"
                          >
                            <Text fontSize="11px" fontWeight="600" color="#334155" fontFamily="mono">
                              {vendor.vendor_code}
                            </Text>
                          </Flex>
                        ) : (
                          <Text fontSize="11px" color="#b0b8c4">
                            No Code
                          </Text>
                        )}
                        {vendor.tax_no ? (
                          <Text fontSize="11px" color="#5f6b7a" lineHeight="1.2">
                            Tax: <Text as="span" fontWeight="500" color="#161616">{vendor.tax_no}</Text>
                          </Text>
                        ) : (
                          <Text fontSize="11px" color="#b0b8c4">
                            Tax: —
                          </Text>
                        )}
                      </VStack>
                    </Td>

                    {/* Contact Info */}
                    <Td py="10px">
                      <VStack align="start" spacing="2px">
                        {vendor.contact_number && (
                          <HStack spacing="5px">
                            <Box w="3px" h="3px" borderRadius="50%" bg="#bdc3c7" flexShrink={0} />
                            <Text fontSize="11.5px" color="#5f6b7a" noOfLines={1}>
                              {vendor.contact_number}
                            </Text>
                          </HStack>
                        )}
                        {vendor.email && (
                          <HStack spacing="5px">
                            <Box w="3px" h="3px" borderRadius="50%" bg="#bdc3c7" flexShrink={0} />
                            <Text fontSize="11.5px" color="#5f6b7a" noOfLines={1}>
                              {vendor.email}
                            </Text>
                          </HStack>
                        )}
                        {!vendor.contact_number && !vendor.email && (
                          <Text fontSize="11px" color="#b0b8c4">
                            —
                          </Text>
                        )}
                      </VStack>
                    </Td>

                    {/* Location */}
                    <Td py="10px">
                      <Text fontSize="12px" color="#161616" lineHeight="1.3" noOfLines={1}>
                        {locationSummary}
                      </Text>
                      {vendor.pin_no && (
                        <Text fontSize="11px" color="#969696" lineHeight="1.3">
                          PIN: {vendor.pin_no}
                        </Text>
                      )}
                    </Td>

                    {/* Status & Created */}
                    <Td py="10px">
                      <Flex align="center" gap="5px">
                        <Box
                          w="6px"
                          h="6px"
                          borderRadius="50%"
                          bg={isActive ? "#27ae60" : "#b0b8c4"}
                        />
                        <Text
                          fontSize="11.5px"
                          fontWeight="500"
                          color={isActive ? "#27ae60" : "#969696"}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </Text>
                      </Flex>
                      <Text fontSize="10.5px" color="#94a3b8" mt="2px">
                        {formatDate(vendor.created_at)}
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
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#F0EEFE", color: "#111111" }}
                            onClick={() => handleViewVendor(vendor)}
                            aria-label="View Vendor"
                          />
                        </Tooltip>

                        <Tooltip label="Edit Vendor" hasArrow placement="top">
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
                            onClick={() => handleOpenEdit(vendor)}
                            aria-label="Edit Vendor"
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
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                            onClick={() => handleConfirmDelete(vendor)}
                            aria-label="Delete Vendor"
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
            borderTop="1px solid #EFEFEF"
            bg="#fafbfc"
            justify="space-between"
            align="center"
            wrap="wrap"
            gap="8px"
          >
            <HStack spacing="8px">
              <Text fontSize="11.5px" color="#969696">
                Page {pagination.page} of {pagination.pages || 1}
              </Text>
              <Text fontSize="11px" color="#cbd5e1">
                •
              </Text>
              <Text fontSize="11.5px" color="#969696">
                Showing {vendors.length} records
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
                {Array.from({ length: Math.min(5, pagination.pages || 1) }, (_, i) => {
                  let pNum = i + 1;
                  if (pagination.pages > 5 && page > 3) {
                    pNum = page - 2 + i;
                    if (pNum > pagination.pages) pNum = pagination.pages - (4 - i);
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
                      bg={page === pNum ? "#111111" : "transparent"}
                      color={page === pNum ? "white" : "#5f6b7a"}
                      _hover={{ bg: page === pNum ? "#262629" : "#f1f5f9" }}
                      onClick={() => setPage(pNum)}
                    >
                      {pNum}
                    </Button>
                  );
                })}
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
                onClick={() => setPage((p) => Math.min(pagination.pages || 1, p + 1))}
                _hover={{ bg: "#f1f5f9" }}
              >
                Next
              </Button>
            </HStack>
          </Flex>
        </Box>
      ) : (
        /* ── Empty State (Identical to Patients.jsx) ── */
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
              <Icon as={FaBuilding} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm ? "No vendors match your search" : "No vendors registered yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm
                ? "Try adjusting your search terms or filters"
                : "Add your first vendor record to get started"}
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
                onClick={handleOpenAdd}
              >
                New Vendor
              </Button>
            )}
          </VStack>
        </Flex>
      )}

    
      <Modal
        onClose={viewModal.onClose}
        isOpen={viewModal.isOpen}
        isCentered
        size="xl"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          maxW="880px"
          w="calc(100% - 48px)"
          maxH="calc(100vh - 80px)"
          my="auto"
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
            {selectedVendor && getVendorAvatar(selectedVendor)}

            <Box flex="1" minW="0">
              <Text
                fontSize="18px"
                fontWeight="600"
                color="#161616"
                lineHeight="1.3"
                noOfLines={1}
              >
                {selectedVendor?.company_name || "Vendor Details"}
              </Text>
              <Text fontSize="12px" color="#969696" lineHeight="1.3" mt="2px">
                Contact Person: {selectedVendor?.vendor_name || "—"}
                {selectedVendor?.vendor_code ? ` • Code: ${selectedVendor.vendor_code}` : ""}
              </Text>
            </Box>

            {selectedVendor && (
              <Flex align="center" gap="5px" flexShrink={0}>
                <Box
                  w="6px"
                  h="6px"
                  borderRadius="50%"
                  bg={selectedVendor.is_active ? "#27ae60" : "#b0b8c4"}
                />
                <Text
                  fontSize="11px"
                  fontWeight="500"
                  color={selectedVendor.is_active ? "#27ae60" : "#969696"}
                >
                  {selectedVendor.is_active ? "Active" : "Inactive"}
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
            {selectedVendor && (
              <VStack spacing="20px" align="stretch">
                {/* Summary bar */}
                <Flex
                  gap="24px"
                  px="16px"
                  py="12px"
                  bg="#F1F1F1"
                  borderRadius="8px"
                  border="1px solid #EFEFEF"
                  align="center"
                  wrap="wrap"
                >
                  {selectedVendor.vendor_code && (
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
                      <Text fontSize="13px" color="#161616" fontWeight="600" fontFamily="mono">
                        {selectedVendor.vendor_code}
                      </Text>
                    </Flex>
                  )}

                  {selectedVendor.tax_no && (
                    <Flex align="center" gap="6px">
                      <Text
                        fontSize="10px"
                        color="#b0b8c4"
                        fontWeight="600"
                        textTransform="uppercase"
                        letterSpacing="0.04em"
                      >
                        Tax / GST
                      </Text>
                      <Text fontSize="13px" color="#161616" fontWeight="500">
                        {selectedVendor.tax_no}
                      </Text>
                    </Flex>
                  )}

                  {selectedVendor.contact_number && (
                    <Flex align="center" gap="6px">
                      <Text
                        fontSize="10px"
                        color="#b0b8c4"
                        fontWeight="600"
                        textTransform="uppercase"
                        letterSpacing="0.04em"
                      >
                        Phone
                      </Text>
                      <Text fontSize="13px" color="#161616" fontWeight="500">
                        {selectedVendor.contact_number}
                      </Text>
                    </Flex>
                  )}

                  {selectedVendor.email && (
                    <Flex align="center" gap="6px">
                      <Text
                        fontSize="10px"
                        color="#b0b8c4"
                        fontWeight="600"
                        textTransform="uppercase"
                        letterSpacing="0.04em"
                      >
                        Email
                      </Text>
                      <Text fontSize="13px" color="#161616" fontWeight="400">
                        {selectedVendor.email}
                      </Text>
                    </Flex>
                  )}

                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Registered
                    </Text>
                    <Text fontSize="13px" color="#161616" fontWeight="400">
                      {formatDate(selectedVendor.created_at)}
                    </Text>
                  </Flex>
                </Flex>

                {/* Two Column Grid */}
                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="24px">
                  {/* Left Column: Vendor & Company, Contact */}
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
                        borderBottom="1px solid #EFEFEF"
                      >
                        Company & Identification
                      </Text>
                      <VStack align="stretch" spacing="0">
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Company Name
                          </Text>
                          <Text fontSize="13px" color="#161616" fontWeight="500">
                            {selectedVendor.company_name}
                          </Text>
                        </Flex>
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Contact Person
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {selectedVendor.vendor_name}
                          </Text>
                        </Flex>
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Vendor Code
                          </Text>
                          <Text fontSize="13px" color="#161616" fontFamily="mono">
                            {selectedVendor.vendor_code || "—"}
                          </Text>
                        </Flex>
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Tax / GST No
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {selectedVendor.tax_no || "—"}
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
                        borderBottom="1px solid #EFEFEF"
                      >
                        Contact Information
                      </Text>
                      <VStack align="stretch" spacing="0">
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Phone Number
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {selectedVendor.contact_number || "—"}
                          </Text>
                        </Flex>
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Email Address
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {selectedVendor.email || "—"}
                          </Text>
                        </Flex>
                      </VStack>
                    </Box>
                  </VStack>

                  {/* Right Column: Address & Audit */}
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
                        borderBottom="1px solid #EFEFEF"
                      >
                        Location & Address Details
                      </Text>
                      <VStack align="stretch" spacing="0">
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Building / Street
                          </Text>
                          <Text fontSize="13px" color="#161616" textAlign="right">
                            {selectedVendor.building_street || "—"}
                          </Text>
                        </Flex>
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            City
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {selectedVendor.city || "—"}
                          </Text>
                        </Flex>
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            District
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {selectedVendor.district || "—"}
                          </Text>
                        </Flex>
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            State
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {selectedVendor.state || "—"}
                          </Text>
                        </Flex>
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Country
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {selectedVendor.country || "—"}
                          </Text>
                        </Flex>
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Postal PIN Code
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {selectedVendor.pin_no || "—"}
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
                        borderBottom="1px solid #EFEFEF"
                      >
                        Record Audit
                      </Text>
                      <VStack align="stretch" spacing="0">
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Hospital
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {selectedVendor.hospital_name || `ID #${selectedVendor.hospital_id}`}
                          </Text>
                        </Flex>
                        <Flex justify="space-between" py="8px" borderBottom="1px solid #f0f2f5">
                          <Text fontSize="12px" fontWeight="500" color="#969696">
                            Last Updated
                          </Text>
                          <Text fontSize="13px" color="#161616">
                            {formatDate(selectedVendor.updated_at || selectedVendor.created_at)}
                          </Text>
                        </Flex>
                      </VStack>
                    </Box>
                  </VStack>
                </Grid>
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
              bg="#111111"
              color="white"
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#262629" }}
              _active={{ bg: "#111111" }}
              onClick={() => handleOpenEdit(selectedVendor)}
            >
              Edit Vendor
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          2. ADD / EDIT VENDOR MODAL
      ────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={formModal.isOpen}
        onClose={formModal.onClose}
        isCentered
        size="xl"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          maxW="820px"
          w="calc(100% - 48px)"
          maxH="calc(100vh - 80px)"
          my="auto"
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
            <Avatar
              size="sm"
              bg="#111111"
              color="white"
              icon={<FaBuilding fontSize="13px" />}
            />
            <Box flex="1" minW="0">
              <Text
                fontSize="16px"
                fontWeight="600"
                color="#161616"
                lineHeight="1.3"
              >
                {isEditing ? "Edit Vendor Details" : "Register New Vendor"}
              </Text>
              <Text fontSize="11.5px" color="#969696" lineHeight="1.3" mt="2px">
                {isEditing
                  ? `Updating record for ${selectedVendor?.company_name}`
                  : "Enter vendor company and contact information according to system records"}
              </Text>
            </Box>

            <Badge
              bg={isEditing ? "#fef3c7" : "#F0EEFE"}
              color={isEditing ? "#d97706" : "#111111"}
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
              color="#969696"
              borderRadius="6px"
              _hover={{ bg: "#f5f7fa", color: "#161616" }}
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
            <VStack spacing="20px" align="stretch">
              {/* SECTION 1: IDENTITY */}
              <Box>
                <Text
                  fontSize="11px"
                  fontWeight="600"
                  color="#5f6b7a"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  mb="12px"
                  pb="6px"
                  borderBottom="1px solid #EFEFEF"
                >
                  Company & Vendor Identity
                </Text>
                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="14px">
                  <GridItem>
                    <FormControl isRequired isInvalid={!!formErrors.company_name}>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        Company Name
                      </FormLabel>
                      <Input
                        placeholder="e.g. Acme Healthcare Supplies Pvt Ltd"
                        value={formData.company_name}
                        onChange={(e) => handleFormChange("company_name", e.target.value)}
                        maxLength={100}
                        sx={inputStyles}
                      />
                      {formErrors.company_name && (
                        <FormErrorMessage fontSize="11px">{formErrors.company_name}</FormErrorMessage>
                      )}
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl isRequired isInvalid={!!formErrors.vendor_name}>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        Vendor / Contact Person
                      </FormLabel>
                      <Input
                        placeholder="e.g. Rajesh Sharma"
                        value={formData.vendor_name}
                        onChange={(e) => handleFormChange("vendor_name", e.target.value)}
                        maxLength={200}
                        sx={inputStyles}
                      />
                      {formErrors.vendor_name && (
                        <FormErrorMessage fontSize="11px">{formErrors.vendor_name}</FormErrorMessage>
                      )}
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        Vendor Code (Unique ID)
                      </FormLabel>
                      <Input
                        placeholder="e.g. VND-2024-001"
                        value={formData.vendor_code}
                        onChange={(e) => handleFormChange("vendor_code", e.target.value.toUpperCase())}
                        maxLength={30}
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        Tax / GST Number
                      </FormLabel>
                      <Input
                        placeholder="e.g. 36AABCB1234F1Z8"
                        value={formData.tax_no}
                        onChange={(e) => handleFormChange("tax_no", e.target.value.toUpperCase())}
                        maxLength={150}
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>
                </Grid>
              </Box>

              {/* SECTION 2: CONTACT DETAILS */}
              <Box>
                <Text
                  fontSize="11px"
                  fontWeight="600"
                  color="#5f6b7a"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  mb="12px"
                  pb="6px"
                  borderBottom="1px solid #EFEFEF"
                >
                  Contact Information
                </Text>
                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="14px">
                  <GridItem>
                    <FormControl isInvalid={!!formErrors.contact_number}>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        Contact Phone Number
                      </FormLabel>
                      <Input
                        placeholder="e.g. +91 9876543210"
                        value={formData.contact_number}
                        onChange={(e) => handleFormChange("contact_number", e.target.value)}
                        maxLength={20}
                        sx={inputStyles}
                      />
                      {formErrors.contact_number && (
                        <FormErrorMessage fontSize="11px">{formErrors.contact_number}</FormErrorMessage>
                      )}
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl isInvalid={!!formErrors.email}>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        Email Address
                      </FormLabel>
                      <Input
                        type="email"
                        placeholder="e.g. info@vendorcompany.com"
                        value={formData.email}
                        onChange={(e) => handleFormChange("email", e.target.value)}
                        maxLength={150}
                        sx={inputStyles}
                      />
                      {formErrors.email && (
                        <FormErrorMessage fontSize="11px">{formErrors.email}</FormErrorMessage>
                      )}
                    </FormControl>
                  </GridItem>
                </Grid>
              </Box>

              {/* SECTION 3: ADDRESS DETAILS */}
              <Box>
                <Text
                  fontSize="11px"
                  fontWeight="600"
                  color="#5f6b7a"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  mb="12px"
                  pb="6px"
                  borderBottom="1px solid #EFEFEF"
                >
                  Address Information
                </Text>
                <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap="14px">
                  <GridItem colSpan={{ base: 1, md: 3 }}>
                    <FormControl>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        Building / Street Address
                      </FormLabel>
                      <Input
                        placeholder="Plot No, Street, Landmark"
                        value={formData.building_street}
                        onChange={(e) => handleFormChange("building_street", e.target.value)}
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        City
                      </FormLabel>
                      <Input
                        placeholder="City"
                        value={formData.city}
                        onChange={(e) => handleFormChange("city", e.target.value)}
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        District
                      </FormLabel>
                      <Input
                        placeholder="District"
                        value={formData.district}
                        onChange={(e) => handleFormChange("district", e.target.value)}
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        State
                      </FormLabel>
                      <Input
                        placeholder="State"
                        value={formData.state}
                        onChange={(e) => handleFormChange("state", e.target.value)}
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        Country
                      </FormLabel>
                      <Input
                        placeholder="Country"
                        value={formData.country}
                        onChange={(e) => handleFormChange("country", e.target.value)}
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl>
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="4px">
                        PIN / Postal Code
                      </FormLabel>
                      <Input
                        placeholder="PIN Code"
                        value={formData.pin_no}
                        onChange={(e) => handleFormChange("pin_no", e.target.value)}
                        maxLength={15}
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>

                  <GridItem>
                    <FormControl display="flex" flexDirection="column" justifyContent="center">
                      <FormLabel fontSize="11.5px" fontWeight="500" color="#969696" mb="6px">
                        Vendor Status
                      </FormLabel>
                      <Flex align="center" gap="10px">
                        <Switch
                          id="is_active_switch"
                          isChecked={formData.is_active}
                          onChange={(e) => handleFormChange("is_active", e.target.checked)}
                          colorScheme="green"
                          size="md"
                        />
                        <Text fontSize="12px" fontWeight="500" color={formData.is_active ? "#27ae60" : "#969696"}>
                          {formData.is_active ? "Active" : "Inactive"}
                        </Text>
                      </Flex>
                    </FormControl>
                  </GridItem>
                </Grid>
              </Box>
            </VStack>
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
              bg="#111111"
              color="white"
              size="sm"
              h="32px"
              px="18px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#262629" }}
              _active={{ bg: "#111111" }}
              isLoading={isSubmitting}
              loadingText="Saving…"
              onClick={handleSaveVendor}
            >
              {isEditing ? "Save Changes" : "Create Vendor"}
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          3. DELETE ALERT DIALOG (Exact replica of Patients.jsx)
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
            border="1px solid #EFEFEF"
          >
            <AlertDialogHeader
              fontSize="13px"
              fontWeight="600"
              color="#161616"
              pb="8px"
            >
              Delete Vendor
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete vendor{" "}
              <Text as="span" fontWeight="600" color="#161616">
                "{deleteTarget?.company_name}"
              </Text>
              ? This action cannot be undone and records associated with this
              vendor may be impacted.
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
                onClick={handleDeleteVendor}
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

export default VendorMasterPage;