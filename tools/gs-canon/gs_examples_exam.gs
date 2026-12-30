// tools/gs-canon/gs_examples_exam.gs — Pure-GS zero-libc exam runner for examples/ and Frame ABI parity apps.
// Zero shell, zero python, zero libc. Compiles deterministically via bootstrap/gs-seed.x86_64.elf
// under empty env (env -i PATH="") and verifies:
//   1. universal-std-hello (2x det-compile, zero-libc, (42,7)==127880)
//   2. std-service-pilot (2x det-compile, zero-libc, (100,2024)==66058, (5000,2024)==413)
//   3. zero-copy-frame-abi (2x det-compile both region-result and scalar-result, zero-libc)
//   4. greenchat parity (ref scalar vs Frame ABI v1, 2x det, zero-libc, 4/4 neg, parity vectors)
//   5. office-managers-os parity (ref scalar vs Frame ABI v1, 2x det, zero-libc, 4/4 neg, parity vectors)
//   6. slteshka parity (ref scalar vs Frame ABI v1, 2x det, zero-libc, 4/4 neg, parity vectors)
//   7. tender parity (ref scalar vs Frame ABI v1, 2x det, zero-libc, 4/4 neg, parity vectors)
//   8. myvpn_frame_parity (2x det, zero-libc, 4/4 neg, positive valid output >= 0)
//
// Compile: sh scripts/gs-selfhost-compile.sh tools/gs-canon/gs_examples_exam.gs <out.elf> --regions 0 --scalars 1

/// gs_examples_exam: ub [effect(mmap)] (p, i) -> int = buf_byte(p, i) & 255;.
effect(mmap) fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

/// gs_examples_exam: put c [effect(mmap)] (p, i, b) -> int =.
effect(mmap) fn put_c(p:int, i:int, b:int) -> int =
  let _ = buf_set_byte(p, i, b & 255) in i + 1;

/// gs_examples_exam: wr u32 le [effect(mmap)] (p, off, v) -> int =.
effect(mmap) fn wr_u32_le(p:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(p, off + 0, v & 255) in
  let _1 = buf_set_byte(p, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, off + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

/// gs_examples_exam: wr u64 le [effect(mmap)] (p, off, v) -> int =.
effect(mmap) fn wr_u64_le(p:int, off:int, v:int) -> int =
  let lo = wr_u32_le(p, off, v & 4294967295) in
  let hi = wr_u32_le(p, off + 4, (v >> 32) & 4294967295) in
  (lo + hi) & 0;

/// gs_examples_exam: rd u16 le [effect(mmap)] (p, off) -> int =.
effect(mmap) fn rd_u16_le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8);

/// gs_examples_exam: rd u32 le [effect(mmap)] (p, off) -> int =.
effect(mmap) fn rd_u32_le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);

/// gs_examples_exam: rd u64 le [effect(mmap)] (p, off) -> int =.
effect(mmap) fn rd_u64_le(p:int, off:int) -> int =
  rd_u32_le(p, off) | (rd_u32_le(p, off + 4) << 32);

/// gs_examples_exam: hex d [effect(mmap)] (v) -> int = v < 10 ? (48 + v) : (87 + v);.
effect(mmap) fn hex_d(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

/// gs_examples_exam: wr pid hex8 [effect(mmap)] (p, pos, pid) -> int =.
effect(mmap) fn wr_pid_hex8(p:int, pos:int, pid:int) -> int =
  let s = put_c(p, pos, hex_d((pid >> 28) & 15)) in
  let s = put_c(p, s, hex_d((pid >> 24) & 15)) in
  let s = put_c(p, s, hex_d((pid >> 20) & 15)) in
  let s = put_c(p, s, hex_d((pid >> 16) & 15)) in
  let s = put_c(p, s, hex_d((pid >> 12) & 15)) in
  let s = put_c(p, s, hex_d((pid >> 8) & 15)) in
  let s = put_c(p, s, hex_d((pid >> 4) & 15)) in
  put_c(p, s, hex_d(pid & 15));

/// gs_examples_exam: mk seed [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_seed(p:int) -> int =
  let s = put_c(p, 0, 98) in let s = put_c(p, s, 111) in let s = put_c(p, s, 111) in let s = put_c(p, s, 116) in
  let s = put_c(p, s, 115) in let s = put_c(p, s, 116) in let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 47) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 115) in let s = put_c(p, s, 101) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 100) in let s = put_c(p, s, 46) in let s = put_c(p, s, 120) in let s = put_c(p, s, 56) in
  let s = put_c(p, s, 54) in let s = put_c(p, s, 95) in let s = put_c(p, s, 54) in let s = put_c(p, s, 52) in
  let s = put_c(p, s, 46) in let s = put_c(p, s, 101) in let s = put_c(p, s, 108) in let s = put_c(p, s, 102) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk hello [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_hello(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 117) in let s = put_c(p, s, 110) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 118) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 108) in let s = put_c(p, s, 45) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 116) in let s = put_c(p, s, 100) in let s = put_c(p, s, 45) in let s = put_c(p, s, 104) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 108) in let s = put_c(p, s, 108) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 109) in let s = put_c(p, s, 97) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 110) in let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk pilot [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_pilot(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 115) in let s = put_c(p, s, 116) in let s = put_c(p, s, 100) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 115) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 118) in let s = put_c(p, s, 105) in let s = put_c(p, s, 99) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 112) in let s = put_c(p, s, 105) in let s = put_c(p, s, 108) in
  let s = put_c(p, s, 111) in let s = put_c(p, s, 116) in let s = put_c(p, s, 47) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 105) in let s = put_c(p, s, 110) in let s = put_c(p, s, 46) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk fabi [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_fabi(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 122) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 111) in let s = put_c(p, s, 45) in let s = put_c(p, s, 99) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 121) in let s = put_c(p, s, 45) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 97) in let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 102) in let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in let s = put_c(p, s, 95) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in let s = put_c(p, s, 95) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 112) in
  let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in
  let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk gc m [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_gc_m(p:int) -> int =
  let s = put_c(p, 0, 97) in let s = put_c(p, s, 112) in let s = put_c(p, s, 112) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 112) in let s = put_c(p, s, 117) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 45) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 103) in let s = put_c(p, s, 114) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 110) in let s = put_c(p, s, 99) in let s = put_c(p, s, 104) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 116) in let s = put_c(p, s, 47) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 105) in let s = put_c(p, s, 110) in let s = put_c(p, s, 46) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk gc w [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_gc_w(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 122) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 111) in let s = put_c(p, s, 45) in let s = put_c(p, s, 99) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 121) in let s = put_c(p, s, 45) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 97) in let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 103) in let s = put_c(p, s, 114) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 110) in let s = put_c(p, s, 99) in let s = put_c(p, s, 104) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 116) in let s = put_c(p, s, 95) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 95) in let s = put_c(p, s, 119) in let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 112) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk om m [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_om_m(p:int) -> int =
  let s = put_c(p, 0, 97) in let s = put_c(p, s, 112) in let s = put_c(p, s, 112) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 112) in let s = put_c(p, s, 117) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 45) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 111) in let s = put_c(p, s, 102) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 105) in let s = put_c(p, s, 99) in let s = put_c(p, s, 101) in let s = put_c(p, s, 45) in
  let s = put_c(p, s, 109) in let s = put_c(p, s, 97) in let s = put_c(p, s, 110) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 111) in let s = put_c(p, s, 115) in let s = put_c(p, s, 47) in
  let s = put_c(p, s, 109) in let s = put_c(p, s, 97) in let s = put_c(p, s, 105) in let s = put_c(p, s, 110) in
  let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk om w [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_om_w(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 122) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 111) in let s = put_c(p, s, 45) in let s = put_c(p, s, 99) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 121) in let s = put_c(p, s, 45) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 97) in let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 111) in let s = put_c(p, s, 102) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 105) in let s = put_c(p, s, 99) in let s = put_c(p, s, 101) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 109) in let s = put_c(p, s, 97) in let s = put_c(p, s, 110) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 95) in let s = put_c(p, s, 102) in let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in let s = put_c(p, s, 95) in let s = put_c(p, s, 119) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 112) in let s = put_c(p, s, 112) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in
  let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk sl m [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_sl_m(p:int) -> int =
  let s = put_c(p, 0, 97) in let s = put_c(p, s, 112) in let s = put_c(p, s, 112) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 112) in let s = put_c(p, s, 117) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 45) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 115) in let s = put_c(p, s, 108) in let s = put_c(p, s, 116) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in let s = put_c(p, s, 104) in let s = put_c(p, s, 107) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 47) in let s = put_c(p, s, 109) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 105) in let s = put_c(p, s, 110) in let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in
  let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk sl w [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_sl_w(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 122) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 111) in let s = put_c(p, s, 45) in let s = put_c(p, s, 99) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 121) in let s = put_c(p, s, 45) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 97) in let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 115) in let s = put_c(p, s, 108) in let s = put_c(p, s, 116) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in let s = put_c(p, s, 104) in let s = put_c(p, s, 107) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 95) in let s = put_c(p, s, 102) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 119) in let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 112) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in let s = put_c(p, s, 46) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk td m [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_td_m(p:int) -> int =
  let s = put_c(p, 0, 97) in let s = put_c(p, s, 112) in let s = put_c(p, s, 112) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 112) in let s = put_c(p, s, 117) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 45) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 116) in let s = put_c(p, s, 101) in let s = put_c(p, s, 110) in
  let s = put_c(p, s, 100) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in let s = put_c(p, s, 47) in
  let s = put_c(p, s, 109) in let s = put_c(p, s, 97) in let s = put_c(p, s, 105) in let s = put_c(p, s, 110) in
  let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk td w [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_td_w(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 122) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 111) in let s = put_c(p, s, 45) in let s = put_c(p, s, 99) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 121) in let s = put_c(p, s, 45) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 97) in let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 116) in let s = put_c(p, s, 101) in let s = put_c(p, s, 110) in
  let s = put_c(p, s, 100) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 102) in let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 101) in let s = put_c(p, s, 95) in let s = put_c(p, s, 119) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 112) in let s = put_c(p, s, 112) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk mv f [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_mv_f(p:int) -> int =
  let s = put_c(p, 0, 101) in let s = put_c(p, s, 120) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 108) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 122) in let s = put_c(p, s, 101) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 111) in let s = put_c(p, s, 45) in let s = put_c(p, s, 99) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 121) in let s = put_c(p, s, 45) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 97) in let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 109) in let s = put_c(p, s, 121) in let s = put_c(p, s, 118) in
  let s = put_c(p, s, 112) in let s = put_c(p, s, 110) in let s = put_c(p, s, 95) in let s = put_c(p, s, 102) in
  let s = put_c(p, s, 114) in let s = put_c(p, s, 97) in let s = put_c(p, s, 109) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 95) in let s = put_c(p, s, 112) in let s = put_c(p, s, 97) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 105) in let s = put_c(p, s, 116) in let s = put_c(p, s, 121) in let s = put_c(p, s, 46) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk f det [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_f_det(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 100) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 116) in let s = put_c(p, s, 45) in let s = put_c(p, s, 99) in let s = put_c(p, s, 111) in
  let s = put_c(p, s, 109) in let s = put_c(p, s, 112) in let s = put_c(p, s, 105) in let s = put_c(p, s, 108) in
  let s = put_c(p, s, 101) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk f reg [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_f_reg(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 114) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 105) in let s = put_c(p, s, 111) in let s = put_c(p, s, 110) in
  let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk f sca [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_f_sca(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 115) in let s = put_c(p, s, 99) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 108) in let s = put_c(p, s, 97) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk f sres [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_f_sres(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 115) in let s = put_c(p, s, 99) in
  let s = put_c(p, s, 97) in let s = put_c(p, s, 108) in let s = put_c(p, s, 97) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 114) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 117) in let s = put_c(p, s, 108) in let s = put_c(p, s, 116) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk f rres [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_f_rres(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 114) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 103) in let s = put_c(p, s, 105) in let s = put_c(p, s, 111) in let s = put_c(p, s, 110) in
  let s = put_c(p, s, 45) in let s = put_c(p, s, 114) in let s = put_c(p, s, 101) in let s = put_c(p, s, 115) in
  let s = put_c(p, s, 117) in let s = put_c(p, s, 108) in let s = put_c(p, s, 116) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk f ord [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_f_ord(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 111) in let s = put_c(p, s, 114) in
  let s = put_c(p, s, 100) in let s = put_c(p, s, 105) in let s = put_c(p, s, 110) in let s = put_c(p, s, 97) in
  let s = put_c(p, s, 108) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk f geo [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_f_geo(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 45) in let s = put_c(p, s, 103) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 111) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk geo64 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_geo64(p:int) -> int =
  let s = put_c(p, 0, 54) in let s = put_c(p, s, 52) in let s = put_c(p, s, 44) in let s = put_c(p, s, 48) in
  let s = put_c(p, s, 44) in let s = put_c(p, s, 48) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk lit1 0 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_lit1_0(p:int) -> int =
  let s = put_c(p, 0, 48) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk lit1 1 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_lit1_1(p:int) -> int =
  let s = put_c(p, 0, 49) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk lit1 2 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_lit1_2(p:int) -> int =
  let s = put_c(p, 0, 50) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk lit1 3 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_lit1_3(p:int) -> int =
  let s = put_c(p, 0, 51) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk lit1 4 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_lit1_4(p:int) -> int =
  let s = put_c(p, 0, 52) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk lit1 6 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_lit1_6(p:int) -> int =
  let s = put_c(p, 0, 54) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk lit1 8 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_lit1_8(p:int) -> int =
  let s = put_c(p, 0, 56) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk lit2 m1 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_lit2_m1(p:int) -> int =
  let s = put_c(p, 0, 45) in let s = put_c(p, s, 49) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk lit2 15 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_lit2_15(p:int) -> int =
  let s = put_c(p, 0, 49) in let s = put_c(p, s, 53) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk lit2 16 [effect(mmap)] (p) -> int =.
effect(mmap) fn mk_lit2_16(p:int) -> int =
  let s = put_c(p, 0, 49) in let s = put_c(p, s, 54) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk tmp [effect(mmap)] (p, pid, tag) -> int =.
effect(mmap) fn mk_tmp(p:int, pid:int, tag:int) -> int =
  let s = put_c(p, 0, 47) in let s = put_c(p, s, 116) in let s = put_c(p, s, 109) in let s = put_c(p, s, 112) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 95) in let s = wr_pid_hex8(p, s, pid) in
  let s = put_c(p, s, 95) in let s = put_c(p, s, tag) in
  let s = put_c(p, s, 46) in let s = put_c(p, s, 98) in let s = put_c(p, s, 105) in let s = put_c(p, s, 110) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: mk tmp gs [effect(mmap)] (p, pid, tag) -> int =.
effect(mmap) fn mk_tmp_gs(p:int, pid:int, tag:int) -> int =
  let s = put_c(p, 0, 47) in let s = put_c(p, s, 116) in let s = put_c(p, s, 109) in let s = put_c(p, s, 112) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in let s = put_c(p, s, 101) in
  let s = put_c(p, s, 95) in let s = wr_pid_hex8(p, s, pid) in
  let s = put_c(p, s, 95) in let s = put_c(p, s, tag) in
  let s = put_c(p, s, 46) in let s = put_c(p, s, 103) in let s = put_c(p, s, 115) in
  let z = put_c(p, s, 0) in p + (z & 0);

/// gs_examples_exam: rd step [effect(read, mmap)] (cur, i, ctx) -> int =.
effect(read, mmap) fn rd_step(cur:int, i:int, ctx:int) -> int =
  let fd = rd_u64_le(ctx, 0) in
  let dst = rd_u64_le(ctx, 8) in
  let max_n = rd_u64_le(ctx, 16) in
  cur >= max_n ? cur :
  let got = sys_read(fd, dst + cur, max_n - cur) in
  got <= 0 ? cur : (got > max_n - cur ? cur : (cur + got));

/// gs_examples_exam: read file [effect(openat, read, close, mmap)] (path, dst, max_n, ctx) -> int =.
effect(openat, read, close, mmap) fn read_file(path:int, dst:int, max_n:int, ctx:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let a = wr_u64_le(ctx, 0, fd) in
  let b = wr_u64_le(ctx, 8, dst) in
  let c = wr_u64_le(ctx, 16, max_n) in
  let total = iterate(rd_step, 32, 0, ctx + ((a + b + c) & 0)) in
  let cl = sys_close(fd + (total & 0)) in
  total + (cl & 0);

/// gs_examples_exam: write file [effect(openat, write, close, mmap)] (path, src, n) -> int =.
effect(openat, write, close, mmap) fn write_file(path:int, src:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 384) in
  fd < 0 ? (0 - 1) :
  let wr = sys_write(fd, src, n) in
  let cl = sys_close(fd + (wr & 0)) in
  wr + (cl & 0);

/// gs_examples_exam: concat gs [effect(openat, read, write, close, mmap)] (st, p_main, p_wrap, p_out) -> int =.
effect(openat, read, write, close, mmap) fn concat_gs(st:int, p_main:int, p_wrap:int, p_out:int) -> int =
  let buf = st + 1048576 in
  let n1 = read_file(p_main, buf, 524288, st + 4096) in
  n1 <= 0 ? (0 - 1) :
  let _nl = buf_set_byte(buf, n1, 10) in
  let n2 = read_file(p_wrap, buf + n1 + 1, 65536, st + 4096) in
  n2 <= 0 ? (0 - 1) :
  let total = n1 + 1 + n2 + (_nl & 0) in
  write_file(p_out, buf, total);

/// gs_examples_exam: phdr bad step [effect(mmap)] (acc, i, ctx) -> int =.
effect(mmap) fn phdr_bad_step(acc:int, i:int, ctx:int) -> int =
  let buf = rd_u64_le(ctx, 0) in
  let n = rd_u64_le(ctx, 8) in
  let e_phoff = rd_u64_le(ctx, 16) in
  let e_phentsize = rd_u64_le(ctx, 24) in
  let off = e_phoff + i * e_phentsize in
  (off + 4) > n ? (acc + 1) :
  let ptype = rd_u32_le(buf, off) in
  (ptype == 3 || ptype == 2) ? (acc + 1) : acc;

/// gs_examples_exam: check zero libc elf [effect(mmap)] (buf, n, ctx) -> int =.
effect(mmap) fn check_zero_libc_elf(buf:int, n:int, ctx:int) -> int =
  n < 64 ? 0 :
  let m0 = ub(buf, 0) in let m1 = ub(buf, 1) in let m2 = ub(buf, 2) in let m3 = ub(buf, 3) in
  let cls = ub(buf, 4) in
  (m0 != 127 || m1 != 69 || m2 != 76 || m3 != 70 || cls != 2) ? 0 :
  let e_phoff = rd_u64_le(buf, 32) in
  let e_phentsize = rd_u16_le(buf, 54) in
  let e_phnum = rd_u16_le(buf, 56) in
  (e_phoff <= 0 || e_phentsize < 32 || e_phnum <= 0 || e_phnum > 64) ? 0 :
  let w0 = wr_u64_le(ctx, 0, buf) in
  let w1 = wr_u64_le(ctx, 8, n) in
  let w2 = wr_u64_le(ctx, 16, e_phoff) in
  let w3 = wr_u64_le(ctx, 24, e_phentsize) in
  let bad = iterate(phdr_bad_step, e_phnum, 0, ctx + ((w0 + w1 + w2 + w3) & 0)) in
  bad == 0 ? 1 : 0;

/// gs_examples_exam: eq step [effect(mmap)] (diff, i, ctx) -> int =.
effect(mmap) fn eq_step(diff:int, i:int, ctx:int) -> int =
  diff != 0 ? diff :
  let a = rd_u64_le(ctx, 0) in
  let b = rd_u64_le(ctx, 8) in
  ub(a, i) != ub(b, i) ? 1 : 0;

/// gs_examples_exam: bytes eq [effect(mmap)] (a, b, n, ctx) -> int =.
effect(mmap) fn bytes_eq(a:int, b:int, n:int, ctx:int) -> int =
  let w0 = wr_u64_le(ctx, 0, a) in
  let w1 = wr_u64_le(ctx, 8, b) in
  let diff = iterate(eq_step, n, 0, ctx + ((w0 + w1) & 0)) in
  diff == 0 ? 1 : 0;

/// gs_examples_exam: verify det pair [effect(openat, read, close, mmap)] (st, out1, out2) -> int =.
effect(openat, read, close, mmap) fn verify_det_pair(st:int, out1:int, out2:int) -> int =
  let buf1 = st + 120000 in
  let buf2 = st + 520000 in
  let n1 = read_file(out1, buf1, 393216, st + 4096) in
  let n2 = read_file(out2, buf2, 393216, st + 4096) in
  (n1 <= 64 || n1 != n2) ? 0 :
  let eq = bytes_eq(buf1, buf2, n1, st + 4096) in
  let zl = check_zero_libc_elf(buf1, n1, st + 4096) in
  (eq == 1 && zl == 1) ? n1 : 0;

/// gs_examples_exam: verify single zl [effect(openat, read, close, mmap)] (st, elf_p) -> int =.
effect(openat, read, close, mmap) fn verify_single_zl(st:int, elf_p:int) -> int =
  let buf1 = st + 120000 in
  let n1 = read_file(elf_p, buf1, 393216, st + 4096) in
  n1 <= 64 ? 0 : check_zero_libc_elf(buf1, n1, st + 4096);

/// gs_examples_exam: spawn argv [effect(fork, execve, wait4, exit_group, mmap)] (st, exe_p) -> int =.
effect(fork, execve, wait4, exit_group, mmap) fn spawn_argv(st:int, exe_p:int) -> int =
  let e0 = wr_u64_le(st, 66560, 0) in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let r = sys_execve(exe_p + (e0 & 0), st + 65536, st + 66560) in
    sys_exit(127 + (r & 0))
  ) : (
    let w = sys_wait4(pid, st + 112512, 0, 0) in
    let status = rd_u32_le(st, 112512) in
    w < 0 ? (0 - 1) : ((status & 127) != 0 ? (0 - 2) : ((status >> 8) & 255))
  );

/// gs_examples_exam: run det scalar [effect(fork, execve, wait4, exit_group, mmap)] (st, seed, src, out_p, ...) -> int =.
effect(fork, execve, wait4, exit_group, mmap) fn run_det_scalar(st:int, seed:int, src:int, out_p:int, sc_s:int) -> int =
  let _ = wr_u64_le(st, 65536, seed) in
  let _ = wr_u64_le(st, 65544, st + 1664) in
  let _ = wr_u64_le(st, 65552, src) in
  let _ = wr_u64_le(st, 65560, out_p) in
  let _ = wr_u64_le(st, 65568, st + 1712) in
  let _ = wr_u64_le(st, 65576, st + 2048) in
  let _ = wr_u64_le(st, 65584, st + 1760) in
  let _ = wr_u64_le(st, 65592, sc_s) in
  let _ = wr_u64_le(st, 65600, st + 1808) in
  let _ = wr_u64_le(st, 65608, 0) in
  spawn_argv(st, seed);

/// gs_examples_exam: run det fabi [effect(fork, execve, wait4, exit_group, mmap)] (st, seed, src, out_p, ...) -> int =.
effect(fork, execve, wait4, exit_group, mmap) fn run_det_fabi(st:int, seed:int, src:int, out_p:int, ord_s:int, res_flag:int) -> int =
  let _ = wr_u64_le(st, 65536, seed) in
  let _ = wr_u64_le(st, 65544, st + 1664) in
  let _ = wr_u64_le(st, 65552, src) in
  let _ = wr_u64_le(st, 65560, out_p) in
  let _ = wr_u64_le(st, 65568, st + 1904) in
  let _ = wr_u64_le(st, 65576, ord_s) in
  let _ = wr_u64_le(st, 65584, st + 1712) in
  let _ = wr_u64_le(st, 65592, st + 2064) in
  let _ = wr_u64_le(st, 65600, st + 1760) in
  let _ = wr_u64_le(st, 65608, st + 2048) in
  let _ = wr_u64_le(st, 65616, st + 1952) in
  let _ = wr_u64_le(st, 65624, st + 2000) in
  let _ = wr_u64_le(st, 65632, res_flag) in
  let _ = wr_u64_le(st, 65640, 0) in
  spawn_argv(st, seed);

/// gs_examples_exam: run buf i64 [effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap)] (st, elf_p, fin_p, fout_p, ...) -> int =.
effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap) fn run_buf_i64(st:int, elf_p:int, fin_p:int, fout_p:int, in_buf:int, in_len:int) -> int =
  let wfd = sys_openat(0 - 100, fin_p, 131649, 384) in
  wfd < 0 ? (0 - 999999999) :
  let wr = sys_write(wfd, in_buf, in_len) in
  let c0 = sys_close(wfd + (wr & 0)) in
  let a0 = wr_u64_le(st, 65536, elf_p) in
  let a1 = wr_u64_le(st, 65544, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + e0 + c0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 999999999) :
  pid == 0 ? (
    let ifd = sys_openat(0 - 100, fin_p, 655360, 0) in
    let ofd = sys_openat(0 - 100, fout_p, 131649, 384) in
    let d1 = ifd >= 0 ? sys_dup2(ifd, 0) : 0 in
    let d2 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
    let c1 = ifd >= 0 ? sys_close(ifd + (d1 & 0)) : 0 in
    let c2 = ofd >= 0 ? sys_close(ofd + (d2 & 0)) : 0 in
    let ex = sys_execve(elf_p + ((c1 + c2 + d1 + d2 + z) & 0), st + 65536, st + 66560) in
    sys_exit(127 + (ex & 0))
  ) : (
    let w = sys_wait4(pid, st + 112512, 0, 0) in
    let status = rd_u32_le(st, 112512) in
    (w < 0 || (status & 127) != 0 || ((status >> 8) & 255) != 0) ? (0 - 999999999) :
    let n = read_file(fout_p, st + 112000, 16, st + 4096) in
    n < 8 ? (0 - 999999999) : rd_u64_le(st, 112000)
  );

/// gs_examples_exam: run bin 2u64 [effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap)] (st, elf_p, fin_p, fout_p, ...) -> int =.
effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap) fn run_bin_2u64(st:int, elf_p:int, fin_p:int, fout_p:int, v0:int, v1:int) -> int =
  let p0 = wr_u64_le(st, 70000, v0) in
  let p1 = wr_u64_le(st, 70008, v1) in
  run_buf_i64(st + ((p0 + p1) & 0), elf_p, fin_p, fout_p, st + 70000, 16);

/// gs_examples_exam: write negative frame header fields [effect(mmap)] (b, m, ver, op, plen) -> int =.
effect(mmap) fn wr_neg_hdr(b:int, m:int, ver:int, op:int, plen:int) -> int =
  let _ = wr_u32_le(b, 8, m) in
  let _ = wr_u32_le(b, 12, ver) in
  let _ = wr_u32_le(b, 16, op) in
  wr_u32_le(b, 20, plen);

/// gs_examples_exam: check neg hdr [effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap)] (st, elf_p, fin_p, fout_p, slots, exp) -> int =.
effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap) fn check_neg_hdr(st:int, elf_p:int, fin_p:int, fout_p:int, slots:int, exp:int) -> int =
  let b = st + 70000 in
  let total_words = slots + 4 in
  let _ = wr_u64_le(b, 0, total_words) in
  let _ = wr_u64_le(b, 24, 0) in
  let _ = wr_u64_le(b, 32, 0) in
  let _ = wr_u64_le(b, 40, 0) in
  let _ = wr_u64_le(b, 48, 0) in
  let _ = wr_u64_le(b, 56, 0) in
  let _ = wr_u64_le(b, 64, 0) in
  let _ = wr_u64_le(b, 72, 0) in
  let _ = wr_u64_le(b, 80, 0) in
  let _ = wr_u64_le(b, 88, 0) in
  let _ = wr_u64_le(b, 96, 0) in
  let _ = wr_u64_le(b, 104, 0) in
  let _ = wr_u64_le(b, 112, 0) in
  let _ = wr_u64_le(b, 120, 0) in
  let _ = wr_u64_le(b, 128, 0) in
  let _ = wr_u64_le(b, 136, 0) in
  let _ = wr_u64_le(b, 144, 0) in
  let got = run_buf_i64(st, elf_p, fin_p, fout_p, b, 8 + total_words * 4) in
  got == exp ? 1 : 0;

/// gs_examples_exam: check 4 neg [effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap)] (st, elf_p, fin_p, fout_p, ...) -> int =.
effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap) fn check_4_neg(st:int, elf_p:int, fin_p:int, fout_p:int, slots:int) -> int =
  let _w1 = wr_neg_hdr(st + 70000, 0, 1, 1, slots) in
  let n1 = check_neg_hdr(st + (_w1 & 0), elf_p, fin_p, fout_p, slots, 0 - 1) in
  let _w2 = wr_neg_hdr(st + 70000, 1196639793, 2, 1, slots) in
  let n2 = check_neg_hdr(st + (_w2 & 0), elf_p, fin_p, fout_p, slots, 0 - 2) in
  let _w3 = wr_neg_hdr(st + 70000, 1196639793, 1, 1, 5) in
  let n3 = check_neg_hdr(st + (_w3 & 0), elf_p, fin_p, fout_p, slots, 0 - 3) in
  let _w4 = wr_neg_hdr(st + 70000, 1196639793, 1, 9, slots) in
  let n4 = check_neg_hdr(st + (_w4 & 0), elf_p, fin_p, fout_p, slots, 0 - 4) in
  (n1 + n2 + n3 + n4) == 4 ? 1 : 0;

/// gs_examples_exam: check pair parity [effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap)] (st, ref_elf, frame_elf, fin_p, ...) -> int =.
effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap) fn check_pair_parity(st:int, ref_elf:int, frame_elf:int, fin_p:int, fout_p:int, ns:int) -> int =
  let n_u64 = (ns >> 32) & 4294967295 in
  let slots = ns & 4294967295 in
  let rb = st + 70512 in
  let fb = st + 70000 in
  let _ = wr_u64_le(fb, 0, slots + 4) in
  let _ = wr_u32_le(fb, 8, 1196639793) in
  let _ = wr_u32_le(fb, 12, 1) in
  let _ = wr_u32_le(fb, 16, 1) in
  let _ = wr_u32_le(fb, 20, slots) in
  let r_out = run_buf_i64(st, ref_elf, fin_p, fout_p, rb, n_u64 * 8) in
  let f_out = run_buf_i64(st, frame_elf, fin_p, fout_p, fb, 24 + n_u64 * 8) in
  (r_out != (0 - 999999999) && r_out == f_out) ? 1 : 0;

/// gs_examples_exam: zero buf step [effect(mmap)] (acc, i, ctx) -> int =.
effect(mmap) fn zero_buf_step(acc:int, i:int, ctx:int) -> int =
  let _ = buf_set_byte(ctx, i, 0) in acc;

/// gs_examples_exam: fill zero [effect(mmap)] (dst, n) -> int =.
effect(mmap) fn fill_zero(dst:int, n:int) -> int =
  iterate(zero_buf_step, n, 0, dst);

/// gs_examples_exam: write 6 parity vector u64 words into rb and fb+24 [effect(mmap)].
effect(mmap) fn wr_vec6(st:int, v0:int, v1:int, v2:int, v3:int, v45:int) -> int =
  let rb = st + 70512 in
  let fb = st + 70000 in
  let v4 = (v45 >> 32) & 4294967295 in
  let v5 = v45 & 4294967295 in
  let _ = wr_u64_le(rb, 0, v0) in let _ = wr_u64_le(fb, 24, v0) in
  let _ = wr_u64_le(rb, 8, v1) in let _ = wr_u64_le(fb, 32, v1) in
  let _ = wr_u64_le(rb, 16, v2) in let _ = wr_u64_le(fb, 40, v2) in
  let _ = wr_u64_le(rb, 24, v3) in let _ = wr_u64_le(fb, 48, v3) in
  let _ = wr_u64_le(rb, 32, v4) in let _ = wr_u64_le(fb, 56, v4) in
  let _ = wr_u64_le(rb, 40, v5) in wr_u64_le(fb, 64, v5);

/// gs_examples_exam: check parity vec [effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap)].
effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap) fn check_parity_vec(st:int, ref_elf:int, frame_elf:int, fin_p:int, fout_p:int, ns:int) -> int =
  check_pair_parity(st, ref_elf, frame_elf, fin_p, fout_p, ns);

/// gs_examples_exam: check 4 vecs [effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap)] (st, ref_elf, frame_elf, fin_p, fout_p, ns) -> int =.
effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap) fn check_4_vecs(st:int, ref_elf:int, frame_elf:int, fin_p:int, fout_p:int, ns:int) -> int =
  let n_u64 = (ns >> 32) & 4294967295 in
  let _z1 = fill_zero(st + 70512, n_u64 * 8) in
  let _z2 = fill_zero(st + 70024, n_u64 * 8) in
  let _v1 = wr_vec6(st + ((_z1 + _z2) & 0), 0, 0, 0, 0, 0) in
  let p1 = check_parity_vec(st + (_v1 & 0), ref_elf, frame_elf, fin_p, fout_p, ns) in
  let _z3 = fill_zero(st + 70512, n_u64 * 8) in
  let _z4 = fill_zero(st + 70024, n_u64 * 8) in
  let _v2 = wr_vec6(st + ((_z3 + _z4) & 0), 1, 1, 2, 3, (1 << 32) | 0) in
  let p2 = check_parity_vec(st + (_v2 & 0), ref_elf, frame_elf, fin_p, fout_p, ns) in
  let _z5 = fill_zero(st + 70512, n_u64 * 8) in
  let _z6 = fill_zero(st + 70024, n_u64 * 8) in
  let _v3 = wr_vec6(st + ((_z5 + _z6) & 0), 10, 10, 20, 100, (500 << 32) | 1) in
  let p3 = check_parity_vec(st + (_v3 & 0), ref_elf, frame_elf, fin_p, fout_p, ns) in
  let _z7 = fill_zero(st + 70512, n_u64 * 8) in
  let _z8 = fill_zero(st + 70024, n_u64 * 8) in
  let _v4 = wr_vec6(st + ((_z7 + _z8) & 0), 307, 1, 2, 3, (65 << 32) | 512) in
  let p4 = check_parity_vec(st + (_v4 & 0), ref_elf, frame_elf, fin_p, fout_p, ns) in
  (p1 + p2 + p3 + p4) == 4 ? 1 : 0;

/// gs_examples_exam: check myvpn pos [effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap)] (st, elf_p, fin_p, fout_p) -> int =.
effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap) fn check_myvpn_pos(st:int, elf_p:int, fin_p:int, fout_p:int) -> int =
  let fb = st + 70000 in
  let _ = wr_u64_le(fb, 0, 20) in
  let _ = wr_u32_le(fb, 8, 1196639793) in
  let _ = wr_u32_le(fb, 12, 1) in
  let _ = wr_u32_le(fb, 16, 1) in
  let _ = wr_u32_le(fb, 20, 16) in
  let _ = wr_u32_le(fb, 24, 40) in
  let _ = wr_u32_le(fb, 28, 10) in
  let _ = wr_u32_le(fb, 32, 50) in
  let _ = wr_u32_le(fb, 36, 10) in
  let _ = wr_u32_le(fb, 40, 10) in
  let _ = wr_u32_le(fb, 44, 10) in
  let _ = wr_u32_le(fb, 48, 3) in
  let _ = wr_u32_le(fb, 52, 0) in
  let _ = wr_u32_le(fb, 56, 0) in
  let _ = wr_u32_le(fb, 60, 0) in
  let _ = wr_u32_le(fb, 64, 0) in
  let _ = wr_u32_le(fb, 68, 0) in
  let _ = wr_u32_le(fb, 72, 1) in
  let _ = wr_u32_le(fb, 76, 0) in
  let _ = wr_u32_le(fb, 80, 0) in
  let _ = wr_u32_le(fb, 84, 0) in
  let got = run_buf_i64(st, elf_p, fin_p, fout_p, fb, 88) in
  got >= 0 ? 1 : 0;

/// gs_examples_exam: print pass [effect(write, mmap)] (p, passed) -> int =.
effect(write, mmap) fn print_pass(p:int, passed:int) -> int =
  let s = put_c(p, 0, 71) in let s = put_c(p, s, 83) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 88) in let s = put_c(p, s, 65) in
  let s = put_c(p, s, 77) in let s = put_c(p, s, 80) in let s = put_c(p, s, 76) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 83) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 88) in let s = put_c(p, s, 65) in
  let s = put_c(p, s, 77) in let s = put_c(p, s, 95) in let s = put_c(p, s, 80) in
  let s = put_c(p, s, 65) in let s = put_c(p, s, 83) in let s = put_c(p, s, 83) in
  let s = put_c(p, s, 61) in let s = put_c(p, s, 48 + (passed & 15)) in
  let s = put_c(p, s, 47) in let s = put_c(p, s, 56) in let s = put_c(p, s, 10) in
  sys_write(1, p, s);

/// gs_examples_exam: print fail [effect(write, mmap)] (p, mask) -> int =.
effect(write, mmap) fn print_fail(p:int, mask:int) -> int =
  let s = put_c(p, 0, 71) in let s = put_c(p, s, 83) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 88) in let s = put_c(p, s, 65) in
  let s = put_c(p, s, 77) in let s = put_c(p, s, 80) in let s = put_c(p, s, 76) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 83) in let s = put_c(p, s, 95) in
  let s = put_c(p, s, 69) in let s = put_c(p, s, 88) in let s = put_c(p, s, 65) in
  let s = put_c(p, s, 77) in let s = put_c(p, s, 95) in let s = put_c(p, s, 70) in
  let s = put_c(p, s, 65) in let s = put_c(p, s, 73) in let s = put_c(p, s, 76) in
  let s = put_c(p, s, 61) in let s = put_c(p, s, hex_d((mask >> 4) & 15)) in
  let s = put_c(p, s, hex_d(mask & 15)) in let s = put_c(p, s, 10) in
  sys_write(1, p, s);

/// gs_examples_exam: run parity exam [effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap)] (st, p_main, p_wrap, sc_s, ...) -> int =.
effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, exit_group, mmap) fn run_parity_exam(st:int, p_main:int, p_wrap:int, sc_s:int, ns:int, pid:int) -> int =
  let slots = ns & 4294967295 in
  let seed    = st + 0 in
  let out1    = st + 2304 in
  let out2    = st + 2432 in
  let ref_elf = st + 2560 in
  let fin     = st + 2688 in
  let fout    = st + 2816 in
  let src_m   = st + 2944 in
  let rc_ref = run_det_scalar(st + (pid & 0), seed, p_main, ref_elf, sc_s) in
  let rz = rc_ref == 0 ? verify_single_zl(st, ref_elf) : 0 in
  let cn = concat_gs(st, p_main, p_wrap, src_m) in
  let c1 = cn > 0 ? run_det_fabi(st, seed, src_m, out1, st + 2160, st + 1808) : 1 in
  let c2 = cn > 0 ? run_det_fabi(st, seed, src_m, out2, st + 2160, st + 1808) : 1 in
  let sz = (c1 == 0 && c2 == 0) ? verify_det_pair(st, out1, out2) : 0 in
  let neg = (rz == 1 && sz > 0) ? check_4_neg(st, out1, fin, fout, slots) : 0 in
  let vec = neg == 1 ? check_4_vecs(st, ref_elf, out1, fin, fout, ns) : 0 in
  vec == 1 ? 1 : 0;

/// gs_examples_exam: main after mmap [effect(mmap, openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group)] (st, pid) -> int =.
effect(mmap, openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group) fn main_after_mmap(st:int, pid:int) -> int =
  let seed   = mk_seed(st + 0) in
  let p_hello = mk_hello(st + 128) in
  let p_pilot = mk_pilot(st + 256) in
  let p_fabi  = mk_fabi(st + 384) in
  let p_gc_m  = mk_gc_m(st + 512) in
  let p_gc_w  = mk_gc_w(st + 640) in
  let p_om_m  = mk_om_m(st + 768) in
  let p_om_w  = mk_om_w(st + 896) in
  let p_sl_m  = mk_sl_m(st + 1024) in
  let p_sl_w  = mk_sl_w(st + 1152) in
  let p_td_m  = mk_td_m(st + 1280) in
  let p_td_w  = mk_td_w(st + 1408) in
  let p_mv_f  = mk_mv_f(st + 1536) in
  let f_det   = mk_f_det(st + 1664) in
  let f_reg   = mk_f_reg(st + 1712) in
  let f_sca   = mk_f_sca(st + 1760) in
  let f_sres  = mk_f_sres(st + 1808) in
  let f_rres  = mk_f_rres(st + 1856) in
  let f_ord   = mk_f_ord(st + 1904) in
  let f_geo   = mk_f_geo(st + 1952) in
  let geo64   = mk_geo64(st + 2000) in
  let v0      = mk_lit1_0(st + 2048) in
  let v1      = mk_lit1_1(st + 2064) in
  let v2      = mk_lit1_2(st + 2080) in
  let v3      = mk_lit1_3(st + 2096) in
  let v4      = mk_lit1_4(st + 2112) in
  let v6      = mk_lit1_6(st + 2128) in
  let v8      = mk_lit1_8(st + 2144) in
  let vm1     = mk_lit2_m1(st + 2160) in
  let v15     = mk_lit2_15(st + 2176) in
  let v16     = mk_lit2_16(st + 2192) in
  let out1    = mk_tmp(st + 2304, pid, 49) in
  let out2    = mk_tmp(st + 2432, pid, 50) in
  let ref_elf = mk_tmp(st + 2560, pid, 114) in
  let fin     = mk_tmp(st + 2688, pid, 105) in
  let fout    = mk_tmp(st + 2816, pid, 111) in
  let src_m   = mk_tmp_gs(st + 2944, pid, 109) in

  let init_z = (f_det + f_reg + f_sca + f_sres + f_rres + f_ord + f_geo + geo64 + v0 + v1 + v2 + v3 + v4 + v6 + v8 + vm1 + v15 + v16) & 0 in
  let hc1 = run_det_scalar(st + init_z, seed, p_hello, out1, v2) in
  let hc2 = run_det_scalar(st, seed, p_hello, out2, v2) in
  let hsz = (hc1 == 0 && hc2 == 0) ? verify_det_pair(st, out1, out2) : 0 in
  let hval = hsz > 0 ? run_bin_2u64(st, out1, fin, fout, 42, 7) : (0 - 1) in
  let ok1 = (hsz > 0 && hval == 127880) ? 1 : 0 in

  let pc1 = run_det_scalar(st, seed, p_pilot, out1, v2) in
  let pc2 = run_det_scalar(st, seed, p_pilot, out2, v2) in
  let psz = (pc1 == 0 && pc2 == 0) ? verify_det_pair(st, out1, out2) : 0 in
  let p_ok = psz > 0 ? run_bin_2u64(st, out1, fin, fout, 100, 2024) : (0 - 1) in
  let p_er = psz > 0 ? run_bin_2u64(st, out1, fin, fout, 5000, 2024) : (0 - 1) in
  let ok2 = (psz > 0 && p_ok == 66058 && p_er == 413) ? 1 : 0 in

  let fr1 = run_det_fabi(st, seed, p_fabi, out1, vm1, f_rres) in
  let fr2 = run_det_fabi(st, seed, p_fabi, out2, vm1, f_rres) in
  let frsz = (fr1 == 0 && fr2 == 0) ? verify_det_pair(st, out1, out2) : 0 in
  let fs1 = run_det_fabi(st, seed, p_fabi, out1, v3, f_sres) in
  let fs2 = run_det_fabi(st, seed, p_fabi, out2, v3, f_sres) in
  let fssz = (fs1 == 0 && fs2 == 0) ? verify_det_pair(st, out1, out2) : 0 in
  let ok3 = (frsz > 0 && fssz > 0) ? 1 : 0 in

  let ok4 = run_parity_exam(st, p_gc_m, p_gc_w, v16, (16 << 32) | 32, pid) in
  let ok5 = run_parity_exam(st, p_om_m, p_om_w, v8, (8 << 32) | 16, pid) in
  let ok6 = run_parity_exam(st, p_sl_m, p_sl_w, v15, (15 << 32) | 30, pid) in
  let ok7 = run_parity_exam(st, p_td_m, p_td_w, v6, (6 << 32) | 12, pid) in

  let mc1 = run_det_fabi(st, seed, p_mv_f, out1, v4, f_sres) in
  let mc2 = run_det_fabi(st, seed, p_mv_f, out2, v4, f_sres) in
  let msz = (mc1 == 0 && mc2 == 0) ? verify_det_pair(st, out1, out2) : 0 in
  let mneg = msz > 0 ? check_4_neg(st, out1, fin, fout, 16) : 0 in
  let mpos = mneg == 1 ? check_myvpn_pos(st, out1, fin, fout) : 0 in
  let ok8 = mpos == 1 ? 1 : 0 in

  let u1 = sys_unlink(out1) in
  let u2 = sys_unlink(out2) in
  let u3 = sys_unlink(ref_elf) in
  let u4 = sys_unlink(fin) in
  let u5 = sys_unlink(fout) in
  let u6 = sys_unlink(src_m) in
  let uz = (u1 + u2 + u3 + u4 + u5 + u6) & 0 in
  let passed = ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 + uz in
  let mask = ok1 | (ok2 << 1) | (ok3 << 2) | (ok4 << 3) | (ok5 << 4) | (ok6 << 5) | (ok7 << 6) | (ok8 << 7) in
  passed == 8 ? (let _ = print_pass(st + 3072, passed) in 0) : (let _ = print_fail(st + 3072, mask) in 1);

/// gs_examples_exam: main [effect(mmap, openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group)] (_unused) -> int =.
effect(mmap, openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group) fn main(_unused:int) -> int =
  let st = sys_mmap_rw(2097152) in
  st <= 0 ? 1 :
  main_after_mmap(st, sys_getpid());
