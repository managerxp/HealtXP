import { createContext, useContext, useEffect, useState } from "react";
import { masterDataAPI, specializationAPI } from "../utils/api";
import { extractData } from "../utils/extractData";
import axios from "axios";
import { useAuth } from "./AuthContext";

const EmployeeFormContext = createContext();

export const EmployeeFormProvider = ({ children }) => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    hospital_id: user?.hospital_id || "",
    // Basic Information (matching backend fields)
    firstName: "",
    lastName: "",
    gender: "",
    dob: "",
    designation: "",
    specialization: "",
    additional_specializations: "",
    experienceYears: "",
    qualification: "",
    department: "",
    role: [],

    // Address fields
    addressLine1: "",
    addressLine2: "",
    landmark: "",
    city: "",
    district: "",
    state: "",
    postalCode: "",
    country: "",
    addressType: "",

    // Contact fields
    phoneNumber: "",
    emergencyContactName: "",
    emergencyContactNo: "",
    emailId: "",
    guardianName: "",
    guardianContactNo: "",
    contactType: "",
    isActive: true,

    // HR fields
    joiningDate: "",
    employmentType: "full-time",

    // Photo
    photoUrl: null,
    //signature
    signatureUrl: null,

    //bank details
    accountHolderName: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    branchName: "",
  });
  const [photoPreview, setPhotoPreview] = useState(null);
  const [signaturePreview, setSignaturePreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [roles, setRoles] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [qualifications, setQualifications] = useState([]);

  const [loadingRoles, setLoadingRoles] = useState(false);

  const hospital_id = user?.hospital_id;

  useEffect(() => {
    const getRoles = async () => {
      if (!hospital_id) {
        console.error("Hospital ID is required");
        setLoadingRoles(false);
        return;
      }

      setLoadingRoles(true);
      try {
        const [
          rolesRes,
          designationRes,
          departmentsRes,
          specializationsRes,
          qualificationRes,
        ] = await Promise.all([
          masterDataAPI.getAllRoles(hospital_id),
          masterDataAPI.getAllDesignations(hospital_id),
          masterDataAPI.getAllDepartments(hospital_id),
          specializationAPI.getSpecializations(hospital_id),
          axios.get(
            `${import.meta.env.VITE_API_URL}/qualifications?hospital_id=${hospital_id}`,
          ),
        ]);

        // Handle responses safely
        const rolesData = rolesRes.data?.roles || rolesRes.data || [];
        const designationsData =
          designationRes.data?.designations || designationRes.data || [];
        const departmentsData =
          departmentsRes.data?.departments || departmentsRes.data || [];
        const specializationsData =
          specializationsRes.data?.data || specializationsRes.data || [];
        const qualificationsData =
          qualificationRes.data?.qualifications || qualificationRes.data || [];

        setRoles(extractData(rolesData, "role"));
        setDesignations(extractData(designationsData, "designation"));
        setDepartments(extractData(departmentsData, "department"));
        setSpecializations(extractData(specializationsData, "name"));
        setQualifications(
          extractData(qualificationsData, "qualification_name"),
        );
      } catch (error) {
        console.error("Error fetching dropdown data:", error);
        // Set empty arrays on error to prevent further errors
        setRoles([]);
        setDesignations([]);
        setDepartments([]);
        setSpecializations([]);
        setQualifications([]);
      } finally {
        setLoadingRoles(false);
      }
    };
    getRoles();
  }, [hospital_id]);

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
      hospital_id: user?.hospital_id || "",
      // Basic Information (matching backend fields)
      firstName: "",
      lastName: "",
      gender: "",
      dob: "",
      designation: "",
      specialization: "",
      additional_specializations: "",
      experienceYears: "",
      qualification: "",
      department: "",
      role: [],

      // Address fields
      addressLine1: "",
      addressLine2: "",
      landmark: "",
      city: "",
      district: "",
      state: "",
      postalCode: "",
      country: "",
      addressType: "",

      // Contact fields
      phoneNumber: "",
      emergencyContactName: "",
      emergencyContactNo: "",
      emailId: "",
      guardianName: "",
      guardianContactNo: "",
      contactType: "",
      isActive: true,

      // HR fields
      joiningDate: "",
      employmentType: "full-time",

      // Photo
      photoUrl: null,
      //signature
      signatureUrl: null,

      //bank details
      accountHolderName: "",
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      branchName: "",
    });
    setPhotoPreview(null);
  };

  return (
    <EmployeeFormContext.Provider
      value={{
        formData,
        setFormData,
        handleInputChange,
        photoPreview,
        setPhotoPreview,
        signaturePreview,
        setSignaturePreview,
        resetForm,
        errors,
        setErrors,
        roles,
        designations,
        departments,
        specializations,
        qualifications,
        loadingRoles,
      }}
    >
      {children}
    </EmployeeFormContext.Provider>
  );
};

export const useEmployeeForm = () => useContext(EmployeeFormContext);
