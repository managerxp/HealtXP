// ✅ Detect user timezone dynamically
const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

// ✅ For TABLE / VIEW display (dynamic timezone safe)
export const formatDate = (dateString) => {
  if (!dateString) return "-";

  const date = new Date(dateString);

  return new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: userTimeZone, // ✅ dynamic user timezone
  }).format(date);
};

// ✅ For EDIT FORM <input type="date"> (no date shift ever)
export const formatDateForInput = (dateString) => {
  if (!dateString) return "";

  const date = new Date(dateString);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`; // ✅ browser-safe
};
