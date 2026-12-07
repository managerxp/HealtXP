import React, { useEffect, useState, useRef } from "react";
import {
    Box,
    Button,
    Flex,
    Heading,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Select,
    Input,
    Spinner,
    useToast,
    Card,
    CardBody,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalCloseButton,
    Grid,
    GridItem,
    Badge,
    Tag,
    TagLabel,
    TagLeftIcon,
    HStack,
    VStack,
    Text,
    IconButton,
    InputGroup,
    InputLeftElement,
    InputRightElement,
    Divider,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
    useColorModeValue,
    Container,
    Menu,
    MenuButton,
    MenuList,
    MenuItem,
    Tooltip,
} from "@chakra-ui/react";
import {
    SearchIcon,
    CalendarIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ChevronUpIcon,
    ChevronDownIcon,
    ViewIcon,
    DownloadIcon,
    SettingsIcon,
    TimeIcon,
    CheckCircleIcon,
    WarningIcon,
    AttachmentIcon,
    InfoIcon,
    EditIcon,
    ExternalLinkIcon,
    StarIcon,
} from "@chakra-ui/icons";
import { stockVerificationAPI, storeMasterAPI } from "../../../utils/api.js";
import { format, subDays } from "date-fns";

const StockVerificationList = () => {
    const toast = useToast();
    const [loading, setLoading] = useState(false);
    const [stores, setStores] = useState([]);
    const [selectedStore, setSelectedStore] = useState("");
    const [dateRange, setDateRange] = useState("7days");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [list, setList] = useState([]);
    const [filteredList, setFilteredList] = useState([]);
    const [meta, setMeta] = useState({});
    const [page, setPage] = useState(1);
    const [showModal, setShowModal] = useState(false);
    const [details, setDetails] = useState([]);
    const [header, setHeader] = useState(null);

    const isMounted = useRef(true);

    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const hoverBg = useColorModeValue("gray.50", "gray.700");
    // Resolved once here — cannot call hooks inside map callbacks
    const significantVarianceBg = useColorModeValue("red.50", "red.900");

    useEffect(() => {
        isMounted.current = true;
        const today = format(new Date(), "yyyy-MM-dd");
        const sevenDaysAgo = format(subDays(new Date(), 7), "yyyy-MM-dd");
        setDateFrom(sevenDaysAgo);
        setDateTo(today);
        loadStores();
        // Pass computed dates directly — state updates above won't be visible yet
        loadData(1, { date_from: sevenDaysAgo, date_to: today });
        return () => { isMounted.current = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Filter list based on search term
    useEffect(() => {
        if (!searchTerm.trim()) {
            setFilteredList(list);
            return;
        }

        const term = searchTerm.toLowerCase();
        const filtered = list.filter(item =>
            item.store_name?.toLowerCase().includes(term) ||
            item.verified_by_name?.toLowerCase().includes(term) ||
            item.remarks?.toLowerCase().includes(term)
        );
        setFilteredList(filtered);
    }, [searchTerm, list]);

    const loadStores = async () => {
        try {
            const res = await storeMasterAPI.getAllStores();
            if (!isMounted.current) return;
            setStores(res.data?.data || res.data?.stores || (Array.isArray(res.data) ? res.data : []) || []);
        } catch (err) {
            console.error(err);
            if (!isMounted.current) return;
            toast({
                title: "Failed to load stores",
                status: "error",
                duration: 3000,
                position: "top-right",
            });
        }
    };

    const loadData = async (pageNo = 1, overrides = {}) => {
        try {
            setLoading(true);
            const res = await stockVerificationAPI.getAll({
                page: pageNo,
                limit: 15,
                store_id: "store_id" in overrides ? overrides.store_id : selectedStore,
                date_from: "date_from" in overrides ? overrides.date_from : dateFrom,
                date_to: "date_to" in overrides ? overrides.date_to : dateTo,
            });

            if (!isMounted.current) return;
            const data = res.data?.data || [];
            setList(data);
            setFilteredList(data);
            setMeta(res.data?.meta || {});
            setPage(pageNo);
        } catch (err) {
            console.error(err);
            if (!isMounted.current) return;
            toast({
                title: "Failed to load verification records",
                status: "error",
                duration: 4000,
                position: "top-right",
            });
        } finally {
            if (isMounted.current) setLoading(false);
        }
    };

    const handleDateRangeChange = (range) => {
        setDateRange(range);
        const today = new Date();

        switch (range) {
            case "today":
                const todayStr = format(today, "yyyy-MM-dd");
                setDateFrom(todayStr);
                setDateTo(todayStr);
                break;
            case "7days":
                const sevenDaysAgo = format(subDays(today, 7), "yyyy-MM-dd");
                setDateFrom(sevenDaysAgo);
                setDateTo(format(today, "yyyy-MM-dd"));
                break;
            case "30days":
                const thirtyDaysAgo = format(subDays(today, 30), "yyyy-MM-dd");
                setDateFrom(thirtyDaysAgo);
                setDateTo(format(today, "yyyy-MM-dd"));
                break;
            case "custom":
                // Keep current custom dates
                break;
        }
    };

    const searchData = () => {
        if (dateFrom && dateTo && new Date(dateFrom) > new Date(dateTo)) {
            toast({
                title: "Invalid date range",
                description: "Date From cannot be after Date To",
                status: "warning",
                duration: 3000,
                position: "top-right",
            });
            return;
        }
        loadData(1);
    };

    const openDetails = async (sv_id) => {
        try {
            const res = await stockVerificationAPI.getById(sv_id);
            if (!isMounted.current) return;
            setHeader(res.data?.header || null);
            setDetails(res.data?.items || []);
            setShowModal(true);
        } catch (err) {
            console.error(err);
            if (!isMounted.current) return;
            toast({
                title: "Failed to load details",
                status: "error",
                duration: 3000,
                position: "top-right",
            });
        }
    };

    const calculateStats = () => {
        const totalVerifications = meta.total ?? list.length;
        const totalItems = list.reduce((sum, item) => sum + (item.total_items || 0), 0);
        const todayStr = new Date().toISOString().slice(0, 10);
        const todayCount = list.filter(item =>
            item.verification_date?.slice(0, 10) === todayStr
        ).length;

        return { totalVerifications, totalItems, todayCount };
    };

    const stats = calculateStats();

    const exportToCSV = () => {
        toast({
            title: "Exporting data...",
            status: "info",
            duration: 2000,
            position: "top-right",
        });
        // Add CSV export logic here
    };

    const formatVariance = (variance) => {
        if (variance === null || variance === undefined || isNaN(variance)) return "—";
        if (variance === 0) return "0";
        return variance > 0 ? `+${variance}` : String(variance);
    };

    return (
        <Container maxW="container.xl" py={8}>
            {/* Header */}
            <Flex justify="space-between" align="center" mb={8}>
                <Box>
                    <Heading size="lg" mb={2}>
                        Stock Verification History
                    </Heading>
                    <HStack spacing={2} color="gray.600">
                        <AttachmentIcon />
                        <Text fontSize="sm">Track and review past stock verifications</Text>
                    </HStack>
                </Box>
                <Button
                    leftIcon={<DownloadIcon />}
                    onClick={exportToCSV}
                    variant="outline"
                    colorScheme="blue"
                    size="sm"
                >
                    Export
                </Button>
            </Flex>

            {/* Stats Cards */}
            <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={6} mb={8}>
                <Card bg="blue.50" borderColor="blue.200">
                    <CardBody>
                        <Stat>
                            <StatLabel color="blue.600">Total Verifications</StatLabel>
                            <StatNumber>{stats.totalVerifications}</StatNumber>
                            <StatHelpText>Across all stores</StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>

                <Card bg="green.50" borderColor="green.200">
                    <CardBody>
                        <Stat>
                            <StatLabel color="green.600">Total Items Verified</StatLabel>
                            <StatNumber>{stats.totalItems.toLocaleString()}</StatNumber>
                            <StatHelpText>All time count</StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>

                <Card bg="purple.50" borderColor="purple.200">
                    <CardBody>
                        <Stat>
                            <StatLabel color="purple.600">Today's Verifications</StatLabel>
                            <StatNumber>{stats.todayCount}</StatNumber>
                            <StatHelpText>Completed today</StatHelpText>
                        </Stat>
                    </CardBody>
                </Card>
            </Grid>

            {/* Filters Card */}
            <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" mb={6}>
                <CardBody>
                    <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap={4} mb={4}>
                        <GridItem>
                            <Text fontWeight="medium" mb={2} fontSize="sm">
                                <HStack>
                                    <StarIcon boxSize={3} />
                                    <span>Store</span>
                                </HStack>
                            </Text>
                            <Select
                                value={selectedStore}
                                onChange={(e) => setSelectedStore(e.target.value)}
                                placeholder="All Stores"
                                size="sm"
                                focusBorderColor="blue.500"
                            >
                                {stores.map((s) => (
                                    <option key={s.store_id} value={s.store_id}>
                                        {s.store_name}
                                    </option>
                                ))}
                            </Select>
                        </GridItem>

                        <GridItem>
                            <Text fontWeight="medium" mb={2} fontSize="sm">
                                <HStack>
                                    <CalendarIcon boxSize={3} />
                                    <span>Date Range</span>
                                </HStack>
                            </Text>
                            <Select
                                value={dateRange}
                                onChange={(e) => handleDateRangeChange(e.target.value)}
                                size="sm"
                                focusBorderColor="blue.500"
                            >
                                <option value="today">Today</option>
                                <option value="7days">Last 7 Days</option>
                                <option value="30days">Last 30 Days</option>
                                <option value="custom">Custom Range</option>
                            </Select>
                        </GridItem>

                        {dateRange === "custom" && (
                            <>
                                <GridItem>
                                    <Text fontWeight="medium" mb={2} fontSize="sm">Date From</Text>
                                    <Input
                                        type="date"
                                        value={dateFrom}
                                        onChange={(e) => setDateFrom(e.target.value)}
                                        size="sm"
                                        focusBorderColor="blue.500"
                                    />
                                </GridItem>
                                <GridItem>
                                    <Text fontWeight="medium" mb={2} fontSize="sm">Date To</Text>
                                    <Input
                                        type="date"
                                        value={dateTo}
                                        onChange={(e) => setDateTo(e.target.value)}
                                        size="sm"
                                        focusBorderColor="blue.500"
                                    />
                                </GridItem>
                            </>
                        )}
                    </Grid>

                    <Flex justify="space-between" align="center">
                        <InputGroup maxW="300px">
                            <InputLeftElement pointerEvents="none">
                                <SearchIcon color="gray.400" />
                            </InputLeftElement>
                            <Input
                                placeholder="Search by store, verifier, or remarks..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                size="sm"
                                focusBorderColor="blue.500"
                            />
                            {searchTerm && (
                                <InputRightElement>
                                    <IconButton
                                        size="xs"
                                        variant="ghost"
                                        aria-label="Clear search"
                                        onClick={() => setSearchTerm("")}
                                    >
                                        ✕
                                    </IconButton>
                                </InputRightElement>
                            )}
                        </InputGroup>

                        <HStack spacing={3}>
                            <Button
                                leftIcon={<SettingsIcon />}
                                variant="outline"
                                size="sm"
                                onClick={() => setDateRange("custom")}
                            >
                                Custom Dates
                            </Button>
                            <Button
                                leftIcon={<SearchIcon />}
                                colorScheme="blue"
                                onClick={searchData}
                                size="sm"
                            >
                                Search
                            </Button>
                        </HStack>
                    </Flex>
                </CardBody>
            </Card>

            {/* Main Table */}
            <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                <CardBody>
                    {loading ? (
                        <VStack spacing={4} py={10}>
                            <Spinner size="xl" color="blue.500" thickness="4px" />
                            <Text color="gray.500">Loading verification records...</Text>
                        </VStack>
                    ) : filteredList.length === 0 ? (
                        <VStack spacing={4} py={10}>
                            <Box fontSize="4xl" color="gray.300">
                                📋
                            </Box>
                            <Text fontSize="lg" color="gray.500">
                                No verification records found
                            </Text>
                            <Text color="gray.400" fontSize="sm">
                                Try adjusting your filters or search term
                            </Text>
                            <Button
                                colorScheme="blue"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    const today = format(new Date(), "yyyy-MM-dd");
                                    const sevenDaysAgo = format(subDays(new Date(), 7), "yyyy-MM-dd");
                                    setSelectedStore("");
                                    setDateRange("7days");
                                    setDateFrom(sevenDaysAgo);
                                    setDateTo(today);
                                    setSearchTerm("");
                                    loadData(1, { store_id: "", date_from: sevenDaysAgo, date_to: today });
                                }}
                            >
                                Clear Filters
                            </Button>
                        </VStack>
                    ) : (
                        <>
                            <Flex justify="space-between" align="center" mb={4}>
                                <Text fontWeight="medium" color="gray.600">
                                    Showing {filteredList.length} verification records
                                </Text>
                                <Text fontSize="sm" color="gray.500">
                                    Page {page} of {meta.pages || 1}
                                </Text>
                            </Flex>

                            <Box overflowX="auto">
                                <Table size="md" variant="simple">
                                    <Thead>
                                        <Tr bg={useColorModeValue("gray.50", "gray.700")}>
                                            <Th w="5%">ID</Th>
                                            <Th w="20%">Store</Th>
                                            <Th w="15%">Verified By</Th>
                                            <Th w="15%">Date</Th>
                                            <Th w="10%">Items</Th>
                                            <Th w="15%">Status</Th>
                                            <Th w="10%">Variance</Th>
                                            <Th w="10%">Actions</Th>
                                        </Tr>
                                    </Thead>
                                    <Tbody>
                                        {filteredList.map((row, index) => {
                                            const hasVariance = row.items_with_variance > 0;
                                            const verifiedDate = row.verification_date?.slice(0, 10);
                                            const isRecent = verifiedDate === new Date().toISOString().slice(0, 10);

                                            return (
                                                <Tr
                                                    key={row.sv_id}
                                                    _hover={{ bg: hoverBg }}
                                                    transition="background 0.2s"
                                                    borderLeft={isRecent ? "4px solid" : "none"}
                                                    borderLeftColor={isRecent ? "green.400" : "transparent"}
                                                >
                                                    <Td fontWeight="medium" color="gray.600">
                                                        #{row.sv_id?.toString().padStart(4, '0')}
                                                    </Td>
                                                    <Td>
                                                        <HStack>
                                                            <StarIcon boxSize={3} color="gray.500" />
                                                            <Text fontWeight="medium">{row.store_name}</Text>
                                                        </HStack>
                                                    </Td>
                                                    <Td>
                                                        <HStack>
                                                            <InfoIcon boxSize={3} color="gray.500" />
                                                            <Text>{row.verified_by_name || "N/A"}</Text>
                                                        </HStack>
                                                    </Td>
                                                    <Td>
                                                        <VStack align="start" spacing={0}>
                                                            <Text fontWeight="medium">
                                                                {verifiedDate}
                                                            </Text>
                                                            {row.verification_date && (
                                                                <Text fontSize="xs" color="gray.500">
                                                                    {row.verification_date.slice(11, 16)}
                                                                </Text>
                                                            )}
                                                        </VStack>
                                                    </Td>
                                                    <Td>
                                                        <Badge colorScheme="blue" fontSize="sm" px={2} py={1}>
                                                            {row.total_items || 0} items
                                                        </Badge>
                                                    </Td>
                                                    <Td>
                                                        <Tag
                                                            colorScheme={hasVariance ? "orange" : "green"}
                                                            size="sm"
                                                            borderRadius="full"
                                                        >
                                                            <TagLeftIcon as={hasVariance ? WarningIcon : CheckCircleIcon} />
                                                            <TagLabel>
                                                                {hasVariance ? "With Variance" : "Matched"}
                                                            </TagLabel>
                                                        </Tag>
                                                    </Td>
                                                    <Td>
                                                        {hasVariance ? (
                                                            <Badge colorScheme="red" fontSize="sm">
                                                                {row.items_with_variance} items
                                                            </Badge>
                                                        ) : (
                                                            <Text color="gray.400">—</Text>
                                                        )}
                                                    </Td>
                                                    <Td>
                                                        <HStack spacing={2}>
                                                            <Tooltip label="View details" hasArrow>
                                                                <IconButton
                                                                    icon={<ViewIcon />}
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    colorScheme="blue"
                                                                    onClick={() => openDetails(row.sv_id)}
                                                                    aria-label="View details"
                                                                />
                                                            </Tooltip>
                                                            {/* <Menu>
                                                                <MenuButton
                                                                    as={IconButton}
                                                                    icon={<SettingsIcon />}
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    aria-label="More options"
                                                                />
                                                                <MenuList>
                                                                    <MenuItem icon={<DownloadIcon />}>
                                                                        Download Report
                                                                    </MenuItem>
                                                                    <MenuItem icon={<ExternalLinkIcon />}>
                                                                        View Full Details
                                                                    </MenuItem>
                                                                </MenuList>
                                                            </Menu> */}
                                                        </HStack>
                                                    </Td>
                                                </Tr>
                                            );
                                        })}
                                    </Tbody>
                                </Table>
                            </Box>

                            {/* Pagination */}
                            {meta.pages > 1 && (
                                <>
                                    <Divider my={4} />
                                    <Flex justify="space-between" align="center">
                                        <Text color="gray.500" fontSize="sm">
                                            Page {page} of {meta.pages} • {meta.total || 0} total records
                                        </Text>
                                        <HStack spacing={2}>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                leftIcon={<ChevronLeftIcon />}
                                                onClick={() => loadData(page - 1)}
                                                isDisabled={page <= 1}
                                            >
                                                Previous
                                            </Button>
                                            <HStack spacing={1}>
                                                {(() => {
                                                    const windowSize = Math.min(5, meta.pages);
                                                    const startPage = Math.max(1, Math.min(page - Math.floor(windowSize / 2), meta.pages - windowSize + 1));
                                                    return Array.from({ length: windowSize }, (_, i) => {
                                                        const pageNum = startPage + i;
                                                        const isCurrent = pageNum === page;
                                                        return (
                                                            <Button
                                                                key={pageNum}
                                                                size="sm"
                                                                variant={isCurrent ? "solid" : "outline"}
                                                                colorScheme={isCurrent ? "blue" : "gray"}
                                                                onClick={() => loadData(pageNum)}
                                                            >
                                                                {pageNum}
                                                            </Button>
                                                        );
                                                    });
                                                })()}
                                                {meta.pages > 5 && page < meta.pages - 2 && (
                                                    <Text color="gray.500" px={2}>...</Text>
                                                )}
                                            </HStack>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                rightIcon={<ChevronRightIcon />}
                                                onClick={() => loadData(page + 1)}
                                                isDisabled={page >= meta.pages}
                                            >
                                                Next
                                            </Button>
                                        </HStack>
                                    </Flex>
                                </>
                            )}
                        </>
                    )}
                </CardBody>
            </Card>

            {/* Details Modal */}
            <Modal isOpen={showModal} onClose={() => setShowModal(false)} size="6xl">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader borderBottom="1px" borderColor={borderColor}>
                        <VStack align="start" spacing={1}>
                            <Heading size="md">Verification Details</Heading>
                            {header && (
                                <Text fontSize="sm" color="gray.500">
                                    Verification #{header.sv_id} • {header.store_name}
                                </Text>
                            )}
                        </VStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody py={6}>
                        {header && (
                            <Card mb={6} bg="blue.50" borderColor="blue.200">
                                <CardBody>
                                    <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap={6}>
                                        <Box>
                                            <Text fontWeight="medium" color="gray.600" fontSize="sm">Store</Text>
                                            <Text fontWeight="semibold">{header.store_name}</Text>
                                        </Box>
                                        <Box>
                                            <Text fontWeight="medium" color="gray.600" fontSize="sm">Verified By</Text>
                                            <Text fontWeight="semibold">{header.verified_by_name || "N/A"}</Text>
                                        </Box>
                                        <Box>
                                            <Text fontWeight="medium" color="gray.600" fontSize="sm">Date</Text>
                                            <VStack align="start" spacing={0}>
                                                <Text fontWeight="semibold">{header.verification_date?.slice(0, 10)}</Text>
                                                {header.verification_date && (
                                                    <Text fontSize="sm" color="gray.500">
                                                        {header.verification_date.slice(11, 16)}
                                                    </Text>
                                                )}
                                            </VStack>
                                        </Box>
                                        <Box>
                                            <Text fontWeight="medium" color="gray.600" fontSize="sm">Total Items</Text>
                                            <Text fontWeight="semibold">{details.length}</Text>
                                        </Box>
                                    </Grid>
                                    {header.remarks && (
                                        <Box mt={4} p={3} bg="white" borderRadius="md" border="1px" borderColor="gray.200">
                                            <Text fontWeight="medium" color="gray.600" fontSize="sm">Remarks</Text>
                                            <Text>{header.remarks}</Text>
                                        </Box>
                                    )}
                                </CardBody>
                            </Card>
                        )}

                        <Tabs colorScheme="blue">
                            <TabList>
                                <Tab>All Items ({details.length})</Tab>
                                <Tab>
                                    Items with Variance (
                                    {details.filter(d => d.variance !== 0).length}
                                    )
                                </Tab>
                            </TabList>
                            <TabPanels>
                                <TabPanel px={0}>
                                    <Box overflowX="auto">
                                        <Table size="md">
                                            <Thead>
                                                <Tr>
                                                    <Th>Item Name</Th>
                                                    <Th isNumeric>System Quantity</Th>
                                                    <Th isNumeric>Physical Quantity</Th>
                                                    <Th isNumeric>Variance</Th>
                                                    <Th>Variance %</Th>
                                                    <Th>Remarks</Th>
                                                </Tr>
                                            </Thead>
                                            <Tbody>
                                                {details.map((it, index) => {
                                                    const variancePercent = it.system_qty
                                                        ? ((it.variance / it.system_qty) * 100).toFixed(1)
                                                        : "0.0";
                                                    const isSignificantVariance = Math.abs(it.variance) > 10;

                                                    return (
                                                        <Tr
                                                            key={it.svi_id}
                                                            _hover={{ bg: hoverBg }}
                                                            bg={isSignificantVariance ? significantVarianceBg : "transparent"}
                                                        >
                                                            <Td fontWeight="medium">
                                                                {(() => {
                                                                    const specs = it.specifications && typeof it.specifications === "object"
                                                                        ? Object.values(it.specifications).filter(Boolean).join(" - ")
                                                                        : "";
                                                                    return `${it.item_name}${specs ? ` (${specs})` : ""}`;
                                                                })()}
                                                            </Td>


                                                            <Td isNumeric>
                                                                <Text fontWeight="semibold">
                                                                    {it.system_qty?.toLocaleString() || "0"}
                                                                </Text>
                                                            </Td>
                                                            <Td isNumeric>
                                                                <Text fontWeight="semibold">
                                                                    {it.physical_qty?.toLocaleString() || "0"}
                                                                </Text>
                                                            </Td>
                                                            <Td isNumeric>
                                                                <Text
                                                                    fontWeight="bold"
                                                                    color={it.variance === 0 ? "green.600" :
                                                                        it.variance < 0 ? "red.500" : "blue.500"}
                                                                >
                                                                    {formatVariance(it.variance)}
                                                                </Text>
                                                            </Td>
                                                            <Td>
                                                                <Badge
                                                                    colorScheme={
                                                                        Math.abs(it.variance) <= 5 ? "green" :
                                                                            Math.abs(it.variance) <= 20 ? "orange" : "red"
                                                                    }
                                                                    fontSize="sm"
                                                                    px={2}
                                                                    py={1}
                                                                >
                                                                    {variancePercent}%
                                                                </Badge>
                                                            </Td>
                                                            <Td>
                                                                <Text color={it.remarks ? "gray.700" : "gray.400"} fontSize="sm">
                                                                    {it.remarks || "No remarks"}
                                                                </Text>
                                                            </Td>
                                                        </Tr>
                                                    );
                                                })}
                                            </Tbody>
                                        </Table>
                                    </Box>
                                </TabPanel>
                                <TabPanel px={0}>
                                    <Box overflowX="auto">
                                        <Table size="md">
                                            <Thead>
                                                <Tr>
                                                    <Th>Item Name</Th>
                                                    <Th isNumeric>System Qty</Th>
                                                    <Th isNumeric>Physical Qty</Th>
                                                    <Th isNumeric>Variance</Th>
                                                    <Th>Impact Level</Th>
                                                    <Th>Remarks</Th>
                                                </Tr>
                                            </Thead>
                                            <Tbody>
                                                {details
                                                    .filter(d => d.variance !== 0)
                                                    .map((it) => {
                                                        const variancePercent = it.system_qty
                                                            ? ((it.variance / it.system_qty) * 100).toFixed(1)
                                                            : "0.0";
                                                        const impactLevel = Math.abs(it.variance) > 100 ? "High" :
                                                            Math.abs(it.variance) > 50 ? "Medium" : "Low";

                                                        return (
                                                            <Tr key={it.svi_id}>
                                                                <Td fontWeight="medium">
                                                                    {(() => {
                                                                        const specs = it.specifications
                                                                            ? Object.values(it.specifications).filter(Boolean).join(" - ")
                                                                            : "";
                                                                        return `${it.item_name}${specs ? ` (${specs})` : ""}`;
                                                                    })()}
                                                                </Td>

                                                                <Td isNumeric>{it.system_qty?.toLocaleString() || "0"}</Td>
                                                                <Td isNumeric>{it.physical_qty?.toLocaleString() || "0"}</Td>
                                                                <Td isNumeric>
                                                                    <Text
                                                                        fontWeight="bold"
                                                                        color={it.variance < 0 ? "red.500" : "blue.500"}
                                                                    >
                                                                        {formatVariance(it.variance)}
                                                                    </Text>
                                                                </Td>
                                                                <Td>
                                                                    <Badge
                                                                        colorScheme={
                                                                            impactLevel === "High" ? "red" :
                                                                                impactLevel === "Medium" ? "orange" : "yellow"
                                                                        }
                                                                        fontSize="sm"
                                                                        px={3}
                                                                        py={1}
                                                                    >
                                                                        {impactLevel}
                                                                    </Badge>
                                                                </Td>
                                                                <Td>
                                                                    <Text color="gray.700">{it.remarks || "—"}</Text>
                                                                </Td>
                                                            </Tr>
                                                        );
                                                    })}
                                            </Tbody>
                                        </Table>
                                    </Box>
                                </TabPanel>
                            </TabPanels>
                        </Tabs>
                    </ModalBody>
                </ModalContent>
            </Modal>
        </Container>
    );
};

export default StockVerificationList;