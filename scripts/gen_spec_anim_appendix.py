import json, os, sys

# Usage: python3 scripts/gen_spec_anim_appendix.py [path/to/art/v1/rive]
# Prints the Appendix A markdown for docs/SPEC.md.
os.chdir(sys.argv[1] if len(sys.argv) > 1 else 'art/v1/rive')
ORDER=['elephant','penguin','lion','monkey','giraffe','panda','hippo','turtle']
def fmt(v):
    if isinstance(v,float):
        s=f"{v:.3f}".rstrip('0').rstrip('.'); return s
    return str(v)
out=[]
for a in ORDER:
    d=json.load(open(f'{a}/{a}.spec.json'))
    ab=d['artboard']; sm=d['state_machine']
    out.append(f"\n### A.{ORDER.index(a)+1} {a} — `{a}.riv`\n")
    out.append(f"- Artboard `{ab['name']}` {ab['width']}×{ab['height']}; parts canvas {ab['parts_canvas'][0]}×{ab['parts_canvas'][1]} at offset ({fmt(ab['parts_canvas_offset'][0])}, {fmt(ab['parts_canvas_offset'][1])}); {d.get('fps',60)} fps.")
    out.append(f"- State machine `{sm['name']}`; inputs: " + ", ".join(f"`{k}` ({v})" for k,v in sm['inputs'].items()) + f"; greet = \"{sm.get('greet_label','')}\".")
    out.append(f"- Layers: " + ", ".join(sm['layers']) + "; states: " + ", ".join(f"`{s}`" for s in sm['states']) + ".")
    tr=[]
    for t in sm['transitions']:
        c = 'exit time' if t.get('exit') else ' & '.join(f"{x[0]} {x[1]}{'='+str(x[2]).lower() if len(x)>2 else ''}" for x in t.get('cond',[]))
        tr.append(f"{t['from']}→{t['to']} ({c}, {t['dur']} ms)")
    out.append("- Transitions: " + "; ".join(tr) + ".")
    out.append("- Draw order (front→back): " + ", ".join(d['draw_order_front_to_back']) + ".")
    out.append("")
    out.append("| Animation | Length | Loop | Keyframed tracks (frame@60fps:value; rot in degrees, x/y px from rest, sx/sy scale, op opacity) |")
    out.append("| --- | --- | --- | --- |")
    for name,an in d['animations'].items():
        tracks=[]
        for tk,keys in an['tracks'].items():
            ks=" ".join(f"{k[0]}:{fmt(k[1])}" for k in keys)
            tracks.append(f"`{tk}` {ks}")
        out.append(f"| `{name}` | {an['seconds']} s ({an['frames']} f) | {'yes' if an['loop'] else 'no'} | " + "<br>".join(tracks) + " |")
print("\n".join(out))
