import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Heading,
  Text,
  SimpleGrid,
  Grid,
  GridItem,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Button,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Textarea,
  Alert,
  AlertIcon,
  Spinner,
  useToast,
  Flex,
  Stack,
  Divider,
  Icon,
  Tag,
  Progress,
  HStack,
  VStack,
  Wrap,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  useDisclosure,
  Input,
  InputGroup,
  InputLeftElement,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Select,
  Drawer,
  DrawerBody,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Avatar,
  AvatarGroup,
  Tooltip,
  IconButton,
  Center,
  Container as ChakraContainer
} from '@chakra-ui/react';
import {
  FaPills,
  FaBoxes,
  FaHandHoldingMedical,
  FaCheckCircle,
  FaPrescription,
  FaUserInjured,
  FaStethoscope,
  FaClipboardList,
  FaWarehouse,
  FaArrowLeft,
  FaStore,
  FaSearch,
  FaCapsules,
  FaMedkit,
  FaListAlt,
  FaCheck,
  FaTimes,
  FaPlusCircle,
  FaMinusCircle,
  FaBug,
  FaChevronRight,
  FaHome,
  FaCalendarAlt,
  FaUserMd,
  FaHospital,
  FaIdCard,
  FaNotesMedical,
  FaExclamationTriangle
} from 'react-icons/fa';

const BaseUrl = import.meta.env.VITE_API_URL;

const MARFulfillmentPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { marRecord } = location.state || {};
  
  const [selectedMAR, setSelectedMAR] = useState(marRecord || null);
  const [stores, setStores] = useState([]);
  const [selectedStore, setSelectedStore] = useState(null);
  const [storeItems, setStoreItems] = useState([]);
  const [assignedMedicines, setAssignedMedicines] = useState([]);
  const [fulfillmentForm, setFulfillmentForm] = useState({
    verification_remarks: '',
    fulfilled_by: 1 // Default to 1, will be set from auth context later
  });
  const [submitting, setSubmitting] = useState(false);
  const [loadingStores, setLoadingStores] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);
  const [currentMedicineIndex, setCurrentMedicineIndex] = useState(0);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [autoSelectedBatch, setAutoSelectedBatch] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const toast = useToast();

  // If no MAR data, redirect back
  useEffect(() => {
    if (!selectedMAR) {
      navigate('/mar-list');
    }
  }, [selectedMAR, navigate]);

  // Fetch all stores
  const fetchStores = async () => {
    setLoadingStores(true);
    try {
      const response = await axios.get(`${BaseUrl}/store-master`);
      setStores(response.data || []);
    } catch (error) {
      console.error('Error fetching stores:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch stores',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingStores(false);
    }
  };

  // Fetch items from selected store
  const fetchStoreItems = async (storeId) => {
    if (!storeId) return;
    
    setLoadingItems(true);
    try {
      const response = await axios.get(`${BaseUrl}/items-master/items-from-stock/${storeId}`);
      setStoreItems(response.data.data || []);
    } catch (error) {
      console.error('Error fetching store items:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch items from store',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingItems(false);
    }
  };

  useEffect(() => {
    if (selectedMAR) {
      fetchStores();
      // Initialize assigned medicines from MAR medication_details
      if (selectedMAR?.medication_details && Array.isArray(selectedMAR.medication_details)) {
        const initialAssignments = selectedMAR.medication_details.map(med => ({
          ...med,
          store_id: '',
          store_name: '',
          item_id: '',
          item_name: '',
          item_code: '',
          batch_no: '',
          batch_details: [],
          quantity_assigned: 0,
          available_quantity: 0,
          unit_price: 0,
          expiry_date: null,
          is_assigned: false
        }));
        setAssignedMedicines(initialAssignments);
      }
    }
  }, [selectedMAR]);

  // Handle store selection
  const handleStoreSelect = (store) => {
    setSelectedStore(store);
    fetchStoreItems(store.store_id);
    // Clear any existing assignments when store changes
    const resetMedicines = assignedMedicines.map(med => ({
      ...med,
      store_id: '',
      store_name: '',
      item_id: '',
      item_name: '',
      item_code: '',
      batch_no: '',
      batch_details: [],
      quantity_assigned: 0,
      available_quantity: 0,
      unit_price: 0,
      expiry_date: null,
      is_assigned: false
    }));
    setAssignedMedicines(resetMedicines);
  };

  // Open assignment modal for a specific medicine
  const openAssignmentModal = (medicineIndex) => {
    setCurrentMedicineIndex(medicineIndex);
    setSelectedItem(null);
    setAutoSelectedBatch(null);
    setQuantity(1);
    setShowAssignmentModal(true);
  };

  // Handle item selection - automatically select batch with nearest expiry
  const handleItemSelect = (item) => {
    setSelectedItem(item);
    setAutoSelectedBatch(null);
    
    const currentMedicine = assignedMedicines[currentMedicineIndex];
    const prescribedQty = parseInt(currentMedicine?.quantity) || 0;
    
    if (item.batches && item.batches.length > 0) {
      // Filter valid batches (not expired, with quantity)
      const validBatches = item.batches
        .filter(batch => !batch.is_expired && batch.current_qty > 0)
        .sort((a, b) => {
          // Sort by nearest expiry date
          if (a.days_to_expiry !== null && b.days_to_expiry !== null) {
            return a.days_to_expiry - b.days_to_expiry;
          }
          // If no expiry date, sort by higher quantity
          return b.current_qty - a.current_qty;
        });
      
      if (validBatches.length > 0) {
        // Auto-select the batch with nearest expiry
        const selectedBatch = validBatches[0];
        setAutoSelectedBatch(selectedBatch);
        
        // Set quantity to prescribed quantity or available quantity, whichever is smaller
        const availableQty = selectedBatch.current_qty;
        const assignedQty = Math.min(prescribedQty, availableQty);
        setQuantity(assignedQty);
        
        toast({
          title: 'Batch auto-selected',
          description: `Selected batch #${selectedBatch.batch_no} (nearest expiry)`,
          status: 'info',
          duration: 3000,
          isClosable: true,
        });
      } else {
        toast({
          title: 'No valid batches',
          description: 'All batches are expired or out of stock',
          status: 'warning',
          duration: 3000,
          isClosable: true,
        });
      }
    }
  };

  // Handle quantity change
  const handleQuantityChange = (value) => {
    if (!autoSelectedBatch) return;
    
    const maxQuantity = autoSelectedBatch.current_qty || 1;
    const prescribedQty = parseInt(assignedMedicines[currentMedicineIndex]?.quantity) || 0;
    const newValue = Math.min(value, maxQuantity, prescribedQty);
    setQuantity(newValue);
  };

  // Assign the selected item and batch to medicine
  const assignItemToMedicine = () => {
    if (!selectedItem || !autoSelectedBatch) {
      toast({
        title: 'Missing Selection',
        description: 'Please select an item',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const updatedMedicines = [...assignedMedicines];
    const currentMedicine = updatedMedicines[currentMedicineIndex];
    
    updatedMedicines[currentMedicineIndex] = {
      ...currentMedicine,
      store_id: selectedStore.store_id,
      store_name: selectedStore.store_name,
      item_id: selectedItem.item_id,
      item_name: selectedItem.item_name,
      item_code: selectedItem.item_code,
      uom_name: selectedItem.uom_name,
      batch_no: autoSelectedBatch.batch_no,
      batch_details: selectedItem.batches,
      quantity_assigned: quantity,
      available_quantity: autoSelectedBatch.current_qty,
      unit_price: selectedItem.average_rate || 0,
      expiry_date: autoSelectedBatch.expiry_date,
      is_assigned: true
    };

    setAssignedMedicines(updatedMedicines);
    setShowAssignmentModal(false);
    
    toast({
      title: 'Success',
      description: `Batch ${autoSelectedBatch.batch_no} assigned with ${quantity} units`,
      status: 'success',
      duration: 2000,
      isClosable: true,
    });
  };

  // Remove item assignment
  const removeItemAssignment = (medicineIndex) => {
    const updatedMedicines = [...assignedMedicines];
    updatedMedicines[medicineIndex] = {
      ...updatedMedicines[medicineIndex],
      store_id: '',
      store_name: '',
      item_id: '',
      item_name: '',
      item_code: '',
      batch_no: '',
      batch_details: [],
      quantity_assigned: 0,
      available_quantity: 0,
      unit_price: 0,
      expiry_date: null,
      is_assigned: false
    };
    setAssignedMedicines(updatedMedicines);
  };

  // Calculate totals
  const calculateTotalAssigned = () => {
    return assignedMedicines.filter(m => m.is_assigned).length;
  };

  const calculateTotalQuantity = () => {
    return assignedMedicines.reduce((total, med) => total + (med.quantity_assigned || 0), 0);
  };

  // Check if all medicines are assigned
  const allMedicinesAssigned = () => {
    return assignedMedicines.every(med => med.is_assigned);
  };

  // Handle form submission
  const handleSubmitFulfillment = async () => {
    if (!selectedStore) {
      toast({
        title: 'Store Not Selected',
        description: 'Please select a store first',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!allMedicinesAssigned()) {
      toast({
        title: 'Incomplete Assignment',
        description: 'Please assign all medicines before fulfillment',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Prepare medications_dispensed array
    const medications_dispensed = assignedMedicines.map(med => {
      const quantityDispensed = med.quantity_assigned || 0;
      
      return {
        drug_name: String(med.name || ''),
        type: String(med.type || ''),
        dosage: String(med.dosage || ''),
        quantity_prescribed: parseInt(med.quantity) || 0,
        quantity_dispensed: Number(quantityDispensed) || 0,
        item_id: Number(med.item_id) || null,
        item_name: String(med.item_name || ''),
        batch_number: String(med.batch_no || ''),
        store_id: Number(selectedStore.store_id) || null,
        store_name: String(selectedStore.store_name || ''),
        interval: String(med.interval || ''),
        remarks: String(med.remarks || ''),
        unit_price: Number(med.unit_price || 0),
        total_price: Number(quantityDispensed * (med.unit_price || 0)) || 0,
        expiry_date: med.expiry_date || null
      };
    });

    const fulfillmentData = {
      mar_id: Number(selectedMAR.mar_id),
      patient_id: Number(selectedMAR.patient_id),
      casesheet_id: Number(selectedMAR.casesheet_id),
      medications_dispensed: medications_dispensed,
      verification_remarks: String(fulfillmentForm.verification_remarks || ''),
      fulfilled_by: Number(fulfillmentForm.fulfilled_by || 1)
    };

    console.log('Submitting MAR fulfillment data:', fulfillmentData);

    setSubmitting(true);
    try {
      const response = await axios.post(
        `${BaseUrl}/prescription-fulfillments/mar`,
        fulfillmentData,
        {
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('API Response:', response.data);

      toast({
        title: 'Success',
        description: 'MAR fulfilled successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });

      // Navigate back to MAR list
      setTimeout(() => {
        navigate('/mar-list');
      }, 1500);
      
    } catch (error) {
      console.error('Error fulfilling MAR:', error);
      console.error('Error response:', error.response?.data);
      
      let errorMessage = 'Failed to fulfill MAR';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      if (error.response?.data?.error) {
        errorMessage += `: ${error.response.data.error}`;
      }
      if (error.response?.data?.detail) {
        errorMessage += ` (${error.response.data.detail})`;
      }

      toast({
        title: 'Error',
        description: errorMessage,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleInputChange = (e) => {
    setFulfillmentForm({
      ...fulfillmentForm,
      [e.target.name]: e.target.value
    });
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (!selectedMAR) {
    return (
      <ChakraContainer maxW="container.xl" py={8}>
        <Center minH="60vh">
          <Spinner size="xl" color="blue.500" thickness="4px" />
        </Center>
      </ChakraContainer>
    );
  }

  return (
    <Container maxW="container.xl" py={8}>
      {/* Breadcrumb */}
      <Breadcrumb mb={6} separator={<Icon as={FaChevronRight} color="gray.500" />}>
        <BreadcrumbItem>
          <BreadcrumbLink onClick={() => navigate('/')}>
            <Icon as={FaHome} mr={2} />
            Home
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink onClick={() => navigate('/mar-list')}>
            MAR Records
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem isCurrentPage>
          <BreadcrumbLink>MAR #{selectedMAR.mar_id}</BreadcrumbLink>
        </BreadcrumbItem>
      </Breadcrumb>

      {/* Header */}
      <Card mb={6} shadow="lg" borderWidth="1px" borderColor="gray.100">
        <CardBody p={6}>
          <Flex justify="space-between" align="start" mb={6} flexWrap="wrap" gap={4}>
            <VStack align="start" spacing={3} flex="1" minW="300px">
              <HStack spacing={3} flexWrap="wrap">
                <Icon as={FaPills} boxSize={7} color="blue.600" />
                <Heading size="lg" color="gray.800">MAR Fulfillment</Heading>
                <Tag colorScheme="blue" size="lg" fontSize="md" fontWeight="bold">#{selectedMAR.mar_id}</Tag>
              </HStack>
              <Text color="gray.600" fontSize="md">Assign medications from stock to fulfill this MAR record</Text>
            </VStack>
            <Button
              leftIcon={<FaArrowLeft />}
              variant="outline"
              colorScheme="gray"
              onClick={() => navigate('/mar-list')}
              size="md"
              _hover={{ bg: 'gray.50', transform: 'translateY(-1px)', shadow: 'md' }}
              transition="all 0.2s"
            >
              Back to List
            </Button>
          </Flex>

          <Divider my={5} borderColor="gray.300" />

          {/* Patient & MAR Details */}
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
            <Box p={3} borderRadius="lg" bg="gray.50" _hover={{ bg: 'gray.100' }} transition="all 0.2s">
              <Text fontSize="sm" color="gray.600" fontWeight="semibold" mb={2}>Patient</Text>
              <HStack spacing={3}>
                <Avatar size="md" name={selectedMAR.patient_name} bg="blue.500" />
                <Box flex="1" minW="0">
                  <Tooltip label={selectedMAR.patient_name} placement="top">
                    <Text fontWeight="bold" fontSize="md" noOfLines={1}>{selectedMAR.patient_name}</Text>
                  </Tooltip>
                  <Text fontSize="sm" color="gray.600">ID: {selectedMAR.patient_id}</Text>
                </Box>
              </HStack>
            </Box>

            <Box p={3} borderRadius="lg" bg="gray.50" _hover={{ bg: 'gray.100' }} transition="all 0.2s">
              <Text fontSize="sm" color="gray.600" fontWeight="semibold" mb={2}>Administered By</Text>
              <VStack align="start" spacing={1}>
                <Tooltip label={selectedMAR.administered_by_name} placement="top">
                  <Text fontWeight="bold" fontSize="md" noOfLines={1}>{selectedMAR.administered_by_name}</Text>
                </Tooltip>
                <Badge colorScheme="purple" fontSize="xs">{selectedMAR.administered_by_designation}</Badge>
              </VStack>
            </Box>

            <Box p={3} borderRadius="lg" bg="gray.50" _hover={{ bg: 'gray.100' }} transition="all 0.2s">
              <Text fontSize="sm" color="gray.600" fontWeight="semibold" mb={2}>Administration Date</Text>
              <VStack align="start" spacing={1}>
                <HStack>
                  <Icon as={FaCalendarAlt} color="blue.500" boxSize={4} />
                  <Text fontWeight="bold" fontSize="md">{formatDate(selectedMAR.start_date)}</Text>
                </HStack>
                <Text fontSize="sm" color="gray.600">
                  {new Date(selectedMAR.start_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </VStack>
            </Box>
          </SimpleGrid>
        </CardBody>
      </Card>

      <Grid templateColumns="repeat(12, 1fr)" gap={6}>
        {/* Left Panel - Store Selection */}
        <GridItem colSpan={{ base: 12, lg: 4 }}>
          <Card shadow="lg" h="full" borderWidth="1px" borderColor="gray.100">
            <CardHeader bg="blue.50" borderBottom="2px" borderColor="blue.100" py={4}>
              <HStack spacing={3}>
                <Icon as={FaWarehouse} color="blue.600" boxSize={5} />
                <Heading size="md" color="gray.800">Select Store</Heading>
              </HStack>
              {!selectedStore && (
                <Text fontSize="xs" color="gray.600" mt={2}>Choose a pharmacy store to begin fulfillment</Text>
              )}
            </CardHeader>
            <CardBody maxH="650px" overflowY="auto" p={4} css={{
              '&::-webkit-scrollbar': {
                width: '8px',
              },
              '&::-webkit-scrollbar-track': {
                background: '#f1f1f1',
                borderRadius: '10px',
              },
              '&::-webkit-scrollbar-thumb': {
                background: '#888',
                borderRadius: '10px',
              },
              '&::-webkit-scrollbar-thumb:hover': {
                background: '#555',
              },
            }}>
              {loadingStores ? (
                <Center py={12}>
                  <VStack spacing={4}>
                    <Spinner size="xl" thickness="4px" color="blue.500" />
                    <Text color="gray.600" fontSize="sm">Loading stores...</Text>
                  </VStack>
                </Center>
              ) : stores.length === 0 ? (
                <Center py={12}>
                  <VStack spacing={3}>
                    <Icon as={FaWarehouse} boxSize={12} color="gray.300" />
                    <Text color="gray.500" fontSize="sm">No stores available</Text>
                  </VStack>
                </Center>
              ) : (
                <VStack align="stretch" spacing={3}>
                  {stores.map((store) => (
                    <Card
                      key={store.store_id}
                      variant="outline"
                      borderWidth="2px"
                      borderColor={selectedStore?.store_id === store.store_id ? 'blue.400' : 'gray.200'}
                      bg={selectedStore?.store_id === store.store_id ? 'blue.50' : 'white'}
                      cursor="pointer"
                      onClick={() => handleStoreSelect(store)}
                      _hover={{ 
                        shadow: 'lg', 
                        transform: 'translateY(-2px)', 
                        borderColor: 'blue.300',
                        bg: selectedStore?.store_id === store.store_id ? 'blue.50' : 'gray.50'
                      }}
                      transition="all 0.3s cubic-bezier(0.4, 0, 0.2, 1)"
                      position="relative"
                    >
                      <CardBody p={4}>
                        <HStack justify="space-between" spacing={3}>
                          <VStack align="start" spacing={2} flex="1" minW="0">
                            <Tooltip label={store.store_name} placement="top">
                              <Text fontWeight="bold" fontSize="md" noOfLines={1} color="gray.800">
                                {store.store_name}
                              </Text>
                            </Tooltip>
                            <Badge colorScheme="purple" fontSize="xs">{store.store_type}</Badge>
                          </VStack>
                          {selectedStore?.store_id === store.store_id && (
                            <Icon as={FaCheckCircle} color="blue.500" boxSize={6} />
                          )}
                        </HStack>
                      </CardBody>
                    </Card>
                  ))}
                </VStack>
              )}
            </CardBody>
          </Card>
        </GridItem>

        {/* Right Panel - Medications Assignment */}
        <GridItem colSpan={{ base: 12, lg: 8 }}>
          <Card shadow="lg" borderWidth="1px" borderColor="gray.100">
            <CardHeader bg="green.50" borderBottom="2px" borderColor="green.100" py={4}>
              <Flex justify="space-between" align="center" flexWrap="wrap" gap={4}>
                <HStack spacing={3}>
                  <Icon as={FaPills} color="green.600" boxSize={5} />
                  <Heading size="md" color="gray.800">Medications to Fulfill</Heading>
                </HStack>
                <HStack spacing={6}>
                  <Stat size="sm" textAlign="right">
                    <StatLabel fontSize="xs" color="gray.600">Progress</StatLabel>
                    <StatNumber fontSize="2xl" color="green.600">
                      {calculateTotalAssigned()} / {assignedMedicines.length}
                    </StatNumber>
                  </Stat>
                </HStack>
              </Flex>
              <Box mt={4}>
                <Flex justify="space-between" align="center" mb={2}>
                  <Text fontSize="xs" color="gray.600" fontWeight="medium">
                    {Math.round((calculateTotalAssigned() / assignedMedicines.length) * 100)}% Complete
                  </Text>
                  <Text fontSize="xs" color="gray.600">
                    {assignedMedicines.length - calculateTotalAssigned()} remaining
                  </Text>
                </Flex>
                <Progress
                  value={(calculateTotalAssigned() / assignedMedicines.length) * 100}
                  colorScheme="green"
                  size="md"
                  borderRadius="full"
                  hasStripe
                  isAnimated
                />
              </Box>
            </CardHeader>

            <CardBody maxH="700px" overflowY="auto" p={4} css={{
              '&::-webkit-scrollbar': {
                width: '8px',
              },
              '&::-webkit-scrollbar-track': {
                background: '#f1f1f1',
                borderRadius: '10px',
              },
              '&::-webkit-scrollbar-thumb': {
                background: '#888',
                borderRadius: '10px',
              },
              '&::-webkit-scrollbar-thumb:hover': {
                background: '#555',
              },
            }}>
              {assignedMedicines.length === 0 ? (
                <Center py={12}>
                  <VStack spacing={4}>
                    <Icon as={FaPills} boxSize={16} color="gray.300" />
                    <Text color="gray.500" fontSize="lg" fontWeight="medium">No medications in this MAR</Text>
                    <Text color="gray.400" fontSize="sm">This record has no medications to fulfill</Text>
                  </VStack>
                </Center>
              ) : (
                <VStack align="stretch" spacing={4}>
                  {assignedMedicines.map((med, index) => (
                    <Card
                      key={index}
                      variant="outline"
                      borderWidth="2px"
                      borderColor={med.is_assigned ? 'green.400' : 'gray.200'}
                      bg={med.is_assigned ? 'green.50' : 'white'}
                      shadow={med.is_assigned ? 'md' : 'sm'}
                      _hover={{ shadow: 'lg' }}
                      transition="all 0.3s"
                      position="relative"
                      overflow="hidden"
                    >
                      {med.is_assigned && (
                        <Box
                          position="absolute"
                          top={0}
                          left={0}
                          w="4px"
                          h="full"
                          bg="green.400"
                        />
                      )}
                      <CardBody p={5}>
                        <Grid templateColumns="repeat(12, 1fr)" gap={5}>
                          <GridItem colSpan={{ base: 12, md: 6 }}>
                            <VStack align="start" spacing={3}>
                              <HStack spacing={3} flexWrap="wrap">
                                <Badge colorScheme="purple" fontSize="sm" px={2} py={1}>{med.type}</Badge>
                                <Tooltip label={med.name} placement="top">
                                  <Text fontWeight="bold" fontSize="lg" color="gray.800" noOfLines={1} flex="1" minW="0">
                                    {med.name}
                                  </Text>
                                </Tooltip>
                              </HStack>
                              <SimpleGrid columns={2} spacing={3} w="full">
                                <Box p={2} bg="gray.50" borderRadius="md">
                                  <Text fontSize="xs" color="gray.600" fontWeight="medium">Dosage</Text>
                                  <Tooltip label={med.dosage} placement="top">
                                    <Text fontSize="sm" fontWeight="semibold" color="gray.800" noOfLines={1}>{med.dosage}</Text>
                                  </Tooltip>
                                </Box>
                                <Box p={2} bg="gray.50" borderRadius="md">
                                  <Text fontSize="xs" color="gray.600" fontWeight="medium">Quantity</Text>
                                  <Text fontSize="sm" fontWeight="semibold" color="gray.800">{med.quantity}</Text>
                                </Box>
                                <Box p={2} bg="gray.50" borderRadius="md" colSpan={2}>
                                  <Text fontSize="xs" color="gray.600" fontWeight="medium">Interval</Text>
                                  <Tooltip label={med.interval} placement="top">
                                    <Text fontSize="sm" fontWeight="semibold" color="gray.800" noOfLines={1}>{med.interval}</Text>
                                  </Tooltip>
                                </Box>
                              </SimpleGrid>
                              {med.remarks && (
                                <Box p={3} bg="blue.50" borderRadius="md" w="full" borderLeft="3px solid" borderColor="blue.400">
                                  <Text fontSize="xs" color="blue.700" fontWeight="medium" mb={1}>Remarks</Text>
                                  <Text fontSize="sm" color="blue.900" noOfLines={2}>{med.remarks}</Text>
                                </Box>
                              )}
                            </VStack>
                          </GridItem>

                          <GridItem colSpan={{ base: 12, md: 6 }}>
                            {med.is_assigned ? (
                              <Card bg="white" borderWidth="2px" borderColor="green.400" shadow="sm">
                                <CardBody p={4}>
                                  <VStack align="start" spacing={3}>
                                    <HStack justify="space-between" w="full">
                                      <HStack>
                                        <Icon as={FaCheckCircle} color="green.500" boxSize={5} />
                                        <Badge colorScheme="green" fontSize="sm" px={2} py={1}>Assigned</Badge>
                                      </HStack>
                                      <Tooltip label="Remove assignment" placement="top">
                                        <IconButton
                                          icon={<FaTimes />}
                                          size="sm"
                                          colorScheme="red"
                                          variant="ghost"
                                          onClick={() => removeItemAssignment(index)}
                                          _hover={{ bg: 'red.50' }}
                                        />
                                      </Tooltip>
                                    </HStack>
                                    <Divider />
                                    <VStack align="start" spacing={2} w="full">
                                      <Box w="full">
                                        <Text fontSize="xs" color="gray.600" fontWeight="medium">Store</Text>
                                        <Tooltip label={med.store_name} placement="top">
                                          <Text fontSize="sm" fontWeight="semibold" color="gray.800" noOfLines={1}>
                                            {med.store_name}
                                          </Text>
                                        </Tooltip>
                                      </Box>
                                      <Box w="full">
                                        <Text fontSize="xs" color="gray.600" fontWeight="medium">Item</Text>
                                        <Tooltip label={med.item_name} placement="top">
                                          <Text fontSize="sm" fontWeight="semibold" color="gray.800" noOfLines={1}>
                                            {med.item_name}
                                          </Text>
                                        </Tooltip>
                                      </Box>
                                      <Box w="full">
                                        <Text fontSize="xs" color="gray.600" fontWeight="medium">Batch Number</Text>
                                        <Text fontSize="sm" fontWeight="semibold" color="gray.800">
                                          {med.batch_no}
                                        </Text>
                                      </Box>
                                    </VStack>
                                    <Divider />
                                    <Flex justify="space-between" w="full" align="center">
                                      <VStack align="start" spacing={0}>
                                        <Text fontSize="xs" color="gray.600">Quantity</Text>
                                        <Text fontSize="lg" fontWeight="bold" color="blue.600">
                                          {med.quantity_assigned} units
                                        </Text>
                                      </VStack>
                                      <VStack align="end" spacing={0}>
                                        <Text fontSize="xs" color="gray.600">Price</Text>
                                        <Text fontSize="lg" fontWeight="bold" color="green.600">
                                          ₹{med.unit_price}
                                        </Text>
                                      </VStack>
                                    </Flex>
                                  </VStack>
                                </CardBody>
                              </Card>
                            ) : (
                              <Center h="full" p={4}>
                                <VStack spacing={3}>
                                  <Icon as={FaBoxes} boxSize={10} color="gray.300" />
                                  <Button
                                    colorScheme="blue"
                                    leftIcon={<FaPlusCircle />}
                                    onClick={() => openAssignmentModal(index)}
                                    isDisabled={!selectedStore}
                                    size="lg"
                                    _hover={{ transform: 'translateY(-2px)', shadow: 'lg' }}
                                    transition="all 0.2s"
                                  >
                                    Assign from Stock
                                  </Button>
                                  {!selectedStore && (
                                    <Text fontSize="xs" color="red.500" textAlign="center">
                                      Please select a store first
                                    </Text>
                                  )}
                                </VStack>
                              </Center>
                            )}
                          </GridItem>
                        </Grid>
                      </CardBody>
                    </Card>
                  ))}
                </VStack>
              )}
            </CardBody>

            <CardFooter borderTop="2px" borderColor="gray.200" bg="gray.50" p={6}>
              <Grid templateColumns="repeat(12, 1fr)" gap={6} w="full">
                <GridItem colSpan={{ base: 12, md: 8 }}>
                  <FormControl>
                    <FormLabel fontSize="sm" fontWeight="semibold" color="gray.700" mb={2}>
                      <HStack>
                        <Icon as={FaNotesMedical} boxSize={4} />
                        <Text>Verification Remarks</Text>
                      </HStack>
                    </FormLabel>
                    <Textarea
                      name="verification_remarks"
                      value={fulfillmentForm.verification_remarks}
                      onChange={handleInputChange}
                      placeholder="Add any verification notes, observations, or special instructions..."
                      size="md"
                      rows={4}
                      borderColor="gray.300"
                      _hover={{ borderColor: 'gray.400' }}
                      _focus={{ borderColor: 'blue.500', shadow: 'sm' }}
                    />
                  </FormControl>
                </GridItem>
                <GridItem colSpan={{ base: 12, md: 4 }}>
                  <VStack h="full" justify="center" spacing={4}>
                    <Card w="full" bg="white" shadow="sm" borderWidth="1px">
                      <CardBody>
                        <Stat textAlign="center">
                          <StatLabel fontSize="xs" color="gray.600">Total Quantity</StatLabel>
                          <StatNumber fontSize="3xl" color="blue.600">{calculateTotalQuantity()}</StatNumber>
                          <StatHelpText fontSize="xs" mb={0}>units to dispense</StatHelpText>
                        </Stat>
                      </CardBody>
                    </Card>
                    <Button
                      colorScheme="green"
                      size="lg"
                      w="full"
                      leftIcon={<FaCheckCircle />}
                      onClick={handleSubmitFulfillment}
                      isLoading={submitting}
                      loadingText="Processing..."
                      isDisabled={!allMedicinesAssigned() || !selectedStore}
                      _hover={{ transform: 'translateY(-2px)', shadow: 'xl' }}
                      _active={{ transform: 'translateY(0)' }}
                      transition="all 0.2s"
                      py={6}
                    >
                      Complete Fulfillment
                    </Button>
                    {!allMedicinesAssigned() && (
                      <Alert status="warning" borderRadius="md" fontSize="xs">
                        <AlertIcon boxSize={4} />
                        Assign all medications to proceed
                      </Alert>
                    )}
                  </VStack>
                </GridItem>
              </Grid>
            </CardFooter>
          </Card>
        </GridItem>
      </Grid>

      {/* Stock Item Selection Modal */}
      <Modal
        isOpen={showAssignmentModal}
        onClose={() => setShowAssignmentModal(false)}
        size="5xl"
        scrollBehavior="inside"
      >
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(4px)" />
        <ModalContent maxH="90vh">
          <ModalHeader bg="blue.50" borderBottom="2px" borderColor="blue.100" py={4}>
            <HStack spacing={3}>
              <Icon as={FaBoxes} color="blue.600" boxSize={6} />
              <Box>
                <Text fontSize="lg" fontWeight="bold" color="gray.800">Select Item from Stock</Text>
                <Text fontSize="sm" color="gray.600" fontWeight="normal">Choose an item and batch to assign</Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton top={4} right={4} />
          <ModalBody p={6}>
            {assignedMedicines[currentMedicineIndex] && (
              <Alert status="info" mb={5} borderRadius="lg" borderWidth="1px" borderColor="blue.200" bg="blue.50">
                <AlertIcon boxSize={5} />
                <Box flex="1">
                  <HStack justify="space-between" align="start" flexWrap="wrap">
                    <Box>
                      <Tooltip label={assignedMedicines[currentMedicineIndex].name} placement="top">
                        <Text fontWeight="bold" fontSize="md" color="blue.900" noOfLines={1}>
                          {assignedMedicines[currentMedicineIndex].name}
                        </Text>
                      </Tooltip>
                      <HStack spacing={3} mt={1}>
                        <Badge colorScheme="blue">
                          Required: {assignedMedicines[currentMedicineIndex].quantity} units
                        </Badge>
                        <Badge colorScheme="purple">
                          {assignedMedicines[currentMedicineIndex].type}
                        </Badge>
                      </HStack>
                    </Box>
                  </HStack>
                </Box>
              </Alert>
            )}

            {loadingItems ? (
              <Center py={12}>
                <VStack spacing={4}>
                  <Spinner size="xl" thickness="4px" color="blue.500" />
                  <Text color="gray.600" fontSize="sm">Loading available items...</Text>
                </VStack>
              </Center>
            ) : storeItems.length === 0 ? (
              <Center py={12}>
                <VStack spacing={4}>
                  <Icon as={FaExclamationTriangle} boxSize={16} color="orange.300" />
                  <Text color="gray.600" fontSize="lg" fontWeight="medium">No items available in this store</Text>
                  <Text color="gray.500" fontSize="sm">Try selecting a different store</Text>
                </VStack>
              </Center>
            ) : (
              <Box>
                <Text fontSize="sm" fontWeight="semibold" color="gray.700" mb={3}>
                  Available Items ({storeItems.length})
                </Text>
                <Box maxH="450px" overflowY="auto" pr={2} css={{
                  '&::-webkit-scrollbar': {
                    width: '8px',
                  },
                  '&::-webkit-scrollbar-track': {
                    background: '#f1f1f1',
                    borderRadius: '10px',
                  },
                  '&::-webkit-scrollbar-thumb': {
                    background: '#888',
                    borderRadius: '10px',
                  },
                  '&::-webkit-scrollbar-thumb:hover': {
                    background: '#555',
                  },
                }}>
                  <VStack align="stretch" spacing={3}>
                    {storeItems.map((item) => (
                      <Card
                        key={item.item_id}
                        variant="outline"
                        borderWidth="2px"
                        borderColor={selectedItem?.item_id === item.item_id ? 'blue.400' : 'gray.200'}
                        bg={selectedItem?.item_id === item.item_id ? 'blue.50' : 'white'}
                        cursor="pointer"
                        onClick={() => handleItemSelect(item)}
                        _hover={{ 
                          shadow: 'lg', 
                          borderColor: 'blue.300',
                          transform: 'translateY(-2px)'
                        }}
                        transition="all 0.3s"
                      >
                        <CardBody p={4}>
                          <Flex justify="space-between" align="center" gap={3}>
                            <VStack align="start" spacing={2} flex="1" minW="0">
                              <Tooltip label={item.item_name} placement="top">
                                <Text fontWeight="bold" fontSize="md" color="gray.800" noOfLines={1}>
                                  {item.item_name}
                                </Text>
                              </Tooltip>
                              <Wrap spacing={2}>
                                <Badge fontSize="xs" colorScheme="gray">{item.item_code}</Badge>
                                <Badge fontSize="xs" colorScheme="green" fontWeight="bold">
                                  {item.total_available_qty} {item.uom_name}
                                </Badge>
                                {item.batches?.length > 0 && (
                                  <Badge fontSize="xs" colorScheme="purple">
                                    {item.batches.length} {item.batches.length === 1 ? 'batch' : 'batches'}
                                  </Badge>
                                )}
                              </Wrap>
                            </VStack>
                            {selectedItem?.item_id === item.item_id && (
                              <Icon as={FaCheckCircle} color="blue.500" boxSize={7} />
                            )}
                          </Flex>
                        </CardBody>
                      </Card>
                    ))}
                  </VStack>
                </Box>
              </Box>
            )}

            {selectedItem && autoSelectedBatch && (
              <Box mt={6}>
                <Divider my={5} borderColor="gray.300" />
                <HStack mb={4}>
                  <Icon as={FaCheckCircle} color="green.500" boxSize={5} />
                  <Heading size="md" color="gray.800">Selected Batch Details</Heading>
                </HStack>
                <Card bg="green.50" borderColor="green.400" borderWidth="2px" shadow="md">
                  <CardBody p={5}>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={5}>
                      <Box p={3} bg="white" borderRadius="md" shadow="sm">
                        <Text fontSize="xs" color="gray.600" fontWeight="medium" mb={1}>Batch Number</Text>
                        <Text fontWeight="bold" fontSize="lg" color="gray.800">{autoSelectedBatch.batch_no}</Text>
                      </Box>
                      <Box p={3} bg="white" borderRadius="md" shadow="sm">
                        <Text fontSize="xs" color="gray.600" fontWeight="medium" mb={1}>Available Quantity</Text>
                        <Text fontWeight="bold" fontSize="lg" color="green.600">{autoSelectedBatch.current_qty} units</Text>
                      </Box>
                      <Box p={3} bg="white" borderRadius="md" shadow="sm">
                        <Text fontSize="xs" color="gray.600" fontWeight="medium" mb={1}>Expiry Date</Text>
                        <HStack>
                          <Icon as={FaCalendarAlt} color="orange.500" boxSize={4} />
                          <Text fontWeight="bold" fontSize="md" color="gray.800">
                            {formatDate(autoSelectedBatch.expiry_date)}
                          </Text>
                        </HStack>
                      </Box>
                      <Box p={3} bg="white" borderRadius="md" shadow="sm">
                        <Text fontSize="xs" color="gray.600" fontWeight="medium" mb={1}>Days to Expiry</Text>
                        <Badge 
                          colorScheme={autoSelectedBatch.days_to_expiry < 90 ? 'orange' : 'green'}
                          fontSize="md"
                          px={3}
                          py={1}
                        >
                          {autoSelectedBatch.days_to_expiry} days
                        </Badge>
                      </Box>
                    </SimpleGrid>

                    <Divider my={4} />

                    <FormControl>
                      <FormLabel fontWeight="semibold" color="gray.700" mb={3}>
                        <HStack>
                          <Icon as={FaPills} boxSize={4} />
                          <Text>Quantity to Assign</Text>
                        </HStack>
                      </FormLabel>
                      <NumberInput
                        value={quantity}
                        onChange={(valueString, valueNumber) => handleQuantityChange(valueNumber)}
                        min={1}
                        max={Math.min(
                          autoSelectedBatch.current_qty,
                          parseInt(assignedMedicines[currentMedicineIndex]?.quantity) || 1
                        )}
                        size="lg"
                      >
                        <NumberInputField 
                          bg="white" 
                          borderWidth="2px"
                          _focus={{ borderColor: 'blue.400', shadow: 'md' }}
                        />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                      <Text fontSize="xs" color="gray.600" mt={2}>
                        Maximum: {Math.min(
                          autoSelectedBatch.current_qty,
                          parseInt(assignedMedicines[currentMedicineIndex]?.quantity) || 1
                        )} units
                      </Text>
                    </FormControl>
                  </CardBody>
                </Card>
              </Box>
            )}
          </ModalBody>
          <ModalFooter bg="gray.50" borderTop="2px" borderColor="gray.200" p={5}>
            <Button 
              variant="ghost" 
              mr={3} 
              onClick={() => setShowAssignmentModal(false)}
              size="lg"
              _hover={{ bg: 'gray.100' }}
            >
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              onClick={assignItemToMedicine}
              isDisabled={!selectedItem || !autoSelectedBatch}
              leftIcon={<FaCheck />}
              size="lg"
              px={8}
              _hover={{ transform: 'translateY(-2px)', shadow: 'lg' }}
              _active={{ transform: 'translateY(0)' }}
              transition="all 0.2s"
            >
              Assign Batch
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default MARFulfillmentPage;
