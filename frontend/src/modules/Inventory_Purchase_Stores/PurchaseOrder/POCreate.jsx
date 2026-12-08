import React, { useState, useEffect } from "react";
import {
  Box, Card, CardBody, Heading, Flex, Button,
  Table, Thead, Tbody, Tr, Th, Td,
  Input, Spinner, Center, Text, useToast
} from "@chakra-ui/react";

import Select from "react-select";

import {
  purchaseRequisitionAPI,
  vendormasterAPI,
  purchaseOrderAPI,
  rateMasterAPI
} from "../../../utils/api";

const POCreate = () => {

  const toast = useToast();

  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [approvedPRs, setApprovedPRs] = useState([]);
  const [selectedPR, setSelectedPR] = useState(null);

  const [suppliers, setSuppliers] = useState([]);
  const [rates, setRates] = useState([]);

  const [items, setItems] = useState([]);

  const [totalAmount, setTotalAmount] = useState(0);

  // ============================================================
  // LOAD APPROVED PRs + SUPPLIERS + RATE MASTER
  // ============================================================
  const loadData = async () => {
    try {
      setLoading(true);

      const [prRes, suppRes, rateRes] = await Promise.all([
        purchaseRequisitionAPI.getApprovedRequisitions(),
        vendormasterAPI.getsupplierVendors(),
        rateMasterAPI.getAllRateswithoutpagination()
      ]);

      setApprovedPRs(prRes.data || []);
      setSuppliers(suppRes.data || []);
      setRates(rateRes.data?.data || []);

    } catch (err) {
      toast({ title: "Failed to load data", status: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // ============================================================
  // LOAD ITEMS OF PR
  // ============================================================
  const loadPRItems = async (opt) => {
    if (!opt) {
      setSelectedPR(null);
      setItems([]);
      setTotalAmount(0);
      return;
    }

    setSelectedPR(opt.value);

    try {
      const res = await purchaseRequisitionAPI.getRequisitionById(opt.value);
      const pr = res.data.data;

      const preparedItems = pr.items.map((it) => ({
        ...it,
        vendor_id: "",
        rate: "",
        discount: "",
        tax_percent: "",
        total: 0
      }));

      setItems(preparedItems);
      setTotalAmount(0);

    } catch (err) {
      toast({
        title: "Unable to load PR items",
        description: err.response?.data?.error || err.message,
        status: "error"
      });
    }
  };

  const handleSupplierChange = (itemId, supplierId) => {
    const updated = items.map((it) => {
      if (it.item_id !== itemId) return it;

      let rate = "";
      let discount = "";
      let tax_percent = "";

      if (supplierId) {
        const match = rates.find(
          (r) => r.item_id === itemId && r.vendor_id === supplierId
        );

        if (match) {
          rate = match.rate;
          discount = match.discount_percentage;
          tax_percent = match.gst_percentage;
        } else {
          toast({ title: "No rate found for this supplier", status: "warning" });
        }
      }

      const qty = Number(it.requested_qty) || 0;
      const rateNum = Number(rate) || 0;
      const discountNum = Number(discount) || 0;
      const taxNum = Number(tax_percent) || 0;
      const subtotal = qty * rateNum;
      const afterDiscount = subtotal - (subtotal * discountNum / 100);
      const total = afterDiscount + afterDiscount * (taxNum / 100);

      return { ...it, vendor_id: supplierId || "", rate, discount, tax_percent, total };
    });

    setItems(updated);

    const grand = updated.reduce((sum, i) => sum + (Number(i.total) || 0), 0);
    setTotalAmount(grand);
  };

  // ============================================================
  // VALIDATE & SUBMIT PURCHASE ORDER
  // ============================================================
  const validateBeforeSubmit = () => {
    if (!selectedPR) {
      toast({ title: "Please select a PR", status: "warning" });
      return false;
    }

    for (let i of items) {
      if (!i.vendor_id) {
        toast({ title: "Please select supplier for all items", status: "warning" });
        return false;
      }
      if (!i.rate) {
        toast({ title: "Rate missing for some items", status: "warning" });
        return false;
      }
    }

    return true;
  };

  const createPO = async () => {
    if (!validateBeforeSubmit()) return;

    const payload = {
      pr_id: selectedPR,
      total_amount: totalAmount,
      items: items.map((it) => ({
        item_id: it.item_id,
        qty: it.requested_qty,
        vendor_id: it.vendor_id,
        rate: Number(it.rate),
        discount: Number(it.discount),
        tax_percent: Number(it.tax_percent),
        total: it.total,
        pack_size: it.pack_size
      }))
    };

    setIsSubmitting(true);
    try {
      await purchaseOrderAPI.createPurchaseOrder(payload);

      toast({ title: "Purchase Order Created Successfully", status: "success" });

      setSelectedPR(null);
      setItems([]);
      setTotalAmount(0);
      loadData();

    } catch (err) {
      toast({
        title: "Failed to create PO",
        description: err.response?.data?.error || err.message,
        status: "error"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ============================================================
  // UI
  // ============================================================
  return (
    <Box p={[3, 4, 6]} bg="#f1f4f9" minH="100vh">

      <Heading fontSize="2xl" mb={6}>Create Purchase Order</Heading>

      {/* SELECT PR */}
      <Card borderRadius="xl" shadow="sm" mb={4}>
        <CardBody>
          <Flex gap={6} wrap="wrap">
            <Box w="260px">
              <Text fontWeight="600" mb={1}>Select Approved PR</Text>
              <Select
                placeholder="Search PR..."
                isClearable
                options={approvedPRs.map((pr) => ({
                  value: pr.pr_id,
                  label: pr.pr_no
                }))}
                value={
                  selectedPR
                    ? {
                      value: selectedPR,
                      label: approvedPRs.find((x) => x.pr_id === selectedPR)?.pr_no
                    }
                    : null
                }
                onChange={loadPRItems}
                menuPortalTarget={document.body}
                styles={{
                  menuPortal: (base) => ({ ...base, zIndex: 99999 })
                }}
              />
            </Box>
          </Flex>
        </CardBody>
      </Card>

      {/* ITEMS TABLE */}
      <Card borderRadius="xl" shadow="md">
        <CardBody p={0}>

          {loading ? (
            <Center py={12}><Spinner size="xl" /></Center>
          ) : (
            <Box overflowX="auto" maxH="480px" border="1px solid #E5E5E5" borderRadius="md">
              <Table size="sm" variant="striped">

                <Thead bg="#eef2f7" position="sticky" top={0} zIndex={10}>
                  <Tr>
                    <Th>#</Th>
                    <Th>Item Name</Th>
                    <Th>UOM</Th>
                    <Th>Pack Size</Th>
                    <Th>Qty</Th>
                    <Th>Supplier</Th>
                    <Th>Rate</Th>
                    <Th>Discount</Th>
                    <Th>GST %</Th>
                    <Th>Total</Th>
                  </Tr>
                </Thead>

                <Tbody>
                  {items.length === 0 ? (
                    <Tr>
                      <Td colSpan={10} textAlign="center" py={6}>
                        Select a PR to load items
                      </Td>
                    </Tr>
                  ) : (
                    items.map((it, idx) => (
                      <Tr key={idx} bg={it.vendor_id ? "white" : "#fff5f5"}>
                        <Td>{idx + 1}</Td>

                        {/* ITEM NAME */}
                        <Td>
                          {(() => {
                            const specs = it.specifications
                              ? Object.values(it.specifications).filter(Boolean).join(" - ")
                              : "";
                            return `${it.item_name}${specs ? ` (${specs})` : ""}`;
                          })()}
                        </Td>

                        <Td>{it.uom_name}</Td>
                        <Td>{it.pack_size}</Td>
                        <Td>{it.requested_qty}</Td>

                        {/* SUPPLIER */}
                        <Td>
                          <Select
                            placeholder="Select Supplier"
                            options={suppliers.map((s) => ({
                              value: s.vendor_id,
                              label: s.vendor_name
                            }))}
                            value={
                              it.vendor_id
                                ? {
                                  value: it.vendor_id,
                                  label: suppliers.find((s) => s.vendor_id === it.vendor_id)?.vendor_name
                                }
                                : null
                            }
                            onChange={(opt) =>
                              handleSupplierChange(it.item_id, opt ? opt.value : null)
                            }
                            menuPortalTarget={document.body}
                            styles={{
                              menuPortal: (base) => ({ ...base, zIndex: 99999 }),
                              container: (base) => ({ ...base, minWidth: "160px" })
                            }}
                          />
                        </Td>

                        {/* RATE */}
                        <Td>
                          <Input
                            type="number"
                            value={it.rate}
                            isReadOnly
                            bg="gray.100"
                            cursor="not-allowed"
                          />
                        </Td>

                        {/* DISCOUNT */}
                        <Td>
                          <Input
                            type="number"
                            value={it.discount}
                            isReadOnly
                            bg="gray.100"
                            cursor="not-allowed"
                          />
                        </Td>

                        {/* GST */}
                        <Td>
                          <Input
                            type="number"
                            value={it.tax_percent}
                            isReadOnly
                            bg="gray.100"
                            cursor="not-allowed"
                          />
                        </Td>

                        {/* TOTAL */}
                        <Td fontWeight="600" color="green.600">
                          {Number(it.total || 0).toFixed(2)}
                        </Td>
                      </Tr>
                    ))
                  )}
                </Tbody>

              </Table>
            </Box>
          )}

        </CardBody>
      </Card>

      {/* GRAND TOTAL */}
      <Flex justify="flex-end" mt={4} mb={2}>
        <Text fontSize="xl" fontWeight="700">
          Grand Total: ₹ {totalAmount.toFixed(2)}
        </Text>
      </Flex>

      {/* SUBMIT */}
      <Flex justify="flex-end">
        <Button
          colorScheme="blue"
          size="lg"
          px={10}
          shadow="md"
          borderRadius="full"
          onClick={createPO}
          isLoading={isSubmitting}
          isDisabled={isSubmitting}
        >
          Create Purchase Order
        </Button>
      </Flex>

    </Box>
  );
};

export default POCreate;
