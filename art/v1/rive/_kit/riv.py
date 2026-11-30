"""Minimal Rive (.riv) binary writer, format per rive.app/docs/runtimes/advanced-topic/format.
Type/property keys come from rive-runtime's generated *_base.hpp (dumped to defs.json)."""
import json, struct, os
DEFS = json.load(open(os.path.join(os.path.dirname(__file__), "defs.json")))

def _prop(tname, pname):
    t = tname
    while t:
        d = DEFS[t]
        if pname in d["props"]:
            p = d["props"][pname]; return p["key"], p.get("type", "Uint")
        t = d.get("base")
        if t == "Core" or t not in DEFS: break
    raise KeyError(f"{tname}.{pname}")

def varuint(n):
    out = bytearray()
    while True:
        b = n & 0x7F; n >>= 7
        if n: out.append(b | 0x80)
        else: out.append(b); return bytes(out)

def enc(typ, v):
    if typ in ("Uint", "Id"): return varuint(int(v))
    if typ == "Bool": return bytes([1 if v else 0])
    if typ == "Double": return struct.pack("<f", float(v))
    if typ == "Color": return struct.pack("<I", int(v) & 0xFFFFFFFF)
    if typ == "String": b = v.encode(); return varuint(len(b)) + b
    if typ == "Bytes": return varuint(len(v)) + bytes(v)
    raise ValueError(typ)

class Writer:
    def __init__(self): self.objs = []
    def add(self, tname, **props):
        self.objs.append((tname, props)); return len(self.objs) - 1
    def bytes(self):
        out = bytearray(b"RIVE") + varuint(7) + varuint(0) + varuint(0)
        out += varuint(0)  # empty table of contents: every key we write is known to the runtime
        for tname, props in self.objs:
            out += varuint(DEFS[tname]["typeKey"])
            for k, v in props.items():
                if v is None: continue
                key, typ = _prop(tname, k)
                if tname == "FileAssetContents" and k == "bytes": typ = "Bytes"
                if k == "name" or typ == "String": typ = "String" if isinstance(v, str) else typ
                out += varuint(key) + enc(typ, v)
            out += varuint(0)
        return bytes(out)
