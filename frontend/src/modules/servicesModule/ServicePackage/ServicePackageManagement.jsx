// ServicePackageManagement.jsx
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
} from "@chakra-ui/react";
import {
  AddIcon,
  EditIcon,
  SearchIcon,
  CalendarIcon,
  ViewIcon,
  InfoIcon,
} from "@chakra-ui/icons";
import { FaBox, FaRupeeSign, FaCalendarCheck } from "react-icons/fa";
import ServicePackageModal from "./ServicePackageModal";
import axios from "axios";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";
import { useEffect } from "react";
import Pagination from "../../../components/Pagination/Pagination";
import { ImAttachment } from "react-icons/im";
import PackageServiceMappingModal from "./PackageServiceMappingModal";
import PackageAndServicesModal from "./PackageAndServicesModal";

const pageSize = 4;
const ServicePackageManagement = () => {
  const [currentPage, setCurrentPage] = useState(1);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [servicePackages, setServicePackages] = useState([]);
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [modalMode, setModalMode] = useState("create");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(false);
  //package and service details state
  const [viewPackAndService, setViewPackAndService] = useState(null);
  const {
    isOpen: viewOpen,
    onOpen: viewOnOpen,
    onClose: viewOnClose,
  } = useDisclosure();

  //service mapping
  const {
    isOpen: mapOpen,
    onOpen: mapOnOpen,
    onClose: mapOnClose,
  } = useDisclosure();

  const handleOpenCreateModal = () => {
    setModalMode("create");
    setSelectedPackage(null);
    onOpen();
  };

  const handleOpenEditModal = (packageData) => {
    setModalMode("edit");
    setSelectedPackage(packageData);
    onOpen();
  };

  //get all packages
  const getAllPackages = async () => {
    setIsLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/services/package`
      );
      setServicePackages(response.data.packages);
      // console.log(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  //get package and it's services details to view
  const getPackagesWithServices = async (package_id, from) => {
    // console.log(package_id);
    setIsLoading(true);
    try {
      const response = await axios.get(
        `${
          import.meta.env.VITE_API_URL
        }/services/package/package-services/${package_id}`
      );
      if (from === "map modal") {
        // console.log(response.data);
        let formattedPackageAndService = {
          ...response.data.package,
          mappedServices: response.data.services,
        };
        // console.log(formattedPackageAndService);
        setSelectedPackage(formattedPackageAndService);
        mapOnOpen();
      } else {
        setViewPackAndService(response.data);
        viewOnOpen();
      }
      // console.log(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    getAllPackages();
  }, []);

  //create and edit package
  const handleSavePackage = async (data, mode) => {
    setIsLoading(true);
    let response;
    try {
      if (mode === "create") {
        response = await axios.post(
          `${import.meta.env.VITE_API_URL}/services/package`,
          data
        );
        setServicePackages((prev) => [...prev, response.data.data]);
      } else {
        response = await axios.put(
          `${import.meta.env.VITE_API_URL}/services/package/${
            selectedPackage.package_id
          }`,
          data
        );
        // console.log(response.data);
        setServicePackages((prev) =>
          prev.map((p) =>
            p.package_id !== selectedPackage.package_id
              ? p
              : { ...p, ...response.data.data }
          )
        );
        setSelectedPackage(null);
      }
    } catch (error) {
      console.error(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  //save service-package mapping
  const handleSaveMapping = async (data) => {
    // console.log(data);
    setIsLoading(true);
    try {
      let response = await axios.post(
        `${import.meta.env.VITE_API_URL}/services/package/service-map `,
        data
      );
      // console.log(response.data);
      return response;
    } catch (error) {
      console.error(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  // Filter packages
  const filteredPackages = servicePackages.filter((pkg) => {
    const matchesSearch =
      pkg.package_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      pkg.package_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (pkg.description &&
        pkg.description.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && pkg.is_active) ||
      (statusFilter === "inactive" && !pkg.is_active);

    return matchesSearch && matchesStatus;
  });

  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedPackages = filteredPackages.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter]);

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(amount);
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-GB");
  };

  // Check if package is currently valid
  const isCurrentlyValid = (packageData) => {
    const today = new Date();
    const validFrom = new Date(packageData.valid_from);
    const validTo = packageData.valid_to
      ? new Date(packageData.valid_to)
      : null;

    return today >= validFrom && (!validTo || today <= validTo);
  };

  // Statistics
  const activePackages = servicePackages.filter((pkg) => pkg.is_active).length;
  const totalValue = servicePackages.reduce(
    (sum, pkg) => sum + parseFloat(pkg.total_cost),
    0
  );
  const validPackages = servicePackages.filter((pkg) =>
    isCurrentlyValid(pkg)
  ).length;

  if (isLoading) return <OverlaySpinner />;

  return (
    <Container maxW="container.xl" py={8}>
      <Flex direction="column" gap={6}>
        {/* Header */}
        <Flex align="center" justify="space-between" wrap="wrap" gap={4}>
          <Box>
            <Heading size="lg" mb={2}>
              Service Package Management
            </Heading>
            <Text color="gray.600">
              Create and manage service packages for patients
            </Text>
          </Box>
          <Button
            leftIcon={<AddIcon />}
            colorScheme="blue"
            onClick={handleOpenCreateModal}
            size="md"
          >
            Create New Package
          </Button>
        </Flex>

        {/* Statistics Dashboard */}
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
          <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
            <Stat>
              <Flex align="center" gap={3}>
                <Box p={2} bg="blue.100" borderRadius="lg">
                  <FaBox color="#3182CE" size={20} />
                </Box>
                <Box>
                  <StatLabel>Total Packages</StatLabel>
                  <StatNumber>{servicePackages.length}</StatNumber>
                  <StatHelpText>Active: {activePackages}</StatHelpText>
                </Box>
              </Flex>
            </Stat>
          </Box>

          <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
            <Stat>
              <Flex align="center" gap={3}>
                <Box p={2} bg="green.100" borderRadius="lg">
                  <FaRupeeSign color="#38A169" size={20} />
                </Box>
                <Box>
                  <StatLabel>Total Value</StatLabel>
                  <StatNumber>{formatCurrency(totalValue)}</StatNumber>
                  <StatHelpText>
                    Average:{" "}
                    {formatCurrency(totalValue / servicePackages.length)}
                  </StatHelpText>
                </Box>
              </Flex>
            </Stat>
          </Box>

          <Box bg="white" p={4} borderRadius="lg" boxShadow="sm">
            <Stat>
              <Flex align="center" gap={3}>
                <Box p={2} bg="purple.100" borderRadius="lg">
                  <FaCalendarCheck color="#805AD5" size={20} />
                </Box>
                <Box>
                  <StatLabel>Currently Valid</StatLabel>
                  <StatNumber>{validPackages}</StatNumber>
                  <StatHelpText>
                    {Math.round((validPackages / servicePackages.length) * 100)}
                    % of total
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
            <AlertTitle>Package Information</AlertTitle>
            <AlertDescription fontSize="sm">
              Service packages combine multiple services at a discounted rate.
              Packages have validity periods.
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
                placeholder="Search by code, name, or description..."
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

            <Spacer />

            <Text color="gray.600" alignSelf="center">
              {filteredPackages.length} packages found
            </Text>
          </Flex>
        </Box>

        {/* Packages Table */}
        <Box bg="white" borderRadius="lg" boxShadow="sm" overflow="hidden">
          <Box overflowX="auto">
            <Table variant="simple">
              <Thead bg="gray.50">
                <Tr>
                  {/* <Th>ID</Th> */}
                  <Th>Package Code</Th>
                  <Th>Package Name</Th>
                  {/* <Th>Description</Th> */}
                  <Th>Total Cost</Th>
                  <Th>Validity Period</Th>
                  <Th>Status</Th>
                  <Th textAlign="center">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {paginatedPackages.length > 0 ? (
                  paginatedPackages.map((pkg) => {
                    const isValid = isCurrentlyValid(pkg);

                    return (
                      <Tr key={pkg.package_id} _hover={{ bg: "gray.50" }}>
                        {/* <Td fontWeight="medium">{pkg.package_id}</Td> */}
                        <Td>
                          <Tag colorScheme="blue" borderRadius="full">
                            <TagLabel fontWeight="bold">
                              {pkg.package_code}
                            </TagLabel>
                          </Tag>
                        </Td>
                        <Td fontWeight="medium">{pkg.package_name}</Td>
                        {/* <Td>
                          <Text fontSize="sm" color="gray.600" noOfLines={3}>
                            {pkg.description || "No description"}
                          </Text>
                        </Td> */}
                        <Td>
                          <Text
                            fontWeight="bold"
                            fontSize="lg"
                            color="green.600"
                          >
                            {formatCurrency(pkg.total_cost)}
                          </Text>
                        </Td>
                        <Td>
                          <Box>
                            <HStack spacing={1} mb={1}>
                              <CalendarIcon color="gray.500" boxSize={3} />
                              <Text fontSize="sm">
                                {formatDate(pkg.valid_from)}
                              </Text>
                            </HStack>
                            {pkg.valid_to ? (
                              <>
                                <Text fontSize="sm" color="gray.500" mb={1}>
                                  to
                                </Text>
                                <Text fontSize="sm">
                                  {formatDate(pkg.valid_to)}
                                </Text>
                                {!isValid && (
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
                              colorScheme={pkg.is_active ? "green" : "red"}
                              borderRadius="full"
                              px={3}
                              py={1}
                            >
                              {pkg.is_active ? "Active" : "Inactive"}
                            </Badge>
                            {pkg.is_active && !isValid && (
                              <Tooltip label="Active but not within validity period">
                                <InfoIcon color="yellow.500" />
                              </Tooltip>
                            )}
                          </Flex>
                        </Td>
                        <Td textAlign="center">
                          <HStack spacing={1} justify="center">
                            {/* assign service */}
                            <Tooltip label="Map Service" placement="top">
                              <IconButton
                                icon={<ImAttachment />}
                                size="sm"
                                variant="ghost"
                                colorScheme="blue"
                                onClick={() =>
                                  getPackagesWithServices(
                                    pkg.package_id,
                                    "map modal"
                                  )
                                }
                                aria-label="Map Service"
                              />
                            </Tooltip>
                            {/* view package details */}
                            <Tooltip label="View details" placement="top">
                              <IconButton
                                icon={<ViewIcon />}
                                size="sm"
                                variant="ghost"
                                colorScheme="green"
                                onClick={() =>
                                  getPackagesWithServices(pkg.package_id)
                                }
                                aria-label="View package"
                              />
                            </Tooltip>
                            {/* edit package details */}
                            <Tooltip label="Edit package" placement="top">
                              <IconButton
                                icon={<EditIcon />}
                                size="sm"
                                variant="ghost"
                                colorScheme="blue"
                                onClick={() => handleOpenEditModal(pkg)}
                                aria-label="Edit package"
                              />
                            </Tooltip>
                          </HStack>
                        </Td>
                      </Tr>
                    );
                  })
                ) : (
                  <Tr>
                    <Td colSpan={9} textAlign="center" py={8}>
                      <Text color="gray.500">
                        No packages found. Try adjusting your filters.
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
          totalItems={filteredPackages.length}
          currentPage={currentPage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </Flex>

      {/* Service Package Modal */}
      <ServicePackageModal
        isOpen={isOpen}
        onClose={onClose}
        mode={modalMode}
        packageData={selectedPackage}
        onSave={handleSavePackage}
      />

      {/* service to package map modal */}
      <PackageServiceMappingModal
        isOpen={mapOpen}
        onClose={mapOnClose}
        packageData={selectedPackage}
        setSelectedPackage={setSelectedPackage}
        onSave={handleSaveMapping}
      />

      {/* modal to view package and it's services */}
      <PackageAndServicesModal
        isOpen={viewOpen}
        onClose={viewOnClose}
        packageData={viewPackAndService}
      />
    </Container>
  );
};

export default ServicePackageManagement;
