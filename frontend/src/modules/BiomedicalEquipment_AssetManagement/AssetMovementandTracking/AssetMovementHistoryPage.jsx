import React, { useEffect, useState, useCallback, useRef } from "react";
import {
    Box,
    Heading,
    Card,
    CardBody,
    CardHeader,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Button,
    Badge,
    HStack,
    VStack,
    Text,
    Divider,
    Spinner,
    useDisclosure,
    Avatar,
    Icon,
    Flex,
    Grid,
    GridItem,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Tag,
    TagLabel,
    TagLeftIcon,
    Stack,
    InputGroup,
    InputLeftElement,
    Input,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalCloseButton,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Progress,
    useColorModeValue,
    useToast,
} from "@chakra-ui/react";
import {
    FiEye,
    FiClock,
    FiMapPin,
    FiCheckCircle,
    FiAlertTriangle,
    FiHome,
    FiLayers,
    FiGrid,
    FiBox,
    FiSearch,
    FiFilter,
    FiUser,
    FiPackage,
    FiTrendingUp,
    FiNavigation,
    FiChevronRight
} from "react-icons/fi";

import { assetMasterAPI, assetmovementandtrackingAPI } from "../../../utils/api";

const AssetMovementHistoryPage = () => {
    const toast = useToast();
    const isMounted = useRef(true);
    const { isOpen, onOpen, onClose } = useDisclosure();
    const [assets, setAssets] = useState([]);
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(false);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [stats, setStats] = useState({
        totalAssets: 0,
        activeAssets: 0,
    });

    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.700");
    const hoverBg = useColorModeValue("gray.50", "gray.700");

    /* ---------------- LOAD ASSET LIST ---------------- */
    const loadAssets = useCallback(async () => {
        setLoading(true);
        try {
            const res = await assetMasterAPI.getAll();
            if (!isMounted.current) return;
            const assetData = res?.data?.data || [];
            setAssets(assetData);
            setStats({
                totalAssets: assetData.length,
                activeAssets: assetData.filter(a => a.asset_status === "Active").length,
            });
        } catch {
            if (!isMounted.current) return;
            toast({
                title: "Failed to load assets",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            if (isMounted.current) setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        isMounted.current = true;
        loadAssets();
        return () => { isMounted.current = false; };
    }, [loadAssets]);

    /* ---------------- VIEW HISTORY ---------------- */
    const handleViewHistory = async (asset) => {
        setSelectedAsset(asset);
        setHistory([]);
        onOpen();

        setHistoryLoading(true);
        try {
            const res = await assetmovementandtrackingAPI.getAssetFullHistory(asset.asset_id);
            setHistory(res?.data?.data || []);
        } catch (error) {
            toast({
                title: "Failed to load history",
                description: error?.response?.data?.error || error?.message || "Please try again",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            setHistoryLoading(false);
        }
    };

    /* ---------------- FILTER ASSETS ---------------- */
    const filteredAssets = assets.filter(asset => {
        if (!searchQuery) return true;
        
        const query = searchQuery.toLowerCase();
        return (
            asset.asset_code?.toLowerCase().includes(query) ||
            asset.asset_name?.toLowerCase().includes(query) ||
            asset.building_name?.toLowerCase().includes(query) ||
            asset.category_name?.toLowerCase().includes(query)
        );
    });

    /* ---------------- GET LOCATION ICON ---------------- */
    const getLocationIcon = (locationLevel) => {
        switch(locationLevel) {
            case "BUILDING": return FiHome;
            case "FLOOR": return FiLayers;
            case "WARD": return FiGrid;
            case "ROOM": return FiBox;
            default: return FiMapPin;
        }
    };

    /* ---------------- GET STATUS COLOR ---------------- */
    const getStatusColor = (status) => {
        switch(status?.toLowerCase()) {
            case 'active': return 'green';
            case 'inactive': return 'gray';
            case 'maintenance': return 'orange';
            case 'retired': return 'red';
            default: return 'blue';
        }
    };

    return (
        <Box p={6} maxW="1400px" mx="auto" minH="100vh" bg="gray.50">
            <Stack spacing={6}>
                {/* Header Section */}
                <Box bg="white" p={6} borderRadius="xl" boxShadow="sm">
                    <Flex justify="space-between" align="center" mb={6}>
                        <HStack spacing={4}>
                            <Avatar icon={<FiClock />} bg="purple.500" color="white" size="lg" />
                            <Box>
                                <Heading size="xl" color="gray.800">Asset Movement History</Heading>
                                <Text color="gray.600" mt={1}>
                                    Track and monitor all asset movements and verifications
                                </Text>
                            </Box>
                        </HStack>
                        <Button
                            leftIcon={<FiFilter />}
                            variant="outline"
                            size="sm"
                            onClick={loadAssets}
                            isLoading={loading}
                        >
                            Refresh
                        </Button>
                    </Flex>

                    {/* Statistics Grid */}
                    <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
                        <GridItem>
                            <Card bg="blue.50" border="1px solid" borderColor="blue.100">
                                <CardBody>
                                    <Stat>
                                        <StatLabel color="blue.600">Total Assets</StatLabel>
                                        <StatNumber fontSize="2xl">{stats.totalAssets}</StatNumber>
                                        <StatHelpText>
                                            <Icon as={FiPackage} mr={1} />
                                            All registered assets
                                        </StatHelpText>
                                    </Stat>
                                </CardBody>
                            </Card>
                        </GridItem>
                        <GridItem>
                            <Card bg="green.50" border="1px solid" borderColor="green.100">
                                <CardBody>
                                    <Stat>
                                        <StatLabel color="green.600">Active Assets</StatLabel>
                                        <StatNumber fontSize="2xl">{stats.activeAssets}</StatNumber>
                                        <StatHelpText>
                                            <Icon as={FiCheckCircle} mr={1} />
                                            Currently in use
                                        </StatHelpText>
                                    </Stat>
                                </CardBody>
                            </Card>
                        </GridItem>
                    </Grid>
                </Box>

                {/* Main Content */}
                <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={6}>
                    {/* Asset List */}
                    <Card boxShadow="md" borderRadius="xl" bg={cardBg}>
                        <CardHeader borderBottom="1px" borderColor={borderColor}>
                            <Flex justify="space-between" align="center">
                                <Heading size="md">Asset List</Heading>
                                <InputGroup maxW="300px" size="sm">
                                    <InputLeftElement pointerEvents="none">
                                        <Icon as={FiSearch} color="gray.400" />
                                    </InputLeftElement>
                                    <Input
                                        placeholder="Search assets..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        borderRadius="full"
                                    />
                                </InputGroup>
                            </Flex>
                        </CardHeader>

                        <CardBody>
                            {loading ? (
                                <Flex justify="center" py={10}>
                                    <Spinner size="lg" color="blue.500" />
                                </Flex>
                            ) : filteredAssets.length === 0 ? (
                                <Alert status="info" borderRadius="lg">
                                    <AlertIcon />
                                    <Box>
                                        <AlertTitle>No assets found</AlertTitle>
                                        <AlertDescription>
                                            {searchQuery ? 'Try a different search term' : 'No assets available'}
                                        </AlertDescription>
                                    </Box>
                                </Alert>
                            ) : (
                                <Box overflowX="auto">
                                    <Table variant="simple">
                                        <Thead>
                                            <Tr bg="gray.50">
                                                <Th>Asset Details</Th>
                                                <Th>Location</Th>
                                                <Th>Status</Th>
                                                <Th textAlign="center">Actions</Th>
                                            </Tr>
                                        </Thead>
                                        <Tbody>
                                            {filteredAssets.map((asset) => (
                                                <Tr
                                                    key={asset.asset_id}
                                                    _hover={{ bg: hoverBg }}
                                                    transition="background 0.2s"
                                                >
                                                    <Td>
                                                        <Box>
                                                            <Text fontWeight="bold" fontSize="md">
                                                                {asset.asset_name}
                                                            </Text>
                                                            <Text fontSize="sm" color="gray.600">
                                                                {asset.asset_code}
                                                            </Text>
                                                            {asset.category_name && (
                                                                <Tag size="sm" colorScheme="blue" mt={1}>
                                                                    {asset.category_name}
                                                                </Tag>
                                                            )}
                                                        </Box>
                                                    </Td>
                                                    <Td>
                                                        <HStack spacing={2}>
                                                            <Icon as={FiMapPin} color="blue.500" />
                                                            <Box>
                                                                <Text fontSize="sm" fontWeight="medium">
                                                                    {asset.building_name}
                                                                </Text>
                                                                <Text fontSize="xs" color="gray.500">
                                                                    {asset.floor_name && `Floor: ${asset.floor_name}`}
                                                                    {asset.ward_name && ` • Ward: ${asset.ward_name}`}
                                                                    {asset.room_name && ` • Room: ${asset.room_name}`}
                                                                </Text>
                                                            </Box>
                                                        </HStack>
                                                    </Td>
                                                    <Td>
                                                        <Badge
                                                            colorScheme={getStatusColor(asset.asset_status)}
                                                            borderRadius="full"
                                                            px={3}
                                                            py={1}
                                                        >
                                                            {asset.asset_status || "Unknown"}
                                                        </Badge>
                                                    </Td>
                                                    <Td textAlign="center">
                                                        <Button
                                                            size="sm"
                                                            colorScheme="blue"
                                                            variant="outline"
                                                            leftIcon={<FiEye />}
                                                            onClick={() => handleViewHistory(asset)}
                                                            _hover={{ transform: 'translateY(-1px)' }}
                                                            transition="all 0.2s"
                                                        >
                                                            View History
                                                        </Button>
                                                    </Td>
                                                </Tr>
                                            ))}
                                        </Tbody>
                                    </Table>
                                </Box>
                            )}
                        </CardBody>
                    </Card>

                    {/* Quick Stats & Info */}
                    <Stack spacing={6}>
                        <Card boxShadow="md" borderRadius="xl" bg={cardBg}>
                            <CardHeader borderBottom="1px" borderColor={borderColor}>
                                <Heading size="md">Quick Stats</Heading>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={4} align="stretch">
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={1}>Active Rate</Text>
                                        <Progress
                                            value={stats.totalAssets > 0
                                                ? Math.min(100, (stats.activeAssets / stats.totalAssets) * 100)
                                                : 0}
                                            colorScheme="green"
                                            size="sm"
                                            borderRadius="full"
                                        />
                                        <Text fontSize="xs" color="gray.500" mt={1}>
                                            {stats.activeAssets} of {stats.totalAssets} assets active
                                        </Text>
                                    </Box>
                                    <Divider />
                                    <Box>
                                        <Text fontSize="sm" color="gray.600" mb={2}>Asset Breakdown</Text>
                                        <Grid templateColumns="repeat(2, 1fr)" gap={3}>
                                            <Box p={3} bg="blue.50" borderRadius="lg">
                                                <Text fontSize="sm" fontWeight="bold" color="blue.600">Total</Text>
                                                <Text fontSize="lg" fontWeight="bold">{stats.totalAssets}</Text>
                                            </Box>
                                            <Box p={3} bg="green.50" borderRadius="lg">
                                                <Text fontSize="sm" fontWeight="bold" color="green.600">Active</Text>
                                                <Text fontSize="lg" fontWeight="bold">{stats.activeAssets}</Text>
                                            </Box>
                                        </Grid>
                                    </Box>
                                </VStack>
                            </CardBody>
                        </Card>

                        <Card boxShadow="md" borderRadius="xl" bg={cardBg}>
                            <CardHeader borderBottom="1px" borderColor={borderColor}>
                                <Heading size="md">Recent Activity</Heading>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={3} align="stretch">
                                    {assets.slice(0, 3).map((asset) => (
                                        <Box
                                            key={asset.asset_id}
                                            p={3}
                                            border="1px solid"
                                            borderColor={borderColor}
                                            borderRadius="lg"
                                            _hover={{ bg: hoverBg }}
                                            cursor="pointer"
                                            onClick={() => handleViewHistory(asset)}
                                        >
                                            <Flex justify="space-between" align="start">
                                                <Box>
                                                    <Text fontWeight="medium" fontSize="sm">
                                                        {asset.asset_name}
                                                    </Text>
                                                    <Text fontSize="xs" color="gray.500">
                                                        {asset.asset_code}
                                                    </Text>
                                                </Box>
                                                <Icon as={FiChevronRight} color="gray.400" />
                                            </Flex>
                                            <Text fontSize="xs" color="gray.600" mt={2}>
                                                <Icon as={FiMapPin} mr={1} />
                                                {asset.building_name}
                                            </Text>
                                        </Box>
                                    ))}
                                </VStack>
                            </CardBody>
                        </Card>
                    </Stack>
                </Grid>
            </Stack>

            {/* History Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="4xl">
                <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(2px)" />
                <ModalContent borderRadius="2xl" overflow="hidden">
                    <ModalHeader bg="purple.50" borderBottom="1px solid" borderColor="purple.100">
                        <HStack spacing={3}>
                            <Avatar icon={<FiClock />} bg="purple.500" color="white" size="sm" />
                            <Box>
                                <Heading size="lg">
                                    {selectedAsset?.asset_name} History
                                </Heading>
                                <Text color="gray.600" fontSize="sm">
                                    {selectedAsset?.asset_code} • Complete movement and verification log
                                </Text>
                            </Box>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />

                    <ModalBody p={6}>
                        {historyLoading ? (
                            <Flex justify="center" py={10}>
                                <Spinner size="lg" color="purple.500" />
                            </Flex>
                        ) : history.length === 0 ? (
                            <Alert status="info" borderRadius="lg">
                                <AlertIcon />
                                <Box>
                                    <AlertTitle>No history found</AlertTitle>
                                    <AlertDescription>
                                        This asset has no recorded movements or verifications yet.
                                    </AlertDescription>
                                </Box>
                            </Alert>
                        ) : (
                            <VStack spacing={4} align="stretch">
                                {/* Timeline Header */}
                                <Box p={4} bg="gray.50" borderRadius="lg">
                                    <HStack justify="space-between">
                                        <Text fontWeight="bold">Timeline</Text>
                                        <Badge colorScheme="purple">
                                            {history.length} events
                                        </Badge>
                                    </HStack>
                                </Box>

                                {/* Timeline Events */}
                                {history.map((h, index) => (
                                    <Box
                                        key={h.event_id}
                                        position="relative"
                                        pl={8}
                                        _before={{
                                            content: '""',
                                            position: "absolute",
                                            left: "15px",
                                            top: 0,
                                            bottom: 0,
                                            width: "2px",
                                            bg: index === history.length - 1 ? "transparent" : "gray.200",
                                        }}
                                    >
                                        <Box
                                            position="absolute"
                                            left={0}
                                            top={2}
                                            w="30px"
                                            h="30px"
                                            borderRadius="full"
                                            bg={
                                                h.event_type === "VERIFICATION"
                                                    ? h.verification_status === "VERIFIED"
                                                        ? "green.100"
                                                        : "red.100"
                                                    : "blue.100"
                                            }
                                            border="2px solid white"
                                            display="flex"
                                            alignItems="center"
                                            justifyContent="center"
                                            zIndex={1}
                                        >
                                            <Icon
                                                as={
                                                    h.event_type === "VERIFICATION"
                                                        ? h.verification_status === "VERIFIED"
                                                            ? FiCheckCircle
                                                            : FiAlertTriangle
                                                        : FiNavigation
                                                }
                                                color={
                                                    h.event_type === "VERIFICATION"
                                                        ? h.verification_status === "VERIFIED"
                                                            ? "green.500"
                                                            : "red.500"
                                                        : "blue.500"
                                                }
                                                fontSize="sm"
                                            />
                                        </Box>

                                        <Card
                                            ml={2}
                                            border="1px solid"
                                            borderColor={borderColor}
                                            borderRadius="lg"
                                            _hover={{ transform: 'translateX(4px)', boxShadow: 'md' }}
                                            transition="all 0.2s"
                                        >
                                            <CardBody>
                                                <Flex justify="space-between" align="start" mb={3}>
                                                    <Box>
                                                        <HStack spacing={2} mb={1} flexWrap="wrap">
                                                            <Tag
                                                                size="sm"
                                                                colorScheme={
                                                                    h.event_type === "VERIFICATION"
                                                                        ? h.verification_status === "VERIFIED"
                                                                            ? "green"
                                                                            : "red"
                                                                        : "blue"
                                                                }
                                                                borderRadius="full"
                                                            >
                                                                {h.event_type}
                                                            </Tag>
                                                            {h.movement_type && (
                                                                <Badge colorScheme={h.movement_type === "PERMANENT" ? "red" : "orange"} variant="subtle">
                                                                    {h.movement_type}
                                                                </Badge>
                                                            )}
                                                            {h.verification_status && (
                                                                <Badge
                                                                    colorScheme={
                                                                        h.verification_status === "VERIFIED"
                                                                            ? "green"
                                                                            : "red"
                                                                    }
                                                                    variant="subtle"
                                                                >
                                                                    {h.verification_status}
                                                                </Badge>
                                                            )}
                                                        </HStack>
                                                        <HStack spacing={2} color="gray.600" fontSize="sm">
                                                            <Icon as={FiClock} />
                                                            <Text>
                                                                {new Date(h.event_date).toLocaleString()}
                                                            </Text>
                                                        </HStack>
                                                    </Box>
                                                    {h.location_level && (
                                                        <Tag size="sm" variant="outline">
                                                            <TagLeftIcon as={getLocationIcon(h.location_level)} />
                                                            <TagLabel>{h.location_level}</TagLabel>
                                                        </Tag>
                                                    )}
                                                </Flex>

                                                <VStack align="stretch" spacing={2}>
                                                    <HStack spacing={2}>
                                                        <Icon as={FiMapPin} color="blue.500" />
                                                        <Box>
                                                            <Text fontSize="sm" fontWeight="medium">
                                                                Location
                                                            </Text>
                                                            <Text fontSize="sm" color="gray.600">
                                                                {h.building_name}
                                                                {h.floor_name && ` → ${h.floor_name}`}
                                                                {h.ward_name && ` → ${h.ward_name}`}
                                                                {h.room_name && ` → ${h.room_name}`}
                                                            </Text>
                                                        </Box>
                                                    </HStack>

                                                    {h.mismatch_reason && (
                                                        <Alert status="warning" size="sm" borderRadius="md">
                                                            <AlertIcon />
                                                            <Box fontSize="sm">
                                                                <AlertTitle>Mismatch Reason</AlertTitle>
                                                                <AlertDescription>{h.mismatch_reason}</AlertDescription>
                                                            </Box>
                                                        </Alert>
                                                    )}

                                                    {h.remarks && (
                                                        <Box>
                                                            <Text fontSize="sm" fontWeight="medium" mb={1}>
                                                                Remarks
                                                            </Text>
                                                            <Text fontSize="sm" color="gray.600" p={2} bg="gray.50" borderRadius="md">
                                                                {h.remarks}
                                                            </Text>
                                                        </Box>
                                                    )}

                                                    {h.transferred_by && (
                                                        <HStack spacing={2} fontSize="sm" color="gray.500">
                                                            <Icon as={FiUser} />
                                                            <Text>By: {h.transferred_by}</Text>
                                                        </HStack>
                                                    )}
                                                </VStack>
                                            </CardBody>
                                        </Card>
                                    </Box>
                                ))}
                            </VStack>
                        )}
                    </ModalBody>
                </ModalContent>
            </Modal>
        </Box>
    );
};

export default AssetMovementHistoryPage;