import React, { useState, useEffect } from 'react';
import {
  Box, Container, VStack, HStack, Heading, Text, Flex, SimpleGrid,
  Select, Input, Button, Badge, Spinner, useToast, Table, Thead, Tbody,
  Tr, Th, Td, TableContainer, Progress, Icon, Tooltip
} from '@chakra-ui/react';
import axios from 'axios';
import { FiTrendingUp, FiDollarSign, FiFileText, FiCheckCircle, FiClock, FiCalendar } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';

const BaseUrl = import.meta.env.VITE_API_URL;

const BillingDashboard = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const toast = useToast();
  
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  const fetchStats = async (sDate = null, eDate = null) => {
    setLoading(true);
    try {
      const params = { hospital_id: hospitalId };
      if (sDate) params.start_date = sDate;
      if (eDate) params.end_date = eDate;

      const response = await axios.get(`${BaseUrl}/new-billing/invoice-statistics`, { params });
      
      if (response.data.success) {
        setStats(response.data.data);
      } else {
        throw new Error(response.data.message || 'Failed to fetch statistics');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch billing statistics',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hospitalId) fetchStats();
  }, [hospitalId]);

  const handleQuickFilter = (filter) => {
    setActiveFilter(filter);
    const today = new Date();
    let sDate = null;
    let eDate = null;

    if (filter === 'today') {
      sDate = today.toISOString().split('T')[0];
      eDate = today.toISOString().split('T')[0];
    } else if (filter === 'month') {
      sDate = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
      eDate = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().split('T')[0];
    } else if (filter === 'year') {
      sDate = new Date(today.getFullYear(), 0, 1).toISOString().split('T')[0];
      eDate = new Date(today.getFullYear(), 11, 31).toISOString().split('T')[0];
    }

    setStartDate(sDate || '');
    setEndDate(eDate || '');
    fetchStats(sDate, eDate);
  };

  const handleCustomFilter = () => {
    setActiveFilter('custom');
    if (startDate && endDate) {
      fetchStats(startDate, endDate);
    } else {
      toast({ title: 'Validation Error', description: 'Please select both start and end dates.', status: 'warning', duration: 2000 });
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(amount || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // Sort daily summary ascending by date for the chart
  const sortedDailySummary = stats?.daily_summary ? [...stats.daily_summary].sort((a, b) => new Date(a.date) - new Date(b.date)) : [];

  if (loading && !stats) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F8FAFC">
        <VStack spacing={4}>
          <Spinner size="xl" color="#1a73e8" thickness="4px" />
          <Text color="#7f8c9b" fontSize="12px">Loading dashboard...</Text>
        </VStack>
      </Flex>
    );
  }

  const summary = stats?.summary || {};

  return (
    <Box bg="#F8FAFC" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        <VStack spacing="16px" align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #e8ecf1" wrap="wrap" gap="12px">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#e8f0fe" p="8px" borderRadius="6px"><FiTrendingUp size={16} color="#1a73e8" /></Box>
                <Heading fontSize="18px" fontWeight="600" color="#2c3e50">Billing & Revenue Dashboard</Heading>
              </Flex>
              <Text fontSize="12px" color="#7f8c9b">Monitor financial performance and invoice statistics</Text>
            </Box>

            {/* Filters */}
            <HStack spacing="8px" flexWrap="wrap">
              <HStack spacing="4px">
                <Button size="xs" h="28px" px="10px" variant={activeFilter === 'today' ? 'solid' : 'outline'} bg={activeFilter === 'today' ? '#1a73e8' : 'white'} color={activeFilter === 'today' ? 'white' : '#5f6b7a'} borderColor={activeFilter === 'today' ? '#1a73e8' : '#e8ecf1'} borderRadius="6px" fontSize="11px" onClick={() => handleQuickFilter('today')}>Today</Button>
                <Button size="xs" h="28px" px="10px" variant={activeFilter === 'month' ? 'solid' : 'outline'} bg={activeFilter === 'month' ? '#1a73e8' : 'white'} color={activeFilter === 'month' ? 'white' : '#5f6b7a'} borderColor={activeFilter === 'month' ? '#1a73e8' : '#e8ecf1'} borderRadius="6px" fontSize="11px" onClick={() => handleQuickFilter('month')}>This Month</Button>
                <Button size="xs" h="28px" px="10px" variant={activeFilter === 'year' ? 'solid' : 'outline'} bg={activeFilter === 'year' ? '#1a73e8' : 'white'} color={activeFilter === 'year' ? 'white' : '#5f6b7a'} borderColor={activeFilter === 'year' ? '#1a73e8' : '#e8ecf1'} borderRadius="6px" fontSize="11px" onClick={() => handleQuickFilter('year')}>This Year</Button>
                <Button size="xs" h="28px" px="10px" variant={activeFilter === 'all' ? 'solid' : 'outline'} bg={activeFilter === 'all' ? '#1a73e8' : 'white'} color={activeFilter === 'all' ? 'white' : '#5f6b7a'} borderColor={activeFilter === 'all' ? '#1a73e8' : '#e8ecf1'} borderRadius="6px" fontSize="11px" onClick={() => handleQuickFilter('all')}>All Time</Button>
              </HStack>
              <HStack spacing="4px">
                <Input type="date" size="xs" w="130px" borderColor="#e8ecf1" borderRadius="6px" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                <Text fontSize="10px" color="#7f8c9b">to</Text>
                <Input type="date" size="xs" w="130px" borderColor="#e8ecf1" borderRadius="6px" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                <Button size="xs" h="28px" px="10px" bg="#0d9488" color="white" borderRadius="6px" fontSize="11px" onClick={handleCustomFilter} _hover={{ bg: '#0f766e' }}>Apply</Button>
              </HStack>
            </HStack>
          </Flex>

          {/* KPI Cards */}
          <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing="12px" mb="8px">
            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #1a73e8" borderRadius="8px" p="14px">
              <HStack justify="space-between">
                <Box>
                  <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Billed</Text>
                  <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{formatCurrency(summary.total_billed_amount)}</Text>
                  <Text fontSize="11px" color="#b0b8c4" mt="2px">{summary.total_invoices} Invoices</Text>
                </Box>
                <Box bg="#e8f0fe" p="8px" borderRadius="6px"><FiFileText size={16} color="#1a73e8" /></Box>
              </HStack>
            </Box>
            
            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #0d9488" borderRadius="8px" p="14px">
              <HStack justify="space-between">
                <Box>
                  <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Collected</Text>
                  <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{formatCurrency(summary.total_paid_amount)}</Text>
                  <Text fontSize="11px" color="#b0b8c4" mt="2px">{summary.paid_invoices} Paid Invoices</Text>
                </Box>
                <Box bg="#f0fdf4" p="8px" borderRadius="6px"><FiCheckCircle size={16} color="#0d9488" /></Box>
              </HStack>
            </Box>

            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #dc2626" borderRadius="8px" p="14px">
              <HStack justify="space-between">
                <Box>
                  <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Outstanding</Text>
                  <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{formatCurrency(summary.total_unpaid_amount)}</Text>
                  <Text fontSize="11px" color="#b0b8c4" mt="2px">{summary.unpaid_invoices} Unpaid Invoices</Text>
                </Box>
                <Box bg="#fef2f2" p="8px" borderRadius="6px"><FiClock size={16} color="#dc2626" /></Box>
              </HStack>
            </Box>

            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #7c3aed" borderRadius="8px" p="14px">
              <HStack justify="space-between">
                <Box>
                  <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Collection Efficiency</Text>
                  <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{summary.collection_efficiency?.toFixed(2)}%</Text>
                  <Text fontSize="11px" color="#b0b8c4" mt="2px">Avg: {formatCurrency(summary.avg_invoice_amount)}</Text>
                </Box>
                <Box bg="#f5f3ff" p="8px" borderRadius="6px"><FiTrendingUp size={16} color="#7c3aed" /></Box>
              </HStack>
            </Box>
          </SimpleGrid>

          {/* Chart and Payment Modes */}
          <SimpleGrid columns={{ base: 1, lg: 3 }} spacing="16px" mb="8px">
            {/* Daily Trend Chart */}
            <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="16px" gridColumn={{ base: '1', lg: 'span 2' }}>
              <Flex justify="space-between" align="center" mb="16px">
                <Text fontSize="13px" fontWeight="600" color="#2c3e50">Daily Billing vs Payments</Text>
                <HStack spacing="12px">
                  <HStack spacing="4px"><Box w="8px" h="8px" bg="#1a73e8" borderRadius="2px"></Box><Text fontSize="11px" color="#7f8c9b">Billed</Text></HStack>
                  <HStack spacing="4px"><Box w="8px" h="8px" bg="#0d9488" borderRadius="2px"></Box><Text fontSize="11px" color="#7f8c9b">Collected</Text></HStack>
                </HStack>
              </Flex>
              <Box h="300px" w="100%">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sortedDailySummary} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorBilled" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1a73e8" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#1a73e8" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorPaid" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#0d9488" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#7f8c9b' }} tickFormatter={(date) => new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} />
                    <YAxis tick={{ fontSize: 10, fill: '#7f8c9b' }} tickFormatter={(val) => `₹${val > 999 ? `${(val/1000).toFixed(0)}k` : val}`} />
                    <RechartsTooltip contentStyle={{ borderRadius: '6px', border: '1px solid #e8ecf1', fontSize: '12px', boxShadow: 'md' }} formatter={(value) => formatCurrency(value)} labelFormatter={(label) => new Date(label).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} />
                    <Area type="monotone" dataKey="total_amount" name="Billed" stroke="#1a73e8" strokeWidth={2} fillOpacity={1} fill="url(#colorBilled)" />
                    <Area type="monotone" dataKey="paid_amount" name="Collected" stroke="#0d9488" strokeWidth={2} fillOpacity={1} fill="url(#colorPaid)" />
                  </AreaChart>
                </ResponsiveContainer>
              </Box>
            </Box>

            {/* Payment Modes Breakdown */}
            <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="16px">
              <Text fontSize="13px" fontWeight="600" color="#2c3e50" mb="16px">Payment Methods</Text>
              <VStack spacing="16px" align="stretch">
                {Object.entries(stats?.payment_modes || {}).map(([mode, data]) => {
                  const total = summary.total_payment_amount || 1; // Avoid division by zero
                  const percentage = (data.total_amount / total) * 100;
                  const colors = {
                    cash: { bg: '#f0fdf4', bar: '#0d9488', text: '#0d9488' },
                    card: { bg: '#e8f0fe', bar: '#1a73e8', text: '#1a73e8' },
                    upi: { bg: '#f5f3ff', bar: '#7c3aed', text: '#7c3aed' },
                    bank_transfer: { bg: '#ecfeff', bar: '#0891b2', text: '#0891b2' },
                  };
                  const c = colors[mode.toLowerCase()] || { bg: '#f5f7fa', bar: '#5f6b7a', text: '#5f6b7a' };

                  return (
                    <Box key={mode}>
                      <Flex justify="space-between" mb="4px">
                        <Text fontSize="11px" color="#5f6b7a" fontWeight="500" textTransform="capitalize">{mode}</Text>
                        <Text fontSize="11px" color="#2c3e50" fontWeight="600">{formatCurrency(data.total_amount)}</Text>
                      </Flex>
                      <Progress value={percentage} size="xs" colorScheme="blue" bg="#f0f2f5" borderRadius="full" />
                      <Text fontSize="10px" color="#b0b8c4" mt="2px">{data.count} transactions</Text>
                    </Box>
                  );
                })}
                {Object.keys(stats?.payment_modes || {}).length === 0 && (
                  <Flex justify="center" align="center" h="100px"><Text fontSize="11px" color="#b0b8c4">No payment data</Text></Flex>
                )}
              </VStack>
            </Box>
          </SimpleGrid>

          {/* Bottom Tables */}
          <SimpleGrid columns={{ base: 1, lg: 2 }} spacing="16px">
            {/* Top Patients */}
            <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
              <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #e8ecf1" justify="space-between" align="center">
                <Text fontSize="12.5px" fontWeight="600" color="#2c3e50">Top Patients by Revenue</Text>
                <Text fontSize="11px" color="#7f8c9b">{stats?.top_patients?.length || 0} Patients</Text>
              </Flex>
              <TableContainer>
                <Table variant="simple" size="sm">
                  <Thead bg="#fafbfc">
                    <Tr>
                      <Th fontSize="10px" color="#7f8c9b" borderBottom="1px solid #e8ecf1">Patient</Th>
                      <Th fontSize="10px" color="#7f8c9b" borderBottom="1px solid #e8ecf1" textAlign="right">Billed</Th>
                      <Th fontSize="10px" color="#7f8c9b" borderBottom="1px solid #e8ecf1" textAlign="right">Paid</Th>
                      <Th fontSize="10px" color="#7f8c9b" borderBottom="1px solid #e8ecf1" textAlign="right">Unpaid</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {stats?.top_patients?.map((p) => (
                      <Tr key={p.patient_id} borderBottom="1px solid #f0f2f5" _hover={{ bg: "#f8f9fb" }}>
                        <Td>
                          <Text fontSize="12px" color="#2c3e50" fontWeight="500">{p.name}</Text>
                          <Text fontSize="11px" color="#b0b8c4">UMR: {p.umr_no}</Text>
                        </Td>
                        <Td fontSize="12px" color="#2c3e50" fontWeight="500" textAlign="right">{formatCurrency(p.total_billed)}</Td>
                        <Td fontSize="12px" color="#0d9488" fontWeight="500" textAlign="right">{formatCurrency(p.total_paid)}</Td>
                        <Td fontSize="12px" color="#dc2626" fontWeight="500" textAlign="right">{formatCurrency(p.total_unpaid)}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            </Box>

            {/* Discount Stats */}
            <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
              <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #e8ecf1" justify="space-between" align="center">
                <Text fontSize="12.5px" fontWeight="600" color="#2c3e50">Discount Utilization</Text>
                <Text fontSize="11px" color="#7f8c9b">{stats?.discount_stats?.length || 0} Codes</Text>
              </Flex>
              <TableContainer>
                <Table variant="simple" size="sm">
                  <Thead bg="#fafbfc">
                    <Tr>
                      <Th fontSize="10px" color="#7f8c9b" borderBottom="1px solid #e8ecf1">Code</Th>
                      <Th fontSize="10px" color="#7f8c9b" borderBottom="1px solid #e8ecf1" textAlign="center">Type</Th>
                      <Th fontSize="10px" color="#7f8c9b" borderBottom="1px solid #e8ecf1" textAlign="right">Usage</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {stats?.discount_stats?.map((d) => (
                      <Tr key={d.discount_id} borderBottom="1px solid #f0f2f5" _hover={{ bg: "#f8f9fb" }}>
                        <Td>
                          <Text fontSize="12px" color="#2c3e50" fontWeight="500">{d.discount_code}</Text>
                          <Text fontSize="11px" color="#b0b8c4">{d.discount_name}</Text>
                        </Td>
                        <Td textAlign="center">
                          <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                            <Text fontSize="11px" fontWeight="500" color="#7c3aed">{d.discount_value}%</Text>
                          </Flex>
                        </Td>
                        <Td fontSize="12px" color="#2c3e50" fontWeight="500" textAlign="right">{d.usage_count} times</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            </Box>
          </SimpleGrid>

        </VStack>
      </Container>
    </Box>
  );
};

export default BillingDashboard;