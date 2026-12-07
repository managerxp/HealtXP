// ✅ Helper to calculate duration in hours
export const calculateDuration = (start, end) => {
    if (!start || !end) return "";
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);

    let startMinutes = sh * 60 + sm;
    let endMinutes = eh * 60 + em;

    // handle overnight shifts (e.g., 22:00 → 06:00 next day)
    if (endMinutes < startMinutes) {
        endMinutes += 24 * 60;
    }

    const diff = endMinutes - startMinutes;
    return (diff / 60).toFixed(2); // keep 2 decimals
};