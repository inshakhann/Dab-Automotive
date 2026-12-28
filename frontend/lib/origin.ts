export function backend() {
  const configured = process.env.DAB_API_URL?.trim();
  if (process.env.NODE_ENV === "production" && !configured)
    throw Error("DAB_API_URL is required in production.");
  const url = new URL(configured || "http://127.0.0.1:5000/api/");
  if (process.env.NODE_ENV === "production" && process.env.DAB_DEMO !== "1" &&
      (url.protocol !== "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
    throw Error("Production DAB_API_URL must use HTTPS.");
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    )
  )
    throw Error("Invalid API origin");
  return url.href.replace(/\/+$/, "");
}
