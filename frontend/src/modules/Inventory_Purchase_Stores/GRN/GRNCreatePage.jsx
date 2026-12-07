// GRNCreatePage.jsx
import React, { useEffect, useState } from "react";
import RSSelect from "react-select";

import {
  Box,
  Card,
  Heading,
  Flex,
  Button,
  Text,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Input,
  Grid,
  useToast,
  Spinner,
  Center,
  Badge,
  Icon,
  VStack,
  Divider,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";

import { FiPackage, FiFileText, FiShoppingCart } from "react-icons/fi";

import {
  purchaseOrderAPI,
  vendormasterAPI,
  storeMasterAPI,
  grnAPI,
} from "../../../utils/api";

/**
 * Quantity model:
 * - Received (UOM): user input
 * - Accepted (UOM): user input (must be <= Received)
 * - Rejected (UOM): user input, optional — if empty treated as 0
 * - accepted + rejected must not exceed received
 * - Base conversion before sending payload: base = uom * pack_size
 * - Amount = accepted_uom * rate  (rate is stored per UOM in the rate master)
 */

const GRNCreatePage = () => {
  const toast = useToast();

  const [poList, setPoList] = useState([]);
  const [supplierList, setSupplierList] = useState([]);
  const [storeList, setStoreList] = useState([]);

  const [selectedPO, setSelectedPO] = useState(null);
  const [poItems, setPoItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // errors: { [index]: { store: bool, qty_received: bool, accepted_qty: bool, rejected_qty: bool } }
  const [errors, setErrors] = useState({});

  const [header, setHeader] = useState({
    grn_date: new Date().toISOString().split("T")[0],
    invoice_no: "",
    invoice_date: "",
    remarks: "",
  });

  const selectStyles = {
    control: (base) => ({
      ...base,
      minHeight: "38px",
      fontSize: "14px",
      borderColor: "#cbd5e1",
      borderRadius: "8px",
      "&:hover": { borderColor: "#94a3b8" },
      boxShadow: "none",
    }),
    menu: (base) => ({
      ...base,
      zIndex: 9999,
      fontSize: "14px",
    }),
  };

  useEffect(() => {
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadInitialData = async () => {
    const [posRes, suppliersRes, storesRes] = await Promise.allSettled([
      purchaseOrderAPI.getApprovedPurchaseOrdersGRN_Notclosed(),
      vendormasterAPI.getsupplierVendors(),
      storeMasterAPI.getAllStores(),
    ]);

    const safeGet = (res) => {
      if (!res || res.status !== "fulfilled" || !res.value) return [];
      const data = res.value;
      return data?.data?.data || data?.data || data || [];
    };

    setPoList(safeGet(posRes));
    setSupplierList(safeGet(suppliersRes));
    setStoreList(safeGet(storesRes));

    const anyFailed = [posRes, suppliersRes, storesRes].some((r) => r.status === "rejected");
    if (anyFailed) {
      toast({ title: "Some master data failed to load", status: "warning", position: "top-right" });
    }
  };

  const loadPODetails = async (po_id) => {
    setLoading(true);
    try {
      const res = await purchaseOrderAPI.getPurchaseOrderById(po_id);
      const po = res?.data?.data || res?.data || res;

      setSelectedPO(po);

      const items = (po.items || []).map((item) => ({
        ...item,
        vendor_name:
          item.vendor_name ||
          supplierList.find((s) => s.vendor_id === item.vendor_id)?.vendor_name ||
          "",
        store_id: item.store_id ?? null,
        qty_received_uom: "",
        accepted_qty_uom: "",
        rejected_qty_uom: "",
        received_base: 0,
        accepted_base: 0,
        rejected_base: 0,
        batch_no: item.batch_no || "",
        expiry_date: item.expiry_date || "",
        amount: 0,
      }));

      setPoItems(items);
      setErrors({});

      toast({
        title: "PO loaded",
        description: `Loaded ${items.length} items from ${po?.po_no || "PO"}`,
        status: "success",
        position: "top-right",
      });
    } catch (err) {
      console.error("loadPODetails:", err);
      toast({
        title: "Error loading PO details",
        description: err?.response?.data?.error || err.message,
        status: "error",
        position: "top-right",
      });
    } finally {
      setLoading(false);
    }
  };

  const storeOptions = storeList.map((st) => ({
    value: st.store_id ?? st.id,
    label: st.store_name ?? st.name ?? st.store,
  }));

  const poOptions = poList.map((po) => ({
    value: po.po_id ?? po.id,
    label: po.po_no ?? String(po.po_id ?? po.id),
  }));

  /**
   * handleItemChange updates the row and recomputes base conversions & amount.
   * Rate is per UOM — amount = accepted_uom * rate.
   */
  const handleItemChange = (index, field, rawValue) => {
    const updated = poItems.map((row, i) => {
      if (i !== index) return row;

      const next = { ...row, [field]: field === "store_id" ? (rawValue ?? null) : rawValue };

      const packSize = Number(next.pack_size || 1);
      const qtyReceivedUom = parseFloat(String(next.qty_received_uom || "").trim()) || 0;
      const acceptedUom = parseFloat(String(next.accepted_qty_uom || "").trim()) || 0;
      const rejectedUom = parseFloat(String(next.rejected_qty_uom || "").trim()) || 0;

      next.received_base = qtyReceivedUom * packSize;
      next.accepted_base = acceptedUom * packSize;
      next.rejected_base = rejectedUom * packSize;

      // rate is per UOM unit
      const rate = parseFloat(String(next.rate || "0")) || 0;
      next.amount = Number((acceptedUom * rate).toFixed(2));

      return next;
    });

    setPoItems(updated);

    // clear validation error for this field on change
    setErrors((prev) => {
      const copy = { ...prev };
      if (copy[index]) {
        copy[index] = { ...copy[index], [field]: false };
        if (!Object.values(copy[index]).some(Boolean)) delete copy[index];
      }
      return copy;
    });
  };

  const validateAll = () => {
    const newErrors = {};

    if (!selectedPO) {
      toast({ title: "Please select a Purchase Order", status: "warning", position: "top-right" });
      return false;
    }

    if (!header.grn_date) {
      toast({ title: "GRN Date is required", status: "warning", position: "top-right" });
      return false;
    }

    if (!String(header.invoice_no || "").trim()) {
      toast({ title: "Invoice number is required", status: "warning", position: "top-right" });
      return false;
    }

    if (!header.invoice_date) {
      toast({ title: "Invoice date is required", status: "warning", position: "top-right" });
      return false;
    }

    for (let i = 0; i < poItems.length; i++) {
      const it = poItems[i];
      const itemErr = {};

      if (!it.store_id && it.store_id !== 0) itemErr.store = true;

      const recvUom = parseFloat(String(it.qty_received_uom || "").replace(",", ""));
      if (Number.isNaN(recvUom) || recvUom <= 0) {
        itemErr.qty_received = true;
      }

      const accUom = parseFloat(String(it.accepted_qty_uom || "").replace(",", ""));
      if (it.accepted_qty_uom === "" || Number.isNaN(accUom) || accUom < 0) {
        itemErr.accepted_qty = true;
      } else if (!Number.isNaN(recvUom) && accUom > recvUom) {
        itemErr.accepted_qty = true;
      }

      if (it.rejected_qty_uom !== "" && it.rejected_qty_uom !== undefined) {
        const rejUom = parseFloat(String(it.rejected_qty_uom || "").replace(",", ""));
        if (Number.isNaN(rejUom) || rejUom < 0) {
          itemErr.rejected_qty = true;
        } else if (!Number.isNaN(recvUom) && rejUom > recvUom) {
          itemErr.rejected_qty = true;
        } else if (!Number.isNaN(accUom) && !Number.isNaN(rejUom) && (accUom + rejUom) > recvUom) {
          // accepted + rejected must not exceed received
          itemErr.rejected_qty = true;
        }
      }

      if (Object.keys(itemErr).length) newErrors[i] = itemErr;
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length) {
      toast({ title: "Please fix highlighted item errors", status: "warning", position: "top-right" });
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateAll()) return;

    const payload = {
      header: { ...header },
      po_id: selectedPO?.po_id ?? selectedPO?.id,
      items: poItems.map((it) => {
        const pack = Number(it.pack_size || 1);

        const qtyReceivedUom = parseFloat(String(it.qty_received_uom || "").trim()) || 0;
        let acceptedUom = parseFloat(String(it.accepted_qty_uom || "").trim());
        if (Number.isNaN(acceptedUom)) acceptedUom = 0;
        acceptedUom = Math.min(acceptedUom, qtyReceivedUom);

        let rejectedUom = parseFloat(String(it.rejected_qty_uom || "").trim());
        if (Number.isNaN(rejectedUom)) rejectedUom = 0;
        rejectedUom = Math.min(rejectedUom, qtyReceivedUom - acceptedUom);

        return {
          po_item_id: it.poi_id ?? it.po_item_id,
          item_id: it.item_id,
          store_id: it.store_id,
          vendor_id: it.vendor_id ?? null,
          qty_ordered: Number(it.qty ?? it.qty_ordered ?? 0) * pack,
          qty_received: Number(qtyReceivedUom * pack),
          accepted_qty: Number(acceptedUom * pack),
          rejected_qty: Number(rejectedUom * pack),
          pack_size: pack,
          batch_no: it.batch_no || null,
          expiry_date: it.expiry_date || null,
          rate: Number(it.rate || 0),
          amount: Number(it.amount || 0),
        };
      }),
    };

    setSubmitting(true);
    try {
      const res = await grnAPI.createGRN(payload);

      if (res?.data?.grn_no) {
        toast({
          title: "GRN Created Successfully",
          description: `GRN No: ${res.data.grn_no}`,
          status: "success",
          position: "top-right",
        });

        setSelectedPO(null);
        setPoItems([]);
        setHeader({
          grn_date: new Date().toISOString().split("T")[0],
          invoice_no: "",
          invoice_date: "",
          remarks: "",
        });
        setErrors({});
      } else {
        toast({ title: "Unexpected response from server", status: "warning", position: "top-right" });
      }
    } catch (err) {
      console.error("GRN submit error:", err);
      toast({
        title: "Failed to create GRN",
        description: err?.response?.data?.error || err?.response?.data?.detail || err.message || "",
        status: "error",
        position: "top-right",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const totalAmount = poItems.reduce((sum, it) => sum + (parseFloat(it.amount || 0) || 0), 0);

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      <VStack spacing={4} mb={8} textAlign="center">
        <Flex align="center" gap={3}>
          <Icon as={FiPackage} w={8} h={8} color="blue.600" />
          <Heading size="xl" color="gray.800">
            Goods Receipt Note (GRN)
          </Heading>
        </Flex>
        <Text color="gray.600" fontSize="lg">
          Verify &amp; receive items for an approved purchase order
        </Text>
      </VStack>

      <VStack spacing={6} maxW="1200px" mx="auto" align="stretch">
        {/* PO Selection */}
        <Card w="100%" p={6}>
          <VStack align="stretch" spacing={4}>
            <Flex align="center" gap={3}>
              <Icon as={FiShoppingCart} w={5} h={5} color="blue.600" />
              <Text fontSize="xl" fontWeight="700">
                Select Purchase Order
              </Text>
            </Flex>

            <RSSelect
              options={poOptions}
              placeholder="Search purchase order..."
              isSearchable
              isClearable
              styles={selectStyles}
              menuPortalTarget={document.body}
              menuPosition="fixed"
              menuShouldBlockScroll={true}
              value={poOptions.find((o) => o.value === (selectedPO?.po_id ?? selectedPO?.id)) || null}
              onChange={(selected) => {
                if (!selected) {
                  setSelectedPO(null);
                  setPoItems([]);
                  return;
                }
                loadPODetails(selected.value);
              }}
            />

            {selectedPO && (
              <Alert status="info" borderRadius="md">
                <AlertIcon />
                <Box>
                  <Text fontWeight="600">PO Number: {selectedPO.po_no ?? selectedPO.id}</Text>
                </Box>
              </Alert>
            )}
          </VStack>
        </Card>

        {/* GRN Header */}
        <Card w="100%" p={6}>
          <VStack align="stretch" spacing={4}>
            <Flex align="center" gap={3}>
              <Icon as={FiFileText} w={5} h={5} color="blue.600" />
              <Text fontSize="xl" fontWeight="700">
                GRN Details
              </Text>
            </Flex>

            <Grid templateColumns={["1fr", "1fr 1fr", "repeat(3, 1fr)"]} gap={6}>
              <Box>
                <Text mb={2} fontWeight="600" fontSize="sm">
                  GRN Date <span style={{ color: "red" }}>*</span>
                </Text>
                <Input
                  type="date"
                  value={header.grn_date}
                  onChange={(e) => setHeader({ ...header, grn_date: e.target.value })}
                />
              </Box>

              <Box>
                <Text mb={2} fontWeight="600" fontSize="sm">
                  Invoice No <span style={{ color: "red" }}>*</span>
                </Text>
                <Input
                  placeholder="Invoice number"
                  value={header.invoice_no}
                  onChange={(e) => setHeader({ ...header, invoice_no: e.target.value })}
                />
              </Box>

              <Box>
                <Text mb={2} fontWeight="600" fontSize="sm">
                  Invoice Date <span style={{ color: "red" }}>*</span>
                </Text>
                <Input
                  type="date"
                  value={header.invoice_date}
                  onChange={(e) => setHeader({ ...header, invoice_date: e.target.value })}
                />
              </Box>
            </Grid>

            <Box>
              <Text mb={2} fontWeight="600" fontSize="sm">
                Remarks
              </Text>
              <Input
                placeholder="Additional remarks..."
                value={header.remarks}
                onChange={(e) => setHeader({ ...header, remarks: e.target.value })}
              />
            </Box>
          </VStack>
        </Card>

        {/* Items table */}
        {poItems.length > 0 && (
          <Card w="100%">
            <Box p={6} pb={4}>
              <Flex justify="space-between" align="center">
                <Text fontSize="xl" fontWeight="700">
                  Items Received
                </Text>
                <Badge colorScheme="blue" p={2}>
                  {poItems.length} Items
                </Badge>
              </Flex>
            </Box>

            <Divider />

            <Box overflow="auto">
              {loading ? (
                <Center py={12}>
                  <VStack spacing={4}>
                    <Spinner size="xl" color="blue.600" />
                    <Text color="gray.600">Loading items...</Text>
                  </VStack>
                </Center>
              ) : (
                <Table size="md">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th>#</Th>
                      <Th>Item Details</Th>
                      <Th>UOM</Th>
                      <Th>Pack Size</Th>
                      <Th>Store</Th>
                      <Th isNumeric>Ordered (UOM)</Th>
                      <Th isNumeric>Received (UOM)</Th>
                      <Th isNumeric>Accepted (UOM)</Th>
                      <Th isNumeric>Rejected (UOM)</Th>
                      <Th>Batch</Th>
                      <Th>Expiry</Th>
                      <Th isNumeric>Amount</Th>
                    </Tr>
                  </Thead>

                  <Tbody>
                    {poItems.map((row, index) => {
                      const specs = row.specifications
                        ? Object.values(row.specifications).filter(Boolean).join(" • ")
                        : "";
                      const displayName = specs ? `${row.item_name} (${specs})` : row.item_name;
                      const itemError = errors[index] || {};

                      return (
                        <Tr key={row.item_id ?? index}>
                          <Td>{index + 1}</Td>

                          <Td>
                            <Text fontWeight="600">{displayName}</Text>
                            <Text fontSize="xs" color="gray.500">
                              Supplier: {row.vendor_name || "N/A"}
                            </Text>
                          </Td>

                          <Td>{row.uom_name || "N/A"}</Td>
                          <Td>{row.pack_size ?? "1"}</Td>

                          <Td minW="200px">
                            <RSSelect
                              value={storeOptions.find((o) => o.value === row.store_id) || null}
                              onChange={(selected) =>
                                handleItemChange(index, "store_id", selected?.value ?? null)
                              }
                              options={storeOptions}
                              styles={{
                                ...selectStyles,
                                control: (base) => ({
                                  ...base,
                                  borderColor: itemError.store ? "red" : base.borderColor,
                                }),
                              }}
                              menuPortalTarget={document.body}
                              menuPosition="fixed"
                              placeholder="Select store"
                            />
                          </Td>

                          <Td textAlign="center" minW="120px">
                            <Box>
                              <Text fontWeight="600">{row.qty ?? row.qty_ordered ?? 0}</Text>
                              <Text fontSize="xs" color="gray.500">
                                ₹{Number(row.rate || 0).toFixed(2)} / UOM
                              </Text>
                            </Box>
                          </Td>

                          {/* Received UOM */}
                          <Td>
                            <Input
                              type="number"
                              step="any"
                              placeholder="Received"
                              value={row.qty_received_uom ?? ""}
                              onChange={(e) =>
                                handleItemChange(index, "qty_received_uom", e.target.value)
                              }
                              textAlign="center"
                              height="38px"
                              fontSize="14px"
                              border={
                                itemError.qty_received ? "1px solid red" : "1px solid #cbd5e1"
                              }
                            />
                          </Td>

                          {/* Accepted UOM */}
                          <Td>
                            <Input
                              type="number"
                              step="any"
                              placeholder="Accepted"
                              value={row.accepted_qty_uom ?? ""}
                              onChange={(e) =>
                                handleItemChange(index, "accepted_qty_uom", e.target.value)
                              }
                              textAlign="center"
                              height="38px"
                              fontSize="14px"
                              border={
                                itemError.accepted_qty ? "1px solid red" : "1px solid #cbd5e1"
                              }
                            />
                          </Td>

                          {/* Rejected UOM (optional) */}
                          <Td>
                            <Input
                              type="number"
                              step="any"
                              placeholder="Rejected (opt)"
                              value={row.rejected_qty_uom ?? ""}
                              onChange={(e) =>
                                handleItemChange(index, "rejected_qty_uom", e.target.value)
                              }
                              textAlign="center"
                              height="38px"
                              fontSize="14px"
                              border={
                                itemError.rejected_qty ? "1px solid red" : "1px solid #cbd5e1"
                              }
                            />
                          </Td>

                          <Td>
                            <Input
                              value={row.batch_no || ""}
                              onChange={(e) =>
                                handleItemChange(index, "batch_no", e.target.value)
                              }
                              placeholder="Batch no"
                              size="sm"
                              minW="140px"
                              height="38px"
                              border="1px solid #cbd5e1"
                              fontSize="14px"
                            />
                          </Td>

                          <Td>
                            <Input
                              type="date"
                              value={row.expiry_date || ""}
                              onChange={(e) =>
                                handleItemChange(index, "expiry_date", e.target.value)
                              }
                            />
                          </Td>

                          <Td isNumeric fontWeight="700">
                            ₹{Number(row.amount || 0).toFixed(2)}
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              )}
            </Box>

            {/* Total */}
            <Box bg="gray.50" px={6} py={4} textAlign="right">
              <Text fontSize="lg" fontWeight="700">
                Total Amount: ₹{totalAmount.toFixed(2)}
              </Text>
            </Box>
          </Card>
        )}

        {/* Submit */}
        {poItems.length > 0 && (
          <Flex justify="flex-end" w="100%">
            <Button
              size="lg"
              colorScheme="blue"
              px={8}
              isLoading={submitting}
              isDisabled={submitting}
              onClick={handleSubmit}
              leftIcon={<Icon as={FiPackage} />}
            >
              Create GRN
            </Button>
          </Flex>
        )}
      </VStack>
    </Box>
  );
};

export default GRNCreatePage;
