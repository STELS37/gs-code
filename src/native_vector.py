"""Exact scene commands for native targets, with generated GS arithmetic."""
from generated.native_vector import native_functions as k, semantic_hash

COORDINATES = ("x1", "y1", "x2", "y2")


def bounded_coordinate(value, limit):
    # Same equivalence classes as the GS/JavaScript projection: parse only
    # values that could be within the finite viewport.
    if not isinstance(value, str):
        raise ValueError("Invalid vector coordinate")
    negative = value.startswith("-")
    digits = value[1:] if negative else value
    if not digits or not digits.isascii() or not digits.isdecimal() or (len(digits) > 1 and digits[0] == "0") or (negative and digits == "0"):
        raise ValueError("Invalid vector coordinate")
    representative = -1 if negative else limit+1 if len(digits) > len(str(limit)) else int(digits)
    return k["vector_coord"](representative, limit)


class VectorShape:
    def __init__(self, scene, spec, slots):
        self.spec = spec
        self.width, self.height = scene["width"], scene["height"]
        self.values = {key: slots[(spec["id"], key)] if "binding" in v else v["literal"]
                       for key, v in spec["coordinates"].items()}
        self.visible = slots.get((spec["id"], "visible"), True)
        self.previous = None

    def set(self, slot, value):
        if slot == "visible":
            if type(value) is not bool:
                raise ValueError("Invalid vector visibility")
            changed = self.visible != value
            self.visible = value
            return changed
        if slot not in self.values or not isinstance(value, str):
            raise ValueError("Invalid vector coordinate update")
        changed = self.values[slot] != value
        self.values[slot] = value
        return changed

    def resolve(self):
        p = [bounded_coordinate(self.values[key], self.height if i % 2 else self.width)
             for i, key in enumerate(COORDINATES)]
        if self.spec["kind"] != "line":
            a, b, c, d = p
            p = [k["vector_lower"](a, c), k["vector_lower"](b, d),
                 k["vector_upper"](a, c), k["vector_upper"](b, d)]
        shown = self.visible and ((p[0] != p[2] or p[1] != p[3]) if self.spec["kind"] == "line"
                                  else (p[0] != p[2] and p[1] != p[3]))
        command = dict(coords=p, visible=shown)
        if self.previous == command:
            return None
        self.previous = command
        return command
