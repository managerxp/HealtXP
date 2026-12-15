import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Card,
  CardHeader,
  CardBody,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Avatar,
  Badge,
  VStack,
  HStack,
  Flex,
  Icon,
  Spinner,
  Alert,
  AlertIcon,
  Input,
  FormControl,
  FormLabel,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  useColorModeValue,
  Button,
  Select,
  InputGroup,
  InputLeftElement,
  Wrap,
  WrapItem,
  IconButton,
  Tooltip,
} from '@chakra-ui/react';
import {
  Calendar,
  Users,
  Clock,
  Search,
  FileText,
  Stethoscope,
  Phone,
  Mail,
  MapPin,
  Filter,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';

const BaseUrl = import .meta.env.VITE_API_URL;

const OPDVisitsDashboard = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [selectedDate, setSelectedDate] = useState('');
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({
    total: 0,
    today: 0,
    selectedDate: 0,
  });

  // Filter and search states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [visitTypeFilter, setVisitTypeFilter] = useState('all');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [totalPages, setTotalPages] = useState(1);

  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const headerBg = useColorModeValue('gray.50', 'gray.700');

  // Fetch today's visits on component mount
  useEffect(() => {
    fetchTodayVisits();
  }, []);

  // Reset pagination when tab changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, selectedDate]);

  // Fetch visits when tab changes or date is selected
  useEffect(() => {
    switch (activeTab) {
      case 0: // All visits
        fetchAllVisits();
        break;
      case 1: // Today's visits
        fetchTodayVisits();
        break;
      case 2: // Date selection
        if (selectedDate) {
          fetchVisitsByDate(selectedDate);
        }
        break;
      default:
        break;
    }
  }, [activeTab, selectedDate]);

  const fetchAllVisits = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${BaseUrl}/opd-visits`);
      const body = await response.json();
      const data = body.data ?? body;
      if (response.ok) {
        setVisits(data);
        setStats(prev => ({ ...prev, total: data.length }));
        setTotalPages(Math.ceil(data.length / itemsPerPage));
      } else {
        setError(body.message || 'Failed to fetch visits');
      }
    } catch (err) {
      setError('Failed to fetch visits');
      console.error('Error fetching all visits:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchTodayVisits = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${BaseUrl}/opd-visits/today`);
      const body = await response.json();
      const data = body.data ?? body;
      if (response.ok) {
        setVisits(data);
        setStats(prev => ({ ...prev, today: data.length }));
        setTotalPages(Math.ceil(data.length / itemsPerPage));
      } else {
        setError(body.message || 'Failed to fetch today\'s visits');
      }
    } catch (err) {
      setError('Failed to fetch today\'s visits');
      console.error('Error fetching today\'s visits:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchVisitsByDate = async (date) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${BaseUrl}/opd-visits/date?date=${date}`);
      const result = await response.json();
      if (response.ok) {
        setVisits(result.data || []);
        setStats(prev => ({ ...prev, selectedDate: (result.data || []).length }));
        setTotalPages(Math.ceil((result.data || []).length / itemsPerPage));
      } else {
        setError(result.message || 'Failed to fetch visits for selected date');
      }
    } catch (err) {
      setError('Failed to fetch visits for selected date');
      console.error('Error fetching visits by date:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (e) => {
    const date = e.target.value;
    setSelectedDate(date);
  };

  // Filter and search logic
  const filteredVisits = visits.filter(visit => {
    const matchesSearch = searchQuery === '' || 
      getPatientFullName(visit).toLowerCase().includes(searchQuery.toLowerCase()) ||
      (visit.patient_id && visit.patient_id.toString().includes(searchQuery)) ||
      (visit.phone_number && visit.phone_number.includes(searchQuery)) ||
      (visit.cheif_complaint && visit.cheif_complaint.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || 
      (visit.visit_status && visit.visit_status.toLowerCase() === statusFilter);

    const matchesVisitType = visitTypeFilter === 'all' || 
      (visit.visit_type && visit.visit_type.toLowerCase() === visitTypeFilter);

    return matchesSearch && matchesStatus && matchesVisitType;
  });

  // Pagination logic
  const paginatedVisits = filteredVisits.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const totalFilteredItems = filteredVisits.length;
  const totalFilteredPages = Math.ceil(totalFilteredItems / itemsPerPage);

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handleItemsPerPageChange = (e) => {
    const newItemsPerPage = parseInt(e.target.value);
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    setTotalPages(Math.ceil(filteredVisits.length / newItemsPerPage));
  };

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setVisitTypeFilter('all');
    setCurrentPage(1);
  };

  const getPatientFullName = (patient) => {
    if (!patient) return 'Unknown Patient';
    return `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || 'Unknown Patient';
  };

  const getVisitTime = (visitDate) => {
    if (!visitDate) return 'N/A';
    const date = new Date(visitDate);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const getVisitDate = (visitDate) => {
    if (!visitDate) return 'N/A';
    const date = new Date(visitDate);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'completed':
        return 'green';
      case 'in progress':
        return 'blue';
      case 'pending':
        return 'orange';
      case 'cancelled':
        return 'red';
      default:
        return 'gray';
    }
  };

  const getVisitTypeColor = (type) => {
    switch (type?.toLowerCase()) {
      case 'new':
        return 'blue';
      case 'followup':
        return 'purple';
      case 'emergency':
        return 'red';
      default:
        return 'gray';
    }
  };

  const hasActiveFilters = searchQuery || statusFilter !== 'all' || visitTypeFilter !== 'all';

  return (
    <Box minH="100vh" bg="gray.50" py={8}>
      <Container maxW="7xl">
        {/* Header */}
        <VStack spacing={6} align="stretch" mb={8}>
          <Box>
            <Heading size="xl" color="gray.800" mb={2}>
              OPD Visits Dashboard
            </Heading>
            <Text color="gray.600" fontSize="lg">
              Manage and monitor outpatient department visits
            </Text>
          </Box>

          {/* Statistics Cards */}
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
            <Card bg={bgColor} border="1px solid" borderColor={borderColor} shadow="sm">
              <CardBody>
                <Stat>
                  <StatLabel color="gray.600">Total Visits</StatLabel>
                  <StatNumber color="blue.600">{stats.total}</StatNumber>
                  <StatHelpText>
                    <Icon as={Users} mr={1} />
                    All time records
                  </StatHelpText>
                </Stat>
              </CardBody>
            </Card>

            <Card bg={bgColor} border="1px solid" borderColor={borderColor} shadow="sm">
              <CardBody>
                <Stat>
                  <StatLabel color="gray.600">Today's Visits</StatLabel>
                  <StatNumber color="green.600">{stats.today}</StatNumber>
                  <StatHelpText>
                    <Icon as={Calendar} mr={1} />
                    {new Date().toLocaleDateString('en-US', { 
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </StatHelpText>
                </Stat>
              </CardBody>
            </Card>

            <Card bg={bgColor} border="1px solid" borderColor={borderColor} shadow="sm">
              <CardBody>
                <Stat>
                  <StatLabel color="gray.600">Selected Date</StatLabel>
                  <StatNumber color="purple.600">{stats.selectedDate}</StatNumber>
                  <StatHelpText>
                    <Icon as={Clock} mr={1} />
                    {selectedDate || 'No date selected'}
                  </StatHelpText>
                </Stat>
              </CardBody>
            </Card>
          </SimpleGrid>
        </VStack>

        {/* Main Content */}
        <Card bg={bgColor} border="1px solid" borderColor={borderColor} shadow="md">
          <CardHeader pb={0}>
            <Tabs variant="enclosed" colorScheme="blue" onChange={setActiveTab}>
              <TabList>
                <Tab>
                  <HStack spacing={2}>
                    <Icon as={Users} size={16} />
                    <Text>All Visits</Text>
                    {stats.total > 0 && (
                      <Badge colorScheme="blue" variant="solid" borderRadius="full" fontSize="sm">
                        {stats.total}
                      </Badge>
                    )}
                  </HStack>
                </Tab>
                <Tab>
                  <HStack spacing={2}>
                    <Icon as={Calendar} size={16} />
                    <Text>Today's Visits</Text>
                    {stats.today > 0 && (
                      <Badge colorScheme="green" variant="solid" borderRadius="full" fontSize="sm">
                        {stats.today}
                      </Badge>
                    )}
                  </HStack>
                </Tab>
                <Tab>
                  <HStack spacing={2}>
                    <Icon as={Clock} size={16} />
                    <Text>Select Date</Text>
                  </HStack>
                </Tab>
              </TabList>

              <TabPanels>
                {/* All Visits Tab */}
                <TabPanel p={0}>
                  <Box p={6}>
                    <FilterSection
                      searchQuery={searchQuery}
                      setSearchQuery={setSearchQuery}
                      statusFilter={statusFilter}
                      setStatusFilter={setStatusFilter}
                      visitTypeFilter={visitTypeFilter}
                      setVisitTypeFilter={setVisitTypeFilter}
                      hasActiveFilters={hasActiveFilters}
                      clearFilters={clearFilters}
                      totalFilteredItems={totalFilteredItems}
                      totalItems={visits.length}
                    />
                    
                    {loading ? (
                      <VStack py={12} spacing={4}>
                        <Spinner size="xl" color="blue.500" thickness="3px" />
                        <Text color="gray.600">Loading all visits...</Text>
                      </VStack>
                    ) : error ? (
                      <Alert status="error" borderRadius="md">
                        <AlertIcon />
                        {error}
                      </Alert>
                    ) : (
                      <>
                        <VisitsTable 
                          visits={paginatedVisits} 
                          getPatientFullName={getPatientFullName}
                          getVisitTime={getVisitTime}
                          getVisitDate={getVisitDate}
                          getStatusColor={getStatusColor}
                          getVisitTypeColor={getVisitTypeColor}
                        />
                        <Pagination
                          currentPage={currentPage}
                          totalPages={totalFilteredPages}
                          totalItems={totalFilteredItems}
                          itemsPerPage={itemsPerPage}
                          onPageChange={handlePageChange}
                          onItemsPerPageChange={handleItemsPerPageChange}
                        />
                      </>
                    )}
                  </Box>
                </TabPanel>

                {/* Today's Visits Tab */}
                <TabPanel p={0}>
                  <Box p={6}>
                    <FilterSection
                      searchQuery={searchQuery}
                      setSearchQuery={setSearchQuery}
                      statusFilter={statusFilter}
                      setStatusFilter={setStatusFilter}
                      visitTypeFilter={visitTypeFilter}
                      setVisitTypeFilter={setVisitTypeFilter}
                      hasActiveFilters={hasActiveFilters}
                      clearFilters={clearFilters}
                      totalFilteredItems={totalFilteredItems}
                      totalItems={visits.length}
                    />
                    
                    {loading ? (
                      <VStack py={12} spacing={4}>
                        <Spinner size="xl" color="blue.500" thickness="3px" />
                        <Text color="gray.600">Loading today's visits...</Text>
                      </VStack>
                    ) : error ? (
                      <Alert status="error" borderRadius="md">
                        <AlertIcon />
                        {error}
                      </Alert>
                    ) : (
                      <>
                        <VisitsTable 
                          visits={paginatedVisits} 
                          getPatientFullName={getPatientFullName}
                          getVisitTime={getVisitTime}
                          getVisitDate={getVisitDate}
                          getStatusColor={getStatusColor}
                          getVisitTypeColor={getVisitTypeColor}
                        />
                        <Pagination
                          currentPage={currentPage}
                          totalPages={totalFilteredPages}
                          totalItems={totalFilteredItems}
                          itemsPerPage={itemsPerPage}
                          onPageChange={handlePageChange}
                          onItemsPerPageChange={handleItemsPerPageChange}
                        />
                      </>
                    )}
                  </Box>
                </TabPanel>

                {/* Date Selection Tab */}
                <TabPanel p={0}>
                  <Box p={6}>
                    <FormControl mb={6} maxW="300px">
                      <FormLabel fontWeight="600" color="gray.700">
                        Select Date
                      </FormLabel>
                      <Input
                        type="date"
                        value={selectedDate}
                        onChange={handleDateChange}
                        bg="white"
                        borderColor="gray.300"
                        _hover={{ borderColor: 'gray.400' }}
                        _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                      />
                    </FormControl>

                    {selectedDate && (
                      <FilterSection
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        statusFilter={statusFilter}
                        setStatusFilter={setStatusFilter}
                        visitTypeFilter={visitTypeFilter}
                        setVisitTypeFilter={setVisitTypeFilter}
                        hasActiveFilters={hasActiveFilters}
                        clearFilters={clearFilters}
                        totalFilteredItems={totalFilteredItems}
                        totalItems={visits.length}
                      />
                    )}

                    {loading ? (
                      <VStack py={12} spacing={4}>
                        <Spinner size="xl" color="blue.500" thickness="3px" />
                        <Text color="gray.600">Loading visits for {selectedDate}...</Text>
                      </VStack>
                    ) : error ? (
                      <Alert status="error" borderRadius="md">
                        <AlertIcon />
                        {error}
                      </Alert>
                    ) : selectedDate ? (
                      <>
                        <VisitsTable 
                          visits={paginatedVisits} 
                          getPatientFullName={getPatientFullName}
                          getVisitTime={getVisitTime}
                          getVisitDate={getVisitDate}
                          getStatusColor={getStatusColor}
                          getVisitTypeColor={getVisitTypeColor}
                        />
                        <Pagination
                          currentPage={currentPage}
                          totalPages={totalFilteredPages}
                          totalItems={totalFilteredItems}
                          itemsPerPage={itemsPerPage}
                          onPageChange={handlePageChange}
                          onItemsPerPageChange={handleItemsPerPageChange}
                        />
                      </>
                    ) : (
                      <VStack py={12} spacing={4} textAlign="center">
                        <Icon as={Calendar} size={48} color="gray.300" />
                        <Text color="gray.500" fontSize="lg">Select a date to view visits</Text>
                        <Text color="gray.400">Choose a date from the calendar above</Text>
                      </VStack>
                    )}
                  </Box>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </CardHeader>
        </Card>
      </Container>
    </Box>
  );
};

// Filter Section Component
const FilterSection = ({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  visitTypeFilter,
  setVisitTypeFilter,
  hasActiveFilters,
  clearFilters,
  totalFilteredItems,
  totalItems,
}) => {
  return (
    <VStack spacing={4} align="stretch" mb={6}>
      {/* Search and Filters Row */}
      <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
        <InputGroup>
          <InputLeftElement pointerEvents="none">
            <Icon as={Search} color="gray.400" />
          </InputLeftElement>
          <Input
            placeholder="Search patients, ID, phone, complaint..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            bg="white"
          />
        </InputGroup>

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          bg="white"
        >
          <option value="all">All Status</option>
          <option value="completed">Completed</option>
          <option value="in progress">In Progress</option>
          <option value="pending">Pending</option>
          <option value="cancelled">Cancelled</option>
        </Select>

        <Select
          value={visitTypeFilter}
          onChange={(e) => setVisitTypeFilter(e.target.value)}
          bg="white"
        >
          <option value="all">All Visit Types</option>
          <option value="new">New</option>
          <option value="followup">Follow-up</option>
          <option value="emergency">Emergency</option>
        </Select>

        <HStack>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearFilters}
              colorScheme="gray"
            >
              Clear Filters
            </Button>
          )}
        </HStack>
      </SimpleGrid>

      {/* Results Count */}
      <HStack justify="space-between">
        <Text fontSize="sm" color="gray.600">
          Showing {totalFilteredItems} of {totalItems} visits
        </Text>
        {hasActiveFilters && (
          <Badge colorScheme="blue" variant="subtle">
            Filters Active
          </Badge>
        )}
      </HStack>
    </VStack>
  );
};

// Pagination Component
const Pagination = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
}) => {
  if (totalItems === 0) return null;

  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  return (
    <VStack spacing={4} mt={6}>
      {/* Items per page selector */}
      <HStack justify="space-between" w="100%">
        <HStack>
          <Text fontSize="sm" color="gray.600">Show:</Text>
          <Select
            value={itemsPerPage}
            onChange={onItemsPerPageChange}
            size="sm"
            w="auto"
            bg="white"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </Select>
          <Text fontSize="sm" color="gray.600">per page</Text>
        </HStack>

        <Text fontSize="sm" color="gray.600">
          {startItem}-{endItem} of {totalItems} items
        </Text>
      </HStack>

      {/* Pagination Controls */}
      <HStack spacing={2}>
        <Tooltip label="First Page">
          <IconButton
            aria-label="First Page"
            icon={<ChevronsLeft size={16} />}
            onClick={() => onPageChange(1)}
            isDisabled={currentPage === 1}
            size="sm"
            variant="outline"
          />
        </Tooltip>

        <Tooltip label="Previous Page">
          <IconButton
            aria-label="Previous Page"
            icon={<ChevronLeft size={16} />}
            onClick={() => onPageChange(currentPage - 1)}
            isDisabled={currentPage === 1}
            size="sm"
            variant="outline"
          />
        </Tooltip>

        <HStack spacing={1}>
          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
            let pageNum;
            if (totalPages <= 5) {
              pageNum = i + 1;
            } else if (currentPage <= 3) {
              pageNum = i + 1;
            } else if (currentPage >= totalPages - 2) {
              pageNum = totalPages - 4 + i;
            } else {
              pageNum = currentPage - 2 + i;
            }

            return (
              <Button
                key={pageNum}
                size="sm"
                variant={currentPage === pageNum ? "solid" : "outline"}
                colorScheme={currentPage === pageNum ? "blue" : "gray"}
                onClick={() => onPageChange(pageNum)}
              >
                {pageNum}
              </Button>
            );
          })}
        </HStack>

        <Tooltip label="Next Page">
          <IconButton
            aria-label="Next Page"
            icon={<ChevronRight size={16} />}
            onClick={() => onPageChange(currentPage + 1)}
            isDisabled={currentPage === totalPages}
            size="sm"
            variant="outline"
          />
        </Tooltip>

        <Tooltip label="Last Page">
          <IconButton
            aria-label="Last Page"
            icon={<ChevronsRight size={16} />}
            onClick={() => onPageChange(totalPages)}
            isDisabled={currentPage === totalPages}
            size="sm"
            variant="outline"
          />
        </Tooltip>
      </HStack>
    </VStack>
  );
};

// Visits Table Component (same as before)
const VisitsTable = ({ 
  visits, 
  getPatientFullName, 
  getVisitTime, 
  getVisitDate, 
  getStatusColor, 
  getVisitTypeColor 
}) => {
  const headerBg = useColorModeValue('gray.50', 'gray.700');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  if (visits.length === 0) {
    return (
      <VStack py={12} spacing={4} textAlign="center">
        <Icon as={Users} size={48} color="gray.300" />
        <Text color="gray.500" fontSize="lg">No visits found</Text>
        <Text color="gray.400">There are no OPD visits matching your criteria</Text>
      </VStack>
    );
  }

  return (
    <Box overflowX="auto">
      <Table variant="simple">
        <Thead bg={headerBg}>
          <Tr>
            <Th color="gray.600" fontWeight="600">Patient Information</Th>
            <Th color="gray.600" fontWeight="600">Visit Details</Th>
            <Th color="gray.600" fontWeight="600">Contact Information</Th>
            <Th color="gray.600" fontWeight="600">Medical Information</Th>
            <Th color="gray.600" fontWeight="600">Status</Th>
          </Tr>
        </Thead>
        <Tbody>
          {visits.map((visit) => (
            <Tr key={visit.visit_id} _hover={{ bg: 'gray.50' }}>
              <Td>
                <HStack spacing={3}>
                  <Avatar 
                    size="sm" 
                    name={getPatientFullName(visit)}
                    bg="blue.500"
                    color="white"
                  />
                  <Box>
                    <Text fontWeight="600" color="gray.800">
                      {getPatientFullName(visit)}
                    </Text>
                    <Text fontSize="sm" color="gray.600">
                      ID: {visit.patient_id}
                    </Text>
                    <Text fontSize="sm" color="gray.500">
                      Age: {visit.age || 'N/A'}, {visit.gender || 'N/A'}
                    </Text>
                  </Box>
                </HStack>
              </Td>
              <Td>
                <VStack align="start" spacing={1}>
                  <Text fontSize="sm" fontWeight="500">
                    {getVisitDate(visit.visit_date)}
                  </Text>
                  <Text fontSize="sm" color="gray.600">
                    {getVisitTime(visit.visit_date)}
                  </Text>
                  <Badge 
                    colorScheme={getVisitTypeColor(visit.visit_type)}
                    variant="subtle"
                    fontSize="sm"
                  >
                    {visit.visit_type || 'Regular'}
                  </Badge>
                  {visit.cheif_complaint && (
                    <Text fontSize="sm" color="gray.600" fontStyle="italic" maxW="200px" noOfLines={2}>
                      {visit.cheif_complaint}
                    </Text>
                  )}
                </VStack>
              </Td>
              <Td>
                <VStack align="start" spacing={1}>
                  {visit.phone_number && (
                    <HStack spacing={1}>
                      <Icon as={Phone} size={12} color="gray.500" />
                      <Text fontSize="sm">{visit.phone_number}</Text>
                    </HStack>
                  )}
                  {visit.email_id && (
                    <HStack spacing={1}>
                      <Icon as={Mail} size={12} color="gray.500" />
                      <Text fontSize="sm" noOfLines={1}>{visit.email_id}</Text>
                    </HStack>
                  )}
                  {visit.emergency_contact_name && (
                    <Text fontSize="sm" color="gray.600">
                      Emergency: {visit.emergency_contact_name} ({visit.emergency_contact_no})
                    </Text>
                  )}
                </VStack>
              </Td>
              <Td>
                <VStack align="start" spacing={1}>
                  {visit.blood_group && (
                    <Text fontSize="sm">
                      <strong>Blood Group:</strong> {visit.blood_group}
                    </Text>
                  )}
                  {visit.allergies && visit.allergies !== 'None reported' && (
                    <Text fontSize="sm">
                      <strong>Allergies:</strong> {visit.allergies}
                    </Text>
                  )}
                  {visit.casesheet_id && (
                    <Badge colorScheme="purple" variant="subtle" fontSize="sm">
                      Case Sheet: #{visit.casesheet_id}
                    </Badge>
                  )}
                </VStack>
              </Td>
              <Td>
                <Badge 
                  colorScheme={getStatusColor(visit.visit_status)}
                  variant="subtle"
                  fontSize="sm"
                  px={2}
                  py={1}
                  textTransform="capitalize"
                >
                  {visit.visit_status || 'Unknown'}
                </Badge>
              </Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
    </Box>
  );
};

export default OPDVisitsDashboard;