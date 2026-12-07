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
  FaExclamationTriangle,
  FaFileInvoice
} from 'react-icons/fa';
import {useAuth} from '../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const PrescriptionFulfillmentPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { prescription } = location.state || {};
  const { user } = useAuth();
  console.log('User Info:', user);
  const hospital_code = user?.hospital_code;
  const hospitalId = user?.hospital_id;
  const currency = user?.currency || 'INR';
  const [selectedPrescription, setSelectedPrescription] = useState(prescription || null);
  const [stores, setStores] = useState([]);
  const [selectedStore, setSelectedStore] = useState(null);
  const [storeItems, setStoreItems] = useState([]);
  const [assignedMedicines, setAssignedMedicines] = useState([]);
  const [fulfillmentForm, setFulfillmentForm] = useState({
    verification_remarks: '',
    fulfilled_by: user?.id 
  });
  const [submitting, setSubmitting] = useState(false);
  const [loadingStores, setLoadingStores] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);
  const [currentMedicineIndex, setCurrentMedicineIndex] = useState(0);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [autoSelectedBatch, setAutoSelectedBatch] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [existingFulfillment, setExistingFulfillment] = useState(null);
  const [loadingFulfillment, setLoadingFulfillment] = useState(true);
  const toast = useToast();
  const token = localStorage.getItem('token');

  // Format currency function
  const formatCurrency = (amount) => {
    if (!amount && amount !== 0) return 'N/A';
    return `${currency} ${parseFloat(amount).toFixed(2)}`;
  };

  // Check if fulfillment already exists
  const checkExistingFulfillment = async (prescriptionId) => {
    if (!prescriptionId) return;
    
    setLoadingFulfillment(true);
    try {
      const response = await axios.get(`${BaseUrl}/prescription-fulfillments/prescription/${prescriptionId}`);
      if (response.data.success && response.data.prescriptionFulfillment) {
        setExistingFulfillment(response.data.prescriptionFulfillment);
      }
    } catch (error) {
        console.error('Error:', error);
      // 404 means no fulfillment exists yet, which is fine
      if (error.response?.status !== 404) {
        console.error('Error checking existing fulfillment:', error);
      }
    } finally {
      setLoadingFulfillment(false);
    }
  };

  // If no prescription data, redirect back
  useEffect(() => {
    if (!selectedPrescription) {
      navigate('/fulfillment');
    } else {
      checkExistingFulfillment(selectedPrescription.prescription_id);
    }
  }, [selectedPrescription, navigate]);

  // Fetch all stores and auto-select based on incharge_id
  const fetchStores = async () => {
    if (existingFulfillment) return;
    
    setLoadingStores(true);
    try {
      const response = await axios.get(`${BaseUrl}/store-master`,
        {
          params: { hospitalId },
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          }
        }
      );
      console.log('Fetched stores:', response.data);
      const storesData = response.data || [];
      setStores(storesData);
      
      // Auto-select store based on incharge_id == user?.id
      if (user?.id && storesData.length > 0) {
        const userStore = storesData.find(store => store.incharge_id === user.id);
        if (userStore) {
          console.log('Auto-selected store:', userStore);
          setSelectedStore(userStore);
          fetchStoreItems(userStore.store_id);
        } else {
          toast({
            title: 'No Store Found',
            description: 'You are not assigned as incharge of any store',
            status: 'warning',
            duration: 5000,
            isClosable: true,
          });
        }
      }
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

  // Fetch items from selected store with pricing
  const fetchStoreItems = async (storeId) => {
    if (!storeId || existingFulfillment) return;
    
    setLoadingItems(true);
    try {
      const response = await axios.get(`${BaseUrl}/items-master/items-from-stock/${storeId}?hospital_id=${user?.hospital_id}`);
      setStoreItems(response.data.data || []);
      console.log(`Fetched items for store ${storeId}:`, response.data.data);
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
    if (selectedPrescription && !existingFulfillment) {
      fetchStores();
      // Initialize assigned medicines from prescription
      if (selectedPrescription?.medicine && Array.isArray(selectedPrescription.medicine)) {
        const initialAssignments = selectedPrescription.medicine.map(med => ({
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
          total_price: 0,
          expiry_date: null,
          is_assigned: false
        }));
        setAssignedMedicines(initialAssignments);
      }
    }
  }, [selectedPrescription, existingFulfillment]);

  // Open assignment modal for a specific medicine
  const openAssignmentModal = (medicineIndex) => {
    if (existingFulfillment) return;
    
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
    const prescribedQty = currentMedicine?.quantity || 0;
    
    if (item.batches && item.batches.length > 0) {
      // Filter valid batches (not expired, with quantity > 0)
      const validBatches = item.batches
        .filter(batch => !batch.is_expired && batch.current_qty > 0)
        .sort((a, b) => {
          // Sort by nearest expiry date
          if (a.days_to_expiry !== null && b.days_to_expiry !== null) {
            return a.days_to_expiry - b.days_to_expiry;
          }
          if (a.days_to_expiry !== null && b.days_to_expiry === null) return -1;
          if (a.days_to_expiry === null && b.days_to_expiry !== null) return 1;
          return b.current_qty - a.current_qty;
        });
      
      if (validBatches.length > 0) {
        // Auto-select the batch with nearest expiry
        const selectedBatch = validBatches[0];
        setAutoSelectedBatch(selectedBatch);
        
        // Set quantity to prescribed quantity or available quantity, whichever is smaller
        const availableQty = selectedBatch.current_qty;
        const assignedQty = Math.min(prescribedQty, availableQty);
        setQuantity(assignedQty > 0 ? assignedQty : 1);
        
        toast({
          title: 'Batch auto-selected',
          description: `Selected batch #${selectedBatch.batch_no} (${selectedBatch.current_qty} units available)`,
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

  // Calculate the correct price based on the rules
  const calculatePrice = (item, quantity, isUnitApplicable, packSize, unitPrice, actualPrice) => {
    const qty = Number(quantity) || 0;
    const packSizeNum = Number(packSize) || 0;
    const unitPriceNum = Number(unitPrice) || 0;
    const actualPriceNum = Number(actualPrice) || 0;
    
    console.log('Price Calculation:', { qty, packSizeNum, isUnitApplicable, unitPriceNum, actualPriceNum });
    
    // Rule 1: If unit price is applicable AND quantity equals pack size, use actual price
    if (isUnitApplicable && packSizeNum > 0 && qty === packSizeNum) {
      return actualPriceNum;
    }
    
    // Rule 2: If unit price is NOT applicable AND quantity equals pack size, use actual price
    if (!isUnitApplicable && packSizeNum > 0 && qty === packSizeNum) {
      return actualPriceNum;
    }
    
    // Default: Use unit price * quantity
    // This covers:
    // - unit price applicable but qty != pack size
    // - unit price not applicable but qty != pack size
    return unitPriceNum * qty;
  };

  // Handle quantity change
  const handleQuantityChange = (value) => {
    if (!autoSelectedBatch) return;
    
    const maxQuantity = autoSelectedBatch.current_qty || 1;
    const prescribedQty = assignedMedicines[currentMedicineIndex]?.quantity || 0;
    const newValue = Math.min(value, maxQuantity, prescribedQty);
    setQuantity(newValue > 0 ? newValue : 1);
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
    
    // Get pricing information
    const pricing = selectedItem.pricing || {};
    const isUnitApplicable = pricing.is_unit_applicable || false;
    const packSize = pricing.pack_size ? parseInt(pricing.pack_size) : 0;
    const unitPrice = pricing.unit_price || 0;
    const actualPrice = pricing.price || 0;
    
    // Calculate the correct price based on the rules
    const calculatedPrice = calculatePrice(selectedItem, quantity, isUnitApplicable, packSize, unitPrice, actualPrice);
    const unitPriceToUse = isUnitApplicable ? unitPrice : actualPrice / (packSize || 1);
    
    console.log('Price calculation result:', {
      quantity,
      packSize,
      isUnitApplicable,
      unitPrice,
      actualPrice,
      calculatedPrice,
      unitPriceToUse
    });
    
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
      unit_price: unitPriceToUse,
      total_price: calculatedPrice,
      expiry_date: autoSelectedBatch.expiry_date,
      pack_size: pricing.pack_size || '',
      uom_id: selectedItem.uom_id || null,
      is_assigned: true
    };

    setAssignedMedicines(updatedMedicines);
    setShowAssignmentModal(false);
    
    toast({
      title: 'Success',
      description: `Batch ${autoSelectedBatch.batch_no} assigned with ${quantity} units (Total: ${formatCurrency(calculatedPrice)})`,
      status: 'success',
      duration: 3000,
      isClosable: true,
    });
  };

  // Remove item assignment
  const removeItemAssignment = (medicineIndex) => {
    if (existingFulfillment) return;
    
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
      total_price: 0,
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

  const calculateTotalAmount = () => {
    return assignedMedicines.reduce((total, med) => total + (med.total_price || 0), 0);
  };

  // Check if all medicines are assigned
  const allMedicinesAssigned = () => {
    return assignedMedicines.every(med => med.is_assigned);
  };

  // Debug function to see what data will be sent
  const debugData = () => {
    const medications_dispensed = assignedMedicines.map(med => {
      const quantityDispensed = med.quantity_assigned || 0;
      
      return {
        drug_name: String(med.drug_name || ''),
        dosage: String(med.dosage || ''),
        quantity_prescribed: Number(med.quantity) || 0,
        quantity_dispensed: Number(quantityDispensed) || 0,
        item_id: Number(med.item_id) || null,
        item_name: String(med.item_name || ''),
        batch_number: String(med.batch_no || ''),
        store_id: Number(selectedStore?.store_id) || null,
        store_name: String(selectedStore?.store_name || ''),
        frequency: String(med.frequency || ''),
        food_timing: String(med.food_timing || ''),
        instructions: String(med.instructions || ''),
        unit_price: Number(med.unit_price || 0),
        total_price: Number(med.total_price || 0),
        expiry_date: med.expiry_date || null,
        uom_id: med.uom_id || null,
        pack_size: med.pack_size || ''
      };
    });

    const fulfillmentData = {
      prescription_id: Number(selectedPrescription?.prescription_id) || 0,
      patient_id: Number(selectedPrescription?.patient_id) || 0,
      casesheet_id: Number(selectedPrescription?.casesheet_id) || 0,
      hospital_id: Number(hospitalId) || 0,
      store_id: Number(selectedStore?.store_id) || 0,
      medications_dispensed: medications_dispensed,
      verification_remarks: String(fulfillmentForm.verification_remarks || ''),
      fulfilled_by: Number(fulfillmentForm.fulfilled_by || user?.id || 1)
    };

    console.log('DEBUG - Medications Array:', medications_dispensed);
    console.log('DEBUG - Full Data:', fulfillmentData);
    console.log('DEBUG - JSON String:', JSON.stringify(fulfillmentData, null, 2));

    toast({
      title: 'Data Debugged',
      description: 'Check console for data structure',
      status: 'info',
      duration: 3000,
      isClosable: true,
    });
  };

  // Generate invoice number
  const generateInvoiceNumber = () => {
    const storeCode = selectedStore?.store_code || 'STORE';
    const hospitalCode = hospital_code || 'HOSP';
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = String(now.getFullYear()).slice(2);
    const random = String(Math.floor(Math.random() * 100000000)).padStart(8, '0');
    return `${hospitalCode}/${storeCode}/${month}${year}/${random}`;
  };

  // Handle form submission
  const handleSubmitFulfillment = async () => {
    if (existingFulfillment) return;
    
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
        drug_name: String(med.drug_name || ''),
        dosage: String(med.dosage || ''),
        quantity_prescribed: Number(med.quantity) || 0,
        quantity_dispensed: Number(quantityDispensed) || 0,
        item_id: Number(med.item_id) || null,
        item_name: String(med.item_name || ''),
        batch_number: String(med.batch_no || ''),
        store_id: Number(selectedStore.store_id) || null,
        store_name: String(selectedStore.store_name || ''),
        frequency: String(med.frequency || ''),
        food_timing: String(med.food_timing || ''),
        instructions: String(med.instructions || ''),
        unit_price: Number(med.unit_price || 0),
        total_price: Number(med.total_price || 0),
        expiry_date: med.expiry_date || null,
        uom_id: med.uom_id || null,
        pack_size: med.pack_size || ''
      };
    });

    const fulfillmentData = {
      prescription_id: Number(selectedPrescription.prescription_id),
      patient_id: Number(selectedPrescription.patient_id),
      casesheet_id: Number(selectedPrescription.casesheet_id) || null,
      hospital_id: Number(hospitalId),
      store_id: Number(selectedStore.store_id),
      medications_dispensed: medications_dispensed,
      verification_remarks: String(fulfillmentForm.verification_remarks || ''),
      fulfilled_by: Number(fulfillmentForm.fulfilled_by || user?.id || 1)
    };

    console.log('Submitting data to backend:', fulfillmentData);

    setSubmitting(true);
    try {
      const response = await axios.post(
        `${BaseUrl}/prescription-fulfillments/create`,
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
        description: 'Prescription fulfilled successfully with invoice',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });

      // Refresh page to show fulfillment details
      setTimeout(() => {
        window.location.reload();
      }, 1500);
      
    } catch (error) {
      console.error('Error fulfilling prescription:', error);
      console.error('Error response:', error.response?.data);
      
      let errorMessage = 'Failed to fulfill prescription';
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

  if (!selectedPrescription) {
    return (
      <ChakraContainer maxW="container.xl" py={8}>
        <Center minH="60vh">
          <Spinner size="xl" color="blue.500" thickness="4px" />
        </Center>
      </ChakraContainer>
    );
  }

  return (
    <ChakraContainer maxW="container.xl" py={6} px={{ base: 4, md: 6 }}>
      {/* Breadcrumb Navigation */}
      <Box mb={6}>
        <Breadcrumb spacing="8px" separator={<FaChevronRight size="12px" />} mb={4}>
          <BreadcrumbItem>
            <BreadcrumbLink href="/" color="gray.500">
              <Icon as={FaHome} mr={2} />
              Home
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbLink href="/fulfillment" color="gray.500">
              Prescription Fulfillment
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>
            <BreadcrumbLink color="blue.600" fontWeight="semibold">
              Prescription #{selectedPrescription.prescription_id}
            </BreadcrumbLink>
          </BreadcrumbItem>
        </Breadcrumb>
      </Box>

      {/* Header Section */}
      <Box mb={8}>
        <Flex align="center" justify="space-between" mb={6}>
          <Flex align="center">
            <IconButton
              icon={<FaArrowLeft />}
              variant="outline"
              colorScheme="gray"
              mr={4}
              onClick={() => navigate('/fulfillment')}
              aria-label="Go back"
              size="lg"
            />
            <Box>
              <Flex align="center" mb={2}>
                <Icon as={FaPrescription} w={8} h={8} color="blue.500" mr={3} />
                <Heading size="lg" color="gray.800">
                  {existingFulfillment ? 'Prescription Fulfillment Details' : 'Prescription Fulfillment'}
                </Heading>
                {existingFulfillment && (
                  <Badge colorScheme="green" ml={3} fontSize="md" px={3} py={1}>
                    <Icon as={FaCheckCircle} mr={2} />
                    Fulfilled
                  </Badge>
                )}
              </Flex>
              <Text color="gray.600" fontSize="md">
                {existingFulfillment 
                  ? 'View fulfillment details and dispensed medications' 
                  : 'Fill prescription and dispense medications from pharmacy store'}
              </Text>
            </Box>
          </Flex>
          <Button
            colorScheme="gray"
            variant="outline"
            leftIcon={<FaBug />}
            onClick={debugData}
            size="md"
          >
            Debug Data
          </Button>
        </Flex>

        {/* Prescription Info Cards */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4} mb={6}>
          <Card variant="outline" borderColor="blue.100" shadow="sm">
            <CardBody>
              <Flex align="center">
                <Center bg="blue.50" p={3} borderRadius="md" mr={4}>
                  <Icon as={FaIdCard} color="blue.500" boxSize={5} />
                </Center>
                <Box>
                  <Text fontSize="sm" color="gray.600">Prescription ID</Text>
                  <Text fontWeight="bold" fontSize="lg">#{selectedPrescription.prescription_id}</Text>
                </Box>
              </Flex>
            </CardBody>
          </Card>

          <Card variant="outline" borderColor="green.100" shadow="sm">
            <CardBody>
              <Flex align="center">
                <Center bg="green.50" p={3} borderRadius="md" mr={4}>
                  <Icon as={FaUserInjured} color="green.500" boxSize={5} />
                </Center>
                <Box>
                  <Text fontSize="sm" color="gray.600">Patient</Text>
                  <Text fontWeight="bold" fontSize="lg">
                    {selectedPrescription.patient_first_name} {selectedPrescription.patient_last_name}
                  </Text>
                </Box>
              </Flex>
            </CardBody>
          </Card>

          <Card variant="outline" borderColor="purple.100" shadow="sm">
            <CardBody>
              <Flex align="center">
                <Center bg="purple.50" p={3} borderRadius="md" mr={4}>
                  <Icon as={FaUserMd} color="purple.500" boxSize={5} />
                </Center>
                <Box>
                  <Text fontSize="sm" color="gray.600">Prescribed By</Text>
                  <Text fontWeight="bold" fontSize="lg">{selectedPrescription.doctor_name || 'N/A'}</Text>
                </Box>
              </Flex>
            </CardBody>
          </Card>

          <Card variant="outline" borderColor="orange.100" shadow="sm">
            <CardBody>
              <Flex align="center">
                <Center bg="orange.50" p={3} borderRadius="md" mr={4}>
                  <Icon as={FaCalendarAlt} color="orange.500" boxSize={5} />
                </Center>
                <Box>
                  <Text fontSize="sm" color="gray.600">Date</Text>
                  <Text fontWeight="bold" fontSize="lg">
                    {formatDate(selectedPrescription.created_at)}
                  </Text>
                </Box>
              </Flex>
            </CardBody>
          </Card>
        </SimpleGrid>

        <Divider />
      </Box>

      {/* Loading State */}
      {loadingFulfillment ? (
        <Center minH="400px">
          <VStack spacing={4}>
            <Spinner size="xl" color="blue.500" thickness="4px" />
            <Text color="gray.600">Checking fulfillment status...</Text>
          </VStack>
        </Center>
      ) : existingFulfillment ? (
        /* EXISTING FULFILLMENT VIEW */
        <Stack spacing={6}>
          {/* Fulfillment Header */}
          <Card variant="elevated" shadow="sm">
            <CardHeader bg="green.50" py={4} borderBottom="1px" borderColor="green.100">
              <Flex align="center" justify="space-between">
                <Flex align="center">
                  <Center bg="green.100" p={2} borderRadius="md" mr={3}>
                    <Icon as={FaCheckCircle} color="green.600" boxSize={5} />
                  </Center>
                  <Box>
                    <Heading size="md" color="green.800">
                      Fulfillment Details
                    </Heading>
                    <Text fontSize="sm" color="green.600">
                      Fulfilled on {formatDate(existingFulfillment.fulfillment_date)}
                    </Text>
                  </Box>
                </Flex>
                <Badge colorScheme="green" fontSize="lg" px={4} py={2}>
                  Fulfillment ID: #{existingFulfillment.fulfillment_id}
                </Badge>
              </Flex>
            </CardHeader>
            <CardBody>
              <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6} mb={6}>
                <Box p={4} bg="blue.50" borderRadius="lg" border="1px" borderColor="blue.200">
                  <Text fontSize="sm" color="blue.700" fontWeight="medium" mb={2}>
                    <Icon as={FaStore} mr={2} />
                    Dispensed From
                  </Text>
                  <Text fontWeight="bold" fontSize="lg" color="blue.800">
                    {existingFulfillment.medications_dispensed?.[0]?.store_name || 'N/A'}
                  </Text>
                </Box>

                <Box p={4} bg="purple.50" borderRadius="lg" border="1px" borderColor="purple.200">
                  <Text fontSize="sm" color="purple.700" fontWeight="medium" mb={2}>
                    <Icon as={FaUserMd} mr={2} />
                    Fulfilled By
                  </Text>
                  <Text fontWeight="bold" fontSize="lg" color="purple.800">
                    {existingFulfillment.fulfilled_by_name}
                  </Text>
                  <Text fontSize="sm" color="purple.600">
                    {existingFulfillment.fulfilled_by_designation}
                  </Text>
                </Box>

                <Box p={4} bg="teal.50" borderRadius="lg" border="1px" borderColor="teal.200">
                  <Text fontSize="sm" color="teal.700" fontWeight="medium" mb={2}>
                    <Icon as={FaBoxes} mr={2} />
                    Total Items
                  </Text>
                  <Text fontWeight="bold" fontSize="lg" color="teal.800">
                    {existingFulfillment.medications_dispensed?.length || 0}
                  </Text>
                  <Text fontSize="sm" color="teal.600">medications dispensed</Text>
                </Box>
              </SimpleGrid>

              {/* Verification Remarks */}
              {existingFulfillment.verification_remarks && (
                <Box mb={6}>
                  <Text fontWeight="medium" color="gray.700" mb={2}>
                    <Icon as={FaNotesMedical} mr={2} />
                    Verification Remarks
                  </Text>
                  <Card variant="outline" borderColor="gray.200">
                    <CardBody>
                      <Text color="gray.700">
                        {existingFulfillment.verification_remarks}
                      </Text>
                    </CardBody>
                  </Card>
                </Box>
              )}
            </CardBody>
          </Card>

          {/* Dispensed Medications Table */}
          <Card variant="elevated" shadow="sm">
            <CardHeader bg="blue.50" py={4} borderBottom="1px" borderColor="blue.100">
              <Heading size="md" color="blue.800">
                <Icon as={FaPills} mr={2} />
                Dispensed Medications
              </Heading>
            </CardHeader>
            <CardBody p={0}>
              <Box overflowX="auto">
                <Table variant="simple" size="md">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th px={6} py={4} color="gray.600" fontWeight="semibold">#</Th>
                      <Th px={6} py={4} color="gray.600" fontWeight="semibold">Medicine Details</Th>
                      <Th px={6} py={4} color="gray.600" fontWeight="semibold">Dosage & Frequency</Th>
                      <Th px={6} py={4} color="gray.600" fontWeight="semibold">Store Item</Th>
                      <Th px={6} py={4} color="gray.600" fontWeight="semibold">Batch Details</Th>
                      <Th px={6} py={4} color="gray.600" fontWeight="semibold">Quantity</Th>
                      <Th px={6} py={4} color="gray.600" fontWeight="semibold">Amount</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {existingFulfillment.medications_dispensed?.map((med, index) => (
                      <Tr key={index} _hover={{ bg: "gray.50" }} borderBottom="1px" borderColor="gray.100">
                        <Td px={6} py={4}>
                          <Center>
                            <Text fontWeight="bold" fontSize="lg">{index + 1}</Text>
                          </Center>
                        </Td>
                        <Td px={6} py={4}>
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="semibold" color="gray.800">{med.drug_name}</Text>
                            {med.instructions && (
                              <Text fontSize="sm" color="gray.600">
                                Instructions: {med.instructions}
                              </Text>
                            )}
                          </VStack>
                        </Td>
                        <Td px={6} py={4}>
                          <VStack align="start" spacing={1}>
                            <Badge colorScheme="blue" fontSize="xs">{med.dosage}</Badge>
                            <Badge colorScheme="purple" fontSize="xs">{med.frequency}</Badge>
                            <Badge colorScheme="orange" fontSize="xs">{med.food_timing}</Badge>
                          </VStack>
                        </Td>
                        <Td px={6} py={4}>
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="medium">{med.item_name}</Text>
                            <Text fontSize="sm" color="gray.600">
                              Store: {med.store_name}
                            </Text>
                          </VStack>
                        </Td>
                        <Td px={6} py={4}>
                          <VStack align="start" spacing={1}>
                            <HStack>
                              <Badge colorScheme="green">Batch #{med.batch_number}</Badge>
                            </HStack>
                            {med.expiry_date && (
                              <Text fontSize="xs" color="gray.600">
                                Expiry: {formatDate(med.expiry_date)}
                              </Text>
                            )}
                          </VStack>
                        </Td>
                        <Td px={6} py={4}>
                          <VStack align="start" spacing={1}>
                            <HStack>
                              <Box>
                                <Text fontSize="xs" color="gray.600">Prescribed</Text>
                                <Badge colorScheme="blue">{med.quantity_prescribed}</Badge>
                              </Box>
                              <Icon as={FaChevronRight} color="gray.400" />
                              <Box>
                                <Text fontSize="xs" color="gray.600">Dispensed</Text>
                                <Badge colorScheme="green">{med.quantity_dispensed}</Badge>
                              </Box>
                            </HStack>
                            {med.quantity_prescribed !== med.quantity_dispensed && (
                              <Badge colorScheme="yellow" fontSize="xs">
                                Partial Dispense
                              </Badge>
                            )}
                          </VStack>
                        </Td>
                        <Td px={6} py={4}>
                          <Text fontWeight="bold" color="blue.600">
                            {formatCurrency(med.total_price)}
                          </Text>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            </CardBody>
            <CardFooter borderTop="1px" borderColor="gray.200" bg="gray.50">
              <Flex justify="space-between" align="center" w="full">
                <Text fontSize="sm" color="gray.600">
                  Total {existingFulfillment.medications_dispensed?.length || 0} medications dispensed
                </Text>
                <Text fontSize="lg" fontWeight="bold" color="blue.600">
                  Total Amount: {formatCurrency(existingFulfillment.medications_dispensed?.reduce((sum, med) => sum + (med.total_price || 0), 0))}
                </Text>
              </Flex>
            </CardFooter>
          </Card>
        </Stack>
      ) : (
        /* NEW FULFILLMENT FORM */
        <>
          {/* Store Information Card */}
          <Card variant="elevated" mb={6} shadow="sm">
            <CardHeader bg="teal.50" py={4} borderBottom="1px" borderColor="teal.100">
              <Flex align="center" justify="space-between">
                <Flex align="center">
                  <Center bg="teal.100" p={2} borderRadius="md" mr={3}>
                    <Icon as={FaStore} color="teal.700" boxSize={5} />
                  </Center>
                  <Heading size="md" color="teal.800">
                    Pharmacy Store
                  </Heading>
                </Flex>
              </Flex>
            </CardHeader>
            <CardBody py={6}>
              {loadingStores ? (
                <Flex justify="center" align="center" py={10}>
                  <Spinner color="teal.500" size="lg" mr={4} />
                  <Text color="gray.600">Loading store details...</Text>
                </Flex>
              ) : selectedStore ? (
                <Flex 
                  p={4} 
                  bg="teal.50" 
                  borderRadius="lg" 
                  border="2px" 
                  borderColor="teal.200"
                  align="center"
                  justify="space-between"
                  wrap="wrap"
                  gap={4}
                >
                  <Flex align="center" gap={4}>
                    <Center bg="teal.100" p={3} borderRadius="full">
                      <Icon as={FaStore} color="teal.700" boxSize={6} />
                    </Center>
                    <Box>
                      <Text fontWeight="bold" fontSize="lg" color="teal.800">
                        {selectedStore.store_name}
                      </Text>
                      <HStack spacing={4} mt={1}>
                        <Text fontSize="sm" color="teal.600">
                          <Icon as={FaIdCard} mr={1} />
                          {selectedStore.store_code}
                        </Text>
                        <Badge colorScheme="teal" variant="subtle">
                          {selectedStore.store_type || 'Pharmacy'}
                        </Badge>
                        <Badge colorScheme={selectedStore.is_active ? "green" : "red"} variant="subtle">
                          {selectedStore.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </HStack>
                    </Box>
                  </Flex>
                  <Flex align="center" gap={6}>
                    <VStack align="start" spacing={0}>
                      <Text fontSize="xs" color="teal.600">Incharge</Text>
                      <Text fontWeight="semibold" color="teal.800">
                        {selectedStore.incharge_name}
                      </Text>
                      <Text fontSize="xs" color="teal.600">
                        {selectedStore.incharge_designation}
                      </Text>
                    </VStack>
                    <VStack align="start" spacing={0}>
                      <Text fontSize="xs" color="teal.600">Contact</Text>
                      <Text fontWeight="semibold" color="teal.800">
                        {selectedStore.incharge_mobile}
                      </Text>
                    </VStack>
                  </Flex>
                </Flex>
              ) : (
                <Alert status="error" borderRadius="md" variant="left-accent">
                  <AlertIcon />
                  <Box>
                    <Text fontWeight="bold">No Store Assigned</Text>
                    <Text fontSize="sm">You are not assigned as incharge of any pharmacy store.</Text>
                  </Box>
                </Alert>
              )}
            </CardBody>
          </Card>

          {/* Step 2: Medicine Assignment */}
          {selectedStore && (
            <Card variant="elevated" mb={6} shadow="sm">
              <CardHeader bg="purple.50" py={4} borderBottom="1px" borderColor="purple.100">
                <Flex align="center" justify="space-between">
                  <Flex align="center">
                    <Center bg="purple.100" p={2} borderRadius="md" mr={3}>
                      <Text fontWeight="bold" color="purple.700">1</Text>
                    </Center>
                    <Heading size="md" color="purple.800">
                      <Icon as={FaPrescription} mr={2} />
                      Assign Medicines from {selectedStore.store_name}
                    </Heading>
                  </Flex>
                  <Badge 
                    colorScheme={allMedicinesAssigned() ? "green" : "orange"} 
                    fontSize="md" 
                    px={3}
                    py={1}
                  >
                    {calculateTotalAssigned()}/{assignedMedicines.length} Assigned
                  </Badge>
                </Flex>
              </CardHeader>
              <CardBody p={0}>
                <Box overflowX="auto">
                  <Table variant="simple" size="md">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th px={6} py={4} color="gray.600" fontWeight="semibold">#</Th>
                        <Th px={6} py={4} color="gray.600" fontWeight="semibold">Medicine</Th>
                        <Th px={6} py={4} color="gray.600" fontWeight="semibold">Dosage</Th>
                        <Th px={6} py={4} color="gray.600" fontWeight="semibold">Qty</Th>
                        <Th px={6} py={4} color="gray.600" fontWeight="semibold">Assigned Item</Th>
                        <Th px={6} py={4} color="gray.600" fontWeight="semibold">Batch & Quantity</Th>
                        <Th px={6} py={4} color="gray.600" fontWeight="semibold">Unit Price</Th>
                        <Th px={6} py={4} color="gray.600" fontWeight="semibold">Status</Th>
                        <Th px={6} py={4} color="gray.600" fontWeight="semibold">Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {assignedMedicines.map((medicine, index) => (
                        <Tr 
                          key={index}
                          _hover={{ bg: "gray.50" }}
                          borderBottom="1px"
                          borderColor="gray.100"
                        >
                          <Td px={6} py={4}>
                            <Center>
                              <Text fontWeight="bold" fontSize="lg">{index + 1}</Text>
                            </Center>
                          </Td>
                          <Td px={6} py={4}>
                            <VStack align="start" spacing={1}>
                              <Text fontWeight="semibold" color="gray.800">{medicine.drug_name}</Text>
                              {medicine.instructions && (
                                <Text fontSize="sm" color="gray.600" fontStyle="italic">
                                  {medicine.instructions}
                                </Text>
                              )}
                            </VStack>
                          </Td>
                          <Td px={6} py={4}>
                            <VStack align="start" spacing={1}>
                              <Badge colorScheme="blue" fontSize="xs">{medicine.dosage}</Badge>
                              <Badge colorScheme="purple" fontSize="xs">{medicine.frequency}</Badge>
                              <Badge colorScheme="orange" fontSize="xs">{medicine.food_timing}</Badge>
                            </VStack>
                          </Td>
                          <Td px={6} py={4}>
                            <Center>
                              <Badge 
                                colorScheme="green" 
                                fontSize="lg" 
                                px={3} 
                                py={1}
                                borderRadius="md"
                              >
                                {medicine.quantity}
                              </Badge>
                            </Center>
                          </Td>
                          <Td px={6} py={4}>
                            {medicine.is_assigned ? (
                              <VStack align="start" spacing={2}>
                                <Text fontWeight="medium" color="gray.800">{medicine.item_name}</Text>
                                <HStack>
                                  <Badge colorScheme="blue" fontSize="xs" variant="subtle">
                                    {medicine.item_code}
                                  </Badge>
                                  <Badge colorScheme="gray" fontSize="xs" variant="outline">
                                    {medicine.uom_name}
                                  </Badge>
                                </HStack>
                              </VStack>
                            ) : (
                              <Text fontSize="sm" color="gray.400" fontStyle="italic">Not assigned</Text>
                            )}
                          </Td>
                          <Td px={6} py={4}>
                            {medicine.is_assigned ? (
                              <VStack align="start" spacing={2}>
                                <HStack>
                                  <Badge colorScheme="green" variant="solid">
                                    Batch #{medicine.batch_no}
                                  </Badge>
                                  <Badge colorScheme="blue" variant="outline">
                                    {medicine.quantity_assigned} assigned
                                  </Badge>
                                </HStack>
                                <Text fontSize="xs" color="gray.600">
                                  Available: {medicine.available_quantity} units
                                </Text>
                                {medicine.expiry_date && (
                                  <Text fontSize="xs" color="gray.600">
                                    Expiry: {formatDate(medicine.expiry_date)}
                                  </Text>
                                )}
                              </VStack>
                            ) : (
                              <Text fontSize="sm" color="gray.400" fontStyle="italic">-</Text>
                            )}
                          </Td>
                          <Td px={6} py={4}>
                            {medicine.is_assigned ? (
                              <Text fontWeight="bold" color="blue.600">
                                {formatCurrency(medicine.unit_price)}
                              </Text>
                            ) : (
                              <Text fontSize="sm" color="gray.400">-</Text>
                            )}
                          </Td>
                          <Td px={6} py={4}>
                            <Badge 
                              colorScheme={medicine.is_assigned ? "green" : "red"} 
                              variant={medicine.is_assigned ? "subtle" : "solid"}
                              fontSize="md"
                              px={3}
                              py={1}
                              borderRadius="full"
                            >
                              {medicine.is_assigned ? "✓ Assigned" : "Pending"}
                            </Badge>
                          </Td>
                          <Td px={6} py={4}>
                            {medicine.is_assigned ? (
                              <HStack spacing={2}>
                                <Button
                                  size="sm"
                                  colorScheme="blue"
                                  variant="outline"
                                  onClick={() => openAssignmentModal(index)}
                                  leftIcon={<FaPills />}
                                >
                                  Change
                                </Button>
                                <IconButton
                                  size="sm"
                                  colorScheme="red"
                                  variant="ghost"
                                  onClick={() => removeItemAssignment(index)}
                                  icon={<FaTimes />}
                                  aria-label="Remove assignment"
                                />
                              </HStack>
                            ) : (
                              <Button
                                size="sm"
                                colorScheme="blue"
                                leftIcon={<FaPlusCircle />}
                                onClick={() => openAssignmentModal(index)}
                                variant="solid"
                              >
                                Assign
                              </Button>
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </CardBody>
              <CardFooter borderTop="1px" borderColor="gray.200" bg="gray.50">
                <Flex justify="space-between" align="center" w="full">
                  <VStack align="start" spacing={1}>
                    <Text fontSize="sm" color="gray.600">
                      Assignment Progress
                    </Text>
                    <Progress 
                      value={(calculateTotalAssigned() / assignedMedicines.length) * 100} 
                      w="300px" 
                      size="sm" 
                      colorScheme="green"
                      borderRadius="full"
                      hasStripe
                    />
                  </VStack>
                  <HStack spacing={6}>
                    <Text fontSize="sm" color="gray.600" fontWeight="medium">
                      Total Quantity: <Badge colorScheme="blue" ml={2}>{calculateTotalQuantity()} units</Badge>
                    </Text>
                    <Text fontSize="sm" color="gray.600" fontWeight="medium">
                      Total Amount: <Badge colorScheme="green" ml={2}>{formatCurrency(calculateTotalAmount())}</Badge>
                    </Text>
                  </HStack>
                </Flex>
              </CardFooter>
            </Card>
          )}

          {/* Step 3: Finalize & Submit */}
          {selectedStore && (
            <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={6} mb={6}>
              {/* Verification Remarks */}
              <Card variant="elevated" shadow="sm">
                <CardHeader bg="blue.50" py={4} borderBottom="1px" borderColor="blue.100">
                  <Flex align="center">
                    <Center bg="blue.100" p={2} borderRadius="md" mr={3}>
                      <Text fontWeight="bold" color="blue.700">2</Text>
                    </Center>
                    <Heading size="md" color="blue.800">
                      <Icon as={FaStethoscope} mr={2} />
                      Verification & Remarks
                    </Heading>
                  </Flex>
                </CardHeader>
                <CardBody py={6}>
                  <Stack spacing={6}>
                    <FormControl>
                      <FormLabel fontWeight="medium" color="gray.700">
                        Additional Notes & Verification
                      </FormLabel>
                      <Textarea
                        name="verification_remarks"
                        value={fulfillmentForm.verification_remarks}
                        onChange={handleInputChange}
                        placeholder="Enter any verification notes, special instructions, or observations..."
                        size="md"
                        rows={5}
                        borderColor="gray.300"
                        _hover={{ borderColor: "blue.300" }}
                        focusBorderColor="blue.500"
                        resize="vertical"
                      />
                    </FormControl>

                    {/* Invoice Preview */}
                    <Card variant="outline" borderColor="teal.200" bg="teal.50">
                      <CardHeader py={3}>
                        <Heading size="sm" color="teal.700">
                          <Icon as={FaFileInvoice} mr={2} />
                          Invoice Preview
                        </Heading>
                      </CardHeader>
                      <CardBody py={3}>
                        <VStack align="start" spacing={2}>
                          <HStack>
                            <Text fontWeight="medium" fontSize="sm">Invoice Number:</Text>
                            <Badge colorScheme="teal" fontSize="sm">
                              {generateInvoiceNumber()}
                            </Badge>
                          </HStack>
                          <HStack>
                            <Text fontWeight="medium" fontSize="sm">Total Amount:</Text>
                            <Text fontWeight="bold" color="green.600">
                              {formatCurrency(calculateTotalAmount())}
                            </Text>
                          </HStack>
                          <HStack>
                            <Text fontWeight="medium" fontSize="sm">Status:</Text>
                            <Badge colorScheme="yellow">Pending Payment</Badge>
                          </HStack>
                        </VStack>
                      </CardBody>
                    </Card>
                  </Stack>
                </CardBody>
              </Card>

              {/* Summary Card */}
              <Card variant="elevated" shadow="sm">
                <CardHeader bg="gray.50" py={4} borderBottom="1px" borderColor="gray.200">
                  <Heading size="md" color="gray.800">
                    <Icon as={FaClipboardList} mr={2} />
                    Fulfillment Summary
                  </Heading>
                </CardHeader>
                <CardBody py={6}>
                  <VStack spacing={6} align="stretch">
                    <Box p={4} bg="teal.50" borderRadius="lg" border="1px" borderColor="teal.200">
                      <Text fontSize="sm" color="teal.700" fontWeight="medium" mb={2}>
                        <Icon as={FaStore} mr={2} />
                        Selected Store
                      </Text>
                      <Text fontWeight="bold" fontSize="lg" color="teal.800">
                        {selectedStore.store_name}
                      </Text>
                      <Text fontSize="sm" color="teal.600">{selectedStore.store_code}</Text>
                    </Box>

                    <Box p={4} bg="blue.50" borderRadius="lg" border="1px" borderColor="blue.200">
                      <Text fontSize="sm" color="blue.700" fontWeight="medium" mb={2}>
                        <Icon as={FaPrescription} mr={2} />
                        Medicines Summary
                      </Text>
                      <SimpleGrid columns={2} spacing={4}>
                        <Box>
                          <Text fontSize="xs" color="gray.600">Prescribed</Text>
                          <Text fontWeight="bold" fontSize="2xl" color="blue.800">
                            {assignedMedicines.length}
                          </Text>
                          <Text fontSize="xs" color="gray.600">medicines</Text>
                        </Box>
                        <Box>
                          <Text fontSize="xs" color="gray.600">Assigned</Text>
                          <Text fontWeight="bold" fontSize="2xl" color="green.800">
                            {calculateTotalAssigned()}
                          </Text>
                          <Text fontSize="xs" color="gray.600">completed</Text>
                        </Box>
                      </SimpleGrid>
                    </Box>

                    <Box p={4} bg="purple.50" borderRadius="lg" border="1px" borderColor="purple.200">
                      <Text fontSize="sm" color="purple.700" fontWeight="medium" mb={2}>
                        <Icon as={FaBoxes} mr={2} />
                        Quantity Summary
                      </Text>
                      <Box textAlign="center">
                        <Text fontWeight="bold" fontSize="3xl" color="purple.800">
                          {calculateTotalQuantity()}
                        </Text>
                        <Text fontSize="sm" color="purple.600">total units assigned</Text>
                      </Box>
                    </Box>

                    <Box p={4} bg="green.50" borderRadius="lg" border="1px" borderColor="green.200">
                      <Text fontSize="sm" color="green.700" fontWeight="medium" mb={2}>
                        <Icon as={FaFileInvoice} mr={2} />
                        Total Amount
                      </Text>
                      <Box textAlign="center">
                        <Text fontWeight="bold" fontSize="3xl" color="green.800">
                          {formatCurrency(calculateTotalAmount())}
                        </Text>
                        <Text fontSize="sm" color="green.600">total invoice amount</Text>
                      </Box>
                    </Box>

                    {!allMedicinesAssigned() && (
                      <Alert status="warning" borderRadius="lg" variant="left-accent">
                        <AlertIcon />
                        <Box>
                          <Text fontWeight="medium">
                            {assignedMedicines.length - calculateTotalAssigned()} medicine(s) pending
                          </Text>
                          <Text fontSize="sm">
                            Please assign all medicines before fulfillment
                          </Text>
                        </Box>
                      </Alert>
                    )}
                  </VStack>
                </CardBody>
              </Card>
            </Grid>
          )}

          {/* Action Buttons */}
          <Card variant="elevated" shadow="sm">
            <CardBody>
              <Flex justify="space-between" align="center">
                <Box>
                  {!selectedStore ? (
                    <Alert status="error" variant="subtle" borderRadius="md" maxW="400px">
                      <AlertIcon />
                      <Text>No pharmacy store assigned. Please contact administrator.</Text>
                    </Alert>
                  ) : (
                    <Text color="gray.600" fontSize="sm">
                      Ready to complete prescription fulfillment
                    </Text>
                  )}
                </Box>
                <HStack spacing={4}>
                  <Button 
                    onClick={() => navigate('/fulfillment')}
                    variant="outline"
                    colorScheme="gray"
                    size="lg"
                    leftIcon={<FaArrowLeft />}
                  >
                    Cancel
                  </Button>
                  <Button
                    colorScheme="blue"
                    size="lg"
                    leftIcon={submitting ? <Spinner size="sm" /> : <FaFileInvoice />}
                    onClick={handleSubmitFulfillment}
                    isLoading={submitting}
                    loadingText="Processing..."
                    isDisabled={!selectedStore || !allMedicinesAssigned()}
                    px={8}
                    shadow="md"
                    _hover={{ shadow: "lg", transform: "translateY(-2px)" }}
                    transition="all 0.2s"
                  >
                    Generate Invoice & Complete
                  </Button>
                </HStack>
              </Flex>
            </CardBody>
          </Card>
        </>
      )}

      {/* Assignment Modal (only for new fulfillment) */}
      {!existingFulfillment && (
        <Modal 
          isOpen={showAssignmentModal} 
          onClose={() => setShowAssignmentModal(false)}
          size="6xl"
          scrollBehavior="inside"
          isCentered
        >
          <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
          <ModalContent maxH="90vh" borderRadius="xl" overflow="hidden">
            <ModalHeader borderBottom="1px" borderColor="gray.200" py={4}>
              <Flex align="center" justify="space-between">
                <Box>
                  <Heading size="md">
                    Assign Medicine - Auto Batch Selection
                  </Heading>
                  <Text fontSize="sm" color="gray.600" mt={1}>
                    Prescribed: <Badge colorScheme="blue">{assignedMedicines[currentMedicineIndex]?.drug_name}</Badge>
                    | Required: <Badge colorScheme="green">{assignedMedicines[currentMedicineIndex]?.quantity || 0} units</Badge>
                  </Text>
                </Box>
                <HStack>
                  <Badge colorScheme="teal">{selectedStore?.store_name}</Badge>
                  {autoSelectedBatch && (
                    <Badge colorScheme="green">
                      Auto-selected Batch #{autoSelectedBatch.batch_no}
                    </Badge>
                  )}
                </HStack>
              </Flex>
            </ModalHeader>
            <ModalCloseButton size="lg" />
            
            <ModalBody py={6}>
              <Grid templateColumns={{ base: "1fr", lg: "7fr 5fr" }} gap={6}>
                {/* Store Items List */}
                <GridItem>
                  <Card variant="outline" borderWidth="1px" borderColor="gray.200" h="100%">
                    <CardHeader bg="blue.50" borderBottom="1px" borderColor="gray.200" py={3}>
                      <Heading size="sm" color="blue.700">
                        <Icon as={FaBoxes} mr={2} />
                        Available Items in {selectedStore?.store_name}
                      </Heading>
                    </CardHeader>
                    <CardBody p={0}>
                      {loadingItems ? (
                        <Center py={10}>
                          <Spinner color="blue.500" size="lg" mr={4} />
                          <Text>Loading store items...</Text>
                        </Center>
                      ) : storeItems.length === 0 ? (
                        <Center py={10} flexDirection="column">
                          <Icon as={FaBoxes} w={12} h={12} color="gray.300" mb={4} />
                          <Text color="gray.500" fontSize="lg" mb={2}>No items available</Text>
                          <Text color="gray.400" fontSize="sm">This store doesn't have any items in stock</Text>
                        </Center>
                      ) : (
                        <Box overflowY="auto" maxH="500px">
                          <Table variant="simple" size="md">
                            <Thead bg="gray.50" position="sticky" top={0} zIndex={1}>
                              <Tr>
                                <Th>Select</Th>
                                <Th>Item Details</Th>
                                <Th>Category</Th>
                                <Th>Stock</Th>
                                <Th>Batches</Th>
                                <Th>Price</Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {storeItems.map(item => (
                                <Tr 
                                  key={item.item_id}
                                  bg={selectedItem?.item_id === item.item_id ? "blue.50" : "transparent"}
                                  _hover={{ bg: "blue.50" }}
                                  cursor="pointer"
                                  onClick={() => handleItemSelect(item)}
                                >
                                  <Td>
                                    {selectedItem?.item_id === item.item_id ? (
                                      <Center>
                                        <Icon as={FaCheck} color="green.500" boxSize={4} />
                                      </Center>
                                    ) : null}
                                  </Td>
                                  <Td>
                                    <VStack align="start" spacing={1}>
                                      <Text fontWeight="semibold">{item.item_name}</Text>
                                      <HStack>
                                        <Badge colorScheme="blue" fontSize="xs">
                                          {item.item_code}
                                        </Badge>
                                        <Badge colorScheme="gray" fontSize="xs" variant="outline">
                                          {item.uom_name}
                                        </Badge>
                                      </HStack>
                                    </VStack>
                                  </Td>
                                  <Td>
                                    <Text fontSize="sm" color="gray.600">
                                      {item.category_name}
                                    </Text>
                                  </Td>
                                  <Td>
                                    <Center>
                                      <Badge 
                                        colorScheme={parseFloat(item.total_current_qty) > 0 ? "green" : "red"}
                                        variant={parseFloat(item.total_current_qty) > 0 ? "subtle" : "solid"}
                                        fontSize="md"
                                        px={3}
                                        py={1}
                                      >
                                        {parseFloat(item.total_current_qty)}
                                      </Badge>
                                    </Center>
                                  </Td>
                                  <Td>
                                    <Center>
                                      {item.batches && item.batches.length > 0 ? (
                                        <Badge colorScheme="purple" variant="subtle">
                                          {item.batches.length} batches
                                        </Badge>
                                      ) : (
                                        <Badge colorScheme="gray" variant="outline">
                                          No batches
                                        </Badge>
                                      )}
                                    </Center>
                                  </Td>
                                  <Td>
                                    {item.pricing ? (
                                      <VStack align="start" spacing={0}>
                                        <Text fontWeight="bold" color="green.600" fontSize="sm">
                                          {formatCurrency(item.pricing.price)}
                                        </Text>
                                        <Text fontSize="xs" color="gray.500">
                                          Unit: {formatCurrency(item.pricing.unit_price)}
                                        </Text>
                                        <Text fontSize="xs" color="gray.400">
                                          Pack: {item.pricing.pack_size}
                                        </Text>
                                      </VStack>
                                    ) : (
                                      <Text fontSize="sm" color="gray.400">N/A</Text>
                                    )}
                                  </Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                      )}
                    </CardBody>
                  </Card>
                </GridItem>

                {/* Selection Panel */}
                <GridItem>
                  <Stack spacing={6}>
                    {/* Selected Item Info */}
                    {selectedItem && (
                      <Card variant="outline" borderWidth="2px" borderColor="blue.200" shadow="sm">
                        <CardHeader bg="blue.50" py={3}>
                          <Heading size="sm" color="blue.700">Selected Item</Heading>
                        </CardHeader>
                        <CardBody>
                          <VStack align="start" spacing={4}>
                            <Box w="full">
                              <Text fontWeight="bold" fontSize="lg" color="gray.800">
                                {selectedItem.item_name}
                              </Text>
                              <HStack mt={2} spacing={2} wrap="wrap">
                                <Badge colorScheme="blue">{selectedItem.item_code}</Badge>
                                <Badge colorScheme="gray" variant="outline">
                                  {selectedItem.uom_name}
                                </Badge>
                                <Badge colorScheme="teal" variant="subtle">
                                  {selectedItem.category_name}
                                </Badge>
                              </HStack>
                            </Box>
                            
                            <Box w="full" p={3} bg="green.50" borderRadius="md">
                              <Flex justify="space-between" align="center">
                                <Text fontWeight="medium" color="green.700">Total Stock</Text>
                                <Badge colorScheme="green" fontSize="lg" px={3} py={1}>
                                  {parseFloat(selectedItem.total_current_qty)} units
                                </Badge>
                              </Flex>
                            </Box>

                            {selectedItem.pricing && (
                              <Box w="full" p={3} bg="blue.50" borderRadius="md">
                                <Text fontWeight="medium" color="blue.700" mb={2}>Pricing</Text>
                                <SimpleGrid columns={2} spacing={2}>
                                  <Box>
                                    <Text fontSize="xs" color="gray.600">Pack Size</Text>
                                    <Text fontWeight="semibold">{selectedItem.pricing.pack_size}</Text>
                                  </Box>
                                  <Box>
                                    <Text fontSize="xs" color="gray.600">Price</Text>
                                    <Text fontWeight="bold" color="green.600">
                                      {formatCurrency(selectedItem.pricing.price)}
                                    </Text>
                                  </Box>
                                  <Box>
                                    <Text fontSize="xs" color="gray.600">Unit Price</Text>
                                    <Text fontWeight="semibold">{formatCurrency(selectedItem.pricing.unit_price)}</Text>
                                  </Box>
                                  <Box>
                                    <Text fontSize="xs" color="gray.600">Unit Applicable</Text>
                                    <Badge colorScheme={selectedItem.pricing.is_unit_applicable ? "green" : "gray"}>
                                      {selectedItem.pricing.is_unit_applicable ? "Yes" : "No"}
                                    </Badge>
                                  </Box>
                                </SimpleGrid>
                              </Box>
                            )}
                          </VStack>
                        </CardBody>
                      </Card>
                    )}

                    {/* Auto-selected Batch Details */}
                    {autoSelectedBatch && (
                      <Card variant="outline" borderWidth="2px" borderColor="green.200" shadow="sm">
                        <CardHeader bg="green.50" py={3}>
                          <Heading size="sm" color="green.700">
                            <Icon as={FaCheckCircle} mr={2} />
                            Auto-selected Batch (Nearest Expiry)
                          </Heading>
                        </CardHeader>
                        <CardBody>
                          <VStack spacing={4} align="stretch">
                            <Flex justify="space-between" align="center">
                              <Box>
                                <Text fontWeight="medium">Batch Number</Text>
                                <Badge colorScheme="green" fontSize="lg" mt={1}>
                                  #{autoSelectedBatch.batch_no}
                                </Badge>
                              </Box>
                              <Box>
                                <Text fontWeight="medium">Available Quantity</Text>
                                <Badge 
                                  colorScheme={autoSelectedBatch.current_qty > 0 ? "green" : "red"}
                                  fontSize="lg"
                                  mt={1}
                                >
                                  {autoSelectedBatch.current_qty} units
                                </Badge>
                              </Box>
                            </Flex>
                            
                            <Box p={3} bg="blue.50" borderRadius="md">
                              <Flex justify="space-between" align="center">
                                <Box>
                                  <Text fontSize="sm" color="blue.700">Expiry Date</Text>
                                  <Text fontWeight="semibold">
                                    {formatDate(autoSelectedBatch.expiry_date)}
                                  </Text>
                                </Box>
                                <Box>
                                  <Text fontSize="sm" color="blue.700">Days to Expiry</Text>
                                  <Badge 
                                    colorScheme={
                                      autoSelectedBatch.days_to_expiry < 0 ? "red" :
                                      autoSelectedBatch.days_to_expiry < 30 ? "yellow" : "green"
                                    }
                                  >
                                    {autoSelectedBatch.days_to_expiry} days
                                  </Badge>
                                </Box>
                              </Flex>
                            </Box>
                            
                            <Box p={3} bg="orange.50" borderRadius="md">
                              <Text fontSize="sm" color="orange.700" fontWeight="medium" mb={1}>
                                Batch Selection Reason
                              </Text>
                              <Text fontSize="sm" color="orange.600">
                                Selected because it has the nearest expiry date among available batches
                              </Text>
                            </Box>
                          </VStack>
                        </CardBody>
                      </Card>
                    )}

                    {/* Quantity Selection */}
                    {autoSelectedBatch && (
                      <Card variant="outline" borderWidth="1px" borderColor="gray.200" shadow="sm">
                        <CardHeader bg="orange.50" py={3}>
                          <Heading size="sm" color="orange.700">
                            <Icon as={FaCapsules} mr={2} />
                            Select Quantity
                          </Heading>
                        </CardHeader>
                        <CardBody>
                          <VStack spacing={6}>
                            <Box w="full">
                              <VStack spacing={4} align="stretch">
                                <Box p={3} bg="gray.50" borderRadius="md">
                                  <Flex justify="space-between" align="center">
                                    <Text fontWeight="medium">Batch Available</Text>
                                    <Badge colorScheme="green" fontSize="md">
                                      {autoSelectedBatch.current_qty} units
                                    </Badge>
                                  </Flex>
                                </Box>
                                
                                <Box p={3} bg="blue.50" borderRadius="md">
                                  <Flex justify="space-between" align="center">
                                    <Text fontWeight="medium">Prescribed Quantity</Text>
                                    <Badge colorScheme="blue" fontSize="md">
                                      {assignedMedicines[currentMedicineIndex]?.quantity} units
                                    </Badge>
                                  </Flex>
                                </Box>

                                <FormControl>
                                  <FormLabel fontWeight="medium" color="gray.700">
                                    Quantity to Assign
                                  </FormLabel>
                                  <NumberInput
                                    min={1}
                                    max={Math.min(
                                      autoSelectedBatch.current_qty,
                                      assignedMedicines[currentMedicineIndex]?.quantity || 999
                                    )}
                                    value={quantity}
                                    onChange={handleQuantityChange}
                                    size="lg"
                                    w="full"
                                  >
                                    <NumberInputField 
                                      borderColor="gray.300"
                                      _hover={{ borderColor: "blue.300" }}
                                      focusBorderColor="blue.500"
                                    />
                                    <NumberInputStepper>
                                      <NumberIncrementStepper />
                                      <NumberDecrementStepper />
                                    </NumberInputStepper>
                                  </NumberInput>
                                </FormControl>

                                <Box p={3} bg="green.50" borderRadius="md">
                                  <Flex justify="space-between" align="center">
                                    <Text fontWeight="medium">Calculated Amount</Text>
                                    <Badge colorScheme="green" fontSize="lg">
                                      {formatCurrency(calculatePrice(
                                        selectedItem, 
                                        quantity, 
                                        selectedItem?.pricing?.is_unit_applicable || false,
                                        parseInt(selectedItem?.pricing?.pack_size) || 0,
                                        selectedItem?.pricing?.unit_price || 0,
                                        selectedItem?.pricing?.price || 0
                                      ))}
                                    </Badge>
                                  </Flex>
                                  <Text fontSize="xs" color="gray.500" mt={1}>
                                    {selectedItem?.pricing?.is_unit_applicable ? 'Unit price applicable' : 'Unit price not applicable'}
                                    {selectedItem?.pricing?.pack_size && ` | Pack size: ${selectedItem.pricing.pack_size}`}
                                    {quantity === parseInt(selectedItem?.pricing?.pack_size) && ' | Full pack'}
                                  </Text>
                                </Box>
                              </VStack>
                            </Box>
                          </VStack>
                        </CardBody>
                      </Card>
                    )}

                    {/* Action Buttons */}
                    <Card variant="outline" borderWidth="1px" borderColor="gray.200">
                      <CardBody>
                        <VStack spacing={3}>
                          <Button
                            colorScheme="blue"
                            w="full"
                            size="lg"
                            onClick={assignItemToMedicine}
                            isDisabled={!selectedItem || !autoSelectedBatch}
                            leftIcon={<FaCheckCircle />}
                            height="60px"
                            fontSize="md"
                          >
                            Assign Batch #{autoSelectedBatch?.batch_no}
                          </Button>
                          <Button
                            variant="outline"
                            w="full"
                            onClick={() => setShowAssignmentModal(false)}
                            height="50px"
                          >
                            Cancel
                          </Button>
                        </VStack>
                      </CardBody>
                    </Card>
                  </Stack>
                </GridItem>
              </Grid>
            </ModalBody>
          </ModalContent>
        </Modal>
      )}
    </ChakraContainer>
  );
};

export default PrescriptionFulfillmentPage;