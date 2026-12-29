"""Bouwt de kaartdata voor de app uit Natural Earth + mledoze/countries.

Gebruik:
  py -I tools/build_data.py <map-met-downloads> <pad-naar-mapshaper-bin> <node.exe>

Verwacht in <map-met-downloads>:
  admin1_10m.geojson    ne_10m_admin_1_states_provinces.geojson (Natural Earth)
  places_full_10m.geojson  ne_10m_populated_places.geojson     (Natural Earth, voor NL-namen)
  geonames/cities15000.txt  download.geonames.org/export/dump/cities15000.zip (CC BY 4.0)
  airports.csv          ourairports.com (publiek domein)
  countries_meta.json   countries.json (github.com/mledoze/countries)

Schrijft naar data/:
  countries.json        landenlijst met NL-namen, vlag, continent, VN-lid, ...
  world.topo.json       landen (samengevoegd uit Natural Earth admin-1)
  cities.json           steden [id, naam, land, lat, lon, inwoners, hoofdstad, andere naam, (VK-deel)]
  airports.json         vliegvelden [IATA, naam, plaats, land, lat, lon, groot]
"""
import json
import os
import subprocess
import sys
import tempfile

SRC, MAPSHAPER, NODE = sys.argv[1], sys.argv[2], sys.argv[3]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data")
os.makedirs(OUT, exist_ok=True)


def load(name):
    with open(os.path.join(SRC, name), encoding="utf8") as f:
        return json.load(f)


# ---------- landenlijst ----------
meta = load("countries_meta.json")
CONT = {"Africa": "AF", "Asia": "AS", "Europe": "EU", "Oceania": "OC", "Antarctic": "AN"}


def continent(x):
    if x["region"] == "Americas":
        return "SA" if x["subregion"] == "South America" else "NA"
    return CONT[x["region"]]


countries = []
for x in meta:
    nl = x["translations"].get("nld", {}).get("common") or x["name"]["common"]
    countries.append({
        "id": x["cca2"],
        "n": nl,
        "e": x["name"]["common"],
        "f": x.get("flag", ""),
        "c": continent(x),
        # Vaticaanstad is waarnemer, geen lid (bron zegt ten onrechte lid) -> 193 leden
        "u": 1 if x.get("unMember") and x["cca2"] != "VA" else 0,
        "cap": (x.get("capital") or [""])[0],
        "a": round(x.get("area") or 0),
        "ll": [round(v, 2) for v in (x.get("latlng") or [0, 0])][:2],
    })
countries.sort(key=lambda c: c["n"])
# Delen van het VK: alleen gebruikt als je in de app "VK als 4 landen" kiest (eigen codes XE/XS/XW/XN)
UK_PARTS = [
    {"id": "XE", "n": "Engeland", "e": "England", "f": "\U0001F3F4\U000E0067\U000E0062\U000E0065\U000E006E\U000E0067\U000E007F", "cap": "Londen", "a": 130279, "ll": [52.5, -1.5]},
    {"id": "XS", "n": "Schotland", "e": "Scotland", "f": "\U0001F3F4\U000E0067\U000E0062\U000E0073\U000E0063\U000E0074\U000E007F", "cap": "Edinburgh", "a": 77933, "ll": [56.8, -4.2]},
    {"id": "XW", "n": "Wales", "e": "Wales", "f": "\U0001F3F4\U000E0067\U000E0062\U000E0077\U000E006C\U000E0073\U000E007F", "cap": "Cardiff", "a": 20779, "ll": [52.3, -3.7]},
    {"id": "XN", "n": "Noord-Ierland", "e": "Northern Ireland", "f": "\U0001F1EC\U0001F1E7", "cap": "Belfast", "a": 14130, "ll": [54.6, -6.7]},
]
for x in UK_PARTS:
    countries.append({**x, "c": "EU", "u": 0, "s": "GB"})
countries.sort(key=lambda c: c["n"])
GB_PART_OF_REGION = {"Northern Ireland": "XN", "West Wales and the Valleys": "XW", "East Wales": "XW",
                     "Eastern": "XS", "South Western": "XS", "Highlands and Islands": "XS", "North Eastern": "XS"}
GB_PART_OF_ADMIN1 = {"ENG": "XE", "SCT": "XS", "WLS": "XW", "NIR": "XN"}
known = {c["id"] for c in countries}
a3_to_a2 = {x["cca3"]: x["cca2"] for x in meta}
print("landen:", len(countries), "VN-leden:", sum(c["u"] for c in countries))

# ---------- admin-1-gebieden -> landcode ----------
ISO2_OVERRIDE = {
    "UA-43": "UA", "UA-40": "UA",  # Krim en Sebastopol: Oekraïne
    "FR-GF": "GF", "FR-MQ": "MQ", "FR-GP": "GP", "FR-RE": "RE", "FR-YT": "YT",
    "NL-BQ1": "BQ", "NL-BQ2": "BQ", "NL-BQ3": "BQ",
    "NO-21": "SJ", "NO-22": "SJ", "NO-X01~": "BV",
    "-99-X15~": "CC", "-99-X14~": "CX",
}
ADMIN_OVERRIDE = {
    "Somaliland": "SO", "Northern Cyprus": "CY", "Dhekelia Sovereign Base Area": "CY",
    "Akrotiri Sovereign Base Area": "CY", "US Naval Base Guantanamo Bay": "CU",
    "Baykonur Cosmodrome": "KZ", "Siachen Glacier": "IN",
}

# ---------- landvormen: admin-1 samengevoegd per land ----------
a1 = load("admin1_10m.geojson")
feats, dropped = [], []
for f in a1["features"]:
    p = f["properties"]
    cc = ISO2_OVERRIDE.get(p["iso_3166_2"]) or ADMIN_OVERRIDE.get(p["admin"]) or p["iso_a2"]
    if cc not in known:
        dropped.append(p["admin"])
        continue
    f["properties"] = {"c": cc}
    if cc == "GB":
        f["properties"]["part"] = GB_PART_OF_REGION.get(p.get("region"), "XE")
    feats.append(f)
print("gebieden:", len(feats), "weggelaten:", sorted(set(dropped)))
missing = sorted(known - {f["properties"]["c"] for f in feats})
print("landen zonder vorm op de kaart (alleen via zoeken):", missing)

tmp = tempfile.mkdtemp()
slim = os.path.join(tmp, "admin1.geojson")
with open(slim, "w", encoding="utf8") as f:
    json.dump({"type": "FeatureCollection", "features": feats}, f)

cmd = [
    NODE, MAPSHAPER, "-i", slim, "name=admin1",
    "-simplify", "4%", "weighted", "keep-shapes",
    "-clean",
    "-dissolve", "c", "+", "name=countries",
    "-rename-fields", "id=c", "target=countries",
    "-filter", "c === 'GB'", "+", "name=gbparts", "target=admin1",
    "-dissolve", "part", "target=gbparts",
    "-rename-fields", "id=part", "target=gbparts",
    "-o", os.path.join(OUT, "world.topo.json"), "format=topojson", "quantization=100000", "target=countries,gbparts",
]
subprocess.run(cmd, check=True)

# ---------- steden: GeoNames (alle plaatsen > 15.000 inwoners) ----------
import csv
import math

cities = {}
with open(os.path.join(SRC, "geonames", "cities15000.txt"), encoding="utf8") as f:
    for row in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
        gid, name, cc, lat, lon, code, pop = row[0], row[1], row[8], float(row[4]), float(row[5]), row[7], int(row[14] or 0)
        if cc not in known:
            continue
        cities[gid] = {"id": gid, "n": name, "e": "", "c": cc, "lat": lat, "lon": lon, "p": pop,
                       "s": GB_PART_OF_ADMIN1.get(row[10], "") if cc == "GB" else "",
                       "cap": 1 if code == "PPLC" else 0}

# Nederlandse namen (Parijs, Lissabon, Keulen...) uit Natural Earth, gekoppeld op afstand
def km(a, b):
    dlat = math.radians(b[0] - a[0]); dlon = math.radians(b[1] - a[1])
    h = math.sin(dlat / 2) ** 2 + math.cos(math.radians(a[0])) * math.cos(math.radians(b[0])) * math.sin(dlon / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))

by_cc = {}
for c in cities.values():
    by_cc.setdefault(c["c"], []).append(c)
nl_named = 0
for f in load("places_full_10m.geojson")["features"]:
    p = f["properties"]
    nl, en = p.get("NAME_NL"), p.get("NAME")
    if not nl or nl == en:
        continue
    lon, lat = f["geometry"]["coordinates"][:2]
    best = None
    for c in by_cc.get(p.get("ISO_A2"), []):
        d = km((lat, lon), (c["lat"], c["lon"]))
        if d < 25 and (best is None or c["p"] > best["p"]):
            best = c
    if best and best["n"] != nl:
        best["e"], best["n"] = best["n"], nl
        nl_named += 1
print("steden:", len(cities), "met Nederlandse naam:", nl_named)


cities = sorted(cities.values(), key=lambda c: -c["p"])
cities = [[c["id"], c["n"], c["c"], round(c["lat"], 3), round(c["lon"], 3), c["p"], c["cap"], c["e"]] + ([c["s"]] if c["s"] else []) for c in cities]

# ---------- vliegvelden: OurAirports (publiek domein) ----------
airports = []
with open(os.path.join(SRC, "airports.csv"), encoding="utf8") as f:
    for a in csv.DictReader(f):
        if not a["iata_code"] or a["iso_country"] not in known:
            continue
        big = a["type"] == "large_airport"
        if not big and not (a["type"] == "medium_airport" and a["scheduled_service"] == "yes"):
            continue
        airports.append([a["iata_code"], a["name"], a["municipality"], a["iso_country"],
                         round(float(a["latitude_deg"]), 3), round(float(a["longitude_deg"]), 3), 1 if big else 0]
                        + ([GB_PART_OF_ADMIN1.get(a["iso_region"][3:], "XE")] if a["iso_country"] == "GB" else []))
airports.sort(key=lambda r: (-r[6], r[0]))
print("vliegvelden:", len(airports), "groot:", sum(r[6] for r in airports))
with open(os.path.join(OUT, "airports.json"), "w", encoding="utf8") as f:
    json.dump(airports, f, ensure_ascii=False, separators=(",", ":"))

with open(os.path.join(OUT, "countries.json"), "w", encoding="utf8") as f:
    json.dump(countries, f, ensure_ascii=False, separators=(",", ":"))
with open(os.path.join(OUT, "cities.json"), "w", encoding="utf8") as f:
    json.dump(cities, f, ensure_ascii=False, separators=(",", ":"))

for n in sorted(os.listdir(OUT)):
    print(f"{n:22s} {os.path.getsize(os.path.join(OUT, n)) / 1024:8.0f} KB")
