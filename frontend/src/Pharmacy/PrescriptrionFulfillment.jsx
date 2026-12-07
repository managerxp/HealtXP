import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Heading,
  Text,
  SimpleGrid,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Spinner,
  useToast,
  Flex,
  Divider,
  Icon,
  Tag,
  HStack,
  VStack,
  Tooltip,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow
} from '@chakra-ui/react';
import {
  FaPills,
  FaBoxes,
  FaHandHoldingMedical,
  FaPrescription,
  FaUserInjured,
  FaCalendarAlt,
  FaStethoscope
} from 'react-icons/fa';
import {useAuth} from '../context/AuthContext';

const BaseUrl = import .meta.env.VITE_API_URL;

const PrescriptionList = () => {
  const [prescriptions, setPrescriptions] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id; 
  

  // Fetch non-issued prescriptions
  const fetchNonIssuedPrescriptions = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${BaseUrl}/prescriptions/non-issued?hospital_id=${hospitalId}`);
      setPrescriptions(response.data.data || []);
    } catch (error) {
      console.error('Error fetching prescriptions:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch prescriptions',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch stock items
  const fetchStockItems = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/stock/available`);
      setStockItems(response.data.stockItems || []);
    } catch (error) {
      console.error('Error fetching stock items:', error);
    }
  };

  useEffect(() => {
    fetchNonIssuedPrescriptions();
    fetchStockItems();
  }, []);

  // Handle prescription selection
  const handleSelectPrescription = (prescription) => {
    navigate('/prescription-fulfillment', { state: { prescription } });
  };

  // Format date
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <Container maxW="container.xl" py={8}>
      {/* Header */}
      <Box mb={8}>
        <Flex align="center" mb={2}>
          <Icon as={FaPills} w={8} h={8} color="blue.500" mr={3} />
          <Box>
            <Heading size="lg" color="gray.800">
              Prescription Fulfillment
            </Heading>
            <Text color="gray.600" fontSize="md">
              Select a prescription to fulfill medications
            </Text>
          </Box>
        </Flex>
        <Divider />
      </Box>

      {/* Stats Cards */}
      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6} mb={8}>
        <Card variant="outlined" borderWidth="1px" borderColor="gray.200" shadow="sm">
          <CardBody>
            <Stat>
              <StatLabel color="gray.600">Pending Prescriptions</StatLabel>
              <StatNumber color="blue.600">{prescriptions.length}</StatNumber>
              <StatHelpText>
                <StatArrow type="decrease" color="red.500" />
                23% from last week
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>
        
        <Card variant="outlined" borderWidth="1px" borderColor="gray.200" shadow="sm">
          <CardBody>
            <Stat>
              <StatLabel color="gray.600">Available Stock Items</StatLabel>
              <StatNumber color="green.600">{stockItems.length}</StatNumber>
              <StatHelpText>
                <StatArrow type="increase" color="green.500" />
                12% from last month
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>
        
        <Card variant="outlined" borderWidth="1px" borderColor="gray.200" shadow="sm">
          <CardBody>
            <Stat>
              <StatLabel color="gray.600">Ready to Process</StatLabel>
              <StatNumber color="purple.600">{prescriptions.length}</StatNumber>
              <StatHelpText>
                All pending prescriptions
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Main Content */}
      <Card variant="outlined" borderWidth="1px" borderColor="gray.200" shadow="md">
        <CardHeader bg="gray.50" borderBottom="1px" borderColor="gray.200">
          <Flex justify="space-between" align="center">
            <Box>
              <Heading size="md" color="gray.800">
                <Icon as={FaPrescription} mr={2} />
                Non-Issued Prescriptions
              </Heading>
              <Text color="gray.600" fontSize="sm">
                Click on a prescription to assign medications from stock
              </Text>
            </Box>
            <Button
              leftIcon={<Icon as={FaBoxes} />}
              colorScheme="blue"
              variant="outline"
              size="sm"
              onClick={() => {
                fetchNonIssuedPrescriptions();
                fetchStockItems();
              }}
            >
              Refresh Data
            </Button>
          </Flex>
        </CardHeader>
        
        <CardBody>
          {loading ? (
            <Flex justify="center" align="center" py={20}>
              <Spinner size="xl" color="blue.500" />
              <Text ml={4}>Loading prescriptions...</Text>
            </Flex>
          ) : prescriptions.length === 0 ? (
            <Box textAlign="center" py={10}>
              <Icon as={FaHandHoldingMedical} w={12} h={12} color="green.400" mb={4} />
              <Heading size="md" color="gray.600" mb={2}>
                All prescriptions fulfilled!
              </Heading>
              <Text color="gray.500">No pending prescriptions to process.</Text>
            </Box>
          ) : (
            <Box overflowX="auto">
              <Table variant="simple" size="md">
                <Thead bg="gray.50">
                  <Tr>
                    <Th color="gray.600">Prescription ID</Th>
                    <Th color="gray.600">Patient Details</Th>
                    <Th color="gray.600">Diagnosis</Th>
                    <Th color="gray.600">Prescribed By</Th>
                    <Th color="gray.600">Date</Th>
                    <Th color="gray.600">Medicines</Th>
                    <Th color="gray.600">Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {prescriptions.map((prescription) => (
                    <Tr 
                      key={prescription.prescription_id}
                      _hover={{ bg: 'gray.50', cursor: 'pointer' }}
                      transition="background 0.2s"
                    >
                      <Td fontWeight="semibold">
                        <Tag colorScheme="blue" size="md">
                          #{prescription.prescription_id}
                        </Tag>
                      </Td>
                      <Td>
                        <Box>
                          <Text fontWeight="medium">
                            {prescription.patient_first_name} {prescription.patient_last_name}
                          </Text>
                          <Text fontSize="sm" color="gray.600">
                            Age: {prescription.patient_age} • ID: {prescription.patient_id}
                          </Text>
                        </Box>
                      </Td>
                      <Td>
                        <Tooltip label={prescription.diagnosis}>
                          <Badge 
                            colorScheme="purple" 
                            maxW="150px" 
                            isTruncated
                            variant="subtle"
                          >
                            {prescription.diagnosis || 'Not specified'}
                          </Badge>
                        </Tooltip>
                      </Td>
                      <Td>
                        <Text fontSize="sm">
                          Dr. {prescription.prescribed_by_first_name} {prescription.prescribed_by_last_name}
                        </Text>
                        <Text fontSize="xs" color="gray.500">
                          {prescription.prescribed_by_designation}
                        </Text>
                      </Td>
                      <Td>
                        <VStack align="start" spacing={0}>
                          <Text fontSize="sm">{formatDate(prescription.prescription_date)}</Text>
                          <Text fontSize="xs" color="gray.500">
                            {new Date(prescription.prescription_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <VStack align="start" spacing={1}>
                          <HStack>
                            <Badge colorScheme="green" variant="solid">
                              {prescription.medicine?.length || 0}
                            </Badge>
                            <Text fontSize="sm">items</Text>
                          </HStack>
                          {prescription.medicine && prescription.medicine.length > 0 && (
                            <Box>
                              <Text fontSize="xs" color="gray.600" noOfLines={1}>
                                {prescription.medicine.map(m => m.drug_name).join(', ')}
                              </Text>
                            </Box>
                          )}
                        </VStack>
                      </Td>
                      <Td>
                        <Button
                          colorScheme="blue"
                          size="sm"
                          leftIcon={<Icon as={FaHandHoldingMedical} />}
                          onClick={() => handleSelectPrescription(prescription)}
                        >
                          Fulfill Prescription
                        </Button>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>
          )}
        </CardBody>
        
        <CardFooter borderTop="1px" borderColor="gray.200" bg="gray.50">
          <Text fontSize="sm" color="gray.600">
            Showing {prescriptions.length} of {prescriptions.length} pending prescriptions
          </Text>
        </CardFooter>
      </Card>
    </Container>
  );
};

export default PrescriptionList;