export type RegistrationInput = {
  idempotencyKey: string;
  registrationType: "individual" | "group";
  firstName: string;
  lastName: string;
  email: string;
  parishName: string;
  favoriteColor: string;
  age: number;
  groupName: string | null;
  termsAccepted: boolean;
  privacyNoticeAcknowledged: boolean;
  communicationsConsent: boolean;
  consentOnSite: boolean;
  document: {
    path: string;
    filename: string;
    contentType: string;
    sizeBytes: number;
  } | null;
};

export class InputValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputValidationError";
  }
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new InputValidationError("Nieprawidłowe dane formularza.");
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, label: string, min: number, max: number) {
  if (typeof value !== "string") throw new InputValidationError(`Uzupełnij pole: ${label}.`);
  const normalized = value.trim();
  const length = [...normalized].length;
  if (length < min || length > max) throw new InputValidationError(`Pole „${label}” ma nieprawidłową długość.`);
  return normalized;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const DOCUMENT_PATH = /^staging\/[0-9a-f-]{36}$/i;
const DOCUMENT_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

export function parseRegistrationInput(value: unknown, minorDocumentRequired = true): RegistrationInput {
  const body = record(value);
  if (typeof body.idempotencyKey !== "string" || !UUID.test(body.idempotencyKey)) {
    throw new InputValidationError("Odśwież formularz i spróbuj ponownie.");
  }
  if (body.registrationType !== "individual" && body.registrationType !== "group") {
    throw new InputValidationError("Wybierz rodzaj zapisu.");
  }

  const firstName = text(body.firstName, "imię", 1, 80);
  const lastName = text(body.lastName, "nazwisko", 1, 100);
  const email = text(body.email, "adres e-mail", 3, 254).toLocaleLowerCase("pl-PL");
  const parishName = text(body.parishName, "parafia", 1, 160);
  const favoriteColor = body.favoriteColor === undefined ? "" : text(body.favoriteColor, "ulubiony kolor", 0, 60);
  if (!EMAIL.test(email)) throw new InputValidationError("Podaj prawidłowy adres e-mail.");
  if (!Number.isInteger(body.age) || (body.age as number) < 1 || (body.age as number) > 120) {
    throw new InputValidationError("Podaj prawidłowy wiek.");
  }
  if (typeof body.termsAccepted !== "boolean" || typeof body.privacyNoticeAcknowledged !== "boolean") {
    throw new InputValidationError("Zaakceptuj wymagane oświadczenia.");
  }
  if (body.communicationsConsent !== undefined && typeof body.communicationsConsent !== "boolean") {
    throw new InputValidationError("Nieprawidłowy wybór zgody na wiadomości.");
  }
  if (body.consentOnSite !== undefined && typeof body.consentOnSite !== "boolean") {
    throw new InputValidationError("Nieprawidłowy wybór sposobu dostarczenia zgody.");
  }

  const groupName = body.registrationType === "group"
    ? text(body.groupName, "nazwę grupy", 2, 80).normalize("NFC")
    : null;
  if (body.registrationType === "individual" && body.groupName !== undefined && body.groupName !== null && body.groupName !== "") {
    throw new InputValidationError("Zapis indywidualny nie może wskazywać grupy.");
  }

  let document: RegistrationInput["document"] = null;
  if (body.document !== undefined && body.document !== null) {
    const rawDocument = record(body.document);
    const path = text(rawDocument.path, "dokument", 1, 100);
    const filename = text(rawDocument.filename, "nazwę pliku", 1, 180).replace(/[\\/\u0000-\u001f]/g, "_");
    const contentType = text(rawDocument.contentType, "typ dokumentu", 1, 80).toLowerCase();
    const sizeBytes = rawDocument.sizeBytes;
    if (!DOCUMENT_PATH.test(path) || !DOCUMENT_TYPES.has(contentType) || !Number.isInteger(sizeBytes) || (sizeBytes as number) < 1) {
      throw new InputValidationError("Załączony dokument ma nieprawidłowe dane.");
    }
    document = { path, filename, contentType, sizeBytes: sizeBytes as number };
  }

  const age = body.age as number;
  const consentOnSite = body.consentOnSite === true;
  if (consentOnSite && (age >= 18 || document)) throw new InputValidationError("Wybierz jeden sposób dostarczenia zgody dla osoby niepełnoletniej.");
  if (age < 18 && minorDocumentRequired && !document && !consentOnSite) throw new InputValidationError("Do rejestracji osoby niepełnoletniej dołącz zgodę.");
  if (age >= 18 && document) throw new InputValidationError("Załącznik nie jest wymagany dla osoby pełnoletniej.");

  return {
    idempotencyKey: body.idempotencyKey,
    registrationType: body.registrationType,
    firstName,
    lastName,
    email,
    parishName,
    favoriteColor,
    age,
    groupName,
    termsAccepted: body.termsAccepted,
    privacyNoticeAcknowledged: body.privacyNoticeAcknowledged,
    communicationsConsent: false,
    consentOnSite,
    document,
  };
}
