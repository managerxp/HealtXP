import { API_ORIGIN } from '../../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Input,
  Select,
  Checkbox,
  VStack,
  HStack,
  useDisclosure,
  useToast,
  Spinner,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  Badge,
  Card,
  CardBody,
  Grid,
  GridItem,
  Text,
  Flex,
  IconButton,
  Tooltip,
  Divider,
  useColorModeValue,
  SimpleGrid 
} from '@chakra-ui/react';
import { AddIcon, EditIcon, ViewIcon } from '@chakra-ui/icons';
import axios from 'axios';
import { format } from 'date-fns';
import { useAuth } from '../../context/AuthContext';

const API_BASE_URL = `${API_ORIGIN}/api`;

const IssuableItemsPriceManagement = () => {
  const { user } = useAuth();
  // Get currency from user context - no fallback
  const currency = user?.currency ;
  const [prices, setPrices] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedHospital, setSelectedHospital] = useState(user?.hospital_id || 1);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterItem, setFilterItem] = useState('');

  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isViewOpen,
    onOpen: onViewOpen,
    onClose: onViewClose,
  } = useDisclosure();
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();
  const cancelRef = React.useRef();

  const toast = useToast();
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');

  const [formData, setFormData] = useState({
    hospital_id: user?.hospital_id || 1,
    item_id: '',
    pack_size: '',
    price: '',
    is_unit_applicable: true,
    unit_price: '',
    effective_from: '',
    effective_to: '',
    created_by: user?.employee_id || 1,
  });

  const [viewData, setViewData] = useState(null);

  // Fetch items when hospital changes
  useEffect(() => {
    if (selectedHospital) {
      fetchItems();
    }
  }, [selectedHospital]);

  // Fetch prices when hospital or filters change
  useEffect(() => {
    if (selectedHospital) {
      fetchPrices();
    }
  }, [selectedHospital, filterItem]);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${API_BASE_URL}/items-master?hospital_id=${selectedHospital}`
      );
      if (response.data.success) {
        setItems(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching items:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch items',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchPrices = async () => {
    try {
      setLoading(true);
      let url = `${API_BASE_URL}/issuable-items-prices?hospital_id=${user?.hospital_id }`;
      if (filterItem) {
        url += `&item_id=${filterItem}`;
      }
      const response = await axios.get(url);
      if (response.data.success) {
        setPrices(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching prices:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch prices',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      
      // Prepare data - if is_unit_applicable is false, set unit_price to null
      const submitData = {
        ...formData,
        unit_price: formData.is_unit_applicable ? formData.unit_price : null,
      };

      const url = editingId
        ? `${API_BASE_URL}/issuable-items-prices/${editingId}`
        : `${API_BASE_URL}/issuable-items-prices`;

      const method = editingId ? 'put' : 'post';
      const response = await axios[method](url, submitData);

      if (response.data.success) {
        toast({
          title: 'Success',
          description: editingId
            ? 'Price entry updated successfully'
            : 'Price entry created successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        onClose();
        resetForm();
        fetchPrices();
      }
    } catch (error) {
      console.error('Error saving price:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to save price entry',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (price) => {
    setEditingId(price.id);
    setFormData({
      hospital_id: price.hospital_id,
      item_id: price.item_id,
      pack_size: price.pack_size,
      price: price.price,
      is_unit_applicable: price.is_unit_applicable,
      unit_price: price.unit_price || '',
      effective_from: format(new Date(price.effective_from), "yyyy-MM-dd'T'HH:mm"),
      effective_to: price.effective_to ? format(new Date(price.effective_to), "yyyy-MM-dd'T'HH:mm") : '',
      created_by: price.created_by || user?.employee_id || 1,
    });
    onOpen();
  };

  const handleView = (price) => {
    setViewData(price);
    onViewOpen();
  };

  const handleDelete = async () => {
    try {
      setLoading(true);
      const response = await axios.delete(
        `${API_BASE_URL}/issuable-items-prices/${editingId}`
      );
      if (response.data.success) {
        toast({
          title: 'Success',
          description: 'Price entry deleted successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        onDeleteClose();
        fetchPrices();
      }
    } catch (error) {
      console.error('Error deleting price:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete price entry',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      hospital_id: user?.hospital_id ,
      item_id: '',
      pack_size: '',
      price: '',
      is_unit_applicable: true,
      unit_price: '',
      effective_from: '',
      effective_to: '',
      created_by: user?.id ,
    });
  };

  const handleAddNew = () => {
    resetForm();
    onOpen();
  };

  const getItemName = (itemId) => {
    const item = items.find((i) => i.item_id === itemId);
    return item ? item.item_name : 'N/A';
  };

  const getItemCode = (itemId) => {
    const item = items.find((i) => i.item_id === itemId);
    return item ? item.item_code : 'N/A';
  };

  const filteredPrices = prices.filter((price) => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      getItemName(price.item_id).toLowerCase().includes(searchLower) ||
      price.pack_size.toLowerCase().includes(searchLower) ||
      price.price.toString().includes(searchLower)
    );
  });

  // Helper function to format currency
  const formatCurrency = (amount) => {
    if (!amount && amount !== 0) return 'N/A';
    // If currency is available, use it; otherwise just show the number
    return currency ? `${currency} ${parseFloat(amount).toFixed(2)}` : parseFloat(amount).toFixed(2);
  };

  return (
    <Container maxW="container.xl" py={8}>
      <Card bg={bgColor} boxShadow="lg" borderRadius="lg">
        <CardBody>
          <VStack spacing={6} align="stretch">
            {/* Header */}
            <Flex justify="space-between" align="center">
              <Box>
                <Heading size="lg" color="blue.600">
                  Issuable Items Price Management
                </Heading>
                <Text color="gray.500" fontSize="sm" mt={1}>
                  Manage pricing for issuable items across hospitals
                </Text>
              </Box>
              <Button
                leftIcon={<AddIcon />}
                colorScheme="blue"
                onClick={handleAddNew}
                size="md"
                borderRadius="full"
              >
                Add New Price
              </Button>
            </Flex>

            <Divider />

            {/* Filters */}
            <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={4}>
              <GridItem>
                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="medium">
                    Search
                  </FormLabel>
                  <Input
                    placeholder="Search by item, pack size..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    size="md"
                    borderRadius="lg"
                    focusBorderColor="blue.500"
                  />
                </FormControl>
              </GridItem>
              <GridItem>
                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="medium">
                    Filter by Item
                  </FormLabel>
                  <Select
                    placeholder="All Items"
                    value={filterItem}
                    onChange={(e) => setFilterItem(e.target.value)}
                    size="md"
                    borderRadius="lg"
                    focusBorderColor="blue.500"
                  >
                    {items.map((item) => (
                      <option key={item.item_id} value={item.item_id}>
                        {item.item_name} ({item.item_code})
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </GridItem>
            </Grid>

            {/* Table */}
            {loading ? (
              <Flex justify="center" py={10}>
                <Spinner size="xl" color="blue.500" />
              </Flex>
            ) : (
              <Box overflowX="auto" borderRadius="lg" border="1px" borderColor={borderColor}>
                <Table variant="simple" size="md">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th>Item Code</Th>
                      <Th>Item Name</Th>
                      <Th>Pack Size</Th>
                      <Th isNumeric>Price</Th>
                      <Th isNumeric>Unit Price</Th>
                      <Th>Effective From</Th>
                      <Th>Effective To</Th>
                      <Th>Status</Th>
                      <Th textAlign="center">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filteredPrices.length === 0 ? (
                      <Tr>
                        <Td colSpan={9} textAlign="center" py={10}>
                          <Text color="gray.500">No prices found</Text>
                          <Button
                            size="sm"
                            colorScheme="blue"
                            variant="link"
                            onClick={handleAddNew}
                            mt={2}
                          >
                            Add your first price entry
                          </Button>
                        </Td>
                      </Tr>
                    ) : (
                      filteredPrices.map((price) => {
                        const isActive = !price.effective_to || new Date(price.effective_to) > new Date();
                        return (
                          <Tr key={price.id} _hover={{ bg: 'gray.50' }}>
                            <Td fontWeight="medium">{getItemCode(price.item_id)}</Td>
                            <Td>{getItemName(price.item_id)}</Td>
                            <Td>{price.pack_size}</Td>
                            <Td isNumeric fontWeight="bold" color="blue.600">
                              {formatCurrency(price.price)}
                            </Td>
                            <Td isNumeric>
                              {price.is_unit_applicable && price.unit_price 
                                ? formatCurrency(price.unit_price)
                                : 'N/A'}
                            </Td>
                            <Td fontSize="sm">
                              {format(new Date(price.effective_from), 'MMM dd, yyyy')}
                            </Td>
                            <Td fontSize="sm">
                              {price.effective_to
                                ? format(new Date(price.effective_to), 'MMM dd, yyyy')
                                : 'N/A'}
                            </Td>
                            <Td>
                              <Badge
                                colorScheme={isActive ? 'green' : 'red'}
                                variant="solid"
                                borderRadius="full"
                                px={3}
                                py={1}
                              >
                                {isActive ? 'Active' : 'Inactive'}
                              </Badge>
                            </Td>
                            <Td>
                              <HStack spacing={2} justify="center">
                                <Tooltip label="View Details">
                                  <IconButton
                                    size="sm"
                                    icon={<ViewIcon />}
                                    onClick={() => handleView(price)}
                                    variant="ghost"
                                    colorScheme="blue"
                                    aria-label="View"
                                  />
                                </Tooltip>
                                <Tooltip label="Edit">
                                  <IconButton
                                    size="sm"
                                    icon={<EditIcon />}
                                    onClick={() => handleEdit(price)}
                                    variant="ghost"
                                    colorScheme="green"
                                    aria-label="Edit"
                                  />
                                </Tooltip>
                              </HStack>
                            </Td>
                          </Tr>
                        );
                      })
                    )}
                  </Tbody>
                </Table>
              </Box>
            )}
          </VStack>
        </CardBody>
      </Card>

      {/* Create/Edit Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader bg="blue.50" borderTopRadius="xl">
            {editingId ? 'Edit Price Entry' : 'Create New Price Entry'}
          </ModalHeader>
          <ModalCloseButton />
          <form onSubmit={handleSubmit}>
            <ModalBody py={6}>
              <VStack spacing={4}>
                <FormControl isRequired>
                  <FormLabel fontWeight="medium">Item</FormLabel>
                  <Select
                    name="item_id"
                    value={formData.item_id}
                    onChange={handleInputChange}
                    placeholder="Select Item"
                    size="md"
                    borderRadius="lg"
                    focusBorderColor="blue.500"
                  >
                    {items.map((item) => (
                      <option key={item.item_id} value={item.item_id}>
                        {item.item_name} - {item.item_code}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontWeight="medium">Pack Size</FormLabel>
                  <Input
                    name="pack_size"
                    value={formData.pack_size}
                    onChange={handleInputChange}
                    placeholder="e.g., Box of 50, Strip of 10"
                    size="md"
                    borderRadius="lg"
                    focusBorderColor="blue.500"
                  />
                </FormControl>

                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4} w="full">
                  <FormControl isRequired>
                    <FormLabel fontWeight="medium">Price (Pack)</FormLabel>
                    <Input
                      name="price"
                      type="number"
                      step="0.01"
                      value={formData.price}
                      onChange={handleInputChange}
                      placeholder="0.00"
                      size="md"
                      borderRadius="lg"
                      focusBorderColor="blue.500"
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontWeight="medium">Unit Price</FormLabel>
                    <Input
                      name="unit_price"
                      type="number"
                      step="0.01"
                      value={formData.unit_price}
                      onChange={handleInputChange}
                      placeholder="0.00"
                      size="md"
                      borderRadius="lg"
                      focusBorderColor="blue.500"
                      isDisabled={!formData.is_unit_applicable}
                    />
                  </FormControl>
                </Grid>

                <FormControl>
                  <Checkbox
                    name="is_unit_applicable"
                    isChecked={formData.is_unit_applicable}
                    onChange={handleInputChange}
                    colorScheme="blue"
                    size="lg"
                  >
                    Unit Price Applicable
                  </Checkbox>
                </FormControl>

                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4} w="full">
                  <FormControl isRequired>
                    <FormLabel fontWeight="medium">Effective From</FormLabel>
                    <Input
                      name="effective_from"
                      type="datetime-local"
                      value={formData.effective_from}
                      onChange={handleInputChange}
                      size="md"
                      borderRadius="lg"
                      focusBorderColor="blue.500"
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontWeight="medium">Effective To</FormLabel>
                    <Input
                      name="effective_to"
                      type="datetime-local"
                      value={formData.effective_to}
                      onChange={handleInputChange}
                      size="md"
                      borderRadius="lg"
                      focusBorderColor="blue.500"
                    />
                  </FormControl>
                </Grid>

                {/* Display currency info */}
                {currency && (
                  <Text fontSize="sm" color="gray.500" alignSelf="flex-start">
                    Currency: {currency}
                  </Text>
                )}
              </VStack>
            </ModalBody>

            <ModalFooter bg="gray.50" borderBottomRadius="xl">
              <Button variant="ghost" onClick={onClose} mr={3}>
                Cancel
              </Button>
              <Button
                type="submit"
                colorScheme="blue"
                isLoading={loading}
                loadingText="Saving..."
              >
                {editingId ? 'Update' : 'Create'}
              </Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>

      {/* View Modal */}
      <Modal isOpen={isViewOpen} onClose={onViewClose} size="lg">
        <ModalOverlay />
        <ModalContent borderRadius="xl">
          <ModalHeader bg="blue.50" borderTopRadius="xl">
            Price Entry Details
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py={6}>
            {viewData && (
              <VStack spacing={4} align="stretch">
                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="medium">
                      Item Name
                    </Text>
                    <Text fontWeight="bold" fontSize="md">
                      {getItemName(viewData.item_id)}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="medium">
                      Item Code
                    </Text>
                    <Text fontWeight="bold" fontSize="md">
                      {getItemCode(viewData.item_id)}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="medium">
                      Pack Size
                    </Text>
                    <Text fontWeight="bold" fontSize="md">
                      {viewData.pack_size}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="medium">
                      Price
                    </Text>
                    <Text fontWeight="bold" fontSize="lg" color="blue.600">
                      {formatCurrency(viewData.price)}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="medium">
                      Unit Price
                    </Text>
                    <Text fontWeight="bold" fontSize="md">
                      {viewData.is_unit_applicable && viewData.unit_price
                        ? formatCurrency(viewData.unit_price)
                        : 'N/A'}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="medium">
                      Unit Applicable
                    </Text>
                    <Badge
                      colorScheme={viewData.is_unit_applicable ? 'green' : 'gray'}
                      variant="solid"
                      borderRadius="full"
                      px={3}
                    >
                      {viewData.is_unit_applicable ? 'Yes' : 'No'}
                    </Badge>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="medium">
                      Effective From
                    </Text>
                    <Text fontWeight="medium">
                      {format(new Date(viewData.effective_from), 'PPPpp')}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="medium">
                      Effective To
                    </Text>
                    <Text fontWeight="medium">
                      {viewData.effective_to
                        ? format(new Date(viewData.effective_to), 'PPPpp')
                        : 'No Expiry'}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="medium">
                      Status
                    </Text>
                    <Badge
                      colorScheme={
                        !viewData.effective_to || new Date(viewData.effective_to) > new Date()
                          ? 'green'
                          : 'red'
                      }
                      variant="solid"
                      borderRadius="full"
                      px={3}
                      py={1}
                    >
                      {!viewData.effective_to || new Date(viewData.effective_to) > new Date()
                        ? 'Active'
                        : 'Expired'}
                    </Badge>
                  </Box>
                </SimpleGrid>
                {viewData.created_by_name && (
                  <Box mt={2}>
                    <Text fontSize="sm" color="gray.500">
                      Created by: {viewData.created_by_name}
                    </Text>
                    <Text fontSize="sm" color="gray.500">
                      Created at: {format(new Date(viewData.created_at), 'PPPpp')}
                    </Text>
                  </Box>
                )}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter bg="gray.50" borderBottomRadius="xl">
            <Button colorScheme="blue" onClick={onViewClose}>
              Close
            </Button>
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
          <AlertDialogContent borderRadius="xl">
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Delete Price Entry
            </AlertDialogHeader>

            <AlertDialogBody>
              Are you sure you want to delete this price entry? This action cannot be undone.
            </AlertDialogBody>

            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onDeleteClose}>
                Cancel
              </Button>
              <Button colorScheme="red" onClick={handleDelete} ml={3} isLoading={loading}>
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Container>
  );
};

export default IssuableItemsPriceManagement;