// pages/HR/Leave/LeaveTypeManagement.jsx
import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardBody,
  CardHeader,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  IconButton,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Input,
  Switch,
  Textarea,
  VStack,
  HStack,
  Badge,
  useToast,
  Spinner,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  Flex,
  Text,
  Select,
  InputGroup,
  InputLeftElement,
} from '@chakra-ui/react';
import { AddIcon, EditIcon, DeleteIcon, SearchIcon } from '@chakra-ui/icons';
import { leaveTypeAPI } from '../../../utils/api';

const LeaveTypeManagement = () => {
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLeaveType, setSelectedLeaveType] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
  const cancelRef = React.useRef();
  const toast = useToast();

  // Form state
  const [formData, setFormData] = useState({
    leave_name: '',
    leave_code: '',
    default_days: 0,
    carry_forward: false,
    description: '',
    is_active: true,
  });

  // Fetch leave types on mount
  useEffect(() => {
    fetchLeaveTypes();
  }, []);

  const fetchLeaveTypes = async () => {
    try {
      setLoading(true);
      const response = await leaveTypeAPI.getAllLeaveTypes();
      setLeaveTypes(response.data.data || []);
    } catch (error) {
      toast({
        title: 'Error fetching leave types',
        description: error.response?.data?.message || 'Something went wrong',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (leaveType = null) => {
    if (leaveType) {
      setIsEditing(true);
      setSelectedLeaveType(leaveType);
      setFormData({
        leave_name: leaveType.leave_name,
        leave_code: leaveType.leave_code,
        default_days: leaveType.default_days,
        carry_forward: leaveType.carry_forward,
        description: leaveType.description || '',
        is_active: leaveType.is_active,
      });
    } else {
      setIsEditing(false);
      setSelectedLeaveType(null);
      setFormData({
        leave_name: '',
        leave_code: '',
        default_days: 0,
        carry_forward: false,
        description: '',
        is_active: true,
      });
    }
    onOpen();
  };

  const handleCloseModal = () => {
    setFormData({
      leave_name: '',
      leave_code: '',
      default_days: 0,
      carry_forward: false,
      description: '',
      is_active: true,
    });
    setIsEditing(false);
    setSelectedLeaveType(null);
    onClose();
  };

  const handleSubmit = async () => {
    try {
      if (isEditing && selectedLeaveType) {
        await leaveTypeAPI.updateLeaveType(selectedLeaveType.leave_type_id, formData);
        toast({
          title: 'Leave type updated successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      } else {
        await leaveTypeAPI.createLeaveType(formData);
        toast({
          title: 'Leave type created successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      }
      handleCloseModal();
      fetchLeaveTypes();
    } catch (error) {
      toast({
        title: isEditing ? 'Error updating leave type' : 'Error creating leave type',
        description: error.response?.data?.message || 'Something went wrong',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDelete = async () => {
    try {
      await leaveTypeAPI.deleteLeaveType(selectedLeaveType.leave_type_id);
      toast({
        title: 'Leave type deleted successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      onDeleteClose();
      fetchLeaveTypes();
    } catch (error) {
      toast({
        title: 'Error deleting leave type',
        description: error.response?.data?.message || 'Something went wrong',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const filteredLeaveTypes = leaveTypes.filter((item) =>
    item.leave_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.leave_code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Box p={6}>
      {/* Header */}
      <Flex justify="space-between" align="center" mb={6}>
        <Heading size="lg" color="gray.700">
          Leave Type Management
        </Heading>
        <Button
          leftIcon={<AddIcon />}
          colorScheme="medical"
          onClick={() => handleOpenModal()}
        >
          Add Leave Type
        </Button>
      </Flex>

      {/* Search Bar */}
      <Card mb={6}>
        <CardBody>
          <InputGroup>
            <InputLeftElement pointerEvents="none">
              <SearchIcon color="gray.400" />
            </InputLeftElement>
            <Input
              placeholder="Search by leave name or code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              borderRadius="lg"
            />
          </InputGroup>
        </CardBody>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <Heading size="md">Leave Types</Heading>
        </CardHeader>
        <CardBody>
          {loading ? (
            <Flex justify="center" py={10}>
              <Spinner size="xl" color="medical.500" />
            </Flex>
          ) : (
            <TableContainer>
              <Table variant="simple">
                <Thead bg="gray.50">
                  <Tr>
                    <Th>Leave Name</Th>
                    <Th>Leave Code</Th>
                    <Th>Default Days</Th>
                    <Th>Carry Forward</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {filteredLeaveTypes.length === 0 ? (
                    <Tr>
                      <Td colSpan={6} textAlign="center" py={10}>
                        <Text color="gray.500">No leave types found</Text>
                      </Td>
                    </Tr>
                  ) : (
                    filteredLeaveTypes.map((leaveType) => (
                      <Tr key={leaveType.leave_type_id}>
                        <Td fontWeight="500">{leaveType.leave_name}</Td>
                        <Td>
                          <Badge colorScheme="medical">{leaveType.leave_code}</Badge>
                        </Td>
                        <Td>{leaveType.default_days}</Td>
                        <Td>
                          <Badge colorScheme={leaveType.carry_forward ? 'green' : 'gray'}>
                            {leaveType.carry_forward ? 'Yes' : 'No'}
                          </Badge>
                        </Td>
                        <Td>
                          <Badge
                            colorScheme={leaveType.is_active ? 'green' : 'red'}
                            variant="solid"
                          >
                            {leaveType.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </Td>
                        <Td>
                          <HStack spacing={2}>
                            <IconButton
                              icon={<EditIcon />}
                              size="sm"
                              variant="ghost"
                              colorScheme="blue"
                              onClick={() => handleOpenModal(leaveType)}
                              aria-label="Edit"
                            />
                            <IconButton
                              icon={<DeleteIcon />}
                              size="sm"
                              variant="ghost"
                              colorScheme="red"
                              onClick={() => {
                                setSelectedLeaveType(leaveType);
                                onDeleteOpen();
                              }}
                              aria-label="Delete"
                            />
                          </HStack>
                        </Td>
                      </Tr>
                    ))
                  )}
                </Tbody>
              </Table>
            </TableContainer>
          )}
        </CardBody>
      </Card>

      {/* Create/Edit Modal */}
      <Modal isOpen={isOpen} onClose={handleCloseModal} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            {isEditing ? 'Edit Leave Type' : 'Add New Leave Type'}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel>Leave Name</FormLabel>
                <Input
                  name="leave_name"
                  value={formData.leave_name}
                  onChange={handleInputChange}
                  placeholder="e.g., Annual Leave"
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel>Leave Code</FormLabel>
                <Input
                  name="leave_code"
                  value={formData.leave_code}
                  onChange={handleInputChange}
                  placeholder="e.g., AL"
                  maxLength={10}
                />
              </FormControl>

              <FormControl>
                <FormLabel>Default Days</FormLabel>
                <Input
                  name="default_days"
                  type="number"
                  value={formData.default_days}
                  onChange={handleInputChange}
                  min={0}
                />
              </FormControl>

              <FormControl display="flex" alignItems="center">
                <FormLabel mb="0">Carry Forward</FormLabel>
                <Switch
                  name="carry_forward"
                  isChecked={formData.carry_forward}
                  onChange={handleInputChange}
                  colorScheme="medical"
                  size="lg"
                />
              </FormControl>

              {isEditing && (
                <FormControl display="flex" alignItems="center">
                  <FormLabel mb="0">Active</FormLabel>
                  <Switch
                    name="is_active"
                    isChecked={formData.is_active}
                    onChange={handleInputChange}
                    colorScheme="medical"
                    size="lg"
                  />
                </FormControl>
              )}

              <FormControl>
                <FormLabel>Description</FormLabel>
                <Textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Optional description"
                  rows={3}
                />
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={handleCloseModal}>
              Cancel
            </Button>
            <Button colorScheme="medical" onClick={handleSubmit}>
              {isEditing ? 'Update' : 'Create'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Delete Leave Type
            </AlertDialogHeader>

            <AlertDialogBody>
              Are you sure you want to delete "{selectedLeaveType?.leave_name}"?
              This action cannot be undone.
            </AlertDialogBody>

            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onDeleteClose}>
                Cancel
              </Button>
              <Button colorScheme="red" onClick={handleDelete} ml={3}>
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default LeaveTypeManagement;