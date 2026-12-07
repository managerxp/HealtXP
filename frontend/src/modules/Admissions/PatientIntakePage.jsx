import React, { useState, useEffect } from 'react';
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Select,
  Button,
  Card,
  CardHeader,
  CardBody,
  useToast,
  Spinner,
  Flex,
  Badge,
  IconButton,
  SimpleGrid,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Tag,
  TagLabel,
  TagCloseButton,
  Alert,
  AlertIcon,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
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
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure
} from '@chakra-ui/react';
import { AddIcon, DeleteIcon, EditIcon } from '@chakra-ui/icons';
import axios from 'axios';

const BaseUrl = import .meta.env.VITE_API_URL;

const PatientIntakeForm = () => {
  const [formData, setFormData] = useState({
    patient_id: '',
    case_sheet_id: '',
    form_data: {
      current_medications: [],
      notes: ''
    },
    added_by: '1'
  });

  const [caseSheets, setCaseSheets] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [selectedMedicines, setSelectedMedicines] = useState([]);
  const [loading, setLoading] = useState(false);
  const [newMedicine, setNewMedicine] = useState({
    medicine_id: '',
    dosage: '',
    frequency: ''
  });
  const [existingIntakes, setExistingIntakes] = useState([]);
  const [activeTab, setActiveTab] = useState(0);
  const [editingIntake, setEditingIntake] = useState(null);
  const { isOpen, onOpen, onClose } = useDisclosure();

  const toast = useToast();

  useEffect(() => {
    fetchCaseSheets();
    fetchMedicines();
    fetchExistingIntakes();
  }, []);

  const fetchCaseSheets = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/casesheets`);
      if (response.data.success) {
        setCaseSheets(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching case sheets:', error);
      showToast('Error', 'Failed to load case sheets', 'error');
    }
  };

  const fetchMedicines = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/medicines`);
      if (response.data.success) {
        setMedicines(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching medicines:', error);
      showToast('Error', 'Failed to load medicines', 'error');
    }
  };

  const fetchExistingIntakes = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/patient-intake`);
      if (response.data.success) {
        setExistingIntakes(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching existing intakes:', error);
    }
  };

  const showToast = (title, description, status) => {
    toast({
      title,
      description,
      status,
      duration: 3000,
      isClosable: true,
      position: 'top-right'
    });
  };

  const handleCaseSheetChange = (e) => {
    const caseSheetId = e.target.value;
    const selectedCaseSheet = caseSheets.find(cs => cs.casesheet_id == caseSheetId);
    
    if (selectedCaseSheet) {
      setFormData(prev => ({
        ...prev,
        case_sheet_id: caseSheetId,
        patient_id: selectedCaseSheet.patient_id
      }));
    }
  };

  const addMedicine = () => {
    if (!newMedicine.medicine_id || !newMedicine.dosage) {
      showToast('Incomplete Information', 'Please select a medicine and enter dosage', 'warning');
      return;
    }

    const selectedMedicine = medicines.find(m => m.medicine_id == newMedicine.medicine_id);
    
    const medicineToAdd = {
      medicine_id: selectedMedicine.medicine_id,
      medicine_name: selectedMedicine.medicine_name,
      strength: selectedMedicine.strength,
      dosage: newMedicine.dosage,
      frequency: newMedicine.frequency || 'As directed'
    };

    setSelectedMedicines(prev => [...prev, medicineToAdd]);
    setFormData(prev => ({
      ...prev,
      form_data: {
        ...prev.form_data,
        current_medications: [...prev.form_data.current_medications, medicineToAdd]
      }
    }));

    // Reset medicine form
    setNewMedicine({
      medicine_id: '',
      dosage: '',
      frequency: ''
    });

    showToast('Medicine Added', `${selectedMedicine.medicine_name} added to medications`, 'success');
  };

  const removeMedicine = (index) => {
    const medicineToRemove = selectedMedicines[index];
    const updatedMedicines = selectedMedicines.filter((_, i) => i !== index);
    
    setSelectedMedicines(updatedMedicines);
    setFormData(prev => ({
      ...prev,
      form_data: {
        ...prev.form_data,
        current_medications: updatedMedicines
      }
    }));

    showToast('Medicine Removed', `${medicineToRemove.medicine_name} removed from medications`, 'info');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.case_sheet_id) {
      showToast('Selection Required', 'Please select a case sheet', 'warning');
      return;
    }

    if (selectedMedicines.length === 0 && !formData.form_data.notes.trim()) {
      showToast('Information Required', 'Please add at least one medication or note', 'warning');
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        `${BaseUrl}/patient-intake/create`,
        formData
      );

      if (response.data.success) {
        showToast('Success', 'Patient intake form submitted successfully', 'success');

        // Reset form
        setFormData({
          patient_id: '',
          case_sheet_id: '',
          form_data: {
            current_medications: [],
            notes: ''
          },
          added_by: '1'
        });
        setSelectedMedicines([]);
        fetchExistingIntakes();
        setActiveTab(1);
      }
    } catch (error) {
      console.error('Error submitting form:', error);
      showToast('Error', 'Failed to submit form. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (intake) => {
    setEditingIntake(intake);
    setFormData({
      patient_id: intake.patient_id,
      case_sheet_id: intake.case_sheet_id,
      form_data: {
        current_medications: intake.form_data.current_medications || [],
        notes: intake.form_data.notes || ''
      },
      added_by: '1'
    });
    setSelectedMedicines(intake.form_data.current_medications || []);
    setActiveTab(0);
  };

  const handleUpdate = async () => {
    if (!editingIntake) return;

    setLoading(true);
    try {
      const response = await axios.put(
        `${BaseUrl}/patient-intake/${editingIntake.intake_id}`,
        formData
      );

      if (response.data.success) {
        showToast('Success', 'Intake form updated successfully', 'success');
        setEditingIntake(null);
        setFormData({
          patient_id: '',
          case_sheet_id: '',
          form_data: {
            current_medications: [],
            notes: ''
          },
          added_by: '1'
        });
        setSelectedMedicines([]);
        fetchExistingIntakes();
        setActiveTab(1);
      }
    } catch (error) {
      console.error('Error updating form:', error);
      showToast('Error', 'Failed to update form', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (intakeId) => {
    if (!window.confirm('Are you sure you want to delete this intake form?')) {
      return;
    }

    try {
      const response = await axios.delete(
        `${BaseUrl}/patient-intake/${intakeId}`
      );

      if (response.data.success) {
        showToast('Success', 'Intake form deleted successfully', 'success');
        fetchExistingIntakes();
      }
    } catch (error) {
      console.error('Error deleting form:', error);
      showToast('Error', 'Failed to delete form', 'error');
    }
  };

  const cancelEdit = () => {
    setEditingIntake(null);
    setFormData({
      patient_id: '',
      case_sheet_id: '',
      form_data: {
        current_medications: [],
        notes: ''
      },
      added_by: '1'
    });
    setSelectedMedicines([]);
  };

  const selectedCaseSheet = caseSheets.find(cs => cs.casesheet_id == formData.case_sheet_id);

  const CaseSheetDetails = ({ caseSheet }) => {
    if (!caseSheet) return null;

    return (
      <Card border="1px" borderColor="gray.200" mt={4}>
        <CardHeader bg="gray.50" py={3}>
          <Heading size="sm" color="gray.700">
            Case Sheet Details
          </Heading>
        </CardHeader>
        <CardBody>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <VStack align="start" spacing={3}>
              <HStack>
                <Text fontWeight="medium" color="gray.600" minW="100px">Patient:</Text>
                <Text>{caseSheet.first_name} {caseSheet.last_name}</Text>
              </HStack>
              <HStack>
                <Text fontWeight="medium" color="gray.600" minW="100px">Gender:</Text>
                <Text textTransform="capitalize">{caseSheet.gender}</Text>
              </HStack>
              <HStack>
                <Text fontWeight="medium" color="gray.600" minW="100px">Blood Group:</Text>
                <Text>{caseSheet.blood_group || 'Not specified'}</Text>
              </HStack>
            </VStack>
            <VStack align="start" spacing={3}>
              <HStack>
                <Text fontWeight="medium" color="gray.600" minW="100px">Case ID:</Text>
                <Badge colorScheme="blue">{caseSheet.casesheet_id}</Badge>
              </HStack>
              <HStack>
                <Text fontWeight="medium" color="gray.600" minW="100px">Patient ID:</Text>
                <Badge colorScheme="green">{caseSheet.patient_id}</Badge>
              </HStack>
              {caseSheet.chief_complaint && (
                <HStack align="start">
                  <Text fontWeight="medium" color="gray.600" minW="100px">Complaint:</Text>
                  <Text>{caseSheet.chief_complaint}</Text>
                </HStack>
              )}
            </VStack>
          </SimpleGrid>

          {/* Vital Signs */}
          {caseSheet.nursing_notes?.vital_signs && (
            <Box mt={4}>
              <Text fontWeight="medium" color="gray.700" mb={2}>Vital Signs</Text>
              <SimpleGrid columns={{ base: 2, md: 5 }} spacing={3} bg="white" p={3} border="1px" borderColor="gray.100" borderRadius="md">
                <Box>
                  <Text fontSize="sm" color="gray.600">Heart Rate</Text>
                  <Text fontWeight="semibold">{caseSheet.nursing_notes.vital_signs.heart_rate} BPM</Text>
                </Box>
                <Box>
                  <Text fontSize="sm" color="gray.600">Temperature</Text>
                  <Text fontWeight="semibold">{caseSheet.nursing_notes.vital_signs.temperature}°C</Text>
                </Box>
                <Box>
                  <Text fontSize="sm" color="gray.600">Blood Pressure</Text>
                  <Text fontWeight="semibold">{caseSheet.nursing_notes.vital_signs.blood_pressure}</Text>
                </Box>
                <Box>
                  <Text fontSize="sm" color="gray.600">Respiratory Rate</Text>
                  <Text fontWeight="semibold">{caseSheet.nursing_notes.vital_signs.respiratory_rate}</Text>
                </Box>
                <Box>
                  <Text fontSize="sm" color="gray.600">O2 Saturation</Text>
                  <Text fontWeight="semibold">{caseSheet.nursing_notes.vital_signs.oxygen_saturation}%</Text>
                </Box>
              </SimpleGrid>
            </Box>
          )}
        </CardBody>
      </Card>
    );
  };

  const ExistingIntakesTable = () => {
    if (existingIntakes.length === 0) {
      return (
        <Alert status="info" borderRadius="md">
          <AlertIcon />
          No patient intake forms found.
        </Alert>
      );
    }

    return (
      <Card>
        <CardHeader>
          <Heading size="md">Existing Intake Forms</Heading>
        </CardHeader>
        <CardBody>
          <Table variant="simple">
            <Thead>
              <Tr>
                <Th>ID</Th>
                <Th>Patient</Th>
                <Th>Case Sheet</Th>
                <Th>Medications</Th>
                <Th>Submitted</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {existingIntakes.map((intake) => (
                <Tr key={intake.intake_id}>
                  <Td fontWeight="medium">{intake.intake_id}</Td>
                  <Td>{intake.first_name} {intake.last_name}</Td>
                  <Td>
                    <Badge colorScheme="blue">CS#{intake.case_sheet_id}</Badge>
                  </Td>
                  <Td>
                    {intake.form_data.current_medications?.length > 0 ? (
                      <Text>{intake.form_data.current_medications.length} medications</Text>
                    ) : (
                      <Text color="gray.500">No medications</Text>
                    )}
                  </Td>
                  <Td>
                    <Text fontSize="sm">
                      {new Date(intake.submitted_at).toLocaleDateString()}
                    </Text>
                    <Text fontSize="xs" color="gray.600">
                      by {intake.added_by_first_name} {intake.added_by_last_name}
                    </Text>
                  </Td>
                  <Td>
                    <HStack spacing={2}>
                      <IconButton
                        icon={<EditIcon />}
                        size="sm"
                        colorScheme="blue"
                        onClick={() => handleEdit(intake)}
                        aria-label="Edit intake"
                      />
                      <IconButton
                        icon={<DeleteIcon />}
                        size="sm"
                        colorScheme="red"
                        onClick={() => handleDelete(intake.intake_id)}
                        aria-label="Delete intake"
                      />
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardBody>
      </Card>
    );
  };

  return (
    <Box maxW="6xl" mx="auto" p={6}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Card>
          <CardHeader>
            <VStack spacing={2} align="start">
              <Heading size="xl" color="gray.700">
                Patient Medication Management
              </Heading>
              <Text color="gray.600" fontSize="lg">
                Manage patient medications and clinical notes
              </Text>
            </VStack>
          </CardHeader>
        </Card>

        <Tabs index={activeTab} onChange={setActiveTab} colorScheme="blue">
          <TabList>
            <Tab fontWeight="semibold">
              {editingIntake ? 'Edit Intake' : 'New Intake'}
            </Tab>
            <Tab fontWeight="semibold">
              Existing Intakes ({existingIntakes.length})
            </Tab>
          </TabList>

          <TabPanels>
            {/* Create/Edit Intake Tab */}
            <TabPanel>
              <form onSubmit={editingIntake ? (e) => { e.preventDefault(); handleUpdate(); } : handleSubmit}>
                <VStack spacing={6} align="stretch">
                  {/* Case Sheet Selection */}
                  <Card>
                    <CardHeader bg="gray.50">
                      <Heading size="md">Case Sheet Selection</Heading>
                    </CardHeader>
                    <CardBody>
                      <FormControl isRequired>
                        <FormLabel fontWeight="medium">Select Case Sheet</FormLabel>
                        <Select
                          placeholder="Choose a case sheet"
                          value={formData.case_sheet_id}
                          onChange={handleCaseSheetChange}
                          isDisabled={!!editingIntake}
                        >
                          {caseSheets.map(caseSheet => (
                            <option key={caseSheet.casesheet_id} value={caseSheet.casesheet_id}>
                              Case #{caseSheet.casesheet_id} - {caseSheet.first_name} {caseSheet.last_name}
                            </option>
                          ))}
                        </Select>
                      </FormControl>

                      {selectedCaseSheet && (
                        <CaseSheetDetails caseSheet={selectedCaseSheet} />
                      )}
                    </CardBody>
                  </Card>

                  {/* Medications Section */}
                  <Card>
                    <CardHeader bg="gray.50">
                      <Heading size="md">Medication Management</Heading>
                    </CardHeader>
                    <CardBody>
                      <VStack spacing={4}>
                        {/* Add Medication Form */}
                        <Card variant="outline" w="100%">
                          <CardBody>
                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                              <FormControl>
                                <FormLabel fontWeight="medium">Medicine</FormLabel>
                                <Select
                                  value={newMedicine.medicine_id}
                                  onChange={(e) => setNewMedicine(prev => ({ ...prev, medicine_id: e.target.value }))}
                                  placeholder="Select medicine"
                                >
                                  {medicines.map(medicine => (
                                    <option key={medicine.medicine_id} value={medicine.medicine_id}>
                                      {medicine.medicine_name} ({medicine.strength})
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl isRequired>
                                <FormLabel fontWeight="medium">Dosage</FormLabel>
                                <Input
                                  value={newMedicine.dosage}
                                  onChange={(e) => setNewMedicine(prev => ({ ...prev, dosage: e.target.value }))}
                                  placeholder="e.g., 1 tablet, 5ml"
                                />
                              </FormControl>
                              <FormControl>
                                <FormLabel fontWeight="medium">Frequency</FormLabel>
                                <Input
                                  value={newMedicine.frequency}
                                  onChange={(e) => setNewMedicine(prev => ({ ...prev, frequency: e.target.value }))}
                                  placeholder="e.g., Once daily"
                                />
                              </FormControl>
                            </SimpleGrid>
                            <Button
                              onClick={addMedicine}
                              colorScheme="blue"
                              mt={4}
                              w="100%"
                            >
                              Add Medication
                            </Button>
                          </CardBody>
                        </Card>

                        {/* Current Medications List */}
                        {selectedMedicines.length > 0 && (
                          <Box w="100%">
                            <Heading size="sm" mb={4}>Current Medications</Heading>
                            <VStack spacing={3} align="stretch">
                              {selectedMedicines.map((medicine, index) => (
                                <Card key={index} variant="outline">
                                  <CardBody py={3}>
                                    <Flex justify="space-between" align="center">
                                      <VStack align="start" spacing={1}>
                                        <HStack>
                                          <Text fontWeight="semibold">{medicine.medicine_name}</Text>
                                          <Badge colorScheme="purple" variant="subtle">
                                            {medicine.strength}
                                          </Badge>
                                        </HStack>
                                        <HStack spacing={4}>
                                          <Text fontSize="sm" color="gray.600">
                                            Dosage: {medicine.dosage}
                                          </Text>
                                          <Text fontSize="sm" color="gray.600">
                                            Frequency: {medicine.frequency}
                                          </Text>
                                        </HStack>
                                      </VStack>
                                      <IconButton
                                        icon={<DeleteIcon />}
                                        colorScheme="red"
                                        variant="ghost"
                                        onClick={() => removeMedicine(index)}
                                        aria-label="Remove medicine"
                                        size="sm"
                                      />
                                    </Flex>
                                  </CardBody>
                                </Card>
                              ))}
                            </VStack>
                          </Box>
                        )}
                      </VStack>
                    </CardBody>
                  </Card>

                  {/* Clinical Notes */}
                  <Card>
                    <CardHeader bg="gray.50">
                      <Heading size="md">Clinical Notes</Heading>
                    </CardHeader>
                    <CardBody>
                      <FormControl>
                        <FormLabel fontWeight="medium">Additional Notes</FormLabel>
                        <Textarea
                          value={formData.form_data.notes}
                          onChange={(e) => handleInputChange('form_data.notes', e.target.value)}
                          placeholder="Enter any additional clinical notes or observations..."
                          rows={4}
                        />
                      </FormControl>
                    </CardBody>
                  </Card>

                  {/* Action Buttons */}
                  <Card>
                    <CardBody>
                      <HStack spacing={4} justify="flex-end">
                        {editingIntake && (
                          <Button
                            onClick={cancelEdit}
                            variant="outline"
                            size="lg"
                          >
                            Cancel Edit
                          </Button>
                        )}
                        <Button
                          type="submit"
                          colorScheme="blue"
                          size="lg"
                          isLoading={loading}
                          loadingText={editingIntake ? "Updating..." : "Submitting..."}
                          minW="200px"
                        >
                          {editingIntake ? 'Update Intake Form' : 'Submit Intake Form'}
                        </Button>
                      </HStack>
                    </CardBody>
                  </Card>
                </VStack>
              </form>
            </TabPanel>

            {/* View Existing Intakes Tab */}
            <TabPanel>
              <ExistingIntakesTable />
            </TabPanel>
          </TabPanels>
        </Tabs>
      </VStack>
    </Box>
  );
};

export default PatientIntakeForm;