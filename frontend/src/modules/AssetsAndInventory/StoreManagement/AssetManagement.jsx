import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  Button,
  IconButton,
  Input,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Select,
  Tooltip,
  useToast,
  useDisclosure,
  Icon,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Checkbox,
  Switch,
  Badge,
  FormControl,
  FormLabel,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Spinner,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaRedo,
  FaEye,
  FaCube,
  FaDownload,
  FaCopy,
  FaBuilding,
  FaCheck,
  FaBed,
  FaMapMarkerAlt,
  FaChevronDown,
  FaExchangeAlt,
  FaArrowRight,
  FaHistory,
  FaChartPie,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import {
  assetAPI,
  storeMasterAPI,
  itemsCategoryAPI,
  itemMasterAPI,
  assetLocationAPI,
} from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const AssetManagementPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const toast = useToast();

  // ── Data States ──
  const [assets, setAssets] = useState([]);
  const [stores, setStores] = useState([]);
  const [categories, setCategories] = useState([]);
  const [itemsList, setItemsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // ── Multi-Asset Selection State ──
  const [selectedAssetIds, setSelectedAssetIds] = useState([]);

  // ── Summary Metrics ──
  const [summary, setSummary] = useState({
    total_assets: 0,
    in_store: 0,
    assigned: 0,
    maintenance: 0,
    disposed: 0,
    total_valuation: 0,
  });

  // ── Filters & Search ──
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStore, setSelectedStore] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedItem, setSelectedItem] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("DESC");

  // ── Pagination ──
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // ── Detail Modal ──
  const detailModal = useDisclosure();
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [copiedCode, setCopiedCode] = useState("");
  const [movementHistory, setMovementHistory] = useState([]);
  const [loadingMovements, setLoadingMovements] = useState(false);

  // ── Assign Location Modal & Hierarchy States ──
  const assignModal = useDisclosure();
  const [assigningAssets, setAssigningAssets] = useState([]);
  const [locationHierarchy, setLocationHierarchy] = useState({
    buildings: [],
    floors: [],
    wards: [],
    rooms: [],
  });
  const [loadingHierarchy, setLoadingHierarchy] = useState(false);

  // Hierarchical level state: 'FLOOR' | 'WARD' | 'ROOM'
  const [locationLevel, setLocationLevel] = useState("ROOM");
  const [selectedBuildingId, setSelectedBuildingId] = useState("");
  const [selectedFloorId, setSelectedFloorId] = useState("");
  const [selectedWardId, setSelectedWardId] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");

  // Bed options
  const [isBedSelected, setIsBedSelected] = useState(false);
  const [bedType, setBedType] = useState("General");
  const [isOccupied, setIsOccupied] = useState(false);
  const [assignmentNotes, setAssignmentNotes] = useState("");
  const [isSubmittingLocation, setIsSubmittingLocation] = useState(false);

  // ── Helper: Format Currency ──
  const formatINR = (val) => {
    const num = parseFloat(val) || 0;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(num);
  };

  // ── Helper: Format Date ──
  const formatDate = (dateString) => {
    if (!dateString) return "—";
    try {
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return dateString;
      return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  // ── Helper: Format DateTime ──
  const formatDateTime = (dateString) => {
    if (!dateString) return "—";
    try {
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return dateString;
      return d.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateString;
    }
  };

  // ── Avatar Color Generator ──
  const getAssetAvatar = (asset) => {
    const colors = ["#1a73e8", "#0d9488", "#7c3aed", "#ea580c", "#2563eb", "#059669"];
    const color = colors[(asset?.asset_id || 1) % colors.length];
    return (
      <Flex
        w="28px"
        h="28px"
        minW="28px"
        borderRadius="6px"
        bg={`${color}15`}
        color={color}
        align="center"
        justify="center"
        fontSize="12px"
        fontWeight="600"
        flexShrink={0}
      >
        <Icon as={FaCube} fontSize="12px" />
      </Flex>
    );
  };

  // ── Status Pill Styler ──
  const getStatusBadge = (status) => {
    const s = (status || "").toUpperCase();
    switch (s) {
      case "IN_STORE":
        return (
          <Flex
            bg="#f0fdf4"
            borderRadius="4px"
            px="6px"
            py="2px"
            display="inline-flex"
            align="center"
            gap="4px"
          >
            <Box w="4px" h="4px" borderRadius="50%" bg="#16a34a" />
            <Text fontSize="11px" fontWeight="500" color="#15803d">
              In Store
            </Text>
          </Flex>
        );
      case "ASSIGNED":
        return (
          <Flex
            bg="#eff6ff"
            borderRadius="4px"
            px="6px"
            py="2px"
            display="inline-flex"
            align="center"
            gap="4px"
          >
            <Box w="4px" h="4px" borderRadius="50%" bg="#2563eb" />
            <Text fontSize="11px" fontWeight="500" color="#1d4ed8">
              Assigned
            </Text>
          </Flex>
        );
      case "IN_MAINTENANCE":
        return (
          <Flex
            bg="#fffbeb"
            borderRadius="4px"
            px="6px"
            py="2px"
            display="inline-flex"
            align="center"
            gap="4px"
          >
            <Box w="4px" h="4px" borderRadius="50%" bg="#d97706" />
            <Text fontSize="11px" fontWeight="500" color="#b45309">
              Maintenance
            </Text>
          </Flex>
        );
      case "DISPOSED":
        return (
          <Flex
            bg="#fef2f2"
            borderRadius="4px"
            px="6px"
            py="2px"
            display="inline-flex"
            align="center"
            gap="4px"
          >
            <Box w="4px" h="4px" borderRadius="50%" bg="#dc2626" />
            <Text fontSize="11px" fontWeight="500" color="#b91c1c">
              Disposed
            </Text>
          </Flex>
        );
      default:
        return (
          <Flex
            bg="#f5f7fa"
            borderRadius="4px"
            px="6px"
            py="2px"
            display="inline-flex"
            align="center"
            gap="4px"
          >
            <Box w="4px" h="4px" borderRadius="50%" bg="#7f8c9b" />
            <Text fontSize="11px" fontWeight="500" color="#5f6b7a">
              {s || "Unknown"}
            </Text>
          </Flex>
        );
    }
  };

  // ── Copy to Clipboard ──
  const handleCopy = (text, label = "Asset Code") => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedCode(text);
    setTimeout(() => setCopiedCode(""), 2000);
    toast({
      title: "Copied",
      description: `${label} "${text}" copied to clipboard`,
      status: "info",
      duration: 2000,
      isClosable: true,
      position: "top-right",
    });
  };

  // ── Fetch Auxiliary Dropdown Data ──
  const fetchAuxiliaryData = useCallback(async () => {
    try {
      const [storesRes, catRes, itemsRes] = await Promise.allSettled([
        storeMasterAPI.getAllStores
          ? storeMasterAPI.getAllStores({ hospital_id, limit: 1000 })
          : storeMasterAPI.getStores({ hospital_id, limit: 1000 }),
        itemsCategoryAPI.getAllCategories
          ? itemsCategoryAPI.getAllCategories(hospital_id)
          : Promise.resolve({ data: [] }),
        itemMasterAPI.getItems
          ? itemMasterAPI.getItems({ hospital_id, limit: 1000 })
          : Promise.resolve({ data: [] }),
      ]);

      if (storesRes.status === "fulfilled" && storesRes.value?.data) {
        const rawStores = storesRes.value.data;
        const storeArray = Array.isArray(rawStores)
          ? rawStores
          : rawStores.data || [];
        setStores(storeArray);
      }

      if (catRes.status === "fulfilled" && catRes.value?.data) {
        const rawCat = catRes.value.data;
        const catArray = Array.isArray(rawCat)
          ? rawCat
          : rawCat.data || [];
        setCategories(catArray);
      }

      if (itemsRes.status === "fulfilled" && itemsRes.value?.data) {
        const rawItems = itemsRes.value.data;
        const itemArray = Array.isArray(rawItems)
          ? rawItems
          : rawItems.data || [];
        setItemsList(itemArray);
      }
    } catch (err) {
      console.warn("Could not load dropdown data:", err);
    }
  }, [hospital_id]);

  // ── Fetch Location Hierarchy (Buildings, Floors, Wards, Rooms) ──
  const fetchLocationHierarchy = useCallback(async () => {
    try {
      setLoadingHierarchy(true);
      const res = await assetLocationAPI.getLocationHierarchy({ hospital_id });
      if (res.data && res.data.success && res.data.data) {
        setLocationHierarchy(res.data.data);
      }
    } catch (err) {
      console.warn("Could not fetch location hierarchy:", err);
    } finally {
      setLoadingHierarchy(false);
    }
  }, [hospital_id]);

  // ── Fetch Assets via Display Function ──
  const fetchAssets = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        hospital_id,
        page: currentPage,
        limit: pageSize === "all" ? "all" : pageSize,
        sortBy,
        sortOrder,
      };

      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (selectedStore !== "all") params.store_id = selectedStore;
      if (selectedCategory !== "all") params.category_id = selectedCategory;
      if (selectedItem !== "all") params.item_id = selectedItem;
      if (selectedStatus !== "all") params.status = selectedStatus;

      const res = await assetAPI.getAssets(params);

      if (res.data && res.data.success) {
        setAssets(res.data.data || []);
        if (res.data.pagination) {
          setTotalRecords(res.data.pagination.total || 0);
          setTotalPages(res.data.pagination.totalPages || 1);
        } else {
          setTotalRecords(res.data.data?.length || 0);
          setTotalPages(1);
        }

        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      } else {
        setAssets([]);
        setTotalRecords(0);
        setTotalPages(1);
      }
    } catch (err) {
      console.error("Failed to fetch assets:", err);
      toast({
        title: "Error",
        description: err.response?.data?.message || err.message || "Failed to fetch assets",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      setAssets([]);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [
    hospital_id,
    currentPage,
    pageSize,
    sortBy,
    sortOrder,
    searchTerm,
    selectedStore,
    selectedCategory,
    selectedItem,
    selectedStatus,
    toast,
  ]);

  // Initial load
  useEffect(() => {
    fetchAuxiliaryData();
    fetchLocationHierarchy();
  }, [fetchAuxiliaryData, fetchLocationHierarchy]);

  // Refetch on filters/pagination
  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  // ── Manual Refresh ──
  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchAssets();
  };

  // ── Reset Filters ──
  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedStore("all");
    setSelectedCategory("all");
    setSelectedItem("all");
    setSelectedStatus("all");
    setSortBy("created_at");
    setSortOrder("DESC");
    setCurrentPage(1);
  };

  // ── Multi-Asset Selection Helpers ──
  const isAllPageSelected = useMemo(() => {
    if (!assets || assets.length === 0) return false;
    return assets.every((a) => selectedAssetIds.includes(a.asset_id));
  }, [assets, selectedAssetIds]);

  const isSomePageSelected = useMemo(() => {
    if (!assets || assets.length === 0) return false;
    return assets.some((a) => selectedAssetIds.includes(a.asset_id)) && !isAllPageSelected;
  }, [assets, selectedAssetIds, isAllPageSelected]);

  const handleToggleSelectAll = () => {
    if (isAllPageSelected) {
      const pageAssetIds = assets.map((a) => a.asset_id);
      setSelectedAssetIds((prev) => prev.filter((id) => !pageAssetIds.includes(id)));
    } else {
      const pageAssetIds = assets.map((a) => a.asset_id);
      setSelectedAssetIds((prev) => Array.from(new Set([...prev, ...pageAssetIds])));
    }
  };

  const handleSelectAllPage = () => {
    const pageAssetIds = assets.map((a) => a.asset_id);
    setSelectedAssetIds((prev) => Array.from(new Set([...prev, ...pageAssetIds])));
  };

  const handleSelectInStore = () => {
    const inStoreIds = assets
      .filter((a) => !a.status || a.status.toUpperCase() === "IN_STORE" || !a.building_name)
      .map((a) => a.asset_id);
    if (inStoreIds.length === 0) {
      toast({
        title: "No In-Store Assets",
        description: "All assets on this page are already assigned or not in store.",
        status: "info",
        duration: 2500,
        isClosable: true,
      });
      return;
    }
    setSelectedAssetIds((prev) => Array.from(new Set([...prev, ...inStoreIds])));
  };

  const handleToggleSelectAsset = (assetId) => {
    setSelectedAssetIds((prev) =>
      prev.includes(assetId) ? prev.filter((id) => id !== assetId) : [...prev, assetId]
    );
  };

  const handleClearSelection = () => {
    setSelectedAssetIds([]);
  };

  // ── Filtered Hierarchy: Floors based on Building ──
  const availableFloors = useMemo(() => {
    if (!selectedBuildingId) return locationHierarchy.floors || [];
    return (locationHierarchy.floors || []).filter(
      (f) => String(f.building_id) === String(selectedBuildingId)
    );
  }, [locationHierarchy.floors, selectedBuildingId]);

  // ── Filtered Hierarchy: Wards based on Floor ──
  const availableWards = useMemo(() => {
    if (!selectedFloorId) return locationHierarchy.wards || [];
    return (locationHierarchy.wards || []).filter(
      (w) => String(w.floor_id) === String(selectedFloorId)
    );
  }, [locationHierarchy.wards, selectedFloorId]);

  // ── Filtered Hierarchy: Rooms based on Floor and optional Ward ──
  const availableRooms = useMemo(() => {
    if (!selectedFloorId) return locationHierarchy.rooms || [];
    const chosenFloor = (locationHierarchy.floors || []).find(
      (f) => String(f.floor_id) === String(selectedFloorId)
    );
    const chosenWard = (locationHierarchy.wards || []).find(
      (w) => String(w.ward_id) === String(selectedWardId)
    );

    return (locationHierarchy.rooms || []).filter((r) => {
      // Floor match
      const matchFloor =
        (r.floor_id && chosenFloor?.floor_id && String(r.floor_id) === String(chosenFloor.floor_id)) ||
        (r.floor_code && chosenFloor?.floor_code && r.floor_code === chosenFloor.floor_code) ||
        !chosenFloor;

      // Ward match (if a ward is currently selected)
      const matchWard =
        !selectedWardId ||
        (r.ward_id && chosenWard?.ward_id && String(r.ward_id) === String(chosenWard.ward_id)) ||
        (r.ward_code && chosenWard?.ward_code && r.ward_code === chosenWard.ward_code);

      return matchFloor && matchWard;
    });
  }, [locationHierarchy.floors, locationHierarchy.wards, locationHierarchy.rooms, selectedFloorId, selectedWardId]);

  // ── Open Modal for Batch Assignment (Floor, Ward, Room level) ──
  const handleOpenBatchAssign = (asBed = false) => {
    if (selectedAssetIds.length === 0) {
      toast({
        title: "No assets selected",
        description: "Please select one or more items to assign.",
        status: "warning",
        duration: 2500,
        isClosable: true,
      });
      return;
    }

    const targets = assets.filter((a) => selectedAssetIds.includes(a.asset_id));
    setAssigningAssets(targets);

    // If any item is already a registered bed, is_bed MUST be locked to true
    const anyBed = targets.some((a) => a.is_bed);

    // If any item already has location assigned, prefill from it
    const firstAssigned = targets.find((a) => a.building_id || a.asset_location_id);
    let initialLevel = "ROOM";
    if (firstAssigned?.location_level) {
      initialLevel = firstAssigned.location_level.toUpperCase();
    }

    setLocationLevel(initialLevel);
    setSelectedBuildingId(firstAssigned?.building_id || locationHierarchy.buildings?.[0]?.building_id || "");
    setSelectedFloorId(firstAssigned?.floor_id || "");
    setSelectedWardId(firstAssigned?.ward_id || "");
    setSelectedRoomId(firstAssigned?.room_id || "");
    setIsBedSelected(asBed || anyBed);
    setBedType(firstAssigned?.bed_type || (asBed || anyBed ? "General" : "Standard"));
    setIsOccupied(Boolean(firstAssigned?.bed_occupied));
    setAssignmentNotes("");
    fetchLocationHierarchy();
    assignModal.onOpen();
  };

  // ── Open Modal for Single Asset Assignment / Relocation ──
  const handleOpenSingleAssign = (asset, asBed = null) => {
    setAssigningAssets([asset]);

    // Determine initial location level from asset data
    let initialLevel = "ROOM";
    if (asset.location_level) {
      initialLevel = asset.location_level.toUpperCase();
    } else if (asset.room_id) {
      initialLevel = "ROOM";
    } else if (asset.ward_id) {
      initialLevel = "WARD";
    } else if (asset.floor_id) {
      initialLevel = "FLOOR";
    }

    setLocationLevel(initialLevel);
    setSelectedBuildingId(asset.building_id || locationHierarchy.buildings?.[0]?.building_id || "");
    setSelectedFloorId(asset.floor_id || "");
    setSelectedWardId(asset.ward_id || "");
    setSelectedRoomId(asset.room_id || "");

    // RULE: If asset is already registered as a bed, lock is_bed to true permanently
    const bedVal = asset.is_bed ? true : (asBed !== null ? asBed : false);
    setIsBedSelected(bedVal);
    setBedType(asset.bed_type || asset.room_type || "General");
    setIsOccupied(Boolean(asset.bed_occupied));
    setAssignmentNotes("");
    fetchLocationHierarchy();
    assignModal.onOpen();
  };

  // ── Submit Location Assignment ──
  const handleAssignLocationSubmit = async () => {
    if (!selectedBuildingId) {
      toast({
        title: "Building is required",
        description: "Please select a building from the dropdown.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    if (!selectedFloorId) {
      toast({
        title: "Floor is required",
        description: "Please select a floor from the dropdown.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (locationLevel === "WARD" && !selectedWardId) {
      toast({
        title: "Ward is required",
        description: "Please select a ward for Ward-level assignment.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (locationLevel === "ROOM" && !selectedRoomId) {
      toast({
        title: "Room is required",
        description: "Please select a room for Room-level assignment.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const assetIdsToAssign = assigningAssets.map((a) => a.asset_id);
    if (assetIdsToAssign.length === 0) {
      toast({
        title: "No items to assign",
        status: "warning",
        duration: 2000,
        isClosable: true,
      });
      return;
    }

    try {
      setIsSubmittingLocation(true);
      const payload = {
        asset_ids: assetIdsToAssign,
        location_level: locationLevel,
        building_id: parseInt(selectedBuildingId, 10),
        floor_id: parseInt(selectedFloorId, 10),
        ward_id:
          locationLevel === "WARD" || (locationLevel === "ROOM" && selectedWardId)
            ? parseInt(selectedWardId, 10)
            : null,
        room_id: locationLevel === "ROOM" ? parseInt(selectedRoomId, 10) : null,
        is_bed: isBedSelected,
        bed_type: bedType,
        is_occupied: isOccupied,
        notes: assignmentNotes,
        hospital_id,
      };

      const res = await assetLocationAPI.assignLocation(payload);

      if (res.data && res.data.success) {
        toast({
          title: isBedSelected ? "Beds & Location Assigned!" : "Location Assigned Successfully!",
          description:
            res.data.message ||
            `Successfully assigned ${assetIdsToAssign.length} item(s) at ${locationLevel} level.`,
          status: "success",
          duration: 4000,
          isClosable: true,
          position: "top-right",
        });

        assignModal.onClose();
        setSelectedAssetIds((prev) => prev.filter((id) => !assetIdsToAssign.includes(id)));
        fetchAssets();
      } else {
        toast({
          title: "Assignment Failed",
          description: res.data?.message || "Could not complete location assignment.",
          status: "error",
          duration: 3500,
          isClosable: true,
        });
      }
    } catch (err) {
      console.error("Error assigning location:", err);
      toast({
        title: "Error Assigning Location",
        description: err.response?.data?.message || err.message || "Server error occurred.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsSubmittingLocation(false);
    }
  };

  // ── Export CSV ──
  const handleExportCSV = () => {
    if (!assets || assets.length === 0) {
      toast({
        title: "No data to export",
        status: "warning",
        duration: 2000,
        isClosable: true,
      });
      return;
    }

    const headers = [
      "Asset ID",
      "Asset Code",
      "Item Code",
      "Item Name",
      "Category",
      "Variant Name",
      "Store Name",
      "Location Level",
      "Building",
      "Floor",
      "Ward",
      "Room",
      "Is Bed",
      "Bed Status",
      "Serial Number",
      "Batch Number",
      "Unit Price (INR)",
      "Status",
      "GRN ID",
      "Invoice Number",
      "Vendor Name",
      "Created At",
    ];

    const rows = assets.map((a) => [
      `"${a.asset_id || ""}"`,
      `"${a.asset_code || ""}"`,
      `"${a.item_code || ""}"`,
      `"${(a.item_name || "").replace(/"/g, '""')}"`,
      `"${a.category_name || ""}"`,
      `"${(a.varient_name || "").replace(/"/g, '""')}"`,
      `"${a.store_name || ""}"`,
      `"${a.location_level || (a.room_name ? "ROOM" : a.ward_name ? "WARD" : a.floor_name ? "FLOOR" : "")}"`,
      `"${a.building_name || ""}"`,
      `"${a.floor_name || ""}"`,
      `"${a.ward_name || ""}"`,
      `"${a.room_name || ""}"`,
      `"${a.is_bed ? "Yes" : "No"}"`,
      `"${a.bed_occupied ? "Occupied" : a.is_bed ? "Available" : "N/A"}"`,
      `"${a.serial_number || ""}"`,
      `"${a.batch_no || ""}"`,
      `"${a.unit_price || 0}"`,
      `"${a.status || ""}"`,
      `"${a.grn_id || ""}"`,
      `"${a.invoice_number || ""}"`,
      `"${(a.vendor_name || "").replace(/"/g, '""')}"`,
      `"${formatDate(a.created_at)}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Assets_Registry_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ── Open Detail Modal & Load Movement History ──
  const handleViewAsset = async (asset) => {
    setSelectedAsset(asset);
    setMovementHistory([]);
    detailModal.onOpen();
    try {
      setLoadingMovements(true);
      const res = await assetLocationAPI.getMovementHistory(asset.asset_id);
      if (res.data?.success) {
        setMovementHistory(res.data.data || []);
      }
    } catch (err) {
      console.warn("Could not load asset movement history:", err);
    } finally {
      setLoadingMovements(false);
    }
  };

  // ── Reusable Modal Row ──
  const ModalFieldRow = ({ label, value }) => (
    <Flex
      justify="space-between"
      align="baseline"
      py="8px"
      borderBottom="1px solid #f0f2f5"
    >
      <Text fontSize="12px" fontWeight="500" color="#7f8c9b" flexShrink={0} mr="16px">
        {label}
      </Text>
      <Text
        fontSize="12.5px"
        fontWeight="400"
        color="#2c3e50"
        textAlign="right"
        wordBreak="break-word"
        lineHeight="1.4"
      >
        {value || "—"}
      </Text>
    </Flex>
  );

  // ── Reusable Modal Section Header ──
  const ModalSection = ({ title, children }) => (
    <Box mb="14px">
      <Text
        fontSize="10px"
        fontWeight="600"
        color="#b0b8c4"
        textTransform="uppercase"
        letterSpacing="0.08em"
        mb="4px"
        pb="6px"
        borderBottom="1px solid #e8ecf1"
      >
        {title}
      </Text>
      {children}
    </Box>
  );

  // ── Loading state ──
  if (loading && assets.length === 0) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #e8ecf1"
            borderTopColor="#1a73e8"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{
              "@keyframes spin": { to: { transform: "rotate(360deg)" } },
            }}
          />
          <Text fontSize="12px" color="#7f8c9b">
            Loading asset records…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Asset Registry
            </Heading>
            <Flex
              bg="#e8f0fe"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                {totalRecords}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Assign asset locations at Floor, Ward, or Room level and register hospital beds
          </Text>
        </Box>

        <HStack spacing="8px">
          {/* Quick Batch Actions in Header if items selected */}
          {selectedAssetIds.length > 0 && (
            <>
              <Button
                bg="#16a34a"
                color="white"
                size="sm"
                h="32px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="600"
                leftIcon={<FaBed fontSize="12px" />}
                _hover={{ bg: "#15803d" }}
                _active={{ bg: "#166534" }}
                onClick={() => handleOpenBatchAssign(true)}
              >
                Assign as Bed ({selectedAssetIds.length})
              </Button>

              <Button
                bg="#2563eb"
                color="white"
                size="sm"
                h="32px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="600"
                leftIcon={<FaBuilding fontSize="11px" />}
                _hover={{ bg: "#1d4ed8" }}
                _active={{ bg: "#1e40af" }}
                onClick={() => handleOpenBatchAssign(false)}
              >
                Assign Location ({selectedAssetIds.length})
              </Button>
            </>
          )}

          <Button
            variant="outline"
            borderColor="#d0d5dd"
            color="#1a73e8"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaChartPie fontSize="11px" />}
            _hover={{ bg: "#e8f0fe" }}
            onClick={() => navigate(`/inventory/dashboard?hospital_id=${hospital_id}`)}
          >
            Dashboard
          </Button>

          <Button
            variant="outline"
            borderColor="#d0d5dd"
            color="#1a73e8"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaHistory fontSize="11px" />}
            _hover={{ bg: "#e8f0fe" }}
            onClick={() => navigate(`/inventory/assets/movement?hospital_id=${hospital_id}`)}
          >
            Movement History
          </Button>

          <Button
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaDownload fontSize="10px" />}
            _hover={{ bg: "#f5f7fa" }}
            onClick={handleExportCSV}
            isDisabled={assets.length === 0}
          >
            Export CSV
          </Button>

          <Button
            bg={selectedAssetIds.length > 0 ? "white" : "#1a73e8"}
            color={selectedAssetIds.length > 0 ? "#5f6b7a" : "white"}
            variant={selectedAssetIds.length > 0 ? "outline" : "solid"}
            borderColor="#d0d5dd"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaRedo fontSize="10px" />}
            _hover={selectedAssetIds.length > 0 ? { bg: "#f5f7fa" } : { bg: "#1557b0" }}
            transition="background 0.1s"
            isLoading={isRefreshing}
            onClick={handleRefresh}
          >
            Refresh
          </Button>
        </HStack>
      </Flex>

      {/* ── Compact Metric Strip ── */}
      <Flex
        mb="16px"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        p="12px 16px"
        align="center"
        justify="space-between"
        flexWrap="wrap"
        gap="14px"
      >
        <HStack spacing="18px" flexWrap="wrap">
          {/* Total Assets */}
          <Box>
            <Text fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em">
              Total Assets
            </Text>
            <Text fontSize="14px" fontWeight="600" color="#2c3e50" lineHeight="1.3">
              {summary.total_assets.toLocaleString()}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#e8ecf1" />

          {/* In Store */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#16a34a" />
              <Text fontSize="10px" fontWeight="600" color="#15803d" textTransform="uppercase">
                In Store
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#2c3e50" lineHeight="1.3">
              {summary.in_store.toLocaleString()}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#e8ecf1" />

          {/* Assigned */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#2563eb" />
              <Text fontSize="10px" fontWeight="600" color="#1d4ed8" textTransform="uppercase">
                Assigned
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#2c3e50" lineHeight="1.3">
              {summary.assigned.toLocaleString()}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#e8ecf1" />

          {/* Maintenance */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#d97706" />
              <Text fontSize="10px" fontWeight="600" color="#b45309" textTransform="uppercase">
                Maintenance
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#2c3e50" lineHeight="1.3">
              {summary.maintenance.toLocaleString()}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#e8ecf1" />

          {/* Disposed */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#dc2626" />
              <Text fontSize="10px" fontWeight="600" color="#b91c1c" textTransform="uppercase">
                Disposed
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#2c3e50" lineHeight="1.3">
              {summary.disposed.toLocaleString()}
            </Text>
          </Box>
        </HStack>

        {/* Total Valuation */}
        <Box textAlign={{ base: "left", md: "right" }}>
          <Text fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em">
            Total Valuation
          </Text>
          <Text fontSize="14px" fontWeight="700" color="#1a73e8" lineHeight="1.3">
            {formatINR(summary.total_valuation)}
          </Text>
        </Box>
      </Flex>

      {/* ── Search + Filters Bar ── */}
      <Flex
        mb="16px"
        gap="10px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="8px"
        flexWrap="wrap"
      >
        {/* Search Icon & Input */}
        <Flex align="center" flex="1" minW="200px" gap="8px">
          <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
            ⌕
          </Text>
          <Input
            placeholder="Search code, item, building, ward, room…"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            variant="unstyled"
            fontSize="12.5px"
            color="#2c3e50"
            _placeholder={{ color: "#b0b8c4" }}
          />
          {searchTerm && (
            <Box
              as="button"
              w="16px"
              h="16px"
              borderRadius="4px"
              bg="#e8ecf1"
              color="#7f8c9b"
              fontSize="10px"
              fontWeight="700"
              display="flex"
              alignItems="center"
              justifyContent="center"
              cursor="pointer"
              border="none"
              onClick={() => {
                setSearchTerm("");
                setCurrentPage(1);
              }}
              _hover={{ bg: "#d0d5dd" }}
              lineHeight="1"
              flexShrink={0}
            >
              ×
            </Box>
          )}
        </Flex>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Item Dropdown Filter */}
        <Select
          size="xs"
          w="130px"
          variant="unstyled"
          fontSize="12px"
          color="#5f6b7a"
          cursor="pointer"
          value={selectedItem}
          onChange={(e) => {
            setSelectedItem(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">All Items</option>
          {itemsList.map((itm) => (
            <option key={itm.item_id} value={itm.item_id}>
              {itm.item_name}
            </option>
          ))}
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Store Dropdown */}
        <Select
          size="xs"
          w="125px"
          variant="unstyled"
          fontSize="12px"
          color="#5f6b7a"
          cursor="pointer"
          value={selectedStore}
          onChange={(e) => {
            setSelectedStore(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">All Stores</option>
          {stores.map((s) => (
            <option key={s.store_id} value={s.store_id}>
              {s.store_name}
            </option>
          ))}
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Category Dropdown */}
        <Select
          size="xs"
          w="125px"
          variant="unstyled"
          fontSize="12px"
          color="#5f6b7a"
          cursor="pointer"
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.category_id} value={c.category_id}>
              {c.category_name}
            </option>
          ))}
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Status Dropdown */}
        <Select
          size="xs"
          w="110px"
          variant="unstyled"
          fontSize="12px"
          color="#5f6b7a"
          cursor="pointer"
          value={selectedStatus}
          onChange={(e) => {
            setSelectedStatus(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">All Statuses</option>
          <option value="IN_STORE">In Store</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="IN_MAINTENANCE">Maintenance</option>
          <option value="DISPOSED">Disposed</option>
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} display={{ base: "none", md: "block" }} />

        {/* Sort Order */}
        <Select
          size="xs"
          w="125px"
          variant="unstyled"
          fontSize="12px"
          color="#5f6b7a"
          cursor="pointer"
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => {
            const [col, ord] = e.target.value.split(":");
            setSortBy(col);
            setSortOrder(ord);
            setCurrentPage(1);
          }}
        >
          <option value="created_at:DESC">Newest First</option>
          <option value="created_at:ASC">Oldest First</option>
          <option value="asset_code:ASC">Asset Code (A-Z)</option>
          <option value="item_name:ASC">Item Name (A-Z)</option>
          <option value="unit_price:DESC">Price: High-Low</option>
          <option value="unit_price:ASC">Price: Low-High</option>
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        {/* Counter */}
        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          {assets.length} of {totalRecords}
        </Text>

        {/* Reset Filter Button */}
        {(searchTerm ||
          selectedStore !== "all" ||
          selectedCategory !== "all" ||
          selectedItem !== "all" ||
          selectedStatus !== "all") && (
          <Button
            size="xs"
            variant="ghost"
            color="#7f8c9b"
            h="22px"
            px="6px"
            fontSize="11px"
            onClick={handleResetFilters}
            _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
          >
            Reset
          </Button>
        )}
      </Flex>

      {/* ── Multi-Asset Selection Action Bar ── */}
      {selectedAssetIds.length > 0 && (
        <Flex
          mb="14px"
          bg="#f0fdf4"
          border="1px solid #bbf7d0"
          borderRadius="8px"
          px="16px"
          py="10px"
          align="center"
          justify="space-between"
          flexWrap="wrap"
          gap="10px"
          boxShadow="0 2px 8px rgba(22,163,74,0.08)"
        >
          <HStack spacing="12px">
            <Flex
              bg="#16a34a"
              color="white"
              borderRadius="6px"
              px="9px"
              py="3px"
              align="center"
              justify="center"
              fontSize="11.5px"
              fontWeight="700"
            >
              {selectedAssetIds.length} Selected
            </Flex>
            <Box>
              <Text fontSize="12.5px" fontWeight="600" color="#166534" lineHeight="1.3">
                {selectedAssetIds.length} item{selectedAssetIds.length > 1 ? "s" : ""} selected
              </Text>
              <Text fontSize="11px" color="#15803d" lineHeight="1.2">
                Assign location at Floor, Ward, or Room level or register as beds
              </Text>
            </Box>
          </HStack>

          <HStack spacing="8px" flexWrap="wrap">
            {/* Direct "Assign as Bed" */}
            <Button
              size="sm"
              h="32px"
              bg="#16a34a"
              color="white"
              fontSize="12px"
              fontWeight="600"
              borderRadius="6px"
              leftIcon={<FaBed fontSize="12px" />}
              _hover={{ bg: "#15803d" }}
              _active={{ bg: "#166534" }}
              boxShadow="0 1px 3px rgba(22,163,74,0.3)"
              onClick={() => handleOpenBatchAssign(true)}
            >
              Assign as Bed ({selectedAssetIds.length})
            </Button>

            {/* General "Assign Location" */}
            <Button
              size="sm"
              h="32px"
              bg="#2563eb"
              color="white"
              fontSize="12px"
              fontWeight="600"
              borderRadius="6px"
              leftIcon={<FaExchangeAlt fontSize="11px" />}
              _hover={{ bg: "#1d4ed8" }}
              _active={{ bg: "#1e40af" }}
              boxShadow="0 1px 3px rgba(37,99,235,0.3)"
              onClick={() => handleOpenBatchAssign(false)}
            >
              Assign / Update Location ({selectedAssetIds.length})
            </Button>

            <Button
              size="sm"
              h="32px"
              variant="outline"
              borderColor="#cbd5e1"
              color="#475569"
              fontSize="12px"
              fontWeight="500"
              borderRadius="6px"
              bg="white"
              _hover={{ bg: "#f1f5f9" }}
              onClick={handleClearSelection}
            >
              Clear
            </Button>
          </HStack>
        </Flex>
      )}

      {/* ── Asset Table ── */}
      {assets.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          overflow="hidden"
        >
          <Box overflowX="auto">
            <Table variant="simple" size="sm">
              <Thead>
                <Tr bg="#fafbfc">
                  {/* Selection Checkbox Header with Dropdown Menu */}
                  <Th
                    w="52px"
                    textAlign="center"
                    py="10px"
                    pl="12px"
                    pr="4px"
                    borderBottom="1px solid #e8ecf1"
                  >
                    <Flex align="center" justify="center" gap="2px">
                      <Checkbox
                        size="sm"
                        colorScheme="green"
                        isChecked={isAllPageSelected}
                        isIndeterminate={isSomePageSelected}
                        onChange={handleToggleSelectAll}
                        aria-label="Select all assets on this page"
                      />
                      <Menu size="sm">
                        <MenuButton
                          as={IconButton}
                          icon={<FaChevronDown fontSize="8px" />}
                          size="xs"
                          w="16px"
                          h="16px"
                          minW="16px"
                          variant="ghost"
                          color="#7f8c9b"
                          _hover={{ bg: "#e8ecf1" }}
                          aria-label="Selection options"
                        />
                        <MenuList fontSize="11px" minW="170px" zIndex={20}>
                          <MenuItem onClick={handleSelectAllPage}>
                            Select All on Page ({assets.length})
                          </MenuItem>
                          <MenuItem onClick={handleSelectInStore}>
                            Select All In-Store (Unassigned)
                          </MenuItem>
                          <MenuItem onClick={handleClearSelection}>
                            Deselect All
                          </MenuItem>
                        </MenuList>
                      </Menu>
                    </Flex>
                  </Th>

                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Asset
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Item & Variant
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Location / Bed
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Serial / Batch
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Store
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    GRN Ref
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                    isNumeric
                  >
                    Unit Price
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                  >
                    Status
                  </Th>
                  <Th
                    py="10px"
                    fontSize="10px"
                    fontWeight="600"
                    color="#7f8c9b"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    borderBottom="1px solid #e8ecf1"
                    w="130px"
                    textAlign="center"
                  >
                    Actions
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {assets.map((asset) => {
                  const isSelected = selectedAssetIds.includes(asset.asset_id);
                  const isFloorLevel =
                    asset.location_level === "FLOOR" ||
                    (!asset.room_name && !asset.ward_name && asset.floor_name);
                  const isWardLevel =
                    asset.location_level === "WARD" ||
                    (!asset.room_name && asset.ward_name);

                  return (
                    <Tr
                      key={asset.asset_id}
                      bg={isSelected ? "#f0fdf4" : "white"}
                      _hover={{ bg: isSelected ? "#e6f9ed" : "#f8f9fb" }}
                      transition="background 0.1s"
                      borderBottom="1px solid #f0f2f5"
                      cursor="pointer"
                      onClick={() => handleViewAsset(asset)}
                    >
                      {/* Checkbox Cell */}
                      <Td
                        w="52px"
                        textAlign="center"
                        py="10px"
                        pl="12px"
                        pr="4px"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Checkbox
                          size="sm"
                          colorScheme="green"
                          isChecked={isSelected}
                          onChange={() => handleToggleSelectAsset(asset.asset_id)}
                          aria-label={`Select item ${asset.asset_code}`}
                        />
                      </Td>

                      {/* Asset Code */}
                      <Td py="10px">
                        <HStack spacing="10px">
                          {getAssetAvatar(asset)}
                          <Box>
                            <Text
                              fontSize="12.5px"
                              fontWeight="600"
                              color="#1a73e8"
                              fontFamily="mono"
                              lineHeight="1.3"
                            >
                              {asset.asset_code}
                            </Text>
                            <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                              ID #{asset.asset_id}
                            </Text>
                          </Box>
                        </HStack>
                      </Td>

                      {/* Item & Variant */}
                      <Td py="10px">
                        <Text
                          fontSize="12px"
                          fontWeight="500"
                          color="#2c3e50"
                          lineHeight="1.3"
                          noOfLines={1}
                        >
                          {asset.item_name || "—"}
                        </Text>
                        <HStack spacing="6px" mt="2px">
                          <Text fontSize="11px" color="#7f8c9b" fontFamily="mono" lineHeight="1.3">
                            {asset.item_code}
                          </Text>
                          {asset.category_name && (
                            <>
                              <Box w="3px" h="3px" borderRadius="50%" bg="#bdc3c7" flexShrink={0} />
                              <Text fontSize="11px" color="#5f6b7a" noOfLines={1}>
                                {asset.category_name}
                              </Text>
                            </>
                          )}
                        </HStack>
                      </Td>

                      {/* Location & Bed Column: shows Floor, Ward, or Room level clearly */}
                      <Td py="10px">
                        {asset.building_name || asset.floor_name ? (
                          <VStack align="start" spacing="2px">
                            <HStack spacing="4px">
                              <Icon as={FaMapMarkerAlt} fontSize="11px" color="#2563eb" />
                              <Text
                                fontSize="12px"
                                fontWeight="600"
                                color="#2c3e50"
                                lineHeight="1.3"
                                noOfLines={1}
                              >
                                {asset.building_name || "Bld"}
                                {isFloorLevel ? (
                                  ` • ${asset.floor_name || "Floor"}`
                                ) : isWardLevel ? (
                                  ` • ${asset.ward_name || "Ward"}`
                                ) : (
                                  ` • ${asset.room_name || "Room"}`
                                )}
                              </Text>
                            </HStack>
                            <HStack spacing="5px" flexWrap="wrap">
                              {/* Level Badge */}
                              {isFloorLevel ? (
                                <Badge colorScheme="purple" fontSize="9.5px" px="4px" borderRadius="3px">
                                  Floor Level
                                </Badge>
                              ) : isWardLevel ? (
                                <Badge colorScheme="teal" fontSize="9.5px" px="4px" borderRadius="3px">
                                  Ward Level
                                </Badge>
                              ) : (
                                <Badge colorScheme="blue" fontSize="9.5px" px="4px" borderRadius="3px">
                                  Room Level
                                </Badge>
                              )}

                              {/* Floor name if not floor-level already */}
                              {!isFloorLevel && asset.floor_name && (
                                <Text fontSize="11px" color="#64748b" lineHeight="1.2">
                                  {asset.floor_name}
                                </Text>
                              )}

                              {/* Bed Badge */}
                              {asset.is_bed && (
                                <Flex
                                  bg="#f0fdf4"
                                  borderRadius="4px"
                                  px="5px"
                                  py="1px"
                                  align="center"
                                  gap="3px"
                                  border="1px solid #bbf7d0"
                                >
                                  <Icon as={FaBed} fontSize="10px" color="#16a34a" />
                                  <Text fontSize="10px" fontWeight="600" color="#15803d">
                                    Bed {asset.bed_number ? `#${asset.bed_number}` : ""}
                                  </Text>
                                </Flex>
                              )}
                            </HStack>
                          </VStack>
                        ) : (
                          <Flex align="center" gap="4px">
                            <Box w="4px" h="4px" borderRadius="50%" bg="#94a3b8" />
                            <Text fontSize="11px" color="#94a3b8">
                              In Store (Unassigned)
                            </Text>
                          </Flex>
                        )}
                      </Td>

                      {/* Serial / Batch */}
                      <Td py="10px">
                        <VStack align="start" spacing="2px">
                          {asset.serial_number ? (
                            <HStack spacing="4px">
                              <Box w="3px" h="3px" borderRadius="50%" bg="#0d9488" flexShrink={0} />
                              <Text fontSize="11.5px" color="#0f766e" fontWeight="500" noOfLines={1}>
                                SN: {asset.serial_number}
                              </Text>
                            </HStack>
                          ) : (
                            <Text fontSize="11px" color="#b0b8c4">
                              SN: —
                            </Text>
                          )}
                          {asset.batch_no && (
                            <Text fontSize="11px" color="#7f8c9b" noOfLines={1}>
                              Batch: {asset.batch_no}
                            </Text>
                          )}
                        </VStack>
                      </Td>

                      {/* Store */}
                      <Td py="10px">
                        <Text fontSize="12px" color="#2c3e50" lineHeight="1.3">
                          {asset.store_name || "—"}
                        </Text>
                        {asset.store_type && (
                          <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                            {asset.store_type}
                          </Text>
                        )}
                      </Td>

                      {/* GRN Ref */}
                      <Td py="10px">
                        {asset.grn_id ? (
                          <Box>
                            <Text
                              fontSize="11.5px"
                              fontWeight="500"
                              color="#5f6b7a"
                              fontFamily="mono"
                              lineHeight="1.3"
                            >
                              {asset.grn_id}
                            </Text>
                            {asset.vendor_name && (
                              <Text fontSize="11px" color="#7f8c9b" maxW="120px" noOfLines={1} title={asset.vendor_name}>
                                {asset.vendor_name}
                              </Text>
                            )}
                          </Box>
                        ) : (
                          <Text fontSize="11px" color="#b0b8c4">
                            —
                          </Text>
                        )}
                      </Td>

                      {/* Unit Price */}
                      <Td py="10px" isNumeric>
                        <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                          {formatINR(asset.unit_price)}
                        </Text>
                      </Td>

                      {/* Status */}
                      <Td py="10px">{getStatusBadge(asset.status)}</Td>

                      {/* Actions */}
                      <Td py="10px" onClick={(e) => e.stopPropagation()}>
                        <HStack spacing="3px" justify="center">
                          {/* Quick Action: Assign as Bed / Update Bed Location */}
                          <Tooltip
                            label={asset.is_bed ? "Update Bed Location" : "Assign as Bed"}
                            hasArrow
                            placement="top"
                          >
                            <IconButton
                              icon={<FaBed fontSize="11px" />}
                              size="sm"
                              w="28px"
                              h="28px"
                              minW="28px"
                              variant="ghost"
                              color="#16a34a"
                              borderRadius="6px"
                              _hover={{ bg: "#f0fdf4", color: "#15803d" }}
                              onClick={() => handleOpenSingleAssign(asset, true)}
                              aria-label={asset.is_bed ? "Update Bed Location" : "Assign as Bed"}
                            />
                          </Tooltip>

                          {/* Assign / Update Location */}
                          <Tooltip
                            label={
                              asset.building_name || asset.floor_name || asset.asset_location_id
                                ? "Update Location / Relocate"
                                : "Assign Location"
                            }
                            hasArrow
                            placement="top"
                          >
                            <IconButton
                              icon={
                                asset.building_name || asset.floor_name || asset.asset_location_id ? (
                                  <FaExchangeAlt fontSize="11px" />
                                ) : (
                                  <FaBuilding fontSize="11px" />
                                )
                              }
                              size="sm"
                              w="28px"
                              h="28px"
                              minW="28px"
                              variant="ghost"
                              color={
                                asset.building_name || asset.floor_name || asset.asset_location_id
                                  ? "#7c3aed"
                                  : "#2563eb"
                              }
                              borderRadius="6px"
                              _hover={{
                                bg:
                                  asset.building_name || asset.floor_name || asset.asset_location_id
                                    ? "#f5f3ff"
                                    : "#eff6ff",
                                color:
                                  asset.building_name || asset.floor_name || asset.asset_location_id
                                    ? "#6d28d9"
                                    : "#1d4ed8",
                              }}
                              onClick={() => handleOpenSingleAssign(asset, false)}
                              aria-label={
                                asset.building_name || asset.floor_name || asset.asset_location_id
                                  ? "Update Location"
                                  : "Assign Location"
                              }
                            />
                          </Tooltip>

                          {/* View Details Button */}
                          <Tooltip label="View Details" hasArrow placement="top">
                            <IconButton
                              icon={<FaEye fontSize="11px" />}
                              size="sm"
                              w="28px"
                              h="28px"
                              minW="28px"
                              variant="ghost"
                              color="#7f8c9b"
                              borderRadius="6px"
                              _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                              onClick={() => handleViewAsset(asset)}
                              aria-label="View Details"
                            />
                          </Tooltip>

                          {/* Movement History Button */}
                          <Tooltip label="Movement History" hasArrow placement="top">
                            <IconButton
                              icon={<FaHistory fontSize="11px" />}
                              size="sm"
                              w="28px"
                              h="28px"
                              minW="28px"
                              variant="ghost"
                              color="#7f8c9b"
                              borderRadius="6px"
                              _hover={{ bg: "#f3e8ff", color: "#805ad5" }}
                              onClick={() =>
                                navigate(
                                  `/inventory/assets/movement?asset_id=${asset.asset_id}&hospital_id=${hospital_id}`
                                )
                              }
                              aria-label="Movement History"
                            />
                          </Tooltip>

                          {/* Copy Code Button */}
                          <Tooltip label="Copy Code" hasArrow placement="top">
                            <IconButton
                              icon={
                                copiedCode === asset.asset_code ? (
                                  <FaCheck fontSize="11px" color="#16a34a" />
                                ) : (
                                  <FaCopy fontSize="11px" />
                                )
                              }
                              size="sm"
                              w="28px"
                              h="28px"
                              minW="28px"
                              variant="ghost"
                              color="#7f8c9b"
                              borderRadius="6px"
                              _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                              onClick={() => handleCopy(asset.asset_code, "Asset Code")}
                              aria-label="Copy Code"
                            />
                          </Tooltip>
                        </HStack>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </Box>

          {/* ── Table Footer & Pagination ── */}
          <Flex
            px="16px"
            py="10px"
            borderTop="1px solid #e8ecf1"
            bg="#fafbfc"
            justify="space-between"
            align="center"
            flexWrap="wrap"
            gap="10px"
          >
            <HStack spacing="12px" fontSize="11px" color="#7f8c9b">
              <Text>
                Showing{" "}
                <strong style={{ color: "#2c3e50" }}>
                  {(currentPage - 1) * (pageSize === "all" ? totalRecords : pageSize) + 1}
                </strong>{" "}
                to{" "}
                <strong style={{ color: "#2c3e50" }}>
                  {pageSize === "all" ? totalRecords : Math.min(currentPage * pageSize, totalRecords)}
                </strong>{" "}
                of <strong style={{ color: "#2c3e50" }}>{totalRecords}</strong> assets
              </Text>

              <HStack spacing="4px">
                <Text>Rows:</Text>
                <Select
                  size="xs"
                  w="65px"
                  variant="unstyled"
                  fontSize="11px"
                  color="#2c3e50"
                  cursor="pointer"
                  value={pageSize}
                  onChange={(e) => {
                    const val = e.target.value === "all" ? "all" : parseInt(e.target.value, 10);
                    setPageSize(val);
                    setCurrentPage(1);
                  }}
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value="all">All</option>
                </Select>
              </HStack>
            </HStack>

            {pageSize !== "all" && totalPages > 1 && (
              <HStack spacing="4px">
                <Button
                  size="xs"
                  h="26px"
                  px="8px"
                  borderRadius="4px"
                  variant="outline"
                  borderColor="#e8ecf1"
                  color="#5f6b7a"
                  fontSize="11px"
                  isDisabled={currentPage <= 1 || loading}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  _hover={{ bg: "#f5f7fa" }}
                >
                  Previous
                </Button>

                {Array.from({ length: Math.min(5, totalPages) }, (_, idx) => {
                  let pageNumber = idx + 1;
                  if (totalPages > 5) {
                    if (currentPage > 3) {
                      pageNumber = currentPage - 2 + idx;
                      if (pageNumber > totalPages) {
                        pageNumber = totalPages - 4 + idx;
                      }
                    }
                  }
                  const isCurrent = currentPage === pageNumber;
                  return (
                    <Button
                      key={pageNumber}
                      size="xs"
                      h="26px"
                      minW="26px"
                      px="6px"
                      borderRadius="4px"
                      fontSize="11px"
                      fontWeight={isCurrent ? "600" : "400"}
                      bg={isCurrent ? "#1a73e8" : "transparent"}
                      color={isCurrent ? "white" : "#5f6b7a"}
                      border={isCurrent ? "none" : "1px solid #e8ecf1"}
                      onClick={() => setCurrentPage(pageNumber)}
                      _hover={isCurrent ? { bg: "#1557b0" } : { bg: "#f5f7fa" }}
                    >
                      {pageNumber}
                    </Button>
                  );
                })}

                <Button
                  size="xs"
                  h="26px"
                  px="8px"
                  borderRadius="4px"
                  variant="outline"
                  borderColor="#e8ecf1"
                  color="#5f6b7a"
                  fontSize="11px"
                  isDisabled={currentPage >= totalPages || loading}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  _hover={{ bg: "#f5f7fa" }}
                >
                  Next
                </Button>
              </HStack>
            )}
          </Flex>
        </Box>
      ) : (
        /* ── Empty State ── */
        <Flex
          justify="center"
          align="center"
          py="80px"
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #e8ecf1"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaCube} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm ||
              selectedStore !== "all" ||
              selectedCategory !== "all" ||
              selectedItem !== "all" ||
              selectedStatus !== "all"
                ? "No assets match your search"
                : "No assets yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm ||
              selectedStore !== "all" ||
              selectedCategory !== "all" ||
              selectedItem !== "all" ||
              selectedStatus !== "all"
                ? "Try adjusting your search terms or filter selections"
                : "Assets will appear automatically when GRNs with asset items are received"}
            </Text>
            {(searchTerm ||
              selectedStore !== "all" ||
              selectedCategory !== "all" ||
              selectedItem !== "all" ||
              selectedStatus !== "all") && (
              <Button
                bg="#1a73e8"
                color="white"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                _hover={{ bg: "#1557b0" }}
                mt="8px"
                onClick={handleResetFilters}
              >
                Clear Filters
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── ASSIGN / UPDATE LOCATION & SELECT AS BED MODAL (Hierarchical: Floor, Ward, Room) ── */}
      {(() => {
        const isAlreadyAssigned = assigningAssets.some(
          (a) => Boolean(a.asset_location_id || a.building_id || a.floor_id || a.building_name)
        );
        const hasExistingBed = assigningAssets.some((a) => Boolean(a.is_bed));

        return (
          <Modal
            isOpen={assignModal.isOpen}
            onClose={assignModal.onClose}
            isCentered
            size="lg"
            closeOnOverlayClick={!isSubmittingLocation}
          >
            <ModalOverlay bg="rgba(0,0,0,0.35)" backdropFilter="blur(3px)" />
            <ModalContent
              bg="white"
              borderRadius="12px"
              boxShadow="0 10px 35px rgba(0,0,0,0.15)"
              border="1px solid #e8ecf1"
              overflow="hidden"
            >
              <ModalHeader
                pb="12px"
                borderBottom="1px solid #e8ecf1"
                display="flex"
                justifyContent="space-between"
                alignItems="center"
              >
                <Flex align="center" gap="10px">
                  <Flex
                    w="34px"
                    h="34px"
                    borderRadius="8px"
                    bg={isAlreadyAssigned ? "#f5f3ff" : isBedSelected ? "#dcfce7" : "#eff6ff"}
                    color={isAlreadyAssigned ? "#7c3aed" : isBedSelected ? "#15803d" : "#2563eb"}
                    align="center"
                    justify="center"
                  >
                    <Icon
                      as={isAlreadyAssigned ? FaExchangeAlt : isBedSelected ? FaBed : FaBuilding}
                      fontSize="16px"
                    />
                  </Flex>
                  <Box>
                    <HStack spacing="8px">
                      <Heading fontSize="15px" fontWeight="600" color="#1e293b">
                        {isAlreadyAssigned
                          ? isBedSelected
                            ? "Update Bed Location"
                            : "Update Asset Location"
                          : isBedSelected
                          ? "Assign Location as Bed"
                          : "Assign Asset Location"}
                      </Heading>
                      <Badge
                        colorScheme={isAlreadyAssigned ? "purple" : isBedSelected ? "green" : "blue"}
                        borderRadius="4px"
                        fontSize="10px"
                        px="6px"
                      >
                        {isAlreadyAssigned
                          ? `Relocating (${locationLevel} Level)`
                          : isBedSelected
                          ? "Bed Master Auto-Registration"
                          : `${locationLevel} Level Assignment`}
                      </Badge>
                    </HStack>
                    <Text fontSize="11px" color="#64748b">
                      {isAlreadyAssigned
                        ? `Relocating / updating location for ${assigningAssets.length} item${
                            assigningAssets.length > 1 ? "s" : ""
                          }`
                        : `Assigning ${assigningAssets.length} item${
                            assigningAssets.length > 1 ? "s" : ""
                          } at a time`}
                    </Text>
                  </Box>
                </Flex>
                <ModalCloseButton position="static" isDisabled={isSubmittingLocation} />
              </ModalHeader>

          <ModalBody py="18px">
            <VStack spacing="16px" align="stretch">
              {/* Target Assets Summary Banner */}
              <Box bg="#f8fafc" p="10px 14px" borderRadius="8px" border="1px solid #e2e8f0">
                <HStack justify="space-between" mb="6px">
                  <Text fontSize="11px" fontWeight="600" color="#64748b" textTransform="uppercase" letterSpacing="0.04em">
                    Selected Items ({assigningAssets.length})
                  </Text>
                  {isBedSelected && (
                    <Text fontSize="11px" fontWeight="600" color="#16a34a">
                      Will be registered into Beds table
                    </Text>
                  )}
                </HStack>
                <Flex gap="6px" flexWrap="wrap" maxH="80px" overflowY="auto">
                  {assigningAssets.map((a) => (
                    <Badge
                      key={a.asset_id}
                      px="8px"
                      py="2px"
                      borderRadius="4px"
                      bg="white"
                      border="1px solid #cbd5e1"
                      color="#0f172a"
                      fontSize="11px"
                      fontWeight="500"
                      fontFamily="mono"
                    >
                      {a.asset_code}
                      {a.item_name ? ` • ${a.item_name.substring(0, 15)}` : ""}
                    </Badge>
                  ))}
                </Flex>
              </Box>

              {/* LOCATION HIERARCHY LEVEL SELECTOR (Floor, Ward, Room Level) */}
              <Box>
                <FormLabel fontSize="12px" fontWeight="600" color="#334155" mb="6px">
                  Select Assignment Level:
                </FormLabel>
                <Flex bg="#f1f5f9" p="3px" borderRadius="8px" gap="4px">
                  <Button
                    size="xs"
                    flex="1"
                    h="30px"
                    borderRadius="6px"
                    bg={locationLevel === "FLOOR" ? "white" : "transparent"}
                    color={locationLevel === "FLOOR" ? "#2563eb" : "#64748b"}
                    boxShadow={locationLevel === "FLOOR" ? "0 1px 3px rgba(0,0,0,0.1)" : "none"}
                    fontWeight={locationLevel === "FLOOR" ? "600" : "500"}
                    onClick={() => {
                      setLocationLevel("FLOOR");
                      setSelectedWardId("");
                      setSelectedRoomId("");
                    }}
                  >
                    🏢 Floor Level
                  </Button>
                  <Button
                    size="xs"
                    flex="1"
                    h="30px"
                    borderRadius="6px"
                    bg={locationLevel === "WARD" ? "white" : "transparent"}
                    color={locationLevel === "WARD" ? "#2563eb" : "#64748b"}
                    boxShadow={locationLevel === "WARD" ? "0 1px 3px rgba(0,0,0,0.1)" : "none"}
                    fontWeight={locationLevel === "WARD" ? "600" : "500"}
                    onClick={() => {
                      setLocationLevel("WARD");
                      setSelectedRoomId("");
                    }}
                  >
                    🏥 Ward Level
                  </Button>
                  <Button
                    size="xs"
                    flex="1"
                    h="30px"
                    borderRadius="6px"
                    bg={locationLevel === "ROOM" ? "white" : "transparent"}
                    color={locationLevel === "ROOM" ? "#2563eb" : "#64748b"}
                    boxShadow={locationLevel === "ROOM" ? "0 1px 3px rgba(0,0,0,0.1)" : "none"}
                    fontWeight={locationLevel === "ROOM" ? "600" : "500"}
                    onClick={() => setLocationLevel("ROOM")}
                  >
                    🚪 Room Level
                  </Button>
                </Flex>

                <Text fontSize="11px" color="#64748b" mt="5px">
                  {locationLevel === "FLOOR" &&
                    "🏢 Floor Level: Asset will be assigned to building and floor. Ward ID and Room ID will be empty (null)."}
                  {locationLevel === "WARD" &&
                    "🏥 Ward Level: Asset will be assigned to building, floor, and ward. Room ID will be empty (null)."}
                  {locationLevel === "ROOM" &&
                    "🚪 Room Level: Asset will be assigned to building, floor, room, and optional ward."}
                </Text>
              </Box>

              {/* SELECT AS BED FEATURE SECTION */}
              <Box
                p="12px 14px"
                bg={isBedSelected ? "#f0fdf4" : "#f8fafc"}
                border="1.5px solid"
                borderColor={isBedSelected ? "#86efac" : "#e2e8f0"}
                borderRadius="8px"
                transition="all 0.2s"
              >
                <Flex justify="space-between" align="center">
                  <HStack spacing="10px">
                    <Flex
                      w="28px"
                      h="28px"
                      borderRadius="6px"
                      bg={isBedSelected ? "#dcfce7" : "#e2e8f0"}
                      color={isBedSelected ? "#15803d" : "#64748b"}
                      align="center"
                      justify="center"
                    >
                      <Icon as={FaBed} fontSize="13px" />
                    </Flex>
                    <Box>
                      <HStack spacing="6px">
                        <Text
                          fontSize="13px"
                          fontWeight="600"
                          color={isBedSelected ? "#166534" : "#1e293b"}
                        >
                          Select as Bed (Register in Beds Master)
                        </Text>
                        {hasExistingBed && (
                          <Badge colorScheme="purple" fontSize="9.5px" px="5px" borderRadius="3px">
                            Registered Bed (Locked)
                          </Badge>
                        )}
                      </HStack>
                      <Text fontSize="11px" color={isBedSelected ? "#15803d" : "#64748b"}>
                        {hasExistingBed
                          ? "This asset is already registered in Beds Master and cannot be toggled off."
                          : "Auto-inserts each selected item into the hospital beds table with its location."}
                      </Text>
                    </Box>
                  </HStack>
                  <Switch
                    colorScheme="green"
                    size="md"
                    isChecked={isBedSelected}
                    isDisabled={hasExistingBed}
                    onChange={(e) => {
                      if (!hasExistingBed) {
                        setIsBedSelected(e.target.checked);
                      }
                    }}
                  />
                </Flex>

                {hasExistingBed && (
                  <Text fontSize="10.5px" color="#7c3aed" fontWeight="600" mt="6px">
                    🔒 Bed status is permanent for registered beds and will be preserved during relocation.
                  </Text>
                )}

                {isBedSelected && (
                  <Box mt="12px" pt="12px" borderTop="1px dashed #bbf7d0">
                    <HStack spacing="14px" flexWrap="wrap">
                      <Box flex="1" minW="140px">
                        <Text fontSize="11.5px" fontWeight="600" color="#166534" mb="4px">
                          Bed Type:
                        </Text>
                        <Select
                          size="xs"
                          bg="white"
                          borderColor="#86efac"
                          value={bedType}
                          onChange={(e) => setBedType(e.target.value)}
                        >
                          <option value="General">General Bed</option>
                          <option value="ICU">ICU Bed</option>
                          <option value="Semi-Private">Semi-Private Bed</option>
                          <option value="Private">Private Bed</option>
                          <option value="Emergency">Emergency Bed</option>
                          <option value="Pediatric">Pediatric Bed</option>
                          <option value="Maternity">Maternity Bed</option>
                          <option value="Isolation">Isolation Bed</option>
                        </Select>
                      </Box>

                      <Box flex="1" minW="140px">
                        <Text fontSize="11.5px" fontWeight="600" color="#166534" mb="4px">
                          Initial Bed Status:
                        </Text>
                        <Select
                          size="xs"
                          bg="white"
                          borderColor="#86efac"
                          value={isOccupied ? "occupied" : "available"}
                          onChange={(e) => setIsOccupied(e.target.value === "occupied")}
                        >
                          <option value="available">Available (Vacant)</option>
                          <option value="occupied">Occupied</option>
                        </Select>
                      </Box>
                    </HStack>

                    <Text fontSize="10.5px" color="#15803d" mt="8px">
                      Bed numbers will automatically be set to the asset code (e.g. <code>{assigningAssets[0]?.asset_code || "BED-001"}</code>).
                    </Text>
                  </Box>
                )}
              </Box>

              {/* Relocation / Location Update Notice */}
              {isAlreadyAssigned && (
                <Box p="10px 14px" bg="#f5f3ff" borderRadius="8px" border="1px solid #ddd6fe">
                  <HStack spacing="8px" align="start">
                    <Icon as={FaExchangeAlt} color="#7c3aed" fontSize="13px" mt="2px" flexShrink={0} />
                    <Box>
                      <Text fontSize="12px" fontWeight="600" color="#6d28d9">
                        Update Location & Relocate
                      </Text>
                      <Text fontSize="11px" color="#7c3aed" lineHeight="1.3">
                        Change the Building, Floor, Ward, or Room below. The previous location will automatically be archived into <strong>Asset Movement History</strong>.
                      </Text>
                    </Box>
                  </HStack>
                </Box>
              )}

              {/* Building Selection (Always required) */}
              <FormControl isRequired>
                <FormLabel fontSize="12px" fontWeight="600" color="#334155" mb="4px">
                  Building
                </FormLabel>
                <Select
                  size="sm"
                  borderRadius="6px"
                  fontSize="12.5px"
                  placeholder="Select Building..."
                  value={selectedBuildingId}
                  onChange={(e) => {
                    setSelectedBuildingId(e.target.value);
                    setSelectedFloorId("");
                    setSelectedWardId("");
                    setSelectedRoomId("");
                  }}
                  isDisabled={loadingHierarchy}
                >
                  {(locationHierarchy.buildings || []).map((b) => (
                    <option key={b.building_id} value={b.building_id}>
                      {b.building_name} ({b.building_code})
                    </option>
                  ))}
                </Select>
              </FormControl>

              {/* Floor Selection (Always required) */}
              <FormControl isRequired isDisabled={!selectedBuildingId}>
                <FormLabel fontSize="12px" fontWeight="600" color="#334155" mb="4px">
                  Floor
                </FormLabel>
                <Select
                  size="sm"
                  borderRadius="6px"
                  fontSize="12.5px"
                  placeholder={
                    !selectedBuildingId
                      ? "First select a building..."
                      : availableFloors.length === 0
                      ? "No floors found for this building"
                      : "Select Floor..."
                  }
                  value={selectedFloorId}
                  onChange={(e) => {
                    setSelectedFloorId(e.target.value);
                    setSelectedWardId("");
                    setSelectedRoomId("");
                  }}
                >
                  {availableFloors.map((f) => (
                    <option key={f.floor_id} value={f.floor_id}>
                      {f.floor_name} {f.floor_code ? `(${f.floor_code})` : ""}
                    </option>
                  ))}
                </Select>
              </FormControl>

              {/* Ward Selection (Required if WARD level; Optional / Filter if ROOM level) */}
              {(locationLevel === "WARD" || locationLevel === "ROOM") && (
                <FormControl
                  isRequired={locationLevel === "WARD"}
                  isDisabled={!selectedFloorId}
                >
                  <FormLabel fontSize="12px" fontWeight="600" color="#334155" mb="4px">
                    Ward {locationLevel === "ROOM" && "(Optional / Filter Rooms)"}
                  </FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    fontSize="12.5px"
                    placeholder={
                      !selectedFloorId
                        ? "First select a floor..."
                        : availableWards.length === 0
                        ? "No wards found on this floor"
                        : locationLevel === "WARD"
                        ? "Select Ward..."
                        : "All Wards (or filter rooms)..."
                    }
                    value={selectedWardId}
                    onChange={(e) => {
                      setSelectedWardId(e.target.value);
                      if (locationLevel === "ROOM") {
                        setSelectedRoomId("");
                      }
                    }}
                  >
                    {availableWards.map((w) => (
                      <option key={w.ward_id} value={w.ward_id}>
                        {w.ward_name} {w.ward_code ? `(${w.ward_code})` : ""}
                      </option>
                    ))}
                  </Select>
                </FormControl>
              )}

              {/* Room Selection (Required for ROOM level only) */}
              {locationLevel === "ROOM" && (
                <FormControl isRequired isDisabled={!selectedFloorId}>
                  <FormLabel fontSize="12px" fontWeight="600" color="#334155" mb="4px">
                    Room
                  </FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    fontSize="12.5px"
                    placeholder={
                      !selectedFloorId
                        ? "First select a floor..."
                        : availableRooms.length === 0
                        ? "No rooms found on this floor / ward"
                        : "Select Room..."
                    }
                    value={selectedRoomId}
                    onChange={(e) => {
                      setSelectedRoomId(e.target.value);
                      // If room has ward_code and no ward is selected, auto-select ward
                      const chosenRoom = availableRooms.find(
                        (r) => String(r.room_id) === String(e.target.value)
                      );
                      if (chosenRoom?.ward_code && !selectedWardId) {
                        const matchedWard = (locationHierarchy.wards || []).find(
                          (w) => w.ward_code === chosenRoom.ward_code
                        );
                        if (matchedWard) {
                          setSelectedWardId(String(matchedWard.ward_id));
                        }
                      }
                    }}
                  >
                    {availableRooms.map((r) => (
                      <option key={r.room_id} value={r.room_id}>
                        {r.room_name} ({r.room_code || "Room"}) {r.room_type ? `[${r.room_type}]` : ""}
                      </option>
                    ))}
                  </Select>
                </FormControl>
              )}

              {/* Optional Assignment Notes */}
              <FormControl>
                <FormLabel fontSize="12px" fontWeight="500" color="#475569" mb="4px">
                  Assignment Notes (Optional)
                </FormLabel>
                <Input
                  size="sm"
                  borderRadius="6px"
                  fontSize="12px"
                  placeholder="e.g. Floor corridor equipment, ward expansion, or room setup"
                  value={assignmentNotes}
                  onChange={(e) => setAssignmentNotes(e.target.value)}
                />
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px solid #e8ecf1" pt="12px" bg="#fafbfc">
            <Button
              size="sm"
              h="32px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              variant="outline"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              _hover={{ bg: "#f5f7fa" }}
              mr="8px"
              onClick={assignModal.onClose}
              isDisabled={isSubmittingLocation}
            >
              Cancel
            </Button>
            <Button
              bg={isBedSelected ? "#16a34a" : isAlreadyAssigned ? "#7c3aed" : "#2563eb"}
              color="white"
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="600"
              _hover={{ bg: isBedSelected ? "#15803d" : isAlreadyAssigned ? "#6d28d9" : "#1d4ed8" }}
              _active={{ bg: isBedSelected ? "#166534" : isAlreadyAssigned ? "#5b21b6" : "#1e40af" }}
              isLoading={isSubmittingLocation}
              loadingText={isAlreadyAssigned ? "Updating Location..." : "Assigning..."}
              onClick={handleAssignLocationSubmit}
              leftIcon={
                isAlreadyAssigned ? (
                  <FaExchangeAlt fontSize="10px" />
                ) : isBedSelected ? (
                  <FaBed fontSize="12px" />
                ) : (
                  <FaCheck fontSize="10px" />
                )
              }
            >
              {isAlreadyAssigned
                ? isBedSelected
                  ? `Update Bed Location (${assigningAssets.length})`
                  : `Update Location (${assigningAssets.length})`
                : isBedSelected
                ? `Confirm & Register as Bed (${assigningAssets.length})`
                : `Confirm Assignment (${assigningAssets.length})`}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    );
  })()}

      {/* ── Asset Details Modal ── */}
      <Modal
        isOpen={detailModal.isOpen}
        onClose={detailModal.onClose}
        isCentered
        size="lg"
        scrollBehavior="inside"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 8px 32px rgba(0,0,0,0.12)"
          border="1px solid #e8ecf1"
          overflow="hidden"
        >
          <ModalHeader
            pb="12px"
            borderBottom="1px solid #e8ecf1"
            display="flex"
            justifyContent="space-between"
            alignItems="center"
          >
            <Flex align="center" gap="10px">
              {selectedAsset && getAssetAvatar(selectedAsset)}
              <Box>
                <HStack spacing="8px">
                  <Text fontSize="14px" fontWeight="600" color="#2c3e50" fontFamily="mono">
                    {selectedAsset?.asset_code}
                  </Text>
                  {selectedAsset && getStatusBadge(selectedAsset.status)}
                </HStack>
                <Text fontSize="11px" color="#7f8c9b">
                  Asset ID #{selectedAsset?.asset_id} • Created {formatDate(selectedAsset?.created_at)}
                </Text>
              </Box>
            </Flex>
            <ModalCloseButton position="static" />
          </ModalHeader>

          <ModalBody py="16px">
            {selectedAsset && (
              <Box>
                {/* Barcode Visual Strip */}
                <Box
                  p="10px"
                  bg="#f8f9fb"
                  borderRadius="6px"
                  border="1px dashed #d0d5dd"
                  textAlign="center"
                  mb="16px"
                >
                  <Text
                    fontSize="22px"
                    fontFamily="monospace"
                    letterSpacing="4px"
                    fontWeight="700"
                    color="#2c3e50"
                    lineHeight="1"
                    mb="4px"
                  >
                    ||| | |||| | ||| || ||||
                  </Text>
                  <Text fontSize="12px" fontWeight="600" fontFamily="mono" color="#1a73e8">
                    {selectedAsset.asset_code}
                  </Text>
                </Box>

                {/* Section: Assigned Location & Bed Details */}
                <ModalSection title="Location & Bed Assignment">
                  <ModalFieldRow
                    label="Current Status"
                    value={selectedAsset.status || "IN_STORE"}
                  />
                  <ModalFieldRow
                    label="Location Level"
                    value={
                      selectedAsset.location_level
                        ? `${selectedAsset.location_level} LEVEL`
                        : selectedAsset.room_name
                        ? "ROOM LEVEL"
                        : selectedAsset.ward_name
                        ? "WARD LEVEL"
                        : selectedAsset.floor_name
                        ? "FLOOR LEVEL"
                        : "Not Assigned (In Store)"
                    }
                  />
                  <ModalFieldRow
                    label="Building"
                    value={
                      selectedAsset.building_name
                        ? `${selectedAsset.building_name} (${selectedAsset.building_code || ""})`
                        : "Not Assigned (In Store)"
                    }
                  />
                  <ModalFieldRow
                    label="Floor"
                    value={
                      selectedAsset.floor_name
                        ? `${selectedAsset.floor_name} (${selectedAsset.floor_code || ""})`
                        : "—"
                    }
                  />
                  <ModalFieldRow
                    label="Ward"
                    value={
                      selectedAsset.ward_name
                        ? `${selectedAsset.ward_name} (${selectedAsset.ward_code || ""})`
                        : selectedAsset.location_level === "FLOOR"
                        ? "— (Empty at Floor Level)"
                        : "—"
                    }
                  />
                  <ModalFieldRow
                    label="Room"
                    value={
                      selectedAsset.room_name
                        ? `${selectedAsset.room_name} (${selectedAsset.room_code || ""})${
                            selectedAsset.room_type ? ` - ${selectedAsset.room_type}` : ""
                          }`
                        : selectedAsset.location_level === "FLOOR" || selectedAsset.location_level === "WARD"
                        ? "— (Empty at Floor/Ward Level)"
                        : "—"
                    }
                  />
                  <ModalFieldRow
                    label="Hospital Bed Asset"
                    value={
                      selectedAsset.is_bed
                        ? `Yes (Bed #${selectedAsset.bed_number || selectedAsset.bed_id || "Active"}) - Status: ${
                            selectedAsset.bed_occupied ? "Occupied" : "Available"
                          }`
                        : "No"
                    }
                  />
                </ModalSection>

                {/* Section 1: Item Details */}
                <ModalSection title="Item Specifications">
                  <ModalFieldRow label="Item Name" value={selectedAsset.item_name} />
                  <ModalFieldRow label="Item Code" value={selectedAsset.item_code} />
                  <ModalFieldRow
                    label="Category"
                    value={
                      selectedAsset.category_name
                        ? `${selectedAsset.category_name}${selectedAsset.subcategory_name ? ` / ${selectedAsset.subcategory_name}` : ""}`
                        : "—"
                    }
                  />
                  <ModalFieldRow
                    label="UOM / Unit"
                    value={selectedAsset.uom_name ? `${selectedAsset.uom_name} (${selectedAsset.uom_unit || ""})` : "—"}
                  />
                  {selectedAsset.hsn_code && <ModalFieldRow label="HSN Code" value={selectedAsset.hsn_code} />}
                  {selectedAsset.item_description && (
                    <ModalFieldRow label="Description" value={selectedAsset.item_description} />
                  )}
                </ModalSection>

                {/* Section 2: Variant & Identification */}
                <ModalSection title="Identification & Serial Tracking">
                  <ModalFieldRow label="Variant Name" value={selectedAsset.varient_name || "Standard Variant"} />
                  <ModalFieldRow label="Variant Code / SKU" value={selectedAsset.varient_code || selectedAsset.sku_code} />
                  <ModalFieldRow label="Serial Number" value={selectedAsset.serial_number} />
                  <ModalFieldRow label="Batch Number" value={selectedAsset.batch_no} />
                </ModalSection>

                {/* Section 3: Store & Facility */}
                <ModalSection title="Store & Facility">
                  <ModalFieldRow label="Store Name" value={selectedAsset.store_name} />
                  <ModalFieldRow label="Store Code / Type" value={`${selectedAsset.store_code || ""} ${selectedAsset.store_type ? `(${selectedAsset.store_type})` : ""}`} />
                  <ModalFieldRow label="Facility" value={selectedAsset.hospital_name || `Hospital #${hospital_id}`} />
                  <ModalFieldRow label="Unit Cost Valuation" value={formatINR(selectedAsset.unit_price)} />
                </ModalSection>

                {/* Section 4: Procurement & GRN */}
                <ModalSection title="Procurement & Inward Details">
                  <ModalFieldRow label="GRN Number" value={selectedAsset.grn_id} />
                  <ModalFieldRow label="Invoice Number" value={selectedAsset.invoice_number} />
                  <ModalFieldRow label="Supplier / Vendor" value={selectedAsset.vendor_name} />
                  <ModalFieldRow label="Inward Date" value={formatDate(selectedAsset.grn_date || selectedAsset.created_at)} />
                </ModalSection>

                {/* Section 5: Location Movement History & Audit Trail */}
                <ModalSection title={`Location Movement History (${movementHistory.length})`}>
                  {loadingMovements ? (
                    <Flex justify="center" py="14px">
                      <Spinner size="sm" color="#2563eb" mr="8px" />
                      <Text fontSize="12px" color="#64748b">
                        Loading movement records...
                      </Text>
                    </Flex>
                  ) : movementHistory.length === 0 ? (
                    <Box py="10px" textAlign="center">
                      <Text fontSize="12px" color="#94a3b8">
                        No movement history recorded yet.
                      </Text>
                    </Box>
                  ) : (
                    <VStack spacing="8px" align="stretch" pt="4px">
                      {movementHistory.map((m, idx) => (
                        <Box
                          key={m.movement_id || idx}
                          p="10px 12px"
                          borderRadius="6px"
                          border="1px solid #e2e8f0"
                          bg="#f8fafc"
                        >
                          <Flex justify="space-between" align="center" mb="6px">
                            <HStack spacing="6px">
                              <Badge
                                colorScheme={
                                  m.movement_type === "INITIAL_ASSIGNMENT"
                                    ? "blue"
                                    : m.movement_type === "UPDATE_LOCATION"
                                    ? "purple"
                                    : "orange"
                                }
                                fontSize="9.5px"
                                px="6px"
                                borderRadius="4px"
                              >
                                {m.movement_type === "INITIAL_ASSIGNMENT"
                                  ? "Initial Assignment"
                                  : m.movement_type === "UPDATE_LOCATION"
                                  ? "Relocation / Update"
                                  : "Unassigned"}
                              </Badge>
                              {m.is_bed && (
                                <Badge colorScheme="green" fontSize="9px" px="5px" borderRadius="3px">
                                  Bed
                                </Badge>
                              )}
                            </HStack>
                            <Text fontSize="10.5px" color="#64748b" fontFamily="mono">
                              {formatDateTime(m.created_at)}
                            </Text>
                          </Flex>

                          {/* From -> To */}
                          <Flex align="center" gap="8px" my="4px" flexWrap="wrap">
                            <Box
                              flex="1"
                              minW="130px"
                              bg="white"
                              p="6px 8px"
                              borderRadius="4px"
                              border="1px solid #e2e8f0"
                            >
                              <Text fontSize="9.5px" color="#94a3b8" fontWeight="600" textTransform="uppercase">
                                From
                              </Text>
                              <Text fontSize="11px" fontWeight="500" color="#334155" noOfLines={1}>
                                {m.from_building_name || m.from_floor_name
                                  ? [
                                      m.from_building_name,
                                      m.from_floor_name,
                                      m.from_ward_name ? `Ward: ${m.from_ward_name}` : null,
                                      m.from_room_name ? `Room: ${m.from_room_name}` : null,
                                    ]
                                      .filter(Boolean)
                                      .join(" • ")
                                  : "In Store (Unassigned)"}
                              </Text>
                            </Box>

                            <Icon as={FaArrowRight} color="#94a3b8" fontSize="10px" />

                            <Box
                              flex="1"
                              minW="130px"
                              bg="white"
                              p="6px 8px"
                              borderRadius="4px"
                              border="1px solid #e2e8f0"
                            >
                              <Text fontSize="9.5px" color="#94a3b8" fontWeight="600" textTransform="uppercase">
                                To
                              </Text>
                              <Text fontSize="11px" fontWeight="600" color="#2563eb" noOfLines={1}>
                                {m.to_building_name || m.to_floor_name
                                  ? [
                                      m.to_building_name,
                                      m.to_floor_name,
                                      m.to_ward_name ? `Ward: ${m.to_ward_name}` : null,
                                      m.to_room_name ? `Room: ${m.to_room_name}` : null,
                                    ]
                                      .filter(Boolean)
                                      .join(" • ")
                                  : "In Store"}
                              </Text>
                            </Box>
                          </Flex>

                          {/* Reason / Moved by */}
                          <Flex justify="space-between" mt="4px" fontSize="10.5px" color="#64748b">
                            <Text noOfLines={1}>Note: {m.reason || "Location updated"}</Text>
                            {m.moved_by_first_name && (
                              <Text>
                                By: {m.moved_by_first_name} {m.moved_by_last_name || ""}
                              </Text>
                            )}
                          </Flex>
                        </Box>
                      ))}
                    </VStack>
                  )}
                </ModalSection>

                {/* Section 6: Audit Timestamps */}
                <ModalSection title="System Audit">
                  <ModalFieldRow label="Created Timestamp" value={formatDateTime(selectedAsset.created_at)} />
                  <ModalFieldRow label="Last Updated" value={formatDateTime(selectedAsset.updated_at)} />
                </ModalSection>
              </Box>
            )}
          </ModalBody>

          <ModalFooter borderTop="1px solid #e8ecf1" pt="10px">
            <Button
              size="sm"
              h="30px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              bg="#f0fdf4"
              color="#16a34a"
              _hover={{ bg: "#dcfce7" }}
              mr="8px"
              onClick={() => {
                detailModal.onClose();
                handleOpenSingleAssign(selectedAsset, true);
              }}
              leftIcon={<FaBed fontSize="11px" />}
            >
              {selectedAsset?.is_bed ? "Update Bed Location" : "Assign as Bed"}
            </Button>
            <Button
              size="sm"
              h="30px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              bg={selectedAsset?.building_name ? "#f5f3ff" : "#eff6ff"}
              color={selectedAsset?.building_name ? "#7c3aed" : "#2563eb"}
              _hover={{ bg: selectedAsset?.building_name ? "#ede9fe" : "#dbeafe" }}
              mr="8px"
              onClick={() => {
                detailModal.onClose();
                handleOpenSingleAssign(selectedAsset, false);
              }}
              leftIcon={
                selectedAsset?.building_name ? (
                  <FaExchangeAlt fontSize="10px" />
                ) : (
                  <FaBuilding fontSize="11px" />
                )
              }
            >
              {selectedAsset?.building_name ? "Update Location" : "Assign Location"}
            </Button>
            <Button
              size="sm"
              h="30px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              variant="outline"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              _hover={{ bg: "#f5f7fa" }}
              mr="8px"
              onClick={() => handleCopy(selectedAsset?.asset_code, "Asset Code")}
              leftIcon={<FaCopy fontSize="10px" />}
            >
              Copy Code
            </Button>
            <Button
              bg="#1a73e8"
              color="white"
              size="sm"
              h="30px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#1557b0" }}
              onClick={detailModal.onClose}
            >
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default AssetManagementPage;
