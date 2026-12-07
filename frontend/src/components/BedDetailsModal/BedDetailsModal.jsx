// components/BedDetailsModal.jsx
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  Flex,
  Text,
  Badge,
  Box,
  Button,
  VStack,
  HStack,
  Divider,
  Icon,
  FormControl,
  FormLabel,
  Select,
  Textarea,
  useDisclosure,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
} from "@chakra-ui/react";
import { useState, useRef } from "react";
import {
  FaBed,
  FaEdit,
  FaTrash,
  FaDoorOpen,
  FaBuilding,
  FaLayerGroup,
  FaSave,
  FaTimes,
} from "react-icons/fa";

const BedDetailsModal = ({
  isOpen,
  onClose,
  bed,
  onEdit,
  onDelete,
  onSave,
  onCancelEdit,
  onEditChange,
  editingBed,
  isLoading = false,
  locationInfo,
}) => {
  const [isEditMode, setIsEditMode] = useState(false);
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();
  const cancelRef = useRef();

  if (!bed) return null;

  const statusColor = getStatusColor(bed.status);
  const isEditing = editingBed?.bedId === bed.bed_id;

  const handleEditClick = () => {
    setIsEditMode(true);
    onEdit(bed);
  };

  const handleSaveClick = () => {
    onSave(bed.bed_id);
    setIsEditMode(false);
  };

  const handleCancelClick = () => {
    setIsEditMode(false);
    onCancelEdit();
  };

  const handleDeleteConfirm = () => {
    onDelete(bed.bed_id);
    onDeleteClose();
    onClose();
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl" boxShadow="2xl">
          <ModalHeader pb={3}>
            <Flex align="center" justify="space-between">
              <Flex align="center">
                <Icon as={FaBed} color="blue.500" mr={3} />
                <Text>{isEditMode ? "Edit Bed" : "Bed Details"}</Text>
              </Flex>
              {isEditMode && (
                <Badge colorScheme="blue" variant="subtle" mr={8} mb={1.5}>
                  Editing
                </Badge>
              )}
            </Flex>
          </ModalHeader>
          <ModalCloseButton size="lg" isDisabled={isLoading} />

          <ModalBody pb={6}>
            {isEditMode ? (
              // Edit Mode
              <VStack spacing={4} align="stretch">
                {/* Bed Basic Info - Read Only */}
                <Box p={4} bg="gray.50" borderRadius="lg">
                  <Flex justify="space-between" align="center">
                    <Text fontSize="2xl" fontWeight="bold" color="gray.800">
                      {bed.bed_number}
                    </Text>
                    <Badge colorScheme="blue" variant="subtle" fontSize="sm">
                      {bed.bed_type} Bed
                    </Badge>
                  </Flex>
                </Box>

                {/* Editable Fields */}
                <VStack spacing={4} align="stretch">
                  {/* Bed Type */}
                  <FormControl>
                    <FormLabel fontWeight="semibold" color="gray.700">
                      Bed Type
                    </FormLabel>
                    <Select
                      value={editingBed?.editingData?.bed_type || bed.bed_type}
                      onChange={(e) => onEditChange("bed_type", e.target.value)}
                      size="md"
                      bg="white"
                    >
                      <option value="Regular">Regular</option>
                      <option value="ICU">ICU</option>
                      <option value="Pediatric">Pediatric</option>
                      <option value="Neuro">Neuro</option>
                      <option value="VIP">VIP</option>
                      <option value="Isolation">Isolation</option>
                      <option value="Maternity">Maternity</option>
                    </Select>
                  </FormControl>

                  {/* Status */}
                  <FormControl>
                    <FormLabel fontWeight="semibold" color="gray.700">
                      Status
                    </FormLabel>
                    <Select
                      value={editingBed?.editingData?.status || bed.status}
                      onChange={(e) => onEditChange("status", e.target.value)}
                      size="md"
                      bg="white"
                    >
                      <option value="Available">Available</option>
                      <option value="Occupied">Occupied</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Cleaning">Cleaning</option>
                      {/* <option value="Reserved">Reserved</option> */}
                    </Select>
                  </FormControl>

                  {/* Description */}
                  <FormControl>
                    <FormLabel fontWeight="semibold" color="gray.700">
                      Description
                    </FormLabel>
                    <Textarea
                      value={editingBed?.editingData?.description ?? ""}
                      onChange={(e) =>
                        onEditChange("description", e.target.value)
                      }
                      placeholder="Enter bed description..."
                      size="md"
                      bg="white"
                      rows={3}
                    />
                  </FormControl>
                </VStack>

                {/* Edit Action Buttons */}
                <HStack spacing={3} justify="flex-end" mt={4}>
                  <Button
                    variant="outline"
                    size="md"
                    leftIcon={<FaTimes />}
                    onClick={handleCancelClick}
                    isDisabled={isLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    colorScheme="blue"
                    size="md"
                    leftIcon={<FaSave />}
                    onClick={handleSaveClick}
                    isLoading={isLoading}
                    loadingText="Saving..."
                  >
                    Save Changes
                  </Button>
                </HStack>
              </VStack>
            ) : (
              // View Mode
              <VStack spacing={4} align="stretch">
                {/* Bed Basic Info */}
                <Box
                  p={4}
                  bg={`${statusColor}.50`}
                  borderRadius="lg"
                  borderLeft="4px solid"
                  borderLeftColor={`${statusColor}.400`}
                >
                  <Flex justify="space-between" align="center" mb={2}>
                    <Text fontSize="2xl" fontWeight="bold" color="gray.800">
                      {bed.bed_number}
                    </Text>
                    <Badge
                      colorScheme={statusColor}
                      variant="solid"
                      fontSize="sm"
                      px={3}
                      py={1}
                      borderRadius="full"
                    >
                      {bed.status}
                    </Badge>
                  </Flex>

                  <Badge colorScheme="blue" variant="subtle" fontSize="sm">
                    {bed.bed_type} Bed
                  </Badge>
                </Box>

                {/* Location Information */}
                {locationInfo && (
                  <>
                    <Divider />
                    <Box>
                      <Text fontWeight="semibold" color="gray.700" mb={3}>
                        Location
                      </Text>
                      <VStack spacing={2} align="stretch">
                        {locationInfo.building && (
                          <Flex align="center">
                            <Icon
                              as={FaBuilding}
                              color="blue.500"
                              mr={3}
                              w={4}
                              h={4}
                            />
                            <Text fontSize="sm" color="gray.600">
                              <Text as="span" fontWeight="medium">
                                Building:
                              </Text>{" "}
                              {locationInfo.building}
                            </Text>
                          </Flex>
                        )}
                        {locationInfo.floor && (
                          <Flex align="center">
                            <Icon
                              as={FaLayerGroup}
                              color="green.500"
                              mr={3}
                              w={4}
                              h={4}
                            />
                            <Text fontSize="sm" color="gray.600">
                              <Text as="span" fontWeight="medium">
                                Floor:
                              </Text>{" "}
                              {locationInfo.floor}
                            </Text>
                          </Flex>
                        )}
                        {locationInfo.ward && (
                          <Flex align="center">
                            <Icon
                              as={FaDoorOpen}
                              color="orange.500"
                              mr={3}
                              w={4}
                              h={4}
                            />
                            <Text fontSize="sm" color="gray.600">
                              <Text as="span" fontWeight="medium">
                                Ward:
                              </Text>{" "}
                              {locationInfo.ward}
                            </Text>
                          </Flex>
                        )}
                        {locationInfo.room && (
                          <Flex align="center">
                            <Icon
                              as={FaDoorOpen}
                              color="green.500"
                              mr={3}
                              w={4}
                              h={4}
                            />
                            <Text fontSize="sm" color="gray.600">
                              <Text as="span" fontWeight="medium">
                                Room:
                              </Text>{" "}
                              {locationInfo.room}
                            </Text>
                          </Flex>
                        )}
                      </VStack>
                    </Box>
                  </>
                )}

                {/* Description */}
                {bed.description && (
                  <>
                    <Divider />
                    <Box>
                      <Text fontWeight="semibold" color="gray.700" mb={2}>
                        Description
                      </Text>
                      <Text
                        fontSize="sm"
                        color="gray.600"
                        p={3}
                        bg="gray.50"
                        borderRadius="md"
                      >
                        {bed.description}
                      </Text>
                    </Box>
                  </>
                )}

                {/* Additional Information */}
                <Box>
                  <Text fontWeight="semibold" color="gray.700" mb={2}>
                    Additional Info
                  </Text>
                  <Flex gap={6}>
                    <Box>
                      <Text fontSize="xs" color="gray.500">
                        Bed ID
                      </Text>
                      <Text fontSize="sm" fontWeight="medium">
                        {bed.bed_id}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">
                        Last Updated
                      </Text>
                      <Text fontSize="sm" fontWeight="medium">
                        {bed.last_updated
                          ? new Date(bed.last_updated).toLocaleDateString()
                          : "N/A"}
                      </Text>
                    </Box>
                  </Flex>
                </Box>

                {/* Action Buttons */}
                <Divider />
                <HStack spacing={3} justify="flex-end">
                  <Button
                    variant="outline"
                    colorScheme="red"
                    size="md"
                    leftIcon={<FaTrash />}
                    onClick={onDeleteOpen}
                  >
                    Delete
                  </Button>
                  <Button
                    colorScheme="blue"
                    size="md"
                    leftIcon={<FaEdit />}
                    onClick={handleEditClick}
                  >
                    Edit Bed
                  </Button>
                </HStack>
              </VStack>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Delete Bed
            </AlertDialogHeader>
            <AlertDialogBody>
              Are you sure you want to delete bed{" "}
              <strong>{bed.bed_number}</strong>? This action cannot be undone.
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onDeleteClose}>
                Cancel
              </Button>
              <Button colorScheme="red" onClick={handleDeleteConfirm} ml={3}>
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </>
  );
};

// Helper function for status colors
const getStatusColor = (status) => {
  const colors = {
    Available: "green",
    Occupied: "red",
    Maintenance: "orange",
    Reserved: "blue",
    Cleaning: "purple",
  };
  return colors[status] || "gray";
};

export default BedDetailsModal;
