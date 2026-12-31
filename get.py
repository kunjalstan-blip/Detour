import json,sys,time,urllib.request,urllib.parse,os
UA='Detour travel web app (github.com/kunjalstan-blip/Detour), one-off export'
BOX={'brisbane':[(-27.66,152.93,-27.35,153.18)],'sydney':[(-33.96,151.15,-33.80,151.30)],'kunming':[(24.90,102.60,25.12,102.85),(24.78,103.27,24.86,103.37),(25.07,102.90,25.13,102.96)],'dali':[(25.55,100.05,25.98,100.36)],'banna':[(21.83,100.70,22.09,101.05),(21.88,101.22,21.95,101.29)],'chengdu':[(30.60,104.00,30.72,104.14),(30.55,103.93,30.60,103.98),(30.27,104.40,30.36,104.48)]}
EP=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter']
SEL=['["amenity"~"^(cafe|restaurant|fast_food|bar|pub|biergarten|ice_cream|food_court|marketplace|toilets|pharmacy|place_of_worship|theatre|cinema|library|arts_centre|ferry_terminal|fountain)$"]','["tourism"~"^(attraction|museum|viewpoint|gallery|theme_park|zoo|aquarium|artwork)$"]','["shop"~"^(bakery|convenience|supermarket|tea|books|mall|department_store|pastry|coffee)$"]','["leisure"~"^(park|garden|nature_reserve)$"]["name"]','["historic"]["name"]','["natural"~"^(peak|beach|waterfall|cave_entrance)$"]["name"]','["railway"~"^(station|subway_entrance|tram_stop|halt)$"]','["man_made"~"^(pier|lighthouse|tower)$"]["name"]']
def ask(q):
    for k in range(6):
        u=EP[k%3]
        try:
            r=urllib.request.Request(u,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':UA}); return json.load(urllib.request.urlopen(r,timeout=240))
        except Exception as e: print(u,str(e)[:120],flush=True); time.sleep(20)
    raise SystemExit('no answer')
os.makedirs('out',exist_ok=True)
for c,bs in BOX.items():
    el=[]
    for b in bs:
        bb=','.join(map(str,b)); q='[out:json][timeout:200];('+''.join(f'nwr{s}({bb});' for s in SEL)+');out center tags;'; el+=ask(q)['elements']; time.sleep(8)
    out=[]
    for e in el:
        t=e.get('tags',{}); p=e if 'lat' in e else e.get('center'); 
        if p: out.append({'la':round(p['lat'],6),'lo':round(p['lon'],6),'t':{k:t[k] for k in t if k in('name','name:en','name:zh','amenity','tourism','shop','leisure','historic','natural','railway','station','man_made','opening_hours','cuisine','religion','fee','access','int_name','alt_name','name:zh-Hans','name:pinyin','wheelchair')}})
    json.dump(out,open(f'out/{c}.json','w'),ensure_ascii=False); print(c,len(out),flush=True)
