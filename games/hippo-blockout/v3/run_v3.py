import sys, json, time, os
sys.path.insert(0, os.path.dirname(__file__))
import gen_v3 as G

D = lambda c, n=1, s=None: (c, n, s)
TEMPL = {
 3: dict(name='Who goes first', w=3, h=3, toys=[('R','1x1'),('B','1x1'),('Y','1x1')], rocks=0,
         doors=[D('R'),D('B'),D('Y')], target=(5,5), max_exits=1, min_inter=2, need=[]),
 4: dict(name='The rock', w=3, h=4, toys=[('R','1x2'),('B','1x1'),('Y','1x1')], rocks=1,
         doors=[D('R'),D('B'),D('Y')], target=(6,6), max_exits=1, min_inter=3, need=[]),
 5: dict(name='Wide door', w=4, h=4, toys=[('R','2x1'),('B','1x1'),('Y','1x2')], rocks=2,
         doors=[D('R',2,'NS'),D('B'),D('Y')], target=(7,7), max_exits=0, min_inter=3, need=[]),
 6: dict(name='Twin doors', w=4, h=4, toys=[('R','1x1'),('R','1x1'),('B','2x1'),('Y','1x2')], rocks=1,
         doors=[D('R'),D('R'),D('B'),D('Y')], target=(7,7), max_exits=0, min_inter=3, need=['twin']),
 7: dict(name='Pick a door', w=4, h=4, toys=[('R','2x1'),('R','1x1'),('B','1x2'),('Y','1x1')], rocks=2,
         doors=[D('R',1),D('R',2),D('B'),D('Y')], target=(10,10), max_exits=0, min_inter=4, need=['twin']),
 8: dict(name='Parking spot', w=5, h=5, toys=[('R','1x1'),('B','2x1'),('Y','1x2'),('X','1x1')], rocks=1,
         doors=[D('R'),D('B'),D('Y')], target=(9,9), max_exits=0, min_inter=4, need=['grey']),
 9: dict(name='Parking lot', w=5, h=5, toys=[('R','2x1'),('B','1x2'),('Y','1x1'),('G','1x1'),('X','2x1'),('X','1x1')], rocks=2,
         doors=[D('R'),D('B'),D('Y'),D('G')], target=(12,12), max_exits=0, min_inter=5, need=['grey']),
 10: dict(name='Long toy', w=5, h=6, toys=[('R','3x1'),('B','1x1'),('Y','1x2'),('G','1x1')], rocks=2,
         doors=[D('R',1,'EW'),D('B'),D('Y'),D('G')], target=(11,11), max_exits=0, min_inter=4, need=[]),
 11: dict(name='Long traffic', w=5, h=6, toys=[('R','3x1'),('B','1x3'),('Y','2x1'),('G','1x1'),('B','1x1')], rocks=3,
         doors=[D('R',1,'EW'),D('B',1,'NS'),D('B'),D('Y'),D('G')], target=(12,12), max_exits=0, min_inter=5, need=['twin']),
 12: dict(name='The yard', w=6, h=6, toys=[('R','3x1'),('B','1x2'),('Y','1x1'),('G','2x1'),('X','2x1')], rocks=3,
         doors=[D('R',1,'EW'),D('B'),D('Y'),D('G')], target=(13,13), max_exits=0, min_inter=6, need=['grey']),
 13: dict(name='Tight corners', w=6, h=6, toys=[('R','1x3'),('R','1x1'),('B','2x1'),('Y','2x1'),('G','1x1'),('X','1x2')], rocks=4,
         doors=[D('R',1,'NS'),D('R'),D('B'),D('Y'),D('G')], target=(14,14), max_exits=0, min_inter=6, need=['grey','twin']),
 14: dict(name='Deep bank', w=6, h=7, toys=[('R','3x1'),('B','1x2'),('B','1x1'),('Y','2x1'),('G','1x2'),('X','2x1')], rocks=4,
         doors=[D('R',1,'EW'),D('B'),D('B'),D('Y'),D('G')], target=(15,15), max_exits=0, min_inter=7, need=['grey','twin']),
 15: dict(name='Big bath', w=6, h=7, toys=[('R','3x1'),('R','1x1'),('B','1x3'),('Y','2x1'),('Y','1x1'),('G','1x2'),('X','2x1')], rocks=4,
         doors=[D('R',1,'EW'),D('R'),D('B',1,'NS'),D('Y'),D('Y'),D('G')], target=(16,16), max_exits=0, min_inter=7, need=['grey','twin']),
}
if __name__ == '__main__':
    lv = [int(x) for x in sys.argv[1].split(',')]; budget = int(sys.argv[2]); tag = sys.argv[3] if len(sys.argv) > 3 else 'a'
    for k in lv:
        t = TEMPL[k]; cap = 1_500_000 if t['w'] * t['h'] > 16 else 400_000
        t0 = time.time(); res = G.search(t, workers=7, budget=budget, cap=cap, seed0=hash(tag) % 997 + k)
        out = []
        for sc, st, r, ev in res:
            out.append(dict(score=sc, state=st, r=r, evals=ev))
        Path = __import__('pathlib').Path
        Path(f'cand_L{k:02d}_{tag}.json').write_text(json.dumps(out))
        b = res[0] if res else None
        print(f'L{k} {t["name"]}: ' + (f'min {b[2]["min"]} h0 {b[2]["h0"]} inter {b[2]["min"]-b[2]["h0"]} score {b[0]:.0f} exp {b[2]["expanded"]} evals {b[3]}' if b else 'NONE'), f'({time.time()-t0:.0f}s)', flush=True)
