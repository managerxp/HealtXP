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
} from "@chakra-ui/react";
import { FaSearch, FaPlus, FaEdit, FaTrash } from "react-icons/fa";
import { masterDataAPI } from "../utils/api";
import { useAuth } from "../context/AuthContext";

const AddRole = () => {
  const { user } = useAuth(); 
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [newRole, setNewRole] = useState("");
  const [editId, setEditId] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const toast = useToast();

  const hospital_id = user?.hospital_id; 

  useEffect(() => {
    if (hospital_id) {
      fetchRoles();
    } else {
      toast({
        title: "Error",
        description: "Hospital ID not found. Please login again.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  }, [hospital_id]);

  const fetchRoles = async () => {
    try {
      setLoading(true);
      // Pass hospital_id to get roles for specific hospital
      const response = await masterDataAPI.getAllRoles(hospital_id);
      const data = response.data?.roles || response.data || [];
      setRoles(data);
    } catch (error) {
      console.error("Error fetching roles:", error);
      toast({
        title: "Error",
        description: "Failed to fetch roles",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddRole = async () => {
    if (!newRole.trim()) {
      toast({
        title: "Validation Error",
        description: "Role name is required",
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
      const response = await masterDataAPI.addRole({ 
        role: newRole.trim(),
        hospital_id: hospital_id // Include hospital_id in the request
      });
      
      if (response.status === 201 || response.status === 200) {
        toast({
          title: "Success",
          description: "Role added successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setNewRole("");
        fetchRoles();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error adding role:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to add role",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleEditRole = async (id) => {
    if (!editValue.trim()) {
      toast({
        title: "Validation Error",
        description: "Role name cannot be empty",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const response = await masterDataAPI.updateRole(id, { 
        role: editValue.trim(),
        hospital_id: hospital_id // Include hospital_id in the request
      });
      
      if (response.status === 200) {
        toast({
          title: "Success",
          description: "Role updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setEditId(null);
        setEditValue("");
        fetchRoles();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error updating role:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to update role",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDeleteRole = async (id) => {
    if (!window.confirm("Are you sure you want to delete this role?")) {
      return;
    }

    try {
      const response = await masterDataAPI.deleteRole(id);
      if (response.status === 200) {
        toast({
          title: "Deleted",
          description: "Role deleted successfully",
          status: "info",
          duration: 3000,
          isClosable: true,
        });
        fetchRoles();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error("Error deleting role:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to delete role",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Filter + paginate using useMemo
  const filtered = useMemo(
    () => roles.filter((r) => r.role.toLowerCase().includes(search.toLowerCase())),
    [roles, search]
  );

  const totalPages = Math.ceil(filtered.length / pageSize);
  const currentData = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <Box p={6}>
      <Heading size="lg" mb={4}>
        Manage Roles
      </Heading>

      {/* Show hospital info */}
      {hospital_id && (
        <Box mb={4} fontSize="sm" color="gray.600">
          Hospital ID: {hospital_id}
        </Box>
      )}

      {/* Add new role */}
      <Flex mb={6} gap={3}>
        <Input
          placeholder="Enter new role"
          value={newRole}
          onChange={(e) => setNewRole(e.target.value)}
          borderColor="blue.400"
          boxShadow="0 0 0 1px #3182ce"
          _hover={{ borderColor: "blue.500", boxShadow: "0 0 0 2px #3182ce" }}
          focusBorderColor="blue.500"
          isDisabled={!hospital_id}
        />
        <Button 
          colorScheme="blue" 
          leftIcon={<FaPlus />} 
          onClick={handleAddRole}
          isDisabled={!hospital_id}
        >
          Add
        </Button>
      </Flex>

      {/* Search bar */}
      <InputGroup mb={4}>
        <InputLeftElement pointerEvents="none" children={<FaSearch color="gray.400" />} />
        <Input
          placeholder="Search role..."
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
      ) : !hospital_id ? (
        <Center py={10}>
          <Box textAlign="center" color="red.500">
            <Heading size="md">Hospital ID not found</Heading>
            <p>Please login again to access roles</p>
          </Box>
        </Center>
      ) : (
        <Table variant="striped" colorScheme="gray">
          <Thead bgGradient="linear(to-r, teal.500, blue.500)">
            <Tr>
              <Th color="white">#</Th>
              <Th color="white">Role</Th>
              <Th color="white">Status</Th>
              <Th color="white">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentData.map((r, index) => (
              <Tr key={r.rid}>
                <Td>{(currentPage - 1) * pageSize + index + 1}</Td>
                <Td>
                  {editId === r.rid ? (
                    <Input 
                      value={editValue} 
                      onChange={(e) => setEditValue(e.target.value)}
                      autoFocus
                    />
                  ) : (
                    r.role
                  )}
                </Td>
                <Td>
                  <Box 
                    as="span" 
                    color={r.is_active ? "green.500" : "red.500"}
                    fontWeight="bold"
                  >
                    {r.is_active ? "Active" : "Inactive"}
                  </Box>
                </Td>
                <Td>
                  {editId === r.rid ? (
                    <Flex gap={2}>
                      <Button size="sm" colorScheme="green" onClick={() => handleEditRole(r.rid)}>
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
                          setEditId(r.rid);
                          setEditValue(r.role);
                        }}
                        isDisabled={!r.is_active}
                      />
                      <IconButton
                        icon={<FaTrash />}
                        size="sm"
                        colorScheme="red"
                        onClick={() => handleDeleteRole(r.rid)}
                        isDisabled={!r.is_active}
                      />
                    </Flex>
                  )}
                </Td>
              </Tr>
            ))}

            {currentData.length === 0 && (
              <Tr>
                <Td colSpan={4} textAlign="center">
                  {search ? "No roles found matching your search" : "No roles added yet"}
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

export default AddRole;