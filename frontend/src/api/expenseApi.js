import api from "./axios";

export const createExpenseApi = (formData) =>
    api.post("/expense/create", formData, {
        headers: { "Content-Type": "multipart/form-data" }
    });
export const getAllExpensesApi = (params = {}) =>
    api.get("/expense/all", { params });
export const getMyExpensesApi = () => api.get("/expense/my");
export const approveExpenseApi = (id, remarks = "") =>
    api.patch(`/expense/${id}/approve`, { remarks });
export const rejectExpenseApi = (id, remarks = "") =>
    api.patch(`/expense/${id}/reject`, { remarks });
