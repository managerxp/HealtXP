// CategoryModal.jsx
import React, { useEffect } from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Button,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  VStack,
  useToast,
} from "@chakra-ui/react";
import { useForm } from "react-hook-form";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";

const AddCategoryModal = ({
  isOpen,
  onClose,
  mode = "create",
  category = null,
  onSave,
}) => {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();

  // Reset form when modal opens/closes or category changes
  useEffect(() => {
    if (isOpen) {
      if (mode === "edit" && category) {
        reset({
          name: category.category_name || "",
        });
      } else {
        reset({
          name: "",
        });
      }
    }
  }, [isOpen, mode, category, reset]);

  const onSubmit = async (data) => {
    try {
      const response = await onSave(data, mode);
      
      if (response?.data?.success) {
        toast({
          title: `Category ${
            mode === "create" ? "created" : "updated"
          } successfully.`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        onClose();
        reset();
      }
    } catch (error) {
      toast({
        title: `Failed to ${mode === "create" ? "create" : "update"} category.`,
        description: error.response?.data?.error,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  if (isSubmitting) return <OverlaySpinner />;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          {mode === "create" ? "Create New Category" : "Edit Category"}
        </ModalHeader>
        <ModalCloseButton />

        <form onSubmit={handleSubmit(onSubmit)}>
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isInvalid={errors.name} isRequired>
                <FormLabel>Category Name</FormLabel>
                <Input
                  placeholder="Enter category name"
                  {...register("name", {
                    required: "Category name is required",
                    minLength: {
                      value: 2,
                      message: "Name must be at least 2 characters",
                    },
                  })}
                />
                {errors.name && (
                  <div
                    style={{ color: "red", fontSize: "14px", marginTop: "4px" }}
                  >
                    {errors.name.message}
                  </div>
                )}
              </FormControl>
            </VStack>
          </ModalBody>

          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              type="submit"
              isLoading={isSubmitting}
              loadingText={mode === "create" ? "Creating..." : "Saving..."}
            >
              {mode === "create" ? "Create Category" : "Save Changes"}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
};

export default AddCategoryModal;
