import { API_ORIGIN } from '../../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  VStack,
  HStack,
  Heading,
  Text,
  Select,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Grid,
  GridItem,
  useToast,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Card,
  CardHeader,
  CardBody,
  SimpleGrid,
  Badge,
  IconButton,
  Alert,
  AlertIcon,
  Spinner,
  Center,
  Image,
  Tooltip,
  InputGroup,
  InputLeftElement,
  Flex,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper
} from '@chakra-ui/react';
import { AddIcon, EditIcon, DeleteIcon, SearchIcon, CopyIcon } from '@chakra-ui/icons';
import RxLookup, { toFormType } from './RxLookup';

const DrugItemsManagement = () => {
  const [subcategories, setSubcategories] = useState([]);
  const [selectedSubcategory, setSelectedSubcategory] = useState('');
  const [items, setItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState('');
  const [drugItems, setDrugItems] = useState([]);
  const [filteredDrugItems, setFilteredDrugItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [editingDrug, setEditingDrug] = useState(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);

  // Search and filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [filterForm, setFilterForm] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    item_id: '',
    generic_name: '',
    scientific_name: '',
    strength: '',
    brand_name: '',
    manufacturer: '',
    form: '',
    no_of_units_per_pack: '',
    unit_of_measure: '',
    indications: '',
    contraindications: '',
    side_effects: '',
    storage_instructions: ''
  });

  // Fetch subcategories
  const fetchSubcategories = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_ORIGIN}/api/items-subCategory-master/drugs`);
      const data = await response.json();
      
      if (data.success) {
        setSubcategories(data.data);
      }
    } catch (error) {
      console.error('Error fetching subcategories:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch subcategories',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch items based on selected subcategory
  const fetchItems = async (subcategoryId) => {
    try {
      const response = await fetch(`${API_ORIGIN}/api/items-master?subcategory_id=${subcategoryId}`);
      const data = await response.json();
      
      if (data.success) {
        setItems(data.data);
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
    }
  };

  // Fetch all drug items
  const fetchDrugItems = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_ORIGIN}/api/drugs-items`);
      const data = await response.json();
      
      if (data.success) {
        setDrugItems(data.data);
        setFilteredDrugItems(data.data);
      }
    } catch (error) {
      console.error('Error fetching drug items:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch drug items',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubcategories();
    fetchDrugItems();
  }, []);

  useEffect(() => {
    if (selectedSubcategory) {
      fetchItems(selectedSubcategory);
    }
  }, [selectedSubcategory]);

  // Filter and search functionality
  useEffect(() => {
    let filtered = drugItems;

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(drug =>
        drug.item_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        drug.generic_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        drug.brand_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        drug.item_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        drug.strength?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply form filter
    if (filterForm) {
      filtered = filtered.filter(drug =>
        drug.form?.toLowerCase().includes(filterForm.toLowerCase())
      );
    }

    setFilteredDrugItems(filtered);
    setCurrentPage(1); // Reset to first page when filters change
  }, [searchTerm, filterForm, drugItems]);

  // Pagination calculations
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredDrugItems.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredDrugItems.length / itemsPerPage);

  const handleSubcategoryChange = (e) => {
    setSelectedSubcategory(e.target.value);
    setSelectedItem('');
    setItems([]);
  };

  const handleItemChange = (e) => {
    const itemId = e.target.value;
    setSelectedItem(itemId);
    setFormData(prev => ({ ...prev, item_id: itemId }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setFormData({
      item_id: selectedItem || '',
      generic_name: '',
      scientific_name: '',
      strength: '',
      brand_name: '',
      manufacturer: '',
      form: '',
      no_of_units_per_pack: '',
      unit_of_measure: '',
      indications: '',
      contraindications: '',
      side_effects: '',
      storage_instructions: ''
    });
    setEditingDrug(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.item_id) {
      toast({
        title: 'Error',
        description: 'Please select an item',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setFormLoading(true);
      const url = editingDrug 
        ? `${API_ORIGIN}/api/drugs-items/${editingDrug.drug_id}`
        : `${API_ORIGIN}/api/drugs-items/create`;
      
      const method = editingDrug ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: 'Success',
          description: editingDrug ? 'Drug item updated successfully' : 'Drug item created successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        
        fetchDrugItems();
        onClose();
        resetForm();
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      console.error('Error saving drug item:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to save drug item',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setFormLoading(false);
    }
  };

  const handleEdit = (drug) => {
    setEditingDrug(drug);
    setFormData({
      item_id: drug.item_id,
      generic_name: drug.generic_name || '',
      scientific_name: drug.scientific_name || '',
      strength: drug.strength || '',
      brand_name: drug.brand_name || '',
      manufacturer: drug.manufacturer || '',
      form: drug.form || '',
      no_of_units_per_pack: drug.no_of_units_per_pack || '',
      unit_of_measure: drug.unit_of_measure || '',
      indications: drug.indications || '',
      contraindications: drug.contraindications || '',
      side_effects: drug.side_effects || '',
      storage_instructions: drug.storage_instructions || ''
    });
    onOpen();
  };

  const handleDelete = async (drugId) => {
    if (!window.confirm('Are you sure you want to delete this drug item?')) {
      return;
    }

    try {
      const response = await fetch(`${API_ORIGIN}/api/drugs-items/${drugId}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: 'Success',
          description: 'Drug item deleted successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        
        fetchDrugItems();
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      console.error('Error deleting drug item:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete drug item',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleCopyItemCode = (itemCode) => {
    navigator.clipboard.writeText(itemCode);
    toast({
      title: 'Copied!',
      description: `Item code ${itemCode} copied to clipboard`,
      status: 'success',
      duration: 2000,
      isClosable: true,
    });
  };

  const handlePageChange = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const clearFilters = () => {
    setSearchTerm('');
    setFilterForm('');
  };

  return (
    <Container maxW="container.xl" py={8}>
      <VStack spacing={8} align="stretch">
        {/* Header */}
        <Box>
          <Heading size="xl" color="gray.700" mb={2}>
            Drug Items Management
          </Heading>
          <Text color="gray.600">
            Manage drug specifications and details for inventory items
          </Text>
        </Box>

        {/* Selection Card */}
        <Card shadow="md">
          <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
            <Heading size="md">Select Item</Heading>
          </CardHeader>
          <CardBody>
            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={6}>
              <FormControl>
                <FormLabel fontWeight="semibold">Subcategory</FormLabel>
                <Select
                  placeholder="Select subcategory"
                  value={selectedSubcategory}
                  onChange={handleSubcategoryChange}
                  bg="white"
                >
                  {subcategories.map((subcat) => (
                    <option key={subcat.subcategory_id} value={subcat.subcategory_id}>
                      {subcat.subcategory_name}
                    </option>
                  ))}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="semibold">Item</FormLabel>
                <Select
                  placeholder="Select item"
                  value={selectedItem}
                  onChange={handleItemChange}
                  bg="white"
                  isDisabled={!selectedSubcategory}
                >
                  {items.map((item) => (
                    <option key={item.item_id} value={item.item_id}>
                      {item.item_name} ({item.item_code})
                    </option>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Button
              leftIcon={<AddIcon />}
              colorScheme="blue"
              mt={6}
              onClick={onOpen}
              isDisabled={!selectedItem}
            >
              Add Drug Details
            </Button>
          </CardBody>
        </Card>

        {/* Filters Card */}
        <Card shadow="md">
          <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
            <Heading size="md">Filters & Search</Heading>
          </CardHeader>
          <CardBody>
            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={6}>
              <FormControl>
                <FormLabel>Search Items</FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="gray.400" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by name, generic name, brand, code, or strength..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    bg="white"
                  />
                </InputGroup>
              </FormControl>

              <FormControl>
                <FormLabel>Filter by Form</FormLabel>
                <Select
                  placeholder="All forms"
                  value={filterForm}
                  onChange={(e) => setFilterForm(e.target.value)}
                  bg="white"
                >
                  <option value="Tablet">Tablet</option>
                  <option value="Capsule">Capsule</option>
                  <option value="Syrup">Syrup</option>
                  <option value="Injection">Injection</option>
                  <option value="Ointment">Ointment</option>
                  <option value="Cream">Cream</option>
                </Select>
              </FormControl>
            </Grid>
            
            <HStack mt={4}>
              <Badge colorScheme="blue" fontSize="md">
                {filteredDrugItems.length} items found
              </Badge>
              {(searchTerm || filterForm) && (
                <Button size="sm" variant="outline" onClick={clearFilters}>
                  Clear Filters
                </Button>
              )}
            </HStack>
          </CardBody>
        </Card>

        {/* Drug Items List */}
        <Card shadow="md">
          <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
            <HStack justify="space-between">
              <Heading size="md">Drug Items</Heading>
              <Badge colorScheme="blue" fontSize="md">
                Showing {Math.min(itemsPerPage, currentItems.length)} of {filteredDrugItems.length} items
              </Badge>
            </HStack>
          </CardHeader>
          <CardBody>
            {loading ? (
              <Center py={8}>
                <Spinner size="xl" color="blue.500" />
              </Center>
            ) : filteredDrugItems.length === 0 ? (
              <Alert status="info" borderRadius="md">
                <AlertIcon />
                {drugItems.length === 0 
                  ? "No drug items found. Create your first drug item by selecting an item above."
                  : "No drug items match your search criteria."
                }
              </Alert>
            ) : (
              <>
                <Box overflowX="auto">
                  <Table variant="simple">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th>Drug ID</Th>
                        <Th>Barcode</Th>
                        <Th>Item Details</Th>
                        <Th>Generic Name</Th>
                        <Th>Brand Name</Th>
                        <Th>Strength</Th>
                        <Th>Form</Th>
                        <Th>Manufacturer</Th>
                        <Th>Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {currentItems.map((drug) => (
                        <Tr key={drug.drug_id} _hover={{ bg: 'gray.50' }}>
                          <Td fontWeight="medium">{drug.drug_id}</Td>
                          <Td>
                            {drug.barcode_url ? (
                              <Tooltip label={`Barcode: ${drug.item_code}`}>
                                <Box 
                                  width="80px" 
                                  height="40px" 
                                  cursor="pointer"
                                  onClick={() => handleCopyItemCode(drug.item_code)}
                                >
                                  <Image 
                                    src={drug.barcode_url} 
                                    alt={`Barcode for ${drug.item_code}`}
                                    width="100%"
                                    height="100%"
                                    objectFit="contain"
                                    border="1px"
                                    borderColor="gray.200"
                                    borderRadius="md"
                                  />
                                </Box>
                              </Tooltip>
                            ) : (
                              <Text color="gray.400" fontSize="sm">No barcode</Text>
                            )}
                          </Td>
                          <Td>
                            <VStack align="start" spacing={1}>
                              <Text fontWeight="medium">{drug.item_name}</Text>
                              <HStack>
                                <Text fontSize="sm" color="gray.600">
                                  {drug.item_code}
                                </Text>
                                <Tooltip label="Copy item code">
                                  <CopyIcon 
                                    boxSize={3} 
                                    color="blue.500" 
                                    cursor="pointer"
                                    onClick={() => handleCopyItemCode(drug.item_code)}
                                  />
                                </Tooltip>
                              </HStack>
                            </VStack>
                          </Td>
                          <Td>{drug.generic_name || '-'}</Td>
                          <Td>{drug.brand_name || '-'}</Td>
                          <Td>{drug.strength || '-'}</Td>
                          <Td>
                            <Badge colorScheme="green" variant="subtle">
                              {drug.form || '-'}
                            </Badge>
                          </Td>
                          <Td>{drug.manufacturer || '-'}</Td>
                          <Td>
                            <HStack spacing={2}>
                              <IconButton
                                icon={<EditIcon />}
                                size="sm"
                                colorScheme="blue"
                                onClick={() => handleEdit(drug)}
                                aria-label="Edit drug item"
                              />
                              <IconButton
                                icon={<DeleteIcon />}
                                size="sm"
                                colorScheme="red"
                                onClick={() => handleDelete(drug.drug_id)}
                                aria-label="Delete drug item"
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
                  <Flex justify="center" align="center" mt={6} gap={4}>
                    <Button
                      size="sm"
                      onClick={() => handlePageChange(currentPage - 1)}
                      isDisabled={currentPage === 1}
                    >
                      Previous
                    </Button>
                    
                    <HStack spacing={2}>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                        <Button
                          key={page}
                          size="sm"
                          colorScheme={currentPage === page ? 'blue' : 'gray'}
                          variant={currentPage === page ? 'solid' : 'outline'}
                          onClick={() => handlePageChange(page)}
                        >
                          {page}
                        </Button>
                      ))}
                    </HStack>

                    <Button
                      size="sm"
                      onClick={() => handlePageChange(currentPage + 1)}
                      isDisabled={currentPage === totalPages}
                    >
                      Next
                    </Button>

                    <Text fontSize="sm" color="gray.600" ml={4}>
                      Page {currentPage} of {totalPages}
                    </Text>
                  </Flex>
                )}
              </>
            )}
          </CardBody>
        </Card>
      </VStack>

      {/* Add/Edit Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="4xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            {editingDrug ? 'Edit Drug Item' : 'Add New Drug Item'}
          </ModalHeader>
          <ModalCloseButton />
          
          <form onSubmit={handleSubmit}>
            <ModalBody>
              <RxLookup onPick={(r) => setFormData((prev) => ({ ...prev, generic_name: r.generic, strength: r.strength || prev.strength, form: toFormType(r.form) || prev.form }))} />
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                <FormControl>
                  <FormLabel>Generic Name</FormLabel>
                  <Input
                    name="generic_name"
                    value={formData.generic_name}
                    onChange={handleInputChange}
                    placeholder="Enter generic name"
                    bg="white"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Scientific Name</FormLabel>
                  <Input
                    name="scientific_name"
                    value={formData.scientific_name}
                    onChange={handleInputChange}
                    placeholder="Enter scientific name"
                    bg="white"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Strength</FormLabel>
                  <Input
                    name="strength"
                    value={formData.strength}
                    onChange={handleInputChange}
                    placeholder="e.g., 500mg, 250mg/5ml"
                    bg="white"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Brand Name</FormLabel>
                  <Input
                    name="brand_name"
                    value={formData.brand_name}
                    onChange={handleInputChange}
                    placeholder="Enter brand name"
                    bg="white"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Manufacturer</FormLabel>
                  <Input
                    name="manufacturer"
                    value={formData.manufacturer}
                    onChange={handleInputChange}
                    placeholder="Enter manufacturer"
                    bg="white"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Form</FormLabel>
                  <Select
                    name="form"
                    value={formData.form}
                    onChange={handleInputChange}
                    placeholder="Select form"
                    bg="white"
                  >
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Injection">Injection</option>
                    <option value="Ointment">Ointment</option>
                    <option value="Cream">Cream</option>
                    <option value="Powder">Powder</option>
                    <option value="Solution">Solution</option>
                    <option value="Drops">Drops</option>
                    <option value="Inhaler">Inhaler</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Units per Pack</FormLabel>
                  <Input
                    name="no_of_units_per_pack"
                    type="number"
                    value={formData.no_of_units_per_pack}
                    onChange={handleInputChange}
                    placeholder="Enter number of units"
                    bg="white"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Unit of Measure</FormLabel>
                  <Input
                    name="unit_of_measure"
                    value={formData.unit_of_measure}
                    onChange={handleInputChange}
                    placeholder="e.g., Tablets, Bottles"
                    bg="white"
                  />
                </FormControl>
              </SimpleGrid>

              <Grid templateColumns="1fr" gap={6} mt={6}>
                <FormControl>
                  <FormLabel>Indications</FormLabel>
                  <Textarea
                    name="indications"
                    value={formData.indications}
                    onChange={handleInputChange}
                    placeholder="Enter medical indications"
                    rows={3}
                    bg="white"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Contraindications</FormLabel>
                  <Textarea
                    name="contraindications"
                    value={formData.contraindications}
                    onChange={handleInputChange}
                    placeholder="Enter contraindications"
                    rows={3}
                    bg="white"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Side Effects</FormLabel>
                  <Textarea
                    name="side_effects"
                    value={formData.side_effects}
                    onChange={handleInputChange}
                    placeholder="Enter possible side effects"
                    rows={3}
                    bg="white"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Storage Instructions</FormLabel>
                  <Textarea
                    name="storage_instructions"
                    value={formData.storage_instructions}
                    onChange={handleInputChange}
                    placeholder="Enter storage instructions"
                    rows={3}
                    bg="white"
                  />
                </FormControl>
              </Grid>
            </ModalBody>

            <ModalFooter>
              <Button variant="outline" mr={3} onClick={onClose}>
                Cancel
              </Button>
              <Button
                colorScheme="blue"
                type="submit"
                isLoading={formLoading}
                loadingText={editingDrug ? "Updating..." : "Creating..."}
              >
                {editingDrug ? 'Update Drug Item' : 'Create Drug Item'}
              </Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default DrugItemsManagement;