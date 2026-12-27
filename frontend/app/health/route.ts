
function healthResponse() {
  return Response.json({ status: "ok" }, { status: 200 });
}

export async function GET() {
  return healthResponse();
}

export async function HEAD() {
  return new Response(null, { status: 200 });
}
