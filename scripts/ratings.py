#!/usr/bin/env python3
"""Read a media directory or saved listing and print IMDb ratings via Cinemeta."""
import argparse
import json
import re
import sys
import time
import unicodedata
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen
from urllib.error import HTTPError

# Optional manual matches. Use the spelling and year shown by --preview.
# For shows without a year use an empty string in place of the year.
OVERRIDES = {
    ("Wolyn", "2016"): "tt6068960",  # Hatred
    ("Psycho Therapy The Shallow Tale of a Writer Who Decided to Write about a Serial Killer", "2025"): "tt17492148",
}

VIDEO = {'.mkv','.mp4','.avi','.mov','.wmv','.m4v','.ts','.m2ts','.mpg','.mpeg','.webm','.iso','.flv','.vob'}
LISTING = re.compile(r'^([d-])\S+\s+\d+\s+\S+\s+\S+\s+\S+\s+\S+\s+\d+\s+\S+\s+(.+)$')
TV = re.compile(r'(?i)\b(?:s\d{1,3}(?:e\d+)*|season\s*\d+|\d{1,2}x\d{2,3})\b')
TECH = re.compile(r'(?i)\b(?:2160p|1080[pi]|720p|480p|4k|blu[ -]?ray|web[ -]?(?:dl|rip)|[xh] ?26[45]|bdrip|dvdrip|uhd|hevc)\b')

def entries(path):
    if path.is_dir():
        for item in sorted(path.iterdir()):
            if item.is_dir() or (item.is_file() and item.suffix.lower() in VIDEO):
                yield item.name
    else:
        with path.open(encoding='utf-8-sig') as source:
            for line in source:
                name = line.strip()
                if not name or name.startswith(('total ', 'lrwx')):
                    continue
                match = LISTING.match(name)
                if match:
                    name = match[2]
                if name[0] in "'\"" and name[-1] == name[0]:
                    name = name[1:-1]
                name = Path(name).name
                if match and match[1] == '-' and Path(name).suffix.lower() not in VIDEO:
                    continue
                yield name

def parse(name):
    if name.startswith('.') or re.search(r'(?i)(?:^|[. _-])(?:ebook|audiobook|epub|mobi|azw3|mp3|flac|pdf|srt|nfo|txt|torrent)(?:$|[. _-])', name):
        return
    if Path(name).suffix.lower() in VIDEO:
        name = Path(name).stem
    clean = re.sub(r'[._()\[\] ]+', ' ', name).strip()
    tv = TV.search(clean)
    if tv:
        clean = clean[:tv.start()]
    clean = TECH.split(clean, 1)[0].strip()
    years = list(re.finditer(r'\b(?:18[89]\d|19\d\d|20\d\d)\b', clean))
    year = ''
    if years and years[-1].start() > 0:
        year = years[-1].group()
        clean = clean[:years[-1].start()]
    title = clean.strip(' -')
    if title:
        return title, year, 'series' if tv else 'movie'

def key(title):
    normalized = unicodedata.normalize('NFKD', title.casefold().replace('&','and').replace('ł','l'))
    return ''.join(c for c in normalized if c.isalnum())

def fetch(route):
    for attempt in range(2):
        try:
            with urlopen('https://v3-cinemeta.strem.io/' + route + '.json', timeout=12) as response:
                return json.load(response)
        except OSError as exc:
            if attempt or (isinstance(exc, HTTPError) and exc.code < 500):
                raise
            time.sleep(1)

def lookup(title, year, kind):
    ident = OVERRIDES.get((title, year))
    start = year
    if not ident:
        results = fetch('catalog/' + kind + '/top/search=' + quote(title, safe=''))['metas']
        matches = {}
        for item in results:
            start = str(item.get('releaseInfo') or item.get('year') or '')[:4]
            if year and start != year:
                continue
            if key(item['name']) == key(title):
                matches[item['id']] = start
        if len(matches) != 1:
            return year, title, 'Ambiguous' if matches else 'No match', '-'
        ident, start = next(iter(matches.items()))
    meta = fetch('meta/' + kind + '/' + quote(ident, safe=''))['meta']
    start = str(meta.get('releaseInfo') or meta.get('year') or start)[:4]
    genres = meta.get('genres') or meta.get('genre') or []
    rating = meta.get('imdbRating')
    score = f'{rating}/10' if rating and rating != 'N/A' else 'Unrated'
    return start, meta['name'], score, (', '.join(genres) if isinstance(genres,list) else genres) or '-'

def rating_value(row):
    try:
        return float(row[2].split('/')[0])
    except ValueError:
        return -1

FILMWEB = 'https://www.filmweb.pl'

def filmweb_api(route):
    with urlopen(FILMWEB + '/api/v1/' + route, timeout=4) as response:
        return json.load(response)

def filmweb_path(title,year,kind):
    types = {'movie':('film',),'series':('serial',)}.get(kind,('film','serial'))
    if not re.fullmatch(r'[0-9]{4}',year):
        return ''
    hits = filmweb_api('live/search?query='+quote(title,safe=''))['searchHits']
    candidates = {(h['type'],int(h['id'])) for h in hits[:12]
                  if h.get('type') in types and key(h.get('matchedTitle') or '') == key(title)}
    if len(candidates)>5:
        return ''
    matches = set()
    for category,ident in candidates:
        meta = filmweb_api(f'film/{ident}/preview')
        if str(meta.get('year')) != year or meta.get('entityName') != category:
            continue
        name = (meta.get('title') or {}).get('title') or title
        slug = quote(name,safe='').replace('%20','+')
        matches.add(f'/{category}/{slug}-{year}-{ident}')
    return next(iter(matches)) if len(matches)==1 else ''

def filmweb_route(title,year,kind):
    return '/filmweb/'+kind+'/'+(year if re.fullmatch('[0-9]{4}',year) else '-')+'/'+quote(title,safe='')


def page(rows, status, kinds=None):
    from html import escape
    cards = []
    for year, title, score, genre in sorted(rows, key=rating_value, reverse=True):
        rating = rating_value((year,title,score))
        badge = '★ ' + score.split('/')[0] if rating >= 0 else score
        kind = (kinds or {}).get((title,year),'any')
        route = filmweb_route(title,year,kind)
        search = FILMWEB+'/search?q='+quote(title,safe='')
        cards.append(f'<li data-score="{rating}"><div><b><a href="{search}" data-route="{route}" '
                     f'target="_blank" rel="noopener noreferrer" title="Open on Filmweb">{escape(title)}</a></b>'
                     f'<small><time>{escape(year or "—")}</time> · {escape(genre)}</small></div>'
                     f'<span class="{"rated" if rating >= 0 else "missing"}">{escape(badge)}</span></li>')
    return ("""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Movie shelf</title><style>
*{box-sizing:border-box}body{margin:auto;max-width:740px;background:#101419;color:#f6f5ee;font:16px/1.4 system-ui,sans-serif;padding:28px 18px}
header{display:flex;align-items:center;gap:12px}svg{color:#ffbd66}h1{font-size:28px;letter-spacing:-1px;margin:0}
p,small,.missing{color:#a6b1be;font-size:13px}p{margin:8px 0 12px}
nav{display:flex;gap:8px;position:sticky;top:0;padding:10px 0;background:#101419}
input,select{background:#1c242c;border:1px solid #36434e;color:inherit;padding:11px;border-radius:10px;font:inherit;min-width:0}
input{flex:1}input::placeholder{color:#afbbc5}select{max-width:45%}
ul{list-style:none;padding:0;margin:0}li{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid #29313a;padding:15px 0}
li[hidden]{display:none}b{font-weight:600;overflow-wrap:anywhere}small{display:block;margin-top:4px}
a{color:inherit;text-decoration:none;display:inline-block;padding:7px 0;margin:-7px 0}
a::after{content:" ↗";color:#ffc674;font-size:.84em}a:hover,a:focus-visible{color:#ffc674;text-decoration:underline}
.rated{white-space:nowrap;background:#30281e;color:#ffc674;padding:5px 9px;border-radius:8px;font-weight:650;font-size:14px;font-variant-numeric:tabular-nums}
.missing{text-align:right}#count{margin-left:auto;color:#ffc674;font-size:14px}
</style><header><svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="26" height="22" rx="4"/><path d="M8 4v22M22 4v22M2 11h6m14 0h6M2 19h6m14 0h6"/><path fill="currentColor" stroke="none" d="M12 10l7 5-7 5z"/></svg><h1>Movie shelf</h1>
<span id="count" aria-live="polite">""" + str(len(rows)) + """ titles</span></header>
<p>IMDb ratings · """ + escape(status) + """</p>
<nav><input type="search" aria-label="Search" placeholder="Title, genre, year…" id="q">
<select aria-label="Sort by" id="sort"><option>Top rated</option><option>Title A–Z</option><option>Newest year</option></select></nav>
<ul>""" + ''.join(cards) + """</ul><p id="empty" hidden>No matching titles</p>
<script>
if(location.protocol==='http:' || location.protocol==='https:'){
 for(const a of document.querySelectorAll('a[data-route]'))a.href=a.dataset.route;
}
const el=id=>document.getElementById(id), items=Array.from(document.querySelectorAll('li'));
function filter(){
 const q=el('q').value.trim().toLowerCase();let n=0;
 for(const i of items){i.hidden=!i.textContent.toLowerCase().includes(q);if(!i.hidden)n++}
 el('count').textContent=n+(n===1?' title':' titles');el('empty').hidden=n>0;
}
el('q').oninput=filter;
el('sort').onchange=()=>{
 const mode=el('sort').selectedIndex;
 items.sort((a,b)=>(mode===0?b.dataset.score-a.dataset.score:mode===2?
 Number(b.querySelector('time').textContent.replace('—','0'))-Number(a.querySelector('time').textContent.replace('—','0')):0)
 ||a.querySelector('b').textContent.localeCompare(b.querySelector('b').textContent));
 for(const i of items)document.querySelector('ul').appendChild(i);
};filter();
</script></html>""").encode('utf-8')


def records(path, sources=None):
    unique = {}
    for name in entries(path):
        record = parse(name)
        if record:
            title, year, kind = record
            selected = unique.setdefault((key(title), year, kind), record)
            if sources is not None:
                sources.setdefault(selected, []).append(name)
    return sorted(unique.values(), key=lambda r: r[0].casefold())


def publish(args):
    from tempfile import NamedTemporaryFile
    index = args.flood_json
    if index and (index.suffix != '.json' or index.resolve() == args.path.resolve()):
        raise ValueError('Choose a separate .json output file')
    sources, scores = {}, {}
    target = args.html.expanduser() if args.html else None
    if target and (target.suffix.lower() not in ('.html', '.htm') or target.resolve() == args.path.resolve()):
        raise ValueError('Choose a separate .html output file')
    if target:
        target.parent.mkdir(parents=True, exist_ok=True)
    rows = []
    kinds = {}
    if args.from_text:
        with args.path.open(encoding='utf-8-sig') as source:
            if next(source,'').replace(' ','').strip() != 'Year|Title|Rating|Genre':
                raise ValueError('Expected Year | Title | Rating | Genre')
            for line in source:
                if line.strip():
                    year,title,score,genre = map(str.strip,line.split('|'))
                    rows.append((year,title,score,genre))
    else:
        for record in records(args.path, sources):
            try:
                rows.append(lookup(*record))
            except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
                print(record[0],exc,file=sys.stderr)
                if (target and target.exists()) or (index and index.exists()):
                    raise ValueError('Lookup failed. Keeping previous page.')
                rows.append((record[1],record[0],'Unavailable','-'))
            score = rating_value(rows[-1])
            entry = {}
            if 1 <= score <= 10:
                entry['score'] = score
            if args.filmweb:
                year, title = rows[-1][:2]
                try:
                    path = filmweb_path(title, year, record[2])
                    if path:
                        entry['filmweb'] = path
                except (OSError, ValueError, TypeError, KeyError, AttributeError) as exc:
                    print(f'Filmweb lookup for {title}: {exc}', file=sys.stderr)
            if entry:
                for name in sources[record]:
                    scores[name] = entry if args.filmweb else score
            kinds[(rows[-1][1],rows[-1][0])] = record[2]
            time.sleep(.2)
    if not rows:
        raise ValueError('Empty listing. Keeping previous page.')
    if index:
        index.parent.mkdir(parents=True, exist_ok=True)
        with NamedTemporaryFile('w', dir=index.parent, delete=False) as output:
            json.dump(scores, output, sort_keys=True)
        Path(output.name).chmod(0o640)
        Path(output.name).replace(index)
    if not target:
        return
    data = page(rows,time.strftime('Updated %d %b %Y, %H:%M'),kinds)
    with NamedTemporaryFile(dir=target.parent,delete=False) as f:
        f.write(data)
    Path(f.name).replace(target)


def serve(args):
    import ipaddress
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
    addr = ipaddress.IPv4Address(args.serve)
    if not any(addr in ipaddress.ip_network(net) for net in
               ['127.0.0.0/8','192.168.0.0/16','10.0.0.0/8','172.16.0.0/12']):
        raise ValueError('Specify a private LAN IPv4 or 127.0.0.1')
    if not 1 <= args.port <= 65535:
        raise ValueError('Port must be 1–65535')
    if args.html.suffix.lower() not in ('.html','.htm'):
        raise ValueError('Choose an .html page')

    from urllib.parse import unquote
    from threading import BoundedSemaphore
    cache = {}
    slots = BoundedSemaphore(3)

    class Handler(BaseHTTPRequestHandler):
        def redirect_title(self,body):
            # Only resolve links emitted for the current shelf.
            if ('data-route="'+self.path+'"').encode() not in body:
                self.send_error(404)
                return
            _,_,kind,year,encoded = self.path.split('/',4)
            title = unquote(encoded)
            dest = cache.get(self.path)
            if not dest and slots.acquire(blocking=False):
                try:
                    dest = filmweb_path(title,year,kind)
                    if dest:
                        cache[self.path] = dest
                except (OSError,ValueError,TypeError,KeyError,AttributeError) as exc:
                    print('Filmweb lookup failed:',exc,file=sys.stderr)
                finally:
                    slots.release()
            self.send_response(302)
            self.send_header('Location',FILMWEB+(dest or '/search?q='+encoded))
            self.send_header('Referrer-Policy','no-referrer')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length','0')
            self.end_headers()


        def setup(self):
            self.request.settimeout(5)
            super().setup()

        def do_GET(self):
            if self.path != '/' and not self.path.startswith('/filmweb/'):
                self.send_error(404)
                return
            try:
                body = args.html.read_bytes()
            except OSError:
                self.send_error(503, 'Waiting for first page')
                return
            if self.path != '/':
                return self.redirect_title(body)
            self.send_response(200)
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length',str(len(body)))
            self.end_headers()
            if self.command == 'GET':
                self.wfile.write(body)
        do_HEAD = do_GET

    with ThreadingHTTPServer((str(addr),args.port),Handler) as server:
        print(f'Open http://{addr}:{args.port}/ on your trusted network. Ctrl+C to stop.',flush=True)
        try:
            server.serve_forever(poll_interval=2)
        except KeyboardInterrupt:
            pass

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('path', type=Path, nargs='?', default=Path('/media/rtorrent/'),
                        help='Folder (default /media/rtorrent/, top level only) or UTF-8 list of names / ls -l output')
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument('--preview', action='store_true', help='Show parsed titles offline')
    modes.add_argument('--sort', action='store_true', help='Show highest ratings first, missing ratings last')
    modes.add_argument('--serve', metavar='IP', help='Serve just the list on a private IPv4 address')
    parser.add_argument('--port', type=int, default=8080)
    parser.add_argument('--html', type=Path, help='Generate a mobile HTML file, or serve this file with --serve')
    parser.add_argument('--from-text', action='store_true', help='Convert saved ratings output offline')
    parser.add_argument('--filmweb', action='store_true', help='Look up parsed titles on Filmweb for the Flood index')
    parser.add_argument('--flood-json', type=Path, help='Write local torrent-name ratings for Flood, optionally alongside --html')
    args = parser.parse_args()
    if args.filmweb and not args.flood_json:
        parser.error('--filmweb requires --flood-json')
    if args.flood_json and (args.serve or args.preview or args.sort or args.from_text):
        parser.error('--flood-json requires a media directory or list without other modes')
    if (args.from_text or args.serve) and not args.html:
        parser.error('--from-text and --serve require --html FILE')
    if args.html and (args.preview or args.sort or (args.from_text and args.serve)):
        parser.error('Use --html alone, with --from-text, or with --serve IP')
    try:
        if args.serve:
            return serve(args)
        if args.html or args.flood_json:
            return publish(args)
        titles = records(args.path)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    rows = [('Year','Title','Type')] if args.preview else [('Year','Title','Rating','Genre')]
    errors = 0
    for record in titles:
        if args.preview:
            rows.append((record[1], record[0], record[2]))
            continue
        try:
            rows.append(lookup(*record))
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
            print(f'{record[0]}: {exc}', file=sys.stderr)
            rows.append((record[1], record[0], 'Lookup error', '-'))
            errors += 1
        time.sleep(0.2)
    if args.sort:
        rows[1:] = sorted(rows[1:], key=rating_value, reverse=True)
    widths = [max(map(len, column)) for column in zip(*rows)]
    for row in rows:
        print(' | '.join((cell or '-').ljust(w) for cell,w in zip(row,widths)).rstrip())
    return int(bool(errors))

if __name__ == '__main__':
    sys.exit(main())
