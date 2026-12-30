#!/usr/bin/env python3
"""Contrôle visuel avec WebKit, le moteur de Safari : l'accueil avec un dessin colorié, puis le mode par numéros.
Demande gir1.2-webkit2-4.1, python3-gi et xvfb. Usage : xvfb-run -a python3 outils/safari.py dossier-des-captures"""
import sys, os, threading, json, http.server, functools
import gi
gi.require_version('Gtk', '3.0'); gi.require_version('WebKit2', '4.1')
from gi.repository import Gtk, GLib, WebKit2
racine = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); sortie = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=racine))
threading.Thread(target=srv.serve_forever, daemon=True).start()
AIDES = '''Element.prototype.setPointerCapture=()=>{};const dodo=t=>new Promise(r=>setTimeout(r,t));
const ev=(e,t,x,y)=>e.dispatchEvent(new PointerEvent(t,{pointerId:7,pointerType:'pen',pressure:.5,button:0,buttons:1,clientX:x,clientY:y,bubbles:true,cancelable:true}));
const c=e=>{const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]};
const tape=async s=>{const e=document.querySelector(s),p=c(e);ev(e,'pointerdown',...p);ev(e,'pointerup',...p);await dodo(500)};
const pose=async(x,y)=>{const e=document.elementFromPoint(x,y);ev(e,'pointerdown',x,y);ev(e,'pointerup',x,y);await dodo(60)};
'''
ETAPES = [('s0-rayons', '''await dodo(1500);return document.querySelectorAll('.rayon').length;'''),
 ('s1-accueil', '''await dodo(800);await tape('[data-rayon=coloriage]');await dodo(800);await tape('[data-dessin=pelleteuse]');await tape('[data-outil=magique]');await tape('[data-taille="2"]');await tape('.pastille:nth-child(14)');
 {const p=document.querySelector('.page'),r=p.getBoundingClientRect(),P=(x,y)=>[r.left+x/1000*r.width,r.top+y/900*r.height],e=document.elementFromPoint(...P(900,60));ev(e,'pointerdown',...P(900,60));
 for(let y=30,s=0;y<900;y+=28,s^=1)for(let k=0;k<=20;k++){ev(p,'pointermove',...P(s?k*50:1000-k*50,y));}await dodo(200);ev(p,'pointerup',...P(500,880));await dodo(1500);
 await tape('[data-outil=remplir]');await tape('.pastille:nth-child(7)');for(const q of[[105,105],[400,180],[500,500],[840,560]])await pose(...P(...q));}
 await dodo(500);await tape('#maison');await dodo(1200);
 return [...document.querySelectorAll('#cartes .carte')].map(b=>{const s=b.querySelector('svg');return [b.dataset.dessin,b.offsetWidth+'x'+b.offsetHeight,'svg '+s.clientWidth+'x'+s.clientHeight,'img '+(b.querySelector('img')?.offsetWidth)+'x'+(b.querySelector('img')?.offsetHeight)].join(' ')});'''),
 ('s2-numeros', '''await tape('#retour');await tape('[data-rayon=numeros]');await dodo(800);await tape('[data-dessin=loutre]');await dodo(1500);await tape('.pastille:nth-child(3)');await dodo(700);return document.querySelectorAll('.luit').length;'''),
 ('s3-libre', '''await tape('#maison');await dodo(500);await tape('#retour');await tape('[data-rayon=libre]');await dodo(800);await tape('[data-dessin=mer]');await tape('[data-outil=tampon]');return 1;'''),
 ('s4-carres', '''await tape('#maison');await dodo(500);await tape('#retour');await tape('[data-rayon=carres]');await dodo(1200);return document.querySelectorAll('#cartes .carte').length;''')]
w = Gtk.OffscreenWindow(); w.set_default_size(1366, 1024)
v = WebKit2.WebView(); v.set_size_request(1366, 1024); w.add(v); w.show_all()
def suite(i):
    if i == len(ETAPES): return Gtk.main_quit()
    nom, js = ETAPES[i]
    def vu(v, r):
        v.get_snapshot_finish(r).write_to_png(os.path.join(sortie, nom + '.png')); suite(i + 1)
    def fait(v, r):
        try: print(nom, v.call_async_javascript_function_finish(r).to_json(1))
        except GLib.Error as e: print('ERREUR', nom, e.message)
        v.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, vu)
    v.call_async_javascript_function(AIDES + js, -1, None, None, None, None, fait)
lance = []
def charge(v, e):
    if e == WebKit2.LoadEvent.FINISHED and not lance: lance.append(1); suite(0)
v.connect('load-changed', charge); v.load_uri(f'http://127.0.0.1:{srv.server_port}/')
GLib.timeout_add_seconds(70, lambda: (print('TROP LONG'), Gtk.main_quit())); Gtk.main()
