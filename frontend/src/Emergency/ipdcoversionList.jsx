import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  VStack,
  HStack,
  Grid,
  Heading,
  Text,
  Button,
  useToast,
  Card,
  CardBody,
  Badge,
  IconButton,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Spinner,
  Flex,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Stack,
  Tooltip,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Icon,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  FormControl,
  FormLabel
} from '@chakra-ui/react';
import { AddIcon, ViewIcon, SearchIcon, ChevronLeftIcon, ChevronRightIcon, ChevronDownIcon } from '@chakra-ui/icons';
import { useNavigate } from 'react-router-dom';
import { FaBed, FaUserInjured, FaHospital, FaFilter } from "react-icons/fa";
import {useAuth} from "../context/AuthContext";

const EmergencyTriageList = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const [isLoading, setIsLoading] = useState(false);
  const [triageRecords, setTriageRecords] = useState([]);
  const [admittedDecisions, setAdmittedDecisions] = useState([]);
  const [bedLoading, setBedLoading] = useState(false);
  
  // Pagination states for both tabs
  const [triageCurrentPage, setTriageCurrentPage] = useState(1);
  const [decisionsCurrentPage, setDecisionsCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  
  // Search and filter states for both tabs
  const [triageSearchTerm, setTriageSearchTerm] = useState('');
  const [decisionsSearchTerm, setDecisionsSearchTerm] = useState('');
  const [triageSeverityFilter, setTriageSeverityFilter] = useState('all');
  const [decisionsConditionFilter, setDecisionsConditionFilter] = useState('all');

  const BaseUrl = import.meta.env.VITE_API_URL ;

  // Fetch triage records
  const fetchTriageRecords = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`${BaseUrl}/casesheets/emergency`);
      const data = await response.json();
      if (data.success) {
        setTriageRecords(data.data);
      }
    } catch (error) {
      toast({
        title: 'Error fetching records',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch admitted clinical decisions
  const fetchAdmittedDecisions = async () => {
    try {
      const response = await fetch(`${BaseUrl}/emergency-clinical-decisions/admitted?hospital_id=${hospitalId}`);
      const data = await response.json();
      if (data.message === "Admitted clinical decisions retrieved successfully") {
        setAdmittedDecisions(data.data);
      }
    } catch (error) {
      toast({
        title: 'Error fetching admitted decisions',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  useEffect(() => {
    fetchTriageRecords();
    fetchAdmittedDecisions();
  }, []);

  // Filter triage records based on search and filter criteria
  const filteredTriageRecords = triageRecords.filter(record => {
    // Search filter
    const searchLower = triageSearchTerm.toLowerCase();
    const matchesSearch = 
      !triageSearchTerm ||
      (record.first_name && record.first_name.toLowerCase().includes(searchLower)) ||
      (record.last_name && record.last_name.toLowerCase().includes(searchLower)) ||
      (record.reason_for_visit && record.reason_for_visit.toLowerCase().includes(searchLower)) ||
      (record.chief_complaint && record.chief_complaint.toLowerCase().includes(searchLower));
    
    // Severity filter
    const matchesSeverity = 
      triageSeverityFilter === 'all' ||
      (record.triage_level && record.triage_level.toLowerCase() === triageSeverityFilter.toLowerCase());
    
    return matchesSearch && matchesSeverity;
  });

  // Filter admitted decisions based on search and filter criteria
  const filteredAdmittedDecisions = admittedDecisions.filter(decision => {
    // Search filter
    const searchLower = decisionsSearchTerm.toLowerCase();
    const matchesSearch = 
      !decisionsSearchTerm ||
      (decision.temp_patent_name && decision.temp_patent_name.toLowerCase().includes(searchLower)) ||
      (decision.presenting_complaint && decision.presenting_complaint.toLowerCase().includes(searchLower)) ||
      (decision.clinical_findings && decision.clinical_findings.toLowerCase().includes(searchLower));
    
    // Condition filter
    const matchesCondition = 
      decisionsConditionFilter === 'all' ||
      (decision.investigations?.patient_condition?.condition_status && 
       decision.investigations.patient_condition.condition_status.toLowerCase() === decisionsConditionFilter.toLowerCase());
    
    return matchesSearch && matchesCondition;
  });

  // Calculate pagination for triage records
  const triageTotalPages = Math.ceil(filteredTriageRecords.length / itemsPerPage);
  const triageStartIndex = (triageCurrentPage - 1) * itemsPerPage;
  const triageEndIndex = triageStartIndex + itemsPerPage;
  const paginatedTriageRecords = filteredTriageRecords.slice(triageStartIndex, triageEndIndex);

  // Calculate pagination for admitted decisions
  const decisionsTotalPages = Math.ceil(filteredAdmittedDecisions.length / itemsPerPage);
  const decisionsStartIndex = (decisionsCurrentPage - 1) * itemsPerPage;
  const decisionsEndIndex = decisionsStartIndex + itemsPerPage;
  const paginatedAdmittedDecisions = filteredAdmittedDecisions.slice(decisionsStartIndex, decisionsEndIndex);

  // Get unique severity levels for filter dropdown
  const severityLevels = ['all', ...new Set(triageRecords
    .map(record => record.triage_level)
    .filter(level => level)
    .map(level => level.charAt(0).toUpperCase() + level.slice(1).toLowerCase())
  )];

  // Get unique condition statuses for filter dropdown
  const conditionStatuses = ['all', ...new Set(admittedDecisions
    .map(decision => decision.investigations?.patient_condition?.condition_status)
    .filter(status => status)
    .map(status => status.charAt(0).toUpperCase() + status.slice(1).toLowerCase())
  )];

  const getTriageColor = (level) => {
    const colors = {
      critical: 'red',
      emergency: 'orange',
      urgent: 'yellow',
      'semi-urgent': 'blue',
      'non-urgent': 'green'
    };
    return colors[level] || 'gray';
  };

  const handleBedAllocation = (record) => {
    navigate('/bed-allocation', { 
      state: { 
        patientId: record.patient_id,
        patientName: `${record.first_name} ${record.last_name}`,
        casesheetId: record.case_sheet_id,
        checkInId: record.case_sheet_id,
        isEmergency: true,
        severityLevel: record.triage_level?.toUpperCase() || 'ESI 3'
      }
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  const getConditionColor = (condition) => {
    const colors = {
      critical: 'red',
      unstable: 'orange',
      stable: 'green',
      serious: 'yellow'
    };
    return colors[condition?.toLowerCase()] || 'gray';
  };

  const handleCreateNewCase = () => {
    navigate('/emergency-triage/new');
  };

  const handleViewDetails = (record) => {
    navigate('/emergency-triage/view', { state: { record } });
  };

  const handleRegisterPatient = (decision) => {
    navigate('/emergency-triage/new', { state: { decision } });
  };

  const handleViewAdmissionDetails = (decision) => {
    navigate('/emergency-triage/view-admission', { state: { decision } });
  };

  // Reset pagination when filters change
  useEffect(() => {
    setTriageCurrentPage(1);
  }, [triageSearchTerm, triageSeverityFilter]);

  useEffect(() => {
    setDecisionsCurrentPage(1);
  }, [decisionsSearchTerm, decisionsConditionFilter]);

  // Pagination component
  const Pagination = ({ currentPage, totalPages, onPageChange, onItemsPerPageChange }) => {
    const pages = [];
    const maxVisiblePages = 5;
    
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    return (
      <Flex justify="space-between" align="center" mt={4} p={4} borderTop="1px solid" borderColor="gray.200">
        <HStack spacing={4}>
          <Text fontSize="sm" color="gray.600">
            Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredTriageRecords.length || filteredAdmittedDecisions.length)} of {filteredTriageRecords.length || filteredAdmittedDecisions.length} records
          </Text>
          <FormControl display="inline-flex" alignItems="center" width="auto">
            <FormLabel mb={0} fontSize="sm" color="gray.600">Rows per page:</FormLabel>
            <NumberInput
              size="sm"
              maxW={20}
              min={1}
              max={50}
              value={itemsPerPage}
              onChange={(value) => {
                onItemsPerPageChange(Number(value));
                onPageChange(1); // Reset to first page when items per page changes
              }}
            >
              <NumberInputField />
              <NumberInputStepper>
                <NumberIncrementStepper />
                <NumberDecrementStepper />
              </NumberInputStepper>
            </NumberInput>
          </FormControl>
        </HStack>
        
        <HStack spacing={2}>
          <Button
            size="sm"
            leftIcon={<ChevronLeftIcon />}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            isDisabled={currentPage === 1}
          >
            Previous
          </Button>
          
          {startPage > 1 && (
            <>
              <Button
                size="sm"
                variant={1 === currentPage ? "solid" : "outline"}
                onClick={() => onPageChange(1)}
              >
                1
              </Button>
              {startPage > 2 && <Text color="gray.400">...</Text>}
            </>
          )}
          
          {pages.map(page => (
            <Button
              key={page}
              size="sm"
              variant={page === currentPage ? "solid" : "outline"}
              onClick={() => onPageChange(page)}
            >
              {page}
            </Button>
          ))}
          
          {endPage < totalPages && (
            <>
              {endPage < totalPages - 1 && <Text color="gray.400">...</Text>}
              <Button
                size="sm"
                variant={totalPages === currentPage ? "solid" : "outline"}
                onClick={() => onPageChange(totalPages)}
              >
                {totalPages}
              </Button>
            </>
          )}
          
          <Button
            size="sm"
            rightIcon={<ChevronRightIcon />}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            isDisabled={currentPage === totalPages}
          >
            Next
          </Button>
        </HStack>
      </Flex>
    );
  };

  return (
    <Box bg="white" minH="100vh" py={6}>
      <Container maxW="container.xl">
        <VStack spacing={6} align="stretch" mb={8}>
          <Flex justify="space-between" align="center">
            <VStack align="start" spacing={2}>
              <Heading size="xl" color="gray.800" fontWeight="bold">
                Emergency Triage
              </Heading>
              <Text color="gray.600" fontSize="lg">
                Manage emergency patient registrations and triage assessments
              </Text>
            </VStack>
          </Flex>

          <Grid templateColumns="repeat(4, 1fr)" gap={6}>
            <Card bg="white" border="1px" borderColor="gray.200" shadow="sm">
              <CardBody>
                <VStack align="start" spacing={2}>
                  <Text color="gray.600" fontSize="sm">Total Today</Text>
                  <Heading size="lg" color="gray.800">{triageRecords.length}</Heading>
                  <Badge colorScheme="blue">Active</Badge>
                </VStack>
              </CardBody>
            </Card>
            <Card bg="white" border="1px" borderColor="gray.200" shadow="sm">
              <CardBody>
                <VStack align="start" spacing={2}>
                  <Text color="gray.600" fontSize="sm">Critical</Text>
                  <Heading size="lg" color="red.600">
                    {triageRecords.filter(r => r.triage_level === 'critical').length}
                  </Heading>
                  <Badge colorScheme="red">Immediate attention</Badge>
                </VStack>
              </CardBody>
            </Card>
            <Card bg="white" border="1px" borderColor="gray.200" shadow="sm">
              <CardBody>
                <VStack align="start" spacing={2}>
                  <Text color="gray.600" fontSize="sm">Emergency</Text>
                  <Heading size="lg" color="orange.600">
                    {triageRecords.filter(r => r.triage_level === 'emergency').length}
                  </Heading>
                  <Badge colorScheme="orange">High priority</Badge>
                </VStack>
              </CardBody>
            </Card>
            <Card bg="white" border="1px" borderColor="gray.200" shadow="sm">
              <CardBody>
                <VStack align="start" spacing={2}>
                  <Text color="gray.600" fontSize="sm">To Admit</Text>
                  <Heading size="lg" color="purple.600">
                    {admittedDecisions.length}
                  </Heading>
                  <Badge colorScheme="purple">Pending admission</Badge>
                </VStack>
              </CardBody>
            </Card>
          </Grid>
        </VStack>

        <Card bg="white" border="1px" borderColor="gray.200" shadow="sm">
          <CardBody p={0}>
            <Tabs variant="enclosed">
              <TabList>
                <Tab fontWeight="semibold">
                  <HStack spacing={2}>
                    <FaHospital />
                    <Text>Pending Admissions</Text>
                    <Badge colorScheme="purple" borderRadius="full" px={2}>
                      {admittedDecisions.length}
                    </Badge>
                  </HStack>
                </Tab>
                <Tab fontWeight="semibold">
                  <HStack spacing={2}>
                    <FaUserInjured />
                    <Text>Active Emergency Cases</Text>
                    <Badge colorScheme="blue" borderRadius="full" px={2}>
                      {triageRecords.length}
                    </Badge>
                  </HStack>
                </Tab>
              </TabList>

              <TabPanels>
                {/* Tab 1: Pending Admissions */}
                <TabPanel p={0}>
                  <VStack spacing={4} align="stretch" p={4} bg="gray.50">
                    <Flex justify="space-between" align="center">
                      <InputGroup maxW="300px">
                        <InputLeftElement pointerEvents="none">
                          <SearchIcon color="gray.400" />
                        </InputLeftElement>
                        <Input
                          placeholder="Search patients, complaints, findings..."
                          value={decisionsSearchTerm}
                          onChange={(e) => setDecisionsSearchTerm(e.target.value)}
                          bg="white"
                        />
                      </InputGroup>
                      
                      <HStack spacing={4}>
                        <Select
                          value={decisionsConditionFilter}
                          onChange={(e) => setDecisionsConditionFilter(e.target.value)}
                          bg="white"
                          width="200px"
                        >
                          <option value="all">All Conditions</option>
                          {conditionStatuses.slice(1).map(status => (
                            <option key={status} value={status.toLowerCase()}>
                              {status}
                            </option>
                          ))}
                        </Select>
                        
                        <Menu>
                          <MenuButton as={Button} rightIcon={<ChevronDownIcon />} leftIcon={<FaFilter />}>
                            Filters
                          </MenuButton>
                          <MenuList>
                            <MenuItem onClick={() => {
                              setDecisionsSearchTerm('');
                              setDecisionsConditionFilter('all');
                            }}>
                              Clear All Filters
                            </MenuItem>
                          </MenuList>
                        </Menu>
                      </HStack>
                    </Flex>
                    
                    <Text fontSize="sm" color="gray.500">
                      Showing {paginatedAdmittedDecisions.length} of {filteredAdmittedDecisions.length} records
                      {decisionsSearchTerm && ` matching "${decisionsSearchTerm}"`}
                      {decisionsConditionFilter !== 'all' && ` with condition "${decisionsConditionFilter}"`}
                    </Text>
                  </VStack>
                  
                  {filteredAdmittedDecisions.length === 0 ? (
                    <Flex justify="center" align="center" py={12}>
                      <VStack spacing={4}>
                        <Box color="gray.400">
                          <FaHospital size={48} />
                        </Box>
                        <Text color="gray.500">
                          {admittedDecisions.length === 0 
                            ? "No pending admissions" 
                            : "No records match your search criteria"}
                        </Text>
                        <Text fontSize="sm" color="gray.400">
                          {admittedDecisions.length === 0 
                            ? "Patients with admission decisions will appear here" 
                            : "Try adjusting your search or filters"}
                        </Text>
                      </VStack>
                    </Flex>
                  ) : (
                    <>
                      <Box overflowX="auto">
                        <Table variant="simple">
                          <Thead bg="gray.50">
                            <Tr>
                              <Th color="gray.700">Patient</Th>
                              <Th color="gray.700">Condition</Th>
                              <Th color="gray.700">Chief Complaint</Th>
                              <Th color="gray.700">Arrival Details</Th>
                              <Th color="gray.700">Decision Date</Th>
                              <Th color="gray.700">Actions</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {paginatedAdmittedDecisions.map((decision) => (
                              <Tr key={decision.decision_id} _hover={{ bg: 'gray.50' }}>
                                <Td>
                                  <VStack align="start" spacing={1}>
                                    <Text fontWeight="medium" color="gray.800">
                                      {decision.temp_patent_name}
                                    </Text>
                                    <Text fontSize="sm" color="gray.600">
                                      {decision.gender}, {decision.age}y
                                    </Text>
                                  </VStack>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing={1}>
                                    <Badge
                                      colorScheme={getConditionColor(decision.investigations?.patient_condition?.condition_status)}
                                      fontSize="sm"
                                      px={3}
                                      py={1}
                                      borderRadius="full"
                                    >
                                      {decision.investigations?.patient_condition?.condition_status || 'N/A'}
                                    </Badge>
                                    <Badge
                                      colorScheme={getConditionColor(decision.investigations?.patient_condition?.stability)}
                                      fontSize="sm"
                                      px={2}
                                      py={0.5}
                                    >
                                      {decision.investigations?.patient_condition?.stability || 'N/A'}
                                    </Badge>
                                  </VStack>
                                </Td>
                                <Td>
                                  <Text color="gray.700" noOfLines={2}>
                                    {decision.presenting_complaint}
                                  </Text>
                                  {decision.clinical_findings && (
                                    <Text fontSize="sm" color="gray.500" noOfLines={1} mt={1}>
                                      Findings: {decision.clinical_findings}
                                    </Text>
                                  )}
                                </Td>
                                <Td>
                                  <VStack align="start" spacing={1}>
                                    <Badge colorScheme="blue" fontSize="sm">
                                      {decision.arrival_mode}
                                    </Badge>
                                    <Text fontSize="sm" color="gray.600">
                                      {formatDateTime(decision.arrival_datetime)}
                                    </Text>
                                  </VStack>
                                </Td>
                                <Td>
                                  <Text color="gray.600" fontSize="sm">
                                    {formatDateTime(decision.decision_date)}
                                  </Text>
                                </Td>
                                <Td>
                                  <HStack spacing={2}>
                                    <Button
                                      size="sm"
                                      colorScheme="green"
                                      variant="solid"
                                      onClick={() => handleRegisterPatient(decision)}
                                    >
                                      Register Patient
                                    </Button>
                                    <IconButton
                                      icon={<ViewIcon />}
                                      size="sm"
                                      colorScheme="blue"
                                      variant="ghost"
                                      onClick={() => handleViewAdmissionDetails(decision)}
                                    />
                                  </HStack>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>
                      
                      <Pagination
                        currentPage={decisionsCurrentPage}
                        totalPages={decisionsTotalPages}
                        onPageChange={setDecisionsCurrentPage}
                        onItemsPerPageChange={setItemsPerPage}
                      />
                    </>
                  )}
                </TabPanel>

                {/* Tab 2: Active Emergency Cases */}
                <TabPanel p={0}>
                  <VStack spacing={4} align="stretch" p={4} bg="gray.50">
                    <Flex justify="space-between" align="center">
                      <InputGroup maxW="300px">
                        <InputLeftElement pointerEvents="none">
                          <SearchIcon color="gray.400" />
                        </InputLeftElement>
                        <Input
                          placeholder="Search patients, reasons, complaints..."
                          value={triageSearchTerm}
                          onChange={(e) => setTriageSearchTerm(e.target.value)}
                          bg="white"
                        />
                      </InputGroup>
                      
                      <HStack spacing={4}>
                        <Select
                          value={triageSeverityFilter}
                          onChange={(e) => setTriageSeverityFilter(e.target.value)}
                          bg="white"
                          width="200px"
                        >
                          <option value="all">All Severity Levels</option>
                          {severityLevels.slice(1).map(level => (
                            <option key={level} value={level.toLowerCase()}>
                              {level}
                            </option>
                          ))}
                        </Select>
                        
                        <Menu>
                          <MenuButton as={Button} rightIcon={<ChevronDownIcon />} leftIcon={<FaFilter />}>
                            Filters
                          </MenuButton>
                          <MenuList>
                            <MenuItem onClick={() => {
                              setTriageSearchTerm('');
                              setTriageSeverityFilter('all');
                            }}>
                              Clear All Filters
                            </MenuItem>
                          </MenuList>
                        </Menu>
                      </HStack>
                    </Flex>
                    
                    <Text fontSize="sm" color="gray.500">
                      Showing {paginatedTriageRecords.length} of {filteredTriageRecords.length} records
                      {triageSearchTerm && ` matching "${triageSearchTerm}"`}
                      {triageSeverityFilter !== 'all' && ` with severity "${triageSeverityFilter}"`}
                    </Text>
                  </VStack>
                  
                  {isLoading ? (
                    <Flex justify="center" py={8}>
                      <Spinner size="xl" color="blue.500" />
                    </Flex>
                  ) : filteredTriageRecords.length === 0 ? (
                    <Flex justify="center" align="center" py={12}>
                      <VStack spacing={4}>
                        <Box color="gray.400">
                          <FaUserInjured size={48} />
                        </Box>
                        <Text color="gray.500">
                          {triageRecords.length === 0 
                            ? "No active emergency cases" 
                            : "No records match your search criteria"}
                        </Text>
                        <Text fontSize="sm" color="gray.400">
                          {triageRecords.length === 0 
                            ? "Emergency cases will appear here after registration" 
                            : "Try adjusting your search or filters"}
                        </Text>
                      </VStack>
                    </Flex>
                  ) : (
                    <>
                      <Box overflowX="auto">
                        <Table variant="simple">
                          <Thead bg="gray.50">
                            <Tr>
                              <Th color="gray.700">Patient</Th>
                              <Th color="gray.700">Triage Level</Th>
                              <Th color="gray.700">Reason</Th>
                              <Th color="gray.700">Severity</Th>
                              <Th color="gray.700">Time</Th>
                              <Th color="gray.700">Actions</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {paginatedTriageRecords.map((record) => (
                              <Tr key={record.triage_id || record.case_sheet_id} _hover={{ bg: 'gray.50' }}>
                                <Td>
                                  <VStack align="start" spacing={1}>
                                    <Text fontWeight="medium" color="gray.800">
                                      {record.first_name} {record.last_name}
                                    </Text>
                                    <Text fontSize="sm" color="gray.600">
                                      {record.gender}, {record.age}y
                                    </Text>
                                  </VStack>
                                </Td>
                                <Td>
                                  <Badge
                                    colorScheme={getTriageColor(record.triage_level)}
                                    fontSize="sm"
                                    px={3}
                                    py={1}
                                    borderRadius="full"
                                  >
                                    {record.triage_level ? record.triage_level.toUpperCase() : 'N/A'}
                                  </Badge>
                                </Td>
                                <Td>
                                  <Text color="gray.700" noOfLines={2}>
                                    {record.reason_for_visit || record.chief_complaint}
                                  </Text>
                                </Td>
                                <Td>
                                  <Badge colorScheme="red" fontSize="sm">
                                    {record.triage_level ? record.triage_level.toUpperCase() : 'ESI 3'}
                                  </Badge>
                                </Td>
                                <Td>
                                  <Text color="gray.600" fontSize="sm">
                                    {new Date(record.created_at).toLocaleTimeString()}
                                  </Text>
                                </Td>
                                <Td>
                                  <HStack spacing={2}>
                                    <IconButton
                                      icon={<ViewIcon />}
                                      size="sm"
                                      colorScheme="blue"
                                      variant="ghost"
                                      onClick={() => handleViewDetails(record)}
                                    />
                                    <Button
                                      leftIcon={<FaBed />}
                                      size="sm"
                                      colorScheme="green"
                                      variant="solid"
                                      onClick={() => handleBedAllocation(record)}
                                      isLoading={bedLoading}
                                    >
                                      Allocate Bed
                                    </Button>
                                  </HStack>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>
                      
                      <Pagination
                        currentPage={triageCurrentPage}
                        totalPages={triageTotalPages}
                        onPageChange={setTriageCurrentPage}
                        onItemsPerPageChange={setItemsPerPage}
                      />
                    </>
                  )}
                </TabPanel>
              </TabPanels>
            </Tabs>
          </CardBody>
        </Card>
      </Container>
    </Box>
  );
};

export default EmergencyTriageList;