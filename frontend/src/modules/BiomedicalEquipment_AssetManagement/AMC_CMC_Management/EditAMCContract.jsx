import {
    Box,
    Card,
    CardBody,
    CardHeader,
    Heading,
    Button,
    SimpleGrid,
    Text,
    Spinner,
    useToast,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Checkbox,
    Divider,
    VStack,
    HStack,
    Badge,
    Flex,
    Tag,
    TagLabel,
    TagCloseButton,
    Input,
    InputGroup,
    InputLeftElement,
    Container,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    useColorModeValue,
    IconButton
} from "@chakra-ui/react";
import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { amccontractAPI, assetMasterAPI } from "../../../utils/api";
import { SearchIcon, ChevronLeftIcon, CheckIcon, CloseIcon, CalendarIcon } from "@chakra-ui/icons";

const EditAMCContract = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const toast = useToast();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [originalAssetCount, setOriginalAssetCount] = useState(0);

    const [contract, setContract] = useState(null);
    const [assets, setAssets] = useState([]);
    const [selectedAssets, setSelectedAssets] = useState([]);
    const [selectedAssetDetails, setSelectedAssetDetails] = useState([]);
    const [search, setSearch] = useState("");
    const [filteredAssets, setFilteredAssets] = useState([]);

    const isMounted = useRef(true);
    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const selectedBg = useColorModeValue("blue.50", "blue.900");

    /* ---------------- LOAD DATA ---------------- */

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const [contractRes, assetsRes] = await Promise.all([
                amccontractAPI.getAMCContractDetailsById(id),
                assetMasterAPI.getAssetsforAMCEdit({ page: 1, limit: 1000, search: "", contract_id: id })
            ]);
            if (!isMounted.current) return;

            const contractData = contractRes.data.contract;
            const currentAssets = contractRes.data.assets;
            const allAssets = assetsRes.data.data;

            setContract(contractData);
            setOriginalAssetCount(currentAssets.length);
            setSelectedAssets(currentAssets.map(a => a.asset_id));
            setSelectedAssetDetails(currentAssets);
            setAssets(allAssets);
            setFilteredAssets(allAssets);

        } catch {
            if (!isMounted.current) return;
            toast({
                title: "Failed to load contract",
                description: "Please try again or contact support",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right"
            });
            navigate(-1);
        } finally {
            if (isMounted.current) setLoading(false);
        }
    }, [id, toast, navigate]);

    useEffect(() => {
        isMounted.current = true;
        loadData();
        return () => { isMounted.current = false; };
    }, [loadData]);

    // Client-side filtering — all assets already loaded
    useEffect(() => {
        if (search.trim() === "") {
            setFilteredAssets(assets);
        } else {
            const term = search.toLowerCase();
            setFilteredAssets(assets.filter(asset =>
                (asset.asset_code?.toLowerCase() || "").includes(term) ||
                (asset.asset_name?.toLowerCase() || "").includes(term) ||
                (asset.serial_number?.toLowerCase() || "").includes(term) ||
                (asset.model?.toLowerCase() || "").includes(term)
            ));
        }
    }, [search, assets]);

    /* ---------------- HANDLERS ---------------- */

    const toggleAsset = (asset) => {
        if (selectedAssets.includes(asset.asset_id)) {
            setSelectedAssets(prev => prev.filter(aid => aid !== asset.asset_id));
            setSelectedAssetDetails(prev => prev.filter(a => a.asset_id !== asset.asset_id));
        } else {
            setSelectedAssets(prev => [...prev, asset.asset_id]);
            setSelectedAssetDetails(prev => [...prev, asset]);
        }
    };

    const removeSelectedAsset = (assetId) => {
        setSelectedAssets(prev => prev.filter(aid => aid !== assetId));
        setSelectedAssetDetails(prev => prev.filter(a => a.asset_id !== assetId));
    };

    const handleUpdate = async () => {
        if (selectedAssets.length === 0) {
            toast({
                title: "No assets selected",
                description: "Please select at least one asset to continue",
                status: "warning",
                duration: 3000,
                isClosable: true,
                position: "top-right"
            });
            return;
        }

        setSaving(true);
        try {
            await amccontractAPI.remapAMCAssets(id, { asset_ids: selectedAssets });

            toast({
                title: "Assets updated",
                description: `Contract assets updated with ${selectedAssets.length} assets`,
                status: "success",
                duration: 3000,
                isClosable: true,
                position: "top-right"
            });
            navigate("/biomedical/amc/active-contracts");
        } catch (err) {
            if (!isMounted.current) return;
            toast({
                title: "Update failed",
                description: err.response?.data?.message || "Please try again",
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

    /* ---------------- UI ---------------- */

    if (loading) {
        return (
            <Flex justify="center" align="center" h="400px">
                <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="3px" />
                    <Text color="gray.500">Loading contract details...</Text>
                </VStack>
            </Flex>
        );
    }

    return (
        <Container maxW="container.xl" p={{ base: 4, md: 6 }}>
            <VStack spacing={6} align="stretch">
                {/* HEADER */}
                <Flex justify="space-between" align={{ base: "start", md: "center" }}>
                    <VStack align="start" spacing={1}>
                        <Flex align="center" gap={2}>
                            <IconButton
                                icon={<ChevronLeftIcon />}
                                onClick={() => navigate(-1)}
                                aria-label="Go back"
                                variant="ghost"
                                size="sm"
                            />
                            <Heading size="lg" color="blue.600">
                                Edit AMC / CMC Contract
                            </Heading>
                        </Flex>
                        <Text color="gray.600" fontSize="sm">
                            Update assets for {contract?.contract_number}
                        </Text>
                    </VStack>

                    <Stat textAlign={{ base: "left", md: "right" }}>
                        <StatLabel color="gray.600">Selected Assets</StatLabel>
                        <StatNumber fontSize="2xl" color="blue.600">
                            {selectedAssets.length}
                        </StatNumber>
                        <StatHelpText>
                            {originalAssetCount} originally mapped
                        </StatHelpText>
                    </Stat>
                </Flex>

                {/* CONTRACT DETAILS CARD */}
                <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                    <CardHeader pb={3}>
                        <Heading size="md">Contract Information</Heading>
                    </CardHeader>
                    <Divider />
                    <CardBody>
                        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Contract Number</Text>
                                <Text fontWeight="bold" fontSize="lg">{contract?.contract_number}</Text>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Contract Type</Text>
                                <Badge
                                    colorScheme={contract?.contract_type === 'AMC' ? 'green' : 'blue'}
                                    fontSize="md"
                                    px={3}
                                    py={1}
                                >
                                    {contract?.contract_type}
                                </Badge>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Vendor</Text>
                                <Text fontWeight="medium">{contract?.vendor_name}</Text>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Status</Text>
                                <Badge
                                    colorScheme={
                                        contract?.status?.toLowerCase() === 'active' ? 'green' :
                                            contract?.status?.toLowerCase() === 'expired' ? 'red' : 'gray'
                                    }
                                    px={3}
                                    py={1}
                                >
                                    {contract?.status}
                                </Badge>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600">Start Date</Text>
                                <Flex align="center" gap={2}>
                                    <CalendarIcon color="gray.500" boxSize={3} />
                                    <Text>{formatDate(contract?.contract_start_date)}</Text>
                                </Flex>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600">End Date</Text>
                                <Flex align="center" gap={2}>
                                    <CalendarIcon color="gray.500" boxSize={3} />
                                    <Text>{formatDate(contract?.contract_end_date)}</Text>
                                </Flex>
                            </Box>
                        </SimpleGrid>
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
                            <Alert status="info" mb={4} borderRadius="md">
                                <AlertIcon />
                                <Box>
                                    <AlertTitle>Currently Selected Assets</AlertTitle>
                                    <AlertDescription fontSize="sm">
                                        Click on any tag to remove the asset from selection
                                    </AlertDescription>
                                </Box>
                            </Alert>

                            <Flex wrap="wrap" gap={3}>
                                {selectedAssetDetails.map(asset => (
                                    <Tag
                                        key={asset.asset_id}
                                        size="lg"
                                        borderRadius="full"
                                        variant="solid"
                                        colorScheme="blue"
                                        px={4}
                                        py={2}
                                        cursor="pointer"
                                        onClick={() => removeSelectedAsset(asset.asset_id)}
                                    >
                                        <TagLabel fontWeight="medium">
                                            {asset.asset_code} - {(asset.asset_name || "").substring(0, 25)}
                                            {(asset.asset_name || "").length > 25 ? '...' : ''}
                                        </TagLabel>
                                        <TagCloseButton />
                                    </Tag>
                                ))}
                            </Flex>
                        </CardBody>
                    </Card>
                )}

                {/* ASSET SELECTION CARD */}
                <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
                    <CardHeader pb={3}>
                        <VStack align="stretch" spacing={2}>
                            <Flex justify="space-between" align="center">
                                <Heading size="md">Select Assets</Heading>
                                <Badge colorScheme="green" px={3} py={1}>
                                    {selectedAssets.length} selected
                                </Badge>
                            </Flex>
                            <Text fontSize="sm" color="gray.600">
                                Check assets to include in this contract. Previously selected assets are pre-checked.
                            </Text>
                        </VStack>
                    </CardHeader>
                    <Divider />
                    <CardBody>
                        <VStack spacing={4} align="stretch">
                            {/* SEARCH BAR */}
                            <InputGroup>
                                <InputLeftElement pointerEvents="none">
                                    <SearchIcon color="gray.400" />
                                </InputLeftElement>
                                <Input
                                    placeholder="Search by asset code, name, serial number, or model..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    size="md"
                                />
                            </InputGroup>

                            {/* ASSETS TABLE */}
                            <Box
                                border="1px"
                                borderColor={borderColor}
                                borderRadius="md"
                                overflow="hidden"
                                maxH="500px"
                                overflowY="auto"
                            >
                                {filteredAssets.length === 0 ? (
                                    <Flex justify="center" align="center" h="200px">
                                        <VStack spacing={3}>
                                            <SearchIcon boxSize={8} color="gray.400" />
                                            <Text color="gray.500">No assets found</Text>
                                            <Text fontSize="sm" color="gray.400">
                                                {search ? "Try a different search term" : "No assets available"}
                                            </Text>
                                        </VStack>
                                    </Flex>
                                ) : (
                                    <Table size="md" variant="simple">
                                        <Thead position="sticky" top={0} bg="gray.50" zIndex={1}>
                                            <Tr>
                                                <Th w="60px">Select</Th>
                                                <Th>Asset Code</Th>
                                                <Th>Asset Name</Th>
                                                <Th>Serial Number</Th>
                                                <Th>Model</Th>
                                                <Th>Brand</Th>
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
                                                        <Text fontWeight="medium">{asset.asset_name}</Text>
                                                    </Td>
                                                    <Td>
                                                        <Text fontSize="sm">{asset.serial_number || "N/A"}</Text>
                                                    </Td>
                                                    <Td>
                                                        <Text fontSize="sm">{asset.model || "N/A"}</Text>
                                                    </Td>
                                                    <Td>
                                                        <Badge colorScheme="gray" fontSize="sm">
                                                            {asset.brand || "N/A"}
                                                        </Badge>
                                                    </Td>
                                                </Tr>
                                            ))}
                                        </Tbody>
                                    </Table>
                                )}
                            </Box>

                            {/* SELECTION SUMMARY */}
                            <Flex justify="space-between" align="center" pt={4} borderTop="1px" borderColor={borderColor}>
                                <Text color="gray.600" fontSize="sm">
                                    Showing {filteredAssets.length} of {assets.length} total assets
                                </Text>
                                <Text fontWeight="medium">
                                    <Text as="span" color="blue.600">{selectedAssets.length}</Text> assets selected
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
                                    leftIcon={<CheckIcon />}
                                    colorScheme="blue"
                                    onClick={handleUpdate}
                                    isLoading={saving}
                                    loadingText="Updating..."
                                    size="lg"
                                    px={8}
                                >
                                    Update Assets
                                </Button>
                            </HStack>
                        </Flex>

                        <Alert status="info" mt={4} borderRadius="md" fontSize="sm">
                            <AlertIcon />
                            <Box>
                                <Text fontWeight="medium">Important Note</Text>
                                <Text fontSize="sm">
                                    Updating assets will replace all previously mapped assets with the current selection.
                                    This action cannot be undone.
                                </Text>
                            </Box>
                        </Alert>
                    </CardBody>
                </Card>
            </VStack>
        </Container>
    );
};

export default EditAMCContract;
