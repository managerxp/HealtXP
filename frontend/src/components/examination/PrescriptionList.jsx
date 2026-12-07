// src/components/prescriptions/PrescriptionList.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  IconButton,
  Badge,
  Flex,
  Input,
  Select,
  Text,
  useDisclosure,
  useToast,
  HStack,
  VStack,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay
} from '@chakra-ui/react';
import { EditIcon, DeleteIcon, ViewIcon, SearchIcon } from '@chakra-ui/icons';
import { 
  getAllPrescriptions, 
  deletePrescription,
  getPrescriptionById 
} from './prescriptionService';
import PrescriptionDetails from './PrescriptionDetails';

const PrescriptionList = ({ onPrescriptionUpdate }) => {
  const navigate = useNavigate();
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalPages: 1,
    totalItems: 0
  });
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [prescriptionToDelete, setPrescriptionToDelete] = useState(null);
  
  const { isOpen: isDetailsOpen, onOpen: onDetailsOpen, onClose: onDetailsClose } = useDisclosure();
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
  
  const toast = useToast();

  const fetchPrescriptions = async (page = 1, search = '') => {
    setLoading(true);
    try {
      const response = await getAllPrescriptions({
        page,
        limit: pagination.limit,
        search
      });
      
      if (response.success) {
        setPrescriptions(response.data);
        setPagination(prev => ({
          ...prev,
          page: response.pagination.currentPage,
          totalPages: response.pagination.totalPages,
          totalItems: response.pagination.totalItems
        }));
      }
    } catch (error) {
      toast({
        title: 'Error fetching prescriptions',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrescriptions();
  }, []);

  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
    fetchPrescriptions(1, e.target.value);
  };

  const handlePageChange = (newPage) => {
    fetchPrescriptions(newPage, searchTerm);
  };

  const handleViewDetails = async (id) => {
    try {
      const response = await getPrescriptionById(id);
      if (response.success) {
        setSelectedPrescription(response.data);
        onDetailsOpen();
      }
    } catch (error) {
      toast({
        title: 'Error fetching prescription details',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleEditClick = (id) => {
    // Navigate to edit page with the prescription ID
    navigate(`/prescriptions/edit/${id}`);
  };

  const handleDeleteClick = (prescription) => {
    setPrescriptionToDelete(prescription);
    onDeleteOpen();
  };

  const handleDeleteConfirm = async () => {
    try {
      const response = await deletePrescription(prescriptionToDelete.prescription_id);
      if (response.success) {
        toast({
          title: 'Prescription deleted',
          description: 'Prescription has been deleted successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchPrescriptions(pagination.page, searchTerm);
        onPrescriptionUpdate?.();
        onDeleteClose();
      }
    } catch (error) {
      toast({
        title: 'Error deleting prescription',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Function to display medicine names
  const getMedicineNames = (prescription) => {
    if (!prescription.medicine || prescription.medicine.length === 0) {
      return 'No medicines';
    }
    
    return prescription.medicine.map(med => med.brand_name || med.drug_name).join(', ');
  };

  // Function to get first medicine details for display
  const getFirstMedicineDetails = (prescription) => {
    if (!prescription.medicine || prescription.medicine.length === 0) {
      return { brand_name: 'No medicine', generic_name: '' };
    }
    
    return {
      brand_name: prescription.medicine[0].brand_name || prescription.medicine[0].drug_name,
      generic_name: prescription.medicine[0].generic_name
    };
  };

  // Function to get status badge color
  const getStatusBadge = (prescription) => {
    const prescriptionDate = new Date(prescription.prescription_date);
    const today = new Date();
    const diffTime = Math.abs(today - prescriptionDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= 7) {
      return { color: 'green', text: 'Active' };
    } else if (diffDays <= 30) {
      return { color: 'orange', text: 'Recent' };
    } else {
      return { color: 'gray', text: 'Completed' };
    }
  };

  return (
    <Box bg="white" borderRadius="lg" shadow="sm" border="1px" borderColor="gray.100">
      {/* Header with Create Button */}
      <Flex p={4} borderBottom="1px" borderColor="gray.100" justify="space-between" align="center">
        <Text fontSize="xl" fontWeight="bold" color="gray.700">
          Prescriptions ({pagination.totalItems})
        </Text>
        <Button
          colorScheme="blue"
          onClick={() => navigate('/prescriptions/create')}
        >
          Create New Prescription
        </Button>
      </Flex>

      {/* Search and Filters */}
      <Flex p={4} borderBottom="1px" borderColor="gray.100" gap={4}>
        <Box flex={1}>
          <Input
            placeholder="Search by patient name, doctor name, diagnosis, or medicines..."
            value={searchTerm}
            onChange={handleSearch}
            bg="white"
            borderColor="gray.200"
          />
        </Box>
        <Select w="200px" bg="white" borderColor="gray.200" defaultValue="all">
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="recent">Recent</option>
          <option value="completed">Completed</option>
        </Select>
      </Flex>

      {/* Table */}
      <Box overflowX="auto">
        <Table variant="simple">
          <Thead bg="gray.50">
            <Tr>
              <Th color="gray.600">ID</Th>
              <Th color="gray.600">Medicines</Th>
              <Th color="gray.600">Patient</Th>
              <Th color="gray.600">Case Sheet</Th>
              <Th color="gray.600">Prescribed By</Th>
              <Th color="gray.600">Date</Th>
              <Th color="gray.600">Diagnosis</Th>
              <Th color="gray.600">Status</Th>
              <Th color="gray.600">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {loading ? (
              <Tr>
                <Td colSpan={9} textAlign="center" py={8}>
                  <Text>Loading prescriptions...</Text>
                </Td>
              </Tr>
            ) : prescriptions.length === 0 ? (
              <Tr>
                <Td colSpan={9} textAlign="center" py={8}>
                  <Text color="gray.500">No prescriptions found</Text>
                </Td>
              </Tr>
            ) : (
              prescriptions.map((prescription) => {
                const firstMedicine = getFirstMedicineDetails(prescription);
                const status = getStatusBadge(prescription);
                
                return (
                  <Tr key={prescription.prescription_id} _hover={{ bg: 'gray.50' }}>
                    <Td fontWeight="medium">{prescription.prescription_id}</Td>
                    <Td>
                      <VStack align="start" spacing={1}>
                        <Text fontWeight="medium" fontSize="sm">
                          {firstMedicine.brand_name}
                        </Text>
                        {firstMedicine.generic_name && (
                          <Text fontSize="xs" color="gray.600">
                            {firstMedicine.generic_name}
                          </Text>
                        )}
                        {prescription.medicine && prescription.medicine.length > 1 && (
                          <Badge colorScheme="blue" variant="subtle" fontSize="xs">
                            +{prescription.medicine.length - 1} more
                          </Badge>
                        )}
                      </VStack>
                    </Td>
                    <Td>
                      <VStack align="start" spacing={0}>
                        <Text fontWeight="medium">
                          {prescription.patient_first_name} {prescription.patient_last_name}
                        </Text>
                        <Text fontSize="sm" color="gray.600">
                          {prescription.patient_age && `${prescription.patient_age} yrs`} • {prescription.patient_gender}
                        </Text>
                      </VStack>
                    </Td>
                    <Td>
                      <Text fontWeight="medium" color="blue.600">
                        #{prescription.casesheet_id}
                      </Text>
                    </Td>
                    <Td>
                      <VStack align="start" spacing={0}>
                        <Text fontWeight="medium">
                          Dr. {prescription.prescribed_by_first_name} {prescription.prescribed_by_last_name}
                        </Text>
                        <Text fontSize="sm" color="gray.600">
                          {prescription.prescribed_by_designation}
                        </Text>
                      </VStack>
                    </Td>
                    <Td>
                      <VStack align="start" spacing={0}>
                        <Text fontSize="sm">
                          {new Date(prescription.prescription_date).toLocaleDateString()}
                        </Text>
                        <Text fontSize="xs" color="gray.600">
                          {new Date(prescription.prescription_date).toLocaleTimeString()}
                        </Text>
                      </VStack>
                    </Td>
                    <Td>
                      <Text fontSize="sm" noOfLines={2} title={prescription.diagnosis}>
                        {prescription.diagnosis || 'No diagnosis'}
                      </Text>
                    </Td>
                    <Td>
                      <Badge colorScheme={status.color} borderRadius="full" px={3} py={1}>
                        {status.text}
                      </Badge>
                    </Td>
                    <Td>
                      <HStack spacing={2}>
                        <IconButton
                          icon={<ViewIcon />}
                          size="sm"
                          colorScheme="blue"
                          variant="ghost"
                          onClick={() => handleViewDetails(prescription.prescription_id)}
                          aria-label="View prescription details"
                        />
                        <IconButton
                          icon={<EditIcon />}
                          size="sm"
                          colorScheme="green"
                          variant="ghost"
                          onClick={() => handleEditClick(prescription.prescription_id)}
                          aria-label="Edit prescription"
                        />
                        <IconButton
                          icon={<DeleteIcon />}
                          size="sm"
                          colorScheme="red"
                          variant="ghost"
                          onClick={() => handleDeleteClick(prescription)}
                          aria-label="Delete prescription"
                        />
                      </HStack>
                    </Td>
                  </Tr>
                );
              })
            )}
          </Tbody>
        </Table>
      </Box>

      {/* Pagination */}
      {prescriptions.length > 0 && (
        <Flex p={4} borderTop="1px" borderColor="gray.100" justify="space-between" align="center">
          <Text color="gray.600" fontSize="sm">
            Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.totalItems)} of {pagination.totalItems} entries
          </Text>
          <HStack spacing={2}>
            <Button
              size="sm"
              isDisabled={pagination.page === 1}
              onClick={() => handlePageChange(pagination.page - 1)}
              variant="outline"
            >
              Previous
            </Button>
            <Text fontSize="sm" color="gray.600">
              Page {pagination.page} of {pagination.totalPages}
            </Text>
            <Button
              size="sm"
              isDisabled={pagination.page === pagination.totalPages}
              onClick={() => handlePageChange(pagination.page + 1)}
              variant="outline"
            >
              Next
            </Button>
          </HStack>
        </Flex>
      )}

      {/* View Details Modal */}
      <Modal isOpen={isDetailsOpen} onClose={onDetailsClose} size="4xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            Prescription Details - #{selectedPrescription?.prescription_id}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {selectedPrescription && <PrescriptionDetails prescription={selectedPrescription} />}
          </ModalBody>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation */}
      <AlertDialog isOpen={isDeleteOpen} onClose={onDeleteClose}>
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Delete Prescription
            </AlertDialogHeader>
            <AlertDialogBody>
              Are you sure you want to delete prescription #{prescriptionToDelete?.prescription_id}? 
              This action cannot be undone and all prescription data will be permanently removed.
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button onClick={onDeleteClose}>
                Cancel
              </Button>
              <Button colorScheme="red" onClick={handleDeleteConfirm} ml={3}>
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default PrescriptionList;