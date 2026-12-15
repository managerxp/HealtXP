import { API_ORIGIN } from '../../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  useDisclosure,
  useToast,
  Badge,
  IconButton,
  Input,
  FormControl,
  FormLabel,
  Select,
  Textarea,
  Switch,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Card,
  CardHeader,
  CardBody,
  Flex,
  Spinner,
  Alert,
  AlertIcon,
  Container,
  InputGroup,
  InputLeftAddon,
  Divider,
  Tag,
  TagLabel,
  TagCloseButton,
  useColorModeValue
} from '@chakra-ui/react';
import { AddIcon, EditIcon, DeleteIcon, ChevronLeftIcon, ChevronRightIcon } from '@chakra-ui/icons';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;

const ConsultancyMaster = () => {
  // State Management
  const {user} = useAuth();
  const hospital_id = user?.hospital_id;
  const [consultations, setConsultations] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [filteredDoctors, setFilteredDoctors] = useState([]);
  const [taxes, setTaxes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingConsultation, setEditingConsultation] = useState(null);
  
  const [formData, setFormData] = useState({
    emp_id: '',
    department: '',
    price: '',
    currency: 'INR',
    remark: '',
    is_active: true,
    tax_id: ''
  });

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  const { isOpen: isFormOpen, onOpen: onFormOpen, onClose: onFormClose } = useDisclosure();
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
  const [deleteId, setDeleteId] = useState(null);
  
  const toast = useToast();
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  // Fetch all data on mount
  useEffect(() => {
    fetchConsultations();
    fetchDepartments();
    fetchDoctors();
    fetchTaxes();
  }, []);

  // Filter doctors based on selected department
  useEffect(() => {
    if (formData.department) {
      const filtered = doctors.filter(
        doc => doc.department === formData.department
      );
      setFilteredDoctors(filtered);
      // Reset doctor selection if current selection is not in filtered list
      if (formData.emp_id) {
        const doctorStillValid = filtered.find(d => d.employee_id === parseInt(formData.emp_id));
        if (!doctorStillValid) {
          setFormData(prev => ({ ...prev, emp_id: '' }));
        }
      }
    } else {
      setFilteredDoctors(doctors);
    }
  }, [formData.department, doctors]);

  // Fetch Consultations
  const fetchConsultations = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/consultations`,{
        params: {hospital_id}
      });
      if (response.data.success) {
        setConsultations(response.data.data);
      }
    } catch (error) {
      toast({
        title: 'Error fetching consultations',
        description: error.response?.data?.message || error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch Departments
  const fetchDepartments = async () => {
    try {
      const response = await axios.get(`${API_URL}/departments`,{
        params: {hospital_id}
      });
      if (response.data.departments) {
        setDepartments(response.data.departments.filter(d => d.is_active));
      }
    } catch (error) {
      console.error('Error fetching departments:', error);
    }
  };

  // Fetch Doctors
  const fetchDoctors = async () => {
    try {
      const response = await axios.get(`${API_URL}/employees/doctors/all`,{
        params: {hospital_id}
      });
      console.log(response.data);
      
      if (response.data.doctors) {
        setDoctors(response.data.doctors);
      }
    } catch (error) {
      console.error('Error fetching doctors:', error);
    }
  };

  // Fetch Taxes
  const fetchTaxes = async () => {
    try {
      const response = await axios.get(`${API_URL}/tax`);
      if (response.data.data) {
        setTaxes(response.data.data.filter(t => t.is_active));
      }
    } catch (error) {
      console.error('Error fetching taxes:', error);
    }
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Open form for new consultation
  const handleAddNew = () => {
    setEditingConsultation(null);
    setFormData({
      emp_id: '',
      department: '',
      price: '',
      currency: 'INR',
      remark: '',
      is_active: true,
      tax_id: ''
    });
    onFormOpen();
  };

  // Open form for editing
  const handleEdit = (consultation) => {
    setEditingConsultation(consultation);
    
    // Find doctor to get department
    const doctor = doctors.find(d => d.employee_id === consultation.emp_id);
    
    setFormData({
      emp_id: consultation.emp_id.toString(),
      department: doctor?.department || '',
      price: consultation.price,
      currency: consultation.currency,
      remark: consultation.remark || '',
      is_active: consultation.is_active,
      tax_id: consultation.tax_id?.toString() || ''
    });
    onFormOpen();
  };

  // Handle form submission
  const handleSubmit = async () => {
    // Validation
    if (!formData.emp_id || !formData.price) {
      toast({
        title: 'Validation Error',
        description: 'Please select a doctor and enter price',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setSaving(true);
    try {
      const submitData = {
        emp_id: parseInt(formData.emp_id),
        price: parseFloat(formData.price),
        currency: formData.currency,
        remark: formData.remark,
        is_active: formData.is_active,
        tax_id: formData.tax_id ? parseInt(formData.tax_id) : null
      };

      let response;
      if (editingConsultation) {
        response = await axios.put(
          `${API_URL}/consultation-master/${editingConsultation.consultation_id}`,
          submitData,{
            params: {hospital_id}
          }
        );
      } else {
        response = await axios.post(`${API_URL}/consultations`, submitData,{
            params: {hospital_id}
          });
      }

      if (response.data.success) {
        toast({
          title: editingConsultation ? 'Consultation Updated' : 'Consultation Created',
          description: response.data.message,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchConsultations();
        onFormClose();
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  // Handle delete
  const handleDeleteClick = (id) => {
    setDeleteId(id);
    onDeleteOpen();
  };

  const confirmDelete = async () => {
    try {
      const response = await axios.delete(`${API_URL}/consultations/${deleteId}`);
      if (response.data.success) {
        toast({
          title: 'Consultation Deleted',
          description: response.data.message,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchConsultations();
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      onDeleteClose();
      setDeleteId(null);
    }
  };

  // Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = consultations.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(consultations.length / itemsPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  // Get doctor name by ID
  const getDoctorName = (empId) => {
    const doctor = doctors.find(d => d.employee_id === empId);
    return doctor ? `Dr. ${doctor.first_name} ${doctor.last_name}` : 'N/A';
  };

  // Get doctor department by ID
  const getDoctorDepartment = (empId) => {
    const doctor = doctors.find(d => d.employee_id === empId);
    return doctor?.department || 'N/A';
  };

  // Get tax name by ID
  const getTaxName = (taxId) => {
    if (!taxId) return 'No Tax';
    const tax = taxes.find(t => t.tax_id === taxId);
    return tax ? `${tax.tax_name} (${tax.tax_percent}%)` : 'N/A';
  };

  return (
    <Container maxW="container.xl" py={8}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Card>
          <CardHeader>
            <Flex justify="space-between" align="center">
              <Box>
                <Heading size="lg" color="blue.600">Consultation Master</Heading>
                <Text color="gray.600" mt={1}>
                  Manage consultation fees and service mappings
                </Text>
              </Box>
              <Button
                leftIcon={<AddIcon />}
                colorScheme="blue"
                onClick={handleAddNew}
              >
                Add Consultation
              </Button>
            </Flex>
          </CardHeader>
        </Card>

        {/* Table Card */}
        <Card>
          <CardBody>
            {loading ? (
              <Flex justify="center" align="center" minH="400px">
                <Spinner size="xl" color="blue.500" />
              </Flex>
            ) : consultations.length === 0 ? (
              <Alert status="info">
                <AlertIcon />
                No consultations found. Click "Add Consultation" to create one.
              </Alert>
            ) : (
              <>
                <Box overflowX="auto">
                  <Table variant="simple">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th>ID</Th>
                        <Th>Doctor Name</Th>
                        <Th>Department</Th>
                        <Th isNumeric>Price</Th>
                        <Th>Tax</Th>
                        <Th>Status</Th>
                        <Th>Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {currentItems.map((consultation) => (
                        <Tr key={consultation.consultation_id} _hover={{ bg: 'gray.50' }}>
                          <Td fontWeight="medium">{consultation.consultation_id}</Td>
                          <Td>
                            <Text fontWeight="medium">{getDoctorName(consultation.emp_id)}</Text>
                          </Td>
                          <Td>
                            <Tag colorScheme="purple" size="sm">
                              {getDoctorDepartment(consultation.emp_id)}
                            </Tag>
                          </Td>
                          <Td isNumeric fontWeight="bold">
                            {consultation.currency} {parseFloat(consultation.price).toFixed(2)}
                          </Td>
                          <Td>
                            <Text fontSize="sm" color="gray.600">
                              {getTaxName(consultation.tax_id)}
                            </Text>
                          </Td>
                          <Td>
                            <Badge colorScheme={consultation.is_active ? 'green' : 'red'}>
                              {consultation.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </Td>
                          <Td>
                            <HStack spacing={2}>
                              <IconButton
                                icon={<EditIcon />}
                                size="sm"
                                colorScheme="blue"
                                variant="ghost"
                                onClick={() => handleEdit(consultation)}
                                aria-label="Edit"
                              />
                              <IconButton
                                icon={<DeleteIcon />}
                                size="sm"
                                colorScheme="red"
                                variant="ghost"
                                onClick={() => handleDeleteClick(consultation.consultation_id)}
                                aria-label="Delete"
                              />
                            </HStack>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>

                {/* Pagination */}
                {totalPages > 1 && (
                  <Flex justify="space-between" align="center" mt={4}>
                    <Text color="gray.600" fontSize="sm">
                      Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, consultations.length)} of {consultations.length} entries
                    </Text>
                    <HStack spacing={2}>
                      <IconButton
                        icon={<ChevronLeftIcon />}
                        size="sm"
                        onClick={() => paginate(currentPage - 1)}
                        isDisabled={currentPage === 1}
                        aria-label="Previous page"
                      />
                      {[...Array(totalPages)].map((_, index) => (
                        <Button
                          key={index + 1}
                          size="sm"
                          onClick={() => paginate(index + 1)}
                          colorScheme={currentPage === index + 1 ? 'blue' : 'gray'}
                          variant={currentPage === index + 1 ? 'solid' : 'ghost'}
                        >
                          {index + 1}
                        </Button>
                      ))}
                      <IconButton
                        icon={<ChevronRightIcon />}
                        size="sm"
                        onClick={() => paginate(currentPage + 1)}
                        isDisabled={currentPage === totalPages}
                        aria-label="Next page"
                      />
                    </HStack>
                  </Flex>
                )}
              </>
            )}
          </CardBody>
        </Card>
      </VStack>

      {/* Add/Edit Modal */}
      <Modal isOpen={isFormOpen} onClose={onFormClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            {editingConsultation ? 'Edit Consultation' : 'Add New Consultation'}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              {/* Department Selection */}
              <FormControl isRequired>
                <FormLabel>Department</FormLabel>
                <Select
                  name="department"
                  value={formData.department}
                  onChange={handleInputChange}
                  placeholder="Select Department"
                >
                  {departments.map((dept) => (
                    <option key={dept.dept_id} value={dept.department}>
                      {dept.department}
                    </option>
                  ))}
                </Select>
              </FormControl>

              {/* Doctor Selection */}
              <FormControl isRequired>
                <FormLabel>Doctor</FormLabel>
                <Select
                  name="emp_id"
                  value={formData.emp_id}
                  onChange={handleInputChange}
                  placeholder="Select Doctor"
                  isDisabled={!formData.department}
                >
                  {filteredDoctors.map((doctor) => (
                    <option key={doctor.employee_id} value={doctor.employee_id}>
                      Dr. {doctor.first_name} {doctor.last_name} - {doctor.specialization}
                    </option>
                  ))}
                </Select>
                {formData.department && filteredDoctors.length === 0 && (
                  <Text fontSize="sm" color="orange.500" mt={1}>
                    No doctors available in this department
                  </Text>
                )}
              </FormControl>

              <Divider />

              {/* Price */}
              <FormControl isRequired>
                <FormLabel>Consultation Fee</FormLabel>
                <InputGroup>
                  <InputLeftAddon children={formData.currency} />
                  <Input
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleInputChange}
                    placeholder="Enter price"
                    min="0"
                    step="0.01"
                  />
                </InputGroup>
              </FormControl>

              {/* Currency */}
              <FormControl>
                <FormLabel>Currency</FormLabel>
                <Select
                  name="currency"
                  value={formData.currency}
                  onChange={handleInputChange}
                >
                  <option value="INR">INR - Indian Rupee</option>
                  <option value="USD">USD - US Dollar</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="GBP">GBP - British Pound</option>
                </Select>
              </FormControl>

              {/* Tax Selection (Optional) */}
              <FormControl>
                <FormLabel>
                  Tax <Text as="span" fontSize="sm" color="gray.500">(Optional)</Text>
                </FormLabel>
                <Select
                  name="tax_id"
                  value={formData.tax_id}
                  onChange={handleInputChange}
                  placeholder="Select Tax (Optional)"
                >
                  {taxes.map((tax) => (
                    <option key={tax.tax_id} value={tax.tax_id}>
                      {tax.tax_name} ({tax.tax_code}) - {tax.tax_percent}%
                    </option>
                  ))}
                </Select>
              </FormControl>

              {/* Remark */}
              <FormControl>
                <FormLabel>Remarks</FormLabel>
                <Textarea
                  name="remark"
                  value={formData.remark}
                  onChange={handleInputChange}
                  placeholder="Enter any remarks or notes"
                  rows={3}
                />
              </FormControl>

              {/* Active Status */}
              <FormControl display="flex" alignItems="center">
                <FormLabel mb="0">Active Status</FormLabel>
                <Switch
                  name="is_active"
                  isChecked={formData.is_active}
                  onChange={handleInputChange}
                  colorScheme="green"
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onFormClose}>
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              onClick={handleSubmit}
              isLoading={saving}
              loadingText="Saving..."
            >
              {editingConsultation ? 'Update' : 'Create'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={isDeleteOpen} onClose={onDeleteClose} isCentered>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Confirm Delete</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Alert status="warning" borderRadius="md">
              <AlertIcon />
              <Box>
                <Text fontWeight="bold">Are you sure you want to delete this consultation?</Text>
                <Text fontSize="sm" mt={1}>This action cannot be undone.</Text>
              </Box>
            </Alert>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onDeleteClose}>
              Cancel
            </Button>
            <Button colorScheme="red" onClick={confirmDelete}>
              Delete
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default ConsultancyMaster;
