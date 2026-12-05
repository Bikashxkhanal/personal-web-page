const STORAGE_KEY = "portfolio-anonymous-visitor-id";
const API_URL = import.meta.env.VITE_SUPABASE_URL;
const API_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export function getVisitorId() {
  try {
    let id = localStorage.getItem(STORAGE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

async function rpc(name, payload) {
  if (!API_URL || !API_KEY) throw new Error("Project stats are not configured");
  const response = await fetch(`${API_URL.replace(/\/$/, "")}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: API_KEY, Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error("Project stats request failed");
  return response.json();
}

export const getProjectStats = (projectId, visitorId = getVisitorId()) => rpc("project_stats", { p_project_id: projectId, p_visitor_id: visitorId });
export const recordProjectView = (projectId, visitorId) => rpc("project_view", { p_project_id: projectId, p_visitor_id: visitorId });
export const saveProjectRating = (projectId, visitorId, rating) => rpc("project_rate", { p_project_id: projectId, p_visitor_id: visitorId, p_rating: rating });
