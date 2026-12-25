"""Native Tk presentation target. No application logic or HTTP server."""
import json
import os
import queue
import sys
import threading
import time
import tkinter as tk
from tkinter import ttk
from tkinter import font as tkfont
from native_layout import GridLayout, DEFAULT_MINIMUM, DEFAULT_GAP, semantic_hash as LAYOUT_HASH
def resolve_composition(plan, ids, width, measure, visible):
    """Fail-closed stub: src/native_visual_composition.py was retired (f7be4385)."""
    return dict(status="unresolved", diagnostics=[dict(reason="E_MODULE_REMOVED: native_visual_composition retired")])
from native_vector import VectorShape, semantic_hash as VECTOR_HASH
from native_motion import Motion, MotionIndex, semantic_hash as MOTION_HASH
from native_affine import AffineShape, SLOTS as AFFINE_SLOTS, semantic_hash as AFFINE_HASH


SCHEMA = "gs-code/native-renderer-v1"
PALETTES = {
    "light": dict(background="#f1f5f6", surface="#ffffff", ink="#183033",
                  muted="#54686c", line="#d5e1e3", input="#f7f9fa"),
    "dark": dict(background="#101a1e", surface="#1c2b30", ink="#edf5f6",
                 muted="#adc1c5", line="#35494f", input="#142127"),
}


def blend(a, b, amount):
    return "#" + "".join(f"{round(int(a[i:i+2],16)*(1-amount)+int(b[i:i+2],16)*amount):02x}"
                         for i in (1, 3, 5))


def text_value(value):
    if isinstance(value, bool):
        return "true" if value else "false"
    return json.dumps(value,ensure_ascii=False,separators=(",",":")) if isinstance(value,list) else str(value)


class Layout:
    """Project canonical placements onto native widgets, changing only deltas."""
    def __init__(self, frame, columns=1, minimum=DEFAULT_MINIMUM, gap=DEFAULT_GAP):
        self.frame = frame
        self.gap = gap
        self.plan = GridLayout(columns, minimum, gap)
        self.items = {}
        self.last = None
        self.used_columns = 0
        frame.bind("<Configure>", self.reflow, add="+")

    def add(self, item):
        self.items[item["id"]] = item
        self.plan.add(item["id"], item.get("span", 1), item["visible"])

    def set_visible(self, item, visible):
        item["visible"] = visible
        self.plan.set_visible(item["id"], visible)

    def reflow(self, event=None):
        delta = self.plan.reflow(self.frame.winfo_width())
        cols = delta["columns"]
        if delta["tracksChanged"]:
            for col in range(max(cols, self.used_columns)):
                self.frame.grid_columnconfigure(col, weight=int(col < cols), uniform="gs" if col < cols else "")
            self.used_columns = cols
        for ident in delta["removed"]:
            self.items[ident]["root"].grid_remove()
        # A track-count change can also change the last-column padding of
        # otherwise stable placements, so refresh those native geometry hints.
        places = self.plan.snapshot() if delta["tracksChanged"] else delta["placements"]
        for p in places:
            row, col, span = p["row"], p["column"], p["span"]
            self.items[p["id"]]["root"].grid(row=row, column=col, columnspan=span, sticky="nsew",
                padx=(0 if col == 0 else self.gap//2, 0 if col+span == cols else self.gap-self.gap//2),
                pady=(0 if row == 0 else self.gap, 0))
        self.last = (cols,)


class CompositionLayout:
    """Measure native content and evaluate the same compiled spatial relations."""
    def __init__(self, frame, spec, notice):
        self.frame = frame
        self.spec = spec
        self.notice = notice
        self.items = {}
        self.timer = None
        self.running = False
        self.signature = None
        self.result = None
        self.stack = None
        frame.bind("<Configure>", self.reflow, add="+")

    def add(self, item):
        self.items[item["anchor"]] = item
        item["root"].bind("<Configure>", self.reflow, add="+")

    def set_visible(self, item, visible):
        item["visible"] = visible
        self.signature = None
        self.reflow()

    def fingerprint(self):
        return (self.frame.winfo_width(), tuple((item["visible"],item["root"].winfo_width(),
                  item["root"].winfo_reqheight()) for item in self.items.values()))

    def reflow(self, event=None):
        if not self.running and self.timer is None:
            self.timer = self.frame.after_idle(self.perform)

    def perform(self):
        self.timer = None
        if not self.frame.winfo_exists() or self.running:
            return
        width = self.frame.winfo_width()
        if width<=1 or self.signature==self.fingerprint():
            return
        self.running = True
        try:
            def measure(sizes):
                for s in sizes:
                    root = self.items[s["id"]]["root"]
                    if s["visible"]:
                        root.place(x=s["left"],y=0,width=s["width"],height="")
                    else:
                        root.place_forget()
                # Apply width-constrained wrapping and native child geometry
                # before observing natural height. No user events are pumped.
                self.frame.update_idletasks()
                return {s["id"]:self.items[s["id"]]["root"].winfo_reqheight() for s in sizes if s["visible"]}
            result = resolve_composition(self.spec, list(self.items), width, measure,
                                         lambda ident:self.items[ident]["visible"])
            if result["status"]=="placed":
                places,height = result["placements"],result["height"]
                self.notice.pack_forget()
            else:
                self.notice.configure(text="Composition unresolved: "+"; ".join(d["reason"] for d in result["diagnostics"]))
                self.notice.pack(fill="x",before=self.frame,pady=(0,8))
                sizes = [dict(id=i,left=0,width=width,visible=item["visible"]) for i,item in self.items.items()]
                heights = measure(sizes)
                places,height = [],0
                for s in sizes:
                    if not s["visible"]:
                        continue
                    if places:
                        height += self.spec["gap"]
                    h = heights[s["id"]]
                    places.append(dict(id=s["id"],x=0,y=height,width=width,height=h,visible=True))
                    height += h
            self.frame.configure(height=max(1,height))
            for p in places:
                item = self.items[p["id"]]
                if p["visible"]:
                    item["root"].place(x=p["x"],y=p["y"],width=p["width"],height=max(1,p["height"]))
                else:
                    item["root"].place_forget()
            stack = tuple(i for i in sorted(self.items,key=lambda i:self.items[i]["layer"]) if self.items[i]["visible"])
            if stack!=self.stack:
                for ident in stack:
                    self.items[ident]["root"].lift()
                self.stack = stack
            self.result = result
            self.frame.update_idletasks()
            self.signature = self.fingerprint()
        finally:
            self.running = False


class CollectionLayout:
    """Retain each native widget tree by the host's exact occurrence key."""
    def __init__(self, frame, gap, driver, ident=None, window=None):
        self.frame,self.gap,self.driver = frame,gap,driver
        self.rows = {}
        self.keys = []
        self.ident,self.window = ident,window
        self.drafts = {}
        frame.grid_columnconfigure(0,weight=1)
        if window is not None:
            navigation=driver.frame(frame.master,"background")
            navigation.pack(fill="x",before=frame,pady=(0,8))
            self.status=driver.label(navigation,"","muted","background")
            self.status.pack(side="left")
            self.jump=tk.StringVar(driver.root,"1")
            entry=ttk.Entry(navigation,width=8,textvariable=self.jump)
            entry.pack(side="left",padx=4)
            self.go=ttk.Button(navigation,text="Go",command=self.seek)
            self.previous=ttk.Button(navigation,text="Previous",command=lambda:self.request_window(max(0,self.window["start"]-self.window["size"])))
            self.following=ttk.Button(navigation,text="Next",command=lambda:self.request_window(self.window["start"]+self.window["size"]))
            for button in (self.go,self.previous,self.following):
                button.pack(side="left",padx=2)
            entry.bind("<Return>",lambda _:self.seek())
            self.update_window()

    def seek(self):
        try:
            start=int(self.jump.get())-1
        except ValueError:
            return
        if 0<=start<self.window["count"]:
            self.request_window(start)

    def request_window(self,start):
        if self.driver.pending is None and not self.driver.refresh_required:
            self.driver.request({"type":"collection-window","revision":self.driver.revision,"collection":self.ident,"start":start})

    def update_window(self):
        w=self.window
        self.status.configure(text=f'{w["start"]+1 if w["count"] else 0}–{min(w["count"],w["start"]+w["size"])} / {w["count"]}')
        self.jump.set(str(w["start"]+1))
        self.set_busy()

    def set_busy(self):
        if self.window is None:
            return
        w=self.window
        blocked=self.driver.pending is not None or self.driver.refresh_required
        for button,enabled in ((self.go,w["count"]>0),(self.previous,w["start"]>0),(self.following,w["start"]+w["size"]<w["count"])):
            button.configure(state="normal" if enabled and not blocked else "disabled")

    def add(self, instance):
        key = instance["key"]
        row = self.driver.frame(self.frame,"background")
        layout = Layout(row,gap=self.gap)
        ids = []
        def visit(spec):
            ids.append(spec["id"])
            for child in spec.get("children",[]):
                visit(child)
        for spec in instance["children"]:
            visit(spec)
        for slot in instance["slots"]:
            self.driver.slots[(slot["id"],slot["slot"])] = slot["value"]
        for spec in instance["children"]:
            self.driver.build(spec,layout)
        layout.reflow()
        self.rows[key] = dict(root=row,ids=ids,slot_keys=[(slot["id"],slot["slot"]) for slot in instance["slots"]],position=None)
        for ident,values in self.drafts.get(key,{}).items():
            for name,value in values.items():
                self.driver.nodes[ident]["controls"][name].set(value)

    def remove(self,key,preserve=False):
        row = self.rows.pop(key)
        retired = set(row["ids"])
        if preserve:
            draft={}
            for ident in retired:
                item=self.driver.nodes[ident]
                if "controls" not in item:
                    continue
                values={}
                for name,control in item["controls"].items():
                    ptype=item["parameter_types"][name]
                    default=False if ptype=="bool" else "0" if ptype=="int" else "[]" if ptype=="ints" else ""
                    value=control.get()
                    if value!=default:
                        values[name]=value
                if values:
                    draft[ident]=values
            if draft:
                self.drafts[key]=draft
            else:
                self.drafts.pop(key,None)
        for ident in retired:
            item = self.driver.nodes.pop(ident)
            child_layout = item.get("children")
            if isinstance(child_layout,CompositionLayout) and child_layout.timer is not None:
                self.driver.root.after_cancel(child_layout.timer)
            self.driver.motion_index.active.pop(ident,None)
            self.driver.raster_scenes.pop(ident,None)
            self.driver.raster_sizes.pop(ident,None)
        for slot in row["slot_keys"]:
            del self.driver.slots[slot]
        row["root"].destroy()

    def arrange(self,keys):
        self.keys = keys
        for i,key in enumerate(keys):
            row = self.rows[key]
            if row["position"]!=i:
                row["root"].grid(row=i,column=0,sticky="nsew",pady=(self.gap if i else 0,0))
                row["position"]=i

    def initialize(self,instances):
        for instance in instances:
            self.add(instance)
        self.arrange([i["key"] for i in instances])

    def apply(self,change):
        retired=set(change.get("retired",[]))
        for key in retired:
            self.drafts.pop(key,None)
        for key in change["removed"]:
            self.remove(key,self.window is not None and key not in retired)
        for instance in change["added"]:
            self.add(instance)
        self.arrange(change["keys"])
        if self.window is not None:
            self.window=change["window"]
            self.update_window()


class CanvasScene:
    """Native Canvas target: stable item identities and dirty-command painting."""
    def __init__(self, canvas, spec, driver):
        self.canvas = canvas
        self.driver = driver
        self.spec = spec
        self.items = {}
        self.size = None
        canvas.bind("<Configure>", self.resize, add="+")

    def add(self, shape, slots):
        model = VectorShape(self.spec, shape, slots)
        color = shape["color"]
        if "transform" in shape and shape["kind"] != "line":
            handle = self.canvas.create_polygon(0, 0, 0, 0, 0, 0, fill=color, outline="", state="hidden")
        elif shape["kind"] == "rect":
            handle = self.canvas.create_rectangle(0, 0, 0, 0, fill=color, outline="", state="hidden")
        elif shape["kind"] == "ellipse":
            handle = self.canvas.create_oval(0, 0, 0, 0, fill=color, outline="", state="hidden")
        elif shape["kind"] == "line":
            handle = self.canvas.create_line(0, 0, 0, 0, fill=color, capstyle="butt", state="hidden")
        else:
            raise ValueError("Unknown vector shape")
        item = dict(id=shape["id"], label=shape["id"], vector=model, scene=self, handle=handle)
        self.items[shape["id"]] = item
        item["command"] = model.resolve()
        if "transform" in shape:
            item["affine"] = AffineShape(self.spec, shape, slots)
        if "motion" in shape:
            item["motion"] = Motion(shape, item["command"], model.visible)
        self.paint(item)
        return item

    def resize(self, event):
        width, height = event.width, event.height
        logical_w, logical_h = self.spec["width"], self.spec["height"]
        preferred = max(1, min(self.canvas.winfo_screenheight(), round(width*logical_h/logical_w)))
        if int(self.canvas.cget("height")) != preferred:
            self.canvas.configure(height=preferred)
        if self.size == (width, height):
            return
        self.size = (width, height)
        for item in self.items.values():
            self.paint(item)

    def update(self, item, now):
        model = item["vector"]
        command = model.resolve()
        if "motion" in item:
            command = item["motion"].retarget(model.previous, model.visible, now, self.driver.motion_reduced.get())
            self.driver.motion_index.track(item["id"], item["motion"])
        if command is not None:
            item["command"] = command
        if command is not None or "affine" in item:
            self.paint(item)

    def paint(self, item):
        command = item["command"]
        if command is None:
            return
        if "affine" in item:
            affine = item["affine"]
            affine.resolve(command)
            command = affine.previous
        width, height = self.size or (1, 1)
        logical_w, logical_h = self.spec["width"], self.spec["height"]
        scale = min(width/logical_w, height/logical_h)
        ox, oy = (width-logical_w*scale)/2, (height-logical_h*scale)/2
        coords = tuple(value*scale+(oy if i % 2 else ox) for i, value in enumerate(command["coords"]))
        visible = "normal" if command["visible"] else "hidden"
        if coords and item.get("pixels") != coords:
            self.canvas.coords(item["handle"], *coords)
            item["pixels"] = coords
        if item.get("display") != visible:
            self.canvas.itemconfigure(item["handle"], state=visible)
            item["display"] = visible
        if item["vector"].spec["kind"] == "line":
            # Beyond the physical diagonal, further stroke expansion is
            # indistinguishable in a clipped viewport.
            stroke = min(max(1, item["vector"].spec["stroke"]*scale), 2*(width+height))
            if item.get("stroke") != stroke:
                self.canvas.itemconfigure(item["handle"], width=stroke)
                item["stroke"] = stroke


class RasterCanvasScene:
    """Display host-rasterized PNG tiles without duplicating paint semantics."""
    def __init__(self, canvas, spec, driver):
        self.canvas = canvas
        self.driver = driver
        self.ident = spec["id"]
        self.logical_width = spec["width"]
        self.logical_height = spec["height"]
        self.width = self.height = 0
        self.requested = None
        self.last_offset = None
        self.tiles = {}
        self.active = False
        canvas.configure(width=1,height=1)
        canvas.bind("<Configure>", self.resize, add="+")

    def offset(self):
        return (max(0,(self.canvas.winfo_width()-self.width)//2),
                max(0,(self.canvas.winfo_height()-self.height)//2))

    def reposition(self):
        offset = self.offset()
        if offset != self.last_offset:
            self.last_offset = offset
            ox,oy = offset
            for (x,y),(handle,image) in self.tiles.items():
                self.canvas.coords(handle,x+ox,y+oy)
        return offset

    def resize(self, event):
        if event.width>1:
            height = max(1,min(self.canvas.winfo_screenheight(),
                               round(event.width*self.logical_height/self.logical_width)))
            if int(self.canvas.cget("height"))!=height:
                self.canvas.configure(height=height)
            size = (event.width,height)
            if self.requested != size:
                self.requested = size
                self.driver.queue_raster_size(self.ident,*size)
        self.reposition()

    def apply(self, frame):
        width,height = frame["width"],frame["height"]
        if width!=self.width or height!=self.height:
            # A changed size is a full replacement of the physical tile grid.
            # Retire any handles not present in the new resolution.
            keys = {(t["x"],t["y"]) for t in frame["tiles"]}
            if len(keys)!=((width+31)//32)*((height+31)//32):
                raise ValueError("Incomplete raster resolution replacement")
            for key in list(self.tiles):
                if key not in keys:
                    handle,_ = self.tiles.pop(key)
                    self.canvas.delete(handle)
            self.width,self.height = width,height
        self.active = frame["active"]
        ox,oy = self.reposition()
        for tile in frame["tiles"]:
            key = (tile["x"],tile["y"])
            image = tk.PhotoImage(master=self.canvas,data=tile["png"],format="png")
            if image.width()!=tile["width"] or image.height()!=tile["height"]:
                raise ValueError("Invalid raster tile")
            if key in self.tiles:
                handle,_ = self.tiles[key]
                self.canvas.itemconfigure(handle,image=image)
            else:
                handle = self.canvas.create_image(key[0]+ox,key[1]+oy,image=image,anchor="nw")
            self.tiles[key] = (handle,image)


class DesktopView:
    def __init__(self, root, init, send):
        if init.get("type") != "init" or init.get("schema") != SCHEMA:
            raise ValueError("Unsupported renderer initialization")
        self.root = root
        self.send = send
        self.presentation = init["presentation"]
        if self.presentation.get("layoutKernel") != LAYOUT_HASH:
            raise ValueError("Incompatible GS layout kernel")
        if self.presentation.get("vectorKernel", VECTOR_HASH) != VECTOR_HASH:
            raise ValueError("Incompatible GS vector kernel")
        if self.presentation.get("motionKernel", MOTION_HASH) != MOTION_HASH:
            raise ValueError("Incompatible GS motion kernel")
        if self.presentation.get("affineKernel", AFFINE_HASH) != AFFINE_HASH:
            raise ValueError("Incompatible GS affine kernel")
        self.motion_index = MotionIndex()
        self.motion_timer = None
        self.motion_reduced = tk.BooleanVar(root, os.environ.get("GS_CODE_REDUCED_MOTION") == "1")
        if "motionKernel" in self.presentation:
            menu = tk.Menu(root)
            preferences = tk.Menu(menu, tearoff=False)
            preferences.add_checkbutton(label="Reduce motion", variable=self.motion_reduced,
                                        command=self.motion_preference_changed)
            menu.add_cascade(label="View", menu=preferences)
            root.configure(menu=menu)
        self.operations = {o["name"]: o for o in init["operations"]}
        self.slots = {(s["id"], s["slot"]): s["value"] for s in init["slots"]}
        self.initial_collections = {c["id"]:c for c in init.get("collections",[])}
        self.collections = {}
        self.revision = init["revision"]
        self.contract_hash = init["contractHash"]
        self.request_id = 0
        self.pending = None
        self.pending_kind = None
        self.detail_available = False
        self.refresh_required = False
        self.details = None
        self.nodes = {}
        self.raster_scenes = {}
        self.raster_pending = None
        self.raster_timer = None
        self.raster_preference_dirty = False
        self.raster_sizes = {}
        self.buttons = []
        self.paint = []
        self.mode = "light"
        self.accent = self.presentation["accent"]
        self.style = ttk.Style(root)
        self.style.theme_use("clam")
        self.fonts = {
            "title": tkfont.Font(root, family=tkfont.nametofont("TkDefaultFont").actual("family"), size=28, weight="bold"),
            "heading": tkfont.Font(root, family=tkfont.nametofont("TkDefaultFont").actual("family"), size=16, weight="bold"),
            "action": tkfont.Font(root, family=tkfont.nametofont("TkDefaultFont").actual("family"), size=12, weight="bold"),
            "value": tkfont.Font(root, family=tkfont.nametofont("TkDefaultFont").actual("family"), size=22, weight="bold"),
            "normal": tkfont.nametofont("TkDefaultFont"),
        }
        root.title(self.presentation["title"] + " | GS Code")
        root.geometry("960x760")
        root.minsize(360, 320)
        self.canvas = tk.Canvas(root, highlightthickness=0, borderwidth=0)
        self.scroll = ttk.Scrollbar(root, orient="vertical", command=self.canvas.yview)
        self.canvas.configure(yscrollcommand=self.scroll.set)
        self.scroll.pack(side="right", fill="y")
        self.canvas.pack(side="left", fill="both", expand=True)
        self.shell = self.frame(self.canvas, "background", padx=24, pady=22)
        self.window = self.canvas.create_window(0, 0, window=self.shell, anchor="nw")
        self.canvas.bind("<Configure>", self.resize)
        self.shell.bind("<Configure>", lambda e: self.canvas.configure(scrollregion=self.canvas.bbox("all")))
        root.bind("<MouseWheel>", self.wheel, add="+")
        root.bind("<Button-4>", self.wheel, add="+")
        root.bind("<Button-5>", self.wheel, add="+")
        self.label(self.shell, "GS CODE  /  NATIVE APPLICATION", "muted", "background").pack(anchor="w")
        self.label(self.shell, self.presentation["title"], "ink", "background", "title", wrap=True).pack(fill="x", pady=(4, 4))
        if self.presentation["description"]:
            self.label(self.shell, self.presentation["description"], "muted", "background", wrap=True).pack(fill="x")
        toolbar = self.frame(self.shell, "background")
        toolbar.pack(fill="x", pady=(10, 16))
        self.revision_var = tk.StringVar(root)
        self.revision_label = self.label(toolbar, "", "muted", "background", variable=self.revision_var)
        self.theme_button = ttk.Button(toolbar, text="Dark theme", command=self.toggle_theme)
        self.refresh_button = ttk.Button(toolbar, text="Refresh", command=self.refresh)
        toolbar.grid_columnconfigure(0, weight=1)
        self.toolbar_compact = None
        def toolbar_layout(event):
            compact = event.width < 480
            if compact == self.toolbar_compact:
                return
            self.toolbar_compact = compact
            self.revision_label.grid(row=0, column=0, columnspan=3 if compact else 1,
                                     sticky="w", pady=(0, 6) if compact else 0)
            row = 1 if compact else 0
            self.refresh_button.grid(row=row, column=1, sticky="e", padx=(0, 8))
            self.theme_button.grid(row=row, column=2, sticky="e")
        toolbar.bind("<Configure>", toolbar_layout, add="+")
        # Seed geometry before the first configure event.
        self.revision_label.grid(row=0, column=0, sticky="w")
        self.refresh_button.grid(row=0, column=1, padx=(0, 8))
        self.theme_button.grid(row=0, column=2)
        content = self.frame(self.shell, "background")
        content.pack(fill="x")
        self.top_layout = Layout(content, gap=18)
        for node in self.presentation["children"]:
            self.build(node, self.top_layout)
        self.top_layout.reflow()
        outcome = self.frame(self.shell, "surface", padx=16, pady=14)
        outcome.pack(fill="x", pady=(18, 0))
        self.label(outcome, "Activity", "ink", "surface", "heading").pack(anchor="w")
        self.status_var = tk.StringVar(root, "Application loaded")
        self.label(outcome, "", "ink", "surface", variable=self.status_var, wrap=True).pack(fill="x", pady=(7, 6))
        self.details_button = ttk.Button(outcome, text="Execution details", command=self.show_details, state="disabled")
        self.details_button.pack(anchor="w")
        self.apply_theme("light")
        self.apply_raster(init.get("raster",[]))
        self.update_revision()
        root.protocol("WM_DELETE_WINDOW", root.destroy)

    def frame(self, parent, role, **kwargs):
        widget = tk.Frame(parent, borderwidth=0, **kwargs)
        self.paint.append((widget, role, None))
        return widget

    def label(self, parent, text, foreground, background, font="normal", variable=None, wrap=False):
        widget = tk.Label(parent, text=text, textvariable=variable, font=self.fonts[font],
                          anchor="w", justify="left", borderwidth=0)
        self.paint.append((widget, background, foreground))
        if wrap:
            widget.bind("<Configure>", lambda e: self.wrap(widget, e.width), add="+")
            widget.configure(wraplength=160)
        return widget

    @staticmethod
    def wrap(widget, width):
        if width > 1 and abs(int(widget.cget("wraplength")) - width) > 2:
            widget.configure(wraplength=max(1, width-2))

    def build(self, spec, layout):
        kind, ident = spec["kind"], spec["id"]
        is_layout = kind in ("section", "grid", "compose", "repeat")
        tone = spec["tone"]
        role = "background" if is_layout or tone in ("subtle","bare") else "hero" if tone == "hero" else "surface"
        root = self.frame(layout.frame, role, **({} if is_layout or tone=="bare" else {"padx": 16, "pady": 14}))
        item = dict(id=ident, anchor=spec.get("templateId",ident), label=spec["label"], root=root, layout=layout, span=spec.get("span", 1),layer=spec.get("layer",0),
                    visible=self.slots.get((ident, "visible"), True))
        self.nodes[ident] = item
        layout.add(item)
        if is_layout:
            self.label(root, spec["label"], "ink", role, "heading", wrap=True).pack(fill="x", pady=(0, 8))
            content = self.frame(root, role)
            content.pack(fill="x")
            if kind=="repeat":
                initial=self.initial_collections.pop(ident)
                child_layout=CollectionLayout(content,spec["gap"],self,ident,initial.get("window"))
                self.collections[ident]=child_layout
                item["children"]=child_layout
                child_layout.initialize(initial["instances"])
                return
            if kind=="compose":
                notice=self.label(root,"","muted",role,wrap=True)
                child_layout=CompositionLayout(content,spec["composition"],notice)
            else:
                child_layout = Layout(content, spec.get("columns", 1), spec.get("minWidth", DEFAULT_MINIMUM), spec.get("gap", DEFAULT_GAP))
            item["children"] = child_layout
            for child in spec["children"]:
                self.build(child, child_layout)
            child_layout.reflow()
        elif kind == "value":
            self.label(root, spec["label"], "muted", role, wrap=True).pack(fill="x")
            variable = tk.StringVar(self.root, text_value(self.slots[(ident, "value")]))
            item["variable"] = variable
            item["value_widget"] = self.label(root, "", "ink", role, "value", variable=variable, wrap=True)
            item["value_widget"].pack(fill="x", pady=(6, 0))
        elif kind == "text":
            self.label(root, spec["label"], "ink", role, wrap=True).pack(fill="x")
        elif kind == "scene":
            self.label(root, spec["label"], "ink", role, "action", wrap=True).pack(fill="x", pady=(0, 8))
            canvas = tk.Canvas(root, width=1, height=1, highlightthickness=0, borderwidth=0)
            self.paint.append((canvas, role, None))
            canvas.pack(fill="x")
            if any(shape["kind"] in ("bezier","path") or "gradient" in shape or "opacity" in shape for shape in spec["children"]):
                scene = RasterCanvasScene(canvas,spec,self)
                self.raster_scenes[ident] = scene
                for shape in spec["children"]:
                    self.nodes[shape["id"]] = {"raster":scene,"label":shape["id"]}
            else:
                scene = CanvasScene(canvas, spec, self)
                for shape in spec["children"]:
                    self.nodes[shape["id"]] = scene.add(shape, self.slots)
            item["scene"] = scene
        elif kind == "action":
            operation = self.operations[spec["operation"]]
            self.label(root, spec["label"], "ink", role, "action", wrap=True).pack(fill="x")
            proof = "Compile-time guarantees proven" if operation["proven"] else "Runtime guarantees checked"
            self.label(root, proof, "muted", role, wrap=True).pack(fill="x", pady=(3, 10))
            controls = {}
            parameter_types = {}
            for parameter in operation["parameters"]:
                name, ptype = parameter["name"], parameter["type"]
                if name in spec.get("bound",{}):
                    continue
                parameter_types[name]=ptype
                if ptype == "bool":
                    variable = tk.BooleanVar(self.root, False)
                    control = ttk.Checkbutton(root, text=name, variable=variable, style="GS."+role+".TCheckbutton")
                    control.pack(anchor="w", pady=(4, 8))
                else:
                    variable = tk.StringVar(self.root, "0" if ptype == "int" else "[]" if ptype=="ints" else "")
                    self.label(root, name+" ("+ptype+")", "muted", role, wrap=True).pack(fill="x", pady=(2, 3))
                    control = ttk.Entry(root, textvariable=variable, width=1)
                    control.pack(fill="x", pady=(0, 8), ipady=4)
                    control.bind("<Return>", lambda e, i=ident: self.invoke(i, "apply"))
                controls[name] = variable
            item["controls"] = controls
            item["parameter_types"] = parameter_types
            row = self.frame(root, role)
            row.pack(fill="x", pady=(8, 0))
            row.grid_columnconfigure((0, 1), weight=1, uniform="gs-actions")
            for col, mode in enumerate(("preview", "apply")):
                button = ttk.Button(row, text=mode.title(), style="GS.Primary.TButton" if mode == "apply" else "TButton",
                                    command=lambda m=mode, i=ident: self.invoke(i, m))
                button.grid(row=0, column=col, sticky="ew", padx=(0, 4) if col == 0 else (4, 0), ipady=3)
                self.buttons.append(button)
                item[mode] = button
        else:
            raise ValueError("Unknown presentation node "+kind)

    def paint_widgets(self, widgets):
        p = dict(PALETTES[self.mode])
        p["hero"] = blend(p["surface"], self.accent, .14 if self.mode == "light" else .22)
        for widget, bg, fg in widgets:
            options = {"background": p[bg]}
            if fg:
                options["foreground"] = p[fg]
            widget.configure(**options)
        return p

    def apply_theme(self, mode):
        self.mode = mode
        p = self.paint_widgets(self.paint)
        self.root.configure(background=p["background"])
        self.canvas.configure(background=p["background"])
        self.style.configure("TButton", padding=(10, 7), background=p["surface"], foreground=p["ink"], bordercolor=p["line"])
        self.style.map("TButton", background=[("active", p["hero"])], foreground=[("disabled", p["muted"])])
        self.style.configure("GS.Primary.TButton", padding=(10, 7), background=p["ink"], foreground=p["surface"], bordercolor=p["ink"])
        self.style.map("GS.Primary.TButton", background=[("active", blend(p["ink"], self.accent, .25)), ("disabled", p["line"])],
                       foreground=[("disabled", p["muted"]), ("!disabled", p["surface"])])
        self.style.configure("TEntry", fieldbackground=p["input"], foreground=p["ink"], insertcolor=p["ink"], bordercolor=p["line"])
        for role in ("background", "surface", "hero"):
            self.style.configure("GS."+role+".TCheckbutton", background=p[role], foreground=p["ink"])
            self.style.map("GS."+role+".TCheckbutton", background=[("active", p[role])])
        self.theme_button.configure(text="Light theme" if mode == "dark" else "Dark theme")

    def toggle_theme(self):
        self.apply_theme("dark" if self.mode == "light" else "light")

    @staticmethod
    def motion_clock():
        return time.monotonic_ns() // 1000000

    def schedule_motion(self):
        if self.motion_index.active and self.motion_timer is None:
            self.motion_timer = self.root.after(16, self.motion_frame)
        elif not self.motion_index.active and self.motion_timer is not None:
            self.root.after_cancel(self.motion_timer)
            self.motion_timer = None

    def motion_frame(self):
        self.motion_timer = None
        for update in self.motion_index.tick(self.motion_clock(), self.motion_reduced.get()):
            item = self.nodes[update["id"]]
            item["command"] = update["command"]
            item["scene"].paint(item)
        self.schedule_motion()

    def apply_raster(self, frames):
        for frame in frames:
            self.raster_scenes[frame["id"]].apply(frame)
        self.schedule_raster()

    def queue_raster_size(self,ident,width,height):
        self.raster_sizes[ident] = {"id":ident,"width":width,"height":height}
        self.schedule_raster()

    def schedule_raster(self):
        needed = self.raster_preference_dirty or bool(self.raster_sizes) or any(scene.active for scene in self.raster_scenes.values())
        if self.pending is None and self.raster_pending is None and needed and self.raster_timer is None:
            self.raster_timer = self.root.after(16,self.raster_frame)
        elif not needed and self.raster_timer is not None:
            self.root.after_cancel(self.raster_timer)
            self.raster_timer = None

    def raster_frame(self):
        self.raster_timer = None
        if self.pending is not None or self.raster_pending is not None:
            return
        self.request_id += 1
        self.raster_pending = self.request_id
        self.raster_preference_dirty = False
        payload = {"type":"raster-frame","id":self.request_id,"reduced":self.motion_reduced.get()}
        if self.raster_sizes:
            payload["sizes"] = list(self.raster_sizes.values())
            self.raster_sizes.clear()
        self.send(payload)

    def motion_preference_changed(self):
        if self.raster_scenes:
            self.raster_preference_dirty = True
            self.schedule_raster()
        if self.motion_reduced.get():
            if self.motion_timer is not None:
                self.root.after_cancel(self.motion_timer)
                self.motion_timer = None
            self.motion_frame()

    def set_reduced_motion(self, value):
        self.motion_reduced.set(value)
        self.motion_preference_changed()

    def resize(self, event):
        self.canvas.itemconfigure(self.window, width=event.width)

    def wheel(self, event):
        if getattr(event, "num", None) in (4, 5):
            direction = -1 if event.num == 4 else 1
        elif getattr(event, "delta", 0):
            direction = -1 if event.delta > 0 else 1
        else:
            return
        self.canvas.yview_scroll(direction*3, "units")

    def update_revision(self):
        self.revision_var.set("Revision "+str(self.revision)+"  /  "+self.contract_hash[:10])

    def set_busy(self):
        state = "disabled" if self.pending is not None or self.refresh_required else "normal"
        for button in self.buttons:
            button.configure(state=state)
        for group in self.collections.values():
            group.set_busy()
        self.refresh_button.configure(state="disabled" if self.pending is not None else "normal")
        self.details_button.configure(state="normal" if self.pending is None and self.detail_available else "disabled")

    def request(self, payload):
        if self.pending is not None:
            return
        self.request_id += 1
        self.pending = self.request_id
        self.pending_kind = payload["type"]
        self.set_busy()
        self.send(dict(payload, id=self.request_id))

    def refresh(self):
        self.request({"type": "refresh"})

    def invoke(self, ident, mode):
        if self.refresh_required or self.pending is not None:
            return
        item = self.nodes.get(ident)
        if not item:
            return
        try:
            args = {k:json.loads(v.get()) if item["parameter_types"][k]=="ints" else v.get() for k,v in item["controls"].items()}
        except ValueError as error:
            self.status_var.set("Invalid collection input: "+str(error))
            return
        self.request({"type": "invoke", "revision": self.revision, "mode": mode,
                      "action": ident, "arguments": args})

    def receive(self, message):
        if message.get("id") == self.raster_pending and self.raster_pending is not None:
            if message.get("type")!="raster-frame" or message.get("revision")!=self.revision:
                raise ValueError("Invalid raster frame response")
            self.raster_pending = None
            if "error" in message:
                raise ValueError(message["error"])
            self.apply_raster(message["raster"])
            return
        if message.get("type") != "response" or message.get("id") != self.pending or self.pending is None:
            raise ValueError("Unexpected renderer response")
        revision = message["revision"]
        if not isinstance(revision, int) or revision < self.revision:
            raise ValueError("Invalid renderer revision")
        # Validate all slots before touching widget state. Keep a single
        # reflow per changed parent, even if several siblings are affected.
        updates = message["updates"]
        seen = set()
        for update in updates:
            key = (update["id"], update["slot"])
            value = update["value"]
            if key not in self.slots or key in seen or type(value) is not type(self.slots[key]):
                raise ValueError("Invalid renderer slot update")
            seen.add(key)
        if message.get("collections"):
            paint_start=len(self.paint)
            for change in message["collections"]:
                self.collections[change["id"]].apply(change)
            new_paint=self.paint[paint_start:]
            if any(c["removed"] for c in message["collections"]):
                self.paint=[(w,b,f) for w,b,f in self.paint if w.winfo_exists()]
                self.buttons=[w for w in self.buttons if w.winfo_exists()]
            if new_paint:
                self.paint_widgets(new_paint)
            self.schedule_motion()
            self.schedule_raster()
        dirty = set()
        dirty_shapes = {}
        for update in updates:
            ident, slot, value = update["id"], update["slot"], update["value"]
            key = (ident, slot)
            if self.slots[key] == value:
                continue
            self.slots[key] = value
            if slot=="items":
                continue
            item = self.nodes[ident]
            if "raster" in item:
                continue
            if "vector" in item:
                model = item["affine"] if slot in AFFINE_SLOTS else item["vector"]
                if model.set(slot, value):
                    dirty_shapes[ident] = item
                continue
            if slot == "visible":
                item["layout"].set_visible(item, value)
                dirty.add(item["layout"])
            elif slot == "value":
                item["variable"].set(text_value(value))
                if isinstance(item["layout"],CompositionLayout):
                    item["layout"].signature=None
                    dirty.add(item["layout"])
        for layout in dirty:
            layout.reflow()
        if dirty_shapes:
            now = self.motion_clock()
            for item in dirty_shapes.values():
                item["scene"].update(item, now)
            self.schedule_motion()
        self.revision = revision
        self.apply_raster(message.get("raster",[]))
        self.update_revision()
        kind = self.pending_kind
        self.pending = None
        self.pending_kind = None
        self.refresh_required = message["refreshRequired"]
        self.detail_available = message["detailAvailable"]
        self.set_busy()
        self.schedule_raster()
        if kind == "details" and message["status"] == "details":
            self.details = message["receipt"]
            self.show_receipt()
            return
        status = {"preview": "Preview only; saved state unchanged.",
                  "applied": "Applied successfully.",
                  "rejected": "Operation rejected; saved state unchanged.",
                  "refreshed": "Application refreshed.",
                  "window": "Collection window changed.",
                  "conflict": "State changed. Refresh before retrying."}
        caption = status.get(message["status"], message.get("message", "Request failed"))
        if message["status"] == "preview":
            values = [self.nodes[u["id"]]["label"] + ": " + text_value(u["value"])
                      for u in message.get("preview", []) if u["slot"] == "value"]
            if values:
                caption += "\n" + " · ".join(values[:6])
                if len(values) > 6:
                    caption += " · +" + str(len(values)-6)
        self.status_var.set(caption)

    def show_details(self):
        self.request({"type": "details"})

    def show_receipt(self):
        window = tk.Toplevel(self.root)
        window.title("Execution details")
        window.geometry("620x450")
        text = tk.Text(window, wrap="word", padx=12, pady=12)
        scroll = ttk.Scrollbar(window, command=text.yview)
        text.configure(yscrollcommand=scroll.set)
        scroll.pack(side="right", fill="y")
        text.pack(fill="both", expand=True)
        text.insert("1.0", json.dumps(self.details, ensure_ascii=False, indent=2))
        text.configure(state="disabled")


def read_messages(fd):
    # Raw pipe reads avoid a buffered-IO lock held by a daemon reader when
    # the native window closes. The same byte framing works on Windows.
    buffer = bytearray()
    scanned = 0
    while True:
        chunk = os.read(fd, 65536)
        if not chunk:
            if buffer:
                raise ValueError("Truncated renderer message")
            return
        buffer.extend(chunk)
        start = 0
        while True:
            end = buffer.find(bytes((10,)), max(start, scanned))
            if end == -1:
                if start:
                    del buffer[:start]
                scanned = len(buffer)
                break
            yield json.loads(bytes(buffer[start:end]))
            start = end+1
            scanned = start


def run_message_loop(view, source):
    root = view.root
    messages = queue.SimpleQueue()
    failures = []

    def reader():
        try:
            for message in source:
                messages.put(message)
        except Exception as error:
            messages.put(error)
        finally:
            messages.put(None)

    def pump():
        try:
            for _ in range(32):
                try:
                    message = messages.get_nowait()
                except queue.Empty:
                    break
                if message is None:
                    root.destroy()
                    return
                if isinstance(message, Exception):
                    raise message
                view.receive(message)
        except Exception as error:
            failures.append(error)
            root.destroy()
            return
        root.after(35, pump)

    # A reader thread never calls Tk. The window's event thread owns widgets.
    threading.Thread(target=reader, daemon=True).start()
    root.after(35, pump)
    root.mainloop()
    if failures:
        raise RuntimeError("Desktop protocol failed") from failures[0]


def main():
    source = read_messages(sys.stdin.fileno())
    first = next(source, None)
    if first is None:
        raise RuntimeError("Missing application initialization")
    root = tk.Tk()
    def send(message):
        print(json.dumps(message, ensure_ascii=True), flush=True)
    view = DesktopView(root, first, send)
    run_message_loop(view, source)


if __name__ == "__main__":
    main()
