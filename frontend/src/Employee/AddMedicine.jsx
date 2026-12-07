// MedicineManagement.jsx (Fixed version)
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Button,
  useDisclosure,
  useToast,
  Flex,
  Input,
  Select,
  HStack,
  Tag,
  TagLabel,
  TagCloseButton,
  Text,
  VStack,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  Badge,
  Skeleton,
  Stack,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Textarea,
  Avatar,
} from '@chakra-ui/react';
import { AddIcon, EditIcon, DeleteIcon, DownloadIcon } from '@chakra-ui/icons';

const MedicineManagement = () => {
  const [medicines, setMedicines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    category_id: '',
    is_active: '',
  });
  const [pagination, setPagination] = useState({
    current_page: 1,
    total_pages: 1,
    total_records: 0,
  });
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [formData, setFormData] = useState({
    medicine_name: '',
    category_id: '',
    manufacturer_name: '',
    strength: '',
    scientific_name: '',
    mfd_date: '',
    exp_date: '',
    batch_no: '',
    purchase_date: '',
    invoice_no: '',
    notes: '',
    is_active: true,
  });
  const [invoiceFile, setInvoiceFile] = useState(null);
  const [existingInvoice, setExistingInvoice] = useState(null);
  const toast = useToast();

  // Fetch categories
  const fetchCategories = async () => {
    try {
      const response = await fetch('http://localhost:6100/api/medicine-categories');
      const data = await response.json();
      if (data.success) {
        setCategories(data.data);
      }
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  // Fetch medicines - FIXED VERSION
  const fetchMedicines = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        ...filters,
      });

      // Remove empty filters
      Object.keys(filters).forEach(key => {
        if (filters[key] === '') {
          params.delete(key);
        }
      });

      console.log('Fetching medicines from:', `http://localhost:6100/api/medicines/?${params}`);
      
      const response = await fetch(`http://localhost:6100/api/medicines/?${params}`);
      const result = await response.json();
      
      console.log('Full API response:', result);
      console.log('Medicines data received:', result.data);
      console.log('Number of medicines:', result.data?.length);
      
      if (result.success) {
        // Ensure we're setting the array properly
        const medicinesData = Array.isArray(result.data) ? result.data : [];
        console.log('Setting medicines state with:', medicinesData);
        setMedicines(medicinesData);
        
        // Set pagination data
        const paginationData = result.pagination || {
          current_page: 1,
          total_pages: 1,
          total_records: medicinesData.length,
        };
        setPagination(paginationData);
      } else {
        console.error('API returned success: false');
        setMedicines([]);
        setPagination({
          current_page: 1,
          total_pages: 1,
          total_records: 0,
        });
      }
    } catch (error) {
      console.error('Error fetching medicines:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch medicines',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setMedicines([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
    fetchMedicines();
  }, []);

  useEffect(() => {
    fetchMedicines(1);
  }, [filters]);

  // Form handlers
  const resetForm = () => {
    setFormData({
      medicine_name: '',
      category_id: '',
      manufacturer_name: '',
      strength: '',
      scientific_name: '',
      mfd_date: '',
      exp_date: '',
      batch_no: '',
      purchase_date: '',
      invoice_no: '',
      notes: '',
      is_active: true,
    });
    setInvoiceFile(null);
    setExistingInvoice(null);
  };

  const handleCreate = () => {
    setSelectedMedicine(null);
    resetForm();
    onOpen();
  };

  const handleEdit = (medicine) => {
    console.log('Editing medicine:', medicine);
    setSelectedMedicine(medicine);
    setFormData({
      medicine_name: medicine.medicine_name || '',
      category_id: medicine.category_id || '',
      manufacturer_name: medicine.manufacturer_name || '',
      strength: medicine.strength || '',
      scientific_name: medicine.scientific_name || '',
      mfd_date: medicine.mfd_date ? medicine.mfd_date.split('T')[0] : '',
      exp_date: medicine.exp_date ? medicine.exp_date.split('T')[0] : '',
      batch_no: medicine.batch_no || '',
      purchase_date: medicine.purchase_date ? medicine.purchase_date.split('T')[0] : '',
      invoice_no: medicine.invoice_no || '',
      notes: medicine.notes || '',
      is_active: medicine.is_active !== undefined ? medicine.is_active : true,
    });
    setExistingInvoice(medicine.invoice_upload);
    onOpen();
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'application/pdf'];
      const maxSize = 5 * 1024 * 1024;

      if (!allowedTypes.includes(file.type)) {
        toast({
          title: 'Invalid file type',
          description: 'Please upload JPEG, PNG, GIF, or PDF files only',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      if (file.size > maxSize) {
        toast({
          title: 'File too large',
          description: 'Please upload files smaller than 5MB',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      setInvoiceFile(file);
    }
  };

  const removeInvoice = () => {
    setInvoiceFile(null);
    setExistingInvoice(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormLoading(true);

    try {
      const submitData = new FormData();
      
      Object.keys(formData).forEach(key => {
        if (formData[key] !== null && formData[key] !== undefined) {
          submitData.append(key, formData[key]);
        }
      });

      if (invoiceFile) {
        submitData.append('invoice_upload', invoiceFile);
      }

      // Use different endpoints for create and update
      let url, method;
      if (selectedMedicine) {
        // Update existing medicine
        url = `http://localhost:6100/api/medicines/${selectedMedicine.medicine_id}`;
        method = 'PUT';
      } else {
        // Create new medicine - using POST /api/medicines/create
        url = 'http://localhost:6100/api/medicines/create';
        method = 'POST';
      }

      const response = await fetch(url, {
        method,
        body: submitData,
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: 'Success',
          description: selectedMedicine ? 'Medicine updated successfully' : 'Medicine created successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchMedicines(pagination.current_page); // Refresh the list
        onClose();
        resetForm();
      } else {
        throw new Error(data.message || 'Operation failed');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setFormLoading(false);
    }
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  // Action handlers
  const handleDelete = async (medicineId) => {
    if (window.confirm('Are you sure you want to delete this medicine?')) {
      try {
        const response = await fetch(`http://localhost:6100/api/medicines/${medicineId}`, {
          method: 'DELETE',
        });
        const data = await response.json();
        
        if (data.success) {
          toast({
            title: 'Success',
            description: 'Medicine deleted successfully',
            status: 'success',
            duration: 3000,
            isClosable: true,
          });
          fetchMedicines(pagination.current_page);
        }
      } catch (error) {
        toast({
          title: 'Error',
          description: 'Failed to delete medicine',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    }
  };

  const handleToggleStatus = async (medicineId) => {
    try {
      const response = await fetch(`http://localhost:6100/api/medicines/${medicineId}/toggle-status`, {
        method: 'PATCH',
      });
      const data = await response.json();
      
      if (data.success) {
        toast({
          title: 'Success',
          description: `Medicine ${data.data.is_active ? 'activated' : 'deactivated'} successfully`,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchMedicines(pagination.current_page);
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update medicine status',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleViewInvoice = async (medicineId) => {
    try {
      const response = await fetch(`http://localhost:6100/api/medicines/${medicineId}/invoice`);
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
      } else {
        toast({
          title: 'Error',
          description: 'Invoice not found',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to download invoice',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters({
      search: '',
      category_id: '',
      is_active: '',
    });
  };

  const hasActiveFilters = Object.values(filters).some(value => value !== '');

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString();
    } catch (error) {
      return 'Invalid Date';
    }
  };

  return (
    <Box bg="white" minH="100vh" py={8}>
      <Container maxW="container.xl">
        <VStack spacing={6} align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center">
            <Box>
              <Heading size="lg" color="gray.700" mb={2}>
                Medicine Management
              </Heading>
              <Text color="gray.500">
                Manage your medicine inventory efficiently
              </Text>
            </Box>
            <Button
              leftIcon={<AddIcon />}
              colorScheme="blue"
              size="lg"
              onClick={handleCreate}
            >
              Add Medicine
            </Button>
          </Flex>

          {/* Debug Info - Remove in production */}

          {/* Filters */}
          <Box bg="white" p={6} borderRadius="lg" shadow="sm" border="1px" borderColor="gray.100">
            <Heading size="md" color="gray.700" mb={4}>
              Filters
            </Heading>
            <Flex gap={4} flexWrap="wrap">
              <Input
                placeholder="Search medicines..."
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                maxW="300px"
                size="lg"
              />
              <Select
                placeholder="Select Category"
                value={filters.category_id}
                onChange={(e) => handleFilterChange('category_id', e.target.value)}
                maxW="250px"
                size="lg"
              >
                {categories.map(category => (
                  <option key={category.category_id} value={category.category_id}>
                    {category.category_name}
                  </option>
                ))}
              </Select>
              <Select
                placeholder="Status"
                value={filters.is_active}
                onChange={(e) => handleFilterChange('is_active', e.target.value)}
                maxW="200px"
                size="lg"
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </Select>
              {hasActiveFilters && (
                <Button
                  variant="outline"
                  onClick={clearFilters}
                  size="lg"
                >
                  Clear Filters
                </Button>
              )}
            </Flex>

            {/* Active Filters Display */}
            {hasActiveFilters && (
              <Box mt={4}>
                <Text fontSize="sm" color="gray.600" mb={2}>
                  Active Filters:
                </Text>
                <HStack spacing={2}>
                  {filters.search && (
                    <Tag size="md" colorScheme="blue" borderRadius="full">
                      <TagLabel>Search: {filters.search}</TagLabel>
                      <TagCloseButton onClick={() => handleFilterChange('search', '')} />
                    </Tag>
                  )}
                  {filters.category_id && (
                    <Tag size="md" colorScheme="green" borderRadius="full">
                      <TagLabel>
                        Category: {categories.find(c => c.category_id == filters.category_id)?.category_name}
                      </TagLabel>
                      <TagCloseButton onClick={() => handleFilterChange('category_id', '')} />
                    </Tag>
                  )}
                  {filters.is_active && (
                    <Tag size="md" colorScheme="purple" borderRadius="full">
                      <TagLabel>Status: {filters.is_active === 'true' ? 'Active' : 'Inactive'}</TagLabel>
                      <TagCloseButton onClick={() => handleFilterChange('is_active', '')} />
                    </Tag>
                  )}
                </HStack>
              </Box>
            )}
          </Box>

          {/* Medicines Table */}
          <Box bg="white" borderRadius="lg" shadow="sm" border="1px" borderColor="gray.100" overflow="hidden">
            {loading ? (
              <Stack p={6}>
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} height="40px" />
                ))}
              </Stack>
            ) : (
              <>
                <Table variant="simple">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th color="gray.600">Medicine Name</Th>
                      <Th color="gray.600">Category</Th>
                      <Th color="gray.600">Manufacturer</Th>
                      <Th color="gray.600">Batch No</Th>
                      <Th color="gray.600">Expiry Date</Th>
                      <Th color="gray.600">Status</Th>
                      <Th color="gray.600" textAlign="center">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {medicines && medicines.length > 0 ? (
                      medicines.map((medicine) => (
                        <Tr key={medicine.medicine_id} _hover={{ bg: 'gray.50' }}>
                          <Td>
                            <Flex direction="column">
                              <Text fontWeight="medium" color="gray.700">
                                {medicine.medicine_name || 'N/A'}
                              </Text>
                              {medicine.scientific_name && (
                                <Text fontSize="sm" color="gray.500">
                                  {medicine.scientific_name}
                                </Text>
                              )}
                            </Flex>
                          </Td>
                          <Td>
                            <Badge colorScheme="blue" variant="subtle">
                              {medicine.category_name || 'Uncategorized'}
                            </Badge>
                          </Td>
                          <Td color="gray.600">{medicine.manufacturer_name || 'N/A'}</Td>
                          <Td color="gray.600">{medicine.batch_no || 'N/A'}</Td>
                          <Td color="gray.600">
                            {formatDate(medicine.exp_date)}
                          </Td>
                          <Td>
                            <Badge
                              colorScheme={medicine.is_active ? 'green' : 'red'}
                              variant="subtle"
                              cursor="pointer"
                              onClick={() => handleToggleStatus(medicine.medicine_id)}
                            >
                              {medicine.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </Td>
                          <Td>
                            <Flex gap={2} justify="center">
                              <Tooltip label="Edit Medicine">
                                <IconButton
                                  icon={<EditIcon />}
                                  size="sm"
                                  colorScheme="blue"
                                  variant="ghost"
                                  onClick={() => handleEdit(medicine)}
                                />
                              </Tooltip>
                              
                              <Tooltip label="View Invoice">
                                <IconButton
                                  icon={<DownloadIcon />}
                                  size="sm"
                                  colorScheme="green"
                                  variant="ghost"
                                  onClick={() => handleViewInvoice(medicine.medicine_id)}
                                  isDisabled={!medicine.invoice_upload}
                                />
                              </Tooltip>
                              
                              <Tooltip label="Delete Medicine">
                                <IconButton
                                  icon={<DeleteIcon />}
                                  size="sm"
                                  colorScheme="red"
                                  variant="ghost"
                                  onClick={() => handleDelete(medicine.medicine_id)}
                                />
                              </Tooltip>
                            </Flex>
                          </Td>
                        </Tr>
                      ))
                    ) : (
                      <Tr>
                        <Td colSpan={7} textAlign="center" py={8}>
                          <Text color="gray.500" fontSize="lg">
                            No medicines found. {hasActiveFilters ? 'Try clearing filters.' : 'Create your first medicine to get started.'}
                          </Text>
                        </Td>
                      </Tr>
                    )}
                  </Tbody>
                </Table>

                {/* Pagination */}
                {pagination.total_pages > 1 && (
                  <Flex justify="space-between" align="center" p={4} borderTop="1px" borderColor="gray.100">
                    <Text color="gray.600">
                      Showing {((pagination.current_page - 1) * 10) + 1} to{' '}
                      {Math.min(pagination.current_page * 10, pagination.total_records)} of{' '}
                      {pagination.total_records} entries
                    </Text>
                    <Flex gap={2}>
                      <Button
                        size="sm"
                        isDisabled={pagination.current_page === 1}
                        onClick={() => fetchMedicines(pagination.current_page - 1)}
                      >
                        Previous
                      </Button>
                      <Button
                        size="sm"
                        isDisabled={pagination.current_page === pagination.total_pages}
                        onClick={() => fetchMedicines(pagination.current_page + 1)}
                      >
                        Next
                      </Button>
                    </Flex>
                  </Flex>
                )}
              </>
            )}
          </Box>
        </VStack>

        {/* Medicine Form Modal */}
        <Modal isOpen={isOpen} onClose={handleClose} size="xl">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader color="gray.700">
              {selectedMedicine ? 'Edit Medicine' : 'Add New Medicine'}
            </ModalHeader>
            <ModalCloseButton />
            
            <form onSubmit={handleSubmit}>
              <ModalBody>
                <VStack spacing={4}>
                  {/* Basic Information */}
                  <HStack width="100%" spacing={4}>
                    <FormControl isRequired>
                      <FormLabel color="gray.700">Medicine Name</FormLabel>
                      <Input
                        name="medicine_name"
                        value={formData.medicine_name}
                        onChange={handleInputChange}
                        placeholder="Enter medicine name"
                        size="lg"
                      />
                    </FormControl>
                    
                    <FormControl isRequired>
                      <FormLabel color="gray.700">Category</FormLabel>
                      <Select
                        name="category_id"
                        value={formData.category_id}
                        onChange={handleInputChange}
                        placeholder="Select category"
                        size="lg"
                      >
                        {categories.map(category => (
                          <option key={category.category_id} value={category.category_id}>
                            {category.category_name}
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                  </HStack>

                  <HStack width="100%" spacing={4}>
                    <FormControl isRequired>
                      <FormLabel color="gray.700">Manufacturer</FormLabel>
                      <Input
                        name="manufacturer_name"
                        value={formData.manufacturer_name}
                        onChange={handleInputChange}
                        placeholder="Enter manufacturer name"
                        size="lg"
                      />
                    </FormControl>
                    
                    <FormControl>
                      <FormLabel color="gray.700">Strength</FormLabel>
                      <Input
                        name="strength"
                        value={formData.strength}
                        onChange={handleInputChange}
                        placeholder="e.g., 500mg, 10ml"
                        size="lg"
                      />
                    </FormControl>
                  </HStack>

                  <FormControl>
                    <FormLabel color="gray.700">Scientific Name</FormLabel>
                    <Input
                      name="scientific_name"
                      value={formData.scientific_name}
                      onChange={handleInputChange}
                      placeholder="Enter scientific name"
                      size="lg"
                    />
                  </FormControl>

                  {/* Batch Information */}
                  <HStack width="100%" spacing={4}>
                    <FormControl isRequired>
                      <FormLabel color="gray.700">Batch Number</FormLabel>
                      <Input
                        name="batch_no"
                        value={formData.batch_no}
                        onChange={handleInputChange}
                        placeholder="Enter batch number"
                        size="lg"
                      />
                    </FormControl>
                    
                    <FormControl>
                      <FormLabel color="gray.700">Manufactured Date</FormLabel>
                      <Input
                        name="mfd_date"
                        type="date"
                        value={formData.mfd_date}
                        onChange={handleInputChange}
                        size="lg"
                      />
                    </FormControl>
                  </HStack>

                  <HStack width="100%" spacing={4}>
                    <FormControl isRequired>
                      <FormLabel color="gray.700">Expiry Date</FormLabel>
                      <Input
                        name="exp_date"
                        type="date"
                        value={formData.exp_date}
                        onChange={handleInputChange}
                        size="lg"
                      />
                    </FormControl>
                    
                    <FormControl>
                      <FormLabel color="gray.700">Purchase Date</FormLabel>
                      <Input
                        name="purchase_date"
                        type="date"
                        value={formData.purchase_date}
                        onChange={handleInputChange}
                        size="lg"
                      />
                    </FormControl>
                  </HStack>

                  {/* Invoice Information */}
                  <HStack width="100%" spacing={4}>
                    <FormControl>
                      <FormLabel color="gray.700">Invoice Number</FormLabel>
                      <Input
                        name="invoice_no"
                        value={formData.invoice_no}
                        onChange={handleInputChange}
                        placeholder="Enter invoice number"
                        size="lg"
                      />
                    </FormControl>
                    
                    <FormControl>
                      <FormLabel color="gray.700">Status</FormLabel>
                      <Select
                        name="is_active"
                        value={formData.is_active}
                        onChange={handleInputChange}
                        size="lg"
                      >
                        <option value={true}>Active</option>
                        <option value={false}>Inactive</option>
                      </Select>
                    </FormControl>
                  </HStack>

                  {/* File Upload */}
                  <FormControl>
                    <FormLabel color="gray.700">Invoice Upload</FormLabel>
                    <VStack align="start" spacing={3}>
                      {!invoiceFile && !existingInvoice && (
                        <Input
                          type="file"
                          accept=".jpg,.jpeg,.png,.gif,.pdf"
                          onChange={handleFileChange}
                          size="lg"
                          p={1}
                        />
                      )}
                      
                      {(invoiceFile || existingInvoice) && (
                        <HStack spacing={3} p={3} bg="gray.50" borderRadius="md" width="100%">
                          <Avatar 
                            size="sm" 
                            bg="blue.500" 
                            icon={<Text fontSize="xs">PDF</Text>}
                          />
                          <Box flex={1}>
                            <Text fontWeight="medium" color="gray.700">
                              {invoiceFile ? invoiceFile.name : 'Existing Invoice'}
                            </Text>
                            <Text fontSize="sm" color="gray.500">
                              {invoiceFile ? `Size: ${(invoiceFile.size / 1024 / 1024).toFixed(2)}MB` : 'Uploaded previously'}
                            </Text>
                          </Box>
                          <IconButton
                            icon={<DeleteIcon />}
                            size="sm"
                            colorScheme="red"
                            variant="ghost"
                            onClick={removeInvoice}
                          />
                        </HStack>
                      )}
                      
                      <Text fontSize="sm" color="gray.500">
                        Supported formats: JPEG, PNG, GIF, PDF (Max 5MB)
                      </Text>
                    </VStack>
                  </FormControl>

                  {/* Notes */}
                  <FormControl>
                    <FormLabel color="gray.700">Notes</FormLabel>
                    <Textarea
                      name="notes"
                      value={formData.notes}
                      onChange={handleInputChange}
                      placeholder="Additional notes..."
                      size="lg"
                      rows={3}
                    />
                  </FormControl>
                </VStack>
              </ModalBody>

              <ModalFooter>
                <Button variant="outline" mr={3} onClick={handleClose}>
                  Cancel
                </Button>
                <Button
                  colorScheme="blue"
                  type="submit"
                  isLoading={formLoading}
                  loadingText={selectedMedicine ? 'Updating...' : 'Creating...'}
                  size="lg"
                >
                  {selectedMedicine ? 'Update Medicine' : 'Create Medicine'}
                </Button>
              </ModalFooter>
            </form>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default MedicineManagement;