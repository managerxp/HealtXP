import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  Button,
  Badge,
  HStack,
  VStack,
  Icon,
  Select,
  Input,
  InputGroup,
  InputLeftElement,
  Spinner,
  Center,
  useToast,
  IconButton,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  Divider,
  Tag,
  TagLabel,
  TagLeftIcon,
  useDisclosure,
  FormControl,
  FormLabel,
  FormHelperText,
  Progress,
} from "@chakra-ui/react";
import {
  FaBed,
  FaSearch,
  FaSyncAlt,
  FaPlus,
  FaCheck,
  FaBroom,
  FaUserInjured,
  FaBuilding,
  FaLayerGroup,
  FaChevronLeft,
  FaChevronRight,
  FaChevronDown,
  FaChevronUp,
  FaCalendarAlt,
  FaTools,
  FaClock,
  FaUserMd,
  FaTimes,
  FaHospitalAlt,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import IPDAdmittedPatientDetailModal from "./IPDAdmittedPatientDetailModal";

const BaseUrl = import.meta.env.VITE_API_URL;

// Helper: Format Date to YYYY-MM-DD
const formatDateKey = (d) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// Helper: Format friendly display (e.g., "18 Nov")
const formatDisplayDate = (d) => {
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short" });
};

// Helper: Get Day Name (e.g., "Wed")
const formatDayName = (d) => {
  return d.toLocaleDateString("en-US", { weekday: "short" });
};

// Bed Type Badge Color Mapper
const getBedTypeBadgeColor = (type) => {
  const t = (type || "").toLowerCase();
  if (t.includes("icu") || t.includes("ccu") || t.includes("nicu") || t.includes("picu")) return "purple";
  if (t.includes("deluxe") || t.includes("vip") || t.includes("suite") || t.includes("private")) return "teal";
  if (t.includes("semi")) return "blue";
  if (t.includes("emergency") || t.includes("trauma")) return "red";
  return "cyan";
};

const IPDBedChart = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const toast = useToast();

  // ── 1. Timeline & Date Range State ──
  // Range Modes: 7 (default), 14, or 30 days
  const [rangeDays, setRangeDays] = useState(7);
  // Start date for timeline (defaults to today)
  const [startDate, setStartDate] = useState(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  });

  // ── 2. Data State ──
  const [loading, setLoading] = useState(true);
  const [bedsData, setBedsData] = useState([]);
  const [allocationsData, setAllocationsData] = useState([]);
  const [bedTypesList, setBedTypesList] = useState([]);
  const [buildingsList, setBuildingsList] = useState([]);
  const [wardsList, setWardsList] = useState([]);
  const [summaryStats, setSummaryStats] = useState({
    total_beds: 0,
    available_beds: 0,
    occupied_beds: 0,
    cleaning_beds: 0,
    reserved_beds: 0,
    maintenance_beds: 0,
    occupancy_rate: 0,
  });

  // ── 3. Filters & View Mode ──
  // View Modes: "hierarchy" | "type" | "flat"
  const [viewMode, setViewMode] = useState("hierarchy");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBedType, setSelectedBedType] = useState("all");
  const [selectedBuilding, setSelectedBuilding] = useState("all");
  const [selectedWard, setSelectedWard] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [collapsedSections, setCollapsedSections] = useState({});

  // ── 4. Modals State ──
  // Modal for Occupied Bed details
  const [selectedPatientModal, setSelectedPatientModal] = useState(null);
  const {
    isOpen: isPatientOpen,
    onOpen: onPatientOpen,
    onClose: onPatientClose,
  } = useDisclosure();

  // Modal for Quick Bed Status Change
  const [statusBedModal, setStatusBedModal] = useState(null);
  const [newBedStatus, setNewBedStatus] = useState("Available");
  const [statusNote, setStatusNote] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);
  const {
    isOpen: isStatusOpen,
    onOpen: onStatusOpen,
    onClose: onStatusClose,
  } = useDisclosure();

  // ── 5. Generate Date Array for Timeline ──
  const timelineDates = useMemo(() => {
    const dates = [];
    for (let i = 0; i < rangeDays; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      dates.push(d);
    }
    return dates;
  }, [startDate, rangeDays]);

  const endDate = useMemo(() => {
    if (timelineDates.length === 0) return startDate;
    return timelineDates[timelineDates.length - 1];
  }, [timelineDates, startDate]);

  // Today key
  const todayKey = useMemo(() => formatDateKey(new Date()), []);

  // Formatted Month & Year Display (Teams / Zoho Calendar style)
  const formattedMonthYear = useMemo(() => {
    if (!startDate || !endDate) return "";
    const startMonth = startDate.toLocaleDateString("en-US", { month: "long" });
    const endMonth = endDate.toLocaleDateString("en-US", { month: "long" });
    const startYear = startDate.getFullYear();
    const endYear = endDate.getFullYear();

    if (startYear !== endYear) {
      return `${startMonth} ${startYear} – ${endMonth} ${endYear}`;
    }
    if (startMonth !== endMonth) {
      return `${startMonth} – ${endMonth} ${startYear}`;
    }
    return `${startMonth} ${startYear}`;
  }, [startDate, endDate]);

  // Formatted Range text
  const formattedRangeText = useMemo(() => {
    if (!startDate || !endDate) return "";
    return `${formatDisplayDate(startDate)} – ${formatDisplayDate(endDate)}, ${endDate.getFullYear()}`;
  }, [startDate, endDate]);

  // ── 6. Fetch Bed Chart Data from API ──
  const fetchBedChart = useCallback(async () => {
    try {
      setLoading(true);
      const startStr = formatDateKey(startDate);
      const endStr = formatDateKey(endDate);

      const params = new URLSearchParams({
        hospital_id: hospitalId,
        start_date: startStr,
        end_date: endStr,
      });

      if (selectedBedType !== "all") params.append("bed_type", selectedBedType);
      if (selectedBuilding !== "all") params.append("building_id", selectedBuilding);
      if (selectedWard !== "all") params.append("ward_code", selectedWard);
      if (selectedStatus !== "all") params.append("status", selectedStatus);
      if (searchQuery.trim()) params.append("search", searchQuery.trim());

      const res = await axios.get(`${BaseUrl}/ipd/bed-chart?${params.toString()}`);
      if (res.data?.success && res.data?.data) {
        setBedsData(res.data.data.beds || []);
        setAllocationsData(res.data.data.allocations || []);
        setBedTypesList(res.data.data.bed_types || []);
        setBuildingsList(res.data.data.buildings || []);
        setWardsList(res.data.data.wards || []);
        if (res.data.data.summary) {
          setSummaryStats(res.data.data.summary);
        }
      }
    } catch (error) {
      console.error("Error fetching bed chart:", error);
      toast({
        title: "Failed to load bed chart",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [
    hospitalId,
    startDate,
    endDate,
    selectedBedType,
    selectedBuilding,
    selectedWard,
    selectedStatus,
    searchQuery,
    toast,
  ]);

  useEffect(() => {
    fetchBedChart();
  }, [fetchBedChart]);

  // ── 7. Date Navigation Handlers ──
  const handlePrevRange = () => {
    setStartDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() - rangeDays);
      return d;
    });
  };

  const handleNextRange = () => {
    setStartDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + rangeDays);
      return d;
    });
  };

  const handleTodayRange = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    setStartDate(today);
  };

  const handleCustomStartDate = (e) => {
    const val = e.target.value;
    if (val) {
      const parts = val.split("-");
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        setStartDate(d);
      }
    }
  };

  // ── 8. Quick 1-Click Release Cleaned Bed ──
  const handleMarkCleaned = async (bed) => {
    try {
      const res = await axios.put(`${BaseUrl}/ipd/bed/${bed.bed_id}/mark-cleaned?hospital_id=${hospitalId}`);
      if (res.data?.success) {
        toast({
          title: "Bed Released & Available",
          description: `Bed ${bed.bed_number} has been marked Clean & Available for new admissions.`,
          status: "success",
        });
        fetchBedChart();
      }
    } catch (error) {
      toast({
        title: "Action Failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    }
  };

  // ── 9. Save Bed Status Quick Update ──
  const handleSaveBedStatus = async () => {
    if (!statusBedModal) return;
    try {
      setStatusSaving(true);
      const res = await axios.put(`${BaseUrl}/ipd/bed/${statusBedModal.bed_id}/status`, {
        status: newBedStatus,
        description: statusNote || undefined,
      });
      if (res.data?.success) {
        toast({
          title: "Bed Status Updated",
          description: `Bed ${statusBedModal.bed_number} status set to ${newBedStatus}.`,
          status: "success",
        });
        onStatusClose();
        fetchBedChart();
      }
    } catch (error) {
      toast({
        title: "Update Failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setStatusSaving(false);
    }
  };

  const openStatusChangeModal = (bed) => {
    setStatusBedModal(bed);
    setNewBedStatus(bed.status || "Available");
    setStatusNote(bed.description || "");
    onStatusOpen();
  };

  // ── 10. Map Allocations to [bed_id][dateKey] for O(1) Timeline Matrix Lookup ──
  const allocationMap = useMemo(() => {
    const map = {};
    for (const alloc of allocationsData) {
      const bId = alloc.bed_id;
      if (!map[bId]) map[bId] = [];
      map[bId].push(alloc);
    }
    return map;
  }, [allocationsData]);

  // Helper: Find allocation for a bed on a specific date
  const getAllocationForDate = useCallback(
    (bedId, dateStr, bed) => {
      const list = allocationMap[bedId];
      if (list && list.length > 0) {
        for (const a of list) {
          const aStart = a.allocation_start ? a.allocation_start.slice(0, 10) : null;
          const aEnd = a.allocation_end ? a.allocation_end.slice(0, 10) : null;
          if (aStart && dateStr >= aStart && (!aEnd || dateStr <= aEnd)) {
            return a;
          }
        }
      }
      // Fallback: If bed's current live state is Occupied and has an active admission, and date is today
      if (bed.status === "Occupied" && bed.admission_id && dateStr === todayKey) {
        return {
          allocation_id: 0,
          bed_id: bed.bed_id,
          patient_id: bed.patient_id,
          patient_name: bed.current_patient_name || "Admitted Patient",
          umr_no: bed.umr_no || "N/A",
          gender: bed.patient_gender,
          age: bed.patient_age,
          admission_id: bed.admission_id,
          admission_number: bed.admission_number || "ADM-CURRENT",
          admission_status: "Admitted",
          doctor_name: bed.doctor_name,
        };
      }
      return null;
    },
    [allocationMap, todayKey]
  );

  // ── 11. Grouping Logic (Hierarchy vs Bed Type vs Flat) with Counts ──
  const groupedBeds = useMemo(() => {
    if (viewMode === "flat") {
      const occupied = bedsData.filter((b) => b.status === "Occupied").length;
      const available = bedsData.filter((b) => b.status === "Available").length;
      return [
        {
          groupKey: "all",
          title: "All Hospital Beds",
          subtitle: `${bedsData.length} Beds Total`,
          occupiedCount: occupied,
          availableCount: available,
          beds: bedsData,
        },
      ];
    }

    if (viewMode === "type") {
      const groups = {};
      bedsData.forEach((b) => {
        const type = b.bed_type || "Uncategorized";
        if (!groups[type]) groups[type] = [];
        groups[type].push(b);
      });
      return Object.keys(groups)
        .sort()
        .map((type) => {
          const bList = groups[type];
          const occupied = bList.filter((b) => b.status === "Occupied").length;
          const available = bList.filter((b) => b.status === "Available").length;
          return {
            groupKey: `type_${type}`,
            title: `${type} Beds`,
            subtitle: `${bList.length} Beds`,
            occupiedCount: occupied,
            availableCount: available,
            beds: bList,
          };
        });
    }

    // Default: Group by Building Hierarchy (Building -> Ward)
    const groups = {};
    bedsData.forEach((b) => {
      const bldName = b.building_name || "Main Building";
      const flrName = b.floor_name || "Floor 1";
      const wrdName = b.ward_name || "General Ward";
      const key = `${bldName} > ${flrName} > ${wrdName}`;
      if (!groups[key]) {
        groups[key] = {
          groupKey: key,
          building: bldName,
          floor: flrName,
          ward: wrdName,
          beds: [],
        };
      }
      groups[key].beds.push(b);
    });

    return Object.values(groups).map((g) => {
      const occupied = g.beds.filter((b) => b.status === "Occupied").length;
      const available = g.beds.filter((b) => b.status === "Available").length;
      return {
        groupKey: g.groupKey,
        title: `${g.building}, ${g.floor}, ${g.ward}`,
        subtitle: `${g.beds.length} Beds`,
        occupiedCount: occupied,
        availableCount: available,
        beds: g.beds,
      };
    });
  }, [viewMode, bedsData]);

  const toggleSection = (key) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Status Badge Helper
  const renderStatusBadge = (status) => {
    switch (status) {
      case "Available":
        return <Badge colorScheme="green" variant="subtle" fontSize="13px" px="6px">Available</Badge>;
      case "Occupied":
        return <Badge colorScheme="blue" variant="subtle" fontSize="13px" px="6px">Occupied</Badge>;
      case "Cleaning":
        return <Badge colorScheme="orange" variant="subtle" fontSize="13px" px="6px">Cleaning</Badge>;
      case "Reserved":
        return <Badge colorScheme="purple" variant="subtle" fontSize="13px" px="6px">Reserved</Badge>;
      case "Maintenance":
        return <Badge colorScheme="red" variant="subtle" fontSize="13px" px="6px">Maintenance</Badge>;
      default:
        return <Badge colorScheme="gray" variant="subtle" fontSize="13px" px="6px">{status}</Badge>;
    }
  };

  return (
    <Box p={{ base: "14px", md: "20px" }} bg="#F1F1F1" minH="calc(100vh - 70px)">
      {/* ── 1. HEADER SECTION ── */}
      <Flex
        direction={{ base: "column", lg: "row" }}
        justify="space-between"
        align={{ base: "flex-start", lg: "center" }}
        mb="16px"
        pb="14px"
        borderBottom="1px solid #EFEFEF"
        gap="14px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
              Bed Chart & Timeline Matrix
            </Heading>
            <Flex
              bg="#F0EEFE"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                {summaryStats.total_beds} Beds
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="13px" color="var(--hx-muted)">
            Visual calendar matrix of bed availability, inpatient admissions, and real-time occupancy across hospital hierarchy
          </Text>
        </Box>

        {/* Action Buttons */}
        <HStack spacing="10px" flexWrap="wrap">
          <Button
            leftIcon={<FaPlus fontSize="13px" />}
            bg="#111111"
            color="white"
            _hover={{ bg: "#262629" }}
            size="sm"
            h="32px"
            px="14px"
            fontSize="13px"
            fontWeight="500"
            borderRadius="6px"
            onClick={() => navigate("/ipd/admission")}
          >
            Admit Patient
          </Button>

          <Button
            leftIcon={<FaLayerGroup fontSize="13px" />}
            variant="outline"
            borderColor="#EFEFEF"
            bg="white"
            color="#161616"
            _hover={{ bg: "#F1F1F1" }}
            size="sm"
            h="32px"
            px="12px"
            fontSize="13px"
            fontWeight="500"
            borderRadius="6px"
            onClick={() => navigate("/ipd/patients")}
          >
            Admitted Patients
          </Button>

          <IconButton
            icon={<FaSyncAlt fontSize="13px" />}
            size="sm"
            h="32px"
            w="32px"
            variant="outline"
            borderColor="#EFEFEF"
            bg="white"
            color="#5f6b7a"
            _hover={{ bg: "#F1F1F1" }}
            isLoading={loading}
            onClick={fetchBedChart}
            title="Refresh Bed Chart"
            borderRadius="6px"
            aria-label="Refresh"
          />
        </HStack>
      </Flex>

      {/* ── 2. COMPACT RESOURCE METRICS STRIP (Zoho / Teams Calendar Style) ── */}
      <Flex
        bg="white"
        p="10px 16px"
        borderRadius="8px"
        border="1px solid #EFEFEF"
        shadow="xs"
        mb="14px"
        align="center"
        justify="space-between"
        flexWrap="wrap"
        gap="10px"
      >
        <HStack spacing="10px" flexWrap="wrap">
          {/* Total Beds */}
          <HStack spacing="8px" pr="12px" borderRight="1px solid #EFEFEF">
            <Box p="6px" borderRadius="6px" bg="#f1f5f9" color="#475569">
              <Icon as={FaBed} fontSize="13px" />
            </Box>
            <Box>
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">
                Total Beds
              </Text>
              <Text fontSize="15px" fontWeight="700" color="#161616" lineHeight="1.1">
                {summaryStats.total_beds}
              </Text>
            </Box>
          </HStack>

          {/* Available Pill */}
          <HStack
            spacing="8px"
            px="10px"
            py="4px"
            borderRadius="7px"
            bg="#f0fdf4"
            border="1px solid #bbf7d0"
            cursor="pointer"
            onClick={() => setSelectedStatus(selectedStatus === "Available" ? "all" : "Available")}
            title="Filter by Available Beds"
            _hover={{ bg: "#dcfce7" }}
            transition="all 0.15s ease"
          >
            <Box w="8px" h="8px" borderRadius="full" bg="#16a34a" />
            <Box>
              <Text fontSize="13px" color="var(--hxp-green-ink)" fontWeight="700">
                Available
              </Text>
              <Text fontSize="14px" fontWeight="700" color="#166534" lineHeight="1.1">
                {summaryStats.available_beds}
              </Text>
            </Box>
            {selectedStatus === "Available" && (
              <Badge colorScheme="green" variant="solid" fontSize="13px" borderRadius="full">Active</Badge>
            )}
          </HStack>

          {/* Occupied Pill */}
          <HStack
            spacing="8px"
            px="10px"
            py="4px"
            borderRadius="7px"
            bg="#F0EEFE"
            border="1px solid #bfdbfe"
            cursor="pointer"
            onClick={() => setSelectedStatus(selectedStatus === "Occupied" ? "all" : "Occupied")}
            title="Filter by Occupied Beds"
            _hover={{ bg: "#dbeafe" }}
            transition="all 0.15s ease"
          >
            <Box w="8px" h="8px" borderRadius="full" bg="#111111" />
            <Box>
              <Text fontSize="13px" color="var(--hx-accent-ink)" fontWeight="700">
                Occupied
              </Text>
              <Text fontSize="14px" fontWeight="700" color="#1e40af" lineHeight="1.1">
                {summaryStats.occupied_beds}
              </Text>
            </Box>
            {selectedStatus === "Occupied" && (
              <Badge colorScheme="blue" variant="solid" fontSize="13px" borderRadius="full">Active</Badge>
            )}
          </HStack>

          {/* Cleaning Pill */}
          <HStack
            spacing="8px"
            px="10px"
            py="4px"
            borderRadius="7px"
            bg="#fffbeb"
            border="1px solid #fde68a"
            cursor="pointer"
            onClick={() => setSelectedStatus(selectedStatus === "Cleaning" ? "all" : "Cleaning")}
            title="Filter by Cleaning Beds"
            _hover={{ bg: "#fef3c7" }}
            transition="all 0.15s ease"
          >
            <Box w="8px" h="8px" borderRadius="full" bg="#92400E" />
            <Box>
              <Text fontSize="13px" color="var(--hx-warning-ink)" fontWeight="700">
                Cleaning
              </Text>
              <Text fontSize="14px" fontWeight="700" color="#92400e" lineHeight="1.1">
                {summaryStats.cleaning_beds}
              </Text>
            </Box>
            {selectedStatus === "Cleaning" && (
              <Badge colorScheme="orange" variant="solid" fontSize="13px" borderRadius="full">Active</Badge>
            )}
          </HStack>

          {/* Reserved Pill */}
          <HStack
            spacing="8px"
            px="10px"
            py="4px"
            borderRadius="7px"
            bg="#faf5ff"
            border="1px solid #e9d8fd"
            cursor="pointer"
            onClick={() => setSelectedStatus(selectedStatus === "Reserved" ? "all" : "Reserved")}
            title="Filter by Reserved Beds"
            _hover={{ bg: "#f3e8ff" }}
            transition="all 0.15s ease"
          >
            <Box w="8px" h="8px" borderRadius="full" bg="#4A3FD1" />
            <Box>
              <Text fontSize="13px" color="var(--hx-accent-ink)" fontWeight="700">
                Reserved
              </Text>
              <Text fontSize="14px" fontWeight="700" color="#372EB0" lineHeight="1.1">
                {summaryStats.reserved_beds}
              </Text>
            </Box>
            {selectedStatus === "Reserved" && (
              <Badge colorScheme="purple" variant="solid" fontSize="13px" borderRadius="full">Active</Badge>
            )}
          </HStack>

          {/* Maintenance Pill */}
          <HStack
            spacing="8px"
            px="10px"
            py="4px"
            borderRadius="7px"
            bg="#fef2f2"
            border="1px solid #fecaca"
            cursor="pointer"
            onClick={() => setSelectedStatus(selectedStatus === "Maintenance" ? "all" : "Maintenance")}
            title="Filter by Maintenance Beds"
            _hover={{ bg: "#fee2e2" }}
            transition="all 0.15s ease"
          >
            <Box w="8px" h="8px" borderRadius="full" bg="#B91C1C" />
            <Box>
              <Text fontSize="13px" color="var(--hx-danger)" fontWeight="700">
                Maintenance
              </Text>
              <Text fontSize="14px" fontWeight="700" color="#991b1b" lineHeight="1.1">
                {summaryStats.maintenance_beds}
              </Text>
            </Box>
            {selectedStatus === "Maintenance" && (
              <Badge colorScheme="red" variant="solid" fontSize="13px" borderRadius="full">Active</Badge>
            )}
          </HStack>
        </HStack>

        {/* Occupancy Progress Bar */}
        <HStack spacing="12px" pl={{ base: 0, md: "12px" }} borderLeft={{ base: "none", md: "1px solid #EFEFEF" }}>
          <Box minW="130px">
            <Flex justify="space-between" align="center" mb="3px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">
                Occupancy
              </Text>
              <Text fontSize="13px" fontWeight="700" color={summaryStats.occupancy_rate > 80 ? "var(--hx-danger)" : "var(--hx-ink)"}>
                {summaryStats.occupancy_rate}%
              </Text>
            </Flex>
            <Progress
              value={summaryStats.occupancy_rate}
              size="xs"
              borderRadius="full"
              colorScheme={summaryStats.occupancy_rate > 80 ? "red" : summaryStats.occupancy_rate > 60 ? "blue" : "green"}
            />
          </Box>
        </HStack>
      </Flex>

      {/* ── 3. TIMELINE & DATE NAVIGATOR CONTROL BAR (Zoho / Teams Calendar Style) ── */}
      <Box bg="white" p="14px 18px" borderRadius="8px" border="1px solid var(--hx-line-soft)" shadow="xs" mb="14px">
        {/* Top Row: Month & Year Navigator, View Mode, Range Toggles */}
        <Flex
          direction={{ base: "column", xl: "row" }}
          justify="space-between"
          align={{ base: "flex-start", xl: "center" }}
          gap="12px"
        >
          {/* Left: Month Year + Date Nav Buttons */}
          <HStack spacing="12px" flexWrap="wrap">
            {/* Month Year Heading */}
            <Heading fontSize="17px" fontWeight="700" color="#161616" letterSpacing="-0.3px">
              {formattedMonthYear}
            </Heading>

            {/* Nav Group [ < | Today | > ] */}
            <HStack spacing="0" border="1px solid #EFEFEF" borderRadius="6px" overflow="hidden" bg="white">
              <IconButton
                icon={<FaChevronLeft fontSize="13px" />}
                size="sm"
                h="30px"
                w="30px"
                variant="ghost"
                borderRadius="0"
                color="#5f6b7a"
                _hover={{ bg: "#F1F1F1" }}
                onClick={handlePrevRange}
                title="Previous Period"
                aria-label="Previous Period"
              />
              <Button
                size="sm"
                h="30px"
                px="12px"
                variant="ghost"
                borderRadius="0"
                borderLeft="1px solid #EFEFEF"
                borderRight="1px solid #EFEFEF"
                fontSize="13px"
                fontWeight="600"
                color="#161616"
                _hover={{ bg: "#F1F1F1" }}
                onClick={handleTodayRange}
              >
                Today
              </Button>
              <IconButton
                icon={<FaChevronRight fontSize="13px" />}
                size="sm"
                h="30px"
                w="30px"
                variant="ghost"
                borderRadius="0"
                color="#5f6b7a"
                _hover={{ bg: "#F1F1F1" }}
                onClick={handleNextRange}
                title="Next Period"
                aria-label="Next Period"
              />
            </HStack>

            {/* Date Range Badge */}
            <Tag size="sm" bg="#f1f5f9" color="#475569" borderRadius="6px" px="8px" py="4px">
              <TagLeftIcon as={FaCalendarAlt} fontSize="13px" color="var(--hx-ink)" />
              <TagLabel fontSize="13px" fontWeight="600">
                {formattedRangeText}
              </TagLabel>
            </Tag>

            {/* Quick Jump to Date */}
            <Input
              type="date"
              size="sm"
              h="30px"
              w="130px"
              borderRadius="6px"
              borderColor="#EFEFEF"
              value={formatDateKey(startDate)}
              onChange={handleCustomStartDate}
              bg="#F1F1F1"
              fontSize="13px"
              color="#161616"
            />
          </HStack>

          {/* Right: Segmented Range (7d, 14d, 30d) & View Mode */}
          <HStack spacing="12px" flexWrap="wrap">
            {/* 7 Days | 14 Days | 30 Days */}
            <HStack spacing="2px" bg="#f1f5f9" p="2px" borderRadius="7px" border="1px solid #EFEFEF">
              {[
                { days: 7, label: "7 Days" },
                { days: 14, label: "14 Days" },
                { days: 30, label: "30 Days" },
              ].map((item) => (
                <Button
                  key={item.days}
                  size="xs"
                  h="26px"
                  px="10px"
                  variant="ghost"
                  bg={rangeDays === item.days ? "white" : "transparent"}
                  color={rangeDays === item.days ? "#111111" : "#5f6b7a"}
                  shadow={rangeDays === item.days ? "xs" : "none"}
                  borderRadius="5px"
                  fontWeight={rangeDays === item.days ? "700" : "500"}
                  fontSize="13px"
                  _hover={{ bg: rangeDays === item.days ? "white" : "#EFEFEF" }}
                  onClick={() => setRangeDays(item.days)}
                >
                  {item.label}
                </Button>
              ))}
            </HStack>

            <Divider orientation="vertical" h="22px" borderColor="#EFEFEF" />

            {/* View Mode Toggle: Hierarchy | Bed Type | All Beds */}
            <HStack spacing="2px" bg="#f1f5f9" p="2px" borderRadius="7px" border="1px solid #EFEFEF">
              <Button
                size="xs"
                h="26px"
                px="9px"
                leftIcon={<FaBuilding fontSize="13px" />}
                variant="ghost"
                bg={viewMode === "hierarchy" ? "white" : "transparent"}
                color={viewMode === "hierarchy" ? "#111111" : "#5f6b7a"}
                shadow={viewMode === "hierarchy" ? "xs" : "none"}
                borderRadius="5px"
                fontWeight={viewMode === "hierarchy" ? "700" : "500"}
                fontSize="13px"
                _hover={{ bg: viewMode === "hierarchy" ? "white" : "#EFEFEF" }}
                onClick={() => setViewMode("hierarchy")}
              >
                Hierarchy
              </Button>
              <Button
                size="xs"
                h="26px"
                px="9px"
                leftIcon={<FaBed fontSize="13px" />}
                variant="ghost"
                bg={viewMode === "type" ? "white" : "transparent"}
                color={viewMode === "type" ? "#111111" : "#5f6b7a"}
                shadow={viewMode === "type" ? "xs" : "none"}
                borderRadius="5px"
                fontWeight={viewMode === "type" ? "700" : "500"}
                fontSize="13px"
                _hover={{ bg: viewMode === "type" ? "white" : "#EFEFEF" }}
                onClick={() => setViewMode("type")}
              >
                Bed Type
              </Button>
              <Button
                size="xs"
                h="26px"
                px="9px"
                leftIcon={<FaLayerGroup fontSize="13px" />}
                variant="ghost"
                bg={viewMode === "flat" ? "white" : "transparent"}
                color={viewMode === "flat" ? "#111111" : "#5f6b7a"}
                shadow={viewMode === "flat" ? "xs" : "none"}
                borderRadius="5px"
                fontWeight={viewMode === "flat" ? "700" : "500"}
                fontSize="13px"
                _hover={{ bg: viewMode === "flat" ? "white" : "#EFEFEF" }}
                onClick={() => setViewMode("flat")}
              >
                All Beds
              </Button>
            </HStack>
          </HStack>
        </Flex>

        {/* Filter Controls Row */}
        <Flex
          direction={{ base: "column", md: "row" }}
          gap="10px"
          mt="12px"
          pt="12px"
          borderTop="1px solid #f1f5f9"
          align={{ base: "stretch", md: "center" }}
          flexWrap="wrap"
        >
          {/* Search */}
          <InputGroup size="sm" maxW={{ base: "100%", md: "240px" }}>
            <InputLeftElement pointerEvents="none" h="32px">
              <FaSearch color="var(--hx-muted)" fontSize="13px" />
            </InputLeftElement>
            <Input
              h="32px"
              placeholder="Search Bed #, ID, Patient..."
              borderRadius="6px"
              borderColor="#EFEFEF"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              bg="#F1F1F1"
              fontSize="13px"
              _focus={{ borderColor: "#111111", bg: "white" }}
            />
          </InputGroup>

          {/* Bed Type */}
          <Select
            size="sm"
            h="32px"
            maxW={{ base: "100%", md: "160px" }}
            borderRadius="6px"
            borderColor="#EFEFEF"
            value={selectedBedType}
            onChange={(e) => setSelectedBedType(e.target.value)}
            bg="#F1F1F1"
            fontSize="13px"
            _focus={{ borderColor: "#111111", bg: "white" }}
          >
            <option value="all">All Bed Types</option>
            {bedTypesList.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </Select>

          {/* Building */}
          <Select
            size="sm"
            h="32px"
            maxW={{ base: "100%", md: "160px" }}
            borderRadius="6px"
            borderColor="#EFEFEF"
            value={selectedBuilding}
            onChange={(e) => setSelectedBuilding(e.target.value)}
            bg="#F1F1F1"
            fontSize="13px"
            _focus={{ borderColor: "#111111", bg: "white" }}
          >
            <option value="all">All Buildings</option>
            {buildingsList.map((b) => (
              <option key={b.building_id} value={b.building_id}>{b.building_name}</option>
            ))}
          </Select>

          {/* Ward */}
          <Select
            size="sm"
            h="32px"
            maxW={{ base: "100%", md: "160px" }}
            borderRadius="6px"
            borderColor="#EFEFEF"
            value={selectedWard}
            onChange={(e) => setSelectedWard(e.target.value)}
            bg="#F1F1F1"
            fontSize="13px"
            _focus={{ borderColor: "#111111", bg: "white" }}
          >
            <option value="all">All Wards</option>
            {wardsList.map((w) => (
              <option key={w.ward_code} value={w.ward_code}>{w.ward_name}</option>
            ))}
          </Select>

          {/* Status */}
          <Select
            size="sm"
            h="32px"
            maxW={{ base: "100%", md: "140px" }}
            borderRadius="6px"
            borderColor="#EFEFEF"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            bg="#F1F1F1"
            fontSize="13px"
            _focus={{ borderColor: "#111111", bg: "white" }}
          >
            <option value="all">All Statuses</option>
            <option value="Available">Available</option>
            <option value="Occupied">Occupied</option>
            <option value="Cleaning">Cleaning</option>
            <option value="Reserved">Reserved</option>
            <option value="Maintenance">Maintenance</option>
          </Select>

          {/* Reset */}
          {(searchQuery ||
            selectedBedType !== "all" ||
            selectedBuilding !== "all" ||
            selectedWard !== "all" ||
            selectedStatus !== "all") && (
            <Button
              size="sm"
              h="32px"
              variant="ghost"
              color="#B91C1C"
              fontSize="13px"
              leftIcon={<FaTimes fontSize="13px" />}
              onClick={() => {
                setSearchQuery("");
                setSelectedBedType("all");
                setSelectedBuilding("all");
                setSelectedWard("all");
                setSelectedStatus("all");
              }}
            >
              Reset Filters
            </Button>
          )}

          {/* Legend Dots */}
          <HStack spacing="12px" ml="auto" display={{ base: "none", "2xl": "flex" }}>
            <HStack spacing="5px">
              <Box w="8px" h="8px" borderRadius="full" bg="#16a34a" />
              <Text fontSize="13px" color="var(--hx-ink-2)" fontWeight="500">Available</Text>
            </HStack>
            <HStack spacing="5px">
              <Box w="8px" h="8px" borderRadius="full" bg="#111111" />
              <Text fontSize="13px" color="var(--hx-ink-2)" fontWeight="500">Occupied</Text>
            </HStack>
            <HStack spacing="5px">
              <Box w="8px" h="8px" borderRadius="full" bg="#92400E" />
              <Text fontSize="13px" color="var(--hx-ink-2)" fontWeight="500">Cleaning</Text>
            </HStack>
            <HStack spacing="5px">
              <Box w="8px" h="8px" borderRadius="full" bg="#4A3FD1" />
              <Text fontSize="13px" color="var(--hx-ink-2)" fontWeight="500">Reserved</Text>
            </HStack>
            <HStack spacing="5px">
              <Box w="8px" h="8px" borderRadius="full" bg="#B91C1C" />
              <Text fontSize="13px" color="var(--hx-ink-2)" fontWeight="500">Maintenance</Text>
            </HStack>
          </HStack>
        </Flex>
      </Box>

      {/* ── 4. TIMELINE MATRIX CALENDAR GRID ── */}
      {loading ? (
        <Center py="80px">
          <VStack spacing="12px">
            <Spinner size="xl" color="#111111" thickness="4px" />
            <Text fontSize="14px" color="#5f6b7a" fontWeight="500">
              Loading Live Bed Occupancy Timeline...
            </Text>
          </VStack>
        </Center>
      ) : bedsData.length === 0 ? (
        <Box bg="white" p="50px" borderRadius="8px" border="1px solid var(--hx-line-soft)" textAlign="center">
          <Icon as={FaBed} color="#94a3b8" fontSize="40px" mb="12px" />
          <Heading size="md" color="#161616" mb="6px">
            No Beds Match Filters
          </Heading>
          <Text fontSize="13px" color="#6B6B75" mb="16px">
            Try adjusting your search criteria, bed type, or date range to see hospital beds.
          </Text>
          <Button
            size="sm"
            bg="#111111"
            color="white"
            _hover={{ bg: "#262629" }}
            onClick={() => {
              setSearchQuery("");
              setSelectedBedType("all");
              setSelectedBuilding("all");
              setSelectedWard("all");
              setSelectedStatus("all");
            }}
          >
            Clear All Filters
          </Button>
        </Box>
      ) : (
        <Box
          bg="white"
          borderRadius="8px"
          border="1px solid #EFEFEF"
          shadow="sm"
          overflow="hidden"
          position="relative"
        >
          {/* Scrollable Matrix Table */}
          <Box overflowX="auto" maxW="100%">
            <Box minW={`${270 + timelineDates.length * 145}px`}>
              {/* ── TABLE HEADER ROW (STICKY TOP) ── */}
              <Flex
                position="sticky"
                top="0"
                zIndex="25"
                bg="#fafbfc"
                borderBottom="2px solid #EFEFEF"
              >
                {/* Fixed Bed Column Header */}
                <Box
                  w="270px"
                  minW="270px"
                  maxW="270px"
                  p="12px 16px"
                  position="sticky"
                  left="0"
                  zIndex="30"
                  bg="#fafbfc"
                  borderRight="1px solid #EFEFEF"
                  boxShadow="4px 0 10px -2px rgba(0,0,0,0.05)"
                >
                  <Text fontSize="13px" color="var(--hx-muted)" fontWeight="700">
                    Bed Resource ({bedsData.length})
                  </Text>
                  <Text fontSize="13px" color="var(--hx-ink)" fontWeight="600" mt="2px">
                    Bed #, ID, Type, Ward
                  </Text>
                </Box>

                {/* Date Columns (Zoho / Teams Calendar Style) */}
                {timelineDates.map((dateObj) => {
                  const dateKey = formatDateKey(dateObj);
                  const isToday = dateKey === todayKey;
                  const dayName = formatDayName(dateObj);
                  const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;

                  return (
                    <Box
                      key={dateKey}
                      flex="1"
                      minW="145px"
                      p="10px 8px"
                      textAlign="center"
                      bg={isToday ? "#F0EEFE" : isWeekend ? "#fafbfc" : "#ffffff"}
                      borderRight="1px solid #EFEFEF"
                      borderTop={isToday ? "3px solid #111111" : "3px solid transparent"}
                    >
                      <Text
                        fontSize="13px"
                        fontWeight={isToday ? "700" : "600"}
                        color={isToday ? "#111111" : isWeekend ? "#94a3b8" : "#6B6B75"}


                      >
                        {dayName}
                      </Text>

                      {isToday ? (
                        <Box
                          w="28px"
                          h="28px"
                          borderRadius="full"
                          bg="#111111"
                          color="white"
                          mx="auto"
                          my="2px"
                          display="flex"
                          alignItems="center"
                          justifyContent="center"
                          fontSize="13px"
                          fontWeight="700"
                          shadow="xs"
                        >
                          {dateObj.getDate()}
                        </Box>
                      ) : (
                        <Text
                          fontSize="15px"
                          fontWeight="700"
                          color="#161616"
                          my="4px"
                        >
                          {dateObj.getDate()}
                        </Text>
                      )}

                      {isToday && (
                        <Badge colorScheme="blue" variant="solid" fontSize="13px" px="5px" py="1px" borderRadius="full">
                          TODAY
                        </Badge>
                      )}
                    </Box>
                  );
                })}
              </Flex>

              {/* ── TABLE BODY ROWS (GROUPED) ── */}
              {groupedBeds.map((group) => {
                const isCollapsed = !!collapsedSections[group.groupKey];

                return (
                  <Box key={group.groupKey}>
                    {/* Group Header Banner (for Hierarchy or Type) */}
                    {viewMode !== "flat" && (
                      <Flex
                        align="center"
                        justify="space-between"
                        p="10px 16px"
                        bg="#F1F1F1"
                        borderBottom="1px solid #EFEFEF"
                        borderTop="1px solid #EFEFEF"
                        cursor="pointer"
                        onClick={() => toggleSection(group.groupKey)}
                        _hover={{ bg: "#f1f5f9" }}
                        transition="background 0.15s ease"
                        position="sticky"
                        left="0"
                        zIndex="15"
                      >
                        <HStack spacing="10px">
                          <Icon
                            as={isCollapsed ? FaChevronRight : FaChevronDown}
                            fontSize="13px"
                            color="#6B6B75"
                          />
                          <Icon
                            as={viewMode === "type" ? FaBed : FaBuilding}
                            color="#111111"
                            fontSize="13px"
                          />
                          <Text fontSize="13px" fontWeight="700" color="#161616">
                            {group.title}
                          </Text>

                          <HStack spacing="6px" ml="8px">
                            <Badge colorScheme="gray" variant="subtle" fontSize="13px" px="6px" py="2px" borderRadius="4px">
                              {group.beds.length} Beds
                            </Badge>
                            {group.occupiedCount > 0 && (
                              <Badge colorScheme="blue" variant="subtle" fontSize="13px" px="6px" py="2px" borderRadius="4px">
                                {group.occupiedCount} Occupied
                              </Badge>
                            )}
                            {group.availableCount > 0 && (
                              <Badge colorScheme="green" variant="subtle" fontSize="13px" px="6px" py="2px" borderRadius="4px">
                                {group.availableCount} Available
                              </Badge>
                            )}
                          </HStack>
                        </HStack>

                        <Text fontSize="13px" color="var(--hx-muted)" fontWeight="500">
                          {isCollapsed ? "Click to Expand" : "Click to Collapse"}
                        </Text>
                      </Flex>
                    )}

                    {/* Beds in this Group */}
                    {!isCollapsed &&
                      group.beds.map((bed) => {
                        return (
                          <Flex
                            key={bed.bed_id}
                            borderBottom="1px solid #f1f5f9"
                            _hover={{ bg: "#fcfdfe" }}
                            transition="background 0.15s ease"
                          >
                            {/* ── STICKY LEFT COLUMN: BED RESOURCE INFO ── */}
                            <Box
                              w="270px"
                              minW="270px"
                              maxW="270px"
                              p="10px 16px"
                              position="sticky"
                              left="0"
                              zIndex="10"
                              bg="white"
                              borderRight="1px solid #EFEFEF"
                              boxShadow="4px 0 10px -2px rgba(0,0,0,0.05)"
                            >
                              <Flex justify="space-between" align="flex-start">
                                <Box>
                                  <HStack spacing="6px">
                                    <Text fontSize="14px" fontWeight="700" color="var(--hx-ink)">
                                      {bed.bed_number}
                                    </Text>
                                    <Badge colorScheme="gray" variant="outline" fontSize="13px" px="4px" py="0">
                                      #{bed.bed_id}
                                    </Badge>
                                    <Badge
                                      colorScheme={getBedTypeBadgeColor(bed.bed_type)}
                                      variant="subtle"
                                      fontSize="13px"
                                      px="5px"
                                      py="0"
                                      borderRadius="4px"
                                    >
                                      {bed.bed_type || "General"}
                                    </Badge>
                                  </HStack>

                                  <Text fontSize="13px" color="var(--hx-muted)" mt="2px" noOfLines={1}>
                                    {bed.ward_name || "General Ward"}
                                    {bed.room_name && ` • Rm ${bed.room_name}`}
                                  </Text>
                                </Box>

                                {/* Quick Bed Status Change Button */}
                                <Tooltip label="Change Bed Status" fontSize="13px" hasArrow>
                                  <IconButton
                                    icon={<FaTools fontSize="13px" />}
                                    size="xs"
                                    h="24px"
                                    w="24px"
                                    variant="ghost"
                                    color="#6B6B75"
                                    _hover={{ color: "#111111", bg: "#F0EEFE" }}
                                    onClick={() => openStatusChangeModal(bed)}
                                    aria-label="Change Status"
                                  />
                                </Tooltip>
                              </Flex>

                              {/* Live Status indicator */}
                              <Flex align="center" justify="space-between" mt="6px">
                                <HStack spacing="6px">
                                  <Box
                                    w="7px"
                                    h="7px"
                                    borderRadius="full"
                                    bg={
                                      bed.status === "Available"
                                        ? "#16a34a"
                                        : bed.status === "Occupied"
                                        ? "#111111"
                                        : bed.status === "Cleaning"
                                        ? "#92400E"
                                        : bed.status === "Reserved"
                                        ? "#4A3FD1"
                                        : "#B91C1C"
                                    }
                                  />
                                  <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">
                                    {bed.status}
                                  </Text>
                                </HStack>

                                {bed.status === "Occupied" && bed.current_patient_name && (
                                  <Text fontSize="13px" color="var(--hx-ink)" fontWeight="500" noOfLines={1} maxW="120px">
                                    {bed.current_patient_name}
                                  </Text>
                                )}
                              </Flex>
                            </Box>

                            {/* ── TIMELINE APPOINTMENT CELLS FOR THIS BED ── */}
                            {timelineDates.map((dateObj) => {
                              const dateKey = formatDateKey(dateObj);
                              const isToday = dateKey === todayKey;
                              const isPast = dateKey < todayKey;
                              const alloc = getAllocationForDate(bed.bed_id, dateKey, bed);

                              // 1. If cell has active patient allocation (Teams / Zoho Calendar Appointment Card)
                              if (alloc) {
                                return (
                                  <Box
                                    key={dateKey}
                                    flex="1"
                                    minW="145px"
                                    p="6px 7px"
                                    borderRight="1px solid #f1f5f9"
                                    bg={isToday ? "#f8fbff" : "white"}
                                    cursor="pointer"
                                    transition="all 0.15s ease"
                                    _hover={{ bg: "#F0EEFE" }}
                                    onClick={() => {
                                      setSelectedPatientModal({
                                        ...alloc,
                                        bed_number: bed.bed_number,
                                        bed_type: bed.bed_type,
                                        ward_name: bed.ward_name,
                                        building_name: bed.building_name,
                                        dateKey,
                                      });
                                      onPatientOpen();
                                    }}
                                  >
                                    <Box
                                      p="6px 8px"
                                      bg="white"
                                      borderRadius="6px"
                                      borderLeft="3.5px solid #111111"
                                      border="1px solid #EFEFEF"
                                      borderLeftColor="#111111"
                                      shadow="xs"
                                      h="100%"
                                      transition="all 0.15s ease"
                                      _hover={{
                                        
                                        shadow: "sm",
                                        borderColor: "#bfdbfe",
                                        borderLeftColor: "#111111",
                                      }}
                                    >
                                      <HStack justify="space-between" spacing="2px">
                                        <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)" noOfLines={1}>
                                          {alloc.patient_name || "Patient"}
                                        </Text>
                                        <Icon as={FaUserInjured} color="var(--hx-ink)" fontSize="13px" />
                                      </HStack>

                                      <Text fontSize="13px" color="var(--hx-ink-2)" fontWeight="500" mt="1px">
                                        UMR: {alloc.umr_no || "N/A"}
                                        {alloc.age && ` • ${alloc.age}y`}
                                      </Text>

                                      {alloc.doctor_name && (
                                        <HStack spacing="3px" mt="2px">
                                          <Icon as={FaUserMd} color="var(--hx-muted)" fontSize="13px" />
                                          <Text fontSize="13px" color="var(--hx-muted)" noOfLines={1}>
                                            Dr. {alloc.doctor_name}
                                          </Text>
                                        </HStack>
                                      )}

                                      <Badge
                                        colorScheme="blue"
                                        variant="subtle"
                                        fontSize="13px"
                                        px="4px"
                                        mt="3px"
                                        borderRadius="2px"
                                      >
                                        Admitted
                                      </Badge>
                                    </Box>
                                  </Box>
                                );
                              }

                              // 2. If bed's live status is Cleaning on today or future:
                              if (!isPast && bed.status === "Cleaning") {
                                return (
                                  <Box
                                    key={dateKey}
                                    flex="1"
                                    minW="145px"
                                    p="6px 7px"
                                    borderRight="1px solid #f1f5f9"
                                    bg={isToday ? "#fffdf5" : "white"}
                                  >
                                    <Box
                                      p="6px 8px"
                                      bg="#fffbeb"
                                      borderRadius="6px"
                                      borderLeft="3.5px solid #92400E"
                                      border="1px solid #fde68a"
                                      borderLeftColor="#92400E"
                                      shadow="xs"
                                    >
                                      <HStack spacing="4px">
                                        <Icon as={FaBroom} color="var(--hx-warning-ink)" fontSize="13px" />
                                        <Text fontSize="13px" fontWeight="700" color="var(--hx-warning-ink)">
                                          Cleaning
                                        </Text>
                                      </HStack>
                                      <Button
                                        size="xs"
                                        bg="#92400E"
                                        color="white"
                                        _hover={{ bg: "#b45309" }}
                                        w="100%"
                                        h="20px"
                                        fontSize="13px"
                                        mt="4px"
                                        leftIcon={<FaCheck fontSize="13px" />}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleMarkCleaned(bed);
                                        }}
                                      >
                                        Release Bed
                                      </Button>
                                    </Box>
                                  </Box>
                                );
                              }

                              // 3. If bed's live status is Maintenance on today or future:
                              if (!isPast && bed.status === "Maintenance") {
                                return (
                                  <Box
                                    key={dateKey}
                                    flex="1"
                                    minW="145px"
                                    p="6px 7px"
                                    borderRight="1px solid #f1f5f9"
                                    bg={isToday ? "#fef8f8" : "white"}
                                    cursor="pointer"
                                    onClick={() => openStatusChangeModal(bed)}
                                  >
                                    <Box
                                      p="6px 8px"
                                      bg="#fef2f2"
                                      borderRadius="6px"
                                      borderLeft="3.5px solid #B91C1C"
                                      border="1px solid #fecaca"
                                      borderLeftColor="#B91C1C"
                                      shadow="xs"
                                    >
                                      <HStack spacing="4px">
                                        <Icon as={FaTools} color="var(--hx-danger)" fontSize="13px" />
                                        <Text fontSize="13px" fontWeight="700" color="var(--hx-danger)">
                                          Maintenance
                                        </Text>
                                      </HStack>
                                      <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                                        Click to restore
                                      </Text>
                                    </Box>
                                  </Box>
                                );
                              }

                              // 4. If bed's live status is Reserved:
                              if (!isPast && bed.status === "Reserved") {
                                return (
                                  <Box
                                    key={dateKey}
                                    flex="1"
                                    minW="145px"
                                    p="6px 7px"
                                    borderRight="1px solid #f1f5f9"
                                    bg={isToday ? "#fbf9fe" : "white"}
                                    cursor="pointer"
                                    onClick={() => openStatusChangeModal(bed)}
                                  >
                                    <Box
                                      p="6px 8px"
                                      bg="#faf5ff"
                                      borderRadius="6px"
                                      borderLeft="3.5px solid #4A3FD1"
                                      border="1px solid #e9d8fd"
                                      borderLeftColor="#4A3FD1"
                                      shadow="xs"
                                    >
                                      <Text fontSize="13px" fontWeight="700" color="var(--hx-accent-ink)">
                                        Reserved
                                      </Text>
                                      <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                                        Hold for Inpatient
                                      </Text>
                                    </Box>
                                  </Box>
                                );
                              }

                              // 5. Standard: Available Cell (Zoho / Teams Style Vacant Slot)
                              return (
                                <Box
                                  key={dateKey}
                                  flex="1"
                                  minW="145px"
                                  p="6px 7px"
                                  borderRight="1px solid #f1f5f9"
                                  bg={isPast ? "#fafbfc" : isToday ? "#f8fbff" : "#ffffff"}
                                  cursor={isPast ? "default" : "pointer"}
                                  role="group"
                                  transition="all 0.15s ease"
                                  _hover={
                                    !isPast
                                      ? {
                                          bg: "#f0fdf4",
                                        }
                                      : {}
                                  }
                                  onClick={() => {
                                    if (!isPast) {
                                      navigate(`/ipd/admission?bed_id=${bed.bed_id}`);
                                    }
                                  }}
                                >
                                  <Flex
                                    direction="column"
                                    align="center"
                                    justify="center"
                                    h="100%"
                                    minH="48px"
                                    borderRadius="6px"
                                    border={!isPast ? "1px dashed #EFEFEF" : "none"}
                                    _groupHover={{
                                      borderColor: "#16a34a",
                                      bg: "#f0fdf4",
                                    }}
                                    transition="all 0.15s ease"
                                  >
                                    {!isPast ? (
                                      <>
                                        <HStack spacing="4px">
                                          <Icon as={FaPlus} color="var(--hxp-green-ink)" fontSize="13px" />
                                          <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                                            Available
                                          </Text>
                                        </HStack>
                                        <Text fontSize="13px" color="var(--hx-muted)" _groupHover={{ color: "var(--hxp-green-ink)", fontWeight: "600" }}>
                                          + Admit
                                        </Text>
                                      </>
                                    ) : (
                                      <Text fontSize="13px" color="var(--hx-line)" fontStyle="italic">
                                        Vacant
                                      </Text>
                                    )}
                                  </Flex>
                                </Box>
                              );
                            })}
                          </Flex>
                        );
                      })}
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>
      )}

      {/* ── 5. PATIENT ADMISSION / OCCUPANCY DETAILS MODAL (Matching Patients.jsx DialogModal) ── */}
      <IPDAdmittedPatientDetailModal
        isOpen={isPatientOpen}
        onClose={onPatientClose}
        data={selectedPatientModal}
        onOpenTransfer={() => {
          onPatientClose();
          navigate("/ipd/patients");
        }}
      />

      {/* ── 6. QUICK BED STATUS CHANGE MODAL (Matching Patients.jsx Modal Styling) ── */}
      <Modal isOpen={isStatusOpen} onClose={onStatusClose} size="md" isCentered>
        <ModalOverlay bg="blackAlpha.600" />
        <ModalContent borderRadius="8px" overflow="hidden">
          <ModalHeader bg="#fafbfc" borderBottom="1px solid #EFEFEF" py="14px">
            <HStack spacing="8px">
              <Icon as={FaTools} color="#111111" />
              <Heading fontSize="16px" fontWeight="600" color="#161616">
                Update Bed Status: {statusBedModal?.bed_number}
              </Heading>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody py="16px">
            {statusBedModal && (
              <VStack spacing="14px" align="stretch">
                <Box p="10px 12px" bg="#F1F1F1" borderRadius="8px" border="1px solid #EFEFEF">
                  <Text fontSize="13px" color="var(--hx-ink-2)">
                    Bed ID: <strong>#{statusBedModal.bed_id}</strong> • Type:{" "}
                    <strong>{statusBedModal.bed_type}</strong> • Ward:{" "}
                    <strong>{statusBedModal.ward_name || "General Ward"}</strong>
                  </Text>
                  <HStack spacing="6px" mt="4px">
                    <Text fontSize="13px" color="var(--hx-muted)">Current Status:</Text>
                    {renderStatusBadge(statusBedModal.status)}
                  </HStack>
                </Box>

                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                    Select New Status
                  </FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    borderColor="#EFEFEF"
                    value={newBedStatus}
                    onChange={(e) => setNewBedStatus(e.target.value)}
                  >
                    <option value="Available">Available (Ready for Admission)</option>
                    <option value="Occupied">Occupied (Inpatient Assigned)</option>
                    <option value="Cleaning">Cleaning (Sanitization in progress)</option>
                    <option value="Reserved">Reserved (Held for Patient)</option>
                    <option value="Maintenance">Maintenance (Out of Service / Repair)</option>
                  </Select>
                  <FormHelperText fontSize="13px" color="var(--hx-muted)">
                    Updating to 'Available' allows immediate patient allocation.
                  </FormHelperText>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                    Status Reason / Maintenance Notes (Optional)
                  </FormLabel>
                  <Input
                    size="sm"
                    borderRadius="6px"
                    borderColor="#EFEFEF"
                    placeholder="e.g., Deep cleaning required, rail repair..."
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                  />
                </FormControl>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter bg="#fafbfc" borderTop="1px solid #EFEFEF" py="12px">
            <HStack spacing="10px">
              <Button
                variant="outline"
                size="sm"
                borderRadius="6px"
                borderColor="#EFEFEF"
                color="#5f6b7a"
                _hover={{ bg: "#F1F1F1" }}
                onClick={onStatusClose}
              >
                Cancel
              </Button>
              <Button
                bg="#111111"
                color="white"
                _hover={{ bg: "#262629" }}
                size="sm"
                borderRadius="6px"
                isLoading={statusSaving}
                onClick={handleSaveBedStatus}
              >
                Save Bed Status
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default IPDBedChart;
