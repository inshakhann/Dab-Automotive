import { cookies } from "next/headers";
import { validRole, type Role } from "./navigation";

// Only server components call this adapter. Identity never comes from a view switch.
export async function readSession(): Promise<{
  role: Role;
  unread?: number;
  error?: boolean;
}> {
  const token = (await cookies()).get(
    process.env.DAB_DEMO === "1" ? "dab_demo_access" : "dab_access",
  )?.value;
  if (!token) return { role: "guest" };
  try {
    if (process.env.NODE_ENV === "production" && !process.env.DAB_API_URL?.trim())
      throw Error("DAB_API_URL is required in production.");
    const base = new URL(
      process.env.DAB_API_URL || "http://127.0.0.1:5000/api/",
    );
    if (process.env.NODE_ENV === "production" && process.env.DAB_DEMO !== "1" &&
        (base.protocol !== "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)))
      throw Error("Production DAB_API_URL must use HTTPS.");
    if (
      base.protocol !== "https:" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)
    )
      throw Error();
   const apiBase = base.href.replace(/\/+$/, "");
const targetBase = apiBase.endsWith("/api") ? apiBase : apiBase + "/api";
const read = async (path: string) => {
  const response = await fetch(`${targetBase}/${path}`, {   headers: { Authorization: "Bearer " + token },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) throw Error();
      return response.json();
    };
    const session = await read("users/me");
    const user = session?.user;
    if (
      !session.success ||
      user?.status !== "active" ||
      !validRole(user.role) ||
      user.role === "guest"
    )
      throw Error();
    const alerts = await read("notifications?limit=1").catch(() => null);
    return {
      role: user.role,
      unread:
        Number.isSafeInteger(alerts?.unreadCount) && alerts.unreadCount >= 0
          ? alerts.unreadCount
          : undefined,
    };
  } catch {
    return { role: "guest", error: true };
  }
}
