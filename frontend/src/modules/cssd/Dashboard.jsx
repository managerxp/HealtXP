// src/pages/CSSDDashboard.jsx
import React, { useEffect, useState } from 'react';
import {
  Box, Grid, Text, Flex, VStack, HStack, Badge,
  Alert, AlertIcon, Button, SimpleGrid, Progress,
  Table, Thead, Tbody, Tr, Th, Td, Tag,
  useToast, Stat, StatLabel, StatNumber,
  StatHelpText, Icon, Tooltip, Avatar,
  Card, CardBody, CardHeader, Heading,
  Tabs, TabList, TabPanels, Tab, TabPanel,
  Divider, Spinner, Wrap, WrapItem
} from '@chakra-ui/react';
import { CSSDAPI } from "../../utils/api";
import { LoadingSpinner } from './components/SharedComponents';
import { 
  FiTrendingUp, FiTrendingDown, FiCheckCircle, 
  FiXCircle, FiClock, FiPackage, FiActivity,
  FiRefreshCw, FiBarChart2, FiUsers, FiAlertTriangle,
  FiThermometer, FiDroplet, FiZap, FiDownload,
  FiCalendar, FiTruck, FiShield, FiStar
} from 'react-icons/fi';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, Legend
} from 'recharts';

const PHASES = [
  { no: 1, label: 'Collection & Receipt', icon: FiTruck, path: '/cssd-collection', color: 'blue', description: 'Receive soiled instruments' },
  { no: 2, label: 'Inspection & Packaging', icon: FiActivity, path: '/cssd-inspection', color: 'purple', description: 'Inspect & pack sets' },
  { no: 3, label: 'Sterilization', icon: FiThermometer, path: '/cssd-sterilization', color: 'orange', description: 'Sterilization process' },
  { no: 4, label: 'Validation & QA', icon: FiCheckCircle, path: '/cssd-validation', color: 'teal', description: 'Quality assurance' },
  { no: 5, label: 'Storage & Inventory', icon: FiPackage, path: '/cssd-storage', color: 'green', description: 'Inventory management' },
  { no: 6, label: 'Issue & Distribution', icon: FiTruck, path: '/cssd-issue', color: 'cyan', description: 'Issue to departments' },
  { no: 7, label: 'Recall & Audit', icon: FiAlertTriangle, path: '/cssd-audit', color: 'red', description: 'Recall management' },
];

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

export default function CSSDDashboard({ navigate }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTab, setSelectedTab] = useState(0);
  const toast = useToast();

  const fetchDashboardData = async () => {
    try {
      const response = await CSSDAPI.getDashboardStats();
      if (response.data.success) {
        setStats(response.data.data);
      } else {
        throw new Error('Failed to fetch data');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch dashboard statistics',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 300000); // Auto-refresh every 5 minutes
    return () => clearInterval(interval);
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchDashboardData();
    toast({
      title: 'Refreshed',
      description: 'Dashboard data updated',
      status: 'success',
      duration: 2000,
      isClosable: true,
    });
  };

  if (loading) return <LoadingSpinner />;

  const {
    overview = {},
    daily_activity = [],
    sterilization = {},
    inventory = {},
    quality_control = {},
    recalls = {},
    recent_activities = [],
    department_stats = [],
    timestamp
  } = stats || {};

  const overviewData = overview || {};
  const sterilizationData = sterilization || {};
  const inventoryData = inventory || {};
  const qualityData = quality_control || {};
  const recallsData = recalls || {};

  const successRate = sterilizationData.successRate?.[0]?.success_rate || 0;
  const totalBatches = sterilizationData.successRate?.[0]?.total_batches || 0;
  const totalAvailable = inventoryData.currentStatus?.find(s => s.status === 'In Stock')?.total_available || 0;
  const expiringItems = inventoryData.nearExpiry?.length || 0;
  const openRecalls = recallsData.activeRecalls?.length || 0;

  // Prepare chart data
  const chartData = daily_activity.map(day => ({
    date: new Date(day.activity_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    receipts: day.receipts_count,
    issues: day.issues_count,
    batches: day.batches_completed
  }));

  const sterilizationMethodData = sterilizationData.byMethod?.map(method => ({
    name: method.method,
    value: method.successful,
    total: method.total_batches,
    percentage: (method.successful / method.total_batches) * 100
  })) || [];

  return (
    <Box bg="gray.50" minH="100vh">
      {/* Modern Gradient Header */}
      <Box
        bgGradient="linear(135deg, #667eea 0%, #764ba2 100%)"
        color="white"
        px={8}
        py={6}
        position="relative"
        overflow="hidden"
      >
        <Box position="absolute" top={0} right={0} opacity={0.1}>
          <FiActivity size={200} />
        </Box>
        <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
          <Box>
            <HStack spacing={3}>
              <Avatar size="lg" bg="whiteAlpha.200" icon={<FiShield size={30} />} />
              <Box>
                <Text fontSize="2xl" fontWeight="bold">
                  CSSD Dashboard
                </Text>
                <Text fontSize="sm" opacity={0.9}>
                  Central Sterile Supply Department
                </Text>
              </Box>
            </HStack>
          </Box>
          <HStack spacing={3}>
            <Tooltip label="Export Report">
              <Button leftIcon={<FiDownload />} variant="outline" colorScheme="whiteAlpha" size="sm">
                Export
              </Button>
            </Tooltip>
            <Tooltip label="Refresh Data">
              <Button
                leftIcon={<FiRefreshCw />}
                variant="outline"
                colorScheme="whiteAlpha"
                onClick={handleRefresh}
                isLoading={refreshing}
                size="sm"
              >
                Refresh
              </Button>
            </Tooltip>
          </HStack>
        </Flex>
        <Flex mt={4} gap={6} wrap="wrap">
          <HStack>
            <FiCalendar />
            <Text fontSize="sm">{timestamp ? new Date(timestamp).toLocaleString() : ''}</Text>
          </HStack>
          <Badge colorScheme="whiteAlpha" variant="solid" px={3} py={1} borderRadius="full">
            Live Updates
          </Badge>
        </Flex>
      </Box>

      <Box p={6}>
        {/* Alerts */}
        {(openRecalls > 0 || expiringItems > 0) && (
          <VStack spacing={3} mb={6}>
            {openRecalls > 0 && (
              <Alert status="error" borderRadius="xl" variant="solid">
                <AlertIcon />
                <Box flex="1">
                  <Text fontWeight="bold">{openRecalls} Open Recall{openRecalls > 1 ? 's' : ''} Require Immediate Action</Text>
                  <Text fontSize="sm">Critical items need to be addressed urgently</Text>
                </Box>
                <Button size="sm" colorScheme="whiteAlpha" onClick={() => navigate('/cssd-audit')}>
                  View Recalls
                </Button>
              </Alert>
            )}
            {expiringItems > 0 && (
              <Alert status="warning" borderRadius="xl" variant="left-accent">
                <AlertIcon />
                <Box flex="1">
                  <Text fontWeight="bold">{expiringItems} Items Expiring Within 30 Days</Text>
                  <Text fontSize="sm">Review inventory and prioritize usage</Text>
                </Box>
                <Button size="sm" colorScheme="orange" onClick={() => navigate('/cssd-storage')}>
                  View Inventory
                </Button>
              </Alert>
            )}
          </VStack>
        )}

        {/* KPI Cards */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6} mb={6}>
          <KPICard
            title="Today's Receipts"
            value={overviewData.todayReceipts?.count || 0}
            subValue={`${overviewData.todayReceipts?.total_items || 0} items`}
            icon={FiPackage}
            color="blue"
            trend={daily_activity[0]?.items_received > daily_activity[1]?.items_received ? '+12%' : '-5%'}
          />
          <KPICard
            title="Active Batches"
            value={overviewData.activeBatches?.count || 0}
            subValue="In Progress"
            icon={FiActivity}
            color="orange"
            status="warning"
          />
          <KPICard
            title="Sterilization Success"
            value={`${successRate}%`}
            subValue={`${totalBatches} total batches`}
            icon={FiCheckCircle}
            color="green"
            progress={successRate}
          />
          <KPICard
            title="Available Stock"
            value={totalAvailable}
            subValue={`${expiringItems} expiring soon`}
            icon={FiPackage}
            color="purple"
            badge={expiringItems > 0 ? `${expiringItems} expiring` : null}
          />
        </SimpleGrid>

        {/* Main Tabs Section */}
        <Card borderRadius="2xl" shadow="sm" mb={6}>
          <CardHeader pb={0}>
            <Tabs variant="soft-rounded" colorScheme="medical" onChange={(index) => setSelectedTab(index)}>
              <TabList>
                <Tab>📊 Overview</Tab>
                <Tab>🔄 Sterilization</Tab>
                <Tab>📦 Inventory</Tab>
                <Tab>✅ Quality</Tab>
                <Tab>📈 Analytics</Tab>
              </TabList>
            </Tabs>
          </CardHeader>
          <CardBody>
            {selectedTab === 0 && (
              <VStack spacing={6} align="stretch">
                {/* Activity Chart */}
                <Box>
                  <Heading size="sm" mb={4}>Activity Trends (Last 7 Days)</Heading>
                  <Box h="300px">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <RechartsTooltip />
                        <Area type="monotone" dataKey="receipts" stackId="1" stroke="#3182CE" fill="#4299E1" name="Receipts" />
                        <Area type="monotone" dataKey="issues" stackId="1" stroke="#48BB78" fill="#68D391" name="Issues" />
                        <Area type="monotone" dataKey="batches" stackId="1" stroke="#ED8936" fill="#F6AD55" name="Batches" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </Box>
                </Box>

                {/* Department Activity */}
                <Box>
                  <Heading size="sm" mb={4}>Top Performing Departments</Heading>
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    {department_stats.slice(0, 4).map((dept, idx) => (
                      <Box key={idx} p={4} bg="gray.50" borderRadius="lg">
                        <Flex justify="space-between" align="center">
                          <Box>
                            <Text fontWeight="bold">{dept.dept_name}</Text>
                            <Text fontSize="sm" color="gray.600">{dept.dept_code}</Text>
                          </Box>
                          <VStack spacing={0} align="flex-end">
                            <Text fontSize="2xl" fontWeight="bold">{dept.items_issued}</Text>
                            <Text fontSize="xs" color="gray.500">items issued</Text>
                          </VStack>
                        </Flex>
                        <Divider my={2} />
                        <Flex justify="space-between" fontSize="sm">
                          <Text>Received: {dept.items_received}</Text>
                          <Text>Recalls: {dept.recalls_affected}</Text>
                        </Flex>
                      </Box>
                    ))}
                  </SimpleGrid>
                </Box>
              </VStack>
            )}

            {selectedTab === 1 && (
              <VStack spacing={6} align="stretch">
                {/* Sterilization Methods */}
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                  <Box>
                    <Heading size="sm" mb={4}>Performance by Method</Heading>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={sterilizationMethodData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percentage }) => `${name}: ${percentage.toFixed(1)}%`}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {sterilizationMethodData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <RechartsTooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </Box>
                  <Box>
                    <Heading size="sm" mb={4}>Method Details</Heading>
                    <VStack spacing={3}>
                      {sterilizationData.byMethod?.map((method, idx) => (
                        <Box key={idx} w="100%" p={3} bg="gray.50" borderRadius="lg">
                          <Flex justify="space-between" mb={2}>
                            <Text fontWeight="bold">{method.method}</Text>
                            <Badge colorScheme="green">{method.successful}/{method.total_batches} passed</Badge>
                          </Flex>
                          <Progress value={(method.successful / method.total_batches) * 100} size="sm" colorScheme="green" borderRadius="full" mb={2} />
                          <Flex justify="space-between" fontSize="sm" color="gray.600">
                            <Text>Avg Temp: {method.avg_temperature}°C</Text>
                            <Text>Avg Duration: {method.avg_duration_minutes} min</Text>
                          </Flex>
                        </Box>
                      ))}
                    </VStack>
                  </Box>
                </SimpleGrid>

                {/* Sterilizer Utilization */}
                <Box>
                  <Heading size="sm" mb={4}>Sterilizer Utilization</Heading>
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                    {sterilizationData.sterilizerUtilization?.map((sterilizer, idx) => (
                      <Box key={idx} p={4} bg="gray.50" borderRadius="lg">
                        <HStack justify="space-between" mb={2}>
                          <Text fontWeight="bold">{sterilizer.sterilizer_name}</Text>
                          <Badge colorScheme="blue">{sterilizer.method}</Badge>
                        </HStack>
                        <Text fontSize="2xl" fontWeight="bold">{sterilizer.total_cycles}</Text>
                        <Text fontSize="sm">Total Cycles</Text>
                        <Text fontSize="sm" color="gray.600">Last cycle: {new Date(sterilizer.last_cycle).toLocaleDateString()}</Text>
                      </Box>
                    ))}
                  </SimpleGrid>
                </Box>
              </VStack>
            )}

            {selectedTab === 2 && (
              <VStack spacing={6} align="stretch">
                {/* Inventory Status */}
                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
                  {inventoryData.currentStatus?.map((status, idx) => (
                    <Box key={idx} p={4} bg="gray.50" borderRadius="lg" textAlign="center">
                      <Text fontSize="lg" fontWeight="bold">{status.status}</Text>
                      <Text fontSize="3xl" fontWeight="bold" color={
                        status.status === 'In Stock' ? 'green.500' :
                        status.status === 'Issued' ? 'blue.500' :
                        status.status === 'Expired' ? 'red.500' : 'orange.500'
                      }>
                        {status.total_available}
                      </Text>
                      <Text fontSize="sm">Units</Text>
                      <Text fontSize="xs" color="gray.500">{status.lot_count} lots</Text>
                    </Box>
                  ))}
                </SimpleGrid>

                {/* Top Issued Instruments */}
                <Box>
                  <Heading size="sm" mb={4}>Top Issued Instruments</Heading>
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                    {inventoryData.topIssued?.slice(0, 6).map((item, idx) => (
                      <Box key={idx} p={4} bg="gray.50" borderRadius="lg">
                        <Flex justify="space-between" align="center">
                          <Box>
                            <Text fontWeight="bold">{item.instrument_name}</Text>
                            <Text fontSize="xs" color="gray.500">{item.issue_count} issues</Text>
                          </Box>
                          <Badge colorScheme="blue" fontSize="lg" px={3} py={1} borderRadius="full">
                            {item.total_issued}
                          </Badge>
                        </Flex>
                      </Box>
                    ))}
                  </SimpleGrid>
                </Box>

                {/* Inventory Turnover */}
                <Box>
                  <Heading size="sm" mb={4}>Inventory Turnover Rate</Heading>
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                    {inventoryData.turnoverRate?.slice(0, 6).map((item, idx) => (
                      <Box key={idx} p={4} bg="gray.50" borderRadius="lg">
                        <Text fontWeight="bold">{item.name}</Text>
                        <Flex justify="space-between" mt={2}>
                          <Text fontSize="sm">Turnover:</Text>
                          <Text fontSize="lg" fontWeight="bold" color="blue.500">
                            {item.turnover_rate_percentage}%
                          </Text>
                        </Flex>
                        <Flex justify="space-between" fontSize="xs" color="gray.600">
                          <Text>Sterilized: {item.total_sterilized}</Text>
                          <Text>Issued: {item.total_issued}</Text>
                        </Flex>
                      </Box>
                    ))}
                  </SimpleGrid>
                </Box>
              </VStack>
            )}

            {selectedTab === 3 && (
              <VStack spacing={6} align="stretch">
                {/* Quality Metrics */}
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                  <Box>
                    <Heading size="sm" mb={4}>Indicator Test Results</Heading>
                    <VStack spacing={3}>
                      {qualityData.indicatorTestSummary?.map((indicator, idx) => (
                        <Box key={idx} w="100%" p={4} bg="gray.50" borderRadius="lg">
                          <Flex justify="space-between" mb={2}>
                            <Text fontWeight="bold">{indicator.indicator_type}</Text>
                            <Badge colorScheme={indicator.pass_rate > 90 ? 'green' : 'yellow'}>
                              {indicator.pass_rate}% Pass Rate
                            </Badge>
                          </Flex>
                          <Progress value={indicator.pass_rate} size="sm" colorScheme="green" borderRadius="full" mb={2} />
                          <Flex justify="space-between" fontSize="sm">
                            <Text>Passed: {indicator.passed}</Text>
                            <Text>Failed: {indicator.failed}</Text>
                            <Text>Total: {indicator.total_tests}</Text>
                          </Flex>
                        </Box>
                      ))}
                    </VStack>
                  </Box>

                  <Box>
                    <Heading size="sm" mb={4}>Inspection Summary</Heading>
                    <VStack spacing={3}>
                      {qualityData.inspectionSummary?.map((item, idx) => (
                        <Box key={idx} w="100%" p={4} bg="gray.50" borderRadius="lg">
                          <Flex justify="space-between" align="center">
                            <HStack>
                              <Tag colorScheme={
                                item.condition === 'Good' ? 'green' :
                                item.condition === 'Damaged' ? 'red' : 'yellow'
                              } size="lg">
                                {item.condition}
                              </Tag>
                              {item.damaged_count > 0 && (
                                <Badge colorScheme="red">{item.damaged_count} damaged</Badge>
                              )}
                            </HStack>
                            <Text fontSize="2xl" fontWeight="bold">{item.count}</Text>
                          </Flex>
                          {item.incomplete_sets > 0 && (
                            <Text fontSize="xs" color="orange.500" mt={2}>
                              {item.incomplete_sets} incomplete sets
                            </Text>
                          )}
                        </Box>
                      ))}
                    </VStack>
                  </Box>
                </SimpleGrid>

                {/* Recent Failures */}
                {qualityData.recentFailures?.length > 0 && (
                  <Box>
                    <Heading size="sm" mb={4}>Recent Failures</Heading>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      {qualityData.recentFailures.slice(0, 4).map((failure, idx) => (
                        <Box key={idx} p={4} bg="red.50" borderRadius="lg" border="1px solid" borderColor="red.200">
                          <Flex justify="space-between" mb={2}>
                            <Text fontWeight="bold">{failure.batch_no}</Text>
                            <Badge colorScheme="red">{failure.method}</Badge>
                          </Flex>
                          <Text fontSize="sm">Indicator: {failure.indicator_type}</Text>
                          <Text fontSize="sm">Result: {failure.indicator_result}</Text>
                          <Text fontSize="xs" color="gray.600" mt={2}>{failure.failure_notes}</Text>
                        </Box>
                      ))}
                    </SimpleGrid>
                  </Box>
                )}
              </VStack>
            )}

            {selectedTab === 4 && (
              <VStack spacing={6} align="stretch">
                {/* Recent Activities */}
                <Box>
                  <Heading size="sm" mb={4}>Recent Activities</Heading>
                  <VStack spacing={3} maxH="500px" overflowY="auto">
                    {recent_activities.map((activity, idx) => (
                      <Box key={idx} w="100%" p={4} bg="gray.50" borderRadius="lg">
                        <Flex justify="space-between" align="start" mb={2}>
                          <HStack>
                            <Icon as={
                              activity.activity_type === 'Receipt' ? FiPackage :
                              activity.activity_type === 'Issue' ? FiTruck :
                              activity.activity_type === 'Batch' ? FiActivity : FiAlertTriangle
                            } color={
                              activity.activity_type === 'Receipt' ? 'green.500' :
                              activity.activity_type === 'Issue' ? 'blue.500' :
                              activity.activity_type === 'Batch' ? 'orange.500' : 'red.500'
                            } />
                            <Badge colorScheme={
                              activity.activity_type === 'Receipt' ? 'green' :
                              activity.activity_type === 'Issue' ? 'blue' :
                              activity.activity_type === 'Batch' ? 'orange' : 'red'
                            }>
                              {activity.activity_type}
                            </Badge>
                            <Text fontWeight="medium">{activity.reference}</Text>
                          </HStack>
                          <Text fontSize="xs" color="gray.500">
                            {new Date(activity.activity_time).toLocaleString()}
                          </Text>
                        </Flex>
                        <Text fontSize="sm" color="gray.600">{activity.description}</Text>
                        <Text fontSize="xs" color="gray.400" mt={1}>By: {activity.performed_by}</Text>
                      </Box>
                    ))}
                  </VStack>
                </Box>

                {/* Recall Status */}
                {recallsData.activeRecalls?.length > 0 && (
                  <Box>
                    <Heading size="sm" mb={4}>Active Recalls</Heading>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      {recallsData.activeRecalls.map((recall, idx) => (
                        <Box key={idx} p={4} bg="red.50" borderRadius="lg" border="1px solid" borderColor="red.200">
                          <Flex justify="space-between" mb={2}>
                            <Text fontWeight="bold">{recall.recall_no}</Text>
                            <Badge colorScheme="red">{recall.status}</Badge>
                          </Flex>
                          <Text fontSize="sm">{recall.recall_reason}</Text>
                          <Text fontSize="xs" color="gray.600" mt={2}>
                            Initiated: {new Date(recall.initiated_at).toLocaleDateString()} by {recall.initiated_by}
                          </Text>
                          <Text fontSize="xs">Items recalled: {recall.items_recalled}</Text>
                        </Box>
                      ))}
                    </SimpleGrid>
                  </Box>
                )}
              </VStack>
            )}
          </CardBody>
        </Card>

        {/* Workflow Phase Cards */}
        <Card borderRadius="2xl" shadow="sm">
          <CardHeader>
            <Heading size="md">Workflow Phases</Heading>
            <Text fontSize="sm" color="gray.600">Navigate through CSSD workflow stages</Text>
          </CardHeader>
          <CardBody>
            <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4, xl: 7 }} spacing={4}>
              {PHASES.map((p) => (
                <Box
                  key={p.no}
                  bg="white"
                  borderRadius="xl"
                  p={4}
                  cursor="pointer"
                  transition="all 0.3s"
                  _hover={{ transform: 'translateY(-4px)', boxShadow: 'lg', borderColor: `${p.color}.400` }}
                  border="2px solid"
                  borderColor="gray.100"
                  onClick={() => navigate(p.path)}
                >
                  <VStack spacing={3}>
                    <Icon as={p.icon} boxSize={8} color={`${p.color}.500`} />
                    <Badge colorScheme={p.color} fontSize="xs" px={2} py={1} borderRadius="full">
                      Phase {p.no}
                    </Badge>
                    <Text fontWeight="bold" fontSize="sm" textAlign="center">
                      {p.label}
                    </Text>
                    <Text fontSize="xs" color="gray.500" textAlign="center">
                      {p.description}
                    </Text>
                  </VStack>
                </Box>
              ))}
            </SimpleGrid>
          </CardBody>
        </Card>
      </Box>
    </Box>
  );
}

// Modern KPI Card Component
const KPICard = ({ title, value, subValue, icon: Icon, color, trend, progress, status, badge }) => {
  return (
    <Card borderRadius="xl" shadow="sm" position="relative" overflow="hidden">
      <CardBody>
        <Flex justify="space-between" align="start">
          <Box>
            <Text fontSize="sm" color="gray.500" fontWeight="medium">{title}</Text>
            <Text fontSize="3xl" fontWeight="bold" mt={2}>{value}</Text>
            <Text fontSize="xs" color="gray.500" mt={1}>{subValue}</Text>
            {trend && (
              <HStack spacing={1} mt={2}>
                {trend.startsWith('+') ? (
                  <FiTrendingUp color="green" size={12} />
                ) : (
                  <FiTrendingDown color="red" size={12} />
                )}
                <Text fontSize="xs" color={trend.startsWith('+') ? 'green.500' : 'red.500'}>
                  {trend} from yesterday
                </Text>
              </HStack>
            )}
            {badge && (
              <Badge colorScheme="orange" mt={2} size="sm">
                {badge}
              </Badge>
            )}
          </Box>
          <Box
            p={3}
            borderRadius="xl"
            bg={`${color}.50`}
            color={`${color}.500`}
          >
            <Icon size={24} />
          </Box>
        </Flex>
        {progress !== undefined && (
          <Progress 
            value={progress} 
            size="sm" 
            colorScheme={progress > 90 ? 'green' : progress > 70 ? 'yellow' : 'red'} 
            mt={4} 
            borderRadius="full"
          />
        )}
        {status === 'warning' && (
          <Box position="absolute" top={2} right={2}>
            <FiClock size={16} color="orange" />
          </Box>
        )}
      </CardBody>
    </Card>
  );
};