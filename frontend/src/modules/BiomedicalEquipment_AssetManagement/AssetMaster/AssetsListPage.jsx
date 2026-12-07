import React, { useState, useEffect, useMemo, useRef } from "react";
import {
    Box, Button, Heading, VStack, HStack, Text, useToast, Container,
    Flex, Card, CardBody, Table, Thead, Tbody, Tr, Th, Td, Badge,
    IconButton, Modal, ModalOverlay, ModalContent, ModalHeader,
    ModalFooter, ModalBody, ModalCloseButton, Alert, AlertIcon,
    AlertTitle, AlertDescription, Spinner, Center, InputGroup,
    InputLeftElement, Stack, Tooltip, useDisclosure, Divider, Grid,
    GridItem, FormControl, FormLabel, Input, Textarea, NumberInput,
    NumberInputField, NumberInputStepper, NumberIncrementStepper,
    NumberDecrementStepper, Progress, Tabs, TabList, TabPanels, Tab,
    TabPanel, Icon, Select, SimpleGrid, Breadcrumb, BreadcrumbItem,
    BreadcrumbLink, Stat, StatLabel, StatNumber, StatHelpText,
    Wrap, WrapItem, Avatar, Tag, TagLabel, TagLeftIcon, TagRightIcon,
    Step, StepIndicator, StepStatus, StepIcon, StepNumber,
    StepTitle, StepDescription, Stepper, StepSeparator,
    useColorModeValue, IconButton as ChakraIconButton,
    Switch, FormHelperText, CardHeader, Radio,
    RadioGroup, Image
} from "@chakra-ui/react";

import ReactSelect from "react-select";
import {
    FiEdit, FiTrash2, FiEye, FiSearch, FiFilter, FiRefreshCw,
    FiAlertCircle, FiCheckCircle, FiCalendar, FiMapPin, FiChevronLeft,
    FiChevronRight, FiSave, FiPackage, FiTool, FiShoppingCart, FiShield,
    FiArrowLeft, FiHome, FiLayers, FiTruck, FiDollarSign, FiHash,
    FiFileText, FiChevronRight as FiChevronRightIcon, FiInfo, FiUsers,
    FiHardDrive, FiServer, FiMonitor, FiCpu, FiDatabase, FiCloud,
    FiWifi, FiBattery, FiPower, FiSettings, FiUser, FiBarChart2,
    FiTrendingUp, FiClock, FiShield as FiShieldIcon, FiBriefcase,
    FiTag, FiCornerUpRight, FiDownload, FiPrinter, FiMoreVertical,
    FiToggleLeft, FiToggleRight, FiCheck, FiX, FiPower as FiPowerIcon,
    FiGrid
} from "react-icons/fi";

import {
    assetMasterAPI,
    buildingMasterAPI,
    itemMasterAPI,
    vendormasterAPI,
    assetCategoryAPI,
    floorMasterAPI,
    roomMasterAPI,
    wardMasterAPI,
    itemsSubcategoryMasterAPI
} from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
import { formatDate, formatDateForInput } from "../../../utils/timezoneUtils";


// Reusable InputField component
const InputField = React.memo(({ label, children, isRequired = false, icon, tooltip, helperText }) => {
    const borderColor = useColorModeValue("gray.200", "gray.600");
    const bgColor = useColorModeValue("white", "gray.800");

    return (
        <FormControl isRequired={isRequired}>
            <Flex align="center" mb={2}>
                {icon && <Icon as={icon} mr={2} color="blue.500" size="sm" />}
                <FormLabel fontSize="sm" fontWeight="600" color="gray.700" mb={0}>
                    {label}
                    {isRequired && <Text as="span" color="red.500" ml={1}>*</Text>}
                </FormLabel>
                {tooltip && (
                    <Tooltip label={tooltip} placement="top-start" hasArrow>
                        <Box ml={1} cursor="help">
                            <FiInfo size={14} color="#718096" />
                        </Box>
                    </Tooltip>
                )}
            </Flex>
            <Box
                bg={bgColor}
                border="1px solid"
                borderColor={borderColor}
                borderRadius="lg"
                p={2}
                _hover={{ borderColor: "blue.300" }}
                _focusWithin={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182ce" }}
            >
                {children}
            </Box>
            {helperText && (
                <Text fontSize="xs" color="gray.500" mt={1}>
                    {helperText}
                </Text>
            )}
        </FormControl>
    );
});

const SectionCard = React.memo(({ title, subtitle, icon, children, badge, gridColumns = 2 }) => {
    const headerBg = useColorModeValue("blue.50", "blue.900");
    const borderColor = useColorModeValue("blue.200", "blue.700");

    return (
        <Card
            border="1px solid"
            borderColor={borderColor}
            borderRadius="xl"
            boxShadow="sm"
            overflow="hidden"
            transition="all 0.2s"
            _hover={{ transform: "translateY(-2px)", boxShadow: "lg" }}
        >
            <CardHeader bg={headerBg} py={4}>
                <Flex align="center" justify="space-between">
                    <Flex align="center">
                        <Icon as={icon} mr={3} color="blue.500" size="20px" />
                        <Box>
                            <Heading size="md" color="gray.800">{title}</Heading>
                            {subtitle && (
                                <Text fontSize="sm" color="gray.600" mt={1}>
                                    {subtitle}
                                </Text>
                            )}
                        </Box>
                    </Flex>
                    {badge && (
                        <Badge colorScheme="blue" variant="subtle" px={3} py={1} borderRadius="full">
                            {badge}
                        </Badge>
                    )}
                </Flex>
            </CardHeader>
            <CardBody p={6}>
                <SimpleGrid columns={{ base: 1, md: gridColumns }} spacing={6}>
                    {children}
                </SimpleGrid>
            </CardBody>
        </Card>
    );
});

const StatusBadge = ({ status }) => {
    const statusConfig = {
        active: { color: "green", label: "Active", icon: FiCheckCircle },
        inactive: { color: "gray", label: "Inactive", icon: FiAlertCircle },
        maintenance: { color: "orange", label: "Maintenance", icon: FiTool },
        retired: { color: "red", label: "Retired", icon: FiAlertCircle },
        pending: { color: "yellow", label: "Pending", icon: FiClock }
    };

    const config = statusConfig[status?.toLowerCase()] || { color: "gray", label: "Unknown" };

    return (
        <Badge
            colorScheme={config.color}
            variant="subtle"
            px={3}
            py={1}
            borderRadius="full"
            fontSize="xs"
            fontWeight="600"
        >
            <HStack spacing={1}>
                {config.icon && <Icon as={config.icon} size={12} />}
                <Text>{config.label}</Text>
            </HStack>
        </Badge>
    );
};

const CurrentStatusBadge = ({ currentStatus }) => {
    const statusConfig = {
        available: { color: "green", label: "Available", icon: FiCheck },
        assigned: { color: "blue", label: "Assigned", icon: FiUser },
        undermaintenance: { color: "orange", label: "Under Maintenance", icon: FiTool },
        notworking: { color: "red", label: "Not Working", icon: FiX },
        pending: { color: "yellow", label: "Pending", icon: FiClock },
        reserved: { color: "purple", label: "Reserved", icon: FiShield }
    };

    const config = statusConfig[currentStatus?.toLowerCase()] || { color: "gray", label: "Unknown" };

    return (
        <Badge
            colorScheme={config.color}
            variant="subtle"
            px={3}
            py={1}
            borderRadius="full"
            fontSize="xs"
            fontWeight="600"
        >
            <HStack spacing={1}>
                {config.icon && <Icon as={config.icon} size={12} />}
                <Text>{config.label}</Text>
            </HStack>
        </Badge>
    );
};

const AssetStatusBadge = ({ assetStatus }) => {
    const statusConfig = {
        active: { color: "green", label: "Active", icon: FiCheck },
        inactive: { color: "red", label: "Inactive", icon: FiX },
    };

    const config =
        statusConfig[assetStatus?.toLowerCase()] || {
            color: "gray",
            label: "Unknown",
        };

    return (
        <Badge
            colorScheme={config.color}
            variant="subtle"
            px={3}
            py={1}
            borderRadius="full"
            fontSize="xs"
            fontWeight="600"
        >
            <HStack spacing={1}>
                {config.icon && <Icon as={config.icon} boxSize={3} />}
                <Text>{config.label}</Text>
            </HStack>
        </Badge>
    );
};


const AssetsListPage = () => {
    const { user } = useAuth();
    const [assets, setAssets] = useState([]);
    const [filteredAssets, setFilteredAssets] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [currentStatusFilter, setCurrentStatusFilter] = useState("all");
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage] = useState(10);
    const [totalPages, setTotalPages] = useState(1);
    const [categories, setCategories] = useState([]);
    const [subcategories, setsubcategories] = useState([]);

    const [buildings, setBuildings] = useState([]);
    const [floors, setFloors] = useState([]);
    const [wards, setWards] = useState([]);
    const [rooms, setRooms] = useState([]);

    const hospital_id = user?.hospital_id;
    // For edit modal
    const [activeTab, setActiveTab] = useState(0);
    const [editFormData, setEditFormData] = useState({
        asset_id: "",
        asset_code: "",
        asset_name: "",
        asset_item_id: "",
        category_id: "",
        subcategory_id: "",
        vendor_id: "",
        brand: "",
        model: "",
        serial_number: "",
        asset_description: "",
        purchase_date: "",
        installation_date: "",
        purchase_cost: "",
        invoice_number: "",
        purchase_order_number: "",
        warranty_start: "",
        warranty_end: "",
        amc_start: "",
        amc_end: "",
        cmc_start: "",
        cmc_end: "",
        current_status: "available", // Current status dropdown only
    });

    const [vendors, setVendors] = useState([]);

    const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
    const { isOpen: isEditOpen, onOpen: onEditOpen, onClose: onEditClose } = useDisclosure();
    const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
    // Add this to your existing modal states
    const { isOpen: isLocationOpen, onOpen: onLocationOpen, onClose: onLocationClose } = useDisclosure();

    // Add this state for location assignment
    const [locationFormData, setLocationFormData] = useState({
        building_id: "",
        floor_id: "",
        floor_code: "",
        ward_id: "",
        room_id: "",
        location_level: "BUILDING",
        assigned_date: new Date().toISOString().split('T')[0],
        room_in_floor: "floor", // Add this field
    });

    const toast = useToast();
    //const user = useAuth();
    const bgColor = useColorModeValue("gray.50", "gray.900");
    const cardBg = useColorModeValue("white", "gray.800");
    const borderColor = useColorModeValue("gray.200", "gray.600");
    const selectSingleValueColor = useColorModeValue("gray.800", "white");
    const isMounted = useRef(true);

    const steps = [
        { title: "Basic Info", description: "Core asset details" },
        { title: "Specifications", description: "Technical specs" },
        { title: "Purchase Details", description: "Financial info" },
        { title: "Warranty & AMC", description: "Support coverage" },
    ];

    const currentStatusOptions = [
        { value: "Available", label: "Available", color: "green" },
        { value: "Assigned", label: "Assigned", color: "blue" },
        { value: "Under Maintenance", label: "Under Maintenance", color: "orange" },
        { value: "Not Working", label: "Not Working", color: "red" },
        { value: "Pending", label: "Pending", color: "yellow" },
        { value: "Reserved", label: "Reserved", color: "purple" },
    ];

    const chakraSelectStyle = useMemo(() => ({
        control: (base, state) => ({
            ...base,
            minHeight: "42px",
            borderRadius: "8px",
            borderColor: state.isFocused ? "#3182ce" : "#e2e8f0",
            boxShadow: state.isFocused ? "0 0 0 1px #3182ce" : "none",
            backgroundColor: cardBg,
            "&:hover": {
                borderColor: "#3182ce"
            }
        }),
        menu: (base) => ({
            ...base,
            backgroundColor: cardBg,
            border: `1px solid ${borderColor}`,
            borderRadius: "8px",
            boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
            zIndex: 9999
        }),
        option: (base, state) => ({
            ...base,
            backgroundColor: state.isSelected ? "#3182ce" : state.isFocused ? "#ebf8ff" : "transparent",
            color: state.isSelected ? "white" : "inherit",
            "&:active": {
                backgroundColor: "#3182ce"
            }
        }),
        singleValue: (base) => ({
            ...base,
            color: selectSingleValueColor,
        }),
        menuPortal: (base) => ({ ...base, zIndex: 99999 }),
    }), [cardBg, borderColor, selectSingleValueColor]);

    // Fetch assets and initial data
    useEffect(() => {
        isMounted.current = true;
        fetchAssets();
        loadInitialData();
        return () => { isMounted.current = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Filter assets
    useEffect(() => {
        let filtered = [...assets];

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(asset =>
                asset.asset_code?.toLowerCase().includes(term) ||
                asset.asset_name?.toLowerCase().includes(term) ||
                asset.serial_number?.toLowerCase().includes(term) ||
                asset.model?.toLowerCase().includes(term) ||
                asset.brand?.toLowerCase().includes(term) ||
                asset.category_name?.toLowerCase().includes(term)
            );
        }

        if (statusFilter !== "all") {
            filtered = filtered.filter(asset => asset.asset_status === statusFilter);
        }

        if (currentStatusFilter !== "all") {
            filtered = filtered.filter(asset => asset.current_status === currentStatusFilter);
        }

        if (categoryFilter !== "all") {
            filtered = filtered.filter(asset => asset.category_id?.toString() === categoryFilter);
        }

        setFilteredAssets(filtered);
        setTotalPages(Math.ceil(filtered.length / itemsPerPage));
        setCurrentPage(1);
    }, [assets, searchTerm, statusFilter, currentStatusFilter, categoryFilter, itemsPerPage]);

    // Get current page assets
    const currentAssets = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        return filteredAssets.slice(startIndex, endIndex);
    }, [filteredAssets, currentPage, itemsPerPage]);

    const fetchAssets = async () => {
        setIsLoading(true);
        try {
            const response = await assetMasterAPI.getAll();
            if (!isMounted.current) return;
            const assetsData = response?.data?.data || [];
            setAssets(assetsData);
            setFilteredAssets(assetsData);
            setTotalPages(Math.max(1, Math.ceil(assetsData.length / itemsPerPage)));
        } catch (error) {
            if (!isMounted.current) return;
            showError("Failed to load assets");
        } finally {
            if (isMounted.current) setIsLoading(false);
        }
    };

    const loadInitialData = async () => {
        try {
            const [categoriesRes, vendorsRes, subcategoriesRes] = await Promise.all([
                itemsSubcategoryMasterAPI.getAllCategories(),
                vendormasterAPI.getActiveVendors(),
                itemsSubcategoryMasterAPI.getAllSubcategories(hospital_id),
            ]);
            if (!isMounted.current) return;
            setCategories(categoriesRes.data?.data || []);
            setVendors(Array.isArray(vendorsRes?.data) ? vendorsRes.data : []);
            setsubcategories(subcategoriesRes.data?.data || []);
        } catch {
            if (!isMounted.current) return;
            showError("Failed to load initial data");
        }
    };
    const fetchFloorsByBuilding = async (buildingId) => {
        try {
            const res = await floorMasterAPI.getFloorsByBuildingId(buildingId);
            setFloors(res?.data || []);
        } catch {
            setFloors([]);
        }
    };

    const fetchWardsByFloor = async (floorId) => {
        try {
            const res = await wardMasterAPI.getWardsByFloorId(floorId);
            setWards(res?.data || []);
        } catch {
            setWards([]);
        }
    };

    const fetchRoomsByWard = async (ward_code) => {
        try {
            const res = await roomMasterAPI.getRoomsByWardCode(ward_code);
            setRooms(res?.data || []);
        } catch {

            setRooms([]);
            showError("Failed to load rooms for this ward");
        }
    };
    const fetchRoomsByFloor = async (floor_code) => {
        try {
            const res = await roomMasterAPI.getRoomsByFloorCode(floor_code);
            setRooms(res?.data || []);
        } catch (error) {
            // console.error("Error fetching rooms by floor:", error);
            setRooms([]);
            showError("Failed to load rooms for this floor");
        }
    };
    const showError = (msg) =>
        toast({
            title: "Error",
            description: msg,
            status: "error",
            duration: 3000,
            isClosable: true,
            position: "top-right",
        });

    const showSuccess = (msg) =>
        toast({
            title: "Success",
            description: msg,
            status: "success",
            duration: 3000,
            isClosable: true,
            position: "top-right",
        });

    const handleView = (asset) => {
        setSelectedAsset(asset);
        onViewOpen();
    };

    const handleEdit = async (asset) => {
        setSelectedAsset(asset);
        setActiveTab(0);

        const formData = {
            asset_id: asset.asset_id || "",
            asset_code: asset.asset_code || "",
            asset_name: asset.asset_name || "",
            asset_item_id: asset.asset_item_id || "",
            category_id: asset.category_id || "",
            subcategory_id: asset.subcategory_id || "",
            vendor_id: asset.vendor_id || "",
            brand: asset.brand || "",
            model: asset.model || "",
            serial_number: asset.serial_number || "",
            asset_description: asset.asset_description || "",
            purchase_date: formatDateForInput(asset.purchase_date),
            installation_date: formatDateForInput(asset.installation_date),
            purchase_cost: asset.purchase_cost || "",
            invoice_number: asset.invoice_number || "",
            purchase_order_number: asset.purchase_order_number || "",
            warranty_start: formatDateForInput(asset.warranty_start),
            warranty_end: formatDateForInput(asset.warranty_end),
            amc_start: formatDateForInput(asset.amc_start),
            amc_end: formatDateForInput(asset.amc_end),
            cmc_start: formatDateForInput(asset.cmc_start),
            cmc_end: formatDateForInput(asset.cmc_end),
            current_status: asset.current_status || "available",
        };

        setEditFormData(formData);
        onEditOpen();
    };

    const handleDelete = (asset) => {
        setSelectedAsset(asset);
        onDeleteOpen();
    };

    const handleToggleStatus = async (asset) => {
        if (!asset) return;

        setIsSubmitting(true);
        try {
            const newStatus = asset.asset_status === "Active" ? "Inactive" : "Active";

            const payload = {
                ...asset,
                asset_status: newStatus,
            };
            // console.log(payload);

            await assetMasterAPI.update(asset.asset_id, payload);

            showSuccess(`Asset ${newStatus === "Active" ? "activated" : "deactivated"} successfully`);
            fetchAssets();
        } catch (error) {
            showError("Failed to update status");
        } finally {
            setIsSubmitting(false);
        }
    };

    const confirmDelete = async () => {
        if (!selectedAsset) return;

        setIsSubmitting(true);
        try {
            await assetMasterAPI.delete(selectedAsset.asset_id);
            showSuccess("Asset deleted successfully");
            fetchAssets();
            onDeleteClose();
        } catch (error) {
            showError(error?.response?.data?.error || "Failed to delete asset");
        } finally {
            setIsSubmitting(false);
            setSelectedAsset(null);
        }
    };

    const handleEditFormChange = (fieldName, value) => {
        setEditFormData(prev => ({
            ...prev,
            [fieldName]: value
        }));
    };

    const handleEditSave = async () => {
        if (!selectedAsset) return;

        // Basic validation
        if (!editFormData.asset_code?.trim()) {
            showError("Asset Code is required");
            return;
        }

        if (!editFormData.model?.trim()) {
            showError("Model is required");
            return;
        }

        if (!editFormData.serial_number?.trim()) {
            showError("Serial Number is required");
            return;
        }

        setIsSubmitting(true);
        try {
            const payload = {
                ...selectedAsset,
                ...editFormData,
                current_status: editFormData.current_status,
            };
            //  console.log(payload);

            await assetMasterAPI.update(selectedAsset.asset_id, payload);

            showSuccess("Asset updated successfully");
            fetchAssets();
            onEditClose();
            resetEditForm();
        } catch (error) {
            showError(error?.response?.data?.error || "Failed to update asset");
        } finally {
            setIsSubmitting(false);
        }
    };
    const fetchBuildingsIfNeeded = async () => {
        if (buildings.length === 0) {
            try {
                const response = await buildingMasterAPI.getAllBuildings(hospital_id);
                setBuildings(response?.data?.buildings || []);
                return response?.data?.buildings || [];
            } catch (error) {
                showError("Failed to load buildings");
                return [];
            }
        }
        return buildings;
    };

    const handleLocationAssign = async (asset) => {
        setSelectedAsset(asset);

        // ✅ Reset form initially
        setLocationFormData({
            building_id: "",
            floor_id: "",
            floor_code: "",
            ward_id: "",
            ward_code: "",
            room_id: "",
            location_level: "BUILDING",
            assigned_date: new Date().toISOString().split("T")[0],
            room_in_floor: "floor",
        });

        setFloors([]);
        setWards([]);
        setRooms([]);

        try {
            const buildingList = await fetchBuildingsIfNeeded();

            if (!buildingList || buildingList.length === 0) {
                showError("No buildings available. Please add buildings first.");
                return;
            }

            // ✅ Fetch existing location
            const locationRes = await assetMasterAPI.getAssetLocation(asset.asset_id);

            // console.log("Location API Response:", locationRes?.data);

            if (locationRes?.data?.success === true && locationRes?.data?.location) {
                const existingLocation = locationRes.data.location;

                let room_in_floor = "floor";
                if (existingLocation.room_id && existingLocation.ward_id) {
                    room_in_floor = "ward";
                }

                // ✅ STEP 1: SET BUILDING FIRST
                setLocationFormData(prev => ({
                    ...prev,
                    building_id: existingLocation.building_id || "",
                    location_level: existingLocation.location_level || "BUILDING",
                    assigned_date: existingLocation.assigned_date
                        ? existingLocation.assigned_date.split("T")[0]
                        : new Date().toISOString().split("T")[0],
                    room_in_floor
                }));

                // ✅ STEP 2: LOAD FLOORS FIRST
                if (existingLocation.building_id) {
                    await fetchFloorsByBuilding(existingLocation.building_id);
                }

                // ✅ STEP 3: AFTER FLOORS LOADED → SET FLOOR
                setLocationFormData(prev => ({
                    ...prev,
                    floor_id: existingLocation.floor_id || "",
                    floor_code: existingLocation.floor_code || "",
                    ward_id: existingLocation.ward_id || "",
                    ward_code: existingLocation.ward_code || "",
                    room_id: existingLocation.room_id || "",
                }));

                // ✅ STEP 4: LOAD DEPENDENT DATA
                if (existingLocation.floor_id) {

                    // ✅ WARD LEVEL
                    if (existingLocation.ward_id || room_in_floor === "ward") {
                        await fetchWardsByFloor(existingLocation.floor_id);

                        if (existingLocation.ward_code) {
                            await fetchRoomsByWard(existingLocation.ward_code);
                        }
                    }

                    // ✅ FLOOR LEVEL ROOM
                    if (existingLocation.room_id && !existingLocation.ward_id) {
                        await fetchRoomsByFloor(existingLocation.floor_id);
                    }
                }
            }

        } catch (error) {
            showError("Failed to load location data");
        } finally {
            onLocationOpen();
        }
    };


    const handleSaveLocation = async () => {
        //console.log(locationFormData);
        if (!selectedAsset) return;

        // Validation
        if (!locationFormData.building_id) {
            showError("Building is required");
            return;
        }

        // Additional validations based on location level
        if (locationFormData.location_level !== "BUILDING") {
            if (!locationFormData.floor_code) {
                showError("Floor is required");
                return;
            }
        }

        if (locationFormData.location_level === "WARD" ||
            (locationFormData.location_level === "ROOM" && locationFormData.room_in_floor === "ward")) {
            if (!locationFormData.ward_code) {
                showError("Ward is required");
                return;
            }
        }

        if (locationFormData.location_level === "ROOM") {
            if (!locationFormData.room_id) {
                showError("Room is required");
                return;
            }
        }

        setIsSubmitting(true);
        try {
            const payload = {
                asset_id: selectedAsset.asset_id,
                building_id: locationFormData.building_id,
                building_code: locationFormData.building_code || null,
                floor_id: locationFormData.floor_id || null,
                floor_code: locationFormData.floor_code || null,
                ward_id: locationFormData.ward_id || null,
                ward_code: locationFormData.ward_code || null,
                room_id: locationFormData.room_id || null,
                location_level: locationFormData.location_level,
                assigned_date: locationFormData.assigned_date,
            };

            const response = await assetMasterAPI.assignAssetLocation(
                selectedAsset.asset_id,
                payload
            );

            // ✅ SHOW SUCCESS ONLY IF BACKEND CONFIRMS
            if (response?.data?.success === true) {
                showSuccess(response.data.message || "Location assigned successfully");

                fetchAssets();
                onLocationClose();
                resetLocationForm();
            } else {
                showError(response?.data?.error || "Failed to assign location");
            }

        } catch (error) {
            showError(error?.response?.data?.error || "Failed to assign location");
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetLocationForm = () => {
        setLocationFormData({
            building_id: "",
            building_code: "",
            floor_id: "",
            floor_code: "",
            ward_id: "",
            ward_code: "",
            room_id: "",
            location_level: "BUILDING",
            assigned_date: new Date().toISOString().split('T')[0],
            room_in_floor: "floor",
        });
        setFloors([]);
        setWards([]);
        setRooms([]);
    };
    const resetEditForm = () => {
        setEditFormData({
            asset_id: "",
            asset_code: "",
            asset_name: "",
            category_id: "",
            vendor_id: "",
            brand: "",
            model: "",
            serial_number: "",
            asset_description: "",
            purchase_date: "",
            installation_date: "",
            purchase_cost: "",
            invoice_number: "",
            purchase_order_number: "",
            warranty_start: "",
            warranty_end: "",
            amc_start: "",
            amc_end: "",
            cmc_start: "",
            cmc_end: "",
            current_status: "available",
        });
        setActiveTab(0);
    };

    const nextTab = () => setActiveTab(prev => Math.min(prev + 1, steps.length - 1));
    const prevTab = () => setActiveTab(prev => Math.max(prev - 1, 0));

    const formatCurrency = (amount) => {
        if (!amount) return "N/A";
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount);
    };

    const getSelectValue = (value, options, idField = 'id', labelField = 'name') => {
        if (!value && value !== 0) return null;

        const option = options.find(opt =>
            opt[idField]?.toString() === value?.toString()
        );

        if (!option) return null;

        let label = '';
        if (labelField === 'name') {
            label = option.category_name || option.vendor_name || '';
        } else {
            label = option[labelField] || '';
        }

        return {
            value: option[idField].toString(),
            label: label
        };
    };

    const paginate = (pageNumber) => setCurrentPage(pageNumber);

    const renderPagination = () => {
        const maxPagesToShow = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
        let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);

        if (endPage - startPage + 1 < maxPagesToShow) {
            startPage = Math.max(1, endPage - maxPagesToShow + 1);
        }

        const pageNumbers = [];
        for (let i = startPage; i <= endPage; i++) pageNumbers.push(i);

        return (
            <HStack spacing={2}>
                <Button
                    size="sm"
                    onClick={() => paginate(currentPage - 1)}
                    isDisabled={currentPage === 1}
                    leftIcon={<FiChevronLeft />}
                    variant="outline"
                >
                    Previous
                </Button>

                {startPage > 1 && (
                    <>
                        <Button
                            size="sm"
                            onClick={() => paginate(1)}
                            variant="ghost"
                        >
                            1
                        </Button>
                        {startPage > 2 && <Text color="gray.500">...</Text>}
                    </>
                )}

                {pageNumbers.map(number => (
                    <Button
                        key={number}
                        size="sm"
                        onClick={() => paginate(number)}
                        colorScheme={currentPage === number ? "blue" : "gray"}
                        variant={currentPage === number ? "solid" : "outline"}
                    >
                        {number}
                    </Button>
                ))}

                {endPage < totalPages && (
                    <>
                        {endPage < totalPages - 1 && <Text color="gray.500">...</Text>}
                        <Button
                            size="sm"
                            onClick={() => paginate(totalPages)}
                            variant="ghost"
                        >
                            {totalPages}
                        </Button>
                    </>
                )}

                <Button
                    size="sm"
                    onClick={() => paginate(currentPage + 1)}
                    isDisabled={currentPage === totalPages}
                    rightIcon={<FiChevronRight />}
                    variant="outline"
                >
                    Next
                </Button>
            </HStack>
        );
    };

    // Statistics calculation
    const totalAssets = assets.length;
    const activeAssets = assets.filter(a => a.asset_status === "Active").length;
    const maintenanceAssets = assets.filter(a => a.asset_status === "Out of Service").length;
    const retiredAssets = assets.filter(a => a.asset_status === "Disposed").length;

    const availableAssets = assets.filter(a => a.current_status === "AVAILABLE" || a.current_status === "Available").length;
    const assignedAssets = assets.filter(a => a.current_status === "Assigned").length;
    const underMaintenanceAssets = assets.filter(a => a.current_status === "Under Maintenance").length;

    if (isLoading && assets.length === 0) {
        return (
            <Center h="100vh">
                <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="4px" />
                    <Text color="gray.600">Loading assets inventory...</Text>
                </VStack>
            </Center>
        );
    }

    return (
        <Box bg={bgColor} minH="100vh" py={8}>
            <Container maxW="container.xl">
                {/* Header */}
                <Box mb={8}>
                    <Flex justify="space-between" align="center" mb={4}>
                        <Box>
                            <Breadcrumb separator={<FiChevronRight color="gray.500" />} mb={3}>
                                <BreadcrumbItem>
                                    <BreadcrumbLink href="/assets">Assets</BreadcrumbLink>
                                </BreadcrumbItem>
                                <BreadcrumbItem isCurrentPage>
                                    <BreadcrumbLink>Inventory</BreadcrumbLink>
                                </BreadcrumbItem>
                            </Breadcrumb>
                            <Heading size="xl" color="gray.800">Assets Inventory</Heading>
                            <Text color="gray.600" mt={2}>
                                Manage and monitor all assets in the system
                            </Text>
                        </Box>
                        <HStack spacing={3}>
                            <Button
                                variant="outline"
                                leftIcon={<FiRefreshCw />}
                                onClick={fetchAssets}
                                isLoading={isLoading}
                            >
                                Refresh
                            </Button>
                            <Button
                                colorScheme="blue"
                                leftIcon={<FiDownload />}
                                variant="outline"
                            >
                                Export
                            </Button>
                        </HStack>
                    </Flex>

                    {/* Stats Cards */}
                    <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6} mb={6}>
                        <Card bg="blue.50" border="1px solid" borderColor="blue.200" borderRadius="xl">
                            <CardBody>
                                <Stat>
                                    <StatLabel color="blue.700" fontSize="sm" fontWeight="600">
                                        Total Assets
                                    </StatLabel>
                                    <StatNumber color="blue.800" fontSize="2xl">
                                        {totalAssets}
                                    </StatNumber>
                                    <StatHelpText>
                                        <Text fontSize="xs" color="blue.600">
                                            Registered in system
                                        </Text>
                                    </StatHelpText>
                                </Stat>
                            </CardBody>
                        </Card>
                        <Card bg="green.50" border="1px solid" borderColor="green.200" borderRadius="xl">
                            <CardBody>
                                <Stat>
                                    <StatLabel color="green.700" fontSize="sm" fontWeight="600">
                                        Available
                                    </StatLabel>
                                    <StatNumber color="green.800" fontSize="2xl">
                                        {availableAssets}
                                    </StatNumber>
                                    <StatHelpText>
                                        <Flex align="center">
                                            <Box h={2} w={2} bg="green.400" borderRadius="full" mr={2} />
                                            <Text fontSize="xs" color="green.600">
                                                Ready for assignment
                                            </Text>
                                        </Flex>
                                    </StatHelpText>
                                </Stat>
                            </CardBody>
                        </Card>
                        <Card bg="blue.50" border="1px solid" borderColor="blue.200" borderRadius="xl">
                            <CardBody>
                                <Stat>
                                    <StatLabel color="blue.700" fontSize="sm" fontWeight="600">
                                        Assigned
                                    </StatLabel>
                                    <StatNumber color="blue.800" fontSize="2xl">
                                        {assignedAssets}
                                    </StatNumber>
                                    <StatHelpText>
                                        <Flex align="center">
                                            <Box h={2} w={2} bg="blue.400" borderRadius="full" mr={2} />
                                            <Text fontSize="xs" color="blue.600">
                                                In use
                                            </Text>
                                        </Flex>
                                    </StatHelpText>
                                </Stat>
                            </CardBody>
                        </Card>
                        <Card bg="orange.50" border="1px solid" borderColor="orange.200" borderRadius="xl">
                            <CardBody>
                                <Stat>
                                    <StatLabel color="orange.700" fontSize="sm" fontWeight="600">
                                        Under Maintenance
                                    </StatLabel>
                                    <StatNumber color="orange.800" fontSize="2xl">
                                        {underMaintenanceAssets}
                                    </StatNumber>
                                    <StatHelpText>
                                        <Flex align="center">
                                            <Box h={2} w={2} bg="orange.400" borderRadius="full" mr={2} />
                                            <Text fontSize="xs" color="orange.600">
                                                Require attention
                                            </Text>
                                        </Flex>
                                    </StatHelpText>
                                </Stat>
                            </CardBody>
                        </Card>
                    </SimpleGrid>
                </Box>

                {/* Search and Filter Card */}
                <Card mb={6} border="1px solid" borderColor={borderColor} borderRadius="xl">
                    <CardBody>
                        <Stack direction={{ base: "column", lg: "row" }} spacing={4} align="center">
                            <InputGroup flex={1}>
                                <InputLeftElement pointerEvents="none">
                                    <Icon as={FiSearch} color="gray.400" />
                                </InputLeftElement>
                                <Input
                                    placeholder="Search assets by code, name, serial, model, brand..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    borderRadius="lg"
                                    borderColor="gray.300"
                                    _hover={{ borderColor: "blue.300" }}
                                    _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182ce" }}
                                />
                            </InputGroup>

                            <Select
                                placeholder="System Status"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                width={{ base: "100%", lg: "180px" }}
                                borderRadius="lg"
                                borderColor="gray.300"
                                _hover={{ borderColor: "blue.300" }}
                                _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182ce" }}
                            >
                                <option value="all">All System Status</option>
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                                <option value="Out of Service">Out of Service</option>
                                <option value="Disposed">Disposed</option>
                            </Select>

                            <Select
                                placeholder="Current Status"
                                value={currentStatusFilter}
                                onChange={(e) => setCurrentStatusFilter(e.target.value)}
                                width={{ base: "100%", lg: "200px" }}
                                borderRadius="lg"
                                borderColor="gray.300"
                                _hover={{ borderColor: "blue.300" }}
                                _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182ce" }}
                            >
                                <option value="all">All Current Status</option>
                                {currentStatusOptions.map(option => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </Select>

                            <Select
                                placeholder="Category"
                                value={categoryFilter}
                                onChange={(e) => setCategoryFilter(e.target.value)}
                                width={{ base: "100%", lg: "200px" }}
                                borderRadius="lg"
                                borderColor="gray.300"
                                _hover={{ borderColor: "blue.300" }}
                                _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px #3182ce" }}
                            >
                                <option value="all">All Categories</option>
                                {categories.map(cat => (
                                    <option key={cat.category_id} value={cat.category_id}>
                                        {cat.category_name}
                                    </option>
                                ))}
                            </Select>

                            <Button
                                leftIcon={<FiFilter />}
                                variant="outline"
                                onClick={() => {
                                    setSearchTerm("");
                                    setStatusFilter("all");
                                    setCurrentStatusFilter("all");
                                    setCategoryFilter("all");
                                }}
                                borderRadius="lg"
                                borderColor="gray.300"
                                _hover={{ borderColor: "blue.300" }}
                            >
                                Clear Filters
                            </Button>
                        </Stack>
                    </CardBody>
                </Card>

                {/* Assets Table Card */}
                <Card border="1px solid" borderColor={borderColor} borderRadius="xl" boxShadow="sm">
                    <CardBody p={0}>
                        <Box overflowX="auto">
                            <Table variant="simple">
                                <Thead bg="gray.50">
                                    <Tr>
                                        <Th borderTopLeftRadius="12px" borderColor="gray.200">
                                            <Flex align="center">
                                                <Icon as={FiHash} mr={2} size={14} />
                                                Asset Code
                                            </Flex>
                                        </Th>
                                        <Th borderColor="gray.200">
                                            <Flex align="center">
                                                <Icon as={FiPackage} mr={2} size={14} />
                                                Asset Details
                                            </Flex>
                                        </Th>
                                        <Th borderColor="gray.200">
                                            <Flex align="center">
                                                <Icon as={FiLayers} mr={2} size={14} />
                                                Category
                                            </Flex>
                                        </Th>
                                        <Th borderColor="gray.200">
                                            <Flex align="center">
                                                <Icon as={FiShield} mr={2} size={14} />
                                                Current Status
                                            </Flex>
                                        </Th>
                                        <Th borderColor="gray.200">
                                            <Flex align="center">
                                                <Icon as={FiShield} mr={2} size={14} />
                                                Status
                                            </Flex>
                                        </Th>
                                        <Th borderTopRightRadius="12px" borderColor="gray.200" textAlign="center">
                                            Actions
                                        </Th>
                                    </Tr>
                                </Thead>
                                <Tbody>
                                    {currentAssets.length === 0 ? (
                                        <Tr>
                                            <Td colSpan={6} textAlign="center" py={12}>
                                                <VStack spacing={3}>
                                                    <Icon as={FiAlertCircle} color="gray.400" boxSize={12} />
                                                    <Text color="gray.500" fontSize="lg">
                                                        No assets found
                                                    </Text>
                                                    {(searchTerm || statusFilter !== "all" || currentStatusFilter !== "all" || categoryFilter !== "all") && (
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            colorScheme="blue"
                                                            onClick={() => {
                                                                setSearchTerm("");
                                                                setStatusFilter("all");
                                                                setCurrentStatusFilter("all");
                                                                setCategoryFilter("all");
                                                            }}
                                                        >
                                                            Clear all filters
                                                        </Button>
                                                    )}
                                                </VStack>
                                            </Td>
                                        </Tr>
                                    ) : (
                                        currentAssets.map((asset) => (
                                            <Tr
                                                key={asset.asset_id}
                                                _hover={{ bg: "gray.50" }}
                                                transition="background 0.2s"
                                            >
                                                <Td>
                                                    <VStack align="start" spacing={1}>
                                                        <Text fontWeight="600" color="blue.600">
                                                            {asset.asset_code}
                                                        </Text>
                                                        <Text fontSize="xs" color="gray.600">
                                                            SN: {asset.serial_number || "N/A"}
                                                        </Text>
                                                    </VStack>
                                                </Td>
                                                <Td>
                                                    <VStack align="start" spacing={1}>
                                                        <Text fontWeight="500">{asset.asset_name}</Text>
                                                        <HStack spacing={2}>
                                                            <Text fontSize="sm" color="gray.600">
                                                                {asset.brand && `${asset.brand} • `}{asset.model}
                                                            </Text>
                                                        </HStack>
                                                    </VStack>
                                                </Td>
                                                <Td>
                                                    <Badge colorScheme="blue" variant="subtle" px={3} py={1}>
                                                        {asset.category_name}
                                                    </Badge>
                                                </Td>
                                                <Td>
                                                    <CurrentStatusBadge currentStatus={asset.current_status} />
                                                </Td>
                                                <Td>
                                                    <AssetStatusBadge assetStatus={asset.asset_status} />
                                                </Td>
                                                <Td>
                                                    <HStack spacing={2} justify="center">
                                                        <Tooltip label="Assign Location" hasArrow>
                                                            <IconButton
                                                                icon={<FiMapPin />}
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="purple"
                                                                onClick={() => handleLocationAssign(asset)}
                                                                aria-label="Assign location"
                                                            />
                                                        </Tooltip>
                                                        <Tooltip
                                                            label={asset.asset_status === "Active" ? "Deactivate Asset" : "Activate Asset"}
                                                            hasArrow
                                                        >
                                                            <HStack>
                                                                <Switch
                                                                    isChecked={asset.asset_status === "Active"}
                                                                    colorScheme="green"
                                                                    onChange={() => handleToggleStatus(asset)}
                                                                    isDisabled={isSubmitting && selectedAsset?.asset_id === asset.asset_id}
                                                                />
                                                                <Text fontSize="xs" fontWeight="600">
                                                                    {asset.asset_status === "Active" ? "Active" : "Inactive"}
                                                                </Text>
                                                            </HStack>
                                                        </Tooltip>

                                                        <Tooltip label="View Details" hasArrow>
                                                            <IconButton
                                                                icon={<FiEye />}
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="blue"
                                                                onClick={() => handleView(asset)}
                                                                aria-label="View asset"
                                                            />
                                                        </Tooltip>
                                                        <Tooltip label="Edit Asset" hasArrow>
                                                            <IconButton
                                                                icon={<FiEdit />}
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="green"
                                                                onClick={() => handleEdit(asset)}
                                                                aria-label="Edit asset"
                                                            />
                                                        </Tooltip>
                                                        <Tooltip label="Delete Asset" hasArrow>
                                                            <IconButton
                                                                icon={<FiTrash2 />}
                                                                size="sm"
                                                                variant="ghost"
                                                                colorScheme="red"
                                                                onClick={() => handleDelete(asset)}
                                                                aria-label="Delete asset"
                                                            />
                                                        </Tooltip>
                                                    </HStack>
                                                </Td>
                                            </Tr>
                                        ))
                                    )}
                                </Tbody>
                            </Table>
                        </Box>

                        {/* Pagination and Summary */}
                        <Box p={4} borderTop="1px solid" borderColor={borderColor}>
                            <Flex justify="space-between" align="center">
                                <Text color="gray.500" fontSize="sm">
                                    Showing {currentAssets.length} of {filteredAssets.length} assets
                                    {searchTerm && ` matching "${searchTerm}"`}
                                    {statusFilter !== "all" && ` with system status "${statusFilter}"`}
                                    {currentStatusFilter !== "all" && ` and current status "${currentStatusFilter}"`}
                                </Text>

                                {filteredAssets.length > itemsPerPage && (
                                    <Box>
                                        {renderPagination()}
                                    </Box>
                                )}
                            </Flex>
                        </Box>
                    </CardBody>
                </Card>

                {/* View Asset Modal */}
                <Modal isOpen={isViewOpen} onClose={onViewClose} size="6xl" maxW="90vw">
                    <ModalOverlay />
                    <ModalContent borderRadius="2xl" maxH="90vh" display="flex" flexDirection="column">
                        <ModalHeader bg="blue.50" borderBottom="1px solid" borderColor="blue.200" py={4}>
                            <Flex justify="space-between" align="center">
                                <HStack spacing={4} align="center">
                                    <Box
                                        bg="blue.100"
                                        p={2}
                                        borderRadius="lg"
                                        border="1px solid"
                                        borderColor="blue.300"
                                    >
                                        <Icon as={FiEye} color="blue.600" boxSize={5} />
                                    </Box>
                                    <Box>
                                        <HStack spacing={2} align="baseline">
                                            <Heading size="lg" color="gray.800">
                                                Asset Details
                                            </Heading>
                                            <Badge
                                                colorScheme="blue"
                                                variant="subtle"
                                                fontSize="xs"
                                                px={3}
                                                py={1}
                                                borderRadius="full"
                                            >
                                                VIEW MODE
                                            </Badge>
                                        </HStack>
                                        <HStack spacing={2} align="baseline" mt={1}>
                                            <Text fontSize="lg" fontWeight="600" color="blue.600">
                                                {selectedAsset?.asset_name || "Unnamed Asset"}
                                            </Text>
                                            <Text fontSize="sm" color="gray.500" bg="gray.50" px={2} py={0.5} borderRadius="md">
                                                {selectedAsset?.asset_code || "No Code"}
                                            </Text>
                                        </HStack>
                                    </Box>
                                </HStack>
                            </Flex>
                        </ModalHeader>
                        <ModalCloseButton />

                        <ModalBody overflowY="auto" p={0} flex="1">
                            {selectedAsset && (
                                <Flex direction={{ base: "column", lg: "row" }} h="100%">
                                    {/* Left Column - Basic Info & Status */}
                                    <Box w={{ base: "100%", lg: "40%" }} p={6} borderRight={{ lg: "1px solid" }} borderColor={{ lg: "gray.200" }}>
                                        <VStack spacing={6} align="stretch">
                                            {/* Basic Information Card */}
                                            <Card border="1px solid" borderColor="gray.200" borderRadius="xl">
                                                <CardHeader bg="gray.50" py={3}>
                                                    <HStack>
                                                        <Icon as={FiPackage} color="blue.500" />
                                                        <Heading size="sm">Basic Information</Heading>
                                                    </HStack>
                                                </CardHeader>
                                                <CardBody>
                                                    <VStack spacing={4} align="stretch">
                                                        <Box>
                                                            <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>ASSET CODE</Text>
                                                            <Text fontSize="lg" fontWeight="600" color="blue.600">
                                                                {selectedAsset.asset_code}
                                                            </Text>
                                                        </Box>

                                                        <Box>
                                                            <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>ASSET NAME</Text>
                                                            <Text fontSize="md" fontWeight="500">
                                                                {selectedAsset.asset_name}
                                                            </Text>
                                                        </Box>

                                                        <HStack spacing={6}>
                                                            <Box flex={1}>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>CATEGORY</Text>
                                                                <Badge colorScheme="blue" variant="subtle" px={3} py={1}>
                                                                    {selectedAsset.category_name}
                                                                </Badge>
                                                            </Box>
                                                            <Box flex={1}>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>VENDOR</Text>
                                                                <Text fontSize="sm">{selectedAsset.vendor_name || "N/A"}</Text>
                                                            </Box>
                                                        </HStack>
                                                    </VStack>
                                                </CardBody>
                                            </Card>

                                            {/* Status Information Card */}
                                            <Card border="1px solid" borderColor="gray.200" borderRadius="xl">
                                                <CardHeader bg="gray.50" py={3}>
                                                    <HStack>
                                                        <Icon as={FiShield} color="blue.500" />
                                                        <Heading size="sm">Status Information</Heading>
                                                    </HStack>
                                                </CardHeader>
                                                <CardBody>
                                                    <VStack spacing={4} align="stretch">
                                                        <Box>
                                                            <Text fontSize="xs" fontWeight="600" color="gray.500" mb={2}>SYSTEM STATUS</Text>
                                                            <AssetStatusBadge assetStatus={selectedAsset.asset_status} />
                                                        </Box>

                                                        <Box>
                                                            <Text fontSize="xs" fontWeight="600" color="gray.500" mb={2}>CURRENT STATUS</Text>
                                                            <CurrentStatusBadge currentStatus={selectedAsset.current_status} />
                                                        </Box>

                                                        <Box>
                                                            <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>LAST UPDATED</Text>
                                                            <Text fontSize="sm">{formatDate(selectedAsset.updated_at) || "N/A"}</Text>
                                                        </Box>
                                                    </VStack>
                                                </CardBody>
                                            </Card>

                                            {/* Specifications Card */}
                                            <Card border="1px solid" borderColor="gray.200" borderRadius="xl">
                                                <CardHeader bg="gray.50" py={3}>
                                                    <HStack>
                                                        <Icon as={FiCpu} color="blue.500" />
                                                        <Heading size="sm">Specifications</Heading>
                                                    </HStack>
                                                </CardHeader>
                                                <CardBody>
                                                    <VStack spacing={4} align="stretch">
                                                        <HStack spacing={6}>
                                                            <Box flex={1}>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>BRAND</Text>
                                                                <Text fontSize="sm">{selectedAsset.brand || "N/A"}</Text>
                                                            </Box>
                                                            <Box flex={1}>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>MODEL</Text>
                                                                <Text fontSize="sm">{selectedAsset.model || "N/A"}</Text>
                                                            </Box>
                                                        </HStack>

                                                        <Box>
                                                            <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>SERIAL NUMBER</Text>
                                                            <Text fontSize="sm" fontFamily="mono">{selectedAsset.serial_number || "N/A"}</Text>
                                                        </Box>

                                                        <Box>
                                                            <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>DESCRIPTION</Text>
                                                            <Text fontSize="sm" color="gray.700">
                                                                {selectedAsset.asset_description || "No description available"}
                                                            </Text>
                                                        </Box>
                                                    </VStack>
                                                </CardBody>
                                            </Card>

                                            {/* Location Details Card */}
                                            {(selectedAsset.building_name || selectedAsset.floor_name || selectedAsset.ward_name || selectedAsset.room_name) && (
                                                <Card border="1px solid" borderColor="gray.200" borderRadius="xl">
                                                    <CardHeader bg="gray.50" py={3}>
                                                        <HStack>
                                                            <Icon as={FiMapPin} color="blue.500" />
                                                            <Heading size="sm">Location Details</Heading>
                                                        </HStack>
                                                    </CardHeader>
                                                    <CardBody>
                                                        <VStack spacing={4} align="stretch">
                                                            <Box>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>LOCATION LEVEL</Text>
                                                                <Badge
                                                                    colorScheme="blue"
                                                                    variant="subtle"
                                                                    px={3}
                                                                    py={1}
                                                                    fontSize="sm"
                                                                >
                                                                    {selectedAsset.location_level || "Not Assigned"}
                                                                </Badge>
                                                            </Box>

                                                            <Box>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>CURRENT LOCATION</Text>
                                                                <VStack align="start" spacing={2}>
                                                                    {selectedAsset.building_name && (
                                                                        <HStack spacing={2}>
                                                                            <Icon as={FiHome} size={14} color="blue.500" />
                                                                            <Text fontSize="sm" fontWeight="500">{selectedAsset.building_name}</Text>
                                                                        </HStack>
                                                                    )}
                                                                    {selectedAsset.floor_name && (
                                                                        <HStack spacing={2} ml={4}>
                                                                            <Icon as={FiLayers} size={12} color="blue.400" />
                                                                            <Text fontSize="sm">{selectedAsset.floor_name}</Text>
                                                                        </HStack>
                                                                    )}
                                                                    {selectedAsset.ward_name && (
                                                                        <HStack spacing={2} ml={8}>
                                                                            <Icon as={FiUsers} size={12} color="blue.400" />
                                                                            <Text fontSize="sm">{selectedAsset.ward_name}</Text>
                                                                        </HStack>
                                                                    )}
                                                                    {selectedAsset.room_name && (
                                                                        <HStack spacing={2} ml={12}>
                                                                            <Icon as={FiMapPin} size={12} color="blue.400" />
                                                                            <Text fontSize="sm">{selectedAsset.room_name}</Text>
                                                                        </HStack>
                                                                    )}
                                                                    {!(selectedAsset.building_name || selectedAsset.floor_name || selectedAsset.ward_name || selectedAsset.room_name) && (
                                                                        <Text fontSize="sm" color="gray.500">No location assigned</Text>
                                                                    )}
                                                                </VStack>
                                                            </Box>

                                                            {selectedAsset.assigned_date && (
                                                                <Box>
                                                                    <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>ASSIGNED DATE</Text>
                                                                    <HStack>
                                                                        <Icon as={FiCalendar} size="14px" color="gray.400" />
                                                                        <Text fontSize="sm">{formatDate(selectedAsset.assigned_date)}</Text>
                                                                    </HStack>
                                                                </Box>
                                                            )}
                                                        </VStack>
                                                    </CardBody>
                                                </Card>
                                            )}
                                        </VStack>
                                    </Box>

                                    {/* Right Column - Financial & Warranty Info */}
                                    <Box w={{ base: "100%", lg: "60%" }} p={6}>
                                        <VStack spacing={6} align="stretch">
                                            {/* QR Code Card */}
                                            {selectedAsset.qr_code_url && (
                                                <Card border="1px solid" borderColor="gray.200" borderRadius="xl">
                                                    <CardHeader bg="gray.50" py={3}>
                                                        <HStack>
                                                            <Icon as={FiGrid} color="blue.500" />
                                                            <Heading size="sm">QR Code</Heading>
                                                        </HStack>
                                                    </CardHeader>

                                                    <CardBody>
                                                        <VStack spacing={4} align="center">

                                                            {/* QR Image */}
                                                            <Box
                                                                p={3}
                                                                borderRadius="lg"
                                                                border="1px solid"
                                                                borderColor="gray.200"
                                                                bg="white"
                                                            >
                                                                <Image
                                                                    src={selectedAsset.qr_code_url}
                                                                    alt="QR Code"
                                                                    boxSize="180px"
                                                                    objectFit="contain"
                                                                />
                                                            </Box>

                                                            {/* Label */}
                                                            <Text fontSize="sm" color="gray.600">
                                                                Scan to view full asset information
                                                            </Text>

                                                            {/* Download Button */}
                                                            <Button
                                                                leftIcon={<FiDownload />}
                                                                size="sm"
                                                                colorScheme="blue"
                                                                onClick={() => {
                                                                    const a = document.createElement("a");
                                                                    a.href = selectedAsset.qr_code_url;
                                                                    a.download = `${selectedAsset.asset_code}_QR.png`;
                                                                    a.click();
                                                                }}
                                                            >
                                                                Download QR Code
                                                            </Button>
                                                        </VStack>
                                                    </CardBody>
                                                </Card>
                                            )}

                                            {/* Purchase Information Card */}
                                            <Card border="1px solid" borderColor="gray.200" borderRadius="xl">
                                                <CardHeader bg="gray.50" py={3}>
                                                    <HStack>
                                                        <Icon as={FiShoppingCart} color="blue.500" />
                                                        <Heading size="sm">Purchase Information</Heading>
                                                    </HStack>
                                                </CardHeader>
                                                <CardBody>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                        <VStack spacing={4} align="stretch">
                                                            <Box>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>PURCHASE DATE</Text>
                                                                <HStack>
                                                                    <Icon as={FiCalendar} size="14px" color="gray.400" />
                                                                    <Text fontSize="sm">{formatDate(selectedAsset.purchase_date)}</Text>
                                                                </HStack>
                                                            </Box>

                                                            <Box>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>INSTALLATION DATE</Text>
                                                                <HStack>
                                                                    <Icon as={FiCalendar} size="14px" color="gray.400" />
                                                                    <Text fontSize="sm">{formatDate(selectedAsset.installation_date)}</Text>
                                                                </HStack>
                                                            </Box>
                                                        </VStack>

                                                        <VStack spacing={4} align="stretch">
                                                            <Box>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>PURCHASE COST</Text>
                                                                <HStack>
                                                                    <Icon as={FiDollarSign} size="14px" color="gray.400" />
                                                                    <Text fontSize="sm" fontWeight="600">
                                                                        {formatCurrency(selectedAsset.purchase_cost)}
                                                                    </Text>
                                                                </HStack>
                                                            </Box>

                                                            <Box>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>INVOICE NUMBER</Text>
                                                                <HStack>
                                                                    <Icon as={FiFileText} size="14px" color="gray.400" />
                                                                    <Text fontSize="sm">{selectedAsset.invoice_number || "N/A"}</Text>
                                                                </HStack>
                                                            </Box>
                                                        </VStack>
                                                    </SimpleGrid>

                                                    {selectedAsset.purchase_order_number && (
                                                        <Box mt={4}>
                                                            <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>PURCHASE ORDER</Text>
                                                            <Text fontSize="sm">{selectedAsset.purchase_order_number}</Text>
                                                        </Box>
                                                    )}
                                                </CardBody>
                                            </Card>

                                            {/* Warranty, AMC & CMC Information */}
                                            {(selectedAsset.warranty_start || selectedAsset.warranty_end || selectedAsset.amc_start || selectedAsset.amc_end || selectedAsset.cmc_start || selectedAsset.cmc_end) && (
                                                <Card border="1px solid" borderColor="gray.200" borderRadius="xl">
                                                    <CardHeader bg="gray.50" py={3}>
                                                        <HStack>
                                                            <Icon as={FiShieldIcon} color="blue.500" />
                                                            <Heading size="sm">Maintenance & Support Contracts</Heading>
                                                        </HStack>
                                                    </CardHeader>
                                                    <CardBody>
                                                        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
                                                            {/* Warranty Section */}
                                                            {(selectedAsset.warranty_start || selectedAsset.warranty_end) && (
                                                                <VStack spacing={4} align="stretch">
                                                                    <Heading size="xs" color="gray.600">WARRANTY PERIOD</Heading>
                                                                    <Box>
                                                                        <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>START DATE</Text>
                                                                        <Text fontSize="sm">{formatDate(selectedAsset.warranty_start)}</Text>
                                                                    </Box>
                                                                    <Box>
                                                                        <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>END DATE</Text>
                                                                        <Text fontSize="sm">{formatDate(selectedAsset.warranty_end)}</Text>
                                                                    </Box>
                                                                </VStack>
                                                            )}

                                                            {/* AMC Section */}
                                                            {(selectedAsset.amc_start || selectedAsset.amc_end) && (
                                                                <VStack spacing={4} align="stretch">
                                                                    <Heading size="xs" color="gray.600">AMC PERIOD</Heading>
                                                                    <Box>
                                                                        <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>START DATE</Text>
                                                                        <Text fontSize="sm">{formatDate(selectedAsset.amc_start)}</Text>
                                                                    </Box>
                                                                    <Box>
                                                                        <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>END DATE</Text>
                                                                        <Text fontSize="sm">{formatDate(selectedAsset.amc_end)}</Text>
                                                                    </Box>
                                                                </VStack>
                                                            )}

                                                            {/* CMC Section */}
                                                            {(selectedAsset.cmc_start || selectedAsset.cmc_end) && (
                                                                <VStack spacing={4} align="stretch">
                                                                    <Heading size="xs" color="gray.600">CMC PERIOD</Heading>
                                                                    <Box>
                                                                        <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>START DATE</Text>
                                                                        <Text fontSize="sm">{formatDate(selectedAsset.cmc_start)}</Text>
                                                                    </Box>
                                                                    <Box>
                                                                        <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>END DATE</Text>
                                                                        <Text fontSize="sm">{formatDate(selectedAsset.cmc_end)}</Text>
                                                                    </Box>
                                                                </VStack>
                                                            )}
                                                        </SimpleGrid>
                                                    </CardBody>
                                                </Card>
                                            )}

                                            {/* Audit Information Card */}
                                            <Card border="1px solid" borderColor="gray.200" borderRadius="xl">
                                                <CardHeader bg="gray.50" py={3}>
                                                    <HStack>
                                                        <Icon as={FiInfo} color="blue.500" />
                                                        <Heading size="sm">Audit Information</Heading>
                                                    </HStack>
                                                </CardHeader>
                                                <CardBody>
                                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                        <VStack spacing={4} align="stretch">
                                                            <Box>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>CREATED AT</Text>
                                                                <HStack>
                                                                    <Icon as={FiCalendar} size="14px" color="gray.400" />
                                                                    <Text fontSize="sm">{formatDate(selectedAsset.created_at)}</Text>
                                                                </HStack>
                                                            </Box>

                                                            <Box>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>CREATED BY</Text>
                                                                <Text fontSize="sm">{selectedAsset.created_by_name || "System"}</Text>
                                                            </Box>
                                                        </VStack>

                                                        <VStack spacing={4} align="stretch">
                                                            <Box>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>LAST UPDATED</Text>
                                                                <HStack>
                                                                    <Icon as={FiCalendar} size="14px" color="gray.400" />
                                                                    <Text fontSize="sm">{formatDate(selectedAsset.updated_at) || "N/A"}</Text>
                                                                </HStack>
                                                            </Box>

                                                            <Box>
                                                                <Text fontSize="xs" fontWeight="600" color="gray.500" mb={1}>UPDATED BY</Text>
                                                                <Text fontSize="sm">{selectedAsset.updated_by_name || "N/A"}</Text>
                                                            </Box>
                                                        </VStack>
                                                    </SimpleGrid>
                                                </CardBody>
                                            </Card>
                                        </VStack>
                                    </Box>
                                </Flex>
                            )}
                        </ModalBody>

                        <ModalFooter borderTop="1px solid" borderColor="gray.200" py={4}>
                            <HStack spacing={3} w="100%" justify="space-between">
                                <HStack spacing={3}>
                                    <Button
                                        variant="outline"
                                        leftIcon={<FiMapPin />}
                                        onClick={() => {
                                            onViewClose();
                                            handleLocationAssign(selectedAsset);
                                        }}
                                        colorScheme="purple"
                                        size="md"
                                    >
                                        {selectedAsset?.building_name ? "Update Location" : "Assign Location"}
                                    </Button>
                                </HStack>

                                <HStack spacing={3}>
                                    <Button
                                        colorScheme="blue"
                                        onClick={() => {
                                            onViewClose();
                                            handleEdit(selectedAsset);
                                        }}
                                        leftIcon={<FiEdit />}
                                        size="md"
                                    >
                                        Edit Asset
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={onViewClose}
                                        borderColor="gray.300"
                                        _hover={{ borderColor: "blue.300" }}
                                        size="md"
                                    >
                                        Close
                                    </Button>
                                </HStack>
                            </HStack>
                        </ModalFooter>
                    </ModalContent>
                </Modal>

                {/* Edit Asset Modal */}
                <Modal isOpen={isEditOpen} onClose={onEditClose} size="full">
                    <ModalOverlay />
                    <ModalContent maxW="90vw" h="90vh" borderRadius="2xl">
                        <ModalHeader bg="blue.50" borderBottom="1px solid" borderColor="blue.200">
                            <Flex justify="space-between" align="center">
                                <HStack spacing={4} align="center">
                                    <Flex
                                        align="center"
                                        justify="center"
                                        bg="blue.50"
                                        p={3}
                                        borderRadius="lg"
                                        border="1px solid"
                                        borderColor="blue.200"
                                        boxShadow="sm"
                                    >
                                        <Icon as={FiEdit} color="blue.600" boxSize={6} />
                                    </Flex>

                                    <Box>
                                        <Flex align="center" gap={3} mb={1}>
                                            <Heading size="lg" color="gray.800" fontWeight="500">
                                                Edit Asset
                                            </Heading>
                                            <Divider orientation="vertical" h="20px" borderColor="gray.300" />
                                            <Text
                                                fontSize="md"
                                                color="gray.600"
                                                fontWeight="500"
                                                maxW="250px"
                                                isTruncated
                                            >
                                                {editFormData.asset_name || "Unnamed Asset"}
                                            </Text>
                                        </Flex>

                                        <Flex align="center" gap={2}>
                                            <Badge
                                                colorScheme="blue"
                                                variant="solid"
                                                fontSize="xs"
                                                px={3}
                                                py={1}
                                                borderRadius="full"
                                                boxShadow="xs"
                                            >
                                                Code: {editFormData.asset_code || "N/A"}
                                            </Badge>

                                        </Flex>
                                    </Box>
                                </HStack>

                                <Badge colorScheme="blue" fontSize="md" px={3} py={1} borderRadius="full">
                                    Step {activeTab + 1} of {steps.length}
                                </Badge>
                            </Flex>
                        </ModalHeader>
                        <ModalCloseButton />
                        <ModalBody overflowY="auto" p={0}>
                            <VStack spacing={6} p={6} align="stretch">

                                {/* Progress Steps */}
                                <Stepper index={activeTab} size="sm" colorScheme="blue" mb={6}>
                                    {steps.map((step, index) => (
                                        <Step key={index}>
                                            <StepIndicator>
                                                <StepStatus
                                                    complete={<StepIcon />}
                                                    incomplete={<StepNumber />}
                                                    active={<StepNumber />}
                                                />
                                            </StepIndicator>
                                            <Box flexShrink="0">
                                                <StepTitle fontSize="sm">{step.title}</StepTitle>
                                                <StepDescription fontSize="xs">{step.description}</StepDescription>
                                            </Box>
                                            <StepSeparator />
                                        </Step>
                                    ))}
                                </Stepper>

                                {/* Tabs */}
                                <Tabs index={activeTab} onChange={setActiveTab} variant="unstyled">
                                    <TabList bg="blue.50" p={4} borderRadius="lg" border="1px solid" borderColor="blue.200">
                                        {steps.map((step, index) => (
                                            <Tab
                                                key={index}
                                                _selected={{
                                                    color: "blue.600",
                                                    bg: "white",
                                                    boxShadow: "sm",
                                                    borderRadius: "md",
                                                    border: "1px solid",
                                                    borderColor: "blue.200"
                                                }}
                                                py={3}
                                                px={4}
                                                mr={2}
                                                borderRadius="md"
                                                fontWeight="600"
                                            >
                                                <Flex align="center">
                                                    <Box mr={2} fontSize="sm" fontWeight="bold" color="blue.500">
                                                        {index + 1}
                                                    </Box>
                                                    {step.title}
                                                </Flex>
                                            </Tab>
                                        ))}
                                    </TabList>

                                    <TabPanels>
                                        {/* Basic Info */}
                                        <TabPanel p={6}>
                                            <SectionCard
                                                title="Asset Information"
                                                subtitle="Core identification details"
                                                icon={FiPackage}
                                                badge="Required"
                                            >
                                                <InputField
                                                    label="Category"
                                                    isRequired
                                                    icon={FiLayers}
                                                    helperText="Select the asset category"
                                                >
                                                    <ReactSelect
                                                        styles={chakraSelectStyle}
                                                        options={categories.map(c => ({
                                                            value: c.category_id,
                                                            label: c.category_name
                                                        }))}
                                                        value={getSelectValue(editFormData.category_id, categories, 'category_id', 'category_name')}
                                                        onChange={(selected) => handleEditFormChange('category_id', selected ? parseInt(selected.value) : "")}
                                                        placeholder="Select category..."
                                                        menuPortalTarget={document.body}
                                                        isDisabled={true}
                                                    />
                                                </InputField>
                                                <InputField
                                                    label="Subcategory"
                                                    isRequired
                                                    icon={FiLayers}
                                                    helperText="Select the asset subcategory"
                                                >
                                                    <ReactSelect
                                                        styles={chakraSelectStyle}
                                                        options={subcategories.map(c => ({
                                                            value: c.subcategory_id,
                                                            label: c.subcategory_name
                                                        }))}
                                                        value={getSelectValue(editFormData.subcategory_id, subcategories, 'subcategory_id', 'subcategory_name')}
                                                        onChange={(selected) => handleEditFormChange('subcategory_id', selected ? parseInt(selected.value) : "")}
                                                        placeholder="Select subcategory..."
                                                        menuPortalTarget={document.body}
                                                        isDisabled={true}
                                                    />

                                                </InputField>


                                                <InputField
                                                    label="Asset Name"
                                                    isRequired
                                                    icon={FiBriefcase}
                                                    helperText="Asset display name"
                                                >
                                                    <Input
                                                        value={editFormData.asset_name}
                                                        onChange={(e) => handleEditFormChange('asset_name', e.target.value)}
                                                        placeholder="Enter asset name"
                                                        border="none"
                                                        _focus={{ boxShadow: "none" }}
                                                        isReadOnly
                                                        cursor="not-allowed"
                                                    />
                                                </InputField>

                                                <InputField
                                                    label="Asset Code"
                                                    isRequired
                                                    icon={FiHash}
                                                    helperText="Unique identifier for the asset"
                                                >
                                                    <Input
                                                        value={editFormData.asset_code}
                                                        onChange={(e) => handleEditFormChange('asset_code', e.target.value.toUpperCase())}
                                                        placeholder="e.g., AST-2024-001"
                                                        border="none"
                                                        _focus={{ boxShadow: "none" }}
                                                    />
                                                </InputField>

                                                <InputField
                                                    label="Vendor"
                                                    isRequired
                                                    icon={FiTruck}
                                                    helperText="Asset supplier or vendor"
                                                >
                                                    <ReactSelect
                                                        styles={chakraSelectStyle}
                                                        options={vendors.map(v => ({
                                                            value: v.vendor_id,
                                                            label: v.vendor_name
                                                        }))}
                                                        value={getSelectValue(editFormData.vendor_id, vendors, 'vendor_id', 'vendor_name')}
                                                        onChange={(selected) => handleEditFormChange('vendor_id', selected ? parseInt(selected.value) : "")}
                                                        placeholder="Select vendor..."
                                                        menuPortalTarget={document.body}
                                                    />
                                                </InputField>

                                                <InputField
                                                    label="Current Status"
                                                    isRequired
                                                    icon={FiShield}
                                                    helperText="Current operational status"
                                                >
                                                    <Select
                                                        value={editFormData.current_status}
                                                        onChange={(e) => handleEditFormChange('current_status', e.target.value)}
                                                        border="none"
                                                        _focus={{ boxShadow: "none" }}
                                                    >
                                                        {currentStatusOptions.map(option => (
                                                            <option key={option.value} value={option.value}>
                                                                {option.label}
                                                            </option>
                                                        ))}
                                                    </Select>
                                                </InputField>
                                            </SectionCard>
                                        </TabPanel>

                                        {/* Specifications */}
                                        <TabPanel p={6}>
                                            <SectionCard
                                                title="Technical Specifications"
                                                subtitle="Hardware and model details"
                                                icon={FiCpu}
                                                badge="Required"
                                            >
                                                <InputField
                                                    label="Brand"
                                                    icon={FiTag}
                                                    helperText="Manufacturer brand name"
                                                >
                                                    <Input
                                                        value={editFormData.brand}
                                                        onChange={(e) => handleEditFormChange('brand', e.target.value)}
                                                        placeholder="e.g., Dell, HP, Lenovo"
                                                        border="none"
                                                        _focus={{ boxShadow: "none" }}
                                                    />
                                                </InputField>

                                                <InputField
                                                    label="Model"
                                                    isRequired
                                                    icon={FiSettings}
                                                    helperText="Specific model number"
                                                >
                                                    <Input
                                                        value={editFormData.model}
                                                        onChange={(e) => handleEditFormChange('model', e.target.value)}
                                                        placeholder="e.g., OptiPlex 7090"
                                                        border="none"
                                                        _focus={{ boxShadow: "none" }}
                                                    />
                                                </InputField>

                                                <InputField
                                                    label="Serial Number"
                                                    isRequired
                                                    icon={FiHash}
                                                    helperText="Unique serial identifier"
                                                >
                                                    <Input
                                                        value={editFormData.serial_number}
                                                        onChange={(e) => handleEditFormChange('serial_number', e.target.value)}
                                                        placeholder="Enter serial number"
                                                        border="none"
                                                        _focus={{ boxShadow: "none" }}
                                                    />
                                                </InputField>

                                                <InputField
                                                    label="Description"
                                                    icon={FiFileText}
                                                    helperText="Additional notes or specifications"
                                                >
                                                    <Textarea
                                                        value={editFormData.asset_description}
                                                        onChange={(e) => handleEditFormChange('asset_description', e.target.value)}
                                                        placeholder="Describe the asset features and specifications..."
                                                        border="none"
                                                        resize="vertical"
                                                        minH="120px"
                                                        _focus={{ boxShadow: "none" }}
                                                    />
                                                </InputField>
                                            </SectionCard>
                                        </TabPanel>

                                        {/* Purchase Details */}
                                        <TabPanel p={6}>
                                            <SectionCard
                                                title="Purchase Information"
                                                subtitle="Financial and procurement details"
                                                icon={FiShoppingCart}
                                                badge="Optional"
                                            >
                                                <InputField
                                                    label="Purchase Date"
                                                    icon={FiCalendar}
                                                >
                                                    <Input
                                                        type="date"
                                                        value={editFormData.purchase_date}
                                                        onChange={(e) => handleEditFormChange('purchase_date', e.target.value)}
                                                        border="none"
                                                        _focus={{ boxShadow: "none" }}
                                                    />
                                                </InputField>

                                                <InputField
                                                    label="Installation Date"
                                                    icon={FiCalendar}
                                                >
                                                    <Input
                                                        type="date"
                                                        value={editFormData.installation_date}
                                                        onChange={(e) => handleEditFormChange('installation_date', e.target.value)}
                                                        border="none"
                                                        _focus={{ boxShadow: "none" }}
                                                    />
                                                </InputField>

                                                <InputField
                                                    label="Purchase Cost"
                                                    icon={FiDollarSign}
                                                >
                                                    <NumberInput
                                                        value={editFormData.purchase_cost}
                                                        onChange={(v) => handleEditFormChange('purchase_cost', v)}
                                                    >
                                                        <NumberInputField border="none" _focus={{ boxShadow: "none" }} />
                                                    </NumberInput>
                                                </InputField>

                                                <InputField
                                                    label="Invoice Number"
                                                    icon={FiFileText}
                                                >
                                                    <Input
                                                        value={editFormData.invoice_number}
                                                        onChange={(e) => handleEditFormChange('invoice_number', e.target.value)}
                                                        border="none"
                                                        _focus={{ boxShadow: "none" }}
                                                    />
                                                </InputField>

                                                {/* ✅ ADDED: Purchase Order Number */}
                                                <InputField
                                                    label="Purchase Order Number"
                                                    icon={FiFileText}
                                                >
                                                    <Input
                                                        value={editFormData.purchase_order_number}
                                                        onChange={(e) =>
                                                            handleEditFormChange('purchase_order_number', e.target.value)
                                                        }
                                                        border="none"
                                                        _focus={{ boxShadow: "none" }}
                                                    />
                                                </InputField>
                                            </SectionCard>
                                        </TabPanel>


                                        {/* Warranty & AMC & CMC */}
                                        <TabPanel p={6}>
                                            <HStack spacing={6}>
                                                <SectionCard
                                                    title="Warranty Details"
                                                    subtitle="Manufacturer warranty period"
                                                    icon={FiShieldIcon}
                                                    badge="Optional"
                                                >
                                                    <InputField
                                                        label="Warranty Start"
                                                        icon={FiCalendar}
                                                    >
                                                        <Input
                                                            type="date"
                                                            value={editFormData.warranty_start}
                                                            onChange={(e) => handleEditFormChange('warranty_start', e.target.value)}
                                                            border="none"
                                                            _focus={{ boxShadow: "none" }}
                                                        />
                                                    </InputField>

                                                    <InputField
                                                        label="Warranty End"
                                                        icon={FiCalendar}
                                                    >
                                                        <Input
                                                            type="date"
                                                            value={editFormData.warranty_end}
                                                            onChange={(e) => handleEditFormChange('warranty_end', e.target.value)}
                                                            border="none"
                                                            _focus={{ boxShadow: "none" }}
                                                        />
                                                    </InputField>
                                                </SectionCard>

                                                <SectionCard
                                                    title="AMC Details"
                                                    subtitle="Annual Maintenance Contract"
                                                    icon={FiBriefcase}
                                                    badge="Optional"
                                                >
                                                    <InputField
                                                        label="AMC Start"
                                                        icon={FiCalendar}
                                                    >
                                                        <Input
                                                            type="date"
                                                            value={editFormData.amc_start}
                                                            onChange={(e) => handleEditFormChange('amc_start', e.target.value)}
                                                            border="none"
                                                            _focus={{ boxShadow: "none" }}
                                                        />
                                                    </InputField>

                                                    <InputField
                                                        label="AMC End"
                                                        icon={FiCalendar}
                                                    >
                                                        <Input
                                                            type="date"
                                                            value={editFormData.amc_end}
                                                            onChange={(e) => handleEditFormChange('amc_end', e.target.value)}
                                                            border="none"
                                                            _focus={{ boxShadow: "none" }}
                                                        />
                                                    </InputField>
                                                </SectionCard>
                                                <SectionCard
                                                    title="CMC Details"
                                                    subtitle="Comprehensive Maintenance Contract"
                                                    icon={FiBriefcase}
                                                    badge="Optional"
                                                >
                                                    <InputField
                                                        label="CMC Start"
                                                        icon={FiCalendar}
                                                    >
                                                        <Input
                                                            type="date"
                                                            value={editFormData.cmc_start}
                                                            onChange={(e) => handleEditFormChange('cmc_start', e.target.value)}
                                                            border="none"
                                                            _focus={{ boxShadow: "none" }}
                                                        />
                                                    </InputField>

                                                    <InputField
                                                        label="CMC End"
                                                        icon={FiCalendar}
                                                    >
                                                        <Input
                                                            type="date"
                                                            value={editFormData.cmc_end}
                                                            onChange={(e) => handleEditFormChange('cmc_end', e.target.value)}
                                                            border="none"
                                                            _focus={{ boxShadow: "none" }}
                                                        />
                                                    </InputField>
                                                </SectionCard>

                                            </HStack>
                                        </TabPanel>
                                    </TabPanels>
                                </Tabs>
                            </VStack>
                        </ModalBody>
                        <ModalFooter p={6} borderTop="1px solid" borderColor="gray.200">
                            <Flex justify="space-between" w="100%">
                                <Flex gap={3}>
                                    {activeTab > 0 && (
                                        <Button
                                            leftIcon={<FiArrowLeft />}
                                            onClick={prevTab}
                                            variant="outline"
                                            borderColor="gray.300"
                                            _hover={{ borderColor: "blue.300" }}
                                        >
                                            Previous
                                        </Button>
                                    )}
                                    <Button
                                        variant="outline"
                                        onClick={onEditClose}
                                        borderColor="gray.300"
                                        _hover={{ borderColor: "blue.300" }}
                                    >
                                        Cancel
                                    </Button>
                                </Flex>

                                <Flex gap={3}>
                                    {activeTab < steps.length - 1 && (
                                        <Button
                                            rightIcon={<FiChevronRightIcon />}
                                            onClick={nextTab}
                                            colorScheme="blue"
                                            variant="outline"
                                        >
                                            Next Step
                                        </Button>
                                    )}
                                    <Button
                                        colorScheme="blue"
                                        onClick={handleEditSave}
                                        isLoading={isSubmitting}
                                        leftIcon={<FiSave />}
                                        loadingText="Updating..."
                                        px={6}
                                    >
                                        Update Asset
                                    </Button>
                                </Flex>
                            </Flex>
                        </ModalFooter>
                    </ModalContent>
                </Modal>

                {/* Delete Confirmation Modal */}
                <Modal isOpen={isDeleteOpen} onClose={onDeleteClose} size="md">
                    <ModalOverlay />
                    <ModalContent borderRadius="xl">
                        <ModalHeader>
                            <HStack>
                                <Icon as={FiTrash2} color="red.500" />
                                <Text fontSize="lg" fontWeight="600">Delete Asset</Text>
                            </HStack>
                        </ModalHeader>
                        <ModalCloseButton />
                        <ModalBody>
                            <Alert status="warning" borderRadius="lg" mb={4}>
                                <AlertIcon />
                                <Box>
                                    <AlertTitle>Warning!</AlertTitle>
                                    <AlertDescription>
                                        This action cannot be undone. All associated data will be permanently removed.
                                    </AlertDescription>
                                </Box>
                            </Alert>

                            {selectedAsset && (
                                <Box p={4} bg="red.50" borderRadius="lg" border="1px solid" borderColor="red.200">
                                    <HStack spacing={3} mb={3}>
                                        <Avatar size="sm" bg="red.100" icon={<FiPackage />} />
                                        <Box>
                                            <Text fontWeight="600" color="red.800">{selectedAsset.asset_name}</Text>
                                            <Text fontSize="sm" color="red.600">
                                                {selectedAsset.asset_code} • {selectedAsset.model}
                                            </Text>
                                        </Box>
                                    </HStack>
                                    <Divider borderColor="red.200" my={3} />
                                    <SimpleGrid columns={2} spacing={3}>
                                        <Box>
                                            <Text fontSize="xs" color="gray.600">Category</Text>
                                            <Text fontSize="sm" fontWeight="500">{selectedAsset.category_name}</Text>
                                        </Box>
                                        <Box>
                                            <Text fontSize="xs" color="gray.600">System Status</Text>
                                            <StatusBadge status={selectedAsset.asset_status} />
                                        </Box>
                                        <Box>
                                            <Text fontSize="xs" color="gray.600">Current Status</Text>
                                            <CurrentStatusBadge currentStatus={selectedAsset.current_status} />
                                        </Box>
                                        <Box>
                                            <Text fontSize="xs" color="gray.600">Cost</Text>
                                            <Text fontSize="sm">{formatCurrency(selectedAsset.purchase_cost)}</Text>
                                        </Box>
                                    </SimpleGrid>
                                </Box>
                            )}
                        </ModalBody>
                        <ModalFooter>
                            <Button
                                variant="outline"
                                mr={3}
                                onClick={onDeleteClose}
                                borderColor="gray.300"
                                _hover={{ borderColor: "blue.300" }}
                            >
                                Cancel
                            </Button>
                            <Button
                                colorScheme="red"
                                onClick={confirmDelete}
                                isLoading={isSubmitting}
                                loadingText="Deleting..."
                                leftIcon={<FiTrash2 />}
                            >
                                Delete Asset
                            </Button>
                        </ModalFooter>
                    </ModalContent>
                </Modal>
                {/* Location Assignment Modal */}
                <Modal isOpen={isLocationOpen} onClose={onLocationClose} size="6xl" maxW="90vw">
                    <ModalOverlay />
                    <ModalContent borderRadius="2xl" maxH="90vh" display="flex" flexDirection="column">
                        <ModalHeader bg="blue.50" borderBottom="1px solid" borderColor="blue.200" py={4}>
                            <HStack spacing={3}>
                                <Icon as={FiMapPin} color="blue.500" boxSize={6} />
                                <Box>
                                    <Heading size="lg">Assign Location</Heading>
                                    <Text fontSize="md" color="gray.600" mt={1}>
                                        {selectedAsset?.asset_name} ({selectedAsset?.asset_code})
                                    </Text>
                                </Box>
                            </HStack>
                        </ModalHeader>
                        <ModalCloseButton />
                        <ModalBody overflowY="auto" p={0} flex="1">
                            <Flex direction={{ base: "column", lg: "row" }} h="100%">
                                {/* Left Column - Asset Info */}
                                <Box w={{ base: "100%", lg: "35%" }} p={6} borderRight={{ lg: "1px solid" }} borderColor={{ lg: "gray.200" }}>
                                    <VStack spacing={6} align="stretch" h="100%">
                                        {/* Asset Summary Card */}
                                        <Card border="1px solid" borderColor="blue.200" borderRadius="xl" h="100%">
                                            <CardHeader bg="blue.50" py={3}>
                                                <HStack>
                                                    <Icon as={FiPackage} color="blue.500" />
                                                    <Heading size="md">Asset Information</Heading>
                                                </HStack>
                                            </CardHeader>
                                            <CardBody>
                                                <VStack spacing={4} align="stretch">
                                                    <Box>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.500" mb={1}>
                                                            ASSET NAME
                                                        </Text>
                                                        <Text fontSize="lg" fontWeight="600" color="blue.600">
                                                            {selectedAsset?.asset_name}
                                                        </Text>
                                                    </Box>

                                                    <Box>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.500" mb={1}>
                                                            ASSET CODE
                                                        </Text>
                                                        <Badge colorScheme="blue" variant="subtle" fontSize="md" px={3} py={1}>
                                                            {selectedAsset?.asset_code}
                                                        </Badge>
                                                    </Box>

                                                    <Box>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.500" mb={1}>
                                                            CATEGORY
                                                        </Text>
                                                        <Text fontSize="md">{selectedAsset?.category_name || "N/A"}</Text>
                                                    </Box>

                                                    <Box>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.500" mb={1}>
                                                            CURRENT STATUS
                                                        </Text>
                                                        <CurrentStatusBadge currentStatus={selectedAsset?.current_status} />
                                                    </Box>

                                                    <Box>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.500" mb={1}>
                                                            MODEL & SERIAL
                                                        </Text>
                                                        <VStack align="start" spacing={1}>
                                                            <Text fontSize="sm">{selectedAsset?.model || "N/A"}</Text>
                                                            <Text fontSize="sm" color="gray.600">
                                                                SN: {selectedAsset?.serial_number || "N/A"}
                                                            </Text>
                                                        </VStack>
                                                    </Box>

                                                    {/* Current Location Display (if exists) */}
                                                    {selectedAsset?.building_name && (
                                                        <Box mt={4} pt={4} borderTop="1px solid" borderColor="gray.200">
                                                            <Text fontSize="sm" fontWeight="600" color="gray.500" mb={2}>
                                                                CURRENT LOCATION
                                                            </Text>
                                                            <VStack align="start" spacing={1}>
                                                                <HStack spacing={2}>
                                                                    <Icon as={FiHome} size={14} color="blue.500" />
                                                                    <Text fontSize="sm">{selectedAsset.building_name}</Text>
                                                                </HStack>
                                                                {selectedAsset.floor_name && (
                                                                    <HStack spacing={2} ml={4}>
                                                                        <Icon as={FiLayers} size={12} color="blue.400" />
                                                                        <Text fontSize="sm">{selectedAsset.floor_name}</Text>
                                                                    </HStack>
                                                                )}
                                                                {selectedAsset.ward_name && (
                                                                    <HStack spacing={2} ml={8}>
                                                                        <Icon as={FiUsers} size={12} color="blue.400" />
                                                                        <Text fontSize="sm">{selectedAsset.ward_name}</Text>
                                                                    </HStack>
                                                                )}
                                                                {selectedAsset.room_name && (
                                                                    <HStack spacing={2} ml={12}>
                                                                        <Icon as={FiMapPin} size={12} color="blue.400" />
                                                                        <Text fontSize="sm">{selectedAsset.room_name}</Text>
                                                                    </HStack>
                                                                )}
                                                            </VStack>
                                                        </Box>
                                                    )}
                                                </VStack>
                                            </CardBody>
                                        </Card>
                                    </VStack>
                                </Box>

                                {/* Right Column - Location Form */}
                                <Box w={{ base: "100%", lg: "65%" }} p={6}>
                                    <VStack spacing={6} align="stretch">
                                        {/* Location Form */}
                                        <Card border="1px solid" borderColor="blue.200" borderRadius="xl">
                                            <CardHeader bg="blue.50" py={3}>
                                                <HStack>
                                                    <Icon as={FiMapPin} color="blue.500" />
                                                    <Heading size="md">New Location Details</Heading>
                                                </HStack>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                    {/* Location Level Selection */}

                                                    <InputField
                                                        label="Location Level"
                                                        isRequired
                                                        icon={FiLayers}
                                                        helperText="Select at which level you want to assign the asset"
                                                    >
                                                        <ReactSelect
                                                            styles={chakraSelectStyle}
                                                            options={[
                                                                { value: "BUILDING", label: "Building Level" },
                                                                { value: "FLOOR", label: "Floor Level" },
                                                                { value: "WARD", label: "Ward Level" },
                                                                { value: "ROOM", label: "Room Level" }
                                                            ]}
                                                            value={locationFormData.location_level
                                                                ? {
                                                                    value: locationFormData.location_level,
                                                                    label: locationFormData.location_level === "BUILDING" ? "Building Level" :
                                                                        locationFormData.location_level === "FLOOR" ? "Floor Level" :
                                                                            locationFormData.location_level === "WARD" ? "Ward Level" :
                                                                                locationFormData.location_level === "ROOM" ? "Room Level" : ""
                                                                }
                                                                : null
                                                            }
                                                            onChange={async (selected) => {
                                                                const level = selected?.value || "";

                                                                // Reset ALL form data when level changes
                                                                setLocationFormData({
                                                                    building_id: "",
                                                                    building_code: "",
                                                                    floor_id: "",
                                                                    floor_code: "",
                                                                    ward_id: "",
                                                                    ward_code: "",
                                                                    room_id: "",
                                                                    location_level: level,
                                                                    assigned_date: new Date().toISOString().split('T')[0],
                                                                    room_in_floor: "floor",
                                                                });

                                                                // Reset ALL dependent data arrays
                                                                setFloors([]);
                                                                setWards([]);
                                                                setRooms([]);
                                                            }}
                                                            placeholder="Select location level..."
                                                            menuPortalTarget={document.body}
                                                        />
                                                    </InputField>


                                                    {/* Building Selection - Always required */}
                                                    <InputField
                                                        label="Building"
                                                        isRequired
                                                        icon={FiHome}
                                                        helperText="Select the building"
                                                    >
                                                        <ReactSelect
                                                            styles={chakraSelectStyle}
                                                            options={buildings.map(b => ({
                                                                value: b.building_id,
                                                                label: b.building_name,
                                                                buildingCode: b.building_code
                                                            }))}
                                                            value={buildings.find(b => b.building_id === locationFormData.building_id)
                                                                ? {
                                                                    value: locationFormData.building_id,
                                                                    label: buildings.find(b => b.building_id === locationFormData.building_id)?.building_name
                                                                }
                                                                : null}
                                                            onChange={async (selected) => {
                                                                const buildingId = selected?.value || "";
                                                                const buildingCode = selected?.buildingCode || "";

                                                                // Reset ALL form data when building changes
                                                                setLocationFormData(prev => ({
                                                                    ...prev,
                                                                    building_id: buildingId,
                                                                    building_code: buildingCode,
                                                                    floor_id: "",
                                                                    floor_code: "",
                                                                    ward_id: "",
                                                                    ward_code: "",
                                                                    room_id: "",
                                                                }));

                                                                // Reset ALL dependent data
                                                                setFloors([]);
                                                                setWards([]);
                                                                setRooms([]);

                                                                // Fetch floors only if needed for higher levels
                                                                if (buildingId && locationFormData.location_level !== "BUILDING") {
                                                                    await fetchFloorsByBuilding(buildingId);
                                                                }
                                                            }}
                                                            placeholder="Select building..."
                                                            menuPortalTarget={document.body}
                                                        />
                                                    </InputField>

                                                    {/* Floor Selection - Only for higher levels */}
                                                    {(locationFormData.location_level === "FLOOR" ||
                                                        locationFormData.location_level === "WARD" ||
                                                        locationFormData.location_level === "ROOM") && (
                                                            <InputField
                                                                label="Floor"
                                                                isRequired
                                                                icon={FiLayers}
                                                                helperText="Select the floor"
                                                            >
                                                                <ReactSelect
                                                                    styles={chakraSelectStyle}
                                                                    options={floors.map(f => ({
                                                                        value: f.floor_code,
                                                                        label: `${f.floor_name} (${f.floor_code})`,
                                                                        floorId: f.floor_id
                                                                    }))}
                                                                    value={locationFormData.floor_code
                                                                        ? {
                                                                            value: locationFormData.floor_code,
                                                                            label: `${floors.find(f => f.floor_code === locationFormData.floor_code)?.floor_name} (${locationFormData.floor_code})`
                                                                        }
                                                                        : null}
                                                                    onChange={async (selected) => {
                                                                        const floorCode = selected?.value || "";
                                                                        const floorId = selected?.floorId || null;

                                                                        // Reset form data when floor changes
                                                                        setLocationFormData(prev => ({
                                                                            ...prev,
                                                                            floor_code: floorCode,
                                                                            floor_id: floorId,
                                                                            ward_id: "",
                                                                            ward_code: "",
                                                                            room_id: ""
                                                                        }));

                                                                        // Reset dependent data
                                                                        setWards([]);
                                                                        setRooms([]);

                                                                        // Fetch wards if needed for WARD level OR ROOM in ward
                                                                        if (floorId &&
                                                                            (locationFormData.location_level === "WARD" ||
                                                                                (locationFormData.location_level === "ROOM" && locationFormData.room_in_floor === "ward"))) {
                                                                            await fetchWardsByFloor(floorId);
                                                                        }

                                                                        // Fetch rooms if ROOM level and room_in_floor is "floor"
                                                                        if (floorCode &&
                                                                            locationFormData.location_level === "ROOM" &&
                                                                            locationFormData.room_in_floor === "floor") {
                                                                            await fetchRoomsByFloor(floorCode);
                                                                        }
                                                                    }}
                                                                    placeholder="Select floor..."
                                                                    isDisabled={!locationFormData.building_id}
                                                                    menuPortalTarget={document.body}
                                                                />
                                                            </InputField>
                                                        )}

                                                    {/* Ward Selection - Conditionally visible */}
                                                    {(locationFormData.location_level === "WARD" ||
                                                        (locationFormData.location_level === "ROOM" && locationFormData.room_in_floor === "ward")) && (
                                                            <InputField
                                                                label="Ward"
                                                                isRequired
                                                                icon={FiUsers}
                                                                helperText="Select the ward"
                                                            >
                                                                <ReactSelect
                                                                    styles={chakraSelectStyle}
                                                                    options={wards.map(w => ({
                                                                        value: w.ward_code,
                                                                        label: `${w.ward_name} (${w.ward_code})`,
                                                                        wardId: w.ward_id
                                                                    }))}
                                                                    value={locationFormData.ward_code
                                                                        ? {
                                                                            value: locationFormData.ward_code,
                                                                            label: `${wards.find(w => w.ward_code === locationFormData.ward_code)?.ward_name} (${locationFormData.ward_code})`
                                                                        }
                                                                        : null}
                                                                    onChange={async (selected) => {
                                                                        const wardCode = selected?.value || "";
                                                                        const wardId = selected?.wardId || null;

                                                                        // Reset form data when ward changes
                                                                        setLocationFormData(prev => ({
                                                                            ...prev,
                                                                            ward_code: wardCode,
                                                                            ward_id: wardId,
                                                                            room_id: ""
                                                                        }));

                                                                        // Reset rooms
                                                                        setRooms([]);

                                                                        // Fetch rooms if ROOM level and room in ward
                                                                        if (wardCode &&
                                                                            locationFormData.location_level === "ROOM" &&
                                                                            locationFormData.room_in_floor === "ward") {
                                                                            await fetchRoomsByWard(wardCode);
                                                                        }
                                                                    }}
                                                                    placeholder="Select ward..."
                                                                    isDisabled={!locationFormData.floor_id}
                                                                    menuPortalTarget={document.body}
                                                                />
                                                            </InputField>
                                                        )}
                                                </SimpleGrid>

                                                {/* Radio buttons for room location type - Only for ROOM level */}
                                                {locationFormData.location_level === "ROOM" && (
                                                    <Box mt={6}>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.700" mb={3}>
                                                            Room Location Type
                                                        </Text>
                                                        <HStack spacing={8}>
                                                            <RadioGroup
                                                                value={locationFormData.room_in_floor || "floor"}
                                                                onChange={(value) => {
                                                                    // Reset form data when changing room type
                                                                    setLocationFormData(prev => ({
                                                                        ...prev,
                                                                        room_in_floor: value,
                                                                        ward_id: value === "ward" ? prev.ward_id : "",
                                                                        ward_code: value === "ward" ? prev.ward_code : "",
                                                                        room_id: "",
                                                                    }));

                                                                    // Reset dependent data
                                                                    setRooms([]);

                                                                    // If changing to "floor", fetch rooms by floor code
                                                                    if (value === "floor" && locationFormData.floor_code) {
                                                                        fetchRoomsByFloor(locationFormData.floor_code);
                                                                    }
                                                                    // If changing to "ward", fetch wards first
                                                                    else if (value === "ward" && locationFormData.floor_id) {
                                                                        fetchWardsByFloor(locationFormData.floor_id);
                                                                    }
                                                                }}
                                                            >
                                                                <HStack spacing={6}>
                                                                    <Radio value="floor" colorScheme="blue" size="lg">
                                                                        <HStack spacing={3}>
                                                                            <Icon as={FiLayers} size={16} />
                                                                            <VStack align="start" spacing={0}>
                                                                                <Text fontSize="md" fontWeight="500">Room in Floor</Text>
                                                                                <Text fontSize="xs" color="gray.500">Room belongs directly to floor</Text>
                                                                            </VStack>
                                                                        </HStack>
                                                                    </Radio>
                                                                    <Radio value="ward" colorScheme="blue" size="lg">
                                                                        <HStack spacing={3}>
                                                                            <Icon as={FiUsers} size={16} />
                                                                            <VStack align="start" spacing={0}>
                                                                                <Text fontSize="md" fontWeight="500">Room in Ward</Text>
                                                                                <Text fontSize="xs" color="gray.500">Room belongs to a ward in the floor</Text>
                                                                            </VStack>
                                                                        </HStack>
                                                                    </Radio>
                                                                </HStack>
                                                            </RadioGroup>
                                                        </HStack>
                                                    </Box>
                                                )}

                                                {/* Room Selection - Only for ROOM level */}
                                                {locationFormData.location_level === "ROOM" && (
                                                    <Box mt={6}>
                                                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                            <InputField
                                                                label="Room"
                                                                isRequired
                                                                icon={FiHome}
                                                                helperText={
                                                                    locationFormData.room_in_floor === "floor"
                                                                        ? "Select a room belonging to this floor"
                                                                        : "Select a room belonging to this ward"
                                                                }
                                                            >
                                                                <ReactSelect
                                                                    styles={chakraSelectStyle}
                                                                    options={rooms.map(r => ({
                                                                        value: r.room_id,
                                                                        label: `${r.room_name} (${r.room_code || r.room_id})`
                                                                    }))}
                                                                    value={rooms.find(r => r.room_id === locationFormData.room_id)
                                                                        ? {
                                                                            value: locationFormData.room_id,
                                                                            label: rooms.find(r => r.room_id === locationFormData.room_id)?.room_name
                                                                        }
                                                                        : null}
                                                                    onChange={(selected) => {
                                                                        const roomId = selected?.value || "";
                                                                        setLocationFormData(prev => ({
                                                                            ...prev,
                                                                            room_id: roomId
                                                                        }));
                                                                    }}
                                                                    placeholder={
                                                                        locationFormData.room_in_floor === "floor"
                                                                            ? "Select room from floor..."
                                                                            : "Select room from ward..."
                                                                    }
                                                                    isDisabled={
                                                                        (locationFormData.room_in_floor === "floor" && !locationFormData.floor_code) ||
                                                                        (locationFormData.room_in_floor === "ward" && !locationFormData.ward_code)
                                                                    }
                                                                    menuPortalTarget={document.body}
                                                                />
                                                            </InputField>

                                                            <InputField
                                                                label="Assignment Date"
                                                                icon={FiCalendar}
                                                                helperText="Date when asset is assigned to this location"
                                                            >
                                                                <Input
                                                                    type="date"
                                                                    value={locationFormData.assigned_date}
                                                                    onChange={(e) => setLocationFormData(prev => ({
                                                                        ...prev,
                                                                        assigned_date: e.target.value
                                                                    }))}
                                                                    border="none"
                                                                    _focus={{ boxShadow: "none" }}
                                                                />
                                                            </InputField>
                                                        </SimpleGrid>
                                                    </Box>
                                                )}

                                                {/* Assignment Date for non-ROOM levels */}
                                                {locationFormData.location_level !== "ROOM" && (
                                                    <Box mt={6}>
                                                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                            <Box>
                                                                <Text fontSize="sm" fontWeight="600" color="gray.700" mb={2}>
                                                                    Selected Location Level
                                                                </Text>
                                                                <Badge
                                                                    colorScheme="blue"
                                                                    fontSize="lg"
                                                                    px={4}
                                                                    py={2}
                                                                    borderRadius="full"
                                                                    display="inline-flex"
                                                                    alignItems="center"
                                                                >
                                                                    <Icon as={FiMapPin} mr={2} />
                                                                    {locationFormData.location_level}
                                                                    {locationFormData.location_level === "ROOM" && (
                                                                        <Text as="span" fontSize="sm" ml={2}>
                                                                            ({locationFormData.room_in_floor === "floor" ? "in Floor" : "in Ward"})
                                                                        </Text>
                                                                    )}
                                                                </Badge>
                                                                <Text fontSize="xs" color="gray.500" mt={2}>
                                                                    Asset will be assigned at {locationFormData.location_level.toLowerCase()} level
                                                                </Text>
                                                            </Box>

                                                            <InputField
                                                                label="Assignment Date"
                                                                icon={FiCalendar}
                                                                helperText="Date when asset is assigned to this location"
                                                            >
                                                                <Input
                                                                    type="date"
                                                                    value={locationFormData.assigned_date}
                                                                    onChange={(e) => setLocationFormData(prev => ({
                                                                        ...prev,
                                                                        assigned_date: e.target.value
                                                                    }))}
                                                                    border="none"
                                                                    _focus={{ boxShadow: "none" }}
                                                                />
                                                            </InputField>
                                                        </SimpleGrid>
                                                    </Box>
                                                )}
                                            </CardBody>
                                        </Card>

                                        {/* Summary Card */}
                                        <Card border="1px solid" borderColor="green.200" borderRadius="xl">
                                            <CardHeader bg="green.50" py={3}>
                                                <HStack>
                                                    <Icon as={FiInfo} color="green.500" />
                                                    <Heading size="md">Summary</Heading>
                                                </HStack>
                                            </CardHeader>
                                            <CardBody>
                                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                                    <VStack align="start" spacing={3}>
                                                        <Box>
                                                            <Text fontSize="sm" fontWeight="600" color="gray.500" mb={1}>
                                                                Building
                                                            </Text>
                                                            <Text fontSize="md">
                                                                {locationFormData.building_id
                                                                    ? buildings.find(b => b.building_id === locationFormData.building_id)?.building_name
                                                                    : "Not selected"}
                                                            </Text>
                                                        </Box>
                                                        {locationFormData.floor_code && (
                                                            <Box>
                                                                <Text fontSize="sm" fontWeight="600" color="gray.500" mb={1}>
                                                                    Floor
                                                                </Text>
                                                                <Text fontSize="md">
                                                                    {floors.find(f => f.floor_code === locationFormData.floor_code)?.floor_name || locationFormData.floor_code}
                                                                </Text>
                                                            </Box>
                                                        )}
                                                    </VStack>
                                                    <VStack align="start" spacing={3}>
                                                        {locationFormData.ward_code && (
                                                            <Box>
                                                                <Text fontSize="sm" fontWeight="600" color="gray.500" mb={1}>
                                                                    Ward
                                                                </Text>
                                                                <Text fontSize="md">
                                                                    {wards.find(w => w.ward_code === locationFormData.ward_code)?.ward_name || locationFormData.ward_code}
                                                                </Text>
                                                            </Box>
                                                        )}
                                                        {locationFormData.room_id && (
                                                            <Box>
                                                                <Text fontSize="sm" fontWeight="600" color="gray.500" mb={1}>
                                                                    Room
                                                                </Text>
                                                                <Text fontSize="md">
                                                                    {rooms.find(r => r.room_id === locationFormData.room_id)?.room_name || "Selected room"}
                                                                </Text>
                                                            </Box>
                                                        )}
                                                        <Box>
                                                            <Text fontSize="sm" fontWeight="600" color="gray.500" mb={1}>
                                                                Assignment Date
                                                            </Text>
                                                            <Text fontSize="md">
                                                                {locationFormData.assigned_date || "Not set"}
                                                            </Text>
                                                        </Box>
                                                    </VStack>
                                                </SimpleGrid>
                                            </CardBody>
                                        </Card>
                                    </VStack>
                                </Box>
                            </Flex>
                        </ModalBody>
                        <ModalFooter borderTop="1px solid" borderColor="gray.200" py={4}>
                            <HStack spacing={3} w="100%" justify="flex-end">
                                <Button
                                    variant="outline"
                                    onClick={onLocationClose}
                                    borderColor="gray.300"
                                    _hover={{ borderColor: "blue.300" }}
                                    size="md"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    colorScheme="blue"
                                    onClick={handleSaveLocation}
                                    isLoading={isSubmitting}
                                    leftIcon={<FiSave />}
                                    loadingText="Saving..."
                                    size="md"
                                >
                                    Save Location
                                </Button>
                            </HStack>
                        </ModalFooter>
                    </ModalContent>
                </Modal>
            </Container>
        </Box>
    );
};

export default AssetsListPage;