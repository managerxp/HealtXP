import React, { useState, useEffect } from "react";
import {
  Box, Container, Heading, Text, FormControl, FormLabel,
  Button, Card, CardHeader, CardBody, Stack, Table, Thead, Tbody,
  Tr, Th, Td, useToast, IconButton, HStack, InputGroup, InputLeftElement,
  Collapse, Flex, Input, useDisclosure, Spinner, SimpleGrid
} from "@chakra-ui/react";
import { FiPlus, FiSearch, FiEdit, FiTrash2, FiTag, FiChevronDown, FiChevronUp } from "react-icons/fi";
import Select from "react-select";
import { EquipmentNameMasterAPI, categoryAPI } from "../../utils/api"; // ✅ correct import

const EquipmentNameMaster = () => {
  const [equipments, setEquipments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [formData, setFormData] = useState({
    category: null,
    equipmentName: "",
    prefix: "",
    status: { value: "active", label: "Active" },
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [loadingCategory, setLoadingCategory] = useState(false);
  const { isOpen, onToggle } = useDisclosure();
  const toast = useToast();

  // ✅ Fetch all categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await categoryAPI.getAllCategories();
        // console.log("Fetched categories:", res.data);
        const categoryOptions = (res.data || []).map((c) => ({
          value: c.category_id,
          label: c.name,
        }));
        setCategories(categoryOptions);
      } catch (err) {
        toast({ title: "Error fetching categories", status: "error", duration: 3000 });
      }
    };
    fetchCategories();
  }, [toast]);

  // ✅ Fetch all equipment names
  useEffect(() => {
    const fetchEquipments = async () => {
      try {
        setLoading(true);
        const res = await EquipmentNameMasterAPI.getAllEquipmentNames();
        setEquipments(res.data || []);
      } catch (err) {
        toast({ title: "Error fetching equipment list", status: "error", duration: 3000 });
      } finally {
        setLoading(false);
      }
    };
    fetchEquipments();
  }, [toast]);

  // ✅ Add or Update
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.category || !formData.equipmentName || !formData.prefix) {
      return toast({ title: "Please fill all required fields", status: "warning", duration: 3000 });
    }

    const payload = {
      category_id: formData.category.value,
      equipment_name: formData.equipmentName.trim(),
      prefix: formData.prefix.trim().toUpperCase(),
      status: formData.status.value,
      created_by: "Admin",
      updated_by: "Admin",
    };

    try {
      setSubmitting(true);
      if (editingId) {
        await EquipmentNameMasterAPI.updateEquipmentName(editingId, payload);
        toast({ title: "Equipment updated successfully", status: "success", duration: 3000 });
      } else {
        await EquipmentNameMasterAPI.createEquipmentName(payload);
        toast({ title: "Equipment added successfully", status: "success", duration: 3000 });
      }

      setFormData({
        category: null,
        equipmentName: "",
        prefix: "",
        status: { value: "active", label: "Active" },
      });
      setEditingId(null);
      onToggle();
      const res = await EquipmentNameMasterAPI.getAllEquipmentNames();
      setEquipments(res.data || []);
    } catch (err) {
      toast({ title: err.response?.data?.msg || "Server error", status: "error", duration: 3000 });
    } finally {
      setSubmitting(false);
    }
  };
  
  // ✅ Edit
  const handleEdit = (item) => {
    const selectedCategory = categories.find((c) => c.value === item.category_id);
    setFormData({
      category: selectedCategory || null,
      equipmentName: item.equipment_name,
      prefix: item.prefix,
      status: { value: item.status, label: item.status.charAt(0).toUpperCase() + item.status.slice(1) },
    });
    setEditingId(item.equipment_name_id || item.id);
    if (!isOpen) onToggle();
  };

  // ✅ Delete
  const handleDelete = async (id) => {
    try {
      await EquipmentNameMasterAPI.deleteEquipmentName(id);
      toast({ title: "Deleted successfully", status: "info", duration: 3000 });
      setEquipments(equipments.filter((e) => (e.equipment_name_id || e.id) !== id));
    } catch (err) {
      toast({ title: "Error deleting", status: "error", duration: 3000 });
    }
  };

  // ✅ Pagination + Search
  const filteredEquipments = equipments.filter((e) =>
    e.equipment_name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const totalPages = Math.ceil(filteredEquipments.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredEquipments.slice(indexOfFirstItem, indexOfLastItem);

  const handlePrevPage = () => setCurrentPage((prev) => Math.max(prev - 1, 1));
  const handleNextPage = () => setCurrentPage((prev) => Math.min(prev + 1, totalPages));

  return (
    <Box bg="gray.50" minH="100vh" py={4}>
      <Container maxW="container.lg">
        <Flex mb={6} align="center">
          <Heading as="h1" size="lg" display="flex" alignItems="center" color="gray.700">
            <FiTag style={{ marginRight: "10px", color: "#3182CE" }} /> Equipment Name Master
          </Heading>
        </Flex>

        {/* Add/Edit Form */}
        <Card shadow="md">
          <CardHeader bg="blue.50" py={3}>
            <Flex justify="space-between" align="center">
              <Heading as="h2" size="sm" color="blue.700">
                <FiPlus style={{ marginRight: "8px" }} /> {editingId ? "Edit Equipment Name" : "Add Equipment Name"}
              </Heading>
              <IconButton
                icon={isOpen ? <FiChevronUp /> : <FiChevronDown />}
                size="sm"
                variant="ghost"
                onClick={onToggle}
              />
            </Flex>
          </CardHeader>

          <Collapse in={isOpen}>
            <CardBody>
              <form onSubmit={handleSubmit}>
                <Stack spacing={3}>
                  <SimpleGrid columns={2} spacing={3}>
                    <FormControl isRequired>
                      <FormLabel>Category</FormLabel>
                      {loadingCategory ? (
                        <Spinner size="sm" />
                      ) : (
                        <Select
                          options={categories.map((c) => ({
                            value: c.value || c.category_id,
                            label: c.label || c.name,
                          }))}
                          value={
                            categories
                              .map((c) => ({
                                value: c.value || c.category_id,
                                label: c.label || c.name,
                              }))
                              .find((opt) => opt.value === formData.category?.value) || formData.category || null
                          }
                          onChange={(selected) => setFormData({ ...formData, category: selected })}
                          placeholder="Select category..."
                          isClearable
                          isSearchable
                          menuPortalTarget={document.body}
                          menuPosition="fixed"
                          styles={{
                            menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                            menu: (base) => ({
                              ...base,
                              maxHeight: 200,
                              overflowY: "auto",
                              borderRadius: "8px",
                            }),
                            control: (base) => ({
                              ...base,
                              boxShadow: "none",
                              borderColor: "#CBD5E0",
                              "&:hover": { borderColor: "#3182CE" },
                              fontSize: "0.9rem",
                            }),
                          }}
                        />
                      )}
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel>Equipment Name</FormLabel>
                      <Input
                        value={formData.equipmentName}
                        onChange={(e) => setFormData({ ...formData, equipmentName: e.target.value })}
                        size="sm"
                        placeholder="Enter equipment name"
                      />
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel>Prefix</FormLabel>
                      <Input
                        value={formData.prefix}
                        onChange={(e) => setFormData({ ...formData, prefix: e.target.value.toUpperCase() })}
                        size="sm"
                        placeholder="Ex: VENT, BPM, etc."
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel>Status</FormLabel>
                      <Select
                        options={[
                          { value: "active", label: "Active" },
                          { value: "inactive", label: "Inactive" },
                        ]}
                        value={formData.status}
                        onChange={(selected) => setFormData({ ...formData, status: selected })}
                        isSearchable
                        menuPortalTarget={document.body}
                        menuPosition="fixed"
                        styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
                      />
                    </FormControl>
                  </SimpleGrid>

                  <Button type="submit" size="sm" colorScheme="blue" isLoading={submitting}>
                    {editingId ? "Update Equipment" : "Add Equipment"}
                  </Button>
                </Stack>
              </form>
            </CardBody>
          </Collapse>
        </Card>

        {/* Equipment Table */}
        <Card mt={6}>
          <CardHeader bg="blue.50" py={3}>
            <Flex justify="space-between" align="center">
              <Heading as="h3" size="sm" color="blue.700">
                Equipment List
              </Heading>
              <InputGroup size="sm" w="200px">
                <InputLeftElement>
                  <FiSearch color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </InputGroup>
            </Flex>
          </CardHeader>

          <CardBody>
            {loading ? (
              <Spinner />
            ) : filteredEquipments.length === 0 ? (
              <Text>No equipment found</Text>
            ) : (
              <>
                <Table size="sm">
                  <Thead>
                    <Tr>
                      <Th>Category</Th>
                      <Th>Equipment Name</Th>
                      <Th>Prefix</Th>
                      <Th>Status</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {currentItems.map((e) => (
                      <Tr key={e.equipment_name_id || e.id}>
                        <Td>{e.name}</Td>
                        <Td>{e.equipment_name}</Td>
                        <Td>{e.prefix}</Td>
                        <Td>{e.status}</Td>
                        <Td>
                          <HStack spacing={2}>
                            <IconButton icon={<FiEdit />} size="xs" onClick={() => handleEdit(e)} />
                            <IconButton
                              icon={<FiTrash2 />}
                              size="xs"
                              colorScheme="red"
                              onClick={() => handleDelete(e.equipment_name_id || e.id)}
                            />
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>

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

export default EquipmentNameMaster;
