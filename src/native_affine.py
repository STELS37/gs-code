"""Retained affine path projection using exact generated GS arithmetic."""
from generated.native_affine import native_functions as k, semantic_hash

U = 1024
D = U*U
SLOTS = ("m11","m12","m21","m22","tx","ty")


def exact(value):
    if not isinstance(value, str):
        raise ValueError("Invalid exact affine component")
    negative = value.startswith("-")
    digits = value[1:] if negative else value
    if not digits or not digits.isascii() or not digits.isdecimal() or (len(digits)>1 and digits[0]=="0") or (negative and digits=="0"):
        raise ValueError("Invalid exact affine component")
    # Avoid Python's process-wide decimal conversion limit.
    result = 0
    for start in range(0,len(digits),9):
        part = digits[start:start+9]
        result = result*10**len(part)+int(part)
    return -result if negative else result


def rounded(n,d):
    if not d:
        raise ValueError("Zero geometry denominator")
    if d<0:
        n,d = -n,-d
    return -((-n+d//2)//d) if n<0 else (n+d//2)//d


CIRCLE = []
for q in range(4):
    for i in range(32):
        x,y,d = k["circle_x"](i,32),k["circle_y"](i,32),k["circle_den"](i,32)
        CIRCLE.append(((x,y),(-y,x),(-x,-y),(y,-x))[q]+(d,))


def local_points(kind, coords):
    a,b,c,d = (int(x*U) for x in coords)
    if kind=="line":
        return [(a,b),(c,d)]
    if kind=="rect":
        return [(a,b),(c,b),(c,d),(a,d)]
    return [(rounded((a+c)*den+(c-a)*x,2*den),
             rounded((b+d)*den+(d-b)*y,2*den)) for x,y,den in CIRCLE]


def intersection(a,b,axis,bound):
    other = 1-axis
    result = [0,0]
    result[axis] = bound
    result[other] = rounded(a[other]*(b[axis]-a[axis])+(b[other]-a[other])*(bound-a[axis]),b[axis]-a[axis])
    return tuple(result)


def clip(points,width,height,line):
    for axis,bound,sign in ((0,0,1),(0,width,-1),(1,0,1),(1,height,-1)):
        if not points:
            return points
        def inside(p):
            return (p[axis]-bound)*sign>=0
        if line:
            a,b = points
            ai,bi = inside(a),inside(b)
            if not ai and not bi:
                return []
            if not ai:
                points = [intersection(a,b,axis,bound),b]
            elif not bi:
                points = [a,intersection(a,b,axis,bound)]
        else:
            out = []
            a = points[-1]
            ai = inside(a)
            for b in points:
                bi = inside(b)
                if ai != bi:
                    out.append(intersection(a,b,axis,bound))
                if bi:
                    out.append(b)
                a,ai = b,bi
            points = out
    return points


def unique(points):
    out = []
    for p in points:
        if not out or out[-1]!=p:
            out.append(p)
    if len(out)>1 and out[0]==out[-1]:
        out.pop()
    return out


def area(points):
    return sum(k["affine_det"](a[0],a[1],b[0],b[1]) for a,b in zip(points,points[1:]+points[:1]))


class AffineShape:
    def __init__(self,scene,spec,slots):
        self.spec = spec
        self.values = [exact(slots[(spec["id"],key)] if "binding" in spec["transform"][key] else spec["transform"][key]["literal"]) for key in SLOTS]
        self.width,self.height = scene["width"]*D,scene["height"]*D
        self.line = spec["kind"]=="line"
        self.dirty = True
        self.local = self.previous = None
        self.vertices = self.local_bounds = None

    def set(self,slot,value):
        i = SLOTS.index(slot)
        value = exact(value)
        if value==self.values[i]:
            return False
        self.values[i] = value
        self.dirty = True
        return True

    def resolve(self,command=None):
        if command is None:
            command = self.local
        if command is None:
            raise ValueError("Missing local geometry")
        if not self.dirty and self.local==command:
            return None
        if self.local is None or self.local["coords"]!=command["coords"]:
            self.vertices = self.local_bounds = None
        self.local,self.dirty = command,False
        a,b,c,d,tx,ty = self.values
        points = []
        if command["visible"] and (self.line or k["affine_det"](a,b,c,d)!=0):
            def mapped(points):
                return [(k["affine_component"](a,b,x,y,tx),k["affine_component"](c,d,x,y,ty))
                        for x,y in points]
            if self.local_bounds is None:
                self.local_bounds = local_points("line" if self.line else "rect",command["coords"])
            bounds = mapped(self.local_bounds)
            outside = (all(p[0]<0 for p in bounds) or all(p[0]>self.width for p in bounds)
                       or all(p[1]<0 for p in bounds) or all(p[1]>self.height for p in bounds))
            if not outside:
                if self.spec["kind"]=="ellipse":
                    if self.vertices is None:
                        self.vertices = local_points("ellipse",command["coords"])
                    path = mapped(self.vertices)
                else:
                    path = bounds
                points = unique(clip(path,self.width,self.height,self.line))
                if (len(points)!=2 if self.line else len(points)<3 or area(points)==0):
                    points = []
        coords = [float(v)/D for p in points for v in p]
        result = dict(coords=coords,visible=bool(coords))
        if self.previous==result:
            return None
        self.previous = result
        return result
