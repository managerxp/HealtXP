// src/services/prescriptionService.js
const API_BASE_URL = import.meta.env.VITE_API_URL;

const handleResponse = async (response) => {
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Something went wrong');
  }
  return response.json();
};

export const createPrescription = async (prescriptionData) => {
  const response = await fetch(`${API_BASE_URL}/prescriptions/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(prescriptionData),
  });
  return handleResponse(response);
};

export const getAllPrescriptions = async (params = {}) => {
  const queryParams = new URLSearchParams(params);
  const response = await fetch(`${API_BASE_URL}/prescriptions?${queryParams}`);
  return handleResponse(response);
};

export const getPrescriptionById = async (id) => {
  const response = await fetch(`${API_BASE_URL}/prescriptions/${id}`);
  return handleResponse(response);
};

export const updatePrescription = async (id, prescriptionData) => {
  const response = await fetch(`${API_BASE_URL}/prescriptions/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(prescriptionData),
  });
  return handleResponse(response);
};

export const deletePrescription = async (id) => {
  const response = await fetch(`${API_BASE_URL}/prescriptions/${id}`, {
    method: 'DELETE',
  });
  return handleResponse(response);
};

export const getPrescriptionStats = async () => {
  const response = await fetch(`${API_BASE_URL}/prescriptions/stats`);
  return handleResponse(response);
};

export const getRecentPrescriptions = async (limit = 5) => {
  const response = await fetch(`${API_BASE_URL}/prescriptions/recent?limit=${limit}`);
  return handleResponse(response);
};

export const searchPrescriptions = async (query) => {
  const response = await fetch(`${API_BASE_URL}/prescriptions/search?query=${encodeURIComponent(query)}`);
  return handleResponse(response);
};

export const getPrescriptionsByCasesheetId = async (casesheetId) => {
  const response = await fetch(`${API_BASE_URL}/prescriptions/casesheet/${casesheetId}`);
  return handleResponse(response);
};

export const getPrescriptionsByPatientId = async (patientId) => {
  const response = await fetch(`${API_BASE_URL}/prescriptions/patient/${patientId}`);
  return handleResponse(response);
};