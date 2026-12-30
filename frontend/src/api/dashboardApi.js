import api from "./axios";

export const getDashboardApi = () => api.get("/dashboard");
export const getReportsApi = () => api.get("/dashboard/reports");
export const getAuditLogsApi = (params = {}) =>
    api.get("/audit-logs", { params });
