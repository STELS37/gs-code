# Generated from canonical GS Code scalar IR. Do not edit.
semantic_hash = "028169fed0b5ae25d5bfe5b9f9fb3183fb10657daeccc7cf64505fb444d63054"

class NativeCompiledPreconditionError(ValueError):
    pass

def f0(p0, p1, p2, p3, p4):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument a")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument b")
    if type(p2) is not int:
        raise TypeError("Invalid GS argument x")
    if type(p3) is not int:
        raise TypeError("Invalid GS argument y")
    if type(p4) is not int:
        raise TypeError("Invalid GS argument t")
    return (((p0 * p2) + (p1 * p3)) + (0x100000 * p4))

def f1(p0, p1, p2, p3):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument a")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument b")
    if type(p2) is not int:
        raise TypeError("Invalid GS argument c")
    if type(p3) is not int:
        raise TypeError("Invalid GS argument d")
    return ((p0 * p3) - (p1 * p2))

def f2(p0, p1):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument n")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument s")
    return ((p1 - p0) * (p1 + p0))

def f3(p0, p1):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument n")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument s")
    return ((p0 * p1) + (p0 * p1))

def f4(p0, p1):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument n")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument s")
    return ((p1 * p1) + (p0 * p0))

def f5(p0, p1):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument n")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument s")
    return ((f2(p0, p1) * f2(p0, p1)) + (f3(p0, p1) * f3(p0, p1)))

native_functions = {"affine_component": f0, "affine_det": f1, "circle_x": f2, "circle_y": f3, "circle_den": f4, "circle_radius": f5}
