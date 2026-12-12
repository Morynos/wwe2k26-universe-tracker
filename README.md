# 2K26 Universe Tracker

Aplikacja do prowadzenia **WWE 2K26 Universe Mode** poza grą: roster, gale, wyniki, pasy z historią panowań, rywalizacje, rankingi i draft rosterów. Działa **offline**, bez konta. Android (APK) i Windows (plik HTML). Projekt fanowski, niezwiązany z WWE ani 2K.

<p>
<img src="screenshots/v12/05_pulpit_wlasne_pasy.png" width="200"> <img src="screenshots/v12/02_kadrowanie.png" width="200"> <img src="screenshots/v12/01_grafiki_pasow.png" width="200">
<img src="screenshots/v11/04_walka_formularz.png" width="200"> <img src="screenshots/v11/08_profil.png" width="200"> <img src="screenshots/v11/17_draft_karta.png" width="200">
</p>

## Jak zacząć
1. **Android**: pobierz `wwe2k26-tracker-android.apk` z [najnowszego wydania](https://github.com/Morynos/wwe2k26-universe-tracker/releases/latest) i otwórz plik (zezwól na instalację z tego źródła). Starsze wersje (0.2+) zaktualizują się same – dane zostają.
   **Windows**: pobierz `wwe2k26-tracker-windows.zip`, rozpakuj i otwórz `index.html` w Chrome lub Edge.
2. Na ekranie powitalnym dotknij **⚡ Szybki start: RAW + SmackDown** – dostajesz gotowy roster WWE 2K26 i kalendarz. (Albo „+ Nowe uniwersum” – własne ustawienia, np. z NXT lub puste.)
3. Rozegraj galę w grze, potem na **Pulpicie** dotknij **WPISZ WYNIKI** → wybierz zawodników → zaznacz zwycięzcę → **Zapisz walkę**.
4. Pasy, serie (W = wygrana, P = porażka), ranking i historia liczą się same. Po tygodniu dotknij **Następny tydzień**.
5. Pomyłka? Po usunięciu pojawia się **Cofnij**. Ustawienia → **Kopie automatyczne** przywracają starszy stan jednym dotknięciem. Przed zmianą telefonu zrób **Eksport** (plik JSON) i wczytaj go przez **Importuj kopię**.
6. Ikona **⌕** w nagłówku szuka zawodników, pasów, rywalizacji i gal. **Pomoc** (Ustawienia) odpowiada na najczęstsze pytania.

## Nowości w v1.2
- **Własne grafiki pasów**: Pasy → szczegóły pasu → „Zmień grafikę pasa” (albo przytrzymaj kartę pasa, albo Ustawienia → Grafiki pasów). Wybierasz zdjęcie z galerii, ustawiasz je w ramce (przeciąganie, dwa palce/suwak, opcjonalne „Usuń tło”) i zapisujesz. Zdjęcie jest zmniejszane do ok. 800 px (kilkadziesiąt–150 KB) i trzyma się **wyłącznie na Twoim urządzeniu** (IndexedDB) – nie ma go w repozytorium ani w aplikacji.
- „Użyj dla tego pasa we wszystkich uniwersach” – ta sama grafika dla pasa o tej samej nazwie w innych uniwersach. „Przywróć domyślną” wraca do grafiki standardowej.
- Grafika pojawia się na Pulpicie, w Pasach, szczegółach pasa, profilach, galach (walki o pas) i w wyszukiwarce. Dołącza do pliku kopii JSON i do kopii automatycznych (do 3 MB; większe są pomijane z ostrzeżeniem). Zajęte miejsce widać w Ustawieniach.

## Nowości w v1.1
- Formularz walki: karty stron w kolorach brandów, korona 👑 zwycięzcy, animacja zapisu z wibracją, „Zapisz i dodaj kolejną”.
- Nowy profil zawodnika (medal rankingu, bilans, seria, pasy z grafiką, oś czasu walk, H2H), karty walk jak w TV, draft z kartą kolekcjonerską, odświeżony kalendarz, rywalizacje, roster, ustawienia i okienka.
- Przycisk Wstecz na Androidzie: zamyka okienka i przewodnik, potem cofa; na Pulpicie podwójne naciśnięcie zamyka aplikację.
- Lepiej widoczne tło areny.

## Nowości w v1.0
- Nowy wygląd „transmisji sportowej”: tło areny, szklane karty ze złotymi ramkami, karty mistrzów w kolorach brandów z grafiką pasa, TOP 5 z medalami i seriami W/P, świecąca dolna nawigacja z ikonami, nowa ikona aplikacji i ekran startowy.
- Powitanie + **Szybki start: RAW + SmackDown**; Pulpit „co dalej” z kartą **NASTĘPNA GALA** i przyciskiem **WPISZ WYNIKI** (od razu otwiera nową walkę).
- **Cofnij** zamiast systemowych okienek (usuwanie walki, gali, wpisów, zwakowanie pasa).
- **Wyszukiwarka** globalna, sekcja **Pomoc** (FAQ po polsku), **przewodnik** po ekranach (Ustawienia → Przewodnik po aplikacji).
- **Kopie automatyczne** (5 ostatnich, „Ostatnia kopia: …”, przywracanie jednym dotknięciem), automatyczne odzyskiwanie uszkodzonego zapisu, obsługa braku miejsca.
- Wibracje (Android) przy zapisie walki i przesunięciu karty w drafcie, ekran ładowania, większe pola dotyku.
- Wydajność: 5 lat gry (~2900 walk) – każdy ekran renderuje się < 100 ms przy 4× spowolnionym CPU.

## Nowości w v0.4
- **Partnerzy na karcie draftu**: karta pokazuje partnerów z tag teamu / stajni i gdzie każdy jest: „→ RAW · w tym drafcie” (w kolorze brandu), „jeszcze w kolejce” albo obecny brand z dopiskiem „poza pulą”.
- **Rostery w drafcie**: przycisk „☰ Rostery” na dole albo ikona ☰ w rogu strefy rosteru otwiera listę osób przydzielonych w tym drafcie do każdego rosteru, z zakładkami rosterów, wyszukiwarką i obecnymi członkami spoza puli.
- **Tag teamy jako jedna karta** (przełącznik na ekranie wyboru puli): członkowie tego samego teamu z puli trafiają na jedną kartę i do tego samego rosteru; Cofnij i Pomiń działają na całą kartę.

## Nowości w v0.3
- **Usuwanie brandów / tygodniówek**: Ustawienia → dotknij brandu → **Usuń**. Dialog po polsku pokazuje skutki i pozwala wybrać, dokąd trafią zawodnicy (domyślnie *Wolni agenci*) i pasy brandu. Puste przyszłe gale znikają z kalendarza, a **rozegrane gale i walki zostają** (bilans, rankingi i historia pasów bez zmian, stare gale dalej noszą dawną nazwę). Dodawanie i zmiana nazwy brandu działa tak samo jak wcześniej.
- **Draft rosterów** (Roster → „🎲 Draft rosterów”): runda 1 – wybierasz pulę zawodników (wyszukiwarka, filtry brand/płeć, zaznacz/odznacz widocznych); runda 2 – przesuwasz kartę zawodnika w stronę rosteru jak w Tinderze (2 rostery: lewo/prawo, 3: + góra, 4: + dół, więcej: siatka przycisków). Przyciski na brzegach, **Cofnij**, **Pomiń**, licznik rosterów, pasek postępu (np. 12/48), kolejność losowa lub alfabetyczna, zapis postępu (możesz wyjść i wrócić), podsumowanie z możliwością poprawek, **Zatwierdź draft** (jedna akcja, którą można cofnąć) albo **Anuluj**. Na komputerze działają też strzałki.

## Nowości w v0.2
- **Wybór zawodników na telefonie**: dotknij pustej strony („＋ Dodaj zawodnika”), a otworzy się wyszukiwarka zawodników z gali (przełącznik **Ta gala / Wszyscy**). Przy każdym widać miejsce w rankingu i bilans. W walce 1 na 1 wybór zamyka się od razu po dotknięciu zawodnika.
- **Typ walki z listy** zamiast siatki przycisków (Singles domyślnie, wszystkie 33 typy, z wyszukiwarką).
- **Rywalizacja przy walce**: lista rywalizacji, automatyczna podpowiedź gdy zawodnicy są w aktywnej rywalizacji, tworzenie nowej od ręki. Walka trafia do historii rywalizacji.
- **Ranking** (zakładka na dole + top 5 na pulpicie): pozycja, W-L-D, skuteczność %, seria; filtry brand i mężczyźni/kobiety; sortowanie wg wygranych lub skuteczności. Pozycja w rankingu także na profilu zawodnika.
- **Aktualizacje z poziomu aplikacji** (Android): raz dziennie sprawdza GitHub, a w Ustawieniach jest przycisk „Sprawdź aktualizacje”. Nowa wersja instaluje się na starą i **zachowuje dane**.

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

### Aktualizacje (od v0.2)
- **v0.2 trzeba zainstalować ręcznie jeden raz** (jak wyżej, na wersję v0.1 – dane zostają, bo klucz podpisu jest ten sam). Kolejne wersje aktualizujesz już z aplikacji: po starcie pojawi się okno „Dostępna aktualizacja” albo wejdź w **Ustawienia → Sprawdź aktualizacje** i dotknij **Aktualizuj**.
- Przy pierwszej aktualizacji Android zapyta, czy zezwolić aplikacji na instalowanie aplikacji z tego źródła – włącz przełącznik, wróć i dotknij „Spróbuj ponownie”.
- Gdyby coś nie zadziałało, jest przycisk „Pobierz w przeglądarce”.
- Aplikacja łączy się z internetem **tylko** po to, by zapytać GitHub o najnowsze wydanie (api.github.com). Żadne dane z gry nie są wysyłane.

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
```
npm install
npm run build        # www/index.html (jeden plik, czcionki w środku)
npm test             # testy jednostkowe (node:test)
node tests/e2e.cjs   # test w przeglądarce (Chrome, 412x915) + zrzuty ekranu
node tests/upgrade.cjs  # aktualizacja v0.1 -> bieżąca wersja zachowuje dane (wymaga tagu v0.1: git fetch --tags)
node tests/update.cjs   # okno aktualizacji (GitHub API i wtyczka Androida są atrapami)
npx cap sync android && cd android && ./gradlew assembleDebug
```
Wtyczka instalatora: `android/app/src/main/java/pl/gierek/wwe2k26tracker/ApkInstallerPlugin.java` (pobiera APK, sprawdza nazwę pakietu, uruchamia instalator systemowy przez FileProvider). APK jest podpisany standardowym kluczem debug Androida (ten sam co v0.1), dzięki czemu instaluje się na starej wersji.
