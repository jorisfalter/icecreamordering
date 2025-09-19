"use client";

import React, { useEffect, useMemo, useState } from "react";

/**
 * RoboStaffer – Event QR Order App
 * ------------------------------------------------------------
 * • Mobile-first, single-screen order flow
 * • Reads table from URL (?t=Table%2010 or &table=10)
 * • Lets guest pick quantity of a single free item and submit
 * • Sends JSON payload to n8n (or any webhook) then shows confirmation
 * • Tailwind-only (no external UI libs)
 *
 * How to use
 * 1) Set WEBHOOK_URL to your n8n production Webhook URL
 * 2) (Optional) set WEBHOOK_TOKEN for simple shared-secret auth
 * 3) Build and host as a static SPA or drop into a Next.js page
 * 4) Print QRs like: https://yourdomain.com/?t=Tafel%2010
 */

// ⬇️ EDIT THESE
const WEBHOOK_URL = "https://n8n-fly-frosty-field-7452.fly.dev/webhook/99ae613a-7a32-437f-8da1-2a966abbdc1b"; // <-- replace with your n8n Production URL
const WEBHOOK_TOKEN = ""; // optional shared secret; leave empty to disable

// Basic brand tokens – tweak to match the client's homepage
const BRAND = {
  name: "robostaffer",
  primary: "#2c7be5", // blue primary
  primaryDark: "#1b5fd6", // darker blue
  accent: "#22c55e", // green-500
  bg: "#f7f8fb", // light gray background
  card: "#ffffff", // white card
  text: "#0f172a", // dark text
  muted: "#475569", // gray text
};

function useTableFromUrl() {
  const [table, setTable] = useState<string>("");
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      let t = sp.get("t") || sp.get("table") || sp.get("table_id") || "";
      if (!t) {
        // Fallback: try last path segment
        const segs = window.location.pathname.split("/").filter(Boolean);
        const last = segs[segs.length - 1] || "";
        if (/^t(able)?[-_ ]?\w+/i.test(last)) t = last;
      }
      setTable(t);
    } catch {
      setTable("");
    }
  }, []);
  return table;
}

function nowIso() {
  return new Date().toISOString();
}

function localTimeString(tz = "Europe/Amsterdam") {
  const d = new Date();
  return d.toLocaleTimeString("nl-NL", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
}

function classNames(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(" ");
}

export default function App() {
  const table = useTableFromUrl();
  const [qty, setQty] = useState<number>(1);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [error, setError] = useState<string>("");

  const canMinus = qty > 1;
  const canPlus = qty < 20; // simple guardrail – adjust as needed

  const item = useMemo(
    () => ({ sku: "ICE_POP", productName: "Verfrissend waterijsje", quantity: qty }),
    [qty]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!WEBHOOK_URL || WEBHOOK_URL.includes("example.com")) {
      setError("Configure WEBHOOK_URL first.");
      setStatus("error");
      return;
    }

    setStatus("sending");
    setError("");

    const payload = {
      id: crypto.randomUUID(), // idempotency key you control
      type: "ICE_CREAM_ORDER",
      createdDate: nowIso(),
      tableNumber: table || "onbekend",
      deliveryType: "TABLE_ORDER",
      items: [item],
      comment: note || "",
      source: "robostaffer-qr-app",
      userAgent: navigator.userAgent,
      tzLocal: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    };

    try {
      const url = WEBHOOK_TOKEN ? `${WEBHOOK_URL}?token=${encodeURIComponent(WEBHOOK_TOKEN)}` : WEBHOOK_URL;
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`Webhook responded ${res.status}`);
      setStatus("success");
    } catch (err: any) {
      setStatus("error");
      setError(err?.message || "Er ging iets mis. Probeer opnieuw.");
    }
  }

  return (
    <div className="min-h-dvh w-full" style={{ background: BRAND.bg }}>
      <div className="max-w-lg mx-auto px-4">
        {/* Hero Header */}
        <header className="mt-4 mb-6 rounded-2xl overflow-hidden shadow-lg" style={{ background: `radial-gradient(120% 120% at 100% 0%, ${BRAND.primary} 0%, ${BRAND.primaryDark} 60%, #143f9f 100%)` }}>
          <div className="px-5 py-6 text-white relative">
            <div className="flex items-center gap-2.5 mb-3 opacity-95">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(2px)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.25)' }}>
                <span className="text-xl">🤖</span>
              </div>
              <div className="font-bold text-base tracking-wider">{BRAND.name}</div>
            </div>
            <h1 className="text-2xl font-semibold leading-tight mb-2">Welkom!</h1>
            <p className="text-sm opacity-90">
              Bestel hier je gratis ijsjes voor <strong>{table || "onbekende tafel"}</strong>.
            </p>
          </div>
        </header>

        {/* Card */}
        <main className="pb-24">
          <section className="rounded-2xl p-5 shadow-lg" style={{ background: BRAND.card }}>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Product and Quantity */}
              <div className="flex items-center justify-between">
                <div>
                  {/* <div className="text-sm" style={{ color: BRAND.muted }}>Product</div> */}
                  <div className="text-lg font-bold" style={{ color: BRAND.text }}>Verfrissend waterijsje</div>
                  <div className="text-sm" style={{ color: BRAND.muted }}>Gratis (maximaal 10 per bestelling)</div>
                </div>
                <div className="flex items-center gap-2 bg-gray-100 rounded-full p-1.5">
                  <button
                    type="button"
                    aria-label="Minder"
                    onClick={() => setQty(q => Math.max(1, q - 1))}
                    disabled={!canMinus}
                    className={classNames(
                      "w-10 h-10 rounded-full border-none bg-white shadow-sm text-lg font-medium",
                      canMinus ? "active:scale-95 cursor-pointer" : "opacity-40 cursor-not-allowed"
                    )}
                    style={{ color: BRAND.text }}
                  >
                    –
                  </button>
                  <div className="min-w-[28px] text-center font-bold text-lg" style={{ color: BRAND.text }}>{qty}</div>
                  <button
                    type="button"
                    aria-label="Meer"
                    onClick={() => setQty(q => Math.min(20, q + 1))}
                    disabled={!canPlus}
                    className={classNames(
                      "w-10 h-10 rounded-full border-none bg-white shadow-sm text-lg font-medium",
                      canPlus ? "active:scale-95 cursor-pointer" : "opacity-40 cursor-not-allowed"
                    )}
                    style={{ color: BRAND.text }}
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Table Info */}
              <div className="flex items-center justify-between pt-2">
                <div className="text-sm" style={{ color: BRAND.muted }}>Tafel</div>
                <div className="font-bold" style={{ color: BRAND.text }}>{table || "onbekende tafel"}</div>
              </div>

              <button
                type="submit"
                disabled={status === "sending"}
                className={classNames(
                  "w-full h-12 rounded-xl text-white font-bold text-base shadow-lg mt-4",
                  status === "sending" ? "opacity-70" : "active:translate-y-px"
                )}
                style={{ background: `linear-gradient(180deg, ${BRAND.primary}, ${BRAND.primaryDark})` }}
              >
                {status === "sending" ? "Versturen…" : `Bestel ${qty} ijsje${qty > 1 ? "s" : ""}`}
              </button>

              {status === "error" && (
                <p className="text-sm mt-2 text-red-500">❗ {error}</p>
              )}
              
              <div className="text-sm mt-3" style={{ color: BRAND.muted }}>
                Door te bevestigen wordt je bestelling direct naar onze balie gestuurd. 🧊🍦
              </div>
            </form>
          </section>

          <p className="text-center text-xs mt-6" style={{ color: BRAND.muted }}>
            © {new Date().getFullYear()} {BRAND.name} – event service
          </p>
        </main>
      </div>

      {/* Confirmation overlay */}
      {status === "success" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.5)" }}>
          <div className="w-full max-w-sm rounded-2xl p-8 text-center shadow-xl" style={{ background: BRAND.card }}>
            <div className="text-5xl mb-4">✅</div>
            <h3 className="text-xl font-semibold mb-1" style={{ color: BRAND.text }}>Bestelling ontvangen</h3>
            <p className="text-sm mb-3" style={{ color: BRAND.muted }}>
              We maken je ijsjes klaar voor <strong style={{ color: BRAND.text }}>{table || "tafel …"}</strong>.
            </p>
            <p className="text-xs mb-5" style={{ color: BRAND.muted }}>
              Bestel-ID: <code>{crypto.randomUUID().split('-')[0]}</code>
            </p>
            {/* <button
              className="w-full h-12 rounded-xl text-white font-bold shadow-lg"
              style={{ background: `linear-gradient(180deg, ${BRAND.primary}, ${BRAND.primaryDark})` }}
              onClick={() => { setStatus("idle"); setQty(1); setNote(""); }}
            >
              Nog een bestelling plaatsen
            </button> */}
          </div>
        </div>
      )}
    </div>
  );
}
