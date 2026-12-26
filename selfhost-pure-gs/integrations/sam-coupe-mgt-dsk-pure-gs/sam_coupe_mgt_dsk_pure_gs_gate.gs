// Autonomous deterministic Pure-GS zero-libc SAM Coupe MGT/SAMDOS .mgt directory validator.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..255]     : active 256-byte MGT directory entry (80x10x2 geometry)
//   s[1000]       : parser error code (0=OK)
//   s[1001]       : scratch: bad filename byte count
//   s[1002]       : scratch: non-space filename byte count
//   s[1003]       : scratch: sector map non-zero byte count (195-byte map at 0x0F..0xD1)
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x4d475431)
//
// Error codes:
//   0=OK, 1=trunc<256, 2=unknown/invalid status/file_type,
//   3=bad filename (non-printable or all-spaces), 4=bad sector_count (0 or >1560),
//   5=bad first_track (not 4..79 and not 128..207), 6=bad first_sector (not 1..10)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_be16(s:ints, off:int) -> int =
  r(s, off) * 256 + r(s, off + 1);

fn __l_fn_step(s:ints, i:int) -> ints =
  let c = r(s, 1 + i) in
  let bad = (c < 32 || c > 126) ? 1 : 0 in
  let ns = (c > 32 && c <= 126) ? 1 : 0 in
  w(w(s, 1001, r(s, 1001) + bad), 1002, r(s, 1002) + ns);

fn __l_map_step(s:ints, i:int) -> ints =
  let nz = r(s, 15 + i) != 0 ? 1 : 0 in
  w(s, 1003, r(s, 1003) + nz);

fn verify_mgt_entry(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 1000, buf_len < 256 ? 1 : 0) in
  let st = r(s0, 0) in
  let erased = st == 0 ? 1 : 0 in
  let ftype = st & 63 in
  let type_bad = (erased == 0 && (ftype < 1 || ftype > 20)) ? 1 : 0 in
  let s1 = __l_set_err(s0, type_bad == 1 ? 2 : 0) in
  let s2 = w(w(w(s1, 1001, 0), 1002, 0), 1003, 0) in
  let s3 = iterate(__l_fn_step, 10, s2) in
  let fn_bad = (erased == 0 && (r(s3, 1001) > 0 || r(s3, 1002) == 0)) ? 1 : 0 in
  let s4 = __l_set_err(s3, fn_bad == 1 ? 3 : 0) in
  let scnt = __l_be16(s4, 11) in
  let sc_bad = (erased == 0 && (scnt < 1 || scnt > 1560)) ? 1 : 0 in
  let s5 = __l_set_err(s4, sc_bad == 1 ? 4 : 0) in
  let trk = r(s5, 13) in
  let trk_ok = ((trk >= 4 && trk <= 79) || (trk >= 128 && trk <= 207)) ? 1 : 0 in
  let s6 = __l_set_err(s5, (erased == 0 && trk_ok == 0) ? 5 : 0) in
  let sec = r(s6, 14) in
  let sec_ok = (sec >= 1 && sec <= 10) ? 1 : 0 in
  let s7 = __l_set_err(s6, (erased == 0 && sec_ok == 0) ? 6 : 0) in
  iterate(__l_map_step, 195, s7);

fn __l_zero_step(s:ints, i:int) -> ints =
  w(s, i, 0);

// Clean valid active entry: status=1 (BASIC), "SAMTEST   ", sectors=4, track=4, sector=1.
fn __l_init_valid(s:ints) -> ints =
  let s0 = iterate(__l_zero_step, 256, s) in
  let s1 = w(w(w(w(s0, 0, 1), 1, 83), 2, 65), 3, 77) in
  let s2 = w(w(w(w(s1, 4, 84), 5, 69), 6, 83), 7, 84) in
  let s3 = w(w(w(s2, 8, 32), 9, 32), 10, 32) in
  w(w(w(w(s3, 11, 0), 12, 4), 13, 4), 14, 1);

fn __l_mut_st(s:ints, tid:int) -> ints =
  let v0 = tid == 0 ? 0 : tid == 2 ? 15 : tid == 3 ? 16 : tid == 4 ? 20 :
           tid == 5 ? 65 : tid == 6 ? 129 : tid == 7 ? 193 :
           tid == 11 ? 64 : tid == 12 ? 128 : tid == 13 ? 192 :
           tid == 14 ? 21 : tid == 15 ? 63 : r(s, 0) in
  w(s, 0, v0);

fn __l_mut_fn(s:ints, tid:int) -> ints =
  let v1 = (tid == 16 || tid == 18 || tid == 19) ? 32 : tid == 20 ? 0 : r(s, 1) in
  let v2 = tid == 18 ? 32 : tid == 21 ? 31 : r(s, 2) in
  let v3 = tid == 18 ? 32 : tid == 22 ? 127 : r(s, 3) in
  let v4 = tid == 18 ? 32 : tid == 23 ? 128 : r(s, 4) in
  let v5 = tid == 18 ? 32 : tid == 24 ? 255 : r(s, 5) in
  let v6 = tid == 18 ? 32 : r(s, 6) in
  let v7 = tid == 18 ? 32 : r(s, 7) in
  w(w(w(w(w(w(w(s, 1, v1), 2, v2), 3, v3), 4, v4), 5, v5), 6, v6), 7, v7);

fn __l_mut_geom(s:ints, tid:int) -> ints =
  let sc_hi = (tid == 27 || tid == 28) ? 6 : tid == 29 ? 255 : 0 in
  let sc_lo = tid == 25 ? 0 : tid == 26 ? 1 : tid == 27 ? 24 : tid == 28 ? 25 : tid == 29 ? 255 : 4 in
  let trk = tid == 30 ? 0 : tid == 31 ? 3 : tid == 32 ? 4 : tid == 33 ? 79 :
            tid == 34 ? 80 : tid == 35 ? 127 : tid == 36 ? 128 : tid == 37 ? 207 :
            tid == 38 ? 208 : 4 in
  let sec = tid == 39 ? 0 : tid == 40 ? 1 : tid == 41 ? 10 : tid == 42 ? 11 : tid == 43 ? 255 : 1 in
  w(w(w(w(s, 11, sc_hi), 12, sc_lo), 13, trk), 14, sec);

fn __l_buf_len(tid:int) -> int =
  tid == 8 ? 0 : tid == 9 ? 14 : tid == 10 ? 255 : 256;

fn __l_exp_err(tid:int) -> int =
  (tid >= 8 && tid <= 10) ? 1 :
  (tid >= 11 && tid <= 15) ? 2 :
  ((tid >= 18 && tid <= 24) && tid != 19) ? 3 :
  (tid == 25 || tid == 28 || tid == 29) ? 4 :
  (tid == 30 || tid == 31 || tid == 34 || tid == 35 || tid == 38) ? 5 :
  (tid == 39 || tid == 42 || tid == 43) ? 6 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s0 = __l_init_valid(s) in
  let s1 = __l_mut_st(s0, tid) in
  let s2 = __l_mut_fn(s1, tid) in
  let s3 = __l_mut_geom(s2, tid) in
  let s4 = verify_mgt_entry(s3, __l_buf_len(tid)) in
  let got = r(s4, 1000) in
  let ok = got == __l_exp_err(tid) ? 1 : 0 in
  w(w(s4, 7000 + tid, ok), 7100 + tid, got);

fn __l_sum_step(s:ints, tid:int) -> ints =
  let ok = r(s, 7000 + tid) in
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let ff2 = (ok == 0 && ff == 0) ? tid + 1 : ff in
  w(w(s, 7937, passed + ok), 7939, ff2);

fn main(s:ints) -> ints =
  let s0 = iterate(__l_test_step, 44, s) in
  let s1 = w(w(s0, 7937, 0), 7939, 0) in
  let s2 = iterate(__l_sum_step, 44, s1) in
  let passed = r(s2, 7937) in
  let overall = passed == 44 ? 1 : 0 in
  w(w(w(w(w(w(s2, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1296519217);
