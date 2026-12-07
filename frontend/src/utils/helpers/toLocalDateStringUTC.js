function toLocalDateStringUTC(dateStr) {
  const date = new Date(dateStr);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().split("T")[0];
}

export default toLocalDateStringUTC;
