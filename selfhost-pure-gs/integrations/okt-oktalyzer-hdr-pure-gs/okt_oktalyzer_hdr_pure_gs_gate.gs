// Pure-GS zero-libc strict Amiga Oktalyzer (.okt) IFF-like chunk stream
// parser and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);
fn pb(s:ints, o:int, v:int) -> ints = w(s, 2000 + o, v);

fn be16(s:ints, o:int) -> int = rb(s, o) * 256 + rb(s, o + 1);
fn be32_hi_bad(s:ints, o:int) -> int = (rb(s, o) >= 64) ? 1 : 0;
fn be32_pos(s:ints, o:int) -> int =
  rb(s, o) * 16777216 + rb(s, o + 1) * 65536 + rb(s, o + 2) * 256 + rb(s, o + 3);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  pb(pb(pb(pb(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put_be32(s:ints, o:int, v:int) -> ints =
  put4(s, o, (v / 16777216) % 256, (v / 65536) % 256, (v / 256) % 256, v % 256);

fn put_be16(s:ints, o:int, v:int) -> ints =
  pb(pb(s, o, (v / 256) % 256), o + 1, v % 256);

// State slots s[0..15]:
//  0: mode (0=CHECK_MAGIC, 1=CHECK_CHUNK, 25=GEN_PBODS,
//           26=CASE_DONE, 27=LOAD_CASE, 28=ALL_DONE)
//  1: pos (byte offset in s[2000..])
//  2: chunk_cnt (cap 24)
//  3: has_cmod (0/1)
//  4: has_samp (0/1)
//  8: err (0=OK, 1..14)
//  9: cur_case_id (0..41)
// 10: buf_len
// 11: gen_rem
// 13: write_pos (builder cursor)
//
// Results summary: s[7936..7943] = (1, 42, pass, fail, 1, 1, 1, MAGIC)
// Per-case flags: s[7944..7985] (1=PASS, 0=FAIL)
// Per-case got error code: s[7986..8027]

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

fn is_okt_magic(s:ints) -> int =
  // "OKTASONG" = 79,75,84,65,83,79,78,71
  (rb(s, 0) == 79 && rb(s, 1) == 75 && rb(s, 2) == 84 && rb(s, 3) == 65
   && rb(s, 4) == 83 && rb(s, 5) == 79 && rb(s, 6) == 78 && rb(s, 7) == 71) ? 1 : 0;

fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn id_printable(s:ints, o:int) -> int =
  (is_print(rb(s, o)) == 1 && is_print(rb(s, o + 1)) == 1
   && is_print(rb(s, o + 2)) == 1 && is_print(rb(s, o + 3)) == 1) ? 1 : 0;

fn id_eq(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (rb(s, o) == a && rb(s, o + 1) == b && rb(s, o + 2) == c && rb(s, o + 3) == d) ? 1 : 0;

fn cmod_flags_ok(s:ints, o:int) -> int =
  (rb(s, o) <= 1 && rb(s, o + 1) <= 1 && rb(s, o + 2) <= 1 && rb(s, o + 3) <= 1
   && rb(s, o + 4) <= 1 && rb(s, o + 5) <= 1 && rb(s, o + 6) <= 1 && rb(s, o + 7) <= 1) ? 1 : 0;

fn step_check_magic(s:ints) -> ints =
  let blen = r(s, 10) in
  (blen < 8) ? fail(s, 1)
  : (is_okt_magic(s) == 0) ? fail(s, 2)
  : w(w(w(w(w(s, 1, 8), 2, 0), 3, 0), 4, 0), 0, 1);

fn step_check_chunk(s:ints) -> ints =
  let pos = r(s, 1) in
  let cnt = r(s, 2) in
  let hc = r(s, 3) in
  let hs = r(s, 4) in
  let blen = r(s, 10) in
  (pos == blen)
    ? ((hc == 0) ? fail(s, 13) : (hs == 0) ? fail(s, 14) : w(w(s, 8, 0), 0, 26))
  : (cnt >= 24) ? fail(s, 3)
  : (pos + 8 > blen) ? fail(s, 4)
  : (id_printable(s, pos) == 0) ? fail(s, 5)
  : (be32_hi_bad(s, pos + 4) == 1) ? fail(s, 6)
  : (let sz = be32_pos(s, pos + 4) in
     (sz > blen - pos - 8) ? fail(s, 6)
     : (id_eq(s, pos, 67, 77, 79, 68) == 1) // "CMOD"
       ? ((hc == 1) ? fail(s, 7)
          : (sz != 8) ? fail(s, 8)
          : (cmod_flags_ok(s, pos + 8) == 0) ? fail(s, 9)
          : w(w(w(s, 1, pos + 8 + sz), 2, cnt + 1), 3, 1))
     : (id_eq(s, pos, 83, 65, 77, 80) == 1) // "SAMP"
       ? ((sz % 32 != 0 || sz > 1152) ? fail(s, 10)
          : w(w(w(s, 1, pos + 8 + sz), 2, cnt + 1), 4, 1))
     : (id_eq(s, pos, 83, 80, 69, 69) == 1) // "SPEE"
       ? ((sz != 2 || be16(s, pos + 8) < 1 || be16(s, pos + 8) > 15) ? fail(s, 11)
          : w(w(s, 1, pos + 8 + sz), 2, cnt + 1))
     : (id_eq(s, pos, 83, 76, 69, 78) == 1 || id_eq(s, pos, 80, 76, 69, 78) == 1) // "SLEN"/"PLEN"
       ? ((sz != 2) ? fail(s, 12)
          : w(w(s, 1, pos + 8 + sz), 2, cnt + 1))
     : w(w(s, 1, pos + 8 + sz), 2, cnt + 1));

// ---- Test Builders ----
fn emit_magic(s:ints) -> ints =
  w(put4(put4(s, 0, 79, 75, 84, 65), 4, 83, 79, 78, 71), 13, 8);

fn emit_bad_magic(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w(put4(put4(s, 0, a, b, c, d), 4, e, f, g, h), 13, 8);

fn emit_chk_hdr(s:ints, a:int, b:int, c:int, d:int, sz:int) -> ints =
  let p = r(s, 13) in
  w(put_be32(put4(s, p, a, b, c, d), p + 4, sz), 13, p + 8);

fn emit_chk(s:ints, a:int, b:int, c:int, d:int, sz:int) -> ints =
  let p = r(s, 13) in
  w(put_be32(put4(s, p, a, b, c, d), p + 4, sz), 13, p + 8 + sz);

fn emit_cmod(s:ints, v:int) -> ints =
  let p = r(s, 13) in
  let s1 = put_be32(put4(s, p, 67, 77, 79, 68), p + 4, 8) in
  w(put4(put4(s1, p + 8, v, v, v, v), p + 12, v, v, v, v), 13, p + 16);

fn emit_cmod_mix(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_be32(put4(s, p, 67, 77, 79, 68), p + 4, 8) in
  w(put4(put4(s1, p + 8, 1, 0, 1, 0), p + 12, 0, 1, 0, 1), 13, p + 16);

fn emit_cmod_bad_at(s:ints, off:int, val:int) -> ints =
  let p = r(s, 13) in
  pb(emit_cmod(s, 0), p + 8 + off, val);

fn emit_samp(s:ints, sz:int) -> ints = emit_chk(s, 83, 65, 77, 80, sz);
fn emit_spee(s:ints, spd:int) -> ints =
  let p = r(s, 13) in
  w(put_be16(put_be32(put4(s, p, 83, 80, 69, 69), p + 4, 2), p + 8, spd), 13, p + 10);
fn emit_slen(s:ints, sz:int) -> ints = emit_chk(s, 83, 76, 69, 78, sz);
fn emit_plen(s:ints, sz:int) -> ints = emit_chk(s, 80, 76, 69, 78, sz);
fn emit_patt(s:ints, sz:int) -> ints = emit_chk(s, 80, 65, 84, 84, sz);
fn emit_pbod(s:ints, sz:int) -> ints = emit_chk(s, 80, 66, 79, 68, sz);
fn emit_sbod(s:ints, sz:int) -> ints = emit_chk(s, 83, 66, 79, 68, sz);

fn start_p(s:ints) -> ints =
  let len = r(s, 13) in w(w(w(s, 10, len), 8, 0), 0, 0);
fn start_plen(s:ints, len:int) -> ints = w(w(w(s, 10, len), 8, 0), 0, 0);
fn base_ok(s:ints) -> ints = emit_samp(emit_cmod(emit_magic(s), 0), 32);

fn step_gen_pbods(s:ints) -> ints =
  let rem = r(s, 11) in
  (rem > 0) ? w(emit_pbod(s, 0), 11, rem - 1)
  : start_p(s);

fn load_a(s:ints, cid:int) -> ints =
  (cid == 0) ? start_p(base_ok(s))
  : (cid == 1) ? start_p(emit_samp(emit_cmod(emit_magic(s), 1), 32))
  : (cid == 2) ? start_p(emit_samp(emit_cmod_mix(emit_magic(s)), 32))
  : (cid == 3) ? start_p(emit_samp(emit_cmod(emit_magic(s), 0), 0))
  : (cid == 4) ? start_p(emit_samp(emit_cmod(emit_magic(s), 0), 1152))
  : (cid == 5) ? start_p(emit_spee(base_ok(s), 1))
  : (cid == 6) ? start_p(emit_spee(base_ok(s), 15))
  : (cid == 7) ? start_p(emit_slen(base_ok(s), 2))
  : (cid == 8) ? start_p(emit_plen(base_ok(s), 2))
  : (cid == 9) ? start_p(emit_patt(base_ok(s), 128))
  : (cid == 10) ? start_p(emit_sbod(emit_pbod(base_ok(s), 16), 64))
  : (cid == 11) ? start_p(emit_sbod(emit_pbod(emit_patt(emit_plen(emit_slen(emit_spee(base_ok(s), 6), 2), 2), 8), 16), 32))
  : (cid == 12) ? start_p(emit_cmod(emit_samp(emit_magic(s), 32), 0))
  : w(w(base_ok(s), 11, 22), 0, 25); // 2 + 22 = 24 chunks OK

fn load_b(s:ints, cid:int) -> ints =
  (cid == 14) ? start_plen(s, 0)
  : (cid == 15) ? start_plen(emit_magic(s), 7)
  : (cid == 16) ? start_p(emit_samp(emit_cmod(emit_bad_magic(s, 70, 79, 82, 77, 88, 88, 88, 88), 0), 32))
  : (cid == 17) ? start_p(emit_samp(emit_cmod(emit_bad_magic(s, 111, 107, 116, 97, 115, 111, 110, 103), 0), 32))
  : (cid == 18) ? start_p(emit_samp(emit_cmod(emit_bad_magic(s, 79, 75, 84, 65, 83, 79, 78, 88), 0), 32))
  : (cid == 19) ? w(w(base_ok(s), 11, 23), 0, 25) // 2 + 23 = 25 chunks -> err 3
  : (cid == 20) ? start_plen(base_ok(s), 65) // trailing 1 byte -> err 4
  : (cid == 21) ? start_plen(base_ok(s), 68) // truncated hdr 4 bytes -> err 4
  : (cid == 22) ? start_p(emit_chk(base_ok(s), 0, 65, 66, 67, 0))
  : (cid == 23) ? start_p(emit_chk(base_ok(s), 65, 31, 66, 67, 0))
  : (cid == 24) ? start_p(emit_chk(base_ok(s), 65, 66, 127, 67, 0))
  : (cid == 25) ? start_p(emit_chk_hdr(base_ok(s), 80, 66, 79, 68, 128 * 16777216)) // hi bit 0x80 -> err 6
  : (cid == 26) ? start_plen(emit_pbod(base_ok(s), 10), 81) // 1 byte short -> err 6
  : start_p(emit_chk_hdr(base_ok(s), 80, 66, 79, 68, 500)); // exceeds buf_len -> err 6

fn load_c(s:ints, cid:int) -> ints =
  (cid == 28) ? start_p(emit_cmod(base_ok(s), 0))
  : (cid == 29) ? start_p(emit_samp(emit_chk(emit_magic(s), 67, 77, 79, 68, 7), 32))
  : (cid == 30) ? start_p(emit_samp(emit_chk(emit_magic(s), 67, 77, 79, 68, 10), 32))
  : (cid == 31) ? start_p(emit_samp(emit_cmod_bad_at(emit_magic(s), 0, 2), 32))
  : (cid == 32) ? start_p(emit_samp(emit_cmod_bad_at(emit_magic(s), 7, 255), 32))
  : (cid == 33) ? start_p(emit_samp(emit_cmod(emit_magic(s), 0), 31))
  : (cid == 34) ? start_p(emit_samp(emit_cmod(emit_magic(s), 0), 33))
  : (cid == 35) ? start_p(emit_samp(emit_cmod(emit_magic(s), 0), 1184))
  : (cid == 36) ? start_p(emit_chk(base_ok(s), 83, 80, 69, 69, 1))
  : (cid == 37) ? start_p(emit_spee(base_ok(s), 0))
  : (cid == 38) ? start_p(emit_spee(base_ok(s), 16))
  : (cid == 39) ? start_p(emit_slen(base_ok(s), 4))
  : (cid == 40) ? start_p(emit_samp(emit_magic(s), 32))
  : start_p(emit_cmod(emit_magic(s), 0));

fn expected_err(cid:int) -> int =
  (cid <= 13) ? 0
  : (cid <= 15) ? 1
  : (cid <= 18) ? 2
  : (cid == 19) ? 3
  : (cid <= 21) ? 4
  : (cid <= 24) ? 5
  : (cid <= 27) ? 6
  : (cid == 28) ? 7
  : (cid <= 30) ? 8
  : (cid <= 32) ? 9
  : (cid <= 35) ? 10
  : (cid <= 38) ? 11
  : (cid == 39) ? 12
  : (cid == 40) ? 13
  : 14;

fn __l_dispatch_load(s0:ints, cid:int) -> ints =
  (cid < 14) ? load_a(s0, cid)
  : (cid < 28) ? load_b(s0, cid)
  : load_c(s0, cid);

fn step_load(s:ints) -> ints =
  let cid = r(s, 9) in
  (cid >= 42) ? w(s, 0, 28)
  : __l_dispatch_load(w(w(s, 13, 0), 8, 0), cid);

fn step_case_done(s:ints) -> ints =
  let cid = r(s, 9) in
  let got = r(s, 8) in
  let exp = expected_err(cid) in
  let ok = (got == exp) ? 1 : 0 in
  let pc = r(s, 7938) + ok in
  let fc = r(s, 7939) + (1 - ok) in
  w(w(w(w(w(w(s, 7944 + cid, ok), 7986 + cid, got), 7938, pc), 7939, fc), 9, cid + 1), 0, 27);

fn step(s:ints, i:int) -> ints =
  let m = r(s, 0) in
  (m == 28) ? s
  : (m == 27) ? step_load(s)
  : (m == 26) ? step_case_done(s)
  : (m == 25) ? step_gen_pbods(s)
  : (m == 0) ? step_check_magic(s)
  : (m == 1) ? step_check_chunk(s)
  : s;

fn init_and_run(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(w(w(s, 7936, 1), 7937, 42), 7938, 0), 7939, 0), 7940, 1), 7941, 1), 7942, 1), 7943, 1330336833) in
  let s2 = w(w(s1, 9, 0), 0, 27) in
  iterate(step, 5000, s2);

fn main(s:ints) -> ints = init_and_run(s);
