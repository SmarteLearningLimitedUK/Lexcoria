"""Lexcoria studio. Lighting and glTF export adapted from Matharia make.py."""
import argparse
from math import radians
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
import kit

ROOT=HERE.parents[1]
ASSETS=ROOT/'src'/'folio'
WORK=ROOT/'qa-artifacts'/'folio'/'editable'

def camera(distance=7.2, units=5., elevation=15., target=.2):
    scene = bpy.context.scene
    data = bpy.data.cameras.new('Portrait')
    view = bpy.data.objects.new('Portrait', data)
    scene.collection.objects.link(view)
    data.type = 'ORTHO'
    data.ortho_scale = units
    angle = radians(elevation)
    view.location = (0,-distance*kit.cos(angle),distance*kit.sin(angle)+target)
    view.rotation_euler = (Vector((0,0,target))-view.location).to_track_quat('-Z','Y').to_euler()
    scene.camera = view
    return view

def light(name,power,point,color,size=5):
    data = bpy.data.lights.new(name,'AREA')
    data.energy = power
    data.shape = 'DISK'
    data.size = size
    data.color = color
    lamp = bpy.data.objects.new(name,data)
    lamp.location = point
    lamp.rotation_euler = (-Vector(point)).to_track_quat('-Z','Y').to_euler()
    bpy.context.scene.collection.objects.link(lamp)

def studio(px=1024,samples=10):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = True
    scene.cycles.transparent_max_bounces = 3
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 4
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = px
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.quality = 96
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Very High Contrast'
    scene.world = bpy.data.worlds.new("Clouds")
    scene.world.color = (.16,.225,.38)
    scene.render.use_file_extension = True
    prefs = bpy.context.preferences.addons['cycles'].preferences
    if 'cpu' not in sys.argv:
        for device in ['OPTIX','METAL','HIP','CUDA']:
            try:
                prefs.compute_device_type=device
                available=prefs.get_devices_for_type(device)
                if not any(d.type==device for d in available):
                    continue
                for d in available:
                    d.use = d.type==device
                scene.cycles.device='GPU'
                break
            except (TypeError,RuntimeError):
                continue
    light('Late sun',1180,(4.2,-2.2,4.76),(1,.79,.49),2.15)
    light('Water bounce',134,(-2.4,-3.8,1.7),(.37,.68,1),4)
    light('Crown',950,(-1.5,3.1,4.3),(.93,.89,1),3.4)
    light('Aether',67,(0,-1,-3.1),(.11,.61,1),3)

def output(key,objects,opts):
    scene=bpy.context.scene
    if not opts.image:
        glb=ASSETS/'models'/(key+'.glb')
        glb.parent.mkdir(exist_ok=True,parents=True)
        bpy.ops.object.select_all(action='DESELECT')
        for ob in objects:ob.select_set(True)
        # GLTFLoader multiplies the base colour by COLOR_0. Use white in the
        # exported material rather than exporting a baked Cycles shader tree.
        for mat in bpy.data.materials:
            if mat.name not in kit.FINISHES:continue
            shader=mat.node_tree.nodes['Principled BSDF']
            for slot in ('Base Color','Emission Color'):
                for link in list(shader.inputs[slot].links):
                    mat.node_tree.links.remove(link)
            shader.inputs['Base Color'].default_value=(1,1,1,1)
            shader.inputs['Emission Strength'].default_value=0.
        bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,
                                  export_extras=False,export_yup=True,export_texcoords=False,
                                  export_vertex_color='ACTIVE',export_materials='EXPORT',
                                  export_animations=False,export_cameras=False,export_lights=False)
        for mat in bpy.data.materials:
            finish=kit.FINISHES.get(mat.name)
            if not finish:continue
            tree=mat.node_tree
            shader=tree.nodes['Principled BSDF']
            source=next(n for n in tree.nodes if n.type=='VERTEX_COLOR')
            tree.links.new(source.outputs["Color"],shader.inputs['Base Color'])
            if finish.glow:
                tree.links.new(source.outputs["Color"],shader.inputs['Emission Color'])
                shader.inputs["Emission Strength"].default_value=finish.glow
    # Analytic marble weathering, brushed metal and frosted mineral facets.
    # These native Cycles nodes are for the high-sample offline stills.
    for mat in bpy.data.materials:
        if mat.name not in ('masonry','gilt','lacquer','leaf','glass'):
            continue
        tree=mat.node_tree
        shader=tree.nodes['Principled BSDF']
        source=next(n for n in tree.nodes if n.type=='VERTEX_COLOR')
        coord=tree.nodes.new("ShaderNodeTexCoord")
        noise=tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs['Scale'].default_value=16 if mat.name!='gilt' else 36
        noise.inputs["Detail"].default_value=6.
        noise.inputs["Roughness"].default_value=.68
        tree.links.new(coord.outputs['Object'],noise.inputs['Vector'])
        ramp=tree.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position=.27
        ramp.color_ramp.elements[0].color=(.125,.17,.20,1.)
        ramp.color_ramp.elements[1].position=.63
        tree.links.new(noise.outputs['Fac'],ramp.inputs[0])
        stain=tree.nodes.new('ShaderNodeMixRGB')
        stain.blend_type='MULTIPLY'
        stain.inputs[0].default_value=.46 if mat.name in ('lacquer','gilt') else .85
        tree.links.new(source.outputs["Color"],stain.inputs[1])
        tree.links.new(ramp.outputs[0],stain.inputs[2])
        tree.links.new(stain.outputs[0],shader.inputs['Base Color'])
        bump=tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.69 if mat.name=='masonry' else .24
        bump.inputs['Distance'].default_value=.018 if mat.name=='masonry' else .006
        tree.links.new(noise.outputs["Fac"],bump.inputs['Height'])
        tree.links.new(bump.outputs[0],shader.inputs['Normal'])
    if opts.save:
        WORK.mkdir(parents=True,exist_ok=True)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(WORK/(key+'.blend')),compress=True)
    if not opts.model:
        still=ASSETS/'stills'/(key+'.webp')
        still.parent.mkdir(exist_ok=True,parents=True)
        scene.render.filepath=str(still)
        bpy.ops.render.render(write_still=True)
    print('REALM',key,'vertices',sum(len(ob.data.vertices) for ob in objects),flush=True)
