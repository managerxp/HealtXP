// components/EditScheduleModal.jsx
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Button,
  VStack,
  HStack,
  Text,
  Badge,
  Box,
  Icon,
  Flex,
  Alert,
  AlertIcon,
  Divider,
} from "@chakra-ui/react";
import { useState } from "react";
import { FaClock, FaMapMarkerAlt, FaEdit, FaCalendar } from "react-icons/fa";
import WorkLocationModal from "../WorkLocationModal/WorkLocationModal";
import { useEffect } from "react";

const EditScheduleModal = ({
  isOpen,
  onClose,
  scheduleDetail,
  onSave,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    start_time: "",
    end_time: "",
    notes: "",
    work_location_id: null,
    full_location_text: "",
  });

  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [selectedPrevLocationId, setSelectedPrevLocationId] = useState(null);

  //useState for new location
  const [newLocation, setNewLocation] = useState(null);

  // Initialize form data when modal opens or scheduleDetail changes
  useEffect(() => {
    if (scheduleDetail && isOpen) {
      setFormData({
        start_time: scheduleDetail.start_time?.substring(0, 5) || "", // Remove seconds
        end_time: scheduleDetail.end_time?.substring(0, 5) || "", // Remove seconds
        notes: scheduleDetail.notes || "",
        work_location_id: scheduleDetail.work_location_id,
        full_location_text: scheduleDetail?.full_location_text || "",
      });
    }
  }, [scheduleDetail, isOpen]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleLocationSelect = (locationData) => {
    // Update form data with new location
    // console.log(locationData);
    setNewLocation(locationData);

    setFormData((prev) => ({
      ...prev,
      //   work_location_id:
      //     locationData.ward?.ward_code || locationData.room?.room_code,
      full_location_text: locationData?.selectedLocationText,
    }));
    setIsLocationModalOpen(false);
  };

  const handleSave = () => {
    // Convert times back to full format if needed
    const saveData = {
      ...formData,
      start_time: formData.start_time ? `${formData.start_time}:00` : null,
      end_time: formData.end_time ? `${formData.end_time}:00` : null,
      ...(selectedPrevLocationId && {
        existingLocation: selectedPrevLocationId,
      }),
      ...(newLocation && { newLocation: newLocation }),
    };

    onSave(scheduleDetail.detail_id, saveData);
  };

  const handleClose = () => {
    setFormData({
      start_time: "",
      end_time: "",
      notes: "",
      work_location_id: null,
      full_location_text: "",
    });
    onClose();
  };

  //function to store selected previous work location details
  const handlePrevLocationSelect = (prevLocation) => {
    setSelectedPrevLocationId(prevLocation);
    // console.log(prevLocation);
    setFormData((prev) => ({
      ...prev,
      full_location_text: prevLocation?.location_text,
    }));
    setIsLocationModalOpen(false);
  };

  if (!scheduleDetail) return null;

  return (
    <>
      <Modal isOpen={isOpen} onClose={handleClose} size="lg" isCentered>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            <Flex align="center" gap={2}>
              <Icon as={FaEdit} color="blue.500" />
              <Text>Edit Shift Details</Text>
            </Flex>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody>
            <VStack spacing={4} align="stretch">
              {/* Read-only Information */}
              <Alert status="info" borderRadius="md" fontSize="sm">
                <AlertIcon />
                <Box>
                  <Text fontWeight="medium">Shift Information</Text>
                  <Text fontSize="xs">
                    Date: {scheduleDetail.date} • Schedule ID:{" "}
                    {scheduleDetail.schedule_id}
                  </Text>
                </Box>
              </Alert>

              {/* Date - Read Only */}
              <FormControl>
                <FormLabel fontWeight="semibold" color="gray.700">
                  <HStack spacing={2}>
                    <Icon as={FaCalendar} color="gray.500" />
                    <Text>Date</Text>
                  </HStack>
                </FormLabel>
                <Input
                  value={scheduleDetail.date}
                  isReadOnly
                  bg="gray.50"
                  borderColor="gray.200"
                  color="gray.700"
                />
              </FormControl>

              <Divider />

              {/* Editable Time Fields */}
              <HStack spacing={4}>
                {/* Start Time */}
                <FormControl flex={1}>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    <HStack spacing={2}>
                      <Icon as={FaClock} color="green.500" />
                      <Text>Start Time</Text>
                    </HStack>
                  </FormLabel>
                  <Input
                    type="time"
                    value={formData.start_time}
                    onChange={(e) =>
                      handleInputChange("start_time", e.target.value)
                    }
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="green.500"
                  />
                </FormControl>

                {/* End Time */}
                <FormControl flex={1}>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    <HStack spacing={2}>
                      <Icon as={FaClock} color="red.500" />
                      <Text>End Time</Text>
                    </HStack>
                  </FormLabel>
                  <Input
                    type="time"
                    value={formData.end_time}
                    onChange={(e) =>
                      handleInputChange("end_time", e.target.value)
                    }
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="red.500"
                  />
                </FormControl>
              </HStack>

              {/* Work Location */}
              <FormControl>
                <FormLabel fontWeight="semibold" color="gray.700">
                  <HStack spacing={2}>
                    <Icon as={FaMapMarkerAlt} color="blue.500" />
                    <Text>Work Location</Text>
                  </HStack>
                </FormLabel>

                {formData?.full_location_text ? (
                  <Box
                    p={3}
                    bg="blue.50"
                    border="1px solid"
                    borderColor="blue.200"
                    borderRadius="md"
                  >
                    <Text fontSize="sm" color="gray.800" mb={2}>
                      {formData?.full_location_text}
                    </Text>
                    <Button
                      size="sm"
                      colorScheme="blue"
                      variant="outline"
                      leftIcon={<FaEdit />}
                      onClick={() => setIsLocationModalOpen(true)}
                    >
                      Change Location
                    </Button>
                  </Box>
                ) : (
                  <Box
                    p={4}
                    bg="gray.50"
                    border="2px dashed"
                    borderColor="gray.300"
                    borderRadius="md"
                    textAlign="center"
                  >
                    <Text color="gray.500" mb={2} fontSize="sm">
                      No work location assigned
                    </Text>
                    <Button
                      size="sm"
                      colorScheme="blue"
                      variant="ghost"
                      leftIcon={<FaMapMarkerAlt />}
                      onClick={() => setIsLocationModalOpen(true)}
                    >
                      Assign Location
                    </Button>
                  </Box>
                )}

                {formData.work_location_id && (
                  <Text fontSize="xs" color="gray.500" mt={1}>
                    Location ID: {formData.work_location_id}
                  </Text>
                )}
              </FormControl>

              {/* Notes */}
              <FormControl>
                <FormLabel fontWeight="semibold" color="gray.700">
                  Notes
                </FormLabel>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => handleInputChange("notes", e.target.value)}
                  placeholder="Add any notes about this shift..."
                  bg="white"
                  borderColor="gray.300"
                  focusBorderColor="blue.500"
                  rows={3}
                  resize="vertical"
                />
              </FormControl>

              {/* Summary of Changes */}
              {(formData.start_time !==
                scheduleDetail.start_time?.substring(0, 5) ||
                formData.end_time !==
                  scheduleDetail.end_time?.substring(0, 5) ||
                formData.notes !== scheduleDetail.notes ||
                formData.work_location_id !==
                  scheduleDetail.work_location_id) && (
                <Alert status="warning" borderRadius="md" fontSize="sm">
                  <AlertIcon />
                  <Text>You have unsaved changes</Text>
                </Alert>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter>
            <HStack spacing={3}>
              <Button
                variant="outline"
                onClick={handleClose}
                isDisabled={isLoading}
              >
                Cancel
              </Button>
              <Button
                colorScheme="blue"
                onClick={handleSave}
                isLoading={isLoading}
                loadingText="Saving..."
                leftIcon={<FaEdit />}
              >
                Save Changes
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Work Location Modal */}
      <WorkLocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onLocationSelect={handleLocationSelect}
        isLoading={false}
        selectedLocationId={selectedPrevLocationId}
        onPrevLocationSelect={handlePrevLocationSelect}
        setSelectedPrevLocationId={setSelectedPrevLocationId}
      />
    </>
  );
};

export default EditScheduleModal;
