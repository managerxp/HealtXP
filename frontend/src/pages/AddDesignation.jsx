import React, { useState, useEffect, useMemo, useContext } from 'react';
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
} from '@chakra-ui/react';
import { FaSearch, FaPlus, FaEdit, FaTrash } from 'react-icons/fa';
import { masterDataAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext'; // Adjust path as needed

const AddDesignation = () => {
  const { user } = useAuth();
  const [designations, setDesignations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [newDesignation, setNewDesignation] = useState('');
  const [editId, setEditId] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const toast = useToast();

  const hospital_id = user?.hospital_id;

  useEffect(() => {
    if (hospital_id) {
      fetchDesignations();
    } else {
      setLoading(false);
      toast({
        title: 'Error',
        description: 'Hospital ID not found. Please login again.',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    }
  }, [hospital_id]);

  const fetchDesignations = async () => {
    try {
      setLoading(true);
      const response = await masterDataAPI.getAllDesignations(hospital_id);
      const data = response.data?.designations || response.data || [];
      setDesignations(data);
    } catch (error) {
      console.error('Error fetching designations:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch designations',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddDesignation = async () => {
    if (!newDesignation.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Designation name is required',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!hospital_id) {
      toast({
        title: 'Error',
        description: 'Hospital ID is missing',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const response = await masterDataAPI.addDesignation({
        designation: newDesignation.trim(),
        hospital_id: hospital_id,
      });
      
      if (response.status === 201 || response.status === 200) {
        toast({
          title: 'Success',
          description: 'Designation added successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        setNewDesignation('');
        fetchDesignations();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error('Error adding designation:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to add designation',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleEditDesignation = async (id) => {
    if (!editValue.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Designation name cannot be empty',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!hospital_id) {
      toast({
        title: 'Error',
        description: 'Hospital ID is missing',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const response = await masterDataAPI.updateDesignation(id, {
        designation: editValue.trim(),
        hospital_id: hospital_id,
      });
      
      if (response.status === 200) {
        toast({
          title: 'Success',
          description: 'Designation updated successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        setEditId(null);
        setEditValue('');
        fetchDesignations();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error('Error updating designation:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to update designation',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDeleteDesignation = async (id) => {
    if (!window.confirm('Are you sure you want to delete this designation?')) {
      return;
    }

    if (!hospital_id) {
      toast({
        title: 'Error',
        description: 'Hospital ID is missing',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const response = await masterDataAPI.deleteDesignation(id, hospital_id);
      if (response.status === 200) {
        toast({
          title: 'Deleted',
          description: 'Designation deleted successfully',
          status: 'info',
          duration: 3000,
          isClosable: true,
        });
        fetchDesignations();
        setCurrentPage(1);
      }
    } catch (error) {
      console.error('Error deleting designation:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to delete designation',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Filter + paginate
  const filtered = useMemo(
    () =>
      designations.filter((d) =>
        d.designation.toLowerCase().includes(search.toLowerCase())
      ),
    [designations, search]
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
            Please login again to access designation management.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box p={6}>
      <Heading size="lg" mb={4}>
        Manage Designations
      </Heading>

      {/* Show hospital info */}
      {hospital_id && (
        <Box mb={4} fontSize="sm" color="gray.600">
          Hospital ID: {hospital_id}
        </Box>
      )}

      {/* Add new designation form */}
      <Flex mb={6} gap={3}>
        <Input
          placeholder="Enter new designation"
          value={newDesignation}
          onChange={(e) => setNewDesignation(e.target.value)}
          borderColor="blue.400"
          boxShadow="0 0 0 1px #3182ce"
          _hover={{ borderColor: 'blue.500', boxShadow: '0 0 0 2px #3182ce' }}
          focusBorderColor="blue.500"
          isDisabled={!hospital_id}
          onKeyPress={(e) => {
            if (e.key === 'Enter') {
              handleAddDesignation();
            }
          }}
        />
        <Button
          colorScheme="blue"
          leftIcon={<FaPlus />}
          onClick={handleAddDesignation}
          isDisabled={!hospital_id}
        >
          Add
        </Button>
      </Flex>

      {/* Search bar */}
      <InputGroup mb={4}>
        <InputLeftElement pointerEvents="none" children={<FaSearch color="gray.400" />} />
        <Input
          placeholder="Search designation..."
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
              <Th color="white">Designation</Th>
              <Th color="white">Status</Th>
              <Th color="white">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {currentData.map((d, index) => (
              <Tr key={d.did}>
                <Td>{(currentPage - 1) * pageSize + index + 1}</Td>
                <Td>
                  {editId === d.did ? (
                    <Input
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      autoFocus
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          handleEditDesignation(d.did);
                        }
                        if (e.key === 'Escape') {
                          setEditId(null);
                          setEditValue('');
                        }
                      }}
                    />
                  ) : (
                    d.designation
                  )}
                </Td>
                <Td>
                  <Box
                    as="span"
                    color={d.is_active ? 'green.500' : 'red.500'}
                    fontWeight="bold"
                  >
                    {d.is_active ? 'Active' : 'Inactive'}
                  </Box>
                </Td>
                <Td>
                  {editId === d.did ? (
                    <Flex gap={2}>
                      <Button
                        size="sm"
                        colorScheme="green"
                        onClick={() => handleEditDesignation(d.did)}
                      >
                        Save
                      </Button>
                      <Button
                        size="sm"
                        colorScheme="gray"
                        onClick={() => {
                          setEditId(null);
                          setEditValue('');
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
                          setEditId(d.did);
                          setEditValue(d.designation);
                        }}
                        isDisabled={!d.is_active || !hospital_id}
                        aria-label="Edit designation"
                      />
                      <IconButton
                        icon={<FaTrash />}
                        size="sm"
                        colorScheme="red"
                        onClick={() => handleDeleteDesignation(d.did)}
                        isDisabled={!d.is_active || !hospital_id}
                        aria-label="Delete designation"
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
                    ? 'No designations found matching your search' 
                    : 'No designations added yet'}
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

export default AddDesignation;