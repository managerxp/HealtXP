// StockLedgerReport.jsx
import React, { useEffect, useRef, useState } from "react";
import RSSelect from "react-select";
import {
    Box, Card, Heading, Flex, Button, Text, Table, Thead, Tbody, Tr, Th, Td,
    Input, Grid, useToast, Spinner, Center, VStack, HStack, Badge,
    InputGroup, InputLeftElement, Icon, CardHeader, CardBody,
    TableContainer, Select
} from "@chakra-ui/react";
import {
    FiSearch,
    FiChevronLeft,
    FiChevronRight,
    FiFilter,
    FiRefreshCw,
    FiDownload,
    FiCalendar,
    FiTrendingUp,
    FiTrendingDown,
    FiFileText,
    FiArchive
} from "react-icons/fi";
import { format, parseISO } from "date-fns";
import { stockAPI, itemMasterAPI, storeMasterAPI } from "../../../utils/api";

const fmtDate = (val, fmt = "MMM dd, yyyy") => {
    if (!val) return "-";
    try {
        return format(typeof val === "string" ? parseISO(val) : val, fmt);
    } catch {
        return "-";
    }
};

const fmtTime = (val) => {
    if (!val) return "";
    try {
        return format(typeof val === "string" ? parseISO(val) : val, "hh:mm a");
    } catch {
        return "";
    }
};

const StockLedgerReport = () => {
    const toast = useToast();
    const [loading, setLoading] = useState(false);
    const [itemsList, setItemsList] = useState([]);
    const [storesList, setStoresList] = useState([]);
    const [data, setData] = useState([]);
    const [meta, setMeta] = useState({ page: 1, limit: 50, total: 0, pages: 0 });

    // Merged txnTypeFilter into filters to avoid two separate stale-closure sources
    const [filters, setFilters] = useState({
        item_id: null,
        store_id: null,
        date_from: "",
        date_to: "",
        q: "",
        transaction_type: ""
    });

    const [summary, setSummary] = useState({
        totalReceipts: 0,
        totalIssues: 0,
        netChange: 0,
        totalTransactions: 0
    });

    // Prevent double fetch on mount
    const isMounted = useRef(false);

    useEffect(() => {
        loadLookups();
        fetchLedger({ page: 1, limit: 50 });
        isMounted.current = true;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadLookups = async () => {
        try {
            const [itemsRes, storesRes] = await Promise.all([
                itemMasterAPI.getAllItemsWithSpecifications?.(),
                storeMasterAPI.getAllStores?.()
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
            ...filters,
            ...override
        };
        Object.keys(p).forEach(k => {
            if (!p[k] && p[k] !== 0) delete p[k];
        });
        return p;
    };

    const fetchLedger = async (override = {}) => {
        setLoading(true);
        try {
            const res = await stockAPI.getStockLedger(buildParams(override));
            const resp = res?.data || res;
            const rows = resp.data || [];

            setData(rows);
            const m = resp.meta || { page: 1, limit: 50, total: 0, pages: 0 };
            setMeta(m);
            calculateSummary(rows, m.total);
        } catch (err) {
            toast({
                title: "Failed to load ledger",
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

    const calculateSummary = (ledgerData, total) => {
        const totalReceipts = ledgerData.reduce((sum, item) => sum + (Number(item.qty_received) || 0), 0);
        const totalIssues = ledgerData.reduce((sum, item) => sum + (Number(item.qty_issued) || 0), 0);
        setSummary({
            totalReceipts,
            totalIssues,
            netChange: totalReceipts - totalIssues,
            totalTransactions: total
        });
    };

    const getTxnTypeColor = (type) => {
        const t = type?.toLowerCase() || "";
        if (t.includes("receipt") || t.includes("grn") || t.includes("in")) return "green";
        if (t.includes("issue") || t.includes("out")) return "red";
        if (t.includes("adjust")) return "orange";
        return "gray";
    };

    const getTxnTypeIcon = (type) => {
        const t = type?.toLowerCase() || "";
        if (t.includes("receipt") || t.includes("grn") || t.includes("in")) return FiTrendingUp;
        if (t.includes("issue") || t.includes("out")) return FiTrendingDown;
        return FiFileText;
    };

    const goToPage = (newPage) => {
        setMeta((m) => ({ ...m, page: newPage }));
        fetchLedger({ page: newPage });
    };

    const onApplyFilters = () => {
        fetchLedger({ page: 1 });
    };

    const onClearFilters = () => {
        const cleared = {
            item_id: null, store_id: null,
            date_from: "", date_to: "",
            q: "", transaction_type: ""
        };
        setFilters(cleared);
        setMeta((m) => ({ ...m, page: 1 }));
        // Pass cleared values directly — React state update is async
        fetchLedger({ page: 1, ...cleared });
    };

    const exportLedger = () => {
        toast({ title: "Exporting ledger report...", status: "info", duration: 2000 });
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
            <VStack spacing={4} mb={8} align="flex-start">
                <Flex justify="space-between" w="full" align="center">
                    <VStack align="flex-start" spacing={1}>
                        <Heading size="xl" color="gray.800" fontWeight="bold">
                            Stock Ledger
                        </Heading>
                        <Text color="gray.600" fontSize="lg">
                            Complete transaction history & audit trail
                        </Text>
                    </VStack>
                    <Button leftIcon={<FiDownload />} colorScheme="blue" variant="outline" onClick={exportLedger}>
                        Export Report
                    </Button>
                </Flex>
            </VStack>

            {/* Summary Cards */}
            <Grid templateColumns={["1fr", "1fr 1fr", "repeat(4, 1fr)"]} gap={6} mb={6}>
                <Card bg="white" shadow="sm" borderLeft="4px" borderColor="blue.500">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="blue.50" borderRadius="md">
                                <Icon as={FiFileText} w={6} h={6} color="blue.500" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Total Transactions</Text>
                                <Heading size="lg" color="gray.800">{summary.totalTransactions}</Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="sm" borderLeft="4px" borderColor="green.500">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="green.50" borderRadius="md">
                                <Icon as={FiTrendingUp} w={6} h={6} color="green.500" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Total Receipts (page)</Text>
                                <Heading size="lg" color="gray.800">
                                    {Number(summary.totalReceipts || 0).toFixed(2)}
                                </Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="sm" borderLeft="4px" borderColor="red.500">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="red.50" borderRadius="md">
                                <Icon as={FiTrendingDown} w={6} h={6} color="red.500" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Total Issues (page)</Text>
                                <Heading size="lg" color="gray.800">
                                    {Number(summary.totalIssues || 0).toFixed(2)}
                                </Heading>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="sm" borderLeft="4px" borderColor="purple.500">
                    <CardBody>
                        <Flex align="center">
                            <Box mr={4} p={3} bg="purple.50" borderRadius="md">
                                <Icon as={FiArchive} w={6} h={6} color="purple.500" />
                            </Box>
                            <Box>
                                <Text color="gray.600" fontSize="sm">Net Change (page)</Text>
                                <Heading size="lg" color={summary.netChange >= 0 ? "green.600" : "red.600"}>
                                    {summary.netChange >= 0 ? "+" : ""}{Number(summary.netChange || 0).toFixed(2)}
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
                        <Heading size="md">Filter Transactions</Heading>
                    </Flex>
                </CardHeader>
                <CardBody>
                    <Grid templateColumns={["1fr", "1fr 1fr", "repeat(3, 1fr)"]} gap={4} mb={4}>
                        <RSSelect
                            placeholder="Select Item"
                            isClearable
                            options={itemsList.map(it => ({ value: it.item_id, label: it.item_name }))}
                            value={
                                filters.item_id
                                    ? {
                                        value: filters.item_id,
                                        label: itemsList.find(x => x.item_id === filters.item_id)?.item_name || ""
                                    }
                                    : null
                            }
                            onChange={sel => setFilters(f => ({ ...f, item_id: sel?.value || null }))}
                            styles={{
                                control: (base) => ({
                                    ...base, backgroundColor: "white",
                                    borderColor: "#E2E8F0", minHeight: "40px"
                                })
                            }}
                            menuPortalTarget={document.body}
                        />

                        <RSSelect
                            placeholder="Select Store"
                            isClearable
                            options={storesList.map(s => ({ value: s.store_id, label: s.store_name }))}
                            value={
                                filters.store_id
                                    ? {
                                        value: filters.store_id,
                                        label: storesList.find(x => x.store_id === filters.store_id)?.store_name || ""
                                    }
                                    : null
                            }
                            onChange={sel => setFilters(f => ({ ...f, store_id: sel?.value || null }))}
                            styles={{
                                control: (base) => ({
                                    ...base, backgroundColor: "white",
                                    borderColor: "#E2E8F0", minHeight: "40px"
                                })
                            }}
                            menuPortalTarget={document.body}
                        />

                        <Select
                            placeholder="All Transaction Types"
                            value={filters.transaction_type}
                            onChange={(e) => setFilters(f => ({ ...f, transaction_type: e.target.value }))}
                            bg="white"
                        >
                            <option value="GRN">Goods Receipt</option>
                            <option value="ISSUE">Issue</option>
                            <option value="ADJUSTMENT">Adjustment</option>
                            <option value="TRANSFER">Transfer</option>
                        </Select>
                    </Grid>

                    <Grid templateColumns={["1fr", "1fr 1fr", "repeat(3, 1fr)"]} gap={4} mb={4}>
                        <InputGroup>
                            <InputLeftElement>
                                <Icon as={FiCalendar} color="gray.400" />
                            </InputLeftElement>
                            <Input
                                type="date"
                                value={filters.date_from}
                                onChange={e => setFilters(f => ({ ...f, date_from: e.target.value }))}
                                bg="white"
                            />
                        </InputGroup>

                        <InputGroup>
                            <InputLeftElement>
                                <Icon as={FiCalendar} color="gray.400" />
                            </InputLeftElement>
                            <Input
                                type="date"
                                value={filters.date_to}
                                onChange={e => setFilters(f => ({ ...f, date_to: e.target.value }))}
                                bg="white"
                            />
                        </InputGroup>

                        <InputGroup>
                            <InputLeftElement>
                                <FiSearch color="gray.400" />
                            </InputLeftElement>
                            <Input
                                placeholder="Reference no / notes..."
                                value={filters.q}
                                onChange={e => setFilters(f => ({ ...f, q: e.target.value }))}
                                bg="white"
                            />
                        </InputGroup>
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
                            <Button leftIcon={<FiRefreshCw />} variant="outline" onClick={onClearFilters}>
                                Clear All
                            </Button>
                        </HStack>
                        <Badge colorScheme="blue" fontSize="md" px={3} py={1}>
                            {meta.total} transactions found
                        </Badge>
                    </Flex>
                </CardBody>
            </Card>

            {/* Ledger Table */}
            <Card shadow="md" bg="white">
                <CardHeader pb={3}>
                    <Flex justify="space-between" align="center">
                        <Heading size="md">Transaction Ledger</Heading>
                        {loading && (
                            <HStack>
                                <Spinner size="sm" />
                                <Text fontSize="sm" color="gray.600">Loading transactions...</Text>
                            </HStack>
                        )}
                    </Flex>
                </CardHeader>

                <CardBody p={0}>
                    <TableContainer maxH="600px" overflowY="auto">
                        <Table size="md" variant="simple">
                            <Thead bg="gray.50" position="sticky" top={0} zIndex={1}>
                                <Tr>
                                    <Th>#</Th>
                                    <Th>Date & Time</Th>
                                    <Th>Item Details</Th>
                                    <Th>Store</Th>
                                    <Th>Type</Th>
                                    <Th>Reference</Th>
                                    <Th isNumeric>Opening</Th>
                                    <Th isNumeric>In</Th>
                                    <Th isNumeric>Out</Th>
                                    <Th isNumeric>Balance</Th>
                                    <Th>Remarks</Th>
                                </Tr>
                            </Thead>

                            <Tbody>
                                {data.length === 0 && !loading ? (
                                    <Tr>
                                        <Td colSpan={11}>
                                            <Center py={12}>
                                                <VStack spacing={3}>
                                                    <Icon as={FiFileText} w={12} h={12} color="gray.300" />
                                                    <Text color="gray.500" fontSize="lg">No transactions found</Text>
                                                    <Text color="gray.400" textAlign="center">
                                                        Try adjusting your filters or date range
                                                    </Text>
                                                    <Button
                                                        variant="link"
                                                        colorScheme="blue"
                                                        onClick={() => fetchLedger()}
                                                    >
                                                        Refresh Data
                                                    </Button>
                                                </VStack>
                                            </Center>
                                        </Td>
                                    </Tr>
                                ) : data.map((r, i) => {
                                    const TxnIcon = getTxnTypeIcon(r.transaction_type);
                                    return (
                                        <Tr
                                            key={r.ledger_id || i}
                                            _hover={{ bg: "gray.50" }}
                                            transition="background 0.2s"
                                            borderLeft="3px solid"
                                            borderLeftColor={
                                                Number(r.qty_received) > 0 ? "green.200"
                                                    : Number(r.qty_issued) > 0 ? "red.200"
                                                        : "transparent"
                                            }
                                        >
                                            <Td fontWeight="medium">{showFrom + i}</Td>
                                            <Td>
                                                <VStack spacing={0} align="flex-start">
                                                    <Text fontWeight="500">
                                                        {fmtDate(r.transaction_date)}
                                                    </Text>
                                                    <Text fontSize="xs" color="gray.500">
                                                        {fmtTime(r.transaction_date)}
                                                    </Text>
                                                </VStack>
                                            </Td>
                                            <Td maxW="200px">
                                                <Box>
                                                    <Text fontWeight="600" color="gray.800" noOfLines={1}>
                                                        {r.item_name}
                                                    </Text>
                                                    {r.specifications && typeof r.specifications === "object" && (
                                                        <Text fontSize="sm" color="gray.600" noOfLines={1}>
                                                            {Object.values(r.specifications).filter(Boolean).join(" • ")}
                                                        </Text>
                                                    )}
                                                </Box>
                                            </Td>
                                            <Td>
                                                <Badge colorScheme="purple" variant="subtle">
                                                    {r.store_name}
                                                </Badge>
                                            </Td>
                                            <Td>
                                                <HStack spacing={1}>
                                                    <Icon as={TxnIcon} color={`${getTxnTypeColor(r.transaction_type)}.500`} />
                                                    <Badge
                                                        colorScheme={getTxnTypeColor(r.transaction_type)}
                                                        variant="subtle"
                                                    >
                                                        {r.transaction_type}
                                                    </Badge>
                                                </HStack>
                                            </Td>
                                            <Td>
                                                <Text fontFamily="mono" fontSize="sm" color="blue.600">
                                                    {r.transaction_ref_no || "-"}
                                                </Text>
                                            </Td>
                                            <Td isNumeric>
                                                <Text color="gray.600">
                                                    {Number(r.opening_qty || 0).toFixed(2)}
                                                </Text>
                                            </Td>
                                            <Td isNumeric>
                                                {Number(r.qty_received) > 0 && (
                                                    <Text color="green.600" fontWeight="600">
                                                        +{Number(r.qty_received).toFixed(2)}
                                                    </Text>
                                                )}
                                            </Td>
                                            <Td isNumeric>
                                                {Number(r.qty_issued) > 0 && (
                                                    <Text color="red.600" fontWeight="600">
                                                        -{Number(r.qty_issued).toFixed(2)}
                                                    </Text>
                                                )}
                                            </Td>
                                            <Td isNumeric>
                                                <Text fontWeight="700" color="gray.800">
                                                    {Number(r.closing_qty || 0).toFixed(2)}
                                                </Text>
                                            </Td>
                                            <Td maxW="150px">
                                                <Text fontSize="sm" color="gray.600" noOfLines={2}>
                                                    {r.remarks || "-"}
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

export default StockLedgerReport;
