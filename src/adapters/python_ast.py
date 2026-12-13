"""Read explicitly supplied Python sources. Never import or execute the target."""
import ast
import hashlib
import json
import pathlib
import sys

root = pathlib.Path(sys.argv[1]).resolve(strict=True)
requested = json.load(sys.stdin)
nodes, edges, effects, boundaries, diagnostics, inputs = [], {}, [], [], [], []
source_files = {}
modules = {}
ordinals = {}


def digest(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def packed(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def utf16_length(text):
    return len(text.encode("utf-16-le")) // 2


for name in sorted(set(requested)):
    p = pathlib.PurePosixPath(name)
    if p.is_absolute() or ".." in p.parts or p.suffix != ".py" or str(p) != name:
        raise ValueError("Expected canonical relative .py path: " + name)
    target = (root / name).resolve(strict=True)
    if not target.is_relative_to(root):
        raise ValueError("Source resolves outside project: " + name)
    # tokenize.open recognizes PEP 263 source encoding without executing code.
    import tokenize
    with tokenize.open(target) as f:
        text = f.read()
    source_files[name] = text
    inputs.append({"file": name, "kind": "source", "hash": digest(text)})
    if len(p.parts) == 1 and p.stem != "__init__":
        modules[p.stem] = name


def location(file, node=None):
    text = source_files[file]
    if node is None:
        lines = text.split("\n")
        return dict(file=file, start=0, end=utf16_length(text), line=1, column=1,
                    endLine=len(lines), endColumn=utf16_length(lines[-1])+1)
    lines = [line+"\n" for line in text.split("\n")[:-1]] + [text.split("\n")[-1]]
    def position(line, byte_col):
        prefix = lines[line-1].encode("utf-8")[:byte_col].decode("utf-8")
        return utf16_length("".join(lines[:line-1])+prefix), utf16_length(prefix)+1
    start, col = position(node.lineno, node.col_offset)
    end, endcol = position(node.end_lineno, node.end_col_offset)
    return dict(file=file, start=start, end=end, line=node.lineno, column=col,
                endLine=node.end_lineno, endColumn=endcol)


def edge(owner, target, kind, file, node):
    if owner == target and kind != "calls":
        return
    k = (owner, kind, target)
    e = edges.setdefault(k, dict(from_=owner, to=target, kind=kind, certainty="candidate" if kind == "calls" else "static-observation", evidence=[]))
    at = location(file, node)
    if at not in e["evidence"]:
        e["evidence"].append(at)


def boundary(owner, kind, detail, file, node=None):
    boundaries.append(dict(owner=owner, kind=kind, detail=detail, **location(file,node)))


def effect(owner, kind, file, node):
    effects.append(dict(owner=owner, kind=kind, detail=type(node).__name__, **location(file,node)))


trees, declarations, top_names = {}, {}, {}
for file, text in source_files.items():
    owner = "file:"+file
    nodes.append(dict(id=owner, kind="Module", category="file", name=file,
                      contentHash=digest(text), **location(file)))
    try:
        trees[file] = ast.parse(text, filename=file)
        # compile validates scoping and contextual syntax (without executing).
        compile(trees[file], file, "exec")
    except SyntaxError as e:
        diagnostics.append(dict(category="Error", code="PY_SYNTAX", file=file,
                                line=e.lineno or 1, message=e.msg))
        boundary(owner,"syntax","Python source could not be compiled",file)
        trees.pop(file,None)
        continue
    top_names[file] = {}
    def register(n, parent):
        if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef,ast.ClassDef)):
            kind=type(n).__name__
            name=n.name
            key=(parent,kind,name)
            ordinal=ordinals.get(key,0)
            ordinals[key]=ordinal+1
            identity="decl:"+digest(packed(key+(ordinal,)))
            declarations[n]=identity
            category="type" if isinstance(n,ast.ClassDef) else "function"
            nodes.append(dict(id=identity, owner=parent, kind=kind, category=category,
                              name=name, ordinal=ordinal,
                              contentHash=digest(ast.get_source_segment(text,n) or ""), **location(file,n)))
            edge(parent,identity,"contains",file,n)
            if parent==owner and n in trees[file].body:
                top_names[file].setdefault(name,[]).append(identity)
            parent=identity
        for child in ast.iter_child_nodes(n):
            register(child,parent)
    register(trees[file],owner)

for file, tree in trees.items():
    owner="file:"+file
    names={k:list(v) for k,v in top_names[file].items()}
    for n in tree.body:
        if isinstance(n,ast.ImportFrom) and n.level==0 and n.module in modules:
            for alias in n.names:
                targets=top_names.get(modules[n.module],{}).get(alias.name,[])
                if targets:
                    names.setdefault(alias.asname or alias.name,[]).extend(targets)
    def visit(n,parent):
        parent=declarations.get(n,parent)
        if isinstance(n,ast.Import):
            for alias in n.names:
                if alias.name in modules:
                    edge(parent,"file:"+modules[alias.name],"imports",file,n)
                else:
                    boundary(parent,"external","Import outside declared flat source set",file,n)
        elif isinstance(n,ast.ImportFrom):
            if n.level==0 and n.module in modules:
                edge(parent,"file:"+modules[n.module],"imports",file,n)
            else:
                boundary(parent,"external","Relative or external import not resolved",file,n)
        elif isinstance(n,ast.Call):
            if isinstance(n.func,ast.Name):
                for target in names.get(n.func.id,[]):
                    edge(parent,target,"calls",file,n)
            boundary(parent,"dispatch","Python call target is only a candidate",file,n)
        elif isinstance(n,(ast.Assign,ast.AnnAssign,ast.AugAssign,ast.NamedExpr)):
            effect(parent,"write",file,n)
            boundary(parent,"state","Python assignment and aliases not fully resolved",file,n)
        elif isinstance(n,ast.Await):
            effect(parent,"await",file,n)
        elif isinstance(n,ast.Raise):
            effect(parent,"throw",file,n)
        elif isinstance(n,ast.Delete):
            effect(parent,"delete",file,n)
            boundary(parent,"state","Python deletion not fully resolved",file,n)
        if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef,ast.ClassDef)) and n.decorator_list:
            boundary(parent,"dispatch","Decorators can change runtime binding",file,n)
        for child in ast.iter_child_nodes(n):
            visit(child,parent)
    # Explicitly report global incompleteness even for a file with no calls.
    boundary(owner,"coverage","Python lexical analysis is not a complete runtime model",file)
    visit(tree,owner)

result_edges=[]
for _,e in sorted(edges.items()):
    e["from"]=e.pop("from_")
    result_edges.append(e)
print(packed(dict(compiler=".".join(map(str,sys.version_info[:3])),
                  configHash=digest(packed({"files":sorted(source_files)})),
                  inputs=inputs,nodes=sorted(nodes,key=lambda n:n["id"]),edges=result_edges,
                  effects=sorted(effects,key=packed),boundaries=sorted(boundaries,key=packed),
                  diagnostics=diagnostics)))
