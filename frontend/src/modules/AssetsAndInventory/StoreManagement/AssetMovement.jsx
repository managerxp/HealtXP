import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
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
  Badge,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaRedo,
  FaCube,
  FaDownload,
  FaBuilding,
  FaBed,
  FaMapMarkerAlt,
  FaHistory,
  FaCalendarAlt,
  FaUser,
  FaInfoCircle,
  FaStream,
  FaChevronLeft,
  FaChevronRight,
  FaArrowLeft,
  FaEye,
  FaSort,
  FaSortUp,
  FaSortDown,
  FaChartPie,
} from "react-icons/fa";
import { assetMovementAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const AssetMovement = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  // Hospital ID strictly from query parameters with fallback to auth user context
  const hospital_id = searchParams.get("hospital_id") || user?.hospital_id || 1;

  // Selected asset from query parameters if present
  const queryAssetId = searchParams.get("asset_id") || "all";

  // ── Data States ──
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assetsList, setAssetsList] = useState([]);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState(queryAssetId);
  const [selectedAssetSpotlight, setSelectedAssetSpotlight] = useState(null);

  // ── Filters & Search ──
  const [movementTypeFilter, setMovementTypeFilter] = useState("all");
  const [isBedFilter, setIsBedFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [viewMode, setViewMode] = useState("table"); // 'table' | 'timeline' (Table default like Patients.jsx)

  // ── Sorting & Pagination ──
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("DESC");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // ── Summary Metrics ──
  const [summary, setSummary] = useState({
    total_movements: 0,
    unique_assets_moved: 0,
    total_relocations: 0,
    total_initial_assignments: 0,
    total_unassignments: 0,
    total_bed_movements: 0,
  });

  // ── Detail Modal ──
  const detailModal = useDisclosure();
  const [activeMovement, setActiveMovement] = useState(null);

  // ── Sync URL query parameters when hospital_id or asset_id changes ──
  const updateUrlParams = useCallback(
    (newAssetId) => {
      const newParams = new URLSearchParams(searchParams);
      newParams.set("hospital_id", hospital_id);
      if (newAssetId && newAssetId !== "all") {
        newParams.set("asset_id", newAssetId);
      } else {
        newParams.delete("asset_id");
      }
      setSearchParams(newParams, { replace: true });
    },
    [hospital_id, searchParams, setSearchParams]
  );

  // ── Fetch Assets List for Dropdown Selector ──
  const fetchAssetsList = useCallback(async () => {
    try {
      setLoadingAssets(true);
      const res = await assetMovementAPI.getMovementAssets({
        hospital_id: hospital_id,
      });
      if (res.data?.success) {
        const list = res.data.data || [];
        setAssetsList(list);
        if (selectedAssetId !== "all") {
          const match = list.find((a) => String(a.asset_id) === String(selectedAssetId));
          setSelectedAssetSpotlight(match || null);
        }
      }
    } catch (err) {
      console.warn("Could not load assets list for selector:", err);
    } finally {
      setLoadingAssets(false);
    }
  }, [hospital_id, selectedAssetId]);

  useEffect(() => {
    fetchAssetsList();
  }, [fetchAssetsList]);

  // ── Fetch Movements (Display Function with hospital_id in query params) ──
  const fetchMovements = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        hospital_id: hospital_id,
        asset_id: selectedAssetId !== "all" ? selectedAssetId : undefined,
        movement_type: movementTypeFilter !== "all" ? movementTypeFilter : undefined,
        is_bed: isBedFilter !== "all" ? isBedFilter : undefined,
        search: searchTerm.trim() ? searchTerm.trim() : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page: currentPage,
        limit: pageSize,
        sortBy: sortBy,
        sortOrder: sortOrder,
      };

      const res = await assetMovementAPI.getMovements(params);
      if (res.data?.success) {
        setMovements(res.data.data || []);
        if (res.data.pagination) {
          setTotalRecords(res.data.pagination.total || 0);
          setTotalPages(res.data.pagination.totalPages || 1);
        }
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
      } else {
        setMovements([]);
      }
    } catch (err) {
      console.error("Failed to fetch movements:", err);
      toast({
        title: "Error fetching asset movements",
        description: err.response?.data?.message || err.message || "Failed to load records.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      setMovements([]);
    } finally {
      setLoading(false);
    }
  }, [
    hospital_id,
    selectedAssetId,
    movementTypeFilter,
    isBedFilter,
    searchTerm,
    dateFrom,
    dateTo,
    currentPage,
    pageSize,
    sortBy,
    sortOrder,
    toast,
  ]);

  useEffect(() => {
    fetchMovements();
  }, [fetchMovements]);

  // ── Asset Selection Handlers ──
  const handleAssetSelect = (e) => {
    const val = e.target.value;
    setSelectedAssetId(val);
    setCurrentPage(1);
    updateUrlParams(val);

    if (val !== "all") {
      const match = assetsList.find((a) => String(a.asset_id) === String(val));
      setSelectedAssetSpotlight(match || null);
    } else {
      setSelectedAssetSpotlight(null);
    }
  };

  const handleClearAssetSelection = () => {
    setSelectedAssetId("all");
    setSelectedAssetSpotlight(null);
    setCurrentPage(1);
    updateUrlParams("all");
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setMovementTypeFilter("all");
    setIsBedFilter("all");
    setDateFrom("");
    setDateTo("");
    setSelectedAssetId("all");
    setSelectedAssetSpotlight(null);
    setCurrentPage(1);
    updateUrlParams("all");
  };

  const handleSortChange = (col) => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === "ASC" ? "DESC" : "ASC"));
    } else {
      setSortBy(col);
      setSortOrder("DESC");
    }
    setCurrentPage(1);
  };

  // ── Format Date Helper ──
  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return "—";
    const d = new Date(dateString);
    return `${d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })} at ${d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  };

  // ── Export CSV ──
  const handleExportCSV = async () => {
    try {
      toast({
        title: "Preparing Export",
        description: "Downloading movement audit records...",
        status: "info",
        duration: 2000,
        isClosable: true,
      });

      const params = {
        hospital_id: hospital_id,
        asset_id: selectedAssetId !== "all" ? selectedAssetId : undefined,
        movement_type: movementTypeFilter !== "all" ? movementTypeFilter : undefined,
        is_bed: isBedFilter !== "all" ? isBedFilter : undefined,
        search: searchTerm.trim() ? searchTerm.trim() : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        limit: "all",
      };

      const res = await assetMovementAPI.getMovements(params);
      const rows = res.data?.data || movements;

      if (!rows || rows.length === 0) {
        toast({
          title: "No Data",
          description: "There are no records to export.",
          status: "warning",
          duration: 2500,
          isClosable: true,
        });
        return;
      }

      const headers = [
        "Movement ID",
        "Timestamp",
        "Asset Code",
        "Item Name",
        "Item Code",
        "Serial Number",
        "Movement Type",
        "Bed Conversion",
        "From Level",
        "From Building",
        "From Floor",
        "From Ward",
        "From Room",
        "To Level",
        "To Building",
        "To Floor",
        "To Ward",
        "To Room",
        "Bed Number",
        "Reason / Note",
        "Moved By",
      ];

      const csvRows = [headers.join(",")];

      rows.forEach((r) => {
        const row = [
          r.movement_id || "",
          r.created_at ? new Date(r.created_at).toLocaleString() : "",
          `"${(r.asset_code || "").replace(/"/g, '""')}"`,
          `"${(r.item_name || "").replace(/"/g, '""')}"`,
          `"${(r.item_code || "").replace(/"/g, '""')}"`,
          `"${(r.serial_number || "").replace(/"/g, '""')}"`,
          `"${(r.movement_type || "").replace(/"/g, '""')}"`,
          r.is_bed ? "Yes" : "No",
          `"${(r.from_location_level || "").replace(/"/g, '""')}"`,
          `"${(r.from_building_name || "").replace(/"/g, '""')}"`,
          `"${(r.from_floor_name || "").replace(/"/g, '""')}"`,
          `"${(r.from_ward_name || "").replace(/"/g, '""')}"`,
          `"${(r.from_room_name || "").replace(/"/g, '""')}"`,
          `"${(r.to_location_level || "").replace(/"/g, '""')}"`,
          `"${(r.to_building_name || "").replace(/"/g, '""')}"`,
          `"${(r.to_floor_name || "").replace(/"/g, '""')}"`,
          `"${(r.to_ward_name || "").replace(/"/g, '""')}"`,
          `"${(r.to_room_name || "").replace(/"/g, '""')}"`,
          `"${(r.bed_number || "").replace(/"/g, '""')}"`,
          `"${(r.reason || "").replace(/"/g, '""')}"`,
          `"${(r.moved_by_name || "").replace(/"/g, '""')}"`,
        ];
        csvRows.push(row.join(","));
      });

      const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute(
        "download",
        `Asset_Movement_Audit_Hosp${hospital_id}_${new Date().toISOString().slice(0, 10)}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "Export Successful",
        description: `Exported ${rows.length} movement records.`,
        status: "success",
        duration: 2500,
        isClosable: true,
      });
    } catch (err) {
      toast({
        title: "Export Failed",
        description: err.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // ── Helper: Badges in Patients.jsx style ──
  const renderMovementTypeBadge = (type) => {
    const t = String(type || "RELOCATION").toUpperCase();
    if (t === "INITIAL_ASSIGNMENT") {
      return (
        <Flex
          bg="#e6f4ea"
          borderRadius="4px"
          px="6px"
          py="2px"
          display="inline-flex"
          align="center"
          gap="4px"
        >
          <Box w="3px" h="3px" borderRadius="50%" bg="#16a34a" />
          <Text fontSize="11px" fontWeight="500" color="#137333">
            Initial Assigned
          </Text>
        </Flex>
      );
    }
    if (t === "UPDATE_LOCATION" || t === "RELOCATION") {
      return (
        <Flex
          bg="#F0EEFE"
          borderRadius="4px"
          px="6px"
          py="2px"
          display="inline-flex"
          align="center"
          gap="4px"
        >
          <Box w="3px" h="3px" borderRadius="50%" bg="#111111" />
          <Text fontSize="11px" fontWeight="500" color="#111111">
            Relocated
          </Text>
        </Flex>
      );
    }
    if (t === "UNASSIGNMENT") {
      return (
        <Flex
          bg="#fef3c7"
          borderRadius="4px"
          px="6px"
          py="2px"
          display="inline-flex"
          align="center"
          gap="4px"
        >
          <Box w="3px" h="3px" borderRadius="50%" bg="#d97706" />
          <Text fontSize="11px" fontWeight="500" color="#b45309">
            Unassigned
          </Text>
        </Flex>
      );
    }
    return (
      <Flex
        bg="#f1f3f4"
        borderRadius="4px"
        px="6px"
        py="2px"
        display="inline-flex"
        align="center"
      >
        <Text fontSize="11px" fontWeight="500" color="#5f6368">
          {type}
        </Text>
      </Flex>
    );
  };

  // ── Helper: Format Location Path Text ──
  const formatLocationPath = (bName, fName, wName, rName, level) => {
    if (!bName && !fName && !wName && !rName) {
      return level ? `Level: ${level}` : "Initial Stock / Unassigned";
    }
    const parts = [];
    if (bName) parts.push(bName);
    if (fName) parts.push(fName);
    if (wName) parts.push(`Ward: ${wName}`);
    if (rName) parts.push(`Room: ${rName}`);

    return parts.length > 0 ? parts.join(" • ") : "Unassigned";
  };

  const handleOpenDetailModal = (item) => {
    setActiveMovement(item);
    detailModal.onOpen();
  };

  // ── Reusable Field Row in Detail Modal ──
  const ModalFieldRow = ({ label, value, isHighlight }) => (
    <Flex
      justify="space-between"
      align="baseline"
      py="8px"
      borderBottom="1px solid #f0f2f5"
    >
      <Text fontSize="12px" fontWeight="500" color="#969696" flexShrink={0} mr="16px">
        {label}
      </Text>
      <Text
        fontSize="12.5px"
        fontWeight={isHighlight ? "600" : "400"}
        color={isHighlight ? "#111111" : "#161616"}
        textAlign="right"
        wordBreak="break-word"
      >
        {value || "—"}
      </Text>
    </Flex>
  );

  return (
    <Box>
      {/* ── Page Header (Patients.jsx pattern) ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
              Asset Movement & Location History
            </Heading>
            <Flex
              bg="#F0EEFE"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#111111">
                {totalRecords}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#969696">
            Track asset transfers, room relocations, ward movements, and bed history
          </Text>
        </Box>

        <HStack spacing="8px">
          <Button
            as={Link}
            to="/inventory/dashboard"
            variant="outline"
            borderColor="#d0d5dd"
            color="#111111"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaChartPie fontSize="11px" />}
            _hover={{ bg: "#F0EEFE" }}
          >
            Dashboard
          </Button>

          <Button
            as={Link}
            to="/inventory/assets"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaArrowLeft fontSize="10px" />}
            _hover={{ bg: "#f5f7fa" }}
          >
            Asset Registry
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
            isDisabled={loading || movements.length === 0}
          >
            Export CSV
          </Button>

          <Button
            bg="#111111"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaRedo fontSize="10px" />}
            _hover={{ bg: "#262629" }}
            _active={{ bg: "#111111" }}
            transition="background 0.1s"
            isLoading={loading}
            onClick={fetchMovements}
          >
            Refresh
          </Button>
        </HStack>
      </Flex>

      {/* ── Compact Metric Strip (Patients.jsx / AssetManagement.jsx pattern) ── */}
      <Flex
        mb="16px"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        p="12px 16px"
        align="center"
        justify="space-between"
        flexWrap="wrap"
        gap="14px"
      >
        <HStack spacing="18px" flexWrap="wrap">
          {/* Total Movements */}
          <Box>
            <Text fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase" letterSpacing="0.04em">
              Total Movements
            </Text>
            <Text fontSize="14px" fontWeight="600" color="#161616" lineHeight="1.3">
              {summary.total_movements || 0}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#EFEFEF" />

          {/* Relocations */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#111111" />
              <Text fontSize="10px" fontWeight="600" color="#111111" textTransform="uppercase">
                Relocations
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#161616" lineHeight="1.3">
              {summary.total_relocations || 0}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#EFEFEF" />

          {/* Initial Assigned */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#16a34a" />
              <Text fontSize="10px" fontWeight="600" color="#15803d" textTransform="uppercase">
                Initial Assigned
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#161616" lineHeight="1.3">
              {summary.total_initial_assignments || 0}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#EFEFEF" />

          {/* Bed Movements */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#4A3FD1" />
              <Text fontSize="10px" fontWeight="600" color="#4A3FD1" textTransform="uppercase">
                Bed Moves
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#161616" lineHeight="1.3">
              {summary.total_bed_movements || 0}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#EFEFEF" />

          {/* Unassigned */}
          <Box>
            <Flex align="center" gap="4px">
              <Box w="4px" h="4px" borderRadius="50%" bg="#ea580c" />
              <Text fontSize="10px" fontWeight="600" color="#ea580c" textTransform="uppercase">
                Unassigned
              </Text>
            </Flex>
            <Text fontSize="14px" fontWeight="600" color="#161616" lineHeight="1.3">
              {summary.total_unassignments || 0}
            </Text>
          </Box>

          <Box w="1px" h="24px" bg="#EFEFEF" />

          {/* Assets Tracked */}
          <Box>
            <Text fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase" letterSpacing="0.04em">
              Assets Tracked
            </Text>
            <Text fontSize="14px" fontWeight="600" color="#161616" lineHeight="1.3">
              {summary.unique_assets_moved || 0}
            </Text>
          </Box>
        </HStack>

        {/* View Mode Toggle */}
        <HStack spacing="4px" bg="#f1f3f4" p="2px" borderRadius="6px">
          <Button
            size="xs"
            h="24px"
            px="10px"
            borderRadius="4px"
            variant={viewMode === "table" ? "solid" : "ghost"}
            bg={viewMode === "table" ? "white" : "transparent"}
            color={viewMode === "table" ? "#111111" : "#5f6368"}
            boxShadow={viewMode === "table" ? "0 1px 2px rgba(0,0,0,0.06)" : "none"}
            fontSize="11.5px"
            fontWeight="500"
            leftIcon={<FaHistory fontSize="10px" />}
            onClick={() => setViewMode("table")}
          >
            Table
          </Button>
          <Button
            size="xs"
            h="24px"
            px="10px"
            borderRadius="4px"
            variant={viewMode === "timeline" ? "solid" : "ghost"}
            bg={viewMode === "timeline" ? "white" : "transparent"}
            color={viewMode === "timeline" ? "#111111" : "#5f6368"}
            boxShadow={viewMode === "timeline" ? "0 1px 2px rgba(0,0,0,0.06)" : "none"}
            fontSize="11.5px"
            fontWeight="500"
            leftIcon={<FaStream fontSize="10px" />}
            onClick={() => setViewMode("timeline")}
          >
            Timeline
          </Button>
        </HStack>
      </Flex>

      {/* ── Asset Selector Card & Active Location Spotlight ── */}
      <Box
        mb="16px"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        p="12px 16px"
      >
        <Flex
          direction={{ base: "column", md: "row" }}
          justify="space-between"
          align={{ base: "flex-start", md: "center" }}
          gap="12px"
        >
          <HStack spacing="10px" flex="1" w="100%">
            <Box
              w="32px"
              h="32px"
              borderRadius="6px"
              bg="#F0EEFE"
              color="#111111"
              display="flex"
              alignItems="center"
              justifyContent="center"
              flexShrink={0}
            >
              <FaCube fontSize="14px" />
            </Box>
            <Box flex="1">
              <Text fontSize="11px" fontWeight="600" color="#969696" textTransform="uppercase" mb="2px">
                Filter by Specific Asset
              </Text>
              <Select
                size="sm"
                h="32px"
                value={selectedAssetId}
                onChange={handleAssetSelect}
                isDisabled={loadingAssets}
                bg="#fafbfc"
                borderColor="#d0d5dd"
                borderRadius="6px"
                fontSize="12px"
                color="#161616"
                maxW={{ base: "100%", md: "460px" }}
              >
                <option value="all">All Assets (View Entire Hospital History)</option>
                {assetsList.map((a) => (
                  <option key={a.asset_id} value={a.asset_id}>
                    {a.asset_code} — {a.item_name} {a.serial_number ? `(SN: ${a.serial_number})` : ""}{" "}
                    {a.total_movements > 0 ? `[${a.total_movements} Moves]` : "[No moves]"}
                  </option>
                ))}
              </Select>
            </Box>
          </HStack>

          {selectedAssetId !== "all" && (
            <Button
              size="xs"
              h="26px"
              variant="outline"
              colorScheme="red"
              borderColor="#fca5a5"
              color="#dc2626"
              _hover={{ bg: "#fef2f2" }}
              onClick={handleClearAssetSelection}
            >
              Clear Selection
            </Button>
          )}
        </Flex>

        {/* Selected Asset Spotlight Banner */}
        {selectedAssetId !== "all" && selectedAssetSpotlight && (
          <Flex
            mt="12px"
            pt="12px"
            borderTop="1px solid #f0f2f5"
            justify="space-between"
            align={{ base: "flex-start", md: "center" }}
            direction={{ base: "column", md: "row" }}
            gap="10px"
          >
            <Box>
              <HStack spacing="8px">
                <Text fontSize="13px" fontWeight="600" color="#111111">
                  {selectedAssetSpotlight.asset_code}
                </Text>
                <Badge
                  colorScheme={selectedAssetSpotlight.status === "ASSIGNED" ? "green" : "gray"}
                  fontSize="10px"
                  borderRadius="4px"
                  px="6px"
                >
                  {selectedAssetSpotlight.status}
                </Badge>
                {selectedAssetSpotlight.current_is_bed && (
                  <Badge colorScheme="purple" fontSize="10px" borderRadius="4px" px="6px">
                    Bed
                  </Badge>
                )}
              </HStack>
              <Text fontSize="12px" color="#161616" mt="2px">
                {selectedAssetSpotlight.item_name}{" "}
                {selectedAssetSpotlight.item_code && (
                  <Text as="span" color="#969696">
                    ({selectedAssetSpotlight.item_code})
                  </Text>
                )}
              </Text>
            </Box>

            <Box
              bg="#F1F1F1"
              border="1px solid #EFEFEF"
              borderRadius="6px"
              px="12px"
              py="6px"
              minW="220px"
            >
              <Text fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase">
                Current Location
              </Text>
              <HStack spacing="5px" mt="2px">
                <Box w="3px" h="3px" borderRadius="50%" bg="#ef4444" />
                <Text fontSize="11.5px" fontWeight="500" color="#161616">
                  {selectedAssetSpotlight.current_building_name ? (
                    <>
                      {selectedAssetSpotlight.current_building_name}
                      {selectedAssetSpotlight.current_floor_name && ` • ${selectedAssetSpotlight.current_floor_name}`}
                      {selectedAssetSpotlight.current_ward_name && ` • ${selectedAssetSpotlight.current_ward_name}`}
                      {selectedAssetSpotlight.current_room_name && ` • Room ${selectedAssetSpotlight.current_room_name}`}
                    </>
                  ) : (
                    "In Store / Unassigned"
                  )}
                </Text>
              </HStack>
            </Box>
          </Flex>
        )}
      </Box>

      {/* ── Search + Filter Toolbar (Patients.jsx pattern) ── */}
      <Flex
        mb="16px"
        gap="10px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="8px"
        flexWrap="wrap"
      >
        {/* Search bar */}
        <Flex align="center" flex="1" minW="220px">
          <Text fontSize="12px" color="#b0b8c4" mr="8px">
            ⌕
          </Text>
          <Input
            placeholder="Search by code, item, reason, mover, room…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            variant="unstyled"
            fontSize="12.5px"
            color="#161616"
            _placeholder={{ color: "#b0b8c4" }}
          />
          {searchTerm && (
            <Box
              as="button"
              w="16px"
              h="16px"
              borderRadius="4px"
              bg="#EFEFEF"
              color="#969696"
              fontSize="10px"
              fontWeight="700"
              display="flex"
              alignItems="center"
              justifyContent="center"
              cursor="pointer"
              border="none"
              onClick={() => setSearchTerm("")}
              _hover={{ bg: "#d0d5dd" }}
              lineHeight="1"
              flexShrink={0}
              ml="6px"
            >
              ×
            </Box>
          )}
        </Flex>

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} display={{ base: "none", sm: "block" }} />

        {/* Movement Type Filter */}
        <Select
          size="sm"
          h="28px"
          w={{ base: "100%", sm: "160px" }}
          value={movementTypeFilter}
          onChange={(e) => {
            setMovementTypeFilter(e.target.value);
            setCurrentPage(1);
          }}
          fontSize="11.5px"
          color="#161616"
          border="1px solid #EFEFEF"
          borderRadius="6px"
          bg="#fafbfc"
        >
          <option value="all">All Movement Types</option>
          <option value="INITIAL_ASSIGNMENT">Initial Assignment</option>
          <option value="UPDATE_LOCATION">Relocation / Move</option>
          <option value="UNASSIGNMENT">Unassigned / Return</option>
        </Select>

        {/* Bed Filter */}
        <Select
          size="sm"
          h="28px"
          w={{ base: "100%", sm: "130px" }}
          value={isBedFilter}
          onChange={(e) => {
            setIsBedFilter(e.target.value);
            setCurrentPage(1);
          }}
          fontSize="11.5px"
          color="#161616"
          border="1px solid #EFEFEF"
          borderRadius="6px"
          bg="#fafbfc"
        >
          <option value="all">All Moves</option>
          <option value="true">Bed Only</option>
          <option value="false">Non-Bed</option>
        </Select>

        {/* From Date */}
        <Input
          type="date"
          size="sm"
          h="28px"
          w={{ base: "100%", sm: "135px" }}
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setCurrentPage(1);
          }}
          fontSize="11.5px"
          color="#161616"
          border="1px solid #EFEFEF"
          borderRadius="6px"
          bg="#fafbfc"
        />

        {/* To Date */}
        <Input
          type="date"
          size="sm"
          h="28px"
          w={{ base: "100%", sm: "135px" }}
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setCurrentPage(1);
          }}
          fontSize="11.5px"
          color="#161616"
          border="1px solid #EFEFEF"
          borderRadius="6px"
          bg="#fafbfc"
        />

        {/* Filter Reset Button if active */}
        {(searchTerm || movementTypeFilter !== "all" || isBedFilter !== "all" || dateFrom || dateTo) && (
          <Button
            size="xs"
            h="26px"
            variant="ghost"
            color="#dc2626"
            fontSize="11px"
            _hover={{ bg: "#fef2f2" }}
            onClick={handleResetFilters}
          >
            Clear
          </Button>
        )}

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />

        <Text fontSize="11px" color="#969696" flexShrink={0} whiteSpace="nowrap">
          {movements.length} of {totalRecords}
        </Text>
      </Flex>

      {/* ── Main Content: Table or Timeline ── */}
      {loading ? (
        /* Patients.jsx Spinner style */
        <Flex justify="center" align="center" h="350px">
          <VStack spacing={3}>
            <Box
              w="24px"
              h="24px"
              border="2.5px solid #EFEFEF"
              borderTopColor="#111111"
              borderRadius="50%"
              animation="spin 0.6s linear infinite"
              sx={{
                "@keyframes spin": { to: { transform: "rotate(360deg)" } },
              }}
            />
            <Text fontSize="12px" color="#969696">
              Loading movement audit records…
            </Text>
          </VStack>
        </Flex>
      ) : movements.length === 0 ? (
        /* Patients.jsx Empty State style */
        <Flex
          justify="center"
          align="center"
          py="80px"
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #EFEFEF"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaHistory} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm || movementTypeFilter !== "all"
                ? "No movements match your search filters"
                : "No asset movements recorded yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm || movementTypeFilter !== "all"
                ? "Try adjusting your search terms or date range"
                : "Location movements will appear here automatically upon assignment"}
            </Text>
            <Button
              bg="#111111"
              color="white"
              size="sm"
              h="30px"
              px="12px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#262629" }}
              mt="8px"
              onClick={handleResetFilters}
            >
              Reset Filters
            </Button>
          </VStack>
        </Flex>
      ) : viewMode === "table" ? (
        /* ── Patients.jsx Table Style ── */
        <Box
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
          overflow="hidden"
        >
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th
                  py="10px"
                  pl="16px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  cursor="pointer"
                  onClick={() => handleSortChange("movement_id")}
                >
                  <HStack spacing="4px">
                    <Text>ID</Text>
                    {sortBy === "movement_id" ? (
                      sortOrder === "ASC" ? <FaSortUp /> : <FaSortDown />
                    ) : (
                      <FaSort opacity={0.3} />
                    )}
                  </HStack>
                </Th>

                <Th
                  py="10px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  cursor="pointer"
                  onClick={() => handleSortChange("asset_code")}
                >
                  <HStack spacing="4px">
                    <Text>Asset</Text>
                    {sortBy === "asset_code" ? (
                      sortOrder === "ASC" ? <FaSortUp /> : <FaSortDown />
                    ) : (
                      <FaSort opacity={0.3} />
                    )}
                  </HStack>
                </Th>

                <Th
                  py="10px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  cursor="pointer"
                  onClick={() => handleSortChange("movement_type")}
                >
                  <HStack spacing="4px">
                    <Text>Type</Text>
                    {sortBy === "movement_type" ? (
                      sortOrder === "ASC" ? <FaSortUp /> : <FaSortDown />
                    ) : (
                      <FaSort opacity={0.3} />
                    )}
                  </HStack>
                </Th>

                <Th
                  py="10px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Origin (From)
                </Th>

                <Th
                  py="10px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Destination (To)
                </Th>

                <Th
                  py="10px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  cursor="pointer"
                  onClick={() => handleSortChange("created_at")}
                >
                  <HStack spacing="4px">
                    <Text>Timestamp / By</Text>
                    {sortBy === "created_at" ? (
                      sortOrder === "ASC" ? <FaSortUp /> : <FaSortDown />
                    ) : (
                      <FaSort opacity={0.3} />
                    )}
                  </HStack>
                </Th>

                <Th
                  py="10px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  w="80px"
                  textAlign="center"
                >
                  Action
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {movements.map((m) => (
                <Tr
                  key={m.movement_id}
                  _hover={{ bg: "#F1F1F1" }}
                  transition="background 0.1s"
                  borderBottom="1px solid #f0f2f5"
                  cursor="pointer"
                  onClick={() => handleOpenDetailModal(m)}
                >
                  {/* ID */}
                  <Td py="10px" pl="16px">
                    <Text fontSize="11.5px" fontWeight="600" color="#969696">
                      #{m.movement_id}
                    </Text>
                  </Td>

                  {/* Asset Details */}
                  <Td py="10px">
                    <HStack spacing="8px">
                      <Box
                        w="28px"
                        h="28px"
                        borderRadius="6px"
                        bg="#F0EEFE"
                        color="#111111"
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                        flexShrink={0}
                      >
                        <FaCube fontSize="12px" />
                      </Box>
                      <Box>
                        <HStack spacing="6px">
                          <Text fontSize="12.5px" fontWeight="600" color="#111111" lineHeight="1.3">
                            {m.asset_code}
                          </Text>
                          {m.is_bed && (
                            <Flex
                              bg="#f3e8ff"
                              borderRadius="4px"
                              px="5px"
                              py="1px"
                              align="center"
                              gap="3px"
                            >
                              <FaBed fontSize="9px" color="#4A3FD1" />
                              <Text fontSize="10px" fontWeight="600" color="#4A3FD1">
                                Bed
                              </Text>
                            </Flex>
                          )}
                        </HStack>
                        <Text fontSize="11px" color="#161616" lineHeight="1.3" noOfLines={1}>
                          {m.item_name}
                        </Text>
                        {m.serial_number && (
                          <Text fontSize="10px" color="#969696" lineHeight="1.2">
                            SN: {m.serial_number}
                          </Text>
                        )}
                      </Box>
                    </HStack>
                  </Td>

                  {/* Type */}
                  <Td py="10px">{renderMovementTypeBadge(m.movement_type)}</Td>

                  {/* Origin (From) */}
                  <Td py="10px" maxW="220px">
                    <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3" noOfLines={2}>
                      {formatLocationPath(
                        m.from_building_name,
                        m.from_floor_name,
                        m.from_ward_name,
                        m.from_room_name,
                        m.from_location_level
                      )}
                    </Text>
                    {m.from_location_level && (
                      <Text fontSize="10px" color="#b0b8c4">
                        Level: {m.from_location_level}
                      </Text>
                    )}
                  </Td>

                  {/* Destination (To) */}
                  <Td py="10px" maxW="240px">
                    <HStack spacing="4px">
                      <Box w="3px" h="3px" borderRadius="50%" bg="#111111" flexShrink={0} />
                      <Text fontSize="12px" fontWeight="500" color="#161616" lineHeight="1.3" noOfLines={2}>
                        {formatLocationPath(
                          m.to_building_name,
                          m.to_floor_name,
                          m.to_ward_name,
                          m.to_room_name,
                          m.to_location_level
                        )}
                      </Text>
                    </HStack>
                    {m.bed_number && (
                      <Text fontSize="10.5px" color="#4A3FD1" fontWeight="600" mt="2px">
                        Bed: {m.bed_number}
                      </Text>
                    )}
                  </Td>

                  {/* Timestamp & Moved By */}
                  <Td py="10px">
                    <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                      {formatDate(m.created_at)}
                    </Text>
                    <Text fontSize="10.5px" color="#969696" lineHeight="1.3">
                      {m.moved_by_name ? `By: ${m.moved_by_name}` : "System"}
                    </Text>
                  </Td>

                  {/* Action */}
                  <Td py="10px" onClick={(e) => e.stopPropagation()}>
                    <HStack spacing="2px" justify="center">
                      <Tooltip label="View Details" hasArrow placement="top">
                        <IconButton
                          icon={<FaEye fontSize="11px" />}
                          size="sm"
                          w="28px"
                          h="28px"
                          minW="28px"
                          variant="ghost"
                          color="#969696"
                          borderRadius="6px"
                          _hover={{ bg: "#F0EEFE", color: "#111111" }}
                          onClick={() => handleOpenDetailModal(m)}
                          aria-label="View Details"
                        />
                      </Tooltip>
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      ) : (
        /* ── Timeline View in Patients.jsx clean aesthetic ── */
        <VStack spacing="12px" align="stretch">
          {movements.map((m, idx) => {
            const isInitial = String(m.movement_type).toUpperCase() === "INITIAL_ASSIGNMENT";
            const isUnassign = String(m.movement_type).toUpperCase() === "UNASSIGNMENT";
            const nodeBg = isInitial ? "#16a34a" : isUnassign ? "#ea580c" : "#111111";

            return (
              <Box
                key={m.movement_id || idx}
                bg="white"
                border="1px solid #EFEFEF"
                borderRadius="8px"
                p="14px 16px"
                _hover={{ bg: "#fcfdfe" }}
                transition="all 0.1s"
              >
                {/* Header */}
                <Flex justify="space-between" align="center" pb="10px" mb="12px" borderBottom="1px solid #f0f2f5">
                  <HStack spacing="10px">
                    <Box
                      w="24px"
                      h="24px"
                      borderRadius="50%"
                      bg={nodeBg}
                      color="white"
                      display="flex"
                      alignItems="center"
                      justifyContent="center"
                      fontSize="10px"
                      fontWeight="700"
                    >
                      {isInitial ? "1" : isUnassign ? "✕" : "⇆"}
                    </Box>
                    <HStack spacing="6px">
                      {renderMovementTypeBadge(m.movement_type)}
                      {m.is_bed && (
                        <Flex
                          bg="#f3e8ff"
                          borderRadius="4px"
                          px="5px"
                          py="1px"
                          align="center"
                          gap="3px"
                        >
                          <FaBed fontSize="9px" color="#4A3FD1" />
                          <Text fontSize="10px" fontWeight="600" color="#4A3FD1">
                            Bed
                          </Text>
                        </Flex>
                      )}
                      <Text fontSize="11px" color="#969696">
                        Movement #{m.movement_id}
                      </Text>
                    </HStack>
                  </HStack>

                  <HStack spacing="12px" fontSize="11.5px" color="#969696">
                    <HStack spacing="4px">
                      <FaCalendarAlt fontSize="10px" />
                      <Text>{formatDateTime(m.created_at)}</Text>
                    </HStack>
                    {m.moved_by_name && (
                      <HStack spacing="4px">
                        <FaUser fontSize="10px" />
                        <Text>By: {m.moved_by_name}</Text>
                      </HStack>
                    )}
                  </HStack>
                </Flex>

                {/* Asset Reference Row (if all assets selected) */}
                {selectedAssetId === "all" && (
                  <Flex
                    align="center"
                    bg="#fafbfc"
                    border="1px solid #EFEFEF"
                    px="10px"
                    py="6px"
                    borderRadius="6px"
                    mb="12px"
                    justify="space-between"
                  >
                    <HStack spacing="6px">
                      <FaCube fontSize="11px" color="#111111" />
                      <Text fontSize="12px" fontWeight="600" color="#111111">
                        {m.asset_code}
                      </Text>
                      <Text fontSize="11.5px" color="#161616">
                        — {m.item_name}
                      </Text>
                      {m.serial_number && (
                        <Text fontSize="10.5px" color="#969696">
                          (SN: {m.serial_number})
                        </Text>
                      )}
                    </HStack>
                    <Button
                      size="xs"
                      h="20px"
                      variant="link"
                      color="#111111"
                      fontSize="11px"
                      onClick={() => {
                        setSelectedAssetId(String(m.asset_id));
                        updateUrlParams(String(m.asset_id));
                      }}
                    >
                      Filter this asset
                    </Button>
                  </Flex>
                )}

                {/* Origin -> Destination comparison */}
                <Flex direction={{ base: "column", md: "row" }} gap="10px" mb="10px">
                  <Box
                    flex="1"
                    bg="#fafbfc"
                    border="1px solid #EFEFEF"
                    borderRadius="6px"
                    p="10px 12px"
                  >
                    <Text fontSize="10px" fontWeight="600" color="#969696" textTransform="uppercase">
                      From Origin
                    </Text>
                    <Text fontSize="12px" color="#5f6b7a" mt="4px" fontWeight="500">
                      {formatLocationPath(
                        m.from_building_name,
                        m.from_floor_name,
                        m.from_ward_name,
                        m.from_room_name,
                        m.from_location_level
                      )}
                    </Text>
                  </Box>

                  <Box
                    flex="1"
                    bg="#F0EEFE"
                    border="1px solid #d2e3fc"
                    borderRadius="6px"
                    p="10px 12px"
                  >
                    <Text fontSize="10px" fontWeight="600" color="#111111" textTransform="uppercase">
                      To Destination
                    </Text>
                    <Text fontSize="12px" color="#161616" mt="4px" fontWeight="600">
                      {formatLocationPath(
                        m.to_building_name,
                        m.to_floor_name,
                        m.to_ward_name,
                        m.to_room_name,
                        m.to_location_level
                      )}
                    </Text>
                    {m.bed_number && (
                      <Text fontSize="10.5px" color="#4A3FD1" fontWeight="600" mt="2px">
                        Bed: {m.bed_number}
                      </Text>
                    )}
                  </Box>
                </Flex>

                {/* Reason Footer */}
                <Flex justify="space-between" align="center" pt="6px">
                  <Text fontSize="11px" color="#969696">
                    <Text as="span" fontWeight="600" color="#5f6b7a">
                      Reason:
                    </Text>{" "}
                    {m.reason || "Location updated"}
                  </Text>
                  <Button
                    size="xs"
                    h="22px"
                    variant="link"
                    color="#111111"
                    fontSize="11px"
                    onClick={() => handleOpenDetailModal(m)}
                  >
                    View Details
                  </Button>
                </Flex>
              </Box>
            );
          })}
        </VStack>
      )}

      {/* ── Compact Pagination Bar (Patients.jsx / AssetManagement.jsx style) ── */}
      {movements.length > 0 && (
        <Flex
          justify="space-between"
          align="center"
          mt="16px"
          pt="12px"
          borderTop="1px solid #EFEFEF"
          flexWrap="wrap"
          gap="10px"
        >
          <HStack spacing="12px">
            <Text fontSize="11.5px" color="#969696">
              Showing{" "}
              <Text as="span" fontWeight="600" color="#161616">
                {(currentPage - 1) * pageSize + 1}
              </Text>{" "}
              –{" "}
              <Text as="span" fontWeight="600" color="#161616">
                {Math.min(currentPage * pageSize, totalRecords)}
              </Text>{" "}
              of{" "}
              <Text as="span" fontWeight="600" color="#161616">
                {totalRecords}
              </Text>{" "}
              records
            </Text>

            <HStack spacing="4px">
              <Text fontSize="11px" color="#969696">
                Per page:
              </Text>
              <Select
                size="xs"
                h="26px"
                w="65px"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                bg="white"
                borderColor="#d0d5dd"
                borderRadius="6px"
                fontSize="11px"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </Select>
            </HStack>
          </HStack>

          <HStack spacing="6px">
            <Button
              size="xs"
              h="28px"
              variant="outline"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              leftIcon={<FaChevronLeft fontSize="8px" />}
              isDisabled={currentPage <= 1 || loading}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              fontSize="11.5px"
              fontWeight="500"
              _hover={{ bg: "#f5f7fa" }}
            >
              Previous
            </Button>
            <Text fontSize="11px" fontWeight="600" color="#161616" px="6px">
              Page {currentPage} of {totalPages}
            </Text>
            <Button
              size="xs"
              h="28px"
              variant="outline"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              rightIcon={<FaChevronRight fontSize="8px" />}
              isDisabled={currentPage >= totalPages || loading}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              fontSize="11.5px"
              fontWeight="500"
              _hover={{ bg: "#f5f7fa" }}
            >
              Next
            </Button>
          </HStack>
        </Flex>
      )}

      {/* ── Movement Details Dialog Modal (Patients.jsx DialogModal style) ── */}
      <Modal isOpen={detailModal.isOpen} onClose={detailModal.onClose} size="md" isCentered>
        <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(2px)" />
        <ModalContent borderRadius="8px" border="1px solid #EFEFEF">
          <ModalHeader
            borderBottom="1px solid #EFEFEF"
            py="12px"
            px="16px"
            fontSize="14px"
            fontWeight="600"
            color="#161616"
          >
            Movement Audit Record #{activeMovement?.movement_id}
          </ModalHeader>
          <ModalCloseButton top="10px" right="10px" />
          <ModalBody p="16px">
            {activeMovement && (
              <VStack spacing="14px" align="stretch">
                {/* Status Row */}
                <Flex justify="space-between" align="center" bg="#fafbfc" p="10px 12px" borderRadius="6px" border="1px solid #EFEFEF">
                  <Box>
                    <Text fontSize="10px" color="#969696" textTransform="uppercase" fontWeight="600">
                      Classification
                    </Text>
                    <Box mt="2px">{renderMovementTypeBadge(activeMovement.movement_type)}</Box>
                  </Box>
                  <Box textAlign="right">
                    <Text fontSize="10px" color="#969696" textTransform="uppercase" fontWeight="600">
                      Timestamp
                    </Text>
                    <Text fontSize="12px" fontWeight="500" color="#161616" mt="2px">
                      {formatDateTime(activeMovement.created_at)}
                    </Text>
                  </Box>
                </Flex>

                {/* Asset Details */}
                <Box>
                  <Text fontSize="11px" fontWeight="600" color="#969696" textTransform="uppercase" mb="4px">
                    Asset Information
                  </Text>
                  <Box border="1px solid #EFEFEF" borderRadius="6px" p="10px 12px" bg="white">
                    <ModalFieldRow label="Asset Code" value={activeMovement.asset_code} isHighlight />
                    <ModalFieldRow label="Item Name" value={activeMovement.item_name} />
                    <ModalFieldRow label="Item Code" value={activeMovement.item_code} />
                    <ModalFieldRow label="Serial Number" value={activeMovement.serial_number} />
                    <ModalFieldRow label="Store" value={activeMovement.store_name} />
                  </Box>
                </Box>

                {/* Origin Location */}
                <Box>
                  <Text fontSize="11px" fontWeight="600" color="#969696" textTransform="uppercase" mb="4px">
                    Source / Origin Location
                  </Text>
                  <Box border="1px solid #EFEFEF" borderRadius="6px" p="10px 12px" bg="#fafbfc">
                    <ModalFieldRow label="Level" value={activeMovement.from_location_level || "Initial"} />
                    <ModalFieldRow label="Building" value={activeMovement.from_building_name} />
                    <ModalFieldRow label="Floor" value={activeMovement.from_floor_name} />
                    <ModalFieldRow label="Ward" value={activeMovement.from_ward_name} />
                    <ModalFieldRow label="Room" value={activeMovement.from_room_name} />
                  </Box>
                </Box>

                {/* Destination Location */}
                <Box>
                  <Text fontSize="11px" fontWeight="600" color="#111111" textTransform="uppercase" mb="4px">
                    Destination Location
                  </Text>
                  <Box border="1px solid #d2e3fc" borderRadius="6px" p="10px 12px" bg="#F0EEFE">
                    <ModalFieldRow label="Level" value={activeMovement.to_location_level || "Room Level"} />
                    <ModalFieldRow label="Building" value={activeMovement.to_building_name} />
                    <ModalFieldRow label="Floor" value={activeMovement.to_floor_name} />
                    <ModalFieldRow label="Ward" value={activeMovement.to_ward_name} />
                    <ModalFieldRow label="Room" value={activeMovement.to_room_name} />
                    {activeMovement.is_bed && (
                      <ModalFieldRow label="Bed Number" value={activeMovement.bed_number} isHighlight />
                    )}
                  </Box>
                </Box>

                {/* Notes & Mover */}
                <Box border="1px solid #EFEFEF" borderRadius="6px" p="10px 12px" bg="white">
                  <ModalFieldRow label="Moved By Employee" value={activeMovement.moved_by_name || "System"} />
                  <ModalFieldRow label="Reason / Notes" value={activeMovement.reason} />
                </Box>
              </VStack>
            )}
          </ModalBody>
          <ModalFooter borderTop="1px solid #EFEFEF" py="10px" px="16px">
            <Button size="sm" h="30px" bg="#111111" color="white" _hover={{ bg: "#262629" }} fontSize="12px" onClick={detailModal.onClose}>
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default AssetMovement;
