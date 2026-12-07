// src/pages/AddShiftTemplate.jsx
import React, { useState, useEffect, useMemo } from "react";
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
    Input,
    InputGroup,
    InputLeftElement,
    Flex,
    Spinner,
    Center,
    useToast,
    IconButton,
    FormControl,
    FormLabel,
    Stack,
    Select,
} from "@chakra-ui/react";
import { FaSearch, FaPlus, FaEdit, FaTrash } from "react-icons/fa";
import { shiftTemplateAPI, masterDataAPI } from "../utils/api";
import { calculateDuration } from "../utils/calculateDuration";

const AddShiftTemplate = () => {
    const toast = useToast();

    const [shiftTemplates, setShiftTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize] = useState(5);

    const [newTemplate, setNewTemplate] = useState({
        role: "",
        name: "",
        start_time: "",
        end_time: "",
        duration_hours: "",
    });

    const [editId, setEditId] = useState(null);
    const [editValue, setEditValue] = useState({});

    const [roles, setRoles] = useState([]);
    const [loadingRoles, setLoadingRoles] = useState(true);

    const shiftOptions = ["Morning", "Evening", "Night"];

    // Fetch shift templates
    const fetchShiftTemplates = async () => {
        try {
            setLoading(true);
            const res = await shiftTemplateAPI.getShiftTemplates();
            setShiftTemplates(res.data || []);
        } catch (error) {
            console.error(error);
            toast({
                title: "Error",
                description: "Failed to fetch shift templates",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    // Fetch roles
    const fetchRoles = async () => {
        try {
            setLoadingRoles(true);
            const res = await masterDataAPI.getAllRoles();
            setRoles(res.data.roles || []);
        } catch (error) {
            console.error(error);
        } finally {
            setLoadingRoles(false);
        }
    };

    useEffect(() => {
        fetchShiftTemplates();
        fetchRoles();
    }, []);

    // ✅ Handle input for NEW template
    const handleChangeNew = (e) => {
        const { name, value } = e.target;
        let updated = { ...newTemplate, [name]: value };

        if (name === "start_time" || name === "end_time") {
            updated.duration_hours = calculateDuration(updated.start_time, updated.end_time);
        }

        setNewTemplate(updated);
    };

    // ✅ Handle input for EDIT
    const handleChangeEdit = (e) => {
        const { name, value } = e.target;
        let updated = { ...editValue, [name]: value };

        if (name === "start_time" || name === "end_time") {
            updated.duration_hours = calculateDuration(updated.start_time, updated.end_time);
        }

        setEditValue(updated);
    };

    // Add template
    const handleAddTemplate = async () => {
        const { role, name, start_time, end_time, duration_hours } = newTemplate;
        if (!role || !name || !start_time || !end_time || !duration_hours) {
            toast({
                title: "Validation Error",
                description: "All fields are required",
                status: "warning",
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        try {
            await shiftTemplateAPI.addShiftTemplate(newTemplate);
            toast({
                title: "Success",
                description: "Shift template added successfully",
                status: "success",
                duration: 3000,
                isClosable: true,
            });
            setNewTemplate({ role: "", name: "", start_time: "", end_time: "", duration_hours: "" });
            fetchShiftTemplates();
        } catch (error) {
            console.error(error);
            const errorMessage =
                error.response?.data?.error || "Failed to add shift template";

            toast({
                title: "Error",
                description: errorMessage,
                status: "error",
                duration: 4000,
                isClosable: true,
            });
        }
    };


    // Update template
    const handleUpdateTemplate = async (id) => {
        const { role, name, start_time, end_time, duration_hours } = editValue;

        if (!role || !name || !start_time || !end_time || !duration_hours) {
            toast({
                title: "Validation Error",
                description: "All fields are required",
                status: "warning",
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        try {
            await shiftTemplateAPI.updateShiftTemplate(id, editValue);
            toast({
                title: "Success",
                description: "Shift template updated successfully",
                status: "success",
                duration: 3000,
                isClosable: true,
            });
            setEditId(null);
            setEditValue({});
            fetchShiftTemplates();
        } catch (error) {
            console.error(error);
            toast({
                title: "Error",
                description: error.response?.data?.error || "Failed to update shift template",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        }
    };


    // Delete template
    const handleDeleteTemplate = async (id) => {
        try {
            await shiftTemplateAPI.deleteShiftTemplate(id);
            toast({
                title: "Deleted",
                description: "Shift template deleted successfully",
                status: "info",
                duration: 3000,
                isClosable: true,
            });
            fetchShiftTemplates();
        } catch (error) {
            console.error(error);
            toast({
                title: "Error",
                description: "Failed to delete shift template",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        }
    };

    // Filter search
    const filtered = useMemo(() => {
        const query = search.toLowerCase();
        return shiftTemplates.filter(
            (t) =>
                t.name.toLowerCase().includes(query) ||
                t.role.toLowerCase().includes(query) ||
                (t.start_time && t.start_time.toLowerCase().includes(query)) ||
                (t.end_time && t.end_time.toLowerCase().includes(query)) ||
                (t.duration_hours && t.duration_hours.toString().includes(query))
        );
    }, [shiftTemplates, search]);


    const totalPages = Math.ceil(filtered.length / pageSize);
    const currentData = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    return (
        <Box p={6}>
            {/* Add / Edit Form */}
            <Box borderWidth="1px" borderRadius="md" p={5} mb={6} boxShadow="md">
                <Heading size="md" mb={4}>
                    {editId ? "Edit Shift Template" : "Add New Shift Template"}
                </Heading>

                <Stack direction={["column", "row"]} spacing={4} mb={4}>
                    {/* Role */}
                    <FormControl>
                        <FormLabel>Role</FormLabel>
                        <Select
                            placeholder="Select role"
                            name="role"
                            value={editId ? editValue.role : newTemplate.role}
                            onChange={editId ? handleChangeEdit : handleChangeNew}
                        >
                            {roles.map((r) => (
                                <option key={r.rid} value={r.role}>
                                    {r.role}
                                </option>
                            ))}
                        </Select>
                    </FormControl>

                    {/* Shift Name */}
                    <FormControl>
                        <FormLabel>Shift Name</FormLabel>
                        <Select
                            placeholder="Select shift"
                            name="name"
                            value={editId ? editValue.name : newTemplate.name}
                            onChange={editId ? handleChangeEdit : handleChangeNew}
                        >
                            {shiftOptions.map((shift) => (
                                <option key={shift} value={shift}>
                                    {shift}
                                </option>
                            ))}
                        </Select>
                    </FormControl>

                    {/* Start Time */}
                    <FormControl>
                        <FormLabel>Start Time</FormLabel>
                        <Input
                            type="time"
                            name="start_time"
                            value={editId ? editValue.start_time : newTemplate.start_time}
                            onChange={editId ? handleChangeEdit : handleChangeNew}
                        />
                    </FormControl>

                    {/* End Time */}
                    <FormControl>
                        <FormLabel>End Time</FormLabel>
                        <Input
                            type="time"
                            name="end_time"
                            value={editId ? editValue.end_time : newTemplate.end_time}
                            onChange={editId ? handleChangeEdit : handleChangeNew}
                        />
                    </FormControl>

                    {/* Auto Duration */}
                    <FormControl>
                        <FormLabel>Duration (hours)</FormLabel>
                        <Input
                            type="text"
                            name="duration_hours"
                            value={editId ? editValue.duration_hours || "" : newTemplate.duration_hours || ""}
                            readOnly
                        />
                    </FormControl>
                </Stack>

                {/* Button Right */}
                <Flex justify="flex-end" gap={3}>
                    {editId && (
                        <Button colorScheme="gray" onClick={() => setEditId(null)}>
                            Cancel
                        </Button>
                    )}
                    <Button
                        colorScheme={editId ? "green" : "blue"}
                        leftIcon={editId ? <FaEdit /> : <FaPlus />}
                        onClick={editId ? () => handleUpdateTemplate(editId) : handleAddTemplate}
                    >
                        {editId ? "Update Shift Template" : "Add Shift Template"}
                    </Button>
                </Flex>
            </Box>

            {/* Search */}
            <InputGroup mb={4}>
                <InputLeftElement pointerEvents="none" children={<FaSearch color="gray.400" />} />
                <Input
                    placeholder="Search shift templates..."
                    value={search}
                    onChange={(e) => {
                        setSearch(e.target.value);
                        setCurrentPage(1);
                    }}
                />
            </InputGroup>

            {/* Table */}
            {loading ? (
                <Center>
                    <Spinner size="lg" />
                </Center>
            ) : (
                <Table variant="striped" colorScheme="gray">
                    <Thead bgGradient="linear(to-r, teal.500, blue.500)">
                        <Tr>
                            <Th color="white">#</Th>
                            <Th color="white">Role</Th>
                            <Th color="white">Shift Name</Th>
                            <Th color="white">Start</Th>
                            <Th color="white">End</Th>
                            <Th color="white">Duration</Th>
                            <Th color="white">Actions</Th>
                        </Tr>
                    </Thead>
                    <Tbody>
                        {currentData.map((t, idx) => (
                            <Tr key={t.template_id}>
                                <Td>{(currentPage - 1) * pageSize + idx + 1}</Td>
                                <Td>{t.role}</Td>
                                <Td>{t.name}</Td>
                                <Td>{t.start_time ? t.start_time.slice(0, 5) : ""}</Td>
                                <Td>{t.end_time ? t.end_time.slice(0, 5) : ""}</Td>
                                <Td>{t.duration_hours}</Td>
                                <Td>
                                    <Flex gap={2}>
                                        <IconButton
                                            icon={<FaEdit />}
                                            size="sm"
                                            colorScheme="yellow"
                                            onClick={() => {
                                                setEditId(t.template_id);
                                                setEditValue({
                                                    ...t,
                                                    start_time: t.start_time ? t.start_time.slice(0, 5) : "",
                                                    end_time: t.end_time ? t.end_time.slice(0, 5) : "",
                                                });
                                            }}
                                        />
                                        <IconButton
                                            icon={<FaTrash />}
                                            size="sm"
                                            colorScheme="red"
                                            onClick={() => handleDeleteTemplate(t.template_id)}
                                        />
                                    </Flex>
                                </Td>
                            </Tr>
                        ))}
                        {currentData.length === 0 && (
                            <Tr>
                                <Td colSpan={7} textAlign="center">
                                    No shift templates found
                                </Td>
                            </Tr>
                        )}
                    </Tbody>
                </Table>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
                <Flex mt={4} justify="center" gap={2}>
                    <Button onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} disabled={currentPage === 1}>
                        Prev
                    </Button>
                    <Box alignSelf="center">
                        Page {currentPage} of {totalPages}
                    </Box>
                    <Button onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages}>
                        Next
                    </Button>
                </Flex>
            )}
        </Box>
    );
};

export default AddShiftTemplate;
