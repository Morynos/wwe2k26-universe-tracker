# 2K26 Universe Tracker

Prywatna aplikacja do prowadzenia **WWE 2K26 Universe Mode** poza grą: roster, gale, wyniki, pasy z historią panowań, rywalizacje i statystyki. Działa **offline**, bez konta i bez internetu. Nie zawiera żadnych zdjęć ani logo.

## Co potrafi (v0.1)
- **Kilka uniwersów** (osobne zapisy). Nowe uniwersum z rosterem WWE 2K26 (Raw / SmackDown / NXT, wolni zawodnicy, legendy) albo puste.
- **Roster**: dodawanie i edycja (brand, face/heel, płeć, status, dywizja, notatki), filtry, wyszukiwarka, **masowe przenoszenie** między brandami (przycisk ☑ w rosterze).
- **Kalendarz jak w grze**: rok → miesiąc → tydzień 1–4. Gale tygodniowe (Raw, NXT, SmackDown, własne), PLE (WrestleMania, Royal Rumble, SummerSlam, Survivor Series i inne, wszystkie do edycji), gale specjalne, historia rozegranych gal.
- **Szybkie wpisywanie wyników**: na karcie gali wystarczy dotknąć zwycięzcę. Edytor walki: typ walki, dowolna liczba stron, remis / no contest, zakończenie, pas(y) na szali (double title), cash-in Money in the Bank, notatki.
- **Pasy**: automatyczna zmiana mistrza po walce o pas, historia panowań, dni i tygodnie panowania, obrony, wakaty, walizki MITB z cash-inem, ręczne dawne panowania i dopisywanie obron (gdy zaczynasz w środku zapisu).
- **Statystyki liczone z historii walk**: bilans W-P-R singlowy i tag, skuteczność, seria, head-to-head, profil zawodnika z historią walk i pasów. Edycja lub usunięcie starej walki przelicza wszystko.
- **Rywalizacje**: dowolna liczba stron, etapy (Budowanie → Aktywna → Kulminacja → Zakończona), dziennik wpisów i automatyczna lista walk między stronami.
- **Autozapis** po każdej zmianie oraz **kopia JSON** (eksport / import).

## Android – instalacja
1. Na telefonie otwórz stronę wydania na GitHubie (zalogowany jako Morynos) i w sekcji **Assets** pobierz `wwe2k26-tracker-android.apk`.
2. Otwórz pobrany plik. Jeśli telefon zapyta, zezwól przeglądarce / menedżerowi plików na **instalowanie aplikacji z nieznanych źródeł**.
3. Kliknij **Zainstaluj**. Aplikacja pojawi się jako „2K26 Universe Tracker”.
   (To wersja debug podpisana kluczem testowym – Play Protect może pokazać ostrzeżenie, wybierz „Zainstaluj mimo to”.)

## Windows – użycie
1. Pobierz `wwe2k26-tracker-windows.zip` i rozpakuj (Wyodrębnij wszystko).
2. Kliknij dwukrotnie `index.html` – otworzy się w przeglądarce (najlepiej Chrome lub Edge). Internet nie jest potrzebny.
3. Dane zapisują się w przeglądarce, powiązane z tym plikiem. **Nie przenoś i nie zmieniaj nazwy pliku** po rozpoczęciu gry, i używaj zawsze tej samej przeglądarki. Wyczyszczenie danych przeglądarki usuwa też dane aplikacji – dlatego rób kopie JSON.

## Kopia zapasowa i przywracanie
- **Ustawienia (⚙) → Eksportuj to uniwersum (JSON)** – zapisuje plik kopii.
  - Android: plik trafia do **Dokumenty/2K26Tracker/**. Przycisk **Wyślij kopię (Udostępnij)** pozwala wysłać go np. na Dysk Google, mailem albo do Messengera.
  - Windows: plik trafia do folderu **Pobrane**.
- **Importuj kopię (JSON)** – wybierz plik. Jeśli takie uniwersum już istnieje, możesz je zastąpić albo dodać jako kopię.
- Plik JSON to Twoja bezpieczna kopia. Rób ją np. po każdej PLE.

## Przenoszenie danych z telefonu na komputer (i z powrotem)
1. Telefon: Ustawienia → **Wyślij kopię (Udostępnij)** → wyślij plik na Dysk Google lub mailem do siebie (albo skopiuj z Dokumenty/2K26Tracker kablem USB).
2. Komputer: pobierz plik, otwórz `index.html`, na ekranie uniwersów lub w Ustawieniach kliknij **Importuj kopię (JSON)** i wskaż plik.
3. W drugą stronę tak samo: eksport na komputerze → przenieś plik na telefon → Import.
Prowadź uniwersum na jednym urządzeniu naraz, inaczej zmiany się rozjadą (import zastępuje całe uniwersum).

## Dla dewelopera
- `src/` – kod (czysty JS), `src/core/` – logika statystyk i pasów, `tests/` – testy.
- `npm run build` → `www/index.html` (jeden plik z wbudowanymi czcionkami).
- `npm test` – testy logiki (node:test). `npm run e2e` – test w Chromium (playwright-core).
- Android: `npx cap sync android && cd android && ./gradlew assembleDebug` (JDK 17, Android SDK 34, Capacitor 6).
- Roster startowy: GamesRadar+ (3.03.2026). Czcionki: Oswald i Barlow (SIL OFL).
- Aplikacja fanowska do użytku prywatnego, niezwiązana z WWE ani 2K.
