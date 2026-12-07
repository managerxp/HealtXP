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
  Text,
  Flex,
  Input,
  HStack,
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
  VStack,
  Tooltip,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaFlask,
  FaProcedures,
  FaBed,
  FaUtensils,
  FaTag,
  FaLayerGroup,
  FaStethoscope,
} from "react-icons/fa";
import axios from "axios";
import { useAuth } from "../../context/AuthContext";
import ServiceMappingModal from "./ServiceMappingModal";

const RevisedServiceItemMapping = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const userCurrency = user?.currency;
  const toast = useToast();

  // Modals disclosure
  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();
  const cancelDeleteRef = useRef();

  // State management
  const [loading, setLoading] = useState(true);
  const [serviceMappings, setServiceMappings] = useState([]);
  const [selectedMapping, setSelectedMapping] = useState(null);
  const [modalMode, setModalMode] = useState("create");
  const [searchTerm, setSearchTerm] = useState("");
  const [serviceTypeFilter, setServiceTypeFilter] = useState("all");
  const [deleteServiceId, setDeleteServiceId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Service types definition
  const serviceTypes = [
    { value: "labtest", label: "Lab Test" },
    { value: "procedure", label: "Procedures" },
    { value: "Operation Surgery", label: "Operation Surgery" },
    { value: "bed", label: "Bed" },
    { value: "meal", label: "Meal" },
    { value: "other", label: "Other" },
  ];

  // Fetch all service mappings
  const fetchServiceMappings = async () => {
    setLoading(true);
    try {
      const params = {};
      if (serviceTypeFilter !== "all") {
        params.service_type = serviceTypeFilter;
      }

      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/revised-service-map?hospital_id=${hospitalId}`,
        { params }
      );

      if (response.data.success || response.data.data) {
        setServiceMappings(response.data.data || []);
      }
    } catch (error) {
      console.error("Error fetching service mappings:", error);
      toast({
        title: "Error",
        description: "Failed to fetch service mappings",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServiceMappings();
  }, [serviceTypeFilter]);

  // Handle open create modal
  const handleOpenCreateModal = () => {
    setModalMode("create");
    setSelectedMapping(null);
    onOpen();
  };

  // Handle open edit modal
  const handleOpenEditModal = (mapping) => {
    setModalMode("edit");
    setSelectedMapping(mapping);
    onOpen();
  };

  // Handle save mapping
  const handleSaveMapping = async (data) => {
    setLoading(true);
    try {
      if (modalMode === "create") {
        await axios.post(
          `${import.meta.env.VITE_API_URL}/revised-service-map`,
          data
        );
        toast({
          title: "Success",
          description: "Service mapping created successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else if (modalMode === "edit" && selectedMapping) {
        await axios.put(
          `${import.meta.env.VITE_API_URL}/revised-service-map/${selectedMapping.service_id}`,
          data
        );
        toast({
          title: "Success",
          description: "Service mapping updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      fetchServiceMappings();
      onClose();
    } catch (error) {
      console.error("Error saving service mapping:", error);
      toast({
        title: "Error",
        description:
          error.response?.data?.message || "Failed to save service mapping",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Trigger delete dialog
  const promptDelete = (serviceId) => {
    setDeleteServiceId(serviceId);
    onDeleteOpen();
  };

  // Handle delete mapping confirmation
  const handleConfirmDelete = async () => {
    if (!deleteServiceId) return;

    setIsDeleting(true);
    try {
      await axios.delete(
        `${import.meta.env.VITE_API_URL}/revised-service-map/${deleteServiceId}`
      );
      toast({
        title: "Service mapping removed",
        description: "Service mapping deleted successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      setServiceMappings((prev) =>
        prev.filter((item) => item.service_id !== deleteServiceId)
      );
    } catch (error) {
      console.error("Error deleting service mapping:", error);

      // Handle 409 conflict error (foreign key constraint)
      if (error.response?.status === 409) {
        const errorData = error.response.data;
        toast({
          title: "Cannot Delete Service",
          description:
            errorData.details ||
            errorData.message ||
            "This service is being used in other records",
          status: "warning",
          duration: 6000,
          isClosable: true,
        });
      } else {
        toast({
          title: "Error",
          description:
            error.response?.data?.message ||
            error.response?.data?.details ||
            "Failed to delete service mapping",
          status: "error",
          duration: 4000,
          isClosable: true,
        });
      }
    } finally {
      setIsDeleting(false);
      setDeleteServiceId(null);
      onDeleteClose();
    }
  };

  // Helper to format date display
  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // Helper to get validity & active status
  const getValidityStatus = (mapping) => {
    if (!mapping.is_active) {
      return { label: "Inactive", color: "#7f8c9b", dot: "#b0b8c4" };
    }
    const today = new Date().toISOString().split("T")[0];
    const from = mapping.valid_from ? mapping.valid_from.toString().split("T")[0] : null;
    const to = mapping.valid_to ? mapping.valid_to.toString().split("T")[0] : null;

    if (to && to < today) {
      return { label: "Expired", color: "#d97706", dot: "#e67e22" };
    }
    if (from && from > today) {
      return { label: "Upcoming", color: "#2563eb", dot: "#3b82f6" };
    }
    return { label: "Active", color: "#27ae60", dot: "#27ae60" };
  };

  // Filter mappings based on search term
  const filteredMappings = serviceMappings.filter((mapping) => {
    const term = searchTerm.toLowerCase();
    return (
      searchTerm === "" ||
      mapping.service_name?.toLowerCase().includes(term) ||
      mapping.service_type?.toLowerCase().includes(term) ||
      mapping.service_ref_id?.toString().toLowerCase().includes(term) ||
      mapping.service_id?.toString().toLowerCase().includes(term) ||
      mapping.tax_name?.toLowerCase().includes(term) ||
      mapping.valid_from?.toString().toLowerCase().includes(term) ||
      mapping.valid_to?.toString().toLowerCase().includes(term)
    );
  });

  // Helper config for service types (styling & icons)
  const getServiceTypeMeta = (type) => {
    switch (type) {
      case "labtest":
        return {
          label: "Lab Test",
          icon: FaFlask,
          bg: "#e8f0fe",
          color: "#1a73e8",
          dotColor: "#1a73e8",
        };
      case "procedure":
        return {
          label: "Procedures",
          icon: FaProcedures,
          bg: "#f5f3ff",
          color: "#7c3aed",
          dotColor: "#7c3aed",
        };
      case "bed":
        return {
          label: "Bed",
          icon: FaBed,
          bg: "#f0fdf4",
          color: "#16a34a",
          dotColor: "#16a34a",
        };
      case "meal":
        return {
          label: "Meal",
          icon: FaUtensils,
          bg: "#fff7ed",
          color: "#ea580c",
          dotColor: "#ea580c",
        };
      case "Operation Surgery":
        return {
          label: "Operation Surgery",
          icon: FaStethoscope,
          bg: "#fdf2f8",
          color: "#be185d",
          dotColor: "#be185d",
        };
      default:
        return {
          label: type ? type.charAt(0).toUpperCase() + type.slice(1) : "Other",
          icon: FaTag,
          bg: "#f3f4f6",
          color: "#4b5563",
          dotColor: "#6b7280",
        };
    }
  };

  // Render loading state
  if (loading && serviceMappings.length === 0) {
    return (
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
            Loading service mappings…
          </Text>
        </VStack>
      </Flex>
    );
  }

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
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#2c3e50"
              lineHeight="1.2"
            >
              Service Item Mapping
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
                {serviceMappings.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Configure and manage billable services, procedures, beds, and lab tests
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
          onClick={handleOpenCreateModal}
        >
          New Mapping
        </Button>
      </Flex>

      {/* ── Search + Filters ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by service name, type, or reference ID…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#2c3e50"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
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

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        {/* Service Type Filter */}
        <Box flexShrink={0}>
          <Select
            size="sm"
            value={serviceTypeFilter}
            onChange={(e) => setServiceTypeFilter(e.target.value)}
            fontSize="12px"
            color="#2c3e50"
            borderRadius="6px"
            borderColor="#e8ecf1"
            _hover={{ borderColor: "#d0d5dd" }}
            _focus={{ borderColor: "#1a73e8", boxShadow: "none" }}
            h="28px"
            w="160px"
          >
            <option value="all">All Types</option>
            {serviceTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
        </Box>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        <Text
          fontSize="11px"
          color="#7f8c9b"
          flexShrink={0}
          whiteSpace="nowrap"
        >
          {filteredMappings.length} of {serviceMappings.length}
        </Text>
      </Flex>

      {/* ── Mappings Table ── */}
      {filteredMappings.length > 0 ? (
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
                  Service
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Type
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Reference
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Price
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Validity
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
                  w="90px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredMappings.map((mapping) => {
                const meta = getServiceTypeMeta(mapping.service_type);
                const statusMeta = getValidityStatus(mapping);
                const numericPrice = parseFloat(mapping.price);
                const formattedPrice = isNaN(numericPrice)
                  ? "0.00"
                  : numericPrice.toFixed(2);

                return (
                  <Tr
                    key={mapping.service_id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleOpenEditModal(mapping)}
                  >
                    {/* Service Name & ID */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        <Flex
                          w="30px"
                          h="30px"
                          borderRadius="6px"
                          bg={meta.bg}
                          color={meta.color}
                          align="center"
                          justify="center"
                          flexShrink={0}
                        >
                          <Icon as={meta.icon} fontSize="12px" />
                        </Flex>
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                          >
                            {mapping.service_name}
                          </Text>
                          <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                            ID #{mapping.service_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Service Type */}
                    <Td py="10px">
                      <Flex
                        bg={meta.bg}
                        borderRadius="4px"
                        px="7px"
                        py="2px"
                        display="inline-flex"
                        align="center"
                        gap="4px"
                      >
                        <Box
                          w="4px"
                          h="4px"
                          borderRadius="50%"
                          bg={meta.dotColor}
                        />
                        <Text
                          fontSize="11px"
                          fontWeight="500"
                          color={meta.color}
                        >
                          {meta.label}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Reference ID */}
                    <Td py="10px">
                      <VStack align="start" spacing="1px">
                        <Text
                          fontSize="12px"
                          color="#2c3e50"
                          lineHeight="1.3"
                          fontWeight="400"
                        >
                          Ref: {mapping.service_ref_id || "—"}
                        </Text>
                        {mapping.service_code && (
                          <Text fontSize="10.5px" color="#7f8c9b">
                            {mapping.service_code}
                            {mapping.service_category ? ` · ${mapping.service_category}` : ""}
                          </Text>
                        )}
                      </VStack>
                    </Td>

                    {/* Price & Tax */}
                    <Td py="10px">
                      <VStack align="start" spacing="1px">
                        <Text fontSize="12.5px" fontWeight="600" color="#2c3e50">
                          {(mapping.currency || userCurrency) ? `${mapping.currency || userCurrency} ` : ""}{formattedPrice}
                        </Text>
                        {mapping.tax_percent !== undefined && mapping.tax_percent !== null ? (
                          <Text fontSize="10.5px" color="#7f8c9b">
                            {mapping.tax_name || "Tax"} ({mapping.tax_percent}%)
                          </Text>
                        ) : null}
                      </VStack>
                    </Td>

                    {/* Validity Period */}
                    <Td py="10px">
                      <VStack align="start" spacing="1px">
                        <Text fontSize="11.5px" color="#2c3e50" fontWeight="500">
                          {formatDateDisplay(mapping.valid_from)}
                        </Text>
                        <Text
                          fontSize="10.5px"
                          color={mapping.valid_to ? "#7f8c9b" : "#16a34a"}
                        >
                          {mapping.valid_to ? `to ${formatDateDisplay(mapping.valid_to)}` : "Ongoing"}
                        </Text>
                      </VStack>
                    </Td>

                    {/* Status */}
                    <Td py="10px">
                      <Flex align="center" gap="5px">
                        <Box
                          w="5px"
                          h="5px"
                          borderRadius="50%"
                          bg={statusMeta.dot}
                        />
                        <Text
                          fontSize="11px"
                          fontWeight="500"
                          color={statusMeta.color}
                        >
                          {statusMeta.label}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Actions */}
                    <Td py="10px" onClick={(e) => e.stopPropagation()}>
                      <HStack spacing="2px" justify="center">
                        <Tooltip label="Edit" hasArrow placement="top">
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
                            onClick={() => handleOpenEditModal(mapping)}
                            aria-label="Edit mapping"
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
                            onClick={() => promptDelete(mapping.service_id)}
                            aria-label="Delete mapping"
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
        /* ── Empty state ── */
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
              <Icon as={FaLayerGroup} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm
                ? "No service mappings match your search"
                : "No service mappings yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm
                ? "Try adjusting your search query or filter"
                : "Add your first service item mapping to get started"}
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
                onClick={handleOpenCreateModal}
              >
                New Mapping
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── Create / Edit Modal ── */}
      <ServiceMappingModal
        isOpen={isOpen}
        onClose={onClose}
        mode={modalMode}
        selectedMapping={selectedMapping}
        onSave={handleSaveMapping}
        serviceTypes={serviceTypes}
      />

      {/* ── Delete Confirmation Dialog ── */}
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
            <AlertDialogHeader
              fontSize="13px"
              fontWeight="600"
              color="#2c3e50"
              pb="8px"
            >
              Delete Service Mapping
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete this service mapping? This action
              cannot be undone and will remove the mapping configuration.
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
                isDisabled={isDeleting}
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
                isLoading={isDeleting}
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

export default RevisedServiceItemMapping;
