// BASE_PATH is inlined at build time (see next.config.mjs), so API calls work whether
// Fintra is served at / or under a sub-path such as /apps/fintra.
const base = process.env.BASE_PATH ?? "";
const withBase = (url) => (url.startsWith("/") ? `${base}${url}` : url);

// Not signed in: go to the hub login, even when this page is inside the hub.
// Hosted behind the hub, "/" is the hub itself; locally the hub runs on port 4000.
const hubUrl = () => process.env.NEXT_PUBLIC_HUB_URL ?? (base ? "/" : "http://localhost:4000");

export async function fetchJson(url, options) {
  const response = await fetch(withBase(url), options);
  if (response.status === 401 && typeof window !== "undefined") window.top.location.href = hubUrl();
  const data = await response.json().catch(() => null);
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
