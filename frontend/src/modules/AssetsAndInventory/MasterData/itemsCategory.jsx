import React, { useState, useEffect, useRef } from "react";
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
  Text,
  Flex,
  Input,
  HStack,
  useToast,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
  IconButton,
  Icon,
  Select,
  VStack,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  FormControl,
  FormLabel,
  Textarea,
  Switch,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaEye,
  FaBoxes,
} from "react-icons/fa";
import { itemsCategoryAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const CategoryManagement = () => {
  const [categories, setCategories] = useState([]);
  const [filteredCategories, setFilteredCategories] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [deleteCategoryId, setDeleteCategoryId] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const toast = useToast();

  // Modals disclosure
  const {
    isOpen: isViewOpen,
    onOpen: onViewOpen,
    onClose: onViewClose,
  } = useDisclosure();
  const {
    isOpen: isFormOpen,
    onOpen: onFormOpen,
    onClose: onFormClose,
  } = useDisclosure();
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();

  const cancelDeleteRef = useRef();

  // Form state
  const [formData, setFormData] = useState({
    category_name: "",
    description: "",
    is_active: true,
  });

  // Color palette for category avatar badges (matching Patients.jsx pattern)
  const categoryColors = ["#111111", "#166534", "#4A3FD1", "#ea580c", "#dc2626", "#0284c7"];

  const getCategoryColor = (categoryId) => {
    if (!categoryId) return categoryColors[0];
    const numericId = typeof categoryId === "number" ? categoryId : categoryId.length || 0;
    return categoryColors[numericId % categoryColors.length];
  };

  useEffect(() => {
    fetchCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hospital_id]);

  useEffect(() => {
    filterCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, searchTerm, statusFilter]);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const response = await itemsCategoryAPI.getAllCategories(hospital_id);
      let list = [];
      if (response.data?.success && Array.isArray(response.data.data)) {
        list = response.data.data;
      } else if (Array.isArray(response.data?.categories)) {
        list = response.data.categories;
      } else if (Array.isArray(response.data)) {
        list = response.data;
      } else if (response.data?.data && Array.isArray(response.data.data)) {
        list = response.data.data;
      }
      setCategories(list);
    } catch (error) {
      console.error("Error fetching categories:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to fetch categories",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const filterCategories = () => {
    let filtered = [...categories];

    if (searchTerm && searchTerm.trim() !== "") {
      const lower = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (cat) =>
          cat.category_name?.toLowerCase().includes(lower) ||
          cat.description?.toLowerCase().includes(lower) ||
          String(cat.category_id).includes(lower)
      );
    }

    if (statusFilter === "active") {
      filtered = filtered.filter((cat) => Boolean(cat.is_active));
    } else if (statusFilter === "inactive") {
      filtered = filtered.filter((cat) => !cat.is_active);
    }

    setFilteredCategories(filtered);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setIsEditing(false);
    setSelectedCategory(null);
    setFormData({
      category_name: "",
      description: "",
      is_active: true,
    });
    onFormOpen();
  };

  // Open Edit Modal
  const handleOpenEdit = (category) => {
    setIsEditing(true);
    setSelectedCategory(category);
    setFormData({
      category_name: category.category_name || "",
      description: category.description || "",
      is_active: Boolean(category.is_active),
    });
    if (isViewOpen) {
      onViewClose();
    }
    onFormOpen();
  };

  // Open View Modal
  const handleOpenView = (category) => {
    setSelectedCategory(category);
    onViewOpen();
  };

  // Open Delete Modal
  const handleOpenDelete = (category) => {
    setSelectedCategory(category);
    setDeleteCategoryId(category.category_id);
    onDeleteOpen();
  };

  // Form input changes
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // Save (Create / Update) Category
  const handleSaveCategory = async () => {
    if (!formData.category_name.trim()) {
      toast({
        title: "Validation Error",
        description: "Category name is required",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setFormLoading(true);
    try {
      if (isEditing && selectedCategory) {
        const payload = {
          ...formData,
          hospital_id,
          updated_by: user?.name || user?.username || "admin",
        };
        const result = await itemsCategoryAPI.updateCategory(
          selectedCategory.category_id,
          payload
        );

        if (result.data?.success || result.status === 200) {
          toast({
            title: "Category updated",
            description: "Category details updated successfully.",
            status: "success",
            duration: 3000,
            isClosable: true,
          });
          onFormClose();
          fetchCategories();
        } else {
          throw new Error(result.data?.message || "Failed to update category");
        }
      } else {
        const payload = {
          ...formData,
          hospital_id,
          created_by: user?.name || user?.username || "admin",
        };
        const result = await itemsCategoryAPI.createCategory(payload);

        if (result.data?.success || result.status === 201 || result.status === 200) {
          toast({
            title: "Category created",
            description: "New category created successfully.",
            status: "success",
            duration: 3000,
            isClosable: true,
          });
          onFormClose();
          fetchCategories();
        } else {
          throw new Error(result.data?.message || "Failed to create category");
        }
      }
    } catch (error) {
      console.error("Error saving category:", error);
      toast({
        title: "Error",
        description:
          error.response?.data?.message || error.message || "Failed to save category",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setFormLoading(false);
    }
  };

  // Delete Category
  const handleDeleteCategory = async () => {
    if (!deleteCategoryId) return;
    setFormLoading(true);
    try {
      const result = await itemsCategoryAPI.deleteCategory(deleteCategoryId);
      if (result.data?.success || result.status === 200) {
        setCategories((prev) =>
          prev.filter((cat) => cat.category_id !== deleteCategoryId)
        );
        toast({
          title: "Category removed",
          description: "Record deleted successfully.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else {
        throw new Error(result.data?.message || "Failed to delete category");
      }
    } catch (error) {
      console.error("Error deleting category:", error);
      toast({
        title: "Error",
        description:
          error.response?.data?.message || error.message || "Failed to delete category",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setFormLoading(false);
      setDeleteCategoryId(null);
      onDeleteClose();
    }
  };

  // Loading state matching Patients.jsx
  if (loading) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #EFEFEF"
            borderTopColor="#111111"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{
              "@keyframes spin": { to: { transform: "rotate(360deg)" } },
            }}
          />
          <Text fontSize="12px" color="#969696">
            Loading category records…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#161616"
              lineHeight="1.2"
            >
              Category Management
            </Heading>
            <Flex
              bg="#F0EEFE"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#111111">
                {categories.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#969696">
            Manage and organize inventory item categories
          </Text>
        </Box>

        <Button
          bg="#111111"
          color="white"
          size="sm"
          h="32px"
          px="14px"
          borderRadius="6px"
          fontSize="12px"
          fontWeight="500"
          leftIcon={<FaPlus fontSize="10px" />}
          _hover={{ bg: "#262629" }}
          _active={{ bg: "#111111" }}
          transition="background 0.1s"
          onClick={handleOpenCreate}
        >
          New Category
        </Button>
      </Flex>

      {/* ── Search + Filters ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="10px"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by category name, description, ID…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#161616"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
        />
        {searchTerm && (
          <Box
            as="button"
            w="16px"
            h="16px"
            borderRadius="4px"
            bg="#EFEFEF"
            color="#969696"
            fontSize="10px"
            fontWeight="700"
            display="flex"
            alignItems="center"
            justifyContent="center"
            cursor="pointer"
            border="none"
            onClick={() => setSearchTerm("")}
            _hover={{ bg: "#d0d5dd" }}
            lineHeight="1"
            flexShrink={0}
          >
            
          </Box>
        )}
        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />

        {/* Status Filter */}
        <Select
          size="xs"
          w="115px"
          h="26px"
          fontSize="11.5px"
          color="#5f6b7a"
          borderColor="#EFEFEF"
          borderRadius="6px"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          _focus={{ borderColor: "#111111" }}
          cursor="pointer"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />
        <Text
          fontSize="11px"
          color="#969696"
          flexShrink={0}
          whiteSpace="nowrap"
        >
          {filteredCategories.length} of {categories.length}
        </Text>
      </Flex>

      {/* ── Categories Table ── */}
      {filteredCategories.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
          overflow="hidden"
        >
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th
                  py="10px"
                  pl="16px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Category
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Description
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Status
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                >
                  Created Date
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#969696"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #EFEFEF"
                  w="100px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredCategories.map((category) => {
                const isActive = Boolean(category.is_active);
                const color = getCategoryColor(category.category_id);

                return (
                  <Tr
                    key={category.category_id}
                    _hover={{ bg: "#F1F1F1" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => handleOpenView(category)}
                  >
                    {/* Category Column */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        <Flex
                          w="30px"
                          h="30px"
                          borderRadius="6px"
                          bg={`${color}15`}
                          color={color}
                          align="center"
                          justify="center"
                          flexShrink={0}
                        >
                          <FaBoxes fontSize="12px" />
                        </Flex>
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#161616"
                            lineHeight="1.3"
                          >
                            {category.category_name}
                          </Text>
                          <Text fontSize="11px" color="#969696" lineHeight="1.3">
                            ID #{category.category_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Description Column */}
                    <Td py="10px">
                      <Text
                        fontSize="12px"
                        color="#5f6b7a"
                        lineHeight="1.4"
                        noOfLines={1}
                        maxW="360px"
                      >
                        {category.description || "—"}
                      </Text>
                    </Td>

                    {/* Status Column */}
                    <Td py="10px">
                      <Flex align="center" gap="6px">
                        <Box
                          w="6px"
                          h="6px"
                          borderRadius="50%"
                          bg={isActive ? "#27ae60" : "#94a3b8"}
                        />
                        <Flex
                          bg={isActive ? "#ecfdf5" : "#f1f5f9"}
                          borderRadius="4px"
                          px="6px"
                          py="2px"
                          display="inline-flex"
                          align="center"
                        >
                          <Text
                            fontSize="11px"
                            fontWeight="500"
                            color={isActive ? "#059669" : "#969696"}
                          >
                            {isActive ? "Active" : "Inactive"}
                          </Text>
                        </Flex>
                      </Flex>
                    </Td>

                    {/* Created Date Column */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(category.created_at || category.CreatedAt)}
                      </Text>
                    </Td>

                    {/* Actions Column */}
                    <Td py="10px" onClick={(e) => e.stopPropagation()}>
                      <HStack spacing="2px" justify="center">
                        <Tooltip label="View" hasArrow placement="top">
                          <IconButton
                            icon={<FaEye fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#F0EEFE", color: "#111111" }}
                            onClick={() => handleOpenView(category)}
                            aria-label="View"
                          />
                        </Tooltip>
                        <Tooltip label="Edit" hasArrow placement="top">
                          <IconButton
                            icon={<FaEdit fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#fef3c7", color: "#d97706" }}
                            onClick={() => handleOpenEdit(category)}
                            aria-label="Edit"
                          />
                        </Tooltip>
                        <Tooltip label="Delete" hasArrow placement="top">
                          <IconButton
                            icon={<FaTrash fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#969696"
                            borderRadius="6px"
                            _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                            onClick={() => handleOpenDelete(category)}
                            aria-label="Delete"
                          />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>
      ) : (
        /* ── Empty state matching Patients.jsx ── */
        <Flex
          justify="center"
          align="center"
          py="80px"
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #EFEFEF"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaBoxes} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm
                ? "No categories match your search"
                : "No categories yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm
                ? "Try adjusting your search terms or filters"
                : "Add your first item category to get started"}
            </Text>
            {!searchTerm && (
              <Button
                onClick={handleOpenCreate}
                bg="#111111"
                color="white"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                leftIcon={<FaPlus fontSize="10px" />}
                _hover={{ bg: "#262629" }}
                mt="8px"
              >
                New Category
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── View Category Modal (Styled like DialogModal in Patients.jsx) ── */}
      <Modal isOpen={isViewOpen} onClose={onViewClose} isCentered size="md">
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          overflow="hidden"
          maxW="560px"
          w="calc(100% - 32px)"
        >
          {/* Header */}
          <Flex
            px="20px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            gap="12px"
          >
            <Flex
              w="36px"
              h="36px"
              borderRadius="8px"
              bg="#F0EEFE"
              color="#111111"
              align="center"
              justify="center"
              flexShrink={0}
            >
              <FaBoxes fontSize="16px" />
            </Flex>
            <Box flex="1" minW="0">
              <Text
                fontSize="15px"
                fontWeight="600"
                color="#161616"
                lineHeight="1.3"
                noOfLines={1}
              >
                {selectedCategory?.category_name || "Category Details"}
              </Text>
              <Text fontSize="11.5px" color="#969696" lineHeight="1.3" mt="2px">
                ID #{selectedCategory?.category_id}
              </Text>
            </Box>

            {selectedCategory && (
              <Flex align="center" gap="5px" flexShrink={0}>
                <Box
                  w="6px"
                  h="6px"
                  borderRadius="50%"
                  bg={selectedCategory.is_active ? "#27ae60" : "#94a3b8"}
                />
                <Text fontSize="11px" color="#969696">
                  {selectedCategory.is_active ? "Active" : "Inactive"}
                </Text>
              </Flex>
            )}

            <ModalCloseButton
              position="static"
              size="sm"
              w="28px"
              h="28px"
              ml="4px"
              color="#969696"
              borderRadius="6px"
              _hover={{ bg: "#f5f7fa", color: "#161616" }}
            />
          </Flex>

          {/* Body */}
          <ModalBody px="20px" py="18px">
            {selectedCategory && (
              <VStack spacing="14px" align="stretch">
                {/* Summary bar */}
                <Flex
                  gap="18px"
                  px="14px"
                  py="10px"
                  bg="#F1F1F1"
                  borderRadius="8px"
                  border="1px solid #EFEFEF"
                  align="center"
                  wrap="wrap"
                >
                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Status
                    </Text>
                    <Flex
                      bg={selectedCategory.is_active ? "#ecfdf5" : "#f1f5f9"}
                      borderRadius="4px"
                      px="6px"
                      py="1px"
                      align="center"
                    >
                      <Text
                        fontSize="11px"
                        fontWeight="500"
                        color={
                          selectedCategory.is_active ? "#059669" : "#969696"
                        }
                      >
                        {selectedCategory.is_active ? "Active" : "Inactive"}
                      </Text>
                    </Flex>
                  </Flex>

                  <Flex align="center" gap="6px">
                    <Text
                      fontSize="10px"
                      color="#b0b8c4"
                      fontWeight="600"
                      textTransform="uppercase"
                      letterSpacing="0.04em"
                    >
                      Created
                    </Text>
                    <Text fontSize="12px" color="#161616" fontWeight="500">
                      {formatDate(
                        selectedCategory.created_at || selectedCategory.CreatedAt
                      )}
                    </Text>
                  </Flex>
                </Flex>

                {/* Details Section */}
                <Box>
                  <Text
                    fontSize="10px"
                    fontWeight="600"
                    color="#b0b8c4"
                    textTransform="uppercase"
                    letterSpacing="0.08em"
                    mb="6px"
                    pb="6px"
                    borderBottom="1px solid #EFEFEF"
                  >
                    Information
                  </Text>

                  {/* Category Name */}
                  <Flex
                    justify="space-between"
                    align="baseline"
                    py="8px"
                    borderBottom="1px solid #f0f2f5"
                  >
                    <Text
                      fontSize="12px"
                      fontWeight="500"
                      color="#969696"
                      flexShrink={0}
                      mr="16px"
                    >
                      Category Name
                    </Text>
                    <Text
                      fontSize="12.5px"
                      fontWeight="500"
                      color="#161616"
                      textAlign="right"
                      wordBreak="break-word"
                    >
                      {selectedCategory.category_name}
                    </Text>
                  </Flex>

                  {/* Description */}
                  <Flex
                    justify="space-between"
                    align="baseline"
                    py="8px"
                    borderBottom="1px solid #f0f2f5"
                  >
                    <Text
                      fontSize="12px"
                      fontWeight="500"
                      color="#969696"
                      flexShrink={0}
                      mr="16px"
                    >
                      Description
                    </Text>
                    <Text
                      fontSize="12.5px"
                      fontWeight="400"
                      color="#161616"
                      textAlign="right"
                      wordBreak="break-word"
                      maxW="340px"
                    >
                      {selectedCategory.description || "—"}
                    </Text>
                  </Flex>

                  {/* Created By */}
                  {selectedCategory.created_by && (
                    <Flex
                      justify="space-between"
                      align="baseline"
                      py="8px"
                      borderBottom="1px solid #f0f2f5"
                    >
                      <Text
                        fontSize="12px"
                        fontWeight="500"
                        color="#969696"
                        flexShrink={0}
                        mr="16px"
                      >
                        Created By
                      </Text>
                      <Text
                        fontSize="12.5px"
                        fontWeight="400"
                        color="#161616"
                        textAlign="right"
                      >
                        {selectedCategory.created_by}
                      </Text>
                    </Flex>
                  )}
                </Box>
              </VStack>
            )}
          </ModalBody>

          {/* Footer */}
          <Flex
            px="20px"
            py="12px"
            borderTop="1px solid #EFEFEF"
            justify="flex-end"
            gap="8px"
          >
            <Button
              variant="outline"
              onClick={onViewClose}
              size="sm"
              h="30px"
              px="14px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              _hover={{ bg: "#f5f7fa" }}
            >
              Close
            </Button>
            <Button
              bg="#111111"
              color="white"
              size="sm"
              h="30px"
              px="14px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              leftIcon={<FaEdit fontSize="11px" />}
              _hover={{ bg: "#262629" }}
              _active={{ bg: "#111111" }}
              onClick={() => handleOpenEdit(selectedCategory)}
            >
              Edit Category
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ── Create / Edit Category Modal ── */}
      <Modal isOpen={isFormOpen} onClose={onFormClose} isCentered size="md">
        <ModalOverlay bg="rgba(0,0,0,0.3)" backdropFilter="blur(4px)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          overflow="hidden"
          maxW="500px"
          w="calc(100% - 32px)"
        >
          {/* Header */}
          <Flex
            px="20px"
            py="14px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            justify="space-between"
          >
            <Text fontSize="14px" fontWeight="600" color="#161616">
              {isEditing ? "Edit Category" : "New Category"}
            </Text>
            <ModalCloseButton
              position="static"
              size="sm"
              w="26px"
              h="26px"
              color="#969696"
              borderRadius="6px"
              _hover={{ bg: "#f5f7fa", color: "#161616" }}
            />
          </Flex>

          {/* Body */}
          <ModalBody px="20px" py="18px">
            <VStack spacing="14px" align="stretch">
              <FormControl isRequired>
                <FormLabel
                  fontSize="12px"
                  fontWeight="500"
                  color="#5f6b7a"
                  mb="6px"
                >
                  Category Name
                </FormLabel>
                <Input
                  name="category_name"
                  value={formData.category_name}
                  onChange={handleInputChange}
                  placeholder="e.g. Surgical Equipment, Consumables"
                  fontSize="12.5px"
                  h="34px"
                  borderRadius="6px"
                  borderColor="#d0d5dd"
                  _placeholder={{ color: "#b0b8c4" }}
                  _focus={{
                    borderColor: "#111111",
                    boxShadow: "0 0 0 1px #111111",
                  }}
                />
              </FormControl>

              <FormControl>
                <FormLabel
                  fontSize="12px"
                  fontWeight="500"
                  color="#5f6b7a"
                  mb="6px"
                >
                  Description
                </FormLabel>
                <Textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Enter category description..."
                  fontSize="12.5px"
                  borderRadius="6px"
                  borderColor="#d0d5dd"
                  rows={3}
                  _placeholder={{ color: "#b0b8c4" }}
                  _focus={{
                    borderColor: "#111111",
                    boxShadow: "0 0 0 1px #111111",
                  }}
                />
              </FormControl>

              <FormControl
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                pt="4px"
              >
                <Box>
                  <FormLabel
                    fontSize="12px"
                    fontWeight="500"
                    color="#5f6b7a"
                    mb="0"
                  >
                    Active Status
                  </FormLabel>
                  <Text fontSize="11px" color="#94a3b8">
                    Enable or disable this category for item assignment
                  </Text>
                </Box>
                <Switch
                  name="is_active"
                  isChecked={formData.is_active}
                  onChange={handleInputChange}
                  colorScheme="blue"
                  size="md"
                />
              </FormControl>
            </VStack>
          </ModalBody>

          {/* Footer */}
          <Flex
            px="20px"
            py="12px"
            borderTop="1px solid #EFEFEF"
            justify="flex-end"
            gap="8px"
          >
            <Button
              variant="outline"
              onClick={onFormClose}
              size="sm"
              h="30px"
              px="14px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              borderColor="#d0d5dd"
              color="#5f6b7a"
              _hover={{ bg: "#f5f7fa" }}
            >
              Cancel
            </Button>
            <Button
              bg="#111111"
              color="white"
              size="sm"
              h="30px"
              px="16px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#262629" }}
              _active={{ bg: "#111111" }}
              onClick={handleSaveCategory}
              isLoading={formLoading}
            >
              {isEditing ? "Save Changes" : "Create Category"}
            </Button>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ── Delete Confirmation Dialog (Matching Patients.jsx AlertDialog) ── */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelDeleteRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay bg="blackAlpha.200">
          <AlertDialogContent
            borderRadius="10px"
            boxShadow="0 8px 32px rgba(0,0,0,0.12)"
            border="1px solid #EFEFEF"
          >
            <AlertDialogHeader
              fontSize="13px"
              fontWeight="600"
              color="#161616"
              pb="8px"
            >
              Delete Category
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete the category "
              {selectedCategory?.category_name}"? This action cannot be undone and
              all associated item configurations may be affected.
            </AlertDialogBody>

            <AlertDialogFooter pt="8px">
              <Button
                ref={cancelDeleteRef}
                onClick={onDeleteClose}
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                _hover={{ bg: "#f5f7fa" }}
              >
                Cancel
              </Button>
              <Button
                bg="#dc2626"
                color="white"
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                _hover={{ bg: "#b91c1c" }}
                onClick={handleDeleteCategory}
                isLoading={formLoading}
                ml="8px"
              >
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default CategoryManagement;