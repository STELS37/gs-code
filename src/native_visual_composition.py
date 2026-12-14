"""Evaluate compiler-owned affine composition plans; no Python solver."""
from fractions import Fraction

MAX_SAFE = (1 << 53)-1


def _integer(value):
    # Avoid Python's decimal-to-int digit cap for exact generated coefficients.
    negative = value.startswith("-")
    digits = value[1:] if negative else value
    n = 0
    for i in range(0, len(digits), 9):
        chunk = digits[i:i+9]
        n = n*10**len(chunk)+int(chunk)
    return -n if negative else n


def _formula(f, env):
    return (Fraction(_integer(f["constant"]))+
            sum((_integer(n)*env[key] for key,n in f["terms"]), Fraction(0)))/_integer(f["denominator"])


def _axis(axis, env):
    if any(_formula(f, env) for f in axis["conditions"]) or any(_formula(f,env)<0 for f in axis.get("bounds",[])):
        return None
    return {key:_formula(f, env) for key,f in axis["solutions"]}


def _round(value):
    n,d = value.numerator,value.denominator
    q = (2*n+d)//(2*d)
    return q if -MAX_SAFE<=q<=MAX_SAFE else None


def resolve_composition(plan, ids, width, measure, visible):
    if plan["schema"]!="gs-code/native-composition-v1" or type(width) is not int or not 0<width<=MAX_SAFE:
        raise ValueError("Invalid measured composition environment")
    shown = {ident:bool(visible(ident)) for ident in ids}
    errors = []
    env = {"frame.width":Fraction(width)}
    measured_key,measured = None,None
    for layout in plan["layouts"]:
        minimum = layout["minWidth"]
        if width<minimum:
            continue
        synthesis = layout.get("synthesis")
        variants = [*synthesis["candidates"],dict(id="",score="0",preferences=[],
                    horizontalPlan=0,verticalPlan=0)] if synthesis else [layout]
        for candidate in variants:
            interval = candidate.get("interval")
            if interval and not interval["minWidth"]<=width<=interval["maxWidth"]:
                continue
            def axis_plan(key):
                if not synthesis:
                    return layout[key]
                ref = candidate[key+"Plan"]
                return layout[key] if ref==0 else synthesis[key+"Plans"][ref-1]
            h = _axis(axis_plan("horizontal"),env)
            def reason(message):
                errors.append(dict(minWidth=minimum,reason=message,**({"candidate":candidate["id"]} if synthesis else {})))
            if h is None:
                reason("horizontal relations disagree at this width")
                continue
            sizes = []
            for ident in ids:
                l,r = h[ident+".left"],h[ident+".right"]
                left,right = _round(l),_round(r)
                if l<0 or r>width or r-l<1 or left is None or right is None or right<=left:
                    break
                sizes.append(dict(id=ident,left=left,width=right-left,visible=shown[ident]))
            if len(sizes)!=len(ids):
                reason("horizontal region does not fit")
                continue
            key = tuple((s["id"],s["width"],s["visible"]) for s in sizes)
            if key != measured_key:
                measured = measure(sizes)
                measured_key = key
            heights = measured
            inputs = dict(env,**h)
            for ident in ids:
                height = heights[ident] if shown[ident] else 0
                if type(height) is not int or not 0<=height<=MAX_SAFE:
                    raise ValueError("Invalid intrinsic height for "+ident)
                inputs[ident+".natural"] = Fraction(height)
                inputs[ident+".spacing"] = Fraction(plan["gap"] if shown[ident] else 0)
            v = _axis(axis_plan("vertical"),inputs)
            if v is None:
                reason("vertical relations disagree with measured content")
                continue
            places,height = [],0
            for s in sizes:
                ident = s["id"]
                t,b = v[ident+".top"],v[ident+".bottom"]
                top,bottom = _round(t),_round(b)
                natural = inputs[ident+".natural"]
                if t<0 or b-t<natural or top is None or bottom is None or bottom-top<natural:
                    break
                places.append(dict(id=ident,x=s["left"],y=top,width=s["width"],height=bottom-top,visible=s["visible"]))
                if s["visible"]:
                    height = max(height,bottom)
            if len(places)!=len(ids):
                reason("vertical region does not fit measured content")
                continue
            result = dict(status="placed",minWidth=minimum,height=height,placements=places,diagnostics=errors)
            if synthesis:
                result["selection"] = {k:candidate[k] for k in ("id","score","preferences")}
            return result
    return dict(status="unresolved",diagnostics=errors or [dict(reason="no arrangement matches this width")])
