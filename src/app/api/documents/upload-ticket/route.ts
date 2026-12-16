import { randomUUID } from "node:crypto";
import { checkRateLimit, RateLimitUnavailableError, rateLimitedResponse, unavailableResponse } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

function safeFilename(value: unknown) {
  if (typeof value !== "string") return null;
  const filename = value.trim().replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180);
  return filename.length > 0 ? filename : null;
}

export async function POST(request: Request) {
  let payload: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 4_000) return Response.json({ error: "Nieprawidłowe żądanie." }, { status: 413 });
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid body");
    payload = value as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Nieprawidłowe żądanie." }, { status: 400 });
  }

  const filename = safeFilename(payload.filename);
  const contentType = typeof payload.contentType === "string" ? payload.contentType.toLowerCase() : "";
  const sizeBytes = payload.sizeBytes;
  if (!Number.isInteger(payload.age) || (payload.age as number) < 1 || (payload.age as number) >= 18) {
    return Response.json({ error: "Załącznik jest dostępny dla osób niepełnoletnich." }, { status: 400 });
  }
  if (!filename || !ALLOWED_TYPES.has(contentType) || !Number.isInteger(sizeBytes) || (sizeBytes as number) < 1) {
    return Response.json({ error: "Wybierz prawidłowy plik PDF, JPG lub PNG." }, { status: 400 });
  }

  try {
    if (!(await checkRateLimit(request, "document-ticket", 5, 900))) return rateLimitedResponse();
    const admin = createSupabaseAdminClient();
    const { data: settings, error: settingsError } = await admin.from("event_settings")
      .select("registrations_open, minor_document_required, max_document_size_bytes, allowed_document_mime_types")
      .eq("id", true).single();
    if (settingsError) return unavailableResponse();
    if (!settings.registrations_open || !settings.minor_document_required) {
      return Response.json({ error: "Przesyłanie dokumentów nie jest teraz dostępne." }, { status: 409 });
    }
    if ((settings.allowed_document_mime_types as string[]).indexOf(contentType) === -1) {
      return Response.json({ error: "Ten format pliku nie jest dozwolony." }, { status: 400 });
    }
    if ((sizeBytes as number) > settings.max_document_size_bytes) {
      return Response.json({ error: `Plik może mieć maksymalnie ${(settings.max_document_size_bytes / 1048576).toLocaleString("pl-PL")} MB.` }, { status: 413 });
    }

    const path = `staging/${randomUUID()}`;
    const { data: signed, error: signedError } = await admin.storage.from("minor-consents").createSignedUploadUrl(path, { upsert: false });
    if (signedError || !signed?.token) return unavailableResponse();

    const { error: ticketError } = await admin.from("upload_tickets").insert({
      object_path: path,
      expected_filename: filename,
      expected_content_type: contentType,
      expected_size_bytes: sizeBytes,
      expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    });
    if (ticketError) {
      await admin.storage.from("minor-consents").remove([path]);
      return unavailableResponse();
    }

    const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!projectUrl) return unavailableResponse();
    const parsedUrl = new URL(projectUrl);
    const projectRef = parsedUrl.hostname.split(".")[0];
    const endpoint = parsedUrl.hostname.endsWith(".supabase.co")
      ? `https://${projectRef}.storage.supabase.co/storage/v1/upload/resumable`
      : `${parsedUrl.origin}/storage/v1/upload/resumable`;

    return Response.json({
      path,
      token: signed.token,
      endpoint,
      contentType,
      expectedSizeBytes: sizeBytes,
      expiresInSeconds: 7200,
    }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) return unavailableResponse();
    return unavailableResponse();
  }
}
