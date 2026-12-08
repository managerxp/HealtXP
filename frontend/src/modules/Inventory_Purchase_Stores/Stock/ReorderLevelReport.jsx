// ReorderLevelReport.jsx

import React, { useEffect, useRef, useState } from "react";
import RSSelect from "react-select";
import {
    Box, Card, Heading, Flex, Button, Text, Table, Thead, Tbody, Tr, Th, Td,
    Input, Grid, useToast, Spinner, Center, VStack, HStack, Badge,
    InputGroup, InputLeftElement, CardHeader, CardBody,
    TableContainer, Progress, Tag, Tooltip, IconButton,
    Stat, StatLabel, StatNumber, StatHelpText
} from "@chakra-ui/react";

import {
    FiSearch,
    FiFilter,
    FiRefreshCw,
    FiDownload,
    FiDatabase,
    FiArrowDownCircle,
    FiChevronLeft,
    FiChevronRight,
    FiAlertCircle,
    FiInfo,
    FiPackage,
    FiShoppingCart
} from "react-icons/fi";

import { itemMasterAPI, storeMasterAPI, stockAPI } from "../../../utils/api";

const ReorderLevelReport = () => {
    const toast = useToast();

    const [loading, setLoading] = useState(false);
    const [itemsList, setItemsList] = useState([]);
    const [storesList, setStoresList] = useState([]);
    const [data, setData] = useState([]);

    const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, pages: 0 });

    const [filters, setFilters] = useState({
        item_id: null,
        store_id: null,
        q: ""
    });

    const [summary, setSummary] = useState({
        lowStockCount: 0,
        totalItems: 0,
        averageShortage: 0,
        criticalItems: 0
    });

    // Prevent double fetch on mount
    const isMounted = useRef(false);

    useEffect(() => {
        loadLookups();
        fetchReport({ page: 1, limit: 20 });
        isMounted.current = true;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadLookups = async () => {
        try {
            const [itemsRes, storesRes] = await Promise.all([
                itemMasterAPI.getAllItemsWithSpecifications(),
                storeMasterAPI.getAllStores()
            ]);
            setItemsList(itemsRes.data?.data || itemsRes?.data || []);
            setStoresList(storesRes?.data?.data || storesRes?.data || []);
        } catch (err) {
            console.error("Failed to load lookups:", err);
            toast({
                title: "Error loading data",
                description: "Could not load items and stores",
                status: "error",
                duration: 3000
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
            if (!p[k] && p[k] !== 0) delete p[k];
        });
        return p;
    };

    const fetchReport = async (override = {}) => {
        setLoading(true);
        try {
            const res = await stockAPI.getReorderLevelReport(buildParams(override));
            const resp = res?.data || res;
            const rows = resp.data || [];
            const m = resp.meta || { page: 1, limit: 20, total: 0, pages: 0 };

            setData(rows);
            setMeta(m);
            calculateSummary(rows, m.total);
        } catch (err) {
            toast({
                title: "Failed to load report",
                description: err.response?.data?.error || err.message,
                status: "error",
                position: "top-right",
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    const calculateSummary = (reportData, total) => {
        let lowStockCount = 0;
        let criticalItems = 0;
        let totalShortage = 0;

        reportData.forEach(item => {
            const current = Number(item.current_stock);
            const reorder = Number(item.reorder_level);
            if (reorder <= 0) return; // backend filters these out but guard here too

            if (current <= reorder) {
                lowStockCount++;
                totalShortage += Math.max(0, reorder - current);
                if (current < reorder * 0.2) criticalItems++;
            }
        });

        setSummary({
            lowStockCount,
            totalItems: total,
            averageShortage: lowStockCount > 0 ? totalShortage / lowStockCount : 0,
            criticalItems
        });
    };

    const onClearFilters = () => {
        const cleared = { item_id: null, store_id: null, q: "" };
        setFilters(cleared);
        setMeta((m) => ({ ...m, page: 1 }));
        // Pass cleared values directly — React state update is async
        fetchReport({ page: 1, ...cleared });
    };

    const exportReport = () => {
        toast({ title: "Exporting report...", status: "info", duration: 2000, position: "top" });
    };

    const goToPage = (newPage) => {
        setMeta((m) => ({ ...m, page: newPage }));
        fetchReport({ page: newPage });
    };

    const changeLimit = (newLimit) => {
        setMeta((m) => ({ ...m, limit: newLimit, page: 1 }));
        fetchReport({ page: 1, limit: newLimit });
    };

    const getStockStatus = (current, reorder) => {
        if (!reorder || reorder <= 0) return { color: "gray", label: "N/A", bg: "gray.50" };
        const percentage = (current / reorder) * 100;
        if (percentage <= 20) return { color: "red", label: "Critical", bg: "red.50" };
        if (percentage <= 50) return { color: "orange", label: "Low", bg: "orange.50" };
        if (percentage <= 100) return { color: "yellow", label: "Reorder", bg: "yellow.50" };
        return { color: "green", label: "Adequate", bg: "green.50" };
    };

    // Pagination: show up to 5 pages centered around current page
    const paginationPages = () => {
        const total = meta.pages;
        if (total <= 1) return [];
        const start = Math.max(1, Math.min(meta.page - 2, total - 4));
        const end = Math.min(total, start + 4);
        return Array.from({ length: end - start + 1 }, (_, i) => start + i);
    };

    const showFrom = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
    const showTo = Math.min(meta.page * meta.limit, meta.total);

    return (
        <Box p={6} bg="gray.50" minH="100vh">
            {/* Header */}
            <Box
                bg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
                borderRadius="xl"
                p={8}
                mb={8}
                color="white"
                boxShadow="xl"
            >
                <Flex justify="space-between" align="center" w="full">
                    <VStack align="flex-start" spacing={3}>
                        <Heading size="2xl" fontWeight="bold">
                            Reorder Level Dashboard
                        </Heading>
                        <Text fontSize="lg" opacity={0.9}>
                            Monitor and manage inventory levels across all stores
                        </Text>
                    </VStack>
                    <Button
                        leftIcon={<FiDownload />}
                        bg="white"
                        color="#667eea"
                        _hover={{ bg: "gray.100" }}
                        size="lg"
                        onClick={exportReport}
                        boxShadow="md"
                    >
                        Export Report
                    </Button>
                </Flex>
            </Box>

            {/* Stats Cards */}
            <Grid templateColumns={["1fr", "1fr 1fr", "repeat(4, 1fr)"]} gap={6} mb={8}>
                <Card bg="white" shadow="lg" borderRadius="xl" borderTop="4px" borderColor="blue.500"
                    _hover={{ transform: "translateY(-2px)", shadow: "xl" }} transition="all 0.3s">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Total Items
                                    </StatLabel>
                                    <StatNumber fontSize="3xl" color="gray.800" fontWeight="bold">
                                        {summary.totalItems}
                                    </StatNumber>
                                    <StatHelpText>With reorder level set</StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="blue.50" borderRadius="lg" color="blue.500">
                                <FiDatabase size={24} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="lg" borderRadius="xl" borderTop="4px" borderColor="orange.500"
                    _hover={{ transform: "translateY(-2px)", shadow: "xl" }} transition="all 0.3s">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Low Stock Items
                                    </StatLabel>
                                    <StatNumber fontSize="3xl" color="gray.800" fontWeight="bold">
                                        {summary.lowStockCount}
                                    </StatNumber>
                                    <StatHelpText color="orange.500">Needs attention</StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="orange.50" borderRadius="lg" color="orange.500">
                                <FiArrowDownCircle size={24} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="lg" borderRadius="xl" borderTop="4px" borderColor="red.500"
                    _hover={{ transform: "translateY(-2px)", shadow: "xl" }} transition="all 0.3s">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Critical Items
                                    </StatLabel>
                                    <StatNumber fontSize="3xl" color="gray.800" fontWeight="bold">
                                        {summary.criticalItems}
                                    </StatNumber>
                                    <StatHelpText color="red.500">Urgent action needed</StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="red.50" borderRadius="lg" color="red.500">
                                <FiAlertCircle size={24} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="lg" borderRadius="xl" borderTop="4px" borderColor="purple.500"
                    _hover={{ transform: "translateY(-2px)", shadow: "xl" }} transition="all 0.3s">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Avg. Shortage
                                    </StatLabel>
                                    <StatNumber fontSize="3xl" color="gray.800" fontWeight="bold">
                                        {Number(summary.averageShortage || 0).toFixed(1)}
                                    </StatNumber>
                                    <StatHelpText>Per low stock item</StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="purple.50" borderRadius="lg" color="purple.500">
                                <FiShoppingCart size={24} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>
            </Grid>

            {/* Filters Card */}
            <Card shadow="lg" mb={8} borderRadius="xl" border="1px solid" borderColor="gray.200" overflow="hidden">
                <CardHeader bg="gray.50" borderBottom="1px solid" borderColor="gray.200" py={4}>
                    <Flex align="center" justify="space-between">
                        <HStack spacing={3}>
                            <Box p={2} bg="blue.100" borderRadius="md">
                                <FiFilter color="#3B82F6" />
                            </Box>
                            <Heading size="md" color="gray.800">Filter Controls</Heading>
                        </HStack>
                        <Tooltip label="Refresh data">
                            <IconButton
                                icon={<FiRefreshCw />}
                                onClick={() => fetchReport({ page: 1 })}
                                isLoading={loading}
                                variant="ghost"
                                colorScheme="blue"
                                size="sm"
                                aria-label="Refresh"
                            />
                        </Tooltip>
                    </Flex>
                </CardHeader>

                <CardBody pt={6}>
                    <Grid templateColumns={["1fr", "1fr 1fr", "repeat(4, 1fr)"]} gap={4} mb={6}>
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Item</Text>
                            <RSSelect
                                placeholder="Search item..."
                                isClearable
                                isSearchable
                                menuPortalTarget={document.body}
                                options={itemsList.map(it => ({ value: it.item_id, label: it.item_name }))}
                                styles={{
                                    control: (base) => ({
                                        ...base, borderColor: "#E5E5E5", borderRadius: "8px",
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

                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Store</Text>
                            <RSSelect
                                placeholder="Select store..."
                                isClearable
                                isSearchable
                                menuPortalTarget={document.body}
                                options={storesList.map(s => ({ value: s.store_id, label: s.store_name }))}
                                styles={{
                                    control: (base) => ({
                                        ...base, borderColor: "#E5E5E5", borderRadius: "8px",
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

                        <Box gridColumn={["1", "1", "span 2"]}>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Search</Text>
                            <InputGroup>
                                <InputLeftElement>
                                    <FiSearch color="#718096" />
                                </InputLeftElement>
                                <Input
                                    placeholder="Search by item name or code..."
                                    bg="white"
                                    borderRadius="8px"
                                    borderColor="#E5E5E5"
                                    _hover={{ borderColor: "#CBD5E0" }}
                                    _focus={{ borderColor: "#3B82F6", boxShadow: "0 0 0 1px #3B82F6" }}
                                    value={filters.q}
                                    onChange={e => setFilters(f => ({ ...f, q: e.target.value }))}
                                    onKeyDown={(e) => e.key === "Enter" && fetchReport({ page: 1 })}
                                />
                            </InputGroup>
                        </Box>
                    </Grid>

                    <Flex justify="space-between" align="center">
                        <HStack spacing={3}>
                            <Button
                                leftIcon={<FiSearch />}
                                colorScheme="blue"
                                onClick={() => fetchReport({ page: 1 })}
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
                                onClick={onClearFilters}
                                size="md"
                                borderRadius="lg"
                            >
                                Clear All
                            </Button>
                        </HStack>

                        <Badge colorScheme="blue" fontSize="sm" px={4} py={2} borderRadius="full" boxShadow="sm">
                            <HStack spacing={2}>
                                <FiPackage />
                                <Text>{meta.total} items found</Text>
                            </HStack>
                        </Badge>
                    </Flex>
                </CardBody>
            </Card>

            {/* Main Table Card */}
            <Card shadow="lg" borderRadius="xl" border="1px solid" borderColor="gray.200" overflow="hidden">
                <CardHeader bg="gray.50" borderBottom="1px solid" borderColor="gray.200" py={4}>
                    <Flex align="center" justify="space-between">
                        <HStack spacing={3}>
                            <Box p={2} bg="gray.100" borderRadius="md">
                                <FiPackage color="#4A5568" />
                            </Box>
                            <Heading size="md" color="gray.800">Reorder Level Items</Heading>
                            <Badge colorScheme="blue" borderRadius="full" px={3}>
                                Page {meta.page} of {Math.max(1, meta.pages)}
                            </Badge>
                        </HStack>
                        <Tooltip label="Items are sorted: below-reorder first">
                            <IconButton
                                icon={<FiInfo />}
                                variant="ghost"
                                colorScheme="gray"
                                size="sm"
                                aria-label="Info"
                            />
                        </Tooltip>
                    </Flex>
                </CardHeader>

                <CardBody p={0}>
                    {loading ? (
                        <Center py={20}>
                            <VStack spacing={4}>
                                <Spinner size="xl" color="blue.500" thickness="4px" />
                                <Text color="gray.600">Loading inventory data...</Text>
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
                                            <Th color="gray.600" fontWeight="semibold" isNumeric>Reorder Level</Th>
                                            <Th color="gray.600" fontWeight="semibold" isNumeric>Shortage</Th>
                                            <Th color="gray.600" fontWeight="semibold">Status</Th>
                                        </Tr>
                                    </Thead>

                                    <Tbody>
                                        {data.length === 0 ? (
                                            <Tr>
                                                <Td colSpan={7}>
                                                    <Center py={16}>
                                                        <VStack spacing={4}>
                                                            <Box p={4} bg="gray.100" borderRadius="full">
                                                                <FiPackage size={32} color="#718096" />
                                                            </Box>
                                                            <Text color="gray.600" fontSize="lg">
                                                                No items found matching your criteria
                                                            </Text>
                                                            <Text color="gray.500">Try adjusting your filters</Text>
                                                        </VStack>
                                                    </Center>
                                                </Td>
                                            </Tr>
                                        ) : (
                                            data.map((r, i) => {
                                                const current = Number(r.current_stock);
                                                const reorder = Number(r.reorder_level);
                                                const shortage = Math.max(0, reorder - current);
                                                const status = getStockStatus(current, reorder);
                                                // Guard against division by zero in progress bar
                                                const percentage = reorder > 0
                                                    ? Math.min(100, (current / reorder) * 100)
                                                    : 0;

                                                return (
                                                    <Tr
                                                        key={`${r.item_id}-${r.store_id}`}
                                                        _hover={{ bg: "gray.50" }}
                                                        transition="background 0.2s"
                                                        borderBottom="1px solid"
                                                        borderColor="gray.100"
                                                    >
                                                        <Td pl={6} color="gray.500" fontWeight="medium">
                                                            {showFrom + i}
                                                        </Td>

                                                        <Td>
                                                            <VStack align="flex-start" spacing={1}>
                                                                <Text fontWeight="600" color="gray.800">
                                                                    {r.item_name}
                                                                </Text>
                                                                {r.specifications && typeof r.specifications === "object" && (
                                                                    <Text fontSize="xs" color="gray.500">
                                                                        {Object.values(r.specifications).filter(Boolean).join(" • ")}
                                                                    </Text>
                                                                )}
                                                                <Text fontSize="xs" color="gray.400">
                                                                    {r.item_code}
                                                                </Text>
                                                            </VStack>
                                                        </Td>

                                                        <Td>
                                                            <Badge colorScheme="purple" px={3} py={1}
                                                                borderRadius="full" fontWeight="medium">
                                                                {r.store_name || "—"}
                                                            </Badge>
                                                        </Td>

                                                        <Td isNumeric>
                                                            <Text
                                                                color={current <= reorder ? "orange.600" : "gray.800"}
                                                                fontWeight="bold"
                                                                fontSize="md"
                                                            >
                                                                {current.toFixed(2)}
                                                            </Text>
                                                        </Td>

                                                        <Td isNumeric color="gray.600" fontWeight="medium">
                                                            {reorder.toFixed(2)}
                                                        </Td>

                                                        <Td isNumeric>
                                                            <Text
                                                                color={shortage > 0 ? "red.600" : "green.600"}
                                                                fontWeight="bold"
                                                            >
                                                                {shortage.toFixed(2)}
                                                            </Text>
                                                        </Td>

                                                        <Td>
                                                            <Flex align="center" gap={3}>
                                                                <Tag
                                                                    colorScheme={status.color}
                                                                    size="sm"
                                                                    borderRadius="full"
                                                                    px={3}
                                                                >
                                                                    {status.label}
                                                                </Tag>
                                                                <Box flex={1}>
                                                                    <Progress
                                                                        value={percentage}
                                                                        size="sm"
                                                                        colorScheme={status.color}
                                                                        borderRadius="full"
                                                                        maxW="100px"
                                                                    />
                                                                </Box>
                                                            </Flex>
                                                        </Td>
                                                    </Tr>
                                                );
                                            })
                                        )}
                                    </Tbody>
                                </Table>
                            </TableContainer>

                            {/* Pagination */}
                            {meta.total > 0 && (
                                <Flex
                                    justify="space-between"
                                    align="center"
                                    p={6}
                                    borderTop="1px solid"
                                    borderColor="gray.200"
                                    bg="gray.50"
                                >
                                    <Text color="gray.600" fontSize="sm">
                                        Showing <strong>{showFrom}</strong> to{" "}
                                        <strong>{showTo}</strong> of{" "}
                                        <strong>{meta.total}</strong> items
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
                                            {paginationPages().map((pageNum) => (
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
                                            {meta.pages > 5 && meta.page < meta.pages - 2 && <Text>...</Text>}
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
                                        <Text color="gray.600" fontSize="sm">Items per page:</Text>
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
        </Box>
    );
};

export default ReorderLevelReport;
