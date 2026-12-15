import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  VStack,
  HStack,
  Text,
  Heading,
  Card,
  CardHeader,
  CardBody,
  Grid,
  GridItem,
  Textarea,
  Input,
  Button,
  Select,
  FormControl,
  FormLabel,
  IconButton,
  Badge,
  Container,
  useToast,
  SimpleGrid,
  Divider,
  Spinner,
  useColorModeValue,
  Checkbox,
  Tab,
  Tabs,
  TabList,
  TabPanel,
  TabPanels,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Alert,
  AlertIcon,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Portal,
  InputGroup,
  InputLeftElement,
  Flex,
  Stack,
  Tag,
  TagLabel,
  TagCloseButton,
  Wrap,
  WrapItem
} from '@chakra-ui/react';
import { 
  ChevronLeftIcon, 
  DeleteIcon, 
  AddIcon, 
  ViewIcon, 
  CalendarIcon, 
  TimeIcon,
  EditIcon,
  ChevronDownIcon,
  SearchIcon,
  InfoIcon,
} from '@chakra-ui/icons';
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const AddTestPage = () => {
  const { visit_id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, employeeId } = useAuth();
  const hospitalId = user?.hospital_id; 
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [deleteOrderId, setDeleteOrderId] = useState(null);
  
  const [visitData, setVisitData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [labTests, setLabTests] = useState([]);
  const [filteredTests, setFilteredTests] = useState([]);
  const [existingOrders, setExistingOrders] = useState([]);
  const [selectedTests, setSelectedTests] = useState([]);
  const [activeTab, setActiveTab] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [categories, setCategories] = useState([]);
  const [serviceMappings, setServiceMappings] = useState([]);
  const [formData, setFormData] = useState({
    priority: 'routine',
    notes: ''
  });

  const priorityOptions = [
    { value: 'routine', label: 'Routine', color: 'green' },
    { value: 'urgent', label: 'Urgent', color: 'orange' },
    { value: 'stat', label: 'STAT', color: 'red' }
  ];

  const statusColors = {
    ordered: 'blue',
    'in-progress': 'orange',
    completed: 'green',
    cancelled: 'red'
  };

  useEffect(() => {
    if (visit_id && hospitalId) {
      fetchVisitDetails();
      fetchExistingOrders();
      fetchLabTests();
      fetchServiceMappings();
    }
  }, [visit_id, hospitalId]);

  useEffect(() => {
    let filtered = [...labTests];
    
    if (selectedCategory) {
      filtered = filtered.filter(test => test.category_id === parseInt(selectedCategory));
    }
    
    if (searchTerm) {
      filtered = filtered.filter(test =>
        test.test_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (test.test_id && test.test_id.toString().includes(searchTerm))
      );
    }
    
    setFilteredTests(filtered);
  }, [labTests, selectedCategory, searchTerm]);

  const fetchVisitDetails = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/OPD-visits/${visit_id}?hospital_id=${hospitalId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch visit details');
      
      const data = await response.json();
      if (data.success) {
        setVisitData(data.data);
      }
    } catch (error) {
      console.error('Error fetching visit details:', error);
      toast({
        title: 'Error',
        description: 'Failed to load visit details',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchExistingOrders = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/investigations/visit/${visit_id}?hospital_id=${hospitalId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch existing orders');
      
      const data = await response.json();
      if (data.success) {
        setExistingOrders(data.data);
      }
    } catch (error) {
      console.error('Error fetching existing orders:', error);
    }
  };

  const fetchLabTests = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/lab-test-master/?hospital_id=${hospitalId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch lab tests');
      
      const data = await response.json();
      if (data.success) {
        setLabTests(data.data);
        setFilteredTests(data.data);
        
        const uniqueCategories = [...new Set(data.data.map(test => test.category_id))];
        const categoryNames = await fetchCategoryNames(uniqueCategories);
        setCategories(categoryNames);
      }
    } catch (error) {
      console.error('Error fetching lab tests:', error);
      toast({
        title: 'Error',
        description: 'Failed to load lab tests',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const fetchServiceMappings = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/revised-service-map?hospital_id=${hospitalId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch service mappings');
      
      const data = await response.json();
      if (data.data) {
        setServiceMappings(data.data);
        console.log('Service mappings loaded:', data.data);
      }
    } catch (error) {
      console.error('Error fetching service mappings:', error);
    }
  };

  const fetchCategoryNames = async (categoryIds) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/lab-test-category?hospital_id=${hospitalId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) throw new Error('Failed to fetch categories');
      
      const data = await response.json();
      if (data.success && Array.isArray(data.data)) {
        const categoriesMap = data.data
          .filter(cat => categoryIds.includes(cat.category_id))
          .map(cat => ({
            id: cat.category_id,
            name: cat.category_name
          }));
        
        return categoriesMap;
      }
      
      return [];
    } catch (error) {
      console.error('Error fetching category names:', error);
      return [];
    }
  };

  const getServiceMappingForTest = (testId) => {
    // Find service mapping where service_type is 'labtest' and service_ref_id matches test_id
    const mapping = serviceMappings.find(
      m => m.service_type === 'labtest' && m.service_ref_id === testId
    );
    return mapping || null;
  };

  const handleSave = async () => {
    if (selectedTests.length === 0) {
      toast({
        title: 'Warning',
        description: 'Please select at least one test',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      
      const orders = [];
      const notesObject = formData.notes.trim() ? { instructions: formData.notes } : null;

      // Create order for each selected test
      for (const test of selectedTests) {
        if (!test.test_id) {
          toast({
            title: 'Error',
            description: `Test "${test.test_name}" is missing test ID`,
            status: 'error',
            duration: 3000,
            isClosable: true,
          });
          throw new Error(`Test ID missing for: ${test.test_name}`);
        }
        
        // Get service mapping for this test
        const serviceMapping = getServiceMappingForTest(test.test_id);
        
        if (!serviceMapping) {
          toast({
            title: 'Error',
            description: `No service mapping found for test: ${test.test_name} (ID: ${test.test_id})`,
            status: 'error',
            duration: 5000,
            isClosable: true,
          });
          throw new Error(`No service mapping for test: ${test.test_name}`);
        }

        console.log(`Service mapping for ${test.test_name}:`, serviceMapping);
        
        orders.push({
          hospital_id: hospitalId,
          test_type: 'lab',
          test_name: test.test_name,
          test_id: parseInt(test.test_id),
          priority: formData.priority,
          notes: notesObject,
          ordered_by: parseInt(employeeId),
          visit_id: visit_id,
          patient_id: visitData.patient_id,
          umr_no: visitData.umr_no,
          service_id: serviceMapping.service_id,
          service_price: parseFloat(serviceMapping.price),
          service_name: serviceMapping.service_name,
          currency: serviceMapping.currency || 'INR'
        });
      }

      console.log('Sending orders with service mapping:', orders);

      // Send each order with service mapping data
      const orderPromises = orders.map(order => 
        fetch(`${BaseUrl}/investigations/create`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            visit_id: order.visit_id,
            patient_id: order.patient_id,
            hospital_id: order.hospital_id,
            test_type: order.test_type,
            test_name: order.test_name,
            test_id: order.test_id,
            priority: order.priority,
            notes: order.notes,
            ordered_by: order.ordered_by,
            umr_no: order.umr_no,
            service_id: order.service_id,
            service_price: order.service_price,
            service_name: order.service_name,
            currency: order.currency
          })
        })
      );

      const responses = await Promise.all(orderPromises);
      const results = [];
      
      for (const response of responses) {
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          console.error('Response error:', errorData);
          throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
        }
        const result = await response.json();
        results.push(result);
      }

      const allSuccess = results.every(result => result.success);
      
      if (allSuccess) {
        toast({
          title: 'Success',
          description: `${orders.length} test order(s) created successfully`,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchExistingOrders();
        setSelectedTests([]);
        setFormData({
          priority: 'routine',
          notes: ''
        });
        setSearchTerm('');
        setSelectedCategory('');
        setActiveTab(1);
      } else {
        throw new Error('Some orders failed');
      }
    } catch (error) {
      console.error('Error creating test orders:', error);
      toast({
        title: 'Error',
        description: `Failed to create test orders: ${error.message}`,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestSelection = (testId, isSelected) => {
    const test = labTests.find(t => t.test_id === testId);
    if (isSelected) {
      setSelectedTests(prev => [...prev, test]);
    } else {
      setSelectedTests(prev => prev.filter(t => t.test_id !== testId));
    }
  };

  const removeSelectedTest = (testId) => {
    setSelectedTests(prev => prev.filter(t => t.test_id !== testId));
  };

  const handleEditOrder = (orderId) => {
    navigate(`/edit-investigation/${orderId}`);
  };

  const handleDeleteClick = (orderId) => {
    setDeleteOrderId(orderId);
    onOpen();
  };

  const handleDeleteOrder = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/investigations/${deleteOrderId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to delete order');
      
      const data = await response.json();
      if (data.success) {
        toast({
          title: 'Success',
          description: 'Test order deleted successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchExistingOrders();
        onClose();
      } else {
        throw new Error(data.message || 'Failed to delete order');
      }
    } catch (error) {
      console.error('Error deleting order:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete test order',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const getCategoryName = (categoryId) => {
    const category = categories.find(c => c.id === categoryId);
    return category ? category.name : 'Uncategorized';
  };

  const getTestPrice = (testId) => {
    const mapping = getServiceMappingForTest(testId);
    return mapping ? parseFloat(mapping.price) : null;
  };

  if (loading && !visitData) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text fontSize="lg" color="gray.600">Loading patient details...</Text>
        </VStack>
      </Box>
    );
  }

  if (!visitData) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <Text fontSize="xl" color="gray.600">Visit not found</Text>
      </Box>
    );
  }

  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const sidebarBg = useColorModeValue('white', 'gray.800');
  const hoverBg = useColorModeValue('gray.50', 'gray.700');

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box bg="white" borderBottom="1px" borderColor={borderColor} py={6} shadow="sm">
        <Container maxW="container.xl">
          <HStack justify="space-between" align="center">
            <HStack spacing={4}>
              <IconButton
                icon={<ChevronLeftIcon />}
                onClick={() => navigate(-1)}
                variant="ghost"
                aria-label="Go back"
                size="lg"
                borderRadius="full"
              />
              <VStack align="start" spacing={1}>
                <Heading size="lg" color="gray.800" fontWeight="bold">
                  Order Laboratory Tests
                </Heading>
                <HStack spacing={4} color="gray.600">
                  <Text fontSize="md">
                    <strong>Visit #{visitData.visit_id}</strong> • {visitData.patient_name}
                  </Text>
                  <Text>•</Text>
                  <Text>UMR: {visitData.umr_no}</Text>
                </HStack>
              </VStack>
            </HStack>
            
            <HStack spacing={3}>
              <Button 
                variant="outline" 
                onClick={() => navigate(-1)}
                size="lg"
              >
                Cancel
              </Button>
              <Button 
                colorScheme="blue" 
                onClick={handleSave}
                isLoading={saving}
                loadingText="Ordering..."
                size="lg"
                leftIcon={<AddIcon />}
                isDisabled={selectedTests.length === 0}
              >
                Order Tests ({selectedTests.length})
              </Button>
            </HStack>
          </HStack>
        </Container>
      </Box>

      <Container maxW="container.xl" py={8}>
        <Tabs 
          colorScheme="blue" 
          index={activeTab} 
          onChange={setActiveTab}
          variant="enclosed"
        >
          <TabList mb={6} bg="white" borderRadius="lg" p={1} shadow="sm">
            <Tab fontWeight="semibold" _selected={{ color: 'white', bg: 'blue.500' }}>
              <HStack spacing={2}>
                <AddIcon />
                <Text>New Orders</Text>
                {selectedTests.length > 0 && (
                  <Badge colorScheme="blue" borderRadius="full">
                    {selectedTests.length}
                  </Badge>
                )}
              </HStack>
            </Tab>
            <Tab fontWeight="semibold" _selected={{ color: 'white', bg: 'blue.500' }}>
              <HStack spacing={2}>
                <ViewIcon />
                <Text>Existing Orders</Text>
                {existingOrders.length > 0 && (
                  <Badge colorScheme="blue" borderRadius="full">
                    {existingOrders.length}
                  </Badge>
                )}
              </HStack>
            </Tab>
          </TabList>

          <TabPanels>
            {/* New Orders Tab */}
            <TabPanel px={0}>
              <Grid templateColumns={{ base: "1fr", lg: "1fr 400px" }} gap={8}>
                <GridItem>
                  <VStack align="stretch" spacing={6}>
                    <Alert status="info" borderRadius="lg">
                      <AlertIcon />
                      <Text fontSize="sm">
                        <strong>Note:</strong> Select laboratory tests from the list below. Each test will be automatically billed through the service mapping.
                      </Text>
                    </Alert>

                    <Card bg={cardBg} shadow="md" borderRadius="xl">
                      <CardBody>
                        <FormControl>
                          <FormLabel fontWeight="semibold" color="gray.700">
                            Priority Level
                          </FormLabel>
                          <Select
                            value={formData.priority}
                            onChange={(e) => setFormData(prev => ({ ...prev, priority: e.target.value }))}
                            size="lg"
                            borderRadius="lg"
                          >
                            {priorityOptions.map(option => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </Select>
                        </FormControl>
                      </CardBody>
                    </Card>

                    <Card bg={cardBg} shadow="md" borderRadius="xl">
                      <CardBody>
                        <VStack align="stretch" spacing={4}>
                          <FormControl>
                            <FormLabel fontWeight="semibold" color="gray.700">
                              Filter by Category
                            </FormLabel>
                            <Select
                              value={selectedCategory}
                              onChange={(e) => setSelectedCategory(e.target.value)}
                              size="lg"
                              borderRadius="lg"
                              placeholder="All Categories"
                            >
                              {categories.map(category => (
                                <option key={category.id} value={category.id}>
                                  {category.name}
                                </option>
                              ))}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontWeight="semibold" color="gray.700">
                              Search Tests
                            </FormLabel>
                            <InputGroup>
                              <InputLeftElement pointerEvents="none">
                                <SearchIcon color="gray.400" />
                              </InputLeftElement>
                              <Input
                                placeholder="Search by test name or ID..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                size="lg"
                                borderRadius="lg"
                              />
                            </InputGroup>
                          </FormControl>

                          {(selectedCategory || searchTerm) && (
                            <Wrap spacing={2}>
                              {selectedCategory && (
                                <WrapItem>
                                  <Tag size="md" borderRadius="full" variant="solid" colorScheme="blue">
                                    <TagLabel>Category: {getCategoryName(parseInt(selectedCategory))}</TagLabel>
                                    <TagCloseButton onClick={() => setSelectedCategory('')} />
                                  </Tag>
                                </WrapItem>
                              )}
                              {searchTerm && (
                                <WrapItem>
                                  <Tag size="md" borderRadius="full" variant="solid" colorScheme="blue">
                                    <TagLabel>Search: {searchTerm}</TagLabel>
                                    <TagCloseButton onClick={() => setSearchTerm('')} />
                                  </Tag>
                                </WrapItem>
                              )}
                            </Wrap>
                          )}

                          {loading ? (
                            <Box textAlign="center" py={8}>
                              <Spinner size="lg" color="blue.500" />
                              <Text mt={4} color="gray.600">Loading laboratory tests...</Text>
                            </Box>
                          ) : (
                            <Box 
                              border="1px" 
                              borderColor="gray.200" 
                              borderRadius="lg" 
                              maxH="500px" 
                              overflowY="auto"
                            >
                              {filteredTests.length === 0 ? (
                                <Box p={8} textAlign="center">
                                  <Text color="gray.500">
                                    {searchTerm || selectedCategory 
                                      ? 'No tests found matching your criteria' 
                                      : 'No laboratory tests available'}
                                  </Text>
                                </Box>
                              ) : (
                                <SimpleGrid columns={1} spacing={0}>
                                  {filteredTests.map((test, index) => {
                                    const price = getTestPrice(test.test_id);
                                    const hasMapping = price !== null;
                                    
                                    return (
                                      <Box
                                        key={test.test_id}
                                        p={4}
                                        borderBottom={index < filteredTests.length - 1 ? "1px" : "none"}
                                        borderColor="gray.100"
                                        bg={selectedTests.some(t => t.test_id === test.test_id) ? 'blue.50' : 'white'}
                                        cursor={hasMapping ? "pointer" : "not-allowed"}
                                        _hover={{ bg: hasMapping ? 'gray.50' : 'gray.100' }}
                                        onClick={() => {
                                          if (hasMapping) {
                                            handleTestSelection(test.test_id, !selectedTests.some(t => t.test_id === test.test_id));
                                          }
                                        }}
                                        opacity={hasMapping ? 1 : 0.6}
                                      >
                                        <HStack justify="space-between" align="start">
                                          <HStack spacing={3} align="start" flex={1}>
                                            <Checkbox
                                              isChecked={selectedTests.some(t => t.test_id === test.test_id)}
                                              colorScheme="blue"
                                              size="lg"
                                              mt={1}
                                              pointerEvents="none"
                                              isDisabled={!hasMapping}
                                            />
                                            <VStack align="start" spacing={2} flex={1}>
                                              <HStack spacing={2} wrap="wrap">
                                                <Text fontWeight="semibold" color="gray.800" fontSize="md">
                                                  {test.test_name}
                                                </Text>
                                                <Badge colorScheme="green" variant="subtle" fontSize="sm">
                                                  {getCategoryName(test.category_id)}
                                                </Badge>
                                                {price && (
                                                  <Badge colorScheme="purple" variant="subtle" fontSize="sm">
                                                    ₹{price}
                                                  </Badge>
                                                )}
                                                {!hasMapping && (
                                                  <Badge colorScheme="red" variant="subtle" fontSize="sm">
                                                    No Price
                                                  </Badge>
                                                )}
                                              </HStack>
                                              <HStack spacing={2}>
                                                <Badge colorScheme="blue" variant="subtle" fontSize="sm">
                                                  ID: {test.test_id}
                                                </Badge>
                                                {test.parameters && test.parameters.length > 0 && (
                                                  <Badge colorScheme="purple" variant="subtle" fontSize="sm">
                                                    {test.parameters.length} parameters
                                                  </Badge>
                                                )}
                                              </HStack>
                                              {test.parameters && test.parameters.length > 0 && (
                                                <Text fontSize="sm" color="gray.500">
                                                  Parameters: {test.parameters.map(p => p.name).join(', ').substring(0, 100)}
                                                  {test.parameters.map(p => p.name).join(', ').length > 100 ? '...' : ''}
                                                </Text>
                                              )}
                                            </VStack>
                                          </HStack>
                                          {hasMapping ? (
                                            <Badge colorScheme="blue" borderRadius="full">
                                              Lab Test
                                            </Badge>
                                          ) : (
                                            <Badge colorScheme="red" borderRadius="full">
                                              No Mapping
                                            </Badge>
                                          )}
                                        </HStack>
                                      </Box>
                                    );
                                  })}
                                </SimpleGrid>
                              )}
                            </Box>
                          )}
                        </VStack>
                      </CardBody>
                    </Card>

                    <Card bg={cardBg} shadow="md" borderRadius="xl">
                      <CardBody>
                        <FormControl>
                          <FormLabel fontWeight="semibold" color="gray.700">
                            Clinical Notes & Instructions
                          </FormLabel>
                          <Textarea
                            value={formData.notes}
                            onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                            placeholder="Any special instructions, preparation requirements, or clinical notes..."
                            rows={3}
                            size="lg"
                            borderRadius="lg"
                          />
                        </FormControl>
                      </CardBody>
                    </Card>
                  </VStack>
                </GridItem>

                <GridItem>
                  <Card bg={sidebarBg} shadow="lg" borderRadius="xl" position="sticky" top="24">
                    <CardHeader bg="blue.500" borderTopRadius="xl">
                      <Heading size="md" color="white" textAlign="center">
                        Order Summary
                      </Heading>
                    </CardHeader>
                    <CardBody>
                      <VStack align="stretch" spacing={6}>
                        <Box>
                          <Text fontWeight="bold" color="gray.700" mb={3} fontSize="lg">
                            Selected Tests ({selectedTests.length})
                          </Text>
                          
                          {selectedTests.length === 0 ? (
                            <Alert status="info" borderRadius="lg">
                              <AlertIcon />
                              No tests selected yet
                            </Alert>
                          ) : (
                            <VStack align="stretch" spacing={3} maxH="400px" overflowY="auto">
                              {selectedTests.map((test, index) => {
                                const price = getTestPrice(test.test_id);
                                return (
                                  <Box 
                                    key={test.test_id} 
                                    p={3}
                                    border="2px"
                                    borderColor="blue.200"
                                    borderRadius="lg"
                                    bg="blue.50"
                                  >
                                    <HStack justify="space-between" align="start">
                                      <VStack align="start" spacing={1} flex={1}>
                                        <Text fontWeight="bold" color="gray.800">
                                          {test.test_name}
                                        </Text>
                                        <HStack spacing={2}>
                                          <Badge 
                                            colorScheme="blue" 
                                            variant="subtle"
                                            fontSize="sm"
                                          >
                                            ID: {test.test_id}
                                          </Badge>
                                          <Badge 
                                            colorScheme="green"
                                            fontSize="sm"
                                          >
                                            {getCategoryName(test.category_id)}
                                          </Badge>
                                          {price && (
                                            <Badge 
                                              colorScheme="purple"
                                              fontSize="sm"
                                            >
                                              ₹{price}
                                            </Badge>
                                          )}
                                          {test.parameters && test.parameters.length > 0 && (
                                            <Badge 
                                              colorScheme="purple"
                                              fontSize="sm"
                                            >
                                              {test.parameters.length} parameters
                                            </Badge>
                                          )}
                                        </HStack>
                                      </VStack>
                                      <IconButton
                                        icon={<DeleteIcon />}
                                        size="sm"
                                        colorScheme="red"
                                        variant="ghost"
                                        onClick={() => removeSelectedTest(test.test_id)}
                                        aria-label="Remove test"
                                      />
                                    </HStack>
                                  </Box>
                                );
                              })}
                            </VStack>
                          )}
                        </Box>

                        {/* Total Amount */}
                        {selectedTests.length > 0 && (
                          <Box p={4} border="1px solid" borderColor="green.200" borderRadius="lg" bg="green.50">
                            <HStack justify="space-between">
                              <Text fontWeight="bold" color="green.800">Total Amount:</Text>
                              <Text fontWeight="bold" color="green.600" fontSize="xl">
                                ₹{selectedTests.reduce((total, test) => {
                                  const price = getTestPrice(test.test_id);
                                  return total + (price || 0);
                                }, 0).toFixed(2)}
                              </Text>
                            </HStack>
                          </Box>
                        )}

                        <Box p={4} border="1px" borderColor={borderColor} borderRadius="lg" bg="gray.50">
                          <VStack align="stretch" spacing={3}>
                            <Text fontWeight="bold" color="gray.800" fontSize="lg" mb={2}>
                              Order Details
                            </Text>
                            
                            <HStack justify="space-between">
                              <Text fontSize="sm" color="gray.600">Test Type:</Text>
                              <Badge 
                                colorScheme="blue"
                                borderRadius="full"
                                px={3}
                                py={1}
                              >
                                Laboratory Test
                              </Badge>
                            </HStack>
                            
                            <HStack justify="space-between">
                              <Text fontSize="sm" color="gray.600">Priority:</Text>
                              <Badge 
                                colorScheme={priorityOptions.find(p => p.value === formData.priority)?.color}
                                borderRadius="full"
                                px={3}
                                py={1}
                              >
                                {formData.priority.toUpperCase()}
                              </Badge>
                            </HStack>
                            
                            <HStack justify="space-between">
                              <Text fontSize="sm" color="gray.600">Ordered By:</Text>
                              <Text fontSize="sm" fontWeight="semibold">Dr. {user?.name || 'User'}</Text>
                            </HStack>

                            <Divider />
                            
                            <HStack justify="space-between">
                              <Text fontWeight="bold" color="gray.800">Total Tests:</Text>
                              <Text fontWeight="bold" color="blue.600" fontSize="xl">
                                {selectedTests.length}
                              </Text>
                            </HStack>
                          </VStack>
                        </Box>

                        {selectedTests.length > 0 && (
                          <Alert status="success" borderRadius="lg">
                            <AlertIcon />
                            <Text fontSize="sm">
                              <strong>Ready to order!</strong> Tests will be automatically billed through service mapping.
                            </Text>
                          </Alert>
                        )}

                        <Button 
                          colorScheme="blue" 
                          onClick={handleSave}
                          isLoading={saving}
                          loadingText="Ordering Tests..."
                          size="lg"
                          height="60px"
                          fontSize="lg"
                          fontWeight="bold"
                          borderRadius="lg"
                          isDisabled={selectedTests.length === 0}
                          shadow="md"
                        >
                          Confirm Test Order
                        </Button>
                      </VStack>
                    </CardBody>
                  </Card>
                </GridItem>
              </Grid>
            </TabPanel>

            {/* Existing Orders Tab */}
            <TabPanel px={0}>
              <Card bg={cardBg} shadow="md" borderRadius="xl" overflow="hidden">
                <CardHeader bg="blue.500">
                  <Heading size="md" color="white" fontWeight="bold">
                    Existing Laboratory Orders
                  </Heading>
                  <Text color="blue.100" mt={2}>
                    {existingOrders.length} orders found for this visit
                  </Text>
                </CardHeader>
                <CardBody p={0}>
                  {existingOrders.length === 0 ? (
                    <Box p={8} textAlign="center">
                      <Text color="gray.500" fontSize="lg">
                        No existing orders found for this visit.
                      </Text>
                      <Button 
                        colorScheme="blue" 
                        mt={4}
                        onClick={() => setActiveTab(0)}
                        leftIcon={<AddIcon />}
                      >
                        Add New Orders
                      </Button>
                    </Box>
                  ) : (
                    <Box overflow="hidden">
                      <Table variant="simple">
                        <Thead bg="gray.50">
                          <Tr>
                            <Th fontWeight="bold" color="gray.700">Test Details</Th>
                            <Th fontWeight="bold" color="gray.700">Test ID</Th>
                            <Th fontWeight="bold" color="gray.700">Priority</Th>
                            <Th fontWeight="bold" color="gray.700">Status</Th>
                            <Th fontWeight="bold" color="gray.700">Ordered By</Th>
                            <Th fontWeight="bold" color="gray.700">Date & Time</Th>
                            <Th fontWeight="bold" color="gray.700">Actions</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {existingOrders.map((order) => (
                            <Tr 
                              key={order.order_id} 
                              _hover={{ bg: hoverBg }}
                            >
                              <Td>
                                <VStack align="start" spacing={1}>
                                  <Text fontWeight="semibold">{order.test_name}</Text>
                                  {order.notes?.instructions && (
                                    <Text fontSize="sm" color="gray.600" fontStyle="italic">
                                      Note: {order.notes.instructions}
                                    </Text>
                                  )}
                                </VStack>
                              </Td>
                              <Td>
                                <Badge 
                                  colorScheme="gray" 
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                >
                                  {order.test_id || 'N/A'}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge 
                                  colorScheme={
                                    order.priority === 'stat' ? 'red' : 
                                    order.priority === 'urgent' ? 'orange' : 'green'
                                  }
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                >
                                  {order.priority.toUpperCase()}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge 
                                  colorScheme={statusColors[order.status] || 'gray'}
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                >
                                  {order.status.replace('-', ' ').toUpperCase()}
                                </Badge>
                              </Td>
                              <Td>
                                <VStack align="start" spacing={0}>
                                  <Text fontWeight="medium">{order.doctor_name}</Text>
                                  <Text fontSize="sm" color="gray.600">{order.doctor_designation}</Text>
                                </VStack>
                              </Td>
                              <Td>
                                <VStack align="start" spacing={0}>
                                  <HStack spacing={1}>
                                    <CalendarIcon color="gray.500" size="12px" />
                                    <Text fontSize="sm">
                                      {new Date(order.created_at).toLocaleDateString()}
                                    </Text>
                                  </HStack>
                                  <HStack spacing={1}>
                                    <TimeIcon color="gray.500" size="12px" />
                                    <Text fontSize="sm">
                                      {new Date(order.created_at).toLocaleTimeString()}
                                    </Text>
                                  </HStack>
                                </VStack>
                              </Td>
                              <Td>
                                <Menu>
                                  <MenuButton
                                    as={Button}
                                    rightIcon={<ChevronDownIcon />}
                                    variant="ghost"
                                    size="sm"
                                  >
                                    Actions                                  </MenuButton>
                                  <Portal>
                                    <MenuList>
                                      <MenuItem 
                                        icon={<EditIcon />}
                                        onClick={() => handleEditOrder(order.order_id)}
                                      >
                                        Edit Order
                                      </MenuItem>
                                      <MenuItem 
                                        icon={<DeleteIcon />}
                                        onClick={() => handleDeleteClick(order.order_id)}
                                        color="red.500"
                                      >
                                        Delete Order
                                      </MenuItem>
                                    </MenuList>
                                  </Portal>
                                </Menu>
                              </Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </Box>
                  )}
                </CardBody>
              </Card>

              {existingOrders.length > 0 && (
                <Box mt={6} textAlign="center">
                  <Button 
                    colorScheme="blue" 
                    onClick={() => setActiveTab(0)}
                    leftIcon={<AddIcon />}
                    size="lg"
                  >
                    Add More Tests
                  </Button>
                </Box>
              )}
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Container>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Delete Test Order</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text>Are you sure you want to delete this test order? This action cannot be undone.</Text>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button colorScheme="red" onClick={handleDeleteOrder}>
              Delete Order
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default AddTestPage;