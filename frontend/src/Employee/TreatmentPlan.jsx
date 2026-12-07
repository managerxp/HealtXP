import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  VStack,
  HStack,
  Button,
  Grid,
  Card,
  CardHeader,
  CardBody,
  Text,
  IconButton,
  Badge,
  Spinner,
  Flex,
  useToast,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Select,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  InputGroup,
  InputLeftElement,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Stack
} from '@chakra-ui/react';
import { 
  SearchIcon,
  AddIcon,
  EditIcon,
  DeleteIcon,
  ViewIcon,
  ChevronLeftIcon,
  ChevronRightIcon
} from '@chakra-ui/icons';
import axios from 'axios';

const BaseUrl = import .meta.env.VITE_API_URL;

const TreatmentPlan = () => {
  const [casesheets, setCasesheets] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [treatmentPlans, setTreatmentPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);

  const [formData, setFormData] = useState({
    casesheet_id: '',
    category: '',
    details: '',
    start_date: '',
    end_date: '',
    assigned_to: '',
    diagnosis: '',
    priority: 'normal',
    procedures: [],
    medications_notes: {},
    status: 'active'
  });

  const [proceduresInput, setProceduresInput] = useState('');
  const [medicationsInput, setMedicationsInput] = useState('');

  useEffect(() => {
    fetchCasesheets();
    fetchDoctors();
    fetchTreatmentPlans();
  }, []);

  const fetchCasesheets = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/casesheets`);
      setCasesheets(response.data.data || []);
    } catch (error) {
      console.error('Error fetching casesheets:', error);
      showError('Failed to fetch casesheets');
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/employees/doctors/all`);
      setDoctors(response.data.doctors || []);
    } catch (error) {
      console.error('Error fetching doctors:', error);
      showError('Failed to fetch doctors');
    }
  };

  const fetchTreatmentPlans = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${BaseUrl}/treatment-plans`);
      setTreatmentPlans(response.data.data || []);
    } catch (error) {
      console.error('Error fetching treatment plans:', error);
      showError('Failed to fetch treatment plans');
    } finally {
      setLoading(false);
    }
  };

  const showError = (message) => {
    toast({
      title: 'Error',
      description: message,
      status: 'error',
      duration: 3000,
      isClosable: true,
    });
  };

  const showSuccess = (message) => {
    toast({
      title: 'Success',
      description: message,
      status: 'success',
      duration: 3000,
      isClosable: true,
    });
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleProceduresChange = (e) => {
    const value = e.target.value;
    setProceduresInput(value);
    
    // Convert comma-separated procedures to array
    if (value.trim()) {
      const proceduresArray = value.split(',').map(item => item.trim()).filter(item => item);
      setFormData(prev => ({
        ...prev,
        procedures: proceduresArray
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        procedures: []
      }));
    }
  };

  const handleMedicationsChange = (e) => {
    const value = e.target.value;
    setMedicationsInput(value);
    
    // Always create a clean object - no conditions needed
    const medicationsObj = {
      notes: value,
      lastUpdated: new Date().toISOString()
    };
    
    setFormData(prev => ({
      ...prev,
      medications_notes: medicationsObj
    }));
  };

  const handleCreateNew = () => {
    setFormData({
      casesheet_id: '',
      category: '',
      details: '',
      start_date: '',
      end_date: '',
      assigned_to: '',
      diagnosis: '',
      priority: 'normal',
      procedures: [],
      medications_notes: {},
      status: 'active'
    });
    setProceduresInput('');
    setMedicationsInput('');
    setSelectedPlan(null);
    onOpen();
  };

  const handleEdit = (plan) => {
    console.log('Editing plan:', plan);
    setSelectedPlan(plan);
    
    // Format procedures for display
    const proceduresDisplay = Array.isArray(plan.procedures) 
      ? plan.procedures.join(', ')
      : '';
    
    // Format medications_notes for display - extract notes from JSON object
    let medicationsDisplay = '';
    if (plan.medications_notes) {
      if (typeof plan.medications_notes === 'object') {
        medicationsDisplay = plan.medications_notes.notes || '';
      } else if (typeof plan.medications_notes === 'string') {
        try {
          const parsed = JSON.parse(plan.medications_notes);
          medicationsDisplay = parsed.notes || '';
        } catch {
          medicationsDisplay = String(plan.medications_notes);
        }
      } else {
        medicationsDisplay = String(plan.medications_notes);
      }
    }

    setFormData({
      casesheet_id: plan.casesheet_id || '',
      category: plan.category || '',
      details: plan.details || '',
      start_date: plan.start_date || '',
      end_date: plan.end_date || '',
      assigned_to: plan.assigned_to || '',
      diagnosis: plan.diagnosis || '',
      priority: plan.priority || 'normal',
      procedures: Array.isArray(plan.procedures) ? plan.procedures : [],
      medications_notes: plan.medications_notes || {},
      status: plan.status || 'active'
    });
    
    setProceduresInput(proceduresDisplay);
    setMedicationsInput(medicationsDisplay);
    onOpen();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // Prepare payload with proper data types
      const payload = {
        ...formData,
        created_by: 1
      };

      // Ensure procedures is always an array
      if (!Array.isArray(payload.procedures)) {
        payload.procedures = [];
      }

      // SIMPLIFIED: Ensure medications_notes is always a proper object
      if (!payload.medications_notes || typeof payload.medications_notes !== 'object') {
        payload.medications_notes = {};
      }

      // If medications_notes is a string, convert to object
      if (typeof payload.medications_notes === 'string') {
        try {
          payload.medications_notes = JSON.parse(payload.medications_notes);
        } catch {
          payload.medications_notes = { notes: payload.medications_notes };
        }
      }

      // Ensure medications_notes has at least the notes property
      if (!payload.medications_notes.notes) {
        payload.medications_notes.notes = medicationsInput || '';
      }

      // Add timestamp
      payload.medications_notes.lastUpdated = new Date().toISOString();

      console.log('Submitting payload:', payload);

      if (selectedPlan) {
        // For update
        const response = await axios.put(`${BaseUrl}/treatment-plans/${selectedPlan.plan_id}`, payload);
        showSuccess('Treatment plan updated successfully');
      } else {
        // For create
        const response = await axios.post(`${BaseUrl}/treatment-plans/create`, payload);
        showSuccess('Treatment plan created successfully');
      }

      fetchTreatmentPlans();
      onClose();
    } catch (error) {
      console.error('Error saving treatment plan:', error);
      showError(error.response?.data?.message || 'Failed to save treatment plan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (planId) => {
    if (!window.confirm('Are you sure you want to delete this treatment plan?')) return;

    try {
      await axios.delete(`${BaseUrl}/treatment-plans/${planId}`);
      showSuccess('Treatment plan deleted successfully');
      fetchTreatmentPlans();
    } catch (error) {
      console.error('Error deleting treatment plan:', error);
      showError('Failed to delete treatment plan');
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      active: 'green',
      completed: 'blue',
      draft: 'gray',
      cancelled: 'red',
      'in-progress': 'orange'
    };
    return colors[status] || 'gray';
  };

  const getPriorityColor = (priority) => {
    const colors = {
      high: 'red',
      medium: 'orange',
      low: 'green',
      normal: 'blue'
    };
    return colors[priority] || 'gray';
  };

  const formatProceduresDisplay = (procedures) => {
    if (!procedures || procedures.length === 0) return 'None';
    if (Array.isArray(procedures)) {
      return procedures.slice(0, 2).join(', ') + (procedures.length > 2 ? '...' : '');
    }
    return String(procedures);
  };

  const formatMedicationsDisplay = (medications) => {
    if (!medications) return 'None';
    
    if (typeof medications === 'object') {
      return medications.notes || 'No notes';
    }
    
    if (typeof medications === 'string') {
      try {
        const parsed = JSON.parse(medications);
        return parsed.notes || 'No notes';
      } catch {
        return medications;
      }
    }
    
    return String(medications);
  };

  // Get assigned doctor name
  const getDoctorName = (doctorId) => {
    const doctor = doctors.find(doc => doc.employee_id === doctorId);
    return doctor ? `Dr. ${doctor.first_name} ${doctor.last_name}` : 'Not assigned';
  };

  // Filter plans based on search term
  const filteredPlans = treatmentPlans.filter(plan =>
    plan.patient_first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    plan.category?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    plan.diagnosis?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (Array.isArray(plan.procedures) && plan.procedures.some(proc => 
      proc.toLowerCase().includes(searchTerm.toLowerCase())
    ))
  );

  // Pagination logic
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentPlans = filteredPlans.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredPlans.length / itemsPerPage);

  const nextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const prevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  return (
    <Box bg="gray.50" minH="100vh" py={6}>
      <Container maxW="100%" px={8}>
        {/* Header */}
        <Box bg="white" px={8} py={6} borderRadius="lg" shadow="sm" mb={6}>
          <Flex justify="space-between" align="center">
            <VStack align="start" spacing={1}>
              <Heading size="lg" color="gray.900" fontWeight="600">
                Treatment Plans
              </Heading>
              <Text color="gray.600" fontSize="sm">
                Manage patient treatment protocols and medical care plans
              </Text>
            </VStack>
            <Button
              colorScheme="blue"
              leftIcon={<AddIcon />}
              onClick={handleCreateNew}
              fontWeight="500"
              size="lg"
            >
              Create Treatment Plan
            </Button>
          </Flex>
        </Box>

        {/* Search and Filters */}
        <Card mb={6} bg="white" border="1px" borderColor="gray.200" shadow="sm">
          <CardBody>
            <HStack spacing={4}>
              <InputGroup maxW="400px">
                <InputLeftElement pointerEvents="none">
                  <SearchIcon color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search by patient name, diagnosis, category, or procedures..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  bg="white"
                  size="lg"
                />
              </InputGroup>
            </HStack>
          </CardBody>
        </Card>

        {/* Treatment Plans Table */}
        <Card bg="white" border="1px" borderColor="gray.200" shadow="sm" overflowX="auto">
          <CardHeader pb={4} borderBottom="1px" borderColor="gray.100">
            <Flex justify="space-between" align="center">
              <Heading size="md" color="gray.900">Treatment Plans</Heading>
              <Text color="gray.500" fontSize="sm">
                Showing {currentPlans.length} of {filteredPlans.length} plans
              </Text>
            </Flex>
          </CardHeader>
          <CardBody p={0}>
            {loading ? (
              <Flex justify="center" py={12}>
                <VStack spacing={4}>
                  <Spinner size="xl" color="blue.500" />
                  <Text color="gray.600">Loading treatment plans...</Text>
                </VStack>
              </Flex>
            ) : (
              <>
                <Table variant="simple" size="md" minWidth="1400px">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th color="gray.600" fontWeight="600" width="150px">Patient</Th>
                      <Th color="gray.600" fontWeight="600" width="100px">Case ID</Th>
                      <Th color="gray.600" fontWeight="600" width="120px">Category</Th>
                      <Th color="gray.600" fontWeight="600" width="150px">Diagnosis</Th>
                      <Th color="gray.600" fontWeight="600" width="120px">Procedures</Th>
                      <Th color="gray.600" fontWeight="600" width="120px">Medications</Th>
                      <Th color="gray.600" fontWeight="600" width="120px">Assigned Doctor</Th>
                      <Th color="gray.600" fontWeight="600" width="100px">Status</Th>
                      <Th color="gray.600" fontWeight="600" width="100px">Priority</Th>
                      <Th color="gray.600" fontWeight="600" width="120px">Start Date</Th>
                      <Th color="gray.600" fontWeight="600" width="120px">End Date</Th>
                      <Th color="gray.600" fontWeight="600" width="140px" textAlign="center">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {currentPlans.map((plan) => (
                      <Tr key={plan.plan_id} _hover={{ bg: 'gray.50' }} transition="background 0.2s">
                        <Td fontWeight="500">
                          <VStack align="start" spacing={0}>
                            <Text fontWeight="600">
                              {plan.patient_first_name} {plan.patient_last_name}
                            </Text>
                            <Text fontSize="sm" color="gray.500">
                              Patient ID: {plan.patient_id}
                            </Text>
                          </VStack>
                        </Td>
                        <Td color="blue.600" fontWeight="600">#{plan.casesheet_id}</Td>
                        <Td>
                          <Badge colorScheme="purple" variant="subtle">
                            {plan.category || 'General'}
                          </Badge>
                        </Td>
                        <Td>
                          <Text noOfLines={2} maxW="200px" fontSize="sm">
                            {plan.diagnosis || 'Not specified'}
                          </Text>
                        </Td>
                        <Td>
                          <Text noOfLines={2} maxW="150px" fontSize="sm">
                            {formatProceduresDisplay(plan.procedures)}
                          </Text>
                        </Td>
                        <Td>
                          <Text noOfLines={2} maxW="150px" fontSize="sm">
                            {formatMedicationsDisplay(plan.medications_notes)}
                          </Text>
                        </Td>
                        <Td>
                          <Text noOfLines={2} maxW="150px" fontSize="sm">
                            {getDoctorName(plan.assigned_to)}
                          </Text>
                        </Td>
                        <Td>
                          <Badge 
                            colorScheme={getStatusColor(plan.status)}
                            borderRadius="full"
                            px={3}
                            py={1}
                            fontSize="xs"
                            fontWeight="bold"
                          >
                            {plan.status?.toUpperCase() || 'ACTIVE'}
                          </Badge>
                        </Td>
                        <Td>
                          <Badge 
                            colorScheme={getPriorityColor(plan.priority)}
                            borderRadius="full"
                            px={3}
                            py={1}
                            fontSize="xs"
                            fontWeight="bold"
                          >
                            {plan.priority?.toUpperCase() || 'NORMAL'}
                          </Badge>
                        </Td>
                        <Td>
                          {plan.start_date ? (
                            <Text fontWeight="500" fontSize="sm">
                              {new Date(plan.start_date).toLocaleDateString()}
                            </Text>
                          ) : (
                            <Text color="gray.500" fontSize="sm">Not set</Text>
                          )}
                        </Td>
                        <Td>
                          {plan.end_date ? (
                            <Text fontWeight="500" fontSize="sm">
                              {new Date(plan.end_date).toLocaleDateString()}
                            </Text>
                          ) : (
                            <Text color="gray.500" fontSize="sm">Not set</Text>
                          )}
                        </Td>
                        <Td>
                          <HStack spacing={2} justify="center">
                            <IconButton
                              icon={<EditIcon />}
                              size="sm"
                              colorScheme="blue"
                              variant="outline"
                              onClick={() => handleEdit(plan)}
                              aria-label="Edit plan"
                              _hover={{ bg: 'blue.50' }}
                            />
                            <IconButton
                              icon={<DeleteIcon />}
                              size="sm"
                              colorScheme="red"
                              variant="outline"
                              onClick={() => handleDelete(plan.plan_id)}
                              aria-label="Delete plan"
                              _hover={{ bg: 'red.50' }}
                            />
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>

                {/* Pagination */}
                {filteredPlans.length > 0 && (
                  <Flex justify="space-between" align="center" p={4} borderTop="1px" borderColor="gray.100">
                    <Text color="gray.600" fontSize="sm">
                      Page {currentPage} of {totalPages} • Showing {currentPlans.length} plans
                    </Text>
                    <HStack spacing={2}>
                      <Button
                        size="sm"
                        leftIcon={<ChevronLeftIcon />}
                        onClick={prevPage}
                        isDisabled={currentPage === 1}
                        variant="outline"
                      >
                        Previous
                      </Button>
                      <Text color="gray.600" fontSize="sm" px={2}>
                        {currentPage}
                      </Text>
                      <Button
                        size="sm"
                        rightIcon={<ChevronRightIcon />}
                        onClick={nextPage}
                        isDisabled={currentPage === totalPages}
                        variant="outline"
                      >
                        Next
                      </Button>
                    </HStack>
                  </Flex>
                )}
              </>
            )}
            {!loading && filteredPlans.length === 0 && (
              <Flex justify="center" py={12}>
                <VStack spacing={4}>
                  <Box textAlign="center">
                    <Text color="gray.600" fontSize="lg" mb={2}>
                      No treatment plans found
                    </Text>
                    <Text color="gray.500" fontSize="sm">
                      {searchTerm ? 'Try adjusting your search terms' : 'Get started by creating your first treatment plan'}
                    </Text>
                  </Box>
                  <Button
                    colorScheme="blue"
                    leftIcon={<AddIcon />}
                    onClick={handleCreateNew}
                  >
                    Create First Treatment Plan
                  </Button>
                </VStack>
              </Flex>
            )}
          </CardBody>
        </Card>

        {/* Create/Edit Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="4xl">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              {selectedPlan ? 'Edit Treatment Plan' : 'Create Treatment Plan'}
            </ModalHeader>
            <ModalBody maxH="70vh" overflowY="auto">
              <form onSubmit={handleSubmit}>
                <VStack spacing={4}>
                  <Grid templateColumns="repeat(2, 1fr)" gap={4} w="full">
                    <FormControl isRequired>
                      <FormLabel>Case Sheet</FormLabel>
                      <Select
                        name="casesheet_id"
                        value={formData.casesheet_id}
                        onChange={handleInputChange}
                      >
                        <option value="">Select Case Sheet</option>
                        {casesheets.map((casesheet) => (
                          <option key={casesheet.casesheet_id} value={casesheet.casesheet_id}>
                            Case #{casesheet.casesheet_id} - {casesheet.patient_first_name} {casesheet.patient_last_name}
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel>Category</FormLabel>
                      <Input
                        name="category"
                        value={formData.category}
                        onChange={handleInputChange}
                        placeholder="e.g., Post-operative Care"
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel>Assigned Doctor</FormLabel>
                      <Select
                        name="assigned_to"
                        value={formData.assigned_to}
                        onChange={handleInputChange}
                      >
                        <option value="">Select Doctor</option>
                        {doctors.map((doctor) => (
                          <option key={doctor.employee_id} value={doctor.employee_id}>
                            Dr. {doctor.first_name} {doctor.last_name}
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel>Priority</FormLabel>
                      <Select
                        name="priority"
                        value={formData.priority}
                        onChange={handleInputChange}
                      >
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel>Start Date</FormLabel>
                      <Input
                        type="date"
                        name="start_date"
                        value={formData.start_date}
                        onChange={handleInputChange}
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel>End Date</FormLabel>
                      <Input
                        type="date"
                        name="end_date"
                        value={formData.end_date}
                        onChange={handleInputChange}
                      />
                    </FormControl>
                  </Grid>

                  <FormControl>
                    <FormLabel>Diagnosis</FormLabel>
                    <Input
                      name="diagnosis"
                      value={formData.diagnosis}
                      onChange={handleInputChange}
                      placeholder="Enter primary diagnosis"
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel>Treatment Details</FormLabel>
                    <Textarea
                      name="details"
                      value={formData.details}
                      onChange={handleInputChange}
                      placeholder="Enter comprehensive treatment plan details..."
                      rows={3}
                    />
                  </FormControl>

                  <Grid templateColumns="repeat(2, 1fr)" gap={4} w="full">
                    <FormControl>
                      <FormLabel>Procedures</FormLabel>
                      <Textarea
                        value={proceduresInput}
                        onChange={handleProceduresChange}
                        placeholder="Enter procedures separated by commas (e.g., dressing_change, wound_check, physical_therapy)"
                        rows={3}
                        fontSize="sm"
                      />
                      <Text fontSize="xs" color="gray.500" mt={1}>
                        Separate multiple procedures with commas
                      </Text>
                    </FormControl>

                    <FormControl>
                      <FormLabel>Medications & Notes</FormLabel>
                      <Textarea
                        value={medicationsInput}
                        onChange={handleMedicationsChange}
                        placeholder="Enter medications and treatment notes as simple text"
                        rows={3}
                        fontSize="sm"
                      />
                      <Text fontSize="xs" color="gray.500" mt={1}>
                        Enter simple text for medications and notes
                      </Text>
                    </FormControl>
                  </Grid>

                  <FormControl>
                    <FormLabel>Status</FormLabel>
                    <Select
                      name="status"
                      value={formData.status}
                      onChange={handleInputChange}
                    >
                      <option value="draft">Draft</option>
                      <option value="active">Active</option>
                      <option value="in-progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </Select>
                  </FormControl>
                </VStack>
              </form>
            </ModalBody>

            <ModalFooter>
              <Button variant="outline" mr={3} onClick={onClose}>
                Cancel
              </Button>
              <Button
                colorScheme="blue"
                onClick={handleSubmit}
                isLoading={submitting}
                loadingText="Saving..."
              >
                {selectedPlan ? 'Update Plan' : 'Create Plan'}
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default TreatmentPlan;