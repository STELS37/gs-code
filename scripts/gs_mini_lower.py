#!/usr/bin/env python3
"""Pure-Python .gs -> (wasm32-mvp, aarch64-linux-elf64) compiler lowering.

Compiles a fail-closed, deterministic subset of real `.gs` algorithmic functions
into standalone executable binaries (zero C files, zero external assemblers):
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
"""
from __future__ import annotations

import dataclasses
import re
import struct
from typing import Any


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


def _validate_module(fns: list[FnDef]) -> None:
    arity = {fn.name: len(fn.params) for fn in fns}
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
                if callee not in arity:
                    raise LowerError(f"unknown callee {callee!r} in fn {fn.name!r}")
                if len(args) != arity[callee]:
                    raise LowerError(
                        f"arity mismatch calling {callee!r} in {fn.name!r}: "
                        f"got {len(args)}, expected {arity[callee]}"
                    )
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


# ---------------------------------------------------------------------------
# Backend 1: wasm32-mvp (structured stack-machine bytecode)
# ---------------------------------------------------------------------------

def _wasm_sec(sec_id: int, payload: bytes) -> bytes:
    return bytes([sec_id]) + encode_uleb128(len(payload)) + payload


def compile_gs_to_wasm32(src: str) -> tuple[bytes, dict[str, Any]]:
    fns = parse_gs_module(src)
    _validate_module(fns)
    fn_idx_map = {fn.name: idx for idx, fn in enumerate(fns)}

    type_list: list[int] = []
    type_map: dict[int, int] = {}
    fn_types: list[int] = []
    for fn in fns:
        np = len(fn.params)
        if np not in type_map:
            type_map[np] = len(type_list)
            type_list.append(np)
        fn_types.append(type_map[np])

    t_payload = bytearray(encode_uleb128(len(type_list)))
    for np in type_list:
        t_payload.append(0x60)
        t_payload.extend(encode_uleb128(np))
        t_payload.extend(b"\x7E" * np)
        t_payload.extend(b"\x01\x7E")

    f_payload = bytearray(encode_uleb128(len(fns)))
    for ti in fn_types:
        f_payload.extend(encode_uleb128(ti))

    e_payload = bytearray(encode_uleb128(len(fns)))
    for idx, fn in enumerate(fns):
        name_b = fn.name.encode("utf-8")
        e_payload.extend(encode_uleb128(len(name_b)))
        e_payload.extend(name_b)
        e_payload.append(0x00)
        e_payload.extend(encode_uleb128(idx))

    bodies: list[bytes] = []
    for fn in fns:
        locs = _collect_locals(fn)
        extra_locals = len(locs) - len(fn.params)
        code = bytearray()
        # Stack of (break_rel_depth, continue_rel_depth) at current block nesting
        loop_stack: list[tuple[int, int]] = []

        def shift_loops(delta: int) -> None:
            for i in range(len(loop_stack)):
                bd, cd = loop_stack[i]
                loop_stack[i] = (bd + delta, cd + delta)

        def emit_expr(e: Any) -> None:
            k = e[0]
            if k == "int":
                v = e[1] & 0xFFFFFFFFFFFFFFFF
                if v >= (1 << 63):
                    v -= 1 << 64
                code.append(0x42)  # i64.const
                code.extend(encode_sleb128(v))
            elif k == "var":
                code.append(0x20)  # local.get
                code.extend(encode_uleb128(locs[e[1]]))
            elif k == "un":
                op, inner = e[1], e[2]
                if op == "+":
                    emit_expr(inner)
                elif op == "-":
                    code.extend(b"\x42\x00")
                    emit_expr(inner)
                    code.append(0x7D)  # i64.sub
                elif op == "!":
                    emit_expr(inner)
                    code.extend(b"\x50\xAD")  # i64.eqz; i64.extend_i32_u
                elif op == "~":
                    emit_expr(inner)
                    code.extend(b"\x42\x7F\x85")  # i64.const -1; i64.xor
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
                    "/": (0x7F, False),   # i64.div_s
                    "%": (0x81, False),   # i64.rem_s
                    "&": (0x83, False),   # i64.and
                    "|": (0x84, False),   # i64.or
                    "^": (0x85, False),   # i64.xor
                    "<<": (0x86, False),  # i64.shl
                    ">>": (0x88, False),  # i64.shr_u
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
                    code.append(0xAD)  # i64.extend_i32_u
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
                for arg in e[2]:
                    emit_expr(arg)
                code.append(0x10)
                code.extend(encode_uleb128(fn_idx_map[e[1]]))

        def emit_stmts(stmts: list[tuple[str, Any]]) -> None:
            for st in stmts:
                sk = st[0]
                if sk in ("let", "assign"):
                    emit_expr(st[2])
                    code.append(0x21)  # local.set
                    code.extend(encode_uleb128(locs[st[1]]))
                elif sk == "return":
                    emit_expr(st[1])
                    code.append(0x0F)  # return
                elif sk == "expr":
                    emit_expr(st[1])
                    code.append(0x1A)  # drop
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
                    code.extend(b"\x02\x40")  # block (void)  -> break target (depth 1)
                    code.extend(b"\x03\x40")  # loop  (void)  -> continue target (depth 0)
                    shift_loops(2)
                    loop_stack.append((1, 0))
                    emit_expr(st[1])
                    code.extend(b"\x50\x0D\x01")  # i64.eqz; br_if 1 (break)
                    emit_stmts(st[2])
                    code.extend(b"\x0C\x00")      # br 0 (continue)
                    code.extend(b"\x0B\x0B")      # end loop; end block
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
        code.extend(b"\x42\x00\x0B")  # implicit return 0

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
        + _wasm_sec(3, bytes(f_payload))
        + _wasm_sec(7, bytes(e_payload))
        + _wasm_sec(10, bytes(c_payload))
    )
    meta = {
        "functions": [fn.name for fn in fns],
        "arities": {fn.name: len(fn.params) for fn in fns},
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
                self.emit(0xD2800000 | (hw << 21) | (imm16 << 5) | rd)  # movz
                emitted = True
            elif emitted and imm16 != 0:
                self.emit(0xF2800000 | (hw << 21) | (imm16 << 5) | rd)  # movk
        if not emitted:
            self.emit(0xD2800000 | rd)  # movz xd, #0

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
            else:
                raise LowerError(f"unknown A64 fixup kind: {kind}")
        return b"".join(struct.pack("<I", w) for w in self.insns)


def compile_gs_to_aarch64_elf64(
    src: str, entry: str | None = None, entry_args: list[int] | None = None
) -> tuple[bytes, dict[str, Any]]:
    fns = parse_gs_module(src)
    _validate_module(fns)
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

    for fn in fns:
        if len(fn.params) > 8:
            raise LowerError(f"aarch64 fn {fn.name!r} supports up to 8 params")
        locs = _collect_locals(fn)
        frame_bytes = max(16, ((len(locs) * 8 + 15) // 16) * 16)
        epilogue_lbl = new_lbl(f"epi_{fn.name}")
        loop_stack: list[tuple[str, str]] = []  # (end_lbl, cond_lbl)

        a.label(f"fn_{fn.name}")
        a.emit(0xA9BF7BFD)  # stp x29, x30, [sp, #-16]!
        a.emit(0x910003FD)  # mov x29, sp
        a.emit(0xD1000000 | (frame_bytes << 10) | (31 << 5) | 31)  # sub sp, sp, #frame_bytes

        def local_addr_x9(slot: int) -> None:
            off = (slot + 1) * 8
            a.emit(0xD1000000 | (off << 10) | (29 << 5) | 9)  # sub x9, x29, #off

        for p_idx in range(len(fn.params)):
            local_addr_x9(p_idx)
            a.emit(0xF9000120 | p_idx)  # str x{p_idx}, [x9]

        def emit_expr(e: Any) -> None:
            k = e[0]
            if k == "int":
                a.emit_mov_imm64(0, e[1])
            elif k == "var":
                local_addr_x9(locs[e[1]])
                a.emit(0xF9400120)  # ldr x0, [x9]
            elif k == "un":
                op, inner = e[1], e[2]
                emit_expr(inner)
                if op == "-":
                    a.emit(0xCB0003E0)  # sub x0, xzr, x0
                elif op == "!":
                    a.emit(0xEB1F001F)  # cmp x0, xzr
                    a.emit(0x9A9F17E0)  # cset x0, eq
                elif op == "~":
                    a.emit(0xAA2003E0)  # orn x0, xzr, x0 (mvn)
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
                a.emit(0xAA0003E1)  # mov x1, x0
                a.pop(0)            # x0 = lhs
                alu_map = {
                    "+": 0x8B010000,   # add x0, x0, x1
                    "-": 0xCB010000,   # sub x0, x0, x1
                    "*": 0x9B017C00,   # mul x0, x0, x1
                    "/": 0x9AC10C00,   # sdiv x0, x0, x1
                    "&": 0x8A010000,   # and x0, x0, x1
                    "|": 0xAA010000,   # orr x0, x0, x1
                    "^": 0xCA010000,   # eor x0, x0, x1
                    "<<": 0x9AC12000,  # lslv x0, x0, x1
                    ">>": 0x9AC12400,  # lsrv x0, x0, x1
                }
                if op in alu_map:
                    a.emit(alu_map[op])
                elif op == "%":
                    a.emit(0x9AC10C02)  # sdiv x2, x0, x1
                    a.emit(0x9B018040)  # msub x0, x2, x1, x0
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
                    a.emit(0xF9000120)  # str x0, [x9]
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
        a.emit(0x910003BF)  # mov sp, x29
        a.emit(0xA8C17BFD)  # ldp x29, x30, [sp], #16
        a.emit(0xD65F03C0)  # ret

    text = a.resolve()
    ehsize, phent, shent, phnum, page_align = 64, 56, 64, 1, 4096
    base_vaddr = 0x400000
    text_off = page_align
    text_vaddr = base_vaddr + text_off
    ehdr = struct.pack(
        "<16sHHIQQQIHHHHHH",
        b"\x7fELF\x02\x01\x01" + b"\x00" * 9,
        2, 183, 1, text_vaddr, ehsize, 0, 0,
        ehsize, phent, phnum, shent, 0, 0,
    )
    ph = struct.pack(
        "<IIQQQQQQ",
        1, 5, text_off, text_vaddr, text_vaddr, len(text), len(text), page_align,
    )
    buf = bytearray(ehdr + ph)
    buf.extend(b"\x00" * (text_off - len(buf)))
    buf.extend(text)
    meta = {
        "functions": [fn.name for fn in fns],
        "entry": entry_name,
        "entry_args": args,
        "text_bytes": len(text),
    }
    return bytes(buf), meta
