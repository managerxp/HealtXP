import React, { useState, useEffect } from "react";
import {
  Box,
  VStack,
  HStack,
  Grid,
  GridItem,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Text,
  Heading,
  Input,
  Button,
  Select,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  IconButton,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  FormControl,
  FormLabel,
  InputGroup,
  InputLeftElement,
  Stack,
  Flex,
  Tag,
  TagLabel,
  Wrap,
  WrapItem,
  useToast,
  Spinner,
  Center,
  SimpleGrid,
  ModalCloseButton,
} from "@chakra-ui/react";
import {
  SearchIcon,
  ChevronRightIcon,
  ViewIcon,
  EditIcon,
} from "@chakra-ui/icons";
import { dietPrescriptionAPI } from "../../utils/api";
import axios from "axios";
import { useAuth } from "../../context/AuthContext";

const DietPrescriptionsList = () => {
  const {user} = useAuth();
  const hospital_id = user?.hospital_id;
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    diet_type_id: "",
  });
  const [debounceSearch, setDebounceSearch] = useState("");
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalCount: 0,
    limit: 10,
  });
  const [dietTypes, setDietTypes] = useState([]);
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const {
    isOpen: isDetailOpen,
    onOpen: onDetailOpen,
    onClose: onDetailClose,
  } = useDisclosure();
  const toast = useToast();

  // Fetch prescriptions
  const fetchPrescriptions = async (page = 1) => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        ...filters,
        hospital_id
      });

      const response = await dietPrescriptionAPI.getAllDietPrescritions(
        queryParams
      );
      const result = await response.data;
      //   console.log(result);

      if (result.success) {
        setPrescriptions(result.data);
        setPagination((prev) => ({
          ...prev,
          currentPage: result.pagination.currentPage,
          totalPages: result.pagination.totalPages,
          totalCount: result.pagination.totalCount,
        }));
        setDietTypes(result.filters?.diet_types || []);
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast({
        title: "Error fetching prescriptions",
        description: error.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrescriptions();
  }, [
    debounceSearch,
    filters.patient_id,
    filters.status,
    filters.diet_type_id,
  ]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebounceSearch(filters.search);
    }, 500);

    return () => clearTimeout(timeout);
  }, [filters.search]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
    setPagination((prev) => ({ ...prev, currentPage: 1 }));
  };

  const handleSearch = () => {
    fetchPrescriptions(1);
  };

  const handleClearFilters = () => {
    setFilters({
      search: "",
      status: "",
      diet_type_id: "",
    });
  };

  const handleViewDetails = (prescription) => {
    setSelectedPrescription(prescription);
    onDetailOpen();
  };

  const getStatusColor = (status) => {
    const colors = {
      Active: "green",
      Completed: "blue",
      Cancelled: "red",
      Pending: "orange",
    };
    return colors[status] || "gray";
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // testing function for daily_meal schedules
  const mealScheduler = async () => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/diet-prescription/daily`
      );
      console.log(response);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <Box p={6}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Box>
          <Heading size="xl" color="medical.700" mb={2}>
            Diet Prescriptions
          </Heading>
          <Text color="gray.600" fontSize="lg">
            Manage and view all patient diet prescriptions
          </Text>

          <Button onClick={mealScheduler}>Generate Daily Meals</Button>
        </Box>

        {/* Search and Filters Card */}
        <Card>
          <CardHeader pb={0}>
            <Heading size="md">Search & Filters</Heading>
          </CardHeader>
          <CardBody>
            <VStack spacing={4}>
              {/* Search Row */}
              <Grid templateColumns={{ base: "1fr", md: "3fr 0.5fr" }} gap={4} w="full">
                <GridItem>
                  <InputGroup>
                    <InputLeftElement pointerEvents="none">
                      <SearchIcon color="gray.400" />
                    </InputLeftElement>
                    <Input
                      border={"1px"}
                      borderColor={"gray.300"}
                      placeholder="Search by patient name, ID, or diet type..."
                      value={filters.search}
                      onChange={(e) =>
                        handleFilterChange("search", e.target.value)
                      }
                    />
                  </InputGroup>
                </GridItem>
                <GridItem>
                  <Button
                    onClick={handleSearch}
                    leftIcon={<SearchIcon />}
                    w="full"
                  >
                    Search
                  </Button>
                </GridItem>
              </Grid>

              {/* Filter Row */}
              <Grid templateColumns="repeat(2, 1fr)" gap={4} w="full">
                <GridItem>
                  <FormControl>
                    <FormLabel fontSize="sm">Diet Type</FormLabel>
                    <Select
                      placeholder="All Diet Types"
                      value={filters.diet_type_id}
                      onChange={(e) =>
                        handleFilterChange("diet_type_id", e.target.value)
                      }
                    >
                      {dietTypes.map((type) => (
                        <option
                          key={type.diet_type_id}
                          value={type.diet_type_id}
                        >
                          {type.diet_name}
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                </GridItem>
                <GridItem>
                  <FormControl>
                    <FormLabel fontSize="sm">Status</FormLabel>
                    <Select
                      placeholder="All Status"
                      value={filters.status}
                      onChange={(e) =>
                        handleFilterChange("status", e.target.value)
                      }
                    >
                      <option value="Active">Active</option>
                      <option value="Completed">Completed</option>
                      <option value="Cancelled">Cancelled</option>
                    </Select>
                  </FormControl>
                </GridItem>
              </Grid>

              {/* Action Buttons */}
              <HStack w="full" justify="space-between">
                <HStack>
                  <Button onClick={handleSearch} leftIcon={<SearchIcon />}>
                    Search
                  </Button>
                  <Button variant="outline" onClick={handleClearFilters}>
                    Clear Filters
                  </Button>
                </HStack>
                <Text color="gray.600" fontSize="sm">
                  {pagination.totalCount} prescriptions found
                </Text>
              </HStack>
            </VStack>
          </CardBody>
        </Card>

        {/* Results Card */}
        <Card>
          <CardHeader>
            <Heading size="md">Diet Prescriptions</Heading>
          </CardHeader>
          <CardBody>
            {loading ? (
              <Center py={8}>
                <Spinner size="xl" color="medical.500" />
              </Center>
            ) : (
              <Box overflowX="auto">
                <Table variant="simple">
                  <Thead bg="medical.50">
                    <Tr>
                      <Th>Patient</Th>
                      <Th>Diet Type</Th>
                      <Th>Start Date</Th>
                      <Th>Status</Th>
                      <Th>Meal Overrides</Th>
                      <Th>Prescribed By</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {prescriptions.map((prescription) => (
                      <Tr
                        key={prescription.prescription_id}
                        _hover={{ bg: "gray.50" }}
                      >
                        <Td>
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="medium">
                              {prescription.patient_name}
                            </Text>
                            <Text fontSize="sm" color="gray.600">
                              ID: {prescription.patient_unique_id}
                            </Text>
                          </VStack>
                        </Td>
                        <Td>
                          <Text fontWeight="medium">
                            {prescription.diet_name}
                          </Text>
                        </Td>
                        <Td>{formatDate(prescription.start_date)}</Td>
                        <Td>
                          <Badge
                            colorScheme={getStatusColor(prescription.status)}
                            variant="subtle"
                            px={3}
                            py={1}
                            borderRadius="full"
                          >
                            {prescription.status}
                          </Badge>
                        </Td>
                        <Td>
                          <Badge
                            colorScheme={
                              prescription.meal_overrides.length > 0
                                ? "orange"
                                : "gray"
                            }
                            variant="subtle"
                          >
                            {prescription.meal_overrides.length} overrides
                          </Badge>
                        </Td>
                        <Td>
                          <Text fontSize="sm">{prescription.doctor_name}</Text>
                        </Td>
                        <Td>
                          <HStack spacing={2}>
                            <IconButton
                              icon={<ViewIcon />}
                              size="sm"
                              variant="outline"
                              colorScheme="medical"
                              onClick={() => handleViewDetails(prescription)}
                              aria-label="View details"
                            />
                            {/* <IconButton
                              icon={<EditIcon />}
                              size="sm"
                              variant="outline"
                              colorScheme="blue"
                              aria-label="Edit prescription"
                            /> */}
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>

                {prescriptions.length === 0 && !loading && (
                  <Center py={8}>
                    <Text color="gray.500" fontSize="lg">
                      No prescriptions found
                    </Text>
                  </Center>
                )}
              </Box>
            )}
          </CardBody>
          <CardFooter>
            <HStack w="full" justify="space-between">
              <Text fontSize="sm" color="gray.600">
                Page {pagination.currentPage} of {pagination.totalPages}
              </Text>
              <HStack>
                <Button
                  variant="outline"
                  isDisabled={pagination.currentPage === 1}
                  onClick={() => fetchPrescriptions(pagination.currentPage - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  isDisabled={pagination.currentPage === pagination.totalPages}
                  onClick={() => fetchPrescriptions(pagination.currentPage + 1)}
                >
                  Next
                </Button>
              </HStack>
            </HStack>
          </CardFooter>
        </Card>
      </VStack>

      {/* Prescription Detail Modal */}
      <Modal
        isOpen={isDetailOpen}
        onClose={onDetailClose}
        size={{ base: "full", md: "4xl", lg: "5xl" }}
      >
        <ModalOverlay />
        <ModalContent mx={{ base: 2, md: 4, lg: 0 }} my={{ base: 2, md: 8 }}>
          <ModalHeader borderBottom="1px" borderColor="gray.200" pb={4}>
            <VStack align="start" spacing={2}>
              <Heading size={{ base: "md", md: "lg" }}>
                Diet Prescription Details
              </Heading>
              <HStack>
                <Badge
                  colorScheme={getStatusColor(selectedPrescription?.status)}
                  variant="subtle"
                  px={3}
                  py={1}
                  borderRadius="full"
                  fontSize="sm"
                >
                  {selectedPrescription?.status}
                </Badge>
                <Text color="gray.600" fontSize="sm">
                  Prescription ID: {selectedPrescription?.prescription_id}
                </Text>
              </HStack>
            </VStack>
          </ModalHeader>
           <ModalCloseButton />
          <ModalBody py={6}>
            {selectedPrescription && (
              <VStack spacing={6} align="stretch">
                {/* Patient & Diet Information */}
                <Grid
                  templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }}
                  gap={6}
                >
                  <Card variant="outline">
                    <CardHeader bg="medical.50" py={3}>
                      <Heading size="sm" color="medical.700">
                        Patient Information
                      </Heading>
                    </CardHeader>
                    <CardBody>
                      <VStack align="start" spacing={3}>
                        <Stack
                          direction={{ base: "column", sm: "row" }}
                          justify="space-between"
                          align={{ base: "start", sm: "center" }}
                          w="full"
                          spacing={2}
                        >
                          <Text fontWeight="medium">Name:</Text>
                          <Text>{selectedPrescription.patient_name}</Text>
                        </Stack>
                        <Stack
                          direction={{ base: "column", sm: "row" }}
                          justify="space-between"
                          align={{ base: "start", sm: "center" }}
                          w="full"
                          spacing={2}
                        >
                          <Text fontWeight="medium">Patient ID:</Text>
                          <Text>{selectedPrescription.patient_unique_id}</Text>
                        </Stack>
                        {selectedPrescription.admission_id && (
                          <Stack
                            direction={{ base: "column", sm: "row" }}
                            justify="space-between"
                            align={{ base: "start", sm: "center" }}
                            w="full"
                            spacing={2}
                          >
                            <Text fontWeight="medium">Admission ID:</Text>
                            <Text>{selectedPrescription.admission_id}</Text>
                          </Stack>
                        )}
                      </VStack>
                    </CardBody>
                  </Card>

                  {/* Diet Information */}
                  <Card variant="outline">
                    <CardHeader bg="medical.50" py={3}>
                      <Heading size="sm" color="medical.700">
                        Diet Information
                      </Heading>
                    </CardHeader>
                    <CardBody>
                      <VStack align="start" spacing={3}>
                        <Stack
                          direction={{ base: "column", sm: "row" }}
                          justify="space-between"
                          align={{ base: "start", sm: "center" }}
                          w="full"
                          spacing={2}
                        >
                          <Text fontWeight="medium">Diet Type:</Text>
                          <Text>{selectedPrescription.diet_name}</Text>
                        </Stack>
                        <Stack
                          direction={{ base: "column", sm: "row" }}
                          justify="space-between"
                          align={{ base: "start", sm: "center" }}
                          w="full"
                          spacing={2}
                        >
                          <Text fontWeight="medium">Start Date:</Text>
                          <Text>
                            {formatDate(selectedPrescription.start_date)}
                          </Text>
                        </Stack>
                        <Stack
                          direction={{ base: "column", sm: "row" }}
                          justify="space-between"
                          align={{ base: "start", sm: "center" }}
                          w="full"
                          spacing={2}
                        >
                          <Text fontWeight="medium">Meal Frequency:</Text>
                          <Text>
                            {selectedPrescription.meal_frequency ||
                              "Not specified"}
                          </Text>
                        </Stack>
                      </VStack>
                    </CardBody>
                  </Card>
                </Grid>

                {/* Medical Information */}
                <Grid
                  templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }}
                  gap={6}
                >
                  <Card variant="outline">
                    <CardHeader bg="medical.50" py={3}>
                      <Heading size="sm" color="medical.700">
                        Medical Details
                      </Heading>
                    </CardHeader>
                    <CardBody>
                      <VStack align="start" spacing={3}>
                        <Stack
                          direction={{ base: "column", sm: "row" }}
                          justify="space-between"
                          align={{ base: "start", sm: "center" }}
                          w="full"
                          spacing={2}
                        >
                          <Text fontWeight="medium">Prescribed By:</Text>
                          <Text>{selectedPrescription.doctor_name}</Text>
                        </Stack>
                        <Box w="full">
                          <Text fontWeight="medium" mb={2}>
                            Allergies:
                          </Text>
                          <Text
                            bg={
                              selectedPrescription.allergies
                                ? "orange.50"
                                : "gray.50"
                            }
                            p={{ base: 2, md: 3 }}
                            borderRadius="md"
                            border="1px"
                            borderColor={
                              selectedPrescription.allergies
                                ? "orange.200"
                                : "gray.200"
                            }
                            wordBreak="break-word"
                          >
                            {selectedPrescription.allergies ||
                              "No allergies reported"}
                          </Text>
                        </Box>
                      </VStack>
                    </CardBody>
                  </Card>

                  <Card variant="outline">
                    <CardHeader bg="medical.50" py={3}>
                      <Heading size="sm" color="medical.700">
                        Special Instructions
                      </Heading>
                    </CardHeader>
                    <CardBody>
                      <Text
                        bg={
                          selectedPrescription.special_instructions
                            ? "blue.50"
                            : "gray.50"
                        }
                        p={{ base: 2, md: 3 }}
                        borderRadius="md"
                        border="1px"
                        borderColor={
                          selectedPrescription.special_instructions
                            ? "blue.200"
                            : "gray.200"
                        }
                        minH="80px"
                        wordBreak="break-word"
                      >
                        {selectedPrescription.special_instructions ||
                          "No special instructions provided"}
                      </Text>
                    </CardBody>
                  </Card>
                </Grid>

                {/* Meal Overrides */}
                {selectedPrescription.meal_overrides.length > 0 && (
                  <Card variant="outline">
                    <CardHeader
                      bg="orange.50"
                      py={3}
                      borderBottom="1px"
                      borderColor="orange.200"
                    >
                      <HStack justify="space-between">
                        <Heading size="sm" color="orange.700">
                          Meal Customizations
                        </Heading>
                        <Badge colorScheme="orange" variant="solid">
                          {selectedPrescription.meal_overrides.length}{" "}
                          override(s)
                        </Badge>
                      </HStack>
                    </CardHeader>
                    <CardBody>
                      <SimpleGrid columns={1} spacing={4}>
                        {selectedPrescription.meal_overrides.map(
                          (override, index) => (
                            <Card
                              key={override.id}
                              variant="filled"
                              bg="gray.50"
                            >
                              <CardBody>
                                <VStack align="start" spacing={3}>
                                  <Stack
                                    direction={{ base: "column", sm: "row" }}
                                    justify="space-between"
                                    align={{ base: "start", sm: "center" }}
                                    w="full"
                                    spacing={2}
                                  >
                                    <HStack>
                                      <Text
                                        fontWeight="bold"
                                        color="medical.700"
                                      >
                                        {override.meal_type}
                                      </Text>
                                      <Badge
                                        colorScheme={
                                          override.action_type === "Add"
                                            ? "green"
                                            : override.action_type === "Remove"
                                            ? "red"
                                            : "orange"
                                        }
                                        variant="subtle"
                                      >
                                        {override.action_type}
                                      </Badge>
                                    </HStack>
                                    <Text fontSize="sm" color="gray.600">
                                      Override #{index + 1}
                                    </Text>
                                  </Stack>

                                  <Grid
                                    templateColumns={{
                                      base: "1fr",
                                      md: "repeat(2, 1fr)",
                                    }}
                                    gap={4}
                                    w="full"
                                  >
                                    {override.original_food_item_name && (
                                      <GridItem>
                                        <Text
                                          fontSize="sm"
                                          fontWeight="medium"
                                          color="gray.600"
                                        >
                                          Original Food:
                                        </Text>
                                        <Text wordBreak="break-word">
                                          {override.original_food_item_name}
                                        </Text>
                                      </GridItem>
                                    )}
                                    {override.replacement_food_item_name && (
                                      <GridItem>
                                        <Text
                                          fontSize="sm"
                                          fontWeight="medium"
                                          color="gray.600"
                                        >
                                          Replacement Food:
                                        </Text>
                                        <Text
                                          color="green.600"
                                          wordBreak="break-word"
                                        >
                                          {override.replacement_food_item_name}
                                        </Text>
                                      </GridItem>
                                    )}
                                    {override.new_food_item_name && (
                                      <GridItem>
                                        <Text
                                          fontSize="sm"
                                          fontWeight="medium"
                                          color="gray.600"
                                        >
                                          New Food Added:
                                        </Text>
                                        <Text
                                          color="green.600"
                                          wordBreak="break-word"
                                        >
                                          {override.new_food_item_name}
                                        </Text>
                                      </GridItem>
                                    )}
                                    {override.removed_food_item_name && (
                                      <GridItem>
                                        <Text
                                          fontSize="sm"
                                          fontWeight="medium"
                                          color="gray.600"
                                        >
                                          Food Removed:
                                        </Text>
                                        <Text
                                          color="red.600"
                                          wordBreak="break-word"
                                        >
                                          {override.removed_food_item_name}
                                        </Text>
                                      </GridItem>
                                    )}
                                    {override.quantity && (
                                      <GridItem>
                                        <Text
                                          fontSize="sm"
                                          fontWeight="medium"
                                          color="gray.600"
                                        >
                                          Quantity:
                                        </Text>
                                        <Text>
                                          {override.quantity} {override.unit}
                                        </Text>
                                      </GridItem>
                                    )}
                                  </Grid>

                                  {override.remarks && (
                                    <Box w="full">
                                      <Text
                                        fontSize="sm"
                                        fontWeight="medium"
                                        color="gray.600"
                                        mb={1}
                                      >
                                        Remarks:
                                      </Text>
                                      <Text
                                        bg="white"
                                        p={2}
                                        borderRadius="md"
                                        border="1px"
                                        borderColor="gray.200"
                                        wordBreak="break-word"
                                      >
                                        {override.remarks}
                                      </Text>
                                    </Box>
                                  )}
                                </VStack>
                              </CardBody>
                            </Card>
                          )
                        )}
                      </SimpleGrid>
                    </CardBody>
                  </Card>
                )}

                {selectedPrescription.meal_overrides.length === 0 && (
                  <Card variant="outline">
                    <CardBody>
                      <Center py={8}>
                        <VStack spacing={2}>
                          <Text color="gray.500" fontSize="lg">
                            No Meal Customizations
                          </Text>
                          <Text color="gray.400" fontSize="sm">
                            This prescription follows the standard diet plan
                          </Text>
                        </VStack>
                      </Center>
                    </CardBody>
                  </Card>
                )}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter borderTop="1px" borderColor="gray.200" pt={4}>
            <Stack
              direction={{ base: "column", sm: "row" }}
              spacing={3}
              justify={"end"}
              w={{ base: "100%", md: "auto" }}
            >
              <Button
                variant="outline"
                onClick={onDetailClose}
                w={{ base: "100%", sm: "auto" }}
              >
                Close
              </Button>
              {/* <Button colorScheme="medical" leftIcon={<EditIcon />}>
                Edit Prescription
              </Button> */}
            </Stack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default DietPrescriptionsList;
