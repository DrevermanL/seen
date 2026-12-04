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
  world.topo.json       landen (opgelost uit de regio's, zodat randen precies passen)
  regions.topo.json     regio's (provincies/staten) van de hele wereld
  cities.json           steden [id, naam, land, lat, lon, inwoners, hoofdstad, regio-id, andere naam]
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
known = {c["id"] for c in countries}
a3_to_a2 = {x["cca3"]: x["cca2"] for x in meta}
print("landen:", len(countries), "VN-leden:", sum(c["u"] for c in countries))

# ---------- regio's -> landcode ----------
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

# ---------- toeristische zones ----------
# Zie tools/zones.py: per land een handvol zones zoals een reiziger ze ziet; andere landen geen.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zones import ZONES


def unit_key(p):
    return p["name"] or "#" + p["iso_3166_2"]


ZONE_OF = {}   # cc -> (naam -> zone, regio -> zone)
for zcc, zs in ZONES.items():
    by_name, by_region = {}, {}
    for zone, spec in zs.items():
        for part in spec.split("|"):
            target = by_region if part.startswith("R:") else by_name
            key = part[2:] if part.startswith("R:") else part
            if key in target and target[key] != zone:
                raise SystemExit(f"{zcc}: {key!r} staat in twee zones")
            target[key] = zone
    ZONE_OF[zcc] = (by_name, by_region)
zone_used = {cc: set() for cc in ZONES}
zone_errors = []


def zone_of(cc, p):
    if cc not in ZONE_OF:
        return None
    by_name, by_region = ZONE_OF[cc]
    k = unit_key(p)
    if k in by_name:
        zone_used[cc].add(k)
        return by_name[k]
    if p.get("region") in by_region:
        zone_used[cc].add("R:" + p["region"])
        return by_region[p["region"]]
    zone_errors.append(f"{cc}: gebied {k!r} (regio {p.get('region')!r}) valt in geen enkele zone")
    return "?"


def slug(s):
    import unicodedata
    s = unicodedata.normalize("NFKD", s.replace("đ", "d").replace("Đ", "D"))
    return "".join(ch for ch in s if ch.isalnum()).lower()


a1 = load("admin1_10m.geojson")
feats, dropped = [], []
for f in a1["features"]:
    p = f["properties"]
    cc = ISO2_OVERRIDE.get(p["iso_3166_2"]) or ADMIN_OVERRIDE.get(p["admin"]) or p["iso_a2"]
    if cc not in known:
        dropped.append(p["admin"])
        continue
    name = p["name_nl"] or p["name"] or p["name_en"] or p["gn_name"] or p["woe_name"] or p["admin"]
    z = zone_of(cc, p)
    if z:
        f["properties"] = {"id": f"{cc}.{slug(z)}", "c": cc, "n": z, "z": 1}
    else:  # land zonder zones: één vorm, alleen voor de landenkaart
        f["properties"] = {"id": f"{cc}._", "c": cc, "n": "", "z": 0}
    feats.append(f)
if zone_errors:
    raise SystemExit(" | ".join(zone_errors))
print("regio's:", len(feats), "weggelaten:", sorted(set(dropped)))
ids_per_country = {}
for f in feats:
    ids_per_country.setdefault(f["properties"]["c"], set()).add(f["properties"]["id"])
per_country = {cc: len(ids) for cc, ids in ids_per_country.items() if cc in ZONES}
for zcc, zs in ZONES.items():
    by_name, by_region = ZONE_OF[zcc]
    unused = ({k for k in by_name} | {"R:" + k for k in by_region}) - zone_used[zcc]
    if unused:
        raise SystemExit(f"{zcc}: onbekende namen in zones.py: {sorted(unused)}")
    if per_country.get(zcc) != len(zs):
        raise SystemExit(f"{zcc}: {per_country.get(zcc)} zones gevonden, {len(zs)} verwacht")
print("zones:", sum(per_country.values()), "in", len(per_country), "landen")
for c in countries:
    c["r"] = per_country.get(c["id"], 0)
missing = sorted(known - {f["properties"]["c"] for f in feats})
print("landen zonder vorm op de kaart (alleen via zoeken):", missing)

tmp = tempfile.mkdtemp()
slim = os.path.join(tmp, "regions.geojson")
with open(slim, "w", encoding="utf8") as f:
    json.dump({"type": "FeatureCollection", "features": feats}, f)

# Zelfde vereenvoudigde geometrie voor regio's en landen -> randen sluiten precies aan.
cmd = [
    NODE, MAPSHAPER, "-i", slim, "name=regions",
    "-dissolve", "id", "copy-fields=c,n,z",
    "-simplify", "4%", "weighted", "keep-shapes",
    "-clean",
    "-dissolve", "c", "+", "name=countries",
    "-rename-fields", "id=c", "target=countries",
    "-o", os.path.join(OUT, "world.topo.json"), "format=topojson", "quantization=100000", "target=countries",
    "-filter", "z == 1", "target=regions",
    "-filter-fields", "id,c,n", "target=regions",
    "-o", os.path.join(OUT, "regions.topo.json"), "format=topojson", "quantization=100000", "target=regions",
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
                       "cap": 1 if code == "PPLC" else 0, "r": ""}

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

# In welke regio ligt elke stad? (ruimtelijke koppeling met mapshaper)
pts = os.path.join(tmp, "cities.geojson")
with open(pts, "w", encoding="utf8") as f:
    json.dump({"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {"gid": c["id"]}, "geometry": {"type": "Point", "coordinates": [c["lon"], c["lat"]]}}
        for c in cities.values()]}, f)
joined = os.path.join(tmp, "cities_joined.json")
subprocess.run([NODE, MAPSHAPER, "-i", pts, "-join", slim, "fields=id,c", "-o", joined, "format=json"], check=True)
with open(joined, encoding="utf8") as f:
    for r in json.load(f):
        c = cities[r["gid"]]
        if r.get("id") and r.get("c") == c["c"] and not r["id"].endswith("._"):
            c["r"] = r["id"]
print("steden met regio:", sum(1 for c in cities.values() if c["r"]))

cities = sorted(cities.values(), key=lambda c: -c["p"])
cities = [[c["id"], c["n"], c["c"], round(c["lat"], 3), round(c["lon"], 3), c["p"], c["cap"], c["r"], c["e"]] for c in cities]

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
                         round(float(a["latitude_deg"]), 3), round(float(a["longitude_deg"]), 3), 1 if big else 0])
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
