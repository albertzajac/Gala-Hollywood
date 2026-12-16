# Decyzje i ograniczenia przed produkcją

## Dane wydarzenia i treści prawne

- Organizator musi uzupełnić termin, lokalizację, cenę, kontakt, regulamin, informację o prywatności i tekst zgody opiekuna.
- Treści prawne i retencję danych powinien zweryfikować organizator z odpowiednim doradcą. Aplikacja nie deklaruje zgodności prawnej.
- Decyzja o zniżkach po usunięciu lub przeniesieniu uczestnika należy do administratora. Panel wymaga wyboru zachowania lub cofnięcia wcześniej przyznanych zniżek.
- Cena bazowa już zapisanych uczestników nie zmienia się przy edycji cennika. Aktywne zdarzenie zniżkowe przechowuje próg i kwotę obowiązujące w chwili jego rozpoczęcia.

## Infrastruktura do skonfigurowania

- Oddzielne projekty Supabase dla lokalnego, testowego i produkcyjnego środowiska.
- Administrator Supabase Auth oraz ograniczony dostęp do service role key.
- Domena i zweryfikowany nadawca Resend, klucz API po stronie serwera oraz konfiguracja DNS w Cloudflare.
- Repozytorium GitHub, projekt Netlify, zmienne środowiskowe, domena i procedury kopii/odtwarzania.

## Weryfikacja techniczna

- Build produkcyjny, kontrola typów, lint i testy jednostkowe przechodzą lokalnie.
- Migracje, pgTAP, test RLS na działającym Supabase i konkurencyjne zapisy nie zostały uruchomione. Wymagają Supabase CLI i osobnej lokalnej albo stagingowej bazy.
- Testy end-to-end na prawdziwym Supabase/Storage/Resend i wdrożeniowy smoke test wymagają skonfigurowanych usług.
- Próba lokalnego HTTP nie powiodła się w tym środowisku: Next dev dostał `EPERM` przy odczycie `AGENTS.md`, a produkcyjny serwer nie odpowiadał na lokalnym porcie.

## Operacje

- Zdarzenia wysłania wiadomości do `email_outbox` są trwale zapisane; `sent` oznacza akceptację przez Resend, nie gwarantowane dostarczenie do skrzynki.
- Idempotencja dostawcy Resend ma ograniczony okres. Po 24 godzinach ponowienie wiadomości z nieznanym wynikiem wymaga od administratora potwierdzenia, że poprzednie żądanie nie zostało przyjęte.
- Baza nie przechowuje treści plików Storage; kopie obu zasobów trzeba wykonywać osobno.
- Wymagane są ustalone przez organizatora zasady retencji i okresowe testy odtworzenia danych oraz plików.
