// frontend/src/services/analyticsApi.js

let API_URL = null;

async function getApiUrl() {
  if (API_URL) return API_URL;
API_URL = "http://127.0.0.1:8000";
  return API_URL;
}

async function apiFetch(path) {
  const base = await getApiUrl();
  const res  = await fetch(`${base}${path}`);
  if (!res.ok) throw new Error(`Error ${res.status} en ${path}`);
  return res.json();
}

export async function obtenerDashboard()      { return apiFetch("/dashboard"); }
export async function obtenerKpis()           { return apiFetch("/kpis"); }
export async function obtenerForecast()       { return apiFetch("/forecast"); }
export async function obtenerAnomalias()      { return apiFetch("/anomalias"); }
export async function obtenerRecomendaciones(){ return apiFetch("/recomendaciones"); }
export async function obtenerTendencia()      { return apiFetch("/tendencia"); }
export async function obtenerModulos()        { return apiFetch("/modulos"); }
export async function obtenerEficiencia()     { return apiFetch("/eficiencia"); }
export async function obtenerAlertas()        { return apiFetch("/alertas"); }
export async function obtenerTopConsumidos()  { return apiFetch("/top-consumidos"); }
export async function obtenerConsumoSemanal() { return apiFetch("/consumo-semanal"); }
export async function obtenerAgotamiento()    { return apiFetch("/agotamiento"); }
export async function healthCheck()           { return apiFetch("/health"); }