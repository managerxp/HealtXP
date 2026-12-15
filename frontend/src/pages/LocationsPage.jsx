import { useState, useEffect } from "react";
import {
  Box,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Input,
  InputGroup,
  InputLeftElement,
  HStack,
  VStack,
  Text,
  Heading,
  useColorModeValue,
  IconButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Image,
  Flex,
  Select,
  Stat,
  StatLabel,
  StatNumber,
  StatGroup,
  Tooltip,
  useToast,
  Checkbox,
  ButtonGroup,
  Spinner,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  Icon,
  SimpleGrid,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  FormControl,
  FormLabel,
  RadioGroup,
  Stack,
  Radio,
  Divider,
  Alert,
  AlertIcon,
  TableContainer,
} from "@chakra-ui/react";
import {
  SearchIcon,
  DownloadIcon,
  ViewIcon,
  ChevronDownIcon,
  RepeatIcon,
  DeleteIcon,
  EditIcon,
  AddIcon,
} from "@chakra-ui/icons";
import {
  FaQrcode,
  FaDownload,
  FaFileDownload,
  FaPrint,
  FaMapMarkerAlt,
  FaDoorOpen,
  FaBed,
  FaBuilding,
} from "react-icons/fa";
import { saveAs } from "file-saver";
import axios from "axios";
import QRCode from "qrcode";
import JSZip from "jszip";
import {
  buildingMasterAPI,
  employeeAPI,
  floorMasterAPI,
  roomMasterAPI,
  wardMasterAPI,
  workLocationAPI,
} from "../utils/api";
import { useAuth } from "../context/AuthContext";

const LocationsPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || null;
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [selectedLocations, setSelectedLocations] = useState([]);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [qrCodeUrl, setQrCodeUrl] = useState("");

  const toast = useToast();
  const bgColor = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");

  //states for create location modal

  // State for location selection flow
  const {
    isOpen: isLocationModalOpen,
    onOpen: onLocationModalOpen,
    onClose: onLocationModalClose,
  } = useDisclosure();
  const [locationType, setLocationType] = useState("");
  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [selectedWard, setSelectedWard] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");

  // State for data
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [wards, setWards] = useState([]);
  const [rooms, setRooms] = useState([]);

  // State for loading
  const [loadingBuildings, setLoadingBuildings] = useState(false);
  const [loadingFloors, setLoadingFloors] = useState(false);
  const [loadingWards, setLoadingWards] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  //functionary details
  const initialState = {
    functionaryId: null,
    fromDate: "",
    toDate: "",
    fromTime: "",
    toTime: "",
  };

  const [functionaryData, setFunctionaryData] = useState(initialState);
  const [employees, setEmployees] = useState([]);

  const resetFunctionaryData = () => {
    setFunctionaryData(initialState);
  };

  const isLocationSelectionCompleted = () => {
    switch (locationType) {
      case "ward":
        return (
          selectedBuilding !== "" &&
          selectedFloor !== null &&
          selectedWard !== ""
        );

      case "ward_room":
        return (
          selectedBuilding !== "" &&
          selectedFloor !== null &&
          selectedWard !== "" &&
          selectedRoom !== ""
        );

      case "floor_room":
        return (
          selectedBuilding !== "" &&
          selectedFloor !== null &&
          selectedRoom !== ""
        );

      default:
        return false;
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFunctionaryData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  //getAll employees
  const fetchAllEmployees = async () => {
    try {
      const response = await employeeAPI.getAllEmployees(hospital_id);
      const formattedEmployees = response.data.employees.map((emp) => ({
        employee_id: emp.employee_id,
        employee_name: `${emp.first_name} ${emp.last_name}`,
      }));
      setEmployees(formattedEmployees);
    } catch (error) {
      console.error("Error fetching employees:", error);
    }
  };

  //functions for create location modal
  //fetchBuildings
  const fetchBuildings = async () => {
    setLoadingBuildings(true);
    try {
      const response = await buildingMasterAPI.getAllBuildings(hospital_id);
      setBuildings(response.data.buildings);
      //   console.log(response.data);
    } catch (error) {
      console.error("Error fetching buildings:", error);
    } finally {
      setLoadingBuildings(false);
    }
  };

  //   fetchFloors
  const fetchFloors = async (buildingId) => {
    setLoadingFloors(true);
    try {
      const response = await floorMasterAPI.getFloorsByBuildingId(buildingId);
      //   console.log(response.data);
      setFloors(response.data);
    } catch (error) {
      console.error("Error fetching floors:", error);
    } finally {
      setLoadingFloors(false);
    }
  };

  //   fetchWards by floor id
  const fetchWards = async (floorId) => {
    setLoadingWards(true);
    try {
      const response = await wardMasterAPI.getWardsByFloorId(floorId);
      setWards(response.data);
      //   console.log(response.data);
    } catch (error) {
      console.error("Error fetching wards:", error);
    } finally {
      setLoadingWards(false);
    }
  };

  //fetch rooms by ward_code
  const fetchRooms = async (wardCode) => {
    setLoadingRooms(true);
    try {
      const response = await roomMasterAPI.getRoomsByWardCode(wardCode);
      setRooms(response.data);
    } catch (error) {
      console.error("Error fetching rooms:", error);
    } finally {
      setLoadingRooms(false);
    }
  };

  //get rooms by floor caode and room_location = floor
  const fetchRoomsByFloorCode = async (floorCode) => {
    try {
      setLoading(true);
      const response = await roomMasterAPI.getRoomsByFloorCode(floorCode);
      setRooms(response.data);
    } catch (error) {
      console.error("Error fetching floor-level rooms:", error);
      toast({
        title: "Not Found.",
        description: `${error.response.data.message}`,
        status: "error",
        duration: 9000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  //handle location type change
  const handleLocationTypeChange = (value) => {
    setLocationType(value);

    setSelectedBuilding("");
    setSelectedFloor(null);
    setSelectedWard("");
    setSelectedRoom("");

    setFloors([]);
    setWards([]);
    setRooms([]);
  };

  // Handle building selection
  const handleBuildingSelect = (buildingId) => {
    setSelectedBuilding(buildingId);
    setSelectedFloor(null);
    setSelectedWard("");
    setSelectedRoom("");
    setFloors([]);
    setWards([]);
    setRooms([]);
    fetchFloors(buildingId);
  };

  // Handle floor selection
  const handleFloorSelect = (floorCodeAndId) => {
    setSelectedFloor(floorCodeAndId);
    setSelectedWard("");
    setSelectedRoom("");
    setWards([]);
    setRooms([]);
    if (locationType === "ward_room" || locationType === "ward") {
      fetchWards(floorCodeAndId.floorId);
    } else {
      fetchRoomsByFloorCode(floorCodeAndId.floorCode);
    }
  };

  // Handle ward selection
  const handleWardSelect = (wardCode) => {
    setSelectedWard(wardCode);
    setSelectedRoom("");
    setRooms([]);

    if (locationType === "ward_room") {
      fetchRooms(wardCode);
    }
  };

  // Handle room selection
  const handleRoomSelect = (roomCode) => {
    setSelectedRoom(roomCode);
  };

  // Get selected location display text
  const getSelectedLocationText = () => {
    const building = buildings.find(
      (b) => b.building_id === parseInt(selectedBuilding),
    );
    const floor = floors.find(
      (f) => f.floor_id === parseInt(selectedFloor.floorId),
    );
    const ward = wards.find((w) => w.ward_code === selectedWard);
    const room = rooms.find((r) => r.room_code === selectedRoom);

    let locationText = "";
    if (building) locationText += `${building.building_name}`;
    if (floor) locationText += ` → ${floor.floor_name}`;
    if (ward) locationText += ` → ${ward.ward_name}`;
    if (room && (locationType === "ward_room" || locationType === "floor_room"))
      locationText += ` → ${room.room_name}`;

    return locationText || "No location selected";
  };

  // Handle final location selection
  const handleConfirmLocation = async () => {
    setIsLoading(true);
    try {
      if (
        !functionaryData.functionaryId ||
        !functionaryData.fromDate ||
        !functionaryData.toDate ||
        !functionaryData.fromTime ||
        !functionaryData.toTime
      ) {
        toast({
          title: "Missing Required Fields",
          description: "Please fill all functionary details.",
          status: "warning",
          duration: 3000,
          isClosable: true,
        });

        return;
      }

      const selectedLocation = {
        location_type: locationType,
        building: buildings.find(
          (b) => b.building_id === parseInt(selectedBuilding),
        ),
        floor: floors.find(
          (f) => f.floor_id === parseInt(selectedFloor.floorId),
        ),
        ward: wards.find((w) => w.ward_code === selectedWard) || null,
        room: ["ward_room", "floor_room"].includes(locationType)
          ? rooms.find((r) => r.room_code === selectedRoom)
          : null,
        ...functionaryData,
      };
      // console.log("Selected Location:", selectedLocation);
      // console.log("Selected Location Text:", getSelectedLocationText());

      const response = await workLocationAPI.createWorkLocation({
        location_details: {
          ...selectedLocation,
          selectedLocationText: getSelectedLocationText(),
          hospital_id: hospital_id,
        },
      });
      // console.log("Create Location Response:", response.data);

      toast({
        status: "success",
        title: "Location Created",
        description:
          response?.data?.message || "Successfully created location.",
      });

      fetchLocations();
      onLocationModalClose();
      resetStates();
    } catch (error) {
      console.error(
        "Error Creating location:",
        error.response?.data || error.message,
      );
      toast({
        status: "error",
        title: "Error creating location",
        description:
          error.response?.data?.error || "An unexpected error occurred.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Check if all required fields are filled
  const isFormComplete = () => {
    const baseRequired = Boolean(
      locationType && selectedBuilding && selectedFloor,
    );
    return baseRequired;
  };

  // Reset all states when modal closes
  const resetStates = () => {
    setLocationType("");
    setSelectedBuilding("");
    setSelectedFloor(null);
    setSelectedWard("");
    setSelectedRoom("");
    setBuildings([]);
    setFloors([]);
    setWards([]);
    setRooms([]);
    //reset functionary details
    resetFunctionaryData();
  };

  useEffect(() => {
    if (isLocationModalOpen) {
      fetchBuildings();
      fetchAllEmployees();
    } else {
      resetStates();
    }
  }, [isLocationModalOpen]);

  useEffect(() => {
    fetchLocations();
  }, []);

  const fetchLocations = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/work-locations`,
        { params: { hospital_id } },
      );
      // console.log(response.data);
      setLocations(response.data.workLocations || []);
    } catch (error) {
      console.error(error);
      toast({
        title: "Error fetching locations",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const viewQRCode = async (location) => {
    try {
      setSelectedLocation(location);

      const qrValue = location.qr_code_value || location.location_uuid;

      const qrImage = await QRCode.toDataURL(qrValue, {
        width: 300,
        margin: 2,
      });

      setQrCodeUrl(qrImage);
      onOpen();
    } catch (error) {
      toast({
        title: "Error generating QR code",
        status: "error",
        duration: 3000,
      });
    }
  };

  const downloadSingleQR = async (location) => {
    try {
      const qrValue = location.qr_code_value || location.location_uuid;

      const qrDataUrl = await QRCode.toDataURL(qrValue, {
        width: 300,
        margin: 2,
      });

      const response = await fetch(qrDataUrl);
      const blob = await response.blob();

      saveAs(blob, `qr-${location.location_type}-${location.location_id}.png`);

      toast({
        title: "QR Code downloaded",
        status: "success",
        duration: 2000,
      });
    } catch (error) {
      toast({
        title: "Error downloading QR code",
        status: "error",
        duration: 3000,
      });
    }
  };

  const downloadBulkQR = async () => {
    const locationsToDownload =
      selectedLocations.length > 0
        ? locations.filter((loc) => selectedLocations.includes(loc.location_id))
        : locations;

    if (locationsToDownload.length === 0) {
      toast({
        title: "No locations selected",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    toast({
      title: `Preparing ${locationsToDownload.length} QR codes...`,
      status: "info",
      duration: 2000,
    });

    try {
      const zip = new JSZip();
      const qrFolder = zip.folder("qr-codes");

      await Promise.all(
        locationsToDownload.map(async (location) => {
          const qrValue = location.qr_code_value || location.location_uuid;

          const qrDataUrl = await QRCode.toDataURL(qrValue, {
            width: 300,
            margin: 2,
          });

          const response = await fetch(qrDataUrl);
          const blob = await response.blob();

          const fileName = `qr-${location.location_type}-${location.location_id}.png`;
          qrFolder.file(fileName, blob);
        }),
      );

      const content = await zip.generateAsync({ type: "blob" });
      saveAs(content, "all-location-qr-codes.zip");

      toast({
        title: "QR codes downloaded",
        description: `Successfully downloaded ${locationsToDownload.length} QR codes`,
        status: "success",
        duration: 3000,
      });
    } catch (error) {
      toast({
        title: "Error downloading QR codes",
        status: "error",
        duration: 3000,
      });
    }
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedLocations(locations.map((loc) => loc.location_id));
    } else {
      setSelectedLocations([]);
    }
  };

  const handleSelectLocation = (locationId) => {
    setSelectedLocations((prev) =>
      prev.includes(locationId)
        ? prev.filter((id) => id !== locationId)
        : [...prev, locationId],
    );
  };

  const filteredLocations = locations.filter((location) => {
    const matchesSearch =
      location.location_text
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      location.qr_code_value
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      location.ward_code?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType =
      filterType === "all" || location.location_type === filterType;
    return matchesSearch && matchesType;
  });

  const getLocationTypeBadge = (type) => {
    const colors = {
      ward: "green",
      ward_room: "blue",
      floor_room: "purple",
    };
    return (
      <Badge colorScheme={colors[type] || "gray"}>
        {type.replace("_", " ").toUpperCase()}
      </Badge>
    );
  };

  return (
    <Box p={2} bg={useColorModeValue("gray.50", "gray.900")} minH="100vh">
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Flex justify="space-between" align="center">
          <Box>
            <Heading size="lg" mb={2}>
              <Icon as={FaQrcode} mr={2} color="blue.500" />
              Work Locations
            </Heading>
            <Text color={useColorModeValue("gray.600", "gray.400")}>
              Manage locations and their QR codes
            </Text>
          </Box>
          <HStack spacing={3}>
            {/* <Button
              leftIcon={<RepeatIcon />}
              onClick={fetchLocations}
              isLoading={loading}
            >
              Refresh
            </Button> */}
            <Button
              leftIcon={<AddIcon />}
              onClick={() => onLocationModalOpen()}
              colorScheme="blue"
            >
              Add Location
            </Button>
          </HStack>
        </Flex>

        {/* Stats */}
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
          <Stat
            px={4}
            py={3}
            bg={bgColor}
            borderRadius="lg"
            borderWidth="1px"
            borderColor={borderColor}
          >
            <StatLabel>Total Locations</StatLabel>
            <StatNumber>{locations.length}</StatNumber>
          </Stat>
          <Stat
            px={4}
            py={3}
            bg={bgColor}
            borderRadius="lg"
            borderWidth="1px"
            borderColor={borderColor}
          >
            <StatLabel>Active Locations</StatLabel>
            <StatNumber>
              {locations.filter((l) => l.is_active).length}
            </StatNumber>
          </Stat>
          <Stat
            px={4}
            py={3}
            bg={bgColor}
            borderRadius="lg"
            borderWidth="1px"
            borderColor={borderColor}
          >
            <StatLabel>QR Enabled</StatLabel>
            <StatNumber>
              {locations.filter((l) => l.qr_enabled).length}
            </StatNumber>
          </Stat>
        </SimpleGrid>

        {/* Filters and Actions */}
        <Flex justify="space-between" align="center">
          <HStack spacing={4} flex={1}>
            <InputGroup maxW="300px">
              <InputLeftElement pointerEvents="none">
                <SearchIcon color="gray.300" />
              </InputLeftElement>
              <Input
                placeholder="Search locations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                bg={bgColor}
              />
            </InputGroup>
            <Select
              maxW="200px"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              bg={bgColor}
            >
              <option value="all">All Types</option>
              <option value="ward">Ward</option>
              <option value="ward_room">Ward Room</option>
              <option value="floor_room">Floor Room</option>
            </Select>
          </HStack>

          <HStack spacing={3}>
            <Button
              leftIcon={<FaFileDownload />}
              colorScheme="green"
              variant="outline"
              onClick={downloadBulkQR}
              isDisabled={locations.length === 0}
            >
              Download All QR
            </Button>
            <Menu>
              <MenuButton
                as={Button}
                rightIcon={<ChevronDownIcon />}
                colorScheme="blue"
                isDisabled={selectedLocations.length === 0}
              >
                Bulk Actions ({selectedLocations.length})
              </MenuButton>
              <MenuList>
                <MenuItem icon={<DownloadIcon />} onClick={downloadBulkQR}>
                  Download Selected QR Codes
                </MenuItem>
                {/* <MenuItem icon={<FaPrint />}>Print Selected QR Codes</MenuItem> */}
                {/* <MenuItem icon={<EditIcon />}>Enable QR for Selected</MenuItem> */}
                {/* <MenuItem icon={<DeleteIcon />} color="red.500">
                  Disable Selected
                </MenuItem> */}
              </MenuList>
            </Menu>
          </HStack>
        </Flex>

        {/* Locations Table */}
        <Box
          bg={bgColor}
          borderRadius="lg"
          borderWidth="1px"
          borderColor={borderColor}
        >
          <TableContainer>
            <Table variant="simple" size="md">
              <Thead bg={useColorModeValue("gray.50", "gray.700")}>
                <Tr>
                  <Th width="40px">
                    <Checkbox
                      isChecked={selectedLocations.length === locations.length}
                      isIndeterminate={
                        selectedLocations.length > 0 &&
                        selectedLocations.length < locations.length
                      }
                      onChange={handleSelectAll}
                    />
                  </Th>
                  <Th>Location ID</Th>
                  <Th>Type</Th>
                  <Th>Location Text</Th>
                  <Th>Functionary</Th>
                  {/* <Th>QR Code Value</Th> */}
                  <Th>Valid Thru</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {loading ? (
                  <Tr>
                    <Td colSpan={8} textAlign="center" py={10}>
                      <Spinner size="xl" />
                    </Td>
                  </Tr>
                ) : filteredLocations.length === 0 ? (
                  <Tr>
                    <Td colSpan={8} textAlign="center" py={10}>
                      <Text color="gray.500">No locations found</Text>
                    </Td>
                  </Tr>
                ) : (
                  filteredLocations.map((location) => (
                    <Tr key={location.location_id}>
                      <Td>
                        <Checkbox
                          isChecked={selectedLocations.includes(
                            location.location_id,
                          )}
                          onChange={() =>
                            handleSelectLocation(location.location_id)
                          }
                        />
                      </Td>
                      <Td>
                        <VStack align="start" spacing={0}>
                          <Text fontWeight="medium">
                            #{location.location_id}
                          </Text>
                          <Text fontSize="sm" color="gray.500">
                            {location.location_uuid?.substring(0, 8)}...
                          </Text>
                        </VStack>
                      </Td>
                      <Td>{getLocationTypeBadge(location.location_type)}</Td>
                      <Td>
                        <VStack align="start" spacing={0}>
                          <Text>{location.location_text}</Text>
                          <Text fontSize="sm" color="gray.500">
                            {location.ward_code &&
                              `Ward: ${location.ward_code}`}
                            {location.room_code &&
                              ` | Room: ${location.room_code}`}
                            {location.floor_code &&
                              ` | Floor: ${location.floor_code}`}
                          </Text>
                        </VStack>
                      </Td>
                      <Td>
                        {location.employee_name
                          ? `${location.employee_name} (${location.functionary_id})`
                          : "-"}
                      </Td>
                      {/* <Td>
                        <Badge
                          colorScheme={
                            location.qr_code_value ? "green" : "yellow"
                          }
                          fontSize="sm"
                          whiteSpace={"normal"}
                          wordBreak={"break-all"}
                          maxW="200px"
                          textAlign="left"
                          p={1}
                        >
                          {location.qr_code_value || "Not Set"}
                        </Badge>
                      </Td> */}
                      <Td>
                        {location.from_date && location.to_date ? (
                          <Text fontSize="sm">
                            {new Date(location.from_date).toLocaleDateString(
                              "en-IN",
                            )}{" "}
                            {location.from_time?.slice(0, 5)}
                            {" - "}
                            {new Date(location.to_date).toLocaleDateString(
                              "en-IN",
                            )}{" "}
                            {location.to_time?.slice(0, 5)}
                          </Text>
                        ) : (
                          "NA"
                        )}
                      </Td>
                      <Td>
                        <VStack spacing={2}>
                          <Badge
                            colorScheme={location.is_active ? "green" : "red"}
                          >
                            {location.is_active ? "Active" : "Inactive"}
                          </Badge>
                          {location.qr_enabled && (
                            <Badge colorScheme="blue">QR Enabled</Badge>
                          )}
                        </VStack>
                      </Td>
                      {/* <Td>
                      {qrImages[location.location_id] ? (
                        <Image
                          src={qrImages[location.location_id]}
                          alt="QR Code"
                          boxSize="50px"
                          objectFit="cover"
                          borderRadius="md"
                          cursor="pointer"
                          onClick={() => viewQRCode(location)}
                        />
                      ) : (
                        <Button
                          size="xs"
                          leftIcon={<FaQrcode />}
                          onClick={() =>
                            generateQRCode(
                              location.qr_code_value || location.location_uuid,
                              location.location_id,
                            )
                          }
                          isLoading={generatingQR[location.location_id]}
                          loadingText="Generating"
                        >
                          Generate
                        </Button>
                      )}
                    </Td> */}
                      <Td>
                        <VStack spacing={2}>
                          <Tooltip label="View QR Code">
                            <IconButton
                              icon={<ViewIcon />}
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                viewQRCode(location);
                              }}
                            />
                          </Tooltip>
                          <Tooltip label="Download QR">
                            <IconButton
                              icon={<DownloadIcon />}
                              size="sm"
                              variant="ghost"
                              onClick={() => downloadSingleQR(location)}
                              colorScheme="green"
                            />
                          </Tooltip>
                          {/* <Tooltip label="Edit">
                          <IconButton
                            icon={<EditIcon />}
                            size="sm"
                            variant="ghost"
                            colorScheme="blue"
                          />
                        </Tooltip> */}
                        </VStack>
                      </Td>
                    </Tr>
                  ))
                )}
              </Tbody>
            </Table>
          </TableContainer>
        </Box>

        {/* QR Code Preview Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="md">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              QR Code - {selectedLocation?.location_text}
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody pb={6}>
              <VStack spacing={4}>
                <Image
                  src={qrCodeUrl}
                  alt="QR Code"
                  boxSize="250px"
                  objectFit="contain"
                  mx="auto"
                />
                <Text fontSize="sm" color="gray.500">
                  Value:{" "}
                  {selectedLocation?.qr_code_value ||
                    selectedLocation?.location_uuid}
                </Text>
                <HStack spacing={3} w="100%">
                  <Button
                    leftIcon={<DownloadIcon />}
                    colorScheme="blue"
                    flex={1}
                    onClick={() => {
                      downloadSingleQR(selectedLocation);
                      onClose();
                    }}
                  >
                    Download
                  </Button>
                  <Button
                    leftIcon={<FaPrint />}
                    variant="outline"
                    flex={1}
                    onClick={() => {
                      // Print functionality
                      window.print();
                    }}
                  >
                    Print
                  </Button>
                </HStack>
              </VStack>
            </ModalBody>
          </ModalContent>
        </Modal>

        {/* Create Location Modal */}
        <Modal
          isOpen={isLocationModalOpen}
          onClose={onLocationModalClose}
          scrollBehavior="inside" // ✅ Key part
          motionPreset="slideInBottom" // optional
          size="xl"
          isCentered
        >
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              <Flex align="center">
                <Icon as={FaMapMarkerAlt} color="blue.500" mr={2} />
                Create Work Location
              </Flex>
            </ModalHeader>
            <ModalCloseButton
              onClick={() => {
                onLocationModalClose();
                resetStates();
              }}
            />

            <ModalBody
              p={0}
              overflowY="auto"
              maxH="80vh"
              onWheel={(e) => e.stopPropagation()}
            >
              <VStack spacing={6} align="stretch">
                <Tabs variant="enclosed">
                  {/* Tab Headings */}
                  <TabList>
                    <Tab>Create New Work Location</Tab>
                  </TabList>
                  <TabPanels>
                    {/* Tab used to add new work location */}
                    <TabPanel>
                      {/* Step 1: Location Type */}
                      <Box>
                        <FormControl isRequired>
                          <FormLabel fontWeight="semibold">
                            Step 1: Select Location Type
                          </FormLabel>
                          <RadioGroup
                            value={locationType}
                            onChange={handleLocationTypeChange}
                          >
                            <Stack direction="row" spacing={6}>
                              <Radio value="ward" colorScheme="blue">
                                <HStack>
                                  <Icon as={FaDoorOpen} />
                                  <Text>Ward</Text>
                                </HStack>
                              </Radio>
                              <Radio value="ward_room" colorScheme="green">
                                <HStack>
                                  <Icon as={FaBed} />
                                  <Text>Ward Room</Text>
                                </HStack>
                              </Radio>
                              <Radio value="floor_room" colorScheme="purple">
                                <HStack>
                                  <Icon as={FaBuilding} />
                                  <Text>Floor Room</Text>
                                </HStack>
                              </Radio>
                            </Stack>
                          </RadioGroup>
                        </FormControl>
                      </Box>

                      {locationType && (
                        <>
                          <Divider />

                          {/* Step 2: Building Selection */}
                          <Box>
                            <FormControl isRequired>
                              <FormLabel fontWeight="semibold">
                                Step 2: Select Building
                              </FormLabel>
                              {loadingBuildings ? (
                                <Flex align="center" gap={2}>
                                  <Spinner size="sm" />
                                  <Text>Loading buildings...</Text>
                                </Flex>
                              ) : (
                                <Select
                                  placeholder="Choose a building"
                                  value={selectedBuilding}
                                  onChange={(e) =>
                                    handleBuildingSelect(e.target.value)
                                  }
                                >
                                  {buildings.map((building) => (
                                    <option
                                      key={building.building_id}
                                      value={building.building_id}
                                    >
                                      {building.building_name} (
                                      {building.building_code})
                                    </option>
                                  ))}
                                </Select>
                              )}
                            </FormControl>
                          </Box>

                          {/* Step 3: Floor Selection */}
                          {selectedBuilding && (
                            <Box>
                              <FormControl isRequired>
                                <FormLabel fontWeight="semibold">
                                  Step 3: Select Floor
                                </FormLabel>
                                {loadingFloors ? (
                                  <Flex align="center" gap={2}>
                                    <Spinner size="sm" />
                                    <Text>Loading floors...</Text>
                                  </Flex>
                                ) : (
                                  <Select
                                    placeholder="Choose a floor"
                                    value={
                                      selectedFloor
                                        ? JSON.stringify(selectedFloor)
                                        : ""
                                    }
                                    onChange={(e) => {
                                      const floorCodeAndId = JSON.parse(
                                        e.target.value,
                                      );
                                      handleFloorSelect(floorCodeAndId);
                                    }}
                                  >
                                    {floors.map((floor) => (
                                      <option
                                        key={floor.floor_id}
                                        value={JSON.stringify({
                                          floorId: floor.floor_id,
                                          floorCode: floor.floor_code,
                                        })}
                                      >
                                        {floor.floor_name} ({floor.floor_code})
                                      </option>
                                    ))}
                                  </Select>
                                )}
                              </FormControl>
                            </Box>
                          )}

                          {/* Step 4: Ward Selection */}
                          {selectedFloor &&
                            (locationType === "ward_room" ||
                              locationType === "ward") && (
                              <Box>
                                <FormControl isRequired>
                                  <FormLabel fontWeight="semibold">
                                    Step 4: Select Ward
                                  </FormLabel>
                                  {loadingWards ? (
                                    <Flex align="center" gap={2}>
                                      <Spinner size="sm" />
                                      <Text>Loading wards...</Text>
                                    </Flex>
                                  ) : (
                                    <Select
                                      placeholder="Choose a ward"
                                      value={selectedWard}
                                      onChange={(e) => {
                                        handleWardSelect(e.target.value);
                                      }}
                                    >
                                      {wards.map((ward) => (
                                        <option
                                          key={ward.ward_code}
                                          value={ward.ward_code}
                                        >
                                          {ward.ward_name} ({ward.ward_code})
                                        </option>
                                      ))}
                                    </Select>
                                  )}
                                  {wards.length === 0 && (
                                    <Text
                                      color="orange.600"
                                      fontSize="sm"
                                      mt={1}
                                    >
                                      No wards available in this floor
                                    </Text>
                                  )}
                                </FormControl>
                              </Box>
                            )}

                          {/* Step 5: Room Selection (only if location type is room) */}
                          {((locationType === "ward_room" && selectedWard) ||
                            (locationType === "floor_room" &&
                              selectedFloor)) && (
                            <Box>
                              <FormControl isRequired>
                                <FormLabel fontWeight="semibold">
                                  {`${
                                    locationType === "ward_room"
                                      ? "Step 5"
                                      : "Step 4"
                                  }`}
                                  : Select Room
                                </FormLabel>
                                {loadingRooms ? (
                                  <Flex align="center" gap={2}>
                                    <Spinner size="sm" />
                                    <Text>Loading rooms...</Text>
                                  </Flex>
                                ) : (
                                  <Select
                                    placeholder="Choose a room"
                                    value={selectedRoom}
                                    onChange={(e) =>
                                      handleRoomSelect(e.target.value)
                                    }
                                  >
                                    {rooms.map((room) => (
                                      <option
                                        key={room.room_code}
                                        value={room.room_code}
                                      >
                                        {room.room_name} ({room.room_code})
                                      </option>
                                    ))}
                                  </Select>
                                )}
                                {rooms.length === 0 && (
                                  <Text color="orange.600" fontSize="sm" mt={1}>
                                    No floors available in this building
                                  </Text>
                                )}
                              </FormControl>
                            </Box>
                          )}

                          {/* Selected Location Preview */}
                          {selectedWard && (
                            <Alert status="info" borderRadius="md" mt={2}>
                              <AlertIcon />
                              <Box>
                                <Text fontWeight="medium">
                                  Selected Location:
                                </Text>
                                <Text fontSize="sm" mt={1}>
                                  {getSelectedLocationText()}
                                </Text>
                                <Badge colorScheme="blue" mt={1}>
                                  {locationType === "ward"
                                    ? "Ward Level"
                                    : "Room Level"}
                                </Badge>
                              </Box>
                            </Alert>
                          )}

                          {isLocationSelectionCompleted() && (
                            <Box
                              bg="white"
                              p={6}
                              rounded="lg"
                              shadow="sm"
                              borderWidth="1px"
                              mt={2}
                            >
                              <VStack spacing={5} align="stretch">
                                <SimpleGrid
                                  columns={{ base: 1, md: 2 }}
                                  spacing={5}
                                >
                                  {/* Functionary */}
                                  <FormControl isRequired>
                                    <FormLabel>Functionary</FormLabel>

                                    <Select
                                      placeholder="Select Employee"
                                      name="functionaryId"
                                      value={functionaryData.functionaryId}
                                      onChange={handleChange}
                                    >
                                      {employees.map((employee) => (
                                        <option
                                          key={employee.employee_id}
                                          value={employee.employee_id}
                                        >
                                          {employee.employee_name}
                                        </option>
                                      ))}
                                    </Select>
                                  </FormControl>

                                  {/* From Date */}
                                  <FormControl isRequired>
                                    <FormLabel>From Date</FormLabel>

                                    <Input
                                      size="md"
                                      type="date"
                                      name="fromDate"
                                      value={functionaryData.fromDate}
                                      onChange={handleChange}
                                    />
                                  </FormControl>

                                  {/* To Date */}
                                  <FormControl isRequired>
                                    <FormLabel>To Date</FormLabel>

                                    <Input
                                      size="md"
                                      type="date"
                                      name="toDate"
                                      value={functionaryData.toDate}
                                      onChange={handleChange}
                                    />
                                  </FormControl>

                                  {/* From Time */}
                                  <FormControl isRequired>
                                    <FormLabel>From Time</FormLabel>

                                    <Input
                                      placeholder="Select Date and Time"
                                      size="md"
                                      type="time"
                                      name="fromTime"
                                      value={functionaryData.fromTime}
                                      onChange={handleChange}
                                    />
                                  </FormControl>

                                  {/* To Time */}
                                  <FormControl isRequired>
                                    <FormLabel>To Time</FormLabel>

                                    <Input
                                      placeholder="Select Date and Time"
                                      size="md"
                                      type="time"
                                      name="toTime"
                                      value={functionaryData.toTime}
                                      onChange={handleChange}
                                    />
                                  </FormControl>
                                </SimpleGrid>
                              </VStack>
                            </Box>
                          )}
                        </>
                      )}

                      {/* buttons */}
                      <Flex justify="end">
                        <Box flex="column">
                          <HStack spacing={3} mt={5}>
                            <Button
                              variant="outline"
                              onClick={() => {
                                onLocationModalClose();
                                resetStates();
                              }}
                            >
                              Cancel
                            </Button>
                            <Button
                              colorScheme="blue"
                              onClick={handleConfirmLocation}
                              isDisabled={!isFormComplete()}
                              isLoading={isLoading}
                              loadingText="Creating..."
                            >
                              Create Work Location
                            </Button>
                          </HStack>
                        </Box>
                      </Flex>
                    </TabPanel>
                  </TabPanels>
                </Tabs>
              </VStack>
            </ModalBody>
          </ModalContent>
        </Modal>
      </VStack>
    </Box>
  );
};

export default LocationsPage;
