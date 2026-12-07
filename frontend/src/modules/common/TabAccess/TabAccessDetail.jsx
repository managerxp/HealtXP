import React, { useState, useEffect, useRef } from "react";
import {
  Box,
  Card,
  CardHeader,
  CardBody,
  Heading,
  Text,
  Button,
  VStack,
  HStack,
  SimpleGrid,
  FormControl,
  FormLabel,
  Input,
  Switch,
  Badge,
  Flex,
  Spacer,
  Spinner,
  useToast,
  Divider,
  Icon,
  Tag,
  TagLabel,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
} from "@chakra-ui/react";
import {
  FaArrowLeft,
  FaSave,
  FaUser,
  FaLock,
  FaCalendarAlt,
  FaEnvelope,
  FaUserMd,
  FaLayerGroup,
  FaTrash,
  FaUserCog,
  FaEdit,
} from "react-icons/fa";
import { useParams, useNavigate, useLocation, Link as RouterLink } from "react-router-dom";
import axios from "axios";
import { format } from "date-fns";
import { useAuth } from "../../../context/AuthContext";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:6100/api";

const TabAccessDetail = ({ isEdit: isEditProp = false }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user } = useAuth();

  const isEditMode = isEditProp || location.pathname.includes("/edit/");

  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Editable fields
  const [isActive, setIsActive] = useState(true);
  const [startedAt, setStartedAt] = useState("");
  const [endedAt, setEndedAt] = useState("");

  // Alert dialog for revoke
  const { isOpen, onOpen, onClose } = useDisclosure();
  const cancelRef = useRef();

  useEffect(() => {
    fetchRecord();
  }, [id]);

  const fetchRecord = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE_URL}/tab-access/${id}`);
      if (res.data.success && res.data.data) {
        const data = res.data.data;
        setRecord(data);
        setIsActive(Boolean(data.is_active));
        setStartedAt(data.started_at ? data.started_at.substring(0, 10) : "");
        setEndedAt(data.ended_at ? data.ended_at.substring(0, 10) : "");
      } else {
        toast({
          title: "Record Not Found",
          description: "Could not find the requested tab access record",
          status: "warning",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      console.error("Error fetching tab access record:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to load tab access record",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const payload = {
        is_active: isActive,
        started_at: startedAt ? new Date(startedAt).toISOString() : null,
        ended_at: endedAt ? new Date(endedAt).toISOString() : null,
      };

      const res = await axios.put(`${API_BASE_URL}/tab-access/${id}`, payload);
      if (res.data.success) {
        toast({
          title: "Success",
          description: "Tab access record updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        navigate("/tab-access");
      }
    } catch (error) {
      console.error("Error updating tab access record:", error);
      toast({
        title: "Update Failed",
        description: error.response?.data?.message || "Could not update record",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    try {
      setDeleting(true);
      const res = await axios.delete(`${API_BASE_URL}/tab-access/${id}`);
      if (res.data.success) {
        toast({
          title: "Access Revoked",
          description: "Tab access has been successfully removed.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        onClose();
        navigate("/tab-access");
      }
    } catch (error) {
      toast({
        title: "Revocation Failed",
        description: error.response?.data?.message || "Could not revoke tab access",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleStatus = async () => {
    try {
      const nextStatus = !isActive;
      setIsActive(nextStatus);
      await axios.put(`${API_BASE_URL}/tab-access/${id}`, {
        is_active: nextStatus,
      });
      toast({
        title: "Status Updated",
        description: `Tab access is now ${nextStatus ? "Active" : "Inactive"}`,
        status: "info",
        duration: 2000,
        isClosable: true,
      });
    } catch (error) {
      setIsActive(!isActive);
      toast({
        title: "Status Update Failed",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  if (loading) {
    return (
      <Box p={8} textAlign="center">
        <Spinner size="xl" color="blue.500" />
        <Text mt={4} color="gray.600">Loading tab access details...</Text>
      </Box>
    );
  }

  if (!record) {
    return (
      <Box p={8}>
        <Button leftIcon={<FaArrowLeft />} onClick={() => navigate("/tab-access")} mb={4}>
          Back to Tab Access List
        </Button>
        <Card p={6}>
          <Text color="gray.500">Record not found or has been removed.</Text>
        </Card>
      </Box>
    );
  }

  return (
    <Box p={6}>
      {/* Header & Navigation */}
      <Flex align="center" mb={6} wrap="wrap" gap={3}>
        <Button
          leftIcon={<FaArrowLeft />}
          variant="outline"
          colorScheme="blue"
          onClick={() => navigate("/tab-access")}
        >
          Back to List
        </Button>
        <Box>
          <Heading size="lg">
            {isEditMode ? "Edit Tab Access Record" : "Tab Access Details"}
          </Heading>
          <Text color="gray.500" fontSize="sm">
            Access Record ID: #{record.access_id}
          </Text>
        </Box>
        <Spacer />

        <HStack spacing={2}>
          {/* Manage All Tabs for Employee */}
          <Button
            as={RouterLink}
            to={`/tab-access/create?employee_id=${record.emp_id}`}
            leftIcon={<FaUserCog />}
            colorScheme="purple"
            variant="outline"
          >
            Manage All Employee Tabs
          </Button>

          {/* Revoke button */}
          <Button
            leftIcon={<FaTrash />}
            colorScheme="red"
            variant="outline"
            onClick={onOpen}
          >
            Revoke Access
          </Button>

          {!isEditMode ? (
            <Button
              colorScheme="blue"
              leftIcon={<FaEdit />}
              onClick={() => navigate(`/tab-access/edit/${id}`)}
            >
              Edit Dates
            </Button>
          ) : (
            <Button
              colorScheme="green"
              leftIcon={<FaSave />}
              isLoading={saving}
              onClick={handleSave}
            >
              Save Changes
            </Button>
          )}
        </HStack>
      </Flex>

      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
        {/* Employee Info Card */}
        <Card boxShadow="sm" borderRadius="lg">
          <CardHeader bg="blue.50" borderTopRadius="lg" py={4}>
            <HStack spacing={3}>
              <Icon as={FaUser} color="blue.600" boxSize={5} />
              <Heading size="md" color="blue.800">
                Employee Information
              </Heading>
            </HStack>
          </CardHeader>
          <CardBody>
            <VStack align="stretch" spacing={4}>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                  Full Name
                </Text>
                <Text fontSize="md" fontWeight="semibold" color="gray.800">
                  {record.employee_name || "N/A"}
                </Text>
              </Box>

              <SimpleGrid columns={2} spacing={4}>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                    Employee ID
                  </Text>
                  <Tag colorScheme="blue" size="md">
                    {record.employee_code || record.emp_id}
                  </Tag>
                </Box>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                    Role
                  </Text>
                  <Badge colorScheme="purple" fontSize="sm" px={2} py={0.5} borderRadius="md">
                    {record.employee_role || "Staff"}
                  </Badge>
                </Box>
              </SimpleGrid>

              {record.employee_department && (
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                    Department
                  </Text>
                  <Text fontSize="sm" color="gray.700">
                    {record.employee_department}
                  </Text>
                </Box>
              )}

              {record.employee_email && (
                <Box>
                  <HStack spacing={2} color="gray.600">
                    <Icon as={FaEnvelope} boxSize={4} />
                    <Text fontSize="sm">{record.employee_email}</Text>
                  </HStack>
                </Box>
              )}
            </VStack>
          </CardBody>
        </Card>

        {/* Tab & Module Info Card */}
        <Card boxShadow="sm" borderRadius="lg">
          <CardHeader bg="teal.50" borderTopRadius="lg" py={4}>
            <HStack spacing={3}>
              <Icon as={FaLock} color="teal.600" boxSize={5} />
              <Heading size="md" color="teal.800">
                Assigned Tab & Module
              </Heading>
            </HStack>
          </CardHeader>
          <CardBody>
            <VStack align="stretch" spacing={4}>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                  Tab Name
                </Text>
                <Text fontSize="md" fontWeight="semibold" color="gray.800">
                  {record.tab_name || "N/A"}
                </Text>
              </Box>

              <SimpleGrid columns={2} spacing={4}>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                    Tab Code
                  </Text>
                  <Tag colorScheme="teal" size="md">
                    {record.tab_code || record.master_tab_code}
                  </Tag>
                </Box>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                    Section
                  </Text>
                  <Badge colorScheme="cyan" fontSize="sm" px={2} py={0.5} borderRadius="md">
                    {record.section_name || "General"}
                  </Badge>
                </Box>
              </SimpleGrid>

              {record.tab_routes && (
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                    Application Route
                  </Text>
                  <Text fontSize="sm" fontFamily="monospace" bg="gray.50" p={2} borderRadius="md" color="teal.700">
                    {record.tab_routes}
                  </Text>
                </Box>
              )}
            </VStack>
          </CardBody>
        </Card>

        {/* Access Status & Timeline */}
        <Card boxShadow="sm" borderRadius="lg" gridColumn={{ lg: "span 2" }}>
          <CardHeader bg="gray.50" borderTopRadius="lg" py={4}>
            <HStack spacing={3}>
              <Icon as={FaCalendarAlt} color="gray.600" boxSize={5} />
              <Heading size="md" color="gray.800">
                Access Timeline & Status
              </Heading>
            </HStack>
          </CardHeader>
          <CardBody>
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
              <Box>
                <FormControl display="flex" alignItems="center">
                  <FormLabel htmlFor="status-toggle" mb="0" fontWeight="bold">
                    Access Status:
                  </FormLabel>
                  {isEditMode ? (
                    <Switch
                      id="status-toggle"
                      colorScheme="green"
                      isChecked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      size="lg"
                    />
                  ) : (
                    <HStack spacing={2} ml={2}>
                      <Badge
                        colorScheme={isActive ? "green" : "red"}
                        fontSize="md"
                        px={3}
                        py={1}
                        borderRadius="full"
                      >
                        {isActive ? "Active" : "Inactive"}
                      </Badge>
                      <Button size="xs" variant="ghost" onClick={handleToggleStatus}>
                        (Toggle)
                      </Button>
                    </HStack>
                  )}
                </FormControl>
                {isEditMode && (
                  <Text fontSize="xs" color="gray.500" mt={1}>
                    {isActive ? "Employee can view this tab" : "Access disabled for this tab"}
                  </Text>
                )}
              </Box>

              <Box>
                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="bold" color="gray.600">
                    Access Start Date
                  </FormLabel>
                  {isEditMode ? (
                    <Input
                      type="date"
                      value={startedAt}
                      onChange={(e) => setStartedAt(e.target.value)}
                    />
                  ) : (
                    <Text fontSize="md" color="gray.800">
                      {record.started_at
                        ? format(new Date(record.started_at), "MMM dd, yyyy")
                        : "Immediate (Always active)"}
                    </Text>
                  )}
                </FormControl>
              </Box>

              <Box>
                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="bold" color="gray.600">
                    Access Expiry Date
                  </FormLabel>
                  {isEditMode ? (
                    <Input
                      type="date"
                      value={endedAt}
                      onChange={(e) => setEndedAt(e.target.value)}
                    />
                  ) : (
                    <Text fontSize="md" color="gray.800">
                      {record.ended_at
                        ? format(new Date(record.ended_at), "MMM dd, yyyy")
                        : "No Expiration (Permanent)"}
                    </Text>
                  )}
                </FormControl>
              </Box>
            </SimpleGrid>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Revoke Confirmation Dialog */}
      <AlertDialog
        isOpen={isOpen}
        leastDestructiveRef={cancelRef}
        onClose={onClose}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Revoke Tab Access
            </AlertDialogHeader>

            <AlertDialogBody>
              Are you sure you want to revoke access to{" "}
              <b>{record.tab_name} ({record.tab_code})</b> for employee{" "}
              <b>{record.employee_name || record.emp_id}</b>?
              <Text fontSize="xs" color="gray.500" mt={2}>
                This tab will immediately be hidden from the employee's sidebar navigation.
              </Text>
            </AlertDialogBody>

            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onClose}>
                Cancel
              </Button>
              <Button
                colorScheme="red"
                onClick={handleRevoke}
                ml={3}
                isLoading={deleting}
              >
                Confirm Revoke
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default TabAccessDetail;
