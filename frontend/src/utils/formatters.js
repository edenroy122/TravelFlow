export const formatINR = (amount) => {
    const num = Number(amount || 0);
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(num);
};

export const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
};

export const formatDateTime = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

export const getApiErrorMessage = (err, fallback = "Something went wrong") => {
<<<<<<< HEAD
=======
    if (!err?.response && (err?.code === "ERR_NETWORK" || err?.message === "Network Error")) {
        return "Can't reach the TravelFlow API. Check your internet connection, ensure the backend is running, and verify VITE_API_BASE_URL points to the backend URL ending in /api.";
    }
>>>>>>> 0ff9c8a (updated)
    return err?.response?.data?.message || err?.message || fallback;
};
