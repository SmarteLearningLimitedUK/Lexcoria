"""Regenerate the low-power, reduced-motion and loading poses with Blender.

Use the same authored pivots as mechanisms.ts. All lighting and anchoring
decisions are independent of the correct answer. Pass optional prop names
after -- to render a subset of the stills.
"""
from pathlib import Path
from math import sin, cos, radians
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
from mathutils import Vector
import kit, studio
import craft, scenery

def photograph(objects, tilt, width=448, quality=7):
    studio.studio(width, quality)
    bpy.context.view_layer.update()
    pts = [item.matrix_world @ Vector(v) for item in objects for v in item.bound_box]
    heights = [v.z-v.y*sin(radians(tilt))/cos(radians(tilt)) for v in pts]
    span = max(max(abs(v.x) for v in pts)*2, max(heights)-min(heights))
    studio.camera(units=span*1.035, elevation=tilt, target=(max(heights)+min(heights))*.5)

def shoot(pose):
    bpy.context.scene.render.filepath=str(studio.ASSETS/'stills'/(pose+'.webp'))
    bpy.ops.render.render(write_still=True)
    print('POSE', pose, flush=True)

def action(key, count):
    kit.reset(187+sum(ord(v) for v in key))
    getattr(craft if hasattr(craft, key) else scenery, key)()
    objects=kit.bake()
    photograph(objects, 14 if key=='galleon' else 9)
    by_name={o.name:o for o in objects}
    for level in range(count):
        if key=='span':
            for i in range(9): by_name['Span'+str(i)].hide_render=i>=level
        elif key=='galleon':
            for i in range(4): by_name['Crate'+str(i)].hide_render=i>=level
        elif key=='power':
            by_name['Coolant'].scale.z=.91-.68*level/3
            by_name['Charge'].scale.z=.15+.68*level/3
            for i in range(3):by_name['Pipe'+str(i)].hide_render=i>=level
        elif key=='keep':
            for i in range(3):by_name['Wing'+str(i)].scale.z=1 if i<level else .49
        elif key=='reliquary':
            for i in range(3):by_name['Bloom'+str(i)].hide_render=i>=level
        shoot(key+'-'+str(level))

def grove(key):
    kit.reset(203)
    bpy.ops.import_scene.gltf(filepath=str(studio.ASSETS/'models'/(key+'.glb')))
    objects=[item for item in bpy.context.scene.objects if item.type=='MESH']
    photograph(objects, 56 if key in ['lily','pond'] else 7, 500, 10)
    shoot(key)

if __name__=='__main__':
    names=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for key in ['lily','pond','lantern','drifting']:
        if not names or key in names: grove(key)
    for key,count in [('span',9),('power',4),('keep',3),('galleon',4),('reliquary',3)]:
        if not names or key in names:action(key,count)
    bpy.ops.wm.read_factory_settings(use_empty=True)
