import React, { useState, useEffect } from "react";
import {
  Box,
  Flex,
  Heading,
  Input,
  InputGroup,
  InputLeftElement,
  Checkbox,
  Stack,
  Select,
  Button,
  Text,
  Spinner,
  useToast,
  Badge,
  Card,
  CardHeader,
  CardBody,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import { SearchIcon } from "@chakra-ui/icons";
import { employeeAPI, shiftsAPI, shiftTemplateAPI } from "../../../utils/api";
import { convertDisplayToTimestamps } from "../../../utils/convertDisplayToTimestamp";
import SpinnerComponent from "../../../components/ui/Spinner/Spinner";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";
import WorkLocationModal from "../../../components/WorkLocationModal/WorkLocationModal";
import { useAuth } from "../../../context/AuthContext";

const AssignShift = () => {
  const {user} = useAuth();
  const hospital_id = user?.hospital_id;
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedEmps, setSelectedEmps] = useState([]);
  const [shiftTemplates, setShiftTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  //states related to work_location
  const [assigningLoading, setAssigningLoading] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [isAssigning, setIsAssigning] = useState(false);

  //prev location state
  const [selectedPrevLocationId, setSelectedPrevLocationId] = useState(null);

  const [isWorkLocationModalOpen, setIsWorkLocationModalOpen] = useState(false);

  const [schedule, setSchedule] = useState({
    startDate: "",
    endDate: "",
    recurrence: "",
    days: [],
    templateId: "",
    customStart: "",
    customEnd: "",
  });

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    if (selectedEmps.length === 0) {
      setShiftTemplates([]);
      return;
    }
    const role = selectedEmps[0].role;
    if (role !== "Doctor") {
      fetchShiftTemplatesByRole(role);
    } else {
      setShiftTemplates([]);
    }
  }, [selectedEmps]);

  const fetchShiftTemplatesByRole = async (role) => {
    try {
      const response = await shiftTemplateAPI.getShiftTemplatesByRole(role, hospital_id);
      //   console.log(response.data.templates);

      setShiftTemplates(response.data.templates || []);
    } catch (err) {
      toast({
        title: "No Shift Templates Found",
        description: `Please add shift templates for the role "${role}" before assigning shifts.`,
        status: "warning",
        duration: 4000,
        isClosable: true,
      });
    }
  };

  //fetching employees whose role is not doctor
  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const response = await employeeAPI.getAllEmployeesWithNameandrole(hospital_id);
      const rawEmployees = response.data?.employees || response.data || [];

      const normalizedEmployees = rawEmployees.flatMap((emp) => {
        const name = emp.full_name_with_role
          ? emp.full_name_with_role.split("(")[0].trim()
          : "";
        const roles = (emp.role || "")
          .split(",")
          .map((r) => r.trim())
          .filter(Boolean);

        return roles.map((role, idx) => ({
          ...emp,
          id: `${emp.employee_id || emp.id}_${idx}`,
          role,
          full_name_with_role: `${name} (${role})`,
        }));
      });

      setEmployees(normalizedEmployees);
    } catch (err) {
      toast({
        title: "Error fetching employees",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleEmployee = (emp) => {
    const empId = emp.id;
    const alreadySelected = selectedEmps.some((e) => e.id === empId);

    if (alreadySelected) {
      const newSelection = selectedEmps.filter((e) => e.id !== empId);
      setSelectedEmps(newSelection);
      if (newSelection.length === 0) resetSchedule();
      return;
    }

    const selectedRole = selectedEmps[0]?.role;
    if (selectedRole && selectedRole !== emp.role) {
      toast({
        title: "Role Mismatch",
        description: `Cannot select employee with role: ${emp.role}. Current selection is for role: ${selectedRole}.`,
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setSelectedEmps((prev) => [...prev, emp]);
  };

  const resetSchedule = () => {
    setSchedule({
      startDate: "",
      endDate: "",
      recurrence: "Weekly",
      days: [],
      templateId: "",
      customStart: "",
      customEnd: "",
    });
  };

  const handleSave = async () => {
    setAssigningLoading(true);
    try {
      if (!schedule.startDate || !schedule.endDate) {
        return toast({
          title: "Error",
          description: "Please select start and end dates",
          status: "warning",
          duration: 3000,
          isClosable: true,
        });
      }

      if (new Date(schedule.endDate) < new Date(schedule.startDate)) {
        return toast({
          title: "Invalid Dates",
          description: "End date cannot be before start date",
          status: "warning",
          duration: 3000,
          isClosable: true,
        });
      }

      if (!schedule.recurrence) {
        return toast({
          title: "Error",
          description: "Please select recurrence",
          status: "warning",
          duration: 3000,
          isClosable: true,
        });
      }

      if (!schedule.days || schedule.days.length === 0) {
        return toast({
          title: "Error",
          description: "Please select at least one day of the week",
          status: "warning",
          duration: 3000,
          isClosable: true,
        });
      }

      if (selectedEmps[0]?.role === "Doctor") {
        if (!schedule.customStart || !schedule.customEnd) {
          return toast({
            title: "Error",
            description: "Please select custom start and end time for doctors",
            status: "warning",
            duration: 3000,
            isClosable: true,
          });
        }
      } else {
        if (!schedule.templateId) {
          return toast({
            title: "Error",
            description: "Please select a shift template",
            status: "warning",
            duration: 3000,
            isClosable: true,
          });
        }
      }

      // 🔑 Get selected template details for non-doctor roles
      const selectedTemplate =
        selectedEmps[0]?.role !== "Doctor"
          ? shiftTemplates.find(
              (t) => String(t.id) === String(schedule.templateId),
            )
          : null;

      // console.log(selectedTemplate?.display);
      // console.log(convertDisplayToTimestamps(selectedTemplate?.display));

      const shiftData = selectedEmps.map((emp) => ({
        employeeId: emp.employee_id || emp.id,
        role: emp.role,
        startDate: schedule.startDate,
        endDate: schedule.endDate,
        recurrence: schedule.recurrence,
        days: schedule.days,
        shiftTemplate:
          emp.role !== "Doctor" && selectedTemplate
            ? {
                id: selectedTemplate.id,
                name: selectedTemplate.display,
                startTime: convertDisplayToTimestamps(selectedTemplate.display)
                  .startTimestamp,
                endTime: convertDisplayToTimestamps(selectedTemplate.display)
                  .endTimestamp,
              }
            : null,
        customStart: emp.role === "Doctor" ? schedule.customStart : null,
        customEnd: emp.role === "Doctor" ? schedule.customEnd : null,
        createdAt: new Date().toISOString(),
      }));

      // console.log(selectedPrevLocationId);
      // console.log(selectedLocation);

      const payload = {
        shiftData,
        selectedLocation,
        selectedPrevLocationId,
      };

      // console.log("Generated Schedule Payload:", payload);

      const res = await shiftsAPI.assignShift(payload, hospital_id);
      // console.log(res.data);
      setSelectedEmps([]);
      resetSchedule();
      setSelectedLocation(null);

      toast({
        title: "Schedule Prepared",
        description: `${selectedEmps.length} record(s) generated.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      toast({
        title: "Assignment Failed",
        description: `${error.response.data.error}`,
        status: "error",
        duration: 5000,
        isClosable: true,
      });
      console.error(error);
    } finally {
      setAssigningLoading(false);
    }
  };

  const filteredEmployees = employees.filter((e) => {
    const nameWithRole =
      e.full_name_with_role ||
      `${e.first_name || ""} ${e.last_name || ""} (${e.role || ""})`;
    return nameWithRole.toLowerCase().includes(search.toLowerCase());
  });

  const selectedRole = selectedEmps[0]?.role;
  const canShowSchedule =
    selectedEmps.length > 0 &&
    (selectedRole === "Doctor" || shiftTemplates.length > 0);

  // handleLocationSelect for new work_location
  const handleLocationSelect = async (locationData) => {
    setIsAssigning(true);
    try {
      //   console.log("Selected location:", locationData);
      setSelectedLocation(locationData);
    } catch (error) {
      console.error("Error assigning location:", error);
    } finally {
      setIsAssigning(false);
    }
  };

  //function to store selected previous work location details
  const handlePrevLocationSelect = (prevLocation) => {
    setSelectedPrevLocationId(prevLocation);
  };

  if (assigningLoading) {
    return <OverlaySpinner text="Assigning..." />;
  }

  return (
    <Flex gap={6} p={6} direction={{ base: "column", md: "row" }} bg="gray.50">
      {/* Employee List */}
      <Card flex="1" shadow="md" borderRadius="lg">
        <CardHeader borderBottom="1px solid #eee">
          <Heading size="md">
            Employees{" "}
            {selectedEmps.length > 0 && (
              <Badge ml={2} colorScheme="blue">
                {selectedEmps.length} selected
              </Badge>
            )}
          </Heading>
        </CardHeader>
        <CardBody>
          <InputGroup mb={4}>
            <InputLeftElement pointerEvents="none">
              <SearchIcon color="gray.400" />
            </InputLeftElement>
            <Input
              placeholder="Search employees..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              bg="white"
            />
          </InputGroup>
          <Box maxH="350px" overflowY="auto">
            {loading ? (
              <Flex justify="center" py={10}>
                <Spinner size="lg" />
              </Flex>
            ) : (
              <Stack spacing={3}>
                {filteredEmployees.map((emp) => (
                  <Checkbox
                    key={emp.id}
                    isChecked={selectedEmps.some((e) => e.id === emp.id)}
                    isDisabled={
                      selectedEmps.length > 0 &&
                      selectedEmps[0].role !== emp.role
                    }
                    onChange={() => toggleEmployee(emp)}
                    colorScheme="teal"
                    size="lg"
                  >
                    {emp.full_name_with_role ||
                      `${emp.first_name} ${emp.last_name} (${emp.role})`}
                  </Checkbox>
                ))}
              </Stack>
            )}

            {filteredEmployees.length === 0 && !loading && (
              <Text color="gray.500" textAlign="center" mt={10}>
                No employees found.
              </Text>
            )}
          </Box>
          {selectedEmps.length > 0 && (
            <Button
              mt={4}
              size="sm"
              colorScheme="red"
              variant="outline"
              onClick={() => {
                setSelectedEmps([]);
                resetSchedule();
                setSelectedLocation(null);
              }}
            >
              Clear All
            </Button>
          )}
        </CardBody>
      </Card>

      {/* Schedule Form */}
      {canShowSchedule && (
        <Card flex="2" shadow="md" borderRadius="lg">
          <CardHeader borderBottom="1px solid #eee">
            <Heading size="md">Assign Schedule</Heading>
          </CardHeader>
          <CardBody>
            <Text mb={3} fontSize="sm" color="gray.600">
              Assigning to{" "}
              <Badge colorScheme="green">{selectedEmps.length}</Badge> employees
            </Text>

            {/* shift template */}
            {selectedRole !== "Doctor" && (
              <Box mb={4}>
                <Text mb={1} fontWeight="semibold">
                  Shift Template
                </Text>
                <Select
                  placeholder="Select Template"
                  value={schedule.templateId}
                  onChange={(e) =>
                    setSchedule({ ...schedule, templateId: e.target.value })
                  }
                >
                  {shiftTemplates.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.display}
                    </option>
                  ))}
                </Select>
              </Box>
            )}

            {selectedRole === "Doctor" && (
              <Flex gap={4} mb={4}>
                <Box flex="1">
                  <Text mb={1} fontWeight="semibold">
                    Custom Start Time
                  </Text>
                  <Input
                    type="time"
                    value={schedule.customStart}
                    onChange={(e) =>
                      setSchedule({ ...schedule, customStart: e.target.value })
                    }
                  />
                </Box>
                <Box flex="1">
                  <Text mb={1} fontWeight="semibold">
                    Custom End Time
                  </Text>
                  <Input
                    type="time"
                    value={schedule.customEnd}
                    onChange={(e) =>
                      setSchedule({ ...schedule, customEnd: e.target.value })
                    }
                  />
                </Box>
              </Flex>
            )}

            {/* start date end date */}
            <Flex gap={4} mb={4} flexWrap="wrap">
              <Box flex="1">
                <Text mb={1} fontWeight="semibold">
                  Start Date
                </Text>
                <Input
                  type="date"
                  min={new Date().toLocaleDateString("en-CA")}
                  value={schedule.startDate}
                  onChange={(e) =>
                    setSchedule({ ...schedule, startDate: e.target.value })
                  }
                />
              </Box>
              <Box flex="1">
                <Text mb={1} fontWeight="semibold">
                  End Date
                </Text>
                <Input
                  type="date"
                  min={new Date().toLocaleDateString("en-CA")}
                  value={schedule.endDate}
                  onChange={(e) =>
                    setSchedule({ ...schedule, endDate: e.target.value })
                  }
                />
              </Box>
            </Flex>

            {/* work location */}
            <Flex direction="column" gap={4} mb={4} flexWrap="wrap">
              <Button
                onClick={() => setIsWorkLocationModalOpen(true)}
                colorScheme="blue"
              >
                Add Work Location
              </Button>

              {/* Selected work Location Preview */}
              {selectedLocation || selectedPrevLocationId ? (
                <Alert status="info" borderRadius="md">
                  <AlertIcon />
                  <Box>
                    <Text fontWeight="medium">Selected Location:</Text>
                    <Text fontSize="sm" mt={1}>
                      {selectedLocation?.selectedLocationText ||
                        selectedPrevLocationId?.location_text}
                    </Text>
                    <Badge colorScheme="blue" mt={1}>
                      {/* todo */}
                      {selectedLocation?.location_type ||
                      selectedPrevLocationId.location_type === "ward"
                        ? "Ward Level"
                        : "Room Level"}
                    </Badge>
                  </Box>
                </Alert>
              ) : (
                <Alert status="warning" borderRadius="md">
                  <AlertIcon />
                  <Box>
                    <Text color="orange.600" fontSize="sm" mt={1}>
                      Select Work Location
                    </Text>
                  </Box>
                </Alert>
              )}
            </Flex>

            {/* recuurance */}
            <Box mb={4}>
              <Text mb={1} fontWeight="semibold">
                Recurrence
              </Text>
              <Select
                placeholder="Select recurrence"
                value={schedule.recurrence}
                onChange={(e) => {
                  const value = e.target.value;

                  if (value === "Daily") {
                    setSchedule({
                      ...schedule,
                      recurrence: value,
                      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
                    });
                  } else if (value === "Weekly" || value === "Alternate") {
                    alert("Please select days of the week manually.");
                    setSchedule({
                      ...schedule,
                      recurrence: value,
                      days: [],
                    });
                  } else {
                    setSchedule({
                      ...schedule,
                      recurrence: value,
                      days: [],
                    });
                  }
                }}
              >
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
                <option value="Alternate">Alternate</option>
              </Select>
            </Box>

            <Box mb={4}>
              <Text mb={2} fontWeight="semibold">
                Days of Week
              </Text>
              <Stack direction="row" wrap="wrap">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                  (day) => (
                    <Checkbox
                      key={day}
                      isChecked={schedule.days.includes(day)}
                      onChange={() => {
                        if (schedule.days.includes(day)) {
                          setSchedule({
                            ...schedule,
                            days: schedule.days.filter((d) => d !== day),
                          });
                        } else {
                          setSchedule({
                            ...schedule,
                            days: [...schedule.days, day],
                          });
                        }
                      }}
                      colorScheme="teal"
                    >
                      {day}
                    </Checkbox>
                  ),
                )}
              </Stack>
            </Box>

            <Button
              colorScheme="teal"
              size="lg"
              w="full"
              onClick={handleSave}
              isDisabled={
                assigningLoading ||
                (!selectedLocation && !selectedPrevLocationId)
              }
            >
              Save Schedule
            </Button>
          </CardBody>
        </Card>
      )}

      {/* Preview */}
      {canShowSchedule && (
        <Card
          flex="1"
          shadow="md"
          borderRadius="lg"
          maxH="600px"
          display="flex"
          flexDirection="column"
        >
          <CardHeader borderBottom="1px solid #eee">
            <Heading size="md">Preview</Heading>
          </CardHeader>
          <CardBody
            overflowY="auto"
            flex="1"
            pr={2}
            css={{
              "&::-webkit-scrollbar": { width: "6px" },
              "&::-webkit-scrollbar-thumb": {
                background: "#CBD5E0",
                borderRadius: "8px",
              },
            }}
          >
            {selectedEmps.length > 0 ? (
              <Stack spacing={3}>
                {selectedEmps.map((emp) => {
                  const name =
                    emp.full_name_with_role ||
                    `${emp.first_name} ${emp.last_name}`;
                  return (
                    <Box
                      key={emp.id}
                      p={3}
                      borderWidth="1px"
                      borderRadius="md"
                      bg="gray.100"
                      _hover={{ bg: "gray.200" }}
                    >
                      <Flex justify="space-between" align="center">
                        <Text fontWeight="bold" isTruncated maxW="70%">
                          {name}
                        </Text>
                        <Badge colorScheme="purple">{emp.role}</Badge>
                      </Flex>
                      <Text fontSize="sm" color="gray.700">
                        Shift:{" "}
                        {selectedRole === "Doctor"
                          ? schedule.customStart && schedule.customEnd
                            ? `${schedule.customStart} - ${schedule.customEnd}`
                            : "N/A"
                          : schedule.templateId
                            ? shiftTemplates.find(
                                (s) =>
                                  String(s.id) === String(schedule.templateId),
                              )?.display
                            : "N/A"}
                      </Text>
                      <Text fontSize="sm" color="gray.700">
                        Dates: {schedule.startDate || "N/A"} to{" "}
                        {schedule.endDate || "N/A"}
                      </Text>
                      <Text fontSize="sm" color="gray.700">
                        Days: {schedule.days.join(", ") || "N/A"}
                      </Text>
                    </Box>
                  );
                })}
              </Stack>
            ) : (
              <Text color="gray.500">No schedule selected</Text>
            )}
          </CardBody>
        </Card>
      )}

      {/* modal for work location */}
      <WorkLocationModal
        isOpen={isWorkLocationModalOpen}
        onClose={() => setIsWorkLocationModalOpen(false)}
        onLocationSelect={handleLocationSelect}
        onPrevLocationSelect={handlePrevLocationSelect}
        isLoading={isAssigning}
        selectedLocationId={selectedPrevLocationId}
        setSelectedPrevLocationId={setSelectedPrevLocationId}
      />
    </Flex>
  );
};

export default AssignShift;
