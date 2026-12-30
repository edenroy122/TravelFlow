import api from "./axios";

export const createUserApi = (data) => api.post("/user/createUser", data);
export const getAllUsersApi = () => api.get("/user/getAllUser");
export const getUserByIdApi = (id) => api.get(`/user/getUser/${id}`);
export const updateUserApi = (id, data) => api.patch(`/user/updateuser/${id}`, data);
export const toggleUserStatusApi = (id, status) =>
    api.patch(`/user/status/${id}`, { status });
export const deleteUserApi = (id) => api.patch(`/user/deleteUser/${id}`);
export const getActiveManagersApi = () => api.get("/user/managers");
export const getAssignedManagerApi = () => api.get("/user/my-manager");
