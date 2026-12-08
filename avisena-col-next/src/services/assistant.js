import { getApiBaseUrl, renovarToken } from "@/services/api";

async function enviarSolicitud(token, body, signal) {
  const esFormulario = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = {
    ...(token ? { Authorization: "Bearer " + token } : {}),
    ...(!esFormulario ? { "Content-Type": "application/json" } : {}),
  };
  return fetch(`${getApiBaseUrl()}/asistente/chat/`, { method: "POST", headers, body: esFormulario ? body : JSON.stringify(body), signal });
}

export async function consultarAsistente(body, { signal } = {}) {
  let token = typeof window !== "undefined" ? localStorage.getItem("user_token") : null;
  let response = await enviarSolicitud(token, body, signal);
  if (response.status === 401 && typeof window !== "undefined") {
    const renovado = await renovarToken();
    if (renovado) {
      token = renovado;
      response = await enviarSolicitud(token, body, signal);
    }
  }
  const texto = await response.text();
  let data;
  try { data = JSON.parse(texto); }
  catch { throw new Error("Respuesta no válida del servidor (HTTP " + response.status + ")."); }
  if (!response.ok) throw new Error(data?.error || "No se pudo procesar el mensaje (HTTP " + response.status + ").");
  if (typeof data?.response !== "string" || !data.response.trim()) throw new Error("El asistente devolvió una respuesta vacía o inválida.");
  return data;
}
