import React, { useState, useEffect, useMemo } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  SimpleGrid,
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
  FaHospitalAlt,
} from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDBedManagement = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [bedHierarchy, setBedHierarchy] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const fetchHierarchy = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${BaseUrl}/beds-master/hierarchy?hospital_id=${hospitalId}`);
      if (Array.isArray(res.data)) {
        setBedHierarchy(res.data);
      }
    } catch (error) {
      console.error("Error fetching bed hierarchy:", error);
      toast({
        title: "Error loading beds",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHierarchy();
  }, [hospitalId]);

  // Release Cleaned Bed
  const handleMarkCleaned = async (bedId, bedNumber) => {
    try {
      setActionLoadingId(bedId);
      const res = await axios.put(`${BaseUrl}/ipd/bed/${bedId}/mark-cleaned?hospital_id=${hospitalId}`);
      if (res.data?.success) {
        toast({
          title: "Bed Released",
          description: `Bed ${bedNumber} is now Clean and Available for new admissions.`,
          status: "success",
        });
        fetchHierarchy();
      }
    } catch (error) {
      toast({
        title: "Action Failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Flatten Beds for Filtering and Statistics
  const allBedsFlat = useMemo(() => {
    const list = [];
    bedHierarchy.forEach((bld) => {
      bld.floors?.forEach((fl) => {
        fl.wards?.forEach((wrd) => {
          wrd.beds?.forEach((b) => {
            list.push({
              ...b,
              building_name: bld.building_name,
              floor_name: fl.floor_name,
              ward_name: wrd.ward_name,
              room_name: null,
            });
          });
          wrd.rooms?.forEach((rm) => {
            rm.beds?.forEach((b) => {
              list.push({
                ...b,
                building_name: bld.building_name,
                floor_name: fl.floor_name,
                ward_name: wrd.ward_name,
                room_name: rm.room_name,
              });
            });
          });
        });
      });
    });
    return list;
  }, [bedHierarchy]);

  // Filtered Beds
  const filteredBeds = useMemo(() => {
    return allBedsFlat.filter((b) => {
      const matchStatus = statusFilter === "all" || b.status?.toLowerCase() === statusFilter.toLowerCase();
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        b.bed_number?.toLowerCase().includes(q) ||
        b.ward_name?.toLowerCase().includes(q) ||
        b.room_name?.toLowerCase().includes(q) ||
        b.building_name?.toLowerCase().includes(q) ||
        b.bed_type?.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [allBedsFlat, statusFilter, searchQuery]);

  // Counts
  const counts = useMemo(() => {
    return {
      total: allBedsFlat.length,
      available: allBedsFlat.filter((b) => b.status === "Available").length,
      occupied: allBedsFlat.filter((b) => b.status === "Occupied").length,
      cleaning: allBedsFlat.filter((b) => b.status === "Cleaning").length,
      reserved: allBedsFlat.filter((b) => b.status === "Reserved").length,
      maintenance: allBedsFlat.filter((b) => b.status === "Maintenance").length,
    };
  }, [allBedsFlat]);

  return (
    <Box p={{ base: "14px", md: "20px" }} bg="#f8f9fb" minH="calc(100vh - 70px)">
      {/* ── TOP HEADER ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="14px"
        borderBottom="1px solid #e8ecf1"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="19px" fontWeight="700" color="#2c3e50">
              Hospital Location & Bed Management
            </Heading>
            <Badge colorScheme="blue" fontSize="11px" px="8px" py="2px" borderRadius="6px">
              {counts.total} Beds Total
            </Badge>
          </Flex>
          <Text fontSize="12.5px" color="#7f8c9b">
            Building → Floor → Ward → Room → Bed live occupancy status and housekeeping release workflow
          </Text>
        </Box>

        <HStack spacing="10px">
          <Button
            as={Link}
            to="/ipd/admission"
            leftIcon={<FaPlus fontSize="11px" />}
            size="sm"
            h="34px"
            bg="#1a73e8"
            color="white"
            fontSize="12.5px"
            fontWeight="600"
            _hover={{ bg: "#1557b0" }}
          >
            Admit Patient
          </Button>
          <Button
            as={Link}
            to="/ipd/patients"
            leftIcon={<FaUserInjured fontSize="11px" />}
            size="sm"
            h="34px"
            variant="outline"
            borderColor="#e8ecf1"
            bg="white"
            color="#2c3e50"
            fontSize="12.5px"
            _hover={{ bg: "#f0f4f8" }}
          >
            Admitted Patients
          </Button>
          <IconButton
            icon={<FaSyncAlt fontSize="11px" />}
            size="sm"
            h="34px"
            w="34px"
            variant="outline"
            borderColor="#e8ecf1"
            bg="white"
            color="#5f6b7a"
            onClick={fetchHierarchy}
            isLoading={loading}
            aria-label="Refresh"
            title="Refresh Hierarchy"
          />
        </HStack>
      </Flex>

      {/* ── STATUS STATS BAR ── */}
      <SimpleGrid columns={{ base: 2, sm: 3, md: 6 }} spacing="10px" mb="18px">
        <Box
          p="12px"
          borderRadius="8px"
          bg={statusFilter === "all" ? "#f0f7ff" : "white"}
          border="1px solid"
          borderColor={statusFilter === "all" ? "#1a73e8" : "#e8ecf1"}
          cursor="pointer"
          onClick={() => setStatusFilter("all")}
          textAlign="center"
          shadow="xs"
        >
          <Text fontSize="10.5px" color="#64748b" fontWeight="600">All Beds</Text>
          <Text fontSize="18px" fontWeight="700" color="#2c3e50">{counts.total}</Text>
        </Box>
        <Box
          p="12px"
          borderRadius="8px"
          bg={statusFilter === "available" ? "#f0fdf4" : "white"}
          border="1px solid"
          borderColor={statusFilter === "available" ? "#15803d" : "#e8ecf1"}
          cursor="pointer"
          onClick={() => setStatusFilter("available")}
          textAlign="center"
          shadow="xs"
        >
          <Text fontSize="10.5px" color="#166534" fontWeight="600">Available</Text>
          <Text fontSize="18px" fontWeight="700" color="#15803d">{counts.available}</Text>
        </Box>
        <Box
          p="12px"
          borderRadius="8px"
          bg={statusFilter === "occupied" ? "#eff6ff" : "white"}
          border="1px solid"
          borderColor={statusFilter === "occupied" ? "#1a73e8" : "#e8ecf1"}
          cursor="pointer"
          onClick={() => setStatusFilter("occupied")}
          textAlign="center"
          shadow="xs"
        >
          <Text fontSize="10.5px" color="#1e40af" fontWeight="600">Occupied</Text>
          <Text fontSize="18px" fontWeight="700" color="#1a73e8">{counts.occupied}</Text>
        </Box>
        <Box
          p="12px"
          borderRadius="8px"
          bg={statusFilter === "cleaning" ? "#fff7ed" : "white"}
          border="1px solid"
          borderColor={statusFilter === "cleaning" ? "#c2410c" : "#e8ecf1"}
          cursor="pointer"
          onClick={() => setStatusFilter("cleaning")}
          textAlign="center"
          shadow="xs"
        >
          <Text fontSize="10.5px" color="#9a3412" fontWeight="600">Cleaning</Text>
          <Text fontSize="18px" fontWeight="700" color="#c2410c">{counts.cleaning}</Text>
        </Box>
        <Box
          p="12px"
          borderRadius="8px"
          bg={statusFilter === "reserved" ? "#fefce8" : "white"}
          border="1px solid"
          borderColor={statusFilter === "reserved" ? "#a16207" : "#e8ecf1"}
          cursor="pointer"
          onClick={() => setStatusFilter("reserved")}
          textAlign="center"
          shadow="xs"
        >
          <Text fontSize="10.5px" color="#854d0e" fontWeight="600">Reserved</Text>
          <Text fontSize="18px" fontWeight="700" color="#a16207">{counts.reserved}</Text>
        </Box>
        <Box
          p="12px"
          borderRadius="8px"
          bg={statusFilter === "maintenance" ? "#fef2f2" : "white"}
          border="1px solid"
          borderColor={statusFilter === "maintenance" ? "#dc2626" : "#e8ecf1"}
          cursor="pointer"
          onClick={() => setStatusFilter("maintenance")}
          textAlign="center"
          shadow="xs"
        >
          <Text fontSize="10.5px" color="#991b1b" fontWeight="600">Maintenance</Text>
          <Text fontSize="18px" fontWeight="700" color="#dc2626">{counts.maintenance}</Text>
        </Box>
      </SimpleGrid>

      {/* ── SEARCH BAR ── */}
      <Box bg="white" p="12px 16px" borderRadius="10px" border="1px solid #e8ecf1" shadow="xs" mb="18px">
        <InputGroup size="sm">
          <InputLeftElement pointerEvents="none">
            <FaSearch color="#7f8c9b" fontSize="11px" />
          </InputLeftElement>
          <Input
            placeholder="Search beds by bed number, ward, room, building, or category (ICU, General, etc.)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            borderRadius="6px"
            borderColor="#e8ecf1"
            fontSize="12px"
            _focus={{ borderColor: "#1a73e8" }}
          />
        </InputGroup>
      </Box>

      {/* ── BEDS GRID ── */}
      {loading ? (
        <Center py="60px">
          <Spinner color="#1a73e8" size="lg" />
        </Center>
      ) : filteredBeds.length > 0 ? (
        <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4 }} spacing="14px">
          {filteredBeds.map((bed) => {
            const isAvailable = bed.status === "Available";
            const isOccupied = bed.status === "Occupied";
            const isCleaning = bed.status === "Cleaning";
            const isReserved = bed.status === "Reserved";

            let borderColor = "#e8ecf1";
            let bgHeader = "#f8f9fb";
            let badgeColor = "gray";

            if (isAvailable) {
              borderColor = "#bbf7d0";
              bgHeader = "#f0fdf4";
              badgeColor = "green";
            } else if (isOccupied) {
              borderColor = "#bfdbfe";
              bgHeader = "#eff6ff";
              badgeColor = "blue";
            } else if (isCleaning) {
              borderColor = "#fed7aa";
              bgHeader = "#fff7ed";
              badgeColor = "orange";
            } else if (isReserved) {
              borderColor = "#fef08a";
              bgHeader = "#fefce8";
              badgeColor = "yellow";
            }

            return (
              <Box
                key={bed.bed_id}
                borderRadius="10px"
                border="1px solid"
                borderColor={borderColor}
                bg="white"
                shadow="xs"
                overflow="hidden"
                transition="all 0.15s ease"
                _hover={{ shadow: "sm", transform: "translateY(-1px)" }}
              >
                {/* Bed Card Header */}
                <Flex justify="space-between" align="center" p="10px 12px" bg={bgHeader} borderBottom="1px solid" borderColor={borderColor}>
                  <HStack spacing="6px">
                    <Icon as={FaBed} color={isAvailable ? "#15803d" : isOccupied ? "#1a73e8" : isCleaning ? "#c2410c" : "#64748b"} />
                    <Text fontSize="13px" fontWeight="700" color="#2c3e50">
                      Bed {bed.bed_number}
                    </Text>
                  </HStack>
                  <Badge colorScheme={badgeColor} fontSize="9.5px">
                    {bed.status}
                  </Badge>
                </Flex>

                {/* Bed Card Body */}
                <Box p="12px">
                  <Text fontSize="11px" fontWeight="600" color="#64748b" mb="4px">
                    Category: <strong style={{ color: "#2c3e50" }}>{bed.bed_type || "General Ward"}</strong>
                  </Text>
                  <Text fontSize="11px" color="#64748b" noOfLines={2} mb="8px">
                    {bed.building_name} · {bed.floor_name} · {bed.ward_name} {bed.room_name ? `· Rm ${bed.room_name}` : ""}
                  </Text>

                  {/* Cleaning action button */}
                  {isCleaning && (
                    <Button
                      size="xs"
                      h="26px"
                      w="100%"
                      colorScheme="orange"
                      leftIcon={<FaBroom fontSize="10px" />}
                      isLoading={actionLoadingId === bed.bed_id}
                      onClick={() => handleMarkCleaned(bed.bed_id, bed.bed_number)}
                    >
                      Mark Cleaned & Available
                    </Button>
                  )}

                  {isAvailable && (
                    <Button
                      as={Link}
                      to="/ipd/admission"
                      size="xs"
                      h="26px"
                      w="100%"
                      variant="outline"
                      colorScheme="green"
                      leftIcon={<FaPlus fontSize="9px" />}
                    >
                      Admit to this Bed
                    </Button>
                  )}

                  {isOccupied && (
                    <Button
                      as={Link}
                      to="/ipd/patients"
                      size="xs"
                      h="26px"
                      w="100%"
                      variant="ghost"
                      color="#1a73e8"
                    >
                      View Admitted Patient
                    </Button>
                  )}
                </Box>
              </Box>
            );
          })}
        </SimpleGrid>
      ) : (
        <Center py="60px" flexDirection="column" gap="10px">
          <Icon as={FaBed} color="#cbd5e1" boxSize="40px" />
          <Text fontSize="14px" fontWeight="600" color="#7f8c9b">
            No beds found matching criteria
          </Text>
          <Text fontSize="12px" color="#94a3b8">
            Create or configure buildings, floors, wards, and beds in Hospital Setup.
          </Text>
          <Button
            as={Link}
            to="/bed-master"
            size="sm"
            mt="4px"
            bg="#1a73e8"
            color="white"
            fontSize="12px"
          >
            Configure Beds Master
          </Button>
        </Center>
      )}
    </Box>
  );
};

export default IPDBedManagement;
