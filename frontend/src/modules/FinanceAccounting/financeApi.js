import axios from "axios";

const BaseUrl = import.meta.env.VITE_API_URL;

export const getAuthHeaders = () => {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const financeGet = async (path, params = {}) => {
  const res = await axios.get(`${BaseUrl}/finance${path}`, {
    params,
    headers: getAuthHeaders(),
  });
  return res.data;
};

export const financePost = async (path, data = {}, params = {}) => {
  const res = await axios.post(`${BaseUrl}/finance${path}`, data, {
    params,
    headers: getAuthHeaders(),
  });
  return res.data;
};

export const financePatch = async (path, data = {}, params = {}) => {
  const res = await axios.patch(`${BaseUrl}/finance${path}`, data, {
    params,
    headers: getAuthHeaders(),
  });
  return res.data;
};

export const formatINR = (val) => {
  const num = Number(val || 0);
  return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const exportTableToCSV = (filename, headers, rows) => {
  const csvContent = [
    headers.join(","),
    ...rows.map((r) =>
      r
        .map((cell) => {
          const str = String(cell ?? "").replace(/"/g, '""');
          return `"${str}"`;
        })
        .join(",")
    ),
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
