// Autonomous deterministic Pure-GS zero-libc Classic Mac OS / BeOS PowerPC PEF
// ("Joy!peff") 40-byte container header and 28-byte section header validator.
// Strict linear s:ints, flat 3-arg iterate, no bit-31 shifts, no if/then/else.
//
// Buffer layout (--geo 16384,0,0 --region-result):
//   s[0..1023]     : active PEF container bytes (byte per slot)
//   s[1024]        : parser error code (0=OK)
//   s[1025]        : parsed section_count
//   s[1026]        : parsed inst_section_count
//   s[1027]        : parsed arch_id (1=pwpc, 2=m68k, 0=invalid)
//   s[1028]        : validated section counter
//   s[1029]        : walk buf_len parameter
//   s[4096..4139]  : per-test PASS (1) / FAIL (0) for 44 vectors
//   s[4200..4243]  : per-test actual value / error code
//   s[16000..16006]: summary ABI (overall_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x504546)
//
// Error codes:
//   0=OK, 1=trunc<40, 2=bad tag1(!="Joy!"), 3=bad tag2(!="peff"), 4=bad arch,
//   5=bad format_version(!=1), 6=bad section_count(1..32), 7=inst_count>section_count,
//   8=nonzero reserved_a, 9=section table trunc, 10=bit-31 overflow, 11=section payload OOB

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be16(s:ints, o:int) -> int = r(s, o) * 256 + r(s, o + 1);
fn be32(s:ints, o:int) -> int =
  r(s, o) * 16777216 + r(s, o + 1) * 65536 + r(s, o + 2) * 256 + r(s, o + 3);

fn b31_bad(s:ints, o:int) -> int =
  let hi = r(s, o) in
  (hi < 0 || hi >= 128) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1024) in
  w(s, 1024, cur == 0 ? code : cur);

fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);

fn clear_step(s:ints, i:int) -> ints = w(s, i, 0);

fn write_pef_hdr(s:ints, sec_cnt:int, inst_cnt:int) -> ints =
  let s1 = iterate(clear_step, 256, s) in
  let s2 = wr4(s1, 0, 74, 111, 121, 33) in       // "Joy!"
  let s3 = wr4(s2, 4, 112, 101, 102, 102) in     // "peff"
  let s4 = wr4(s3, 8, 112, 119, 112, 99) in      // "pwpc"
  let s5 = wr4(s4, 12, 0, 0, 0, 1) in            // format_version == 1
  let s6 = wr4(s5, 16, 170, 187, 204, 221) in    // date_time_stamp
  let s7 = wr4(s6, 20, 0, 1, 0, 0) in            // old_def_version
  let s8 = wr4(s7, 24, 0, 1, 0, 0) in            // old_imp_version
  let s9 = wr4(s8, 28, 0, 1, 0, 0) in            // current_version
  let s10 = w(w(s9, 32, (sec_cnt / 256) & 255), 33, sec_cnt & 255) in
  let s11 = w(w(s10, 34, (inst_cnt / 256) & 255), 35, inst_cnt & 255) in
  wr4(s11, 36, 0, 0, 0, 0);                      // reserved_a == 0

fn write_sec(s:ints, idx:int, off:int, pk_sz:int, kind:int) -> ints =
  let base = 40 + idx * 28 in
  let s1 = wr4(s, base + 8, 0, 0, 0, pk_sz) in
  let s2 = wr4(s1, base + 12, 0, 0, 0, pk_sz) in
  let s3 = wr4(s2, base + 16, 0, 0, (pk_sz / 256) & 255, pk_sz & 255) in
  let s4 = wr4(s3, base + 20, 0, 0, (off / 256) & 255, off & 255) in
  w(w(w(w(s4, base + 24, kind & 255), base + 25, 1), base + 26, 2), base + 27, 0);

fn mut_hdr(s:ints, tid:int) -> ints =
  tid == 9 ? w(s, 0, 88) :
  tid == 10 ? w(s, 3, 63) :
  tid == 11 ? w(s, 4, 80) :
  tid == 12 ? w(s, 7, 120) :
  tid == 13 ? wr4(s, 8, 120, 56, 54, 32) :
  tid == 14 ? wr4(s, 8, 80, 87, 80, 67) :
  tid == 15 ? w(s, 15, 0) :
  tid == 16 ? w(s, 15, 2) :
  tid == 17 ? w(s, 12, 128) :
  tid == 41 ? w(s, 14, 1) :
  tid == 42 ? w(s, 1, 97) : s;

fn mut_cnt(s:ints, tid:int) -> ints =
  tid == 18 ? w(w(s, 33, 0), 35, 0) :
  tid == 19 ? w(s, 33, 33) :
  tid == 20 ? w(s, 35, 2) :
  tid == 21 ? w(s, 39, 1) :
  tid == 36 ? w(s, 36, 1) :
  tid == 37 ? w(s, 37, 255) :
  tid == 38 ? w(s, 38, 16) :
  tid == 39 ? w(w(s, 32, 1), 33, 0) :
  tid == 40 ? w(w(s, 34, 1), 35, 0) : s;

fn mut_sec(s:ints, tid:int) -> ints =
  tid == 30 ? w(s, 56, 128) :
  tid == 31 ? w(s, 60, 128) :
  tid == 32 ? w(s, 88, 255) :
  tid == 33 ? w(s, 59, 40) :
  tid == 34 ? w(w(s, 87, 32), 91, 120) :
  tid == 35 ? w(s, 63, 200) : s;

fn build_sec_layout(s:ints, sc:int, tid:int) -> ints =
  sc == 1 ? write_sec(s, 0, 68, (tid == 22 ? 0 : 32), 0) :
  sc == 2 ? write_sec(write_sec(s, 0, 96, 32, 0), 1, 128, 16, 1) :
  write_sec(write_sec(write_sec(s, 0, 124, 20, 0), 1, 144, 16, 1), 2, 160, 0, 2);

fn build_case(s:ints, tid:int) -> ints =
  let sc = (tid == 1 || tid == 26 || tid == 28 || tid == 32 || tid == 34) ? 2 :
           (tid == 23 || tid == 29) ? 3 : 1 in
  let ic = (tid == 5 || tid == 22) ? 0 : (tid == 23 ? 2 : 1) in
  let s0 = write_pef_hdr(s, sc, ic) in
  let s1 = build_sec_layout(s0, sc, tid) in
  let s2 = (tid == 2 || tid == 25) ? wr4(s1, 8, 109, 54, 56, 107) : s1 in
  let s3 = mut_hdr(s2, tid) in
  let s4 = mut_cnt(s3, tid) in
  mut_sec(s4, tid);

fn case_len(tid:int) -> int =
  tid == 1 ? 144 :
  tid == 4 ? 256 :
  tid == 6 ? 0 :
  tid == 7 ? 39 :
  tid == 8 ? 20 :
  tid == 19 ? 1024 :
  tid == 22 ? 68 :
  tid == 23 ? 160 :
  tid == 26 ? 144 :
  tid == 27 ? 67 :
  tid == 28 ? 95 :
  tid == 29 ? 100 :
  tid == 30 ? 256 :
  tid == 31 ? 256 :
  tid == 32 ? 256 :
  tid == 34 ? 144 :
  tid == 39 ? 1024 :
  tid == 43 ? 99 : 100;

fn case_exp(tid:int) -> int =
  (tid == 6 || tid == 7 || tid == 8) ? 1 :
  (tid == 9 || tid == 10 || tid == 42) ? 2 :
  (tid == 11 || tid == 12) ? 3 :
  (tid == 13 || tid == 14) ? 4 :
  (tid == 15 || tid == 16 || tid == 17 || tid == 41) ? 5 :
  (tid == 18 || tid == 19 || tid == 39) ? 6 :
  (tid == 20 || tid == 40) ? 7 :
  (tid == 21 || tid == 36 || tid == 37 || tid == 38) ? 8 :
  (tid == 24) ? 1 :
  (tid == 25) ? 2 :
  (tid == 26) ? 2 :
  (tid == 27 || tid == 28 || tid == 29) ? 9 :
  (tid == 30 || tid == 31 || tid == 32) ? 10 :
  (tid == 33 || tid == 34 || tid == 35 || tid == 43) ? 11 : 0;

fn check_tag1(s:ints) -> ints =
  let bad = (r(s, 0) != 74 || r(s, 1) != 111 || r(s, 2) != 121 || r(s, 3) != 33) ? 1 : 0 in
  set_err(s, bad == 1 ? 2 : 0);

fn check_tag2(s:ints) -> ints =
  let bad = (r(s, 4) != 112 || r(s, 5) != 101 || r(s, 6) != 102 || r(s, 7) != 102) ? 1 : 0 in
  set_err(s, bad == 1 ? 3 : 0);

fn check_arch(s:ints) -> ints =
  let pwpc = (r(s, 8) == 112 && r(s, 9) == 119 && r(s, 10) == 112 && r(s, 11) == 99) ? 1 : 0 in
  let m68k = (r(s, 8) == 109 && r(s, 9) == 54 && r(s, 10) == 56 && r(s, 11) == 107) ? 1 : 0 in
  let aid = pwpc == 1 ? 1 : (m68k == 1 ? 2 : 0) in
  let s1 = w(s, 1027, aid) in
  set_err(s1, aid == 0 ? 4 : 0);

fn check_ver_res(s:ints) -> ints =
  let vb = b31_bad(s, 12) in
  let ver = be32(s, 12) in
  let s1 = set_err(s, (vb == 1 || ver != 1) ? 5 : 0) in
  let sc = be16(s1, 32) in
  let ic = be16(s1, 34) in
  let s2 = w(w(s1, 1025, sc), 1026, ic) in
  let s3 = set_err(s2, (sc < 1 || sc > 32) ? 6 : 0) in
  let s4 = set_err(s3, ic > sc ? 7 : 0) in
  let rz = (r(s4, 36) != 0 || r(s4, 37) != 0 || r(s4, 38) != 0 || r(s4, 39) != 0) ? 1 : 0 in
  set_err(s4, rz == 1 ? 8 : 0);

fn check_sec_step(s:ints, i:int) -> ints =
  let buf_len = r(s, 1029) in
  let sc = r(s, 1025) in
  let cur_err = r(s, 1024) in
  let active = (cur_err == 0 && i < sc) ? 1 : 0 in
  let base = 40 + i * 28 in
  let pk_b31 = active == 1 ? b31_bad(s, base + 16) : 0 in
  let off_b31 = active == 1 ? b31_bad(s, base + 20) : 0 in
  let pk = active == 1 ? be32(s, base + 16) : 0 in
  let off = active == 1 ? be32(s, base + 20) : 0 in
  let e10 = (pk_b31 == 1 || off_b31 == 1) ? 1 : 0 in
  let e11 = (active == 1 && e10 == 0 && (off > buf_len || pk > buf_len - off)) ? 1 : 0 in
  let code = e10 == 1 ? 10 : (e11 == 1 ? 11 : 0) in
  let s1 = active == 1 ? set_err(s, code) : s in
  let cur_cnt = r(s1, 1028) in
  let nv = (active == 1 && code == 0) ? (cur_cnt + 1) : cur_cnt in
  w(s1, 1028, nv);

fn parse_pef(s:ints, buf_len:int) -> ints =
  let s0 = w(w(w(w(w(w(s, 1024, 0), 1025, 0), 1026, 0), 1027, 0), 1028, 0), 1029, buf_len) in
  let s1 = set_err(s0, buf_len < 40 ? 1 : 0) in
  let s2 = check_tag1(s1) in
  let s3 = check_tag2(s2) in
  let s4 = check_arch(s3) in
  let s5 = check_ver_res(s4) in
  let sc = r(s5, 1025) in
  let cur_err = r(s5, 1024) in
  let tbl_end = 40 + sc * 28 in
  let s6 = (cur_err == 0 && tbl_end > buf_len) ? set_err(s5, 9) : s5 in
  iterate(check_sec_step, 32, s6);

fn test_step(s:ints, tid:int) -> ints =
  let s1 = build_case(s, tid) in
  let s2 = parse_pef(s1, case_len(tid)) in
  let actual = (tid == 24 || tid == 25) ? r(s2, 1027) :
               tid == 26 ? r(s2, 1028) : r(s2, 1024) in
  let exp = case_exp(tid) in
  let ok = actual == exp ? 1 : 0 in
  w(w(s2, 4096 + tid, ok), 4200 + tid, actual);

fn sum_a_step(s:ints, i:int) -> ints =
  let cur = r(s, 16004) in
  let v = r(s, 4096 + i) in
  w(s, 16004, cur + v);

fn sum_b_step(s:ints, i:int) -> ints =
  let cur = r(s, 16005) in
  let v = r(s, 4096 + 22 + i) in
  w(s, 16005, cur + v);

fn first_fail_step(s:ints, i:int) -> ints =
  let cur = r(s, 16003) in
  let ok = r(s, 4096 + i) in
  w(s, 16003, (cur == 0 && ok == 0) ? (i + 1) : cur);

fn main(s:ints) -> ints =
  let s0 = iterate(test_step, 44, s) in
  let s1 = w(w(w(s0, 16003, 0), 16004, 0), 16005, 0) in
  let s2 = iterate(sum_a_step, 22, s1) in
  let s3 = iterate(sum_b_step, 22, s2) in
  let s4 = iterate(first_fail_step, 44, s3) in
  let ga = r(s4, 16004) in
  let gb = r(s4, 16005) in
  let tot = ga + gb in
  let gb_ok = gb == 22 ? 1 : 0 in
  let all_ok = tot == 44 ? 1 : 0 in
  let s5 = w(w(w(s4, 16000, all_ok), 16001, tot), 16002, 44) in
  w(w(w(s5, 16004, ga), 16005, gb_ok), 16006, 5260614); // 0x504546 ("PEF")
