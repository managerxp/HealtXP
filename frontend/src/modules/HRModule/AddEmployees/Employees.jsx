import React, { useEffect, useState } from "react";
import { employeeAPI } from "../../../utils/api";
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
  useToast,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
  IconButton,
  Icon,
  Select,
  VStack,
  Tooltip,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaEye,
  FaUserTie,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import DialogModal from "../../../components/ui/Dailog/Dailog";
import EditFormModal from "../../../components/ui/EditFormModal/EditFormModal";
import { useAuth } from "../../../context/AuthContext.jsx";

function Employees() {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [deleteEmployeeId, setDeleteEmployeeId] = useState(null);
  const [loadingDel, setLoadingDel] = useState(false);

  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const cancelRef = React.useRef();

  // State to view details in DialogModal
  const [open, setOpen] = useState(false);
  const [loadingModal, setLoadingModal] = useState(false);
  const [employee, setEmployee] = useState(null);

  // State for edit modal
  const [openEditModal, setOpenEditModal] = useState(false);

  const fetchEmployees = async () => {
    try {
      const response = await employeeAPI.getAllEmployees(hospital_id);
      const employeesData = response.data?.employees || response.data || [];
      setEmployees(employeesData);
    } catch (error) {
      console.error("Error fetching employees:", error);
      toast({
        title: "Error",
        description: "Failed to fetch employee records",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [hospital_id]);

  const filterEmployees = () => {
    let filtered = employees;

    if (departmentFilter !== "all") {
      filtered = filtered.filter(
        (emp) => emp.department?.toLowerCase() === departmentFilter.toLowerCase()
      );
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (emp) =>
          emp.first_name?.toLowerCase().includes(term) ||
          emp.last_name?.toLowerCase().includes(term) ||
          emp.role?.toLowerCase().includes(term) ||
          emp.designation?.toLowerCase().includes(term) ||
          emp.specialization?.toLowerCase().includes(term) ||
          emp.qualification?.toLowerCase().includes(term) ||
          emp.department?.toLowerCase().includes(term) ||
          emp.email_id?.toLowerCase().includes(term) ||
          emp.phone_number?.includes(term)
      );
    }
    setFilteredEmployees(filtered);
  };

  useEffect(() => {
    filterEmployees();
  }, [employees, searchTerm, departmentFilter]);

  // Extract unique departments for filter dropdown
  const departmentsList = Array.from(
    new Set(employees.map((emp) => emp.department).filter(Boolean))
  );

  const getEmployeeAvatar = (emp) => {
    const fullName = `${emp.first_name || ""} ${emp.last_name || ""}`.trim();
    if (emp.photo_url) {
      const src = emp.photo_url.startsWith("http")
        ? emp.photo_url
        : `http://localhost:6100${emp.photo_url}`;
      return (
        <Avatar
          size="sm"
          src={src}
          name={fullName}
          bg="#1a73e8"
          color="white"
        />
      );
    }
    const colors = ["#1a73e8", "#0d9488", "#7c3aed", "#ea580c", "#dc2626"];
    const color = colors[(emp.employee_id || 0) % colors.length];
    return (
      <Avatar
        size="sm"
        name={fullName}
        bg={color}
        color="white"
      />
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const viewEmployee = async (employeeID) => {
    setLoadingModal(true);
    try {
      const response = await employeeAPI.getEmployeeById(employeeID);
      setEmployee(response.data.employee);
      setOpen(true);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingModal(false);
    }
  };

  const handleEditEmployee = async (employeeID) => {
    setLoadingModal(true);
    try {
      const response = await employeeAPI.getEmployeeById(employeeID);
      setEmployee(response.data.employee);
      setOpenEditModal(true);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingModal(false);
    }
  };

  const handleEditProfile = () => {
    setOpen(false);
    setOpenEditModal(true);
  };

  const handleSaveEmployee = async (employeeId, updatedData) => {
    try {
      const response = await employeeAPI.updateEmployee(
        employeeId,
        updatedData
      );

      setFilteredEmployees((prevEmployees) =>
        prevEmployees.map((emp) =>
          emp.employee_id === employeeId
            ? { ...emp, ...response.data.employee }
            : emp
        )
      );

      toast({
        title: "Record Updated",
        description: "Employee details updated successfully.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error(error);
      throw error;
    } finally {
      setEmployee(null);
    }
  };

  const handleDeleteEmployee = async (employeeId) => {
    setLoadingDel(true);
    try {
      await employeeAPI.deleteEmployee(employeeId);
      setEmployees((prev) => prev.filter((emp) => emp.employee_id !== employeeId));
      toast({
        title: "Employee removed",
        description: "Record deleted successfully.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error("Error deleting employee:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to delete employee",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setDeleteEmployeeId(null);
      onClose();
      setLoadingDel(false);
    }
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
            Loading employee directory…
          </Text>
        </VStack>
      </Flex>
    );
  }

  if (loadingModal) {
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
            Loading employee details…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box>
      {/* ── Dialog to view employee details ── */}
      <DialogModal
        open={open}
        onClose={() => setOpen(false)}
        title="Employee Details"
        data={employee}
        fields={[
          { label: "First Name", key: "first_name" },
          { label: "Last Name", key: "last_name" },
          { label: "Role", key: "role" },
          { label: "Gender", key: "gender" },
          { label: "DOB", key: "dob", type: "date" },
          { label: "Experience (Years)", key: "experience_years" },
          { label: "Phone", key: "phone_number" },
          { label: "Email", key: "email_id" },
          { label: "Designation", key: "designation" },
          { label: "Department", key: "department" },
          { label: "Qualification", key: "qualification" },
          { label: "Specialization", key: "specialization" },
          { label: "Account Holder Name", key: "account_holder_name" },
          { label: "Bank Name", key: "bank_name" },
          { label: "Account Number", key: "account_number" },
          { label: "IFSC Code", key: "ifsc_code" },
          { label: "Branch Name", key: "branch_name" },
        ]}
        onEdit={handleEditProfile}
      />

      {/* ── Modal for edit ── */}
      <EditFormModal
        isOpen={openEditModal}
        onClose={() => setOpenEditModal(false)}
        data={employee}
        entityType="employee"
        onSave={handleSaveEmployee}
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
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#2c3e50"
              lineHeight="1.2"
            >
              Employee Directory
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
                {employees.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Manage and view all doctors, nurses, administrative, and clinical staff
          </Text>
        </Box>

        <Button
          as={Link}
          to="/add-employee"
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
          New Employee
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
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by name, role, designation, department, qualification…"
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

        {/* Department Filter */}
        {departmentsList.length > 0 && (
          <>
            <Box flexShrink={0}>
              <Select
                size="sm"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                fontSize="12px"
                color="#2c3e50"
                borderRadius="6px"
                borderColor="#e8ecf1"
                _hover={{ borderColor: "#d0d5dd" }}
                _focus={{ borderColor: "#1a73e8", boxShadow: "none" }}
                h="28px"
                w="160px"
              >
                <option value="all">All Departments</option>
                {departmentsList.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </Select>
            </Box>
            <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />
          </>
        )}

        <Text
          fontSize="11px"
          color="#7f8c9b"
          flexShrink={0}
          whiteSpace="nowrap"
        >
          {filteredEmployees.length} of {employees.length}
        </Text>
      </Flex>

      {/* ── Employee Table ── */}
      {filteredEmployees.length > 0 ? (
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
                  Employee
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Department & Role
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
                  Qualifications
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
              {filteredEmployees.map((emp) => {
                const isDoctor =
                  emp.role?.toLowerCase().includes("doctor") ||
                  emp.designation?.toLowerCase().includes("doctor");
                const isActive = true;

                return (
                  <Tr
                    key={emp.employee_id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => viewEmployee(emp.employee_id)}
                  >
                    {/* Employee Name & ID */}
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        {getEmployeeAvatar(emp)}
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                          >
                            {emp.first_name} {emp.last_name}
                          </Text>
                          <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                            {emp.designation || emp.role || "Staff"} • ID #{emp.employee_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Department & Role */}
                    <Td py="10px">
                      <Flex
                        bg={isDoctor ? "#e8f0fe" : "#f5f3ff"}
                        borderRadius="4px"
                        px="6px"
                        py="2px"
                        display="inline-flex"
                        align="center"
                        gap="4px"
                        mb="2px"
                      >
                        <Box
                          w="4px"
                          h="4px"
                          borderRadius="50%"
                          bg={isDoctor ? "#1a73e8" : "#7c3aed"}
                        />
                        <Text
                          fontSize="11px"
                          fontWeight="500"
                          color={isDoctor ? "#1a73e8" : "#7c3aed"}
                        >
                          {emp.department || emp.role || "General"}
                        </Text>
                      </Flex>
                      {emp.specialization && (
                        <Text fontSize="10.5px" color="#7f8c9b" noOfLines={1}>
                          {emp.specialization}
                        </Text>
                      )}
                    </Td>

                    {/* Contact */}
                    <Td py="10px">
                      <VStack align="start" spacing="2px">
                        {emp.phone_number && (
                          <HStack spacing="5px">
                            <Box w="3px" h="3px" borderRadius="50%" bg="#bdc3c7" flexShrink={0} />
                            <Text fontSize="11.5px" color="#5f6b7a" noOfLines={1}>
                              {emp.phone_number}
                            </Text>
                          </HStack>
                        )}
                        {emp.email_id && (
                          <HStack spacing="5px">
                            <Box w="3px" h="3px" borderRadius="50%" bg="#bdc3c7" flexShrink={0} />
                            <Text fontSize="11.5px" color="#5f6b7a" noOfLines={1}>
                              {emp.email_id}
                            </Text>
                          </HStack>
                        )}
                        {!emp.phone_number && !emp.email_id && (
                          <Text fontSize="11px" color="#b0b8c4">—</Text>
                        )}
                      </VStack>
                    </Td>

                    {/* Qualifications & Experience */}
                    <Td py="10px">
                      <Text fontSize="12px" color="#2c3e50" lineHeight="1.3">
                        {emp.experience_years !== undefined && emp.experience_years !== null
                          ? `${emp.experience_years} yrs exp`
                          : "Fresher"}
                      </Text>
                      {emp.qualification && (
                        <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3" noOfLines={1}>
                          {emp.qualification}
                        </Text>
                      )}
                    </Td>

                    {/* Registered Date */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(emp.CreatedAt || emp.created_at)}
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
                        <Tooltip label="View Profile" hasArrow placement="top">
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
                            onClick={() => viewEmployee(emp.employee_id)}
                            aria-label="View"
                          />
                        </Tooltip>
                        <Tooltip label="Edit Record" hasArrow placement="top">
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
                            onClick={() => handleEditEmployee(emp.employee_id)}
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
                              setDeleteEmployeeId(emp.employee_id);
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
              <Icon as={FaUserTie} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              {searchTerm
                ? "No employees match your search"
                : "No employees registered yet"}
            </Text>
            <Text fontSize="11px" color="#b0b8c4">
              {searchTerm
                ? "Try adjusting your search query or department filter"
                : "Add your first employee to get started"}
            </Text>
            {!searchTerm && (
              <Button
                as={Link}
                to="/add-employee"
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
                New Employee
              </Button>
            )}
          </VStack>
        </Flex>
      )}

      {/* ── Delete Confirmation ── */}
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
              Delete Employee Record
            </AlertDialogHeader>

            <AlertDialogBody fontSize="12px" color="#5f6b7a" pb="4px">
              Are you sure you want to delete this employee record? This action
              cannot be undone and all associated permissions and shifts will be
              affected.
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
                isDisabled={loadingDel}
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
                isLoading={loadingDel}
                onClick={() => handleDeleteEmployee(deleteEmployeeId)}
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
}

export default Employees;
