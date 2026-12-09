import axiosInstance from './axioInstance';

export const getAdminMetrics = async () => {
    const response = await axiosInstance.get('/admin/metrics');
    return response.data;
};
