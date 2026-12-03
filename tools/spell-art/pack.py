"""Pack the captured animations into one padded, offline WebP atlas."""
from pathlib import Path
from io import BytesIO
import base64, json, sys
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
frames = json.loads(Path(sys.argv[1]).read_text())
archive = json.loads(Path(__file__).with_name('models.json').read_text())
models = archive['models']
assert set(frames) == set(models)
# Maximum on-screen dimensions. Keep skill feedback legible around a 79-pixel hero.
display = {'holy':148,'chain':37,'arrow':51,'arrow-hit':37,'lightning':144,'storm':143,'clap':175,
           'stars':151,'armor':69,'aura':84,'nova':140,'swarm':62}
density, pad = 1.25, 2
layout, tiles = {}, []
for key,data in frames.items():
    source = Image.open(BytesIO(base64.b64decode(data['png'].split(',')[1]))).convert('RGBA')
    n = data['count']
    if key.startswith('selection-'):
        color = (198, 240, 139) if key == 'selection-friendly' else (238, 141, 116)
        tint = Image.new('RGBA', source.size, color)
        tint.putalpha(source.getchannel('A'))
        cells = [tint]
        origin = [source.width/2, source.height/2]
    elif n == 1:
        # The original lightning beam is rendered additively on black in WC3.
        pixels = []
        for r,g,b,_ in source.get_flattened_data():
            a = max(r,g,b)
            pixels.append((round(r*255/a),round(g*255/a),round(b*255/a),a) if a else (0,0,0,0))
        source.putdata(pixels)
        cells = [source]
        origin = [0,source.height/2]
    else:
        size,columns = data['size'],data['columns']
        cells = [source.crop(((i%columns)*size,(i//columns)*size,(i%columns+1)*size,(i//columns+1)*size)) for i in range(n)]
        origin = data['origin']
    boxes = [f.getchannel('A').point(lambda v:255 if v>7 else 0).getbbox() for f in cells]
    visible = [box for box in boxes if box]
    if not visible: raise ValueError('Empty animation: '+key)
    x0,y0,x1,y1 = min(b[0] for b in visible),min(b[1] for b in visible),max(b[2] for b in visible),max(b[3] for b in visible)
    scale = data.get('width', display.get(key, 64 if key.startswith('selection-') else 144))*density/max(x1-x0,y1-y0)
    w,h = max(1,round((x1-x0)*scale)),max(1,round((y1-y0)*scale))
    anchor = [round((origin[0]-x0)*w/(x1-x0),1),round((origin[1]-y0)*h/(y1-y0),1)]
    if key == 'arrow': anchor[0] = round(w*.91,1)
    layout[key] = dict(w=w,h=h,anchor=anchor,cells=[])
    for cell in cells:
        frame=cell.crop((x0,y0,x1,y1)).resize((w,h),Image.Resampling.LANCZOS)
        tiles.append((key,frame))
# Equal-height frames stay adjacent. Padding prevents neighbouring frames bleeding at fractional zoom.
tiles.sort(key=lambda tile:-tile[1].height)
def arrange(width):
    x,y,row_height=0,0,0
    positions=[]
    for _,tile in tiles:
        w,h=tile.width+2*pad,tile.height+2*pad
        if x+w>width:
            x,y,row_height=0,y+row_height,0
        positions.append((x+pad,y+pad))
        x+=w
        row_height=max(row_height,h)
    return width,y+row_height,positions
options=[arrange(w) for w in range(2048,4097,64)]
w,h,positions=min(options,key=lambda o:(max(o[:2])>4096,o[0]*o[1],max(o[:2])))
out=Image.new('RGBA',(w,h))
for (key,frame),(x,y) in zip(tiles,positions):
    out.paste(frame,(x,y))
    layout[key]['cells'].append([x,y])
out.save(ROOT/'assets/classic-spells.webp',quality=90,alpha_quality=100,method=6)
atlas=dict(scale=density,regions=layout)
(ROOT/'src/spell-atlas.json').write_text(json.dumps(atlas,separators=(',',':'))+'\n')
print('Atlas',out.size,'with',len(tiles),'frames')

ledger_file=ROOT/'assets/sources.json'
ledger=json.loads(ledger_file.read_text()) if ledger_file.is_file() else {}
ledger['classic-spells.webp']={
    'source':archive['source'],
    'processing':'按经典版技能配置读取 MDX、BLP 和动画序列，固定视角渲染为透明帧图。闪电使用 LightningData.slk 对应条目的原版贴图。',
    'modelPaths':'../tools/spell-art/models.json'
}
ledger_file.write_text(json.dumps(dict(sorted(ledger.items())),ensure_ascii=False,indent=2)+'\n')
