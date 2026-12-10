import React, { useState, useEffect, useMemo, useRef } from "react";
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
  Select,
  Input,
  Badge,
  Checkbox,
  CheckboxGroup,
  Flex,
  Alert,
  AlertIcon,
  Spinner,
  useToast,
  Stepper,
  Step,
  StepIndicator,
  StepStatus,
  StepIcon,
  StepNumber,
  StepSeparator,
  StepTitle,
  StepDescription,
  useSteps,
  Wrap,
  WrapItem,
  Tag,
  TagLabel,
  TagCloseButton,
  Container,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
} from "@chakra-ui/react";
import {
  FaArrowLeft,
  FaUser,
  FaUsers,
  FaCheck,
  FaUndo,
  FaPlusCircle,
  FaMinusCircle,
  FaSyncAlt,
  FaMagic,
} from "react-icons/fa";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";
import TabAssignmentAccordion from "./TabAssignmentAccordion";

const steps = [
  { title: "Select Mode", description: "Individual or Role" },
  { title: "Select Target", description: "Choose employee or role" },
  { title: "Edit Tabs", description: "Add or remove tabs" },
  { title: "Review & Sync", description: "Save updated access" },
];

const CreateTabAccess = () => {
  const [searchParams] = useSearchParams();
  const preselectedEmpId = searchParams.get("employee_id");

  const { activeStep, setActiveStep } = useSteps({
    index: preselectedEmpId ? 2 : 0,
    count: steps.length,
  });
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;

  const [assignmentMode, setAssignmentMode] = useState("individual");
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [selectedRole, setSelectedRole] = useState("");
  const [selectedRoleEmployees, setSelectedRoleEmployees] = useState([]);
  const [selectedTabs, setSelectedTabs] = useState([]);
  const [assignedTabs, setAssignedTabs] = useState({}); // emp_id -> array of active tab_ids
  const [roleAssignedTabs, setRoleAssignedTabs] = useState(null); // array of active tab_ids for role once loaded
  const [loadingAssignedTabs, setLoadingAssignedTabs] = useState(false);
  const [tabSearch, setTabSearch] = useState("");
  const hydratedKeyRef = useRef("");

  const [employees, setEmployees] = useState([]);
  const [roles, setRoles] = useState([]);
  const [roleEmployees, setRoleEmployees] = useState([]);
  const [tabMaster, setTabMaster] = useState([]);
  const [tabsBySection, setTabsBySection] = useState([]);

  const [loading, setLoading] = useState(false);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [roleEmployeesLoading, setRoleEmployeesLoading] = useState(false);

  const API_BASE_URL =
    import.meta.env.VITE_API_URL || "http://localhost:6100/api";
  const toast = useToast();
  const navigate = useNavigate();

  const fetchEmployees = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/employees`, {
        params: { hospital_id },
      });
      const emps = response.data?.employees || response.data?.data || [];
      setEmployees(emps);

      if (preselectedEmpId) {
        const matched = emps.find(
          (e) => e.employee_id.toString() === preselectedEmpId.toString()
        );
        if (matched) {
          hydratedKeyRef.current = "";
          setSelectedEmployee(matched);
          setAssignmentMode("individual");
          setActiveStep(2);
        }
      }
    } catch (error) {
      console.error("Failed to fetch employees:", error);
    }
  };

  const fetchRoles = async () => {
    try {
      setRolesLoading(true);
      const response = await axios.get(`${API_BASE_URL}/roles`, {
        params: { hospital_id },
      });
      const list = response.data?.roles || response.data?.data || [];
      setRoles(list.filter((role) => role.is_active !== false));
    } catch (error) {
      console.error("Failed to fetch roles:", error);
    } finally {
      setRolesLoading(false);
    }
  };

  const fetchTabMaster = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/tab-master`, {
        params: { hospital_id },
      });
      const tabs = response.data.data || [];
      setTabMaster(tabs);

      const groupedTabs = tabs.reduce((acc, tab) => {
        const sId = tab.section_id || 0;
        if (!acc[sId]) {
          acc[sId] = {
            section_id: sId,
            section_name: tab.section_name || "General",
            section_code: tab.section_code || "GEN",
            display_order: tab.display_order || 0,
            tabs: [],
          };
        }
        acc[sId].tabs.push(tab);
        return acc;
      }, {});
      setTabsBySection(Object.values(groupedTabs));
    } catch (error) {
      console.error("Failed to fetch tab master:", error);
    }
  };

  const fetchEmployeesByRole = async (role) => {
    try {
      setRoleEmployeesLoading(true);
      const response = await axios.get(
        `${API_BASE_URL}/employees/role/${role}`,
        {
          params: { hospital_id },
        },
      );
      if (response.data.employee) {
        setRoleEmployees(response.data.employee);
      }
    } catch (error) {
      console.error("Failed to fetch employees by role:", error);
      setRoleEmployees([]);
    } finally {
      setRoleEmployeesLoading(false);
    }
  };

  // Fetch assigned tabs for an individual employee and pre-populate selectedTabs
  const fetchAssignedTabsForEmployee = async (employeeId) => {
    if (!employeeId) return;

    try {
      setLoadingAssignedTabs(true);
      const response = await axios.get(
        `${API_BASE_URL}/tab-access/employee/${employeeId}`,
      );

      if (response.data.success && response.data.data) {
        const activeTabs = response.data.data
          .filter((assignment) => assignment.is_active)
          .map((assignment) => assignment.tab_id);

        setAssignedTabs((prev) => ({
          ...prev,
          [employeeId]: activeTabs,
        }));

        // Populate selectedTabs with currently active tabs from tabMaster
        if (tabMaster.length > 0) {
          const initialSelected = tabMaster.filter((t) =>
            activeTabs.includes(t.tab_id)
          );
          setSelectedTabs(initialSelected);
        }
      } else {
        setAssignedTabs((prev) => ({
          ...prev,
          [employeeId]: [],
        }));
        setSelectedTabs([]);
      }
    } catch (error) {
      console.error("Failed to fetch assigned tabs:", error);
      setAssignedTabs((prev) => ({
        ...prev,
        [employeeId]: [],
      }));
      setSelectedTabs([]);
    } finally {
      setLoadingAssignedTabs(false);
    }
  };

  // Fetch assigned tabs for a role
  const fetchAssignedTabsForRole = async (roleName) => {
    if (!roleName) return;
    try {
      setLoadingAssignedTabs(true);
      const response = await axios.get(
        `${API_BASE_URL}/tab-access/role/${encodeURIComponent(roleName)}`,
        { params: { hospital_id } }
      );
      if (response.data.success && response.data.data) {
        const tabIds = response.data.data
          .filter((t) => t.is_active)
          .map((t) => t.tab_id);
        setRoleAssignedTabs(tabIds);
      } else {
        setRoleAssignedTabs([]);
      }
    } catch (error) {
      console.error("Failed to fetch assigned tabs for role:", error);
      setRoleAssignedTabs([]);
    } finally {
      setLoadingAssignedTabs(false);
    }
  };

  // Fetch assigned tabs for multiple employees (role-based)
  const fetchAssignedTabsForEmployees = async (employeeIds) => {
    if (!employeeIds || employeeIds.length === 0) return;

    try {
      setLoadingAssignedTabs(true);
      const promises = employeeIds.map(async (employeeId) => {
        try {
          const response = await axios.get(
            `${API_BASE_URL}/tab-access/employee/${employeeId}`,
          );
          if (response.data.success && response.data.data) {
            const activeTabs = response.data.data
              .filter((assignment) => assignment.is_active)
              .map((assignment) => assignment.tab_id);
            return { employeeId, tabs: activeTabs };
          }
        } catch (error) {
          console.error(`Failed to fetch for employee ${employeeId}:`, error);
        }
        return { employeeId, tabs: [] };
      });

      const results = await Promise.all(promises);
      const newAssignedTabs = {};
      results.forEach((result) => {
        newAssignedTabs[result.employeeId] = result.tabs;
      });
      setAssignedTabs(newAssignedTabs);
    } catch (error) {
      console.error("Failed to fetch assigned tabs for multiple employees:", error);
    } finally {
      setLoadingAssignedTabs(false);
    }
  };

  // Hydrate selectedTabs cleanly once tabMaster & target permissions finish loading
  useEffect(() => {
    if (tabMaster.length === 0) return;
    if (assignmentMode === "individual" && selectedEmployee) {
      const empId = selectedEmployee.employee_id;
      if (!Object.prototype.hasOwnProperty.call(assignedTabs, empId)) return;
      const key = `individual:${empId}`;
      if (hydratedKeyRef.current === key) return;
      hydratedKeyRef.current = key;
      const currentAssigned = assignedTabs[empId] || [];
      setSelectedTabs(tabMaster.filter((t) => currentAssigned.includes(t.tab_id)));
    } else if (assignmentMode === "role-based" && selectedRole && roleAssignedTabs !== null) {
      const key = `role:${selectedRole}`;
      if (hydratedKeyRef.current === key) return;
      hydratedKeyRef.current = key;
      setSelectedTabs(tabMaster.filter((t) => roleAssignedTabs.includes(t.tab_id)));
    }
  }, [tabMaster, assignedTabs, roleAssignedTabs, selectedEmployee, selectedRole, assignmentMode]);

  // Apply role default tabs as a quick preset for an individual employee
  const handleApplyRoleDefaults = async () => {
    if (!selectedEmployee?.role) return;
    const primaryRole = selectedEmployee.role.split(",")[0].trim();
    if (!primaryRole) return;
    try {
      const res = await axios.get(
        `${API_BASE_URL}/tab-access/role/${encodeURIComponent(primaryRole)}`,
        { params: { hospital_id } }
      );
      const roleIds = (res.data?.data || [])
        .filter((t) => t.is_active)
        .map((t) => t.tab_id);
      if (roleIds.length === 0) {
        toast({
          title: "No Role Preset Configured",
          description: `Role "${primaryRole}" has no saved role tabs yet. Select tabs below manually.`,
          status: "info",
          duration: 3000,
          isClosable: true,
        });
        return;
      }
      const nextIds = Array.from(
        new Set([...selectedTabs.map((t) => t.tab_id), ...roleIds])
      );
      setSelectedTabs(tabMaster.filter((t) => nextIds.includes(t.tab_id)));
      toast({
        title: "Role Defaults Applied",
        description: `Applied ${roleIds.length} tabs from role "${primaryRole}".`,
        status: "success",
        duration: 2500,
        isClosable: true,
      });
    } catch (err) {
      toast({
        title: "Could not load role defaults",
        description: err.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Get currently saved tabs for current target (employee or role)
  const getAlreadyAssignedTabs = () => {
    if (assignmentMode === "individual") {
      if (!selectedEmployee) return [];
      return assignedTabs[selectedEmployee.employee_id] || [];
    } else {
      if (Array.isArray(roleAssignedTabs) && roleAssignedTabs.length > 0) {
        return roleAssignedTabs;
      }
      const employeeIds = selectedRoleEmployees.map((emp) => emp.employee_id);
      if (employeeIds.length === 0) return [];
      const allAssignedTabs = new Set();
      employeeIds.forEach((id) => {
        const tabs = assignedTabs[id] || [];
        tabs.forEach((tabId) => allAssignedTabs.add(tabId));
      });
      return Array.from(allAssignedTabs);
    }
  };

  const filteredTabsBySection = useMemo(() => {
    const q = tabSearch.trim().toLowerCase();
    if (!q) return tabsBySection;
    return tabsBySection
      .map((sec) => ({
        ...sec,
        tabs: (sec.tabs || []).filter(
          (t) =>
            (t.tab_name || "").toLowerCase().includes(q) ||
            (t.tab_code || "").toLowerCase().includes(q) ||
            (t.tab_routes || "").toLowerCase().includes(q) ||
            (sec.section_name || "").toLowerCase().includes(q)
        ),
      }))
      .filter((sec) => sec.tabs.length > 0);
  }, [tabsBySection, tabSearch]);

  const isTabAlreadyAssigned = (tabId) => {
    const list = getAlreadyAssignedTabs();
    return list.includes(tabId);
  };

  const isTabAssignedToAllEmployees = (tabId) => {
    if (assignmentMode === "individual") {
      if (!selectedEmployee) return false;
      const employeeTabs = assignedTabs[selectedEmployee.employee_id] || [];
      return employeeTabs.includes(tabId);
    } else {
      const employeeIds = selectedRoleEmployees.map((emp) => emp.employee_id);
      if (employeeIds.length === 0) return false;
      return employeeIds.every((id) => {
        const employeeTabs = assignedTabs[id] || [];
        return employeeTabs.includes(tabId);
      });
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchRoles();
    fetchTabMaster();
  }, []);

  useEffect(() => {
    hydratedKeyRef.current = "";
    if (selectedRole) {
      setRoleAssignedTabs(null);
      fetchEmployeesByRole(selectedRole);
      fetchAssignedTabsForRole(selectedRole);
    } else {
      setRoleEmployees([]);
      setRoleAssignedTabs(null);
    }
  }, [selectedRole]);

  useEffect(() => {
    if (assignmentMode === "individual" && selectedEmployee) {
      fetchAssignedTabsForEmployee(selectedEmployee.employee_id);
    }
  }, [selectedEmployee, assignmentMode]);

  useEffect(() => {
    if (assignmentMode === "role-based" && selectedRoleEmployees.length > 0) {
      const employeeIds = selectedRoleEmployees.map((emp) => emp.employee_id);
      fetchAssignedTabsForEmployees(employeeIds);
    }
  }, [selectedRoleEmployees, assignmentMode]);

  const handleModeSelect = (mode) => {
    hydratedKeyRef.current = "";
    setAssignmentMode(mode);
    setActiveStep(1);
    setSelectedEmployee(null);
    setSelectedRole("");
    setSelectedRoleEmployees([]);
    setSelectedTabs([]);
    setAssignedTabs({});
    setRoleAssignedTabs(null);
  };

  const handleEmployeeSelect = (employeeId) => {
    hydratedKeyRef.current = "";
    const employee = employees.find(
      (emp) => emp.employee_id.toString() === employeeId,
    );
    setSelectedEmployee(employee);
    if (!employee) {
      setSelectedTabs([]);
    }
  };

  const handleRoleEmployeeSelect = (employeeIds) => {
    const selectedEmps = roleEmployees.filter((emp) =>
      employeeIds.includes(emp.employee_id.toString()),
    );
    setSelectedRoleEmployees(selectedEmps);
  };

  const handleTabSelect = (tabIds) => {
    const selectedTabsData = tabMaster.filter((tab) =>
      tabIds.includes(tab.tab_id.toString()),
    );
    setSelectedTabs(selectedTabsData);
  };

  const removeTab = (tabId) => {
    const updatedTabs = selectedTabs.filter(
      (tab) => tab.tab_id.toString() !== tabId.toString(),
    );
    setSelectedTabs(updatedTabs);
  };

  const selectAllEmployees = () => {
    setSelectedRoleEmployees([...roleEmployees]);
  };

  const clearAllEmployees = () => {
    setSelectedRoleEmployees([]);
  };

  const selectAllTabs = () => {
    setSelectedTabs([...tabMaster]);
  };

  const clearAllTabs = () => {
    setSelectedTabs([]);
  };

  const resetToAssigned = () => {
    const currentlyAssigned = getAlreadyAssignedTabs();
    const originalTabs = tabMaster.filter((t) => currentlyAssigned.includes(t.tab_id));
    setSelectedTabs(originalTabs);
  };

  // Compute diffs
  const originallyAssignedIds = getAlreadyAssignedTabs();
  const selectedTabIds = selectedTabs.map((t) => t.tab_id);

  const tabsToAdd = selectedTabs.filter(
    (t) => !originallyAssignedIds.includes(t.tab_id)
  );
  const tabsToKeep = selectedTabs.filter((t) =>
    originallyAssignedIds.includes(t.tab_id)
  );
  const tabsToRemove = tabMaster.filter(
    (t) => originallyAssignedIds.includes(t.tab_id) && !selectedTabIds.includes(t.tab_id)
  );

  const handleSubmit = async () => {
    try {
      setLoading(true);

      if (assignmentMode === "individual") {
        if (!selectedEmployee) {
          toast({
            title: "Validation Error",
            description: "Please select an employee",
            status: "error",
            duration: 3000,
            isClosable: true,
          });
          return;
        }

        const desiredTabIds = selectedTabs.map((t) => t.tab_id);

        // Call the sync endpoint
        const syncResponse = await axios.put(
          `${API_BASE_URL}/tab-access/employee/${selectedEmployee.employee_id}/sync`,
          { tab_ids: desiredTabIds }
        );

        if (syncResponse.data.success) {
          toast({
            title: "Tab Access Synchronized",
            description: `Successfully updated tabs for ${selectedEmployee.first_name} ${selectedEmployee.last_name}: ${tabsToAdd.length} added, ${tabsToRemove.length} removed, ${tabsToKeep.length} maintained.`,
            status: "success",
            duration: 5000,
            isClosable: true,
          });
          navigate("/tab-access");
        }
      } else {
        // Role-based synchronization
        if (!selectedRole) {
          toast({
            title: "Validation Error",
            description: "Please select a role",
            status: "error",
            duration: 3000,
            isClosable: true,
          });
          return;
        }

        const desiredTabIds = selectedTabs.map((t) => t.tab_id);

        // Sync role defaults in role_tab_access
        await axios.put(
          `${API_BASE_URL}/tab-access/role/${selectedRole}/sync`,
          {
            tab_ids: desiredTabIds,
            hospital_id: hospital_id || 1,
          }
        );

        // If specific employees were chosen, also sync each employee's direct overrides
        if (selectedRoleEmployees.length > 0) {
          await Promise.all(
            selectedRoleEmployees.map((emp) =>
              axios.put(
                `${API_BASE_URL}/tab-access/employee/${emp.employee_id}/sync`,
                { tab_ids: desiredTabIds }
              )
            )
          );
        }

        toast({
          title: "Role Permissions Synchronized",
          description: `Role "${selectedRole}" tabs updated successfully. ${desiredTabIds.length} tabs active.`,
          status: "success",
          duration: 5000,
          isClosable: true,
        });
        navigate("/tab-access");
      }
    } catch (error) {
      console.error("Error submitting tab access:", error);
      toast({
        title: "Synchronization Error",
        description: error.response?.data?.message || "Failed to sync tab access",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const canProceedFromStep1 = () => {
    if (assignmentMode === "individual") {
      return !!selectedEmployee;
    } else {
      return !!selectedRole;
    }
  };

  const canProceedFromStep2 = () => {
    return true; // Users are allowed to have 0 tabs if revoking all tabs
  };

  const renderStepContent = () => {
    switch (activeStep) {
      case 0:
        return (
          <VStack spacing={6} align="stretch">
            <Text fontSize="lg" fontWeight="medium" textAlign="center" mb={4}>
              How would you like to assign or edit tab access?
            </Text>

            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
              <Card
                border="2px"
                borderColor={
                  assignmentMode === "individual" ? "blue.500" : "gray.200"
                }
                cursor="pointer"
                onClick={() => handleModeSelect("individual")}
                _hover={{ borderColor: "blue.300" }}
              >
                <CardBody textAlign="center" py={8}>
                  <FaUser size={48} color="#3182CE" style={{ margin: "0 auto" }} />
                  <Heading size="md" mt={4} mb={2}>
                    Individual Employee
                  </Heading>
                  <Text color="gray.600">
                    Assign, edit, add, or revoke tabs for a specific employee
                  </Text>
                </CardBody>
              </Card>

              <Card
                border="2px"
                borderColor={
                  assignmentMode === "role-based" ? "blue.500" : "gray.200"
                }
                cursor="pointer"
                onClick={() => handleModeSelect("role-based")}
                _hover={{ borderColor: "blue.300" }}
              >
                <CardBody textAlign="center" py={8}>
                  <FaUsers size={48} color="#3182CE" style={{ margin: "0 auto" }} />
                  <Heading size="md" mt={4} mb={2}>
                    Role-Based Access
                  </Heading>
                  <Text color="gray.600">
                    Configure and synchronize standard tab access across a role
                  </Text>
                </CardBody>
              </Card>
            </SimpleGrid>
          </VStack>
        );

      case 1:
        return assignmentMode === "individual" ? (
          <VStack spacing={6} align="stretch">
            <Text fontSize="lg" fontWeight="medium">
              Select Employee to Manage Tab Access
            </Text>

            <FormControl>
              <Select
                value={selectedEmployee?.employee_id || ""}
                onChange={(e) => handleEmployeeSelect(e.target.value)}
                placeholder="Choose an employee"
                size="lg"
              >
                <option value="">-- Select an Employee --</option>
                {employees.map((emp) => (
                  <option key={emp.employee_id} value={emp.employee_id}>
                    {emp.first_name} {emp.last_name} - {emp.designation} ({emp.department || "No Dept"})
                  </option>
                ))}
              </Select>
            </FormControl>

            {selectedEmployee && (
              <Card bg="blue.50" border="1px solid" borderColor="blue.200">
                <CardBody>
                  <Flex align="center">
                    <Box flex="1">
                      <Text fontWeight="bold" fontSize="lg">
                        {selectedEmployee.first_name} {selectedEmployee.last_name}
                      </Text>
                      <Text fontSize="sm" color="gray.600">
                        {selectedEmployee.designation} • {selectedEmployee.department}
                      </Text>
                      <Text fontSize="sm" color="gray.600">
                        {selectedEmployee.email_id} • {selectedEmployee.phone_number}
                      </Text>
                      {loadingAssignedTabs ? (
                        <HStack mt={2}>
                          <Spinner size="xs" />
                          <Text fontSize="xs" color="blue.600">
                            Loading currently assigned tabs...
                          </Text>
                        </HStack>
                      ) : (
                        <Text fontSize="xs" color="blue.700" fontWeight="semibold" mt={2}>
                          Currently has {assignedTabs[selectedEmployee.employee_id]?.length || 0} tabs assigned in database.
                        </Text>
                      )}
                    </Box>
                    <Badge colorScheme="blue" fontSize="md" px={3} py={1}>
                      ID: {selectedEmployee.employee_id}
                    </Badge>
                  </Flex>
                </CardBody>
              </Card>
            )}

            {selectedEmployee && (
              <Alert status="success" variant="left-accent">
                <AlertIcon />
                Employee selected. Click "Continue" to view, add, or remove their tabs.
              </Alert>
            )}
          </VStack>
        ) : (
          <VStack spacing={6} align="stretch">
            <Text fontSize="lg" fontWeight="medium">
              Select Role to Configure Permissions
            </Text>

            <FormControl>
              <FormLabel>Role</FormLabel>
              <Select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                placeholder="Choose a role"
                size="lg"
                isLoading={rolesLoading}
              >
                <option value="">-- Select a Role --</option>
                {roles.map((role) => (
                  <option key={role.rid} value={role.role}>
                    {role.role}
                  </option>
                ))}
              </Select>
            </FormControl>

            {selectedRole && (
              <>
                <HStack justify="space-between" align="center" mt={2}>
                  <Text fontWeight="medium">
                    Optionally select specific employees to synchronize immediately:
                  </Text>
                  <HStack spacing={2}>
                    <Button
                      size="sm"
                      onClick={selectAllEmployees}
                      colorScheme="blue"
                      variant="outline"
                    >
                      Select All
                    </Button>
                    <Button
                      size="sm"
                      onClick={clearAllEmployees}
                      variant="outline"
                    >
                      Clear
                    </Button>
                  </HStack>
                </HStack>

                {roleEmployeesLoading ? (
                  <Flex justify="center" py={4}>
                    <Spinner size="md" color="blue.500" />
                    <Text ml={3}>Loading role employees...</Text>
                  </Flex>
                ) : roleEmployees.length > 0 ? (
                  <CheckboxGroup
                    value={selectedRoleEmployees.map((emp) =>
                      emp.employee_id.toString(),
                    )}
                    onChange={handleRoleEmployeeSelect}
                  >
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                      {roleEmployees.map((employee) => (
                        <Card key={employee.employee_id} variant="outline" size="sm">
                          <CardBody py={2}>
                            <Checkbox value={employee.employee_id.toString()}>
                              <VStack align="start" spacing={0} ml={2}>
                                <Text fontSize="sm" fontWeight="medium">
                                  {employee.first_name} {employee.last_name}
                                </Text>
                                <Text fontSize="xs" color="gray.600">
                                  {employee.designation} • ID: {employee.employee_id}
                                </Text>
                              </VStack>
                            </Checkbox>
                          </CardBody>
                        </Card>
                      ))}
                    </SimpleGrid>
                  </CheckboxGroup>
                ) : (
                  <Alert status="info">
                    <AlertIcon />
                    No employees currently assigned to role "{selectedRole}". Role default tabs will still be updated.
                  </Alert>
                )}
              </>
            )}
          </VStack>
        );

      case 2:
        return (
          <VStack spacing={5} align="stretch">
            {/* Target Header Summary */}
            <Flex
              bg="gray.50"
              p={4}
              borderRadius="md"
              border="1px solid"
              borderColor="gray.200"
              align="center"
              justify="space-between"
              wrap="wrap"
              gap={3}
            >
              <Box>
                <Text fontSize="xs" color="gray.500" textTransform="uppercase" fontWeight="bold">
                  Managing Access For
                </Text>
                <Heading size="sm" color="blue.700">
                  {assignmentMode === "individual"
                    ? `${selectedEmployee?.first_name} ${selectedEmployee?.last_name} (${selectedEmployee?.designation})`
                    : `Role: ${selectedRole} (${selectedRoleEmployees.length} employees selected)`}
                </Heading>
              </Box>

              <HStack spacing={2} wrap="wrap">
                {assignmentMode === "individual" && selectedEmployee?.role && (
                  <Button
                    size="sm"
                    leftIcon={<FaMagic />}
                    variant="outline"
                    colorScheme="purple"
                    onClick={handleApplyRoleDefaults}
                    isDisabled={loadingAssignedTabs}
                  >
                    Apply {selectedEmployee.role.split(",")[0].trim()} Defaults
                  </Button>
                )}
                <Button
                  size="sm"
                  leftIcon={<FaUndo />}
                  variant="outline"
                  colorScheme="gray"
                  onClick={resetToAssigned}
                  isDisabled={loadingAssignedTabs}
                >
                  Reset to Current
                </Button>
                <Button
                  size="sm"
                  colorScheme="blue"
                  variant="outline"
                  onClick={selectAllTabs}
                  isDisabled={loadingAssignedTabs}
                >
                  Select All ({tabMaster.length})
                </Button>
                <Button
                  size="sm"
                  colorScheme="red"
                  variant="outline"
                  onClick={clearAllTabs}
                  isDisabled={loadingAssignedTabs}
                >
                  Clear All
                </Button>
                <Button
                  size="sm"
                  leftIcon={<FaSyncAlt />}
                  colorScheme="green"
                  onClick={handleSubmit}
                  isLoading={loading}
                  isDisabled={loadingAssignedTabs}
                >
                  Save Access Now ({selectedTabs.length})
                </Button>
              </HStack>
            </Flex>

            {/* Change Metrics Banner */}
            <SimpleGrid columns={{ base: 2, md: 5 }} spacing={3}>
              <Card bg="gray.50" border="1px solid" borderColor="gray.200" p={3}>
                <Stat size="sm">
                  <StatLabel fontSize="xs">Originally Assigned</StatLabel>
                  <StatNumber fontSize="xl" color="gray.700">
                    {originallyAssignedIds.length}
                  </StatNumber>
                  <StatHelpText fontSize="10px">In database</StatHelpText>
                </Stat>
              </Card>

              <Card bg="green.50" border="1px solid" borderColor="green.200" p={3}>
                <Stat size="sm">
                  <StatLabel fontSize="xs" color="green.700">Maintained</StatLabel>
                  <StatNumber fontSize="xl" color="green.700">
                    {tabsToKeep.length}
                  </StatNumber>
                  <StatHelpText fontSize="10px" color="green.600">Kept active</StatHelpText>
                </Stat>
              </Card>

              <Card bg="blue.50" border="1px solid" borderColor="blue.200" p={3}>
                <Stat size="sm">
                  <StatLabel fontSize="xs" color="blue.700">+ To Add</StatLabel>
                  <StatNumber fontSize="xl" color="blue.700">
                    +{tabsToAdd.length}
                  </StatNumber>
                  <StatHelpText fontSize="10px" color="blue.600">Newly checked</StatHelpText>
                </Stat>
              </Card>

              <Card bg="red.50" border="1px solid" borderColor="red.200" p={3}>
                <Stat size="sm">
                  <StatLabel fontSize="xs" color="red.700">- To Remove</StatLabel>
                  <StatNumber fontSize="xl" color="red.700">
                    -{tabsToRemove.length}
                  </StatNumber>
                  <StatHelpText fontSize="10px" color="red.600">Unchecked</StatHelpText>
                </Stat>
              </Card>

              <Card bg="purple.50" border="1px solid" borderColor="purple.200" p={3}>
                <Stat size="sm">
                  <StatLabel fontSize="xs" color="purple.700">Total Active</StatLabel>
                  <StatNumber fontSize="xl" color="purple.700">
                    {selectedTabs.length}
                  </StatNumber>
                  <StatHelpText fontSize="10px" color="purple.600">After sync</StatHelpText>
                </Stat>
              </Card>
            </SimpleGrid>

            {/* Quick-Removal Chips for Selected Tabs */}
            {selectedTabs.length > 0 && (
              <Box bg="white" p={3} borderRadius="md" border="1px solid" borderColor="gray.200">
                <Text fontSize="xs" fontWeight="bold" color="gray.600" mb={2}>
                  SELECTED TABS ({selectedTabs.length}) — Click 'x' on any chip to remove:
                </Text>
                <Wrap spacing={2} maxH="130px" overflowY="auto">
                  {selectedTabs.map((tab) => {
                    const isNew = !originallyAssignedIds.includes(tab.tab_id);
                    return (
                      <WrapItem key={tab.tab_id}>
                        <Tag
                          size="sm"
                          colorScheme={isNew ? "blue" : "green"}
                          borderRadius="full"
                          variant="solid"
                        >
                          <TagLabel>
                            {tab.tab_name} ({tab.tab_code}) {isNew ? "+New" : ""}
                          </TagLabel>
                          <TagCloseButton onClick={() => removeTab(tab.tab_id.toString())} />
                        </Tag>
                      </WrapItem>
                    );
                  })}
                </Wrap>
              </Box>
            )}

            {/* Search + Tabs Accordion */}
            <Flex justify="space-between" align="center" gap={3} wrap="wrap">
              <Text fontSize="sm" color="gray.600">
                Check boxes to grant tab access. Uncheck boxes to revoke tab access:
              </Text>
              <Input
                value={tabSearch}
                onChange={(e) => setTabSearch(e.target.value)}
                placeholder="Search tabs, codes, routes, or category..."
                maxW={{ base: "100%", md: "320px" }}
                size="sm"
                bg="white"
                borderRadius="full"
              />
            </Flex>

            {loadingAssignedTabs ? (
              <Flex justify="center" py={8}>
                <Spinner size="lg" color="blue.500" />
                <Text ml={3}>Loading tab permissions...</Text>
              </Flex>
            ) : (
              <TabAssignmentAccordion
                tabsBySection={filteredTabsBySection}
                selectedTabs={selectedTabs}
                handleTabSelect={handleTabSelect}
                assignmentMode={assignmentMode}
                isTabAlreadyAssigned={isTabAlreadyAssigned}
                isTabAssignedToAllEmployees={isTabAssignedToAllEmployees}
              />
            )}
          </VStack>
        );

      case 3:
        return (
          <VStack spacing={6} align="stretch">
            <Heading size="md" color="gray.800">
              Review Changes & Confirm Synchronization
            </Heading>

            <Alert status="info" borderRadius="md">
              <AlertIcon />
              Review the additions and removals below. Clicking <b>Synchronize Tab Access</b> will immediately update permissions in the database.
            </Alert>

            {/* Target Card */}
            <Card variant="outline" bg="blue.50" borderColor="blue.200">
              <CardBody py={4}>
                <Flex align="center" justify="space-between" wrap="wrap" gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="blue.700" textTransform="uppercase">
                      Target
                    </Text>
                    <Text fontSize="md" fontWeight="bold" color="blue.900">
                      {assignmentMode === "individual"
                        ? `${selectedEmployee?.first_name} ${selectedEmployee?.last_name}`
                        : `Role: ${selectedRole}`}
                    </Text>
                    <Text fontSize="xs" color="gray.600">
                      {assignmentMode === "individual"
                        ? `Designation: ${selectedEmployee?.designation || "Staff"} | Dept: ${selectedEmployee?.department || "General"}`
                        : `Synchronizing across ${selectedRoleEmployees.length} selected employees`}
                    </Text>
                  </Box>
                  <HStack spacing={4}>
                    <Badge colorScheme="green" fontSize="sm" px={3} py={1} borderRadius="full">
                      +{tabsToAdd.length} Adding
                    </Badge>
                    <Badge colorScheme="red" fontSize="sm" px={3} py={1} borderRadius="full">
                      -{tabsToRemove.length} Removing
                    </Badge>
                    <Badge colorScheme="purple" fontSize="sm" px={3} py={1} borderRadius="full">
                      {selectedTabs.length} Total
                    </Badge>
                  </HStack>
                </Flex>
              </CardBody>
            </Card>

            {/* Detailed Changes View */}
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
              {/* Tabs being Added */}
              <Card variant="outline" borderColor="blue.300" bg="blue.50">
                <CardHeader pb={2}>
                  <HStack>
                    <FaPlusCircle color="#3182CE" />
                    <Heading size="sm" color="blue.800">
                      Tabs to Add ({tabsToAdd.length})
                    </Heading>
                  </HStack>
                </CardHeader>
                <CardBody pt={2} maxH="250px" overflowY="auto">
                  {tabsToAdd.length === 0 ? (
                    <Text fontSize="xs" color="gray.500">No new tabs being added</Text>
                  ) : (
                    <VStack align="stretch" spacing={1}>
                      {tabsToAdd.map((tab) => (
                        <Box key={tab.tab_id} p={1.5} bg="white" borderRadius="md" border="1px solid" borderColor="blue.200">
                          <Text fontSize="xs" fontWeight="semibold" color="blue.700">
                            + {tab.tab_name}
                          </Text>
                          <Text fontSize="10px" color="gray.500">
                            Code: {tab.tab_code} | Route: {tab.tab_routes}
                          </Text>
                        </Box>
                      ))}
                    </VStack>
                  )}
                </CardBody>
              </Card>

              {/* Tabs being Removed */}
              <Card variant="outline" borderColor="red.300" bg="red.50">
                <CardHeader pb={2}>
                  <HStack>
                    <FaMinusCircle color="#E53E3E" />
                    <Heading size="sm" color="red.800">
                      Tabs to Remove ({tabsToRemove.length})
                    </Heading>
                  </HStack>
                </CardHeader>
                <CardBody pt={2} maxH="250px" overflowY="auto">
                  {tabsToRemove.length === 0 ? (
                    <Text fontSize="xs" color="gray.500">No tabs being removed</Text>
                  ) : (
                    <VStack align="stretch" spacing={1}>
                      {tabsToRemove.map((tab) => (
                        <Box key={tab.tab_id} p={1.5} bg="white" borderRadius="md" border="1px solid" borderColor="red.200">
                          <Text fontSize="xs" fontWeight="semibold" color="red.700" textDecoration="line-through">
                            - {tab.tab_name}
                          </Text>
                          <Text fontSize="10px" color="gray.500">
                            Code: {tab.tab_code} | Route: {tab.tab_routes}
                          </Text>
                        </Box>
                      ))}
                    </VStack>
                  )}
                </CardBody>
              </Card>

              {/* Tabs Retained */}
              <Card variant="outline" borderColor="green.300" bg="green.50">
                <CardHeader pb={2}>
                  <HStack>
                    <FaCheck color="#38A169" />
                    <Heading size="sm" color="green.800">
                      Tabs Maintained ({tabsToKeep.length})
                    </Heading>
                  </HStack>
                </CardHeader>
                <CardBody pt={2} maxH="250px" overflowY="auto">
                  {tabsToKeep.length === 0 ? (
                    <Text fontSize="xs" color="gray.500">No previous tabs kept</Text>
                  ) : (
                    <VStack align="stretch" spacing={1}>
                      {tabsToKeep.map((tab) => (
                        <Box key={tab.tab_id} p={1.5} bg="white" borderRadius="md" border="1px solid" borderColor="green.200">
                          <Text fontSize="xs" fontWeight="semibold" color="green.800">
                            ✓ {tab.tab_name}
                          </Text>
                          <Text fontSize="10px" color="gray.500">
                            Code: {tab.tab_code}
                          </Text>
                        </Box>
                      ))}
                    </VStack>
                  )}
                </CardBody>
              </Card>
            </SimpleGrid>
          </VStack>
        );

      default:
        return null;
    }
  };

  return (
    <Container maxW="container.xl" p={4}>
      <Card mb={6}>
        <CardHeader>
          <Flex align="center">
            <Button
              as={RouterLink}
              to="/tab-access"
              leftIcon={<FaArrowLeft />}
              variant="ghost"
              mr={4}
            >
              Back to List
            </Button>
            <Box>
              <Heading size="lg">Manage & Synchronize Tab Access</Heading>
              <Text fontSize="xs" color="gray.500">
                Assign new tabs, add more tabs to existing access, or revoke tab permissions
              </Text>
            </Box>
          </Flex>
        </CardHeader>
        <CardBody>
          {/* Stepper */}
          <Stepper index={activeStep} mb={8} size="lg">
            {steps.map((step, index) => (
              <Step key={index} onClick={() => setActiveStep(index)} style={{ cursor: "pointer" }}>
                <StepIndicator>
                  <StepStatus
                    complete={<StepIcon />}
                    incomplete={<StepNumber />}
                    active={<StepNumber />}
                  />
                </StepIndicator>

                <Box flexShrink="0">
                  <StepTitle>{step.title}</StepTitle>
                  <StepDescription>{step.description}</StepDescription>
                </Box>

                <StepSeparator />
              </Step>
            ))}
          </Stepper>

          {/* Step Content */}
          <Box minH="400px">{renderStepContent()}</Box>

          {/* Navigation Buttons */}
          <Flex
            justify="space-between"
            mt={8}
            pt={4}
            borderTop="1px solid"
            borderColor="gray.200"
          >
            <Button
              onClick={() => setActiveStep(activeStep - 1)}
              variant="outline"
              isDisabled={activeStep === 0}
              leftIcon={<FaArrowLeft />}
            >
              Back
            </Button>

            {activeStep < steps.length - 1 ? (
              <Button
                onClick={() => setActiveStep(activeStep + 1)}
                colorScheme="blue"
                isDisabled={
                  (activeStep === 1 && !canProceedFromStep1()) ||
                  (activeStep === 2 && !canProceedFromStep2())
                }
                rightIcon={<FaCheck />}
                isLoading={loadingAssignedTabs && activeStep === 2}
                loadingText="Loading..."
              >
                Continue
              </Button>
            ) : (
              <Button
                leftIcon={<FaSyncAlt />}
                colorScheme="green"
                onClick={handleSubmit}
                isLoading={loading}
                loadingText="Synchronizing Tab Access..."
                size="lg"
                px={8}
              >
                Synchronize Tab Access ({selectedTabs.length} Tabs)
              </Button>
            )}
          </Flex>
        </CardBody>
      </Card>
    </Container>
  );
};

export default CreateTabAccess;
