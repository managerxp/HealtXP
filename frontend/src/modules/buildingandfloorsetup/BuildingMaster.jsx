import React, { useEffect, useState } from "react";
import {
  Box,
  Heading,
  Input,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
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
  TableCaption,

} from "@chakra-ui/react";
import { EditIcon, DeleteIcon, CheckIcon, CloseIcon } from "@chakra-ui/icons";
import { buildingMasterAPI } from "../../utils/api";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../context/AuthContext";



const BuildingMaster = () => {
  const [buildings, setBuildings] = useState([]);

  const { user } = useAuth();

  const [form, setForm] = useState({
    hospital_id: user?.hospital_id || null,
    building_code: "",
    building_name: "",
    block_code: "",
    number_of_floors: 1,
    status: "Active",
    description: "",
    //Todo: need to make update_by taking id of user who logged in from context
    updated_by: user?.id,
  });

  const [isEditing, setIsEditing] = useState(false);
  const [search, setSearch] = useState("");

  //loading state
  const [loading, setLoading] = useState(false);
  //toast
  const toast = useToast();
  //errors state
  const [errors, setErrors] = useState({});

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 5;

  //building id for handleUpdate function
  const [updatingBuildingId, setUpdatingBuildingId] = useState(null);

  //funcion getting all buildings
  const getAllBuildings = async () => {
    setLoading(true);
    try {
      const response = await buildingMasterAPI.getAllBuildings(user?.hospital_id);
      setBuildings(response.data.buildings);
      // console.log(response.data.buildings);

    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  //useEffect to fetch buildings on initial load
  useEffect(() => {
    getAllBuildings();
  }, [])


  //handleChange
  const handleChange = (e) => {
    const { id, value } = e.target;
    setForm({ ...form, [id]: value });
  };

  //function for validate data
  const validateForm = () => {
    const newErrors = {};

    if (!form.building_code) {
      newErrors.building_code = "Building code is required.";
    }
    if (!form.building_name) {
      newErrors.building_name = "Building name is required.";
    }
    if (!form.block_code) {
      newErrors.block_code = "Block code/name is required.";
    }
    if (!form.number_of_floors || form.number_of_floors < 1 || form.number_of_floors > 20) {
      newErrors.number_of_floors = "Number of floors is required and must be at least 1 and at most 20.";
    }
    if (!form.status) {
      newErrors.status = "Status is required.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  //handleAdd (submit handler for adding a building)
  const handleAdd = async () => {

    //checking for validation error
    if (!validateForm()) {
      toast({
        title: 'Error',
        description: `All Fields must Require`,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setLoading(true);
    try {
      const response = await buildingMasterAPI.addBuilding(form);
      // console.log(response.data);

      //reset form
      resetForm();

      toast({
        title: 'Success',
        description: `${response.data.message}`,
        status: 'success',
        duration: 3000,
        isClosable: true,
      });

      //calling getAllBuildings to get latest buildings after adding
      getAllBuildings();

    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  //onclicking edit, getting that building details using it's id
  const handleEdit = async (building_id) => {
    setLoading(true);
    try {
      const response = await buildingMasterAPI.getBuildingById(building_id);
      setForm(response.data);
      setUpdatingBuildingId(response.data.building_id);
      setIsEditing(true);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  //handle update
  const handleUpdate = async () => {
    setLoading(true);
    try {
      // console.log(updatingBuildingId);

      const response = await buildingMasterAPI.updateBuilding(updatingBuildingId, form);
      // console.log(response.data);

      //replacing updated building with old building
      setBuildings(prev =>
        prev.map((building) =>
          building.building_id !== updatingBuildingId ? building : response.data
        )
      );

       resetForm();

    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setUpdatingBuildingId(null);
      setIsEditing(false);
    }
  };

  //delete
  const handleDelete = async (building_id) => {
    setLoading(true);
    try {
      const response = await buildingMasterAPI.deleteBuilding(building_id);
      //filtering buildings after delection
      setBuildings(prev =>
        prev.filter(
          (building) => building.building_id !== response.data.deledeletedBuilding.building_id
        )
      );

    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false)
    };
  };

  //reset form
  const resetForm = () => {
    setForm({
      hospital_id: user?.hospital_id || null,
      building_code: "",
      building_name: "",
      block_code: "",
      number_of_floors: 1,
      status: "Active",
      description: "",
      updated_by: user?.id,
    });
  };

  // Filtered data
  const filteredBuildings = buildings.filter((b) =>
    b.building_name.toLowerCase().includes(search.toLowerCase()) ||
    b.building_code.toLowerCase().includes(search.toLowerCase()) ||
    b.description.toLowerCase().includes(search.toLowerCase())
  );

  // Pagination logic
  const indexOfLastRow = currentPage * rowsPerPage;
  const indexOfFirstRow = indexOfLastRow - rowsPerPage;
  const currentRows = filteredBuildings.slice(indexOfFirstRow, indexOfLastRow);
  const totalPages = Math.ceil(filteredBuildings.length / rowsPerPage);

  //Overlay spinner while loading
  if (loading) {
    return (
      <OverlaySpinner />
    )
  }

  return (
    <Box p={8}>
      <Heading mb={6}>Building/Block Master</Heading>

      {/* Add/Edit Form */}
      <Box bg="white" p={6} mb={6} borderRadius="md" boxShadow="md" border="1px solid" borderColor="gray.200">
        <VStack spacing={4} align="stretch">

          {/* Row 1: Building Name + Block Code */}
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>

            {/* Building Name */}
            <FormControl isInvalid={!!errors.building_name} >
              <FormLabel>Building Name</FormLabel>
              <Input id="building_name" value={form.building_name} onChange={handleChange} placeholder="Enter building name" />
              <FormErrorMessage>{errors.building_name}</FormErrorMessage>
            </FormControl>

            {/* Building Code */}
            <FormControl isInvalid={!!errors.building_code}>
              <FormLabel>Building Code</FormLabel>
              <Input id="building_code" value={form.building_code} onChange={handleChange} placeholder="Enter building Code" />
              <FormErrorMessage>{errors.building_code}</FormErrorMessage>
            </FormControl>

            {/* Block Code/Name */}
            <FormControl isInvalid={!!errors.block_code}>
              <FormLabel>Block Code/Name</FormLabel>
              <Input id="block_code" value={form.block_code} onChange={handleChange} placeholder="Enter block name or code" />
              <FormErrorMessage>{errors.block_code}</FormErrorMessage>
            </FormControl>
          </SimpleGrid>


          {/* Row 2: Floors + Status */}
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            {/* Number of Floors */}
            <FormControl isInvalid={!!errors.number_of_floors}>
              <FormLabel>Number of Floors</FormLabel>
              <NumberInput value={form.number_of_floors} min={1} max={20}>
                <NumberInputField id="number_of_floors" onChange={handleChange} />
                <NumberInputStepper>
                  <NumberIncrementStepper />
                  <NumberDecrementStepper />
                </NumberInputStepper>
              </NumberInput>
              <FormErrorMessage>{errors.number_of_floors}</FormErrorMessage>
            </FormControl>

            {/* Status */}
            <FormControl isInvalid={!!errors.status} >
              <FormLabel>Status</FormLabel>
              <Select id="status" value={form.status} onChange={handleChange}>
                <option>Active</option>
                <option>Inactive</option>
              </Select>
              <FormErrorMessage>{errors.status}</FormErrorMessage>
            </FormControl>
          </SimpleGrid>

          {/* Row 3: Description (full width) */}
          <FormControl>
            <FormLabel>Description</FormLabel>
            <Textarea id="description" value={form.description} onChange={handleChange} placeholder="Enter description" />
          </FormControl>

          <HStack>
            {isEditing === true ? (
              <>
                <Button colorScheme="green" leftIcon={<CheckIcon />} onClick={handleUpdate}>Update</Button>
                <Button
                  colorScheme="gray"
                  leftIcon={<CloseIcon />}
                  onClick={() => {
                    resetForm();
                    setIsEditing(false);
                    setUpdatingBuildingId(null);
                  }}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button colorScheme="blue" leftIcon={<CheckIcon />} onClick={handleAdd}>Add Building</Button>
            )}
          </HStack>
        </VStack>
      </Box>

      {/* Search */}
      <Input
        mb={4}
        placeholder="Search by Name, Code, or Description"
        value={search}
        onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
      />

      {/* Table */}
      <Box bg="white" p={4} borderRadius="md" boxShadow="md" border="1px solid" borderColor="gray.200">
        <Table variant="simple">
          <Thead>
            <Tr>
              <Th>Name</Th>
              <Th>Code</Th>
              <Th>Block</Th>
              <Th>Description</Th>
              <Th>Floors</Th>
              <Th>Status</Th>
              <Th>Actions</Th>
            </Tr>
          </Thead>
          {buildings.length > 0 ? (
            <Tbody>
              {currentRows.map((b) => (
                <Tr key={b.building_id}>
                  <Td>{b.building_name}</Td>
                  <Td>{b.building_code}</Td>
                  <Td>{b.block_code}</Td>
                  <Td>{b.description}</Td>
                  <Td>{b.number_of_floors}</Td>
                  <Td><Badge colorScheme={b.status === "Active" ? "green" : "red"}>{b.status}</Badge></Td>
                  <Td>
                    <HStack spacing={2}>
                      {/* edit button */}
                      <IconButton
                        icon={<EditIcon />}
                        colorScheme="yellow"
                        onClick={() => handleEdit(b.building_id)}
                      />
                      {/* delete button */}
                      <IconButton
                        icon={<DeleteIcon />}
                        colorScheme="red"
                        onClick={() => handleDelete(b.building_id)}
                      />
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          ) : (
            <TableCaption>No Buildings Avilable!</TableCaption>
          )}
          {/* fallback for search results(if there is no search result) */}
          {filteredBuildings.length === 0 && (
            <TableCaption>No Results for Search!</TableCaption>
          )}
        </Table>

        {/* Pagination */}
        <HStack justify="center" mt={4} spacing={2}>
          {/* previous button */}
          <Button
            isDisabled={currentPage === 1}
            onClick={() => setCurrentPage(currentPage - 1)}>
            Previous
          </Button>
          {/* page number */}
          {Array.from({ length: totalPages }, (_, i) => (
            <Button
              key={i}
              colorScheme="blue"
              variant={currentPage === i + 1 ? "solid" : "outline"}
              onClick={() => setCurrentPage(i + 1)}>
              {i + 1}
            </Button>
          ))}
          {/* next button */}
          <Button
            isDisabled={currentPage === totalPages}
            onClick={() => setCurrentPage(currentPage + 1)}>
            Next
          </Button>
        </HStack>
      </Box>
    </Box>
  );
};

export default BuildingMaster;
