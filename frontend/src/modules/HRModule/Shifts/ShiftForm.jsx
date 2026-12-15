import React, { useState, useEffect } from "react";
import {
  Box,
  Flex,
  Text,
  Input,
  Checkbox,
  Stack,
  Button,
  Card,
  CardHeader,
  CardBody,
  Heading,
  useToast,
  Divider,
  Select as ChakraSelect,
  Tooltip,
} from "@chakra-ui/react";
import { shiftsAPI, shiftTemplateAPI } from "../../../utils/api";
import { convertDisplayToTimestamps } from "../../../utils/convertDisplayToTimestamp";
import { isPastDate, isTodayOrFuture } from "../../../utils/helpers/date";
import { useAuth } from "../../../context/AuthContext";

const ShiftForm = ({
  employee,
  initialSchedule,
  roleselected,
  onClose,
  setScheduleList,
}) => {
  const toast = useToast();
  const {user} = useAuth();
  const hospital_id = user?.hospital_id;
  const [role, setRole] = useState("");
  const [schedule, setSchedule] = useState({
    startDate: "",
    endDate: "",
    recurrence: "Weekly",
    days: [],
    templateId: "",
    customStart: "",
    customEnd: "",
  });

  const [shiftTemplates, setShiftTemplates] = useState([]);
  const [assigningLoading, setAssigningLoading] = useState(false);

  // Load schedule + templates
  useEffect(() => {
    if (!initialSchedule) return;

    setRole(roleselected);

    const formatDate = (iso) => {
      if (!iso) return "";
      const d = new Date(iso);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
        2,
        "0"
      )}-${String(d.getDate()).padStart(2, "0")}`;
    };

    const formatTime = (time) => (time ? time.substring(0, 5) : "");

    setSchedule({
      startDate: formatDate(initialSchedule.start_date),
      endDate: formatDate(initialSchedule.end_date),
      recurrence: initialSchedule.recurrence_pattern || "Weekly",
      days: initialSchedule.days_of_week
        ? initialSchedule.days_of_week.split(",")
        : [],
      templateId: initialSchedule.template_id || "",
      customStart: formatTime(initialSchedule.custom_start_time),
      customEnd: formatTime(initialSchedule.custom_end_time),
    });

    const fetchTemplates = async () => {
      if (roleselected === "Doctor") {
        setShiftTemplates([]);
        return;
      }

      try {
        const res = await shiftTemplateAPI.getShiftTemplatesByRole(
          roleselected, hospital_id
        );
        const templates = res.data.templates || [];
        const formattedTemplates = templates.map((t) => ({ ...t, key: t.id }));
        setShiftTemplates(formattedTemplates);

        if (initialSchedule?.template_id) {
          const match = formattedTemplates.find(
            (t) => String(t.id) === String(initialSchedule.template_id)
          );
          if (match) setSchedule((prev) => ({ ...prev, templateId: match.id }));
        }
      } catch (err) {
        console.error(err);
        setShiftTemplates([]);
      }
    };

    fetchTemplates();
  }, [initialSchedule, roleselected]);

  useEffect(() => {
    if (roleselected !== "Doctor")
      setSchedule((prev) => ({ ...prev, templateId: "" }));
    setRole(roleselected);
  }, [roleselected]);

  const handleSave = async () => {
    setAssigningLoading(true);
    try {
      if (!schedule.startDate || !schedule.endDate)
        throw new Error("Please select start and end dates.");
      if (new Date(schedule.endDate) < new Date(schedule.startDate))
        throw new Error("End date cannot be before start date.");
      if (!schedule.recurrence) throw new Error("Please select recurrence.");
      if (!(schedule.days || []).length)
        throw new Error("Please select at least one day.");
      if (role === "Doctor" && (!schedule.customStart || !schedule.customEnd))
        throw new Error("Please select custom start and end time for doctors.");
      if (role !== "Doctor" && !schedule.templateId)
        throw new Error("Please select a shift template.");

      const selectedTemplate =
        role !== "Doctor"
          ? shiftTemplates.find(
              (t) => String(t.id) === String(schedule.templateId)
            )
          : null;

      const payload = {
        scheduleId: initialSchedule.schedule_id,
        employeeId: employee.value,
        role,
        startDate: schedule.startDate,
        endDate: schedule.endDate,
        recurrence: schedule.recurrence,
        days: schedule.days || [],
        shiftTemplate:
          role !== "Doctor" && selectedTemplate
            ? {
                id: selectedTemplate.id,
                name: selectedTemplate.display,
                startTime: convertDisplayToTimestamps(selectedTemplate.display)
                  .startTimestamp,
                endTime: convertDisplayToTimestamps(selectedTemplate.display)
                  .endTimestamp,
              }
            : null,
        customStart: role === "Doctor" ? schedule.customStart : null,
        customEnd: role === "Doctor" ? schedule.customEnd : null,
        updatedAt: new Date().toISOString(),
      };

      console.log("Updated schedule payload:", payload);

      const response = await shiftsAPI.updateShiftSchedule(
        payload.scheduleId,
        payload
      );
      console.log(response.data);

      //setting updated schdule into scheduleList state
      setScheduleList((prev) =>
        prev.map((schedule) =>
          schedule.scheduleId !== response.data.data.scheduleId
            ? schedule
            : response.data.data
        )
      );

      toast({
        title: "Schedule Updated",
        description: "Shift successfully updated",
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      onClose();
    } catch (error) {
      console.error(error);
      toast({
        title: "Updation Failed",
        description: error?.response?.data?.error || "Something went wrong",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setAssigningLoading(false);
    }
  };

  return (
    <Card shadow="lg" borderRadius="lg" p={4} w="full">
      <CardHeader borderBottom="1px solid #eee">
        <Heading size="md">Edit Shift - {employee?.label}</Heading>
      </CardHeader>
      <CardBody>
        {/* Section: Shift Template / Custom Time */}
        <Box mb={6}>
          {role !== "Doctor" ? (
            <>
              <Text fontWeight="semibold" mb={2}>
                Shift Template
              </Text>
              <ChakraSelect
                placeholder="Select Template"
                value={schedule.templateId}
                onChange={(e) =>
                  setSchedule({
                    ...schedule,
                    templateId: Number(e.target.value),
                  })
                }
              >
                {shiftTemplates.map((st) => (
                  <option key={st.key} value={st.id}>
                    {st.display}
                  </option>
                ))}
              </ChakraSelect>
            </>
          ) : (
            <Flex gap={4} flexWrap="wrap">
              <Box flex="1">
                <Text fontWeight="semibold" mb={2}>
                  Custom Start Time
                </Text>
                <Input
                  type="time"
                  value={schedule.customStart || ""}
                  onChange={(e) =>
                    setSchedule({ ...schedule, customStart: e.target.value })
                  }
                />
              </Box>
              <Box flex="1">
                <Text fontWeight="semibold" mb={2}>
                  Custom End Time
                </Text>
                <Input
                  type="time"
                  value={schedule.customEnd || ""}
                  onChange={(e) =>
                    setSchedule({ ...schedule, customEnd: e.target.value })
                  }
                />
              </Box>
            </Flex>
          )}
        </Box>

        <Divider mb={6} />

        {/* Section: Dates */}
        <Flex gap={4} flexWrap="wrap" mb={6}>
          <Box flex="1">
            <Text fontWeight="semibold" mb={2}>
              Start Date
            </Text>
            <Tooltip
              label="Started Schedules start date is not Editable!"
              aria-label="A tooltip"
              isDisabled={isTodayOrFuture(schedule.startDate)}
              hasArrow={true}
              openDelay={100}
              placement="top"
            >
              <Input
                type="date"
                min={new Date().toLocaleDateString("en-CA")}
                value={schedule.startDate}
                onChange={(e) =>
                  setSchedule({ ...schedule, startDate: e.target.value })
                }
                isDisabled={isPastDate(schedule.startDate)}
              />
            </Tooltip>
          </Box>
          <Box flex="1">
            <Text fontWeight="semibold" mb={2}>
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

        {/* Section: Recurrence */}
        <Box mb={6}>
          <Text fontWeight="semibold" mb={2}>
            Recurrence
          </Text>
          <ChakraSelect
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
              } else {
                if (value === "Weekly" || value === "Alternate")
                  alert("Please select days manually.");
                setSchedule({ ...schedule, recurrence: value, days: [] });
              }
            }}
          >
            <option value="Daily">Daily</option>
            <option value="Weekly">Weekly</option>
            <option value="Alternate">Alternate</option>
          </ChakraSelect>
        </Box>

        {/* Section: Days of Week */}
        <Box mb={6}>
          <Text fontWeight="semibold" mb={2}>
            Days of Week
          </Text>
          <Stack direction="row" wrap="wrap">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <Checkbox
                key={day}
                isChecked={(schedule.days || []).includes(day)}
                onChange={() => {
                  if ((schedule.days || []).includes(day)) {
                    setSchedule({
                      ...schedule,
                      days: schedule.days.filter((d) => d !== day),
                    });
                  } else {
                    setSchedule({
                      ...schedule,
                      days: [...(schedule.days || []), day],
                    });
                  }
                }}
                colorScheme="teal"
              >
                {day}
              </Checkbox>
            ))}
          </Stack>
        </Box>

        {/* Actions */}
        <Flex gap={3} flexWrap="wrap">
          <Button
            colorScheme="teal"
            flex="1"
            size="lg"
            onClick={handleSave}
            isLoading={assigningLoading}
          >
            Save
          </Button>
          <Button flex="1" size="lg" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </Flex>
      </CardBody>
    </Card>
  );
};

export default ShiftForm;
