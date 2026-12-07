// TaxManagement.jsx
import React, { useState } from "react";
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
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Progress,
  VStack,
} from "@chakra-ui/react";
import {
  AddIcon,
  EditIcon,
  SearchIcon,
  CalendarIcon,
  InfoIcon,
} from "@chakra-ui/icons";
import { FaPercent, FaCalculator, FaMoneyBillWave } from "react-icons/fa";
import TaxModal from "./TaxModal";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../context/AuthContext";
import axios from "axios";
import { useEffect } from "react";
import Pagination from "../../components/Pagination/Pagination";

let pageSize = 4;
const TaxManagement = () => {
  const { employeeId, user } = useAuth();
  const hospital_id = user?.hospital_id;

  const [currentPage, setCurrentPage] = useState(1);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [taxes, setTaxes] = useState([]);
  const [selectedTax, setSelectedTax] = useState(null);
  const [modalMode, setModalMode] = useState("create");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeDateFilter, setActiveDateFilter] = useState("all");
  const [loading, setLoading] = useState(false);

  //get all taxes from tax master
  const getAllTaxes = async () => {
    setLoading(true);

    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/tax`,
        {
          params: {
            hospital_id,
          },
        }
      );

      setTaxes(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getAllTaxes();
  }, []);

  const handleOpenCreateModal = () => {
    setModalMode("create");
    setSelectedTax(null);
    onOpen();
  };

  const handleOpenEditModal = (tax) => {
    setModalMode("edit");
    setSelectedTax(tax);
    onOpen();
  };

  const handleSaveTax = async (data, mode) => {
    // console.log("Saving tax data:", data, "Mode:", mode);
    setLoading(true);
    let response;
    try {
      if (mode === "create") {
        const newTax = {
          ...data,
          created_by: employeeId,
          hospital_id: hospital_id,
        };
        // console.log(newTax);
        response = await axios.post(`${import.meta.env.VITE_API_URL}/tax`, newTax);
        // console.log(response.data);
        setTaxes((prev) => [...prev, response.data.data]);
      } else if (mode === "edit" && selectedTax) {
        response = await axios.put(
          `${import.meta.env.VITE_API_URL}/tax/${selectedTax.tax_id}`,
          {
            ...data,
            hospital_id: hospital_id,
          });
        // console.log(response.data);
        setTaxes(
          taxes.map((tax) =>
            tax.tax_id === selectedTax.tax_id
              ? {
                ...tax,
                ...response.data.data,
              }
              : tax
          )
        );
      }
    } catch (error) {
      console.error(error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Check if tax is currently effective
  const isCurrentlyEffective = (tax) => {
    const today = new Date();
    const effectiveFrom = new Date(tax.effective_from);
    const effectiveTo = tax.effective_to ? new Date(tax.effective_to) : null;

    return today >= effectiveFrom && (!effectiveTo || today <= effectiveTo);
  };

  // Filter taxes
  const filteredTaxes = taxes.filter((tax) => {
    const matchesSearch =
      tax.tax_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tax.tax_name.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && tax.is_active) ||
      (statusFilter === "inactive" && !tax.is_active);

    const matchesDate =
      activeDateFilter === "all" ||
      (activeDateFilter === "current" && isCurrentlyEffective(tax)) ||
      (activeDateFilter === "expired" &&
        !isCurrentlyEffective(tax) &&
        tax.is_active);

    return matchesSearch && matchesStatus && matchesDate;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, activeDateFilter]);

  let startIndex = (currentPage - 1) * pageSize;
  let endIndex = startIndex + pageSize;
  const paginatedTaxes = filteredTaxes.slice(startIndex, endIndex);

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-GB");
  };

  // Calculate tax amount for display
  const calculateTaxAmount = (amount, taxPercent) => {
    return ((amount * taxPercent) / 100).toFixed(2);
  };

  // Statistics
  const activeTaxes = taxes.filter((tax) => tax.is_active).length;
  const effectiveTaxes = taxes.filter((tax) =>
    isCurrentlyEffective(tax)
  ).length;

  const averageTaxRate =
    taxes.length > 0
      ? taxes.reduce((sum, tax) => sum + parseFloat(tax.tax_percent), 0) /
      taxes.length
      : 0;

  if (loading) return <OverlaySpinner />;

  return (
    <Container maxW="container.xl" py={8}>
      <Flex direction="column" gap={6}>
        {/* Header */}
        <Flex align="center" justify="space-between" wrap="wrap" gap={4}>
          <Box>
            <Heading size="lg" mb={2}>
              Tax Master
            </Heading>
            <Text color="gray.600">Manage tax rates and configurations</Text>
          </Box>
          <Button
            leftIcon={<AddIcon />}
            colorScheme="blue"
            onClick={handleOpenCreateModal}
            size="lg"
          >
            Create New Tax
          </Button>
        </Flex>

        {/* Statistics Dashboard */}
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
          <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
            <Stat>
              <Flex align="center" gap={3}>
                <Box p={2} bg="blue.100" borderRadius="lg">
                  <FaPercent color="#3182CE" size={20} />
                </Box>
                <Box>
                  <StatLabel>Total Taxes</StatLabel>
                  <StatNumber>{taxes.length}</StatNumber>
                  <StatHelpText>Active: {activeTaxes}</StatHelpText>
                </Box>
              </Flex>
            </Stat>
          </Box>

          <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
            <Stat>
              <Flex align="center" gap={3}>
                <Box p={2} bg="green.100" borderRadius="lg">
                  <FaCalculator color="#38A169" size={20} />
                </Box>
                <Box>
                  <StatLabel>Average Tax Rate</StatLabel>
                  <StatNumber>{averageTaxRate.toFixed(2)}%</StatNumber>
                  <StatHelpText>Across all taxes</StatHelpText>
                </Box>
              </Flex>
            </Stat>
          </Box>

          <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
            <Stat>
              <Flex align="center" gap={3}>
                <Box p={2} bg="purple.100" borderRadius="lg">
                  <FaMoneyBillWave color="#805AD5" size={20} />
                </Box>
                <Box>
                  <StatLabel>Currently Effective</StatLabel>
                  <StatNumber>{effectiveTaxes}</StatNumber>
                  <StatHelpText>
                    {Math.round((effectiveTaxes / taxes.length) * 100)}% of
                    total
                  </StatHelpText>
                </Box>
              </Flex>
            </Stat>
          </Box>
        </SimpleGrid>

        {/* Alert */}
        <Alert status="info" borderRadius="lg">
          <AlertIcon />
          <Box>
            <AlertTitle>Tax Information</AlertTitle>
            <AlertDescription fontSize="sm">
              Tax rates apply to all services and packages. Ensure correct
              effective dates for proper billing.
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
                placeholder="Search by code or name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>

            <Select
              maxW="150px"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>

            <Select
              maxW="180px"
              value={activeDateFilter}
              onChange={(e) => setActiveDateFilter(e.target.value)}
            >
              <option value="all">All Dates</option>
              <option value="current">Currently Effective</option>
              <option value="expired">Expired</option>
            </Select>

            <Spacer />

            <Text color="gray.600" alignSelf="center">
              {filteredTaxes.length} taxes found
            </Text>
          </Flex>
        </Box>

        {/* Taxes Table */}
        <Box bg="white" borderRadius="lg" boxShadow="sm" overflow="hidden">
          <Box overflowX="auto">
            <Table variant="simple">
              <Thead bg="gray.50">
                <Tr>
                  {/* <Th>ID</Th> */}
                  <Th>Tax Code</Th>
                  <Th>Tax Name</Th>
                  <Th>Rate</Th>
                  <Th>Effective Period</Th>
                  <Th>Status</Th>
                  <Th>Sample Calculation</Th>
                  <Th>Updated</Th>
                  <Th textAlign="center">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {paginatedTaxes.length > 0 ? (
                  paginatedTaxes.map((tax) => {
                    const isEffective = isCurrentlyEffective(tax);

                    return (
                      <Tr key={tax.tax_id} _hover={{ bg: "gray.50" }}>
                        {/* <Td fontWeight="medium">{tax.tax_id}</Td> */}
                        <Td>
                          <Tag colorScheme="blue" borderRadius="full">
                            <TagLabel fontWeight="bold">
                              {tax.tax_code}
                            </TagLabel>
                          </Tag>
                        </Td>
                        <Td fontWeight="medium">{tax.tax_name}</Td>
                        <Td>
                          <Box>
                            <Text
                              fontSize="xl"
                              fontWeight="bold"
                              color="green.600"
                            >
                              {parseFloat(tax.tax_percent).toFixed(2)}%
                            </Text>
                          </Box>
                        </Td>
                        <Td>
                          <Box>
                            <HStack spacing={1} mb={1}>
                              <CalendarIcon color="gray.500" boxSize={3} />
                              <Text fontSize="sm">
                                {formatDate(tax.effective_from)}
                              </Text>
                            </HStack>
                            {tax.effective_to ? (
                              <>
                                <Text fontSize="xs" color="gray.500" mb={1}>
                                  to
                                </Text>
                                <Text fontSize="sm">
                                  {formatDate(tax.effective_to)}
                                </Text>
                                {!isEffective && (
                                  <Badge colorScheme="red" size="sm" mt={1}>
                                    Expired
                                  </Badge>
                                )}
                              </>
                            ) : (
                              <Badge colorScheme="green" size="sm">
                                No End Date
                              </Badge>
                            )}
                          </Box>
                        </Td>
                        <Td>
                          <Flex align="center" gap={2}>
                            <Badge
                              colorScheme={tax.is_active ? "green" : "red"}
                              borderRadius="full"
                              px={3}
                              py={1}
                            >
                              {tax.is_active ? "Active" : "Inactive"}
                            </Badge>
                            {tax.is_active && !isEffective && (
                              <Tooltip label="Active but not within effective period">
                                <Badge colorScheme="yellow" size="sm">
                                  <InfoIcon color="yellow.500" />
                                </Badge>
                              </Tooltip>
                            )}
                          </Flex>
                        </Td>
                        <Td>
                          <VStack align="flex-start" spacing={1}>
                            <Text fontSize="sm" color="gray.600">
                              On ₹1,000:{" "}
                              <strong>
                                ₹{calculateTaxAmount(1000, tax.tax_percent)}
                              </strong>
                            </Text>
                            <Text fontSize="sm" color="gray.600">
                              On ₹10,000:{" "}
                              <strong>
                                ₹{calculateTaxAmount(10000, tax.tax_percent)}
                              </strong>
                            </Text>
                          </VStack>
                        </Td>
                        <Td>
                          <Text fontSize="sm" color="gray.600">
                            {formatDate(tax.updated_at)}
                          </Text>
                        </Td>
                        <Td textAlign="center">
                          <Tooltip label="Edit tax" placement="top">
                            <IconButton
                              icon={<EditIcon />}
                              size="sm"
                              variant="ghost"
                              colorScheme="blue"
                              onClick={() => handleOpenEditModal(tax)}
                              aria-label="Edit tax"
                            />
                          </Tooltip>
                        </Td>
                      </Tr>
                    );
                  })
                ) : (
                  <Tr>
                    <Td colSpan={9} textAlign="center" py={8}>
                      <Text color="gray.500">
                        No taxes found. Try adjusting your filters.
                      </Text>
                    </Td>
                  </Tr>
                )}
              </Tbody>
            </Table>
          </Box>
        </Box>

        {/* Tax Calculation Examples */}
        <Box bg="white" p={6} borderRadius="lg" boxShadow="sm">
          <Heading size="md" mb={4}>
            Tax Calculation Examples
          </Heading>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <Box
              p={4}
              borderWidth="1px"
              borderRadius="lg"
              borderColor="gray.200"
            >
              <Text fontWeight="bold" mb={2}>
                Service Cost: ₹1,000
              </Text>
              {filteredTaxes
                .filter((tax) => tax.is_active && isCurrentlyEffective(tax))
                .slice(0, 3)
                .map((tax) => (
                  <Flex key={tax.tax_id} justify="space-between" mb={1}>
                    <Text fontSize="sm">{tax.tax_code}:</Text>
                    <Text fontSize="sm" fontWeight="medium">
                      ₹{calculateTaxAmount(1000, tax.tax_percent)}
                    </Text>
                  </Flex>
                ))}
            </Box>

            <Box
              p={4}
              borderWidth="1px"
              borderRadius="lg"
              borderColor="gray.200"
            >
              <Text fontWeight="bold" mb={2}>
                Package Cost: ₹5,000
              </Text>
              {filteredTaxes
                .filter((tax) => tax.is_active && isCurrentlyEffective(tax))
                .slice(0, 3)
                .map((tax) => (
                  <Flex key={tax.tax_id} justify="space-between" mb={1}>
                    <Text fontSize="sm">{tax.tax_code}:</Text>
                    <Text fontSize="sm" fontWeight="medium">
                      ₹{calculateTaxAmount(5000, tax.tax_percent)}
                    </Text>
                  </Flex>
                ))}
            </Box>

            <Box
              p={4}
              borderWidth="1px"
              borderRadius="lg"
              borderColor="gray.200"
            >
              <Text fontWeight="bold" mb={2}>
                Invoice Total: ₹10,000
              </Text>
              {filteredTaxes
                .filter((tax) => tax.is_active && isCurrentlyEffective(tax))
                .slice(0, 3)
                .map((tax) => (
                  <Flex key={tax.tax_id} justify="space-between" mb={1}>
                    <Text fontSize="sm">{tax.tax_code}:</Text>
                    <Text fontSize="sm" fontWeight="medium">
                      ₹{calculateTaxAmount(10000, tax.tax_percent)}
                    </Text>
                  </Flex>
                ))}
            </Box>
          </SimpleGrid>
        </Box>

        {/* Pagination */}
        <Pagination
          totalItems={filteredTaxes.length}
          currentPage={currentPage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </Flex>

      {/* Tax Modal */}
      <TaxModal
        isOpen={isOpen}
        onClose={onClose}
        mode={modalMode}
        taxData={selectedTax}
        onSave={handleSaveTax}
      />
    </Container>
  );
};

export default TaxManagement;
