# Audyt UX – v0.4 → v1.0

Metoda: nowy, nietechniczny użytkownik, telefon 412×915 (Chrome, dotyk), przejście wszystkich ścieżek. Zrzuty: `docs/audit/01…21_*.png` (skrypt `tests/audit.cjs`). Błędów konsoli: 0. Pierwsze wyrenderowanie: ~95 ms.

Priorytet: **P1** – blokuje / myli, **P2** – spowalnia, **P3** – kosmetyka.

## 1. Pierwsze uruchomienie (01, 02)
- **P1** Brak powitania – ekran od razu mówi „Nie masz jeszcze żadnego uniwersum” i jest tylko przycisk. Nowa osoba nie wie, czym jest aplikacja ani co zrobi za nią.
- **P1** Formularz „Nowe uniwersum” wymaga decyzji, których nowicjusz nie rozumie („Roster startowy”, „Miesiąc startu”). Brak jednego „szybkiego startu”.
- **P2** Informacja o IndexedDB („magazyn: indexeddb”) – żargon techniczny.
- **P2** Brak sekcji pomocy / FAQ w całej aplikacji.
- **P3** Nagłówek z gradientową kreską wygląda jak szablon, brak tożsamości wizualnej, brak ikony aplikacji (domyślna ikona Capacitora) i ekranu startowego.

## 2. Pulpit (03)
- **P1** Brak głównej akcji „co dalej”. Najważniejsza rzecz – wpisanie wyników najbliższej gali – wymaga kliknięcia w kafelek gali, a największy czerwony przycisk to „Następny tydzień”, czyli akcja ryzykowna (przesuwa czas).
- **P2** Mistrzowie jako małe kafelki z długimi nazwami pasów pisanymi kapitalikami 11 px – słabo czytelne, wiele „Wakat”.
- **P2** Brak TOP rankingu i aktywnych rywalizacji „na pierwszy rzut oka” (ranking jest niżej, rywalizacje nie ma).
- **P3** Ikony dni „PON/WT/PT” bez znaczenia dla gracza; płaski wygląd.

## 3. Gala i walki (04–08)
- **P1** Pusta gala: tekst „Karta jest pusta” + przycisk – OK, ale po zapisaniu walki trzeba za każdym razem ponownie kliknąć „+ Dodaj walkę” (brak „Zapisz i dodaj kolejną”).
- **P2** Formularz walki jest długi: typ, strony, „Remis / No contest / Bez wyniku”, rywalizacja, zakończenie, stawka – wszystko naraz; „No contest”, „Count-out”, „DQ”, „Retrieve” to żargon (nazwy z gry – zostawiamy, ale trzeba podpowiedzi).
- **P2** „Wygraj?” przy stronie – niejasne (to jest „ta strona wygrała”).
- **P2** „Usuń galę” bez wyraźnego ostrzeżenia i bez cofania; usunięcie walki – okno systemowe confirm() (brzydkie, „straszne”).
- **P3** Toast „Zapisano walkę” nachodzi na przycisk „Usuń galę”.

## 4. Pasy (09, 10)
- **P2** Lista pasów to tekstowe wiersze – brak „wagi” mistrzostwa (brak grafiki pasa, brak koloru brandu poza paskiem).
- **P2** „Ustaw mistrza / dawne panowanie” – dwa pojęcia w jednym przycisku, niejasne.
- **P3** „0 dni (0 tyg.) · 0 obron” – szum przy świeżym panowaniu.

## 5. Rywalizacje (11, 12)
- **P2** Pusty stan opisuje funkcję technicznie („1v1 / 2v2”). Formularz: „Etap: Budowanie” bez wyjaśnienia etapów.
- **P2** Wybór stron „dotknij, by wybrać” – dwa puste pola bez etykiet „Strona 1/2”.
- **P1** Zamknięcie arkusza: tło arkusza nie zawsze reaguje (panel zasłania), a przycisk wstecz Androida zamyka arkusz tylko częściowo – brak spójności.

## 6. Ranking (13)
- **P2** Tabela z kolumnami „W-L-D”, „%”, „Seria” – skróty angielskie; Polak oczekuje W/P/R (wygrane/porażki/remisy).
- **P2** Brak wyróżnienia podium (1/2/3) i serii kolorami.
- **P3** Długi akapit wyjaśnień pod tabelą.

## 7. Roster i profil (14, 15)
- **P2** FAB „+” zasłania rekordy na liście; tryb zaznaczania („☑” w nagłówku) – ukryta akcja.
- **P2** Profil: 8 kafelków statystyk z etykietami w 10 px, „0-0-0” bez legendy.
- **P3** Filtry w dwóch rzędach przewijanych poziomo – część ukryta poza ekranem („Bez bran…”).

## 8. Draft (16)
- **P2** „Runda 1 z 2” – OK, ale „Zaznacz widocznych (256)” / „Odznacz widocznych” – sformułowanie niezręczne.
- **P2** Przycisk „Dalej (0)” aktywny wizualnie przy 0 zaznaczonych.
- **P3** Brak informacji, że można przerwać i wrócić później.

## 9. Kalendarz (17)
- **P2** Długa lista tygodni bez paginacji – przy 5 latach gry (~260 tygodni, 700+ gal) przewijanie i render rosną.
- **P3** „ustaw jako bieżący” – mały link (tap target < 48 px).

## 10. Ustawienia, kopia, brandy (18–21)
- **P1** Kopia zapasowa jest wyłącznie ręczna (eksport JSON). Brak kopii automatycznych, brak informacji „kiedy ostatnio”, brak przywracania jednym dotknięciem.
- **P1** Brak odzyskiwania po uszkodzeniu danych (uszkodzony zapis = puste/niedziałające uniwersum) i brak obsługi zapełnionej pamięci.
- **P2** Ustawienia to jeden długi ekran: uniwersum, data, kopia, brandy, PLE, aktualizacje, usuwanie – brak grupowania i nagłówków-kotwic.
- **P2** „Edytuj brand” → „Usuń” – usuwanie ukryte jako mały czerwony link pod „Zapisz”. Ekran skutków usunięcia (21) – bardzo dobry merytorycznie, ale gęsty tekst.
- **P3** Pole koloru brandu – pełnoszerokie natywne pole, wygląda jak błąd.

## 11. Aktualizacja / backup / przywracanie (zachowania)
- **P2** Import kopii pyta systemowym confirm(); brak wyjaśnienia, co się stanie z obecnymi danymi.
- **P2** Brak globalnego wyszukiwania – żeby znaleźć zawodnika, pas lub galę, trzeba wiedzieć, w której zakładce jest.

## 12. Ogólne / spójność
- **P1** Brak cofania (undo) dla ważnych akcji poza draftem.
- **P2** Brak wibracji (haptyki) i mikroanimacji – brak informacji zwrotnej przy swipe/zapisie.
- **P2** Dolna nawigacja: emoji/znaki (◆ ▦ ☰ ★ ⚔ ▲) zamiast ikon; etykiety 10 px.
- **P2** Kontrast: szare etykiety #8a93a8 na #151a25 = ok. 5:1 (OK), ale tekst 10–11 px kapitalikami jest za mały; część linków #7aa2ff 12 px.
- **P3** Brak stanów ładowania (pusty ekran do pierwszego renderu), brak safe-area dla dolnego paska na części telefonów.

## Podsumowanie – co naprawiamy w v1.0
1. Powitanie (3 kroki) + kreator „Szybki start: RAW + SmackDown”, przewodnik po ekranach (do powtórzenia w Ustawieniach).
2. Pulpit „co dalej”: karta NASTĘPNA GALA z dużym WPISZ WYNIKI, mistrzowie z grafiką pasa, TOP 5 z medalami i seriami W/P, aktywne rywalizacje.
3. Szybsze wpisywanie: z pulpitu prosto do nowej walki, „Zapisz i dodaj kolejną”, czytelne „Wygrana”.
4. Cofanie (snackbar „Cofnij”) zamiast systemowych confirm(), spójny przycisk Wstecz.
5. Globalne wyszukiwanie, Pomoc/FAQ, automatyczne kopie z przywracaniem jednym dotknięciem, odzyskiwanie po uszkodzeniu, obsługa braku miejsca.
6. Nowy wygląd (arena, szkło, złote ramki, ikony nawigacji), ikona i splash, haptyka, paginacja długich list.

## Re-audyt v1.1 (po v1.0)
| Punkt z audytu | Stan |
|---|---|
| Brak powitania / trudny kreator (P1) | ✅ v1.0: powitanie + Szybki start; v1.0: przewodnik do powtórzenia |
| Pulpit bez „co dalej” (P1) | ✅ karta NASTĘPNA GALA + WPISZ WYNIKI |
| Brak „Zapisz i dodaj kolejną” (P1) | ✅ v1.1 |
| „Wygraj?” niejasne (P2) | ✅ „Wygrał?” → korona 👑 i poświata po wyborze |
| confirm() przy usuwaniu (P2) | ✅ snackbar „Cofnij” |
| Toast nachodzi na przyciski (P3) | ✅ większy odstęp dolny ekranów, animacja zapisu na środku |
| Pasy bez „wagi” (P2) | ✅ grafika pasa, kolory brandów |
| „Ustaw mistrza / dawne panowanie” (P2) | ✅ „Ustaw mistrza (też z przeszłości)” |
| Arkusze nie zamykają się spójnie, Wstecz Androida (P1) | ✅ v1.1: jeden mechanizm Wstecz (przewodnik → arkusz/lista → ekran → Pulpit → podwójne wyjście), testy |
| Ranking W-L-D, brak podium (P2) | ✅ W-P-R, medale, chipy serii |
| FAB zasłania rekordy (P2) | ✅ większy dolny margines list |
| Profil: drobne etykiety (P2) | ✅ hero z bilansem, oś czasu walk, H2H z paskami |
| Draft: „Dalej (0)” aktywny (P2) | ✅ nieaktywny przy 0 |
| Kalendarz: długie listy (P2) | ✅ render < 100 ms przy 5 latach; profil – paginacja walk |
| „ustaw jako bieżący” mały link (P3) | ✅ przycisk-pigułka 40 px |
| Ustawienia – długi ekran (P2) | ⚠️ pogrupowane nagłówkami (Kopia, Kopie automatyczne, Pomoc, Brandy…); bez osobnych podstron |
| Pole koloru brandu (P3) | ✅ mniejsze, zaokrąglone |
| Kopie, odzyskiwanie, brak miejsca, wyszukiwarka, pomoc (P1/P2) | ✅ v1.0 |
| Nazwy z gry (Count-out, DQ, No contest) | ℹ️ zostają (tak jak w grze), wyjaśnione w Pomocy |
