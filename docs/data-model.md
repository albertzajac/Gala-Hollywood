# Model danych

| Tabela | Zawartość | Ochrona |
| --- | --- | --- |
| `event_settings` | Jedyny rekord ustawień wydarzenia, cen, zapisów i treści zgód | Publiczny odczyt wyłącznie przez funkcję zwracającą bezpieczny podzbiór; zapis administratora |
| `groups` | Nazwa wyświetlana i klucz Unicode NFC, bez listy publicznej | RLS; odczyt admina, zapis tylko przez funkcje |
| `participants` | Imię, nazwisko, e-mail, parafia, wiek | RLS; wyłącznie admin |
| `registrations` | Rodzaj i status zapisu, grupa, zamrożona cena bazowa i należna, płatność, zgody, klucz idempotencji | RLS; rejestracja przez transakcyjne RPC |
| `minor_documents` | Metadane ścieżki do dokumentu w prywatnym Storage | RLS; pobieranie przez admina po autoryzacji |
| `group_discount_events` | Kolejne okresy osiągnięcia progu przez grupę | RLS; wyłącznie admin |
| `discount_grants` | Historia prawa do zniżki dla danego zapisu | RLS; wyłącznie admin |
| `email_outbox` | Odbiorca, typ, szablon, status, próby i odpowiedź Resend | RLS; wyłącznie worker/admin |
| `admin_users` | Lista dozwolonych identyfikatorów Supabase Auth | RLS; odczyt własnej roli i adminów |
| `admin_audit_log` | Historia istotnych zmian administratorów | RLS; zapis tylko przez funkcje serwerowe |
| `registration_requests` | Klucz idempotencji i odcisk danych żądania | RLS; wyłącznie funkcja rejestracji |
| `registration_rate_limits` | Skróty kluczy limitowania, liczniki i okna | RLS; wyłącznie funkcje serwerowe |

Kwoty są przechowywane jako całkowita liczba groszy, nie typ zmiennoprzecinkowy. Cena bazowa jest kopiowana do rejestracji, żeby późniejsza zmiana cennika nie zmieniła istniejących zapisów. Kwota wpłacona i kwota należna są osobnymi polami.

Aktywne zapisy są oznaczane jako `confirmed`; usunięcie przez administratora zmienia status na `cancelled`, zachowując rekord i historię. Liczebność grupy zawsze wynika z aktywnych rejestracji.
