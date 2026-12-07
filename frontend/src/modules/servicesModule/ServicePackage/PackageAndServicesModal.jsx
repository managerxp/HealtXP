import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Button,
  VStack,
  HStack,
  Box,
  Text,
  Badge,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Divider,
  Flex,
  Heading,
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
  Progress,
  Icon,
  useToast,
} from "@chakra-ui/react";
import {
  CalendarIcon,
  TimeIcon,
  CheckCircleIcon,
  WarningIcon,
  ViewIcon,
  EditIcon,
  LinkIcon,
  ExternalLinkIcon,
  DeleteIcon,
} from "@chakra-ui/icons";
import {
  FaBox,
  FaRupeeSign,
  FaClipboardList,
  FaLayerGroup,
} from "react-icons/fa";
import { useState } from "react";
import axios from "axios";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";

const PackageAndServicesModal = ({ isOpen, onClose, packageData = null }) => {
  const [isLoading, setIsLoading] = useState(false);
  const toast = useToast();
  if (!packageData) return null;
  const { package: packageInfo, services: mappedServices = [] } = packageData;

  //delete services from package
  const onDeleteMappedService = async (service) => {
    try {
      const parameters = {
        package_id: service.package_id,
        service_id: service.service_id,
        patient_type: service.patient_type,
      };

      const response = await axios.delete(
        `${import.meta.env.VITE_API_URL}/services/package/delete-service`,
        { params: parameters }
      );
      // console.log(response.data);
      onClose();
      toast({
        title: "Services Deleted successfully",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error(error.response.data.error);
    } finally {
      setIsLoading(false);
    }
  };

  // Format currency
  const formatCurrency = (amount) => {
    if (!amount) return "₹0.00";
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(parseFloat(amount));
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // Calculate statistics
  const calculateStats = () => {
    const stats = {
      totalServices: mappedServices.length,
      mandatoryServices: mappedServices.filter((s) => s.is_mandatory).length,
      optionalServices: mappedServices.filter((s) => !s.is_mandatory).length,
      totalQuantity: mappedServices.reduce(
        (sum, service) => sum + (service.quantity || 1),
        0
      ),
      calculatedCost: mappedServices.reduce((sum, service) => {
        const price = service.price_override || service.base_price || 0;
        return sum + parseFloat(price) * (service.quantity || 1);
      }, 0),
    };

    const packageCost = parseFloat(packageInfo.total_cost || 0);
    const savings = stats.calculatedCost - packageCost;
    const savingsPercentage =
      stats.calculatedCost > 0 ? (savings / stats.calculatedCost) * 100 : 0;

    return { ...stats, savings, savingsPercentage, packageCost };
  };

  const stats = calculateStats();
  const hasServices = mappedServices.length > 0;

  // Check if package is currently valid
  const isCurrentlyValid = () => {
    const today = new Date();
    const validFrom = new Date(packageInfo.valid_from);
    const validTo = packageInfo.valid_to
      ? new Date(packageInfo.valid_to)
      : null;

    return today >= validFrom && (!validTo || today <= validTo);
  };

  // Get status badge color
  const getStatusColorScheme = () => {
    if (!packageInfo.is_active) return "red";
    if (!isCurrentlyValid()) return "orange";
    return "green";
  };

  // Get status text
  const getStatusText = () => {
    if (!packageInfo.is_active) return "Inactive";
    if (!isCurrentlyValid()) return "Outside Validity";
    return "Active & Valid";
  };

  if (isLoading) return <OverlaySpinner />;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="6xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent maxH="90vh">
        <ModalHeader bg="blue.50" borderBottomWidth="1px">
          <Flex align="center" justify="space-between">
            <Box>
              <Heading size="lg">Package Details</Heading>
              <Text color="gray.600" mt={1}>
                Complete information about service package
              </Text>
            </Box>
            <Badge
              colorScheme="blue"
              fontSize="lg"
              px={3}
              py={1}
              borderRadius="full"
            >
              ID: {packageInfo.package_id}
            </Badge>
          </Flex>
        </ModalHeader>
        <ModalCloseButton />

        <ModalBody py={6}>
          {/* Package Header Card */}
          <Box
            bg="blue.50"
            p={6}
            borderRadius="lg"
            mb={6}
            borderLeft="4px solid"
            borderLeftColor="blue.500"
          >
            <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
              <HStack spacing={4}>
                <Box p={3} bg="white" borderRadius="lg" boxShadow="sm">
                  <FaBox size={32} color="#3182CE" />
                </Box>
                <Box>
                  <Flex align="center" gap={3} mb={2}>
                    <Heading size="xl">{packageInfo.package_name}</Heading>
                    <Badge
                      colorScheme={getStatusColorScheme()}
                      fontSize="md"
                      px={3}
                      py={1}
                      borderRadius="full"
                    >
                      {getStatusText()}
                    </Badge>
                  </Flex>
                  <Text fontSize="lg" color="blue.700" fontWeight="medium">
                    {packageInfo.package_code}
                  </Text>
                  {packageInfo.description && (
                    <Text color="gray.600" mt={2} maxW="500px">
                      {packageInfo.description}
                    </Text>
                  )}
                </Box>
              </HStack>

              <Box textAlign="right">
                <Text fontSize="sm" color="gray.600">
                  Package Cost
                </Text>
                <Heading size="2xl" color="green.600">
                  {formatCurrency(packageInfo.total_cost)}
                </Heading>
                {hasServices && (
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    {formatCurrency(stats.savings)} savings
                  </Text>
                )}
              </Box>
            </Flex>
          </Box>

          {/* Statistics Grid */}
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
            <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
              <Stat>
                <Flex align="center" gap={3}>
                  <Box p={2} bg="purple.100" borderRadius="lg">
                    <FaLayerGroup color="#805AD5" size={20} />
                  </Box>
                  <Box>
                    <StatLabel>Services</StatLabel>
                    <StatNumber>{stats.totalServices}</StatNumber>
                    <StatHelpText>
                      {stats.mandatoryServices} mandatory,{" "}
                      {stats.optionalServices} optional
                    </StatHelpText>
                  </Box>
                </Flex>
              </Stat>
            </Box>

            <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
              <Stat>
                <Flex align="center" gap={3}>
                  <Box p={2} bg="green.100" borderRadius="lg">
                    <FaClipboardList color="#38A169" size={20} />
                  </Box>
                  <Box>
                    <StatLabel>Total Quantity</StatLabel>
                    <StatNumber>{stats.totalQuantity}</StatNumber>
                    <StatHelpText>Across all services</StatHelpText>
                  </Box>
                </Flex>
              </Stat>
            </Box>

            <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
              <Stat>
                <Flex align="center" gap={3}>
                  <Box p={2} bg="orange.100" borderRadius="lg">
                    <FaRupeeSign color="#DD6B20" size={20} />
                  </Box>
                  <Box>
                    <StatLabel>Calculated Cost</StatLabel>
                    <StatNumber>
                      {formatCurrency(stats.calculatedCost)}
                    </StatNumber>
                    <StatHelpText>Individual total</StatHelpText>
                  </Box>
                </Flex>
              </Stat>
            </Box>

            <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
              <Stat>
                <Flex align="center" gap={3}>
                  <Box p={2} bg="teal.100" borderRadius="lg">
                    <Icon as={CheckCircleIcon} color="#319795" boxSize={5} />
                  </Box>
                  <Box>
                    <StatLabel>Savings</StatLabel>
                    <StatNumber color="green.600">
                      {formatCurrency(stats.savings)}
                    </StatNumber>
                    <StatHelpText>
                      {stats.savingsPercentage.toFixed(1)}% off
                    </StatHelpText>
                  </Box>
                </Flex>
              </Stat>
            </Box>
          </SimpleGrid>

          {/* Package Details */}
          <Box bg="white" p={6} borderRadius="lg" boxShadow="sm" mb={6}>
            <Heading size="md" mb={4}>
              Package Information
            </Heading>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
              <Box>
                <Text fontSize="sm" color="gray.600" mb={1}>
                  Created By
                </Text>
                <Text fontWeight="medium">User #{packageInfo.created_by}</Text>
              </Box>

              <Box>
                <Text fontSize="sm" color="gray.600" mb={1}>
                  Created At
                </Text>
                <Text fontWeight="medium">
                  {formatDate(packageInfo.created_at)}
                </Text>
              </Box>

              <Box>
                <Text fontSize="sm" color="gray.600" mb={1}>
                  Valid From
                </Text>
                <HStack>
                  <CalendarIcon color="green.500" />
                  <Text fontWeight="medium">
                    {formatDate(packageInfo.valid_from)}
                  </Text>
                </HStack>
              </Box>

              <Box>
                <Text fontSize="sm" color="gray.600" mb={1}>
                  Valid To
                </Text>
                {packageInfo.valid_to ? (
                  <HStack>
                    <CalendarIcon
                      color={isCurrentlyValid() ? "green.500" : "red.500"}
                    />
                    <Text fontWeight="medium">
                      {formatDate(packageInfo.valid_to)}
                    </Text>
                  </HStack>
                ) : (
                  <Badge colorScheme="green">No Expiry</Badge>
                )}
              </Box>

              {packageInfo.updated_at && (
                <>
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={1}>
                      Last Updated
                    </Text>
                    <Text fontWeight="medium">
                      {formatDate(packageInfo.updated_at)}
                    </Text>
                  </Box>
                </>
              )}
            </SimpleGrid>
          </Box>

          {/* Mapped Services Section */}
          <Box bg="white" p={6} borderRadius="lg" boxShadow="sm">
            <Flex justify="space-between" align="center" mb={4}>
              <Heading size="md">Mapped Services</Heading>
              <HStack spacing={2}>
                <Badge colorScheme="blue" fontSize="md">
                  {mappedServices.length} Services
                </Badge>
                <Badge colorScheme="green" fontSize="md">
                  {stats.totalQuantity} Total Quantity
                </Badge>
              </HStack>
            </Flex>

            {hasServices ? (
              <>
                {/* Services Table */}
                <Box overflowX="auto" mb={6}>
                  <Table variant="simple" size="sm">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th>Service</Th>
                        <Th>Code</Th>
                        <Th>Patient Type</Th>
                        <Th>Quantity</Th>
                        <Th>Price</Th>
                        <Th>Total</Th>
                        <Th>Status</Th>
                        <Th>Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {mappedServices.map((service, index) => {
                        const serviceTotal =
                          (parseFloat(service.price_override || 0) ||
                            parseFloat(service.base_price || 0)) *
                          (service.quantity || 1);

                        return (
                          <Tr
                            key={`${service.service_id}-${index}`}
                            _hover={{ bg: "gray.50" }}
                          >
                            <Td>
                              <Box>
                                <Text fontWeight="medium">
                                  {service.service_name}
                                </Text>
                              </Box>
                            </Td>
                            <Td>
                              <Badge colorScheme="purple">
                                {service.service_code}
                              </Badge>
                            </Td>
                            <Td>
                              <Badge
                                colorScheme={
                                  service.patient_type === "OPD"
                                    ? "green"
                                    : service.patient_type === "IPD"
                                    ? "red"
                                    : service.patient_type === "Corporate"
                                    ? "purple"
                                    : service.patient_type === "Insurance"
                                    ? "orange"
                                    : "teal"
                                }
                                variant="subtle"
                              >
                                {service.patient_type}
                              </Badge>
                            </Td>
                            <Td>
                              <Badge
                                colorScheme="blue"
                                fontSize="md"
                                px={3}
                                py={1}
                                borderRadius="full"
                              >
                                {service.quantity || 1}
                              </Badge>
                            </Td>
                            <Td>
                              <VStack align="flex-start" spacing={0}>
                                <Text fontSize="sm" color="gray.600">
                                  Package:{" "}
                                  {formatCurrency(
                                    service.price_override ||
                                      service.base_price ||
                                      0
                                  )}
                                </Text>
                                {service.price_override &&
                                  service.base_price && (
                                    <Text fontSize="xs" color="green.600">
                                      Base: {formatCurrency(service.base_price)}
                                    </Text>
                                  )}
                              </VStack>
                            </Td>
                            <Td>
                              <Text fontWeight="bold" color="blue.600">
                                {formatCurrency(serviceTotal)}
                              </Text>
                            </Td>
                            <Td>
                              <Badge
                                colorScheme={
                                  service.is_mandatory ? "green" : "orange"
                                }
                                px={3}
                                py={1}
                                borderRadius="full"
                              >
                                {service.is_mandatory
                                  ? "Mandatory"
                                  : "Optional"}
                              </Badge>
                            </Td>
                            <Td>
                              <Button
                                size="sm"
                                variant="ghost"
                                colorScheme="red"
                                onClick={() => onDeleteMappedService(service)}
                                leftIcon={<DeleteIcon />}
                              >
                                Delete
                              </Button>
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table>
                </Box>

                {/* Cost Comparison */}
                <Box bg="gray.50" p={4} borderRadius="lg" mb={4}>
                  <Flex justify="space-between" align="center">
                    <Box>
                      <Text fontWeight="bold" mb={2}>
                        Cost Comparison
                      </Text>
                      <HStack spacing={6}>
                        <VStack align="flex-start" spacing={0}>
                          <Text fontSize="sm" color="gray.600">
                            Individual Services
                          </Text>
                          <Text
                            fontSize="xl"
                            fontWeight="bold"
                            color="gray.700"
                          >
                            {formatCurrency(stats.calculatedCost)}
                          </Text>
                        </VStack>

                        <Icon
                          as={ExternalLinkIcon}
                          color="blue.500"
                          boxSize={5}
                        />

                        <VStack align="flex-start" spacing={0}>
                          <Text fontSize="sm" color="gray.600">
                            Package Cost
                          </Text>
                          <Text
                            fontSize="xl"
                            fontWeight="bold"
                            color="green.600"
                          >
                            {formatCurrency(packageInfo.total_cost)}
                          </Text>
                        </VStack>

                        <Icon
                          as={ExternalLinkIcon}
                          color="green.500"
                          boxSize={5}
                        />

                        <VStack align="flex-start" spacing={0}>
                          <Text fontSize="sm" color="gray.600">
                            You Save
                          </Text>
                          <Text
                            fontSize="xl"
                            fontWeight="bold"
                            color="green.600"
                          >
                            {formatCurrency(stats.savings)}
                          </Text>
                          <Text fontSize="xs" color="green.600">
                            ({stats.savingsPercentage.toFixed(1)}%)
                          </Text>
                        </VStack>
                      </HStack>
                    </Box>

                    {/* Savings Progress */}
                    <Box width="200px">
                      <Text fontSize="sm" color="gray.600" mb={2}>
                        Savings Progress
                      </Text>
                      <Progress
                        value={stats.savingsPercentage}
                        colorScheme="green"
                        size="lg"
                        borderRadius="full"
                        mb={2}
                      />
                      <Text fontSize="xs" color="gray.500" textAlign="center">
                        {stats.savingsPercentage.toFixed(1)}% savings achieved
                      </Text>
                    </Box>
                  </Flex>
                </Box>
              </>
            ) : (
              /* No Services Fallback */
              <Alert
                status="info"
                borderRadius="lg"
                variant="subtle"
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
                textAlign="center"
                height="200px"
              >
                <AlertIcon boxSize="40px" mr={0} />
                <AlertTitle mt={4} mb={1} fontSize="lg">
                  No Services Mapped
                </AlertTitle>
                <AlertDescription maxWidth="sm">
                  This package doesn't have any services mapped yet. Add
                  services to create a complete service package.
                </AlertDescription>

                {/* {onMapServices && (
                  <Button
                    colorScheme="blue"
                    mt={6}
                    leftIcon={<LinkIcon />}
                    onClick={() => onMapServices(packageInfo)}
                    size="lg"
                  >
                    Map Services Now
                  </Button>
                )} */}
              </Alert>
            )}
          </Box>
        </ModalBody>

        <ModalFooter borderTopWidth="1px" bg="gray.50">
          <Flex justify="space-between" width="100%" align="center">
            <Text fontSize="sm" color="gray.600">
              Package ID: {packageInfo.package_id} • Last Updated:{" "}
              {packageInfo.updated_at
                ? formatDate(packageInfo.updated_at)
                : "Never"}
            </Text>

            <HStack spacing={3}>
              {/* {hasServices && onMapServices && (
                <Button
                  leftIcon={<LinkIcon />}
                  colorScheme="green"
                  variant="outline"
                  onClick={() => onMapServices(packageInfo)}
                >
                  Add More Services
                </Button>
              )} */}

              {/* {onEditPackage && (
                <Button
                  leftIcon={<EditIcon />}
                  colorScheme="blue"
                  variant="outline"
                  onClick={() => onEditPackage(packageInfo)}
                >
                  Edit Package
                </Button>
              )} */}

              <Button colorScheme="blue" onClick={onClose}>
                Close Details
              </Button>
            </HStack>
          </Flex>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default PackageAndServicesModal;
