// NonMovingItemsReport.jsx
import React, { useEffect, useState, useRef } from "react";
import RSSelect from "react-select";
import {
  Box, Card, Heading, Flex, Button, Text, Table, Thead, Tbody, Tr, Th, Td,
  Input, Grid, useToast, Spinner, Center, VStack, HStack, Badge,
  InputGroup, InputLeftElement, Icon, CardHeader, CardBody,
  TableContainer, Tag, Tooltip, IconButton,
  Stat, StatLabel, StatNumber, StatHelpText,
  SimpleGrid, Wrap, WrapItem, Divider, Modal,
  ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalCloseButton, useDisclosure, Alert,
  AlertIcon, AlertDescription,
  Progress as ChakraProgress,
} from "@chakra-ui/react";

import {
  FiSearch,
  FiFilter,
  FiRefreshCw,
  FiDownload,
  FiPauseCircle,
  FiCalendar,
  FiChevronLeft,
  FiChevronRight,
  FiInfo,
  FiEye,
  FiPrinter,
  FiShare2,
  FiPackage,
  FiAlertTriangle,
  FiTrendingDown,
  FiClock,
  FiDollarSign,
  FiTrendingUp,
} from "react-icons/fi";

import {
  itemMasterAPI,
  storeMasterAPI,
  itemsSubcategoryMasterAPI,
  stockAPI
} from "../../../utils/api";

const NonMovingItemsReport = () => {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const isMounted = useRef(true);

  const [loading, setLoading] = useState(false);
  const [itemsList, setItemsList] = useState([]);
  const [storesList, setStoresList] = useState([]);
  const [categoryList, setCategoryList] = useState([]);
  const [data, setData] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [topNonMovingItems, setTopNonMovingItems] = useState([]);

  const [meta, setMeta] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 0
  });

  const [filters, setFilters] = useState({
    item_id: null,
    store_id: null,
    category_id: null,
    q: "",
    days: 90,
    risk_level: "",
  });

  const [summary, setSummary] = useState({
    total_nonmoving: 0,
    total_items: 0,
    avg_days: 0,
    value_at_risk: 0,
    critical_nonmoving: 0,
    longest_nonmoving: 0
  });

  useEffect(() => {
    isMounted.current = true;
    loadLookups();
    fetchNonMoving();
    return () => { isMounted.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadLookups = async () => {
    try {
      const [itemsRes, storesRes, catRes] = await Promise.all([
        itemMasterAPI.getAllItemsWithSpecifications(),
        storeMasterAPI.getAllStores(),
        itemsSubcategoryMasterAPI.getAllCategories?.()
      ]);

      if (!isMounted.current) return;
      setItemsList(itemsRes?.data?.data || itemsRes?.data || []);
      setStoresList(storesRes?.data?.data || storesRes?.data || []);
      setCategoryList(catRes?.data?.data || catRes?.data || []);
    } catch (err) {
      console.error("Failed to load lookups", err);
      if (!isMounted.current) return;
      toast({
        title: "Data load error",
        description: "Could not load items, stores, or categories",
        status: "error",
        duration: 3000,
        position: "top"
      });
    }
  };

  const buildParams = (override = {}) => {
    const p = {
      page: meta.page,
      limit: meta.limit,
      ...filters,
      ...override
    };
    Object.keys(p).forEach(k => {
      if (p[k] === null || p[k] === "") delete p[k];
    });
    return p;
  };

  const fetchNonMoving = async (override = {}) => {
    setLoading(true);
    try {
      const res = await stockAPI.getNonMovingItemsReport(buildParams(override));
      const resp = res?.data || res;

      if (!isMounted.current) return;

      const newMeta = resp.meta || { page: 1, limit: 20, total: 0, pages: 0 };
      setData(resp.data || []);
      setMeta(newMeta);

      if (resp.summary) {
        setSummary({
          total_nonmoving: Number(resp.summary.total_nonmoving || 0),
          total_items: Number(resp.summary.total_items || newMeta.total || 0),
          avg_days: Number(resp.summary.avg_days || 0),
          value_at_risk: Number(resp.summary.value_at_risk || 0),
          critical_nonmoving: Number(resp.summary.critical_nonmoving || 0),
          longest_nonmoving: Number(resp.summary.longest_nonmoving || 0),
        });
      } else {
        calculateSummary(resp.data || [], newMeta.total || 0);
      }

      calculateTopNonMovingItems(resp.data || []);
    } catch (err) {
      console.error("Non-moving report fetch error:", err);
      if (!isMounted.current) return;
      toast({
        title: "Failed to load non-moving report",
        description: err.response?.data?.error || err.message,
        status: "error",
        duration: 3000,
        position: "top"
      });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  const goToPage = (n) => fetchNonMoving({ page: n });
  const changeLimit = (n) => fetchNonMoving({ page: 1, limit: n });

  const calculateSummary = (rows, total) => {
    let total_days = 0;
    let value_at_risk = 0;
    let critical_nonmoving = 0;
    let longest_nonmoving = 0;

    rows.forEach(row => {
      const d = Number(row.days_since_issue || 0);
      total_days += d;
      value_at_risk += Number(row.stock_value || 0);
      if (d >= 180) critical_nonmoving++;
      if (d > longest_nonmoving) longest_nonmoving = d;
    });

    const total_nonmoving = total || rows.length;
    setSummary({
      total_nonmoving,
      total_items: total_nonmoving,
      avg_days: rows.length > 0 ? Math.round(total_days / rows.length) : 0,
      value_at_risk,
      critical_nonmoving,
      longest_nonmoving
    });
  };

  const calculateTopNonMovingItems = (rows) => {
    const sorted = [...rows]
      .sort((a, b) => Number(b.days_since_issue || 0) - Number(a.days_since_issue || 0))
      .slice(0, 3);
    setTopNonMovingItems(sorted);
  };

  const clearFilters = () => {
    const cleared = {
      item_id: null,
      store_id: null,
      category_id: null,
      q: "",
      days: 90,
      risk_level: "",
    };
    setFilters(cleared);
    fetchNonMoving({ page: 1, ...cleared });
    toast({ title: "Filters cleared", status: "success", duration: 1500, position: "top" });
  };

  const exportReport = () => {
    toast({
      title: "Generating export...",
      description: "Your non-moving report will be ready shortly",
      status: "info",
      duration: 2000,
      isClosable: true,
      position: "top"
    });
  };

  const viewItemDetails = (item) => {
    setSelectedItem(item);
    onOpen();
  };

  const getNonMovingLevel = (days) => {
    const d = Number(days || 0);
    if (d >= 365) return { color: "red", label: "Obsolete", bg: "red.50", severity: 100 };
    if (d >= 180) return { color: "orange", label: "Critical", bg: "orange.50", severity: 80 };
    if (d >= 90) return { color: "yellow", label: "High Risk", bg: "yellow.50", severity: 60 };
    return { color: "blue", label: "At Risk", bg: "blue.50", severity: 40 };
  };

  const fmtNum = (v, digits = 0) =>
    Number(v || 0).toLocaleString("en-IN", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });

  const fmtCurrency = (v) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(v || 0);

  const paginationPages = () => {
    const totalPages = Math.max(1, meta.pages);
    const cur = meta.page;
    let start = Math.max(1, cur - 2);
    let end = Math.min(totalPages, start + 4);
    start = Math.max(1, end - 4);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  };

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      {/* Header */}
      <Box
        bg="linear-gradient(135deg, #4A3FD1 0%, #A78BFA 100%)"
        borderRadius="xl" p={8} mb={8} color="white"
        boxShadow="xl" position="relative" overflow="hidden"
      >
        <Box position="absolute" top="-50px" right="-50px" w="200px" h="200px"
          bg="rgba(255,255,255,0.1)" borderRadius="full" />
        <Box position="absolute" bottom="-30px" left="-30px" w="150px" h="150px"
          bg="rgba(255,255,255,0.05)" borderRadius="full" />

        <Flex justify="space-between" align="center" w="full" position="relative" zIndex={1}>
          <VStack align="flex-start" spacing={3}>
            <Heading size="2xl" fontWeight="bold" letterSpacing="-0.5px">
              Non-Moving Inventory Dashboard
            </Heading>
            <Text fontSize="lg" opacity={0.9} maxW="600px">
              Identify stagnant inventory and optimize stock movement
            </Text>
            <Wrap spacing={3} pt={2}>
              <WrapItem>
                <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full">
                  <HStack spacing={1}>
                    <FiClock />
                    <Text>Threshold: {filters.days} days</Text>
                  </HStack>
                </Badge>
              </WrapItem>
              <WrapItem>
                <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full">
                  Proactive Monitoring
                </Badge>
              </WrapItem>
              {summary.critical_nonmoving > 0 && (
                <WrapItem>
                  <Badge colorScheme="red" px={3} py={1} borderRadius="full">
                    {summary.critical_nonmoving} Critical Items
                  </Badge>
                </WrapItem>
              )}
            </Wrap>
          </VStack>

          <HStack spacing={3}>
            <Tooltip label="Print Report">
              <IconButton icon={<FiPrinter />} bg="white" color="#4A3FD1"
                _hover={{ bg: "gray.100" }} size="lg" aria-label="Print" borderRadius="lg" />
            </Tooltip>
            <Tooltip label="Share Insights">
              <IconButton icon={<FiShare2 />} bg="white" color="#4A3FD1"
                _hover={{ bg: "gray.100" }} size="lg" aria-label="Share" borderRadius="lg" />
            </Tooltip>
            <Button leftIcon={<FiDownload />} bg="white" color="#4A3FD1"
              _hover={{ bg: "gray.100" }} size="lg" onClick={exportReport}
              borderRadius="lg" boxShadow="md">
              Export Report
            </Button>
          </HStack>
        </Flex>
      </Box>

      {/* Critical Alert */}
      {summary.critical_nonmoving > 0 && (
        <Alert status="warning" borderRadius="xl" mb={6} variant="left-accent">
          <AlertIcon />
          <Box flex="1">
            <AlertDescription fontSize="sm" fontWeight="medium">
              <Text as="span" color="orange.800">{summary.critical_nonmoving} critical items</Text>
              {" "}have not moved for over 180 days. Consider clearance or disposal.
            </AlertDescription>
          </Box>
          <Button size="sm" colorScheme="orange" variant="solid">View Critical Items</Button>
        </Alert>
      )}

      {/* Top Stagnant Items (current page) */}
      {topNonMovingItems.length > 0 && (
        <Card shadow="lg" mb={6} borderRadius="xl" border="1px solid" borderColor="purple.200">
          <CardHeader pb={3} bg="purple.50" borderTopRadius="xl">
            <Flex align="center">
              <Icon as={FiAlertTriangle} mr={2} color="purple.600" />
              <Heading size="md" color="purple.700">Top Stagnant Items (current page)</Heading>
            </Flex>
          </CardHeader>
          <CardBody>
            <SimpleGrid columns={[1, 2, 3]} spacing={4}>
              {topNonMovingItems.map((item) => {
                const level = getNonMovingLevel(item.days_since_issue);
                return (
                  <Card key={item.stock_id} bg="purple.50" p={4} borderRadius="lg"
                    border="1px solid" borderColor="purple.200">
                    <Flex align="center" justify="space-between" mb={3}>
                      <Badge colorScheme="purple" fontSize="lg" px={3} py={1} borderRadius="full">
                        #{topNonMovingItems.indexOf(item) + 1}
                      </Badge>
                      <Tag colorScheme={level.color} size="sm" borderRadius="full">{level.label}</Tag>
                    </Flex>
                    <VStack align="flex-start" spacing={2}>
                      <Text fontWeight="bold" fontSize="sm" color="purple.800" noOfLines={1}>
                        {item.item_name}
                      </Text>
                      <Text fontSize="xs" color="purple.600" noOfLines={1}>{item.store_name}</Text>
                      <HStack spacing={2}>
                        <Text fontSize="xs" color="gray.600">Stock:</Text>
                        <Text fontSize="xs" fontWeight="bold" color="purple.700">
                          {fmtNum(item.current_qty, 2)}
                        </Text>
                      </HStack>
                      <HStack spacing={2}>
                        <Text fontSize="xs" color="gray.600">Days stagnant:</Text>
                        <Text fontSize="sm" fontWeight="bold" color="red.600">
                          {fmtNum(item.days_since_issue)}
                        </Text>
                      </HStack>
                    </VStack>
                  </Card>
                );
              })}
            </SimpleGrid>
          </CardBody>
        </Card>
      )}

      {/* Stats Cards */}
      <SimpleGrid columns={[1, 2, 3, 6]} spacing={6} mb={8}>
        <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid" borderColor="blue.500"
          _hover={{ transform: "translateY(-4px)", shadow: "xl" }} transition="all 0.3s ease">
          <CardBody>
            <Flex align="center" justify="space-between">
              <Stat>
                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Non-Moving Items</StatLabel>
                <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">{summary.total_nonmoving}</StatNumber>
                <StatHelpText color="blue.500">Items without movement</StatHelpText>
              </Stat>
              <Box p={3} bg="blue.50" borderRadius="lg" color="blue.500"><FiPauseCircle size={22} /></Box>
            </Flex>
          </CardBody>
        </Card>

        <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid" borderColor="orange.500"
          _hover={{ transform: "translateY(-4px)", shadow: "xl" }} transition="all 0.3s ease">
          <CardBody>
            <Flex align="center" justify="space-between">
              <Stat>
                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Items Checked</StatLabel>
                <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">{summary.total_items}</StatNumber>
                <StatHelpText color="orange.500">Total inventory scanned</StatHelpText>
              </Stat>
              <Box p={3} bg="orange.50" borderRadius="lg" color="orange.500"><FiSearch size={22} /></Box>
            </Flex>
          </CardBody>
        </Card>

        <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid" borderColor="green.500"
          _hover={{ transform: "translateY(-4px)", shadow: "xl" }} transition="all 0.3s ease">
          <CardBody>
            <Flex align="center" justify="space-between">
              <Stat>
                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Avg. Stagnant Days</StatLabel>
                <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">{summary.avg_days}</StatNumber>
                <StatHelpText color="green.500">Per non-moving item</StatHelpText>
              </Stat>
              <Box p={3} bg="green.50" borderRadius="lg" color="green.500"><FiCalendar size={22} /></Box>
            </Flex>
          </CardBody>
        </Card>

        <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid" borderColor="purple.500"
          _hover={{ transform: "translateY(-4px)", shadow: "xl" }} transition="all 0.3s ease">
          <CardBody>
            <Flex align="center" justify="space-between">
              <Stat>
                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Value at Risk</StatLabel>
                <StatNumber fontSize="xl" color="gray.800" fontWeight="bold" noOfLines={1}>
                  {fmtCurrency(summary.value_at_risk)}
                </StatNumber>
                <StatHelpText color="purple.500">Capital tied up</StatHelpText>
              </Stat>
              <Box p={3} bg="purple.50" borderRadius="lg" color="purple.500"><FiDollarSign size={22} /></Box>
            </Flex>
          </CardBody>
        </Card>

        <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid" borderColor="red.500"
          _hover={{ transform: "translateY(-4px)", shadow: "xl" }} transition="all 0.3s ease">
          <CardBody>
            <Flex align="center" justify="space-between">
              <Stat>
                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Critical Items</StatLabel>
                <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">{summary.critical_nonmoving}</StatNumber>
                <StatHelpText color="red.500">≥ 180 days stagnant</StatHelpText>
              </Stat>
              <Box p={3} bg="red.50" borderRadius="lg" color="red.500"><FiAlertTriangle size={22} /></Box>
            </Flex>
          </CardBody>
        </Card>

        <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid" borderColor="yellow.500"
          _hover={{ transform: "translateY(-4px)", shadow: "xl" }} transition="all 0.3s ease">
          <CardBody>
            <Flex align="center" justify="space-between">
              <Stat>
                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Longest Stagnant</StatLabel>
                <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">{summary.longest_nonmoving}</StatNumber>
                <StatHelpText color="yellow.500">Days without movement</StatHelpText>
              </Stat>
              <Box p={3} bg="yellow.50" borderRadius="lg" color="yellow.500"><FiClock size={22} /></Box>
            </Flex>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Filters */}
      <Card shadow="lg" mb={6} borderRadius="xl" border="1px solid" borderColor="gray.200" overflow="hidden">
        <CardHeader bg="gray.50" borderBottom="1px solid" borderColor="gray.200" py={4}>
          <Flex align="center" justify="space-between">
            <HStack spacing={3}>
              <Box p={2} bg="blue.100" borderRadius="md"><FiFilter color="#3B82F6" /></Box>
              <Heading size="md" color="gray.800">Filter & Analyze</Heading>
            </HStack>
            <Tooltip label="Refresh data">
              <IconButton icon={<FiRefreshCw />} onClick={() => fetchNonMoving({ page: 1 })}
                isLoading={loading} variant="ghost" colorScheme="blue" size="sm" aria-label="Refresh" />
            </Tooltip>
          </Flex>
        </CardHeader>

        <CardBody pt={6}>
          <Grid templateColumns={["1fr", "1fr 1fr", "repeat(4, 1fr)"]} gap={4} mb={4}>
            <Box>
              <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Item</Text>
              <RSSelect
                placeholder="Search item..."
                isClearable isSearchable
                menuPortalTarget={document.body}
                options={itemsList.map(it => ({ value: it.item_id, label: it.item_name }))}
                styles={{ control: base => ({ ...base, borderColor: "#E5E5E5", borderRadius: "8px", minHeight: "40px" }) }}
                value={filters.item_id
                  ? { value: filters.item_id, label: itemsList.find(x => x.item_id === filters.item_id)?.item_name || "" }
                  : null}
                onChange={sel => setFilters(f => ({ ...f, item_id: sel?.value || null }))}
              />
            </Box>

            <Box>
              <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Store</Text>
              <RSSelect
                placeholder="Select store..."
                isClearable isSearchable
                menuPortalTarget={document.body}
                options={storesList.map(s => ({ value: s.store_id, label: s.store_name }))}
                styles={{ control: base => ({ ...base, borderColor: "#E5E5E5", borderRadius: "8px", minHeight: "40px" }) }}
                value={filters.store_id
                  ? { value: filters.store_id, label: storesList.find(x => x.store_id === filters.store_id)?.store_name || "" }
                  : null}
                onChange={sel => setFilters(f => ({ ...f, store_id: sel?.value || null }))}
              />
            </Box>

            <Box>
              <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Category</Text>
              <RSSelect
                placeholder="Select category..."
                isClearable isSearchable
                menuPortalTarget={document.body}
                options={categoryList.map(c => ({ value: c.category_id, label: c.category_name || c.category }))}
                styles={{ control: base => ({ ...base, borderColor: "#E5E5E5", borderRadius: "8px", minHeight: "40px" }) }}
                value={filters.category_id
                  ? { value: filters.category_id, label: categoryList.find(x => x.category_id === filters.category_id)?.category_name || "" }
                  : null}
                onChange={sel => setFilters(f => ({ ...f, category_id: sel?.value || null }))}
              />
            </Box>

            <Box>
              <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Non-Moving Days</Text>
              <InputGroup>
                <InputLeftElement><FiCalendar color="#718096" /></InputLeftElement>
                <Input
                  type="number"
                  placeholder="Days threshold"
                  bg="white" borderRadius="8px" borderColor="#E5E5E5"
                  _hover={{ borderColor: "#CBD5E0" }}
                  _focus={{ borderColor: "#3B82F6", boxShadow: "0 0 0 1px #3B82F6" }}
                  value={filters.days}
                  onChange={e => setFilters(f => ({ ...f, days: Number(e.target.value) || 90 }))}
                />
              </InputGroup>
            </Box>
          </Grid>

          <Grid templateColumns={["1fr", "1fr 1fr"]} gap={4} mb={4}>
            <Box>
              <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Search Items</Text>
              <InputGroup>
                <InputLeftElement><FiSearch color="#718096" /></InputLeftElement>
                <Input
                  placeholder="Search item name or specifications..."
                  bg="white" borderRadius="8px" borderColor="#E5E5E5"
                  _hover={{ borderColor: "#CBD5E0" }}
                  _focus={{ borderColor: "#3B82F6", boxShadow: "0 0 0 1px #3B82F6" }}
                  value={filters.q}
                  onChange={e => setFilters(f => ({ ...f, q: e.target.value }))}
                  onKeyDown={e => e.key === "Enter" && fetchNonMoving({ page: 1 })}
                />
              </InputGroup>
            </Box>

            <Box>
              <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Risk Level</Text>
              <select
                style={{
                  width: "100%", padding: "10px", borderRadius: "8px",
                  border: "1px solid #E5E5E5", background: "white",
                  color: "#4A5568", fontSize: "14px", height: "40px"
                }}
                value={filters.risk_level}
                onChange={e => setFilters(f => ({ ...f, risk_level: e.target.value }))}
              >
                <option value="">All Risk Levels</option>
                <option value="critical">Critical (≥180 days)</option>
                <option value="high">High Risk (90–179 days)</option>
                <option value="medium">Medium Risk (60–89 days)</option>
                <option value="low">Low Risk (30–59 days)</option>
              </select>
            </Box>
          </Grid>

          <Divider my={4} />

          <Flex justify="space-between" align="center">
            <HStack spacing={3}>
              <Button leftIcon={<FiSearch />} colorScheme="blue"
                onClick={() => fetchNonMoving({ page: 1 })} isLoading={loading}
                size="md" px={6} borderRadius="lg">
                Apply Filters
              </Button>
              <Button leftIcon={<FiRefreshCw />} variant="outline"
                onClick={clearFilters} size="md" borderRadius="lg">
                Clear All
              </Button>
            </HStack>

            <Badge colorScheme="blue" fontSize="sm" px={4} py={2} borderRadius="full" boxShadow="sm">
              <HStack spacing={2}>
                <FiPackage />
                <Text>{meta.total} non-moving items found</Text>
              </HStack>
            </Badge>
          </Flex>
        </CardBody>
      </Card>

      {/* Table */}
      <Card shadow="lg" borderRadius="xl" border="1px solid" borderColor="gray.200" overflow="hidden">
        <CardHeader bg="gray.50" borderBottom="1px solid" borderColor="gray.200" py={4}>
          <Flex align="center" justify="space-between">
            <HStack spacing={3}>
              <Box p={2} bg="gray.100" borderRadius="md">
                <FiTrendingDown color="#4A5568" />
              </Box>
              <Heading size="md" color="gray.800">Non-Moving Inventory Details</Heading>
              <Badge colorScheme="blue" borderRadius="full" px={3}>
                Page {meta.page} of {Math.max(1, meta.pages)}
              </Badge>
            </HStack>
            <Tooltip label="Table information">
              <IconButton icon={<FiInfo />} variant="ghost" colorScheme="gray" size="sm" aria-label="Info" />
            </Tooltip>
          </Flex>
        </CardHeader>

        <CardBody p={0}>
          {loading ? (
            <Center py={20}>
              <VStack spacing={4}>
                <Spinner size="xl" color="blue.500" thickness="4px" />
                <Text color="gray.600">Analyzing inventory movement...</Text>
                <Text fontSize="sm" color="gray.500">
                  Checking items without movement for {filters.days}+ days
                </Text>
              </VStack>
            </Center>
          ) : (
            <>
              <TableContainer maxH="600px" overflowY="auto">
                <Table size="md" variant="simple">
                  <Thead bg="gray.50" position="sticky" top={0} zIndex={1}>
                    <Tr>
                      <Th color="gray.600" fontWeight="semibold" pl={6}>#</Th>
                      <Th color="gray.600" fontWeight="semibold">Item Details</Th>
                      <Th color="gray.600" fontWeight="semibold">Store</Th>
                      <Th color="gray.600" fontWeight="semibold" isNumeric>Current Stock</Th>
                      <Th color="gray.600" fontWeight="semibold" isNumeric>Days Without Movement</Th>
                      <Th color="gray.600" fontWeight="semibold">Risk Level</Th>
                      <Th color="gray.600" fontWeight="semibold">Actions</Th>
                    </Tr>
                  </Thead>

                  <Tbody>
                    {data.length === 0 ? (
                      <Tr>
                        <Td colSpan={7}>
                          <Center py={16}>
                            <VStack spacing={4}>
                              <Box p={4} bg="green.50" borderRadius="full">
                                <FiTrendingUp size={32} color="#38A169" />
                              </Box>
                              <Text color="gray.600" fontSize="lg">No non-moving items found!</Text>
                              <Text color="gray.500" textAlign="center">
                                All items have had movement within the last {filters.days} days
                              </Text>
                            </VStack>
                          </Center>
                        </Td>
                      </Tr>
                    ) : (
                      data.map((r, i) => {
                        const level = getNonMovingLevel(r.days_since_issue);
                        const progressValue = Math.min(100, (Number(r.days_since_issue || 0) / 365) * 100);

                        return (
                          <Tr
                            key={r.stock_id || `${r.item_id}-${r.store_id}-${i}`}
                            _hover={{ bg: "gray.50" }}
                            transition="background 0.2s"
                            borderBottom="1px solid"
                            borderColor="gray.100"
                            bg={level.bg}
                          >
                            <Td pl={6} color="gray.500" fontWeight="medium">
                              {(meta.page - 1) * meta.limit + i + 1}
                            </Td>

                            <Td>
                              <VStack align="flex-start" spacing={1}>
                                <Text fontWeight="600" color="gray.800">{r.item_name}</Text>
                                {r.specifications && typeof r.specifications === "object" && (
                                  <Text fontSize="xs" color="gray.600" noOfLines={1}>
                                    {Object.values(r.specifications).filter(Boolean).join(" • ")}
                                  </Text>
                                )}
                                {r.stock_value != null && (
                                  <Text fontSize="xs" color="gray.500">
                                    Value: {fmtCurrency(r.stock_value)}
                                  </Text>
                                )}
                              </VStack>
                            </Td>

                            <Td>
                              <Badge colorScheme="purple" px={3} py={1} borderRadius="full" fontWeight="medium">
                                {r.store_name}
                              </Badge>
                            </Td>

                            <Td isNumeric>
                              <Text fontWeight="bold" fontSize="md">{fmtNum(r.current_qty, 2)}</Text>
                            </Td>

                            <Td isNumeric>
                              <VStack spacing={1} align="flex-end">
                                <Text fontSize="lg" fontWeight="bold"
                                  color={level.color === "red" ? "red.600" : level.color === "orange" ? "orange.600" : "gray.800"}>
                                  {fmtNum(r.days_since_issue)}
                                </Text>
                                <ChakraProgress
                                  value={progressValue}
                                  size="xs"
                                  width="80px"
                                  colorScheme={level.color}
                                  borderRadius="full"
                                />
                              </VStack>
                            </Td>

                            <Td>
                              <Tag colorScheme={level.color} size="sm" borderRadius="full" px={3}>
                                {level.label}
                              </Tag>
                            </Td>

                            <Td>
                              <Tooltip label="View item details">
                                <IconButton icon={<FiEye />} size="sm" variant="ghost"
                                  colorScheme="blue" onClick={() => viewItemDetails(r)}
                                  aria-label="View details" />
                              </Tooltip>
                            </Td>
                          </Tr>
                        );
                      })
                    )}
                  </Tbody>
                </Table>
              </TableContainer>

              {/* Pagination */}
              {data.length > 0 && (
                <Flex justify="space-between" align="center" p={6}
                  borderTop="1px solid" borderColor="gray.200" bg="gray.50">
                  <Text color="gray.600" fontSize="sm">
                    Showing{" "}
                    <strong>{meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1}</strong> to{" "}
                    <strong>{Math.min(meta.page * meta.limit, meta.total)}</strong> of{" "}
                    <strong>{meta.total}</strong> stagnant items
                  </Text>

                  <HStack spacing={2}>
                    <Button size="sm" variant="outline" leftIcon={<FiChevronLeft />}
                      isDisabled={meta.page <= 1} onClick={() => goToPage(meta.page - 1)} borderRadius="md">
                      Previous
                    </Button>

                    <HStack spacing={1}>
                      {paginationPages().map(pageNum => (
                        <Button
                          key={pageNum} size="sm"
                          variant={meta.page === pageNum ? "solid" : "outline"}
                          colorScheme={meta.page === pageNum ? "blue" : "gray"}
                          onClick={() => goToPage(pageNum)} minW="40px" borderRadius="md"
                        >
                          {pageNum}
                        </Button>
                      ))}
                    </HStack>

                    <Button size="sm" variant="outline" rightIcon={<FiChevronRight />}
                      isDisabled={meta.page >= meta.pages} onClick={() => goToPage(meta.page + 1)} borderRadius="md">
                      Next
                    </Button>
                  </HStack>

                  <HStack spacing={4}>
                    <Text color="gray.600" fontSize="sm">Items per page:</Text>
                    <select
                      value={meta.limit}
                      onChange={e => changeLimit(Number(e.target.value))}
                      style={{
                        padding: "6px 12px", borderRadius: "6px",
                        border: "1px solid #E5E5E5", background: "white",
                        color: "#4A5568", fontSize: "14px"
                      }}
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                  </HStack>
                </Flex>
              )}
            </>
          )}
        </CardBody>
      </Card>

      {/* Item Details Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader borderBottom="1px solid" borderColor="gray.200">
            Stagnant Item Analysis
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py={6}>
            {selectedItem && (
              <VStack spacing={6} align="stretch">
                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={1}>Item Name</Text>
                    <Text fontWeight="bold" color="gray.800">{selectedItem.item_name}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={1}>Store</Text>
                    <Badge colorScheme="purple" px={3} py={1} borderRadius="full">{selectedItem.store_name}</Badge>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={1}>Current Stock</Text>
                    <Text fontSize="lg" fontWeight="bold">{fmtNum(selectedItem.current_qty, 2)}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.600" mb={1}>Stock Value</Text>
                    <Text fontSize="lg" fontWeight="bold" color="green.600">
                      {selectedItem.stock_value != null ? fmtCurrency(selectedItem.stock_value) : "N/A"}
                    </Text>
                  </Box>
                </SimpleGrid>

                <Divider />

                <Box>
                  <Text fontSize="sm" color="gray.600" mb={1}>Days Without Movement</Text>
                  <Flex align="center" justify="space-between">
                    {(() => {
                      const level = getNonMovingLevel(selectedItem.days_since_issue);
                      return (
                        <>
                          <Tag colorScheme={level.color} size="lg" borderRadius="full" px={4} py={2}>
                            <Text fontWeight="bold">{level.label}</Text>
                          </Tag>
                          <Text fontSize="3xl" fontWeight="bold" color={
                            level.color === "red" ? "red.600" : level.color === "orange" ? "orange.600" : "gray.800"
                          }>
                            {selectedItem.days_since_issue ?? "—"} days
                          </Text>
                        </>
                      );
                    })()}
                  </Flex>
                  <ChakraProgress
                    value={Math.min(100, (Number(selectedItem.days_since_issue || 0) / 365) * 100)}
                    size="sm"
                    colorScheme={getNonMovingLevel(selectedItem.days_since_issue).color}
                    borderRadius="full"
                    mt={3}
                  />
                </Box>

                {selectedItem.specifications &&
                  typeof selectedItem.specifications === "object" &&
                  Object.keys(selectedItem.specifications).length > 0 && (
                    <Box>
                      <Text fontSize="sm" color="gray.600" mb={2}>Specifications</Text>
                      <Wrap spacing={2}>
                        {Object.entries(selectedItem.specifications).map(([key, value]) => (
                          <WrapItem key={key}>
                            <Badge colorScheme="gray" px={3} py={1} borderRadius="md">
                              <Text as="span" fontWeight="medium">{key}:</Text>{" "}
                              <Text as="span" color="gray.700">{value}</Text>
                            </Badge>
                          </WrapItem>
                        ))}
                      </Wrap>
                    </Box>
                  )}

                <Alert status="warning" borderRadius="md">
                  <AlertIcon />
                  <Box>
                    <Text fontWeight="medium">Recommended Actions</Text>
                    <Text fontSize="sm" mt={1}>
                      {Number(selectedItem.days_since_issue) >= 180
                        ? "Consider clearance sale, return to supplier, or disposal. Capital is tied up."
                        : Number(selectedItem.days_since_issue) >= 90
                          ? "Review pricing, consider promotions, or transfer to high-demand stores."
                          : "Monitor closely and consider moving to front-of-store or bundling with fast-moving items."
                      }
                    </Text>
                  </Box>
                </Alert>
              </VStack>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default NonMovingItemsReport;
