# Seen – je reiskaart

Eigen reis-app (PWA) voor Android: landen, steden en vliegvelden afvinken, reizen bijhouden en stempels verdienen.
Alles werkt offline en de gegevens blijven op de telefoon (localStorage). Er is geen account en er zijn geen advertenties.

## Functies
- **Kaart**: platte kaart (Miller-projectie) en 3D-wereldbol, met lagen voor Landen en Steden.
- **Landpaneel**: bezocht, wil ik heen, thuisland, gewoond, reizen, steden (met een kaartje waarop je ziet waar in het land je was), vliegvelden en notities.
- **Vrienden**: deel je reiskaart als link (bijv. via WhatsApp). Wie hem opent, kan jou toevoegen. Daarna zie je een ranglijst (landen, % van de wereld) en per vriend een vergelijkingskaart (allebei, alleen jij, alleen je vriend). In het landpaneel staat welke vrienden er ook waren. Er is geen server: de gegevens zitten gecomprimeerd in de link (`js/friends.js`). Na een nieuwe reis deel je de link opnieuw.
- **Snel afvinken**: de groene + op de kaart opent een lijst met alle landen (zoeken en filteren per werelddeel), handig om in één keer te beginnen.
- **Gewoond**: naast Bezocht, Wil heen en Thuis kun je landen markeren waar je hebt gewoond (stempel "Expat").
- **Reispaspoort** (bovenaan Reizen): per jaar of aller tijden het aantal reizen, dagen onderweg, gemiddelde reisduur, landen, continenten en % van de wereld, met een grafiek per jaar of maand en je meest bezochte landen.
- **Landen tellen** (Meer), net als been: 195 VN-landen (193 lidstaten plus Vaticaanstad en Palestina) of alle gebieden. Het VK als 4 landen (standaard) of als 1. Landen op twee continenten tellen vast zoals in been: Rusland en Turkije bij beide, Georgië en Cyprus bij Europa, Azerbeidzjan en Kazachstan bij Azië, Egypte bij Afrika (`CONT_FIX` in `js/data.js`).
- **Paspoort**: tellers, percentage van de wereld, werelddelen en 32 stempels (prestaties).
- **Reizen**: tijdlijn met geplande en afgelopen reizen (datum, duur, vervoer en plaats), een wensenlijst en vliegvelden.
- **Meer**: licht/donker thema, 7 kaartthema's, telling (VN of alle gebieden), back-up maken en terugzetten.
- **Deelkaart**: een afbeelding om te delen via WhatsApp, Instagram enzovoort.

## Structuur
| Map | Inhoud |
|---|---|
| `index.html`, `css/`, `js/` | de app (ES-modules, geen build-stap) |
| `data/` | voorbewerkte kaartdata (zie `tools/build_data.py`) |
| `vendor/` | d3 7.9.0 en topojson-client 3.1.0 |
| `sw.js` | service worker die alles offline bewaart. **Verhoog `VERSION` bij elke wijziging.** |
| `tools/` | `build_data.py` (data), `make_icons.mjs` (iconen), `serve.py` (testserver zonder cache) |

## Lokaal testen
```
py tools/serve.py 8771
```
Open daarna http://localhost:8771. Op localhost staat de service worker uit; zet `?sw=1` achter de URL om de offline-modus te testen.

## Bronnen
Natural Earth (publiek domein), mledoze/countries (ODbL), GeoNames (CC BY 4.0) en OurAirports (publiek domein).
