import axios from "axios";

//import { get } from "react-hook-form";

// Use import.meta.env instead of process.env for Vite
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:6100/api";

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add token to requests automatically
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Handle token expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const token = localStorage.getItem("token");

    if (error.response?.status === 401 && token) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

// Patient API calls
export const patientAPI = {
  getAllPatients: (hospital_id) =>
    api.get("/patients", {
      params: { hospital_id },
    }),
  getPatientById: (id, hospital_id) =>
    api.get(`/patients/${id}`, {
      params: { hospital_id },
    }),
  createPatient: (data) => {
    // For FormData (file uploads), we need to set the appropriate content type
    if (data instanceof FormData) {
      return api.post("/patients", data, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
    }
    // For regular JSON data
    return api.post("/patients", data);
  },
  updatePatient: (id, data) => {
    // For FormData (file uploads), we need to set the appropriate content type
    if (data instanceof FormData) {
      return api.put(`/patients/${id}`, data, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
    }
    // For regular JSON data
    return api.put(`/patients/${id}`, data);
  },
  deletePatient: (id) => api.delete(`/patients/${id}`),
};

//feedback API calls
export const feedbackApi = {
  getForm: (token) => api.get(`/feedback/${token}`),
  submit: (payload) => api.post("/feedback/submit", payload),
  generate: (payload) => api.post("/feedback/generate", payload),
  send: (payload) => api.post("/feedback/send", payload),
  getReport: (params) => api.get("/feedback/report", { params }),
};

//employee API calls
export const employeeAPI = {
  createEmployee: (data) => {
    // For FormData (file uploads), we need to set the appropriate content type
    if (data instanceof FormData) {
      return api.post("/employees", data, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
    }
    // For regular JSON data
    return api.post("/employees", data);
  },

  getAllEmployees: (hospital_id) =>
    api.get("/employees", {
      params: { hospital_id },
    }),
  getEmployeeById: (id) => api.get(`/employees/${id}`),
  deleteEmployee: (id) => api.delete(`/employees/${id}`),
  getAllEmployeesWithNameandrole: (hospital_id) =>
    api.get("/employees/getrolename", {
      params: { hospital_id },
    }),
  updateEmployee: (id, data) => {
    // For FormData (file uploads), we need to set the appropriate content type
    if (data instanceof FormData) {
      return api.put(`/employees/${id}`, data, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
    }
    // For regular JSON data
    return api.put(`/employees/${id}`, data);
  },

  getDoctorsFromEmployees: (hospital_id) =>
    api.get("/employees/doctors/all", {
      params: { hospital_id },
    }),
  getEmployeeByRole: (role, hospital_id) =>
    api.get(`/employees/role/${role}`, {
      params: { hospital_id },
    }),
  getHousekeepingEmployees: (designation) =>
    api.get(`/employees/designation`, { params: { designation } }),
  getEmployeesByDepartment: (department) =>
    api.get("/employees/department/list", { params: { department } }),
};

// Doctor API calls
export const doctorAPI = {
  createDoctor: (data) => {
    // For FormData (file uploads), we need to set the appropriate content type
    if (data instanceof FormData) {
      return api.post("/doctors", data, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
    }
    // For regular JSON data
    return api.post("/doctors", data);
  },
  getAllDoctors: () => api.get("/doctors"),
  getDoctorById: (id) => api.get(`/doctors/${id}`),
  deleteDoctor: (id) => api.delete(`/doctors/${id}`),
  updateDoctor: (id, data) => {
    // For FormData (file uploads), we need to set the appropriate content type
    if (data instanceof FormData) {
      return api.put(`/doctors/${id}`, data, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
    }
    // For regular JSON data
    return api.put(`/doctors/${id}`, data);
  },
};

export const masterDataAPI = {
  //Designations
  getAllDesignations: (hospital_id) =>
    api.get(`/designations?hospital_id=${hospital_id}`),
  addDesignation: (data) => api.post("/designations", data),
  updateDesignation: (id, data) => api.put(`/designations/${id}`, data),
  deleteDesignation: (id) => api.delete(`/designations/${id}`),
  getDesignationsByHospital: (hospitalId) =>
    api.get(`/designations/hospital/${hospitalId}`),

  //Departments
  getAllDepartments: (hospital_id) =>
    api.get(`/departments?hospital_id=${hospital_id}`),
  addDepartment: (data) => api.post("/departments", data),
  updateDepartment: (id, data) => api.put(`/departments/${id}`, data),
  deleteDepartment: (id) => api.delete(`/departments/${id}`),

  //Roles
  getAllRoles: (hospital_id) => api.get(`/roles?hospital_id=${hospital_id}`),
  addRole: (data) => api.post("/roles", data),
  updateRole: (id, data) => api.put(`/roles/${id}`, data),
  deleteRole: (id) => api.delete(`/roles/${id}`),
};

export const shiftTemplateAPI = {
  getShiftTemplates: (hospital_id) =>
    api.get("/shifttemplates", {
      params: { hospital_id },
    }),
  addShiftTemplate: (data, hospital_id) =>
    api.post("/shifttemplates", data, {
      params: { hospital_id },
    }),
  updateShiftTemplate: (id, data, hospital_id) =>
    api.put(`/shifttemplates/${id}`, data, {
      params: { hospital_id },
    }),
  deleteShiftTemplate: (id, hospital_id) =>
    api.delete(`/shifttemplates/${id}`, {
      params: { hospital_id },
    }),
  getShiftTemplatesByID: (id) => api.get(`/shifttemplates/id/${id}`),
  getShiftTemplatesByRole: (role, hospital_id) =>
    api.get(`/shifttemplates/${role}`, {
      params: { hospital_id },
    }),
};

//shifts
export const shiftsAPI = {
  // Assign a shift
  assignShift: (payloads, hospital_id) =>
    api.post("/shifts/assign", payloads, {
      params: { hospital_id },
    }),

  // Get shift schedule by ID
  getSchedule: (id) => api.get(`/shifts/schedules/${id}`),

  // Get shift schedule by ID and role
  getScheduleby_id_role: (id, role, hospital_id) =>
    api.get(`/shifts/schedules/${id}/role/${role}`, {
      params: { hospital_id },
    }),

  // Get shift details / roster by schedule ID
  getAllShiftDetailsById: (id) => api.get(`/shifts/schedules/id/${id}`),

  //update Shifts schedule
  updateShiftSchedule: (id, updated_schedule) =>
    api.put(`/shifts/schedule/${id}`, updated_schedule),

  //delete schedule
  deleteSchedule: (id) => api.delete(`/shifts/delete-schedule/${id}`),

  //get all work_locations
  getAllWorkLocations: (hospital_id) =>
    api.get(`/shifts/work-locations`, {
      params: { hospital_id },
    }),

  //update schedule_details
  updateScheduleDetails: (id, data) =>
    api.put(`/shifts/schedule-details/${id}`, data),
};

//specialization
export const specializationAPI = {
  getSpecializations: () => api.get("/specializations"),
};

//work_location
export const workLocationAPI = {
  checkWorkLocationExists: (location_type, ward_code, room_code) =>
    api.get(`/work-locations/check`, {
      params: {
        location_type,
        ward_code,
        room_code,
      },
    }),

  //insertWorkLocation
  createWorkLocation: (location_details) =>
    api.post("/work-locations", location_details),
};

//building master api
export const buildingMasterAPI = {
  addBuilding: (data) => api.post("/building-master/add-building", data),
  getAllBuildings: (hospital_id) =>
    api.get("/building-master", { params: { hospital_id } }),
  deleteBuilding: (id) => api.delete(`/building-master/${id}`),
  getBuildingById: (id) => api.get(`/building-master/${id}`),
  updateBuilding: (id, data) => api.put(`/building-master/${id}`, data),
  //get total no of buildings, wards, rooms for Housekeeping Masterpage
  getTotalCount: () => api.get(`/building-master/total`),
};

//floor master api
export const floorMasterAPI = {
  addFloor: (data) => api.post("/floor-master", data),
  getFloorsByBuildingId: (id) => api.get(`/floor-master/floors/${id}`),
  deleteFloor: (id) => api.delete(`/floor-master/delete/${id}`),
  updateFloor: (id, updated_floor) =>
    api.put(`/floor-master/${id}`, updated_floor),
  getAllFloors: (hospital_id) =>
    api.get(`/floor-master/all`, { params: { hospital_id } }),
};

//ward master API
export const wardMasterAPI = {
  addWard: (data) => api.post("/wards-master", data),
  // Route to get all wards associated with a specific floor
  getWardsByFloorId: (floorId) =>
    api.get(`/wards-master/floors/${floorId}/wards`),
  updateWard: (id, data) => api.put(`/wards-master/${id}`, data),
  deleteWard: (id) => api.delete(`/wards-master/${id}`),
  getAllWards: (hospital_id) =>
    api.get("/wards-master/all", { params: { hospital_id } }),
};

export const categoryAPI = {
  createCategory: (data) => api.post("/category-master", data),
  getAllCategories: () => api.get("/category-master"),
  getCategoryById: (id) => api.get(`/category-master/${id}`),
  updateCategory: (id, data) => api.put(`/category-master/${id}`, data),
  deleteCategory: (id) => api.delete(`/category-master/${id}`),
};

export const itemsCategoryAPI = {
  createCategory: (data) => api.post("/items-category/create", data),
  getAllCategories: (hospital_id) =>
    api.get("/items-category", {
      params: hospital_id ? { hospital_id } : undefined,
    }),
  getCategoryById: (id) => api.get(`/items-category/${id}`),
  updateCategory: (id, data) => api.put(`/items-category/${id}`, data),
  deleteCategory: (id) => api.delete(`/items-category/${id}`),
};

export const ManufacturerAPI = {
  createManufacturer: (data) => api.post("/manufacturer-master", data),
  getAllManufacturers: () => api.get("/manufacturer-master"),
  getManufacturerById: (id) => api.get(`/manufacturer-master/${id}`),
  updateManufacturer: (id, data) => api.put(`/manufacturer-master/${id}`, data),
  deleteManufacturer: (id) => api.delete(`/manufacturer-master/${id}`),
};

export const PurchaseEntryAPI = {
  addPurchaseEntry: (data) => api.post("/purchase-entry", data),
  getAllPurchaseEntries: () => api.get("/purchase-entry"),
  getPurchaseEntryById: (id) => api.get(`/purchase-entry/${id}`),
  updatePurchaseEntry: (id, data) => api.put(`/purchase-entry/${id}`, data),
  deletePurchaseEntry: (id) => api.delete(`/purchase-entry/${id}`),
};

export const EquipmentNameMasterAPI = {
  createEquipmentName: (data) => api.post("/equipmentname-master", data),
  getAllEquipmentNames: () => api.get("/equipmentname-master"),
  // getEquipmentNameById: (id) => api.get(`/equipmentname-master/name/${id}`),
  updateEquipmentName: (id, data) =>
    api.put(`/equipmentname-master/${id}`, data),
  deleteEquipmentName: (id) => api.delete(`/equipmentname-master/${id}`),
};

export const equipmentAPI = {
  addEquipment: (data) => api.post("/equipment-master", data),
  getAllEquipments: () => api.get("/equipment-master"),
  getEquipmentNamesByCategory: (category_id) =>
    api.get(`/equipment-master/category/${category_id}`),
  getEquipmentsByequipmentId: (category_id) =>
    api.get(`/equipment-master/category/equipments/${category_id}`),
  getEquipmentById: (id) => api.get(`/equipment-master/${id}`),
  updateEquipment: (id, data) => api.put(`/equipment-master/${id}`, data),
  deleteEquipment: (id) => api.delete(`/equipment-master/${id}`),
  bulkUpload: (formData) =>
    api.post("/equipment-master/bulk-upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
};

//room master API
export const roomMasterAPI = {
  addRoom: (data) => api.post("/rooms-master", data),
  getRoomsByWardCode: (ward_code) => api.get(`/rooms-master/ward/${ward_code}`),
  updateRoom: (id, data) => api.put(`/rooms-master/${id}`, data),
  deleteRoom: (id) => api.delete(`/rooms-master/${id}`),
  getAllRooms: (hospital_id) =>
    api.get("/rooms-master/rooms-all", { params: { hospital_id } }),
  // getRoomsByFloorCode: (floor_code) =>
  //   api.get(`rooms-master/by-floor-code`, { params: { floor_code } }),
  getRoomsByFloorCode: (floor_code) =>
    api.get(`rooms-master/by-floor-code/${floor_code}`),
  getRoomsByBuildingAndFloor: (building_id, floor_id) =>
    api.get("/rooms-master/by-building-floor", {
      params: { building_id, floor_id },
    }),
  getOperationDashboardRooms: (params) =>
    api.get("/rooms-master/operation-dashboard", { params }),
  getOperationRoomDetails: (id, hospital_id) =>
    api.get(`/rooms-master/operation-dashboard/${id}`, { params: { hospital_id } }),
  updateOtOperationalStatus: (id, operational_status, hospital_id) =>
    api.patch(`/rooms-master/operation-dashboard/${id}/operational-status`, {
      operational_status,
      hospital_id,
    }),
};

// OT Equipment & Availability API
export const otEquipmentAPI = {
  getLookups: (hospital_id) =>
    api.get("/ot-equipment/lookups", { params: { hospital_id } }),
  getRoomEquipment: (roomId, hospital_id) =>
    api.get(`/ot-equipment/rooms/${roomId}`, { params: { hospital_id } }),
  getRequirements: (params) =>
    api.get("/ot-equipment/requirements", { params }),
  createRequirement: (data) =>
    api.post("/ot-equipment/requirements", data),
  updateRequirement: (id, data) =>
    api.put(`/ot-equipment/requirements/${id}`, data),
  deleteRequirement: (id, hospital_id) =>
    api.delete(`/ot-equipment/requirements/${id}`, { params: { hospital_id } }),
  checkAvailability: (payload) =>
    api.post("/ot-equipment/availability-check", payload),
};

// OT Scheduling & Surgery Booking API
export const otBookingAPI = {
  getLookups: (hospital_id) =>
    api.get("/ot-bookings/lookups", { params: { hospital_id } }),
  checkAvailability: (payload) =>
    api.post("/ot-bookings/check-availability", payload),
  getBookings: (params) =>
    api.get("/ot-bookings", { params }),
  getBookingById: (scheduleId, hospital_id) =>
    api.get(`/ot-bookings/${scheduleId}`, { params: { hospital_id } }),
  createBooking: (payload) =>
    api.post("/ot-bookings", payload),
  rescheduleBooking: (scheduleId, payload) =>
    api.put(`/ot-bookings/${scheduleId}/reschedule`, payload),
  transitionStatus: (scheduleId, payload) =>
    api.patch(`/ot-bookings/${scheduleId}/status`, payload),
};

// Pre-Operative Management API
export const otPreopAPI = {
  getQueue: (params) =>
    api.get("/ot-preop/bookings", { params }),
  getWorkspace: (scheduleId, hospital_id) =>
    api.get(`/ot-preop/workspace/${scheduleId}`, { params: { hospital_id } }),
  saveAssessment: (scheduleId, payload) =>
    api.put(`/ot-preop/workspace/${scheduleId}/assessment`, payload),
  saveConsent: (scheduleId, formDataOrPayload) => {
    if (formDataOrPayload instanceof FormData) {
      return api.post(`/ot-preop/workspace/${scheduleId}/consents`, formDataOrPayload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    }
    return api.post(`/ot-preop/workspace/${scheduleId}/consents`, formDataOrPayload);
  },
  reviewInvestigation: (scheduleId, payload) =>
    api.put(`/ot-preop/workspace/${scheduleId}/investigations/review`, payload),
  updateChecklistItem: (scheduleId, configId, payload) =>
    api.put(`/ot-preop/workspace/${scheduleId}/checklist/${configId}`, payload),
  authorizeEmergencyOverride: (scheduleId, payload) =>
    api.post(`/ot-preop/workspace/${scheduleId}/emergency-override`, payload),
  getChecklistConfig: (hospital_id) =>
    api.get("/ot-preop/checklist-config", { params: { hospital_id } }),
  createChecklistConfigItem: (payload) =>
    api.post("/ot-preop/checklist-config", payload),
  updateChecklistConfigItem: (configId, payload) =>
    api.put(`/ot-preop/checklist-config/${configId}`, payload),
};

// Stage 7: Intra-Operative Surgery Management API
export const otIntraopAPI = {
  getQueue: (params) =>
    api.get("/ot-intraop/bookings", { params }),
  getWorkspace: (scheduleId, hospital_id) =>
    api.get(`/ot-intraop/workspace/${scheduleId}`, { params: { hospital_id } }),
  saveOtEntry: (scheduleId, payload) =>
    api.put(`/ot-intraop/workspace/${scheduleId}/entry`, payload),
  updateChecklistItem: (scheduleId, configId, payload) =>
    api.put(`/ot-intraop/workspace/${scheduleId}/checklist/${configId}`, payload),
  saveAnaesthesia: (scheduleId, payload) =>
    api.put(`/ot-intraop/workspace/${scheduleId}/anaesthesia`, payload),
  saveExecution: (scheduleId, payload) =>
    api.put(`/ot-intraop/workspace/${scheduleId}/execution`, payload),
  addResourceSelection: (scheduleId, payload) =>
    api.post(`/ot-intraop/workspace/${scheduleId}/resources`, payload),
  consumeStock: (scheduleId, usageId, payload = {}) =>
    api.post(`/ot-intraop/workspace/${scheduleId}/resources/${usageId}/consume`, payload),
  returnStock: (scheduleId, usageId, payload) =>
    api.post(`/ot-intraop/workspace/${scheduleId}/resources/${usageId}/return`, payload),
  removeSelection: (scheduleId, usageId, hospital_id) =>
    api.delete(`/ot-intraop/workspace/${scheduleId}/resources/${usageId}`, { params: { hospital_id } }),
  finalizeSurgery: (scheduleId, payload) =>
    api.post(`/ot-intraop/workspace/${scheduleId}/finalize`, payload),
  getChecklistConfig: (hospital_id) =>
    api.get("/ot-intraop/checklist-config", { params: { hospital_id } }),
};

// Stage 8: Post-Operative Recovery & Patient Transfer API
export const otPostopAPI = {
  getQueue: (params) =>
    api.get("/ot-postop/bookings", { params }),
  getLocations: (hospital_id) =>
    api.get("/ot-postop/locations", { params: { hospital_id } }),
  getWorkspace: (scheduleId, hospital_id) =>
    api.get(`/ot-postop/workspace/${scheduleId}`, { params: { hospital_id } }),
  admitToRecovery: (scheduleId, payload) =>
    api.post(`/ot-postop/workspace/${scheduleId}/admit`, payload),
  addObservation: (scheduleId, payload) =>
    api.post(`/ot-postop/workspace/${scheduleId}/observations`, payload),
  updateStatus: (scheduleId, payload) =>
    api.patch(`/ot-postop/workspace/${scheduleId}/status`, payload),
  transferPatient: (scheduleId, payload) =>
    api.post(`/ot-postop/workspace/${scheduleId}/transfer`, payload),
};

// Stage 9: Surgery Billing, Service Master & Inventory Integration API
export const otBillingAPI = {
  getPolicy: (hospital_id) =>
    api.get("/ot-billing/policy", { params: { hospital_id } }),
  updatePolicy: (payload) =>
    api.put("/ot-billing/policy", payload),
  getServiceSyncAudit: (hospital_id) =>
    api.get("/ot-billing/service-sync-audit", { params: { hospital_id } }),
  repairServiceSync: (payload) =>
    api.post("/ot-billing/service-sync-repair", payload),
  getSurgeries: (params) =>
    api.get("/ot-billing/surgeries", { params }),
  getSurgeryDetail: (scheduleId, hospital_id) =>
    api.get(`/ot-billing/surgeries/${scheduleId}/detail`, { params: { hospital_id } }),
  billSurgery: (scheduleId, payload) =>
    api.post(`/ot-billing/surgeries/${scheduleId}/bill`, payload),
  getInventoryReconciliation: (params) =>
    api.get("/ot-billing/inventory-reconciliation", { params }),
};

// Stage 10: OT Dashboard, Reports & RBAC API
export const otReportsAPI = {
  getDashboard: (hospital_id) =>
    api.get("/ot-reports/dashboard", { params: { hospital_id } }),
  getUtilization: (params) =>
    api.get("/ot-reports/utilization", { params }),
  getSurgeryReports: (params) =>
    api.get("/ot-reports/surgeries", { params }),
  getOperationalReports: (params) =>
    api.get("/ot-reports/operational", { params }),
  getBillingReferences: (params) =>
    api.get("/ot-reports/billing-references", { params }),
  getRbacMatrix: (hospital_id) =>
    api.get("/ot-reports/rbac/matrix", { params: { hospital_id } }),
  getMyPermissions: (hospital_id) =>
    api.get("/ot-reports/rbac/my-permissions", { params: { hospital_id } }),
  updateRbacMatrix: (payload) =>
    api.put("/ot-reports/rbac/matrix", payload),
};

//bed master API
export const bedMasterAPI = {
  getAllBeds: (hospital_id) =>
    api.get("/beds-master/", {
      params: { hospital_id },
    }),
  createAndAttachBed: (data) => api.post("/beds-master", data),
  deleteBed: (id) => api.delete(`/beds-master/${id}`),
  createMultipleBeds: (bedsData) => api.post(`/beds-master/multiple`, bedsData),
  getBedsHierarchy: (hospital_id) =>
    api.get("/beds-master/hierarchy", {
      params: { hospital_id },
    }),
  updateBed: (id, data) => api.put(`/beds-master/${id}`, data),
  getAllBedsFromAssets: (hospital_id) =>
    api.get("/beds-master/all", {
      params: { hospital_id },
    }),
  getAssetIdsOfBeds: (neededCount) =>
    api.get("/beds-master/beds_asset_id", { params: { neededCount } }),
};

//Food Items Master
export const foodItemMasterAPI = {
  addFoodItem: (data) => api.post("/food-items-master/food-items", data),
  getAllFoodItems: (hospital_id) =>
    api.get("/food-items-master/food-items", {
      params: { hospital_id },
    }),
  updateFoodItem: (id, updatedData) =>
    api.put(`/food-items-master/food-items/${id}`, updatedData),
  deleteFoodItem: (id) => api.delete(`/food-items-master/food-items/${id}`),
};

//Diet type Master
export const dietTypeMasterAPI = {
  addDietType: (data) => api.post("diet-type-master/diet-types", data),
  getAllDietTypes: (hospital_id) =>
    api.get("diet-type-master/diet-types", {
      params: { hospital_id },
    }),
  updateDietType: (id, data) =>
    api.put(`diet-type-master/diet-types/${id}`, data),
  deleteDietType: (id) => api.delete(`diet-type-master/diet-types/${id}`),
};

//Meal Template Master
export const mealTemplateMasterAPI = {
  createMealTemplate: (data) => api.post("meal-template-master", data),
  getAllMealTemplates: (hospital_id) =>
    api.get("meal-template-master", {
      params: { hospital_id },
    }),
  deleteMealTemplate: (id, hospital_id) =>
    api.delete(`meal-template-master/${id}`, {
      params: { hospital_id },
    }),
  updateMealTemplate: (id, data) => api.put(`meal-template-master/${id}`, data),
  getMealTemplatesByDietType: (id) => api.get(`meal-template-master/${id}`),
};

//Diet Prescription
export const dietPrescriptionAPI = {
  createDietPrescription: (data) => api.post("diet-prescription", data),
  getAllDietPrescritions: (queryParams) =>
    api.get(`diet-prescription?${queryParams}`),
};

//Admissions
export const admissionsAPI = {
  getActiveAdmissions: (hospital_id) =>
    api.get("/admissions/active-admissions", {
      params: { hospital_id },
    }),
};

// Inventory, Purchase & Stores
export const storeMasterAPI = {
  getStores: (paramsOrHospitalId) => {
    const params =
      typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null
        ? paramsOrHospitalId
        : paramsOrHospitalId
        ? { hospital_id: paramsOrHospitalId }
        : undefined;
    return api.get("/store-master", { params });
  },
  createStore: (data) => api.post("/store-master", data),
  addStore: (data) => api.post("/store-master", data),
  getAllStores: (paramsOrHospitalId) => {
    const params =
      typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null
        ? paramsOrHospitalId
        : paramsOrHospitalId
        ? { hospital_id: paramsOrHospitalId }
        : undefined;
    return api.get("/store-master", { params });
  },
  getStoreRooms: () => api.get("/rooms-master/store-rooms"),
  updateStore: (id, data) => api.put(`/store-master/${id}`, data),
  deleteStore: (id) => api.delete(`/store-master/${id}`),
  toggleStoreStatus: (id, data) =>
    api.put(`/store-master/toggle-status/${id}`, data),
  getStoresByDepartment: (id, hospital_id) =>
    api.get(`/store-master/by-department/${id}`, {
      params: hospital_id ? { hospital_id } : undefined,
    }),
};

export const storeInchargeAPI = {
  createStoreIncharge: (data) => api.post("/store-incharge", data),
  getStoreIncharges: (params) => api.get("/store-incharge", { params }),
  updateStoreIncharge: (id, data) => api.put(`/store-incharge/${id}`, data),
  deleteStoreIncharge: (id) => api.delete(`/store-incharge/${id}`),
};

export const roomsMasterAPI = {
  getStoreRooms: () => api.get("/rooms-master/store-rooms"),
  getAllRooms: () => api.get("/rooms-master/rooms-all"),
};

export const supplierMasterAPI = {
  addSupplier: (data) => api.post("/supplier-master", data),
  getAllSuppliers: () => api.get("/supplier-master"),
  updateSupplier: (id, data) => api.put(`/supplier-master/${id}`, data),
  deleteSupplier: (id) => api.delete(`/supplier-master/${id}`),
};

export const CategoryMasterAPI = {
  createStockCategory: (data) => api.post("/stock-category-master", data),
  getAllStockCategories: () => api.get("/stock-category-master"),
  getStockCategoryById: (id) => api.get(`/stock-category-master/${id}`),
  updateStockCategory: (id, data) =>
    api.put(`/stock-category-master/${id}`, data),
  deleteStockCategory: (id) => api.delete(`/stock-category-master/${id}`),
};

export const UOMMasterAPI = {
  createUOM: (data) => api.post("/uom-master", data),
  getAllUOM: (paramsOrHospitalId) => {
    let params;
    if (paramsOrHospitalId && typeof paramsOrHospitalId === "object") {
      params = paramsOrHospitalId;
    } else if (paramsOrHospitalId) {
      params = { hospital_id: paramsOrHospitalId };
    }
    return api.get("/uom-master", { params });
  },
  getUOMById: (id) => api.get(`/uom-master/${id}`),
  updateUOM: (id, data) => api.put(`/uom-master/${id}`, data),
  deleteUOM: (id) => api.delete(`/uom-master/${id}`),
};

export const itemMasterAPI = {
  getItems: (paramsOrHospitalId, extraParams = {}) => {
    let params = {};
    if (typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null) {
      params = { ...paramsOrHospitalId };
    } else if (paramsOrHospitalId) {
      params = { hospital_id: paramsOrHospitalId, ...extraParams };
    }
    return api.get("/items-master", { params });
  },
  createItem: (data) => api.post("/items-master", data),
  updateItem: (id, data) => api.put(`/items-master/${id}`, data),
  deleteItem: (id) => api.delete(`/items-master/${id}`),
  getCategories: (paramsOrHospitalId) => {
    const params =
      typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null
        ? paramsOrHospitalId
        : paramsOrHospitalId
        ? { hospital_id: paramsOrHospitalId }
        : undefined;
    return api.get("/items-category", { params });
  },
  getSubcategories: (paramsOrHospitalId) => {
    const params =
      typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null
        ? paramsOrHospitalId
        : paramsOrHospitalId
        ? { hospital_id: paramsOrHospitalId }
        : undefined;
    return api.get("/items-subCategory-master", { params });
  },
  getSubcategoriesByCategory: (categoryId) => api.get(`/items-subCategory-master/category/${categoryId}`),
  getUOMs: (hospital_id) => api.get("/uom-master", { params: { hospital_id } }),

  // Legacy compatibility helpers
  getAllItems: (paramsOrHospitalId, extraParams = {}) => {
    let params = {};
    if (typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null) {
      params = { ...paramsOrHospitalId };
    } else if (paramsOrHospitalId) {
      params = { hospital_id: paramsOrHospitalId, ...extraParams };
    }
    return api.get("/items-master", { params });
  },
  getItemById: (id) => api.get(`/items-master/${id}`),
  getAllItemsWithSpecifications: (hospital_id) =>
    api.get("/items-master/with-specifications", {
      params: { hospital_id },
    }),
  getItemWithSpecifications: (id) =>
    api.get(`/items-master/${id}/with-specifications`),
  getItemsFromStockByStore: (store_id) =>
    api.get(`/items-master/items-from-stock/${store_id}`),
  getassetItems: () => api.get("/items-master/asset-items"),
  getasset_Items_by_cateroryandsubcategory: (category_id, sub_category_id) =>
    api.get(
      `/items-master/asset-items-by-category-subcategory/${category_id}/${sub_category_id}`,
    ),
};

export const purchaseRequisitionAPI = {
  createRequisition: (data) => api.post("/purchase-requisitions", data),
  getAllRequisitions: () => api.get("/purchase-requisitions"),
  getRequisitionById: (id) => api.get(`/purchase-requisitions/${id}`),
  updateRequisition: (id, data) =>
    api.put(`/purchase-requisitions/${id}`, data),
  deleteRequisition: (id) => api.delete(`/purchase-requisitions/${id}`),
  getPendingRequisitions: () => api.get(`/purchase-requisitions/pending`),
  approvePurchaseRequisition: (id, data) =>
    api.post(`/purchase-requisitions/approve/${id}`, data),
  rejectPurchaseRequisition: (id, data) =>
    api.post(`/purchase-requisitions/reject/${id}`, data),
  getApprovedRequisitions: () => api.get(`/purchase-requisitions/approved`),
};

export const purchaseOrderAPI = {
  createPurchaseOrder: (data) =>
    api.post("/Inventory_Purchase_Stores_purchase-orders", data),
  getAllPurchaseOrders: () =>
    api.get("/Inventory_Purchase_Stores_purchase-orders"),
  getPurchaseOrderById: (id) =>
    api.get(`/Inventory_Purchase_Stores_purchase-orders/${id}`),
  updatePurchaseOrder: (id, data) =>
    api.put(`/Inventory_Purchase_Stores_purchase-orders/${id}`, data),
  deletePurchaseOrder: (id) =>
    api.delete(`/Inventory_Purchase_Stores_purchase-orders/${id}`),
  approvePurchaseOrder: (id, data) =>
    api.post(`/Inventory_Purchase_Stores_purchase-orders/approve/${id}`, data),
  rejectPurchaseOrder: (id, data) =>
    api.post(`/Inventory_Purchase_Stores_purchase-orders/reject/${id}`, data),
  getApprovedPurchaseOrders: () =>
    api.get(`/Inventory_Purchase_Stores_purchase-orders/approved`),
  getApprovedPurchaseOrdersGRN_Notclosed: () =>
    api.get(
      `/Inventory_Purchase_Stores_purchase-orders/approved/grn-notclosed`,
    ),
};

export const kitchenAPI = {
  getKitchendashboard: (date, hospital_id) =>
    api.get(`/kitchen/dashboard/${date}`, {
      params: { hospital_id },
    }),
  markMealAsPrepared: (meal_schedule_id) =>
    api.post(`/kitchen/mark-meal-prepared`, {
      meal_schedule_id: meal_schedule_id,
    }),
  markItemAsPrepared: (data, hospital_id) =>
    api.post(`/kitchen/mark-item-prepared`, data, {
      params: { hospital_id },
    }),
  markMealAsDelivered: (mealScheduleId, payload) =>
    api.post(`/kitchen/mark-meal-delivered`, { mealScheduleId, ...payload }),
};

export const itemsSubcategoryMasterAPI = {
  getAllCategories: () => api.get("/items-subCategory-master/categories"),
  getAllSubcategories: (hospital_id) =>
    api.get(`/items-subCategory-master?hospital_id=${hospital_id}`),
  getSubCategoriesByCategory: (category_id) =>
    api.get(`/items-subCategory-master/category/${category_id}`),
  createSubcategory: (data) => api.post(`/items-subCategory-master`, data),
  updateSubcategory: (id, data) =>
    api.put(`/items-subCategory-master/${id}`, data),
  deleteSubcategory: (id) => api.delete(`/items-subCategory-master/${id}`),
};
export const documentsMasterAPI = {
  getAllDocumentsMaster: () =>
    api.get("/documents-master").then((res) => res.data),

  uploadDocument: (formData) =>
    api
      .post("/documents-master/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data),

  updateStatus: (id, is_active) =>
    api
      .put(`/documents-master/status/${id}`, { is_active })
      .then((res) => res.data),

  updateDocument: (id, formData) =>
    api
      .put(`/documents-master/update/${id}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data),

  deleteDocument: (id) =>
    api.delete(`/documents-master/delete/${id}`).then((res) => res.data),
};
export const rateMasterAPI = {
  getAllRates: () => api.get("/rates-master/all"),
  getAllRateswithoutpagination: () => api.get("/rates-master/all"),
  getRateById: (id) => api.get(`/rates-master/${id}`),
  createRate: (data) => api.post("/rates-master", data),
  updateRate: (id, data) => api.put(`/rates-master/${id}`, data),
  toggleStatus: (id, updated_by) =>
    api.put(`/rates-master/${id}/toggle-status`, { updated_by }),
  deleteRate: (id) => api.delete(`/rates-master/${id}`),
};

export const bloodManagementMasterAPI = {
  createDonor: (data) => api.post("/donor/register", data),
  getAllDonors: (hospital_id) =>
    api.get("/donor/get-donors", {
      params: { hospital_id },
    }),
  addScreeningResults: (data) => api.post("/donor/screening", data),
  getDonorsWithLatestScreening: (hospital_id) =>
    api.get("/donor/all-donors-screening-results", {
      params: { hospital_id },
    }),
  deleteDonorAndScreening: (id) =>
    api.delete(`/donor/donor-and-screening/${id}`),
  getEligibleDonors: (hospital_id) =>
    api.get("/donor/eligible", {
      params: { hospital_id },
    }),

  //blood collection
  addBloodCollectionFormDetails: (collection_date) =>
    api.post("/blood/collection-form-details", collection_date),
  getDonorsWithBloodCollectionDetails: (hospital_id) =>
    api.get("/blood/donor-with-collection-details", {
      params: { hospital_id },
    }),
  updateBloodCollection: (id, data) =>
    api.put(`/blood/blood-collection/${id}`, data),

  //get donor and collected blood details(limited)
  getCollectedBloodDetails: (hospital_id) =>
    api.get("/blood/donor-collection-details", {
      params: { hospital_id },
    }),
  //save components to inventory
  storeComponents: (data) => api.post("/blood/store-component-inventory", data),
  //create blood request
  raiseBloodRequest: (data) => api.post("/blood/request", data),
  //get blood requests
  getAllBloodRequests: (hospital_id) =>
    api.get("/blood/blood-requests", {
      params: { hospital_id },
    }),
  //add test results and set blood request status
  addCrossmatchTestResults: (request_id, data, hospital_id) =>
    api.put(`/blood/test-results/${request_id}`, data, {
      params: { hospital_id },
    }),
  //get components from inventory
  getBloodComponentsFromInventory: () => api.get("/blood/components-inventory"),

  //update blood request Status
  updateStatusAndIssue: (data, hospital_id) =>
    api.put("/blood/blood-requests/update-status", data, {
      params: { hospital_id },
    }),

  //get blood inventory stats
  getInventoryStats: (hospital_id) =>
    api.get("/blood/inventory-stats", {
      params: { hospital_id },
    }),

  //get blood donation stats
  getDonationStats: (data) =>
    api.get("/blood/donation-stats", {
      params: data,
    }),

  // Get Full Blood Inventory with Blood Group (for expiry tracking etc.)
  getBloodInventoryExpiry: (hospital_id) =>
    api.get("/blood/inventory-expiry", {
      params: { hospital_id },
    }),

  getBloodBillingDetails: (hospital_id) =>
    api.get("/blood-billing/details", {
      params: { hospital_id },
    }),
};

export const grnAPI = {
  createGRN: (data) => api.post("/grn", data),
  uploadInvoice: (formData) =>
    api.post("/grn/upload-invoice", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  getAllGRN: (params) => api.get("/grn", { params }),
  getGRNById: (id, params) => api.get(`/grn/${id}`, { params }),
  getNextGRNNumber: (params) => api.get("/grn/next-number", { params }),
  getVariantSpecifications: (varientId, params) =>
    api.get(`/grn/variant-specs/${varientId}`, { params }),
  getStock: (params) => api.get("/grn/stock", { params }),
};
export const grnMasterAPI = grnAPI;

export const indentAPI = {
  // Normal indent
  createIndent: (data) =>
    api.post("/Inventory_Purchase_Stores_Indent/create", data),

  getIndentList: (params) =>
    api.get("/Inventory_Purchase_Stores_Indent/list", { params }),

  getIndentDetails: (indent_id) =>
    api.get(`/Inventory_Purchase_Stores_Indent/details/${indent_id}`),

  // Approval module
  getApprovalList: (params) =>
    api.get("/Inventory_Purchase_Stores_Indent/approvals/list", { params }),

  getApprovalDetails: (id) =>
    api.get(`/Inventory_Purchase_Stores_Indent/approvals/details/${id}`),

  approve: (payload) =>
    api.post("/Inventory_Purchase_Stores_Indent/approvals/approve", payload),

  reject: (payload) =>
    api.post("/Inventory_Purchase_Stores_Indent/approvals/reject", payload),

  // Stock Issue module
  getIndentsForIssue: (params) =>
    api.get("/Inventory_Purchase_Stores_Indent/indents-for-issue", { params }),

  getIndentIssueDetails: (indentId) =>
    api.get(
      `/Inventory_Purchase_Stores_Indent/indent-issue-details/${indentId}`,
    ),

  issueStock: (payload) =>
    api.post("/Inventory_Purchase_Stores_Indent/issue-stock", payload),
};

export const stockVerificationAPI = {
  create: (data) =>
    api.post("/Inventory_Purchase_Stores_stock-verification/create", data),

  getAll: (params) =>
    api.get("/Inventory_Purchase_Stores_stock-verification", { params }),

  getById: (id) =>
    api.get(`/Inventory_Purchase_Stores_stock-verification/${id}`),

  getVarianceReport: (params) =>
    api.get("/Inventory_Purchase_Stores_stock-verification/variance-report", {
      params,
    }),
};

export const analyticsAPI = {
  getAnalyticsSummary: (params) =>
    api.get("/Inventory_Purchase_Stores_stock-analytics/summary", { params }),

  getCategoryStockValue: (params) =>
    api.get("/Inventory_Purchase_Stores_stock-analytics/category-stock-value", {
      params,
    }),

  getStoreStockValue: (params) =>
    api.get("/Inventory_Purchase_Stores_stock-analytics/store-stock-value", {
      params,
    }),

  getTopFastMoving: (params) =>
    api.get(
      "/Inventory_Purchase_Stores_stock-analytics/top-fast-moving-items",
      { params },
    ),

  getTopNonMoving: (params) =>
    api.get("/Inventory_Purchase_Stores_stock-analytics/top-non-moving-items", {
      params,
    }),

  getMonthlyGRN: (params) =>
    api.get("/Inventory_Purchase_Stores_stock-analytics/monthly-grn", {
      params,
    }),

  getMonthlyIssues: (params) =>
    api.get("/Inventory_Purchase_Stores_stock-analytics/monthly-issues", {
      params,
    }),
};

export const assetCategoryAPI = {
  getAll: () => api.get("/asset-master"),
  add: (data) => api.post("/asset-master", data),
  update: (id, data) => api.put(`/asset-master/${id}`, data),
  delete: (id) => api.delete(`/asset-master/${id}`),
  toggleStatus: (id, data) =>
    api.put(`/asset-master/toggle-status/${id}`, data),
};

export const assetMasterAPI = {
  getAll: () => api.get("/asset-master/get-all-assets"),
  add: (data) => api.post("/asset-master/add-asset", data),
  update: (id, data) => api.put(`/asset-master/update-asset/${id}`, data),
  delete: (id) => api.delete(`/asset-master/delete-asset/${id}`),
  getAssetLocation: (id) => api.get(`/asset-master/get-asset-location/${id}`),
  assignAssetLocation: (id, data) =>
    api.put(`/asset-master/assign-asset-location/${id}`, data),
  getAssetsforAMC: (params) =>
    api.get("/asset-master/get-assets-for-amc", { params }),
  getAssetsforAMCEdit: (params) =>
    api.get("/asset-master/get-assets-for-amc-edit", { params }),
  getAssetById: (id) => api.get(`/asset-master/get-asset-by-id/${id}`),
};

export const pmFrequencyAPI = {
  getAll: () => api.get("/pm-frequency"),
  add: (data) => api.post("/pm-frequency", data),
  update: (id, data) => api.put(`/pm-frequency/${id}`, data),
  delete: (id) => api.delete(`/pm-frequency/${id}`),
  toggleStatus: (id, data) =>
    api.put(`/pm-frequency/toggle-status/${id}`, data),
};

export const pmScheduleAPI = {
  getAll: () => api.get("/pm-schedule"),
  add: (data) => api.post("/pm-schedule", data),
  update: (id, data) => api.put(`/pm-schedule/${id}`, data),
  delete: (id) => api.delete(`/pm-schedule/${id}`),
  toggleStatus: (id, data) => api.put(`/pm-schedule/toggle-status/${id}`, data),
};

export const pmEngineerAssignmentAPI = {
  getAll: () => api.get("/pm-engineer-assignment"),
  add: (data) => api.post("/pm-engineer-assignment", data),
  update: (id, data) => api.put(`/pm-engineer-assignment/${id}`, data),
  toggleStatus: (id, data) =>
    api.put(`/pm-engineer-assignment/toggle-status/${id}`, data),
  delete: (id, data) => api.delete(`/pm-engineer-assignment/${id}`, { data }),
};

export const pmexecutionAPI = {
  getAssignedPMTasks: (userId) =>
    api.get(`/pm-execution/assigned-tasks/${userId}`),
  startPM: (data) => api.post("/pm-execution/start-pm", data),
  getPMExecutionDetails: (id) => api.get(`/pm-execution/details/${id}`),
  savePMProgress: (maintenance_log_id, payload) =>
    api.put(`/pm-execution/save-progress/${maintenance_log_id}`, payload),
  completePM: (maintenance_log_id, payload) =>
    api.put(`/pm-execution/complete/${maintenance_log_id}`, payload),
};

export const breakdownAPI = {
  registerBreakdown: (payload) => api.post("/breakdown/register", payload),

  getOpenBreakdowns: () => api.get("/breakdown/open"),

  getBreakdownDetails: (breakdown_id) =>
    api.get(`/breakdown/details/${breakdown_id}`),

  assignBreakdown: (breakdown_id, payload) =>
    api.put(`/breakdown/assign/${breakdown_id}`, payload),

  getEngineerBreakdowns: () => api.get("/breakdown/engineer"),

  startBreakdownWork: (breakdown_id, payload) =>
    api.put(`/breakdown/start/${breakdown_id}`, payload),

  closeBreakdown: (breakdown_id, payload) =>
    api.put(`/breakdown/close/${breakdown_id}`, payload),
};

export const calibrationAPI = {
  createEntry: (payload) => api.post("/calibration/entry", payload),

  getCompletedCalibrations: () => api.get("/calibration/completed"),

  uploadCertificate: (calibration_id, formData) =>
    api
      .post(`/calibration/upload-certificate/${calibration_id}`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      })
      .then((res) => res.data),

  getCertificate: (calibration_id) =>
    api.get(`/calibration/certificate/${calibration_id}`),

  downloadCertificate: (calibration_id) =>
    api.get(`/calibration/download-certificate/${calibration_id}`),

  deleteCertificate: (calibration_id, payload) =>
    api.delete(`/calibration/delete-certificate/${calibration_id}`, {
      data: payload,
    }),

  getCalibrationDueReport: () => api.get("/calibration/due-report"),

  getCalibrationViewDetails: (calibration_id) =>
    api.get(`/calibration/view-details/${calibration_id}`),
};

export const vendormasterAPI = {
  getVendors: (paramsOrHospitalId, extraParams = {}) => {
    let params = {};
    if (typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null) {
      params = { ...paramsOrHospitalId };
    } else if (paramsOrHospitalId) {
      params = { hospital_id: paramsOrHospitalId, ...extraParams };
    }
    return api.get("/vendor-master", { params });
  },
  getAllVendors: (paramsOrHospitalId, extraParams = {}) => {
    let params = {};
    if (typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null) {
      params = { ...paramsOrHospitalId };
    } else if (paramsOrHospitalId) {
      params = { hospital_id: paramsOrHospitalId, ...extraParams };
    }
    return api.get("/vendor-master", { params });
  },
  createVendor: (data) => api.post("/vendor-master", data),
  addVendor: (data) => api.post("/vendor-master", data),
  updateVendor: (id, data) => api.put(`/vendor-master/${id}`, data),
  deleteVendor: (id) => api.delete(`/vendor-master/${id}`),
  toggleStatus: (id, data) =>
    api.put(`/vendor-master/${id}`, data),
  getActiveVendors: (hospital_id) =>
    api.get("/vendor-master", {
      params: { ...(hospital_id ? { hospital_id } : {}), is_active: true, limit: 1000 },
    }),
  getsupplierVendors: (hospital_id) =>
    api.get("/vendor-master", {
      params: { ...(hospital_id ? { hospital_id } : {}), is_active: true, limit: 1000 },
    }),
  getServiceProviderVendors: (hospital_id) =>
    api.get("/vendor-master", {
      params: { ...(hospital_id ? { hospital_id } : {}), is_active: true, limit: 1000 },
    }),
  getAmcProviderVendors: (hospital_id) =>
    api.get("/vendor-master", {
      params: { ...(hospital_id ? { hospital_id } : {}), is_active: true, limit: 1000 },
    }),
  getCalibrationProviderVendors: (hospital_id) =>
    api.get("/vendor-master", {
      params: { ...(hospital_id ? { hospital_id } : {}), is_active: true, limit: 1000 },
    }),
};
export const vendorMasterAPI = vendormasterAPI;

export const itemSpecsParameterAPI = {
  getAllParameters: (paramsOrHospitalId, extraParams = {}) => {
    let params = {};
    if (typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null) {
      params = { ...paramsOrHospitalId };
    } else if (paramsOrHospitalId) {
      params = { hospital_id: paramsOrHospitalId, ...extraParams };
    }
    return api.get("/item-specs-parameter", { params });
  },
  createParameter: (data) => api.post("/item-specs-parameter", data),
  updateParameter: (id, data) => api.put(`/item-specs-parameter/${id}`, data),
  deleteParameter: (id) => api.delete(`/item-specs-parameter/${id}`),
};

export const itemSpecsTemplateAPI = {
  getTemplates: (paramsOrHospitalId, extraParams = {}) => {
    let params = {};
    if (typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null) {
      params = { ...paramsOrHospitalId };
    } else if (paramsOrHospitalId) {
      params = { hospital_id: paramsOrHospitalId, ...extraParams };
    }
    return api.get("/item-specs-template", { params });
  },
  getTemplateFields: (params) =>
    api.get("/item-specs-template-fields", { params }),
  getAllTemplates: (paramsOrHospitalId, extraParams = {}) => {
    let params = {};
    if (typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null) {
      params = { ...paramsOrHospitalId };
    } else if (paramsOrHospitalId) {
      params = { hospital_id: paramsOrHospitalId, ...extraParams };
    }
    return api.get("/item-specs-template", { params });
  },
  createTemplate: (data) => api.post("/item-specs-template", data),
  updateTemplate: (id, data) => api.put(`/item-specs-template/${id}`, data),
  deleteTemplate: (id) => api.delete(`/item-specs-template/${id}`),
};

export const itemSpecsTemplateFieldsAPI = {
  getAllFields: (paramsOrHospitalId, extraParams = {}) => {
    let params = {};
    if (typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null) {
      params = { ...paramsOrHospitalId };
    } else if (paramsOrHospitalId) {
      params = { hospital_id: paramsOrHospitalId, ...extraParams };
    }
    return api.get("/item-specs-tempfeilds", { params });
  },
  createField: (data) => api.post("/item-specs-tempfeilds", data),
  updateField: (id, data) => api.put(`/item-specs-tempfeilds/${id}`, data),
  deleteField: (id) => api.delete(`/item-specs-tempfeilds/${id}`),
};

export const itemVarientAPI = {
  getVariants: (paramsOrHospitalId, extraParams = {}) => {
    let params = {};
    if (typeof paramsOrHospitalId === "object" && paramsOrHospitalId !== null) {
      params = { ...paramsOrHospitalId };
    } else if (paramsOrHospitalId) {
      params = { hospital_id: paramsOrHospitalId, ...extraParams };
    }
    return api.get("/item-varient", { params });
  },
  createVariant: (data) => api.post("/item-varient", data),
  updateVariant: (id, data) => api.put(`/item-varient/${id}`, data),
  deleteVariant: (id) => api.delete(`/item-varient/${id}`),
};

export const amccontractAPI = {
  createAMCContract: (data) => api.post("/amc-contract/create", data),
  getActiveAMCContracts: () => api.get("/amc-contract/get-active-contracts"),
  getAMCContractDetailsById: (id) =>
    api.get(`/amc-contract/get-amc-contract-details/${id}`),
  remapAMCAssets: (id, data) =>
    api.put(`/amc-contract/remap-assets/${id}`, data),
  getAMCExpiryReminder: () => api.get("/amc-contract/get-amc-expiry-reminder"),
  getAMCRenewalData: (id) =>
    api.get(`/amc-contract/get-amc-renewal-data/${id}`),
  renewAMCContract: (id, data) =>
    api.put(`/amc-contract/renew-amc-contract/${id}`, data),
};

export const assetmovementandtrackingAPI = {
  transferAssetLocation: (data) =>
    api.post("/asset-movement-and-tracking/transfer", data),
  logAssetVerification: (data) =>
    api.post("/asset-movement-and-tracking/log-asset-verification", data),
  getAssetFullHistory: (id) =>
    api.get(`/asset-movement-and-tracking/get-asset-full-history/${id}`),
};

export const assetdisposalAPI = {
  getassetsforDisposal: () =>
    api.get("/asset-disposal/get-assets-for-disposal"),
  getassetdetailsforDisposalbyId: (id) =>
    api.get(`/asset-disposal/get-asset-details-for-disposal/${id}`),
  createAssetDisposalRequest: (data) =>
    api.post("/asset-disposal/create-asset-disposal-request", data),
  getMyDisposalRequests: (id) =>
    api.get(`/asset-disposal/get-my-disposal-requests/${id}`),
  getPendingDisposalRequests: () =>
    api.get("/asset-disposal/get-pending-disposal-requests"),
  approveRejectDisposalRequest: (id, data) =>
    api.put(`/asset-disposal/approve-reject-disposal-request/${id}`, data),
  getDisposalHistory: () => api.get("/asset-disposal/get-disposal-history"),
};

export const schemeMasterAPI = {
  getAllSchemes: () => api.get("/scheme-master"),
  addScheme: (data) => api.post("/scheme-master", data),
  updateScheme: (id, data) => api.put(`/scheme-master/${id}`, data),
  deleteScheme: (id) => api.delete(`/scheme-master/${id}`),
};

export const patientSchemeMappingAPI = {
  getAllMappings: () =>
    api.get("/patient-scheme-mapping").then((res) => res.data), // return whole object

  addMapping: (formData) =>
    api
      .post("/patient-scheme-mapping", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data),

  updateMapping: (id, formData) =>
    api
      .put(`/patient-scheme-mapping/${id}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data),

  updateStatus: (id, is_active) =>
    api
      .patch(`/patient-scheme-mapping/status/${id}`, { is_active })
      .then((res) => res.data),

  deleteMapping: (id) =>
    api.delete(`/patient-scheme-mapping/${id}`).then((res) => res.data),
};

// Lab Test Category Master API
export const labTestCategoryAPI = {
  createTestCategory: (data) => api.post("/lab-test-category", data),
  getAllTestCategories: (hospital_id) =>
    api.get(`/lab-test-category/?hospital_id=${hospital_id}`),
  getTestCategoryById: (id) => api.get(`/lab-test-category/${id}`),
  updateTestCategory: (id, data) => api.put(`/lab-test-category/${id}`, data),
  deleteTestCategory: (id) => api.delete(`/lab-test-category/${id}`),
};

export const lonicCodesAPI = {
  getAllLonicCodes: (params) => api.get("/lonic-codes", { params }),
  getLonicCodesByClass: (params) =>
    api.get("/lonic-codes/by-class", { params }),
};
//Insurance Master API
export const InsuranceMasterAPI = {
  createInsurance: (data) => api.post("/insurance-master", data),
  getAllInsurances: () => api.get("/insurance-master"),
  getInsuranceById: (id) => api.get(`/insurance-master/${id}`),
  updateInsurance: (id, data) => api.put(`/insurance-master/${id}`, data),
  deleteInsurance: (id) => api.delete(`/insurance-master/${id}`),
};

//Insurance Plan API
export const InsurancePlanAPI = {
  createPlan: (data) => api.post("/insurance-plan-master", data),
  getAllPlans: () => api.get("/insurance-plan-master"),
  getPlanById: (id) => api.get(`/insurance-plan-master/${id}`),
  getPlansByInsuranceId: (insurance_id) =>
    api.get(`/insurance-plan-master/by-insurance/${insurance_id}`),
  updatePlan: (id, data) => api.put(`/insurance-plan-master/${id}`, data),
  deletePlan: (id) => api.delete(`/insurance-plan-master/${id}`),
};

//Insurance Policy Rule API
export const InsurancePolicyRuleAPI = {
  createRule: (data) => api.post("/insurance-policy-rules", data),
  getAllRules: () => api.get("/insurance-policy-rules"),
  getRuleById: (id) => api.get(`/insurance-policy-rules/${id}`),
  updateRule: (id, data) => api.put(`/insurance-policy-rules/${id}`, data),
  deleteRule: (id) => api.delete(`/insurance-policy-rules/${id}`),
};

//Insurance Procedure Limit API
export const InsuranceProcedureLimitAPI = {
  createLimit: (data) => api.post("/insurance-procedure-limit", data),
  getAllLimits: () => api.get("/insurance-procedure-limit"),
  getLimitById: (id) => api.get(`/insurance-procedure-limit/${id}`),
  updateLimit: (id, data) => api.put(`/insurance-procedure-limit/${id}`, data),
  deleteLimit: (id) => api.delete(`/insurance-procedure-limit/${id}`),
};

//Patient Insurance mapping API
export const PatientInsuranceAPI = {
  createPolicy: (data) => api.post("/patient-insurance-mapping", data),
  updatePolicy: (id, data) => api.put(`/patient-insurance-mapping/${id}`, data),
  deletePolicy: (id) => api.delete(`/patient-insurance-mapping/${id}`),
  getPoliciesByPatient: (patientId) =>
    api.get(`/patient-insurance-mapping/by-patient/${patientId}`),
};

//Patient Insurance Document API
export const DocumentAPI = {
  uploadDocument: (formData) =>
    api.post("/patient-insurance-documents", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  getDocumentsByPolicyId: (policyId) =>
    api.get(`/patient-insurance-documents/${policyId}`),

  deleteDocument: (documentId) =>
    api.delete(`/patient-insurance-documents/${documentId}`),
};

// Pre-Auth API
export const PreAuthAPI = {
  createDraft: (data) => api.post("/preauth", data),

  getById: (id) => api.get(`/preauth/${id}`),

  updateDraft: (id, data) => api.put(`/preauth/${id}`, data),
  getEditDataByPatient: (patientId) =>
    api.get(`/preauth/edit-by-patient-id/${patientId}`),

  getDrafts: () => api.get("/preauth/drafts"),
  submit: (preauthId, userId) =>
    api.post(`/preauth/${preauthId}/submit`, {
      user_id: userId,
    }),
};

// Pre-Auth Status Log API
export const PreAuthStatusAPI = {
  getLog: (preauthId) => api.get(`/preauth-status/${preauthId}/status-log`),
};

// Pre-Auth Documents API
export const PreAuthDocumentAPI = {
  upload: (formData) =>
    api.post("/preauth-documents", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    }),

  getByPreAuthId: (preauthId) => api.get(`/preauth-documents/${preauthId}`),

  delete: (documentId) => api.delete(`/preauth-documents/${documentId}`),
};

export const PreAuthQueryAPI = {
  raise: (data) => api.post("/preauth-query", data),
  respond: (queryId, data) =>
    api.put(`/preauth-query/${queryId}/respond`, data),
  getpatientsforpreauthquery: () => api.get("/preauth-query/patients"),
  getpreauthqueriesbypatient: (patientId) =>
    api.get(`/preauth-query/patient/${patientId}`),
};

export const PreAuthApprovalAPI = {
  save: (data) => api.post("/preauth-approval", data),
  getPatientsForPreauthApproval: () => api.get("/preauth-approval/patients"),
  getPendingApprovalsByPatient: (patientId) =>
    api.get(`/preauth-approval/patient/${patientId}/pending`),
  getApprovedPreAuthsByPatient: (patientId) =>
    api.get(`/preauth-approval/patient/${patientId}/approved`),
};

export const PreAuthEnhancementAPI = {
  submit: (data) => api.post("/preauth-enhancement", data),
  update: (id, data) => api.put(`/preauth-enhancement/${id}`, data),
  getpendingEnhancementsbyPatient: (patientId) =>
    api.get(`/preauth-enhancement/patient/pending/${patientId}`),
  getprocessedenhancementsbyPatient: (patientId) =>
    api.get(`/preauth-enhancement/patient/processed/${patientId}`),
};

export const ClaimAPI = {
  // Claim Tracking
  createClaim: (data) => api.post("/claims", data),
  updateClaim: (id, data) => api.put(`/claims/${id}`, data),
  getAllClaims: () => api.get("/claims"),
  getClaimById: (id) => api.get(`/claims/${id}`),
  deleteClaim: (id) => api.delete(`/claims/${id}`),

  // Dropdown data
  getPatientsforClaims: () => api.get("/claims/patients"),
  getPreAuthsByPatient: (patientId) => api.get(`/claims/preauths/${patientId}`),
};

export const InsuranceReportsAPI = {
  getReceivableReport: () => api.get("/insurance-reports/receivable"),
  getPendingClaimsReport: () => api.get("/insurance-reports/pending-claims"),
  getDeductionAnalysisReport: () =>
    api.get("/insurance-reports/deduction-analysis"),
};

export const CSSDMastersAPI = {
  // instrument master
  getInstruments: () => api.get("/cssd-masters/instruments"),
  createInstrument: (data) => api.post("/cssd-masters/instruments", data),
  updateInstrument: (id, data) =>
    api.put(`/cssd-masters/instruments/${id}`, data),

  // sterilizer master
  getSterilizers: () => api.get("/cssd-masters/sterilizers"),
  createSterilizer: (data) => api.post("/cssd-masters/sterilizers", data),
  updateSterilizer: (id, data) =>
    api.put(`/cssd-masters/sterilizers/${id}`, data),
};

export const CSSDAPI = {
  // receipts
  createReceipt: (data) => api.post("/cssd/receipts", data),
  getReceipts: (params) => api.get("/cssd/receipts", { params }),
  getReceiptById: (id) => api.get(`/cssd/receipts/${id}`),
  updateReceipt: (id, data) => api.put(`/cssd/receipts/${id}`, data),
  // inspections & packaging
  createInspection: (data) => api.post("/cssd/inspections", data),
  updateInspection: (id, data) => api.put(`/cssd/inspections/${id}`, data),
  getInspections: (params) => api.get("/cssd/inspections", { params }),
  getPendingReceiptItems: (params) =>
    api.get("/cssd/pending-receipt-items", { params }),
  // Sterilization & Batch Management
  createBatch: (data) => api.post("/cssd/batches", data),
  updateBatch: (id, data) => api.put(`/cssd/batches/${id}`, data),
  getBatches: (params) => api.get("/cssd/batches", { params }),
  getBatchById: (id) => api.get(`/cssd/batches/${id}`),
  getPendingPackages: (params) => api.get("/cssd/pending-packages", { params }),
  // Validation & QA
  createIndicatorTest: (data) => api.post("/cssd/indicator-tests", data),
  updateIndicatorTest: (id, data) =>
    api.put(`/cssd/indicator-tests/${id}`, data),
  getIndicatorTests: (params) => api.get("/cssd/indicator-tests", { params }),
  //Storage & Inventory
  createInventoryEntry: (data) => api.post("/cssd/inventory", data),
  getInventory: (params) => api.get("/cssd/inventory", { params }),
  updateInventory: (id, data) => api.put(`/cssd/inventory/${id}`, data),
  // Issue & Distribution
  createIssue: (data) => api.post("/cssd/issues", data),
  acknowledgeIssue: (id, data) => api.put(`/cssd/issues/${id}`, data),
  getIssues: (params) => api.get("/cssd/issues", { params }),
  updateIssues: (id, data) => api.put(`/cssd/issues/inventory/${id}`, data),
  // Recall & Traceability
  createRecall: (data) => api.post("/cssd/recalls", data),
  resolveRecall: (id, data) => api.put(`/cssd/recalls/${id}`, data),
  getRecalls: (params) => api.get("/cssd/recalls", { params }),
  getAuditLogs: (params) => api.get("/cssd/audit-logs", { params }),
  // Dashboard & Reporting
  getDashboardStats: () => api.get("/cssd/dashboard-stats"),
  getDashboardStatsByDateRange: (params) =>
    api.get("/cssd/dashboard-stats/range", { params }),
};

//ProcedureMastersAPI
export const ProcedureMastersAPI = {
  // Procedure types
  getProcedures: () => api.get("/procedures/masters/procedures"),
  createProcedure: (data) => api.post("/procedures/masters/procedures", data),
  updateProcedure: (id, data) =>
    api.put(`/procedures/masters/procedures/${id}`, data),
  getProcedureEquipments: () => api.get("/procedures/equipments"),
};

//ProcedureAPI
export const ProcedureAPI = {
  getPatientsWithoutCasesheet: () =>
    api.get("/procedures/patients-without-casesheet"),
  // Orders (Step 1)
  createOrder: (data) => api.post("/procedures/orders", data),
  getOrders: (params) => api.get("/procedures/orders", { params }),
  getOrderById: (id) => api.get(`/procedures/orders/${id}`),
  updateOrder: (id, data) => api.put(`/procedures/orders/${id}`, data),

  // Sessions (Steps 2 & 4)
  scheduleSessions: (data) => api.post("/procedures/sessions/schedule", data),
  getSessions: (params) => api.get("/procedures/sessions", { params }),
  updateSession: (id, data) => api.put(`/procedures/sessions/${id}`, data),
  startSession: (id) => api.patch(`/procedures/sessions/${id}/start`),
  completeSession: (id, data) => {
    if (data instanceof FormData) {
      const config = {
        headers: {
          "Content-Type": undefined,
        },
      };
      return api.patch(`/procedures/sessions/${id}/complete`, data, config);
    }
    return api.patch(`/procedures/sessions/${id}/complete`, data);
  },
  // Results (Step 5)
  addResult: (data) => api.post("/procedures/results", data),
  getResult: (sessionId) => api.get(`/procedures/results/${sessionId}`),

  //get procedure sessions and session results for an order based on order id
  getResultsByOrderId: (orderId) =>
    api.get(`/procedures/results/order/${orderId}`),
};

// ── CMS – Complaint Management System ────────────────────────────────────────
export const complaintAPI = {
  // CRUD — accepts plain object or FormData (when images are attached)
  create: (data) => {
    if (data instanceof FormData) {
      return api.post("/complaints/create", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    }
    return api.post("/complaints/create", data);
  },
  getAll: (params) => api.get("/complaints", { params }),
  getById: (id) => api.get(`/complaints/${id}`),

  // Workflow
  assign: (data) => api.put("/complaints/assign", data),
  updateStatus: (data) => api.put("/complaints/update-status", data),
  addComment: (data) => api.post("/complaints/comment", data),

  // OTP
  verifyOtp: (data) => api.post("/complaints/verify-otp", data),
  resendOtp: (data) => api.post("/complaints/resend-otp", data),

  // Meta / lookups
  getEmployees: () => api.get("/complaints/meta/employees"),
  getDepartments: () => api.get("/complaints/meta/departments"),

  // Analytics
  getAnalytics: () => api.get("/complaints/analytics"),
};

export const leaveTypeAPI = {
  createLeaveType: (data) => api.post("/leave-type/create", data),

  getAllLeaveTypes: () => api.get("/leave-type"),

  updateLeaveType: (id, data) => api.put(`/leave-type/${id}`, data),

  deleteLeaveType: (id) => api.delete(`/leave-type/${id}`),
};
export const leaveCreditAPI = {
  // Credit Leave
  creditLeave: (data) => api.post("/credit-leave/create", data),

  // Employee Summary (One row per employee)
  getLeaveBalances: () => api.get("/credit-leave"),

  // Leave Balance Details of selected employee
  getEmployeeLeaveBalances: (employeeId) =>
    api.get(`/credit-leave/employee/${employeeId}`),

  // Credit History Summary (One row per employee)
  getCreditHistory: () => api.get("/credit-leave/history"),

  // Credit History Details of selected employee
  getEmployeeCreditHistory: (employeeId) =>
    api.get(`/credit-leave/history/${employeeId}`),
};

export const leaveApplicationAPI = {
  applyLeave: (data) => api.post("/leave-apply/create", data),

  getMyApplications: () => api.get("/leave-apply/my"),

  updateApplication: (id, data) => api.put(`/leave-apply/${id}`, data),

  cancelApplication: (id) => api.patch(`/leave-apply/${id}/cancel`),
};

export const stockAPI = {
  // Get Grouped Stock (Grouped by item_id and item_varient_id with batches)
  getGroupedStock: (params) => api.get("/stock", { params }),

  // Get High-Level Stock Metrics & KPIs
  getStockMetrics: (params) => api.get("/stock/metrics", { params }),

  // Get All Stock Batches (Flat list for ledger / batch audit)
  getAllBatches: (params) => api.get("/stock/batches", { params }),

  // Get Batches for a specific Item and Variant
  getBatchesForItemVariant: (itemId, variantId, params) =>
    api.get(`/stock/item/${itemId}/variant/${variantId}/batches`, { params }),

  // Update or Adjust Stock Batch (Quantity, Selling Price)
  updateStockBatch: (id, data) => api.put(`/stock/${id}`, data),
};

export const nonAssetTransferAPI = {
  // Transfer Requests
  getTransferRequests: (params) => api.get("/non-asset-transfers", { params }),
  getTransferRequestById: (id) => api.get(`/non-asset-transfers/${id}`),
  createTransferRequest: (data) => api.post("/non-asset-transfers", data),
  approveTransferRequest: (id, data) => api.put(`/non-asset-transfers/${id}/approve`, data),
  rejectTransferRequest: (id, data) => api.put(`/non-asset-transfers/${id}/reject`, data),

  // Movement History Ledger
  getMovementHistory: (params) => api.get("/non-asset-transfers/movement-history", { params }),

  // Available Non-Asset Stock by Store
  getAvailableStock: (storeId, params) => api.get(`/non-asset-transfers/available-stock/${storeId}`, { params }),

  // Metrics & KPIs
  getMetrics: (params) => api.get("/non-asset-transfers/metrics", { params }),
};

export const assetAPI = {
  // Display Assets (with hospital_id as query parameter)
  getAssets: (params) => api.get("/assets", { params }),
  getAllAssets: (params) => api.get("/assets", { params }),
  // Location Management
  assignLocation: (data) => api.post("/assets/location/assign", data),
  getAssetLocation: (asset_id) => api.get(`/assets/location/${asset_id}`),
  getAllLocations: (params) => api.get("/assets/location/all", { params }),
  unassignLocation: (id, data) => api.delete(`/assets/location/${id}`, { data }),
  getLocationHierarchy: (params) => api.get("/assets/location/hierarchy", { params }),
  getMovementHistory: (asset_id) => api.get(`/assets/location/movement/${asset_id}`),
  // Movement History & Display (query param hospital_id)
  getMovements: (params) => api.get("/asset-movement", { params }),
  getMovementAssets: (params) => api.get("/asset-movement/assets", { params }),
  getAssetTimeline: (asset_id, params) => api.get(`/asset-movement/${asset_id}`, { params }),
};

export const assetLocationAPI = {
  assignLocation: (data) => api.post("/assets/location/assign", data),
  getAssetLocation: (asset_id) => api.get(`/assets/location/${asset_id}`),
  getAllLocations: (params) => api.get("/assets/location/all", { params }),
  unassignLocation: (id, data) => api.delete(`/assets/location/${id}`, { data }),
  unassignByAsset: (data) => api.post("/assets/location/unassign", data),
  getLocationHierarchy: (params) => api.get("/assets/location/hierarchy", { params }),
  getMovementHistory: (asset_id) => api.get(`/assets/location/movement/${asset_id}`),
};

export const assetMovementAPI = {
  // Display movements (with hospital_id as query parameter)
  getMovements: (params) => api.get("/asset-movement", { params }),
  getMovementAssets: (params) => api.get("/asset-movement/assets", { params }),
  getAssetTimeline: (asset_id, params) => api.get(`/asset-movement/${asset_id}`, { params }),
};

export const inventoryAssetsDashboardAPI = {
  getSummary: (params) => api.get("/inventory-assets/dashboard/summary", { params }),
  getStatusDistribution: (params) => api.get("/inventory-assets/dashboard/status-distribution", { params }),
  getCategoryBreakdown: (params) => api.get("/inventory-assets/dashboard/category-breakdown", { params }),
  getStoreAllocation: (params) => api.get("/inventory-assets/dashboard/store-allocation", { params }),
  getRecentMovements: (params) => api.get("/inventory-assets/dashboard/recent-movements", { params }),
  getRecentGRNs: (params) => api.get("/inventory-assets/dashboard/recent-grns", { params }),
  getAlerts: (params) => api.get("/inventory-assets/dashboard/alerts", { params }),
};


// Radiology Master API calls
export const radiologyMasterAPI = {
  getAll: (params) => api.get("/radiology-master", { params }),
  getById: (id) => api.get(`/radiology-master/${id}`),
  create: (data) => api.post("/radiology-master", data),
  update: (id, data) => api.put(`/radiology-master/${id}`, data),
  delete: (id, data) => api.delete(`/radiology-master/${id}`, { data }),
  permanentDelete: (id) => api.delete(`/radiology-master/${id}/permanent`),
  bulkDelete: (data) => api.post("/radiology-master/bulk-delete", data),
  getByModality: (modality, params) =>
    api.get(`/radiology-master/modality/${encodeURIComponent(modality)}`, { params }),
  toggleStatus: (id, data) => api.patch(`/radiology-master/${id}/toggle-status`, data),
  getTaxes: (hospital_id) => api.get("/tax", { params: { hospital_id } }),
  getServices: (hospital_id) =>
    api.get("/revised-service-map", { params: { hospital_id, service_type: "radiology" } }),
};




