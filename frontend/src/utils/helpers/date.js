export const parseDate = (dateStr) => {
  if (!dateStr) return null;
  if (typeof dateStr === "string" && dateStr.includes("/")) {
    const [month, day, year] = dateStr.split("/");
    return new Date(`${year}-${month}-${day}`);
  }
  return new Date(dateStr);
};

export const isPastDate = (dateStr) => {
  const d = parseDate(dateStr);
  if (!d || isNaN(d.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d < today;
};

export const isTodayOrFuture = (dateStr) => !isPastDate(dateStr);
