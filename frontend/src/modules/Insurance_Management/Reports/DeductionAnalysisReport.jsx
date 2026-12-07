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
  Divider,
  Button
} from '@chakra-ui/react';

// Chakra UI Icons
import {
  SearchIcon,
  RepeatIcon,
  DownloadIcon,
  WarningIcon,
  InfoIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon as ChakraCloseIcon
} from '@chakra-ui/icons';

import { InsuranceReportsAPI } from "../../../utils/api";
import { formatCurrency } from '../../../utils/formatters';

// Custom Icons
const DeductionIcon = (props) => (
  <Icon viewBox="0 0 24 24" {...props}>
    <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
  </Icon>
);

const FileTextIcon = (props) => (
  <Icon viewBox="0 0 24 24" {...props}>
    <path fill="currentColor" d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
  </Icon>
);

const COLORS = {
  'Low': 'green',
  'Medium': 'blue',
  'High': 'orange',
  'Critical': 'red'
};

const DeductionAnalysisReport = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [sortConfig, setSortConfig] = useState({ key: 'deduction_amount', direction: 'desc' });

  const toast = useToast();

  // Color mode values
  const cardBgColor = useColorModeValue('white', 'gray.700');
  const textColor = useColorModeValue('gray.600', 'gray.400');
  const hoverBgColor = useColorModeValue('gray.50', 'gray.600');

  const [summary, setSummary] = useState({
    totalDeductions: 0,
    totalClaimed: 0,
    totalApproved: 0,
    deductionRate: 0,
    highDeductionCount: 0,
    avgDeduction: 0,
    totalClaims: 0
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (data.length > 0) {
      filterData();
    }
  }, [data, searchTerm, severityFilter, sortConfig]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await InsuranceReportsAPI.getDeductionAnalysisReport();
      if (response.data?.success) {
        const reportData = response.data.data || [];
        setData(reportData);
        calculateSummary(reportData);
      } else {
        setData([]);
        calculateSummary([]);
      }
    } catch (err) {
      setError('Failed to load deduction analysis report');
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateSummary = (reportData) => {
    const totalClaimed = reportData.reduce((acc, item) => acc + (Number(item.claimed_amount) || 0), 0);
    const totalApproved = reportData.reduce((acc, item) => acc + (Number(item.approved_amount) || 0), 0);
    const totalDeductions = reportData.reduce((acc, item) => acc + (Number(item.deduction_amount) || 0), 0);

    const highDeductionCount = reportData.filter(item => {
      const claimed = Number(item.claimed_amount) || 0;
      const deduction = Number(item.deduction_amount) || 0;
      return claimed > 0 && (deduction / claimed) * 100 > 20;
    }).length;

    setSummary({
      totalDeductions,
      totalClaimed,
      totalApproved,
      deductionRate: totalClaimed > 0 ? (totalDeductions / totalClaimed) * 100 : 0,
      highDeductionCount,
      avgDeduction: reportData.length > 0 ? totalDeductions / reportData.length : 0,
      totalClaims: reportData.length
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

    // Severity filter
    if (severityFilter !== 'ALL') {
      filtered = filtered.filter(item => {
        const claimed = Number(item.claimed_amount) || 0;
        const deduction = Number(item.deduction_amount) || 0;
        if (claimed === 0) return false;

        const deductionPercent = (deduction / claimed) * 100;
        
        if (severityFilter === 'LOW') return deductionPercent <= 10;
        if (severityFilter === 'MEDIUM') return deductionPercent > 10 && deductionPercent <= 20;
        if (severityFilter === 'HIGH') return deductionPercent > 20 && deductionPercent <= 30;
        if (severityFilter === 'CRITICAL') return deductionPercent > 30;
        
        return true;
      });
    }

    // Sorting
    filtered.sort((a, b) => {
      const aVal = Number(a[sortConfig.key]) || 0;
      const bVal = Number(b[sortConfig.key]) || 0;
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

  const getDeductionSeverity = (deductionAmount, claimedAmount) => {
    const claimed = Number(claimedAmount) || 0;
    const deduction = Number(deductionAmount) || 0;

    if (claimed === 0) return { label: 'N/A', color: 'gray' };

    const percentage = (deduction / claimed) * 100;
    if (percentage > 30) return { label: 'Critical', color: 'red' };
    if (percentage > 20) return { label: 'High', color: 'orange' };
    if (percentage > 10) return { label: 'Medium', color: 'blue' };
    return { label: 'Low', color: 'green' };
  };

  const handleExport = () => {
    try {
      const headers = ['Claim ID', 'Reference No', 'Patient Name', 'Claimed Amount', 'Approved Amount', 'Deduction Amount', 'Deduction %', 'Status', 'Severity'];
      const csvData = filteredData.map(item => {
        const claimed = Number(item.claimed_amount) || 0;
        const deduction = Number(item.deduction_amount) || 0;
        const deductionPercent = claimed > 0 ? ((deduction / claimed) * 100).toFixed(1) : '0.0';
        const severity = getDeductionSeverity(deduction, claimed).label;

        return [
          item.claim_id || '',
          item.claim_reference_no || '',
          item.patient_name || '',
          claimed,
          Number(item.approved_amount) || 0,
          deduction,
          `${deductionPercent}%`,
          item.status || '',
          severity
        ];
      });

      const csv = [headers, ...csvData].map(row => row.join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `deduction-analysis-${new Date().toISOString().split('T')[0]}.csv`;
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
    setSeverityFilter('ALL');
    setPage(0);
    fetchData();
  };

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="400px">
        <Spinner size="xl" thickness="4px" color="red.500" />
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

  // Get top 5 deductions for summary
  const topDeductions = [...filteredData]
    .filter(item => Number(item.deduction_amount) > 0)
    .sort((a, b) => (Number(b.deduction_amount) || 0) - (Number(a.deduction_amount) || 0))
    .slice(0, 5);

  return (
    <Box maxW="1400px" mx="auto" py={6} px={4}>
      {/* Header */}
      <Flex justify="space-between" align="center" mb={6}>
        <Box>
          <Heading size="lg" mb={1}>Deduction Analysis Report</Heading>
          <Text fontSize="sm" color={textColor}>
            Claims with deductions ({data.length} records)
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
              colorScheme="red"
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
              <StatLabel color={textColor}>Total Deductions</StatLabel>
              <StatNumber fontSize="2xl" color="red.600">
                {formatCurrency(summary.totalDeductions)}
              </StatNumber>
              <StatHelpText>
                From {summary.totalClaims} claims
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color={textColor}>Avg. Deduction</StatLabel>
              <StatNumber fontSize="2xl" color="orange.600">
                {formatCurrency(summary.avgDeduction)}
              </StatNumber>
              <StatHelpText>
                Per claim
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color={textColor}>Deduction Rate</StatLabel>
              <StatNumber fontSize="2xl" color="purple.600">
                {summary.deductionRate.toFixed(1)}%
              </StatNumber>
              <StatHelpText>
                Of claimed amount
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color={textColor}>High Risk Cases</StatLabel>
              <StatNumber fontSize="2xl" color="red.600">
                {summary.highDeductionCount}
              </StatNumber>
              <StatHelpText>
                &gt;20% deduction
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Top Deductions Mini List */}
      {topDeductions.length > 0 && (
        <Card mb={6}>
          <CardBody>
            <Text fontWeight="bold" mb={3}>Top 5 Deductions</Text>
            <VStack spacing={3} align="stretch">
              {topDeductions.map((item, index) => {
                const severity = getDeductionSeverity(item.deduction_amount, item.claimed_amount);
                return (
                  <Flex key={item.claim_id} justify="space-between" align="center">
                    <HStack spacing={3}>
                      <Badge colorScheme={severity.color} borderRadius="full" px={2}>
                        #{index + 1}
                      </Badge>
                      <Box>
                        <Text fontSize="sm" fontWeight="medium">{item.claim_reference_no}</Text>
                        <Text fontSize="xs" color={textColor}>{item.patient_name}</Text>
                      </Box>
                    </HStack>
                    <Text fontWeight="bold" color="red.500">
                      {formatCurrency(item.deduction_amount)}
                    </Text>
                  </Flex>
                );
              })}
            </VStack>
          </CardBody>
        </Card>
      )}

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
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              bg={useColorModeValue('white', 'gray.600')}
            >
              <option value="ALL">All Severities</option>
              <option value="LOW">Low (≤10%)</option>
              <option value="MEDIUM">Medium (10-20%)</option>
              <option value="HIGH">High (20-30%)</option>
              <option value="CRITICAL">Critical (&gt;30%)</option>
            </Select>

            <Menu>
              <MenuButton as={Button} rightIcon={<ChevronDownIcon />} variant="outline" w="full">
                Sort: {sortConfig.key} ({sortConfig.direction})
              </MenuButton>
              <Portal>
                <MenuList>
                  <MenuItem onClick={() => handleSort('deduction_amount')}>Deduction Amount</MenuItem>
                  <MenuItem onClick={() => handleSort('claimed_amount')}>Claimed Amount</MenuItem>
                  <MenuItem onClick={() => handleSort('approved_amount')}>Approved Amount</MenuItem>
                  <MenuItem onClick={() => handleSort('claim_id')}>Claim ID</MenuItem>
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
          <Thead bg="red.500">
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
              <Th color="white" isNumeric cursor="pointer" onClick={() => handleSort('approved_amount')}>
                Approved ($)
              </Th>
              <Th color="white" isNumeric cursor="pointer" onClick={() => handleSort('deduction_amount')}>
                Deduction ($)
              </Th>
              <Th color="white">Deduction %</Th>
              <Th color="white">Severity</Th>
              <Th color="white">Status</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentData.length > 0 ? (
              currentData.map((row) => {
                const claimed = Number(row.claimed_amount) || 0;
                const deduction = Number(row.deduction_amount) || 0;
                const deductionPercent = claimed > 0 ? ((deduction / claimed) * 100).toFixed(1) : '0.0';
                const severity = getDeductionSeverity(deduction, claimed);

                return (
                  <Tr key={row.claim_id} _hover={{ bg: hoverBgColor }}>
                    <Td fontWeight="medium">{row.claim_id}</Td>
                    <Td>
                      <HStack spacing={2}>
                        <Icon as={FileTextIcon} color="red.500" boxSize={4} />
                        <Text>{row.claim_reference_no}</Text>
                      </HStack>
                    </Td>
                    <Td>{row.patient_name || '-'}</Td>
                    <Td isNumeric>{formatCurrency(claimed)}</Td>
                    <Td isNumeric color="green.600" fontWeight="medium">
                      {formatCurrency(row.approved_amount)}
                    </Td>
                    <Td isNumeric fontWeight="bold" color="red.500">
                      {formatCurrency(deduction)}
                    </Td>
                    <Td>
                      <HStack spacing={2} width="120px">
                        <Progress
                          value={Math.min(parseFloat(deductionPercent), 100)}
                          colorScheme={severity.color}
                          size="sm"
                          width="60px"
                          borderRadius="full"
                        />
                        <Text fontSize="sm">{deductionPercent}%</Text>
                      </HStack>
                    </Td>
                    <Td>
                      <Badge colorScheme={severity.color}>
                        {severity.label}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge colorScheme={row.status === 'REJECTED' ? 'red' : row.status === 'APPROVED' ? 'green' : 'yellow'}>
                        {row.status || 'UNKNOWN'}
                      </Badge>
                    </Td>
                  </Tr>
                );
              })
            ) : (
              <Tr>
                <Td colSpan={9} textAlign="center" py={8}>
                  <VStack spacing={2}>
                    <Icon as={DeductionIcon} boxSize={10} color={textColor} />
                    <Text color={textColor}>No deduction records found</Text>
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

export default DeductionAnalysisReport;