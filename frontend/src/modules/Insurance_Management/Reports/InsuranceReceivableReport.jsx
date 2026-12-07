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
    CheckCircleIcon,
    CloseIcon as ChakraCloseIcon
} from '@chakra-ui/icons';

import { InsuranceReportsAPI } from "../../../utils/api";
import { formatCurrency, formatDate } from '../../../utils/formatters';

// Custom Icons
const ReceiptIcon = (props) => (
    <Icon viewBox="0 0 24 24" {...props}>
        <path fill="currentColor" d="M20 2H4c-1.1 0-2 .9-2 2v16l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12z" />
    </Icon>
);

const MoneyIcon = (props) => (
    <Icon viewBox="0 0 24 24" {...props}>
        <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1.5 15h-3v-1.5h3V17zm0-2.5h-3V9h3v5.5z" />
    </Icon>
);

const InsuranceReceivableReport = () => {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [data, setData] = useState([]);
    const [filteredData, setFilteredData] = useState([]);
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [sortConfig, setSortConfig] = useState({ key: 'pending_amount', direction: 'desc' });

    const toast = useToast();

    // Color mode values
    const cardBgColor = useColorModeValue('white', 'gray.700');
    const textColor = useColorModeValue('gray.600', 'gray.400');
    const hoverBgColor = useColorModeValue('gray.50', 'gray.600');

    const [summary, setSummary] = useState({
        totalReceivable: 0,
        totalApproved: 0,
        totalReceived: 0,
        pendingCount: 0,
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
            const response = await InsuranceReportsAPI.getReceivableReport();
            if (response.data?.success) {
                const reportData = response.data.data || [];
                setData(reportData);
                calculateSummary(reportData);
            } else {
                setData([]);
                calculateSummary([]);
            }
        } catch (err) {
            setError('Failed to load receivable report');
            console.error('Error fetching data:', err);
        } finally {
            setLoading(false);
        }
    };

    const calculateSummary = (reportData) => {
        const summary = reportData.reduce(
            (acc, item) => {
                const approved = Number(item.approved_amount || 0);
                const received = Number(item.payment_received_amount || 0);
                const pending = Number(item.pending_amount || 0);
                
                return {
                    totalReceivable: acc.totalReceivable + pending,
                    totalApproved: acc.totalApproved + approved,
                    totalReceived: acc.totalReceived + received,
                    pendingCount: acc.pendingCount + (pending > 0 ? 1 : 0),
                };
            },
            { totalReceivable: 0, totalApproved: 0, totalReceived: 0, pendingCount: 0 }
        );

        setSummary(summary);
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
            if (sortConfig.key === 'pending_amount') {
                const aPending = Number(a.pending_amount) || 0;
                const bPending = Number(b.pending_amount) || 0;
                return sortConfig.direction === 'asc' ? aPending - bPending : bPending - aPending;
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

    const getStatusBadge = (status) => {
        const statusConfig = {
            PAID: { color: 'green', label: 'Paid' },
            PARTIALLY_PAID: { color: 'orange', label: 'Partially Paid' },
            PENDING: { color: 'yellow', label: 'Pending' },
            APPROVED: { color: 'blue', label: 'Approved' },
            REJECTED: { color: 'red', label: 'Rejected' }
        };

        const config = statusConfig[status] || { color: 'gray', label: status || 'Unknown' };

        return (
            <Badge colorScheme={config.color} px={2} py={1} borderRadius="full">
                {config.label}
            </Badge>
        );
    };

    const handleExport = () => {
        try {
            const headers = ['Claim ID', 'Reference No', 'Patient Name', 'Claimed Amount', 'Approved Amount', 'Received Amount', 'Pending Amount', 'Status', 'Payment Date'];
            const csvData = filteredData.map(item => [
                item.claim_id || '',
                item.claim_reference_no || '',
                item.patient_name || '',
                Number(item.claimed_amount) || 0,
                Number(item.approved_amount) || 0,
                Number(item.payment_received_amount) || 0,
                Number(item.pending_amount) || 0,
                item.status || '',
                item.payment_date ? formatDate(item.payment_date) : ''
            ]);

            const csv = [headers, ...csvData].map(row => row.join(',')).join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `receivable-report-${new Date().toISOString().split('T')[0]}.csv`;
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
                <Spinner size="xl" thickness="4px" color="blue.500" />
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
                    <Heading size="lg" mb={1}>Insurance Receivable Report</Heading>
                    <Text fontSize="sm" color={textColor}>
                        Track insurance payments and receivables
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
                            colorScheme="blue"
                            size="md"
                        />
                    </Tooltip>
                </HStack>
            </Flex>

            {/* Summary Cards - Based on actual data */}
            <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} mb={6}>
                <Card>
                    <CardBody>
                        <Stat>
                            <StatLabel color={textColor}>Total Receivable</StatLabel>
                            <StatNumber fontSize="2xl" color="blue.600">
                                {formatCurrency(summary.totalReceivable)}
                            </StatNumber>
                            <StatHelpText>
                                {summary.pendingCount} pending claims
                            </StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>

                <Card>
                    <CardBody>
                        <Stat>
                            <StatLabel color={textColor}>Total Approved</StatLabel>
                            <StatNumber fontSize="2xl" color="green.600">
                                {formatCurrency(summary.totalApproved)}
                            </StatNumber>
                        </Stat>
                    </CardBody>
                </Card>

                <Card>
                    <CardBody>
                        <Stat>
                            <StatLabel color={textColor}>Total Received</StatLabel>
                            <StatNumber fontSize="2xl" color="purple.600">
                                {formatCurrency(summary.totalReceived)}
                            </StatNumber>
                        </Stat>
                    </CardBody>
                </Card>

                <Card>
                    <CardBody>
                        <Stat>
                            <StatLabel color={textColor}>Collection Rate</StatLabel>
                            <StatNumber fontSize="2xl" color={summary.totalApproved > 0 ? 'green.600' : 'gray.600'}>
                                {summary.totalApproved > 0 
                                    ? ((summary.totalReceived / summary.totalApproved) * 100).toFixed(1) 
                                    : '0'}%
                            </StatNumber>
                        </Stat>
                    </CardBody>
                </Card>
            </SimpleGrid>

            {/* Filters - Simplified */}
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
                            <option value="PAID">Paid</option>
                            <option value="PARTIALLY_PAID">Partially Paid</option>
                            <option value="PENDING">Pending</option>
                            <option value="APPROVED">Approved</option>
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
                                    <MenuItem onClick={() => handleSort('approved_amount')}>Approved Amount</MenuItem>
                                    <MenuItem onClick={() => handleSort('payment_received_amount')}>Received Amount</MenuItem>
                                    <MenuItem onClick={() => handleSort('pending_amount')}>Pending Amount</MenuItem>
                                    <MenuItem onClick={() => handleSort('status')}>Status</MenuItem>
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

            {/* Table - Showing actual data from API */}
            <Box overflowX="auto" borderRadius="lg" borderWidth="1px">
                <Table variant="simple">
                    <Thead bg="blue.500">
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
                            <Th color="white" isNumeric cursor="pointer" onClick={() => handleSort('payment_received_amount')}>
                                Received ($)
                            </Th>
                            <Th color="white" isNumeric cursor="pointer" onClick={() => handleSort('pending_amount')}>
                                Pending ($)
                            </Th>
                            <Th color="white">Status</Th>
                            <Th color="white">Payment Date</Th>
                        </Tr>
                    </Thead>
                    <Tbody>
                        {currentData.length > 0 ? (
                            currentData.map((row) => (
                                <Tr key={row.claim_id} _hover={{ bg: hoverBgColor }}>
                                    <Td fontWeight="medium">{row.claim_id}</Td>
                                    <Td>
                                        <HStack spacing={2}>
                                            <Icon as={ReceiptIcon} color="blue.500" boxSize={4} />
                                            <Text>{row.claim_reference_no}</Text>
                                        </HStack>
                                    </Td>
                                    <Td>{row.patient_name || '-'}</Td>
                                    <Td isNumeric>{formatCurrency(row.claimed_amount)}</Td>
                                    <Td isNumeric color="green.600" fontWeight="medium">
                                        {formatCurrency(row.approved_amount)}
                                    </Td>
                                    <Td isNumeric>{formatCurrency(row.payment_received_amount)}</Td>
                                    <Td isNumeric>
                                        <Text 
                                            fontWeight="bold" 
                                            color={Number(row.pending_amount) > 0 ? 'red.500' : 'green.500'}
                                        >
                                            {formatCurrency(row.pending_amount)}
                                        </Text>
                                    </Td>
                                    <Td>{getStatusBadge(row.status)}</Td>
                                    <Td>{row.payment_date ? formatDate(row.payment_date) : '-'}</Td>
                                </Tr>
                            ))
                        ) : (
                            <Tr>
                                <Td colSpan={9} textAlign="center" py={8}>
                                    <VStack spacing={2}>
                                        <Icon as={MoneyIcon} boxSize={10} color={textColor} />
                                        <Text color={textColor}>No receivable records found</Text>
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

export default InsuranceReceivableReport;