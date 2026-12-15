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

const BaseUrl = import .meta.env.VITE_API_URL;

const MarList = () => {
  const [marRecords, setMarRecords] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  // Fetch non-fulfilled MAR records
  const fetchNonFulfilledMARs = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${BaseUrl}/mar?is_fullfilled=false`);
      setMarRecords(response.data.data || []);
    } catch (error) {
      console.error('Error fetching MAR records:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch MAR records',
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
    fetchNonFulfilledMARs();
    fetchStockItems();
  }, []);

  // Handle MAR record selection
  const handleSelectMAR = (marRecord) => {
    navigate('/mar-fulfillment-page', { state: { marRecord } });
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
              MAR Fulfillment
            </Heading>
            <Text color="gray.600" fontSize="md">
              Select a MAR record to fulfill medications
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
              <StatLabel color="gray.600">Pending MAR Records</StatLabel>
              <StatNumber color="blue.600">{marRecords.length}</StatNumber>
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
              <StatNumber color="purple.600">{marRecords.length}</StatNumber>
              <StatHelpText>
                All pending MAR records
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
                Non-Fulfilled MAR Records
              </Heading>
              <Text color="gray.600" fontSize="sm">
                Click on a MAR record to assign medications from stock
              </Text>
            </Box>
            <Button
              leftIcon={<Icon as={FaBoxes} />}
              colorScheme="blue"
              variant="outline"
              size="sm"
              onClick={() => {
                fetchNonFulfilledMARs();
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
              <Text ml={4}>Loading MAR records...</Text>
            </Flex>
          ) : marRecords.length === 0 ? (
            <Box textAlign="center" py={10}>
              <Icon as={FaHandHoldingMedical} w={12} h={12} color="green.400" mb={4} />
              <Heading size="md" color="gray.600" mb={2}>
                All MAR records fulfilled!
              </Heading>
              <Text color="gray.500">No pending MAR records to process.</Text>
            </Box>
          ) : (
            <Box overflowX="auto">
              <Table variant="simple" size="md">
                <Thead bg="gray.50">
                  <Tr>
                    <Th color="gray.600">MAR ID</Th>
                    <Th color="gray.600">Patient Details</Th>
                    <Th color="gray.600">Casesheet ID</Th>
                    <Th color="gray.600">Administered By</Th>
                    <Th color="gray.600">Administration Date</Th>
                    <Th color="gray.600">Medications</Th>
                    <Th color="gray.600">Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {marRecords.map((record) => (
                    <Tr 
                      key={record.mar_id}
                      _hover={{ bg: 'gray.50', cursor: 'pointer' }}
                      transition="background 0.2s"
                    >
                      <Td fontWeight="semibold">
                        <Tag colorScheme="blue" size="md">
                          #{record.mar_id}
                        </Tag>
                      </Td>
                      <Td>
                        <Box>
                          <Text fontWeight="medium">
                            {record.patient_name}
                          </Text>
                          <Text fontSize="sm" color="gray.600">
                            Patient ID: {record.patient_id}
                          </Text>
                        </Box>
                      </Td>
                      <Td>
                        <Badge colorScheme="purple" variant="subtle">
                          #{record.casesheet_id || 'N/A'}
                        </Badge>
                      </Td>
                      <Td>
                        <Text fontSize="sm">
                          {record.administered_by_name}
                        </Text>
                        <Text fontSize="sm" color="gray.500">
                          {record.administered_by_designation}
                        </Text>
                      </Td>
                      <Td>
                        <VStack align="start" spacing={0}>
                          <Text fontSize="sm">{formatDate(record.start_date)}</Text>
                          <Text fontSize="sm" color="gray.500">
                            {new Date(record.start_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        <VStack align="start" spacing={1}>
                          <HStack>
                            <Badge colorScheme="green" variant="solid">
                              {record.medication_details?.length || 0}
                            </Badge>
                            <Text fontSize="sm">items</Text>
                          </HStack>
                          {record.medication_details && record.medication_details.length > 0 && (
                            <Box>
                              <Text fontSize="sm" color="gray.600" noOfLines={1}>
                                {record.medication_details.map(m => m.name).join(', ')}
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
                          onClick={() => handleSelectMAR(record)}
                        >
                          Fulfill MAR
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
            Showing {marRecords.length} of {marRecords.length} pending MAR records
          </Text>
        </CardFooter>
      </Card>
    </Container>
  );
};

export default MarList;