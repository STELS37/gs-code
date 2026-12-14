"""Candidate HTTP routes from ordinary FastAPI module-level decorators.

No application or third-party package is imported or executed.
"""
import ast

METHODS = {"GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "TRACE", "CONNECT"}


def literal(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value or None
    return None



def primitive(node):
    if isinstance(node, ast.Constant):
        value = node.value
        if isinstance(value, bool):
            return "boolean"
        if isinstance(value, str):
            return "string"
        if isinstance(value, (int, float)):
            return "number"
        if value is None:
            return "null"
    return "unknown"


def response_shapes(node, decorator, file, location):
    objects = []
    complete = len(node.decorator_list) == 1 and node.returns is None
    # These kwargs can alter output shape or serialization.
    if any(kw.arg in (None, "response_model", "response_class", "response_model_include",
                      "response_model_exclude", "response_model_exclude_unset",
                      "response_model_exclude_defaults", "response_model_exclude_none")
           for kw in decorator.keywords):
        complete = False

    def visit(statement):
        nonlocal complete
        if isinstance(statement, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)):
            return
        if isinstance(statement, ast.Return):
            value = statement.value
            if not isinstance(value, ast.Dict) or not all(
                    isinstance(key, ast.Constant) and isinstance(key.value, str) for key in value.keys):
                complete = False
                return
            fields = {}
            for key, field in zip(value.keys, value.values):
                fields[key.value] = dict(name=key.value, required=True, type=primitive(field))
            objects.append(dict(fields=[fields[k] for k in sorted(fields)],
                                evidence=location(file, value)))
            return
        if isinstance(statement, (ast.Yield, ast.YieldFrom)):
            complete = False
        for child in ast.iter_child_nodes(statement):
            visit(child)

    for statement in node.body:
        visit(statement)
    # A function can fall through implicitly. Only claim the observed literal
    # alternatives are complete for this narrow, final-return subset.
    if not node.body or not isinstance(node.body[-1], ast.Return):
        complete = False
    return dict(schema="gs-code/http-shapes-v1", kind="observed",
                complete=complete and bool(objects), objects=objects)

def build_python_http(trees, declarations, location, flow):
    facts = []
    returns = {p["owner"]: p["id"] for p in flow["ports"] if p["kind"] == "return"}
    for file, tree in trees.items():
        # Count possible module-scope bindings, including conditional writes.
        # Only direct imports and direct constructor assignments are recognized.
        bindings = {}
        mutated = set()
        constructors = {}
        imported_modules = {}

        def bind(name):
            if name:
                bindings[name] = bindings.get(name, 0) + 1

        def visit_binding(n):
            if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                bind(n.name)
                return
            if isinstance(n, ast.Lambda):
                return
            if isinstance(n, ast.ImportFrom):
                for alias in n.names:
                    bind(alias.asname or alias.name)
                return
            if isinstance(n, ast.Import):
                for alias in n.names:
                    bind(alias.asname or alias.name.split(".")[0])
                return
            if isinstance(n, ast.Name) and isinstance(n.ctx, (ast.Store, ast.Del)):
                bind(n.id)
            if isinstance(n, (ast.Attribute, ast.Subscript)) and isinstance(n.ctx, (ast.Store, ast.Del)):
                base = n.value
                while isinstance(base, (ast.Attribute, ast.Subscript)):
                    base = base.value
                if isinstance(base, ast.Name):
                    mutated.add(base.id)
            if isinstance(n, ast.ExceptHandler):
                bind(n.name)
            if isinstance(n, (ast.MatchAs, ast.MatchStar)):
                bind(n.name)
            if isinstance(n, ast.MatchMapping):
                bind(n.rest)
            for child in ast.iter_child_nodes(n):
                visit_binding(child)

        for statement in tree.body:
            visit_binding(statement)
            if isinstance(statement, ast.ImportFrom) and statement.level == 0 and statement.module == "fastapi":
                for alias in statement.names:
                    if alias.name == "FastAPI":
                        constructors[alias.asname or alias.name] = statement.lineno
            elif isinstance(statement, ast.Import):
                for alias in statement.names:
                    if alias.name == "fastapi":
                        imported_modules[alias.asname or alias.name] = statement.lineno

        apps = {}
        for statement in tree.body:
            if not isinstance(statement, (ast.Assign, ast.AnnAssign)):
                continue
            targets = statement.targets if isinstance(statement, ast.Assign) else [statement.target]
            value = statement.value
            if not isinstance(value, ast.Call):
                continue
            ctor = value.func
            constructor = None
            if isinstance(ctor, ast.Name):
                constructor = constructors.get(ctor.id)
                constructor_name = ctor.id
            elif (isinstance(ctor, ast.Attribute) and ctor.attr == "FastAPI"
                  and isinstance(ctor.value, ast.Name)):
                constructor = imported_modules.get(ctor.value.id)
                constructor_name = ctor.value.id
            if (constructor is None or constructor >= statement.lineno
                    or bindings.get(constructor_name) != 1 or constructor_name in mutated):
                continue
            for target in targets:
                if isinstance(target, ast.Name) and bindings.get(target.id) == 1 and target.id not in mutated:
                    apps[target.id] = statement.lineno
        for node in tree.body:
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) or node not in declarations:
                continue
            for decorator in node.decorator_list:
                if not (isinstance(decorator, ast.Call) and isinstance(decorator.func, ast.Attribute)
                        and isinstance(decorator.func.value, ast.Name) and decorator.func.value.id in apps
                        and apps[decorator.func.value.id] < decorator.lineno):
                    continue
                method = decorator.func.attr.upper()
                if method not in METHODS or decorator.func.attr != method.lower():
                    continue
                address = literal(decorator.args[0]) if decorator.args else None
                if not decorator.args:
                    paths = [kw.value for kw in decorator.keywords if kw.arg == "path"]
                    if len(paths) == 1:
                        address = literal(paths[0])
                owner = declarations[node]
                fact = dict(owner=owner, protocol="http", role="provide", method=method, address=address,
                            certainty="candidate", detail="FastAPI app decorator; router mounting and runtime dispatch are not inferred",
                            **location(file, decorator))
                fact["responseShapes"] = response_shapes(node, decorator, file, location)
                if owner in returns:
                    fact["responsePort"] = returns[owner]
                facts.append(fact)
    return dict(schema="gs-code/interfaces-v1", facts=facts)
