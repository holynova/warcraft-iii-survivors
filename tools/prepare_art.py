"""Rebuild the local art from Blizzard's classic strategy guide and RoC manual.
Run: uv run --with pillow --with numpy --with pymupdf python tools/prepare_art.py CACHE_DIR
The cache must contain the original Warcraft III Manual.pdf saved as manual.pdf.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json, math, sys, urllib.request
import pymupdf
import numpy as np
from PIL import Image, ImageOps, ImageFilter, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets"
CACHE = Path(sys.argv[1])
CACHE.mkdir(exist_ok=True, parents=True)
GUIDE = "https://classic.battle.net/war3/images/"
MANUAL = "https://ftp.blizzard.com/pub/misc/Warcraft%20III%20Manual.pdf"
# The spell atlas is rebuilt separately from original game models.
ledger_file = OUT / "sources.json"
previous = json.loads(ledger_file.read_text()) if ledger_file.is_file() else {}
roster_only = "--roster-only" in sys.argv[2:]
atlas_file = ROOT / "src" / "atlas.js"
ledger = dict(previous) if roster_only else {k: v for k, v in previous.items() if k == "classic-spells.webp"}
atlas = json.loads(atlas_file.read_text().removeprefix("export const atlas = ").strip().removesuffix(";")) if roster_only else {}

def record(name, url, operation):
    ledger[name] = {"source": url, "processing": operation}

def original(path):
    dest = CACHE / path.replace("/", "_")
    if not dest.exists():
        with urllib.request.urlopen(GUIDE + path, timeout=25) as response:
            dest.write_bytes(response.read())
    return Image.open(dest)

def cut(im):
    # All guide unit renders have a black matte. Preserve interior black contours.
    im = im.convert("RGB")
    rgb = np.asarray(im).astype(float)
    v = rgb.max(axis=2)
    matte = Image.fromarray(((v < 22)*255).astype("uint8"))
    padded = ImageOps.expand(matte, 1, fill=255)
    ImageDraw.floodfill(padded, (0, 0), 128)
    exterior = np.asarray(padded)[1:-1,1:-1] == 128
    solid = Image.fromarray((~exterior * 255).astype("uint8")).filter(ImageFilter.MinFilter(3))
    edge = np.asarray(solid) == 0
    alpha = np.where(exterior, 0, np.where(edge, np.minimum(1,v/80),1.0))
    # Restore translucent team-colour glows against the new battlefield.
    lo=rgb.min(axis=2)
    chromatic=(v-lo>28)&(lo<v*.26)
    alpha=np.where(chromatic,np.minimum(alpha,.12+.88*v/255),alpha)
    color = np.clip(rgb / np.maximum(.01,alpha[...,None]),0,255).astype("uint8")
    return Image.fromarray(np.dstack((color,(alpha*255).astype("uint8"))))

units = {"human":["paladin"],"orc":["farseer"],"nightelf":["priestess"],"undead":["ghoul","skeleton","cryptfiend","necromancer","abomination","lich","deathknight","dreadlord"]}
spells = {"human":["holybolt","devotion","divineshield","blizzard","thunderclap","brilliance"],"orc":["chainlightning","earthquake","feralspirit"],"nightelf":["searingarrows","trueshot","starfall"]}
props = {"farm":"human/buildings/farm.jpg","tower":"human/buildings/guardtower.jpg","ancient":"nightelf/buildings/ancientprotector.gif","fountain":"neutral/buildings/fountainhealth.gif","waygate":"neutral/buildings/waygate.gif"}
jobs = []
for race,names in units.items():
    for key in names:
        jobs.append((key, race+"/units/animations/"+key+".gif", "unit"))
        if key in ["paladin","farseer","priestess","lich","dreadlord","deathknight"]:
            jobs.append((key+"-icon",race+"/units/portraits/"+key+".gif","icon"))
for race,names in spells.items():
    jobs.extend((key,race+"/spells/"+key+".gif","icon") for key in names)
jobs.extend((k,v,"prop") for k,v in props.items())
extra = json.loads((ROOT / "tools" / "roster-art.json").read_text())
if roster_only:
    jobs = []
for key, path in extra.items():
    animated = "/animations/" in path or key == "doomguard"
    jobs.append((key, path, "unit" if animated else "icon"))

def prepare(job):
    key,path,kind=job
    im=original(path)
    if kind == "unit":
        count = min(12,im.n_frames)
        frames=[]
        for i in range(count):
            im.seek(i*im.n_frames//count)
            frames.append(cut(im))
        boxes=[f.getbbox() for f in frames if f.getbbox()]
        bbox=(min(b[0] for b in boxes),min(b[1] for b in boxes),max(b[2] for b in boxes),max(b[3] for b in boxes))
        frames=[f.crop(bbox) for f in frames]
        w,h=frames[0].size
        sheet=Image.new("RGBA",(w*count,h))
        for i,f in enumerate(frames):sheet.paste(f,(i*w,0))
        atlas[key]={"w":w,"h":h,"frames":count}
        sheet.save(OUT/(key+".webp"),quality=91,method=5)
    elif kind == "prop":
        asset=cut(im)
        asset.crop(asset.getbbox()).save(OUT/(key+".webp"),quality=93)
    else:
        im.seek(0);im.convert("RGB").save(OUT/(key+".webp"),quality=95)
    record(key+".webp",GUIDE+path,{"unit":"取样、黑底去背、排帧","prop":"去背、裁切","icon":"首帧转码"}[kind])

with ThreadPoolExecutor(8) as pool: list(pool.map(prepare,jobs))

def write_indexes():
    atlas_file.write_text("export const atlas = "+json.dumps(dict(sorted(atlas.items())),indent=2)+";\n")
    ledger_file.write_text(json.dumps(dict(sorted(ledger.items())),ensure_ascii=False,indent=2)+"\n")

if roster_only:
    write_indexes()
    sys.exit()

doc=pymupdf.open(CACHE/"manual.pdf")
from io import BytesIO
for key,page in {"arthas":2,"thrall":9,"sentinel":24,"alliance":8,"lordaeron":33,"kalimdor":37,"northrend":36}.items():
    refs=doc[page-1].get_images()
    ref=max(refs,key=lambda r:r[2]*r[3])[0]
    im=Image.open(BytesIO(doc.extract_image(ref)["image"])).convert("RGB")
    if key=="alliance":
        im=cut(im); im=im.crop(im.getbbox()); im.thumbnail((100,110))
    im.save(OUT/(key+".webp"),quality=96)
    record(key+".webp",MANUAL,"PDF 第 %s 页内嵌原画转码"%page)

# Trace visible evergreen silhouettes from original in-game screenshots.
tree_sources = [
    ("autumn-tree","human/screens/ss002.jpg",[(68,194),(78,201),(82,214),(91,220),(98,231),(111,235),(106,243),(114,247),(115,257),(122,261),(125,272),(145,284),(137,287),(143,295),(130,298),(142,315),(133,319),(118,307),(103,303),(92,296),(79,297),(67,286),(59,280),(54,279),(57,268),(46,268),(53,258),(43,258),(51,249),(45,248),(53,236),(48,232),(54,223),(50,222),(60,205)]),
    ("snow-tree","human/screens/ss010.jpg",[(617,72),(625,78),(631,89),(634,95),(628,99),(635,102),(634,106),(640,112),(636,116),(641,124),(637,124),(640,131),(631,136),(623,139),(618,149),(613,151),(609,148),(612,141),(600,144),(597,140),(590,141),(593,137),(583,137),(588,129),(579,131),(584,122),(579,121),(589,112),(586,110),(595,100),(592,100),(601,91),(599,89),(607,82),(610,76)])
]
for key,source,points in tree_sources:
    base=original(source).convert("RGBA")
    mask=Image.new("L",base.size); ImageDraw.Draw(mask).polygon(points,fill=255)
    base.putalpha(mask.filter(ImageFilter.GaussianBlur(.65)));base=base.crop(base.getbbox())
    base.save(OUT/(key+".webp"),quality=93)
    record(key+".webp",GUIDE+source,"沿树冠轮廓裁取原版场景中的树木")
    if key=="autumn-tree":
        rgba=np.array(base); lum=np.asarray(base.convert("L")).astype(float)
        rgba[:,:,:3]=np.clip(lum[:,:,None]*[.72,1.22,.70],0,255).astype("uint8")
        Image.fromarray(rgba).save(OUT/"forest-tree.webp",quality=93)
        record("forest-tree.webp",GUIDE+source,"原版树木剪影调为林地色")
# Separate a summer tree from the forest and a granite boulder from a mine.
for key,source,points in [
    ("forest-tree","human/screens/ss003.jpg",[(18,59),(24,64),(31,68),(31,73),(39,80),(38,87),(50,97),(43,101),(35,100),(40,117),(46,121),(54,118),(62,127),(54,131),(44,132),(38,124),(28,126),(24,122),(17,122),(14,117),(10,118),(12,112),(7,112),(13,103),(17,95),(8,97),(10,91),(4,93),(7,84),(3,86),(7,77),(10,72),(11,66)]),
    ("stone","human/screens/ss005.jpg",[(439,297),(449,294),(457,300),(466,303),(474,301),(486,302),(494,305),(501,310),(508,318),(519,332),(524,342),(520,351),(507,354),(499,350),(482,353),(472,348),(461,350),(450,344),(442,347),(433,343),(426,336),(430,327),(433,320),(433,308)])
]:
    full=original(source).convert("RGBA")
    points=[(round(x*full.width/640),round(y*full.height/480)) for x,y in points]
    mask=Image.new("L",full.size);ImageDraw.Draw(mask).polygon(points,fill=255)
    full.putalpha(mask.filter(ImageFilter.GaussianBlur(.65)));full.crop(full.getbbox()).save(OUT/(key+".webp"),quality=92)
    record(key+".webp",GUIDE+source,"沿轮廓裁取原版场景物件")
# Blend original battlefield turf with hand-laid paths. Mirror the crop at tile joints.
source="human/screens/ss008.jpg"
W,H=1600,1200
Y,X=np.mgrid[:H,:W]
def noise(rng,w,h):
    return np.asarray(Image.fromarray(rng.integers(0,255,(h,w),dtype="uint8")).resize((W,H), Image.Resampling.BICUBIC)).astype(float)/255
for i,key in enumerate(["march","grove","frost"]):
    rng=np.random.default_rng(100+i)
    n=noise(rng,18,15); small=noise(rng,105,81); fine=rng.normal(0,5,(H,W))
    surfaces=[(source,(110,255,238,383)),("human/screens/ss005.jpg",(378,159,468,249)),("human/screens/ss010.jpg",(205,51,231,74))]
    surface,box=surfaces[i]
    turf=original(surface).convert("RGB")
    if i==1:turf=turf.resize((640,480),Image.Resampling.LANCZOS)
    sample=np.asarray(turf.crop(box)).mean(axis=2)
    smooth=np.asarray(Image.fromarray(sample.astype("uint8")).filter(ImageFilter.GaussianBlur(4)))
    sample=(sample-smooth)*.85+(sample-sample.mean())*.15;sh,sw=sample.shape
    # Warp the grass coordinates to avoid the reflective, grid-like seams of a mirrored tile.
    u=(X+52*n+27*small).astype(int);v=(Y+42*noise(rng,16,14)).astype(int)
    def mirror_index(a,size):
        return np.abs((a%(2*(size-1)))-(size-1))
    a=sample[mirror_index(v,sh),mirror_index(u,sw)]
    b=sample[mirror_index((u*.74+v*.31).astype(int),sh),mirror_index((v*.86-u*.28).astype(int),sw)]
    grass_level=a*.72+b*.28
    greens=[[68,79,40],[44,72,51],[164,183,194]][i]
    ground=np.asarray(greens)[None,None,:]+((grass_level-grass_level.mean())*.91+(n-.5)*37+(small-.5)*13)[...,None]
    center=H*.52+np.sin(X/230+i*.9)*70+(X-W/2)*(.13-i*.085)
    road=np.abs(Y-center)
    fork=np.abs(X-(780+150*np.sin(Y/280+i))) * .89
    width=43+10*np.sin(X/300)+n*18
    alpha=np.clip((width-np.minimum(road,fork)+(small-.5)*28+(n-.5)*33)/23,0,1)
    color=np.asarray([[119,99,67],[102,98,67],[113,123,123]][i])
    dirt=color+((grass_level-grass_level.mean())*.72+(n-.5)*26+fine*1.4+(small-.5)*13)[...,None]
    field=(ground*(1-alpha[...,None])+dirt*alpha[...,None]).clip(0,255).astype("uint8")
    img=Image.fromarray(field); draw=ImageDraw.Draw(img,"RGBA")
    for _ in range(6600):
        x=int(rng.integers(W));y=int(rng.integers(H));size=int(rng.integers(1,4))
        if alpha[y,x]>.55:
            draw.ellipse((x,y,x+size*1.8,y+size),fill=(36,31,24,50));draw.line((x,y,x+size,y),fill=(222,210,169,50))
        elif rng.random()<.55:
            draw.line((x-1,y-2,x,y,x+size,y-size*1.5),fill=(192,193,126,40))
    # Ground detail from real dirt paths: sparse original fissures, pebbles and turf.
    path_source="human/screens/ss003.jpg"
    detail=original(path_source).convert("RGB").resize((640,480))
    for j in range(145):
        x,y=int(rng.integers(20,W-55)),int(rng.integers(20,H-42))
        if alpha[y,x]<.5:continue
        sx,sy=[(313,73),(510,63),(248,100),(354,171)][j%4]
        patch=detail.crop((sx,sy,sx+51,sy+30))
        if i==2:patch=ImageOps.colorize(ImageOps.grayscale(patch),"#4b5353","#d4dfd9")
        elif i==1:patch=ImageOps.colorize(ImageOps.grayscale(patch),"#393b28","#babb88")
        mask=Image.new("L",patch.size);md=ImageDraw.Draw(mask);md.ellipse((3,3,48,27),fill=180)
        img.paste(patch,(x,y),mask.filter(ImageFilter.GaussianBlur(4)))
    draw=ImageDraw.Draw(img,"RGBA")
    for ring,count,rx,ry in [(0,26,76,47),(1,37,103,62)]:
        for j in range(count):
            if rng.random()<(.12 if ring==0 else .49):continue
            a=(j+.18)*math.tau/count;off=rng.uniform(-1.4,1.4)
            corners=[(int(800+(rx+r+off)*math.cos(a+d)),int(556+(ry+r*.62+off)*math.sin(a+d))) for r,d in [(-6,-2.8/count),(6,-2.6/count),(7,2.6/count),(-5,2.8/count)]]
            tone=int(rng.integers(72,112));draw.polygon(corners,fill=(tone+17,tone+16,tone+4,194),outline=(49,49,38,192))
            draw.line(corners[:2],fill=(188,185,153,139),width=1)
    img.save(OUT/(key+".webp"),quality=85,method=6)
    record(key+".webp",GUIDE+source,"原版战场草地取样；重新绘制道路、地表地形和配色");ledger[key+".webp"]["detailSource"]=GUIDE+path_source;ledger[key+".webp"]["terrainSample"]=GUIDE+surface
write_indexes()
