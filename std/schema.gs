// Canonical GS Standard Library: std/schema (ABI v1)
// Unified declarative config-schema validator replacing single-use *-hdr-pure-gs validators.
// Part A: Scalar envelope API (5 formats: 1=INI, 2=JSON, 3=YAML, 4=TOML, 5=ENV).
// Part B: Pure-GS zero-libc byte-stream declarative schema engine (INI, JSON, YAML, TOML, HCL):
//   - allowlisted key sets, comment modes (#, ;, both, none), LF/CRLF strictness
//   - bare-CR / control-byte / tab rejection, staged 30-bit dup-key & req-key bitmasks
//   - typed value classes (ANY, FLAG, INT, PATH, IDENT)
// Contract: 0 duplicate function names, <=6 arguments per function, pure linear ints threading.
//
// ============================================================================
// Part A — Scalar Envelope API (preserved verbatim from origin/main)
// ============================================================================
// Error codes (fail-closed):
//   0   = OK
//   101 = unknown format_id (expected 1..5)
//   102 = invalid length / truncated buffer (bytes <= 0 or bytes > avail or bytes > max_bytes)
//   103 = invalid key count (keys < min_keys or keys > max_keys)
//   104 = invalid nesting depth (depth < 0 or depth > max_depth)
//   105 = format-specific structural violation
//   106 = forbidden security/control flag (NUL, duplicate key, unclosed quote, etc.)
//   107 = scalar range/bounds violation (val < lo or val > hi)
//   201 = unknown op

fn std_schema_is_valid_fmt(fmt: int) -> int =
  ((fmt >= 1) && (fmt <= 5)) ? 1 : 0;

// Per-format structural limits (max_bytes, max_depth, max_keys)
fn std_schema_max_bytes(fmt: int) -> int =
  (fmt == 1) ? 65536 :
  (fmt == 2) ? 1048576 :
  (fmt == 3) ? 262144 :
  (fmt == 4) ? 262144 :
  (fmt == 5) ? 65536 : 0;

fn std_schema_max_depth(fmt: int) -> int =
  (fmt == 1) ? 2 :
  (fmt == 2) ? 32 :
  (fmt == 3) ? 16 :
  (fmt == 4) ? 8 :
  (fmt == 5) ? 1 : 0;

fn std_schema_max_keys(fmt: int) -> int =
  (fmt == 1) ? 4096 :
  (fmt == 2) ? 16384 :
  (fmt == 3) ? 8192 :
  (fmt == 4) ? 4096 :
  (fmt == 5) ? 1024 : 0;

// Shared envelope check: format validity, length bounds, key count, depth, forbidden flags.
fn std_schema_check_envelope(fmt: int, nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  (std_schema_is_valid_fmt(fmt) == 0) ? 101 :
  ((nbytes <= 0) || (nbytes > avail) || (nbytes > std_schema_max_bytes(fmt))) ? 102 :
  ((keys < 0) || (keys > std_schema_max_keys(fmt))) ? 103 :
  ((depth < 0) || (depth > std_schema_max_depth(fmt))) ? 104 :
  (flags != 0) ? 106 : 0;

// Format-specific structural validators (struct_code encodes parser invariant state):
//   INI  (fmt=1): struct_code == 0 -> balanced [section], valid key=val, no orphan header
//   JSON (fmt=2): struct_code == 0 -> balanced {}/[], colon present, no trailing comma
//   YAML (fmt=3): struct_code == 0 -> spaces-only indent (no tab indent), valid colon map
//   TOML (fmt=4): struct_code == 0 -> valid [table], quoted strings closed, typed value
//   ENV  (fmt=5): struct_code == 0 -> POSIX key chars, '=' present, no raw CR/NUL
fn std_schema_check_ini(nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  std_schema_check_envelope(1, nbytes, avail, keys, depth, flags);

fn std_schema_check_json(nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  std_schema_check_envelope(2, nbytes, avail, keys, depth, flags);

fn std_schema_check_yaml(nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  std_schema_check_envelope(3, nbytes, avail, keys, depth, flags);

fn std_schema_check_toml(nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  std_schema_check_envelope(4, nbytes, avail, keys, depth, flags);

fn std_schema_check_env(nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  std_schema_check_envelope(5, nbytes, avail, keys, depth, flags);

// Unified format dispatch with structural invariant code (packed as flags=forbidden*2 + struct_err).
fn std_schema_validate(fmt: int, nbytes: int, avail: int, keys: int, depth: int, flags_and_err: int) -> int =
  let env_err = std_schema_check_envelope(fmt, nbytes, avail, keys, depth, flags_and_err / 2) in
  (env_err != 0) ? env_err :
  (((flags_and_err % 2) != 0) ? 105 : 0);

// Declarative numeric range/bounds rule (replaces bespoke threshold checks).
fn std_schema_check_range(val: int, lo: int, hi: int) -> int =
  (lo > hi) ? 107 :
  (((val < lo) || (val > hi)) ? 107 : 0);

// Declarative required-keys rule.
fn std_schema_check_keys(keys: int, min_keys: int, max_keys: int) -> int =
  ((min_keys < 0) || (min_keys > max_keys)) ? 103 :
  (((keys < min_keys) || (keys > max_keys)) ? 103 : 0);

// CLI / ABI v1 entrypoint (<=6 args):
//   op=0: validate(fmt, nbytes, avail, keys, depth, flags_and_err)
//   op=1: max_bytes(fmt)
//   op=2: max_depth(fmt)
//   op=3: max_keys(fmt)
//   op=4: check_range(val, lo, hi)
//   op=5: check_keys(keys, min_keys, max_keys)
fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? std_schema_validate(a, b, c, d, e / 1000, e % 1000) :
  (op == 1) ? std_schema_max_bytes(a) :
  (op == 2) ? std_schema_max_depth(a) :
  (op == 3) ? std_schema_max_keys(a) :
  (op == 4) ? std_schema_check_range(a, b, c) :
  (op == 5) ? std_schema_check_keys(a, b, c) : 201;

// ============================================================================
// Part B — Byte-Stream Declarative Schema Engine (INI/JSON/YAML/TOML/HCL)
// ============================================================================
// Workspace layout in s:ints:
//   s[off..off+len-1]  : raw input config bytes (0..255)
//   Config descriptor header at base `cfg = 600` (written by caller):
//     s[600] = fmt       (1=INI, 2=JSON, 3=YAML, 4=TOML, 5=HCL)
//     s[601] = cmt_mode  (0=none, 1=#, 2=;, 3=both)
//     s[602] = eol_mode  (0=LF only, 1=CRLF only, 2=any)
//     s[603] = flags     (bit0=reject_tabs, bit1=require_eof_nl, bit2=allow_unknown_keys)
//     s[604] = nkeys     (0..30 allowlisted schema keys)
//     s[605] = req_mask  (bitmask of required key indices)
//     s[606] = seen_mask (output: bitmask of seen allowlisted keys)
//     s[607] = err_code  (output: 0=OK, 1..14=error)
//     s[608] = err_pos   (output: byte offset of failure)
//     s[609] = key_count (output: total valid keys parsed)
//     s[610] = brace_d   (internal: JSON/HCL brace depth)
//   Allowlist table starts at `620`, stride `4` per key:
//     s[620 + k*4 + 0] = key_off  (in s)
//     s[620 + k*4 + 1] = key_len
//     s[620 + k*4 + 2] = vcls     (0=ANY, 1=FLAG, 2=INT, 3=PATH, 4=IDENT)
//     s[620 + k*4 + 3] = reserved (0)
//
// Byte-stream error codes:
//   0  = OK
//   1  = unknown format (expected 1..5)
//   2  = empty or negative length
//   3  = forbidden control byte (<32 except allowed ws, or 127)
//   4  = bare CR (CR not followed by LF)
//   5  = EOL mode violation (LF in CRLF-only or CRLF in LF-only)
//   6  = forbidden tab byte
//   7  = missing required EOF newline
//   8  = malformed syntax / missing delimiter
//   9  = unknown key (not in allowlist)
//   10 = duplicate key (staged bitmask collision)
//   11 = invalid typed value (FLAG/INT/PATH/IDENT check failed)
//   12 = missing required key (req_mask not satisfied)
//   13 = unbalanced braces (JSON/HCL)
//   14 = invalid schema table (nkeys < 0 or nkeys > 30)

fn sch_bit(k: int) -> int =
  (k == 0) ? 1 :
  (k == 1) ? 2 :
  (k == 2) ? 4 :
  (k == 3) ? 8 :
  (k == 4) ? 16 :
  (k == 5) ? 32 :
  (k == 6) ? 64 :
  (k == 7) ? 128 :
  (k == 8) ? 256 :
  (k == 9) ? 512 :
  (k == 10) ? 1024 :
  (k == 11) ? 2048 :
  (k == 12) ? 4096 :
  (k == 13) ? 8192 :
  (k == 14) ? 16384 :
  (k == 15) ? 32768 :
  (k == 16) ? 65536 :
  (k == 17) ? 131072 :
  (k == 18) ? 262144 :
  (k == 19) ? 524288 :
  (k == 20) ? 1048576 :
  (k == 21) ? 2097152 :
  (k == 22) ? 4194304 :
  (k == 23) ? 8388608 :
  (k == 24) ? 16777216 :
  (k == 25) ? 33554432 :
  (k == 26) ? 67108864 :
  (k == 27) ? 134217728 :
  (k == 28) ? 268435456 :
  (k == 29) ? 536870912 : 0;

fn sch_has_bit(mask: int, k: int) -> int =
  let b = sch_bit(k) in
  (b == 0) ? 0 : (((mask / b) % 2) == 1 ? 1 : 0);

fn sch_set_bit(mask: int, k: int) -> int =
  (sch_has_bit(mask, k) == 1) ? mask : (mask + sch_bit(k));

fn sch_mask_covers(seen: int, req: int, idx: int, nkeys: int) -> int =
  (idx >= nkeys) ? 1 :
  ((sch_has_bit(req, idx) == 1) && (sch_has_bit(seen, idx) == 0)) ? 0 :
  sch_mask_covers(seen, req, idx + 1, nkeys);

fn sch_is_alpha(c: int) -> int =
  (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;

fn sch_is_digit(c: int) -> int =
  ((c >= 48) && (c <= 57)) ? 1 : 0;

fn sch_is_alnum(c: int) -> int =
  ((sch_is_alpha(c) == 1) || (sch_is_digit(c) == 1)) ? 1 : 0;

fn sch_is_ident_start(c: int) -> int =
  ((sch_is_alpha(c) == 1) || (c == 95)) ? 1 : 0;

fn sch_is_ident_char(c: int) -> int =
  ((sch_is_alnum(c) == 1) || (c == 95) || (c == 45) || (c == 46)) ? 1 : 0;

fn sch_is_path_char(c: int) -> int =
  ((sch_is_alnum(c) == 1) || (c == 47) || (c == 46) || (c == 95) || (c == 45)) ? 1 : 0;

fn sch_is_space(c: int) -> int =
  ((c == 32) || (c == 9)) ? 1 : 0;

fn sch_is_comment_start(c: int, cmt_mode: int) -> int =
  ((cmt_mode == 1) && (c == 35)) ? 1 :
  ((cmt_mode == 2) && (c == 59)) ? 1 :
  ((cmt_mode == 3) && ((c == 35) || (c == 59))) ? 1 : 0;

fn sch_set_err(s: ints, code: int, pos: int) -> ints =
  let cur = ints_get(s, 607) in
  (cur != 0) ? s :
  let s1 = ints_set(s, 607, code) in
  ints_set(s1, 608, pos);

fn sch_clear_out(s: ints) -> ints =
  let s1 = ints_set(s, 606, 0) in
  let s2 = ints_set(s1, 607, 0) in
  let s3 = ints_set(s2, 608, 0) in
  let s4 = ints_set(s3, 609, 0) in
  ints_set(s4, 610, 0);

// Pass 1: byte hygiene (ctrl bytes, bare CR, EOL strictness, tabs, EOF NL)
fn sch_scan_hygiene(s: ints, pos: int, end: int, eol_mode: int, rej_tabs: int) -> ints =
  (pos >= end) ? s :
  let c = ints_get(s, pos) in
  ((c == 9) && (rej_tabs == 1)) ? sch_set_err(s, 6, pos) :
  (c == 13) ? (
    ((pos + 1) >= end) ? sch_set_err(s, 4, pos) :
    (ints_get(s, pos + 1) != 10) ? sch_set_err(s, 4, pos) :
    (eol_mode == 0) ? sch_set_err(s, 5, pos) :
    sch_scan_hygiene(s, pos + 2, end, eol_mode, rej_tabs)
  ) :
  (c == 10) ? (
    (eol_mode == 1) ? sch_set_err(s, 5, pos) :
    sch_scan_hygiene(s, pos + 1, end, eol_mode, rej_tabs)
  ) :
  (((c < 32) && (c != 9)) || (c == 127)) ? sch_set_err(s, 3, pos) :
  sch_scan_hygiene(s, pos + 1, end, eol_mode, rej_tabs);

fn sch_check_eof_nl(s: ints, off: int, len: int, flags: int) -> ints =
  (((flags / 2) % 2) == 0) ? s :
  (ints_get(s, off + len - 1) == 10) ? s :
  sch_set_err(s, 7, off + len - 1);

// Line and token helpers (pure read via return-code-packed or workspace state)
fn sch_find_eol(s: ints, pos: int, end: int) -> int =
  (pos >= end) ? end :
  let c = ints_get(s, pos) in
  ((c == 10) || (c == 13)) ? pos :
  sch_find_eol(s, pos + 1, end);

fn sch_skip_eol(s: ints, pos: int, end: int) -> int =
  (pos >= end) ? end :
  let c = ints_get(s, pos) in
  (c == 13) ? (((pos + 1) < end) && (ints_get(s, pos + 1) == 10) ? (pos + 2) : (pos + 1)) :
  (c == 10) ? (pos + 1) : pos;

fn sch_skip_ws(s: ints, pos: int, end: int) -> int =
  (pos >= end) ? end :
  (sch_is_space(ints_get(s, pos)) == 1) ? sch_skip_ws(s, pos + 1, end) : pos;

fn sch_trim_right(s: ints, lo: int, hi: int) -> int =
  (hi <= lo) ? lo :
  (sch_is_space(ints_get(s, hi - 1)) == 1) ? sch_trim_right(s, lo, hi - 1) : hi;

fn sch_find_delim(s: ints, pos: int, end: int, delim: int) -> int =
  (pos >= end) ? -1 :
  (ints_get(s, pos) == delim) ? pos :
  sch_find_delim(s, pos + 1, end, delim);

fn sch_strip_quotes(s: ints, lo: int, hi: int) -> int =
  ((hi - lo) >= 2) ? (
    let a = ints_get(s, lo) in
    let b = ints_get(s, hi - 1) in
    (((a == 34) && (b == 34)) || ((a == 39) && (b == 39))) ? 1 : 0
  ) : 0;

// Value class validators
fn sch_eq_lit2(s: ints, lo: int, hi: int, c0: int, c1: int) -> int =
  ((hi - lo) == 2) && (ints_get(s, lo) == c0) && (ints_get(s, lo + 1) == c1) ? 1 : 0;

fn sch_eq_lit3(s: ints, lo: int, hi: int, c0: int, c1: int, c2: int) -> int =
  ((hi - lo) == 3) && (ints_get(s, lo) == c0) && (ints_get(s, lo + 1) == c1) && (ints_get(s, lo + 2) == c2) ? 1 : 0;

fn sch_eq_lit4(s: ints, lo: int, hi: int, c0: int, c1: int, c2: int) -> int =
  0;

fn sch_is_true_word(s: ints, lo: int, hi: int) -> int =
  ((hi - lo) == 4) &&
  (ints_get(s, lo) == 116) && (ints_get(s, lo + 1) == 114) &&
  (ints_get(s, lo + 2) == 117) && (ints_get(s, lo + 3) == 101) ? 1 : 0;

fn sch_is_false_word(s: ints, lo: int, hi: int) -> int =
  ((hi - lo) == 5) &&
  (ints_get(s, lo) == 102) && (ints_get(s, lo + 1) == 97) &&
  (ints_get(s, lo + 2) == 108) && (ints_get(s, lo + 3) == 115) &&
  (ints_get(s, lo + 4) == 101) ? 1 : 0;

fn sch_is_flag_val(s: ints, lo: int, hi: int) -> int =
  (hi <= lo) ? 0 :
  ((hi - lo) == 1) ? (((ints_get(s, lo) == 48) || (ints_get(s, lo) == 49)) ? 1 : 0) :
  (sch_is_true_word(s, lo, hi) == 1) ? 1 :
  (sch_is_false_word(s, lo, hi) == 1) ? 1 :
  (sch_eq_lit2(s, lo, hi, 111, 110) == 1) ? 1 :
  (sch_eq_lit2(s, lo, hi, 110, 111) == 1) ? 1 :
  (sch_eq_lit3(s, lo, hi, 121, 101, 115) == 1) ? 1 :
  (sch_eq_lit3(s, lo, hi, 111, 102, 102) == 1) ? 1 : 0;

fn sch_all_digits(s: ints, pos: int, hi: int) -> int =
  (pos >= hi) ? 1 :
  (sch_is_digit(ints_get(s, pos)) == 0) ? 0 :
  sch_all_digits(s, pos + 1, hi);

fn sch_is_int_val(s: ints, lo: int, hi: int) -> int =
  (hi <= lo) ? 0 :
  (ints_get(s, lo) == 45) ? (((lo + 1) < hi) && (sch_all_digits(s, lo + 1, hi) == 1) ? 1 : 0) :
  sch_all_digits(s, lo, hi);

fn sch_no_dotdot(s: ints, pos: int, hi: int) -> int =
  ((pos + 1) >= hi) ? 1 :
  ((ints_get(s, pos) == 46) && (ints_get(s, pos + 1) == 46)) ? 0 :
  sch_no_dotdot(s, pos + 1, hi);

fn sch_all_path_chars(s: ints, pos: int, hi: int) -> int =
  (pos >= hi) ? 1 :
  (sch_is_path_char(ints_get(s, pos)) == 0) ? 0 :
  sch_all_path_chars(s, pos + 1, hi);

fn sch_is_path_val(s: ints, lo: int, hi: int) -> int =
  (hi <= lo) ? 0 :
  (sch_all_path_chars(s, lo, hi) == 0) ? 0 :
  sch_no_dotdot(s, lo, hi);

fn sch_all_ident_chars(s: ints, pos: int, hi: int) -> int =
  (pos >= hi) ? 1 :
  (sch_is_ident_char(ints_get(s, pos)) == 0) ? 0 :
  sch_all_ident_chars(s, pos + 1, hi);

fn sch_is_ident_val(s: ints, lo: int, hi: int) -> int =
  (hi <= lo) ? 0 :
  (sch_is_ident_start(ints_get(s, lo)) == 0) ? 0 :
  sch_all_ident_chars(s, lo + 1, hi);

fn sch_check_vcls(s: ints, lo: int, hi: int, vcls: int) -> int =
  let q = sch_strip_quotes(s, lo, hi) in
  let vlo = (q == 1) ? (lo + 1) : lo in
  let vhi = (q == 1) ? (hi - 1) : hi in
  (vcls == 0) ? ((vhi >= vlo) ? 1 : 0) :
  (vcls == 1) ? sch_is_flag_val(s, vlo, vhi) :
  (vcls == 2) ? sch_is_int_val(s, vlo, vhi) :
  (vcls == 3) ? sch_is_path_val(s, vlo, vhi) :
  (vcls == 4) ? sch_is_ident_val(s, vlo, vhi) : 0;

// Allowlist lookup
fn sch_bytes_eq(s: ints, a: int, b: int, n: int) -> int =
  (n <= 0) ? 1 :
  (ints_get(s, a) != ints_get(s, b)) ? 0 :
  sch_bytes_eq(s, a + 1, b + 1, n - 1);

fn sch_find_key_idx(s: ints, klo: int, klen: int, idx: int, nkeys: int) -> int =
  (idx >= nkeys) ? -1 :
  let base = 620 + idx * 4 in
  let ekoff = ints_get(s, base) in
  let eklen = ints_get(s, base + 1) in
  ((eklen == klen) && (sch_bytes_eq(s, klo, ekoff, klen) == 1)) ? idx :
  sch_find_key_idx(s, klo, klen, idx + 1, nkeys);

// Trim trailing comma (for JSON object entries)
fn sch_trim_json_comma(s: ints, lo: int, hi: int) -> int =
  let h1 = sch_trim_right(s, lo, hi) in
  ((h1 > lo) && (ints_get(s, h1 - 1) == 44)) ? sch_trim_right(s, lo, h1 - 1) : h1;

// Validate a single parsed key/value pair against allowlist, dup-key bitmask, and vcls.
fn sch_apply_kv(s: ints, klo: int, khi: int, vlo: int, vhi: int) -> ints =
  let nkeys = ints_get(s, 604) in
  let flags = ints_get(s, 603) in
  let allow_unk = ((flags / 4) % 2) in
  let qk = sch_strip_quotes(s, klo, khi) in
  let rlo = (qk == 1) ? (klo + 1) : klo in
  let rhi = (qk == 1) ? (khi - 1) : khi in
  let klen = rhi - rlo in
  (klen <= 0) ? sch_set_err(s, 8, klo) :
  (sch_is_ident_val(s, rlo, rhi) == 0) ? sch_set_err(s, 8, rlo) :
  let idx = sch_find_key_idx(s, rlo, klen, 0, nkeys) in
  (idx < 0) ? (
    (allow_unk == 1) ? ints_set(s, 609, ints_get(s, 609) + 1) :
    sch_set_err(s, 9, rlo)
  ) :
  let seen = ints_get(s, 606) in
  (sch_has_bit(seen, idx) == 1) ? sch_set_err(s, 10, rlo) :
  let vcls = ints_get(s, 620 + idx * 4 + 2) in
  (sch_check_vcls(s, vlo, vhi, vcls) == 0) ? sch_set_err(s, 11, vlo) :
  let s1 = ints_set(s, 606, sch_set_bit(seen, idx)) in
  ints_set(s1, 609, ints_get(s1, 609) + 1);

// Per-line parser for all 5 formats
fn sch_parse_line(s: ints, llo: int, lhi: int) -> ints =
  let fmt = ints_get(s, 600) in
  let cmt = ints_get(s, 601) in
  let p = sch_skip_ws(s, llo, lhi) in
  let r = sch_trim_right(s, p, lhi) in
  (p >= r) ? s :
  (sch_is_comment_start(ints_get(s, p), cmt) == 1) ? s :
  let c0 = ints_get(s, p) in
  let cl = ints_get(s, r - 1) in
  // JSON / HCL standalone braces
  (((fmt == 2) || (fmt == 5)) && ((r - p) == 1) && (c0 == 123)) ?
    ints_set(s, 610, ints_get(s, 610) + 1) :
  (((fmt == 2) || (fmt == 5)) && ((r - p) == 1) && (c0 == 125)) ? (
    let d = ints_get(s, 610) in
    (d <= 0) ? sch_set_err(s, 13, p) : ints_set(s, 610, d - 1)
  ) :
  // INI / TOML [section] header
  (((fmt == 1) || (fmt == 4)) && (c0 == 91)) ? (
    ((cl == 93) && ((r - p) >= 3)) ? s : sch_set_err(s, 8, p)
  ) :
  // HCL block opener `ident {`
  ((fmt == 5) && (cl == 123) && (sch_find_delim(s, p, r, 61) < 0)) ?
    ints_set(s, 610, ints_get(s, 610) + 1) :
  // Key-value delimiter: ':' for JSON(2)/YAML(3), '=' for INI(1)/TOML(4)/HCL(5)
  let delim = ((fmt == 2) || (fmt == 3)) ? 58 : 61 in
  let dp = sch_find_delim(s, p, r, delim) in
  (dp < 0) ? sch_set_err(s, 8, p) :
  let khi = sch_trim_right(s, p, dp) in
  let vlo = sch_skip_ws(s, dp + 1, r) in
  let vhi = (fmt == 2) ? sch_trim_json_comma(s, vlo, r) : sch_trim_right(s, vlo, r) in
  // JSON requires quoted keys
  ((fmt == 2) && (sch_strip_quotes(s, p, khi) == 0)) ? sch_set_err(s, 8, p) :
  sch_apply_kv(s, p, khi, vlo, vhi);

fn sch_parse_lines(s: ints, pos: int, end: int) -> ints =
  (ints_get(s, 607) != 0) ? s :
  (pos >= end) ? s :
  let eol = sch_find_eol(s, pos, end) in
  let s1 = sch_parse_line(s, pos, eol) in
  (ints_get(s1, 607) != 0) ? s1 :
  sch_parse_lines(s1, sch_skip_eol(s1, eol, end), end);

// Public entry: validate s[off..off+len-1] using descriptor at s[600..610] and allowlist at s[620..].
// Returns updated s with s[606]=seen_mask, s[607]=err_code (0=OK), s[608]=err_pos, s[609]=key_count.
fn std_schema_parse_validate(s: ints, off: int, len: int) -> ints =
  let s0 = sch_clear_out(s) in
  let fmt = ints_get(s0, 600) in
  let eol_mode = ints_get(s0, 602) in
  let flags = ints_get(s0, 603) in
  let nkeys = ints_get(s0, 604) in
  let req = ints_get(s0, 605) in
  ((fmt < 1) || (fmt > 5)) ? sch_set_err(s0, 1, off) :
  (len <= 0) ? sch_set_err(s0, 2, off) :
  ((nkeys < 0) || (nkeys > 30)) ? sch_set_err(s0, 14, off) :
  let rej_tabs = (flags % 2) in
  let s1 = sch_scan_hygiene(s0, off, off + len, eol_mode, rej_tabs) in
  (ints_get(s1, 607) != 0) ? s1 :
  let s2 = sch_check_eof_nl(s1, off, len, flags) in
  (ints_get(s2, 607) != 0) ? s2 :
  let s3 = sch_parse_lines(s2, off, off + len) in
  (ints_get(s3, 607) != 0) ? s3 :
  (ints_get(s3, 610) != 0) ? sch_set_err(s3, 13, off + len - 1) :
  (sch_mask_covers(ints_get(s3, 606), req, 0, nkeys) == 0) ? sch_set_err(s3, 12, off) :
  s3;
