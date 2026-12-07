// ItemStockReport.jsx
import React, { useEffect, useRef, useState } from "react";
import RSSelect from "react-select";
import {
    Box, Card, Heading, Flex, Button, Text, Table, Thead, Tbody, Tr, Th, Td,
    Input, Grid, useToast, Spinner, Center, Badge, VStack, HStack,
    InputGroup, InputLeftElement, Icon,
    CardHeader, CardBody, TableContainer
} from "@chakra-ui/react";
import {
    FiSearch,
    FiChevronLeft,
    FiChevronRight,
    FiFilter,
    FiRefreshCw,
    FiDownload,
    FiBox,
    FiShoppingCart,
    FiTrendingUp,
    FiArchive
} from "react-icons/fi";
import { format, parseISO } from "date-fns";
import { stockAPI, itemMasterAPI, storeMasterAPI } from "../../../utils/api";

// Avoids UTC-midnight timezone shift for date-only strings
const fmtDate = (val, fmt = "MMM dd, yyyy") => {
    if (!val) return "-";
    try {
        return format(typeof val === "string" ? parseISO(val) : val, fmt);
    } catch {
        return "-";
    }
};

const ItemStockReport = () => {
    const toast = useToast();
    const [loading, setLoading] = useState(false);
    const [itemsList, setItemsList] = useState([]);
    const [storesList, setStoresList] = useState([]);
    const [data, setData] = useState([]);
    const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, pages: 0 });

    const [filters, setFilters] = useState({
        q: "",
        item_id: null,
        store_id: null,
        min_qty: "",
        max_qty: "",
    });

    const [stats, setStats] = useState({
        totalItems: 0,
        lowStock: 0,
        outOfStock: 0,
        totalValue: 0
    });

    // Prevent double fetch: mount effect fires once; pagination handled via goToPage/changeLimit
    const isMounted = useRef(false);

    useEffect(() => {
        loadLookups();
        fetchStock({ page: 1, limit: 20 });
        isMounted.current = true;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadLookups = async () => {
        try {
            const [itemsRes, storesRes] = await Promise.all([
                itemMasterAPI.getAllItemsWithSpecifications?.(),
                storeMasterAPI.getAllStores?.(),
            ]);
            setItemsList(itemsRes?.data?.data || itemsRes?.data || itemsRes || []);
            setStoresList(storesRes?.data?.data || storesRes?.data || storesRes || []);
        } catch (err) {
            console.error("Failed to load lookups:", err);
        }
    };

    const buildParams = (override = {}) => {
        const p = {
            page: meta.page,
            limit: meta.limit,
            q: filters.q,
            item_id: filters.item_id,
            store_id: filters.store_id,
            min_qty: filters.min_qty,
            max_qty: filters.max_qty,
            ...override,
        };
        Object.keys(p).forEach((k) => {
            if (!p[k] && p[k] !== 0) delete p[k];
        });
        return p;
    };

    const fetchStock = async (override = {}) => {
        setLoading(true);
        try {
            const res = await stockAPI.getItemStock(buildParams(override));
            const resp = res?.data || res;
            const rows = resp.data || [];

            setData(rows);
            setMeta(resp.meta || { page: 1, limit: 20, total: 0, pages: 0 });
            calculateStats(rows, resp.meta?.total || rows.length);
        } catch (err) {
            toast({
                title: "Failed to load stock",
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

    const calculateStats = (stockData, total) => {
        const lowStock = stockData.filter(
            (item) => Number(item.current_qty) > 0 &&
                Number(item.current_qty) <= Number(item.reorder_level || 10)
        ).length;
        const outOfStock = stockData.filter((item) => Number(item.current_qty) <= 0).length;
        const totalValue = stockData.reduce(
            (sum, item) => sum + Number(item.stock_value || 0), 0
        );

        setStats({ totalItems: total, lowStock, outOfStock, totalValue });
    };

    const getStockStatus = (row) => {
        const qty = Number(row.current_qty);
        const reorder = Number(row.reorder_level || 10);
        if (qty <= 0) return { color: "red", label: "Out of Stock" };
        if (qty <= reorder) return { color: "orange", label: "Low Stock" };
        return { color: "green", label: "In Stock" };
    };

    const goToPage = (newPage) => {
        setMeta((m) => ({ ...m, page: newPage }));
        fetchStock({ page: newPage });
    };

    const onApplyFilters = () => {
        fetchStock({ page: 1 });
    };

    const onReset = () => {
        const cleared = { q: "", item_id: null, store_id: null, min_qty: "", max_qty: "" };
        setFilters(cleared);
        setMeta((m) => ({ ...m, page: 1 }));
        // Pass cleared values directly — React state update is async
        fetchStock({ page: 1, q: "", item_id: null, store_id: null, min_qty: "", max_qty: "" });
    };

    const exportReport = () => {
        toast({ title: "Exporting report...", status: "info", duration: 2000 });
    };

    // Pagination page buttons: show up to 5 pages centered around current page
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
            <VStack spacing={4} mb={8} align="flex-start">
                <Flex justify="space-between" w="full" align="center">
                    <VStack align="flex-start" spacing={1}>
                        <Heading size="xl" color="gray.800" fontWeight="bold">
                            Stock Inventory
                        </Heading>
                        <Text color="gray.600" fontSize="lg">
                            Real-time stock levels across all stores
                        </Text>
                    </VStack>
                    <Button
                        leftIcon={<FiDownload />}
                        colorScheme="blue"
                        variant="outline"
                        onClick={exportReport}
                    >
                        Export
                    </Button>
                </Flex>
            </VStack>

            {/* Stats Cards */}
            <Grid templateColumns={["1fr", "1fr 1fr", "repeat(4, 1fr)"]} gap={6} mb={6}>
                <Card bg="white" shadow="sm" borderLeft="4px" borderColor="blue.500">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="blue.50" borderRadius="md">
                                <Icon as={FiBox} w={6} h={6} color="blue.500" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Total Items</Text>
                                <Heading size="lg" color="gray.800">{stats.totalItems}</Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="sm" borderLeft="4px" borderColor="orange.500">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="orange.50" borderRadius="md">
                                <Icon as={FiTrendingUp} w={6} h={6} color="orange.500" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Low Stock</Text>
                                <Heading size="lg" color="gray.800">{stats.lowStock}</Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="sm" borderLeft="4px" borderColor="red.500">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="red.50" borderRadius="md">
                                <Icon as={FiArchive} w={6} h={6} color="red.500" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Out of Stock</Text>
                                <Heading size="lg" color="gray.800">{stats.outOfStock}</Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="sm" borderLeft="4px" borderColor="green.500">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="green.50" borderRadius="md">
                                <Icon as={FiShoppingCart} w={6} h={6} color="green.500" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Total Value</Text>
                                <Heading size="md" color="gray.800">
                                    ₹{Number(stats.totalValue || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>
            </Grid>

            {/* Filters Card */}
            <Card shadow="md" mb={6} bg="white">
                <CardHeader pb={3}>
                    <Flex align="center">
                        <Icon as={FiFilter} mr={2} color="blue.500" />
                        <Heading size="md">Filters & Search</Heading>
                    </Flex>
                </CardHeader>
                <CardBody>
                    <Grid templateColumns={["1fr", "1fr 1fr", "repeat(4, 1fr)"]} gap={4} mb={4}>
                        <InputGroup>
                            <InputLeftElement>
                                <FiSearch color="gray.400" />
                            </InputLeftElement>
                            <Input
                                placeholder="Search items..."
                                value={filters.q}
                                onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                                bg="white"
                            />
                        </InputGroup>

                        <RSSelect
                            placeholder="Select Item"
                            isClearable
                            options={itemsList.map((it) => ({
                                value: it.item_id,
                                label: it.item_name,
                            }))}
                            value={
                                filters.item_id
                                    ? {
                                        value: filters.item_id,
                                        label: itemsList.find((x) => x.item_id === filters.item_id)?.item_name || "",
                                    }
                                    : null
                            }
                            onChange={(sel) => setFilters((f) => ({ ...f, item_id: sel?.value || null }))}
                            styles={{
                                control: (base) => ({
                                    ...base,
                                    backgroundColor: "white",
                                    borderColor: "#E2E8F0",
                                    minHeight: "40px"
                                })
                            }}
                            menuPortalTarget={document.body}
                        />

                        <RSSelect
                            placeholder="Select Store"
                            isClearable
                            options={storesList.map((s) => ({
                                value: s.store_id,
                                label: s.store_name,
                            }))}
                            value={
                                filters.store_id
                                    ? {
                                        value: filters.store_id,
                                        label: storesList.find((x) => x.store_id === filters.store_id)?.store_name || "",
                                    }
                                    : null
                            }
                            onChange={(sel) => setFilters((f) => ({ ...f, store_id: sel?.value || null }))}
                            styles={{
                                control: (base) => ({
                                    ...base,
                                    backgroundColor: "white",
                                    borderColor: "#E2E8F0",
                                    minHeight: "40px"
                                })
                            }}
                            menuPortalTarget={document.body}
                        />

                        <HStack spacing={2}>
                            <Input
                                placeholder="Min qty"
                                type="number"
                                value={filters.min_qty}
                                onChange={(e) => setFilters((f) => ({ ...f, min_qty: e.target.value }))}
                                bg="white"
                            />
                            <Input
                                placeholder="Max qty"
                                type="number"
                                value={filters.max_qty}
                                onChange={(e) => setFilters((f) => ({ ...f, max_qty: e.target.value }))}
                                bg="white"
                            />
                        </HStack>
                    </Grid>

                    <Flex justify="space-between" align="center">
                        <HStack spacing={3}>
                            <Button
                                leftIcon={<FiSearch />}
                                colorScheme="blue"
                                onClick={onApplyFilters}
                                isLoading={loading}
                            >
                                Apply Filters
                            </Button>

                            <Button
                                leftIcon={<FiRefreshCw />}
                                variant="outline"
                                onClick={onReset}
                            >
                                Reset
                            </Button>
                        </HStack>

                        <Badge colorScheme="blue" fontSize="md" px={3} py={1}>
                            {meta.total} records found
                        </Badge>
                    </Flex>
                </CardBody>
            </Card>

            {/* Data Table */}
            <Card shadow="md" bg="white">
                <CardHeader pb={3}>
                    <Flex justify="space-between" align="center">
                        <Heading size="md">Stock Details</Heading>
                        {loading && (
                            <HStack>
                                <Spinner size="sm" />
                                <Text fontSize="sm" color="gray.600">Loading...</Text>
                            </HStack>
                        )}
                    </Flex>
                </CardHeader>

                <CardBody p={0}>
                    <TableContainer>
                        <Table size="md">
                            <Thead bg="gray.50">
                                <Tr>
                                    <Th>#</Th>
                                    <Th>Item Details</Th>
                                    <Th>Store</Th>
                                    <Th>Batch</Th>
                                    <Th>Expiry</Th>
                                    <Th isNumeric>Stock Level</Th>
                                    <Th isNumeric>Stock Value</Th>
                                    <Th>Status</Th>
                                    <Th>Last GRN</Th>
                                </Tr>
                            </Thead>

                            <Tbody>
                                {data.length === 0 && !loading ? (
                                    <Tr>
                                        <Td colSpan={9}>
                                            <Center py={8}>
                                                <VStack>
                                                    <Icon as={FiBox} w={12} h={12} color="gray.300" />
                                                    <Text color="gray.500">No stock records found</Text>
                                                    <Button
                                                        variant="link"
                                                        colorScheme="blue"
                                                        onClick={() => fetchStock()}
                                                    >
                                                        Refresh
                                                    </Button>
                                                </VStack>
                                            </Center>
                                        </Td>
                                    </Tr>
                                ) : data.map((r, i) => {
                                    const stockStatus = getStockStatus(r);
                                    const isExpired = r.expiry_date && parseISO(r.expiry_date) < new Date();
                                    return (
                                        <Tr
                                            key={r.stock_id || i}
                                            _hover={{ bg: "gray.50" }}
                                            transition="background 0.2s"
                                        >
                                            <Td fontWeight="medium">
                                                {showFrom + i}
                                            </Td>
                                            <Td>
                                                <Box>
                                                    <Text fontWeight="600" color="gray.800">
                                                        {r.item_name}
                                                    </Text>
                                                    {r.specifications && typeof r.specifications === "object" && (
                                                        <Text fontSize="sm" color="gray.600" mt={1}>
                                                            {Object.values(r.specifications).filter(Boolean).join(" • ")}
                                                        </Text>
                                                    )}
                                                    <Text fontSize="xs" color="gray.500" mt={1}>
                                                        Code: {r.item_code || "N/A"}
                                                    </Text>
                                                </Box>
                                            </Td>
                                            <Td>
                                                <Badge colorScheme="purple" variant="subtle">
                                                    {r.store_name}
                                                </Badge>
                                            </Td>
                                            <Td>
                                                <Text fontFamily="mono" fontSize="sm">
                                                    {r.batch_no || "-"}
                                                </Text>
                                            </Td>
                                            <Td>
                                                {r.expiry_date ? (
                                                    <Badge
                                                        colorScheme={isExpired ? "red" : "gray"}
                                                        variant="subtle"
                                                    >
                                                        {fmtDate(r.expiry_date)}
                                                    </Badge>
                                                ) : "-"}
                                            </Td>
                                            <Td isNumeric>
                                                <VStack spacing={1} align="flex-end">
                                                    <Text fontWeight="600">
                                                        {Number(r.current_qty || 0).toFixed(2)}
                                                    </Text>
                                                    <Text fontSize="sm" color="gray.600">
                                                        Opening: {Number(r.opening_qty || 0).toFixed(2)}
                                                    </Text>
                                                </VStack>
                                            </Td>
                                            <Td isNumeric>
                                                <Text fontWeight="500">
                                                    ₹{Number(r.stock_value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                                </Text>
                                            </Td>
                                            <Td>
                                                <Badge colorScheme={stockStatus.color} variant="subtle">
                                                    {stockStatus.label}
                                                </Badge>
                                            </Td>
                                            <Td>
                                                <Text fontSize="sm" color="gray.600">
                                                    {fmtDate(r.last_grn_date)}
                                                </Text>
                                            </Td>
                                        </Tr>
                                    );
                                })}
                            </Tbody>
                        </Table>
                    </TableContainer>

                    {/* Pagination */}
                    {meta.total > 0 && (
                        <Flex justify="space-between" align="center" p={4} borderTop="1px" borderColor="gray.100">
                            <Text color="gray.600" fontSize="sm">
                                Showing {showFrom} to {showTo} of {meta.total} entries
                            </Text>

                            <HStack spacing={2}>
                                <Button
                                    size="sm"
                                    leftIcon={<FiChevronLeft />}
                                    isDisabled={meta.page <= 1}
                                    onClick={() => goToPage(meta.page - 1)}
                                    variant="outline"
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
                                        >
                                            {pageNum}
                                        </Button>
                                    ))}
                                    {meta.pages > 5 && meta.page < meta.pages - 2 && <Text>...</Text>}
                                </HStack>

                                <Button
                                    size="sm"
                                    rightIcon={<FiChevronRight />}
                                    isDisabled={meta.page >= meta.pages}
                                    onClick={() => goToPage(meta.page + 1)}
                                    variant="outline"
                                >
                                    Next
                                </Button>
                            </HStack>
                        </Flex>
                    )}
                </CardBody>
            </Card>
        </Box>
    );
};

export default ItemStockReport;
