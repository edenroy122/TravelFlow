import api from "./axios";

export const createPolicyApi = (data) => api.post("/travelPolicy/create", data);
export const getAllPoliciesApi = () => api.get("/travelPolicy");
export const getMyPolicyApi = () => api.get("/travelPolicy/my");
export const updatePolicyApi = (id, data) => api.put(`/travelPolicy/${id}`, data);
export const updatePolicyStatusApi = (id, status) =>
    api.patch(`/travelPolicy/${id}/status`, { status });
