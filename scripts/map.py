"""Build local vector tiles, catalog and pedestrian graph. See DEVELOPMENT.md for inputs."""
import json,sys,re,subprocess
from pathlib import Path
from collections import defaultdict
from shapely.geometry import Polygon,shape,mapping,box
from tempfile import TemporaryDirectory
from approaches import connect_entrances
from heights import building_height
from architecture import build_models

coords,points,ways,*raw_metadata=json.load(open(sys.argv[1]))
relation_heights=raw_metadata[0] if raw_metadata else {}
points={int(k):v for k,v in points.items()}
coords={int(k):v for k,v in coords.items()}
# UT directory ID -> OpenStreetMap way (negative numbers denote relations).
links={
'anr':1329395659,'alumni-memorial':155024516,'art-and-architecture':155024552,
'austin-peay':155024556,'ayres-hall':155024517,'bailey-education-complex':155024521,
'blount-hall':155024635,'brehm':155024555,'buehler-hall':155024622,'burchfiel':155024619,
'claxton':155024522,'communications':155024568,'dabney-hall':155024622,'dougherty':155024524,
'ferris':155024571,'geier-hall':515682142,'haslam':155024528,'haslam-music':369292454,
'hper':155024560,'hodges':155024530,'hoskins-library':155024531,'howard-baker-school':155024630,
'humanities':-12930066,'jessie-harris':155024567,'law':155024549,'mcclung-museum':155024535,
'mcclung-tower':155024557,'min-h-kao':264168213,'morgan-hall':155024561,'mossman':736301092,
'nielsen':155024538,'perkins':155024541,'plant-biotech':155024632,'stokely':155024634,
'strong':515682138,'student-union':681635821,'tickle':489602914,'vetmed':155024540,
'walters':155024550,'zec':916518112}
extra={
'Housing':[155024523,155024534,155024543,155024621,263693878,393476057,489415656,515682140,515682143,833709128,833709129,1432368559,1560047825,1433410249,1433410250],
'Athletics':[-21459078,155024518,155024537,155024554,155024570,155024589,155024628,694373579],
'Parking':[155024587,155024588,155024606,155024626,515682139,1084079071,1311076906],
'Dining':[1076102659,155024608],
'Campus':[155024547,155024551,155024575,155024623,155024625,489415653,530079446,833702954,1472452250,1560212862,1329395660,962532617,962532618,155024581,155024578,155024566],
'Academic':[155024536,155024573,155024609,155024612,263688357,489415655,515682514,268154173,962900055,155024592,155024597,155024585]}
directory=json.load(open('data/buildings.json'))
features=[]
def add(layer,geom,**props):
    features.append(dict(type='Feature',geometry=geom,properties=dict(kind=layer,**props)))
def line(x):return dict(type='LineString',coordinates=x)
def poly(x):return dict(type='Polygon',coordinates=[x])
adj=defaultdict(set)
blocked={'private','no','customers','permit','delivery','employees','restricted'}
def ok(t):
    return t.get('access') not in blocked and t.get('foot') not in blocked and t.get('barrier') not in ('wall','fence','gate','lift_gate','block')
footprints={}
for i,ns,t,complete in ways:
    xy=[coords[n] for n in ns]
    h=t.get('highway')
    if h and complete and h not in ('construction','proposed','elevator'):
        path=h in ('pedestrian','steps','footway','path','cycleway')
        road='minor' if h in ('service','track','living_street') else 'main' if h.startswith(('trunk','motorway','primary','secondary')) else 'street'
        markings = {}
        if path:
            if h == 'steps': markings['stairs'] = 1
            if t.get('bridge') not in (None, 'no'): markings['bridge'] = 1
            if t.get('footway') == 'crossing': markings['crossing'] = 1
        add('walk' if path else road,line(xy),label=t.get('name',''),**markings)
        if (path or h=='living_street') and ok(t) and t.get('area')!='yes' and not t.get('indoor') and (h!='cycleway' or t.get('foot') in ('yes','designated')):
            for a,b in zip(ns,ns[1:]):
                if not (ok(points.get(a,{})) and ok(points.get(b,{}))): continue
                if t.get('oneway:foot')!='-1':adj[a].add(b)
                if t.get('oneway:foot')!='yes':adj[b].add(a)
    if not complete or len(ns)<4 or ns[0]!=ns[-1]: continue
    if t.get('building') and t['building'] != 'no':
        footprints[i]=(Polygon(xy),ns,t)
        add('building',poly(xy),osm=i,height=building_height(t))
    elif t.get('natural')=='water':add('water',poly(xy))
    elif t.get('leisure')=='pitch':add('pitch',poly(xy))
    elif t.get('landuse') in ('grass','forest','meadow','recreation_ground') or t.get('natural') in ('wood','grassland','scrub') or t.get('leisure') in ('park','garden','common','golf_course'):add('green',poly(xy))
    elif i==376167113:add('campus',poly(xy))
    elif t.get('amenity')=='parking':add('parking',poly(xy))
for f in json.load(open(sys.argv[2]))['features']:
    t=f['properties']
    i=-int(t['osm_id'])
    g=shape(f['geometry']).buffer(0).intersection(box(-83.969,35.93,-83.909,35.972))
    if g.is_empty:continue
    if t.get('natural')=='water':add('water',mapping(g))
    elif t.get('building') or i==-21459078:
        t={**t,**relation_heights.get(str(-i),{})}
        footprints[i]=(g,[],t)
        add('building',mapping(g),osm=i,height=building_height(t))
for n,t in points.items():
    if t.get('natural')=='tree':add('tree',dict(type='Point',coordinates=coords[n]))
original_nodes = sorted(adj)
doors = connect_entrances(footprints, links, points, coords, adj, ok, add)
# Append the review data so pre-existing graph indices stay stable.
idx={n:k for k,n in enumerate(original_nodes + sorted(adj.keys() - set(original_nodes)))}
graph=[[*coords[n],sorted(idx[j] for j in adj[n] if j in idx)] for n in idx]
for group in doors.values():
    for n, door in group.items():
        graph[idx[n]].append(door)
def place(i,category,slug=None):
    geom,ns,t=footprints[i]
    pt=geom.centroid
    if not geom.contains(pt) and i!=-21459078:pt=geom.representative_point()
    name=t['name'].split(';')[-1]
    if i==155024518:name='Thompson-Boling Arena at Food City Center'
    entrances=[idx[n] for n in ns if n in idx and points.get(n,{}).get('entrance') in ('yes','main') and ok(points[n])]
    address=' '.join(t.get('addr:'+k,'') for k in ('housenumber','street')).strip()
    data=dict(id=slug or 'osm-'+str(i),osm=i,category=category,xy=[round(pt.x,7),round(pt.y,7)],entries=sorted(set(entrances)),address=address)
    west, south, east, north = [round(x, 7) for x in geom.bounds]
    data["bounds"] = [[west, south], [east, north]]
    reviewed = [dict(node=idx[n], xy=coords[n], **door) for n, door in doors.get(slug, {}).items()]
    if reviewed:
        # A new OSM doorway must be checked before it can join a reviewed set.
        data['entries'] = sorted(door['node'] for door in reviewed)
        data['entrances'] = reviewed
    if not slug:data.update(name=name,rooms={},aliases=[],source='https://www.openstreetmap.org/'+('way/' if i>0 else 'relation/')+str(abs(i)))
    return data
places=[]
for b in directory:
    slug=b['id']
    cat='Libraries' if slug in ('hodges','hoskins-library') else 'Campus' if slug in ('student-union','mcclung-museum') else 'Housing' if slug=='geier-hall' else 'Academic'
    places.append(place(links[slug],cat,slug) if slug in links else dict(id=slug,category=cat,entries=[]))
for cat,ids in extra.items():
    for i in ids:places.append(place(i,cat))
build_models(footprints, places)
for name,content in [('data/places.json',places),('public/paths.json',graph)]:
    Path(name).write_text(json.dumps(content,separators=(',',':'))+'\n')
print(len(features),len(graph),len(places),[b['id'] for b in places if b['entries']])
with TemporaryDirectory() as tmp:
    src=Path(tmp)/'campus.geojson'
    src.write_text(json.dumps(dict(type='FeatureCollection',features=features)))
    dest=Path(tmp)/'campus.pmtiles'
    subprocess.run(['ogr2ogr','-f','PMTiles',str(dest),str(src),'-dsco','MINZOOM=12','-dsco','MAXZOOM=16','-dsco','MAX_SIZE=2000000'],check=True)
    Path('public/campus.pmtiles').write_bytes(dest.read_bytes())
