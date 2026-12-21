# Priem Party: overdrachtsdocument voor AI's en ontwikkelaars

Lees dit eerst. **Wijzig de bestaande structuur niet**: geen frameworks, geen bundler, geen herindeling. Voeg dingen toe op de plekken die hieronder staan, in dezelfde stijl.

## Wat is het?
Een partygame zonder server-code. Eén pagina (`index.html`) werkt in twee modes:
- **Laptop/groot scherm** (geen `?id=` in de URL): host. Tekent op een canvas van 1600x900, houdt alle spelstatus bij, toont een QR-code.
- **Gsm** (`?id=<peerId>`): controller. Verbindt via PeerJS (WebRTC) met de host, toont knoppen/joystick/sensoren.

De host is de enige bron van waarheid. De gsm stuurt alleen invoer (`{j:[x,y]}`, `{a:1}`, `{cmd:..}`) en krijgt per `meld()` een eigen `view` terug.

## Bestanden
| Bestand | Rol |
|---|---|
| `index.html` | CSS + alle hoofdcode. `gsm()` = controller, `laptop()` = host. Stick-spellen, teken, penalty, saboteur (oud), keuken, zwaard, freeze, schreeuw, rendier zitten hier. |
| `game-engine.js` | Gedeelde engine voor deelnemers, rondefasen, timers, scores en toernooivoortgang. |
| `game-extra.js` | Nieuwere spellen als module `window.GameExtra`: ritme, stopwatch, touw, katapult, geheugen, saboteur. Bevat per spel `init/view/invoer/update/draw` en de gsm-UI in `bouw()`. |
| `game-rules.js` | Pure logica zonder DOM (UMD, ook in Node): balans van robots, toernooi-selectie, keuken-regels, penalty-regels, verbindingsstatus. **Alles wat testbaar is hoort hier.** |
| `game-connections.js` | Pure logica voor binnenkomende PeerJS-verbindingen (join, reconnect, kick, slot). |
| `tests/*.test.cjs` | Node tests (`node --test tests/*.test.cjs`). Ze doen `require("../game-rules.js")`. |
| `vendor/` | `peerjs.min.js`, `qrcode.min.js`, `nipplejs.min.js` (joystick gsm, v0.10.2) + hun licenties. `index.html` laadt `vendor/...` en valt terug op een CDN. Niet aanpassen. |
| p5.js | Optioneel via de vastgepinde CDN-versie in `index.html`, alleen op de host. Wordt gebruikt voor de geanimeerde raket in Saboteur; bestaande spellen blijven werken als de CDN niet bereikbaar is. |

Mapindeling: root = app + logica, `tests/` = tests, `vendor/` = externe bibliotheken (niet aanpassen).

## Taal en naamgeving
Code is **Nederlands** (variabelen, commentaar, UI-teksten). Behoud dat.
- Spelsleutels: kleine letters zonder spaties: `sumo`, `spoor`, `bom`, `munt`, `zwaard`, `freeze`, `schreeuw`, `teken`, `penalty`, `saboteur`, `keuken`, `rendier`, `ritme`, `stopwatch`, `touw`, `katapult`, `geheugen`.
- Veelgebruikte woorden: `spel` = game, `scherm` = fase (`lobby` / `uitleg` / `spel` / `einde`), `deel` = deelnemers van de ronde, `spelers` = verbonden mensen, `bots`/`botsInGame` = robots, `buit` = score in de ronde, `punten` = totaalscore, `leider` = spelleider, `kamer` = host-peer-id, `S` = spelstatus van het huidige spel, `meld()` = stuur state naar gsm's, `klaar(winnaars, titel)` = einde ronde, `piep` = geluid, `stof` = deeltjes, `roep` = tekst-pop-up.
- Niveaus: `makkelijk`, `normaal`, `moeilijk`.

## Waar zit wat in `index.html`
Zoek op de sectiekoppen (`/* ===== ... ===== */` en `/* ---------- ... ---------- */`):
1. `SPELLEN` (object bovenaan): metadata per spel (`naam, actie, duur, min, max, kleur, uitleg`). `STAPPEN` = uitleg in 3 stappen. `STICK` = joystickspellen. `TESTSPELLEN` = alleen in testmodus. `rendier` alleen in kerstmodus.
2. `STANDAARD_ICE`, `STRATEGIEEN`: netwerkroutes (STUN/TURN).
3. `/* ================= GSM ================= */` -> `function gsm()`: verbinden, `ontvang`, `bouw()` (UI per `view.type`), `bouwStick`, `bouwKeuken*`, `bouwTeken`, sensoren, microfoon, `tekenMenu` (spelleidersmenu).
4. `/* ================= LAPTOP ... ================= */` -> `function laptop()`:
   - verbinding: `GameConnections.bindRoomConnections(...)`, `meld()`, `view(p)` / `spelView(p)` / `keukenView(p)`
   - invoer: `invoer(p, d)`, `bevel(cmd, arg)` (menu-commando's van de leider)
   - flow: `begin(naam)`, `allemaalKlaar`, `klaar`, `tijdOp`, `verwijder`, `naarLobby`, hoofdlus onderaan (`lus`)
   - logica per spel: `stickSpel`/`denkStick`/`rendierSpel`, `zwaard`, `freeze`, `schreeuw`, `tekenspel`, `penalty`, `sabotage`, keuken (`startKeuken` ... `keukenUpdate`)
   - tekenen: `lobby`, `arena`, `beweegbeeld`, `tekenbeeld`, `penaltybeeld`, `keukenbeeld`, `sabobeeld`, `pijlen`, `podium`, `beeld`

## Hoe voeg je een spel toe (volg dit patroon)
**Voorkeur: nieuw spel in `game-extra.js`.**
1. Voeg in `SPELLEN` van `game-extra.js` een regel toe (`naam, duur, min, kleur, uitleg`; `duur: 0` = het spel bepaalt zelf het einde).
2. Voeg in `spel = {...}` een object toe met: `init(S, c)`, `view(S, p)`, `invoer(S, p, d, c)`, `update(S, t, c)`, `draw(S, t, c)`. `c` is de `extra`-context uit `index.html` (`W,H,g,deel,niveau,tekst,bol,kaart,balk,lijn,piep,stof,roep,meld,klaar,nm`).
3. Voeg gsm-UI toe in `bouw()` onderaan `game-extra.js` (een `else if (w.type === "...")`-tak met jouw `view.type`).
4. Voeg een regel toe in `STAPPEN` in `index.html` (3 korte stappen).
5. Bots: gebruik `NIVEAU[c.niveau]` (0/1/2) om moeilijkheid te kiezen, of voeg een profiel toe in `BOT_BALANS` van `game-rules.js` (en breid de test "robot profiles" uit).
6. Beëindig altijd met `c.klaar(winnaars, titel?)`. Gebruik `p.buit` voor de rondescore.
7. Zet het spel in `TESTSPELLEN` als het nog niet af is.

Spelregels die puur logica zijn (puntentelling, selectie, keuzes van bots) -> in `game-rules.js` + test in `tests/game-rules.test.cjs`.

## Protocol host <-> gsm
Gsm -> host: `{hallo:{id,naam,avatar}}`, `{ping}`, `{cmd,arg}` (alleen leider), `{emote}`, `{snap:1}`, `{j:[x,y]}`, `{a:1}`, plus spelspecifieke velden (`zw`, `schud`, `vol`, `raad`, `kies`, `lijn`, `werk`, `stem`, `keukenActie`, `keukenStem`, `noot`, `stop`, `trekTouw`, `trek`/`los`, `vak`, `mik`).
Host -> gsm: `{s: state}` (bevat `view`), `{pong}`, `{uitslag}`, `{weg:"kick"|"slot"|"vol"}`.
Valideer alle invoer van de gsm (`klem`, `Number.isFinite`, `Number.isInteger`): niets van het netwerk vertrouwen.

## Regels om consistent te blijven
- Geen nieuwe bibliotheken, geen build-stap, geen TypeScript, behalve wanneer de gebruiker expliciet om een bibliotheek vraagt. p5.js is optioneel en host-only geladen; houd bestaande spellen werkend als de CDN niet bereikbaar is. Gewone JS, `"use strict"`.
- Compacte stijl behouden (korte arrow-functies, Nederlandse namen).
- Geen `localStorage`; `sessionStorage` alleen in try/catch (zoals nu).
- Toegankelijkheid blijft: `aria-label`, `prefers-reduced-motion`, grote tikvlakken.
- Wijzigingen in `index.html` die van script-URL's afhangen: verhoog de `?v=` querystring bij `game-rules.js`, `game-connections.js`, `game-extra.js` (cache).
- Max 15 spelers (`MAX_SPELERS`), canvas altijd in coördinaten 1600x900.
- Na elke wijziging: `node --test tests/*.test.cjs` draaien.

## Tests draaien
```
node --test tests/*.test.cjs
```

## Bekende aandachtspunten
- De TURN-gegevens (Metered) staan open in `index.html`. Dat is bewust (gratis relay-account), maar bij misbruik: vervang de sleutel.
- `index.html` is groot (~1 bestand). Splits het **niet** zonder expliciete vraag van de gebruiker; gebruik de sectiekoppen om te navigeren.
