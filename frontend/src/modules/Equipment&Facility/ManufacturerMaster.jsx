import React, { useState, useEffect } from "react";
import {
    Box, Container, Heading, Text, FormControl, FormLabel,
    Button, Card, CardHeader, CardBody, Stack, Table, Thead, Tbody,
    Tr, Th, Td, useToast, IconButton, HStack, InputGroup, InputLeftElement,
    Collapse, Flex, Input, useDisclosure, Spinner, SimpleGrid,Textarea
} from "@chakra-ui/react";
import { FiPlus, FiSearch, FiEdit, FiTrash2, FiCpu, FiChevronDown, FiChevronUp } from "react-icons/fi";
import Select from "react-select";
import { ManufacturerAPI } from "../../utils/api";

const ManufacturerMaster = () => {
    const [manufacturers, setManufacturers] = useState([]);
    const [formData, setFormData] = useState({
        name: "",
        country: null,
        status: "active",
        contact: "",
        email: "",
        address: "",
        description: ""
    });
    const [searchTerm, setSearchTerm] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [countries, setCountries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const { isOpen, onToggle } = useDisclosure();
    const toast = useToast();

    // Fetch countries
    useEffect(() => {
        const fetchCountries = async () => {
            try {
                const res = await fetch("https://restcountries.com/v3.1/all?fields=name,cca2");
                const data = await res.json();
                const options = data
                    .map(c => ({ value: c.cca2, label: c.name.common }))
                    .sort((a, b) => a.label.localeCompare(b.label));
                setCountries(options);
            } catch (err) {
                console.error(err);
            }
        };
        fetchCountries();
    }, []);

    // Fetch manufacturers
    useEffect(() => {
        const fetchManufacturers = async () => {
            try {
                setLoading(true);
                const res = await ManufacturerAPI.getAllManufacturers();
                setManufacturers(res.data || []);
            } catch (err) {
                toast({ title: "Error fetching manufacturers", status: "error", duration: 3000 });
            } finally {
                setLoading(false);
            }
        };
        fetchManufacturers();
    }, []);

    // Add/Update manufacturer
    const handleSubmit = async (e) => {
        e.preventDefault();

        const name = formData.name.trim().toUpperCase();
        if (!name) return toast({ title: "Manufacturer Name required", status: "error", duration: 3000 });
        if (!formData.country) return toast({ title: "Country required", status: "error", duration: 3000 });
        if (!formData.status) return toast({ title: "Status required", status: "error", duration: 3000 });
        if (!formData.contact) return toast({ title: "Contact Number required", status: "error", duration: 3000 });
        if (!formData.email) return toast({ title: "Email required", status: "error", duration: 3000 });
        if (!formData.address) return toast({ title: "Address required", status: "error", duration: 3000 });

        // Duplicate check
        const isDuplicate = manufacturers.some(m =>
            m.name.toUpperCase() === name && (editingId ? (m.manufacturer_id || m.id) !== editingId : true)
        );
        if (isDuplicate) return toast({ title: "Manufacturer name already exists", status: "error", duration: 3000 });

        setSubmitting(true);
        const payload = {
            name,
            country: formData.country.label,
            status: formData.status,
            contact: formData.contact,
            email: formData.email,
            address: formData.address,
            created_by: "Admin",
            updated_by: "Admin"
        };

        try {
            if (editingId) {
                await ManufacturerAPI.updateManufacturer(editingId, payload);
                toast({ title: "Manufacturer updated", status: "success", duration: 3000 });
            } else {
                await ManufacturerAPI.createManufacturer(payload);
                toast({ title: "Manufacturer added", status: "success", duration: 3000 });
            }
            setFormData({
                name: "",
                country: null,
                status: "active",
                contact: "",
                email: "",
                address: "",
                description: ""
            });

            setEditingId(null);
            onToggle();
            const res = await ManufacturerAPI.getAllManufacturers();
            setManufacturers(res.data || []);
        } catch (err) {
            toast({ title: err.response?.data?.msg || "Server error", status: "error", duration: 3000 });
        } finally {
            setSubmitting(false);
        }
    };

    // Edit
    const handleEdit = (m) => {
        const selectedCountry = countries.find(c => c.label === m.country) || null;
        setFormData({
            name: m.name,
            country: selectedCountry,
            status: m.status,
            contact: m.contact,
            email: m.email,
            address: m.address
        });
        setEditingId(m.manufacturer_id || m.id);
        if (!isOpen) onToggle();
    };

    // Delete
    const handleDelete = async (id) => {
        try {
            await ManufacturerAPI.deleteManufacturer(id);
            toast({ title: "Manufacturer deleted", status: "info", duration: 3000 });
            setManufacturers(manufacturers.filter(m => (m.manufacturer_id || m.id) !== id));
        } catch (err) {
            toast({ title: "Error deleting manufacturer", status: "error", duration: 3000 });
        }
    };

    // Pagination
    const filteredManufacturers = manufacturers.filter(m =>
        m.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
    const totalPages = Math.ceil(filteredManufacturers.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = filteredManufacturers.slice(indexOfFirstItem, indexOfLastItem);
    const handlePrevPage = () => setCurrentPage(prev => Math.max(prev - 1, 1));
    const handleNextPage = () => setCurrentPage(prev => Math.min(prev + 1, totalPages));

    return (
        <Box bg="gray.50" minH="100vh" py={4}>
            <Container maxW="container.lg">
                <Flex mb={6} align="center">
                    <Heading as="h1" size="lg" display="flex" alignItems="center" color="gray.700">
                        <FiCpu style={{ marginRight: "10px", color: "#3182CE" }} /> Manufacturer Master
                    </Heading>
                </Flex>

                {/* Add/Edit Form */}
                <Card shadow="md">
                    <CardHeader bg="blue.50" py={3}>
                        <Flex justify="space-between" align="center">
                            <Heading as="h2" size="sm" color="blue.700">
                                <FiPlus style={{ marginRight: "8px" }} /> {editingId ? "Edit Manufacturer" : "Add Manufacturer"}
                            </Heading>
                            <IconButton icon={isOpen ? <FiChevronUp /> : <FiChevronDown />} size="sm" variant="ghost" onClick={onToggle} />
                        </Flex>
                    </CardHeader>
                    <Collapse in={isOpen}>
                        <CardBody>
                            <form onSubmit={handleSubmit}>
                                <Stack spacing={3}>
                                    <SimpleGrid columns={2} spacing={3}>
                                        <FormControl isRequired>
                                            <FormLabel>Manufacturer Name</FormLabel>
                                            <Input
                                                value={formData.name}
                                                onChange={(e) => setFormData({ ...formData, name: e.target.value.toUpperCase() })}
                                                size="sm"
                                                placeholder="Enter name"
                                            />
                                        </FormControl>

                                        <FormControl isRequired>
                                            <FormLabel>Country</FormLabel>
                                            <Select
                                                options={countries}
                                                value={formData.country}
                                                onChange={(selected) => setFormData({ ...formData, country: selected })}
                                                placeholder="Select country..."
                                                isSearchable
                                                menuPortalTarget={document.body}
                                                menuPosition="fixed"
                                                styles={{ menuPortal: base => ({ ...base, zIndex: 9999 }) }}
                                            />
                                        </FormControl>
                                        <FormControl isRequired>
                                            <FormLabel>Contact Number</FormLabel>
                                            <Input
                                                value={formData.contact}
                                                onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                                                size="sm"
                                                placeholder="Enter contact number"
                                            />
                                        </FormControl>

                                        <FormControl isRequired>
                                            <FormLabel>Email</FormLabel>
                                            <Input
                                                value={formData.email}
                                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                                size="sm"
                                                placeholder="Enter email"
                                            />
                                        </FormControl>

                                        <FormControl isRequired>
                                            <FormLabel>Address</FormLabel>
                                            <Input
                                                value={formData.address}
                                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                                size="sm"
                                                placeholder="Enter address"
                                            />
                                        </FormControl>
                                        <FormControl isRequired>
                                            <FormLabel>Status</FormLabel>
                                            <Select
                                                options={[
                                                    { value: "active", label: "Active" },
                                                    { value: "inactive", label: "Inactive" }
                                                ]}
                                                value={{ value: formData.status, label: formData.status.charAt(0).toUpperCase() + formData.status.slice(1) }}
                                                onChange={(selected) => setFormData({ ...formData, status: selected.value })}
                                            />
                                        </FormControl>

                                    </SimpleGrid>
                                    <SimpleGrid columns={1} spacing={3}>
                                        <FormControl>
                                            <FormLabel>Description</FormLabel>
                                            <Textarea
                                                value={formData.description}
                                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                                size="sm"
                                                placeholder="Enter description"
                                                rows={2} // adjust number of visible lines
                                            />
                                        </FormControl>
                                    </SimpleGrid>
                                    <Button type="submit" size="sm" colorScheme="blue" isLoading={submitting}>
                                        {editingId ? "Update Manufacturer" : "Add Manufacturer"}
                                    </Button>
                                </Stack>
                            </form>
                        </CardBody>
                    </Collapse>
                </Card>

                {/* Manufacturer Table */}
                <Card mt={6}>
                    <CardHeader bg="blue.50" py={3}>
                        <Flex justify="space-between" align="center">
                            <Heading as="h3" size="sm" color="blue.700">Manufacturers</Heading>
                            <InputGroup size="sm" w="200px">
                                <InputLeftElement><FiSearch color="gray.400" /></InputLeftElement>
                                <Input placeholder="Search..." value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }} />
                            </InputGroup>
                        </Flex>
                    </CardHeader>
                    <CardBody>
                        {loading ? <Spinner /> : (
                            <>
                                {filteredManufacturers.length === 0 ? <Text>No manufacturers found</Text> : (
                                    <>
                                        <Table size="sm">
                                            <Thead>
                                                <Tr>
                                                    <Th>Name</Th>
                                                    <Th>Country</Th>
                                                    <Th>Status</Th>
                                                    <Th>Contact</Th>
                                                    <Th>Email</Th>
                                                    <Th>Address</Th>
                                                    <Th>Actions</Th>
                                                </Tr>
                                            </Thead>
                                            <Tbody>
                                                {currentItems.map(m => (
                                                    <Tr key={m.manufacturer_id || m.id}>
                                                        <Td>{m.name}</Td>
                                                        <Td>{m.country}</Td>
                                                        <Td>{m.status}</Td>
                                                        <Td>{m.contact_number}</Td>
                                                        <Td>{m.email}</Td>
                                                        <Td>{m.address}</Td>
                                                        <Td>
                                                            <HStack spacing={2}>
                                                                <IconButton icon={<FiEdit />} size="xs" onClick={() => handleEdit(m)} />
                                                                <IconButton icon={<FiTrash2 />} size="xs" colorScheme="red" onClick={() => handleDelete(m.manufacturer_id || m.id)} />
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
                            </>
                        )}
                    </CardBody>
                </Card>
            </Container>
        </Box>
    );
};

export default ManufacturerMaster;
