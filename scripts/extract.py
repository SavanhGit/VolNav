"""Retain ways, nodes and relation height tags for the campus map.

The raw array holds coordinates, points, ways and a relation height tag index
keyed by positive OSM relation ID. The map generator accepts older files
without the fourth element.
"""
import sys,json,osmium
from heights import HEIGHT_TAGS

class Campus(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.coords, self.points, self.ways = {}, {}, []
        self.relation_heights = {}

    def node(self,n):
        if -83.969 < n.location.lon < -83.909 and 35.93 < n.location.lat < 35.972:
            self.coords[n.id]=[n.location.lon,n.location.lat]
            if any(k in n.tags for k in ('entrance','barrier','natural','amenity','leisure','shop','tourism')):
                self.points[n.id]=dict(n.tags)

    def way(self,w):
        if not any(k in w.tags for k in ('building','highway','landuse','waterway','leisure','natural','amenity','railway')):
            return
        ids=[n.ref for n in w.nodes if n.ref in self.coords]
        if len(ids)>1:
            self.ways.append([w.id,ids,dict(w.tags),len(ids)==len(w.nodes)])

    def relation(self,r):
        if r.tags.get('type') != 'multipolygon':
            return
        if not (r.tags.get('building') or r.tags.get('leisure') == 'stadium'):
            return
        tags = {key: r.tags[key] for key in HEIGHT_TAGS if key in r.tags}
        if tags:
            self.relation_heights[r.id] = tags

campus=Campus()
campus.apply_file(sys.argv[1])
print(len(campus.coords),len(campus.ways))
json.dump([campus.coords,campus.points,campus.ways,campus.relation_heights],open(sys.argv[2],'w'))
