#!/bin/bash
# quick.sh animal seq.json out.png frames...   renders 600x600 frames and tiles chosen ones
A=$1; SEQ=$2; OUT=$3; shift 3
cp /workspace/tinyzoo/art/v1/rive/$A/$A.riv /workspace/tinyzoo/rive-tools/www/q.riv
rm -rf /tmp/q-$A; (cd /workspace/tinyzoo/rive-tools && node render.js q.riv 700 700 $SEQ /tmp/q-$A >/dev/null)
python3 - "$A" "$OUT" "$@" <<'PY'
import sys
from PIL import Image
a,out=sys.argv[1],sys.argv[2]; fr=[int(x) for x in sys.argv[3:]]
ims=[Image.open(f'/tmp/q-{a}/f{f:05d}.png').convert('RGBA') for f in fr]
bb=[im.getbbox() for im in ims]; box=(min(b[0] for b in bb)-8,min(b[1] for b in bb)-8,max(b[2] for b in bb)+8,max(b[3] for b in bb)+8)
T=300; th=int(T*(box[3]-box[1])/(box[2]-box[0])); cols=min(5,len(fr)); rows=(len(fr)+cols-1)//cols
W=Image.new('RGB',(T*cols,th*rows),(60,70,90))
for i,im in enumerate(ims):
    bg=Image.new('RGBA',im.size,(60,70,90,255)); bg.alpha_composite(im)
    W.paste(bg.crop(box).convert('RGB').resize((T,th)),((i%cols)*T,(i//cols)*th))
W.save(out)
PY
