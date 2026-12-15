import { API_ORIGIN } from '../../utils/apiOrigin';
// services/drugService.js
const API_BASE_URL = `${API_ORIGIN}/api`;

export const drugService = {
  // Get all drugs
  getAllDrugs: async (page = 1, limit = 10, search = '') => {
    const response = await fetch(
      `${API_BASE_URL}/drug-master?page=${page}&limit=${limit}&search=${search}`
    );
    return await response.json();
  },

  // Get drug by ID
  getDrugById: async (id) => {
    const response = await fetch(`${API_BASE_URL}/drug-master/${id}`);
    return await response.json();
  },

  // Create new drug
  createDrug: async (drugData) => {
    const response = await fetch(`${API_BASE_URL}/drug-master/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(drugData),
    });
    return await response.json();
  },

  // Update drug
  updateDrug: async (id, drugData) => {
    const response = await fetch(`${API_BASE_URL}/drug-master/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(drugData),
    });
    return await response.json();
  },

  // Delete drug
  deleteDrug: async (id) => {
    const response = await fetch(`${API_BASE_URL}/drug-master/${id}`, {
      method: 'DELETE',
    });
    return await response.json();
  },

  // Search drugs
  searchDrugs: async (query) => {
    const response = await fetch(`${API_BASE_URL}/drug-master/search?query=${query}`);
    return await response.json();
  },
};

export const {
  getAllDrugs,
  getDrugById,
  createDrug,
  updateDrug,
  deleteDrug,
  searchDrugs
} = drugService;