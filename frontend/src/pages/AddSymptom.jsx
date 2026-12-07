import React, { useState, useEffect, useMemo } from "react";
import {
  Box,
  Heading,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Input,
  InputGroup,
  InputLeftElement,
  Flex,
  Spinner,
  Center,
  useToast,
  IconButton,
  Select,
  FormControl,
  FormLabel,
} from "@chakra-ui/react";
import { FaSearch, FaPlus, FaEdit, FaTrash } from "react-icons/fa";

const BaseUrl = import .meta.env.VITE_API_URL;

const AddSymptom = () => {
  const [symptoms, setSymptoms] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [newSymptom, setNewSymptom] = useState({
    keyword: "",
    sp_id: "",
    weight: 1
  });
  const [editId, setEditId] = useState(null);
  const [editValue, setEditValue] = useState({
    keyword: "",
    sp_id: "",
    weight: 1
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const toast = useToast();

  useEffect(() => {
    fetchSymptoms();
    fetchSpecializations();
  }, []);

  const fetchSymptoms = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BaseUrl}/symptoms`);
      const data = await response.json();
      setSymptoms(data.data || []);
    } catch (error) {
      console.error("Error fetching symptoms:", error);
      toast({
        title: "Error",
        description: "Failed to fetch symptoms",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchSpecializations = async () => {
    try {
      const response = await fetch(`${BaseUrl}/specializations`);
      const data = await response.json();
      setSpecializations(data.data || []);
    } catch (error) {
      console.error("Error fetching specializations:", error);
      toast({
        title: "Error",
        description: "Failed to fetch specializations",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleAddSymptom = async () => {
    if (!newSymptom.keyword.trim()) {
      toast({
        title: "Validation Error",
        description: "Symptom keyword is required",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!newSymptom.sp_id) {
      toast({
        title: "Validation Error",
        description: "Please select a specialization",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const response = await fetch(`${BaseUrl}/symptoms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newSymptom)
      });
      
      if (response.status === 201 || response.status === 200) {
        toast({
          title: "Success",
          description: "Symptom added successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setNewSymptom({ keyword: "", sp_id: "", weight: 1 });
        fetchSymptoms();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error adding symptom:", error);
      toast({
        title: "Error",
        description: "Failed to add symptom",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleEditSymptom = async (id) => {
    if (!editValue.keyword.trim()) {
      toast({
        title: "Validation Error",
        description: "Symptom keyword cannot be empty",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!editValue.sp_id) {
      toast({
        title: "Validation Error",
        description: "Please select a specialization",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const response = await fetch(`${BaseUrl}/symptoms/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editValue)
      });
      
      if (response.status === 200) {
        toast({
          title: "Success",
          description: "Symptom updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setEditId(null);
        setEditValue({ keyword: "", sp_id: "", weight: 1 });
        fetchSymptoms();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error updating symptom:", error);
      toast({
        title: "Error",
        description: "Failed to update symptom",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDeleteSymptom = async (id) => {
    try {
      const response = await fetch(`${BaseUrl}/symptoms/${id}`, {
        method: 'DELETE'
      });
      
      if (response.status === 200) {
        toast({
          title: "Deleted",
          description: "Symptom deleted successfully",
          status: "info",
          duration: 3000,
          isClosable: true,
        });
        fetchSymptoms();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error deleting symptom:", error);
      toast({
        title: "Error",
        description: "Failed to delete symptom",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Filter + paginate using useMemo
  const filtered = useMemo(
    () => symptoms.filter((s) => 
      s.keyword.toLowerCase().includes(search.toLowerCase()) ||
      s.specialization_name?.toLowerCase().includes(search.toLowerCase())
    ),
    [symptoms, search]
  );

  const totalPages = Math.ceil(filtered.length / pageSize);
  const currentData = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <Box p={6}>
      <Heading size="lg" mb={4}>
        Manage Symptoms
      </Heading>

      {/* Add new symptom */}
      <Flex mb={6} gap={3} direction={{ base: "column", md: "row" }}>
        <Input
          placeholder="Enter symptom keyword (e.g., fever, chest pain)"
          value={newSymptom.keyword}
          onChange={(e) => setNewSymptom({ ...newSymptom, keyword: e.target.value })}
          borderColor="blue.400"
          boxShadow="0 0 0 1px #3182ce"
          _hover={{ borderColor: "blue.500", boxShadow: "0 0 0 2px #3182ce" }}
          focusBorderColor="blue.500"
        />
        
        <Select
          placeholder="Select Specialization"
          value={newSymptom.sp_id}
          onChange={(e) => setNewSymptom({ ...newSymptom, sp_id: e.target.value })}
          borderColor="blue.400"
          boxShadow="0 0 0 1px #3182ce"
          _hover={{ borderColor: "blue.500", boxShadow: "0 0 0 2px #3182ce" }}
          focusBorderColor="blue.500"
          minW="200px"
        >
          {specializations.map((spec) => (
            <option key={spec.sp_id} value={spec.sp_id}>
              {spec.name}
            </option>
          ))}
        </Select>

        <Select
          value={newSymptom.weight}
          onChange={(e) => setNewSymptom({ ...newSymptom, weight: parseInt(e.target.value) })}
          borderColor="blue.400"
          boxShadow="0 0 0 1px #3182ce"
          _hover={{ borderColor: "blue.500", boxShadow: "0 0 0 2px #3182ce" }}
          focusBorderColor="blue.500"
          minW="120px"
        >
          <option value={1}>Weight: 1</option>
          <option value={2}>Weight: 2</option>
          <option value={3}>Weight: 3</option>
          <option value={4}>Weight: 4</option>
          <option value={5}>Weight: 5</option>
        </Select>

        <Button colorScheme="blue" leftIcon={<FaPlus />} onClick={handleAddSymptom}>
          Add
        </Button>
      </Flex>

      {/* Search bar */}
      <InputGroup mb={4}>
        <InputLeftElement pointerEvents="none" children={<FaSearch color="gray.400" />} />
        <Input
          placeholder="Search symptoms or specializations..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCurrentPage(1);
          }}
        />
      </InputGroup>

      {/* Table */}
      {loading ? (
        <Center>
          <Spinner size="lg" />
        </Center>
      ) : (
        <Table variant="striped" colorScheme="gray">
          <Thead bgGradient="linear(to-r, teal.500, blue.500)">
            <Tr>
              <Th color="white">#</Th>
              <Th color="white">Symptom</Th>
              <Th color="white">Specialization</Th>
              <Th color="white">Weight</Th>
              <Th color="white">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentData.map((s, index) => (
              <Tr key={s.symptom_id}>
                <Td>{(currentPage - 1) * pageSize + index + 1}</Td>
                <Td>
                  {editId === s.symptom_id ? (
                    <Input 
                      value={editValue.keyword} 
                      onChange={(e) => setEditValue({ ...editValue, keyword: e.target.value })}
                      placeholder="Symptom keyword"
                    />
                  ) : (
                    s.keyword
                  )}
                </Td>
                <Td>
                  {editId === s.symptom_id ? (
                    <Select
                      value={editValue.sp_id}
                      onChange={(e) => setEditValue({ ...editValue, sp_id: e.target.value })}
                      placeholder="Select Specialization"
                    >
                      {specializations.map((spec) => (
                        <option key={spec.sp_id} value={spec.sp_id}>
                          {spec.name}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    s.specialization_name
                  )}
                </Td>
                <Td>
                  {editId === s.symptom_id ? (
                    <Select
                      value={editValue.weight}
                      onChange={(e) => setEditValue({ ...editValue, weight: parseInt(e.target.value) })}
                    >
                      <option value={1}>1</option>
                      <option value={2}>2</option>
                      <option value={3}>3</option>
                      <option value={4}>4</option>
                      <option value={5}>5</option>
                    </Select>
                  ) : (
                    s.weight
                  )}
                </Td>
                <Td>
                  {editId === s.symptom_id ? (
                    <Flex gap={2}>
                      <Button size="sm" colorScheme="green" onClick={() => handleEditSymptom(s.symptom_id)}>
                        Save
                      </Button>
                      <Button size="sm" colorScheme="gray" onClick={() => setEditId(null)}>
                        Cancel
                      </Button>
                    </Flex>
                  ) : (
                    <Flex gap={2}>
                      <IconButton
                        icon={<FaEdit />}
                        size="sm"
                        colorScheme="yellow"
                        onClick={() => {
                          setEditId(s.symptom_id);
                          setEditValue({
                            keyword: s.keyword,
                            sp_id: s.sp_id,
                            weight: s.weight
                          });
                        }}
                      />
                      <IconButton
                        icon={<FaTrash />}
                        size="sm"
                        colorScheme="red"
                        onClick={() => handleDeleteSymptom(s.symptom_id)}
                      />
                    </Flex>
                  )}
                </Td>
              </Tr>
            ))}

            {currentData.length === 0 && (
              <Tr>
                <Td colSpan={5} textAlign="center">
                  No symptoms found
                </Td>
              </Tr>
            )}
          </Tbody>
        </Table>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <Flex mt={4} justify="center" gap={2}>
          <Button onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} disabled={currentPage === 1}>
            Prev
          </Button>
          <Box alignSelf="center">
            Page {currentPage} of {totalPages}
          </Box>
          <Button onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages}>
            Next
          </Button>
        </Flex>
      )}
    </Box>
  );
};

export default AddSymptom;