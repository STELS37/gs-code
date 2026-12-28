// Canonical GS Standard Library: std/schema_engine (Phase 2 Flagship)
import "std/codec_json.gs"
import "std/codec_varint.gs"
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

/// [schema core] ub. Params: (p, off). Returns: int (negative/non-zero signals contract error).
fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;

/// [schema core] wr b. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

/// [schema core] rd32. Params: (p, off). Returns: int (negative/non-zero signals contract error).

/// [schema core] rd64. Params: (p, off). Returns: int (negative/non-zero signals contract error).

/// [schema core] wr32. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).

/// [schema core] wr64. Params: (p, off, v). Returns: int (negative/non-zero signals contract error).

/// [schema core] gs get. Params: (st, slot). Returns: int (negative/non-zero signals contract error).
fn gs_get(st:int, slot:int) -> int = bslice_get_u64_le(st, slot * 8);
/// [schema core] gs set. Params: (st, slot, v). Returns: int (negative/non-zero signals contract error).
fn gs_set(st:int, slot:int, v:int) -> int = bslice_put_u64_le_ret(st, slot * 8, v);

// Limits aligned with std/schema.gs ABI v1
/// [schema core] fmt max bytes. Params: (fmt). Returns: int (negative/non-zero signals contract error).
fn fmt_max_bytes(fmt:int) -> int =
  (fmt == 1) ? 65536 :
  (fmt == 2) ? 1048576 :
  (fmt == 3) ? 262144 :
  (fmt == 4) ? 262144 :
  (fmt == 5) ? 65536 : 0;

/// [schema core] fmt max depth. Params: (fmt). Returns: int (negative/non-zero signals contract error).
fn fmt_max_depth(fmt:int) -> int =
  (fmt == 1) ? 2 :
  (fmt == 2) ? 32 :
  (fmt == 3) ? 16 :
  (fmt == 4) ? 8 :
  (fmt == 5) ? 1 : 0;

/// [schema core] fmt max keys. Params: (fmt). Returns: int (negative/non-zero signals contract error).
fn fmt_max_keys(fmt:int) -> int =
  (fmt == 1) ? 4096 :
  (fmt == 2) ? 16384 :
  (fmt == 3) ? 8192 :
  (fmt == 4) ? 4096 :
  (fmt == 5) ? 1024 : 0;

// Character classifiers
/// [schema core] is ws. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
/// [schema core] is digit. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// [schema core] is hex. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
/// [schema core] is alpha. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
/// [schema core] is env key start. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_env_key_start(c:int) -> int = (is_alpha(c) == 1 || c == 95) ? 1 : 0;
/// [schema core] is env key char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_env_key_char(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95) ? 1 : 0;
/// [schema core] is key char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn is_key_char(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45 || c == 46 || c == 47 || c == 58) ? 1 : 0;

/// [schema core] reset state step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn reset_state_step(acc:int, i:int, st:int) -> int =
  let u = gs_set(st, i, 0) in acc + (u & 0);

/// [schema core] reset parser state. Params: (st, fmt, nlen). Returns: int (negative/non-zero signals contract error).
fn reset_parser_state(st:int, fmt:int, nlen:int) -> int =
  let z = iterate(reset_state_step, 32, 0, st) in
  let u1 = gs_set(st + (z & 0), 4, fmt) in
  let u2 = gs_set(u1, 5, nlen) in
  gs_set(u2, 18, 1);

/// [schema core] set err. Params: (st, code). Returns: int (negative/non-zero signals contract error).
fn set_err(st:int, code:int) -> int =
  (gs_get(st, 0) == 0) ? gs_set(st, 0, code) : st;

/// [schema core] bump max depth. Params: (st, d). Returns: int (negative/non-zero signals contract error).
fn bump_max_depth(st:int, d:int) -> int =
  let cur = gs_get(st, 3) in
  (d > cur) ? gs_set(st, 3, d) : st;

// ============================================================
// FORMAT 1: INI Byte-Stream Parser
// ============================================================
/// [schema core] ini finish line. Params: (st). Returns: int (negative/non-zero signals contract error).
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

/// [schema core] ini step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn ini_step(acc:int, i:int, st:int) -> int =
  let err = gs_get(st, 0) in
  err != 0 ? acc :
  let c = ub(st, 4096 + i) in
  let pcr = gs_get(st, 31) in
  // Security check: NUL or control chars other than \t(9), \n(10), \r(13)
  (c == 0 || (c < 32 && c != 9 && c != 10 && c != 13)) ? (let u = set_err(st, 106) in acc + (u & 0)) :
  (pcr == 1 && c != 10) ? (let u = set_err(st, 105) in acc + (u & 0)) :
  (c == 13) ? (let u = gs_set(st, 31, 1) in acc + (u & 0)) :
  (c == 10) ? (let u0 = gs_set(st, 31, 0) in let u = ini_finish_line(u0) in acc + (u & 0)) :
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

/// [schema core] parse ini. Params: (st, nlen). Returns: int (negative/non-zero signals contract error).
fn parse_ini(st:int, nlen:int) -> int =
  let s0 = gs_set(st, 31, 0) in
  let z = iterate(ini_step, nlen, 0, s0) in
  let s1 = s0 + (z & 0) in
  let pcr_eof = gs_get(s1, 31) in
  let s2 = ini_finish_line(s1) in
  let err = gs_get(s2, 0) in
  err != 0 ? err :
  (pcr_eof != 0) ? 105 :
  let keys = gs_get(s2, 1) in
  (keys > fmt_max_keys(1)) ? 103 : 0;

// ============================================================
// FORMAT 2: JSON Byte-Stream Parser (Strict RFC 8259)
// ============================================================
/// [schema core] json push. Params: (st, kind). Returns: int (negative/non-zero signals contract error).
fn json_push(st:int, kind:int) -> int =
  let top = gs_get(st, 16) in
  let maxd = fmt_max_depth(2) in
  (top >= maxd) ? set_err(st, 104) :
  let s1 = wr_b(st, 512 + top, kind) in
  let s2 = gs_set(s1, 16, top + 1) in
  bump_max_depth(s2, top + 1);

/// [schema core] json top. Params: (st). Returns: int (negative/non-zero signals contract error).
fn json_top(st:int) -> int =
  let top = gs_get(st, 16) in
  (top <= 0) ? 0 : ub(st, 512 + top - 1);

/// [schema core] json pop. Params: (st, expect_kind). Returns: int (negative/non-zero signals contract error).
fn json_pop(st:int, expect_kind:int) -> int =
  let top = gs_get(st, 16) in
  (top <= 0 || ub(st, 512 + top - 1) != expect_kind) ? set_err(st, 105) :
  gs_set(st, 16, top - 1);


/// [schema core] json is prim char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn json_is_prim_char(c:int) -> int =
  (is_digit(c) == 1 || c == 45 || c == 43 || c == 46 || c == 101 || c == 69 ||
   c == 116 || c == 114 || c == 117 || c == 102 || c == 97 || c == 108 || c == 115 || c == 110) ? 1 : 0;

/// [schema core] json num step. Params: (st, pstate, c). Returns: int (negative/non-zero signals contract error).
fn json_num_step(st:int, pstate:int, c:int) -> int =
  (pstate == 2) ? (
    (c == 48) ? gs_set(st, 7, 9) :
    is_digit(c) == 1 ? gs_set(st, 7, 3) : set_err(st, 105)
  ) :
  (pstate == 9) ? (
    (c == 46) ? gs_set(st, 7, 4) :
    (c == 101 || c == 69) ? gs_set(st, 7, 6) :
    set_err(st, 105)
  ) :
  (pstate == 3) ? (
    (is_digit(c) == 1) ? st :
    (c == 46) ? gs_set(st, 7, 4) :
    (c == 101 || c == 69) ? gs_set(st, 7, 6) :
    set_err(st, 105)
  ) :
  (pstate == 4) ? (is_digit(c) == 1 ? gs_set(st, 7, 5) : set_err(st, 105)) :
  (pstate == 5) ? (
    (is_digit(c) == 1) ? st :
    (c == 101 || c == 69) ? gs_set(st, 7, 6) :
    set_err(st, 105)
  ) :
  (pstate == 6) ? (
    (c == 43 || c == 45) ? gs_set(st, 7, 7) :
    (is_digit(c) == 1) ? gs_set(st, 7, 8) :
    set_err(st, 105)
  ) :
  (pstate == 7) ? (is_digit(c) == 1 ? gs_set(st, 7, 8) : set_err(st, 105)) :
  (pstate == 8) ? (is_digit(c) == 1 ? st : set_err(st, 105)) :
  set_err(st, 105);

/// [schema core] json finish prim. Params: (st). Returns: int (negative/non-zero signals contract error).
fn json_finish_prim(st:int) -> int =
  // substate(slot 7): 0=none, 1=word(true/false/null), 2..9=number FSM (valid end: 3,5,8,9)
  let ps = gs_get(st, 7) in
  (ps == 0) ? st :
  (ps == 2 || ps == 4 || ps == 6 || ps == 7) ? set_err(st, 105) :
  let s1 = gs_set(st, 7, 0) in
  gs_set(s1, 15, 1);

/// [schema core] json step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn json_step(acc:int, i:int, st:int) -> int =
  let err = gs_get(st, 0) in
  err != 0 ? acc :
  let c = ub(st, 4096 + i) in
  (c == 0) ? (let u = set_err(st, 106) in acc + (u & 0)) :
  let q = gs_get(st, 10) in
  // Inside JSON string literal
  (q == 34) ? (
    let utf8_rem = gs_get(st, 35) in
    (utf8_rem > 0) ? (
      (c < 128 || c > 191) ? (let u = set_err(st, 106) in acc + (u & 0)) :
      let b1 = gs_get(st, 36) in
      ((b1 == 224 && c < 160) || (b1 == 237 && c > 159) ||
       (b1 == 240 && c < 144) || (b1 == 244 && c > 143)) ? (let u = set_err(st, 106) in acc + (u & 0)) :
      (let u = gs_set(gs_set(st, 36, 0), 35, utf8_rem - 1) in acc + (u & 0))
    ) :
    let urem = gs_get(st, 29) in
    (urem > 0) ? (
      (is_hex(c) == 0) ? (let u = set_err(st, 105) in acc + (u & 0)) :
      let hv = (c <= 57) ? (c - 48) : (c <= 70) ? (c - 55) : (c - 87) in
      let uval = (gs_get(st, 34) << 4) | hv in
      (urem > 1) ? (
        let s1 = gs_set(st, 34, uval) in
        let s2 = gs_set(s1, 29, urem - 1) in
        acc + (s2 & 0)
      ) : (
        let s0 = gs_set(gs_set(st, 29, 0), 34, 0) in
        let sur = gs_get(s0, 31) in
        (sur == 3) ? (
          (uval >= 56320 && uval <= 57343) ? (let u = gs_set(s0, 31, 0) in acc + (u & 0)) :
          (let u = set_err(s0, 105) in acc + (u & 0))
        ) :
        (uval >= 55296 && uval <= 56319) ? (let u = gs_set(s0, 31, 1) in acc + (u & 0)) :
        (uval >= 56320 && uval <= 57343) ? (let u = set_err(s0, 105) in acc + (u & 0)) :
        acc + (s0 & 0)
      )
    ) :
    let sur = gs_get(st, 31) in
    (sur == 1) ? (
      (c == 92) ? (let u = gs_set(st, 31, 2) in acc + (u & 0)) :
      (let u = set_err(st, 105) in acc + (u & 0))
    ) :
    (sur == 2) ? (
      (c == 117) ? (
        let s1 = gs_set(st, 31, 3) in
        let s2 = gs_set(s1, 29, 4) in
        let s3 = gs_set(s2, 34, 0) in
        acc + (s3 & 0)
      ) : (let u = set_err(st, 105) in acc + (u & 0))
    ) :
    let esc = gs_get(st, 11) in
    (esc == 1) ? (
      (std_json_is_valid_escape(c) == 0) ? (let u = set_err(st, 105) in acc + (u & 0)) :
      let s1 = gs_set(st, 11, 0) in
      let s2 = (c == 117) ? gs_set(gs_set(s1, 29, 4), 34, 0) : s1 in
      acc + (s2 & 0)
    ) :
    (c < 32) ? (let u = set_err(st, 106) in acc + (u & 0)) :
    (c >= 128) ? (
      (c <= 193) ? (let u = set_err(st, 106) in acc + (u & 0)) :
      (c <= 223) ? (let u = gs_set(gs_set(st, 36, 0), 35, 1) in acc + (u & 0)) :
      (c <= 239) ? (let u = gs_set(gs_set(st, 36, c), 35, 2) in acc + (u & 0)) :
      (c <= 244) ? (let u = gs_set(gs_set(st, 36, c), 35, 3) in acc + (u & 0)) :
      (let u = set_err(st, 106) in acc + (u & 0))
    ) :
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
  (in_prim >= 2 && json_is_prim_char(c) == 1) ? (let u = json_num_step(st, in_prim, c) in acc + (u & 0)) :
  let s0 = (in_prim != 0) ? json_finish_prim(st) : st in
  (gs_get(s0, 0) != 0) ? acc :
  (std_json_ws(c) == 1) ? acc :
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
  // Primitive value start (number FSM: '-'->2, digit->3; word true/false/null->1)
  ((exp == 0 || exp == 5) && c == 45) ? (
    let u = gs_set(s0, 7, 2) in acc + (u & 0)
  ) :
  ((exp == 0 || exp == 5) && c == 48) ? (
    let u = gs_set(s0, 7, 9) in acc + (u & 0)
  ) :
  ((exp == 0 || exp == 5) && is_digit(c) == 1) ? (
    let u = gs_set(s0, 7, 3) in acc + (u & 0)
  ) :
  ((exp == 0 || exp == 5) && (c == 116 || c == 102 || c == 110)) ? (
    let u = gs_set(s0, 7, 1) in acc + (u & 0)
  ) : (let u = set_err(s0, 105) in acc + (u & 0));

/// [schema core] parse json. Params: (st, nlen). Returns: int (negative/non-zero signals contract error).
fn parse_json(st:int, nlen:int) -> int =
  let si = gs_set(gs_set(gs_set(gs_set(st, 31, 0), 34, 0), 35, 0), 36, 0) in
  let z = iterate(json_step, nlen, 0, si) in
  let s0 = json_finish_prim(si + (z & 0)) in
  let err = gs_get(s0, 0) in
  (err == 0 && gs_get(s0, 35) != 0) ? 106 :
  (err == 0 && gs_get(s0, 31) != 0) ? 105 :
  err != 0 ? err :
  (gs_get(s0, 10) != 0) ? 106 :
  (gs_get(s0, 16) != 0) ? 105 :
  (gs_get(s0, 15) != 1) ? 105 :
  (gs_get(s0, 1) > fmt_max_keys(2)) ? 103 : 0;

// ============================================================
// FORMAT 3: YAML Byte-Stream Parser (Strict No-Tab Indent)
// ============================================================
/// [schema core] yaml finish line. Params: (st). Returns: int (negative/non-zero signals contract error).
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

/// [schema core] yaml step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn yaml_step(acc:int, i:int, st:int) -> int =
  let err = gs_get(st, 0) in
  err != 0 ? acc :
  let c = ub(st, 4096 + i) in
  let pcr = gs_get(st, 31) in
  (c == 0 || (c < 32 && c != 9 && c != 10 && c != 13)) ? (let u = set_err(st, 106) in acc + (u & 0)) :
  (pcr == 1 && c != 10) ? (let u = set_err(st, 105) in acc + (u & 0)) :
  (c == 13) ? (let u = gs_set(st, 31, 1) in acc + (u & 0)) :
  (c == 10) ? (let u0 = gs_set(st, 31, 0) in let u = yaml_finish_line(u0) in acc + (u & 0)) :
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

/// [schema core] parse yaml. Params: (st, nlen). Returns: int (negative/non-zero signals contract error).
fn parse_yaml(st:int, nlen:int) -> int =
  let s0 = gs_set(st, 31, 0) in
  let z = iterate(yaml_step, nlen, 0, s0) in
  let s1 = s0 + (z & 0) in
  let pcr_eof = gs_get(s1, 31) in
  let s2 = yaml_finish_line(s1) in
  let err = gs_get(s2, 0) in
  err != 0 ? err :
  (pcr_eof != 0) ? 105 :
  (gs_get(s2, 1) > fmt_max_keys(3)) ? 103 : 0;

// ============================================================
// FORMAT 4: TOML Byte-Stream Parser
// ============================================================
/// [schema core] toml finish line. Params: (st). Returns: int (negative/non-zero signals contract error).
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

/// [schema core] toml step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn toml_step(acc:int, i:int, st:int) -> int =
  let err = gs_get(st, 0) in
  err != 0 ? acc :
  let c = ub(st, 4096 + i) in
  let pcr = gs_get(st, 31) in
  (c == 0 || (c < 32 && c != 9 && c != 10 && c != 13)) ? (let u = set_err(st, 106) in acc + (u & 0)) :
  (pcr == 1 && c != 10) ? (let u = set_err(st, 105) in acc + (u & 0)) :
  (c == 13) ? (let u = gs_set(st, 31, 1) in acc + (u & 0)) :
  (c == 10) ? (let u0 = gs_set(st, 31, 0) in let u = toml_finish_line(u0) in acc + (u & 0)) :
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

/// [schema core] parse toml. Params: (st, nlen). Returns: int (negative/non-zero signals contract error).
fn parse_toml(st:int, nlen:int) -> int =
  let s0 = gs_set(st, 31, 0) in
  let z = iterate(toml_step, nlen, 0, s0) in
  let s1 = s0 + (z & 0) in
  let pcr_eof = gs_get(s1, 31) in
  let s2 = toml_finish_line(s1) in
  let err = gs_get(s2, 0) in
  err != 0 ? err :
  (pcr_eof != 0) ? 105 :
  (gs_get(s2, 1) > fmt_max_keys(4)) ? 103 : 0;

// ============================================================
// FORMAT 5: ENV (KEY=VALUE) Byte-Stream Parser (Strict POSIX)
// ============================================================
/// [schema core] env finish line. Params: (st). Returns: int (negative/non-zero signals contract error).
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

/// [schema core] env step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn env_step(acc:int, i:int, st:int) -> int =
  let err = gs_get(st, 0) in
  err != 0 ? acc :
  let c = ub(st, 4096 + i) in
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

/// [schema core] parse env. Params: (st, nlen). Returns: int (negative/non-zero signals contract error).
fn parse_env(st:int, nlen:int) -> int =
  let z = iterate(env_step, nlen, 0, st) in
  let s1 = env_finish_line(st + (z & 0)) in
  let err = gs_get(s1, 0) in
  err != 0 ? err :
  (gs_get(s1, 1) > fmt_max_keys(5)) ? 103 : 0;

// ============================================================
// Unified Dispatch
// ============================================================
/// [schema core] validate buffer. Params: (st, fmt, nlen). Returns: int (negative/non-zero signals contract error).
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
/// [schema core] out ch. Params: (st, ch). Returns: int (negative/non-zero signals contract error).
fn out_ch(st:int, ch:int) -> int =
  let p = gs_get(st, 25) in
  let s1 = wr_b(st, 1024 + p, ch) in
  gs_set(s1, 25, p + 1);

/// [schema core] fmt dig step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn fmt_dig_step(acc:int, i:int, st:int) -> int =
  let v = gs_get(st, 23) in
  v == 0 ? acc :
  let d = v % 10 in
  let s1 = wr_b(st, 2048 + (acc & 31), 48 + d) in
  let s2 = gs_set(s1, 23, v / 10) in
  (acc + 1) + (s2 & 0);

/// [schema core] rev dig step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn rev_dig_step(acc:int, i:int, st:int) -> int =
  let cnt = gs_get(st, 24) in
  let c = ub(st, 2048 + (cnt - 1 - i)) in
  let s1 = out_ch(st, c) in
  acc + 1 + (s1 & 0);

/// [schema core] out uint. Params: (st, v). Returns: int (negative/non-zero signals contract error).
fn out_uint(st:int, v:int) -> int =
  (v == 0) ? out_ch(st, 48) :
  let s0 = gs_set(st, 23, v) in
  let cnt = iterate(fmt_dig_step, 20, 0, s0) in
  let s1 = gs_set(s0, 24, cnt) in
  let z = iterate(rev_dig_step, cnt, 0, s1) in
  s1 + (z & 0);

/// [schema core] out str4. Params: (st, a, b, c, d). Returns: int (negative/non-zero signals contract error).
fn out_str4(st:int, a:int, b:int, c:int, d:int) -> int =
  out_ch(out_ch(out_ch(out_ch(st, a), b), c), d);

/// [schema core] out str6. Params: (st, a, b, c, d, e, f). Returns: int (negative/non-zero signals contract error).
fn out_str6(st:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  out_ch(out_ch(out_str4(st, a, b, c, d), e), f);


// Delimited typed-row ingestion ABI v1. Consumes validated 64-byte field
// views: decoded ptr/len, ownership, row, column, raw start/len, row_end.
// The caller stages every successful receipt, then commits only on READY.
// Schema column (24 B): type tag, null policy, max decoded bytes.
// Type 1 signed i64, 2 lowercase true/false, 3 opaque bytes, 4 strict UTF-8.
// Null policy 0 required, 1 unquoted empty means null. Quoted empty is
// never null; literal "NULL" has no magic. For i64, optional '-' then one
// or more digits (leading zeroes allowed); no whitespace, '+', suffix,
// fractional or exponent syntax. A nonnullable empty text is valid.
// Typed cell (32 B): type, null flag, scalar value or arena offset, byte len.
// Caller-owned schema immutable; staging and destination buffers disjoint from
// each other, context, and input receipts. Commit is logical atomic publication
// in caller-exclusive memory, not a concurrent/crash-atomic storage primitive.
// Context 224 B; spec 40 B; publication metadata 32 B (row,ncols,bytes,valid).
// 0 receiving, 1 ready, 2 closed. Sticky row errors: -1 parser/truncation,
// -2 column/schema shape, -3 conversion syntax, -5 i64 overflow,
// -6 byte budget, -7 UTF-8. -4 API/capacity reject (state untouched).
// Error coords: raw field start, decoded byte index (-1 if not applicable),
// column. Parser errors carry parser's absolute offset. Previously committed
// rows are never rolled back; invalid pending rows never write sink memory.

/// Size of a typed-row decoder context.
fn std_trow_context_size()->int = 224;
/// Size of caller staging geometry descriptor.
fn std_trow_spec_size()->int = 40;
/// Size of one canonical typed cell.
fn std_trow_cell_size()->int = 32;
/// Size of one schema column descriptor.
fn std_trow_column_size()->int = 24;
/// Size of the publication metadata descriptor.
fn std_trow_publication_size()->int = 32;

/// Write a context word and preserve the address for effect sequencing.
effect(mmap) fn trow_put(p:int,o:int,v:int)->int =
  let w=buf_set_u64(p,o,v) in p+(w&0);

/// Set immutable schema and staging geometry; no allocation is hidden.
effect(mmap) fn std_trow_spec_init(s:int,schema:int,ncols:int,cells:int,bytes:int,cap:int)->int =
  s==0 || schema==0 || ncols<1 || ncols>288230376151711743 ||
    cells==0 || cap<0 || (cap>0 && bytes==0) ? -4 :
  let a=trow_put(s,0,schema) in let b=trow_put(a,8,ncols) in
  let d=trow_put(b,16,cells) in let e=trow_put(d,24,bytes) in trow_put(e,32,cap)&0;

/// Validate one schema descriptor without touching the decoder or sink.
effect(mmap) fn trow_schema_check(ok:int,i:int,schema:int)->int =
  ok==0 ? 0 :
  let p=schema+i*24 in let typ=buf_u64(p,0) in let nul=buf_u64(p,8) in
  typ>=1 && typ<=4 && (nul==0 || nul==1) && buf_u64(p,16)>=0 ? 1 : 0;

/// Initialize immutable geometry and expected first row number.
effect(mmap) fn std_trow_init(c:int,s:int,first_row:int)->int =
  c==0 || s==0 || first_row<0 || first_row>=9223372036854775807 ? -4 :
  let schema=buf_u64(s,0) in let ncols=buf_u64(s,8) in
  schema==0 || ncols<1 || ncols>288230376151711743 || buf_u64(s,16)==0 ||
    buf_u64(s,32)<0 || (buf_u64(s,32)>0 && buf_u64(s,24)==0) ? -4 :
  iterate(trow_schema_check,ncols,1,schema)!=1 ? -4 :
  let a=trow_put(c,0,0) in let b=trow_put(a,8,first_row) in
  let d=trow_put(b,16,0) in let e=trow_put(d,24,0) in
  let f=trow_put(e,32,schema) in let g=trow_put(f,40,ncols) in
  let h=trow_put(g,48,buf_u64(s,16)) in let j=trow_put(h,56,buf_u64(s,24)) in
  let k=trow_put(j,64,buf_u64(s,32)) in let l=trow_put(k,72,-1) in
  let m=trow_put(l,80,-1) in trow_put(m,88,-1)&0;

/// Return state including first sticky error.
effect(mmap) fn std_trow_status(c:int)->int = c==0 ? -4 : buf_u64(c,0);
/// Return raw source coordinate of a failed field or parser.
effect(mmap) fn std_trow_error_raw(c:int)->int = c==0 ? -4 : buf_u64(c,72);
/// Return decoded-byte error index, or -1 where not applicable.
effect(mmap) fn std_trow_error_decoded(c:int)->int = c==0 ? -4 : buf_u64(c,80);
/// Return failed column index.
effect(mmap) fn std_trow_error_column(c:int)->int = c==0 ? -4 : buf_u64(c,88);

/// Mark a sticky failure for the field whose source coords were staged.
effect(mmap) fn trow_fail(c:int,err:int,decoded:int)->int =
  let a=trow_put(c,0,err) in trow_put(a,80,decoded);

/// Stage typed-cell metadata; text values use arena offsets, not stale input pointers.
effect(mmap) fn trow_cell(c:int,typ:int,nul:int,value:int,n:int)->int =
  let p=buf_u64(c,48)+buf_u64(c,16)*32 in
  let a=trow_put(p,0,typ) in let b=trow_put(a,8,nul) in
  let d=trow_put(b,16,value) in let e=trow_put(d,24,n) in c+(e&0);

/// Parse one exact decimal digit using shared signed range guards.
effect(mmap) fn trow_int_step(c:int,i:int,p:int)->int =
  buf_u64(c,0)<0 ? c :
  let b=buf_byte(p,i)&255 in let neg=buf_u64(c,104) in
  b<48 || b>57 ? trow_fail(c,-3,i+neg) :
  let acc=buf_u64(c,96) in let digit=b-48 in
  std_jint_i64_digit_ok(acc,digit,neg)==0 ? trow_fail(c,-5,i+neg) :
  trow_put(c,96,acc*10-digit);

/// Validate the complete signed decimal field, not a numeric prefix.
effect(mmap) fn trow_i64(c:int,p:int,n:int)->int =
  n==0 ? trow_fail(c,-3,0) :
  let neg=(buf_byte(p,0)&255)==45 ? 1 : 0 in
  n==neg ? trow_fail(c,-3,n) :
  let a=trow_put(c,96,0) in let b=trow_put(a,104,neg) in
  let d=iterate(trow_int_step,n-neg,b,p+neg) in
  buf_u64(d,0)<0 ? d :
  let acc=buf_u64(d,96) in trow_cell(d,1,0,neg==1 ? acc : 0-acc,0);

/// Exact, lowercase boolean grammar, without reading beyond the field.
effect(mmap) fn trow_bool(p:int,n:int)->int =
  n==4 ? (((buf_byte(p,0)&255)==116 && (buf_byte(p,1)&255)==114 &&
    (buf_byte(p,2)&255)==117 && (buf_byte(p,3)&255)==101) ? 1 : -1) :
  n==5 ? (((buf_byte(p,0)&255)==102 && (buf_byte(p,1)&255)==97 &&
    (buf_byte(p,2)&255)==108 && (buf_byte(p,3)&255)==115 &&
    (buf_byte(p,4)&255)==101) ? 0 : -1) : -1;

/// Validate one UTF-8 byte through the shared native streaming decoder.
effect(mmap) fn trow_utf8_step(c:int,i:int,p:int)->int =
  buf_u64(c,0)<0 ? c :
  let got=std_utf8_stream_feed(c+128,p+i,1,c+192,1) in
  got!=1 || std_utf8_stream_status(c+128)<0 ?
    trow_fail(c,-7,std_utf8_stream_offset(c+128)) : c;

/// Validate strict UTF-8 before staging bytes, reusing bounded scalar semantics.
effect(mmap) fn trow_utf8(c:int,p:int,n:int)->int =
  let a=std_utf8_stream_init(c+128) in
  let d=n==0 ? c : iterate(trow_utf8_step,n,c+(a&0),p) in
  buf_u64(d,0)<0 ? d :
  std_utf8_stream_finish(d+128)!=0 ?
    trow_fail(d,-7,std_utf8_stream_offset(d+128)) : d;

/// Stage opaque or UTF-8 text in the caller's persistent row arena.
effect(mmap) fn trow_text(c:int,p:int,n:int,typ:int)->int =
  let used=buf_u64(c,24) in
  n>buf_u64(c,64)-used ? trow_fail(c,-6,-1) :
  let a=typ==4 ? trow_utf8(c,p,n) : c in
  buf_u64(a,0)<0 ? a :
  let copy=n==0 ? 0 : buf_copy(buf_u64(a,56)+used,p,n) in
  let b=trow_cell(a+(copy&0),typ,0,used,n) in trow_put(b,24,used+n);

/// Convert one valid view according to schema type and explicit null policy.
effect(mmap) fn trow_convert(c:int,v:int,s:int)->int =
  let n=buf_u64(v,8) in let p=buf_u64(v,0) in let typ=buf_u64(s,0) in
  n>buf_u64(s,16) ? trow_fail(c,-6,-1) :
  n==0 && buf_u64(v,48)==0 && buf_u64(s,8)==1 ? trow_cell(c,typ,1,0,0) :
  typ==1 ? trow_i64(c,p,n) :
  typ==2 ? (let b=trow_bool(p,n) in b<0 ? trow_fail(c,-3,-1) : trow_cell(c,2,0,b,0)) :
  trow_text(c,p,n,typ);

/// Check receipt shape, order, and schema cardinality before staging.
effect(mmap) fn trow_shape(c:int,v:int)->int =
  let n=buf_u64(v,8) in let raw=buf_u64(v,48) in let col=buf_u64(v,32) in
  let last=buf_u64(v,56) in let total=buf_u64(c,40) in
  n<0 || raw<n || (raw!=n && raw-n<2) || (n>0 && buf_u64(v,0)==0) ||
    buf_u64(v,40)<0 || (buf_u64(v,16)!=0 && buf_u64(v,16)!=1) ||
    buf_u64(v,24)!=buf_u64(c,8) || buf_u64(c,8)>=9223372036854775807 ||
    col!=buf_u64(c,16) || col<0 || col>=total || (last!=0 && last!=1) ||
    (last==1 && col+1!=total) || (last==0 && col+1>=total) ? 0 : 1;

/// Accept one trusted field receipt. Return 1 only after exact validated row_end.
/// A receiving row may have staged bytes but has no publication permission.
effect(mmap) fn std_trow_push(c:int,v:int)->int =
  c==0 || v==0 ? -4 :
  let st=buf_u64(c,0) in st<0 ? st : st!=0 ? -4 :
  let a=trow_put(c,72,buf_u64(v,40)) in let b=trow_put(a,88,buf_u64(v,32)) in
  let d=trow_put(b,80,-1) in
  trow_shape(d,v)==0 ? (trow_fail(d,-2,-1)&0)-2 :
  let s=buf_u64(d,32)+buf_u64(d,16)*24 in let e=trow_convert(d,v,s) in
  buf_u64(e,0)<0 ? buf_u64(e,0) :
  let f=trow_put(e,16,buf_u64(e,16)+1) in
  buf_u64(v,56)==0 ? 0 : (trow_put(f,0,1)&0)+1;

/// Publish only a ready row into disjoint caller-owned sink buffers.
/// Insufficient destination geometry leaves both ready state and sink untouched.
/// Metadata is written after all cell/text data, then staging is reset.
effect(mmap) fn std_trow_commit(c:int,cells:int,cell_cap:int,arena:int,arena_cap:int,meta:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st<0 ? st : st!=1 ? -4 :
  let cols=buf_u64(c,40) in let n=buf_u64(c,24) in
  cells==0 || cell_cap<cols || arena_cap<n || arena_cap<0 ||
    (n>0 && arena==0) || meta==0 ? -4 :
  let cp=buf_copy(cells,buf_u64(c,48),cols*32) in
  let bp=n==0 ? 0 : buf_copy(arena,buf_u64(c,56),n) in
  let a=trow_put(meta+(cp&0)+(bp&0),0,buf_u64(c,8)) in
  let b=trow_put(a,8,cols) in let d=trow_put(b,16,n) in
  let e=trow_put(d,24,1) in let f=trow_put(c+(e&0),8,buf_u64(c,8)+1) in
  let g=trow_put(f,16,0) in let h=trow_put(g,24,0) in trow_put(h,0,0)&0;

/// Finish ingestion only after parser EOF. Negative parser status aborts
/// incomplete staging; no sink may be published from a failed or partial row.
/// Ready rows must be committed before successful end-of-input.
effect(mmap) fn std_trow_end_input(c:int,parser_status:int,parser_offset:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st<0 ? st :
  st==2 ? (parser_status==1 ? 0 : -4) :
  parser_status<0 ?
    let a=trow_put(c,72,parser_offset) in let b=trow_put(a,88,buf_u64(a,16)) in
    (trow_fail(b,-1,-1)&0)-1 :
  parser_status!=1 || st==1 ? -4 :
  buf_u64(c,16)!=0 ?
    let a=trow_put(c,72,parser_offset) in let b=trow_put(a,88,buf_u64(a,16)) in
    (trow_fail(b,-1,-1)&0)-1 :
  trow_put(c,0,2)&0;

// Canonical typed row wire ABI GSR1.
// Header: bytes 47 53 52 31 ("GSR1"), schema revision i64 LE (nonzero),
// row number i64 LE (nonnegative), canonical nonnegative ULEB128 column count.
// Each column: one tag (type + 8*nullable + 16*isnull), canonical ULEB128
// schema max bytes. Null has no payload; i64 payload LE8; bool payload 0/1;
// bytes/UTF8 payload canonical ULEB128 length and exact bytes.
// Exact schema descriptors are included and compared, not a hash-only match.
// Scalar source lexical max is bound to schema identity but not wire width.
// Text lengths obey max; UTF8 strict; typed cells retain contiguous arena offsets.
// Schema spec (24 B) schema ptr, count, opaque revision; row spec (40 B)
// cells ptr, cell cap, arena ptr, arena cap, publication meta ptr (32 B).
// Context (352 B), scratch owned by caller. Buffers disjoint and stable.
// Encoder measures+validates first; decoder validates entire wire including
// canonical varints and no trailing bytes first. Only then writes output.
// Logical atomicity requires caller-exclusive, immutable inputs; no crash/concurrency guarantee.
// Return -1 malformed/truncated/noncanonical, -2 schema mismatch,
// -3 invalid typed value, -4 API/capacity, -5 unrepresentable measure.

/// Size of row wire scratch context (including shared UTF8 validation workspace).
fn std_trow_wire_context_size()->int = 352;
/// Size of opaque schema identity geometry.
fn std_trow_wire_schema_size()->int = 24;
/// Size of row input/output geometry.
fn std_trow_wire_row_size()->int = 40;

/// Validate exact immutable schema descriptor geometry and type domain.
effect(mmap) fn rw_schema_ok(s:int)->int =
  s==0 ? 0 :
  let p=buf_u64(s,0) in let cols=buf_u64(s,8) in
  p==0 || cols<1 || cols>288230376151711743 || buf_u64(s,16)==0 ? 0 :
  iterate(trow_schema_check,cols,1,p);

/// Initialize schema identity and exact column descriptors; revision is opaque nonzero i64.
effect(mmap) fn std_trow_wire_schema_init(s:int,p:int,cols:int,revision:int)->int =
  s==0 || p==0 || cols<1 || cols>288230376151711743 || revision==0 ? -4 :
  iterate(trow_schema_check,cols,1,p)!=1 ? -4 :
  let a=trow_put(s,0,p) in let b=trow_put(a,8,cols) in trow_put(b,16,revision)&0;

/// Initialize row geometry for a published source or exclusive destination.
effect(mmap) fn std_trow_wire_row_init(r:int,cells:int,cols:int,arena:int,cap:int,meta:int)->int =
  r==0 || cols<0 || cols>288230376151711743 || (cols>0 && cells==0) ||
    cap<0 || (cap>0 && arena==0) || meta==0 ? -4 :
  let a=trow_put(r,0,cells) in let b=trow_put(a,8,cols) in
  let d=trow_put(b,16,arena) in let e=trow_put(d,24,cap) in trow_put(e,32,meta)&0;

/// Validate row buffer geometry against expected schema count.
effect(mmap) fn rw_row_ok(r:int,cols:int)->int =
  r==0 ? 0 :
  let cap=buf_u64(r,24) in
  buf_u64(r,0)==0 || buf_u64(r,8)<cols || cap<0 ||
    (cap>0 && buf_u64(r,16)==0) || buf_u64(r,32)==0 ? 0 : 1;

/// Initialize shared validation/emit scratch.
effect(mmap) fn rw_init(c:int,s:int,r:int,lim:int,mode:int)->int =
  let a=trow_put(c,0,0) in let b=trow_put(a,8,0) in let d=trow_put(b,16,0) in
  let e=trow_put(d,24,s) in let f=trow_put(e,32,r) in let g=trow_put(f,40,lim) in
  let h=trow_put(g,48,mode) in trow_put(h,88,0);

/// Record first sticky wire failure.
effect(mmap) fn rw_err(c:int,err:int)->int =
  buf_u64(c,0)<0 ? c : trow_put(c,0,err);

/// Return whether the next span fits within exact input/output limit.
effect(mmap) fn rw_range(c:int,n:int)->bool =
  n>=0 && buf_u64(c,8)<=buf_u64(c,40) && n<=buf_u64(c,40)-buf_u64(c,8);

/// Increase measured/written size without overflowing i64.
effect(mmap) fn rw_add(c:int,n:int)->int =
  buf_u64(c,0)<0 ? c :
  rw_range(c,n)==false ? rw_err(c,-5) : trow_put(c,8,buf_u64(c,8)+n);

/// Measure or write one wire byte.
effect(mmap) fn rw_outb(c:int,out:int,b:int)->int =
  buf_u64(c,0)<0 ? c : rw_range(c,1)==false ? rw_err(c,-5) :
  let w=buf_u64(c,48)==0 ? 0 : buf_set_byte(out,buf_u64(c,8),b) in rw_add(c+(w&0),1);

/// Measure or write exact little-endian scalar bits.
effect(mmap) fn rw_out64(c:int,out:int,v:int)->int =
  buf_u64(c,0)<0 ? c : rw_range(c,8)==false ? rw_err(c,-5) :
  let w=buf_u64(c,48)==0 ? 0 : buf_set_u64(out,buf_u64(c,8),v) in rw_add(c+(w&0),8);

/// Measure or emit the shared canonical nonnegative ULEB128 representation.
effect(mmap) fn rw_outvar(c:int,out:int,v:int)->int =
  buf_u64(c,0)<0 ? c :
  let w=std_uleb128_u63_len(v) in w==0 ? rw_err(c,-3) :
  buf_u64(c,48)==0 ? rw_add(c,w) :
  rw_range(c,w)==false ? rw_err(c,-5) :
  let pos=buf_u64(c,8) in
  let n=std_uleb128_u63_encode(out+pos,buf_u64(c,40)-pos,v) in
  n!=w ? rw_err(c,-5) : rw_add(c,n);

/// Measure or copy a bounded byte span to output.
effect(mmap) fn rw_outspan(c:int,out:int,p:int,n:int)->int =
  buf_u64(c,0)<0 ? c : rw_range(c,n)==false ? rw_err(c,-5) :
  let w=buf_u64(c,48)==0 || n==0 ? 0 : buf_copy(out+buf_u64(c,8),p,n) in rw_add(c+(w&0),n);

/// Read a byte without touching outside the supplied slice.
effect(mmap) fn rw_inb(c:int,p:int)->int =
  buf_u64(c,0)<0 ? -1 :
  rw_range(c,1)==false ? (rw_err(c,-1)&0)-1 :
  let pos=buf_u64(c,8) in let b=buf_byte(p,pos)&255 in
  let a=trow_put(c,8,pos+1) in b+(a&0);

/// Read exact little-endian scalar bits after bounds validation.
effect(mmap) fn rw_in64(c:int,p:int)->int =
  buf_u64(c,0)<0 ? 0 :
  rw_range(c,8)==false ? rw_err(c,-1)&0 :
  let pos=buf_u64(c,8) in let v=buf_u64(p,pos) in let a=trow_put(c,8,pos+8) in v+(a&0);

/// Decode shared minimal u63 prefix; preserve GSR1 malformed error classification.
effect(mmap) fn rw_invar(c:int,p:int)->int =
  buf_u64(c,0)<0 ? -1 :
  let pos=buf_u64(c,8) in
  let n=std_uleb128_u63_decode_prefix(p+pos,buf_u64(c,40)-pos,c+56) in
  n<0 ? (rw_err(c,-1)&0)-1 :
  let a=trow_put(c,8,pos+n) in buf_u64(a,56);

/// Strict UTF8 validation via existing typed-row shared stream validation.
effect(mmap) fn rw_utf8(c:int,p:int,n:int)->int =
  let a=trow_put(c+128,0,0) in let b=trow_utf8(a,p,n) in
  buf_u64(b,0)<0 ? rw_err(c,-3) : c;



/// Validate source publication metadata before reading individual cells.
effect(mmap) fn rw_source_ok(s:int,r:int)->int =
  let meta=buf_u64(r,32) in let n=buf_u64(meta,16) in
  buf_u64(meta,24)==1 && buf_u64(meta,0)>=0 && buf_u64(meta,8)==buf_u64(s,8) &&
    n>=0 && n<=buf_u64(r,24) ? 1 : 0;

/// Validate contiguous text source and emit its canonical length and bytes.
effect(mmap) fn rw_enc_text(c:int,out:int,cell:int,maxn:int,typ:int)->int =
  let n=buf_u64(cell,24) in let used=buf_u64(c,16) in let off=buf_u64(cell,16) in
  let r=buf_u64(c,32) in let bytes=buf_u64(buf_u64(r,32),16) in
  n<0 || n>maxn || off!=used || n>bytes-used ? rw_err(c,-3) :
  let p=buf_u64(r,16)+used in let a=typ==4 ? rw_utf8(c,p,n) : c in
  buf_u64(a,0)<0 ? a :
  let b=rw_outvar(a,out,n) in let d=rw_outspan(b,out,p,n) in
  trow_put(d,16,used+n);

/// Measure/write one validated typed cell including its exact schema descriptor.
effect(mmap) fn rw_enc_col(c:int,i:int,out:int)->int =
  buf_u64(c,0)<0 ? c :
  let s=buf_u64(c,24) in let r=buf_u64(c,32) in
  let sc=buf_u64(s,0)+i*24 in let cell=buf_u64(r,0)+i*32 in
  let typ=buf_u64(sc,0) in let nul=buf_u64(sc,8) in let isnull=buf_u64(cell,8) in
  let v=buf_u64(cell,16) in let n=buf_u64(cell,24) in
  buf_u64(cell,0)!=typ || (isnull!=0 && isnull!=1) ||
    (isnull==1 && (nul!=1 || v!=0 || n!=0)) ||
    (isnull==0 && typ<=2 && n!=0) ||
    (isnull==0 && typ==2 && v!=0 && v!=1) ? rw_err(c,-3) :
  let a=rw_outb(c,out,typ+8*nul+16*isnull) in
  let b=rw_outvar(a,out,buf_u64(sc,16)) in
  isnull==1 ? b :
  typ==1 ? rw_out64(b,out,v) :
  typ==2 ? rw_outb(b,out,v) : rw_enc_text(b,out,cell,buf_u64(sc,16),typ);

/// Common deterministic encoder pass, either sizing/validation or actual emission.
effect(mmap) fn rw_enc_pass(c:int,s:int,r:int,out:int,lim:int,mode:int)->int =
  let a=rw_init(c,s,r,lim,mode) in
  let b=rw_outb(a,out,71) in let d=rw_outb(b,out,83) in
  let e=rw_outb(d,out,82) in let f=rw_outb(e,out,49) in
  let g=rw_out64(f,out,buf_u64(s,16)) in
  let h=rw_out64(g,out,buf_u64(buf_u64(r,32),0)) in
  let cols=buf_u64(s,8) in let j=rw_outvar(h,out,cols) in
  let k=iterate(rw_enc_col,cols,j,out) in
  buf_u64(k,0)<0 ? k :
  buf_u64(k,16)!=buf_u64(buf_u64(r,32),16) ? rw_err(k,-3) : k;

/// Validate source row and report exact canonical encoded size; no destination writes.
effect(mmap) fn std_trow_wire_measure(c:int,s:int,r:int)->int =
  c==0 || rw_schema_ok(s)!=1 ? -4 :
  rw_row_ok(r,buf_u64(s,8))!=1 ? -4 :
  rw_source_ok(s,r)!=1 ? -3 :
  let a=rw_enc_pass(c,s,r,0,9223372036854775807,0) in
  buf_u64(a,0)<0 ? buf_u64(a,0) : buf_u64(a,8);

/// Encode canonical row bytes only after full source validation and capacity check.
effect(mmap) fn std_trow_wire_encode(c:int,s:int,r:int,out:int,cap:int)->int =
  c==0 || out==0 || cap<0 ? -4 :
  let n=std_trow_wire_measure(c,s,r) in n<0 ? n : n>cap ? -4 :
  let d=rw_enc_pass(c,s,r,out,cap,1) in
  buf_u64(d,0)<0 ? buf_u64(d,0) : buf_u64(d,8);

/// Write one decoded typed cell only during the validated commit pass.
effect(mmap) fn rw_dec_cell(c:int,i:int,typ:int,nul:int,v:int,n:int)->int =
  buf_u64(c,0)<0 || buf_u64(c,48)==0 ? c :
  let r=buf_u64(c,32) in let p=buf_u64(r,0)+i*32 in
  let a=trow_put(p,0,typ) in let b=trow_put(a,8,nul) in
  let d=trow_put(b,16,v) in let e=trow_put(d,24,n) in c+(e&0);

/// Validate bounded text input; write canonical contiguous arena bytes only during commit.
effect(mmap) fn rw_dec_text(c:int,i:int,p:int,maxn:int,typ:int)->int =
  let n=rw_invar(c,p) in
  buf_u64(c,0)<0 ? c : n>maxn ? rw_err(c,-3) :
  rw_range(c,n)==false ? rw_err(c,-1) :
  let pos=buf_u64(c,8) in let used=buf_u64(c,16) in
  let a=typ==4 ? rw_utf8(c,p+pos,n) : c in buf_u64(a,0)<0 ? a :
  let r=buf_u64(a,32) in
  let cp=buf_u64(a,48)==0 || n==0 ? 0 : buf_copy(buf_u64(r,16)+used,p+pos,n) in
  let b=rw_dec_cell(a+(cp&0),i,typ,0,used,n) in
  let d=trow_put(b,16,used+n) in rw_add(d,n);

/// Decode one schema-bound field, rejecting unknown tag bits and mismatched descriptors.
effect(mmap) fn rw_dec_col(c:int,i:int,p:int)->int =
  buf_u64(c,0)<0 ? c :
  let s=buf_u64(c,24) in let sc=buf_u64(s,0)+i*24 in
  let typ=buf_u64(sc,0) in let nul=buf_u64(sc,8) in let base=typ+8*nul in
  let tag=rw_inb(c,p) in buf_u64(c,0)<0 ? c :
  tag!=base && tag!=base+16 ? rw_err(c,-2) :
  tag==base+16 && nul==0 ? rw_err(c,-3) :
  let maxn=rw_invar(c,p) in buf_u64(c,0)<0 ? c :
  maxn!=buf_u64(sc,16) ? rw_err(c,-2) :
  tag==base+16 ? rw_dec_cell(c,i,typ,1,0,0) :
  typ==1 ? (let v=rw_in64(c,p) in rw_dec_cell(c,i,1,0,v,0)) :
  typ==2 ? (let v=rw_inb(c,p) in v<0 ? c : v>1 ? rw_err(c,-3) : rw_dec_cell(c,i,2,0,v,0)) :
  rw_dec_text(c,i,p,maxn,typ);

/// Parse header exactly and compare external schema identity before decoding fields.
effect(mmap) fn rw_dec_header(c:int,p:int,s:int)->int =
  let a=rw_inb(c,p) in let b=rw_inb(c,p) in let d=rw_inb(c,p) in let e=rw_inb(c,p) in
  a!=71 || b!=83 || d!=82 || e!=49 ? rw_err(c,-1) :
  let revision=rw_in64(c,p) in buf_u64(c,0)<0 ? c :
  revision!=buf_u64(s,16) ? rw_err(c,-2) :
  let row=rw_in64(c,p) in buf_u64(c,0)<0 ? c :
  row<0 ? rw_err(c,-1) :
  let f=trow_put(c,88,row) in let cols=rw_invar(f,p) in
  buf_u64(f,0)<0 ? f : cols!=buf_u64(s,8) ? rw_err(f,-2) : f;

/// Parse entire row in validation or commit mode, requiring exact input exhaustion.
effect(mmap) fn rw_dec_pass(c:int,s:int,r:int,p:int,n:int,mode:int)->int =
  let a=rw_init(c,s,r,n,mode) in
  let b=rw_dec_header(a,p,s) in
  let d=iterate(rw_dec_col,buf_u64(s,8),b,p) in
  buf_u64(d,0)<0 ? d :
  buf_u64(d,8)!=n ? rw_err(d,-1) : d;

/// Decode a canonical row only after complete format/schema validation and output bounds.
/// Rejected wire or destination geometry leaves all sink cells/arena/meta untouched.
effect(mmap) fn std_trow_wire_decode(c:int,s:int,r:int,p:int,n:int)->int =
  c==0 || n<0 || (n>0 && p==0) || rw_schema_ok(s)!=1 ? -4 :
  rw_row_ok(r,buf_u64(s,8))!=1 ? -4 :
  let a=rw_dec_pass(c,s,r,p,n,0) in
  buf_u64(a,0)<0 ? buf_u64(a,0) :
  buf_u64(a,16)>buf_u64(r,24) ? -4 :
  let b=rw_dec_pass(a,s,r,p,n,1) in
  buf_u64(b,0)<0 ? buf_u64(b,0) :
  let m=buf_u64(r,32) in
  let d=trow_put(m,0,buf_u64(b,88)) in let e=trow_put(d,8,buf_u64(s,8)) in
  let f=trow_put(e,16,buf_u64(b,16)) in trow_put(f,24,1)&0;

// Canonical typed row wire ABI GSR2 (strict opt-in, no legacy reinterpretation).
// Header: bytes 47 53 52 32 ("GSR2"), nonzero schema revision as canonical
// signed-i64 ZigZag v2 varint, nonnegative row number as canonical u63,
// canonical u63 column count. Field tag and exact schema max remain as GSR1.
// Null: no payload; i64: canonical signed-i64 ZigZag v2 varint; bool: 0/1;
// bytes/UTF8: canonical u63 length and exact bytes. No trailing data.
// Existing schema/row geometry and 352-byte caller scratch are shared.
// Measure/validate then emit; decode whole validation then commit. Old GSR1
// entry points and bytes unchanged, no auto-detect/downgrade. Same error classes:
// -1 malformed/truncated/noncanonical/version, -2 schema mismatch,
// -3 invalid typed value, -4 API/capacity, -5 unrepresentable measure.
// Caller-exclusive disjoint mapped buffers and stable immutable inputs required.

/// Explicit wire version; applications choose the decoder before reading.
fn std_trow_wire_v2_version()->int = 2;

/// Scratch size for GSR2; same caller-owned geometry as GSR1.
fn std_trow_wire_v2_context_size()->int = std_trow_wire_context_size();

/// Measure or emit the exact canonical signed-i64 varint, retaining all signed endpoints.
effect(mmap) fn rw2_outsigned(c:int,out:int,v:int)->int =
  buf_u64(c,0)<0 ? c :
  let width=std_svarint_i64_v2_len(v) in
  buf_u64(c,48)==0 ? rw_add(c,width) :
  rw_range(c,width)==false ? rw_err(c,-5) :
  let pos=buf_u64(c,8) in
  let n=std_svarint_i64_v2_encode(out+pos,buf_u64(c,40)-pos,v) in
  n!=width ? rw_err(c,-5) : rw_add(c,n);

/// Decode a signed value through the shared exact canonical prefix API.
/// All negative codec statuses become the row-wire malformed class; negative data is valid.
effect(mmap) fn rw2_insigned(c:int,p:int)->int =
  buf_u64(c,0)<0 ? 0 :
  let pos=buf_u64(c,8) in
  let n=std_svarint_i64_v2_decode_prefix(p+pos,buf_u64(c,40)-pos,c+56) in
  n<0 ? rw_err(c,-1)&0 :
  let a=trow_put(c,8,pos+n) in buf_u64(a,56);

/// Measure or emit one schema-bound GSR2 field using the existing typed cell contract.
effect(mmap) fn rw2_enc_col(c:int,i:int,out:int)->int =
  buf_u64(c,0)<0 ? c :
  let s=buf_u64(c,24) in let r=buf_u64(c,32) in
  let sc=buf_u64(s,0)+i*24 in let cell=buf_u64(r,0)+i*32 in
  let typ=buf_u64(sc,0) in let nul=buf_u64(sc,8) in let isnull=buf_u64(cell,8) in
  let v=buf_u64(cell,16) in let n=buf_u64(cell,24) in
  buf_u64(cell,0)!=typ || (isnull!=0 && isnull!=1) ||
    (isnull==1 && (nul!=1 || v!=0 || n!=0)) ||
    (isnull==0 && typ<=2 && n!=0) ||
    (isnull==0 && typ==2 && v!=0 && v!=1) ? rw_err(c,-3) :
  let a=rw_outb(c,out,typ+8*nul+16*isnull) in
  let b=rw_outvar(a,out,buf_u64(sc,16)) in
  isnull==1 ? b :
  typ==1 ? rw2_outsigned(b,out,v) :
  typ==2 ? rw_outb(b,out,v) : rw_enc_text(b,out,cell,buf_u64(sc,16),typ);

/// Common GSR2 sizing/emission pass, with versioned compact header.
effect(mmap) fn rw2_enc_pass(c:int,s:int,r:int,out:int,lim:int,mode:int)->int =
  let a=rw_init(c,s,r,lim,mode) in
  let b=rw_outb(a,out,71) in let d=rw_outb(b,out,83) in
  let e=rw_outb(d,out,82) in let f=rw_outb(e,out,50) in
  let g=rw2_outsigned(f,out,buf_u64(s,16)) in
  let h=rw_outvar(g,out,buf_u64(buf_u64(r,32),0)) in
  let cols=buf_u64(s,8) in let j=rw_outvar(h,out,cols) in
  let k=iterate(rw2_enc_col,cols,j,out) in
  buf_u64(k,0)<0 ? k :
  buf_u64(k,16)!=buf_u64(buf_u64(r,32),16) ? rw_err(k,-3) : k;

/// Validate an exactly schema-bound row and measure canonical version 2 bytes.
effect(mmap) fn std_trow_wire_v2_measure(c:int,s:int,r:int)->int =
  c==0 || rw_schema_ok(s)!=1 ? -4 :
  rw_row_ok(r,buf_u64(s,8))!=1 ? -4 :
  rw_source_ok(s,r)!=1 ? -3 :
  let a=rw2_enc_pass(c,s,r,0,9223372036854775807,0) in
  buf_u64(a,0)<0 ? buf_u64(a,0) : buf_u64(a,8);

/// Encode GSR2 only after complete validation and exact capacity check.
effect(mmap) fn std_trow_wire_v2_encode(c:int,s:int,r:int,out:int,cap:int)->int =
  c==0 || out==0 || cap<0 ? -4 :
  let n=std_trow_wire_v2_measure(c,s,r) in n<0 ? n : n>cap ? -4 :
  let d=rw2_enc_pass(c,s,r,out,cap,1) in
  buf_u64(d,0)<0 ? buf_u64(d,0) : buf_u64(d,8);

/// Decode one exact schema-bound GSR2 cell in validation or publication pass.
effect(mmap) fn rw2_dec_col(c:int,i:int,p:int)->int =
  buf_u64(c,0)<0 ? c :
  let s=buf_u64(c,24) in let sc=buf_u64(s,0)+i*24 in
  let typ=buf_u64(sc,0) in let nul=buf_u64(sc,8) in let base=typ+8*nul in
  let tag=rw_inb(c,p) in buf_u64(c,0)<0 ? c :
  tag!=base && tag!=base+16 ? rw_err(c,-2) :
  tag==base+16 && nul==0 ? rw_err(c,-3) :
  let maxn=rw_invar(c,p) in buf_u64(c,0)<0 ? c :
  maxn!=buf_u64(sc,16) ? rw_err(c,-2) :
  tag==base+16 ? rw_dec_cell(c,i,typ,1,0,0) :
  typ==1 ? (let v=rw2_insigned(c,p) in rw_dec_cell(c,i,1,0,v,0)) :
  typ==2 ? (let v=rw_inb(c,p) in v<0 ? c : v>1 ? rw_err(c,-3) : rw_dec_cell(c,i,2,0,v,0)) :
  rw_dec_text(c,i,p,maxn,typ);

/// Strict GSR2 header: reject every other magic, bind exact signed revision and schema.
effect(mmap) fn rw2_dec_header(c:int,p:int,s:int)->int =
  let a=rw_inb(c,p) in let b=rw_inb(c,p) in let d=rw_inb(c,p) in let e=rw_inb(c,p) in
  a!=71 || b!=83 || d!=82 || e!=50 ? rw_err(c,-1) :
  let revision=rw2_insigned(c,p) in buf_u64(c,0)<0 ? c :
  revision!=buf_u64(s,16) ? rw_err(c,-2) :
  let row=rw_invar(c,p) in buf_u64(c,0)<0 ? c :
  let f=trow_put(c,88,row) in let cols=rw_invar(f,p) in
  buf_u64(f,0)<0 ? f : cols!=buf_u64(s,8) ? rw_err(f,-2) : f;

/// Full GSR2 parse with exact exhaustion, using shared schema/arena validator.
effect(mmap) fn rw2_dec_pass(c:int,s:int,r:int,p:int,n:int,mode:int)->int =
  let a=rw_init(c,s,r,n,mode) in
  let b=rw2_dec_header(a,p,s) in
  let d=iterate(rw2_dec_col,buf_u64(s,8),b,p) in
  buf_u64(d,0)<0 ? d :
  buf_u64(d,8)!=n ? rw_err(d,-1) : d;

/// Decode only canonical GSR2, committing destination cells/arena/meta after full validation.
effect(mmap) fn std_trow_wire_v2_decode(c:int,s:int,r:int,p:int,n:int)->int =
  c==0 || n<0 || (n>0 && p==0) || rw_schema_ok(s)!=1 ? -4 :
  rw_row_ok(r,buf_u64(s,8))!=1 ? -4 :
  let a=rw2_dec_pass(c,s,r,p,n,0) in
  buf_u64(a,0)<0 ? buf_u64(a,0) :
  buf_u64(a,16)>buf_u64(r,24) ? -4 :
  let b=rw2_dec_pass(a,s,r,p,n,1) in
  buf_u64(b,0)<0 ? buf_u64(b,0) :
  let m=buf_u64(r,32) in
  let d=trow_put(m,0,buf_u64(b,88)) in let e=trow_put(d,8,buf_u64(s,8)) in
  let f=trow_put(e,16,buf_u64(b,16)) in trow_put(f,24,1)&0;


// Typed schema projection/migration v1 (explicit, never implicit wire coercion).
// Immutable caller-owned plan: 64 B header [version=1, exact length, source
// count, destination count, source revision, destination revision, defaults
// length, reserved=0], then exact source and destination 24 B descriptors,
// destination-order 32 B rules, followed by contiguous owned default bytes.
// Bounded to 1..256 columns per schema and <=65536 default bytes.
// Rule [kind,source-index,value,length]: copy=0 (exact type, zero value/len),
// explicit null=1 (other lanes zero, destination nullable), constant=2
// (source-index=0, exact i64/bool or text offset/length; no null fallback).
// Reorder/repeat/drop via copy indices; destination max/nullability checked
// against each actual value, including narrowing. Default text bytes canonical
// contiguous in rule order; strict UTF8. No implicit type conversions, no
// pointer retention, no schema hash-only comparison. Same revision with altered
// descriptor is rejected. Row numbers preserved; text independently repacked.
// Caller owns disjoint valid mapped extents; inputs/plan stable and immutable
// throughout call. Logical transaction in exclusive memory, not crash atomic.
// Plan init/apply reject without modifying plan/destination, respectively.
// -2 exact schema/plan identity mismatch, -3 typed/rule failure,
// -4 argument/capacity/extent, -5 unsupported bound/geometry.
// Rule spec (32 B): [rules ptr, destination count, defaults ptr, defaults len].
// Row pair (16 B): [published source row spec ptr, destination row spec ptr].
// Scratch (416 B) may change on success or failure; retained nowhere.

/// Exact bytes of bounded v1 plan, or -5 for unsupported domain.
fn std_trow_projection_plan_bytes(src_cols:int,dst_cols:int,default_bytes:int)->int =
  src_cols<1 || src_cols>256 || dst_cols<1 || dst_cols>256 ||
    default_bytes<0 || default_bytes>65536 ? -5 :
  64+24*src_cols+56*dst_cols+default_bytes;

/// Caller-owned validation and projection scratch bytes.
fn std_trow_projection_context_size()->int = 416;

/// Explicit rule spec geometry.
fn std_trow_projection_rule_spec_size()->int = 32;

/// Exact pair of source and destination row spec pointers.
fn std_trow_projection_row_pair_size()->int = 16;

/// Initialize rule spec without modifying it on invalid geometry.
effect(mmap) fn std_trow_projection_rule_spec_init(s:int,rules:int,cols:int,defaults:int,n:int)->int =
  s==0 || rules==0 || cols<1 || cols>256 || n<0 || n>65536 ||
    (n>0 && defaults==0) ? -4 :
  let a=trow_put(s,0,rules) in let b=trow_put(a,8,cols) in
  let d=trow_put(b,16,defaults) in trow_put(d,24,n)&0;

/// Initialize row-pair geometry for logical whole-row publication.
effect(mmap) fn std_trow_projection_row_pair_init(p:int,src:int,dst:int)->int =
  p==0 || src==0 || dst==0 ? -4 :
  let a=trow_put(p,0,src) in trow_put(a,8,dst)&0;

/// Source/destination schema count bound before descriptor iteration.
effect(mmap) fn rp_schema_bounded(s:int)->int =
  s==0 ? 0 : buf_u64(s,8)<1 || buf_u64(s,8)>256 ? 0 : rw_schema_ok(s);

/// Exact stored destination descriptor start.
effect(mmap) fn rp_dst(p:int)->int = p+64+24*buf_u64(p,16);

/// Exact stored destination-ordered rules start.
effect(mmap) fn rp_rules(p:int)->int = rp_dst(p)+24*buf_u64(p,24);

/// Exact stored owned default bytes start.
effect(mmap) fn rp_defaults(p:int)->int = rp_rules(p)+32*buf_u64(p,24);

/// Record first invalid rule or typed-value status in caller scratch.
effect(mmap) fn rp_err(c:int,err:int)->int =
  buf_u64(c,0)<0 ? c : trow_put(c,0,err);

/// Validate exact default span geometry and strict UTF8 before plan mutation.
effect(mmap) fn rp_rule_text(c:int,typ:int,maxn:int,v:int,n:int)->int =
  let used=buf_u64(c,8) in let total=buf_u64(c,48) in
  v!=used || n<0 || n>maxn || n>total-used ? rp_err(c,-3) :
  let w=trow_put(c+64,0,0) in
  let z=typ==4 ? rw_utf8(w,buf_u64(c,40)+used,n) : w in
  buf_u64(z,0)<0 ? rp_err(c,-3) : trow_put(c,8,used+n);

/// Validate one explicit rule, including unused lanes and exact default bytes.
effect(mmap) fn rp_rule(c:int,i:int)->int =
  buf_u64(c,0)<0 ? c :
  let rule=buf_u64(c,32)+32*i in let ds=buf_u64(c,24)+24*i in
  let kind=buf_u64(rule,0) in let idx=buf_u64(rule,8) in
  let v=buf_u64(rule,16) in let n=buf_u64(rule,24) in let typ=buf_u64(ds,0) in
  kind==0 ?
    (idx<0 || idx>=buf_u64(c,56) || v!=0 || n!=0 ? rp_err(c,-3) :
    buf_u64(buf_u64(c,16)+24*idx,0)!=typ ? rp_err(c,-3) : c) :
  kind==1 ?
    (idx!=0 || v!=0 || n!=0 || buf_u64(ds,8)!=1 ? rp_err(c,-3) : c) :
  kind!=2 || idx!=0 ? rp_err(c,-3) :
  typ<=2 ?
    (n!=0 || (typ==2 && v!=0 && v!=1) ? rp_err(c,-3) : c) :
  rp_rule_text(c,typ,buf_u64(ds,16),v,n);

/// Validate the entire mapping with no pointer retention or default gaps.
effect(mmap) fn rp_validate_rules(c:int,s:int,d:int,rules:int,defaults:int,n:int)->int =
  let a=trow_put(c,0,0) in let b=trow_put(a,8,0) in
  let e=trow_put(b,16,buf_u64(s,0)) in let f=trow_put(e,24,buf_u64(d,0)) in
  let g=trow_put(f,32,rules) in let h=trow_put(g,40,defaults) in
  let j=trow_put(h,48,n) in let k=trow_put(j,56,buf_u64(s,8)) in
  let z=iterate(rp_rule,buf_u64(d,8),k) in
  buf_u64(z,0)<0 ? buf_u64(z,0) : buf_u64(z,8)==n ? 0 : -3;

/// Snapshot exact schema identities, checked mapping and owned constants.
/// Returns exact plan length; failed preflight leaves all plan bytes unchanged.
effect(mmap) fn std_trow_projection_plan_init(p:int,cap:int,s:int,d:int,spec:int,c:int)->int =
  p==0 || c==0 || spec==0 || cap<0 ? -4 :
  rp_schema_bounded(s)!=1 || rp_schema_bounded(d)!=1 ? -4 :
  let ns=buf_u64(s,8) in let nd=buf_u64(d,8) in let rules=buf_u64(spec,0) in
  let defaults=buf_u64(spec,16) in let n=buf_u64(spec,24) in
  let size=std_trow_projection_plan_bytes(ns,nd,n) in
  size<0 ? size :
  size>cap || rules==0 || buf_u64(spec,8)!=nd || (n>0 && defaults==0) ? -4 :
  let rc=rp_validate_rules(c,s,d,rules,defaults,n) in rc<0 ? rc :
  let a=trow_put(p,0,1) in let b=trow_put(a,8,size) in
  let e=trow_put(b,16,ns) in let f=trow_put(e,24,nd) in
  let g=trow_put(f,32,buf_u64(s,16)) in let h=trow_put(g,40,buf_u64(d,16)) in
  let j=trow_put(h,48,n) in let k=trow_put(j,56,0) in
  let cp1=buf_copy(k+64,buf_u64(s,0),24*ns) in
  let cp2=buf_copy(rp_dst(k)+(cp1&0),buf_u64(d,0),24*nd) in
  let cp3=buf_copy(rp_rules(k)+(cp2&0),rules,32*nd) in
  let cp4=n==0 ? cp3&0 : buf_copy(rp_defaults(k)+(cp3&0),defaults,n) in
  size+(cp4&0);

/// Compare exact descriptor lane values (not pointer identity or a digest).
effect(mmap) fn rp_equal_word(ok:int,i:int,a:int,b:int)->int =
  ok==1 && buf_u64(a,8*i)==buf_u64(b,8*i) ? 1 : 0;

/// Verify plan header, exact extent, full schema descriptor identity and rules.
effect(mmap) fn rp_plan_check(c:int,p:int,n:int,s:int,d:int)->int =
  n<64 ? -4 :
  buf_u64(p,0)!=1 || buf_u64(p,56)!=0 ? -2 :
  let ns=buf_u64(p,16) in let nd=buf_u64(p,24) in let bytes=buf_u64(p,48) in
  let size=std_trow_projection_plan_bytes(ns,nd,bytes) in
  size<0 || size!=n || buf_u64(p,8)!=n ? -4 :
  rp_schema_bounded(s)!=1 || rp_schema_bounded(d)!=1 ? -4 :
  ns!=buf_u64(s,8) || nd!=buf_u64(d,8) ||
    buf_u64(p,32)!=buf_u64(s,16) || buf_u64(p,40)!=buf_u64(d,16) ? -2 :
  iterate(rp_equal_word,3*ns,1,p+64,buf_u64(s,0))!=1 ||
    iterate(rp_equal_word,3*nd,1,rp_dst(p),buf_u64(d,0))!=1 ? -2 :
  rp_validate_rules(c,s,d,rp_rules(p),rp_defaults(p),bytes);

/// Preflight or publish one canonical destination cell and its independent arena span.
effect(mmap) fn rp_emit(c:int,i:int,nul:int,v:int,n:int,span:int)->int =
  let p=buf_u64(c,16) in let ds=rp_dst(p)+24*i in let typ=buf_u64(ds,0) in
  let dst=buf_u64(c,32) in let used=buf_u64(c,8) in
  let text=nul==0 && typ>=3 in
  nul==1 && buf_u64(ds,8)!=1 ? rp_err(c,-3) :
  text && n>buf_u64(ds,16) ? rp_err(c,-3) :
  text && n>buf_u64(dst,24)-used ? rp_err(c,-4) :
  let off=text ? used : v in let len=text ? n : 0 in
  let w=buf_u64(c,40)==0 || len==0 ? 0 : buf_copy(buf_u64(dst,16)+used,span,len) in
  let a=buf_u64(c,40)==0 ? c+(w&0) :
    let cell=buf_u64(dst,0)+32*i+(w&0) in
    let b=trow_put(cell,0,typ) in let d=trow_put(b,8,nul) in
    let e=trow_put(d,16,off) in c+(trow_put(e,24,len)&0) in
  trow_put(a,8,used+len);

/// Apply one explicit copy, null, or typed default rule.
effect(mmap) fn rp_apply_rule(c:int,i:int)->int =
  buf_u64(c,0)<0 ? c :
  let p=buf_u64(c,16) in let rule=rp_rules(p)+32*i in
  let kind=buf_u64(rule,0) in let r=buf_u64(c,24) in
  kind==1 ? rp_emit(c,i,1,0,0,0) :
  kind==2 ?
    let v=buf_u64(rule,16) in let n=buf_u64(rule,24) in
    let typ=buf_u64(rp_dst(p)+24*i,0) in
    rp_emit(c,i,0,v,n,typ>=3 ? rp_defaults(p)+v : 0) :
  let cell=buf_u64(r,0)+32*buf_u64(rule,8) in
  let nul=buf_u64(cell,8) in let v=buf_u64(cell,16) in let n=buf_u64(cell,24) in
  rp_emit(c,i,nul,v,n,nul==0 && buf_u64(cell,0)>=3 ? buf_u64(r,16)+v : 0);

/// Execute the same checked mapping in preflight or commit mode.
effect(mmap) fn rp_pass(c:int,p:int,sr:int,dr:int,mode:int)->int =
  let a=trow_put(c,0,0) in let b=trow_put(a,8,0) in
  let d=trow_put(b,16,p) in let e=trow_put(d,24,sr) in
  let f=trow_put(e,32,dr) in let g=trow_put(f,40,mode) in
  iterate(rp_apply_rule,buf_u64(p,24),g);

/// Atomic complete row projection: exact plan/schema/source preflight then publication.
/// Returns zero on success; no destination bytes touched on rejection.
effect(mmap) fn std_trow_projection_apply(c:int,p:int,n:int,s:int,d:int,pair:int)->int =
  c==0 || p==0 || pair==0 ? -4 :
  let rc=rp_plan_check(c,p,n,s,d) in rc<0 ? rc :
  let sr=buf_u64(pair,0) in let dr=buf_u64(pair,8) in
  rw_row_ok(dr,buf_u64(d,8))!=1 ? -4 :
  let source=std_trow_wire_v2_measure(c+64,s,sr) in source<0 ? source :
  let a=rp_pass(c,p,sr,dr,0) in buf_u64(a,0)<0 ? buf_u64(a,0) :
  let b=rp_pass(a,p,sr,dr,1) in
  let m=buf_u64(dr,32) in let e=trow_put(m,0,buf_u64(buf_u64(sr,32),0)) in
  let f=trow_put(e,8,buf_u64(d,8)) in let g=trow_put(f,16,buf_u64(b,8)) in
  trow_put(g,24,1)&0;


// Canonical typed schema projection plan interchange GSP1 (explicit opt-in).
// Magic "GSP1"; source schema then destination schema: canonical signed-i64
// ZigZag v2 nonzero revision, canonical u63 count 1..256, count descriptors
// [one tag type+8*nullable, canonical u63 max]. Exact identities compared
// against both supplied immutable schemas, not just a revision or digest.
// Then exactly destination-count ordered rules: kind byte COPY=0 plus u63
// source index, NULL=1 with no payload, CONSTANT=2 with destination-typed
// payload (canonical signed-i64, bool byte 0/1, or u63 length + exact bytes).
// Text/opaque constants retain empty vs null, strict UTF8 and schema maximum,
// combined owned default bytes <=65536. Offsets reconstructed contiguously;
// no pointers, padding, trailing bytes, implicit coercion or version fallback.
// Exact full-domain maximum GSP1 bytes 73493: 256+256 descriptors each 10B,
// both revisions 10B/counts 2B, 255 11B i64 constants and one 4B +65536B text.
// Caller-owned scratch416B and schema pair16B [source spec,destination spec].
// Immutable, valid mapped disjoint extents throughout each call. Encoding
// validates entire in-memory plan then measures before writing; decoding
// validates whole exact wire and measures plan before writing header/rules/
// owned defaults. No sink modification on rejection; no crash/concurrent
// atomicity or authentication claim. Decode returns exact native plan bytes;
// encode returns exact wire bytes. Separate measure APIs, no autodetection.
// -1 malformed/truncated/noncanonical/version/unknown kind or invalid schema
// tag/zero revision/count; -2 exact well-formed schema identity mismatch;
// -3 invalid typed rule/value; -4 API/geometry/capacity; -5 unsupported bound.
// Validation is ordered by grammar; an earlier mismatch can precede later
// malformed input. In-memory plan validation errors retain existing classes.

/// Explicit portable plan wire version.
fn std_trow_projection_wire_version()->int = 1;

/// Exact attainable upper bound over the complete supported GSP1 domain.
fn std_trow_projection_wire_max_bytes()->int = 73493;

/// Caller-owned validation/codec context, retaining no pointers across calls.
fn std_trow_projection_wire_context_size()->int = 416;

/// Exact pair of immutable expected source/destination schema specifications.
fn std_trow_projection_wire_schema_pair_size()->int = 16;

/// Initialize the exact schema pair only after both bounded schemas validate.
effect(mmap) fn std_trow_projection_wire_schema_pair_init(p:int,s:int,d:int)->int =
  p==0 || rp_schema_bounded(s)!=1 || rp_schema_bounded(d)!=1 ? -4 :
  let a=trow_put(p,0,s) in trow_put(a,8,d)&0;

/// Measure or emit one exact schema descriptor from validated owned plan.
effect(mmap) fn gp1_enc_col(c:int,i:int,out:int,cols:int)->int =
  buf_u64(c,0)<0 ? c :
  let sc=cols+24*i in
  let a=rw_outb(c,out,buf_u64(sc,0)+8*buf_u64(sc,8)) in
  rw_outvar(a,out,buf_u64(sc,16));

/// Measure or emit one exact schema identity and ordered descriptor list.
effect(mmap) fn gp1_enc_schema(c:int,out:int,cols:int,count:int,revision:int)->int =
  let a=rw2_outsigned(c,out,revision) in let b=rw_outvar(a,out,count) in
  iterate(gp1_enc_col,count,b,out,cols);

/// Measure or emit one prevalidated typed mapping rule, no redundant lanes.
effect(mmap) fn gp1_enc_rule(c:int,i:int,out:int)->int =
  buf_u64(c,0)<0 ? c :
  let p=buf_u64(c,24) in let r=rp_rules(p)+32*i in
  let kind=buf_u64(r,0) in let a=rw_outb(c,out,kind) in
  kind==0 ? rw_outvar(a,out,buf_u64(r,8)) :
  kind==1 ? a :
  let typ=buf_u64(rp_dst(p)+24*i,0) in let v=buf_u64(r,16) in
  typ==1 ? rw2_outsigned(a,out,v) :
  typ==2 ? rw_outb(a,out,v) :
  let n=buf_u64(r,24) in let b=rw_outvar(a,out,n) in
  rw_outspan(b,out,rp_defaults(p)+v,n);

/// Shared deterministic measure/emission pass over an exactly validated plan.
effect(mmap) fn gp1_enc_pass(c:int,p:int,out:int,cap:int,mode:int)->int =
  let a=rw_init(c,p,0,cap,mode) in
  let b=rw_outb(a,out,71) in let d=rw_outb(b,out,83) in
  let e=rw_outb(d,out,80) in let f=rw_outb(e,out,49) in
  let g=gp1_enc_schema(f,out,p+64,buf_u64(p,16),buf_u64(p,32)) in
  let h=gp1_enc_schema(g,out,rp_dst(p),buf_u64(p,24),buf_u64(p,40)) in
  iterate(gp1_enc_rule,buf_u64(p,24),h,out);

/// Validate complete exact native plan and measure its canonical portable GSP1 bytes.
effect(mmap) fn std_trow_projection_wire_measure(c:int,p:int,n:int,schemas:int)->int =
  c==0 || p==0 || schemas==0 ? -4 :
  let rc=rp_plan_check(c,p,n,buf_u64(schemas,0),buf_u64(schemas,8)) in
  rc<0 ? rc :
  let a=gp1_enc_pass(c,p,0,73493,0) in
  buf_u64(a,0)<0 ? buf_u64(a,0) : buf_u64(a,8);

/// Atomically encode canonical GSP1 bytes after full exact plan and capacity preflight.
effect(mmap) fn std_trow_projection_wire_encode(c:int,p:int,n:int,schemas:int,out:int,cap:int)->int =
  c==0 || out==0 || cap<0 ? -4 :
  let need=std_trow_projection_wire_measure(c,p,n,schemas) in
  need<0 ? need : need>cap ? -4 :
  let a=gp1_enc_pass(c,p,out,need,1) in
  buf_u64(a,0)<0 ? buf_u64(a,0) : buf_u64(a,8);

/// Strictly compare one well-formed wire schema descriptor with its expected identity.
effect(mmap) fn gp1_dec_col(c:int,i:int,wire:int,cols:int)->int =
  buf_u64(c,0)<0 ? c :
  let sc=cols+24*i in let tag=rw_inb(c,wire) in
  buf_u64(c,0)<0 ? c :
  ((tag>=1 && tag<=4) || (tag>=9 && tag<=12))==false ? rw_err(c,-1) :
  tag!=buf_u64(sc,0)+8*buf_u64(sc,8) ? rw_err(c,-2) :
  let mx=rw_invar(c,wire) in buf_u64(c,0)<0 ? c :
  mx!=buf_u64(sc,16) ? rw_err(c,-2) : c;

/// Strict signed revision/count and exact ordered schema identity.
effect(mmap) fn gp1_dec_schema(c:int,wire:int,s:int)->int =
  buf_u64(c,0)<0 ? c :
  let rev=rw2_insigned(c,wire) in buf_u64(c,0)<0 ? c :
  rev==0 ? rw_err(c,-1) : rev!=buf_u64(s,16) ? rw_err(c,-2) :
  let cols=rw_invar(c,wire) in buf_u64(c,0)<0 ? c :
  cols==0 ? rw_err(c,-1) : cols>256 ? rw_err(c,-5) :
  cols!=buf_u64(s,8) ? rw_err(c,-2) :
  iterate(gp1_dec_col,cols,c,wire,buf_u64(s,0));

/// Commit one canonical rule only during the fully validated second pass.
effect(mmap) fn gp1_dec_store(c:int,i:int,kind:int,idx:int,v:int,n:int)->int =
  buf_u64(c,0)<0 || buf_u64(c,48)==0 ? c :
  let p=rp_rules(buf_u64(c,64))+32*i in
  let a=trow_put(p,0,kind) in let b=trow_put(a,8,idx) in
  let d=trow_put(b,16,v) in c+(trow_put(d,24,n)&0);

/// Read exact default bytes and preserve contiguous canonical stored offsets.
effect(mmap) fn gp1_dec_text(c:int,i:int,wire:int,typ:int,maxn:int)->int =
  let n=rw_invar(c,wire) in buf_u64(c,0)<0 ? c :
  n>maxn ? rw_err(c,-3) :
  let used=buf_u64(c,16) in n>65536-used ? rw_err(c,-5) :
  rw_range(c,n)==false ? rw_err(c,-1) :
  let pos=buf_u64(c,8) in
  let a=typ==4 ? rw_utf8(c,wire+pos,n) : c in
  buf_u64(a,0)<0 ? a :
  let cp=buf_u64(a,48)==0 || n==0 ? 0 :
    buf_copy(rp_defaults(buf_u64(a,64))+used,wire+pos,n) in
  let b=gp1_dec_store(a+(cp&0),i,2,0,used,n) in
  let d=trow_put(b,16,used+n) in rw_add(d,n);

/// Decode exact typed COPY, NULL or CONSTANT rule without implicit conversion.
effect(mmap) fn gp1_dec_rule(c:int,i:int,wire:int)->int =
  buf_u64(c,0)<0 ? c :
  let s=buf_u64(c,24) in let d=buf_u64(c,32) in
  let ds=buf_u64(d,0)+24*i in let typ=buf_u64(ds,0) in
  let kind=rw_inb(c,wire) in buf_u64(c,0)<0 ? c :
  kind==0 ?
    let idx=rw_invar(c,wire) in buf_u64(c,0)<0 ? c :
    idx>=buf_u64(s,8) ? rw_err(c,-3) :
    buf_u64(buf_u64(s,0)+24*idx,0)!=typ ? rw_err(c,-3) :
    gp1_dec_store(c,i,0,idx,0,0) :
  kind==1 ?
    (buf_u64(ds,8)!=1 ? rw_err(c,-3) : gp1_dec_store(c,i,1,0,0,0)) :
  kind!=2 ? rw_err(c,-1) :
  typ==1 ? (let v=rw2_insigned(c,wire) in gp1_dec_store(c,i,2,0,v,0)) :
  typ==2 ? (let v=rw_inb(c,wire) in v<0 ? c : v>1 ? rw_err(c,-3) :
    gp1_dec_store(c,i,2,0,v,0)) :
  gp1_dec_text(c,i,wire,typ,buf_u64(ds,16));

/// Full strict GSP1 grammar pass with exact exhaustion and owned default measure.
effect(mmap) fn gp1_dec_pass(c:int,s:int,d:int,wire:int,n:int,out:int)->int =
  let a=rw_init(c,s,d,n,out==0 ? 0 : 1) in let b=trow_put(a,64,out) in
  let h=rw_inb(b,wire) in let j=rw_inb(b,wire) in
  let k=rw_inb(b,wire) in let l=rw_inb(b,wire) in
  h!=71 || j!=83 || k!=80 || l!=49 ? rw_err(b,-1) :
  let e=gp1_dec_schema(b,wire,s) in let f=gp1_dec_schema(e,wire,d) in
  let g=iterate(gp1_dec_rule,buf_u64(d,8),f,wire) in
  buf_u64(g,0)<0 ? g : buf_u64(g,8)!=n ? rw_err(g,-1) : g;

/// Validate entire exact portable GSP1 input and measure reconstructed native plan.
effect(mmap) fn std_trow_projection_wire_decode_measure(c:int,wire:int,n:int,schemas:int)->int =
  c==0 || schemas==0 || n<0 || (n>0 && wire==0) ? -4 :
  n>73493 ? -5 :
  let s=buf_u64(schemas,0) in let d=buf_u64(schemas,8) in
  rp_schema_bounded(s)!=1 || rp_schema_bounded(d)!=1 ? -4 :
  let a=gp1_dec_pass(c,s,d,wire,n,0) in
  buf_u64(a,0)<0 ? buf_u64(a,0) :
  std_trow_projection_plan_bytes(buf_u64(s,8),buf_u64(d,8),buf_u64(a,16));

/// Publish already checked exact native v1 plan header and owned schema descriptors.
effect(mmap) fn gp1_plan_header(p:int,s:int,d:int,size:int,defaults:int)->int =
  let ns=buf_u64(s,8) in let nd=buf_u64(d,8) in
  let a=trow_put(p,0,1) in let b=trow_put(a,8,size) in
  let e=trow_put(b,16,ns) in let f=trow_put(e,24,nd) in
  let g=trow_put(f,32,buf_u64(s,16)) in let h=trow_put(g,40,buf_u64(d,16)) in
  let j=trow_put(h,48,defaults) in let k=trow_put(j,56,0) in
  let cp=buf_copy(k+64,buf_u64(s,0),24*ns) in
  p+(buf_copy(rp_dst(k)+(cp&0),buf_u64(d,0),24*nd)&0);

/// Atomically reconstruct exact owned native plan from strict GSP1 input.
effect(mmap) fn std_trow_projection_wire_decode(c:int,wire:int,n:int,schemas:int,out:int,cap:int)->int =
  c==0 || out==0 || cap<0 ? -4 :
  let size=std_trow_projection_wire_decode_measure(c,wire,n,schemas) in
  size<0 ? size : size>cap ? -4 :
  let s=buf_u64(schemas,0) in let d=buf_u64(schemas,8) in
  let bytes=size-64-24*buf_u64(s,8)-56*buf_u64(d,8) in
  let p=gp1_plan_header(out,s,d,size,bytes) in
  let a=gp1_dec_pass(c,s,d,wire,n,p) in
  buf_u64(a,0)<0 ? buf_u64(a,0) : size;


// Strict exact-frame incremental GSP1 plan cursor (opt-in, one-shot unchanged).
// No retained input chunk or full wire buffer. Caller supplies immutable exact
// source/destination schema specs, private native-plan staging and disjoint
// unpublished destination plan extent. Only private stage touched by init/feed;
// grammar/declared frame exact completion enters READY, NOT publication.
// Explicit seal revalidates full staged canonical plan/schema identity and then
// copies exactly its owned native plan bytes to destination. Staging/schema/
// geometry must remain immutable to caller through seal; seal is not a cryptographic
// authentication of caller-mutated private staging or crash/concurrent durability.
// Status0 active,1 exact READY (finish does not seal),2 committed,negative sticky.
// Valid feed returns accepted bytes, excludes first rejected octet; max4096.
// Semantic terminal mismatch/type/capacity rejects that varint terminal.
// Declared length insufficiency known at text length rejects its terminal.
// Grammar done before declared end or premature declared end fails at next
// absolute byte without accepting trailing data; incomplete UTF8 at exact
// field end accepts prior prefix and errors at next expected byte.
// -1 malformed/truncated/noncanonical/frame, -2 schema mismatch, -3 typed,
// -4 API/insufficient staging or destination capacity, -5 unsupported bound.
// Capacity checked at text length before field data; this earliest-error
// policy may precede later malformed input. No resync, no implicit next frame.
// Buffers32B [stage,stagecap,dst,dstcap]; spec64B copies exact schemas, buffers,
// declared bytes0..73493, absolute base; retained only stable geometry.
// Context288B incl varint48+value and UTF8 scalar cursor; separate seal416B scratch.
// Init rejection leaves context/stage/dst unchanged; empty declared frame is
// sticky malformed without touching either plan. No dst mutation on any reject.

/// Caller-owned private staging and destination geometry bytes.
fn std_trow_projection_stream_buffers_size()->int = 32;

/// Exact declared frame and immutable schema specification bytes.
fn std_trow_projection_stream_spec_size()->int = 64;

/// Persistent incremental plan parser including bounded varint/Unicode cursors.
fn std_trow_projection_stream_context_size()->int = 288;

/// Separate caller-owned exact plan validation scratch for explicit seal.
fn std_trow_projection_stream_seal_scratch_size()->int = 416;

/// Maximum input octets inspected/accepted per call.
fn std_trow_projection_stream_feed_quantum()->int = 4096;

/// Initialize caller-owned disjoint plan staging and destination geometry.
effect(mmap) fn std_trow_projection_stream_buffers_init(b:int,stage:int,scap:int,dst:int,dcap:int)->int =
  b==0 || stage==0 || dst==0 || stage==dst || scap<0 || dcap<0 ? -4 :
  let a=trow_put(b,0,stage) in let d=trow_put(a,8,scap) in
  let e=trow_put(d,16,dst) in trow_put(e,24,dcap)&0;

/// Validate complete schema/plan base geometry and both independent capacities.
effect(mmap) fn gps1_geometry(s:int,d:int,stage:int,scap:int,dst:int,dcap:int)->bool =
  stage==0 || dst==0 || stage==dst || rp_schema_bounded(s)!=1 || rp_schema_bounded(d)!=1 ? false :
  let n=std_trow_projection_plan_bytes(buf_u64(s,8),buf_u64(d,8),0) in
  n>0 && scap>=n && dcap>=n;

/// Validate exact declared frame extent and non-overflowing absolute coordinate.
fn gps1_frame_ok(n:int,base:int)->bool =
  n>=0 && n<=73493 && base>=0 && base<=9223372036854775807-n;

/// Snapshot immutable expected schemas, buffers and exact frame declaration.
effect(mmap) fn std_trow_projection_stream_spec_init(spec:int,schemas:int,buffers:int,n:int,base:int)->int =
  spec==0 || schemas==0 || buffers==0 || gps1_frame_ok(n,base)==false ? -4 :
  let s=buf_u64(schemas,0) in let d=buf_u64(schemas,8) in
  let stage=buf_u64(buffers,0) in let scap=buf_u64(buffers,8) in
  let dst=buf_u64(buffers,16) in let dcap=buf_u64(buffers,24) in
  gps1_geometry(s,d,stage,scap,dst,dcap)==false ? -4 :
  let a=trow_put(spec,0,s) in let b=trow_put(a,8,d) in
  let e=trow_put(b,16,stage) in let f=trow_put(e,24,scap) in
  let g=trow_put(f,32,dst) in let h=trow_put(g,40,dcap) in
  let i=trow_put(h,48,n) in trow_put(i,56,base)&0;

/// Initialize new exact-frame parser only after complete argument preflight.
effect(mmap) fn std_trow_projection_stream_init(c:int,capacity:int,spec:int)->int =
  c==0 || capacity<288 || spec==0 || c==spec ? -4 :
  let s=buf_u64(spec,0) in let d=buf_u64(spec,8) in
  let stage=buf_u64(spec,16) in let scap=buf_u64(spec,24) in
  let dst=buf_u64(spec,32) in let dcap=buf_u64(spec,40) in
  let n=buf_u64(spec,48) in let base=buf_u64(spec,56) in
  c==stage || c==dst || gps1_frame_ok(n,base)==false ||
    gps1_geometry(s,d,stage,scap,dst,dcap)==false ? -4 :
  let min=std_trow_projection_plan_bytes(buf_u64(s,8),buf_u64(d,8),0) in
  let a=trow_put(c,0,n==0 ? -1 : 0) in let b=trow_put(a,8,0) in
  let e=trow_put(b,16,s) in let f=trow_put(e,24,d) in
  let g=trow_put(f,32,stage) in let h=trow_put(g,40,scap) in
  let i=trow_put(h,48,dst) in let j=trow_put(i,56,dcap) in
  let k=trow_put(j,64,n) in let l=trow_put(k,72,base) in
  let m=trow_put(l,80,0) in let o=trow_put(m,88,n==0 ? base : -1) in
  let q=trow_put(o,96,0) in let r=trow_put(q,104,0) in
  let u=trow_put(r,112,0) in let v=trow_put(u,120,0) in
  let w=trow_put(v,128,min) in let z=trow_put(w,136,0) in
  n==0 ? z&0 :
  let st=gp1_plan_header(stage+(z&0),s,d,min,0) in st&0;

/// Sticky incremental plan lifecycle: active, exact ready, committed or failure.
effect(mmap) fn std_trow_projection_stream_status(c:int)->int = c==0 ? -4 : buf_u64(c,0);

/// Number of physically accepted bytes, excluding first rejected octet.
effect(mmap) fn std_trow_projection_stream_consumed(c:int)->int = c==0 ? -4 : buf_u64(c,80);

/// Exact absolute next unaccepted or expected input byte.
effect(mmap) fn std_trow_projection_stream_next_offset(c:int)->int =
  c==0 ? -4 : buf_u64(c,72)+buf_u64(c,80);

/// First sticky exact error coordinate, or -1 before error.
effect(mmap) fn std_trow_projection_stream_error_offset(c:int)->int = c==0 ? -4 : buf_u64(c,88);

/// Exact reconstructed plan extent exposed only at READY or COMMITTED.
effect(mmap) fn std_trow_projection_stream_plan_size(c:int)->int =
  c==0 ? -4 : buf_u64(c,0)==1 || buf_u64(c,0)==2 ? buf_u64(c,136) : 0;

/// Physically staged default bytes, not a publication claim.
effect(mmap) fn std_trow_projection_stream_default_bytes(c:int)->int = c==0 ? -4 : buf_u64(c,104);

/// Persist first sticky failure at exact coordinate.
effect(mmap) fn gps1_fail(c:int,err:int,off:int)->int =
  let a=trow_put(c,88,off) in trow_put(a,0,err);

/// Reject current octet without advancing the accepted position.
effect(mmap) fn gps1_reject(c:int,err:int)->int =
  gps1_fail(c,err,std_trow_projection_stream_next_offset(c))&0;

/// Start one independent canonical bounded varint phase.
effect(mmap) fn gps1_var_begin(c:int,phase:int,mode:int)->int =
  let a=trow_put(c,8,phase) in let rc=std_varint_cursor_init(a+144,48,mode,0) in a+(rc&0);

/// Current exact expected descriptor for source/destination grammar.
effect(mmap) fn gps1_col(c:int,s:int)->int =
  buf_u64(s,0)+24*buf_u64(c,96);

/// Validate exact schema tag before accepting it, including reserved tag domain.
effect(mmap) fn gps1_tag(c:int,b:int,s:int,phase:int)->int =
  let sc=gps1_col(c,s) in
  ((b>=1 && b<=4) || (b>=9 && b<=12))==false ? gps1_reject(c,-1) :
  b!=buf_u64(sc,0)+8*buf_u64(sc,8) ? gps1_reject(c,-2) :
  1+(gps1_var_begin(c,phase,0)&0);

/// Validate exact schema descriptor maximum and advance its ordered list.
effect(mmap) fn gps1_max(c:int,v:int,s:int,phase:int)->int =
  v!=buf_u64(gps1_col(c,s),16) ? gps1_reject(c,-2) :
  let i=buf_u64(c,96)+1 in let a=trow_put(c,96,i) in
  i!=buf_u64(s,8) ? 1+(trow_put(a,8,phase-1)&0) :
  phase==7 ? 1+(gps1_var_begin(a,8,3)&0) :
  let b=trow_put(a,96,0) in 1+(trow_put(b,8,12)&0);

/// Store one complete canonical mapping rule in unpublished caller staging.
effect(mmap) fn gps1_rule_store(c:int,kind:int,idx:int,v:int,n:int)->int =
  let p=rp_rules(buf_u64(c,32))+32*buf_u64(c,96) in
  let a=trow_put(p,0,kind) in let b=trow_put(a,8,idx) in
  let d=trow_put(b,16,v) in c+(trow_put(d,24,n)&0);

/// Advance destination rule index or mark grammar complete, not yet sealed.
effect(mmap) fn gps1_rule_next(c:int)->int =
  let i=buf_u64(c,96)+1 in let a=trow_put(c,96,i) in
  trow_put(a,8,i==buf_u64(buf_u64(c,24),8) ? 18 : 12);

/// Exact kind and destination-typed payload grammar.
effect(mmap) fn gps1_kind(c:int,kind:int)->int =
  let ds=gps1_col(c,buf_u64(c,24)) in let typ=buf_u64(ds,0) in
  kind==0 ? 1+(gps1_var_begin(c,13,0)&0) :
  kind==1 ?
    (buf_u64(ds,8)!=1 ? gps1_reject(c,-3) :
      1+(gps1_rule_next(gps1_rule_store(c,1,0,0,0))&0)) :
  kind!=2 ? gps1_reject(c,-1) :
  typ==1 ? 1+(gps1_var_begin(c,14,3)&0) :
  typ==2 ? 1+(trow_put(c,8,15)&0) : 1+(gps1_var_begin(c,16,0)&0);

/// Validate copy index and exact source/destination type, no implicit conversion.
effect(mmap) fn gps1_copy(c:int,idx:int)->int =
  let s=buf_u64(c,16) in let ds=gps1_col(c,buf_u64(c,24)) in
  idx>=buf_u64(s,8) ? gps1_reject(c,-3) :
  buf_u64(buf_u64(s,0)+24*idx,0)!=buf_u64(ds,0) ? gps1_reject(c,-3) :
  1+(gps1_rule_next(gps1_rule_store(c,0,idx,0,0))&0);

/// Validate declared constant extent against schema, aggregate, frame and both plan caps.
effect(mmap) fn gps1_text_len(c:int,n:int)->int =
  let ds=gps1_col(c,buf_u64(c,24)) in let typ=buf_u64(ds,0) in
  let used=buf_u64(c,104) in let min=buf_u64(c,128) in
  n>buf_u64(ds,16) ? gps1_reject(c,-3) :
  n>65536-used ? gps1_reject(c,-5) :
  n>buf_u64(c,64)-buf_u64(c,80)-1 ? gps1_reject(c,-1) :
  n>buf_u64(c,40)-min-used || n>buf_u64(c,56)-min-used ? gps1_reject(c,-4) :
  n==0 ? 1+(gps1_rule_next(gps1_rule_store(c,2,0,used,0))&0) :
  let a=trow_put(c,112,n) in let b=trow_put(a,120,used) in
  let ui=typ==4 ? std_utf8_stream_init(b+200) : 0 in
  1+(trow_put(b+(ui&0),8,17)&0);

/// Strict exact schema revision/count terminal policy.
effect(mmap) fn gps1_schema_var(c:int,phase:int,v:int,s:int)->int =
  phase==4 || phase==8 ?
    (v==0 ? gps1_reject(c,-1) : v!=buf_u64(s,16) ? gps1_reject(c,-2) :
      1+(gps1_var_begin(c,phase+1,0)&0)) :
  v==0 ? gps1_reject(c,-1) : v>256 ? gps1_reject(c,-5) :
  v!=buf_u64(s,8) ? gps1_reject(c,-2) :
  let a=trow_put(c,96,0) in 1+(trow_put(a,8,phase+1)&0);

/// Complete one canonical varint according to the explicit grammar phase.
effect(mmap) fn gps1_var_done(c:int,phase:int,v:int)->int =
  phase==4 || phase==5 ? gps1_schema_var(c,phase,v,buf_u64(c,16)) :
  phase==8 || phase==9 ? gps1_schema_var(c,phase,v,buf_u64(c,24)) :
  phase==7 ? gps1_max(c,v,buf_u64(c,16),7) :
  phase==11 ? gps1_max(c,v,buf_u64(c,24),11) :
  phase==13 ? gps1_copy(c,v) :
  phase==14 ? 1+(gps1_rule_next(gps1_rule_store(c,2,0,v,0))&0) :
  gps1_text_len(c,v);

/// Incremental canonical varint consumes one octet, never reparses prior chunks.
effect(mmap) fn gps1_var_octet(c:int,p:int,phase:int)->int =
  let got=std_varint_cursor_feed(c+144,p,1,c+192) in
  let st=std_varint_cursor_status(c+144+(got&0)) in
  got!=1 || st<0 ? gps1_reject(c,-1) :
  st==0 ? 1 : gps1_var_done(c,phase,buf_u64(c,192));

/// Accept one default byte into private staging with strict cross-cut UTF8.
effect(mmap) fn gps1_text_octet(c:int,p:int)->int =
  let typ=buf_u64(gps1_col(c,buf_u64(c,24)),0) in
  let got=typ==4 ? std_utf8_stream_feed(c+200,p,1,c+264,1) : 1 in
  got!=1 ? gps1_reject(c,-3) :
  let used=buf_u64(c,104) in let left=buf_u64(c,112)-1 in
  let w=buf_set_byte(buf_u64(c,32)+buf_u64(c,128),used,buf_byte(p,0)&255) in
  let a=trow_put(c+(w&0),104,used+1) in let b=trow_put(a,112,left) in
  left>0 ? 1 :
  let fin=typ==4 ? std_utf8_stream_finish(b+200) : 0 in
  fin!=0 ? 1+(gps1_fail(b,-3,std_trow_projection_stream_next_offset(b)+1)&0) :
  let start=buf_u64(b,120) in
  1+(gps1_rule_next(gps1_rule_store(b,2,0,start,used+1-start))&0);

/// One explicit grammar octet, including strict magic/tag/bool/kind phases.
effect(mmap) fn gps1_octet(c:int,p:int)->int =
  let phase=buf_u64(c,8) in
  phase<4 ?
    let b=buf_byte(p,0)&255 in let want=phase==0 ? 71 : phase==1 ? 83 : phase==2 ? 80 : 49 in
    b!=want ? gps1_reject(c,-1) :
    phase==3 ? 1+(gps1_var_begin(c,4,3)&0) : 1+(trow_put(c,8,phase+1)&0) :
  phase==6 ? gps1_tag(c,buf_byte(p,0)&255,buf_u64(c,16),7) :
  phase==10 ? gps1_tag(c,buf_byte(p,0)&255,buf_u64(c,24),11) :
  phase==12 ? gps1_kind(c,buf_byte(p,0)&255) :
  phase==15 ?
    let b=buf_byte(p,0)&255 in
    b>1 ? gps1_reject(c,-3) : 1+(gps1_rule_next(gps1_rule_store(c,2,0,b,0))&0) :
  phase==17 ? gps1_text_octet(c,p) : gps1_var_octet(c,p,phase);

/// Finalize exact stage plan metadata at complete declared frame; no destination writes.
effect(mmap) fn gps1_ready(c:int)->int =
  let size=buf_u64(c,128)+buf_u64(c,104) in let stage=buf_u64(c,32) in
  let a=trow_put(stage,8,size) in let b=trow_put(a,48,buf_u64(c,104)) in
  let d=trow_put(c+(b&0),136,size) in trow_put(d,0,1);

/// Enforce exact frame exhaustion after every accepted octet.
effect(mmap) fn gps1_boundary(c:int)->int =
  buf_u64(c,0)<0 ? c :
  let done=buf_u64(c,8)==18 in let end=buf_u64(c,80)==buf_u64(c,64) in
  done && end ? gps1_ready(c) :
  done || end ? gps1_fail(c,-1,std_trow_projection_stream_next_offset(c)) : c;

/// Bounded single accepted-octet progression with possible post-accept boundary error.
effect(mmap) fn gps1_step(accepted:int,i:int,c:int,p:int)->int =
  buf_u64(c,0)!=0 ? accepted :
  let got=gps1_octet(c,p+i) in
  got==0 ? accepted :
  let a=trow_put(c,80,buf_u64(c,80)+1) in accepted+1+(gps1_boundary(a)&0);

/// Consume at most declared remaining frame and 4096 bytes, never accept trailing input.
effect(mmap) fn std_trow_projection_stream_feed(c:int,p:int,n:int)->int =
  c==0 || n<0 || (n>0 && p==0) ? -4 :
  buf_u64(c,0)!=0 || n==0 ? 0 :
  let remain=buf_u64(c,64)-buf_u64(c,80) in let count=n<remain ? n : remain in
  let bound=count<4096 ? count : 4096 in iterate(gps1_step,bound,0,c,p);

/// Report physical EOF without implicitly sealing an exact READY plan.
effect(mmap) fn std_trow_projection_stream_finish(c:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st!=0 ? st :
  -1+(gps1_fail(c,-1,std_trow_projection_stream_next_offset(c))&0);

/// Explicit exact plan seal; whole staged identity/rules revalidated before one atomic copy.
effect(mmap) fn std_trow_projection_stream_seal(c:int,scratch:int)->int =
  c==0 || scratch==0 || c==scratch ? -4 :
  let st=buf_u64(c,0) in st==0 ? -4 : st!=1 ? st :
  let stage=buf_u64(c,32) in let dst=buf_u64(c,48) in let size=buf_u64(c,136) in
  scratch==stage || scratch==dst ? -4 :
  let rc=rp_plan_check(scratch,stage,size,buf_u64(c,16),buf_u64(c,24)) in
  rc<0 ? rc+(gps1_fail(c,rc,std_trow_projection_stream_next_offset(c))&0) :
  let cp=buf_copy(dst,stage,size) in 2+(trow_put(c+(cp&0),0,2)&0);

// GSR2 exact-frame incremental row cursor. Caller declares one frame length
// and absolute base, allowing trailing bytes from the next frame to remain
// unconsumed. Schema/staging/destination geometry is immutable and disjoint.
// 40-byte spec: schema, staging row spec, destination row spec, frame bytes,
// absolute base. 272-byte cursor: header/state plus 48-byte varint cursor,
// one word sink, 64-byte UTF8 scalar context and one 24-byte receipt.
// Stage cells/arena are scratch, stage publication flag is cleared at init.
// Destination cells/arena/meta are written only when complete canonical row
// grammar exactly reaches declared frame end; EOF or any error publishes none.
// Feed returns accepted bytes, excludes the offending byte, and processes at
// most 4096 per call. Sticky status 0 active, 1 committed, -1 malformed/frame,
// -2 schema mismatch, -3 invalid typed value/UTF8, -4 insufficient staging or
// output capacity. Invalid API geometry returns -4 without state mutation.
// Errors known from canonical terminal (mismatch/length/capacity) reject that
// terminal. EOF, incomplete UTF8 at field end, and early grammar completion
// report the next expected/first trailing absolute offset. Capacity is checked
// as soon as text length is known, before copying any bytes of that field;
// this earliest-failure policy can precede a later malformed-wire error.

/// Exact caller-owned stream specification and context sizes.
fn std_trow_wire_v2_stream_spec_size()->int = 40;
/// Caller-owned cursor plus embedded bounded varint/Unicode state.
fn std_trow_wire_v2_stream_context_size()->int = 272;
/// Maximum inspected bytes per feed; caller retries any unaccepted suffix.
fn std_trow_wire_v2_stream_feed_quantum()->int = 4096;

/// Validate schema and both disjoint row geometries before parsing or staging.
effect(mmap) fn rs2_spec_ok(s:int,stage:int,dst:int,n:int,base:int)->bool =
  n>=0 && base>=0 && base<=9223372036854775807-n &&
    stage!=dst && rw_schema_ok(s)==1 &&
    rw_row_ok(stage,buf_u64(s,8))==1 && rw_row_ok(dst,buf_u64(s,8))==1;

/// Initialize exact frame specification; no writes on invalid geometry.
effect(mmap) fn std_trow_wire_v2_stream_spec_init(spec:int,s:int,stage:int,dst:int,n:int,base:int)->int =
  spec==0 || rs2_spec_ok(s,stage,dst,n,base)==false ? -4 :
  let a=trow_put(spec,0,s) in let b=trow_put(a,8,stage) in let d=trow_put(b,16,dst) in
  let e=trow_put(d,24,n) in trow_put(e,32,base)&0;

/// Initialize/reset the frame cursor, retaining only stable geometry, not input chunks.
effect(mmap) fn std_trow_wire_v2_stream_init(c:int,capacity:int,spec:int)->int =
  c==0 || capacity<272 || spec==0 ? -4 :
  let s=buf_u64(spec,0) in let stage=buf_u64(spec,8) in let dst=buf_u64(spec,16) in
  let n=buf_u64(spec,24) in let base=buf_u64(spec,32) in
  rs2_spec_ok(s,stage,dst,n,base)==false ? -4 :
  let a=trow_put(c,0,n==0 ? -1 : 0) in let b=trow_put(a,8,0) in
  let d=trow_put(b,16,s) in let e=trow_put(d,24,stage) in let f=trow_put(e,32,dst) in
  let g=trow_put(f,40,n) in let h=trow_put(g,48,base) in let j=trow_put(h,56,0) in
  let k=trow_put(j,64,n==0 ? base : -1) in let l=trow_put(k,72,0) in let m=trow_put(l,80,0) in
  let q=trow_put(m,88,0) in let r=trow_put(q,96,0) in let u=trow_put(r,104,0) in
  let v=trow_put(u,112,0) in let z=trow_put(v,120,0) in
  let si=std_varint_cursor_init(z+128,48,0,0) in
  let ui=std_utf8_stream_init(z+184+(si&0)) in
  trow_put(buf_u64(stage,32)+(ui&0),24,0)&0;

/// Sticky frame status; committed rows are never republished on retry.
effect(mmap) fn std_trow_wire_v2_stream_status(c:int)->int = c==0 ? -4 : buf_u64(c,0);

/// Number of bytes accepted from this frame (excluding rejected octet).
effect(mmap) fn std_trow_wire_v2_stream_consumed(c:int)->int = c==0 ? -4 : buf_u64(c,56);

/// Absolute offset of next unaccepted or expected input.
effect(mmap) fn std_trow_wire_v2_stream_next_offset(c:int)->int =
  c==0 ? -4 : buf_u64(c,48)+buf_u64(c,56);

/// First sticky error offset, or -1 before error.
effect(mmap) fn std_trow_wire_v2_stream_error_offset(c:int)->int = c==0 ? -4 : buf_u64(c,64);

/// Current schema descriptor; only used while a field is active.
effect(mmap) fn rs2_col(c:int)->int =
  buf_u64(buf_u64(c,16),0)+buf_u64(c,72)*24;

/// Set sticky error at explicit absolute coordinate.
effect(mmap) fn rs2_fail(c:int,err:int,off:int)->int =
  let a=trow_put(c,64,off) in trow_put(a,0,err);

/// Reject this octet, without advancing outer accepted position.
effect(mmap) fn rs2_reject(c:int,err:int)->int =
  rs2_fail(c,err,std_trow_wire_v2_stream_next_offset(c))&0;

/// Begin a new bounded canonical varint phase. Inner offsets are relative;
/// the outer frame owns absolute offsets even near INT64_MAX.
effect(mmap) fn rs2_var_begin(c:int,phase:int,mode:int)->int =
  let a=trow_put(c,8,phase) in let rc=std_varint_cursor_init(a+128,48,mode,0) in a+(rc&0);

/// Advance field index or mark grammar complete (not yet published).
effect(mmap) fn rs2_next_col(c:int)->int =
  let i=buf_u64(c,72)+1 in let a=trow_put(c,72,i) in
  trow_put(a,8,i==buf_u64(buf_u64(a,16),8) ? 13 : 7);

/// Write one complete cell into unpublished caller staging only.
effect(mmap) fn rs2_stage_cell(c:int,typ:int,isnull:int,v:int,n:int)->int =
  let stage=buf_u64(c,24) in let cell=buf_u64(stage,0)+buf_u64(c,72)*32 in
  let a=trow_put(cell,0,typ) in let b=trow_put(a,8,isnull) in
  let d=trow_put(b,16,v) in let e=trow_put(d,24,n) in c+(e&0);

/// Validate a field tag exactly against immutable type/nullability.
effect(mmap) fn rs2_tag(c:int,b:int)->int =
  let sc=rs2_col(c) in let typ=buf_u64(sc,0) in let nul=buf_u64(sc,8) in let tag=typ+8*nul in
  b!=tag && b!=tag+16 ? rs2_reject(c,-2) :
  b==tag+16 && nul==0 ? rs2_reject(c,-3) :
  let a=trow_put(c,96,b==tag+16 ? 1 : 0) in 1+(rs2_var_begin(a,8,0)&0);

/// Validate exact max descriptor and choose the field payload grammar.
effect(mmap) fn rs2_max(c:int,v:int)->int =
  let sc=rs2_col(c) in let typ=buf_u64(sc,0) in
  v!=buf_u64(sc,16) ? rs2_reject(c,-2) :
  buf_u64(c,96)==1 ? 1+(rs2_next_col(rs2_stage_cell(c,typ,1,0,0))&0) :
  typ==1 ? 1+(rs2_var_begin(c,9,3)&0) :
  typ==2 ? 1+(trow_put(c,8,10)&0) : 1+(rs2_var_begin(c,11,0)&0);

/// Validate text length against schema, exact remaining frame, and both arenas.
effect(mmap) fn rs2_text_len(c:int,n:int)->int =
  let sc=rs2_col(c) in let typ=buf_u64(sc,0) in let used=buf_u64(c,88) in
  let stage=buf_u64(c,24) in let dst=buf_u64(c,32) in
  n>buf_u64(sc,16) ? rs2_reject(c,-3) :
  n>buf_u64(c,40)-buf_u64(c,56)-1 ? rs2_reject(c,-1) :
  n>buf_u64(stage,24)-used || n>buf_u64(dst,24)-used ? rs2_reject(c,-4) :
  n==0 ? 1+(rs2_next_col(rs2_stage_cell(c,typ,0,used,0))&0) :
  let a=trow_put(c,104,n) in let b=trow_put(a,112,used) in
  let ui=typ==4 ? std_utf8_stream_init(b+184) : 0 in
  1+(trow_put(b+(ui&0),8,12)&0);

/// Handle a completed canonical varint according to its schema-bound phase.
effect(mmap) fn rs2_var_done(c:int,phase:int,v:int)->int =
  phase==4 ? (v!=buf_u64(buf_u64(c,16),16) ? rs2_reject(c,-2) : 1+(rs2_var_begin(c,5,0)&0)) :
  phase==5 ? 1+(rs2_var_begin(trow_put(c,80,v),6,0)&0) :
  phase==6 ? (v!=buf_u64(buf_u64(c,16),8) ? rs2_reject(c,-2) : 1+(trow_put(c,8,7)&0)) :
  phase==8 ? rs2_max(c,v) :
  phase==9 ? 1+(rs2_next_col(rs2_stage_cell(c,1,0,v,0))&0) :
  rs2_text_len(c,v);

/// Consume exactly one canonical varint octet without reparsing prior chunks.
effect(mmap) fn rs2_var_octet(c:int,p:int,phase:int)->int =
  let got=std_varint_cursor_feed(c+128,p,1,c+176) in
  let st=std_varint_cursor_status(c+128+(got&0)) in
  got!=1 || st<0 ? rs2_reject(c,-1) :
  st==0 ? 1 : rs2_var_done(c,phase,buf_u64(c,176));

/// Accept one text byte into unpublished arena; UTF8 validates across arbitrary cuts.
effect(mmap) fn rs2_text_octet(c:int,p:int)->int =
  let typ=buf_u64(rs2_col(c),0) in
  let got=typ==4 ? std_utf8_stream_feed(c+184,p,1,c+248,1) : 1 in
  got!=1 ? rs2_reject(c,-3) :
  let used=buf_u64(c,88) in let left=buf_u64(c,104)-1 in
  let w=buf_set_byte(buf_u64(buf_u64(c,24),16),used,buf_byte(p,0)&255) in
  let a=trow_put(c+(w&0),88,used+1) in let b=trow_put(a,104,left) in
  left>0 ? 1 :
  let fin=typ==4 ? std_utf8_stream_finish(b+184) : 0 in
  fin!=0 ? 1+(rs2_fail(b,-3,std_trow_wire_v2_stream_next_offset(b)+1)&0) :
  let start=buf_u64(b,112) in
  1+(rs2_next_col(rs2_stage_cell(b,typ,0,start,used+1-start))&0);

/// Handle magic, tag, scalar and variable-length payload phases explicitly.
effect(mmap) fn rs2_octet(c:int,p:int)->int =
  let phase=buf_u64(c,8) in
  phase<4 ?
    let b=buf_byte(p,0)&255 in let want=phase==0 ? 71 : phase==1 ? 83 : phase==2 ? 82 : 50 in
    b!=want ? rs2_reject(c,-1) :
    phase==3 ? 1+(rs2_var_begin(c,4,3)&0) : 1+(trow_put(c,8,phase+1)&0) :
  phase==7 ? rs2_tag(c,buf_byte(p,0)&255) :
  phase==10 ?
    let b=buf_byte(p,0)&255 in
    b>1 ? rs2_reject(c,-3) : 1+(rs2_next_col(rs2_stage_cell(c,2,0,b,0))&0) :
  phase==12 ? rs2_text_octet(c,p) :
  rs2_var_octet(c,p,phase);

/// Publish complete validated staging to exclusive destination, then mark status committed.
effect(mmap) fn rs2_commit(c:int)->int =
  let s=buf_u64(c,16) in let stage=buf_u64(c,24) in let dst=buf_u64(c,32) in
  let cols=buf_u64(s,8) in let used=buf_u64(c,88) in
  let a=buf_copy(buf_u64(dst,0),buf_u64(stage,0),cols*32) in
  let b=used==0 ? 0 : buf_copy(buf_u64(dst,16)+(a&0),buf_u64(stage,16),used) in
  let meta=buf_u64(dst,32)+(b&0)+(a&0) in let d=trow_put(meta,0,buf_u64(c,80)) in
  let e=trow_put(d,8,cols) in let f=trow_put(e,16,used) in let g=trow_put(f,24,1) in
  trow_put(c+(g&0),0,1);

/// Check exact declared frame end after each accepted octet.
effect(mmap) fn rs2_boundary(c:int)->int =
  buf_u64(c,0)<0 ? c :
  let done=buf_u64(c,8)==13 in let end=buf_u64(c,56)==buf_u64(c,40) in
  done && end ? rs2_commit(c) :
  done || end ? rs2_fail(c,-1,std_trow_wire_v2_stream_next_offset(c)) : c;

/// One bounded accepted-byte step. A boundary EOF error may follow acceptance.
effect(mmap) fn rs2_step(accepted:int,i:int,c:int,p:int)->int =
  buf_u64(c,0)!=0 ? accepted :
  let got=rs2_octet(c,p+i) in
  got==0 ? accepted :
  let a=trow_put(c,56,buf_u64(c,56)+1) in accepted+1+(rs2_boundary(a)&0);

/// Consume up to the exact frame remainder and bounded work quantum; no hidden input retention.
effect(mmap) fn std_trow_wire_v2_stream_feed(c:int,p:int,n:int)->int =
  c==0 || n<0 || (n>0 && p==0) ? -4 :
  buf_u64(c,0)!=0 || n==0 ? 0 :
  let remain=buf_u64(c,40)-buf_u64(c,56) in let count=n<remain ? n : remain in
  let bound=count<4096 ? count : 4096 in iterate(rs2_step,bound,0,c,p);

/// Finish at physical EOF; uncommitted partial frame fails at next expected absolute byte.
effect(mmap) fn std_trow_wire_v2_stream_finish(c:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st!=0 ? st :
  -1+(rs2_fail(c,-1,std_trow_wire_v2_stream_next_offset(c))&0);

// GSR2 bounded incremental encoder over a validated immutable typed row.
// 112-byte caller-owned phase cursor; init uses separate 352-byte caller
// measure scratch to validate the entire source before any wire emission.
// Invalid source/geometry leaves cursor unchanged (measure scratch may change).
// Schema/row/cell/arena/meta and cursor/scratch/output extents are disjoint;
// source remains immutable through completion/reset. No output pointer retained.
// feed emits canonical prefix bytes, arbitrary byte capacity incl 0/1, at most
// 4096 per call. Varints and text spans may split at any byte; concatenate
// exactly the returned bytes in order. This is NOT transactional whole-row
// output: caller stages emitted bytes separately if atomic external publication
// is required. Finish before complete abandons the partial frame (-1); no rollback.
// Status 0 active,1 completed,-1 abandoned,-5 invariant mismatch. Invalid API
// feed -4 does not mutate cursor/output; valid feed resets last_written.

/// Exact persistent phase cursor storage (separate measure scratch is 352 bytes).
fn std_trow_wire_v2_stream_encode_context_size()->int = 112;
/// Maximum emitted bytes per call; retry with successive output buffers.
fn std_trow_wire_v2_stream_encode_feed_quantum()->int = 4096;

/// Start one nonempty canonical segment: kind 0 magic,1 byte,2 varint,3 raw span.
effect(mmap) fn rs2e_segment(c:int,phase:int,kind:int,value:int,width:int)->int =
  let a=trow_put(c,48,phase) in let b=trow_put(a,64,kind) in
  let d=trow_put(b,72,value) in let e=trow_put(d,80,width) in trow_put(e,88,0);

/// Cache a canonical unsigned-carrier varint, including signed ZigZag carrier bits.
effect(mmap) fn rs2e_var(c:int,phase:int,bits:int)->int =
  rs2e_segment(c,phase,2,bits,std_uleb128_u64_bits_len(bits));

/// Full immutable-source preflight before initializing persistent emission state.
effect(mmap) fn std_trow_wire_v2_stream_encode_init(c:int,capacity:int,s:int,r:int,base:int,scratch:int)->int =
  c==0 || capacity<112 || scratch==0 || c==scratch || base<0 ? -4 :
  let n=std_trow_wire_v2_measure(scratch,s,r) in
  n<0 ? n : base>9223372036854775807-n ? -4 :
  let a=trow_put(c,0,0) in let b=trow_put(a,8,s) in let d=trow_put(b,16,r) in
  let e=trow_put(d,24,base) in let f=trow_put(e,32,n) in let g=trow_put(f,40,0) in
  let h=trow_put(g,56,0) in let j=trow_put(h,96,0) in let k=trow_put(j,104,-1) in
  rs2e_segment(k,0,0,0,4)&0;

/// Sticky lifecycle state.
effect(mmap) fn std_trow_wire_v2_stream_encode_status(c:int)->int = c==0 ? -4 : buf_u64(c,0);

/// Exact total canonical wire bytes, measured before emission.
effect(mmap) fn std_trow_wire_v2_stream_encode_total(c:int)->int = c==0 ? -4 : buf_u64(c,32);

/// Total published prefix bytes.
effect(mmap) fn std_trow_wire_v2_stream_encode_written(c:int)->int = c==0 ? -4 : buf_u64(c,40);

/// Number of bytes produced on the most recent valid feed.
effect(mmap) fn std_trow_wire_v2_stream_encode_last_written(c:int)->int = c==0 ? -4 : buf_u64(c,96);

/// Remaining canonical bytes (also retained if caller abandons partial frame).
effect(mmap) fn std_trow_wire_v2_stream_encode_remaining(c:int)->int =
  c==0 ? -4 : buf_u64(c,32)-buf_u64(c,40);

/// Absolute next output position.
effect(mmap) fn std_trow_wire_v2_stream_encode_next_offset(c:int)->int =
  c==0 ? -4 : buf_u64(c,24)+buf_u64(c,40);

/// Sticky abandonment/invariant coordinate, or -1.
effect(mmap) fn std_trow_wire_v2_stream_encode_error_offset(c:int)->int = c==0 ? -4 : buf_u64(c,104);

/// Current immutable schema descriptor and source cell geometry.
effect(mmap) fn rs2e_col(c:int)->int =
  buf_u64(buf_u64(c,8),0)+buf_u64(c,56)*24;

/// Current immutable typed cell pointer.
effect(mmap) fn rs2e_cell(c:int)->int =
  buf_u64(buf_u64(c,16),0)+buf_u64(c,56)*32;

/// Begin a field's canonical schema tag from prevalidated type/nullability.
effect(mmap) fn rs2e_tag(c:int)->int =
  let sc=rs2e_col(c) in let cell=rs2e_cell(c) in
  rs2e_segment(c,4,1,buf_u64(sc,0)+8*buf_u64(sc,8)+16*buf_u64(cell,8),1);

/// Move to the next field, or mark the complete canonical grammar.
effect(mmap) fn rs2e_next_col(c:int)->int =
  let index=buf_u64(c,56)+1 in let a=trow_put(c,56,index) in
  index==buf_u64(buf_u64(a,8),8) ? trow_put(a,0,1) : rs2e_tag(a);

/// Begin non-null payload, or skip payload for canonical null.
effect(mmap) fn rs2e_payload(c:int)->int =
  let cell=rs2e_cell(c) in let typ=buf_u64(cell,0) in let v=buf_u64(cell,16) in
  buf_u64(cell,8)==1 ? rs2e_next_col(c) :
  typ==1 ? rs2e_var(c,6,std_zigzag_i64_encode_bits_v2(v)) :
  typ==2 ? rs2e_segment(c,6,1,v,1) : rs2e_var(c,6,buf_u64(cell,24));

/// After scalar or text-length segment, emit a raw text span if nonempty.
effect(mmap) fn rs2e_after_payload(c:int)->int =
  let cell=rs2e_cell(c) in let typ=buf_u64(cell,0) in let n=buf_u64(cell,24) in
  typ<=2 || n==0 ? rs2e_next_col(c) :
  rs2e_segment(c,7,3,buf_u64(buf_u64(c,16),16)+buf_u64(cell,16),n);

/// Advance from a complete segment without rescanning earlier fields.
effect(mmap) fn rs2e_advance(c:int)->int =
  let phase=buf_u64(c,48) in let s=buf_u64(c,8) in let r=buf_u64(c,16) in
  phase==0 ? rs2e_var(c,1,std_zigzag_i64_encode_bits_v2(buf_u64(s,16))) :
  phase==1 ? rs2e_var(c,2,buf_u64(buf_u64(r,32),0)) :
  phase==2 ? rs2e_var(c,3,buf_u64(s,8)) :
  phase==3 ? rs2e_tag(c) :
  phase==4 ? rs2e_var(c,5,buf_u64(rs2e_col(c),16)) :
  phase==5 ? rs2e_payload(c) :
  phase==6 ? rs2e_after_payload(c) : rs2e_next_col(c);

/// Exact next octet of the currently cached canonical segment.
effect(mmap) fn rs2e_octet(c:int)->int =
  let kind=buf_u64(c,64) in let value=buf_u64(c,72) in let pos=buf_u64(c,88) in
  kind==0 ? (pos==0 ? 71 : pos==1 ? 83 : pos==2 ? 82 : 50) :
  kind==1 ? value :
  kind==2 ? std_uleb128_u64_bits_byte(value,pos) : buf_byte(value,pos)&255;

/// Persist first emission error at the exact next output coordinate.
effect(mmap) fn rs2e_fail(c:int,status:int)->int =
  let a=trow_put(c,104,std_trow_wire_v2_stream_encode_next_offset(c)) in trow_put(a,0,status);

/// Verify exact measured completion coincides with grammar completion.
effect(mmap) fn rs2e_boundary(c:int)->int =
  let done=buf_u64(c,0)==1 in let end=buf_u64(c,40)==buf_u64(c,32) in
  done==end ? c : rs2e_fail(c,-5);

/// Emit one byte, advance cached segment and whole-frame counters exactly once.
effect(mmap) fn rs2e_step(written:int,i:int,c:int,out:int)->int =
  buf_u64(c,0)!=0 ? written :
  let b=rs2e_octet(c) in let w=buf_set_byte(out,i,b) in
  let pos=buf_u64(c,88)+1 in let a=trow_put(c+(w&0),88,pos) in
  let d=trow_put(a,40,buf_u64(a,40)+1) in
  let e=pos==buf_u64(d,80) ? rs2e_advance(d) : d in
  written+1+(rs2e_boundary(e)&0);

/// Emit a bounded contiguous raw span in one copy; no per-byte phase dispatch.
/// The immutable source range was completely validated during initialization.
effect(mmap) fn rs2e_span(c:int,out:int,budget:int)->int =
  let pos=buf_u64(c,88) in let remain=buf_u64(c,80)-pos in
  let n=budget<remain ? budget : remain in
  let cp=buf_copy(out,buf_u64(c,72)+pos,n) in
  let a=trow_put(c+(cp&0),88,pos+n) in let d=trow_put(a,40,buf_u64(a,40)+n) in
  let e=pos+n==buf_u64(d,80) ? rs2e_advance(d) : d in
  n+(rs2e_boundary(e)&0);

/// Emit a scalar lane or whole contiguous span within the remaining call budget.
effect(mmap) fn rs2e_run_step(written:int,i:int,c:int,out:int,budget:int)->int =
  buf_u64(c,0)!=0 || written>=budget ? written :
  buf_u64(c,64)==3 ? written+rs2e_span(c,out+written,budget-written) :
  rs2e_step(written,written,c,out);

/// Emit up to arbitrary byte capacity, exact remaining wire and bounded work quantum.
effect(mmap) fn std_trow_wire_v2_stream_encode_feed(c:int,out:int,capacity:int)->int =
  c==0 || capacity<0 || (capacity>0 && out==0) ? -4 :
  let a=trow_put(c,96,0) in
  buf_u64(a,0)!=0 || capacity==0 ? 0 :
  let remain=buf_u64(a,32)-buf_u64(a,40) in let n=capacity<remain ? capacity : remain in
  let bound=n<4096 ? n : 4096 in
  let prefix=buf_u64(a,64)==3 ? rs2e_span(a,out,bound) : 0 in
  let got=prefix==bound ? prefix :
    iterate(rs2e_run_step,bound-prefix,prefix,a+(prefix&0),out,bound) in
  got+(trow_put(a,96,got)&0);

/// Finish explicitly; abandoning an incomplete prefix is sticky and does not roll back bytes.
effect(mmap) fn std_trow_wire_v2_stream_encode_finish(c:int)->int =
  c==0 ? -4 :
  let status=buf_u64(c,0) in status!=0 ? status : -1+(rs2e_fail(c,-1)&0);

// GSR2 stream decoder bulk feed, opt-in exact ABI-compatible fast path.
// Uses the SAME 272-byte context, init/status/finish and transactional staging.
// Old bytewise feed remains unchanged; callers may mix both feed methods.
// Opaque spans copy whole bounded chunks. UTF8 validates a leading ASCII
// word prefix and packs pending scalar state in a loop accumulator for the
// remainder, reusing canonical lead/tail/scalar predicates. No receipts are
// needed for field validation. Only the accepted prefix is staged in bulk.
// Earliest rejected byte, field-boundary incomplete scalar, frame length,
// capacity and destination publication semantics remain exactly identical.

/// Pack pending UTF8 scalar state (remaining,width,lead,partial scalar), no heap.
fn rs2u_pack(rem:int,width:int,lead:int,cp:int)->int =
  rem+4*width+32*lead+8192*cp;

/// Validate one UTF8 octet in packed state; negative result encodes rejected index+1.
effect(mmap) fn rs2u_step(state:int,i:int,p:int)->int =
  state<0 ? state :
  let b=buf_byte(p,i)&255 in let rem=state&3 in
  rem==0 ?
    let width=std_utf8_seq_len(b) in
    width==0 ? 0-i-1 : width==1 ? 0 :
    let base=width==2 ? 192 : width==3 ? 224 : 240 in
    rs2u_pack(width-1,width,b,b-base) :
  let width=(state>>2)&7 in let lead=(state>>5)&255 in let cp=state>>13 in
  std_cc_is_cont_byte(b)==0 || (rem==width-1 && std_utf8_first_tail_ok(lead,b)==0) ? 0-i-1 :
  let next=cp*64+b-128 in
  rem==1 ? (std_utf8_not_overlong(width,next)==0 ? 0-i-1 : 0) :
  rs2u_pack(rem-1,width,lead,next);

/// Count an initial sequence of complete eight-ASCII-byte words, with bounded reads.
effect(mmap) fn rs2u_ascii_word(words:int,i:int,p:int)->int =
  words!=i ? words :
  (buf_u64(p,i*8)&(-9187201950435737472))==0 ? words+1 : words;

/// Validate a bounded UTF8 chunk and update the same embedded scalar state.
/// The exact accepted prefix is returned; invalid byte is excluded. Successful
/// pending state remains compatible with the public bytewise scalar feed.
effect(mmap) fn rs2u_validate(u:int,p:int,n:int)->int =
  let rem=buf_u64(u,16) in
  let state=rem==0 ? 0 : rs2u_pack(rem,buf_u64(u,32),buf_u64(u,40),buf_u64(u,24)) in
  let prefix=rem==0 ? 8*iterate(rs2u_ascii_word,n/8,0,p) : 0 in
  let result=iterate(rs2u_step,n-prefix,state,p+prefix) in
  let accepted=result<0 ? prefix-result-1 : n in
  let a=trow_put(u,8,buf_u64(u,8)+accepted) in let b=trow_put(a,48,0) in
  let d=trow_put(b,56,accepted) in
  result<0 ? accepted+(trow_put(d,0,-1)&0) :
  let e=trow_put(d,16,result&3) in let f=trow_put(e,24,result>>13) in
  let g=trow_put(f,32,(result>>2)&7) in let h=trow_put(g,40,(result>>5)&255) in
  accepted+(h&0);

/// Accept a bounded text span into unpublished staging, copying only validated bytes.
/// Outer absolute position advances before a field-boundary EOF or rejected-byte error.
effect(mmap) fn rs2b_span(c:int,p:int,budget:int)->int =
  let typ=buf_u64(rs2_col(c),0) in let left=buf_u64(c,104) in
  let used=buf_u64(c,88) in let take=budget<left ? budget : left in
  let got=typ==4 ? rs2u_validate(c+184,p,take) : take in
  let cp=got==0 ? 0 : buf_copy(buf_u64(buf_u64(c,24),16)+used,p,got) in
  let a=trow_put(c+(cp&0),88,used+got) in let b=trow_put(a,104,left-got) in
  let d=trow_put(b,56,buf_u64(b,56)+got) in
  got<take ? got+(rs2_fail(d,-3,std_trow_wire_v2_stream_next_offset(d))&0) :
  got<left ? got+(rs2_boundary(d)&0) :
  let fin=typ==4 ? std_utf8_stream_finish(d+184) : 0 in
  fin!=0 ? got+(rs2_fail(d,-3,std_trow_wire_v2_stream_next_offset(d))&0) :
  let start=buf_u64(d,112) in
  let next=rs2_next_col(rs2_stage_cell(d,typ,0,start,used+got-start)) in
  got+(rs2_boundary(next)&0);

/// Dispatch at current unconsumed offset; reuse immutable per-octet header/varint grammar.
effect(mmap) fn rs2b_step(accepted:int,i:int,c:int,p:int,budget:int)->int =
  buf_u64(c,0)!=0 || accepted>=budget ? accepted :
  buf_u64(c,8)==12 ? accepted+rs2b_span(c,p+accepted,budget-accepted) :
  rs2_step(accepted,accepted,c,p);

/// Bulk-compatible feed: same geometry, exact accepted delta, status, 4096-byte quantum.
/// Starting within a text span avoids per-byte outer scheduling entirely.
effect(mmap) fn std_trow_wire_v2_stream_feed_bulk(c:int,p:int,n:int)->int =
  c==0 || n<0 || (n>0 && p==0) ? -4 :
  buf_u64(c,0)!=0 || n==0 ? 0 :
  let remain=buf_u64(c,40)-buf_u64(c,56) in let count=n<remain ? n : remain in
  let bound=count<4096 ? count : 4096 in
  let prefix=buf_u64(c,8)==12 ? rs2b_span(c,p,bound) : 0 in
  prefix==bound || buf_u64(c,0)!=0 ? prefix :
  iterate(rs2b_step,bound-prefix,prefix,c+(prefix&0),p,bound);

// Canonical framed GSR2 row sequence: positive minimal u63 body length,
// followed by exactly that many canonical GSR2 bytes, repeated in arrival order.
// Standalone GSR2 unchanged; no resynchronization, unknown version or skipping.
// One-shot framed encoder validates full source/capacity before writing prefix.
// Incremental decoder uses caller-owned stage and one publication slot;
// ready status1 is backpressure until explicit ack. Acknowledgement does not
// erase prior destination; no next-row partial writes. Prior committed row
// remains unchanged on any later malformed/truncated/capacity failure.
// Status 0 active,1 row ready,2 clean EOF,-1 malformed/truncated/zero length,
// -2 schema mismatch,-3 typed invalid,-4 configured frame/arena capacity,
// -5 absolute coordinate overflow. Invalid API geometry returns -4 without mutation.
// Feed returns accepted bytes (excludes rejected octet), at most4096 per call,
// never reads another frame while row is ready. Finish ready returns1; ack then
// finish at clean boundary returns2. Errors sticky until explicit reinit.
// Spec40B: schema,stage,dst,max positive frame length,absolute base.
// Context480B includes length cursor48B, embedded body spec40B/cursor272B.
// Method0 bytewise GSR2, method1 bulk GSR2, same exact framing semantics.

/// Measure canonical positive-length prefix plus validated GSR2 body.
effect(mmap) fn std_trow_wire_v2_framed_measure(c:int,s:int,r:int)->int =
  let body=std_trow_wire_v2_measure(c,s,r) in
  body<0 ? body :
  let width=std_uleb128_u63_len(body) in
  body==0 || width==0 || body>9223372036854775807-width ? -5 : body+width;

/// Encode a complete framed row only after full immutable-source preflight and capacity check.
effect(mmap) fn std_trow_wire_v2_framed_encode(c:int,s:int,r:int,out:int,cap:int)->int =
  c==0 || out==0 || cap<0 ? -4 :
  let body=std_trow_wire_v2_measure(c,s,r) in body<0 ? body :
  let width=std_uleb128_u63_len(body) in
  body==0 || width==0 || body>9223372036854775807-width ? -5 :
  let total=body+width in total>cap ? -4 :
  let h=std_uleb128_u63_encode(out,width,body) in
  h!=width ? -5 :
  let b=rw2_enc_pass(c,s,r,out+width,body,1) in
  buf_u64(b,0)<0 ? buf_u64(b,0) : buf_u64(b,8)!=body ? -5 : total;

/// Caller-owned framing spec and incremental decoder sizes.
fn std_trow_wire_v2_framed_spec_size()->int = 40;
/// Context including bounded length/body cursors, no hidden heap.
fn std_trow_wire_v2_framed_context_size()->int = 480;
/// Maximum accepted/inspected bytes per feed.
fn std_trow_wire_v2_framed_feed_quantum()->int = 4096;

/// Validate and store fixed schema/staging/destination geometry and frame limit.
effect(mmap) fn std_trow_wire_v2_framed_spec_init(spec:int,s:int,stage:int,dst:int,max_frame:int,base:int)->int =
  spec==0 || max_frame<=0 || rs2_spec_ok(s,stage,dst,0,base)==false ? -4 :
  let a=trow_put(spec,0,s) in let b=trow_put(a,8,stage) in let d=trow_put(b,16,dst) in
  let e=trow_put(d,24,max_frame) in trow_put(e,32,base)&0;

/// Initialize/reset stream, retaining only immutable row geometry, not input buffers.
effect(mmap) fn std_trow_wire_v2_framed_init(c:int,capacity:int,spec:int,method:int)->int =
  c==0 || capacity<480 || spec==0 || (method!=0 && method!=1) ? -4 :
  let s=buf_u64(spec,0) in let stage=buf_u64(spec,8) in let dst=buf_u64(spec,16) in
  let max_frame=buf_u64(spec,24) in let base=buf_u64(spec,32) in
  max_frame<=0 || rs2_spec_ok(s,stage,dst,0,base)==false ? -4 :
  let a=trow_put(c,0,0) in let b=trow_put(a,8,s) in let d=trow_put(b,16,stage) in
  let e=trow_put(d,24,dst) in let f=trow_put(e,32,max_frame) in let g=trow_put(f,40,base) in
  let h=trow_put(g,48,base) in let j=trow_put(h,56,-1) in let k=trow_put(j,64,0) in
  let l=trow_put(k,72,0) in let m=trow_put(l,80,base) in let q=trow_put(m,88,-1) in
  let r=trow_put(q,96,0) in let z=trow_put(r,104,method) in
  std_varint_cursor_init(z+112,48,0,0);

/// Sticky sequence status, including row-ready publication backpressure.
effect(mmap) fn std_trow_wire_v2_framed_status(c:int)->int = c==0 ? -4 : buf_u64(c,0);
/// Total accepted prefix/body bytes in this sequence.
effect(mmap) fn std_trow_wire_v2_framed_consumed(c:int)->int =
  c==0 ? -4 : buf_u64(c,48)-buf_u64(c,40);
/// Absolute next unaccepted byte.
effect(mmap) fn std_trow_wire_v2_framed_next_offset(c:int)->int = c==0 ? -4 : buf_u64(c,48);
/// Earliest sticky error absolute offset, or -1.
effect(mmap) fn std_trow_wire_v2_framed_error_offset(c:int)->int = c==0 ? -4 : buf_u64(c,56);
/// Number of whole rows published so far (ack does not alter it).
effect(mmap) fn std_trow_wire_v2_framed_published(c:int)->int = c==0 ? -4 : buf_u64(c,64);
/// Absolute start of current/ready frame length prefix.
effect(mmap) fn std_trow_wire_v2_framed_frame_offset(c:int)->int = c==0 ? -4 : buf_u64(c,80);
/// Absolute body start once a valid positive length was accepted; otherwise -1.
effect(mmap) fn std_trow_wire_v2_framed_body_offset(c:int)->int = c==0 ? -4 : buf_u64(c,88);
/// Declared body length of active/ready frame, zero before valid length.
effect(mmap) fn std_trow_wire_v2_framed_body_length(c:int)->int = c==0 ? -4 : buf_u64(c,96);
/// Body accepted bytes, including exact prior frame while outstanding.
effect(mmap) fn std_trow_wire_v2_framed_body_consumed(c:int)->int =
  c==0 ? -4 : buf_u64(c,72)==0 ? 0 : std_trow_wire_v2_stream_consumed(c+208);

/// Persist first sequence error at exact absolute coordinate.
effect(mmap) fn fr2_fail(c:int,err:int,off:int)->int =
  let a=trow_put(c,56,off) in trow_put(a,0,err);

/// Initialize the exact body cursor after a canonical length terminal,
/// before changing accepted outer offset; all stage/dst geometry remains fixed.
effect(mmap) fn fr2_body_begin(c:int,length:int)->int =
  let next=buf_u64(c,48) in
  length<=0 ? fr2_fail(c,-1,next)&0 :
  length>buf_u64(c,32) ? fr2_fail(c,-4,next)&0 :
  length>9223372036854775807-next-1 ? fr2_fail(c,-5,next)&0 :
  let base=next+1 in
  let sp=std_trow_wire_v2_stream_spec_init(c+168,buf_u64(c,8),buf_u64(c,16),buf_u64(c,24),length,base) in
  sp!=0 ? fr2_fail(c,-4,next)&0 :
  let rc=std_trow_wire_v2_stream_init(c+208,272,c+168) in
  rc!=0 ? fr2_fail(c,-4,next)&0 :
  let a=trow_put(c,48,base) in let b=trow_put(a,72,1) in
  let d=trow_put(b,88,base) in let e=trow_put(d,96,length) in 1+(e&0);

/// Accept one length-prefix lane; structural/semantic rejected terminal is not accepted.
effect(mmap) fn fr2_length_step(accepted:int,i:int,c:int,p:int)->int =
  buf_u64(c,0)!=0 || buf_u64(c,72)!=0 ? accepted :
  let next=buf_u64(c,48) in
  next==9223372036854775807 ? accepted+(fr2_fail(c,-5,next)&0) :
  let got=std_varint_cursor_feed(c+112,p+i,1,c+160) in
  let status=std_varint_cursor_status(c+112+(got&0)) in
  got!=1 || status<0 ? accepted+(fr2_fail(c,-1,next)&0) :
  status==0 ? accepted+1+(trow_put(c,48,next+1)&0) :
  accepted+fr2_body_begin(c,buf_u64(c,160));

/// Transfer exact body cursor result into sequence position/publication state.
effect(mmap) fn fr2_body_feed(c:int,p:int,n:int)->int =
  let got=buf_u64(c,104)==0 ? std_trow_wire_v2_stream_feed(c+208,p,n) :
    std_trow_wire_v2_stream_feed_bulk(c+208,p,n) in
  let status=std_trow_wire_v2_stream_status(c+208+(got&0)) in
  let a=trow_put(c,48,buf_u64(c,48)+got) in
  status<0 ? got+(fr2_fail(a,status,std_trow_wire_v2_stream_error_offset(a+208))&0) :
  status==1 ?
    let b=trow_put(a,64,buf_u64(a,64)+1) in got+(trow_put(b,0,1)&0) : got;

/// Consume at most one complete framed row and at most4096 total prefix+body bytes.
/// Once row ready, no next-frame bytes are inspected until acknowledgement.
effect(mmap) fn std_trow_wire_v2_framed_feed(c:int,p:int,n:int)->int =
  c==0 || n<0 || (n>0 && p==0) ? -4 :
  buf_u64(c,0)!=0 || n==0 ? 0 :
  let bound=n<4096 ? n : 4096 in
  let remaining=9-std_varint_cursor_consumed(c+112) in
  let prefix=buf_u64(c,72)==0 ?
    iterate(fr2_length_step,bound<remaining ? bound : remaining,0,c,p) : 0 in
  buf_u64(c,0)!=0 || buf_u64(c,72)==0 || prefix==bound ? prefix :
  prefix+fr2_body_feed(c,p+prefix,bound-prefix);

/// Explicitly acknowledge a published row, enabling the next length prefix.
/// The prior committed destination remains unchanged until another full row commits.
effect(mmap) fn std_trow_wire_v2_framed_ack(c:int)->int =
  c==0 || buf_u64(c,0)!=1 ? -4 :
  let a=trow_put(c,72,0) in let b=trow_put(a,80,buf_u64(a,48)) in
  let d=trow_put(b,88,-1) in let e=trow_put(d,96,0) in let f=trow_put(e,0,0) in
  std_varint_cursor_init(f+112,48,0,0);

/// Physical EOF: ready row is preserved; clean boundary after ack becomes status2.
/// Partial length/body fails at next expected offset, never silently resynchronizes.
effect(mmap) fn std_trow_wire_v2_framed_finish(c:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st!=0 ? st :
  buf_u64(c,72)==0 ?
    (std_varint_cursor_consumed(c+112)==0 ? 2+(trow_put(c,0,2)&0) :
      -1+(fr2_fail(c,-1,buf_u64(c,48))&0)) :
  let rc=std_trow_wire_v2_stream_finish(c+208) in
  rc+(fr2_fail(c,rc,std_trow_wire_v2_stream_error_offset(c+208))&0);

// GSR2 framed streaming encoder: canonical cached positive u63 length prefix
// followed by the existing prevalidated incremental GSR2 body encoder.
// 200B persistent cursor; separate 464B caller scratch (352B body measure +
// temporary112B body cursor) permits exactly one complete source validation
// before any persistent mutation, including total/absolute bound checks.
// Immutable mapped/disjoint source/spec/context/scratch/output extents.
// Output is an ordered byte prefix, NOT transactional whole-row publication;
// caller stages externally if atomic frame publication is required.
// Feed arbitrary byte capacity, max4096 total prefix+body bytes per call.
// No output pointer retained; prefix cached once, body fields never rescanned.
// Status0 active,1 complete,-1 abandoned prefix,-5 internal invariant mismatch.
// Invalid API geometry -4 leaves cursor/output unchanged; init source errors
// preserve persistent cursor (scratch may change). Finish incomplete is sticky,
// prior emitted bytes are not rolled back.

/// Exact persistent framed stream encoder context bytes.
fn std_trow_wire_v2_framed_stream_encode_context_size()->int = 200;
/// Separate caller-owned preflight scratch, including temporary validated body cursor.
fn std_trow_wire_v2_framed_stream_encode_scratch_size()->int = 464;
/// Maximum total prefix/body output bytes per valid call.
fn std_trow_wire_v2_framed_stream_encode_feed_quantum()->int = 4096;

/// Initialize after exactly one body preflight, then cache prefix and copy validated body state.
/// Rejected source or absolute extent leaves all persistent context bytes unchanged.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_init(c:int,capacity:int,s:int,r:int,base:int,scratch:int)->int =
  c==0 || capacity<200 || scratch==0 || c==scratch || base<0 ? -4 :
  let rc=std_trow_wire_v2_stream_encode_init(scratch+352,112,s,r,0,scratch) in
  rc!=0 ? rc :
  let body=std_trow_wire_v2_stream_encode_total(scratch+352) in
  let width=std_uleb128_u63_len(body) in
  body<=0 || width==0 || body>9223372036854775807-width ? -5 :
  let total=body+width in base>9223372036854775807-total ? -4 :
  let a=trow_put(c,0,0) in let b=trow_put(a,8,base) in let d=trow_put(b,16,total) in
  let e=trow_put(d,24,width) in let f=trow_put(e,32,body) in let g=trow_put(f,40,0) in
  let h=trow_put(g,48,0) in let j=trow_put(h,56,0) in let k=trow_put(j,64,-1) in
  let l=trow_put(k,72,0) in let m=trow_put(l,80,0) in
  let pfx=std_uleb128_u63_encode(m+72,16,body) in
  let cp=buf_copy(m+88+(pfx&0),scratch+352,112) in cp&0;

/// Sticky framed encoding lifecycle.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_status(c:int)->int = c==0 ? -4 : buf_u64(c,0);
/// Exact measured prefix plus body length.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_total(c:int)->int = c==0 ? -4 : buf_u64(c,16);
/// Cached canonical positive-length prefix width.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_prefix_length(c:int)->int = c==0 ? -4 : buf_u64(c,24);
/// Exact canonical body length from the one complete validation.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_body_length(c:int)->int = c==0 ? -4 : buf_u64(c,32);
/// Number of length prefix bytes already emitted.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_prefix_written(c:int)->int = c==0 ? -4 : buf_u64(c,40);
/// Number of body bytes already emitted by the embedded prevalidated encoder.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_body_written(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_stream_encode_written(c+88);
/// Total prefix/body bytes emitted.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_written(c:int)->int = c==0 ? -4 : buf_u64(c,48);
/// Bytes emitted by most recent valid feed.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_last_written(c:int)->int = c==0 ? -4 : buf_u64(c,56);
/// Exact remaining canonical bytes; retained after abandonment.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_remaining(c:int)->int =
  c==0 ? -4 : buf_u64(c,16)-buf_u64(c,48);
/// Absolute next output coordinate.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_next_offset(c:int)->int =
  c==0 ? -4 : buf_u64(c,8)+buf_u64(c,48);
/// Absolute body start, known even before the cached prefix is emitted.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_body_offset(c:int)->int =
  c==0 ? -4 : buf_u64(c,8)+buf_u64(c,24);
/// Absolute first abandonment/invariant position; -1 before error.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_error_offset(c:int)->int = c==0 ? -4 : buf_u64(c,64);

/// Record sticky framed encoding failure at exact next emitted position.
effect(mmap) fn fr2e_fail(c:int,status:int)->int =
  let a=trow_put(c,64,std_trow_wire_v2_framed_stream_encode_next_offset(c)) in trow_put(a,0,status);

/// Emit only the bounded unissued cached prefix bytes.
effect(mmap) fn fr2e_prefix(c:int,out:int,budget:int)->int =
  let pos=buf_u64(c,40) in let remain=buf_u64(c,24)-pos in
  let n=budget<remain ? budget : remain in
  n==0 ? 0 :
  let cp=buf_copy(out,c+72+pos,n) in
  let a=trow_put(c+(cp&0),40,pos+n) in n+(trow_put(a,48,buf_u64(a,48)+n)&0);

/// Emit body only after the complete prefix, within residual call budget.
/// Check measured completion against the unchanged body encoder lifecycle.
effect(mmap) fn fr2e_body(c:int,out:int,budget:int)->int =
  let got=std_trow_wire_v2_stream_encode_feed(c+88,out,budget) in
  got<0 ? fr2e_fail(c,-5)&0 :
  let a=trow_put(c,48,buf_u64(c,48)+got) in
  let status=std_trow_wire_v2_stream_encode_status(a+88) in
  let end=buf_u64(a,48)==buf_u64(a,16) in
  status<0 || got==0 || (status==1)!=end ? got+(fr2e_fail(a,-5)&0) :
  status==1 ? got+(trow_put(a,0,1)&0) : got;

/// Emit arbitrary capacity, with a single 4096-byte total prefix+body quantum.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_feed(c:int,out:int,capacity:int)->int =
  c==0 || capacity<0 || (capacity>0 && out==0) ? -4 :
  let a=trow_put(c,56,0) in
  buf_u64(a,0)!=0 || capacity==0 ? 0 :
  let remain=buf_u64(a,16)-buf_u64(a,48) in let n=capacity<remain ? capacity : remain in
  let bound=n<4096 ? n : 4096 in
  let prefix=fr2e_prefix(a,out,bound) in
  let got=prefix==bound ? prefix : prefix+fr2e_body(a+(prefix&0),out+prefix,bound-prefix) in
  got+(trow_put(a,56,got)&0);

/// Explicitly abandon incomplete output; published prefix remains, no later emission.
effect(mmap) fn std_trow_wire_v2_framed_stream_encode_finish(c:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st!=0 ? st :
  let rc=std_trow_wire_v2_stream_encode_finish(c+88) in
  -1+(fr2e_fail(c+(rc&0),-1)&0);

// GSR2 framed row sequence encoder with one explicit caller-owned source slot.
// Fixed immutable schema and positive max body-frame length. Submit validates
// a source completely into separate scratch and checks absolute/frame bound
// before copying a single active framed encoder; rejected submit leaves EVERY
// persistent byte unchanged and does not skip/advance a row. No source queue.
// Status 0 idle (submit allowed),1 active emission,2 complete frame awaiting
// ack,3 clean sequence EOF,-1 abandoned partial frame,-5 invariant mismatch.
// Invalid API/state geometry -4; source validation errors returned by submit
// without changing idle state. Caller source immutable through completion/ack
// or abandonment; ack clears embedded source state. Output is emitted prefix
// bytes, not whole-row transactional external publication. Early finish while
// active is sticky abandonment, no rollback/resume/skip. Ready requires ack
// before submit/finish EOF. Feed <=4096 bytes, stops at one frame boundary;
// unused capacity is backpressure, no implicit next source.
// 272B persistent context (72B header +200B framed cursor), 664B submit scratch
// (464B prior preflight + temporary200B frame cursor). Scratch is not retained.

/// Exact persistent sequence encoder storage.
fn std_trow_wire_v2_framed_sequence_encode_context_size()->int = 272;
/// Separate caller-owned submit/preflight scratch.
fn std_trow_wire_v2_framed_sequence_encode_scratch_size()->int = 664;
/// Maximum emitted prefix/body bytes per feed.
fn std_trow_wire_v2_framed_sequence_encode_feed_quantum()->int = 4096;

/// Clear the inactive embedded cursor, including prior source pointer words.
effect(mmap) fn fr2se_clear(c:int,i:int)->int = trow_put(c,72+i*8,0);

/// Initialize empty sequence at arbitrary representable absolute coordinate.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_init(c:int,capacity:int,s:int,max_frame:int,base:int)->int =
  c==0 || capacity<272 || max_frame<=0 || base<0 || rw_schema_ok(s)!=1 ? -4 :
  let a=trow_put(c,0,0) in let b=trow_put(a,8,s) in let d=trow_put(b,16,max_frame) in
  let e=trow_put(d,24,base) in let f=trow_put(e,32,base) in let g=trow_put(f,40,0) in
  let h=trow_put(g,48,0) in let j=trow_put(h,56,base) in let k=trow_put(j,64,-1) in
  iterate(fr2se_clear,25,k)&0;

/// Submit one complete immutable typed row, atomically on the idle sequence.
/// Exact prior framed preflight is called once into scratch; all rejection
/// paths leave cumulative offsets, counts, last_written and embedded bytes intact.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_submit(c:int,row:int,scratch:int)->int =
  c==0 || row==0 || scratch==0 || c==scratch || buf_u64(c,0)!=0 ? -4 :
  let next=buf_u64(c,32) in
  let rc=std_trow_wire_v2_framed_stream_encode_init(scratch+464,200,buf_u64(c,8),row,next,scratch) in
  rc!=0 ? rc :
  std_trow_wire_v2_framed_stream_encode_body_length(scratch+464)>buf_u64(c,16) ? -4 :
  let cp=buf_copy(c+72,scratch+464,200) in
  let a=trow_put(c+(cp&0),56,next) in trow_put(a,0,1)&0;

/// Sticky sequence lifecycle status.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_status(c:int)->int = c==0 ? -4 : buf_u64(c,0);
/// Cumulative emitted bytes across all complete and current frames.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_written(c:int)->int =
  c==0 ? -4 : buf_u64(c,32)-buf_u64(c,24);
/// Number of completely emitted frames (including outstanding ack).
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_completed(c:int)->int = c==0 ? -4 : buf_u64(c,40);
/// Output bytes from most recent valid feed; submit/ack/finish preserve it.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_last_written(c:int)->int = c==0 ? -4 : buf_u64(c,48);
/// Absolute next output coordinate.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_next_offset(c:int)->int = c==0 ? -4 : buf_u64(c,32);
/// Current/ready frame start; idle/EOF equals next coordinate.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_frame_offset(c:int)->int = c==0 ? -4 : buf_u64(c,56);
/// Absolute abandonment/invariant coordinate, or -1.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_error_offset(c:int)->int = c==0 ? -4 : buf_u64(c,64);

/// Whether current/ready/abandoned frame state is exposed through frame queries.
effect(mmap) fn fr2se_has_frame(c:int)->bool =
  buf_u64(c,0)!=0 && buf_u64(c,0)!=3;

/// Current/ready/abandoned exact frame length, zero at idle/EOF.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_frame_total(c:int)->int =
  c==0 ? -4 : fr2se_has_frame(c)==false ? 0 : std_trow_wire_v2_framed_stream_encode_total(c+72);
/// Current/ready/abandoned frame emitted bytes.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_frame_written(c:int)->int =
  c==0 ? -4 : fr2se_has_frame(c)==false ? 0 : std_trow_wire_v2_framed_stream_encode_written(c+72);
/// Canonical cached prefix length of current frame.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_prefix_length(c:int)->int =
  c==0 ? -4 : fr2se_has_frame(c)==false ? 0 : std_trow_wire_v2_framed_stream_encode_prefix_length(c+72);
/// Current frame prefix emitted count.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_prefix_written(c:int)->int =
  c==0 ? -4 : fr2se_has_frame(c)==false ? 0 : std_trow_wire_v2_framed_stream_encode_prefix_written(c+72);
/// Current exact GSR2 body length.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_body_length(c:int)->int =
  c==0 ? -4 : fr2se_has_frame(c)==false ? 0 : std_trow_wire_v2_framed_stream_encode_body_length(c+72);
/// Current GSR2 body emitted count.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_body_written(c:int)->int =
  c==0 ? -4 : fr2se_has_frame(c)==false ? 0 : std_trow_wire_v2_framed_stream_encode_body_written(c+72);
/// Absolute current body start, or -1 when no active/outstanding frame.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_body_offset(c:int)->int =
  c==0 ? -4 : fr2se_has_frame(c)==false ? -1 : std_trow_wire_v2_framed_stream_encode_body_offset(c+72);

/// Mark sticky sequence failure at exact next emitted byte.
effect(mmap) fn fr2se_fail(c:int,status:int)->int =
  let a=trow_put(c,64,buf_u64(c,32)) in trow_put(a,0,status);

/// Emit only the submitted active frame; stop at explicit ready backpressure.
/// Geometry rejection never resets previous last_written or any persistent bytes.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_feed(c:int,out:int,capacity:int)->int =
  c==0 || capacity<0 || (capacity>0 && out==0) ? -4 :
  let a=trow_put(c,48,0) in
  buf_u64(a,0)!=1 || capacity==0 ? 0 :
  let got=std_trow_wire_v2_framed_stream_encode_feed(a+72,out,capacity) in
  got<0 ? fr2se_fail(a,-5)&0 :
  let b=trow_put(a,32,buf_u64(a,32)+got) in let d=trow_put(b,48,got) in
  let status=std_trow_wire_v2_framed_stream_encode_status(d+72) in
  got==0 || std_trow_wire_v2_framed_stream_encode_next_offset(d+72)!=buf_u64(d,32) || status<0 ?
    got+(fr2se_fail(d,-5)&0) :
  status==1 ?
    let e=trow_put(d,40,buf_u64(d,40)+1) in got+(trow_put(e,0,2)&0) : got;

/// Explicitly release a completed source and permit next submit.
/// Previous emitted bytes and cumulative counters are retained.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_ack(c:int)->int =
  c==0 || buf_u64(c,0)!=2 ? -4 :
  let a=iterate(fr2se_clear,25,c) in let b=trow_put(a,56,buf_u64(a,32)) in trow_put(b,0,0)&0;

/// Clean EOF only while idle; ready still requires ack. Active finish abandons
/// its partial frame permanently, retaining all previously emitted bytes.
effect(mmap) fn std_trow_wire_v2_framed_sequence_encode_finish(c:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in
  st==0 ? 3+(trow_put(c,0,3)&0) :
  st!=1 ? st :
  let rc=std_trow_wire_v2_framed_stream_encode_finish(c+72) in
  -1+(fr2se_fail(c+(rc&0),-1)&0);

// Explicit dual-schema GSR2 framed migration pipeline v1.
// One current source frame, one projected immutable output row, no queue.
// Input decoder stage, source publication slot and projected row slot are
// caller-owned PRIVATE working memory, not externally published row sinks.
// Pipeline publishes only complete output frames (completed counter); emitted
// byte prefixes are externally irreversible. No next input is inspected until
// the entire current output frame has been emitted. No resync or silent skip.
// Persistent848 B: 96B header, embedded decoder480B, encoder272B. Separate
// reusable scratch664B; source/dst schemas, plan and row geometry immutable.
// All valid mapped extents disjoint, caller-exclusive. Input chunks/output
// buffers need survive only their call. No crash or concurrent atomicity.
// Output spec32B [destination schema, private projected row slot, max body
// bytes, absolute output base]. Pipeline spec32B [plan,exact plan length,
// existing framed input spec,output spec]. Init validates both exact schemas,
// plan and all row geometry, retains no spec/scratch pointers.
// Status 0 input,1 output pending,2 clean EOF; negative sticky underlying
// errors. Failure phase: 1 input framing/body,2 typed projection,3 output
// submit/invariant,4 caller abandonment. Invalid API -4, no state mutation.
// Input failure coordinate exact rejected octet/EOF; projection, output
// rejection or abandon identifies the complete input frame START, NOT a
// fabricated field-byte offset. Output error coordinate exact next emitted
// byte (including zero bytes of a rejected projected/submitted row).
// Input accepted count includes a fully decoded but rejected projection;
// no byte of the following frame is accepted. Projected count includes only
// successful output submissions; completed count only entirely emitted frames.
// feed_input/output each <=4096 bytes, stop at current frame boundary;
// valid zero-capacity and blocked direction are pure no-ops. On output
// completion both embedded rows are acknowledged; next input only next call.
// finish at physical input EOF (while input phase); while output pending,
// returns1 without mutation, caller drains then finishes. Separate abort_output
// abandons active frame irreversibly, preserving earlier completed bytes and
// reporting exact partial prefix; no further emission.

/// Exact persistent dual-stream cursor bytes.
fn std_trow_migration_context_size()->int = 848;

/// Reusable projection and output submission scratch bytes.
fn std_trow_migration_scratch_size()->int = 664;

/// Immutable pipeline specification bytes.
fn std_trow_migration_spec_size()->int = 32;

/// Output-side fixed private row and absolute coordinate specification bytes.
fn std_trow_migration_output_spec_size()->int = 32;

/// Maximum accepted or emitted bytes per directional call.
fn std_trow_migration_feed_quantum()->int = 4096;

/// Initialize exact destination geometry without retaining temporary input spec bytes.
effect(mmap) fn std_trow_migration_output_spec_init(spec:int,s:int,r:int,max_frame:int,base:int)->int =
  spec==0 || max_frame<=0 || base<0 || rp_schema_bounded(s)!=1 ? -4 :
  rw_row_ok(r,buf_u64(s,8))!=1 ? -4 :
  let a=trow_put(spec,0,s) in let b=trow_put(a,8,r) in
  let d=trow_put(b,16,max_frame) in trow_put(d,24,base)&0;

/// Bind caller-owned immutable plan extent and the input/output specifications.
effect(mmap) fn std_trow_migration_spec_init(spec:int,plan:int,n:int,inspec:int,outspec:int)->int =
  spec==0 || plan==0 || n<64 || inspec==0 || outspec==0 ? -4 :
  let a=trow_put(spec,0,plan) in let b=trow_put(a,8,n) in
  let d=trow_put(b,16,inspec) in trow_put(d,24,outspec)&0;

/// Preflight every immutable input before writing the context; initialize both cursors.
effect(mmap) fn std_trow_migration_init(c:int,capacity:int,spec:int,method:int,scratch:int)->int =
  c==0 || capacity<848 || spec==0 || scratch==0 || c==scratch || (method!=0 && method!=1) ? -4 :
  let plan=buf_u64(spec,0) in let n=buf_u64(spec,8) in
  let inspec=buf_u64(spec,16) in let outspec=buf_u64(spec,24) in
  plan==0 || n<64 || inspec==0 || outspec==0 ? -4 :
  let s=buf_u64(inspec,0) in let d=buf_u64(outspec,0) in
  let stage=buf_u64(inspec,8) in let src=buf_u64(inspec,16) in let dst=buf_u64(outspec,8) in
  let imax=buf_u64(inspec,24) in let ibase=buf_u64(inspec,32) in
  let omax=buf_u64(outspec,16) in let obase=buf_u64(outspec,24) in
  let rc=rp_plan_check(scratch,plan,n,s,d) in rc<0 ? rc :
  imax<=0 || omax<=0 || obase<0 || stage==dst || src==dst ||
    rs2_spec_ok(s,stage,src,0,ibase)==false || rw_row_ok(dst,buf_u64(d,8))!=1 ? -4 :
  let a=trow_put(c,0,0) in let b=trow_put(a,8,0) in
  let e=trow_put(b,16,-1) in let f=trow_put(e,24,-1) in
  let g=trow_put(f,32,plan) in let h=trow_put(g,40,n) in
  let j=trow_put(h,48,s) in let k=trow_put(j,56,d) in
  let l=trow_put(k,64,src) in let m=trow_put(l,72,dst) in
  let q=trow_put(m,80,0) in let z=trow_put(q,88,0) in
  let irc=std_trow_wire_v2_framed_init(z+96,480,inspec,method) in
  let orc=std_trow_wire_v2_framed_sequence_encode_init(z+576+(irc&0),272,d,omax,obase) in irc+orc;

/// Sticky migration status (input/output/clean EOF or failure).
effect(mmap) fn std_trow_migration_status(c:int)->int = c==0 ? -4 : buf_u64(c,0);
/// Failure phase distinguishing exact input errors, projection, output and abandonment.
effect(mmap) fn std_trow_migration_error_phase(c:int)->int = c==0 ? -4 : buf_u64(c,8);
/// Earliest exact input error, or frame start for a complete-row rejection/abandon.
effect(mmap) fn std_trow_migration_error_input_offset(c:int)->int = c==0 ? -4 : buf_u64(c,16);
/// Exact output position on error; -1 until sticky failure.
effect(mmap) fn std_trow_migration_error_output_offset(c:int)->int = c==0 ? -4 : buf_u64(c,24);
/// Cumulative physically accepted source bytes (including a rejected complete row).
effect(mmap) fn std_trow_migration_consumed(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_framed_consumed(c+96);
/// Exact cumulative bytes emitted, including any explicitly abandoned prefix.
effect(mmap) fn std_trow_migration_written(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_framed_sequence_encode_written(c+576);
/// Absolute coordinate of next unaccepted input byte.
effect(mmap) fn std_trow_migration_next_input_offset(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_framed_next_offset(c+96);
/// Absolute coordinate of next output byte.
effect(mmap) fn std_trow_migration_next_output_offset(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_framed_sequence_encode_next_offset(c+576);
/// Current input frame start; after completion/ack equals next input coordinate.
effect(mmap) fn std_trow_migration_input_frame_offset(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_framed_frame_offset(c+96);
/// Current output frame start; idle equals next output coordinate.
effect(mmap) fn std_trow_migration_output_frame_offset(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_framed_sequence_encode_frame_offset(c+576);
/// Number of canonical complete input frames validated, including rejected projection.
effect(mmap) fn std_trow_migration_validated(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_framed_published(c+96);
/// Number of rows accepted by the output encoder after successful projection.
effect(mmap) fn std_trow_migration_projected(c:int)->int = c==0 ? -4 : buf_u64(c,80);
/// Number of entire output frames emitted; the logical publication count.
effect(mmap) fn std_trow_migration_completed(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_framed_sequence_encode_completed(c+576);
/// Exact total bytes of outstanding or abandoned output frame.
effect(mmap) fn std_trow_migration_output_frame_total(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_framed_sequence_encode_frame_total(c+576);
/// Bytes emitted of outstanding or abandoned output frame.
effect(mmap) fn std_trow_migration_output_frame_written(c:int)->int =
  c==0 ? -4 : std_trow_wire_v2_framed_sequence_encode_frame_written(c+576);

/// Record first terminal error and both coordinate domains without resynchronization.
effect(mmap) fn mg2_fail(c:int,err:int,phase:int,input_offset:int)->int =
  let a=trow_put(c,8,phase) in let b=trow_put(a,16,input_offset) in
  let d=trow_put(b,24,std_trow_migration_next_output_offset(b)) in trow_put(d,0,err);

/// Transform complete validated source row; on rejection submit nothing and stop.
effect(mmap) fn mg2_project(c:int,scratch:int)->int =
  let frame=std_trow_migration_input_frame_offset(c) in
  let rc=std_trow_projection_apply(scratch,buf_u64(c,32),buf_u64(c,40),
    buf_u64(c,48),buf_u64(c,56),c+64) in
  rc!=0 ? mg2_fail(c,rc,2,frame) :
  let sub=std_trow_wire_v2_framed_sequence_encode_submit(c+576,buf_u64(c,72),scratch) in
  sub!=0 ? mg2_fail(c,sub,3,frame) :
  let a=trow_put(c,80,buf_u64(c,80)+1) in trow_put(a,0,1);

/// Accept input only in input phase. Return actual accepted bytes even on row rejection.
effect(mmap) fn std_trow_migration_feed_input(c:int,p:int,n:int,scratch:int)->int =
  c==0 || scratch==0 || c==scratch || n<0 || (n>0 && p==0) ? -4 :
  buf_u64(c,0)!=0 || n==0 ? 0 :
  let got=std_trow_wire_v2_framed_feed(c+96,p,n) in
  let st=std_trow_wire_v2_framed_status(c+96+(got&0)) in
  st<0 ? got+(mg2_fail(c,st,1,std_trow_wire_v2_framed_error_offset(c+96))&0) :
  st==1 ? got+(mg2_project(c,scratch)&0) : got;

/// Release both internal row slots only when the entire output frame is emitted.
effect(mmap) fn mg2_ack(c:int)->int =
  let frame=std_trow_migration_input_frame_offset(c) in
  let irc=std_trow_wire_v2_framed_ack(c+96+(frame&0)) in
  let orc=std_trow_wire_v2_framed_sequence_encode_ack(c+576+(irc&0)) in
  irc!=0 || orc!=0 ? mg2_fail(c,-5,3,frame) :
  trow_put(c,0,0);

/// Emit arbitrary tight output capacity for only the current immutable projected row.
effect(mmap) fn std_trow_migration_feed_output(c:int,out:int,capacity:int)->int =
  c==0 || capacity<0 || (capacity>0 && out==0) ? -4 :
  buf_u64(c,0)!=1 || capacity==0 ? 0 :
  let got=std_trow_wire_v2_framed_sequence_encode_feed(c+576,out,capacity) in
  let st=std_trow_wire_v2_framed_sequence_encode_status(c+576+(got&0)) in
  st<0 ? got+(mg2_fail(c,st,3,std_trow_migration_input_frame_offset(c))&0) :
  st==2 ? got+(mg2_ack(c)&0) : got;

/// Report physical input EOF; pending output is not discarded or marked complete.
effect(mmap) fn std_trow_migration_finish(c:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st!=0 ? st :
  let rc=std_trow_wire_v2_framed_finish(c+96) in
  rc<0 ? rc+(mg2_fail(c,rc,1,std_trow_wire_v2_framed_error_offset(c+96))&0) :
  rc!=2 ? -5+(mg2_fail(c,-5,3,std_trow_migration_next_input_offset(c))&0) :
  let out=std_trow_wire_v2_framed_sequence_encode_finish(c+576) in
  out!=3 ? -5+(mg2_fail(c,-5,3,std_trow_migration_next_input_offset(c))&0) :
  2+(trow_put(c,0,2)&0);

/// Explicitly abandon current output frame/prefix, never resume or silently skip it.
effect(mmap) fn std_trow_migration_abort_output(c:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st<0 ? st : st!=1 ? -4 :
  let rc=std_trow_wire_v2_framed_sequence_encode_finish(c+576) in
  rc!=-1 ? -5+(mg2_fail(c,-5,3,std_trow_migration_input_frame_offset(c))&0) :
  -1+(mg2_fail(c,-1,4,std_trow_migration_input_frame_offset(c))&0);

// Opt-in GSR2 framed schema migration outcome receipts v1.
// The legacy migration pipeline is unchanged. This wrapper owns a PRIVATE
// immutable exact native plan snapshot in caller-provided identity memory;
// both private schema specs point into that snapshot. Original plan/schema
// descriptors/specs need survive only init. Row geometry and wrapper/context,
// identity and receipt extents remain valid, caller-exclusive and disjoint.
// No hash-only binding: each receipt names exact owned plan pointer+length,
// both schema revisions/counts; callers may export the snapshot as GSP1 using
// the returned schema pair. Receipt is in-process ABI, NOT portable pointer
// wire or authentication. To persist, copy complete identity bytes separately.
// One caller receipt slot192B; private staging192B. Publish only at complete
// output frame or terminal failure; previous slot bytes remain unchanged
// during partial input/output, invalid/noop calls and ACK. Receipt readiness
// gates both directions until explicit ACK. Completed receipt never means
// rollback/crash durability; transport output prefix is irreversible.
// Status0 input,1 output pending,2 clean EOF,3 completed receipt awaiting ACK;
// negative sticky underlying failure, independently receipt-ready until ACK.
// Terminal outcome receipt (kind2) is NOT a completed frame. ACK releases
// receipt only, never resumes a terminal failure or advances input implicitly.
// Clean EOF has no synthetic receipt. Failure phases preserve base pipeline.
// Init is an explicit new stream: use fresh storage or release prior receipts
// and all old identity references before reusing context/identity/slot extents.
// No implicit reset, reuse or rollback is performed by feed/finish/ACK.
// Receipt 24 signed i64 lanes (192B), offsets in order:
// 0 version=1; 1 kind (1 complete,2 terminal); 2 status (0/negative);
// 3 phase (0/1 input/2 projection/3 output/4 abandon); 4 zero-based ordinal;
// 5 source row number (-1 unless complete validated source); 6 input frame start;
// 7 accepted input bytes (excludes rejected byte, includes valid prefix);
// 8 output frame start; 9 actual emitted bytes (partial allowed on failure);
// 10 expected output frame bytes (0 unless submitted); 11 error input offset;
// 12 error output offset; 13 source revision; 14 destination revision;
// 15 source count; 16 destination count; 17 owned identity pointer;
// 18 owned identity exact length; 19 cumulative validated; 20 projected;
// 21 completed; 22 source arena used (-1 unknown); 23 projected arena used
// (-1 unless output submission accepted). Success offsets11/12=-1.
// Persistent1168B: 128B header,192B receipt staging,848B embedded pipeline.
// Scratch1616B:664+848 preflight pipeline+104 private temporary specs.
// Init keeps receipt slot untouched, rejects without context/identity writes;
// after successful init only the owned snapshot and private schemas are used.
// Spec40B [base migration spec, identity buffer, identity cap, receipt slot,
// receipt cap]. Retained pointers limited to fixed caller-owned geometry.

/// Exact persistent receipt wrapper bytes.
fn std_trow_migration_receipts_context_size()->int = 1168;

/// Caller-owned init/preflight scratch; reusable for every input feed.
fn std_trow_migration_receipts_scratch_size()->int = 1616;

/// Exact wrapper specification geometry.
fn std_trow_migration_receipts_spec_size()->int = 40;

/// Exact outcome receipt byte size.
fn std_trow_migration_receipt_size()->int = 192;

/// Number of exact signed-lane fields in version-one outcome receipt.
fn std_trow_migration_receipt_field_count()->int = 24;

/// Explicit receipt ABI version.
fn std_trow_migration_receipt_version()->int = 1;

/// Initialize caller-owned receipt/identity geometry without mutating on rejection.
effect(mmap) fn std_trow_migration_receipts_spec_init(spec:int,base:int,identity:int,icap:int,receipt:int,rcap:int)->int =
  spec==0 || base==0 || identity==0 || receipt==0 || icap<0 || rcap<192 ||
    identity==receipt ? -4 :
  let a=trow_put(spec,0,base) in let b=trow_put(a,8,identity) in
  let d=trow_put(b,16,icap) in let e=trow_put(d,24,receipt) in trow_put(e,32,rcap)&0;

/// Commit only prevalidated geometry and exact owned plan; no original schema pointer retained.
effect(mmap) fn mr2_init_commit(c:int,spec:int,method:int,scratch:int)->int =
  let base=buf_u64(spec,0) in let id=buf_u64(spec,8) in let receipt=buf_u64(spec,24) in
  let plan=buf_u64(base,0) in let n=buf_u64(base,8) in
  let ins=buf_u64(base,16) in let outs=buf_u64(base,24) in
  let src=buf_u64(ins,16) in let dst=buf_u64(outs,8) in
  let cp=buf_copy(id,plan,n) in
  let s=std_trow_wire_schema_init(c+64+(cp&0),id+64,buf_u64(id,16),buf_u64(id,32)) in
  let d=std_trow_wire_schema_init(c+88+(s&0),rp_dst(id),buf_u64(id,24),buf_u64(id,40)) in
  let i=std_trow_wire_v2_framed_spec_init(scratch+1512+(d&0),c+64,buf_u64(ins,8),src,
    buf_u64(ins,24),buf_u64(ins,32)) in
  let o=std_trow_migration_output_spec_init(scratch+1552+(i&0),c+88,dst,buf_u64(outs,16),buf_u64(outs,24)) in
  let m=std_trow_migration_spec_init(scratch+1584+(o&0),id,n,scratch+1512,scratch+1552) in
  let rc=std_trow_migration_init(c+320+(m&0),848,scratch+1584,method,scratch) in
  let a=trow_put(c+(rc&0),0,0) in let b=trow_put(a,8,receipt) in
  let e=trow_put(b,16,id) in let f=trow_put(e,24,n) in
  let g=trow_put(f,32,c+64) in let h=trow_put(g,40,c+88) in
  let j=trow_put(h,48,src) in let k=trow_put(j,56,dst) in
  let l=trow_put(k,112,0) in let z=trow_put(l,120,0) in s+d+i+o+m+rc+(z&0);

/// Prevalidate exact plan/schemas and all base pipeline geometry in scratch first.
effect(mmap) fn std_trow_migration_receipts_init(c:int,capacity:int,spec:int,method:int,scratch:int)->int =
  c==0 || capacity<1168 || spec==0 || scratch==0 || c==scratch ||
    (method!=0 && method!=1) ? -4 :
  let base=buf_u64(spec,0) in let id=buf_u64(spec,8) in let icap=buf_u64(spec,16) in
  let receipt=buf_u64(spec,24) in let rcap=buf_u64(spec,32) in
  base==0 || id==0 || receipt==0 || icap<0 || rcap<192 ||
    id==receipt || id==c || receipt==c || id==scratch || receipt==scratch ? -4 :
  let plan=buf_u64(base,0) in let n=buf_u64(base,8) in
  plan==0 || id==plan || n<64 || n>86080 || n>icap ? -4 :
  let rc=std_trow_migration_init(scratch+664,848,base,method,scratch) in
  rc!=0 ? rc : mr2_init_commit(c,spec,method,scratch);

/// Receipt-aware lifecycle; completed receipt blocks next input until explicit ACK.
effect(mmap) fn std_trow_migration_receipts_status(c:int)->int =
  c==0 ? -4 :
  let st=std_trow_migration_status(c+320) in
  st==0 && buf_u64(c,0)==1 ? 3 : st;

/// Whether one immutable complete or terminal outcome receipt awaits ACK.
effect(mmap) fn std_trow_migration_receipts_ready(c:int)->int = c==0 ? -4 : buf_u64(c,0);

/// Outstanding published receipt pointer, zero when no receipt currently owns the slot.
effect(mmap) fn std_trow_migration_receipts_receipt(c:int)->int =
  c==0 ? 0 : buf_u64(c,0)==1 ? buf_u64(c,8) : 0;

/// Exact caller-owned immutable native plan identity snapshot pointer.
effect(mmap) fn std_trow_migration_receipts_identity(c:int)->int = c==0 ? 0 : buf_u64(c,16);

/// Actual snapshot extent, not its configured capacity.
effect(mmap) fn std_trow_migration_receipts_identity_length(c:int)->int = c==0 ? -4 : buf_u64(c,24);

/// Exact private source/destination schema pair for canonical GSP1 identity export.
effect(mmap) fn std_trow_migration_receipts_schema_pair(c:int)->int = c==0 ? 0 : c+32;

/// Read one exact receipt lane; invalid field index returns -4 without access.
effect(mmap) fn std_trow_migration_receipt_get(r:int,i:int)->int =
  r==0 || i<0 || i>=24 ? -4 : buf_u64(r,8*i);

/// Cumulative physically accepted source bytes.
effect(mmap) fn std_trow_migration_receipts_consumed(c:int)->int =
  c==0 ? -4 : std_trow_migration_consumed(c+320);

/// Cumulative physically emitted output bytes, including abandoned partial prefix.
effect(mmap) fn std_trow_migration_receipts_written(c:int)->int =
  c==0 ? -4 : std_trow_migration_written(c+320);

/// Exact next absolute input coordinate.
effect(mmap) fn std_trow_migration_receipts_next_input_offset(c:int)->int =
  c==0 ? -4 : std_trow_migration_next_input_offset(c+320);

/// Exact next absolute output coordinate.
effect(mmap) fn std_trow_migration_receipts_next_output_offset(c:int)->int =
  c==0 ? -4 : std_trow_migration_next_output_offset(c+320);

/// Cumulative completely validated source frames, including complete rejected projections.
effect(mmap) fn std_trow_migration_receipts_validated(c:int)->int =
  c==0 ? -4 : std_trow_migration_validated(c+320);

/// Cumulative accepted output submissions.
effect(mmap) fn std_trow_migration_receipts_projected(c:int)->int =
  c==0 ? -4 : std_trow_migration_projected(c+320);

/// Cumulative complete emitted frames, irrespective of receipt ACK.
effect(mmap) fn std_trow_migration_receipts_completed(c:int)->int =
  c==0 ? -4 : std_trow_migration_completed(c+320);

/// Current submitted output exact frame length, zero before submit or after completion.
effect(mmap) fn std_trow_migration_receipts_output_frame_total(c:int)->int =
  c==0 ? -4 : std_trow_migration_output_frame_total(c+320);

/// Stage exact row and frame identity BEFORE output may auto-ack the base row.
effect(mmap) fn mr2_stage(c:int,known:int)->int =
  let inner=c+320 in let p=c+128 in let id=buf_u64(c,16) in
  let start=std_trow_migration_input_frame_offset(inner) in
  let accepted=std_trow_migration_next_input_offset(inner)-start in
  let outstart=std_trow_migration_output_frame_offset(inner) in
  let total=std_trow_migration_output_frame_total(inner) in
  let sm=buf_u64(buf_u64(c,48),32) in let dm=buf_u64(buf_u64(c,56),32) in
  let a=trow_put(p,0,1) in let b=trow_put(a,8,0) in
  let d=trow_put(b,16,0) in let e=trow_put(d,24,0) in
  let f=trow_put(e,32,std_trow_migration_completed(inner)) in
  let g=trow_put(f,40,known==1 ? buf_u64(sm,0) : -1) in
  let h=trow_put(g,48,start) in let j=trow_put(h,56,accepted) in
  let k=trow_put(j,64,outstart) in let l=trow_put(k,72,0) in
  let m=trow_put(l,80,total) in let n=trow_put(m,88,-1) in let o=trow_put(n,96,-1) in
  let q=trow_put(o,104,buf_u64(id,32)) in let r=trow_put(q,112,buf_u64(id,40)) in
  let u=trow_put(r,120,buf_u64(id,16)) in let v=trow_put(u,128,buf_u64(id,24)) in
  let w=trow_put(v,136,id) in let x=trow_put(w,144,buf_u64(c,24)) in
  let y=trow_put(x,152,0) in let z=trow_put(y,160,0) in let aa=trow_put(z,168,0) in
  let ab=trow_put(aa,176,known==1 ? buf_u64(sm,16) : -1) in
  let ac=trow_put(ab,184,total>0 ? buf_u64(dm,16) : -1) in c+(ac&0);

/// Publish whole receipt only after complete emission or terminal outcome, readiness last.
effect(mmap) fn mr2_publish(c:int,kind:int,st:int,phase:int)->int =
  let p=c+128 in let inner=c+320 in
  let a=trow_put(p,8,kind) in let b=trow_put(a,16,st) in let d=trow_put(b,24,phase) in
  let e=trow_put(d,72,std_trow_migration_next_output_offset(inner)-buf_u64(p,64)) in
  let f=trow_put(e,88,std_trow_migration_error_input_offset(inner)) in
  let g=trow_put(f,96,std_trow_migration_error_output_offset(inner)) in
  let h=trow_put(g,152,std_trow_migration_validated(inner)) in
  let j=trow_put(h,160,std_trow_migration_projected(inner)) in
  let k=trow_put(j,168,std_trow_migration_completed(inner)) in
  let cp=buf_copy(buf_u64(c,8),k,192) in trow_put(c+(cp&0),0,1);

/// Stage input-side terminal outcome; complete row is known only after exact validation.
effect(mmap) fn mr2_input_failure(c:int,st:int)->int =
  let inner=c+320 in let phase=std_trow_migration_error_phase(inner) in
  let known=phase!=1 && std_trow_migration_validated(inner)>std_trow_migration_completed(inner) ? 1 : 0 in
  let a=mr2_stage(c,known) in mr2_publish(a,2,st,phase);

/// Source bytes accepted only with no outstanding receipt or pending output.
effect(mmap) fn std_trow_migration_receipts_feed_input(c:int,p:int,n:int,scratch:int)->int =
  c==0 || scratch==0 || c==scratch || n<0 || (n>0 && p==0) ? -4 :
  buf_u64(c,0)!=0 || n==0 || std_trow_migration_status(c+320)!=0 ? 0 :
  let got=std_trow_migration_feed_input(c+320,p,n,scratch) in
  let st=std_trow_migration_status(c+320+(got&0)) in
  st<0 ? got+(mr2_input_failure(c,st)&0) :
  st==1 ? got+(mr2_stage(c,1)&0) : got;

/// Emit only current projected frame; no receipt for any proper output prefix.
effect(mmap) fn std_trow_migration_receipts_feed_output(c:int,out:int,capacity:int)->int =
  c==0 || capacity<0 || (capacity>0 && out==0) ? -4 :
  buf_u64(c,0)!=0 || capacity==0 || std_trow_migration_status(c+320)!=1 ? 0 :
  let got=std_trow_migration_feed_output(c+320,out,capacity) in
  let st=std_trow_migration_status(c+320+(got&0)) in
  st<0 ? got+(mr2_publish(c,2,st,std_trow_migration_error_phase(c+320))&0) :
  st==0 ? got+(mr2_publish(c,1,0,0)&0) : got;

/// Acknowledge outstanding outcome only; receipt bytes remain, failure never resumes.
effect(mmap) fn std_trow_migration_receipts_ack(c:int)->int =
  c==0 || buf_u64(c,0)!=1 ? -4 : trow_put(c,0,0)&0;

/// Physical EOF produces only an actual terminal truncation receipt or clean EOF.
effect(mmap) fn std_trow_migration_receipts_finish(c:int)->int =
  c==0 ? -4 :
  let st=std_trow_migration_receipts_status(c) in st!=0 ? st :
  let rc=std_trow_migration_finish(c+320) in
  rc<0 ? rc+(mr2_input_failure(c,rc)&0) : rc;

/// Explicit irreversible abandonment publishes terminal outcome, never a completed receipt.
effect(mmap) fn std_trow_migration_receipts_abort_output(c:int)->int =
  c==0 ? -4 :
  let st=std_trow_migration_receipts_status(c) in
  st<0 ? st : st!=1 ? -4 :
  let rc=std_trow_migration_abort_output(c+320) in
  rc+(mr2_publish(c,2,rc,std_trow_migration_error_phase(c+320))&0);

// GSO1 portable outcome receipt, opt-in, existing in-process ABI unchanged.
// Fixed canonical header196B: ASCII GSO1, exact LE64 GSP1 byte length,
// then signed LE64 receipt lanes1..23 in original order, except lane17
// is caller-assigned nonzero opaque stream identity, NEVER an address.
// Version lane0 is implied by magic; exact GSP1 bytes follow without padding.
// Lane18 retains exact canonical native plan extent. Full identity compares
// embedded GSP1 bytes, not a digest, revision alone, or native addresses.
// Pointer-free decoded lanes are exactly192B incl version1. Identity spec32B
// [expected immutable native plan pointer, its exact extent, expected schema
// pair pointer, expected stream identity]. Decode is deliberately bound to
// this independently supplied identity, not a standalone trust assertion.
// Caller assigns a DISTINCT nonzero stream token per logical stream; uses the
// same token for export, independent decode/reencode and matching ACK. Never
// derive the expected token from untrusted receipt bytes. No authentication,
// delivery guarantee, crash durability, or rollback: even a complete receipt
// describes producer-side logical emission ONLY; ACK releases one local slot.
// Error -1 malformed outer framing, -2 exact identity/ACK mismatch (including
// ANY altered embedded GSP1 byte), -3 invalid outcome lanes, -4 API/capacity/
// unready, -5 unsupported wire bound. Expected plan validation keeps GSP1
// errors. Valid changed outcome data may decode but cannot ACK a different
// outstanding receipt. All rejection paths leave the declared destination
// and outstanding receipt/context unchanged. Scratch74136B is private and may
// change. All readable/writable extents must be valid, stable and disjoint;
// no concurrent mutation or reuse during any call. No retained scratch pointers.

/// Explicit portable outcome receipt wire version.
fn std_trow_migration_outcome_wire_version()->int = 1;

/// Exact pointer-free signed-lane record extent.
fn std_trow_migration_outcome_wire_record_size()->int = 192;

/// Exact fixed GSO1 header extent, excluding embedded GSP1 identity.
fn std_trow_migration_outcome_wire_header_size()->int = 196;

/// Exact attainable GSO1 upper bound.
fn std_trow_migration_outcome_wire_max_bytes()->int = 73689;

/// Exact caller-owned bounded scratch extent, including canonical plan bytes.
fn std_trow_migration_outcome_wire_scratch_size()->int = 74136;

/// Exact independently supplied identity specification extent.
fn std_trow_migration_outcome_wire_spec_size()->int = 32;

/// Initialize geometry and expected stream token; plan validated during each operation.
effect(mmap) fn std_trow_migration_outcome_wire_spec_init(spec:int,p:int,n:int,pair:int,stream:int)->int =
  spec==0 || p==0 || n<64 || n>86080 || pair==0 || stream==0 ? -4 :
  let a=trow_put(spec,0,p) in let b=trow_put(a,8,n) in
  let d=trow_put(b,16,pair) in trow_put(d,24,stream)&0;

/// Check both exact schema lanes, native extent and caller's expected stream token.
effect(mmap) fn ow_identity(r:int,spec:int)->bool =
  let p=buf_u64(spec,0) in
  buf_u64(r,104)==buf_u64(p,32) && buf_u64(r,112)==buf_u64(p,40) &&
  buf_u64(r,120)==buf_u64(p,16) && buf_u64(r,128)==buf_u64(p,24) &&
  buf_u64(r,136)==buf_u64(spec,24) && buf_u64(r,144)==buf_u64(spec,8);

/// Exact nonnegative absolute coordinate span without signed overflow.
fn ow_span(start:int,n:int)->bool = start>=0 && n>=0 && n<=9223372036854775807-start;

/// Validated full source frame has known row and physical arena extent.
effect(mmap) fn ow_source(r:int)->bool =
  buf_u64(r,40)>=0 && buf_u64(r,56)>0 && buf_u64(r,176)>=0 && buf_u64(r,176)<=buf_u64(r,56);

/// Accepted output submission has an exact positive total and bounded arena.
effect(mmap) fn ow_submitted(r:int)->bool =
  buf_u64(r,80)>0 && buf_u64(r,184)>=0 && buf_u64(r,184)<=buf_u64(r,80);

/// Absent output submission cannot claim emitted bytes or projected arena.
effect(mmap) fn ow_no_output(r:int)->bool =
  buf_u64(r,72)==0 && buf_u64(r,80)==0 && buf_u64(r,184)==-1;

/// Source not validated: no synthetic row number or source arena extent.
effect(mmap) fn ow_no_source(r:int)->bool = buf_u64(r,40)==-1 && buf_u64(r,176)==-1;

/// Validate phase-specific typed terminal outcome without inventing rollback.
/// Phase3 admits exact submit rejection or defensive post-submit invariant
/// failure (actual emitted prefix remains recorded, even if all bytes left).
effect(mmap) fn ow_terminal(r:int,k:int,st:int,phase:int)->bool =
  st>=0 || st< -5 || phase<1 || phase>4 ||
    buf_u64(r,96)!=buf_u64(r,64)+buf_u64(r,72) ? false :
  let v=buf_u64(r,152) in let p=buf_u64(r,160) in let d=buf_u64(r,168) in
  phase==1 ?
    ow_no_source(r) && ow_no_output(r) && v==k && p==k && d==k &&
      buf_u64(r,88)==buf_u64(r,48)+buf_u64(r,56) :
  phase==3 && ow_no_source(r) ?
    st==-5 && ow_no_output(r) && v==k && p==k && d==k &&
      buf_u64(r,88)==buf_u64(r,48)+buf_u64(r,56) :
  k==9223372036854775807 || ow_source(r)==false || v!=k+1 || buf_u64(r,88)!=buf_u64(r,48) ? false :
  phase==2 ? ow_no_output(r) && p==k && d==k :
  phase==3 ? (ow_no_output(r) ? p==k && d==k :
    ow_submitted(r) && p==k+1 && (d==k || (d==k+1 && buf_u64(r,72)==buf_u64(r,80)))) :
  st==-1 && ow_submitted(r) && p==k+1 && d==k && buf_u64(r,72)<buf_u64(r,80);

/// Validate exact lane domain and all outcome/offset/count relationships.
effect(mmap) fn ow_outcome(r:int)->bool =
  let k=buf_u64(r,32) in let kind=buf_u64(r,8) in
  let st=buf_u64(r,16) in let ph=buf_u64(r,24) in
  let total=buf_u64(r,80) in let emitted=buf_u64(r,72) in
  buf_u64(r,0)!=1 || k<0 || ow_span(buf_u64(r,48),buf_u64(r,56))==false ||
    ow_span(buf_u64(r,64),total)==false || emitted<0 || emitted>total ? false :
  kind==1 ?
    k<9223372036854775807 && st==0 && ph==0 && ow_source(r) && ow_submitted(r) &&
      emitted==total && buf_u64(r,88)==-1 && buf_u64(r,96)==-1 &&
      buf_u64(r,152)==k+1 && buf_u64(r,160)==k+1 && buf_u64(r,168)==k+1 :
  kind==2 && ow_terminal(r,k,st,ph);

/// Verify the independently provided exact plan and obtain canonical GSP1 length.
effect(mmap) fn ow_plan_measure(c:int,spec:int)->int =
  c==0 || spec==0 || c==spec ? -4 :
  let p=buf_u64(spec,0) in let n=buf_u64(spec,8) in let pair=buf_u64(spec,16) in
  p==0 || n<64 || n>86080 || pair==0 || buf_u64(spec,24)==0 ? -4 :
  std_trow_projection_wire_measure(c,p,n,pair);

/// Measure complete canonical pointer-free record and exact identity without destination writes.
effect(mmap) fn std_trow_migration_outcome_wire_measure(c:int,r:int,spec:int)->int =
  r==0 || r==c ? -4 :
  let n=ow_plan_measure(c,spec) in
  n<0 ? n : ow_identity(r,spec)==false ? -2 : ow_outcome(r)==false ? -3 : 196+n;

/// Canonical plan emission into private bounded scratch after exact complete preflight.
effect(mmap) fn ow_plan_bytes(c:int,spec:int,n:int)->int =
  let a=gp1_enc_pass(c,buf_u64(spec,0),c+640,n,1) in
  buf_u64(a,0)<0 ? buf_u64(a,0) : buf_u64(a,8);

/// Emit one exact LE64 signed-lane field; version implied by magic.
effect(mmap) fn ow_write_lane(out:int,i:int,r:int)->int =
  trow_put(out,12+8*i,buf_u64(r,8+8*i));

/// Atomic canonical GSO1 encode, strict complete record and capacity preflight.
effect(mmap) fn std_trow_migration_outcome_wire_encode(c:int,r:int,spec:int,out:int,cap:int)->int =
  c==0 || out==0 || out==c || cap<0 ? -4 :
  let need=std_trow_migration_outcome_wire_measure(c,r,spec) in
  need<0 ? need : cap<need ? -4 :
  let n=need-196 in let got=ow_plan_bytes(c,spec,n) in got!=n ? -5 :
  let a=buf_set_byte(out+(got&0),0,71) in let b=buf_set_byte(out+(a&0),1,83) in
  let d=buf_set_byte(out+(b&0),2,79) in let e=buf_set_byte(out+(d&0),3,49) in
  let f=trow_put(out+(e&0),4,n) in let g=iterate(ow_write_lane,23,f,r) in
  need+(buf_copy(g+196,c+640,n)&0);

/// Decode one exact LE64 field into private pointer-free staged record.
effect(mmap) fn ow_read_lane(r:int,i:int,wire:int)->int = trow_put(r,8+8*i,buf_u64(wire,12+8*i));

/// Exact byte-for-byte GSP1 compare, not a potentially colliding digest.
effect(mmap) fn ow_equal(ok:int,i:int,a:int,b:int)->int =
  ok==1 && (buf_byte(a,i)&255)==(buf_byte(b,i)&255) ? 1 : 0;

/// Strict complete decode preflight; private record at c+416 only on valid result.
effect(mmap) fn ow_decode(c:int,wire:int,n:int,spec:int)->int =
  c==0 || n<0 || (n>0 && wire==0) || wire==c ? -4 :
  n>73689 ? -5 : n<196 ? -1 :
  (buf_byte(wire,0)&255)!=71 || (buf_byte(wire,1)&255)!=83 ||
  (buf_byte(wire,2)&255)!=79 || (buf_byte(wire,3)&255)!=49 ? -1 :
  let len=buf_u64(wire,4) in len<1 || len>73493 || len!=n-196 ? -1 :
  let expected=ow_plan_measure(c,spec) in expected<0 ? expected : expected!=len ? -2 :
  let r=trow_put(c+416,0,1) in let a=iterate(ow_read_lane,23,r,wire) in
  ow_identity(a,spec)==false ? -2 : ow_outcome(a)==false ? -3 :
  let got=ow_plan_bytes(c,spec,len) in got!=len ? -5 :
  iterate(ow_equal,len,1,c+640,wire+196)==1 ? 0 : -2;

/// Strict bound decode; commit exact pointer-free record only after entire identity matches.
effect(mmap) fn std_trow_migration_outcome_wire_decode(c:int,wire:int,n:int,spec:int,out:int,cap:int)->int =
  out==0 || out==c || cap<192 ? -4 :
  let rc=ow_decode(c,wire,n,spec) in rc<0 ? rc : 192+(buf_copy(out,c+416,192)&0);

/// Verify actual outstanding native receipt refers to the owned identity snapshot.
effect(mmap) fn ow_receipt(c:int)->int =
  let r=std_trow_migration_receipts_receipt(c) in
  r==0 || buf_u64(r,136)!=std_trow_migration_receipts_identity(c) ||
    buf_u64(r,144)!=std_trow_migration_receipts_identity_length(c) ? 0 : r;

/// Capture current native outcome as exact pointer-free record, without ACK or mutation.
effect(mmap) fn std_trow_migration_outcome_wire_snapshot(c:int,stream:int,out:int,cap:int)->int =
  c==0 || stream==0 || out==0 || cap<192 || out==c ? -4 :
  let r=ow_receipt(c) in r==0 || r==out ? -4 :
  ow_outcome(r)==false ? -3 :
  let cp=buf_copy(out,r,192) in 192+(trow_put(out+(cp&0),136,stream)&0);

/// Compare every portable lane including expected stream, substituting no native address.
effect(mmap) fn ow_ack_lane(ok:int,i:int,r:int,original:int,stream:int)->int =
  ok==1 && buf_u64(r,8*i)==(i==17 ? stream : buf_u64(original,8*i)) ? 1 : 0;

/// Explicit exact cross-caller ACK, requiring independently supplied stream token.
/// Reject stale/duplicate/changed receipt even if independently canonical;
/// no mutation until complete canonical identity and all outcome lanes match.
effect(mmap) fn std_trow_migration_outcome_wire_ack(scratch:int,c:int,stream:int,wire:int,n:int)->int =
  scratch==0 || c==0 || scratch==c || stream==0 ? -4 :
  let r=ow_receipt(c) in r==0 ? -4 :
  let spec=scratch+608 in let init=std_trow_migration_outcome_wire_spec_init(spec,
    std_trow_migration_receipts_identity(c),std_trow_migration_receipts_identity_length(c),
    std_trow_migration_receipts_schema_pair(c),stream) in init!=0 ? init :
  let rc=ow_decode(scratch+(init&0),wire,n,spec) in rc!=0 ? rc :
  iterate(ow_ack_lane,24,1,scratch+416,r,stream)!=1 ? -2 : std_trow_migration_receipts_ack(c);
