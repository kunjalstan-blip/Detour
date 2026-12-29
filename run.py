import sys,os,json,time,threading,http.server,functools
SITE=os.environ.get('SITE','site'); MODE=sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.webp':'image/webp','.webmanifest':'application/manifest+json','.woff2':'font/woff2'}
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8791),functools.partial(H,directory=SITE)); threading.Thread(target=srv.serve_forever,daemon=True).start()
U='http://localhost:8791/'; os.makedirs('out',exist_ok=True)
S=['load','home','menu','doors','screens','deck','catches','photos','clip','reader','pdf','film','maps','mapsoff','mapvideo','backup','sky','near','train','remind','live']
bad=[]
def say(r): print(('ok   ' if r['ok'] else 'FAIL ')+json.dumps(r,ensure_ascii=False)[:900],flush=True); r['ok'] or bad.append(r['n'])
if MODE=='ios':
    import subprocess
    ID=os.environ['ID']; Q=(sys.argv[2:] or S)+['reload','saved','end']; T={'t':time.time(),'done':False}
    def post(self):
        b=json.loads(self.rfile.read(int(self.headers.get('content-length',0))) or '{}'); T['t']=time.time(); o='ok'
        if 'next' in b: o=Q.pop(0) if Q else 'end'; T['done']=o=='end'
        else: say(b); subprocess.run(['xcrun','simctl','io',ID,'screenshot',f"out/ios-{b.get('n')}.png"],capture_output=True)
        self.send_response(200); self.end_headers(); self.wfile.write(o.encode())
    H.do_POST=post
    print(subprocess.run(['xcrun','simctl','openurl',ID,U+'?auto'],capture_output=True,text=True))
    while not T['done'] and time.time()-T['t']<330: time.sleep(3)
    subprocess.run(['xcrun','simctl','io',ID,'screenshot','out/ios-end.png']); print('BAD',bad,'finished' if T['done'] else 'STOPPED EARLY'); sys.exit()
else:
    from playwright.sync_api import sync_playwright
    p=sync_playwright().start(); dev=p.devices['iPhone 15']; dev.pop('default_browser_type',None); b=None; L=dict(**({'executable_path':'/usr/bin/google-chrome','args':['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']} if MODE=='chromium' and os.path.exists('/usr/bin/google-chrome') else {})); c=getattr(p,MODE).launch_persistent_context('/tmp/prof'+str(time.time()),**L,**dev,timezone_id='Australia/Brisbane'); d=c.new_page(); print(d.evaluate('navigator.userAgent')); d.goto(U); d.wait_for_timeout(2500)
    js=lambda n: d.evaluate('n=>window.R(n)',n); shot=lambda n: d.screenshot(path=f'out/{MODE}-{n}.png',timeout=90000); again=lambda: (d.goto(U+'?x'),d.wait_for_timeout(2500))
for n in (sys.argv[2:] or S):
    try: say(js(n))
    except Exception as e: say({'n':n,'ok':False,'v':str(e)[:500]}); again()
    try: shot(n)
    except Exception as e: print('no picture',str(e)[:100])
again(); say(js('saved'))
if MODE!='ios':
    c.set_offline(True)
    try: d.goto(U); d.wait_for_timeout(2500); r=js('screens') if False else {'n':'offline','ok':d.locator('nav.tabs').count()==1,'v':d.locator('main').inner_text()[:80]}
    except Exception as e: r={'n':'offline','ok':False,'v':str(e)[:300]}
    say(r)
print('BAD',bad)
