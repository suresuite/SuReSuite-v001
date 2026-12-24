"""Put the three clips on slides 3 to 5, full screen, starting by themselves: add_clips.py deck.pptx clips-dir"""
import json, sys
from lxml import etree
from pptx import Presentation

deck, clips = sys.argv[1:3]
P = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
prs = Presentation(deck)
for n, uc in enumerate(("uc1", "uc2", "uc3")):
    slide = prs.slides[2 + n]
    ms = int(json.load(open(f"{clips}/{uc}.json"))[-1]["to"] * 1000)
    movie = slide.shapes.add_movie(f"{clips}/{uc}.mp4", 0, 0, prs.slide_width, prs.slide_height, poster_frame_image=f"{clips}/{uc}.png", mime_type="video/mp4")
    movie.name = f"Use case {n + 1} (clip)"
    movie._element.nvPicPr.cNvPr.set("descr", f"Screen recording of use case {n + 1} on the Control Tower page")
    sid, el = movie.shape_id, slide._element
    for t in el.findall("{http://schemas.openxmlformats.org/presentationml/2006/main}timing"): el.remove(t)
    tgt = f'<p:tgtEl><p:spTgt spid="{sid}"/></p:tgtEl>'
    el.append(etree.fromstring(f'''<p:timing {P}><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>
<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst><p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst><p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="5" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="afterEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="6" dur="{ms}" fill="hold"/>{tgt}</p:cBhvr></p:cmd></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>
<p:video><p:cMediaNode vol="80000"><p:cTn id="7" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn>{tgt}</p:cMediaNode></p:video></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>'''))
prs.save(deck)
