import React, { useEffect, useState } from "react";
import {
  Box, Button, Flex, FormControl, FormLabel, NumberInput,
  NumberInputField, Textarea, Heading, Card, CardBody,
  Stack, Text, Table, Thead, Tbody, Tr, Th, Td,
  IconButton, Divider, useToast, Input
} from "@chakra-ui/react";

import Select from "react-select";
import { AddIcon, DeleteIcon } from "@chakra-ui/icons";

import {
  masterDataAPI,
  purchaseRequisitionAPI,
  itemsSubcategoryMasterAPI,
  itemMasterAPI,
  UOMMasterAPI,
  itemsCategoryAPI
} from "../../../utils/api.js";
import { useAuth } from "../../../context/AuthContext.jsx";

const PurchaseRequisitionCreate = () => {

  const toast = useToast();
  const { user } = useAuth();
  /* ------------------ STATES ------------------ */
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [uoms, setUoms] = useState([]);

  const [departmentId, setDepartmentId] = useState("");
  const [priority, setPriority] = useState("");
  const [justification, setJustification] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emptyRow = {
    categoryId: "",
    subCategoryId: "",
    itemId: "",
    uomId: "",
    pack_size: "",
    qty: 1,
    subCategories: [],
    items: []
  };

  const [prItems, setPrItems] = useState([emptyRow]);

  const hospital_id = user?.hospital_id;


  /* ------------------ LOAD INITIAL DATA ------------------ */
  useEffect(() => {
    loadMasters();
    fetchUoms();
  }, []);

  const loadMasters = async () => {
    try {
      const [deptRes, catRes] = await Promise.all([
        masterDataAPI.getAllDepartments(hospital_id),
        itemsCategoryAPI.getAllCategories(hospital_id),
      ]);

      setDepartments(deptRes.data?.departments || []);
      setCategories(catRes.data?.data || []);

    } catch (error) {
      toast({ title: "Failed to load data", status: "error" });
    }
  };

  const fetchUoms = async () => {
    try {
      const res = await UOMMasterAPI.getAllUOM();
      setUoms((res.data || []).filter(u => u.is_active));
    } catch {
      toast({ title: "Failed to load UOMs", status: "error" });
    }
  };


  /* ------------------ HELPERS ------------------ */

  const updateRow = (index, key, value) => {
    setPrItems(prev => {
      const rows = [...prev];
      rows[index] = { ...rows[index], [key]: value };
      return rows;
    });
  };

  const addRow = () => {
    setPrItems(prev => [...prev, { ...emptyRow }]);
  };

  const removeRow = (idx) => {
    setPrItems(prev => prev.filter((_, i) => i !== idx));
  };

  const isDuplicateItem = (itemId, idx) =>
    prItems.some((row, i) => row.itemId === itemId && i !== idx);


  /* ---------- FETCH SUBCATEGORIES ---------- */
  const fetchSubCategories = async (idx, categoryId) => {
    try {
      const res = await itemsSubcategoryMasterAPI.getSubCategoriesByCategory(categoryId);
      setPrItems(prev => {
        const rows = [...prev];
        rows[idx] = { ...rows[idx], subCategories: res.data?.data || [], items: [], subCategoryId: "", itemId: "", uomId: "", pack_size: "" };
        return rows;
      });
    } catch {
      toast({ title: "Failed to load subcategories", status: "error" });
    }
  };

  /* ---------- FETCH ITEMS ---------- */
  const fetchItems = async (idx, subCategoryId) => {
    try {
      const res = await itemMasterAPI.getItemWithSpecifications(subCategoryId);
      setPrItems(prev => {
        const rows = [...prev];
        rows[idx] = { ...rows[idx], items: res.data?.data || [], itemId: "", uomId: "", pack_size: "" };
        return rows;
      });
    } catch {
      toast({ title: "Failed to load items", status: "error" });
    }
  };


  /* ------------------ VALIDATION ------------------ */
  const validateForm = () => {
    if (!departmentId) {
      toast({ title: "Select Department", status: "warning" });
      return false;
    }
    if (!priority) {
      toast({ title: "Select Priority", status: "warning" });
      return false;
    }

    for (let row of prItems) {
      if (!row.categoryId || !row.subCategoryId || !row.itemId) {
        toast({ title: "Select all item fields", status: "warning" });
        return false;
      }
      if (!row.uomId) {
        toast({ title: "Select UoM for all items", status: "warning" });
        return false;
      }
      if (!row.pack_size) {
        toast({ title: "Enter Pack Size for all items", status: "warning" });
        return false;
      }
      if (!row.qty || Number(row.qty) <= 0) {
        toast({ title: "Quantity must be greater than 0", status: "warning" });
        return false;
      }
    }

    return true;
  };


  /* ------------------ RESET FORM ------------------ */
  const resetForm = () => {
    setDepartmentId("");
    setPriority("");
    setJustification("");
    setPrItems([{ ...emptyRow }]);
  };

  /* ------------------ SAVE PR ------------------ */
  const handleSave = async () => {
    if (!validateForm()) return;

    const payload = {
      department_id: departmentId,
      priority,
      justification,
      items: prItems.map(x => ({
        item_id: x.itemId,
        uom_id: x.uomId,
        pack_size: x.pack_size,
        qty: Number(x.qty)
      }))
    };

    setIsSubmitting(true);
    try {
      await purchaseRequisitionAPI.createRequisition(payload);
      toast({ title: "Requisition Created Successfully!", status: "success", duration: 4000, isClosable: true });
      resetForm();
    } catch (error) {
      toast({
        title: "Failed to create PR",
        description: error.response?.data?.error || error.message,
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };


  /* ------------------ UI ------------------ */

  return (
    <Box bg="#f7f9fc" minH="100vh" py={[4, 6]} px={[3, 6]}>

      <Flex direction={["column", "row"]} justify="space-between" align={["flex-start", "center"]} mb={6}>
        <Heading fontSize={["xl", "2xl"]} mb={[3, 0]}>
          Create Purchase Requisition
        </Heading>
      </Flex>

      <Card shadow="lg" borderRadius="lg" p={[3, 4]}>
        <CardBody>
          <Stack spacing={6}>

            {/* ====================== BASIC DETAILS ======================= */}

            <Box bg="white" p={[4, 5]} borderRadius="md" shadow="sm">
              <Text fontSize={["lg", "xl"]} fontWeight="bold" mb={4}>
                Basic Details
              </Text>

              <Flex direction={["column", "row"]} gap={6}>

                {/* Department */}
                <FormControl isRequired w={["100%", "50%", "33%"]}>
                  <FormLabel fontSize="sm">Department</FormLabel>
                  <Select
                    menuPortalTarget={document.body}
                    menuPosition="fixed"
                    styles={{
                      menuPortal: base => ({ ...base, zIndex: 999999 })
                    }}
                    options={departments.map(d => ({
                      value: d.dept_id,
                      label: d.department
                    }))}
                    value={
                      departmentId
                        ? {
                          value: departmentId,
                          label: departments.find(d => d.dept_id === departmentId)?.department
                        }
                        : null
                    }
                    onChange={(opt) => setDepartmentId(opt.value)}
                  />
                </FormControl>

                {/* Priority */}
                <FormControl isRequired w={["100%", "50%", "33%"]}>
                  <FormLabel fontSize="sm">Priority</FormLabel>
                  <Select
                    menuPortalTarget={document.body}
                    menuPosition="fixed"
                    styles={{
                      menuPortal: base => ({ ...base, zIndex: 999999 })
                    }}
                    options={["Low", "Medium", "High", "Urgent"].map(v => ({
                      value: v,
                      label: v
                    }))}
                    value={priority ? { value: priority, label: priority } : null}
                    onChange={(opt) => setPriority(opt.value)}
                  />
                </FormControl>

              </Flex>

              {/* Justification */}
              <FormControl mt={4}>
                <FormLabel fontSize="sm">Justification</FormLabel>
                <Textarea
                  rows={3}
                  fontSize="sm"
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                />
              </FormControl>
            </Box>

            {/* ====================== ITEMS TABLE ======================= */}

            <Box bg="white" p={[4, 5]} borderRadius="md" shadow="sm">

              <Flex direction={["column", "row"]} justify="space-between" align="center" mb={4} gap={3}>
                <Text fontSize={["lg", "xl"]} fontWeight="bold">Items</Text>

                <Button
                  leftIcon={<AddIcon />}
                  colorScheme="blue"
                  size="sm"
                  onClick={addRow}
                  width={["100%", "fit-content"]}
                >
                  Add Item
                </Button>
              </Flex>

              {/* SCROLLABLE TABLE */}
              <Box
                overflowX="auto"
                overflowY="auto"
                border="1px solid #E5E5E5"
                borderRadius="md"
                maxH="420px"
              >
                <Table size="sm">
                  <Thead bg="#f1f5f9" position="sticky" top={0} zIndex={10}>
                    <Tr>
                      <Th>#</Th>
                      <Th minW="180px">Category</Th>
                      <Th minW="180px">Sub Category</Th>
                      <Th minW="240px">Item</Th>
                      <Th minW="120px">UoM</Th>
                      <Th minW="150px">Pack Size</Th>
                      <Th minW="120px">Qty</Th>
                      <Th minW="100px" textAlign="center">Remove</Th>
                    </Tr>
                  </Thead>

                  <Tbody>
                    {prItems.map((row, idx) => (
                      <Tr key={idx}>
                        <Td>{idx + 1}</Td>

                        {/* Category */}
                        <Td>
                          <Select
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            styles={{
                              menuPortal: base => ({ ...base, zIndex: 999999 })
                            }}
                            placeholder="Select"
                            options={categories.map(c => ({
                              value: c.category_id,
                              label: c.category_name
                            }))}
                            value={
                              row.categoryId
                                ? {
                                  value: row.categoryId,
                                  label: categories.find(c => c.category_id === row.categoryId)?.category_name
                                }
                                : null
                            }
                            onChange={(opt) => {
                              updateRow(idx, "categoryId", opt.value);
                              fetchSubCategories(idx, opt.value);
                            }}
                          />
                        </Td>

                        {/* Subcategory */}
                        <Td>
                          <Select
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            styles={{
                              menuPortal: base => ({ ...base, zIndex: 999999 })
                            }}
                            placeholder="Select"
                            isDisabled={!row.categoryId}
                            options={row.subCategories.map(sc => ({
                              value: sc.subcategory_id,
                              label: sc.subcategory_name
                            }))}
                            value={
                              row.subCategoryId
                                ? {
                                  value: row.subCategoryId,
                                  label: row.subCategories.find(sc => sc.subcategory_id === row.subCategoryId)?.subcategory_name
                                }
                                : null
                            }
                            onChange={(opt) => {
                              updateRow(idx, "subCategoryId", opt.value);
                              fetchItems(idx, opt.value);
                            }}
                          />
                        </Td>

                        {/* Item */}
                        <Td>
                          <Select
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            styles={{
                              menuPortal: base => ({ ...base, zIndex: 999999 })
                            }}
                            placeholder="Select"
                            isDisabled={!row.subCategoryId}
                            options={row.items.map(i => {
                              const specs = i.specifications
                                ? Object.values(i.specifications).filter(Boolean).join(" - ")
                                : "";
                              return {
                                value: i.item_id,
                                label: `${i.item_name}${specs ? ` (${specs})` : ""}`
                              };
                            })}
                            value={
                              row.itemId
                                ? (() => {
                                  const item = row.items.find(i => i.item_id === row.itemId);
                                  if (!item) return null;

                                  const specs = item.specifications
                                    ? Object.values(item.specifications).filter(Boolean).join(" - ")
                                    : "";

                                  return {
                                    value: item.item_id,
                                    label: `${item.item_name}${specs ? ` (${specs})` : ""}`
                                  };
                                })()
                                : null
                            }
                            onChange={(opt) => {
                              if (isDuplicateItem(opt.value, idx)) {
                                return toast({ title: "Item already added", status: "warning" });
                              }
                              updateRow(idx, "itemId", opt.value);
                            }}
                          />
                        </Td>

                        {/* UoM */}
                        <Td>
                          <Select
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            styles={{
                              menuPortal: base => ({ ...base, zIndex: 999999 })
                            }}
                            placeholder="Select"
                            isDisabled={!row.itemId}
                            options={uoms.map(u => ({
                              value: u.uom_id,
                              label: u.uom_name
                            }))}
                            value={
                              row.uomId
                                ? {
                                  value: row.uomId,
                                  label: uoms.find(u => u.uom_id === row.uomId)?.uom_name
                                }
                                : null
                            }
                            onChange={(opt) => updateRow(idx, "uomId", opt.value)}
                          />
                        </Td>

                        {/* Pack Size */}
                        <Td>
                          <Input
                            placeholder="e.g. 10×10 / 50 / 24"
                            size="sm"
                            value={row.pack_size}
                            onChange={(e) => updateRow(idx, "pack_size", e.target.value)}
                          />
                        </Td>

                        {/* Qty */}
                        <Td>
                          <NumberInput
                            min={1}
                            value={row.qty}
                            onChange={(v) => updateRow(idx, "qty", Number(v))}
                          >
                            <NumberInputField size="sm" />
                          </NumberInput>
                        </Td>

                        {/* Remove Button */}
                        <Td textAlign="center">
                          <IconButton
                            icon={<DeleteIcon />}
                            size="sm"
                            variant="ghost"
                            colorScheme="red"
                            isDisabled={prItems.length === 1}
                            onClick={() => removeRow(idx)}
                          />
                        </Td>

                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            </Box>

            {/* ======================= ACTION BUTTONS ======================= */}

            <Flex justify="flex-end" gap={4} mt={4} flexWrap="wrap">
              <Button
                variant="outline"
                width={["100%", "auto"]}
                isDisabled={isSubmitting}
                onClick={resetForm}
              >
                Clear
              </Button>

              <Button
                colorScheme="blue"
                width={["100%", "auto"]}
                onClick={handleSave}
                isLoading={isSubmitting}
                isDisabled={isSubmitting}
              >
                Submit Requisition
              </Button>
            </Flex>

          </Stack>
        </CardBody>
      </Card>
    </Box>
  );



};

export default PurchaseRequisitionCreate;
