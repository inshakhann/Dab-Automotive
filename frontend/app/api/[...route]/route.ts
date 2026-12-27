import { NextRequest, NextResponse } from "next/server";
import { backend } from "../../../lib/origin";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
async function handler(
  req: NextRequest,
  ctx: { params: Promise<{ route: string[] }> },
) {
  const { route } = await ctx.params;
  const path = route.join("/");
  const fail = (message: string, status = 400) =>
    NextResponse.json({ message }, { status, headers });
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(
    req.nextUrl.hostname,
  );
  if (req.method !== "GET") {
    const origin = req.headers.get("origin");
    if (
      !origin ||
      new URL(origin).host !== req.headers.get("host") ||
      req.headers.get("x-dab") !== "1"
    )
      return fail("Request origin rejected.", 403);
  }
  const cookie = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: !local || req.nextUrl.protocol === "https:",
    path: "/",
  };
  const clear = (res: NextResponse) => {
    res.cookies.set(
      process.env.DAB_DEMO === "1" ? "dab_demo_access" : "dab_access",
      "",
      { ...cookie, maxAge: 0 },
    );
    return res;
  };
  const upload =
    route[0] === "uploads" &&
    route.length === 2 &&
    /^[\w-]+\.(?:jpg|jpeg|png|webp)$/i.test(route[1]);
  if (!upload && !route.every((s) => /^[a-zA-Z0-9_-]+$/.test(s)))
    return fail("Invalid address");
  if (Number(req.headers.get("content-length")) > 6 * 1024 * 1024)
    return fail("File too large.", 413);
  try {
    const token = req.cookies.get(
      process.env.DAB_DEMO === "1" ? "dab_demo_access" : "dab_access",
    )?.value;
    const h = new Headers();
    if (token && (!path.startsWith("auth/") || path === "auth/logout"))
      h.set("Authorization", "Bearer " + token);
    const type = req.headers.get("content-type");
    if (type) h.set("Content-Type", type);
    const base = backend().replace(/\/api\/?$/, "").replace(/\/$/, "");
    const target = upload
      ? new URL("/" + path, base).href
      : `${base}/api/${path}`;
    const r = await fetch(target + req.nextUrl.search, {
      method: req.method,
      cache: "no-store",
      redirect: "error",
      headers: h,
      body: req.method === "GET" ? undefined : await req.arrayBuffer(),
      signal: AbortSignal.timeout(25000),
    });
    const format = r.headers.get("content-type") || "";
    if (
      r.ok &&
      (format.startsWith("application/pdf") ||
        /^image\/(png|jpeg|webp)/.test(format))
    ) {
      return new NextResponse(r.body, {
        headers: {
          ...headers,
          "Content-Type": format,
          ...(format.startsWith("application/pdf")
            ? { "Content-Disposition": 'attachment; filename="invoice.pdf"' }
            : {}),
        },
      });
    }
    if (!format.includes("application/json")) {
      const response = fail("Unexpected API response.", 502);
      return path === "auth/logout" ? clear(response) : response;
    }
    const data = await r.json();
    const access = data.access_token;
    delete data.access_token;
    const result = NextResponse.json(data, { headers, status: r.status });
    if (path === "auth/logout") return clear(result);
    if (path === "auth/login" && r.ok) {
      if (!access) return fail("Missing session.", 502);
      result.cookies.set(
        process.env.DAB_DEMO === "1" ? "dab_demo_access" : "dab_access",
        access,
        { ...cookie, maxAge: 3600 },
      );
    }
    if (r.status === 401 && !path.startsWith("auth/")) return clear(result);
    return result;
  } catch (error) {
    const failure =
      error instanceof Error ? error.name : "UnknownError";
    const causeCode =
      error instanceof Error &&
      "cause" in error &&
      error.cause &&
      typeof error.cause === "object" &&
      "code" in error.cause &&
      typeof error.cause.code === "string"
        ? error.cause.code
        : "";
    console.error(
      "API proxy request failed:",
      failure,
      causeCode || "no-network-code",
    );
    const response = fail("Cannot reach the workshop server. Please retry.", 502);
    return path === "auth/logout" ? clear(response) : response;
  }
}
export {
  handler as GET,
  handler as POST,
  handler as PUT,
  handler as PATCH,
  handler as DELETE,
};
