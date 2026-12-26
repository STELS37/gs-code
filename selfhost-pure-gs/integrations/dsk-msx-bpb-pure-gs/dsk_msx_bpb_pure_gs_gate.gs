// Autonomous deterministic Pure-GS zero-libc MSX-DOS .dsk (360KB/720KB) FAT12 BPB verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : active 512-byte FAT12 boot sector
//   s[1000]       : parser error code (0=OK)
//   s[2000..2511] : valid 512-byte 720KB MSX-DOS boot sector template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x4D535831)
//
// Error codes:
//   0=OK, 1=trunc<512, 2=bad jump byte, 3=bad OEM name, 4=bad bytes_per_sector (!=512),
//   5=bad sectors_per_cluster (not 1/2), 6=bad reserved_sectors (!=1), 7=bad num_fats (!=2),
//   8=bad root_entries, 9=bad total_sectors (not 720/1440), 10=bad media_desc (not F8/F9),
//   11=bad sectors_per_fat (not 2..3), 12=bad sectors_per_track (!=9),
//   13=bad num_heads (not 1..2), 14=geometry mismatch (total != 80*heads*9)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u16le(s:ints, o:int) -> int = r(s, o) + r(s, o + 1) * 256;
fn wr2(s:ints, o:int, v:int) -> ints = w(w(s, o, v & 255), o + 1, (v >> 8) & 255);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_oem_step(s:ints, i:int) -> ints =
  let b = r(s, 3 + i) in
  let bad = (b < 32 || b > 126) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 3 : 0);

fn __l_chk_bpb_a(s:ints) -> ints =
  let bps = r_u16le(s, 11) in
  let spc = r(s, 13) in
  let rsv = r_u16le(s, 14) in
  let nf = r(s, 16) in
  let s1 = __l_set_err(s, bps != 512 ? 4 : 0) in
  let s2 = __l_set_err(s1, (spc != 1 && spc != 2) ? 5 : 0) in
  let s3 = __l_set_err(s2, rsv != 1 ? 6 : 0) in
  __l_set_err(s3, nf != 2 ? 7 : 0);

fn __l_chk_bpb_b(s:ints) -> ints =
  let re = r_u16le(s, 17) in
  let re_bad = (re < 16 || re > 224 || (re & 15) != 0) ? 1 : 0 in
  let tot = r_u16le(s, 19) in
  let md = r(s, 21) in
  let s1 = __l_set_err(s, re_bad == 1 ? 8 : 0) in
  let s2 = __l_set_err(s1, (tot != 720 && tot != 1440) ? 9 : 0) in
  __l_set_err(s2, (md != 248 && md != 249) ? 10 : 0);

fn __l_chk_bpb_c(s:ints) -> ints =
  let spf = r_u16le(s, 22) in
  let spt = r_u16le(s, 24) in
  let nh = r_u16le(s, 26) in
  let tot = r_u16le(s, 19) in
  let s1 = __l_set_err(s, (spf != 2 && spf != 3) ? 11 : 0) in
  let s2 = __l_set_err(s1, spt != 9 ? 12 : 0) in
  let s3 = __l_set_err(s2, (nh != 1 && nh != 2) ? 13 : 0) in
  __l_set_err(s3, tot != 80 * nh * 9 ? 14 : 0);

fn verify_msx(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 1000, buf_len < 512 ? 1 : 0) in
  let jmp = r(s0, 0) in
  let s1 = __l_set_err(s0, (jmp != 235 && jmp != 233) ? 2 : 0) in
  let s2 = iterate(__l_oem_step, 8, s1) in
  let s3 = __l_chk_bpb_a(s2) in
  let s4 = __l_chk_bpb_b(s3) in
  __l_chk_bpb_c(s4);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, 2000 + i, 0);
fn __l_init_oem(s:ints, i:int) -> ints = w(s, 2003 + i, 77 + i);
fn __l_copy_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));
fn __l_load_tpl(s:ints) -> ints = iterate(__l_copy_step, 512, s);

fn init_tpl(s:ints) -> ints =
  let s0 = iterate(__l_zero_step, 512, s) in
  let s1 = w(w(w(s0, 2000, 235), 2001, 254), 2002, 144) in
  let s2 = iterate(__l_init_oem, 8, s1) in
  let s3 = w(w(wr2(s2, 2011, 512), 2013, 2), 2016, 2) in
  let s4 = wr2(wr2(s3, 2014, 1), 2017, 112) in
  let s5 = w(wr2(s4, 2019, 1440), 2021, 249) in
  wr2(wr2(wr2(s5, 2022, 3), 2024, 9), 2026, 2);

fn __l_set_360(s:ints) -> ints =
  let s1 = w(wr2(s, 19, 720), 21, 248) in
  wr2(wr2(s1, 22, 2), 26, 1);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? __l_set_360(s) :
  tid == 2 ? w(s, 0, 233) :
  tid == 3 ? w(s, 13, 1) :
  tid == 7 ? w(s, 0, 0) :
  tid == 8 ? w(s, 0, 234) :
  tid == 9 ? w(s, 3, 0) :
  tid == 10 ? w(s, 10, 127) :
  tid == 11 ? w(s, 6, 10) :
  tid == 12 ? wr2(s, 11, 256) :
  tid == 13 ? wr2(s, 11, 1024) :
  tid == 14 ? w(s, 13, 0) :
  tid == 15 ? w(s, 13, 4) :
  s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? wr2(s, 14, 0) :
  tid == 17 ? wr2(s, 14, 2) :
  tid == 18 ? w(s, 16, 1) :
  tid == 19 ? w(s, 16, 3) :
  tid == 20 ? wr2(s, 17, 0) :
  tid == 21 ? wr2(s, 17, 16) :
  tid == 22 ? wr2(s, 17, 224) :
  tid == 23 ? wr2(s, 17, 240) :
  tid == 24 ? wr2(s, 17, 113) :
  tid == 25 ? wr2(s, 19, 0) :
  tid == 26 ? wr2(s, 19, 2880) :
  tid == 27 ? w(s, 21, 240) :
  tid == 28 ? w(s, 21, 253) :
  tid == 29 ? w(s, 21, 248) :
  s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? wr2(s, 22, 1) :
  tid == 31 ? wr2(s, 22, 2) :
  tid == 32 ? wr2(s, 22, 3) :
  tid == 33 ? wr2(s, 22, 4) :
  tid == 34 ? wr2(s, 24, 8) :
  tid == 35 ? wr2(s, 24, 18) :
  tid == 36 ? wr2(s, 24, 0) :
  tid == 37 ? wr2(s, 26, 0) :
  tid == 38 ? wr2(s, 26, 3) :
  tid == 39 ? wr2(s, 26, 1) :
  tid == 40 ? wr2(s, 19, 720) :
  tid == 42 ? __l_set_360(s) :
  tid == 43 ? w(w(s, 3, 32), 10, 126) :
  s;

fn __l_len(tid:int) -> int =
  tid == 4 ? 511 :
  tid == 5 ? 32 :
  tid == 6 ? 0 :
  tid == 41 ? 737280 :
  tid == 42 ? 368640 :
  512;

fn __l_exp(tid:int) -> int =
  tid >= 4 && tid <= 6 ? 1 :
  tid == 7 || tid == 8 ? 2 :
  tid >= 9 && tid <= 11 ? 3 :
  tid == 12 || tid == 13 ? 4 :
  tid == 14 || tid == 15 ? 5 :
  tid == 16 || tid == 17 ? 6 :
  tid == 18 || tid == 19 ? 7 :
  tid == 20 || tid == 23 || tid == 24 ? 8 :
  tid == 25 || tid == 26 ? 9 :
  tid == 27 || tid == 28 ? 10 :
  tid == 30 || tid == 33 ? 11 :
  tid >= 34 && tid <= 36 ? 12 :
  tid == 37 || tid == 38 ? 13 :
  tid == 39 || tid == 40 ? 14 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_msx(s4, __l_len(tid)) in
  let got = r(s5, 1000) in
  let exp = __l_exp(tid) in
  let ok = got == exp ? 1 : 0 in
  w(w(s5, 7000 + tid, ok), 7100 + tid, got);

fn __l_sum_step(s:ints, tid:int) -> ints =
  let ok = r(s, 7000 + tid) in
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let ff2 = (ok == 0 && ff == 0) ? tid + 1 : ff in
  w(w(s, 7937, passed + ok), 7939, ff2);

fn main(s:ints) -> ints =
  let s0 = init_tpl(s) in
  let s1 = iterate(__l_test_step, 44, s0) in
  let s2 = w(w(s1, 7937, 0), 7939, 0) in
  let s3 = iterate(__l_sum_step, 44, s2) in
  let passed = r(s3, 7937) in
  let overall = passed == 44 ? 1 : 0 in
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1297307697);
