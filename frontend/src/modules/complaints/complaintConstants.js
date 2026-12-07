export const COMPLAINT_CATEGORIES = [
  "GENERAL",
  "HOUSEKEEPING",
  "MAINTENANCE",
  "IT",
  "HR",
  "OTHER",
];

export const COMPLAINT_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export const COMPLAINT_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "RESOLVED_PENDING_CONFIRMATION",
  "CLOSED",
];

export const HOUSEKEEPING_AREA_TYPES = [
  "Ward",
  "ICU",
  "OT",
  "OPD",
  "Corridor",
  "Washroom",
  "Cafeteria",
  "Reception",
  "Other",
];

export const HOUSEKEEPING_ISSUE_TYPES = [
  "Spillage",
  "Odor",
  "Pest",
  "Dirty Linen",
  "Waste Overflow",
  "Broken Equipment",
  "Other",
];

export const HOUSEKEEPING_SEVERITIES = ["Low", "Medium", "High", "Infection Risk"];

export const STATUS_COLORS = {
  OPEN: "red",
  IN_PROGRESS: "orange",
  RESOLVED: "blue",
  RESOLVED_PENDING_CONFIRMATION: "purple",
  CLOSED: "green",
};

export const PRIORITY_COLORS = {
  LOW: "gray",
  MEDIUM: "yellow",
  HIGH: "orange",
  CRITICAL: "red",
};

export const getNextStatus = (current) => {
  const map = {
    OPEN: "IN_PROGRESS",
    IN_PROGRESS: "RESOLVED",
    RESOLVED: "RESOLVED_PENDING_CONFIRMATION",
    RESOLVED_PENDING_CONFIRMATION: "CLOSED",
  };
  return map[current] || null;
};
