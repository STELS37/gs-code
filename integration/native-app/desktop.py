"""Exercise actual native widgets over the real renderer IPC bridge."""
import importlib.util
import json
import pathlib
import sys
import tkinter as tk
import time

path = pathlib.Path(__file__).resolve().parents[2] / "src" / "native-app-desktop.py"
sys.path.insert(0, str(path.parent))
spec = importlib.util.spec_from_file_location("native_desktop", path)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

def send(message):
    print(json.dumps(message), flush=True)

def check(condition, message):
    if not condition:
        raise AssertionError(message)

source = module.read_messages(sys.stdin.fileno())
root = tk.Tk()
view = module.DesktopView(root, next(source), send)

def settle():
    for _ in range(8):
        root.update_idletasks()
        root.update()

def receive():
    reply = next(source)
    view.receive(reply)
    settle()
    return reply

def run_vector():
    view.set_reduced_motion(True)
    settle()
    scene = view.nodes["signal"]["scene"]
    canvas = scene.canvas
    items = {key: view.nodes[key] for key in ("track", "fill", "axis", "marker")}
    handles = tuple(canvas.find_all())
    check(len(handles)==4, "native vector items")
    check(items["fill"]["vector"].previous["coords"]==[0,24,120,52], "initial bar geometry")
    check(items["marker"]["vector"].previous["coords"]==[114,78,126,94], "initial marker geometry")
    calls = []
    original_coords = canvas.coords
    original_configure = canvas.itemconfigure
    def coords(handle, *args):
        if args:
            calls.append(handle)
        return original_coords(handle, *args)
    def configure(handle, **kwargs):
        if kwargs:
            calls.append(handle)
        return original_configure(handle, **kwargs)
    canvas.coords = coords
    canvas.itemconfigure = configure
    change = view.nodes["change"]
    change["controls"]["value"].set("80")
    change["preview"].invoke()
    reply = receive()
    check(reply["status"]=="preview" and view.revision==0 and not calls, "preview does not paint")
    change["apply"].invoke()
    reply = receive()
    check(reply["status"]=="applied" and view.revision==1, "vector transaction")
    check(items["fill"]["vector"].previous["coords"]==[0,24,240,52], "updated bar")
    check(set(calls)=={items["fill"]["handle"],items["marker"]["handle"]}, "sparse native painting")
    check(tuple(canvas.find_all())==handles, "stable native handles")
    toggle = view.nodes["toggle"]
    toggle["controls"]["value"].set(False)
    toggle["apply"].invoke()
    receive()
    check(canvas.itemcget(items["marker"]["handle"],"state")=="hidden", "reactive visibility")
    change["controls"]["value"].set("1000000000000000000000")
    change["apply"].invoke()
    receive()
    check(items["fill"]["vector"].previous["coords"]==[0,24,320,52], "bounded huge coordinate")
    calls.clear()
    change["controls"]["value"].set("1000000000000000000001")
    change["apply"].invoke()
    receive()
    check(not calls, "saturated scene performs no native geometry writes")
    root.geometry("390x760")
    settle()
    check(canvas.winfo_width()<=root.winfo_width(), "narrow canvas")
    check(tuple(canvas.find_all())==handles, "stable handles after resize")
    check(items["fill"]["vector"].previous["coords"]==[0,24,320,52], "logical coordinates independent of viewport")
    check(view.revision==4, "durable vector revision")
    def submit(value):
        change["controls"]["value"].set(value)
        change["apply"].invoke()
        check(receive()["status"]=="applied", "animated operation")
    def wait_for(predicate):
        deadline = time.monotonic()+5
        while time.monotonic()<deadline:
            settle()
            if predicate():
                return
            time.sleep(.01)
        raise AssertionError("animation wait timed out")
    def width():
        return items["fill"]["command"]["coords"][2]
    submit("40")
    toggle["controls"]["value"].set(True)
    toggle["apply"].invoke()
    receive()
    view.set_reduced_motion(False)
    calls.clear()
    submit("90")
    wait_for(lambda: 120 < width() < 270)
    check(view.nodes["reading"]["variable"].get()=="90", "committed value before end of animation")
    submit("30")
    wait_for(lambda: width()==90 and not view.motion_index.active)
    check(items["marker"]["command"]["coords"]==[84,78,96,94], "retargeted marker")
    check(set(calls)=={items["fill"]["handle"],items["marker"]["handle"]}, "active shapes only")
    check(view.motion_timer is None, "idle motion scheduler")
    submit("100")
    wait_for(lambda: 90 < width() < 300)
    view.set_reduced_motion(True)
    check(width()==300 and not view.motion_index.active and view.motion_timer is None, "live reduced motion")
    check(items["marker"]["command"]["coords"]==[294,78,306,94], "marker snaps to target")
    check(tuple(canvas.find_all())==handles, "stable animated handles")
    check(view.revision==9, "durable animated revision")
    print(json.dumps({"status":"passed","target":"native-tk-vector","scenarios":["vector scene","preview","sparse native updates","visibility and saturated geometry","responsive native canvas","animated committed state and sparse frames","retarget and idle completion","live reduced-motion preference"],"scenariosPassed":8}),file=sys.stderr)


def run_affine():
    view.set_reduced_motion(True)
    settle()
    scene = view.nodes["drawing"]["scene"]
    canvas = scene.canvas
    items = {key:view.nodes[key] for key in ("fixed","arm","hub","beam")}
    handles = tuple(canvas.find_all())
    check(len(handles)==4 and canvas.type(items["arm"]["handle"])=="polygon", "real native transformed shape")
    def coords(key):
        return items[key]["affine"].previous["coords"]
    initial = [60,20,60,100,40,100,40,20]
    check(coords("arm")==initial and len(coords("hub"))==256, "initial affine projection")
    check(coords("beam")==[80,110,200,110], "clipped line")
    calls = []
    original_coords = canvas.coords
    original_configure = canvas.itemconfigure
    def native_coords(handle,*args):
        if args:
            calls.append(handle)
        return original_coords(handle,*args)
    def native_configure(handle,**kwargs):
        if kwargs:
            calls.append(handle)
        return original_configure(handle,**kwargs)
    canvas.coords,canvas.itemconfigure = native_coords,native_configure
    def submit(ident,value,mode="apply"):
        action = view.nodes[ident]
        action["controls"]["value"].set(value)
        action[mode].invoke()
        reply = receive()
        check(reply["status"]==("preview" if mode=="preview" else "applied"), "affine operation")
    submit("move_arm","30","preview")
    check(coords("arm")==initial and not calls, "affine preview")
    submit("move_arm","30")
    check(coords("arm")==[0,20,10,20,10,100,0,100], "partial viewport clipping")
    check(set(calls)=={items["arm"]["handle"],items["beam"]["handle"]}, "sparse transform writes")
    submit("move_arm","10")
    check(canvas.itemcget(items["arm"]["handle"],"state")=="hidden", "offscreen hidden")
    calls.clear()
    submit("move_arm","9")
    check(set(calls)=={items["beam"]["handle"]}, "unchanged hidden contour")
    submit("move_arm","80")
    check(coords("arm")==initial, "restored transformed path")
    old_hub = coords("hub")
    calls.clear()
    submit("reflect_hub",True)
    check(coords("hub")!=old_hub and set(calls)=={items["hub"]["handle"]}, "reflection of retained ellipse")
    view.set_reduced_motion(False)
    submit("resize_arm","120")
    def wait_for(predicate):
        deadline = time.monotonic()+5
        while time.monotonic()<deadline:
            settle()
            if predicate():
                return
            time.sleep(.01)
        raise AssertionError("affine animation timeout")
    wait_for(lambda:100<max(coords("arm")[1::2])<120)
    submit("move_arm","100")
    wait_for(lambda:coords("arm")==[80,20,80,120,60,120,60,20] and not view.motion_index.active)
    root.geometry("390x760")
    settle()
    check(canvas.winfo_width()<=root.winfo_width(), "narrow transformed scene")
    check(tuple(canvas.find_all())==handles, "stable native transformed handles")
    check(coords("arm")==[80,20,80,120,60,120,60,20], "stable logical path after resize")
    check(view.revision==7 and view.motion_timer is None, "durable revision and idle motion")
    print(json.dumps({"status":"passed","target":"native-tk-affine","scenarios":["affine scene projection","affine preview and sparse bindings","viewport clipping and hidden path reuse","affine reflection","animated geometry under matrix changes and resize"],"scenariosPassed":5}),file=sys.stderr)


def run_material():
    root.geometry("520x760")
    settle()
    scene = view.nodes["material"]["scene"]
    def idle():
        deadline = time.monotonic()+10
        while time.monotonic()<deadline:
            settle()
            if view.raster_pending is not None:
                receive()
            elif not view.raster_timer and not view.raster_sizes and not scene.active:
                return
            else:
                time.sleep(.01)
        raise AssertionError("native raster did not settle")
    idle()
    check(scene.width==scene.canvas.winfo_width() and scene.width>240, "native physical resolution")
    check(len(scene.tiles)==((scene.width+31)//32)*((scene.height+31)//32), "native PNG tile projection")
    handles = {key:handle for key,(handle,image) in scene.tiles.items()}
    def pixel(x,y):
        scale = min(scene.width/240,scene.height/112)
        x = int((scene.width-240*scale)/2+(x+.5)*scale)
        y = int((scene.height-112*scale)/2+(y+.5)*scale)
        key = (x//32*32,y//32*32)
        return scene.tiles[key][1].get(x-key[0],y-key[1])
    def submit(ident,value,mode="apply"):
        action = view.nodes[ident]
        action["controls"]["value"].set(value)
        action[mode].invoke()
        reply = receive()
        while reply["type"]=="raster-frame":
            reply = receive()
        check(reply["status"]==("preview" if mode=="preview" else "applied"), "material operation")
        return reply
    first = pixel(24,24)
    check(pixel(0,0)!=pixel(239,111), "gradient visible")
    reply = submit("change_alpha","255","preview")
    check("raster" not in reply and pixel(24,24)==first, "preview leaves framebuffer unchanged")
    reply = submit("change_alpha","255")
    check(0<len(reply["raster"][0]["tiles"])<len(scene.tiles) and pixel(24,24)!=first, "sparse opacity tiles")
    reply = submit("change_alpha","999")
    check(not reply["raster"][0]["tiles"], "clamped opacity no paint")
    before = pixel(80,32)
    submit("change_axis","40")
    check(pixel(80,32)!=before, "reactive gradient endpoint")
    before = pixel(145,32)
    submit("change_reach","160")
    check({key:handle for key,(handle,image) in scene.tiles.items()}==handles, "stable native tile handles")
    old_width = scene.width
    root.geometry("740x760")
    idle()
    check(not scene.active and pixel(145,32)!=before, "native raster motion completed")
    check(scene.width>old_width and scene.width==scene.canvas.winfo_width(), "resize while animating")
    check(view.revision==4, "durable material revision")
    big_handles = {key:handle for key,(handle,image) in scene.tiles.items()}
    root.geometry("390x760")
    idle()
    check(scene.width<old_width and scene.width==scene.canvas.winfo_width(), "native smaller framebuffer")
    check(len(scene.tiles)==((scene.width+31)//32)*((scene.height+31)//32), "stale tiles retired")
    check(len(scene.canvas.find_all())==len(scene.tiles), "no stale native handles")
    check(all(big_handles[key]==handle for key,(handle,image) in scene.tiles.items()), "common tile identities retained")
    check(view.raster_timer is None and view.revision==4, "idle resize scheduler preserves revision")
    print(json.dumps({"status":"passed","target":"native-tk-material","scenarios":["native PNG tile projection","gradient and sparse opacity","preview and saturation","reactive gradient axis","native material motion and stable handles","native physical resolution","resize during motion and idle","shrink retires obsolete tiles"],"scenariosPassed":8}),file=sys.stderr)


def run_curve():
    root.geometry("520x760")
    settle()
    scene = view.nodes["drawing"]["scene"]
    def idle():
        deadline = time.monotonic()+10
        while time.monotonic()<deadline:
            settle()
            if view.raster_pending is not None:
                receive()
            elif not view.raster_timer and not view.raster_sizes and not scene.active:
                return
            else:
                time.sleep(.01)
        raise AssertionError("curve raster did not settle")
    idle()
    check(scene.width==scene.canvas.winfo_width() and scene.width>240,"adaptive native curve surface")
    def pixel(x,y):
        scale=min(scene.width/240,scene.height/128)
        x=int((scene.width-240*scale)/2+(x+.5)*scale)
        y=int((scene.height-128*scale)/2+(y+.5)*scale)
        key=(x//32*32,y//32*32)
        return scene.tiles[key][1].get(x-key[0],y-key[1])
    def submit(ident,value,mode="apply"):
        action=view.nodes[ident]
        action["controls"]["value"].set(value)
        action[mode].invoke()
        reply=receive()
        while reply["type"]=="raster-frame":
            reply=receive()
        check(reply["status"]==("preview" if mode=="preview" else "applied"),"curve operation")
        return reply
    base=pixel(5,70)
    check(base==(21,53,74) and pixel(80,70)!=base,"native curve coverage")
    check(pixel(115,30)==base,"initial curve boundary")
    preview=submit("change_reach","180","preview")
    check("raster" not in preview and pixel(115,30)==base,"preview no pixels")
    submit("change_reach","180")
    root.geometry("740x760")
    idle()
    check(pixel(115,30)!=base and not scene.active,"curve animated through native resize")
    handles={key:handle for key,(handle,image) in scene.tiles.items()}
    submit("change_pose","20")
    check(pixel(25,90)==base,"transformed curve")
    before=pixel(80,70)
    reply=submit("change_alpha","128")
    check(pixel(80,70)!=before and 0<len(reply["raster"][0]["tiles"])<len(scene.tiles),"sparse curve material")
    check(handles=={key:handle for key,(handle,image) in scene.tiles.items()},"retained curve tiles")
    check(view.revision==3,"durable curve revision")
    print(json.dumps({"status":"passed","target":"native-tk-curve","scenarios":["native curve coverage and preview","animated controls during adaptive resize","affine curve and retained material tiles"],"scenariosPassed":3}),file=sys.stderr)

def run_path():
    root.geometry("520x760")
    settle()
    scene = view.nodes["drawing"]["scene"]
    def idle():
        deadline = time.monotonic()+10
        while time.monotonic()<deadline:
            settle()
            if view.raster_pending is not None:
                receive()
            elif not view.raster_timer and not view.raster_sizes and not scene.active:
                return
            else:
                time.sleep(.01)
        raise AssertionError("path raster did not settle")
    idle()
    def pixel(x,y):
        scale=min(scene.width/256,scene.height/128)
        x=int((scene.width-256*scale)/2+(x+.5)*scale)
        y=int((scene.height-128*scale)/2+(y+.5)*scale)
        key=(x//32*32,y//32*32)
        return scene.tiles[key][1].get(x-key[0],y-key[1])
    def submit(ident,value,mode="apply"):
        action=view.nodes[ident]
        action["controls"]["value"].set(value)
        action[mode].invoke()
        reply=receive()
        while reply["type"]=="raster-frame":
            reply=receive()
        check(reply["status"]==("preview" if mode=="preview" else "applied"),"path operation")
        return reply
    base=pixel(160,64)
    check(base==(21,53,74) and pixel(56,64)==base and pixel(220,64)!=base,"compound contours and hole")
    preview=submit("change_bend","180","preview")
    check("raster" not in preview and pixel(140,64)==base,"path preview")
    submit("change_bend","180")
    root.geometry("740x760")
    idle()
    check(pixel(140,64)!=base and pixel(56,64)==base,"animated compound path with hole")
    handles={key:handle for key,(handle,image) in scene.tiles.items()}
    old=pixel(220,64)
    submit("change_alpha","128")
    check(pixel(220,64)!=old and pixel(56,64)==base,"path material once")
    submit("change_shift","8")
    idle()
    check(handles=={key:handle for key,(handle,image) in scene.tiles.items()},"stable native path tiles")
    check(view.revision==3,"durable path revision")
    print(json.dumps({"status":"passed","target":"native-tk-path","scenarios":["compound holes and preview","animated compound path during resize","material and matrix with retained tiles"],"scenariosPassed":3}),file=sys.stderr)

def run_flow(synthesized=False):
    root.geometry("1000x850")
    settle()
    layout = view.nodes["flow"]["children"]
    check(layout.result and (layout.result.get("selection",{}).get("id")=="panorama" if synthesized else layout.result["minWidth"]==650), "wide relational native layout")
    route,move,cash = (view.nodes[i]["root"] for i in ("route","move","cash"))
    check(move.winfo_x()>=route.winfo_x()+route.winfo_width(), "nonoverlapping native action")
    check(route.winfo_x()<cash.winfo_x()<route.winfo_x()+route.winfo_width(), "free layered composition")
    move_item=view.nodes["move"]
    move_item["controls"]["amount"].set("2500")
    if synthesized:
        root.minsize(260,320) # Exercise the smallest measured arrangement.
        for width,ident in ((550,"controls+paired"),(390,"paired"),(280,""),(1000,"panorama")):
            root.geometry(f"{width}x850")
            settle()
            check(layout.result.get("selection",{}).get("id")==ident, "synthesized width "+str(width)+": "+str(layout.result.get("selection")))
            check(move_item["root"] is move and move_item["controls"]["amount"].get()=="2500", "retained synthesized input")
    else:
        root.geometry("390x820")
        settle()
        check(layout.result["minWidth"]==0, "narrow composition")
        check(move_item["root"] is move and move_item["controls"]["amount"].get()=="2500", "retained native input")
        root.geometry("1000x850")
        settle()
        check(layout.result["minWidth"]==650, "wide arrangement restored")
    def invoke(ident,mode):
        view.nodes[ident][mode].invoke()
        reply=receive()
        while reply["type"]=="raster-frame":
            reply=receive()
        return reply
    check(invoke("move","preview")["status"]=="preview" and view.revision==0, "preview isolation")
    check(invoke("move","apply")["status"]=="applied", "actual ledger mutation")
    check(view.nodes["cash"]["variable"].get()=="117500", "reactive value")
    view.nodes["freeze"]["controls"]["value"].set(True)
    check(invoke("freeze","apply")["status"]=="applied", "freeze")
    check(not view.nodes["move"]["visible"] and view.nodes["notice"]["visible"], "conditional composition")
    view.nodes["freeze"]["controls"]["value"].set(False)
    check(invoke("freeze","apply")["status"]=="applied", "unfreeze")
    check(view.nodes["move"]["root"] is move and view.nodes["move"]["visible"], "stable action occurrence")
    check(view.revision==3, "same task trace")
    print(json.dumps({"status":"passed","target":"native-tk-synthesis" if synthesized else "native-tk-flow","scenarios":["synthesized four arrangements" if synthesized else "free relational composition","resize retains draft","same ledger trace and reactive visibility"],"scenariosPassed":3}),file=sys.stderr)

def run_keyed():
    huge="9007199254740993"
    root.geometry("740x760")
    view.set_reduced_motion(True)
    settle()
    collection=view.collections["entities"]
    check(collection.keys==["17",huge,"-4"],"exact initial collection keys")
    retained=view.nodes["choose:"+huge]
    canvas=view.nodes["marker:"+huge]["scene"]
    check(set(retained["controls"])=={"amount"},"bound key omitted from editable controls")
    retained["controls"]["amount"].set("19")
    def invoke(ident, mode="apply"):
        view.nodes[ident][mode].invoke()
        reply=receive()
        while reply["type"]=="raster-frame":
            reply=receive()
        check(reply["status"]==("preview" if mode=="preview" else "applied"),"keyed operation: "+str(reply))
        return reply
    def replace(keys,total):
        action=view.nodes["edit_keys"]
        action["controls"]["next"].set(json.dumps(keys))
        action["controls"]["total"].set(total)
        return invoke("edit_keys")
    replace(["-4",huge,"17","55",huge],"12")
    check(collection.keys==["-4",huge,"17","55"],"native reorder and insertion")
    check(view.nodes["choose:"+huge] is retained and retained["controls"]["amount"].get()=="19","retained native draft")
    check(view.nodes["marker:"+huge]["scene"] is canvas,"retained native scene")
    check(view.nodes["total_copy:55"]["variable"].get()=="12" and view.nodes["total_copy:17"]["variable"].get()=="12","added and retained global bindings")
    invoke("choose:"+huge,"preview")
    check(view.revision==1,"preview isolation")
    invoke("choose:"+huge)
    check(view.nodes["chosen"]["variable"].get()==huge,"exact bound operation")
    check(view.nodes["total_copy:17"]["variable"].get()=="31","shared state propagation")
    replace(["17","55"],"7")
    check("choose:"+huge not in view.nodes and "marker:"+huge not in view.raster_scenes and not retained["root"].winfo_exists(),"retire native resources")
    replace([huge,"17","55"],"7")
    check(view.nodes["choose:"+huge] is not retained and view.nodes["choose:"+huge]["controls"]["amount"].get()=="0","fresh occurrence lifetime")
    replace([],"0")
    check(not collection.keys and not collection.rows and not view.raster_scenes and view.revision==5,"empty native collection")
    print(json.dumps({"status":"passed","target":"native-tk-keyed","scenarios":["exact keys and reorder","retained native draft and scene","shared state and bound operation","retirement and fresh lifetime","empty collection"],"scenariosPassed":5}),file=sys.stderr)

def run_viewport():
    root.geometry("850x760")
    view.set_reduced_motion(True)
    settle()
    group=view.collections["entities"]
    check(group.window["count"]==10000 and group.keys==["0","1","2"],"bounded initial native demand")
    first=view.nodes["choose:0"]
    first["controls"]["amount"].set("19")
    def response(status):
        reply=receive()
        while reply["type"]=="raster-frame":
            reply=receive()
        check(reply["status"]==status,"viewport operation: "+str(reply))
        return reply
    def seek(index):
        group.jump.set(str(index+1))
        group.go.invoke()
        return response("window")
    seek(9997)
    check(group.keys==["9997","9998","9999"] and len(view.raster_scenes)==3,"far native window")
    check(not first["root"].winfo_exists() and view.revision==0,"retired visual occurrence without state mutation")
    seek(0)
    check(view.nodes["choose:0"]["controls"]["amount"].get()=="19","restored native draft")
    seek(9997)
    action=view.nodes["choose:9999"]
    action["controls"]["amount"].set("7")
    action["preview"].invoke()
    response("preview")
    check(view.revision==0,"native preview isolation")
    action["apply"].invoke()
    response("applied")
    check(view.nodes["chosen"]["variable"].get()=="9999","exact far native action")
    edit=view.nodes["edit_keys"]
    edit["controls"]["next"].set(json.dumps(["9999","0","1","2"]))
    edit["controls"]["total"].set("12")
    edit["apply"].invoke()
    response("applied")
    check(group.window["count"]==4 and len(group.keys)==3 and len(view.raster_scenes)==3,"bounded window after membership change")
    print(json.dumps({"status":"passed","target":"native-tk-viewport","logicalItems":10000,"mounted":len(group.keys),"scenarios":["bounded native demand","far seek and restored draft","exact preview and apply","membership refresh"],"scenariosPassed":4}),file=sys.stderr)

if sys.argv[1:]==["viewport"]:
    try:
        run_viewport()
    finally:
        root.destroy()
    sys.exit(0)

if sys.argv[1:]==["keyed"]:
    try:
        run_keyed()
    finally:
        root.destroy()
    sys.exit(0)


if sys.argv[1:] in (["flow"],["synthesis"]):
    try:
        run_flow(sys.argv[1:]==["synthesis"])
    finally:
        root.destroy()
    sys.exit(0)


if sys.argv[1:] == ["path"]:
    try:
        run_path()
    finally:
        root.destroy()
    sys.exit(0)


if sys.argv[1:] == ["curve"]:
    try:
        run_curve()
    finally:
        root.destroy()
    sys.exit(0)


if sys.argv[1:] == ["material"]:
    try:
        run_material()
    finally:
        root.destroy()
    sys.exit(0)


if sys.argv[1:] == ["affine"]:
    try:
        run_affine()
    finally:
        root.destroy()
    sys.exit(0)


if sys.argv[1:] == ["vector"]:
    try:
        run_vector()
    finally:
        root.destroy()
    sys.exit(0)


try:
    settle()
    check(root.title()=="Ledger | GS Code", "window title")
    check(view.nodes["total"]["variable"].get()=="200000", "initial value")
    total = view.nodes["total"]["value_widget"]
    cash = view.nodes["cash"]["value_widget"]
    grid = view.nodes["summary"]["children"]
    check(grid.last[0]==4, "four-track wide layout")
    check(int(view.nodes["total"]["root"].grid_info()["columnspan"])==2, "hero spans two tracks")
    root.geometry("390x760")
    settle()
    check(grid.last[0]==1, "single-column narrow layout")
    check(int(view.nodes["total"]["root"].grid_info()["columnspan"])==1, "hero collapses to one track")
    check(view.toolbar_compact, "compact toolbar")
    check(view.nodes["total"]["root"].winfo_width() <= root.winfo_width(), "narrow layout overflow")
    root.geometry("960x760")
    settle()
    check(grid.last[0]==4, "restored desktop layout")
    check(int(view.nodes["total"]["root"].grid_info()["columnspan"])==2, "restored hero span")
    check(not view.toolbar_compact, "wide toolbar")
    check(view.nodes["cash"]["value_widget"] is cash, "stable widget after resizing")
    view.toggle_theme()
    settle()
    check(view.mode=="dark", "dark mode")
    check(total.cget("foreground")==module.PALETTES["dark"]["ink"], "dark theme contrast")
    view.toggle_theme()
    check(view.mode=="light", "light mode")
    moves = view.nodes["move"]
    moves["controls"]["amount"].set("3000")
    moves["preview"].invoke()
    check(view.pending is not None, "pending action")
    check(moves["apply"].instate(["disabled"]), "busy state disables apply")
    reply = receive()
    check(reply["status"]=="preview" and view.revision==0, "nonmutating preview")
    check(view.nodes["cash"]["variable"].get()=="120000", "unchanged preview value")
    check("117000" in view.status_var.get(), "preview is visible without state change")
    check("receipt" not in reply and "result" not in reply, "compact operation response")
    view.details_button.invoke()
    receipt = receive()
    check(receipt["status"]=="details" and receipt["receipt"]["status"]=="ok", "lazy execution details")
    check(view.revision==0, "details preserve revision")
    for child in root.winfo_children():
        if isinstance(child, tk.Toplevel):
            child.destroy()
    moves["apply"].invoke()
    reply = receive()
    check(reply["status"]=="applied" and view.revision==1, "commit")
    check(view.nodes["cash"]["variable"].get()=="117000", "committed amount")
    check(view.nodes["total"]["value_widget"] is total, "stable unchanged value widget")
    check(view.nodes["cash"]["value_widget"] is cash, "stable changed value widget")
    check(not any(s["id"]=="total" for s in reply["updates"]), "no redundant slot update")
    moves["controls"]["amount"].set("999999")
    moves["apply"].invoke()
    reply = receive()
    check(reply["status"]=="rejected" and view.revision==1, "rejected transaction")
    check(view.nodes["cash"]["variable"].get()=="117000", "rejection preserves data")
    freeze = view.nodes["freeze"]
    freeze["controls"]["value"].set(True)
    freeze["apply"].invoke()
    reply = receive()
    check(reply["status"]=="applied" and view.revision==2, "freeze")
    check(not view.nodes["move"]["root"].winfo_ismapped(), "hidden operation")
    check(view.nodes["activity"]["children"].last[0]==1, "hidden sibling compacts tracks")
    check(view.nodes["notice"]["visible"], "visible notification")
    freeze["controls"]["value"].set(False)
    freeze["apply"].invoke()
    reply = receive()
    check(reply["status"]=="applied" and view.revision==3, "unfreeze")
    check(view.nodes["move"]["root"].winfo_ismapped(), "restored operation")
    check(view.nodes["activity"]["children"].last[0]==2, "visible sibling restores tracks")
    check(not view.nodes["notice"]["root"].winfo_ismapped(), "hidden notification")
    view.refresh_button.invoke()
    reply = receive()
    check(reply["status"]=="refreshed" and not reply["updates"], "unchanged refresh")
    # Exercise the production event pump with a raw pipe reader still blocked
    # when the window closes. No synchronous test driver reads this response.
    tk_version = root.tk.call("info", "patchlevel")
    loop_failures = []
    def finish_loop():
        if view.pending is not None:
            root.after(10, finish_loop)
            return
        if view.status_var.get() != "Application refreshed.":
            loop_failures.append("production pump did not apply refresh")
        root.destroy()
    def start_loop():
        view.status_var.set("Awaiting pump")
        view.refresh_button.invoke()
        root.after(10, finish_loop)
    def timeout_loop():
        loop_failures.append("production event pump timeout")
        root.destroy()
    root.after(0, start_loop)
    root.after(5000, timeout_loop)
    module.run_message_loop(view, source)
    check(not loop_failures, str(loop_failures))
    print(json.dumps({"status":"passed","tk":tk_version,
                      "scenarios":["native window","desktop grid","mobile-size grid","restored geometry","theme switch","nonmutating preview","lazy execution details","durable apply","stable widgets","sparse slots","rejection","reactive visibility","refresh","production event pump and close","canonical spanning and track compaction"],
                      "scenariosPassed":15}),file=sys.stderr)
finally:
    try:
        root.destroy()
    except tk.TclError:
        pass
