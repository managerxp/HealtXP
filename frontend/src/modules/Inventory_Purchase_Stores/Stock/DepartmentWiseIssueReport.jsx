// DepartmentWiseIssueReport.jsx

import React, { useEffect, useRef, useState } from "react";
import RSSelect from "react-select";
import {
    Box, Card, Heading, Flex, Button, Text, Table, Thead, Tbody, Tr, Th, Td,
    Input, Grid, useToast, Spinner, Center, VStack, HStack, Badge,
    InputGroup, InputLeftElement, CardHeader, CardBody,
    TableContainer, Tooltip, IconButton,
    Stat, StatLabel, StatNumber, StatHelpText,
    SimpleGrid, Wrap, WrapItem, Divider, Modal,
    ModalOverlay, ModalContent, ModalHeader, ModalBody,
    ModalCloseButton, useDisclosure
} from "@chakra-ui/react";

import {
    FiSearch,
    FiFilter,
    FiRefreshCw,
    FiDownload,
    FiUsers,
    FiTrendingDown,
    FiCalendar,
    FiDatabase,
    FiChevronLeft,
    FiChevronRight,
    FiInfo,
    FiFileText,
    FiBarChart2,
    FiEye,
    FiPrinter,
    FiShare2,
    FiLayers,
    FiMapPin
} from "react-icons/fi";

import { format, parseISO } from "date-fns";
import { stockAPI, masterDataAPI, itemMasterAPI, storeMasterAPI } from "../../../utils/api";
import { useAuth }  from "../../../context/AuthContext";

const fmtDate = (val) => {
    if (!val) return "-";
    try {
        return format(typeof val === "string" ? parseISO(val) : val, "EEE, MMM dd yyyy");
    } catch {
        return "-";
    }
};

const DepartmentWiseIssueReport = () => {
    const toast = useToast();
    const { user } = useAuth();
    const { isOpen, onOpen, onClose } = useDisclosure();

    const [loading, setLoading] = useState(false);
    const [departmentsList, setDepartmentsList] = useState([]);
    const [itemsList, setItemsList] = useState([]);
    const [storesList, setStoresList] = useState([]);
    const [data, setData] = useState([]);
    const [selectedRecord, setSelectedRecord] = useState(null);

    const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, pages: 0 });

    const [filters, setFilters] = useState({
        department_id: null,
        item_id: null,
        store_id: null,
        date_from: "",
        date_to: "",
        q: ""
    });

    const [summary, setSummary] = useState({
        totalQtyIssued: 0,
        totalDepartments: 0,
        totalItems: 0,
        avgPerTransaction: 0,
        topDepartment: null
    });
 const hospital_id = user?.hospital_id;

    // Prevent double fetch on mount
    const isMounted = useRef(false);

    useEffect(() => {
        loadLookups();
        fetchReport({ page: 1, limit: 20 });
        isMounted.current = true;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadLookups = async () => {
        // No setLoading here — fetchReport manages the loading state
        try {
            const [deptRes, itemsRes, storesRes] = await Promise.all([
                masterDataAPI.getAllDepartments(hospital_id),
                itemMasterAPI.getAllItemsWithSpecifications(),
                storeMasterAPI.getAllStores()
            ]);
            setDepartmentsList(deptRes.data?.departments || deptRes.data?.data || deptRes.data || []);
            setItemsList(itemsRes.data?.data || itemsRes.data || []);
            setStoresList(storesRes?.data?.data || storesRes?.data || []);
        } catch (err) {
            console.error("Lookup load error:", err);
            toast({
                title: "Error loading lookup data",
                description: err.response?.data?.error || err.message,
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
            const res = await stockAPI.getDepartmentWiseIssueReport(buildParams(override));
            const resp = res?.data || res;
            const rows = resp.data || [];
            const m = resp.meta || { page: 1, limit: 20, total: 0, pages: 0 };

            setData(rows);
            setMeta(m);
            calculateSummary(rows);
        } catch (err) {
            toast({
                title: "Failed to load report",
                description: err.response?.data?.error || err.message,
                status: "error",
                position: "top",
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    const calculateSummary = (rows) => {
        let totalQtyIssued = 0;
        const departmentTotals = {};

        rows.forEach(r => {
            const qty = Number(r.issued_qty || 0);
            totalQtyIssued += qty;
            if (r.department_name) {
                departmentTotals[r.department_name] = (departmentTotals[r.department_name] || 0) + qty;
            }
        });

        const totalDepartments = new Set(rows.map(r => r.department_name)).size;
        const totalItems = new Set(rows.map(r => r.item_name)).size;
        const topDepartment = Object.entries(departmentTotals).sort(([, a], [, b]) => b - a)[0] || null;

        setSummary({
            totalQtyIssued,
            totalDepartments,
            totalItems,
            avgPerTransaction: rows.length > 0 ? totalQtyIssued / rows.length : 0,
            topDepartment: topDepartment ? { name: topDepartment[0], value: topDepartment[1] } : null
        });
    };

    const goToPage = (newPage) => {
        setMeta((m) => ({ ...m, page: newPage }));
        fetchReport({ page: newPage });
    };

    const changeLimit = (newLimit) => {
        setMeta((m) => ({ ...m, limit: newLimit, page: 1 }));
        fetchReport({ page: 1, limit: newLimit });
    };

    const onClearFilters = () => {
        const cleared = {
            department_id: null, item_id: null, store_id: null,
            date_from: "", date_to: "", q: ""
        };
        setFilters(cleared);
        setMeta((m) => ({ ...m, page: 1 }));
        // Pass cleared values directly — React state update is async
        fetchReport({ page: 1, ...cleared });
    };

    const exportReport = () => {
        toast({
            title: "Preparing export...",
            description: "Your report is being generated",
            status: "info",
            duration: 2000,
            isClosable: true
        });
    };

    const viewRecordDetails = (record) => {
        setSelectedRecord(record);
        onOpen();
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
                bg="linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)"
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
                            Department Issue Analysis
                        </Heading>
                        <Text fontSize="lg" opacity={0.9} maxW="600px">
                            Track and analyze item consumption across departments
                        </Text>
                        <Wrap spacing={3} pt={2}>
                            <WrapItem>
                                <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full">
                                    <HStack spacing={1}>
                                        <FiCalendar />
                                        <Text>
                                            {filters.date_from || filters.date_to
                                                ? `${filters.date_from ? fmtDate(filters.date_from) : "All Time"} - ${filters.date_to ? fmtDate(filters.date_to) : "Now"}`
                                                : "All Time Period"}
                                        </Text>
                                    </HStack>
                                </Badge>
                            </WrapItem>
                            <WrapItem>
                                <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full">
                                    Real-time Data
                                </Badge>
                            </WrapItem>
                        </Wrap>
                    </VStack>

                    <HStack spacing={3}>
                        <Tooltip label="Print Report">
                            <IconButton icon={<FiPrinter />} bg="white" color="#4F46E5"
                                _hover={{ bg: "gray.100" }} size="lg" aria-label="Print" borderRadius="lg" />
                        </Tooltip>
                        <Tooltip label="Share Report">
                            <IconButton icon={<FiShare2 />} bg="white" color="#4F46E5"
                                _hover={{ bg: "gray.100" }} size="lg" aria-label="Share" borderRadius="lg" />
                        </Tooltip>
                        <Button leftIcon={<FiDownload />} bg="white" color="#4F46E5"
                            _hover={{ bg: "gray.100" }} size="lg" onClick={exportReport}
                            borderRadius="lg" boxShadow="md">
                            Export
                        </Button>
                    </HStack>
                </Flex>
            </Box>

            {/* Stats Cards */}
            <SimpleGrid columns={[1, 2, 4]} spacing={6} mb={8}>
                <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid" borderColor="purple.500"
                    _hover={{ transform: "translateY(-4px)", shadow: "xl" }} transition="all 0.3s ease">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Total Qty Issued (page)
                                    </StatLabel>
                                    <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">
                                        {Number(summary.totalQtyIssued || 0).toLocaleString("en-IN", {
                                            minimumFractionDigits: 2, maximumFractionDigits: 2
                                        })}
                                    </StatNumber>
                                    <StatHelpText>Current page total</StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="purple.50" borderRadius="lg" color="purple.500">
                                <FiTrendingDown size={24} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid" borderColor="blue.500"
                    _hover={{ transform: "translateY(-4px)", shadow: "xl" }} transition="all 0.3s ease">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Active Departments
                                    </StatLabel>
                                    <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">
                                        {summary.totalDepartments}
                                    </StatNumber>
                                    <StatHelpText color="blue.500">Issued items this period</StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="blue.50" borderRadius="lg" color="blue.500">
                                <FiUsers size={24} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid" borderColor="green.500"
                    _hover={{ transform: "translateY(-4px)", shadow: "xl" }} transition="all 0.3s ease">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Total Items Issued
                                    </StatLabel>
                                    <StatNumber fontSize="2xl" color="gray.800" fontWeight="bold">
                                        {summary.totalItems}
                                    </StatNumber>
                                    <StatHelpText color="green.500">Unique items distributed</StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="green.50" borderRadius="lg" color="green.500">
                                <FiDatabase size={24} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="lg" borderRadius="xl" borderLeft="4px solid" borderColor="orange.500"
                    _hover={{ transform: "translateY(-4px)", shadow: "xl" }} transition="all 0.3s ease">
                    <CardBody>
                        <Flex align="center" justify="space-between">
                            <Box>
                                <Stat>
                                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                                        Top Department
                                    </StatLabel>
                                    <StatNumber fontSize="xl" color="gray.800" fontWeight="bold" noOfLines={1}>
                                        {summary.topDepartment?.name || "N/A"}
                                    </StatNumber>
                                    <StatHelpText>
                                        {summary.topDepartment
                                            ? `${Number(summary.topDepartment.value || 0).toFixed(2)} units issued`
                                            : "No data available"}
                                    </StatHelpText>
                                </Stat>
                            </Box>
                            <Box p={3} bg="orange.50" borderRadius="lg" color="orange.500">
                                <FiBarChart2 size={24} />
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>
            </SimpleGrid>

            {/* Filters Card */}
            <Card shadow="lg" mb={8} borderRadius="xl" border="1px solid" borderColor="gray.200" overflow="hidden">
                <CardHeader bg="gray.50" borderBottom="1px solid" borderColor="gray.200" py={4}>
                    <Flex align="center" justify="space-between">
                        <HStack spacing={3}>
                            <Box p={2} bg="blue.100" borderRadius="md">
                                <FiFilter color="#3B82F6" />
                            </Box>
                            <Heading size="md" color="gray.800">Filter & Search</Heading>
                        </HStack>
                        <HStack spacing={2}>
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
                        </HStack>
                    </Flex>
                </CardHeader>

                <CardBody pt={6}>
                    <Grid templateColumns={["1fr", "1fr 1fr", "repeat(3, 1fr)"]} gap={4} mb={6}>
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Department</Text>
                            <RSSelect
                                placeholder="Search department..."
                                isClearable
                                isSearchable
                                menuPortalTarget={document.body}
                                options={departmentsList.map(d => ({ value: d.dept_id, label: d.department }))}
                                styles={{
                                    control: (base) => ({
                                        ...base, borderColor: "#E2E8F0", borderRadius: "8px",
                                        minHeight: "40px", "&:hover": { borderColor: "#CBD5E0" }
                                    })
                                }}
                                value={
                                    filters.department_id
                                        ? {
                                            value: filters.department_id,
                                            label: departmentsList.find(x => x.dept_id === filters.department_id)?.department || ""
                                        }
                                        : null
                                }
                                onChange={sel => setFilters(f => ({ ...f, department_id: sel?.value || null }))}
                            />
                        </Box>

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
                                        ...base, borderColor: "#E2E8F0", borderRadius: "8px",
                                        minHeight: "40px", "&:hover": { borderColor: "#CBD5E0" }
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
                                        ...base, borderColor: "#E2E8F0", borderRadius: "8px",
                                        minHeight: "40px", "&:hover": { borderColor: "#CBD5E0" }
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
                    </Grid>

                    <Grid templateColumns={["1fr", "1fr 1fr", "repeat(3, 1fr)"]} gap={4} mb={6}>
                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">From Date</Text>
                            <InputGroup>
                                <InputLeftElement><FiCalendar color="#718096" /></InputLeftElement>
                                <Input type="date" bg="white" borderRadius="8px" borderColor="#E2E8F0"
                                    _hover={{ borderColor: "#CBD5E0" }}
                                    _focus={{ borderColor: "#3B82F6", boxShadow: "0 0 0 1px #3B82F6" }}
                                    value={filters.date_from}
                                    onChange={e => setFilters(f => ({ ...f, date_from: e.target.value }))} />
                            </InputGroup>
                        </Box>

                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">To Date</Text>
                            <InputGroup>
                                <InputLeftElement><FiCalendar color="#718096" /></InputLeftElement>
                                <Input type="date" bg="white" borderRadius="8px" borderColor="#E2E8F0"
                                    _hover={{ borderColor: "#CBD5E0" }}
                                    _focus={{ borderColor: "#3B82F6", boxShadow: "0 0 0 1px #3B82F6" }}
                                    value={filters.date_to}
                                    onChange={e => setFilters(f => ({ ...f, date_to: e.target.value }))} />
                            </InputGroup>
                        </Box>

                        <Box>
                            <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">Search Records</Text>
                            <InputGroup>
                                <InputLeftElement><FiSearch color="#718096" /></InputLeftElement>
                                <Input
                                    placeholder="Search reference, remarks..."
                                    bg="white"
                                    borderRadius="8px"
                                    borderColor="#E2E8F0"
                                    _hover={{ borderColor: "#CBD5E0" }}
                                    _focus={{ borderColor: "#3B82F6", boxShadow: "0 0 0 1px #3B82F6" }}
                                    value={filters.q}
                                    onChange={e => setFilters(f => ({ ...f, q: e.target.value }))}
                                    onKeyDown={(e) => e.key === "Enter" && fetchReport({ page: 1 })}
                                />
                            </InputGroup>
                        </Box>
                    </Grid>

                    <Divider my={4} />

                    <Flex justify="space-between" align="center">
                        <HStack spacing={3}>
                            <Button leftIcon={<FiSearch />} colorScheme="blue"
                                onClick={() => fetchReport({ page: 1 })}
                                isLoading={loading} size="md" px={6} borderRadius="lg">
                                Apply Filters
                            </Button>
                            <Button leftIcon={<FiRefreshCw />} variant="outline"
                                onClick={onClearFilters} size="md" borderRadius="lg">
                                Clear All
                            </Button>
                        </HStack>
                        <Badge colorScheme="blue" fontSize="sm" px={4} py={2} borderRadius="full" boxShadow="sm">
                            <HStack spacing={2}>
                                <FiFileText />
                                <Text>{meta.total} records found</Text>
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
                                <FiLayers color="#4A5568" />
                            </Box>
                            <Heading size="md" color="gray.800">Issue Transactions</Heading>
                            <Badge colorScheme="blue" borderRadius="full" px={3}>
                                Page {meta.page} of {Math.max(1, meta.pages)}
                            </Badge>
                        </HStack>
                        <Tooltip label="Items sorted by latest date first">
                            <IconButton icon={<FiInfo />} variant="ghost"
                                colorScheme="gray" size="sm" aria-label="Info" />
                        </Tooltip>
                    </Flex>
                </CardHeader>

                <CardBody p={0}>
                    {loading ? (
                        <Center py={20}>
                            <VStack spacing={4}>
                                <Spinner size="xl" color="blue.500" thickness="4px" />
                                <Text color="gray.600">Loading department issue data...</Text>
                            </VStack>
                        </Center>
                    ) : (
                        <>
                            <TableContainer maxH="600px" overflowY="auto">
                                <Table size="md" variant="simple">
                                    <Thead bg="gray.50" position="sticky" top={0} zIndex={1}>
                                        <Tr>
                                            <Th color="gray.600" fontWeight="semibold" pl={6}>#</Th>
                                            <Th color="gray.600" fontWeight="semibold">Department</Th>
                                            <Th color="gray.600" fontWeight="semibold">Item Details</Th>
                                            <Th color="gray.600" fontWeight="semibold">Store</Th>
                                            <Th color="gray.600" fontWeight="semibold">Date</Th>
                                            <Th color="gray.600" fontWeight="semibold">Reference</Th>
                                            <Th color="gray.600" fontWeight="semibold" isNumeric>Quantity</Th>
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
                                                                <FiFileText size={32} color="#718096" />
                                                            </Box>
                                                            <Text color="gray.600" fontSize="lg">
                                                                No issue records found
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
                                                const issuedQty = Number(r.issued_qty || 0);
                                                const isHighIssue = issuedQty > 100;

                                                return (
                                                    <Tr
                                                        key={r.indent_item_id || i}
                                                        _hover={{ bg: "gray.50" }}
                                                        transition="background 0.2s"
                                                        borderBottom="1px solid"
                                                        borderColor="gray.100"
                                                    >
                                                        <Td pl={6} color="gray.500" fontWeight="medium">
                                                            {showFrom + i}
                                                        </Td>

                                                        <Td>
                                                            <Badge colorScheme="purple" px={3} py={1}
                                                                borderRadius="full" fontWeight="medium">
                                                                {r.department_name}
                                                            </Badge>
                                                        </Td>

                                                        <Td>
                                                            <VStack align="flex-start" spacing={1}>
                                                                <Text fontWeight="600" color="gray.800">
                                                                    {r.item_name}
                                                                </Text>
                                                                {r.specifications && typeof r.specifications === "object" && (
                                                                    <Text fontSize="xs" color="gray.500" noOfLines={1}>
                                                                        {Object.values(r.specifications).filter(Boolean).join(" • ")}
                                                                    </Text>
                                                                )}
                                                            </VStack>
                                                        </Td>

                                                        <Td>
                                                            <HStack spacing={2}>
                                                                <FiMapPin color="#718096" size={14} />
                                                                <Badge colorScheme="blue" px={2} py={1}
                                                                    borderRadius="md" fontWeight="normal">
                                                                    {r.store_name || "—"}
                                                                </Badge>
                                                            </HStack>
                                                        </Td>

                                                        <Td>
                                                            <Text color="gray.700" fontSize="sm">
                                                                {fmtDate(r.issue_date)}
                                                            </Text>
                                                        </Td>

                                                        <Td>
                                                            <Text fontFamily="mono" fontSize="sm"
                                                                color="blue.600" fontWeight="500">
                                                                {r.issue_ref_no || "-"}
                                                            </Text>
                                                        </Td>

                                                        <Td isNumeric>
                                                            <Text fontWeight="bold" fontSize="md"
                                                                color={isHighIssue ? "red.600" : "gray.800"}>
                                                                {issuedQty.toFixed(2)}
                                                            </Text>
                                                        </Td>

                                                        <Td>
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
                                <Flex justify="space-between" align="center" p={6}
                                    borderTop="1px solid" borderColor="gray.200" bg="gray.50">
                                    <Text color="gray.600" fontSize="sm">
                                        Showing <strong>{showFrom}</strong> to{" "}
                                        <strong>{showTo}</strong> of{" "}
                                        <strong>{meta.total}</strong> records
                                    </Text>

                                    <HStack spacing={2}>
                                        <Button size="sm" variant="outline" leftIcon={<FiChevronLeft />}
                                            isDisabled={meta.page <= 1}
                                            onClick={() => goToPage(meta.page - 1)} borderRadius="md">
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

                                        <Button size="sm" variant="outline" rightIcon={<FiChevronRight />}
                                            isDisabled={meta.page >= meta.pages}
                                            onClick={() => goToPage(meta.page + 1)} borderRadius="md">
                                            Next
                                        </Button>
                                    </HStack>

                                    <HStack spacing={4}>
                                        <Text color="gray.600" fontSize="sm">Records per page:</Text>
                                        <select
                                            value={meta.limit}
                                            onChange={(e) => changeLimit(Number(e.target.value))}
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

            {/* Record Details Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg">
                <ModalOverlay />
                <ModalContent borderRadius="xl">
                    <ModalHeader borderBottom="1px solid" borderColor="gray.200">
                        Transaction Details
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody py={6}>
                        {selectedRecord && (
                            <VStack spacing={4} align="stretch">
                                <SimpleGrid columns={2} spacing={4}>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Department</Text>
                                        <Text fontWeight="medium">{selectedRecord.department_name}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Item</Text>
                                        <Text fontWeight="medium">{selectedRecord.item_name}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Store</Text>
                                        <Text fontWeight="medium">{selectedRecord.store_name || "—"}</Text>
                                    </Box>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Date</Text>
                                        <Text fontWeight="medium">{fmtDate(selectedRecord.issue_date)}</Text>
                                    </Box>
                                </SimpleGrid>

                                <Divider />

                                <Box>
                                    <Text fontSize="sm" color="gray.600" mb={1}>Quantity Issued</Text>
                                    <Text fontSize="2xl" fontWeight="bold" color="blue.600">
                                        {Number(selectedRecord.issued_qty || 0).toFixed(2)}
                                    </Text>
                                </Box>

                                <Box>
                                    <Text fontSize="sm" color="gray.600" mb={1}>Reference Number</Text>
                                    <Text fontFamily="mono" fontWeight="medium">
                                        {selectedRecord.issue_ref_no || "N/A"}
                                    </Text>
                                </Box>

                                <Box>
                                    <Text fontSize="sm" color="gray.600" mb={1}>Remarks</Text>
                                    <Text color="gray.700">{selectedRecord.remarks || "No remarks provided"}</Text>
                                </Box>

                                {selectedRecord.specifications && typeof selectedRecord.specifications === "object" && (
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Specifications</Text>
                                        <Wrap spacing={2}>
                                            {Object.entries(selectedRecord.specifications)
                                                .filter(([, v]) => v)
                                                .map(([key, value]) => (
                                                    <WrapItem key={key}>
                                                        <Badge colorScheme="gray" px={2} py={1}>
                                                            {key}: {value}
                                                        </Badge>
                                                    </WrapItem>
                                                ))}
                                        </Wrap>
                                    </Box>
                                )}
                            </VStack>
                        )}
                    </ModalBody>
                </ModalContent>
            </Modal>
        </Box>
    );
};

export default DepartmentWiseIssueReport;
