# Turns an OpenStreetMap export into the small files in public/near. Usage: python3 scripts/near.py <folder with city.json files>
# Map data (c) OpenStreetMap contributors, ODbL.
import json,sys,math,re
src=sys.argv[1]; day='2026-12-31'
def cat(t):
    a,to,s,l,r,h,n,m=(t.get(k,'') for k in('amenity','tourism','shop','leisure','railway','historic','natural','man_made'))
    if a=='cafe' or s=='coffee': return 'coffee'
    if a in('restaurant','fast_food','food_court'): return 'eat'
    if a=='ice_cream' or s in('bakery','pastry'): return 'sweet'
    if a in('bar','pub','biergarten'): return 'drink'
    if a=='toilets': return 'wc'
    if a=='pharmacy': return 'help'
    if a=='ferry_terminal': return 'ferry'
    if r in('station','halt','subway_entrance','tram_stop'): return 'metro'
    if to=='viewpoint': return 'view'
    if to in('attraction','museum','gallery','theme_park','zoo','aquarium') or a in('theatre','arts_centre'): return 'see'
    if a=='marketplace' or s in('mall','department_store'): return 'market'
    if n in('beach','waterfall','cave_entrance'): return 'water'
    if a=='place_of_worship': return 'temple'
    if s=='tea': return 'tea'
    if s=='books' or a=='library': return 'books'
    if s in('convenience','supermarket'): return 'shop'
    if l in('park','garden','nature_reserve'): return 'green'
    if h in('building','castle','monument','ruins','archaeological_site','city_gate','fort','house','ship','manor','lighthouse') or m in('lighthouse','pier'): return 'see'
    if to=='artwork' or a=='fountain': return 'art'
    if n=='peak': return ''
    return ''
def d(a,b): return math.hypot((a[0]-b[0])*111200,(a[1]-b[1])*111200*math.cos(math.radians(a[0])))
K=['coffee','eat','sweet','drink','see','view','temple','green','market','water','tea','books','art','metro','ferry','wc','help','shop']
for c in ['brisbane','sydney','kunming','dali','banna','chengdu']:
    out=[]; cn=c not in('sydney','brisbane'); E=json.load(open(f'{src}/{c}.json')); seen={}
    st=[((e['la'],e['lo']),e['t'].get('name:en') or e['t'].get('name'),e['t'].get('name')) for e in E if e['t'].get('railway') in('station','halt') and e['t'].get('name')]
    for e in E:
        t=e['t']; k=cat(t)
        if not k or t.get('access') in('private','no','customers','permit') : continue
        nm=t.get('name',''); en=t.get('name:en') or t.get('int_name') or ('' if re.search('[\u4e00-\u9fff]',nm) else nm)
        if k=='metro' and t.get('railway') in('subway_entrance','tram_stop'):
            if t['railway']=='tram_stop' or not st: continue
            q=min(st,key=lambda s:d(s[0],(e['la'],e['lo']))); 
            if d(q[0],(e['la'],e['lo']))>420: continue
            ref=t.get('name','') ; en=q[1]; nm=q[2]
        if k=='wc': nm=en=''
        elif (not nm and not en) or nm=='SYD': continue
        en=re.sub(r'\s+',' ',re.sub(r'\s*[(（].*$','',en) or en).strip(); nm=(re.sub(r'\s*[(（].*$','',nm) or nm).strip()[:26]
        if len(en)>44: en=en[:44].rsplit(' ',1)[0]
        key=(k,en or nm); p=(e['la'],e['lo'])
        if any(d(p,x)<(25 if k in('wc','metro') else 70) for x in seen.get(key,[])): continue
        seen.setdefault(key,[]).append(p)
        q=(t.get('cuisine') or '').split(';')[0].replace('_',' ')[:18]; h=(t.get('opening_hours') or '')[:110]
        if k=='temple': q={'christian':'church','muslim':'mosque','jewish':'synagogue'}.get(t.get('religion',''),'')
        if t.get('amenity')=='theatre': q='theatre'
        if k=='see' and t.get('tourism') in('museum','gallery','zoo','aquarium','theme_park'): q=t['tourism'].replace('_',' ')
        row=[round(e['la']*1e5),round(e['lo']*1e5),K.index(k),en or nm]; extra=[nm if cn and en and re.search('[\u4e00-\u9fff]',nm) and nm!=en else '',h,'' if q in('chinese','regional') else q]
        while extra and not extra[-1]: extra.pop()
        out.append(row+extra)
    out.sort(); s=json.dumps({'at':day,'k':K,'p':out},ensure_ascii=False,separators=(',',':')); open(f'public/near/{c}.json','w').write(s); print(c,len(out),len(s.encode())//1024,'KB')
