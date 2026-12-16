import { randomUUID } from "node:crypto";
import { requireAdminApi } from "@/lib/security/admin-api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const extensionFor: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Nieprawidłowe dane pliku." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ error: "Nieprawidłowe dane pliku." }, { status: 400 });
  const file = body as Record<string, unknown>;
  const contentType = typeof file.contentType === "string" ? file.contentType : "";
  const sizeBytes = file.sizeBytes;
  if (!extensionFor[contentType] || !Number.isInteger(sizeBytes) || (sizeBytes as number) < 1 || (sizeBytes as number) > 20 * 1024 * 1024) {
    return Response.json({ error: "Wybierz obraz JPG, PNG lub WebP o wielkości do 20 MB." }, { status: 400 });
  }
  const path = `event/${randomUUID()}.${extensionFor[contentType]}`;
  const { data, error } = await createSupabaseAdminClient().storage.from("event-assets").createSignedUploadUrl(path, { upsert: false });
  if (error || !data?.token) return Response.json({ error: "Nie udało się przygotować przesyłania grafiki." }, { status: 503 });
  return Response.json({ path, token: data.token, contentType }, { headers: { "Cache-Control": "no-store, private" } });
}
