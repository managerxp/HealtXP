import { useState, useEffect } from "react";
import {
  Box,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Input,
  FormControl,
  FormLabel,
  Select,
  VStack,
  HStack,
  Text,
  Heading,
  useColorModeValue,
  IconButton,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Switch,
  Flex,
  Stat,
  StatLabel,
  StatNumber,
  StatGroup,
  useToast,
  Card,
  CardHeader,
  CardBody,
  Divider,
  FormErrorMessage,
  SimpleGrid,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon, EditIcon, RepeatIcon } from "@chakra-ui/icons";
import { masterDataAPI } from "../utils/api";
import OverlaySpinner from "../components/ui/OverlaySpinner/OverlaySpinner";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const TasksMaster = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const [tasks, setTasks] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    hospital_id: hospital_id || null,
    task_name: "",
    role: "",
    status: true,
  });
  const [editingId, setEditingId] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();
  const bgColor = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");

  // Static role data
  useEffect(() => {
    fetchTasks();
    getRoles();
  }, []);

  //get roles
  const getRoles = async () => {
    setLoading(true);
    try {
      const response = await masterDataAPI.getAllRoles(hospital_id);
      const formattedData = response.data.roles.map((item) => ({
        id: item.rid,
        role: item.role,
      }));
      setRoles(formattedData);
    } catch (error) {
      console.error("Error:", error.message);
    } finally {
      setLoading(false);
    }
  };

  // Mock fetch tasks
  const fetchTasks = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/qr-scan/tasks`,
        {
          params: {hospital_id},
        },
      );
      setTasks(response.data);
    } catch (error) {
      console.error(error);
      toast({
        title: "Error fetching tasks",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.task_name.trim()) {
      errors.task_name = "Task name is required";
    }
    if (!formData.role) {
      errors.role = "Role is required";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
    // Clear error for this field
    if (formErrors[name]) {
      setFormErrors({ ...formErrors, [name]: null });
    }
  };

  const handleSubmit = async () => {
    try {
      if (!validateForm()) {
        toast({
          title: "Validation Error",
          description: "Please fill all required fields",
          status: "error",
          duration: 3000,
        });
        return;
      }
      // console.log(formData);
      setLoading(true);
      if (editingId) {
        const response = await axios.put(
          `${import.meta.env.VITE_API_URL}/qr-scan/tasks/${editingId}`,
          formData,
        );
        // console.log(response.data);

        setTasks((prev) =>
          prev.map((t) => (t.task_id === editingId ? response.data : t)),
        );
        toast({
          title: "Task updated successfully",
          status: "success",
          duration: 3000,
        });
      } else {
        const response = await axios.post(
          `${import.meta.env.VITE_API_URL}/qr-scan/tasks`,
          formData,
        );
        // console.log(response.data);
        setTasks([response.data, ...tasks]);
        toast({
          title: "Task created successfully",
          status: "success",
          duration: 3000,
        });
      }

      resetForm();
      onClose();
    } catch (error) {
      console.error(error.response);
      toast({
        title: "Error creating task",
        description: error.response?.data?.message || "Failed to create task",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (task) => {
    setEditingId(task.task_id);
    setFormData({
      hospital_id: hospital_id || null,
      task_name: task.task_name,
      role: task.role,
      status: task.status,
    });
    onOpen();
  };

  const handleDelete = async (taskId) => {
    setLoading(true);
    try {
      await axios.delete(
        `${import.meta.env.VITE_API_URL}/qr-scan/tasks/${taskId}`,
      );
      setTasks(tasks.filter((task) => task.task_id !== taskId));
      toast({
        title: "Task deleted successfully",
        status: "success",
        duration: 3000,
      });
    } catch (error) {
      toast({
        title: "Error deleting task",
        description: error.response?.data?.message || "Failed to delete task",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      hospital_id: hospital_id || null,
      task_name: "",
      role: "",
      status: true,
    });
    setEditingId(null);
    setFormErrors({});
  };

  const handleAddNew = () => {
    resetForm();
    onOpen();
  };

  const getRoleName = (roleCode) => {
    const role = roles.find((r) => r.role === roleCode);
    return role ? role.role : roleCode;
  };

  const getRoleBadgeColor = (roleCode) => {
    const colors = {
      ELECTRICIAN: "yellow",
      NURSE: "pink",
      HOUSEKEEPING: "orange",
      DOCTOR: "green",
      TECHNICIAN: "purple",
      ADMIN: "red",
    };
    return colors[roleCode] || "gray";
  };

  const stats = {
    total: tasks.length,
    active: tasks.filter((t) => t.status).length,
    byRole: roles
      .map((role) => ({
        ...role,
        count: tasks.filter((t) => t.role === role.role).length,
      }))
      .filter((r) => r.count > 0),
  };

  return (
    <>
      {loading && <OverlaySpinner text="Loading tasks..." />}

      <Box p={6} bg={useColorModeValue("gray.50", "gray.900")} minH="100vh">
        <VStack spacing={6} align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center">
            <Box>
              <Heading size="lg" mb={2}>
                Task Management
              </Heading>
              <Text color={useColorModeValue("gray.600", "gray.400")}>
                Create and manage tasks for different roles
              </Text>
            </Box>
            <HStack spacing={3}>
              <Button
                leftIcon={<AddIcon />}
                colorScheme="blue"
                onClick={handleAddNew}
              >
                Create Task
              </Button>
            </HStack>
          </Flex>

          {/* Statistics Cards */}
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <Stat
              px={4}
              py={3}
              bg={bgColor}
              borderRadius="lg"
              borderWidth="1px"
              borderColor={borderColor}
            >
              <StatLabel>Total Tasks</StatLabel>
              <StatNumber>{stats.total}</StatNumber>
            </Stat>
            <Stat
              px={4}
              py={3}
              bg={bgColor}
              borderRadius="lg"
              borderWidth="1px"
              borderColor={borderColor}
            >
              <StatLabel>Active Tasks</StatLabel>
              <StatNumber>{stats.active}</StatNumber>
            </Stat>
            <Stat
              px={4}
              py={3}
              bg={bgColor}
              borderRadius="lg"
              borderWidth="1px"
              borderColor={borderColor}
            >
              <StatLabel>Roles</StatLabel>
              <StatNumber>{stats.byRole.length}</StatNumber>
            </Stat>
          </SimpleGrid>

          {/* Tasks by Role Cards */}
          <Flex wrap="wrap" gap={4}>
            {stats.byRole.map((role) => (
              <Card
                key={role.id}
                flex="1 1 200px"
                bg={bgColor}
                borderWidth="1px"
                borderColor={borderColor}
              >
                <CardBody>
                  <Stat>
                    <StatLabel>
                      <Badge colorScheme={getRoleBadgeColor(role.role)}>
                        {role.role}
                      </Badge>
                    </StatLabel>
                    <StatNumber>{role.count}</StatNumber>
                    <StatLabel fontSize="sm" color="gray.500">
                      tasks assigned
                    </StatLabel>
                  </Stat>
                </CardBody>
              </Card>
            ))}
          </Flex>

          {/* Tasks Table */}
          <Box
            bg={bgColor}
            borderRadius="lg"
            borderWidth="1px"
            borderColor={borderColor}
            overflow="hidden"
          >
            <Table variant="simple">
              <Thead bg={useColorModeValue("gray.50", "gray.700")}>
                <Tr>
                  <Th>Task ID</Th>
                  <Th>Task Name</Th>
                  <Th>Role</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {loading ? (
                  <Tr>
                    <Td colSpan={6} textAlign="center" py={10}>
                      <Text>Loading...</Text>
                    </Td>
                  </Tr>
                ) : tasks.length === 0 ? (
                  <Tr>
                    <Td colSpan={6} textAlign="center" py={10}>
                      <Text color="gray.500">
                        No tasks found. Create your first task!
                      </Text>
                    </Td>
                  </Tr>
                ) : (
                  tasks.map((task) => (
                    <Tr key={task.task_id}>
                      <Td fontWeight="medium">#{task.task_id}</Td>
                      <Td>{task.task_name}</Td>
                      <Td>
                        <Badge
                          colorScheme={getRoleBadgeColor(
                            task.role.toUpperCase(),
                          )}
                        >
                          {getRoleName(task.role)}
                        </Badge>
                      </Td>
                      <Td>
                        <Badge
                          ml={2}
                          colorScheme={task.status ? "green" : "red"}
                        >
                          {task.status ? "Active" : "Inactive"}
                        </Badge>
                      </Td>
                      <Td>
                        <HStack spacing={2}>
                          <IconButton
                            icon={<EditIcon />}
                            size="sm"
                            variant="ghost"
                            colorScheme="blue"
                            onClick={() => handleEdit(task)}
                          />
                          <IconButton
                            icon={<DeleteIcon />}
                            size="sm"
                            variant="ghost"
                            colorScheme="red"
                            onClick={() => handleDelete(task.task_id)}
                          />
                        </HStack>
                      </Td>
                    </Tr>
                  ))
                )}
              </Tbody>
            </Table>
          </Box>

          {/* Create/Edit Task Modal */}
          <Modal isOpen={isOpen} onClose={onClose} size="md">
            <ModalOverlay />
            <ModalContent>
              <ModalHeader>
                {editingId ? "Edit Task" : "Create New Task"}
              </ModalHeader>
              <ModalCloseButton />
              <ModalBody>
                <VStack spacing={4}>
                  <FormControl isRequired isInvalid={formErrors.task_name}>
                    <FormLabel>Task Name</FormLabel>
                    <Input
                      name="task_name"
                      value={formData.task_name}
                      onChange={handleInputChange}
                      placeholder="Enter task name"
                    />
                    <FormErrorMessage>{formErrors.task_name}</FormErrorMessage>
                  </FormControl>

                  <FormControl isRequired isInvalid={formErrors.role}>
                    <FormLabel>Role</FormLabel>
                    <Select
                      name="role"
                      value={formData.role}
                      onChange={handleInputChange}
                      placeholder="Select role"
                    >
                      {roles.map((role) => (
                        <option key={role.id} value={role.role}>
                          {role.role}
                        </option>
                      ))}
                    </Select>
                    <FormErrorMessage>{formErrors.role}</FormErrorMessage>
                  </FormControl>

                  <FormControl display="flex" alignItems="center">
                    <FormLabel htmlFor="status" mb="0">
                      Active Status
                    </FormLabel>
                    <Switch
                      id="status"
                      name="status"
                      isChecked={formData.status}
                      onChange={handleInputChange}
                      colorScheme="green"
                    />
                  </FormControl>
                </VStack>
              </ModalBody>

              <ModalFooter>
                <Button variant="ghost" mr={3} onClick={onClose}>
                  Cancel
                </Button>
                <Button colorScheme="blue" onClick={handleSubmit}>
                  {editingId ? "Update" : "Create"}
                </Button>
              </ModalFooter>
            </ModalContent>
          </Modal>
        </VStack>
      </Box>
    </>
  );
};

export default TasksMaster;
