# Pierwszy administrator

## Utworzenie konta

1. W Supabase Dashboard otwórz Authentication i utwórz użytkownika z potwierdzonym adresem e-mail.
2. Wyłącz publiczne rejestrowanie kont. Panel logowania korzysta wyłącznie z Supabase Auth.
3. Otwórz SQL Editor i wykonaj poniższe zapytanie, zastępując przykładowy adres adresem utworzonego użytkownika:

```sql
insert into public.admin_users (user_id, enabled)
select id, true
from auth.users
where lower(email) = lower('ADMIN_EMAIL')
on conflict (user_id) do update set enabled = true;
```

4. Zaloguj się pod `/admin/login`.

Dodawanie kolejnych administratorów wykonuj z SQL Editor albo przez zabezpieczoną funkcję `grant_event_admin`, wywoływaną przez istniejącego administratora. Nie dodawaj service role key do przeglądarki.

## Uzupełnienie wydarzenia

W panelu otwórz **Ustawienia wydarzenia** i uzupełnij nazwę, datę, lokalizację, cenę, treści regulaminu i prywatności, tekst zgody opiekuna oraz kontakt. Ustawienia są zapisywane z wpisem audytowym. Zmiany progu, wysokości zniżki, limitu lub otwarcia zapisów wymagają dodatkowego potwierdzenia.

Regulamin, informacje o prywatności i treści zgód muszą zostać dostarczone oraz zweryfikowane przez organizatora. Aplikacja nie deklaruje zgodności prawnej tych treści.

## Wyłączenie dostępu

Ustaw `enabled = false` dla danego rekordu w `public.admin_users`, aby zablokować panel bez usuwania historii konta. Usunięcie użytkownika z Supabase Auth usuwa również przypisanie administratora przez klucz obcy.
