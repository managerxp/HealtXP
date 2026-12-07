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
    AbsoluteCenter,
} from "@chakra-ui/react";
import { FaSearch, FaPlus, FaEdit, FaTrash } from "react-icons/fa";
import { employeeAPI } from "../utils/api";
import MultiSelect from "../components/ui/MultiSelect/MultiSelect";
import { days, recurrenceOptions } from "../utils/data/doctorAvailabilityData";
import { calculateDuration } from "../utils/calculateDuration";

function AddDoctorAvailability() {

    const [editId, setEditId] = useState(null);
    const [doctors, setDoctors] = useState([]);

    const [editDoctorAvailabilityData, setEditDoctorAvailabilityData] = useState(null);
    const [availabilityData, setAvailabilityData] = useState({
        doctor_id: [],
        day_of_week: [],
        start_time: '',
        end_time: '',
        recurrence: '',
        notes: '',
    })
    const [duration_hours, setDuration_hours] = useState('0.00');

    const [loading, setLoading] = useState(true);

    const getDoctors = async () => {
        try {
            const resposne = await employeeAPI.getDoctorsFromEmployees();

            const formatedDoctors = resposne.data.doctors.map(doc => ({
                // id: doc.employee_id,
                // name: `${doc.first_name} ${doc.last_name}`,
                // department: doc.department,
                value: doc.employee_id,
                label: `${doc.first_name} ${doc.last_name} , ${doc.department}`
            }))
            setDoctors(formatedDoctors);

        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        getDoctors();
    }, []);

    if (loading) {
        return (
            <AbsoluteCenter>
                <Spinner
                    thickness='4px'
                    speed='0.65s'
                    emptyColor='gray.200'
                    color='blue.500'
                    size='xl' />
            </AbsoluteCenter>
        )
    };

    const handleEdit = () => {

    };

    const updateAvailabilty = () => {

    };

    const addAvailability = () => {
        console.log(availabilityData);

    };

    const handleChange = (e, actionMeta) => {
        // Case 1: Normal input/select (SyntheticEvent)
        if (e && e.target) {
            const { name, value } = e.target;

            if (name === "start_time" || name === "end_time") {
                const hours = calculateDuration(
                    availabilityData.start_time,
                    availabilityData.end_time
                );
                setDuration_hours(hours);   
            }


            availabilityData((prev) => ({
                ...prev,
                [name]: value,
            }));
        }
        // Case 2: react-select
        else if (actionMeta) {
            const { name } = actionMeta;
            const value = Array.isArray(e) ? e.map((item) => item.value) : e.value;
            setAvailabilityData((prev) => ({
                ...prev,
                [name]: value,
            }));
        }
    };


    return (
        <Box p={6}>
            {/* Add / Edit Form */}
            <Box borderWidth="1px" borderRadius="md" p={5} mb={6} boxShadow="md">
                <Heading size="md" mb={4}>
                    {editId ? "Edit Shift Template" : "Add Doctor Availability"}
                </Heading>

                <Stack direction={["column", "row"]} spacing={4} mb={4}>
                    {/* Role */}
                    <FormControl>
                        <FormLabel>Doctors</FormLabel>
                        <MultiSelect
                            name="doctor_id"
                            options={doctors}
                            handleChange={handleChange}
                        />
                    </FormControl>

                    {/* Days of week */}
                    <FormControl>
                        <FormLabel>Days of Week</FormLabel>
                        <MultiSelect
                            name="day_of_week"
                            options={days}
                            handleChange={handleChange}
                        />
                    </FormControl>

                    {/* Start Time */}
                    <FormControl>
                        <FormLabel>Start Time</FormLabel>
                        <Input
                            border="1px solid hsl(0, 0%, 80%)"
                            type="time"
                            name="start_time"
                            value={editDoctorAvailabilityData ? editDoctorAvailabilityData.start_time : availabilityData.start_time}
                            onChange={editDoctorAvailabilityData ? handleEdit : handleChange}
                        />
                    </FormControl>

                    {/* End Time */}
                    <FormControl>
                        <FormLabel>End Time</FormLabel>
                        <Input
                            border="1px solid hsl(0, 0%, 80%)"
                            type="time"
                            name="end_time"
                            value={editDoctorAvailabilityData ? editDoctorAvailabilityData.end_time : availabilityData.end_time}
                            onChange={editDoctorAvailabilityData ? handleEdit : handleChange}
                        />
                    </FormControl>

                    {/* Auto Duration */}
                    <FormControl>
                        <FormLabel>Duration (hours)</FormLabel>
                        <Input
                            border="1px solid hsl(0, 0%, 80%)"
                            type="text"
                            name="duration_hours"
                            value={duration_hours}
                            readOnly
                            disabled
                        />
                    </FormControl>

                    {/* Shift Name */}
                    <FormControl>
                        <FormLabel>Recurrence</FormLabel>
                        <Select
                            border="1px solid hsl(0, 0%, 80%)"
                            placeholder="Select..."
                            name="name"
                            value={editDoctorAvailabilityData ? editDoctorAvailabilityData.recurrence : availabilityData.recurrence}
                            onChange={editDoctorAvailabilityData ? handleEdit : handleChange}
                        >
                            {recurrenceOptions.map((recc) => (
                                <option key={recc} value={recc}>
                                    {recc}
                                </option>
                            ))}
                        </Select>
                    </FormControl>
                </Stack>

                {/* Button Right */}
                <Flex justify="flex-end" gap={3}>
                    {editDoctorAvailabilityData && (
                        <Button colorScheme="gray" onClick={() => editDoctorAvailabilityData(null)}>
                            Cancel
                        </Button>
                    )}
                    <Button
                        colorScheme={editDoctorAvailabilityData ? "green" : "blue"}
                        leftIcon={editDoctorAvailabilityData ? <FaEdit /> : <FaPlus />}
                        onClick={editDoctorAvailabilityData ? () => updateAvailabilty(editDoctorAvailabilityData) : addAvailability}
                    // isDisabled={!availabilityData.doctor_id}
                    >
                        {editDoctorAvailabilityData ? "Update Shift Template" : "Add Availability"}
                    </Button>
                </Flex>
            </Box>

            {/* Search */}
            {/* <InputGroup mb={4}>
                <InputLeftElement pointerEvents="none" children={<FaSearch color="gray.400" />} />
                <Input
                    placeholder="Search shift templates..."
                    value={search}
                    onChange={(e) => {
                        setSearch(e.target.value);
                        setCurrentPage(1);
                    }}
                />
            </InputGroup> */}

            {/* Table */}
            {/* {loading ? (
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
            )} */}

            {/* Pagination */}
            {/* {totalPages > 1 && (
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
            )} */}
        </Box>
    )
}

export default AddDoctorAvailability