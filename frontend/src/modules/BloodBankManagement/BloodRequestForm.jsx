import { SimpleGrid } from "@chakra-ui/react";
import { Text } from "@chakra-ui/react";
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
  Card,
  CardHeader,
  CardBody,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  RadioGroup,
  Radio,
  Badge,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import axios from "axios";
import { bloodManagementMasterAPI, employeeAPI } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";

const BloodRequestForm = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || null;
  const [formData, setFormData] = useState({
    hospital_id: hospital_id,
    patient_id: "",
    doctor_id: "",
    requested_by_staff_id: user?.id || "",
    blood_group_required: "",
    component_type: "",
    units_required: 1,
    priority: "Routine",
    clinical_reason: "",
    status: "Pending",
    remarks: "",
  });

  const [loading, setLoading] = useState(false);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);

  const toast = useToast();

  const getAdmittedpatients = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/admissions/active-admissions/details`,{
          params: {hospital_id}
        }
      );
      const patientAdmissions = response.data.activeAdmissionsDetails.map(
        (a) => ({
          patient_id: a.patient_id,
          patient_name: a.patient_name,
          age: a.age,
          blood_group: a.blood_group,
          gender: a.gender,
        })
      );
      setPatients(patientAdmissions);
      //   console.log(response.data.activeAdmissionsDetails);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getDoctors = async () => {
    setLoading(true);
    try {
      const response = await employeeAPI.getDoctorsFromEmployees(hospital_id);
      const formattedDoctors = response.data.doctors.map((d) => ({
        employee_id: d.employee_id,
        name: d.first_name + " " + d.last_name,
        specialization: d.specialization,
      }));
      setDoctors(formattedDoctors);
      //   console.log(formattedDoctors);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getAdmittedpatients();
    getDoctors();
  }, []);

  const selectedPatient = patients.find(
    (p) => p.patient_id === parseInt(formData.patient_id)
  );
  const selectedDoctor = doctors.find(
    (d) => d.employee_id === parseInt(formData.doctor_id)
  );

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleNumberChange = (name, value) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    setLoading(true);
    e.preventDefault();

    // Validation
    if (
      !formData.patient_id ||
      !formData.doctor_id ||
      !formData.requested_by_staff_id ||
      !formData.blood_group_required ||
      !formData.component_type ||
      !formData.units_required
    ) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      setLoading(false);
      return;
    }

    if (formData.units_required < 1) {
      toast({
        title: "Invalid units",
        description: "Units required must be at least 1",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      setLoading(false);
      return;
    }

    try {
      // API call to submit blood request
    //   console.log("Blood Request Data:", formData);

      const response = await bloodManagementMasterAPI.raiseBloodRequest(
        formData
      );
    //   console.log(response.data);

      toast({
        title: "Request Submitted",
        description: response.data.message
          ? response.data.message
          : "Blood request has been successfully submitted",
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      // Reset form
      resetForm();
    } catch (error) {
      console.error("Error submitting form:", error);
      toast({
        title: "Submission failed",
        description: error.response.data.error
          ? error.response.data.error
          : "Failed to submit blood request",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case "Emergency":
        return "red";
      case "Urgent":
        return "orange";
      case "Routine":
        return "green";
      default:
        return "gray";
    }
  };

  const resetForm = () => {
    setFormData({
      hospital_id: hospital_id,
      patient_id: "",
      doctor_id: "",
      requested_by_staff_id: "",
      blood_group_required: "",
      component_type: "",
      units_required: 1,
      priority: "Routine",
      clinical_reason: "",
      status: "Pending",
      remarks: "",
    });
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Container maxW="full" py={8}>
      <Card>
        <CardHeader>
          <VStack spacing={2} align="start">
            <Heading as="h1" size="xl">
              Blood Request Form
            </Heading>
          </VStack>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSubmit}>
            <VStack spacing={6} align="stretch">
              {/* Patient Information */}
              <Card variant="outline">
                <CardHeader pb={3}>
                  <Heading size="md" color="blue.600">
                    Basic Information
                  </Heading>
                </CardHeader>
                <CardBody pt={0}>
                  <Grid
                    templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                    gap={4}
                  >
                    {/* patient selection */}
                    <FormControl isRequired>
                      <FormLabel>Select Patient</FormLabel>
                      <Select
                        name="patient_id"
                        value={formData.patient_id}
                        onChange={handleInputChange}
                        placeholder="Select patient"
                      >
                        {patients.map((patient) => (
                          <option
                            key={patient.patient_id}
                            value={patient.patient_id}
                          >
                            {patient.patient_name} (ID: {patient.patient_id},{" "}
                            {patient.blood_group})
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    {/* doctor selection */}
                    <FormControl isRequired>
                      <FormLabel>Attending Doctor</FormLabel>
                      <Select
                        name="doctor_id"
                        value={formData.doctor_id}
                        onChange={handleInputChange}
                        placeholder="Select doctor"
                      >
                        {doctors.map((doctor) => (
                          <option
                            key={doctor.employee_id}
                            value={doctor.employee_id}
                          >
                            {doctor.name} ({doctor.specialization})
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  {/* selected patient info */}
                  {selectedPatient && (
                    <FormControl>
                      <FormLabel>Patient Details</FormLabel>
                      <Box p={3} bg="blue.50" borderRadius="md">
                        <SimpleGrid columns={2} spacing={2}>
                          <Text fontSize="sm">
                            <strong>Name:</strong>{" "}
                            {selectedPatient.patient_name}
                          </Text>
                          <Text fontSize="sm">
                            <strong>Age:</strong>{" "}
                            {selectedPatient.age
                              ? `${selectedPatient.age} years`
                              : "N/A"}
                          </Text>
                          <Text fontSize="sm">
                            <strong>Gender:</strong> {selectedPatient.gender}
                          </Text>
                          <Text fontSize="sm">
                            <strong>Blood Group:</strong>{" "}
                            {selectedPatient.blood_group}
                          </Text>
                        </SimpleGrid>
                      </Box>
                    </FormControl>
                  )}
                </CardBody>
              </Card>

              {/* Blood Requirement Details */}
              <Card variant="outline">
                <CardHeader pb={3}>
                  <Heading size="md" color="blue.600">
                    Blood Requirement Details
                  </Heading>
                </CardHeader>
                <CardBody pt={0}>
                  <Grid
                    templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                    gap={4}
                  >
                    <FormControl isRequired>
                      <FormLabel>Blood Group Required</FormLabel>
                      <Select
                        name="blood_group_required"
                        value={formData.blood_group_required}
                        onChange={handleInputChange}
                        placeholder="Select blood group"
                      >
                        <option value="A+">A+</option>
                        <option value="A-">A-</option>
                        <option value="B+">B+</option>
                        <option value="B-">B-</option>
                        <option value="AB+">AB+</option>
                        <option value="AB-">AB-</option>
                        <option value="O+">O+</option>
                        <option value="O-">O-</option>
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel>Component Type</FormLabel>
                      <Select
                        name="component_type"
                        value={formData.component_type}
                        onChange={handleInputChange}
                        placeholder="Select component type"
                      >
                        <option value="PRBC">
                          Packed Red Blood Cells (PRBC)
                        </option>
                        <option value="PLASMA">
                          Fresh Frozen Plasma (FFP)
                        </option>
                        <option value="PLATELETS">Platelet Concentrate</option>
                        <option value="CRYO">Cryoprecipitate</option>
                        <option value="WHOLE">Whole Blood</option>
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel>Units Required</FormLabel>
                      <NumberInput
                        min={1}
                        max={20}
                        value={formData.units_required}
                        onChange={(value) =>
                          handleNumberChange("units_required", value)
                        }
                      >
                        <NumberInputField />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                    </FormControl>

                    <FormControl>
                      <FormLabel>Priority</FormLabel>
                      <RadioGroup
                        name="priority"
                        value={formData.priority}
                        onChange={(value) =>
                          setFormData((prev) => ({ ...prev, priority: value }))
                        }
                      >
                        <HStack spacing={4}>
                          <Radio value="Routine" colorScheme="green">
                            Routine
                          </Radio>
                          <Radio value="Urgent" colorScheme="orange">
                            Urgent
                          </Radio>
                          <Radio value="Emergency" colorScheme="red">
                            Emergency
                          </Radio>
                        </HStack>
                      </RadioGroup>
                    </FormControl>
                  </Grid>
                </CardBody>
              </Card>

              {/* Clinical Information */}
              <Card variant="outline">
                <CardHeader pb={3}>
                  <Heading size="md" color="blue.600">
                    Clinical Information
                  </Heading>
                </CardHeader>
                <CardBody pt={0}>
                  <FormControl>
                    <FormLabel>Clinical Reason / Diagnosis</FormLabel>
                    <Textarea
                      name="clinical_reason"
                      value={formData.clinical_reason}
                      onChange={handleInputChange}
                      placeholder="Enter clinical reason for blood request (e.g., surgery, trauma, anemia treatment)..."
                      rows={3}
                    />
                  </FormControl>

                  <FormControl mt={4}>
                    <FormLabel>Remarks</FormLabel>
                    <Textarea
                      name="remarks"
                      value={formData.remarks}
                      onChange={handleInputChange}
                      placeholder="Any additional remarks or special instructions..."
                      rows={2}
                    />
                  </FormControl>
                </CardBody>
              </Card>

              {/* Request Summary */}
              {(formData.patient_id ||
                formData.blood_group_required ||
                formData.component_type) && (
                <Card variant="outline">
                  <CardHeader pb={3}>
                    <Heading size="md" color="green.600">
                      Request Summary
                    </Heading>
                  </CardHeader>
                  <CardBody pt={0}>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      <Box p={3} bg="green.50" borderRadius="md">
                        <Text fontWeight="bold" mb={2}>
                          Patient Details
                        </Text>
                        {selectedPatient ? (
                          <SimpleGrid columns={2} spacing={1}>
                            <Text fontSize="sm">
                              <strong>Name:</strong>{" "}
                              {selectedPatient.patient_name}
                            </Text>
                            <Text fontSize="sm">
                              <strong>Current BG:</strong>{" "}
                              {selectedPatient.blood_group}
                            </Text>
                          </SimpleGrid>
                        ) : (
                          <Text fontSize="sm" color="gray.600">
                            No patient selected
                          </Text>
                        )}
                      </Box>

                      <Box p={3} bg="blue.50" borderRadius="md">
                        <Text fontWeight="bold" mb={2}>
                          Blood Requirement
                        </Text>
                        <SimpleGrid columns={2} spacing={1}>
                          {formData.blood_group_required && (
                            <Text fontSize="sm">
                              <strong>Required BG:</strong>{" "}
                              {formData.blood_group_required}
                            </Text>
                          )}
                          {formData.component_type && (
                            <Text fontSize="sm">
                              <strong>Component:</strong>{" "}
                              {formData.component_type}
                            </Text>
                          )}
                          <Text fontSize="sm">
                            <strong>Units:</strong> {formData.units_required}
                          </Text>
                          <Text fontSize="sm">
                            <strong>Priority:</strong>{" "}
                            <Badge
                              colorScheme={getPriorityColor(formData.priority)}
                            >
                              {formData.priority}
                            </Badge>
                          </Text>
                        </SimpleGrid>
                      </Box>
                    </SimpleGrid>
                  </CardBody>
                </Card>
              )}

              {/* Submit Buttons */}
              <HStack justify="end" spacing={4} pt={4}>
                <Button type="submit" colorScheme="red" size="md" px={8}>
                  Submit Blood Request
                </Button>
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
        </CardBody>
      </Card>
    </Container>
  );
};

export default BloodRequestForm;
