# Stick Clash — pojedynek stickmanów

Szybka, dwuwymiarowa gra walki na jednym ekranie. Wcielasz się w stickmana i walczysz z przeciwnikiem sterowanym przez AI w trzech rundach (do dwóch zwycięstw) na dachu świątyni o zmierzchu.

## Jak grać

Otwórz `index.html` w przeglądarce lub uruchom dowolny serwer statyczny w katalogu projektu, np. `python3 -m http.server 3002`. Gra nie wymaga instalacji zależności ani połączenia z internetem.

| Klawisz | Akcja |
| --- | --- |
| `A` / `D` lub `←` / `→` | ruch |
| `W`, `↑` lub `Spacja` | skok |
| `J` | ciosy (naciśnij 3 razy, aby wykonać kombinację: prosty → sierpowy → kopniak) |
| `K`, `Shift` | blok (redukuje obrażenia do 15%, działa też na falę super ciosu) |
| `E` | super cios „Fala mocy” (wymaga pełnego paska energii) |
| `Esc` / `P` | pauza |
| `M` | włączanie/wyłączanie dźwięku |

Na telefonach i tabletach dostępne są przyciski dotykowe: ruch po lewej, a po prawej atak, blok, skok i super cios. Gra obsługuje orientację pionową i poziomą.

## Mechaniki

- Trzy poziomy trudności AI: łatwy, normalny i trudny (różna szybkość, agresja, blokowanie i długość kombinacji).
- Pasek zdrowia z opóźnionym wskaźnikiem obrażeń, pasek energii i wskaźniki wygranych rund.
- Blok redukuje obrażenia do 15% i ładuje energię; trafienia czyste budują energię i licznik kombinacji.
- Super cios wystrzeliwuje falę energii, którą można zablokować, przeskoczyć lub zderzyć z falą przeciwnika.
- Nokaut z animacją upadku, zderzanie się fal energii, iskry, wstrząsy ekranu, hitstop i syntezowane dźwięki WebAudio (bez plików zewnętrznych).
- Ekran wyniku z podsumowaniem rund, czasu i najdłuższej kombinacji.

## Struktura

- `index.html` — ekrany menu, HUD, pauza, wynik i sterowanie dotykowe
- `style.css` — responsywny interfejs
- `js/engine.js` — pomocnicze funkcje, proceduralne tło, cząstki i syntezator dźwięku
- `js/render.js` — pozy i rysowanie stickmanów (IK kończyn), pociski i efekty
- `js/game.js` — fizyka walki, kombinacje, AI, rundy i obsługa wejścia

<!-- omgithub:readme:start -->
## 🚀 Build, play, and remix with OMGithub

**Created using [OMGithub.com](https://go.ondev.store/).**

[![OMGithub](https://img.shields.io/badge/OMGithub-Open%20project-orange?style=for-the-badge)](https://go.ondev.store/leonislaw2014-beep/PlayGround)
[![GitHub](https://img.shields.io/badge/GitHub-Source-181717?logo=github&style=for-the-badge)](https://github.com/leonislaw2014-beep/PlayGround)

- 🎮 [Open the project](https://go.ondev.store/leonislaw2014-beep/PlayGround).
- ✨ [Remix this project](https://go.ondev.store/leonislaw2014-beep/PlayGround?remix=1).
- 💻 [Explore the source](https://github.com/leonislaw2014-beep/PlayGround).
- 🛠️ [Check build runs](https://github.com/leonislaw2014-beep/PlayGround/actions).
- 🐛 [Report an issue](https://github.com/leonislaw2014-beep/PlayGround/issues).
- 👤 [Explore the creator's projects](https://go.ondev.store/leonislaw2014-beep).
- 🌍 [Create with OMGithub](https://go.ondev.store/).
<!-- omgithub:readme:end -->
