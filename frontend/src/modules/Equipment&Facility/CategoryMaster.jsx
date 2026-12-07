import React, { useState, useEffect } from "react";
import {
  Box, Container, Heading, Text, FormControl, FormLabel, Input,
  Button, Card, CardHeader, CardBody, Stack, Table, Thead, Tbody,
  Tr, Th, Td, useToast, IconButton, HStack, InputGroup, InputLeftElement,
  Collapse, Flex, useDisclosure
} from "@chakra-ui/react";
import {
  FiPlus, FiSearch, FiEdit, FiTrash2,
  FiLayers, FiChevronDown, FiChevronUp
} from "react-icons/fi";
import Select from "react-select";
import { categoryAPI } from "../../utils/api";

const CategoryMaster = () => {
  const [categories, setCategories] = useState([]);
  const [formData, setFormData] = useState({
    name: "",
    category_code: "",
    description: "",
    status: "active"
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const { isOpen, onToggle } = useDisclosure();
  const toast = useToast();

  const statusOptions = [
    { value: "active", label: "Active" },
    { value: "inactive", label: "Inactive" },
  ];

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const res = await categoryAPI.getAllCategories();
      setCategories(res.data || []);
    } catch (err) {
      toast({ title: "Failed to fetch categories", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = formData.name.trim();
    const trimmedCode = formData.category_code.trim();

    if (!trimmedName) {
      toast({ title: "Category name is required", status: "error", duration: 3000 });
      return;
    }
    if (!trimmedCode) {
      toast({ title: "Category code is required", status: "error", duration: 3000 });
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        const res = await categoryAPI.updateCategory(editingId, {
          ...formData,
          name: trimmedName,
          category_code: trimmedCode,
          updated_by: "Admin"
        });
        setCategories(categories.map(cat => cat.category_id === editingId ? res.data : cat));
        toast({ title: "Category updated successfully", status: "success", duration: 3000 });
        setEditingId(null);
        onToggle(); // Auto-close after update
      } else {
        const res = await categoryAPI.createCategory({
          ...formData,
          name: trimmedName,
          category_code: trimmedCode,
          created_by: "Admin"
        });
        setCategories([res.data, ...categories]);
        toast({ title: "Category added successfully", status: "success", duration: 3000 });
      }

      setFormData({ name: "", category_code: "", description: "", status: "active" });
    } catch (err) {
      toast({ title: "Operation failed. Please try again.", status: "error", duration: 3000 });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (cat) => {
    setFormData({
      name: cat.name,
      category_code: cat.category_code,
      description: cat.description,
      status: cat.status
    });
    setEditingId(cat.category_id);
    if (!isOpen) onToggle();
  };

  const handleDelete = async (id) => {
    try {
      await categoryAPI.deleteCategory(id);
      const updated = categories.filter(cat => cat.category_id !== id);
      setCategories(updated);
      if ((currentPage - 1) * itemsPerPage >= updated.length && currentPage > 1)
        setCurrentPage(prev => prev - 1);
      toast({ title: "Category deleted", status: "info", duration: 3000 });
    } catch (err) {
      toast({ title: "Delete failed", status: "error", duration: 3000 });
    }
  };

  // Filter and paginate
  const filteredCategories = categories.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const totalPages = Math.ceil(filteredCategories.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredCategories.slice(indexOfFirstItem, indexOfLastItem);

  // ✅ Pagination functions
  const handlePrevPage = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));
  };

  return (
    <Box bg="gray.50" minH="100vh" py={4}>
      <Container maxW="container.lg">
        <Flex mb={6} align="center">
          <Heading as="h1" size="lg" color="gray.700" display="flex" alignItems="center">
            <FiLayers style={{ marginRight: "10px", color: "#3182CE" }} /> Category Master
          </Heading>
        </Flex>

        {/* Add / Edit Category Form */}
        <Card shadow="md" borderWidth="1px">
          <CardHeader bg="blue.50" py={3}>
            <Flex justify="space-between" align="center">
              <Heading as="h2" size="sm" color="blue.700" display="flex" alignItems="center">
                <FiPlus style={{ marginRight: "8px" }} /> {editingId ? "Edit Category" : "Add Category"}
              </Heading>
              <IconButton
                icon={isOpen ? <FiChevronUp /> : <FiChevronDown />}
                size="sm"
                variant="ghost"
                onClick={onToggle}
                aria-label="Toggle form"
              />
            </Flex>
          </CardHeader>
          <Collapse in={isOpen}>
            <CardBody>
              <form onSubmit={handleSubmit}>
                <Stack spacing={3}>
                  <FormControl isRequired>
                    <FormLabel fontSize="sm">Category Name</FormLabel>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Enter category name"
                      size="sm"
                    />
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel fontSize="sm">Category Code</FormLabel>
                    <Input
                      value={formData.category_code}
                      onChange={(e) => setFormData({ ...formData, category_code: e.target.value.toUpperCase() })}
                      placeholder="Enter short code (e.g., BIO, IT, FURN)"
                      size="sm"
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm">Description</FormLabel>
                    <Input
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Enter description"
                      size="sm"
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm">Status</FormLabel>
                    <Select
                      options={statusOptions}
                      value={statusOptions.find(opt => opt.value === formData.status)}
                      onChange={(selected) => setFormData({ ...formData, status: selected.value })}
                      placeholder="Select status"
                      menuPortalTarget={document.body}
                      styles={{ menuPortal: base => ({ ...base, zIndex: 9999 }) }}
                    />
                  </FormControl>
                  <Button type="submit" size="sm" colorScheme="blue" isLoading={submitting}>
                    {editingId ? "Update Category" : "Add Category"}
                  </Button>
                </Stack>
              </form>
            </CardBody>
          </Collapse>
        </Card>

        {/* Categories Table */}
        <Card mt={6}>
          <CardHeader bg="blue.50" py={3}>
            <Flex justify="space-between" align="center">
              <Heading as="h3" size="sm" color="blue.700">Categories</Heading>
              <InputGroup size="sm" w="200px">
                <InputLeftElement><FiSearch color="gray.400" /></InputLeftElement>
                <Input
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                />
              </InputGroup>
            </Flex>
          </CardHeader>
          <CardBody>
            {loading ? (
              <Text>Loading...</Text>
            ) : filteredCategories.length === 0 ? (
              <Text fontSize="sm" color="gray.500">No categories found</Text>
            ) : (
              <>
                <Table size="sm">
                  <Thead>
                    <Tr>
                      <Th>Name</Th>
                      <Th>Code</Th>
                      <Th>Description</Th>
                      <Th>Status</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {currentItems.map(cat => (
                      <Tr key={cat.category_id}>
                        <Td>{cat.name}</Td>
                        <Td>{cat.category_code}</Td>
                        <Td>{cat.description || "-"}</Td>
                        <Td>{cat.status}</Td>
                        <Td>
                          <HStack spacing={2}>
                            <IconButton
                              icon={<FiEdit />}
                              size="xs"
                              onClick={() => handleEdit(cat)}
                            />
                            <IconButton
                              icon={<FiTrash2 />}
                              size="xs"
                              colorScheme="red"
                              onClick={() => handleDelete(cat.category_id)}
                            />
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>

                {/* Pagination */}
                <Flex mt={4} justify="space-between" align="center">
                  <Text>Page {currentPage} of {totalPages}</Text>
                  <HStack spacing={2}>
                    <Button size="sm" onClick={handlePrevPage} disabled={currentPage === 1}>Prev</Button>
                    <Button size="sm" onClick={handleNextPage} disabled={currentPage === totalPages}>Next</Button>
                  </HStack>
                </Flex>
              </>
            )}
          </CardBody>
        </Card>
      </Container>
    </Box>
  );
};

export default CategoryMaster;
