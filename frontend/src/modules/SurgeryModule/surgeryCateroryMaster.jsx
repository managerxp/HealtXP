import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Box,
  Container,
  VStack,
  Heading,
  Text,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  HStack,
  Select,
  Flex,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Textarea,
  Switch,
  useToast,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  SimpleGrid,
  Card,
  CardBody,
  Spinner,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Tooltip,
  Icon,
} from '@chakra-ui/react';
import {
  SearchIcon,
  AddIcon,
  EditIcon,
  DeleteIcon,
  ViewIcon,
  ChevronDownIcon,
  RepeatIcon,
  CheckCircleIcon,
  WarningIcon,
} from '@chakra-ui/icons';

import {
  CARD_BOX,
  TH_STYLE,
  BTN_PRIMARY,
  BTN_OUTLINE,
  SurgeryPageHeader,
} from './surgeryUiTheme';

const API_BASE_URL = import.meta.env.VITE_API_URL;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('authToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);


const SurgeryCategoryManagement = () => {
  // State Management
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [formData, setFormData] = useState({
    category_name: '',
    description: '',
    is_active: true,
  });

  // Modal and Dialog Hooks
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
  const cancelRef = React.useRef();
  const toast = useToast();

  // ==================== API FUNCTIONS ====================
  
  // Fetch all categories
  const fetchCategories = async () => {
    setLoading(true);
    try {
      const params = {
        page: currentPage,
        limit: 10,
      };
      if (searchTerm) params.search = searchTerm;
      if (statusFilter !== 'all') params.is_active = statusFilter === 'active';

      const response = await api.get('/surgery-category', { params });
      setCategories(response.data.data);
      setTotalPages(response.data.pagination.total_pages);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch categories',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Create new category
  const createCategory = async (data) => {
    try {
      const response = await api.post('/surgery-category', data);
      toast({
        title: 'Success',
        description: 'Category created successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  };

  // Update category
  const updateCategory = async (id, data) => {
    try {
      const response = await api.put(`/surgery-category/${id}`, data);
      toast({
        title: 'Success',
        description: 'Category updated successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  };

  // Delete (deactivate) category
  const deleteCategory = async (id) => {
    try {
      const response = await api.delete(`/surgery-category/${id}`);
      toast({
        title: 'Success',
        description: 'Category deactivated successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  };

  // Reactivate category
  const reactivateCategory = async (id) => {
    try {
      const response = await api.patch(`/surgery-category/${id}/reactivate`);
      toast({
        title: 'Success',
        description: 'Category reactivated successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  };

  // ==================== HANDLER FUNCTIONS ====================
  
  useEffect(() => {
    fetchCategories();
  }, [currentPage, searchTerm, statusFilter]);

  const handleInputChange = (e) => {
    const { name, value, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'is_active' ? checked : value,
    }));
  };

  const handleSubmit = async () => {
    if (!formData.category_name.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Category name is required',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      if (selectedCategory) {
        await updateCategory(selectedCategory.category_id, {
          ...formData,
          updated_by: 1, // Replace with actual user ID
        });
      } else {
        await createCategory({
          ...formData,
          created_by: 1, // Replace with actual user ID
        });
      }
      onClose();
      resetForm();
      fetchCategories();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Operation failed',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDelete = async () => {
    try {
      await deleteCategory(selectedCategory.category_id);
      onDeleteClose();
      fetchCategories();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to delete category',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleReactivate = async (id) => {
    try {
      await reactivateCategory(id);
      fetchCategories();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to reactivate category',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const resetForm = () => {
    setFormData({
      category_name: '',
      description: '',
      is_active: true,
    });
    setSelectedCategory(null);
  };

  const handleEdit = (category) => {
    setSelectedCategory(category);
    setFormData({
      category_name: category.category_name,
      description: category.description || '',
      is_active: category.is_active,
    });
    onOpen();
  };

  const handleView = (category) => {
    setSelectedCategory(category);
    onViewOpen();
  };

  const handleDeleteClick = (category) => {
    setSelectedCategory(category);
    onDeleteOpen();
  };

  // Statistics
  const totalCategories = categories.length;
  const activeCategories = categories.filter(c => c.is_active).length;
  const inactiveCategories = categories.filter(c => !c.is_active).length;

  // ==================== RENDER ====================
  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        {/* Header Section */}
        <SurgeryPageHeader
          title="Surgery Categories"
          count={totalCategories}
          subtitle="Manage all surgery procedure categories"
          rightContent={
            <Button
              leftIcon={<AddIcon boxSize={2.5} />}
              {...BTN_PRIMARY}
              onClick={() => {
                resetForm();
                onOpen();
              }}
            >
              Add New Category
            </Button>
          }
        />

        {/* Statistics Cards */}
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing="12px">
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em">Total Categories</Text>
            <Text fontSize="22px" fontWeight="700" color="#1a73e8" mt={1}>{totalCategories}</Text>
            <Text fontSize="11px" color="#7f8c9b" mt={0.5}>All categories</Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em">Active Categories</Text>
            <Text fontSize="22px" fontWeight="700" color="#27ae60" mt={1}>{activeCategories}</Text>
            <Text fontSize="11px" color="#7f8c9b" mt={0.5}>
              <CheckCircleIcon boxSize={3} mr={1} />
              Currently active
            </Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em">Inactive Categories</Text>
            <Text fontSize="22px" fontWeight="700" color="#d97706" mt={1}>{inactiveCategories}</Text>
            <Text fontSize="11px" color="#7f8c9b" mt={0.5}>
              <WarningIcon boxSize={3} mr={1} />
              Deactivated
            </Text>
          </Box>
        </SimpleGrid>

        {/* Filters Section */}
        <Box {...CARD_BOX} px="14px" py="10px">
          <Flex gap={3} wrap="wrap" align="center">
            <InputGroup maxW="320px" size="sm">
              <InputLeftElement pointerEvents="none">
                <SearchIcon color="#b0b8c4" />
              </InputLeftElement>
              <Input
                placeholder="Search categories..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                borderColor="#e8ecf1"
                borderRadius="6px"
                fontSize="13px"
              />
            </InputGroup>
            <Select
              maxW="180px"
              size="sm"
              borderColor="#e8ecf1"
              borderRadius="6px"
              fontSize="12px"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
            <Button
              {...BTN_OUTLINE}
              leftIcon={<RepeatIcon boxSize={3} />}
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('all');
                setCurrentPage(1);
              }}
            >
              Reset Filters
            </Button>
          </Flex>
        </Box>

        {/* Table Section */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden" overflowX="auto">
          {loading ? (
            <Flex justify="center" align="center" py="60px">
              <Spinner size="md" color="#1a73e8" />
            </Flex>
          ) : (
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
                  <Th {...TH_STYLE}>ID</Th>
                  <Th {...TH_STYLE}>Category Name</Th>
                  <Th {...TH_STYLE}>Description</Th>
                  <Th {...TH_STYLE}>Status</Th>
                  <Th {...TH_STYLE}>Created At</Th>
                  <Th {...TH_STYLE}>Actions</Th>
                </Tr>
              </Thead>
                <Tbody>
                  {categories.map((category) => (
                    <Tr key={category.category_id}>
                      <Td fontWeight="medium">{category.category_id}</Td>
                      <Td>
                        <Text fontWeight="semibold">{category.category_name}</Text>
                      </Td>
                      <Td>
                        <Text noOfLines={2} maxW="300px">
                          {category.description || '-'}
                        </Text>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={category.is_active ? 'green' : 'gray'}
                          variant="solid"
                          px={2}
                          py={1}
                          borderRadius="full"
                        >
                          {category.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </Td>
                      <Td>
                        <Text fontSize="sm">
                          {new Date(category.created_at).toLocaleDateString()}
                        </Text>
                      </Td>
                      <Td>
                        <HStack spacing={2}>
                          <Tooltip label="View Details">
                            <IconButton
                              size="sm"
                              icon={<ViewIcon />}
                              onClick={() => handleView(category)}
                              variant="ghost"
                              colorScheme="blue"
                            />
                          </Tooltip>
                          <Tooltip label="Edit">
                            <IconButton
                              size="sm"
                              icon={<EditIcon />}
                              onClick={() => handleEdit(category)}
                              variant="ghost"
                              colorScheme="green"
                            />
                          </Tooltip>
                          {category.is_active ? (
                            <Tooltip label="Deactivate">
                              <IconButton
                                size="sm"
                                icon={<DeleteIcon />}
                                onClick={() => handleDeleteClick(category)}
                                variant="ghost"
                                colorScheme="red"
                              />
                            </Tooltip>
                          ) : (
                            <Tooltip label="Reactivate">
                              <IconButton
                                size="sm"
                                icon={<RepeatIcon />}
                                onClick={() => handleReactivate(category.category_id)}
                                variant="ghost"
                                colorScheme="orange"
                              />
                            </Tooltip>
                          )}
                          <Menu>
                            <MenuButton
                              as={IconButton}
                              size="sm"
                              icon={<ChevronDownIcon />}
                              variant="ghost"
                            />
                            <MenuList>
                              <MenuItem onClick={() => handleView(category)}>
                                View Details
                              </MenuItem>
                              <MenuItem onClick={() => handleEdit(category)}>
                                Edit Category
                              </MenuItem>
                              {category.is_active ? (
                                <MenuItem onClick={() => handleDeleteClick(category)} color="red.500">
                                  Deactivate
                                </MenuItem>
                              ) : (
                                <MenuItem onClick={() => handleReactivate(category.category_id)}>
                                  Reactivate
                                </MenuItem>
                              )}
                            </MenuList>
                          </Menu>
                        </HStack>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <Flex justify="center" align="center" p={4} gap={2}>
                <Button
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  isDisabled={currentPage === 1}
                >
                  Previous
                </Button>
                <Text mx={4}>
                  Page {currentPage} of {totalPages}
                </Text>
                <Button
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  isDisabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </Flex>
            )}
          </Box>
        </VStack>

      {/* Create/Edit Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            {selectedCategory ? 'Edit Category' : 'Create New Category'}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel>Category Name</FormLabel>
                <Input
                  name="category_name"
                  value={formData.category_name}
                  onChange={handleInputChange}
                  placeholder="Enter category name"
                />
              </FormControl>
              <FormControl>
                <FormLabel>Description</FormLabel>
                <Textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Enter description (optional)"
                  rows={4}
                />
              </FormControl>
              <FormControl>
                <FormLabel>Status</FormLabel>
                <Switch
                  name="is_active"
                  isChecked={formData.is_active}
                  onChange={handleInputChange}
                  colorScheme="green"
                />
                <Text ml={3} display="inline-block" fontSize="sm" color="gray.600">
                  {formData.is_active ? 'Active' : 'Inactive'}
                </Text>
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button colorScheme="blue" onClick={handleSubmit}>
              {selectedCategory ? 'Update' : 'Create'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* View Modal */}
      <Modal isOpen={isViewOpen} onClose={onViewClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Category Details</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {selectedCategory && (
              <VStack align="stretch" spacing={4}>
                <Box>
                  <Text fontWeight="bold" color="gray.600" mb={1}>
                    Category Name
                  </Text>
                  <Text fontSize="lg">{selectedCategory.category_name}</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold" color="gray.600" mb={1}>
                    Description
                  </Text>
                  <Text>{selectedCategory.description || 'No description provided'}</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold" color="gray.600" mb={1}>
                    Status
                  </Text>
                  <Badge
                    colorScheme={selectedCategory.is_active ? 'green' : 'gray'}
                    fontSize="md"
                    px={3}
                    py={1}
                    borderRadius="full"
                  >
                    {selectedCategory.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </Box>
                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontWeight="bold" color="gray.600" mb={1}>
                      Created At
                    </Text>
                    <Text fontSize="sm">
                      {new Date(selectedCategory.created_at).toLocaleString()}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontWeight="bold" color="gray.600" mb={1}>
                      Last Updated
                    </Text>
                    <Text fontSize="sm">
                      {new Date(selectedCategory.updated_at).toLocaleString()}
                    </Text>
                  </Box>
                </SimpleGrid>
                {selectedCategory.created_by_name && (
                  <Box>
                    <Text fontWeight="bold" color="gray.600" mb={1}>
                      Created By
                    </Text>
                    <Text fontSize="sm">{selectedCategory.created_by_name}</Text>
                  </Box>
                )}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button onClick={onViewClose}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Deactivate Category
            </AlertDialogHeader>
            <AlertDialogBody>
              Are you sure you want to deactivate "{selectedCategory?.category_name}"?
              This category will be marked as inactive but can be reactivated later.
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onDeleteClose}>
                Cancel
              </Button>
              <Button colorScheme="red" onClick={handleDelete} ml={3}>
                Deactivate
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default SurgeryCategoryManagement;