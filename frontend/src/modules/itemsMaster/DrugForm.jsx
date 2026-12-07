import React from 'react';
import {
  Grid,
  GridItem,
  FormControl,
  FormLabel,
  Input,
  Select,
  Button,
  VStack,
  HStack,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  useToast,
  Box,
  Text,
  FormErrorMessage  
} from '@chakra-ui/react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { createDrug, updateDrug } from './Services';

const drugSchema = Yup.object({
  generic_name: Yup.string().required('Generic name is required'),
  scientific_name: Yup.string().required('Scientific name is required'),
  brand_name: Yup.string().required('Brand name is required'),
  strength: Yup.string().required('Strength is required'),
  form_type: Yup.string().required('Form type is required'),
  pack_size: Yup.number().min(1, 'Pack size must be at least 1'),
  unit_type: Yup.string(),
  manufacturer: Yup.string().required('Manufacturer is required'),
  schedule_type: Yup.string().required('Schedule type is required'),
  reorder_level: Yup.number().min(0, 'Reorder level cannot be negative'),
  quantity_unit: Yup.string()
});

const DrugForm = ({ drug, onSuccess, onCancel }) => {
  const toast = useToast();
  const [loading, setLoading] = React.useState(false);

  const formik = useFormik({
    initialValues: {
      generic_name: drug?.generic_name || '',
      scientific_name: drug?.scientific_name || '',
      brand_name: drug?.brand_name || '',
      strength: drug?.strength || '',
      form_type: drug?.form_type || '',
      pack_size: drug?.pack_size || '',
      unit_type: drug?.unit_type || '',
      manufacturer: drug?.manufacturer || '',
      schedule_type: drug?.schedule_type || '',
      reorder_level: drug?.reorder_level || '',
      quantity_unit: drug?.quantity_unit || ''
    },
    validationSchema: drugSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const response = drug 
          ? await updateDrug(drug.drug_id, values)
          : await createDrug(values);
        
        if (response.success) {
          onSuccess();
        }
      } catch (error) {
        toast({
          title: `Error ${drug ? 'updating' : 'creating'} drug`,
          status: 'error',
          duration: 3000,
          isClosable: true
        });
      } finally {
        setLoading(false);
      }
    }
  });

  const formTypes = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Ointment', 'Cream', 'Drops', 'Inhaler'];
  const scheduleTypes = ['H', 'H1', 'X', 'X1', 'Schedule G', 'Schedule H', 'Non-Scheduled'];
  const unitTypes = ['strip', 'bottle', 'tube', 'vial', 'pack', 'box'];
  const quantityUnits = ['mg', 'ml', 'g', 'IU', 'mcg', 'tablets', 'capsules', 'units', 'puffs', 'drops'];

  return (
    <Box bg="white" p={6}>
      <form onSubmit={formik.handleSubmit}>
        <VStack spacing={6} align="stretch">
          <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={6}>
            {/* Generic Name */}
            <FormControl isInvalid={formik.touched.generic_name && formik.errors.generic_name}>
              <FormLabel color="gray.700">Generic Name *</FormLabel>
              <Input
                name="generic_name"
                value={formik.values.generic_name}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="Enter generic name"
                bg="white"
                borderColor="gray.300"
              />
              <FormErrorMessage>{formik.errors.generic_name}</FormErrorMessage>
            </FormControl>

            {/* Scientific Name */}
            <FormControl isInvalid={formik.touched.scientific_name && formik.errors.scientific_name}>
              <FormLabel color="gray.700">Scientific Name *</FormLabel>
              <Input
                name="scientific_name"
                value={formik.values.scientific_name}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="Enter scientific name"
                bg="white"
                borderColor="gray.300"
              />
              <FormErrorMessage>{formik.errors.scientific_name}</FormErrorMessage>
            </FormControl>

            {/* Brand Name */}
            <FormControl isInvalid={formik.touched.brand_name && formik.errors.brand_name}>
              <FormLabel color="gray.700">Brand Name *</FormLabel>
              <Input
                name="brand_name"
                value={formik.values.brand_name}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="Enter brand name"
                bg="white"
                borderColor="gray.300"
              />
              <FormErrorMessage>{formik.errors.brand_name}</FormErrorMessage>
            </FormControl>

            {/* Strength */}
            <FormControl isInvalid={formik.touched.strength && formik.errors.strength}>
              <FormLabel color="gray.700">Strength *</FormLabel>
              <Input
                name="strength"
                value={formik.values.strength}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="e.g., 500mg, 10mg/ml"
                bg="white"
                borderColor="gray.300"
              />
              <FormErrorMessage>{formik.errors.strength}</FormErrorMessage>
            </FormControl>

            {/* Form Type */}
            <FormControl isInvalid={formik.touched.form_type && formik.errors.form_type}>
              <FormLabel color="gray.700">Form Type *</FormLabel>
              <Select
                name="form_type"
                value={formik.values.form_type}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="Select form type"
                bg="white"
                borderColor="gray.300"
              >
                {formTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </Select>
              <FormErrorMessage>{formik.errors.form_type}</FormErrorMessage>
            </FormControl>

            {/* Manufacturer */}
            <FormControl isInvalid={formik.touched.manufacturer && formik.errors.manufacturer}>
              <FormLabel color="gray.700">Manufacturer *</FormLabel>
              <Input
                name="manufacturer"
                value={formik.values.manufacturer}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="Enter manufacturer name"
                bg="white"
                borderColor="gray.300"
              />
              <FormErrorMessage>{formik.errors.manufacturer}</FormErrorMessage>
            </FormControl>

            {/* Pack Size */}
            <FormControl>
              <FormLabel color="gray.700">Pack Size</FormLabel>
              <NumberInput
                value={formik.values.pack_size}
                onChange={(value) => formik.setFieldValue('pack_size', value)}
                min={1}
              >
                <NumberInputField
                  name="pack_size"
                  bg="white"
                  borderColor="gray.300"
                />
                <NumberInputStepper>
                  <NumberIncrementStepper />
                  <NumberDecrementStepper />
                </NumberInputStepper>
              </NumberInput>
            </FormControl>

            {/* Quantity Unit */}
            <FormControl>
              <FormLabel color="gray.700">Quantity Unit</FormLabel>
              <Select
                name="quantity_unit"
                value={formik.values.quantity_unit}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="Select quantity unit"
                bg="white"
                borderColor="gray.300"
              >
                {quantityUnits.map(unit => (
                  <option key={unit} value={unit}>{unit}</option>
                ))}
              </Select>
            </FormControl>

            {/* Unit Type */}
            <FormControl>
              <FormLabel color="gray.700">Unit Type</FormLabel>
              <Select
                name="unit_type"
                value={formik.values.unit_type}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="Select unit type"
                bg="white"
                borderColor="gray.300"
              >
                {unitTypes.map(unit => (
                  <option key={unit} value={unit}>{unit}</option>
                ))}
              </Select>
            </FormControl>

            {/* Schedule Type */}
            <FormControl isInvalid={formik.touched.schedule_type && formik.errors.schedule_type}>
              <FormLabel color="gray.700">Schedule Type *</FormLabel>
              <Select
                name="schedule_type"
                value={formik.values.schedule_type}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="Select schedule type"
                bg="white"
                borderColor="gray.300"
              >
                {scheduleTypes.map(schedule => (
                  <option key={schedule} value={schedule}>{schedule}</option>
                ))}
              </Select>
              <FormErrorMessage>{formik.errors.schedule_type}</FormErrorMessage>
            </FormControl>

            {/* Reorder Level */}
            <FormControl>
              <FormLabel color="gray.700">Reorder Level</FormLabel>
              <NumberInput
                value={formik.values.reorder_level}
                onChange={(value) => formik.setFieldValue('reorder_level', value)}
                min={0}
              >
                <NumberInputField
                  name="reorder_level"
                  bg="white"
                  borderColor="gray.300"
                />
                <NumberInputStepper>
                  <NumberIncrementStepper />
                  <NumberDecrementStepper />
                </NumberInputStepper>
              </NumberInput>
            </FormControl>
          </Grid>

          {/* Auto-generated Info */}
          {drug && (
            <Box p={4} bg="blue.50" borderRadius="md" border="1px" borderColor="blue.200">
              <Text fontWeight="medium" color="blue.800">Drug Code: {drug.drug_code}</Text>
              <Text fontSize="sm" color="blue.600" mt={1}>
                This code is auto-generated and cannot be changed
              </Text>
            </Box>
          )}

          {/* Action Buttons */}
          <HStack justify="flex-end" spacing={4} pt={4}>
            <Button
              variant="outline"
              onClick={onCancel}
              borderColor="gray.300"
              color="gray.600"
              _hover={{ bg: 'gray.50' }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              colorScheme="blue"
              isLoading={loading}
              loadingText={drug ? "Updating..." : "Creating..."}
              bg="blue.600"
              _hover={{ bg: 'blue.700' }}
            >
              {drug ? 'Update Drug' : 'Create Drug'}
            </Button>
          </HStack>
        </VStack>
      </form>
    </Box>
  );
};

export default DrugForm;