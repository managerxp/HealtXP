import { API_ORIGIN } from '../../../utils/apiOrigin';
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Box,
  Heading,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Avatar,
  Text,
  Flex,
  Input,
  HStack,
  VStack,
  Grid,
  GridItem,
  useToast,
  useDisclosure,
  IconButton,
  Icon,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalCloseButton,
  FormControl,
  FormLabel,
  FormErrorMessage,
  Select,
  Badge,
  Tag,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Checkbox,
  Link,
  Spinner,
} from "@chakra-ui/react";
import {
  FaPlus,
  FaSearch,
  FaEye,
  FaBoxes,
  FaFilter,
  FaCube,
  FaRedo,
  FaWarehouse,
  FaBuilding,
  FaFileInvoiceDollar,
  FaTrash,
  FaCheckCircle,
  FaExclamationTriangle,
  FaClipboardList,
  FaFileUpload,
  FaFilePdf,
  FaTag,
} from "react-icons/fa";
import {
  grnAPI,
  vendorMasterAPI,
  storeMasterAPI,
  itemMasterAPI,
  itemVarientAPI,
  itemSpecsTemplateAPI,
} from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const GoodsReceiptNotePage = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const toast = useToast();

  // ── Master Metadata States ──
  const [vendors, setVendors] = useState([]);
  const [stores, setStores] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [allVariants, setAllVariants] = useState([]);
  const [templates, setTemplates] = useState([]);

  // ── GRN List States ──
  const [grnList, setGrnList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ── Filter Toolbar States ──
  const [selectedVendorFilter, setSelectedVendorFilter] = useState("all");
  const [selectedStoreFilter, setSelectedStoreFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // ── Modals ──
  const createModal = useDisclosure();
  const viewModal = useDisclosure();
  const [selectedGRN, setSelectedGRN] = useState(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // ── Invoice Upload States ──
  const [isUploadingInvoice, setIsUploadingInvoice] = useState(false);
  const invoiceFileInputRef = useRef(null);

  // ── Create GRN Form State ──
  const initialFormState = {
    id: "",
    vendor_id: "",
    store_id: "",
    invoice_number: "",
    invoice_date: new Date().toLocaleDateString("en-CA"),
    grn_date: new Date().toLocaleDateString("en-CA"),
    invoice: "",
    invoice_file_name: "",
    items: [],
  };

  const [formData, setFormData] = useState(initialFormState);
  const [formErrors, setFormErrors] = useState({});

  // ── Helper to Safely Extract Array from API Responses ──
  const extractList = (settled) => {
    if (!settled || settled.status !== "fulfilled") return [];
    const val = settled.value?.data;
    if (Array.isArray(val)) return val;
    if (Array.isArray(val?.data)) return val.data;
    if (Array.isArray(val?.categories)) return val.categories;
    if (Array.isArray(val?.subcategories)) return val.subcategories;
    if (Array.isArray(val?.items)) return val.items;
    return [];
  };

  // ── Load All Dropdown Metadata ──
  const loadMetadata = async () => {
    try {
      const [
        vendorsRes,
        storesRes,
        catRes,
        subRes,
        itemsRes,
        variantsRes,
        templatesRes,
      ] = await Promise.allSettled([
        vendorMasterAPI.getAllVendors
          ? vendorMasterAPI.getAllVendors({ hospital_id, limit: 1000 })
          : vendorMasterAPI.getVendors({ hospital_id, limit: 1000 }),
        storeMasterAPI.getAllStores
          ? storeMasterAPI.getAllStores({ hospital_id, limit: 1000 })
          : storeMasterAPI.getStores({ hospital_id, limit: 1000 }),
        itemMasterAPI.getCategories(hospital_id),
        itemMasterAPI.getSubcategories(hospital_id),
        itemMasterAPI.getItems({ hospital_id, limit: 1000 }),
        itemVarientAPI.getVariants({ hospital_id, limit: 1000 }),
        itemSpecsTemplateAPI.getAllTemplates
          ? itemSpecsTemplateAPI.getAllTemplates({ hospital_id, limit: 1000 })
          : itemSpecsTemplateAPI.getTemplates({ hospital_id, limit: 1000 }),
      ]);

      const loadedVendors = extractList(vendorsRes);
      const loadedStores = extractList(storesRes);
      const loadedCategories = extractList(catRes);
      const loadedSubcategories = extractList(subRes);
      const loadedItems = extractList(itemsRes);
      const loadedVariants = extractList(variantsRes);
      const loadedTemplates = extractList(templatesRes);

      setVendors(loadedVendors);
      setStores(loadedStores);
      setCategories(loadedCategories);
      setSubcategories(loadedSubcategories);
      setAllItems(loadedItems);
      setAllVariants(loadedVariants);
      setTemplates(loadedTemplates);

      console.log("GRN Dropdowns Loaded Successfully:", {
        vendors: loadedVendors.length,
        stores: loadedStores.length,
        categories: loadedCategories.length,
        subcategories: loadedSubcategories.length,
        items: loadedItems.length,
        variants: loadedVariants.length,
        templates: loadedTemplates.length,
      });
    } catch (err) {
      console.error("Error loading GRN metadata:", err);
    }
  };

  useEffect(() => {
    if (hospital_id) {
      loadMetadata();
    }
  }, [hospital_id]);

  // ── Fetch GRN Records ──
  const fetchGRNs = async () => {
    setLoading(true);
    try {
      const params = {
        hospital_id,
        limit: 1000,
        vendor_id: selectedVendorFilter !== "all" ? selectedVendorFilter : undefined,
        store_id: selectedStoreFilter !== "all" ? selectedStoreFilter : undefined,
        search: searchTerm.trim() || undefined,
        sortBy: "created_at",
        sortOrder: "DESC",
      };

      const res = await grnAPI.getAllGRN(params);
      if (res.data?.success) {
        setGrnList(res.data.data || []);
      } else if (Array.isArray(res.data?.data)) {
        setGrnList(res.data.data);
      } else if (Array.isArray(res.data)) {
        setGrnList(res.data);
      }
    } catch (error) {
      console.error("Error fetching GRNs:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to load GRN records",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGRNs();
  }, [hospital_id, selectedVendorFilter, selectedStoreFilter]);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      fetchGRNs();
    }, 350);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // ── Metrics Calculation ──
  const metrics = useMemo(() => {
    const totalGRNs = grnList.length;
    const totalItems = grnList.reduce(
      (sum, g) => sum + (parseInt(g.total_items, 10) || 0),
      0
    );
    const totalUnitsInStock = grnList.reduce(
      (sum, g) => sum + (parseInt(g.total_stock_units, 10) || 0),
      0
    );
    const activeVendorsCount = new Set(grnList.map((g) => g.vendor_id)).size;

    return {
      totalGRNs,
      totalItems,
      totalUnitsInStock,
      activeVendorsCount,
    };
  }, [grnList]);

  // ── Paginated GRNs on Client ──
  const totalPages = Math.ceil(grnList.length / pageSize) || 1;
  const paginatedGRNs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return grnList.slice(start, start + pageSize);
  }, [grnList, currentPage, pageSize]);

  // ── Open Create GRN Modal ──
  const handleOpenCreateModal = async () => {
    setFormErrors({});
    loadMetadata();
    let nextId = "";
    try {
      const res = await grnAPI.getNextGRNNumber({ hospital_id });
      if (res.data?.success && res.data.data) {
        nextId = res.data.data;
      }
    } catch (e) {
      console.warn("Could not auto-generate GRN number:", e);
    }

    setFormData({
      ...initialFormState,
      id: nextId,
      items: [createEmptyItemRow()],
    });
    createModal.onOpen();
  };

  // Helper to format uploaded file URLs
  const getFileUrl = (path) => {
    if (!path) return "";
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    const backendRoot = (import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`).replace(/\/api\/?$/, "");
    return `${backendRoot}${path.startsWith("/") ? "" : "/"}${path}`;
  };

  // ── Invoice Upload Handlers ──
  const handleInvoiceFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Invoice document must be under 25MB",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const uploadData = new FormData();
    uploadData.append("invoice_file", file);

    setIsUploadingInvoice(true);
    try {
      const res = await grnAPI.uploadInvoice(uploadData);
      if (res.data?.success && res.data.file_path) {
        setFormData((prev) => ({
          ...prev,
          invoice: res.data.file_path,
          invoice_file_name: res.data.file_name || file.name,
        }));
        toast({
          title: "Invoice Uploaded",
          description: `${file.name} uploaded successfully`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (err) {
      console.error("Error uploading invoice document:", err);
      toast({
        title: "Upload Failed",
        description: err.response?.data?.message || "Failed to upload invoice document",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsUploadingInvoice(false);
      if (invoiceFileInputRef.current) {
        invoiceFileInputRef.current.value = "";
      }
    }
  };

  const handleRemoveInvoiceFile = () => {
    setFormData((prev) => ({
      ...prev,
      invoice: "",
      invoice_file_name: "",
    }));
  };

  // Helper: Create empty item row for GRN
  const createEmptyItemRow = () => ({
    rowId: Date.now() + Math.random(),
    category_id: "",
    subcategory_id: "",
    item_id: "",
    item_varient_id: "",
    // Variant details
    varient_name: "",
    pack_size: 1,
    sku_code: "",
    varient_code: "",
    // Pricing & Selling details
    unit_price: "",
    is_selling_item: false,
    selling_price: "",
    // Specifications
    hasExistingSpecs: false,
    existingSpecs: [],
    template_id: "",
    templateFields: [],
    specValues: {},
    // Quantity and batch
    batch_no: "",
    expiry_date: "",
    quantity: 1, // Number of packs received
  });

  // ── Form Line Item Helpers ──
  const handleAddItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, createEmptyItemRow()],
    }));
  };

  const handleRemoveItemRow = (index) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      updated.splice(index, 1);
      return {
        ...prev,
        items: updated.length === 0 ? [createEmptyItemRow()] : updated,
      };
    });
  };

  const handleItemFieldChange = (index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, items: updated };
    });
  };

  // Handle Category selection for a line item
  const handleRowCategoryChange = (index, category_id) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      updated[index] = {
        ...updated[index],
        category_id,
        subcategory_id: "",
        item_id: "",
        item_varient_id: "",
        varient_name: "",
        pack_size: 1,
        sku_code: "",
        hasExistingSpecs: false,
        existingSpecs: [],
        template_id: "",
        templateFields: [],
        specValues: {},
      };
      return { ...prev, items: updated };
    });
  };

  // Handle Subcategory selection for a line item
  const handleRowSubcategoryChange = (index, subcategory_id) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      updated[index] = {
        ...updated[index],
        subcategory_id,
        item_id: "",
        item_varient_id: "",
        varient_name: "",
        pack_size: 1,
        sku_code: "",
        hasExistingSpecs: false,
        existingSpecs: [],
        template_id: "",
        templateFields: [],
        specValues: {},
      };
      return { ...prev, items: updated };
    });
  };

  // Handle Item Master selection for a line item
  const handleRowItemChange = (index, item_id) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      updated[index] = {
        ...updated[index],
        item_id,
        item_varient_id: "",
        varient_name: "",
        pack_size: 1,
        sku_code: "",
        hasExistingSpecs: false,
        existingSpecs: [],
        template_id: "",
        templateFields: [],
        specValues: {},
      };
      return { ...prev, items: updated };
    });
  };

  // Handle Variant selection for a line item
  const handleRowVariantChange = async (index, varient_id) => {
    const selectedVariant = allVariants.find(
      (v) => String(v.id) === String(varient_id)
    );

    if (!selectedVariant) return;

    // Check existing specifications for this variant
    let hasExisting = false;
    let existingSpecsList = [];
    try {
      const res = await grnAPI.getVariantSpecifications(varient_id, {
        hospital_id,
      });
      if (res.data?.success && res.data.data) {
        hasExisting = res.data.data.hasExistingSpecs;
        existingSpecsList = res.data.data.specifications || [];
      }
    } catch (e) {
      console.warn("Could not fetch variant specs:", e);
    }

    setFormData((prev) => {
      const updated = [...prev.items];
      updated[index] = {
        ...updated[index],
        item_varient_id: varient_id,
        varient_name: selectedVariant.varient_name,
        varient_code: selectedVariant.varient_code,
        pack_size: parseInt(selectedVariant.pack_size, 10) || 1,
        sku_code: selectedVariant.sku_code,
        hasExistingSpecs: hasExisting,
        existingSpecs: existingSpecsList,
        template_id: hasExisting && existingSpecsList[0]?.template_id ? String(existingSpecsList[0].template_id) : "",
        templateFields: [],
        specValues: {},
      };
      return { ...prev, items: updated };
    });
  };

  // Handle Specification Template selection for a line item
  const handleRowTemplateChange = async (index, template_id) => {
    if (!template_id) {
      setFormData((prev) => {
        const updated = [...prev.items];
        updated[index] = {
          ...updated[index],
          template_id: "",
          templateFields: [],
          specValues: {},
        };
        return { ...prev, items: updated };
      });
      return;
    }

    try {
      const res = await itemSpecsTemplateAPI.getTemplateFields({
        hospital_id,
        template_id,
        limit: 100,
      });
      const fields = res.data?.data || [];

      setFormData((prev) => {
        const updated = [...prev.items];
        updated[index] = {
          ...updated[index],
          template_id,
          templateFields: Array.isArray(fields) ? fields : [],
          specValues: {},
        };
        return { ...prev, items: updated };
      });
    } catch (e) {
      console.error("Failed to load template fields:", e);
      toast({
        title: "Error",
        description: "Failed to load template specification fields",
        status: "warning",
        duration: 2500,
      });
    }
  };

  const handleRowSpecValueChange = (index, parameter_id, val) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      const curSpecs = { ...updated[index].specValues, [parameter_id]: val };
      updated[index] = { ...updated[index], specValues: curSpecs };
      return { ...prev, items: updated };
    });
  };

  // ── Validate Form ──
  const validateForm = () => {
    const errors = {};
    if (!formData.vendor_id) errors.vendor_id = "Vendor is required";
    if (!formData.store_id) errors.store_id = "Destination Store is required";
    if (!formData.invoice_number.trim())
      errors.invoice_number = "Invoice number is required";

    if (!formData.items || formData.items.length === 0) {
      errors.items = "Add at least one item to receive in this GRN";
    } else {
      const itemErrors = [];
      formData.items.forEach((it, idx) => {
        const rowErr = {};
        if (!it.item_id) rowErr.item_id = "Item Master required";
        if (!it.item_varient_id) rowErr.item_varient_id = "Variant required";
        if (!it.batch_no || !it.batch_no.trim())
          rowErr.batch_no = "Batch No required";
        if (!it.quantity || parseInt(it.quantity, 10) <= 0)
          rowErr.quantity = "Quantity must be > 0";
        if (
          it.unit_price === "" ||
          it.unit_price === undefined ||
          isNaN(Number(it.unit_price)) ||
          Number(it.unit_price) < 0
        ) {
          rowErr.unit_price = "Unit Price is required (>= 0)";
        }
        if (
          it.is_selling_item &&
          (it.selling_price === "" ||
            it.selling_price === undefined ||
            isNaN(Number(it.selling_price)) ||
            Number(it.selling_price) <= 0)
        ) {
          rowErr.selling_price = "Selling Price is required for selling items (> 0)";
        }
        if (Object.keys(rowErr).length > 0) {
          itemErrors[idx] = rowErr;
        }
      });
      if (itemErrors.length > 0) {
        errors.itemRows = itemErrors;
      }
    }
    return errors;
  };

  // ── Submit Create GRN ──
  const handleSaveGRN = async () => {
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      toast({
        title: "Validation Error",
        description: "Please check the required fields and item pricing details.",
        status: "warning",
        duration: 3500,
        isClosable: true,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        id: formData.id ? formData.id.trim() : undefined,
        hospital_id,
        vendor_id: parseInt(formData.vendor_id, 10),
        store_id: parseInt(formData.store_id, 10),
        invoice_number: formData.invoice_number.trim(),
        invoice_date: formData.invoice_date,
        grn_date: formData.grn_date,
        invoice: formData.invoice ? formData.invoice.trim() : undefined,
        items: formData.items.map((it) => {
          // Prepare specifications array
          const specsArray = [];
          if (it.template_id && it.specValues) {
            Object.entries(it.specValues).forEach(([paramId, val]) => {
              if (val && String(val).trim()) {
                specsArray.push({
                  parameter_id: parseInt(paramId, 10),
                  value: String(val).trim(),
                });
              }
            });
          }

          return {
            item_id: parseInt(it.item_id, 10),
            item_varient_id: parseInt(it.item_varient_id, 10),
            unit_price: parseInt(it.unit_price, 10) || 0,
            quantity: parseInt(it.quantity, 10),
            batch_no: it.batch_no.trim(),
            expiry_date: it.expiry_date ? String(it.expiry_date).trim() : null,
            is_selling_item: !!it.is_selling_item,
            selling_price:
              it.is_selling_item && it.selling_price
                ? parseInt(it.selling_price, 10)
                : null,
            template_id: it.template_id ? parseInt(it.template_id, 10) : undefined,
            specifications: specsArray.length > 0 ? specsArray : undefined,
          };
        }),
      };

      const res = await grnAPI.createGRN(payload);
      if (res.data?.success) {
        toast({
          title: "GRN Created Successfully",
          description: res.data.message || "GRN and stock records were created.",
          status: "success",
          duration: 4000,
          isClosable: true,
        });
        createModal.onClose();
        fetchGRNs();
      }
    } catch (err) {
      console.error("Error creating GRN:", err);
      toast({
        title: "Failed to create GRN",
        description:
          err.response?.data?.message ||
          "An unexpected error occurred while saving GRN.",
        status: "error",
        duration: 4500,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Open View Details Modal ──
  const handleOpenViewModal = async (grn) => {
    setIsLoadingDetails(true);
    viewModal.onOpen();
    try {
      const res = await grnAPI.getGRNById(grn.id, { hospital_id });
      if (res.data?.success) {
        setSelectedGRN(res.data.data);
      } else {
        setSelectedGRN(grn);
      }
    } catch (e) {
      console.error("Failed to load full GRN details:", e);
      setSelectedGRN(grn);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const inputStyles = {
    bg: "#fafbfc",
    border: "1px solid #EFEFEF",
    borderRadius: "6px",
    fontSize: "14px",
    color: "#161616",
    h: "36px",
    _hover: { borderColor: "#d0d5dd" },
    _focus: {
      borderColor: "#111111",
      boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
      bg: "white",
    },
  };

  return (
    <Box>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="16px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
        wrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading
              fontSize="18px"
              fontWeight="600"
              color="#161616"
              lineHeight="1.2"
            >
              Goods Receipt Note (GRN)
            </Heading>
            <Flex
              bg="#F0EEFE"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                {metrics.totalGRNs} Receipts
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="13px" color="var(--hx-muted)">
            Receive incoming stock from vendors, link item variants & specifications, and automatically compute inventory units
          </Text>
        </Box>

        <HStack spacing="10px">
          <Button
            size="sm"
            h="32px"
            px="12px"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaRedo fontSize="13px" />}
            onClick={() => {
              loadMetadata();
              fetchGRNs();
            }}
            _hover={{ bg: "#F1F1F1" }}
          >
            Refresh
          </Button>

          <Button
            bg="#111111"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaPlus fontSize="13px" />}
            _hover={{ bg: "#262629" }}
            _active={{ bg: "#111111" }}
            onClick={handleOpenCreateModal}
          >
            Create New GRN
          </Button>
        </HStack>
      </Flex>

      {/* ── Metric Summary Strip ── */}
      <Grid
        templateColumns={{
          base: "repeat(2, 1fr)",
          md: "repeat(4, 1fr)",
        }}
        gap="12px"
        mb="16px"
      >
        <GridItem>
          <Flex
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#F0EEFE"
              color="#111111"
              icon={<FaFileInvoiceDollar fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="500">
                Total GRNs
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" lineHeight="1.2">
                {metrics.totalGRNs}
              </Text>
            </Box>
          </Flex>
        </GridItem>

        <GridItem>
          <Flex
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#f0fdf4"
              color="#16a34a"
              icon={<FaCube fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="500">
                Line Items Received
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" lineHeight="1.2">
                {metrics.totalItems}
              </Text>
            </Box>
          </Flex>
        </GridItem>

        <GridItem>
          <Flex
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#fef3c7"
              color="#92400E"
              icon={<FaBoxes fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="500">
                Total Stock Added
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" lineHeight="1.2">
                {metrics.totalUnitsInStock}{" "}
                <Text as="span" fontSize="13px" color="var(--hx-muted)" fontWeight="400">
                  units
                </Text>
              </Text>
            </Box>
          </Flex>
        </GridItem>

        <GridItem>
          <Flex
            bg="white"
            border="1px solid #EFEFEF"
            borderRadius="8px"
            p="12px 14px"
            align="center"
            gap="12px"
          >
            <Avatar
              size="sm"
              bg="#f3e8ff"
              color="#9333ea"
              icon={<FaBuilding fontSize="13px" />}
            />
            <Box minW="0">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="500">
                Supplying Vendors
              </Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" lineHeight="1.2">
                {metrics.activeVendorsCount}
              </Text>
            </Box>
          </Flex>
        </GridItem>
      </Grid>

      {/* ── Filter Toolbar ── */}
      <Box
        mb="16px"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        p="12px 16px"
      >
        <Flex
          direction={{ base: "column", lg: "row" }}
          gap="12px"
          align={{ base: "stretch", lg: "center" }}
          justify="space-between"
        >
          {/* Dropdown filters */}
          <Flex gap="10px" wrap="wrap" flex="1" align="center">
            {/* Vendor Filter */}
            <Flex align="center" gap="6px" minW={{ base: "100%", sm: "200px" }}>
              <Icon as={FaFilter} fontSize="13px" color="var(--hx-muted)" />
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" whiteSpace="nowrap">
                Vendor:
              </Text>
              <Select
                size="xs"
                h="28px"
                value={selectedVendorFilter}
                onChange={(e) => setSelectedVendorFilter(e.target.value)}
                borderRadius="6px"
                borderColor="#EFEFEF"
                fontSize="13px"
                color="#161616"
                bg="#fafbfc"
              >
                <option value="all">All Vendors ({vendors.length})</option>
                {vendors.map((v) => (
                  <option key={v.vendor_id} value={v.vendor_id}>
                    {v.vendor_name} ({v.company_name || v.vendor_code})
                  </option>
                ))}
              </Select>
            </Flex>

            {/* Store Filter */}
            <Flex align="center" gap="6px" minW={{ base: "100%", sm: "200px" }}>
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" whiteSpace="nowrap">
                Store:
              </Text>
              <Select
                size="xs"
                h="28px"
                value={selectedStoreFilter}
                onChange={(e) => setSelectedStoreFilter(e.target.value)}
                borderRadius="6px"
                borderColor="#EFEFEF"
                fontSize="13px"
                color="#161616"
                bg="#fafbfc"
              >
                <option value="all">All Destination Stores ({stores.length})</option>
                {stores.map((s) => (
                  <option key={s.store_id} value={s.store_id}>
                    {s.store_name} ({s.store_type})
                  </option>
                ))}
              </Select>
            </Flex>
          </Flex>

          {/* Search Bar */}
          <Flex gap="8px" align="center" minW={{ base: "100%", md: "260px" }}>
            <Box position="relative" flex="1">
              <Input
                placeholder="Search GRN #, Invoice #, Vendor…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                size="xs"
                h="28px"
                pl="28px"
                pr="8px"
                borderRadius="6px"
                borderColor="#EFEFEF"
                fontSize="13px"
                bg="#fafbfc"
                _focus={{ borderColor: "#111111", bg: "white" }}
              />
              <Icon
                as={FaSearch}
                position="absolute"
                left="9px"
                top="8px"
                color="#6B6B75"
                fontSize="13px"
              />
            </Box>

            {(searchTerm ||
              selectedVendorFilter !== "all" ||
              selectedStoreFilter !== "all") && (
              <Button
                size="xs"
                h="28px"
                variant="ghost"
                color="#e53e3e"
                fontSize="13px"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedVendorFilter("all");
                  setSelectedStoreFilter("all");
                }}
              >
                Clear
              </Button>
            )}
          </Flex>
        </Flex>
      </Box>

      {/* ── Table or Empty State ── */}
      {loading ? (
        <Flex justify="center" align="center" h="300px">
          <VStack spacing={3}>
            <Box
              w="26px"
              h="26px"
              border="2.5px solid #EFEFEF"
              borderTopColor="#111111"
              borderRadius="50%"
              animation="spin 0.6s linear infinite"
              sx={{
                "@keyframes spin": { to: { transform: "rotate(360deg)" } },
              }}
            />
            <Text fontSize="13px" color="var(--hx-muted)">
              Loading Goods Receipt Notes…
            </Text>
          </VStack>
        </Flex>
      ) : paginatedGRNs.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
          overflow="hidden"
          boxShadow="0 1px 3px rgba(0,0,0,0.02)"
        >
          <Table variant="simple" size="sm">
            <Thead bg="#fafbfc">
              <Tr>
                <Th py="10px" pl="16px" fontSize="13px" color="var(--hx-muted)">
                  GRN Number
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  Vendor Details
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  Destination Store
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  Invoice No & Date
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                  Items
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                  Total Stock Units
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)">
                  GRN Date
                </Th>
                <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {paginatedGRNs.map((g) => (
                <Tr
                  key={g.id}
                  _hover={{ bg: "#F1F1F1" }}
                  transition="background 0.1s"
                  borderBottom="1px solid #f0f2f5"
                  cursor="pointer"
                  onClick={() => handleOpenViewModal(g)}
                >
                  {/* GRN ID */}
                  <Td py="10px" pl="16px">
                    <HStack spacing="8px">
                      <Avatar
                        size="xs"
                        bg="#0284c7"
                        color="white"
                        icon={<FaBoxes fontSize="13px" />}
                      />
                      <Text
                        fontSize="14px"
                        fontWeight="600"
                        color="#111111"
                        fontFamily="mono"
                      >
                        {g.id}
                      </Text>
                    </HStack>
                  </Td>

                  {/* Vendor Details */}
                  <Td py="10px">
                    <Box>
                      <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                        {g.vendor_name}
                      </Text>
                      <Text fontSize="13px" color="var(--hx-muted)">
                        {g.company_name || g.vendor_code}
                      </Text>
                    </Box>
                  </Td>

                  {/* Store Name */}
                  <Td py="10px">
                    <Badge
                      bg="#f0fdf4"
                      color="#16a34a"
                      border="1px solid #bbf7d0"
                      borderRadius="full"
                      px="8px"
                      py="2px"
                      fontSize="13px"
                      textTransform="none"
                    >
                      <Icon as={FaWarehouse} mr="4px" fontSize="13px" />
                      {g.destination_store_name || "Central Store"}
                    </Badge>
                  </Td>

                  {/* Invoice No & Date */}
                  <Td py="10px">
                    <Box>
                      <Text
                        fontSize="13px"
                        fontWeight="600"
                        color="#334155"
                        fontFamily="mono"
                      >
                        {g.invoice_number}
                      </Text>
                      <Text fontSize="13px" color="var(--hx-muted)">
                        {formatDate(g.invoice_date)}
                      </Text>
                      {g.invoice && (
                        <Link
                          href={getFileUrl(g.invoice)}
                          isExternal
                          onClick={(e) => e.stopPropagation()}
                          fontSize="13px"
                          color="#2563eb"
                          fontWeight="500"
                          display="inline-flex"
                          alignItems="center"
                          gap="3px"
                          mt="2px"
                          _hover={{ textDecoration: "underline", color: "#1d4ed8" }}
                        >
                          <Icon as={FaFilePdf} fontSize="13px" /> Invoice Doc
                        </Link>
                      )}
                    </Box>
                  </Td>

                  {/* Line Items Count */}
                  <Td py="10px" textAlign="center">
                    <Tag
                      size="sm"
                      bg="#f1f5f9"
                      color="#334155"
                      fontSize="13px"
                      fontWeight="600"
                    >
                      {g.total_items} items
                    </Tag>
                  </Td>

                  {/* Total Units in Stock (Pack Quantity * Pack Size) */}
                  <Td py="10px" textAlign="center">
                    <Badge
                      bg="#F0EEFE"
                      color="#2563eb"
                      border="1px solid #bfdbfe"
                      borderRadius="full"
                      px="8px"
                      py="2px"
                      fontSize="13px"
                      fontWeight="700"
                    >
                      {g.total_stock_units} units
                    </Badge>
                  </Td>

                  {/* GRN Date */}
                  <Td py="10px">
                    <Text fontSize="13px" color="var(--hx-ink-2)">
                      {formatDate(g.grn_date)}
                    </Text>
                  </Td>

                  {/* Actions */}
                  <Td py="10px" onClick={(e) => e.stopPropagation()} textAlign="center">
                    <Tooltip label="View Complete GRN" hasArrow placement="top">
                      <IconButton
                        icon={<FaEye fontSize="13px" />}
                        size="sm"
                        w="28px"
                        h="28px"
                        minW="28px"
                        variant="ghost"
                        color="#6B6B75"
                        borderRadius="6px"
                        _hover={{ bg: "#F0EEFE", color: "#111111" }}
                        onClick={() => handleOpenViewModal(g)}
                        aria-label="View GRN Details"
                      />
                    </Tooltip>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>

          {/* Pagination */}
          <Flex
            px="16px"
            py="12px"
            borderTop="1px solid #EFEFEF"
            bg="#fafbfc"
            justify="space-between"
            align="center"
          >
            <Text fontSize="13px" color="var(--hx-muted)">
              Page {currentPage} of {totalPages}, Showing {paginatedGRNs.length} of{" "}
              {grnList.length} receipts
            </Text>

            <HStack spacing="6px">
              <Button
                size="xs"
                variant="outline"
                isDisabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="xs"
                variant="outline"
                isDisabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </HStack>
          </Flex>
        </Box>
      ) : (
        /* Empty State */
        <Flex
          justify="center"
          align="center"
          py="60px"
          bg="white"
          border="1px solid #EFEFEF"
          borderRadius="8px"
        >
          <VStack spacing="12px">
            <Box
              w="48px"
              h="48px"
              borderRadius="12px"
              bg="#f5f7fa"
              border="1px solid #EFEFEF"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaClipboardList} boxSize={5} color="#b0b8c4" />
            </Box>
            <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
              No Goods Receipt Notes found
            </Text>
            <Text fontSize="13px" color="var(--hx-placeholder)">
              Receive items from vendors into stores to populate inventory and stock
            </Text>
            <Button
              bg="#111111"
              color="white"
              size="sm"
              h="30px"
              px="14px"
              borderRadius="6px"
              fontSize="13px"
              leftIcon={<FaPlus fontSize="13px" />}
              onClick={handleOpenCreateModal}
            >
              Create New GRN
            </Button>
          </VStack>
        </Flex>
      )}

      {/* ──────────────────────────────────────────────────────────
          1. CREATE GRN MODAL
      ────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={createModal.isOpen}
        onClose={createModal.onClose}
        isCentered
        size="full"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          maxW="1100px"
          w="calc(100% - 48px)"
          maxH="calc(100vh - 60px)"
          my="auto"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            gap="14px"
            flexShrink={0}
            bg="#F1F1F1"
          >
            <Avatar
              size="sm"
              bg="#111111"
              color="white"
              icon={<FaFileInvoiceDollar fontSize="13px" />}
            />
            <Box flex="1" minW="0">
              <Text fontSize="16px" fontWeight="600" color="#161616" lineHeight="1.3">
                Create Goods Receipt Note (GRN)
              </Text>
              <Text fontSize="13px" color="var(--hx-muted)" lineHeight="1.3" mt="2px">
                Select vendor, destination store, cascading item variants, and manage specifications to update stock
              </Text>
            </Box>
            <ModalCloseButton position="static" size="sm" color="#6B6B75" />
          </Flex>

          {/* Body */}
          <Box
            px="24px"
            py="20px"
            overflowY="auto"
            flex="1"
            sx={{
              "&::-webkit-scrollbar": { width: "5px" },
              "&::-webkit-scrollbar-thumb": {
                background: "#d0d5dd",
                borderRadius: "3px",
              },
            }}
          >
            <VStack spacing="20px" align="stretch">
              {/* ── STEP 1: HEADER & INVOICE DETAILS ── */}
              <Box p="16px" bg="#ffffff" border="1px solid #E5E5E5" borderRadius="8px">
                <Text
                  fontSize="13px"
                  fontWeight="600"
                  color="#161616"


                  mb="12px"
                >
                  Step 1: Receipt & Invoice Information
                </Text>

                <Grid
                  templateColumns={{
                    base: "1fr",
                    md: "repeat(4, 1fr)",
                  }}
                  gap="12px"
                >
                  {/* GRN Number */}
                  <GridItem>
                    <FormControl isRequired>
                      <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="4px">
                        GRN Number
                      </FormLabel>
                      <Input
                        placeholder="e.g. GRN-20261012-0001"
                        value={formData.id}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, id: e.target.value }))
                        }
                        fontFamily="mono"
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>

                  {/* Vendor Selection */}
                  <GridItem>
                    <FormControl isRequired isInvalid={!!formErrors.vendor_id}>
                      <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="4px">
                        Supplying Vendor
                      </FormLabel>
                      <Select
                        placeholder="-- Select Vendor --"
                        value={formData.vendor_id}
                        onChange={(e) => {
                          setFormData((prev) => ({
                            ...prev,
                            vendor_id: e.target.value,
                          }));
                          if (formErrors.vendor_id) {
                            setFormErrors((prev) => ({ ...prev, vendor_id: null }));
                          }
                        }}
                        sx={inputStyles}
                      >
                        {vendors.map((v) => (
                          <option key={v.vendor_id} value={v.vendor_id}>
                            {v.vendor_name} ({v.company_name || v.vendor_code})
                          </option>
                        ))}
                      </Select>
                      {formErrors.vendor_id && (
                        <FormErrorMessage fontSize="13px">
                          {formErrors.vendor_id}
                        </FormErrorMessage>
                      )}
                    </FormControl>
                  </GridItem>

                  {/* Destination Store Selection */}
                  <GridItem>
                    <FormControl isRequired isInvalid={!!formErrors.store_id}>
                      <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="4px">
                        Destination Store
                      </FormLabel>
                      <Select
                        placeholder="-- Select Store --"
                        value={formData.store_id}
                        onChange={(e) => {
                          setFormData((prev) => ({
                            ...prev,
                            store_id: e.target.value,
                          }));
                          if (formErrors.store_id) {
                            setFormErrors((prev) => ({ ...prev, store_id: null }));
                          }
                        }}
                        sx={inputStyles}
                      >
                        {stores.map((s) => (
                          <option key={s.store_id} value={s.store_id}>
                            {s.store_name} ({s.store_type})
                          </option>
                        ))}
                      </Select>
                      {formErrors.store_id && (
                        <FormErrorMessage fontSize="13px">
                          {formErrors.store_id}
                        </FormErrorMessage>
                      )}
                    </FormControl>
                  </GridItem>

                  {/* Invoice Number */}
                  <GridItem>
                    <FormControl isRequired isInvalid={!!formErrors.invoice_number}>
                      <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="4px">
                        Vendor Invoice #
                      </FormLabel>
                      <Input
                        placeholder="e.g. INV-2026-9482"
                        value={formData.invoice_number}
                        onChange={(e) => {
                          setFormData((prev) => ({
                            ...prev,
                            invoice_number: e.target.value,
                          }));
                          if (formErrors.invoice_number) {
                            setFormErrors((prev) => ({
                              ...prev,
                              invoice_number: null,
                            }));
                          }
                        }}
                        sx={inputStyles}
                      />
                      {formErrors.invoice_number && (
                        <FormErrorMessage fontSize="13px">
                          {formErrors.invoice_number}
                        </FormErrorMessage>
                      )}
                    </FormControl>
                  </GridItem>

                  {/* Invoice Date */}
                  <GridItem>
                    <FormControl>
                      <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="4px">
                        Invoice Date
                      </FormLabel>
                      <Input
                        type="date"
                        value={formData.invoice_date}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            invoice_date: e.target.value,
                          }))
                        }
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>

                  {/* GRN Date */}
                  <GridItem>
                    <FormControl>
                      <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="4px">
                        Receipt (GRN) Date
                      </FormLabel>
                      <Input
                        type="date"
                        value={formData.grn_date}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            grn_date: e.target.value,
                          }))
                        }
                        sx={inputStyles}
                      />
                    </FormControl>
                  </GridItem>

                  {/* Invoice Document Upload */}
                  <GridItem colSpan={{ base: 1, md: 2 }}>
                    <FormControl>
                      <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="4px">
                        Invoice Document (PDF, Image)
                      </FormLabel>

                      {/* Hidden File Input */}
                      <input
                        type="file"
                        ref={invoiceFileInputRef}
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        style={{ display: "none" }}
                        onChange={handleInvoiceFileUpload}
                      />

                      {formData.invoice ? (
                        <Flex
                          align="center"
                          justify="space-between"
                          p="8px 12px"
                          bg="#f0f9ff"
                          border="1px solid #bae6fd"
                          borderRadius="6px"
                        >
                          <HStack spacing="8px" minW="0" flex="1">
                            <Icon as={FaFilePdf} color="#0284c7" fontSize="16px" />
                            <Box minW="0" flex="1">
                              <Text fontSize="13px" fontWeight="600" color="var(--hx-accent-ink)" isTruncated>
                                {formData.invoice_file_name || "Invoice Document Uploaded"}
                              </Text>
                              <Link
                                href={getFileUrl(formData.invoice)}
                                isExternal
                                fontSize="13px"
                                color="#2563eb"
                                _hover={{ textDecoration: "underline" }}
                              >
                                View / Download File
                              </Link>
                            </Box>
                          </HStack>
                          <IconButton
                            icon={<FaTrash fontSize="13px" />}
                            size="xs"
                            colorScheme="red"
                            variant="ghost"
                            onClick={handleRemoveInvoiceFile}
                            aria-label="Remove invoice document"
                          />
                        </Flex>
                      ) : (
                        <Button
                          leftIcon={<Icon as={FaFileUpload} />}
                          size="sm"
                          w="full"
                          h="36px"
                          variant="outline"
                          borderColor="#cbd5e1"
                          borderStyle="dashed"
                          color="#475569"
                          fontSize="13px"
                          fontWeight="500"
                          _hover={{ bg: "#F1F1F1", borderColor: "#94a3b8" }}
                          isLoading={isUploadingInvoice}
                          loadingText="Uploading invoice…"
                          onClick={() => invoiceFileInputRef.current?.click()}
                        >
                          Click to Upload Invoice Document (PDF, PNG, JPG)
                        </Button>
                      )}
                    </FormControl>
                  </GridItem>
                </Grid>
              </Box>

              {/* ── STEP 2: LINE ITEMS WITH CASCADING SELECTION & STOCK CALCULATION ── */}
              <Box>
                <Flex align="center" justify="space-between" mb="12px">
                  <Box>
                    <Text
                      fontSize="13px"
                      fontWeight="600"
                      color="#161616"


                    >
                      Step 2: Line Items to Receive & Add to Stock
                    </Text>
                    <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                      Cascading: Category → Subcategory → Item Master → Item Variant. Stock added = Pack Quantity × Pack Size.
                    </Text>
                  </Box>

                  <Button
                    size="xs"
                    h="28px"
                    px="10px"
                    bg="#F0EEFE"
                    color="#111111"
                    fontSize="13px"
                    fontWeight="600"
                    leftIcon={<FaPlus fontSize="13px" />}
                    onClick={handleAddItemRow}
                    _hover={{ bg: "#111111", color: "white" }}
                  >
                    Add Another Item
                  </Button>
                </Flex>

                <VStack spacing="14px" align="stretch">
                  {formData.items.map((row, index) => {
                    // Filter subcategories for this row's category
                    const rowSubcategories = row.category_id
                      ? subcategories.filter(
                          (sc) => String(sc.category_id) === String(row.category_id)
                        )
                      : [];

                    // Filter items for this row's category & subcategory
                    const rowItems = row.category_id
                      ? allItems.filter((it) => {
                          const matchesCat =
                            String(it.category_id) === String(row.category_id);
                          const matchesSub = row.subcategory_id
                            ? String(it.subcategory_id) === String(row.subcategory_id)
                            : true;
                          return matchesCat && matchesSub;
                        })
                      : [];

                    // Filter variants for this row's item
                    const rowVariants = row.item_id
                      ? allVariants.filter(
                          (v) => String(v.item_id) === String(row.item_id)
                        )
                      : [];

                    // Calculate total stock units for this row
                    const packQty = parseInt(row.quantity, 10) || 0;
                    const packSize = parseInt(row.pack_size, 10) || 1;
                    const computedStockUnits = packQty * packSize;

                    return (
                      <Box
                        key={row.rowId || index}
                        p="14px"
                        bg="#F1F1F1"
                        border="1px solid #E5E5E5"
                        borderRadius="8px"
                        position="relative"
                      >
                        {/* Row Header Bar */}
                        <Flex justify="space-between" align="center" mb="10px">
                          <HStack spacing="8px">
                            <Badge
                              bg="#111111"
                              color="white"
                              borderRadius="full"
                              px="6px"
                              py="1px"
                              fontSize="13px"
                            >
                              Item #{index + 1}
                            </Badge>
                            {row.varient_name && (
                              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                                {row.varient_name} ({row.sku_code || row.varient_code})
                              </Text>
                            )}
                          </HStack>

                          {formData.items.length > 1 && (
                            <IconButton
                              icon={<FaTrash fontSize="13px" />}
                              size="xs"
                              variant="ghost"
                              color="#ef4444"
                              _hover={{ bg: "#fee2e2" }}
                              onClick={() => handleRemoveItemRow(index)}
                              aria-label="Remove item"
                            />
                          )}
                        </Flex>

                        {/* 1. Cascading Selection Grid */}
                        <Grid
                          templateColumns={{
                            base: "1fr",
                            md: "repeat(4, 1fr)",
                          }}
                          gap="10px"
                          mb="12px"
                        >
                          {/* 1. Category */}
                          <GridItem>
                            <FormControl isRequired>
                              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="2px">
                                1. Item Category
                              </FormLabel>
                              <Select
                                placeholder="-- Category --"
                                value={row.category_id}
                                onChange={(e) =>
                                  handleRowCategoryChange(index, e.target.value)
                                }
                                sx={inputStyles}
                                h="32px"
                              >
                                {categories.map((c) => (
                                  <option key={c.category_id} value={c.category_id}>
                                    {c.category_name}
                                  </option>
                                ))}
                              </Select>
                            </FormControl>
                          </GridItem>

                          {/* 2. Subcategory */}
                          <GridItem>
                            <FormControl>
                              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="2px">
                                2. Subcategory (Optional)
                              </FormLabel>
                              <Select
                                placeholder={
                                  !row.category_id
                                    ? "Select Category First"
                                    : rowSubcategories.length === 0
                                    ? "No Subcategories"
                                    : "-- Subcategory --"
                                }
                                value={row.subcategory_id}
                                isDisabled={!row.category_id}
                                onChange={(e) =>
                                  handleRowSubcategoryChange(index, e.target.value)
                                }
                                sx={inputStyles}
                                h="32px"
                              >
                                {rowSubcategories.map((sc) => (
                                  <option key={sc.subcategory_id} value={sc.subcategory_id}>
                                    {sc.subcategory_name}
                                  </option>
                                ))}
                              </Select>
                            </FormControl>
                          </GridItem>

                          {/* 3. Item Master */}
                          <GridItem>
                            <FormControl isRequired>
                              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="2px">
                                3. Item Master
                              </FormLabel>
                              <Select
                                placeholder={
                                  !row.category_id
                                    ? "Select Category First"
                                    : rowItems.length === 0
                                    ? "No Items Found"
                                    : "-- Item Master --"
                                }
                                value={row.item_id}
                                isDisabled={!row.category_id || rowItems.length === 0}
                                onChange={(e) =>
                                  handleRowItemChange(index, e.target.value)
                                }
                                sx={inputStyles}
                                h="32px"
                              >
                                {rowItems.map((it) => (
                                  <option key={it.item_id} value={it.item_id}>
                                    {it.item_name} ({it.item_code})
                                  </option>
                                ))}
                              </Select>
                            </FormControl>
                          </GridItem>

                          {/* 4. Item Variant */}
                          <GridItem>
                            <FormControl isRequired>
                              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="2px">
                                4. Item Variant
                              </FormLabel>
                              <Select
                                placeholder={
                                  !row.item_id
                                    ? "Select Item Master First"
                                    : rowVariants.length === 0
                                    ? "No Variants Available"
                                    : "-- Select Variant --"
                                }
                                value={row.item_varient_id}
                                isDisabled={!row.item_id || rowVariants.length === 0}
                                onChange={(e) =>
                                  handleRowVariantChange(index, e.target.value)
                                }
                                sx={inputStyles}
                                h="32px"
                              >
                                {rowVariants.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.varient_name} (Pack: {v.pack_size} units)
                                  </option>
                                ))}
                              </Select>
                            </FormControl>
                          </GridItem>
                        </Grid>

                        {/* 2. Batch, Expiry, Pack Quantity & LIVE Stock Calculation */}
                        <Grid
                          templateColumns={{
                            base: "1fr",
                            md: "repeat(4, 1fr)",
                          }}
                          gap="10px"
                          p="10px"
                          bg="white"
                          border="1px solid #E5E5E5"
                          borderRadius="6px"
                          mb="10px"
                          alignItems="center"
                        >
                          {/* Batch No */}
                          <GridItem>
                            <FormControl isRequired>
                              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="2px">
                                Batch Number
                              </FormLabel>
                              <Input
                                placeholder="e.g. BATCH-2026-X"
                                value={row.batch_no}
                                onChange={(e) =>
                                  handleItemFieldChange(index, "batch_no", e.target.value)
                                }
                                fontFamily="mono"
                                sx={inputStyles}
                                h="32px"
                              />
                            </FormControl>
                          </GridItem>

                          {/* Expiry Date */}
                          <GridItem>
                            <FormControl>
                              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="2px">
                                Expiry Date
                              </FormLabel>
                              <Input
                                type="date"
                                value={row.expiry_date}
                                onChange={(e) =>
                                  handleItemFieldChange(index, "expiry_date", e.target.value)
                                }
                                sx={inputStyles}
                                h="32px"
                              />
                            </FormControl>
                          </GridItem>

                          {/* Pack Quantity Received */}
                          <GridItem>
                            <FormControl isRequired>
                              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="2px">
                                Pack Quantity Received
                              </FormLabel>
                              <NumberInput
                                min={1}
                                value={row.quantity}
                                onChange={(valString) =>
                                  handleItemFieldChange(
                                    index,
                                    "quantity",
                                    parseInt(valString, 10) || 1
                                  )
                                }
                                sx={inputStyles}
                                h="32px"
                              >
                                <NumberInputField h="32px" fontSize="13px" />
                                <NumberInputStepper>
                                  <NumberIncrementStepper />
                                  <NumberDecrementStepper />
                                </NumberInputStepper>
                              </NumberInput>
                            </FormControl>
                          </GridItem>

                          {/* Calculated Total Stock Units Banner */}
                          <GridItem>
                            <Box
                              p="8px 10px"
                              bg="#f0fdf4"
                              border="1px solid #bbf7d0"
                              borderRadius="6px"
                              textAlign="center"
                            >
                              <Text fontSize="13px" color="var(--hxp-green-ink)" fontWeight="600">
                                Stock Calculation
                              </Text>
                              <Text fontSize="13px" fontWeight="700" color="#15803d">
                                {packQty} packs × {packSize} units
                              </Text>
                              <Badge
                                bg="#16a34a"
                                color="white"
                                fontSize="13px"
                                borderRadius="full"
                                px="8px"
                                py="1px"
                                mt="2px"
                              >
                                = {computedStockUnits} Units in Stock
                              </Badge>
                            </Box>
                          </GridItem>
                        </Grid>

                        {/* 2b. Item Pricing & Selling Item Configuration */}
                        <Box
                          p="12px"
                          bg="#F1F1F1"
                          border="1px solid #E5E5E5"
                          borderRadius="6px"
                          mt="10px"
                        >
                          <Grid
                            templateColumns={{
                              base: "1fr",
                              md: "repeat(3, 1fr)",
                            }}
                            gap="12px"
                            alignItems="center"
                          >
                            {/* Unit Purchase Price */}
                            <GridItem>
                              <FormControl
                                isRequired
                                isInvalid={
                                  !!(
                                    formErrors.itemRows &&
                                    formErrors.itemRows[index]?.unit_price
                                  )
                                }
                              >
                                <FormLabel
                                  fontSize="13px"
                                  fontWeight="600"
                                  color="#5f6b7a"
                                  mb="2px"
                                >
                                  Unit Purchase Price (₹)
                                </FormLabel>
                                <Input
                                  type="number"
                                  min={0}
                                  placeholder="e.g. 150"
                                  value={row.unit_price}
                                  onChange={(e) =>
                                    handleItemFieldChange(
                                      index,
                                      "unit_price",
                                      e.target.value
                                    )
                                  }
                                  sx={inputStyles}
                                  h="32px"
                                />
                                {formErrors.itemRows &&
                                  formErrors.itemRows[index]?.unit_price && (
                                    <Text fontSize="13px" color="var(--hx-danger)" mt="2px">
                                      {formErrors.itemRows[index].unit_price}
                                    </Text>
                                  )}
                              </FormControl>
                            </GridItem>

                            {/* Is this a Selling Item Checkbox */}
                            <GridItem>
                              <FormControl pt="14px">
                                <Checkbox
                                  isChecked={row.is_selling_item}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    handleItemFieldChange(
                                      index,
                                      "is_selling_item",
                                      checked
                                    );
                                    if (!checked) {
                                      handleItemFieldChange(
                                        index,
                                        "selling_price",
                                        ""
                                      );
                                    }
                                  }}
                                  colorScheme="blue"
                                  size="md"
                                >
                                  <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">
                                    Is this a Selling Item?
                                  </Text>
                                </Checkbox>
                                <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                                  Check if sold to patients / customers
                                </Text>
                              </FormControl>
                            </GridItem>

                            {/* Selling Price - ONLY ASK IF SELLING ITEM */}
                            <GridItem>
                              {row.is_selling_item ? (
                                <FormControl
                                  isRequired
                                  isInvalid={
                                    !!(
                                      formErrors.itemRows &&
                                      formErrors.itemRows[index]?.selling_price
                                    )
                                  }
                                >
                                  <FormLabel
                                    fontSize="13px"
                                    fontWeight="600"
                                    color="#1e40af"
                                    mb="2px"
                                  >
                                    Selling Price (₹)
                                  </FormLabel>
                                  <Input
                                    type="number"
                                    min={1}
                                    placeholder="e.g. 200"
                                    value={row.selling_price}
                                    onChange={(e) =>
                                      handleItemFieldChange(
                                        index,
                                        "selling_price",
                                        e.target.value
                                      )
                                    }
                                    borderColor="#93c5fd"
                                    _focus={{ borderColor: "#2563eb", boxShadow: "0 0 0 1px #2563eb" }}
                                    sx={inputStyles}
                                    h="32px"
                                  />
                                  {formErrors.itemRows &&
                                    formErrors.itemRows[index]?.selling_price && (
                                      <Text fontSize="13px" color="var(--hx-danger)" mt="2px">
                                        {formErrors.itemRows[index].selling_price}
                                      </Text>
                                    )}
                                </FormControl>
                              ) : (
                                <Box
                                  p="6px 10px"
                                  bg="#f1f5f9"
                                  borderRadius="6px"
                                  border="1px dashed #cbd5e1"
                                >
                                  <Text fontSize="13px" color="var(--hx-muted)" fontStyle="italic">
                                    Internal consumption (No selling price)
                                  </Text>
                                </Box>
                              )}
                            </GridItem>
                          </Grid>
                        </Box>

                        {/* 3. Specifications Section for this Variant */}
                        {row.item_varient_id && (
                          <Box
                            p="10px 12px"
                            bg={row.hasExistingSpecs ? "#F0EEFE" : "#fffbeb"}
                            border={
                              row.hasExistingSpecs
                                ? "1px solid #bfdbfe"
                                : "1px solid #fef3c7"
                            }
                            borderRadius="6px"
                          >
                            {row.hasExistingSpecs ? (
                              /* Specifications Already Exist */
                              <Box>
                                <Flex align="center" gap="6px" mb="6px">
                                  <Icon as={FaCheckCircle} color="var(--hx-accent)" fontSize="13px" />
                                  <Text fontSize="13px" fontWeight="600" color="var(--hx-accent-ink)">
                                    Variant Specifications Configured:
                                  </Text>
                                </Flex>
                                <Flex wrap="wrap" gap="6px">
                                  {row.existingSpecs.map((sp) => (
                                    <Tag
                                      key={sp.id}
                                      size="sm"
                                      bg="white"
                                      border="1px solid #dbeafe"
                                      color="#1e3a8a"
                                      fontSize="13px"
                                    >
                                      <Text as="span" fontWeight="600" mr="4px">
                                        {sp.parameter_name}:
                                      </Text>
                                      {sp.value} {sp.parameter_unit || ""}
                                    </Tag>
                                  ))}
                                </Flex>
                              </Box>
                            ) : (
                              /* No Specifications Exist -> Select Template & Enter Values */
                              <Box>
                                <Flex align="center" justify="space-between" wrap="wrap" gap="8px" mb="8px">
                                  <Flex align="center" gap="6px">
                                    <Icon as={FaExclamationTriangle} color="var(--hx-warning-ink)" fontSize="13px" />
                                    <Text fontSize="13px" fontWeight="600" color="var(--hx-warning-ink)">
                                      No specifications configured for this variant. Assign a template:
                                    </Text>
                                  </Flex>

                                  <Select
                                    size="xs"
                                    w="220px"
                                    placeholder="-- Select Specs Template --"
                                    value={row.template_id}
                                    onChange={(e) =>
                                      handleRowTemplateChange(index, e.target.value)
                                    }
                                    bg="white"
                                    borderColor="#fde68a"
                                    fontSize="13px"
                                    h="26px"
                                  >
                                    {templates.map((t) => (
                                      <option key={t.id} value={t.id}>
                                        {t.template_name}
                                      </option>
                                    ))}
                                  </Select>
                                </Flex>

                                {/* Render Parameter Fields if template selected */}
                                {row.templateFields && row.templateFields.length > 0 && (
                                  <Box pt="6px" borderTop="1px dashed #fde68a">
                                    <Text fontSize="13px" fontWeight="600" color="#78350f" mb="6px">
                                      Enter Parameter Values for this Variant:
                                    </Text>
                                    <Grid
                                      templateColumns={{
                                        base: "1fr",
                                        md: "repeat(3, 1fr)",
                                      }}
                                      gap="8px"
                                    >
                                      {row.templateFields.map((tf) => (
                                        <GridItem key={tf.id || tf.parameter_id}>
                                          <FormControl>
                                            <FormLabel
                                              fontSize="13px"
                                              fontWeight="600"
                                              color="#92400e"
                                              mb="2px"
                                            >
                                              {tf.parameter_name}{" "}
                                              {tf.parameter_unit ? `(${tf.parameter_unit})` : ""}
                                            </FormLabel>
                                            <Input
                                              size="xs"
                                              h="26px"
                                              bg="white"
                                              placeholder={`e.g. Value`}
                                              value={row.specValues[tf.parameter_id] || ""}
                                              onChange={(e) =>
                                                handleRowSpecValueChange(
                                                  index,
                                                  tf.parameter_id,
                                                  e.target.value
                                                )
                                              }
                                              fontSize="13px"
                                            />
                                          </FormControl>
                                        </GridItem>
                                      ))}
                                    </Grid>
                                  </Box>
                                )}
                              </Box>
                            )}
                          </Box>
                        )}
                      </Box>
                    );
                  })}
                </VStack>
              </Box>
            </VStack>
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="14px"
            borderTop="1px solid #EFEFEF"
            justify="space-between"
            align="center"
            bg="#fafbfc"
            flexShrink={0}
          >
            <HStack spacing="12px">
              <Text fontSize="13px" color="var(--hx-muted)">
                Total Line Items:{" "}
                <Text as="span" fontWeight="600" color="#161616">
                  {formData.items.length}
                </Text>
              </Text>
              <Text fontSize="13px" color="var(--hx-line)">•</Text>
              <Text fontSize="13px" color="var(--hx-muted)">
                Total Units to Add to Stock:{" "}
                <Badge bg="#16a34a" color="white" borderRadius="full" px="6px">
                  {formData.items.reduce((sum, it) => {
                    const q = parseInt(it.quantity, 10) || 0;
                    const p = parseInt(it.pack_size, 10) || 1;
                    return sum + q * p;
                  }, 0)}{" "}
                  units
                </Badge>
              </Text>
            </HStack>

            <HStack spacing="10px">
              <Button
                variant="outline"
                size="sm"
                h="32px"
                px="16px"
                borderRadius="6px"
                fontSize="13px"
                onClick={createModal.onClose}
              >
                Cancel
              </Button>
              <Button
                bg="#111111"
                color="white"
                size="sm"
                h="32px"
                px="18px"
                borderRadius="6px"
                fontSize="13px"
                fontWeight="500"
                _hover={{ bg: "#262629" }}
                isLoading={isSubmitting}
                loadingText="Creating GRN…"
                onClick={handleSaveGRN}
              >
                Complete & Post GRN
              </Button>
            </HStack>
          </Flex>
        </ModalContent>
      </Modal>

      {/* ──────────────────────────────────────────────────────────
          2. VIEW COMPLETE GRN DETAILS MODAL
      ────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={viewModal.isOpen}
        onClose={viewModal.onClose}
        isCentered
        size="4xl"
      >
        <ModalOverlay bg="rgba(0,0,0,0.3)" />
        <ModalContent
          bg="white"
          borderRadius="12px"
          boxShadow="0 16px 48px rgba(0,0,0,0.18)"
          border="1px solid #EFEFEF"
          maxW="900px"
          w="calc(100% - 48px)"
          maxH="calc(100vh - 80px)"
          my="auto"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            px="24px"
            py="16px"
            borderBottom="1px solid #EFEFEF"
            align="center"
            gap="14px"
            bg="#F1F1F1"
          >
            <Avatar
              size="sm"
              bg="#0284c7"
              color="white"
              icon={<FaBoxes fontSize="13px" />}
            />
            <Box flex="1" minW="0">
              <HStack spacing="8px">
                <Text fontSize="16px" fontWeight="600" color="#161616">
                  GRN Details: {selectedGRN?.id}
                </Text>
                <Tag size="sm" bg="#e0f2fe" color="#0369a1" fontFamily="mono">
                  {selectedGRN?.invoice_number}
                </Tag>
              </HStack>
              <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                Vendor: {selectedGRN?.vendor_name}, Store:{" "}
                {selectedGRN?.store?.store_name || selectedGRN?.destination_store_name || "Assigned Store"}
              </Text>
            </Box>
            <ModalCloseButton position="static" size="sm" color="#6B6B75" />
          </Flex>

          {/* Body */}
          <Box
            px="24px"
            py="20px"
            overflowY="auto"
            maxH="calc(100vh - 200px)"
          >
            {isLoadingDetails ? (
              <Flex justify="center" align="center" h="200px">
                <Text fontSize="13px" color="var(--hx-muted)">
                  Loading complete GRN details…
                </Text>
              </Flex>
            ) : selectedGRN ? (
              <VStack spacing="18px" align="stretch">
                {/* Header Summary Cards */}
                <Grid
                  templateColumns={{
                    base: "1fr",
                    md: "repeat(3, 1fr)",
                  }}
                  gap="12px"
                  p="14px"
                  bg="#F1F1F1"
                  border="1px solid #E5E5E5"
                  borderRadius="8px"
                >
                  <Box>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      Vendor
                    </Text>
                    <Text fontSize="13px" fontWeight="600" color="#161616">
                      {selectedGRN.vendor_name}
                    </Text>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      {selectedGRN.company_name || selectedGRN.vendor_code}
                    </Text>
                  </Box>

                  <Box>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      Destination Store
                    </Text>
                    <Text fontSize="13px" fontWeight="600" color="#16a34a">
                      {selectedGRN.store?.store_name || selectedGRN.destination_store_name || "Main Store"}
                    </Text>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      Type: {selectedGRN.store?.store_type || "Inventory"}
                    </Text>
                  </Box>

                  <Box>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      Invoice & Date
                    </Text>
                    <Text fontSize="13px" fontWeight="600" color="#161616" fontFamily="mono">
                      {selectedGRN.invoice_number}
                    </Text>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      GRN Date: {formatDate(selectedGRN.grn_date)}
                    </Text>
                    {selectedGRN.invoice && (
                      <Button
                        as="a"
                        href={getFileUrl(selectedGRN.invoice)}
                        target="_blank"
                        rel="noreferrer"
                        size="xs"
                        leftIcon={<Icon as={FaFilePdf} />}
                        colorScheme="blue"
                        variant="outline"
                        mt="6px"
                      >
                        View Invoice Document
                      </Button>
                    )}
                  </Box>
                </Grid>

                {/* Items Table */}
                <Box>
                  <Text
                    fontSize="13px"
                    fontWeight="600"
                    color="#161616"


                    mb="8px"
                  >
                    Items Received & Stock Allocation
                  </Text>

                  <Box
                    border="1px solid #EFEFEF"
                    borderRadius="8px"
                    overflow="hidden"
                  >
                    <Table variant="simple" size="sm">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th fontSize="13px" color="var(--hx-muted)">
                            Item & Variant
                          </Th>
                          <Th fontSize="13px" color="var(--hx-muted)">
                            Batch & Expiry
                          </Th>
                          <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                            Pack Qty
                          </Th>
                          <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                            Pack Size
                          </Th>
                          <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                            Stock Units
                          </Th>
                          <Th fontSize="13px" color="var(--hx-muted)" textAlign="right">
                            Unit Price
                          </Th>
                          <Th fontSize="13px" color="var(--hx-muted)" textAlign="center">
                            Selling Item?
                          </Th>
                          <Th fontSize="13px" color="var(--hx-muted)" textAlign="right">
                            Selling Price
                          </Th>
                          <Th fontSize="13px" color="var(--hx-muted)" textAlign="right">
                            Total Cost
                          </Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {selectedGRN.items && selectedGRN.items.length > 0 ? (
                          selectedGRN.items.map((it) => (
                            <Tr key={it.id} borderBottom="1px solid #f0f2f5">
                              {/* Item & Variant */}
                              <Td py="10px">
                                <Box>
                                  <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                                    {it.item_name}
                                  </Text>
                                  <Text fontSize="13px" color="var(--hx-ink-2)" fontWeight="500">
                                    Variant: {it.varient_name} ({it.varient_code || it.sku_code})
                                  </Text>
                                  {/* Specifications preview */}
                                  {it.specifications && it.specifications.length > 0 && (
                                    <HStack spacing="4px" mt="4px" wrap="wrap">
                                      {it.specifications.map((sp) => (
                                        <Tag
                                          key={sp.id}
                                          size="xs"
                                          bg="#f1f5f9"
                                          color="#334155"
                                          fontSize="13px"
                                        >
                                          {sp.parameter_name}: {sp.value}{" "}
                                          {sp.parameter_unit || ""}
                                        </Tag>
                                      ))}
                                    </HStack>
                                  )}
                                </Box>
                              </Td>

                              {/* Batch & Expiry */}
                              <Td py="10px">
                                <Box>
                                  <Text fontSize="13px" fontWeight="600" fontFamily="mono" color="var(--hx-ink)">
                                    {it.batch_no}
                                  </Text>
                                  <Text fontSize="13px" color="var(--hx-muted)">
                                    Exp: {formatDate(it.expiry_date)}
                                  </Text>
                                </Box>
                              </Td>

                              {/* Pack Quantity */}
                              <Td py="10px" textAlign="center">
                                <Badge bg="var(--hx-surface-2)" color="var(--hx-ink-2)" fontSize="13px">
                                  {it.pack_quantity || it.quantity} packs
                                </Badge>
                              </Td>

                              {/* Pack Size */}
                              <Td py="10px" textAlign="center">
                                <Text fontSize="13px" color="var(--hx-muted)">
                                  {it.pack_size} units/pack
                                </Text>
                              </Td>

                              {/* Total Units in Stock */}
                              <Td py="10px" textAlign="center">
                                <Badge
                                  bg="#f0fdf4"
                                  color="#16a34a"
                                  border="1px solid #bbf7d0"
                                  fontSize="13px"
                                  fontWeight="700"
                                  px="8px"
                                  py="2px"
                                  borderRadius="full"
                                >
                                  {it.total_stock_units ||
                                    (it.quantity || 1) * (it.pack_size || 1)}{" "}
                                  units
                                </Badge>
                              </Td>

                              {/* Unit Price */}
                              <Td py="10px" textAlign="right">
                                <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">
                                  ₹{Number(it.unit_price || 0).toLocaleString()}
                                </Text>
                              </Td>

                              {/* Selling Item? */}
                              <Td py="10px" textAlign="center">
                                {it.is_selling_item ? (
                                  <Badge bg="var(--hx-accent-soft)" color="var(--hx-accent-ink)" fontSize="13px">
                                    Yes (Selling)
                                  </Badge>
                                ) : (
                                  <Badge bg="var(--hx-surface-2)" color="var(--hx-muted)" fontSize="13px">
                                    No (Internal)
                                  </Badge>
                                )}
                              </Td>

                              {/* Selling Price */}
                              <Td py="10px" textAlign="right">
                                {it.is_selling_item && it.selling_price ? (
                                  <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                                    ₹{Number(it.selling_price).toLocaleString()}
                                  </Text>
                                ) : (
                                  <Text fontSize="13px" color="var(--hx-muted)">
                                    —
                                  </Text>
                                )}
                              </Td>

                              {/* Total Cost */}
                              <Td py="10px" textAlign="right">
                                <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">
                                  ₹{Number(
                                    it.total_item_cost ||
                                      (it.pack_quantity || it.quantity || 1) *
                                        (it.unit_price || 0)
                                  ).toLocaleString()}
                                </Text>
                              </Td>
                            </Tr>
                          ))
                        ) : (
                          <Tr>
                            <Td colSpan={9} textAlign="center" py="16px" color="var(--hx-muted)" fontSize="13px">
                              No items recorded for this GRN.
                            </Td>
                          </Tr>
                        )}
                      </Tbody>
                    </Table>
                  </Box>
                </Box>
              </VStack>
            ) : null}
          </Box>

          {/* Footer */}
          <Flex
            px="24px"
            py="12px"
            borderTop="1px solid #EFEFEF"
            justify="flex-end"
            bg="#fafbfc"
          >
            <Button
              size="sm"
              h="32px"
              px="18px"
              borderRadius="6px"
              fontSize="13px"
              onClick={viewModal.onClose}
            >
              Close
            </Button>
          </Flex>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default GoodsReceiptNotePage;
