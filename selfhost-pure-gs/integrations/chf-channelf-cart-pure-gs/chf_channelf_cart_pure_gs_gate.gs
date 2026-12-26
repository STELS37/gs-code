// Autonomous deterministic Pure-GS zero-libc Fairchild Channel F .chf/.bin ROM header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..15]      : active 16-byte Channel F ROM header (loads at 0x0800)
//   s[1000]       : parser error code (0=OK)
//   s[1001]       : blank-window zero count
//   s[1002]       : blank-window 0xFF count
//   s[2000..2015] : valid 16-byte Channel F header template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x43484631)
//
// Error codes:
//   0=OK, 1=trunc<16, 2=non-standard rom_size, 3=bad 0x55 marker,
//   4=bad 0x01 hint/flags byte, 5=bad F8 entry opcode at 0x02,
//   6=F8 PI/JMP target OOB [0x0800, 0x0800+rom_size), 7=blank all-00/all-FF entry

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_rom_ok(sz:int) -> int =
  (sz == 2048 || sz == 3072 || sz == 4096 || sz == 6144 || sz == 8192 || sz == 16384) ? 1 : 0;

fn __l_hint_ok(h:int) -> int =
  (h == 0 || h == 2 || h == 8 || h == 43 || h == 44 || h == 85) ? 1 : 0;

fn __l_op_ok(op:int) -> int =
  (op == 40 || op == 41 || op == 32 || op == 112 || op == 208 || op == 22) ? 1 : 0;

fn __l_blank_step(s:ints, i:int) -> ints =
  let b = r(s, 2 + i) in
  let z = r(s, 1001) + (b == 0 ? 1 : 0) in
  let f = r(s, 1002) + (b == 255 ? 1 : 0) in
  w(w(s, 1001, z), 1002, f);

fn __l_chk_hdr(s:ints, buf_len:int, rom_size:int) -> ints =
  let s0 = w(s, 1000, buf_len < 16 ? 1 : 0) in
  let s1 = __l_set_err(s0, __l_rom_ok(rom_size) == 0 ? 2 : 0) in
  let s2 = __l_set_err(s1, r(s1, 0) != 85 ? 3 : 0) in
  __l_set_err(s2, __l_hint_ok(r(s2, 1)) == 0 ? 4 : 0);

fn __l_chk_entry(s:ints, rom_size:int) -> ints =
  let op = r(s, 2) in
  let is_jmp = (op == 40 || op == 41) ? 1 : 0 in
  let tgt = r(s, 3) * 256 + r(s, 4) in
  let oob = (is_jmp == 1 && (tgt < 2048 || tgt >= 2048 + rom_size)) ? 1 : 0 in
  let s1 = __l_set_err(s, __l_op_ok(op) == 0 ? 5 : 0) in
  __l_set_err(s1, oob == 1 ? 6 : 0);

fn verify_chf(s:ints, buf_len:int, rom_size:int) -> ints =
  let s0 = __l_chk_hdr(s, buf_len, rom_size) in
  let s1 = w(w(s0, 1001, 0), 1002, 0) in
  let s2 = iterate(__l_blank_step, 14, s1) in
  let is_blank = (r(s2, 1001) == 14 || r(s2, 1002) == 14) ? 1 : 0 in
  let s3 = __l_set_err(s2, is_blank == 1 ? 7 : 0) in
  __l_chk_entry(s3, rom_size);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, 2000 + i, 0);
fn __l_copy_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));
fn __l_load_tpl(s:ints) -> ints = iterate(__l_copy_step, 16, s);
fn __l_fill_ff_step(s:ints, i:int) -> ints = w(s, 2 + i, 255);
fn __l_fill_00_step(s:ints, i:int) -> ints = w(s, 2 + i, 0);

fn init_tpl(s:ints) -> ints =
  let s0 = iterate(__l_zero_step, 16, s) in
  w(w(w(w(w(s0, 2000, 85), 2001, 43), 2002, 40), 2003, 8), 2004, 16);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? w(w(w(w(s, 1, 44), 2, 41), 3, 12), 4, 0) :
  tid == 2 ? w(w(s, 1, 0), 2, 32) :
  tid == 3 ? w(w(s, 1, 8), 2, 112) :
  tid == 4 ? w(w(s, 1, 85), 2, 208) :
  tid == 5 ? w(w(s, 1, 2), 2, 22) :
  tid == 13 ? w(s, 0, 0) :
  tid == 14 ? w(s, 0, 170) :
  tid == 15 ? w(s, 0, 255) :
  s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 1, 0) :
  tid == 17 ? w(s, 1, 8) :
  tid == 18 ? w(s, 1, 43) :
  tid == 19 ? w(s, 1, 44) :
  tid == 20 ? w(s, 1, 85) :
  tid == 21 ? w(s, 1, 1) :
  tid == 22 ? w(s, 1, 128) :
  tid == 23 ? w(s, 1, 170) :
  tid == 24 ? w(s, 1, 255) :
  tid == 25 ? w(s, 2, 0) :
  tid == 26 ? w(s, 2, 255) :
  tid == 27 ? w(s, 2, 234) :
  tid == 28 ? w(s, 2, 32) :
  tid == 29 ? w(s, 2, 112) :
  s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? w(w(s, 3, 8), 4, 0) :
  tid == 31 ? w(w(s, 3, 15), 4, 255) :
  tid == 32 ? w(w(s, 3, 7), 4, 255) :
  tid == 33 ? w(w(s, 3, 16), 4, 0) :
  tid == 34 ? w(w(w(s, 2, 41), 3, 0), 4, 0) :
  tid == 35 ? w(w(w(s, 2, 41), 3, 255), 4, 255) :
  tid == 36 ? w(w(w(s, 2, 41), 3, 71), 4, 255) :
  tid == 37 ? w(w(w(s, 2, 41), 3, 72), 4, 0) :
  tid == 38 ? iterate(__l_fill_00_step, 14, s) :
  tid == 39 ? iterate(__l_fill_ff_step, 14, s) :
  tid == 40 ? w(iterate(__l_fill_00_step, 14, s), 2, 32) :
  tid == 41 ? w(w(s, 3, 23), 4, 255) :
  tid == 42 ? w(w(s, 3, 24), 4, 0) :
  tid == 43 ? w(s, 0, 84) :
  s;

fn __l_len(tid:int) -> int =
  tid == 6 ? 15 : tid == 7 ? 2 : tid == 8 ? 0 : 16;

fn __l_rsz(tid:int) -> int =
  tid == 1 ? 3072 :
  tid == 2 ? 4096 :
  tid == 3 ? 6144 :
  tid == 4 ? 8192 :
  tid == 5 ? 16384 :
  tid == 9 ? 0 :
  tid == 10 ? 1024 :
  tid == 11 ? 5120 :
  tid == 12 ? 32768 :
  tid == 36 ? 16384 :
  tid == 37 ? 16384 :
  tid == 41 ? 4096 :
  tid == 42 ? 4096 :
  2048;

fn __l_exp(tid:int) -> int =
  tid >= 6 && tid <= 8 ? 1 :
  tid >= 9 && tid <= 12 ? 2 :
  (tid >= 13 && tid <= 15) || tid == 43 ? 3 :
  tid >= 21 && tid <= 24 ? 4 :
  tid >= 25 && tid <= 27 ? 5 :
  (tid >= 32 && tid <= 35) || tid == 37 || tid == 42 ? 6 :
  tid == 38 || tid == 39 ? 7 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_chf(s4, __l_len(tid), __l_rsz(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1128810033);
