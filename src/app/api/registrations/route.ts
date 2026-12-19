import { createHash } from "node:crypto";
import { dispatchFresh, processRegistrationConfirmation } from "@/lib/mail/worker";
import { after } from "next/server";
import { checkRateLimit, RateLimitUnavailableError, rateLimitedResponse, unavailableResponse } from "@/lib/security/rate-limit";
import { InputValidationError, parseRegistrationInput } from "@/lib/registration/validation";
import { resolveFavoriteColor } from "@/lib/registration/favorite-color";
import { isDocumentMetadataAllowed } from "@/lib/registration/document-validation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME_SIGNATURES: Record<string, (bytes: Uint8Array) => boolean> = {
  "application/pdf": (bytes) => bytes.length >= 5 && new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-",
  "image/jpeg": (bytes) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/png": (bytes) => bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte),
};
const MAX_DOCUMENT_SIZE_BYTES = 50 * 1024 * 1024;

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function mapDatabaseError(message: string) {
  if (message.includes("DUPLICATE_PARTICIPANT_EMAIL")) return { message: "Zgłoszenie na ten adres e-mail już istnieje.", status: 409 };
  if (message.includes("DUPLICATE_PARTICIPANT_NAME")) return { message: "Zgłoszenie na to imię i nazwisko już istnieje.", status: 409 };
  if (message.includes("AGE_NOT_ALLOWED")) return { message: "Wiek uczestnika jest poza zakresem dopuszczonym przez organizatora.", status: 400 };
  if (message.includes("INVALID_CONSENT_CHOICE")) return { message: "Sprawdź sposób dostarczenia zgody opiekuna.", status: 400 };
  if (message.includes("GROUP_FULL")) return { message: "Ta grupa osiągnęła maksymalną liczbę uczestników. Wpisz inną nazwę grupy, aby kontynuować.", status: 409 };
  if (message.includes("REGISTRATIONS_CLOSED")) return { message: "Zapisy są obecnie zamknięte.", status: 409 };
  if (message.includes("GROUP_REGISTRATIONS_DISABLED")) return { message: "Zapisy grupowe są obecnie wyłączone.", status: 409 };
  if (message.includes("MINOR_DOCUMENT_REQUIRED") || message.includes("DOCUMENT_UPLOAD_NOT_VERIFIED")) return { message: "Nie udało się potwierdzić przesłania zgody. Załącz dokument ponownie.", status: 400 };
  if (message.includes("IDEMPOTENCY_KEY_REUSED")) return { message: "Dane zgłoszenia się zmieniły. Wyślij formularz ponownie.", status: 409 };
  if (message.includes("PRICE_NOT_CONFIGURED") || message.includes("EVENT_NOT_CONFIGURED") || message.includes("GUARDIAN_CONSENT_NOT_CONFIGURED")) return { message: "Rejestracja nie jest jeszcze skonfigurowana.", status: 409 };
  if (message.includes("REQUIRED_ACKNOWLEDGEMENT_MISSING")) return { message: "Zaznacz wymagane oświadczenia.", status: 400 };
  if (message.includes("INVALID_")) return { message: "Popraw dane formularza i spróbuj ponownie.", status: 400 };
  return { message: "Nie udało się zapisać zgłoszenia. Spróbuj ponownie za moment.", status: 503 };
}

export async function POST(request: Request) {
  try {
    if (!(await checkRateLimit(request, "registration-ip", 20, 900))) return rateLimitedResponse();
  } catch {
    return unavailableResponse();
  }

  let payload: unknown;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 24_000) return errorResponse("Dane formularza są zbyt duże.", 413);
    payload = JSON.parse(raw);
  } catch {
    return errorResponse("Nieprawidłowe dane formularza.", 400);
  }

  let input;
  try {
    // The database enforces today's event rules after it has resolved any saved idempotent retry.
    input = parseRegistrationInput(payload, false);
  } catch (error) {
    if (error instanceof InputValidationError) return errorResponse(error.message, 400);
    return errorResponse("Nieprawidłowe dane formularza.", 400);
  }

  try {
    if (!(await checkRateLimit(request, "registration-email", 8, 900, input.email))) return rateLimitedResponse();
    const admin = createSupabaseAdminClient();
    let documentHash: string | null = null;

    if (input.document) {
      if (!isDocumentMetadataAllowed(
        input.document.contentType,
        input.document.sizeBytes,
        MAX_DOCUMENT_SIZE_BYTES,
        Object.keys(MIME_SIGNATURES),
      )) {
        return errorResponse("Załączony dokument przekracza maksymalny rozmiar lub ma niedozwolony format.", 400);
      }

      const { data: ticket, error: ticketError } = await admin.from("upload_tickets")
        .select("expected_filename, expected_content_type, expected_size_bytes, actual_content_type, actual_size_bytes, actual_sha256_hex, status, expires_at")
        .eq("object_path", input.document.path).maybeSingle();
      if (ticketError || !ticket || ticket.expected_filename !== input.document.filename
        || ticket.expected_content_type !== input.document.contentType
        || ticket.expected_size_bytes !== input.document.sizeBytes
        || !["issued", "uploaded", "linked"].includes(ticket.status)
        || (ticket.status !== "linked" && new Date(ticket.expires_at).getTime() <= Date.now())) {
        return errorResponse("Załącznik wygasł lub nie pasuje do zgłoszenia. Prześlij go ponownie.", 400);
      }

      if (ticket.status === "linked") {
        if (ticket.actual_content_type !== input.document.contentType
          || ticket.actual_size_bytes !== input.document.sizeBytes
          || typeof ticket.actual_sha256_hex !== "string"
          || !/^[0-9a-f]{64}$/u.test(ticket.actual_sha256_hex)) {
          return errorResponse("Nie udało się potwierdzić wcześniejszego przesłania zgody.", 400);
        }
        documentHash = ticket.actual_sha256_hex;
      } else {
        const { data: file, error: fileError } = await admin.storage.from("minor-consents").download(input.document.path);
        if (fileError || !file || file.size !== input.document.sizeBytes || file.size > MAX_DOCUMENT_SIZE_BYTES) {
          return errorResponse("Nie udało się odczytać załącznika. Prześlij go ponownie.", 400);
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (!MIME_SIGNATURES[input.document.contentType]?.(bytes)) {
          return errorResponse("Zawartość pliku nie zgadza się z jego formatem.", 400);
        }
        documentHash = createHash("sha256").update(bytes).digest("hex");

        const { error: verifyError } = await admin.rpc("mark_upload_ticket_verified", {
          p_object_path: input.document.path,
          p_content_type: input.document.contentType,
          p_size_bytes: bytes.byteLength,
          p_sha256_hex: documentHash,
        });
        if (verifyError) return errorResponse("Nie udało się zweryfikować załącznika. Prześlij go ponownie.", 400);
      }
    }

    const color = resolveFavoriteColor(input.favoriteColor);
    const { data, error } = await admin.rpc("register_participant_with_favorite_color", {
      p_idempotency_key: input.idempotencyKey,
      p_registration_type: input.registrationType,
      p_first_name: input.firstName,
      p_last_name: input.lastName,
      p_email: input.email,
      p_parish_name: input.parishName,
      p_age: input.age,
      p_group_name: input.groupName,
      p_terms_accepted: input.termsAccepted,
      p_privacy_notice_acknowledged: input.privacyNoticeAcknowledged,
      p_communications_consent: input.communicationsConsent,
      p_document_path: input.document?.path ?? null,
      p_document_filename: input.document?.filename ?? null,
      p_document_mime_type: input.document?.contentType ?? null,
      p_document_size_bytes: input.document?.sizeBytes ?? null,
      p_document_sha256_hex: documentHash,
      p_consent_on_site: input.consentOnSite,
      p_favorite_color_hex: color.recognized ? color.hex : null,
      p_favorite_color_name: input.favoriteColor || null,
    });

    if (error || !data?.registration_id) {
      const result = mapDatabaseError(error?.message ?? "UNKNOWN");
      return errorResponse(result.message, result.status);
    }

    if (input.document && data.replayed) {
      const { data: linkedDocument } = await admin.from("minor_documents").select("object_path")
        .eq("registration_id", data.registration_id).maybeSingle();
      if (linkedDocument?.object_path !== input.document.path) {
        await admin.storage.from("minor-consents").remove([input.document.path]);
      }
    }

    try {
      await processRegistrationConfirmation(data.registration_id);
    } catch {
      // The registration is saved. The scheduled worker can retry a pending message.
      console.error("Immediate registration confirmation failed", data.registration_id);
    }
    if (input.registrationType === "group" && !data.replayed) {
      after(async () => { await dispatchFresh({ discounts: true }); });
    }
    return Response.json({
      success: true,
      registrationId: data.registration_id,
      amountDueCents: data.amount_due_cents,
      replayed: data.replayed === true,
    }, { status: data.replayed ? 200 : 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) return unavailableResponse();
    return unavailableResponse();
  }
}
