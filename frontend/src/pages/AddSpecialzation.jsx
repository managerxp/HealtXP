import React, { useState, useEffect, useMemo, useContext } from "react";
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
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
} from "@chakra-ui/react";
import { FaSearch, FaPlus, FaEdit, FaTrash } from "react-icons/fa";
import { useAuth } from "../context/AuthContext"; // Adjust path as needed

const BaseUrl = import.meta.env.VITE_API_URL;

const AddSpecialization = () => {
  const { user } = useAuth();
  const [specializations, setSpecializations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [newSpecialization, setNewSpecialization] = useState("");
  const [editId, setEditId] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const toast = useToast();

  const hospital_id = user?.hospital_id;

  useEffect(() => {
    if (hospital_id) {
      fetchSpecializations();
    } else {
      setLoading(false);
      toast({
        title: "Error",
        description: "Hospital ID not found. Please login again.",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    }
  }, [hospital_id]);

  const fetchSpecializations = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BaseUrl}/specializations?hospital_id=${hospital_id}`);
      const data = await response.json();
      setSpecializations(data.data || []);
    } catch (error) {
      console.error("Error fetching specializations:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to fetch specializations",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddSpecialization = async () => {
    if (!newSpecialization.trim()) {
      toast({
        title: "Validation Error",
        description: "Specialization name is required",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!hospital_id) {
      toast({
        title: "Error",
        description: "Hospital ID is missing",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const response = await fetch(`${BaseUrl}/specializations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          name: newSpecialization.trim(),
          hospital_id: hospital_id 
        })
      });
      
      const data = await response.json();
      
      if (response.status === 201 || response.status === 200) {
        toast({
          title: "Success",
          description: data.message || "Specialization added successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setNewSpecialization("");
        fetchSpecializations();
        setCurrentPage(1);
      } else {
        toast({
          title: "Error",
          description: data.message || "Failed to add specialization",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      console.error("Error adding specialization:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to add specialization",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleEditSpecialization = async (id) => {
    if (!editValue.trim()) {
      toast({
        title: "Validation Error",
        description: "Specialization name cannot be empty",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!hospital_id) {
      toast({
        title: "Error",
        description: "Hospital ID is missing",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const response = await fetch(`${BaseUrl}/specializations/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          name: editValue.trim(),
          hospital_id: hospital_id 
        })
      });
      
      const data = await response.json();
      
      if (response.status === 200) {
        toast({
          title: "Success",
          description: data.message || "Specialization updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setEditId(null);
        setEditValue("");
        fetchSpecializations();
        setCurrentPage(1);
      } else {
        toast({
          title: "Error",
          description: data.message || "Failed to update specialization",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      console.error("Error updating specialization:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to update specialization",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDeleteSpecialization = async (id) => {
    if (!window.confirm("Are you sure you want to delete this specialization?")) {
      return;
    }

    if (!hospital_id) {
      toast({
        title: "Error",
        description: "Hospital ID is missing",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const response = await fetch(`${BaseUrl}/specializations/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ hospital_id: hospital_id })
      });
      
      const data = await response.json();
      
      if (response.status === 200) {
        toast({
          title: "Deleted",
          description: data.message || "Specialization deleted successfully",
          status: "info",
          duration: 3000,
          isClosable: true,
        });
        fetchSpecializations();
        setCurrentPage(1);
      } else {
        toast({
          title: "Error",
          description: data.message || "Failed to delete specialization",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      console.error("Error deleting specialization:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete specialization",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Filter + paginate using useMemo
  const filtered = useMemo(
    () => specializations.filter((s) => 
      s.name?.toLowerCase().includes(search.toLowerCase()) || false
    ),
    [specializations, search]
  );

  const totalPages = Math.ceil(filtered.length / pageSize);
  const currentData = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Show error if no hospital_id
  if (!hospital_id && !loading) {
    return (
      <Box p={6}>
        <Alert
          status="error"
          variant="subtle"
          flexDirection="column"
          alignItems="center"
          justifyContent="center"
          textAlign="center"
          height="200px"
          borderRadius="md"
        >
          <AlertIcon boxSize="40px" mr={0} />
          <AlertTitle mt={4} mb={1} fontSize="lg">
            Hospital ID Not Found
          </AlertTitle>
          <AlertDescription maxWidth="sm">
            Please login again to access specialization management.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box p={6}>
      <Heading size="lg" mb={4}>
        Manage Specializations
      </Heading>

      {/* Show hospital info */}
      {hospital_id && (
        <Box mb={4} fontSize="sm" color="gray.600">
          Hospital ID: {hospital_id}
        </Box>
      )}

      {/* Add new specialization */}
      <Flex mb={6} gap={3}>
        <Input
          placeholder="Enter new specialization"
          value={newSpecialization}
          onChange={(e) => setNewSpecialization(e.target.value)}
          borderColor="blue.400"
          boxShadow="0 0 0 1px #3182ce"
          _hover={{ borderColor: "blue.500", boxShadow: "0 0 0 2px #3182ce" }}
          focusBorderColor="blue.500"
          isDisabled={!hospital_id}
          onKeyPress={(e) => {
            if (e.key === "Enter") {
              handleAddSpecialization();
            }
          }}
        />
        <Button 
          colorScheme="blue" 
          leftIcon={<FaPlus />} 
          onClick={handleAddSpecialization}
          isDisabled={!hospital_id}
        >
          Add
        </Button>
      </Flex>

      {/* Search bar */}
      <InputGroup mb={4}>
        <InputLeftElement pointerEvents="none" children={<FaSearch color="gray.400" />} />
        <Input
          placeholder="Search specialization..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCurrentPage(1);
          }}
          isDisabled={!hospital_id}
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
              <Th color="white">Specialization</Th>
              <Th color="white">Status</Th>
              <Th color="white">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentData.map((s, index) => (
              <Tr key={s.sp_id}>
                <Td>{(currentPage - 1) * pageSize + index + 1}</Td>
                <Td>
                  {editId === s.sp_id ? (
                    <Input 
                      value={editValue} 
                      onChange={(e) => setEditValue(e.target.value)}
                      autoFocus
                      onKeyPress={(e) => {
                        if (e.key === "Enter") {
                          handleEditSpecialization(s.sp_id);
                        }
                        if (e.key === "Escape") {
                          setEditId(null);
                          setEditValue("");
                        }
                      }}
                    />
                  ) : (
                    s.name
                  )}
                </Td>
                <Td>
                  <Box
                    as="span"
                    color={s.is_active !== undefined ? (s.is_active ? "green.500" : "red.500") : "green.500"}
                    fontWeight="bold"
                  >
                    {s.is_active !== undefined ? (s.is_active ? "Active" : "Inactive") : "Active"}
                  </Box>
                </Td>
                <Td>
                  {editId === s.sp_id ? (
                    <Flex gap={2}>
                      <Button 
                        size="sm" 
                        colorScheme="green" 
                        onClick={() => handleEditSpecialization(s.sp_id)}
                      >
                        Save
                      </Button>
                      <Button 
                        size="sm" 
                        colorScheme="gray" 
                        onClick={() => {
                          setEditId(null);
                          setEditValue("");
                        }}
                      >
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
                          setEditId(s.sp_id);
                          setEditValue(s.name);
                        }}
                        isDisabled={s.is_active === false || !hospital_id}
                        aria-label="Edit specialization"
                      />
                      <IconButton
                        icon={<FaTrash />}
                        size="sm"
                        colorScheme="red"
                        onClick={() => handleDeleteSpecialization(s.sp_id)}
                        isDisabled={s.is_active === false || !hospital_id}
                        aria-label="Delete specialization"
                      />
                    </Flex>
                  )}
                </Td>
              </Tr>
            ))}

            {currentData.length === 0 && (
              <Tr>
                <Td colSpan={4} textAlign="center">
                  {search 
                    ? "No specializations found matching your search" 
                    : "No specializations added yet"}
                </Td>
              </Tr>
            )}
          </Tbody>
        </Table>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <Flex mt={4} justify="center" gap={2}>
          <Button 
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} 
            disabled={currentPage === 1}
          >
            Prev
          </Button>
          <Box alignSelf="center">
            Page {currentPage} of {totalPages}
          </Box>
          <Button 
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))} 
            disabled={currentPage === totalPages}
          >
            Next
          </Button>
        </Flex>
      )}
    </Box>
  );
};

export default AddSpecialization;