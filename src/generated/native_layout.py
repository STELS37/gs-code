# Generated from canonical GS Code scalar IR. Do not edit.
semantic_hash = "6368746e90cea656674537524422148a7c73174912470e371a2dbef083d07f79"

class NativeCompiledPreconditionError(ValueError):
    pass

def f0():
    return 0xdc

def f1():
    return 0x10

def f2(p0, p1, p2):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument columns")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument minimum")
    if type(p2) is not int:
        raise TypeError("Invalid GS argument gap")
    if not (((p0 >= 0x1) and (p1 >= 0x1)) and (p2 >= 0x0)):
        raise NativeCompiledPreconditionError("GS precondition failed for grid_required")
    return ((p0 * (p1 + p2)) - p2)

def f3(p0, p1):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument requested")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument columns")
    if not ((p0 >= 0x1) and (p1 >= 0x1)):
        raise NativeCompiledPreconditionError("GS precondition failed for grid_span")
    return (p0 if (p0 <= p1) else p1)

def f4(p0, p1, p2):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument cursor")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument span")
    if type(p2) is not int:
        raise TypeError("Invalid GS argument columns")
    if not ((((p0 >= 0x0) and (p0 < p2)) and (p1 >= 0x1)) and (p1 <= p2)):
        raise NativeCompiledPreconditionError("GS precondition failed for grid_skip")
    return (0x0 if ((p0 + p1) <= p2) else (p2 - p0))

native_functions = {"grid_minimum": f0, "grid_gap": f1, "grid_required": f2, "grid_span": f3, "grid_skip": f4}
