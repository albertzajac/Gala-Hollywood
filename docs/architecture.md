# Architektura

## Przegląd

```mermaid
flowchart LR
  V[Uczestnik] --> N[Next.js: strona i formularz]
  N --> R[Route Handler: walidacja, limity, upload]
  R -->|RPC w jednej transakcji| P[(Supabase PostgreSQL)]
  P --> O[email_outbox]
  W[Worker Netlify: wysyłka i ponawianie] --> O
  W --> E[Resend API]
  R --> S[(Supabase Storage: prywatny bucket zgód)]
  A[Administrator: Supabase Auth] --> D[Next.js /admin]
  D -->|autoryzowane RPC| P
  C[Cloudflare DNS] -. rekordy domeny .-> N
```

## Granice zaufania

- Przeglądarka wysyła wyłącznie dane formularza i klucz idempotencji. Nie wykonuje bezpośrednio zapisu do tabel.
- Route Handler waliduje wszystkie pola, ogranicza tempo zapytań i weryfikuje bajty uploadu. Klucz service role występuje wyłącznie po stronie serwera.
- PostgreSQL rozstrzyga dostępność miejsc i przyznanie zniżki pod blokadą wiersza grupy. Frontendowy podgląd grup jest informacyjny i nigdy nie rezerwuje miejsca.
- Dane osobowe, dokumenty i kolejka e-mail nie są publicznie odczytywalne. Administrator uwierzytelnia się przez Supabase Auth; RLS i funkcje RPC weryfikują jego rolę.
- Rejestracja i utworzenie zadań e-mail odbywają się w jednej transakcji. Błąd Resend nie cofa zapisu.

## Komponenty

- **Next.js App Router**: publiczna strona wydarzenia, formularz, Route Handlers i `/admin`.
- **Supabase PostgreSQL**: ustawienia wydarzenia, uczestnicy, zapisy, grupy, historia zniżek, log audytowy i outbox.
- **Supabase Auth**: logowanie administratorów; tworzenie kont publicznych wyłączone.
- **Supabase Storage**: prywatny bucket `minor-consents`; brak publicznych URL-i.
- **Resend**: wysyłanie wiadomości z kolejki z idempotencją i retry.
- **Netlify**: hosting Next.js i harmonogram/wywołanie workerów outbox.
- **Netlify Scheduled Function**: co minutę pobiera ograniczoną liczbę wiadomości z kolejki i sprząta wygasłe uploady.
- **Cloudflare**: DNS domeny i rekordy weryfikacyjne Resend.

## Integralność grup

Nazwy są przycinane, normalizowane do Unicode NFC i porównywane bez rozróżnienia wielkości liter. Unikalny indeks w PostgreSQL blokuje równoległe utworzenie tej samej grupy. Funkcja rejestracji blokuje konkretny wiersz grupy `FOR UPDATE`, sprawdza aktualny stan aktywnych zapisów i wstawia zapis w tej samej transakcji. Przy ostatnim miejscu tylko jedna transakcja może zatwierdzić zapis.

## Wysyłka e-mail

Outbox jest trwałym źródłem prawdy. Worker pobiera wiadomości oczekujące z blokadą `SKIP LOCKED`, zapisuje wynik próby, identyfikator Resend i błąd. Klucze idempotencji zapobiegają tworzeniu duplikatów. Status `sent` oznacza akceptację przez API, a nie gwarantowane dostarczenie do skrzynki.

Nieznany wynik wysyłki zachowuje stan, by uniknąć automatycznego duplikatu po upływie okna idempotencji Resend. Ręczne ponowienie po tym czasie wymaga potwierdzenia administratora.

## Wdrażanie

Migracje są wersjonowane w repozytorium. Netlify buduje projekt z Node.js 24, a sekretów używa wyłącznie z ustawień środowiskowych. Deploy preview powinien korzystać z osobnego projektu Supabase i osobnej domeny nadawczej.
