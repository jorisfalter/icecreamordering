import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import QRCode from "qrcode";
import PDFDocument from "pdfkit";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseArgs() {
  // Examples:
  // --domain https://robostaffer.app --prefix "Tafel " --range 1-30
  // --domain https://robostaffer.app --list "Tafel 1,Tafel 2,VIP,Backstage"
  const a = Object.fromEntries(process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith("--")) acc.push([cur.replace(/^--/, ""), arr[i+1]]);
    return acc;
  }, []));
  if (!a.domain) throw new Error("Missing --domain (e.g. https://robostaffer.app)");
  const prefix = a.prefix ?? "Tafel ";
  let tables = [];
  if (a.range) {
    const [lo, hi] = a.range.split("-").map(n => parseInt(n, 10));
    if (Number.isNaN(lo) || Number.isNaN(hi) || lo > hi) throw new Error("Bad --range");
    tables = Array.from({length: hi - lo + 1}, (_, i) => `${prefix}${lo + i}`);
  } else if (a.list) {
    tables = a.list.split(",").map(s => s.trim()).filter(Boolean);
  } else {
    // default demo
    tables = Array.from({length: 20}, (_, i) => `${prefix}${i+1}`);
  }
  const out = a.out ?? path.join(__dirname, "..", "qrs");
  return { domain: a.domain.replace(/\/$/, ""), tables, out };
}

function buildUrl(domain, table) {
  const u = new URL(domain);
  // add query ?t=<table>
  u.searchParams.set("t", table);
  return u.toString();
}

async function makePngs(domain, tables, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const t of tables) {
    const url = buildUrl(domain, t);
    const file = path.join(dir, `${t.replaceAll(" ", "_")}.png`);
    await QRCode.toFile(file, url, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 1024,
    });
    files.push({ table: t, file, url });
  }
  return files;
}

function makePdf(cards, outFile) {
  // A4 portrait, 3 columns x 4 rows (12 per page)
  const doc = new PDFDocument({ size: "A4", margin: 36 });
  doc.pipe(fs.createWriteStream(outFile));

  const W = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const H = doc.page.height - doc.page.margins.top - doc.page.margins.bottom;
  const COLS = 3, ROWS = 4;
  const cellW = W / COLS, cellH = H / ROWS;

  const drawCard = (x, y, { table, file, url }) => {
    const pad = 10;
    doc.roundedRect(x + pad, y + pad, cellW - 2*pad, cellH - 2*pad, 12).stroke("#E5E7EB");
    // QR ~ 70% of cell height
    const qrSize = Math.min(cellW - 2*pad - 20, cellH * 0.65);
    const qrX = x + (cellW - qrSize) / 2;
    const qrY = y + 18;
    try { doc.image(file, qrX, qrY, { width: qrSize }); } catch {}

    // Label
    doc.fontSize(12).fillColor("#111827").font("Helvetica-Bold");
    doc.text(table, x + pad, qrY + qrSize + 8, { width: cellW - 2*pad, align: "center" });
    doc.fontSize(9).fillColor("#6B7280").font("Helvetica");
    doc.text(url, x + pad, qrY + qrSize + 26, { width: cellW - 2*pad, align: "center" });
  };

  cards.forEach((c, i) => {
    if (i && i % (COLS*ROWS) === 0) doc.addPage();
    const pageIndex = i % (COLS*ROWS);
    const row = Math.floor(pageIndex / COLS);
    const col = pageIndex % COLS;
    const x = doc.page.margins.left + col * cellW;
    const y = doc.page.margins.top + row * cellH;
    drawCard(x, y, c);
  });

  doc.end();
}

(async () => {
  const { domain, tables, out } = parseArgs();
  const pngDir = path.join(out, "png");
  const pdfFile = path.join(out, "robostaffer-qr-cards.pdf");
  const cards = await makePngs(domain, tables, pngDir);
  makePdf(cards, pdfFile);
  // Also dump a CSV with URLs
  fs.writeFileSync(path.join(out, "urls.csv"),
    ["table,url"].concat(cards.map(c => `${c.table},${c.url}`)).join("\n")
  );
  console.log(`✅ PNGs: ${pngDir}`);
  console.log(`✅ PDF:  ${pdfFile}`);
  console.log(`✅ CSV:  ${path.join(out, "urls.csv")}`);
})();
