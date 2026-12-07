import React, { useState, useEffect } from "react";
import {
    Box, Container, Heading, Text, FormControl, FormLabel, Input,
    Button, Card, CardHeader, CardBody, Stack, Table, Thead, Tbody,
    Tr, Th, Td, useToast, IconButton, HStack, InputGroup, InputLeftElement,
    Collapse, Flex, useDisclosure
} from "@chakra-ui/react";
import { FiPlus, FiSearch, FiEdit, FiTrash2, FiLayers, FiChevronDown, FiChevronUp } from "react-icons/fi";
import Select from "react-select";
import { categoryAPI, equipmentAPI } from "../../utils/api"; // assuming you have API functions

const AddEquipmentMaster = () => {
    const [categories, setCategories] = useState([]);
    const [equipments, setEquipments] = useState([]);
    const [formData, setFormData] = useState({ name: "", category_id: null, description: "", status: "active" });
    const [searchTerm, setSearchTerm] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(true);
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
        fetchEquipments();
    }, []);

    const fetchCategories = async () => {
        try {
            const res = await categoryAPI.getAllCategories();
            setCategories(res.data.map(c => ({ value: c.category_id, label: c.name })));
        } catch (err) {
            toast({ title: "Failed to fetch categories", status: "error", duration: 3000 });
        }
    };

    const fetchEquipments = async () => {
        try {
            setLoading(true);
            const res = await equipmentAPI.getAllEquipments();
            setEquipments(res.data);
            setLoading(false);
        } catch (err) {
            toast({ title: "Failed to fetch equipments", status: "error", duration: 3000 });
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.name || !formData.category_id) {
            toast({ title: "Name and category are required", status: "error", duration: 3000 });
            return;
        }

        try {
            if (editingId) {
                const res = await equipmentAPI.updateEquipment(editingId, { ...formData, updated_by: "Admin" });
                setEquipments(equipments.map(eq => eq.equipment_id === editingId ? res.data : eq));
                toast({ title: "Equipment updated", status: "success", duration: 3000 });
                setEditingId(null);
            } else {
                const res = await equipmentAPI.createEquipment({ ...formData, created_by: "Admin" });
                setEquipments([res.data, ...equipments]);
                toast({ title: "Equipment added", status: "success", duration: 3000 });
            }
            setFormData({ name: "", category_id: null, description: "", status: "active" });
        } catch (err) {
            toast({ title: "Operation failed", status: "error", duration: 3000 });
        }
    };

    const handleEdit = (eq) => {
        setFormData({ 
            name: eq.name, 
            category_id: eq.category_id, 
            description: eq.description, 
            status: eq.status 
        });
        setEditingId(eq.equipment_id);
        if (!isOpen) onToggle();
    };

    const handleDelete = async (id) => {
        try {
            await equipmentAPI.deleteEquipment(id);
            setEquipments(equipments.filter(eq => eq.equipment_id !== id));
            toast({ title: "Equipment deleted", status: "info", duration: 3000 });
        } catch (err) {
            toast({ title: "Delete failed", status: "error", duration: 3000 });
        }
    };

    // Filter and paginate
    const filteredEquipments = equipments.filter(e =>
        e.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
    const totalPages = Math.ceil(filteredEquipments.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = filteredEquipments.slice(indexOfFirstItem, indexOfLastItem);

    return (
        <Box bg="gray.50" minH="100vh" py={4}>
            <Container maxW="container.lg">
                <Flex mb={6} align="center">
                    <Heading as="h1" size="lg" color="gray.700" display="flex" alignItems="center">
                        <FiLayers style={{ marginRight: "10px", color: "#3182CE" }} /> Equipment Master
                    </Heading>
                </Flex>

                {/* Add / Edit Equipment Form */}
                <Card shadow="md" borderWidth="1px">
                    <CardHeader bg="blue.50" py={3}>
                        <Flex justify="space-between" align="center">
                            <Heading as="h2" size="sm" color="blue.700" display="flex" alignItems="center">
                                <FiPlus style={{ marginRight: "8px" }} /> {editingId ? "Edit Equipment" : "Add Equipment"}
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
                                        <FormLabel fontSize="sm">Equipment Name</FormLabel>
                                        <Input
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            placeholder="Enter equipment name"
                                            size="sm"
                                        />
                                    </FormControl>

                                    <FormControl isRequired>
                                        <FormLabel fontSize="sm">Category</FormLabel>
                                        <Select
                                            options={categories}
                                            value={categories.find(c => c.value === formData.category_id)}
                                            onChange={(selected) => setFormData({ ...formData, category_id: selected.value })}
                                            placeholder="Select category"
                                            menuPortalTarget={document.body}
                                            styles={{ menuPortal: base => ({ ...base, zIndex: 9999 }) }}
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

                                    <Button type="submit" size="sm" colorScheme="blue">
                                        {editingId ? "Update Equipment" : "Add Equipment"}
                                    </Button>
                                </Stack>
                            </form>
                        </CardBody>
                    </Collapse>
                </Card>

                {/* Equipments Table */}
                <Card mt={6}>
                    <CardHeader bg="blue.50" py={3}>
                        <Flex justify="space-between" align="center">
                            <Heading as="h3" size="sm" color="blue.700">Equipments</Heading>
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
                        ) : filteredEquipments.length === 0 ? (
                            <Text fontSize="sm" color="gray.500">No equipments found</Text>
                        ) : (
                            <>
                                <Table size="sm">
                                    <Thead>
                                        <Tr>
                                            <Th>Name</Th>
                                            <Th>Category</Th>
                                            <Th>Description</Th>
                                            <Th>Status</Th>
                                            <Th>Actions</Th>
                                        </Tr>
                                    </Thead>
                                    <Tbody>
                                        {currentItems.map(eq => (
                                            <Tr key={eq.equipment_id}>
                                                <Td>{eq.name}</Td>
                                                <Td>{eq.category_name}</Td>
                                                <Td>{eq.description || "-"}</Td>
                                                <Td>{eq.status}</Td>
                                                <Td>
                                                    <HStack spacing={2}>
                                                        <IconButton
                                                            icon={<FiEdit />}
                                                            size="xs"
                                                            onClick={() => handleEdit(eq)}
                                                        />
                                                        <IconButton
                                                            icon={<FiTrash2 />}
                                                            size="xs"
                                                            colorScheme="red"
                                                            onClick={() => handleDelete(eq.equipment_id)}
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
                                        <Button size="sm" onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1}>Prev</Button>
                                        <Button size="sm" onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages}>Next</Button>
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

export default AddEquipmentMaster;
