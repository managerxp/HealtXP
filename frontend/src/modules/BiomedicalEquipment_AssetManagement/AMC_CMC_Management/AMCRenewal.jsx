import {
    Box,
    Card,
    CardBody,
    CardHeader,
    Heading,
    Text,
    SimpleGrid,
    Input,
    Textarea,
    Button,
    Checkbox,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Badge,
    Spinner,
    useToast,
    Divider,
    VStack,
    HStack,
    Flex,
    Container,
    Tag,
    TagLabel,
    TagCloseButton,
    IconButton,
    FormControl,
    FormLabel,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    InputGroup,
    InputLeftElement,
    useColorModeValue
} from "@chakra-ui/react";
import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { amccontractAPI } from "../../../utils/api";
import {
  CalendarIcon, 
  ChevronLeftIcon, 
  CheckIcon, 
  CloseIcon, 
  RepeatIcon,
  SearchIcon,
  WarningIcon
} from "@chakra-ui/icons";

const AMCRenewal = () => {
    const { oldContractId } = useParams();
    const toast = useToast();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [oldContract, setOldContract] = useState(null);
    const [assets, setAssets] = useState([]);
    const [selectedAssets, setSelectedAssets] = useState([]);
    const [selectedAssetDetails, setSelectedAssetDetails] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");

    const isMounted = useRef(true);
    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const selectedBg = useColorModeValue("blue.50", "blue.900");

    const [form, setForm] = useState({
        contract_number: "",
        contract_start_date: "",
        contract_end_date: "",
        contract_value: "",
        renewal_reason: ""
    });

    /* ---------------- LOAD RENEW DATA ---------------- */

    const loadRenewData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await amccontractAPI.getAMCRenewalData(oldContractId);
            if (!isMounted.current) return;

            setOldContract(res.data.contract);

            const mapped = res.data.mapped_assets || [];
            const available = res.data.available_assets || [];

            const combinedAssets = [
                ...mapped.map(a => ({ ...a, preMapped: true })),
                ...available.map(a => ({ ...a, preMapped: false }))
            ];

            setAssets(combinedAssets);
            setSelectedAssets(mapped.map(a => a.asset_id));
            setSelectedAssetDetails(mapped);

        } catch (error) {
            if (!isMounted.current) return;
            toast({
                title: "Failed to load renewal data",
                description: error.response?.data?.message || "Please try again",
                status: "error",
                duration: 4000,
                isClosable: true,
                position: "top-right"
            });
            navigate("/biomedical/amc/active-contracts");
        } finally {
            if (isMounted.current) setLoading(false);
        }
    }, [oldContractId, toast, navigate]);

    useEffect(() => {
        isMounted.current = true;
        loadRenewData();
        return () => { isMounted.current = false; };
    }, [loadRenewData]);

    /* ---------------- HANDLERS ---------------- */

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const toggleAsset = (asset) => {
        if (selectedAssets.includes(asset.asset_id)) {
            setSelectedAssets(prev => prev.filter(id => id !== asset.asset_id));
            setSelectedAssetDetails(prev => prev.filter(a => a.asset_id !== asset.asset_id));
        } else {
            setSelectedAssets(prev => [...prev, asset.asset_id]);
            setSelectedAssetDetails(prev => [...prev, asset]);
        }
    };

    const removeSelectedAsset = (assetId) => {
        setSelectedAssets(prev => prev.filter(id => id !== assetId));
        setSelectedAssetDetails(prev => prev.filter(a => a.asset_id !== assetId));
    };

    const selectAllAssets = () => {
        const newIds = filteredAssets.map(a => a.asset_id);
        setSelectedAssets(prev => [...new Set([...prev, ...newIds])]);
        setSelectedAssetDetails(prev => {
            const existing = prev.filter(a => !newIds.includes(a.asset_id));
            return [...existing, ...filteredAssets];
        });
    };

    const clearSelection = () => {
        setSelectedAssets([]);
        setSelectedAssetDetails([]);
    };

    const filteredAssets = assets.filter(asset => {
        if (searchTerm.trim() === "") return true;
        const term = searchTerm.toLowerCase();
        return (
            (asset.asset_code?.toLowerCase() || "").includes(term) ||
            (asset.asset_name?.toLowerCase() || "").includes(term) ||
            (asset.serial_number?.toLowerCase() || "").includes(term)
        );
    });

    /* ---------------- SUBMIT ---------------- */

    const handleRenew = async () => {
        if (!form.contract_number || !form.contract_start_date || !form.contract_end_date) {
            toast({
                title: "Mandatory fields missing",
                description: "Please fill in contract number, start date, and end date",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right"
            });
            return;
        }

        if (form.contract_end_date <= form.contract_start_date) {
            toast({
                title: "Invalid dates",
                description: "End date must be after start date",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right"
            });
            return;
        }

        if (selectedAssets.length === 0) {
            toast({
                title: "No assets selected",
                description: "Please select at least one asset to include in the renewed contract",
                status: "warning",
                duration: 3000,
                isClosable: true,
                position: "top-right"
            });
            return;
        }

        setSaving(true);
        try {
            await amccontractAPI.renewAMCContract(oldContractId, {
                ...form,
                contract_value: form.contract_value ? Number(form.contract_value) : null,
                asset_ids: selectedAssets,
                vendor_id: oldContract?.vendor_id
            });

            toast({
                title: "Contract renewed",
                description: "AMC contract has been renewed successfully",
                status: "success",
                duration: 3000,
                isClosable: true,
                position: "top-right"
            });
            navigate("/biomedical/amc/active-contracts");
        } catch (err) {
            if (!isMounted.current) return;
            toast({
                title: "Renewal failed",
                description: err.response?.data?.message || "Please check the details and try again",
                status: "error",
                duration: 4000,
                isClosable: true,
                position: "top-right"
            });
        } finally {
            if (isMounted.current) setSaving(false);
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return "N/A";
        const date = /^\d{4}-\d{2}-\d{2}$/.test(dateString)
            ? new Date(dateString + "T00:00:00")
            : new Date(dateString);
        return date.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    };

    const formatCurrency = (value) => {
        if (!value) return "N/A";
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 0
        }).format(value);
    };

    /* ---------------- UI ---------------- */

    if (loading) {
        return (
            <Flex justify="center" align="center" h="400px">
                <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="3px" />
                    <Text color="gray.500">Loading renewal data...</Text>
                </VStack>
            </Flex>
        );
    }

    return (
        <Container maxW="container.xl" p={{ base: 4, md: 6 }}>
            <VStack spacing={6} align="stretch">
                {/* HEADER */}
                <Box>
                    <Flex align="center" gap={3} mb={4}>
                        <IconButton
                            icon={<ChevronLeftIcon />}
                            onClick={() => navigate(-1)}
                            aria-label="Go back"
                            variant="ghost"
                            size="sm"
                        />
                        <VStack align="start" spacing={1}>
                            <Heading size="lg" color="blue.600">
                                Renew AMC / CMC Contract
                            </Heading>
                            <Text color="gray.600" fontSize="sm">
                                Create a new contract based on AMC #{oldContract?.contract_number}
                            </Text>
                        </VStack>
                    </Flex>
                </Box>

                {/* CURRENT CONTRACT SUMMARY */}
                <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                    <CardHeader pb={3}>
                        <Heading size="md">Current Contract Details</Heading>
                    </CardHeader>
                    <Divider />
                    <CardBody>
                        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Contract Number</Text>
                                <Text fontWeight="bold" fontSize="lg">{oldContract?.contract_number}</Text>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Vendor</Text>
                                <Text fontWeight="medium">{oldContract?.vendor_name}</Text>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Contract Type</Text>
                                <Badge 
                                    colorScheme={oldContract?.contract_type === 'AMC' ? 'green' : 'blue'} 
                                    px={3} 
                                    py={1}
                                >
                                    {oldContract?.contract_type}
                                </Badge>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Current Value</Text>
                                <Text fontWeight="medium">{formatCurrency(oldContract?.contract_value)}</Text>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Validity Period</Text>
                                <Flex align="center" gap={2}>
                                    <CalendarIcon color="gray.500" boxSize={3} />
                                    <Text>{formatDate(oldContract?.contract_start_date)}</Text>
                                    <Text color="gray.400">→</Text>
                                    <CalendarIcon color="gray.500" boxSize={3} />
                                    <Text>{formatDate(oldContract?.contract_end_date)}</Text>
                                </Flex>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Status</Text>
                                <Badge colorScheme="orange" px={3} py={1}>
                                    <HStack spacing={1}>
                                        <WarningIcon boxSize={2} />
                                        <Text>Renewing</Text>
                                    </HStack>
                                </Badge>
                            </Box>
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {/* NEW CONTRACT FORM */}
                <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                    <CardHeader pb={3}>
                        <Heading size="md">New Contract Details</Heading>
                    </CardHeader>
                    <Divider />
                    <CardBody>
                        <VStack spacing={6} align="stretch">
                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                <FormControl isRequired>
                                    <FormLabel fontSize="sm" fontWeight="medium">New Contract Number</FormLabel>
                                    <Input
                                        placeholder="Enter new contract number"
                                        name="contract_number"
                                        value={form.contract_number}
                                        onChange={handleChange}
                                        size="md"
                                    />
                                </FormControl>

                                <FormControl>
                                    <FormLabel fontSize="sm" fontWeight="medium">Contract Value</FormLabel>
                                    <InputGroup>
                                        <InputLeftElement pointerEvents="none" color="gray.500">
                                            ₹
                                        </InputLeftElement>
                                        <Input
                                            type="number"
                                            placeholder="Enter contract value"
                                            name="contract_value"
                                            value={form.contract_value}
                                            onChange={handleChange}
                                            size="md"
                                            min={0}
                                        />
                                    </InputGroup>
                                </FormControl>

                                <FormControl isRequired>
                                    <FormLabel fontSize="sm" fontWeight="medium">Start Date</FormLabel>
                                    <InputGroup>
                                        <InputLeftElement pointerEvents="none">
                                            <CalendarIcon color="gray.400" />
                                        </InputLeftElement>
                                        <Input
                                            type="date"
                                            name="contract_start_date"
                                            value={form.contract_start_date}
                                            onChange={handleChange}
                                            size="md"
                                        />
                                    </InputGroup>
                                </FormControl>

                                <FormControl isRequired>
                                    <FormLabel fontSize="sm" fontWeight="medium">End Date</FormLabel>
                                    <InputGroup>
                                        <InputLeftElement pointerEvents="none">
                                            <CalendarIcon color="gray.400" />
                                        </InputLeftElement>
                                        <Input
                                            type="date"
                                            name="contract_end_date"
                                            value={form.contract_end_date}
                                            onChange={handleChange}
                                            size="md"
                                        />
                                    </InputGroup>
                                </FormControl>
                            </SimpleGrid>

                            <FormControl>
                                <FormLabel fontSize="sm" fontWeight="medium">Renewal Reason (Optional)</FormLabel>
                                <Textarea
                                    placeholder="Enter reason for renewal, changes in terms, or special notes..."
                                    name="renewal_reason"
                                    value={form.renewal_reason}
                                    onChange={handleChange}
                                    size="md"
                                    rows={3}
                                />
                            </FormControl>
                        </VStack>
                    </CardBody>
                </Card>

                {/* SELECTED ASSETS PREVIEW */}
                {selectedAssetDetails.length > 0 && (
                    <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                        <CardHeader pb={3}>
                            <Flex justify="space-between" align="center">
                                <Heading size="md">Selected Assets</Heading>
                                <Badge colorScheme="blue" px={3} py={1}>
                                    {selectedAssetDetails.length} assets
                                </Badge>
                            </Flex>
                        </CardHeader>
                        <Divider />
                        <CardBody>
                            <Flex wrap="wrap" gap={3}>
                                {selectedAssetDetails.map(asset => (
                                    <Tag
                                        key={asset.asset_id}
                                        size="lg"
                                        borderRadius="full"
                                        variant="solid"
                                        colorScheme={asset.preMapped ? "blue" : "green"}
                                        px={4}
                                        py={2}
                                        cursor="pointer"
                                        onClick={() => removeSelectedAsset(asset.asset_id)}
                                    >
                                        <TagLabel fontWeight="medium">
                                            {asset.asset_code} - {asset.asset_name.substring(0, 20)}
                                            {asset.asset_name.length > 20 ? '...' : ''}
                                        </TagLabel>
                                        <TagCloseButton />
                                    </Tag>
                                ))}
                            </Flex>
                        </CardBody>
                    </Card>
                )}

                {/* ASSET SELECTION */}
                <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                    <CardHeader pb={3}>
                        <VStack align="stretch" spacing={2}>
                            <Flex justify="space-between" align="center">
                                <Heading size="md">Select Assets for New Contract</Heading>
                                <Badge colorScheme="green" px={3} py={1}>
                                    {selectedAssets.length} selected
                                </Badge>
                            </Flex>
                            <Text fontSize="sm" color="gray.600">
                                Select assets to include in the renewed contract. Previously covered assets are pre-selected.
                            </Text>
                        </VStack>
                    </CardHeader>
                    <Divider />
                    <CardBody>
                        <VStack spacing={4} align="stretch">
                            {/* SEARCH AND BULK ACTIONS */}
                            <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
                                <InputGroup maxW="400px">
                                    <InputLeftElement pointerEvents="none">
                                        <SearchIcon color="gray.400" />
                                    </InputLeftElement>
                                    <Input
                                        placeholder="Search assets by code, name, or serial number..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        size="md"
                                    />
                                </InputGroup>
                                
                                <HStack spacing={3}>
                                    <Button
                                        size="sm"
                                        leftIcon={<CheckIcon />}
                                        onClick={selectAllAssets}
                                        variant="outline"
                                        colorScheme="blue"
                                    >
                                        Select All
                                    </Button>
                                    <Button
                                        size="sm"
                                        leftIcon={<CloseIcon />}
                                        onClick={clearSelection}
                                        variant="outline"
                                        colorScheme="gray"
                                    >
                                        Clear All
                                    </Button>
                                </HStack>
                            </Flex>

                            {/* ASSETS TABLE */}
                            <Box 
                                border="1px" 
                                borderColor={borderColor} 
                                borderRadius="md" 
                                overflow="hidden"
                                maxH="400px"
                                overflowY="auto"
                            >
                                <Table size="md" variant="simple">
                                    <Thead position="sticky" top={0} bg="gray.50" zIndex={1}>
                                        <Tr>
                                            <Th w="60px">Select</Th>
                                            <Th>Asset Code</Th>
                                            <Th>Asset Details</Th>
                                            <Th>Status</Th>
                                        </Tr>
                                    </Thead>
                                    <Tbody>
                                        {filteredAssets.map(asset => (
                                            <Tr 
                                                key={asset.asset_id}
                                                onClick={() => toggleAsset(asset)}
                                                cursor="pointer"
                                                _hover={{ bg: selectedBg }}
                                                bg={selectedAssets.includes(asset.asset_id) ? selectedBg : "transparent"}
                                            >
                                                <Td onClick={(e) => e.stopPropagation()}>
                                                    <Checkbox
                                                        isChecked={selectedAssets.includes(asset.asset_id)}
                                                        colorScheme="blue"
                                                        size="lg"
                                                        onChange={() => toggleAsset(asset)}
                                                    />
                                                </Td>
                                                <Td>
                                                    <Text fontWeight="bold" color="blue.600">
                                                        {asset.asset_code}
                                                    </Text>
                                                </Td>
                                                <Td>
                                                    <VStack align="start" spacing={1}>
                                                        <Text fontWeight="medium">{asset.asset_name}</Text>
                                                        <Text fontSize="sm" color="gray.500">
                                                            Model: {asset.model || "N/A"} | Serial: {asset.serial_number || "N/A"}
                                                        </Text>
                                                    </VStack>
                                                </Td>
                                                <Td>
                                                    {asset.preMapped ? (
                                                        <Badge colorScheme="blue" px={3} py={1}>
                                                            Previously Covered
                                                        </Badge>
                                                    ) : (
                                                        <Badge colorScheme="gray" px={3} py={1}>
                                                            New Asset
                                                        </Badge>
                                                    )}
                                                </Td>
                                            </Tr>
                                        ))}
                                    </Tbody>
                                </Table>
                            </Box>

                            {/* SUMMARY */}
                            <Flex justify="space-between" align="center" pt={4} borderTop="1px" borderColor={borderColor}>
                                <HStack>
                                    <Text fontSize="lg" fontWeight="bold">
                                        <Text as="span" color="blue.600">{selectedAssets.length}</Text> assets selected
                                    </Text>
                                    <Text fontSize="sm" color="gray.500">
                                        ({assets.filter(a => a.preMapped).length} previously covered)
                                    </Text>
                                </HStack>
                                <Text fontSize="sm" color="gray.600">
                                    Showing {filteredAssets.length} of {assets.length} total assets
                                </Text>
                            </Flex>
                        </VStack>
                    </CardBody>
                </Card>

                {/* ACTION BUTTONS */}
                <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                    <CardBody>
                        <Flex justify="space-between" align="center">
                            <Button
                                leftIcon={<CloseIcon />}
                                onClick={() => navigate(-1)}
                                variant="outline"
                                size="lg"
                            >
                                Cancel
                            </Button>
                            
                            <HStack spacing={4}>
                                <Button
                                    leftIcon={<RepeatIcon />}
                                    colorScheme="blue"
                                    onClick={handleRenew}
                                    isLoading={saving}
                                    loadingText="Processing..."
                                    size="lg"
                                    px={8}
                                >
                                    Confirm Renewal
                                </Button>
                            </HStack>
                        </Flex>
                        
                        <Alert status="info" mt={4} borderRadius="md" fontSize="sm">
                            <AlertIcon />
                            <Box>
                                <Text fontWeight="medium">Important Information</Text>
                                <Text fontSize="sm">
                                    This will create a new AMC contract with the selected assets.
                                    The current contract will be marked as Renewed immediately.
                                </Text>
                            </Box>
                        </Alert>
                    </CardBody>
                </Card>
            </VStack>
        </Container>
    );
};

export default AMCRenewal;