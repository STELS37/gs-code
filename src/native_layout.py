"""Native widget geometry adapter over the generated exact GS primitives."""
from generated.native_layout import native_functions as k, semantic_hash

DEFAULT_MINIMUM = k["grid_minimum"]()
DEFAULT_GAP = k["grid_gap"]()


class GridLayout:
    def __init__(self, columns, minimum=DEFAULT_MINIMUM, gap=DEFAULT_GAP, children=()):
        if type(columns) is not int or columns < 1 or type(minimum) is not int or minimum < 1 or type(gap) is not int or gap < 0:
            raise ValueError("Invalid grid policy")
        self.columns, self.minimum, self.gap = columns, minimum, gap
        self.items = {}
        self.weight = 0
        self.dirty = True
        self.current = 0
        self.previous = {}
        for child in children:
            self.add(child["id"], child.get("span", 1), child.get("visible", True))

    def add(self, ident, span=1, visible=True):
        if not isinstance(ident, str) or ident in self.items or type(span) is not int or not 1 <= span <= self.columns or type(visible) is not bool:
            raise ValueError("Invalid grid child")
        self.items[ident] = [span, visible]
        if visible:
            self.weight += span
        self.dirty = True

    def set_visible(self, ident, value):
        span, old = self.items[ident]
        if type(value) is not bool:
            raise ValueError("Invalid grid visibility")
        if old == value:
            return False
        self.items[ident][1] = value
        self.weight += span if value else -span
        self.dirty = True
        return True

    def reflow(self, width):
        if type(width) is not int or width < 0:
            raise ValueError("Invalid grid width")
        low, high = 1, min(self.columns, self.weight)
        while low < high:
            mid = (low+high+1)//2
            if k["grid_required"](mid, self.minimum, self.gap) <= width:
                low = mid
            else:
                high = mid-1
        selected = low
        tracks_changed = self.current != selected
        if not tracks_changed and not self.dirty:
            return dict(columns=selected, tracksChanged=False, placements=[], removed=[], visited=0)
        row, col = 0, 0
        next_places, placements = {}, []
        for ident, (requested, visible) in self.items.items():
            if not visible:
                continue
            span = k["grid_span"](requested, selected)
            if k["grid_skip"](col, span, selected):
                row, col = row+1, 0
            place = dict(id=ident, row=row, column=col, span=span)
            next_places[ident] = place
            if self.previous.get(ident) != place:
                placements.append(place)
            col += span
            if col == selected:
                row, col = row+1, 0
        removed = [ident for ident in self.previous if ident not in next_places]
        self.current, self.previous, self.dirty = selected, next_places, False
        return dict(columns=selected, tracksChanged=tracks_changed, placements=placements, removed=removed, visited=len(self.items))
