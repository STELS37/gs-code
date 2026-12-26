// Autonomous deterministic Pure-GS zero-libc Bally Astrocade .bin cartridge header validator.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..37]      : active header (0x00..0x15) + 16-byte payload sample window (0x16..0x25)
//   s[1000]       : parser error code (0=OK)
//   s[1001]       : scratch: title seen NUL (0/1)
//   s[1002]       : scratch: title printable char count
//   s[1003]       : scratch: title bad byte count (control/high/post-NUL nonzero)
//   s[1004]       : scratch: payload all-zero count
//   s[1005]       : scratch: payload all-0xFF count
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x42414c59)
//
// Error codes:
//   0=OK, 1=trunc<22, 2=bad 0x55 sentinel, 3=bad rom_size allowlist,
//   4=OOB next_menu_ptr, 5=OOB entry_ptr (not in [0x2000, 0x2000+rom_size)),
//   6=bad menu_count (>8), 7=bad title (empty/non-printable/post-NUL nonzero),
//   8=blank payload (all-0x00 or all-0xFF)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_le16(s:ints, off:int) -> int =
  r(s, off) + r(s, off + 1) * 256;

fn __l_title_step(s:ints, i:int) -> ints =
  let c = r(s, 6 + i) in
  let seen = r(s, 1001) in
  let is_z = c == 0 ? 1 : 0 in
  let is_print = (c >= 32 && c <= 126) ? 1 : 0 in
  let bad_inc = ((seen == 1 && is_z == 0) || (seen == 0 && is_z == 0 && is_print == 0)) ? 1 : 0 in
  let new_seen = is_z == 1 ? 1 : seen in
  let pc_inc = (seen == 0 && is_print == 1) ? 1 : 0 in
  w(w(w(s, 1001, new_seen), 1002, r(s, 1002) + pc_inc), 1003, r(s, 1003) + bad_inc);

fn __l_pay_step(s:ints, i:int) -> ints =
  let b = r(s, 22 + i) in
  let z = r(s, 1004) + (b == 0 ? 1 : 0) in
  let f = r(s, 1005) + (b == 255 ? 1 : 0) in
  w(w(s, 1004, z), 1005, f);

fn verify_bally(s:ints, blen:int, rsz:int) -> ints =
  let s0 = w(s, 1000, blen < 22 ? 1 : 0) in
  let s1 = __l_set_err(s0, r(s0, 0) != 85 ? 2 : 0) in
  let sz_ok = (rsz == 2048 || rsz == 4096 || rsz == 8192) ? 1 : 0 in
  let s2 = __l_set_err(s1, sz_ok == 0 ? 3 : 0) in
  let nmp = __l_le16(s2, 1) in
  let nmp_ok = (nmp == 0 || (nmp >= 8192 && nmp <= 16383)) ? 1 : 0 in
  let s3 = __l_set_err(s2, nmp_ok == 0 ? 4 : 0) in
  let ep = __l_le16(s3, 3) in
  let ep_ok = (ep >= 8192 && ep <= 16383 && ep < 8192 + rsz) ? 1 : 0 in
  let s4 = __l_set_err(s3, ep_ok == 0 ? 5 : 0) in
  let mc = r(s4, 5) in
  let s5 = __l_set_err(s4, mc > 8 ? 6 : 0) in
  let s6 = w(w(w(w(w(s5, 1001, 0), 1002, 0), 1003, 0), 1004, 0), 1005, 0) in
  let s7 = iterate(__l_title_step, 16, s6) in
  let t_bad = (r(s7, 1003) > 0 || r(s7, 1002) == 0) ? 1 : 0 in
  let s8 = __l_set_err(s7, t_bad == 1 ? 7 : 0) in
  let s9 = iterate(__l_pay_step, 16, s8) in
  let blank = (r(s9, 1004) == 16 || r(s9, 1005) == 16) ? 1 : 0 in
  __l_set_err(s9, blank == 1 ? 8 : 0);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);

// Valid default: sentinel=0x55, next_menu=0x0000, entry=0x2016, menu_cnt=1, title="ASTRO", payload=0xC9...
fn __l_init_valid(s:ints) -> ints =
  let s0 = iterate(__l_zero_step, 40, s) in
  let s1 = w(w(w(w(w(s0, 0, 85), 1, 0), 2, 0), 3, 22), 4, 32) in
  let s2 = w(w(w(w(w(s1, 5, 1), 6, 65), 7, 83), 8, 84), 9, 82) in
  let s3 = w(s2, 10, 79) in
  w(w(s3, 22, 201), 23, 0);

fn __l_mut_g1(s:ints, tid:int) -> ints =
  let v0 = tid == 9 ? 0 : tid == 10 ? 170 : tid == 11 ? 255 : r(s, 0) in
  let v1 = tid == 4 ? 0 : tid == 5 ? 255 : tid == 16 ? 1 : tid == 17 ? 255 : tid == 18 ? 0 : tid == 19 ? 255 : r(s, 1) in
  let v2 = tid == 4 ? 32 : tid == 5 ? 63 : tid == 16 ? 0 : tid == 17 ? 31 : tid == 18 ? 64 : tid == 19 ? 255 : r(s, 2) in
  w(w(w(s, 0, v0), 1, v1), 2, v2);

fn __l_mut_ep(s:ints, tid:int) -> ints =
  let v3 = tid == 20 ? 0 : tid == 21 ? 255 : tid == 22 ? 0 : tid == 23 ? 255 :
           tid == 24 ? 0 : tid == 25 ? 0 : tid == 26 ? 255 : tid == 27 ? 255 : tid == 28 ? 255 : r(s, 3) in
  let v4 = tid == 20 ? 0 : tid == 21 ? 31 : tid == 22 ? 64 : tid == 23 ? 255 :
           tid == 24 ? 40 : tid == 25 ? 48 : tid == 26 ? 39 : tid == 27 ? 47 : tid == 28 ? 63 : r(s, 4) in
  let v5 = tid == 29 ? 0 : tid == 30 ? 8 : tid == 31 ? 9 : tid == 32 ? 255 : tid == 43 ? 1 : r(s, 5) in
  w(w(w(s, 3, v3), 4, v4), 5, v5);

fn __l_mut_title_pay(s:ints, tid:int) -> ints =
  let v6 = tid == 33 ? 0 : tid == 34 ? 1 : tid == 35 ? 31 : tid == 36 ? 127 : tid == 37 ? 128 : r(s, 6) in
  let v12 = tid == 38 ? 65 : tid == 39 ? 65 : r(s, 12) in
  let s1 = w(w(s, 6, v6), 12, v12) in
  let s2 = tid == 39 ? w(w(w(w(w(w(s1, 11, 65), 13, 65), 14, 65), 15, 65), 16, 65), 17, 65) : s1 in
  let s3 = tid == 39 ? w(w(w(w(s2, 18, 65), 19, 65), 20, 65), 21, 65) : s2 in
  let s4 = tid == 40 ? w(s3, 22, 0) : s3 in
  tid == 41 ? w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s4, 22, 255), 23, 255), 24, 255), 25, 255), 26, 255), 27, 255), 28, 255), 29, 255), 30, 255), 31, 255), 32, 255), 33, 255), 34, 255), 35, 255), 36, 255), 37, 255) : s4;

fn __l_blen(tid:int) -> int =
  tid == 6 ? 0 : tid == 7 ? 5 : tid == 8 ? 21 : 38;

fn __l_rsz(tid:int) -> int =
  tid == 0 ? 2048 : tid == 1 ? 4096 : tid == 2 ? 8192 :
  tid == 12 ? 0 : tid == 13 ? 1024 : tid == 14 ? 3072 : tid == 15 ? 16384 :
  tid == 24 ? 2048 : tid == 25 ? 4096 : tid == 26 ? 2048 : tid == 27 ? 4096 : tid == 28 ? 8192 : 4096;

fn __l_exp_err(tid:int) -> int =
  (tid >= 6 && tid <= 8) ? 1 :
  (tid >= 9 && tid <= 11) ? 2 :
  (tid >= 12 && tid <= 15) ? 3 :
  (tid >= 16 && tid <= 19) ? 4 :
  (tid >= 20 && tid <= 25) ? 5 :
  (tid == 31 || tid == 32) ? 6 :
  (tid >= 33 && tid <= 38) ? 7 :
  (tid == 40 || tid == 41) ? 8 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s0 = __l_init_valid(s) in
  let s1 = __l_mut_g1(s0, tid) in
  let s2 = __l_mut_ep(s1, tid) in
  let s3 = __l_mut_title_pay(s2, tid) in
  let s4 = verify_bally(s3, __l_blen(tid), __l_rsz(tid)) in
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
  w(w(w(w(w(w(s2, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1111575641);
