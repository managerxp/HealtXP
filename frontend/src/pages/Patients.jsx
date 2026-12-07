import React, { useState, useEffect } from "react";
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
  Avatar,
  Text,
  Flex,
  Input,
  HStack,
  Card,
  CardBody,
  useToast,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
  IconButton,
  Spinner,
  Center,
  Icon,
  Select,
  VStack,
  Tooltip ,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaEye,
  FaUserInjured,
  FaPhone,
  FaEnvelope,
  FaVenusMars,
  FaTint,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import { patientAPI } from "../utils/api";
import DialogModal from "../components/ui/Dailog/Dailog";
import EditFormModal from "../components/ui/EditFormModal/EditFormModal";
import { useAuth } from "../context/AuthContext";

const Patients = () => {
  const [patients, setPatients] = useState([]);
  const [filteredPatients, setFilteredPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [bloodGroupFilter, setBloodGroupFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [deletePatientId, setDeletePatientId] = useState(null);
  const [patient, setPatient] = useState(null);
  const { user } = useAuth();
  const hospital_id = user.hospital_id;

  const [open, setOpen] = useState(false);
  const [loadinModal, setLoadinModal] = useState(false);
  const [openEditModal, setOpenEditModal] = useState(false);

  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const cancelRef = React.useRef();

  useEffect(() => {
    fetchPatients();
  }, []);

  useEffect(() => {
    filterPatients();
  }, [patients, searchTerm, bloodGroupFilter]);

  const fetchPatients = async () => {
    try {
      const response = await patientAPI.getAllPatients(hospital_id);
      const patientsData = response.data?.patients || response.data || [];
      setPatients(patientsData);
    } catch (error) {
      console.error("Error fetching patients:", error);
      toast({
        title: "Error",
        description: "Failed to fetch patients",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const filterPatients = () => {
    let filtered = patients;
    if (searchTerm) {
      filtered = filtered.filter(
        (patient) =>
          patient.first_name
            ?.toLowerCase()
            .includes(searchTerm.toLowerCase()) ||
          patient.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (patient.email_id &&
            patient.email_id
              .toLowerCase()
              .includes(searchTerm.toLowerCase())) ||
          (patient.phone_number && patient.phone_number.includes(searchTerm)) ||
          (patient.umr_no &&
            patient.umr_no.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }
    setFilteredPatients(filtered);
  };

  const handleDeletePatient = async (patientId) => {
    try {
      await patientAPI.deletePatient(patientId);
      setPatients(
        patients.filter((patient) => patient.PatientID !== patientId)
      );
      toast({
        title: "Patient removed",
        description: "Record deleted successfully.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete patient",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setDeletePatientId(null);
      onClose();
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const calculateAge = (birthDate) => {
    if (!birthDate) return "—";
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birth.getDate())
    ) {
      age--;
    }
    return age;
  };

  const getPatientAvatar = (patient) => {
    if (patient.photo_url) {
      return (
        <Avatar
          size="sm"
          src={`http://localhost:6100${patient.photo_url}`}
          name={`${patient.first_name} ${patient.last_name}`}
          bg="#1a73e8"
          color="white"
        />
      );
    }
    const colors = ["#1a73e8", "#0d9488", "#7c3aed", "#ea580c", "#dc2626"];
    const color = colors[patient.PatientID % colors.length];
    return (
      <Avatar
        size="sm"
        name={`${patient.first_name} ${patient.last_name}`}
        bg={color}
        color="white"
      />
    );
  };

  const viewPatient = async (patientId) => {
    setLoadinModal(true);
    try {
      const response = await patientAPI.getPatientById(patientId, hospital_id);
      setPatient(response.data.patient);
      setOpen(true);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadinModal(false);
    }
  };

  const handleEditPatient = async (patientId) => {
    setLoadinModal(true);
    try {
      const response = await patientAPI.getPatientById(patientId, hospital_id);
      setPatient(response.data.patient);
      setOpenEditModal(true);
    } catch (error) {
      console.error("Error fetching patient details:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to load patient details",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadinModal(false);
    }
  };

  const handleSavePatient = async (patientId, updatedData) => {
    try {
      const res = await patientAPI.updatePatient(patientId, updatedData);
      const updatedPatient = res.data.patient;
      setPatients((prev) =>
        prev.map((p) => (p.patient_id === patientId ? { ...p, ...updatedPatient } : p))
      );
      setFilteredPatients((prevPatients) =>
        prevPatients.map((patient) =>
          patient.patient_id === patientId
            ? { ...patient, ...updatedPatient }
            : patient
        )
      );
      toast({
        title: "Success",
        description: "Patient profile updated successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error("Error saving patient:", error);
      throw error;
    } finally {
      setPatient(null);
    }
  };

  const handleEditProfile = () => {
    setOpen(false);
    setOpenEditModal(true);
  };

  if (loading) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #e8ecf1"
            borderTopColor="#1a73e8"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{
              "@keyframes spin": { to: { transform: "rotate(360deg)" } },
            }}
          />
          <Text fontSize="12px" color="#7f8c9b">
            Loading patient records…
          </Text>
        </VStack>
      </Flex>
    );
  }

  if (loadinModal) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #e8ecf1"
            borderTopColor="#1a73e8"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{
              "@keyframes spin": { to: { transform: "rotate(360deg)" } },
            }}
          />
          <Text fontSize="12px" color="#7f8c9b">
            Loading…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box>
      {/* Dialog to view patient details */}
      <DialogModal
        open={open}
        onClose={() => setOpen(false)}
        title="Patient Details"
        data={patient}
        fields={[
          { label: "First Name", key: "first_name" },
          { label: "Last Name", key: "last_name" },
          { label: "UMR NO", key: "umr_no" },
          { label: "Gender", key: "gender" },
          { label: "DOB", key: "date_of_birth", type: "date" },
          { label: "AGE", key: "age" },
          { label: "Phone", key: "phone_number" },
          { label: "Emergency Phone", key: "emergency_contact_no" },
          { label: "Email", key: "email_id" },
          { label: "Blood Group", key: "blood_group" },
          { label: "Address Line 1", key: "address_line1" },
          { label: "Landmark", key: "landmark" },
          { label: "State", key: "state" },
          { label: "Country", key: "country" },
        ]}
        onEdit={handleEditProfile}
        calculateAge={calculateAge}
      />

      {/* Modal for edit */}
      <EditFormModal
        isOpen={openEditModal}
        onClose={() => setOpenEditModal(false)}
        data={patient}
        entityType="patient"
        onSave={handleSavePatient}
      />

      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Patient Registry
            </Heading>
            <Flex
              bg="#e8f0fe"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                {patients.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Manage and view all patient records
          </Text>
        </Box>

        <Button
          as={Link}
          to="/add-patient"
          bg="#1a73e8"
          color="white"
          size="sm"
          h="32px"
          px="14px"
          borderRadius="6px"
          fontSize="12px"
          fontWeight="500"
          leftIcon={<FaPlus fontSize="10px" />}
          _hover={{ bg: "#1557b0" }}
          _active={{ bg: "#0d47a1" }}
          transition="background 0.1s"
        >
          New Patient
        </Button>
      </Flex>

      {/* ── Search + Filters ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>⌕</Text>
        <Input
          placeholder="Search by name, UMR, phone, email…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#2c3e50"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
        />
        {searchTerm && (
          <Box
            as="button"
            w="16px"
            h="16px"
            borderRadius="4px"
            bg="#e8ecf1"
            color="#7f8c9b"
            fontSize="10px"
            fontWeight="700"
            display="flex"
            alignItems="center"
            justifyContent="center"
            cursor="pointer"
            border="none"
            onClick={() => setSearchTerm("")}
            _hover={{ bg: "#d0d5dd" }}
            lineHeight="1"
            flexShrink={0}
          >
            ×
          </Box>
        )}
        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />
        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          {filteredPatients.length} of {patients.length}
        </Text>
      </Flex>

      {/* ── Patient Table ── */}
      {filteredPatients.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          overflow="hidden"
        >
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th
                  py="10px"
                  pl="16px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Patient
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Demographics
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Contact
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Blood
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Registered
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                  w="100px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredPatients.map((patient) => {
                const age = calculateAge(patient.date_of_birth);
                const genderChar = patient.gender
                  ? patient.gender.charAt(0).toUpperCase()
                  : "—";
                const isActive = true;

                return (
                  <Tr
                    key={patient.patient_id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => viewPatient(patient.patient_id)}
                  >
                    {/* Patient */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        {getPatientAvatar(patient)}
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                          >
                            {patient.first_name} {patient.last_name}
                          </Text>
                          <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                            UMR {patient.umr_no || patient.patient_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Demographics */}
                    <Td py="10px">
                      <Text fontSize="12px" color="#2c3e50" lineHeight="1.3">
                        {age !== "—" ? `${age} yrs` : "—"} / {genderChar}
                      </Text>
                      {patient.occupation && (
                        <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3" noOfLines={1}>
                          {patient.occupation}
                        </Text>
                      )}
                    </Td>

                    {/* Contact */}
                    <Td py="10px">
                      <VStack align="start" spacing="2px">
                        {patient.phone_number && (
                          <HStack spacing="5px">
                            <Box w="3px" h="3px" borderRadius="50%" bg="#bdc3c7" flexShrink={0} />
                            <Text fontSize="11.5px" color="#5f6b7a" noOfLines={1}>
                              {patient.phone_number}
                            </Text>
                          </HStack>
                        )}
                        {patient.email_id && (
                          <HStack spacing="5px">
                            <Box w="3px" h="3px" borderRadius="50%" bg="#bdc3c7" flexShrink={0} />
                            <Text fontSize="11.5px" color="#5f6b7a" noOfLines={1}>
                              {patient.email_id}
                            </Text>
                          </HStack>
                        )}
                        {!patient.phone_number && !patient.email_id && (
                          <Text fontSize="11px" color="#b0b8c4">—</Text>
                        )}
                      </VStack>
                    </Td>

                    {/* Blood */}
                    <Td py="10px">
                      {patient.blood_group ? (
                        <Flex
                          bg="#fef2f2"
                          borderRadius="4px"
                          px="6px"
                          py="2px"
                          display="inline-flex"
                          align="center"
                          gap="4px"
                        >
                          <Box w="3px" h="3px" borderRadius="50%" bg="#ef4444" />
                          <Text fontSize="11px" fontWeight="500" color="#dc2626">
                            {patient.blood_group}
                          </Text>
                        </Flex>
                      ) : (
                        <Text fontSize="11px" color="#b0b8c4">—</Text>
                      )}
                    </Td>

                    {/* Registered */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(patient.CreatedAt || patient.created_at)}
                      </Text>
                      <Flex align="center" gap="4px" mt="3px">
                        <Box
                          w="5px"
                          h="5px"
                          borderRadius="50%"
                          bg={isActive ? "#27ae60" : "#b0b8c4"}
                        />
                        <Text fontSize="10px" color="#7f8c9b">
                          {isActive ? "Active" : "Inactive"}
                        </Text>
                      </Flex>
                    </Td>

                    {/* Actions */}
                    <Td py="10px" onClick={(e) => e.stopPropagation()}>
                      <HStack spacing="2px" justify="center">
                        <Tooltip label="View" hasArrow placement="top">
                          <IconButton
                            icon={<FaEye fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                            onClick={() => viewPatient(patient.patient_id)}
                            aria-label="View"
                          />
                        </Tooltip>
                        <Tooltip label="Edit" hasArrow placement="top">
                          <IconButton
                            icon={<FaEdit fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#fef3c7", color: "#d97706" }}
                            onClick={() => handleEditPatient(patient.patient_id)}
                            aria-label="Edit"
                          />
                        </Tooltip>
                        <Tooltip label="Delete" hasArrow placement="top">
                          <IconButton
                            icon={<FaTrash fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                            onClick={() => {
                              setDeletePatientId(patient.patient_id);
                              onOpen();
                            }}
                            aria-label="Delete"
                          />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>
      ) : (
        /* ── Empty state ── */
        <Flex
          justify="center"
          align="center"
          py="80px"
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #e8ecf1"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaUserInjured} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm ? "No patients match your search" : "No patients yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm
                ? "Try adjusting your search terms"
                : "Add your first patient to get started"}
            </Text>
            {!searchTerm && (
              <Button
                as={Link}
                to="/add-patient"
                bg="#1a73e8"
                color="white"
                size="sm"
                h="30px"
                px="12px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                leftIcon={<FaPlus fontSize="10px" />}
                _hover={{ bg: "#1557b0" }}
                mt="8px"
              >
                New Patient
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* Delete Confirmation */}
      <AlertDialog
        isOpen={isOpen}
        leastDestructiveRef={cancelRef}
        onClose={onClose}
      >
        <AlertDialogOverlay bg="blackAlpha.200">
          <AlertDialogContent
            borderRadius="10px"
            boxShadow="0 8px 32px rgba(0,0,0,0.12)"
            border="1px solid #e8ecf1"
          >
            <AlertDialogHeader
              fontSize="13px"
              fontWeight="600"
              color="#2c3e50"
              pb="8px"
            >
              Delete Patient
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete this patient record? This action
              cannot be undone and all associated data will be permanently
              removed.
            </AlertDialogBody>

            <AlertDialogFooter pt="8px">
              <Button
                ref={cancelRef}
                onClick={onClose}
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                variant="outline"
                borderColor="#d0d5dd"
                color="#5f6b7a"
                _hover={{ bg: "#f5f7fa" }}
              >
                Cancel
              </Button>
              <Button
                bg="#dc2626"
                color="white"
                size="sm"
                h="30px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                _hover={{ bg: "#b91c1c" }}
                onClick={() => handleDeletePatient(deletePatientId)}
                ml="8px"
              >
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default Patients;