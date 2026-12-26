// Pure-GS zero-libc strict Amiga ProTracker (.mod) 1084-byte header,
// 31 sample descriptors, pattern order table, and exact payload bounds
// security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);
fn pb(s:ints, o:int, v:int) -> ints = w(s, 2000 + o, v);

fn be16(s:ints, o:int) -> int = rb(s, o) * 256 + rb(s, o + 1);
fn put_be16(s:ints, o:int, v:int) -> ints =
  pb(pb(s, o, (v / 256) % 256), o + 1, v % 256);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  pb(pb(pb(pb(s, o, a), o + 1, b), o + 2, c), o + 3, d);

// State slots s[0..15]:
//  0: mode (0=ZERO_BUF, 1=CHECK_HDR, 2=CHECK_ORDER, 3=CHECK_SAMPLE,
//           4=CHECK_BOUNDS, 26=CASE_DONE, 27=LOAD_CASE, 28=ALL_DONE)
//  1: idx (loop cursor for order/sample/zeroing)
//  2: channels (4, 6, 8)
//  3: song_len (1..128)
//  4: max_pat (max order[0..song_len-1])
//  5: sample_bytes (accumulated sum(sample_len * 2))
//  8: err (0=OK, 1..9)
//  9: cur_case_id (0..41)
// 10: buf_len
//
// Results summary: s[7936..7943] = (1, 42, pass, fail, 1, 1, 1, MAGIC)
// Per-case flags: s[7944..7985] (1=PASS, 0=FAIL)
// Per-case got error code: s[7986..8027]

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// Tag allowlist at offset 1080 -> channel count (0 = invalid)
fn tag_channels(s:ints) -> int =
  let a = rb(s, 1080) in
  let b = rb(s, 1081) in
  let c = rb(s, 1082) in
  let d = rb(s, 1083) in
  (a == 77 && b == 46 && c == 75 && d == 46) ? 4   // "M.K."
  : (a == 77 && b == 33 && c == 75 && d == 33) ? 4 // "M!K!"
  : (a == 52 && b == 67 && c == 72 && d == 78) ? 4 // "4CHN"
  : (a == 54 && b == 67 && c == 72 && d == 78) ? 6 // "6CHN"
  : (a == 56 && b == 67 && c == 72 && d == 78) ? 8 // "8CHN"
  : 0;

fn step_check_hdr(s:ints) -> ints =
  let blen = r(s, 10) in
  let ch = (blen >= 1084) ? tag_channels(s) : 0 in
  let sl = (blen >= 1084) ? rb(s, 950) : 0 in
  (blen < 1084) ? fail(s, 1)
  : (ch == 0) ? fail(s, 2)
  : (sl < 1 || sl > 128) ? fail(s, 3)
  : w(w(w(w(w(w(s, 2, ch), 3, sl), 4, 0), 5, 0), 1, 0), 0, 2);

fn step_check_order(s:ints) -> ints =
  let i = r(s, 1) in
  let sl = r(s, 3) in
  let mp = r(s, 4) in
  let entry = (i < 128) ? rb(s, 952 + i) : 0 in
  let nmp = (i < sl && entry > mp) ? entry : mp in
  (i >= 128) ? w(w(s, 1, 0), 0, 3)
  : (entry >= 64) ? fail(s, 4)
  : w(w(s, 4, nmp), 1, i + 1);

fn step_check_sample(s:ints) -> ints =
  let i = r(s, 1) in
  let sb = r(s, 5) in
  let off = 20 + i * 30 in
  let slen = (i < 31) ? be16(s, off + 22) : 0 in
  let ft = (i < 31) ? rb(s, off + 24) : 0 in
  let vol = (i < 31) ? rb(s, off + 25) : 0 in
  let rstart = (i < 31) ? be16(s, off + 26) : 0 in
  let rlen = (i < 31) ? be16(s, off + 28) : 0 in
  (i >= 31) ? w(s, 0, 4)
  : (ft > 15) ? fail(s, 5)
  : (vol > 64) ? fail(s, 6)
  : (rlen > 1 && rstart + rlen > slen) ? fail(s, 7)
  : w(w(s, 5, sb + slen * 2), 1, i + 1);

fn step_check_bounds(s:ints) -> ints =
  let ch = r(s, 2) in
  let npat = r(s, 4) + 1 in
  let pbytes = npat * ch * 256 in
  let sbytes = r(s, 5) in
  let blen = r(s, 10) in
  (1084 + pbytes > blen) ? fail(s, 8)
  : (1084 + pbytes + sbytes > blen) ? fail(s, 9)
  : w(w(s, 8, 0), 0, 26);

// ---- Test Header Builders ----
fn put_mk(s:ints) -> ints = put4(s, 1080, 77, 46, 75, 46);   // "M.K."
fn put_mkk(s:ints) -> ints = put4(s, 1080, 77, 33, 75, 33);  // "M!K!"
fn put_4chn(s:ints) -> ints = put4(s, 1080, 52, 67, 72, 78); // "4CHN"
fn put_6chn(s:ints) -> ints = put4(s, 1080, 54, 67, 72, 78); // "6CHN"
fn put_8chn(s:ints) -> ints = put4(s, 1080, 56, 67, 72, 78); // "8CHN"

fn set_smp(s:ints, idx:int, slen:int, ft:int, vol:int, rs:int, rl:int) -> ints =
  let o = 20 + idx * 30 in
  put_be16(put_be16(pb(pb(put_be16(s, o + 22, slen), o + 24, ft), o + 25, vol), o + 26, rs), o + 28, rl);

fn base_mod(s:ints, blen:int) -> ints =
  w(pb(put_mk(s), 950, 1), 10, blen);

fn go_hdr(s:ints) -> ints = w(w(s, 8, 0), 0, 1);

fn load_a(s:ints, cid:int) -> ints =
  (cid == 0) ? go_hdr(base_mod(s, 2108))
  : (cid == 1) ? go_hdr(w(pb(put_mkk(s), 950, 1), 10, 2108))
  : (cid == 2) ? go_hdr(w(pb(put_4chn(s), 950, 1), 10, 2108))
  : (cid == 3) ? go_hdr(w(pb(put_6chn(s), 950, 1), 10, 2620))
  : (cid == 4) ? go_hdr(w(pb(put_8chn(s), 950, 1), 10, 3132))
  : (cid == 5) ? go_hdr(w(pb(put_mk(s), 950, 128), 10, 2108))
  : (cid == 6) ? go_hdr(pb(base_mod(s, 1084 + 64 * 1024), 952, 63))
  : (cid == 7) ? go_hdr(set_smp(base_mod(s, 2308), 0, 100, 15, 64, 0, 0))
  : (cid == 8) ? go_hdr(set_smp(base_mod(s, 2308), 0, 100, 0, 32, 999, 1))
  : (cid == 9) ? go_hdr(set_smp(base_mod(s, 2308), 0, 100, 0, 32, 40, 60))
  : (cid == 10) ? go_hdr(set_smp(base_mod(s, 2208), 30, 50, 0, 32, 10, 40))
  : (cid == 11) ? go_hdr(set_smp(set_smp(base_mod(s, 2108 + 60), 0, 10, 0, 10, 0, 0), 15, 20, 0, 20, 0, 0))
  : (cid == 12) ? go_hdr(pb(pb(base_mod(s, 1084 + 2048), 950, 2), 953, 1))
  : go_hdr(base_mod(s, 3000));

fn load_b(s:ints, cid:int) -> ints =
  (cid == 14) ? go_hdr(base_mod(s, 0))
  : (cid == 15) ? go_hdr(base_mod(s, 1083))
  : (cid == 16) ? go_hdr(base_mod(s, 512))
  : (cid == 17) ? go_hdr(w(pb(put4(s, 1080, 70, 76, 84, 52), 950, 1), 10, 2108)) // "FLT4"
  : (cid == 18) ? go_hdr(w(pb(put4(s, 1080, 70, 76, 84, 56), 950, 1), 10, 3132)) // "FLT8"
  : (cid == 19) ? go_hdr(w(pb(put4(s, 1080, 50, 67, 72, 78), 950, 1), 10, 2108)) // "2CHN"
  : (cid == 20) ? go_hdr(w(pb(put4(s, 1080, 0, 0, 0, 0), 950, 1), 10, 2108))
  : (cid == 21) ? go_hdr(w(pb(put4(s, 1080, 77, 46, 75, 33), 950, 1), 10, 2108)) // "M.K!"
  : (cid == 22) ? go_hdr(pb(base_mod(s, 2108), 950, 0))
  : (cid == 23) ? go_hdr(pb(base_mod(s, 2108), 950, 129))
  : (cid == 24) ? go_hdr(pb(base_mod(s, 2108), 950, 255))
  : (cid == 25) ? go_hdr(pb(base_mod(s, 1084 + 65 * 1024), 952, 64))
  : (cid == 26) ? go_hdr(pb(base_mod(s, 2108), 952 + 127, 64))
  : go_hdr(pb(base_mod(s, 2108), 952 + 5, 200));

fn load_c(s:ints, cid:int) -> ints =
  (cid == 28) ? go_hdr(set_smp(base_mod(s, 2108), 0, 0, 16, 0, 0, 0))
  : (cid == 29) ? go_hdr(set_smp(base_mod(s, 2108), 30, 0, 255, 0, 0, 0))
  : (cid == 30) ? go_hdr(set_smp(base_mod(s, 2108), 0, 0, 0, 65, 0, 0))
  : (cid == 31) ? go_hdr(set_smp(base_mod(s, 2108), 15, 0, 0, 128, 0, 0))
  : (cid == 32) ? go_hdr(set_smp(base_mod(s, 2308), 0, 100, 0, 0, 50, 51))
  : (cid == 33) ? go_hdr(set_smp(base_mod(s, 2108), 0, 0, 0, 0, 0, 2))
  : (cid == 34) ? go_hdr(set_smp(base_mod(s, 2200), 30, 29, 0, 0, 10, 20))
  : (cid == 35) ? go_hdr(set_smp(base_mod(s, 2308), 0, 100, 0, 0, 65535, 2))
  : (cid == 36) ? go_hdr(base_mod(s, 2107))
  : (cid == 37) ? go_hdr(w(pb(put_6chn(s), 950, 1), 10, 2619))
  : (cid == 38) ? go_hdr(w(pb(put_8chn(s), 950, 1), 10, 3131))
  : (cid == 39) ? go_hdr(pb(pb(base_mod(s, 2108), 950, 2), 953, 1))
  : (cid == 40) ? go_hdr(set_smp(base_mod(s, 2108 + 19), 0, 10, 0, 0, 0, 0))
  : go_hdr(set_smp(base_mod(s, 2108), 0, 65535, 0, 0, 0, 0));

fn expected_err(cid:int) -> int =
  (cid <= 13) ? 0
  : (cid <= 16) ? 1
  : (cid <= 21) ? 2
  : (cid <= 24) ? 3
  : (cid <= 27) ? 4
  : (cid <= 29) ? 5
  : (cid <= 31) ? 6
  : (cid <= 35) ? 7
  : (cid <= 39) ? 8
  : 9;

fn __l_dispatch_load(s0:ints, cid:int) -> ints =
  (cid < 14) ? load_a(s0, cid)
  : (cid < 28) ? load_b(s0, cid)
  : load_c(s0, cid);

// Zero 1084 bytes (136 * 8 = 1088) cleanly in mode 0 before loading case
fn step_zero_buf(s:ints) -> ints =
  let i = r(s, 1) in
  let o = 2000 + i * 8 in
  (i >= 136) ? __l_dispatch_load(w(s, 8, 0), r(s, 9))
  : w(w(w(w(w(w(w(w(w(s, o, 0), o + 1, 0), o + 2, 0), o + 3, 0), o + 4, 0), o + 5, 0), o + 6, 0), o + 7, 0), 1, i + 1);

fn step_load(s:ints) -> ints =
  let cid = r(s, 9) in
  (cid >= 42) ? w(s, 0, 28)
  : w(w(s, 1, 0), 0, 0);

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
  : (m == 0) ? step_zero_buf(s)
  : (m == 1) ? step_check_hdr(s)
  : (m == 2) ? step_check_order(s)
  : (m == 3) ? step_check_sample(s)
  : (m == 4) ? step_check_bounds(s)
  : s;

fn init_and_run(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(w(w(s, 7936, 1), 7937, 42), 7938, 0), 7939, 0), 7940, 1), 7941, 1), 7942, 1), 7943, 1297040452) in
  let s2 = w(w(s1, 9, 0), 0, 27) in
  iterate(step, 20000, s2);

fn main(s:ints) -> ints = init_and_run(s);
