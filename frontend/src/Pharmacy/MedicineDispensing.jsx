import QRCodeScanner from "../components/QRCodeScanner";
import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Icon,
  Input,
  Select,
  useToast,
  Divider,
  SimpleGrid,
  IconButton,
  Tooltip,
  Badge,
  Spinner,
} from "@chakra-ui/react";
import {
  FaPills,
  FaSearch,
  FaPrescriptionBottleAlt,
  FaTrash,
  FaPlus,
  FaReceipt,
  FaExclamationTriangle,
  FaClinicMedical,
  FaUserInjured,
  FaMoneyBillWave,
  FaCheckCircle,
  FaStore,
  FaSyncAlt,
  FaBan,
  FaUserCheck,
  FaLayerGroup,
  FaCalendarAlt,
} from "react-icons/fa";
import { useLocation, useNavigate, Link } from "react-router-dom";
import axios from "axios";
import DispensingReceiptModal from "./DispensingReceiptModal";
import { useAuth } from "../context/AuthContext";
import usePharmacyStore from "./usePharmacyStore";
import SplitPayment, { splitIsValid, splitPayload } from "../components/hims/SplitPayment";
import { autoPrintReceipt } from "../utils/printing";

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;

const MedicineDispensing = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const hospitalId = user?.hospital_id || 1;

  // Auto-selected Store & Store Indents based on Login User ID
  const {
    stores,
    selectedStoreId,
    selectedStore,
    setSelectedStoreId,
    storeIndents,
    pendingIndentsCount,
    loadingStore,
  } = usePharmacyStore();

  // Mode: 'OTC' | 'PRESCRIPTION' | 'WARD_REQUEST'
  const [dispenseMode, setDispenseMode] = useState("PRESCRIPTION");

  // Dispensable Stock for the Selected Store
  const [storeStockList, setStoreStockList] = useState([]);
  const [storeStockLoading, setStoreStockLoading] = useState(false);
  const [stockSearchQuery, setStockSearchQuery] = useState("");
  const [scanOpen, setScanOpen] = useState(false);
  const [stockFilterTab, setStockFilterTab] = useState("ALL"); // 'ALL' | 'IN_STOCK' | 'LOW_STOCK' | 'NEAR_EXPIRY'

  // Patient Info
  const [patientSearch, setPatientSearch] = useState("");
  const [searchedPatients, setSearchedPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientSearching, setPatientSearching] = useState(false);

  // Prescription selection
  const [activePrescriptions, setActivePrescriptions] = useState([]);
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [prescriptionAvailability, setPrescriptionAvailability] = useState(null);
  const [loadingPrescriptionAvail, setLoadingPrescriptionAvail] = useState(false);
  const [selectedWardRequest, setSelectedWardRequest] = useState(null);

  // Dispensing Cart / Prescription Fulfilment Items
  const [cartItems, setCartItems] = useState([]);

  // Financials & Payment
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [isPaid, setIsPaid] = useState(true);
  const [splitRows, setSplitRows] = useState(null);
  const [dispenseNotes, setDispenseNotes] = useState("");
  const [dispenseSubmitting, setDispenseSubmitting] = useState(false);

  // Completed Receipt Modal State
  const [receiptData, setReceiptData] = useState(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  // Fetch Store-Isolated Stock whenever selectedStoreId changes
  const fetchStoreStock = useCallback(
    async (storeId) => {
      if (!storeId) {
        setStoreStockList([]);
        return;
      }
      setStoreStockLoading(true);
      try {
        const res = await axios.get(
          `${BaseUrl}/pharmacy/stock?hospital_id=${hospitalId}&store_id=${storeId}&limit=500&view_mode=batches`
        );
        if (res.data?.success) {
          setStoreStockList(res.data.data || []);
        } else {
          setStoreStockList([]);
        }
      } catch (err) {
        console.error("Error fetching store stock:", err);
        toast({
          title: "Failed to load store stock",
          description: err.response?.data?.message || err.message,
          status: "error",
          duration: 3000,
        });
      } finally {
        setStoreStockLoading(false);
      }
    },
    [hospitalId, toast]
  );

  useEffect(() => {
    if (selectedStoreId) {
      fetchStoreStock(selectedStoreId);
    } else {
      setStoreStockList([]);
    }
  }, [selectedStoreId, fetchStoreStock]);

  // Distinct items & total units in selected store
  const distinctItemsCount = useMemo(() => {
    const itemIds = new Set(storeStockList.map((b) => b.item_id).filter(Boolean));
    return itemIds.size;
  }, [storeStockList]);

  const totalStoreUnits = useMemo(() => {
    return storeStockList.reduce((acc, b) => acc + parseFloat(b.quantity || 0), 0);
  }, [storeStockList]);

  // Fetch pending prescriptions when in Prescription mode
  const fetchActivePrescriptions = useCallback(async () => {
    try {
      const res = await axios.get(
        `${BaseUrl}/pharmacy/prescriptions?hospital_id=${hospitalId}&status=PENDING&limit=30`
      );
      if (res.data?.success) {
        setActivePrescriptions(res.data.data || []);
      }
    } catch (err) {
      console.error("Error fetching pending prescriptions:", err);
    }
  }, [hospitalId]);

  useEffect(() => {
    if (dispenseMode === "PRESCRIPTION") {
      fetchActivePrescriptions();
    }
  }, [dispenseMode, fetchActivePrescriptions]);

  // Handle incoming navigation state from Prescriptions or Ward Requests
  useEffect(() => {
    if (location.state?.prescription) {
      const rx = location.state.prescription;
      setDispenseMode("PRESCRIPTION");
      if (location.state.selectedStoreId) {
        setSelectedStoreId(location.state.selectedStoreId);
      }
      handleSelectPrescription(rx);
    } else if (location.state?.wardRequest) {
      const wReq = location.state.wardRequest;
      setDispenseMode("WARD_REQUEST");
      if (location.state.selectedStoreId || wReq.store_id) {
        setSelectedStoreId(location.state.selectedStoreId || wReq.store_id);
      }
      handleSelectWardRequest(wReq);
    }
  }, [location.state]);

  // Handle Store Selection Change (Reset cart to prevent cross-store contamination)
  const handleStoreChange = (e) => {
    const newStoreId = e.target.value;
    if (newStoreId === selectedStoreId) return;

    setSelectedStoreId(newStoreId);
    // Strict isolation: Reset cart and active allocations when switching store
    setCartItems([]);
    setSelectedPrescription(null);
    setPrescriptionAvailability(null);
    setSelectedWardRequest(null);
    setStockSearchQuery("");

    const newStoreObj = stores.find((s) => String(s.store_id) === String(newStoreId));
    if (newStoreObj) {
      toast({
        title: `Store Switched: ${newStoreObj.store_name}`,
        description: "Cart reset. Stock is now strictly restricted to this store's inventory.",
        status: "info",
        duration: 3500,
        isClosable: true,
      });
      fetchStoreStock(newStoreId);
    }
  };

  // Filtered Dispensable Stock for the Inventory Panel
  const filteredStoreStock = useMemo(() => {
    let list = storeStockList || [];

    if (stockFilterTab === "IN_STOCK") {
      list = list.filter((b) => parseFloat(b.quantity || 0) > 0 && b.expiry_status !== "EXPIRED");
    } else if (stockFilterTab === "LOW_STOCK") {
      list = list.filter((b) => parseFloat(b.quantity || 0) > 0 && parseFloat(b.quantity || 0) <= 20);
    } else if (stockFilterTab === "NEAR_EXPIRY") {
      list = list.filter((b) => b.expiry_status === "CRITICAL_30" || b.expiry_status === "NEAR_EXPIRY_90");
    }

    if (stockSearchQuery.trim()) {
      const q = stockSearchQuery.toLowerCase().trim();
      list = list.filter(
        (b) =>
          (b.item_name && b.item_name.toLowerCase().includes(q)) ||
          (b.item_code && b.item_code.toLowerCase().includes(q)) ||
          (b.generic_name && b.generic_name.toLowerCase().includes(q)) ||
          (b.batch_no && b.batch_no.toLowerCase().includes(q)) ||
          (b.varient_name && b.varient_name.toLowerCase().includes(q))
      );
    }

    return list;
  }, [storeStockList, stockSearchQuery, stockFilterTab]);

  // Search Patient
  const handleSearchPatient = async (val) => {
    setPatientSearch(val);
    if (!val || val.length < 2) {
      setSearchedPatients([]);
      return;
    }
    setPatientSearching(true);
    try {
      const res = await axios.get(
        `${BaseUrl}/patients?search=${encodeURIComponent(val)}&hospital_id=${hospitalId}&limit=5`
      );
      if (res.data?.success) {
        setSearchedPatients(res.data.data || []);
      }
    } catch (err) {
      console.error("Patient search error:", err);
    } finally {
      setPatientSearching(false);
    }
  };

  // Handle Prescription Selection (Evaluates Partial Dispensing & Store Stock)
  const handleSelectPrescription = async (prescription) => {
    if (!selectedStoreId) {
      toast({
        title: "Store Selection Required",
        description: "Please select a pharmacy store first in Step 1.",
        status: "warning",
      });
      return;
    }

    setSelectedPrescription(prescription);
    setSelectedWardRequest(null);
    setLoadingPrescriptionAvail(true);

    setSelectedPatient({
      patient_id: prescription.patient_id,
      patient_name:
        prescription.patient_name ||
        `${prescription.patient_first_name || ""} ${prescription.patient_last_name || ""}`.trim(),
      umr_no: prescription.umr_no,
      allergies: prescription.allergies,
      gender: prescription.gender,
      dob: prescription.dob,
    });

    try {
      // Query availability strictly for selectedStoreId
      const url = `${BaseUrl}/pharmacy/prescriptions/${prescription.prescription_id}/availability?hospital_id=${hospitalId}&store_id=${selectedStoreId}`;
      const res = await axios.get(url);

      if (res.data?.success) {
        setPrescriptionAvailability(res.data.data);
        const meds = res.data.data?.medicines || [];
        const populatedCart = [];

        for (const med of meds) {
          const prescribedQty = parseInt(med.prescribed_quantity || med.required_quantity || 1, 10);
          const prevDispensed = parseInt(med.previously_dispensed_quantity || 0, 10);
          const pendingQty = parseInt(med.pending_quantity !== undefined ? med.pending_quantity : prescribedQty - prevDispensed, 10);

          // If fully dispensed already, do not allocate
          if (pendingQty <= 0) {
            continue;
          }

          // Check if non-issuable
          if (med.is_issueable === false) {
            populatedCart.push({
              stock_id: null,
              store_id: selectedStoreId,
              store_name: selectedStore?.store_name,
              item_id: med.item_id,
              item_name: med.drug_name,
              batch_no: "NON-ISSUABLE",
              expiry_date: "N/A",
              available_quantity: 0,
              prescribed_quantity: prescribedQty,
              previously_dispensed_quantity: prevDispensed,
              pending_quantity: pendingQty,
              quantity: 0,
              unit_price: 0,
              tax_rate: 0,
              discount_amount: 0,
              total_amount: 0,
              dosage_instructions: `${med.dosage || ""} ${med.frequency || ""}`.trim(),
              non_issuable: true,
              out_of_stock: true,
            });
            continue;
          }

          const validBatches = (med.batches || []).filter(
            (b) => !b.is_expired && parseFloat(b.quantity || 0) > 0 && b.is_issueable !== false
          );

          if (validBatches.length > 0) {
            // FEFO Allocation: earliest expiry batch
            const bestBatch = validBatches[0];
            const dispQty = Math.min(parseFloat(bestBatch.quantity), pendingQty);
            const unitPrice = parseFloat(bestBatch.selling_price || 0);

            populatedCart.push({
              stock_id: bestBatch.stock_id,
              store_id: bestBatch.store_id || selectedStoreId,
              store_name: bestBatch.store_name || selectedStore?.store_name,
              item_id: bestBatch.item_id,
              item_varient_id: bestBatch.item_varient_id,
              item_name: bestBatch.item_name || med.drug_name,
              item_code: bestBatch.item_code,
              batch_no: bestBatch.batch_no,
              expiry_date: bestBatch.expiry_date,
              available_quantity: parseFloat(bestBatch.quantity),
              prescribed_quantity: prescribedQty,
              previously_dispensed_quantity: prevDispensed,
              pending_quantity: pendingQty,
              quantity: dispQty,
              unit_price: unitPrice,
              tax_rate: 0,
              discount_amount: 0,
              total_amount: dispQty * unitPrice,
              dosage_instructions: `${med.dosage || ""} ${med.frequency || ""}`.trim(),
              is_partial: dispQty < pendingQty,
            });
          } else {
            // Out of stock in this store
            populatedCart.push({
              stock_id: null,
              store_id: selectedStoreId,
              store_name: selectedStore?.store_name,
              item_id: med.item_id,
              item_name: med.drug_name,
              batch_no: "NOT IN STORE",
              expiry_date: "N/A",
              available_quantity: 0,
              prescribed_quantity: prescribedQty,
              previously_dispensed_quantity: prevDispensed,
              pending_quantity: pendingQty,
              quantity: 0,
              unit_price: 0,
              tax_rate: 0,
              discount_amount: 0,
              total_amount: 0,
              dosage_instructions: `${med.dosage || ""} ${med.frequency || ""}`.trim(),
              out_of_stock: true,
            });
          }
        }

        setCartItems(populatedCart);
      }
    } catch (err) {
      console.error("Error loading prescription availability:", err);
      toast({
        title: "Availability check failed",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setLoadingPrescriptionAvail(false);
    }
  };

  // Handle Ward Request Selection
  const handleSelectWardRequest = async (request) => {
    if (!selectedStoreId) {
      toast({
        title: "Store Selection Required",
        description: "Please select a pharmacy store first in Step 1.",
        status: "warning",
      });
      return;
    }

    setSelectedWardRequest(request);
    setSelectedPrescription(null);
    setPrescriptionAvailability(null);

    if (request.patient_id) {
      setSelectedPatient({
        patient_id: request.patient_id,
        patient_name:
          request.patient_name ||
          `${request.first_name || ""} ${request.last_name || ""}`.trim(),
        umr_no: request.umr_no,
      });
    }

    const populatedCart = [];
    let itemsToProcess = request.items || [];
    if (!itemsToProcess.length && request.request_id) {
      try {
        const fullReqRes = await axios.get(`${BaseUrl}/pharmacy/requests/${request.request_id}`);
        if (fullReqRes.data?.success) {
          itemsToProcess = fullReqRes.data.data?.items || [];
        }
      } catch (e) {
        console.error("Error loading request items:", e);
      }
    }

    for (const item of itemsToProcess) {
      const requestedQty = parseInt(item.requested_quantity || 1, 10);
      const previouslyDispensed = parseInt(item.dispensed_quantity || 0, 10);
      const neededQty = (item.approved_quantity || requestedQty) - previouslyDispensed;

      if (neededQty <= 0) continue;

      try {
        const fefoRes = await axios.get(
          `${BaseUrl}/pharmacy/stock/fefo-recommendation?hospital_id=${hospitalId}&store_id=${selectedStoreId}&item_id=${item.item_id}&required_qty=${neededQty}`
        );

        if (fefoRes.data?.success && fefoRes.data.data?.recommended_allocation?.length > 0) {
          for (const alloc of fefoRes.data.data.recommended_allocation) {
            populatedCart.push({
              stock_id: alloc.stock_id,
              store_id: alloc.store_id || selectedStoreId,
              store_name: selectedStore?.store_name,
              item_id: item.item_id,
              item_varient_id: item.item_varient_id,
              item_name: item.item_name,
              batch_no: alloc.batch_no,
              expiry_date: alloc.expiry_date,
              available_quantity: parseFloat(alloc.available_quantity),
              prescribed_quantity: requestedQty,
              previously_dispensed_quantity: previouslyDispensed,
              pending_quantity: neededQty,
              quantity: parseFloat(alloc.allocated_quantity),
              unit_price: parseFloat(alloc.unit_price || 0),
              tax_rate: 0,
              discount_amount: 0,
              total_amount: parseFloat(alloc.allocated_quantity) * parseFloat(alloc.unit_price || 0),
              dosage_instructions: `Indent: ${request.request_number}`,
            });
          }
        } else {
          populatedCart.push({
            stock_id: null,
            store_id: selectedStoreId,
            store_name: selectedStore?.store_name,
            item_id: item.item_id,
            item_name: item.item_name,
            batch_no: "NOT IN STORE",
            expiry_date: "N/A",
            available_quantity: 0,
            prescribed_quantity: requestedQty,
            previously_dispensed_quantity: previouslyDispensed,
            pending_quantity: neededQty,
            quantity: 0,
            unit_price: 0,
            tax_rate: 0,
            discount_amount: 0,
            total_amount: 0,
            dosage_instructions: `Indent: ${request.request_number}`,
            out_of_stock: true,
          });
        }
      } catch (err) {
        console.error("Error loading FEFO for request item:", err);
      }
    }

    setCartItems(populatedCart);
  };

  // Add a specific batch from the selected store to the dispensing basket
  const handleAddBatchToCart = (batch) => {
    if (!selectedStoreId) {
      toast({
        title: "Store Required",
        description: "Please select a pharmacy store first in Step 1.",
        status: "warning",
      });
      return;
    }

    // Strict Store Boundary Check
    if (batch.store_id && String(batch.store_id) !== String(selectedStoreId)) {
      toast({
        title: "Cross-store dispensing blocked",
        description: `This batch belongs to store ID ${batch.store_id}. You can only dispense goods from "${selectedStore?.store_name}".`,
        status: "error",
        duration: 4000,
        isClosable: true,
      });
      return;
    }

    if (batch.is_issueable === false) {
      toast({
        title: "Non-Issuable Item",
        description: `"${batch.item_name}" is configured as Non-Issuable in Item Master and cannot be dispensed.`,
        status: "error",
        duration: 3500,
      });
      return;
    }

    if (batch.expiry_status === "EXPIRED") {
      toast({
        title: "Expired Batch",
        description: "Cannot dispense expired medicine!",
        status: "error",
      });
      return;
    }

    if (parseFloat(batch.quantity || 0) <= 0) {
      toast({
        title: "Out of Stock",
        description: "This batch has 0 available units.",
        status: "warning",
      });
      return;
    }

    const existingIdx = cartItems.findIndex((c) => c.stock_id === batch.stock_id);
    if (existingIdx >= 0) {
      toast({
        title: "Batch already in basket",
        description: "You can adjust its quantity in the dispensing table.",
        status: "info",
        duration: 2500,
      });
      return;
    }

    const unitPrice = parseFloat(batch.selling_price || 0);
    const newItem = {
      stock_id: batch.stock_id,
      store_id: batch.store_id || selectedStoreId,
      store_name: batch.store_name || selectedStore?.store_name,
      item_id: batch.item_id,
      item_varient_id: batch.item_varient_id,
      item_name: batch.item_name,
      item_code: batch.item_code,
      batch_no: batch.batch_no,
      expiry_date: batch.expiry_date,
      available_quantity: parseFloat(batch.quantity || 0),
      prescribed_quantity: 1,
      previously_dispensed_quantity: 0,
      pending_quantity: 1,
      quantity: 1,
      unit_price: unitPrice,
      tax_rate: 0,
      discount_amount: 0,
      total_amount: unitPrice,
      dosage_instructions: "",
    };

    setCartItems([...cartItems, newItem]);
    toast({
      title: "Added to Basket",
      description: `${batch.item_name} (Batch: ${batch.batch_no})`,
      status: "success",
      duration: 1500,
    });
  };

  const handleUpdateCartQuantity = (idx, newQty) => {
    const qty = parseInt(newQty, 10);
    if (isNaN(qty) || qty < 0) return;

    const updated = [...cartItems];
    const item = updated[idx];

    if (qty > item.available_quantity) {
      toast({
        title: "Exceeds Available Stock",
        description: `Only ${item.available_quantity} available in batch ${item.batch_no}`,
        status: "warning",
      });
      return;
    }

    item.quantity = qty;
    item.total_amount = qty * item.unit_price - item.discount_amount;
    item.is_partial = item.pending_quantity ? qty < item.pending_quantity : false;
    setCartItems(updated);
  };

  const handleUpdateCartDiscount = (idx, newDisc) => {
    const disc = parseFloat(newDisc) || 0;
    const updated = [...cartItems];
    const item = updated[idx];
    item.discount_amount = disc;
    item.total_amount = Math.max(0, item.quantity * item.unit_price - disc);
    setCartItems(updated);
  };

  const handleRemoveCartItem = (idx) => {
    setCartItems(cartItems.filter((_, i) => i !== idx));
  };

  // Financial Computations
  const subtotal = cartItems.reduce((acc, item) => acc + (item.quantity * item.unit_price || 0), 0);
  const totalDiscount = cartItems.reduce(
    (acc, item) => acc + (parseFloat(item.discount_amount) || 0),
    0
  );
  // Same sum as the server: subtotal + tax - discount
  const totalTax = cartItems.reduce((acc, item) => acc + ((item.quantity * item.unit_price || 0) * (parseFloat(item.tax_rate) || 0)) / 100, 0);
  const netTotal = Math.max(0, subtotal + totalTax - totalDiscount);
  const totalQuantityUnits = cartItems.reduce((acc, item) => acc + (parseInt(item.quantity, 10) || 0), 0);
  const pendingMedicinesCount = cartItems.filter((item) => item.out_of_stock || (item.pending_quantity && item.quantity < item.pending_quantity)).length;

  // Execute Dispensing
  const handleConfirmDispense = async () => {
    if (!selectedStoreId) {
      toast({
        title: "Store Selection Required",
        description: "Please choose a pharmacy store first in Step 1.",
        status: "warning",
      });
      return;
    }

    const validItemsToDispense = cartItems.filter((item) => item.stock_id && item.quantity > 0);

    if (validItemsToDispense.length === 0) {
      toast({
        title: "No valid items to dispense",
        description: "Add at least one available medicine batch with quantity > 0.",
        status: "warning",
      });
      return;
    }

    // Strict Cross-Store Safety Check on every cart item
    for (const item of validItemsToDispense) {
      if (item.store_id && String(item.store_id) !== String(selectedStoreId)) {
        toast({
          title: "Cross-store Dispensing Forbidden",
          description: `Item "${item.item_name}" (Batch ${item.batch_no}) belongs to store ID ${item.store_id}. You can only dispense goods belonging to "${selectedStore?.store_name}". Remove it to proceed.`,
          status: "error",
          duration: 6000,
          isClosable: true,
        });
        return;
      }
    }

    if (isPaid && !splitIsValid(splitRows, netTotal)) {
      toast({ title: "Split payment does not match the bill", description: `The methods must add up to ₹${netTotal.toFixed(2)}.`, status: "error", duration: 5000, isClosable: true });
      return;
    }

    setDispenseSubmitting(true);
    try {
      const payload = {
        hospital_id: hospitalId,
        store_id: selectedStoreId,
        counter_id: null,
        dispense_type: dispenseMode,
        prescription_id: selectedPrescription?.prescription_id || null,
        request_id: selectedWardRequest?.request_id || null,
        patient_id: selectedPatient?.patient_id || null,
        visit_id: selectedPrescription?.visit_id || null,
        items: validItemsToDispense.map((item) => ({
          stock_id: item.stock_id,
          item_id: item.item_id,
          item_varient_id: item.item_varient_id,
          batch_no: item.batch_no,
          quantity: item.quantity,
          prescribed_quantity: item.prescribed_quantity || item.quantity,
          unit_price: item.unit_price,
          tax_rate: item.tax_rate || 0,
          discount_amount: item.discount_amount || 0,
          dosage_instructions: item.dosage_instructions,
        })),
        payment_method: paymentMethod,
        ...(isPaid && splitRows ? { payments: splitPayload(splitRows) } : {}),
        is_paid: isPaid,
        notes: dispenseNotes,
        dispensed_by: user?.employee_id || user?.id || 1,
      };

      const res = await axios.post(`${BaseUrl}/pharmacy/dispense`, payload);

      if (res.data?.success) {
        if (isPaid) autoPrintReceipt(res.data.data?.invoice_id, payload.payments || [{ mode: paymentMethod }]).catch((e) => toast({ title: `Receipt not printed: ${e.message}`, status: "warning", duration: 6000, isClosable: true }));
        toast({
          title: "Dispensing Successful!",
          description: `Dispense #${res.data.data?.dispense_number} recorded & billed. Stock deducted strictly from ${selectedStore?.store_name}.`,
          status: "success",
          duration: 4000,
        });

        // Refresh store stock immediately after stock deduction
        fetchStoreStock(selectedStoreId);

        try {
          const detailRes = await axios.get(
            `${BaseUrl}/pharmacy/dispense/${res.data.data?.dispense_id}`
          );
          if (detailRes.data?.success) {
            setReceiptData(detailRes.data.data);
            setIsReceiptOpen(true);
          }
        } catch {
          setReceiptData({
            ...res.data.data,
            store_name: selectedStore?.store_name,
            patient_name: selectedPatient?.patient_name,
            umr_no: selectedPatient?.umr_no,
          });
          setIsReceiptOpen(true);
        }

        // Reset basket & forms
        setCartItems([]);
        setSelectedPrescription(null);
        setPrescriptionAvailability(null);
        setSelectedWardRequest(null);
        setSelectedPatient(null);
        setDispenseNotes("");
        setSplitRows(null);
      }
    } catch (err) {
      console.error("Dispensing error:", err);
      toast({
        title: "Dispensing Failed",
        description: err.response?.data?.message || err.message,
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setDispenseSubmitting(false);
    }
  };

  return (
    <Box p={{ base: "14px", md: "20px" }} maxW="1680px" mx="auto">
      {/* ── 1. HEADER PANEL ── */}
      <Box
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        p="14px 18px"
        mb="16px"
        boxShadow="0 1px 3px rgba(0,0,0,0.02)"
      >
        <Flex
          justify="space-between"
          align="center"
          flexWrap="wrap"
          gap="14px"
        >
          {/* Title & Counter */}
          <Box>
            <Flex align="center" gap="10px" mb="2px">
              <Heading fontSize="18px" fontWeight="700" color="#161616" lineHeight="1.2">
                Pharmacy Medicine Dispensing
              </Heading>
              <Badge colorScheme="blue" fontSize="13px" px="6px">
                Branch #{hospitalId}
              </Badge>
              {pendingIndentsCount > 0 && (
                <Badge colorScheme="purple" fontSize="13px" px="6px">
                  {pendingIndentsCount} Store Indents
                </Badge>
              )}
            </Flex>
            <Text fontSize="13px" color="var(--hx-muted)">
              Pick the prescription or add medicines, then take payment. The oldest stock is used first.
            </Text>
          </Box>

          {/* Store Selection & Pharmacist Info */}
          <HStack spacing="12px" flexWrap="wrap">
            {/* Store Selection Dropdown */}
            <Box minW="260px">
              <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)" mb="2px">
                Active Dispensing Store *
              </Text>
              <Select aria-label="Store"
                size="sm"
                h="32px"
                fontSize="13px"
                fontWeight="600"
                borderRadius="6px"
                borderColor={selectedStoreId ? "#111111" : "#f59e0b"}
                bg="white"
                value={selectedStoreId || ""}
                onChange={handleStoreChange}
                placeholder="-- Select Dispensing Store --"
              >
                {stores.map((s) => (
                  <option key={s.store_id} value={s.store_id}>
                    {s.store_name} ({s.store_code || "STORE"})
                  </option>
                ))}
              </Select>
            </Box>

            {/* Pharmacist Profile */}
            <Flex
              bg="#F1F1F1"
              border="1px solid #E5E5E5"
              borderRadius="6px"
              px="10px"
              h="46px"
              align="center"
              gap="8px"
            >
              <Icon as={FaUserCheck} color="#111111" boxSize="14px" />
              <Box>
                <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)" lineHeight="1.2">
                  {user?.name || user?.employee_name || "Pharmacist"}
                </Text>
                <Text fontSize="13px" color="var(--hx-muted)">
                  Emp #{user?.employee_id || user?.id || 1}, {user?.role || "Pharmacist"}
                </Text>
              </Box>
            </Flex>

            {/* Action Links */}
            <HStack spacing="6px">
              <Button
                as={Link}
                to="/pharmacy/stock"
                size="sm"
                h="32px"
                variant="outline"
                borderColor="#EFEFEF"
                fontSize="13px"
                color="#5f6b7a"
              >
                Stock Visibility
              </Button>
              <Tooltip label="Refresh store stock" fontSize="13px">
                <IconButton
                  icon={<FaSyncAlt fontSize="13px" />}
                  size="sm"
                  h="32px"
                  w="32px"
                  variant="outline"
                  borderColor="#EFEFEF"
                  color="#5f6b7a"
                  onClick={() => selectedStoreId && fetchStoreStock(selectedStoreId)}
                  isLoading={storeStockLoading}
                  aria-label="Refresh stock"
                />
              </Tooltip>
            </HStack>
          </HStack>
        </Flex>

        {/* Selected Store Status Strip */}
        {selectedStore ? (
          <Flex
            mt="10px"
            pt="8px"
            borderTop="1px solid #f0fdf4"
            justify="space-between"
            align="center"
            flexWrap="wrap"
            gap="8px"
          >
            <HStack spacing="8px">
              <Box w="8px" h="8px" borderRadius="50%" bg="#15803d" />
              <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                {selectedStore.store_name} ({selectedStore.store_code || "STORE"})
              </Text>
              <Text fontSize="13px" color="var(--hxp-green-ink)">
                · {distinctItemsCount} Items, {storeStockList.length} Batches, {totalStoreUnits.toLocaleString()} Units Available
              </Text>
            </HStack>
            <Text fontSize="13px" color="var(--hxp-green-ink)" fontWeight="500">
              Strict Store Boundary: Dispensing restricted to goods physically in <b>{selectedStore.store_name}</b>.
            </Text>
          </Flex>
        ) : (
          <Flex
            mt="10px"
            p="8px 12px"
            bg="#fffbeb"
            borderRadius="6px"
            border="1px solid #fef3c7"
            align="center"
            gap="8px"
          >
            <Icon as={FaExclamationTriangle} color="#92400E" boxSize="13px" />
            <Text fontSize="13px" color="var(--hx-warning-ink)" fontWeight="500">
              Please select a pharmacy store in the header dropdown above. Stock inventory, prescriptions, and dispensing are locked until a store is selected.
            </Text>
          </Flex>
        )}
      </Box>

      {/* ── WORKSPACE PANELS (3-Column Layout: Inventory, Dispensing, Summary) ── */}
      {selectedStoreId ? (
        <SimpleGrid columns={{ base: 1, xl: 12 }} spacing="16px">
          {/* ──────────────── 2. INVENTORY PANEL (Cols 1-4) ──────────────── */}
          <Box gridColumn={{ xl: "span 4" }} bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="14px">
            <Flex justify="space-between" align="center" mb="8px">
              <Box>
                <Text fontSize="13px" fontWeight="700" color="var(--hx-muted)">
                  Store Inventory
                </Text>
                <Heading fontSize="13px" fontWeight="600" color="#161616">
                  {selectedStore?.store_name}
                </Heading>
              </Box>
              <Badge colorScheme="blue" fontSize="13px">
                {filteredStoreStock.length} Batches
              </Badge>
            </Flex>

            {/* Medicine Search Bar */}
            <Flex
              gap="6px"
              align="center"
              border="1px solid #EFEFEF"
              borderRadius="6px"
              px="8px"
              py="5px"
              mb="8px"
              bg="#fafbfc"
            >
              <Icon as={FaSearch} color="#6B6B75" boxSize="11px" />
              <Input
                variant="unstyled"
                placeholder="Scan or search medicine..."
                aria-label="Find medicine"
                fontSize="13px"
                color="#161616"
                value={stockSearchQuery}
                onChange={(e) => setStockSearchQuery(e.target.value)}
              />
              {stockSearchQuery && (
                <Button size="2xs" variant="ghost" color="#6B6B75" onClick={() => setStockSearchQuery("")}>
                  ×
                </Button>
              )}
            </Flex>

            <Button size="sm" variant="outline" w="100%" mb="8px" onClick={() => setScanOpen(true)}>Scan barcode or QR</Button>
            <QRCodeScanner isOpen={scanOpen} onClose={() => setScanOpen(false)} onScanSuccess={setStockSearchQuery} />

            {/* Filter Tabs */}
            <HStack spacing="4px" mb="10px" overflowX="auto" pb="2px">
              <Button
                size="2xs"
                h="22px"
                px="8px"
                borderRadius="4px"
                fontSize="13px"
                bg={stockFilterTab === "ALL" ? "#111111" : "#f1f5f9"}
                color={stockFilterTab === "ALL" ? "white" : "#475569"}
                onClick={() => setStockFilterTab("ALL")}
              >
                All ({storeStockList.length})
              </Button>
              <Button
                size="2xs"
                h="22px"
                px="8px"
                borderRadius="4px"
                fontSize="13px"
                bg={stockFilterTab === "IN_STOCK" ? "#111111" : "#f1f5f9"}
                color={stockFilterTab === "IN_STOCK" ? "white" : "#475569"}
                onClick={() => setStockFilterTab("IN_STOCK")}
              >
                Available ({storeStockList.filter((b) => parseFloat(b.quantity || 0) > 0 && b.expiry_status !== "EXPIRED").length})
              </Button>
              <Button
                size="2xs"
                h="22px"
                px="8px"
                borderRadius="4px"
                fontSize="13px"
                bg={stockFilterTab === "LOW_STOCK" ? "#111111" : "#f1f5f9"}
                color={stockFilterTab === "LOW_STOCK" ? "white" : "#475569"}
                onClick={() => setStockFilterTab("LOW_STOCK")}
              >
                Low Stock ({storeStockList.filter((b) => parseFloat(b.quantity || 0) > 0 && parseFloat(b.quantity || 0) <= 20).length})
              </Button>
              <Button
                size="2xs"
                h="22px"
                px="8px"
                borderRadius="4px"
                fontSize="13px"
                bg={stockFilterTab === "NEAR_EXPIRY" ? "#111111" : "#f1f5f9"}
                color={stockFilterTab === "NEAR_EXPIRY" ? "white" : "#475569"}
                onClick={() => setStockFilterTab("NEAR_EXPIRY")}
              >
                Near Expiry ({storeStockList.filter((b) => b.expiry_status === "CRITICAL_30" || b.expiry_status === "NEAR_EXPIRY_90").length})
              </Button>
            </HStack>

            {/* Inventory Items List */}
            {storeStockLoading ? (
              <Flex justify="center" align="center" py="40px" gap="8px">
                <Spinner size="sm" color="#111111" />
                <Text fontSize="13px" color="var(--hx-muted)">Loading store inventory...</Text>
              </Flex>
            ) : filteredStoreStock.length === 0 ? (
              <Box textAlign="center" py="30px" bg="#fafbfc" borderRadius="6px" border="1px dashed #EFEFEF">
                <Icon as={FaPills} boxSize="22px" color="#cbd5e1" mb="6px" />
                <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">
                  No stock found in {selectedStore?.store_name}
                </Text>
                <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                  Only goods physically in this store are displayed.
                </Text>
              </Box>
            ) : (
              <Box maxH="600px" overflowY="auto" pr="2px">
                <VStack spacing="6px" align="stretch">
                  {filteredStoreStock.map((b) => {
                    const isExpired = b.expiry_status === "EXPIRED";
                    const isOutOfStock = parseFloat(b.quantity || 0) <= 0;
                    const isNonIssuable = b.is_issueable === false;
                    const isBlocked = isExpired || isOutOfStock || isNonIssuable;
                    const inCart = cartItems.some((c) => c.stock_id === b.stock_id);

                    return (
                      <Box
                        key={b.stock_id}
                        p="8px 10px"
                        borderRadius="6px"
                        border="1px solid"
                        borderColor={isExpired ? "#fecaca" : inCart ? "#bfdbfe" : "#EFEFEF"}
                        bg={isExpired ? "#fef2f2" : inCart ? "#F0EEFE" : "white"}
                        _hover={{ borderColor: "#111111", shadow: "xs" }}
                        transition="all 0.1s"
                      >
                        <Flex justify="space-between" align="flex-start" gap="8px">
                          <Box flex="1">
                            <Flex align="center" gap="6px" mb="1px">
                              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)" noOfLines={1}>
                                {b.item_name}
                              </Text>
                              {isNonIssuable && (
                                <Badge colorScheme="red" fontSize="13px">NON-ISSUABLE</Badge>
                              )}
                            </Flex>
                            <Text fontSize="13px" color="var(--hx-muted)" noOfLines={1}>
                              Code: {b.item_code} {b.varient_name ? `· ${b.varient_name}` : ""}
                            </Text>

                            <HStack spacing="6px" mt="3px" flexWrap="wrap">
                              <Text fontSize="13px" fontWeight="600" color="var(--hx-accent-ink)">
                                Batch: {b.batch_no}
                              </Text>
                              <Text fontSize="13px" color="var(--hx-muted)">
                                Exp: {b.expiry_date}
                              </Text>
                              <Text
                                fontSize="13px"
                                fontWeight="700"
                                color={isOutOfStock ? "#B91C1C" : "#15803d"}
                              >
                                {b.quantity} {b.uom_name || "units"}
                              </Text>
                              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                                ₹{parseFloat(b.selling_price || 0).toFixed(2)}
                              </Text>
                            </HStack>
                          </Box>

                          <Button
                            size="xs"
                            h="26px"
                            px="8px"
                            fontSize="13px"
                            bg={inCart ? "#F0EEFE" : "#111111"}
                            color={inCart ? "#111111" : "white"}
                            isDisabled={isBlocked}
                            onClick={() => handleAddBatchToCart(b)}
                            _hover={{ bg: inCart ? "#d2e3fc" : "#262629" }}
                          >
                            {inCart ? "In Basket" : "+ Add"}
                          </Button>
                        </Flex>
                      </Box>
                    );
                  })}
                </VStack>
              </Box>
            )}
          </Box>

          {/* ──────────────── 3. DISPENSING PANEL (Cols 5-9) ──────────────── */}
          <Box gridColumn={{ xl: "span 5" }}>
            {/* Mode Switcher Tabs */}
            <Flex
              mb="12px"
              bg="white"
              p="4px"
              borderRadius="6px"
              border="1px solid #EFEFEF"
              gap="4px"
              w="fit-content"
            >
              <Button
                size="xs"
                h="26px"
                px="10px"
                borderRadius="4px"
                fontSize="13px"
                fontWeight="600"
                bg={dispenseMode === "PRESCRIPTION" ? "#111111" : "transparent"}
                color={dispenseMode === "PRESCRIPTION" ? "white" : "#5f6b7a"}
                onClick={() => {
                  setDispenseMode("PRESCRIPTION");
                  setCartItems([]);
                  setSelectedPrescription(null);
                  setSelectedWardRequest(null);
                }}
              >
                Doctor Prescription
              </Button>
              <Button
                size="xs"
                h="26px"
                px="10px"
                borderRadius="4px"
                fontSize="13px"
                fontWeight="600"
                bg={dispenseMode === "OTC" ? "#111111" : "transparent"}
                color={dispenseMode === "OTC" ? "white" : "#5f6b7a"}
                onClick={() => {
                  setDispenseMode("OTC");
                  setCartItems([]);
                  setSelectedPrescription(null);
                  setSelectedWardRequest(null);
                }}
              >
                Direct / Walk-in Sale
              </Button>
              <Button
                size="xs"
                h="26px"
                px="10px"
                borderRadius="4px"
                fontSize="13px"
                fontWeight="600"
                bg={dispenseMode === "WARD_REQUEST" ? "#111111" : "transparent"}
                color={dispenseMode === "WARD_REQUEST" ? "white" : "#5f6b7a"}
                onClick={() => {
                  setDispenseMode("WARD_REQUEST");
                  setCartItems([]);
                  setSelectedPrescription(null);
                  setSelectedWardRequest(null);
                }}
              >
                Ward Indents ({pendingIndentsCount})
              </Button>
            </Flex>

            {/* Mode Header & Selector */}
            {dispenseMode === "PRESCRIPTION" && (
              <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="12px" mb="12px">
                <Flex justify="space-between" align="center" mb="6px">
                  <Text fontSize="13px" fontWeight="700" color="var(--hx-muted)">
                    Choose Doctor Prescription
                  </Text>
                  <Button size="2xs" variant="ghost" color="#111111" onClick={fetchActivePrescriptions}>
                    Refresh
                  </Button>
                </Flex>

                {activePrescriptions.length === 0 ? (
                  <Text fontSize="13px" color="var(--hx-muted)" py="4px">
                    No pending doctor prescriptions found.
                  </Text>
                ) : (
                  <Select aria-label="Patient prescription"
                    size="sm"
                    h="32px"
                    fontSize="13px"
                    borderRadius="6px"
                    placeholder="Select patient prescription..."
                    value={selectedPrescription?.prescription_id || ""}
                    onChange={(e) => {
                      const found = activePrescriptions.find(
                        (p) => String(p.prescription_id) === e.target.value
                      );
                      if (found) handleSelectPrescription(found);
                    }}
                  >
                    {activePrescriptions.map((p) => (
                      <option key={p.prescription_id} value={p.prescription_id}>
                        #{p.prescription_id} — {p.patient_name || p.umr_no || "Patient"} ({p.doctor_name || "Doctor"}) — {new Date(p.prescription_date || p.created_at).toLocaleDateString()}
                      </option>
                    ))}
                  </Select>
                )}
              </Box>
            )}

            {dispenseMode === "WARD_REQUEST" && (
              <Box bg="#F0EEFE" border="1px solid #bfdbfe" borderRadius="8px" p="12px" mb="12px">
                <Text fontSize="13px" fontWeight="700" color="var(--hx-accent-ink)" mb="4px">
                  Ward Requisitions for {selectedStore?.store_name}
                </Text>
                {storeIndents.length === 0 ? (
                  <Text fontSize="13px" color="var(--hx-accent)">No active requisitions directed to this store.</Text>
                ) : (
                  <VStack spacing="4px" align="stretch" maxH="120px" overflowY="auto">
                    {storeIndents.map((ind) => (
                      <Flex
                        key={ind.request_id}
                        p="6px 8px"
                        bg="white"
                        borderRadius="4px"
                        border="1px solid #dbeafe"
                        justify="space-between"
                        align="center"
                      >
                        <Box>
                          <Text fontSize="13px" fontWeight="600" color="var(--hx-accent-ink)">
                            #{ind.request_number} — {ind.requesting_department || "Ward"}
                          </Text>
                          <Text fontSize="13px" color="var(--hx-muted)">
                            Patient: {ind.patient_name || "N/A"}, {ind.item_count || 1} items
                          </Text>
                        </Box>
                        <Button
                          size="2xs"
                          h="22px"
                          bg="#111111"
                          color="white"
                          onClick={() => handleSelectWardRequest(ind)}
                        >
                          Load
                        </Button>
                      </Flex>
                    ))}
                  </VStack>
                )}
              </Box>
            )}

            {/* Patient Header Card */}
            <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="12px" mb="12px">
              <Flex justify="space-between" align="center" mb="6px">
                <Text fontSize="13px" fontWeight="700" color="var(--hx-muted)">
                  Patient Profile
                </Text>
                {selectedPatient && dispenseMode === "OTC" && (
                  <Button size="2xs" variant="ghost" color="#B91C1C" onClick={() => setSelectedPatient(null)}>
                    Change
                  </Button>
                )}
              </Flex>

              {dispenseMode === "OTC" && !selectedPatient && (
                <Box mb="6px">
                  <Flex gap="6px" align="center" border="1px solid #EFEFEF" borderRadius="4px" px="6px" py="3px" mb="4px">
                    <Icon as={FaSearch} color="#b0b8c4" boxSize="10px" />
                    <Input
                      variant="unstyled"
                      fontSize="13px"
                      placeholder="Lookup registered patient by UMR or name..."
                      value={patientSearch}
                      onChange={(e) => handleSearchPatient(e.target.value)}
                    />
                  </Flex>
                  {searchedPatients.length > 0 && (
                    <Box border="1px solid #EFEFEF" borderRadius="4px" p="2px" maxH="80px" overflowY="auto">
                      {searchedPatients.map((p) => (
                        <Flex
                          key={p.patient_id}
                          p="4px 6px"
                          justify="space-between"
                          cursor="pointer"
                          _hover={{ bg: "#F1F1F1" }}
                          onClick={() => {
                            setSelectedPatient({
                              patient_id: p.patient_id,
                              patient_name: `${p.first_name || ""} ${p.last_name || ""}`.trim(),
                              umr_no: p.umr_no,
                            });
                            setSearchedPatients([]);
                            setPatientSearch("");
                          }}
                        >
                          <Text fontSize="13px" fontWeight="600">{p.first_name} {p.last_name}</Text>
                          <Text fontSize="13px" color="var(--hx-muted)">{p.umr_no}</Text>
                        </Flex>
                      ))}
                    </Box>
                  )}
                </Box>
              )}

              {selectedPatient ? (
                <Flex justify="space-between" align="center">
                  <Box>
                    <Text fontSize="14px" fontWeight="700" color="var(--hx-ink)">
                      {selectedPatient.patient_name}
                    </Text>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      UMR: {selectedPatient.umr_no || "Walk-in OTC"} {selectedPatient.gender ? `· ${selectedPatient.gender}` : ""}
                    </Text>
                  </Box>
                  {selectedPatient.allergies && (
                    <Badge colorScheme="red" fontSize="13px">
                      Allergy: {selectedPatient.allergies}
                    </Badge>
                  )}
                </Flex>
              ) : (
                <Text fontSize="13px" color="var(--hx-muted)" fontStyle="italic">
                  Direct OTC Sale / Walk-in Customer
                </Text>
              )}
            </Box>

            {/* Requested Medicines & Dispensing Items Table */}
            <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
              <Flex justify="space-between" align="center" px="14px" py="10px" borderBottom="1px solid #EFEFEF" bg="#fafbfc">
                <HStack spacing="6px">
                  <Text fontSize="13px" fontWeight="700" color="var(--hx-muted)">
                    Dispensing Basket ({cartItems.length} items)
                  </Text>
                  <Badge colorScheme="blue" fontSize="13px">{selectedStore?.store_name}</Badge>
                </HStack>
                {cartItems.length > 0 && (
                  <Button size="2xs" variant="ghost" color="#B91C1C" onClick={() => setCartItems([])}>
                    Clear
                  </Button>
                )}
              </Flex>

              {cartItems.length === 0 ? (
                <Box textAlign="center" py="40px">
                  <Icon as={FaPills} boxSize="28px" color="#d0d5dd" mb="6px" />
                  <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                    No medicines in dispensing panel
                  </Text>
                  <Text fontSize="13px" color="var(--hx-muted)">
                    Select medicines from the inventory panel on the left or choose a prescription.
                  </Text>
                </Box>
              ) : (
                <Table variant="simple" size="sm">
                  <Thead bg="#fafbfc">
                    <Tr>
                      <Th fontSize="13px" color="var(--hx-muted)" py="6px">Medicine / Batch</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" py="6px" isNumeric>Prescribed</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" py="6px" isNumeric>Pending</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" py="6px" w="70px" textAlign="center">Dispense Qty</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" py="6px" isNumeric>Rate</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" py="6px" isNumeric>Total</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" py="6px" textAlign="center">Fulfilment</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" py="6px" w="30px"></Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {cartItems.map((item, idx) => {
                      const isOutOfStock = item.out_of_stock;
                      const isNonIssuable = item.non_issuable;
                      const isPartial = item.pending_quantity && item.quantity < item.pending_quantity;

                      return (
                        <Tr key={idx} borderBottom="1px solid #f1f5f9" bg={isNonIssuable ? "#fff1f2" : isOutOfStock ? "#fef2f2" : "white"}>
                          <Td py="6px">
                            <Text fontSize="13px" fontWeight="600" color={isOutOfStock ? "var(--hx-danger)" : "var(--hx-ink)"}>
                              {item.item_name}
                            </Text>
                            <Text fontSize="13px" color="var(--hx-muted)">
                              {isNonIssuable
                                ? "NON-ISSUABLE ITEM"
                                : isOutOfStock
                                ? `OUT OF STOCK IN ${selectedStore?.store_name}`
                                : `Batch: ${item.batch_no} (Avail: ${item.available_quantity})`}
                            </Text>
                          </Td>

                          <Td py="6px" isNumeric fontSize="13px">
                            {item.prescribed_quantity || item.quantity}
                          </Td>

                          <Td py="6px" isNumeric fontSize="13px" fontWeight="600" color="var(--hx-accent-ink)">
                            {item.pending_quantity || item.quantity}
                          </Td>

                          <Td py="6px">
                            <Input
                              size="xs"
                              h="24px"
                              type="number"
                              min={0}
                              max={item.available_quantity}
                              value={item.quantity}
                              onChange={(e) => handleUpdateCartQuantity(idx, e.target.value)}
                              isDisabled={isOutOfStock || isNonIssuable}
                              borderRadius="4px"
                              textAlign="center"
                              fontWeight="700"
                            />
                          </Td>

                          <Td py="6px" isNumeric fontSize="13px">
                            ₹{parseFloat(item.unit_price || 0).toFixed(2)}
                          </Td>

                          <Td py="6px" isNumeric fontSize="13px" fontWeight="700" color="var(--hx-ink)">
                            ₹{(item.total_amount || 0).toFixed(2)}
                          </Td>

                          <Td py="6px" textAlign="center">
                            {isNonIssuable ? (
                              <Badge colorScheme="red" fontSize="13px">BLOCKED</Badge>
                            ) : isOutOfStock ? (
                              <Badge colorScheme="gray" fontSize="13px">UNAVAILABLE</Badge>
                            ) : isPartial ? (
                              <Badge colorScheme="orange" fontSize="13px">
                                PARTIAL ({item.quantity}/{item.pending_quantity})
                              </Badge>
                            ) : (
                              <Badge colorScheme="green" fontSize="13px">FULL</Badge>
                            )}
                          </Td>

                          <Td py="6px">
                            <IconButton
                              icon={<FaTrash fontSize="13px" />}
                              size="2xs"
                              variant="ghost"
                              color="#6B6B75"
                              _hover={{ color: "#B91C1C", bg: "#fef2f2" }}
                              onClick={() => handleRemoveCartItem(idx)}
                              aria-label="Remove"
                            />
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              )}
            </Box>
          </Box>

          {/* ──────────────── 4. SUMMARY & BILLING PANEL (Cols 10-12) ──────────────── */}
          <Box gridColumn={{ xl: "span 3" }}>
            <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="14px">
              <Text fontSize="13px" fontWeight="700" color="var(--hx-muted)" mb="10px">
                Dispensing & Billing Summary
              </Text>

              {/* Summary Stats */}
              <SimpleGrid columns={3} spacing="6px" mb="12px" p="8px" bg="#fafbfc" borderRadius="6px" border="1px solid #EFEFEF">
                <Box textAlign="center">
                  <Text fontSize="13px" color="var(--hx-muted)">Items</Text>
                  <Text fontSize="14px" fontWeight="700" color="#161616">{cartItems.length}</Text>
                </Box>
                <Box textAlign="center">
                  <Text fontSize="13px" color="var(--hx-muted)">Units</Text>
                  <Text fontSize="14px" fontWeight="700" color="#15803d">{totalQuantityUnits}</Text>
                </Box>
                <Box textAlign="center">
                  <Text fontSize="13px" color="var(--hx-muted)">Pending</Text>
                  <Text fontSize="14px" fontWeight="700" color={pendingMedicinesCount > 0 ? "#92400E" : "#161616"}>
                    {pendingMedicinesCount}
                  </Text>
                </Box>
              </SimpleGrid>

              {/* Financial Breakdown */}
              <VStack spacing="6px" align="stretch" mb="12px">
                <Flex justify="space-between">
                  <Text fontSize="13px" color="var(--hx-muted)">Subtotal:</Text>
                  <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">₹{subtotal.toFixed(2)}</Text>
                </Flex>
                <Flex justify="space-between">
                  <Text fontSize="13px" color="var(--hx-muted)">Discount:</Text>
                  <Text fontSize="13px" fontWeight="600" color="var(--hx-danger)">-₹{totalDiscount.toFixed(2)}</Text>
                </Flex>
                {totalTax > 0 && (
                  <Flex justify="space-between">
                    <Text fontSize="13px" color="var(--hx-muted)">Tax:</Text>
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">₹{totalTax.toFixed(2)}</Text>
                  </Flex>
                )}
                <Divider borderColor="var(--hx-line-soft)" />
                <Flex justify="space-between" align="center">
                  <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">Net Payable:</Text>
                  <Heading fontSize="17px" fontWeight="700" color="#111111">₹{netTotal.toFixed(2)}</Heading>
                </Flex>
              </VStack>

              {/* Payment Details */}
              <Box mb="10px">
                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="3px">Payment Mode</Text>
                <Select aria-label="Payment method"
                  size="sm"
                  h="30px"
                  fontSize="13px"
                  borderRadius="6px"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="Cash">Cash Counter</option>
                  <option value="UPI">UPI / QR Code</option>
                  <option value="Card">Debit / Credit Card</option>
                  <option value="Credit">Hospital IPD / Credit Bill</option>
                  <option value="Insurance">Insurance / TPA</option>
                </Select>
                {isPaid && <SplitPayment total={netTotal} mode={paymentMethod} value={splitRows} onChange={setSplitRows} />}
              </Box>

              <Box mb="14px">
                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="3px">Pharmacist Notes</Text>
                <Input
                  size="sm"
                  h="30px"
                  fontSize="13px"
                  borderRadius="6px"
                  placeholder="e.g. Instructions with food..."
                  value={dispenseNotes}
                  onChange={(e) => setDispenseNotes(e.target.value)}
                />
              </Box>

              {/* Confirm Dispensing Button */}
              <Button
                bg="#111111"
                color="white"
                size="md"
                w="100%"
                h="36px"
                borderRadius="6px"
                fontSize="13px"
                fontWeight="600"
                leftIcon={<FaReceipt fontSize="13px" />}
                isLoading={dispenseSubmitting}
                isDisabled={
                  !selectedStoreId ||
                  cartItems.filter((i) => i.stock_id && i.quantity > 0).length === 0 ||
                  cartItems.some(
                    (i) => i.store_id && String(i.store_id) !== String(selectedStoreId)
                  )
                }
                onClick={handleConfirmDispense}
                _hover={{ bg: "#262629" }}
              >
                Charge ₹{netTotal.toFixed(2)}
              </Button>
            </Box>
          </Box>
        </SimpleGrid>
      ) : (
        /* Empty State */
        <Box bg="white" border="1px dashed #cbd5e1" borderRadius="8px" p="40px" textAlign="center" mt="20px">
          <Icon as={FaStore} boxSize="40px" color="#94a3b8" mb="10px" />
          <Heading fontSize="15px" fontWeight="600" color="#161616" mb="4px">
            Dispensing Locked: No Pharmacy Store Selected
          </Heading>
          <Text fontSize="13px" color="var(--hx-muted)" maxW="450px" mx="auto">
            Please choose a dispensing pharmacy store in the header above to load its real-time inventory and start dispensing.
          </Text>
        </Box>
      )}

      {/* ── Printable Dispensing Receipt Modal ── */}
      <DispensingReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        dispenseData={receiptData}
      />
    </Box>
  );
};

export default MedicineDispensing;
