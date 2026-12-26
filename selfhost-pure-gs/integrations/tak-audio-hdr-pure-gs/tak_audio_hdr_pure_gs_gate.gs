// Pure-GS zero-libc strict Tom's lossless Audio Kompressor (.tak) container
// header and LE24 metadata block stream security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);
fn pb(s:ints, o:int, v:int) -> ints = w(s, 2000 + o, v);

fn le24(s:ints, o:int) -> int =
  rb(s, o) + rb(s, o + 1) * 256 + rb(s, o + 2) * 65536;

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  pb(pb(pb(pb(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put_blk_hdr(s:ints, o:int, btype:int, sz:int) -> ints =
  put4(s, o, btype, sz % 256, (sz / 256) % 256, (sz / 65536) % 256);

// State slots s[0..15]:
//  0: mode (0=CHECK_MAGIC, 1=CHECK_BLK, 25=GEN_PADS,
//           26=CASE_DONE, 27=LOAD_CASE, 28=ALL_DONE)
//  1: pos (byte offset in s[2000..])
//  2: blk_cnt (metadata blocks processed, cap 16)
//  3: has_si (0/1)
//  8: err (0=OK, 1..11)
//  9: cur_case_id (0..41)
// 10: buf_len
// 11: gen_rem
// 13: write_pos (builder cursor)
//
// Results summary: s[7936..7943] = (1, 42, pass, fail, 1, 1, 1, MAGIC)
// Per-case flags: s[7944..7985] (1=PASS, 0=FAIL)
// Per-case got error code: s[7986..8027]

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

fn is_tak_magic(s:ints) -> int =
  (rb(s, 0) == 116 && rb(s, 1) == 66 && rb(s, 2) == 97 && rb(s, 3) == 75) ? 1 : 0; // "tBaK"

fn step_check_magic(s:ints) -> ints =
  let blen = r(s, 10) in
  (blen < 8) ? fail(s, 1)
  : (is_tak_magic(s) == 0) ? fail(s, 2)
  : w(w(w(w(s, 1, 4), 2, 0), 3, 0), 0, 1);

fn step_check_blk(s:ints) -> ints =
  let pos = r(s, 1) in
  let cnt = r(s, 2) in
  let has_si = r(s, 3) in
  let blen = r(s, 10) in
  (cnt >= 16) ? fail(s, 3)
  : (pos + 4 > blen) ? fail(s, 4)
  : (let bt = rb(s, pos) in
     let sz = le24(s, pos + 1) in
     (bt > 7) ? fail(s, 5)
     : (bt == 0)
       ? ((sz != 0) ? fail(s, 6)
          : (has_si == 0) ? fail(s, 7)
          : (pos + 4 != blen) ? fail(s, 8)
          : w(w(s, 8, 0), 0, 26))
     : (bt == 1 && has_si == 1) ? fail(s, 9)
     : (bt == 1 && sz != 10) ? fail(s, 10)
     : (sz > blen - pos - 4) ? fail(s, 11)
     : w(w(w(s, 1, pos + 4 + sz), 2, cnt + 1), 3, (bt == 1) ? 1 : has_si));

// ---- Test Case Builders ----
fn emit_magic(s:ints) -> ints =
  w(put4(s, 0, 116, 66, 97, 75), 13, 4);

fn emit_bad_magic(s:ints, a:int, b:int, c:int, d:int) -> ints =
  w(put4(s, 0, a, b, c, d), 13, 4);

fn emit_blk(s:ints, bt:int, sz:int) -> ints =
  let p = r(s, 13) in
  w(put_blk_hdr(s, p, bt, sz), 13, p + 4 + sz);

fn emit_blk_raw_hdr(s:ints, bt:int, sz:int) -> ints =
  let p = r(s, 13) in
  w(put_blk_hdr(s, p, bt, sz), 13, p + 4);

fn start_parse(s:ints) -> ints =
  let len = r(s, 13) in
  w(w(w(s, 10, len), 8, 0), 0, 0);

fn start_parse_len(s:ints, len:int) -> ints =
  w(w(w(s, 10, len), 8, 0), 0, 0);

fn base_si(s:ints) -> ints = emit_blk(emit_magic(s), 1, 10);

fn step_gen_pads(s:ints) -> ints =
  let rem = r(s, 11) in
  (rem > 0) ? w(emit_blk(s, 5, 0), 11, rem - 1)
  : start_parse(emit_blk(s, 0, 0));

fn load_a(s:ints, cid:int) -> ints =
  (cid == 0) ? start_parse(emit_blk(base_si(s), 0, 0))
  : (cid == 1) ? start_parse(emit_blk(emit_blk(base_si(s), 2, 20), 0, 0))
  : (cid == 2) ? start_parse(emit_blk(emit_blk(base_si(s), 3, 12), 0, 0))
  : (cid == 3) ? start_parse(emit_blk(emit_blk(base_si(s), 4, 4), 0, 0))
  : (cid == 4) ? start_parse(emit_blk(emit_blk(base_si(s), 5, 8), 0, 0))
  : (cid == 5) ? start_parse(emit_blk(emit_blk(base_si(s), 6, 16), 0, 0))
  : (cid == 6) ? start_parse(emit_blk(emit_blk(base_si(s), 7, 6), 0, 0))
  : (cid == 7) ? start_parse(emit_blk(emit_blk(emit_blk(emit_blk(emit_blk(emit_blk(emit_blk(base_si(s), 2, 4), 3, 4), 4, 4), 5, 4), 6, 16), 7, 4), 0, 0))
  : (cid == 8) ? start_parse(emit_blk(emit_blk(emit_blk(emit_magic(s), 5, 4), 1, 10), 0, 0))
  : (cid == 9) ? start_parse(emit_blk(emit_blk(base_si(s), 5, 0), 0, 0))
  : (cid == 10) ? w(w(base_si(s), 11, 14), 0, 25) // 1 + 14 + 1 = 16 blocks OK
  : (cid == 11) ? start_parse(emit_blk(emit_blk(base_si(s), 2, 0), 0, 0))
  : (cid == 12) ? start_parse(emit_blk(emit_blk(emit_blk(base_si(s), 5, 2), 5, 6), 0, 0))
  : start_parse(emit_blk(emit_blk(base_si(s), 5, 256), 0, 0));

fn load_b(s:ints, cid:int) -> ints =
  (cid == 14) ? start_parse_len(s, 0)
  : (cid == 15) ? start_parse_len(emit_magic(s), 4)
  : (cid == 16) ? start_parse_len(emit_magic(s), 7)
  : (cid == 17) ? start_parse(emit_blk(emit_blk(emit_bad_magic(s, 102, 76, 97, 67), 1, 10), 0, 0)) // "fLaC"
  : (cid == 18) ? start_parse(emit_blk(emit_blk(emit_bad_magic(s, 116, 98, 97, 107), 1, 10), 0, 0)) // "tbak"
  : (cid == 19) ? start_parse(emit_blk(emit_blk(emit_bad_magic(s, 116, 66, 97, 88), 1, 10), 0, 0)) // "tBaX"
  : (cid == 20) ? start_parse(emit_blk(emit_blk(emit_bad_magic(s, 0, 0, 0, 0), 1, 10), 0, 0))
  : (cid == 21) ? w(w(base_si(s), 11, 15), 0, 25) // 1 + 15 + 1 = 17 blocks -> err 3
  : (cid == 22) ? start_parse(base_si(s)) // missing END -> err 4
  : (cid == 23) ? start_parse_len(base_si(s), 19) // 1 byte truncated hdr -> err 4
  : (cid == 24) ? start_parse_len(base_si(s), 21) // 3 bytes truncated hdr -> err 4
  : (cid == 25) ? start_parse(emit_blk(emit_blk(base_si(s), 8, 0), 0, 0))
  : (cid == 26) ? start_parse(emit_blk(emit_blk(base_si(s), 127, 0), 0, 0))
  : start_parse(emit_blk(emit_blk(base_si(s), 255, 0), 0, 0));

fn load_c(s:ints, cid:int) -> ints =
  (cid == 28) ? start_parse(emit_blk_raw_hdr(base_si(s), 0, 1))
  : (cid == 29) ? start_parse(emit_blk_raw_hdr(base_si(s), 0, 256))
  : (cid == 30) ? start_parse(emit_blk(emit_magic(s), 0, 0))
  : (cid == 31) ? start_parse(emit_blk(emit_blk(emit_magic(s), 5, 4), 0, 0))
  : (cid == 32) ? start_parse_len(emit_blk(base_si(s), 0, 0), 23)
  : (cid == 33) ? start_parse_len(emit_blk(base_si(s), 0, 0), 30)
  : (cid == 34) ? start_parse(emit_blk(emit_blk(base_si(s), 1, 10), 0, 0))
  : (cid == 35) ? start_parse(emit_blk(emit_blk(emit_blk(base_si(s), 5, 0), 1, 10), 0, 0))
  : (cid == 36) ? start_parse(emit_blk(emit_blk(emit_magic(s), 1, 9), 0, 0))
  : (cid == 37) ? start_parse(emit_blk(emit_blk(emit_magic(s), 1, 11), 0, 0))
  : (cid == 38) ? start_parse(emit_blk(emit_blk(emit_magic(s), 1, 0), 0, 0))
  : (cid == 39) ? start_parse_len(base_si(s), 17)
  : (cid == 40) ? start_parse_len(emit_blk(base_si(s), 5, 10), 31)
  : start_parse(emit_blk_raw_hdr(base_si(s), 5, 16777215));

fn expected_err(cid:int) -> int =
  (cid <= 13) ? 0
  : (cid <= 16) ? 1
  : (cid <= 20) ? 2
  : (cid == 21) ? 3
  : (cid <= 24) ? 4
  : (cid <= 27) ? 5
  : (cid <= 29) ? 6
  : (cid <= 31) ? 7
  : (cid <= 33) ? 8
  : (cid <= 35) ? 9
  : (cid <= 38) ? 10
  : 11;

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
  : (m == 25) ? step_gen_pads(s)
  : (m == 0) ? step_check_magic(s)
  : (m == 1) ? step_check_blk(s)
  : s;

fn init_and_run(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(w(w(s, 7936, 1), 7937, 42), 7938, 0), 7939, 0), 7940, 1), 7941, 1), 7942, 1), 7943, 1413565259) in
  let s2 = w(w(s1, 9, 0), 0, 27) in
  iterate(step, 5000, s2);

fn main(s:ints) -> ints = init_and_run(s);
