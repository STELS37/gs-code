"""Candidate value/control dependencies derived from ast and lexical symbol tables.

Target programs are never imported or executed. Storage is flow-insensitive;
call binding and heap identity are not runtime proofs.
"""
import ast
import hashlib
import json
import symtable


def packed(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def digest(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


class Flow:
    def __init__(self, location, segment):
        self.location = location
        self.segment = segment
        self.ports = {}
        self.edges = {}
        self.boundaries = {}

    def port(self, scope, kind, name, identity, node):
        at = self.location(scope.file, node)
        identity = "flow:" + digest(packed([scope.owner, kind, identity]))
        if identity not in self.ports:
            text = self.segment(scope.file, node)
            self.ports[identity] = dict(id=identity, owner=scope.owner, kind=kind,
                                        name=name, contentHash=digest(text or ""), **at)
        return identity

    def edge(self, source, target, kind, scope, node):
        if not source or not target or source == target:
            return
        key = (source, kind, target)
        e = self.edges.setdefault(key, {"from": source, "to": target, "kind": kind,
                                        "certainty": "candidate", "evidence": []})
        at = self.location(scope.file, node)
        if at not in e["evidence"]:
            e["evidence"].append(at)

    def gap(self, scope, node, kind, detail):
        b = dict(owner=scope.owner, kind=kind, detail=detail, **self.location(scope.file, node))
        self.boundaries[packed(b)] = b

    def finish(self):
        return dict(schema="gs-code/flow-v1",
                    ports=sorted(self.ports.values(), key=lambda p: p["id"]),
                    edges=[e for _, e in sorted(self.edges.items())],
                    boundaries=[b for _, b in sorted(self.boundaries.items())])


class Scope:
    def __init__(self, file, owner, table, parent=None):
        self.file, self.owner, self.table, self.parent = file, owner, table, parent
        self.module = parent.module if parent else self
        self.storage = {}
        self.definitions = {}
        self.imports = {}
        self.rebound = set()
        self.used_children = set()

    def lookup(self, name):
        try:
            return self.table.lookup(name)
        except KeyError:
            return None

    def binding_scope(self, name):
        if not self.parent:
            return self
        symbol = self.lookup(name)
        if not symbol:
            return None
        if symbol.is_global():
            return self.module
        if symbol.is_local() or symbol.is_parameter():
            return self
        if symbol.is_free() or symbol.is_nonlocal():
            scope = self.parent
            while scope and scope.parent:
                if scope.table.get_type() != "class":
                    outer = scope.lookup(name)
                    if outer and (outer.is_local() or outer.is_parameter()):
                        return scope
                scope = scope.parent
        return None

    def child(self, node, owner, table_type):
        candidates = [t for t in self.table.get_children()
                      if t.get_id() not in self.used_children and t.get_name() == node.name
                      and t.get_lineno() == node.lineno and t.get_type() == table_type]
        if len(candidates) != 1:
            return None
        table = candidates[0]
        self.used_children.add(table.get_id())
        return Scope(self.file, owner, table, self)


def build_python_flow(trees, declarations, sources, modules, location, segment):
    flow = Flow(location, segment)
    scopes, functions, module_scopes, by_scope = {}, {}, {}, {}
    processed = set()
    expressions = {}

    def site(scope, node):
        loc = location(scope.file, node)
        return [loc["file"], loc["start"], loc["end"]]

    def guard(guards, target, scope, node):
        for source in guards:
            flow.edge(source, target, "control", scope, node)

    def storage(scope, name, node):
        binding = scope.binding_scope(name)
        if binding is None:
            return None
        if name not in binding.storage:
            # A use in a nested scope can refer to an outer binding. The storage
            # port belongs to that lexical scope, with the first observed location.
            binding.storage[name] = flow.port(binding, "storage", name, name, node)
        return binding.storage[name]

    # Register lexical scopes and storage before extracting reads and calls.
    # Comprehensions, lambdas, type parameter scopes and patterns require their
    # own binding models; do not attribute their bindings to the enclosing scope.
    def register(node, scope):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            child = scope.child(node, declarations[node],
                                "class" if isinstance(node, ast.ClassDef) else "function")
            if child is None:
                flow.gap(scope, node, "scope", "Lexical symbol-table scope not resolved")
                return
            scopes[node] = child
            scope.definitions.setdefault(node.name, []).append(node)
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                positional = [*node.args.posonlyargs, *node.args.args]
                keywords = list(node.args.kwonlyargs)
                other = [arg for arg in (node.args.vararg, node.args.kwarg) if arg]
                params = {}
                for i, arg in enumerate([*positional, *keywords, *other]):
                    params[arg.arg] = flow.port(child, "parameter", arg.arg, i, arg)
                    child.storage[arg.arg] = params[arg.arg]
                functions[node] = dict(scope=child, params=params,
                    positional=[a.arg for a in positional],
                    keyword_names={a.arg for a in [*node.args.args, *keywords]},
                    variadic=bool(other), returns=flow.port(child, "return", "return", "return", node))
                by_scope[child] = functions[node]
                if other:
                    flow.gap(child, node, "parameter", "Variadic argument binding is not modeled")
                for default in [*node.args.defaults, *(d for d in node.args.kw_defaults if d)]:
                    register(default, scope)
            else:
                flow.gap(child, node, "class", "Class construction, descriptors and instance identity are not modeled")
                for base in node.bases:
                    register(base, scope)
                for keyword in node.keywords:
                    register(keyword.value, scope)
            for statement in node.body:
                register(statement, child)
            return
        if isinstance(node, (ast.Lambda, ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)):
            flow.gap(scope, node, "scope", "Comprehension or lambda binding is not modeled")
            return
        if isinstance(node, ast.Name) and isinstance(node.ctx, (ast.Store, ast.Del)):
            owner = scope.binding_scope(node.id)
            if owner:
                owner.rebound.add(node.id)
                storage(scope, node.id, node)
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            for alias in node.names:
                name = alias.asname or (alias.name.split(".")[0] if isinstance(node, ast.Import) else alias.name)
                scope.imports.setdefault(name, []).append((node, alias))
        for child in ast.iter_child_nodes(node):
            register(child, scope)

    for file, tree in trees.items():
        table = symtable.symtable(sources[file], file, "exec")
        scope = Scope(file, "file:" + file, table)
        module_scopes[file] = scope
        flow.gap(scope, None, "coverage",
                 "Flow-insensitive, context-insensitive candidate graph; heap, runtime dispatch and complete control flow are not modeled")
        for statement in tree.body:
            register(statement, scope)

    def resolve_call(name, scope):
        binding = scope.binding_scope(name)
        if not binding or name in binding.rebound:
            return None
        definitions = binding.definitions.get(name, [])
        imports = binding.imports.get(name, [])
        if len(definitions) == 1 and not imports:
            return functions.get(definitions[0])
        if definitions or len(imports) != 1:
            return None
        node, alias = imports[0]
        if not isinstance(node, ast.ImportFrom) or node.level or node.module not in modules:
            return None
        target_scope = module_scopes.get(modules[node.module])
        if not target_scope or alias.name in target_scope.rebound or alias.name in target_scope.imports:
            return None
        targets = target_scope.definitions.get(alias.name, [])
        return functions.get(targets[0]) if len(targets) == 1 else None

    def read(node, scope, guards=()):
        if node is None:
            return None
        if node in expressions:
            return expressions[node]
        kind = "call-result" if isinstance(node, ast.Call) else "expression"
        name = node.id if isinstance(node, ast.Name) else type(node).__name__
        target = flow.port(scope, kind, name, site(scope, node), node)
        expressions[node] = target

        def value(child, edge_kind="value", child_guards=guards):
            source = read(child, scope, child_guards)
            flow.edge(source, target, edge_kind, scope, node)
            return source

        if isinstance(node, ast.Name):
            binding = scope.binding_scope(node.id)
            source = binding.storage.get(node.id) if binding else None
            if source:
                flow.edge(source, target, "read", scope, node)
            else:
                flow.gap(scope, node, "read", "Value origin not resolved to modeled storage or parameter")
        elif isinstance(node, ast.Constant):
            pass
        elif isinstance(node, ast.Call):
            positional = [read(a, scope, guards) for a in node.args]
            keywords = [(a.arg, read(a.value, scope, guards)) for a in node.keywords]
            info = resolve_call(node.func.id, scope) if isinstance(node.func, ast.Name) else None
            simple = (info and not info["variadic"] and not any(isinstance(a, ast.Starred) for a in node.args)
                      and len(positional) <= len(info["positional"])
                      and all(name in info["keyword_names"] for name, _ in keywords))
            pairs = list(zip(info["positional"], positional)) + keywords if simple else []
            simple = simple and len({name for name, _ in pairs}) == len(pairs)
            if simple:
                for name, source in pairs:
                    flow.edge(source, info["params"][name], "argument", scope, node)
                flow.edge(info["returns"], target, "result", scope, node)
                flow.gap(scope, node, "dispatch", "Python name binding can change at runtime")
            else:
                for source in [*positional, *(source for _, source in keywords)]:
                    flow.edge(source, target, "opaque", scope, node)
                flow.gap(scope, node, "call", "Unmodeled call, spread or signature; argument/result relation is opaque")
            if isinstance(node.func, ast.Attribute):
                value(node.func.value, "opaque")
            elif not isinstance(node.func, ast.Name):
                value(node.func, "opaque")
            guard(guards, target, scope, node)
        elif isinstance(node, ast.IfExp):
            condition = value(node.test, "control")
            value(node.body, child_guards=(*guards, condition))
            value(node.orelse, child_guards=(*guards, condition))
        elif isinstance(node, ast.NamedExpr):
            value(node.value)
            write(node.target, target, scope, node, guards)
        elif isinstance(node, (ast.Attribute, ast.Subscript)):
            value(node.value)
            if isinstance(node, ast.Subscript):
                value(node.slice)
            flow.gap(scope, node, "alias", "Field/element access has unresolved object identity")
        elif isinstance(node, (ast.Lambda, ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)):
            flow.gap(scope, node, "scope", "Nested expression binding is not modeled")
        elif isinstance(node, ast.BoolOp):
            for i, child in enumerate(node.values):
                value(child)
                if i < len(node.values)-1:
                    flow.edge(read(child, scope, guards), target, "control", scope, node)
        else:
            for child in ast.iter_child_nodes(node):
                if isinstance(child, ast.expr):
                    value(child)
            if not isinstance(node, (ast.BinOp, ast.UnaryOp, ast.Compare, ast.Await,
                                     ast.Tuple, ast.List, ast.Set, ast.Dict, ast.Starred,
                                     ast.FormattedValue, ast.JoinedStr, ast.Slice)):
                flow.gap(scope, node, "expression", "Expression semantics only partially modeled: " + type(node).__name__)
        return target

    def write(target, source, scope, node, guards):
        if isinstance(target, ast.Name):
            port = storage(scope, target.id, target)
            if port:
                flow.edge(source, port, "write", scope, node)
                guard(guards, port, scope, node)
                return
        elif isinstance(target, (ast.Attribute, ast.Subscript)):
            read(target.value, scope, guards)
        flow.gap(scope, target, "write", "Computed, destructured or indirect write storage is unresolved")

    def walk(node, scope, guards=()):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            if node in processed or node not in scopes:
                return
            processed.add(node)
            child = scopes[node]
            if node.decorator_list:
                flow.gap(child, node, "dispatch", "Decorators may replace callable or class")
            info = functions.get(node)
            if info:
                for name, default in zip(info["positional"][-len(node.args.defaults):] if node.args.defaults else [],
                                         node.args.defaults):
                    flow.edge(read(default, scope, guards), info["params"][name], "value", scope, default)
                for arg, default in zip(node.args.kwonlyargs, node.args.kw_defaults):
                    if default:
                        flow.edge(read(default, scope, guards), info["params"][arg.arg], "value", scope, default)
            for statement in node.body:
                walk(statement, child)
            return
        if isinstance(node, (ast.Return, ast.Raise)):
            if isinstance(node, ast.Return):
                info = by_scope.get(scope)
                if not info:
                    return
                target, expression = info["returns"], node.value
            else:
                target, expression = flow.port(scope, "throw", "raise", site(scope, node), node), node.exc
            flow.edge(read(expression, scope, guards), target, "value", scope, node)
            guard(guards, target, scope, node)
            return
        if isinstance(node, (ast.Assign, ast.AnnAssign, ast.AugAssign)):
            source = read(node.value, scope, guards)
            if isinstance(node, ast.AugAssign):
                target = flow.port(scope, "expression", "AugAssign", site(scope, node), node)
                flow.edge(read(node.target, scope, guards), target, "value", scope, node)
                flow.edge(source, target, "value", scope, node)
                source = target
            targets = node.targets if isinstance(node, ast.Assign) else [node.target]
            for target in targets:
                if node.value is not None:
                    write(target, source, scope, node, guards)
            return
        if isinstance(node, (ast.If, ast.While)):
            condition = read(node.test, scope, guards)
            if isinstance(node, ast.While):
                flow.gap(scope, node, "control", "Loop iterations and reaching definitions are not modeled")
            for statement in [*node.body, *node.orelse]:
                walk(statement, scope, (*guards, condition))
            return
        if isinstance(node, (ast.For, ast.AsyncFor, ast.Try, ast.With, ast.AsyncWith, ast.Match)):
            flow.gap(scope, node, "control", "Complex control flow only partially modeled")
        if isinstance(node, (ast.Import, ast.ImportFrom, ast.Global, ast.Nonlocal)):
            return
        if isinstance(node, ast.expr):
            read(node, scope, guards)
            return
        for child in ast.iter_child_nodes(node):
            walk(child, scope, guards)

    for file, tree in trees.items():
        for statement in tree.body:
            walk(statement, module_scopes[file])
    return flow.finish()
