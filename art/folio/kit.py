"""Small Blender mesh builder for the Matharia landscape miniatures.

Author coordinates are metres, X across the screen, Z up. Geometry is batched
by motion group. All surface variation travels with the vertices into glTF.
Run with the Blender 4.5 LTS Python module, or blender -b -t 5 -P make.py -- ...
"""
from collections import defaultdict
from dataclasses import dataclass
from math import sin, cos, pi, tau, sqrt
from random import Random
from functools import lru_cache

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

rng = Random()
pick = rng.choice
u = rng.uniform

@lru_cache(None)
def rgb(col):
    return tuple((int(col[i:i+2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))

def tint(col, scale):
    return tuple(min(1, max(.001, c * scale)) for c in (rgb(col) if isinstance(col, str) else col))

@dataclass(frozen=True)
class Finish:
    rough: float
    metal: float = 0.
    glow: float = 0.

FINISHES = {
    "masonry": Finish(.74),
    "gilt": Finish(.29, .77),
    "lacquer": Finish(.25, .32),
    "light": Finish(.21, 0., 2.2),
    "glass": Finish(.16, .14, .32),
    "leaf": Finish(.85),
    "fall": Finish(.28, .08, .47)
}

@lru_cache(None)
def material(kind):
    finish = FINISHES[kind]
    mat = bpy.data.materials.new(name=kind)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes["Principled BSDF"]
    shader.inputs["Metallic"].default_value = finish.metal
    shader.inputs["Roughness"].default_value = finish.rough
    vertex = tree.nodes.new("ShaderNodeVertexColor")
    vertex.layer_name = "Pigment"
    tree.links.new(vertex.outputs["Color"], shader.inputs["Base Color"])
    if finish.glow:
        # Keep a little of the base colour in the emissive component in Cycles.
        tree.links.new(vertex.outputs["Color"], shader.inputs["Emission Color"])
        shader.inputs["Emission Strength"].default_value = finish.glow
    return mat

class Batch:
    def __init__(self):
        self.verts = []
        self.faces = []
        self.colours = []
        self.kinds = []
        self.shades = []

    def face(self, ids, color, kind, roughness=0.):
        self.faces.append(tuple(ids))
        self.colours.append(tint(color, u(1-roughness,1+roughness) if roughness else 1.))
        self.kinds.append(kind)

    def ring_solid(self, rings, color, kind, variation, smooth=False, caps=True):
        step = len(rings[0])
        start = len(self.verts)
        for ring in rings:
            self.verts.extend(ring)
        if caps:
            self.face(reversed(range(start,start+step)),color,kind)
        for j in range(len(rings)-1):
            for i in range(step):
                a = start+j*step+i
                b = start+j*step+(i+1)%step
                if smooth:
                    self.shades.append(len(self.faces))
                self.face([a,b,b+step,a+step], color, kind, variation)
        if caps:
            k = start + (len(rings)-1)*step
            self.face(range(k,k+step),color,kind)

    def create(self, name, bvh, origin):
        mesh = bpy.data.meshes.new(name)
        obj = bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = origin
        mesh.from_pydata([Vector(p)-Vector(origin) for p in self.verts],[],self.faces)
        mesh.update()
        for i in self.shades:
            mesh.polygons[i].use_smooth = True
        palette = sorted(set(self.kinds))
        for kind in palette:
            mesh.materials.append(material(kind))
        colors = mesh.color_attributes.new(name="Pigment", type="BYTE_COLOR",domain="CORNER")
        # Hemispherical contact occlusion in object space. No per-frame shadows
        # or texture atlases are required on a phone. Sample near the vertex
        # but slightly inside its face to avoid self-intersection at seams.
        directions = [Vector((cos(i*2.39996)*sqrt(1-z*z),sin(i*2.39996)*sqrt(1-z*z),z))
                      for i in range(18) for z in [(i+.5)/9-1]]
        for i,face in enumerate(mesh.polygons):
            kind = self.kinds[i]
            face.material_index = palette.index(kind)
            col = self.colours[i]
            normal = face.normal
            rays = [r for r in directions if normal.dot(r)>.17] if bvh and kind not in ('light','fall') else []
            center = face.center + Vector(origin)
            contact = normal*.003
            for li in face.loop_indices:
                v = Vector(self.verts[mesh.loops[li].vertex_index])
                start = v.lerp(center,.12)+contact
                ao = 0.
                for r in rays:
                    d = bvh.ray_cast(start,r,.44)[3]
                    if d is not None:
                        ao += 1-d/.44
                weight = max(.24,1-ao/max(1,len(rays))*.95)
                colors.data[li].color = (*tint(col,weight),1.)
        return obj

batches = defaultdict(Batch)
pivots = {}
active = "Relief"

def group(name="Relief", origin=(0,0,0)):
    global active
    active = name
    pivots[name] = origin

def reset(seed):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    batches.clear()
    pivots.clear()
    material.cache_clear()
    rng.seed(seed)
    group()

def bake(occlusion=True):
    vs,fs = [],[]
    for key,b in batches.items():
        if key in ('Relief','Housing'):
            base = len(vs)
            fs.extend(tuple(base+j for j in f) for f in b.faces)
            vs.extend(b.verts)
    tree = BVHTree.FromPolygons(vs,fs) if occlusion and vs else None
    return [b.create(key,tree if key in ('Relief','Housing') else None,pivots[key]) for key,b in batches.items() if b.faces]

def lathe(at,levels,col,kind="masonry",sides=12,angle=0.,variation=.04,smooth=False,aspect=1):
    x,y,z = at
    rings = [[(x+r*cos(a),y+r*sin(a)*aspect,z+h)
              for i in range(sides) for a in (angle+i*tau/sides,)] for h,r in levels]
    batches[active].ring_solid(rings,col,kind,variation,smooth)

def pillar(x,y,z,r,h,col,kind="masonry",sides=12,top=None,bead=0.,angle=0.,smooth=False):
    top = r if top is None else top
    b = min(bead,h*.32,r*.35,top*.35)
    profile = [(0,r-b),(b,r),(h-b,top),(h,top-b)] if b else [(0,r),(h,top)]
    lathe((x,y,z),profile,col,kind,sides,angle,.025,smooth)

def slab(x,y,z,w,d,h,col,kind="masonry",angle=0,bevel=0):
    # z at base. Chamfered corners and a chamfered top catch the key light.
    c,s = cos(angle),sin(angle)
    a,b = w*.5,d*.5
    r = min(a*.45,b*.45,h*.8,bevel)
    def ring(i,t):
        lx,ly = a-i,b-i
        verts = [(-lx,-ly),(lx,-ly),(lx,ly),(-lx,ly)] if r==0 else [
            (-lx+r,-ly),(lx-r,-ly),(lx,-ly+r),(lx,ly-r),
            (lx-r,ly),(-lx+r,ly),(-lx,ly-r),(-lx,-ly+r)]
        return [(x+c*dx-s*dy,y+s*dx+c*dy,z+t) for dx,dy in verts]
    rings = [ring(0,0),ring(0,h-r),ring(r*.75,h)] if r else [ring(0,0),ring(0,h)]
    batches[active].ring_solid(rings,col,kind,.035)

def rod(a,b,r,col,kind="masonry",n=7,r2=None):
    v = (Vector(b)-Vector(a)).normalized()
    t = v.orthogonal().normalized()
    k = v.cross(t)
    rings = [[tuple(Vector(mid)+(t*cos(j*tau/n)+k*sin(j*tau/n))*radius) for j in range(n)]
             for mid,radius in ((a,r),(b,r if r2 is None else r2))]
    batches[active].ring_solid(rings,col,kind,.04)

def band(center,radius,thick,col,kind="gilt",plane='xz',segments=48,section=6):
    # Closed torus. Plane is given in Blender space.
    cx,cy,cz = center
    def vertex(a,b):
        r = radius+thick*cos(b)
        x,y,z = r*cos(a),r*sin(a),thick*sin(b)
        if plane=='xz': y,z = -z,y
        if plane=='yz': x,y,z = z,x,y
        return cx+x,cy+y,cz+z
    rings = [[vertex(i*tau/segments,-j*tau/section) for j in range(section)] for i in range(segments+1)]
    batches[active].ring_solid(rings,col,kind,0.,True,False)

def rock(x,y,z,r,d,h,col,kind='masonry',n=7,lean=0,variance=.17):
    offset = u(0,pi)
    sides = [u(.8,1.15) for i in range(n)]
    rings = []
    for t,rad in ((0,.57),(.32,1.),(.82,.88),(1.,.51)):
        ring=[]
        for i in range(n):
            angle = tau*i/n+offset+u(-.13,.13)
            size = rad*sides[i]*u(.9,1.08)
            ring.append((x+cos(angle)*r*size+lean*t,y+sin(angle)*d*size,z+h*(t+u(-.045,.045))))
        rings.append(ring)
    batches[active].ring_solid(rings,col,kind,variance)

def gem(x,y,z,r,h,col,lean=0.,n=6,kind='glass'):
    phase = u(0,tau)
    rings=[]
    for t,size in ((0,.72),(.12,1.),(.7,.87),(1,.02)):
        ring=[]
        for i in range(n):
            a = tau*i/n+phase
            ring.append((x+r*cos(a)*size+t*lean,y+r*sin(a)*size,z+h*t))
        rings.append(ring)
    batches[active].ring_solid(rings,col,kind,.28)

def ribbon(points,col,kind='fall',*,front_only=False):
    # A thin double-sided silk, strap or stream following the point pairs.
    b = batches[active]
    start = len(b.verts)
    for pair in points:
        b.verts.extend(pair)
    for i in range(start,len(b.verts)-2,2):
        q = (i,i+1,i+3,i+2)
        # Three renders the water from both sides. A single outward face
        # avoids duplicate polygons on the upstage waterfalls.
        if not front_only:b.face(q,col,kind,.11)
        b.face(reversed(q),col,kind,.11)
