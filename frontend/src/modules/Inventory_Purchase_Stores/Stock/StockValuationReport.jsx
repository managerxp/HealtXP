// StockValuationReport.jsx
import React, { useEffect, useState, useRef } from "react";
import RSSelect from "react-select";
import {
    Box,
    Card,
    Heading,
    Flex,
    Button,
    Text,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Input,
    Grid,
    useToast,
    Spinner,
    Center,
    VStack,
    HStack,
    Badge,
    InputGroup,
    InputLeftElement,
    Icon,
    CardHeader,
    CardBody,
    TableContainer,
    Tag,
    Tooltip,
    IconButton,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    SimpleGrid,
    Wrap,
    WrapItem,
    Divider,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalCloseButton,
    useDisclosure,
    Alert,
    AlertIcon,
    AlertDescription,
    Progress as ChakraProgress,
} from "@chakra-ui/react";

import {
    FiSearch,
    FiFilter,
    FiRefreshCw,
    FiDownload,
    FiTrendingUp,
    FiDollarSign,
    FiDatabase,
    FiBox,
    FiChevronLeft,
    FiChevronRight,
    FiInfo,
    FiEye,
    FiPrinter,
    FiShare2,
    FiPackage,
    FiMapPin,
    FiTrendingDown,
    FiPieChart,
    FiStar,
    FiShoppingBag
} from "react-icons/fi";

import { stockAPI, itemMasterAPI, storeMasterAPI, itemsSubcategoryMasterAPI } from "../../../utils/api";

const StockValuationReport = () => {
    const toast = useToast();
    const { isOpen, onOpen, onClose } = useDisclosure();
    const isMounted = useRef(true);

    const [loading, setLoading] = useState(false);
    const [itemsList, setItemsList] = useState([]);
    const [storesList, setStoresList] = useState([]);
    const [categoriesList, setCategoriesList] = useState([]);
    const [data, setData] = useState([]);
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [topStores, setTopStores] = useState([]);

    const [meta, setMeta] = useState({
        page: 1,
        limit: 20,
        total: 0,
        pages: 0,
    });

    const [filters, setFilters] = useState({
        item_id: null,
        store_id: null,
        category_id: null,
        q: "",
    });

    const [summary, setSummary] = useState({
        total_qty: 0,
        total_stock_value: 0,
        total_items: 0,
        avg_value_per_item: 0,
        high_value_items: 0,
        low_stock_items: 0
    });

    useEffect(() => {
        isMounted.current = true;
        loadLookups();
        fetchValuation();
        return () => { isMounted.current = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadLookups = async () => {
        try {
            const [itemsRes, storesRes, categoriesRes] = await Promise.all([
                itemMasterAPI.getAllItemsWithSpecifications?.(),
                storeMasterAPI.getAllStores?.(),
                itemsSubcategoryMasterAPI?.getAllCategories?.(),
            ]);

            if (!isMounted.current) return;
            setItemsList(itemsRes?.data?.data || itemsRes?.data || itemsRes || []);
            setStoresList(storesRes?.data?.data || storesRes?.data || storesRes || []);
            setCategoriesList(categoriesRes?.data?.data || categoriesRes?.data || categoriesRes || []);
        } catch (err) {
            console.error("Failed to load lookups:", err);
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
            ...override,
        };

        Object.keys(p).forEach((k) => {
            if (!p[k] && p[k] !== 0) delete p[k];
        });

        return p;
    };

    const fetchValuation = async (override = {}) => {
        setLoading(true);
        try {
            const res = await stockAPI.getStockValuationReport(buildParams(override));
            const resp = res?.data || res;

            if (!isMounted.current) return;

            const newMeta = resp.meta || { page: 1, limit: 20, total: 0, pages: 0 };
            setData(resp.data || []);
            setMeta(newMeta);

            if (resp.summary) {
                setSummary({
                    total_qty: Number(resp.summary.total_qty || 0),
                    total_stock_value: Number(resp.summary.total_stock_value || 0),
                    total_items: newMeta.total || (resp.data?.length || 0),
                    avg_value_per_item: Number(resp.summary.avg_value_per_item || 0),
                    high_value_items: Number(resp.summary.high_value_items || 0),
                    low_stock_items: Number(resp.summary.low_stock_items || 0)
                });
            } else {
                calculateSummary(resp.data || [], newMeta.total || 0);
            }

            calculateTopStores(resp.data || []);
        } catch (err) {
            console.error("Stock Valuation fetch error:", err);
            if (!isMounted.current) return;
            toast({
                title: "Failed to load valuation report",
                description: err.response?.data?.error || err.message,
                status: "error",
                duration: 3000,
                position: "top"
            });
        } finally {
            if (isMounted.current) setLoading(false);
        }
    };

    const goToPage = (n) => {
        fetchValuation({ page: n });
    };

    const changeLimit = (n) => {
        fetchValuation({ page: 1, limit: n });
    };

    const calculateSummary = (rows, total) => {
        const total_qty = rows.reduce((s, r) => s + Number(r.current_qty || 0), 0);
        const total_stock_value = rows.reduce((s, r) => s + Number(r.stock_value || 0), 0);
        const total_items = total || rows.length;
        const avg_value_per_item = rows.length > 0 ? total_stock_value / rows.length : 0;
        const high_value_items = rows.filter(r => Number(r.stock_value || 0) > 10000).length;
        const low_stock_items = rows.filter(r => Number(r.current_qty || 0) < 10).length;

        setSummary({
            total_qty,
            total_stock_value,
            total_items,
            avg_value_per_item,
            high_value_items,
            low_stock_items
        });
    };

    const calculateTopStores = (rows) => {
        const storeValues = {};

        rows.forEach(r => {
            if (r.store_name) {
                storeValues[r.store_name] = (storeValues[r.store_name] || 0) + Number(r.stock_value || 0);
            }
        });

        const sortedStores = Object.entries(storeValues)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 3)
            .map(([name, value]) => ({ name, value }));

        setTopStores(sortedStores);
    };

    const clearFilters = () => {
        const cleared = {
            item_id: null,
            store_id: null,
            category_id: null,
            q: "",
        };
        setFilters(cleared);
        fetchValuation({ page: 1, ...cleared });

        toast({
            title: "Filters cleared",
            status: "success",
            duration: 1500,
            position: "top"
        });
    };

    const exportReport = () => {
        toast({
            title: "Exporting valuation report...",
            description: "Your report will be ready shortly",
            status: "info",
            duration: 2000,
            isClosable: true,
            position: "top"
        });
    };

    const viewRecordDetails = (record) => {
        setSelectedRecord(record);
        onOpen();
    };

    const fmtNum = (v, digits = 2) =>
        Number(v || 0).toLocaleString("en-IN", {
            minimumFractionDigits: digits,
            maximumFractionDigits: digits
        });

    const fmtCurrency = (v) =>
        new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(v || 0);

    const getValueLevel = (value) => {
        if (value > 50000) return { color: "red", label: "High Value", bg: "red.50" };
        if (value > 10000) return { color: "orange", label: "Medium Value", bg: "orange.50" };
        if (value > 1000) return { color: "yellow", label: "Low Value", bg: "yellow.50" };
        return { color: "green", label: "Minimal Value", bg: "green.50" };
    };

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
                bg="linear-gradient(135deg, #059669 0%, #10B981 100%)"
                borderRadius="xl"
                p={8}
                mb={8}
                color="white"
                boxShadow="xl"
                position="relative"
                overflow="hidden"
            >
                <Box
                    position="absolute"
                    top="-50px"
                    right="-50px"
                    w="200px"
                    h="200px"
                    bg="rgba(255,255,255,0.1)"
                    borderRadius="full"
                />
                <Box
                    position="absolute"
                    bottom="-30px"
                    left="-30px"
                    w="150px"
                    h="150px"
                    bg="rgba(255,255,255,0.05)"
                    borderRadius="full"
                />

                <Flex justify="space-between" align="center" w="full" position="relative" zIndex={1}>
                    <VStack align="flex-start" spacing={3}>
                        <Heading size="2xl" fontWeight="bold" letterSpacing="-0.5px">
                            Stock Valuation Dashboard
                        </Heading>
                        <Text fontSize="lg" opacity={0.9} maxW="600px">
                            Real-time valuation using rates_master with fallback to last GRN rate
                        </Text>
                        <Wrap spacing={3} pt={2}>
                            <WrapItem>
                                <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full">
                                    <HStack spacing={1}>
                                        <FiDollarSign />
                                        <Text>Live Valuation</Text>
                                    </HStack>
                                </Badge>
                            </WrapItem>
                            <WrapItem>
                                <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full">
                                    {summary.total_items} Total Items
                                </Badge>
                            </WrapItem>
                            <WrapItem>
                                <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full">
                                    {storesList.length} Stores
                                </Badge>
                            </WrapItem>
                        </Wrap>
                    </VStack>

                    <HStack spacing={3}>
                        <Tooltip label="Print Report">
                            <IconButton
                                icon={<FiPrinter />}
                                bg="white"
                                color="#059669"
                                _hover={{ bg: "gray.100" }}
                                size="lg"
                                aria-label="Print"
                                borderRadius="lg"
                            />
                        </Tooltip>
                        <Tooltip label="Share Dashboard">
                            <IconButton
                                icon={<FiShare2 />}
                                bg="white"
                                color="#059669"
                                _hover={{ bg: "gray.100" }}
                                size="lg"
                                aria-label="Share"
                                borderRadius="lg"
                            />
                        </Tooltip>
                        <Button
                            leftIcon={<FiDownload />}
                            bg="white"
                            color="#059669"
                            _hover={{ bg: "gray.100" }}
                            size="lg"
                            onClick={exportReport}
                            borderRadius="lg"
                            boxShadow="md"
                        >
                            Export Report
                        </Button>
                    </HStack>
                </Flex>
            </Box>

            {/* Key Metrics */}
            <SimpleGrid columns={[1, 2, 3, 6]} spacing={6} mb={8}>
                {/* Total Stock Value */}
                <Card
                    bg="white"
                    shadow="lg"
                    borderRadius="xl"
                    borderLeft="4px solid"
                    borderColor="green.500"
                    _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease"
                >
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Total Stock Value
                                    </StatLabel>
                                    <StatNumber fontSize="xl" color="gray.800" fontWeight="bold">
                                        {fmtCurrency(summary.total_stock_value)}
                                    </StatNumber>
                                    <StatHelpText color="green.500">
                                        All stores combined
                                    </StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="green.50" borderRadius="lg" color="green.500">
                                <FiTrendingUp size={22} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                {/* Total Quantity */}
                <Card
                    bg="white"
                    shadow="lg"
                    borderRadius="xl"
                    borderLeft="4px solid"
                    borderColor="blue.500"
                    _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease"
                >
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Total Quantity
                                    </StatLabel>
                                    <StatNumber fontSize="xl" color="gray.800" fontWeight="bold">
                                        {fmtNum(summary.total_qty, 0)}
                                    </StatNumber>
                                    <StatHelpText>
                                        Units across all stores
                                    </StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="blue.50" borderRadius="lg" color="blue.500">
                                <FiDatabase size={22} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                {/* Total Items */}
                <Card
                    bg="white"
                    shadow="lg"
                    borderRadius="xl"
                    borderLeft="4px solid"
                    borderColor="purple.500"
                    _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease"
                >
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Total Items
                                    </StatLabel>
                                    <StatNumber fontSize="xl" color="gray.800" fontWeight="bold">
                                        {summary.total_items}
                                    </StatNumber>
                                    <StatHelpText>
                                        Unique items in inventory
                                    </StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="purple.50" borderRadius="lg" color="purple.500">
                                <FiBox size={22} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                {/* Average Value */}
                <Card
                    bg="white"
                    shadow="lg"
                    borderRadius="xl"
                    borderLeft="4px solid"
                    borderColor="orange.500"
                    _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease"
                >
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Avg. Value/Item
                                    </StatLabel>
                                    <StatNumber fontSize="xl" color="gray.800" fontWeight="bold">
                                        {fmtCurrency(summary.avg_value_per_item)}
                                    </StatNumber>
                                    <StatHelpText color="orange.500">
                                        Per item average
                                    </StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="orange.50" borderRadius="lg" color="orange.500">
                                <FiPieChart size={22} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                {/* High Value Items */}
                <Card
                    bg="white"
                    shadow="lg"
                    borderRadius="xl"
                    borderLeft="4px solid"
                    borderColor="red.500"
                    _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease"
                >
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        High Value Items
                                    </StatLabel>
                                    <StatNumber fontSize="xl" fontWeight="bold" color="gray.800">
                                        {summary.high_value_items}
                                    </StatNumber>
                                    <StatHelpText color="red.500" fontSize="sm">
                                        Value &gt; ₹10,000
                                    </StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="red.50" borderRadius="lg" color="red.500">
                                <FiStar size={22} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                {/* Low Stock Items */}
                <Card
                    bg="white"
                    shadow="lg"
                    borderRadius="xl"
                    borderLeft="4px solid"
                    borderColor="yellow.500"
                    _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease"
                >
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Low Stock Items
                                    </StatLabel>
                                    <StatNumber fontSize="xl" color="gray.800" fontWeight="bold">
                                        {summary.low_stock_items}
                                    </StatNumber>
                                    <StatHelpText color="yellow.500">
                                        Qty &lt; 10 units
                                    </StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="yellow.50" borderRadius="lg" color="yellow.500">
                                <FiTrendingDown size={22} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>
            </SimpleGrid>

            {/* Top Stores Section */}
            {topStores.length > 0 && (
                <Card shadow="lg" mb={6} borderRadius="xl" border="1px solid" borderColor="gray.200">
                    <CardHeader pb={3}>
                        <Flex align="center">
                            <Icon as={FiMapPin} mr={2} color="blue.500" />
                            <Heading size="md">Top Stores by Value (current page)</Heading>
                        </Flex>
                    </CardHeader>
                    <CardBody>
                        <SimpleGrid columns={[1, 2, 3]} spacing={4}>
                            {topStores.map((store, index) => {
                                const percentage = summary.total_stock_value > 0
                                    ? (store.value / summary.total_stock_value) * 100
                                    : 0;
                                return (
                                    <Card key={store.name} bg="gray.50" p={4} borderRadius="lg">
                                        <Flex align="center" justify="space-between">
                                            <Box>
                                                <Text fontWeight="bold" fontSize="lg" color="gray.800">
                                                    {store.name}
                                                </Text>
                                                <Text fontSize="sm" color="gray.600" mt={1}>
                                                    {fmtCurrency(store.value)}
                                                </Text>
                                            </Box>
                                            <Badge colorScheme="blue" fontSize="lg" px={3} py={1} borderRadius="full">
                                                #{index + 1}
                                            </Badge>
                                        </Flex>
                                        <ChakraProgress
                                            value={percentage}
                                            colorScheme="blue"
                                            size="sm"
                                            mt={3}
                                            borderRadius="full"
                                        />
                                        <Text fontSize="xs" color="gray.500" mt={2} textAlign="right">
                                            {percentage.toFixed(1)}% of page total
                                        </Text>
                                    </Card>
                                );
                            })}
                        </SimpleGrid>
                    </CardBody>
                </Card>
            )}

            {/* Filters Card */}
            <Card
                shadow="lg"
                mb={6}
                borderRadius="xl"
                border="1px solid"
                borderColor="gray.200"
                overflow="hidden"
            >
                <CardHeader
                    bg="gray.50"
                    borderBottom="1px solid"
                    borderColor="gray.200"
                    py={4}
                >
                    <Flex align="center" justify="space-between">
                        <HStack spacing={3}>
                            <Box p={2} bg="blue.100" borderRadius="md">
                                <FiFilter color="#3B82F6" />
                            </Box>
                            <Heading size="md" color="gray.800">
                                Filter & Search Valuation
                            </Heading>
                        </HStack>

                        <HStack spacing={2}>
                            <Tooltip label="Refresh data">
                                <IconButton
                                    icon={<FiRefreshCw />}
                                    onClick={() => fetchValuation({ page: 1 })}
                                    isLoading={loading}
                                    variant="ghost"
                                    colorScheme="blue"
                                    size="sm"
                                    aria-label="Refresh"
                                />
                            </Tooltip>
                        </HStack>
                    </Flex>
                </CardHeader>

                <CardBody pt={6}>
                    <Grid templateColumns={["1fr", "1fr 1fr", "repeat(4, 1fr)"]} gap={4} mb={4}>
                        {/* Item Select */}
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                                Item
                            </Text>
                            <RSSelect
                                placeholder="Search item..."
                                isClearable
                                isSearchable
                                menuPortalTarget={document.body}
                                options={itemsList.map(it => ({
                                    value: it.item_id,
                                    label: it.item_name
                                }))}
                                styles={{
                                    control: base => ({
                                        ...base,
                                        borderColor: "#E5E5E5",
                                        borderRadius: "8px",
                                        minHeight: "40px",
                                        "&:hover": { borderColor: "#CBD5E0" }
                                    })
                                }}
                                value={
                                    filters.item_id
                                        ? {
                                            value: filters.item_id,
                                            label: itemsList.find(x => x.item_id === filters.item_id)?.item_name || ""
                                        }
                                        : null
                                }
                                onChange={sel => setFilters(f => ({ ...f, item_id: sel?.value || null }))}
                            />
                        </Box>

                        {/* Store Select */}
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                                Store
                            </Text>
                            <RSSelect
                                placeholder="Select store..."
                                isClearable
                                isSearchable
                                menuPortalTarget={document.body}
                                options={storesList.map(s => ({
                                    value: s.store_id,
                                    label: s.store_name
                                }))}
                                styles={{
                                    control: base => ({
                                        ...base,
                                        borderColor: "#E5E5E5",
                                        borderRadius: "8px",
                                        minHeight: "40px",
                                        "&:hover": { borderColor: "#CBD5E0" }
                                    })
                                }}
                                value={
                                    filters.store_id
                                        ? {
                                            value: filters.store_id,
                                            label: storesList.find(x => x.store_id === filters.store_id)?.store_name || ""
                                        }
                                        : null
                                }
                                onChange={sel => setFilters(f => ({ ...f, store_id: sel?.value || null }))}
                            />
                        </Box>

                        {/* Category Select */}
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                                Category
                            </Text>
                            <RSSelect
                                placeholder="Select category..."
                                isClearable
                                isSearchable
                                menuPortalTarget={document.body}
                                options={categoriesList.map(c => ({
                                    value: c.category_id,
                                    label: c.category_name || c.category
                                }))}
                                styles={{
                                    control: base => ({
                                        ...base,
                                        borderColor: "#E5E5E5",
                                        borderRadius: "8px",
                                        minHeight: "40px",
                                        "&:hover": { borderColor: "#CBD5E0" }
                                    })
                                }}
                                value={
                                    filters.category_id
                                        ? {
                                            value: filters.category_id,
                                            label: (categoriesList.find(x => x.category_id === filters.category_id)?.category_name ||
                                                categoriesList.find(x => x.category_id === filters.category_id)?.category) || ""
                                        }
                                        : null
                                }
                                onChange={sel => setFilters(f => ({ ...f, category_id: sel?.value || null }))}
                            />
                        </Box>

                        {/* Search */}
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                                Search
                            </Text>
                            <InputGroup>
                                <InputLeftElement>
                                    <FiSearch color="#718096" />
                                </InputLeftElement>
                                <Input
                                    placeholder="Search item name / code..."
                                    bg="white"
                                    borderRadius="8px"
                                    borderColor="#E5E5E5"
                                    _hover={{ borderColor: "#CBD5E0" }}
                                    _focus={{
                                        borderColor: "#3B82F6",
                                        boxShadow: "0 0 0 1px #3B82F6"
                                    }}
                                    value={filters.q}
                                    onChange={e => setFilters(f => ({ ...f, q: e.target.value }))}
                                    onKeyDown={(e) => e.key === "Enter" && fetchValuation({ page: 1 })}
                                />
                            </InputGroup>
                        </Box>
                    </Grid>

                    <Divider my={4} />

                    <Flex justify="space-between" align="center">
                        <HStack spacing={3}>
                            <Button
                                leftIcon={<FiSearch />}
                                colorScheme="blue"
                                onClick={() => fetchValuation({ page: 1 })}
                                isLoading={loading}
                                size="md"
                                px={6}
                                borderRadius="lg"
                            >
                                Apply Filters
                            </Button>

                            <Button
                                leftIcon={<FiRefreshCw />}
                                variant="outline"
                                onClick={clearFilters}
                                size="md"
                                borderRadius="lg"
                            >
                                Clear All
                            </Button>
                        </HStack>

                        <VStack align="flex-end" spacing={1}>
                            <Badge
                                colorScheme="blue"
                                fontSize="sm"
                                px={4}
                                py={2}
                                borderRadius="full"
                                boxShadow="sm"
                            >
                                <HStack spacing={2}>
                                    <FiDatabase />
                                    <Text>{meta.total} records found</Text>
                                </HStack>
                            </Badge>
                            <Alert status="info" size="sm" borderRadius="md" p={2} width="auto">
                                <AlertIcon boxSize="12px" />
                                <AlertDescription fontSize="xs">
                                    Using rates_master (primary) — fallback to last GRN rate
                                </AlertDescription>
                            </Alert>
                        </VStack>
                    </Flex>
                </CardBody>
            </Card>

            {/* Table Card */}
            <Card
                shadow="lg"
                borderRadius="xl"
                border="1px solid"
                borderColor="gray.200"
                overflow="hidden"
            >
                <CardHeader
                    bg="gray.50"
                    borderBottom="1px solid"
                    borderColor="gray.200"
                    py={4}
                >
                    <Flex align="center" justify="space-between">
                        <HStack spacing={3}>
                            <Box p={2} bg="gray.100" borderRadius="md">
                                <FiShoppingBag color="#4A5568" />
                            </Box>
                            <Heading size="md" color="gray.800">
                                Stock Valuation Details
                            </Heading>
                            <Badge colorScheme="blue" borderRadius="full" px={3}>
                                Page {meta.page} of {Math.max(1, meta.pages)}
                            </Badge>
                        </HStack>

                        <HStack spacing={2}>
                            <Tooltip label="Table information">
                                <IconButton
                                    icon={<FiInfo />}
                                    variant="ghost"
                                    colorScheme="gray"
                                    size="sm"
                                    aria-label="Info"
                                />
                            </Tooltip>
                        </HStack>
                    </Flex>
                </CardHeader>

                <CardBody p={0}>
                    {loading ? (
                        <Center py={20}>
                            <VStack spacing={4}>
                                <Spinner size="xl" color="blue.500" thickness="4px" />
                                <Text color="gray.600">Calculating stock valuation...</Text>
                                <Text fontSize="sm" color="gray.500">Using rates_master with GRN fallback</Text>
                            </VStack>
                        </Center>
                    ) : (
                        <>
                            <TableContainer maxH="600px" overflowY="auto">
                                <Table size="md" variant="simple">
                                    <Thead
                                        bg="gray.50"
                                        position="sticky"
                                        top={0}
                                        zIndex={1}
                                    >
                                        <Tr>
                                            <Th color="gray.600" fontWeight="semibold" pl={6}>#</Th>
                                            <Th color="gray.600" fontWeight="semibold">Item Details</Th>
                                            <Th color="gray.600" fontWeight="semibold">Store</Th>
                                            <Th color="gray.600" fontWeight="semibold" isNumeric>Current Qty</Th>
                                            <Th color="gray.600" fontWeight="semibold" isNumeric>Unit Rate</Th>
                                            <Th color="gray.600" fontWeight="semibold" isNumeric>Stock Value</Th>
                                            <Th color="gray.600" fontWeight="semibold">Status</Th>
                                            <Th color="gray.600" fontWeight="semibold">Actions</Th>
                                        </Tr>
                                    </Thead>

                                    <Tbody>
                                        {data.length === 0 ? (
                                            <Tr>
                                                <Td colSpan={8}>
                                                    <Center py={16}>
                                                        <VStack spacing={4}>
                                                            <Box p={4} bg="gray.100" borderRadius="full">
                                                                <FiPackage size={32} color="#718096" />
                                                            </Box>
                                                            <Text color="gray.600" fontSize="lg">
                                                                No valuation records found
                                                            </Text>
                                                            <Text color="gray.500" textAlign="center">
                                                                Try adjusting your filters or check back later
                                                            </Text>
                                                        </VStack>
                                                    </Center>
                                                </Td>
                                            </Tr>
                                        ) : (
                                            data.map((r, i) => {
                                                const valueLevel = getValueLevel(Number(r.stock_value || 0));
                                                const rateSource = r.rate_master_rate ? "rates_master" : r.last_grn_rate ? "last GRN" : "Unknown";

                                                return (
                                                    <Tr
                                                        key={r.stock_id || `${r.item_id}-${r.store_id}-${i}`}
                                                        _hover={{ bg: "gray.50" }}
                                                        transition="background 0.2s"
                                                        borderBottom="1px solid"
                                                        borderColor="gray.100"
                                                    >
                                                        <Td pl={6} color="gray.500" fontWeight="medium">
                                                            {(meta.page - 1) * meta.limit + i + 1}
                                                        </Td>

                                                        <Td>
                                                            <VStack align="flex-start" spacing={1}>
                                                                <Text fontWeight="600" color="gray.800">
                                                                    {r.item_name}
                                                                </Text>
                                                                {r.item_code && (
                                                                    <Text fontSize="xs" color="gray.500" fontFamily="mono">
                                                                        Code: {r.item_code}
                                                                    </Text>
                                                                )}
                                                                {r.specifications && typeof r.specifications === "object" && (
                                                                    <Text fontSize="xs" color="gray.600" noOfLines={1}>
                                                                        {Object.values(r.specifications).filter(Boolean).join(" • ")}
                                                                    </Text>
                                                                )}
                                                            </VStack>
                                                        </Td>

                                                        <Td>
                                                            <Badge
                                                                colorScheme="purple"
                                                                px={3}
                                                                py={1}
                                                                borderRadius="full"
                                                                fontWeight="medium"
                                                            >
                                                                {r.store_name}
                                                            </Badge>
                                                        </Td>

                                                        <Td isNumeric>
                                                            <VStack spacing={0} align="flex-end">
                                                                <Text fontWeight="bold" fontSize="md">
                                                                    {fmtNum(r.current_qty, 2)}
                                                                </Text>
                                                                {Number(r.current_qty) < 10 && (
                                                                    <Text fontSize="xs" color="red.500" fontWeight="medium">
                                                                        Low Stock
                                                                    </Text>
                                                                )}
                                                            </VStack>
                                                        </Td>

                                                        <Td isNumeric>
                                                            <VStack spacing={0} align="flex-end">
                                                                <Text fontWeight="medium">
                                                                    {fmtCurrency(r.unit_rate || 0)}
                                                                </Text>
                                                                <Tooltip label={`Source: ${rateSource}`}>
                                                                    <Text fontSize="xs" color="gray.500">
                                                                        {rateSource === "rates_master" ? "✓ Master Rate" : "GRN Rate"}
                                                                    </Text>
                                                                </Tooltip>
                                                            </VStack>
                                                        </Td>

                                                        <Td isNumeric>
                                                            <Text fontWeight="bold" fontSize="md" color="green.600">
                                                                {fmtCurrency(r.stock_value)}
                                                            </Text>
                                                        </Td>

                                                        <Td>
                                                            <Tag
                                                                colorScheme={valueLevel.color}
                                                                size="sm"
                                                                borderRadius="full"
                                                                px={3}
                                                            >
                                                                {valueLevel.label}
                                                            </Tag>
                                                        </Td>

                                                        <Td>
                                                            <HStack spacing={2}>
                                                                <Tooltip label="View details">
                                                                    <IconButton
                                                                        icon={<FiEye />}
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        colorScheme="blue"
                                                                        onClick={() => viewRecordDetails(r)}
                                                                        aria-label="View details"
                                                                    />
                                                                </Tooltip>
                                                            </HStack>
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
                                <Flex
                                    justify="space-between"
                                    align="center"
                                    p={6}
                                    borderTop="1px solid"
                                    borderColor="gray.200"
                                    bg="gray.50"
                                >
                                    <Text color="gray.600" fontSize="sm">
                                        Showing{" "}
                                        <strong>{meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1}</strong> to{" "}
                                        <strong>{Math.min(meta.page * meta.limit, meta.total)}</strong> of{" "}
                                        <strong>{meta.total}</strong> valuation records
                                    </Text>

                                    <HStack spacing={2}>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            leftIcon={<FiChevronLeft />}
                                            isDisabled={meta.page <= 1}
                                            onClick={() => goToPage(meta.page - 1)}
                                            borderRadius="md"
                                        >
                                            Previous
                                        </Button>

                                        <HStack spacing={1}>
                                            {paginationPages().map(pageNum => (
                                                <Button
                                                    key={pageNum}
                                                    size="sm"
                                                    variant={meta.page === pageNum ? "solid" : "outline"}
                                                    colorScheme={meta.page === pageNum ? "blue" : "gray"}
                                                    onClick={() => goToPage(pageNum)}
                                                    minW="40px"
                                                    borderRadius="md"
                                                >
                                                    {pageNum}
                                                </Button>
                                            ))}
                                        </HStack>

                                        <Button
                                            size="sm"
                                            variant="outline"
                                            rightIcon={<FiChevronRight />}
                                            isDisabled={meta.page >= meta.pages}
                                            onClick={() => goToPage(meta.page + 1)}
                                            borderRadius="md"
                                        >
                                            Next
                                        </Button>
                                    </HStack>

                                    <HStack spacing={4}>
                                        <Text color="gray.600" fontSize="sm">Records per page:</Text>
                                        <select
                                            value={meta.limit}
                                            onChange={(e) => changeLimit(Number(e.target.value))}
                                            style={{
                                                padding: "6px 12px",
                                                borderRadius: "6px",
                                                border: "1px solid #E5E5E5",
                                                background: "white",
                                                color: "#4A5568",
                                                fontSize: "14px"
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

            {/* Record Details Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg">
                <ModalOverlay />
                <ModalContent borderRadius="xl">
                    <ModalHeader borderBottom="1px solid" borderColor="gray.200">
                        Valuation Details
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody py={6}>
                        {selectedRecord && (
                            <VStack spacing={6} align="stretch">
                                <SimpleGrid columns={2} spacing={4}>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Item Name</Text>
                                        <Text fontWeight="bold" color="gray.800">{selectedRecord.item_name}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Item Code</Text>
                                        <Text fontFamily="mono">{selectedRecord.item_code || "N/A"}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Store</Text>
                                        <Badge colorScheme="purple" px={3} py={1} borderRadius="full">
                                            {selectedRecord.store_name}
                                        </Badge>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Current Quantity</Text>
                                        <Text fontSize="lg" fontWeight="bold" color={
                                            Number(selectedRecord.current_qty) < 10 ? "red.500" : "gray.800"
                                        }>
                                            {fmtNum(selectedRecord.current_qty, 2)}
                                        </Text>
                                    </Box>
                                </SimpleGrid>

                                <Divider />

                                <Box>
                                    <Text fontSize="sm" color="gray.600" mb={1}>Unit Rate</Text>
                                    <HStack spacing={3} align="baseline">
                                        <Text fontSize="2xl" fontWeight="bold" color="blue.600">
                                            {fmtCurrency(selectedRecord.unit_rate || 0)}
                                        </Text>
                                        <Badge colorScheme={
                                            selectedRecord.rate_master_rate ? "green" : "orange"
                                        } px={2} py={1} borderRadius="md">
                                            {selectedRecord.rate_master_rate ? "rates_master" : "Last GRN Rate"}
                                        </Badge>
                                    </HStack>
                                </Box>

                                <Box>
                                    <Text fontSize="sm" color="gray.600" mb={1}>Stock Value</Text>
                                    <Text fontSize="3xl" fontWeight="bold" color="green.600">
                                        {fmtCurrency(selectedRecord.stock_value)}
                                    </Text>
                                    <Text fontSize="xs" color="gray.500" mt={1}>
                                        Calculated: {fmtNum(selectedRecord.current_qty, 2)} × {fmtCurrency(selectedRecord.unit_rate || 0)}
                                    </Text>
                                </Box>

                                {selectedRecord.specifications &&
                                    typeof selectedRecord.specifications === "object" &&
                                    Object.keys(selectedRecord.specifications).length > 0 && (
                                        <Box>
                                            <Text fontSize="sm" color="gray.600" mb={2}>Specifications</Text>
                                            <Wrap spacing={2}>
                                                {Object.entries(selectedRecord.specifications).map(([key, value]) => (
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

                                <Alert status="info" borderRadius="md" mt={4}>
                                    <AlertIcon />
                                    <Box>
                                        <Text fontWeight="medium">Valuation Method</Text>
                                        <Text fontSize="sm">
                                            Uses rates_master table as primary rate source. Falls back to last GRN rate when not available in rates_master.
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

export default StockValuationReport;
