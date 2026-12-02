"""Builds the few monkey poses the mockup needs from the approved art v1 parts
(art/v1/animals/monkey). Mockup only; the game keeps using the Rive rig."""
import json, math
from PIL import Image
R='/workspace/tinyzoo/art/v1/animals/monkey/'
P=json.load(open(R+'parts.json'))
parts={p['name']:p for p in P['parts']}
def img(f): return Image.open(R+f).convert('RGBA')
SH=(585,705)            # raised-arm shoulder (canvas px)
FIST=(905,470)          # grip point inside the fist
def paste_rot(dst,im,anchor_local,dest,deg):
    # rotate im about anchor_local and place anchor at dest
    w,h=im.size; big=Image.new('RGBA',(w*3,h*3)); big.paste(im,(w,h))
    ax,ay=anchor_local[0]+w,anchor_local[1]+h
    r=big.rotate(deg,center=(ax,ay),resample=Image.BICUBIC)
    dst.alpha_composite(r,(int(dest[0]-ax),int(dest[1]-ay)) if dest[0]-ax>=0 and dest[1]-ay>=0 else (0,0)) if False else _ac(dst,r,int(dest[0]-ax),int(dest[1]-ay))
def _ac(dst,src,x,y):
    tmp=Image.new('RGBA',dst.size); tmp.paste(src,(x,y),src); dst.alpha_composite(tmp)
def pose(eyes='open',mouth='happy',hang=False,arm=True,fist=FIST):
    W,H=1150,1500
    c=Image.new('RGBA',(W,H))
    order=['tail','leg_l','torso','leg_r','arm_l'] + ([] if arm else ['arm_r']) + ['head']
    for n in order:
        p=parts[n]
        if hang and n in('leg_l','leg_r'):
            k='leg_l_hang' if n=='leg_l' else 'leg_r_hang'; pr=P['props'][k]
            hip=(p['pivot'][0], p['pivot'][1]-20)
            im=img(pr['file']); _ac(c,im,int(hip[0]-pr['hip'][0]),int(hip[1]-pr['hip'][1])); continue
        _ac(c,img(p['file']),p['x'],p['y'])
    e='eye_l_closed' if eyes=='closed' else 'eye_l_open'
    for n in [e,e.replace('_l_','_r_'),'mouth_'+mouth]:
        p=parts[n]; _ac(c,img(p['file']),p['x'],p['y'])
    if arm:
        pr=P['props']; dx,dy=fist[0]-SH[0],fist[1]-SH[1]; L=math.hypot(dx,dy)
        ang=math.degrees(math.atan2(dx,-dy))   # 0 = straight up
        tube=img(pr['arm_up_tube']['file']).resize((160,int(L+40)))
        paste_rot(c,tube,(pr['arm_up_tube']['centre_x'],L+20),SH,-ang)
        ball=img(pr['arm_up_ball']['file']); _ac(c,ball,int(SH[0]-pr['arm_up_ball']['centre'][0]),int(SH[1]-pr['arm_up_ball']['centre'][1]))
        f=img(pr['arm_up_fist']['file']); g=pr['arm_up_fist']['grip']
        paste_rot(c,f,g,fist,-ang*0.3)
    return c
out={}
for name,kw in {'sit_hold':{},'sit_cheer':dict(eyes='closed',mouth='open'),'sit_oh':dict(mouth='open'),
                'hang':dict(hang=True),'hang_cheer':dict(hang=True,eyes='closed',mouth='open'),
                'sit_munch':dict(eyes='closed',mouth='happy'),'sit_rest':dict(arm=False,mouth='happy'),'sit_rest_oh':dict(arm=False,mouth='open')}.items():
    im=pose(**kw); bb=im.getbbox(); im=im.crop((0,0,1150,bb[3]+4))
    im.save('art/monkey_%s.png'%name)
json.dump({'canvas':[1150,None],'grip':FIST,'seat_y':985,'note':'grip = string end (canvas px); seat_y = bottom of sitting body'},open('art/monkey_poses.json','w'))
