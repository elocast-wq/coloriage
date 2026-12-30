#!/usr/bin/env python3
"""Contrôle visuel avec WebKit, le moteur de Safari : l'accueil avec un dessin colorié, puis le mode par numéros.
Demande gir1.2-webkit2-4.1, python3-gi et xvfb. Usage : xvfb-run -a python3 outils/safari.py dossier-des-captures"""
import sys, os, threading, json, http.server, functools
import gi
gi.require_version('Gtk', '3.0'); gi.require_version('WebKit2', '4.1')
from gi.repository import Gtk, GLib, WebKit2
racine = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); sortie = sys.argv[1]
exemples = sys.argv[2] if len(sys.argv) > 2 else None   # dossier fabriqué par : node outils/tester-import.js dossier
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, p):
        return os.path.join(exemples, os.path.basename(p)) if exemples and p.startswith('/exemples/') else super().translate_path(p)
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
 ('s4-carres', '''await tape('#maison');await dodo(500);await tape('#retour');await tape('[data-rayon=carres]');await dodo(1200);return document.querySelectorAll('#cartes .carte').length;'''),
 ('s4-lettres', '''await tape('#retour');await tape('[data-rayon=lettres]');await dodo(800);await tape('[data-dessin=lettre-a]');await dodo(900);
 const p=document.querySelector('.page'),r=p.getBoundingClientRect(),P=(x,y)=>[r.left+x/1000*r.width,r.top+y/900*r.height];ev(p,'pointerdown',...P(500,150));for(let i=0;i<=40;i++)ev(p,'pointermove',...P(500-i*5,150+i*15));ev(p,'pointerup',...P(300,750));
 ev(p,'pointerdown',...P(60,300));for(let i=0;i<=40;i++)ev(p,'pointermove',...P(60+i*22,300));ev(p,'pointerup',...P(940,300));await dodo(1300);
 const k=document.querySelector('.page canvas'),d=(x,y)=>k.getContext('2d').getImageData(x/1000*k.width,y/900*k.height,1,1).data[3];return {dedans:d(400,450),dehors:d(120,300),trou:d(500,300),guide:!!document.querySelector('.demo .etoile')};'''),
 ('s4-vivant', '''await tape('#maison');await dodo(500);await tape('#retour');await tape('[data-rayon=vivants]');await dodo(800);await tape('[data-dessin=papillon]');await dodo(900);const T=['#4cc7f4','#8ed43f','#ffd21f','#ff8a1f','#ff79b4','#8f4fe0'];
 await tape('[data-outil=magique]');await tape('[data-taille="2"]');const p=document.querySelector('.page'),r=p.getBoundingClientRect(),P=(x,y)=>[r.left+x/1000*r.width,r.top+y/900*r.height],trouve=z=>{for(let y=20;y<890;y+=12)for(let x=20;x<990;x+=12){const n=(a,b)=>document.elementFromPoint(...P(x+a,y+b))?.closest('[data-z]')?.dataset.z;if([[0,0],[16,0],[-16,0],[0,16],[0,-16]].every(([a,b])=>n(a,b)==z))return P(x,y)}};
 {const e=document.elementFromPoint(...trouve(9));ev(e,'pointerdown',...trouve(9));for(let y=100,s=0;y<460;y+=26,s^=1)for(let k=0;k<=10;k++)ev(p,'pointermove',...P(s?130+k*38:510-k*38,y));ev(p,'pointerup',...P(500,455));await dodo(900);}
 await tape('[data-outil=remplir]');const n=+[...document.querySelectorAll('#feuille [data-z]')].at(-1).dataset.z;for(let z=1;z<=n;z++){if(z==9)continue;await tape('.pastille:nth-child('+(z*5%21+1)+')');await pose(...trouve(z))}
 for(let i=0;i<60&&!document.querySelector('.page.vivant');i++)await dodo(100);await dodo(700);return [document.querySelector('.page.vivant')?'vivant':'immobile',document.querySelectorAll('#feuille image').length,document.querySelector('[data-bouge=aileg]').getAttribute('transform')].join(' ')''')]
IMPORT = '''const b=t=>[...document.querySelectorAll('#parents button')].find(e=>e.textContent.includes(t)),va=async t=>{for(let i=0;i<100&&!b(t);i++)await dodo(100);b(t).click();await dodo(150)};
const fichier=async n=>{const f=new File([await(await fetch('exemples/'+n)).blob()],n);HTMLInputElement.prototype.click=function(){const d=new DataTransfer();d.items.add(f);this.files=d.files;this.dispatchEvent(new Event('change'))}};
const pret=async()=>{for(let i=0;i<100;i++){const t=document.querySelector('.message')?.textContent??'';if(/zones à colorier/.test(t))return t;await dodo(100)}return 'jamais prêt '+document.querySelector('#parents').textContent};
'''
if exemples: ETAPES = [
 ('s5-photo', IMPORT + '''await dodo(1500);const r=document.querySelector('#reglages');ev(r,'pointerdown',...c(r));await dodo(3200);ev(r,'pointerup',...c(r));for(const k of '0411'){b(k).click();await dodo(60)}
 await fichier('photo.jpg');await va('Ajouter des coloriages');return await pret();'''),
 ('s6-pdf', IMPORT + '''await va('Annuler');await fichier('feuilles.pdf');await va('Ajouter des coloriages');for(let i=0;i<100&&document.querySelectorAll('.vignettes canvas').length<3;i++)await dodo(100);return document.querySelectorAll('.vignettes canvas').length;'''),
 ('s7-page', IMPORT + '''await va('Page 3');return await pret();'''),
 ('s8-colorier', IMPORT + '''await va('Continuer');for(let i=0;i<60&&!document.querySelector('#parents input[type=text]');i++)await dodo(100);document.querySelector('#parents input[type=text]').value='Ours';await va('Créer l');await va('Terminer');await va('Retour aux dessins');await dodo(800);
 await tape('[data-rayon^=album]');await dodo(600);await tape('#cartes .carte');await dodo(900);await tape('[data-outil=remplir]');const s=document.querySelector('.page').getBoundingClientRect();for(const[i,x,y]of[[1,300,300],[4,300,560],[7,500,700],[10,760,400],[14,40,40]]){await tape('.pastille:nth-child('+i+')');await pose(s.left+x/1000*s.width,s.top+y/900*s.height)}await tape('[data-outil=magique]');await dodo(300);
 {const p=document.querySelector('.page'),P=(x,y)=>[s.left+x/1000*s.width,s.top+y/900*s.height],e=document.elementFromPoint(...P(720,560));ev(e,'pointerdown',...P(720,560));for(let i=0;i<40;i++)ev(p,'pointermove',...P(620+i*7,540+(i%2)*80));await dodo(200);ev(p,'pointerup',...P(800,600));}await dodo(1200);return [...document.querySelectorAll('#feuille [data-z]')].filter(e=>e.getAttribute('fill')!=='#fff').length;'''),
 ('s9-image', IMPORT + '''await tape('#maison');await dodo(700);await tape('#retour');await dodo(400);const r=document.querySelector('#reglages');ev(r,'pointerdown',...c(r));await dodo(3200);ev(r,'pointerup',...c(r));for(const k of '0411'){b(k).click();await dodo(60)}
 await va('Œuvres de Marius');await dodo(900);document.querySelector('.vignettes button').click();for(let i=0;i<80&&!document.querySelector('#parents img.grande');i++)await dodo(100);await dodo(500);return document.querySelector('#parents img.grande')?.naturalWidth;''')]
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
