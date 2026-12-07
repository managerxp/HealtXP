// components/WorkLocationModal.jsx
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Button,
  VStack,
  HStack,
  Text,
  FormControl,
  FormLabel,
  RadioGroup,
  Radio,
  Stack,
  Select,
  Box,
  Badge,
  Divider,
  Alert,
  AlertIcon,
  Spinner,
  Flex,
  Icon,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  useToast,
} from "@chakra-ui/react";
import { useState, useEffect, useMemo } from "react";
import {
  FaBuilding,
  FaLayerGroup,
  FaDoorOpen,
  FaBed,
  FaMapMarkerAlt,
} from "react-icons/fa";
import {
  buildingMasterAPI,
  employeeAPI,
  floorMasterAPI,
  roomMasterAPI,
  shiftsAPI,
  wardMasterAPI,
} from "../../utils/api";
import PreviousWorkLocations from "../PreviousWorkLocations/PreviousWorkLocations";
import { useAuth } from "../../context/AuthContext";

const WorkLocationModal = ({
  isOpen,
  onClose,
  selectedLocationId,
  onPrevLocationSelect,
  setSelectedPrevLocationId,
  from,
}) => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  // State for location selection flow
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

  //previously assigned work locations
  const [previousWorkLocations, setPreviousWorkLocations] = useState([]);
  const [prevLocLoading, setPrevLocLoading] = useState(false);
  const [selectedTab, setSelectedTab] = useState(0);
  const [loading, setLoading] = useState(false);

  const [employees, setEmployees] = useState([]);
  const [selectedEmp, setSelectedEmp] = useState(null);

  const toast = useToast();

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
  };

  // Fetch buildings on modal open
  useEffect(() => {
    if (isOpen) {
      // fetchBuildings();
      getAllWorkLocations();
      getAllEmployees();
    } else {
      resetStates();
    }
  }, [isOpen]);

  //get all employees
  const getAllEmployees = async () => {
    setLoading(true);
    try {
      const [employees] = await Promise.all([employeeAPI.getAllEmployees(hospital_id)]);

      const formattedEmployees = employees.data.employees.map((emp) => ({
        value: emp.employee_id,
        label: `${emp.first_name} ${emp.last_name} (${emp.department})`,
        rawData: emp,
      }));
      setEmployees(formattedEmployees);
    } catch (err) {
      showToast(
        "Failed to load assignment data",
        err?.response?.data?.error || "Please try again later",
        "error",
      );
    } finally {
      setLoading(false);
    }
  };

  //get all work_locations
  const getAllWorkLocations = async () => {
    try {
      setPrevLocLoading(true);
      const response = await shiftsAPI.getAllWorkLocations(hospital_id);
      // console.log(response.data.workLocations);
      setPreviousWorkLocations(response.data.workLocations);
    } catch (error) {
      console.error(error);
    } finally {
      setPrevLocLoading(false);
    }
  };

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

  // Handle final location selection
  const handleConfirmLocation = () => {
    const selectedLocation = {
      location_type: locationType,
      building: buildings.find(
        (b) => b.building_id === parseInt(selectedBuilding),
      ),
      floor: floors.find((f) => f.floor_id === parseInt(selectedFloor.floorId)),
      ward: wards.find((w) => w.ward_code === selectedWard) || null,
      room: ["ward_room", "floor_room"].includes(locationType)
        ? rooms.find((r) => r.room_code === selectedRoom)
        : null,
    };

    onLocationSelect({
      ...selectedLocation,
      selectedLocationText: getSelectedLocationText(),
    });
    onClose();
    resetStates();
  };

  // Check if all required fields are filled
  const isFormComplete = () => {
    const baseRequired = Boolean(
      locationType && selectedBuilding && selectedFloor,
    );
    return baseRequired;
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

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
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
            Assign Work Location
          </Flex>
        </ModalHeader>
        <ModalCloseButton />

        <ModalBody
          p={0}
          overflowY="auto"
          maxH="80vh"
          onWheel={(e) => e.stopPropagation()}
        >
          <VStack spacing={6} align="stretch">
            <Tabs
              variant="enclosed"
              onChange={(index) => {
                setSelectedTab(index);
                setSelectedPrevLocationId(null);
              }}
            >
              {/* Tab Headings */}
              <TabList>
                <Tab>Select Work Location</Tab>
                {/* <Tab>Assign New Work Location</Tab> */}
              </TabList>
              <TabPanels>
                {/* Tab useed to show Previous work_locations */}
                {from !== "work_location_page" && (
                  <TabPanel>
                    <PreviousWorkLocations
                      workLocations={previousWorkLocations}
                      isLoading={prevLocLoading}
                      onPrevLocationSelect={onPrevLocationSelect}
                      selectedLocationId={selectedLocationId}
                    />

                    {/* buttons */}
                    <Flex justify="end">
                      <Box flex="column">
                        <HStack spacing={3} mt={5}>
                          <Button
                            variant="outline"
                            onClick={() => {
                              onClose();
                              setSelectedPrevLocationId(null);
                            }}
                          >
                            Cancel
                          </Button>
                          <Button
                            colorScheme="blue"
                            onClick={() => {
                              onClose();
                            }}
                            isDisabled={!selectedLocationId}
                            loadingText="Assigning..."
                          >
                            Assignn Work Location
                          </Button>
                        </HStack>
                      </Box>
                    </Flex>
                  </TabPanel>
                )}

                {/* Tab used to add new work location */}
                {/* <TabPanel> */}
                {/* <Box>
                    <FormControl isRequired>
                      <FormLabel fontWeight="semibold">
                        Step 1: Select Location Type
                      </FormLabel>
                      <RadioGroup
                        value={locationType}
                        onChange={setLocationType}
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
                  </Box> */}

                {/* {locationType && ( */}
                <>
                  {/* <Divider /> */}

                  {/* Step 2: Building Selection */}
                  {/* <Box>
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
                      </Box> */}

                  {/* Step 3: Floor Selection */}
                  {/* {selectedBuilding && (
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
                                    e.target.value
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
                      )} */}

                  {/* Step 4: Ward Selection */}
                  {/* {(selectedFloor && (locationType === "ward_room"||locationType==="ward")) && (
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
                              <Text color="orange.600" fontSize="sm" mt={1}>
                                No wards available in this floor
                              </Text>
                            )}
                          </FormControl>
                        </Box>
                      )} */}

                  {/* Step 5: Room Selection (only if location type is room) */}
                  {/* {((locationType === "ward_room" && selectedWard) ||
                        (locationType === "floor_room" && selectedFloor)) && (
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
                      )} */}

                  {from === "work_location_page" && (
                    <FormControl isRequired>
                      <FormLabel fontWeight="medium" color="gray.700">
                        Employee
                      </FormLabel>
                      <Select
                        value={selectedEmp}
                        onChange={(e) => setSelectedEmp(e.target.value)}
                        placeholder="Select Employee"
                        bg="white"
                        borderColor="gray.300"
                        focusBorderColor="blue.500"
                      >
                        {employees.map((employee) => (
                          <option key={employee.value} value={employee.value}>
                            {employee.label}
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  {/* Selected Location Preview */}
                  {/* {selectedWard && (
                        <Alert status="info" borderRadius="md" mt={2}>
                          <AlertIcon />
                          <Box>
                            <Text fontWeight="medium">Selected Location:</Text>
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
                      )} */}
                </>
                {/* )} */}
                {/* buttons */}
                {/* <Flex justify="end">
                    <Box flex="column">
                      <HStack spacing={3} mt={5}>
                        <Button variant="outline" onClick={onClose}>
                          Cancel
                        </Button>
                        <Button
                          colorScheme="blue"
                          onClick={handleConfirmLocation}
                          isDisabled={!isFormComplete()}
                          isLoading={isLoading}
                          loadingText="Assigning..."
                        >
                          Assign Work Location
                        </Button>
                      </HStack>
                    </Box>
                  </Flex> */}
                {/* </TabPanel> */}
              </TabPanels>
            </Tabs>
          </VStack>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default WorkLocationModal;
