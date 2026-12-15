import React, { useState, useEffect } from 'react';
import {
  Box,
  Flex,
  Text,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Spinner,
  Alert,
  AlertIcon,
  AlertDescription,
  AlertTitle,
  Card,
  CardBody,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  IconButton,
  Select,
  HStack,
  VStack,
  Tooltip,
  useToast,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  useColorModeValue,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Portal,
  Container,
  Icon,
  Progress,
  Button
} from '@chakra-ui/react';

// Chakra UI Icons
import {
  SearchIcon,
  RepeatIcon,
  DownloadIcon,
  WarningIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  TimeIcon,
  CloseIcon as ChakraCloseIcon
} from '@chakra-ui/icons';

import { InsuranceReportsAPI } from "../../../utils/api";
import { formatCurrency, formatDate } from '../../../utils/formatters';

// Custom Icons
const PendingIcon = (props) => (
  <Icon viewBox="0 0 24 24" {...props}>
    <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15h-2v-2h2v2zm0-4h-2V7h2v6zm4 3h-2v-2h2v2zm0-7h-2V7h2v2z" />
  </Icon>
);

const PendingClaimsReport = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortConfig, setSortConfig] = useState({ key: 'created_at', direction: 'desc' });

  const toast = useToast();

  // Color mode values
  const cardBgColor = useColorModeValue('white', 'gray.700');
  const textColor = useColorModeValue('gray.600', 'gray.400');
  const hoverBgColor = useColorModeValue('gray.50', 'gray.600');

  const [summary, setSummary] = useState({
    totalPending: 0,
    totalClaimed: 0,
    averagePendingDays: 0,
    highPriorityCount: 0
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (data.length > 0) {
      filterData();
    }
  }, [data, searchTerm, statusFilter, sortConfig]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await InsuranceReportsAPI.getPendingClaimsReport();
      if (response.data?.success) {
        const reportData = response.data.data || [];
        setData(reportData);
        calculateSummary(reportData);
      } else {
        setData([]);
        calculateSummary([]);
      }
    } catch (err) {
      setError('Failed to load pending claims report');
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateSummary = (reportData) => {
    const now = new Date();
    let totalPendingDays = 0;
    let highPriorityCount = 0;

    reportData.forEach(item => {
      const createdDate = new Date(item.created_at);
      const daysPending = Math.floor((now - createdDate) / (1000 * 60 * 60 * 24));
      totalPendingDays += daysPending;
      
      if (daysPending > 30) {
        highPriorityCount++;
      }
    });

    setSummary({
      totalPending: reportData.length,
      totalClaimed: reportData.reduce((acc, item) => acc + Number(item.claimed_amount || 0), 0),
      averagePendingDays: reportData.length > 0 ? Math.round(totalPendingDays / reportData.length) : 0,
      highPriorityCount: highPriorityCount
    });
  };

  const filterData = () => {
    let filtered = [...data];

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(item =>
        (item.claim_reference_no?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.patient_name?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.claim_id?.toString().includes(searchTerm))
      );
    }

    // Status filter
    if (statusFilter !== 'ALL') {
      filtered = filtered.filter(item => item.status === statusFilter);
    }

    // Sorting
    filtered.sort((a, b) => {
      if (sortConfig.key === 'days_pending') {
        const aDays = getPendingDays(a.created_at);
        const bDays = getPendingDays(b.created_at);
        return sortConfig.direction === 'asc' ? aDays - bDays : bDays - aDays;
      }
      
      const aVal = a[sortConfig.key] || '';
      const bVal = b[sortConfig.key] || '';
      
      if (typeof aVal === 'string') {
        return sortConfig.direction === 'asc' 
          ? aVal.localeCompare(bVal) 
          : bVal.localeCompare(aVal);
      }
      
      return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
    });

    setFilteredData(filtered);
    setPage(0);
  };

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const getPendingDays = (createdAt) => {
    const created = new Date(createdAt);
    const now = new Date();
    const diffTime = Math.abs(now - created);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getPriorityBadge = (daysPending) => {
    if (daysPending > 30) {
      return { label: 'High', color: 'red' };
    } else if (daysPending > 15) {
      return { label: 'Medium', color: 'orange' };
    } else {
      return { label: 'Low', color: 'green' };
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      SUBMITTED: { color: 'blue', label: 'Submitted' },
      UNDER_REVIEW: { color: 'orange', label: 'Under Review' },
      PENDING: { color: 'purple', label: 'Pending' }
    };

    const config = statusConfig[status] || { color: 'gray', label: status || 'Unknown' };
    return <Badge colorScheme={config.color}>{config.label}</Badge>;
  };

  const handleExport = () => {
    try {
      const headers = ['Claim ID', 'Reference No', 'Patient Name', 'Claimed Amount', 'Status', 'Created Date', 'Days Pending', 'Priority'];
      const csvData = filteredData.map(item => {
        const daysPending = getPendingDays(item.created_at);
        const priority = getPriorityBadge(daysPending).label;
        
        return [
          item.claim_id || '',
          item.claim_reference_no || '',
          item.patient_name || '',
          Number(item.claimed_amount) || 0,
          item.status || '',
          formatDate(item.created_at),
          daysPending,
          priority
        ];
      });

      const csv = [headers, ...csvData].map(row => row.join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pending-claims-${new Date().toLocaleDateString("en-CA")}.csv`;
      a.click();
      
      toast({
        title: 'Export completed',
        description: `${filteredData.length} records exported`,
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      toast({
        title: 'Export failed',
        description: error.message,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    }
  };

  const handleRefresh = () => {
    setSearchTerm('');
    setStatusFilter('ALL');
    setPage(0);
    fetchData();
  };

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="400px">
        <Spinner size="xl" thickness="4px" color="orange.500" />
      </Flex>
    );
  }

  if (error) {
    return (
      <Container maxW="container.xl" py={8}>
        <Alert status="error" borderRadius="lg">
          <AlertIcon />
          <Box flex="1">
            <AlertTitle>Error Loading Data</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Box>
          <Button leftIcon={<RepeatIcon />} colorScheme="red" size="sm" onClick={handleRefresh}>
            Retry
          </Button>
        </Alert>
      </Container>
    );
  }

  const startIndex = page * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const currentData = filteredData.slice(startIndex, endIndex);
  const totalPages = Math.ceil(filteredData.length / rowsPerPage);

  return (
    <Box maxW="1400px" mx="auto" py={6} px={4}>
      {/* Header */}
      <Flex justify="space-between" align="center" mb={6}>
        <Box>
          <Heading size="lg" mb={1}>Pending Claims Report</Heading>
          <Text fontSize="sm" color={textColor}>
            Track claims in SUBMITTED and UNDER_REVIEW status
          </Text>
        </Box>
        <HStack spacing={2}>
          <Tooltip label="Refresh">
            <IconButton
              icon={<RepeatIcon />}
              onClick={handleRefresh}
              aria-label="Refresh"
              size="md"
            />
          </Tooltip>
          <Tooltip label="Export CSV">
            <IconButton
              icon={<DownloadIcon />}
              onClick={handleExport}
              aria-label="Export"
              colorScheme="orange"
              size="md"
            />
          </Tooltip>
        </HStack>
      </Flex>

      {/* Summary Cards */}
      <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} mb={6}>
        <Card>
          <CardBody>
            <Stat>
              <StatLabel color={textColor}>Total Pending</StatLabel>
              <StatNumber fontSize="3xl" color="orange.600">
                {summary.totalPending}
              </StatNumber>
              <StatHelpText>
                {summary.highPriorityCount} high priority
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color={textColor}>Total Claimed</StatLabel>
              <StatNumber fontSize="2xl" color="blue.600">
                {formatCurrency(summary.totalClaimed)}
              </StatNumber>
              <StatHelpText>
                Avg: {formatCurrency(summary.totalClaimed / (summary.totalPending || 1))}
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color={textColor}>Avg. Pending Days</StatLabel>
              <StatNumber fontSize="3xl" color="purple.600">
                {summary.averagePendingDays}
              </StatNumber>
              <StatHelpText>
                Days waiting
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color={textColor}>High Priority</StatLabel>
              <StatNumber fontSize="3xl" color="red.600">
                {summary.highPriorityCount}
              </StatNumber>
              <StatHelpText>
                Over 30 days
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Filters */}
      <Card mb={6}>
        <CardBody>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <InputGroup>
              <InputLeftElement>
                <SearchIcon color="gray.400" />
              </InputLeftElement>
              <Input
                placeholder="Search by ref no, patient..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                bg={useColorModeValue('white', 'gray.600')}
              />
              {searchTerm && (
                <InputRightElement>
                  <IconButton
                    size="sm"
                    icon={<ChakraCloseIcon />}
                    variant="ghost"
                    onClick={() => setSearchTerm('')}
                    aria-label="Clear"
                  />
                </InputRightElement>
              )}
            </InputGroup>

            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              bg={useColorModeValue('white', 'gray.600')}
            >
              <option value="ALL">All Status</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="UNDER_REVIEW">Under Review</option>
            </Select>

            <Menu>
              <MenuButton as={Button} rightIcon={<ChevronDownIcon />} variant="outline" w="full">
                Sort: {sortConfig.key} ({sortConfig.direction})
              </MenuButton>
              <Portal>
                <MenuList>
                  <MenuItem onClick={() => handleSort('claim_id')}>Claim ID</MenuItem>
                  <MenuItem onClick={() => handleSort('claim_reference_no')}>Reference No</MenuItem>
                  <MenuItem onClick={() => handleSort('patient_name')}>Patient Name</MenuItem>
                  <MenuItem onClick={() => handleSort('claimed_amount')}>Claimed Amount</MenuItem>
                  <MenuItem onClick={() => handleSort('status')}>Status</MenuItem>
                  <MenuItem onClick={() => handleSort('created_at')}>Created Date</MenuItem>
                  <MenuItem onClick={() => handleSort('days_pending')}>Days Pending</MenuItem>
                </MenuList>
              </Portal>
            </Menu>
          </SimpleGrid>

          <Flex justify="space-between" align="center" mt={4}>
            <Text fontSize="sm" color={textColor}>
              Showing {currentData.length} of {filteredData.length} records
            </Text>
            {filteredData.length !== data.length && (
              <Badge colorScheme="blue" borderRadius="full" px={2}>
                Filtered
              </Badge>
            )}
          </Flex>
        </CardBody>
      </Card>

      {/* Table */}
      <Box overflowX="auto" borderRadius="lg" borderWidth="1px">
        <Table variant="simple">
          <Thead bg="orange.500">
            <Tr>
              <Th color="white" cursor="pointer" onClick={() => handleSort('claim_id')}>
                ID {sortConfig.key === 'claim_id' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
              </Th>
              <Th color="white" cursor="pointer" onClick={() => handleSort('claim_reference_no')}>
                Reference No
              </Th>
              <Th color="white" cursor="pointer" onClick={() => handleSort('patient_name')}>
                Patient
              </Th>
              <Th color="white" isNumeric cursor="pointer" onClick={() => handleSort('claimed_amount')}>
                Claimed ($)
              </Th>
              <Th color="white" cursor="pointer" onClick={() => handleSort('status')}>
                Status
              </Th>
              <Th color="white" cursor="pointer" onClick={() => handleSort('created_at')}>
                Created Date
              </Th>
              <Th color="white" cursor="pointer" onClick={() => handleSort('days_pending')}>
                Days
              </Th>
              <Th color="white">Priority</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentData.length > 0 ? (
              currentData.map((row) => {
                const daysPending = getPendingDays(row.created_at);
                const priority = getPriorityBadge(daysPending);
                const progressValue = Math.min((daysPending / 30) * 100, 100);
                
                return (
                  <Tr key={row.claim_id} _hover={{ bg: hoverBgColor }}>
                    <Td fontWeight="medium">{row.claim_id}</Td>
                    <Td>
                      <HStack spacing={2}>
                        <Icon as={PendingIcon} color="orange.500" boxSize={4} />
                        <Text>{row.claim_reference_no}</Text>
                      </HStack>
                    </Td>
                    <Td>{row.patient_name || '-'}</Td>
                    <Td isNumeric>{formatCurrency(row.claimed_amount)}</Td>
                    <Td>{getStatusBadge(row.status)}</Td>
                    <Td>{formatDate(row.created_at)}</Td>
                    <Td>
                      <HStack spacing={2}>
                        <Progress
                          value={progressValue}
                          colorScheme={
                            daysPending > 30 ? 'red' :
                            daysPending > 15 ? 'orange' : 'green'
                          }
                          size="sm"
                          width="60px"
                          borderRadius="full"
                        />
                        <Text fontSize="sm">{daysPending}d</Text>
                      </HStack>
                    </Td>
                    <Td>
                      <Badge colorScheme={priority.color}>
                        {priority.label}
                      </Badge>
                    </Td>
                  </Tr>
                );
              })
            ) : (
              <Tr>
                <Td colSpan={8} textAlign="center" py={8}>
                  <VStack spacing={2}>
                    <Icon as={PendingIcon} boxSize={10} color={textColor} />
                    <Text color={textColor}>No pending claims found</Text>
                  </VStack>
                </Td>
              </Tr>
            )}
          </Tbody>
        </Table>
      </Box>

      {/* Pagination */}
      {filteredData.length > 0 && (
        <Flex justify="space-between" align="center" mt={4}>
          <HStack spacing={2}>
            <Text fontSize="sm" color={textColor}>Rows per page:</Text>
            <Select
              size="sm"
              width="70px"
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
            >
              {[5, 10, 25, 50].map(option => (
                <option key={option} value={option}>{option}</option>
              ))}
            </Select>
          </HStack>
          
          <HStack spacing={4}>
            <Text fontSize="sm" color={textColor}>
              Page {page + 1} of {totalPages}
            </Text>
            <HStack spacing={2}>
              <IconButton
                size="sm"
                icon={<ChevronLeftIcon />}
                onClick={() => setPage(Math.max(0, page - 1))}
                isDisabled={page === 0}
                aria-label="Previous"
              />
              <IconButton
                size="sm"
                icon={<ChevronRightIcon />}
                onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                isDisabled={page >= totalPages - 1}
                aria-label="Next"
              />
            </HStack>
          </HStack>
        </Flex>
      )}
    </Box>
  );
};

export default PendingClaimsReport;