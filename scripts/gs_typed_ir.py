#!/usr/bin/env python3
"""Canonical platform-independent Typed IR (gs-typed-ir/v1) & pluggable backend bridge.

Bridges `.gs` source modules to pluggable target backends via a single verified,
JSON-serializable Typed IR carrying:
  - Type IDs aligned with `src/selfhost/unified-type-graph-6stage.gs`:
      1 = int (64-bit two's complement)
      2 = bool (represented as 0/1 int at ABI boundary)
      3 = text
      4 = ints
  - Explicit statically inferred capability set:
      compute, mem_linear, io_read, io_write
  - Fail-closed capability & type verification BEFORE any target codegen.

Backends in the pluggable registry:
  - wasm32-mvp          (executes via node WebAssembly API)
  - aarch64-linux-elf64 (standalone zero-libc ARMv8-A A64 ELF64, executes via qemu-aarch64)
  - x86_64-linux-elf64  (standalone zero-libc x86-64 ELF64, executes natively on Linux)
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import tempfile
from pathlib import Path
from typing import Any, Callable

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from gs_mini_lower import (  # noqa: E402
    BUILTINS,
    FnDef,
    LowerError,
    _validate_module,
    compile_gs_to_aarch64_elf64,
    compile_gs_to_wasm32,
    compile_gs_to_x86_64_elf64,
    parse_gs_module,
)

IR_SCHEMA = "gs-typed-ir/v1"

# Aligned with src/selfhost/unified-type-graph-6stage.gs Stage 1 primitive type IDs
TYPE_INT = 1
TYPE_BOOL = 2
TYPE_TEXT = 3
TYPE_INTS = 4
VALID_TYPES = {TYPE_INT, TYPE_BOOL, TYPE_TEXT, TYPE_INTS}

ALL_CAPS = frozenset({"compute", "mem_linear", "io_read", "io_write"})

BACKEND_CAPABILITIES: dict[str, frozenset[str]] = {
    "wasm32-mvp": frozenset({"compute", "mem_linear", "io_read", "io_write"}),
    "aarch64-linux-elf64": frozenset({"compute", "mem_linear", "io_read", "io_write"}),
    "x86_64-linux-elf64": frozenset({"compute", "mem_linear", "io_read", "io_write"}),
}

BUILTIN_CAPS: dict[str, frozenset[str]] = {
    "mem_read_u8": frozenset({"mem_linear"}),
    "mem_write_u8": frozenset({"mem_linear"}),
    "mem_read_u64": frozenset({"mem_linear"}),
    "mem_write_u64": frozenset({"mem_linear"}),
    "io_write_stdout": frozenset({"mem_linear", "io_write"}),
    "io_read_stdin": frozenset({"mem_linear", "io_read"}),
}


class TypedIRError(ValueError):
    """Fail-closed Typed IR schema, type, or capability error."""


def canonical_ir_json(ir: dict[str, Any]) -> str:
    return json.dumps(ir, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def ir_sha256(ir: dict[str, Any]) -> str:
    return hashlib.sha256(canonical_ir_json(ir).encode("utf-8")).hexdigest()


def _expr_to_ir(e: Any) -> dict[str, Any]:
    k = e[0]
    if k == "int":
        return {"op": "const_i64", "type_id": TYPE_INT, "value": int(e[1])}
    if k == "var":
        return {"op": "var", "type_id": TYPE_INT, "name": e[1]}
    if k == "un":
        return {"op": "unary", "type_id": TYPE_INT, "unary_op": e[1], "arg": _expr_to_ir(e[2])}
    if k == "bin":
        op = e[1]
        tid = TYPE_BOOL if op in ("==", "!=", "<", "<=", ">", ">=", "&&", "||") else TYPE_INT
        return {"op": "binary", "type_id": tid, "bin_op": op, "lhs": _expr_to_ir(e[2]), "rhs": _expr_to_ir(e[3])}
    if k == "ifexpr":
        return {
            "op": "if_expr",
            "type_id": TYPE_INT,
            "cond": _expr_to_ir(e[1]),
            "then": _expr_to_ir(e[2]),
            "else": _expr_to_ir(e[3]),
        }
    if k == "call":
        callee, args = e[1], e[2]
        return {
            "op": "call",
            "type_id": TYPE_INT,
            "callee": callee,
            "is_builtin": callee in BUILTINS,
            "args": [_expr_to_ir(a) for a in args],
        }
    raise TypedIRError(f"unsupported expr node for Typed IR: {k!r}")


def _stmt_to_ir(st: tuple[str, ...]) -> dict[str, Any]:
    sk = st[0]
    if sk == "let":
        return {"stmt": "let", "name": st[1], "type_id": TYPE_INT, "value": _expr_to_ir(st[2])}
    if sk == "assign":
        return {"stmt": "assign", "name": st[1], "type_id": TYPE_INT, "value": _expr_to_ir(st[2])}
    if sk == "return":
        return {"stmt": "return", "value": _expr_to_ir(st[1])}
    if sk == "expr":
        return {"stmt": "expr", "value": _expr_to_ir(st[1])}
    if sk == "if":
        return {
            "stmt": "if",
            "cond": _expr_to_ir(st[1]),
            "then": [_stmt_to_ir(s) for s in st[2]],
            "else": [_stmt_to_ir(s) for s in st[3]],
        }
    if sk == "while":
        return {
            "stmt": "while",
            "cond": _expr_to_ir(st[1]),
            "body": [_stmt_to_ir(s) for s in st[2]],
        }
    if sk == "break":
        return {"stmt": "break"}
    if sk == "continue":
        return {"stmt": "continue"}
    raise TypedIRError(f"unsupported stmt node for Typed IR: {sk!r}")


def _ir_expr_to_gs(node: dict[str, Any]) -> str:
    op = node.get("op")
    tid = node.get("type_id")
    if tid not in VALID_TYPES:
        raise TypedIRError(f"invalid type_id {tid!r} in expr {op!r}")
    if op == "const_i64":
        return str(int(node["value"]))
    if op == "var":
        return str(node["name"])
    if op == "unary":
        return f"({node['unary_op']}{_ir_expr_to_gs(node['arg'])})"
    if op == "binary":
        return f"({_ir_expr_to_gs(node['lhs'])} {node['bin_op']} {_ir_expr_to_gs(node['rhs'])})"
    if op == "if_expr":
        return (
            f"(if {_ir_expr_to_gs(node['cond'])} {{ {_ir_expr_to_gs(node['then'])} }} "
            f"else {{ {_ir_expr_to_gs(node['else'])} }})"
        )
    if op == "call":
        args_s = ", ".join(_ir_expr_to_gs(a) for a in node["args"])
        return f"{node['callee']}({args_s})"
    raise TypedIRError(f"unknown IR expr op: {op!r}")


def _ir_stmt_to_gs(st: dict[str, Any]) -> str:
    sk = st.get("stmt")
    if sk == "let":
        if st.get("type_id") not in VALID_TYPES:
            raise TypedIRError(f"invalid type_id {st.get('type_id')!r} in let {st.get('name')!r}")
        return f"let mut {st['name']}: int = {_ir_expr_to_gs(st['value'])};"
    if sk == "assign":
        if st.get("type_id") not in VALID_TYPES:
            raise TypedIRError(f"invalid type_id {st.get('type_id')!r} in assign {st.get('name')!r}")
        return f"{st['name']} = {_ir_expr_to_gs(st['value'])};"
    if sk == "return":
        return f"return {_ir_expr_to_gs(st['value'])};"
    if sk == "expr":
        return f"{_ir_expr_to_gs(st['value'])};"
    if sk == "if":
        then_s = "\n".join(_ir_stmt_to_gs(s) for s in st["then"])
        else_s = "\n".join(_ir_stmt_to_gs(s) for s in st["else"])
        if st["else"]:
            return f"if {_ir_expr_to_gs(st['cond'])} {{\n{then_s}\n}} else {{\n{else_s}\n}}"
        return f"if {_ir_expr_to_gs(st['cond'])} {{\n{then_s}\n}}"
    if sk == "while":
        body_s = "\n".join(_ir_stmt_to_gs(s) for s in st["body"])
        return f"while {_ir_expr_to_gs(st['cond'])} {{\n{body_s}\n}}"
    if sk == "break":
        return "break;"
    if sk == "continue":
        return "continue;"
    raise TypedIRError(f"unknown IR stmt kind: {sk!r}")


def build_typed_ir(src: str, module_name: str = "module") -> dict[str, Any]:
    """Parse & validate `.gs` source into canonical platform-independent `gs-typed-ir/v1`."""
    try:
        fns: list[FnDef] = parse_gs_module(src)
        used_builtins = _validate_module(fns)
    except LowerError as exc:
        raise TypedIRError(f"frontend validation failed: {exc}") from exc

    caps: set[str] = {"compute"}
    for b in sorted(used_builtins):
        caps.update(BUILTIN_CAPS[b])

    ir_fns = [
        {
            "name": fn.name,
            "params": [{"name": p, "type_id": TYPE_INT} for p in fn.params],
            "return_type_id": TYPE_INT,
            "body": [_stmt_to_ir(s) for s in fn.body],
        }
        for fn in fns
    ]
    return {
        "schema_version": IR_SCHEMA,
        "type_graph_ref": "src/selfhost/unified-type-graph-6stage.gs",
        "module": module_name,
        "required_capabilities": sorted(caps),
        "used_builtins": sorted(used_builtins),
        "functions": ir_fns,
    }


def ir_to_gs_source(ir: dict[str, Any]) -> str:
    """Re-emit canonical `.gs` source from a validated Typed IR object."""
    parts: list[str] = []
    for fn in ir["functions"]:
        if fn.get("return_type_id") not in VALID_TYPES:
            raise TypedIRError(f"invalid return_type_id in fn {fn.get('name')!r}")
        params = []
        for p in fn["params"]:
            if p.get("type_id") not in VALID_TYPES:
                raise TypedIRError(f"invalid param type_id in fn {fn.get('name')!r}")
            params.append(f"{p['name']}: int")
        body = "\n".join(_ir_stmt_to_gs(s) for s in fn["body"])
        parts.append(f"fn {fn['name']}({', '.join(params)}) -> int {{\n{body}\n}}")
    return "\n\n".join(parts) + "\n"


def verify_typed_ir(
    ir: dict[str, Any],
    target: str,
    allowed_caps: set[str] | frozenset[str] | None = None,
) -> list[str]:
    """Fail-closed validation of schema, types, capabilities, and target compatibility."""
    if ir.get("schema_version") != IR_SCHEMA:
        raise TypedIRError(f"unsupported IR schema: {ir.get('schema_version')!r} (expected {IR_SCHEMA!r})")
    if target not in BACKEND_CAPABILITIES:
        raise TypedIRError(f"unknown backend target: {target!r}")
    req = ir.get("required_capabilities")
    if not isinstance(req, list) or not all(isinstance(c, str) for c in req):
        raise TypedIRError("required_capabilities must be a list of strings")
    unknown = set(req) - ALL_CAPS
    if unknown:
        raise TypedIRError(f"CAP_UNKNOWN: unknown capabilities {sorted(unknown)}")
    req_set = set(req)
    target_caps = BACKEND_CAPABILITIES[target]
    unsupported = req_set - target_caps
    if unsupported:
        raise TypedIRError(
            f"CAP_UNSUPPORTED_ON_TARGET: target {target!r} lacks capabilities {sorted(unsupported)}"
        )
    if allowed_caps is not None:
        unknown_allow = set(allowed_caps) - ALL_CAPS
        if unknown_allow:
            raise TypedIRError(f"CAP_UNKNOWN: unknown allowed capability {sorted(unknown_allow)}")
        denied = req_set - set(allowed_caps)
        if denied:
            raise TypedIRError(f"CAP_DENIED: required capabilities {sorted(denied)} not in allowed_caps")
    # Re-validate all type IDs & reconstructed AST structure before codegen
    _ = ir_to_gs_source(ir)
    return sorted(req_set)


def _backend_wasm32(
    ir: dict[str, Any], entry: str | None = None, entry_args: list[int] | None = None
) -> tuple[bytes, dict[str, Any]]:
    _ = entry, entry_args
    return compile_gs_to_wasm32(ir_to_gs_source(ir))


def _backend_aarch64(
    ir: dict[str, Any], entry: str | None = None, entry_args: list[int] | None = None
) -> tuple[bytes, dict[str, Any]]:
    return compile_gs_to_aarch64_elf64(ir_to_gs_source(ir), entry=entry, entry_args=entry_args)


def _backend_x86_64(
    ir: dict[str, Any], entry: str | None = None, entry_args: list[int] | None = None
) -> tuple[bytes, dict[str, Any]]:
    return compile_gs_to_x86_64_elf64(ir_to_gs_source(ir), entry=entry, entry_args=entry_args)


BACKEND_REGISTRY: dict[str, Callable[[dict[str, Any], str | None, list[int] | None], tuple[bytes, dict[str, Any]]]] = {
    "wasm32-mvp": _backend_wasm32,
    "aarch64-linux-elf64": _backend_aarch64,
    "x86_64-linux-elf64": _backend_x86_64,
}


def compile_typed_ir(
    ir: dict[str, Any],
    target: str,
    allowed_caps: set[str] | frozenset[str] | None = None,
    entry: str | None = None,
    entry_args: list[int] | None = None,
) -> tuple[bytes, dict[str, Any]]:
    """Verify Typed IR fail-closed, then dispatch to pluggable target backend."""
    checked_caps = verify_typed_ir(ir, target, allowed_caps=allowed_caps)
    if target not in BACKEND_REGISTRY:
        raise TypedIRError(
            f"BACKEND_NOT_WIRED: target {target!r} has no direct Typed IR emitter in gs_typed_ir.py"
        )
    blob, meta = BACKEND_REGISTRY[target](ir, entry, entry_args)
    meta = dict(meta)
    meta["ir_schema"] = IR_SCHEMA
    meta["ir_sha256_12"] = ir_sha256(ir)[:12]
    meta["checked_capabilities"] = checked_caps
    return blob, meta


def _ensure_under_tmp(path: Path) -> Path:
    resolved = path.resolve()
    tmp_root = Path("/tmp").resolve()
    if resolved != tmp_root and tmp_root not in resolved.parents:
        raise TypedIRError(f"FAIL-CLOSED: output path must reside under /tmp/: {resolved}")
    return resolved


def main() -> int:
    p = argparse.ArgumentParser(description="GS Unified Typed IR (gs-typed-ir/v1) & pluggable backend CLI")
    p.add_argument("--input", default=None, help="Input .gs source file")
    p.add_argument("--ir", default=None, help="Input gs-typed-ir/v1 JSON file")
    p.add_argument("--emit-ir", default=None, help="Output path under /tmp/ for canonical IR JSON")
    p.add_argument("--target", default=None, help="Target backend: wasm32-mvp, aarch64-linux-elf64, x86_64-linux-elf64")
    p.add_argument("--out", default=None, help="Output binary path under /tmp/")
    p.add_argument("--entry", default=None, help="Entry function name (ELF64 backends)")
    p.add_argument("--args", default=None, help="Comma-separated integer args (ELF64 backends)")
    p.add_argument("--allow-caps", default=None, help="Comma-separated allowed capability tokens")
    p.add_argument("--json", action="store_true", help="Print JSON summary")
    args = p.parse_args()

    try:
        if bool(args.input) == bool(args.ir):
            raise TypedIRError("specify exactly one of --input or --ir")
        if args.input:
            in_path = Path(args.input)
            if not in_path.is_file():
                raise TypedIRError(f"input file not found: {in_path}")
            ir = build_typed_ir(in_path.read_text(encoding="utf-8"), module_name=in_path.stem)
        else:
            ir = json.loads(Path(args.ir).read_text(encoding="utf-8"))

        if args.emit_ir:
            out_ir = _ensure_under_tmp(Path(args.emit_ir))
            out_ir.parent.mkdir(parents=True, exist_ok=True)
            out_ir.write_text(canonical_ir_json(ir) + "\n", encoding="utf-8")

        if args.target is None:
            info = {
                "schema_version": ir.get("schema_version"),
                "ir_sha256_12": ir_sha256(ir)[:12],
                "ir_sha256": ir_sha256(ir),
                "required_capabilities": ir.get("required_capabilities"),
                "functions": [f["name"] for f in ir.get("functions", [])],
            }
            print(json.dumps(info, indent=2) if args.json else f"OK ir sha256_12={info['ir_sha256_12']} caps={','.join(info['required_capabilities'])}")
            return 0

        allowed = None
        if args.allow_caps is not None:
            allowed = {x.strip() for x in args.allow_caps.split(",") if x.strip()}
        entry_args: list[int] = []
        if args.args is not None and args.args.strip() != "":
            entry_args = [int(x.strip(), 0) for x in args.args.split(",")]

        blob, meta = compile_typed_ir(ir, args.target, allowed_caps=allowed, entry=args.entry, entry_args=entry_args)
        if args.out:
            out_bin = _ensure_under_tmp(Path(args.out))
            out_bin.parent.mkdir(parents=True, exist_ok=True)
        else:
            td = _ensure_under_tmp(Path(tempfile.mkdtemp(prefix="gs-ir-out-", dir="/tmp")))
            ext = ".wasm" if args.target == "wasm32-mvp" else ".elf"
            out_bin = td / f"{ir.get('module', 'out')}{ext}"
        out_bin.write_bytes(blob)
        if args.target != "wasm32-mvp":
            os.chmod(out_bin, 0o755)
        h = hashlib.sha256(blob).hexdigest()
        res = {
            "target": args.target,
            "bytes": len(blob),
            "sha256_12": h[:12],
            "sha256": h,
            "output_path": str(out_bin),
            "meta": meta,
        }
        print(json.dumps(res, indent=2) if args.json else f"OK backend={args.target} bytes={len(blob)} sha256_12={h[:12]} path={out_bin}")
        return 0
    except (TypedIRError, LowerError, ValueError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
