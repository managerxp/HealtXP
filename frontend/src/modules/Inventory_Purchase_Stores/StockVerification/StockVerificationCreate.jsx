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
    Input,
    Select,
    Textarea,
    Spinner,
    useToast,
    Card,
    CardBody,
    Grid,
    GridItem,
    FormControl,
    FormLabel,
    Badge,
    IconButton,
    Tag,
    TagLabel,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Divider,
    InputGroup,
    InputRightElement,
    Icon,
    Tooltip,
    useColorModeValue,
    Container,
    Skeleton,
    HStack,
    VStack,
} from "@chakra-ui/react";
import {
    FiSearch,
    FiPackage,
    FiCheckCircle,
    FiAlertCircle,
    FiInfo,
    FiRefreshCw,
    FiSave,
    FiShoppingBag,
    FiChevronRight,
} from "react-icons/fi";
import {
    stockVerificationAPI,
    storeMasterAPI,
    itemMasterAPI
} from "../../../utils/api.js";
const StockVerificationCreate = () => {
    const toast = useToast();
    const isMounted = useRef(true);
    const [loading, setLoading] = useState(false);
    const [storesLoading, setStoresLoading] = useState(false);
    const [itemsLoading, setItemsLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [stores, setStores] = useState([]);
    const [selectedStore, setSelectedStore] = useState("");
    const [selectedStoreName, setSelectedStoreName] = useState("");

    const [items, setItems] = useState([]);
    const [filteredItems, setFilteredItems] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [remarks, setRemarks] = useState("");

    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const hoverBg = useColorModeValue("gray.50", "gray.700");

    // ---------------------- LOAD STORES ----------------------
    useEffect(() => {
        isMounted.current = true;
        loadStores();
        return () => { isMounted.current = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadStores = async () => {
        try {
            setStoresLoading(true);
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
        } finally {
            if (isMounted.current) setStoresLoading(false);
        }
    };

    // ---------------------- LOAD ITEMS OF STORE ----------------------
    const loadStoreItems = async () => {
        if (!selectedStore) {
            toast({
                title: "Please select a store",
                status: "warning",
                duration: 3000,
                position: "top-right",
            });
            return;
        }

        try {
            setItemsLoading(true);
            // Use string comparison — e.target.value is always a string
            const store = stores.find(s => String(s.store_id) === String(selectedStore));
            setSelectedStoreName(store?.store_name || "");

            const res = await itemMasterAPI.getItemsFromStockByStore(selectedStore);
            if (!isMounted.current) return;
            const stockItems = res.data?.data || [];

            const itemsWithVariance = stockItems.map((it) => ({
                item_id: it.item_id,
                item_name: it.item_name,
                item_code: it.item_code || "",
                specifications: it.specifications || null,
                system_qty: Number(it.total_current_qty),
                physical_qty: "",
                variance: 0,
                remarks: "",
                batch_details: it.batches,
                has_expiry: it.has_expiry,
                is_low_stock: it.is_low_stock,
                uom: it.uom_name || "units",
                last_verified: it.last_verified || null,
            }));

            setItems(itemsWithVariance);
            setFilteredItems(itemsWithVariance);
        } catch (err) {
            console.error(err);
            if (!isMounted.current) return;
            toast({
                title: "Failed to load items",
                status: "error",
                description: err.response?.data?.message || "Please try again",
                duration: 4000,
                position: "top-right",
            });
        } finally {
            if (isMounted.current) setItemsLoading(false);
        }
    };

    // ---------------------- SEARCH ITEMS ----------------------
    useEffect(() => {
        if (!searchTerm.trim()) {
            setFilteredItems(items);
            return;
        }

        const term = searchTerm.toLowerCase();
        const filtered = items.filter(item =>
            item.item_name.toLowerCase().includes(term) ||
            item.item_code.toLowerCase().includes(term) ||
            (item.specifications && 
             JSON.stringify(item.specifications).toLowerCase().includes(term))
        );
        setFilteredItems(filtered);
    }, [searchTerm, items]);

    // ---------------------- HANDLE PHYSICAL QTY CHANGE ----------------------
    // Uses item_id (not array index) so updates are correct even when filteredItems is a subset
    const updatePhysicalQty = (item_id, value) => {
        const parsed = parseFloat(value);
        const physical = isNaN(parsed) ? 0 : Math.max(0, parsed);
        setItems(prev => prev.map(it => {
            if (it.item_id !== item_id) return it;
            const variance = physical - it.system_qty;
            const shouldAutoRemark = it.system_qty > 0
                && Math.abs(variance) / it.system_qty > 0.1
                && !it.remarks;
            return {
                ...it,
                physical_qty: physical,
                variance,
                remarks: shouldAutoRemark ? "Variance > 10%" : it.remarks,
            };
        }));
    };

    // ---------------------- CALCULATE SUMMARY ----------------------
    const getSummary = () => {
        const totalItems = items.length;
        const verifiedItems = items.filter(item => item.physical_qty !== "").length;
        const itemsWithVariance = items.filter(item => item.variance !== 0).length;
        const totalVariance = items.reduce((sum, item) => sum + Math.abs(item.variance), 0);

        return {
            totalItems,
            verifiedItems,
            itemsWithVariance,
            totalVariance,
            verificationProgress: totalItems > 0 ? (verifiedItems / totalItems) * 100 : 0
        };
    };

    const summary = getSummary();

    // ---------------------- SUBMIT ----------------------
    const handleSubmit = async () => {
        if (!selectedStore) {
            toast({
                title: "Store not selected",
                description: "Please select a store first",
                status: "warning",
                duration: 3000,
                position: "top-right",
            });
            return;
        }

        const unverifiedItems = items.filter(item => item.physical_qty === "");
        if (unverifiedItems.length > 0) {
            toast({
                title: `${unverifiedItems.length} items not verified`,
                description: "Please fill physical quantity for all items",
                status: "warning",
                duration: 4000,
                position: "top-right",
            });
            return;
        }

        const payload = {
            store_id: selectedStore,
            store_name: selectedStoreName,
            remarks,
            verification_date: new Date().toISOString(),
            items: items.map((it) => ({
                item_id: it.item_id,
                item_name: it.item_name,
                system_qty: it.system_qty,
                physical_qty: Number(it.physical_qty),
                variance: it.variance,
                remarks: it.remarks,
                uom: it.uom,
            })),
            summary: {
                total_items: items.length,
                items_with_variance: summary.itemsWithVariance,
                total_variance_amount: summary.totalVariance,
            }
        };

        try {
            setSubmitting(true);
            await stockVerificationAPI.create(payload);

            toast({
                title: "✅ Stock Verification Completed",
                description: "Verification data has been saved successfully",
                status: "success",
                duration: 5000,
                position: "top-right",
                isClosable: true,
            });

            // Reset form
            setSelectedStore("");
            setSelectedStoreName("");
            setItems([]);
            setFilteredItems([]);
            setRemarks("");
            setSearchTerm("");
        } catch (err) {
            toast({
                title: "Failed to save verification",
                description: err.response?.data?.error || "Please try again",
                status: "error",
                duration: 5000,
                position: "top-right",
                isClosable: true,
            });
        } finally {
            setSubmitting(false);
        }
    };

    // ---------------------- RENDER SPECIFICATIONS ----------------------
    const renderSpecifications = (specs) => {
        if (!specs || typeof specs !== "object" || Object.keys(specs).length === 0) return null;
        
        return (
            <HStack spacing={2} mt={1} flexWrap="wrap">
                {Object.entries(specs).map(([key, value], idx) => (
                    value && (
                        <Tag key={idx} size="sm" variant="subtle" colorScheme="blue">
                            <TagLabel fontSize="sm">
                                {key}: {value}
                            </TagLabel>
                        </Tag>
                    )
                ))}
            </HStack>
        );
    };

    return (
        <Container maxW="container.xl" py={8}>
            {/* Header */}
            <Flex justify="space-between" align="center" mb={8}>
                <Box>
                    <Heading size="lg" mb={2}>
                        Stock Verification
                    </Heading>
                    <HStack spacing={2} color="gray.600">
                        <FiPackage />
                        <Box fontSize="sm">Verify physical stock against system records</Box>
                    </HStack>
                </Box>
                <Button
                    leftIcon={<FiRefreshCw />}
                    onClick={loadStores}
                    isLoading={storesLoading}
                    variant="outline"
                    size="sm"
                >
                    Refresh Stores
                </Button>
            </Flex>

            {/* Setup Card */}
            <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" mb={6}>
                <CardBody>
                    <Grid templateColumns={{ base: "1fr", md: "2fr 1fr" }} gap={6}>
                        <GridItem>
                            <FormControl>
                                <FormLabel fontWeight="medium">
                                    <Flex align="center" gap={2}>
                                        <FiShoppingBag />
                                        Select Store
                                    </Flex>
                                </FormLabel>
                                <Skeleton isLoaded={!storesLoading}>
                                    <Select
                                        value={selectedStore}
                                        onChange={(e) => {
                                            setSelectedStore(e.target.value);
                                            setItems([]);
                                            setFilteredItems([]);
                                        }}
                                        placeholder="Select a store to verify"
                                        size="lg"
                                        focusBorderColor="blue.500"
                                    >
                                        {stores.map((s) => (
                                            <option key={s.store_id} value={s.store_id}>
                                                {s.store_name} ({s.store_code || s.store_id})
                                            </option>
                                        ))}
                                    </Select>
                                </Skeleton>
                            </FormControl>
                        </GridItem>

                        <GridItem>
                            <FormLabel>&nbsp;</FormLabel>
                            <Button
                                leftIcon={<FiCheckCircle />}
                                onClick={loadStoreItems}
                                isLoading={itemsLoading}
                                isDisabled={!selectedStore}
                                colorScheme="blue"
                                size="lg"
                                width="full"
                            >
                                Load Items
                            </Button>
                        </GridItem>
                    </Grid>

                    {selectedStoreName && (
                        <Alert status="info" mt={4} borderRadius="md" variant="subtle">
                            <AlertIcon />
                            <Box>
                                <AlertTitle>Ready to verify</AlertTitle>
                                <AlertDescription>
                                    Store: <Badge colorScheme="blue">{selectedStoreName}</Badge>
                                </AlertDescription>
                            </Box>
                        </Alert>
                    )}
                </CardBody>
            </Card>

            {/* Summary Stats */}
            {items.length > 0 && (
                <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap={4} mb={6}>
                    <Card bg="blue.50" borderColor="blue.200">
                        <CardBody>
                            <VStack spacing={2}>
                                <Badge colorScheme="blue" fontSize="sm">TOTAL ITEMS</Badge>
                                <Heading size="lg">{summary.totalItems}</Heading>
                                <Box fontSize="sm" color="gray.600">Items to verify</Box>
                            </VStack>
                        </CardBody>
                    </Card>

                    <Card bg="green.50" borderColor="green.200">
                        <CardBody>
                            <VStack spacing={2}>
                                <Badge colorScheme="green" fontSize="sm">VERIFIED</Badge>
                                <Heading size="lg">{summary.verifiedItems}</Heading>
                                <Box fontSize="sm" color="gray.600">
                                    {summary.verificationProgress.toFixed(1)}% Complete
                                </Box>
                            </VStack>
                        </CardBody>
                    </Card>

                    <Card bg="orange.50" borderColor="orange.200">
                        <CardBody>
                            <VStack spacing={2}>
                                <Badge colorScheme="orange" fontSize="sm">WITH VARIANCE</Badge>
                                <Heading size="lg">{summary.itemsWithVariance}</Heading>
                                <Box fontSize="sm" color="gray.600">Items needing attention</Box>
                            </VStack>
                        </CardBody>
                    </Card>

                    <Card bg="purple.50" borderColor="purple.200">
                        <CardBody>
                            <VStack spacing={2}>
                                <Badge colorScheme="purple" fontSize="sm">TOTAL VARIANCE</Badge>
                                <Heading size="lg">{summary.totalVariance}</Heading>
                                <Box fontSize="sm" color="gray.600">Absolute difference</Box>
                            </VStack>
                        </CardBody>
                    </Card>
                </Grid>
            )}

            {/* Items Table Section */}
            {items.length > 0 && (
                <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                    <CardBody>
                        {/* Table Header with Search */}
                        <Flex justify="space-between" align="center" mb={6}>
                            <Box>
                                <Heading size="md" mb={2}>
                                    Items for Verification
                                </Heading>
                                <HStack spacing={2} color="gray.600">
                                    <Badge colorScheme="blue">
                                        {filteredItems.length} items found
                                    </Badge>
                                    {searchTerm && (
                                        <Badge colorScheme="gray" cursor="pointer" 
                                            onClick={() => setSearchTerm("")}>
                                            Clear search
                                        </Badge>
                                    )}
                                </HStack>
                            </Box>

                            <InputGroup maxW="300px">
                                <Input
                                    placeholder="Search items..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    focusBorderColor="blue.500"
                                />
                                <InputRightElement>
                                    <Icon as={FiSearch} color="gray.400" />
                                </InputRightElement>
                            </InputGroup>
                        </Flex>

                        {/* Progress Bar */}
                        <Box mb={6}>
                            <Flex justify="space-between" mb={1}>
                                <Box fontSize="sm" color="gray.600">Verification Progress</Box>
                                <Box fontSize="sm" fontWeight="medium">
                                    {summary.verifiedItems} / {summary.totalItems}
                                </Box>
                            </Flex>
                            <Box
                                h="8px"
                                bg="gray.100"
                                borderRadius="full"
                                overflow="hidden"
                            >
                                <Box
                                    h="100%"
                                    bg="green.500"
                                    width={`${summary.verificationProgress}%`}
                                    transition="width 0.3s ease"
                                />
                            </Box>
                        </Box>

                        <Divider mb={6} />

                        {/* Items Table */}
                        <Box overflowX="auto">
                            <Table size="md" variant="simple">
                                <Thead>
                                    <Tr bg={useColorModeValue("gray.50", "gray.700")}>
                                        <Th w="5%">#</Th>
                                        <Th w="25%">Item Details</Th>
                                        <Th w="15%" isNumeric>System Qty</Th>
                                        <Th w="15%" isNumeric>Physical Qty</Th>
                                        <Th w="15%" isNumeric>Variance</Th>
                                        <Th w="25%">Remarks</Th>
                                    </Tr>
                                </Thead>
                                <Tbody>
                                    {filteredItems.map((item, index) => (
                                        
                                        <Tr
                                            key={item.item_id}
                                            _hover={{ bg: hoverBg }}
                                            transition="background 0.2s"
                                            borderLeft={
                                                item.variance !== 0 
                                                    ? "4px solid" 
                                                    : "4px solid transparent"
                                            }
                                            borderLeftColor={
                                                item.variance < 0 ? "red.400" : 
                                                item.variance > 0 ? "green.400" : "transparent"
                                            }
                                        >
                                            <Td>
                                                <Box fontSize="sm" fontWeight="medium">
                                                    {index + 1}
                                                </Box>
                                            </Td>

                                            <Td>
                                                <Box>
                                                    <Box fontWeight="medium">
                                                        {item.item_name}
                                                    </Box>
                                                    {item.item_code && (
                                                        <Badge colorScheme="gray" fontSize="sm" mr={2}>
                                                            {item.item_code}
                                                        </Badge>
                                                    )}
                                                    {item.is_low_stock && (
                                                        <Badge colorScheme="red" fontSize="sm" mr={2}>
                                                            Low Stock
                                                        </Badge>
                                                    )}
                                                    {item.has_expiry && (
                                                        <Badge colorScheme="yellow" fontSize="sm">
                                                            Expiry Tracked
                                                        </Badge>
                                                    )}
                                                    {renderSpecifications(item.specifications)}
                                                </Box>
                                            </Td>

                                            <Td isNumeric>
                                                <Box>
                                                    <Heading size="sm" color="blue.600">
                                                        {item.system_qty?.toLocaleString()}
                                                    </Heading>
                                                    <Box fontSize="sm" color="gray.500">
                                                        {item.uom}
                                                    </Box>
                                                </Box>
                                            </Td>

                                            <Td isNumeric>
                                                <Input
                                                    type="number"
                                                    value={item.physical_qty}
                                                    onChange={(e) => updatePhysicalQty(item.item_id, e.target.value)}
                                                    placeholder="Enter qty"
                                                    focusBorderColor={
                                                        item.physical_qty === "" ? "orange.300" : "green.300"
                                                    }
                                                    borderColor={
                                                        item.physical_qty === "" ? "orange.200" : "gray.200"
                                                    }
                                                    size="sm"
                                                    textAlign="right"
                                                    onFocus={(e) => e.target.select()}
                                                />
                                                {item.physical_qty !== "" && (
                                                    <Box fontSize="sm" color="gray.500" mt={1}>
                                                        {item.uom}
                                                    </Box>
                                                )}
                                            </Td>

                                            <Td isNumeric>
                                                <Box>
                                                    <Heading
                                                        size="sm"
                                                        color={
                                                            item.variance === 0 ? "gray.600" :
                                                            item.variance < 0 ? "red.500" : "green.600"
                                                        }
                                                    >
                                                        {item.variance > 0 ? "+" : ""}
                                                        {item.variance.toLocaleString()}
                                                    </Heading>
                                                    {item.variance !== 0 && (
                                                        <Box fontSize="sm" color="gray.500">
                                                            {((item.variance / item.system_qty) * 100).toFixed(1)}%
                                                        </Box>
                                                    )}
                                                </Box>
                                            </Td>

                                            <Td>
                                                <Input
                                                    placeholder="Add remarks (optional)"
                                                    value={item.remarks}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setItems(prev => prev.map(it =>
                                                            it.item_id === item.item_id ? { ...it, remarks: val } : it
                                                        ));
                                                    }}
                                                    size="sm"
                                                    variant="filled"
                                                />
                                            </Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>
                        </Box>

                        {/* Remarks and Submit Section */}
                        <Box mt={8} p={6} bg={useColorModeValue("blue.50", "blue.900")} borderRadius="lg">
                            <Grid templateColumns={{ base: "1fr", md: "3fr 1fr" }} gap={6} align="center">
                                <GridItem>
                                    <FormControl>
                                        <FormLabel fontWeight="medium">
                                            <Flex align="center" gap={2}>
                                                <FiInfo />
                                                General Remarks
                                            </Flex>
                                        </FormLabel>
                                        <Textarea
                                            value={remarks}
                                            onChange={(e) => setRemarks(e.target.value)}
                                            placeholder="Add any general remarks about this verification..."
                                            rows={3}
                                            focusBorderColor="blue.500"
                                        />
                                    </FormControl>
                                </GridItem>

                                <GridItem>
                                    <VStack spacing={3}>
                                        <Button
                                            leftIcon={<FiSave />}
                                            onClick={handleSubmit}
                                            isLoading={submitting}
                                            isDisabled={summary.verifiedItems !== summary.totalItems}
                                            colorScheme="blue"
                                            size="lg"
                                            width="full"
                                            shadow="md"
                                        >
                                            Submit Verification
                                        </Button>
                                        {summary.verifiedItems !== summary.totalItems && (
                                            <Box fontSize="sm" color="orange.600" textAlign="center">
                                                Complete verification of all items to submit
                                            </Box>
                                        )}
                                    </VStack>
                                </GridItem>
                            </Grid>
                        </Box>
                    </CardBody>
                </Card>
            )}

            {/* Empty State */}
            {!itemsLoading && items.length === 0 && selectedStore && (
                <Card border="2px dashed" borderColor="gray.300" bg="transparent">
                    <CardBody>
                        <VStack spacing={4} py={10}>
                            <Icon as={FiPackage} boxSize={12} color="gray.400" />
                            <Heading size="md" color="gray.500">
                                No items loaded
                            </Heading>
                            <Box textAlign="center" color="gray.500">
                                Click "Load Items" to fetch items from {selectedStoreName}
                            </Box>
                            <Button
                                leftIcon={<FiRefreshCw />}
                                onClick={loadStoreItems}
                                colorScheme="blue"
                                variant="outline"
                            >
                                Load Items
                            </Button>
                        </VStack>
                    </CardBody>
                </Card>
            )}

            {/* Loading State */}
            {itemsLoading && (
                <VStack spacing={4} py={20}>
                    <Spinner size="xl" color="blue.500" thickness="4px" />
                    <Heading size="md">Loading items...</Heading>
                    <Box color="gray.500">Fetching stock data from {selectedStoreName}</Box>
                </VStack>
            )}
        </Container>
    );
};

export default StockVerificationCreate;