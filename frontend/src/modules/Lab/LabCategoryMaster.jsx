import React, { useState, useEffect } from "react";
import {
  Box, Container, Heading, Text, FormControl, FormLabel, Input, Textarea,
  Button, Table, Thead, Tbody, Tr, Th, Td, useToast, IconButton, HStack,
  Collapse, Flex, useDisclosure, Tooltip, VStack
} from "@chakra-ui/react";
import {
  FiPlus, FiSearch, FiEdit, FiTrash2,
  FiLayers, FiChevronDown, FiChevronUp
} from "react-icons/fi";
import { labTestCategoryAPI } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";

const LabCategoryMaster = () => {
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [formData, setFormData] = useState({
    hospital_id: user?.hospital_id || "",
    category_name: "",
    description: ""
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const { isOpen, onToggle } = useDisclosure({ defaultIsOpen: true });
  const toast = useToast();

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (user?.hospital_id) {
      setFormData(prev => ({
        ...prev,
        hospital_id: user.hospital_id
      }));
    }
  }, [user]);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const response = await labTestCategoryAPI.getAllTestCategories(user?.hospital_id);
      setCategories(response.data?.data || []);
    } catch (err) {
      console.error("Fetch error:", err);
      toast({ 
        title: "Failed to fetch lab test categories", 
        status: "error", 
        duration: 3000,
        isClosable: true 
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = formData.category_name.trim();

    if (!trimmedName) {
      toast({ 
        title: "Category name is required", 
        status: "error", 
        duration: 3000,
        isClosable: true 
      });
      return;
    }

    if (!formData.hospital_id) {
      toast({ 
        title: "Hospital ID is required. Please log in again.", 
        status: "error", 
        duration: 3000,
        isClosable: true 
      });
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        const updateData = {
          category_name: formData.category_name,
          description: formData.description
        };
        const response = await labTestCategoryAPI.updateTestCategory(editingId, updateData);
        setCategories(categories.map(cat => 
          cat.category_id === editingId ? response.data?.data : cat
        ));
        toast({ 
          title: "Lab test category updated successfully", 
          status: "success", 
          duration: 3000,
          isClosable: true 
        });
        setEditingId(null);
      } else {
        const response = await labTestCategoryAPI.createTestCategory(formData);
        setCategories([response.data?.data, ...categories]);
        toast({ 
          title: "Lab test category added successfully", 
          status: "success", 
          duration: 3000,
          isClosable: true 
        });
      }

      setFormData({ 
        hospital_id: user?.hospital_id || "",
        category_name: "", 
        description: "" 
      });
    } catch (err) {
      toast({ 
        title: err.response?.data?.error || "Operation failed. Please try again.", 
        status: "error", 
        duration: 3000,
        isClosable: true 
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (cat) => {
    setFormData({
      hospital_id: cat.hospital_id || user?.hospital_id || "",
      category_name: cat.category_name,
      description: cat.description || ""
    });
    setEditingId(cat.category_id);
    if (!isOpen) onToggle();
  };

  const handleCancelEdit = () => {
    setFormData({ 
      hospital_id: user?.hospital_id || "",
      category_name: "", 
      description: "" 
    });
    setEditingId(null);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this category?")) {
      return;
    }

    try {
      await labTestCategoryAPI.deleteTestCategory(id);
      const updated = categories.filter(cat => cat.category_id !== id);
      setCategories(updated);
      if ((currentPage - 1) * itemsPerPage >= updated.length && currentPage > 1) {
        setCurrentPage(prev => prev - 1);
      }
      toast({ 
        title: "Lab test category deleted successfully", 
        status: "info", 
        duration: 3000,
        isClosable: true 
      });
    } catch (err) {
      toast({ 
        title: err.response?.data?.error || "Delete failed", 
        status: "error", 
        duration: 3000,
        isClosable: true 
      });
    }
  };

  const filteredCategories = (Array.isArray(categories) ? categories : []).filter(c =>
    c.category_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const totalPages = Math.ceil(filteredCategories.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredCategories.slice(indexOfFirstItem, indexOfLastItem);

  const handlePrevPage = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));
  };

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        {/* Header */}
        <Flex justify="space-between" align="center" mb="20px" pb="16px" borderBottom="1px solid #EFEFEF">
          <Box>
            <Flex align="center" gap="10px" mb="4px">
              <Box bg="#F0EEFE" p="8px" borderRadius="6px">
                <FiLayers size={16} color="#111111" />
              </Box>
              <Heading fontSize="18px" fontWeight="600" color="#161616">Lab Test Category Master</Heading>
            </Flex>
            <Text fontSize="13px" color="var(--hx-muted)">Create and manage laboratory test categories</Text>
          </Box>
        </Flex>

        {/* Add / Edit Category Form */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" mb="16px" overflow="hidden">
          <Flex justify="space-between" align="center" bg="#fafbfc" px="16px" py="10px" borderBottom="1px solid #EFEFEF">
            <HStack spacing="8px">
              <FiPlus size={12} color="#111111" />
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">
                {editingId ? "Edit Category" : "Add New Category"}
              </Text>
            </HStack>
            <IconButton
              icon={isOpen ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
              size="sm"
              w="24px"
              h="24px"
              minW="24px"
              variant="ghost"
              color="#6B6B75"
              borderRadius="4px"
              _hover={{ bg: "#f5f7fa" }}
              onClick={onToggle}
              aria-label="Toggle form"
            />
          </Flex>
          <Collapse in={isOpen}>
            <Box p="16px">
              <form onSubmit={handleSubmit}>
                <VStack spacing="12px" align="stretch">
                  <FormControl isRequired>
                    <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Category Name</FormLabel>
                    <Input
                      value={formData.category_name}
                      onChange={(e) => setFormData({ ...formData, category_name: e.target.value })}
                      placeholder="e.g., Hematology, Biochemistry"
                      size="sm"
                      bg="white"
                      borderColor="#EFEFEF"
                      borderRadius="6px"
                      fontSize="13px"
                      color="#161616"
                      _placeholder={{ color: "#b0b8c4" }}
                      _hover={{ borderColor: "#d0d5dd" }}
                      _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
                    />
                  </FormControl>
                  
                  <FormControl>
                    <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Description</FormLabel>
                    <Textarea
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Enter description (optional)"
                      size="sm"
                      rows={3}
                      bg="white"
                      borderColor="#EFEFEF"
                      borderRadius="6px"
                      fontSize="13px"
                      color="#161616"
                      _placeholder={{ color: "#b0b8c4" }}
                      _hover={{ borderColor: "#d0d5dd" }}
                      _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
                    />
                  </FormControl>

                  <FormControl display="none">
                    <FormLabel fontSize="sm">Hospital ID</FormLabel>
                    <Input
                      value={formData.hospital_id}
                      onChange={(e) => setFormData({ ...formData, hospital_id: e.target.value })}
                      placeholder="Hospital ID"
                      size="sm"
                      isReadOnly
                    />
                  </FormControl>

                  <HStack spacing="8px" pt="4px">
                    <Button 
                      type="submit" 
                      size="sm" 
                      h="32px"
                      px="14px"
                      bg="#111111" 
                      color="white"
                      borderRadius="6px"
                      fontSize="13px"
                      fontWeight="500"
                      _hover={{ bg: "#262629" }}
                      isLoading={submitting}
                      leftIcon={<FiPlus size={12} />}
                    >
                      {editingId ? "Update Category" : "Add Category"}
                    </Button>
                    
                    {editingId && (
                      <Button 
                        size="sm" 
                        h="32px"
                        px="14px"
                        variant="outline" 
                        borderColor="#EFEFEF"
                        color="#5f6b7a"
                        borderRadius="6px"
                        fontSize="13px"
                        fontWeight="500"
                        _hover={{ bg: "#F1F1F1" }}
                        onClick={handleCancelEdit}
                      >
                        Cancel
                      </Button>
                    )}
                  </HStack>
                </VStack>
              </form>
            </Box>
          </Collapse>
        </Box>

        {/* Categories Table */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
          <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
            <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Categories List</Text>
            <Flex gap="8px" align="center" bg="white" border="1px solid #EFEFEF" borderRadius="6px" px="10px" py="6px" w={{ base: "full", md: "250px" }}>
              <FiSearch size={12} color="#b0b8c4" />
              <Input
                placeholder="Search categories..."
                value={searchTerm}
                onChange={(e) => { 
                  setSearchTerm(e.target.value); 
                  setCurrentPage(1); 
                }}
                variant="unstyled"
                fontSize="13px"
                color="#161616"
                _placeholder={{ color: "#b0b8c4" }}
              />
            </Flex>
          </Flex>
          
          {loading ? (
            <Flex justify="center" align="center" h="200px">
              <VStack spacing={3}>
                <Box w="24px" h="24px" border="2.5px solid #EFEFEF" borderTopColor="#111111" borderRadius="50%" animation="spin 0.6s linear infinite" sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }} />
                <Text fontSize="13px" color="var(--hx-muted)">Loading categories…</Text>
              </VStack>
            </Flex>
          ) : filteredCategories.length === 0 ? (
            <Flex justify="center" align="center" h="200px" flexDirection="column">
              <Box w="40px" h="40px" borderRadius="8px" bg="#f5f7fa" border="1px solid #EFEFEF" display="flex" alignItems="center" justifyContent="center" mb="8px">
                <FiLayers size={16} color="#b0b8c4" />
              </Box>
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="500">
                {searchTerm ? "No categories match your search" : "No categories found"}
              </Text>
              {!searchTerm && <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">Add one using the form above</Text>}
            </Flex>
          ) : (
            <>
              <Box overflowX="auto">
                <Table variant="simple" size="sm">
                  <Thead bg="#fafbfc">
                    <Tr>
                      <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">S.No</Th>
                      <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Category Name</Th>
                      <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Description</Th>
                      <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Created At</Th>
                      <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {currentItems.map((cat, index) => (
                      <Tr key={cat.category_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                        <Td fontSize="13px" color="var(--hx-muted)">{indexOfFirstItem + index + 1}</Td>
                        <Td fontSize="13px" fontWeight="600" color="var(--hx-ink)">{cat.category_name}</Td>
                        <Td fontSize="13px" color="var(--hx-ink-2)" maxW="300px" isTruncated>{cat.description || "—"}</Td>
                        <Td fontSize="13px" color="var(--hx-muted)">
                          {cat.created_at ? new Date(cat.created_at).toLocaleDateString() : "—"}
                        </Td>
                        <Td>
                          <HStack spacing="2px" justify="flex-end">
                            <Tooltip label="Edit Category" hasArrow placement="top">
                              <IconButton
                                icon={<FiEdit size={11} />}
                                size="sm"
                                w="28px"
                                h="28px"
                                minW="28px"
                                variant="ghost"
                                color="#6B6B75"
                                borderRadius="6px"
                                _hover={{ bg: "#F0EEFE", color: "#111111" }}
                                onClick={() => handleEdit(cat)}
                                aria-label="Edit category"
                              />
                            </Tooltip>
                            <Tooltip label="Delete Category" hasArrow placement="top">
                              <IconButton
                                icon={<FiTrash2 size={11} />}
                                size="sm"
                                w="28px"
                                h="28px"
                                minW="28px"
                                variant="ghost"
                                color="#6B6B75"
                                borderRadius="6px"
                                _hover={{ bg: "#fef2f2", color: "#B91C1C" }}
                                onClick={() => handleDelete(cat.category_id)}
                                aria-label="Delete category"
                              />
                            </Tooltip>
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>

              {totalPages > 1 && (
                <Flex p="16px" justify="space-between" align="center" flexWrap="wrap" gap="8px" borderTop="1px solid #EFEFEF">
                  <Text fontSize="13px" color="var(--hx-muted)">
                    Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredCategories.length)} of {filteredCategories.length} entries
                  </Text>
                  <HStack spacing="8px">
                    <Button 
                      size="sm" 
                      h="30px"
                      px="12px"
                      onClick={handlePrevPage} 
                      isDisabled={currentPage === 1}
                      variant="outline"
                      borderColor="#EFEFEF"
                      color="#5f6b7a"
                      borderRadius="6px"
                      fontSize="13px"
                      fontWeight="500"
                      _hover={{ bg: "#F1F1F1" }}
                      _disabled={{ opacity: 0.5, cursor: "not-allowed" }}
                    >
                      Previous
                    </Button>
                    <Text fontSize="13px" px="4px" fontWeight="600" color="var(--hx-ink)">
                      Page {currentPage} of {totalPages}
                    </Text>
                    <Button 
                      size="sm" 
                      h="30px"
                      px="12px"
                      onClick={handleNextPage} 
                      isDisabled={currentPage === totalPages}
                      variant="outline"
                      borderColor="#EFEFEF"
                      color="#5f6b7a"
                      borderRadius="6px"
                      fontSize="13px"
                      fontWeight="500"
                      _hover={{ bg: "#F1F1F1" }}
                      _disabled={{ opacity: 0.5, cursor: "not-allowed" }}
                    >
                      Next
                    </Button>
                  </HStack>
                </Flex>
              )}
            </>
          )}
        </Box>
      </Container>
    </Box>
  );
};

export default LabCategoryMaster;