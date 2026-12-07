// src/services/surgeryService.js
import axios from 'axios';

const API_BASE_URL = 'http://localhost:6100/api/scheduled-surgeries'; // Adjust port as needed

// Create axios instance with default config
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for auth tokens if needed
api.interceptors.request.use(
  (config) => {
    // You can add authentication tokens here if needed
    // const token = localStorage.getItem('authToken');
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error('API Error:', error);
    if (error.response) {
      // Server responded with error status
      throw new Error(error.response.data.message || 'Server error occurred');
    } else if (error.request) {
      // Request made but no response received
      throw new Error('Network error - please check your connection');
    } else {
      // Something else happened
      throw new Error('An unexpected error occurred');
    }
  }
);

export const surgeryService = {
  async getAllSurgeries(params = {}) {
    const response = await api.get('/', { params });
    return response;
  },

  async getSurgeryById(id) {
    const response = await api.get(`/${id}`);
    return response;
  },

  async createSurgery(surgeryData) {
    const response = await api.post('/create', surgeryData);
    return response;
  },

  async updateSurgery(id, updateData) {
    const response = await api.put(`/${id}`, updateData);
    return response;
  },

  async addPostOpNotes(id, postOpData) {
    const response = await api.patch(`/${id}/post-op-notes`, postOpData);
    return response;
  },

  async deleteSurgery(id) {
    const response = await api.delete(`/${id}`);
    return response;
  },

  async getSurgeriesByPatientId(patientId, status = null) {
    const params = status ? { status } : {};
    const response = await api.get(`/patient/${patientId}`, { params });
    return response;
  }
};

// Alternative mock service for testing if backend is not ready
export const mockSurgeryService = {
  async getAllSurgeries(params = {}) {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock data
    const mockSurgeries = [
      {
        surgery_id: 1,
        patient_id: 'P001',
        patient_first_name: 'John',
        patient_last_name: 'Doe',
        procedure_name: 'Appendectomy',
        procedure_type: 'General Surgery',
        status: 'scheduled',
        priority: 'normal',
        scheduled_date: '2024-01-15',
        scheduled_time: '14:30',
        duration_minutes: 120,
        surgeon_id: 'S001',
        surgeon_first_name: 'Sarah',
        surgeon_last_name: 'Smith',
        room_name: 'Operating Room 1',
        room_code: 'OR1'
      },
      {
        surgery_id: 2,
        patient_id: 'P002',
        patient_first_name: 'Jane',
        patient_last_name: 'Smith',
        procedure_name: 'Knee Replacement',
        procedure_type: 'Orthopedic',
        status: 'completed',
        priority: 'high',
        scheduled_date: '2024-01-10',
        scheduled_time: '09:00',
        duration_minutes: 180,
        surgeon_id: 'S002',
        surgeon_first_name: 'Michael',
        surgeon_last_name: 'Johnson',
        room_name: 'Operating Room 2',
        room_code: 'OR2'
      }
    ];

    // Filter mock data based on params
    let filtered = mockSurgeries;
    if (params.status) {
      filtered = filtered.filter(s => s.status === params.status);
    }
    if (params.patient_id) {
      filtered = filtered.filter(s => 
        s.patient_id.includes(params.patient_id) ||
        `${s.patient_first_name} ${s.patient_last_name}`.toLowerCase().includes(params.patient_id.toLowerCase())
      );
    }

    return {
      success: true,
      data: filtered,
      pagination: {
        currentPage: 1,
        totalPages: 1,
        totalCount: filtered.length,
        hasNext: false,
        hasPrev: false
      }
    };
  },

  async createSurgery(surgeryData) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    return {
      success: true,
      message: 'Surgery scheduled successfully',
      data: { ...surgeryData, surgery_id: Date.now() }
    };
  },

  async updateSurgery(id, updateData) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    return {
      success: true,
      message: 'Surgery updated successfully',
      data: { ...updateData, surgery_id: id }
    };
  },

  async addPostOpNotes(id, postOpData) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    return {
      success: true,
      message: 'Post-operative notes added successfully',
      data: { ...postOpData, surgery_id: id }
    };
  },

  async deleteSurgery(id) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    return {
      success: true,
      message: 'Scheduled surgery deleted successfully'
    };
  }
};

// Export the main service (switch to mockSurgeryService for testing)
export default surgeryService;
// export default mockSurgeryService; // Use this for testing without backend