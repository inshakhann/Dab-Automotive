export function backend() {
  const url = new URL(process.env.DAB_API_URL || "http://127.0.0.1:5000/api/");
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
