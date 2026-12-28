// ShiftAssignmentPage.jsx
import React, { useState, useEffect } from "react";
import {
  Box,
  VStack,
  HStack,
  Heading,
  Button,
  useToast,
  Flex,
  Text,
  Badge,
  IconButton,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon, CalendarIcon } from "@chakra-ui/icons";
import EmployeeFilter from "./components/EmployeeFilter";
import DateGroup from "./components/DateGroup";
import ShiftPreview from "./components/ShiftPreview";
import axios from "axios";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../../context/AuthContext";
import WorkLocationModal from "../../../components/WorkLocationModal/WorkLocationModal";

const ShiftAssignmentPage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const [selectedEmployees, setSelectedEmployees] = useState([]);
  const [dateGroups, setDateGroups] = useState([
    {
      id: 1,
      dates: [],
      timeSlots: [
        {
          id: 1,
          fromTime: "09:00",
          toTime: "12:00",
          slotDuration: 15,
        },
      ],
    },
  ]);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  //work location states
  const [isWorkLocationModalOpen, setIsWorkLocationModalOpen] = useState(false);
  const [selectedPrevLocationId, setSelectedPrevLocationId] = useState(null);

  //function to store selected previous work location details
  const handlePrevLocationSelect = (prevLocation) => {
    console.log(prevLocation);
    setSelectedPrevLocationId(prevLocation);
  };

  // Handle adding new date group
  const addDateGroup = () => {
    const newGroup = {
      id: dateGroups.length + 1,
      dates: [],
      timeSlots: [
        {
          id: 1,
          fromTime: "09:00",
          toTime: "12:00",
          slotDuration: 15,
        },
      ],
    };
    setDateGroups([...dateGroups, newGroup]);
  };

  // Handle removing date group
  const removeDateGroup = (groupId) => {
    if (dateGroups.length > 1) {
      setDateGroups(dateGroups.filter((group) => group.id !== groupId));
    }
  };

  // Update date group dates
  const updateGroupDates = (groupId, dates) => {
    setDateGroups(
      dateGroups.map((group) =>
        group.id === groupId ? { ...group, dates } : group,
      ),
    );
  };

  // Add time slot to a group
  const addTimeSlot = (groupId) => {
    setDateGroups(
      dateGroups.map((group) => {
        if (group.id === groupId) {
          const newSlotId = group.timeSlots.length + 1;
          return {
            ...group,
            timeSlots: [
              ...group.timeSlots,
              {
                id: newSlotId,
                fromTime: "09:00",
                toTime: "17:00",
                slotDuration: 15,
              },
            ],
          };
        }
        return group;
      }),
    );
  };

  // Remove time slot from a group
  const removeTimeSlot = (groupId, slotId) => {
    setDateGroups(
      dateGroups.map((group) => {
        if (group.id === groupId && group.timeSlots.length > 1) {
          return {
            ...group,
            timeSlots: group.timeSlots.filter((slot) => slot.id !== slotId),
          };
        }
        return group;
      }),
    );
  };

  // Update time slot data
  const updateTimeSlot = (groupId, slotId, updates) => {
    setDateGroups(
      dateGroups.map((group) => {
        if (group.id === groupId) {
          return {
            ...group,
            timeSlots: group.timeSlots.map((slot) =>
              slot.id === slotId ? { ...slot, ...updates } : slot,
            ),
          };
        }
        return group;
      }),
    );
  };

  const formatDate = (date) => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Generate shift data for submission
  const generateShiftData = () => {
    const shifts = [];

    selectedEmployees.forEach((employee) => {
      dateGroups.forEach((group) => {
        group.dates.forEach((date) => {
          group.timeSlots.forEach((slot) => {
            shifts.push({
              employeeId: employee.employee_id,
              shiftDate: formatDate(date),
              fromTime: slot.fromTime,
              toTime: slot.toTime,
              slotDuration: slot.slotDuration,
            });
          });
        });
      });
    });

    return shifts;
  };

  // Calculate total shifts
  const calculateTotalShifts = () => {
    let total = 0;
    dateGroups.forEach((group) => {
      total +=
        group.dates.length * group.timeSlots.length * selectedEmployees.length;
    });
    return total;
  };

  // Submit shifts to API
  const handleSubmit = async () => {
    if (selectedEmployees.length === 0) {
      toast({
        title: "No employees selected",
        description: "Please select at least one employee",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    const allDates = dateGroups.flatMap((group) => group.dates);
    if (allDates.length === 0) {
      toast({
        title: "No dates selected",
        description: "Please select dates for shifts",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    const hasValidTimeSlots = dateGroups.every((group) =>
      group.timeSlots.every((slot) => slot.fromTime < slot.toTime),
    );

    if (!hasValidTimeSlots) {
      toast({
        title: "Invalid time slots",
        description:
          'Please ensure "To Time" is after "From Time" for all slots',
        status: "warning",
        duration: 3000,
      });
      return;
    }

    // Check for overlapping time slots within each date group
    const hasOverlappingSlots = dateGroups.some((group) => {
      const slots = group.timeSlots;
      for (let i = 0; i < slots.length; i++) {
        for (let j = i + 1; j < slots.length; j++) {
          const slotA = slots[i];
          const slotB = slots[j];
          if (slotA.fromTime < slotB.toTime && slotA.toTime > slotB.fromTime) {
            return true;
          }
        }
      }
      return false;
    });

    if (hasOverlappingSlots) {
      toast({
        title: "Overlapping time slots",
        description:
          "Please ensure time slots in the same date group do not overlap with each other",
        status: "warning",
        duration: 4000,
      });
      return;
    }

    const shifts = generateShiftData();

    try {
      setLoading(true);
      // console.log(shifts);

      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/doctor-shifts/create`,
        {
          shifts,
          selectedPrevLocationId,
          created_by: user?.id || null,
          created_at: new Date().toISOString(),
        },
        {
          params: { hospital_id },
        },
      );
      // console.log(response.data);

      const createdCount = response.data?.data?.createdCount ?? 0;
      const skippedCount = response.data?.data?.skippedCount ?? 0;

      toast({
        title: createdCount > 0 ? (skippedCount > 0 ? "Partial Success" : "Success") : "Warning",
        description: response.data?.message || `Created shifts successfully`,
        status: createdCount > 0 ? (skippedCount > 0 ? "info" : "success") : "warning",
        duration: 5000,
      });

      if (createdCount > 0) {
        // Reset form
        setSelectedEmployees([]);
        setDateGroups([
          {
            id: 1,
            dates: [],
            timeSlots: [
              {
                id: 1,
                fromTime: "09:00",
                toTime: "12:00",
                slotDuration: 15,
              },
            ],
          },
        ]);
        setSelectedPrevLocationId(null);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to create shifts",
        status: "error",
        duration: 5000,
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <OverlaySpinner text="Creating shifts..." />;

  return (
    <Box p={2} maxW="1400px" mx="auto">
      <VStack spacing={2} align="stretch">
        <Heading mb={2}>Shift Assignment</Heading>

        <EmployeeFilter
          selectedEmployees={selectedEmployees}
          onSelectionChange={setSelectedEmployees}
        />

        {selectedEmployees.length > 0 && (
          <>
            <Box>
              <HStack justify="space-between" mb={4}>
                <Heading size="md">Date Groups & Time Slots</Heading>
                {/* <Button
                  leftIcon={<AddIcon />}
                  colorScheme="blue"
                  onClick={addDateGroup}
                >
                  Add Date Group
                </Button> */}
              </HStack>

              <VStack spacing={6} align="stretch">
                {dateGroups.map((group, index) => (
                  <DateGroup
                    key={group.id}
                    group={group}
                    groupIndex={index}
                    isOnlyGroup={dateGroups.length === 1}
                    onDatesChange={(dates) => updateGroupDates(group.id, dates)}
                    onAddTimeSlot={() => addTimeSlot(group.id)}
                    onRemoveTimeSlot={(slotId) =>
                      removeTimeSlot(group.id, slotId)
                    }
                    onUpdateTimeSlot={(slotId, updates) =>
                      updateTimeSlot(group.id, slotId, updates)
                    }
                    onRemoveGroup={() => removeDateGroup(group.id)}
                    // work location props
                    isWorkLocationModalOpen={isWorkLocationModalOpen}
                    setIsWorkLocationModalOpen={setIsWorkLocationModalOpen}
                    handlePrevLocationSelect={handlePrevLocationSelect}
                    selectedPrevLocationId={selectedPrevLocationId}
                    setSelectedPrevLocationId={setSelectedPrevLocationId}
                  />
                ))}
              </VStack>
            </Box>

            {/* modal for work location */}
            <WorkLocationModal
              isOpen={isWorkLocationModalOpen}
              onClose={() => setIsWorkLocationModalOpen(false)}
              onPrevLocationSelect={handlePrevLocationSelect}
              selectedLocationId={selectedPrevLocationId}
              setSelectedPrevLocationId={setSelectedPrevLocationId}
            />

            {/* work location preview */}
            <Flex direction="column" gap={4} mb={4} flexWrap="wrap">
              {!selectedPrevLocationId && (
                <Button
                  onClick={() => setIsWorkLocationModalOpen(true)}
                  colorScheme="blue"
                >
                  Add Work Location
                </Button>
              )}

              {/* Selected work Location Preview */}
              {selectedPrevLocationId ? (
                <Alert status="info" borderRadius="md">
                  <AlertIcon />

                  <Flex justify="space-between" align="center" w="100%">
                    <Box>
                      <Text fontWeight="medium">Selected Location:</Text>
                      <Text fontSize="sm" mt={1}>
                        {selectedPrevLocationId?.location_text}
                      </Text>
                      <Badge colorScheme="blue" mt={1}>
                        {selectedPrevLocationId.location_type}
                      </Badge>
                    </Box>

                    {/* Change Location Button */}
                    <Button
                      size="sm"
                      mt={3}
                      colorScheme="blue"
                      variant="outline"
                      onClick={() => {
                        setSelectedPrevLocationId(null);
                        setIsWorkLocationModalOpen(true);
                      }}
                    >
                      Change Location
                    </Button>
                  </Flex>
                </Alert>
              ) : (
                <Alert status="info" borderRadius="md">
                  <AlertIcon />
                  <Box>
                    <Text fontSize="sm" mt={1}>
                      Work location is optional. Add one only if the doctor sits in a particular ward or room.
                    </Text>
                  </Box>
                </Alert>
              )}
            </Flex>

            <ShiftPreview
              employees={selectedEmployees}
              dateGroups={dateGroups}
            />

            <Flex justify="flex-end" mt={8}>
              <Button
                colorScheme="green"
                size="lg"
                onClick={handleSubmit}
                isLoading={loading}
                loadingText="Creating Shifts..."
                leftIcon={<CalendarIcon />}
              >
                {/* Create {calculateTotalShifts()} Shifts */}
                Create Shifts
              </Button>
            </Flex>
          </>
        )}
      </VStack>
    </Box>
  );
};

export default ShiftAssignmentPage;
