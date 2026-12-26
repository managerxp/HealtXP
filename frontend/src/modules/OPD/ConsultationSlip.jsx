import { API_ORIGIN } from '../../utils/apiOrigin';
import { recordedVitals } from "./vitalsFields";
import React, { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  HStack,
  Flex,
  Spinner,
} from '@chakra-ui/react';
import { Printer, X } from 'lucide-react';
import { useReactToPrint } from 'react-to-print';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import DocumentPrintRenderer from '../Customization/DocumentPrintRenderer';

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;

const ConsultationSlip = ({ visitData, prescriptionData, specialtySections = [], onClose }) => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const printRef = useRef();

  const [loading, setLoading] = useState(true);
  const [template, setTemplate] = useState({});
  const [customElements, setCustomElements] = useState([]);

  // Name and signature of whoever wrote the prescription, never of whoever is printing it.
  const [prescriber, setPrescriber] = useState(null); // null while loading
  const rxId = prescriptionData?.prescription_id;

  useEffect(() => {
    if (!rxId || String(rxId).startsWith('RX-')) { setPrescriber({}); return; } // not saved yet
    setPrescriber(null);
    const token = localStorage.getItem('token');
    axios
      .get(`${BaseUrl}/prescriptions/${rxId}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((res) => setPrescriber(res.data.data || {}))
      .catch((error) => { console.error('Error fetching prescriber:', error); setPrescriber({}); });
  }, [rxId]);

  const handleClose = () => {
    if (onClose) {
      onClose();
    }
    navigate('/opd-consultation');
  };

  useEffect(() => {
    fetchPrescriptionTemplate();
  }, [hospitalId]);

  const fetchPrescriptionTemplate = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const res = await axios.get(
        `${BaseUrl}/customization/print-templates/prescription?hospital_id=${hospitalId}`,
        { headers }
      );

      if (res.data.success) {
        const tpl = res.data.data;
        setTemplate(tpl);
        setCustomElements(Array.isArray(tpl.custom_elements) ? tpl.custom_elements : []);
      }
    } catch (error) {
      console.error('Error fetching prescription print template:', error);
      setTemplate({});
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Prescription-${visitData?.visit_id || 'Doc'}`,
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

  // Extract patient & clinical data
  const doctorName = prescriber?.prescriber_name || '';
  const doctorSpecialization = prescriber?.prescriber_specialization || '';
  const doctorSignature = prescriber?.prescriber_signature || '';

  const patientName = visitData?.patient_name || `${visitData?.first_name || ''} ${visitData?.last_name || ''}`.trim() || 'N/A';
  const age = visitData?.age || 'N/A';
  const gender = visitData?.gender || 'N/A';
  const bloodGroup = visitData?.blood_group || 'N/A';
  const umrNo = visitData?.umr_no || 'N/A';
  const visitId = visitData?.visit_id || 'N/A';

  const prescriptionId = prescriptionData?.prescription_id || `RX-${visitId}`;
  const prescriptionDate = prescriptionData?.prescription_date || prescriptionData?.created_at || new Date();

  const chiefComplaint = visitData?.cheif_complaint || 'N/A';

  let icdCodesList = [];
  if (visitData?.icd_codes) {
    if (Array.isArray(visitData.icd_codes)) icdCodesList = visitData.icd_codes;
    else if (typeof visitData.icd_codes === 'string') {
      try { icdCodesList = JSON.parse(visitData.icd_codes); } catch { icdCodesList = []; }
    }
  }
  const icdText = icdCodesList.length > 0 
    ? icdCodesList.map(c => `[${c.icd_code}] ${c.condition_name}`).join(', ')
    : (visitData?.icd_code || '');

  const rawDiagnosis = visitData?.diagnosis || visitData?.pre_diagnosis || prescriptionData?.diagnosis || '';
  const diagnosis = [icdText ? `ICD-11: ${icdText}` : '', rawDiagnosis].filter(Boolean).join(' | ') || 'N/A';
  const latestVitals = visitData?.latest_vitals;
  const shown = Object.fromEntries(recordedVitals(latestVitals).map((r) => [r.id, r]));

  const rawMeds = Array.isArray(prescriptionData?.medicine)
    ? prescriptionData.medicine
    : (typeof prescriptionData?.medicine === 'string' ? JSON.parse(prescriptionData.medicine || '[]') : []);

  const medicines = rawMeds.map((med) => ({
    name: med.name || med.drug_name || med.medicine_name || 'Medicine',
    dosage: med.dosage || med.dose || '-',
    // shown exactly as the doctor entered it; never filled in with a guess
    schedule: med.schedule || med.frequency || med.timing || '-',
    duration: /^\d+$/.test(String(med.duration || '')) ? med.duration + ' Days' : (med.duration || '-'),
    instructions: [med.food_timing, med.instructions || med.instruction || med.advice].filter(Boolean).join('. ') || '-',
  }));

  const diet = Array.isArray(prescriptionData?.preferred_diet)
    ? prescriptionData.preferred_diet.join(', ')
    : (typeof prescriptionData?.preferred_diet === 'string' ? prescriptionData.preferred_diet : '');

  const exercise = Array.isArray(prescriptionData?.preferred_excersise)
    ? prescriptionData.preferred_excersise.join(', ')
    : (typeof prescriptionData?.preferred_excersise === 'string' ? prescriptionData.preferred_excersise : '');

  const rawInvestigations = Array.isArray(prescriptionData?.investigations)
    ? prescriptionData.investigations
    : (typeof prescriptionData?.investigations === 'string' ? JSON.parse(prescriptionData.investigations || '[]') : []);

  const investigations = rawInvestigations
    .map((inv) => {
      if (typeof inv === 'string') {
        const name = inv.trim();
        return name ? { test_name: name, department: 'Diagnostics', instructions: 'Routine' } : null;
      }
      const testName = (inv.test_name || inv.order_name || inv.investigation_name || inv.name || '').trim();
      if (!testName) return null;
      return {
        test_name: testName,
        department: inv.order_type || inv.department || inv.category || inv.sample_type || 'Diagnostics',
        instructions: inv.instructions || inv.notes || inv.remark || 'Routine',
      };
    })
    .filter(Boolean);

  const instructions = prescriptionData?.instructions || '';

  const formatDate = (date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formattedPrintData = {
    prescription_id: String(prescriptionId),
    prescription_date: formatDate(prescriptionDate),
    visit_id: String(visitId),
    patient: {
      patient_name: patientName,
      umr_no: umrNo,
      age: age,
      gender: gender,
      blood_group: bloodGroup,
    },
    doctor: {
      name: doctorName,
      department: doctorSpecialization,
      signature_url: doctorSignature,
    },
    specialty_sections: specialtySections,
    chief_complaints: chiefComplaint !== 'N/A' ? chiefComplaint : '',
    diagnosis: diagnosis !== 'N/A' ? diagnosis : '',
    vitals: {
      blood_pressure: shown.bp ? `${shown.bp.value} mmHg` : (visitData?.blood_pressure || ''),
      pulse_rate: shown.heart_rate ? `${shown.heart_rate.value} bpm` : (visitData?.pulse_rate || ''),
      sp_o2: shown.spo2 ? `${shown.spo2.value}%` : (visitData?.sp_o2 || ''),
      temperature: latestVitals?.temperature ? `${latestVitals.temperature}°F` : (visitData?.temperature || ''),
      weight: latestVitals?.weight ? `${latestVitals.weight} kg` : (visitData?.weight || ''),
    },
    investigations: investigations,
    medicines: medicines,
    diet_advice: diet,
    general_advice: instructions || exercise,
    next_visit: prescriptionData?.next_visit || prescriptionData?.follow_up_date || '',
    signature_url: doctorSignature,
  };

  return (
    <Box bg="gray.100" minH="100vh" p={6}>
      {/* Top Action Bar */}
      <Flex justify="flex-end" mb={4} className="no-print">
        <HStack spacing={4}>
          <Button
            leftIcon={<Printer size={16} />}
            colorScheme="teal"
            size="sm"
            onClick={handlePrint}
            isDisabled={loading || !prescriber}
          >
            Print Prescription
          </Button>
          <Button
            leftIcon={<X size={16} />}
            variant="outline"
            size="sm"
            onClick={handleClose}
          >
            Close
          </Button>
        </HStack>
      </Flex>

      {/* Printable Area with Hospital Customized Template */}
      {loading ? (
        <Flex justify="center" align="center" minH="400px">
          <Spinner size="xl" color="blue.500" />
        </Flex>
      ) : (
        <Box display="flex" justifyContent="center">
          <DocumentPrintRenderer
            ref={printRef}
            documentType="prescription"
            template={template}
            data={formattedPrintData}
            isPrintView={true}
            customElements={customElements}
          />
        </Box>
      )}
    </Box>
  );
};

export default ConsultationSlip;