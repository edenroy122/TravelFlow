import api from "./axios";

export const createTravelRequestApi = (managerId, costCenterId, data) =>
    api.post(`/travelRequest/create/${managerId}/${costCenterId}`, data);
export const getAllTravelRequestsApi = () => api.get("/travelRequest/all");
export const getMyTravelRequestsApi = () => api.get("/travelRequest/my");
export const getTeamTravelRequestsApi = () => api.get("/travelRequest/team");
export const getPendingFinanceRequestsApi = () =>
    api.get("/travelRequest/finance/pending");
export const getFinanceRequestsApi = () => api.get("/travelRequest/finance/all");
export const getTravelRequestByIdApi = (id) => api.get(`/travelRequest/${id}`);
export const updateTravelRequestApi = (id, data) =>
    api.put(`/travelRequest/${id}`, data);
export const cancelTravelRequestApi = (id) =>
    api.patch(`/travelRequest/${id}/cancel`);
export const reviewTravelRequestApi = (id, data) =>
    api.patch(`/travelRequest/${id}/review`, data);
