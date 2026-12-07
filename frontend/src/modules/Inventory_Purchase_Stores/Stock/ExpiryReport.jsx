// ExpiryReport.jsx
import React, { useEffect, useState, useRef } from "react";
import { parseISO, format } from "date-fns";
import RSSelect from "react-select";
import {
    Box, Card, Heading, Flex, Button, Text, Table, Thead, Tbody, Tr, Th, Td,
    Input, Grid, useToast, Spinner, Center, VStack, HStack, Badge,
    InputGroup, InputLeftElement, Icon, CardHeader, CardBody,
    TableContainer, Select, Tag, Tooltip, IconButton,
    Stat, StatLabel, StatNumber, StatHelpText,
    SimpleGrid, Wrap, WrapItem, Divider, Modal,
    ModalOverlay, ModalContent, ModalHeader, ModalBody,
    ModalCloseButton, useDisclosure, Alert,
    AlertIcon, AlertTitle, AlertDescription,
    Progress as ChakraProgress,
} from "@chakra-ui/react";

import {
    FiSearch,
    FiFilter,
    FiRefreshCw,
    FiDownload,
    FiClock,
    FiXCircle,
    FiAlertTriangle,
    FiChevronLeft,
    FiChevronRight,
    FiInfo,
    FiEye,
    FiPrinter,
    FiShare2,
    FiCalendar,
    FiPackage,
    FiAlertOctagon,
    FiTrendingDown,
    FiBell,
    FiCheckCircle,
} from "react-icons/fi";

import {
    itemMasterAPI,
    storeMasterAPI,
    stockAPI,
    itemsSubcategoryMasterAPI
} from "../../../utils/api";

const ExpiryReport = () => {
    const toast = useToast();
    const { isOpen, onOpen, onClose } = useDisclosure();
    const isMounted = useRef(true);

    const [loading, setLoading] = useState(false);
    const [itemsList, setItemsList] = useState([]);
    const [storesList, setStoresList] = useState([]);
    const [categoryList, setCategoryList] = useState([]);
    const [data, setData] = useState([]);
    const [selectedBatch, setSelectedBatch] = useState(null);
    const [urgentExpiries, setUrgentExpiries] = useState([]);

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
        days: 30,
        status: "",
    });

    const [summary, setSummary] = useState({
        expired: 0,
        near: 0,
        total_batches: 0,
        urgent_expiry: 0,
        total_value_at_risk: 0
    });

    useEffect(() => {
        isMounted.current = true;
        loadLookups();
        fetchExpiry();
        return () => { isMounted.current = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadLookups = async () => {
        try {
            const [itemsRes, storesRes, catRes] = await Promise.all([
                itemMasterAPI.getAllItemsWithSpecifications(),
                storeMasterAPI.getAllStores(),
                itemsSubcategoryMasterAPI.getAllCategories?.(),
            ]);

            if (!isMounted.current) return;
            setItemsList(itemsRes?.data?.data || itemsRes?.data || []);
            setStoresList(storesRes?.data?.data || storesRes?.data || []);
            setCategoryList(catRes?.data?.data || catRes?.data || []);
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
            if (p[k] === null || p[k] === "") delete p[k];
        });

        return p;
    };

    const fetchExpiry = async (override = {}) => {
        setLoading(true);
        try {
            const res = await stockAPI.getExpiryReport(buildParams(override));
            const resp = res?.data || res;

            if (!isMounted.current) return;

            const newMeta = resp.meta || { page: 1, limit: 20, total: 0, pages: 0 };
            setData(resp.data || []);
            setMeta(newMeta);

            if (resp.summary) {
                setSummary({
                    expired: Number(resp.summary.expired || 0),
                    near: Number(resp.summary.near || 0),
                    total_batches: newMeta.total || Number(resp.summary.total_batches || 0),
                    urgent_expiry: Number(resp.summary.urgent_expiry || 0),
                    total_value_at_risk: Number(resp.summary.total_value_at_risk || 0),
                });
            } else {
                calculateSummary(resp.data || [], newMeta.total || 0);
            }

            calculateUrgentExpiries(resp.data || []);
        } catch (err) {
            console.error("Expiry report fetch error:", err);
            if (!isMounted.current) return;
            toast({
                title: "Failed to load expiry report",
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
        fetchExpiry({ page: n });
    };

    const changeLimit = (n) => {
        fetchExpiry({ page: 1, limit: n });
    };

    const calculateSummary = (rows, total) => {
        let expired = 0;
        let near = 0;
        let urgent_expiry = 0;
        let total_value_at_risk = 0;

        rows.forEach(row => {
            if (row.is_expired) {
                expired++;
                total_value_at_risk += Number(row.stock_value || 0);
            } else if (row.is_near_expiry) {
                near++;
                if (Number(row.days_left) <= 7) {
                    urgent_expiry++;
                    total_value_at_risk += Number(row.stock_value || 0);
                }
            }
        });

        setSummary({
            expired,
            near,
            total_batches: total || rows.length,
            urgent_expiry,
            total_value_at_risk
        });
    };

    const calculateUrgentExpiries = (rows) => {
        const urgent = rows
            .filter(row => row.is_near_expiry && Number(row.days_left) <= 7 && !row.is_expired)
            .slice(0, 5)
            .map(row => ({
                ...row,
                urgency_level: Number(row.days_left) <= 3 ? "critical" : "warning"
            }));

        setUrgentExpiries(urgent);
    };

    const clearFilters = () => {
        const cleared = {
            item_id: null,
            store_id: null,
            category_id: null,
            q: "",
            days: 30,
            status: "",
        };
        setFilters(cleared);
        fetchExpiry({ page: 1, ...cleared });

        toast({
            title: "Filters cleared",
            status: "success",
            duration: 1500,
            position: "top"
        });
    };

    const exportReport = () => {
        toast({
            title: "Generating export...",
            description: "Your expiry report will be ready shortly",
            status: "info",
            duration: 2000,
            isClosable: true,
            position: "top"
        });
    };

    const viewBatchDetails = (batch) => {
        setSelectedBatch(batch);
        onOpen();
    };

    const getStatusInfo = (row) => {
        if (row.is_expired) {
            return { label: "Expired", color: "red", icon: FiXCircle, bg: "red.50", severity: 100 };
        }
        if (row.is_near_expiry) {
            const d = Number(row.days_left);
            if (d <= 3) return { label: "Critical", color: "red", icon: FiAlertOctagon, bg: "red.50", severity: 90 };
            if (d <= 7) return { label: "Urgent", color: "orange", icon: FiAlertTriangle, bg: "orange.50", severity: 70 };
            return { label: "Near Expiry", color: "orange", icon: FiAlertTriangle, bg: "orange.50", severity: 50 };
        }
        return { label: "Safe", color: "green", icon: FiCheckCircle, bg: "green.50", severity: 10 };
    };

    const getDaysLeftColor = (days) => {
        if (days == null) return "gray.400";
        if (days <= 0) return "red.500";
        if (days <= 3) return "red.400";
        if (days <= 7) return "orange.500";
        if (days <= 30) return "yellow.500";
        return "green.500";
    };

    const formatDate = (dateString) => {
        if (!dateString) return "-";
        try {
            const d = parseISO(
                typeof dateString === "string" ? dateString : new Date(dateString).toISOString()
            );
            return format(d, "dd MMM yyyy");
        } catch {
            return "-";
        }
    };

    const fmtNum = (v, digits = 2) =>
        Number(v || 0).toLocaleString("en-IN", {
            minimumFractionDigits: digits,
            maximumFractionDigits: digits
        });

    const paginationPages = () => {
        const totalPages = Math.max(1, meta.pages);
        const cur = meta.page;
        let start = Math.max(1, cur - 2);
        let end = Math.min(totalPages, start + 4);
        start = Math.max(1, end - 4);
        return Array.from({ length: end - start + 1 }, (_, i) => start + i);
    };

    // Progress value: 0% = safe, 100% = expired/critical
    const daysLeftProgress = (daysLeft) => {
        if (daysLeft == null) return 0;
        if (daysLeft <= 0) return 100;
        return Math.min(100, Math.max(0, 100 - (daysLeft / 365) * 100));
    };

    return (
        <Box p={6} bg="gray.50" minH="100vh">
            {/* Header */}
            <Box
                bg="linear-gradient(135deg, #DC2626 0%, #F87171 100%)"
                borderRadius="xl"
                p={8}
                mb={8}
                color="white"
                boxShadow="xl"
                position="relative"
                overflow="hidden"
            >
                <Box position="absolute" top="-50px" right="-50px" w="200px" h="200px"
                    bg="rgba(255,255,255,0.1)" borderRadius="full" />
                <Box position="absolute" bottom="-30px" left="-30px" w="150px" h="150px"
                    bg="rgba(255,255,255,0.05)" borderRadius="full" />

                <Flex justify="space-between" align="center" w="full" position="relative" zIndex={1}>
                    <VStack align="flex-start" spacing={3}>
                        <Heading size="2xl" fontWeight="bold" letterSpacing="-0.5px">
                            Expiry Monitoring Dashboard
                        </Heading>
                        <Text fontSize="lg" opacity={0.9} maxW="600px">
                            Proactive monitoring of batch expiries with real-time alerts
                        </Text>
                        <Wrap spacing={3} pt={2}>
                            <WrapItem>
                                <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full">
                                    <HStack spacing={1}>
                                        <FiCalendar />
                                        <Text>Near Expiry: {filters.days} days</Text>
                                    </HStack>
                                </Badge>
                            </WrapItem>
                            <WrapItem>
                                <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full">
                                    Real-time Monitoring
                                </Badge>
                            </WrapItem>
                            {urgentExpiries.length > 0 && (
                                <WrapItem>
                                    <Badge colorScheme="red" px={3} py={1} borderRadius="full">
                                        {urgentExpiries.length} Urgent Alerts
                                    </Badge>
                                </WrapItem>
                            )}
                        </Wrap>
                    </VStack>

                    <HStack spacing={3}>
                        <Tooltip label="Print Report">
                            <IconButton icon={<FiPrinter />} bg="white" color="#DC2626"
                                _hover={{ bg: "gray.100" }} size="lg" aria-label="Print" borderRadius="lg" />
                        </Tooltip>
                        <Tooltip label="Share Alerts">
                            <IconButton icon={<FiShare2 />} bg="white" color="#DC2626"
                                _hover={{ bg: "gray.100" }} size="lg" aria-label="Share" borderRadius="lg" />
                        </Tooltip>
                        <Button leftIcon={<FiDownload />} bg="white" color="#DC2626"
                            _hover={{ bg: "gray.100" }} size="lg" onClick={exportReport}
                            borderRadius="lg" boxShadow="md">
                            Export Report
                        </Button>
                    </HStack>
                </Flex>
            </Box>

            {/* Urgent Expiry Alert Banner */}
            {urgentExpiries.length > 0 && (
                <Alert status="error" borderRadius="xl" mb={6} variant="left-accent">
                    <AlertIcon />
                    <Box flex="1">
                        <AlertTitle>Urgent Expiry Alerts!</AlertTitle>
                        <AlertDescription fontSize="sm">
                            {urgentExpiries.length} batches expiring within 7 days. Take immediate action.
                        </AlertDescription>
                    </Box>
                    <Button size="sm" colorScheme="red" variant="solid">
                        View All
                    </Button>
                </Alert>
            )}

            {/* Stats Cards */}
            <SimpleGrid columns={[1, 2, 3, 5]} spacing={6} mb={8}>
                <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid"
                    borderColor="red.500" _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Stat>
                                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Expired Batches</StatLabel>
                                <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">{summary.expired}</StatNumber>
                                <StatHelpText color="red.500" fontSize="xs">Immediate action required</StatHelpText>
                            </Stat>
                            <Box p={3} bg="red.50" borderRadius="lg" color="red.500"><FiXCircle size={22} /></Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid"
                    borderColor="orange.500" _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Stat>
                                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Near Expiry</StatLabel>
                                <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">{summary.near}</StatNumber>
                                <StatHelpText color="orange.500" fontSize="xs">Within {filters.days} days</StatHelpText>
                            </Stat>
                            <Box p={3} bg="orange.50" borderRadius="lg" color="orange.500"><FiAlertTriangle size={22} /></Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid"
                    borderColor="blue.500" _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Stat>
                                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Total Batches</StatLabel>
                                <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">{summary.total_batches}</StatNumber>
                                <StatHelpText fontSize="xs">Monitored batches</StatHelpText>
                            </Stat>
                            <Box p={3} bg="blue.50" borderRadius="lg" color="blue.500"><FiClock size={22} /></Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid"
                    borderColor="red.400" _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Stat>
                                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Urgent Expiry</StatLabel>
                                <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">{summary.urgent_expiry}</StatNumber>
                                <StatHelpText color="red.400" fontSize="xs">≤ 7 days remaining</StatHelpText>
                            </Stat>
                            <Box p={3} bg="red.100" borderRadius="lg" color="red.400"><FiBell size={22} /></Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid"
                    borderColor="purple.500" _hover={{ transform: "translateY(-4px)", shadow: "xl" }}
                    transition="all 0.3s ease">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Stat>
                                <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">Value at Risk</StatLabel>
                                <StatNumber fontSize="xl" color="gray.800" fontWeight="bold" noOfLines={1}>
                                    ₹{fmtNum(summary.total_value_at_risk)}
                                </StatNumber>
                                <StatHelpText color="purple.500" fontSize="xs">Total expiring value</StatHelpText>
                            </Stat>
                            <Box p={3} bg="purple.50" borderRadius="lg" color="purple.500"><FiTrendingDown size={22} /></Box>
                        </Flex>
                    </CardBody>
                </Card>
            </SimpleGrid>

            {/* Urgent Expiries Quick View */}
            {urgentExpiries.length > 0 && (
                <Card shadow="lg" mb={6} borderRadius="xl" border="1px solid" borderColor="red.200">
                    <CardHeader pb={3} bg="red.50" borderTopRadius="xl">
                        <Flex align="center">
                            <Icon as={FiAlertOctagon} mr={2} color="red.500" />
                            <Heading size="md" color="red.700">Urgent Expiries (≤ 7 days)</Heading>
                        </Flex>
                    </CardHeader>
                    <CardBody>
                        <SimpleGrid columns={[1, 2, 3, 5]} spacing={4}>
                            {urgentExpiries.map((batch) => (
                                <Card key={batch.grn_item_id} bg="red.50" p={3} borderRadius="lg"
                                    border="1px solid" borderColor="red.200">
                                    <VStack align="flex-start" spacing={2}>
                                        <Text fontWeight="bold" fontSize="sm" color="red.800" noOfLines={1}>
                                            {batch.item_name}
                                        </Text>
                                        <Text fontSize="xs" color="red.600" noOfLines={1}>
                                            Batch: {batch.batch_no || "—"}
                                        </Text>
                                        <HStack spacing={2}>
                                            <Badge colorScheme="red" fontSize="xs">
                                                {batch.days_left} days
                                            </Badge>
                                            <Text fontSize="xs" color="gray.600">
                                                {formatDate(batch.expiry_date)}
                                            </Text>
                                        </HStack>
                                        <Text fontSize="xs" color="red.700" fontWeight="medium">
                                            Qty: {fmtNum(batch.current_qty)}
                                        </Text>
                                    </VStack>
                                </Card>
                            ))}
                        </SimpleGrid>
                    </CardBody>
                </Card>
            )}

            {/* Filters Card */}
            <Card shadow="lg" mb={6} borderRadius="xl" border="1px solid" borderColor="gray.200" overflow="hidden">
                <CardHeader bg="gray.50" borderBottom="1px solid" borderColor="gray.200" py={4}>
                    <Flex align="center" justify="space-between">
                        <HStack spacing={3}>
                            <Box p={2} bg="blue.100" borderRadius="md">
                                <FiFilter color="#3B82F6" />
                            </Box>
                            <Heading size="md" color="gray.800">Filter & Monitor</Heading>
                        </HStack>
                        <Tooltip label="Refresh expiry data">
                            <IconButton icon={<FiRefreshCw />} onClick={() => fetchExpiry({ page: 1 })}
                                isLoading={loading} variant="ghost" colorScheme="blue" size="sm" aria-label="Refresh" />
                        </Tooltip>
                    </Flex>
                </CardHeader>

                <CardBody pt={6}>
                    <Grid templateColumns={["1fr", "1fr 1fr", "repeat(4, 1fr)"]} gap={4} mb={4}>
                        {/* Item Select */}
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Item</Text>
                            <RSSelect
                                placeholder="Search item..."
                                isClearable
                                isSearchable
                                menuPortalTarget={document.body}
                                options={itemsList.map(it => ({ value: it.item_id, label: it.item_name }))}
                                styles={{ control: base => ({ ...base, borderColor: "#E2E8F0", borderRadius: "8px", minHeight: "40px" }) }}
                                value={filters.item_id
                                    ? { value: filters.item_id, label: itemsList.find(x => x.item_id === filters.item_id)?.item_name || "" }
                                    : null}
                                onChange={sel => setFilters(f => ({ ...f, item_id: sel?.value || null }))}
                            />
                        </Box>

                        {/* Store Select */}
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Store</Text>
                            <RSSelect
                                placeholder="Select store..."
                                isClearable
                                isSearchable
                                menuPortalTarget={document.body}
                                options={storesList.map(s => ({ value: s.store_id, label: s.store_name }))}
                                styles={{ control: base => ({ ...base, borderColor: "#E2E8F0", borderRadius: "8px", minHeight: "40px" }) }}
                                value={filters.store_id
                                    ? { value: filters.store_id, label: storesList.find(x => x.store_id === filters.store_id)?.store_name || "" }
                                    : null}
                                onChange={sel => setFilters(f => ({ ...f, store_id: sel?.value || null }))}
                            />
                        </Box>

                        {/* Category Select */}
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Category</Text>
                            <RSSelect
                                placeholder="Select category..."
                                isClearable
                                isSearchable
                                menuPortalTarget={document.body}
                                options={categoryList.map(c => ({ value: c.category_id, label: c.category_name || c.category }))}
                                styles={{ control: base => ({ ...base, borderColor: "#E2E8F0", borderRadius: "8px", minHeight: "40px" }) }}
                                value={filters.category_id
                                    ? { value: filters.category_id, label: categoryList.find(x => x.category_id === filters.category_id)?.category_name || "" }
                                    : null}
                                onChange={sel => setFilters(f => ({ ...f, category_id: sel?.value || null }))}
                            />
                        </Box>

                        {/* Days Input */}
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                                Near Expiry (days)
                            </Text>
                            <InputGroup>
                                <InputLeftElement><FiClock color="#718096" /></InputLeftElement>
                                <Input
                                    type="number"
                                    placeholder="Days threshold"
                                    bg="white"
                                    borderRadius="8px"
                                    borderColor="#E2E8F0"
                                    _hover={{ borderColor: "#CBD5E0" }}
                                    _focus={{ borderColor: "#3B82F6", boxShadow: "0 0 0 1px #3B82F6" }}
                                    value={filters.days}
                                    onChange={e => setFilters(f => ({ ...f, days: Number(e.target.value) || 30 }))}
                                />
                            </InputGroup>
                        </Box>
                    </Grid>

                    <Grid templateColumns={["1fr", "1fr 1fr"]} gap={4} mb={4}>
                        {/* Search */}
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                                Search Batches
                            </Text>
                            <InputGroup>
                                <InputLeftElement><FiSearch color="#718096" /></InputLeftElement>
                                <Input
                                    placeholder="Search item / batch..."
                                    bg="white"
                                    borderRadius="8px"
                                    borderColor="#E2E8F0"
                                    _hover={{ borderColor: "#CBD5E0" }}
                                    _focus={{ borderColor: "#3B82F6", boxShadow: "0 0 0 1px #3B82F6" }}
                                    value={filters.q}
                                    onChange={e => setFilters(f => ({ ...f, q: e.target.value }))}
                                    onKeyDown={e => e.key === "Enter" && fetchExpiry({ page: 1 })}
                                />
                            </InputGroup>
                        </Box>

                        {/* Status Filter */}
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                                Status Filter
                            </Text>
                            <Select
                                bg="white"
                                borderRadius="8px"
                                borderColor="#E2E8F0"
                                _hover={{ borderColor: "#CBD5E0" }}
                                _focus={{ borderColor: "#3B82F6", boxShadow: "0 0 0 1px #3B82F6" }}
                                placeholder="All Statuses"
                                value={filters.status}
                                onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
                            >
                                <option value="expired">Expired Only</option>
                                <option value="near">Near Expiry Only</option>
                                <option value="urgent">Urgent (≤7 days)</option>
                                <option value="safe">Safe Only</option>
                            </Select>
                        </Box>
                    </Grid>

                    <Divider my={4} />

                    <Flex justify="space-between" align="center">
                        <HStack spacing={3}>
                            <Button leftIcon={<FiSearch />} colorScheme="blue"
                                onClick={() => fetchExpiry({ page: 1 })} isLoading={loading}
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
                                <Text>{meta.total} batches found</Text>
                            </HStack>
                        </Badge>
                    </Flex>
                </CardBody>
            </Card>

            {/* Table Card */}
            <Card shadow="lg" borderRadius="xl" border="1px solid" borderColor="gray.200" overflow="hidden">
                <CardHeader bg="gray.50" borderBottom="1px solid" borderColor="gray.200" py={4}>
                    <Flex align="center" justify="space-between">
                        <HStack spacing={3}>
                            <Box p={2} bg="gray.100" borderRadius="md">
                                <FiClock color="#4A5568" />
                            </Box>
                            <Heading size="md" color="gray.800">Expiry Batch Details</Heading>
                            <Badge colorScheme="blue" borderRadius="full" px={3}>
                                Page {meta.page} of {Math.max(1, meta.pages)}
                            </Badge>
                        </HStack>
                        <Tooltip label="Table information">
                            <IconButton icon={<FiInfo />} variant="ghost" colorScheme="gray"
                                size="sm" aria-label="Info" />
                        </Tooltip>
                    </Flex>
                </CardHeader>

                <CardBody p={0}>
                    {loading ? (
                        <Center py={20}>
                            <VStack spacing={4}>
                                <Spinner size="xl" color="blue.500" thickness="4px" />
                                <Text color="gray.600">Loading expiry monitoring data...</Text>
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
                                            <Th color="gray.600" fontWeight="semibold">Batch Details</Th>
                                            <Th color="gray.600" fontWeight="semibold">Expiry Date</Th>
                                            <Th color="gray.600" fontWeight="semibold" isNumeric>Days Left</Th>
                                            <Th color="gray.600" fontWeight="semibold" isNumeric>Quantity</Th>
                                            <Th color="gray.600" fontWeight="semibold">Status</Th>
                                            <Th color="gray.600" fontWeight="semibold">Actions</Th>
                                        </Tr>
                                    </Thead>

                                    <Tbody>
                                        {data.length === 0 ? (
                                            <Tr>
                                                <Td colSpan={9}>
                                                    <Center py={16}>
                                                        <VStack spacing={4}>
                                                            <Box p={4} bg="gray.100" borderRadius="full">
                                                                <FiCheckCircle size={32} color="#718096" />
                                                            </Box>
                                                            <Text color="gray.600" fontSize="lg">
                                                                No expiry batches found
                                                            </Text>
                                                            <Text color="gray.500" textAlign="center">
                                                                All batches are safe or try adjusting your filters
                                                            </Text>
                                                        </VStack>
                                                    </Center>
                                                </Td>
                                            </Tr>
                                        ) : (
                                            data.map((r, i) => {
                                                const statusInfo = getStatusInfo(r);
                                                const IconComponent = statusInfo.icon;

                                                return (
                                                    <Tr
                                                        key={r.grn_item_id || `${r.item_id}-${r.store_id}-${i}`}
                                                        _hover={{ bg: "gray.50" }}
                                                        transition="background 0.2s"
                                                        borderBottom="1px solid"
                                                        borderColor="gray.100"
                                                        bg={statusInfo.bg}
                                                    >
                                                        <Td pl={6} color="gray.500" fontWeight="medium">
                                                            {(meta.page - 1) * meta.limit + i + 1}
                                                        </Td>

                                                        <Td>
                                                            <VStack align="flex-start" spacing={1}>
                                                                <Text fontWeight="600" color="gray.800">
                                                                    {r.item_name}
                                                                </Text>
                                                                {r.specifications && typeof r.specifications === "object" && (
                                                                    <Text fontSize="xs" color="gray.600" noOfLines={1}>
                                                                        {Object.values(r.specifications).filter(Boolean).join(" • ")}
                                                                    </Text>
                                                                )}
                                                            </VStack>
                                                        </Td>

                                                        <Td>
                                                            <Badge colorScheme="purple" px={3} py={1}
                                                                borderRadius="full" fontWeight="medium">
                                                                {r.store_name}
                                                            </Badge>
                                                        </Td>

                                                        <Td>
                                                            <VStack align="flex-start" spacing={0}>
                                                                <Text fontFamily="mono" fontWeight="500" fontSize="sm">
                                                                    {r.batch_no || "No Batch"}
                                                                </Text>
                                                                <Text fontSize="xs" color="gray.500">
                                                                    ID: {r.grn_item_id}
                                                                </Text>
                                                            </VStack>
                                                        </Td>

                                                        <Td>
                                                            <VStack align="flex-start" spacing={0}>
                                                                <Text color="gray.700">{formatDate(r.expiry_date)}</Text>
                                                            </VStack>
                                                        </Td>

                                                        <Td isNumeric>
                                                            <Text fontSize="lg" fontWeight="bold"
                                                                color={getDaysLeftColor(r.days_left)}>
                                                                {r.days_left ?? "—"}
                                                            </Text>
                                                            <ChakraProgress
                                                                value={daysLeftProgress(r.days_left)}
                                                                size="xs"
                                                                colorScheme={statusInfo.color}
                                                                borderRadius="full"
                                                                mt={1}
                                                            />
                                                        </Td>

                                                        <Td isNumeric>
                                                            <Text fontWeight="bold" fontSize="md">
                                                                {fmtNum(r.current_qty, 2)}
                                                            </Text>
                                                            {r.stock_value != null && (
                                                                <Text fontSize="xs" color="gray.500">
                                                                    ₹{fmtNum(r.stock_value)}
                                                                </Text>
                                                            )}
                                                        </Td>

                                                        <Td>
                                                            <Tag colorScheme={statusInfo.color} size="sm"
                                                                borderRadius="full" px={3}>
                                                                <HStack spacing={1}>
                                                                    <IconComponent size={12} />
                                                                    <Text>{statusInfo.label}</Text>
                                                                </HStack>
                                                            </Tag>
                                                        </Td>

                                                        <Td>
                                                            <Tooltip label="View batch details">
                                                                <IconButton icon={<FiEye />} size="sm"
                                                                    variant="ghost" colorScheme="blue"
                                                                    onClick={() => viewBatchDetails(r)}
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
                                        <strong>{meta.total}</strong> batches
                                    </Text>

                                    <HStack spacing={2}>
                                        <Button size="sm" variant="outline" leftIcon={<FiChevronLeft />}
                                            isDisabled={meta.page <= 1}
                                            onClick={() => goToPage(meta.page - 1)} borderRadius="md">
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

                                        <Button size="sm" variant="outline" rightIcon={<FiChevronRight />}
                                            isDisabled={meta.page >= meta.pages}
                                            onClick={() => goToPage(meta.page + 1)} borderRadius="md">
                                            Next
                                        </Button>
                                    </HStack>

                                    <HStack spacing={4}>
                                        <Text color="gray.600" fontSize="sm">Batches per page:</Text>
                                        <select
                                            value={meta.limit}
                                            onChange={e => changeLimit(Number(e.target.value))}
                                            style={{
                                                padding: "6px 12px", borderRadius: "6px",
                                                border: "1px solid #E2E8F0", background: "white",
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

            {/* Batch Details Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg">
                <ModalOverlay />
                <ModalContent borderRadius="xl">
                    <ModalHeader borderBottom="1px solid" borderColor="gray.200">
                        Batch Expiry Details
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody py={6}>
                        {selectedBatch && (
                            <VStack spacing={6} align="stretch">
                                <SimpleGrid columns={2} spacing={4}>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Item Name</Text>
                                        <Text fontWeight="bold" color="gray.800">{selectedBatch.item_name}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Store</Text>
                                        <Badge colorScheme="purple" px={3} py={1} borderRadius="full">
                                            {selectedBatch.store_name}
                                        </Badge>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Batch Number</Text>
                                        <Text fontFamily="mono" fontWeight="medium">{selectedBatch.batch_no || "N/A"}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Current Quantity</Text>
                                        <Text fontSize="lg" fontWeight="bold">{fmtNum(selectedBatch.current_qty, 2)}</Text>
                                    </Box>
                                </SimpleGrid>

                                <Divider />

                                <Box>
                                    <Text fontSize="sm" color="gray.600" mb={1}>Expiry Status</Text>
                                    <Flex align="center" justify="space-between">
                                        {(() => {
                                            const statusInfo = getStatusInfo(selectedBatch);
                                            const IconComponent = statusInfo.icon;
                                            return (
                                                <>
                                                    <Tag colorScheme={statusInfo.color} size="lg"
                                                        borderRadius="full" px={4} py={2}>
                                                        <HStack spacing={2}>
                                                            <IconComponent />
                                                            <Text fontWeight="bold">{statusInfo.label}</Text>
                                                        </HStack>
                                                    </Tag>
                                                    <Text fontSize="2xl" fontWeight="bold"
                                                        color={getDaysLeftColor(selectedBatch.days_left)}>
                                                        {selectedBatch.days_left != null ? `${selectedBatch.days_left} days` : "—"}
                                                    </Text>
                                                </>
                                            );
                                        })()}
                                    </Flex>
                                </Box>

                                <SimpleGrid columns={1} spacing={4}>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Expiry Date</Text>
                                        <Text fontWeight="medium">{formatDate(selectedBatch.expiry_date)}</Text>
                                    </Box>
                                </SimpleGrid>

                                {selectedBatch.specifications &&
                                    typeof selectedBatch.specifications === "object" &&
                                    Object.keys(selectedBatch.specifications).length > 0 && (
                                        <Box>
                                            <Text fontSize="sm" color="gray.600" mb={2}>Specifications</Text>
                                            <Wrap spacing={2}>
                                                {Object.entries(selectedBatch.specifications).map(([key, value]) => (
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

                                {selectedBatch.stock_value != null && (
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Stock Value at Risk</Text>
                                        <Text fontSize="xl" fontWeight="bold" color="red.600">
                                            ₹{fmtNum(selectedBatch.stock_value)}
                                        </Text>
                                    </Box>
                                )}

                                <Alert status="warning" borderRadius="md">
                                    <AlertIcon />
                                    <Box>
                                        <Text fontWeight="medium">Action Required</Text>
                                        <Text fontSize="sm">
                                            {selectedBatch.is_expired
                                                ? "This batch has expired. Please dispose or return immediately."
                                                : Number(selectedBatch.days_left) <= 7
                                                    ? "This batch is expiring soon. Consider using or transferring to high-demand areas."
                                                    : "Monitor this batch regularly to prevent expiration losses."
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

export default ExpiryReport;
