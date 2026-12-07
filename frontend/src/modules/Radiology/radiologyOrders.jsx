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
  Stack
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
  InfoIcon
} from '@chakra-ui/icons';
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const AddradiologyOrders = () => {
  const { casesheetId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, employeeId } = useAuth();
  const hospitalId = user?.hospital_id ;
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [deleteOrderId, setDeleteOrderId] = useState(null);
  
  const [casesheet, setCasesheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [radiologyProcedures, setRadiologyProcedures] = useState([]);
  const [filteredRadiology, setFilteredRadiology] = useState([]);
  const [existingOrders, setExistingOrders] = useState([]);
  const [selectedTests, setSelectedTests] = useState([]);
  const [activeTab, setActiveTab] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedModality, setSelectedModality] = useState('');
  const [formData, setFormData] = useState({
    priority: 'routine',
    notes: ''
  });

  // Radiology modalities from your database
  const modalities = [
    { value: 'X-Ray', label: 'X-Ray', color: 'orange' },
    { value: 'MRI', label: 'MRI Scan', color: 'purple' },
    { value: 'CT Scan', label: 'CT Scan', color: 'cyan' },
    { value: 'Ultrasound', label: 'Ultrasound', color: 'teal' },
    { value: 'PET Scan', label: 'PET Scan', color: 'red' },
    { value: 'Mammography', label: 'Mammography', color: 'pink' },
    { value: 'Fluoroscopy', label: 'Fluoroscopy', color: 'blue' },
    { value: 'DEXA Scan', label: 'DEXA Scan', color: 'green' }
  ];

  // Priority options
  const priorityOptions = [
    { value: 'routine', label: 'Routine', color: 'green' },
    { value: 'urgent', label: 'Urgent', color: 'orange' },
    { value: 'stat', label: 'STAT', color: 'red' }
  ];

  const statusColors = {
    ORDERED: 'blue',
    'IN PROGRESS': 'orange',
    COMPLETED: 'green',
    CANCELLED: 'red'
  };

  useEffect(() => {
    fetchCasesheetDetails();
    fetchExistingOrders();
    fetchRadiologyProcedures();
  }, [casesheetId]);

  useEffect(() => {
    // Filter radiology procedures based on selected modality
    if (selectedModality) {
      const filtered = radiologyProcedures.filter(
        proc => proc.modality === selectedModality && proc.is_active === true
      );
      setFilteredRadiology(filtered);
    } else {
      setFilteredRadiology(radiologyProcedures.filter(proc => proc.is_active === true));
    }
  }, [selectedModality, radiologyProcedures]);

  const fetchCasesheetDetails = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/casesheets/${casesheetId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch casesheet');
      
      const data = await response.json();
      if (data.success) {
        setCasesheet(data.data);
      }
    } catch (error) {
      console.error('Error fetching casesheet:', error);
      toast({
        title: 'Error',
        description: 'Failed to load casesheet details',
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
      const response = await fetch(`${BaseUrl}/radiology-orders?casesheet_id=${casesheetId}`, {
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

  const fetchRadiologyProcedures = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/radiology-master?hospital_id=${hospitalId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch radiology procedures');
      
      const data = await response.json();
      if (data.success) {
        setRadiologyProcedures(data.data);
        setFilteredRadiology(data.data.filter(proc => proc.is_active === true));
      }
    } catch (error) {
      console.error('Error fetching radiology procedures:', error);
      toast({
        title: 'Error',
        description: 'Failed to load radiology procedures',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Filter radiology based on search term
  const filteredRadiologyTests = filteredRadiology.filter(proc =>
    proc.radiology_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (proc.radiology_id && proc.radiology_id.toString().includes(searchTerm))
  );

  const handleSave = async () => {
    if (selectedTests.length === 0) {
      toast({
        title: 'Warning',
        description: 'Please select at least one radiology procedure',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      
      // Create orders for each selected radiology procedure
      const orderPromises = selectedTests.map(test => 
        fetch(`${BaseUrl}/radiology-orders`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            hospital_id: parseInt(hospitalId),
            patient_id: parseInt(casesheet.patient_id),
            casesheet_id: parseInt(casesheetId),
            radiology_id: test.radiology_id,
            order_status: 'ORDERED',
            notes: formData.notes,
            created_by: parseInt(employeeId)
          })
        })
      );

      const responses = await Promise.all(orderPromises);
      let allSuccess = true;
      
      for (const response of responses) {
        if (!response.ok) {
          allSuccess = false;
          const errorData = await response.json().catch(() => ({}));
          console.error('Response error:', errorData);
          throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
        }
      }

      if (allSuccess) {
        toast({
          title: 'Success',
          description: `${selectedTests.length} radiology order(s) created successfully`,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        
        fetchExistingOrders();
        setSelectedTests([]);
        setSelectedModality('');
        setSearchTerm('');
        setFormData({
          priority: 'routine',
          notes: ''
        });
        setActiveTab(1);
      }
    } catch (error) {
      console.error('Error creating radiology orders:', error);
      toast({
        title: 'Error',
        description: `Failed to create radiology orders: ${error.message}`,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestSelection = (test) => {
    const isSelected = selectedTests.some(t => t.radiology_id === test.radiology_id);
    
    if (!isSelected) {
      setSelectedTests(prev => [...prev, test]);
    } else {
      setSelectedTests(prev => prev.filter(t => t.radiology_id !== test.radiology_id));
    }
  };

  const removeSelectedTest = (radiologyId) => {
    setSelectedTests(prev => prev.filter(t => t.radiology_id !== radiologyId));
  };

  const handleEditOrder = (orderId) => {
    navigate(`/edit-radiology-order/${orderId}`);
  };

  const handleDeleteClick = (orderId) => {
    setDeleteOrderId(orderId);
    onOpen();
  };

  const handleDeleteOrder = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/radiology-orders/${deleteOrderId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ updated_by: parseInt(employeeId) })
      });

      if (!response.ok) throw new Error('Failed to cancel order');
      
      const data = await response.json();
      if (data.success) {
        toast({
          title: 'Success',
          description: 'Radiology order cancelled successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchExistingOrders();
        onClose();
      } else {
        throw new Error(data.message || 'Failed to cancel order');
      }
    } catch (error) {
      console.error('Error cancelling order:', error);
      toast({
        title: 'Error',
        description: 'Failed to cancel radiology order',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const getModalityColor = (modality) => {
    const mod = modalities.find(m => m.value === modality);
    return mod ? mod.color : 'gray';
  };

  if (loading && !casesheet) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text fontSize="lg" color="gray.600">Loading patient details...</Text>
        </VStack>
      </Box>
    );
  }

  if (!casesheet) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <Text fontSize="xl" color="gray.600">Casesheet not found</Text>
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
                  Order Radiology Procedures
                </Heading>
                <HStack spacing={4} color="gray.600">
                  <Text fontSize="md">
                    <strong>Case #{casesheet.casesheet_id}</strong> • {casesheet.first_name} {casesheet.last_name}
                  </Text>
                  <Text>•</Text>
                  <Text>Patient ID: {casesheet.patient_id}</Text>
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
                Order Radiology ({selectedTests.length})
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
                {/* Test Selection Area */}
                <GridItem>
                  <VStack align="stretch" spacing={6}>
                    {/* Info Alert */}
                    <Alert status="info" borderRadius="lg">
                      <AlertIcon />
                      <Text fontSize="sm">
                        <strong>Note:</strong> Select radiology procedures by modality and name. Orders will be created with ORDERED status.
                      </Text>
                    </Alert>

                    {/* Priority Selection */}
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

                    {/* Radiology Tests Section */}
                    <Card bg={cardBg} shadow="md" borderRadius="xl">
                      <CardBody>
                        <VStack align="stretch" spacing={4}>
                          {/* Modality Filter */}
                          <FormControl>
                            <FormLabel fontWeight="semibold" color="gray.700">
                              Filter by Modality
                            </FormLabel>
                            <Select
                              value={selectedModality}
                              onChange={(e) => setSelectedModality(e.target.value)}
                              size="lg"
                              borderRadius="lg"
                              placeholder="All Modalities"
                            >
                              {modalities.map(modality => (
                                <option key={modality.value} value={modality.value}>
                                  {modality.label}
                                </option>
                              ))}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontWeight="semibold" color="gray.700">
                              Search Radiology Procedures
                            </FormLabel>
                            <InputGroup>
                              <InputLeftElement pointerEvents="none">
                                <SearchIcon color="gray.400" />
                              </InputLeftElement>
                              <Input
                                placeholder="Search by procedure name or ID..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                size="lg"
                                borderRadius="lg"
                              />
                            </InputGroup>
                          </FormControl>

                          {loading ? (
                            <Box textAlign="center" py={8}>
                              <Spinner size="lg" color="blue.500" />
                              <Text mt={4} color="gray.600">Loading radiology procedures...</Text>
                            </Box>
                          ) : (
                            <Box 
                              border="1px" 
                              borderColor="gray.200" 
                              borderRadius="lg" 
                              maxH="500px" 
                              overflowY="auto"
                            >
                              {filteredRadiologyTests.length === 0 ? (
                                <Box p={8} textAlign="center">
                                  <Text color="gray.500">
                                    {searchTerm || selectedModality 
                                      ? 'No procedures found matching your criteria' 
                                      : 'No radiology procedures available'}
                                  </Text>
                                </Box>
                              ) : (
                                <SimpleGrid columns={1} spacing={0}>
                                  {filteredRadiologyTests.map((proc, index) => (
                                    <Box
                                      key={proc.radiology_id}
                                      p={4}
                                      borderBottom={index < filteredRadiologyTests.length - 1 ? "1px" : "none"}
                                      borderColor="gray.100"
                                      bg={selectedTests.some(t => t.radiology_id === proc.radiology_id) 
                                        ? 'blue.50' : 'white'}
                                      cursor="pointer"
                                      _hover={{ bg: 'gray.50' }}
                                      onClick={() => handleTestSelection(proc)}
                                    >
                                      <HStack justify="space-between" align="start">
                                        <HStack spacing={3} align="start" flex={1}>
                                          <Checkbox
                                            isChecked={selectedTests.some(t => t.radiology_id === proc.radiology_id)}
                                            colorScheme="blue"
                                            size="lg"
                                            mt={1}
                                            pointerEvents="none"
                                          />
                                          <VStack align="start" spacing={1} flex={1}>
                                            <HStack spacing={2} wrap="wrap">
                                              <Badge 
                                                colorScheme={getModalityColor(proc.modality)}
                                                borderRadius="full"
                                                px={2}
                                                py={1}
                                              >
                                                {proc.modality}
                                              </Badge>
                                              <Text fontWeight="semibold" color="gray.800" fontSize="md">
                                                {proc.radiology_name}
                                              </Text>
                                            </HStack>
                                            {proc.description && (
                                              <Text fontSize="sm" color="gray.600">
                                                {proc.description}
                                              </Text>
                                            )}
                                            <HStack spacing={2}>
                                              <Badge colorScheme="gray" variant="subtle" fontSize="xs">
                                                ID: {proc.radiology_id}
                                              </Badge>
                                              <Badge 
                                                colorScheme={proc.is_active ? 'green' : 'red'} 
                                                variant="subtle" 
                                                fontSize="xs"
                                              >
                                                {proc.is_active ? 'Active' : 'Inactive'}
                                              </Badge>
                                            </HStack>
                                          </VStack>
                                        </HStack>
                                        <Badge colorScheme="purple" borderRadius="full">
                                          Radiology
                                        </Badge>
                                      </HStack>
                                    </Box>
                                  ))}
                                </SimpleGrid>
                              )}
                            </Box>
                          )}
                        </VStack>
                      </CardBody>
                    </Card>

                    {/* Clinical Notes */}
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
                            rows={4}
                            size="lg"
                            borderRadius="lg"
                          />
                        </FormControl>
                      </CardBody>
                    </Card>
                  </VStack>
                </GridItem>

                {/* Order Summary Sidebar */}
                <GridItem>
                  <Card bg={sidebarBg} shadow="lg" borderRadius="xl" position="sticky" top="24">
                    <CardHeader bg="blue.500" borderTopRadius="xl">
                      <Heading size="md" color="white" textAlign="center">
                        Order Summary
                      </Heading>
                    </CardHeader>
                    <CardBody>
                      <VStack align="stretch" spacing={6}>
                        {/* Selected Tests */}
                        <Box>
                          <Text fontWeight="bold" color="gray.700" mb={3} fontSize="lg">
                            Selected Procedures ({selectedTests.length})
                          </Text>
                          
                          {selectedTests.length === 0 ? (
                            <Alert status="info" borderRadius="lg">
                              <AlertIcon />
                              No radiology procedures selected yet
                            </Alert>
                          ) : (
                            <VStack align="stretch" spacing={3} maxH="400px" overflowY="auto">
                              {selectedTests.map((test, index) => (
                                <Box 
                                  key={test.radiology_id} 
                                  p={3}
                                  border="2px"
                                  borderColor="purple.200"
                                  borderRadius="lg"
                                  bg="purple.50"
                                >
                                  <HStack justify="space-between" align="start">
                                    <VStack align="start" spacing={1} flex={1}>
                                      <HStack spacing={2} wrap="wrap">
                                        <Badge 
                                          colorScheme={getModalityColor(test.modality)}
                                          borderRadius="full"
                                          fontSize="xs"
                                          px={2}
                                          py={1}
                                        >
                                          {test.modality}
                                        </Badge>
                                        <Text fontWeight="bold" color="gray.800">
                                          {test.radiology_name}
                                        </Text>
                                      </HStack>
                                      <HStack spacing={2}>
                                        <Badge 
                                          colorScheme="purple" 
                                          variant="subtle"
                                          fontSize="xs"
                                        >
                                          ID: {test.radiology_id}
                                        </Badge>
                                        <Badge 
                                          colorScheme="purple" 
                                          fontSize="xs"
                                        >
                                          Radiology
                                        </Badge>
                                      </HStack>
                                      {test.description && (
                                        <Text fontSize="xs" color="gray.600">
                                          {test.description.length > 100 
                                            ? `${test.description.substring(0, 100)}...` 
                                            : test.description}
                                        </Text>
                                      )}
                                    </VStack>
                                    <IconButton
                                      icon={<DeleteIcon />}
                                      size="sm"
                                      colorScheme="red"
                                      variant="ghost"
                                      onClick={() => removeSelectedTest(test.radiology_id)}
                                      aria-label="Remove procedure"
                                    />
                                  </HStack>
                                </Box>
                              ))}
                            </VStack>
                          )}
                        </Box>

                        {/* Order Details */}
                        <Box p={4} border="1px" borderColor={borderColor} borderRadius="lg" bg="gray.50">
                          <VStack align="stretch" spacing={3}>
                            <Text fontWeight="bold" color="gray.800" fontSize="lg" mb={2}>
                              Order Details
                            </Text>
                            
                            <HStack justify="space-between">
                              <Text fontSize="sm" color="gray.600">Test Type:</Text>
                              <Badge 
                                colorScheme="purple"
                                borderRadius="full"
                                px={3}
                                py={1}
                              >
                                Radiology / Imaging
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
                              <Text fontWeight="bold" color="gray.800">Total Procedures:</Text>
                              <Text fontWeight="bold" color="blue.600" fontSize="xl">
                                {selectedTests.length}
                              </Text>
                            </HStack>
                          </VStack>
                        </Box>

                        {/* Order Status Info */}
                        {selectedTests.length > 0 && (
                          <Alert status="success" borderRadius="lg">
                            <AlertIcon />
                            <Text fontSize="sm">
                              <strong>Ready to order!</strong> All selected procedures will be ordered with status "ORDERED".
                            </Text>
                          </Alert>
                        )}

                        {/* Action Button */}
                        <Button 
                          colorScheme="blue" 
                          onClick={handleSave}
                          isLoading={saving}
                          loadingText="Ordering Procedures..."
                          size="lg"
                          height="60px"
                          fontSize="lg"
                          fontWeight="bold"
                          borderRadius="lg"
                          isDisabled={selectedTests.length === 0}
                          shadow="md"
                        >
                          Confirm Radiology Order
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
                    Existing Radiology Orders
                  </Heading>
                  <Text color="blue.100" mt={2}>
                    {existingOrders.length} orders found for this case
                  </Text>
                </CardHeader>
                <CardBody p={0}>
                  {existingOrders.length === 0 ? (
                    <Box p={8} textAlign="center">
                      <Text color="gray.500" fontSize="lg">
                        No existing radiology orders found for this case.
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
                    <Box overflow="auto">
                      <Table variant="simple">
                        <Thead bg="gray.50">
                          <Tr>
                            <Th fontWeight="bold" color="gray.700">Procedure Details</Th>
                            <Th fontWeight="bold" color="gray.700">ID</Th>
                            <Th fontWeight="bold" color="gray.700">Modality</Th>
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
                                  <Text fontWeight="semibold">{order.radiology_name}</Text>
                                  {order.notes && (
                                    <Text fontSize="sm" color="gray.600" fontStyle="italic">
                                      Note: {order.notes}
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
                                  {order.radiology_id}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge 
                                  colorScheme={getModalityColor(order.modality)}
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                >
                                  {order.modality}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge 
                                  colorScheme={statusColors[order.order_status] || 'gray'}
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                >
                                  {order.order_status}
                                </Badge>
                              </Td>
                              <Td>
                                <Text fontWeight="medium">{order.created_by_name || 'N/A'}</Text>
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
                                    Actions
                                  </MenuButton>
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
                                        Cancel Order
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
                    Add More Radiology Orders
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
          <ModalHeader>Cancel Radiology Order</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text>Are you sure you want to cancel this radiology order? This action cannot be undone.</Text>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              No, Keep Order
            </Button>
            <Button colorScheme="red" onClick={handleDeleteOrder}>
              Yes, Cancel Order
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default AddradiologyOrders;