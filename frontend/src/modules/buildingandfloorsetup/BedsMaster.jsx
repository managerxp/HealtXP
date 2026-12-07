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
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Radio,
  RadioGroup,
  Accordion,
  AccordionItem,
  AccordionIcon,
  AccordionPanel,
  AccordionButton,
  Alert,
  AlertIcon,
  AlertDescription,
} from "@chakra-ui/react";
import { useState, useEffect } from "react";
import {
  bedMasterAPI,
  buildingMasterAPI,
  floorMasterAPI,
  wardMasterAPI,
  roomMasterAPI,
  assetMasterAPI,
} from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import useDebounce from "../../utils/helpers/debounce";

const BedsMaster = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const toast = useToast();

  const [loading, setLoading] = useState(false);
  const [bedsLoading, setBedsLoading] = useState(false);
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [wards, setWards] = useState([]);
  const [allWards, setAllWards] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [allRooms, setAllRooms] = useState([]);
  const [beds, setBeds] = useState(null);

  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedFloor, setSelectedFloor] = useState("");
  const [selectedWard, setSelectedWard] = useState("");
  const [bedLocation, setBedLocation] = useState("ward"); // 'ward' or 'room'
  const [selectedRoom, setSelectedRoom] = useState("");

  //loaders
  const [floorsLoader, setFloorsLoader] = useState(false);
  const [wardsLoader, setWardsLoader] = useState(false);
  const [roomsLoader, setRoomsLoader] = useState(false);

  // Form states
  const [bulkBedsForm, setBulkBedsForm] = useState({
    bed_type: "",
    start_number: 1,
    count: 1,
    status: "Available",
    description: "",
  });

  // Bed type options
  const bedTypes = [
    "Regular",
    "ICU",
    "Pediatric",
    "Maternity",
    "Orthopedic",
    "Cardiac",
    "Neuro",
    "Emergency",
    "Isolation",
    "VIP",
  ];

  // Status options
  const statusOptions = [
    "Available",
    "Occupied",
    "Maintenance",
    "Cleaning",
    "Reserved",
  ];

  // Fetch data on component mount
  useEffect(() => {
    fetchBuildings();
    fetchBeds();
    fetchAllWards();
    fetchAllRooms();
  }, []);

  // Fetch floors when building is selected
  useEffect(() => {
    if (selectedBuilding) {
      fetchFloorsByBuilding(selectedBuilding);
    } else {
      setFloors([]);
      setSelectedFloor("");
    }
  }, [selectedBuilding]);

  // Fetch wards when floor is selected
  useEffect(() => {
    if (selectedFloor) {
      fetchWardsByFloor(selectedFloor);
    } else {
      setWards([]);
      setSelectedWard("");
    }
  }, [selectedFloor]);

  // Fetch rooms when ward is selected
  useEffect(() => {
    if (selectedWard) {
      fetchRoomsByWard(selectedWard);
    } else {
      setRooms([]);
      setSelectedRoom("");
    }
  }, [selectedWard]);

  //fetching all buildings
  const fetchBuildings = async () => {
    try {
      setLoading(true);
      const response = await buildingMasterAPI.getAllBuildings(hospital_id);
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

  //fetch all wards
  const fetchAllWards = async () => {
    try {
      const resposne = await wardMasterAPI.getAllWards(hospital_id);
      setAllWards(resposne.data);
    } catch (error) {
      console.error(error);
    }
  };

  //fetch all rooms
  const fetchAllRooms = async () => {
    try {
      const resposne = await roomMasterAPI.getAllRooms(hospital_id);
      setAllRooms(resposne.data);
    } catch (error) {
      console.error(error);
    }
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

  // fetchWardsByFloor
  const fetchWardsByFloor = async (floorId) => {
    setWardsLoader(true);
    try {
      const response = await wardMasterAPI.getWardsByFloorId(floorId);
      setWards(response.data || []);
    } catch (error) {
      console.error("Error fetching wards:", error);
      setWards([]);
    } finally {
      setWardsLoader(false);
    }
  };

  //fetchRoomsByWard
  const fetchRoomsByWard = async (wardCode) => {
    // console.log(wardCode);

    setRoomsLoader(true);
    try {
      const response = await roomMasterAPI.getRoomsByWardCode(wardCode);
      // console.log(response.data);

      setRooms(response.data || []);
    } catch (error) {
      console.error("Error fetching rooms:", error);
      setRooms([]);
    } finally {
      setRoomsLoader(false);
    }
  };

  //fetchBeds from assets
  const fetchBeds = async () => {
    try {
      setBedsLoading(true);
      const response = await bedMasterAPI.getAllBedsFromAssets(hospital_id);
      // console.log(response.data);

      setBeds(response.data || null);
    } catch (error) {
      console.error("Error fetching beds:", error);
      toast({
        title: "Error loading beds",
        description: "Failed to load beds data",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setBedsLoading(false);
    }
  };

  const resetForms = () => {
    setSelectedBuilding("");
    setSelectedFloor("");
    setSelectedWard("");
    setBedLocation("ward");
    setSelectedRoom("");
    setBulkBedsForm({
      bed_type: "",
      start_number: 1,
      count: 1,
      status: "Available",
      description: "",
    });
  };

  //storing asset(bed) location in asset_location
  const handleSaveLocation = async (asset_id) => {
    setLoading(true);
    try {
      const payload = {
        asset_id: asset_id,
        building_id: selectedBuilding,
        floor_id: selectedFloor || null,
        ward_id:
          wards.find((w) => w.ward_code === selectedWard)?.ward_id || null,
        room_id: selectedRoom
          ? rooms.find((r) => r.room_code === selectedRoom)?.room_id
          : null,
        location_level: bedLocation.toUpperCase(),
        created_by: user.id,
      };

      // console.log(payload);
      const response = await assetMasterAPI.assignAssetLocation(
        asset_id,
        payload,
      );

      // console.log(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  //handleSaveLocationForAll Bulk caller (for each asset ID)
  const handleSaveLocationForAll = async (assetIds) => {
    setLoading(true);
    try {
      await Promise.all(assetIds.map((id) => handleSaveLocation(id)));

      // console.log("All asset locations assigned successfully");
    } catch (error) {
      console.error("Error assigning asset locations", error);
    } finally {
      setLoading(false);
    }
  };

  //handleBulkBedsSubmit
  const handleBulkBedsSubmit = async (e) => {
    e.preventDefault();

    if (
      !selectedWard ||
      !bulkBedsForm.bed_type ||
      !bulkBedsForm.start_number ||
      !bulkBedsForm.count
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

    if (bulkBedsForm.count < 0 || bulkBedsForm.count > beds.total_beds) {
      toast({
        title: "Validation Error",
        description: `Count must be between 1 and ${beds.total_beds}`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setLoading(true);

      const selectedAssets = beds.data
        .slice(0, bulkBedsForm.count)
        .map((b) => ({
          asset_id: b.asset_id,
          asset_code: b.asset_code,
        }));

      const bedsData = {
        hospital_id: hospital_id,
        ward_code: selectedWard,
        room_code: bedLocation === "room" ? selectedRoom : null,
        count: bulkBedsForm.count,
        bed_type: bulkBedsForm.bed_type,
        status: bulkBedsForm.status,
        description: bulkBedsForm.description,
        updated_by: user.id,
        selectedAssets: selectedAssets,
      };

      // console.log(assetIdsOfBeds);
      // console.log(bedsData);

      const response = await bedMasterAPI.createMultipleBeds(bedsData);

      // console.log(response.data);
      if (response.data.success) {
        await handleSaveLocationForAll(selectedAssets.map((a) => a.asset_id));
      }

      toast({
        title: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      resetForms();
      fetchBeds();
    } catch (error) {
      console.error("Error creating bulk beds:", error);
      toast({
        title: "Error creating beds",
        description: error.response?.data?.message || "Something went wrong",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  //loading
  if (loading || bedsLoading || roomsLoader) {
    return <OverlaySpinner text={"Loading..."} />;
  }

  return (
    <Box p={6} maxW="1400px" mx="auto">
      <Tabs variant="enclosed" colorScheme="blue">
        <TabList>
          <Tab fontWeight="semibold">Add Single/Multiple Beds</Tab>
          {/* <Tab fontWeight="semibold">Add Single Bed</Tab> */}
        </TabList>

        <TabPanels>
          {/* Add Multiple Beds Tab */}
          <TabPanel px={0}>
            <Card variant="outlined" boxShadow="md">
              <CardHeader
                bg="blue.50"
                borderBottom="1px"
                borderColor="gray.200"
              >
                <Heading size="md" color="blue.700">
                  Add Single / Multiple Beds
                </Heading>
                <Text color="gray.600" fontSize="sm" mt={1}>
                  Create multiple beds at once with sequential numbering
                </Text>
              </CardHeader>

              <CardBody p={6}>
                <form onSubmit={handleBulkBedsSubmit}>
                  <VStack spacing={6} align="stretch">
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
                            setSelectedFloor("");
                            setSelectedWard("");
                            setSelectedRoom("");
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

                    {/* Floor Selection - Only show if building is selected */}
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
                              value={selectedFloor}
                              onChange={(e) => {
                                setSelectedFloor(e.target.value);
                                setSelectedWard("");
                                setSelectedRoom("");
                              }}
                              placeholder="Select floor"
                              size="md"
                              bg="white"
                            >
                              {floors.map((floor) => (
                                <option
                                  key={floor.floor_id}
                                  value={floor.floor_id}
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
                    {selectedFloor && (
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
                              onChange={(e) => setSelectedWard(e.target.value)}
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

                    {/* Bed Location - Only show if ward is selected */}
                    {selectedWard && (
                      <FormControl>
                        <FormLabel fontWeight="medium" color="gray.700">
                          Bed Location
                        </FormLabel>
                        <RadioGroup
                          value={bedLocation}
                          onChange={setBedLocation}
                        >
                          <HStack spacing={6}>
                            <Radio value="ward">
                              Ward Level (No specific room)
                            </Radio>
                            <Radio value="room">Specific Room</Radio>
                          </HStack>
                        </RadioGroup>
                      </FormControl>
                    )}

                    {/* Room Selection - Only show if room location is selected */}
                    {selectedWard && bedLocation === "room" && (
                      <FormControl isRequired>
                        <FormLabel fontWeight="medium" color="gray.700">
                          Select Room
                        </FormLabel>
                        <Select
                          value={selectedRoom}
                          onChange={(e) => setSelectedRoom(e.target.value)}
                          placeholder="Select room"
                          size="md"
                          bg="white"
                        >
                          {rooms.map((room) => (
                            <option key={room.room_id} value={room.room_code}>
                              {room.room_name} ({room.room_code})
                            </option>
                          ))}
                        </Select>
                        {rooms.length === 0 && (
                          <Text color="orange.600" fontSize="sm" mt={1}>
                            No rooms available in this ward
                          </Text>
                        )}
                      </FormControl>
                    )}

                    {/* Bulk Bed Details - Only show if ward is selected */}
                    {selectedWard && (
                      <>
                        <Grid
                          templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                          gap={6}
                        >
                          {/* Start Number */}
                          {/* <FormControl isRequired>
                                                        <FormLabel fontWeight="medium" color="gray.700">
                                                            Start Bed Number
                                                        </FormLabel>
                                                        <NumberInput
                                                            min={1}
                                                            value={bulkBedsForm.start_number}
                                                            onChange={(value) => setBulkBedsForm(prev => ({
                                                                ...prev,
                                                                start_number: value
                                                            }))}
                                                        >
                                                            <NumberInputField bg="white" />
                                                            <NumberInputStepper>
                                                                <NumberIncrementStepper />
                                                                <NumberDecrementStepper />
                                                            </NumberInputStepper>
                                                        </NumberInput>
                                                    </FormControl> */}

                          {/* Number of Beds */}
                          <FormControl
                            isRequired
                            isDisabled={beds.total_beds < 1}
                          >
                            <FormLabel fontWeight="medium" color="gray.700">
                              Number of Beds
                            </FormLabel>
                            <NumberInput
                              min={1}
                              max={beds.total_beds}
                              value={
                                beds.total_beds > 0 ? bulkBedsForm.count : 0
                              }
                              onChange={(value) =>
                                setBulkBedsForm((prev) => ({
                                  ...prev,
                                  count: value,
                                }))
                              }
                            >
                              <NumberInputField bg="white" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                            {/* <Text fontSize="sm" color="gray.600" mt={1}>
                              {`Total Beds are ${beds.total_beds}`}
                            </Text> */}
                            <Alert status="info" borderRadius={8} mt={3}>
                              <AlertIcon />
                              <AlertDescription>
                                {`Available Beds are ${beds.total_beds}`}
                              </AlertDescription>
                            </Alert>
                          </FormControl>

                          {/* Bed Type */}
                          <FormControl isRequired>
                            <FormLabel fontWeight="medium" color="gray.700">
                              Bed Type
                            </FormLabel>
                            <Select
                              value={bulkBedsForm.bed_type}
                              onChange={(e) =>
                                setBulkBedsForm((prev) => ({
                                  ...prev,
                                  bed_type: e.target.value,
                                }))
                              }
                              placeholder="Select bed type"
                              size="md"
                              bg="white"
                            >
                              {bedTypes.map((type) => (
                                <option key={type} value={type}>
                                  {type}
                                </option>
                              ))}
                            </Select>
                          </FormControl>

                          {/* Status */}
                          <FormControl isRequired>
                            <FormLabel fontWeight="medium" color="gray.700">
                              Status
                            </FormLabel>
                            <Select
                              value={bulkBedsForm.status}
                              onChange={(e) =>
                                setBulkBedsForm((prev) => ({
                                  ...prev,
                                  status: e.target.value,
                                }))
                              }
                              size="md"
                              bg="white"
                            >
                              {statusOptions.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </Select>
                          </FormControl>
                        </Grid>

                        {/* Description */}
                        <FormControl>
                          <FormLabel fontWeight="medium" color="gray.700">
                            Description
                          </FormLabel>
                          <Textarea
                            value={bulkBedsForm.description}
                            onChange={(e) =>
                              setBulkBedsForm((prev) => ({
                                ...prev,
                                description: e.target.value,
                              }))
                            }
                            placeholder="Enter bed description"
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
                            onClick={resetForms}
                            size="md"
                          >
                            Reset
                          </Button>
                          <Button
                            isDisabled={bulkBedsForm.count > beds.total_beds}
                            type="submit"
                            colorScheme="blue"
                            isLoading={loading}
                            loadingText="Creating..."
                            size="md"
                          >
                            Create{" "}
                            {beds.total_beds > 0 ? bulkBedsForm.count : 0} Beds
                          </Button>
                        </HStack>
                      </>
                    )}
                  </VStack>
                </form>
              </CardBody>
            </Card>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Box>
  );
};

export default BedsMaster;
