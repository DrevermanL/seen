# Seen – je reiskaart

Eigen reis-app (PWA) voor Android: landen, regio's, steden en vliegvelden afvinken, reizen bijhouden en stempels verdienen.
Alles werkt offline en de gegevens blijven op de telefoon (localStorage). Er is geen account en er zijn geen advertenties.

## Functies
- **Kaart**: platte kaart (Miller-projectie) en 3D-wereldbol, met lagen voor Landen, Regio's en Steden.
- **Landpaneel**: bezocht, wil ik heen, thuisland, beoordeling, reizen, een regiokaartje met % verkend, steden, vliegvelden en notities.
- **Zones**: toeristische zones per land, zoals een reiziger een land verdeelt (bijv. België: Kust & Brugge, Gent, Antwerpen & Limburg, Brussel & Brabant, Ardennen & Wallonië). Ze staan in `tools/zones.py` en zijn samengevoegd uit Natural Earth admin-1, zodat de randen precies passen. Kleine of overal vergelijkbare landen (Luxemburg, Zwitserland, Slovenië...) hebben geen zones: daar vink je het hele land af en zie je aan je steden waar je was.
- **Paspoort**: tellers, percentage van de wereld, werelddelen en 30 stempels (prestaties).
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
