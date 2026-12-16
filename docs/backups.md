# Kopie zapasowe i odtwarzanie

## Kopia PostgreSQL

Supabase CLI v3 używa `--remote` do wskazania projektu powiązanego komendą `supabase link`. Zapisz role, schemat i dane osobno:

```text
supabase db dump --remote -f roles.sql --role-only
supabase db dump --remote -f schema.sql
supabase db dump --remote -f data.sql --data-only --use-copy -x "storage.buckets_vectors" -x "storage.vector_indexes"
```

Zrzuty zawierają dane uczestników i muszą trafiać do prywatnego, szyfrowanego miejsca poza repozytorium. Ogranicz dostęp i retencję. Projekt hosted trzeba jawnie połączyć i zweryfikować przed wykonaniem komend.

Zrzut CLI pomija zarządzane schematy Supabase, w tym `auth` i `storage`. Konta administratorów Auth odtwarzaj zgodnie z polityką dostępu projektu; nie zakładaj, że dump zawiera ich rekordy.

## Pliki Storage

Dump PostgreSQL nie zawiera treści plików. Backup obiektów z prywatnego bucketu `minor-consents` wykonuj osobno przez uprawniony proces, który pobiera pliki ze Storage API i szyfruje kopię. Zachowaj mapowanie ścieżek z `minor_documents`. Zgody przechowują dane wrażliwe; nie pobieraj ich na niezabezpieczony komputer.

Grafiki z publicznego bucketu `event-assets` również wymagają osobnej kopii, jeśli mają być odtwarzalne.

## Odtwarzanie

1. Odtwarzaj bazę na oddzielnym, czystym projekcie i sprawdź komplet ról, schematu oraz danych.
2. Odtwórz pliki do bucketów Storage i porównaj ścieżki z tabelami `minor_documents` i `event_settings`.
3. Sprawdź RLS, logowanie administratora, konfigurację Storage, liczbę zapisów i stan `email_outbox`.
4. Przed przełączeniem produkcji wstrzymaj zapisy i worker. Nie wysyłaj ponownie wiadomości oznaczonych jako zaakceptowane przez Resend.

Ustal częstotliwość, retencję i cel odtworzenia zgodnie z wymaganiami wydarzenia i wybranym planem. Test odtworzenia wykonuj okresowo w osobnym środowisku.
