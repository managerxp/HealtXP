import React, { useState, useEffect } from 'react';
import {
  Box, Container, Heading, Table, Thead, Tbody, Tr, Th, Td,
  Text, Flex, VStack, HStack, Input, InputGroup, InputLeftElement,
  Select, IconButton, Tooltip, useToast, Spinner, SimpleGrid, Center
} from '@chakra-ui/react';
import { FiSearch, FiFilter, FiRefreshCw, FiCopy, FiDownload, FiEye } from 'react-icons/fi';
import { format } from 'date-fns';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

// Helper functions for flat ledger colors
const getTypeColors = (type) => {
  switch (type?.toLowerCase()) {
    case 'advance': return { bg: '#F0EEFE', color: '#111111' };
    case 'partial': return { bg: '#fff7ed', color: '#C2410C' };
    case 'full': return { bg: '#f0fdf4', color: '#166534' };
    case 'refund': return { bg: '#fef2f2', color: '#B91C1C' };
    default: return { bg: '#f5f7fa', color: '#5f6b7a' };
  }
};

const getModeColors = (mode) => {
  switch (mode?.toLowerCase()) {
    case 'cash': return { bg: '#f0fdf4', color: '#166534' };
    case 'card': return { bg: '#F0EEFE', color: '#111111' };
    case 'upi': return { bg: '#f5f3ff', color: '#4A3FD1' };
    case 'netbanking':
    case 'bank_transfer': return { bg: '#ecfeff', color: '#0891b2' };
    case 'cheque': return { bg: '#fff7ed', color: '#C2410C' };
    case 'insurance': return { bg: '#fdf2f8', color: '#db2777' };
    default: return { bg: '#f5f7fa', color: '#5f6b7a' };
  }
};

const PaymentsDashboard = () => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterMode, setFilterMode] = useState('all');
  const toast = useToast();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BaseUrl}/invoice-payments?hospital_id=${hospitalId}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        const safePayments = data.data.map(payment => ({
          ...payment,
          patient_name: payment.patient_name || 'Unknown Patient',
          payment_reference: payment.payment_reference || 'N/A',
          received_by_name: payment.received_by_name || 'Unknown',
          payment_type: payment.payment_type || 'full',
          payment_mode: payment.payment_mode || 'Cash',
          currency: payment.currency || 'INR',
          amount: payment.amount || 0,
          patient_id: payment.patient_id || 'N/A',
          payment_id: payment.id || payment.payment_id || 'N/A',
          received_at: payment.received_at || new Date().toISOString(),
        }));
        setPayments(safePayments);
      } else {
        throw new Error('Failed to fetch payments');
      }
    } catch (err) {
      setError(err.message);
      toast({
        title: 'Error fetching payments',
        description: err.message,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    try {
      if (!dateString) return 'N/A';
      return format(new Date(dateString), 'dd MMM yyyy, HH:mm');
    } catch {
      return dateString || 'N/A';
    }
  };

  const formatCurrency = (amount, currency) => {
    try {
      const numAmount = parseFloat(amount) || 0;
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currency || 'INR',
        minimumFractionDigits: 2,
      }).format(numAmount);
    } catch {
      return `₹${parseFloat(amount || 0).toFixed(2)}`;
    }
  };

  const filteredPayments = payments.filter(payment => {
    const patientName = payment?.patient_name?.toLowerCase() || '';
    const reference = payment?.payment_reference?.toLowerCase() || '';
    const receiverName = payment?.received_by_name?.toLowerCase() || '';
    const searchLower = searchTerm?.toLowerCase() || '';

    const matchesSearch = 
      patientName.includes(searchLower) ||
      reference.includes(searchLower) ||
      receiverName.includes(searchLower);
    
    const matchesType = filterType === 'all' || payment?.payment_type === filterType;
    const matchesMode = filterMode === 'all' || payment?.payment_mode === filterMode;
    
    return matchesSearch && matchesType && matchesMode;
  });

  const totalAmount = filteredPayments.reduce((sum, payment) => 
    sum + parseFloat(payment?.amount || 0), 0
  );

  const copyToClipboard = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast({
      title: 'Copied to clipboard',
      status: 'success',
      duration: 2000,
      isClosable: true,
    });
  };

  if (loading && payments.length === 0) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <VStack spacing={4}>
          <Spinner size="xl" color="#111111" thickness="4px" />
          <Text color="var(--hx-muted)" fontSize="13px">Loading ledger...</Text>
        </VStack>
      </Flex>
    );
  }

  if (error && payments.length === 0) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <Box bg="white" border="1px solid #fed7d7" bg="#fef2f2" borderRadius="8px" p="20px" maxW="400px" textAlign="center">
          <Text fontSize="14px" fontWeight="600" color="#B91C1C" mb="4px">Error Loading Payments</Text>
          <Text fontSize="13px" color="var(--hx-ink-2)">{error}. Please try refreshing the page.</Text>
        </Box>
      </Flex>
    );
  }

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        <VStack spacing="16px" align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #EFEFEF">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#F0EEFE" p="8px" borderRadius="6px"><FiDownload size={16} color="#111111" /></Box>
                <Heading fontSize="18px" fontWeight="600" color="#161616">Payments Ledger</Heading>
              </Flex>
              <Text fontSize="13px" color="var(--hx-muted)">Manage and monitor all financial transactions</Text>
            </Box>
            <Flex bg="#f0fdf4" borderRadius="6px" px="10px" py="6px" align="center">
              <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">{filteredPayments.length} Entries</Text>
            </Flex>
          </Flex>

          {/* Stats Cards */}
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing="12px" mb="8px">
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #111111" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Total Payments</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{filteredPayments.length}</Text>
              <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">{payments.length} total records</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #166534" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Total Amount</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{formatCurrency(totalAmount, 'INR')}</Text>
              <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">All filtered payments</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #4A3FD1" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Average Payment</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">
                {filteredPayments.length > 0 ? formatCurrency(totalAmount / filteredPayments.length, 'INR') : formatCurrency(0, 'INR')}
              </Text>
              <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">Per transaction</Text>
            </Box>
          </SimpleGrid>

          {/* Filters and Search */}
          <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #EFEFEF" borderRadius="8px" px="14px" py="10px" flexWrap="wrap">
            <InputGroup size="sm" flex="1" minW="200px">
              <InputLeftElement pointerEvents="none"><FiSearch size={12} color="#b0b8c4" /></InputLeftElement>
              <Input
                placeholder="Search patient, reference, or receiver..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                variant="unstyled"
                fontSize="14px"
                color="#161616"
                _placeholder={{ color: "#b0b8c4" }}
              />
            </InputGroup>

            <Select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              size="sm"
              bg="white"
              borderColor="#EFEFEF"
              borderRadius="6px"
              fontSize="13px"
              width="140px"
              _hover={{ borderColor: "#d0d5dd" }}
              _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
            >
              <option value="all">All Types</option>
              <option value="advance">Advance</option>
              <option value="partial">Partial</option>
              <option value="full">Full Payment</option>
              <option value="refund">Refund</option>
            </Select>

            <Select
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value)}
              size="sm"
              bg="white"
              borderColor="#EFEFEF"
              borderRadius="6px"
              fontSize="13px"
              width="140px"
              _hover={{ borderColor: "#d0d5dd" }}
              _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
            >
              <option value="all">All Modes</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="UPI">UPI</option>
              <option value="NetBanking">Net Banking</option>
              <option value="Cheque">Cheque</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </Select>

            <Tooltip label="Refresh data" placement="top">
              <IconButton
                icon={<FiRefreshCw size={12} />}
                onClick={fetchPayments}
                isLoading={loading}
                variant="outline"
                borderColor="#EFEFEF"
                color="#5f6b7a"
                borderRadius="6px"
                size="sm"
                h="30px"
                w="30px"
                _hover={{ bg: "#F1F1F1" }}
                aria-label="Refresh"
              />
            </Tooltip>
          </Flex>

          {/* Ledger Table */}
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
            <Box overflowX="auto">
              <Table variant="simple" size="sm">
                <Thead bg="#fafbfc">
                  <Tr>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Txn ID</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Patient</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Amount</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Type</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Mode</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Reference</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Received By</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Date & Time</Th>
                    <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {filteredPayments.length > 0 ? (
                    filteredPayments.map((payment) => {
                      const tColors = getTypeColors(payment.payment_type);
                      const mColors = getModeColors(payment.payment_mode);
                      return (
                        <Tr key={payment.id || payment.payment_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                          <Td fontSize="13px" fontWeight="600" color="var(--hx-ink)">#{payment.id || payment.payment_id || 'N/A'}</Td>
                          <Td>
                            <Text fontSize="13px" color="var(--hx-ink)">{payment.patient_name || 'Unknown Patient'}</Text>
                            <Text fontSize="13px" color="var(--hx-placeholder)">PID: {payment.patient_id || 'N/A'}</Text>
                          </Td>
                          <Td fontSize="13px" fontWeight="700" color="#166534" textAlign="right">
                            {formatCurrency(payment.amount, payment.currency)}
                          </Td>
                          <Td>
                            <Flex bg={tColors.bg} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="500" color={tColors.color} textTransform="capitalize">{payment.payment_type || 'full'}</Text>
                            </Flex>
                          </Td>
                          <Td>
                            <Flex bg={mColors.bg} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="500" color={mColors.color}>{payment.payment_mode || 'Cash'}</Text>
                            </Flex>
                          </Td>
                          <Td>
                            <HStack spacing="4px">
                              <Text fontSize="13px" color="var(--hx-ink-2)" fontFamily="monospace">
                                {payment.payment_reference || 'N/A'}
                              </Text>
                              {payment.payment_reference && payment.payment_reference !== 'N/A' && (
                                <IconButton
                                  icon={<FiCopy size={10} />}
                                  size="xs"
                                  w="20px"
                                  h="20px"
                                  minW="20px"
                                  variant="ghost"
                                  color="#b0b8c4"
                                  borderRadius="4px"
                                  _hover={{ bg: "#F0EEFE", color: "#111111" }}
                                  onClick={() => copyToClipboard(payment.payment_reference)}
                                  aria-label="Copy reference"
                                />
                              )}
                            </HStack>
                          </Td>
                          <Td fontSize="13px" color="var(--hx-ink)">{payment.received_by_name || 'Unknown'}</Td>
                          <Td>
                            <Text fontSize="13px" color="var(--hx-ink-2)">{formatDate(payment.received_at)}</Text>
                          </Td>
                          <Td>
                            <HStack spacing="2px" justify="flex-end">
                              <Tooltip label="View details" placement="top">
                                <IconButton
                                  icon={<FiEye size={11} />}
                                  size="sm"
                                  w="28px"
                                  h="28px"
                                  minW="28px"
                                  variant="ghost"
                                  color="#6B6B75"
                                  borderRadius="6px"
                                  _hover={{ bg: "#F0EEFE", color: "#111111" }}
                                  aria-label="View details"
                                />
                              </Tooltip>
                              <Tooltip label="Download receipt" placement="top">
                                <IconButton
                                  icon={<FiDownload size={11} />}
                                  size="sm"
                                  w="28px"
                                  h="28px"
                                  minW="28px"
                                  variant="ghost"
                                  color="#6B6B75"
                                  borderRadius="6px"
                                  _hover={{ bg: "#EAF9E7", color: "#166534" }}
                                  aria-label="Download receipt"
                                />
                              </Tooltip>
                            </HStack>
                          </Td>
                        </Tr>
                      );
                    })
                  ) : (
                    <Tr>
                      <Td colSpan={9} textAlign="center" py="40px">
                        <VStack spacing="8px">
                          <FiDownload size={24} color="#b0b8c4" />
                          <Text fontSize="13px" color="#6B6B75" fontWeight="500">No payments found</Text>
                          {searchTerm || filterType !== 'all' || filterMode !== 'all' ? (
                            <Text fontSize="13px" color="var(--hx-placeholder)">Try adjusting your filters</Text>
                          ) : null}
                        </VStack>
                      </Td>
                    </Tr>
                  )}
                </Tbody>
              </Table>
            </Box>
            
            <Flex justify="flex-end" p="12px 16px" bg="#fafbfc" borderTop="1px solid #EFEFEF">
              <HStack spacing="24px">
                <Text fontSize="13px" color="var(--hx-muted)">Total Records: <strong style={{color: "var(--hx-ink)"}}>{payments.length}</strong></Text>
                <Text fontSize="13px" color="var(--hx-muted)">Filtered: <strong style={{color: "var(--hx-ink)"}}>{filteredPayments.length}</strong></Text>
                <Text fontSize="13px" color="var(--hx-muted)">Sum: <strong style={{color: "var(--hxp-green-ink)"}}>{formatCurrency(totalAmount, 'INR')}</strong></Text>
              </HStack>
            </Flex>
          </Box>

          <Box textAlign="center" pt="8px">
            <Text fontSize="13px" color="var(--hx-placeholder)">
              Last updated: {new Date().toLocaleTimeString()}, Displaying {filteredPayments.length} of {payments.length} records
            </Text>
          </Box>
        </VStack>
      </Container>
    </Box>
  );
};

export default PaymentsDashboard;