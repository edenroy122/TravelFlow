import api from "./axios";

export const createCostCenterApi = (data) =>
    api.post("/costCenter/createCostCenter", data);
export const getAllCostCentersApi = () =>
    api.get("/costCenter/getallCostCenter");
export const getAuthorizedCostCentersApi = () =>
    api.get("/costCenter/authorized");
export const getCostCenterByIdApi = (id) =>
    api.get(`/costCenter/getCostCenter/${id}`);
export const getCostCenterHistoryApi = (id) =>
    api.get(`/costCenter/${id}/history`);
export const updateCostCenterApi = (id, data) =>
    api.patch(`/costCenter/updateCostCenter/${id}`, data);
export const updateCostCenterBudgetApi = (id, data) =>
    api.patch(`/costCenter/updateCostCenterBudget/${id}`, data);
