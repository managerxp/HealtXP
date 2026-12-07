import React, { useState, useEffect, useRef } from 'react';
import {
  Box, Container, VStack, HStack, Heading, Text, Button, Badge,
  Alert, AlertIcon, Spinner, Icon, Flex, useToast, SimpleGrid,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  ModalCloseButton, useDisclosure, Table, Thead, Tbody, Tr, Th, Td,
  TableContainer, Input, InputGroup, InputLeftElement, Grid, GridItem,
  FormControl, FormLabel, Select, IconButton, Checkbox, Tabs, TabList, TabPanels, Tab, TabPanel
} from '@chakra-ui/react';
import axios from 'axios';
import {
  FiSearch, FiEye, FiPrinter, FiDownload, FiFileText, FiX,
  FiCheckCircle, FiCreditCard, FiPlus, FiTrash2, FiUser, FiTag
} from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useReactToPrint } from 'react-to-print';
import DocumentPrintModal from '../Customization/DocumentPrintModal';

const BaseUrl = import.meta.env.VITE_API_URL;

// Helper function to convert number to words (Indian system) for Tally-style invoice
const numberToWords = (num) => {
  if (num === 0) return 'Zero';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const inWords = (n) => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' : '') + a[n % 10];
    if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' : '') + inWords(n % 100);
    if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' : '') + inWords(n % 1000);
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' : '') + inWords(n % 100000);
    return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' : '') + inWords(n % 10000000);
  };
  let str = inWords(Math.floor(num));
  return str + ' Rupees Only';
};

const UnpaidInvoicesPage = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const employeeId = user?.id || user?.employee_id;
  const hospitalName = user?.hospital_name || 'Hospital Name';
  const hospitalAddress = user?.hospital_address || 'Hospital Address Line 1, City - 000000';
  const hospitalPhone = user?.hospital_phone || '+91 00000 00000';
  const hospitalEmail = user?.hospital_email || 'info@hospital.com';
  
  const [activeTab, setActiveTab] = useState(0); // 0: Unpaid, 1: Paid
  
  const [invoices, setInvoices] = useState([]);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  
  const [paidInvoices, setPaidInvoices] = useState([]);
  const [filteredPaidInvoices, setFilteredPaidInvoices] = useState([]);
  const [loadingPaid, setLoadingPaid] = useState(false);
  const [paidSummary, setPaidSummary] = useState({ total_invoices: 0, total_amount: 0, total_items: 0, unique_patients: 0 });
  
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({
    total_invoices: 0, total_amount: 0, total_items: 0, unique_patients: 0
  });
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  
  const [paymentData, setPaymentData] = useState({
    payment_mode: 'cash', 
    bank_account_id: '',
    payment_reference: '', 
    currency: 'INR'
  });

  const [bankAccounts, setBankAccounts] = useState([]);

  // Discount State
  const [discountsList, setDiscountsList] = useState([]);
  const [selectedDiscount, setSelectedDiscount] = useState(null);
  const [applyingDiscount, setApplyingDiscount] = useState(false);

  // Create Invoice State
  const [patientsList, setPatientsList] = useState([]);
  const [servicesList, setServicesList] = useState([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [invoiceItems, setInvoiceItems] = useState([]);
  
  // Tally-style Entry Row State
  const [newServiceType, setNewServiceType] = useState('');
  const [newServiceId, setNewServiceId] = useState('');
  const [newQty, setNewQty] = useState(1);
  
  // Pending invoice data for payment
  const [patientSurgeries, setPatientSurgeries] = useState([]);
  
  // Payment in create modal
  const [createPaymentData, setCreatePaymentData] = useState({
    payment_mode: 'cash',
    bank_account_id: '',
    payment_reference: '',
    currency: 'INR'
  });

  // Create Invoice - Discount State
  const [createDiscountsList, setCreateDiscountsList] = useState([]);
  const [selectedCreateDiscount, setSelectedCreateDiscount] = useState(null);
  const [createDiscountId, setCreateDiscountId] = useState('');
  
  const [isCustomPrintOpen, setIsCustomPrintOpen] = useState(false);
  const [customPrintInvoice, setCustomPrintInvoice] = useState(null);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isPaymentOpen, onOpen: onPaymentOpen, onClose: onPaymentClose } = useDisclosure();
  const { isOpen: isCreateOpen, onOpen: onCreateOpen, onClose: onCreateClose } = useDisclosure();
  
  const toast = useToast();
  const navigate = useNavigate();
  const printRef = useRef();

  useEffect(() => {
    if (hospitalId) {
      fetchInvoices();
      fetchBankAccounts();
    }
  }, [hospitalId]);

  const fetchBankAccounts = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${BaseUrl}/finance/bank-accounts?hospital_id=${hospitalId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.data?.success) {
        setBankAccounts(res.data.data || []);
      }
    } catch (err) {
      // Non-blocking if accounting has not yet configured bank accounts
    }
  };

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${BaseUrl}/new-billing/unpaid-invoices?hospital_id=${hospitalId}`);
      if (response.data.success) {
        setInvoices(response.data.data);
        setFilteredInvoices(response.data.data);
        setSummary(response.data.summary);
        setTotalPages(Math.ceil(response.data.data.length / itemsPerPage));
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to fetch unpaid invoices', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const fetchPaidInvoices = async () => {
    try {
      setLoadingPaid(true);
      const response = await axios.get(`${BaseUrl}/new-billing/paid-invoices?hospital_id=${hospitalId}`);
      if (response.data.success) {
        setPaidInvoices(response.data.data);
        setFilteredPaidInvoices(response.data.data);
        setPaidSummary(response.data.summary);
        setTotalPages(Math.ceil(response.data.data.length / itemsPerPage));
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to fetch paid invoices', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoadingPaid(false);
    }
  };

  useEffect(() => {
    if (activeTab === 0) {
      let filtered = [...invoices];
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        filtered = filtered.filter(item =>
          item.patient_name?.toLowerCase().includes(term) ||
          item.invoice_number?.toLowerCase().includes(term) ||
          item.umr_number?.toLowerCase().includes(term) ||
          item.visits_id?.toLowerCase().includes(term) ||
          item.invoice_id?.toString().includes(term)
        );
      }
      setFilteredInvoices(filtered);
      setTotalPages(Math.ceil(filtered.length / itemsPerPage));
    } else if (activeTab === 1) {
      let filtered = [...paidInvoices];
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        filtered = filtered.filter(item =>
          item.patient_name?.toLowerCase().includes(term) ||
          item.invoice_number?.toLowerCase().includes(term) ||
          item.umr_number?.toLowerCase().includes(term) ||
          item.visits_id?.toLowerCase().includes(term) ||
          item.invoice_id?.toString().includes(term)
        );
      }
      setFilteredPaidInvoices(filtered);
      setTotalPages(Math.ceil(filtered.length / itemsPerPage));
    }
    setCurrentPage(1);
  }, [activeTab, invoices, paidInvoices, searchTerm]);

  const handleTabChange = (index) => {
    setActiveTab(index);
    setSearchTerm('');
    if (index === 1 && paidInvoices.length === 0) {
      fetchPaidInvoices();
    } else {
      setTotalPages(Math.ceil((index === 0 ? invoices : paidInvoices).length / itemsPerPage));
    }
  };

  const getEffectiveAmount = (invoice) => {
    return invoice.final_amount !== null && invoice.final_amount !== undefined 
      ? parseFloat(invoice.final_amount) 
      : parseFloat(invoice.total_amount);
  };

  const hasDiscountApplied = (invoice) => {
    return invoice.discount_code !== null && invoice.discount_code !== undefined;
  };

  const fetchPatients = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/patients?hospital_id=${hospitalId}`);
      if (response.data) {
        setPatientsList(response.data.patients || response.data.data || []);
      }
    } catch (error) {
      console.error('Error fetching patients:', error);
    }
  };

  const fetchServices = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/revised-service-map?hospital_id=${hospitalId}`);
      if (response.data) {
        setServicesList(response.data.data || []);
      }
    } catch (error) {
      console.error('Error fetching services:', error);
    }
  };

  const fetchDiscounts = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/discount?hospital_id=${hospitalId}`);
      if (response.data) {
        setDiscountsList(response.data.data || []);
      }
    } catch (error) {
      console.error('Error fetching discounts:', error);
    }
  };

  const fetchCreateDiscounts = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/discount?hospital_id=${hospitalId}`);
      if (response.data) {
        setCreateDiscountsList(response.data.data || []);
        setCreateDiscountId('');
        setSelectedCreateDiscount(null);
      }
    } catch (error) {
      console.error('Error fetching discounts:', error);
    }
  };

  const handleOpenCreateModal = () => {
    setSelectedPatient(null);
    setPatientSearch('');
    setInvoiceItems([]);
    setNewServiceType('');
    setNewServiceId('');
    setNewQty(1);
    setPendingInvoiceData(null);
    setCreatePaymentData({
      payment_mode: 'cash',
      payment_reference: '',
      currency: 'INR'
    });
    setCreateDiscountId('');
    setSelectedCreateDiscount(null);
    fetchPatients();
    fetchServices();
    fetchCreateDiscounts();
    onCreateOpen();
  };

  const calculateDiscountAmount = (total) => {
    if (!selectedCreateDiscount) return { discountAmount: 0, finalAmount: total };
    
    let discountAmount = 0;
    if (selectedCreateDiscount.discount_type === 'PERCENT') {
      discountAmount = (total * parseFloat(selectedCreateDiscount.discount_value)) / 100;
    } else if (selectedCreateDiscount.discount_type === 'FLAT') {
      discountAmount = parseFloat(selectedCreateDiscount.discount_value);
      if (discountAmount > total) {
        discountAmount = total;
      }
    }
    return {
      discountAmount: discountAmount,
      finalAmount: total - discountAmount
    };
  };

  useEffect(() => {
    if (!selectedPatient?.patient_id || !hospitalId) {
      setPatientSurgeries([]);
      return;
    }
    axios
      .get(`${BaseUrl}/ot-billing/surgeries?hospital_id=${hospitalId}&patient_id=${selectedPatient.patient_id}&only_unbilled=true`)
      .then((res) => setPatientSurgeries(res.data?.data || []))
      .catch(() => setPatientSurgeries([]));
  }, [selectedPatient, hospitalId]);

  const handleAddBillableSurgery = (surg) => {
    const exists = invoiceItems.find(
      (it) => Number(it.schedule_id) === Number(surg.schedule_id) || Number(it.service_id) === Number(surg.service_id)
    );
    if (exists) {
      toast({ title: 'Already Added', description: 'This surgery service is already in the invoice.', status: 'info', duration: 2000 });
      return;
    }
    const taxMultiplier = 1 + (parseFloat(surg.tax_percent || 0) / 100);
    const unitPrice = parseFloat(surg.service_price || surg.surgery_price || 0) * taxMultiplier;
    setInvoiceItems((prev) => [
      ...prev,
      {
        schedule_id: surg.schedule_id,
        service_id: surg.service_id,
        service_name: surg.service_name,
        service_type: surg.service_type || 'Operation Surgery',
        quantity: 1,
        unit_price: unitPrice.toFixed(2),
        total_price: unitPrice.toFixed(2),
      },
    ]);
  };

  const activeServicesList = servicesList.filter(s => s.is_active !== false);
  const serviceTypes = [...new Set(activeServicesList.map(s => s.service_type).filter(Boolean))];
  const availableServices = activeServicesList.filter(s => s.service_type === newServiceType);

  const handleAddServiceRow = () => {
    if (!newServiceId) {
      toast({ title: 'Select Service', description: 'Please select a service to add.', status: 'warning', duration: 2000 });
      return;
    }
    
    const service = servicesList.find(s => s.service_id === parseInt(newServiceId));
    if (service) {
      const exists = invoiceItems.find(item => item.service_id === service.service_id);
      if (exists) {
        toast({ title: 'Already Added', description: 'This service is already in the invoice.', status: 'info', duration: 2000 });
        return;
      }

      const qty = Math.max(1, parseInt(newQty) || 1);
      const newItem = {
        service_id: service.service_id,
        service_name: service.service_name,
        service_type: service.service_type,
        quantity: qty,
        unit_price: parseFloat(service.price).toFixed(2),
        total_price: (parseFloat(service.price) * qty).toFixed(2)
      };
      
      setInvoiceItems([...invoiceItems, newItem]);
      setNewServiceId(''); 
      setNewQty(1);
    }
  };

  const handleQtyChange = (serviceId, qty) => {
    const updatedItems = invoiceItems.map(item => {
      if (item.service_id === serviceId) {
        const newQty = Math.max(1, parseInt(qty) || 1);
        return {
          ...item,
          quantity: newQty,
          total_price: (parseFloat(item.unit_price) * newQty).toFixed(2)
        };
      }
      return item;
    });
    setInvoiceItems(updatedItems);
  };

  const handleRemoveItem = (serviceId) => {
    setInvoiceItems(invoiceItems.filter(item => item.service_id !== serviceId));
  };

  const calculateTotal = () => {
    return invoiceItems.reduce((sum, item) => sum + parseFloat(item.total_price), 0);
  };

  const handleGenerateInvoice = async () => {
    if (!selectedPatient) {
      toast({ title: 'No Patient Selected', description: 'Please search and select a patient.', status: 'warning', duration: 3000 });
      return;
    }
    if (invoiceItems.length === 0) {
      toast({ title: 'No Items Added', description: 'Please add at least one service.', status: 'warning', duration: 3000 });
      return;
    }

    setSubmitting(true);
    try {
      const formattedItems = invoiceItems.map(item => ({
        service_id: item.service_id,
        service_name: item.service_name,
        service_type: item.service_type,
        quantity: parseInt(item.quantity),
        unit_price: parseFloat(item.unit_price),
        ...(item.schedule_id ? { schedule_id: item.schedule_id, charge_category: 'PRIMARY_SURGERY' } : {}),
      }));

      const payload = {
        patient_id: parseInt(selectedPatient.patient_id),
        hospital_id: parseInt(hospitalId),
        visits_id: null,
        umr_number: selectedPatient.umr_no || null,
        invoice_date: new Date().toISOString(),
        created_by: employeeId ? parseInt(employeeId) : null,
        items: formattedItems,
        discount_id: selectedCreateDiscount?.discount_id || null
      };

      const response = await axios.post(`${BaseUrl}/new-billing/create-invoice`, payload);

      if (response.data.success) {
        toast({ title: 'Success', description: `Invoice ${response.data.data.invoice_number} generated successfully.${response.data.discount_applied ? ` Discount ${response.data.discount_details.discount_code} applied.` : ''}`, status: 'success', duration: 3000 });
        onCreateClose();
        setSelectedPatient(null);
        setPatientSearch('');
        setInvoiceItems([]);
        setNewServiceType('');
        setNewServiceId('');
        setNewQty(1);
        setPendingInvoiceData(null);
        setSelectedCreateDiscount(null);
        setCreateDiscountId('');
        fetchInvoices();
      } else {
        throw new Error(response.data.message || 'Failed to generate invoice');
      }
    } catch (error) {
      console.error('Error generating invoice:', error);
      toast({ title: 'Error', description: error.response?.data?.message || error.message || 'Failed to generate invoice.', status: 'error', duration: 3000 });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateInvoiceWithPayment = () => {
    if (!selectedPatient) {
      toast({ title: 'No Patient Selected', description: 'Please search and select a patient.', status: 'warning', duration: 3000 });
      return;
    }
    if (invoiceItems.length === 0) {
      toast({ title: 'No Items Added', description: 'Please add at least one service.', status: 'warning', duration: 3000 });
      return;
    }

    const formattedItems = invoiceItems.map(item => ({
      service_id: item.service_id,
      service_name: item.service_name,
      service_type: item.service_type,
      quantity: parseInt(item.quantity),
      unit_price: parseFloat(item.unit_price)
    }));

    setPendingInvoiceData({
      patient_id: parseInt(selectedPatient.patient_id),
      hospital_id: parseInt(hospitalId),
      visits_id: null,
      umr_number: selectedPatient.umr_no || null,
      invoice_date: new Date().toISOString(),
      created_by: employeeId ? parseInt(employeeId) : null,
      items: formattedItems,
      discount_id: selectedCreateDiscount?.discount_id || null
    });

    setCreatePaymentData({
      payment_mode: 'cash',
      payment_reference: '',
      currency: 'INR'
    });

    onPaymentOpen();
  };

  const handleCreatePaymentSubmit = async () => {
    if (!pendingInvoiceData) {
      toast({ title: 'Error', description: 'No invoice data found.', status: 'error', duration: 3000 });
      return;
    }

    if (!createPaymentData.payment_mode) {
      toast({ title: 'Payment Mode Required', description: 'Please select a payment mode.', status: 'warning', duration: 3000 });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...pendingInvoiceData,
        payment_mode: createPaymentData.payment_mode,
        bank_account_id: createPaymentData.payment_mode !== 'cash' && createPaymentData.bank_account_id ? parseInt(createPaymentData.bank_account_id, 10) : null,
        payment_reference: createPaymentData.payment_reference || null,
        currency: createPaymentData.currency || 'INR'
      };

      const response = await axios.post(`${BaseUrl}/new-billing/create-invoice-with-payment`, payload);

      if (response.data.success) {
        toast({ title: 'Success', description: `Invoice ${response.data.data.invoice_number} created with payment.${response.data.discount_applied ? ` Discount ${response.data.discount_details.discount_code} applied.` : ''}`, status: 'success', duration: 5000 });
        onPaymentClose();
        onCreateClose();
        setSelectedPatient(null);
        setPatientSearch('');
        setInvoiceItems([]);
        setNewServiceType('');
        setNewServiceId('');
        setNewQty(1);
        setPendingInvoiceData(null);
        setSelectedCreateDiscount(null);
        setCreateDiscountId('');
        fetchInvoices();
      } else {
        throw new Error(response.data.message || 'Failed to create invoice with payment');
      }
    } catch (error) {
      console.error('Error creating invoice with payment:', error);
      toast({ title: 'Error', description: error.response?.data?.message || error.message || 'Failed to create invoice with payment.', status: 'error', duration: 3000 });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyDiscount = async () => {
    if (!selectedInvoice) return;
    const invoiceId = Number(selectedInvoiceId ?? selectedInvoice?.invoice_id ?? selectedInvoice?.id);

    if (!Number.isFinite(invoiceId)) {
      toast({ title: 'Invalid Invoice', description: 'Could not determine the invoice id for discount application.', status: 'error', duration: 3000, isClosable: true });
      return;
    }

    if (!selectedDiscount) {
      toast({ title: 'No Discount Selected', description: 'Please select a discount to apply.', status: 'warning', duration: 3000 });
      return;
    }

    setApplyingDiscount(true);
    try {
      const payload = {
        discount_id: selectedDiscount.discount_id,
        updated_by: employeeId ? parseInt(employeeId) : null
      };

      const response = await axios.put(`${BaseUrl}/new-billing/update-discount/${invoiceId}`, payload);

      if (response.data.success) {
        toast({ title: 'Success', description: `Discount ${selectedDiscount.discount_code} applied successfully.`, status: 'success', duration: 3000 });

        const updatedFinalAmount = response.data.data.final_amount;
        const updatedInvoiceId = invoiceId;

        setSelectedInvoice({
          ...selectedInvoice,
          final_amount: updatedFinalAmount,
          discount_id: selectedDiscount.discount_id,
          discount_code: selectedDiscount.discount_code,
          discount_value: selectedDiscount.discount_value
        });

        setInvoices((currentInvoices) =>
          currentInvoices.map((invoice) =>
            Number(invoice.invoice_id) === updatedInvoiceId
              ? { ...invoice, final_amount: updatedFinalAmount, discount_id: selectedDiscount.discount_id, discount_code: selectedDiscount.discount_code, discount_value: selectedDiscount.discount_value }
              : invoice
          )
        );

        setFilteredInvoices((currentInvoices) =>
          currentInvoices.map((invoice) =>
            Number(invoice.invoice_id) === updatedInvoiceId
              ? { ...invoice, final_amount: updatedFinalAmount, discount_id: selectedDiscount.discount_id, discount_code: selectedDiscount.discount_code, discount_value: selectedDiscount.discount_value }
              : invoice
          )
        );
      } else {
        throw new Error(response.data.message || 'Failed to apply discount');
      }
    } catch (error) {
      console.error('Error applying discount:', error);
      toast({ title: 'Error', description: error.response?.data?.message || error.message || 'Failed to apply discount.', status: 'error', duration: 3000 });
    } finally {
      setApplyingDiscount(false);
    }
  };

  const handleRemoveDiscount = async () => {
    if (!selectedInvoice) return;
    const invoiceId = Number(selectedInvoiceId ?? selectedInvoice?.invoice_id ?? selectedInvoice?.id);

    if (!Number.isFinite(invoiceId)) {
      toast({ title: 'Invalid Invoice', description: 'Could not determine the invoice id for discount removal.', status: 'error', duration: 3000, isClosable: true });
      return;
    }

    setApplyingDiscount(true);
    try {
      const payload = {
        discount_id: null,
        updated_by: employeeId ? parseInt(employeeId) : null
      };

      const response = await axios.put(`${BaseUrl}/new-billing/update-discount/${invoiceId}`, payload);

      if (response.data.success) {
        toast({ title: 'Success', description: 'Discount removed successfully.', status: 'success', duration: 3000 });

        const updatedFinalAmount = response.data.data.final_amount;
        const updatedInvoiceId = invoiceId;

        setSelectedInvoice({
          ...selectedInvoice,
          final_amount: updatedFinalAmount,
          discount_id: null,
          discount_code: null,
          discount_value: null
        });

        setInvoices((currentInvoices) =>
          currentInvoices.map((invoice) =>
            Number(invoice.invoice_id) === updatedInvoiceId
              ? { ...invoice, final_amount: updatedFinalAmount, discount_id: null, discount_code: null, discount_value: null }
              : invoice
          )
        );

        setFilteredInvoices((currentInvoices) =>
          currentInvoices.map((invoice) =>
            Number(invoice.invoice_id) === updatedInvoiceId
              ? { ...invoice, final_amount: updatedFinalAmount, discount_id: null, discount_code: null, discount_value: null }
              : invoice
          )
        );
      } else {
        throw new Error(response.data.message || 'Failed to remove discount');
      }
    } catch (error) {
      console.error('Error removing discount:', error);
      toast({ title: 'Error', description: error.response?.data?.message || error.message || 'Failed to remove discount.', status: 'error', duration: 3000 });
    } finally {
      setApplyingDiscount(false);
    }
  };

  const getPaginatedData = () => {
    const data = activeTab === 0 ? filteredInvoices : filteredPaidInvoices;
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return data.slice(startIndex, endIndex);
  };

  const handleViewInvoice = (invoice) => { 
    setSelectedInvoice(invoice);
    setSelectedInvoiceId(Number(invoice?.invoice_id ?? invoice?.id ?? null));
    setSelectedDiscount(null);
    fetchDiscounts();
    onOpen(); 
  };

  const handlePayInvoice = () => {
    setPaymentData({ payment_mode: 'cash', bank_account_id: '', payment_reference: '', currency: 'INR' });
    onPaymentOpen();
  };

  const handlePaymentSubmit = async () => {
    if (!selectedInvoice) return;

    const invoiceId = Number(selectedInvoice?.invoice_id ?? selectedInvoice?.id);
    const patientId = Number(selectedInvoice?.patient_id);
    const hospitalIdValue = Number(selectedInvoice?.hospital_id ?? hospitalId);
    const amountValue = getEffectiveAmount(selectedInvoice);
    const paymentMode = paymentData.payment_mode?.trim();

    if (!Number.isFinite(invoiceId) || !Number.isFinite(patientId) || !Number.isFinite(hospitalIdValue) || !Number.isFinite(amountValue) || !paymentMode) {
      toast({ title: 'Validation Error', description: 'Missing invoice, patient, hospital, amount, or payment mode information.', status: 'warning', duration: 3000, isClosable: true });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        invoice_id: invoiceId, 
        patient_id: patientId, 
        visits_id: selectedInvoice.visits_id || null,
        umr_no: selectedInvoice.umr_number || null, 
        hospital_id: hospitalIdValue, 
        amount: amountValue,
        currency: paymentData.currency, 
        payment_mode: paymentMode,
        bank_account_id: paymentMode !== 'cash' && paymentData.bank_account_id ? parseInt(paymentData.bank_account_id, 10) : null,
        payment_reference: paymentData.payment_reference || null,
        received_by: employeeId ? parseInt(employeeId) : null
      };

      const response = await axios.post(`${BaseUrl}/invoice-payments`, payload);

      if (response.data.success) {
        toast({ title: 'Success', description: `Payment of ₹${amountValue.toFixed(2)} received successfully. Invoice marked as paid.`, status: 'success', duration: 5000, isClosable: true });
        onPaymentClose();
        onClose();
        fetchInvoices();
      }
    } catch (error) {
      toast({ title: 'Payment Failed', description: error.response?.data?.message || 'Failed to process payment', status: 'error', duration: 5000, isClosable: true });
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const formatCurrency = (amount) => parseFloat(amount).toFixed(2);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Invoice-${selectedInvoice?.invoice_number || 'print'}`,
    pageStyle: `
      @page { margin: 10mm; size: A4; }
      @media print {
        body { background: white; -webkit-print-color-adjust: exact; }
        .no-print { display: none !important; }
        .tally-invoice { border: 1px solid #000 !important; box-shadow: none !important; padding: 0 !important; }
        .tally-table th, .tally-table td { border-color: #000 !important; }
      }
    `,
  });

  const handleDownloadPDF = () => handlePrint();
  const handleCloseModal = () => { 
    onClose(); 
    setSelectedInvoice(null);
    setSelectedDiscount(null);
  };

  if (loading && activeTab === 0) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F8FAFC">
        <VStack spacing={4}>
          <Spinner size="xl" color="#1a73e8" thickness="4px" />
          <Text color="#7f8c9b" fontSize="12px">Loading invoices...</Text>
        </VStack>
      </Flex>
    );
  }

  const filteredPatients = patientsList.filter(p => 
    p.umr_no?.toLowerCase().includes(patientSearch.toLowerCase()) || 
    `${p.first_name} ${p.last_name}`.toLowerCase().includes(patientSearch.toLowerCase())
  );

  const totalAmount = calculateTotal();
  const { discountAmount, finalAmount } = calculateDiscountAmount(totalAmount);

  const activeSummary = activeTab === 0 ? summary : paidSummary;
  const activeData = getPaginatedData();

  const renderInvoiceRow = (invoice) => {
    const effectiveAmount = getEffectiveAmount(invoice);
    const discountApplied = hasDiscountApplied(invoice);
    
    return (
      <Tr key={invoice.invoice_id} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
        <Td>
          <Flex bg="#e8f0fe" borderRadius="4px" px="6px" py="2px" display="inline-flex">
            <Text fontSize="11px" fontWeight="600" color="#1a73e8">{invoice.invoice_number}</Text>
          </Flex>
        </Td>
        <Td>
          <Text fontSize="12px" color="#2c3e50">{invoice.patient_name}</Text>
          <Text fontSize="11px" color="#b0b8c4">ID: {invoice.patient_id}</Text>
        </Td>
        <Td>
          <VStack align="start" spacing="4px">
            <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="1px"><Text fontSize="10px" fontWeight="500" color="#7c3aed">UMR: {invoice.umr_number}</Text></Flex>
            {invoice.visits_id && <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="1px"><Text fontSize="10px" fontWeight="500" color="#0d9488">Visit: {invoice.visits_id}</Text></Flex>}
          </VStack>
        </Td>
        <Td>
          <VStack align="start" spacing="2px">
            {discountApplied ? (
              <>
                <Text fontSize="11px" color="#7f8c9b" textDecoration="line-through">
                  ₹{formatCurrency(invoice.total_amount)}
                </Text>
                <Text fontSize="13px" fontWeight="700" color="#0d9488">
                  ₹{formatCurrency(effectiveAmount)}
                </Text>
              </>
            ) : (
              <Text fontSize="13px" fontWeight="700" color={invoice.is_paid ? "#0d9488" : "#dc2626"}>
                ₹{formatCurrency(effectiveAmount)}
              </Text>
            )}
          </VStack>
        </Td>
        <Td>
          {discountApplied ? (
            <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="2px" display="inline-flex">
              <Text fontSize="10px" fontWeight="600" color="#7c3aed">
                {invoice.discount_code}
              </Text>
            </Flex>
          ) : (
            <Text fontSize="11px" color="#b0b8c4">—</Text>
          )}
        </Td>
        <Td>
          <Flex bg="#e8f0fe" borderRadius="4px" px="6px" py="2px" display="inline-flex">
            <Text fontSize="11px" fontWeight="500" color="#1a73e8">{invoice.invoice_items?.length || 0} items</Text>
          </Flex>
        </Td>
        <Td fontSize="12px" color="#5f6b7a">{formatDate(invoice.invoice_date)}</Td>
        <Td textAlign="right">
          <Button 
            leftIcon={<FiEye size={10} />} 
            size="sm" 
            h="28px" 
            px="10px" 
            bg="#1a73e8" 
            color="white" 
            borderRadius="6px" 
            fontSize="11px" 
            fontWeight="500" 
            _hover={{ bg: "#1557b0" }} 
            onClick={() => handleViewInvoice(invoice)}
          >
            View
          </Button>
        </Td>
      </Tr>
    );
  };

  return (
    <Box bg="#F8FAFC" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        <VStack spacing="16px" align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #e8ecf1">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#e8f0fe" p="8px" borderRadius="6px"><FiFileText size={16} color="#1a73e8" /></Box>
                <Heading fontSize="18px" fontWeight="600" color="#2c3e50">Billing & Invoices</Heading>
              </Flex>
              <Text fontSize="12px" color="#7f8c9b">Manage patient invoices, payments, and discounts</Text>
            </Box>
            <HStack spacing="12px">
              <Button 
                leftIcon={<FiPlus size={12} />} 
                bg="#1a73e8" 
                color="white" 
                onClick={handleOpenCreateModal} 
                size="sm" 
                h="32px" 
                px="14px" 
                borderRadius="6px" 
                fontSize="12px" 
                fontWeight="500" 
                _hover={{ bg: "#1557b0" }}
              >
                Create Invoice
              </Button>
            </HStack>
          </Flex>

          {/* Stats */}
          <SimpleGrid columns={{ base: 1, md: 4 }} spacing="12px" mb="8px">
            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #1a73e8" borderRadius="8px" p="14px">
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Invoices</Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{activeSummary.total_invoices}</Text>
              <Text fontSize="11px" color="#b0b8c4" mt="2px">{activeTab === 0 ? 'Unpaid' : 'Paid'} invoices</Text>
            </Box>
            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #0d9488" borderRadius="8px" p="14px">
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Amount</Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">₹{parseFloat(activeSummary.total_amount || 0).toFixed(2)}</Text>
              <Text fontSize="11px" color="#b0b8c4" mt="2px">{activeTab === 0 ? 'Outstanding balance' : 'Collected amount'}</Text>
            </Box>
            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #7c3aed" borderRadius="8px" p="14px">
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Items</Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{activeSummary.total_items}</Text>
              <Text fontSize="11px" color="#b0b8c4" mt="2px">Services/products</Text>
            </Box>
            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #ea580c" borderRadius="8px" p="14px">
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Unique Patients</Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{activeSummary.unique_patients}</Text>
              <Text fontSize="11px" color="#b0b8c4" mt="2px">Patients billed</Text>
            </Box>
          </SimpleGrid>

          {/* Search */}
          <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #e8ecf1" borderRadius="8px" px="14px" py="10px">
            <FiSearch size={12} color="#b0b8c4" />
            <Input
              placeholder="Search invoice number, patient, UMR, or Visit ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              variant="unstyled"
              fontSize="12.5px"
              color="#2c3e50"
              _placeholder={{ color: "#b0b8c4" }}
              flex="1"
            />
          </Flex>

          {/* Tabs for Unpaid and Paid */}
          <Tabs index={activeTab} onChange={handleTabChange} variant="unstyled">
            <TabList borderBottom="1px solid #e8ecf1" mb="16px">
              <Tab _selected={{ color: "#1a73e8", borderColor: "#1a73e8", borderBottom: "2px solid" }} color="#7f8c9b" fontWeight="500" fontSize="12.5px" py="10px" px="16px" borderBottom="2px solid transparent" mb="-1px">
                Unpaid Invoices {summary.total_invoices > 0 && `(${summary.total_invoices})`}
              </Tab>
              <Tab _selected={{ color: "#1a73e8", borderColor: "#1a73e8", borderBottom: "2px solid" }} color="#7f8c9b" fontWeight="500" fontSize="12.5px" py="10px" px="16px" borderBottom="2px solid transparent" mb="-1px">
                Paid Invoices {paidSummary.total_invoices > 0 && `(${paidSummary.total_invoices})`}
              </Tab>
            </TabList>

            <TabPanels>
              <TabPanel p={0}>
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
                  {filteredInvoices.length === 0 ? (
                    <Flex justify="center" align="center" h="250px" flexDirection="column">
                      <FiCheckCircle size={24} color="#b0b8c4" />
                      <Text fontSize="13px" color="#7f8c9b" fontWeight="500" mt="8px">No unpaid invoices found</Text>
                      <Text fontSize="11px" color="#b0b8c4">All invoices have been paid</Text>
                    </Flex>
                  ) : (
                    <TableContainer>
                      <Table variant="simple" size="sm">
                        <Thead bg="#fafbfc">
                          <Tr>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Invoice #</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Patient</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">UMR/Visit</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Amount</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Discount</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Items</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Date</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Action</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {activeData.map(invoice => renderInvoiceRow(invoice))}
                        </Tbody>
                      </Table>
                    </TableContainer>
                  )}
                </Box>
              </TabPanel>

              <TabPanel p={0}>
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
                  {loadingPaid ? (
                    <Flex justify="center" align="center" h="250px">
                      <Spinner size="lg" color="#1a73e8" />
                    </Flex>
                  ) : filteredPaidInvoices.length === 0 ? (
                    <Flex justify="center" align="center" h="250px" flexDirection="column">
                      <FiFileText size={24} color="#b0b8c4" />
                      <Text fontSize="13px" color="#7f8c9b" fontWeight="500" mt="8px">No paid invoices found</Text>
                      <Text fontSize="11px" color="#b0b8c4">Invoices will appear here once paid</Text>
                    </Flex>
                  ) : (
                    <TableContainer>
                      <Table variant="simple" size="sm">
                        <Thead bg="#fafbfc">
                          <Tr>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Invoice #</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Patient</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">UMR/Visit</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Amount</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Discount</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Items</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Date</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Action</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {activeData.map(invoice => renderInvoiceRow(invoice))}
                        </Tbody>
                      </Table>
                    </TableContainer>
                  )}
                </Box>
              </TabPanel>
            </TabPanels>
          </Tabs>

          {/* Pagination */}
          {totalPages > 1 && (
            <Flex justify="center" align="center" p="12px" borderTop="1px solid #e8ecf1" mt="-16px">
              <HStack spacing="4px">
                <Button size="sm" h="30px" px="10px" variant="outline" borderColor="#e8ecf1" color="#5f6b7a" borderRadius="6px" fontSize="11px" _hover={{ bg: "#f8f9fb" }} isDisabled={currentPage === 1} onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}>
                  Previous
                </Button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum = i + 1;
                  if (totalPages > 5 && currentPage > 3) {
                    pageNum = currentPage - 2 + i;
                    if (pageNum > totalPages) pageNum = totalPages - 4 + i;
                  }
                  return (
                    <Button key={pageNum} size="sm" h="30px" minW="30px" px="10px" variant={currentPage === pageNum ? "solid" : "outline"} bg={currentPage === pageNum ? "#1a73e8" : "white"} color={currentPage === pageNum ? "white" : "#5f6b7a"} borderColor={currentPage === pageNum ? "#1a73e8" : "#e8ecf1"} borderRadius="6px" fontSize="11px" _hover={currentPage === pageNum ? { bg: "#1557b0" } : { bg: "#f8f9fb" }} onClick={() => setCurrentPage(pageNum)}>
                      {pageNum}
                    </Button>
                  );
                })}
                <Button size="sm" h="30px" px="10px" variant="outline" borderColor="#e8ecf1" color="#5f6b7a" borderRadius="6px" fontSize="11px" _hover={{ bg: "#f8f9fb" }} isDisabled={currentPage === totalPages} onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}>
                  Next
                </Button>
              </HStack>
            </Flex>
          )}
        </VStack>
      </Container>

      {/* Create Invoice Modal */}
      <Modal isOpen={isCreateOpen} onClose={onCreateClose} size="6xl" scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
            <Flex align="center" gap="8px">
              <FiPlus size={14} color="#1a73e8" />
              <Box>
                <Text fontSize="14px" fontWeight="600" color="#2c3e50">Create New Invoice</Text>
                <Text fontSize="12px" color="#7f8c9b" mt="2px">Search patient and add services to generate invoice</Text>
              </Box>
            </Flex>
          </ModalHeader>
          <ModalCloseButton />
          
          <ModalBody p="24px" bg="#F8FAFC" overflowY="auto">
            <VStack spacing="20px" align="stretch">
              {!selectedPatient ? (
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="16px">
                  <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="12px">Step 1: Select Patient</Text>
                  <InputGroup size="sm" mb="16px">
                    <InputLeftElement pointerEvents="none"><FiSearch size={12} color="#b0b8c4" /></InputLeftElement>
                    <Input
                      placeholder="Search by UMR No or Patient Name..."
                      value={patientSearch}
                      onChange={(e) => setPatientSearch(e.target.value)}
                      bg="white"
                      borderColor="#e8ecf1"
                      borderRadius="6px"
                      fontSize="12px"
                      _placeholder={{ color: "#b0b8c4" }}
                      _hover={{ borderColor: "#d0d5dd" }}
                      _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                    />
                  </InputGroup>
                  <Box maxH="300px" overflowY="auto" border="1px solid #f0f2f5" borderRadius="6px">
                    {filteredPatients.length > 0 ? (
                      filteredPatients.map(p => (
                        <Flex
                          key={p.patient_id}
                          p="12px"
                          borderBottom="1px solid #f0f2f5"
                          _hover={{ bg: "#f8f9fb", cursor: "pointer" }}
                          onClick={() => setSelectedPatient(p)}
                          align="center"
                          justify="space-between"
                        >
                          <HStack spacing="12px">
                            <Flex w="32px" h="32px" bg="#e8f0fe" borderRadius="6px" align="center" justify="center">
                              <FiUser size={12} color="#1a73e8" />
                            </Flex>
                            <Box>
                              <Text fontSize="12px" color="#2c3e50" fontWeight="600">{p.first_name} {p.last_name}</Text>
                              <Text fontSize="11px" color="#b0b8c4">ID: {p.patient_id} • {p.gender} • {p.age}y</Text>
                            </Box>
                          </HStack>
                          <Flex bg="#f5f3ff" borderRadius="4px" px="8px" py="4px">
                            <Text fontSize="11px" color="#7c3aed" fontWeight="500">UMR: {p.umr_no}</Text>
                          </Flex>
                        </Flex>
                      ))
                    ) : (
                      <Flex p="20px" justify="center" align="center" flexDirection="column">
                        <FiUser size={20} color="#b0b8c4" />
                        <Text fontSize="12px" color="#7f8c9b" mt="8px">No patients found. Try a different search.</Text>
                      </Flex>
                    )}
                  </Box>
                </Box>
              ) : (
                <Box bg="white" border="1px solid #e8ecf1" borderLeft="3px solid #0d9488" borderRadius="6px" p="16px">
                  <Flex justify="space-between" align="center">
                    <HStack spacing="12px">
                      <Flex w="36px" h="36px" bg="#e8f0fe" borderRadius="6px" align="center" justify="center">
                        <FiUser size={14} color="#1a73e8" />
                      </Flex>
                      <Box>
                        <Text fontSize="13px" color="#2c3e50" fontWeight="600">{selectedPatient.first_name} {selectedPatient.last_name}</Text>
                        <Text fontSize="11px" color="#7f8c9b">ID: {selectedPatient.patient_id} • {selectedPatient.gender} • {selectedPatient.age}y</Text>
                      </Box>
                    </HStack>
                    <HStack spacing="12px">
                      <Flex bg="#f5f3ff" borderRadius="4px" px="8px" py="4px"><Text fontSize="11px" color="#7c3aed" fontWeight="500">UMR: {selectedPatient.umr_no}</Text></Flex>
                      <Button size="xs" h="24px" px="8px" variant="outline" borderColor="#e8ecf1" color="#5f6b7a" borderRadius="4px" fontSize="11px" onClick={() => setSelectedPatient(null)}>Change</Button>
                    </HStack>
                  </Flex>
                </Box>
              )}

              {selectedPatient && (
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="16px">
                  <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="12px">Step 2: Add Services</Text>
                  {patientSurgeries.length > 0 && (
                    <Box mb="12px" p="10px 12px" bg="#f0f9ff" border="1px solid #bae6fd" borderRadius="6px">
                      <Text fontSize="11px" fontWeight="600" color="#0369a1" mb="6px">
                        Unbilled Eligible Surgeries (Operation Surgery Service Master)
                      </Text>
                      <Flex gap="8px" flexWrap="wrap">
                        {patientSurgeries.map((s) => (
                          <Button
                            key={s.schedule_id}
                            size="xs"
                            colorScheme="blue"
                            variant="outline"
                            onClick={() => handleAddBillableSurgery(s)}
                          >
                            + {s.surgery_name} (₹{formatCurrency(s.service_price || s.surgery_price)}) [{s.schedule_status}]
                          </Button>
                        ))}
                      </Flex>
                    </Box>
                  )}
                  
                  <TableContainer border="1px solid #f0f2f5" borderRadius="6px">
                    <Table variant="simple" size="sm">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th fontSize="10px" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Type</Th>
                          <Th fontSize="10px" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Service Name</Th>
                          <Th fontSize="10px" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Qty</Th>
                          <Th fontSize="10px" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Rate</Th>
                          <Th fontSize="10px" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Amount</Th>
                          <Th fontSize="10px" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Action</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {invoiceItems.map(item => (
                          <Tr key={item.service_id} borderBottom="1px solid #f0f2f5" _hover={{ bg: "#f8f9fb" }}>
                            <Td fontSize="12px" color="#5f6b7a">{item.service_type}</Td>
                            <Td fontSize="12px" color="#2c3e50" fontWeight="500">{item.service_name}</Td>
                            <Td textAlign="right">
                              <Input
                                type="number"
                                value={item.quantity}
                                onChange={(e) => handleQtyChange(item.service_id, e.target.value)}
                                size="xs"
                                w="60px"
                                textAlign="right"
                                bg="white"
                                borderColor="#e8ecf1"
                                borderRadius="4px"
                              />
                            </Td>
                            <Td fontSize="12px" color="#5f6b7a" textAlign="right">₹{item.unit_price}</Td>
                            <Td fontSize="12px" color="#2c3e50" fontWeight="600" textAlign="right">₹{item.total_price}</Td>
                            <Td textAlign="right">
                              <IconButton
                                icon={<FiTrash2 size={11} />}
                                size="sm"
                                w="28px"
                                h="28px"
                                minW="28px"
                                variant="ghost"
                                color="#7f8c9b"
                                borderRadius="6px"
                                _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                                onClick={() => handleRemoveItem(item.service_id)}
                                aria-label="Remove"
                              />
                            </Td>
                          </Tr>
                        ))}
                        
                        <Tr bg="#F8FAFC" borderBottom="1px solid #f0f2f5">
                          <Td>
                            <Select
                              placeholder="Select Type"
                              value={newServiceType}
                              onChange={(e) => { setNewServiceType(e.target.value); setNewServiceId(''); }}
                              size="xs"
                              bg="white"
                              borderColor="#e8ecf1"
                              borderRadius="4px"
                              fontSize="11px"
                            >
                              {serviceTypes.map(type => <option key={type} value={type}>{type}</option>)}
                            </Select>
                          </Td>
                          <Td>
                            <Select
                              placeholder="Select Service"
                              value={newServiceId}
                              onChange={(e) => setNewServiceId(e.target.value)}
                              size="xs"
                              bg="white"
                              borderColor="#e8ecf1"
                              borderRadius="4px"
                              fontSize="11px"
                              isDisabled={!newServiceType}
                            >
                              {availableServices.map(s => <option key={s.service_id} value={s.service_id}>{s.service_name}</option>)}
                            </Select>
                          </Td>
                          <Td textAlign="right">
                            <Input
                              type="number"
                              value={newQty}
                              onChange={(e) => setNewQty(e.target.value)}
                              size="xs"
                              w="60px"
                              textAlign="right"
                              bg="white"
                              borderColor="#e8ecf1"
                              borderRadius="4px"
                              fontSize="11px"
                              isDisabled={!newServiceId}
                            />
                          </Td>
                          <Td fontSize="12px" color="#5f6b7a" textAlign="right">
                            ₹{newServiceId ? parseFloat(servicesList.find(s => s.service_id === parseInt(newServiceId))?.price || 0).toFixed(2) : '0.00'}
                          </Td>
                          <Td fontSize="12px" color="#2c3e50" fontWeight="600" textAlign="right">
                            ₹{newServiceId && newQty ? (parseFloat(servicesList.find(s => s.service_id === parseInt(newServiceId))?.price || 0) * parseInt(newQty || 0)).toFixed(2) : '0.00'}
                          </Td>
                          <Td textAlign="right">
                            <Button
                              leftIcon={<FiPlus size={10} />}
                              bg="#1a73e8"
                              color="white"
                              onClick={handleAddServiceRow}
                              size="xs"
                              h="24px"
                              px="8px"
                              borderRadius="4px"
                              fontSize="10px"
                              isDisabled={!newServiceId}
                            >
                              Add
                            </Button>
                          </Td>
                        </Tr>
                      </Tbody>
                    </Table>
                  </TableContainer>
                  
                  <Flex justify="flex-end" align="center" width="100%" gap="12px" p="12px 16px" mt="8px" bg="#fafbfc" borderTop="1px solid #e8ecf1" borderRadius="6px">
                    <Text fontSize="12px" fontWeight="600" color="#5f6b7a">Subtotal:</Text>
                    <Text fontSize="16px" fontWeight="700" color="#2c3e50">₹{formatCurrency(totalAmount)}</Text>
                  </Flex>
                </Box>
              )}

              {selectedPatient && invoiceItems.length > 0 && (
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="16px">
                  <Flex align="center" gap="8px" mb="12px">
                    <FiTag size={16} color="#7c3aed" />
                    <Text fontSize="13px" fontWeight="600" color="#2c3e50">Apply Discount (Optional)</Text>
                  </Flex>
                  
                  <Flex gap="12px" align="center" flexWrap="wrap">
                    <Select
                      placeholder="Select Discount"
                      value={createDiscountId}
                      onChange={(e) => {
                        const discountId = e.target.value;
                        setCreateDiscountId(discountId);
                        const discount = createDiscountsList.find(d => d.discount_id === parseInt(discountId));
                        setSelectedCreateDiscount(discount);
                      }}
                      size="sm"
                      bg="white"
                      borderColor="#e8ecf1"
                      borderRadius="6px"
                      fontSize="12px"
                      minW="300px"
                      flex="1"
                      _hover={{ borderColor: "#d0d5dd" }}
                      _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                    >
                      {createDiscountsList.filter(d => d.is_active).map((discount) => (
                        <option key={discount.discount_id} value={discount.discount_id}>
                          {discount.discount_code} - {discount.discount_name} ({discount.discount_value}% OFF)
                          {discount.valid_to && ` • Valid till ${new Date(discount.valid_to).toLocaleDateString()}`}
                        </option>
                      ))}
                    </Select>
                    
                    {selectedCreateDiscount && (
                      <Button
                        size="sm"
                        variant="ghost"
                        color="#dc2626"
                        onClick={() => {
                          setCreateDiscountId('');
                          setSelectedCreateDiscount(null);
                        }}
                        borderRadius="6px"
                        fontSize="12px"
                        fontWeight="500"
                        _hover={{ bg: "#fef2f2" }}
                      >
                        Clear
                      </Button>
                    )}
                  </Flex>
                  
                  {selectedCreateDiscount && (
                    <Alert status="info" borderRadius="6px" mt="12px" bg="#f5f3ff" border="1px solid #ddd6fe">
                      <AlertIcon color="#7c3aed" />
                      <Box>
                        <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                          {selectedCreateDiscount.discount_code} - {selectedCreateDiscount.discount_name}
                        </Text>
                        <Text fontSize="11px" color="#5f6b7a">
                          {selectedCreateDiscount.discount_type === 'PERCENT' 
                            ? `${selectedCreateDiscount.discount_value}% off on subtotal` 
                            : `₹${selectedCreateDiscount.discount_value} flat off on subtotal`
                          }
                          {selectedCreateDiscount.valid_from && selectedCreateDiscount.valid_to && (
                            <> • Valid until {new Date(selectedCreateDiscount.valid_to).toLocaleDateString()}</>
                          )}
                        </Text>
                        <Text fontSize="11px" color="#0d9488" fontWeight="500" mt="4px">
                          Discount: ₹{formatCurrency(discountAmount)} • Final Amount: ₹{formatCurrency(finalAmount)}
                        </Text>
                      </Box>
                    </Alert>
                  )}

                  {selectedCreateDiscount && (
                    <Flex justify="flex-end" align="center" width="100%" gap="16px" p="12px" mt="12px" bg="#f5f3ff" borderRadius="6px" border="1px solid #ddd6fe">
                      <VStack align="end" spacing="2px">
                        <Text fontSize="11px" color="#7f8c9b" textDecoration="line-through">
                          Subtotal: ₹{formatCurrency(totalAmount)}
                        </Text>
                        <Text fontSize="11px" color="#7c3aed">
                          Discount: -₹{formatCurrency(discountAmount)}
                        </Text>
                        <Text fontSize="14px" fontWeight="700" color="#0d9488">
                          Final Total: ₹{formatCurrency(finalAmount)}
                        </Text>
                      </VStack>
                    </Flex>
                  )}
                </Box>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter bg="white" borderTop="1px solid #e8ecf1" py="12px">
            <Flex justify="space-between" align="center" w="100%">
              <Button variant="ghost" onClick={onCreateClose} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>
                Close
              </Button>
              
              <HStack spacing="8px">
                <Button
                  bg="#1a73e8"
                  color="white"
                  onClick={handleGenerateInvoice}
                  isLoading={submitting}
                  loadingText="Generating..."
                  size="sm"
                  h="32px"
                  px="16px"
                  borderRadius="6px"
                  fontSize="12px"
                  fontWeight="500"
                  _hover={{ bg: "#1557b0" }}
                  isDisabled={!selectedPatient || invoiceItems.length === 0}
                  leftIcon={<FiFileText size={12} />}
                >
                  Generate Invoice
                </Button>

                <Button
                  bg="#0d9488"
                  color="white"
                  onClick={handleGenerateInvoiceWithPayment}
                  size="sm"
                  h="32px"
                  px="16px"
                  borderRadius="6px"
                  fontSize="12px"
                  fontWeight="500"
                  _hover={{ bg: "#0f766e" }}
                  isDisabled={!selectedPatient || invoiceItems.length === 0}
                  leftIcon={<FiCreditCard size={12} />}
                >
                  Generate & Pay
                </Button>
              </HStack>
            </Flex>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Invoice Details Modal */}
      <Modal isOpen={isOpen} onClose={handleCloseModal} size="6xl" scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
            <Flex justify="space-between" align="center">
              <Flex align="center" gap="8px">
                <FiFileText size={14} color="#1a73e8" />
                <Box>
                  <Text fontSize="14px" fontWeight="600" color="#2c3e50">Invoice Details</Text>
                  <Text fontSize="12px" color="#7f8c9b" mt="2px">{selectedInvoice?.invoice_number}</Text>
                </Box>
              </Flex>
              <HStack spacing="8px" className="no-print">
                <Button
                  leftIcon={<FiPrinter size={12} />}
                  bg="#1a73e8"
                  color="white"
                  onClick={() => {
                    setCustomPrintInvoice(selectedInvoice);
                    setIsCustomPrintOpen(true);
                  }}
                  size="sm"
                  h="32px"
                  px="14px"
                  borderRadius="6px"
                  fontSize="12px"
                  isDisabled={!selectedInvoice}
                  _hover={{ bg: "#1557b0" }}
                >
                  Print Custom Invoice
                </Button>
                <Button leftIcon={<FiDownload size={12} />} variant="outline" borderColor="#0d9488" color="#0d9488" onClick={handleDownloadPDF} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" isDisabled={!selectedInvoice} _hover={{ bg: "#f0fdfa" }}>
                  Download PDF
                </Button>
                <Button leftIcon={<FiX size={12} />} variant="ghost" onClick={handleCloseModal} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>
                  Close
                </Button>
              </HStack>
            </Flex>
          </ModalHeader>
          
          <ModalBody p="24px" bg="#F8FAFC" overflowY="auto">
            {selectedInvoice && (
              <VStack spacing="16px" align="stretch">
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="16px">
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
                    <Box>
                      <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="8px">Patient Information</Text>
                      <VStack align="start" spacing="6px" fontSize="12px">
                        <Box><Text color="#b0b8c4" fontSize="11px">Patient Name</Text><Text color="#2c3e50" fontWeight="500">{selectedInvoice.patient_name}</Text></Box>
                        <Box><Text color="#b0b8c4" fontSize="11px">Patient ID</Text><Text color="#2c3e50" fontWeight="500">#{selectedInvoice.patient_id}</Text></Box>
                        <Box><Text color="#b0b8c4" fontSize="11px">UMR Number</Text><Text color="#2c3e50" fontWeight="500">{selectedInvoice.umr_number}</Text></Box>
                        <Box><Text color="#b0b8c4" fontSize="11px">Visit ID</Text><Text color="#2c3e50" fontWeight="500">{selectedInvoice.visits_id || 'N/A'}</Text></Box>
                      </VStack>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="8px">Invoice Information</Text>
                      <VStack align="start" spacing="6px" fontSize="12px">
                        <Box><Text color="#b0b8c4" fontSize="11px">Invoice Number</Text><Text color="#2c3e50" fontWeight="500">{selectedInvoice.invoice_number}</Text></Box>
                        <Box><Text color="#b0b8c4" fontSize="11px">Invoice Date</Text><Text color="#2c3e50" fontWeight="500">{formatDate(selectedInvoice.invoice_date)}</Text></Box>
                        <Box>
                          <Text color="#b0b8c4" fontSize="11px">Status</Text>
                          {selectedInvoice.is_paid ? (
                            <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="11px" fontWeight="500" color="#0d9488">PAID</Text>
                            </Flex>
                          ) : (
                            <Flex bg="#fef2f2" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="11px" fontWeight="500" color="#dc2626">UNPAID</Text>
                            </Flex>
                          )}
                        </Box>
                        <Box>
                          <Text color="#b0b8c4" fontSize="11px">Total Amount</Text>
                          <Text fontSize="16px" fontWeight="700" color="#2c3e50">₹{formatCurrency(selectedInvoice.total_amount)}</Text>
                        </Box>
                        {hasDiscountApplied(selectedInvoice) && selectedInvoice.final_amount && (
                          <>
                            <Box>
                              <Text color="#b0b8c4" fontSize="11px">Discount Applied</Text>
                              <Flex bg="#f5f3ff" borderRadius="4px" px="8px" py="4px" display="inline-flex">
                                <Text fontSize="12px" fontWeight="600" color="#7c3aed">
                                  {selectedInvoice.discount_code} ({selectedInvoice.discount_value}% OFF)
                                </Text>
                              </Flex>
                            </Box>
                            <Box>
                              <Text color="#b0b8c4" fontSize="11px">Final Amount (After Discount)</Text>
                              <Text fontSize="16px" fontWeight="700" color="#0d9488">₹{formatCurrency(selectedInvoice.final_amount)}</Text>
                            </Box>
                          </>
                        )}
                      </VStack>
                    </Box>
                  </SimpleGrid>
                </Box>

                {/* Discount Section - Only show for unpaid invoices */}
                {!selectedInvoice.is_paid && (
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="16px">
                    <Flex justify="space-between" align="center">
                      <Flex align="center" gap="8px">
                        <FiTag size={16} color="#7c3aed" />
                        <Text fontSize="13px" fontWeight="600" color="#2c3e50">Apply Discount</Text>
                      </Flex>
                      {hasDiscountApplied(selectedInvoice) && (
                        <Badge colorScheme="purple" fontSize="11px" px="8px" py="4px" borderRadius="4px">
                          Discount Applied
                        </Badge>
                      )}
                    </Flex>
                    
                    <Flex gap="12px" mt="12px" align="center" flexWrap="wrap">
                      <Select
                        placeholder="Select Discount"
                        value={selectedDiscount?.discount_id || ''}
                        onChange={(e) => {
                          const discount = discountsList.find(d => d.discount_id === parseInt(e.target.value));
                          setSelectedDiscount(discount);
                        }}
                        size="sm"
                        bg="white"
                        borderColor="#e8ecf1"
                        borderRadius="6px"
                        fontSize="12px"
                        minW="250px"
                        flex="1"
                        isDisabled={hasDiscountApplied(selectedInvoice)}
                        _hover={{ borderColor: "#d0d5dd" }}
                        _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                      >
                        {discountsList.filter(d => d.is_active).map((discount) => (
                          <option key={discount.discount_id} value={discount.discount_id}>
                            {discount.discount_code} - {discount.discount_name} ({discount.discount_value}% OFF)
                          </option>
                        ))}
                      </Select>
                      
                      {selectedDiscount && !hasDiscountApplied(selectedInvoice) && (
                        <Button
                          size="sm"
                          bg="#7c3aed"
                          color="white"
                          onClick={handleApplyDiscount}
                          isLoading={applyingDiscount}
                          loadingText="Applying..."
                          borderRadius="6px"
                          fontSize="12px"
                          fontWeight="500"
                          _hover={{ bg: "#6d28d9" }}
                        >
                          Apply
                        </Button>
                      )}
                      
                      {hasDiscountApplied(selectedInvoice) && (
                        <Button
                          size="sm"
                          variant="outline"
                          borderColor="#dc2626"
                          color="#dc2626"
                          onClick={handleRemoveDiscount}
                          isLoading={applyingDiscount}
                          loadingText="Removing..."
                          borderRadius="6px"
                          fontSize="12px"
                          fontWeight="500"
                          _hover={{ bg: "#fef2f2" }}
                        >
                          Remove Discount
                        </Button>
                      )}
                    </Flex>
                    
                    {selectedDiscount && !hasDiscountApplied(selectedInvoice) && (
                      <Alert status="info" borderRadius="6px" mt="12px" bg="#f5f3ff" border="1px solid #ddd6fe">
                        <AlertIcon color="#7c3aed" />
                        <Box>
                          <Text fontSize="12px" fontWeight="600" color="#2c3e50">
                            {selectedDiscount.discount_code} - {selectedDiscount.discount_name}
                          </Text>
                          <Text fontSize="11px" color="#5f6b7a">
                            {selectedDiscount.discount_type}: {selectedDiscount.discount_value}% off on total amount
                            {selectedDiscount.valid_from && selectedDiscount.valid_to && (
                              <> • Valid until {new Date(selectedDiscount.valid_to).toLocaleDateString()}</>
                            )}
                          </Text>
                          <Text fontSize="11px" color="#0d9488" fontWeight="500" mt="4px">
                            You will save ₹{((parseFloat(selectedInvoice.total_amount) * parseFloat(selectedDiscount.discount_value)) / 100).toFixed(2)}
                          </Text>
                        </Box>
                      </Alert>
                    )}
                  </Box>
                )}

                <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" overflow="hidden">
                  <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #e8ecf1">
                    <Text fontSize="11px" fontWeight="600" color="#5f6b7a" textTransform="uppercase">Invoice Items</Text>
                  </Flex>
                  <TableContainer>
                    <Table variant="simple" size="sm">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">#</Th>
                          <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Service Name</Th>
                          <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Qty</Th>
                          <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Unit Price</Th>
                          <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Total</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {selectedInvoice.invoice_items && selectedInvoice.invoice_items.length > 0 ? (
                          selectedInvoice.invoice_items.map((item, index) => (
                            <Tr key={item.item_id || index} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
                              <Td fontSize="12px" color="#7f8c9b">{index + 1}</Td>
                              <Td fontSize="12px" color="#2c3e50">{item.service_name}</Td>
                              <Td fontSize="12px" color="#5f6b7a" textAlign="right">{item.quantity}</Td>
                              <Td fontSize="12px" color="#5f6b7a" textAlign="right">₹{formatCurrency(item.unit_price)}</Td>
                              <Td fontSize="12px" color="#2c3e50" fontWeight="600" textAlign="right">₹{formatCurrency(item.total_price)}</Td>
                            </Tr>
                          ))
                        ) : (
                          <Tr><Td colSpan={5} textAlign="center" py="16px"><Text fontSize="12px" color="#7f8c9b">No items found</Text></Td></Tr>
                        )}
                      </Tbody>
                    </Table>
                  </TableContainer>
                  <Flex justify="flex-end" align="center" width="100%" gap="12px" p="12px 16px" bg="#fafbfc" borderTop="1px solid #e8ecf1">
                    <Text fontSize="12px" fontWeight="600" color="#5f6b7a">Subtotal:</Text>
                    <Text fontSize="14px" fontWeight="600" color="#2c3e50">₹{formatCurrency(selectedInvoice.total_amount)}</Text>
                    {hasDiscountApplied(selectedInvoice) && selectedInvoice.final_amount && (
                      <>
                        <Text fontSize="12px" fontWeight="600" color="#7c3aed">Discount:</Text>
                        <Text fontSize="14px" fontWeight="600" color="#7c3aed">
                          -₹{(parseFloat(selectedInvoice.total_amount) - parseFloat(selectedInvoice.final_amount)).toFixed(2)}
                        </Text>
                      </>
                    )}
                    <Text fontSize="12px" fontWeight="600" color="#5f6b7a">Total:</Text>
                    <Text fontSize="16px" fontWeight="700" color={hasDiscountApplied(selectedInvoice) ? "#0d9488" : (selectedInvoice.is_paid ? "#0d9488" : "#dc2626")}>
                      ₹{formatCurrency(getEffectiveAmount(selectedInvoice))}
                    </Text>
                  </Flex>
                </Box>

                <Text fontSize="11px" color="#b0b8c4" textAlign="right">Created by: {selectedInvoice.created_by_name || 'N/A'} • {formatDate(selectedInvoice.created_at)}</Text>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter borderTop="1px solid #e8ecf1" bg="white">
            {!selectedInvoice?.is_paid && (
              <Button leftIcon={<FiCreditCard size={12} />} bg="#0d9488" color="white" onClick={handlePayInvoice} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#0f766e" }} mr="8px">
                Pay Now
              </Button>
            )}
            <Button variant="ghost" onClick={handleCloseModal} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Payment Modal */}
      <Modal isOpen={isPaymentOpen} onClose={onPaymentClose} size="lg" scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
            <Flex align="center" gap="8px">
              <FiCreditCard size={14} color="#0d9488" />
              <Box>
                <Text fontSize="14px" fontWeight="600" color="#2c3e50">
                  {pendingInvoiceData ? 'New Invoice Payment' : 'Process Payment'}
                </Text>
                <Text fontSize="12px" color="#7f8c9b" mt="2px">
                  {pendingInvoiceData ? `Creating invoice for ${selectedPatient?.first_name} ${selectedPatient?.last_name}` : `Invoice: ${selectedInvoice?.invoice_number}`}
                </Text>
              </Box>
            </Flex>
            <ModalCloseButton />
          </ModalHeader>
          
          <ModalBody p="24px" bg="#F8FAFC">
            {pendingInvoiceData ? (
              <VStack spacing="16px" align="stretch">
                <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="16px">
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px">
                    <Box>
                      <Text fontSize="10px" color="#b0b8c4">Patient</Text>
                      <Text fontSize="12px" color="#2c3e50" fontWeight="500">{selectedPatient?.first_name} {selectedPatient?.last_name}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#b0b8c4">UMR Number</Text>
                      <Text fontSize="12px" color="#2c3e50" fontWeight="500">{selectedPatient?.umr_no}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#b0b8c4">Total Items</Text>
                      <Text fontSize="12px" color="#2c3e50" fontWeight="500">{invoiceItems.length}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#b0b8c4">Amount Due</Text>
                      <Text fontSize="16px" fontWeight="700" color="#dc2626">₹{formatCurrency(selectedCreateDiscount ? finalAmount : totalAmount)}</Text>
                      {selectedCreateDiscount && <Text fontSize="11px" color="#7c3aed">(After {selectedCreateDiscount.discount_code} discount)</Text>}
                    </Box>
                  </SimpleGrid>
                </Box>

                <FormControl isRequired>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Payment Mode</FormLabel>
                  <Select value={createPaymentData.payment_mode} onChange={(e) => setCreatePaymentData({ ...createPaymentData, payment_mode: e.target.value })} size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="insurance">Insurance</option>
                    <option value="other">Other</option>
                  </Select>
                </FormControl>

                {createPaymentData.payment_mode !== 'cash' && bankAccounts.length > 0 && (
                  <FormControl>
                    <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Deposit to Hospital Bank Account</FormLabel>
                    <Select placeholder="Select Bank Account (Default if omitted)" value={createPaymentData.bank_account_id} onChange={(e) => setCreatePaymentData({ ...createPaymentData, bank_account_id: e.target.value })} size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px">
                      {bankAccounts.map((ba) => (
                        <option key={ba.bank_account_id} value={ba.bank_account_id}>
                          {ba.bank_name} - A/C {ba.account_number.slice(-4)} ({ba.account_type})
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                )}

                <FormControl>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Payment Reference (Optional)</FormLabel>
                  <Input value={createPaymentData.payment_reference} onChange={(e) => setCreatePaymentData({ ...createPaymentData, payment_reference: e.target.value })} placeholder="Transaction ID, Reference No, etc." size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                </FormControl>

                <Alert status="info" borderRadius="6px" bg="#eff6ff" border="1px solid #bfdbfe">
                  <AlertIcon color="#1a73e8" />
                  <Box>
                    <Text fontSize="12px" fontWeight="600" color="#2c3e50">Payment Summary</Text>
                    <Text fontSize="11px" color="#5f6b7a">You are about to create an invoice with payment of <strong>₹{formatCurrency(selectedCreateDiscount ? finalAmount : totalAmount)}</strong>.</Text>
                  </Box>
                </Alert>
              </VStack>
            ) : (
              selectedInvoice && (
                <VStack spacing="16px" align="stretch">
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="16px">
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px">
                      <Box><Text fontSize="10px" color="#b0b8c4">Patient</Text><Text fontSize="12px" color="#2c3e50" fontWeight="500">{selectedInvoice.patient_name}</Text></Box>
                      <Box><Text fontSize="10px" color="#b0b8c4">UMR Number</Text><Text fontSize="12px" color="#2c3e50" fontWeight="500">{selectedInvoice.umr_number}</Text></Box>
                      <Box><Text fontSize="10px" color="#b0b8c4">Visit ID</Text><Text fontSize="12px" color="#2c3e50" fontWeight="500">{selectedInvoice.visits_id || 'N/A'}</Text></Box>
                      <Box>
                        <Text fontSize="10px" color="#b0b8c4">Amount Due</Text>
                        <Text fontSize="16px" fontWeight="700" color="#dc2626">₹{formatCurrency(getEffectiveAmount(selectedInvoice))}</Text>
                        {hasDiscountApplied(selectedInvoice) && <Text fontSize="11px" color="#7c3aed">(After {selectedInvoice.discount_code} discount)</Text>}
                      </Box>
                    </SimpleGrid>
                  </Box>

                  <FormControl isRequired>
                    <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Payment Mode</FormLabel>
                    <Select value={paymentData.payment_mode} onChange={(e) => setPaymentData({ ...paymentData, payment_mode: e.target.value })} size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}>
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="upi">UPI</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="insurance">Insurance</option>
                      <option value="other">Other</option>
                    </Select>
                  </FormControl>

                  {paymentData.payment_mode !== 'cash' && bankAccounts.length > 0 && (
                    <FormControl>
                      <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Deposit to Hospital Bank Account</FormLabel>
                      <Select placeholder="Select Bank Account (Default if omitted)" value={paymentData.bank_account_id} onChange={(e) => setPaymentData({ ...paymentData, bank_account_id: e.target.value })} size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px">
                        {bankAccounts.map((ba) => (
                          <option key={ba.bank_account_id} value={ba.bank_account_id}>
                            {ba.bank_name} - A/C {ba.account_number.slice(-4)} ({ba.account_type})
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  <FormControl>
                    <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Payment Reference (Optional)</FormLabel>
                    <Input value={paymentData.payment_reference} onChange={(e) => setPaymentData({ ...paymentData, payment_reference: e.target.value })} placeholder="Transaction ID, Reference No, etc." size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                  </FormControl>

                  <Alert status="info" borderRadius="6px" bg="#eff6ff" border="1px solid #bfdbfe">
                    <AlertIcon color="#1a73e8" />
                    <Box>
                      <Text fontSize="12px" fontWeight="600" color="#2c3e50">Payment Summary</Text>
                      <Text fontSize="11px" color="#5f6b7a">You are about to receive a payment of <strong>₹{formatCurrency(getEffectiveAmount(selectedInvoice))}</strong> for invoice <strong>{selectedInvoice.invoice_number}</strong>.</Text>
                    </Box>
                  </Alert>
                </VStack>
              )
            )}
          </ModalBody>

          <ModalFooter bg="white" borderTop="1px solid #e8ecf1">
            <Button variant="ghost" mr="8px" onClick={() => { onPaymentClose(); setPendingInvoiceData(null); }} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>
              Cancel
            </Button>
            <Button leftIcon={<FiCheckCircle size={12} />} bg="#0d9488" color="white" onClick={pendingInvoiceData ? handleCreatePaymentSubmit : handlePaymentSubmit} isLoading={submitting} loadingText="Processing..." size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#0f766e" }}>
              {pendingInvoiceData ? 'Create & Pay' : 'Confirm Payment'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* HIDDEN PRINT LAYOUT */}
      {selectedInvoice && (
        <Box style={{ position: 'absolute', left: '-9999px', top: 0, width: '210mm' }}>
          <Box className="tally-invoice" ref={printRef} bg="white" color="#000" p="24px" fontFamily="'Helvetica Neue, Arial, sans-serif'" fontSize="12px">
            <Flex direction="column" align="center" borderBottom="2px solid #000" pb="8px" mb="16px">
              <Heading fontSize="20px" fontWeight="bold" color="#000">{hospitalName}</Heading>
              <Text fontSize="11px" color="#333">{hospitalAddress}</Text>
              <Text fontSize="11px" color="#333">Ph: {hospitalPhone} | Email: {hospitalEmail}</Text>
            </Flex>

            <Flex justify="space-between" align="flex-end" mb="16px">
              <Box>
                <Text fontSize="18px" fontWeight="bold" color="#000" textTransform="uppercase">Tax Invoice</Text>
              </Box>
              <VStack align="flex-start" spacing="1" fontSize="11px">
                <Text><strong>Invoice No:</strong> {selectedInvoice.invoice_number}</Text>
                <Text><strong>Date:</strong> {formatDate(selectedInvoice.invoice_date)}</Text>
              </VStack>
            </Flex>

            <Grid templateColumns="1fr 1fr" gap="0" border="1px solid #000" mb="16px">
              <Box p="12px" borderRight="1px solid #000">
                <Text fontSize="11px" fontWeight="bold" mb="6px" textTransform="uppercase" borderBottom="1px solid #ccc" pb="4px">Buyer Details</Text>
                <Text fontWeight="bold" fontSize="13px">{selectedInvoice.patient_name}</Text>
                <Text fontSize="11px">Patient ID: {selectedInvoice.patient_id}</Text>
                <Text fontSize="11px">UMR No: {selectedInvoice.umr_number}</Text>
                <Text fontSize="11px">Visit ID: {selectedInvoice.visits_id || 'N/A'}</Text>
              </Box>
              <Box p="12px">
                <Text fontSize="11px" fontWeight="bold" mb="6px" textTransform="uppercase" borderBottom="1px solid #ccc" pb="4px">Other Details</Text>
                <Text fontSize="11px"><strong>Status:</strong> <span style={{ color: selectedInvoice.is_paid ? '#0d9488' : '#dc2626', fontWeight: 'bold' }}>{selectedInvoice.is_paid ? 'PAID' : 'UNPAID'}</span></Text>
                <Text fontSize="11px"><strong>Created By:</strong> {selectedInvoice.created_by_name || 'N/A'}</Text>
                <Text fontSize="11px"><strong>Currency:</strong> INR (₹)</Text>
                {hasDiscountApplied(selectedInvoice) && (
                  <Text fontSize="11px"><strong>Discount:</strong> {selectedInvoice.discount_code} ({selectedInvoice.discount_value}%)</Text>
                )}
              </Box>
            </Grid>

            <Table className="tally-table" variant="simple" size="sm" border="1px solid #000" mb="16px">
              <Thead bg="#f0f0f0" borderBottom="1px solid #000">
                <Tr>
                  <Th borderRight="1px solid #000" textAlign="center" color="#000" fontWeight="bold">Sl No</Th>
                  <Th borderRight="1px solid #000" color="#000" fontWeight="bold">Item Details</Th>
                  <Th borderRight="1px solid #000" textAlign="right" color="#000" fontWeight="bold">Qty</Th>
                  <Th borderRight="1px solid #000" textAlign="right" color="#000" fontWeight="bold">Rate</Th>
                  <Th textAlign="right" color="#000" fontWeight="bold">Amount</Th>
                </Tr>
              </Thead>
              <Tbody>
                {selectedInvoice.invoice_items && selectedInvoice.invoice_items.length > 0 ? (
                  selectedInvoice.invoice_items.map((item, index) => (
                    <Tr key={item.item_id || index} borderBottom="1px solid #ccc">
                      <Td borderRight="1px solid #ccc" textAlign="center" fontSize="11px">{index + 1}</Td>
                      <Td borderRight="1px solid #ccc" fontSize="11px">{item.service_name}</Td>
                      <Td borderRight="1px solid #ccc" textAlign="right" fontSize="11px">{item.quantity}</Td>
                      <Td borderRight="1px solid #ccc" textAlign="right" fontSize="11px">{formatCurrency(item.unit_price)}</Td>
                      <Td textAlign="right" fontSize="11px">{formatCurrency(item.total_price)}</Td>
                    </Tr>
                  ))
                ) : (
                  <Tr><Td colSpan={5} textAlign="center" fontSize="11px">No items found</Td></Tr>
                )}
              </Tbody>
            </Table>

            <Flex justify="space-between" align="stretch" mb="16px">
              <Box width="60%" p="12px" border="1px solid #000" mr="16px">
                <Text fontSize="11px" fontWeight="bold" mb="4px">Amount in Words:</Text>
                <Text fontSize="12px" fontStyle="italic">{numberToWords(getEffectiveAmount(selectedInvoice))}</Text>
                <Text fontSize="10px" mt="12px" color="#555">Declaration: We declare that this invoice shows the actual price of the services described and that all particulars are true and correct.</Text>
              </Box>
              <VStack align="stretch" width="40%" spacing="0">
                <Flex justify="space-between" p="8px 12px" border="1px solid #000" borderBottom="none">
                  <Text fontSize="11px" fontWeight="medium">Subtotal:</Text>
                  <Text fontSize="11px" fontWeight="medium">₹{formatCurrency(selectedInvoice.total_amount)}</Text>
                </Flex>
                {hasDiscountApplied(selectedInvoice) && selectedInvoice.final_amount && (
                  <Flex justify="space-between" p="8px 12px" border="1px solid #000" borderBottom="none" bg="#f5f3ff">
                    <Text fontSize="11px" fontWeight="medium" color="#7c3aed">Discount:</Text>
                    <Text fontSize="11px" fontWeight="medium" color="#7c3aed">-₹{(parseFloat(selectedInvoice.total_amount) - parseFloat(selectedInvoice.final_amount)).toFixed(2)}</Text>
                  </Flex>
                )}
                <Flex justify="space-between" p="12px" border="1px solid #000" bg={hasDiscountApplied(selectedInvoice) ? "#f0fdf4" : "#f0f0f0"}>
                  <Text fontSize="13px" fontWeight="bold">Grand Total:</Text>
                  <Text fontSize="13px" fontWeight="bold" color={hasDiscountApplied(selectedInvoice) ? "#0d9488" : "#000"}>₹{formatCurrency(getEffectiveAmount(selectedInvoice))}</Text>
                </Flex>
              </VStack>
            </Flex>

            <Flex justify="space-between" align="flex-end" mt="32px">
              <Box fontSize="10px" color="#555">
                <Text>This is a computer generated invoice and does not require physical signature.</Text>
              </Box>
              <VStack align="center">
                <Text fontSize="11px" fontWeight="medium">For {hospitalName}</Text>
                <Box h="40px" />
                <Text fontSize="11px" fontWeight="bold" borderTop="1px solid #000" pt="4px" width="100%" textAlign="center">Authorized Signatory</Text>
              </VStack>
            </Flex>
          </Box>
        </Box>
      )}

      {/* Hospital Custom Print Invoice / Receipt Modal */}
      {customPrintInvoice && (
        <DocumentPrintModal
          isOpen={isCustomPrintOpen}
          onClose={() => {
            setIsCustomPrintOpen(false);
            setCustomPrintInvoice(null);
          }}
          documentType="bill_receipt"
          title={`Tax Invoice #${customPrintInvoice.invoice_number || customPrintInvoice.invoice_id}`}
          data={{
            invoice_number: customPrintInvoice.invoice_number || `INV-${customPrintInvoice.invoice_id}`,
            invoice_date: formatDate(customPrintInvoice.invoice_date || customPrintInvoice.created_at),
            visit_id: String(customPrintInvoice.visits_id || customPrintInvoice.visit_id || 'N/A'),
            payment_status: customPrintInvoice.is_paid || customPrintInvoice.payment_status === 'paid' ? 'PAID' : 'UNPAID',
            payment_mode: customPrintInvoice.payment_mode || 'Cash / UPI',
            patient: {
              patient_name: customPrintInvoice.patient_name || `${customPrintInvoice.patient_first_name || ''} ${customPrintInvoice.patient_last_name || ''}`.trim() || 'Patient',
              umr_no: customPrintInvoice.umr_number || customPrintInvoice.umr_no || 'N/A',
              visit_id: String(customPrintInvoice.visits_id || customPrintInvoice.visit_id || 'N/A'),
            },
            items: Array.isArray(customPrintInvoice.invoice_items) && customPrintInvoice.invoice_items.length > 0
              ? customPrintInvoice.invoice_items.map((it) => ({
                  description: it.service_name || it.item_name || 'Medical Service',
                  qty: it.quantity || 1,
                  rate: parseFloat(it.unit_price || it.rate || 0),
                  net_amount: parseFloat(it.total_price || it.total_amount || (it.quantity * it.unit_price) || 0),
                }))
              : [
                  {
                    description: 'Medical Consultation & Hospital Care',
                    qty: 1,
                    rate: parseFloat(customPrintInvoice.total_amount || 0),
                    net_amount: parseFloat(customPrintInvoice.total_amount || 0),
                  },
                ],
            subtotal: parseFloat(customPrintInvoice.total_amount || 0),
            total_discount: customPrintInvoice.discount_value
              ? (parseFloat(customPrintInvoice.total_amount) * parseFloat(customPrintInvoice.discount_value)) / 100
              : 0,
            grand_total: parseFloat(getEffectiveAmount(customPrintInvoice) || customPrintInvoice.total_amount || 0),
            amount_in_words: numberToWords(parseFloat(getEffectiveAmount(customPrintInvoice) || customPrintInvoice.total_amount || 0)),
          }}
        />
      )}
    </Box>
  );
};

export default UnpaidInvoicesPage;