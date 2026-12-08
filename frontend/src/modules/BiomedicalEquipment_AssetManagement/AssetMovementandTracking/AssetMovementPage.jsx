import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
    Box,
    Heading,
    Card,
    CardBody,
    CardHeader,
    HStack,
    VStack,
    Text,
    SimpleGrid,
    FormControl,
    FormLabel,
    Icon,
    Radio,
    RadioGroup,
    useToast,
    Textarea,
    Button,
    Stack,
    Divider,
    Spinner,
    Tag,
    TagLabel,
    TagLeftIcon,
    Alert,
    AlertIcon,
    Grid,
    GridItem,
    Flex,
    Badge,
    Avatar,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    Collapse,
    IconButton,
    Tooltip,
    Progress
} from "@chakra-ui/react";
import ReactSelect from "react-select";
import {
    FiMapPin,
    FiPackage,
    FiMove,
    FiInfo,
    FiHome,
    FiLayers,
    FiGrid,
    FiBox,
    FiChevronRight,
    FiChevronDown,
    FiRefreshCw,
    FiCheckCircle,
    FiAlertCircle
} from "react-icons/fi";
import {
    assetMasterAPI,
    buildingMasterAPI,
    floorMasterAPI,
    wardMasterAPI,
    roomMasterAPI,
    assetmovementandtrackingAPI
} from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const AssetMovementPage = () => {
    const toast = useToast();
    const { user } = useAuth();
    const [assetsLoading, setAssetsLoading] = useState(false);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [isTransferring, setIsTransferring] = useState(false);
    const isMounted = useRef(true);

    /* ---------------- STATE ---------------- */
    const [assets, setAssets] = useState([]);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [assetDetails, setAssetDetails] = useState(null);

    const [buildings, setBuildings] = useState([]);
    const [floors, setFloors] = useState([]);
    const [wards, setWards] = useState([]);
    const [rooms, setRooms] = useState([]);

    const [selectedAsset, setSelectedAsset] = useState(null);
    const [showAssetDetails, setShowAssetDetails] = useState(false);

    const [locationFormData, setLocationFormData] = useState({
        location_level: "",
        building_id: "",
        floor_id: "",
        floor_code: "",
        ward_id: "",
        ward_code: "",
        room_id: "",
        room_in_floor: "floor",
    });

    const [transferData, setTransferData] = useState({
        movement_type: "PERMANENT",
        reason: "",
    });

    const hospital_id = user?.hospital_id || null;

    const customSelectStyles = {
        control: (provided, state) => ({
            ...provided,
            borderColor: state.isFocused ? "#3182CE" : "#E5E5E5",
            borderWidth: "2px",
            borderRadius: "8px",
            minHeight: "44px",
            backgroundColor: "white",
            boxShadow: state.isFocused ? "0 0 0 3px rgba(66, 153, 225, 0.16)" : "none",
            "&:hover": {
                borderColor: "#3182CE",
            },
        }),
        menu: (provided) => ({
            ...provided,
            zIndex: 9999,
            borderRadius: "8px",
            boxShadow: "0 10px 40px rgba(0,0,0,0.1)",
            border: "1px solid #E5E5E5",
        }),
        menuPortal: (provided) => ({
            ...provided,
            zIndex: 9999,
        }),
        option: (provided, state) => ({
            ...provided,
            backgroundColor: state.isSelected ? "#3182CE" : state.isFocused ? "#EBF8FF" : "white",
            color: state.isSelected ? "white" : "#2D3748",
            padding: "12px 16px",
            fontSize: "14px",
            "&:active": {
                backgroundColor: "#2C5282",
            },
        }),
        placeholder: (provided) => ({
            ...provided,
            color: "#A0AEC0",
            fontSize: "14px",
        }),
        indicatorSeparator: () => ({ display: "none" }),
        dropdownIndicator: (provided) => ({
            ...provided,
            color: "#718096",
            "&:hover": {
                color: "#4A5568",
            },
        }),
    };

    const loadAssets = useCallback(async () => {
        setAssetsLoading(true);
        try {
            const res = await assetMasterAPI.getAll();
            if (!isMounted.current) return;
            setAssets(res?.data?.data || []);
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
            if (isMounted.current) setAssetsLoading(false);
        }
    }, [toast]);

    // load assets and master data
    useEffect(() => {
        isMounted.current = true;
        loadAssets();
        fetchBuildings();
        return () => { isMounted.current = false; };
    }, [loadAssets]);

    const assetOptions = useMemo(
        () =>
            assets.map((a) => ({
                value: a.asset_id,
                label: `${a.asset_name || 'Unnamed Asset'} • ${a.asset_code}`,
                subLabel: a.asset_type || 'General Asset',
                rawData: a,
            })),
        [assets]
    );
    // Fetch current location and detailed asset info when an asset is selected
    const fetchAssetDetails = async (assetId) => {
        setDetailsLoading(true);
        try {
            const [locationRes, assetRes] = await Promise.all([
                assetMasterAPI.getAssetLocation(assetId),
                assetMasterAPI.getAssetById(assetId),
            ]);
            if (!isMounted.current) return;
            if (locationRes?.data?.success) {
                setCurrentLocation(locationRes.data.location);
            }
            if (assetRes?.data?.success) {
                setAssetDetails(assetRes.data.asset);
                setShowAssetDetails(true);
            }
        } catch (error) {
            if (!isMounted.current) return;
            toast({
                title: "Failed to load asset details",
                description: error?.response?.data?.error || error?.message || "Please try again",
                status: "error",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            if (isMounted.current) setDetailsLoading(false);
        }
    };
    // Fetch master data for buildings, floors, wards, and rooms
    const fetchBuildings = async () => {
        try {
            const res = await buildingMasterAPI.getAllBuildings(hospital_id);
            const data = res?.data?.buildings || [];
            setBuildings(data);
        } catch {
            // ignore
        }
    };

    const fetchFloorsByBuilding = async (buildingId) => {
        setFloors([]);
        setWards([]);
        setRooms([]);

        try {
            const res = await floorMasterAPI.getFloorsByBuildingId(buildingId);
            setFloors(res?.data || []);
        } catch {
            // ignore
        }
    };

    const fetchWardsByFloor = async (floorId) => {
        setWards([]);
        setRooms([]);

        try {
            const res = await wardMasterAPI.getWardsByFloorId(floorId);
            setWards(res?.data || []);
        } catch {
            // ignore
        }
    };

    const fetchRoomsByWard = async (wardCode) => {
        setRooms([]);

        try {
            const res = await roomMasterAPI.getRoomsByWardCode(wardCode);
            setRooms(res?.data || []);
        } catch {
            // ignore
        }
    };

    const fetchRoomsByFloorCode = async (floorCode) => {
        setRooms([]);

        try {
            const res = await roomMasterAPI.getRoomsByFloorCode(floorCode);
            setRooms(res?.data || []);
        } catch {
            // ignore
        }
    };

    const handleAssetSelect = (option) => {
        setSelectedAsset(option);
        setCurrentLocation(null);
        setAssetDetails(null);
        setShowAssetDetails(false);
        resetLocationForm();

        if (option?.value) {
            fetchAssetDetails(option.value);
        }
    };

    const resetLocationForm = () => {
        setLocationFormData({
            location_level: "",
            building_id: "",
            floor_id: "",
            floor_code: "",
            ward_id: "",
            ward_code: "",
            room_id: "",
            room_in_floor: "floor",
        });
        setFloors([]);
        setWards([]);
        setRooms([]);
    };
    const handleTransferAsset = async () => {
    
        if (!selectedAsset) {
            toast({
                title: "Please select an asset",
                status: "warning",
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        if (!transferData.reason.trim()) {
            toast({
                title: "Please provide a reason",
                status: "warning",
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        setIsTransferring(true);

        try {
            const payload = {
                asset_id: selectedAsset.value,
                new_location: {
                    location_level: locationFormData.location_level,
                    building_id: locationFormData.building_id,
                    floor_id: locationFormData.floor_id || null,
                    ward_id: locationFormData.ward_id || null,
                    room_id: locationFormData.room_id || null,
                },
                movement_type: transferData.movement_type,
                reason: transferData.reason.trim(),
            };

           
            const res = await assetmovementandtrackingAPI.transferAssetLocation(payload);

            if (!res?.data?.success) {
                throw new Error(res?.data?.error || "Transfer failed");
            }

            toast({
                title: "Asset transferred successfully",
                description: `${selectedAsset.rawData?.asset_name} has been moved`,
                status: "success",
                duration: 4000,
                isClosable: true,
                position: "top-right",
            });
            setSelectedAsset(null);
            setCurrentLocation(null);
            setAssetDetails(null);
            setShowAssetDetails(false);

            resetLocationForm();

            setTransferData({
                movement_type: "PERMANENT",
                reason: "",
            });

        } catch (error) {
            toast({
                title: "Transfer failed",
                description:
                    error?.response?.data?.error ||
                    error?.message ||
                    "Something went wrong. Please try again.",
                status: "error",
                duration: 4000,
                isClosable: true,
                position: "top-right",
            });
        } finally {
            setIsTransferring(false);
        }
    };


    const isFormValid = () => {
        if (!selectedAsset) return false;
        if (!locationFormData.location_level) return false;
        if (!locationFormData.building_id) return false;
        if (!transferData.reason.trim()) return false;

        // Additional validation based on location level
        if (locationFormData.location_level === "FLOOR" && !locationFormData.floor_id) return false;
        if (locationFormData.location_level === "WARD" && !locationFormData.ward_id) return false;
        if (locationFormData.location_level === "ROOM" && !locationFormData.room_id) return false;

        return true;
    };

    const getLocationPath = () => {
        const path = [];
        if (locationFormData.building_id) {
            const building = buildings.find(b => b.building_id === locationFormData.building_id);
            if (building) path.push(building.building_name);
        }
        if (locationFormData.floor_id) {
            const floor = floors.find(f => f.floor_id === locationFormData.floor_id);
            if (floor) path.push(floor.floor_name);
        }
        if (locationFormData.ward_id) {
            const ward = wards.find(w => w.ward_id === locationFormData.ward_id);
            if (ward) path.push(ward.ward_name);
        }
        if (locationFormData.room_id) {
            const room = rooms.find(r => r.room_id === locationFormData.room_id);
            if (room) path.push(room.room_name);
        }
        return path.join(" → ");
    };

    /* ---------------- UI ---------------- */
    return (
        <Box p={6} maxW="1400px" mx="auto" minH="100vh" bg="gray.50">
            <Stack spacing={8}>
                {/* Header */}
                <Box bg="white" p={6} borderRadius="lg" boxShadow="sm">
                    <Flex justify="space-between" align="center" mb={4}>
                        <HStack spacing={4}>
                            <Avatar icon={<FiMove />} bg="blue.500" color="white" />
                            <Box>
                                <Heading size="xl">Asset Movement</Heading>
                                <Text color="gray.600" mt={1}>
                                    Transfer assets between locations with detailed tracking
                                </Text>
                            </Box>
                        </HStack>
                        <Tooltip label="Refresh assets list">
                            <IconButton
                                icon={<FiRefreshCw />}
                                onClick={loadAssets}
                                isLoading={assetsLoading}
                                aria-label="Refresh"
                            />
                        </Tooltip>
                    </Flex>

                    <Progress
                        value={
                            (selectedAsset ? 25 : 0) +
                            (currentLocation ? 25 : 0) +
                            (locationFormData.building_id ? 25 : 0) +
                            (isFormValid() ? 25 : 0)
                        }
                        size="sm"
                        colorScheme="blue"
                        borderRadius="full"
                        mb={2}
                    />
                    <Flex justify="space-between" fontSize="sm" color="gray.600">
                        <Text>1. Select Asset</Text>
                        <Text>2. Current Location</Text>
                        <Text>3. New Location</Text>
                        <Text>4. Confirm Transfer</Text>
                    </Flex>
                </Box>

                {/* Main Content Grid */}
                <Grid templateColumns={{ base: "1fr", lg: "1fr 1fr" }} gap={6}>
                    {/* Left Column - Asset & Current Location */}
                    <Stack spacing={6}>
                        {/* Step 1: Asset Selection */}
                        <Card boxShadow="md" borderRadius="xl">
                            <CardHeader bg="white" borderBottom="1px" borderColor="gray.100" pb={3}>
                                <Flex align="center" justify="space-between">
                                    <HStack>
                                        <Tag colorScheme="blue" size="lg" borderRadius="full">1</Tag>
                                        <Heading size="md">Select Asset to Move</Heading>
                                    </HStack>
                                    {selectedAsset && (
                                        <Badge colorScheme="green" fontSize="xs">
                                            SELECTED
                                        </Badge>
                                    )}
                                </Flex>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={4} align="stretch">
                                    <FormControl>
                                        <FormLabel fontWeight="semibold" color="gray.700">
                                            Search Asset by Name or Code
                                        </FormLabel>
                                        <Box position="relative" zIndex={10}>
                                            <ReactSelect
                                                styles={customSelectStyles}
                                                options={assetOptions}
                                                value={selectedAsset}
                                                isClearable
                                                placeholder="Type to search (name or code)..."
                                                isLoading={assetsLoading}
                                                onChange={handleAssetSelect}
                                                menuPortalTarget={document.body}
                                                menuPosition="fixed"
                                                formatOptionLabel={({ label, subLabel }) => (
                                                    <Box>
                                                        <Text fontWeight="medium">{label}</Text>
                                                        <Text fontSize="sm" color="gray.600">{subLabel}</Text>
                                                    </Box>
                                                )}
                                            />
                                        </Box>
                                    </FormControl>

                                    {/* Asset Details Card */}
                                    {detailsLoading ? (
                                        <Flex justify="center" py={4}>
                                            <Spinner size="md" color="blue.500" />
                                        </Flex>
                                    ) : assetDetails ? (
                                        <Collapse in={showAssetDetails} animateOpacity>
                                            <Box
                                                border="2px solid"
                                                borderColor="blue.100"
                                                borderRadius="lg"
                                                p={4}
                                                bg="blue.50"
                                            >
                                                <Flex justify="space-between" align="center" mb={3}>
                                                    <HStack>
                                                        <Avatar icon={<FiPackage />} size="sm" bg="blue.500" />
                                                        <Box>
                                                            <Text fontWeight="bold" fontSize="lg">
                                                                {assetDetails.asset_name}
                                                            </Text>
                                                            <Text fontSize="sm" color="gray.600">
                                                                {assetDetails.asset_code}
                                                            </Text>
                                                        </Box>
                                                    </HStack>
                                                    <Badge colorScheme={assetDetails.asset_status === 'Active' ? 'green' : 'orange'}>
                                                        {assetDetails.asset_status}
                                                    </Badge>
                                                </Flex>

                                                <SimpleGrid columns={2} spacing={3} mt={3}>
                                                    <Box>
                                                        <Text fontSize="xs" color="gray.500">Type</Text>
                                                        <Text fontWeight="medium">{assetDetails.asset_type || 'N/A'}</Text>
                                                    </Box>
                                                    <Box>
                                                        <Text fontSize="xs" color="gray.500">Category</Text>
                                                        <Text fontWeight="medium">{assetDetails.category || 'N/A'}</Text>
                                                    </Box>
                                                    <Box>
                                                        <Text fontSize="xs" color="gray.500">Serial No.</Text>
                                                        <Text fontWeight="medium" fontFamily="mono">{assetDetails.serial_number || 'N/A'}</Text>
                                                    </Box>
                                                    <Box>
                                                        <Text fontSize="xs" color="gray.500">Value</Text>
                                                        <Text fontWeight="medium">{assetDetails.value || 'N/A'}</Text>
                                                    </Box>
                                                </SimpleGrid>
                                            </Box>
                                        </Collapse>
                                    ) : null}
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Step 2: Current Location */}
                        {currentLocation && (
                            <Card boxShadow="md" borderRadius="xl">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.100" pb={3}>
                                    <HStack>
                                        <Tag colorScheme="green" size="lg" borderRadius="full">2</Tag>
                                        <Heading size="md">Current Location</Heading>
                                    </HStack>
                                </CardHeader>
                                <CardBody>
                                    <Box p={4} bg="gray.50" borderRadius="lg">
                                        <HStack mb={4}>
                                            <Icon as={FiMapPin} color="green.500" />
                                            <Text fontWeight="bold">Location Details</Text>
                                        </HStack>

                                        <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                                            <Box>
                                                <Text fontSize="xs" color="gray.500" textTransform="uppercase">Building</Text>
                                                <Flex align="center" mt={1}>
                                                    <Icon as={FiHome} mr={2} color="blue.500" />
                                                    <Text fontWeight="semibold">{currentLocation.building_name}</Text>
                                                </Flex>
                                            </Box>
                                            {currentLocation.floor_name && (
                                                <Box>
                                                    <Text fontSize="xs" color="gray.500" textTransform="uppercase">Floor</Text>
                                                    <Flex align="center" mt={1}>
                                                        <Icon as={FiLayers} mr={2} color="blue.500" />
                                                        <Text fontWeight="semibold">{currentLocation.floor_name}</Text>
                                                    </Flex>
                                                </Box>
                                            )}
                                            {currentLocation.ward_name && (
                                                <Box>
                                                    <Text fontSize="xs" color="gray.500" textTransform="uppercase">Ward</Text>
                                                    <Flex align="center" mt={1}>
                                                        <Icon as={FiGrid} mr={2} color="blue.500" />
                                                        <Text fontWeight="semibold">{currentLocation.ward_name}</Text>
                                                    </Flex>
                                                </Box>
                                            )}
                                            {currentLocation.room_name && (
                                                <Box>
                                                    <Text fontSize="xs" color="gray.500" textTransform="uppercase">Room</Text>
                                                    <Flex align="center" mt={1}>
                                                        <Icon as={FiBox} mr={2} color="blue.500" />
                                                        <Text fontWeight="semibold">{currentLocation.room_name}</Text>
                                                    </Flex>
                                                </Box>
                                            )}
                                        </Grid>

                                        <Box mt={4} p={3} bg="white" borderRadius="md">
                                            <Text fontSize="sm" color="gray.600">
                                                <strong>Full Path:</strong> {currentLocation.building_name}
                                                {currentLocation.floor_name && ` → ${currentLocation.floor_name}`}
                                                {currentLocation.ward_name && ` → ${currentLocation.ward_name}`}
                                                {currentLocation.room_name && ` → ${currentLocation.room_name}`}
                                            </Text>
                                        </Box>
                                    </Box>
                                </CardBody>
                            </Card>
                        )}
                    </Stack>

                    {/* Right Column - New Location & Transfer */}
                    <Stack spacing={6}>
                        {/* Step 3: New Location */}
                        <Card
                            boxShadow="md"
                            borderRadius="xl"
                            opacity={!currentLocation ? 0.5 : 1}
                            pointerEvents={!currentLocation ? "none" : "auto"}
                        >
                            <CardHeader bg="white" borderBottom="1px" borderColor="gray.100" pb={3}>
                                <Flex align="center" justify="space-between">
                                    <HStack>
                                        <Tag colorScheme="orange" size="lg" borderRadius="full">3</Tag>
                                        <Heading size="md">Select New Location</Heading>
                                    </HStack>
                                    {getLocationPath() && (
                                        <Badge colorScheme="orange" fontSize="xs">
                                            {getLocationPath()}
                                        </Badge>
                                    )}
                                </Flex>
                            </CardHeader>
                            <CardBody>
                                <Stack spacing={6}>
                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                        {/* Location Level */}
                                        <FormControl>
                                            <FormLabel fontWeight="semibold" color="gray.700">
                                                <HStack>
                                                    <Icon as={FiLayers} />
                                                    <Text>Location Level</Text>
                                                </HStack>
                                            </FormLabel>
                                            <Box position="relative" zIndex={9}>
                                                <ReactSelect
                                                    styles={customSelectStyles}
                                                    value={locationFormData.location_level ? {
                                                        value: locationFormData.location_level,
                                                        label: locationFormData.location_level.charAt(0).toUpperCase() +
                                                            locationFormData.location_level.slice(1).toLowerCase()
                                                    } : null}
                                                    options={[
                                                        { value: "BUILDING", label: "Building" },
                                                        { value: "FLOOR", label: "Floor" },
                                                        { value: "WARD", label: "Ward" },
                                                        { value: "ROOM", label: "Room" },
                                                    ]}
                                                    placeholder="Select level..."
                                                    onChange={(opt) => {
                                                        resetLocationForm();
                                                        setLocationFormData(prev => ({
                                                            ...prev,
                                                            location_level: opt?.value || ""
                                                        }));
                                                    }}
                                                    menuPortalTarget={document.body}
                                                    menuPosition="fixed"
                                                />
                                            </Box>
                                        </FormControl>

                                        {/* Building */}
                                        <FormControl>
                                            <FormLabel fontWeight="semibold" color="gray.700">
                                                <HStack>
                                                    <Icon as={FiHome} />
                                                    <Text>Building</Text>
                                                </HStack>
                                            </FormLabel>
                                            <Box position="relative" zIndex={8}>
                                                <ReactSelect
                                                    styles={customSelectStyles}
                                                    isDisabled={!locationFormData.location_level}
                                                    value={buildings.find(b => b.building_id === locationFormData.building_id) ? {
                                                        value: locationFormData.building_id,
                                                        label: buildings.find(b => b.building_id === locationFormData.building_id)?.building_name
                                                    } : null}
                                                    options={buildings.map(b => ({
                                                        value: b.building_id,
                                                        label: b.building_name,
                                                    }))}
                                                    placeholder="Select building..."
                                                    onChange={(opt) => {
                                                        setLocationFormData(prev => ({
                                                            ...prev,
                                                            building_id: opt?.value || "",
                                                            floor_id: "",
                                                            floor_code: "",
                                                            ward_id: "",
                                                            ward_code: "",
                                                            room_id: "",
                                                        }));
                                                        setFloors([]);
                                                        setWards([]);
                                                        setRooms([]);
                                                        if (opt?.value) fetchFloorsByBuilding(opt.value);
                                                    }}
                                                    menuPortalTarget={document.body}
                                                    menuPosition="fixed"
                                                />
                                            </Box>
                                        </FormControl>
                                    </SimpleGrid>

                                    {/* Conditional Fields */}
                                    <Stack spacing={4}>
                                        {["FLOOR", "WARD", "ROOM"].includes(locationFormData.location_level) && (
                                            <FormControl isDisabled={!locationFormData.building_id}>
                                                <FormLabel fontWeight="semibold" color="gray.700">
                                                    <HStack>
                                                        <Icon as={FiLayers} />
                                                        <Text>Floor</Text>
                                                    </HStack>
                                                </FormLabel>
                                                <Box position="relative" zIndex={7}>
                                                    <ReactSelect
                                                        styles={customSelectStyles}
                                                        value={floors.find(f => f.floor_id === locationFormData.floor_id) ? {
                                                            value: locationFormData.floor_id,
                                                            label: floors.find(f => f.floor_id === locationFormData.floor_id)?.floor_name
                                                        } : null}
                                                        options={floors.map(f => ({
                                                            value: f.floor_id,
                                                            label: f.floor_name,
                                                            code: f.floor_code,
                                                        }))}
                                                        placeholder={floors.length ? "Select floor..." : "No floors available"}
                                                        onChange={(opt) => {
                                                            setLocationFormData(prev => ({
                                                                ...prev,
                                                                floor_id: opt?.value || "",
                                                                floor_code: opt?.code || "",
                                                                ward_id: "",
                                                                ward_code: "",
                                                                room_id: "",
                                                            }));
                                                            setWards([]);
                                                            setRooms([]);

                                                            if (locationFormData.location_level === "ROOM" &&
                                                                locationFormData.room_in_floor === "floor" &&
                                                                opt?.code) {
                                                                fetchRoomsByFloorCode(opt.code);
                                                            } else if (opt?.value) {
                                                                fetchWardsByFloor(opt.value);
                                                            }
                                                        }}
                                                        menuPortalTarget={document.body}
                                                        menuPosition="fixed"
                                                    />
                                                </Box>
                                            </FormControl>
                                        )}

                                        {/* Room Type Selection */}
                                        {locationFormData.location_level === "ROOM" && (
                                            <Box p={4} border="1px dashed" borderColor="gray.200" borderRadius="lg">
                                                <FormLabel fontWeight="semibold" color="gray.700" mb={3}>
                                                    Room Location Type
                                                </FormLabel>
                                                <RadioGroup
                                                    value={locationFormData.room_in_floor}
                                                    onChange={(v) => {
                                                        setLocationFormData(prev => ({
                                                            ...prev,
                                                            room_in_floor: v,
                                                            ward_id: "",
                                                            ward_code: "",
                                                            room_id: "",
                                                        }));
                                                        setRooms([]);

                                                        if (v === "floor" && locationFormData.floor_code) {
                                                            fetchRoomsByFloorCode(locationFormData.floor_code);
                                                        } else if (v === "ward" && locationFormData.floor_id) {
                                                            fetchWardsByFloor(locationFormData.floor_id);
                                                        }
                                                    }}
                                                >
                                                    <Stack spacing={3}>
                                                        <Radio value="floor" size="lg">
                                                            <Box>
                                                                <Text fontWeight="medium">Room in Floor</Text>
                                                                <Text fontSize="sm" color="gray.600">Direct room on the floor</Text>
                                                            </Box>
                                                        </Radio>
                                                        <Radio value="ward" size="lg">
                                                            <Box>
                                                                <Text fontWeight="medium">Room in Ward</Text>
                                                                <Text fontSize="sm" color="gray.600">Room within a ward</Text>
                                                            </Box>
                                                        </Radio>
                                                    </Stack>
                                                </RadioGroup>
                                            </Box>
                                        )}

                                        {/* Ward Selection */}
                                        {(locationFormData.location_level === "WARD" ||
                                            (locationFormData.location_level === "ROOM" &&
                                                locationFormData.room_in_floor === "ward")) && (
                                                <FormControl isDisabled={!locationFormData.floor_id}>
                                                    <FormLabel fontWeight="semibold" color="gray.700">
                                                        <HStack>
                                                            <Icon as={FiGrid} />
                                                            <Text>Ward</Text>
                                                        </HStack>
                                                    </FormLabel>
                                                    <Box position="relative" zIndex={6}>
                                                        <ReactSelect
                                                            styles={customSelectStyles}
                                                            value={wards.find(w => w.ward_id === locationFormData.ward_id) ? {
                                                                value: locationFormData.ward_id,
                                                                label: wards.find(w => w.ward_id === locationFormData.ward_id)?.ward_name
                                                            } : null}
                                                            options={wards.map(w => ({
                                                                value: w.ward_id,
                                                                label: w.ward_name,
                                                                code: w.ward_code,
                                                            }))}
                                                            placeholder={wards.length ? "Select ward..." : "No wards available"}
                                                            onChange={(opt) => {
                                                                setLocationFormData(prev => ({
                                                                    ...prev,
                                                                    ward_id: opt?.value || "",
                                                                    ward_code: opt?.code || "",
                                                                    room_id: "",
                                                                }));
                                                                setRooms([]);
                                                                if (opt?.code) fetchRoomsByWard(opt.code);
                                                            }}
                                                            menuPortalTarget={document.body}
                                                            menuPosition="fixed"
                                                        />
                                                    </Box>
                                                </FormControl>
                                            )}

                                        {/* Room Selection */}
                                        {locationFormData.location_level === "ROOM" && (
                                            <FormControl>
                                                <FormLabel fontWeight="semibold" color="gray.700">
                                                    <HStack>
                                                        <Icon as={FiBox} />
                                                        <Text>Room</Text>
                                                    </HStack>
                                                </FormLabel>
                                                <Box position="relative" zIndex={5}>
                                                    <ReactSelect
                                                        styles={customSelectStyles}
                                                        value={rooms.find(r => r.room_id === locationFormData.room_id) ? {
                                                            value: locationFormData.room_id,
                                                            label: rooms.find(r => r.room_id === locationFormData.room_id)?.room_name
                                                        } : null}
                                                        options={rooms.map(r => ({
                                                            value: r.room_id,
                                                            label: r.room_name,
                                                        }))}
                                                        placeholder={rooms.length ? "Select room..." : "No rooms available"}
                                                        onChange={(opt) =>
                                                            setLocationFormData(prev => ({
                                                                ...prev,
                                                                room_id: opt?.value || "",
                                                            }))
                                                        }
                                                        menuPortalTarget={document.body}
                                                        menuPosition="fixed"
                                                    />
                                                </Box>
                                            </FormControl>
                                        )}
                                    </Stack>
                                </Stack>
                            </CardBody>
                        </Card>

                        {/* Step 4: Transfer Details */}
                        <Card boxShadow="md" borderRadius="xl">
                            <CardHeader bg="white" borderBottom="1px" borderColor="gray.100" pb={3}>
                                <HStack>
                                    <Tag colorScheme="purple" size="lg" borderRadius="full">4</Tag>
                                    <Heading size="md">Transfer Details</Heading>
                                </HStack>
                            </CardHeader>
                            <CardBody>
                                <Stack spacing={6}>
                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                        <FormControl>
                                            <FormLabel fontWeight="semibold" color="gray.700">
                                                Movement Type
                                            </FormLabel>
                                            <Box p={4} border="1px solid" borderColor="gray.200" borderRadius="lg">
                                                <RadioGroup
                                                    value={transferData.movement_type}
                                                    onChange={(v) =>
                                                        setTransferData(prev => ({ ...prev, movement_type: v }))
                                                    }
                                                >
                                                    <Stack spacing={4}>
                                                        <Radio value="PERMANENT" size="lg">
                                                            <Box>
                                                                <Text fontWeight="bold">Permanent Transfer</Text>
                                                                <Text fontSize="sm" color="gray.600">Permanent relocation</Text>
                                                            </Box>
                                                        </Radio>
                                                        <Radio value="TEMPORARY" size="lg">
                                                            <Box>
                                                                <Text fontWeight="bold">Temporary Transfer</Text>
                                                                <Text fontSize="sm" color="gray.600">Temporary movement</Text>
                                                            </Box>
                                                        </Radio>
                                                    </Stack>
                                                </RadioGroup>
                                            </Box>
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontWeight="semibold" color="gray.700">
                                                Reason for Transfer
                                            </FormLabel>
                                            <Textarea
                                                placeholder="Describe why this asset needs to be moved..."
                                                value={transferData.reason}
                                                onChange={(e) =>
                                                    setTransferData(prev => ({ ...prev, reason: e.target.value }))
                                                }
                                                minH="140px"
                                                border="2px solid"
                                                borderColor="gray.200"
                                                _hover={{ borderColor: "blue.300" }}
                                                _focus={{
                                                    borderColor: "blue.500",
                                                    boxShadow: "0 0 0 3px rgba(66, 153, 225, 0.16)"
                                                }}
                                            />
                                        </FormControl>
                                    </SimpleGrid>

                                    <Divider />

                                    {/* Summary & Submit */}
                                    <Box p={4} bg="blue.50" borderRadius="lg" border="1px solid" borderColor="blue.100">
                                        <Text fontWeight="bold" mb={3} color="blue.700">Transfer Summary</Text>
                                        <Stack spacing={2} fontSize="sm">
                                            <Flex justify="space-between">
                                                <Text color="gray.600">Asset:</Text>
                                                <Text fontWeight="medium">{selectedAsset?.rawData?.asset_name || 'Not selected'}</Text>
                                            </Flex>
                                            <Flex justify="space-between">
                                                <Text color="gray.600">From:</Text>
                                                <Text fontWeight="medium">
                                                    {currentLocation ?
                                                        `${currentLocation.building_name}${currentLocation.floor_name ? ` → ${currentLocation.floor_name}` : ''}`
                                                        : 'Not available'}
                                                </Text>
                                            </Flex>
                                            <Flex justify="space-between">
                                                <Text color="gray.600">To:</Text>
                                                <Text fontWeight="medium">
                                                    {getLocationPath() || 'Not selected'}
                                                </Text>
                                            </Flex>
                                            <Flex justify="space-between">
                                                <Text color="gray.600">Type:</Text>
                                                <Badge colorScheme={transferData.movement_type === 'PERMANENT' ? 'red' : 'orange'}>
                                                    {transferData.movement_type}
                                                </Badge>
                                            </Flex>
                                        </Stack>

                                        <Button
                                            mt={6}
                                            colorScheme="blue"
                                            size="lg"
                                            onClick={handleTransferAsset}
                                            isLoading={isTransferring}
                                            loadingText="Transferring..."
                                            isDisabled={!isFormValid()}
                                            leftIcon={isFormValid() ? <FiCheckCircle /> : <FiAlertCircle />}
                                            width="full"
                                            py={6}
                                            fontSize="md"
                                            boxShadow="0 4px 12px rgba(66, 153, 225, 0.3)"
                                            _hover={{ transform: 'translateY(-2px)', boxShadow: '0 6px 16px rgba(66, 153, 225, 0.4)' }}
                                            transition="all 0.2s"
                                        >
                                            {isFormValid() ? 'Confirm & Transfer Asset' : 'Complete all steps'}
                                        </Button>
                                    </Box>
                                </Stack>
                            </CardBody>
                        </Card>
                    </Stack>
                </Grid>
            </Stack>
        </Box>
    );
};

export default AssetMovementPage;