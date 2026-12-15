//add-patient validations
export const validateBasicInfo = (formData) => {
  const newErrors = {};

  if (!formData.FirstName.trim())
    newErrors.FirstName = "First name is required";
  if (!formData.LastName.trim()) newErrors.LastName = "Last name is required";
  if (!formData.Gender) newErrors.Gender = "Select a gender";
  if (!formData.DateOfBirth)
    newErrors.DateOfBirth = "Date Of Birth is required";
  // if (!formData.consult_doctor_id)
  //   newErrors.consult_doctor_id = "Consulting doctor is required";

  return newErrors;
};

// A mobile number may be typed with spaces, dashes or +91; it must hold 10 to 13 digits.
const validPhone = (v) => /^\d{10,13}$/.test(String(v ?? "").replace(/[\s()-]/g, "").replace(/^\+/, ""));
const inherited = (f) => f.is_main_profile === false && f.parent_patient_id; // family members use the head's contact and address

export const validateContactInfo = (formData) => {
  if (inherited(formData)) return {};
  const e = {};
  if (!formData.PhoneNumber.trim()) e.PhoneNumber = "Mobile number is required";
  else if (!validPhone(formData.PhoneNumber)) e.PhoneNumber = "Enter a valid mobile number (10 digits)";
  if (!formData.PrivacyConsent) e.PrivacyConsent = "The patient must agree to the privacy notice to register";
  const dob = formData.DateOfBirth ? new Date(formData.DateOfBirth) : null;
  if (dob && !isNaN(dob) && (Date.now() - dob.getTime()) / 31557600000 < 18) {
    if (!formData.GuardianName?.trim()) e.GuardianName = "A guardian is required for a patient under 18";
    if (!formData.GuardianContactNo?.trim()) e.GuardianContactNo = "Guardian phone is required for a patient under 18";
  }
  if (formData.EmailID.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(formData.EmailID.trim())) e.EmailID = "Enter a valid email address";
  for (const k of ["EmergencyContactNo", "AttenderPhNo", "GuardianContactNo"]) {
    if (formData[k]?.trim() && !validPhone(formData[k])) e[k] = "Enter a valid phone number";
  }
  return e;
};

export const validateAddressInfo = (formData) => {
  if (inherited(formData)) return {};
  const e = {};
  if (!formData.AddressLine1.trim()) e.AddressLine1 = "Address is required";
  if (!formData.City.trim()) e.City = "City is required";
  if (!formData.State.trim()) e.State = "State is required";
  if (!formData.Country.trim()) e.Country = "Country is required";
  if (!formData.PostalCode.trim()) e.PostalCode = "Postal code is required";
  else if (!/^\d{5,6}$/.test(formData.PostalCode.trim())) e.PostalCode = "Enter a valid 5 or 6-digit postal code";
  return e;
};

// nothing here is needed to register a patient: government, ABHA and insurance IDs can be added later
export const validateIdentificationInfo = () => ({});

//add-employee validations

export const validateEmployeeBasicInfo = (formData) => {
  const newErrors = {};

  // First Name
  if (!formData.firstName.trim()) {
    newErrors.firstName = "First name is required";
  }

  // Last Name
  if (!formData.lastName.trim()) {
    newErrors.lastName = "Last name is required";
  }

  // Gender
  if (!formData.gender) {
    newErrors.gender = "Gender is required";
  }

  // Date of Birth
  if (!formData.dob) {
    newErrors.dob = "Date of birth is required";
  }

  // Designation
  // if (!formData.designation.trim()) {
  //   newErrors.designation = "Designation is required";
  // }

  // Specialization
  // if (!formData.specialization.trim()) {
  //   newErrors.specialization = "Specialization is required";
  // }

  // Experience
  if (!formData.experienceYears.trim()) {
    newErrors.experienceYears = "Experience (in years) is required";
  } else if (isNaN(formData.experienceYears) || formData.experienceYears < 0) {
    newErrors.experienceYears = "Enter a valid number of years";
  }

  // Qualification
  // if (!formData.qualification.trim()) {
  //   newErrors.qualification = "Qualification is required";
  // }

  // Department
  // if (!formData.department.trim()) {
  //   newErrors.department = "Department is required";
  // }

  // Role
  if (!Array.isArray(formData.role) || formData.role.length === 0) {
    newErrors.role = "At least one role must be selected";
  }

  return newErrors;
};

export const validateEmployeeContactInfo = (formData) => {
  const newErrors = {};

  // Phone Number
  if (!formData.phoneNumber.trim()) {
    newErrors.phoneNumber = "Phone number is required";
  } else if (!/^\d{10}$/.test(formData.phoneNumber.trim())) {
    newErrors.phoneNumber = "Enter a valid 10-digit phone number";
  }

  // Emergency Contact Number
  if (!formData.emergencyContactNo.trim()) {
    newErrors.emergencyContactNo = "Emergency contact number is required";
  } else if (!/^\d{10}$/.test(formData.emergencyContactNo.trim())) {
    newErrors.emergencyContactNo = "Enter a valid 10-digit phone number";
  }

  // Email ID
  if (!formData.emailId.trim()) {
    newErrors.emailId = "Email ID is required";
  } else if (
    !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(formData.emailId.trim())
  ) {
    newErrors.emailId = "Enter a valid email address";
  }

  return newErrors;
};

export const validateEmployeeAddressInfo = (formData) => {
  const newErrors = {};

  if (!formData.addressLine1.trim()) {
    newErrors.addressLine1 = "Address Line 1 is required";
  }

  if (!formData.landmark.trim()) {
    newErrors.landmark = "Landmark is required";
  }

  if (!formData.city.trim()) {
    newErrors.city = "City is required";
  }

  if (!formData.district.trim()) {
    newErrors.district = "District is required";
  }

  if (!formData.state.trim()) {
    newErrors.state = "State is required";
  }

  if (!formData.postalCode.trim()) {
    newErrors.postalCode = "Postal code is required";
  } else if (!/^\d{5,6}$/.test(formData.postalCode.trim())) {
    newErrors.postalCode = "Enter a valid 5 or 6-digit postal code";
  }

  if (!formData.country.trim()) {
    newErrors.country = "Country is required";
  }

  return newErrors;
};

export const validateEmployeeBankDetails = (formData) => {
  const newErrors = {};

  if (!formData.accountHolderName.trim()) {
    newErrors.accountHolderName = "Account holder name is required";
  }

  if (!formData.bankName.trim()) {
    newErrors.bankName = "Bank name is required";
  }

  if (!formData.accountNumber.trim()) {
    newErrors.accountNumber = "Account number is required";
  }

  if (!formData.ifscCode.trim()) {
    newErrors.ifscCode = "IFSC code is required";
  }

  if (!formData.branchName.trim()) {
    newErrors.branchName = "Branch name is required";
  }

  return newErrors;
};
