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
import { masterDataAPI } from "../utils/api";
import { useAuth } from "../context/AuthContext"; // Adjust path as needed

const AddDepartment = () => {
  const { user } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [newDepartment, setNewDepartment] = useState("");
  const [editId, setEditId] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const toast = useToast();

  const hospital_id = user?.hospital_id;

  useEffect(() => {
    if (hospital_id) {
      fetchDepartments();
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

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const response = await masterDataAPI.getAllDepartments(hospital_id);
      const data = response.data?.departments || response.data || [];
      setDepartments(data);
    } catch (error) {
      console.error("Error fetching departments:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to fetch departments",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddDepartment = async () => {
    if (!newDepartment.trim()) {
      toast({
        title: "Validation Error",
        description: "Department name is required",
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
      const response = await masterDataAPI.addDepartment({
        department: newDepartment.trim(),
        hospital_id: hospital_id,
      });
      
      if (response.status === 201 || response.status === 200) {
        toast({
          title: "Success",
          description: "Department added successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setNewDepartment("");
        fetchDepartments();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error adding department:", error);
      toast({
        title: "Failed",
        description: error.response?.data?.message || "Failed to add department",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleEditDepartment = async (id) => {
    if (!editValue.trim()) {
      toast({
        title: "Validation Error",
        description: "Department name cannot be empty",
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
      const response = await masterDataAPI.updateDepartment(id, {
        department: editValue.trim(),
        hospital_id: hospital_id,
      });
      
      if (response.status === 200) {
        toast({
          title: "Success",
          description: "Department updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setEditId(null);
        setEditValue("");
        fetchDepartments();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error updating department:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to update department",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDeleteDepartment = async (id) => {
    if (!window.confirm("Are you sure you want to delete this department?")) {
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
      const response = await masterDataAPI.deleteDepartment(id, hospital_id);
      if (response.status === 200) {
        toast({
          title: "Deleted",
          description: "Department deleted successfully",
          status: "info",
          duration: 3000,
          isClosable: true,
        });
        fetchDepartments();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error deleting department:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to delete department",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Filter departments based on search term
  const filtered = useMemo(
    () =>
      departments.filter((d) =>
        d.department.toLowerCase().includes(search.toLowerCase())
      ),
    [departments, search]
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
            Please login again to access department management.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box p={6}>
      <Heading size="lg" mb={4}>
        Manage Departments
      </Heading>

      {/* Show hospital info */}
      {hospital_id && (
        <Box mb={4} fontSize="sm" color="gray.600">
          Hospital ID: {hospital_id}
        </Box>
      )}

      {/* Add new department */}
      <Flex mb={6} gap={3}>
        <Input
          placeholder="Enter new department"
          value={newDepartment}
          onChange={(e) => setNewDepartment(e.target.value)}
          borderColor="blue.400"
          boxShadow="0 0 0 1px #3182ce"
          _hover={{
            borderColor: "blue.500",
            boxShadow: "0 0 0 2px #3182ce",
          }}
          focusBorderColor="blue.500"
          isDisabled={!hospital_id}
          onKeyPress={(e) => {
            if (e.key === 'Enter') {
              handleAddDepartment();
            }
          }}
        />
        <Button
          colorScheme="blue"
          leftIcon={<FaPlus />}
          onClick={handleAddDepartment}
          isDisabled={!hospital_id}
        >
          Add
        </Button>
      </Flex>

      {/* Search */}
      <InputGroup mb={4}>
        <InputLeftElement
          pointerEvents="none"
          children={<FaSearch color="gray.400" />}
        />
        <Input
          placeholder="Search department..."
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
              <Th color="white">Department</Th>
              <Th color="white">Status</Th>
              <Th color="white">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentData.map((d, index) => (
              <Tr key={d.dept_id}>
                <Td>{(currentPage - 1) * pageSize + index + 1}</Td>
                <Td>
                  {editId === d.dept_id ? (
                    <Input
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      autoFocus
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          handleEditDepartment(d.dept_id);
                        }
                        if (e.key === 'Escape') {
                          setEditId(null);
                          setEditValue("");
                        }
                      }}
                    />
                  ) : (
                    d.department
                  )}
                </Td>
                <Td>
                  <Box
                    as="span"
                    color={d.is_active ? "green.500" : "red.500"}
                    fontWeight="bold"
                  >
                    {d.is_active ? "Active" : "Inactive"}
                  </Box>
                </Td>
                <Td>
                  {editId === d.dept_id ? (
                    <Flex gap={2}>
                      <Button
                        size="sm"
                        colorScheme="green"
                        onClick={() => handleEditDepartment(d.dept_id)}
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
                          setEditId(d.dept_id);
                          setEditValue(d.department);
                        }}
                        isDisabled={!d.is_active || !hospital_id}
                        aria-label="Edit department"
                      />
                      <IconButton
                        icon={<FaTrash />}
                        size="sm"
                        colorScheme="red"
                        onClick={() => handleDeleteDepartment(d.dept_id)}
                        isDisabled={!d.is_active || !hospital_id}
                        aria-label="Delete department"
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
                    ? "No departments found matching your search" 
                    : "No departments added yet"}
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

export default AddDepartment;