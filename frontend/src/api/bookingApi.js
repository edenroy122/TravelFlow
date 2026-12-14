import api from "./axios";

export const createBookingApi = (formData) =>
    api.post("/booking/create", formData, {
        headers: { "Content-Type": "multipart/form-data" }
    });
export const getAllBookingsApi = () => api.get("/booking/all");
export const getMyBookingsApi = () => api.get("/booking/my");
export const getBookingByIdApi = (id) => api.get(`/booking/${id}`);
export const updateBookingApi = (id, formData) =>
    api.put(`/booking/${id}`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
    });
export const cancelBookingApi = (id, formData) => api.patch(`/booking/${id}/cancel`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
});
export const getFinanceBookingQueueApi = () => api.get('/booking/finance/queue');
export const verifyCompanyPaymentApi = (id, data) => api.patch(`/booking/${id}/payment`, data);
