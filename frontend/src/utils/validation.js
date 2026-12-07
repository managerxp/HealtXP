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

export const validateContactInfo = (formData) => {
  // If this is a family sub-profile linked to a parent, contact is inherited automatically
  if (formData.is_main_profile === false && formData.parent_patient_id) {
    return {};
  }

  const newErrors = {};

  // Attender phone number
  if (!formData.AttenderPhNo.trim()) {
    newErrors.AttenderPhNo = "Attender phone number is required";
  }
  //   else if (!/^\d{10}$/.test(formData.AttenderPhNo.trim())) {
  //     newErrors.AttenderPhNo = "Enter a valid 10-digit phone number";
  //   }

  // Primary phone number
  if (!formData.PhoneNumber.trim()) {
    newErrors.PhoneNumber = "Phone number is required";
  }
  //   else if (!/^\d{10}$/.test(formData.PhoneNumber.trim())) {
  //     newErrors.PhoneNumber = "Enter a valid 10-digit phone number";
  //   }

  // Email ID
  if (!formData.EmailID.trim()) {
    newErrors.EmailID = "Email ID is required";
  } else if (
    !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(formData.EmailID.trim())
  ) {
    newErrors.EmailID = "Enter a valid email address";
  }

  // Emergency contact number
  if (!formData.EmergencyContactNo.trim()) {
    newErrors.EmergencyContactNo = "Emergency contact number is required";
  }
  //   else if (!/^\d{10}$/.test(formData.EmergencyContactNo.trim())) {
  //     newErrors.EmergencyContactNo = "Enter a valid 10-digit phone number";
  //   }

  return newErrors;
};

export const validateAddressInfo = (formData) => {
  // If this is a family sub-profile linked to a parent, address is inherited automatically
  if (formData.is_main_profile === false && formData.parent_patient_id) {
    return {};
  }

  const newErrors = {};

  // Address line 1
  if (!formData.AddressLine1.trim()) {
    newErrors.AddressLine1 = "Address Line 1 is required";
  }

  // Landmark
  if (!formData.Landmark.trim()) {
    newErrors.Landmark = "Landmark is required";
  }

  // City
  if (!formData.City.trim()) {
    newErrors.City = "City is required";
  }

  // District
  if (!formData.District.trim()) {
    newErrors.District = "District is required";
  }

  // State
  if (!formData.State.trim()) {
    newErrors.State = "State is required";
  }

  // Postal Code
  if (!formData.PostalCode.trim()) {
    newErrors.PostalCode = "Postal Code is required";
  } else if (!/^\d{5,6}$/.test(formData.PostalCode.trim())) {
    newErrors.PostalCode = "Enter a valid 5 or 6-digit postal code";
  }

  // Country
  if (!formData.Country.trim()) {
    newErrors.Country = "Country is required";
  }

  return newErrors;
};

export const validateIdentificationInfo = (formData) => {
  const newErrors = {};

  if (!formData.GovernmentID.trim()) {
    newErrors.GovernmentID = "Government ID is required";
  }

  return newErrors;
};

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
