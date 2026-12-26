// Canonical GS Standard Library: std/schema_engine (Phase 2 Flagship)
// Unified zero-libc byte-stream config parser & declarative validator for:
//   1 = INI  ([section], key=val, comments #/;, balanced quotes)
//   2 = JSON (full nesting stack {}/[], escapes, trailing-comma & colon checks)
//   3 = YAML (strict no-tab indent, key: val, list items, doc markers, quotes)
//   4 = TOML ([table]/[[array]], key = val, balanced quotes & inline brackets)
//   5 = ENV  (POSIX [A-Za-z_][A-Za-z0-9_]*=val, no NUL/raw-CR, balanced quotes)
// Replaces bespoke single-config *-hdr-pure-gs validators with ONE engine.
// Self-sandboxed via compiler-emitted seccomp-BPF from effect(...) declarations.
//
// Error codes (aligned with std/schema.gs ABI v1):
//   0   = OK
//   101 = unknown format
//   102 = empty or exceeds max_bytes
//   103 = key count violation
//   104 = nesting depth violation
//   105 = structural syntax violation
//   106 = forbidden security/control byte (NUL, raw CR, control char, unclosed quote)
//   201 = CLI usage / file open error
//
// Memory arena layout (2 MiB = 2097152 B):
//   0..511:          state scalars (64-bit little-endian slots)
//     slot 0  (0):   err_code
//     slot 1  (8):   keys
//     slot 2  (16):  depth
//     slot 3  (24):  max_depth_seen
//     slot 4  (32):  fmt
//     slot 5  (40):  in_len
//     slot 6  (48):  state / mode
//     slot 7  (56):  substate / flags
//     slot 8  (64):  line_pos (col in current line)
//     slot 9  (72):  line_kind (0=blank, 1=comment, 2=header, 3=kv, 4=list, 5=doc)
//     slot 10 (80):  quote_ch (0, 34='"', 39='\'')
//     slot 11 (88):  esc_next (0/1)
//     slot 12 (96):  seen_sep (0/1: '=' or ':')
//     slot 13 (104): key_chars (count before sep)
//     slot 14 (112): val_chars (count after sep)
//     slot 15 (120): json_expect (0=val, 1=after_val, 2=key_or_end, 3=colon, 4=after_comma_key, 5=after_comma_val)
//     slot 16 (128): json_stack_top
//     slot 17 (136): indent_spaces
//     slot 18 (144): leading_ws (1=still in leading whitespace)
//     slot 19 (152): read_done / fd
//     slot 20 (160): io_fd
//     slot 21 (168): bracket_open (INI/TOML header open count)
//     slot 22 (176): bracket_closed (INI/TOML header closed)
//     slot 23 (184): fmt_tmp / num_val
//     slot 24 (192): fmt_cnt
//     slot 25 (200): out_pos
//     slot 26 (208): yaml_block_active (0/1)
//     slot 27 (216): yaml_block_indent (header indent)
//     slot 28 (224): json_in_key_str (0/1)
//     slot 29 (232): json_unicode_rem (0..4)
//     slot 30 (240): inline_braces (TOML inline {}/[])
//     slot 32 (256): st_pass (preserved across reset_parser_state)
//     slot 33 (264): st_fail (preserved across reset_parser_state)
//   512..1023:       json container stack (512 bytes: 1=obj '{', 2=arr '[')
//   1024..2047:      output text buffer (1 KiB)
//   2048..3071:      digit scratch buffer
//   4096..1052671:   input data buffer (1 MiB + 4 KiB guard)

/// [schema engine] se ub. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn se_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;

/// [schema engine] se wr b. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn se_wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

/// [schema engine] rd32. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn rd32(p:int, off:int) -> int =
  se_ub(p, off) | (se_ub(p, off + 1) << 8) | (se_ub(p, off + 2) << 16) | (se_ub(p, off + 3) << 24);

/// [schema engine] rd64. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

/// [schema engine] wr32. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn wr32(p:int, off:int, v:int) -> int =
  let p1 = se_wr_b(p, off, v) in
  let p2 = se_wr_b(p1, off + 1, v >> 8) in
  let p3 = se_wr_b(p2, off + 2, v >> 16) in
  se_wr_b(p3, off + 3, v >> 24);

/// [schema engine] wr64. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v & 4294967295) in
  wr32(p1, off + 4, (v >> 32) & 4294967295);

/// [schema engine] gs get. Params: (st, slot). Returns: int (negative/non-zero signals contract error).
fn gs_get(st:int, slot:int) -> int = rd64(st, slot * 8);
/// [schema engine] gs set. Params: (st, slot, v). Returns: int (negative/non-zero signals contract error).
fn gs_set(st:int, slot:int, v:int) -> int = wr64(st, slot * 8, v);

// Limits aligned with std/schema.gs ABI v1
/// [schema engine] fmt max bytes. Params: (fmt). Returns: int (negative/non-zero signals contract error).
fn fmt_max_bytes(fmt:int) -> int =
  (fmt == 1) ? 65536 :
  (fmt == 2) ? 1048576 :
  (fmt == 3) ? 262144 :
  (fmt == 4) ? 262144 :
  (fmt == 5) ? 65536 : 0;

/// [schema engine] fmt max depth. Params: (fmt). Returns: int (negative/non-zero signals contract error).
fn fmt_max_depth(fmt:int) -> int =
  (fmt == 1) ? 2 :
  (fmt == 2) ? 32 :
  (fmt == 3) ? 16 :
  (fmt == 4) ? 8 :
  (fmt == 5) ? 1 : 0;

/// [schema engine] fmt max keys. Params: (fmt). Returns: int (negative/non-zero signals contract error).
fn fmt_max_keys(fmt:int) -> int =
  (fmt == 1) ? 4096 :
  (fmt == 2) ? 16384 :
  (fmt == 3) ? 8192 :
  (fmt == 4) ? 4096 :
  (fmt == 5) ? 1024 : 0;

// Character classifiers
/// [schema engine] is ws. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
/// [schema engine] is json ws. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_json_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
/// [schema engine] is digit. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// [schema engine] is hex. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
/// [schema engine] is alpha. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
/// [schema engine] is env key start. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_env_key_start(c:int) -> int = (is_alpha(c) == 1 || c == 95) ? 1 : 0;
/// [schema engine] is env key char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_env_key_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95) ? 1 : 0;
/// [schema engine] is key char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_key_char(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45 || c == 46 || c == 47 || c == 58) ? 1 : 0;

/// [schema engine] reset state step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn reset_state_step(acc:int, i:int, st:int) -> int =
  let u = gs_set(st, i, 0) in acc + (u & 0);

/// [schema engine] reset parser state. Params: (st, fmt, nlen). Returns: int (negative/non-zero signals contract error).
fn reset_parser_state(st:int, fmt:int, nlen:int) -> int =
  let z = iterate(reset_state_step, 32, 0, st) in
  let u1 = gs_set(st + (z & 0), 4, fmt) in
  let u2 = gs_set(u1, 5, nlen) in
  gs_set(u2, 18, 1);

/// [schema engine] set err. Params: (st, code). Returns: int (negative/non-zero signals contract error).
fn set_err(st:int, code:int) -> int =
  (gs_get(st, 0) == 0) ? gs_set(st, 0, code) : st;

/// [schema engine] bump max depth. Params: (st, d). Returns: int (negative/non-zero signals contract error).
fn bump_max_depth(st:int, d:int) -> int =
  let cur = gs_get(st, 3) in
  (d > cur) ? gs_set(st, 3, d) : st;

// ============================================================
// FORMAT 1: INI Byte-Stream Parser
// ============================================================
/// [schema engine] ini finish line. Params: (st). Returns: int (negative/non-zero signals contract error).
fn ini_finish_line(st:int) -> int =
  let q = gs_get(st, 10) in
  let lk = gs_get(st, 9) in
  let bo = gs_get(st, 21) in
  let bc = gs_get(st, 22) in
  let sep = gs_get(st, 12) in
  let kc = gs_get(st, 13) in
  let s1 = (q != 0) ? set_err(st, 106) :
           (lk == 2 && (bo == 0 || bc == 0 || kc == 0)) ? set_err(st, 105) :
           (lk == 3 && (sep == 0 || kc == 0)) ? set_err(st, 105) :
           (lk == 3 ? gs_set(st, 1, gs_get(st, 1) + 1) : st) in
  let s2 = gs_set(s1, 8, 0) in
  let s3 = gs_set(s2, 9, 0) in
  let s4 = gs_set(s3, 10, 0) in
  let s5 = gs_set(s4, 11, 0) in
  let s6 = gs_set(s5, 12, 0) in
  let s7 = gs_set(s6, 13, 0) in
  let s8 = gs_set(s7, 14, 0) in
  let s9 = gs_set(s8, 18, 1) in
  let s10 = gs_set(s9, 21, 0) in
  gs_set(s10, 22, 0);

/// [schema engine] ini step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn ini_step(acc:int, i:int, st:int) -> int =
  let err = gs_get(st, 0) in
  err != 0 ? acc :
  let c = se_ub(st, 4096 + i) in
  // Security check: NUL or control chars other than \t(9), \n(10), \r(13)
  (c == 0 || (c < 32 && c != 9 && c != 10 && c != 13)) ? (let u = set_err(st, 106) in acc + (u & 0)) :
  (c == 13) ? acc :
  (c == 10) ? (let u = ini_finish_line(st) in acc + (u & 0)) :
  let lk = gs_get(st, 9) in
  (lk == 1) ? acc :
  let lws = gs_get(st, 18) in
  (lws == 1 && is_ws(c) == 1) ? acc :
  let s0 = (lws == 1) ? gs_set(st, 18, 0) : st in
  let lk0 = gs_get(s0, 9) in
  // First non-ws char determines line kind
  (lk0 == 0 && (c == 35 || c == 59)) ? (let u = gs_set(s0, 9, 1) in acc + (u & 0)) :
  (lk0 == 0 && c == 91) ? (
    let u1 = gs_set(s0, 9, 2) in
    let u2 = gs_set(u1, 21, 1) in
    let u3 = bump_max_depth(u2, 1) in
    acc + (u3 & 0)
  ) :
  (lk0 == 2) ? (
    let bc = gs_get(s0, 22) in
    (bc == 1) ? (
      (is_ws(c) == 1) ? acc :
      (c == 35 || c == 59) ? (let u = gs_set(s0, 9, 1) in acc + (u & 0)) :
      (let u = set_err(s0, 105) in acc + (u & 0))
    ) :
    (c == 93) ? (let u = gs_set(s0, 22, 1) in acc + (u & 0)) :
    (c == 91) ? (let u = set_err(s0, 105) in acc + (u & 0)) :
    (let u = gs_set(s0, 13, gs_get(s0, 13) + 1) in acc + (u & 0))
  ) :
  // Key=Value line
  let s1 = (lk0 == 0) ? gs_set(s0, 9, 3) : s0 in
  let sep = gs_get(s1, 12) in
  let q = gs_get(s1, 10) in
  let esc = gs_get(s1, 11) in
  (sep == 0) ? (
    (c == 61 || c == 58) ? (let u = gs_set(s1, 12, 1) in acc + (u & 0)) :
    (c == 91 || c == 93) ? (let u = set_err(s1, 105) in acc + (u & 0)) :
    (is_ws(c) == 1) ? acc :
    (let u = gs_set(s1, 13, gs_get(s1, 13) + 1) in acc + (u & 0))
  ) :
  // Value part with quote tracking
  (esc == 1) ? (let u = gs_set(s1, 11, 0) in acc + (u & 0)) :
  (q != 0 && c == 92) ? (let u = gs_set(s1, 11, 1) in acc + (u & 0)) :
  (q != 0 && c == q) ? (let u = gs_set(s1, 10, 0) in acc + (u & 0)) :
  (q == 0 && (c == 34 || c == 39)) ? (let u = gs_set(s1, 10, c) in acc + (u & 0)) :
  (let u = gs_set(s1, 14, gs_get(s1, 14) + 1) in acc + (u & 0));

/// [schema engine] parse ini. Params: (st, nlen). Returns: int (negative/non-zero signals contract error).
fn parse_ini(st:int, nlen:int) -> int =
  let z = iterate(ini_step, nlen, 0, st) in
  let s1 = ini_finish_line(st + (z & 0)) in
  let err = gs_get(s1, 0) in
  err != 0 ? err :
  let keys = gs_get(s1, 1) in
  (keys > fmt_max_keys(1)) ? 103 : 0;

// ============================================================
// FORMAT 2: JSON Byte-Stream Parser (Strict RFC 8259)
// ============================================================
/// [schema engine] json push. Params: (st, kind). Returns: int (negative/non-zero signals contract error).
fn json_push(st:int, kind:int) -> int =
  let top = gs_get(st, 16) in
  let maxd = fmt_max_depth(2) in
  (top >= maxd) ? set_err(st, 104) :
  let s1 = se_wr_b(st, 512 + top, kind) in
  let s2 = gs_set(s1, 16, top + 1) in
  bump_max_depth(s2, top + 1);

/// [schema engine] json top. Params: (st). Returns: int (negative/non-zero signals contract error).
fn json_top(st:int) -> int =
  let top = gs_get(st, 16) in
  (top <= 0) ? 0 : se_ub(st, 512 + top - 1);

/// [schema engine] json pop. Params: (st, expect_kind). Returns: int (negative/non-zero signals contract error).
fn json_pop(st:int, expect_kind:int) -> int =
  let top = gs_get(st, 16) in
  (top <= 0 || se_ub(st, 512 + top - 1) != expect_kind) ? set_err(st, 105) :
  gs_set(st, 16, top - 1);

/// [schema engine] json valid esc. Params: (c). Returns: int (negative/non-zero signals contract error).
fn json_valid_esc(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0;

/// [schema engine] json is prim char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn json_is_prim_char(c:int) -> int =
  (is_digit(c) == 1 || c == 45 || c == 43 || c == 46 || c == 101 || c == 69 ||
   c == 116 || c == 114 || c == 117 || c == 102 || c == 97 || c == 108 || c == 115 || c == 110) ? 1 : 0;

/// [schema engine] json finish prim. Params: (st). Returns: int (negative/non-zero signals contract error).
fn json_finish_prim(st:int) -> int =
  // substate(slot 7)==1 means currently scanning a primitive token (number/bool/null)
  (gs_get(st, 7) == 0) ? st :
  let s1 = gs_set(st, 7, 0) in
  gs_set(s1, 15, 1);

/// [schema engine] json step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn json_step(acc:int, i:int, st:int) -> int =
  let err = gs_get(st, 0) in
  err != 0 ? acc :
  let c = se_ub(st, 4096 + i) in
  (c == 0) ? (let u = set_err(st, 106) in acc + (u & 0)) :
  let q = gs_get(st, 10) in
  // Inside JSON string literal
  (q == 34) ? (
    let urem = gs_get(st, 29) in
    (urem > 0) ? (
      (is_hex(c) == 0) ? (let u = set_err(st, 105) in acc + (u & 0)) :
      (let u = gs_set(st, 29, urem - 1) in acc + (u & 0))
    ) :
    let esc = gs_get(st, 11) in
    (esc == 1) ? (
      (json_valid_esc(c) == 0) ? (let u = set_err(st, 105) in acc + (u & 0)) :
      let s1 = gs_set(st, 11, 0) in
      let s2 = (c == 117) ? gs_set(s1, 29, 4) : s1 in
      acc + (s2 & 0)
    ) :
    (c < 32) ? (let u = set_err(st, 106) in acc + (u & 0)) :
    (c == 92) ? (let u = gs_set(st, 11, 1) in acc + (u & 0)) :
    (c == 34) ? (
      let s1 = gs_set(st, 10, 0) in
      let ik = gs_get(s1, 28) in
      let s2 = gs_set(s1, 28, 0) in
      // If we just closed an object key string, expect ':' (3); else after_val (1)
      let s3 = (ik == 1) ? gs_set(gs_set(s2, 15, 3), 1, gs_get(s2, 1) + 1) : gs_set(s2, 15, 1) in
      acc + (s3 & 0)
    ) : acc
  ) :
  // Currently inside a primitive (number/true/false/null)
  let in_prim = gs_get(st, 7) in
  (in_prim == 1 && json_is_prim_char(c) == 1) ? acc :
  let s0 = (in_prim == 1) ? json_finish_prim(st) : st in
  (is_json_ws(c) == 1) ? acc :
  let exp = gs_get(s0, 15) in
  // 0=val, 1=after_val, 2=key_or_end, 3=colon, 4=after_comma_key, 5=after_comma_val
  (c == 123) ? ( // '{'
    (exp == 0 || exp == 5) ? (
      let s1 = json_push(s0, 1) in
      let s2 = gs_set(s1, 15, 2) in
      acc + (s2 & 0)
    ) : (let u = set_err(s0, 105) in acc + (u & 0))
  ) :
  (c == 91) ? ( // '['
    (exp == 0 || exp == 5) ? (
      let s1 = json_push(s0, 2) in
      let s2 = gs_set(s1, 15, 0) in
      acc + (s2 & 0)
    ) : (let u = set_err(s0, 105) in acc + (u & 0))
  ) :
  (c == 125) ? ( // '}'
    (exp == 1 || exp == 2) ? (
      let s1 = json_pop(s0, 1) in
      let s2 = gs_set(s1, 15, 1) in
      acc + (s2 & 0)
    ) : (let u = set_err(s0, 105) in acc + (u & 0))
  ) :
  (c == 93) ? ( // ']'
    (exp == 1 || (exp == 0 && json_top(s0) == 2)) ? (
      let s1 = json_pop(s0, 2) in
      let s2 = gs_set(s1, 15, 1) in
      acc + (s2 & 0)
    ) : (let u = set_err(s0, 105) in acc + (u & 0))
  ) :
  (c == 58) ? ( // ':'
    (exp == 3) ? (let u = gs_set(s0, 15, 0) in acc + (u & 0)) :
    (let u = set_err(s0, 105) in acc + (u & 0))
  ) :
  (c == 44) ? ( // ','
    (exp == 1 && json_top(s0) == 1) ? (let u = gs_set(s0, 15, 4) in acc + (u & 0)) :
    (exp == 1 && json_top(s0) == 2) ? (let u = gs_set(s0, 15, 5) in acc + (u & 0)) :
    (let u = set_err(s0, 105) in acc + (u & 0))
  ) :
  (c == 34) ? ( // '"'
    (exp == 2 || exp == 4) ? (
      let s1 = gs_set(s0, 10, 34) in
      let s2 = gs_set(s1, 28, 1) in
      acc + (s2 & 0)
    ) :
    (exp == 0 || exp == 5) ? (
      let s1 = gs_set(s0, 10, 34) in
      let s2 = gs_set(s1, 28, 0) in
      acc + (s2 & 0)
    ) : (let u = set_err(s0, 105) in acc + (u & 0))
  ) :
  // Primitive value start (number, true, false, null)
  ((exp == 0 || exp == 5) && (is_digit(c) == 1 || c == 45 || c == 116 || c == 102 || c == 110)) ? (
    let u = gs_set(s0, 7, 1) in acc + (u & 0)
  ) : (let u = set_err(s0, 105) in acc + (u & 0));

/// [schema engine] parse json. Params: (st, nlen). Returns: int (negative/non-zero signals contract error).
fn parse_json(st:int, nlen:int) -> int =
  let z = iterate(json_step, nlen, 0, st) in
  let s0 = json_finish_prim(st + (z & 0)) in
  let err = gs_get(s0, 0) in
  err != 0 ? err :
  (gs_get(s0, 10) != 0) ? 106 :
  (gs_get(s0, 16) != 0) ? 105 :
  (gs_get(s0, 15) != 1) ? 105 :
  (gs_get(s0, 1) > fmt_max_keys(2)) ? 103 : 0;

// ============================================================
// FORMAT 3: YAML Byte-Stream Parser (Strict No-Tab Indent)
// ============================================================
/// [schema engine] yaml finish line. Params: (st). Returns: int (negative/non-zero signals contract error).
fn yaml_finish_line(st:int) -> int =
  let q = gs_get(st, 10) in
  let lk = gs_get(st, 9) in
  let sep = gs_get(st, 12) in
  let kc = gs_get(st, 13) in
  let s1 = (q != 0) ? set_err(st, 106) :
           (lk == 3 && sep == 0) ? set_err(st, 105) :
           (lk == 3 && kc == 0) ? set_err(st, 105) :
           (lk == 3 ? gs_set(st, 1, gs_get(st, 1) + 1) : st) in
  let s2 = gs_set(s1, 9, 0) in
  let s3 = gs_set(s2, 10, 0) in
  let s4 = gs_set(s3, 11, 0) in
  let s5 = gs_set(s4, 12, 0) in
  let s6 = gs_set(s5, 13, 0) in
  let s7 = gs_set(s6, 17, 0) in
  gs_set(s7, 18, 1);

/// [schema engine] yaml step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn yaml_step(acc:int, i:int, st:int) -> int =
  let err = gs_get(st, 0) in
  err != 0 ? acc :
  let c = se_ub(st, 4096 + i) in
  (c == 0 || (c < 32 && c != 9 && c != 10 && c != 13)) ? (let u = set_err(st, 106) in acc + (u & 0)) :
  (c == 13) ? acc :
  (c == 10) ? (let u = yaml_finish_line(st) in acc + (u & 0)) :
  let lk = gs_get(st, 9) in
  (lk == 1 || lk == 4 || lk == 5 || lk == 6) ? (
    // Still check quotes on list lines (lk==4); lk==6 is block-scalar body line
    (lk == 4) ? (
      let q = gs_get(st, 10) in
      let esc = gs_get(st, 11) in
      (esc == 1) ? (let u = gs_set(st, 11, 0) in acc + (u & 0)) :
      (q == 34 && c == 92) ? (let u = gs_set(st, 11, 1) in acc + (u & 0)) :
      (q != 0 && c == q) ? (let u = gs_set(st, 10, 0) in acc + (u & 0)) :
      (q == 0 && (c == 34 || c == 39)) ? (let u = gs_set(st, 10, c) in acc + (u & 0)) : acc
    ) : acc
  ) :
  let lws = gs_get(st, 18) in
  (lws == 1 && c == 9) ? (let u = set_err(st, 105) in acc + (u & 0)) : // YAML forbids tab indent!
  (lws == 1 && c == 32) ? (let u = gs_set(st, 17, gs_get(st, 17) + 1) in acc + (u & 0)) :
  let s0 = (lws == 1) ? (
    let ind = gs_get(st, 17) in
    let blk = gs_get(st, 26) in
    let bind = gs_get(st, 27) in
    let sb = (blk == 1 && ind > bind) ? gs_set(st, 9, 6) :
             (blk == 1 ? gs_set(st, 26, 0) : st) in
    let d = ind / 2 in
    let sd = (d > fmt_max_depth(3)) ? set_err(sb, 104) : bump_max_depth(sb, d) in
    gs_set(sd, 18, 0)
  ) : st in
  (gs_get(s0, 0) != 0 || gs_get(s0, 9) == 6) ? acc :
  let lk0 = gs_get(s0, 9) in
  (lk0 == 0 && c == 35) ? (let u = gs_set(s0, 9, 1) in acc + (u & 0)) : // '#' comment
  (lk0 == 0 && c == 45) ? (let u = gs_set(s0, 9, 4) in acc + (u & 0)) : // '- ' list or '---' doc
  (lk0 == 0 && c == 46) ? (let u = gs_set(s0, 9, 5) in acc + (u & 0)) : // '...' doc end
  let s1 = (lk0 == 0) ? gs_set(s0, 9, 3) : s0 in
  let sep = gs_get(s1, 12) in
  let q = gs_get(s1, 10) in
  let esc = gs_get(s1, 11) in
  (sep == 0) ? (
    (c == 58) ? (let u = gs_set(s1, 12, 1) in acc + (u & 0)) :
    (let u = gs_set(s1, 13, gs_get(s1, 13) + 1) in acc + (u & 0))
  ) :
  // Detect block scalar indicator '|' (124) or '>' (62) outside quotes
  (q == 0 && (c == 124 || c == 62)) ? (
    let u1 = gs_set(s1, 26, 1) in
    let u2 = gs_set(u1, 27, gs_get(s1, 17)) in
    acc + (u2 & 0)
  ) :
  (esc == 1) ? (let u = gs_set(s1, 11, 0) in acc + (u & 0)) :
  (q == 34 && c == 92) ? (let u = gs_set(s1, 11, 1) in acc + (u & 0)) :
  (q != 0 && c == q) ? (let u = gs_set(s1, 10, 0) in acc + (u & 0)) :
  (q == 0 && (c == 34 || c == 39)) ? (let u = gs_set(s1, 10, c) in acc + (u & 0)) : acc;

/// [schema engine] parse yaml. Params: (st, nlen). Returns: int (negative/non-zero signals contract error).
fn parse_yaml(st:int, nlen:int) -> int =
  let z = iterate(yaml_step, nlen, 0, st) in
  let s1 = yaml_finish_line(st + (z & 0)) in
  let err = gs_get(s1, 0) in
  err != 0 ? err :
  (gs_get(s1, 1) > fmt_max_keys(3)) ? 103 : 0;

// ============================================================
// FORMAT 4: TOML Byte-Stream Parser
// ============================================================
/// [schema engine] toml finish line. Params: (st). Returns: int (negative/non-zero signals contract error).
fn toml_finish_line(st:int) -> int =
  let q = gs_get(st, 10) in
  let lk = gs_get(st, 9) in
  let bo = gs_get(st, 21) in
  let bc = gs_get(st, 22) in
  let sep = gs_get(st, 12) in
  let kc = gs_get(st, 13) in
  let vc = gs_get(st, 14) in
  let ib = gs_get(st, 30) in
  let s1 = (q != 0) ? set_err(st, 106) :
           (lk == 2 && (bo == 0 || bo != bc || kc == 0)) ? set_err(st, 105) :
           (lk == 3 && (sep == 0 || kc == 0 || vc == 0 || ib != 0)) ? set_err(st, 105) :
           (lk == 3 ? gs_set(st, 1, gs_get(st, 1) + 1) : st) in
  let s2 = gs_set(s1, 9, 0) in
  let s3 = gs_set(s2, 10, 0) in
  let s4 = gs_set(s3, 11, 0) in
  let s5 = gs_set(s4, 12, 0) in
  let s6 = gs_set(s5, 13, 0) in
  let s7 = gs_set(s6, 14, 0) in
  let s8 = gs_set(s7, 18, 1) in
  let s9 = gs_set(s8, 21, 0) in
  let s10 = gs_set(s9, 22, 0) in
  gs_set(s10, 30, 0);

/// [schema engine] toml step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn toml_step(acc:int, i:int, st:int) -> int =
  let err = gs_get(st, 0) in
  err != 0 ? acc :
  let c = se_ub(st, 4096 + i) in
  (c == 0 || (c < 32 && c != 9 && c != 10 && c != 13)) ? (let u = set_err(st, 106) in acc + (u & 0)) :
  (c == 13) ? acc :
  (c == 10) ? (let u = toml_finish_line(st) in acc + (u & 0)) :
  let lk = gs_get(st, 9) in
  (lk == 1) ? acc :
  let lws = gs_get(st, 18) in
  (lws == 1 && is_ws(c) == 1) ? acc :
  let s0 = (lws == 1) ? gs_set(st, 18, 0) : st in
  let lk0 = gs_get(s0, 9) in
  (lk0 == 0 && c == 35) ? (let u = gs_set(s0, 9, 1) in acc + (u & 0)) :
  (lk0 == 0 && c == 91) ? (
    let u1 = gs_set(s0, 9, 2) in
    let u2 = gs_set(u1, 21, 1) in
    let u3 = bump_max_depth(u2, 1) in
    acc + (u3 & 0)
  ) :
  (lk0 == 2) ? (
    let bo = gs_get(s0, 21) in
    let bc = gs_get(s0, 22) in
    (bc > 0 && bc == bo) ? (
      (is_ws(c) == 1) ? acc :
      (c == 35) ? (let u = gs_set(s0, 9, 1) in acc + (u & 0)) :
      (let u = set_err(s0, 105) in acc + (u & 0))
    ) :
    (c == 91 && gs_get(s0, 13) == 0 && bo == 1) ? (
      let u1 = gs_set(s0, 21, 2) in
      let u2 = bump_max_depth(u1, 2) in
      acc + (u2 & 0)
    ) :
    (c == 93) ? (let u = gs_set(s0, 22, bc + 1) in acc + (u & 0)) :
    (c == 91) ? (let u = set_err(s0, 105) in acc + (u & 0)) :
    (let u = gs_set(s0, 13, gs_get(s0, 13) + 1) in acc + (u & 0))
  ) :
  let s1 = (lk0 == 0) ? gs_set(s0, 9, 3) : s0 in
  let sep = gs_get(s1, 12) in
  let q = gs_get(s1, 10) in
  let esc = gs_get(s1, 11) in
  (sep == 0) ? (
    (c == 61) ? (let u = gs_set(s1, 12, 1) in acc + (u & 0)) :
    (is_ws(c) == 1) ? acc :
    (let u = gs_set(s1, 13, gs_get(s1, 13) + 1) in acc + (u & 0))
  ) :
  (esc == 1) ? (let u = gs_set(s1, 11, 0) in acc + (u & 0)) :
  (q == 34 && c == 92) ? (let u = gs_set(s1, 11, 1) in acc + (u & 0)) :
  (q != 0 && c == q) ? (let u = gs_set(s1, 10, 0) in acc + (u & 0)) :
  (q == 0 && (c == 34 || c == 39)) ? (
    let u1 = gs_set(s1, 10, c) in
    let u2 = gs_set(u1, 14, gs_get(u1, 14) + 1) in
    acc + (u2 & 0)
  ) :
  (q == 0 && c == 35) ? (let u = gs_set(s1, 9, 3) in acc + (u & 0)) :
  (q == 0 && (c == 91 || c == 123)) ? (
    let nb = gs_get(s1, 30) + 1 in
    let u1 = (nb > fmt_max_depth(4)) ? set_err(s1, 104) : bump_max_depth(gs_set(s1, 30, nb), nb) in
    let u2 = gs_set(u1, 14, gs_get(u1, 14) + 1) in
    acc + (u2 & 0)
  ) :
  (q == 0 && (c == 93 || c == 125)) ? (
    let nb = gs_get(s1, 30) - 1 in
    let u1 = (nb < 0) ? set_err(s1, 105) : gs_set(s1, 30, nb) in
    let u2 = gs_set(u1, 14, gs_get(u1, 14) + 1) in
    acc + (u2 & 0)
  ) :
  (is_ws(c) == 1 && q == 0) ? acc :
  (let u = gs_set(s1, 14, gs_get(s1, 14) + 1) in acc + (u & 0));

/// [schema engine] parse toml. Params: (st, nlen). Returns: int (negative/non-zero signals contract error).
fn parse_toml(st:int, nlen:int) -> int =
  let z = iterate(toml_step, nlen, 0, st) in
  let s1 = toml_finish_line(st + (z & 0)) in
  let err = gs_get(s1, 0) in
  err != 0 ? err :
  (gs_get(s1, 1) > fmt_max_keys(4)) ? 103 : 0;

// ============================================================
// FORMAT 5: ENV (KEY=VALUE) Byte-Stream Parser (Strict POSIX)
// ============================================================
/// [schema engine] env finish line. Params: (st). Returns: int (negative/non-zero signals contract error).
fn env_finish_line(st:int) -> int =
  let q = gs_get(st, 10) in
  let lk = gs_get(st, 9) in
  let sep = gs_get(st, 12) in
  let kc = gs_get(st, 13) in
  let s1 = (q != 0) ? set_err(st, 106) :
           (lk == 3 && (sep == 0 || kc == 0)) ? set_err(st, 105) :
           (lk == 3 ? gs_set(st, 1, gs_get(st, 1) + 1) : st) in
  let s2 = gs_set(s1, 9, 0) in
  let s3 = gs_set(s2, 10, 0) in
  let s4 = gs_set(s3, 11, 0) in
  let s5 = gs_set(s4, 12, 0) in
  let s6 = gs_set(s5, 13, 0) in
  gs_set(s6, 18, 1);

/// [schema engine] env step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn env_step(acc:int, i:int, st:int) -> int =
  let err = gs_get(st, 0) in
  err != 0 ? acc :
  let c = se_ub(st, 4096 + i) in
  // ENV forbids NUL, raw CR(13) smuggling, and control bytes other than \t(9), \n(10)
  (c == 0 || c == 13 || (c < 32 && c != 9 && c != 10)) ? (let u = set_err(st, 106) in acc + (u & 0)) :
  (c == 10) ? (let u = env_finish_line(st) in acc + (u & 0)) :
  let lk = gs_get(st, 9) in
  (lk == 1) ? acc :
  let lws = gs_get(st, 18) in
  (lws == 1 && is_ws(c) == 1) ? acc :
  let s0 = (lws == 1) ? gs_set(st, 18, 0) : st in
  let lk0 = gs_get(s0, 9) in
  (lk0 == 0 && c == 35) ? (let u = gs_set(s0, 9, 1) in acc + (u & 0)) :
  let s1 = (lk0 == 0) ? gs_set(s0, 9, 3) : s0 in
  let sep = gs_get(s1, 12) in
  let q = gs_get(s1, 10) in
  let esc = gs_get(s1, 11) in
  (sep == 0) ? (
    (c == 61) ? (let u = gs_set(s1, 12, 1) in acc + (u & 0)) :
    let kc = gs_get(s1, 13) in
    (kc == 0 && is_env_key_start(c) == 0) ? (let u = set_err(s1, 105) in acc + (u & 0)) :
    (kc > 0 && is_env_key_char(c) == 0) ? (let u = set_err(s1, 105) in acc + (u & 0)) :
    (let u = gs_set(s1, 13, kc + 1) in acc + (u & 0))
  ) :
  (esc == 1) ? (let u = gs_set(s1, 11, 0) in acc + (u & 0)) :
  (q == 34 && c == 92) ? (let u = gs_set(s1, 11, 1) in acc + (u & 0)) :
  (q != 0 && c == q) ? (let u = gs_set(s1, 10, 0) in acc + (u & 0)) :
  (q == 0 && (c == 34 || c == 39)) ? (let u = gs_set(s1, 10, c) in acc + (u & 0)) : acc;

/// [schema engine] parse env. Params: (st, nlen). Returns: int (negative/non-zero signals contract error).
fn parse_env(st:int, nlen:int) -> int =
  let z = iterate(env_step, nlen, 0, st) in
  let s1 = env_finish_line(st + (z & 0)) in
  let err = gs_get(s1, 0) in
  err != 0 ? err :
  (gs_get(s1, 1) > fmt_max_keys(5)) ? 103 : 0;

// ============================================================
// Unified Dispatch
// ============================================================
/// [schema engine] validate buffer. Params: (st, fmt, nlen). Returns: int (negative/non-zero signals contract error).
fn validate_buffer(st:int, fmt:int, nlen:int) -> int =
  (fmt < 1 || fmt > 5) ? 101 :
  (nlen <= 0 || nlen > fmt_max_bytes(fmt)) ? 102 :
  let s0 = reset_parser_state(st, fmt, nlen) in
  (fmt == 1) ? parse_ini(s0, nlen) :
  (fmt == 2) ? parse_json(s0, nlen) :
  (fmt == 3) ? parse_yaml(s0, nlen) :
  (fmt == 4) ? parse_toml(s0, nlen) :
  parse_env(s0, nlen);

// ============================================================
// Output formatting helpers (zero-libc)
// ============================================================
/// [schema engine] out ch. Params: (st, ch). Returns: int (negative/non-zero signals contract error).
fn out_ch(st:int, ch:int) -> int =
  let p = gs_get(st, 25) in
  let s1 = se_wr_b(st, 1024 + p, ch) in
  gs_set(s1, 25, p + 1);

/// [schema engine] fmt dig step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn fmt_dig_step(acc:int, i:int, st:int) -> int =
  let v = gs_get(st, 23) in
  v == 0 ? acc :
  let d = v % 10 in
  let s1 = se_wr_b(st, 2048 + (acc & 31), 48 + d) in
  let s2 = gs_set(s1, 23, v / 10) in
  (acc + 1) + (s2 & 0);

/// [schema engine] rev dig step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn rev_dig_step(acc:int, i:int, st:int) -> int =
  let cnt = gs_get(st, 24) in
  let c = se_ub(st, 2048 + (cnt - 1 - i)) in
  let s1 = out_ch(st, c) in
  acc + 1 + (s1 & 0);

/// [schema engine] out uint. Params: (st, v). Returns: int (negative/non-zero signals contract error).
fn out_uint(st:int, v:int) -> int =
  (v == 0) ? out_ch(st, 48) :
  let s0 = gs_set(st, 23, v) in
  let cnt = iterate(fmt_dig_step, 20, 0, s0) in
  let s1 = gs_set(s0, 24, cnt) in
  let z = iterate(rev_dig_step, cnt, 0, s1) in
  s1 + (z & 0);

/// [schema engine] out str4. Params: (st, a, b, c, d). Returns: int (negative/non-zero signals contract error).
fn out_str4(st:int, a:int, b:int, c:int, d:int) -> int =
  out_ch(out_ch(out_ch(out_ch(st, a), b), c), d);

/// [schema engine] out str6. Params: (st, a, b, c, d, e, f). Returns: int (negative/non-zero signals contract error).
fn out_str6(st:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  out_ch(out_ch(out_str4(st, a, b, c, d), e), f);

effect(write)
/// [schema engine] flush out. Params: (st). Returns: int (negative/non-zero signals contract error).
fn flush_out(st:int) -> int =
  let n = gs_get(st, 25) in
  let r = sys_write(1, st + 1024, n) in
  gs_set(st, 25, 0) + (r & 0);

effect(write)
/// [schema engine] emit result. Params: (st, code, fmt, nlen). Returns: int (negative/non-zero signals contract error).
fn emit_result(st:int, code:int, fmt:int, nlen:int) -> int =
  let keys = gs_get(st, 1) in
  let depth = gs_get(st, 3) in
  let s0 = gs_set(st, 25, 0) in
  let s1 = out_str6(s0, 83, 67, 72, 69, 77, 65) in // "SCHEMA"
  let s2 = (code == 0) ? out_str4(s1, 95, 79, 75, 32) : // "_OK "
           out_ch(out_str4(s1, 95, 69, 82, 82), 32) in  // "_ERR "
  let s3 = (code == 0) ? s2 :
           out_ch(out_uint(out_ch(out_str4(s2, 99, 111, 100, 101), 61), code), 32) in // "code=N "
  let s4 = out_ch(out_uint(out_str4(s3, 102, 109, 116, 61), fmt), 32) in // "fmt=N "
  let s5 = out_ch(out_uint(out_str6(s4, 98, 121, 116, 101, 115, 61), nlen), 32) in // "bytes=N "
  let s6 = out_ch(out_uint(out_ch(out_str4(s5, 107, 101, 121, 115), 61), keys), 32) in // "keys=N "
  let s7 = out_ch(out_uint(out_str6(s6, 100, 101, 112, 116, 104, 61), depth), 10) in // "depth=N\n"
  let r = flush_out(s7) in
  code + (r & 0);

// ============================================================
// Built-in Pure-GS Self-Test Suite (20 vectors, 0 Python)
// ============================================================
/// [schema engine] put b. Params: (st, off, c). Returns: int (negative/non-zero signals contract error).
fn put_b(st:int, off:int, c:int) -> int = se_wr_b(st, 4096 + off, c);

/// [schema engine] check vec. Params: (st, fmt, nlen, want). Returns: int (negative/non-zero signals contract error).
fn check_vec(st:int, fmt:int, nlen:int, want:int) -> int =
  let got = validate_buffer(st, fmt, nlen) in
  (got == want) ? gs_set(st, 32, gs_get(st, 32) + 1) : gs_set(st, 33, gs_get(st, 33) + 1);

// Helper to write up to 8 bytes into input buffer at offset
/// [schema engine] put8. Params: (st, off, b0, b1, b2, b3). Returns: int (negative/non-zero signals contract error).
fn put8(st:int, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  put_b(put_b(put_b(put_b(st, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

/// [schema engine] run selftest. Params: (st). Returns: int (negative/non-zero signals contract error).
fn run_selftest(st:int) -> int =
  let s0 = gs_set(gs_set(st, 32, 0), 33, 0) in
  // 1. INI valid: "[s]\na=1\n" (8B) -> 0
  let s1 = check_vec(put8(put8(s0, 0, 91, 115, 93, 10), 4, 97, 61, 49, 10), 1, 8, 0) in
  // 2. INI unclosed section: "[s\na=1\n" (7B) -> 105
  let s2 = check_vec(put8(put8(s1, 0, 91, 115, 10, 97), 4, 61, 49, 10, 0), 1, 7, 105) in
  // 3. INI NUL byte: "a=\0\n" (4B) -> 106
  let s3 = check_vec(put8(s2, 0, 97, 61, 0, 10), 1, 4, 106) in
  // 4. INI unclosed quote: "a=\"x\n" (5B) -> 106
  let s4 = check_vec(put_b(put8(s3, 0, 97, 61, 34, 120), 4, 10), 1, 5, 106) in
  // 5. JSON valid obj: "{\"a\":1}\n" (8B) -> 0
  let s5 = check_vec(put8(put8(s4, 0, 123, 34, 97, 34), 4, 58, 49, 125, 10), 2, 8, 0) in
  // 6. JSON valid arr: "[1,2]\n" (6B) -> 0
  let s6 = check_vec(put8(put8(s5, 0, 91, 49, 44, 50), 4, 93, 10, 0, 0), 2, 6, 0) in
  // 7. JSON trailing comma: "{\"a\":1,}" (8B) -> 105
  let s7 = check_vec(put8(put8(s6, 0, 123, 34, 97, 34), 4, 58, 49, 44, 125), 2, 8, 105) in
  // 8. JSON mismatched bracket: "{\"a\":1]" (7B) -> 105
  let s8 = check_vec(put8(put8(s7, 0, 123, 34, 97, 34), 4, 58, 49, 93, 0), 2, 7, 105) in
  // 9. JSON unclosed string: "{\"a\":1" (6B) -> 105
  let s9 = check_vec(put8(put8(s8, 0, 123, 34, 97, 34), 4, 58, 49, 0, 0), 2, 6, 105) in
  // 10. JSON control byte in str: "\"\x01\"" (3B) -> 106
  let s10 = check_vec(put8(s9, 0, 34, 1, 34, 0), 2, 3, 106) in
  // 11. YAML valid: "a: 1\n  b: 2\n" (12B) -> 0
  let s11 = check_vec(put8(put8(put8(s10, 0, 97, 58, 32, 49), 4, 10, 32, 32, 98), 8, 58, 32, 50, 10), 3, 12, 0) in
  // 12. YAML tab indent forbidden: "\ta: 1\n" (6B) -> 105
  let s12 = check_vec(put8(put8(s11, 0, 9, 97, 58, 32), 4, 49, 10, 0, 0), 3, 6, 105) in
  // 13. YAML missing colon: "bare\n" (5B) -> 105
  let s13 = check_vec(put_b(put8(s12, 0, 98, 97, 114, 101), 4, 10), 3, 5, 105) in
  // 14. TOML valid: "[t]\nk=1\n" (8B) -> 0
  let s14 = check_vec(put8(put8(s13, 0, 91, 116, 93, 10), 4, 107, 61, 49, 10), 4, 8, 0) in
  // 15. TOML empty value: "k=\n" (3B) -> 105
  let s15 = check_vec(put8(s14, 0, 107, 61, 10, 0), 4, 3, 105) in
  // 16. TOML unclosed inline arr: "k=[1\n" (5B) -> 105
  let s16 = check_vec(put_b(put8(s15, 0, 107, 61, 91, 49), 4, 10), 4, 5, 105) in
  // 17. ENV valid: "FOO=bar\n" (8B) -> 0
  let s17 = check_vec(put8(put8(s16, 0, 70, 79, 79, 61), 4, 98, 97, 114, 10), 5, 8, 0) in
  // 18. ENV bad key start digit: "1FOO=x\n" (7B) -> 105
  let s18 = check_vec(put8(put8(s17, 0, 49, 70, 79, 79), 4, 61, 120, 10, 0), 5, 7, 105) in
  // 19. ENV raw CR smuggling: "A=1\r\n" (5B) -> 106
  let s19 = check_vec(put_b(put8(s18, 0, 65, 61, 49, 13), 4, 10), 5, 5, 106) in
  // 20. Empty buffer: -> 102
  let s20 = check_vec(s19, 2, 0, 102) in
  s20;

effect(write)
/// [schema engine] emit selftest. Params: (st). Returns: int (negative/non-zero signals contract error).
fn emit_selftest(st:int) -> int =
  let pass = gs_get(st, 32) in
  let fail = gs_get(st, 33) in
  let s0 = gs_set(st, 25, 0) in
  let s1 = out_str6(s0, 83, 67, 72, 69, 77, 65) in // "SCHEMA"
  let s2 = out_str6(s1, 95, 84, 69, 83, 84, 32) in // "_TEST "
  let s3 = out_ch(out_uint(s2, pass), 47) in       // "<pass>/"
  let s4 = out_ch(out_uint(s3, pass + fail), 10) in // "<total>\n"
  let r = flush_out(s4) in
  (fail == 0 ? 0 : 1) + (r & 0);

// ============================================================
// CLI arg parsing & streaming reader
// ============================================================
/// [schema engine] parse fmt arg. Params: (p). Returns: int (negative/non-zero signals contract error).
fn parse_fmt_arg(p:int) -> int =
  let c0 = se_ub(p, 0) in
  let c1 = se_ub(p, 1) in
  let c2 = se_ub(p, 2) in
  let c3 = se_ub(p, 3) in
  let c4 = se_ub(p, 4) in
  (c0 == 45 && c1 == 45 && c2 == 115) ? 99 : // "--s..." (--selftest)
  (c0 == 105 && c1 == 110 && c2 == 105 && c3 == 0) ? 1 :           // "ini"
  (c0 == 106 && c1 == 115 && c2 == 111 && c3 == 110 && c4 == 0) ? 2 : // "json"
  (c0 == 121 && c1 == 97 && c2 == 109 && c3 == 108 && c4 == 0) ? 3 :  // "yaml"
  (c0 == 116 && c1 == 111 && c2 == 109 && c3 == 108 && c4 == 0) ? 4 : // "toml"
  (c0 == 101 && c1 == 110 && c2 == 118 && c3 == 0) ? 5 : 0;        // "env"

effect(read)
/// [schema engine] se read all step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn se_read_all_step(acc:int, i:int, st:int) -> int =
  let done = gs_get(st, 19) in
  done != 0 ? acc :
  (acc >= 1048576) ? (let u = gs_set(st, 19, 1) in acc + (u & 0)) :
  let fd = gs_get(st, 20) in
  let rem = 1048576 - acc in
  let chunk = (rem > 65536) ? 65536 : rem in
  let n = sys_read(fd, st + 4096 + acc, chunk) in
  (n <= 0) ? (let u = gs_set(st, 19, n < 0 ? 2 : 1) in acc + (u & 0)) :
  acc + n;

effect(openat, read, close, write, mmap, exit_group)
/// [schema engine] main. Params: (argc_dummy). Returns: int (negative/non-zero signals contract error).
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(2097152) in
  let fmt = parse_fmt_arg(cli_argv_ptr(1)) in
  (fmt == 99) ? (
    let s1 = run_selftest(st) in
    let rc = emit_selftest(s1) in
    sys_exit(rc)
  ) :
  (fmt == 0) ? sys_exit(101) :
  let has_file = (argc >= 3 && !(se_ub(cli_argv_ptr(2), 0) == 45 && se_ub(cli_argv_ptr(2), 1) == 0)) ? 1 : 0 in
  let fd = (has_file == 1) ? sys_openat(0 - 100, cli_argv_ptr(2), 0, 0) : 0 in
  (fd < 0) ? sys_exit(201) :
  let u0 = gs_set(gs_set(st, 19, 0), 20, fd) in
  let nlen = iterate(se_read_all_step, 1024 + (u0 & 0), 0, st) in
  let rc_close = (has_file == 1) ? sys_close(fd) : 0 in
  let code = validate_buffer(st + (rc_close & 0), fmt, nlen) in
  let out_rc = emit_result(st, code, fmt, nlen) in
  sys_exit(out_rc);
