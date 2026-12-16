# Konfiguracja środowisk i wdrożenie

## 1. Lokalny Supabase

Zainstaluj Supabase CLI i runtime kontenerów. W katalogu projektu uruchom `supabase start`, a potem `supabase db reset`, aby zastosować wszystkie migracje lokalnie i odtworzyć bazę od początku. CLI wyświetli lokalny URL API oraz klucze testowe.

Skopiuj `.env.example` do `.env.local` i wstaw wartości lokalnej instancji. W `.env.local` ustaw:

- `NEXT_PUBLIC_SUPABASE_URL` i `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` z lokalnej instancji.
- `SUPABASE_SERVICE_ROLE_KEY` z lokalnej instancji; używa go tylko backend.
- `RATE_LIMIT_HASH_SECRET` jako losowy sekret o długości co najmniej 32 znaków.
- `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.

Sekretów Resend nie dodawaj, dopóki nie testujesz wysyłki. `pnpm dev` uruchamia aplikację lokalnie. Więcej szczegółów: [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), [migracje](https://supabase.com/docs/guides/local-development/database-migrations), [testy bazy](https://supabase.com/docs/guides/database/testing).

## 2. Testy bazy i migracje

Uruchom `pnpm test:unit`, `pnpm typecheck`, `pnpm lint`, `pnpm build` i `supabase test db` na lokalnej bazie.

Test współbieżności wykonuj na jednorazowym, odrębnym projekcie testowym. W `.env.local` ustaw jego URL i service role key, a następnie ustaw `ALLOW_DESTRUCTIVE_CONCURRENCY_SMOKE=YES` i uruchom `pnpm test:concurrency`. Test dopisuje uczestników, anuluje jeden zapis przez service role i zostawia historię, więc nie używaj projektu produkcyjnego.

Przed zastosowaniem migracji do projektu zdalnego sprawdź jego referencję i wykonaj `supabase link --project-ref <PROJECT_REF>`. Następnie przejrzyj `supabase db push --dry-run --remote`; dopiero po weryfikacji zastosuj `supabase db push --remote`. Nie używaj `--yes`, dopóki nie przejrzysz wskazanego projektu i zestawu migracji. Przy aktualnej wersji CLI zdalne operacje wymagają jawnego wskazania celu.

## 3. Supabase Auth, Storage i dane

W Supabase wyłącz publiczne tworzenie kont. Utwórz administratora i dodaj go do `public.admin_users` zgodnie z [instrukcją](admin-bootstrap.md).

Migracja tworzy prywatny bucket `minor-consents` oraz publiczny bucket `event-assets` na grafiki wydarzenia. Dokumenty uczestników nigdy nie trafiają do publicznego bucketu. W produkcji skonfiguruj kopię plików Storage oddzielnie od kopii PostgreSQL; opis jest w [docs/backups.md](backups.md).

## 4. Resend i Cloudflare

1. W Resend dodaj domenę nadawczą i zakończ jej weryfikację.
2. W Cloudflare DNS dodaj dokładne rekordy, które Resend wyświetli dla tej domeny. Nie wpisuj przykładowych wartości z dokumentacji i nie zmieniaj nazw hostów.
3. Pozostaw rekordy weryfikacyjne DNS jako **DNS only**. TXT i MX są w Cloudflare DNS-only; rekordy CNAME służące do weryfikacji również nie powinny przechodzić przez proxy.
4. Po weryfikacji ustaw `RESEND_API_KEY` i `RESEND_FROM_EMAIL` w środowisku Netlify.

Resend wymaga co najmniej jednej zweryfikowanej domeny do wysyłania. Klucze API są wyłącznie po stronie serwera. Worker przechowuje identyfikator Resend i obsługuje nieznany wynik; ręczne ponowienie po przekroczeniu 24 godzin wymaga potwierdzenia, że poprzednie żądanie nie zostało przyjęte.

Przewodniki: [Resend Verified Domains](https://resend.com/docs/dashboard/domains/introduction), [klucze idempotencji Resend](https://resend.com/docs/dashboard/emails/idempotency-keys), [dodawanie rekordów Cloudflare](https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/).

## 5. Netlify

1. Wypchnij kod do wybranego repozytorium GitHub i połącz repozytorium w Netlify.
2. Netlify wykrywa Next.js i App Router. Repozytorium zawiera `netlify.toml` z `pnpm build`, Node.js 24 i katalogiem funkcji.
3. Ustaw zmienne z `.env.example` w konfiguracji środowiska Netlify. Dla Deploy Previews i produkcji używaj oddzielnych projektów Supabase, oddzielnych kluczy i oddzielnych domen nadawczych.
4. Po deployu sprawdź `/`, `/admin/login`, ścieżkę odzyskiwania błędów oraz logi funkcji.

`netlify/functions/outbox-worker.mts` działa według harmonogramu `* * * * *` w UTC. Scheduled Functions są dostępne w planach Netlify, ale podlegają limitom czasu i zużycia danego planu. Sprawdzaj logi workera i stan `email_outbox` po uruchomieniu.

Dokumentacja: [Next.js na Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) i [Scheduled Functions](https://docs.netlify.com/build/functions/scheduled-functions/).

## 6. Domena strony

Dodaj domenę w Netlify, a następnie skopiuj wymagane rekordy hosta do Cloudflare DNS. Wartości zależą od konkretnej domeny i instrukcji wyświetlonej przez Netlify; nie są wpisane na stałe w repozytorium. Dopiero po skonfigurowaniu HTTPS ustaw `NEXT_PUBLIC_SITE_URL` na adres produkcyjny.

## 7. Kontrola przed otwarciem zapisów

Wprowadź termin, lokalizację, cenę i treści zgód. Wykonaj `supabase test db`, jednostkowe testy oraz prawdziwy test współbieżności na oddzielnej bazie. Sprawdź logowanie administratora, prywatny dostęp do dokumentów, CSV, wysyłkę testową, ponowienie błędnej wiadomości, przywracanie kopii i całą rejestrację na telefonie. Dopiero wtedy w panelu otwórz zapisy.
