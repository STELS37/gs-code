// Standalone Pure-GS Zero-Libc Supply-Chain Verification Subsystem
// Subsystem: selfhost-pure-gs/integrations/supplychain-pure-gs/supplychain_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Reuses std/sha256.gs read-only (no edits to std/).
// Zero libc, deterministic, fail-closed.
// Pure `iterate(...)` loops (zero recursion) and strictly single-use linear `s:ints`
// passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md (every `let` binding on `ints` used once).
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1791]    : Reserved for std/sha256.gs (s[96..127] digest, s[192..194] ok/err/len, s[256..1791] msg)
//   s[2048..2559] : Input text buffer A (512 B)
//   s[2560..3071] : Input text buffer B (512 B)
//   s[3072..3135] : SemVer A parsed output (err, major, minor, patch, has_pre, pre_off, pre_len, has_build, build_off, build_len)
//   s[3136..3199] : SemVer B parsed output (same layout at +64)
//   s[3200..3263] : SPDX 2.3 validator output (err, tokens_count, id_count, paren_depth_final)
//   s[3264..3327] : SLSA v1 verifier output (err, ptype_ok, builder_ok, subject_ok, digest_match)
//   s[3328..3583] : Scratch state & token buffer (s[3400..3463] SPDX token bytes)
//   s[4096..4127] : Computed SHA-256 digest copy (32 B)
//   s[4128..4159] : Expected SHA-256 digest bytes (32 B)
//   s[7936..7943] : Gate summary (overall_ok, passed, total, last_fail, semver_ok, spdx_ok, slsa_ok, magic=0x53435031)
//   s[7944..7975] : Per-check PASS(1)/FAIL(0) flags for checks 1..32

import std/sha256

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn inc(s:ints, idx:int) -> ints = w(s, idx, r(s, idx) + 1);
fn dec(s:ints, idx:int) -> ints = w(s, idx, r(s, idx) - 1);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i) & 255);
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_alpha(c:int) -> int = (is_upper(c) == 1 || is_lower(c) == 1) ? 1 : 0;
fn is_semver_ident_char(c:int) -> int =
  (is_digit(c) == 1 || is_alpha(c) == 1 || c == 45) ? 1 : 0;
fn is_spdx_char(c:int) -> int =
  (is_digit(c) == 1 || is_alpha(c) == 1 || c == 45 || c == 46) ? 1 : 0;
fn is_hex_lower(c:int) -> int =
  (is_digit(c) == 1 || (c >= 97 && c <= 102)) ? 1 : 0;

fn hex_val_lower(c:int) -> int =
  is_digit(c) == 1 ? (c - 48) : (c >= 97 && c <= 102) ? (c - 87) : -1;

fn rec_tail(s:ints, idx:int, p:int) -> ints =
  p == 1 ? inc(s, 7937) : w(s, 7939, idx);

fn rec(s:ints, idx:int, pass:int) -> ints =
  let p = pass == 1 ? 1 : 0 in
  rec_tail(inc(w(s, 7943 + idx, p), 7938), idx, p);

fn rec_eq(s:ints, idx:int, slot:int, exp:int) -> ints =
  rec(s, idx, r(s, slot) == exp ? 1 : 0);

// Find needle (at ned_off, len ned_len) inside hay (at hay_off, len hay_len).
// Stores first matching start index in out_slot, or -1 if not found.
fn find_sub_inner(s:ints, j:int, hay_off:int, pos:int, ned_off:int, flag:int) -> ints =
  (r(s, hay_off + pos + j) & 255) == (r(s, ned_off + j) & 255) ? s : w(s, flag, 0);

fn find_sub_mark(s:ints, pos:int, out_slot:int, flag:int) -> ints =
  r(s, flag) == 1 ? w(s, out_slot, pos) : s;

fn find_sub_step(s:ints, pos:int, hay_off:int, ned_off:int, ned_len:int, out_slot:int, flag:int) -> ints =
  r(s, out_slot) >= 0 ? s :
  find_sub_mark(iterate(find_sub_inner, ned_len, w(s, flag, 1), hay_off, pos, ned_off, flag), pos, out_slot, flag);

fn find_sub(s:ints, hay_off:int, hay_len:int, ned_off:int, ned_len:int, out_slot:int, flag:int) -> ints =
  (ned_len <= 0 || ned_len > hay_len) ? w(s, out_slot, -1) :
  iterate(find_sub_step, hay_len - ned_len + 1, w(s, out_slot, -1), hay_off, ned_off, ned_len, out_slot, flag);

// Constant-time 32-byte diff accumulator into out_slot (0 if equal, nonzero if differ)
fn diff32_step(s:ints, i:int, a_off:int, b_off:int, out_slot:int) -> ints =
  let d = (r(s, a_off + i) & 255) ^ (r(s, b_off + i) & 255) in
  w(s, out_slot, r(s, out_slot) | d);

fn diff32(s:ints, a_off:int, b_off:int, out_slot:int) -> ints =
  iterate(diff32_step, 32, w(s, out_slot, 0), a_off, b_off, out_slot);

// ---------------------------------------------------------------------------
// 1. SemVer 2.0.0 Strict Parser & Comparator
// ---------------------------------------------------------------------------
// Scratch slots:
//   3328=err, 3329=phase(0=maj,1=min,2=pat,3=pre,4=bld), 3330=part_len,
//   3331=part_first, 3332=part_all_digit, 3333=cur_val,
//   3334=pre_start, 3335=pre_len, 3336=bld_start, 3337=bld_len,
//   3338=has_pre, 3339=has_bld, 3340=major, 3341=minor, 3342=patch

fn sv_err(s:ints, code:int) -> ints = w(s, 3328, code);

fn sv_store_num_dot(s:ints, phase:int) -> ints =
  let v = r(s, 3333) in
  w(w(w(phase == 0 ? w(s, 3340, v) : w(s, 3341, v), 3329, phase + 1), 3330, 0), 3333, 0);

fn sv_store_digit(s:ints, c:int) -> ints =
  let plen = r(s, 3330) in
  let cur = r(s, 3333) in
  w(w(plen == 0 ? w(s, 3331, c) : s, 3330, plen + 1), 3333, cur * 10 + (c - 48));

fn sv_step_num(s:ints, c:int, phase:int, i:int) -> ints =
  c == 46 ? (
    phase == 2 ? sv_err(s, 6) :
    r(s, 3330) == 0 ? sv_err(s, 4) :
    sv_store_num_dot(s, phase)
  ) :
  c == 45 ? (
    (phase != 2 || r(s, 3330) == 0) ? sv_err(s, 4) :
    w(w(w(w(w(w(w(s, 3342, r(s, 3333)), 3329, 3), 3338, 1), 3334, i + 1), 3330, 0), 3332, 1), 3333, 0)
  ) :
  c == 43 ? (
    (phase != 2 || r(s, 3330) == 0) ? sv_err(s, 4) :
    w(w(w(w(w(w(s, 3342, r(s, 3333)), 3329, 4), 3339, 1), 3336, i + 1), 3330, 0), 3333, 0)
  ) :
  is_digit(c) == 0 ? sv_err(s, 2) :
  (r(s, 3330) == 1 && r(s, 3331) == 48) ? sv_err(s, 3) :
  r(s, 3333) > 100000000 ? sv_err(s, 7) :
  sv_store_digit(s, c);

fn sv_pre_char(s:ints, c:int) -> ints =
  let plen = r(s, 3330) in
  let first_s = plen == 0 ? w(s, 3331, c) : s in
  let dig_s = is_digit(c) == 0 ? w(first_s, 3332, 0) : first_s in
  inc(w(dig_s, 3330, plen + 1), 3335);

fn sv_step_pre(s:ints, c:int, i:int) -> ints =
  c == 46 ? (
    r(s, 3330) == 0 ? sv_err(s, 5) :
    (r(s, 3332) == 1 && r(s, 3330) > 1 && r(s, 3331) == 48) ? sv_err(s, 3) :
    w(w(inc(s, 3335), 3330, 0), 3332, 1)
  ) :
  c == 43 ? (
    r(s, 3330) == 0 ? sv_err(s, 5) :
    (r(s, 3332) == 1 && r(s, 3330) > 1 && r(s, 3331) == 48) ? sv_err(s, 3) :
    w(w(w(w(s, 3329, 4), 3339, 1), 3336, i + 1), 3330, 0)
  ) :
  is_semver_ident_char(c) == 0 ? sv_err(s, 2) :
  sv_pre_char(s, c);

fn sv_step_bld(s:ints, c:int) -> ints =
  c == 46 ? (
    r(s, 3330) == 0 ? sv_err(s, 5) :
    w(inc(s, 3337), 3330, 0)
  ) :
  is_semver_ident_char(c) == 0 ? sv_err(s, 2) :
  inc(inc(s, 3330), 3337);

fn sv_step(s:ints, i:int, buf_off:int) -> ints =
  r(s, 3328) != 0 ? s :
  let c = r(s, buf_off + i) & 255 in
  let ph = r(s, 3329) in
  ph <= 2 ? sv_step_num(s, c, ph, i) :
  ph == 3 ? sv_step_pre(s, c, i) :
  sv_step_bld(s, c);

fn sv_write_out(s:ints, out_off:int, err1:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s,
    out_off + 0, err1),
    out_off + 1, r(s, 3340)),
    out_off + 2, r(s, 3341)),
    out_off + 3, r(s, 3342)),
    out_off + 4, r(s, 3338)),
    out_off + 5, r(s, 3334)),
    out_off + 6, r(s, 3335)),
    out_off + 7, r(s, 3339)),
    out_off + 8, r(s, 3336)),
    out_off + 9, r(s, 3337));

fn sv_finalize(s:ints, out_off:int) -> ints =
  let err0 = r(s, 3328) in
  let ph = r(s, 3329) in
  let plen = r(s, 3330) in
  let err1 = err0 != 0 ? err0 :
    ph < 2 ? 4 :
    (ph == 2 && plen == 0) ? 4 :
    (ph == 3 && plen == 0) ? 5 :
    (ph == 3 && r(s, 3332) == 1 && plen > 1 && r(s, 3331) == 48) ? 3 :
    (ph == 4 && plen == 0) ? 5 : 0 in
  sv_write_out((ph == 2 && err1 == 0) ? w(s, 3342, r(s, 3333)) : s, out_off, err1);

fn semver_parse_run(s:ints, buf_off:int, len:int, out_off:int) -> ints =
  len <= 0 ? w(s, out_off, 1) :
  sv_finalize(iterate(sv_step, len, w(s, 3332, 1), buf_off), out_off);

fn semver_parse(s:ints, buf_off:int, len:int, out_off:int) -> ints =
  semver_parse_run(zero_range(s, 3328, 16), buf_off, len, out_off);

// Prerelease identifier comparison helpers (max 16 idents)
// Scratch: 3344=pos_a, 3345=pos_b, 3346=cmp_done, 3347=cmp_res,
//          3348=la, 3349=da, 3350=lb, 3351=db, 3352=sa, 3353=sb, 3354=scan_done
fn scan_ident_char(s:ints, c:int, len_slot:int, dig_slot:int) -> ints =
  is_digit(c) == 0 ? w(inc(s, len_slot), dig_slot, 0) : inc(s, len_slot);

fn scan_ident_step(s:ints, k:int, base:int, end_pos:int, len_slot:int, dig_slot:int) -> ints =
  r(s, 3354) == 1 ? s :
  let p = base + k in
  p >= end_pos ? w(s, 3354, 1) :
  let c = r(s, p) & 255 in
  c == 46 ? w(s, 3354, 1) :
  scan_ident_char(s, c, len_slot, dig_slot);

fn lex_cmp_step(s:ints, k:int, a_off:int, b_off:int) -> ints =
  r(s, 3347) != 0 ? s :
  let ca = r(s, a_off + k) & 255 in
  let cb = r(s, b_off + k) & 255 in
  ca < cb ? w(s, 3347, -1) : ca > cb ? w(s, 3347, 1) : s;

fn cmp_pre_after_lex(s:ints, pa:int, pb:int, la:int, lb:int) -> ints =
  r(s, 3347) != 0 ? w(s, 3346, 1) :
  la != lb ? w(w(s, 3346, 1), 3347, la < lb ? -1 : 1) :
  w(w(s, 3344, pa + la + 1), 3345, pb + lb + 1);

fn cmp_pre_decide(s:ints, buf_a:int, buf_b:int, pa:int, pb:int) -> ints =
  let la = r(s, 3348) in
  let da = r(s, 3349) in
  let lb = r(s, 3350) in
  let db = r(s, 3351) in
  (da == 1 && db == 0) ? w(w(s, 3346, 1), 3347, -1) :
  (da == 0 && db == 1) ? w(w(s, 3346, 1), 3347, 1) :
  (da == 1 && db == 1 && la != lb) ? w(w(s, 3346, 1), 3347, la < lb ? -1 : 1) :
  let minl = la < lb ? la : lb in
  cmp_pre_after_lex(iterate(lex_cmp_step, minl, w(s, 3347, 0), buf_a + r(s, 3352), buf_b + r(s, 3353)), pa, pb, la, lb);

fn cmp_pre_scan_both(s:ints, buf_a:int, end_a:int, buf_b:int, end_b:int, pa:int, pb:int) -> ints =
  let s1 = w(w(w(w(w(s, 3348, 0), 3349, 1), 3352, pa), 3354, 0), 3350, 0) in
  let s2 = iterate(scan_ident_step, 64, s1, buf_a + pa, buf_a + end_a, 3348, 3349) in
  let s3 = iterate(scan_ident_step, 64, w(w(w(s2, 3351, 1), 3353, pb), 3354, 0), buf_b + pb, buf_b + end_b, 3350, 3351) in
  cmp_pre_decide(s3, buf_a, buf_b, pa, pb);

fn cmp_pre_ident_step(s:ints, idx:int, buf_a:int, end_a:int, buf_b:int, end_b:int) -> ints =
  r(s, 3346) == 1 ? s :
  let pa = r(s, 3344) in
  let pb = r(s, 3345) in
  (pa >= end_a && pb >= end_b) ? w(w(s, 3346, 1), 3347, 0) :
  pa >= end_a ? w(w(s, 3346, 1), 3347, -1) :
  pb >= end_b ? w(w(s, 3346, 1), 3347, 1) :
  cmp_pre_scan_both(s, buf_a, end_a, buf_b, end_b, pa, pb);

fn store_pre_res(s:ints, res_slot:int) -> ints =
  w(s, res_slot, r(s, 3347));

fn semver_cmp_pre_run(s:ints, buf_a:int, end_a:int, buf_b:int, end_b:int, res_slot:int) -> ints =
  store_pre_res(iterate(cmp_pre_ident_step, 16, s, buf_a, end_a, buf_b, end_b), res_slot);

fn semver_cmp_pre(s:ints, buf_a:int, out_a:int, buf_b:int, out_b:int, res_slot:int) -> ints =
  let sa = r(s, out_a + 5) in
  let ea = sa + r(s, out_a + 6) in
  let sb = r(s, out_b + 5) in
  let eb = sb + r(s, out_b + 6) in
  semver_cmp_pre_run(w(w(w(w(s, 3344, sa), 3345, sb), 3346, 0), 3347, 0), buf_a, ea, buf_b, eb, res_slot);

fn semver_cmp(s:ints, buf_a:int, out_a:int, buf_b:int, out_b:int, res_slot:int) -> ints =
  let ma = r(s, out_a + 1) in let mb = r(s, out_b + 1) in
  ma != mb ? w(s, res_slot, ma < mb ? -1 : 1) :
  let na = r(s, out_a + 2) in let nb = r(s, out_b + 2) in
  na != nb ? w(s, res_slot, na < nb ? -1 : 1) :
  let pa = r(s, out_a + 3) in let pb = r(s, out_b + 3) in
  pa != pb ? w(s, res_slot, pa < pb ? -1 : 1) :
  let ha = r(s, out_a + 4) in let hb = r(s, out_b + 4) in
  (ha == 0 && hb == 0) ? w(s, res_slot, 0) :
  (ha == 0 && hb == 1) ? w(s, res_slot, 1) :
  (ha == 1 && hb == 0) ? w(s, res_slot, -1) :
  semver_cmp_pre(s, buf_a, out_a, buf_b, out_b, res_slot);

// ---------------------------------------------------------------------------
// 2. SPDX 2.3 License Expression Guard
// ---------------------------------------------------------------------------
// Token buffer: s[3400..3463] (up to 64 B)
// Scratch: 3360=err, 3361=expect(0=id/(, 1=op/), 2=exc, 3=and/or/)),
//          3362=paren_depth, 3363=last_lparen, 3364=tok_len, 3365=tok_cnt, 3366=id_cnt

fn t(s:ints, i:int) -> int = r(s, 3400 + i) & 255;

fn tok_eq3(s:ints, a:int, b:int, c:int) -> int =
  (r(s, 3364) == 3 && t(s, 0) == a && t(s, 1) == b && t(s, 2) == c) ? 1 : 0;

fn tok_eq2(s:ints, a:int, b:int) -> int =
  (r(s, 3364) == 2 && t(s, 0) == a && t(s, 1) == b) ? 1 : 0;

fn tok_eq4(s:ints, a:int, b:int, c:int, d:int) -> int =
  (r(s, 3364) == 4 && t(s, 0) == a && t(s, 1) == b && t(s, 2) == c && t(s, 3) == d) ? 1 : 0;

fn spdx_is_and(s:ints) -> int = tok_eq3(s, 65, 78, 68);
fn spdx_is_or(s:ints) -> int = tok_eq2(s, 79, 82);
fn spdx_is_with(s:ints) -> int = tok_eq4(s, 87, 73, 84, 72);

fn spdx_match4(s:ints, i:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (t(s, i) == b0 && t(s, i+1) == b1 && t(s, i+2) == b2 && t(s, i+3) == b3) ? 1 : 0;

fn spdx_is_allowlisted_id(s:ints) -> int =
  let l = r(s, 3364) in
  (tok_eq3(s, 77, 73, 84) == 1) ? 1 : // MIT
  (tok_eq3(s, 73, 83, 67) == 1) ? 1 : // ISC
  (tok_eq4(s, 48, 66, 83, 68) == 1) ? 1 : // 0BSD
  (tok_eq4(s, 90, 108, 105, 98) == 1) ? 1 : // Zlib
  (l == 10 && spdx_match4(s, 0, 65, 112, 97, 99) == 1 && spdx_match4(s, 4, 104, 101, 45, 50) == 1 && t(s, 8) == 46 && t(s, 9) == 48) ? 1 : // Apache-2.0
  (l == 12 && spdx_match4(s, 0, 66, 83, 68, 45) == 1 && t(s, 4) == 50 && t(s, 5) == 45 && spdx_match4(s, 6, 67, 108, 97, 117) == 1 && t(s, 10) == 115 && t(s, 11) == 101) ? 1 : // BSD-2-Clause
  (l == 12 && spdx_match4(s, 0, 66, 83, 68, 45) == 1 && t(s, 4) == 51 && t(s, 5) == 45 && spdx_match4(s, 6, 67, 108, 97, 117) == 1 && t(s, 10) == 115 && t(s, 11) == 101) ? 1 : // BSD-3-Clause
  (l == 7 && spdx_match4(s, 0, 77, 80, 76, 45) == 1 && t(s, 4) == 50 && t(s, 5) == 46 && t(s, 6) == 48) ? 1 : // MPL-2.0
  (l == 7 && spdx_match4(s, 0, 67, 67, 48, 45) == 1 && t(s, 4) == 49 && t(s, 5) == 46 && t(s, 6) == 48) ? 1 : // CC0-1.0
  (l == 9 && spdx_match4(s, 0, 85, 110, 108, 105) == 1 && spdx_match4(s, 4, 99, 101, 110, 115) == 1 && t(s, 8) == 101) ? 1 : // Unlicense
  (l == 12 && spdx_match4(s, 0, 71, 80, 76, 45) == 1 && t(s, 4) == 50 && t(s, 5) == 46 && t(s, 6) == 48 && t(s, 7) == 45 && spdx_match4(s, 8, 111, 110, 108, 121) == 1) ? 1 : // GPL-2.0-only
  (l == 12 && spdx_match4(s, 0, 71, 80, 76, 45) == 1 && t(s, 4) == 51 && t(s, 5) == 46 && t(s, 6) == 48 && t(s, 7) == 45 && spdx_match4(s, 8, 111, 110, 108, 121) == 1) ? 1 : // GPL-3.0-only
  (l == 13 && spdx_match4(s, 0, 76, 71, 80, 76) == 1 && t(s, 4) == 45 && t(s, 5) == 50 && t(s, 6) == 46 && t(s, 7) == 49 && t(s, 8) == 45 && spdx_match4(s, 9, 111, 110, 108, 121) == 1) ? 1 : // LGPL-2.1-only
  (l == 13 && spdx_match4(s, 0, 76, 71, 80, 76) == 1 && t(s, 4) == 45 && t(s, 5) == 51 && t(s, 6) == 46 && t(s, 7) == 48 && t(s, 8) == 45 && spdx_match4(s, 9, 111, 110, 108, 121) == 1) ? 1 : // LGPL-3.0-only
  (l == 13 && spdx_match4(s, 0, 65, 71, 80, 76) == 1 && t(s, 4) == 45 && t(s, 5) == 51 && t(s, 6) == 46 && t(s, 7) == 48 && t(s, 8) == 45 && spdx_match4(s, 9, 111, 110, 108, 121) == 1) ? 1 : // AGPL-3.0-only
  0;

fn spdx_is_allowlisted_exc(s:ints) -> int =
  let l = r(s, 3364) in
  (l == 14 && spdx_match4(s, 0, 76, 76, 86, 77) == 1 && t(s, 4) == 45 && spdx_match4(s, 5, 101, 120, 99, 101) == 1 && spdx_match4(s, 9, 112, 116, 105, 111) == 1 && t(s, 13) == 110) ? 1 : // LLVM-exception
  (l == 23 && spdx_match4(s, 0, 67, 108, 97, 115) == 1 && spdx_match4(s, 4, 115, 112, 97, 116) == 1 && t(s, 8) == 104 && t(s, 9) == 45 && spdx_match4(s, 10, 101, 120, 99, 101) == 1 && spdx_match4(s, 14, 112, 116, 105, 111) == 1 && t(s, 18) == 110 && t(s, 19) == 45 && t(s, 20) == 50 && t(s, 21) == 46 && t(s, 22) == 48) ? 1 : // Classpath-exception-2.0
  (l == 17 && spdx_match4(s, 0, 71, 67, 67, 45) == 1 && spdx_match4(s, 4, 101, 120, 99, 101) == 1 && spdx_match4(s, 8, 112, 116, 105, 111) == 1 && t(s, 12) == 110 && t(s, 13) == 45 && t(s, 14) == 51 && t(s, 15) == 46 && t(s, 16) == 49) ? 1 : // GCC-exception-3.1
  0;

fn spdx_flush_apply(s:ints, ex:int, is_and:int, is_or:int, is_with:int, ok_id:int, ok_exc:int) -> ints =
  let is_op = (is_and == 1 || is_or == 1 || is_with == 1) ? 1 : 0 in
  ex == 0 ? (
    is_op == 1 ? w(s, 3360, 5) :
    ok_id == 1 ? inc(w(s, 3361, 1), 3366) :
    w(s, 3360, 3)
  ) :
  ex == 1 ? (
    (is_and == 1 || is_or == 1) ? w(s, 3361, 0) :
    is_with == 1 ? w(s, 3361, 2) :
    w(s, 3360, 5)
  ) :
  ex == 2 ? (
    ok_exc == 1 ? w(s, 3361, 3) : w(s, 3360, 6)
  ) :
  (is_and == 1 || is_or == 1) ? w(s, 3361, 0) : w(s, 3360, 5);

fn spdx_flush(s:ints) -> ints =
  (r(s, 3360) != 0 || r(s, 3364) == 0) ? s :
  let ex = r(s, 3361) in
  let is_and = spdx_is_and(s) in
  let is_or = spdx_is_or(s) in
  let is_with = spdx_is_with(s) in
  let ok_id = spdx_is_allowlisted_id(s) in
  let ok_exc = spdx_is_allowlisted_exc(s) in
  spdx_flush_apply(inc(w(w(s, 3364, 0), 3363, 0), 3365), ex, is_and, is_or, is_with, ok_id, ok_exc);

fn spdx_after_lparen(s:ints) -> ints =
  r(s, 3360) != 0 ? s :
  r(s, 3361) != 0 ? w(s, 3360, 5) :
  w(inc(s, 3362), 3363, 1);

fn spdx_after_rparen(s:ints) -> ints =
  r(s, 3360) != 0 ? s :
  r(s, 3362) == 0 ? w(s, 3360, 4) :
  (r(s, 3363) == 1 && r(s, 3361) == 0) ? w(s, 3360, 7) :
  (r(s, 3361) != 1 && r(s, 3361) != 3) ? w(s, 3360, 5) :
  w(w(dec(s, 3362), 3361, 3), 3363, 0);

fn spdx_step(s:ints, i:int, buf_off:int) -> ints =
  r(s, 3360) != 0 ? s :
  let c = r(s, buf_off + i) & 255 in
  c == 32 ? spdx_flush(s) :
  c == 40 ? spdx_after_lparen(spdx_flush(s)) :
  c == 41 ? spdx_after_rparen(spdx_flush(s)) :
  is_spdx_char(c) == 0 ? w(s, 3360, 2) :
  let tl = r(s, 3364) in
  tl >= 64 ? w(s, 3360, 2) :
  w(w(s, 3400 + tl, c), 3364, tl + 1);

fn spdx_finalize(s:ints) -> ints =
  let e0 = r(s, 3360) in
  let pd = r(s, 3362) in
  let ex = r(s, 3361) in
  let idc = r(s, 3366) in
  let ef = e0 != 0 ? e0 :
    pd != 0 ? 4 :
    (ex != 1 && ex != 3) ? 8 :
    idc == 0 ? 1 : 0 in
  w(w(w(w(s, 3200, ef), 3201, r(s, 3365)), 3202, idc), 3203, pd);

fn spdx_validate_run(s:ints, buf_off:int, len:int) -> ints =
  len <= 0 ? w(w(s, 3200, 1), 3201, 0) :
  spdx_finalize(spdx_flush(iterate(spdx_step, len, s, buf_off)));

fn spdx_validate(s:ints, buf_off:int, len:int) -> ints =
  spdx_validate_run(zero_range(s, 3360, 8), buf_off, len);

// ---------------------------------------------------------------------------
// 3. SLSA v1 Provenance Envelope & SHA-256 Digest Verifier (std/sha256.gs)
// ---------------------------------------------------------------------------
fn wr_ptype_needle(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    off+0, 34), off+1, 112), off+2, 114), off+3, 101), off+4, 100), off+5, 105), off+6, 99), off+7, 97),
    off+8, 116), off+9, 101), off+10, 84), off+11, 121), off+12, 112), off+13, 101), off+14, 34), off+15, 58),
    off+16, 34), off+17, 104), off+18, 116), off+19, 116), off+20, 112), off+21, 115), off+22, 58), off+23, 47),
    off+24, 47), off+25, 115), off+26, 108), off+27, 115), off+28, 97), off+29, 46), off+30, 100), off+31, 101),
    off+32, 118), off+33, 47), off+34, 112), off+35, 114), off+36, 111), off+37, 118), off+38, 101), off+39, 110),
    off+40, 97), off+41, 110), off+42, 99), off+43, 101), off+44, 47), off+45, 118), off+46, 49), off+47, 34);

fn wr_ptype_key(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    off+0, 34), off+1, 112), off+2, 114), off+3, 101), off+4, 100), off+5, 105), off+6, 99), off+7, 97),
    off+8, 116), off+9, 101), off+10, 84), off+11, 121), off+12, 112), off+13, 101), off+14, 34);

fn wr_builder_key(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    off+0, 34), off+1, 98), off+2, 117), off+3, 105), off+4, 108), off+5, 100), off+6, 101), off+7, 114),
    off+8, 34), off+9, 58), off+10, 123), off+11, 34), off+12, 105), off+13, 100), off+14, 34), off+15, 58),
    off+16, 34);

fn wr_builder_needle(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(wr_builder_key(s, off),
    off+17, 104), off+18, 116), off+19, 116), off+20, 112), off+21, 115), off+22, 58), off+23, 47), off+24, 47),
    off+25, 103), off+26, 105), off+27, 116), off+28, 104), off+29, 117), off+30, 98), off+31, 46), off+32, 99),
    off+33, 111), off+34, 109), off+35, 47), off+36, 83), off+37, 84), off+38, 69), off+39, 76), off+40, 83),
    off+41, 51), off+42, 55), off+43, 47), off+44, 103), off+45, 115), off+46, 45), off+47, 99), off+48, 111),
    off+49, 100), off+50, 101);

fn wr_subj_needle(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    off+0, 34), off+1, 115), off+2, 117), off+3, 98), off+4, 106), off+5, 101), off+6, 99), off+7, 116),
    off+8, 34), off+9, 58), off+10, 91), off+11, 123), off+12, 34), off+13, 100), off+14, 105), off+15, 103),
    off+16, 101), off+17, 115), off+18, 116), off+19, 34), off+20, 58), off+21, 123), off+22, 34), off+23, 115),
    off+24, 104), off+25, 97), off+26, 50), off+27, 53), off+28, 54), off+29, 34), off+30, 58), off+31, 34);

fn scan_hex_step(s:ints, k:int, base:int, max_off:int) -> ints =
  r(s, 3371) == 1 ? s :
  let p = base + k in
  p >= max_off ? w(w(s, 3371, 1), 3372, 7) :
  let c = r(s, p) & 255 in
  c == 34 ? w(s, 3371, 1) :
  is_hex_lower(c) == 0 ? w(w(s, 3371, 1), 3372, 6) :
  inc(s, 3370);

fn decode_hex32_step(s:ints, i:int, hex_off:int, dst_off:int) -> ints =
  let hi = hex_val_lower(r(s, hex_off + i * 2) & 255) in
  let lo = hex_val_lower(r(s, hex_off + i * 2 + 1) & 255) in
  w(s, dst_off + i, ((hi & 15) << 4) | (lo & 15));

fn slsa_after_diff(s:ints) -> ints =
  r(s, 3375) != 0 ? w(s, 3264, 8) : w(w(s, 3264, 0), 3268, 1);

fn slsa_after_sha(s:ints) -> ints =
  (r(s, 192) != 1 || r(s, 193) != 0 || r(s, 194) != 32) ? w(s, 3264, 9) :
  slsa_after_diff(diff32(copy_bytes(s, 96, 4096, 32), 4096, 4128, 3375));

fn slsa_after_hex(s:ints, hex_start:int, subj_len:int) -> ints =
  let he = r(s, 3372) in
  let hl = r(s, 3370) in
  he != 0 ? w(s, 3264, he) :
  hl < 64 ? w(s, 3264, 7) :
  hl > 64 ? w(s, 3264, 6) :
  slsa_after_sha(std_sha256_digest_bytes_run(iterate(decode_hex32_step, 32, w(s, 3267, 1), hex_start, 4128), 256, subj_len));

fn slsa_after_subj(s:ints, env_off:int, env_len:int, subj_len:int) -> ints =
  let pos = r(s, 3373) in
  pos < 0 ? w(s, 3264, 5) :
  let hex_start = env_off + pos + 32 in
  slsa_after_hex(iterate(scan_hex_step, 66, w(w(w(s, 3370, 0), 3371, 0), 3372, 0), hex_start, env_off + env_len), hex_start, subj_len);

fn slsa_after_bval(s:ints, env_off:int, env_len:int, subj_len:int) -> ints =
  r(s, 3373) < 0 ? w(s, 3264, 4) :
  slsa_after_subj(find_sub(wr_subj_needle(w(s, 3266, 1), 3720), env_off, env_len, 3720, 32, 3373, 3374), env_off, env_len, subj_len);

fn slsa_after_bkey(s:ints, env_off:int, env_len:int, subj_len:int) -> ints =
  r(s, 3373) < 0 ? w(s, 3264, 3) :
  slsa_after_bval(find_sub(wr_builder_needle(s, 3660), env_off, env_len, 3660, 51, 3373, 3374), env_off, env_len, subj_len);

fn slsa_after_pval(s:ints, env_off:int, env_len:int, subj_len:int) -> ints =
  r(s, 3373) < 0 ? w(s, 3264, 2) :
  slsa_after_bkey(find_sub(wr_builder_key(w(s, 3265, 1), 3660), env_off, env_len, 3660, 17, 3373, 3374), env_off, env_len, subj_len);

fn slsa_after_pkey(s:ints, env_off:int, env_len:int, subj_len:int) -> ints =
  r(s, 3373) < 0 ? w(s, 3264, 1) :
  slsa_after_pval(find_sub(wr_ptype_needle(s, 3600), env_off, env_len, 3600, 48, 3373, 3374), env_off, env_len, subj_len);

fn slsa_verify(s:ints, env_off:int, env_len:int, subj_len:int) -> ints =
  slsa_after_pkey(find_sub(wr_ptype_key(zero_range(s, 3264, 5), 3600), env_off, env_len, 3600, 15, 3373, 3374), env_off, env_len, subj_len);

// ---------------------------------------------------------------------------
// Test string writers
// ---------------------------------------------------------------------------
fn wr5(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> ints =
  w(w(w(w(w(s, o, a), o+1, b), o+2, c), o+3, d), o+4, e);

fn wr6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  w(wr5(s, o, a, b, c, d, e), o+5, f);

fn wr_abc(s:ints, o:int) -> ints = w(w(w(s, o, 97), o+1, 98), o+2, 99);

fn wr_hello_sc(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o+0, 104), o+1, 101), o+2, 108), o+3, 108), o+4, 111), o+5, 45), o+6, 103), o+7, 115),
    o+8, 45), o+9, 115), o+10, 117), o+11, 112), o+12, 112), o+13, 108), o+14, 121), o+15, 99),
    o+16, 104), o+17, 97), o+18, 105), o+19, 110);

fn wr_hello_hex(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o+0, 101), o+1, 102), o+2, 101), o+3, 100), o+4, 51), o+5, 54), o+6, 100), o+7, 48),
    o+8, 52), o+9, 53), o+10, 48), o+11, 54), o+12, 52), o+13, 53), o+14, 48), o+15, 100),
    o+16, 54), o+17, 97), o+18, 99), o+19, 54), o+20, 100), o+21, 52), o+22, 53), o+23, 55),
    o+24, 52), o+25, 101), o+26, 98), o+27, 99), o+28, 52), o+29, 54), o+30, 100), o+31, 98),
    o+32, 101), o+33, 52), o+34, 55), o+35, 50), o+36, 49), o+37, 57), o+38, 57), o+39, 98),
    o+40, 57), o+41, 102), o+42, 54), o+43, 97), o+44, 51), o+45, 99), o+46, 52), o+47, 48),
    o+48, 52), o+49, 53), o+50, 53), o+51, 57), o+52, 53), o+53, 56), o+54, 57), o+55, 102),
    o+56, 102), o+57, 101), o+58, 98), o+59, 97), o+60, 48), o+61, 98), o+62, 55), o+63, 55);

fn wr_empty_sha_hex(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o+0, 101), o+1, 51), o+2, 98), o+3, 48), o+4, 99), o+5, 52), o+6, 52), o+7, 50),
    o+8, 57), o+9, 56), o+10, 102), o+11, 99), o+12, 49), o+13, 99), o+14, 49), o+15, 52),
    o+16, 57), o+17, 97), o+18, 102), o+19, 98), o+20, 102), o+21, 52), o+22, 99), o+23, 56),
    o+24, 57), o+25, 57), o+26, 54), o+27, 102), o+28, 98), o+29, 57), o+30, 50), o+31, 52),
    o+32, 50), o+33, 55), o+34, 97), o+35, 101), o+36, 52), o+37, 49), o+38, 101), o+39, 52),
    o+40, 54), o+41, 52), o+42, 57), o+43, 98), o+44, 57), o+45, 51), o+46, 52), o+47, 99),
    o+48, 97), o+49, 52), o+50, 57), o+51, 53), o+52, 57), o+53, 57), o+54, 49), o+55, 98),
    o+56, 55), o+57, 56), o+58, 53), o+59, 50), o+60, 98), o+61, 56), o+62, 53), o+63, 53);

fn wr_abc_sha_hex(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o+0, 98), o+1, 97), o+2, 55), o+3, 56), o+4, 49), o+5, 54), o+6, 98), o+7, 102),
    o+8, 56), o+9, 102), o+10, 48), o+11, 49), o+12, 99), o+13, 102), o+14, 101), o+15, 97),
    o+16, 52), o+17, 49), o+18, 52), o+19, 49), o+20, 52), o+21, 48), o+22, 100), o+23, 101),
    o+24, 53), o+25, 100), o+26, 97), o+27, 101), o+28, 50), o+29, 50), o+30, 50), o+31, 51),
    o+32, 98), o+33, 48), o+34, 48), o+35, 51), o+36, 54), o+37, 49), o+38, 97), o+39, 51),
    o+40, 57), o+41, 54), o+42, 49), o+43, 55), o+44, 55), o+45, 97), o+46, 57), o+47, 99),
    o+48, 98), o+49, 52), o+50, 49), o+51, 48), o+52, 102), o+53, 102), o+54, 54), o+55, 49),
    o+56, 102), o+57, 50), o+58, 48), o+59, 48), o+60, 49), o+61, 53), o+62, 97), o+63, 100);

fn build_valid_slsa_env(s:ints) -> ints =
  w(w(w(w(w(wr_hello_hex(wr_subj_needle(w(w(w(wr_builder_needle(w(wr_ptype_needle(w(s, 2048, 123), 2049), 2097, 44), 2098), 2149, 34), 2150, 125), 2151, 44), 2152), 2184), 2248, 34), 2249, 125), 2250, 125), 2251, 93), 2252, 125);

// Linear check assertion helpers (parameter s may be read multiple times safely)
fn chk_eq_acc(s:ints, slot:int, exp:int, acc:int) -> ints =
  r(s, slot) == exp ? s : w(s, acc, 0);

fn sv_and_acc(s:ints, buf_off:int, len:int, exp_err:int, acc:int) -> ints =
  chk_eq_acc(semver_parse(s, buf_off, len, 3072), 3072, exp_err, acc);

fn spdx_and_acc(s:ints, buf_off:int, len:int, exp_err:int, acc:int) -> ints =
  chk_eq_acc(spdx_validate(s, buf_off, len), 3200, exp_err, acc);

fn slsa_and_acc(s:ints, env_off:int, env_len:int, subj_len:int, exp_err:int, acc:int) -> ints =
  chk_eq_acc(slsa_verify(s, env_off, env_len, subj_len), 3264, exp_err, acc);

fn rec_acc(s:ints, idx:int, acc:int) -> ints =
  rec(s, idx, r(s, acc));

// ---------------------------------------------------------------------------
// Checks 1..12: SemVer 2.0.0
// ---------------------------------------------------------------------------
fn rec_chk01(s:ints) -> ints =
  let ok = (r(s, 3072) == 0 && r(s, 3073) == 1 && r(s, 3074) == 2 && r(s, 3075) == 3 && r(s, 3076) == 0 && r(s, 3079) == 0) ? 1 : 0 in
  rec(s, 1, ok);
fn chk_01(s:ints) -> ints =
  rec_chk01(semver_parse(wr5(s, 2048, 49, 46, 50, 46, 51), 2048, 5, 3072));

fn rec_chk02(s:ints) -> ints =
  let ok = (r(s, 3072) == 0 && r(s, 3073) == 0 && r(s, 3074) == 0 && r(s, 3075) == 0) ? 1 : 0 in
  rec(s, 2, ok);
fn chk_02(s:ints) -> ints =
  rec_chk02(semver_parse(wr5(s, 2048, 48, 46, 48, 46, 48), 2048, 5, 3072));

fn rec_chk03(s:ints) -> ints =
  let ok = (r(s, 3072) == 0 && r(s, 3073) == 1 && r(s, 3076) == 1 && r(s, 3078) == 7 && r(s, 3079) == 1 && r(s, 3081) == 5) ? 1 : 0 in
  rec(s, 3, ok);
fn chk_03(s:ints) -> ints =
  rec_chk03(semver_parse(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    2048, 49), 2049, 46), 2050, 48), 2051, 46), 2052, 48),
    2053, 45), 2054, 97), 2055, 108), 2056, 112), 2057, 104), 2058, 97), 2059, 46), 2060, 49),
    2061, 43), 2062, 48), 2063, 48), 2064, 49), 2065, 46), 2066, 115), 2048, 19, 3072));

fn cmp_ab_check(s:ints, exp:int) -> ints =
  (r(s, 3072) == 0 && r(s, 3136) == 0 && r(s, 3355) == exp) ? s : w(s, 3356, 0);

fn cmp_ab_lt(s:ints, len_a:int, len_b:int, exp:int) -> ints =
  cmp_ab_check(semver_cmp(semver_parse(semver_parse(s, 2048, len_a, 3072), 2560, len_b, 3136), 2048, 3072, 2560, 3136, 3355), exp);

fn chk_04(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(w(w(w(w(w(w(s,
    3356,1),2048,49),2049,46),2050,48),2051,46),2052,48),2053,45),2054,97),2055,108),2056,112),2057,104),2058,97) in
  let s2 = w(w(w(w(w(w(w(w(w(w(w(w(w(s1,
    2560,49),2561,46),2562,48),2563,46),2564,48),2565,45),2566,97),2567,108),2568,112),2569,104),2570,97),2571,46),2572,49) in
  let s3 = cmp_ab_lt(s2, 11, 13, -1) in
  let s4 = cmp_ab_lt(wr5(s3, 2560, 49, 46, 48, 46, 48), 11, 5, -1) in
  let s5 = w(w(w(w(w(w(w(w(w(w(w(w(s4,
    2048,49),2049,46),2050,48),2051,46),2052,48),2053,45),2054,98),2055,101),2056,116),2057,97),2058,46),2059,50) in
  let s6 = w(w(w(w(w(w(w(w(w(w(w(w(w(s5,
    2560,49),2561,46),2562,48),2563,46),2564,48),2565,45),2566,98),2567,101),2568,116),2569,97),2570,46),2571,49),2572,49) in
  rec_acc(cmp_ab_lt(s6, 12, 13, -1), 4, 3356);

fn chk_05(s:ints) -> ints =
  let s1 = w(w(wr5(w(s, 3356, 1), 2048, 49, 46, 48, 46, 48), 2053, 43), 2054, 97) in
  let s2 = w(w(wr5(s1, 2560, 49, 46, 48, 46, 48), 2565, 43), 2566, 98) in
  rec_acc(cmp_ab_lt(s2, 7, 7, 0), 5, 3356);

fn chk_06(s:ints) -> ints =
  let s1 = w(w(wr5(w(s, 3356, 1), 2048, 49, 46, 48, 46, 48), 2053, 45), 2054, 49) in
  let s2 = w(w(wr5(s1, 2560, 49, 46, 48, 46, 48), 2565, 45), 2566, 97) in
  rec_acc(cmp_ab_lt(s2, 7, 7, -1), 6, 3356);

fn chk_07(s:ints) -> ints =
  let s1 = cmp_ab_lt(wr5(wr5(w(s, 3356, 1), 2048, 49, 46, 57, 46, 57), 2560, 50, 46, 48, 46, 48), 5, 5, -1) in
  let s2 = cmp_ab_lt(wr6(wr5(s1, 2048, 49, 46, 50, 46, 51), 2560, 49, 46, 49, 48, 46, 48), 5, 6, -1) in
  rec_acc(cmp_ab_lt(wr5(s2, 2560, 49, 46, 50, 46, 52), 5, 5, -1), 7, 3356);

fn chk_08(s:ints) -> ints =
  let s1 = sv_and_acc(wr6(w(s, 3356, 1), 2048, 48, 49, 46, 50, 46, 51), 2048, 6, 3, 3356) in
  let s2 = sv_and_acc(wr6(s1, 2048, 49, 46, 48, 50, 46, 51), 2048, 6, 3, 3356) in
  let s3 = sv_and_acc(wr6(s2, 2048, 49, 46, 50, 46, 48, 51), 2048, 6, 3, 3356) in
  rec_acc(sv_and_acc(w(w(w(wr5(s3, 2048, 49, 46, 50, 46, 51), 2053, 45), 2054, 48), 2055, 49), 2048, 8, 3, 3356), 8, 3356);

fn chk_09(s:ints) -> ints =
  let s1 = sv_and_acc(wr6(w(s, 3356, 1), 2048, 49, 46, 50, 46, 51, 45), 2048, 6, 5, 3356) in
  let s2 = sv_and_acc(wr6(s1, 2048, 49, 46, 50, 46, 51, 43), 2048, 6, 5, 3356) in
  let s3 = sv_and_acc(w(w(w(w(wr6(s2, 2048, 49, 46, 50, 46, 51, 45), 2054, 97), 2055, 46), 2056, 46), 2057, 49), 2048, 10, 5, 3356) in
  rec_acc(sv_and_acc(w(w(w(w(wr6(s3, 2048, 49, 46, 50, 46, 51, 43), 2054, 97), 2055, 46), 2056, 46), 2057, 98), 2048, 10, 5, 3356), 9, 3356);

fn chk_10(s:ints) -> ints =
  let s1 = sv_and_acc(w(w(w(w(s, 3356, 1), 2048, 49), 2049, 46), 2050, 50), 2048, 3, 4, 3356) in
  let s2 = sv_and_acc(w(w(wr5(s1, 2048, 49, 46, 50, 46, 51), 2053, 46), 2054, 52), 2048, 7, 6, 3356) in
  let s3 = sv_and_acc(wr6(s2, 2048, 118, 49, 46, 50, 46, 51), 2048, 6, 2, 3356) in
  rec_acc(sv_and_acc(s3, 2048, 0, 1, 3356), 10, 3356);

fn chk_11(s:ints) -> ints =
  let s1 = sv_and_acc(w(w(w(wr6(w(s, 3356, 1), 2048, 49, 46, 50, 46, 51, 45), 2054, 97), 2055, 95), 2056, 49), 2048, 9, 2, 3356) in
  rec_acc(sv_and_acc(w(w(w(wr6(s1, 2048, 49, 46, 50, 46, 51, 43), 2054, 97), 2055, 36), 2056, 98), 2048, 9, 2, 3356), 11, 3356);

fn chk_12(s:ints) -> ints =
  let s1 = sv_and_acc(w(w(wr6(w(s, 3356, 1), 2048, 49, 46, 48, 46, 48, 45), 2054, 48), 2055, 97), 2048, 8, 0, 3356) in
  rec_acc(sv_and_acc(w(wr6(s1, 2048, 49, 46, 48, 46, 48, 45), 2054, 48), 2048, 7, 0, 3356), 12, 3356);

// ---------------------------------------------------------------------------
// Checks 13..22: SPDX 2.3 License Expression Guard
// ---------------------------------------------------------------------------
fn wr_mit(s:ints, o:int) -> ints = w(w(w(s, o, 77), o+1, 73), o+2, 84);
fn wr_isc(s:ints, o:int) -> ints = w(w(w(s, o, 73), o+1, 83), o+2, 67);
fn wr_apache(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s, o, 65), o+1, 112), o+2, 97), o+3, 99), o+4, 104), o+5, 101), o+6, 45), o+7, 50), o+8, 46), o+9, 48);
fn wr_llvm_exc(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, o, 76), o+1, 76), o+2, 86), o+3, 77), o+4, 45), o+5, 101), o+6, 120), o+7, 99),
    o+8, 101), o+9, 112), o+10, 116), o+11, 105), o+12, 111), o+13, 110);
fn wr_and(s:ints, o:int) -> ints = wr5(s, o, 32, 65, 78, 68, 32);
fn wr_or(s:ints, o:int) -> ints = w(w(w(w(s, o, 32), o+1, 79), o+2, 82), o+3, 32);
fn wr_with(s:ints, o:int) -> ints = wr6(s, o, 32, 87, 73, 84, 72, 32);

fn rec_spdx_ok_cnt(s:ints, idx:int, exp_idc:int) -> ints =
  rec(s, idx, (r(s, 3200) == 0 && r(s, 3202) == exp_idc) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  rec_spdx_ok_cnt(spdx_validate(wr_mit(s, 2048), 2048, 3), 13, 1);

fn chk_14_step(s:ints, acc:int) -> ints =
  (r(s, 3200) == 0 && r(s, 3202) == 2) ? s : w(s, acc, 0);

fn chk_14(s:ints) -> ints =
  let s1 = chk_14_step(spdx_validate(wr_apache(wr_and(wr_mit(w(s, 3356, 1), 2048), 2051), 2056), 2048, 18), 3356) in
  rec_acc(chk_14_step(spdx_validate(wr_mit(wr_or(wr_isc(s1, 2048), 2051), 2055), 2048, 10), 3356), 14, 3356);

fn chk_15(s:ints) -> ints =
  rec_eq(spdx_validate(wr_llvm_exc(wr_with(wr_apache(s, 2048), 2058), 2064), 2048, 30), 15, 3200, 0);

fn rec_chk16(s:ints) -> ints =
  rec(s, 16, (r(s, 3200) == 0 && r(s, 3203) == 0) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  rec_chk16(spdx_validate(w(wr_mit(wr_or(wr_apache(w(wr_and(w(wr_isc(wr_or(wr_mit(w(s, 2048, 40), 2049), 2052), 2056), 2059, 41), 2060), 2065, 40), 2066), 2076), 2080), 2083, 41), 2048, 36));

fn chk_17(s:ints) -> ints =
  rec_eq(spdx_validate(w(w(w(s, 2048, 70), 2049, 79), 2050, 79), 2048, 3), 17, 3200, 3);

fn chk_18(s:ints) -> ints =
  rec_eq(spdx_validate(w(w(w(wr_with(wr_apache(s, 2048), 2058), 2064, 70), 2065, 79), 2066, 79), 2048, 19), 18, 3200, 6);

fn chk_19(s:ints) -> ints =
  let s1 = spdx_and_acc(wr_mit(w(w(s, 3356, 1), 2048, 40), 2049), 2048, 4, 4, 3356) in
  let s2 = spdx_and_acc(w(wr_mit(s1, 2048), 2051, 41), 2048, 4, 4, 3356) in
  rec_acc(spdx_and_acc(w(w(s2, 2048, 41), 2049, 40), 2048, 2, 4, 3356), 19, 3356);

fn chk_20(s:ints) -> ints =
  let s1 = spdx_and_acc(w(w(w(s, 3356, 1), 2048, 40), 2049, 41), 2048, 2, 7, 3356) in
  rec_acc(spdx_and_acc(s1, 2048, 0, 1, 3356), 20, 3356);

fn chk_21(s:ints) -> ints =
  let s1 = spdx_and_acc(w(w(w(w(wr_mit(w(s, 3356, 1), 2048), 2051, 32), 2052, 65), 2053, 78), 2054, 68), 2048, 7, 8, 3356) in
  let s2 = spdx_and_acc(wr_mit(w(w(w(w(s1, 2048, 65), 2049, 78), 2050, 68), 2051, 32), 2052), 2048, 7, 5, 3356) in
  let s3 = spdx_and_acc(wr_isc(wr5(wr_mit(s2, 2048), 2051, 32, 97, 110, 100, 32), 2056), 2048, 11, 5, 3356) in
  let s4 = spdx_and_acc(wr_isc(w(wr_mit(s3, 2048), 2051, 32), 2052), 2048, 7, 5, 3356) in
  rec_acc(spdx_and_acc(wr5(wr_mit(s4, 2048), 2051, 32, 87, 73, 84, 72), 2048, 8, 8, 3356), 21, 3356);

fn chk_22(s:ints) -> ints =
  let s1 = spdx_and_acc(w(wr_mit(w(s, 3356, 1), 2048), 2051, 59), 2048, 4, 2, 3356) in
  rec_acc(spdx_and_acc(wr_isc(w(wr_mit(s1, 2048), 2051, 38), 2052), 2048, 7, 2, 3356), 22, 3356);

// ---------------------------------------------------------------------------
// Checks 23..32: SLSA v1 Provenance & SHA-256 Digest Verifier (std/sha256.gs)
// ---------------------------------------------------------------------------
fn rec_kat_ok(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 192) == 1 && r(s, 3375) == 0) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  rec_kat_ok(diff32(iterate(decode_hex32_step, 32, wr_empty_sha_hex(std_sha256_digest_bytes_run(s, 256, 0), 4160), 4160, 4128), 96, 4128, 3375), 23);

fn chk_24(s:ints) -> ints =
  rec_kat_ok(diff32(iterate(decode_hex32_step, 32, wr_abc_sha_hex(std_sha256_digest_bytes_run(wr_abc(s, 256), 256, 3), 4160), 4160, 4128), 96, 4128, 3375), 24);

fn rec_chk25(s:ints) -> ints =
  let ok = (r(s, 3264) == 0 && r(s, 3265) == 1 && r(s, 3266) == 1 && r(s, 3267) == 1 && r(s, 3268) == 1) ? 1 : 0 in
  rec(s, 25, ok);

fn chk_25(s:ints) -> ints =
  rec_chk25(slsa_verify(build_valid_slsa_env(wr_hello_sc(s, 256)), 2048, 205, 20));

fn rec_chk26(s:ints) -> ints =
  rec(s, 26, (r(s, 3264) == 0 && r(s, 3268) == 1) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  rec_chk26(slsa_verify(build_valid_slsa_env(wr_hello_sc(s, 256)), 2048, 205, 20));

fn rec_slsa_mismatch(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 3264) == 8 && r(s, 3268) == 0) ? 1 : 0);

fn flip_b0_lsb(s:ints) -> ints = w(s, 256, r(s, 256) ^ 1);

fn chk_27(s:ints) -> ints =
  rec_slsa_mismatch(slsa_verify(flip_b0_lsb(build_valid_slsa_env(wr_hello_sc(s, 256))), 2048, 205, 20), 27);

fn chk_28(s:ints) -> ints =
  rec_slsa_mismatch(slsa_verify(w(build_valid_slsa_env(wr_hello_sc(s, 256)), 2184, 102), 2048, 205, 20), 28);

fn chk_29(s:ints) -> ints =
  rec_eq(slsa_verify(w(build_valid_slsa_env(wr_hello_sc(s, 256)), 2247, 34), 2048, 205, 20), 29, 3264, 7);

fn chk_30(s:ints) -> ints =
  let s1 = slsa_and_acc(w(build_valid_slsa_env(wr_hello_sc(w(s, 3356, 1), 256)), 2184, 103), 2048, 205, 20, 6, 3356) in
  rec_acc(slsa_and_acc(w(build_valid_slsa_env(wr_hello_sc(s1, 256)), 2184, 69), 2048, 205, 20, 6, 3356), 30, 3356);

fn chk_31(s:ints) -> ints =
  let s1 = slsa_and_acc(w(build_valid_slsa_env(wr_hello_sc(w(s, 3356, 1), 256)), 2095, 50), 2048, 205, 20, 2, 3356) in
  rec_acc(slsa_and_acc(w(build_valid_slsa_env(wr_hello_sc(s1, 256)), 2050, 88), 2048, 205, 20, 1, 3356), 31, 3356);

fn chk_32(s:ints) -> ints =
  let s1 = slsa_and_acc(w(build_valid_slsa_env(wr_hello_sc(w(s, 3356, 1), 256)), 2140, 88), 2048, 205, 20, 4, 3356) in
  rec_acc(slsa_and_acc(w(build_valid_slsa_env(wr_hello_sc(s1, 256)), 2153, 88), 2048, 205, 20, 5, 3356), 32, 3356);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_semver(s:ints) -> ints =
  chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))));

fn run_spdx(s:ints) -> ints =
  chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(s))))))))));

fn run_slsa(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(s))))))))));

fn finish_write(s:ints) -> ints =
  let sv_ok = r(s, 3390) == 12 ? 1 : 0 in
  let sp_ok = r(s, 3391) == 10 ? 1 : 0 in
  let sl_ok = r(s, 3392) == 10 ? 1 : 0 in
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 32 && total == 32 && sv_ok == 1 && sp_ok == 1 && sl_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, sv_ok), 7941, sp_ok), 7942, sl_ok), 7943, 1396920369);

fn finish(s:ints) -> ints =
  finish_write(
    iterate(sum_range_step, 10,
      iterate(sum_range_step, 10,
        iterate(sum_range_step, 12, w(w(w(s, 3390, 0), 3391, 0), 3392, 0), 7944, 3390),
        7956, 3391),
      7966, 3392));

fn main(s:ints) -> ints =
  finish(run_slsa(run_spdx(run_semver(zero_range(s, 7936, 48)))));
