export async function POST(req: Request) {
    const body = await req.json();
    const url = process.env.N8N_WEBHOOK_URL; // e.g. https://n8n.../webhook/upmenu-orders?token=SECRET
    if (!url) return new Response("Missing N8N_WEBHOOK_URL", { status: 500 });
  
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  
    // Respond fast so the client sees success immediately
    if (!r.ok) {
      // optional: log r.status for debugging
      return new Response(JSON.stringify({ ok: false, upstream: r.status }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }
  