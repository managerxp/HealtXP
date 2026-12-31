// DrugDashboard.jsx
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Card,
  CardBody,
  CardHeader,
  Flex,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Divider,
  Select,
  Input,
  Button,
  Badge,
  Icon,
  Tag,
  HStack,
  VStack,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Alert,
  AlertIcon,
  Spinner,
  useToast,
  Grid,
  GridItem,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Wrap,
  WrapItem,
  FormControl,
  FormLabel,
  Switch,
  RadioGroup,
  Radio,
  Stack,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Center,
  Tooltip,
  Avatar,
  AvatarGroup,
  Progress,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Skeleton,
  SkeletonCircle,
  SkeletonText,
  IconButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider
} from '@chakra-ui/react';
import {
  FaMedkit,
  FaUserInjured,
  FaChartLine,
  FaCalendarAlt,
  FaSearch,
  FaFilter,
  FaPills,
  FaWarehouse,
  FaUserMd,
  FaHistory,
  FaTable,
  FaChartBar,
  FaCalendarDay,
  FaEye,
  FaSortAmountDown,
  FaSortAmountUp,
  FaCalendarWeek,
  FaCalendarCheck,
  FaBoxOpen,
  FaClipboardCheck,
  FaPrescriptionBottle,
  FaCapsules,
  FaSyringe,
  FaTablets,
  FaFlask,
  FaVial,
  FaChevronRight,
  FaDownload,
  FaPrint,
  FaShare,
  FaEllipsisV,
  FaRedo,
  FaChevronDown,
  FaFileExport
} from 'react-icons/fa';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  ComposedChart
} from '../components/rechartsCompat';
import axios from 'axios';
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import {useAuth} from '../context/AuthContext';

const BaseUrl = import .meta.env.VITE_API_URL;

const MedicineDashboard = () => {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filteredData, setFilteredData] = useState([]);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().setDate(new Date().getDate() - 30)),
    endDate: new Date()
  });
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const [timeFilter, setTimeFilter] = useState('daily');
  const [selectedItem, setSelectedItem] = useState('all');
  const [viewMode, setViewMode] = useState('chart');
  const [sortBy, setSortBy] = useState('date_desc');
  const [summaryStats, setSummaryStats] = useState({
    totalIssues: 0,
    totalPatients: 0,
    totalItems: 0,
    uniqueItems: 0,
    avgItemsPerIssue: 0,
    topItem: { name: '', count: 0 }
  });
  const [graphData, setGraphData] = useState([]);
  const [itemData, setItemData] = useState([]);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();

  useEffect(() => {
    fetchIssues();
  }, []);

  useEffect(() => {
    if (issues.length > 0) {
      processData();
    }
  }, [issues, dateRange, timeFilter, selectedItem, sortBy]);

  const fetchIssues = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${BaseUrl}/drug-issues?hospital_id=${hospitalId}`);
      if (response.data.success) {
        setIssues(response.data.data || []);
      } else {
        throw new Error('Failed to fetch data');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch drug issues data',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const processData = () => {
    let filtered = issues.filter(issue => {
      const issueDate = new Date(issue.issue_date);
      return issueDate >= dateRange.startDate && issueDate <= dateRange.endDate;
    });

    if (selectedItem !== 'all') {
      filtered = filtered.filter(issue =>
        issue.medicines_issued?.some(med => med.item_name === selectedItem)
      );
    }

    filtered.sort((a, b) => {
      const dateA = new Date(a.issue_date);
      const dateB = new Date(b.issue_date);
      const itemsA = a.medicines_issued?.length || 0;
      const itemsB = b.medicines_issued?.length || 0;

      switch (sortBy) {
        case 'date_desc': return dateB - dateA;
        case 'date_asc': return dateA - dateB;
        case 'items_desc': return itemsB - itemsA;
        case 'items_asc': return itemsA - itemsB;
        default: return dateB - dateA;
      }
    });

    setFilteredData(filtered);
    calculateStats(filtered);
    prepareGraphData(filtered);
    prepareItemData(filtered);
  };

  const calculateStats = (data) => {
    const totalIssues = data.length;
    const uniquePatients = [...new Set(data.map(issue => issue.patient_id))].length;
    
    let totalItems = 0;
    const itemCounts = {};
    const uniqueItemsSet = new Set();

    data.forEach(issue => {
      issue.medicines_issued?.forEach(med => {
        totalItems += med.dispensed_quantity || 0;
        const itemName = med.item_name || 'Unknown';
        itemCounts[itemName] = (itemCounts[itemName] || 0) + (med.dispensed_quantity || 0);
        uniqueItemsSet.add(itemName);
      });
    });

    const uniqueItems = uniqueItemsSet.size;
    const avgItemsPerIssue = totalIssues > 0 ? totalItems / totalIssues : 0;
    
    const topItem = Object.entries(itemCounts)
      .sort(([,a], [,b]) => b - a)[0] || ['None', 0];

    setSummaryStats({
      totalIssues,
      totalPatients: uniquePatients,
      totalItems,
      uniqueItems,
      avgItemsPerIssue,
      topItem: { name: topItem[0], count: topItem[1] }
    });
  };

  const prepareGraphData = (data) => {
    const dateMap = {};
    
    data.forEach(issue => {
      const date = new Date(issue.issue_date);
      let key;
      
      switch (timeFilter) {
        case 'daily':
          key = date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
          break;
        case 'weekly':
          const weekNum = Math.floor((date.getDate() - 1) / 7) + 1;
          key = `Week ${weekNum}, ${date.toLocaleDateString('en-IN', { month: 'short' })}`;
          break;
        case 'monthly':
          key = date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
          break;
        default:
          key = date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      }
      
      if (!dateMap[key]) {
        dateMap[key] = {
          date: key,
          issues: 0,
          items: 0,
          patients: new Set(),
          itemTypes: new Set()
        };
      }
      
      dateMap[key].issues += 1;
      issue.medicines_issued?.forEach(med => {
        dateMap[key].items += med.dispensed_quantity || 0;
        dateMap[key].itemTypes.add(med.item_name);
      });
      dateMap[key].patients.add(issue.patient_id);
    });
    
    const graphDataArray = Object.values(dateMap).map(item => ({
      ...item,
      patients: item.patients.size,
      itemTypes: item.itemTypes.size
    }));
    
    setGraphData(graphDataArray);
  };

  const prepareItemData = (data) => {
    const itemMap = {};
    
    data.forEach(issue => {
      issue.medicines_issued?.forEach(med => {
        const itemName = med.item_name || 'Unknown';
        if (!itemMap[itemName]) {
          itemMap[itemName] = {
            name: itemName,
            quantity: 0,
            issues: 0,
            lastIssued: new Date(issue.issue_date),
            patients: new Set()
          };
        }
        
        itemMap[itemName].quantity += med.dispensed_quantity || 0;
        itemMap[itemName].issues += 1;
        itemMap[itemName].patients.add(issue.patient_id);
        if (new Date(issue.issue_date) > itemMap[itemName].lastIssued) {
          itemMap[itemName].lastIssued = new Date(issue.issue_date);
        }
      });
    });
    
    const itemDataArray = Object.values(itemMap)
      .sort((a, b) => b.quantity - a.quantity)
      .map(item => ({
        ...item,
        patients: item.patients.size,
        avgPerIssue: item.quantity / item.issues
      }));
    
    setItemData(itemDataArray);
  };

  const getUniqueItems = () => {
    const items = new Set();
    issues.forEach(issue => {
      issue.medicines_issued?.forEach(med => {
        if (med.item_name) items.add(med.item_name);
      });
    });
    return Array.from(items).sort();
  };

  const getItemIcon = (itemName) => {
    const lowerName = itemName.toLowerCase();
    if (lowerName.includes('tablet')) return FaTablets;
    if (lowerName.includes('capsule')) return FaCapsules;
    if (lowerName.includes('syrup')) return FaSyringe;
    if (lowerName.includes('injection') || lowerName.includes('inject')) return FaSyringe;
    if (lowerName.includes('solution') || lowerName.includes('drops')) return FaFlask;
    if (lowerName.includes('vial')) return FaVial;
    return FaPills;
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const handleViewDetails = (issue) => {
    setSelectedIssue(issue);
    onOpen();
  };

  const handleRefresh = () => {
    fetchIssues();
    toast({
      title: 'Data Refreshed',
      description: 'Latest data has been loaded',
      status: 'success',
      duration: 2000,
      isClosable: true,
    });
  };

  const CustomDateInput = React.forwardRef(({ value, onClick }, ref) => (
    <Input
      value={value}
      onClick={onClick}
      ref={ref}
      placeholder="Select date range"
      readOnly
      cursor="pointer"
      _hover={{ borderColor: 'gray.400' }}
      bg="white"
      borderColor="gray.200"
    />
  ));

  if (loading) {
    return (
      <Container maxW="container.xl" py={8}>
        <Skeleton height="40px" mb={6} />
        <SimpleGrid columns={{ base: 1, md: 2, lg: 5 }} spacing={5} mb={8}>
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} height="100px" borderRadius="lg" />
          ))}
        </SimpleGrid>
        <Skeleton height="400px" borderRadius="lg" />
      </Container>
    );
  }

  return (
    <Container maxW="container.xl" py={8}>
      {/* Header with Breadcrumb */}
      <Box mb={8}>
        <Breadcrumb spacing="8px" separator={<FaChevronRight size="12px" />} mb={6}>
          <BreadcrumbItem>
            <BreadcrumbLink href="#">Pharmacy</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbLink href="#">Analytics</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>
            <BreadcrumbLink color="blue.600" fontWeight="medium">Issuance Dashboard</BreadcrumbLink>
          </BreadcrumbItem>
        </Breadcrumb>

        <Flex align="center" justify="space-between" mb={6}>
          <Box>
            <Heading size="xl" color="gray.800" fontWeight="600" mb={2}>
              Medication Issuance Analytics
            </Heading>
            <Text color="gray.600">
              Monitor and analyze drug dispensing patterns and trends
            </Text>
          </Box>
          <HStack spacing={3}>
            <Button
              leftIcon={<FaFileExport />}
              variant="outline"
              size="sm"
              borderColor="gray.300"
              _hover={{ bg: 'gray.50' }}
            >
              Export
            </Button>
            <Button
              leftIcon={<FaPrint />}
              variant="outline"
              size="sm"
              borderColor="gray.300"
              _hover={{ bg: 'gray.50' }}
            >
              Print
            </Button>
            <Menu>
              <MenuButton
                as={IconButton}
                icon={<FaEllipsisV />}
                variant="outline"
                size="sm"
                borderColor="gray.300"
                _hover={{ bg: 'gray.50' }}
              />
              <MenuList>
                <MenuItem icon={<FaDownload />}>Download Report</MenuItem>
                <MenuItem icon={<FaShare />}>Share Dashboard</MenuItem>
                <MenuDivider />
                <MenuItem icon={<FaRedo />} onClick={handleRefresh}>
                  Refresh Data
                </MenuItem>
              </MenuList>
            </Menu>
          </HStack>
        </Flex>
      </Box>

      {/* Key Metrics */}
      <SimpleGrid columns={{ base: 1, md: 2, lg: 5 }} spacing={5} mb={8}>
        <Card variant="outline" borderColor="gray.200" borderRadius="lg" boxShadow="sm">
          <CardBody>
            <Stat>
              <StatLabel color="gray.600" fontSize="sm" fontWeight="500">Total Issues</StatLabel>
              <StatNumber fontSize="2xl" color="gray.800">{summaryStats.totalIssues}</StatNumber>
              <StatHelpText fontSize="sm" color="gray.500">
                <Flex align="center" gap={1}>
                  <Icon as={FaClipboardCheck} /> Prescriptions processed
                </Flex>
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card variant="outline" borderColor="gray.200" borderRadius="lg" boxShadow="sm">
          <CardBody>
            <Stat>
              <StatLabel color="gray.600" fontSize="sm" fontWeight="500">Patients Served</StatLabel>
              <StatNumber fontSize="2xl" color="gray.800">{summaryStats.totalPatients}</StatNumber>
              <StatHelpText fontSize="sm" color="gray.500">
                <Flex align="center" gap={1}>
                  <Icon as={FaUserInjured} /> Unique patients
                </Flex>
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card variant="outline" borderColor="gray.200" borderRadius="lg" boxShadow="sm">
          <CardBody>
            <Stat>
              <StatLabel color="gray.600" fontSize="sm" fontWeight="500">Items Issued</StatLabel>
              <StatNumber fontSize="2xl" color="gray.800">{summaryStats.totalItems}</StatNumber>
              <StatHelpText fontSize="sm" color="gray.500">
                <Flex align="center" gap={1}>
                  <Icon as={FaBoxOpen} /> Total units dispensed
                </Flex>
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card variant="outline" borderColor="gray.200" borderRadius="lg" boxShadow="sm">
          <CardBody>
            <Stat>
              <StatLabel color="gray.600" fontSize="sm" fontWeight="500">Unique Items</StatLabel>
              <StatNumber fontSize="2xl" color="gray.800">{summaryStats.uniqueItems}</StatNumber>
              <StatHelpText fontSize="sm" color="gray.500">
                <Flex align="center" gap={1}>
                  <Icon as={FaPills} /> Different medications
                </Flex>
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card variant="outline" borderColor="gray.200" borderRadius="lg" boxShadow="sm">
          <CardBody>
            <Stat>
              <StatLabel color="gray.600" fontSize="sm" fontWeight="500">Top Item</StatLabel>
              <StatNumber fontSize="lg" color="gray.800" noOfLines={1}>
                {summaryStats.topItem.name}
              </StatNumber>
              <StatHelpText fontSize="sm" color="gray.500">
                {summaryStats.topItem.count} units issued
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Filters Section */}
      <Card variant="outline" borderColor="gray.200" borderRadius="lg" boxShadow="sm" mb={8}>
        <CardBody>
          <Grid templateColumns={{ base: '1fr', lg: 'repeat(3, 1fr)' }} gap={6}>
            {/* Date Range */}
            <GridItem>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600" color="gray.700" mb={2}>
                  <Flex align="center" gap={2}>
                    <Icon as={FaCalendarAlt} color="gray.500" /> Date Range
                  </Flex>
                </FormLabel>
                <HStack>
                  <Box flex={1}>
                    <DatePicker
                      selected={dateRange.startDate}
                      onChange={(date) => setDateRange(prev => ({ ...prev, startDate: date }))}
                      selectsStart
                      startDate={dateRange.startDate}
                      endDate={dateRange.endDate}
                      dateFormat="dd MMM yyyy"
                      customInput={<CustomDateInput />}
                      maxDate={dateRange.endDate}
                    />
                  </Box>
                  <Text color="gray.500">to</Text>
                  <Box flex={1}>
                    <DatePicker
                      selected={dateRange.endDate}
                      onChange={(date) => setDateRange(prev => ({ ...prev, endDate: date }))}
                      selectsEnd
                      startDate={dateRange.startDate}
                      endDate={dateRange.endDate}
                      minDate={dateRange.startDate}
                      maxDate={new Date()}
                      dateFormat="dd MMM yyyy"
                      customInput={<CustomDateInput />}
                    />
                  </Box>
                </HStack>
              </FormControl>
            </GridItem>

            {/* Item Filter */}
            <GridItem>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600" color="gray.700" mb={2}>
                  <Flex align="center" gap={2}>
                    <Icon as={FaPills} color="gray.500" /> Filter by Item
                  </Flex>
                </FormLabel>
                <Select
                  value={selectedItem}
                  onChange={(e) => setSelectedItem(e.target.value)}
                  placeholder="All Items"
                  size="md"
                  borderRadius="lg"
                  borderColor="gray.300"
                  _hover={{ borderColor: 'gray.400' }}
                  focusBorderColor="blue.500"
                >
                  {getUniqueItems().map(item => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </Select>
              </FormControl>
            </GridItem>

            {/* Time View */}
            <GridItem>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600" color="gray.700" mb={2}>
                  <Flex align="center" gap={2}>
                    <Icon as={FaChartLine} color="gray.500" /> View By
                  </Flex>
                </FormLabel>
                <RadioGroup value={timeFilter} onChange={setTimeFilter}>
                  <Stack direction="row" spacing={4}>
                    <Radio value="daily" colorScheme="blue" size="sm">
                      Daily
                    </Radio>
                    <Radio value="weekly" colorScheme="blue" size="sm">
                      Weekly
                    </Radio>
                    <Radio value="monthly" colorScheme="blue" size="sm">
                      Monthly
                    </Radio>
                  </Stack>
                </RadioGroup>
              </FormControl>
            </GridItem>
          </Grid>

          <Divider my={6} />

          <Flex justify="space-between" align="center">
            <HStack spacing={4}>
              <Button
                size="sm"
                variant="ghost"
                colorScheme="blue"
                onClick={handleRefresh}
                leftIcon={<FaRedo />}
              >
                Refresh
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDateRange({
                    startDate: new Date(new Date().setDate(new Date().getDate() - 30)),
                    endDate: new Date()
                  });
                  setSelectedItem('all');
                  setTimeFilter('daily');
                }}
              >
                Clear Filters
              </Button>
            </HStack>

            <HStack spacing={4}>
              <Select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                size="sm"
                width="160px"
                borderRadius="lg"
                borderColor="gray.300"
              >
                <option value="date_desc">Newest First</option>
                <option value="date_asc">Oldest First</option>
                <option value="items_desc">Most Items First</option>
                <option value="items_asc">Fewest Items First</option>
              </Select>
            </HStack>
          </Flex>
        </CardBody>
      </Card>

      {/* Main Content Tabs */}
      <Tabs variant="line" colorScheme="blue">
        <TabList borderBottom="2px solid" borderColor="gray.100">
          <Tab fontWeight="500" py={3} _selected={{ color: 'blue.600', borderBottomColor: 'blue.500' }}>
            <Flex align="center" gap={2}>
              <Icon as={FaChartLine} /> Overview
            </Flex>
          </Tab>
          <Tab fontWeight="500" py={3} _selected={{ color: 'blue.600', borderBottomColor: 'blue.500' }}>
            <Flex align="center" gap={2}>
              <Icon as={FaTable} /> Issuance Records
            </Flex>
          </Tab>
          <Tab fontWeight="500" py={3} _selected={{ color: 'blue.600', borderBottomColor: 'blue.500' }}>
            <Flex align="center" gap={2}>
              <Icon as={FaPills} /> Item Analytics
            </Flex>
          </Tab>
        </TabList>

        <TabPanels>
          {/* Overview Panel */}
          <TabPanel px={0} py={6}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
              <Card variant="outline" borderColor="gray.200" borderRadius="lg">
                <CardHeader pb={3}>
                  <Heading size="md" fontWeight="600">Issuance Trends</Heading>
                  <Text fontSize="sm" color="gray.600">Volume of issues and items over time</Text>
                </CardHeader>
                <CardBody pt={0}>
                  <Box height="320px">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={graphData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
                        <XAxis 
                          dataKey="date" 
                          fontSize={11}
                          tick={{ fill: '#666' }}
                        />
                        <YAxis 
                          fontSize={11}
                          tick={{ fill: '#666' }}
                        />
                        <RechartsTooltip 
                          contentStyle={{ 
                            backgroundColor: 'white',
                            border: '1px solid #E5E5E5',
                            borderRadius: '6px',
                            padding: '12px',
                            fontSize: '13px',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                          }}
                        />
                        <Legend 
                          verticalAlign="top"
                          height={36}
                          iconType="circle"
                          fontSize={11}
                        />
                        <Area 
                          type="monotone" 
                          dataKey="issues" 
                          name="Issues"
                          stroke="#3182CE" 
                          fill="#3182CE"
                          fillOpacity={0.1}
                          strokeWidth={2}
                          dot={{ strokeWidth: 2, r: 3 }}
                        />
                        <Area 
                          type="monotone" 
                          dataKey="items" 
                          name="Items"
                          stroke="#38A169" 
                          fill="#38A169"
                          fillOpacity={0.1}
                          strokeWidth={2}
                          dot={{ strokeWidth: 2, r: 3 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </Box>
                </CardBody>
              </Card>

              <Card variant="outline" borderColor="gray.200" borderRadius="lg">
                <CardHeader pb={3}>
                  <Heading size="md" fontWeight="600">Top Items Performance</Heading>
                  <Text fontSize="sm" color="gray.600">Most frequently issued items</Text>
                </CardHeader>
                <CardBody pt={0}>
                  <Box height="320px">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={itemData.slice(0, 8)}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
                        <XAxis 
                          dataKey="name" 
                          fontSize={10}
                          angle={-45}
                          textAnchor="end"
                          height={60}
                          tick={{ fill: '#666' }}
                        />
                        <YAxis 
                          fontSize={11}
                          tick={{ fill: '#666' }}
                        />
                        <RechartsTooltip 
                          contentStyle={{ 
                            backgroundColor: 'white',
                            border: '1px solid #E5E5E5',
                            borderRadius: '6px',
                            padding: '12px',
                            fontSize: '13px',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                          }}
                        />
                        <Legend 
                          verticalAlign="top"
                          height={36}
                          iconType="circle"
                          fontSize={11}
                        />
                        <Bar 
                          dataKey="quantity" 
                          name="Quantity"
                          fill="#4299E1"
                          radius={[4, 4, 0, 0]}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="avgPerIssue" 
                          name="Avg per Issue"
                          stroke="#ED8936"
                          strokeWidth={2}
                          dot={{ strokeWidth: 2, r: 3 }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </Box>
                </CardBody>
              </Card>
            </SimpleGrid>
          </TabPanel>

          {/* Issuance Records Panel */}
          <TabPanel px={0} py={6}>
            <Card variant="outline" borderColor="gray.200" borderRadius="lg">
              <CardHeader>
                <Flex justify="space-between" align="center">
                  <Box>
                    <Heading size="md" fontWeight="600">Issuance Records</Heading>
                    <Text fontSize="sm" color="gray.600">
                      {filteredData.length} issues found
                    </Text>
                  </Box>
                  <Badge colorScheme="blue" fontSize="sm" px={3} py={1} borderRadius="full">
                    Current Period
                  </Badge>
                </Flex>
              </CardHeader>
              <CardBody pt={0}>
                <Box overflowX="auto">
                  <Table variant="simple" size="md">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Issue ID</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Date</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Patient</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Items</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Quantity</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Staff</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm"></Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {filteredData.slice(0, 15).map((issue) => (
                        <Tr key={issue.issue_id} _hover={{ bg: 'gray.50' }} borderBottom="1px solid" borderColor="gray.100">
                          <Td fontWeight="500">#{issue.issue_id}</Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontSize="sm">
                                {formatDate(issue.issue_date)}
                              </Text>
                              <Text fontSize="sm" color="gray.500">
                                {new Date(issue.issue_date).toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </Text>
                            </VStack>
                          </Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontSize="sm" fontWeight="500">
                                {issue.patient_first_name} {issue.patient_last_name}
                              </Text>
                              <Text fontSize="sm" color="gray.500">
                                ID: {issue.patient_id}
                              </Text>
                            </VStack>
                          </Td>
                          <Td>
                            <HStack spacing={2}>
                              <AvatarGroup size="xs" max={3}>
                                {issue.medicines_issued?.slice(0, 3).map((med, idx) => (
                                  <Tooltip key={idx} label={med.item_name}>
                                    <Avatar
                                      icon={<Icon as={getItemIcon(med.item_name)} />}
                                      bg="blue.50"
                                      color="blue.600"
                                      size="xs"
                                      border="none"
                                    />
                                  </Tooltip>
                                ))}
                              </AvatarGroup>
                              {issue.medicines_issued?.length > 3 && (
                                <Text fontSize="sm" color="gray.500">
                                  +{issue.medicines_issued.length - 3}
                                </Text>
                              )}
                            </HStack>
                          </Td>
                          <Td>
                            <Text fontWeight="500">
                              {issue.medicines_issued?.reduce((sum, med) => sum + (med.dispensed_quantity || 0), 0)}
                            </Text>
                          </Td>
                          <Td>
                            <Text fontSize="sm">
                              {issue.issued_by_first_name} {issue.issued_by_last_name}
                            </Text>
                          </Td>
                          <Td>
                            <Button
                              size="xs"
                              variant="ghost"
                              colorScheme="blue"
                              onClick={() => handleViewDetails(issue)}
                              rightIcon={<FaChevronRight size="10px" />}
                            >
                              View
                            </Button>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
                {filteredData.length > 15 && (
                  <Flex justify="center" mt={6}>
                    <Button variant="outline" size="sm" borderColor="gray.300">
                      Load More Records
                    </Button>
                  </Flex>
                )}
              </CardBody>
            </Card>
          </TabPanel>

          {/* Item Analytics Panel */}
          <TabPanel px={0} py={6}>
            <Card variant="outline" borderColor="gray.200" borderRadius="lg">
              <CardHeader>
                <Heading size="md" fontWeight="600">Item Analytics</Heading>
                <Text fontSize="sm" color="gray.600">
                  Performance metrics for all medication items
                </Text>
              </CardHeader>
              <CardBody pt={0}>
                <Box overflowX="auto">
                  <Table variant="simple" size="md">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Item Name</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Total Quantity</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Issues</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Patients</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Avg/Issue</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Last Issued</Th>
                        <Th color="gray.600" fontWeight="600" fontSize="sm">Trend</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {itemData.map((item, index) => (
                        <Tr key={index} _hover={{ bg: 'gray.50' }} borderBottom="1px solid" borderColor="gray.100">
                          <Td>
                            <Flex align="center" gap={3}>
                              <Box bg="blue.50" p={2} borderRadius="md">
                                <Icon as={getItemIcon(item.name)} color="blue.600" size="14px" />
                              </Box>
                              <Box>
                                <Text fontWeight="500">{item.name}</Text>
                                <Text fontSize="sm" color="gray.500" noOfLines={1}>
                                  {item.drug_name || 'Generic medication'}
                                </Text>
                              </Box>
                            </Flex>
                          </Td>
                          <Td>
                            <Text fontSize="lg" fontWeight="600">
                              {item.quantity}
                            </Text>
                          </Td>
                          <Td>
                            <Badge colorScheme="blue" variant="subtle" px={2} py={1} borderRadius="md">
                              {item.issues}
                            </Badge>
                          </Td>
                          <Td>
                            <Badge colorScheme="green" variant="subtle" px={2} py={1} borderRadius="md">
                              {item.patients}
                            </Badge>
                          </Td>
                          <Td>
                            <Text fontWeight="500">
                              {item.avgPerIssue.toFixed(1)}
                            </Text>
                          </Td>
                          <Td>
                            <Text fontSize="sm" color="gray.700">
                              {formatDate(item.lastIssued)}
                            </Text>
                          </Td>
                          <Td>
                            <Box w="100px">
                              <Progress 
                                value={Math.min(100, (item.quantity / (itemData[0]?.quantity || 1)) * 100)} 
                                size="sm" 
                                colorScheme="blue"
                                borderRadius="full"
                                bg="blue.50"
                              />
                            </Box>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </CardBody>
            </Card>
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* Issue Details Modal */}
      {selectedIssue && (
        <Modal isOpen={isOpen} onClose={onClose} size="4xl">
          <ModalOverlay />
          <ModalContent borderRadius="lg">
            <ModalHeader borderBottom="1px solid" borderColor="gray.200">
              <Flex align="center" justify="space-between">
                <Box>
                  <Heading size="md" fontWeight="600">Issue Details</Heading>
                  <Text fontSize="sm" color="gray.600">
                    Issue #{selectedIssue.issue_id}, {formatDate(selectedIssue.issue_date)}
                  </Text>
                </Box>
                <Badge colorScheme="green" px={3} py={1} borderRadius="full">
                  Completed
                </Badge>
              </Flex>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py={6}>
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                <Box>
                  <Heading size="sm" mb={4} color="gray.700" fontWeight="600">Issue Information</Heading>
                  <VStack spacing={3} align="stretch">
                    <InfoItem label="Issue ID" value={`#${selectedIssue.issue_id}`} />
                    <InfoItem label="Fulfillment ID" value={`#${selectedIssue.fulfillment_id}`} />
                    <InfoItem label="Prescription ID" value={`#${selectedIssue.prescription_id}`} />
                    <InfoItem 
                      label="Date & Time" 
                      value={new Date(selectedIssue.issue_date).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short'
                      })} 
                    />
                    <InfoItem label="Remarks" value={selectedIssue.remarks || 'No remarks'} />
                  </VStack>
                </Box>

                <Box>
                  <Heading size="sm" mb={4} color="gray.700" fontWeight="600">Personnel Information</Heading>
                  <VStack spacing={3} align="stretch">
                    <InfoItem 
                      label="Patient" 
                      value={`${selectedIssue.patient_first_name} ${selectedIssue.patient_last_name} (ID: ${selectedIssue.patient_id})`} 
                    />
                    <InfoItem 
                      label="Issued By" 
                      value={`${selectedIssue.issued_by_first_name} ${selectedIssue.issued_by_last_name}`} 
                    />
                  </VStack>
                </Box>
              </SimpleGrid>

              <Divider my={6} />

              <Heading size="sm" mb={4} color="gray.700" fontWeight="600">Items Issued</Heading>
              <Box overflowX="auto">
                <Table size="md" variant="simple">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th color="gray.600" fontWeight="600" fontSize="sm">Item Name</Th>
                      <Th color="gray.600" fontWeight="600" fontSize="sm">Drug Name</Th>
                      <Th color="gray.600" fontWeight="600" fontSize="sm">Dosage</Th>
                      <Th color="gray.600" fontWeight="600" fontSize="sm">Frequency</Th>
                      <Th color="gray.600" fontWeight="600" fontSize="sm">Batch No</Th>
                      <Th color="gray.600" fontWeight="600" fontSize="sm">Quantity</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {selectedIssue.medicines_issued?.map((med, idx) => (
                      <Tr key={idx} _hover={{ bg: 'gray.50' }}>
                        <Td fontWeight="500">{med.item_name}</Td>
                        <Td>{med.drug_name}</Td>
                        <Td>{med.dosage}</Td>
                        <Td>
                          <Badge colorScheme="purple" variant="subtle" px={2} py={1}>
                            {med.frequency}
                          </Badge>
                        </Td>
                        <Td>
                          <Badge colorScheme="orange" variant="subtle" px={2} py={1}>
                            {med.batch_no}
                          </Badge>
                        </Td>
                        <Td>
                          <Badge colorScheme="blue" px={3} py={1} borderRadius="md">
                            {med.dispensed_quantity}
                          </Badge>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>

              <Box mt={8} p={4} bg="blue.50" borderRadius="md">
                <Flex justify="space-between" align="center">
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={1}>Summary</Text>
                    <Text fontSize="lg" fontWeight="600" color="gray.800">
                      {selectedIssue.medicines_issued?.length || 0} items • 
                      {' '}Total Quantity: {selectedIssue.medicines_issued?.reduce((sum, med) => sum + (med.dispensed_quantity || 0), 0)}
                    </Text>
                  </Box>
                </Flex>
              </Box>
            </ModalBody>
            <ModalFooter borderTop="1px solid" borderColor="gray.200">
              <Button variant="outline" mr={3} onClick={onClose}>
                Close
              </Button>
              <Button colorScheme="blue" leftIcon={<FaPrint />}>
                Print Summary
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </Container>
  );
};

// Reusable InfoItem Component
const InfoItem = ({ label, value }) => (
  <Flex justify="space-between" align="center" py={2} px={1}>
    <Text fontSize="sm" color="gray.600">{label}:</Text>
    <Text fontSize="sm" fontWeight="500">{value}</Text>
  </Flex>
);

export default MedicineDashboard;