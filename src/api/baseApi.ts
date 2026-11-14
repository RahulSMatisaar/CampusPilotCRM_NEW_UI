import axios from 'axios';
import { ENV } from '../../config/env';
import { store } from '../store';

const baseApi = axios.create({
baseURL: ENV.LEAD_API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

baseApi.interceptors.request.use((config) => {
  const token = store.getState().auth.accessToken;

  // console.log('TOKEN =>', token);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // For FormData / multipart uploads, delete Content-Type so boundary is generated automatically
  if (config.data && (config.data instanceof FormData || typeof (config.data as any).append === 'function')) {
    if (config.headers) {
      if (typeof (config.headers as any).delete === 'function') {
        (config.headers as any).delete('Content-Type');
        (config.headers as any).delete('content-type');
      }
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }
  }

 console.log('REQUEST =>', config.method?.toUpperCase(), config.url);
console.log('BASE URL =>', config.baseURL);
console.log('BODY =>', config.data);
console.log('HEADERS =>', config.headers);

  return config;
});

baseApi.interceptors.response.use(
  (response) => {
    console.log('STATUS =>', response.status);
    console.log('RESPONSE =>', response.data);

    return response;
  },
  (error) => {
    console.log('ERROR =>', error.message);
    console.log('STATUS =>', error.response?.status);
    console.log('REQUEST URL =>',error.config?.url,);
    console.log('REQUEST BODY =>',error.config?.data,);
    console.log('DATA =>',error.response?.data,);

    return Promise.reject(error);
  },
);

export default baseApi;