import PatientRecord, { VoiceRecorder } from "../../components/PatientRecord";
import VoiceType from "../../components/VoiceType";
import { parseMedicines } from "../../utils/voiceRx";
import React, { useState, useEffect } from "react";
import { recordedVitals } from "./vitalsFields";
import { useParams, useNavigate } from "react-router-dom";
import {
  Box, VStack, HStack, Text, Heading, Textarea, Input, Button, Select,
  FormControl, FormLabel, IconButton, Container, useToast, Flex,
  SimpleGrid, Icon, Tabs, TabList, TabPanels, Tab, TabPanel, Spinner,
  Grid, Collapse, Badge, Table, Thead, Tbody, Tr, Th, Td,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalFooter, ModalBody, ModalCloseButton,
  Tooltip
} from "@chakra-ui/react";
import {
  ChevronLeftIcon, ChevronDownIcon, ChevronUpIcon, CheckCircleIcon,
  DeleteIcon, EditIcon, AddIcon, CloseIcon
} from "@chakra-ui/icons";
import {
  FaFlask, FaNotesMedical, FaHeartbeat, FaPlus, FaTrash, FaPrint, FaPrescription, FaFileAlt, FaPills,
  FaStethoscope, FaTag, FaSearch, FaCopy, FaCheck
} from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import ConsultationSlip from "./ConsultationSlip";
import { PANELS, useSpecialtyContext } from "./SpecialtyPanels";
import FormsPanel from "./FormsPanel";
import { api } from "../../utils/api";

const BaseUrl = import.meta.env.VITE_API_URL;

const OPDStartExaminationPage = () => {
  const { visit_id } = useParams();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const navigate = useNavigate();
  const toast = useToast();
  const specialty = useSpecialtyContext(visit_id);
  const [slipSections, setSlipSections] = useState([]);
  const SpecialtyPanel = specialty?.active ? PANELS[specialty.active.key] : null;

  const [visitData, setVisitData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [isNurseNotesExpanded, setIsNurseNotesExpanded] = useState(true);

  const [medicalData, setMedicalData] = useState({
    pre_diagnosis: "",
    diagnosis: "",
    visit_status: "",
  });

  const [doctorNotes, setDoctorNotes] = useState([]);
  const [newDoctorNote, setNewDoctorNote] = useState("");
  const [editingNoteIndex, setEditingNoteIndex] = useState(null);

  const [prescriptionData, setPrescriptionData] = useState({
    examinations: "",
    investigations: [
      { order_type: "Lab Test", order_name: "", instructions: "" }
    ],
    medicine: [
      { drug_name: "", type: "Tablet", dosage: "", quantity: "", frequency: "", duration: "", food_timing: "" }
    ],
    preferred_diet: "",
    preferred_excersise: "",
    instructions: "",
    follow_up_date: ""
  });

  const [savedPrescription, setSavedPrescription] = useState(null);
  const [showConsultationSlip, setShowConsultationSlip] = useState(false);
  const [voice, setVoice] = useState(null); // spoken advice, sent with the prescription
  useEffect(() => { if (showConsultationSlip) api.get(`/consultation/${visit_id}/summary`).then((r) => setSlipSections(r.data.sections || [])).catch(() => setSlipSections([])); }, [showConsultationSlip, visit_id]);

  // ICD-11 states
  const [icdCategories, setIcdCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [categoryCodes, setCategoryCodes] = useState([]);
  const [selectedCodeId, setSelectedCodeId] = useState("");
  const [codeSearchTerm, setCodeSearchTerm] = useState("");
  const [selectedIcdCodes, setSelectedIcdCodes] = useState([]);
  const [loadingIcdCategories, setLoadingIcdCategories] = useState(false);
  const [loadingIcdCodes, setLoadingIcdCodes] = useState(false);
  const [isSavingDiagnosisOnly, setIsSavingDiagnosisOnly] = useState(false);

  // Custom/New ICD Code modal states
  const [isAddIcdModalOpen, setIsAddIcdModalOpen] = useState(false);
  const [newIcdForm, setNewIcdForm] = useState({
    icd_category: "",
    icd_code: "",
    condition_name: ""
  });
  const [isSubmittingNewIcd, setIsSubmittingNewIcd] = useState(false);

  useEffect(() => {
    fetchIcdCategories();
  }, []);

  const fetchIcdCategories = async () => {
    try {
      setLoadingIcdCategories(true);
      const token = localStorage.getItem("token");
      const res = await fetch(`${BaseUrl}/icd-master/categories`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setIcdCategories(data.data);
        }
      }
    } catch (err) {
      console.error("Error fetching ICD categories:", err);
    } finally {
      setLoadingIcdCategories(false);
    }
  };

  const handleCategoryChange = async (cat) => {
    setSelectedCategory(cat);
    setSelectedCodeId("");
    setCodeSearchTerm("");
    if (!cat) {
      setCategoryCodes([]);
      return;
    }
    try {
      setLoadingIcdCodes(true);
      const token = localStorage.getItem("token");
      const res = await fetch(`${BaseUrl}/icd-master/category/${encodeURIComponent(cat)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setCategoryCodes(data.data);
        }
      }
    } catch (err) {
      console.error("Error fetching ICD codes for category:", err);
      toast({ title: "Error", description: "Failed to load ICD codes for category", status: "error", duration: 2500, isClosable: true });
    } finally {
      setLoadingIcdCodes(false);
    }
  };

  const handleAddSelectedIcdCode = (codeObjToAdd = null) => {
    const codeObj = codeObjToAdd || categoryCodes.find(c => String(c.icd_id) === String(selectedCodeId));
    if (!codeObj) {
      toast({ title: "Select a Code", description: "Please select an ICD-11 code first", status: "warning", duration: 2000, isClosable: true });
      return;
    }
    if (selectedIcdCodes.some(c => c.icd_code === codeObj.icd_code)) {
      toast({ title: "Already Added", description: `ICD-11 Code ${codeObj.icd_code} is already added`, status: "info", duration: 2000, isClosable: true });
      return;
    }
    setSelectedIcdCodes(prev => [...prev, {
      icd_id: codeObj.icd_id,
      icd_code: codeObj.icd_code,
      condition_name: codeObj.condition_name,
      icd_category: codeObj.icd_category || selectedCategory || "General"
    }]);
    setSelectedCodeId("");
    toast({ title: "ICD-11 Code Added", description: `${codeObj.icd_code} - ${codeObj.condition_name}`, status: "success", duration: 2000, isClosable: true });
  };

  const handleRemoveIcdCode = (index) => {
    setSelectedIcdCodes(prev => prev.filter((_, i) => i !== index));
  };

  const handleAppendIcdToDiagnosis = (codeObj) => {
    const textToAppend = `[${codeObj.icd_code}] ${codeObj.condition_name}`;
    setMedicalData(prev => {
      const current = (prev.diagnosis || "").trim();
      if (!current) return { ...prev, diagnosis: textToAppend };
      if (current.includes(textToAppend)) return prev;
      return { ...prev, diagnosis: `${current}\n${textToAppend}` };
    });
    toast({ title: "Appended to Diagnosis", description: textToAppend, status: "success", duration: 2000, isClosable: true });
  };

  const handleAppendAllIcdToDiagnosis = () => {
    if (selectedIcdCodes.length === 0) return;
    const formattedList = selectedIcdCodes.map(c => `[${c.icd_code}] ${c.condition_name}`).join('\n');
    setMedicalData(prev => {
      const current = (prev.diagnosis || "").trim();
      if (!current) return { ...prev, diagnosis: formattedList };
      return { ...prev, diagnosis: `${current}\n${formattedList}` };
    });
    toast({ title: "All ICD Codes Appended", description: "Appended to Clinical Diagnosis notes", status: "success", duration: 2000, isClosable: true });
  };

  const handleAddNewIcdToMaster = async () => {
    if (!newIcdForm.icd_code.trim() || !newIcdForm.condition_name.trim()) {
      toast({ title: "Required Fields", description: "Please enter both ICD code and condition name", status: "warning", duration: 2500, isClosable: true });
      return;
    }
    try {
      setIsSubmittingNewIcd(true);
      const token = localStorage.getItem("token");
      const categoryToUse = newIcdForm.icd_category.trim() || selectedCategory || "General";
      const res = await fetch(`${BaseUrl}/icd-master`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          icd_category: categoryToUse,
          icd_code: newIcdForm.icd_code.trim().toUpperCase(),
          condition_name: newIcdForm.condition_name.trim()
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast({ title: "ICD Code Created", description: `${data.data.icd_code} added to master database`, status: "success", duration: 3000, isClosable: true });
        handleAddSelectedIcdCode(data.data);
        fetchIcdCategories();
        if (selectedCategory && selectedCategory === categoryToUse) {
          setCategoryCodes(prev => [...prev, data.data]);
        }
        setIsAddIcdModalOpen(false);
        setNewIcdForm({ icd_category: "", icd_code: "", condition_name: "" });
      } else {
        toast({ title: "Error", description: data.message || "Failed to create ICD code", status: "error", duration: 3000, isClosable: true });
      }
    } catch (err) {
      console.error("Error creating ICD code:", err);
      toast({ title: "Error", description: "Failed to create ICD code", status: "error", duration: 3000, isClosable: true });
    } finally {
      setIsSubmittingNewIcd(false);
    }
  };

  const handleSaveDiagnosisOnly = async () => {
    try {
      setIsSavingDiagnosisOnly(true);
      const token = localStorage.getItem("token");
      const medPayload = {
        hospital_id: hospitalId,
        diagnosis: medicalData.diagnosis,
        pre_diagnosis: medicalData.pre_diagnosis,
        icd_code: selectedIcdCodes.map(c => c.icd_code).join(', '),
        icd_codes: selectedIcdCodes,
        doctor_notes: doctorNotes
      };
      const res = await fetch(`${BaseUrl}/OPD-visits/medical-details/${visit_id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(medPayload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to save diagnosis");

      setVisitData(prev => ({
        ...prev,
        diagnosis: medicalData.diagnosis,
        pre_diagnosis: medicalData.pre_diagnosis,
        icd_code: medPayload.icd_code,
        icd_codes: medPayload.icd_codes
      }));
      toast({ title: "Saved Successfully", description: "Diagnosis and ICD-11 codes saved to database", status: "success", duration: 2500, isClosable: true });
    } catch (err) {
      console.error("Error saving diagnosis:", err);
      toast({ title: "Error", description: err.message || "Failed to save diagnosis", status: "error", duration: 3000, isClosable: true });
    } finally {
      setIsSavingDiagnosisOnly(false);
    }
  };

  // suggestions for the test and medicine boxes; typing anything else still works
  const [labTestNames, setLabTestNames] = useState([]);
  const [medicineNames, setMedicineNames] = useState([]);
  useEffect(() => {
    if (!hospitalId) return;
    const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
    fetch(`${BaseUrl}/lab-test-master?hospital_id=${hospitalId}`, { headers }).then(r => r.json())
      .then(j => setLabTestNames((j.data || []).map(t => t.test_name))).catch(() => {});
    fetch(`${BaseUrl}/medicines?limit=500&is_active=true`, { headers }).then(r => r.json())
      .then(j => setMedicineNames([...new Set((j.data?.medicines || j.data || []).map(m => m.medicine_name).filter(Boolean))])).catch(() => {});
  }, [hospitalId]);

  useEffect(() => {
    if (visit_id && hospitalId) {
      fetchVisitDetails();
      fetchPrescription();
    }
  }, [visit_id, hospitalId]);

  const fetchVisitDetails = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const response = await fetch(`${BaseUrl}/OPD-visits/${visit_id}?hospital_id=${hospitalId}`, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      });
      if (!response.ok) throw new Error("Failed to fetch visit details");
      const data = await response.json();
      if (data.success) {
        setVisitData(data.data);
        let notes = [];
        if (data.data.doctor_notes) {
          if (typeof data.data.doctor_notes === 'string') {
            try { notes = JSON.parse(data.data.doctor_notes); } catch { notes = []; }
          } else if (Array.isArray(data.data.doctor_notes)) {
            notes = data.data.doctor_notes;
          }
        }
        setDoctorNotes(notes);
        setMedicalData({
          pre_diagnosis: data.data.pre_diagnosis || "",
          diagnosis: data.data.diagnosis || "",
          visit_status: data.data.visit_status || "",
        });

        // Load saved ICD-11 codes
        if (data.data.icd_codes) {
          let parsedIcdCodes = [];
          if (typeof data.data.icd_codes === 'string') {
            try { parsedIcdCodes = JSON.parse(data.data.icd_codes); } catch { parsedIcdCodes = []; }
          } else if (Array.isArray(data.data.icd_codes)) {
            parsedIcdCodes = data.data.icd_codes;
          }
          setSelectedIcdCodes(parsedIcdCodes);
        } else if (data.data.icd_code) {
          const rawCodes = data.data.icd_code.split(',').map(c => c.trim()).filter(Boolean);
          setSelectedIcdCodes(rawCodes.map(codeStr => ({
            icd_code: codeStr,
            condition_name: data.data.diagnosis || codeStr,
            icd_category: "General"
          })));
        }
      }
    } catch (error) {
      console.error("Error fetching visit details:", error);
      toast({ title: "Error", description: "Failed to load visit details", status: "error", duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const fetchPrescription = async () => {
    try {
      const response = await fetch(`${BaseUrl}/prescriptions?hospital_id=${hospitalId}&visit_id=${visit_id}`);
      if (!response.ok) return;
      const data = await response.json();
      if (data.success && data.data && data.data.length > 0) {
        const latest = data.data[0];
        setSavedPrescription(latest);
        let meds = [];
        if (latest.medicine) {
          if (Array.isArray(latest.medicine)) meds = latest.medicine;
          else if (typeof latest.medicine === 'string') { try { meds = JSON.parse(latest.medicine); } catch { meds = []; } }
        }
        if (!Array.isArray(meds) || meds.length === 0) {
          meds = [{ drug_name: "", type: "Tablet", dosage: "", quantity: "", frequency: "", duration: "", food_timing: "" }];
        }

        let invs = [];
        if (latest.investigations) {
          if (Array.isArray(latest.investigations)) invs = latest.investigations;
          else if (typeof latest.investigations === 'string') { try { invs = JSON.parse(latest.investigations); } catch { invs = []; } }
        }
        if (!Array.isArray(invs) || invs.length === 0) {
          invs = [{ order_type: "Lab Test", order_name: "", instructions: "" }];
        }

        let dietStr = "";
        if (latest.preferred_diet) {
          if (typeof latest.preferred_diet === 'string') dietStr = latest.preferred_diet;
          else if (Array.isArray(latest.preferred_diet)) dietStr = latest.preferred_diet.map(d => typeof d === 'object' ? d.item || d.name : d).join(', ');
        }
        let exerciseStr = "";
        if (latest.preferred_excersise) {
          if (typeof latest.preferred_excersise === 'string') exerciseStr = latest.preferred_excersise;
          else if (Array.isArray(latest.preferred_excersise)) exerciseStr = latest.preferred_excersise.map(e => typeof e === 'object' ? e.activity || e.name : e).join(', ');
        }
        setPrescriptionData({
          examinations: latest.examinations || "",
          investigations: invs,
          medicine: meds,
          preferred_diet: dietStr,
          preferred_excersise: exerciseStr,
          instructions: latest.instructions || "",
          follow_up_date: latest.follow_up_date ? String(latest.follow_up_date).slice(0, 10) : ""
        });
      }
    } catch (error) {
      console.error("Error fetching existing prescription:", error);
    }
  };

  const handleAddDoctorNote = () => {
    if (!newDoctorNote.trim()) {
      toast({ title: "Error", description: "Doctor note cannot be empty", status: "error", duration: 3000, isClosable: true });
      return;
    }
    if (editingNoteIndex !== null) {
      const updatedNotes = [...doctorNotes];
      updatedNotes[editingNoteIndex] = { ...updatedNotes[editingNoteIndex], text: newDoctorNote, updated_at: new Date().toISOString() };
      setDoctorNotes(updatedNotes);
      setEditingNoteIndex(null);
      toast({ title: "Success", description: "Doctor note updated successfully", status: "success", duration: 2000, isClosable: true });
    } else {
      const newNote = {
        id: Date.now(),
        text: newDoctorNote.trim(),
        doctor_id: user?.employee_id || null,
        doctor_name: user?.name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim(),
        timestamp: new Date().toISOString(),
      };
      setDoctorNotes([...doctorNotes, newNote]);
      toast({ title: "Success", description: "Doctor note added successfully", status: "success", duration: 2000, isClosable: true });
    }
    setNewDoctorNote("");
  };

  const handleEditDoctorNote = (index) => { setNewDoctorNote(doctorNotes[index].text); setEditingNoteIndex(index); };

  const handleDeleteDoctorNote = (index) => {
    if (!window.confirm("Are you sure you want to delete this doctor note?")) return;
    const updatedNotes = doctorNotes.filter((_, i) => i !== index);
    setDoctorNotes(updatedNotes);
    if (editingNoteIndex === index) { setNewDoctorNote(""); setEditingNoteIndex(null); }
    toast({ title: "Success", description: "Doctor note deleted successfully", status: "success", duration: 2000, isClosable: true });
  };

  // Saves everything. Printing is only on request.
  const handleSaveAll = async () => {
    // a medicine needs how often and for how many days, so the pharmacy and the printout never guess
    const incomplete = prescriptionData.medicine.find(m => m.drug_name?.trim() && (!m.frequency || !Number(m.duration)));
    if (incomplete) {
      toast({ title: "Medicine details missing", description: `Choose how often and for how many days for ${incomplete.drug_name.trim()}.`, status: "warning", duration: 4000, isClosable: true });
      return;
    }
    setIsSubmitting(true);
    const token = localStorage.getItem("token");
    let allSuccess = true;

    // 1. Save Medical Details
    try {
      const medPayload = { hospital_id: hospitalId };
      if (medicalData.pre_diagnosis) medPayload.pre_diagnosis = medicalData.pre_diagnosis;
      if (medicalData.diagnosis) medPayload.diagnosis = medicalData.diagnosis;
      if (medicalData.visit_status) medPayload.visit_status = medicalData.visit_status;
      if (doctorNotes.length > 0) medPayload.doctor_notes = doctorNotes;
      medPayload.icd_code = selectedIcdCodes.map(c => c.icd_code).join(', ');
      medPayload.icd_codes = selectedIcdCodes;

      const medRes = await fetch(`${BaseUrl}/OPD-visits/medical-details/${visit_id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(medPayload),
      });
      const medData = await medRes.json();
      if (!medRes.ok || !medData.success) throw new Error("Failed to save medical details");
    } catch (err) {
      console.error(err);
      toast({ title: "Error", description: "Failed to save medical details", status: "error", duration: 3000, isClosable: true });
      allSuccess = false;
    }

    // 2. Save Prescription (if applicable)
    const validMedicines = prescriptionData.medicine.filter(m => m.drug_name && m.drug_name.trim());
    const validInvestigations = (prescriptionData.investigations || []).filter(i => i.order_name && i.order_name.trim());

    if (validMedicines.length > 0 || validInvestigations.length > 0 || prescriptionData.examinations?.trim() || voice) {
      try {
        const rxPayload = {
          hospital_id: hospitalId,
          visit_id: visit_id,
          prescribed_by: user?.employee_id || visitData?.created_by,
          umr_no: visitData?.umr_no,
          examinations: prescriptionData.examinations?.trim() || null,
          investigations: validInvestigations.length > 0 ? validInvestigations : null,
          medicine: validMedicines,
          preferred_diet: prescriptionData.preferred_diet?.trim() ? prescriptionData.preferred_diet.split(',').map(s => s.trim()) : null,
          preferred_excersise: prescriptionData.preferred_excersise?.trim() ? prescriptionData.preferred_excersise.split(',').map(s => s.trim()) : null,
          instructions: prescriptionData.instructions?.trim() || null,
          follow_up_date: prescriptionData.follow_up_date || null
        };
        const rxRes = await fetch(`${BaseUrl}/prescriptions`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(rxPayload)
        });
        const rxData = await rxRes.json();
        if (!rxRes.ok || !rxData.success) throw new Error(rxData.message || "Failed to save prescription");
        setSavedPrescription(rxData.data);
        if (voice) {
          const form = new FormData();
          form.set("audio", voice, "note");
          const sent = await fetch(`${BaseUrl}/patient-record/voice/${rxData.data.prescription_id}`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
          if (sent.ok) setVoice(null);
          else toast({ title: "Voice note not sent", description: "The prescription is saved. Press Save again to resend the note.", status: "warning", duration: 7000, isClosable: true });
        }
        if (rxData.not_sent_to_lab?.length) toast({ title: "Not sent to the lab", description: `${rxData.not_sent_to_lab.join(", ")}: not in your lab test list. It is on the prescription only. Tell the lab, or ask your admin to add the test.`, status: "warning", duration: null, isClosable: true });
      } catch (err) {
        console.error(err);
        toast({ title: "Error", description: err.message || "Failed to save prescription", status: "error", duration: 3000, isClosable: true });
        allSuccess = false;
      }
    }

    if (allSuccess) {
      toast({ title: "Success", description: "Consultation saved successfully", status: "success", duration: 3000, isClosable: true });
      setNewDoctorNote("");
      setEditingNoteIndex(null);
      await fetchVisitDetails();
    }

    setIsSubmitting(false);
  };

  const handleAddMedicineRow = () => {
    setPrescriptionData(prev => ({
      ...prev,
      medicine: [...prev.medicine, { drug_name: "", type: "Tablet", dosage: "", quantity: "", frequency: "", duration: "", food_timing: "" }]
    }));
  };

  const handleUpdateMedicine = (index, field, value) => {
    setPrescriptionData(prev => {
      const updated = [...prev.medicine];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, medicine: updated };
    });
  };

  const handleRemoveMedicine = (index) => {
    setPrescriptionData(prev => {
      const updated = prev.medicine.filter((_, i) => i !== index);
      return {
        ...prev,
        medicine: updated.length > 0 ? updated : [{ drug_name: "", type: "Tablet", dosage: "", quantity: "", frequency: "", duration: "", food_timing: "" }]
      };
    });
  };

  // Investigation Handlers
  const handleAddInvestigationRow = () => {
    setPrescriptionData(prev => ({
      ...prev,
      investigations: [...(prev.investigations || []), { order_type: "Lab Test", order_name: "", instructions: "" }]
    }));
  };

  const handleUpdateInvestigation = (index, field, value) => {
    setPrescriptionData(prev => {
      const updated = [...(prev.investigations || [])];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, investigations: updated };
    });
  };

  const handleRemoveInvestigation = (index) => {
    setPrescriptionData(prev => {
      const updated = (prev.investigations || []).filter((_, i) => i !== index);
      return {
        ...prev,
        investigations: updated.length > 0 ? updated : [{ order_type: "Lab Test", order_name: "", instructions: "" }]
      };
    });
  };

  const handleInputChange = (field, value) => setMedicalData((prev) => ({ ...prev, [field]: value }));

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try { return new Date(dateString).toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch { return "Invalid date"; }
  };

  const getPrescriptionForSlip = () => {
    if (savedPrescription) return savedPrescription;
    const validInvestigations = (prescriptionData.investigations || []).filter(i => i.order_name && i.order_name.trim());
    return {
      prescription_id: `RX-${visit_id}`,
      prescription_date: new Date().toISOString(),
      prescribed_by_name: user?.name || visitData?.doctor_name,
      doctor_specialization: specialty?.specialties?.[0]?.name || visitData?.department || "General Medicine",
      examinations: prescriptionData.examinations,
      investigations: validInvestigations,
      medicine: prescriptionData.medicine.filter(m => m.drug_name && m.drug_name.trim()),
      preferred_diet: prescriptionData.preferred_diet?.trim() ? prescriptionData.preferred_diet.split(',').map(s => s.trim()) : null,
      preferred_excersise: prescriptionData.preferred_excersise?.trim() ? prescriptionData.preferred_excersise.split(',').map(s => s.trim()) : null,
      instructions: prescriptionData.instructions,
      follow_up_date: prescriptionData.follow_up_date
    };
  };

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="70vh" bg="#F1F1F1">
        <VStack spacing={4}>
          <Spinner size="xl" color="#111111" thickness="4px" />
          <Text color="#6B6B75" fontSize="md">Loading patient examination...</Text>
        </VStack>
      </Flex>
    );
  }

  if (!visitData) {
    return (
      <Flex justify="center" align="center" minH="70vh" bg="#F1F1F1">
        <Text fontSize="lg" color="#6B6B75">Visit not found</Text>
      </Flex>
    );
  }

  const activeMedicinesCount = prescriptionData.medicine.filter(m => m.drug_name && m.drug_name.trim()).length;
  const activeInvestigationsCount = (prescriptionData.investigations || []).filter(i => i.order_name && i.order_name.trim()).length;
  const totalRxItems = activeMedicinesCount + activeInvestigationsCount;

  return (
    <Flex direction="column" minH="calc(100vh - 100px)" bg="#F1F1F1" gap="16px">
      {/* Persistent Patient Clinical Banner */}
      <Box bg="white" border="1px solid var(--hx-line-soft)" borderRadius="12px" px="24px" py="16px" boxShadow="0 2px 10px rgba(13, 11, 22, 0.035)">
        <Flex justify="space-between" align="center" flexWrap="wrap" gap="12px">
          <HStack spacing="14px">
            <IconButton icon={<ChevronLeftIcon />} onClick={() => navigate(-1)} variant="outline" aria-label="Go back" size="sm" borderRadius="full" borderColor="#E5E5E5" color="#161616" _hover={{ bg: "#F7F7F9" }} />
            <VStack align="start" spacing="1">
              <HStack spacing="8px" flexWrap="wrap">
                <Heading fontSize="18px" fontWeight="700" color="#161616" lineHeight="1.3">
                  {visitData.patient_name}
                </Heading>
                <Badge bg="var(--hx-accent-soft)" color="var(--hx-accent-ink)" borderRadius="full" px="10px" py="2px" fontSize="13px" fontWeight="600">
                  UMR: {visitData.umr_no || "N/A"}
                </Badge>
                <Badge bg="var(--hx-success-soft)" color="var(--hxp-green-ink)" borderRadius="full" px="10px" py="2px" fontSize="13px" fontWeight="600">
                  Visit #{visit_id}
                </Badge>
                {specialty?.doctor && (
                  <Badge bg="var(--hx-accent-soft)" color="var(--hx-accent-ink)" borderRadius="full" px="10px" py="2px" fontSize="13px" fontWeight="600">
                    Dr. {specialty.doctor.name}{specialty.specialties.length ? ` · ${specialty.specialties.map((x) => x.name).join(", ")}` : " · General Medicine"}
                  </Badge>
                )}
              </HStack>
              <HStack spacing="8px" fontSize="14px" color="var(--hx-muted)" fontWeight="500">
                <Text>{visitData.age || "N/A"} yrs</Text>
                <Text color="#D4D4DA">·</Text>
                <Text>{visitData.gender || "N/A"}</Text>
                {visitData.blood_group && (<><Text color="#D4D4DA">·</Text><Text>Blood: {visitData.blood_group}</Text></>)}
              </HStack>
            </VStack>
          </HStack>
          <HStack spacing="10px">
            <Button bg="#111111" color="white" size="sm" h="38px" px="20px" borderRadius="full" fontSize="13px" fontWeight="600" _hover={{ bg: "#262629" }} onClick={handleSaveAll} isLoading={isSubmitting} loadingText="Saving..." leftIcon={<CheckCircleIcon />}>Save</Button>
            <PatientRecord patientId={visitData.patient_id} h="38px" />
            {savedPrescription && <Button size="sm" variant="ghost" h="38px" onClick={() => setShowConsultationSlip(true)}>Print</Button>}
          </HStack>
        </Flex>
      </Box>

      {/* Main Consultation Area */}
      <Box flex="1">
        <Grid templateColumns={{ base: "1fr", lg: "1.8fr 1fr" }} gap="18px" alignItems="start">
          
          {/* Left Column */}
          <VStack spacing="18px" align="stretch">
            
            {/* Vitals & Nurse Notes */}
            <Box bg="white" border="1px solid var(--hx-line-soft)" borderRadius="12px" boxShadow="0 2px 10px rgba(13, 11, 22, 0.035)" overflow="hidden">
              <Flex p="12px" align="center">
                <HStack spacing="16px" flex="1">
                  <Flex w="32px" h="32px" bg="#fee2e2" borderRadius="8px" align="center" justify="center">
                    <Icon as={FaHeartbeat} color="#ef4444" boxSize={4} />
                  </Flex>
                  {recordedVitals(visitData.latest_vitals).length ? (
                    <SimpleGrid columns={{ base: 2, sm: 3, md: 6 }} spacing="12px" flex="1">
                      {recordedVitals(visitData.latest_vitals).map((r) => (
                        <Box key={r.id}><Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">{r.label}</Text><Text fontSize="15px" fontWeight="700" color={r.alert ? "var(--hx-danger)" : "var(--hx-ink)"}>{r.value} <Text as="span" fontSize="13px" fontWeight="500" color="var(--hx-muted)">{r.unit}</Text></Text></Box>
                      ))}
                    </SimpleGrid>
                  ) : (<Text fontSize="13px" color="var(--hx-muted)">No vitals recorded</Text>)}
                </HStack>
              </Flex>
              {visitData.nurse_notes && visitData.nurse_notes.length > 0 && (
                <Box borderTop="1px solid #E5E5E5">
                  <Flex p="8px 12px" bg="#F1F1F1" cursor="pointer" onClick={() => setIsNurseNotesExpanded(!isNurseNotesExpanded)} justify="space-between" align="center" _hover={{ bg: "#f1f5f9" }}>
                    <HStack spacing="8px"><Icon as={FaNotesMedical} color="var(--hx-muted)" boxSize={3} /><Text fontWeight="600" fontSize="13px" color="var(--hx-muted)">Nurse Notes ({visitData.nurse_notes.length})</Text></HStack>
                    <Icon as={isNurseNotesExpanded ? ChevronUpIcon : ChevronDownIcon} color="#6B6B75" boxSize={4} />
                  </Flex>
                  <Collapse in={isNurseNotesExpanded}>
                    <Box p="12px">
                      <VStack spacing="6px" align="stretch">
                        {visitData.nurse_notes.map((note, index) => (
                          <Box key={index} p="6px" bg="var(--hx-surface-2)" borderRadius="4px" borderLeft="1px solid var(--hx-line)">
                            <Text fontSize="13px" color="var(--hx-ink-2)">{note.text}</Text>
                            <Text fontSize="13px" color="var(--hx-muted)" mt="2px">{formatDate(note.timestamp)}</Text>
                          </Box>
                        ))}
                      </VStack>
                    </Box>
                  </Collapse>
                </Box>
              )}
            </Box>

            {/* Medical Details & Prescription Tabs */}
            <Box bg="white" border="1px solid var(--hx-line-soft)" borderRadius="12px" boxShadow="0 2px 10px rgba(13, 11, 22, 0.035)" flexShrink={0}>
              <Tabs onChange={(index) => setActiveTab(index)} index={activeTab} colorScheme="gray">
                <TabList borderBottom="1px solid #EFEFEF" px="16px" py="6px">
                  {SpecialtyPanel && <Tab _selected={{ color: "var(--hx-ink)", fontWeight: "700" }} color="var(--hx-muted)" fontWeight="600" fontSize="14px" py="10px">{specialty.active.name}</Tab>}
                  <Tab _selected={{ color: "var(--hx-ink)", fontWeight: "700" }} color="var(--hx-muted)" fontWeight="600" fontSize="14px" py="10px">Pre-Diagnosis</Tab>
                  <Tab _selected={{ color: "var(--hx-ink)", fontWeight: "700" }} color="var(--hx-muted)" fontWeight="600" fontSize="14px" py="10px">
                    Diagnosis
                    {selectedIcdCodes.length > 0 && (
                      <Badge bg="var(--hx-accent-soft)" color="var(--hx-accent-ink)" borderRadius="full" px="7px" py="1px" ml="6px" fontSize="13px">{selectedIcdCodes.length}</Badge>
                    )}
                  </Tab>
                  <Tab _selected={{ color: "var(--hx-ink)", fontWeight: "700" }} color="var(--hx-muted)" fontWeight="600" fontSize="14px" py="10px">
                    Prescription (Rx)
                    {totalRxItems > 0 && <Badge bg="var(--hx-success-soft)" color="var(--hxp-green-ink)" borderRadius="full" px="7px" py="1px" ml="6px" fontSize="13px">{totalRxItems}</Badge>}
                  </Tab>
                  <Tab _selected={{ color: "var(--hx-ink)", fontWeight: "700" }} color="var(--hx-muted)" fontWeight="600" fontSize="14px" py="10px">Decision</Tab>
                  <Tab _selected={{ color: "var(--hx-ink)", fontWeight: "700" }} color="var(--hx-muted)" fontWeight="600" fontSize="14px" py="10px">Forms</Tab>
                </TabList>

                <TabPanels p="16px">
                  {SpecialtyPanel && <TabPanel px={0} py={1}><SpecialtyPanel visitId={visit_id} patientId={visitData.patient_id} patientName={visitData.patient_name} /></TabPanel>}
                  {/* Pre-Diagnosis */}
                  <TabPanel px={0} py={1}>
                    <FormControl>
                      <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="6px">Preliminary Diagnosis Notes</FormLabel>
                      <Textarea value={medicalData.pre_diagnosis} onChange={(e) => handleInputChange("pre_diagnosis", e.target.value)} placeholder="Type preliminary diagnosis or suspected conditions directly..." rows={6} fontSize="13px" color="#161616" borderRadius="6px" bg="white" border="1px solid #E5E5E5" _hover={{ borderColor: "#cbd5e1" }} _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111", bg: "white" }} />
                    </FormControl>
                  </TabPanel>

                  {/* Diagnosis with ICD-11 Selection */}
                  <TabPanel px={0} py={1}>
                    <VStack spacing="14px" align="stretch">
                      {/* ICD-11 Selection Box */}
                      <Box bg="#F1F1F1" border="1px solid #E5E5E5" borderRadius="8px" p="14px">
                        <Flex justify="space-between" align="center" mb="12px">
                          <HStack spacing="8px">
                            <Icon as={FaStethoscope} color="#111111" boxSize={4} />
                            <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">
                              ICD-11 Diagnostic Coding
                            </Text>
                            <Badge bg="var(--hx-accent-soft)" color="var(--hx-accent-ink)" fontSize="13px" borderRadius="4px" px="6px" py="1px">
                              WHO Standard
                            </Badge>
                          </HStack>
                          <Button
                            size="xs"
                            colorScheme="blue"
                            variant="outline"
                            leftIcon={<AddIcon />}
                            onClick={() => setIsAddIcdModalOpen(true)}
                            fontSize="13px"
                            h="26px"
                          >
                            + Add Custom ICD Code
                          </Button>
                        </Flex>

                        {/* Step 1 and Step 2 Selectors */}
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px" mb="10px">
                          {/* Step 1: Category */}
                          <Box>
                            <Flex justify="space-between" align="center" mb="4px">
                              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="0">
                                1. Select Category
                              </FormLabel>
                              {loadingIcdCategories && <Spinner size="xs" color="#111111" />}
                            </Flex>
                            <Select
                              placeholder="-- Choose ICD-11 Category --"
                              value={selectedCategory}
                              onChange={(e) => handleCategoryChange(e.target.value)}
                              fontSize="14px"
                              bg="white"
                              borderRadius="6px"
                              borderColor="#cbd5e1"
                              _hover={{ borderColor: "#94a3b8" }}
                              _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
                            >
                              {icdCategories.map((cat, idx) => (
                                <option key={idx} value={cat}>{cat}</option>
                              ))}
                            </Select>
                          </Box>

                          {/* Step 2: ICD Code */}
                          <Box>
                            <Flex justify="space-between" align="center" mb="4px">
                              <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="0">
                                2. Select ICD-11 Code
                              </FormLabel>
                              {loadingIcdCodes && <Spinner size="xs" color="#111111" />}
                            </Flex>
                            <HStack spacing="6px">
                              <Select
                                placeholder={
                                  !selectedCategory
                                    ? "Select category first..."
                                    : loadingIcdCodes
                                      ? "Loading codes..."
                                      : "-- Select Code & Condition --"
                                }
                                isDisabled={!selectedCategory || loadingIcdCodes}
                                value={selectedCodeId}
                                onChange={(e) => setSelectedCodeId(e.target.value)}
                                fontSize="14px"
                                bg="white"
                                borderRadius="6px"
                                borderColor="#cbd5e1"
                                flex="1"
                                _hover={{ borderColor: "#94a3b8" }}
                                _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
                              >
                                {categoryCodes
                                  .filter(c => {
                                    if (!codeSearchTerm) return true;
                                    const term = codeSearchTerm.toLowerCase();
                                    return (
                                      (c.icd_code && c.icd_code.toLowerCase().includes(term)) ||
                                      (c.condition_name && c.condition_name.toLowerCase().includes(term))
                                    );
                                  })
                                  .map((c) => (
                                    <option key={c.icd_id} value={c.icd_id}>
                                      {c.icd_code} - {c.condition_name}
                                    </option>
                                  ))}
                              </Select>
                              <Button
                                size="sm"
                                bg="#111111"
                                color="white"
                                _hover={{ bg: "#262629" }}
                                leftIcon={<AddIcon size={10} />}
                                onClick={() => handleAddSelectedIcdCode()}
                                isDisabled={!selectedCodeId}
                                px="12px"
                                h="36px"
                                fontSize="13px"
                              >
                                Add
                              </Button>
                            </HStack>
                          </Box>
                        </SimpleGrid>

                        {/* Search Filter input for category codes */}
                        {selectedCategory && categoryCodes.length > 0 && (
                          <Box mb="10px">
                            <Input
                              placeholder="Search within this category by code (e.g. BA00) or condition name..."
                              value={codeSearchTerm}
                              onChange={(e) => setCodeSearchTerm(e.target.value)}
                              size="sm"
                              fontSize="13px"
                              bg="white"
                              borderRadius="6px"
                              borderColor="#E5E5E5"
                              _focus={{ borderColor: "#111111" }}
                            />
                          </Box>
                        )}

                        {/* Selected ICD Codes Display List */}
                        {selectedIcdCodes.length > 0 ? (
                          <Box mt="12px" pt="10px" borderTop="1px dashed #cbd5e1">
                            <Flex justify="space-between" align="center" mb="8px">
                              <HStack spacing="6px">
                                <Text fontSize="13px" fontWeight="700" color="var(--hx-ink-2)">
                                  Selected ICD-11 Codes
                                </Text>
                                <Badge bg="#eff6ff" color="#111111" borderRadius="full" px="6px">
                                  {selectedIcdCodes.length}
                                </Badge>
                              </HStack>
                              <Button
                                size="xs"
                                variant="ghost"
                                color="#111111"
                                leftIcon={<FaCopy />}
                                onClick={handleAppendAllIcdToDiagnosis}
                                fontSize="13px"
                                h="24px"
                              >
                                Append All to Notes
                              </Button>
                            </Flex>

                            <VStack spacing="6px" align="stretch">
                              {selectedIcdCodes.map((c, idx) => (
                                <Flex
                                  key={idx}
                                  justify="space-between"
                                  align="center"
                                  p="8px 12px"
                                  bg="white"
                                  borderRadius="6px"
                                  border="1px solid #E5E5E5"
                                  borderLeft="1px solid var(--hx-accent)"
                                  boxShadow="2xs"
                                >
                                  <HStack spacing="10px" flex="1" pr="8px">
                                    <Badge
                                      bg="#eff6ff"
                                      color="#111111"
                                      fontSize="13px"
                                      fontWeight="700"
                                      px="6px"
                                      py="2px"
                                      borderRadius="4px"
                                      border="1px solid #bfdbfe"
                                    >
                                      {c.icd_code}
                                    </Badge>
                                    <Box>
                                      <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                                        {c.condition_name}
                                      </Text>
                                      {c.icd_category && (
                                        <Text fontSize="13px" color="var(--hx-muted)">
                                          Category: {c.icd_category}
                                        </Text>
                                      )}
                                    </Box>
                                  </HStack>
                                  <HStack spacing="4px">
                                    <Tooltip label="Append to Clinical Diagnosis Notes" fontSize="13px">
                                      <IconButton
                                        icon={<FaCopy size={11} />}
                                        size="xs"
                                        variant="ghost"
                                        color="#6B6B75"
                                        _hover={{ bg: "#eff6ff", color: "#111111" }}
                                        onClick={() => handleAppendIcdToDiagnosis(c)}
                                        aria-label="Append to diagnosis"
                                      />
                                    </Tooltip>
                                    <Tooltip label="Remove ICD Code" fontSize="13px">
                                      <IconButton
                                        icon={<DeleteIcon />}
                                        size="xs"
                                        variant="ghost"
                                        color="#ef4444"
                                        _hover={{ bg: "#fef2f2" }}
                                        onClick={() => handleRemoveIcdCode(idx)}
                                        aria-label="Remove ICD code"
                                      />
                                    </Tooltip>
                                  </HStack>
                                </Flex>
                              ))}
                            </VStack>
                          </Box>
                        ) : (
                          <Flex
                            align="center"
                            justify="center"
                            py="10px"
                            bg="white"
                            borderRadius="6px"
                            border="1px dashed #cbd5e1"
                            color="#94a3b8"
                            fontSize="13px"
                          >
                            <Text fontStyle="italic">No ICD-11 code selected yet. Choose a category and code above.</Text>
                          </Flex>
                        )}
                      </Box>

                      {/* Clinical Diagnosis Notes Textarea */}
                      <FormControl>
                        <Flex justify="space-between" align="center" mb="6px">
                          <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="0">
                            Final Clinical Diagnosis & Notes
                          </FormLabel>
                          {selectedIcdCodes.length > 0 && (
                            <Text fontSize="13px" color="var(--hx-ink)" cursor="pointer" onClick={handleAppendAllIcdToDiagnosis}>
                              + Copy ICD codes into text
                            </Text>
                          )}
                        </Flex>
                        <Textarea
                          value={medicalData.diagnosis}
                          onChange={(e) => handleInputChange("diagnosis", e.target.value)}
                          placeholder="Enter final confirmed clinical diagnosis, notes, or examination conclusions..."
                          rows={4}
                          fontSize="13px"
                          color="#161616"
                          borderRadius="6px"
                          bg="white"
                          border="1px solid #E5E5E5"
                          _hover={{ borderColor: "#cbd5e1" }}
                          _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111", bg: "white" }}
                        />
                      </FormControl>

                      {/* Diagnosis Bottom Action Bar */}
                      <Flex justify="space-between" align="center" pt="2px">
                        <Text fontSize="13px" color="var(--hx-muted)" fontStyle="italic">
                          Tip: Selected ICD-11 codes and diagnosis are saved with this consultation visit.
                        </Text>
                        <Button
                          size="sm"
                          bg="#111111"
                          color="white"
                          _hover={{ bg: "#262629" }}
                          leftIcon={<CheckCircleIcon />}
                          onClick={handleSaveDiagnosisOnly}
                          isLoading={isSavingDiagnosisOnly}
                          loadingText="Saving Diagnosis..."
                          px="14px"
                          fontSize="13px"
                          h="32px"
                        >
                          Save Diagnosis
                        </Button>
                      </Flex>
                    </VStack>
                  </TabPanel>

                  {/* Simplified Prescription (Rx) Tab */}
                  <TabPanel px={0} py={1}>
                    <VStack spacing="16px" align="stretch">
                      
                      <FormControl>
                        <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="6px">Clinical & Physical Examination</FormLabel>
                        <Textarea value={prescriptionData.examinations} onChange={(e) => setPrescriptionData(prev => ({ ...prev, examinations: e.target.value }))} placeholder="Enter physical examination observations, systemic findings (CVS, RS, PA, CNS)..." rows={2} fontSize="13px" color="#161616" bg="white" borderRadius="6px" border="1px solid #E5E5E5" _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }} />
                      </FormControl>

                      {/* Investigations Table */}
                      <Box>
                        <Flex justify="space-between" align="center" mb="10px">
                          <HStack spacing="6px">
                            <Icon as={FaFlask} color="#166534" boxSize={4} />
                            <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">
                              Investigations
                            </Text>
                            <Badge colorScheme="teal" fontSize="13px" px="5px" py="1px" borderRadius="4px">Optional</Badge>
                          </HStack>
                          <Button 
                            size="xs" 
                            leftIcon={<AddIcon />} 
                            colorScheme="teal" 
                            variant="outline" 
                            onClick={handleAddInvestigationRow} 
                            h="26px" 
                            fontSize="13px" 
                            borderRadius="4px"
                          >
                            Add Investigation
                          </Button>
                        </Flex>

                        <Box overflowX="auto" border="1px solid #E5E5E5" borderRadius="8px" bg="white">
                          <Table size="sm" variant="simple">
                            <Thead bg="#EAF9E7">
                              <Tr>
                                <Th fontSize="13px" color="var(--hxp-green-ink)" py="6px" w="30px">#</Th>
                                <Th fontSize="13px" color="var(--hxp-green-ink)" py="6px" w="160px">Order Type</Th>
                                <Th fontSize="13px" color="var(--hxp-green-ink)" py="6px" minW="200px">Test / Investigation Name</Th>
                                <Th fontSize="13px" color="var(--hxp-green-ink)" py="6px" minW="160px">Clinical Notes / Instructions</Th>
                                <Th fontSize="13px" color="var(--hxp-green-ink)" py="6px" w="40px"></Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {(prescriptionData.investigations || [{ order_type: "Lab Test", order_name: "", instructions: "" }]).map((inv, idx) => (
                                <Tr key={idx} _hover={{ bg: "#F1F1F1" }}>
                                  <Td fontSize="13px" color="var(--hx-muted)" py="4px">{idx + 1}</Td>
                                  <Td py="4px">
                                    <Select 
                                      size="xs" 
                                      value={inv.order_type || "Lab Test"} 
                                      onChange={(e) => handleUpdateInvestigation(idx, "order_type", e.target.value)} 
                                      fontSize="13px" 
                                      border="1px solid #E5E5E5" 
                                      _focus={{ borderColor: "#166534" }}
                                    >
                                      <option value="Lab Test">Lab Test</option>
                                      <option value="ECG">ECG</option>
                                      <option value="2D Echo">2D Echo</option>
                                      <option value="Endoscopy">Endoscopy</option>
                                      <option value="Biopsy">Biopsy</option>
                                      <option value="Other">Other</option>
                                    </Select>
                                  </Td>
                                  <Td py="4px">
                                    <Input 
                                      size="xs" 
                                      value={inv.order_name} 
                                      onChange={(e) => handleUpdateInvestigation(idx, "order_name", e.target.value)} 
                                      list={(inv.order_type || "Lab Test") === "Lab Test" ? "lab-test-options" : undefined}
                                      placeholder="Start typing a lab test, e.g. CBC" 
                                      fontSize="13px" 
                                      border="1px solid var(--hx-line-soft)" 
                                      _focus={{ borderColor: "var(--hxp-green-ink)" }} 
                                    />
                                  </Td>
                                  <Td py="4px">
                                    <Input 
                                      size="xs" 
                                      value={inv.instructions || ""} 
                                      onChange={(e) => handleUpdateInvestigation(idx, "instructions", e.target.value)} 
                                      placeholder="e.g. Fasting 12 hrs, Stat / Urgent..." 
                                      fontSize="13px" 
                                      border="1px solid #E5E5E5" 
                                      _focus={{ borderColor: "#166534" }} 
                                    />
                                  </Td>
                                  <Td py="4px">
                                    <IconButton 
                                      size="xs" 
                                      icon={<DeleteIcon />} 
                                      variant="ghost" 
                                      colorScheme="red" 
                                      onClick={() => handleRemoveInvestigation(idx)} 
                                      aria-label="Remove" 
                                    />
                                  </Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                      </Box>

                      {/* Medications Simple Table Layout */}
                      <Box>
                        <Flex justify="space-between" align="center" mb="10px">
                          <HStack spacing="6px">
                            <Icon as={FaPills} color="#111111" boxSize={4} />
                            <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">Medications</Text>
                          </HStack>
                          <Button size="xs" leftIcon={<AddIcon />} colorScheme="blue" variant="outline" onClick={handleAddMedicineRow} h="26px" fontSize="13px" borderRadius="4px">Add Medicine</Button>
                          <VoiceType key={visit_id} whole label="Speak medicines" mb={0} ml="6px" title="Say the name, strength, how often and for how many days. Say 'next' between medicines."
                            onText={(said) => {
                              const rows = parseMedicines(said);
                              if (rows.length) setPrescriptionData((prev) => ({ ...prev, medicine: [...prev.medicine.filter((m) => m.drug_name?.trim()), ...rows] }));
                              toast({ title: rows.length ? `${rows.length} medicine(s) added. Check each one before saving.` : "No medicine understood", description: `Heard: ${said}`, status: rows.length ? "info" : "warning", duration: 9000, isClosable: true });
                            }} />
                        </Flex>

                        <Box overflowX="auto" border="1px solid #E5E5E5" borderRadius="8px" bg="white">
                          <Table size="sm" variant="simple">
                            <Thead bg="#F1F1F1">
                              <Tr>
                                <Th fontSize="13px" color="var(--hx-muted)" py="6px" w="30px">#</Th>
                                <Th fontSize="13px" color="var(--hx-muted)" py="6px" minW="180px">Drug Name</Th>
                                <Th fontSize="13px" color="var(--hx-muted)" py="6px" w="120px">Type</Th>
                                <Th fontSize="13px" color="var(--hx-muted)" py="6px" w="100px">Strength</Th>
                                <Th fontSize="13px" color="var(--hx-muted)" py="6px" w="110px">How often *</Th>
                                <Th fontSize="13px" color="var(--hx-muted)" py="6px" w="90px">Days *</Th>
                                <Th fontSize="13px" color="var(--hx-muted)" py="6px" w="120px">With food</Th>
                                <Th fontSize="13px" color="var(--hx-muted)" py="6px" w="80px">Qty</Th>
                                <Th fontSize="13px" color="var(--hx-muted)" py="6px" w="40px"></Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {prescriptionData.medicine.map((med, idx) => (
                                <Tr key={idx} _hover={{ bg: "#F1F1F1" }}>
                                  <Td fontSize="13px" color="var(--hx-muted)" py="4px">{idx + 1}</Td>
                                  <Td py="4px">
                                    <Input size="xs" list="medicine-options" value={med.drug_name} onChange={(e) => handleUpdateMedicine(idx, "drug_name", e.target.value)} placeholder="e.g. Paracetamol" fontSize="13px" border="1px solid var(--hx-line-soft)" _focus={{ borderColor: "var(--hx-accent)" }} />
                                  </Td>
                                  <Td py="4px">
                                    <Select size="xs" value={med.type || "Tablet"} onChange={(e) => handleUpdateMedicine(idx, "type", e.target.value)} fontSize="13px" border="1px solid var(--hx-line-soft)" _focus={{ borderColor: "var(--hx-accent)" }}>
                                      <option>Tablet</option>
                                      <option>Capsule</option>
                                      <option>Syrup</option>
                                      <option>Injection</option>
                                      <option>Drops</option>
                                      <option>Inhaler</option>
                                      <option>Ointment</option>
                                    </Select>
                                  </Td>
                                  <Td py="4px">
                                    <Input size="xs" value={med.dosage} onChange={(e) => handleUpdateMedicine(idx, "dosage", e.target.value)} placeholder="500mg" fontSize="13px" border="1px solid var(--hx-line-soft)" _focus={{ borderColor: "var(--hx-accent)" }} />
                                  </Td>
                                  <Td py="4px">
                                    <Select size="xs" value={med.frequency || ""} onChange={(e) => handleUpdateMedicine(idx, "frequency", e.target.value)} fontSize="13px" border="1px solid var(--hx-line-soft)" _focus={{ borderColor: "var(--hx-accent)" }}>
                                      <option value="">Choose</option>
                                      <option value="1-0-0">Morning (1-0-0)</option>
                                      <option value="0-1-0">Afternoon (0-1-0)</option>
                                      <option value="0-0-1">Night (0-0-1)</option>
                                      <option value="1-0-1">Twice a day (1-0-1)</option>
                                      <option value="1-1-1">Three times (1-1-1)</option>
                                      <option value="1-1-1-1">Four times (1-1-1-1)</option>
                                      <option value="SOS">Only if needed (SOS)</option>
                                      <option value="Once">Single dose</option>
                                    </Select>
                                  </Td>
                                  <Td py="4px">
                                    <Input size="xs" type="number" min="1" value={med.duration || ""} onChange={(e) => handleUpdateMedicine(idx, "duration", e.target.value)} placeholder="5" fontSize="13px" border="1px solid var(--hx-line-soft)" _focus={{ borderColor: "var(--hx-accent)" }} />
                                  </Td>
                                  <Td py="4px">
                                    <Select size="xs" value={med.food_timing || ""} onChange={(e) => handleUpdateMedicine(idx, "food_timing", e.target.value)} fontSize="13px" border="1px solid var(--hx-line-soft)" _focus={{ borderColor: "var(--hx-accent)" }}>
                                      <option value="">Any time</option>
                                      <option>After food</option>
                                      <option>Before food</option>
                                      <option>With food</option>
                                      <option>Empty stomach</option>
                                    </Select>
                                  </Td>
                                  <Td py="4px">
                                    <Input size="xs" type="number" value={med.quantity || ""} onChange={(e) => handleUpdateMedicine(idx, "quantity", e.target.value)} placeholder="10" fontSize="13px" border="1px solid var(--hx-line-soft)" _focus={{ borderColor: "var(--hx-accent)" }} />
                                  </Td>
                                  <Td py="4px">
                                    <IconButton size="xs" icon={<DeleteIcon />} variant="ghost" colorScheme="red" onClick={() => handleRemoveMedicine(idx)} aria-label="Remove" />
                                  </Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </Box>
                      </Box>

                      <datalist id="lab-test-options">{labTestNames.map(n => <option key={n} value={n} />)}</datalist>
                      <datalist id="medicine-options">{medicineNames.map(n => <option key={n} value={n} />)}</datalist>

                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px">
                        <FormControl>
                          <FormLabel fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)" mb="4px">Diet Advice (Optional)</FormLabel>
                          <Input size="sm" value={prescriptionData.preferred_diet} onChange={(e) => setPrescriptionData(prev => ({ ...prev, preferred_diet: e.target.value }))} placeholder="e.g. Low sodium, high protein..." fontSize="13px" borderRadius="6px" bg="white" border="1px solid var(--hx-line-soft)" _focus={{ borderColor: "var(--hx-accent)" }} />
                        </FormControl>
                        <FormControl>
                          <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-warning-ink)" mb="4px">Exercise Advice (Optional)</FormLabel>
                          <Input size="sm" value={prescriptionData.preferred_excersise} onChange={(e) => setPrescriptionData(prev => ({ ...prev, preferred_excersise: e.target.value }))} placeholder="e.g. 30 min brisk walk..." fontSize="13px" borderRadius="6px" bg="white" border="1px solid var(--hx-line-soft)" _focus={{ borderColor: "var(--hx-accent)" }} />
                        </FormControl>
                      </SimpleGrid>

                      <FormControl>
                        <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">General Advice & Follow-up</FormLabel>
                        <VoiceType key={visit_id} onText={(t) => setPrescriptionData((prev) => ({ ...prev, instructions: [prev.instructions, t].filter(Boolean).join(" ") }))} />
                        <Textarea value={prescriptionData.instructions} onChange={(e) => setPrescriptionData(prev => ({ ...prev, instructions: e.target.value }))} placeholder="e.g. Drink plenty of warm fluids. Review in OPD after 5 days..." rows={2} fontSize="13px" borderRadius="6px" bg="white" border="1px solid var(--hx-line-soft)" _focus={{ borderColor: "var(--hx-accent)" }} />
                      </FormControl>

                      <FormControl maxW="260px">
                        <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Come back on (optional, patient gets a WhatsApp reminder the day before)</FormLabel>
                        <Input size="sm" type="date" min={new Date().toISOString().slice(0, 10)} value={prescriptionData.follow_up_date || ""} onChange={(e) => setPrescriptionData(prev => ({ ...prev, follow_up_date: e.target.value }))} />
                      </FormControl>

                      {/* Removed the Prescription Action Buttons from here */}
                      
                    </VStack>
                  </TabPanel>

                  {/* Decision */}
                  <TabPanel px={0} py={1}>
                    <FormControl>
                      <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="6px">Patient Disposition</FormLabel>
                      <Select value={medicalData.visit_status || ""} onChange={(e) => handleInputChange("visit_status", e.target.value)} placeholder="Select disposition..." size="sm" fontSize="13px" color="#161616" borderRadius="6px" bg="white" border="1px solid #E5E5E5" _hover={{ borderColor: "#cbd5e1" }} _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}>
                        <option value="opd">Continue OPD Treatment</option>
                        <option value="ipd">Admit to IPD</option>
                        <option value="referral">Refer to Specialist</option>
                        <option value="discharge">Discharge</option>
                        <option value="lama">LAMA (Leave Against Medical Advice)</option>
                      </Select>
                      {medicalData.visit_status && (
                        <Box mt="12px" p="10px" bg="#f0fdf4" borderRadius="6px" border="1px solid #bbf7d0">
                          <Text fontSize="13px" color="var(--hxp-green-ink)">Current Decision: <strong>{medicalData.visit_status.toUpperCase()}</strong></Text>
                        </Box>
                      )}
                    </FormControl>
                  </TabPanel>
                  <TabPanel px={0} py={1}><FormsPanel patientId={visitData.patient_id} /></TabPanel>
                </TabPanels>
              </Tabs>
            </Box>
          </VStack>

          {/* Right Column (Scrolls Independently) */}
          <VStack spacing="16px" align="stretch" h="100%" overflowY="auto" pl="4px" css={{ '&::-webkit-scrollbar': { width: '6px' }, '&::-webkit-scrollbar-thumb': { background: '#cbd5e1', borderRadius: '8px' } }}>
            
            {/* Compact Live Summary */}
            <Box bg="white" border="1px solid var(--hx-line-soft)" borderRadius="12px" boxShadow="0 2px 10px rgba(13, 11, 22, 0.035)" overflow="hidden" flexShrink={0}>
              <Flex p="14px 18px" borderBottom="1px solid #EFEFEF" bg="#FAFAFC" align="center">
                <Icon as={FaFileAlt} color="#4A3FD1" mr="8px" />
                <Text fontSize="14px" fontWeight="700" color="var(--hx-ink)">Live Consultation Summary</Text>
              </Flex>
              <Box p="14px">
                <VStack spacing="10px" align="stretch" fontSize="13px">
                  <SimpleGrid columns={2} spacing="10px">
                    <Box>
                      <Text fontSize="13px" color="var(--hx-muted)" fontWeight="700" mb="2px">Pre-Diagnosis</Text>
                      <Text color={medicalData.pre_diagnosis ? "#161616" : "#cbd5e1"} fontStyle={medicalData.pre_diagnosis ? "normal" : "italic"} noOfLines={2}>{medicalData.pre_diagnosis || "Awaiting input..."}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="13px" color="var(--hx-muted)" fontWeight="700" mb="2px">Examinations</Text>
                      <Text color={prescriptionData.examinations ? "#161616" : "#cbd5e1"} fontStyle={prescriptionData.examinations ? "normal" : "italic"} noOfLines={2}>{prescriptionData.examinations || "Awaiting input..."}</Text>
                    </Box>
                  </SimpleGrid>
                  <Box borderTop="1px dashed #E5E5E5" pt="10px">
                    <Flex justify="space-between" align="center" mb="2px">
                      <Text fontSize="13px" color="var(--hx-muted)" fontWeight="700">Final Diagnosis</Text>
                      {selectedIcdCodes.length > 0 && (
                        <Badge bg="var(--hx-accent-soft)" color="var(--hx-ink)" fontSize="13px" px="4px" borderRadius="3px">
                          {selectedIcdCodes.length} ICD-11
                        </Badge>
                      )}
                    </Flex>
                    {selectedIcdCodes.length > 0 && (
                      <VStack align="stretch" spacing="3px" mb="4px">
                        {selectedIcdCodes.map((c, idx) => (
                          <Flex key={idx} align="center" bg="var(--hx-surface-2)" px="6px" py="2px" borderRadius="4px" fontSize="13px">
                            <Text fontWeight="700" color="#111111" mr="4px">[{c.icd_code}]</Text>
                            <Text color="#334155" noOfLines={1}>{c.condition_name}</Text>
                          </Flex>
                        ))}
                      </VStack>
                    )}
                    <Text color={medicalData.diagnosis ? "#161616" : "#cbd5e1"} fontStyle={medicalData.diagnosis ? "normal" : "italic"} noOfLines={2}>
                      {medicalData.diagnosis || (selectedIcdCodes.length > 0 ? "" : "Awaiting input...")}
                    </Text>
                  </Box>

                  {/* Investigations Live Summary */}
                  <Box borderTop="1px dashed #E5E5E5" pt="10px">
                    <Flex justify="space-between" mb="4px">
                      <Text fontSize="13px" color="var(--hx-muted)" fontWeight="700">Investigations (Lab & Rad)</Text>
                      {activeInvestigationsCount > 0 && <Text fontSize="13px" color="var(--hxp-green-ink)" fontWeight="700">{activeInvestigationsCount} item{activeInvestigationsCount === 1 ? "" : "s"}</Text>}
                    </Flex>
                    {activeInvestigationsCount > 0 ? (
                      <VStack align="stretch" spacing="3px">
                        {(prescriptionData.investigations || []).filter(i => i.order_name && i.order_name.trim()).map((inv, i) => (
                          <Flex key={i} align="start" fontSize="13px" color="var(--hx-ink)" bg="var(--hx-success-soft)" p="6px" borderRadius="4px" border="1px solid var(--hx-success-soft)">
                            <Text mr="6px" color="#166534" fontWeight="700">{i + 1}.</Text>
                            <Text>
                              <Text as="span" fontWeight="600">{inv.order_name}</Text>
                              <Badge ml="6px" colorScheme="teal" fontSize="13px" px="4px">{inv.order_type || 'Lab Test'}</Badge>
                              {inv.instructions && <Text as="span" color="var(--hx-muted)" fontSize="13px"> ({inv.instructions})</Text>}
                            </Text>
                          </Flex>
                        ))}
                      </VStack>
                    ) : (<Text fontSize="13px" color="var(--hx-line)" fontStyle="italic">No investigations ordered</Text>)}
                  </Box>

                  <Box borderTop="1px dashed #E5E5E5" pt="10px">
                    <Flex justify="space-between" mb="4px">
                      <Text fontSize="13px" color="var(--hx-muted)" fontWeight="700">Medications (Rx)</Text>
                      {activeMedicinesCount > 0 && <Text fontSize="13px" color="var(--hx-ink)" fontWeight="700">{activeMedicinesCount} item{activeMedicinesCount === 1 ? "" : "s"}</Text>}
                    </Flex>
                    {activeMedicinesCount > 0 ? (
                      <VStack align="stretch" spacing="3px">
                        {prescriptionData.medicine.filter(m => m.drug_name && m.drug_name.trim()).map((m, i) => (
                          <Flex key={i} align="start" fontSize="13px" color="var(--hx-ink)" bg="var(--hx-surface-2)" p="6px" borderRadius="4px">
                            <Text mr="6px" color="#111111" fontWeight="700">{i + 1}.</Text>
                            <Text>
                              <Text as="span" fontWeight="600">{m.drug_name}</Text> ({m.type})
                              {m.dosage && <>, {m.dosage}</>}
                              {m.quantity && <> - Qty: {m.quantity}</>}
                            </Text>
                          </Flex>
                        ))}
                      </VStack>
                    ) : (<Text fontSize="13px" color="var(--hx-line)" fontStyle="italic">No medications added</Text>)}
                  </Box>
                  {(prescriptionData.instructions || prescriptionData.preferred_diet || prescriptionData.preferred_excersise || medicalData.visit_status) && (
                    <Box borderTop="1px dashed #E5E5E5" pt="10px">
                      <Text fontSize="13px" color="var(--hx-muted)" fontWeight="700" mb="4px">Advice & Decision</Text>
                      <VStack align="stretch" spacing="2px" mb="6px">
                        {prescriptionData.instructions && <Text fontSize="13px" color="var(--hx-ink)"><Text as="span" fontWeight="600" color="var(--hx-muted)">General:</Text> {prescriptionData.instructions}</Text>}
                        {prescriptionData.preferred_diet && <Text fontSize="13px" color="var(--hx-ink)"><Text as="span" fontWeight="600" color="var(--hx-muted)">Diet:</Text> {prescriptionData.preferred_diet}</Text>}
                        {prescriptionData.preferred_excersise && <Text fontSize="13px" color="var(--hx-ink)"><Text as="span" fontWeight="600" color="var(--hx-muted)">Exercise:</Text> {prescriptionData.preferred_excersise}</Text>}
                      </VStack>
                      {medicalData.visit_status ? (
                        <Badge bg="var(--hx-accent-soft)" color="var(--hx-ink)" borderRadius="4px" px="8px" py="2px" fontSize="13px" textTransform="capitalize">Decision: {medicalData.visit_status}</Badge>
                      ) : (<Text fontSize="13px" color="var(--hx-line)" fontStyle="italic">Pending decision</Text>)}
                    </Box>
                  )}
                </VStack>
              </Box>
            </Box>

            {/* Voice note for the patient */}
            <Box bg="white" border="1px solid #E5E5E5" borderRadius="lg" p="12px" flexShrink={0}>
              <Text fontSize="13px" fontWeight="600" color="#161616" mb="8px">Voice note for the patient</Text>
              <VoiceRecorder value={voice} onChange={setVoice} />
            </Box>

            {/* Doctor Notes */}
            <Box bg="white" border="1px solid #E5E5E5" borderRadius="lg" boxShadow="sm" flexShrink={0}>
              <Flex p="12px 16px" borderBottom="1px solid #E5E5E5" bg="#F1F1F1" align="center">
                <Icon as={FaNotesMedical} color="#111111" mr="8px" />
                <Text fontSize="13px" fontWeight="600" color="#161616">Doctor Clinical Notes</Text>
              </Flex>
              <Box p="12px">
                <Box bg="#F1F1F1" p="12px" borderRadius="6px" border="1px solid #E5E5E5" mb="12px">
                  <Text fontWeight="600" fontSize="13px" mb="6px" color="var(--hx-ink)">{editingNoteIndex !== null ? "Editing Note" : "Add Clinical Observation"}</Text>
                  <Textarea value={newDoctorNote} onChange={(e) => setNewDoctorNote(e.target.value)} placeholder="Type observation or note..." rows={3} fontSize="13px" color="#161616" bg="white" borderRadius="6px" border="1px solid #E5E5E5" _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }} mb="8px" />
                  <HStack spacing="6px" justify="flex-end">
                    {editingNoteIndex !== null && (<Button size="sm" h="30px" variant="ghost" color="var(--hx-muted)" fontSize="13px" _hover={{ bg: "var(--hx-surface-2)" }} onClick={() => { setNewDoctorNote(""); setEditingNoteIndex(null); }}>Cancel</Button>)}
                    <Button bg="var(--hx-accent)" color="white" size="sm" h="30px" px="12px" borderRadius="6px" fontSize="13px" fontWeight="600" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={handleAddDoctorNote} leftIcon={editingNoteIndex !== null ? <EditIcon size={9} /> : <AddIcon size={9} />}>{editingNoteIndex !== null ? "Update Note" : "Add Note"}</Button>
                  </HStack>
                </Box>
                <Box pr="4px">
                  <VStack spacing="8px" align="stretch">
                    {doctorNotes.length > 0 ? (
                      doctorNotes.map((note, index) => (
                        <Box key={note.id || index} p="10px" bg="white" borderRadius="6px" border="1px solid var(--hx-line-soft)" borderLeft="1px solid var(--hx-accent)">
                          <Flex justify="space-between" align="start">
                            <VStack align="start" spacing="3px" flex="1" pr="6px">
                              <Text fontSize="14px" color="var(--hx-ink)" whiteSpace="pre-wrap">{note.text}</Text>
                              <HStack spacing="6px">
                                <Text fontSize="13px" color="var(--hx-muted)">{formatDate(note.timestamp || note.created_at)}</Text>
                                {note.doctor_name && (<Flex bg="var(--hx-accent-soft)" borderRadius="4px" px="4px" py="1px"><Text fontSize="13px" color="var(--hx-ink)" fontWeight="600">Dr. {note.doctor_name}</Text></Flex>)}
                              </HStack>
                            </VStack>
                            <HStack spacing="2px">
                              <IconButton icon={<EditIcon />} size="sm" w="22px" h="22px" minW="22px" variant="ghost" color="#6B6B75" borderRadius="4px" _hover={{ bg: "#eff6ff", color: "#111111" }} onClick={() => handleEditDoctorNote(index)} aria-label="Edit note" />
                              <IconButton icon={<DeleteIcon />} size="sm" w="22px" h="22px" minW="22px" variant="ghost" color="#6B6B75" borderRadius="4px" _hover={{ bg: "#fef2f2", color: "#B91C1C" }} onClick={() => handleDeleteDoctorNote(index)} aria-label="Delete note" />
                            </HStack>
                          </Flex>
                        </Box>
                      ))
                    ) : (<Text color="var(--hx-muted)" fontSize="13px" textAlign="center" py="20px">No clinical notes recorded yet</Text>)}
                  </VStack>
                </Box>
              </Box>
            </Box>
          </VStack>
        </Grid>
      </Box>

      {/* Print Modal */}
      <Modal isOpen={showConsultationSlip} onClose={() => {
        setShowConsultationSlip(false);
        navigate("/opd-consultation");
      }} size="full">
        <ModalOverlay />
        <ModalContent maxW="100%" m={0} borderRadius="0" bg="#F7FAFC">
          <ModalBody p={{ base: 2, md: 6 }}>
            <ConsultationSlip 
              visitData={visitData} 
              prescriptionData={getPrescriptionForSlip()} 
              specialtySections={slipSections}
              onClose={() => {
                setShowConsultationSlip(false);
                navigate("/opd-consultation");
              }} 
            />
          </ModalBody>
        </ModalContent>
      </Modal>

      {/* Add Custom/New ICD-11 Code Modal */}
      <Modal isOpen={isAddIcdModalOpen} onClose={() => setIsAddIcdModalOpen(false)} isCentered size="md">
        <ModalOverlay bg="blackAlpha.600" />
        <ModalContent borderRadius="12px" overflow="hidden" boxShadow="xl">
          <ModalHeader bg="#F1F1F1" borderBottom="1px solid #E5E5E5" py="14px" px="18px">
            <HStack spacing="8px">
              <Icon as={FaStethoscope} color="#111111" />
              <Text fontSize="15px" fontWeight="700" color="#161616">Add New ICD-11 Code</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton top="12px" />
          <ModalBody p="20px">
            <VStack spacing="14px" align="stretch">
              <Text fontSize="13px" color="var(--hx-muted)">
                Register a new diagnosis or condition into the master ICD-11 database. It will immediately be available for selection and saved to this patient.
              </Text>

              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="4px">
                  Category
                </FormLabel>
                <Input
                  placeholder="e.g. Cardiovascular, Respiratory, General..."
                  value={newIcdForm.icd_category}
                  onChange={(e) => setNewIcdForm(prev => ({ ...prev, icd_category: e.target.value }))}
                  fontSize="13px"
                  borderRadius="6px"
                  bg="white"
                  borderColor="#cbd5e1"
                  _focus={{ borderColor: "#111111" }}
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="4px">
                  ICD-11 Code
                </FormLabel>
                <Input
                  placeholder="e.g. BA00, CA22, 1B10..."
                  value={newIcdForm.icd_code}
                  onChange={(e) => setNewIcdForm(prev => ({ ...prev, icd_code: e.target.value }))}
                  fontSize="13px"
                  borderRadius="6px"
                  bg="white"
                  borderColor="#cbd5e1"
                  _focus={{ borderColor: "#111111" }}
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="4px">
                  Condition / Disease Name
                </FormLabel>
                <Input
                  placeholder="e.g. Essential Hypertension, Acute Bronchitis..."
                  value={newIcdForm.condition_name}
                  onChange={(e) => setNewIcdForm(prev => ({ ...prev, condition_name: e.target.value }))}
                  fontSize="13px"
                  borderRadius="6px"
                  bg="white"
                  borderColor="#cbd5e1"
                  _focus={{ borderColor: "#111111" }}
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter bg="#F1F1F1" borderTop="1px solid #E5E5E5" py="12px" px="18px">
            <HStack spacing="10px">
              <Button size="sm" variant="ghost" onClick={() => setIsAddIcdModalOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                bg="#111111"
                color="white"
                _hover={{ bg: "#262629" }}
                leftIcon={<AddIcon />}
                onClick={handleAddNewIcdToMaster}
                isLoading={isSubmittingNewIcd}
                loadingText="Adding..."
              >
                Save & Select Code
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Flex>
  );
};

export default OPDStartExaminationPage;