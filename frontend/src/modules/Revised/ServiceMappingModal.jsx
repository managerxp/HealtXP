import React, { useState, useEffect, useCallback } from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalCloseButton,
  Button,
  FormControl,
  FormLabel,
  Input,
  InputGroup,
  InputLeftAddon,
  Select,
  Switch,
  VStack,
  HStack,
  useToast,
  Text,
  Spinner,
  Box,
  Badge,
  Grid,
  Flex,
  Icon,
} from "@chakra-ui/react";
import {
  FaFlask,
  FaProcedures,
  FaBed,
  FaUtensils,
  FaLayerGroup,
  FaBuilding,
  FaDoorOpen,
  FaPlus,
  FaEdit,
} from "react-icons/fa";
import axios from "axios";
import { useAuth } from "../../context/AuthContext";

const ServiceMappingModal = ({
  isOpen,
  onClose,
  mode,
  selectedMapping,
  onSave,
  serviceTypes = [],
}) => {
  const toast = useToast();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const userCurrency = user?.currency || user?.currency_code || "INR";

  const getTodayDateString = () => {
    return new Date().toISOString().split("T")[0];
  };

  const formatDateForInput = (val) => {
    if (!val) return "";
    if (typeof val === "string") {
      return val.split("T")[0];
    }
    const d = new Date(val);
    if (isNaN(d.getTime())) return "";
    return d.toISOString().split("T")[0];
  };

  // Form state
  const [formData, setFormData] = useState({
    service_name: "",
    service_type: "",
    service_ref_id: "",
    price: "",
    currency: userCurrency,
    tax_id: null,
    valid_from: getTodayDateString(),
    valid_to: "",
    is_active: true,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  // State for fetching reference items
  const [refItems, setRefItems] = useState([]);
  const [loadingRefItems, setLoadingRefItems] = useState(false);
  const [selectedRefItem, setSelectedRefItem] = useState(null);

  // State for taxes
  const [taxes, setTaxes] = useState([]);
  const [loadingTaxes, setLoadingTaxes] = useState(false);

  // State for bed hierarchy (Building -> Floor -> Ward -> Room -> Bed)
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [wards, setWards] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [roomBeds, setRoomBeds] = useState([]);
  const [wardBeds, setWardBeds] = useState([]);
  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedFloor, setSelectedFloor] = useState("");
  const [selectedWard, setSelectedWard] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");
  const [loadingBedHierarchy, setLoadingBedHierarchy] = useState(false);

  // State for diet types (meals)
  const [dietTypes, setDietTypes] = useState([]);
  const [loadingDietTypes, setLoadingDietTypes] = useState(false);
  const [selectedDietType, setSelectedDietType] = useState(null);

  // Fetch available taxes
  const fetchTaxes = useCallback(async () => {
    setLoadingTaxes(true);
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/tax`);
      if (response.data?.data) {
        setTaxes(response.data.data);
      }
    } catch (error) {
      console.error("Error fetching taxes:", error);
      toast({
        title: "Error",
        description: "Failed to fetch taxes",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingTaxes(false);
    }
  }, [toast]);

  // Fetch taxes when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchTaxes();
    }
  }, [isOpen, fetchTaxes]);

  // Reset form when modal opens/closes or mode changes
  useEffect(() => {
    if (isOpen) {
      if (mode === "edit" && selectedMapping) {
        setFormData({
          service_name: selectedMapping.service_name || "",
          service_type: selectedMapping.service_type || "",
          service_ref_id: selectedMapping.service_ref_id || "",
          price: selectedMapping.price !== undefined ? selectedMapping.price : "",
          currency: selectedMapping.currency || userCurrency,
          tax_id: selectedMapping.tax_id || null,
          valid_from: formatDateForInput(selectedMapping.valid_from) || getTodayDateString(),
          valid_to: formatDateForInput(selectedMapping.valid_to) || "",
          is_active:
            selectedMapping.is_active !== undefined
              ? selectedMapping.is_active
              : true,
        });
      } else {
        setFormData({
          service_name: "",
          service_type: "",
          service_ref_id: "",
          price: "",
          currency: userCurrency,
          tax_id: null,
          valid_from: getTodayDateString(),
          valid_to: "",
          is_active: true,
        });
      }
      setSelectedRefItem(null);
      setRefItems([]);
      resetBedHierarchy();
      resetDietTypes();
    }
  }, [isOpen, mode, selectedMapping, userCurrency]);

  // Fetch building data for bed hierarchy
  const fetchBuildings = async () => {
    setLoadingBedHierarchy(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/building-master`,
        {
          params: { hospital_id: hospitalId },
        }
      );
      const payload = response.data.buildings || response.data.data || [];
      setBuildings(payload);
    } catch (error) {
      console.error("Error fetching buildings:", error);
      toast({
        title: "Error",
        description: "Failed to fetch buildings",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingBedHierarchy(false);
    }
  };

  // Fetch floors based on selected building
  const fetchFloors = async (buildingId) => {
    if (!buildingId) {
      setFloors([]);
      return;
    }
    setLoadingBedHierarchy(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/floor-master/floors/${buildingId}`
      );
      setFloors(response.data || []);
    } catch (error) {
      console.error("Error fetching floors:", error);
      setFloors([]);
    } finally {
      setLoadingBedHierarchy(false);
    }
  };

  // Fetch wards based on selected floor
  const fetchWards = async (floorId) => {
    if (!floorId) {
      setWards([]);
      return;
    }
    setLoadingBedHierarchy(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/wards-master/floors/${floorId}/wards`
      );
      setWards(response.data || []);
    } catch (error) {
      console.error("Error fetching wards:", error);
      setWards([]);
    } finally {
      setLoadingBedHierarchy(false);
    }
  };

  // Fetch rooms based on selected ward
  const fetchRooms = async (wardCode) => {
    if (!wardCode) {
      setRooms([]);
      return;
    }
    setLoadingBedHierarchy(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/rooms-master/ward/${wardCode}`
      );
      setRooms(response.data || []);
    } catch (error) {
      console.error("Error fetching rooms:", error);
      setRooms([]);
    } finally {
      setLoadingBedHierarchy(false);
    }
  };

  // Fetch beds based on selected room
  const fetchBedsByRoom = async (roomCode) => {
    if (!roomCode) {
      setRoomBeds([]);
      return;
    }
    setLoadingBedHierarchy(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/beds-master/room/${roomCode}`
      );
      const bedsData = response.data || [];
      setRoomBeds(bedsData.filter((b) => b.status === "Available"));
    } catch (error) {
      console.error("Error fetching room beds:", error);
      setRoomBeds([]);
    } finally {
      setLoadingBedHierarchy(false);
    }
  };

  // Fetch beds that belong directly to a ward (no room)
  const fetchBedsByWard = async (wardCode) => {
    if (!wardCode) {
      setWardBeds([]);
      return;
    }
    setLoadingBedHierarchy(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/beds-master/ward/${wardCode}`
      );
      const bedsData = response.data || [];
      setWardBeds(
        bedsData.filter((b) => b.status === "Available" && !b.room_code)
      );
    } catch (error) {
      console.error("Error fetching ward beds:", error);
      setWardBeds([]);
    } finally {
      setLoadingBedHierarchy(false);
    }
  };

  // Fetching food items for meal service
  const fetchDietTypes = async () => {
    setLoadingDietTypes(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/food-items-master/food-items`,
        {
          params: { hospital_id: hospitalId },
        }
      );
      setDietTypes(response.data?.foodItems || []);
    } catch (error) {
      console.error("Error fetching diet types:", error);
      toast({
        title: "Error",
        description: "Failed to fetch diet types",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingDietTypes(false);
    }
  };

  // Reset bed hierarchy when service type changes
  const resetBedHierarchy = () => {
    setSelectedBuilding("");
    setSelectedFloor("");
    setSelectedWard("");
    setSelectedRoom("");
    setFloors([]);
    setWards([]);
    setRooms([]);
    setRoomBeds([]);
    setWardBeds([]);
  };

  // Reset diet types when service type changes
  const resetDietTypes = () => {
    setDietTypes([]);
    setSelectedDietType(null);
  };

  // Fetch reference items based on service type
  const fetchReferenceItems = async (serviceType) => {
    if (!serviceType) return;

    if (serviceType === "bed") {
      resetBedHierarchy();
      await fetchBuildings();
      return;
    }

    if (serviceType === "meal") {
      resetDietTypes();
      await fetchDietTypes();
      return;
    }

    setLoadingRefItems(true);
    setRefItems([]);
    setSelectedRefItem(null);

    try {
      let endpoint = "";
      switch (serviceType) {
        case "labtest":
          endpoint = `${import.meta.env.VITE_API_URL}/lab-test-master?hospital_id=${hospitalId}`;
          break;
        case "procedure":
          endpoint = `${import.meta.env.VITE_API_URL}/procedures/masters/procedures`;
          break;
        default:
          setLoadingRefItems(false);
          return;
      }

      const response = await axios.get(endpoint);
      if (response.data?.success || response.data?.data) {
        const items = response.data.data || [];
        setRefItems(items);
      }
    } catch (error) {
      console.error("Error fetching reference items:", error);
      toast({
        title: "Error",
        description: `Failed to fetch ${serviceType} items`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingRefItems(false);
    }
  };

  // Fetch reference items when service type changes
  useEffect(() => {
    if (formData.service_type && mode === "create") {
      fetchReferenceItems(formData.service_type);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.service_type, mode]);

  // Handle service type change
  const handleServiceTypeChange = (e) => {
    const newServiceType = e.target.value;
    resetBedHierarchy();
    resetDietTypes();
    setFormData({
      ...formData,
      service_type: newServiceType,
      service_ref_id: "",
      service_name: "",
    });
    setSelectedRefItem(null);
  };

  // Handle reference item selection
  const handleRefItemSelect = (e) => {
    const selectedId = e.target.value;
    const item = refItems.find((item) => {
      if (formData.service_type === "labtest") {
        return item.test_id?.toString() === selectedId;
      }
      return item.id?.toString() === selectedId;
    });

    if (item) {
      setSelectedRefItem(item);
      let itemName = "";
      let itemId = "";

      if (formData.service_type === "labtest") {
        itemName = item.test_name;
        itemId = item.test_id;
      } else {
        itemName = item.name || item.bed_number || "";
        itemId = item.id;
      }

      setFormData({
        ...formData,
        service_ref_id: itemId,
        service_name: itemName,
      });
    }
  };

  // Handle diet type selection for meals
  const handleDietTypeSelect = (e) => {
    const selectedId = parseInt(e.target.value);
    const dietType = dietTypes.find(
      (dt) => dt.food_item_id?.toString() === selectedId.toString()
    );

    if (dietType) {
      setSelectedDietType(dietType);
      setFormData({
        ...formData,
        service_ref_id: selectedId,
        service_name: dietType.item_name,
      });
    }
  };

  // Handle form input changes
  const handleInputChange = (field, value) => {
    setFormData({
      ...formData,
      [field]: value,
    });
  };

  // Handle form submission
  const handleSubmit = async () => {
    // Validation
    if (
      !formData.service_name ||
      !formData.service_type ||
      !formData.service_ref_id ||
      formData.price === undefined ||
      formData.price === "" ||
      !formData.valid_from
    ) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields (Service Type, Reference Item, Price, Valid From)",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (parseFloat(formData.price) < 0) {
      toast({
        title: "Validation Error",
        description: "Price must be a valid non-negative number",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (formData.valid_to && formData.valid_to < formData.valid_from) {
      toast({
        title: "Validation Error",
        description: "Valid To date cannot be earlier than Valid From date",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const dataToSend = {
        ...formData,
        currency: userCurrency || formData.currency || "INR",
        hospital_id: hospitalId,
        tax_id: formData.tax_id ? parseInt(formData.tax_id) : null,
        valid_from: formData.valid_from,
        valid_to: formData.valid_to || null,
      };
      await onSave(dataToSend);
      onClose();
    } catch (err) {
      console.error("Error saving service mapping:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper for reference item display string
  const getRefItemDisplay = (item) => {
    if (formData.service_type === "labtest") {
      return `${item.test_name} (ID: ${item.test_id})`;
    }
    return `${item.name || item.bed_number || "Unknown"} (ID: ${item.id})`;
  };

  // Helper to get service icon and color
  const getServiceTypeIcon = (type) => {
    switch (type) {
      case "labtest":
        return { icon: FaFlask, color: "#1a73e8", bg: "#e8f0fe" };
      case "procedure":
        return { icon: FaProcedures, color: "#7c3aed", bg: "#f5f3ff" };
      case "bed":
        return { icon: FaBed, color: "#16a34a", bg: "#f0fdf4" };
      case "meal":
        return { icon: FaUtensils, color: "#ea580c", bg: "#fff7ed" };
      default:
        return { icon: FaLayerGroup, color: "#1a73e8", bg: "#e8f0fe" };
    }
  };

  const currentTypeMeta = getServiceTypeIcon(formData.service_type);

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size="xl">
      <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />

      <ModalContent
        bg="white"
        borderRadius="12px"
        boxShadow="0 16px 48px rgba(0,0,0,0.18)"
        border="1px solid #e8ecf1"
        maxW="720px"
        w="calc(100% - 32px)"
        maxH="calc(100vh - 64px)"
        my="auto"
        overflow="hidden"
      >
        {/* ── Modal Header (Patients.jsx Style) ── */}
        <Flex
          px="24px"
          py="16px"
          borderBottom="1px solid #e8ecf1"
          align="center"
          gap="12px"
          bg="#ffffff"
          flexShrink={0}
        >
          <Box
            w="38px"
            h="38px"
            borderRadius="8px"
            bg={currentTypeMeta.bg}
            color={currentTypeMeta.color}
            display="flex"
            alignItems="center"
            justifyContent="center"
            flexShrink={0}
          >
            <Icon as={currentTypeMeta.icon} boxSize={4} />
          </Box>

          <Box flex="1" minW="0">
            <Flex align="center" gap="8px">
              <Text
                fontSize="16px"
                fontWeight="600"
                color="#2c3e50"
                lineHeight="1.3"
                noOfLines={1}
              >
                {mode === "create"
                  ? "Create Service Mapping"
                  : "Edit Service Mapping"}
              </Text>
              <Badge
                bg={mode === "create" ? "#e8f0fe" : "#fef3c7"}
                color={mode === "create" ? "#1a73e8" : "#b45309"}
                fontSize="10.5px"
                fontWeight="600"
                px="7px"
                py="2px"
                borderRadius="4px"
              >
                {mode === "create" ? "New Mapping" : `ID: #${selectedMapping?.service_id || ""}`}
              </Badge>
            </Flex>
            <Text fontSize="11.5px" color="#7f8c9b" lineHeight="1.3" mt="2px">
              Configure master reference links, billing price, and tax attributes
            </Text>
          </Box>

          <ModalCloseButton
            position="static"
            size="sm"
            w="28px"
            h="28px"
            color="#7f8c9b"
            borderRadius="6px"
            _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
          />
        </Flex>

        {/* ── Modal Body ── */}
        <Box
          px="24px"
          py="20px"
          overflowY="auto"
          flex="1"
          sx={{
            "&::-webkit-scrollbar": { width: "5px" },
            "&::-webkit-scrollbar-track": { background: "transparent" },
            "&::-webkit-scrollbar-thumb": {
              background: "#d0d5dd",
              borderRadius: "3px",
            },
            "&::-webkit-scrollbar-thumb:hover": { background: "#b0b8c4" },
          }}
        >
          <VStack spacing="18px" align="stretch">
            {/* Section 1: Service Classification & Master Link */}
            <Box
              p="16px"
              bg="#f8fafc"
              borderRadius="8px"
              border="1px solid #e2e8f0"
            >
              <Text
                fontSize="10px"
                fontWeight="600"
                color="#5f6b7a"
                textTransform="uppercase"
                letterSpacing="0.08em"
                mb="12px"
              >
                1. Service Classification & Reference Link
              </Text>

              <VStack spacing="12px" align="stretch">
                {/* Service Type Selection */}
                <FormControl isRequired>
                  <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                    Service Type
                  </FormLabel>
                  <Select
                    placeholder="Choose service type..."
                    value={formData.service_type}
                    onChange={handleServiceTypeChange}
                    isDisabled={mode === "edit"}
                    fontSize="12.5px"
                    h="36px"
                    borderRadius="6px"
                    borderColor="#d0d5dd"
                    bg={mode === "edit" ? "#f1f5f9" : "white"}
                    cursor={mode === "edit" ? "not-allowed" : "pointer"}
                    _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                  >
                    {mode === "edit" &&
                      formData.service_type &&
                      !serviceTypes.some((type) => type.value === formData.service_type) && (
                        <option value={formData.service_type}>
                          {formData.service_type}
                        </option>
                      )}
                    {serviceTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {/* Reference Item Selection (Bed hierarchy, Meals, Lab tests, Procedures) */}
                {formData.service_type && mode === "create" && (
                  <Box mt="4px">
                    {formData.service_type === "bed" ? (
                      <Box
                        p="12px"
                        bg="white"
                        borderRadius="6px"
                        border="1px solid #e8ecf1"
                      >
                        <Flex align="center" gap="6px" mb="10px">
                          <Icon as={FaBed} color="#16a34a" fontSize="12px" />
                          <Text fontSize="11px" fontWeight="600" color="#166534" textTransform="uppercase" letterSpacing="0.04em">
                            Locate Bed in Hospital Hierarchy
                          </Text>
                        </Flex>

                        <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr" }} gap="10px">
                          {/* Building */}
                          <FormControl isRequired>
                            <FormLabel fontSize="11px" fontWeight="500" color="#475569" mb="4px">
                              Building
                            </FormLabel>
                            {loadingBedHierarchy ? (
                              <Flex align="center" gap="6px" h="34px">
                                <Spinner size="xs" color="#1a73e8" />
                                <Text fontSize="11px" color="#7f8c9b">Loading buildings…</Text>
                              </Flex>
                            ) : (
                              <Select
                                placeholder="Select building..."
                                value={selectedBuilding}
                                fontSize="12px"
                                h="34px"
                                borderRadius="6px"
                                borderColor="#d0d5dd"
                                onChange={(e) => {
                                  const value = e.target.value;
                                  setSelectedBuilding(value);
                                  setSelectedFloor("");
                                  setSelectedWard("");
                                  setSelectedRoom("");
                                  setFloors([]);
                                  setWards([]);
                                  setRooms([]);
                                  setRoomBeds([]);
                                  setWardBeds([]);
                                  setFormData({
                                    ...formData,
                                    service_ref_id: "",
                                    service_name: "",
                                  });
                                  if (value) {
                                    fetchFloors(value);
                                  }
                                }}
                              >
                                {buildings.map((building) => (
                                  <option key={building.building_id} value={building.building_id}>
                                    {building.building_name}
                                  </option>
                                ))}
                              </Select>
                            )}
                          </FormControl>

                          {/* Floor */}
                          {selectedBuilding && (
                            <FormControl isRequired>
                              <FormLabel fontSize="11px" fontWeight="500" color="#475569" mb="4px">
                                Floor
                              </FormLabel>
                              {loadingBedHierarchy ? (
                                <Flex align="center" gap="6px" h="34px">
                                  <Spinner size="xs" color="#1a73e8" />
                                  <Text fontSize="11px" color="#7f8c9b">Loading floors…</Text>
                                </Flex>
                              ) : (
                                <Select
                                  placeholder="Select floor..."
                                  value={selectedFloor}
                                  fontSize="12px"
                                  h="34px"
                                  borderRadius="6px"
                                  borderColor="#d0d5dd"
                                  onChange={(e) => {
                                    const value = e.target.value;
                                    setSelectedFloor(value);
                                    setSelectedWard("");
                                    setSelectedRoom("");
                                    setWards([]);
                                    setRooms([]);
                                    setRoomBeds([]);
                                    setWardBeds([]);
                                    setFormData({
                                      ...formData,
                                      service_ref_id: "",
                                      service_name: "",
                                    });
                                    if (value) {
                                      fetchWards(value);
                                    }
                                  }}
                                >
                                  {floors.map((floor) => (
                                    <option key={floor.floor_id} value={floor.floor_id}>
                                      {floor.floor_name}
                                    </option>
                                  ))}
                                </Select>
                              )}
                            </FormControl>
                          )}

                          {/* Ward */}
                          {selectedFloor && (
                            <FormControl isRequired>
                              <FormLabel fontSize="11px" fontWeight="500" color="#475569" mb="4px">
                                Ward
                              </FormLabel>
                              {loadingBedHierarchy ? (
                                <Flex align="center" gap="6px" h="34px">
                                  <Spinner size="xs" color="#1a73e8" />
                                  <Text fontSize="11px" color="#7f8c9b">Loading wards…</Text>
                                </Flex>
                              ) : (
                                <Select
                                  placeholder="Select ward..."
                                  value={selectedWard}
                                  fontSize="12px"
                                  h="34px"
                                  borderRadius="6px"
                                  borderColor="#d0d5dd"
                                  onChange={(e) => {
                                    const value = e.target.value;
                                    setSelectedWard(value);
                                    setSelectedRoom("");
                                    setRooms([]);
                                    setRoomBeds([]);
                                    setWardBeds([]);
                                    setFormData({
                                      ...formData,
                                      service_ref_id: "",
                                      service_name: "",
                                    });
                                    if (value) {
                                      const ward = wards.find(
                                        (w) =>
                                          w.ward_id?.toString() === value ||
                                          w.ward_code?.toString() === value
                                      );
                                      const wardCode = ward?.ward_code || value;
                                      fetchRooms(wardCode);
                                      fetchBedsByWard(wardCode);
                                    }
                                  }}
                                >
                                  {wards.map((ward) => (
                                    <option
                                      key={ward.ward_id}
                                      value={ward.ward_code || ward.ward_id}
                                    >
                                      {ward.ward_name}
                                    </option>
                                  ))}
                                </Select>
                              )}
                            </FormControl>
                          )}

                          {/* Room (optional) */}
                          {selectedWard && rooms.length > 0 && (
                            <FormControl>
                              <FormLabel fontSize="11px" fontWeight="500" color="#475569" mb="4px">
                                Room (Optional)
                              </FormLabel>
                              {loadingBedHierarchy ? (
                                <Flex align="center" gap="6px" h="34px">
                                  <Spinner size="xs" color="#1a73e8" />
                                  <Text fontSize="11px" color="#7f8c9b">Loading rooms…</Text>
                                </Flex>
                              ) : (
                                <Select
                                  placeholder="Select room..."
                                  value={selectedRoom}
                                  fontSize="12px"
                                  h="34px"
                                  borderRadius="6px"
                                  borderColor="#d0d5dd"
                                  onChange={(e) => {
                                    const value = e.target.value;
                                    setSelectedRoom(value);
                                    setRoomBeds([]);
                                    setFormData({
                                      ...formData,
                                      service_ref_id: "",
                                      service_name: "",
                                    });
                                    if (value) {
                                      const room = rooms.find(
                                        (r) =>
                                          r.room_id?.toString() === value ||
                                          r.room_code?.toString() === value
                                      );
                                      const roomCode = room?.room_code || value;
                                      fetchBedsByRoom(roomCode);
                                    }
                                  }}
                                >
                                  {rooms.map((room) => (
                                    <option
                                      key={room.room_id}
                                      value={room.room_code || room.room_id}
                                    >
                                      {room.room_name}{" "}
                                      {room.room_type ? `(${room.room_type})` : ""}
                                    </option>
                                  ))}
                                </Select>
                              )}
                            </FormControl>
                          )}

                          {/* Room Bed */}
                          {selectedRoom && (
                            <FormControl isRequired>
                              <FormLabel fontSize="11px" fontWeight="500" color="#475569" mb="4px">
                                Room Bed
                              </FormLabel>
                              {loadingBedHierarchy ? (
                                <Flex align="center" gap="6px" h="34px">
                                  <Spinner size="xs" color="#1a73e8" />
                                  <Text fontSize="11px" color="#7f8c9b">Loading beds…</Text>
                                </Flex>
                              ) : (
                                <Select
                                  placeholder="Select available bed..."
                                  value={formData.service_ref_id}
                                  fontSize="12px"
                                  h="34px"
                                  borderRadius="6px"
                                  borderColor="#d0d5dd"
                                  onChange={(e) => {
                                    const bedId = e.target.value;
                                    const selectedBed = roomBeds.find(
                                      (b) => b.bed_id?.toString() === bedId
                                    );
                                    if (selectedBed) {
                                      setFormData({
                                        ...formData,
                                        service_ref_id: bedId,
                                        service_name:
                                          selectedBed.bed_number || `Bed ${bedId}`,
                                      });
                                    }
                                  }}
                                >
                                  {roomBeds.map((bed) => (
                                    <option key={bed.bed_id} value={bed.bed_id}>
                                      {bed.bed_number}
                                    </option>
                                  ))}
                                </Select>
                              )}
                            </FormControl>
                          )}

                          {/* Ward Bed (no room) */}
                          {selectedWard && wardBeds.length > 0 && !selectedRoom && (
                            <FormControl>
                              <FormLabel fontSize="11px" fontWeight="500" color="#475569" mb="4px">
                                Ward Bed (No Room)
                              </FormLabel>
                              {loadingBedHierarchy ? (
                                <Flex align="center" gap="6px" h="34px">
                                  <Spinner size="xs" color="#1a73e8" />
                                  <Text fontSize="11px" color="#7f8c9b">Loading beds…</Text>
                                </Flex>
                              ) : (
                                <Select
                                  placeholder="Select available ward bed..."
                                  value={!selectedRoom ? formData.service_ref_id : ""}
                                  fontSize="12px"
                                  h="34px"
                                  borderRadius="6px"
                                  borderColor="#d0d5dd"
                                  onChange={(e) => {
                                    const bedId = e.target.value;
                                    const selectedBed = wardBeds.find(
                                      (b) => b.bed_id?.toString() === bedId
                                    );
                                    if (selectedBed) {
                                      setSelectedRoom("");
                                      setRoomBeds([]);
                                      setFormData({
                                        ...formData,
                                        service_ref_id: bedId,
                                        service_name:
                                          selectedBed.bed_number || `Bed ${bedId}`,
                                      });
                                    }
                                  }}
                                >
                                  {wardBeds.map((bed) => (
                                    <option key={bed.bed_id} value={bed.bed_id}>
                                      {bed.bed_number}
                                    </option>
                                  ))}
                                </Select>
                              )}
                            </FormControl>
                          )}
                        </Grid>
                      </Box>
                    ) : formData.service_type === "meal" ? (
                      <FormControl isRequired>
                        <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                          Select Food / Meal Item
                        </FormLabel>
                        {loadingDietTypes ? (
                          <Flex align="center" gap="8px" h="36px" px="10px" bg="white" border="1px solid #d0d5dd" borderRadius="6px">
                            <Spinner size="xs" color="#1a73e8" />
                            <Text fontSize="12px" color="#7f8c9b">Loading meal items…</Text>
                          </Flex>
                        ) : (
                          <Select
                            placeholder="Choose meal item..."
                            value={formData.service_ref_id}
                            onChange={handleDietTypeSelect}
                            fontSize="12.5px"
                            h="36px"
                            borderRadius="6px"
                            borderColor="#d0d5dd"
                            bg="white"
                            _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                          >
                            {dietTypes.map((dietType) => (
                              <option
                                key={dietType.food_item_id}
                                value={dietType.food_item_id}
                              >
                                {dietType.item_name} (ID: #{dietType.food_item_id})
                              </option>
                            ))}
                          </Select>
                        )}
                      </FormControl>
                    ) : (
                      <FormControl isRequired>
                        <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                          Select{" "}
                          {serviceTypes.find((t) => t.value === formData.service_type)?.label ||
                            "Reference Item"}
                        </FormLabel>
                        {loadingRefItems ? (
                          <Flex align="center" gap="8px" h="36px" px="10px" bg="white" border="1px solid #d0d5dd" borderRadius="6px">
                            <Spinner size="xs" color="#1a73e8" />
                            <Text fontSize="12px" color="#7f8c9b">
                              Loading available items…
                            </Text>
                          </Flex>
                        ) : (
                          <Select
                            placeholder={`Select ${
                              serviceTypes.find((t) => t.value === formData.service_type)
                                ?.label || "item"
                            }...`}
                            value={formData.service_ref_id}
                            onChange={handleRefItemSelect}
                            fontSize="12.5px"
                            h="36px"
                            borderRadius="6px"
                            borderColor="#d0d5dd"
                            bg="white"
                            _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                          >
                            {refItems.map((item) => {
                              const itemId =
                                formData.service_type === "labtest"
                                  ? item.test_id
                                  : item.id;
                              return (
                                <option key={itemId} value={itemId}>
                                  {getRefItemDisplay(item)}
                                </option>
                              );
                            })}
                          </Select>
                        )}
                      </FormControl>
                    )}
                  </Box>
                )}

                {/* Selected Item Preview - Lab Test */}
                {selectedRefItem && formData.service_type === "labtest" && (
                  <Box
                    p="12px"
                    bg="#f0f7ff"
                    border="1px solid #bfdbfe"
                    borderRadius="6px"
                  >
                    <Flex justify="space-between" align="center" mb="6px">
                      <HStack spacing="6px">
                        <Icon as={FaFlask} color="#1a73e8" fontSize="12px" />
                        <Text fontSize="12px" fontWeight="600" color="#1e40af">
                          {selectedRefItem.test_name}
                        </Text>
                      </HStack>
                      <Badge colorScheme="blue" fontSize="10px" px="6px" py="1px" borderRadius="4px">
                        Test #{selectedRefItem.test_id}
                      </Badge>
                    </Flex>
                    {selectedRefItem.parameters && selectedRefItem.parameters.length > 0 && (
                      <Box pt="6px" borderTop="1px dashed #bfdbfe">
                        <Text fontSize="10.5px" fontWeight="600" color="#3b82f6" mb="4px">
                          Parameters:
                        </Text>
                        <Flex wrap="wrap" gap="4px">
                          {selectedRefItem.parameters.slice(0, 4).map((param, idx) => (
                            <Badge
                              key={idx}
                              bg="white"
                              border="1px solid #dbeafe"
                              color="#1d4ed8"
                              fontSize="10px"
                              fontWeight="500"
                              px="6px"
                              py="1px"
                              borderRadius="4px"
                            >
                              {param.name}
                            </Badge>
                          ))}
                          {selectedRefItem.parameters.length > 4 && (
                            <Text fontSize="10.5px" color="#60a5fa" alignSelf="center">
                              +{selectedRefItem.parameters.length - 4} more
                            </Text>
                          )}
                        </Flex>
                      </Box>
                    )}
                  </Box>
                )}

                {/* Selected Item Preview - Meal */}
                {selectedDietType && formData.service_type === "meal" && (
                  <Box
                    p="12px"
                    bg="#f0fdf4"
                    border="1px solid #bbf7d0"
                    borderRadius="6px"
                  >
                    <Flex justify="space-between" align="center" mb="6px">
                      <HStack spacing="6px">
                        <Icon as={FaUtensils} color="#16a34a" fontSize="12px" />
                        <Text fontSize="12px" fontWeight="600" color="#166534">
                          {selectedDietType.item_name}
                        </Text>
                      </HStack>
                      <HStack spacing="6px">
                        {selectedDietType.category && (
                          <Badge colorScheme="green" fontSize="10px" px="6px" py="1px" borderRadius="4px">
                            {selectedDietType.category}
                          </Badge>
                        )}
                        <Badge bg="#dcfce7" color="#15803d" fontSize="10px" px="6px" py="1px" borderRadius="4px">
                          #{selectedDietType.food_item_id}
                        </Badge>
                      </HStack>
                    </Flex>
                    {selectedDietType.calorie_range && (
                      <Text fontSize="11px" color="#15803d" mb="4px">
                        Calories: <b>{selectedDietType.calorie_range}</b>
                      </Text>
                    )}
                    {selectedDietType.description && (
                      <Text fontSize="11px" color="#475569">
                        {selectedDietType.description}
                      </Text>
                    )}
                  </Box>
                )}
              </VStack>
            </Box>

            {/* Section 2: Service Identity */}
            <Box
              p="16px"
              bg="#f8fafc"
              borderRadius="8px"
              border="1px solid #e2e8f0"
            >
              <Text
                fontSize="10px"
                fontWeight="600"
                color="#5f6b7a"
                textTransform="uppercase"
                letterSpacing="0.08em"
                mb="12px"
              >
                2. Billing Service Identity
              </Text>

              <Grid templateColumns={{ base: "1fr", sm: "3fr 1.2fr" }} gap="12px">
                <FormControl isRequired>
                  <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                    Service Name
                  </FormLabel>
                  <Input
                    value={formData.service_name}
                    onChange={(e) => handleInputChange("service_name", e.target.value)}
                    placeholder="Enter service name..."
                    fontSize="12.5px"
                    h="36px"
                    borderRadius="6px"
                    borderColor="#d0d5dd"
                    bg="white"
                    _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                  />
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                    Ref ID
                  </FormLabel>
                  <Input
                    readOnly
                    cursor="not-allowed"
                    value={formData.service_ref_id}
                    placeholder="ID"
                    fontSize="12.5px"
                    h="36px"
                    borderRadius="6px"
                    borderColor="#e8ecf1"
                    bg="#f1f5f9"
                    color="#475569"
                    fontWeight="600"
                  />
                </FormControl>
              </Grid>
            </Box>

            {/* Section 3: Pricing & Taxation */}
            <Box
              p="16px"
              bg="#f8fafc"
              borderRadius="8px"
              border="1px solid #e2e8f0"
            >
              <Text
                fontSize="10px"
                fontWeight="600"
                color="#5f6b7a"
                textTransform="uppercase"
                letterSpacing="0.08em"
                mb="12px"
              >
                3. Pricing & Applicable Tax
              </Text>

              <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr" }} gap="12px">
                <FormControl isRequired>
                  <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                    Price ({userCurrency})
                  </FormLabel>
                  <InputGroup>
                    <InputLeftAddon
                      h="36px"
                      fontSize="12px"
                      fontWeight="600"
                      bg="#f8fafc"
                      color="#475569"
                      borderColor="#d0d5dd"
                    >
                      {userCurrency}
                    </InputLeftAddon>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={formData.price}
                      onChange={(e) => handleInputChange("price", e.target.value)}
                      fontSize="12.5px"
                      h="36px"
                      borderRadius="0 6px 6px 0"
                      borderColor="#d0d5dd"
                      bg="white"
                      _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                    />
                  </InputGroup>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                    Tax Category (Optional)
                  </FormLabel>
                  {loadingTaxes ? (
                    <Flex align="center" gap="6px" h="36px" px="10px" bg="white" border="1px solid #d0d5dd" borderRadius="6px">
                      <Spinner size="xs" color="#1a73e8" />
                      <Text fontSize="12px" color="#7f8c9b">Loading taxes…</Text>
                    </Flex>
                  ) : (
                    <Select
                      placeholder="None (Exempt)"
                      value={formData.tax_id || ""}
                      onChange={(e) =>
                        handleInputChange(
                          "tax_id",
                          e.target.value ? parseInt(e.target.value) : null
                        )
                      }
                      fontSize="12.5px"
                      h="36px"
                      borderRadius="6px"
                      borderColor="#d0d5dd"
                      bg="white"
                      _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                    >
                      {taxes.map((tax) => (
                        <option key={tax.tax_id} value={tax.tax_id}>
                          {tax.tax_name} ({tax.tax_code}) - {tax.tax_percent}%
                        </option>
                      ))}
                    </Select>
                  )}
                </FormControl>
              </Grid>
            </Box>

            {/* Section 4: Validity & Active Status */}
            <Box
              p="16px"
              bg="#f8fafc"
              borderRadius="8px"
              border="1px solid #e2e8f0"
            >
              <Text
                fontSize="10px"
                fontWeight="600"
                color="#5f6b7a"
                textTransform="uppercase"
                letterSpacing="0.08em"
                mb="12px"
              >
                4. Validity & Availability
              </Text>

              <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr auto" }} gap="12px" alignItems="flex-end">
                <FormControl isRequired>
                  <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                    Valid From
                  </FormLabel>
                  <Input
                    type="date"
                    value={formData.valid_from}
                    onChange={(e) => handleInputChange("valid_from", e.target.value)}
                    fontSize="12.5px"
                    h="36px"
                    borderRadius="6px"
                    borderColor="#d0d5dd"
                    bg="white"
                    _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
                    Valid To (Optional)
                  </FormLabel>
                  <Input
                    type="date"
                    min={formData.valid_from || undefined}
                    value={formData.valid_to}
                    onChange={(e) => handleInputChange("valid_to", e.target.value)}
                    fontSize="12.5px"
                    h="36px"
                    borderRadius="6px"
                    borderColor="#d0d5dd"
                    bg="white"
                    _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                  />
                </FormControl>

                <Box
                  h="36px"
                  px="12px"
                  bg="white"
                  border="1px solid #d0d5dd"
                  borderRadius="6px"
                  display="flex"
                  alignItems="center"
                  gap="10px"
                  minW="120px"
                >
                  <Switch
                    size="sm"
                    colorScheme="blue"
                    isChecked={formData.is_active}
                    onChange={(e) => handleInputChange("is_active", e.target.checked)}
                  />
                  <Flex align="center" gap="5px">
                    <Box
                      w="6px"
                      h="6px"
                      borderRadius="50%"
                      bg={formData.is_active ? "#16a34a" : "#94a3b8"}
                    />
                    <Text
                      fontSize="11.5px"
                      fontWeight="500"
                      color={formData.is_active ? "#15803d" : "#64748b"}
                    >
                      {formData.is_active ? "Active" : "Inactive"}
                    </Text>
                  </Flex>
                </Box>
              </Grid>
            </Box>
          </VStack>
        </Box>

        {/* ── Modal Footer (Patients.jsx Style) ── */}
        <Flex
          px="24px"
          py="14px"
          borderTop="1px solid #e8ecf1"
          justify="space-between"
          align="center"
          bg="#fafbfc"
          flexShrink={0}
        >
          <Text fontSize="11px" color="#7f8c9b">
            Currency: <b style={{ color: "#2c3e50" }}>{userCurrency}</b> (Auth Context)
          </Text>

          <HStack spacing="10px">
            <Button
              variant="outline"
              onClick={onClose}
              size="sm"
              h="32px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              isDisabled={isSubmitting}
              _hover={{ bg: "#f5f7fa" }}
            >
              Cancel
            </Button>
            <Button
              bg="#1a73e8"
              color="white"
              size="sm"
              h="32px"
              px="18px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#1557b0" }}
              _active={{ bg: "#0d47a1" }}
              onClick={handleSubmit}
              isLoading={isSubmitting}
              leftIcon={
                mode === "create" ? (
                  <FaPlus fontSize="10px" />
                ) : (
                  <FaEdit fontSize="10px" />
                )
              }
              transition="background 0.1s"
            >
              {mode === "create" ? "Create Service" : "Save Changes"}
            </Button>
          </HStack>
        </Flex>
      </ModalContent>
    </Modal>
  );
};

export default ServiceMappingModal;