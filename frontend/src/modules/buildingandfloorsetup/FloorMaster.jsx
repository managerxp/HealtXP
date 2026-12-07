import React, { useEffect, useState } from "react";
import {
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Box,
  Heading,
  Input,
  Select,
  Textarea,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  VStack,
  HStack,
  Badge,
  FormControl,
  FormLabel,
  SimpleGrid,
  useToast,
  FormErrorMessage,
} from "@chakra-ui/react";
import { EditIcon, DeleteIcon, CheckIcon, CloseIcon } from "@chakra-ui/icons";
import { useAuth } from "../../context/AuthContext";
import { buildingMasterAPI, floorMasterAPI } from "../../utils/api";
import { extractData } from "../../utils/extractData";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import AccordionUI from "../../components/ui/Accordian/Accordion";

const FloorMaster = () => {
  const { user } = useAuth();
  const toast = useToast();

  //loading state
  const [loading, setLoading] = useState(false);

  //state for buildings
  const [buildings, setBuildings] = useState([]);

  //state for building_id and building_name for Building Input(UI)
  const [buildingOptions, setBuildingOptions] = useState([]);

  //errors state
  const [errors, setErrors] = useState({});

  //state to track editing
  const [isEditing, setIsEditing] = useState(false);

  //funcion getting all buildings
  const getAllBuildings = async () => {
    setLoading(true);
    try {
      const response = await buildingMasterAPI.getAllBuildings(user?.hospital_id);
      setBuildings(response.data.buildings);
      // console.log(response.data.buildings);

      setBuildingOptions(extractData(response.data.buildings, "buildings"));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  //useEffect to fetch buildings on initial load
  useEffect(() => {
    getAllBuildings();
  }, []);

  //state for floor data
  const [form, setForm] = useState({
    building_id: "",
    floor_code: "",
    floor_name: "",
    status: "Active",
    description: "",
    total_wards: 1,
    updated_by: user?.id,
  });

  const [editIndex, setEditIndex] = useState(null);

  const handleChange = (e) => {
    const { id, value } = e.target;
    setForm({ ...form, [id]: value });
  };

  // Function for validating floor data
  const validateForm = () => {
    const newErrors = {};

    if (!form.building_id) {
      newErrors.building_id = "Building is required.";
    }
    if (!form.floor_code) {
      newErrors.floor_code = "Floor code is required.";
    }
    if (!form.floor_name) {
      newErrors.floor_name = "Floor name is required.";
    }
    if (!form.status) {
      newErrors.status = "Status is required.";
    }

    if (form.total_wards < 0 || form.total_wards > 10) {
      newErrors.total_wards = "Total wards must be between 0 and 10.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  //add new floor
  const handleAdd = async () => {
    // console.log(form);
    // console.log(typeof form.building_id);
    // console.log(buildingOptions);

    //checking for validation error
    if (!validateForm()) {
      toast({
        title: "Error",
        description: `Please Enter Required Fields`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setLoading(true);
    try {
      const response = await floorMasterAPI.addFloor(form);
      // console.log(response.data);

      resetForm();

      toast({
        title: "Success",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: `${error.response.data.error}`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (floor_to_updated) => {
    setForm(floor_to_updated);
    setIsEditing(true);
  };

  //update floor
  const handleUpdate = async () => {

    setLoading(true);
    try {
      const response = await floorMasterAPI.updateFloor(form.floor_id, form);
      // console.log(response.data);

      resetForm();
      toast({
        title: "Success",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: `Something Went Wrong!`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
      setIsEditing(false);
    }
  };

  //reset form
  const resetForm = () => {
    setForm({
      building_id: "",
      floor_code: "",
      floor_name: "",
      status: "Active",
      description: "",
      total_wards: 1,
      updated_by: user?.id,
    });
  };

  //Overlay spinner while loading
  if (loading) {
    return <OverlaySpinner />;
  }

  return (
    <Box p={8}>
      <Heading mb={6}>Floor Master</Heading>

      {/* Form */}
      <Box
        bg="white"
        p={6}
        mb={6}
        borderRadius="md"
        boxShadow="md"
        border="1px solid"
        borderColor="gray.200"
      >
        <VStack spacing={4} align="stretch">
          {/* Row 1: Building + Floor Name */}
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            {/* Building */}
            <FormControl isInvalid={!!errors.building_id}>
              <FormLabel>Building</FormLabel>
              <Select
                id="building_id"
                value={form.building_id}
                onChange={handleChange}
                placeholder="Select Building"
              >
                {buildingOptions.map((b) => (
                  <option key={b.building_id} value={b.building_id}>
                    {b.building_name}
                  </option>
                ))}
              </Select>
              <FormErrorMessage>{errors.building_id}</FormErrorMessage>
            </FormControl>

            {/* Floor Code */}
            <FormControl isInvalid={!!errors.floor_code}>
              <FormLabel>Floor Code</FormLabel>
              <Input
                id="floor_code"
                value={form.floor_code}
                onChange={handleChange}
                placeholder="BLD001-F1 etc.."
              />
              <FormErrorMessage>{errors.floor_code}</FormErrorMessage>
            </FormControl>

            {/* Floor Name */}
            <FormControl isInvalid={!!errors.floor_name}>
              <FormLabel>Floor Name</FormLabel>
              <Input
                id="floor_name"
                value={form.floor_name}
                onChange={handleChange}
                placeholder="Floor 1, Basement, etc."
              />
              <FormErrorMessage>{errors.floor_name}</FormErrorMessage>
            </FormControl>
          </SimpleGrid>

          {/* Row 2: Floor Code + Status */}
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            {/* total wards */}
            <FormControl isInvalid={!!errors.total_wards}>
              <FormLabel>Total Wards</FormLabel>
              <NumberInput
                id="total_wards"
                value={form.total_wards}
                min={0}
                max={10}
                keepWithinRange={true}
                onChange={(valueAsString, valueAsNumber) => {
                  if (Number.isNaN(valueAsNumber)) {
                    setForm((prev) => ({ ...prev, total_wards: "" })); // allow empty
                  } else {
                    setForm((prev) => ({
                      ...prev,
                      total_wards: valueAsNumber,
                    }));
                  }
                }}
              >
                <NumberInputField />
                <NumberInputStepper>
                  <NumberIncrementStepper />
                  <NumberDecrementStepper />
                </NumberInputStepper>
              </NumberInput>
              <FormErrorMessage>{errors.total_wards}</FormErrorMessage>
            </FormControl>

            {/* status */}
            <FormControl>
              <FormLabel>Status</FormLabel>
              <Select id="status" value={form.status} onChange={handleChange}>
                <option>Active</option>
                <option>Inactive</option>
              </Select>
            </FormControl>
          </SimpleGrid>

          {/* Row 3: Number of Wards + Description */}
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <FormControl>
              <FormLabel>Description</FormLabel>
              <Textarea
                id="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Describe floor purpose/facilities..."
              />
            </FormControl>
          </SimpleGrid>

          {/* Action buttons */}
          <HStack>
            {isEditing === true ? (
              <>
                <Button
                  colorScheme="green"
                  leftIcon={<CheckIcon />}
                  onClick={handleUpdate}
                >
                  Update
                </Button>
                <Button
                  colorScheme="gray"
                  leftIcon={<CloseIcon />}
                  onClick={() => {
                    resetForm();
                    setIsEditing(false);
                  }}
                >
                  Cancel
                </Button>
              </>
            ) : (
              <Button
                colorScheme="blue"
                leftIcon={<CheckIcon />}
                onClick={handleAdd}
              >
                Add Floor
              </Button>
            )}
          </HStack>
        </VStack>
      </Box>

      <Heading mb={6} size="md">
        Buildings with Floors
      </Heading>
      {/* Accordian Component to view all buildings and it's floors */}
      <AccordionUI
        buildingOptions={buildingOptions}
        handleUpdate={handleUpdate}
        handleEdit={handleEdit}
      />
    </Box>
  );
};

export default FloorMaster;
