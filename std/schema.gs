// Canonical GS Standard Library: std/schema (ABI v1)
// Unified declarative config-schema validator replacing single-use *-hdr-pure-gs validators.
// Part A: Scalar envelope API (5 formats: 1=INI, 2=JSON, 3=YAML, 4=TOML, 5=ENV).
// Part B: Pure-GS zero-libc byte-stream declarative schema engine (INI, JSON, YAML, TOML, HCL):
//   - allowlisted key sets, comment modes (#, ;, both, none), LF/CRLF strictness
//   - bare-CR / control-byte / tab rejection, staged 30-bit dup-key & req-key bitmasks
//   - typed value classes (ANY, FLAG, INT, PATH, IDENT)
// Contract: 0 duplicate fn names, <=6 args/fn, 0 recursion (iterate-only), linear ints.
//
// ============================================================================
// Part A — Scalar Envelope API (preserved verbatim from origin/main)
// ============================================================================
fn std_schema_is_valid_fmt(fmt: int) -> int =
  ((fmt >= 1) && (fmt <= 5)) ? 1 : 0;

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

fn std_schema_check_envelope(fmt: int, nbytes: int, avail: int, keys: int, depth: int, flags: int) -> int =
  (std_schema_is_valid_fmt(fmt) == 0) ? 101 :
  ((nbytes <= 0) || (nbytes > avail) || (nbytes > std_schema_max_bytes(fmt))) ? 102 :
  ((keys < 0) || (keys > std_schema_max_keys(fmt))) ? 103 :
  ((depth < 0) || (depth > std_schema_max_depth(fmt))) ? 104 :
  (flags != 0) ? 106 : 0;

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

fn std_schema_validate(fmt: int, nbytes: int, avail: int, keys: int, depth: int, flags_and_err: int) -> int =
  let env_err = std_schema_check_envelope(fmt, nbytes, avail, keys, depth, flags_and_err / 2) in
  (env_err != 0) ? env_err :
  (((flags_and_err % 2) != 0) ? 105 : 0);

fn std_schema_check_range(val: int, lo: int, hi: int) -> int =
  (lo > hi) ? 107 :
  (((val < lo) || (val > hi)) ? 107 : 0);

fn std_schema_check_keys(keys: int, min_keys: int, max_keys: int) -> int =
  ((min_keys < 0) || (min_keys > max_keys)) ? 103 :
  (((keys < min_keys) || (keys > max_keys)) ? 103 : 0);


// ============================================================================
// Part B — Byte-Stream Declarative Schema Engine (INI/JSON/YAML/TOML/HCL)
// ============================================================================
fn sch_bit(k: int) -> int =
  (k == 0) ? 1 : (k == 1) ? 2 : (k == 2) ? 4 : (k == 3) ? 8 : (k == 4) ? 16 :
  (k == 5) ? 32 : (k == 6) ? 64 : (k == 7) ? 128 : (k == 8) ? 256 : (k == 9) ? 512 :
  (k == 10) ? 1024 : (k == 11) ? 2048 : (k == 12) ? 4096 : (k == 13) ? 8192 : (k == 14) ? 16384 :
  (k == 15) ? 32768 : (k == 16) ? 65536 : (k == 17) ? 131072 : (k == 18) ? 262144 : (k == 19) ? 524288 :
  (k == 20) ? 1048576 : (k == 21) ? 2097152 : (k == 22) ? 4194304 : (k == 23) ? 8388608 : (k == 24) ? 16777216 :
  (k == 25) ? 33554432 : (k == 26) ? 67108864 : (k == 27) ? 134217728 : (k == 28) ? 268435456 : (k == 29) ? 536870912 : 0;

fn sch_has_bit(mask: int, k: int) -> int =
  let b = sch_bit(k) in
  (b == 0) ? 0 : (((mask / b) % 2) == 1 ? 1 : 0);

fn sch_set_bit(mask: int, k: int) -> int =
  (sch_has_bit(mask, k) == 1) ? mask : (mask + sch_bit(k));

fn sch_mask_step(acc: int, i: int, packed: int) -> int =
  let seen = packed / 1073741824 in
  let req = packed % 1073741824 in
  (acc == 0) ? 0 :
  ((sch_has_bit(req, i) == 1) && (sch_has_bit(seen, i) == 0)) ? 0 : 1;

fn sch_mask_covers(seen: int, req: int, nkeys: int) -> int =
  iterate(sch_mask_step, nkeys, 1, seen * 1073741824 + req);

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
  let cur = ints_get(s, 607, 0) in
  (cur != 0) ? s : (
    let s1 = ints_set(s, 607, code) in
    ints_set(s1, 608, pos)
  );

fn sch_clear_out(s: ints) -> ints =
  let s1 = ints_set(s, 606, 0) in
  let s2 = ints_set(s1, 607, 0) in
  let s3 = ints_set(s2, 608, 0) in
  let s4 = ints_set(s3, 609, 0) in
  let s5 = ints_set(s4, 610, 0) in
  ints_set(s5, 618, 0);

// Pass 1: byte hygiene via iterate()
fn sch_hyg_step(s: ints, i: int, off: int) -> ints =
  (ints_get(s, 607, 0) != 0) ? s :
  (ints_get(s, 618, 0) == 1) ? ints_set(s, 618, 0) : (
    let pos = off + i in
    let end = ints_get(s, 614, 0) in
    let eol_mode = ints_get(s, 602, 0) in
    let rej_tabs = ints_get(s, 603, 0) % 2 in
    let c = ints_get(s, pos, 0) in
    ((c == 9) && (rej_tabs == 1)) ? sch_set_err(s, 6, pos) :
    (c == 13) ? (
      ((pos + 1) >= end) ? sch_set_err(s, 4, pos) :
      (ints_get(s, pos + 1, 0) != 10) ? sch_set_err(s, 4, pos) :
      (eol_mode == 0) ? sch_set_err(s, 5, pos) :
      ints_set(s, 618, 1)
    ) :
    (c == 10) ? ((eol_mode == 1) ? sch_set_err(s, 5, pos) : s) :
    (((c < 32) && (c != 9)) || (c == 127)) ? sch_set_err(s, 3, pos) : s
  );

fn sch_scan_hygiene(s: ints, off: int, len: int) -> ints =
  let s1 = ints_set(s, 614, off + len) in
  let s2 = ints_set(s1, 618, 0) in
  iterate(sch_hyg_step, len, s2, off);

fn sch_check_eof_nl(s: ints, off: int, len: int, flags: int) -> ints =
  (((flags / 2) % 2) == 0) ? s :
  (ints_get(s, off + len - 1, 0) == 10) ? s :
  sch_set_err(s, 7, off + len - 1);

// Line & token helpers (store result in s[611])
fn sch_eol_step(s: ints, i: int, pos: int) -> ints =
  (ints_get(s, 612, 0) == 1) ? s : (
    let c = ints_get(s, pos + i, 0) in
    ((c == 10) || (c == 13)) ? (
      let s1 = ints_set(s, 611, pos + i) in
      ints_set(s1, 612, 1)
    ) : s
  );

fn sch_find_eol(s: ints, pos: int, end: int) -> ints =
  let s1 = ints_set(s, 611, end) in
  let s2 = ints_set(s1, 612, 0) in
  iterate(sch_eol_step, end - pos, s2, pos);

fn sch_skip_eol_pos(s: ints, pos: int, end: int) -> int =
  (pos >= end) ? end : (
    let c = ints_get(s, pos, 0) in
    (c == 13) ? (((pos + 1) < end) && (ints_get(s, pos + 1, 0) == 10) ? (pos + 2) : (pos + 1)) :
    (c == 10) ? (pos + 1) : pos
  );

fn sch_skip_ws_step(s: ints, i: int, pos: int) -> ints =
  (ints_get(s, 612, 0) == 1) ? s :
  (sch_is_space(ints_get(s, pos + i, 0)) == 0) ? (
    let s1 = ints_set(s, 611, pos + i) in
    ints_set(s1, 612, 1)
  ) : s;

fn sch_skip_ws(s: ints, pos: int, end: int) -> ints =
  let s1 = ints_set(s, 611, end) in
  let s2 = ints_set(s1, 612, 0) in
  iterate(sch_skip_ws_step, end - pos, s2, pos);

fn sch_trim_r_step(s: ints, i: int, hi: int) -> ints =
  (ints_get(s, 612, 0) == 1) ? s : (
    let p = hi - 1 - i in
    (sch_is_space(ints_get(s, p, 0)) == 0) ? (
      let s1 = ints_set(s, 611, p + 1) in
      ints_set(s1, 612, 1)
    ) : s
  );

fn sch_trim_right(s: ints, lo: int, hi: int) -> ints =
  let s1 = ints_set(s, 611, lo) in
  let s2 = ints_set(s1, 612, 0) in
  iterate(sch_trim_r_step, hi - lo, s2, hi);

fn sch_delim_step(s: ints, i: int, pos: int) -> ints =
  (ints_get(s, 612, 0) == 1) ? s :
  (ints_get(s, pos + i, 0) == ints_get(s, 614, 0)) ? (
    let s1 = ints_set(s, 611, pos + i) in
    ints_set(s1, 612, 1)
  ) : s;

fn sch_find_delim(s: ints, pos: int, end: int, delim: int) -> ints =
  let s1 = ints_set(s, 611, -1) in
  let s2 = ints_set(s1, 612, 0) in
  let s3 = ints_set(s2, 614, delim) in
  iterate(sch_delim_step, end - pos, s3, pos);

fn sch_is_quoted(s: ints, lo: int, hi: int) -> int =
  ((hi - lo) >= 2) ? (
    let a = ints_get(s, lo, 0) in
    let b = ints_get(s, hi - 1, 0) in
    (((a == 34) && (b == 34)) || ((a == 39) && (b == 39))) ? 1 : 0
  ) : 0;

// Value class validators
fn sch_eq_lit2(s: ints, lo: int, hi: int, c0: int, c1: int) -> int =
  ((hi - lo) == 2) && (ints_get(s, lo, 0) == c0) && (ints_get(s, lo + 1, 0) == c1) ? 1 : 0;

fn sch_eq_lit3(s: ints, lo: int, hi: int, c0: int, c1: int, c2: int) -> int =
  ((hi - lo) == 3) && (ints_get(s, lo, 0) == c0) && (ints_get(s, lo + 1, 0) == c1) && (ints_get(s, lo + 2, 0) == c2) ? 1 : 0;

fn sch_is_true_word(s: ints, lo: int, hi: int) -> int =
  ((hi - lo) == 4) &&
  (ints_get(s, lo, 0) == 116) && (ints_get(s, lo + 1, 0) == 114) &&
  (ints_get(s, lo + 2, 0) == 117) && (ints_get(s, lo + 3, 0) == 101) ? 1 : 0;

fn sch_is_false_word(s: ints, lo: int, hi: int) -> int =
  ((hi - lo) == 5) &&
  (ints_get(s, lo, 0) == 102) && (ints_get(s, lo + 1, 0) == 97) &&
  (ints_get(s, lo + 2, 0) == 108) && (ints_get(s, lo + 3, 0) == 115) &&
  (ints_get(s, lo + 4, 0) == 101) ? 1 : 0;

fn sch_check_flag(s: ints, lo: int, hi: int) -> ints =
  let ok =
    (hi <= lo) ? 0 :
    ((hi - lo) == 1) ? (((ints_get(s, lo, 0) == 48) || (ints_get(s, lo, 0) == 49)) ? 1 : 0) :
    (sch_is_true_word(s, lo, hi) == 1) ? 1 :
    (sch_is_false_word(s, lo, hi) == 1) ? 1 :
    (sch_eq_lit2(s, lo, hi, 111, 110) == 1) ? 1 :
    (sch_eq_lit2(s, lo, hi, 110, 111) == 1) ? 1 :
    (sch_eq_lit3(s, lo, hi, 121, 101, 115) == 1) ? 1 :
    (sch_eq_lit3(s, lo, hi, 111, 102, 102) == 1) ? 1 : 0 in
  ints_set(s, 611, ok);

fn sch_digits_step(s: ints, i: int, lo: int) -> ints =
  (ints_get(s, 611, 0) == 0) ? s :
  (sch_is_digit(ints_get(s, lo + i, 0)) == 0) ? ints_set(s, 611, 0) : s;

fn sch_check_int(s: ints, lo: int, hi: int) -> ints =
  (hi <= lo) ? ints_set(s, 611, 0) : (
    let start = (ints_get(s, lo, 0) == 45) ? (lo + 1) : lo in
    (start >= hi) ? ints_set(s, 611, 0) : (
      let s1 = ints_set(s, 611, 1) in
      iterate(sch_digits_step, hi - start, s1, start)
    )
  );

fn sch_path_step(s: ints, i: int, lo: int) -> ints =
  (ints_get(s, 611, 0) == 0) ? s : (
    let c = ints_get(s, lo + i, 0) in
    (sch_is_path_char(c) == 0) ? ints_set(s, 611, 0) :
    ((i > 0) && (c == 46) && (ints_get(s, lo + i - 1, 0) == 46)) ? ints_set(s, 611, 0) : s
  );

fn sch_check_path(s: ints, lo: int, hi: int) -> ints =
  (hi <= lo) ? ints_set(s, 611, 0) : (
    let s1 = ints_set(s, 611, 1) in
    iterate(sch_path_step, hi - lo, s1, lo)
  );

fn sch_ident_step(s: ints, i: int, lo: int) -> ints =
  (ints_get(s, 611, 0) == 0) ? s :
  (sch_is_ident_char(ints_get(s, lo + i, 0)) == 0) ? ints_set(s, 611, 0) : s;

fn sch_check_ident(s: ints, lo: int, hi: int) -> ints =
  (hi <= lo) ? ints_set(s, 611, 0) :
  (sch_is_ident_start(ints_get(s, lo, 0)) == 0) ? ints_set(s, 611, 0) : (
    let s1 = ints_set(s, 611, 1) in
    iterate(sch_ident_step, hi - lo - 1, s1, lo + 1)
  );

fn sch_check_vcls(s: ints, lo: int, hi: int, vcls: int) -> ints =
  let q = sch_is_quoted(s, lo, hi) in
  let vlo = (q == 1) ? (lo + 1) : lo in
  let vhi = (q == 1) ? (hi - 1) : hi in
  (vcls == 0) ? ints_set(s, 611, (vhi >= vlo) ? 1 : 0) :
  (vcls == 1) ? sch_check_flag(s, vlo, vhi) :
  (vcls == 2) ? sch_check_int(s, vlo, vhi) :
  (vcls == 3) ? sch_check_path(s, vlo, vhi) :
  (vcls == 4) ? sch_check_ident(s, vlo, vhi) :
  ints_set(s, 611, 0);

// Allowlist lookup via iterate()
fn sch_eq_step(s: ints, i: int, a: int) -> ints =
  (ints_get(s, 619, 0) == 0) ? s :
  (ints_get(s, a + i, 0) != ints_get(s, ints_get(s, 615, 0) + i, 0)) ? ints_set(s, 619, 0) : s;

fn sch_find_key_step(s: ints, idx: int, klo: int) -> ints =
  (ints_get(s, 612, 0) == 1) ? s : (
    let klen = ints_get(s, 614, 0) in
    let base = 620 + idx * 4 in
    let ekoff = ints_get(s, base, 0) in
    let eklen = ints_get(s, base + 1, 0) in
    (eklen != klen) ? s : (
      let s1 = ints_set(s, 615, ekoff) in
      let s2 = ints_set(s1, 619, 1) in
      let s3 = iterate(sch_eq_step, klen, s2, klo) in
      (ints_get(s3, 619, 0) == 1) ? (
        let s4 = ints_set(s3, 611, idx) in
        ints_set(s4, 612, 1)
      ) : s3
    )
  );

fn sch_find_key_idx(s: ints, klo: int, klen: int) -> ints =
  let nkeys = ints_get(s, 604, 0) in
  let s1 = ints_set(s, 611, -1) in
  let s2 = ints_set(s1, 612, 0) in
  let s3 = ints_set(s2, 614, klen) in
  iterate(sch_find_key_step, nkeys, s3, klo);

fn sch_apply_kv(s: ints, klo: int, khi: int, vlo: int, vhi: int) -> ints =
  let allow_unk = ((ints_get(s, 603, 0) / 4) % 2) in
  let qk = sch_is_quoted(s, klo, khi) in
  let rlo = (qk == 1) ? (klo + 1) : klo in
  let rhi = (qk == 1) ? (khi - 1) : khi in
  let klen = rhi - rlo in
  (klen <= 0) ? sch_set_err(s, 8, klo) : (
    let si = sch_check_ident(s, rlo, rhi) in
    (ints_get(si, 611, 0) == 0) ? sch_set_err(si, 8, rlo) : (
      let sf = sch_find_key_idx(si, rlo, klen) in
      let idx = ints_get(sf, 611, 0) in
      (idx < 0) ? (
        (allow_unk == 1) ? ints_set(sf, 609, ints_get(sf, 609, 0) + 1) :
        sch_set_err(sf, 9, rlo)
      ) : (
        let seen = ints_get(sf, 606, 0) in
        (sch_has_bit(seen, idx) == 1) ? sch_set_err(sf, 10, rlo) : (
          let vcls = ints_get(sf, 620 + idx * 4 + 2, 0) in
          let sv = sch_check_vcls(sf, vlo, vhi, vcls) in
          (ints_get(sv, 611, 0) == 0) ? sch_set_err(sv, 11, vlo) : (
            let s1 = ints_set(sv, 606, sch_set_bit(seen, idx)) in
            ints_set(s1, 609, ints_get(s1, 609, 0) + 1)
          )
        )
      )
    )
  );

fn sch_trim_json_comma(s: ints, lo: int, hi: int) -> ints =
  let s1 = sch_trim_right(s, lo, hi) in
  let h1 = ints_get(s1, 611, 0) in
  ((h1 > lo) && (ints_get(s1, h1 - 1, 0) == 44)) ? sch_trim_right(s1, lo, h1 - 1) : s1;

fn sch_parse_line(s: ints, llo: int, lhi: int) -> ints =
  let fmt = ints_get(s, 600, 0) in
  let cmt = ints_get(s, 601, 0) in
  let sp = sch_skip_ws(s, llo, lhi) in
  let p = ints_get(sp, 611, 0) in
  let sr = sch_trim_right(sp, p, lhi) in
  let r = ints_get(sr, 611, 0) in
  (p >= r) ? sr :
  (sch_is_comment_start(ints_get(sr, p, 0), cmt) == 1) ? sr : (
    let c0 = ints_get(sr, p, 0) in
    let cl = ints_get(sr, r - 1, 0) in
    (((fmt == 2) || (fmt == 5)) && ((r - p) == 1) && (c0 == 123)) ?
      ints_set(sr, 610, ints_get(sr, 610, 0) + 1) :
    (((fmt == 2) || (fmt == 5)) && ((r - p) == 1) && (c0 == 125)) ? (
      let d = ints_get(sr, 610, 0) in
      (d <= 0) ? sch_set_err(sr, 13, p) : ints_set(sr, 610, d - 1)
    ) :
    (((fmt == 1) || (fmt == 4)) && (c0 == 91)) ? (
      ((cl == 93) && ((r - p) >= 3)) ? sr : sch_set_err(sr, 8, p)
    ) : (
      let sd_eq = sch_find_delim(sr, p, r, 61) in
      let has_eq = (ints_get(sd_eq, 611, 0) >= 0) ? 1 : 0 in
      ((fmt == 5) && (cl == 123) && (has_eq == 0)) ?
        ints_set(sd_eq, 610, ints_get(sd_eq, 610, 0) + 1) : (
        let delim = ((fmt == 2) || (fmt == 3)) ? 58 : 61 in
        let sd = sch_find_delim(sd_eq, p, r, delim) in
        let dp = ints_get(sd, 611, 0) in
        (dp < 0) ? sch_set_err(sd, 8, p) : (
          let skhi = sch_trim_right(sd, p, dp) in
          let khi = ints_get(skhi, 611, 0) in
          let svlo = sch_skip_ws(skhi, dp + 1, r) in
          let vlo = ints_get(svlo, 611, 0) in
          let svhi = (fmt == 2) ? sch_trim_json_comma(svlo, vlo, r) : sch_trim_right(svlo, vlo, r) in
          let vhi = ints_get(svhi, 611, 0) in
          ((fmt == 2) && (sch_is_quoted(svhi, p, khi) == 0)) ? sch_set_err(svhi, 8, p) :
          sch_apply_kv(svhi, p, khi, vlo, vhi)
        )
      )
    )
  );

fn sch_advance_pos(s: ints, eol: int, end: int) -> ints =
  (ints_get(s, 607, 0) != 0) ? s :
  ints_set(s, 616, sch_skip_eol_pos(s, eol, end));

fn sch_lines_step(s: ints, i: int, unused: int) -> ints =
  let cur_err = ints_get(s, 607, 0) in
  let pos = ints_get(s, 616, 0) in
  let end = ints_get(s, 617, 0) in
  (cur_err != 0) ? s :
  (pos >= end) ? s : (
    let se = sch_find_eol(s, pos, end) in
    let eol = ints_get(se, 611, 0) in
    sch_advance_pos(sch_parse_line(se, pos, eol), eol, end)
  );

fn std_schema_parse_validate(s: ints, off: int, len: int) -> ints =
  let s0 = sch_clear_out(s) in
  let fmt = ints_get(s0, 600, 0) in
  let flags = ints_get(s0, 603, 0) in
  let nkeys = ints_get(s0, 604, 0) in
  let req = ints_get(s0, 605, 0) in
  ((fmt < 1) || (fmt > 5)) ? sch_set_err(s0, 1, off) :
  (len <= 0) ? sch_set_err(s0, 2, off) :
  ((nkeys < 0) || (nkeys > 30)) ? sch_set_err(s0, 14, off) : (
    let s1 = sch_scan_hygiene(s0, off, len) in
    (ints_get(s1, 607, 0) != 0) ? s1 : (
      let s2 = sch_check_eof_nl(s1, off, len, flags) in
      (ints_get(s2, 607, 0) != 0) ? s2 : (
        let s3 = ints_set(s2, 616, off) in
        let s4 = ints_set(s3, 617, off + len) in
        let s5 = iterate(sch_lines_step, len + 1, s4, 0) in
        (ints_get(s5, 607, 0) != 0) ? s5 :
        (ints_get(s5, 610, 0) != 0) ? sch_set_err(s5, 13, off + len - 1) :
        (sch_mask_covers(ints_get(s5, 606, 0), req, nkeys) == 0) ? sch_set_err(s5, 12, off) :
        s5
      )
    )
  );

// Canonical ABI v1 scalar entrypoint (placed last for S1).
fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? std_schema_validate(a, b, c, d, e / 1000, e % 1000) :
  (op == 1) ? std_schema_max_bytes(a) :
  (op == 2) ? std_schema_max_depth(a) :
  (op == 3) ? std_schema_max_keys(a) :
  (op == 4) ? std_schema_check_range(a, b, c) :
  (op == 5) ? std_schema_check_keys(a, b, c) : 201;
