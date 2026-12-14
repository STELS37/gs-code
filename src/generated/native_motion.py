# Generated from canonical GS Code scalar IR. Do not edit.
semantic_hash = "263c5ce7c617435c0eb2f86d24bdf0971640c9b1ce27374fcbc0cc33767dad56"

class NativeCompiledPreconditionError(ValueError):
    pass

def f0(p0):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument t")
    if not ((p0 >= 0x0) and (p0 <= 0x400)):
        raise NativeCompiledPreconditionError("GS precondition failed for motion_linear")
    return (p0 * 0x100000)

def f1(p0):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument t")
    if not ((p0 >= 0x0) and (p0 <= 0x400)):
        raise NativeCompiledPreconditionError("GS precondition failed for motion_smooth")
    return ((p0 * p0) * (0xc00 - (0x2 * p0)))

def f2(p0, p1, p2):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument a")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument b")
    if type(p2) is not int:
        raise TypeError("Invalid GS argument w")
    if not ((p2 >= 0x0) and (p2 <= 0x40000000)):
        raise NativeCompiledPreconditionError("GS precondition failed for motion_mix")
    return ((p0 * 0x40000000) + ((p1 - p0) * p2))

native_functions = {"motion_linear": f0, "motion_smooth": f1, "motion_mix": f2}
