import React, { useEffect, useState, useRef } from "react";
import {
  Box,
  Heading,
  Text,
  Spinner,
  Center,
  Badge,
  VStack,
  Divider,
  Button,
  Textarea,
  useToast,
  HStack,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
} from "@chakra-ui/react";
import { useParams, useNavigate } from "react-router-dom";
import { pmexecutionAPI } from "../../../utils/api";

const PMExecution = () => {
  const { maintenance_log_id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { isOpen: isConfirmOpen, onOpen: onConfirmOpen, onClose: onConfirmClose } = useDisclosure();
  const cancelRef = useRef();
  const isMounted = useRef(true);

  const [loading, setLoading] = useState(true);
  const [isSavingProgress, setIsSavingProgress] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [pmData, setPmData] = useState(null);
  const [remarks, setRemarks] = useState("");

  /* ================= LOAD PM DETAILS ================= */
  const loadPMDetails = async () => {
    try {
      if (!isMounted.current) return;
      setLoading(true);
      const res = await pmexecutionAPI.getPMExecutionDetails(maintenance_log_id);
      if (!isMounted.current) return;
      setPmData(res.data);
      setRemarks(res.data?.remarks || "");
    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load PM execution details",
        description: err?.response?.data?.error || "Please try again",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    loadPMDetails();
    return () => { isMounted.current = false; };
  }, [maintenance_log_id]);

  /* ================= SAVE PROGRESS ================= */
  const handleSaveProgress = async () => {
    try {
      setIsSavingProgress(true);
      await pmexecutionAPI.savePMProgress(maintenance_log_id, { remarks });
      if (!isMounted.current) return;
      toast({
        title: "Progress saved",
        description: "You can continue working or come back later",
        status: "success",
        duration: 2000,
        isClosable: true,
        position: "top-right",
      });
    } catch {
      if (!isMounted.current) return;
      toast({
        title: "Failed to save progress",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setIsSavingProgress(false);
    }
  };

  /* ================= COMPLETE PM ================= */
  const handleCompletePM = async () => {
    onConfirmClose();
    try {
      setIsCompleting(true);
      await pmexecutionAPI.completePM(maintenance_log_id, { remarks });
      if (!isMounted.current) return;
      toast({
        title: "PM completed successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
      navigate("/biomedical/pm/assigned-tasks");
    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: err?.response?.data?.error || "Failed to complete PM",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setIsCompleting(false);
    }
  };

  const isAlreadyCompleted = pmData?.pm_status === "Completed";

  /* ================= LOADING ================= */
  if (loading) {
    return (
      <Center h="200px">
        <Spinner size="lg" />
      </Center>
    );
  }

  if (!pmData) {
    return (
      <Center h="200px">
        <Text color="red.500">PM execution record not found</Text>
      </Center>
    );
  }

  /* ================= UI ================= */
  return (
    <Box p={6} maxW="800px" mx="auto">
      <HStack justify="space-between" mb={1}>
        <Heading size="md">PM Execution</Heading>
        <Button variant="outline" size="sm" onClick={() => navigate("/biomedical/pm/assigned-tasks")}>
          Back to Tasks
        </Button>
      </HStack>

      <Text fontSize="sm" color="gray.500" mb={3}>
        Maintenance Log ID: {pmData.maintenance_log_id}
      </Text>

      <Badge
        colorScheme={isAlreadyCompleted ? "green" : "orange"}
        mb={4}
        fontSize="sm"
        px={3}
        py={1}
      >
        {pmData.pm_status}
      </Badge>

      <Divider mb={4} />

      {/* Asset Details */}
      <VStack align="start" spacing={2}>
        <Heading size="sm">Asset Details</Heading>
        <Text><strong>Asset Code:</strong> {pmData.asset_code || "N/A"}</Text>
        <Text><strong>Asset Name:</strong> {pmData.asset_name || "N/A"}</Text>
        <Text><strong>Model:</strong> {pmData.model || "N/A"}</Text>
        <Text><strong>Serial Number:</strong> {pmData.serial_number || "N/A"}</Text>
      </VStack>

      <Divider my={4} />

      {/* Maintenance Details */}
      <VStack align="start" spacing={2}>
        <Heading size="sm">Maintenance Details</Heading>
        <Text><strong>Frequency:</strong> {pmData.frequency_name || "N/A"}</Text>
        <Text>
          <strong>Started At:</strong>{" "}
          {pmData.start_time
            ? new Date(pmData.start_time).toLocaleString()
            : "N/A"}
        </Text>
      </VStack>

      <Divider my={4} />

      {/* Remarks */}
      <VStack align="start" spacing={2} w="full">
        <Heading size="sm">Work Remarks {isAlreadyCompleted ? "" : "(Optional)"}</Heading>
        <Textarea
          placeholder="Describe work done, pending tasks, issues, or observations..."
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          resize="vertical"
          isReadOnly={isAlreadyCompleted}
          w="full"
        />
      </VStack>

      <Divider my={6} />

      {/* Actions */}
      {isAlreadyCompleted ? (
        <Text color="green.600" fontWeight="medium">
          This PM has been completed. No further actions available.
        </Text>
      ) : (
        <HStack spacing={4}>
          <Button
            colorScheme="blue"
            isLoading={isSavingProgress}
            isDisabled={isCompleting}
            onClick={handleSaveProgress}
          >
            Save Progress
          </Button>

          <Button
            colorScheme="green"
            isLoading={isCompleting}
            isDisabled={isSavingProgress}
            onClick={onConfirmOpen}
          >
            Complete PM
          </Button>
        </HStack>
      )}

      {/* Complete PM Confirmation Dialog */}
      <AlertDialog
        isOpen={isConfirmOpen}
        leastDestructiveRef={cancelRef}
        onClose={onConfirmClose}
        isCentered
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Complete PM
            </AlertDialogHeader>
            <AlertDialogBody>
              Are you sure you want to mark this PM as completed? This action cannot be undone and will advance the next scheduled PM date.
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onConfirmClose}>
                Cancel
              </Button>
              <Button colorScheme="green" onClick={handleCompletePM} ml={3}>
                Yes, Complete PM
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default PMExecution;
