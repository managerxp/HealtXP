import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Heading,
  Text,
  Input,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  useToast,
  Tag,
  Grid,
  GridItem,
  FormControl,
  FormLabel,
  FormErrorMessage,
  FormHelperText,
  Select,
  Spinner,
  Tooltip,
  Alert,
  AlertIcon,
  AlertDescription,
  CloseButton,
  Stack,
  Flex,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Container,
  Card,
  CardBody,
  CardHeader,
  Badge,
  Divider,
  HStack,
  VStack,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Radio,
  RadioGroup,
  Wrap,
  WrapItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
} from "@chakra-ui/react";
import {
  AddIcon,
  EditIcon,
  DeleteIcon,
  SearchIcon,
  RepeatIcon,
  CloseIcon,
} from "@chakra-ui/icons";
import { format } from "date-fns";
import { FaDollarSign } from "react-icons/fa";
import { CiHospital1 } from "react-icons/ci";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";

// Validation functions
const validateConsultationCharge = (data) => {
  const errors = {};

  if (!data.consultation_id) {
    errors.consultation_id = "Consultation is required";
  }

  if (!data.department_id) {
    errors.department_id = "Department is required";
  }

  if (data.experience_from === "" || data.experience_from < 0) {
    errors.experience_from =
      "Experience from is required and must be 0 or more";
  }

  if (data.experience_to === "" || data.experience_to <= 0) {
    errors.experience_to =
      "Experience to is required and must be greater than 0";
  }

  if (
    data.experience_from !== "" &&
    data.experience_to !== "" &&
    parseInt(data.experience_to) <= parseInt(data.experience_from)
  ) {
    errors.experience_to = "Experience to must be greater than experience from";
  }

  if (!data.patient_type) {
    errors.patient_type = "Patient type is required";
  }

  if (!data.rate || data.rate <= 0) {
    errors.rate = "Rate is required and must be greater than 0";
  }

  return errors;
};

const ConsultationChargeMaster = () => {
  const { user } = useAuth();
  // State management
  const [consultationCharges, setConsultationCharges] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState({
    consultation_id: "",
    department_id: "",
    patient_type: "",
  });

  // Modals
  const addModal = useDisclosure();
  const editModal = useDisclosure();
  const deleteModal = useDisclosure();

  const [selectedCharge, setSelectedCharge] = useState(null);
  const [formData, setFormData] = useState({
    consultation_id: "",
    department_id: "",
    experience_from: 0,
    experience_to: 1,
    patient_type: "OPD",
    rate: "",
    created_by: user?.id,
    updated_by: user?.id,
  });
  const [formErrors, setFormErrors] = useState({});

  // Toast for notifications
  const toast = useToast();

  // Fetch all data on component mount
  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setLoadingData(true);
    try {
      await Promise.all([
        fetchConsultationCharges(),
        fetchConsultations(),
        fetchDepartments(),
      ]);
    } catch (error) {
      showToast("Error loading data", "error");
    } finally {
      setLoadingData(false);
    }
  };

  const fetchConsultationCharges = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/consultations/charges`,
      );

      setConsultationCharges(response.data?.data ?? response.data);
    } catch (error) {
      showToast("Error fetching consultation charges", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchConsultations = async () => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/consultations`,
      );
      setConsultations(response.data?.data ?? response.data);
    } catch (error) {
      showToast("Error fetching consultations", "error");
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/departments`,
      );

      setDepartments(response.data.departments ?? response.data.data ?? []);
    } catch (error) {
      showToast("Error fetching departments", "error");
    }
  };

  const showToast = (message, status = "success") => {
    toast({
      title: message,
      status,
      duration: 4000,
      isClosable: true,
      position: "bottom-right",
    });
  };

  // Filter consultation charges
  const filteredCharges = consultationCharges.filter((charge) => {
    const matchesSearch =
      charge.consultation_code
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      charge.consultation_name
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      charge.department_name.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesConsultation =
      !filters.consultation_id ||
      charge.consultation_id === parseInt(filters.consultation_id);
    const matchesDepartment =
      !filters.department_id ||
      charge.department_id === parseInt(filters.department_id);
    const matchesPatientType =
      !filters.patient_type || charge.patient_type === filters.patient_type;

    return (
      matchesSearch &&
      matchesConsultation &&
      matchesDepartment &&
      matchesPatientType
    );
  });

  // Dialog handlers
  const handleOpenCreateDialog = () => {
    setSelectedCharge(null);
    setFormData({
      consultation_id: "",
      department_id: "",
      experience_from: 0,
      experience_to: 1,
      patient_type: "OPD",
      rate: "",
      created_by: user?.id,
      updated_by: user?.id,
    });
    setFormErrors({});
    addModal.onOpen();
  };

  const handleOpenEditDialog = (charge) => {
    setSelectedCharge(charge);
    setFormData({
      consultation_id: charge.consultation_id,
      department_id: charge.department_id,
      experience_from: charge.experience_from,
      experience_to: charge.experience_to,
      patient_type: charge.patient_type,
      rate: charge.rate,
      created_by: charge.created_by,
      updated_by: user?.id,
    });
    setFormErrors({});
    editModal.onOpen();
  };

  const handleCloseDialog = () => {
    addModal.onClose();
    editModal.onClose();
    setSelectedCharge(null);
    setFormErrors({});
  };

  // Form input handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear error for this field when user starts typing
    if (formErrors[name]) {
      setFormErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const handleNumberChange = (name, value) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (formErrors[name]) {
      setFormErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  // Check for duplicate entry
  const checkDuplicate = (data, excludeId = null) => {
    return consultationCharges.some((charge) => {
      if (excludeId && charge.consultation_charge_id === excludeId)
        return false;

      return (
        charge.consultation_id === parseInt(data.consultation_id) &&
        charge.department_id === parseInt(data.department_id) &&
        charge.patient_type === data.patient_type &&
        ((parseInt(data.experience_from) >= charge.experience_from &&
          parseInt(data.experience_from) <= charge.experience_to) ||
          (parseInt(data.experience_to) >= charge.experience_from &&
            parseInt(data.experience_to) <= charge.experience_to) ||
          (parseInt(data.experience_from) <= charge.experience_from &&
            parseInt(data.experience_to) >= charge.experience_to))
      );
    });
  };

  // Form submission
  const handleSubmit = async () => {
    // Validate form
    const errors = validateConsultationCharge(formData);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    // Check for overlapping experience ranges
    const isDuplicate = checkDuplicate(
      formData,
      selectedCharge?.consultation_charge_id,
    );
    if (isDuplicate) {
      showToast(
        "Duplicate entry found for this consultation, department, patient type, and experience range",
        "error",
      );
      return;
    }

    try {
      if (!selectedCharge) {
        // Create new
        await axios.post(
          `${import.meta.env.VITE_API_URL}/consultations/charges`,
          {
            ...formData,
            consultation_id: parseInt(formData.consultation_id),
            department_id: parseInt(formData.department_id),
            experience_from: parseInt(formData.experience_from),
            experience_to: parseInt(formData.experience_to),
            rate: parseFloat(formData.rate),
          },
        );
        showToast("Consultation charge created successfully");
      } else {
        // Update existing
        await axios.put(
          `${import.meta.env.VITE_API_URL}/consultations/charges/${selectedCharge.consultation_charge_id}`,
          {
            ...formData,
            consultation_id: parseInt(formData.consultation_id),
            department_id: parseInt(formData.department_id),
            experience_from: parseInt(formData.experience_from),
            experience_to: parseInt(formData.experience_to),
            rate: parseFloat(formData.rate),
          },
        );
        showToast("Consultation charge updated successfully");
      }

      await fetchConsultationCharges();
      handleCloseDialog();
    } catch (error) {
      showToast(
        `Error ${!selectedCharge ? "creating" : "updating"} consultation charge`,
        "error",
      );
    }
  };

  // Delete consultation charge
  const handleDeleteClick = (charge) => {
    setSelectedCharge(charge);
    deleteModal.onOpen();
  };

  const handleConfirmDelete = async () => {
    try {
      await axios.delete(
        `${import.meta.env.VITE_API_URL}/consultations/charges/${selectedCharge.consultation_charge_id}`,
      );
      showToast("Consultation charge deleted successfully");
      await fetchConsultationCharges();
    } catch (error) {
      showToast("Error deleting consultation charge", "error");
    } finally {
      deleteModal.onClose();
      setSelectedCharge(null);
    }
  };

  // Clear filters
  const clearFilters = () => {
    setFilters({
      consultation_id: "",
      department_id: "",
      patient_type: "",
    });
  };

  // Get consultation name by ID
  const getConsultationName = (id) => {
    const consultation = consultations.find((c) => c.consultation_id === id);
    return consultation
      ? `${consultation.consultation_code} - ${consultation.consultation_name}`
      : "";
  };

  // Get department name by ID
  const getDepartmentName = (id) => {
    const department = departments.find((d) => d.dept_id === id);
    return department ? department.department : "";
  };

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  // Format date
  const formatDate = (dateString) => {
    try {
      return format(new Date(dateString), "dd/MM/yyyy");
    } catch {
      return dateString;
    }
  };

  // Render loading state
  if (loadingData || loading) {
    return (
      <Flex justify="center" align="center" minH="400px">
        <Spinner size="xl" color="blue.500" />
        <Text ml={4}>Loading data...</Text>
      </Flex>
    );
  }

  return (
    <Container maxW="container.xl" py={6}>
      {/* Header */}
      <Card mb={6} shadow="sm">
        <CardBody>
          <Flex justify="space-between" align="center" mb={4}>
            <VStack align="start" spacing={1}>
              <Heading size="lg" color="gray.700">
                Consultation Charge Master
              </Heading>
              <Text color="gray.500" fontSize="sm">
                Manage consultation charges based on department and experience
              </Text>
            </VStack>
            <Button
              leftIcon={<AddIcon />}
              colorScheme="blue"
              onClick={handleOpenCreateDialog}
              size="md"
            >
              Add Charge
            </Button>
          </Flex>

          {/* Search and Filters */}
          <Tabs variant="enclosed" colorScheme="blue">
            <TabList>
              <Tab>Search</Tab>
              <Tab>Filters</Tab>
            </TabList>
            <TabPanels>
              <TabPanel p={4}>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="gray.400" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by consultation code, name, or department..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    bg="white"
                  />
                </InputGroup>
              </TabPanel>
              <TabPanel p={4}>
                <Grid
                  templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }}
                  gap={4}
                >
                  <FormControl>
                    <FormLabel>Consultation</FormLabel>
                    <Select
                      placeholder="All Consultations"
                      value={filters.consultation_id}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          consultation_id: e.target.value,
                        }))
                      }
                    >
                      {consultations.map((consultation) => (
                        <option
                          key={consultation.consultation_id}
                          value={consultation.consultation_id}
                        >
                          {consultation.consultation_code} -{" "}
                          {consultation.consultation_name}
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl>
                    <FormLabel>Department</FormLabel>
                    <Select
                      placeholder="All Departments"
                      value={filters.department_id}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          department_id: e.target.value,
                        }))
                      }
                    >
                      {departments.map((dept) => (
                        <option key={dept.dept_id} value={dept.dept_id}>
                          {dept.department}
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl>
                    <FormLabel>Patient Type</FormLabel>
                    <Select
                      placeholder="All Types"
                      value={filters.patient_type}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          patient_type: e.target.value,
                        }))
                      }
                    >
                      <option value="OPD">OPD</option>
                      <option value="IPD">IPD</option>
                    </Select>
                  </FormControl>
                </Grid>
                <Flex justify="flex-end" mt={4}>
                  <Button
                    leftIcon={<CloseIcon />}
                    variant="outline"
                    onClick={clearFilters}
                    size="sm"
                  >
                    Clear Filters
                  </Button>
                </Flex>
              </TabPanel>
            </TabPanels>
          </Tabs>

          {/* Actions */}
          <Flex justify="space-between" mt={4}>
            <Text color="gray.600" fontSize="sm">
              Showing {filteredCharges.length} of {consultationCharges.length}{" "}
              charges
            </Text>
          </Flex>
        </CardBody>
      </Card>

      {/* Consultation Charges Table */}
      <Card shadow="sm">
        <CardBody p={0}>
          <Box overflowX="auto">
            <Table variant="simple" size="md">
              <Thead bg="blue.50">
                <Tr>
                  <Th color="gray.700" fontWeight="bold" py={4}>
                    Consultation
                  </Th>
                  <Th color="gray.700" fontWeight="bold">
                    Department
                  </Th>
                  <Th color="gray.700" fontWeight="bold">
                    Experience
                  </Th>
                  <Th color="gray.700" fontWeight="bold">
                    Patient Type
                  </Th>
                  <Th color="gray.700" fontWeight="bold" textAlign="right">
                    Rate
                  </Th>
                  <Th color="gray.700" fontWeight="bold">
                    Last Updated
                  </Th>
                  <Th color="gray.700" fontWeight="bold" textAlign="center">
                    Actions
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {filteredCharges.length === 0 ? (
                  <Tr>
                    <Td colSpan={7} py={8} textAlign="center">
                      <VStack spacing={2}>
                        <Text color="gray.500">
                          {searchTerm || Object.values(filters).some((f) => f)
                            ? "No charges found matching your criteria"
                            : "No consultation charges found"}
                        </Text>
                        {(searchTerm ||
                          Object.values(filters).some((f) => f)) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSearchTerm("");
                              clearFilters();
                            }}
                          >
                            Clear search and filters
                          </Button>
                        )}
                      </VStack>
                    </Td>
                  </Tr>
                ) : (
                  filteredCharges.map((charge) => (
                    <Tr
                      key={charge.consultation_charge_id}
                      _hover={{ bg: "gray.50" }}
                    >
                      <Td>
                        <VStack align="start" spacing={1}>
                          <Badge colorScheme="blue" fontSize="sm">
                            {charge.consultation_code}
                          </Badge>
                          <Text fontSize="sm" fontWeight="medium">
                            {charge.consultation_name}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <HStack>
                          <CiHospital1 color="green.500" />
                          <Text fontSize="sm">{charge.department_name}</Text>
                        </HStack>
                      </Td>
                      <Td>
                        <Badge colorScheme="purple" variant="subtle">
                          {charge.experience_from} - {charge.experience_to}{" "}
                          years
                        </Badge>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={
                            charge.patient_type === "OPD" ? "green" : "orange"
                          }
                          fontSize="sm"
                          px={3}
                          py={1}
                          borderRadius="full"
                        >
                          {charge.patient_type}
                        </Badge>
                      </Td>
                      <Td textAlign="right">
                        <HStack justify="flex-end">
                          <Text fontWeight="bold" color="green.600">
                            {formatCurrency(charge.rate)}
                          </Text>
                        </HStack>
                      </Td>
                      <Td>
                        <Text fontSize="sm" color="gray.600">
                          {charge.updated_at
                            ? formatDate(charge.updated_at)
                            : "-"}
                        </Text>
                      </Td>
                      <Td textAlign="center">
                        <HStack spacing={2} justify="center">
                          <Tooltip label="Edit charge" hasArrow>
                            <IconButton
                              icon={<EditIcon />}
                              colorScheme="blue"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenEditDialog(charge)}
                              aria-label="Edit charge"
                            />
                          </Tooltip>
                          <Tooltip label="Delete charge" hasArrow>
                            <IconButton
                              icon={<DeleteIcon />}
                              colorScheme="red"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteClick(charge)}
                              aria-label="Delete charge"
                            />
                          </Tooltip>
                        </HStack>
                      </Td>
                    </Tr>
                  ))
                )}
              </Tbody>
            </Table>
          </Box>
        </CardBody>
      </Card>

      {/* Add Charge Modal */}
      <Modal isOpen={addModal.isOpen} onClose={addModal.onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader borderBottomWidth="1px">
            <Heading size="md">Add New Consultation Charge</Heading>
          </ModalHeader>
          <ModalBody py={6}>
            <Stack spacing={4}>
              <Grid
                templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }}
                gap={4}
              >
                <FormControl
                  isInvalid={!!formErrors.consultation_id}
                  isRequired
                >
                  <FormLabel>Consultation</FormLabel>
                  <Select
                    name="consultation_id"
                    value={formData.consultation_id}
                    onChange={handleInputChange}
                    placeholder="Select consultation"
                  >
                    {consultations.map((consultation) => (
                      <option
                        key={consultation.consultation_id}
                        value={consultation.consultation_id}
                      >
                        {consultation.consultation_code} -{" "}
                        {consultation.consultation_name}
                      </option>
                    ))}
                  </Select>
                  <FormErrorMessage>
                    {formErrors.consultation_id}
                  </FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!formErrors.department_id} isRequired>
                  <FormLabel>Department</FormLabel>
                  <Select
                    name="department_id"
                    value={formData.department_id}
                    onChange={handleInputChange}
                    placeholder="Select department"
                  >
                    {departments.map((dept) => (
                      <option key={dept.dept_id} value={dept.dept_id}>
                        {dept.department}
                      </option>
                    ))}
                  </Select>
                  <FormErrorMessage>
                    {formErrors.department_id}
                  </FormErrorMessage>
                </FormControl>
              </Grid>

              <Grid
                templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }}
                gap={4}
              >
                <FormControl
                  isInvalid={!!formErrors.experience_from}
                  isRequired
                >
                  <FormLabel>Experience From (years)</FormLabel>
                  <NumberInput
                    min={0}
                    max={50}
                    value={formData.experience_from}
                    onChange={(value) =>
                      handleNumberChange("experience_from", value)
                    }
                  >
                    <NumberInputField />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                  <FormHelperText>Minimum years of experience</FormHelperText>
                  <FormErrorMessage>
                    {formErrors.experience_from}
                  </FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!formErrors.experience_to} isRequired>
                  <FormLabel>Experience To (years)</FormLabel>
                  <NumberInput
                    min={1}
                    max={60}
                    value={formData.experience_to}
                    onChange={(value) =>
                      handleNumberChange("experience_to", value)
                    }
                  >
                    <NumberInputField />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                  <FormHelperText>Maximum years of experience</FormHelperText>
                  <FormErrorMessage>
                    {formErrors.experience_to}
                  </FormErrorMessage>
                </FormControl>
              </Grid>

              <FormControl isInvalid={!!formErrors.patient_type} isRequired>
                <FormLabel>Patient Type</FormLabel>
                <RadioGroup
                  name="patient_type"
                  value={formData.patient_type}
                  onChange={(value) =>
                    handleNumberChange("patient_type", value)
                  }
                >
                  <HStack spacing={4}>
                    <Radio value="OPD" colorScheme="green">
                      OPD
                    </Radio>
                    <Radio value="IPD" colorScheme="orange">
                      IPD
                    </Radio>
                  </HStack>
                </RadioGroup>
                <FormErrorMessage>{formErrors.patient_type}</FormErrorMessage>
              </FormControl>

              <FormControl isInvalid={!!formErrors.rate} isRequired>
                <FormLabel>Rate (₹)</FormLabel>
                <NumberInput
                  min={0}
                  precision={2}
                  value={formData.rate}
                  onChange={(value) => handleNumberChange("rate", value)}
                >
                  <NumberInputField placeholder="Enter rate" />
                  <NumberInputStepper>
                    <NumberIncrementStepper />
                    <NumberDecrementStepper />
                  </NumberInputStepper>
                </NumberInput>
                <FormHelperText>Consultation charge amount</FormHelperText>
                <FormErrorMessage>{formErrors.rate}</FormErrorMessage>
              </FormControl>
            </Stack>
          </ModalBody>
          <ModalFooter borderTopWidth="1px">
            <Button variant="ghost" mr={3} onClick={addModal.onClose}>
              Cancel
            </Button>
            <Button colorScheme="blue" onClick={handleSubmit}>
              Create Charge
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Edit Charge Modal */}
      <Modal isOpen={editModal.isOpen} onClose={editModal.onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader borderBottomWidth="1px">
            <Heading size="md">Edit Consultation Charge</Heading>
          </ModalHeader>
          <ModalBody py={6}>
            <Stack spacing={4}>
              <Grid
                templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }}
                gap={4}
              >
                <FormControl isDisabled={true}>
                  <FormLabel>Consultation</FormLabel>
                  <Input
                    value={getConsultationName(selectedCharge?.consultation_id)}
                    isReadOnly
                    bg="gray.50"
                  />
                </FormControl>

                <FormControl isDisabled={true}>
                  <FormLabel>Department</FormLabel>
                  <Input
                    value={getDepartmentName(selectedCharge?.department_id)}
                    isReadOnly
                    bg="gray.50"
                  />
                </FormControl>
              </Grid>

              <Grid
                templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }}
                gap={4}
              >
                <FormControl
                  isInvalid={!!formErrors.experience_from}
                  isRequired
                >
                  <FormLabel>Experience From (years)</FormLabel>
                  <NumberInput
                    min={0}
                    max={50}
                    value={formData.experience_from}
                    onChange={(value) =>
                      handleNumberChange("experience_from", value)
                    }
                  >
                    <NumberInputField />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                  <FormErrorMessage>
                    {formErrors.experience_from}
                  </FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!formErrors.experience_to} isRequired>
                  <FormLabel>Experience To (years)</FormLabel>
                  <NumberInput
                    min={1}
                    max={60}
                    value={formData.experience_to}
                    onChange={(value) =>
                      handleNumberChange("experience_to", value)
                    }
                  >
                    <NumberInputField />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                  <FormErrorMessage>
                    {formErrors.experience_to}
                  </FormErrorMessage>
                </FormControl>
              </Grid>

              <FormControl isInvalid={!!formErrors.patient_type} isRequired>
                <FormLabel>Patient Type</FormLabel>
                <RadioGroup
                  name="patient_type"
                  value={formData.patient_type}
                  onChange={(value) =>
                    handleNumberChange("patient_type", value)
                  }
                >
                  <HStack spacing={4}>
                    <Radio value="OPD" colorScheme="green">
                      OPD
                    </Radio>
                    <Radio value="IPD" colorScheme="orange">
                      IPD
                    </Radio>
                  </HStack>
                </RadioGroup>
                <FormErrorMessage>{formErrors.patient_type}</FormErrorMessage>
              </FormControl>

              <FormControl isInvalid={!!formErrors.rate} isRequired>
                <FormLabel>Rate (₹)</FormLabel>
                <NumberInput
                  min={0}
                  precision={2}
                  value={formData.rate}
                  onChange={(value) => handleNumberChange("rate", value)}
                >
                  <NumberInputField />
                  <NumberInputStepper>
                    <NumberIncrementStepper />
                    <NumberDecrementStepper />
                  </NumberInputStepper>
                </NumberInput>
                <FormErrorMessage>{formErrors.rate}</FormErrorMessage>
              </FormControl>
            </Stack>
          </ModalBody>
          <ModalFooter borderTopWidth="1px">
            <Button variant="ghost" mr={3} onClick={editModal.onClose}>
              Cancel
            </Button>
            <Button colorScheme="blue" onClick={handleSubmit}>
              Update Charge
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModal.isOpen}
        onClose={deleteModal.onClose}
        size="md"
      >
        <ModalOverlay />
        <ModalContent>
          <ModalHeader borderBottomWidth="1px">
            <Heading size="md" color="red.600">
              Delete Consultation Charge
            </Heading>
          </ModalHeader>
          <ModalBody py={6}>
            <VStack spacing={4} align="start">
              <Alert status="error" borderRadius="md">
                <AlertIcon />
                <AlertDescription>
                  This action cannot be undone. All related data will be
                  removed.
                </AlertDescription>
              </Alert>
              {selectedCharge && (
                <Stack spacing={3}>
                  <Text>Are you sure you want to delete the charge for:</Text>
                  <Card variant="outline">
                    <CardBody>
                      <VStack align="start" spacing={2}>
                        <HStack>
                          <Badge colorScheme="blue">
                            {selectedCharge.consultation_code}
                          </Badge>
                          <Text fontWeight="medium">
                            {selectedCharge.consultation_name}
                          </Text>
                        </HStack>
                        <HStack>
                          <CiHospital1 color="green.500" />
                          <Text>{selectedCharge.department_name}</Text>
                        </HStack>
                        <HStack>
                          <Badge colorScheme="purple">
                            Exp: {selectedCharge.experience_from}-
                            {selectedCharge.experience_to} yrs
                          </Badge>
                          <Badge
                            colorScheme={
                              selectedCharge.patient_type === "OPD"
                                ? "green"
                                : "orange"
                            }
                          >
                            {selectedCharge.patient_type}
                          </Badge>
                        </HStack>
                        <HStack>
                          <Text fontWeight="bold">
                            {formatCurrency(selectedCharge.rate)}
                          </Text>
                        </HStack>
                      </VStack>
                    </CardBody>
                  </Card>
                </Stack>
              )}
            </VStack>
          </ModalBody>
          <ModalFooter borderTopWidth="1px">
            <Button variant="ghost" mr={3} onClick={deleteModal.onClose}>
              Cancel
            </Button>
            <Button colorScheme="red" onClick={handleConfirmDelete}>
              Delete Charge
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default ConsultationChargeMaster;
