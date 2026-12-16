# Hollywood Gala — system rejestracji uczestników

Aplikacja Next.js 16 i Supabase do rejestracji uczestników wydarzenia. Dostępność miejsc, idempotencja, uprawnienia do zniżek i kolejka wiadomości są rozstrzygane po stronie PostgreSQL. Dokumenty osób niepełnoletnich trafiają do prywatnego Supabase Storage.

## Co jest zaimplementowane

- Responsywna, redakcyjna strona wydarzenia i wieloetapowy formularz zapisów.
- Zapisy indywidualne i grupowe z normalizacją nazw Unicode, podglądem dostępności, idempotencją i weryfikacją dokumentu.
- Transakcyjne RPC dla zapisów, limitów grup, zniżek, anulowania, przenoszenia uczestnika, zmian ustawień i audytu.
- Chroniony panel `/admin`: dashboard, uczestnicy, płatności, zgody, CSV, grupy, historia zniżek, ustawienia i centrum wiadomości.
- Transactional outbox z Netlify Scheduled Function oraz wysyłką Resend.
- Migracje, lokalne testy jednostkowe, pgTAP i skrypt współbieżności dla odrębnego projektu testowego.

## Wymagania lokalne

- Node.js 24 i pnpm 11.
- Supabase CLI i Docker Desktop (lub inny wspierany runtime kontenerów) do lokalnej bazy.
- Konto/projekt Supabase, Netlify i Resend do testów usług zewnętrznych oraz wdrożenia.

## Uruchomienie lokalne

1. Zainstaluj zależności: `pnpm install`.
2. Uruchom lokalny Supabase: `supabase start`.
3. Skopiuj wartości `API URL`, `anon/publishable key` i `service_role key` z wyniku CLI do `.env.local`, zgodnie z nazwami w [.env.example](.env.example). Nie commituj `.env.local`.
4. Zastosuj migracje na lokalnej bazie: `supabase db reset`.
5. Uruchom Next.js: `pnpm dev`.

`supabase db reset` odtwarza lokalną bazę od początku. Nie uruchamiaj go z `--remote` na środowisku zawierającym ważne dane.

## Testy i kontrole

- `pnpm test:unit` — walidacja formularza, normalizacja nazw i ograniczenia plików.
- `pnpm typecheck`, `pnpm lint`, `pnpm build` — TypeScript, lint i build produkcyjny.
- `supabase test db` — pgTAP na lokalnym Supabase; testy SQL są w `supabase/tests/database/`.
- `pnpm test:concurrency` — dwie równoczesne próby zajęcia ostatniego miejsca na **jednorazowym, odrębnym projekcie testowym**. Wymaga `.env.local` testowej bazy, limitu grupy najwyżej 100 osób oraz `ALLOW_DESTRUCTIVE_CONCURRENCY_SMOKE=YES`. Test dopisuje rejestracje, anulowuje jeden zapis i pozostawia historię.

Test współbieżności wymaga działającego harmonogramu konfiguracji wydarzenia, ale używa adresów `@example.invalid`, aby nie wysyłać wiadomości do uczestników. Nie uruchamiaj go na produkcji.

## Pierwszy administrator

1. Utwórz użytkownika w Supabase Auth.
2. Wyłącz publiczne rejestrowanie kont w ustawieniach Auth.
3. W SQL Editorze dodaj ten identyfikator do `public.admin_users` zgodnie z instrukcją w [docs/admin-bootstrap.md](docs/admin-bootstrap.md).
4. Zaloguj się pod `/admin/login`.

Rejestracja uczestników pozostaje zamknięta do czasu ustawienia ceny, terminu, miejsca, regulaminu i informacji o prywatności. Otwórz ją dopiero po weryfikacji tekstów i ustawień wydarzenia.

## Wdrożenie i operacje

Szczegóły lokalnego Supabase, Netlify, Resend i Cloudflare są w [docs/deployment.md](docs/deployment.md). Zasady kopii bazy i plików Storage są opisane w [docs/backups.md](docs/backups.md).

## Stan gotowości

Kod aplikacji przechodzi build produkcyjny, kontrolę typów, lint i testy jednostkowe. Migracje i testy pgTAP nie zostały uruchomione, a test współbieżności nie został wykonany: w tym środowisku nie ma Supabase CLI, PostgreSQL, Dockera ani danych dostępowych do oddzielnego projektu testowego. Test HTTP strony również nie przeszedł — lokalny serwer developerski otrzymał `EPERM` przy odczycie pliku `AGENTS.md`, a produkcyjny serwer nie odpowiadał na lokalnym porcie.

Nie wdrażaj jeszcze zapisów na wydarzenie. Najpierw uruchom Supabase lokalnie, zastosuj migracje, sprawdź pgTAP, a potem wykonaj prawdziwy test dwóch równoczesnych zapisów na osobnej bazie testowej. Przed produkcją uzupełnij dane organizatora, teksty prawne, domenę i sekrety.
