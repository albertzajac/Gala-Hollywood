import "server-only";
import { getAdminSession } from "@/lib/security/admin-session";
import { isSameOriginRequest } from "@/lib/security/origin";

export async function requireAdminApi(request: Request) {
  if (!isSameOriginRequest(request)) {
    return { response: Response.json({ error: "Nieprawidłowe żądanie." }, { status: 403 }) } as const;
  }
  const session = await getAdminSession();
  if (!session) {
    return { response: Response.json({ error: "Wymagane jest logowanie administratora." }, { status: 401 }) } as const;
  }
  return { session } as const;
}
