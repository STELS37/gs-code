#!/usr/bin/env python3
"""Pure-Python .gs -> (wasm32-mvp, aarch64-linux-elf64) compiler lowering.

Compiles a fail-closed, deterministic subset of real `.gs` algorithmic &
streaming byte-processing programs into standalone binaries (zero C files,
zero external assemblers):
  - Functions:
      fn f(a: int, b: int) -> int = expr;
      fn f(a: int, b: int) -> int { ... }
  - Statements:
      let [mut] x[: int] = expr;
      x = expr;
      if cond { ... } [else if ... | else { ... }]
      while cond { ... }
      break;
      continue;
      return expr;
      expr;
  - Expressions:
      64-bit int literals (dec/hex), true/false, identifiers,
      unary (-, +, !, ~),
      binary (||, &&, |, ^, &, ==, !=, <, <=, >, >=, <<, >>, +, -, *, /, %),
      parentheses, if cond { a } else { b }, direct calls f(e1, ...).
  - Bounded linear memory (64 KiB) & minimal stdin/stdout I/O builtins (fail-closed OOB):
      mem_read_u8(addr) -> int
      mem_write_u8(addr, val) -> int
      mem_read_u64(addr) -> int
      mem_write_u64(addr, val) -> int
      io_write_stdout(addr, len) -> int
      io_read_stdin(addr, max_len) -> int
"""
from __future__ import annotations

import dataclasses
import re
import struct
from typing import Any

MEM_SIZE = 65536
A64_MEM_VADDR = 0x410000
A64_OOB_EXIT_CODE = 139

BUILTINS: dict[str, int] = {
    "mem_read_u8": 1,
    "mem_write_u8": 2,
    "mem_read_u64": 1,
    "mem_write_u64": 2,
    "io_write_stdout": 2,
    "io_read_stdin": 2,
}


class LowerError(ValueError):
    """Fail-closed parse, validation, or lowering error."""


def encode_uleb128(val: int) -> bytes:
    if val < 0:
        raise LowerError(f"negative uleb128: {val}")
    out = bytearray()
    while True:
        b = val & 0x7F
        val >>= 7
        if val:
            out.append(b | 0x80)
        else:
            out.append(b)
            break
    return bytes(out)


def encode_sleb128(val: int) -> bytes:
    out = bytearray()
    more = True
    while more:
        byte = val & 0x7F
        val >>= 7
        if (val == 0 and (byte & 0x40) == 0) or (val == -1 and (byte & 0x40) != 0):
            more = False
        else:
            byte |= 0x80
        out.append(byte)
    return bytes(out)


# ---------------------------------------------------------------------------
# Lexer & AST
# ---------------------------------------------------------------------------

_TOKEN_SPEC = [
    ("SKIP", r"[ \t\r\n]+|//[^\n]*|/\*[\s\S]*?\*/"),
    ("HEX", r"0[xX][0-9a-fA-F_]+"),
    ("INT", r"[0-9][0-9_]*"),
    ("OP2", r"->|==|!=|<=|>=|&&|\|\||<<|>>"),
    ("OP1", r"[+\-*/%<>!=&|^~(),:;{}]"),
    ("ID", r"[A-Za-z_][A-Za-z0-9_]*"),
]
_TOKEN_RE = re.compile("|".join(f"(?P<{k}>{v})" for k, v in _TOKEN_SPEC))
_KEYWORDS = {"fn", "let", "mut", "if", "else", "while", "break", "continue", "return", "true", "false"}


@dataclasses.dataclass(frozen=True)
class Tok:
    kind: str
    val: str
    pos: int


def tokenize(src: str) -> list[Tok]:
    toks: list[Tok] = []
    idx = 0
    while idx < len(src):
        m = _TOKEN_RE.match(src, idx)
        if not m:
            snippet = src[idx : idx + 20].replace("\n", "\\n")
            raise LowerError(f"unexpected character at offset {idx}: {snippet!r}")
        kind = m.lastgroup or ""
        val = m.group()
        idx = m.end()
        if kind == "SKIP":
            continue
        if kind == "ID" and val in _KEYWORDS:
            kind = "KW"
        toks.append(Tok(kind, val, m.start()))
    toks.append(Tok("EOF", "", len(src)))
    return toks


@dataclasses.dataclass
class FnDef:
    name: str
    params: list[str]
    body: list[tuple[str, Any]]


class _Parser:
    def __init__(self, toks: list[Tok]) -> None:
        self.toks = toks
        self.i = 0

    def peek(self, offset: int = 0) -> Tok:
        p = self.i + offset
        return self.toks[p] if p < len(self.toks) else self.toks[-1]

    def eat(self, val: str | None = None, kind: str | None = None) -> Tok:
        t = self.peek()
        if val is not None and t.val != val:
            raise LowerError(f"expected {val!r} at offset {t.pos}, got {t.val!r}")
        if kind is not None and t.kind != kind:
            raise LowerError(f"expected {kind} at offset {t.pos}, got {t.kind}({t.val!r})")
        self.i += 1
        return t

    def parse_module(self) -> list[FnDef]:
        fns: list[FnDef] = []
        while self.peek().kind != "EOF":
            fns.append(self.parse_fn())
        if not fns:
            raise LowerError("empty .gs module: expected at least one fn")
        return fns

    def parse_fn(self) -> FnDef:
        self.eat("fn", "KW")
        name = self.eat(kind="ID").val
        self.eat("(")
        params: list[str] = []
        if self.peek().val != ")":
            while True:
                p = self.eat(kind="ID").val
                if self.peek().val == ":":
                    self.eat(":")
                    _ty = self.eat(kind="ID").val
                params.append(p)
                if self.peek().val == ",":
                    self.eat(",")
                    continue
                break
        self.eat(")")
        if self.peek().val == "->":
            self.eat("->")
            _ret_ty = self.eat(kind="ID").val
        if self.peek().val == "=":
            self.eat("=")
            expr = self.parse_expr()
            if self.peek().val == ";":
                self.eat(";")
            return FnDef(name, params, [("return", expr)])
        return FnDef(name, params, self.parse_block())

    def parse_block(self) -> list[tuple[str, Any]]:
        self.eat("{")
        stmts: list[tuple[str, Any]] = []
        while self.peek().val != "}":
            t = self.peek()
            if t.kind == "EOF":
                raise LowerError("unterminated block '{'")
            if t.kind == "KW" and t.val == "let":
                self.eat("let", "KW")
                if self.peek().kind == "KW" and self.peek().val == "mut":
                    self.eat("mut", "KW")
                vname = self.eat(kind="ID").val
                if self.peek().val == ":":
                    self.eat(":")
                    _ty = self.eat(kind="ID").val
                self.eat("=")
                expr = self.parse_expr()
                if self.peek().val == ";":
                    self.eat(";")
                stmts.append(("let", vname, expr))
            elif t.kind == "KW" and t.val == "return":
                self.eat("return", "KW")
                expr = self.parse_expr()
                if self.peek().val == ";":
                    self.eat(";")
                stmts.append(("return", expr))
            elif t.kind == "KW" and t.val == "if":
                stmts.append(self.parse_if_stmt())
            elif t.kind == "KW" and t.val == "while":
                self.eat("while", "KW")
                cond = self.parse_expr()
                body = self.parse_block()
                stmts.append(("while", cond, body))
            elif t.kind == "KW" and t.val == "break":
                self.eat("break", "KW")
                if self.peek().val == ";":
                    self.eat(";")
                stmts.append(("break",))
            elif t.kind == "KW" and t.val == "continue":
                self.eat("continue", "KW")
                if self.peek().val == ";":
                    self.eat(";")
                stmts.append(("continue",))
            elif t.kind == "ID" and self.peek(1).val == "=":
                vname = self.eat(kind="ID").val
                self.eat("=")
                expr = self.parse_expr()
                if self.peek().val == ";":
                    self.eat(";")
                stmts.append(("assign", vname, expr))
            else:
                expr = self.parse_expr()
                if self.peek().val == ";":
                    self.eat(";")
                stmts.append(("expr", expr))
        self.eat("}")
        return stmts

    def parse_if_stmt(self) -> tuple[str, Any]:
        self.eat("if", "KW")
        cond = self.parse_expr()
        then_b = self.parse_block()
        else_b: list[tuple[str, Any]] = []
        if self.peek().kind == "KW" and self.peek().val == "else":
            self.eat("else", "KW")
            if self.peek().kind == "KW" and self.peek().val == "if":
                else_b = [self.parse_if_stmt()]
            else:
                else_b = self.parse_block()
        return ("if", cond, then_b, else_b)

    def parse_expr(self) -> Any:
        return self.parse_or()

    def parse_or(self) -> Any:
        left = self.parse_and()
        while self.peek().val == "||":
            op = self.eat().val
            left = ("bin", op, left, self.parse_and())
        return left

    def parse_and(self) -> Any:
        left = self.parse_bitor()
        while self.peek().val == "&&":
            op = self.eat().val
            left = ("bin", op, left, self.parse_bitor())
        return left

    def parse_bitor(self) -> Any:
        left = self.parse_bitxor()
        while self.peek().val == "|":
            op = self.eat().val
            left = ("bin", op, left, self.parse_bitxor())
        return left

    def parse_bitxor(self) -> Any:
        left = self.parse_bitand()
        while self.peek().val == "^":
            op = self.eat().val
            left = ("bin", op, left, self.parse_bitand())
        return left

    def parse_bitand(self) -> Any:
        left = self.parse_cmp()
        while self.peek().val == "&":
            op = self.eat().val
            left = ("bin", op, left, self.parse_cmp())
        return left

    def parse_cmp(self) -> Any:
        left = self.parse_shift()
        while self.peek().val in ("==", "!=", "<", "<=", ">", ">="):
            op = self.eat().val
            left = ("bin", op, left, self.parse_shift())
        return left

    def parse_shift(self) -> Any:
        left = self.parse_add()
        while self.peek().val in ("<<", ">>"):
            op = self.eat().val
            left = ("bin", op, left, self.parse_add())
        return left

    def parse_add(self) -> Any:
        left = self.parse_mul()
        while self.peek().val in ("+", "-"):
            op = self.eat().val
            left = ("bin", op, left, self.parse_mul())
        return left

    def parse_mul(self) -> Any:
        left = self.parse_unary()
        while self.peek().val in ("*", "/", "%"):
            op = self.eat().val
            left = ("bin", op, left, self.parse_unary())
        return left

    def parse_unary(self) -> Any:
        if self.peek().val in ("-", "+", "!", "~"):
            op = self.eat().val
            return ("un", op, self.parse_unary())
        return self.parse_primary()

    def parse_primary(self) -> Any:
        t = self.peek()
        if t.kind == "INT":
            self.eat()
            return ("int", int(t.val.replace("_", ""), 10))
        if t.kind == "HEX":
            self.eat()
            return ("int", int(t.val.replace("_", ""), 16))
        if t.kind == "KW" and t.val in ("true", "false"):
            self.eat()
            return ("int", 1 if t.val == "true" else 0)
        if t.kind == "KW" and t.val == "if":
            self.eat("if", "KW")
            cond = self.parse_expr()
            self.eat("{")
            then_e = self.parse_expr()
            if self.peek().val == ";":
                self.eat(";")
            self.eat("}")
            self.eat("else", "KW")
            if self.peek().kind == "KW" and self.peek().val == "if":
                else_e = self.parse_primary()
            else:
                self.eat("{")
                else_e = self.parse_expr()
                if self.peek().val == ";":
                    self.eat(";")
                self.eat("}")
            return ("ifexpr", cond, then_e, else_e)
        if t.val == "(":
            self.eat("(")
            expr = self.parse_expr()
            self.eat(")")
            return expr
        if t.kind == "ID":
            name = self.eat().val
            if self.peek().val == "(":
                self.eat("(")
                args: list[Any] = []
                if self.peek().val != ")":
                    while True:
                        args.append(self.parse_expr())
                        if self.peek().val == ",":
                            self.eat(",")
                            continue
                        break
                self.eat(")")
                return ("call", name, args)
            return ("var", name)
        raise LowerError(f"unexpected token in expression at offset {t.pos}: {t.kind}({t.val!r})")


def parse_gs_module(src: str) -> list[FnDef]:
    fns = _Parser(tokenize(src)).parse_module()
    seen: set[str] = set()
    for fn in fns:
        if fn.name in BUILTINS:
            raise LowerError(f"cannot redefine builtin function: {fn.name}")
        if fn.name in seen:
            raise LowerError(f"duplicate function definition: {fn.name}")
        seen.add(fn.name)
    return fns


def _collect_locals(fn: FnDef) -> dict[str, int]:
    locs: dict[str, int] = {p: idx for idx, p in enumerate(fn.params)}

    def walk(stmts: list[tuple[str, Any]]) -> None:
        for st in stmts:
            if st[0] == "let":
                vname = st[1]
                if vname not in locs:
                    locs[vname] = len(locs)
            elif st[0] == "if":
                walk(st[2])
                walk(st[3])
            elif st[0] == "while":
                walk(st[2])

    walk(fn.body)
    return locs


def _validate_module(fns: list[FnDef]) -> set[str]:
    arity = {fn.name: len(fn.params) for fn in fns}
    used_builtins: set[str] = set()
    for fn in fns:
        locs = _collect_locals(fn)

        def chk_expr(e: Any) -> None:
            k = e[0]
            if k == "int":
                return
            if k == "var":
                if e[1] not in locs:
                    raise LowerError(f"unknown variable {e[1]!r} in fn {fn.name!r}")
                return
            if k == "un":
                chk_expr(e[2])
                return
            if k == "bin":
                chk_expr(e[2])
                chk_expr(e[3])
                return
            if k == "ifexpr":
                chk_expr(e[1])
                chk_expr(e[2])
                chk_expr(e[3])
                return
            if k == "call":
                callee, args = e[1], e[2]
                if callee in BUILTINS:
                    if len(args) != BUILTINS[callee]:
                        raise LowerError(
                            f"arity mismatch calling builtin {callee!r} in {fn.name!r}: "
                            f"got {len(args)}, expected {BUILTINS[callee]}"
                        )
                    used_builtins.add(callee)
                elif callee in arity:
                    if len(args) != arity[callee]:
                        raise LowerError(
                            f"arity mismatch calling {callee!r} in {fn.name!r}: "
                            f"got {len(args)}, expected {arity[callee]}"
                        )
                else:
                    raise LowerError(f"unknown callee {callee!r} in fn {fn.name!r}")
                for a in args:
                    chk_expr(a)
                return
            raise LowerError(f"unknown expr node: {k}")

        def chk_stmts(stmts: list[tuple[str, Any]], loop_depth: int) -> None:
            for st in stmts:
                sk = st[0]
                if sk in ("return", "expr"):
                    chk_expr(st[1])
                elif sk == "let":
                    chk_expr(st[2])
                elif sk == "assign":
                    if st[1] not in locs:
                        raise LowerError(f"assignment to undeclared variable {st[1]!r} in fn {fn.name!r}")
                    chk_expr(st[2])
                elif sk == "if":
                    chk_expr(st[1])
                    chk_stmts(st[2], loop_depth)
                    chk_stmts(st[3], loop_depth)
                elif sk == "while":
                    chk_expr(st[1])
                    chk_stmts(st[2], loop_depth + 1)
                elif sk in ("break", "continue"):
                    if loop_depth <= 0:
                        raise LowerError(f"'{sk}' outside while loop in fn {fn.name!r}")

        chk_stmts(fn.body, 0)
    return used_builtins


# ---------------------------------------------------------------------------
# Backend 1: wasm32-mvp (structured stack-machine + optional memory & io_write)
# ---------------------------------------------------------------------------

def _wasm_sec(sec_id: int, payload: bytes) -> bytes:
    return bytes([sec_id]) + encode_uleb128(len(payload)) + payload


def compile_gs_to_wasm32(src: str) -> tuple[bytes, dict[str, Any]]:
    fns = parse_gs_module(src)
    used_builtins = _validate_module(fns)
    uses_mem = bool(used_builtins)
    uses_io_write = "io_write_stdout" in used_builtins
    uses_io_read = "io_read_stdin" in used_builtins
    import_fields: list[bytes] = []
    import_idx: dict[str, int] = {}
    if uses_io_write:
        import_idx["io_write_stdout"] = len(import_fields)
        import_fields.append(b"io_write")
    if uses_io_read:
        import_idx["io_read_stdin"] = len(import_fields)
        import_fields.append(b"io_read")
    num_imports = len(import_fields)

    fn_idx_map = {fn.name: num_imports + idx for idx, fn in enumerate(fns)}

    # Types: list of (param_types_bytes, ret_types_bytes)
    type_list: list[tuple[bytes, bytes]] = []
    type_map: dict[tuple[bytes, bytes], int] = {}

    def get_type_idx(params: bytes, rets: bytes) -> int:
        key = (params, rets)
        if key not in type_map:
            type_map[key] = len(type_list)
            type_list.append(key)
        return type_map[key]

    io_type_idx = get_type_idx(b"\x7F\x7F", b"\x7F") if num_imports > 0 else -1  # (i32, i32) -> i32
    fn_types = [get_type_idx(b"\x7E" * len(fn.params), b"\x7E") for fn in fns]

    t_payload = bytearray(encode_uleb128(len(type_list)))
    for p_b, r_b in type_list:
        t_payload.append(0x60)
        t_payload.extend(encode_uleb128(len(p_b)))
        t_payload.extend(p_b)
        t_payload.extend(encode_uleb128(len(r_b)))
        t_payload.extend(r_b)

    imp_sec = b""
    if num_imports > 0:
        mod_b = b"env"
        imp_payload = bytearray(encode_uleb128(num_imports))
        for field_b in import_fields:
            imp_payload.extend(
                encode_uleb128(len(mod_b)) + mod_b
                + encode_uleb128(len(field_b)) + field_b
                + b"\x00" + encode_uleb128(io_type_idx)
            )
        imp_sec = _wasm_sec(2, bytes(imp_payload))

    f_payload = bytearray(encode_uleb128(len(fns)))
    for ti in fn_types:
        f_payload.extend(encode_uleb128(ti))

    mem_sec = _wasm_sec(5, bytes([1, 0x00, 1])) if uses_mem else b""  # 1 page = 64 KiB

    export_count = len(fns) + (1 if uses_mem else 0)
    e_payload = bytearray(encode_uleb128(export_count))
    if uses_mem:
        mn = b"memory"
        e_payload.extend(encode_uleb128(len(mn)) + mn + b"\x02\x00")
    for idx, fn in enumerate(fns):
        name_b = fn.name.encode("utf-8")
        e_payload.extend(encode_uleb128(len(name_b)))
        e_payload.extend(name_b)
        e_payload.append(0x00)
        e_payload.extend(encode_uleb128(num_imports + idx))

    bodies: list[bytes] = []
    for fn in fns:
        locs = _collect_locals(fn)
        scratch_slots: dict[str, int] = {}
        next_local = len(locs)

        def get_scratch(name: str) -> int:
            nonlocal next_local
            if name not in scratch_slots:
                scratch_slots[name] = next_local
                next_local += 1
            return scratch_slots[name]

        code = bytearray()
        loop_stack: list[tuple[int, int]] = []

        def shift_loops(delta: int) -> None:
            for i in range(len(loop_stack)):
                bd, cd = loop_stack[i]
                loop_stack[i] = (bd + delta, cd + delta)

        def emit_bounds_trap(addr_slot: int, limit: int) -> None:
            # Unsigned check: if addr >=u limit -> unreachable
            code.append(0x20); code.extend(encode_uleb128(addr_slot))
            code.append(0x42); code.extend(encode_sleb128(limit))
            code.extend(b"\x5A")  # i64.ge_u
            code.extend(b"\x04\x40\x00\x0B")  # if (void) unreachable end

        def emit_expr(e: Any) -> None:
            k = e[0]
            if k == "int":
                v = e[1] & 0xFFFFFFFFFFFFFFFF
                if v >= (1 << 63):
                    v -= 1 << 64
                code.append(0x42)
                code.extend(encode_sleb128(v))
            elif k == "var":
                code.append(0x20)
                code.extend(encode_uleb128(locs[e[1]]))
            elif k == "un":
                op, inner = e[1], e[2]
                if op == "+":
                    emit_expr(inner)
                elif op == "-":
                    code.extend(b"\x42\x00")
                    emit_expr(inner)
                    code.append(0x7D)
                elif op == "!":
                    emit_expr(inner)
                    code.extend(b"\x50\xAD")
                elif op == "~":
                    emit_expr(inner)
                    code.extend(b"\x42\x7F\x85")
            elif k == "bin":
                op, a, b = e[1], e[2], e[3]
                if op == "&&":
                    emit_expr(a)
                    code.extend(b"\x42\x00\x52\x04\x7E")
                    shift_loops(1)
                    emit_expr(b)
                    code.extend(b"\x42\x00\x52\xAD\x05\x42\x00\x0B")
                    shift_loops(-1)
                    return
                if op == "||":
                    emit_expr(a)
                    code.extend(b"\x42\x00\x52\x04\x7E\x42\x01\x05")
                    shift_loops(1)
                    emit_expr(b)
                    code.extend(b"\x42\x00\x52\xAD\x0B")
                    shift_loops(-1)
                    return
                emit_expr(a)
                emit_expr(b)
                opmap = {
                    "+": (0x7C, False),
                    "-": (0x7D, False),
                    "*": (0x7E, False),
                    "/": (0x7F, False),
                    "%": (0x81, False),
                    "&": (0x83, False),
                    "|": (0x84, False),
                    "^": (0x85, False),
                    "<<": (0x86, False),
                    ">>": (0x88, False),
                    "==": (0x51, True),
                    "!=": (0x52, True),
                    "<": (0x53, True),
                    ">": (0x55, True),
                    "<=": (0x57, True),
                    ">=": (0x59, True),
                }
                if op not in opmap:
                    raise LowerError(f"unsupported binary op: {op}")
                opc, is_i32 = opmap[op]
                code.append(opc)
                if is_i32:
                    code.append(0xAD)
            elif k == "ifexpr":
                emit_expr(e[1])
                code.extend(b"\x42\x00\x52\x04\x7E")
                shift_loops(1)
                emit_expr(e[2])
                code.append(0x05)
                emit_expr(e[3])
                code.append(0x0B)
                shift_loops(-1)
            elif k == "call":
                callee, cargs = e[1], e[2]
                if callee == "mem_read_u8":
                    sa = get_scratch("_ma")
                    emit_expr(cargs[0])
                    code.append(0x21); code.extend(encode_uleb128(sa))
                    emit_bounds_trap(sa, MEM_SIZE)
                    code.append(0x20); code.extend(encode_uleb128(sa))
                    code.extend(b"\xA7\x31\x00\x00")  # i32.wrap_i64; i64.load8_u align=0 off=0
                elif callee == "mem_write_u8":
                    sa = get_scratch("_ma")
                    sv = get_scratch("_mv")
                    emit_expr(cargs[0])
                    code.append(0x21); code.extend(encode_uleb128(sa))
                    emit_expr(cargs[1])
                    code.extend(b"\x42\xFF\x01\x83")  # & 0xff
                    code.append(0x21); code.extend(encode_uleb128(sv))
                    emit_bounds_trap(sa, MEM_SIZE)
                    code.append(0x20); code.extend(encode_uleb128(sa))
                    code.append(0xA7)
                    code.append(0x20); code.extend(encode_uleb128(sv))
                    code.extend(b"\x3C\x00\x00")  # i64.store8 align=0 off=0
                    code.append(0x20); code.extend(encode_uleb128(sv))
                elif callee == "mem_read_u64":
                    sa = get_scratch("_ma")
                    emit_expr(cargs[0])
                    code.append(0x21); code.extend(encode_uleb128(sa))
                    emit_bounds_trap(sa, MEM_SIZE - 7)
                    code.append(0x20); code.extend(encode_uleb128(sa))
                    code.extend(b"\xA7\x29\x00\x00")  # i32.wrap_i64; i64.load align=0 off=0
                elif callee == "mem_write_u64":
                    sa = get_scratch("_ma")
                    sv = get_scratch("_mv")
                    emit_expr(cargs[0])
                    code.append(0x21); code.extend(encode_uleb128(sa))
                    emit_expr(cargs[1])
                    code.append(0x21); code.extend(encode_uleb128(sv))
                    emit_bounds_trap(sa, MEM_SIZE - 7)
                    code.append(0x20); code.extend(encode_uleb128(sa))
                    code.append(0xA7)
                    code.append(0x20); code.extend(encode_uleb128(sv))
                    code.extend(b"\x37\x00\x00")  # i64.store align=0 off=0
                    code.append(0x20); code.extend(encode_uleb128(sv))
                elif callee in ("io_write_stdout", "io_read_stdin"):
                    sa = get_scratch("_ma")
                    sl = get_scratch("_ml")
                    emit_expr(cargs[0])
                    code.append(0x21); code.extend(encode_uleb128(sa))
                    emit_expr(cargs[1])
                    code.append(0x21); code.extend(encode_uleb128(sl))
                    # Overflow-safe check: addr > MEM_SIZE || len > MEM_SIZE || addr + len > MEM_SIZE
                    emit_bounds_trap(sa, MEM_SIZE + 1)
                    emit_bounds_trap(sl, MEM_SIZE + 1)
                    code.append(0x20); code.extend(encode_uleb128(sa))
                    code.append(0x20); code.extend(encode_uleb128(sl))
                    code.append(0x7C)  # i64.add
                    code.append(0x42); code.extend(encode_sleb128(MEM_SIZE))
                    code.extend(b"\x56\x04\x40\x00\x0B")  # i64.gt_u; if unreachable end
                    code.append(0x20); code.extend(encode_uleb128(sa))
                    code.append(0xA7)
                    code.append(0x20); code.extend(encode_uleb128(sl))
                    code.append(0xA7)
                    code.append(0x10)
                    code.extend(encode_uleb128(import_idx[callee]))
                    code.append(0xAC)  # i64.extend_i32_s
                else:
                    for arg in cargs:
                        emit_expr(arg)
                    code.append(0x10)
                    code.extend(encode_uleb128(fn_idx_map[callee]))

        def emit_stmts(stmts: list[tuple[str, Any]]) -> None:
            for st in stmts:
                sk = st[0]
                if sk in ("let", "assign"):
                    emit_expr(st[2])
                    code.append(0x21)
                    code.extend(encode_uleb128(locs[st[1]]))
                elif sk == "return":
                    emit_expr(st[1])
                    code.append(0x0F)
                elif sk == "expr":
                    emit_expr(st[1])
                    code.append(0x1A)
                elif sk == "if":
                    emit_expr(st[1])
                    code.extend(b"\x42\x00\x52\x04\x40")
                    shift_loops(1)
                    emit_stmts(st[2])
                    if st[3]:
                        code.append(0x05)
                        emit_stmts(st[3])
                    code.append(0x0B)
                    shift_loops(-1)
                elif sk == "while":
                    code.extend(b"\x02\x40\x03\x40")
                    shift_loops(2)
                    loop_stack.append((1, 0))
                    emit_expr(st[1])
                    code.extend(b"\x50\x0D\x01")
                    emit_stmts(st[2])
                    code.extend(b"\x0C\x00\x0B\x0B")
                    loop_stack.pop()
                    shift_loops(-2)
                elif sk == "break":
                    bd, _cd = loop_stack[-1]
                    code.append(0x0C)
                    code.extend(encode_uleb128(bd))
                elif sk == "continue":
                    _bd, cd = loop_stack[-1]
                    code.append(0x0C)
                    code.extend(encode_uleb128(cd))

        emit_stmts(fn.body)
        code.extend(b"\x42\x00\x0B")

        extra_locals = next_local - len(fn.params)
        local_hdr = (
            encode_uleb128(1) + encode_uleb128(extra_locals) + b"\x7E"
            if extra_locals > 0
            else encode_uleb128(0)
        )
        bodies.append(local_hdr + bytes(code))

    c_payload = bytearray(encode_uleb128(len(bodies)))
    for b in bodies:
        c_payload.extend(encode_uleb128(len(b)))
        c_payload.extend(b)

    wasm = (
        b"\x00asm\x01\x00\x00\x00"
        + _wasm_sec(1, bytes(t_payload))
        + imp_sec
        + _wasm_sec(3, bytes(f_payload))
        + mem_sec
        + _wasm_sec(7, bytes(e_payload))
        + _wasm_sec(10, bytes(c_payload))
    )
    meta = {
        "functions": [fn.name for fn in fns],
        "arities": {fn.name: len(fn.params) for fn in fns},
        "uses_memory": uses_mem,
        "uses_io_write": uses_io_write,
        "uses_io_read": uses_io_read,
        "mem_size": MEM_SIZE if uses_mem else 0,
    }
    return wasm, meta


# ---------------------------------------------------------------------------
# Backend 2: aarch64-linux-elf64 (standalone zero-libc ARMv8-A A64 ELF64)
# ---------------------------------------------------------------------------

class _A64:
    def __init__(self) -> None:
        self.insns: list[int] = []
        self.fixups: list[tuple[int, str, str]] = []
        self.labels: dict[str, int] = {}

    def emit(self, word: int) -> None:
        self.insns.append(word & 0xFFFFFFFF)

    def label(self, name: str) -> None:
        self.labels[name] = len(self.insns)

    def emit_mov_imm64(self, rd: int, val: int) -> None:
        u = val & 0xFFFFFFFFFFFFFFFF
        emitted = False
        for hw in range(4):
            imm16 = (u >> (hw * 16)) & 0xFFFF
            if not emitted and imm16 != 0:
                self.emit(0xD2800000 | (hw << 21) | (imm16 << 5) | rd)
                emitted = True
            elif emitted and imm16 != 0:
                self.emit(0xF2800000 | (hw << 21) | (imm16 << 5) | rd)
        if not emitted:
            self.emit(0xD2800000 | rd)

    def push_x0(self) -> None:
        self.emit(0xD10043FF)  # sub sp, sp, #16
        self.emit(0xF90003E0)  # str x0, [sp]

    def pop(self, rd: int) -> None:
        self.emit(0xF94003E0 | rd)  # ldr rd, [sp]
        self.emit(0x910043FF)       # add sp, sp, #16

    def emit_branch(self, kind: str, target: str) -> None:
        self.fixups.append((len(self.insns), kind, target))
        self.emit(0xD503201F)

    def resolve(self) -> bytes:
        for idx, kind, target in self.fixups:
            if target not in self.labels:
                raise LowerError(f"undefined A64 label: {target}")
            imm = self.labels[target] - idx
            if kind == "b":
                self.insns[idx] = 0x14000000 | (imm & 0x3FFFFFF)
            elif kind == "bl":
                self.insns[idx] = 0x94000000 | (imm & 0x3FFFFFF)
            elif kind == "cbz_x0":
                if not (-(1 << 18) <= imm < (1 << 18)):
                    raise LowerError(f"cbz offset out of range: {imm}")
                self.insns[idx] = 0xB4000000 | ((imm & 0x7FFFF) << 5) | 0
            elif kind == "b_hs":
                self.insns[idx] = 0x54000000 | ((imm & 0x7FFFF) << 5) | 2
            elif kind == "b_hi":
                self.insns[idx] = 0x54000000 | ((imm & 0x7FFFF) << 5) | 8
            else:
                raise LowerError(f"unknown A64 fixup kind: {kind}")
        return b"".join(struct.pack("<I", w) for w in self.insns)


def compile_gs_to_aarch64_elf64(
    src: str, entry: str | None = None, entry_args: list[int] | None = None
) -> tuple[bytes, dict[str, Any]]:
    fns = parse_gs_module(src)
    used_builtins = _validate_module(fns)
    uses_mem = bool(used_builtins)
    fn_map = {fn.name: fn for fn in fns}
    entry_name = entry if entry is not None else fns[-1].name
    if entry_name not in fn_map:
        raise LowerError(f"entry function {entry_name!r} not found in module")
    entry_fn = fn_map[entry_name]
    args = entry_args if entry_args is not None else []
    if len(args) != len(entry_fn.params):
        raise LowerError(
            f"entry {entry_name!r} expects {len(entry_fn.params)} args, got {len(args)}"
        )
    if len(args) > 8:
        raise LowerError(f"aarch64 entry supports up to 8 args, got {len(args)}")

    a = _A64()
    lbl_counter = 0

    def new_lbl(prefix: str) -> str:
        nonlocal lbl_counter
        lbl_counter += 1
        return f".{prefix}_{lbl_counter}"

    a.label("_start")
    for idx, val in enumerate(args):
        a.emit_mov_imm64(idx, val)
    a.emit_branch("bl", f"fn_{entry_name}")
    a.emit(0xD2800BA8)  # movz x8, #93 (SYS_exit)
    a.emit(0xD4000001)  # svc #0

    if uses_mem:
        # Shared deterministic OOB trap stub -> exit(139)
        a.label("_trap_oob")
        a.emit_mov_imm64(0, A64_OOB_EXIT_CODE)
        a.emit(0xD2800BA8)  # movz x8, #93
        a.emit(0xD4000001)  # svc #0

    for fn in fns:
        if len(fn.params) > 8:
            raise LowerError(f"aarch64 fn {fn.name!r} supports up to 8 params")
        locs = _collect_locals(fn)
        frame_bytes = max(16, ((len(locs) * 8 + 15) // 16) * 16)
        epilogue_lbl = new_lbl(f"epi_{fn.name}")
        loop_stack: list[tuple[str, str]] = []

        a.label(f"fn_{fn.name}")
        a.emit(0xA9BF7BFD)
        a.emit(0x910003FD)
        a.emit(0xD1000000 | (frame_bytes << 10) | (31 << 5) | 31)

        def local_addr_x9(slot: int) -> None:
            off = (slot + 1) * 8
            a.emit(0xD1000000 | (off << 10) | (29 << 5) | 9)

        for p_idx in range(len(fn.params)):
            local_addr_x9(p_idx)
            a.emit(0xF9000120 | p_idx)

        def emit_expr(e: Any) -> None:
            k = e[0]
            if k == "int":
                a.emit_mov_imm64(0, e[1])
            elif k == "var":
                local_addr_x9(locs[e[1]])
                a.emit(0xF9400120)
            elif k == "un":
                op, inner = e[1], e[2]
                emit_expr(inner)
                if op == "-":
                    a.emit(0xCB0003E0)
                elif op == "!":
                    a.emit(0xEB1F001F)
                    a.emit(0x9A9F17E0)
                elif op == "~":
                    a.emit(0xAA2003E0)
            elif k == "bin":
                op, lhs, rhs = e[1], e[2], e[3]
                if op == "&&":
                    l_false = new_lbl("and_f")
                    l_end = new_lbl("and_e")
                    emit_expr(lhs)
                    a.emit_branch("cbz_x0", l_false)
                    emit_expr(rhs)
                    a.emit(0xEB1F001F)
                    a.emit(0x9A9F07E0)
                    a.emit_branch("b", l_end)
                    a.label(l_false)
                    a.emit_mov_imm64(0, 0)
                    a.label(l_end)
                    return
                if op == "||":
                    l_eval_r = new_lbl("or_r")
                    l_end = new_lbl("or_e")
                    emit_expr(lhs)
                    a.emit_branch("cbz_x0", l_eval_r)
                    a.emit_mov_imm64(0, 1)
                    a.emit_branch("b", l_end)
                    a.label(l_eval_r)
                    emit_expr(rhs)
                    a.emit(0xEB1F001F)
                    a.emit(0x9A9F07E0)
                    a.label(l_end)
                    return
                emit_expr(lhs)
                a.push_x0()
                emit_expr(rhs)
                a.emit(0xAA0003E1)
                a.pop(0)
                alu_map = {
                    "+": 0x8B010000,
                    "-": 0xCB010000,
                    "*": 0x9B017C00,
                    "/": 0x9AC10C00,
                    "&": 0x8A010000,
                    "|": 0xAA010000,
                    "^": 0xCA010000,
                    "<<": 0x9AC12000,
                    ">>": 0x9AC12400,
                }
                if op in alu_map:
                    a.emit(alu_map[op])
                elif op == "%":
                    a.emit(0x9AC10C02)
                    a.emit(0x9B018040)
                else:
                    cond_map = {"==": 0, "!=": 1, ">=": 10, "<": 11, ">": 12, "<=": 13}
                    if op not in cond_map:
                        raise LowerError(f"unsupported binary op: {op}")
                    a.emit(0xEB01001F)
                    a.emit(0x9A9F07E0 | ((cond_map[op] ^ 1) << 12) | 0)
            elif k == "ifexpr":
                l_else = new_lbl("ife")
                l_end = new_lbl("ifx")
                emit_expr(e[1])
                a.emit_branch("cbz_x0", l_else)
                emit_expr(e[2])
                a.emit_branch("b", l_end)
                a.label(l_else)
                emit_expr(e[3])
                a.label(l_end)
            elif k == "call":
                callee, cargs = e[1], e[2]
                if callee == "mem_read_u8":
                    emit_expr(cargs[0])  # x0 = addr
                    a.emit_mov_imm64(10, MEM_SIZE)
                    a.emit(0xEB0A001F)  # cmp x0, x10
                    a.emit_branch("b_hs", "_trap_oob")
                    a.emit_mov_imm64(9, A64_MEM_VADDR)
                    a.emit(0x38606920)  # ldrb w0, [x9, x0]
                elif callee == "mem_write_u8":
                    emit_expr(cargs[0])
                    a.push_x0()
                    emit_expr(cargs[1])
                    a.emit_mov_imm64(2, 0xFF)
                    a.emit(0x8A020001)  # and x1, x0, x2
                    a.pop(0)            # x0 = addr
                    a.emit_mov_imm64(10, MEM_SIZE)
                    a.emit(0xEB0A001F)
                    a.emit_branch("b_hs", "_trap_oob")
                    a.emit_mov_imm64(9, A64_MEM_VADDR)
                    a.emit(0x38206921)  # strb w1, [x9, x0]
                    a.emit(0xAA0103E0)  # mov x0, x1
                elif callee == "mem_read_u64":
                    emit_expr(cargs[0])
                    a.emit_mov_imm64(10, MEM_SIZE - 7)
                    a.emit(0xEB0A001F)
                    a.emit_branch("b_hs", "_trap_oob")
                    a.emit_mov_imm64(9, A64_MEM_VADDR)
                    a.emit(0xF8606920)  # ldr x0, [x9, x0]
                elif callee == "mem_write_u64":
                    emit_expr(cargs[0])
                    a.push_x0()
                    emit_expr(cargs[1])
                    a.emit(0xAA0003E1)  # mov x1, x0
                    a.pop(0)            # x0 = addr
                    a.emit_mov_imm64(10, MEM_SIZE - 7)
                    a.emit(0xEB0A001F)
                    a.emit_branch("b_hs", "_trap_oob")
                    a.emit_mov_imm64(9, A64_MEM_VADDR)
                    a.emit(0xF8206921)  # str x1, [x9, x0]
                    a.emit(0xAA0103E0)  # mov x0, x1
                elif callee in ("io_write_stdout", "io_read_stdin"):
                    emit_expr(cargs[0])
                    a.push_x0()
                    emit_expr(cargs[1])
                    a.emit(0xAA0003E2)  # x2 = len
                    a.pop(3)            # x3 = addr
                    a.emit_mov_imm64(10, MEM_SIZE)
                    a.emit(0xEB0A007F)  # cmp x3, x10
                    a.emit_branch("b_hi", "_trap_oob")
                    a.emit(0xEB0A005F)  # cmp x2, x10
                    a.emit_branch("b_hi", "_trap_oob")
                    a.emit(0x8B020064)  # add x4, x3, x2
                    a.emit(0xEB0A009F)  # cmp x4, x10
                    a.emit_branch("b_hi", "_trap_oob")
                    a.emit_mov_imm64(9, A64_MEM_VADDR)
                    a.emit(0x8B030121)  # add x1, x9, x3 (buf ptr)
                    if callee == "io_write_stdout":
                        a.emit_mov_imm64(0, 1)  # fd = 1 (stdout)
                        a.emit(0xD2800808)      # movz x8, #64 (SYS_write)
                    else:
                        a.emit_mov_imm64(0, 0)  # fd = 0 (stdin)
                        a.emit(0xD28007E8)      # movz x8, #63 (SYS_read)
                    a.emit(0xD4000001)          # svc #0 -> x0 = bytes transferred
                else:
                    for ca in cargs:
                        emit_expr(ca)
                        a.push_x0()
                    for idx in range(len(cargs) - 1, -1, -1):
                        a.pop(idx)
                    a.emit_branch("bl", f"fn_{callee}")

        def emit_stmts(stmts: list[tuple[str, Any]]) -> None:
            for st in stmts:
                sk = st[0]
                if sk in ("let", "assign"):
                    emit_expr(st[2])
                    local_addr_x9(locs[st[1]])
                    a.emit(0xF9000120)
                elif sk == "return":
                    emit_expr(st[1])
                    a.emit_branch("b", epilogue_lbl)
                elif sk == "expr":
                    emit_expr(st[1])
                elif sk == "if":
                    l_else = new_lbl("else")
                    l_end = new_lbl("endif")
                    emit_expr(st[1])
                    a.emit_branch("cbz_x0", l_else)
                    emit_stmts(st[2])
                    a.emit_branch("b", l_end)
                    a.label(l_else)
                    emit_stmts(st[3])
                    a.label(l_end)
                elif sk == "while":
                    l_cond = new_lbl("wcond")
                    l_end = new_lbl("wend")
                    loop_stack.append((l_end, l_cond))
                    a.label(l_cond)
                    emit_expr(st[1])
                    a.emit_branch("cbz_x0", l_end)
                    emit_stmts(st[2])
                    a.emit_branch("b", l_cond)
                    a.label(l_end)
                    loop_stack.pop()
                elif sk == "break":
                    a.emit_branch("b", loop_stack[-1][0])
                elif sk == "continue":
                    a.emit_branch("b", loop_stack[-1][1])

        emit_stmts(fn.body)
        a.emit_mov_imm64(0, 0)
        a.label(epilogue_lbl)
        a.emit(0x910003BF)
        a.emit(0xA8C17BFD)
        a.emit(0xD65F03C0)

    text = a.resolve()
    ehsize, phent, shent, page_align = 64, 56, 64, 4096
    phnum = 2 if uses_mem else 1
    base_vaddr = 0x400000
    text_off = page_align
    text_vaddr = base_vaddr + text_off
    ehdr = struct.pack(
        "<16sHHIQQQIHHHHHH",
        b"\x7fELF\x02\x01\x01" + b"\x00" * 9,
        2, 183, 1, text_vaddr, ehsize, 0, 0,
        ehsize, phent, phnum, shent, 0, 0,
    )
    ph_text = struct.pack(
        "<IIQQQQQQ",
        1, 5, text_off, text_vaddr, text_vaddr, len(text), len(text), page_align,
    )
    ph_bytes = ph_text
    if uses_mem:
        ph_bss = struct.pack(
            "<IIQQQQQQ",
            1, 6, 0, A64_MEM_VADDR, A64_MEM_VADDR, 0, MEM_SIZE, page_align,
        )
        ph_bytes = ph_text + ph_bss

    buf = bytearray(ehdr + ph_bytes)
    buf.extend(b"\x00" * (text_off - len(buf)))
    buf.extend(text)
    meta = {
        "functions": [fn.name for fn in fns],
        "entry": entry_name,
        "entry_args": args,
        "text_bytes": len(text),
        "uses_memory": uses_mem,
        "mem_size": MEM_SIZE if uses_mem else 0,
    }
    return bytes(buf), meta


# ---------------------------------------------------------------------------
# x86_64-linux-elf64 zero-libc backend (System V subset, 64 KiB linear mem)
# ---------------------------------------------------------------------------

X64_MEM_VADDR = 0x600000
X64_OOB_EXIT_CODE = 139
_X64_ARG_REGS = (7, 6, 2, 1, 8, 9)  # rdi, rsi, rdx, rcx, r8, r9


class _X64:
    def __init__(self) -> None:
        self.buf = bytearray()
        self.fixups: list[tuple[int, int, str]] = []  # (patch_off, next_insn_off, target)
        self.labels: dict[str, int] = {}

    def emit(self, bs: bytes) -> None:
        self.buf.extend(bs)

    def label(self, name: str) -> None:
        self.labels[name] = len(self.buf)

    def emit_mov_imm64(self, reg: int, val: int) -> None:
        u = val & 0xFFFFFFFFFFFFFFFF
        rex = 0x48 | (1 if reg >= 8 else 0)
        self.emit(bytes((rex, 0xB8 + (reg & 7))) + struct.pack("<Q", u))

    def emit_store_local(self, off: int, reg: int) -> None:
        rex = 0x48 | (4 if reg >= 8 else 0)
        modrm = 0x80 | ((reg & 7) << 3) | 5
        self.emit(bytes((rex, 0x89, modrm)) + struct.pack("<i", -off))

    def emit_load_local(self, off: int) -> None:
        self.emit(b"\x48\x8b\x85" + struct.pack("<i", -off))

    def push_rax(self) -> None:
        self.emit(b"\x50")

    def pop_reg(self, reg: int) -> None:
        if reg >= 8:
            self.emit(bytes((0x41, 0x58 + (reg & 7))))
        else:
            self.emit(bytes((0x58 + reg,)))

    def emit_rel32(self, opcode: bytes, target: str) -> None:
        self.emit(opcode)
        patch_off = len(self.buf)
        self.emit(b"\x00\x00\x00\x00")
        self.fixups.append((patch_off, len(self.buf), target))

    def emit_jmp(self, target: str) -> None:
        self.emit_rel32(b"\xe9", target)

    def emit_call(self, target: str) -> None:
        self.emit_rel32(b"\xe8", target)

    def emit_je(self, target: str) -> None:
        self.emit_rel32(b"\x0f\x84", target)

    def emit_jae(self, target: str) -> None:
        self.emit_rel32(b"\x0f\x83", target)

    def emit_ja(self, target: str) -> None:
        self.emit_rel32(b"\x0f\x87", target)

    def emit_cbz_rax(self, target: str) -> None:
        self.emit(b"\x48\x85\xc0")  # test rax, rax
        self.emit_je(target)

    def resolve(self) -> bytes:
        for patch_off, next_off, target in self.fixups:
            if target not in self.labels:
                raise LowerError(f"undefined x86_64 label: {target}")
            rel = self.labels[target] - next_off
            if not (-(1 << 31) <= rel < (1 << 31)):
                raise LowerError(f"x86_64 rel32 out of range for {target}: {rel}")
            struct.pack_into("<i", self.buf, patch_off, rel)
        return bytes(self.buf)


def compile_gs_to_x86_64_elf64(
    src: str, entry: str | None = None, entry_args: list[int] | None = None
) -> tuple[bytes, dict[str, Any]]:
    fns = parse_gs_module(src)
    used_builtins = _validate_module(fns)
    uses_mem = bool(used_builtins)
    fn_map = {fn.name: fn for fn in fns}
    entry_name = entry if entry is not None else fns[-1].name
    if entry_name not in fn_map:
        raise LowerError(f"entry function {entry_name!r} not found in module")
    entry_fn = fn_map[entry_name]
    args = entry_args if entry_args is not None else []
    if len(args) != len(entry_fn.params):
        raise LowerError(
            f"entry {entry_name!r} expects {len(entry_fn.params)} args, got {len(args)}"
        )
    if len(args) > len(_X64_ARG_REGS):
        raise LowerError(f"x86_64 entry supports up to {len(_X64_ARG_REGS)} args, got {len(args)}")

    x = _X64()
    lbl_counter = 0

    def new_lbl(prefix: str) -> str:
        nonlocal lbl_counter
        lbl_counter += 1
        return f".{prefix}_{lbl_counter}"

    x.label("_start")
    for idx, val in enumerate(args):
        x.emit_mov_imm64(_X64_ARG_REGS[idx], val)
    x.emit_call(f"fn_{entry_name}")
    x.emit(b"\x48\x89\xc7")              # mov rdi, rax
    x.emit(b"\xb8\x3c\x00\x00\x00")    # mov eax, 60 (SYS_exit)
    x.emit(b"\x0f\x05")                   # syscall

    if uses_mem:
        x.label("_trap_oob")
        x.emit(b"\xbf" + struct.pack("<I", X64_OOB_EXIT_CODE))  # mov edi, 139
        x.emit(b"\xb8\x3c\x00\x00\x00")                     # mov eax, 60
        x.emit(b"\x0f\x05")                                    # syscall

    for fn in fns:
        if len(fn.params) > len(_X64_ARG_REGS):
            raise LowerError(f"x86_64 fn {fn.name!r} supports up to {len(_X64_ARG_REGS)} params")
        locs = _collect_locals(fn)
        frame_bytes = max(16, ((len(locs) * 8 + 15) // 16) * 16)
        epilogue_lbl = new_lbl(f"epi_{fn.name}")
        loop_stack: list[tuple[str, str]] = []

        x.label(f"fn_{fn.name}")
        x.emit(b"\x55")                                      # push rbp
        x.emit(b"\x48\x89\xe5")                            # mov rbp, rsp
        x.emit(b"\x48\x81\xec" + struct.pack("<I", frame_bytes))  # sub rsp, frame_bytes

        for p_idx in range(len(fn.params)):
            x.emit_store_local((p_idx + 1) * 8, _X64_ARG_REGS[p_idx])

        def emit_expr(e: Any) -> None:
            k = e[0]
            if k == "int":
                x.emit_mov_imm64(0, e[1])
            elif k == "var":
                x.emit_load_local((locs[e[1]] + 1) * 8)
            elif k == "un":
                op, inner = e[1], e[2]
                emit_expr(inner)
                if op == "-":
                    x.emit(b"\x48\xf7\xd8")  # neg rax
                elif op == "!":
                    x.emit(b"\x48\x85\xc0\x0f\x94\xc0\x48\x0f\xb6\xc0")
                elif op == "~":
                    x.emit(b"\x48\xf7\xd0")  # not rax
            elif k == "bin":
                op, lhs, rhs = e[1], e[2], e[3]
                if op == "&&":
                    l_false = new_lbl("and_f")
                    l_end = new_lbl("and_e")
                    emit_expr(lhs)
                    x.emit_cbz_rax(l_false)
                    emit_expr(rhs)
                    x.emit(b"\x48\x85\xc0\x0f\x95\xc0\x48\x0f\xb6\xc0")
                    x.emit_jmp(l_end)
                    x.label(l_false)
                    x.emit_mov_imm64(0, 0)
                    x.label(l_end)
                    return
                if op == "||":
                    l_eval_r = new_lbl("or_r")
                    l_end = new_lbl("or_e")
                    emit_expr(lhs)
                    x.emit_cbz_rax(l_eval_r)
                    x.emit_mov_imm64(0, 1)
                    x.emit_jmp(l_end)
                    x.label(l_eval_r)
                    emit_expr(rhs)
                    x.emit(b"\x48\x85\xc0\x0f\x95\xc0\x48\x0f\xb6\xc0")
                    x.label(l_end)
                    return
                emit_expr(lhs)
                x.push_rax()
                emit_expr(rhs)
                x.emit(b"\x48\x89\xc1")  # mov rcx, rax
                x.pop_reg(0)                # pop rax
                alu_map = {
                    "+": b"\x48\x01\xc8",
                    "-": b"\x48\x29\xc8",
                    "*": b"\x48\x0f\xaf\xc1",
                    "&": b"\x48\x21\xc8",
                    "|": b"\x48\x09\xc8",
                    "^": b"\x48\x31\xc8",
                    "<<": b"\x48\xd3\xe0",
                    ">>": b"\x48\xd3\xe8",  # logical shr (matches A64 LSR)
                    "/": b"\x48\x99\x48\xf7\xf9",
                    "%": b"\x48\x99\x48\xf7\xf9\x48\x89\xd0",
                }
                if op in alu_map:
                    x.emit(alu_map[op])
                else:
                    setcc_map = {
                        "==": b"\x0f\x94\xc0",
                        "!=": b"\x0f\x95\xc0",
                        "<":  b"\x0f\x9c\xc0",
                        ">=": b"\x0f\x9d\xc0",
                        "<=": b"\x0f\x9e\xc0",
                        ">":  b"\x0f\x9f\xc0",
                    }
                    if op not in setcc_map:
                        raise LowerError(f"unsupported binary op: {op}")
                    x.emit(b"\x48\x39\xc8")          # cmp rax, rcx
                    x.emit(setcc_map[op])               # setcc al
                    x.emit(b"\x48\x0f\xb6\xc0")     # movzx rax, al
            elif k == "ifexpr":
                l_else = new_lbl("ife")
                l_end = new_lbl("ifx")
                emit_expr(e[1])
                x.emit_cbz_rax(l_else)
                emit_expr(e[2])
                x.emit_jmp(l_end)
                x.label(l_else)
                emit_expr(e[3])
                x.label(l_end)
            elif k == "call":
                callee, cargs = e[1], e[2]
                if callee == "mem_read_u8":
                    emit_expr(cargs[0])
                    x.emit_mov_imm64(10, MEM_SIZE)
                    x.emit(b"\x4c\x39\xd0")          # cmp rax, r10
                    x.emit_jae("_trap_oob")
                    x.emit_mov_imm64(9, X64_MEM_VADDR)
                    x.emit(b"\x49\x0f\xb6\x04\x01")  # movzx rax, byte [r9+rax]
                elif callee == "mem_write_u8":
                    emit_expr(cargs[0])
                    x.push_rax()
                    emit_expr(cargs[1])
                    x.emit(b"\x25\xff\x00\x00\x00")  # and eax, 0xff
                    x.emit(b"\x48\x89\xc1")            # mov rcx, rax
                    x.pop_reg(0)                          # pop rax (addr)
                    x.emit_mov_imm64(10, MEM_SIZE)
                    x.emit(b"\x4c\x39\xd0")
                    x.emit_jae("_trap_oob")
                    x.emit_mov_imm64(9, X64_MEM_VADDR)
                    x.emit(b"\x41\x88\x0c\x01")       # mov byte [r9+rax], cl
                    x.emit(b"\x48\x89\xc8")            # mov rax, rcx
                elif callee == "mem_read_u64":
                    emit_expr(cargs[0])
                    x.emit_mov_imm64(10, MEM_SIZE - 7)
                    x.emit(b"\x4c\x39\xd0")
                    x.emit_jae("_trap_oob")
                    x.emit_mov_imm64(9, X64_MEM_VADDR)
                    x.emit(b"\x49\x8b\x04\x01")       # mov rax, qword [r9+rax]
                elif callee == "mem_write_u64":
                    emit_expr(cargs[0])
                    x.push_rax()
                    emit_expr(cargs[1])
                    x.emit(b"\x48\x89\xc1")            # mov rcx, rax
                    x.pop_reg(0)                          # pop rax (addr)
                    x.emit_mov_imm64(10, MEM_SIZE - 7)
                    x.emit(b"\x4c\x39\xd0")
                    x.emit_jae("_trap_oob")
                    x.emit_mov_imm64(9, X64_MEM_VADDR)
                    x.emit(b"\x49\x89\x0c\x01")       # mov qword [r9+rax], rcx
                    x.emit(b"\x48\x89\xc8")            # mov rax, rcx
                elif callee in ("io_write_stdout", "io_read_stdin"):
                    emit_expr(cargs[0])
                    x.push_rax()
                    emit_expr(cargs[1])
                    x.emit(b"\x48\x89\xc2")            # mov rdx, rax (len)
                    x.pop_reg(7)                          # pop rdi (addr)
                    x.emit_mov_imm64(10, MEM_SIZE)
                    x.emit(b"\x4c\x39\xd7")            # cmp rdi, r10
                    x.emit_ja("_trap_oob")
                    x.emit(b"\x4c\x39\xd2")            # cmp rdx, r10
                    x.emit_ja("_trap_oob")
                    x.emit(b"\x4c\x8d\x1c\x17")       # lea r11, [rdi+rdx]
                    x.emit(b"\x4d\x39\xd3")            # cmp r11, r10
                    x.emit_ja("_trap_oob")
                    x.emit_mov_imm64(9, X64_MEM_VADDR)
                    x.emit(b"\x49\x8d\x34\x39")       # lea rsi, [r9+rdi]
                    if callee == "io_write_stdout":
                        x.emit(b"\xbf\x01\x00\x00\x00")  # mov edi, 1
                        x.emit(b"\xb8\x01\x00\x00\x00")  # mov eax, 1 (SYS_write)
                    else:
                        x.emit(b"\x31\xff")                 # xor edi, edi
                        x.emit(b"\x31\xc0")                 # xor eax, eax (SYS_read)
                    x.emit(b"\x0f\x05")                     # syscall
                else:
                    for ca in cargs:
                        emit_expr(ca)
                        x.push_rax()
                    for idx in range(len(cargs) - 1, -1, -1):
                        x.pop_reg(_X64_ARG_REGS[idx])
                    x.emit_call(f"fn_{callee}")

        def emit_stmts(stmts: list[tuple[str, Any]]) -> None:
            for st in stmts:
                sk = st[0]
                if sk in ("let", "assign"):
                    emit_expr(st[2])
                    x.emit_store_local((locs[st[1]] + 1) * 8, 0)
                elif sk == "return":
                    emit_expr(st[1])
                    x.emit_jmp(epilogue_lbl)
                elif sk == "expr":
                    emit_expr(st[1])
                elif sk == "if":
                    l_else = new_lbl("else")
                    l_end = new_lbl("endif")
                    emit_expr(st[1])
                    x.emit_cbz_rax(l_else)
                    emit_stmts(st[2])
                    x.emit_jmp(l_end)
                    x.label(l_else)
                    emit_stmts(st[3])
                    x.label(l_end)
                elif sk == "while":
                    l_cond = new_lbl("wcond")
                    l_end = new_lbl("wend")
                    loop_stack.append((l_end, l_cond))
                    x.label(l_cond)
                    emit_expr(st[1])
                    x.emit_cbz_rax(l_end)
                    emit_stmts(st[2])
                    x.emit_jmp(l_cond)
                    x.label(l_end)
                    loop_stack.pop()
                elif sk == "break":
                    x.emit_jmp(loop_stack[-1][0])
                elif sk == "continue":
                    x.emit_jmp(loop_stack[-1][1])

        emit_stmts(fn.body)
        x.emit_mov_imm64(0, 0)
        x.label(epilogue_lbl)
        x.emit(b"\x48\x89\xec")  # mov rsp, rbp
        x.emit(b"\x5d")            # pop rbp
        x.emit(b"\xc3")            # ret

    text = x.resolve()
    ehsize, phent, shent, page_align = 64, 56, 64, 4096
    phnum = 2 if uses_mem else 1
    base_vaddr = 0x400000
    text_off = page_align
    text_vaddr = base_vaddr + text_off
    ehdr = struct.pack(
        "<16sHHIQQQIHHHHHH",
        b"\x7fELF\x02\x01\x01" + b"\x00" * 9,
        2, 62, 1, text_vaddr, ehsize, 0, 0,
        ehsize, phent, phnum, shent, 0, 0,
    )
    ph_text = struct.pack(
        "<IIQQQQQQ",
        1, 5, text_off, text_vaddr, text_vaddr, len(text), len(text), page_align,
    )
    ph_bytes = ph_text
    if uses_mem:
        ph_bss = struct.pack(
            "<IIQQQQQQ",
            1, 6, 0, X64_MEM_VADDR, X64_MEM_VADDR, 0, MEM_SIZE, page_align,
        )
        ph_bytes = ph_text + ph_bss

    buf = bytearray(ehdr + ph_bytes)
    buf.extend(b"\x00" * (text_off - len(buf)))
    buf.extend(text)
    meta = {
        "functions": [fn.name for fn in fns],
        "entry": entry_name,
        "entry_args": args,
        "text_bytes": len(text),
        "uses_memory": uses_mem,
        "mem_size": MEM_SIZE if uses_mem else 0,
        "arch": "x86_64-linux-elf64",
    }
    return bytes(buf), meta
