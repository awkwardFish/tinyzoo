"""Play rive/<animal>/<animal>.riv in the official Rive web runtime (@rive-app/canvas 2.55.1, headless Chrome),
capture frames, composite on the animal's scene sky with a state label, encode 390x844 + 844x390 MP4s and
a contact sheet. usage: python3 render_video.py <animal> [--square]  (http server on :8765 serving rive-tools/www)"""
import json, os, subprocess, shutil, sys
from PIL import Image, ImageDraw, ImageFont
KIT = os.path.dirname(os.path.abspath(__file__)); ART = "/workspace/tinyzoo/art/v1"; TOOLS = "/workspace/tinyzoo/rive-tools"
animal = sys.argv[1]; OUT = f"{ART}/rive/{animal}"
shutil.copy(f"{OUT}/{animal}.riv", f"{TOOLS}/www/{animal}.riv")
seqs = json.load(open(f"{KIT}/sequences.json")); seq = seqs.get(animal, seqs["default"])
json.dump(seq, open(f"/tmp/seq-{animal}.json", "w"))
font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)
small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
NICE = {"hold_in": "hold-balloon (raise)", "hold_balloon": "hold-balloon", "hold_out": "hold-balloon (let go)"}
def label_of(states, n, fps):
    labels, cur, si = [], "idle", 0
    for f in range(n):
        t = f / fps
        while si < len(states) and float(states[si][0]) <= t + 1e-6:
            body = [s for s in states[si][1] if s != "blink" and not s.startswith("face_")]
            if body: cur = body[-1]
            si += 1
        labels.append(cur)
    return labels
for tag, (W, H), sky in (("portrait", (390, 844), "sky-portrait.jpg"), ("landscape", (844, 390), "sky-landscape.jpg")):
    S = 2
    fdir = f"/tmp/riv-{animal}-{tag}"; shutil.rmtree(fdir, ignore_errors=True)
    subprocess.run(["node", f"{TOOLS}/render.js", f"{animal}.riv", str(W * S), str(H * S), f"/tmp/seq-{animal}.json", fdir],
                   check=True, cwd=TOOLS, stdout=subprocess.DEVNULL)
    states = json.load(open(f"{fdir}/states.json"))
    bg = Image.open(f"{ART}/scenes/{animal}/{sky}").convert("RGBA").resize((W * S, H * S), Image.LANCZOS)
    n = len([f for f in os.listdir(fdir) if f.endswith(".png")])
    labels = label_of(states, n, seq["fps"])
    greet_name = json.load(open(f"{OUT}/{animal}.spec.json"))["state_machine"].get("greet_label")
    odir = f"{fdir}-c"; shutil.rmtree(odir, ignore_errors=True); os.makedirs(odir)
    for f in range(n):
        t = f / seq["fps"]
        im = bg.copy(); im.alpha_composite(Image.open(f"{fdir}/f{f:05d}.png").convert("RGBA"))
        im = im.resize((W, H), Image.LANCZOS); d = ImageDraw.Draw(im)
        lab = labels[f]; lab = NICE.get(lab, lab)
        if lab == "greet" and greet_name: lab = f"greet: {greet_name}"
        tw = d.textlength(lab, font=font)
        d.rounded_rectangle((W / 2 - tw / 2 - 16, 18, W / 2 + tw / 2 + 16, 64), 22, fill=(255, 255, 255, 215))
        d.text((W / 2 - tw / 2, 24), lab, font=font, fill=(90, 60, 30))
        d.text((10, H - 28), f"Rive runtime  {t:4.1f}s", font=small, fill=(255, 255, 255))
        im.convert("RGB").save(f"{odir}/f{f:05d}.png")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(seq["fps"]), "-i", f"{odir}/f%05d.png", "-c:v", "libx264",
                    "-pix_fmt", "yuv420p", "-crf", "17", "-movflags", "+faststart", f"{OUT}/{animal}-sample-{tag}-{W}x{H}.mp4"], check=True)
    json.dump(labels, open(f"{fdir}/labels.json", "w"))
    print(tag, n, "frames")
