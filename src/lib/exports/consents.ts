import { makeZip } from "client-zip";

type DocumentInfo = {
  firstName: string;
  lastName: string;
  contentType: "image/png" | "image/jpeg" | "application/pdf";
  size: number;
  sha256: string | null;
  url: string;
};

const encoder = new TextEncoder();
const archiveName = "zgody gala hollywood.zip";

export function consentFilename(firstName: string, lastName: string, used: Set<string>) {
  const clean = (firstName + " " + lastName).normalize("NFC").toLocaleLowerCase("pl-PL")
    .replace(/[^\p{L}\p{M}\p{N}'’ -]/gu, " ").replace(/\s+/g, " ").trim();
  // Leave room for the folder, suffix and a collision counter on Windows.
  let stem = "";
  for (const char of clean) {
    if (encoder.encode(stem + char).length > 145) break;
    stem += char;
  }
  const base = (stem.trim() || "uczestnik") + " zgoda gala hollywood";
  let name = base + ".pdf";
  for (let i = 2; used.has(name); i++) name = base + " (" + i + ").pdf";
  used.add(name);
  return name;
}

async function photoToPdf(input: ArrayBuffer, type: string) {
  const { PDFDocument, PageSizes } = await import("pdf-lib");
  // Decode the phone's EXIF orientation, flatten transparency onto white and remove photo metadata.
  const source = await createImageBitmap(new Blob([input], { type }), { imageOrientation: "from-image" });
  const canvas = document.createElement("canvas");
  try {
    const scale = Math.min(1, 3508 / Math.max(source.width, source.height));
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw Error();
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
  } finally {
    source.close();
  }
  const jpg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.96));
  canvas.width = canvas.height = 0;
  if (!jpg) throw Error();
  const pdf = await PDFDocument.create();
  const image = await pdf.embedJpg(await jpg.arrayBuffer());
  const [short, long] = PageSizes.A4;
  const page = pdf.addPage(image.width > image.height ? [long, short] : [short, long]);
  const { width, height } = image.scaleToFit(page.getWidth() - 36, page.getHeight() - 36);
  page.drawImage(image, {
    width, height, x: (page.getWidth() - width) / 2, y: (page.getHeight() - height) / 2,
  });
  return pdf.save();
}

export async function consentPdf(buffer: ArrayBuffer, info: Pick<DocumentInfo, "size" | "sha256" | "contentType">) {
  if (!buffer.byteLength || buffer.byteLength !== info.size) throw Error();
  if (info.sha256) {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", buffer));
    if (Array.from(digest, b => b.toString(16).padStart(2, "0")).join("") !== info.sha256) throw Error();
  }
  if (info.contentType === "application/pdf") {
    if (new TextDecoder().decode(buffer.slice(0, 5)) !== "%PDF-") throw Error();
    return new Uint8Array(buffer); // Preserve all pages and signatures, byte for byte.
  }
  if (info.contentType !== "image/jpeg" && info.contentType !== "image/png") throw Error();
  return photoToPdf(buffer, info.contentType);
}

export class ExportError extends Error {}

export function saveDownload(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

async function getPrivateJson(path: string, signal: AbortSignal) {
  const response = await fetch(path, { cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(45_000)]) });
  if (response.status === 401 || response.status === 403) throw new ExportError("Zaloguj się ponownie do panelu organizatora.");
  if (!response.ok) throw Error();
  return response.json();
}

type SavePicker = (options: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) =>
  Promise<FileSystemFileHandle>;

async function chooseFile() {
  const picker = (window as Window & { showSaveFilePicker?: SavePicker }).showSaveFilePicker;
  if (!picker || !navigator.userActivation?.isActive) return;
  try {
    return await picker.call(window, {
      suggestedName: archiveName, types: [{ description: "Archiwum ZIP", accept: { "application/zip": [".zip"] } }],
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "SecurityError") return;
    throw error;
  }
}

export async function downloadConsents(signal: AbortSignal, progress: (done: number, total: number) => void) {
  const { ids }: { ids: string[] } = await getPrivateJson("/api/admin/export/consents", signal);
  if (!Array.isArray(ids)) throw Error();
  if (!ids.length) return { count: 0, failed: [] as string[] };
  progress(0, ids.length);
  const target = await chooseFile();
  signal.throwIfAborted();
  const used = new Set<string>();
  const failed: string[] = [];
  let count = 0;
  async function* entries() {
    for (const [i, id] of ids.entries()) {
      let label = "Plik nr " + (i + 1);
      let pdf: Uint8Array | undefined;
      let info: DocumentInfo | undefined;
      for (let attempt = 0; attempt < 2; attempt++) {
        signal.throwIfAborted();
        try {
          const meta: DocumentInfo = await getPrivateJson("/api/admin/participants/" + encodeURIComponent(id) + "/consent?archive=1", signal);
          label = meta.firstName + " " + meta.lastName;
          if (!meta.url || !meta.size) throw Error();
          const response = await fetch(meta.url, {
            signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
            credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
          });
          if (!response.ok) throw Error();
          pdf = await consentPdf(await response.arrayBuffer(), meta);
          info = meta;
          break;
        } catch (error) {
          signal.throwIfAborted();
          if (error instanceof ExportError) throw error;
          if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 600));
        }
      }
      signal.throwIfAborted();
      if (pdf && info) {
        const name = consentFilename(info.firstName, info.lastName, used);
        yield { name: "zgody gala hollywood/" + name, input: pdf };
        count++;
      } else {
        failed.push(label);
      }
      progress(i + 1, ids.length);
    }
    if (!count) throw new ExportError("Nie udało się pobrać żadnej zgody. Sprawdź połączenie i spróbuj ponownie.");
  }

  // Download and convert one attachment at a time. Never send a large ZIP through Netlify.
  const archive = makeZip(entries());
  if (target) {
    await archive.pipeTo(await target.createWritable(), { signal });
  } else {
    const blob = await new Response(archive, { headers: { "Content-Type": "application/zip" } }).blob();
    signal.throwIfAborted();
    saveDownload(blob, archiveName);
  }
  return { count, failed };
}
