import React, { useEffect, useState } from "react";
import {
  Box, Button, Flex, FormControl, FormLabel, Textarea, Input,
  Heading, Card, CardBody, Stack, Text, Table, Thead, Tbody, Tr, Th, Td,
  NumberInput, NumberInputField, IconButton, Divider, useToast, Badge, Spinner, Center
} from "@chakra-ui/react";

import Select from "react-select";
import { AddIcon, DeleteIcon } from "@chakra-ui/icons";
import { useParams, useNavigate } from "react-router-dom";

import {
  masterDataAPI,
  itemsSubcategoryMasterAPI,
  itemMasterAPI,
  purchaseRequisitionAPI,
  UOMMasterAPI
} from "../../../utils/api.js";

import { useAuth } from "../../../context/AuthContext.jsx";
const selectPortalProps = {
  menuPortalTarget: typeof document !== "undefined" ? document.body : null,
  menuPosition: "fixed",
  styles: {
    menuPortal: base => ({ ...base, zIndex: 999999 })
  }
};

const PurchaseRequisitionEdit = () => {
  const { id } = useParams();
  const pr_id = id;
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [uoms, setUoms] = useState([]);

  const [departmentId, setDepartmentId] = useState("");
  const [priority, setPriority] = useState("");
  const [justification, setJustification] = useState("");
  const [status, setStatus] = useState("");

  const hospital_id = user?.hospital_id;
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

  const [prItems, setPrItems] = useState([{ ...emptyRow }]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [deptRes, catRes, prRes, uomRes] = await Promise.all([
        masterDataAPI.getAllDepartments(hospital_id),
        itemsSubcategoryMasterAPI.getAllCategories(),
        purchaseRequisitionAPI.getRequisitionById(pr_id),
        // fetch UOMs same as create page (endpoint may return array)
        UOMMasterAPI.getAllUOM().then(r => r.data)
      ]);

      setDepartments(deptRes.data?.departments || []);
      setCategories(catRes.data?.data || []);
      setUoms((uomRes || []).filter(u => u.is_active));

      const pr = prRes.data.data;
      setDepartmentId(pr.department_id);
      setPriority(pr.priority);
      setJustification(pr.justification || "");
      setStatus(pr.status);

      // Map items to rows including uom & pack_size and load subcategories/items
      const rows = (pr.items || []).map((x) => ({
        categoryId: x.category_id || "",
        subCategoryId: x.subcategory_id || "",
        itemId: x.item_id || "",
        uomId: x.uom_id || "",
        pack_size: x.pack_size || "",
        qty: x.requested_qty !== undefined ? Number(x.requested_qty) : 1,
        subCategories: [],
        items: []
      }));

      // If no items, ensure at least one empty row
      setPrItems(rows.length ? rows : [{ ...emptyRow }]);

      // load subcategories & items for existing rows
      rows.forEach((row, idx) => {
        if (row.categoryId) loadSubCategories(idx, row.categoryId, row.subCategoryId);
      });

    } catch (err) {
      console.error("Failed to load edit data:", err);
      toast({ title: "Failed to load data", status: "error" });
      navigate("/purchase/requisition-list");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateRow = (index, key, value) => {
    setPrItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [key]: value };
      return updated;
    });
  };

  const loadSubCategories = async (index, categoryId, currentSubCatId) => {
    try {
      const res = await itemsSubcategoryMasterAPI.getSubCategoriesByCategory(categoryId);
      const subCats = res.data?.data || [];
      // single atomic update — avoids a transient state between subCategories arriving and items clearing
      setPrItems(prev => {
        const updated = [...prev];
        updated[index] = { ...updated[index], subCategories: subCats, items: [], itemId: currentSubCatId ? updated[index].itemId : "" };
        return updated;
      });
      if (currentSubCatId) loadItems(index, currentSubCatId);
    } catch (err) {
      console.error("Failed to load subcategories:", err);
    }
  };

  const loadItems = async (index, subCategoryId) => {
    try {
      const res = await itemMasterAPI.getItemWithSpecifications(subCategoryId);
      updateRow(index, "items", res.data?.data || []);
    } catch (err) {
      console.error("Failed to load items:", err);
    }
  };

  const addRow = () =>
    setPrItems(prev => [...prev, { ...emptyRow }]);

  const removeRow = (idx) =>
    setPrItems(prev => prev.filter((_, i) => i !== idx));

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

  const handleUpdate = async () => {
    if (!validateForm()) return;

    const payload = {
      department_id: departmentId,
      priority,
      justification,
      items: prItems.map(x => ({
        item_id: x.itemId,
        uom_id: x.uomId,
        pack_size: x.pack_size,
        qty: Number(x.qty),
        remarks: x.remarks || null
      }))
    };

    setIsSubmitting(true);
    try {
      await purchaseRequisitionAPI.updateRequisition(pr_id, payload);
      toast({ title: "Requisition Updated Successfully!", status: "success", duration: 4000, isClosable: true });
      navigate("/purchase/requisition-list");
    } catch (err) {
      console.error("Update failed:", err);
      toast({
        title: "Failed to update PR",
        description: err.response?.data?.error || err.message,
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return <Center minH="60vh"><Spinner size="xl" /></Center>;
  }

  const isDisabled = status !== "Pending";

  return (
    <Box bg="#f7f9fc" minH="100vh" py={[4, 6]} px={[3, 6]}>
      <Flex direction={["column", "row"]} justify="space-between" align={["flex-start", "center"]} mb={6}>
        <Heading fontSize={["xl", "2xl"]} mb={[3, 0]}>Edit Purchase Requisition</Heading>
        <Badge colorScheme={status === "Pending" ? "yellow" : status === "Approved" ? "green" : "red"}>
          {status}
        </Badge>
      </Flex>

      <Card shadow="lg" borderRadius="lg" p={[3, 4]}>
        <CardBody>
          <Stack spacing={6}>

            {/* BASIC DETAILS */}
            <Box bg="white" p={[4, 5]} borderRadius="md" shadow="sm">
              <Text fontSize={["lg", "xl"]} fontWeight="bold" mb={4}>Basic Details</Text>

              <Flex direction={["column", "row"]} gap={6}>
                <FormControl isRequired isDisabled={isDisabled} w={["100%", "50%", "33%"]}>
                  <FormLabel fontSize="sm">Department</FormLabel>
                  <Select
                    {...selectPortalProps}
                    options={departments.map(d => ({ value: d.dept_id, label: d.department }))}
                    value={
                      departmentId
                        ? { value: departmentId, label: departments.find(d => d.dept_id === departmentId)?.department }
                        : null
                    }
                    onChange={(opt) => setDepartmentId(opt?.value)}
                  />
                </FormControl>

                <FormControl isRequired isDisabled={isDisabled} w={["100%", "50%", "33%"]}>
                  <FormLabel fontSize="sm">Priority</FormLabel>
                  <Select
                    {...selectPortalProps}
                    options={["Low", "Medium", "High", "Urgent"].map(v => ({ value: v, label: v }))}
                    value={priority ? { value: priority, label: priority } : null}
                    onChange={(opt) => setPriority(opt?.value)}
                  />
                </FormControl>
              </Flex>

              <FormControl mt={4} isDisabled={isDisabled}>
                <FormLabel fontSize="sm">Justification</FormLabel>
                <Textarea rows={3} fontSize="sm" value={justification} onChange={(e) => setJustification(e.target.value)} />
              </FormControl>
            </Box>

            {/* ITEMS TABLE */}
            <Box bg="white" p={[4, 5]} borderRadius="md" shadow="sm">
              <Flex direction={["column", "row"]} justify="space-between" align="center" mb={4} gap={3}>
                <Text fontSize={["lg", "xl"]} fontWeight="bold">Items</Text>

                {!isDisabled && (
                  <Button leftIcon={<AddIcon />} colorScheme="blue" size="sm" onClick={addRow} width={["100%", "fit-content"]}>
                    Add Item
                  </Button>
                )}
              </Flex>

              <Box overflowX="auto" overflowY="auto" border="1px solid #e2e8f0" borderRadius="md" maxH="420px">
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

                        {/* CATEGORY */}
                        <Td>
                          <Select
                            {...selectPortalProps}
                            placeholder="Select"
                            isDisabled={isDisabled}
                            options={categories.map(c => ({ value: c.category_id, label: c.category_name }))}
                            value={row.categoryId ? { value: row.categoryId, label: categories.find(c => c.category_id === row.categoryId)?.category_name } : null}
                            onChange={(opt) => {
                              const val = opt?.value || "";
                              updateRow(idx, "categoryId", val);
                              updateRow(idx, "subCategoryId", "");
                              updateRow(idx, "itemId", "");
                              updateRow(idx, "items", []);
                              updateRow(idx, "uomId", "");
                              updateRow(idx, "pack_size", "");
                              if (val) loadSubCategories(idx, val);
                            }}
                          />
                        </Td>

                        {/* SUBCATEGORY */}
                        <Td>
                          <Select
                            {...selectPortalProps}
                            placeholder="Select"
                            isDisabled={!row.categoryId || isDisabled}
                            options={row.subCategories.map(sc => ({ value: sc.subcategory_id, label: sc.subcategory_name }))}
                            value={row.subCategoryId ? { value: row.subCategoryId, label: row.subCategories.find(sc => sc.subcategory_id === row.subCategoryId)?.subcategory_name } : null}
                            onChange={(opt) => {
                              const val = opt?.value || "";
                              updateRow(idx, "subCategoryId", val);
                              updateRow(idx, "itemId", "");
                              updateRow(idx, "items", []);
                              updateRow(idx, "uomId", "");
                              updateRow(idx, "pack_size", "");
                              if (val) loadItems(idx, val);
                            }}
                          />
                        </Td>

                        {/* ITEM */}
                        <Td>
                          <Select
                            {...selectPortalProps}
                            placeholder="Select"
                            isDisabled={!row.subCategoryId || isDisabled}
                            options={row.items.map(i => {
                              const specs = i.specifications ? Object.values(i.specifications).filter(Boolean).join(" - ") : "";
                              return { value: i.item_id, label: `${i.item_name}${specs ? ` (${specs})` : ""}` };
                            })}
                            value={row.itemId ? (() => {
                              const item = row.items.find(i => i.item_id === row.itemId);
                              if (!item) return null;
                              const specs = item.specifications ? Object.values(item.specifications).filter(Boolean).join(" - ") : "";
                              return { value: item.item_id, label: `${item.item_name}${specs ? ` (${specs})` : ""}` };
                            })() : null}
                            onChange={(opt) => {
                              const val = opt?.value || "";
                              // duplicate check
                              if (prItems.some((r, i) => i !== idx && r.itemId === val)) {
                                toast({ title: "Item already added", status: "warning" });
                                return;
                              }
                              updateRow(idx, "itemId", val);
                              // reset UoM/pack_size when item changes
                              updateRow(idx, "uomId", "");
                              updateRow(idx, "pack_size", "");
                            }}
                          />
                        </Td>

                        {/* UOM */}
                        <Td>
                          <Select
                            {...selectPortalProps}
                            placeholder="Select"
                            isDisabled={!row.itemId || isDisabled}
                            options={uoms.map(u => ({ value: u.uom_id, label: u.uom_name }))}
                            value={row.uomId ? { value: row.uomId, label: uoms.find(u => u.uom_id === row.uomId)?.uom_name } : null}
                            onChange={(opt) => updateRow(idx, "uomId", opt?.value || "")}
                          />
                        </Td>

                        {/* PACK SIZE */}
                        <Td>
                          <Input
                            placeholder="e.g. 10×10 / 50 / 24"
                            size="sm"
                            value={row.pack_size}
                            isDisabled={!row.itemId || isDisabled}
                            onChange={(e) => updateRow(idx, "pack_size", e.target.value)}
                          />
                        </Td>

                        {/* QTY */}
                        <Td>
                          <NumberInput
                            min={1}
                            value={row.qty}
                            isDisabled={isDisabled}
                            onChange={(v) => updateRow(idx, "qty", Number(v))}
                          >
                            <NumberInputField size="sm" />
                          </NumberInput>
                        </Td>

                        {/* REMOVE */}
                        <Td textAlign="center">
                          <IconButton
                            icon={<DeleteIcon />}
                            size="sm"
                            variant="ghost"
                            colorScheme="red"
                            isDisabled={isDisabled || prItems.length === 1}
                            onClick={() => removeRow(idx)}
                          />
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            </Box>

            <Divider />

            <Flex justify="flex-end" gap={4} mt={4} flexWrap="wrap">
              <Button variant="outline" width={["100%", "auto"]} onClick={() => navigate("/purchase/requisition-list")}>
                Back
              </Button>

              {!isDisabled && (
                <Button
                  colorScheme="blue"
                  width={["100%", "auto"]}
                  onClick={handleUpdate}
                  isLoading={isSubmitting}
                  isDisabled={isSubmitting}
                >
                  Update Requisition
                </Button>
              )}
            </Flex>

          </Stack>
        </CardBody>
      </Card>
    </Box>
  );
};

export default PurchaseRequisitionEdit;
