import React, { useState } from "react";
import {
  Box,
  Container,
  Heading,
  VStack,
  HStack,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Button,
  Grid,
  GridItem,
  useToast,
  Alert,
  AlertIcon,
  Checkbox,
  Divider,
  Text,
  RadioGroup,
  Radio,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Card,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  CardHeader,
  CardBody,
  ModalFooter,
  Badge,
  IconButton,
  SimpleGrid,
  Tooltip,
  Tag,
  TagLabel,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { useAuth } from "../../context/AuthContext";
import { useEffect } from "react";
import { bloodManagementMasterAPI } from "../../utils/api";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { AddIcon, DeleteIcon } from "@chakra-ui/icons";
import axios from "axios";

const DonorScreening = () => {
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    donor_id: "",
    screening_date: new Date().toISOString().split("T")[0],

    weight_kg: "",
    hemoglobin_level: "",

    blood_pressure_systolic: "",
    blood_pressure_diastolic: "",
    pulse_rate: "",
    temperature: "",

    donation_type: "",
    is_fasting: false,

    recent_medications: "",
    medical_history: "",
    recent_infections: "",

    alcohol_last_24hrs: false,
    tattoo_recent: false,
    surgery_recent: false,
    travel_history_risk: false,

    female_pregnant_or_lactating: false,
    physical_examination_notes: "",

    eligibility_status: "",
    defer_reason: "",

    screened_by: user?.id,
  });

  const [loading, setLoading] = useState(false);
  const [donors, setDonors] = useState([]);
  const [testsWithParams, setTestsWithParams] = useState([]);
  const {
    isOpen: isTestsModalOpen,
    onOpen: onTestsModalOpen,
    onClose: onTestsModalClose,
  } = useDisclosure();
  const [selectedTestId, setSelectedTestId] = useState("");
  const [testResults, setTestResults] = useState({});
  const [addedTests, setAddedTests] = useState([]);

  // Computed values
  const selectedTest = testsWithParams.find(
    (test) => test.test_id === parseInt(selectedTestId),
  );
  const isTestComplete =
    selectedTest &&
    selectedTest.parameters.every(
      (param) =>
        testResults[param.name]?.value && testResults[param.name].value !== "",
    );

  // Helper functions
  const isValueInRange = (value, min, max) => {
    return value >= min && value <= max;
  };

  const handleParameterChange = (paramName, value) => {
    setTestResults((prev) => {
      const param = selectedTest.parameters.find((p) => p.name === paramName);
      const status = isValueInRange(
        parseFloat(value),
        parseFloat(param.ranges?.adultMale?.min),
        parseFloat(param.ranges?.adultMale?.max),
      )
        ? "Normal"
        : "Abnormal";

      return {
        ...prev,
        [paramName]: {
          value,
          unit: param.unit,
          min_range: param.ranges?.adultMale?.min,
          max_range: param.ranges?.adultMale?.max,
          status,
        },
      };
    });
  };

  const handleAddTest = () => {
    if (!selectedTest || !isTestComplete) return;

    const testData = {
      test_id: selectedTest.test_id,
      test_name: selectedTest.test_name,
      results: selectedTest.parameters.map((param) => ({
        parameter: param.name,
        value: testResults[param.name].value,
        unit: param.unit,
        min_range: param.ranges?.adultMale?.min,
        max_range: param.ranges?.adultMale?.max,
        status: testResults[param.name].status,
      })),
    };

    setAddedTests((prev) => [...prev, testData]);

    // Show success alert
    toast({
      title: "Test Added",
      description: `${selectedTest.test_name} has been added successfully`,
      status: "success",
      duration: 3000,
      isClosable: true,
    });

    // Reset current test
    setSelectedTestId("");
    setTestResults({});
  };

  const handleRemoveTest = (index) => {
    setAddedTests((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveAllTests = () => {
    // Add all tests to formData
    setFormData((prev) => ({
      ...prev,
      tests: JSON.stringify(addedTests),
    }));

    toast({
      title: "Tests Saved",
      description: `${addedTests.length} test(s) have been saved to the form`,
      status: "success",
      duration: 3000,
      isClosable: true,
    });

    handleCloseTestsModal();
  };

  const handleCloseTestsModal = () => {
    setSelectedTestId("");
    setTestResults({});
    setAddedTests([]);
    onTestsModalClose();
  };

  const getDonors = async () => {
    setLoading(true);
    try {
      const response = await bloodManagementMasterAPI.getAllDonors(
        user?.hospital_id,
      );
      // console.log(response.data.donors);

      const formattedDonorsData = response.data.donors.map((donor) => ({
        donor_id: donor.donor_id,
        full_name: donor.full_name,
      }));

      setDonors(formattedDonorsData);
    } catch (error) {
      console.error(error.response.data);
    } finally {
      setLoading(false);
    }
  };

  const getAllTestsAndParameters = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/lab-test-master/?hospital_id=${user?.hospital_id}`,
      );
      // console.log(response.data);
      setTestsWithParams(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getDonors();
  }, []);

  const toast = useToast();

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleNumberChange = (name, value) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // Validate required fields
    if (
      !formData.donor_id ||
      !formData.screening_date ||
      !formData.eligibility_status
    ) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Handle form submission here
    // console.log("Screening form submitted:", formData);

    try {
      const response =
        await bloodManagementMasterAPI.addScreeningResults(formData);
      // console.log(response.data);

      toast({
        title: "Screening Completed",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      resetForm();
    } catch (error) {
      console.error(error.response.data.message);
      toast({
        title: "Screening Failed",
        description: `${error.response.data.message}`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const isEligible = formData.eligibility_status === "eligible";

  const resetForm = () => {
    setFormData({
      donor_id: "",
      screening_date: new Date().toISOString().split("T")[0],
      weight_kg: "",
      hemoglobin_level: "",
      blood_pressure_systolic: "",
      blood_pressure_diastolic: "",
      pulse_rate: "",
      temperature: "",
      donation_type: "",
      is_fasting: false,
      recent_medications: "",
      medical_history: "",
      recent_infections: "",
      alcohol_last_24hrs: false,
      tattoo_recent: false,
      surgery_recent: false,
      travel_history_risk: false,
      female_pregnant_or_lactating: false,
      physical_examination_notes: "",
      eligibility_status: "",
      defer_reason: "",
      screened_by: user?.employeeId,
    });
  };

  if (loading) return <OverlaySpinner />;

  const handleTestsModalOpen = () => {
    getAllTestsAndParameters();
    onTestsModalOpen();
  };

  return (
    <Container maxW="auto" p={0}>
      <Box bg="white" maxW="100%" p={2}>
        <Heading as="h2" size="lg" mb={6}>
          Donor Screening Form
        </Heading>

        <form onSubmit={handleSubmit}>
          <VStack spacing={8} align="stretch" mt={10}>
            {/* Basic Information Section */}
            {/* <Card
              bg="white"
              shadow="md"
              border="1px solid"
              borderRadius={"md"}
              borderColor="gray.200"
              p={6}
            > */}
            <Box>
              <Heading as="h2" size="md" mb={4} color="gray.700">
                Basic Information
              </Heading>
              <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                <FormControl isRequired>
                  <FormLabel color="gray.700">Donor ID</FormLabel>
                  <Select
                    name="donor_id"
                    value={formData.donor_id}
                    onChange={handleInputChange}
                    placeholder="Select donor"
                  >
                    {donors.map((donor) => (
                      <option key={donor.donor_id} value={donor.donor_id}>
                        {donor.full_name}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel>Screening Date</FormLabel>
                  <Input
                    name="screening_date"
                    type="date"
                    value={formData.screening_date}
                    onChange={handleInputChange}
                    border="2px solid"
                    borderColor="gray.200"
                    _focus={{
                      borderColor: "medical.500",
                      boxShadow: "0 0 0 1px var(--chakra-colors-medical-500)",
                    }}
                  />
                </FormControl>
              </Grid>
            </Box>

            <Divider />

            {/* Physical Measurements Section */}
            <Box>
              <Heading as="h2" size="md" mb={4} color="gray.700">
                Physical Measurements
              </Heading>
              <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                <FormControl>
                  <FormLabel>Weight (kg)</FormLabel>
                  <NumberInput
                    min={30}
                    max={200}
                    value={formData.weight_kg}
                    onChange={(value) => handleNumberChange("weight_kg", value)}
                  >
                    <NumberInputField />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                </FormControl>

                <FormControl>
                  <FormLabel>Hemoglobin Level (g/dL)</FormLabel>
                  <NumberInput
                    min={10}
                    max={20}
                    step={0.1}
                    value={formData.hemoglobin_level}
                    onChange={(value) =>
                      handleNumberChange("hemoglobin_level", value)
                    }
                  >
                    <NumberInputField />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                </FormControl>
              </Grid>
            </Box>

            <Divider />

            {/* Vital Signs Section */}
            <Box>
              <Heading as="h2" size="md" mb={4} color="gray.700">
                Vital Signs
              </Heading>
              <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                <FormControl isRequired>
                  <FormLabel>Blood Pressure</FormLabel>
                  <HStack>
                    <NumberInput
                      min={80}
                      max={200}
                      value={formData.blood_pressure_systolic}
                      onChange={(value) =>
                        handleNumberChange("blood_pressure_systolic", value)
                      }
                    >
                      <NumberInputField placeholder="Systolic" />
                    </NumberInput>
                    <Text>/</Text>
                    <NumberInput
                      min={40}
                      max={120}
                      value={formData.blood_pressure_diastolic}
                      onChange={(value) =>
                        handleNumberChange("blood_pressure_diastolic", value)
                      }
                    >
                      <NumberInputField placeholder="Diastolic" />
                    </NumberInput>
                  </HStack>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel>Pulse Rate (bpm)</FormLabel>
                  <NumberInput
                    min={40}
                    max={120}
                    value={formData.pulse_rate}
                    onChange={(value) =>
                      handleNumberChange("pulse_rate", value)
                    }
                  >
                    <NumberInputField />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel>Temperature (°C)</FormLabel>
                  <NumberInput
                    min={35}
                    max={40}
                    step={0.1}
                    value={formData.temperature}
                    onChange={(value) =>
                      handleNumberChange("temperature", value)
                    }
                  >
                    <NumberInputField />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                </FormControl>
              </Grid>
            </Box>

            <Divider />

            {/* Donation Information Section */}
            <Box>
              <Heading as="h2" size="md" mb={4} color="gray.700">
                Donation Information
              </Heading>
              <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                <FormControl>
                  <FormLabel>Donation Type</FormLabel>
                  <Select
                    name="donation_type"
                    value={formData.donation_type}
                    onChange={handleInputChange}
                    placeholder="Select donation type"
                  >
                    <option value="whole_blood">Whole Blood</option>
                    <option value="platelets">Platelets</option>
                    <option value="plasma">Plasma</option>
                    <option value="double_red_cells">Double Red Cells</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Fasting Status</FormLabel>
                  <Checkbox
                    name="is_fasting"
                    isChecked={formData.is_fasting}
                    onChange={handleInputChange}
                    colorScheme="red"
                  >
                    Currently Fasting
                  </Checkbox>
                </FormControl>
              </Grid>
            </Box>

            <Divider />

            {/* Medical History Section */}
            <Box>
              <Heading as="h2" size="md" mb={4} color="gray.700">
                Medical History
              </Heading>
              <Grid templateColumns="1fr" gap={4}>
                <FormControl>
                  <FormLabel>Recent Medications</FormLabel>
                  <Textarea
                    name="recent_medications"
                    value={formData.recent_medications}
                    onChange={handleInputChange}
                    placeholder="List any recent medications..."
                    rows={3}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Medical History</FormLabel>
                  <Textarea
                    name="medical_history"
                    value={formData.medical_history}
                    onChange={handleInputChange}
                    placeholder="Any significant medical history..."
                    rows={3}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Recent Infections</FormLabel>
                  <Textarea
                    name="recent_infections"
                    value={formData.recent_infections}
                    onChange={handleInputChange}
                    placeholder="Any recent infections or illnesses..."
                    rows={3}
                  />
                </FormControl>
              </Grid>
            </Box>

            <Divider />

            {/* Risk Assessment Section */}
            <Box>
              <Heading as="h2" size="md" mb={4} color="gray.700">
                Risk Assessment
              </Heading>
              <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                <FormControl>
                  <Checkbox
                    name="alcohol_last_24hrs"
                    isChecked={formData.alcohol_last_24hrs}
                    onChange={handleInputChange}
                    colorScheme="red"
                  >
                    Alcohol consumption in last 24 hours
                  </Checkbox>
                </FormControl>

                <FormControl>
                  <Checkbox
                    name="tattoo_recent"
                    isChecked={formData.tattoo_recent}
                    onChange={handleInputChange}
                    colorScheme="red"
                  >
                    Recent tattoo/piercing (last 6 months)
                  </Checkbox>
                </FormControl>

                <FormControl>
                  <Checkbox
                    name="surgery_recent"
                    isChecked={formData.surgery_recent}
                    onChange={handleInputChange}
                    colorScheme="red"
                  >
                    Recent surgery (last 6 months)
                  </Checkbox>
                </FormControl>

                <FormControl>
                  <Checkbox
                    name="travel_history_risk"
                    isChecked={formData.travel_history_risk}
                    onChange={handleInputChange}
                    colorScheme="red"
                  >
                    Recent travel to risk areas
                  </Checkbox>
                </FormControl>

                <FormControl>
                  <Checkbox
                    name="female_pregnant_or_lactating"
                    isChecked={formData.female_pregnant_or_lactating}
                    onChange={handleInputChange}
                    colorScheme="red"
                  >
                    Pregnant or lactating (if applicable)
                  </Checkbox>
                </FormControl>
              </Grid>
            </Box>

            <Divider />

            {/* Physical Examination Section */}
            <Box>
              <Heading as="h2" size="md" mb={4} color="gray.700">
                Physical Examination
              </Heading>
              <FormControl>
                <FormLabel>Physical Examination Notes</FormLabel>
                <Textarea
                  name="physical_examination_notes"
                  value={formData.physical_examination_notes}
                  onChange={handleInputChange}
                  placeholder="Notes from physical examination..."
                  rows={4}
                />
              </FormControl>
            </Box>

            <Divider />

            {/* Eligibility Assessment Section */}
            <Box>
              <HStack justify="space-between">
                <Heading as="h2" size="md" mb={4} color="gray.700">
                  Eligibility Assessment
                </Heading>
                <VStack align="end" spacing={2}>
                  <Button
                    leftIcon={<AddIcon />}
                    colorScheme="blue"
                    variant="outline"
                    onClick={handleTestsModalOpen}
                    size="sm"
                  >
                    Add Test Results
                  </Button>

                  {JSON.parse(formData.tests || "[]").length > 0 && (
                    <Wrap justify="flex-end">
                      {JSON.parse(formData.tests || "[]").map((test) => (
                        <WrapItem key={test.test_id}>
                          <Tag colorScheme="green">
                            <TagLabel>{test.test_name}</TagLabel>
                          </Tag>
                        </WrapItem>
                      ))}
                    </Wrap>
                  )}
                </VStack>
              </HStack>

              <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                <FormControl isRequired>
                  <FormLabel>Eligibility Status</FormLabel>
                  <RadioGroup
                    value={formData.eligibility_status}
                    onChange={(value) =>
                      setFormData((prev) => ({
                        ...prev,
                        eligibility_status: value,
                      }))
                    }
                  >
                    <VStack align="start" spacing={2}>
                      <Radio value="eligible" colorScheme="green">
                        Eligible
                      </Radio>
                      <Radio value="temporary_deferral" colorScheme="yellow">
                        Temporary Deferral
                      </Radio>
                      <Radio value="permanent_deferral" colorScheme="red">
                        Permanent Deferral
                      </Radio>
                    </VStack>
                  </RadioGroup>
                </FormControl>

                {!isEligible && (
                  <FormControl>
                    <FormLabel>Deferral Reason</FormLabel>
                    <Textarea
                      name="defer_reason"
                      value={formData.defer_reason}
                      onChange={handleInputChange}
                      placeholder="Reason for deferral..."
                      rows={3}
                    />
                  </FormControl>
                )}
              </Grid>
            </Box>

            {/* Submit Buttons */}
            <HStack justify="end" pt={6} spacing={4}>
              <Tooltip
                isDisabled={formData.tests}
                hasArrow
                label="Add Test Results to Approve"
                bg="red.600"
              >
                <Button
                  isDisabled={!formData.tests}
                  type="submit"
                  colorScheme={isEligible ? "green" : "blue"}
                  size="md"
                  px={8}
                >
                  {isEligible ? "Approve Donor" : "Save Screening"}
                </Button>
              </Tooltip>
              <Button
                type="button"
                variant="outline"
                size="md"
                px={8}
                onClick={resetForm}
              >
                Clear Form
              </Button>
            </HStack>
          </VStack>
        </form>

        {/* Tests Modal */}
        <Modal isOpen={isTestsModalOpen} onClose={onTestsModalClose} size="4xl">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              <VStack align="start" spacing={1}>
                <Text>Add Laboratory Tests</Text>
                <Text fontSize="sm" color="gray.600" fontWeight="normal">
                  Select tests and enter results
                </Text>
              </VStack>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <VStack spacing={6} align="stretch">
                {/* Test Selection */}
                <Card>
                  <CardHeader pb={3}>
                    <Heading size="md" color="blue.600">
                      Select Test
                    </Heading>
                  </CardHeader>
                  <CardBody pt={0}>
                    <FormControl>
                      <FormLabel fontWeight="bold">Choose Test</FormLabel>
                      <Select
                        placeholder="Select a test"
                        value={selectedTestId}
                        onChange={(e) => setSelectedTestId(e.target.value)}
                      >
                        {testsWithParams.map((test) => (
                          <option key={test.test_id} value={test.test_id}>
                            {test.test_name}
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                  </CardBody>
                </Card>

                {/* Parameters Input */}
                {selectedTest && (
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="md" color="green.600">
                        Enter Results for: {selectedTest.test_name}
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <VStack spacing={4} align="stretch">
                        {selectedTest.parameters.map((param, index) => (
                          <Box
                            key={index}
                            p={4}
                            border="1px"
                            borderColor="gray.200"
                            borderRadius="md"
                          >
                            <Grid
                              templateColumns={{
                                base: "1fr",
                                md: "1fr 1fr 1fr",
                              }}
                              gap={4}
                              alignItems="end"
                            >
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  {param.name}
                                </FormLabel>
                                <Text fontSize="sm" color="gray.600">
                                  Range: {param.ranges?.adultMale?.min} -{" "}
                                  {param.ranges?.adultMale?.max} {param.unit}
                                </Text>
                              </FormControl>

                              <FormControl>
                                <FormLabel>Result Value</FormLabel>
                                <Input
                                  type="number"
                                  step="0.01"
                                  placeholder={`Enter ${param.unit}`}
                                  value={testResults[param.name]?.value || ""}
                                  onChange={(e) =>
                                    handleParameterChange(
                                      param.name,
                                      e.target.value,
                                    )
                                  }
                                />
                              </FormControl>

                              <FormControl>
                                <FormLabel>Status</FormLabel>
                                <Box>
                                  {testResults[param.name]?.value && (
                                    <Badge
                                      colorScheme={
                                        isValueInRange(
                                          parseFloat(
                                            testResults[param.name].value,
                                          ),
                                          parseFloat(
                                            param.ranges?.adultMale?.min,
                                          ),
                                          parseFloat(
                                            param.ranges?.adultMale?.max,
                                          ),
                                        )
                                          ? "green"
                                          : "red"
                                      }
                                      fontSize="md"
                                      px={3}
                                      py={1}
                                    >
                                      {isValueInRange(
                                        parseFloat(
                                          testResults[param.name].value,
                                        ),
                                        parseFloat(param.ranges?.adultMale.min),
                                        parseFloat(param.ranges?.adultMale.max),
                                      )
                                        ? "Normal"
                                        : "Abnormal"}
                                    </Badge>
                                  )}
                                </Box>
                              </FormControl>
                            </Grid>
                          </Box>
                        ))}
                      </VStack>
                    </CardBody>
                  </Card>
                )}

                {/* Added Tests Preview */}
                {addedTests.length > 0 && (
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="md" color="purple.600">
                        Added Tests ({addedTests.length})
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <VStack spacing={3} align="stretch">
                        {addedTests.map((test, index) => (
                          <Box
                            key={index}
                            p={3}
                            border="1px"
                            borderColor="purple.200"
                            borderRadius="md"
                            bg="purple.50"
                          >
                            <HStack justify="space-between">
                              <VStack align="start" spacing={1}>
                                <Text fontWeight="bold" color="purple.700">
                                  {test.test_name}
                                </Text>
                                <Text fontSize="sm" color="purple.600">
                                  Parameters: {test.results.length}
                                </Text>
                              </VStack>
                              <IconButton
                                icon={<DeleteIcon />}
                                size="sm"
                                colorScheme="red"
                                variant="ghost"
                                onClick={() => handleRemoveTest(index)}
                                aria-label="Remove test"
                              />
                            </HStack>

                            {/* Test Results Summary */}
                            <SimpleGrid
                              columns={{ base: 1, md: 2 }}
                              spacing={2}
                              mt={2}
                            >
                              {test.results.map((result, resultIndex) => (
                                <Box key={resultIndex} fontSize="sm">
                                  <Text>
                                    <strong>{result.parameter}:</strong>{" "}
                                    {result.value} {result.unit}
                                    <Badge
                                      ml={2}
                                      colorScheme={
                                        result.status === "Normal"
                                          ? "green"
                                          : "red"
                                      }
                                      size="sm"
                                    >
                                      {result.status}
                                    </Badge>
                                  </Text>
                                </Box>
                              ))}
                            </SimpleGrid>
                          </Box>
                        ))}
                      </VStack>
                    </CardBody>
                  </Card>
                )}
              </VStack>
            </ModalBody>
            <ModalFooter>
              <HStack spacing={3}>
                {selectedTest && (
                  <Button
                    colorScheme="blue"
                    onClick={handleAddTest}
                    isDisabled={!isTestComplete}
                    leftIcon={<AddIcon />}
                  >
                    Add Test to Form
                  </Button>
                )}
                <Button
                  colorScheme="green"
                  onClick={handleSaveAllTests}
                  isDisabled={addedTests.length === 0}
                >
                  Save All Tests ({addedTests.length})
                </Button>
                <Button variant="outline" onClick={handleCloseTestsModal}>
                  Cancel
                </Button>
              </HStack>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Box>
    </Container>
  );
};

export default DonorScreening;
