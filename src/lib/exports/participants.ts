import type { Row, CellObject } from "write-excel-file/universal-single-thread";

export type Registration = {
  registration_id: string;
  first_name: string;
  last_name: string;
  email: string;
  parish_name: string;
  age: number;
  registration_type: "individual" | "group";
  group_name: string | null;
  amount_due_cents: number;
  amount_paid_cents: number;
  refunded_cents: number;
  payment_status: "paid" | "unpaid" | "refund_cancelled";
  registration_status: "confirmed";
  registered_at: string;
  has_minor_document: boolean;
  total_count: number;
};

export type ExportRow = Registration & {
  favorite_color_name: string | null;
  minor_consent_on_site_at: string | null;
  discount_cents: number;
};

const payments = { paid: "Opłacone", unpaid: "Nieopłacone", refund_cancelled: "Zwrot / anulowanie" };
const warsaw = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

// Excel stores a local date and time without a timezone.
function localDate(iso: string) {
  const parts = Object.fromEntries(warsaw.formatToParts(new Date(iso)).map(p => [p.type, p.value]));
  return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second));
}

type Column = {
  title: string; width: number; read: (r: ExportRow) => string | number | Date;
  kind?: "money" | "payment" | "consent" | "name";
};
const columns: Column[] = [
  { title: "Imię", width: 18, kind: "name", read: r => r.first_name },
  { title: "Nazwisko", width: 24, kind: "name", read: r => r.last_name },
  { title: "Wiek", width: 10, read: r => r.age },
  { title: "Płatność", width: 24, kind: "payment", read: r => payments[r.payment_status] },
  { title: "Zgoda opiekuna", width: 27, kind: "consent", read: r => r.has_minor_document
      ? "Przesłana" : r.age >= 18 ? "Nie dotyczy" : r.minor_consent_on_site_at ? "Do oddania na miejscu" : "Brak" },
  { title: "Rodzaj zapisu", width: 20, read: r => r.registration_type === "group" ? "Grupowy" : "Indywidualny" },
  { title: "Grupa", width: 25, read: r => r.group_name ?? "" },
  { title: "Zniżka (zł)", width: 16, kind: "money", read: r => r.discount_cents / 100 },
  { title: "Należność (zł)", width: 20, kind: "money", read: r => r.amount_due_cents / 100 },
  { title: "Wpłacono (zł)", width: 19, kind: "money", read: r => r.amount_paid_cents / 100 },
  { title: "Zwrot (zł)", width: 16, kind: "money", read: r => r.refunded_cents / 100 },
  { title: "E-mail", width: 36, read: r => r.email },
  { title: "Parafia", width: 35, read: r => r.parish_name },
  { title: "Ulubiony kolor", width: 23, read: r => r.favorite_color_name ?? "" },
  { title: "Data zapisu", width: 25, read: r => localDate(r.registered_at) },
  { title: "Status zapisu", width: 20, read: () => "Aktywny" },
];

function singleLine(text: string) {
  return text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/gu, " ").trim();
}

function csvText(text: string) {
  const value = singleLine(text);
  // An enclosing pair of quotes alone does not stop spreadsheet formulas.
  const safe = /^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function participantCsv(rows: ExportRow[]) {
  const header = columns.map(c => csvText(c.title)).join(";");
  const body = rows.map(row => columns.map(c => {
    const value = c.read(row);
    if (value instanceof Date) {
      const [date, time] = value.toISOString().split("T");
      return date.split("-").reverse().join(".") + " " + time.slice(0, 8);
    }
    if (typeof value === "number") return c.kind === "money" ? value.toFixed(2).replace(".", ",") : String(value);
    return csvText(value);
  }).join(";"));
  return "\uFEFF" + [header, ...body].join("\r\n") + "\r\n";
}

export async function participantWorkbook(rows: ExportRow[]) {
  const { default: writeExcelFile } = await import("write-excel-file/universal-single-thread");
  const header: Row = columns.map(c => ({
    type: String, value: c.title, height: 32, alignVertical: "center", indent: 1,
    fontWeight: "bold", textColor: "#FFF7EA", backgroundColor: "#551824",
    bottomBorderColor: "#C9A265", bottomBorderStyle: "medium",
  }));
  const data = rows.map((row, i): Row => columns.map((c): CellObject => {
    const value = c.read(row);
    const style = {
      backgroundColor: i % 2 ? "#F7F1E9" : "#FFFFFF", textColor: "#302321",
      height: 24, alignVertical: "center" as const, indent: 1,
    };
    if (value instanceof Date) return { ...style, type: Date, value, format: "dd.mm.yyyy hh:mm:ss" };
    if (typeof value === "number") return {
      ...style, type: Number, value, align: "right", format: c.kind === "money" ? '#,##0.00 "zł"' : "0",
    };
    const paid = c.kind === "payment" && row.payment_status === "paid";
    const missing = c.kind === "consent" && value === "Brak";
    return {
      ...style, type: String, value: singleLine(value), align: "left",
      ...(paid && { backgroundColor: "#772738", textColor: "#FFFFFF" }),
      ...(missing && { backgroundColor: "#FBE3DD", textColor: "#892A30" }),
      ...(c.kind === "name" || c.kind === "payment" || missing ? { fontWeight: "bold" } : {}),
    };
  }));
  return writeExcelFile([header, ...data], {
    sheet: "Uczestnicy", columns: columns.map(({ width }) => ({ width })),
    stickyColumnsCount: 2, stickyRowsCount: 1, showGridLines: false, orientation: "landscape",
    autoFilter: { from: { row: 1, column: 1 }, to: { row: data.length + 1, column: columns.length } },
  }, {
    // Include Excel's built-in Normal style for readers that expect a named default.
    features: [{ files: { transform: {
      "xl/styles.xml": {
        transform(xml) {
          if (xml.includes("<cellStyles") || xml.includes("<cellStyleXfs")) return xml;
          return xml
            .replace("<cellXfs", '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs')
            .replace("</cellXfs>", '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>');
        },
      },
    } } }],
  }).toArrayBuffer();
}
