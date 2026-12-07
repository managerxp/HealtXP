import {
    Box,
    Button,
    FormControl,
    FormLabel,
    Input,
    Select,
    Textarea,
    VStack,
    HStack,
    useToast,
    Card,
    CardHeader,
    CardBody,
    Heading,
    Switch,
    Text,
    Grid,
    GridItem,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Badge,
    IconButton,
    Stack,
    Spinner,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    AlertDialog,
    AlertDialogBody,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogContent,
    AlertDialogOverlay,
    useDisclosure
} from '@chakra-ui/react';
import { useState, useEffect, useRef } from 'react';
import { floorMasterAPI, masterDataAPI, wardMasterAPI } from '../../utils/api';
import { useAuth } from "../../context/AuthContext";
import { DeleteIcon, EditIcon } from '@chakra-ui/icons';


const WardMaster = () => {
    const { user } = useAuth();
    const toast = useToast();
    const { isOpen, onOpen, onClose } = useDisclosure();
    const cancelRef = useRef();

    const [loading, setLoading] = useState(false);
    const [wardsLoading, setWardsLoading] = useState(false);
    const [departments, setDepartments] = useState([]);
    const [floors, setFloors] = useState([]);
    const [wards, setWards] = useState([]);
    const [editingWard, setEditingWard] = useState(null);
    const [deleteWardId, setDeleteWardId] = useState(null);
    const [formData, setFormData] = useState({
        ward_name: '',
        ward_code: '',
        department_id: '',
        floor_id: '',
        capacity: '',
        status: 'Active',
        description: '',
        updated_by: user?.employee_id || user?.id || 1
    });
    const [tabIndex, setTabIndex] = useState(0); // state to control active tab

    // Fetch departments and floors on component mount
    useEffect(() => {
        fetchDynamicData();
        fetchWards();
    }, []);

    //fetching departments and floors
    const fetchDynamicData = async () => {
        try {
            setLoading(true);
            // Fetch departments
            const deptResponse = await masterDataAPI.getAllDepartments(user?.hospital_id);
            // console.log(deptResponse.data.departments);

            setDepartments(deptResponse.data.departments || []);

            // Fetch floors
            const floorResponse = await floorMasterAPI.getAllFloors(user?.hospital_id);
            // console.log(floorResponse.data);
            setFloors(floorResponse.data || []);

        } catch (error) {
            console.error('Error fetching dynamic data:', error);
            toast({
                title: 'Error loading data',
                description: 'Failed to load departments and floors',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    //fetching all wards
    const fetchWards = async () => {
        try {
            setWardsLoading(true);
            const response = await wardMasterAPI.getAllWards(user?.hospital_id);
            // console.log(response.data);

            setWards(response.data || []);
        } catch (error) {
            console.error('Error fetching wards:', error);
            toast({
                title: 'Error loading wards',
                description: 'Failed to load wards data',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setWardsLoading(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleStatusChange = (e) => {
        setFormData(prev => ({
            ...prev,
            status: e.target.checked ? 'Active' : 'Inactive'
        }));
    };

    //handle edit
    const handleEdit = (ward) => {
        setEditingWard(ward);
        setFormData({
            ward_name: ward.ward_name,
            ward_code: ward.ward_code,
            department_id: ward.department_id,
            floor_id: ward.floor_id,
            capacity: ward.capacity,
            status: ward.status,
            description: ward.description,
            updated_by: user?.employee_id || user?.id || 1
        });
        setTabIndex(1);
    };

    //handle delete click
    const handleDeleteClick = (wardId) => {
        setDeleteWardId(wardId);
        onOpen();
    };

    //delete confirmation and delete
    const handleDeleteConfirm = async () => {
        try {
            setLoading(true);
            await wardMasterAPI.deleteWard(deleteWardId);

            toast({
                title: 'Ward deleted successfully',
                status: 'success',
                duration: 3000,
                isClosable: true,
            });

            // Refresh wards list
            fetchWards();
            onClose();
        } catch (error) {
            console.error('Error deleting ward:', error);
            toast({
                title: 'Error deleting ward',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
            setDeleteWardId(null);
        }
    };

    //handlesubmit for both add and edit new ward
    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validation
        if (!formData.ward_name || !formData.ward_code || !formData.department_id || !formData.floor_id) {
            toast({
                title: 'Validation Error',
                description: 'Please fill all required fields',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        try {
            setLoading(true);

            const payload = {
                ...formData,
                capacity: formData.capacity !== '' && formData.capacity !== null && formData.capacity !== undefined 
                    ? parseInt(formData.capacity, 10) 
                    : null,
                department_id: formData.department_id ? parseInt(formData.department_id, 10) : null,
                floor_id: formData.floor_id ? parseInt(formData.floor_id, 10) : null,
                updated_by: user?.employee_id || user?.id || 1,
            };

            if (editingWard) {
                // Update existing ward
                await wardMasterAPI.updateWard(editingWard.ward_id, payload);
                toast({
                    title: 'Ward updated successfully',
                    status: 'success',
                    duration: 3000,
                    isClosable: true,
                });
            } else {
                // Create new ward
                await wardMasterAPI.addWard(payload);
                toast({
                    title: 'Ward created successfully',
                    status: 'success',
                    duration: 3000,
                    isClosable: true,
                });
            }

            // Reset form and refresh data
            resetForm();
            fetchWards();
            setTabIndex(0);

        } catch (error) {
            console.error('Error saving ward:', error);
            toast({
                title: `Error ${editingWard ? 'updating' : 'creating'} ward`,
                description: error.response?.data?.error || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    //reaset form
    const resetForm = () => {
        setFormData({
            ward_name: '',
            ward_code: '',
            department_id: '',
            floor_id: '',
            capacity: '',
            status: 'Active',
            description: '',
            updated_by: user?.employee_id || user?.id || 1
        });
        setEditingWard(null);
    };

    const getDepartmentName = (departmentId) => {
        const department = departments.find(dept => dept.dept_id === departmentId);
        return department ? department.department : 'N/A';
    };

    const getFloorName = (floorId) => {
        const floor = floors.find(f => f.floor_id === floorId);
        return floor ? `${floor.floor_name} (${floor.floor_code})` : 'N/A';
    };


    return (
        <Box p={6} maxW="1400px" mx="auto">
            <Tabs
                index={tabIndex}
                onChange={(index) => setTabIndex(index)} // enables tab clicks
                variant="enclosed"
                colorScheme="blue"
            >
                <TabList>
                    <Tab fontWeight="semibold">All Wards</Tab>
                    <Tab fontWeight="semibold">{editingWard ? 'Edit Ward' : 'Add New Ward'}</Tab>
                </TabList>

                <TabPanels>
                    {/* All Wards Tab */}
                    <TabPanel px={0}>
                        <Card variant="outlined" boxShadow="md">
                            <CardHeader bg="blue.50" borderBottom="1px" borderColor="gray.200">
                                <Heading size="md" color="blue.700">
                                    All Wards
                                </Heading>
                                <Text color="gray.600" fontSize="sm" mt={1}>
                                    Manage hospital wards
                                </Text>
                            </CardHeader>

                            <CardBody p={0}>
                                {wardsLoading ? (
                                    <Stack direction="row" spacing={4} align="center" justify="center" py={12}>
                                        <Spinner size="lg" color="blue.500" />
                                        <Text color="gray.600">Loading wards...</Text>
                                    </Stack>
                                ) : wards.length === 0 ? (
                                    <Text textAlign="center" py={8} color="gray.500">
                                        No wards found. Create your first ward.
                                    </Text>
                                ) : (
                                    <Box overflowX="auto">
                                        <Table variant="simple" size="md">
                                            <Thead bg="gray.50">
                                                <Tr>
                                                    <Th>Ward Code</Th>
                                                    <Th>Ward Name</Th>
                                                    <Th>Department</Th>
                                                    <Th>Floor</Th>
                                                    <Th>Capacity</Th>
                                                    <Th>Status</Th>
                                                    <Th>Description</Th>
                                                    <Th textAlign="center">Actions</Th>
                                                </Tr>
                                            </Thead>
                                            <Tbody>
                                                {wards.map((ward) => (
                                                    <Tr key={ward.ward_id} _hover={{ bg: 'gray.50' }}>
                                                        <Td fontWeight="medium">{ward.ward_code}</Td>
                                                        <Td>{ward.ward_name}</Td>
                                                        <Td>{getDepartmentName(ward.department_id)}</Td>
                                                        <Td>{getFloorName(ward.floor_id)}</Td>
                                                        <Td>{ward.capacity || 'N/A'}</Td>
                                                        <Td>
                                                            <Badge
                                                                colorScheme={ward.status === 'Active' ? 'green' : 'red'}
                                                                variant="subtle"
                                                                borderRadius="full"
                                                                px={3}
                                                                py={1}
                                                            >
                                                                {ward.status}
                                                            </Badge>
                                                        </Td>
                                                        <Td maxW="200px">
                                                            <Text
                                                                noOfLines={2}
                                                                title={ward.description}
                                                                color="gray.600"
                                                            >
                                                                {ward.description || 'N/A'}
                                                            </Text>
                                                        </Td>
                                                        <Td>
                                                            <HStack spacing={2} justify="center">
                                                                <IconButton
                                                                    icon={<EditIcon />}
                                                                    colorScheme="blue"
                                                                    size="sm"
                                                                    onClick={() => handleEdit(ward)}
                                                                    aria-label="Edit ward"
                                                                />
                                                                <IconButton
                                                                    icon={<DeleteIcon />}
                                                                    colorScheme="red"
                                                                    size="sm"
                                                                    onClick={() => handleDeleteClick(ward.ward_id)}
                                                                    aria-label="Delete ward"
                                                                />
                                                            </HStack>
                                                        </Td>
                                                    </Tr>
                                                ))}
                                            </Tbody>
                                        </Table>
                                    </Box>
                                )}
                            </CardBody>
                        </Card>
                    </TabPanel>

                    {/* Add/Edit Ward Tab */}
                    <TabPanel px={0}>
                        <Card variant="outlined" boxShadow="md" id="form-section">
                            <CardHeader bg="blue.50" borderBottom="1px" borderColor="gray.200">
                                <Heading size="md" color="blue.700">
                                    {editingWard ? 'Edit Ward' : 'Add New Ward'}
                                </Heading>
                                <Text color="gray.600" fontSize="sm" mt={1}>
                                    {editingWard ? 'Update ward details' : 'Create new ward details'}
                                </Text>
                            </CardHeader>

                            <CardBody p={6}>
                                <form onSubmit={handleSubmit}>
                                    <VStack spacing={6} align="stretch">
                                        <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={6}>
                                            {/* Ward Name */}
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Ward Name
                                                </FormLabel>
                                                <Input
                                                    name="ward_name"
                                                    value={formData.ward_name}
                                                    onChange={handleInputChange}
                                                    placeholder="Enter ward name"
                                                    size="md"
                                                    bg="white"
                                                />
                                            </FormControl>

                                            {/* Ward Code */}
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Ward Code
                                                </FormLabel>
                                                <Input
                                                    name="ward_code"
                                                    value={formData.ward_code}
                                                    onChange={handleInputChange}
                                                    placeholder="Enter ward code"
                                                    size="md"
                                                    bg="white"
                                                />
                                            </FormControl>

                                            {/* Department */}
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Department
                                                </FormLabel>
                                                <Select
                                                    name="department_id"
                                                    value={formData.department_id}
                                                    onChange={handleInputChange}
                                                    placeholder="Select department"
                                                    size="md"
                                                    bg="white"
                                                >
                                                    {departments.map((dept) => (
                                                        <option key={dept.dept_id} value={dept.dept_id}>
                                                            {dept.department}
                                                        </option>
                                                    ))}
                                                </Select>
                                            </FormControl>

                                            {/* Floor */}
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Floor
                                                </FormLabel>
                                                <Select
                                                    name="floor_id"
                                                    value={formData.floor_id}
                                                    onChange={handleInputChange}
                                                    placeholder="Select floor"
                                                    size="md"
                                                    bg="white"
                                                >
                                                    {floors.map((floor) => (
                                                        <option key={floor.floor_id} value={floor.floor_id}>
                                                            {floor.floor_name} ({floor.floor_code})
                                                        </option>
                                                    ))}
                                                </Select>
                                            </FormControl>

                                            {/* Capacity */}
                                            <FormControl>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Capacity
                                                </FormLabel>
                                                <Input
                                                    name="capacity"
                                                    type="number"
                                                    value={formData.capacity}
                                                    onChange={handleInputChange}
                                                    placeholder="Enter capacity"
                                                    size="md"
                                                    bg="white"
                                                    min="0"
                                                />
                                            </FormControl>

                                            {/* Status */}
                                            <FormControl>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Status
                                                </FormLabel>
                                                <HStack spacing={4}>
                                                    <Switch
                                                        isChecked={formData.status === 'Active'}
                                                        onChange={handleStatusChange}
                                                        colorScheme="green"
                                                        size="lg"
                                                    />
                                                    <Text color={formData.status === 'Active' ? 'green.600' : 'red.600'} fontWeight="medium">
                                                        {formData.status}
                                                    </Text>
                                                </HStack>
                                            </FormControl>
                                        </Grid>

                                        {/* Description - Full width */}
                                        <FormControl>
                                            <FormLabel fontWeight="medium" color="gray.700">
                                                Description
                                            </FormLabel>
                                            <Textarea
                                                name="description"
                                                value={formData.description}
                                                onChange={handleInputChange}
                                                placeholder="Enter ward description"
                                                size="md"
                                                bg="white"
                                                rows={3}
                                            />
                                        </FormControl>

                                        {/* Action Buttons */}
                                        <HStack spacing={4} justify="flex-end" pt={4}>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                colorScheme="gray"
                                                onClick={resetForm}
                                                size="md"
                                                width={{ base: "100%", md: "auto" }}
                                            >
                                                {editingWard ? 'Cancel Edit' : 'Reset'}
                                            </Button>
                                            <Button
                                                type="submit"
                                                colorScheme="blue"
                                                isLoading={loading}
                                                loadingText={editingWard ? "Updating..." : "Creating..."}
                                                size="md"
                                                width={{ base: "100%", md: "auto" }}
                                            >
                                                {editingWard ? 'Update Ward' : 'Create Ward'}
                                            </Button>
                                        </HStack>
                                    </VStack>
                                </form>
                            </CardBody>
                        </Card>
                    </TabPanel>
                </TabPanels>
            </Tabs>

            {/* Delete Confirmation Dialog */}
            <AlertDialog
                isOpen={isOpen}
                leastDestructiveRef={cancelRef}
                onClose={onClose}
            >
                <AlertDialogOverlay>
                    <AlertDialogContent>
                        <AlertDialogHeader fontSize="lg" fontWeight="bold">
                            Delete Ward
                        </AlertDialogHeader>

                        <AlertDialogBody>
                            Are you sure you want to delete this ward? This action cannot be undone.
                        </AlertDialogBody>

                        <AlertDialogFooter>
                            <Button ref={cancelRef} onClick={onClose}>
                                Cancel
                            </Button>
                            <Button colorScheme="red" onClick={handleDeleteConfirm} ml={3} isLoading={loading}>
                                Delete
                            </Button>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialogOverlay>
            </AlertDialog>
        </Box>
    );
};

export default WardMaster;