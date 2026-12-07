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
import axios from "axios";
import { useAuth } from "../context/AuthContext"; // Adjust path as needed

const AddQualification = () => {
  const { user } = useAuth();
  const [qualifications, setQualifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [newQualification, setNewQualification] = useState("");
  const [editId, setEditId] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const toast = useToast();

  const hospital_id = user?.hospital_id;
  const API_URL = import.meta.env.VITE_API_URL;

  useEffect(() => {
    if (hospital_id) {
      fetchQualifications();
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

  const fetchQualifications = async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${API_URL}/qualifications`,
        {
          params: { hospital_id }
        }
      );
      // Handle both response formats
      const data = response.data?.qualifications || response.data || [];
      setQualifications(data);
    } catch (error) {
      console.error("Error fetching qualifications:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to fetch qualifications",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddQualification = async () => {
    if (!newQualification.trim()) {
      toast({
        title: "Validation Error",
        description: "Qualification name is required",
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
      const response = await axios.post(
        `${API_URL}/qualifications`,
        {
          qualification: newQualification.trim(),
          hospital_id: hospital_id,
        }
      );
      
      if (response.status === 201 || response.status === 200) {
        toast({
          title: "Success",
          description: "Qualification added successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setNewQualification("");
        fetchQualifications();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error adding qualification:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to add qualification",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleEditQualification = async (id) => {
    if (!editValue.trim()) {
      toast({
        title: "Validation Error",
        description: "Qualification name cannot be empty",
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
      const response = await axios.put(
        `${API_URL}/qualifications/${id}`,
        {
          qualification: editValue.trim(),
          hospital_id: hospital_id,
        }
      );
      
      if (response.status === 200) {
        toast({
          title: "Success",
          description: "Qualification updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setEditId(null);
        setEditValue("");
        fetchQualifications();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error updating qualification:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to update qualification",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDeleteQualification = async (id) => {
    if (!window.confirm("Are you sure you want to delete this qualification?")) {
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
      const response = await axios.delete(
        `${API_URL}/qualifications/${id}`,
        {
          data: { hospital_id } // For DELETE requests with body
        }
      );
      
      if (response.status === 200) {
        toast({
          title: "Deleted",
          description: "Qualification deleted successfully",
          status: "info",
          duration: 3000,
          isClosable: true,
        });
        fetchQualifications();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error deleting qualification:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to delete qualification",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Filter + paginate
  const filtered = useMemo(
    () =>
      qualifications.filter((q) =>
        q.qualification_name?.toLowerCase().includes(search.toLowerCase()) || false
      ),
    [qualifications, search]
  );

  const totalPages = Math.ceil(filtered.length / pageSize);
  const currentData = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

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
            Please login again to access qualification management.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box p={6}>
      <Heading size="lg" mb={4}>
        Manage Qualifications
      </Heading>

      {/* Show hospital info */}
      {hospital_id && (
        <Box mb={4} fontSize="sm" color="gray.600">
          Hospital ID: {hospital_id}
        </Box>
      )}

      {/* Add new qualification form */}
      <Flex mb={6} gap={3}>
        <Input
          placeholder="Enter new qualification"
          value={newQualification}
          onChange={(e) => setNewQualification(e.target.value)}
          borderColor="blue.400"
          boxShadow="0 0 0 1px #3182ce"
          _hover={{ borderColor: "blue.500", boxShadow: "0 0 0 2px #3182ce" }}
          focusBorderColor="blue.500"
          isDisabled={!hospital_id}
          onKeyPress={(e) => {
            if (e.key === "Enter") {
              handleAddQualification();
            }
          }}
        />
        <Button
          colorScheme="blue"
          leftIcon={<FaPlus />}
          onClick={handleAddQualification}
          isDisabled={!hospital_id}
        >
          Add
        </Button>
      </Flex>

      {/* Search bar */}
      <InputGroup mb={4}>
        <InputLeftElement
          pointerEvents="none"
          children={<FaSearch color="gray.400" />}
        />
        <Input
          placeholder="Search qualification..."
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
              <Th color="white">Qualification</Th>
              <Th color="white">Status</Th>
              <Th color="white">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentData.map((q, index) => (
              <Tr key={q.qualification_id}>
                <Td>{(currentPage - 1) * pageSize + index + 1}</Td>
                <Td>
                  {editId === q.qualification_id ? (
                    <Input
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      autoFocus
                      onKeyPress={(e) => {
                        if (e.key === "Enter") {
                          handleEditQualification(q.qualification_id);
                        }
                        if (e.key === "Escape") {
                          setEditId(null);
                          setEditValue("");
                        }
                      }}
                    />
                  ) : (
                    q.qualification_name
                  )}
                </Td>
                <Td>
                  <Box
                    as="span"
                    color={q.is_active !== undefined ? (q.is_active ? "green.500" : "red.500") : "green.500"}
                    fontWeight="bold"
                  >
                    {q.is_active !== undefined ? (q.is_active ? "Active" : "Inactive") : "Active"}
                  </Box>
                </Td>
                <Td>
                  {editId === q.qualification_id ? (
                    <Flex gap={2}>
                      <Button
                        size="sm"
                        colorScheme="green"
                        onClick={() => handleEditQualification(q.qualification_id)}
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
                          setEditId(q.qualification_id);
                          setEditValue(q.qualification_name);
                        }}
                        isDisabled={q.is_active === false || !hospital_id}
                        aria-label="Edit qualification"
                      />
                      <IconButton
                        icon={<FaTrash />}
                        size="sm"
                        colorScheme="red"
                        onClick={() => handleDeleteQualification(q.qualification_id)}
                        isDisabled={q.is_active === false || !hospital_id}
                        aria-label="Delete qualification"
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
                    ? "No qualifications found matching your search" 
                    : "No qualifications added yet"}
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

export default AddQualification;