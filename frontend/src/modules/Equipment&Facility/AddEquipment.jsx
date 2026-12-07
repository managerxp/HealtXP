import React, { useState, useEffect } from "react";
import {
  Box, Container, Heading, FormControl, FormLabel, Input, Button,
  Card, CardHeader, CardBody, SimpleGrid, Textarea, useToast, Flex,
  IconButton, Select as ChakraSelect
} from "@chakra-ui/react";
import Select from "react-select";
import { FiPlus } from "react-icons/fi";
//import { CategoryAPI, EquipmentAPI } from "../../utils/api"; // replace with your API utils

const customSelectStyles = {
  control: (provided) => ({ ...provided, minHeight: '36px', height: '36px', fontSize: '14px' }),
  menu: (provided) => ({ ...provided, zIndex: 9999 }),
  menuPortal: (provided) => ({ ...provided, zIndex: 9999 })
};

const AddEquipment = () => {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    equipmentId: "",
    category: null,
    equipmentName: "",
    serialNumber: "",
    model: "",
    warrantyPeriod: "",
    warrantyExpiry: "",
    amc: false,
    amcExpiry: "",
    currentStatus: { value: "Active", label: "Active" },
    technicalSpecs: "",
    remarks: ""
  });

  const statusOptions = [
    { value: "Active", label: "Active" },
    { value: "Under Maintenance", label: "Under Maintenance" },
    { value: "Retired", label: "Retired" },
    { value: "Damaged", label: "Damaged" }
  ];

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await CategoryAPI.getAllCategories();
        setCategories((res.data || []).map(c => ({ value: c.category_id, label: c.category_name })));
      } catch (err) {
        toast({ title: "Error fetching categories", status: "error", duration: 3000 });
      }
    };
    fetchCategories();
  }, [toast]);

  const handleSubmit = async () => {
    if (!formData.equipmentId.trim()) return toast({ title: "Equipment ID required", status: "error", duration: 3000 });
    if (!formData.category) return toast({ title: "Category required", status: "error", duration: 3000 });
    if (!formData.equipmentName.trim()) return toast({ title: "Equipment Name required", status: "error", duration: 3000 });

    const payload = {
      equipment_id: formData.equipmentId.trim(),
      category_id: formData.category.value,
      equipment_name: formData.equipmentName.trim(),
      serial_number: formData.serialNumber.trim(),
      model: formData.model.trim(),
      warranty_period: formData.warrantyPeriod || null,
      warranty_expiry: formData.warrantyExpiry || null,
      amc: formData.amc,
      amc_expiry: formData.amc ? formData.amcExpiry : null,
      current_status: formData.currentStatus.value,
      technical_specs: formData.technicalSpecs.trim(),
      remarks: formData.remarks.trim()
    };

    setSubmitting(true);
    try {
      await EquipmentAPI.addEquipment(payload);
      toast({ title: "Equipment added successfully", status: "success", duration: 3000 });
      setFormData({
        equipmentId: "",
        category: null,
        equipmentName: "",
        serialNumber: "",
        model: "",
        warrantyPeriod: "",
        warrantyExpiry: "",
        amc: false,
        amcExpiry: "",
        currentStatus: { value: "Active", label: "Active" },
        technicalSpecs: "",
        remarks: ""
      });
    } catch (err) {
      toast({ title: err.response?.data?.message || "Server error", status: "error", duration: 3000 });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box bg="gray.50" minH="100vh" py={6}>
      <Container maxW="container.md">
        <Heading mb={6} display="flex" alignItems="center" color="gray.700">
          <FiPlus style={{ marginRight: "10px", color: "#3182CE" }} /> Add Equipment
        </Heading>

        <Card shadow="md" mb={6} borderRadius="md">
          <CardBody>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
              <FormControl isRequired>
                <FormLabel>Equipment ID</FormLabel>
                <Input
                  value={formData.equipmentId}
                  onChange={e => setFormData({ ...formData, equipmentId: e.target.value.toUpperCase() })}
                  size="sm"
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel>Category</FormLabel>
                <Select
                  options={categories}
                  value={formData.category}
                  onChange={opt => setFormData({ ...formData, category: opt })}
                  placeholder="Select category"
                  styles={customSelectStyles}
                  menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel>Equipment Name</FormLabel>
                <Input
                  value={formData.equipmentName}
                  onChange={e => setFormData({ ...formData, equipmentName: e.target.value })}
                  size="sm"
                />
              </FormControl>

              <FormControl>
                <FormLabel>Serial Number</FormLabel>
                <Input
                  value={formData.serialNumber}
                  onChange={e => setFormData({ ...formData, serialNumber: e.target.value })}
                  size="sm"
                />
              </FormControl>

              <FormControl>
                <FormLabel>Model / Version</FormLabel>
                <Input
                  value={formData.model}
                  onChange={e => setFormData({ ...formData, model: e.target.value })}
                  size="sm"
                />
              </FormControl>

              <FormControl>
                <FormLabel>Warranty Period (months)</FormLabel>
                <Input
                  type="number"
                  value={formData.warrantyPeriod}
                  onChange={e => setFormData({ ...formData, warrantyPeriod: e.target.value })}
                  size="sm"
                />
              </FormControl>

              <FormControl>
                <FormLabel>Warranty Expiry Date</FormLabel>
                <Input
                  type="date"
                  value={formData.warrantyExpiry}
                  onChange={e => setFormData({ ...formData, warrantyExpiry: e.target.value })}
                  size="sm"
                />
              </FormControl>

              <FormControl>
                <FormLabel>AMC</FormLabel>
                <ChakraSelect
                  value={formData.amc ? "Yes" : "No"}
                  onChange={e => setFormData({ ...formData, amc: e.target.value === "Yes" })}
                  size="sm"
                >
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </ChakraSelect>
              </FormControl>

              {formData.amc && (
                <FormControl>
                  <FormLabel>AMC Expiry Date</FormLabel>
                  <Input
                    type="date"
                    value={formData.amcExpiry}
                    onChange={e => setFormData({ ...formData, amcExpiry: e.target.value })}
                    size="sm"
                  />
                </FormControl>
              )}

              <FormControl>
                <FormLabel>Current Status</FormLabel>
                <Select
                  options={statusOptions}
                  value={formData.currentStatus}
                  onChange={opt => setFormData({ ...formData, currentStatus: opt })}
                  styles={customSelectStyles}
                  menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                />
              </FormControl>

              <FormControl colSpan={2}>
                <FormLabel>Technical Specifications</FormLabel>
                <Textarea
                  value={formData.technicalSpecs}
                  onChange={e => setFormData({ ...formData, technicalSpecs: e.target.value })}
                  rows={3}
                  size="sm"
                />
              </FormControl>

              <FormControl colSpan={2}>
                <FormLabel>Remarks / Notes</FormLabel>
                <Textarea
                  value={formData.remarks}
                  onChange={e => setFormData({ ...formData, remarks: e.target.value })}
                  rows={2}
                  size="sm"
                />
              </FormControl>
            </SimpleGrid>

            <Button
              mt={4}
              colorScheme="blue"
              size="sm"
              isLoading={submitting}
              onClick={handleSubmit}
            >
              Add Equipment
            </Button>
          </CardBody>
        </Card>
      </Container>
    </Box>
  );
};

export default AddEquipment;
