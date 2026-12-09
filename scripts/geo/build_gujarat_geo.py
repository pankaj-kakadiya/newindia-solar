"""Rebuild public/geo from the LGD village export.

Usage: python3 scripts/geo/build_gujarat_geo.py path/to/gujarat-villages-lgd-YYYY-MM-DD.csv
The CSV comes from the LGD web service (columns: District, District LGD code, Taluka, Taluka (Gujarati),
Taluka LGD code, Village Name (In English), Village Name (In Local), Village Code, Census 2011 Code).
District and taluka Gujarati names are in gujarati_names.py; village Gujarati names are used where LGD has them.
"""
import csv, json, os, re, sys, collections
sys.path.insert(0, os.path.dirname(__file__))
from gujarati_names import DISTRICT_GU, TALUKA_GU

SAURASHTRA = ['Rajkot', 'Jamnagar', 'Junagadh', 'Bhavnagar', 'Amreli', 'Gir Somnath', 'Porbandar', 'Devbhumi Dwarka', 'Morbi', 'Botad', 'Surendranagar', 'Kachchh']
GU = re.compile(r'[઀-૿]')

def main(src):
    rows = list(csv.DictReader(open(src, encoding='utf-8-sig')))
    out = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'geo')
    os.makedirs(os.path.join(out, 'd'), exist_ok=True)
    dist = collections.OrderedDict()
    for r in rows:
        name = (r['Village Name (In English)'] or '').strip()
        if not name:
            continue
        d = dist.setdefault(r['District'], {'code': r['District LGD code'].strip(), 't': collections.OrderedDict()})
        t = d['t'].setdefault(r['Taluka'], {'code': r['Taluka LGD code'].strip(), 'v': []})
        local = (r['Village Name (In Local)'] or '').strip()
        t['v'].append([r['Village Code'].strip(), name] + ([local] if GU.search(local) and local != name else []))
    order = [d for d in SAURASHTRA if d in dist] + sorted(d for d in dist if d not in SAURASHTRA)
    index, total = [], 0
    for dn in order:
        d = dist[dn]; talukas = []; payload = {}
        for tn in sorted(d['t']):
            t = d['t'][tn]
            payload[t['code']] = sorted(t['v'], key=lambda v: v[1].lower())
            total += len(t['v'])
            talukas.append({'c': t['code'], 'en': tn, 'gu': TALUKA_GU[tn], 'n': len(t['v'])})
        index.append({'c': d['code'], 'en': dn, 'gu': DISTRICT_GU[dn], 's': dn in SAURASHTRA, 't': talukas})
        json.dump(payload, open(os.path.join(out, 'd', f"{d['code']}.json"), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump({'source': 'LGD (Local Government Directory)', 'villages': total, 'districts': index}, open(os.path.join(out, 'gujarat-index.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'{total} villages, {len(index)} districts')

if __name__ == '__main__':
    main(sys.argv[1])
