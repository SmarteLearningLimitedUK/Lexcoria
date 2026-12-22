"""Export named miniature sets as editable Blender scenes, GLBs and Cycles stills."""
import sys
from math import radians, sin, cos
from pathlib import Path
import argparse
sys.path.insert(0,str(Path(__file__).resolve().parent))
import studio, kit, craft
import bpy
from mathutils import Vector

def produce(name, opts):
    kit.reset(187+sum(ord(v) for v in name))
    if hasattr(craft,name):
        getattr(craft,name)()
    else:
        import scenery
        getattr(scenery,name)()
    objects=kit.bake()
    scene=bpy.context.scene
    studio.studio(opts.size, opts.quality)
    tilt=14 if name in ('tower','galleon','battlement','steps','codex','sigil') else 9
    if name in ('die','imprint'):
        tilt=0
    # Blender has not evaluated the freshly linked matrices yet.
    bpy.context.view_layer.update()
    points=[o.matrix_world @ Vector(v) for o in objects for v in o.bound_box]
    ys=[v.z-v.y*sin(radians(tilt))/cos(radians(tilt)) for v in points]
    span=max(2*max(abs(v.x) for v in points),max(ys)-min(ys))
    studio.camera(units=span*1.035,elevation=tilt,target=(max(ys)+min(ys))*.5)
    if name in ('battery','surge','gallery'):
        # Blender's camera is fitted to the long dimension. Trim empty
        # transparent rows in the render itself for responsive backgrounds.
        scene.render.resolution_y=round(opts.size*(max(ys)-min(ys))/span)
    studio.output(name,objects,opts)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('names',nargs='+')
    p.add_argument('--model',action='store_true')
    p.add_argument('--save',action='store_true')
    p.add_argument('--image',action='store_true')
    p.add_argument('--quality',default=12,type=int)
    p.add_argument('--size',default=640,type=int)
    p.add_argument('--device',default='auto')
    args=p.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:])
    for name in args.names: produce(name,args)
    bpy.ops.wm.read_factory_settings(use_empty=True)
