import axios from "axios";

const client = axios.create({ baseURL: "/" });

let _b64: string | null = null;

export function setAdminCredentials(user: string, pass: string) {
  _b64 = btoa(`${user}:${pass}`);
}

export function clearAdminCredentials() {
  _b64 = null;
}

client.interceptors.request.use((config) => {
  if (config.url?.startsWith("/api/admin") && _b64) {
    config.headers.Authorization = `Basic ${_b64}`;
  }
  return config;
});

export default client;
