import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Text,
  VStack,
  HStack,
  Button,
  Input,
  Textarea,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  IconButton,
  Card,
  CardHeader,
  CardBody,
  Badge,
  Alert,
  AlertIcon,
  useToast,
  FormControl,
  FormLabel,
  SimpleGrid,
  Divider,
  Heading,
  Flex,
  Spinner,
  Center,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Select,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Wrap
} from '@chakra-ui/react';
import {
  AddIcon,
  DeleteIcon,
  TimeIcon,
  CalendarIcon,
  ViewIcon,
  EditIcon
} from '@chakra-ui/icons';
const BaseUrl = import .meta.env.VITE_API_URL;

const NursingCareNotesForm = () => {
  const toast = useToast();
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [existingNotes, setExistingNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
  const [selectedNote, setSelectedNote] = useState(null);

  // Form state for nursing notes
  const [formData, setFormData] = useState({
    patient_id: '',
    casesheet_id: '',
    note_date: new Date().toISOString().slice(0, 16),
    observations: '',
    medications_administered: { medications: [] },
    vital_signs: {
      blood_pressure_systolic: '',
      blood_pressure_diastolic: '',
      heart_rate: '',
      temperature: '',
      respiratory_rate: '',
      oxygen_saturation: '',
      blood_sugar: '',
      pain_level: ''
    },
    intake_output: {
      oral_intake: '',
      iv_fluids: '',
      urine_output: '',
      other_output: ''
    },
    neurological_status: {
      gcs_score: '',
      consciousness: 'Alert',
      pupil_reaction: 'Brisk'
    },
    remarks: '',
    created_by: 1
  });

  // Load patient data and existing notes on component mount
  useEffect(() => {
    const patientData = localStorage.getItem('selectedPatient');
    if (patientData) {
      const parsedData = JSON.parse(patientData);
      setSelectedPatient(parsedData);
      setFormData(prev => ({
        ...prev,
        patient_id: parsedData.patient_id,
        casesheet_id: parsedData.case_sheet_id
      }));
      fetchExistingNotes(parsedData.case_sheet_id);
    } else {
      toast({
        title: 'Error',
        description: 'No patient selected',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setTimeout(() => {
        window.location.href = '/nursing-care-notes';
      }, 2000);
    }
  }, [toast]);

  // Fetch existing nursing notes
  const fetchExistingNotes = async (casesheetId) => {
    try {
      setNotesLoading(true);
      const response = await fetch(`${BaseUrl}/nursing-care-notes/casesheet/${casesheetId}`);
      const result = await response.json();
      
      if (result.success) {
        setExistingNotes(result.data);
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Error fetching existing notes:', error);
      toast({
        title: 'Error',
        description: 'Failed to load existing notes',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setNotesLoading(false);
    }
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Handle vital signs changes
  const handleVitalSignsChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      vital_signs: {
        ...prev.vital_signs,
        [field]: value
      }
    }));
  };

  // Handle intake/output changes
  const handleIntakeOutputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      intake_output: {
        ...prev.intake_output,
        [field]: value
      }
    }));
  };

  // Handle neurological status changes
  const handleNeuroStatusChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      neurological_status: {
        ...prev.neurological_status,
        [field]: value
      }
    }));
  };

  // Handle medication changes
  const handleMedicationChange = (index, field, value) => {
    const updatedMedications = [...formData.medications_administered.medications];
    updatedMedications[index] = {
      ...updatedMedications[index],
      [field]: value
    };
    
    setFormData(prev => ({
      ...prev,
      medications_administered: {
        medications: updatedMedications
      }
    }));
  };

  // Add new medication
  const addMedication = () => {
    setFormData(prev => ({
      ...prev,
      medications_administered: {
        medications: [
          ...prev.medications_administered.medications,
          {
            name: '',
            dosage: '',
            route: 'Oral',
            frequency: '',
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            given_by: '',
            remarks: ''
          }
        ]
      }
    }));
  };

  // Remove medication
  const removeMedication = (index) => {
    const updatedMedications = formData.medications_administered.medications.filter((_, i) => i !== index);
    setFormData(prev => ({
      ...prev,
      medications_administered: {
        medications: updatedMedications
      }
    }));
  };

  // Submit form
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPatient) return;

    setSubmitting(true);
    try {
      const response = await fetch(`${BaseUrl}/nursing-care-notes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData)
      });
      
      const result = await response.json();
      
      if (result.success) {
        toast({
          title: 'Success',
          description: 'Nursing care note created successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        // Refresh existing notes and switch to view tab
        fetchExistingNotes(selectedPatient.case_sheet_id);
        setActiveTab(1); // Switch to Existing Notes tab
        resetForm();
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Error submitting form:', error);
      toast({
        title: 'Error',
        description: 'Failed to create nursing care note',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      patient_id: selectedPatient?.patient_id || '',
      casesheet_id: selectedPatient?.case_sheet_id || '',
      note_date: new Date().toISOString().slice(0, 16),
      observations: '',
      medications_administered: { medications: [] },
      vital_signs: {
        blood_pressure_systolic: '',
        blood_pressure_diastolic: '',
        heart_rate: '',
        temperature: '',
        respiratory_rate: '',
        oxygen_saturation: '',
        blood_sugar: '',
        pain_level: ''
      },
      intake_output: {
        oral_intake: '',
        iv_fluids: '',
        urine_output: '',
        other_output: ''
      },
      neurological_status: {
        gcs_score: '',
        consciousness: 'Alert',
        pupil_reaction: 'Brisk'
      },
      remarks: '',
      created_by: 1
    });
  };

  // View note details
  const handleViewNote = (note) => {
    setSelectedNote(note);
    onViewOpen();
  };

  // Navigate back to nursing notes list
  const handleBack = () => {
    window.location.href = '/nursing-care-notes';
  };

  // Format date for display
  const formatDateTime = (dateString) => {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (!selectedPatient) {
    return (
      <Box minH="100vh" bg="gray.50">
        <Container maxW="7xl" py={12}>
          <Center>
            <VStack spacing={4}>
              <Spinner size="xl" color="blue.500" thickness="4px" />
              <Text color="gray.600">Loading patient data...</Text>
            </VStack>
          </Center>
        </Container>
      </Box>
    );
  }

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box bg="white" borderBottom="1px solid" borderColor="gray.200" py={6}>
        <Container maxW="7xl">
          <VStack align="start" spacing={4}>
            <Flex justify="space-between" align="center" w="100%">
              <VStack align="start" spacing={2}>
                <Heading size="xl" color="gray.800">
                  Nursing Care Notes
                </Heading>
                <Text color="gray.600">
                  Record and view patient nursing care documentation
                </Text>
              </VStack>
              <Button
                variant="outline"
                onClick={handleBack}
              >
                Back to Patient List
              </Button>
            </Flex>
          </VStack>
        </Container>
      </Box>

      <Container maxW="7xl" py={8}>
        {/* Patient Summary Card */}
        <Card mb={6}>
          <CardBody>
            <SimpleGrid columns={{ base: 1, lg: 3 }} gap={6} alignItems="center">
              {/* Patient Basic Info */}
              <HStack spacing={4}>
                <Box>
                  <Heading size="md" mb={1}>
                    {selectedPatient.patient_name}
                  </Heading>
                  <Text fontSize="sm" color="gray.600">
                    Patient ID: {selectedPatient.patient_id} | Case Sheet: {selectedPatient.case_sheet_id}
                  </Text>
                  <Text fontSize="sm" color="gray.600">
                    {selectedPatient.gender}, {selectedPatient.age} yrs | Blood Group: {selectedPatient.blood_group || 'N/A'}
                  </Text>
                </Box>
              </HStack>

              {/* Location */}
              <Box>
                <Text fontSize="sm" color="gray.600" fontWeight="medium">Location</Text>
                <Text fontSize="md">
                  {selectedPatient.complete_location || 'Not specified'}
                </Text>
              </Box>

              {/* Admission Info */}
              <Box>
                <Text fontSize="sm" color="gray.600" fontWeight="medium">Admission Details</Text>
                <Text fontSize="md">
                  Admitted: {new Date(selectedPatient.admission_time).toLocaleDateString()}
                </Text>
                {selectedPatient.chief_complaint && (
                  <Text fontSize="sm" color="gray.600" mt={1}>
                    Chief Complaint: {selectedPatient.chief_complaint}
                  </Text>
                )}
              </Box>
            </SimpleGrid>
          </CardBody>
        </Card>

        {/* Tabs for New Note and Existing Notes */}
        <Tabs index={activeTab} onChange={setActiveTab} colorScheme="blue">
          <TabList>
            <Tab>Add New Nursing Note</Tab>
            <Tab>
              Existing Notes 
              {existingNotes.length > 0 && (
                <Badge ml={2} colorScheme="blue" variant="solid" borderRadius="full">
                  {existingNotes.length}
                </Badge>
              )}
            </Tab>
          </TabList>

          <TabPanels>
            {/* Add New Nursing Note Tab */}
            <TabPanel px={0}>
              <Card>
                <CardBody>
                  <form onSubmit={handleSubmit}>
                    <VStack spacing={6} align="stretch">
                      {/* Note Date and Time */}
                      <FormControl isRequired>
                        <FormLabel color="gray.700">Note Date & Time</FormLabel>
                        <Input
                          type="datetime-local"
                          name="note_date"
                          value={formData.note_date}
                          onChange={handleInputChange}
                          bg="white"
                          borderColor="gray.300"
                        />
                      </FormControl>

                      <Divider />

                      {/* Vital Signs Section */}
                      <Box>
                        <Heading size="md" mb={4} color="gray.700">Vital Signs</Heading>
                        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                          {/* Blood Pressure */}
                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Blood Pressure</FormLabel>
                            <HStack>
                              <Input
                                placeholder="Systolic"
                                value={formData.vital_signs.blood_pressure_systolic}
                                onChange={(e) => handleVitalSignsChange('blood_pressure_systolic', e.target.value)}
                                bg="white"
                                borderColor="gray.300"
                              />
                              <Text>/</Text>
                              <Input
                                placeholder="Diastolic"
                                value={formData.vital_signs.blood_pressure_diastolic}
                                onChange={(e) => handleVitalSignsChange('blood_pressure_diastolic', e.target.value)}
                                bg="white"
                                borderColor="gray.300"
                              />
                            </HStack>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Heart Rate (bpm)</FormLabel>
                            <NumberInput
                              value={formData.vital_signs.heart_rate}
                              onChange={(value) => handleVitalSignsChange('heart_rate', value)}
                              min={0}
                              max={300}
                            >
                              <NumberInputField bg="white" borderColor="gray.300" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Temperature (°C)</FormLabel>
                            <NumberInput
                              value={formData.vital_signs.temperature}
                              onChange={(value) => handleVitalSignsChange('temperature', value)}
                              min={30}
                              max={45}
                              step={0.1}
                            >
                              <NumberInputField bg="white" borderColor="gray.300" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Respiratory Rate</FormLabel>
                            <NumberInput
                              value={formData.vital_signs.respiratory_rate}
                              onChange={(value) => handleVitalSignsChange('respiratory_rate', value)}
                              min={0}
                              max={60}
                            >
                              <NumberInputField bg="white" borderColor="gray.300" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">O2 Saturation (%)</FormLabel>
                            <NumberInput
                              value={formData.vital_signs.oxygen_saturation}
                              onChange={(value) => handleVitalSignsChange('oxygen_saturation', value)}
                              min={0}
                              max={100}
                            >
                              <NumberInputField bg="white" borderColor="gray.300" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Blood Sugar (mg/dL)</FormLabel>
                            <Input
                              type="number"
                              value={formData.vital_signs.blood_sugar}
                              onChange={(e) => handleVitalSignsChange('blood_sugar', e.target.value)}
                              bg="white"
                              borderColor="gray.300"
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Pain Level (0-10)</FormLabel>
                            <NumberInput
                              value={formData.vital_signs.pain_level}
                              onChange={(value) => handleVitalSignsChange('pain_level', value)}
                              min={0}
                              max={10}
                            >
                              <NumberInputField bg="white" borderColor="gray.300" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </FormControl>
                        </SimpleGrid>
                      </Box>

                      <Divider />

                      {/* Intake & Output Section */}
                      <Box>
                        <Heading size="md" mb={4} color="gray.700">Intake & Output (Last 24 hours)</Heading>
                        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Oral Intake (ml)</FormLabel>
                            <Input
                              type="number"
                              value={formData.intake_output.oral_intake}
                              onChange={(e) => handleIntakeOutputChange('oral_intake', e.target.value)}
                              bg="white"
                              borderColor="gray.300"
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">IV Fluids (ml)</FormLabel>
                            <Input
                              type="number"
                              value={formData.intake_output.iv_fluids}
                              onChange={(e) => handleIntakeOutputChange('iv_fluids', e.target.value)}
                              bg="white"
                              borderColor="gray.300"
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Urine Output (ml)</FormLabel>
                            <Input
                              type="number"
                              value={formData.intake_output.urine_output}
                              onChange={(e) => handleIntakeOutputChange('urine_output', e.target.value)}
                              bg="white"
                              borderColor="gray.300"
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Other Output (ml)</FormLabel>
                            <Input
                              type="number"
                              value={formData.intake_output.other_output}
                              onChange={(e) => handleIntakeOutputChange('other_output', e.target.value)}
                              bg="white"
                              borderColor="gray.300"
                              placeholder="Drain, Vomit, etc."
                            />
                          </FormControl>
                        </SimpleGrid>
                      </Box>

                      <Divider />

                      {/* Neurological Status */}
                      <Box>
                        <Heading size="md" mb={4} color="gray.700">Neurological Status</Heading>
                        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">GCS Score</FormLabel>
                            <NumberInput
                              value={formData.neurological_status.gcs_score}
                              onChange={(value) => handleNeuroStatusChange('gcs_score', value)}
                              min={3}
                              max={15}
                            >
                              <NumberInputField bg="white" borderColor="gray.300" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Consciousness</FormLabel>
                            <Select
                              value={formData.neurological_status.consciousness}
                              onChange={(e) => handleNeuroStatusChange('consciousness', e.target.value)}
                              bg="white"
                              borderColor="gray.300"
                            >
                              <option value="Alert">Alert</option>
                              <option value="Drowsy">Drowsy</option>
                              <option value="Confused">Confused</option>
                              <option value="Unconscious">Unconscious</option>
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.600">Pupil Reaction</FormLabel>
                            <Select
                              value={formData.neurological_status.pupil_reaction}
                              onChange={(e) => handleNeuroStatusChange('pupil_reaction', e.target.value)}
                              bg="white"
                              borderColor="gray.300"
                            >
                              <option value="Brisk">Brisk</option>
                              <option value="Sluggish">Sluggish</option>
                              <option value="Fixed">Fixed</option>
                              <option value="Unequal">Unequal</option>
                            </Select>
                          </FormControl>
                        </SimpleGrid>
                      </Box>

                      <Divider />

                      {/* Medications Administered */}
                      <Box>
                        <Flex justify="space-between" align="center" mb={4}>
                          <Heading size="md" color="gray.700">Medications Administered</Heading>
                          <Button
                            size="sm"
                            colorScheme="blue"
                            variant="outline"
                            onClick={addMedication}
                            leftIcon={<AddIcon />}
                          >
                            Add Medication
                          </Button>
                        </Flex>

                        {formData.medications_administered.medications.length > 0 ? (
                          <Table variant="simple" size="sm">
                            <Thead bg="gray.50">
                              <Tr>
                                <Th>Medication</Th>
                                <Th>Dosage</Th>
                                <Th>Route</Th>
                                <Th>Frequency</Th>
                                <Th>Time Given</Th>
                                <Th>Given By</Th>
                                <Th>Remarks</Th>
                                <Th width="50px"></Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {formData.medications_administered.medications.map((med, index) => (
                                <Tr key={index}>
                                  <Td>
                                    <Input
                                      value={med.name}
                                      onChange={(e) => handleMedicationChange(index, 'name', e.target.value)}
                                      size="sm"
                                      placeholder="Medication name"
                                      bg="white"
                                      borderColor="gray.300"
                                    />
                                  </Td>
                                  <Td>
                                    <Input
                                      value={med.dosage}
                                      onChange={(e) => handleMedicationChange(index, 'dosage', e.target.value)}
                                      size="sm"
                                      placeholder="Dosage"
                                      bg="white"
                                      borderColor="gray.300"
                                    />
                                  </Td>
                                  <Td>
                                    <Select
                                      value={med.route}
                                      onChange={(e) => handleMedicationChange(index, 'route', e.target.value)}
                                      size="sm"
                                      bg="white"
                                      borderColor="gray.300"
                                    >
                                      <option value="Oral">Oral</option>
                                      <option value="IV">IV</option>
                                      <option value="IM">IM</option>
                                      <option value="SC">SC</option>
                                      <option value="Topical">Topical</option>
                                      <option value="Inhalation">Inhalation</option>
                                    </Select>
                                  </Td>
                                  <Td>
                                    <Input
                                      value={med.frequency}
                                      onChange={(e) => handleMedicationChange(index, 'frequency', e.target.value)}
                                      size="sm"
                                      placeholder="e.g., BD, TDS, QID"
                                      bg="white"
                                      borderColor="gray.300"
                                    />
                                  </Td>
                                  <Td>
                                    <Input
                                      type="time"
                                      value={med.time}
                                      onChange={(e) => handleMedicationChange(index, 'time', e.target.value)}
                                      size="sm"
                                      bg="white"
                                      borderColor="gray.300"
                                    />
                                  </Td>
                                  <Td>
                                    <Input
                                      value={med.given_by}
                                      onChange={(e) => handleMedicationChange(index, 'given_by', e.target.value)}
                                      size="sm"
                                      placeholder="Nurse name"
                                      bg="white"
                                      borderColor="gray.300"
                                    />
                                  </Td>
                                  <Td>
                                    <Input
                                      value={med.remarks}
                                      onChange={(e) => handleMedicationChange(index, 'remarks', e.target.value)}
                                      size="sm"
                                      placeholder="Any remarks"
                                      bg="white"
                                      borderColor="gray.300"
                                    />
                                  </Td>
                                  <Td>
                                    <IconButton
                                      icon={<DeleteIcon />}
                                      size="sm"
                                      colorScheme="red"
                                      variant="ghost"
                                      onClick={() => removeMedication(index)}
                                      aria-label="Remove medication"
                                    />
                                  </Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        ) : (
                          <Text color="gray.500" textAlign="center" py={4}>
                            No medications added yet
                          </Text>
                        )}
                      </Box>

                      <Divider />

                      {/* Observations and Remarks */}
                      <SimpleGrid columns={{ base: 1 }} gap={6}>
                        <FormControl isRequired>
                          <FormLabel color="gray.700">Nursing Observations</FormLabel>
                          <Textarea
                            name="observations"
                            value={formData.observations}
                            onChange={handleInputChange}
                            rows={4}
                            bg="white"
                            borderColor="gray.300"
                            placeholder="Record patient observations, behavior, complaints, skin condition, etc..."
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700">Additional Remarks</FormLabel>
                          <Textarea
                            name="remarks"
                            value={formData.remarks}
                            onChange={handleInputChange}
                            rows={2}
                            bg="white"
                            borderColor="gray.300"
                            placeholder="Any additional notes or special instructions..."
                          />
                        </FormControl>
                      </SimpleGrid>

                      {/* Submit Button */}
                      <Flex justify="flex-end" pt={4}>
                        <Button
                          type="submit"
                          colorScheme="blue"
                          size="lg"
                          isLoading={submitting}
                          loadingText="Saving Nursing Note..."
                        >
                          Save Nursing Care Note
                        </Button>
                      </Flex>
                    </VStack>
                  </form>
                </CardBody>
              </Card>
            </TabPanel>

            {/* Existing Notes Tab */}
            <TabPanel px={0}>
              <Card>
                <CardHeader bg="gray.50" borderBottom="1px" borderColor="gray.200">
                  <Flex justify="space-between" align="center">
                    <Heading size="md" color="gray.700">
                      Existing Nursing Notes
                    </Heading>
                    <Badge colorScheme="blue" fontSize="md">
                      {existingNotes.length} notes
                    </Badge>
                  </Flex>
                </CardHeader>
                <CardBody p={0}>
                  {notesLoading ? (
                    <Center py={8}>
                      <VStack spacing={3}>
                        <Spinner size="lg" color="blue.500" />
                        <Text color="gray.600">Loading nursing notes...</Text>
                      </VStack>
                    </Center>
                  ) : existingNotes.length === 0 ? (
                    <Center py={8}>
                      <VStack spacing={3}>
                        <Text color="gray.500" fontSize="lg">
                          No nursing notes found
                        </Text>
                        <Text color="gray.400" fontSize="sm">
                          Create your first nursing note using the "Add New Nursing Note" tab
                        </Text>
                      </VStack>
                    </Center>
                  ) : (
                    <Table variant="simple">
                      <Thead bg="gray.50">
                        <Tr>
                          <Th>Date & Time</Th>
                          <Th>Vital Signs</Th>
                          <Th>Medications</Th>
                          <Th>Observations</Th>
                          <Th>Created By</Th>
                          <Th>Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {existingNotes.map((note) => (
                          <Tr key={note.note_id} _hover={{ bg: 'gray.50' }}>
                            <Td>
                              <VStack align="start" spacing={0}>
                                <Text fontSize="sm" fontWeight="medium">
                                  {formatDateTime(note.note_date)}
                                </Text>
                                <Text fontSize="xs" color="gray.500">
                                  {new Date(note.note_date).toLocaleDateString()}
                                </Text>
                              </VStack>
                            </Td>
                            <Td>
                              <VStack align="start" spacing={0}>
                                <Text fontSize="sm">
                                  BP: {note.vital_signs?.blood_pressure_systolic || 'N/A'}/
                                  {note.vital_signs?.blood_pressure_diastolic || 'N/A'}
                                </Text>
                                <Text fontSize="sm">
                                  HR: {note.vital_signs?.heart_rate || 'N/A'} | Temp: {note.vital_signs?.temperature || 'N/A'}°C
                                </Text>
                              </VStack>
                            </Td>
                            <Td>
                              {note.medications_administered?.medications?.length > 0 ? (
                                <Badge colorScheme="green" variant="subtle">
                                  {note.medications_administered.medications.length} meds
                                </Badge>
                              ) : (
                                <Text fontSize="sm" color="gray.500">
                                  No medications
                                </Text>
                              )}
                            </Td>
                            <Td maxW="200px">
                              <Text noOfLines={2} fontSize="sm">
                                {note.observations || 'No observations'}
                              </Text>
                            </Td>
                            <Td>
                              <Text fontSize="sm">
                                {note.created_by_first_name} {note.created_by_last_name}
                              </Text>
                              <Text fontSize="xs" color="gray.500">
                                {note.created_by_designation}
                              </Text>
                            </Td>
                            <Td>
                              <IconButton
                                icon={<ViewIcon />}
                                size="sm"
                                colorScheme="blue"
                                variant="ghost"
                                onClick={() => handleViewNote(note)}
                                aria-label="View note details"
                              />
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  )}
                </CardBody>
              </Card>
            </TabPanel>
          </TabPanels>
        </Tabs>

        {/* View Note Details Modal */}
        <Modal isOpen={isViewOpen} onClose={onViewClose} size="4xl">
          <ModalOverlay />
          <ModalContent bg="white">
            <ModalHeader borderBottom="1px" borderColor="gray.200">
              <Heading size="md">Nursing Care Note Details</Heading>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              {selectedNote && (
                <VStack spacing={4} align="stretch">
                  <SimpleGrid columns={2} spacing={4}>
                    <Box>
                      <Text fontSize="sm" color="gray.600" fontWeight="medium">Date & Time</Text>
                      <Text fontSize="md">
                        {formatDateTime(selectedNote.note_date)}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="sm" color="gray.600" fontWeight="medium">Created By</Text>
                      <Text fontSize="md">
                        {selectedNote.created_by_first_name} {selectedNote.created_by_last_name}
                      </Text>
                      <Text fontSize="sm" color="gray.500">
                        {selectedNote.created_by_designation}
                      </Text>
                    </Box>
                  </SimpleGrid>

                  <Divider />

                  {/* Vital Signs */}
                  {selectedNote.vital_signs && (
                    <Box>
                      <Heading size="sm" mb={3} color="gray.700">Vital Signs</Heading>
                      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Blood Pressure</Text>
                          <Text fontSize="md" fontWeight="medium">
                            {selectedNote.vital_signs.blood_pressure_systolic || 'N/A'}/
                            {selectedNote.vital_signs.blood_pressure_diastolic || 'N/A'}
                          </Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Heart Rate</Text>
                          <Text fontSize="md" fontWeight="medium">
                            {selectedNote.vital_signs.heart_rate || 'N/A'} bpm
                          </Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Temperature</Text>
                          <Text fontSize="md" fontWeight="medium">
                            {selectedNote.vital_signs.temperature ? `${selectedNote.vital_signs.temperature}°C` : 'N/A'}
                          </Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Respiratory Rate</Text>
                          <Text fontSize="md" fontWeight="medium">
                            {selectedNote.vital_signs.respiratory_rate || 'N/A'}
                          </Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">O2 Saturation</Text>
                          <Text fontSize="md" fontWeight="medium">
                            {selectedNote.vital_signs.oxygen_saturation || 'N/A'}%
                          </Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Blood Sugar</Text>
                          <Text fontSize="md" fontWeight="medium">
                            {selectedNote.vital_signs.blood_sugar || 'N/A'} mg/dL
                          </Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Pain Level</Text>
                          <Text fontSize="md" fontWeight="medium">
                            {selectedNote.vital_signs.pain_level || 'N/A'}/10
                          </Text>
                        </Box>
                      </SimpleGrid>
                    </Box>
                  )}

                  {/* Medications */}
                  {selectedNote.medications_administered?.medications?.length > 0 && (
                    <Box>
                      <Heading size="sm" mb={3} color="gray.700">Medications Administered</Heading>
                      <Table variant="simple" size="sm">
                        <Thead bg="gray.50">
                          <Tr>
                            <Th>Medication</Th>
                            <Th>Dosage</Th>
                            <Th>Route</Th>
                            <Th>Frequency</Th>
                            <Th>Time</Th>
                            <Th>Given By</Th>
                            <Th>Remarks</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {selectedNote.medications_administered.medications.map((med, index) => (
                            <Tr key={index}>
                              <Td>{med.name}</Td>
                              <Td>{med.dosage}</Td>
                              <Td>{med.route}</Td>
                              <Td>{med.frequency}</Td>
                              <Td>{med.time}</Td>
                              <Td>{med.given_by}</Td>
                              <Td>{med.remarks}</Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </Box>
                  )}

                  {/* Observations */}
                  <Box>
                    <Heading size="sm" mb={2} color="gray.700">Nursing Observations</Heading>
                    <Card variant="filled" bg="gray.50" p={3}>
                      <Text whiteSpace="pre-wrap">
                        {selectedNote.observations || 'No observations recorded'}
                      </Text>
                    </Card>
                  </Box>

                  {/* Remarks */}
                  {selectedNote.remarks && (
                    <Box>
                      <Heading size="sm" mb={2} color="gray.700">Additional Remarks</Heading>
                      <Card variant="filled" bg="gray.50" p={3}>
                        <Text whiteSpace="pre-wrap">
                          {selectedNote.remarks}
                        </Text>
                      </Card>
                    </Box>
                  )}
                </VStack>
              )}
            </ModalBody>
            <ModalFooter borderTop="1px" borderColor="gray.200">
              <Button onClick={onViewClose}>Close</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default NursingCareNotesForm;