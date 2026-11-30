import sys, json
d = json.load(sys.stdin)
for r in d['tree']:
    print(r['name'])
    for c in r.get('children', []):
        print(f"  - {c['name']}")
        for p in c.get('children', []):
            print(f"      - {p['name']}")
