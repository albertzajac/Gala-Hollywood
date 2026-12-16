import "server-only";
import { createHmac } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export class RateLimitUnavailableError extends Error {}

function clientAddress(request: Request) {
  const platformAddress = request.headers.get("x-nf-client-connection-ip");
  if (platformAddress) return platformAddress.trim();
  const forwarded = request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim();
  if (forwarded) return forwarded;
  return "unknown-address";
}

export async function checkRateLimit(
  request: Request,
  scope: string,
  maxRequests: number,
  windowSeconds: number,
  identity = "",
) {
  const secret = process.env.RATE_LIMIT_HASH_SECRET;
  if (!secret || secret.length < 32) throw new RateLimitUnavailableError("Rate limit hashing is not configured.");

  const identityHash = createHmac("sha256", secret)
    .update(`${scope}\0${clientAddress(request)}\0${identity.trim().toLocaleLowerCase("pl-PL")}`)
    .digest("hex");
  const { data, error } = await createSupabaseAdminClient().rpc("consume_registration_rate_limit", {
    p_identity_hash: identityHash,
    p_max_requests: maxRequests,
    p_window_seconds: windowSeconds,
  });

  if (error || typeof data !== "boolean") throw new RateLimitUnavailableError("The rate limit service did not respond.");
  return data;
}

export function rateLimitedResponse() {
  return Response.json(
    { error: "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie." },
    { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "60" } },
  );
}

export function unavailableResponse() {
  return Response.json(
    { error: "Usługa jest chwilowo niedostępna. Spróbuj ponownie za moment." },
    { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } },
  );
}
