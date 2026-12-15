import { createContext, useContext, useState } from "react";
import { useAuth } from "./AuthContext";

const PatientFormContext = createContext();

export const PatientFormProvider = ({ children }) => {
  const {user} = useAuth();
  const [formData, setFormData] = useState({
    hospital_id : user.hospital_id,
    // Basic Information (matching backend fields)
    FirstName: "",
    LastName: "",
    DateOfBirth: "",
    consult_doctor_id:"",
    Age: "",
    Gender: "",
    BloodGroup: "",
    Occupation: "",
    MaritalStatus: "",
    SpouseName: "",
    AttenderName: "",
    AttenderPhNo: "",
    InsuranceID: "",
    GovernmentID: "",
    ABHAID: "",
    PreferredLanguage: "",
    Allergies: "",

    // Address fields
    AddressLine1: "",
    AddressLine2: "",
    Landmark: "",
    City: "",
    District: "",
    State: "",
    PostalCode: "",
    Country: "",
    AddressType: "Home",

    // Contact fields
    PhoneNumber: "",
    EmailID: "",
    EmergencyContactName: "",
    EmergencyContactNo: "",
    GuardianName: "",
    GuardianContactNo: "",
    ContactType: "Primary",
    WhatsAppOptIn: true,
    PrivacyConsent: false,

    // Multi-profile fields
    is_main_profile: true,
    relationship: "self",
    parent_patient_id: "",

    // Photo
    photo: null,

    //scheme details
    scheme_id: null,
    valid_from: "",
    valid_to: "",
    scheme_Document: null,
  });
  const [photoPreview, setPhotoPreview] = useState(null);
  const [errors, setErrors] = useState({});

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // clear error on change
    setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const resetForm = () => {
    setFormData({
      hospital_id : user.hospital_id,
      FirstName: "",
      LastName: "",
      DateOfBirth: "",
      consult_doctor_id:"",
      Age: "",
      Gender: "",
      BloodGroup: "",
      Occupation: "",
      MaritalStatus: "",
      SpouseName: "",
      AttenderName: "",
      AttenderPhNo: "",
      InsuranceID: "",
      GovernmentID: "",
      ABHAID: "",
      PreferredLanguage: "",
      Allergies: "",
      is_main_profile: true,
      relationship: "self",
      parent_patient_id: "",
      AddressLine1: "",
      AddressLine2: "",
      Landmark: "",
      City: "",
      District: "",
      State: "",
      PostalCode: "",
      Country: "",
      AddressType: "Home",
      PhoneNumber: "",
      EmailID: "",
      EmergencyContactName: "",
      EmergencyContactNo: "",
      GuardianName: "",
      GuardianContactNo: "",
      ContactType: "Primary",
      WhatsAppOptIn: true,
    PrivacyConsent: false,
      photo: null,
      scheme_id: null,
      valid_from: "",
      valid_to: "",
      scheme_Document: null,
    });
    setPhotoPreview(null);
  };

  return (
    <PatientFormContext.Provider
      value={{
        formData,
        setFormData,
        handleInputChange,
        photoPreview,
        setPhotoPreview,
        resetForm,
        errors,
        setErrors,
      }}
    >
      {children}
    </PatientFormContext.Provider>
  );
};

export const usePatientForm = () => useContext(PatientFormContext);
