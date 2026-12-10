import sharp from "sharp";

/*
 * lib/messaging/pdf.js — bikin PDF dari kumpulan gambar TANPA dependensi luar.
 *
 * Kenapa ditulis sendiri: `convert` (ImageMagick 6) di mesin ini memblokir coder PDF
 * lewat policy.xml (`not allowed by the security policy 'PDF'`), `img2pdf`/`pdfunite`
 * tidak ada, dan sharp tidak bisa OUTPUT pdf. Jadi halaman JPEG disematkan langsung
 * sebagai XObject `/DCTDecode` (tanpa re-encode) — hasilnya kecil dan cepat.
 *
 * Halaman gambar non-JPEG (png/webp) diubah ke JPEG dulu; alpha diratakan ke putih.
 * Ukuran halaman = ukuran piksel gambar (1 px = 1 pt), full-bleed.
 */

const enc = (s) => Buffer.from(s, "latin1");

// JPEG bisa 1 (grayscale) atau 4 (CMYK) kanal — /DeviceRGB salah untuk keduanya.
const colorSpaceOf = (meta) =>
  meta?.space === "b-w" || meta?.channels === 1 ? "/DeviceGray" : meta?.space === "cmyk" ? "/DeviceCMYK" : "/DeviceRGB";

const prepare = async (buf) => {
  let meta = await sharp(buf).metadata().catch(() => null);
  if (!meta?.width || !meta?.height) return null;
  let data = buf;
  if (meta.format !== "jpeg") {
    data = await sharp(buf).flatten({ background: "#ffffff" }).jpeg({ quality: 90 }).toBuffer();
    meta = await sharp(data).metadata();
  }
  return { data, w: meta.width, h: meta.height, cs: colorSpaceOf(meta) };
};

export const imagesToPdf = async (images) => {
  const pages = [];
  for (const buf of images ?? []) {
    const page = await prepare(buf).catch(() => null);
    if (page) pages.push(page);
  }
  if (!pages.length) throw new Error("imagesToPdf: tidak ada gambar valid");

  const chunks = [];
  let offset = 0;
  const push = (b) => {
    const buf = Buffer.isBuffer(b) ? b : enc(b);
    chunks.push(buf);
    offset += buf.length;
  };
  const offsets = [];

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

  // 1 = Catalog, 2 = Pages, lalu 3 objek per halaman (Page, Contents, Image).
  let nextObj = 3;
  const kids = [];
  const layout = pages.map(() => {
    const pageId = nextObj++;
    const contentId = nextObj++;
    const imgId = nextObj++;
    kids.push(pageId);
    return { pageId, contentId, imgId };
  });

  const startObj = (id) => {
    offsets[id] = offset;
    push(`${id} 0 obj\n`);
  };
  const endObj = () => push("endobj\n");

  startObj(1);
  push("<< /Type /Catalog /Pages 2 0 R >>\n");
  endObj();

  startObj(2);
  push(`<< /Type /Pages /Count ${pages.length} /Kids [${kids.map((i) => `${i} 0 R`).join(" ")}] >>\n`);
  endObj();

  pages.forEach((p, i) => {
    const { pageId, contentId, imgId } = layout[i];

    startObj(pageId);
    push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.w} ${p.h}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\n`);
    endObj();

    const content = `q\n${p.w} 0 0 ${p.h} 0 0 cm\n/Im0 Do\nQ\n`;
    startObj(contentId);
    push(`<< /Length ${content.length} >>\nstream\n`);
    push(content);
    push("endstream\n");
    endObj();

    startObj(imgId);
    push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace ${p.cs} /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.data.length} >>\nstream\n`);
    push(p.data);
    push("\nendstream\n");
    endObj();
  });

  const xrefStart = offset;
  const size = nextObj;
  let xref = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let i = 1; i < size; i++) xref += `${String(offsets[i] ?? 0).padStart(10, "0")} 00000 n \n`;
  push(xref);
  push(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  return Buffer.concat(chunks);
};
