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
  Stack,
  Radio,
  RadioGroup,
  Tooltip,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon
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
  WarningIcon,
  CheckCircleIcon,
  RepeatIcon
} from '@chakra-ui/icons';
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  CARD_BOX,
  TH_STYLE,
  BTN_PRIMARY,
  BTN_OUTLINE,
  SurgeryPageHeader,
} from './surgeryUiTheme';

const BaseUrl = import.meta.env.VITE_API_URL;

const AddSurgeryOrders = () => {
  const { casesheetId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, employeeId } = useAuth();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [deleteOrderId, setDeleteOrderId] = useState(null);
  
  const [casesheet, setCasesheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [surgeryProcedures, setSurgeryProcedures] = useState([]);
  const [filteredSurgery, setFilteredSurgery] = useState([]);
  const [existingOrders, setExistingOrders] = useState([]);
  const [selectedProcedures, setSelectedProcedures] = useState([]);
  const [activeTab, setActiveTab] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedComplexity, setSelectedComplexity] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [surgeryCategories, setSurgeryCategories] = useState([]);
  const [formData, setFormData] = useState({
    priority: 'Routine',
    notes: '',
    complexity_level: 'Medium',
    is_admission_required: false
  });

  // Surgery complexity levels
  const complexityLevels = [
    { value: 'Low', label: 'Low', color: 'green', description: 'Minor procedures, minimal risk' },
    { value: 'Medium', label: 'Medium', color: 'orange', description: 'Moderate procedures, standard risk' },
    { value: 'High', label: 'High', color: 'red', description: 'Complex procedures, high risk' }
  ];

  // Priority options matching your database schema
  const priorityOptions = [
    { value: 'Routine', label: 'Routine', color: 'green', icon: '', description: 'Scheduled in advance' },
    { value: 'Urgent', label: 'Urgent', color: 'orange', icon: '', description: 'Within 24-48 hours' },
    { value: 'Emergency', label: 'Emergency', color: 'red', icon: '', description: 'Immediate surgery required' }
  ];

  // Risk level colors
  const riskLevelColors = {
    Low: 'green',
    Medium: 'orange',
    High: 'red'
  };

  // Surgery type colors
  const surgeryTypeColors = {
    Minor: 'green',
    Major: 'orange',
    Critical: 'red'
  };

  // Status colors for existing orders
  const statusColors = {
    Scheduled: 'blue',
    Completed: 'green',
    Cancelled: 'red',
    'No Show': 'gray'
  };

  useEffect(() => {
    fetchCasesheetDetails();
    fetchExistingOrders();
    fetchSurgeryCategories();
    fetchSurgeryProcedures();
  }, [casesheetId]);

  useEffect(() => {
    // Filter surgery procedures based on complexity and category
    let filtered = surgeryProcedures.filter(proc => proc.is_active === true);
    
    if (selectedComplexity) {
      filtered = filtered.filter(proc => proc.risk_level === selectedComplexity);
    }
    
    if (selectedCategory) {
      filtered = filtered.filter(proc => proc.category_id === parseInt(selectedCategory));
    }
    
    setFilteredSurgery(filtered);
  }, [selectedComplexity, selectedCategory, surgeryProcedures]);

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
      // Updated to fetch all surgery orders for this casesheet
      const response = await fetch(`${BaseUrl}/surgery-orders?casesheet_id=${casesheetId}`, {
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

  const fetchSurgeryCategories = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/surgery-category`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch surgery categories');
      
      const data = await response.json();
      if (data.success) {
        setSurgeryCategories(data.data.filter(cat => cat.is_active === true));
      }
    } catch (error) {
      console.error('Error fetching surgery categories:', error);
      toast({
        title: 'Error',
        description: 'Failed to load surgery categories',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const fetchSurgeryProcedures = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/surgery-master`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch surgery procedures');
      
      const data = await response.json();
      if (data.success) {
        setSurgeryProcedures(data.data);
        setFilteredSurgery(data.data.filter(proc => proc.is_active === true));
      }
    } catch (error) {
      console.error('Error fetching surgery procedures:', error);
      toast({
        title: 'Error',
        description: 'Failed to load surgery procedures',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Filter surgery based on search term
  const filteredSurgeryProcedures = filteredSurgery.filter(proc =>
    proc.surgery_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (proc.surgery_id && proc.surgery_id.toString().includes(searchTerm)) ||
    (proc.description && proc.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Group surgeries by category
  const getSurgeriesByCategory = () => {
    const grouped = {};
    filteredSurgeryProcedures.forEach(proc => {
      const categoryName = proc.category_name || 'Uncategorized';
      if (!grouped[categoryName]) {
        grouped[categoryName] = [];
      }
      grouped[categoryName].push(proc);
    });
    return grouped;
  };

  const handleSave = async () => {
    if (selectedProcedures.length === 0) {
      toast({
        title: 'Warning',
        description: 'Please select at least one surgery procedure',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      
      // Create orders for each selected surgery procedure
      const orderPromises = selectedProcedures.map(procedure => 
        fetch(`${BaseUrl}/surgery-orders`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            patient_id: parseInt(casesheet.patient_id),
            casesheet_id: parseInt(casesheetId),
            surgery_id: procedure.surgery_id, // Now required field
            priority: formData.priority,
            status: 'Scheduled',
            notes: formData.notes,
            complexity_level: procedure.risk_level || formData.complexity_level,
            is_admission_required: formData.is_admission_required,
            created_by: parseInt(employeeId)
          })
        })
      );

      const responses = await Promise.all(orderPromises);
      let allSuccess = true;
      let errorMessage = '';
      
      for (const response of responses) {
        if (!response.ok) {
          allSuccess = false;
          const errorData = await response.json().catch(() => ({}));
          errorMessage = errorData.message || errorData.error || `HTTP error! status: ${response.status}`;
          console.error('Response error:', errorData);
          break;
        }
      }

      if (allSuccess) {
        toast({
          title: 'Success',
          description: `${selectedProcedures.length} surgery order(s) created successfully`,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        
        // Refresh existing orders
        await fetchExistingOrders();
        
        // Reset form
        setSelectedProcedures([]);
        setSelectedComplexity('');
        setSelectedCategory('');
        setSearchTerm('');
        setFormData({
          priority: 'Routine',
          notes: '',
          complexity_level: 'Medium',
          is_admission_required: false
        });
        setActiveTab(1); // Switch to existing orders tab
      } else {
        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error('Error creating surgery orders:', error);
      toast({
        title: 'Error',
        description: `Failed to create surgery orders: ${error.message}`,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleProcedureSelection = (procedure) => {
    const isSelected = selectedProcedures.some(p => p.surgery_id === procedure.surgery_id);
    
    if (!isSelected) {
      setSelectedProcedures(prev => [...prev, procedure]);
    } else {
      setSelectedProcedures(prev => prev.filter(p => p.surgery_id !== procedure.surgery_id));
    }
  };

  const removeSelectedProcedure = (surgeryId) => {
    setSelectedProcedures(prev => prev.filter(p => p.surgery_id !== surgeryId));
  };

  const handleEditOrder = (orderId) => {
    navigate(`/edit-surgery-order/${orderId}`);
  };

  const handleDeleteClick = (orderId) => {
    setDeleteOrderId(orderId);
    onOpen();
  };

  const handleDeleteOrder = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/surgery-orders/${deleteOrderId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete order');
      }
      
      const data = await response.json();
      if (data.success) {
        toast({
          title: 'Success',
          description: 'Surgery order deleted successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        await fetchExistingOrders();
        onClose();
      } else {
        throw new Error(data.message || 'Failed to delete order');
      }
    } catch (error) {
      console.error('Error deleting order:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete surgery order',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const getComplexityColor = (complexity) => {
    const comp = complexityLevels.find(c => c.value === complexity);
    return comp ? comp.color : 'gray';
  };

  const getPriorityIcon = (priority) => {
    const option = priorityOptions.find(p => p.value === priority);
    return option ? option.icon : '';
  };

  const clearFilters = () => {
    setSelectedComplexity('');
    setSelectedCategory('');
    setSearchTerm('');
  };

  if (loading && !casesheet) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Spinner size="xl" color="red.500" thickness="4px" />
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

  const groupedSurgeries = getSurgeriesByCategory();

  return (
    <Box>
      {/* Header */}
      <SurgeryPageHeader
        title="Order Surgical Procedures"
        count={selectedProcedures.length}
        subtitle={`Case #${casesheet.casesheet_id} • ${casesheet.first_name} ${casesheet.last_name} • Patient ID: ${casesheet.patient_id}`}
        rightContent={
          <HStack spacing={2}>
            <IconButton
              icon={<ChevronLeftIcon />}
              onClick={() => navigate(-1)}
              variant="outline"
              borderColor="#e8ecf1"
              aria-label="Go back"
              size="sm"
              h="32px"
              w="32px"
              borderRadius="6px"
            />
            <Button {...BTN_OUTLINE} onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button
              {...BTN_PRIMARY}
              onClick={handleSave}
              isLoading={saving}
              loadingText="Ordering..."
              leftIcon={<AddIcon boxSize={2.5} />}
              isDisabled={selectedProcedures.length === 0}
            >
              Order Surgery ({selectedProcedures.length})
            </Button>
          </HStack>
        }
      />

      <Box>
        <Tabs
          colorScheme="blue"
          index={activeTab}
          onChange={setActiveTab}
          variant="enclosed"
        >
          <TabList mb="16px" bg="#fafbfc" borderRadius="8px" p={1} border="1px solid #e8ecf1">
            <Tab fontSize="13px" fontWeight="600" _selected={{ color: 'white', bg: '#1a73e8' }}>
              <HStack spacing={2}>
                <AddIcon boxSize={3} />
                <Text>New Orders</Text>
                {selectedProcedures.length > 0 && (
                  <Badge bg="#e8f0fe" color="#1a73e8" borderRadius="full" fontSize="10px">
                    {selectedProcedures.length}
                  </Badge>
                )}
              </HStack>
            </Tab>
            <Tab fontSize="13px" fontWeight="600" _selected={{ color: 'white', bg: '#1a73e8' }}>
              <HStack spacing={2}>
                <ViewIcon boxSize={3} />
                <Text>Existing Orders</Text>
                {existingOrders.length > 0 && (
                  <Badge colorScheme="red" borderRadius="full">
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
                {/* Procedure Selection Area */}
                <GridItem>
                  <VStack align="stretch" spacing={6}>
                    {/* Warning Alert */}
                    <Alert status="warning" borderRadius="lg" variant="left-accent">
                      <AlertIcon />
                      <Box>
                        <Text fontWeight="bold" fontSize="sm">
                          Important Surgical Notes:
                        </Text>
                        <Text fontSize="sm">
                          Ensure patient has signed consent form. Review allergies and medical history before scheduling.
                        </Text>
                      </Box>
                    </Alert>

                    {/* Priority Selection */}
                    <Card bg={cardBg} shadow="md" borderRadius="xl">
                      <CardHeader bg="red.50" borderTopRadius="xl">
                        <Heading size="md" color="red.700">Priority & Settings</Heading>
                      </CardHeader>
                      <CardBody>
                        <VStack spacing={4}>
                          <FormControl>
                            <FormLabel fontWeight="semibold" color="gray.700">
                              Priority Level
                            </FormLabel>
                            <RadioGroup
                              value={formData.priority}
                              onChange={(value) => setFormData(prev => ({ ...prev, priority: value }))}
                            >
                              <Stack direction="row" spacing={6}>
                                {priorityOptions.map(option => (
                                  <Radio 
                                    key={option.value} 
                                    value={option.value}
                                    colorScheme={option.color}
                                  >
                                    <HStack spacing={2}>
                                      <Text>{option.icon}</Text>
                                      <VStack align="start" spacing={0}>
                                        <Text fontWeight="semibold">{option.label}</Text>
                                        <Text fontSize="xs" color="gray.500">
                                          {option.description}
                                        </Text>
                                      </VStack>
                                    </HStack>
                                  </Radio>
                                ))}
                              </Stack>
                            </RadioGroup>
                          </FormControl>

                          <FormControl>
                            <Checkbox
                              isChecked={formData.is_admission_required}
                              onChange={(e) => setFormData(prev => ({ ...prev, is_admission_required: e.target.checked }))}
                              size="lg"
                              colorScheme="red"
                            >
                              <Text fontWeight="semibold">Admission Required</Text>
                              <Text fontSize="sm" color="gray.600">
                                Patient needs to be admitted for this surgery
                              </Text>
                            </Checkbox>
                          </FormControl>
                        </VStack>
                      </CardBody>
                    </Card>

                    {/* Surgery Procedures Section with Category Filter */}
                    <Card bg={cardBg} shadow="md" borderRadius="xl">
                      <CardHeader bg="red.50" borderTopRadius="xl">
                        <Heading size="md" color="red.700">Select Surgical Procedures</Heading>
                      </CardHeader>
                      <CardBody>
                        <VStack align="stretch" spacing={4}>
                          {/* Filters Row */}
                          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                            <FormControl>
                              <FormLabel fontWeight="semibold" color="gray.700" fontSize="sm">
                                Filter by Category
                              </FormLabel>
                              <Select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                size="md"
                                borderRadius="lg"
                                placeholder="All Categories"
                              >
                                {surgeryCategories.map(category => (
                                  <option key={category.category_id} value={category.category_id}>
                                    {category.category_name}
                                  </option>
                                ))}
                              </Select>
                            </FormControl>

                            <FormControl>
                              <FormLabel fontWeight="semibold" color="gray.700" fontSize="sm">
                                Filter by Risk Level
                              </FormLabel>
                              <Select
                                value={selectedComplexity}
                                onChange={(e) => setSelectedComplexity(e.target.value)}
                                size="md"
                                borderRadius="lg"
                                placeholder="All Risk Levels"
                              >
                                {complexityLevels.map(level => (
                                  <option key={level.value} value={level.value}>
                                    {level.label} - {level.description}
                                  </option>
                                ))}
                              </Select>
                            </FormControl>

                            <FormControl>
                              <FormLabel fontWeight="semibold" color="gray.700" fontSize="sm">
                                Search Procedures
                              </FormLabel>
                              <InputGroup size="md">
                                <InputLeftElement pointerEvents="none">
                                  <SearchIcon color="gray.400" />
                                </InputLeftElement>
                                <Input
                                  placeholder="Search by name, description..."
                                  value={searchTerm}
                                  onChange={(e) => setSearchTerm(e.target.value)}
                                  borderRadius="lg"
                                />
                              </InputGroup>
                            </FormControl>
                          </SimpleGrid>

                          {/* Clear Filters Button */}
                          {(selectedCategory || selectedComplexity || searchTerm) && (
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              leftIcon={<RepeatIcon />}
                              onClick={clearFilters}
                              alignSelf="flex-end"
                              colorScheme="red"
                            >
                              Clear Filters
                            </Button>
                          )}

                          {loading ? (
                            <Box textAlign="center" py={8}>
                              <Spinner size="lg" color="red.500" />
                              <Text mt={4} color="gray.600">Loading surgical procedures...</Text>
                            </Box>
                          ) : (
                            <Box 
                              border="1px" 
                              borderColor="gray.200" 
                              borderRadius="lg" 
                              maxH="600px" 
                              overflowY="auto"
                            >
                              {filteredSurgeryProcedures.length === 0 ? (
                                <Box p={8} textAlign="center">
                                  <Text color="gray.500">
                                    {searchTerm || selectedCategory || selectedComplexity 
                                      ? 'No procedures found matching your criteria' 
                                      : 'No surgical procedures available'}
                                  </Text>
                                </Box>
                              ) : selectedCategory ? (
                                // Flat list when category is selected
                                <SimpleGrid columns={1} spacing={0}>
                                  {filteredSurgeryProcedures.map((proc, index) => (
                                    <Box
                                      key={proc.surgery_id}
                                      p={4}
                                      borderBottom={index < filteredSurgeryProcedures.length - 1 ? "1px" : "none"}
                                      borderColor="gray.100"
                                      bg={selectedProcedures.some(p => p.surgery_id === proc.surgery_id) 
                                        ? 'red.50' : 'white'}
                                      cursor="pointer"
                                      _hover={{ bg: 'gray.50' }}
                                      onClick={() => handleProcedureSelection(proc)}
                                      transition="all 0.2s"
                                    >
                                      <HStack justify="space-between" align="start">
                                        <HStack spacing={3} align="start" flex={1}>
                                          <Checkbox
                                            isChecked={selectedProcedures.some(p => p.surgery_id === proc.surgery_id)}
                                            colorScheme="red"
                                            size="lg"
                                            mt={1}
                                            pointerEvents="none"
                                          />
                                          <VStack align="start" spacing={2} flex={1}>
                                            <HStack spacing={2} wrap="wrap">
                                              <Badge 
                                                colorScheme={riskLevelColors[proc.risk_level] || 'gray'}
                                                borderRadius="full"
                                                px={3}
                                                py={1}
                                                fontSize="xs"
                                              >
                                                {proc.risk_level} Risk
                                              </Badge>
                                              <Badge 
                                                colorScheme={surgeryTypeColors[proc.surgery_type] || 'gray'}
                                                borderRadius="full"
                                                px={3}
                                                py={1}
                                                fontSize="xs"
                                              >
                                                {proc.surgery_type}
                                              </Badge>
                                              <Text fontWeight="bold" color="gray.800" fontSize="md">
                                                {proc.surgery_name}
                                              </Text>
                                            </HStack>
                                            {proc.description && (
                                              <Text fontSize="sm" color="gray.600">
                                                {proc.description}
                                              </Text>
                                            )}
                                            <HStack spacing={4}>
                                              <Badge colorScheme="purple" variant="subtle" fontSize="xs">
                                                {proc.category_name}
                                              </Badge>
                                              <Badge colorScheme="gray" variant="subtle" fontSize="xs">
                                                ID: {proc.surgery_id}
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
                                        <Tooltip label="Surgical Procedure">
                                          <Badge colorScheme="red" borderRadius="full" px={3} py={1}>
                                            Surgery
                                          </Badge>
                                        </Tooltip>
                                      </HStack>
                                    </Box>
                                  ))}
                                </SimpleGrid>
                              ) : (
                                // Grouped by category when no category filter
                                <Accordion allowMultiple defaultIndex={[0]}>
                                  {Object.entries(groupedSurgeries).map(([categoryName, procedures], catIndex) => (
                                    <AccordionItem key={categoryName} border="none">
                                      <AccordionButton 
                                        _hover={{ bg: 'gray.50' }}
                                        py={3}
                                        bg="gray.50"
                                        borderBottom="1px solid"
                                        borderColor="gray.200"
                                      >
                                        <HStack flex="1" justify="space-between">
                                          <HStack spacing={3}>
                                            <Badge colorScheme="blue" fontSize="sm" px={3} py={1}>
                                              {procedures.length} procedures
                                            </Badge>
                                            <Text fontWeight="bold" fontSize="md">
                                              {categoryName}
                                            </Text>
                                          </HStack>
                                          <AccordionIcon />
                                        </HStack>
                                      </AccordionButton>
                                      <AccordionPanel pb={4} pt={2} px={0}>
                                        <VStack spacing={0} align="stretch">
                                          {procedures.map((proc, index) => (
                                            <Box
                                              key={proc.surgery_id}
                                              p={4}
                                              borderBottom={index < procedures.length - 1 ? "1px" : "none"}
                                              borderColor="gray.100"
                                              bg={selectedProcedures.some(p => p.surgery_id === proc.surgery_id) 
                                                ? 'red.50' : 'white'}
                                              cursor="pointer"
                                              _hover={{ bg: 'gray.50' }}
                                              onClick={() => handleProcedureSelection(proc)}
                                              transition="all 0.2s"
                                            >
                                              <HStack justify="space-between" align="start">
                                                <HStack spacing={3} align="start" flex={1}>
                                                  <Checkbox
                                                    isChecked={selectedProcedures.some(p => p.surgery_id === proc.surgery_id)}
                                                    colorScheme="red"
                                                    size="lg"
                                                    mt={1}
                                                    pointerEvents="none"
                                                  />
                                                  <VStack align="start" spacing={2} flex={1}>
                                                    <HStack spacing={2} wrap="wrap">
                                                      <Badge 
                                                        colorScheme={riskLevelColors[proc.risk_level] || 'gray'}
                                                        borderRadius="full"
                                                        px={3}
                                                        py={1}
                                                        fontSize="xs"
                                                      >
                                                        {proc.risk_level} Risk
                                                      </Badge>
                                                      <Badge 
                                                        colorScheme={surgeryTypeColors[proc.surgery_type] || 'gray'}
                                                        borderRadius="full"
                                                        px={3}
                                                        py={1}
                                                        fontSize="xs"
                                                      >
                                                        {proc.surgery_type}
                                                      </Badge>
                                                      <Text fontWeight="bold" color="gray.800" fontSize="md">
                                                        {proc.surgery_name}
                                                      </Text>
                                                    </HStack>
                                                    {proc.description && (
                                                      <Text fontSize="sm" color="gray.600">
                                                        {proc.description}
                                                      </Text>
                                                    )}
                                                    <HStack spacing={4}>
                                                      <Badge colorScheme="gray" variant="subtle" fontSize="xs">
                                                        ID: {proc.surgery_id}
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
                                                <Tooltip label="Surgical Procedure">
                                                  <Badge colorScheme="red" borderRadius="full" px={3} py={1}>
                                                    Surgery
                                                  </Badge>
                                                </Tooltip>
                                              </HStack>
                                            </Box>
                                          ))}
                                        </VStack>
                                      </AccordionPanel>
                                    </AccordionItem>
                                  ))}
                                </Accordion>
                              )}
                            </Box>
                          )}
                        </VStack>
                      </CardBody>
                    </Card>

                    {/* Surgical Notes */}
                    <Card bg={cardBg} shadow="md" borderRadius="xl">
                      <CardHeader bg="red.50" borderTopRadius="xl">
                        <Heading size="md" color="red.700">Surgical Notes & Instructions</Heading>
                      </CardHeader>
                      <CardBody>
                        <FormControl>
                          <FormLabel fontWeight="semibold" color="gray.700">
                            Pre-operative Instructions
                          </FormLabel>
                          <Textarea
                            value={formData.notes}
                            onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                            placeholder="Include: Fasting requirements, medication adjustments, special preparations, anesthesia notes, etc..."
                            rows={5}
                            size="lg"
                            borderRadius="lg"
                          />
                          <Text fontSize="xs" color="gray.500" mt={2}>
                            These notes will be included in the surgery order for the surgical team
                          </Text>
                        </FormControl>
                      </CardBody>
                    </Card>
                  </VStack>
                </GridItem>

                {/* Order Summary Sidebar */}
                <GridItem>
                  <Card bg={sidebarBg} shadow="lg" borderRadius="xl" position="sticky" top="24">
                    <CardHeader bg="red.500" borderTopRadius="xl">
                      <Heading size="md" color="white" textAlign="center">
                        Surgery Order Summary
                      </Heading>
                    </CardHeader>
                    <CardBody>
                      <VStack align="stretch" spacing={6}>
                        {/* Selected Procedures */}
                        <Box>
                          <Text fontWeight="bold" color="gray.700" mb={3} fontSize="lg">
                            Selected Procedures ({selectedProcedures.length})
                          </Text>
                          
                          {selectedProcedures.length === 0 ? (
                            <Alert status="info" borderRadius="lg">
                              <AlertIcon />
                              No surgical procedures selected yet
                            </Alert>
                          ) : (
                            <VStack align="stretch" spacing={3} maxH="400px" overflowY="auto">
                              {selectedProcedures.map((procedure, index) => (
                                <Box 
                                  key={procedure.surgery_id} 
                                  p={3}
                                  border="2px"
                                  borderColor="red.200"
                                  borderRadius="lg"
                                  bg="red.50"
                                >
                                  <HStack justify="space-between" align="start">
                                    <VStack align="start" spacing={1} flex={1}>
                                      <HStack spacing={2} wrap="wrap">
                                        <Badge 
                                          colorScheme={riskLevelColors[procedure.risk_level] || 'gray'}
                                          borderRadius="full"
                                          fontSize="xs"
                                          px={2}
                                          py={1}
                                        >
                                          {procedure.risk_level}
                                        </Badge>
                                        <Text fontWeight="bold" color="gray.800">
                                          {procedure.surgery_name}
                                        </Text>
                                      </HStack>
                                      <HStack spacing={2}>
                                        <Badge 
                                          colorScheme="purple" 
                                          variant="subtle"
                                          fontSize="xs"
                                        >
                                          {procedure.category_name}
                                        </Badge>
                                        <Badge 
                                          colorScheme="gray" 
                                          variant="subtle"
                                          fontSize="xs"
                                        >
                                          ID: {procedure.surgery_id}
                                        </Badge>
                                        <Badge 
                                          colorScheme="red" 
                                          fontSize="xs"
                                        >
                                          Surgery
                                        </Badge>
                                      </HStack>
                                      {procedure.description && (
                                        <Text fontSize="xs" color="gray.600" noOfLines={2}>
                                          {procedure.description}
                                        </Text>
                                      )}
                                    </VStack>
                                    <IconButton
                                      icon={<DeleteIcon />}
                                      size="sm"
                                      colorScheme="red"
                                      variant="ghost"
                                      onClick={() => removeSelectedProcedure(procedure.surgery_id)}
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
                              <Text fontSize="sm" color="gray.600">Procedure Type:</Text>
                              <Badge 
                                colorScheme="red"
                                borderRadius="full"
                                px={3}
                                py={1}
                              >
                                Surgical Procedure
                              </Badge>
                            </HStack>
                            
                            <HStack justify="space-between">
                              <Text fontSize="sm" color="gray.600">Priority:</Text>
                              <Badge 
                                colorScheme={priorityOptions.find(p => p.value === formData.priority)?.color}
                                borderRadius="full"
                                px={3}
                                py={1}
                                fontSize="sm"
                              >
                                {getPriorityIcon(formData.priority)} {formData.priority}
                              </Badge>
                            </HStack>

                            <HStack justify="space-between">
                              <Text fontSize="sm" color="gray.600">Admission Required:</Text>
                              <Badge 
                                colorScheme={formData.is_admission_required ? 'red' : 'gray'}
                                borderRadius="full"
                                px={3}
                                py={1}
                              >
                                {formData.is_admission_required ? 'Yes' : 'No'}
                              </Badge>
                            </HStack>
                            
                            <HStack justify="space-between">
                              <Text fontSize="sm" color="gray.600">Ordered By:</Text>
                              <Text fontSize="sm" fontWeight="semibold">Dr. {user?.name || 'User'}</Text>
                            </HStack>

                            <Divider />
                            
                            <HStack justify="space-between">
                              <Text fontWeight="bold" color="gray.800">Total Procedures:</Text>
                              <Text fontWeight="bold" color="red.600" fontSize="xl">
                                {selectedProcedures.length}
                              </Text>
                            </HStack>
                          </VStack>
                        </Box>

                        {/* Order Status Info */}
                        {selectedProcedures.length > 0 && (
                          <Alert status="success" borderRadius="lg" variant="left-accent">
                            <CheckCircleIcon />
                            <Box ml={3}>
                              <Text fontWeight="bold" fontSize="sm">
                                Ready to order!
                              </Text>
                              <Text fontSize="sm">
                                All selected procedures will be ordered with status "Scheduled"
                              </Text>
                            </Box>
                          </Alert>
                        )}

                        {/* Action Button */}
                        <Button 
                          colorScheme="red" 
                          onClick={handleSave}
                          isLoading={saving}
                          loadingText="Ordering Procedures..."
                          size="lg"
                          height="60px"
                          fontSize="lg"
                          fontWeight="bold"
                          borderRadius="lg"
                          isDisabled={selectedProcedures.length === 0}
                          shadow="md"
                          leftIcon={<AddIcon />}
                        >
                          Confirm Surgery Order
                        </Button>

                        {/* Important Note */}
                        <Alert status="warning" borderRadius="lg" variant="subtle">
                          <WarningIcon />
                          <Text fontSize="xs" ml={2}>
                            Please ensure all necessary pre-operative assessments are completed before finalizing the order
                          </Text>
                        </Alert>
                      </VStack>
                    </CardBody>
                  </Card>
                </GridItem>
              </Grid>
            </TabPanel>

            {/* Existing Orders Tab */}
            <TabPanel px={0}>
              <Card {...CARD_BOX} overflow="hidden">
                <CardHeader bg="#fafbfc" borderBottom="1px solid #e8ecf1" py={3}>
                  <Heading size="sm" color="#2c3e50" fontWeight="600">
                    Existing Surgery Orders for Case #{casesheet.casesheet_id}
                  </Heading>
                  <Text color="#7f8c9b" fontSize="xs" mt={1}>
                    {existingOrders.length} {existingOrders.length === 1 ? 'order' : 'orders'} found
                  </Text>
                </CardHeader>
                <CardBody p={0}>
                  {existingOrders.length === 0 ? (
                    <Box p={8} textAlign="center">
                      <Text color="#7f8c9b" fontSize="13px">
                        No existing surgery orders found for this case.
                      </Text>
                      <Button
                        {...BTN_PRIMARY}
                        mt={4}
                        onClick={() => setActiveTab(0)}
                        leftIcon={<AddIcon boxSize={2.5} />}
                      >
                        Add New Orders
                      </Button>
                    </Box>
                  ) : (
                    <Box overflow="auto">
                      <Table variant="simple" size="sm">
                        <Thead bg="#fafbfc">
                          <Tr>
                            <Th {...TH_STYLE}>Order ID</Th>
                            <Th {...TH_STYLE}>Surgery</Th>
                            <Th {...TH_STYLE}>Priority</Th>
                            <Th {...TH_STYLE}>Complexity</Th>
                            <Th {...TH_STYLE}>Status</Th>
                            <Th {...TH_STYLE}>Admission</Th>
                            <Th {...TH_STYLE}>Notes</Th>
                            <Th {...TH_STYLE}>Ordered By</Th>
                            <Th {...TH_STYLE}>Date &amp; Time</Th>
                            <Th {...TH_STYLE}>Actions</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {existingOrders.map((order) => (
                            <Tr 
                              key={order.order_id} 
                              _hover={{ bg: hoverBg }}
                            >
                              <Td>
                                <Badge colorScheme="blue" fontSize="sm" fontWeight="bold">
                                  #{order.order_id}
                                </Badge>
                              </Td>
                              <Td>
                                <Tooltip label={`Surgery ID: ${order.surgery_id}`}>
                                  <Badge colorScheme="purple" fontSize="sm">
                                    {order.surgery_name || `Surgery #${order.surgery_id}`}
                                  </Badge>
                                </Tooltip>
                              </Td>
                              <Td>
                                <Badge 
                                  colorScheme={priorityOptions.find(p => p.value === order.priority)?.color || 'gray'}
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                >
                                  {order.priority}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge 
                                  colorScheme={riskLevelColors[order.complexity_level] || 'gray'}
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                >
                                  {order.complexity_level}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge 
                                  colorScheme={statusColors[order.status] || 'gray'}
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                >
                                  {order.status}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge 
                                  colorScheme={order.is_admission_required ? 'red' : 'gray'}
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                >
                                  {order.is_admission_required ? 'Required' : 'Not Required'}
                                </Badge>
                              </Td>
                              <Td>
                                <VStack align="start" spacing={1}>
                                  {order.notes ? (
                                    <Text fontSize="sm" color="gray.600" fontStyle="italic" noOfLines={2}>
                                      {order.notes}
                                    </Text>
                                  ) : (
                                    <Text fontSize="sm" color="gray.400">—</Text>
                                  )}
                                </VStack>
                              </Td>
                              <Td>
                                <Text fontWeight="medium" fontSize="sm">{order.created_by_name || 'N/A'}</Text>
                              </Td>
                              <Td>
                                <VStack align="start" spacing={0} fontSize="sm">
                                  <HStack spacing={1}>
                                    <CalendarIcon color="gray.500" size="12px" />
                                    <Text>
                                      {new Date(order.created_at).toLocaleDateString()}
                                    </Text>
                                  </HStack>
                                  <HStack spacing={1}>
                                    <TimeIcon color="gray.500" size="12px" />
                                    <Text>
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
                <Box mt={4} textAlign="center">
                  <Button
                    {...BTN_PRIMARY}
                    onClick={() => setActiveTab(0)}
                    leftIcon={<AddIcon boxSize={2.5} />}
                  >
                    Add More Surgery Orders
                  </Button>
                </Box>
              )}
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader color="red.600">Delete Surgery Order</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack align="start" spacing={3}>
              <Text>Are you sure you want to delete this surgery order?</Text>
              <Alert status="warning" borderRadius="md">
                <AlertIcon />
                <Text fontSize="sm">This action cannot be undone and will be removed from the patient's record.</Text>
              </Alert>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button colorScheme="red" onClick={handleDeleteOrder}>
              Yes, Delete Order
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default AddSurgeryOrders;