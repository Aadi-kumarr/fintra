// BASE_PATH lets the hub serve Fintra under a sub-path such as /apps/fintra when hosted.
// Empty (the default) serves at the root, as on your own computer.
const raw = (process.env.BASE_PATH ?? "").trim().replace(/\/+$/, "");
const basePath = raw && !raw.startsWith("/") ? `/${raw}` : raw;

/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath,
  // Inlined into the browser bundle so fetch() calls can prefix it.
  env: { BASE_PATH: basePath },
};

export default nextConfig;
