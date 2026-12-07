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
    Alert,
    AlertIcon,
    Grid,
    Flex,
    Badge,
    Avatar,
    IconButton,
    Tooltip,
    Progress
} from "@chakra-ui/react";

import ReactSelect from "react-select";
import {
    FiMapPin,
    FiPackage,
    FiCheck,
    FiHome,
    FiLayers,
    FiGrid,
    FiBox,
    FiRefreshCw,
    FiCheckCircle,
    FiAlertTriangle,
    FiLock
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
const AssetVerificationPage = () => {
    const toast = useToast();
    const { user } = useAuth();
    const [assetsLoading, setAssetsLoading] = useState(false);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);
    const isMounted = useRef(true);

    /* ---------------- STATE ---------------- */
    const [assets, setAssets] = useState([]);
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [assetDetails, setAssetDetails] = useState(null);

    const [assignedLocation, setAssignedLocation] = useState(null);
    const [scannedLocation, setScannedLocation] = useState({
        location_level: "",
        building_id: "",
        floor_id: "",
        floor_code: "",
        ward_id: "",
        ward_code: "",
        room_id: "",
        room_in_floor: "floor",
    });

    const [verificationData, setVerificationData] = useState({
        verification_status: "VERIFIED",
        mismatch_reason: "",
        remarks: ""
    });
    
    const hospital_id = user?.hospital_id;
    // Track if status was auto-set due to mismatch
    const [isStatusAutoSet, setIsStatusAutoSet] = useState(false);

    const [buildings, setBuildings] = useState([]);
    const [floors, setFloors] = useState([]);
    const [wards, setWards] = useState([]);
    const [rooms, setRooms] = useState([]);

    // Custom styles for ReactSelect
    const customSelectStyles = {
        control: (provided, state) => ({
            ...provided,
            borderColor: state.isFocused ? "#3182CE" : "#E2E8F0",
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
            border: "1px solid #E2E8F0",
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

    /* ---------------- LOAD ASSETS ---------------- */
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

    /* ---------------- FETCH ASSET DETAILS AND ASSIGNED LOCATION ---------------- */
    const fetchAssetDetails = async (assetId) => {
        setDetailsLoading(true);
        try {
            const [assetRes, locationRes] = await Promise.all([
                assetMasterAPI.getAssetById(assetId),
                assetMasterAPI.getAssetLocation(assetId),
            ]);
            if (!isMounted.current) return;
            if (assetRes?.data?.success) {
                setAssetDetails(assetRes.data.asset);
            }
            if (locationRes?.data?.success) {
                setAssignedLocation(locationRes.data.location);
            } else {
                setAssignedLocation(null);
            }
        } catch (error) {
            if (!isMounted.current) return;
            setAssignedLocation(null);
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

    /* ---------------- MASTER DATA FUNCTIONS ---------------- */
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
        setAssetDetails(null);
        setAssignedLocation(null);
        resetScannedLocation();
        resetVerificationData();
        setIsStatusAutoSet(false);

        if (option?.value) {
            fetchAssetDetails(option.value);
        }
    };

    const resetScannedLocation = () => {
        setScannedLocation({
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

    const resetVerificationData = () => {
        setVerificationData({
            verification_status: "VERIFIED",
            mismatch_reason: "",
            remarks: ""
        });
        setIsStatusAutoSet(false);
    };

    /* ---------------- VERIFICATION LOGIC ---------------- */
    // IMPORTANT: The assigned location level should come from the API response
    // If your API doesn't provide location_level, you need to update the backend
    const getAssignedLocationLevel = useCallback(() => {
        if (!assignedLocation) return null;

        // Check if location_level exists in the API response
        if (assignedLocation.location_level) {
            return assignedLocation.location_level;
        }

        // Fallback: infer from available fields when API doesn't return location_level
        if (assignedLocation.room_id && assignedLocation.room_name) return "ROOM";
        if (assignedLocation.ward_id && assignedLocation.ward_name) return "WARD";
        if (assignedLocation.floor_id && assignedLocation.floor_name) return "FLOOR";
        if (assignedLocation.building_id && assignedLocation.building_name) return "BUILDING";

        return "BUILDING"; // Default
    }, [assignedLocation]);

    // Memoize the comparison logic
    const isLocationsMatching = useCallback(() => {
        if (!assignedLocation || !scannedLocation.location_level) return null;

        // Get assigned location level
        const assignedLevel = getAssignedLocationLevel();

        // First check if location levels match
        if (scannedLocation.location_level !== assignedLevel) {
            return false; // Different location levels means mismatch
        }

        // Now compare based on the selected level.
        // assignedLocation IDs are integers (from DB); scannedLocation IDs are
        // strings (from form selects) — cast both to Number before comparing.
        if (scannedLocation.location_level === "BUILDING") {
            return Number(assignedLocation.building_id) === Number(scannedLocation.building_id);
        }

        if (scannedLocation.location_level === "FLOOR") {
            return Number(assignedLocation.floor_id) === Number(scannedLocation.floor_id);
        }

        if (scannedLocation.location_level === "WARD") {
            return Number(assignedLocation.ward_id) === Number(scannedLocation.ward_id);
        }

        if (scannedLocation.location_level === "ROOM") {
            return Number(assignedLocation.room_id) === Number(scannedLocation.room_id);
        }

        return null;
    }, [assignedLocation, scannedLocation, getAssignedLocationLevel]);

    // Effect to auto-set verification status when locations mismatch
    useEffect(() => {
        const matchStatus = isLocationsMatching();

        if (matchStatus === false) {
            // Auto-set to MISMATCH when locations don't match
            setVerificationData(prev => ({
                ...prev,
                verification_status: "MISMATCH"
            }));
            setIsStatusAutoSet(true);
        } else if (matchStatus === true && isStatusAutoSet) {
            // If locations now match but status was auto-set, reset to VERIFIED
            setVerificationData(prev => ({
                ...prev,
                verification_status: "VERIFIED",
                mismatch_reason: ""
            }));
            setIsStatusAutoSet(false);
        }
    }, [isLocationsMatching, isStatusAutoSet]);

    const handleVerifyAsset = async () => {
        if (!selectedAsset) {
            toast({
                title: "Please select an asset",
                status: "warning",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            return;
        }

        if (!scannedLocation.location_level || !scannedLocation.building_id) {
            toast({
                title: "Please select scanned location",
                status: "warning",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            return;
        }

        if (verificationData.verification_status === "MISMATCH" && !verificationData.mismatch_reason.trim()) {
            toast({
                title: "Please provide mismatch reason",
                status: "warning",
                duration: 3000,
                isClosable: true,
                position: "top-right",
            });
            return;
        }

        setIsVerifying(true);
        try {
            const assignedLevel = getAssignedLocationLevel();

            const payload = {
                asset_id: selectedAsset.value,
                assigned_building_id: assignedLocation?.building_id || null,
                assigned_floor_id: assignedLocation?.floor_id || null,
                assigned_ward_id: assignedLocation?.ward_id || null,
                assigned_room_id: assignedLocation?.room_id || null,
                assigned_location_level: assignedLevel || "BUILDING",
                scanned_building_id: scannedLocation.building_id,
                scanned_floor_id: scannedLocation.floor_id || null,
                scanned_ward_id: scannedLocation.ward_id || null,
                scanned_room_id: scannedLocation.room_id || null,
                scanned_location_level: scannedLocation.location_level,
                verification_status: verificationData.verification_status,
                mismatch_reason: verificationData.verification_status === "MISMATCH" ?
                    verificationData.mismatch_reason.trim() : null,
                remarks: verificationData.remarks.trim() || null,
            };

            const res = await assetmovementandtrackingAPI.logAssetVerification(payload);

            if (!res?.data?.success) {
                throw new Error(res?.data?.error || "Verification failed");
            }

            toast({
                title: "Asset verification logged successfully",
                description: `${selectedAsset.rawData?.asset_name} has been verified`,
                status: "success",
                duration: 4000,
                isClosable: true,
                position: "top-right",
            });

            setSelectedAsset(null);
            setAssetDetails(null);
            setAssignedLocation(null);
            resetScannedLocation();
            resetVerificationData();
            setIsStatusAutoSet(false);

        } catch (error) {
            toast({
                title: "Verification failed",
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
            setIsVerifying(false);
        }
    };

    const isFormValid = () => {
        if (!selectedAsset) return false;
        if (!scannedLocation.location_level) return false;
        if (!scannedLocation.building_id) return false;

        if (scannedLocation.location_level === "FLOOR" && !scannedLocation.floor_id) return false;
        if (scannedLocation.location_level === "WARD" && !scannedLocation.ward_id) return false;
        if (scannedLocation.location_level === "ROOM" && !scannedLocation.room_id) return false;

        if (verificationData.verification_status === "MISMATCH" &&
            !verificationData.mismatch_reason.trim()) return false;

        return true;
    };

    const getLocationPath = (location) => {
        const path = [];
        if (location?.building_name) path.push(location.building_name);
        if (location?.floor_name) path.push(location.floor_name);
        if (location?.ward_name) path.push(location.ward_name);
        if (location?.room_name) path.push(location.room_name);
        return path.join(" → ") || "Not specified";
    };

    const getScannedLocationPath = () => {
        const path = [];
        if (scannedLocation.building_id) {
            const building = buildings.find(b => b.building_id === scannedLocation.building_id);
            if (building) path.push(building.building_name);
        }
        if (scannedLocation.floor_id) {
            const floor = floors.find(f => f.floor_id === scannedLocation.floor_id);
            if (floor) path.push(floor.floor_name);
        }
        if (scannedLocation.ward_id) {
            const ward = wards.find(w => w.ward_id === scannedLocation.ward_id);
            if (ward) path.push(ward.ward_name);
        }
        if (scannedLocation.room_id) {
            const room = rooms.find(r => r.room_id === scannedLocation.room_id);
            if (room) path.push(room.room_name);
        }
        return path.join(" → ");
    };

    // Get assigned location level for display
    const assignedLocationLevel = getAssignedLocationLevel();

    return (
        <Box p={6} maxW="1400px" mx="auto" minH="100vh" bg="gray.50">
            <Stack spacing={8}>
                {/* Header */}
                <Box bg="white" p={6} borderRadius="lg" boxShadow="sm">
                    <Flex justify="space-between" align="center" mb={4}>
                        <HStack spacing={4}>
                            <Avatar icon={<FiCheck />} bg="green.500" color="white" />
                            <Box>
                                <Heading size="xl">Asset Verification</Heading>
                                <Text color="gray.600" mt={1}>
                                    Verify asset locations against scanned locations with detailed tracking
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
                            (assignedLocation ? 25 : 0) +
                            (scannedLocation.building_id ? 25 : 0) +
                            (isFormValid() ? 25 : 0)
                        }
                        size="sm"
                        colorScheme="green"
                        borderRadius="full"
                        mb={2}
                    />
                    <Flex justify="space-between" fontSize="sm" color="gray.600">
                        <Text>1. Select Asset</Text>
                        <Text>2. Assigned Location</Text>
                        <Text>3. Scanned Location</Text>
                        <Text>4. Confirm Verification</Text>
                    </Flex>
                </Box>

                {/* Main Content Grid */}
                <Grid templateColumns={{ base: "1fr", lg: "1fr 1fr" }} gap={6}>
                    {/* Left Column - Asset & Assigned Location */}
                    <Stack spacing={6}>
                        {/* Step 1: Asset Selection */}
                        <Card boxShadow="md" borderRadius="xl">
                            <CardHeader bg="white" borderBottom="1px" borderColor="gray.100" pb={3}>
                                <Flex align="center" justify="space-between">
                                    <HStack>
                                        <Tag colorScheme="blue" size="lg" borderRadius="full">1</Tag>
                                        <Heading size="md">Select Asset to Verify</Heading>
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
                                            <Spinner size="md" color="green.500" />
                                        </Flex>
                                    ) : assetDetails ? (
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
                                    ) : null}
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Step 2: Assigned Location */}
                        {assignedLocation && (
                            <Card boxShadow="md" borderRadius="xl">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.100" pb={3}>
                                    <HStack>
                                        <Tag colorScheme="green" size="lg" borderRadius="full">2</Tag>
                                        <Heading size="md">Assigned Location</Heading>
                                    </HStack>
                                </CardHeader>
                                <CardBody>
                                    <Box p={4} bg="green.50" borderRadius="lg">
                                        <HStack mb={4}>
                                            <Icon as={FiMapPin} color="green.500" />
                                            <Text fontWeight="bold">Assigned Location Details</Text>
                                        </HStack>

                                        {/* Assigned Location Level - IMPORTANT */}
                                        <Box mb={4} p={3} bg="white" borderRadius="md">
                                            <Text fontSize="sm" fontWeight="medium" color="gray.700">
                                                Location Level:{" "}
                                                <Badge colorScheme="blue" ml={1}>
                                                    {assignedLocationLevel || "Not specified"}
                                                </Badge>
                                            </Text>
                                            {!assignedLocation.location_level && (
                                                <Text fontSize="xs" color="orange.600" mt={1} fontStyle="italic">
                                                    Note: Location level inferred from available fields.
                                                    API should provide location_level.
                                                </Text>
                                            )}
                                        </Box>

                                        <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                                            <Box>
                                                <Text fontSize="xs" color="gray.500" textTransform="uppercase">Building</Text>
                                                <Flex align="center" mt={1}>
                                                    <Icon as={FiHome} mr={2} color="blue.500" />
                                                    <Text fontWeight="semibold">{assignedLocation.building_name}</Text>
                                                </Flex>
                                            </Box>
                                            {assignedLocation.floor_name && (
                                                <Box>
                                                    <Text fontSize="xs" color="gray.500" textTransform="uppercase">Floor</Text>
                                                    <Flex align="center" mt={1}>
                                                        <Icon as={FiLayers} mr={2} color="blue.500" />
                                                        <Text fontWeight="semibold">{assignedLocation.floor_name}</Text>
                                                    </Flex>
                                                </Box>
                                            )}
                                            {assignedLocation.ward_name && (
                                                <Box>
                                                    <Text fontSize="xs" color="gray.500" textTransform="uppercase">Ward</Text>
                                                    <Flex align="center" mt={1}>
                                                        <Icon as={FiGrid} mr={2} color="blue.500" />
                                                        <Text fontWeight="semibold">{assignedLocation.ward_name}</Text>
                                                    </Flex>
                                                </Box>
                                            )}
                                            {assignedLocation.room_name && (
                                                <Box>
                                                    <Text fontSize="xs" color="gray.500" textTransform="uppercase">Room</Text>
                                                    <Flex align="center" mt={1}>
                                                        <Icon as={FiBox} mr={2} color="blue.500" />
                                                        <Text fontWeight="semibold">{assignedLocation.room_name}</Text>
                                                    </Flex>
                                                </Box>
                                            )}
                                        </Grid>

                                        <Box mt={4} p={3} bg="white" borderRadius="md">
                                            <Text fontSize="sm" color="gray.600">
                                                <strong>Full Path:</strong> {getLocationPath(assignedLocation)}
                                            </Text>
                                        </Box>
                                    </Box>
                                </CardBody>
                            </Card>
                        )}
                    </Stack>

                    {/* Right Column - Scanned Location & Verification */}
                    <Stack spacing={6}>
                        {/* Step 3: Scanned Location */}
                        <Card
                            boxShadow="md"
                            borderRadius="xl"
                            opacity={!assignedLocation ? 0.5 : 1}
                            pointerEvents={!assignedLocation ? "none" : "auto"}
                        >
                            <CardHeader bg="white" borderBottom="1px" borderColor="gray.100" pb={3}>
                                <Flex align="center" justify="space-between">
                                    <HStack>
                                        <Tag colorScheme="orange" size="lg" borderRadius="full">3</Tag>
                                        <Heading size="md">Scanned Location</Heading>
                                    </HStack>
                                    {scannedLocation.building_id && (
                                        <Badge colorScheme="orange" fontSize="xs">
                                            {getScannedLocationPath()}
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
                                                    value={scannedLocation.location_level ? {
                                                        value: scannedLocation.location_level,
                                                        label: scannedLocation.location_level.charAt(0).toUpperCase() +
                                                            scannedLocation.location_level.slice(1).toLowerCase()
                                                    } : null}
                                                    options={[
                                                        { value: "BUILDING", label: "Building" },
                                                        { value: "FLOOR", label: "Floor" },
                                                        { value: "WARD", label: "Ward" },
                                                        { value: "ROOM", label: "Room" },
                                                    ]}
                                                    placeholder="Select level..."
                                                    onChange={(opt) => {
                                                        resetScannedLocation();
                                                        setScannedLocation(prev => ({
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
                                                    isDisabled={!scannedLocation.location_level}
                                                    value={buildings.find(b => b.building_id === scannedLocation.building_id) ? {
                                                        value: scannedLocation.building_id,
                                                        label: buildings.find(b => b.building_id === scannedLocation.building_id)?.building_name
                                                    } : null}
                                                    options={buildings.map(b => ({
                                                        value: b.building_id,
                                                        label: b.building_name,
                                                    }))}
                                                    placeholder="Select building..."
                                                    onChange={(opt) => {
                                                        setScannedLocation(prev => ({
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
                                        {["FLOOR", "WARD", "ROOM"].includes(scannedLocation.location_level) && (
                                            <FormControl isDisabled={!scannedLocation.building_id}>
                                                <FormLabel fontWeight="semibold" color="gray.700">
                                                    <HStack>
                                                        <Icon as={FiLayers} />
                                                        <Text>Floor</Text>
                                                    </HStack>
                                                </FormLabel>
                                                <Box position="relative" zIndex={7}>
                                                    <ReactSelect
                                                        styles={customSelectStyles}
                                                        value={floors.find(f => f.floor_id === scannedLocation.floor_id) ? {
                                                            value: scannedLocation.floor_id,
                                                            label: floors.find(f => f.floor_id === scannedLocation.floor_id)?.floor_name
                                                        } : null}
                                                        options={floors.map(f => ({
                                                            value: f.floor_id,
                                                            label: f.floor_name,
                                                            code: f.floor_code,
                                                        }))}
                                                        placeholder={floors.length ? "Select floor..." : "No floors available"}
                                                        onChange={(opt) => {
                                                            setScannedLocation(prev => ({
                                                                ...prev,
                                                                floor_id: opt?.value || "",
                                                                floor_code: opt?.code || "",
                                                                ward_id: "",
                                                                ward_code: "",
                                                                room_id: "",
                                                            }));
                                                            setWards([]);
                                                            setRooms([]);

                                                            if (scannedLocation.location_level === "ROOM" &&
                                                                scannedLocation.room_in_floor === "floor" &&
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
                                        {scannedLocation.location_level === "ROOM" && (
                                            <Box p={4} border="1px dashed" borderColor="gray.200" borderRadius="lg">
                                                <FormLabel fontWeight="semibold" color="gray.700" mb={3}>
                                                    Room Location Type
                                                </FormLabel>
                                                <RadioGroup
                                                    value={scannedLocation.room_in_floor}
                                                    onChange={(v) => {
                                                        setScannedLocation(prev => ({
                                                            ...prev,
                                                            room_in_floor: v,
                                                            ward_id: "",
                                                            ward_code: "",
                                                            room_id: "",
                                                        }));
                                                        setRooms([]);

                                                        if (v === "floor" && scannedLocation.floor_code) {
                                                            fetchRoomsByFloorCode(scannedLocation.floor_code);
                                                        } else if (v === "ward" && scannedLocation.floor_id) {
                                                            fetchWardsByFloor(scannedLocation.floor_id);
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
                                        {(scannedLocation.location_level === "WARD" ||
                                            (scannedLocation.location_level === "ROOM" &&
                                                scannedLocation.room_in_floor === "ward")) && (
                                                <FormControl isDisabled={!scannedLocation.floor_id}>
                                                    <FormLabel fontWeight="semibold" color="gray.700">
                                                        <HStack>
                                                            <Icon as={FiGrid} />
                                                            <Text>Ward</Text>
                                                        </HStack>
                                                    </FormLabel>
                                                    <Box position="relative" zIndex={6}>
                                                        <ReactSelect
                                                            styles={customSelectStyles}
                                                            value={wards.find(w => w.ward_id === scannedLocation.ward_id) ? {
                                                                value: scannedLocation.ward_id,
                                                                label: wards.find(w => w.ward_id === scannedLocation.ward_id)?.ward_name
                                                            } : null}
                                                            options={wards.map(w => ({
                                                                value: w.ward_id,
                                                                label: w.ward_name,
                                                                code: w.ward_code,
                                                            }))}
                                                            placeholder={wards.length ? "Select ward..." : "No wards available"}
                                                            onChange={(opt) => {
                                                                setScannedLocation(prev => ({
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
                                        {scannedLocation.location_level === "ROOM" && (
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
                                                        value={rooms.find(r => r.room_id === scannedLocation.room_id) ? {
                                                            value: scannedLocation.room_id,
                                                            label: rooms.find(r => r.room_id === scannedLocation.room_id)?.room_name
                                                        } : null}
                                                        options={rooms.map(r => ({
                                                            value: r.room_id,
                                                            label: r.room_name,
                                                        }))}
                                                        placeholder={rooms.length ? "Select room..." : "No rooms available"}
                                                        onChange={(opt) =>
                                                            setScannedLocation(prev => ({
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

                        {/* Step 4: Verification Details */}
                        <Card boxShadow="md" borderRadius="xl">
                            <CardHeader bg="white" borderBottom="1px" borderColor="gray.100" pb={3}>
                                <HStack>
                                    <Tag colorScheme="purple" size="lg" borderRadius="full">4</Tag>
                                    <Heading size="md">Verification Details</Heading>
                                </HStack>
                            </CardHeader>
                            <CardBody>
                                <Stack spacing={6}>
                                    {/* Comparison Alert */}
                                    {assignedLocation && scannedLocation.location_level && (
                                        <Alert
                                            status={isLocationsMatching() === true ? "success" :
                                                isLocationsMatching() === false ? "error" : "info"}
                                            borderRadius="lg"
                                        >
                                            <AlertIcon />
                                            <Box>
                                                <Text fontWeight="bold" fontSize="md">
                                                    {isLocationsMatching() === true ? "✓ Locations Match" :
                                                        isLocationsMatching() === false ? "⚠ Locations Mismatch" :
                                                            "Complete location selection"}
                                                </Text>
                                                <Text fontSize="sm" mt={1}>
                                                    {isLocationsMatching() === true ?
                                                        `Both locations are at ${assignedLocationLevel} level and match` :
                                                        isLocationsMatching() === false ?
                                                            `Scanned location differs from assigned location` :
                                                            "Select both locations to compare"}
                                                </Text>
                                                {scannedLocation.location_level !== assignedLocationLevel && (
                                                    <Text fontSize="sm" mt={1} fontWeight="medium">
                                                        Level mismatch: Scanned is {scannedLocation.location_level} but Assigned is {assignedLocationLevel}
                                                    </Text>
                                                )}
                                                {isStatusAutoSet && (
                                                    <Text fontSize="xs" mt={2} fontStyle="italic">
                                                        <Icon as={FiLock} mr={1} /> Status automatically set to MISMATCH
                                                    </Text>
                                                )}
                                            </Box>
                                        </Alert>
                                    )}

                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                        <FormControl>
                                            <FormLabel fontWeight="semibold" color="gray.700">
                                                <HStack>
                                                    <Text>Verification Status</Text>
                                                    {isStatusAutoSet && (
                                                        <Tooltip label="Status automatically set due to location mismatch">
                                                            <Icon as={FiLock} color="orange.500" />
                                                        </Tooltip>
                                                    )}
                                                </HStack>
                                            </FormLabel>
                                            <Box p={4} border="1px solid" borderColor="gray.200" borderRadius="lg">
                                                <RadioGroup
                                                    value={verificationData.verification_status}
                                                    onChange={(v) => {
                                                        // Only allow changing if status wasn't auto-set
                                                        if (!isStatusAutoSet) {
                                                            setVerificationData(prev => ({
                                                                ...prev,
                                                                verification_status: v,
                                                                mismatch_reason: v === "VERIFIED" ? "" : prev.mismatch_reason
                                                            }));
                                                        }
                                                    }}
                                                >
                                                    <Stack spacing={4}>
                                                        <Radio
                                                            value="VERIFIED"
                                                            size="lg"
                                                            isDisabled={isStatusAutoSet}
                                                        >
                                                            <Box>
                                                                <Text fontWeight="bold">Verified</Text>
                                                                <Text fontSize="sm" color="gray.600">Location matches</Text>
                                                            </Box>
                                                        </Radio>
                                                        <Radio
                                                            value="MISMATCH"
                                                            size="lg"
                                                            isDisabled={isStatusAutoSet}
                                                        >
                                                            <Box>
                                                                <Text fontWeight="bold">Mismatch</Text>
                                                                <Text fontSize="sm" color="gray.600">Location differs</Text>
                                                            </Box>
                                                        </Radio>
                                                    </Stack>
                                                </RadioGroup>
                                                {isStatusAutoSet && (
                                                    <Text fontSize="xs" color="orange.600" mt={2} fontStyle="italic">
                                                        Status locked to MISMATCH due to location difference
                                                    </Text>
                                                )}
                                            </Box>
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontWeight="semibold" color="gray.700">
                                                Remarks
                                            </FormLabel>
                                            <Textarea
                                                placeholder="Any additional remarks..."
                                                value={verificationData.remarks}
                                                onChange={(e) =>
                                                    setVerificationData(prev => ({ ...prev, remarks: e.target.value }))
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

                                    {verificationData.verification_status === "MISMATCH" && (
                                        <FormControl>
                                            <FormLabel fontWeight="semibold" color="gray.700">
                                                Mismatch Reason *
                                            </FormLabel>
                                            <Textarea
                                                placeholder="Why does the scanned location differ from assigned location?"
                                                value={verificationData.mismatch_reason}
                                                onChange={(e) =>
                                                    setVerificationData(prev => ({ ...prev, mismatch_reason: e.target.value }))
                                                }
                                                minH="100px"
                                                border="2px solid"
                                                borderColor="red.200"
                                                _hover={{ borderColor: "red.300" }}
                                                _focus={{
                                                    borderColor: "red.500",
                                                    boxShadow: "0 0 0 3px rgba(245, 101, 101, 0.16)"
                                                }}
                                                isRequired
                                            />
                                        </FormControl>
                                    )}

                                    <Divider />

                                    {/* Summary & Submit */}
                                    <Box p={4} bg="green.50" borderRadius="lg" border="1px solid" borderColor="green.100">
                                        <Text fontWeight="bold" mb={3} color="green.700">Verification Summary</Text>
                                        <Stack spacing={2} fontSize="sm" mb={4}>
                                            <Flex justify="space-between">
                                                <Text color="gray.600">Asset:</Text>
                                                <Text fontWeight="medium">{selectedAsset?.rawData?.asset_name || 'Not selected'}</Text>
                                            </Flex>
                                            <Flex justify="space-between">
                                                <Text color="gray.600">Assigned Location:</Text>
                                                <Text fontWeight="medium">
                                                    {assignedLocation ?
                                                        `${getLocationPath(assignedLocation)} (${assignedLocationLevel})` :
                                                        'Not available'}
                                                </Text>
                                            </Flex>
                                            <Flex justify="space-between">
                                                <Text color="gray.600">Scanned Location:</Text>
                                                <Text fontWeight="medium">
                                                    {scannedLocation.building_id
                                                        ? `${getScannedLocationPath()} (${scannedLocation.location_level})`
                                                        : 'Not selected'}
                                                </Text>
                                            </Flex>
                                            <Flex justify="space-between">
                                                <Text color="gray.600">Verification Status:</Text>
                                                <Badge colorScheme={verificationData.verification_status === 'VERIFIED' ? 'green' : 'red'}>
                                                    {verificationData.verification_status}
                                                    {isStatusAutoSet && " (Auto)"}
                                                </Badge>
                                            </Flex>
                                        </Stack>

                                        <Button
                                            mt={6}
                                            colorScheme="green"
                                            size="lg"
                                            onClick={handleVerifyAsset}
                                            isLoading={isVerifying}
                                            loadingText="Verifying..."
                                            isDisabled={!isFormValid()}
                                            leftIcon={isFormValid() ? <FiCheckCircle /> : <FiAlertTriangle />}
                                            width="full"
                                            py={6}
                                            fontSize="md"
                                            boxShadow="0 4px 12px rgba(72, 187, 120, 0.3)"
                                            _hover={{ transform: 'translateY(-2px)', boxShadow: '0 6px 16px rgba(72, 187, 120, 0.4)' }}
                                            transition="all 0.2s"
                                        >
                                            {isFormValid() ? 'Confirm & Log Verification' : 'Complete all steps'}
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

export default AssetVerificationPage;