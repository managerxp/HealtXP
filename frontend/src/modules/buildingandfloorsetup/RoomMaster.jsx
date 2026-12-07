import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  VStack,
  HStack,
  useToast,
  Card,
  CardHeader,
  CardBody,
  Heading,
  Switch,
  Text,
  Grid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  IconButton,
  Stack,
  Spinner,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
  RadioGroup,
  Radio,
} from "@chakra-ui/react";
import { useState, useEffect, useRef } from "react";
import { EditIcon, DeleteIcon } from "@chakra-ui/icons";
import {
  buildingMasterAPI,
  floorMasterAPI,
  roomMasterAPI,
  wardMasterAPI,
} from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import { login } from "../../utils/auth";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";

const RoomsMaster = () => {
  const { user } = useAuth();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const cancelRef = useRef();

  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);

  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [selectedWard, setSelectedWard] = useState("");

  const [floorsLoader, setFloorsLoader] = useState(false);
  const [wardsLoader, setWardsLoader] = useState(false);

  const [allFloors, setAllFloors] = useState([]);
  const [allWards, setallWards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [wards, setWards] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [editingRoom, setEditingRoom] = useState(null);
  const [deleteRoomId, setDeleteRoomId] = useState(null);
  const [roomLocation, setRoomLocation] = useState("ward");
  const [formData, setFormData] = useState({
    room_name: "",
    room_code: "",
    ward_code: null,
    floor_code: "",
    room_type: "",
    room_location: "",
    capacity: "",
    status: "Active",
    description: "",
    updated_by: user?.id,
    ot_type: "General",
    operating_start_time: "",
    operating_end_time: "",
    is_24x7: false,
    turnaround_minutes: 30,
    operational_status: "Available",
  });
  const otTypeOptions = [
    "General",
    "Modular",
    "Cardiac",
    "Orthopedic",
    "Neuro",
    "Ophthalmic",
    "Gynec",
    "Septic",
    "Minor OT",
    "Emergency",
    "Hybrid",
  ];
  const otOperationalStatuses = [
    "Available",
    "In-Use",
    "Cleaning",
    "Maintenance",
    "Blocked",
  ];
  const [tabIndex, setTabIndex] = useState(0); // state to control active tab

  // Room type options
  const roomTypes = [
    "General",
    "Private",
    "Semi-Private",
    "ICU",
    "Operation Theater",
    "Emergency",
    "Consultation",
    "Examination",
    "Isolation",
    "Pediatric",
    "Maternity",
    "Bathroom",
    "Store"
  ];

  // Fetch wards and rooms on component mount
  useEffect(() => {
    fetchRooms();
    fetchBuildings();
  }, []);

  // Fetch floors when building is selected
  useEffect(() => {
    if (selectedBuilding) {
      fetchFloorsByBuilding(selectedBuilding);
    } else {
      setFloors([]);
      setSelectedFloor(null);
    }
  }, [selectedBuilding]);

  // Fetch wards when floor is selected
  useEffect(() => {
    if (selectedFloor && roomLocation === "ward") {
      fetchWardsByFloor(selectedFloor.floorId);
    } else {
      setWards([]);
      setSelectedWard("");
    }
  }, [selectedFloor, roomLocation]);

  useEffect(() => {
    if (allFloors.length === 0) {
      floorMasterAPI.getAllFloors().then((res) => setAllFloors(res.data));
    }

    if (allWards.length === 0) {
      wardMasterAPI.getAllWards().then((res) => setallWards(res.data));
    }
  }, []);

  //fetching all buildings
  const fetchBuildings = async () => {
    try {
      setLoading(true);
      const response = await buildingMasterAPI.getAllBuildings(user?.hospital_id);
      setBuildings(response.data.buildings || []);
    } catch (error) {
      console.error("Error fetching buildings:", error);
      toast({
        title: "Error loading data",
        description: "Failed to load buildings",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  //fetching all rooms
  const fetchRooms = async () => {
    try {
      setRoomsLoading(true);
      const response = await roomMasterAPI.getAllRooms(user?.hospital_id);
      setRooms(response.data || []);
        // console.log(response.data);
    } catch (error) {
      console.error("Error fetching rooms:", error);
      toast({
        title: "Error loading rooms",
        description: "Failed to load rooms data",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setRoomsLoading(false);
    }
  };

  // fetchWardsByFloor
  const fetchWardsByFloor = async (floorId) => {
    setWardsLoader(true);
    try {
      const response = await wardMasterAPI.getWardsByFloorId(floorId);
      //   console.log(response.data);

      setWards(response.data || []);
    } catch (error) {
      console.error("Error fetching wards:", error);
      setWards([]);
    } finally {
      setWardsLoader(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  //fetchFloorsByBuilding
  const fetchFloorsByBuilding = async (buildingId) => {
    setFloorsLoader(true);
    try {
      const response = await floorMasterAPI.getFloorsByBuildingId(buildingId);
      setFloors(response.data || []);
    } catch (error) {
      console.error("Error fetching floors:", error);
      setFloors([]);
    } finally {
      setFloorsLoader(false);
    }
  };

  //status change for active and inactive switch
  const handleStatusChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      status: e.target.checked ? "Active" : "Inactive",
    }));
  };

  //reset form
  const resetForm = () => {
    setFormData({
      room_name: "",
      room_code: "",
      ward_code: null,
      floor_code: "",
      room_type: "",
      room_location: "",
      capacity: "",
      status: "Active",
      description: "",
      updated_by: user?.id,
      ot_type: "General",
      operating_start_time: "",
      operating_end_time: "",
      is_24x7: false,
      turnaround_minutes: 30,
      operational_status: "Available",
    });
    setSelectedBuilding("");
    setSelectedFloor(null);
    setSelectedWard("");
    setEditingRoom(null);
  };

  //handle edit to set data to edit into form
  const handleEdit = (room) => {
    // console.log(room);
    setEditingRoom(room);
    setRoomLocation(room.room_location);

    // Find the floor object from the room's floor_code
    const matchedFloor = allFloors.find(
      (f) => f.floor_code === room.floor_code,
    );

    // Derive the building from that floor
    const matchedBuilding = matchedFloor
      ? buildings.find((b) => b.building_id === matchedFloor.building_id)
      : null;

    // Set independent state for selects
    if (matchedBuilding) {
      setSelectedBuilding(matchedBuilding.building_id);
    }

    if (matchedFloor) {
      setSelectedFloor({
        floorId: matchedFloor.floor_id,
        floorCode: matchedFloor.floor_code,
      });
    }

    setSelectedWard(room.ward_code ? room.ward_code : "");

    setFormData({
      room_name: room.room_name,
      room_code: room.room_code,
      room_type: room.room_type,
      floor_code: room.floor_code,
      ward_code: room.ward_code || null,
      capacity: room.capacity,
      status: room.status,
      description: room.description,
      updated_by: user?.id,
      ot_type: room.ot_type || "General",
      operating_start_time: room.operating_start_time || "",
      operating_end_time: room.operating_end_time || "",
      is_24x7: Boolean(room.is_24x7),
      turnaround_minutes: room.turnaround_minutes ?? 30,
      operational_status: room.operational_status || "Available",
    });
    setTabIndex(1);
  };

  //handleDeleteClick to open confirmation dialog
  const handleDeleteClick = (roomId) => {
    setDeleteRoomId(roomId);
    onOpen();
  };

  // handleDeleteConfirm function
  const handleDeleteConfirm = async () => {
    try {
      setLoading(true);
      await roomMasterAPI.deleteRoom(deleteRoomId);

      toast({
        title: "Room deleted successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      // Refresh rooms list
      fetchRooms();
      onClose();
    } catch (error) {
      console.error("Error deleting room:", error);
      toast({
        title: "Error deleting room",
        description: error.response?.data?.message || "Something went wrong",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
      setDeleteRoomId(null);
    }
  };

  //handle submit for both create and edit rooms
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validation
    if (
      !formData.room_name ||
      !formData.room_code ||
      !formData.floor_code ||
      !formData.room_type
    ) {
      toast({
        title: "Validation Error",
        description: "Please fill all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setLoading(true);
      if (editingRoom) {
        // Update existing room
        // console.log(formData);
        await roomMasterAPI.updateRoom(editingRoom.room_id, {...formData,room_location: roomLocation});
        toast({
          title: "Room updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        // Create new room
        await roomMasterAPI.addRoom({...formData,room_location: roomLocation});
        toast({
          title: "Room created successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      // Reset form and refresh data
      resetForm();
      fetchRooms();
    } catch (error) {
      console.error("Error saving room:", error);
      toast({
        title: `Error ${editingRoom ? "updating" : "creating"} room`,
        description: error.response?.data?.error || "Something went wrong",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <OverlaySpinner />;
  }

  return (
    <Box p={6} maxW="1400px" mx="auto">
      <Tabs
        index={tabIndex}
        onChange={(index) => setTabIndex(index)}
        variant="enclosed"
        colorScheme="blue"
      >
        <TabList>
          <Tab fontWeight="semibold">All Rooms</Tab>
          <Tab fontWeight="semibold">
            {editingRoom ? "Edit Room" : "Add New Room"}
          </Tab>
        </TabList>

        <TabPanels>
          {/* All Rooms Tab */}
          <TabPanel px={0}>
            <Card variant="outlined" boxShadow="md">
              <CardHeader
                bg="blue.50"
                borderBottom="1px"
                borderColor="gray.200"
              >
                <Heading size="md" color="blue.700">
                  All Rooms
                </Heading>
                <Text color="gray.600" fontSize="sm" mt={1}>
                  Manage hospital rooms
                </Text>
              </CardHeader>

              <CardBody p={0}>
                {roomsLoading ? (
                  <Stack
                    direction="row"
                    spacing={4}
                    align="center"
                    justify="center"
                    py={12}
                  >
                    <Spinner size="lg" color="blue.500" />
                    <Text color="gray.600">Loading rooms...</Text>
                  </Stack>
                ) : rooms.length === 0 ? (
                  <Text textAlign="center" py={8} color="gray.500">
                    No rooms found. Create your first room.
                  </Text>
                ) : (
                  <Box overflowX="auto">
                    <Table variant="simple" size="md">
                      <Thead bg="gray.50">
                        <Tr>
                          <Th>Room Code</Th>
                          <Th>Room Name</Th>
                          <Th>Floor Name</Th>
                          <Th>Ward</Th>
                          <Th>Room Type</Th>
                          <Th>Capacity</Th>
                          <Th>Status</Th>
                          <Th>Description</Th>
                          <Th textAlign="center">Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {rooms.map((room) => (
                          <Tr key={room.room_id} _hover={{ bg: "gray.50" }}>
                            <Td fontWeight="medium">{room.room_code}</Td>
                            <Td>{room.room_name}</Td>
                            <Td>{room.floor_name}</Td>
                            <Td>{room.room_location === "ward" ? room.ward_name : "-"}</Td>
                            <Td>
                              <VStack align="start" spacing={1}>
                                <Badge
                                  colorScheme={
                                    room.room_type === "Operation Theater"
                                      ? "teal"
                                      : "purple"
                                  }
                                  variant="subtle"
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                >
                                  {room.room_type}
                                </Badge>
                                {room.room_type === "Operation Theater" && (
                                  <Text fontSize="xs" color="gray.600">
                                    {room.ot_type || "General"} ·{" "}
                                    {room.is_24x7
                                      ? "24x7"
                                      : room.operating_start_time && room.operating_end_time
                                      ? `${room.operating_start_time} - ${room.operating_end_time}`
                                      : "Timings unset"}
                                  </Text>
                                )}
                              </VStack>
                            </Td>
                            <Td>{room.capacity}</Td>
                            <Td>
                              <Badge
                                colorScheme={
                                  room.status === "Active" ? "green" : "red"
                                }
                                variant="subtle"
                                borderRadius="full"
                                px={3}
                                py={1}
                              >
                                {room.status}
                              </Badge>
                            </Td>
                            <Td maxW="200px">
                              <Text
                                noOfLines={2}
                                title={room.description}
                                color="gray.600"
                              >
                                {room.description || "N/A"}
                              </Text>
                            </Td>
                            <Td>
                              <HStack spacing={2} justify="center">
                                <IconButton
                                  icon={<EditIcon />}
                                  colorScheme="blue"
                                  size="sm"
                                  onClick={() => handleEdit(room)}
                                  aria-label="Edit room"
                                />
                                <IconButton
                                  icon={<DeleteIcon />}
                                  colorScheme="red"
                                  size="sm"
                                  onClick={() =>
                                    handleDeleteClick(room.room_id)
                                  }
                                  aria-label="Delete room"
                                />
                              </HStack>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                )}
              </CardBody>
            </Card>
          </TabPanel>

          {/* Add/Edit Room Tab */}
          <TabPanel px={0}>
            <Card variant="outlined" boxShadow="md" id="form-section">
              <CardHeader
                bg="blue.50"
                borderBottom="1px"
                borderColor="gray.200"
              >
                <Heading size="md" color="blue.700">
                  {editingRoom ? "Edit Room" : "Add New Room"}
                </Heading>
                <Text color="gray.600" fontSize="sm" mt={1}>
                  {editingRoom
                    ? "Update room details"
                    : "Create new room details"}
                </Text>
              </CardHeader>

              <CardBody p={6}>
                <form onSubmit={handleSubmit}>
                  <VStack spacing={6} align="stretch">
                    <Grid
                      templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                      gap={6}
                    >
                      {/* radio buton to select room location(ward/ florr) */}
                      <FormControl>
                        <FormLabel fontWeight="medium" color="gray.700">
                          Select Room Location
                        </FormLabel>
                        <RadioGroup
                          value={roomLocation}
                          onChange={(value) => {
                            setRoomLocation(value);
                            setFormData((prev) => ({
                              ...prev,
                              room_location: value,
                            }));
                          }}
                        >
                          <HStack spacing={6}>
                            <Radio value="floor">Floor Level (No ward)</Radio>
                            <Radio value="ward">Specific Ward</Radio>
                          </HStack>
                        </RadioGroup>
                      </FormControl>

                      {/* Building Selection */}
                      <FormControl isRequired>
                        <FormLabel fontWeight="medium" color="gray.700">
                          Select Building
                        </FormLabel>
                        {loading === true ? (
                          <Spinner size="sm" />
                        ) : (
                          <Select
                            value={selectedBuilding}
                            onChange={(e) => {
                              setSelectedBuilding(e.target.value);
                              setSelectedFloor(null);
                              setSelectedWard("");
                              setFormData((prev) => ({
                                ...prev,
                                floor_code: "",
                                ward_code: null,
                              }));
                            }}
                            placeholder="Select building"
                            size="md"
                            bg="white"
                          >
                            {buildings.map((building) => (
                              <option
                                key={building.building_id}
                                value={building.building_id}
                              >
                                {building.building_name}
                              </option>
                            ))}
                          </Select>
                        )}
                      </FormControl>

                      {/* floor selection */}
                      {selectedBuilding && (
                        <FormControl isRequired>
                          <FormLabel fontWeight="medium" color="gray.700">
                            Select Floor
                          </FormLabel>
                          {floorsLoader === true ? (
                            <Spinner size="sm" />
                          ) : (
                            <>
                              <Select
                                value={JSON.stringify(selectedFloor)} // keep value consistent
                                onChange={(e) => {
                                  const value = JSON.parse(e.target.value);
                                  //   console.log(value);
                                  setSelectedFloor(value);
                                  setFormData((prev) => ({
                                    ...prev,
                                    floor_code: value.floorCode,
                                    ward_code: null,
                                  }));
                                }}
                                placeholder="Select floor"
                                size="md"
                                bg="white"
                              >
                                {floors.map((floor) => (
                                  <option
                                    key={floor.floor_id}
                                    // value={floor.floor_id}
                                    value={JSON.stringify({
                                      floorId: floor.floor_id,
                                      floorCode: floor.floor_code,
                                    })}
                                  >
                                    {floor.floor_name} ({floor.floor_code})
                                  </option>
                                ))}
                              </Select>
                              {floors.length === 0 && (
                                <Text color="orange.600" fontSize="sm" mt={1}>
                                  No floors available in this building
                                </Text>
                              )}
                            </>
                          )}
                        </FormControl>
                      )}

                      {/* Ward Selection - Only show if floor is selected */}
                      {selectedFloor && roomLocation === "ward" && (
                        <FormControl isRequired>
                          <FormLabel fontWeight="medium" color="gray.700">
                            Select Ward
                          </FormLabel>
                          {wardsLoader === true ? (
                            <Spinner size="md" />
                          ) : (
                            <>
                              <Select
                                value={selectedWard}
                                onChange={(e) => {
                                  setSelectedWard(e.target.value);
                                  setFormData((prev) => ({
                                    ...prev,
                                    ward_code: e.target.value,
                                  }));
                                }}
                                placeholder="Select ward"
                                size="md"
                                bg="white"
                              >
                                {wards.map((ward) => (
                                  <option
                                    key={ward.ward_id}
                                    value={ward.ward_code}
                                  >
                                    {ward.ward_name} ({ward.ward_code})
                                  </option>
                                ))}
                              </Select>
                              {wards.length === 0 && (
                                <Text color="orange.600" fontSize="sm" mt={1}>
                                  No wards available on this floor
                                </Text>
                              )}
                            </>
                          )}
                        </FormControl>
                      )}

                      {/* Room Name */}
                      <FormControl isRequired>
                        <FormLabel fontWeight="medium" color="gray.700">
                          Room Name
                        </FormLabel>
                        <Input
                          name="room_name"
                          value={formData.room_name}
                          onChange={handleInputChange}
                          placeholder="Enter room name"
                          size="md"
                          bg="white"
                        />
                      </FormControl>

                      {/* Room Code */}
                      <FormControl isRequired>
                        <FormLabel fontWeight="medium" color="gray.700">
                          Room Code
                        </FormLabel>
                        <Input
                          name="room_code"
                          value={formData.room_code}
                          onChange={handleInputChange}
                          placeholder="Enter room code"
                          size="md"
                          bg="white"
                        />
                      </FormControl>

                      {/* Room Type */}
                      <FormControl isRequired>
                        <FormLabel fontWeight="medium" color="gray.700">
                          Room Type
                        </FormLabel>
                        <Select
                          name="room_type"
                          value={formData.room_type}
                          onChange={handleInputChange}
                          placeholder="Select room type"
                          size="md"
                          bg="white"
                        >
                          {roomTypes.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </Select>
                      </FormControl>

                      {/* Capacity */}
                      <FormControl>
                        <FormLabel fontWeight="medium" color="gray.700">
                          Capacity
                        </FormLabel>
                        <Input
                          name="capacity"
                          type="number"
                          value={formData.capacity}
                          onChange={handleInputChange}
                          placeholder="Enter capacity"
                          size="md"
                          bg="white"
                          min="0"
                        />
                      </FormControl>

                      {/* Status */}
                      <FormControl>
                        <FormLabel fontWeight="medium" color="gray.700">
                          Status
                        </FormLabel>
                        <HStack spacing={4}>
                          <Switch
                            isChecked={formData.status === "Active"}
                            onChange={handleStatusChange}
                            colorScheme="green"
                            size="lg"
                          />
                          <Text
                            color={
                              formData.status === "Active"
                                ? "green.600"
                                : "red.600"
                            }
                            fontWeight="medium"
                          >
                            {formData.status}
                          </Text>
                        </HStack>
                      </FormControl>
                    </Grid>

                    {/* Operation Theater Extension Configuration (Shown only when Room Type = Operation Theater) */}
                    {formData.room_type === "Operation Theater" && (
                      <Box
                        p={5}
                        bg="teal.50"
                        border="1px solid"
                        borderColor="teal.200"
                        borderRadius="lg"
                      >
                        <Heading size="sm" color="teal.800" mb={1}>
                          Operation Theater Configuration
                        </Heading>
                        <Text fontSize="xs" color="teal.700" mb={4}>
                          Automatically synchronizes this room with the Operation Data Dashboard without creating duplicate room records.
                        </Text>

                        <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={5}>
                          <FormControl isRequired>
                            <FormLabel fontWeight="medium" color="gray.700" fontSize="sm">
                              OT Type
                            </FormLabel>
                            <Select
                              name="ot_type"
                              value={formData.ot_type}
                              onChange={handleInputChange}
                              bg="white"
                              size="md"
                            >
                              {otTypeOptions.map((type) => (
                                <option key={type} value={type}>
                                  {type}
                                </option>
                              ))}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontWeight="medium" color="gray.700" fontSize="sm">
                              Operational Status
                            </FormLabel>
                            <Select
                              name="operational_status"
                              value={formData.operational_status}
                              onChange={handleInputChange}
                              bg="white"
                              size="md"
                            >
                              {otOperationalStatuses.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontWeight="medium" color="gray.700" fontSize="sm">
                              Operating Schedule Mode
                            </FormLabel>
                            <HStack spacing={3} bg="white" p={2.5} borderRadius="md" border="1px solid" borderColor="gray.200">
                              <Switch
                                name="is_24x7"
                                isChecked={formData.is_24x7}
                                onChange={handleInputChange}
                                colorScheme="teal"
                              />
                              <Text fontSize="sm" fontWeight="medium">
                                {formData.is_24x7 ? "24x7 Emergency Availability" : "Configured Shift Timings"}
                              </Text>
                            </HStack>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontWeight="medium" color="gray.700" fontSize="sm">
                              Turnaround / Cleaning Buffer (Mins)
                            </FormLabel>
                            <Input
                              name="turnaround_minutes"
                              type="number"
                              min="0"
                              step="5"
                              value={formData.turnaround_minutes}
                              onChange={handleInputChange}
                              bg="white"
                              size="md"
                            />
                          </FormControl>

                          {!formData.is_24x7 && (
                            <>
                              <FormControl>
                                <FormLabel fontWeight="medium" color="gray.700" fontSize="sm">
                                  Opening Time
                                </FormLabel>
                                <Input
                                  name="operating_start_time"
                                  type="time"
                                  value={formData.operating_start_time}
                                  onChange={handleInputChange}
                                  bg="white"
                                  size="md"
                                />
                              </FormControl>

                              <FormControl>
                                <FormLabel fontWeight="medium" color="gray.700" fontSize="sm">
                                  Closing Time
                                </FormLabel>
                                <Input
                                  name="operating_end_time"
                                  type="time"
                                  value={formData.operating_end_time}
                                  onChange={handleInputChange}
                                  bg="white"
                                  size="md"
                                />
                              </FormControl>
                            </>
                          )}
                        </Grid>
                      </Box>
                    )}

                    {/* Description - Full width */}
                    <FormControl>
                      <FormLabel fontWeight="medium" color="gray.700">
                        Description
                      </FormLabel>
                      <Textarea
                        name="description"
                        value={formData.description}
                        onChange={handleInputChange}
                        placeholder="Enter room description"
                        size="md"
                        bg="white"
                        rows={3}
                      />
                    </FormControl>

                    {/* Action Buttons */}
                    <HStack spacing={4} justify="flex-end" pt={4}>
                      <Button
                        type="button"
                        variant="outline"
                        colorScheme="gray"
                        onClick={resetForm}
                        size="md"
                        width={{ base: "100%", md: "auto" }}
                      >
                        {editingRoom ? "Cancel Edit" : "Reset"}
                      </Button>
                      <Button
                        type="submit"
                        colorScheme="blue"
                        isLoading={loading}
                        loadingText={
                          editingRoom ? "Updating..." : "Creating..."
                        }
                        size="md"
                        width={{ base: "100%", md: "auto" }}
                      >
                        {editingRoom ? "Update Room" : "Create Room"}
                      </Button>
                    </HStack>
                  </VStack>
                </form>
              </CardBody>
            </Card>
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        isOpen={isOpen}
        leastDestructiveRef={cancelRef}
        onClose={onClose}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Delete Room
            </AlertDialogHeader>

            <AlertDialogBody>
              Are you sure you want to delete this room? This action cannot be
              undone.
            </AlertDialogBody>

            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onClose}>
                Cancel
              </Button>
              <Button
                colorScheme="red"
                onClick={handleDeleteConfirm}
                ml={3}
                isLoading={loading}
              >
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default RoomsMaster;
