# Seen — projectkennis voor Claude

Eigen reis-tracker (PWA voor Android, te installeren via Chrome), geïnspireerd op de app "been" /
"Been Pro", maar met alle betaalde functies gratis. Eigen ontwerp (papier-en-inkt, Fraunces-lettertype,
teal en koraal); been is alleen een richtlijn. Voor persoonlijk gebruik; de gebruiker let op namen en
uiterlijk en praat Nederlands. De opbouw van de code staat in README.md.

## Online
- Live: https://drevermanl.github.io/seen/ — GitHub Pages vanuit branch **`main`**, map root.
  Pages kan gratis alleen vanuit een openbare repository, daarom is deze repository openbaar.
- **Branch `in-ontwikkeling`**: hier wordt verder gebouwd. Pas na akkoord van de gebruiker samenvoegen
  naar `main`; dat zet het live.
- Git-identiteit `DrevermanL <DrevermanL@users.noreply.github.com>`; GitHub-account **DrevermanL**.
- **Verhoog `VERSION` in `sw.js` bij elke wijziging**, anders houden telefoons de oude versie.
  De updatemelding blijft 10 s staan, komt ook bij het opstarten als er een nieuwe service worker wacht,
  en er wordt gecontroleerd op updates als de app weer op de voorgrond komt.

## Keuzes
- Naam **Seen** (na "Stempel"; gekozen boven "Went"). Prestaties heten wel "stempels" (paspoort-thema).
- Logo: een oog waarvan het wit een platte wereldkaart is (Natural Earth, licht teal land), donkerteal
  iris en pupil, koraal glinstering, op een teal verloop. `tools/make_logo.cjs <modules> <out> apply=3`
  maakt `icons/icon.svg`, daarna maakt `tools/make_icons.mjs` de PNG's.
- Data: Natural Earth, GeoNames cities15000 (met Nederlandse namen) en OurAirports, gebouwd met
  `tools/build_data.py` (gebruikte een losse Node en mapshaper; opnieuw installeren als ze ontbreken).
  Krim/Sebastopol worden in build_data.py naar UA gezet.
- Tekst: **"Bezocht"**, niet "Geweest".
- **Geen regio's** (sinds 1.3.0). Bestuurlijke regio's, samengevoegde regio's en 311 toeristische zones
  (1.2.0, nog in de git-geschiedenis) zijn geprobeerd; de gebruiker vond dat het weinig toevoegt omdat
  steden al laten zien waar je was. Alleen landen + steden + vliegvelden. Niet opnieuw toevoegen tenzij
  gevraagd. Het landblad heeft een minikaart met bezochte steden als stippen.
- **Vrienden** (1.3.0): via een deellink, zonder server of account. Link = `#vriend=` + deflate+base64url
  JSON {id (settings.uid), n, t, c, k, h, a}. Tab Vrienden met ranglijst en vergelijkingskaart; het blad
  toont "X was hier ook". Later misschien automatische synchronisatie (vraagt een backend zoals Supabase,
  met een account dat de gebruiker zelf aanmaakt).
- **1.4.0**: snel toevoegen (+ knop → landenlijst), status "Gewoond" (veld l; stempel Expat; goud op de
  kaart), Reispaspoort met jaarfilter onder Reizen, telinstellingen, vergelijkingstabel met vrienden.
  Niet haalbaar: been's Ontdekken (foto's, statistieken van anderen) en widgets.
- Tellen zoals been, met 2 standen: 'un' = altijd 195 (193 + VA + PS), ook met het VK als 4 landen
  (GB telt als een deel bezocht is; de delen tellen niet mee als VN-land). 'all' = 250, of 253 met het VK
  als 4. Het VK staat standaard op 4 landen. De continentkeuze is vast ingesteld in data.js `CONT_FIX`
  (AZ Azië, CY/GE Europa, EG Afrika, KZ Azië, RU/TR beide). De beoordeling ("Hoe vond je het?") is
  verwijderd.

## Stand van zaken (29 dec 2026)
Versie 1.4.1 is live (`main` en `in-ontwikkeling` zijn gelijk). 1.4.1: hint op de kaart staat boven de
+-knop; bij de overstap van het VK naar 4 landen gaan notities mee en zet een bezochte stad zijn deel op
bezocht (Edinburgh -> Schotland); na het terugzetten van een back-up start de app opnieuw, zodat ook een
oude back-up wordt omgezet. De gebruiker vindt de app nog niet af: samen doorlopen wat er nog bij moet.

## Lokaal testen
`.claude/launch.json` start de testserver als "seen" (`py tools/serve.py 8771`, zonder cache; de service
worker staat op localhost uit, tenzij `?sw=1`; de ingebouwde browser van Claude weigert service workers,
test offline en updates dus in een losse Edge/Chrome). Werkt `py` niet, pas `runtimeExecutable` dan aan naar het
pad van python.exe op deze laptop. Voor nieuwe kaartdata zijn downloads en Node + mapshaper nodig (zie
de kop van `tools/build_data.py`); de gebouwde data staat al in `data/`, dus meestal is dat niet nodig.

## Les
Een geneste PowerShell-array met één paar `@(@('a','b'))` wordt platgeslagen; dat heeft ooit 5 bestanden
beschadigd. Gebruik voor hernoemen over meerdere bestanden Edit of Python.
