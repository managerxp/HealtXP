import React, { useState, useEffect } from "react";
import {
  Box, Container, Heading, FormControl, FormLabel, Input, Button,
  Card, CardHeader, CardBody, SimpleGrid, Textarea, useToast, Flex,
  IconButton, HStack, InputGroup, InputLeftElement, Collapse, Spinner, Text,
  Table, Thead, Tbody, Tr, Th, Td
} from "@chakra-ui/react";
import { FiPlus, FiSearch, FiEdit, FiTrash2, FiChevronDown, FiChevronUp } from "react-icons/fi";
import Select from "react-select";
import dayjs from "dayjs";
import { ManufacturerAPI, PurchaseEntryAPI as PurchaseAPI } from "../../utils/api";

// Custom styles for react-select
const customSelectStyles = {
  control: (provided) => ({ ...provided, minHeight: '36px', height: '36px', fontSize: '14px' }),
  menu: (provided) => ({ ...provided, zIndex: 9999 }),
  menuPortal: (provided) => ({ ...provided, zIndex: 9999 })
};

const PurchaseEntry = () => {
  const toast = useToast();

  const [purchases, setPurchases] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [editingId, setEditingId] = useState(null);
  const [basicOpen, setBasicOpen] = useState(true);
  const [financialOpen, setFinancialOpen] = useState(true);

  const paymentTermsOptions = [
    { value: "Cash", label: "Cash" },
    { value: "Credit30", label: "Credit 30 Days" },
    { value: "Net60", label: "Net 60" }
  ];
  const paymentStatusOptions = [
    { value: "Paid", label: "Paid" },
    { value: "Unpaid", label: "Unpaid" },
    { value: "Partially Paid", label: "Partially Paid" }
  ];
  const currencyOptions = [
    { value: "INR", label: "INR" },
    { value: "USD", label: "USD" },
    { value: "EUR", label: "EUR" }
  ];

  const [formData, setFormData] = useState({
    invoiceNo: "",
    invoiceDate: "",
    purchaseOrderNo: "",
    vendor: null,
    vendorContact: "",
    vendorAddress: "",
    paymentTerms: null,
    paymentStatus: { value: "Unpaid", label: "Unpaid" },
    quantity: "",
    unitPrice: "",
    totalAmount: 0,
    taxAmount: 0,
    discount: 0,
    grandTotal: 0,
    currency: null,
    remarks: ""
  });

  // Fetch manufacturers
  useEffect(() => {
    const fetchManufacturers = async () => {
      try {
        const res = await ManufacturerAPI.getAllManufacturers();
        setManufacturers((res.data || []).map(m => ({
          value: m.manufacturer_id,
          label: m.name,
          contact: m.contact_number || "",
          address: m.address || ""
        })));
      } catch (err) {
        toast({ title: "Error fetching manufacturers", status: "error", duration: 3000 });
      }
    };
    fetchManufacturers();
  }, [toast]);

  // Fetch purchases
  const fetchPurchases = async () => {
    try {
      setLoading(true);
      const res = await PurchaseAPI.getAllPurchaseEntries();
      setPurchases(Array.isArray(res.data?.purchase_entries) ? res.data.purchase_entries : []);
    } catch (err) {
      toast({ title: "Error fetching purchases", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { fetchPurchases(); }, []);

  // Auto-calculate totals
  useEffect(() => {
    const quantity = parseFloat(formData.quantity || 0);
    const unitPrice = parseFloat(formData.unitPrice || 0);
    const total = quantity * unitPrice;
    const tax = parseFloat(formData.taxAmount || 0);
    const discount = parseFloat(formData.discount || 0);
    setFormData(prev => ({ ...prev, totalAmount: total, grandTotal: total + tax - discount }));
  }, [formData.quantity, formData.unitPrice, formData.taxAmount, formData.discount]);

  const handleVendorChange = (selected) => {
    setFormData(prev => ({
      ...prev,
      vendor: selected,
      vendorContact: selected?.contact || "",
      vendorAddress: selected?.address || ""
    }));
  };

  const handleSubmit = async () => {
    if (!formData.invoiceNo.trim()) return toast({ title: "Invoice No required", status: "error", duration: 3000 });
    if (!formData.invoiceDate) return toast({ title: "Invoice Date required", status: "error", duration: 3000 });
    if (!formData.vendor) return toast({ title: "Vendor required", status: "error", duration: 3000 });

    const payload = {
      invoice_no: formData.invoiceNo.trim(),
      invoice_date: formData.invoiceDate,
      purchase_order_no: formData.purchaseOrderNo,
      vendor_id: formData.vendor.value,
      vendor_contact: formData.vendorContact,
      vendor_address: formData.vendorAddress,
      payment_terms: formData.paymentTerms?.value || null,
      payment_status: formData.paymentStatus?.value || "Unpaid",
      quantity: Number(formData.quantity) || 0,
      unit_price: Number(formData.unitPrice) || 0,
      total_amount: Number(formData.totalAmount) || 0,
      tax_amount: Number(formData.taxAmount) || 0,
      discount: Number(formData.discount) || 0,
      grand_total: Number(formData.grandTotal) || 0,
      currency: formData.currency?.value || null,
      remarks: formData.remarks
    };

    setSubmitting(true);
    try {
      if (editingId) {
        await PurchaseAPI.updatePurchaseEntry(editingId, payload);
        toast({ title: "Purchase updated", status: "success", duration: 3000 });
      } else {
        await PurchaseAPI.addPurchaseEntry(payload);
        toast({ title: "Purchase added", status: "success", duration: 3000 });
      }

      setFormData({
        invoiceNo: "",
        invoiceDate: "",
        purchaseOrderNo: "",
        vendor: null,
        vendorContact: "",
        vendorAddress: "",
        paymentTerms: null,
        paymentStatus: { value: "Unpaid", label: "Unpaid" },
        quantity: "",
        unitPrice: "",
        totalAmount: 0,
        taxAmount: 0,
        discount: 0,
        grandTotal: 0,
        currency: null,
        remarks: ""
      });
      setEditingId(null);
      fetchPurchases();
    } catch (err) {
      toast({ title: err.response?.data?.message || "Server error", status: "error", duration: 3000 });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (p) => {
    const selectedVendor = manufacturers.find(m => m.value === p.vendor_id) || null;
    const selectedPaymentTerms = paymentTermsOptions.find(opt => opt.value === p.payment_terms) || null;
    const selectedPaymentStatus = paymentStatusOptions.find(opt => opt.value === p.payment_status) || { value: "Unpaid", label: "Unpaid" };
    const selectedCurrency = currencyOptions.find(opt => opt.value === p.currency) || null;

    setFormData({
      invoiceNo: p.invoice_no,
      invoiceDate: p.invoice_date,
      purchaseOrderNo: p.purchase_order_no,
      vendor: selectedVendor,
      vendorContact: p.vendor_contact,
      vendorAddress: p.vendor_address,
      paymentTerms: selectedPaymentTerms,
      paymentStatus: selectedPaymentStatus,
      quantity: p.quantity,
      unitPrice: p.unit_price,
      totalAmount: p.total_amount,
      taxAmount: p.tax_amount,
      discount: p.discount,
      grandTotal: p.grand_total,
      currency: selectedCurrency,
      remarks: p.remarks
    });
    setEditingId(p.purchase_id);
  };

  const handleDelete = async (id) => {
    try {
      await PurchaseAPI.deletePurchaseEntry(id);
      toast({ title: "Purchase deleted", status: "info", duration: 3000 });
      setPurchases(prev => prev.filter(p => p.purchase_id !== id));
    } catch {
      toast({ title: "Error deleting purchase", status: "error", duration: 3000 });
    }
  };

  const filteredPurchases = purchases.filter(p => p.invoice_no?.toLowerCase().includes(searchTerm.toLowerCase()));
  const totalPages = Math.ceil(filteredPurchases.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredPurchases.slice(indexOfFirstItem, indexOfLastItem);

  return (
    <Box bg="gray.50" minH="100vh" py={6}>
      <Container maxW="container.lg">
        <Heading mb={6} display="flex" alignItems="center" color="gray.700">
          <FiPlus style={{ marginRight: "10px", color: "#3182CE" }} /> Purchase Entry
        </Heading>

        {/* Form */}
        <Card shadow="md" mb={6} borderRadius="md">
          {/* Basic */}
          <CardHeader bg="blue.50" py={3} onClick={() => setBasicOpen(prev => !prev)} cursor="pointer">
            <Flex justify="space-between" align="center">
              <Heading as="h2" size="sm" color="blue.700">Basic Details</Heading>
              <IconButton icon={basicOpen ? <FiChevronUp /> : <FiChevronDown />} size="sm" variant="ghost" />
            </Flex>
          </CardHeader>
          <Collapse in={basicOpen}>
            <CardBody overflow="visible">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                <FormControl isRequired>
                  <FormLabel>Invoice No</FormLabel>
                  <Input value={formData.invoiceNo} onChange={e => setFormData({ ...formData, invoiceNo: e.target.value.toUpperCase() })} size="sm" />
                </FormControl>
                <FormControl isRequired>
                  <FormLabel>Invoice Date</FormLabel>
                  <Input type="date" value={formData.invoiceDate} onChange={e => setFormData({ ...formData, invoiceDate: e.target.value })} size="sm" />
                </FormControl>
                <FormControl>
                  <FormLabel>Purchase Order No</FormLabel>
                  <Input value={formData.purchaseOrderNo} onChange={e => setFormData({ ...formData, purchaseOrderNo: e.target.value })} size="sm" />
                </FormControl>
                <FormControl isRequired>
                  <FormLabel>Vendor</FormLabel>
                  <Select
                    options={manufacturers}
                    value={formData.vendor}
                    onChange={handleVendorChange}
                    placeholder="Select vendor"
                    styles={customSelectStyles}
                    menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                    menuPosition="fixed"
                  />
                </FormControl>
                <FormControl>
                  <FormLabel>Vendor Contact</FormLabel>
                  <Input value={formData.vendorContact} isReadOnly size="sm" />
                </FormControl>
                <FormControl>
                  <FormLabel>Vendor Address</FormLabel>
                  <Textarea value={formData.vendorAddress} isReadOnly size="sm" rows={2} />
                </FormControl>
                <FormControl>
                  <FormLabel>Payment Terms</FormLabel>
                  <Select
                    options={paymentTermsOptions}
                    value={formData.paymentTerms}
                    onChange={opt => setFormData({ ...formData, paymentTerms: opt })}
                    styles={customSelectStyles}
                    menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                    menuPosition="fixed"
                    placeholder="Select terms"
                  />
                </FormControl>
                <FormControl>
                  <FormLabel>Payment Status</FormLabel>
                  <Select
                    options={paymentStatusOptions}
                    value={formData.paymentStatus}
                    onChange={opt => setFormData({ ...formData, paymentStatus: opt })}
                    styles={customSelectStyles}
                    menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                    menuPosition="fixed"
                    placeholder="Select status"
                  />
                </FormControl>
              </SimpleGrid>
            </CardBody>
          </Collapse>

          {/* Financial */}
          <CardHeader bg="blue.50" py={3} onClick={() => setFinancialOpen(prev => !prev)} cursor="pointer">
            <Flex justify="space-between" align="center">
              <Heading as="h2" size="sm" color="blue.700">Financial Details</Heading>
              <IconButton icon={financialOpen ? <FiChevronUp /> : <FiChevronDown />} size="sm" variant="ghost" />
            </Flex>
          </CardHeader>
          <Collapse in={financialOpen}>
            <CardBody overflow="visible">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                <FormControl><FormLabel>Quantity</FormLabel><Input type="number" value={formData.quantity} onChange={e => setFormData({ ...formData, quantity: e.target.value })} size="sm" /></FormControl>
                <FormControl><FormLabel>Unit Price</FormLabel><Input type="number" value={formData.unitPrice} onChange={e => setFormData({ ...formData, unitPrice: e.target.value })} size="sm" /></FormControl>
                <FormControl><FormLabel>Total Amount</FormLabel><Input value={formData.totalAmount} isReadOnly size="sm" /></FormControl>
                <FormControl><FormLabel>Tax Amount</FormLabel><Input type="number" value={formData.taxAmount} onChange={e => setFormData({ ...formData, taxAmount: e.target.value })} size="sm" /></FormControl>
                <FormControl><FormLabel>Discount</FormLabel><Input type="number" value={formData.discount} onChange={e => setFormData({ ...formData, discount: e.target.value })} size="sm" /></FormControl>
                <FormControl><FormLabel>Grand Total</FormLabel><Input value={formData.grandTotal} isReadOnly size="sm" /></FormControl>
                <FormControl><FormLabel>Currency</FormLabel>
                  <Select
                    options={currencyOptions}
                    value={formData.currency}
                    onChange={opt => setFormData({ ...formData, currency: opt })}
                    styles={customSelectStyles}
                    menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                    menuPosition="fixed"
                    placeholder="Select currency"
                  />
                </FormControl>
                <FormControl colSpan={2}><FormLabel>Remarks</FormLabel><Textarea value={formData.remarks} onChange={e => setFormData({ ...formData, remarks: e.target.value })} size="sm" rows={2} /></FormControl>
              </SimpleGrid>
              <Button mt={4} colorScheme="blue" size="sm" isLoading={submitting} onClick={handleSubmit}>{editingId ? "Update Purchase" : "Add Purchase"}</Button>
            </CardBody>
          </Collapse>
        </Card>

        {/* Table */}
        <Card>
          <CardHeader bg="blue.50" py={3}>
            <Flex justify="space-between" align="center">
              <Heading as="h3" size="sm" color="blue.700">Purchases</Heading>
              <InputGroup size="sm" w="200px">
                <InputLeftElement><FiSearch color="gray.400" /></InputLeftElement>
                <Input placeholder="Search by Invoice" value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1) }} />
              </InputGroup>
            </Flex>
          </CardHeader>
          <CardBody>
            {loading ? <Spinner /> : filteredPurchases.length === 0 ? <Text>No purchases found</Text> : (
              <Box overflowX="auto">
                <Table size="sm" variant="striped" colorScheme="blue">
                  <Thead bg="blue.100">
                    <Tr>
                      <Th>Invoice No</Th>
                      <Th>Date</Th>
                      <Th>Vendor</Th>
                      <Th>Quantity</Th>
                      <Th>Unit Price</Th>
                      <Th>Total</Th>
                      <Th>Tax</Th>
                      <Th>Discount</Th>
                      <Th>Grand Total</Th>
                      <Th>Payment Status</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {currentItems.map((p) => (
                      <Tr key={p.purchase_id}>
                        <Td>{p.invoice_no}</Td>
                        <Td>{dayjs(p.invoice_date).format("DD-MM-YYYY")}</Td>
                        <Td>{manufacturers.find((m) => m.value === p.vendor_id)?.label || p.vendor_id}</Td>
                        <Td>{p.quantity}</Td>
                        <Td>{p.unit_price}</Td>
                        <Td>{p.total_amount}</Td>
                        <Td>{p.tax_amount}</Td>
                        <Td>{p.discount}</Td>
                        <Td>{p.grand_total}</Td>
                        <Td>{p.payment_status}</Td>
                        <Td>
                          <HStack spacing={2}>
                            <IconButton icon={<FiEdit />} size="xs" onClick={() => handleEdit(p)} />
                            <IconButton icon={<FiTrash2 />} size="xs" onClick={() => handleDelete(p.purchase_id)} />
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
                <Flex justify="space-between" mt={2}>
                  <Button size="xs" onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1}>Prev</Button>
                  <Text>Page {currentPage} / {totalPages}</Text>
                  <Button size="xs" onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages}>Next</Button>
                </Flex>
              </Box>
            )}
          </CardBody>
        </Card>
      </Container>
    </Box>
  );
};

export default PurchaseEntry;
