import { Navigate } from "react-router-dom";
import React, { useState, useRef, useEffect } from "react";
import {
  Card,
  CardBody,
  FormControl,
  FormLabel,
  Textarea,
  Select,
  Button,
  Stack,
  useToast,
  VStack,
  HStack,
  Text,
  Box,
  useColorModeValue,
} from "@chakra-ui/react";
import { FiAlertTriangle, FiCheckCircle, FiTool } from "react-icons/fi";
import { breakdownAPI } from "../../../utils/api";

const repairTypes = [
  { value: "Temporary", label: "Temporary Fix" },
  { value: "Permanent", label: "Permanent Fix" },
  { value: "Replacement", label: "Replacement" },
  { value: "Adjustment", label: "Adjustment" },
  { value: "Calibration", label: "Calibration" },
  { value: "Cleaning", label: "Cleaning" },
  { value: "Lubrication", label: "Lubrication" },
  { value: "Software_Update", label: "Software Update" },
  { value: "Other", label: "Other" },
];

const ClosureForm = ({ breakdown, onSuccess }) => {
  const toast = useToast();
  
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");

  const [form, setForm] = useState({
    diagnosis: "",
    action_taken: "",
    repair_type: "",
    remarks: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const validateForm = () => {
    if (!form.diagnosis.trim()) {
      toast({
        title: "Diagnosis is required",
        description: "Please describe the root cause of the breakdown",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
      return false;
    }
    
    if (!form.action_taken.trim()) {
      toast({
        title: "Action taken is required",
        description: "Please describe what repair work was performed",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
      return false;
    }
    
    if (!form.repair_type) {
      toast({
        title: "Repair type is required",
        description: "Please select the type of repair performed",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
      return false;
    }
    
    return true;
  };

  const handleClose = async () => {
    if (!validateForm()) return;
    
    setSubmitting(true);
    
    try {
      const payload = {
        diagnosis: form.diagnosis.trim(),
        action_taken: form.action_taken.trim(),
        repair_type: form.repair_type,
        remarks: form.remarks.trim() || null,
      };

      await breakdownAPI.closeBreakdown(breakdown.breakdown_id, payload);

      toast({
        title: "Breakdown closed successfully!",
        description: "The complaint has been marked as resolved.",
        status: "success",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });

      // Reset form
      setForm({
        diagnosis: "",
        action_taken: "",
        repair_type: "",
        remarks: "",
      });

      // Call success callback
      if (onSuccess) {
        onSuccess(); // unmounts this component
      }

    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Failed to close breakdown",
        description: err?.response?.data?.error || "Please check your network connection and try again",
        status: "error",
        duration: 4000,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setSubmitting(false);
    }
  };

  return (
    <VStack spacing={6} align="stretch">
      {/* Summary Card */}
      <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
        <CardBody>
          <HStack spacing={4}>
            <Box p={3} bg="blue.50" borderRadius="md">
              <FiTool size={20} color="#3182CE" />
            </Box>
            <VStack align="start" spacing={1}>
              <Text fontWeight="600">{breakdown.complaint_no}</Text>
              <Text fontSize="sm" color="gray.600">
                {breakdown.asset_name}, {breakdown.breakdown_type}
              </Text>
              <Text fontSize="sm" color="gray.500">
                Priority: {breakdown.priority}
              </Text>
            </VStack>
          </HStack>
        </CardBody>
      </Card>

      {/* Warning */}
      <Card bg="orange.50" border="1px" borderColor="orange.200">
        <CardBody py={3}>
          <HStack spacing={3}>
            <Box color="orange.500">
              <FiAlertTriangle size={20} />
            </Box>
            <Text fontSize="sm" color="orange.700">
              Please fill all required fields accurately. This information will be used for analysis and future reference.
            </Text>
          </HStack>
        </CardBody>
      </Card>

      {/* Form */}
      <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
        <CardBody>
          <Stack spacing={5}>
            {/* Diagnosis */}
            <FormControl isRequired>
              <FormLabel fontSize="sm" fontWeight="600" color="gray.700">
                Diagnosis / Root Cause
              </FormLabel>
              <Textarea
                name="diagnosis"
                value={form.diagnosis}
                onChange={handleChange}
                placeholder="Describe the root cause of the breakdown...
Example: 
- Motor bearing failure due to lack of lubrication
- Electrical short circuit in control panel
- Sensor calibration drift over time"
                size="sm"
                minHeight="120px"
                resize="vertical"
                isDisabled={submitting}
              />
              <Text fontSize="sm" color="gray.500" mt={1}>
                Be specific about what caused the problem
              </Text>
            </FormControl>

            {/* Action Taken */}
            <FormControl isRequired>
              <FormLabel fontSize="sm" fontWeight="600" color="gray.700">
                Action Taken / Work Performed
              </FormLabel>
              <Textarea
                name="action_taken"
                value={form.action_taken}
                onChange={handleChange}
                placeholder="Describe the repair work performed...
Example: 
- Replaced motor bearing with new part (PN: MB-2024)
- Rewired the control panel and installed new circuit breaker
- Calibrated temperature sensor using standard calibration kit"
                size="sm"
                minHeight="120px"
                resize="vertical"
                isDisabled={submitting}
              />
              <Text fontSize="sm" color="gray.500" mt={1}>
                Detail the specific repair steps and any parts used
              </Text>
            </FormControl>

            {/* Repair Type */}
            <FormControl isRequired>
              <FormLabel fontSize="sm" fontWeight="600" color="gray.700">
                Repair Type
              </FormLabel>
              <Select
                name="repair_type"
                value={form.repair_type}
                onChange={handleChange}
                size="sm"
                placeholder="Select repair type"
                isDisabled={submitting}
              >
                {repairTypes.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </Select>
            </FormControl>

            {/* Additional Remarks */}
            <FormControl>
              <FormLabel fontSize="sm" fontWeight="600" color="gray.700">
                Additional Remarks
              </FormLabel>
              <Textarea
                name="remarks"
                value={form.remarks}
                onChange={handleChange}
                placeholder="Any additional notes, observations, or recommendations...
Example:
- Recommend preventive maintenance every 6 months
- Spare parts inventory needs updating
- Training needed for operators on proper usage"
                size="sm"
                minHeight="80px"
                resize="vertical"
                isDisabled={submitting}
              />
              <Text fontSize="sm" color="gray.500" mt={1}>
                Optional: Future recommendations or observations
              </Text>
            </FormControl>

            {/* Submit Button */}
            <Button
              colorScheme="red"
              onClick={handleClose}
              width="full"
              size="md"
              isLoading={submitting}
              loadingText="Closing Breakdown..."
              leftIcon={<FiCheckCircle />}
            >
              Close Breakdown
            </Button>
            
            <Text fontSize="sm" color="gray.500" textAlign="center">
              This action will mark the complaint as resolved and close it from your assigned list
            </Text>
          </Stack>
        </CardBody>
      </Card>
    </VStack>
  );
};

// Closing needs a complaint; without one, pick it from the assigned list first.
const BreakdownRepairClosure = (props) =>
  props.breakdown ? <ClosureForm {...props} /> : <Navigate to="/biomedical/breakdown/assigned" replace />;

export default BreakdownRepairClosure;