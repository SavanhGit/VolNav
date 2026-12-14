"""Import only public building directory fields from UT's authoritative inventory."""
import json
import subprocess
import sys
from pathlib import Path

url = 'https://services5.arcgis.com/BXVf0KVnxj1jGako/arcgis/rest/services/UTK_Buildings/FeatureServer/9/query?where=1%3D1&returnGeometry=false&outFields=NAME,BuildingCode,BuildingNumber,ShortName,Latitude,Longitude,Address,BUILDING_STATUS,Gen_Building_Type,SmallScalesName&f=json'
matches = json.loads(Path('scripts/matches.json').read_text())
payload = json.loads(Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else subprocess.check_output(['curl','-fsSL',url]))
if payload.get('exceededTransferLimit'):
    raise ValueError('Review pagination before refreshing the directory.')
rows = {}
for feature in payload['features']:
    r = feature['attributes']
    code = (r['BuildingCode'] or '').strip().upper()
    if not code or code == 'N/A' or not r['NAME']:
        continue
    number = r['BuildingNumber']
    key = (code,number)
    if key in rows:
        continue
    # Codes aren't unique. FSB on the academic campus is Food Sciences.
    slug = next((k for k,v in matches.items() if v==code and (code!='FSB' or number==50161400)),None)
    if code=='SU1':
        slug='student-union'
    entry = dict(code=code,name=r['NAME'].strip(),id=slug or f'ut-{number or code}',
                 address=(r['Address'] or '').strip(),kind=r['Gen_Building_Type'])
    if r.get('ShortName') and r['ShortName'].strip()!=entry['name']:
        entry['short']=r['ShortName'].strip()
    x,y = r['Longitude'],r['Latitude']
    if x and y and -83.968<x<-83.91 and 35.931<y<35.971:
        entry['xy']=[round(x,7),round(y,7)]
    rows[key]=entry
assert set(matches) <= {r['id'] for r in rows.values()}
result=sorted(rows.values(),key=lambda r:(r['code'],r['id']))
print(len(result), 'listings,',len(set(r['code'] for r in result)),'unique codes')
Path('data/codes.json').write_text('[\n'+',\n'.join('  '+json.dumps(r,ensure_ascii=False) for r in result)+'\n]\n')
