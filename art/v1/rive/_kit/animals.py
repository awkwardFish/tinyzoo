"""Per-animal rig + animation configs. usage: python3 animals.py <animal>  -> rive/<animal>/<animal>.riv + spec"""
import sys, os, json, math
import numpy as np
from PIL import Image
sys.path.insert(0, "/workspace/tinyzoo/art/v1/tools")
from rivkit import Rig, breathe, hops, squash, blink, ART

STD_INPUTS = [("tap", "trigger"), ("happy", "trigger"), ("greet", "trigger")]
def std_transitions(greet_anim_state="greet"):
    return [dict({"from": "any", "to": "tap", "cond": [("trig", "tap")], "dur": 90}),
            dict({"from": "any", "to": "happy", "cond": [("trig", "happy")], "dur": 150}),
            dict({"from": "any", "to": greet_anim_state, "cond": [("trig", "greet")], "dur": 150}),
            dict({"from": "happy", "to": "idle", "exit": True, "dur": 250}),
            dict({"from": greet_anim_state, "to": "idle", "exit": True, "dur": 250}),
            dict({"from": "tap", "to": "idle", "exit": True, "dur": 200})]

def std_face(r, mouth="mouth", greet_face="happy", tap_face="open", greet="greet"):
    """face-layer animations (hard swaps) matching body anims idle/happy/greet/tap"""
    g = mouth
    fa = {}
    for st, which in (("idle", "neutral"), ("happy", "happy"), (greet, greet_face), ("tap", tap_face)):
        a = r.anim(f"face_{st}", r.D[st]["dur"], r.D[st]["loop"])
        if isinstance(which, list): r.face(a, g, None, [(f, f"{g}_{w}") for f, w in which])
        else: r.face(a, g, f"{g}_{which}")
        fa[st] = a
    return fa

# ------------------------------------------------------------------------------------------------
def monkey():
    from assemble import bake
    a = "monkey"
    # gripping right arm (new art), baked like arm_r (scale, -8 deg rest rotation), placed by its shoulder ball
    src = np.asarray(Image.open(f"{ART}/work/monkey/k-arm_r_grip.png").convert("RGBA")).astype(np.float32)
    S, ROT = 0.36, -8
    img, c = bake(src, S, ROT, False)
    h, w = src.shape[:2]
    th = math.radians(ROT); Rm = np.array([[math.cos(th), math.sin(th)], [-math.sin(th), math.cos(th)]]) * S
    to_out = lambda p: Rm @ (np.array(p) - [w / 2, h / 2]) + c
    ball = to_out((240, 140)); fist = to_out((168, 860))
    os.makedirs(f"{ART}/animals/monkey/props", exist_ok=True)
    Image.fromarray(img.astype(np.uint8)).save(f"{ART}/animals/monkey/props/arm_r_grip.png", optimize=True)
    gh, gw = img.shape[:2]
    # balloon prop
    BAL_S = 0.70
    bsrc = Image.open(f"{ART}/work/monkey/k-balloon.png").convert("RGBA")
    bal = bsrc.resize((round(bsrc.width * BAL_S), round(bsrc.height * BAL_S)), Image.LANCZOS)
    # the balloon draws in front of the head (string clearly visible across the ear); the string's last
    # 58 px are removed so it disappears into the fist instead of crossing it
    ba = np.asarray(bal).copy(); cut = int(886 * BAL_S - 58)
    ba[cut:, :, 3] = 0; ba[cut - 6:cut, :, 3] = (ba[cut - 6:cut, :, 3] * np.linspace(1, 0, 6)[:, None]).astype(np.uint8)
    bal = Image.fromarray(ba)
    bal.save(f"{ART}/animals/monkey/props/balloon.png", optimize=True)
    anchor = (176 * BAL_S, 886 * BAL_S)
    P = json.load(open(f"{ART}/animals/monkey/parts.json")); parts = {p["name"]: p for p in P["parts"]}
    armr = tuple(parts["arm_r"]["pivot"])
    hand = (armr[0] + fist[0] - ball[0], armr[1] + fist[1] - ball[1])
    cfg = dict(animal=a, pad=(175, 280, 175, 0), seat=(480.0, 990.0),
               pivots={"torso": (492.5, 950.0)},
               extra_nodes=[("hand_r", "arm_r", hand), ("balloon", "hand_r", hand)],
               extra_images=[
                   dict(name="arm_r_grip", path=f"{ART}/animals/monkey/props/arm_r_grip.png", z=31.2, parent="arm_r",
                        xy=(gw / 2 - ball[0], gh / 2 - ball[1]), op=0.0),
                   dict(name="balloon_img", path=f"{ART}/animals/monkey/props/balloon.png", z=45, parent="balloon",
                        xy=(bal.width / 2 - anchor[0], bal.height / 2 - anchor[1]))],
               extra_groups={"hand": ["img:arm_r", "img:arm_r_grip"]},
               rest_override={("img:arm_r_grip", "op"): 0, ("balloon", "op"): 0},
               node_rest={"balloon": {"op": 0.0}})
    r = Rig(cfg)
    # idle
    I = r.anim("idle", 180, 1); breathe(r, I, 180)
    r.track(I, "head", "rot", [(0, -1.2, "io"), (90, 1.2, "io"), (180, -1.2, "io")])
    r.track(I, "tail", "rot", [(0, -6, "io"), (90, 7, "io"), (180, -6, "io")])
    r.track(I, "arm_l", "rot", [(0, 0, "io"), (90, 1.5, "io"), (180, 0, "io")])
    r.track(I, "arm_r", "rot", [(0, 0, "io"), (90, -1.5, "io"), (180, 0, "io")])
    # happy
    Hh = r.anim("happy", 84); hops(r, Hh)
    r.track(Hh, "arm_l", "rot", [(0, 0, "io"), (12, 22, "io"), (24, 4, "io"), (36, 18, "io"), (52, 0, "io"), (84, 0, "io")])
    r.track(Hh, "arm_r", "rot", [(0, 0, "io"), (12, -22, "io"), (24, -4, "io"), (36, -18, "io"), (52, 0, "io"), (84, 0, "io")])
    r.track(Hh, "tail", "rot", [(0, -6, "io"), (20, 14, "io"), (50, -8, "io"), (84, -6, "io")])
    r.track(Hh, "head", "rot", [(0, -1.2, "io"), (24, 4, "io"), (60, -3, "io"), (84, -1.2, "io")])
    r.track(Hh, "head", "y", [(0, 0, "io"), (24, 5, "o"), (34, -3, "io"), (56, 0, "io"), (84, 0, "io")])
    # wave (greet): arm well above the shoulder, beside the head
    G = r.anim("wave", 132)
    r.track(G, "arm_l", "rot", [(0, 0, "io"), (24, 132, "io"), (38, 112, "io"), (52, 138, "io"), (66, 112, "io"),
                                (80, 138, "io"), (94, 120, "io"), (132, 0, "io")])
    r.track(G, "head", "rot", [(0, -1.2, "io"), (24, -6, "io"), (100, -6, "io"), (132, -1.2, "io")])
    r.track(G, "head", "x", [(0, 0, "io"), (24, 10, "io"), (100, 10, "io"), (132, 0, "io")])
    r.track(G, "tail", "rot", [(0, -6, "io"), (60, 8, "io"), (132, -6, "io")])
    breathe(r, G, 132, 0.6)
    # tap
    T = r.anim("tap", 42); squash(r, T)
    r.track(T, "head", "rot", [(0, -1.2, "io"), (8, -6, "io"), (20, 4, "io"), (32, -1.5, "io"), (42, -1.2, "io")])
    r.track(T, "arm_l", "rot", [(0, 0, "io"), (8, 10, "io"), (24, 0, "io"), (42, 0, "io")])
    r.track(T, "arm_r", "rot", [(0, 0, "io"), (8, -10, "io"), (24, 0, "io"), (42, 0, "io")])
    r.track(T, "tail", "rot", [(0, -6, "io"), (10, 12, "io"), (30, -6, "io"), (42, -6, "io")])
    # balloon: arm reaches up and out, balloon leans away from the head so the string is in the clear
    UP, LEAN = -138.0, 44.0
    def arm_bal(an, keys, extra):
        r.track(an, "arm_r", "rot", keys)
        r.track(an, "balloon", "rot", [(f, -v + extra.get(f, 0), e) for f, v, e in keys])
    HI = r.anim("hold_in", 36)
    arm_bal(HI, [(0, 0, "io"), (24, UP - 6, "io"), (36, UP, "io")], {0: 0, 24: LEAN + 3, 36: LEAN})
    r.track(HI, "balloon", "op", [(0, 0, "l"), (6, 1, "h"), (36, 1, "h")])
    r.track(HI, "balloon", "sx", [(0, 0.2, "o"), (18, 1.08, "io"), (30, 1.0, "io"), (36, 1, "io")])
    r.track(HI, "balloon", "sy", [(0, 0.2, "o"), (18, 1.08, "io"), (30, 1.0, "io"), (36, 1, "io")])
    r.track(HI, "head", "rot", [(0, -1.2, "io"), (36, -3, "io")])
    r.track(HI, "tail", "rot", [(0, -6, "io"), (36, -6, "io")])
    HB = r.anim("hold_balloon", 180, 1)
    arm_bal(HB, [(0, UP, "io"), (90, UP + 4, "io"), (180, UP, "io")], {0: LEAN, 90: LEAN - 8, 180: LEAN})
    r.track(HB, "balloon", "op", [(0, 1, "h"), (180, 1, "h")])
    r.track(HB, "balloon", "y", [(0, 0, "io"), (60, -10, "io"), (120, 4, "io"), (180, 0, "io")])
    r.track(HB, "head", "rot", [(0, -3, "io"), (90, -4.5, "io"), (180, -3, "io")])
    r.track(HB, "tail", "rot", [(0, -6, "io"), (90, 7, "io"), (180, -6, "io")])
    breathe(r, HB, 180)
    HO = r.anim("hold_out", 54)
    r.track(HO, "arm_r", "rot", [(0, UP, "io"), (14, UP - 8, "io"), (54, 0, "io")])
    r.track(HO, "balloon", "rot", [(0, -UP + LEAN, "io"), (14, -UP + 8 + LEAN + 6, "io"), (54, 0, "io")])
    r.track(HO, "balloon", "y", [(0, 0, "i"), (24, -260, "i"), (54, -260, "h")])
    r.track(HO, "balloon", "op", [(0, 1, "h"), (8, 1, "l"), (22, 0, "h"), (54, 0, "h")])
    r.track(HO, "head", "rot", [(0, -3, "io"), (20, 4, "io"), (54, -1.2, "io")])
    r.track(HO, "tail", "rot", [(0, -6, "io"), (54, -6, "io")])
    blink(r)
    # face layer
    fa = {}
    for st, mouth, hnd in (("idle", "neutral", "arm_r"), ("happy", "happy", "arm_r"), ("greet", "happy", "arm_r"),
                            ("tap", "open", "arm_r"), ("hold_in", "happy", "arm_r_grip"),
                            ("hold_balloon", "happy", "arm_r_grip"), ("hold_out", "open", None)):
        an = {"greet": "wave"}.get(st, st)
        f = r.anim(f"face_{st}", r.D[an]["dur"], r.D[an]["loop"])
        r.face(f, "mouth", f"mouth_{mouth}")
        if hnd: r.face(f, "hand", f"img:{hnd}")
        else: r.face(f, "hand", None, [(0, "img:arm_r_grip"), (8, "img:arm_r")])   # lets go: hand opens
        fa[st] = f
    states = [("idle", "idle"), ("happy", "happy"), ("greet", "wave"), ("tap", "tap"),
              ("hold_in", "hold_in"), ("hold_balloon", "hold_balloon"), ("hold_out", "hold_out")]
    tr = std_transitions() + [
        {"from": "idle", "to": "hold_in", "cond": [("bool", "holdBalloon", True)], "dur": 120},
        {"from": "hold_in", "to": "hold_balloon", "exit": True, "dur": 0},
        {"from": "hold_in", "to": "hold_out", "cond": [("bool", "holdBalloon", False)], "dur": 120},
        {"from": "hold_balloon", "to": "hold_out", "cond": [("bool", "holdBalloon", False)], "dur": 120},
        {"from": "hold_out", "to": "idle", "exit": True, "dur": 250}]
    res = r.build(f"{ART}/rive/{a}", states, tr, fa, STD_INPUTS + [("holdBalloon", "bool")], a, greet_label="wave")
    P.setdefault("props", {})
    P["props"]["balloon"] = {"file": "props/balloon.png", "w": bal.width, "h": bal.height,
                             "anchor_local": [round(anchor[0], 1), round(anchor[1], 1)], "held_by": "arm_r_grip (fist)",
                             "hand_canvas": [round(hand[0], 1), round(hand[1], 1)], "z": 45, "visible_at_rest": False, "note": "string end trimmed 58px so it disappears into the fist; draws above the head"}
    P["props"]["arm_r_grip"] = {"file": "props/arm_r_grip.png", "w": gw, "h": gh, "swap_for": "arm_r",
                                "pivot_local": [round(float(ball[0]), 1), round(float(ball[1]), 1)],
                                "pivot_canvas": list(armr), "z": 31, "visible_at_rest": False}
    json.dump(P, open(f"{ART}/animals/monkey/parts.json", "w"), indent=1)
    return res


# ================================================================================================
# generic animals
def ball_pivot(animal, name, frac=0.35):
    """centre of the round joint cap at the top of a part (pivot that keeps the cap silhouette stable)"""
    P = json.load(open(f"{ART}/animals/{animal}/parts.json")); p = [q for q in P["parts"] if q["name"] == name][0]
    a = np.asarray(Image.open(f"{ART}/animals/{animal}/{p['file']}"))[..., 3] > 128
    h = a.shape[0]; best = (0, 0, 0)
    for y in range(int(h * frac)):
        xs = np.where(a[y])[0]
        if len(xs) and xs.max() - xs.min() > best[0]: best = (xs.max() - xs.min(), y, (xs.max() + xs.min()) / 2)
    top = np.where(a.any(1))[0][0]
    r = best[0] / 2; cy = min(best[1], top + r)
    return (p["x"] + best[2], p["y"] + cy)

def std_build(r, a, spec):
    """spec keys: head, tail, ears [(n, amp)], arms [(n, outward_deg)], idle_extra(r, I), happy_extra, tap_extra,
       greet(r, G) + greet_len + greet_label + greet_face, mouth group, hop heights"""
    head = spec.get("head", "head")
    tail = spec.get("tail")
    I = r.anim("idle", 180, 1); breathe(r, I, 180, head=head)
    if head and r.has(head): r.track(I, head, "rot", [(0, -1.5, "io"), (90, 1.5, "io"), (180, -1.5, "io")])
    if tail: r.track(I, tail[0], "rot", [(0, -tail[1], "io"), (90, tail[1], "io"), (180, -tail[1], "io")])
    for n, amp in spec.get("ears", []):
        r.track(I, n, "rot", [(0, 0, "io"), (40, amp, "io"), (80, 0, "io"), (120, amp * 0.6, "io"), (180, 0, "io")])
    for n, out in spec.get("arms", []):
        r.track(I, n, "rot", [(0, 0, "io"), (90, out * 0.08, "io"), (180, 0, "io")])
    if spec.get("idle_extra"): spec["idle_extra"](r, I)
    Hh = r.anim("happy", 84); hops(r, Hh, *spec.get("hops", (70, 45)))
    for n, out in spec.get("arms", []):
        r.track(Hh, n, "rot", [(0, 0, "io"), (12, out, "io"), (24, out * 0.2, "io"), (36, out * 0.8, "io"), (52, 0, "io"), (84, 0, "io")])
    if tail: r.track(Hh, tail[0], "rot", [(0, -tail[1], "io"), (14, tail[1] * 2, "io"), (30, -tail[1] * 1.5, "io"), (46, tail[1] * 1.5, "io"), (66, -tail[1], "io"), (84, -tail[1], "io")])
    for n, amp in spec.get("ears", []):
        r.track(Hh, n, "rot", [(0, 0, "io"), (12, amp * 2, "io"), (24, 0, "io"), (36, amp * 2, "io"), (52, 0, "io"), (84, 0, "io")])
    if head and r.has(head):
        r.track(Hh, head, "rot", [(0, -1.5, "io"), (24, 4, "io"), (60, -3, "io"), (84, -1.5, "io")])
    for b in spec.get("brows", []):
        r.track(Hh, b, "y", [(0, 0, "io"), (12, -8, "io"), (60, -8, "io"), (84, 0, "io")])
    if spec.get("happy_extra"): spec["happy_extra"](r, Hh)
    T = r.anim("tap", 42); squash(r, T)
    if head and r.has(head): r.track(T, head, "rot", [(0, -1.5, "io"), (8, -6, "io"), (20, 4, "io"), (32, -1.5, "io"), (42, -1.5, "io")])
    for n, out in spec.get("arms", []):
        r.track(T, n, "rot", [(0, 0, "io"), (8, out * 0.5, "io"), (24, 0, "io"), (42, 0, "io")])
    if tail: r.track(T, tail[0], "rot", [(0, -tail[1], "io"), (10, tail[1] * 2, "io"), (30, -tail[1], "io"), (42, -tail[1], "io")])
    for n, amp in spec.get("ears", []):
        r.track(T, n, "rot", [(0, 0, "io"), (8, amp * 2.5, "io"), (26, 0, "io"), (42, 0, "io")])
    for b in spec.get("brows", []):
        r.track(T, b, "y", [(0, 0, "o"), (6, -14, "io"), (30, -14, "io"), (42, 0, "io")])
    if spec.get("tap_extra"): spec["tap_extra"](r, T)
    G = r.anim("greet", spec["greet_len"]); spec["greet"](r, G)
    breathe(r, G, spec["greet_len"], 0.6, head=head) if (r.root_part, "sy") not in r.D[G]["tracks"] else None
    blink(r)
    fa = std_face(r, mouth=spec.get("mouth", "mouth"), greet_face=spec.get("greet_face", "happy"))
    states = [("idle", "idle"), ("happy", "happy"), ("greet", "greet"), ("tap", "tap")]
    return r.build(f"{ART}/rive/{a}", states, std_transitions(), fa, STD_INPUTS, a, greet_label=spec.get("greet_label"))

def osc_keys(lo, hi, start, end, n, ease="io"):
    return [(round(start + i * (end - start) / n), (lo, hi)[i % 2], ease) for i in range(n + 1)]

def elephant():
    a = "elephant"
    r = Rig(dict(animal=a, pad=(150, 220, 150, 60), keep_parent=[]))
    def idle_x(r, I):
        r.track(I, "trunk", "rot", [(0, -4, "io"), (90, 5, "io"), (180, -4, "io")])
    def happy_x(r, H):
        r.track(H, "trunk", "rot", [(0, -4, "io"), (14, -35, "io"), (40, -20, "io"), (60, -30, "io"), (84, -4, "io")])
    def tap_x(r, T):
        r.track(T, "trunk", "rot", [(0, -4, "io"), (8, 18, "io"), (24, -10, "io"), (42, -4, "io")])
    def greet(r, G):   # trunk trumpet: trunk swings up high, little wiggle, ears flap wide
        r.track(G, "trunk", "rot", [(0, -4, "io"), (22, -118, "io"), (34, -104, "io"), (46, -122, "io"), (58, -104, "io"), (70, -120, "io"), (90, -110, "io"), (120, -4, "io")])
        r.track(G, "head", "rot", [(0, -1.5, "io"), (22, -6, "io"), (90, -6, "io"), (120, -1.5, "io")])
        r.track(G, "ear_l", "rot", osc_keys(0, 12, 0, 96, 6) + [(120, 0, "io")])
        r.track(G, "ear_r", "rot", osc_keys(0, -12, 0, 96, 6) + [(120, 0, "io")])
        r.track(G, "tail", "rot", osc_keys(-10, 10, 0, 120, 4))
    return std_build(r, a, dict(tail=("tail", 10), ears=[("ear_l", 6), ("ear_r", -6)], arms=[],
                                brows=["brow_l", "brow_r"], hops=(45, 28), idle_extra=idle_x, happy_extra=happy_x,
                                tap_extra=tap_x, greet=greet, greet_len=120, greet_label="trunk trumpet", greet_face="open"))

def penguin():
    a = "penguin"
    r = Rig(dict(animal=a, pad=(200, 160, 200, 40)))
    def idle_x(r, I):
        r.track(I, "root", "rot", [(0, -1.5, "io"), (90, 1.5, "io"), (180, -1.5, "io")])
    def happy_x(r, H):
        r.track(H, "foot_l", "rot", [(0, 0, "io"), (12, -12, "io"), (24, 0, "io"), (36, -10, "io"), (48, 0, "io"), (84, 0, "io")])
        r.track(H, "foot_r", "rot", [(0, 0, "io"), (12, 12, "io"), (24, 0, "io"), (36, 10, "io"), (48, 0, "io"), (84, 0, "io")])
    def greet(r, G):   # flipper wave with a happy waddle
        r.track(G, "flipper_r", "rot", [(0, 0, "io"), (20, -140, "io")] + osc_keys(-110, -150, 20, 92, 6)[1:] + [(120, 0, "io")])
        r.track(G, "flipper_l", "rot", [(0, 0, "io"), (30, 14, "io"), (90, 14, "io"), (120, 0, "io")])
        r.track(G, "root", "rot", [(0, 0, "io"), (20, -3, "io")] + osc_keys(3, -3, 20, 100, 4)[1:] + [(120, 0, "io")])
        r.track(G, "foot_l", "rot", osc_keys(0, -10, 20, 100, 4) + [(120, 0, "io")])
        r.track(G, "foot_r", "rot", osc_keys(10, 0, 20, 100, 4) + [(120, 0, "io")])
    return std_build(r, a, dict(head=None, tail=None, ears=[], arms=[("flipper_l", 40), ("flipper_r", -40)],
                                mouth="beak", hops=(70, 45), idle_extra=idle_x, happy_extra=happy_x, greet=greet,
                                greet_len=120, greet_label="flipper wave"))

def lion():
    a = "lion"
    r = Rig(dict(animal=a, pad=(160, 160, 160, 40)))
    def idle_x(r, I):
        r.track(I, "mane", "rot", [(0, -1, "io"), (90, 1, "io"), (180, -1, "io")])
    def happy_x(r, H):
        r.track(H, "mane", "rot", [(0, -1, "io"), (20, 3, "io"), (40, -3, "io"), (60, 2, "io"), (84, -1, "io")])
    def greet(r, G):   # friendly roar: chin up, mane ruffles, big open mouth (face layer), tail lashes
        r.track(G, "head", "rot", [(0, -1.5, "io"), (18, 7, "io"), (40, 5, "io"), (80, 7, "io"), (100, 5, "io"), (126, -1.5, "io")])
        r.track(G, "head", "y", [(0, 0, "io"), (18, -10, "io"), (100, -10, "io"), (126, 0, "io")])
        r.track(G, "mane", "rot", [(0, -1, "io")] + osc_keys(3, -3, 18, 98, 8)[0:] + [(126, -1, "io")])
        r.track(G, "mane", "sx", [(0, 1, "io"), (18, 1.05, "io"), (98, 1.05, "io"), (126, 1, "io")])
        r.track(G, "mane", "sy", [(0, 1, "io"), (18, 1.05, "io"), (98, 1.05, "io"), (126, 1, "io")])
        r.track(G, "tail", "rot", osc_keys(-12, 14, 0, 126, 5))
        r.track(G, "root", "sy", [(0, 1, "io"), (18, 1.03, "io"), (100, 1.03, "io"), (126, 1, "io")])
        for p in ("sx", "sy"):   # roar: the open mouth grows big
            r.track(G, "mouth_open", p, [(0, 1, "io"), (16, 1.9, "o"), (100, 1.9, "io"), (118, 1, "io"), (126, 1, "io")])
    return std_build(r, a, dict(tail=("tail", 10), ears=[], arms=[], brows=["brow_l", "brow_r"],
                                hops=(60, 38), idle_extra=idle_x, happy_extra=happy_x, greet=greet, greet_len=126,
                                greet_label="friendly roar", greet_face="open"))

def giraffe():
    a = "giraffe"
    r = Rig(dict(animal=a, pad=(200, 140, 200, 40)))
    def idle_x(r, I):
        r.track(I, "neck", "rot", [(0, -1.5, "io"), (90, 1.5, "io"), (180, -1.5, "io")])
        r.track(I, "head", "rot", [(0, 1.5, "io"), (90, -2.5, "io"), (180, 1.5, "io")])
    def happy_x(r, H):
        r.track(H, "neck", "rot", [(0, -1.5, "io"), (14, 4, "io"), (28, -4, "io"), (42, 3, "io"), (60, -2, "io"), (84, -1.5, "io")])
        r.track(H, "head", "rot", [(0, 1.5, "io"), (16, -5, "io"), (30, 5, "io"), (44, -3, "io"), (62, 2, "io"), (84, 1.5, "io")])
    def tap_x(r, T):
        r.track(T, "neck", "rot", [(0, -1.5, "io"), (8, -6, "io"), (20, 4, "io"), (32, -2, "io"), (42, -1.5, "io")])
    def greet(r, G):   # polite neck bow, twice, with a head nod
        r.track(G, "neck", "rot", [(0, -1.5, "io"), (24, 14, "io"), (40, 10, "io"), (58, 0, "io"), (80, 13, "io"), (96, 9, "io"), (126, -1.5, "io")])
        r.track(G, "head", "rot", [(0, 1.5, "io"), (24, 10, "io"), (40, 4, "io"), (58, -3, "io"), (80, 10, "io"), (96, 4, "io"), (126, 1.5, "io")])
        r.track(G, "tail", "rot", osc_keys(-10, 12, 0, 126, 5))
    return std_build(r, a, dict(head=None, tail=("tail", 9), ears=[], arms=[], hops=(60, 38), idle_extra=idle_x,
                                happy_extra=happy_x, tap_extra=tap_x, greet=greet, greet_len=126, greet_label="neck bow"))

def front_copy(animal, part, f0=0.22, f1=0.42, z=41):
    """copy of a limb drawn above the head with its top faded out: where the limb passes in front of the
    head (raised wave) it shows; the shoulder stays behind the head (the original part)."""
    P = json.load(open(f"{ART}/animals/{animal}/parts.json")); p = [q for q in P["parts"] if q["name"] == part][0]
    im = np.asarray(Image.open(f"{ART}/animals/{animal}/{p['file']}").convert("RGBA")).copy().astype(np.float32)
    h = im.shape[0]; ramp = np.clip((np.arange(h) / h - f0) / (f1 - f0), 0, 1)[:, None]
    im[..., 3] *= ramp
    os.makedirs(f"{ART}/animals/{animal}/props", exist_ok=True)
    out = f"{ART}/animals/{animal}/props/{part}_front.png"
    Image.fromarray(im.astype(np.uint8)).save(out, optimize=True)
    return p, out

def panda():
    a = "panda"
    piv = ball_pivot(a, "arm_l")
    r = Rig(dict(animal=a, pad=(240, 140, 160, 40),
                 pivots={"arm_l": piv, "arm_r": ball_pivot(a, "arm_r")}))
    def greet(r, G):   # big wave with the left arm, body leans into it
        r.track(G, "arm_l", "rot", [(0, 0, "io"), (24, 118, "io"), (38, 98, "io"), (52, 122, "io"), (66, 98, "io"),
                                    (80, 122, "io"), (94, 108, "io"), (132, 0, "io")])
        # the shoulder slides out from under the big head so the whole arm reads
        r.track(G, "arm_l", "x", [(0, 0, "io"), (24, -85, "io"), (100, -85, "io"), (132, 0, "io")])
        r.track(G, "arm_l", "y", [(0, 0, "io"), (24, 25, "io"), (100, 25, "io"), (132, 0, "io")])
        r.track(G, "head", "rot", [(0, -1.5, "io"), (24, -6, "io"), (100, -6, "io"), (132, -1.5, "io")])
        r.track(G, "root", "rot", [(0, 0, "io"), (24, -2, "io"), (100, -2, "io"), (132, 0, "io")])
        r.track(G, "arm_r", "rot", [(0, 0, "io"), (24, -6, "io"), (100, -6, "io"), (132, 0, "io")])
    return std_build(r, a, dict(tail=None, ears=[], arms=[("arm_l", 26), ("arm_r", -26)], hops=(60, 38),
                                greet=greet, greet_len=132, greet_label="wave"))


def hippo():
    a = "hippo"
    r = Rig(dict(animal=a, pad=(160, 160, 160, 40),
                 pivots={"leg_fr": ball_pivot(a, "leg_fr"), "leg_fl": ball_pivot(a, "leg_fl")}))
    def idle_x(r, I):
        r.track(I, "head", "y", [(0, 0, "io"), (90, 4, "io"), (180, 0, "io")])
    def greet(r, G):   # big yawn hello: snout lifts, mouth opens wide, front foot lifts and paddles, tail wags
        r.track(G, "head", "rot", [(0, -1.5, "io"), (20, 7, "io"), (90, 6, "io"), (110, -1.5, "io"), (126, -1.5, "io")])
        r.track(G, "head", "y", [(0, 0, "io"), (20, -12, "io"), (90, -12, "io"), (110, 0, "io"), (126, 0, "io")])
        for p in ("sx", "sy"):
            r.track(G, "mouth_open", p, [(0, 1, "io"), (20, 1.25, "o"), (90, 1.25, "io"), (106, 1, "io"), (126, 1, "io")])
        r.track(G, "mouth_open", "y", [(0, 0, "io"), (20, -22, "o"), (90, -22, "io"), (106, 0, "io"), (126, 0, "io")])
        r.track(G, "leg_fr", "y", [(0, 0, "io"), (22, -64, "io"), (96, -64, "io"), (116, 0, "io"), (126, 0, "io")])
        r.track(G, "leg_fr", "rot", [(0, 0, "io"), (22, -22, "io"), (40, 6, "io"), (58, -22, "io"), (76, 6, "io"),
                                     (96, -6, "io"), (116, 0, "io"), (126, 0, "io")])
        r.track(G, "tail", "rot", osc_keys(-14, 16, 0, 126, 6))
        r.track(G, "root", "rot", [(0, 0, "io"), (22, 1.5, "io"), (96, 1.5, "io"), (116, 0, "io"), (126, 0, "io")])
    return std_build(r, a, dict(tail=("tail", 10), ears=[], arms=[], brows=["brow_l", "brow_r"],
                                hops=(50, 30), idle_extra=idle_x, greet=greet, greet_len=126,
                                greet_label="big yawn hello", greet_face="open"))


def turtle():
    a = "turtle"
    r = Rig(dict(animal=a, pad=(160, 160, 200, 40),
                 pivots={"head": (585, 545), "leg_fr": ball_pivot(a, "leg_fr"), "leg_fl": ball_pivot(a, "leg_fl")}))
    def idle_x(r, I):   # slow curious head bob
        r.track(I, "head", "x", [(0, 0, "io"), (60, 6, "io"), (120, -4, "io"), (180, 0, "io")])
        r.track(I, "head", "y", [(0, 0, "io"), (90, -5, "io"), (180, 0, "io")])
    def tap_x(r, T):    # head ducks back toward the shell, then pops out
        r.track(T, "head", "x", [(0, 0, "io"), (8, -34, "io"), (22, -34, "io"), (34, 4, "io"), (42, 0, "io")])
        r.track(T, "head", "y", [(0, 0, "io"), (8, 22, "io"), (22, 22, "io"), (34, -3, "io"), (42, 0, "io")])
    def greet(r, G):    # head stretches up and out, front flipper lifts and waves
        r.track(G, "head", "y", [(0, 0, "io"), (20, -26, "io"), (104, -26, "io"), (126, 0, "io")])
        r.track(G, "head", "x", [(0, 0, "io"), (20, 14, "io"), (104, 14, "io"), (126, 0, "io")])
        r.track(G, "head", "rot", [(0, -1.5, "io"), (20, -5, "io"), (50, 3, "io"), (80, -5, "io"), (104, 0, "io"), (126, -1.5, "io")])
        r.track(G, "leg_fr", "y", [(0, 0, "io"), (20, -40, "io"), (104, -40, "io"), (126, 0, "io")])
        r.track(G, "leg_fr", "rot", [(0, 0, "io"), (20, -72, "io"), (34, -50, "io"), (48, -80, "io"), (62, -50, "io"),
                                     (76, -80, "io"), (90, -58, "io"), (104, -64, "io"), (126, 0, "io")])
        r.track(G, "root", "rot", [(0, 0, "io"), (20, -2, "io"), (104, -2, "io"), (126, 0, "io")])
        r.track(G, "tail", "rot", osc_keys(-10, 12, 0, 126, 6))
    return std_build(r, a, dict(tail=("tail", 8), ears=[], arms=[], hops=(32, 20), idle_extra=idle_x,
                                tap_extra=tap_x, greet=greet, greet_len=126, greet_label="flipper wave"))


if __name__ == "__main__":
    print(globals()[sys.argv[1]]())
