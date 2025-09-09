import axios, { AxiosError, AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from "axios";

type FailedRequest = {
    resolve: (value?: unknown) => void;
    reject: (error: unknown) => void;
};

const baseUrl: string | undefined = process.env.NEXT_PUBLIC_BASE_URL;

const api: AxiosInstance = axios.create({
    baseURL: process.env.NEXT_PUBLIC_BASE_URL,
    withCredentials: true, // Required for cookies
});

let isRefreshing: boolean = false;
let failedQueue: FailedRequest[] = [];

const processQueue = (error: unknown, token: string | null = null): void => {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve(token);
        }
    });
    failedQueue = [];
};

// Request interceptor - simplified (cookies auto-sent via withCredentials)
api.interceptors.request.use(
    (config: InternalAxiosRequestConfig): InternalAxiosRequestConfig => {

        return config;
    },
    (error: unknown) => {
        return Promise.reject(error);
    }
);

// Response interceptor - modified for server-set cookies
api.interceptors.response.use(
    (response: AxiosResponse): AxiosResponse => response,
    async (error: AxiosError) => {
        const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

        if (originalRequest.url?.includes("/auth/login") ||
            originalRequest.url?.includes("/auth/logout")) {
            return Promise.reject(error);
        }

        if (error.response?.status === 401 && !originalRequest._retry) {
            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                })
                    .then(() => api(originalRequest))
                    .catch(err => Promise.reject(err));
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                // Attempt to refresh tokens (cookies auto-sent)
                await axios.post(
                    `${process.env.NEXT_PUBLIC_BASE_URL}/public/auth/refresh-token`,
                    {},
                    { withCredentials: true }
                );

                processQueue(null);
                return api(originalRequest);
            } catch (refreshError) {
                processQueue(refreshError);

                // Redirect to login on refresh failure
                if (typeof window !== "undefined") {
                    window.location.href = "/auth/login";
                }
                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);

// Remove all token management functions (no longer needed)
export default api;