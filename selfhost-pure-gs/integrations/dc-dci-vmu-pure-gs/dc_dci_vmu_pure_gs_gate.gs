// Autonomous deterministic Pure-GS zero-libc Sega Dreamcast .dci VMU directory entry validator.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..31]      : active 32-byte .dci directory entry (0x00..0x1F)
//   s[1000]       : parser error code (0=OK)
//   s[1001]       : scratch: bad filename byte count
//   s[1002]       : scratch: non-space filename byte count
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x44434931)
//
// Error codes:
//   0=OK, 1=trunc<32, 2=bad file_type, 3=bad copy_protect,
//   4=first_block>255, 5=bad filename (non-printable or all-spaces),
//   6=invalid BCD timestamp, 7=bad file_size_blocks or buf_len overflow,
//   8=header_offset >= file_size_blocks

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_le16(s:ints, off:int) -> int =
  r(s, off) + r(s, off + 1) * 256;

fn __l_bcd_val(b:int) -> int =
  let hi = (b >> 4) & 15 in
  let lo = b & 15 in
  (hi <= 9 && lo <= 9) ? (hi * 10 + lo) : -1;

fn __l_fn_step(s:ints, i:int) -> ints =
  let c = r(s, 4 + i) in
  let bad = (c < 32 || c > 126) ? 1 : 0 in
  let ns = (c > 32 && c <= 126) ? 1 : 0 in
  w(w(s, 1001, r(s, 1001) + bad), 1002, r(s, 1002) + ns);

fn __l_chk_basic(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 1000, buf_len < 32 ? 1 : 0) in
  let ft = r(s0, 0) in
  let s1 = __l_set_err(s0, (ft != 51 && ft != 204) ? 2 : 0) in
  let cp = r(s1, 1) in
  let s2 = __l_set_err(s1, (cp != 0 && cp != 255) ? 3 : 0) in
  let fb = __l_le16(s2, 2) in
  __l_set_err(s2, fb > 255 ? 4 : 0);

fn __l_chk_bcd(s:ints) -> ints =
  let cen = __l_bcd_val(r(s, 16)) in
  let yr = __l_bcd_val(r(s, 17)) in
  let mo = __l_bcd_val(r(s, 18)) in
  let dy = __l_bcd_val(r(s, 19)) in
  let hr = __l_bcd_val(r(s, 20)) in
  let mn = __l_bcd_val(r(s, 21)) in
  let sc = __l_bcd_val(r(s, 22)) in
  let dw = __l_bcd_val(r(s, 23)) in
  let bad = (cen < 0 || yr < 0 || mo < 1 || mo > 12 || dy < 1 || dy > 31 || hr < 0 || hr > 23 || mn < 0 || mn > 59 || sc < 0 || sc > 59 || dw < 0 || dw > 6) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 6 : 0);

fn verify_dci(s:ints, buf_len:int) -> ints =
  let s0 = __l_chk_basic(s, buf_len) in
  let s1 = w(w(s0, 1001, 0), 1002, 0) in
  let s2 = iterate(__l_fn_step, 12, s1) in
  let fn_bad = (r(s2, 1001) > 0 || r(s2, 1002) == 0) ? 1 : 0 in
  let s3 = __l_set_err(s2, fn_bad == 1 ? 5 : 0) in
  let s4 = __l_chk_bcd(s3) in
  let fsz = __l_le16(s4, 24) in
  let hof = __l_le16(s4, 26) in
  let sz_bad = (fsz < 1 || fsz > 200 || 32 + fsz * 512 > buf_len) ? 1 : 0 in
  let s5 = __l_set_err(s4, sz_bad == 1 ? 7 : 0) in
  __l_set_err(s5, hof >= fsz ? 8 : 0);

fn __l_init_valid(s:ints) -> ints =
  let s1 = w(w(w(w(s, 0, 51), 1, 0), 2, 10), 3, 0) in
  let s2 = w(w(w(w(s1, 4, 83), 5, 65), 6, 86), 7, 69) in
  let s3 = w(w(w(w(s2, 8, 95), 9, 48), 10, 49), 11, 32) in
  let s4 = w(w(w(w(s3, 12, 32), 13, 32), 14, 32), 15, 32) in
  let s5 = w(w(w(w(s4, 16, 32), 17, 38), 18, 18), 19, 38) in
  let s6 = w(w(w(w(s5, 20, 18), 21, 52), 22, 86), 23, 6) in
  let s7 = w(w(w(w(s6, 24, 4), 25, 0), 26, 0), 27, 0) in
  w(w(w(w(s7, 28, 0), 29, 0), 30, 0), 31, 0);

fn __l_mut_g1(s:ints, tid:int) -> ints =
  let v0 = tid == 1 ? 204 : tid == 7 ? 0 : tid == 8 ? 52 : tid == 9 ? 255 : r(s, 0) in
  let v1 = tid == 2 ? 255 : tid == 10 ? 1 : tid == 11 ? 127 : tid == 12 ? 254 : r(s, 1) in
  let v2 = tid == 13 ? 0 : tid == 14 ? 255 : tid == 15 ? 0 : r(s, 2) in
  let v3 = tid == 15 ? 1 : r(s, 3) in
  w(w(w(w(s, 0, v0), 1, v1), 2, v2), 3, v3);

fn __l_mut_fn(s:ints, tid:int) -> ints =
  let v4 = tid == 16 ? 32 : tid == 18 ? 32 : tid == 19 ? 0 : r(s, 4) in
  let v5 = tid == 18 ? 32 : tid == 20 ? 31 : r(s, 5) in
  let v6 = tid == 18 ? 32 : tid == 21 ? 127 : r(s, 6) in
  let v7 = tid == 18 ? 32 : tid == 22 ? 128 : r(s, 7) in
  let v8 = tid == 18 ? 32 : tid == 23 ? 255 : r(s, 8) in
  let v9 = tid == 18 ? 32 : r(s, 9) in
  let v10 = tid == 18 ? 32 : r(s, 10) in
  w(w(w(w(w(w(w(s, 4, v4), 5, v5), 6, v6), 7, v7), 8, v8), 9, v9), 10, v10);

fn __l_mut_bcd(s:ints, tid:int) -> ints =
  let v16 = tid == 24 ? 26 : tid == 32 ? 25 : tid == 33 ? 32 : r(s, 16) in
  let v17 = tid == 25 ? 160 : tid == 32 ? 153 : tid == 33 ? 0 : r(s, 17) in
  let v18 = tid == 26 ? 0 : tid == 27 ? 19 : r(s, 18) in
  let v19 = tid == 28 ? 0 : tid == 29 ? 50 : r(s, 19) in
  let v20 = tid == 30 ? 36 : r(s, 20) in
  let v21 = tid == 31 ? 96 : r(s, 21) in
  let v22 = tid == 34 ? 96 : r(s, 22) in
  let v23 = tid == 35 ? 7 : r(s, 23) in
  let s1 = w(w(w(w(s, 16, v16), 17, v17), 18, v18), 19, v19) in
  w(w(w(w(s1, 20, v20), 21, v21), 22, v22), 23, v23);

fn __l_mut_sz(s:ints, tid:int) -> ints =
  let v24 = tid == 36 ? 0 : tid == 37 ? 1 : (tid == 38 || tid == 39) ? 200 : tid == 40 ? 201 : r(s, 24) in
  let v26 = tid == 41 ? 3 : tid == 42 ? 4 : tid == 43 ? 5 : r(s, 26) in
  w(w(s, 24, v24), 26, v26);

fn __l_buf_len(tid:int) -> int =
  tid == 3 ? 0 :
  tid == 4 ? 15 :
  tid == 5 ? 31 :
  tid == 6 ? 32 :
  tid == 37 ? 544 :
  tid == 38 ? 102432 :
  tid == 39 ? 102431 :
  tid == 40 ? 200000 : 4096;

fn __l_exp_err(tid:int) -> int =
  (tid >= 3 && tid <= 5) ? 1 :
  (tid >= 7 && tid <= 9) ? 2 :
  (tid >= 10 && tid <= 12) ? 3 :
  tid == 15 ? 4 :
  (tid >= 18 && tid <= 23) ? 5 :
  ((tid >= 24 && tid <= 31) || tid == 34 || tid == 35) ? 6 :
  (tid == 6 || tid == 36 || tid == 39 || tid == 40) ? 7 :
  (tid == 42 || tid == 43) ? 8 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s0 = __l_init_valid(s) in
  let s1 = __l_mut_g1(s0, tid) in
  let s2 = __l_mut_fn(s1, tid) in
  let s3 = __l_mut_bcd(s2, tid) in
  let s4 = __l_mut_sz(s3, tid) in
  let s5 = verify_dci(s4, __l_buf_len(tid)) in
  let got = r(s5, 1000) in
  let ok = got == __l_exp_err(tid) ? 1 : 0 in
  w(w(s5, 7000 + tid, ok), 7100 + tid, got);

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
  w(w(w(w(w(w(s2, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1145260337);
