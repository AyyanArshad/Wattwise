import axios, { type AxiosError, type Method } from 'axios';

const http = axios.create({ baseURL: '/api', withCredentials: true, headers: { 'Content-Type': 'application/json' } });
let csrfToken: string | null = null;

http.interceptors.request.use((config) => {
  if (csrfToken && config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
    config.headers.set('X-CSRF-Token', csrfToken);
  }
  return config;
});

export interface ApiErrorPayload {
  code?: string;
  message?: string;
  fields?: Record<string, string[] | undefined>;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  fields?: Record<string, string[] | undefined>;

  constructor(message: string, status: number, payload?: ApiErrorPayload) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = payload?.code;
    this.fields = payload?.fields;
  }
}

function unwrapError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ error?: ApiErrorPayload }>;
    const payload = axiosError.response?.data?.error;
    return new ApiError(
      payload?.message ?? (axiosError.response ? 'The request could not be completed.' : 'Unable to connect to the server.'),
      axiosError.response?.status ?? 0,
      payload,
    );
  }
  return new ApiError(error instanceof Error ? error.message : 'Please try again.', 0);
}

export async function initializeCsrf(): Promise<void> {
  try {
    const response = await http.get<{ data: { csrfToken: string } }>('/auth/csrf');
    csrfToken = response.data.data.csrfToken;
  } catch (error) {
    throw unwrapError(error);
  }
}

export async function apiGet<T>(path: string): Promise<T> {
  try {
    const response = await http.get<{ data: T }>(path);
    return response.data.data;
  } catch (error) {
    throw unwrapError(error);
  }
}

export async function apiMutation<T>(method: Extract<Method, 'post' | 'put' | 'delete'>, path: string, body?: unknown): Promise<T> {
  try {
    const response = await http.request<{ data: T }>({ method, url: path, data: body });
    return response.data.data;
  } catch (error) {
    throw unwrapError(error);
  }
}

export async function apiDownloadData<T>(path: string): Promise<T> {
  return apiGet<T>(path);
}
