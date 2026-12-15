import { API_ORIGIN } from '../../utils/apiOrigin';
import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Button,
  Flex,
  HStack,
  Text,
  Box,
  Spinner,
  useToast,
  Badge,
} from '@chakra-ui/react';
import { FiPrinter, FiX, FiCheckCircle, FiSliders } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import DocumentPrintRenderer from './DocumentPrintRenderer';

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;

const DocumentPrintModal = ({
  isOpen = false,
  onClose = () => {},
  documentType = 'lab_report', // 'lab_report' | 'prescription' | 'bill_receipt' | 'discharge_summary'
  data = {},
  title = null,
}) => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [template, setTemplate] = useState({});
  const [customElements, setCustomElements] = useState([]);
  const printRef = useRef();

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `${documentType.toUpperCase()}-${data.report_id || data.invoice_number || data.prescription_id || 'Doc'}`,
    pageStyle: `
      @page {
        size: ${template.page_size || 'A4'} ${template.page_orientation || 'portrait'};
        margin: 0;
      }
      @media print {
        body {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .canva-draggable-item {
          border: none !important;
          box-shadow: none !important;
        }
      }
    `,
  });

  useEffect(() => {
    if (isOpen) {
      fetchHospitalTemplate();
    }
  }, [isOpen, documentType, hospitalId]);

  const fetchHospitalTemplate = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const res = await axios.get(
        `${BaseUrl}/customization/print-templates/${documentType}?hospital_id=${hospitalId}`,
        { headers }
      );

      if (res.data.success) {
        const tpl = res.data.data;
        setTemplate(tpl);
        setCustomElements(Array.isArray(tpl.custom_elements) ? tpl.custom_elements : []);
      }
    } catch (error) {
      console.error(`Error loading ${documentType} template:`, error);
      // Fallback to default empty template if network error
      setTemplate({});
    } finally {
      setLoading(false);
    }
  };

  const getModalHeading = () => {
    if (title) return title;
    if (documentType === 'lab_report') return 'Print Lab Report';
    if (documentType === 'prescription') return 'Print Prescription Record';
    if (documentType === 'bill_receipt') return 'Print Tax Invoice / Receipt';
    if (documentType === 'discharge_summary') return 'Print Inpatient Discharge Summary';
    return 'Print Document';
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="6xl" scrollBehavior="inside">
      <ModalOverlay bg="rgba(0,0,0,0.3)" />
      <ModalContent borderRadius="xl" border="1px solid #cbd5e1" overflow="hidden" maxW="1100px">
        {/* Header */}
        <ModalHeader bg="white" borderBottom="1px solid #E5E5E5" py={3} px={5}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
            <HStack spacing={2.5}>
              <Badge colorScheme="blue" fontSize="11px" px={2} py={0.5} borderRadius="md">
                CUSTOM FORMAT
              </Badge>
              <Text fontSize="15px" fontWeight="bold" color="gray.800">
                {getModalHeading()}
              </Text>
            </HStack>

            <HStack spacing={2} className="no-print">
              <Button
                leftIcon={<FiSliders />}
                variant="outline"
                size="sm"
                borderColor="#cbd5e1"
                color="#475569"
                _hover={{ bg: "#f1f5f9", borderColor: "#111111", color: "#111111" }}
                onClick={() => {
                  onClose();
                  navigate(`/customization/${documentType.replace('_', '-')}`);
                }}
              >
                Customize Template
              </Button>
              <Button
                leftIcon={<FiPrinter />}
                colorScheme="teal"
                size="sm"
                onClick={handlePrint}
                isDisabled={loading}
              >
                Print Document
              </Button>
              <Button
                leftIcon={<FiX />}
                variant="ghost"
                size="sm"
                onClick={onClose}
              >
                Close
              </Button>
            </HStack>
          </Flex>
        </ModalHeader>

        {/* Body */}
        <ModalBody p={{ base: 3, md: 6 }} bg="#E5E5E5" display="flex" justifyContent="center">
          {loading ? (
            <Flex justify="center" align="center" minH="350px" w="100%">
              <Spinner size="xl" color="blue.500" />
            </Flex>
          ) : (
            <Box
              bg="transparent"
              display="flex"
              justifyContent="center"
              w="100%"
              overflowX="auto"
              py={2}
            >
              <DocumentPrintRenderer
                ref={printRef}
                documentType={documentType}
                template={template}
                data={data}
                isPrintView={true}
                customElements={customElements}
              />
            </Box>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default DocumentPrintModal;
