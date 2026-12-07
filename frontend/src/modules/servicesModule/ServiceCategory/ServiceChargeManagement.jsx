// ServiceChargeManagement.jsx
import React, { useState, useEffect } from "react";
import {
  Box,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  HStack,
  IconButton,
  useDisclosure,
  Container,
  Heading,
  Badge,
  Text,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Flex,
  Spacer,
  Tooltip,
  Tag,
  TagLabel,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  SimpleGrid,
  VStack,
} from "@chakra-ui/react";
import {
  AddIcon,
  EditIcon,
  SearchIcon,
  CalendarIcon,
  InfoIcon,
} from "@chakra-ui/icons";
import { MdOutlineHistory } from "react-icons/md";
import ServiceChargeModal from "./ServiceChargeModal";
import axios from "axios";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";
import ServiceChargeRevisionModal from "./ServiceChargeRevisionModal";
import ServiceChargeRevisionDetailModal from "./ServiceChargeRevisionDetailModal";
import Pagination from "../../../components/Pagination/Pagination";

const pageSize = 4;
const ServiceChargeManagement = () => {
  const [currentPage, setCurrentPage] = useState(1);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: rIsOpen, onOpen: rOpen, onClose: rClose } = useDisclosure();
  const [serviceCharges, setServiceCharges] = useState([]);
  const [selectedCharge, setSelectedCharge] = useState(null);
  const [modalMode, setModalMode] = useState("create");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [selectedPatientType, setSelectedPatientType] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [revisionLoading, setRevisionLoading] = useState(false);
  const [revisions, setRevisions] = useState([]);

  // Patient types for filtering
  const patientTypes = [
    { value: "", label: "All Types" },
    { value: "OPD", label: "OPD" },
    { value: "IPD", label: "IPD" },
    { value: "Corporate", label: "Corporate" },
    { value: "Insurance", label: "Insurance" },
    { value: "Scheme", label: "Scheme" },
  ];

  //getAllServices
  const getAllServices = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/services`
      );
      const formattedServices = response.data.services.map((s) => ({
        service_id: s.service_id,
        service_code: s.service_code,
        service_name: s.service_name,
      }));
      setServices(formattedServices);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  //getAll services charges
  const getServiceCharges = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/services/charge`
      );
      // console.log(response.data);
      setServiceCharges(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getAllServices();
    getServiceCharges();
  }, []);

  const handleOpenCreateModal = () => {
    setModalMode("create");
    setSelectedCharge(null);
    onOpen();
  };

  //get charge revision with charge id
  const getChargeRevisionHistory = async (charge_id) => {
    // console.log(charge_id);
    setRevisionLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/services/charge-revision/${charge_id}`
      );
      // console.log(response.data);
      setRevisions(response.data);
      rOpen();
    } catch (error) {
      console.error(error);
    } finally {
      setRevisionLoading(false);
    }
  };

  const handleOpenEditModal = (charge) => {
    setModalMode("edit");
    setSelectedCharge(charge);
    onOpen();
  };

  const handleSaveServiceCharge = async (data, mode) => {
    try {
      let response;
      if (mode === "create") {
        // console.log(data);
        response = await axios.post(
          `${import.meta.env.VITE_API_URL}/services/charge`,
          data
        );
        // console.log(response);
        getServiceCharges();
        return response;
      } else {
        // console.log(data);
        response = await axios.put(
          `${import.meta.env.VITE_API_URL}/services/charge/${
            selectedCharge.charge_id
          }`,
          data
        );
        // console.log(response.data);
        getServiceCharges();
        setSelectedCharge(null);
        return response;
      }
    } catch (error) {
      console.error(error);
      throw error;
    }
  };

  // Filter service charges
  const filteredCharges = serviceCharges.filter((charge) => {
    const matchesSearch =
      charge.service_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      charge.service_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      charge.patient_type.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesService =
      !selectedService || charge.service_id === parseInt(selectedService);

    const matchesPatientType =
      !selectedPatientType || charge.patient_type === selectedPatientType;

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && charge.is_active) ||
      (statusFilter === "inactive" && !charge.is_active);

    return (
      matchesSearch && matchesService && matchesPatientType && matchesStatus
    );
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedService, selectedPatientType, statusFilter]);

  //pagination logic
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;

  const paginatedCharges = filteredCharges.slice(startIndex, endIndex);

  // Format currency display
  const formatCurrency = (amount, currency = "INR") => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency,
      minimumFractionDigits: 2,
    }).format(amount);
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-GB");
  };

  // Get currency symbol
  const getCurrencySymbol = (currency) => {
    const symbols = {
      INR: "₹",
      USD: "$",
      EUR: "€",
      GBP: "£",
    };
    return symbols[currency] || currency;
  };

  // Check if charge is currently effective
  const isCurrentlyEffective = (charge) => {
    const today = new Date();
    const effectiveFrom = new Date(charge.effective_from);
    const effectiveTo = charge.effective_to
      ? new Date(charge.effective_to)
      : null;

    return today >= effectiveFrom && (!effectiveTo || today <= effectiveTo);
  };

  // Statistics
  const activeCharges = serviceCharges.filter((c) => c.is_active).length;
  const totalRevenue = serviceCharges.reduce(
    (sum, charge) => sum + parseFloat(charge.rate),
    0
  );

  if (loading) return <OverlaySpinner />;

  return (
    <Container maxW="container.xl" py={8}>
      <Flex direction="column" gap={6}>
        {/* Header */}
        <Flex align="center" justify="space-between" wrap="wrap" gap={4}>
          <Box>
            <Heading size="lg" mb={2}>
              Service Charge Management
            </Heading>
            <Text color="gray.600">
              Manage pricing for services across different patient types
            </Text>
          </Box>
          <Button
            leftIcon={<AddIcon />}
            colorScheme="blue"
            onClick={handleOpenCreateModal}
            size="lg"
          >
            Add New Charge
          </Button>
        </Flex>

        {/* Statistics */}
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
          <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
            <Stat>
              <StatLabel>Total Charges</StatLabel>
              <StatNumber>{serviceCharges.length}</StatNumber>
              <StatHelpText>Across all services</StatHelpText>
            </Stat>
          </Box>
          <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
            <Stat>
              <StatLabel>Active Charges</StatLabel>
              <StatNumber color="green.500">{activeCharges}</StatNumber>
              <StatHelpText>Currently effective</StatHelpText>
            </Stat>
          </Box>
          <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
            <Stat>
              <StatLabel>Total Rate Value</StatLabel>
              <StatNumber>{formatCurrency(totalRevenue)}</StatNumber>
              <StatHelpText>Sum of all rates</StatHelpText>
            </Stat>
          </Box>
        </SimpleGrid>

        {/* Alert */}
        <Alert status="info" borderRadius="lg">
          <AlertIcon />
          <Box>
            <AlertTitle>Information</AlertTitle>
            <AlertDescription fontSize="sm">
              Charges are effective based on date ranges. Only active charges
              within date range will be used for billing.
            </AlertDescription>
          </Box>
        </Alert>

        {/* Filters */}
        <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
          <Flex gap={4} wrap="wrap">
            <InputGroup maxW="300px">
              <InputLeftElement pointerEvents="none">
                <SearchIcon color="gray.400" />
              </InputLeftElement>
              <Input
                placeholder="Search by service or type..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>

            <Select
              placeholder="All Services"
              maxW="200px"
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
            >
              {services.map((service) => (
                <option key={service.service_id} value={service.service_id}>
                  {service.service_name}
                </option>
              ))}
            </Select>

            <Select
              placeholder="All Patient Types"
              maxW="200px"
              value={selectedPatientType}
              onChange={(e) => setSelectedPatientType(e.target.value)}
            >
              {patientTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </Select>

            <Select
              maxW="150px"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>

            <Spacer />

            <Text color="gray.600" alignSelf="center">
              {filteredCharges.length} charges found
            </Text>
          </Flex>
        </Box>

        {/* Service Charges Table */}
        <Box bg="white" borderRadius="lg" boxShadow="sm" overflow="hidden">
          <Box overflowX="auto">
            <Table variant="simple">
              <Thead bg="gray.50">
                <Tr>
                  {/* <Th>ID</Th> */}
                  <Th>Service</Th>
                  <Th>Patient Type</Th>
                  <Th>Rate</Th>
                  <Th>Tax</Th>
                  <Th>Effective Period</Th>
                  <Th>Status</Th>
                  <Th>Created</Th>
                  <Th textAlign="center">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {paginatedCharges.length > 0 ? (
                  paginatedCharges.map((charge) => {
                    const isEffective = isCurrentlyEffective(charge);

                    return (
                      <Tr key={charge.charge_id} _hover={{ bg: "gray.50" }}>
                        {/* <Td fontWeight="medium">{charge.charge_id}</Td> */}
                        <Td>
                          <Box>
                            <Tag colorScheme="blue" borderRadius="full" mb={1}>
                              <TagLabel fontWeight="bold">
                                {charge.service_code}
                              </TagLabel>
                            </Tag>
                            <Text fontSize="sm" color="gray.600">
                              {charge.service_name}
                            </Text>
                          </Box>
                        </Td>
                        <Td>
                          <Badge
                            colorScheme={
                              charge.patient_type === "OPD"
                                ? "green"
                                : charge.patient_type === "IPD"
                                ? "red"
                                : charge.patient_type === "Corporate"
                                ? "purple"
                                : charge.patient_type === "Insurance"
                                ? "orange"
                                : "teal"
                            }
                            variant="subtle"
                            px={3}
                            py={1}
                            borderRadius="full"
                          >
                            {charge.patient_type}
                          </Badge>
                        </Td>
                        <Td>
                          <HStack>
                            <Text fontWeight="bold" fontSize="lg">
                              {getCurrencySymbol(charge.currency)}
                              {parseFloat(charge.rate).toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </Text>
                            <Text fontSize="sm" color="gray.500">
                              {charge.currency}
                            </Text>
                          </HStack>
                        </Td>
                        <Td>
                          <VStack
                            alignItems={"center"}
                            justify={"center"}
                            textAlign={"center"}
                          >
                            <Text fontWeight={"bold"} fontSize={"small"}>
                              {charge.tax_name || "N/A"}
                            </Text>
                            <Badge
                              colorScheme="yellow"
                              borderRadius="full"
                              px={3}
                              py={1}
                            >
                              {charge.tax_percent ? charge.tax_percent : "N/A"}
                            </Badge>
                          </VStack>
                        </Td>
                        <Td>
                          <Box>
                            <Text fontSize="sm">
                              <CalendarIcon mr={1} />
                              {formatDate(charge.effective_from)}
                            </Text>
                            {charge.effective_to && (
                              <Text fontSize="sm" color="gray.500">
                                to {formatDate(charge.effective_to)}
                              </Text>
                            )}
                            {!isEffective && (
                              <Badge colorScheme="yellow" size="sm" mt={1}>
                                Not Currently Effective
                              </Badge>
                            )}
                          </Box>
                        </Td>
                        <Td>
                          <Flex align="center" gap={2}>
                            <Badge
                              colorScheme={charge.is_active ? "green" : "red"}
                              borderRadius="full"
                              px={3}
                              py={1}
                            >
                              {charge.is_active ? "Active" : "Inactive"}
                            </Badge>
                            {charge.is_active && !isEffective && (
                              <Tooltip label="Active but not within effective date range">
                                <InfoIcon color="yellow.500" />
                              </Tooltip>
                            )}
                          </Flex>
                        </Td>
                        <Td>
                          <Text fontSize="sm" color="gray.600">
                            {new Date(charge.created_at).toLocaleDateString()}
                          </Text>
                        </Td>
                        <Td textAlign="center">
                          <Tooltip label="View charge History" placement="top">
                            <IconButton
                              icon={<MdOutlineHistory />}
                              size="lg"
                              variant="ghost"
                              colorScheme="blue"
                              onClick={() =>
                                getChargeRevisionHistory(charge.charge_id)
                              }
                              aria-label="View charge Revision"
                            />
                          </Tooltip>
                          <Tooltip label="Edit charge" placement="top">
                            <IconButton
                              icon={<EditIcon />}
                              size="sm"
                              variant="ghost"
                              colorScheme="blue"
                              onClick={() => handleOpenEditModal(charge)}
                              aria-label="Edit charge"
                            />
                          </Tooltip>
                        </Td>
                      </Tr>
                    );
                  })
                ) : (
                  <Tr>
                    <Td colSpan={8} textAlign="center" py={8}>
                      <Text color="gray.500">
                        No service charges found. Try adjusting your filters.
                      </Text>
                    </Td>
                  </Tr>
                )}
              </Tbody>
            </Table>
          </Box>
        </Box>

        {/* Pagination */}
        <Pagination
          totalItems={filteredCharges.length}
          currentPage={currentPage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </Flex>

      {/* Service Charge Modal */}
      <ServiceChargeModal
        isOpen={isOpen}
        onClose={onClose}
        mode={modalMode}
        serviceCharge={selectedCharge}
        services={services}
        onSave={handleSaveServiceCharge}
      />

      {/* Component shows all service charge revision with */}
      <ServiceChargeRevisionModal
        isOpen={rIsOpen}
        onClose={rClose}
        revisions={revisions}
        loading={revisionLoading}
      />
    </Container>
  );
};

export default ServiceChargeManagement;
