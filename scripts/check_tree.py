import sys, json
d = json.load(sys.stdin)
tree = d.get("tree", [])
print(f"Tree roots: {len(tree)}")
if tree:
    c = tree[0]
    print(f"Company: {c['name']}")
    print(f"Departments: {len(c.get('children', []))}")
    for d2 in c.get("children", []):
        print(f"  - {d2['name']} ({len(d2.get('children', []))} positions)")
        for p in d2.get("children", []):
            print(f"      - {p['name']} salary={p.get('salary')} rate={p.get('plannedRate')}")
            for e in p.get("children", []):
                print(f"          - {e['name']} vacancy={e.get('isVacancy')}")
print(f"Tax ndfl: {d['taxParams']['ndflRate']}")
