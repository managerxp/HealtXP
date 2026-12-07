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
    Spinner,
    Card,
    CardBody,
    Text,
    Badge,
    HStack,
    VStack,
    InputGroup,
    InputLeftElement,
    Input,
    IconButton,
    useToast,
    Grid,
    GridItem,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Divider,
    Tooltip,
} from "@chakra-ui/react";
import {
    SearchIcon,
    DownloadIcon,
    ChevronRightIcon,
    TimeIcon,
    CalendarIcon,
    ChevronDownIcon,
} from "@chakra-ui/icons";
import { stockVerificationAPI, storeMasterAPI } from "../../../utils/api.js";

const StockVerificationVarianceReport = () => {
    const [loading, setLoading] = useState(false);
    const [stores, setStores] = useState([]);
    const [selectedStore, setSelectedStore] = useState("");
    const [varianceType, setVarianceType] = useState("");
    const [finalList, setFinalList] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [hasGenerated, setHasGenerated] = useState(false);
    const [stats, setStats] = useState({
        total: 0,
        excess: 0,
        shortage: 0,
        totalVarianceQty: 0,
    });
    const toast = useToast();
    const isMounted = useRef(true);

    useEffect(() => {
        isMounted.current = true;
        loadStores();
        return () => { isMounted.current = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const total = finalList.length;
        const excess = finalList.filter(item => item.variance > 0).length;
        const shortage = finalList.filter(item => item.variance < 0).length;
        const totalVarianceQty = finalList.reduce((sum, item) => sum + Math.abs(Number(item.variance) || 0), 0);
        setStats({ total, excess, shortage, totalVarianceQty });
    }, [finalList]);

    const loadStores = async () => {
        try {
            const res = await storeMasterAPI.getAllStores();
            if (!isMounted.current) return;
            setStores(res.data?.data || res.data?.stores || (Array.isArray(res.data) ? res.data : []) || []);
        } catch (err) {
            console.error(err);
            if (!isMounted.current) return;
            toast({
                title: "Error loading stores",
                description: "Failed to fetch store data",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        }
    };

    const loadVarianceData = async () => {
        if (!selectedStore) {
            toast({
                title: "Please select a store",
                status: "warning",
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        try {
            setLoading(true);
            const res = await stockVerificationAPI.getVarianceReport({
                store_id: selectedStore,
                variance_type: varianceType,
            });
            if (!isMounted.current) return;
            setFinalList(res.data?.data || []);
            setHasGenerated(true);
            toast({
                title: "Report generated",
                status: "success",
                duration: 2000,
                isClosable: true,
            });
        } catch (err) {
            console.error(err);
            if (!isMounted.current) return;
            toast({
                title: "Error loading data",
                description: err.response?.data?.error || "Failed to fetch variance data",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        } finally {
            if (isMounted.current) setLoading(false);
        }
    };

    const exportToCSV = () => {
        const headers = ["Store", "Item", "Item Code", "System Qty", "Physical Qty", "Variance", "Date", "Remarks"];
        const csvContent = [
            headers.join(","),
            ...finalList.map(item => [
                `"${item.store_name || ""}"`,
                `"${item.item_name || ""}"`,
                `"${item.item_code || ""}"`,
                item.system_qty,
                item.physical_qty,
                item.variance,
                `"${item.verification_date?.slice(0, 10) || ""}"`,
                `"${(item.remarks || "").replace(/"/g, '""')}"`,
            ].join(","))
        ].join("\n");

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `variance-report-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => window.URL.revokeObjectURL(url), 100);
    };

    const filteredList = finalList.filter(item =>
        item.item_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.store_name?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <Box p={6} bg="gray.50" minH="100vh">
            <Flex justify="space-between" align="center" mb={6}>
                <VStack align="flex-start" spacing={1}>
                    <Heading size="xl" color="gray.800" fontWeight="semibold">
                        Stock Variance Report
                    </Heading>
                    <Text color="gray.600" fontSize="sm">
                        Track and analyze inventory discrepancies across stores
                    </Text>
                </VStack>
                <HStack spacing={3}>
                    <Tooltip label="Export to CSV">
                        <IconButton
                            icon={<DownloadIcon />}
                            onClick={exportToCSV}
                            isDisabled={finalList.length === 0}
                            variant="outline"
                            colorScheme="blue"
                            aria-label="Export report"
                        />
                    </Tooltip>
                </HStack>
            </Flex>

            <Card
                shadow="sm"
                border="1px"
                borderColor="gray.200"
                mb={6}
                borderRadius="xl"
            >
                <CardBody p={6}>
                    <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={6} mb={6}>
                        <GridItem>
                            <VStack align="flex-start" spacing={2}>
                                <Text fontSize="sm" fontWeight="medium" color="gray.600">
                                    Select Store
                                </Text>
                                <Select
                                    value={selectedStore}
                                    onChange={(e) => setSelectedStore(e.target.value)}
                                    placeholder="Choose a store..."
                                    size="lg"
                                    icon={<ChevronDownIcon />}
                                    borderRadius="lg"
                                    borderColor="gray.300"
                                    _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182ce" }}
                                >
                                    {stores.map((s) => (
                                        <option key={s.store_id} value={s.store_id}>
                                            {s.store_name}
                                        </option>
                                    ))}
                                </Select>
                            </VStack>
                        </GridItem>

                        <GridItem>
                            <VStack align="flex-start" spacing={2}>
                                <Text fontSize="sm" fontWeight="medium" color="gray.600">
                                    Variance Type
                                </Text>
                                <Select
                                    value={varianceType}
                                    onChange={(e) => setVarianceType(e.target.value)}
                                    placeholder="All variances"
                                    size="lg"
                                    borderRadius="lg"
                                    borderColor="gray.300"
                                    _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182ce" }}
                                >
                                    <option value="+">Excess Stock (+)</option>
                                    <option value="-">Stock Shortage (-)</option>
                                </Select>
                            </VStack>
                        </GridItem>

                        <GridItem alignSelf="flex-end">
                            <Button
                                colorScheme="blue"
                                onClick={loadVarianceData}
                                size="lg"
                                width="full"
                                isLoading={loading}
                                loadingText="Loading..."
                                leftIcon={<SearchIcon />}
                                borderRadius="lg"
                                fontWeight="semibold"
                                px={8}
                                py={6}
                                _hover={{
                                    transform: "translateY(-1px)",
                                    boxShadow: "lg",
                                }}
                                transition="all 0.2s"
                            >
                                Generate Report
                            </Button>
                        </GridItem>
                    </Grid>

                    {finalList.length > 0 && (
                        <VStack align="stretch" spacing={4}>
                            <InputGroup>
                                <InputLeftElement pointerEvents="none">
                                    <SearchIcon color="gray.400" />
                                </InputLeftElement>
                                <Input
                                    placeholder="Search items or stores..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    size="lg"
                                    borderRadius="lg"
                                    borderColor="gray.300"
                                    _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182ce" }}
                                />
                            </InputGroup>

                            <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap={4}>
                                <Card bg="blue.50" border="1px" borderColor="blue.100">
                                    <CardBody p={4}>
                                        <Stat>
                                            <StatLabel color="blue.700" fontSize="sm">Total Variances</StatLabel>
                                            <StatNumber color="blue.900" fontSize="2xl">
                                                {stats.total}
                                            </StatNumber>
                                        </Stat>
                                    </CardBody>
                                </Card>

                                <Card bg="green.50" border="1px" borderColor="green.100">
                                    <CardBody p={4}>
                                        <Stat>
                                            <StatLabel color="green.700" fontSize="sm">Excess Items</StatLabel>
                                            <StatNumber color="green.900" fontSize="2xl">
                                                {stats.excess}
                                            </StatNumber>
                                        </Stat>
                                    </CardBody>
                                </Card>

                                <Card bg="red.50" border="1px" borderColor="red.100">
                                    <CardBody p={4}>
                                        <Stat>
                                            <StatLabel color="red.700" fontSize="sm">Shortage Items</StatLabel>
                                            <StatNumber color="red.900" fontSize="2xl">
                                                {stats.shortage}
                                            </StatNumber>
                                        </Stat>
                                    </CardBody>
                                </Card>

                                <Card bg="purple.50" border="1px" borderColor="purple.100">
                                    <CardBody p={4}>
                                        <Stat>
                                            <StatLabel color="purple.700" fontSize="sm">Total Variance Qty</StatLabel>
                                            <StatNumber color="purple.900" fontSize="2xl">
                                                {stats.totalVarianceQty.toLocaleString()}
                                            </StatNumber>
                                            <StatHelpText>
                                                <Badge colorScheme="purple">Absolute units</Badge>
                                            </StatHelpText>
                                        </Stat>
                                    </CardBody>
                                </Card>
                            </Grid>
                        </VStack>
                    )}
                </CardBody>
            </Card>

            {loading ? (
                <Flex justify="center" align="center" py={20}>
                    <VStack spacing={4}>
                        <Spinner
                            size="xl"
                            color="blue.500"
                            thickness="3px"
                            speed="0.65s"
                            emptyColor="gray.200"
                        />
                        <Text color="gray.600" fontSize="lg">
                            Loading variance data...
                        </Text>
                    </VStack>
                </Flex>
            ) : filteredList.length > 0 ? (
                <Card shadow="sm" border="1px" borderColor="gray.200" borderRadius="xl">
                    <CardBody p={0}>
                        <Box overflowX="auto">
                            <Table size="md" variant="simple">
                                <Thead bg="gray.50">
                                    <Tr>
                                        <Th px={6} py={4} color="gray.600" borderBottomWidth="2px">
                                            #
                                        </Th>
                                        <Th px={6} py={4} color="gray.600" borderBottomWidth="2px">
                                            Store
                                        </Th>
                                        <Th px={6} py={4} color="gray.600" borderBottomWidth="2px">
                                            Item Details
                                        </Th>
                                        <Th px={6} py={4} color="gray.600" borderBottomWidth="2px" isNumeric>
                                            System Qty
                                        </Th>
                                        <Th px={6} py={4} color="gray.600" borderBottomWidth="2px" isNumeric>
                                            Physical Qty
                                        </Th>
                                        <Th px={6} py={4} color="gray.600" borderBottomWidth="2px" isNumeric>
                                            Variance
                                        </Th>
                                        <Th px={6} py={4} color="gray.600" borderBottomWidth="2px">
                                            Date
                                        </Th>
                                    </Tr>
                                </Thead>
                                <Tbody>
                                    {filteredList.map((it, index) => (
                                        <Tr
                                            key={it.svi_id ?? index}
                                            _hover={{ bg: "gray.50" }}
                                            transition="background 0.2s"
                                        >
                                            <Td px={6} py={3} borderBottomWidth="1px">
                                                <Text fontWeight="medium" color="gray.700">
                                                    {index + 1}
                                                </Text>
                                            </Td>
                                            <Td px={6} py={3} borderBottomWidth="1px">
                                                <Text fontWeight="medium">{it.store_name}</Text>
                                            </Td>
                                            <Td px={6} py={3} borderBottomWidth="1px">
                                                <VStack align="flex-start" spacing={1}>
                                                    <Text fontWeight="semibold">
                                                        {(() => {
                                                            const specs = it.specifications && typeof it.specifications === "object"
                                                                ? Object.values(it.specifications).filter(Boolean).join(" - ")
                                                                : "";
                                                            return `${it.item_name}${specs ? ` (${specs})` : ""}`;
                                                        })()}
                                                    </Text>

                                                    {it.item_code && (
                                                        <Text fontSize="sm" color="gray.500">
                                                            Code: {it.item_code}
                                                        </Text>
                                                    )}
                                                </VStack>

                                            </Td>
                                            <Td px={6} py={3} borderBottomWidth="1px" isNumeric>
                                                <Text fontWeight="medium">{it.system_qty}</Text>
                                            </Td>
                                            <Td px={6} py={3} borderBottomWidth="1px" isNumeric>
                                                <Text fontWeight="medium">{it.physical_qty}</Text>
                                            </Td>
                                            <Td px={6} py={3} borderBottomWidth="1px" isNumeric>
                                                <Badge
                                                    colorScheme={it.variance > 0 ? "green" : "red"}
                                                    fontSize="sm"
                                                    px={3}
                                                    py={1}
                                                    borderRadius="full"
                                                >
                                                    {it.variance > 0 ? "+" : ""}{it.variance}
                                                </Badge>
                                            </Td>
                                            <Td px={6} py={3} borderBottomWidth="1px">
                                                <HStack spacing={2}>
                                                    <CalendarIcon color="gray.400" fontSize="sm" />
                                                    <Text fontSize="sm" color="gray.600">
                                                        {it.verification_date?.slice(0, 10)}
                                                    </Text>
                                                </HStack>
                                            </Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>
                        </Box>
                    </CardBody>
                </Card>
            ) : hasGenerated && finalList.length === 0 && selectedStore ? (
                <Card shadow="sm" border="2px dashed" borderColor="gray.300" borderRadius="xl">
                    <CardBody py={20}>
                        <VStack spacing={4} textAlign="center">
                            <Box
                                w={16}
                                h={16}
                                bg="blue.100"
                                borderRadius="full"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                            >
                                <SearchIcon w={8} h={8} color="blue.500" />
                            </Box>
                            <VStack spacing={2}>
                                <Heading size="md" color="gray.700">
                                    No Variances Found
                                </Heading>
                                <Text color="gray.500">
                                    No stock variances found for the selected criteria.
                                </Text>
                            </VStack>
                            <Button
                                colorScheme="blue"
                                variant="outline"
                                onClick={loadVarianceData}
                                leftIcon={<TimeIcon />}
                            >
                                Try Again
                            </Button>
                        </VStack>
                    </CardBody>
                </Card>
            ) : (
                <Card shadow="sm" border="2px dashed" borderColor="gray.300" borderRadius="xl">
                    <CardBody py={20}>
                        <VStack spacing={4} textAlign="center">
                            <Box
                                w={16}
                                h={16}
                                bg="gray.100"
                                borderRadius="full"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                            >
                                <ChevronRightIcon w={8} h={8} color="gray.500" />
                            </Box>
                            <VStack spacing={2}>
                                <Heading size="md" color="gray.700">
                                    Ready to Generate Report
                                </Heading>
                                <Text color="gray.500">
                                    Select a store and variance type, then click "Generate Report" to view discrepancies.
                                </Text>
                            </VStack>
                        </VStack>
                    </CardBody>
                </Card>
            )}
        </Box>
    );
};

export default StockVerificationVarianceReport;