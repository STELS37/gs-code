"""Native widget geometry adapter over the generated exact GS primitives."""
from generated.native_layout import native_functions as k, semantic_hash

DEFAULT_MINIMUM = k["grid_minimum"]()
DEFAULT_GAP = k["grid_gap"]()


class GridLayout:
    def __init__(self, columns, minimum=DEFAULT_MINIMUM, gap=DEFAULT_GAP, children=()):
        if type(columns) is not int or columns < 1 or type(minimum) is not int or minimum < 1 or type(gap) is not int or gap < 0:
            raise ValueError("Invalid grid policy")
        self.columns, self.minimum, self.gap = columns, minimum, gap
        self.items, self.ordered, self.dirty = {}, [], set()
        self.weight, self.current = 0, 0
        self.end = (0, 0)
        for child in children:
            self.add(child["id"], child.get("span", 1), child.get("visible", True))

    def add(self, ident, span=1, visible=True):
        if not isinstance(ident, str) or ident in self.items or type(span) is not int or not 1 <= span <= self.columns or type(visible) is not bool:
            raise ValueError("Invalid grid child")
        item = dict(id=ident, index=len(self.ordered), span=span, visible=visible,
                    committed=None, before=self.end, place=None)
        self.items[ident] = item
        self.ordered.append(item)
        if visible:
            self.weight += span
        self.dirty.add(item["index"])

    def set_visible(self, ident, value):
        item = self.items[ident]
        if type(value) is not bool:
            raise ValueError("Invalid grid visibility")
        if item["visible"] == value:
            return False
        item["visible"] = value
        self.weight += item["span"] if value else -item["span"]
        if item["committed"] == value:
            self.dirty.discard(item["index"])
        else:
            self.dirty.add(item["index"])
        return True

    def snapshot(self):
        return [dict(item["place"]) for item in self.ordered if item["place"] is not None]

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
        pending = [] if tracks_changed else sorted(self.dirty)
        i = 0 if tracks_changed else pending[0]
        row, col = (0, 0) if tracks_changed else self.ordered[i]["before"]
        p, visited = 0, 0
        placements, removed = [], []
        while i < len(self.ordered):
            item = self.ordered[i]
            if not tracks_changed:
                while p < len(pending) and pending[p] < i:
                    p += 1
                if (p == len(pending) or pending[p] != i) and item["before"] == (row, col):
                    if p == len(pending):
                        break
                    i = pending[p]
                    item = self.ordered[i]
                    row, col = item["before"]
            visited += 1
            item["before"] = (row, col)
            item["committed"] = item["visible"]
            if item["visible"]:
                span = k["grid_span"](item["span"], selected)
                if k["grid_skip"](col, span, selected):
                    row, col = row+1, 0
                place = dict(id=item["id"], row=row, column=col, span=span)
                if item["place"] != place:
                    item["place"] = place
                    placements.append(dict(place))
                col += span
                if col == selected:
                    row, col = row+1, 0
            elif item["place"] is not None:
                removed.append(item["id"])
                item["place"] = None
            i += 1
        if i == len(self.ordered):
            self.end = (row, col)
        self.current = selected
        self.dirty.clear()
        return dict(columns=selected, tracksChanged=tracks_changed, placements=placements, removed=removed, visited=visited)
