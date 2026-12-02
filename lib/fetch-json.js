export async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => null);
  if (response.status === 401 && typeof window !== "undefined") {
    // Not signed in: go to the hub login (also when this page is inside the hub).
    window.top.location.href = process.env.NEXT_PUBLIC_HUB_URL ?? "http://localhost:4000";
  }
  if (!response.ok) throw new Error(data?.error ?? `Request failed (${response.status})`);
  return data;
}

export function sendJson(url, method, body) {
  return fetchJson(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
