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
  useDisclosure,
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
  SimpleGrid,
  Flex,
  Icon,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { bedMasterAPI } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import { EditIcon, DeleteIcon } from "@chakra-ui/icons";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
// import { Building, Floor, DoorOpen, Bed, Edit2, Trash2 } from 'lucide-react';
// or using react-icons:
import {
  FaBuilding,
  FaLayerGroup,
  FaDoorOpen,
  FaBed,
  FaEdit,
  FaTrash,
} from "react-icons/fa";
import { Check, Edit2, Trash2, X } from "lucide-react";
import BedLayout from "../../components/BedLayout/BedLayout";
import BedDetailsModal from "../../components/BedDetailsModal/BedDetailsModal";

function ManageBeds() {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const cancelRef = useRef();
  const [bedsHirearchy, setBedsHirearchy] = useState([]);
  const [bedsHierarchyLoader, setBedsHierarchyLoader] = useState(false);
  const [bedsLoading, setBedsLoading] = useState(false);
  const [beds, setBeds] = useState([]);
  const [deleteBedId, setDeleteBedId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editingBed, setEditingBed] = useState(null);
  const [selectedBed, setSelectedBed] = useState(null);
  const [locationInfo, setLocationInfo] = useState(null);

  useEffect(() => {
    fetchBedsHierarchy();
    // fetchBeds();
  }, []);

  //fetch beds hierarchy
  const fetchBedsHierarchy = async () => {
    setBedsHierarchyLoader(true);
    try {
      const response = await bedMasterAPI.getBedsHierarchy(hospital_id);
      setBedsHirearchy(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setBedsHierarchyLoader(false);
    }
  };

  //fetchBeds
  const fetchBeds = async () => {
    try {
      setBedsLoading(true);
      const response = await bedMasterAPI.getAllBeds(hospital_id);
      setBeds(response.data || []);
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

  // edit start
  const handleEditStart = (bed) => {
    // console.log(bed);
    setEditingBed({
      bedId: bed.bed_id,
      editingData: { ...bed },
    });
  };

  //handle edit change
  const handleEditChange = (field, value) => {
    setEditingBed((prev) => ({
      ...prev,
      editingData: {
        ...prev.editingData,
        [field]: value,
      },
    }));
  };

  //cancel edit
  const handleCancelEdit = () => {
    setEditingBed(null);
  };

  //save edited bed
  const handleSave = async (bedId) => {
    try {
      setLoading(true);
    //   console.log(editingBed);

      const response = await bedMasterAPI.updateBed(bedId, {
        ...editingBed?.editingData,
        updated_by: user.id,
      });
    //   console.log(response.data);
      toast({
        title: "Success",
        description: "Bed updated successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      setSelectedBed(prev=> ({
        ...prev,
        ...response.data.bed
      }));
    //   setLocationInfo(null);
      fetchBedsHierarchy();
    } catch (error) {
      console.error(error);
      toast({
        title: "",
        description: `${error.response.data.message}`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
      setEditingBed(null);
    }
  };

  const handleDeleteClick = (bedId) => {
    setDeleteBedId(bedId);
    onOpen();
  };

  const handleDeleteConfirm = async () => {
    try {
      setLoading(true);
      const response = await bedMasterAPI.deleteBed(deleteBedId);

      toast({
        title: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      fetchBedsHierarchy();
      onClose();
    } catch (error) {
      console.error("Error deleting bed:", error);
      toast({
        title: "Error deleting bed",
        description: error.response?.data?.message || "Something went wrong",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
      setDeleteBedId(null);
    }
  };

  // const getWardName = (ward_code) => {
  //     const ward = allWards.find(w => w.ward_code === ward_code);
  //     return ward ? `${ward.ward_name} (${ward.ward_code})` : 'N/A';
  // };

  // const getRoomName = (roomCode) => {
  //     const room = allRooms.find(r => r.room_code === roomCode);
  //     return room ? `${room.room_name} (${room.room_code})` : 'N/A';
  // };

  const getStatusColor = (status) => {
    const colors = {
      Available: "green",
      Occupied: "red",
      Maintenance: "orange",
      Cleaning: "blue",
      Reserved: "purple",
    };
    return colors[status] || "gray";
  };

  //loading
  if (loading) {
    return <OverlaySpinner text={"Loading..."} />;
  }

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

  return (
    <Box>
      <Card variant="outlined" boxShadow="lg" borderRadius="xl">
        <CardHeader
          bg="linear-gradient(135deg, #3182CE 0%, #2C5AA0 100%)"
          borderBottom="1px"
          borderColor="blue.200"
          py={6}
        >
          <Heading size="md" color="white" mb={2}>
            Hospital Bed Management
          </Heading>
          <Text color="blue.100" fontSize="md">
            View beds by building, floor, and ward hierarchy
          </Text>
        </CardHeader>

        <CardBody p={0}>
          {bedsHierarchyLoader ? (
            <Stack
              direction="row"
              spacing={4}
              align="center"
              justify="center"
              py={16}
            >
              <Spinner size="xl" color="blue.500" thickness="3px" />
              <Text color="gray.600" fontSize="lg">
                Loading hospital structure...
              </Text>
            </Stack>
          ) : bedsHirearchy.length === 0 ? (
            <Box textAlign="center" py={12}>
              <Icon as={FaBuilding} w={12} h={12} color="gray.300" mb={4} />
              <Text color="gray.500" fontSize="lg">
                No hospital structure found.
              </Text>
            </Box>
          ) : (
            <Box>
              {bedsHirearchy.map((building) => (
                <Accordion
                  key={building.building_id}
                  allowMultiple
                  defaultIndex={[]}
                >
                  <AccordionItem border="none" mb={6}>
                    {/* building */}
                    <AccordionButton
                      bg="white"
                      p={6}
                      border="2px solid"
                      borderColor="gray.100"
                      borderRadius="lg"
                      _hover={{
                        bg: "blue.50",
                        borderColor: "blue.200",
                        transform: "translateY(-2px)",
                        boxShadow: "lg",
                      }}
                      transition="all 0.2s"
                    >
                      <Box flex="1" textAlign="left">
                        <Flex align="center" mb={2}>
                          <Icon
                            as={FaBuilding}
                            w={4}
                            h={4}
                            color="blue.500"
                            mr={3}
                          />
                          <Heading size="sm" color="gray.800">
                            {building.building_name}
                          </Heading>
                        </Flex>
                        <Text color="gray.600" fontSize="sm">
                          {building.building_code} • {building.floors.length}{" "}
                          floor{building.floors.length !== 1 ? "s" : ""}
                        </Text>
                      </Box>
                      <AccordionIcon w={6} h={6} color="blue.500" />
                    </AccordionButton>

                    {/* floor */}
                    <AccordionPanel pb={4} px={0} mt={4}>
                      <SimpleGrid columns={{ base: 1, lg: 1 }} spacing={6}>
                        {building.floors.map((floor) => (
                          <Card
                            key={floor.floor_id}
                            variant="outlined"
                            borderColor="gray.200"
                            boxShadow="sm"
                          >
                            <CardHeader
                              bg="gray.50"
                              borderBottom="1px"
                              borderColor="gray.200"
                              py={4}
                            >
                              <Flex align="center">
                                <Icon
                                  as={FaLayerGroup}
                                  w={4}
                                  h={4}
                                  color="green.500"
                                  mr={2}
                                />
                                <Heading size="sm" color="gray.800">
                                  {floor.floor_name}
                                </Heading>
                              </Flex>
                              <Text color="gray.600" fontSize="xs" mt={1}>
                                {floor.floor_code}
                              </Text>
                            </CardHeader>

                            <CardBody p={0}>
                              {floor.wards.map((ward) => (
                                <Accordion
                                  key={ward.ward_code}
                                  allowMultiple
                                  defaultIndex={[]}
                                >
                                  <AccordionItem border="none">
                                    <AccordionButton
                                      py={4}
                                      px={4}
                                      borderBottom="1px solid"
                                      borderColor="gray.100"
                                      _hover={{ bg: "orange.50" }}
                                    >
                                      <Box flex="1" textAlign="left">
                                        <Flex
                                          justify="space-between"
                                          align="center"
                                        >
                                          <Heading size="xs" color="orange.700">
                                            {ward.ward_name}
                                          </Heading>
                                          <Badge
                                            colorScheme="orange"
                                            variant="subtle"
                                          >
                                            {ward.beds.length +
                                              ward.rooms.reduce(
                                                (acc, room) =>
                                                  acc + room.beds.length,
                                                0
                                              )}{" "}
                                            beds
                                          </Badge>
                                        </Flex>
                                        <Text fontSize="xs" color="gray.500">
                                          {ward.ward_code}
                                        </Text>
                                      </Box>
                                      <AccordionIcon w={4} h={4} />
                                    </AccordionButton>

                                    <AccordionPanel pb={3} px={0}>
                                      {/* Ward Level Beds */}
                                      {ward.beds.length > 0 && (
                                        <Box mb={4}>
                                          <Flex align="center" mb={3} px={4}>
                                            <Badge
                                              colorScheme="purple"
                                              variant="subtle"
                                              mr={2}
                                            >
                                              Ward
                                            </Badge>
                                            <Text
                                              fontSize="sm"
                                              color="gray.600"
                                              fontWeight="medium"
                                            >
                                              Direct Ward Beds (
                                              {ward.beds.length})
                                            </Text>
                                          </Flex>
                                          <Box px={4}>
                                            {/* BedsLayout */}
                                            <BedLayout
                                              beds={ward.beds}
                                              onBedClick={(bed) => {
                                                setSelectedBed(bed);
                                                setLocationInfo({
                                                  building:
                                                    building.building_name,
                                                  floor: floor.floor_name,
                                                  ward: ward.ward_name,
                                                  room: null, // Ward-level bed
                                                });
                                              }}
                                              selectedBed={selectedBed}
                                              columns={8}
                                              size="sm"
                                            />
                                          </Box>
                                        </Box>
                                      )}

                                      {/* Rooms */}
                                      {ward.rooms.length > 0 && (
                                        <Box>
                                          <Flex align="center" mb={3} px={4}>
                                            <Badge
                                              colorScheme="green"
                                              variant="subtle"
                                              mr={2}
                                            >
                                              Rooms
                                            </Badge>
                                            <Text
                                              fontSize="sm"
                                              color="gray.600"
                                              fontWeight="medium"
                                            >
                                              Room Beds (
                                              {ward.rooms.reduce(
                                                (acc, room) =>
                                                  acc + room.beds.length,
                                                0
                                              )}
                                              )
                                            </Text>
                                          </Flex>
                                          <SimpleGrid
                                            columns={1}
                                            spacing={3}
                                            px={4}
                                          >
                                            {ward.rooms.map((room) => (
                                              <Box
                                                key={room.room_code}
                                                p={3}
                                                bg="green.50"
                                                border="1px solid"
                                                borderColor="green.200"
                                                borderRadius="md"
                                              >
                                                <Flex align="center" mb={2}>
                                                  <Icon
                                                    as={FaLayerGroup}
                                                    w={4}
                                                    h={4}
                                                    color="green.500"
                                                    mr={2}
                                                  />
                                                  <Text
                                                    fontSize="sm"
                                                    fontWeight="bold"
                                                    color="green.800"
                                                  >
                                                    {room.room_name}
                                                  </Text>
                                                  <Text
                                                    fontSize="xs"
                                                    color="green.600"
                                                    ml={2}
                                                  >
                                                    ({room.room_code})
                                                  </Text>
                                                </Flex>

                                                <BedLayout
                                                  beds={room.beds}
                                                  onBedClick={(bed) => {
                                                    setSelectedBed(bed);
                                                    setLocationInfo({
                                                      building:
                                                        building.building_name,
                                                      floor: floor.floor_name,
                                                      ward: ward.ward_name,
                                                      room: room.room_name,
                                                    });
                                                  }}
                                                  selectedBed={selectedBed}
                                                  columns={8}
                                                  size="sm"
                                                />
                                              </Box>
                                            ))}
                                          </SimpleGrid>
                                        </Box>
                                      )}
                                    </AccordionPanel>
                                  </AccordionItem>
                                </Accordion>
                              ))}
                            </CardBody>
                          </Card>
                        ))}
                      </SimpleGrid>
                    </AccordionPanel>
                  </AccordionItem>
                </Accordion>
              ))}
            </Box>
          )}
        </CardBody>
      </Card>

      {/* Bed Details Modal */}
      <BedDetailsModal
        isOpen={!!selectedBed}
        onClose={() => setSelectedBed(null)}
        bed={selectedBed}
        onEdit={handleEditStart}
        onDelete={handleDeleteClick}
        onSave={handleSave}
        onCancelEdit={handleCancelEdit}
        onEditChange={handleEditChange}
        editingBed={editingBed}
        isLoading={loading}
        locationInfo={locationInfo}
      />
    </Box>
  );
}

export default ManageBeds;