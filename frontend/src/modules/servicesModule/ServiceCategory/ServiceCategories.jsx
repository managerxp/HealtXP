// App.jsx or ServiceCategories.jsx
import React, { useState } from "react";
import {
  Box,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  HStack,
  IconButton,
  useDisclosure,
  Container,
  Heading,
  useToast,
  Text,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon, EditIcon } from "@chakra-ui/icons";
import AddCategoryModal from "./AddCategoryModal";
import axios from "axios";
import { useEffect } from "react";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";

const ServiceCategories = () => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [modalMode, setModalMode] = useState("create");
  const [loading, setLoading] = useState(false);

  const toast = useToast();

  const getAllServiceCategories = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/services/category`
      );
      setCategories(response.data.categories);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getAllServiceCategories();
  }, []);

  const handleOpenCreateModal = () => {
    setModalMode("create");
    setSelectedCategory(null);
    onOpen();
  };

  const handleOpenEditModal = (category) => {
    setModalMode("edit");
    setSelectedCategory(category);
    onOpen();
  };

  const handleSaveCategory = async (data, mode) => {
    try {
      let response;
      if (mode === "create") {
        response = await axios.post(
          `${import.meta.env.VITE_API_URL}/services/category`,
          data
        );
        setCategories((prev) => [...prev, response.data.newCategory]);
        return response;
      } else {
        response = await axios.put(
          `${import.meta.env.VITE_API_URL}/services/category/${
            selectedCategory.category_id
          }`,
          data
        );
        setCategories((prev) =>
          prev.map((c) =>
            c.category_id !== selectedCategory.category_id
              ? c
              : response.data.updatedCategory
          )
        );
        return response;
      }
    } catch (error) {
      console.error(error);
      throw error;
    }
  };

  const handleDelete = async (category) => {
    setLoading(true);
    try {
      const response = await axios.delete(
        `${import.meta.env.VITE_API_URL}/services/category/${
          category.category_id
        }`
      );
      // console.log(response.data);
      setCategories((prev) =>
        prev.filter(
          (c) => c.category_id !== response.data.deletedCategory.category_id
        )
      );

      toast({
        title: `Success`,
        description: response.data.message,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Container maxW="container.xl" py={8}>
      <HStack justify="space-between" mb={6}>
        <Heading size="lg">Service Categories</Heading>
        <Button
          leftIcon={<AddIcon />}
          colorScheme="blue"
          onClick={handleOpenCreateModal}
        >
          Add Category
        </Button>
      </HStack>

      <Box bg="white" borderRadius="lg" boxShadow="sm" p={4}>
        <Table variant="simple">
          <Thead>
            <Tr>
              <Th>ID</Th>
              <Th>Name</Th>
              <Th>Created At</Th>
              <Th>Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {categories.length === 0 ? (
              <Tr>
                <Td colSpan={7} textAlign="center" py={8}>
                  <Text color="gray.500">
                    No Category found. Try adding a One.
                  </Text>
                </Td>
              </Tr>
            ) : (
              categories.map((category) => (
                <Tr key={category.category_id}>
                  <Td>{category.category_id}</Td>
                  <Td fontWeight="medium">{category.category_name}</Td>
                  <Td fontWeight="medium">
                    {
                      new Date(category.updated_at)
                        .toLocaleString()
                        .split(",")[0]
                    }
                  </Td>
                  <Td>
                    <IconButton
                      icon={<EditIcon />}
                      size="md"
                      variant="ghost"
                      onClick={() => handleOpenEditModal(category)}
                      aria-label="Edit category"
                    />
                    <IconButton
                      icon={<DeleteIcon />}
                      size="md"
                      variant="ghost"
                      onClick={() => handleDelete(category)}
                      aria-label="Delete category"
                    />
                  </Td>
                </Tr>
              ))
            )}
          </Tbody>
        </Table>
      </Box>

      <AddCategoryModal
        isOpen={isOpen}
        onClose={onClose}
        mode={modalMode}
        category={selectedCategory}
        onSave={handleSaveCategory}
      />
    </Container>
  );
};

export default ServiceCategories;
