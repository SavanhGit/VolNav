"""Retain only ways, nodes and tags needed to regenerate the campus map."""
import sys,json,osmium

class Campus(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.coords, self.points, self.ways = {}, {}, []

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

campus=Campus()
campus.apply_file(sys.argv[1])
print(len(campus.coords),len(campus.ways))
json.dump([campus.coords,campus.points,campus.ways],open(sys.argv[2],'w'))
