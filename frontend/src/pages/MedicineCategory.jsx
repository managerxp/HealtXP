import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  useDisclosure,
  useToast,
  Badge,
  IconButton,
  Input,
  FormControl,
  FormLabel,
  Switch,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Card,
  CardHeader,
  CardBody,
  Flex,
  Spinner,
  Alert,
  AlertIcon,
  Container
} from '@chakra-ui/react';
import { AddIcon, EditIcon, DeleteIcon, ChevronLeftIcon, ChevronRightIcon } from '@chakra-ui/icons';

const MedicineCategories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState({
    category_name: '',
    is_active: true
  });
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(6);
  
  const { isOpen: isCreateOpen, onOpen: onCreateOpen, onClose: onCreateClose } = useDisclosure();
  const { isOpen: isEditOpen, onOpen: onEditOpen, onClose: onEditClose } = useDisclosure();
  const toast = useToast();

  // Fetch categories
  const fetchCategories = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_ORIGIN}/api/medicine-categories`);
      const result = await response.json();
      if (result.success) {
        setCategories(result.data);
      }
    } catch (error) {
      toast({
        title: 'Error fetching categories',
        status: 'error',
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  // Pagination calculations
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = categories.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(categories.length / itemsPerPage);

  // Change page
  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      category_name: '',
      is_active: true
    });
    setEditingCategory(null);
  };

  // Create category
  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      const response = await fetch(`${API_ORIGIN}/api/medicine-categories/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });
      
      const result = await response.json();
      
      if (result.success) {
        toast({
          title: 'Category created successfully',
          status: 'success',
          duration: 3000,
        });
        fetchCategories();
        onCreateClose();
        resetForm();
        setCurrentPage(1); // Reset to first page after creating new item
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast({
        title: 'Error creating category',
        description: error.message,
        status: 'error',
        duration: 3000,
      });
    } finally {
      setSaving(false);
    }
  };

  // Edit category
  const handleEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      const response = await fetch(`${API_ORIGIN}/api/medicine-categories/${editingCategory.category_id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });
      
      const result = await response.json();
      
      if (result.success) {
        toast({
          title: 'Category updated successfully',
          status: 'success',
          duration: 3000,
        });
        fetchCategories();
        onEditClose();
        resetForm();
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast({
        title: 'Error updating category',
        description: error.message,
        status: 'error',
        duration: 3000,
      });
    } finally {
      setSaving(false);
    }
  };

  // Open edit modal
  const openEditModal = (category) => {
    setEditingCategory(category);
    setFormData({
      category_name: category.category_name,
      is_active: category.is_active
    });
    onEditOpen();
  };

  // Delete category (soft delete)
  const handleDelete = async (categoryId) => {
    if (!window.confirm('Are you sure you want to delete this category?')) return;
    
    try {
      const response = await fetch(`${API_ORIGIN}/api/medicine-categories/${categoryId}`, {
        method: 'DELETE',
      });
      
      const result = await response.json();
      
      if (result.success) {
        toast({
          title: 'Category deleted successfully',
          status: 'success',
          duration: 3000,
        });
        fetchCategories();
        // If current page becomes empty after deletion, go to previous page
        if (currentItems.length === 1 && currentPage > 1) {
          setCurrentPage(currentPage - 1);
        }
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast({
        title: 'Error deleting category',
        description: error.message,
        status: 'error',
        duration: 3000,
      });
    }
  };

  // Generate page numbers
  const pageNumbers = [];
  for (let i = 1; i <= totalPages; i++) {
    pageNumbers.push(i);
  }

  return (
    <Container maxW="container.xl" py={8}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Card variant="elevated" bg="white" boxShadow="sm">
          <CardHeader>
            <Flex justify="space-between" align="center">
              <VStack align="start" spacing={1}>
                <Heading size="lg" color="gray.700">
                  Medicine Categories
                </Heading>
                <Text color="gray.500" fontSize="sm">
                  Manage medicine categories and their status
                </Text>
              </VStack>
              <Button
                leftIcon={<AddIcon />}
                colorScheme="blue"
                onClick={onCreateOpen}
                size="md"
              >
                Add Category
              </Button>
            </Flex>
          </CardHeader>
        </Card>

        {/* Categories Table */}
        <Card variant="elevated" bg="white" boxShadow="sm">
          <CardBody>
            {loading ? (
              <Flex justify="center" py={8}>
                <Spinner size="xl" color="blue.500" />
              </Flex>
            ) : categories.length === 0 ? (
              <Alert status="info" borderRadius="md">
                <AlertIcon />
                No medicine categories found. Create your first category!
              </Alert>
            ) : (
              <VStack spacing={4}>
                <Box overflowX="auto" w="100%">
                  <Table variant="simple" size="md">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th color="gray.600">Category Name</Th>
                        <Th color="gray.600">Status</Th>
                        <Th color="gray.600" textAlign="center">Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {currentItems.map((category) => (
                        <Tr key={category.category_id} _hover={{ bg: 'gray.50' }}>
                          <Td fontWeight="medium">{category.category_name}</Td>
                          <Td>
                            <Badge
                              colorScheme={category.is_active ? 'green' : 'red'}
                              variant="subtle"
                              borderRadius="full"
                              px={3}
                              py={1}
                            >
                              {category.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </Td>
                          <Td>
                            <HStack spacing={2} justify="center">
                              <IconButton
                                icon={<EditIcon />}
                                size="sm"
                                colorScheme="blue"
                                variant="ghost"
                                onClick={() => openEditModal(category)}
                                aria-label="Edit category"
                              />
                              <IconButton
                                icon={<DeleteIcon />}
                                size="sm"
                                colorScheme="red"
                                variant="ghost"
                                onClick={() => handleDelete(category.category_id)}
                                aria-label="Delete category"
                              />
                            </HStack>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>

                {/* Pagination */}
                {totalPages > 1 && (
                  <Flex justify="space-between" align="center" w="100%" pt={4}>
                    <Text color="gray.600" fontSize="sm">
                      Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, categories.length)} of {categories.length} entries
                    </Text>
                    <HStack spacing={2}>
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<ChevronLeftIcon />}
                        onClick={() => paginate(currentPage - 1)}
                        isDisabled={currentPage === 1}
                      >
                        Previous
                      </Button>
                      
                      {pageNumbers.map(number => (
                        <Button
                          key={number}
                          size="sm"
                          variant={currentPage === number ? "solid" : "outline"}
                          colorScheme={currentPage === number ? "blue" : "gray"}
                          onClick={() => paginate(number)}
                        >
                          {number}
                        </Button>
                      ))}
                      
                      <Button
                        size="sm"
                        variant="outline"
                        rightIcon={<ChevronRightIcon />}
                        onClick={() => paginate(currentPage + 1)}
                        isDisabled={currentPage === totalPages}
                      >
                        Next
                      </Button>
                    </HStack>
                  </Flex>
                )}
              </VStack>
            )}
          </CardBody>
        </Card>
      </VStack>

      {/* Create Category Modal */}
      <Modal isOpen={isCreateOpen} onClose={onCreateClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <form onSubmit={handleCreate}>
            <ModalHeader color="gray.700">Add New Category</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <VStack spacing={4}>
                <FormControl isRequired>
                  <FormLabel color="gray.600">Category Name</FormLabel>
                  <Input
                    name="category_name"
                    value={formData.category_name}
                    onChange={handleInputChange}
                    placeholder="Enter category name"
                    size="lg"
                    focusBorderColor="blue.500"
                  />
                </FormControl>
                <FormControl display="flex" alignItems="center">
                  <FormLabel mb="0" color="gray.600">
                    Active Status
                  </FormLabel>
                  <Switch
                    name="is_active"
                    isChecked={formData.is_active}
                    onChange={handleInputChange}
                    colorScheme="blue"
                    size="lg"
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter>
              <Button variant="outline" mr={3} onClick={onCreateClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                colorScheme="blue"
                isLoading={saving}
                loadingText="Creating..."
              >
                Create Category
              </Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>

      {/* Edit Category Modal */}
      <Modal isOpen={isEditOpen} onClose={onEditClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <form onSubmit={handleEdit}>
            <ModalHeader color="gray.700">Edit Category</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <VStack spacing={4}>
                <FormControl isRequired>
                  <FormLabel color="gray.600">Category Name</FormLabel>
                  <Input
                    name="category_name"
                    value={formData.category_name}
                    onChange={handleInputChange}
                    placeholder="Enter category name"
                    size="lg"
                    focusBorderColor="blue.500"
                  />
                </FormControl>
                <FormControl display="flex" alignItems="center">
                  <FormLabel mb="0" color="gray.600">
                    Active Status
                  </FormLabel>
                  <Switch
                    name="is_active"
                    isChecked={formData.is_active}
                    onChange={handleInputChange}
                    colorScheme="blue"
                    size="lg"
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter>
              <Button variant="outline" mr={3} onClick={onEditClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                colorScheme="blue"
                isLoading={saving}
                loadingText="Updating..."
              >
                Update Category
              </Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default MedicineCategories;