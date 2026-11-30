"""Generic cut-out-rig -> .riv builder used for every tinyZoo animal.

An animal config (see animals.py) gives pivots, artboard padding and animation functions; this module
turns animals/<animal>/parts.json into an artboard with one Node per moving part (at its pivot), the part
images under them, LinearAnimations and a state machine with three layers:
  body  - all transforms (blended transitions)
  face  - mouth / hand swaps only, transitions of 0 ms so expressions switch hard (no cross-fade)
  blink - periodic blink
"""
import json, math, os
from PIL import Image
from riv import Writer

ART = "/workspace/tinyzoo/art/v1"
FPS = 60
PROP = {"x": 13, "y": 14, "rot": 15, "sx": 16, "sy": 17, "op": 18}
EASES = {"io": (0.42, 0, 0.58, 1), "o": (0.0, 0, 0.58, 1), "i": (0.42, 0, 1, 1)}
REST = {"y": 0, "x": 0, "sx": 1, "sy": 1, "rot": 0, "op": 1}
FACE_PREFIX = ("eye_", "mouth_", "beak_", "brow_")
EXIT_FLAGS = 4 | 8   # EnableExitTime | ExitTimeIsPercentage


class Rig:
    def __init__(self, cfg):
        self.cfg = cfg
        a = cfg["animal"]
        self.P = json.load(open(f"{ART}/animals/{a}/parts.json"))
        self.parts = {p["name"]: p for p in self.P["parts"]}
        self.root_part = [p["name"] for p in self.P["parts"] if p["parent"] is None][0]
        W, H = self.P["canvas"]
        L, T, R, B = cfg.get("pad", (150, 150, 150, 150))
        self.OX, self.OY = L, T
        self.AB = (W + L + R, H + T + B)
        rp = self.parts[self.root_part]
        bottoms = max(p["y"] + p["h"] for p in self.P["parts"])
        self.seat = tuple(cfg.get("seat", (rp["x"] + rp["w"] / 2, bottoms - 10)))
        piv = cfg.get("pivots", {})
        # nodes
        self.nodes = {"root": (None, self.seat)}
        self.nodes[self.root_part] = ("root", tuple(piv.get(self.root_part, (rp["x"] + rp["w"] / 2, rp["y"] + rp["h"] * 0.97))))
        self.image_parent = {}
        for p in self.P["parts"]:
            n = p["name"]
            if n == self.root_part:
                self.image_parent[n] = n; continue
            if n.startswith(FACE_PREFIX) and n not in cfg.get("face_nodes", []):
                self.image_parent[n] = p["parent"]; continue
            par = p["parent"]
            if par == self.root_part and n not in cfg.get("keep_parent", []): par = "root"
            self.nodes[n] = (par, tuple(piv.get(n, p["pivot"])))
            self.image_parent[n] = n
        for n, par, xy in cfg.get("extra_nodes", []):
            self.nodes[n] = (par, tuple(xy))
        # order nodes parents-first
        order, seen = [], set()
        def visit(n):
            if n in seen: return
            par = self.nodes[n][0]
            if par: visit(par)
            seen.add(n); order.append(n)
        for n in self.nodes: visit(n)
        self.node_order = order
        self.D = {}       # anim -> {dur, loop, tracks}
        self.groups = {}  # swap groups (face layer)
        for p in self.P["parts"]:
            g = p.get("swap_group")
            if g and not g.startswith("eye"): self.groups.setdefault(g, []).append(p["name"])
        for g, names in cfg.get("extra_groups", {}).items(): self.groups[g] = names

    # ---- authoring helpers --------------------------------------------------------------------
    def anim(self, name, dur, loop=0):
        self.D[name] = {"dur": dur, "loop": loop, "tracks": {}}
        return name
    def track(self, a, node, prop, keys):
        self.D[a]["tracks"][(node, prop)] = [tuple(k) for k in keys]
    def osc(self, a, node, prop, lo, hi, dur, cycles=1, phase=0, start=None):
        """smooth ping-pong between lo and hi; phase 0 starts at lo, 1 starts at hi"""
        n = cycles * 2; keys = []
        for i in range(n + 1):
            v = (lo, hi)[(i + phase) % 2]
            keys.append((round(i * dur / n), v, "io"))
        self.track(a, node, prop, keys)
    def face(self, a, group, which, segments=None):
        """segments: [(frame, part)] hard swaps inside the animation (face layer)"""
        segs = segments or [(0, which)]
        for m in self.groups[group]:
            keys = [(f, 1 if w == m else 0, "h") for f, w in segs]
            keys.append((self.D[a]["dur"], keys[-1][1], "h"))
            self.track(a, m, "op", keys)

    def has(self, n): return n in self.nodes

    # ---- encode -------------------------------------------------------------------------------
    def build(self, out_dir, body_states, transitions, face_anims, inputs, sm_name, greet_label=None):
        cfg = self.cfg; a = cfg["animal"]
        rest_override = {(m, "op"): (1 if self.parts.get(m, {}).get("visible_at_rest", True) else 0)
                         for g in self.groups.values() for m in g}
        rest_override.update(cfg.get("rest_override", {}))
        def rest(n, p): return rest_override.get((n, p), REST[p])
        # complete tracks per layer
        body_anims = [s[1] for s in body_states]
        face_list = [face_anims[s[0]] for s in body_states]
        for layer_anims in (body_anims, face_list):
            keys = set()
            for an in layer_anims: keys |= set(self.D[an]["tracks"])
            for an in layer_anims:
                for (n, p) in keys:
                    if (n, p) not in self.D[an]["tracks"]:
                        d = self.D[an]["dur"]; v = rest(n, p)
                        self.D[an]["tracks"][(n, p)] = [(0, v, "h"), (d, v, "h")]
        w = Writer(); w.add("Backboard")
        # images, front-most first
        imgs = []  # (name, path, z, parent_node, (lx, ly), extra props)
        for p in self.P["parts"]:
            n = p["name"]; par = self.image_parent[n]
            c = (p["x"] + p["w"] / 2, p["y"] + p["h"] / 2); pc = self.nodes[par][1]
            imgs.append(dict(name=n, path=f"{ART}/animals/{a}/{p['file']}", z=p["z"], parent=par,
                             xy=(c[0] - pc[0], c[1] - pc[1]), op=None if p["visible_at_rest"] else 0.0))
        for e in cfg.get("extra_images", []):
            imgs.append(dict(e))
        imgs.sort(key=lambda d: -d["z"])
        sizes = {}
        for i, d in enumerate(imgs):
            im = Image.open(d["path"]); sizes[d["name"]] = im.size
            w.add("ImageAsset", name=d["name"], assetId=i, width=im.width, height=im.height)
            w.add("FileAssetContents", bytes=open(d["path"], "rb").read())
        base = w.add("Artboard", name=cfg.get("artboard", a.capitalize()), width=self.AB[0], height=self.AB[1],
                     originX=0, originY=0, clip=False)
        L = lambda i: i - base
        ease_id = {k: L(w.add("CubicEaseInterpolator", x1=v[0], y1=v[1], x2=v[2], y2=v[3])) for k, v in EASES.items()}
        idx, rest_xy = {}, {}
        for n in self.node_order:
            par, pc = self.nodes[n]
            if par is None: x, y = pc[0] + self.OX, pc[1] + self.OY
            else: x, y = pc[0] - self.nodes[par][1][0], pc[1] - self.nodes[par][1][1]
            rest_xy[n] = (x, y)
            kw = {}
            rr = cfg.get("node_rest", {}).get(n, {})
            if "rot" in rr: kw["rotation"] = math.radians(rr["rot"])
            if "op" in rr: kw["opacity"] = rr["op"]
            idx[n] = L(w.add("Node", name=n, parentId=idx[par] if par else 0, x=x, y=y, **kw))
        img_idx = {}
        for i, d in enumerate(imgs):
            kw = dict(name=d["name"], parentId=idx[d["parent"]], assetId=i, x=d["xy"][0], y=d["xy"][1])
            if d.get("op") is not None: kw["opacity"] = d["op"]
            if d.get("rot"): kw["rotation"] = math.radians(d["rot"])
            if d.get("scale"): kw["scaleX"] = kw["scaleY"] = d["scale"]
            img_idx[d["name"]] = L(w.add("Image", **kw))
            rest_xy.setdefault(d["name"], d["xy"])
        def target(n):
            if n.startswith("img:"): return img_idx[n[4:]]
            return idx[n] if n in idx else img_idx[n]
        anim_order = list(self.D)
        for an in anim_order:
            d = self.D[an]
            w.add("LinearAnimation", name=an, fps=FPS, duration=d["dur"], loopValue=d["loop"])
            by = {}
            for (n, p), keys in d["tracks"].items(): by.setdefault(n, []).append((p, keys))
            for n, pl in by.items():
                w.add("KeyedObject", objectId=target(n))
                for p, keys in pl:
                    w.add("KeyedProperty", propertyKey=PROP[p])
                    for f, v, e in sorted(keys, key=lambda k: k[0]):
                        val = v
                        if p == "rot": val = math.radians(v)
                        if p in ("x", "y") and n in rest_xy: val = rest_xy[n][0 if p == "x" else 1] + v
                        kw = dict(frame=int(f), value=val)
                        if e == "h": kw["interpolationType"] = 0
                        elif e == "l": kw["interpolationType"] = 1
                        else: kw["interpolationType"] = 2; kw["interpolatorId"] = ease_id[e]
                        w.add("KeyFrameDouble", **kw)
        A = {an: i for i, an in enumerate(anim_order)}
        w.add("StateMachine", name=sm_name)
        I = {}
        for i, (nm, kind) in enumerate(inputs):
            I[nm] = i
            if kind == "bool": w.add("StateMachineBool", name=nm, value=False)
            else: w.add("StateMachineTrigger", name=nm)
        snames = [s[0] for s in body_states]
        def layer(name, anim_for, hard):
            w.add("StateMachineLayer", name=name)
            sid = {s: 3 + i for i, s in enumerate(snames)}
            def tr(t):
                kw = dict(stateToId=sid[t["to"]], duration=0 if hard else t.get("dur", 0))
                if t.get("exit"): kw.update(flags=EXIT_FLAGS, exitTime=100)
                kw.update(interpolationType=2, interpolatorId=ease_id["io"])
                w.add("StateTransition", **kw)
                for c in t.get("cond", []):
                    if c[0] == "trig": w.add("TransitionTriggerCondition", inputId=I[c[1]])
                    else: w.add("TransitionBoolCondition", inputId=I[c[1]], opValue=0 if c[2] else 1)
            w.add("EntryState"); tr(dict(to=snames[0]))
            w.add("AnyState")
            for t in transitions:
                if t["from"] == "any": tr(t)
            w.add("ExitState")
            for s in snames:
                w.add("AnimationState", animationId=A[anim_for[s]])
                for t in transitions:
                    if t["from"] == s: tr(t)
        layer("body", {s[0]: s[1] for s in body_states}, False)
        layer("face", {s[0]: face_anims[s[0]] for s in body_states}, True)
        w.add("StateMachineLayer", name="blink")
        w.add("EntryState"); w.add("StateTransition", stateToId=3)
        w.add("AnyState"); w.add("ExitState")
        w.add("AnimationState", animationId=A["blink"])
        data = w.bytes()
        os.makedirs(out_dir, exist_ok=True)
        open(f"{out_dir}/{a}.riv", "wb").write(data)
        spec = {
            "file": f"{a}.riv",
            "artboard": {"name": cfg.get("artboard", a.capitalize()), "width": self.AB[0], "height": self.AB[1],
                         "parts_canvas_offset": [self.OX, self.OY], "parts_canvas": self.P["canvas"]},
            "state_machine": {"name": sm_name, "inputs": dict(inputs), "states": snames,
                              "transitions": transitions, "greet_label": greet_label, "layers": ["body (blended)", "face (hard swaps)", "blink"]},
            "fps": FPS,
            "nodes": {n: {"parent": self.nodes[n][0], "pivot_canvas": [round(v, 1) for v in self.nodes[n][1]]} for n in self.node_order},
            "draw_order_front_to_back": [d["name"] for d in imgs],
            "units": "rot degrees (riv stores radians), x/y px offsets from rest, sx/sy scale, op opacity; ease io/o/i cubic, l linear, h hold",
            "animations": {an: {"frames": self.D[an]["dur"], "seconds": round(self.D[an]["dur"] / FPS, 3),
                                "loop": bool(self.D[an]["loop"]),
                                "tracks": {f"{n}.{p}": k for (n, p), k in self.D[an]["tracks"].items()}} for an in anim_order},
        }
        json.dump(spec, open(f"{out_dir}/{a}.spec.json", "w"), indent=1)
        return len(data), len(w.objs)


# ---- shared animation building blocks ---------------------------------------------------------
def breathe(r, a, dur, amp=1.0, head="head"):
    r.track(a, r.root_part, "sy", [(0, 1.0, "io"), (dur // 2, 1 + 0.018 * amp, "io"), (dur, 1.0, "io")])
    if head and r.has(head) and r.nodes[head][0] == "root":
        r.track(a, head, "y", [(0, 0, "io"), (dur // 2, -4 * amp, "io"), (dur, 0, "io")])

def hops(r, a, h1=70, h2=45):
    r.track(a, "root", "y", [(0, 0, "o"), (12, -h1, "i"), (24, 0, "o"), (36, -h2, "i"), (48, 0, "io"), (r.D[a]["dur"], 0, "io")])
    d = r.D[a]["dur"]
    r.track(a, "root", "sy", [(0, 1, "io"), (6, 1.04, "io"), (24, 0.92, "o"), (30, 1.03, "io"), (48, 0.95, "o"), (56, 1.0, "io"), (d, 1, "io")])
    r.track(a, "root", "sx", [(0, 1, "io"), (6, 0.97, "io"), (24, 1.06, "o"), (30, 0.98, "io"), (48, 1.04, "o"), (56, 1.0, "io"), (d, 1, "io")])

def squash(r, a):
    d = r.D[a]["dur"]
    r.track(a, "root", "sy", [(0, 1, "o"), (6, 0.9, "io"), (16, 1.05, "io"), (26, 0.98, "io"), (36, 1, "io"), (d, 1, "io")])
    r.track(a, "root", "sx", [(0, 1, "o"), (6, 1.08, "io"), (16, 0.97, "io"), (26, 1.01, "io"), (36, 1, "io"), (d, 1, "io")])

def blink(r, dur=216, at=160, length=7):
    a = r.anim("blink", dur, 1)
    for side in ("l", "r"):
        r.track(a, f"eye_{side}_open", "op", [(0, 1, "h"), (at, 0, "h"), (at + length, 1, "h"), (dur, 1, "h")])
        r.track(a, f"eye_{side}_closed", "op", [(0, 0, "h"), (at, 1, "h"), (at + length, 0, "h"), (dur, 0, "h")])
    return a
