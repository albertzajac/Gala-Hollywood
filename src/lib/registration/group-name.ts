export function normalizeGroupName(value: string) {
  return value.trim().normalize("NFC").toLocaleLowerCase("pl-PL");
}
