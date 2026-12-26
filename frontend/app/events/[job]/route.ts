import { NextRequest } from "next/server";
import { io } from "socket.io-client";
import { backend } from "../../../lib/origin";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ job: string }> },
) {
  const { job } = await ctx.params;
  const token = req.cookies.get(
    process.env.DAB_DEMO === "1" ? "dab_demo_access" : "dab_access",
  )?.value;
  if (!token || !/^\d+$/.test(job)) return new Response(null, { status: 401 });
  const socket = io(new URL(backend()).origin, {
    auth: { token },
    transports: ["websocket"],
    reconnection: false,
    forceNew: true,
    autoConnect: false,
  });
  let stop = () => {};
  const body = new ReadableStream({
    start(c) {
      let closed = false;
      const write = (data: string) => {
        if (!closed) c.enqueue(new TextEncoder().encode(data + "\n\n"));
      };
      write(": opening");
      write("retry: 30000");
      let ready = false;
      const timer = setInterval(() => {
        if (!ready) stop();
        else write(": heartbeat");
      }, 15000);
      stop = () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        socket.disconnect();
        req.signal.removeEventListener("abort", stop);
        try {
          c.close();
        } catch {}
      };
      req.signal.addEventListener("abort", stop);
      socket.on("connect", () =>
        socket.emit("join_job", Number(job), (result: { success: boolean }) => {
          if (!result.success) {
            write("data: denied");
            stop();
            return;
          }
          ready = true;
          write("data: connected");
        }),
      );
      for (const event of ["status_updated", "progress_updated"])
        socket.on(event, () => write("data: update"));
      socket.on("connect_error", stop).on("disconnect", stop).connect();
    },
    cancel() {
      stop();
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
