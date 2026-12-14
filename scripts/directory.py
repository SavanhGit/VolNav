"""Refresh room links from UT Classroom Search. Review the diff before committing."""
import json
import re
from pathlib import Path
from urllib.parse import urljoin
import subprocess
from bs4 import BeautifulSoup

base = 'https://classrooms.utk.edu/'
target = Path('data/buildings.json')
previous = {b['id']: b for b in json.loads(target.read_text())}

def page(url):
    html = subprocess.check_output(["curl","-fsSL","--max-time","30","--retry","2",url])
    return BeautifulSoup(html, "html.parser")

records = []
for a in page(base).select('#BuildingList li a[href^="/"]'):
    slug = a['href'].strip('/')
    source = urljoin(base, ('tickle-engineering' if slug == 'tickle' else slug) + '/')
    old = previous.get(slug, {})
    name = a.get_text(strip=True)
    rooms = {}
    for link in page(source).select('li a[href]'):
        url = urljoin(source, link['href'])
        if not url.startswith(source) or url == source:
            continue
        label = link.get_text(' ',strip=True)
        parts = re.findall(r'\b[A-Za-z]{0,3}\d+[A-Za-z]?\b', label)
        if parts and 'Combined' in label:
            for number in parts:
                rooms[number.upper()] = url
        elif len(parts) == 1 and parts[0].upper() not in rooms:
            rooms[parts[0].upper()] = url
        else:
            print('Review',slug,label,url,flush=True)
    if not old.get('rooms',{}).keys() <= rooms.keys():
        raise ValueError('Review missing rooms for ' + slug)
    print(slug,len(rooms),flush=True)
    records.append(dict(id=slug,name=name,aliases=old.get('aliases',[]),source=source,rooms=rooms))
if not previous.keys() <= {b['id'] for b in records}:
    raise ValueError('Review missing buildings')
target.write_text(json.dumps(records,indent=2,ensure_ascii=False)+'\n')
