import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  VStack,
  HStack,
  Text,
  Heading,
  Card,
  CardBody,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Select,
  Button,
  Container,
  useToast,
  Spinner,
  useColorModeValue,
  Alert,
  AlertIcon,
  SimpleGrid,
  IconButton
} from '@chakra-ui/react';
import { ChevronLeftIcon } from '@chakra-ui/icons';
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import .meta.env.VITE_API_URL;
const EditInvestigationPage = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, employeeId } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [order, setOrder] = useState(null);
  const [formData, setFormData] = useState({
    test_name: '',
    test_type: '',
    priority: '',
    notes: ''
  });

  // Test type options
  const testTypeOptions = [
    { value: 'lab', label: 'Laboratory Test' },
    { value: 'mri', label: 'MRI Scan' },
    { value: 'x-ray', label: 'X-Ray' },
    { value: 'ultrasound', label: 'Ultrasound' },
    { value: 'ctscan', label: 'CT Scan' },
    { value: 'ecg', label: 'ECG' },
    { value: 'other', label: 'Other' }
  ];

  // Priority options
  const priorityOptions = [
    { value: 'routine', label: 'Routine' },
    { value: 'urgent', label: 'Urgent' },
    { value: 'stat', label: 'STAT' }
  ];

  useEffect(() => {
    console.log('Order ID from params:', orderId);
    if (orderId && orderId !== 'undefined') {
      fetchOrderDetails();
    } else {
      toast({
        title: 'Error',
        description: 'Order ID is missing or invalid',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setLoading(false);
    }
  }, [orderId]);

  const fetchOrderDetails = async () => {
    try {
      console.log('Fetching order details for ID:', orderId);
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/investigations/${orderId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Server response:', errorText);
        throw new Error(`Failed to fetch order details: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Order data received:', data);
      
      if (data.success) {
        setOrder(data.data);
        setFormData({
          test_name: data.data.test_name || '',
          test_type: data.data.test_type || '',
          priority: data.data.priority || 'routine',
          notes: data.data.notes?.instructions || ''
        });
      } else {
        throw new Error(data.message || 'Failed to load order');
      }
    } catch (error) {
      console.error('Error fetching order:', error);
      toast({
        title: 'Error',
        description: 'Failed to load order details',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.test_name.trim()) {
      toast({
        title: 'Warning',
        description: 'Please enter a test name',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      
      const updateData = {
        test_name: formData.test_name,
        test_type: formData.test_type,
        priority: formData.priority,
        notes: formData.notes.trim() ? { instructions: formData.notes } : null
      };

      console.log('Updating order with data:', updateData);

      const response = await fetch(`${BaseUrl}/investigations/${orderId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updateData)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Update error response:', errorText);
        throw new Error(`Failed to update order: ${response.status}`);
      }
      
      const data = await response.json();
      if (data.success) {
        toast({
          title: 'Success',
          description: 'Test order updated successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        navigate(-1); // Go back to previous page
      } else {
        throw new Error(data.message || 'Failed to update order');
      }
    } catch (error) {
      console.error('Error updating order:', error);
      toast({
        title: 'Error',
        description: 'Failed to update test order',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text fontSize="lg" color="gray.600">Loading order details...</Text>
        </VStack>
      </Box>
    );
  }

  if (!order) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Text fontSize="xl" color="gray.600">Order not found</Text>
          <Button onClick={() => navigate(-1)} colorScheme="blue">
            Go Back
          </Button>
        </VStack>
      </Box>
    );
  }

  const cardBg = useColorModeValue('white', 'gray.800');

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box bg="white" borderBottom="1px" borderColor="gray.200" py={6} shadow="sm">
        <Container maxW="container.md">
          <HStack spacing={4}>
            <IconButton
              icon={<ChevronLeftIcon />}
              onClick={() => navigate(-1)}
              variant="ghost"
              aria-label="Go back"
              size="lg"
            />
            <VStack align="start" spacing={1}>
              <Heading size="lg" color="gray.800">
                Edit Investigation Order
              </Heading>
              <Text color="gray.600">
                Order #{order.order_id} • {order.patient_name}
              </Text>
            </VStack>
          </HStack>
        </Container>
      </Box>

      <Container maxW="container.md" py={8}>
        <VStack spacing={6} align="stretch">
          {/* Patient Info */}
          <Card bg={cardBg} shadow="md">
            <CardBody>
              <VStack align="start" spacing={3}>
                <Heading size="md" color="gray.800">Patient Information</Heading>
                <SimpleGrid columns={2} spacing={4} width="100%">
                  <Box>
                    <Text fontWeight="semibold" color="gray.600">Patient Name</Text>
                    <Text>{order.patient_name}</Text>
                  </Box>
                  <Box>
                    <Text fontWeight="semibold" color="gray.600">Case ID</Text>
                    <Text>#{order.casesheet_id}</Text>
                  </Box>
                  <Box>
                    <Text fontWeight="semibold" color="gray.600">Current Status</Text>
                    <Text fontWeight="bold" color={
                      order.status === 'completed' ? 'green.500' :
                      order.status === 'in-progress' ? 'orange.500' : 'blue.500'
                    }>
                      {order.status.toUpperCase()}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontWeight="semibold" color="gray.600">Ordered Date</Text>
                    <Text>{new Date(order.created_at).toLocaleDateString()}</Text>
                  </Box>
                </SimpleGrid>
              </VStack>
            </CardBody>
          </Card>

          {/* Edit Form */}
          <Card bg={cardBg} shadow="md">
            <CardBody>
              <VStack spacing={6} align="stretch">
                <Heading size="md" color="gray.800">Edit Order Details</Heading>
                
                <FormControl>
                  <FormLabel fontWeight="semibold">Test Name</FormLabel>
                  <Input
                    value={formData.test_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, test_name: e.target.value }))}
                    placeholder="Enter test name"
                    size="lg"
                  />
                </FormControl>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                  <FormControl>
                    <FormLabel fontWeight="semibold">Test Type</FormLabel>
                    <Select
                      value={formData.test_type}
                      onChange={(e) => setFormData(prev => ({ ...prev, test_type: e.target.value }))}
                      size="lg"
                    >
                      {testTypeOptions.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontWeight="semibold">Priority</FormLabel>
                    <Select
                      value={formData.priority}
                      onChange={(e) => setFormData(prev => ({ ...prev, priority: e.target.value }))}
                      size="lg"
                    >
                      {priorityOptions.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                </SimpleGrid>

                <FormControl>
                  <FormLabel fontWeight="semibold">Clinical Notes</FormLabel>
                  <Textarea
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Any special instructions or clinical notes..."
                    rows={4}
                    size="lg"
                  />
                </FormControl>

                {order.status === 'completed' && (
                  <Alert status="warning" borderRadius="md">
                    <AlertIcon />
                    This order has been completed. Editing may be restricted.
                  </Alert>
                )}

                <HStack spacing={4} justify="flex-end" pt={4}>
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
                    loadingText="Saving..."
                    size="lg"
                  >
                    Save Changes
                  </Button>
                </HStack>
              </VStack>
            </CardBody>
          </Card>
        </VStack>
      </Container>
    </Box>
  );
};

export default EditInvestigationPage;