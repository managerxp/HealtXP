// components/EmployeeFilter.jsx
import React, { useState, useEffect } from "react";
import {
  Box,
  VStack,
  HStack,
  Input,
  Select,
  Checkbox,
  Button,
  Text,
  Badge,
  SimpleGrid,
  InputGroup,
  InputLeftElement,
  Flex,
  useDisclosure,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  IconButton,
  Heading,
} from "@chakra-ui/react";
import { SearchIcon, CloseIcon } from "@chakra-ui/icons";
import { CiFilter } from "react-icons/ci";
import axios from "axios";
import { doctorAPI, employeeAPI } from "../../../../utils/api";
import { useAuth } from "../../../../context/AuthContext";
// import { getEmployees } from "../api/employeeApi";

const EmployeeFilter = ({ selectedEmployees, onSelectionChange }) => {
  const {user} = useAuth();
  const hospital_id = user?.hospital_id;
  const [employees, setEmployees] = useState([]);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const [filters, setFilters] = useState({
    search: "",
    role: "",
    specialization: "",
  });
  const [loading, setLoading] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [employees, filters]);

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const response = await employeeAPI.getDoctorsFromEmployees(hospital_id);
      setEmployees(response.data.doctors);
    } catch (error) {
      console.error("Error fetching employees:", error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...employees];

    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      filtered = filtered.filter(
        (emp) =>
          emp.first_name.toLowerCase().includes(searchTerm) ||
          emp.last_name.toLowerCase().includes(searchTerm),
        // emp.email.toLowerCase().includes(searchTerm),
      );
    }

    if (filters.role) {
      filtered = filtered.filter((emp) => emp.role === filters.role);
    }

    if (filters.specialization) {
      filtered = filtered.filter(
        (emp) => emp.specialization === filters.specialization,
      );
    }

    setFilteredEmployees(filtered);
  };

  const handleEmployeeToggle = (employee) => {
    const isSelected = selectedEmployees.some(
      (emp) => emp.employee_id === employee.employee_id,
    );

    if (isSelected) {
      onSelectionChange(
        selectedEmployees.filter(
          (emp) => emp.employee_id !== employee.employee_id,
        ),
      );
    } else {
      onSelectionChange([...selectedEmployees, employee]);
    }
  };

  const handleSelectAll = () => {
    if (selectedEmployees.length === filteredEmployees.length) {
      onSelectionChange([]);
    } else {
      onSelectionChange([...filteredEmployees]);
    }
  };

  // Get unique roles and specializations
  const roles = [...new Set(employees.map((emp) => emp.role))];
  const specializations = [
    ...new Set(employees.map((emp) => emp.specialization).filter(Boolean)),
  ];

  return (
    <Box>
      <VStack spacing={4} align="stretch">
        <HStack justify="space-between">
          <Heading size="md">Select Employees</Heading>
          <HStack>
            <Badge colorScheme="blue" fontSize="md" px={3} py={1}>
              {selectedEmployees.length} selected
            </Badge>
            <IconButton
              aria-label="Filter employees"
              icon={<CiFilter />}
              onClick={onOpen}
              variant="outline"
              display={{ base: "flex", md: "none" }}
            />
          </HStack>
        </HStack>

        {/* Filter Drawer for Mobile */}
        <Drawer placement="right" onClose={onClose} isOpen={isOpen}>
          <DrawerOverlay />
          <DrawerContent>
            <DrawerHeader borderBottomWidth="1px">
              Filter Employees
            </DrawerHeader>
            <DrawerBody>
              <VStack spacing={4} mt={4}>
                <Select
                  placeholder="Filter by Specialization"
                  value={filters.specialization}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      specialization: e.target.value,
                    })
                  }
                >
                  {specializations.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                </Select>

                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="gray.300" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search employees..."
                    value={filters.search}
                    onChange={(e) =>
                      setFilters({ ...filters, search: e.target.value })
                    }
                  />
                </InputGroup>

                {/* <Select
                  placeholder="Filter by Role"
                  value={filters.role}
                  onChange={(e) =>
                    setFilters({ ...filters, role: e.target.value })
                  }
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </Select> */}

                <Button
                  colorScheme="red"
                  variant="ghost"
                  onClick={() =>
                    setFilters({ search: "", role: "", specialization: "" })
                  }
                  leftIcon={<CloseIcon />}
                  width="full"
                >
                  Clear Filters
                </Button>
              </VStack>
            </DrawerBody>
          </DrawerContent>
        </Drawer>

        {/* Desktop Filters */}
        <Box display={{ base: "none", md: "block" }}>
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
            <Select
              placeholder="Filter by Specialization"
              value={filters.specialization}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  specialization: e.target.value,
                })
              }
            >
              {specializations.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </Select>

            <InputGroup>
              <InputLeftElement pointerEvents="none">
                <SearchIcon color="gray.300" />
              </InputLeftElement>
              <Input
              variant={"outline"}
                placeholder="Search employees..."
                value={filters.search}
                onChange={(e) =>
                  setFilters({ ...filters, search: e.target.value })
                }
              />
            </InputGroup>

            <Button
            mt={1}
              size="sm"
              variant="outline"
              onClick={() =>
                setFilters({ search: "", role: "", specialization: "" })
              }
              leftIcon={<CloseIcon />}
            >
              Clear Filters
            </Button>

            {/* <Select
              placeholder="Filter by Role"
              value={filters.role}
              onChange={(e) => setFilters({ ...filters, role: e.target.value })}
            >
              {roles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </Select> */}
          </SimpleGrid>
        </Box>

        {/* Employee Selection */}
        <Box
          borderWidth={1}
          borderRadius="lg"
          p={4}
          maxH="400px"
          overflowY="auto"
        >
          {loading ? (
            <Text textAlign="center">Loading employees...</Text>
          ) : filteredEmployees.length === 0 ? (
            <Text textAlign="center" color="gray.500">
              No employees found
            </Text>
          ) : (
            <VStack align="stretch" spacing={2}>
              {selectedEmployees.length === 0 && (
                <HStack
                  justify="space-between"
                  p={2}
                  bg="gray.50"
                  borderRadius="md"
                >
                  <Text fontWeight="medium">
                    {filteredEmployees.length} employees found
                  </Text>
                  {/* <Button size="sm" variant="link" onClick={handleSelectAll}>
                  {selectedEmployees.length === filteredEmployees.length
                    ? "Deselect All"
                    : "Select All"}
                </Button> */}
                </HStack>
              )}

              {selectedEmployees.length === 0 &&
                filteredEmployees.map((employee) => (
                  <HStack
                    key={employee.employee_id}
                    p={3}
                    borderWidth={1}
                    borderRadius="md"
                    justify="space-between"
                    cursor="pointer"
                    _hover={{ bg: "gray.50" }}
                    onClick={() => handleEmployeeToggle(employee)}
                  >
                    <VStack align="start" spacing={1}>
                      <Text fontWeight="medium">
                        {employee.first_name} {employee.last_name}
                      </Text>
                      <HStack spacing={3}>
                        <Badge colorScheme="blue">{employee.role}</Badge>
                        {employee.specialization && (
                          <Badge colorScheme="green">
                            {employee.specialization}
                          </Badge>
                        )}
                      </HStack>
                    </VStack>
                    <Checkbox
                      isChecked={selectedEmployees.some(
                        (emp) => emp.employee_id === employee.employee_id,
                      )}
                      onChange={(e) => e.stopPropagation()}
                    />
                  </HStack>
                ))}

              {selectedEmployees.length > 0 && (
                <VStack align="start" spacing={1}>
                  <Text fontWeight="medium">
                    {selectedEmployees[0].first_name}{" "}
                    {selectedEmployees[0].last_name}
                  </Text>
                  <HStack spacing={3}>
                    <Badge colorScheme="blue">
                      {selectedEmployees[0].role}
                    </Badge>
                    {selectedEmployees[0].specialization && (
                      <Badge colorScheme="green">
                        {selectedEmployees[0].specialization}
                      </Badge>
                    )}
                  </HStack>
                </VStack>
              )}
            </VStack>
          )}
        </Box>

        {/* Selected Employees Preview */}
        {selectedEmployees.length > 0 && (
          <Box>
            <Text fontWeight="medium" mb={2}>
              Selected Employees:
            </Text>
            <Flex flexWrap="wrap" gap={2}>
              {selectedEmployees.map((employee) => (
                <Badge
                  key={employee.employee_id}
                  colorScheme="green"
                  px={3}
                  py={2}
                  borderRadius="full"
                  display="flex"
                  alignItems="center"
                  gap={2}
                >
                  {employee.first_name} {employee.last_name}
                  <CloseIcon
                    boxSize={2.5}
                    cursor="pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEmployeeToggle(employee);
                    }}
                  />
                </Badge>
              ))}
            </Flex>
          </Box>
        )}
      </VStack>
    </Box>
  );
};

export default EmployeeFilter;
