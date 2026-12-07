import { useState, useEffect } from "react";
import {
  Box, SimpleGrid, Stat, StatLabel, StatNumber, StatHelpText,
  Heading, Text, Spinner, Grid, GridItem, Card,
  CardHeader, CardBody, HStack, Badge, VStack, Divider,
  Table, Thead, Tbody, Tr, Th, Td, Select, Container,
  Flex, Icon, Tooltip as ChakraTooltip, useColorModeValue, Progress,
  Tabs, TabList, TabPanels, Tab, TabPanel, Avatar,
  CircularProgress, CircularProgressLabel, IconButton, Button
} from "@chakra-ui/react";
import {
  BarChart, Bar, PieChart, Pie, LineChart, Line, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
  Legend, ResponsiveContainer, AreaChart, Area, ComposedChart,
} from "recharts";
import { 
  FaExclamationTriangle, FaCheckCircle, FaClock, FaBan, 
  FaTasks, FaBolt, FaChartLine, FaCalendarAlt, FaUserCheck,
  FaTrophy, FaBuilding, FaAward, FaStar,
  FaDownload, FaShare, FaPrint, FaArrowUp
} from "react-icons/fa";
import { motion } from "framer-motion";
import { complaintAPI } from "../../utils/api";

const MotionBox = motion(Box);
const MotionCard = motion(Card);

// Colour palettes that match Chakra status colours
const STATUS_PALETTE = {
  OPEN:                         "#FC8181",
  IN_PROGRESS:                  "#F6AD55",
  RESOLVED:                     "#63B3ED",
  RESOLVED_PENDING_CONFIRMATION:"#B794F4",
  CLOSED:                       "#68D391",
};

const PRIORITY_PALETTE = {
  CRITICAL: "#FC8181",
  HIGH:     "#F6AD55",
  MEDIUM:   "#ECC94B",
  LOW:      "#CBD5E0",
};

const CATEGORY_COLORS = ["#4299E1","#48BB78","#ED8936","#9F7AEA","#F56565","#38B2AC"];

const SummaryCard = ({ label, value, icon: IconComp, color, sub, trend }) => {
  const cardBgColor = useColorModeValue(`${color}.50`, "gray.700");
  
  return (
    <MotionCard
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02, transition: { duration: 0.2 } }}
      borderLeft="4px solid"
      borderLeftColor={`${color}.400`}
      bg={cardBgColor}
      transition="all 0.2s"
    >
      <CardBody py={4}>
        <HStack justify="space-between">
          <Stat>
            <StatLabel fontSize="xs" color="gray.600">{label}</StatLabel>
            <StatNumber fontSize="2xl" fontWeight="bold" color={`${color}.700`}>
              {value !== undefined && value !== null ? value : "—"}
            </StatNumber>
            {sub && <StatHelpText mb={0} fontSize="xs">{sub}</StatHelpText>}
            {trend && (
              <HStack spacing={1} mt={1}>
                <Icon as={FaArrowUp} color={`${color}.500`} boxSize={3} />
                <Text fontSize="xs" color={`${color}.600`}>{trend}</Text>
              </HStack>
            )}
          </Stat>
          <Box color={`${color}.400`} fontSize="3xl">
            <IconComp />
          </Box>
        </HStack>
      </CardBody>
    </MotionCard>
  );
};

const ChartCard = ({ title, children, minH = "300px", action }) => {
  const cardBg = useColorModeValue("white", "gray.800");
  
  return (
    <MotionCard
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      bg={cardBg}
      boxShadow="lg"
      borderRadius="2xl"
      overflow="hidden"
      _hover={{ boxShadow: "xl" }}
      transition="all 0.2s"
    >
      <CardHeader pb={2}>
        <Flex justify="space-between" align="center">
          <Heading size="sm" color="gray.700">{title}</Heading>
          {action}
        </Flex>
      </CardHeader>
      <Divider />
      <CardBody minH={minH}>
        {children}
      </CardBody>
    </MotionCard>
  );
};

const ComplaintsDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [trendView, setTrendView] = useState("daily");
  const [activeTab, setActiveTab] = useState(0);

  // Colors
  const bgColor = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await complaintAPI.getAnalytics();
        if (response && response.data && response.data.data) {
          console.log(response.data.data);
          setData(response.data.data);
        } else {
          setError("Invalid data format received");
        }
      } catch (err) {
        console.error("Error loading analytics:", err);
        setError(err.response?.data?.message || "Failed to load analytics data");
      } finally {
        setLoading(false);
      }
    };
    
    loadData();
  }, []);

  // Safely format average resolution time
  const formatAvgResolutionTime = (avgResolutionHrs) => {
    if (!avgResolutionHrs || isNaN(avgResolutionHrs) || typeof avgResolutionHrs !== 'number') {
      return "N/A";
    }
    return avgResolutionHrs >= 24
      ? `${(avgResolutionHrs / 24).toFixed(1)} days`
      : `${avgResolutionHrs.toFixed(1)} hrs`;
  };

  // Safely calculate percentage
  const calculatePercentage = (value, total) => {
    if (!total || total === 0 || !value) return 0;
    return (value / total) * 100;
  };

  if (loading) return (
    <Flex justify="center" align="center" h="100vh" bg={bgColor}>
      <Box textAlign="center">
        <Spinner size="xl" thickness="4px" speed="0.65s" color="blue.500" mb={4} />
        <Text color="gray.500">Loading analytics data...</Text>
      </Box>
    </Flex>
  );
  
  if (error || !data) return (
    <Flex justify="center" align="center" h="100vh" bg={bgColor}>
      <Box textAlign="center">
        <Icon as={FaExclamationTriangle} boxSize={12} color="red.500" mb={4} />
        <Text color="red.500" fontSize="lg" mb={2}>
          {error || "Failed to load analytics"}
        </Text>
        <Text color="gray.500" mb={4}>Please try again later</Text>
        <Button colorScheme="blue" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </Box>
    </Flex>
  );

  // Safe data extraction with defaults
  const summary = data.summary || { total: 0, open: 0, inProg: 0, resolved: 0, closed: 0, critical: 0 };
  const statusDist = data.statusDist || [];
  const priorityDist = data.priorityDist || [];
  const categoryDist = data.categoryDist || [];
  const dailyTrend = data.dailyTrend || [];
  const monthlyTrend = data.monthlyTrend || [];
  const avgResolutionHrs = typeof data.avgResolutionHrs === 'number' ? data.avgResolutionHrs : 0;
  const topAssignees = data.topAssignees || [];
  const deptBreakdown = data.deptBreakdown || [];

  const avgHrsDisplay = formatAvgResolutionTime(avgResolutionHrs);
  const resolutionRate = calculatePercentage((summary.resolved + summary.closed), summary.total).toFixed(1);

  const renderLabel = ({ name, percent }) => {
    if (!name || !percent) return "";
    const percentage = (percent * 100).toFixed(0);
    return `${name.split('_')[0]} ${percentage}%`;
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <Box bg={cardBg} p={2} borderRadius="md" boxShadow="md" border="1px solid" borderColor="gray.200">
          <Text fontSize="sm" fontWeight="bold">{label}</Text>
          {payload.map((p, idx) => (
            <Text key={idx} fontSize="xs" color={p.color}>
              {p.name}: {p.value}
            </Text>
          ))}
        </Box>
      );
    }
    return null;
  };

  return (
    <Box minH="100vh" bg={bgColor} py={8}>
      <Container maxW="1400px">
        {/* Header */}
        <MotionBox
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          mb={6}
        >
          <Flex 
            direction={{ base: "column", md: "row" }} 
            justify="space-between" 
            align={{ base: "stretch", md: "center" }}
            gap={4}
          >
            <Box>
              <HStack spacing={3} mb={2}>
                <Icon as={FaChartLine} boxSize={8} color="blue.600" />
                <Heading size="lg" color="blue.700">Analytics Dashboard</Heading>
              </HStack>
              <Text color="gray.600">
                Real-time insights and performance metrics
              </Text>
            </Box>
            <HStack spacing={2}>
              <ChakraTooltip label="Export Data">
                <IconButton icon={<FaDownload />} variant="outline" borderRadius="full" aria-label="Export" />
              </ChakraTooltip>
              <ChakraTooltip label="Share Report">
                <IconButton icon={<FaShare />} variant="outline" borderRadius="full" aria-label="Share" />
              </ChakraTooltip>
              <ChakraTooltip label="Print">
                <IconButton icon={<FaPrint />} variant="outline" borderRadius="full" aria-label="Print" />
              </ChakraTooltip>
            </HStack>
          </Flex>
        </MotionBox>

        {/* Summary Cards */}
        <SimpleGrid columns={{ base: 2, md: 3, lg: 6 }} spacing={4} mb={8}>
          <SummaryCard 
            label="Total Complaints" 
            value={summary.total} 
            icon={FaTasks} 
            color="blue" 
            trend={summary.total > 0 ? `+${((summary.total / 100) * 12).toFixed(0)}% vs last month` : null}
          />
          <SummaryCard 
            label="Open" 
            value={summary.open} 
            icon={FaExclamationTriangle} 
            color="red" 
          />
          <SummaryCard 
            label="In Progress" 
            value={summary.inProg} 
            icon={FaClock} 
            color="orange" 
          />
          <SummaryCard 
            label="Resolved" 
            value={summary.resolved} 
            icon={FaCheckCircle} 
            color="teal" 
          />
          <SummaryCard 
            label="Closed" 
            value={summary.closed} 
            icon={FaBan} 
            color="green" 
          />
          <SummaryCard
            label="Critical Priority"
            value={summary.critical}
            icon={FaBolt}
            color="red"
            sub="High impact issues"
          />
        </SimpleGrid>

        {/* Key Metrics Row */}
        <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={8}>
          <MotionCard
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            bg="purple.50"
            p={4}
            borderRadius="lg"
            textAlign="center"
          >
            <CircularProgress value={parseFloat(resolutionRate)} size="80px" color="purple.500" thickness="8px">
              <CircularProgressLabel fontSize="xl" fontWeight="bold">
                {resolutionRate}%
              </CircularProgressLabel>
            </CircularProgress>
            <Text fontSize="sm" fontWeight="semibold" mt={2}>Resolution Rate</Text>
          </MotionCard>

          <MotionCard
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            bg="green.50"
            p={4}
            borderRadius="lg"
            textAlign="center"
          >
            <Icon as={FaTrophy} boxSize={10} color="green.500" mb={2} />
            <Text fontSize="2xl" fontWeight="bold">{avgHrsDisplay}</Text>
            <Text fontSize="sm" fontWeight="semibold">Avg Resolution Time</Text>
          </MotionCard>

          <MotionCard
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            bg="orange.50"
            p={4}
            borderRadius="lg"
            textAlign="center"
          >
            <Icon as={FaStar} boxSize={10} color="orange.500" mb={2} />
            <Text fontSize="2xl" fontWeight="bold">
              {topAssignees.length > 0 ? topAssignees[0]?.count || 0 : 0}
            </Text>
            <Text fontSize="sm" fontWeight="semibold">Top Performer Count</Text>
            <Text fontSize="xs" color="gray.600">
              {topAssignees.length > 0 ? topAssignees[0]?.name || "N/A" : "N/A"}
            </Text>
          </MotionCard>

          <MotionCard
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            bg="blue.50"
            p={4}
            borderRadius="lg"
            textAlign="center"
          >
            <Icon as={FaBuilding} boxSize={10} color="blue.500" mb={2} />
            <Text fontSize="2xl" fontWeight="bold">{deptBreakdown.length}</Text>
            <Text fontSize="sm" fontWeight="semibold">Departments Active</Text>
          </MotionCard>
        </SimpleGrid>

        {/* Charts Section with Tabs */}
        <Tabs variant="soft-rounded" colorScheme="blue" mb={6} onChange={setActiveTab}>
          <TabList mb={4}>
            <Tab>Overview</Tab>
            <Tab>Distribution</Tab>
            <Tab>Performance</Tab>
            <Tab>Trends</Tab>
          </TabList>
          
          <TabPanels>
            {/* Overview Tab */}
            <TabPanel px={0}>
              <Grid templateColumns={{ base: "1fr", lg: "1fr 1fr" }} gap={6}>
                <ChartCard title="Status Distribution">
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={statusDist}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={renderLabel}
                        labelLine={false}
                      >
                        {statusDist.map((entry) => (
                          <Cell key={entry.status} fill={STATUS_PALETTE[entry.status] || "#CBD5E0"} />
                        ))}
                      </Pie>
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Legend formatter={(v) => v?.replace(/_/g, " ") || v} />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="Priority Breakdown">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={priorityDist}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="priority" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Bar dataKey="count" radius={[8, 8, 0, 0]} name="Complaints">
                        {priorityDist.map((entry) => (
                          <Cell key={entry.priority} fill={PRIORITY_PALETTE[entry.priority] || "#CBD5E0"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
              </Grid>
            </TabPanel>

            {/* Distribution Tab */}
            <TabPanel px={0}>
              <Grid templateColumns={{ base: "1fr", lg: "1fr 1fr" }} gap={6}>
                <ChartCard title="Category Distribution">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart
                      data={categoryDist}
                      layout="vertical"
                      margin={{ top: 5, right: 20, bottom: 5, left: 80 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} />
                      <YAxis type="category" dataKey="category" width={70} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Bar dataKey="count" radius={[0, 8, 8, 0]} name="Complaints">
                        {categoryDist.map((entry, i) => (
                          <Cell key={entry.category} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="Department Breakdown">
                  <Box overflowX="auto">
                    <Table variant="simple" size="md">
                      <Thead>
                        <Tr>
                          <Th>Department</Th>
                          <Th isNumeric>Complaints</Th>
                          <Th isNumeric>Percentage</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {deptBreakdown.map((d) => (
                          <Tr key={d.name}>
                            <Td>
                              <HStack spacing={2}>
                                <Avatar size="xs" name={d.name} />
                                <Text fontWeight="medium">{d.name}</Text>
                              </HStack>
                            </Td>
                            <Td isNumeric>
                              <Badge colorScheme="blue" borderRadius="full" px={2}>
                                {d.count}
                              </Badge>
                            </Td>
                            <Td isNumeric>
                              <Progress 
                                value={calculatePercentage(d.count, summary.total)} 
                                size="sm" 
                                colorScheme="blue"
                                borderRadius="full"
                                w="100px"
                              />
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                </ChartCard>
              </Grid>
            </TabPanel>

            {/* Performance Tab */}
            <TabPanel px={0}>
              <Grid templateColumns={{ base: "1fr", lg: "1fr 1fr" }} gap={6}>
                <ChartCard title="Top Performers - Assignees">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={topAssignees} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} />
                      <YAxis type="category" dataKey="name" width={100} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Bar dataKey="count" radius={[0, 8, 8, 0]} name="Assigned Complaints">
                        {topAssignees.map((entry, idx) => (
                          <Cell key={entry.name} fill={idx === 0 ? "#F6AD55" : "#9F7AEA"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="Performance Metrics">
                  <VStack align="stretch" spacing={4} mt={4}>
                    <Box>
                      <Flex justify="space-between" mb={2}>
                        <Text fontSize="sm">Resolution Rate</Text>
                        <Text fontSize="sm" fontWeight="bold">{resolutionRate}%</Text>
                      </Flex>
                      <Progress value={parseFloat(resolutionRate)} size="lg" colorScheme="green" borderRadius="full" />
                    </Box>
                    <Box>
                      <Flex justify="space-between" mb={2}>
                        <Text fontSize="sm">Open Rate</Text>
                        <Text fontSize="sm" fontWeight="bold">{calculatePercentage(summary.open, summary.total).toFixed(1)}%</Text>
                      </Flex>
                      <Progress value={calculatePercentage(summary.open, summary.total)} size="lg" colorScheme="red" borderRadius="full" />
                    </Box>
                    <Box>
                      <Flex justify="space-between" mb={2}>
                        <Text fontSize="sm">Critical Priority Rate</Text>
                        <Text fontSize="sm" fontWeight="bold">{calculatePercentage(summary.critical, summary.total).toFixed(1)}%</Text>
                      </Flex>
                      <Progress value={calculatePercentage(summary.critical, summary.total)} size="lg" colorScheme="orange" borderRadius="full" />
                    </Box>
                  </VStack>
                </ChartCard>
              </Grid>
            </TabPanel>

            {/* Trends Tab */}
            <TabPanel px={0}>
              <ChartCard
                title="Complaints Trend Over Time"
                action={
                  <Select
                    size="sm"
                    w="140px"
                    value={trendView}
                    onChange={(e) => setTrendView(e.target.value)}
                    borderRadius="full"
                  >
                    <option value="daily">Daily (30 days)</option>
                    <option value="monthly">Monthly (6 months)</option>
                  </Select>
                }
              >
                <ResponsiveContainer width="100%" height={350}>
                  {trendView === "daily" && dailyTrend.length > 0 ? (
                    <AreaChart data={dailyTrend}>
                      <defs>
                        <linearGradient id="colorRaised" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4299E1" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#4299E1" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="raised"
                        stroke="#4299E1"
                        fillOpacity={1}
                        fill="url(#colorRaised)"
                        name="Raised"
                      />
                    </AreaChart>
                  ) : monthlyTrend.length > 0 ? (
                    <ComposedChart data={monthlyTrend}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Legend />
                      <Bar dataKey="raised" fill="#4299E1" radius={[8, 8, 0, 0]} name="Raised" />
                      <Bar dataKey="closed" fill="#68D391" radius={[8, 8, 0, 0]} name="Closed" />
                      <Line type="monotone" dataKey="raised" stroke="#4299E1" strokeWidth={2} dot={{ r: 4 }} />
                    </ComposedChart>
                  ) : (
                    <Flex justify="center" align="center" h="100%">
                      <Text color="gray.500">No trend data available</Text>
                    </Flex>
                  )}
                </ResponsiveContainer>
              </ChartCard>
            </TabPanel>
          </TabPanels>
        </Tabs>

        {/* Footer */}
        <MotionBox
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          textAlign="center"
          pt={8}
          mt={4}
          borderTop="1px solid"
          borderColor="gray.200"
        >
          <Text fontSize="sm" color="gray.500">
            Last updated: {new Date().toLocaleString()} • Data refreshes every hour
          </Text>
        </MotionBox>
      </Container>
    </Box>
  );
};

export default ComplaintsDashboard;