# Generated from canonical GS Code scalar IR. Do not edit.
semantic_hash = "23414da3efbf729bc7fe49948fb3b70e6d0f482f60c8dfff153556c361f09e36"

class NativeCompiledPreconditionError(ValueError):
    pass

def f0(p0, p1):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument value")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument limit")
    if not (p1 >= 0x0):
        raise NativeCompiledPreconditionError("GS precondition failed for vector_coord")
    return (0x0 if (p0 < 0x0) else (p1 if (p0 > p1) else p0))

def f1(p0, p1):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument a")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument b")
    return (p0 if (p0 <= p1) else p1)

def f2(p0, p1):
    if type(p0) is not int:
        raise TypeError("Invalid GS argument a")
    if type(p1) is not int:
        raise TypeError("Invalid GS argument b")
    return (p0 if (p0 >= p1) else p1)

native_functions = {"vector_coord": f0, "vector_lower": f1, "vector_upper": f2}
