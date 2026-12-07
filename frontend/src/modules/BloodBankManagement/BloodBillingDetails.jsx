import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  VStack,
  HStack,
  Text,
  Heading,
  useColorModeValue,
  IconButton,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Flex,
  Stat,
  StatLabel,
  StatNumber,
  StatGroup,
  Tooltip,
  SimpleGrid,
  GridItem,
  Divider,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Card,
  CardBody,
} from "@chakra-ui/react";
import {
  ViewIcon,
  SearchIcon,
  CalendarIcon,
  PhoneIcon,
} from "@chakra-ui/icons";
import { FaMoneyBillWave } from "react-icons/fa";
import {
  FaTint,
  FaCalendarAlt,
  FaCreditCard,
  FaIdCard,
  FaSyringe,
  FaWeightHanging,
} from "react-icons/fa";
import { bloodManagementMasterAPI } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";

const BloodBillingDetails = () => {
    const { user } = useAuth();
    const hospital_id = user?.hospital_id;
  const [searchTerm, setSearchTerm] = useState("");
  const [filterComponent, setFilterComponent] = useState("");
  const [selectedBill, setSelectedBill] = useState(null);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [billingData, setBillingData] = useState([]);

  const bgColor = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const modalBg = useColorModeValue("gray.50", "gray.700");

  useEffect(() => {
    // Fetch billing details from the backend API
    bloodManagementMasterAPI
      .getBloodBillingDetails(hospital_id)
      .then((response) => {
        setBillingData(response.data.data);
      })
      .catch((error) => {
        console.error("Error fetching billing details:", error);
      });
  }, []);

  // Handle view details
  const handleViewDetails = (bill) => {
    setSelectedBill(bill);
    onOpen();
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
    }).format(amount);
  };

  // Get component type badge color
  const getComponentBadgeColor = (type) => {
    const colors = {
      CRYO: "blue",
      PLASMA: "yellow",
      RBC: "red",
      PLATELETS: "orange",
      WB: "purple",
    };
    return colors[type] || "gray";
  };

  // Get payment status badge color
  const getPaymentStatusColor = (status) => {
    return status === "Paid" ? "green" : "red";
  };

  // Filter data
  const filteredData = billingData?.filter((item) => {
    const matchesSearch =
      item.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.bill_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.mobile_number?.includes(searchTerm);
    const matchesComponent =
      filterComponent === "" || item.component_type === filterComponent;
    return matchesSearch && matchesComponent;
  });

  // Get unique component types for filter
  const componentTypes = [
    ...new Set(billingData?.map((item) => item.component_type)),
  ];

  // Calculate statistics
  const stats = {
    totalBills: filteredData?.length || 0,
    totalAmount:
      filteredData?.reduce(
        (sum, item) => sum + parseFloat(item.total_amount),
        0,
      ) || 0,
    totalUnits:
      filteredData?.reduce((sum, item) => sum + item.volume_ml, 0) || 0,
    paidBills:
      filteredData?.filter((item) => item.payment_status === "Paid").length ||
      0,
  };

  return (
    <Box p={6} bg={useColorModeValue("gray.50", "gray.900")} minH="100vh">
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
          <Box>
            <Heading size="lg" mb={2}>
              <Icon as={FaTint} mr={2} color="red.500" />
              Blood Bank Billing Details
            </Heading>
            <Text color={useColorModeValue("gray.600", "gray.400")}>
              Manage and track blood component billing records
            </Text>
          </Box>
        </Flex>

        {/* Statistics Cards */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
          <Card bg={bgColor} borderWidth="1px" borderColor={borderColor}>
            <CardBody>
              <Stat>
                <StatLabel>Total Bills</StatLabel>
                <StatNumber>{stats.totalBills}</StatNumber>
              </Stat>
            </CardBody>
          </Card>
          <Card bg={bgColor} borderWidth="1px" borderColor={borderColor}>
            <CardBody>
              <Stat>
                <StatLabel>Total Amount</StatLabel>
                <StatNumber color="green.500">
                  {formatCurrency(stats.totalAmount)}
                </StatNumber>
              </Stat>
            </CardBody>
          </Card>
          <Card bg={bgColor} borderWidth="1px" borderColor={borderColor}>
            <CardBody>
              <Stat>
                <StatLabel>Total Units (ml)</StatLabel>
                <StatNumber>{stats.totalUnits} ml</StatNumber>
              </Stat>
            </CardBody>
          </Card>
          <Card bg={bgColor} borderWidth="1px" borderColor={borderColor}>
            <CardBody>
              <Stat>
                <StatLabel>Paid Bills</StatLabel>
                <StatNumber color="blue.500">{stats.paidBills}</StatNumber>
              </Stat>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Filters */}
        <Flex justify="space-between" gap={4} wrap="wrap">
          <InputGroup maxW="300px">
            <InputLeftElement pointerEvents="none">
              <SearchIcon color="gray.300" />
            </InputLeftElement>
            <Input
              placeholder="Search by name, bill no, mobile..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              bg={bgColor}
            />
          </InputGroup>
          <Select
            maxW="200px"
            value={filterComponent}
            onChange={(e) => setFilterComponent(e.target.value)}
            bg={bgColor}
          >
            <option value="">All Components</option>
            {componentTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </Select>
        </Flex>

        {/* Billing Table */}
        <Box
          bg={bgColor}
          borderRadius="lg"
          borderWidth="1px"
          borderColor={borderColor}
          overflow="hidden"
          overflowX="auto"
        >
          <Table variant="simple">
            <Thead bg={useColorModeValue("gray.50", "gray.700")}>
              <Tr>
                <Th>Bill No.</Th>
                <Th>Customer</Th>
                <Th>Component</Th>
                <Th>Volume</Th>
                <Th>Total Amount</Th>
                <Th>Payment Status</Th>
                <Th>Issue Date</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredData?.length === 0 ? (
                <Tr>
                  <Td colSpan={8} textAlign="center" py={10}>
                    <VStack spacing={2}>
                      <Icon as={FaTint} boxSize={10} color="gray.400" />
                      <Text color="gray.500">No billing records found</Text>
                    </VStack>
                  </Td>
                </Tr>
              ) : (
                filteredData?.map((bill) => (
                  <Tr
                    key={bill.bill_id}
                    _hover={{ bg: useColorModeValue("gray.50", "gray.700") }}
                  >
                    <Td>
                      <VStack align="start" spacing={0}>
                        <Text fontWeight="medium">{bill.bill_number}</Text>
                        <Text fontSize="xs" color="gray.500">
                          ID: #{bill.bill_id}
                        </Text>
                      </VStack>
                    </Td>
                    <Td>
                      <VStack align="start" spacing={0}>
                        <Text fontWeight="medium">{bill.customer_name}</Text>
                        <Text fontSize="xs" color="gray.500">
                          {bill.mobile_number}
                        </Text>
                      </VStack>
                    </Td>
                    <Td>
                      <Badge
                        colorScheme={getComponentBadgeColor(
                          bill.component_type,
                        )}
                      >
                        {bill.component_type}
                      </Badge>
                    </Td>
                    <Td>{bill.volume_ml} ml</Td>
                    <Td fontWeight="bold" color="green.600">
                      {formatCurrency(bill.total_amount)}
                    </Td>
                    <Td>
                      <Badge
                        colorScheme={getPaymentStatusColor(bill.payment_status)}
                      >
                        {bill.payment_status}
                      </Badge>
                    </Td>
                    <Td>
                      <Tooltip label={formatDate(bill.issue_date)}>
                        <Text>{formatDate(bill.issue_date).split(",")[0]}</Text>
                      </Tooltip>
                    </Td>
                    <Td>
                      <IconButton
                        icon={<ViewIcon />}
                        size="sm"
                        colorScheme="blue"
                        variant="ghost"
                        onClick={() => handleViewDetails(bill)}
                        aria-label="View details"
                      />
                    </Td>
                  </Tr>
                ))
              )}
            </Tbody>
          </Table>
        </Box>

        {/* Details Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="2xl">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              <VStack align="stretch" spacing={1}>
                <HStack justify="space-between">
                  <Text>Bill Details</Text>
                  <Badge
                    colorScheme={getPaymentStatusColor(
                      selectedBill?.payment_status,
                    )}
                    fontSize="md"
                    p={2}
                  >
                    {selectedBill?.payment_status}
                  </Badge>
                </HStack>
                <Text fontSize="sm" fontWeight="normal" color="gray.500">
                  Bill Number: {selectedBill?.bill_number}
                </Text>
              </VStack>
            </ModalHeader>
            <ModalCloseButton />

            <ModalBody pb={6}>
              {selectedBill && (
                <VStack spacing={5} align="stretch">
                  {/* Customer Information */}
                  <Box p={4} bg={modalBg} borderRadius="lg">
                    <Heading size="sm" mb={3}>
                      <Icon as={FaIdCard} mr={2} />
                      Customer Information
                    </Heading>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Customer Name
                        </Text>
                        <Text fontWeight="medium">
                          {selectedBill.customer_name}
                        </Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Mobile Number
                        </Text>
                        <HStack>
                          <Icon as={PhoneIcon} />
                          <Text>{selectedBill.mobile_number}</Text>
                        </HStack>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Age / Gender
                        </Text>
                        <Text>
                          {selectedBill.age} yrs / {selectedBill.gender}
                        </Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Customer ID
                        </Text>
                        <Text>#{selectedBill.customer_id}</Text>
                      </GridItem>
                    </SimpleGrid>
                  </Box>

                  {/* Blood Component Details */}
                  <Box p={4} bg={modalBg} borderRadius="lg">
                    <Heading size="sm" mb={3}>
                      <Icon as={FaSyringe} mr={2} />
                      Blood Component Details
                    </Heading>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Component Type
                        </Text>
                        <Badge
                          colorScheme={getComponentBadgeColor(
                            selectedBill.component_type,
                          )}
                          fontSize="md"
                        >
                          {selectedBill.component_type}
                        </Badge>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Component ID
                        </Text>
                        <Text>{selectedBill.component_id}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Bag Number
                        </Text>
                        <Text>{selectedBill.bag_number}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Volume
                        </Text>
                        <Text>{selectedBill.volume_ml} ml</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Inventory Status
                        </Text>
                        <Badge colorScheme="blue">
                          {selectedBill.inventory_status}
                        </Badge>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Inventory ID
                        </Text>
                        <Text>#{selectedBill.inventory_id}</Text>
                      </GridItem>
                    </SimpleGrid>
                  </Box>

                  {/* Billing Information */}
                  <Box p={4} bg={modalBg} borderRadius="lg">
                    <Heading size="sm" mb={3}>
                      <Icon as={FaCreditCard} mr={2} />
                      Billing Information
                    </Heading>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Total Amount
                        </Text>
                        <Text fontSize="xl" fontWeight="bold" color="green.600">
                          {formatCurrency(selectedBill.total_amount)}
                        </Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Final Amount
                        </Text>
                        <Text fontSize="lg" fontWeight="bold">
                          {formatCurrency(selectedBill.final_amount)}
                        </Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Payment Method
                        </Text>
                        <HStack>
                          <Icon as={FaMoneyBillWave} />
                          <Text textTransform="uppercase">
                            {selectedBill.payment_method}
                          </Text>
                        </HStack>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Payment Status
                        </Text>
                        <Badge
                          colorScheme={getPaymentStatusColor(
                            selectedBill.payment_status,
                          )}
                          fontSize="md"
                        >
                          {selectedBill.payment_status}
                        </Badge>
                      </GridItem>
                    </SimpleGrid>
                  </Box>

                  {/* Dates Information */}
                  <Box p={4} bg={modalBg} borderRadius="lg">
                    <Heading size="sm" mb={3}>
                      <Icon as={FaCalendarAlt} mr={2} />
                      Important Dates
                    </Heading>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Bill Date
                        </Text>
                        <Text>{formatDate(selectedBill.bill_date)}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Issue Date
                        </Text>
                        <Text>{formatDate(selectedBill.issue_date)}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Expiry Date
                        </Text>
                        <Text color="orange.500">
                          {formatDate(selectedBill.expiry_date)}
                        </Text>
                      </GridItem>
                      <GridItem>
                        <Text fontSize="sm" color="gray.500">
                          Issue ID
                        </Text>
                        <Text>#{selectedBill.issue_id}</Text>
                      </GridItem>
                    </SimpleGrid>
                  </Box>

                  {/* Remarks if any */}
                  {selectedBill.remarks && (
                    <Box p={4} bg={modalBg} borderRadius="lg">
                      <Heading size="sm" mb={2}>
                        Remarks
                      </Heading>
                      <Text>{selectedBill.remarks}</Text>
                    </Box>
                  )}
                </VStack>
              )}
            </ModalBody>
          </ModalContent>
        </Modal>
      </VStack>
    </Box>
  );
};

export default BloodBillingDetails;
