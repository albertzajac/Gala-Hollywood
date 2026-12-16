# Przepływ rejestracji

```mermaid
sequenceDiagram
  participant U as Uczestnik
  participant F as Formularz
  participant H as Next.js Route Handler
  participant S as Supabase Storage
  participant DB as PostgreSQL
  participant O as email_outbox
  participant R as Resend
  U->>F: Wybiera indywidualnie lub w grupie
  F->>H: Podgląd konkretnej wpisanej grupy (debounce)
  H->>DB: Limit + bezpieczna funkcja podglądu
  DB-->>F: Liczba osób, limit, wolne miejsca, dystans do progu
  U->>F: Wypełnia dane, zgody i dokument małoletniego
  F->>H: Pobiera jednorazowy podpisany bilet uploadu
  H->>DB: Zapisuje oczekiwane metadane i termin biletu
  F->>S: Przesyła dokument bezpośrednio do prywatnego Storage
  F->>H: Wysyła formularz z idempotency key
  H->>H: Waliduje długości, wiek, MIME, rozmiar i bajty pliku
  H->>S: Pobiera i weryfikuje bajty, rozmiar i podpis pliku
  H->>DB: RPC rejestracji z kluczem idempotencji i biletem uploadu
  DB->>DB: Blokuje grupę, sprawdza limit, zapisuje i kolejkowuje e-maile
  DB-->>H: Zatwierdzony identyfikator lub bezpieczny błąd
  H-->>F: Potwierdzenie dopiero po COMMIT
  O->>R: Worker wysyła potwierdzenie i informacje o zniżce
```

Jeśli wynik żądania jest nieznany po przerwaniu połączenia, klient ponawia tę samą operację z tym samym kluczem idempotencji. Serwer odczytuje poprzedni wynik zamiast tworzyć kolejny zapis. Jeżeli rejestracja nie dojdzie do skutku po uploadzie, plik pozostaje w strefie tymczasowej i jest usuwany przez okresowe sprzątanie.
