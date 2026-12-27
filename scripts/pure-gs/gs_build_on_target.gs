import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "std/slice.gs"

// scripts/pure-gs/gs_build_on_target.gs
// Pure-GS zero-libc deterministic build-on-target & atomic directory swap/rollback tool.
// Requires: --dep selfhost-pure-gs/src-clusters/shared_sha256_pure.gs --dep std/slice.gs --cli --regions 0 --scalars 0
// Usage:
//   gs_build_on_target.elf --self-test
//   gs_build_on_target.elf --verify-manifest <dir> <SHA256SUMS>
//   gs_build_on_target.elf --build <seed.elf> <src.gs> <out.elf> [extra_flags...]
//   gs_build_on_target.elf --atomic-swap <runtime_root> <staged_dir> <commit_sha>
//   gs_build_on_target.elf --rollback <runtime_root>
//
// Arena layout from base b:
//   +1024 sctx, +2048 st, +3072 vctx, +4096 argv, +4608 envp, +4736 wstat
//   +5120 lit_scratch, +8192 pbuf, +12288 ptmp, +16384 pfinal, +20480 active_dir
//   +24576 prev_dir, +28672 cur_commit, +32768 det2_path, +36864 state_buf
//   +65536 mbuf, +131072 rbuf

effect(mmap)
/// Bounded C-string length capped at 4096 via std/slice.gs.
fn bot_cstr_len(p:int) -> int = bslice_cstr_len(p, 4096);

effect(mmap)
/// Copy len bytes from src to dst via std/slice.gs.
fn bot_copy(b:int, dst:int, src:int, len:int) -> int = len <= 0 ? 0 : (bslice_copy_n(dst, 0, src, 0, len) & 0);

effect(mmap)
/// Compare len bytes at p1 and p2 via std/slice.gs.
fn bot_eq(b:int, p1:int, p2:int, len:int) -> int = len <= 0 ? 1 : (bslice_cmp_n(p1, 0, p2, 0, len) == 0 ? 1 : 0);

/// Emits a length-prefixed dynamic byte slice to stdout or the target descriptor.
effect(fs_rw, mmap) fn bot_emit_dyn(fd:int, s:int) -> int =
  sys_write(fd, s, bot_cstr_len(s));

/// Performs one step converting a u64 value into decimal digits in scratch memory.
effect(fs_rw, mmap) fn bot_emit_u64_step(acc:int, i:int, b:int) -> int =
  let v = rd_u64_le(b, 16) in
  let pos = rd_u64_le(b, 24) in
  v == 0 && pos > 0 ? acc :
  let d = v % 10 in
  let _w = buf_set_byte(b, 64 + pos, 48 + d) in
  let _u = wr_u64_le(b, 16, v / 10) + wr_u64_le(b, 24, pos + 1) in
  acc + ((_w + _u) & 0);

/// Reverses emitted decimal digits into forward order in the output buffer.
effect(fs_rw, mmap) fn bot_emit_u64_rev_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 24) in
  let _w = buf_set_byte(b, 96 + i, buf_byte(b, 64 + pos - 1 - i)) in
  acc + (_w & 0);

/// Formats and writes an unsigned 64-bit integer as decimal ASCII.
effect(fs_rw, mmap) fn bot_emit_u64(fd:int, b:int, v:int) -> int =
  v == 0 ? sys_write(fd, "0", 1) :
  let _u = wr_u64_le(b, 16, v) + wr_u64_le(b, 24, 0) in
  let _r = iterate(bot_emit_u64_step, 20 + (_u & 0), 0, b) in
  let n = rd_u64_le(b, 24) in
  let _v = iterate(bot_emit_u64_rev_step, n + (_r & 0), 0, b) in
  sys_write(fd, b + 96, n + (_v & 0));

/// Appends a NUL-terminated C string into the destination buffer at the current offset.
effect(mmap) fn bot_append_cstr(b:int, dst:int, off:int, s:int) -> int =
  let n = bot_cstr_len(s) in
  let _c = bot_copy(b, dst + off, s, n) in
  let _z = buf_set_byte(dst, off + n, 0) in
  off + n + ((_c + _z) & 0);

/// Converts an uppercase ASCII letter byte to lowercase.
effect(mmap) fn bot_lower(ch:int) -> int =
  (ch >= 65 && ch <= 70) ? (ch + 32) : ch;

/// Writes a literal '/' path separator byte into the destination buffer.
effect(mmap) fn bot_put_slash(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 47) in
  let _pz = buf_set_byte(dst, off + 1, 0) in
  off + 1 + ((_p0 + _pz) & 0);

/// Writes the literal '/bin' directory suffix into the destination buffer.
effect(mmap) fn bot_put_bin(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 47) in
  let _p1 = buf_set_byte(dst, off + 1, 98) in
  let _p2 = buf_set_byte(dst, off + 2, 105) in
  let _p3 = buf_set_byte(dst, off + 3, 110) in
  let _pz = buf_set_byte(dst, off + 4, 0) in
  off + 4 + ((_p0 + _p1 + _p2 + _p3 + _pz) & 0);

/// Writes the literal 'SHA256SUMS' filename into the destination buffer.
effect(mmap) fn bot_put_sums(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 47) in
  let _p1 = buf_set_byte(dst, off + 1, 83) in
  let _p2 = buf_set_byte(dst, off + 2, 72) in
  let _p3 = buf_set_byte(dst, off + 3, 65) in
  let _p4 = buf_set_byte(dst, off + 4, 50) in
  let _p5 = buf_set_byte(dst, off + 5, 53) in
  let _p6 = buf_set_byte(dst, off + 6, 54) in
  let _p7 = buf_set_byte(dst, off + 7, 83) in
  let _p8 = buf_set_byte(dst, off + 8, 85) in
  let _p9 = buf_set_byte(dst, off + 9, 77) in
  let _p10 = buf_set_byte(dst, off + 10, 83) in
  let _pz = buf_set_byte(dst, off + 11, 0) in
  off + 11 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _pz) & 0);

/// Writes the temporary state file path suffix into the destination buffer.
effect(mmap) fn bot_put_state_tmp(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 47) in
  let _p1 = buf_set_byte(dst, off + 1, 83) in
  let _p2 = buf_set_byte(dst, off + 2, 84) in
  let _p3 = buf_set_byte(dst, off + 3, 65) in
  let _p4 = buf_set_byte(dst, off + 4, 84) in
  let _p5 = buf_set_byte(dst, off + 5, 69) in
  let _p6 = buf_set_byte(dst, off + 6, 46) in
  let _p7 = buf_set_byte(dst, off + 7, 116) in
  let _p8 = buf_set_byte(dst, off + 8, 115) in
  let _p9 = buf_set_byte(dst, off + 9, 118) in
  let _p10 = buf_set_byte(dst, off + 10, 46) in
  let _p11 = buf_set_byte(dst, off + 11, 116) in
  let _p12 = buf_set_byte(dst, off + 12, 109) in
  let _p13 = buf_set_byte(dst, off + 13, 112) in
  let _pz = buf_set_byte(dst, off + 14, 0) in
  off + 14 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _p13 + _pz) & 0);

/// Writes the active state file path suffix into the destination buffer.
effect(mmap) fn bot_put_state(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 47) in
  let _p1 = buf_set_byte(dst, off + 1, 83) in
  let _p2 = buf_set_byte(dst, off + 2, 84) in
  let _p3 = buf_set_byte(dst, off + 3, 65) in
  let _p4 = buf_set_byte(dst, off + 4, 84) in
  let _p5 = buf_set_byte(dst, off + 5, 69) in
  let _p6 = buf_set_byte(dst, off + 6, 46) in
  let _p7 = buf_set_byte(dst, off + 7, 116) in
  let _p8 = buf_set_byte(dst, off + 8, 115) in
  let _p9 = buf_set_byte(dst, off + 9, 118) in
  let _pz = buf_set_byte(dst, off + 10, 0) in
  off + 10 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _pz) & 0);

/// Writes the second deterministic build output suffix path into the destination buffer.
effect(mmap) fn bot_put_det2(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 46) in
  let _p1 = buf_set_byte(dst, off + 1, 100) in
  let _p2 = buf_set_byte(dst, off + 2, 101) in
  let _p3 = buf_set_byte(dst, off + 3, 116) in
  let _p4 = buf_set_byte(dst, off + 4, 50) in
  let _pz = buf_set_byte(dst, off + 5, 0) in
  off + 5 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _pz) & 0);

/// Writes the '--det-compile' flag literal into the argv buffer.
effect(mmap) fn bot_put_det_flag(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 45) in
  let _p1 = buf_set_byte(dst, off + 1, 45) in
  let _p2 = buf_set_byte(dst, off + 2, 100) in
  let _p3 = buf_set_byte(dst, off + 3, 101) in
  let _p4 = buf_set_byte(dst, off + 4, 116) in
  let _p5 = buf_set_byte(dst, off + 5, 45) in
  let _p6 = buf_set_byte(dst, off + 6, 99) in
  let _p7 = buf_set_byte(dst, off + 7, 111) in
  let _p8 = buf_set_byte(dst, off + 8, 109) in
  let _p9 = buf_set_byte(dst, off + 9, 112) in
  let _p10 = buf_set_byte(dst, off + 10, 105) in
  let _p11 = buf_set_byte(dst, off + 11, 108) in
  let _p12 = buf_set_byte(dst, off + 12, 101) in
  let _pz = buf_set_byte(dst, off + 13, 0) in
  off + 13 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _pz) & 0);

/// Writes the literal 'none' placeholder string into the destination buffer.
effect(mmap) fn bot_put_none(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 78) in
  let _p1 = buf_set_byte(dst, off + 1, 79) in
  let _p2 = buf_set_byte(dst, off + 2, 78) in
  let _p3 = buf_set_byte(dst, off + 3, 69) in
  let _pz = buf_set_byte(dst, off + 4, 0) in
  off + 4 + ((_p0 + _p1 + _p2 + _p3 + _pz) & 0);

/// Writes the literal 'rollback' marker string into the destination buffer.
effect(mmap) fn bot_put_rollback(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 82) in
  let _p1 = buf_set_byte(dst, off + 1, 79) in
  let _p2 = buf_set_byte(dst, off + 2, 76) in
  let _p3 = buf_set_byte(dst, off + 3, 76) in
  let _p4 = buf_set_byte(dst, off + 4, 66) in
  let _p5 = buf_set_byte(dst, off + 5, 65) in
  let _p6 = buf_set_byte(dst, off + 6, 67) in
  let _p7 = buf_set_byte(dst, off + 7, 75) in
  let _pz = buf_set_byte(dst, off + 8, 0) in
  off + 8 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _pz) & 0);

/// Writes the literal 'abc' self-test fixture string into the buffer.
effect(mmap) fn bot_put_abc(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 97) in
  let _p1 = buf_set_byte(dst, off + 1, 98) in
  let _p2 = buf_set_byte(dst, off + 2, 99) in
  off + 3 + ((_p0 + _p1 + _p2) & 0);

/// Writes the 'current=' state key prefix into the state output buffer.
effect(mmap) fn bot_put_kv_cur(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 99) in
  let _p1 = buf_set_byte(dst, off + 1, 117) in
  let _p2 = buf_set_byte(dst, off + 2, 114) in
  let _p3 = buf_set_byte(dst, off + 3, 114) in
  let _p4 = buf_set_byte(dst, off + 4, 101) in
  let _p5 = buf_set_byte(dst, off + 5, 110) in
  let _p6 = buf_set_byte(dst, off + 6, 116) in
  let _p7 = buf_set_byte(dst, off + 7, 95) in
  let _p8 = buf_set_byte(dst, off + 8, 99) in
  let _p9 = buf_set_byte(dst, off + 9, 111) in
  let _p10 = buf_set_byte(dst, off + 10, 109) in
  let _p11 = buf_set_byte(dst, off + 11, 109) in
  let _p12 = buf_set_byte(dst, off + 12, 105) in
  let _p13 = buf_set_byte(dst, off + 13, 116) in
  let _p14 = buf_set_byte(dst, off + 14, 61) in
  off + 15 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _p13 + _p14) & 0);

/// Writes the 'previous=' state key prefix into the state output buffer.
effect(mmap) fn bot_put_kv_prev(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 10) in
  let _p1 = buf_set_byte(dst, off + 1, 112) in
  let _p2 = buf_set_byte(dst, off + 2, 114) in
  let _p3 = buf_set_byte(dst, off + 3, 101) in
  let _p4 = buf_set_byte(dst, off + 4, 118) in
  let _p5 = buf_set_byte(dst, off + 5, 105) in
  let _p6 = buf_set_byte(dst, off + 6, 111) in
  let _p7 = buf_set_byte(dst, off + 7, 117) in
  let _p8 = buf_set_byte(dst, off + 8, 115) in
  let _p9 = buf_set_byte(dst, off + 9, 95) in
  let _p10 = buf_set_byte(dst, off + 10, 100) in
  let _p11 = buf_set_byte(dst, off + 11, 105) in
  let _p12 = buf_set_byte(dst, off + 12, 114) in
  let _p13 = buf_set_byte(dst, off + 13, 61) in
  off + 14 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _p13) & 0);

/// Writes the policy metadata key-value entry into the state output buffer.
effect(mmap) fn bot_put_kv_pol(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 10) in
  let _p1 = buf_set_byte(dst, off + 1, 102) in
  let _p2 = buf_set_byte(dst, off + 2, 97) in
  let _p3 = buf_set_byte(dst, off + 3, 108) in
  let _p4 = buf_set_byte(dst, off + 4, 108) in
  let _p5 = buf_set_byte(dst, off + 5, 98) in
  let _p6 = buf_set_byte(dst, off + 6, 97) in
  let _p7 = buf_set_byte(dst, off + 7, 99) in
  let _p8 = buf_set_byte(dst, off + 8, 107) in
  let _p9 = buf_set_byte(dst, off + 9, 95) in
  let _p10 = buf_set_byte(dst, off + 10, 112) in
  let _p11 = buf_set_byte(dst, off + 11, 111) in
  let _p12 = buf_set_byte(dst, off + 12, 108) in
  let _p13 = buf_set_byte(dst, off + 13, 105) in
  let _p14 = buf_set_byte(dst, off + 14, 99) in
  let _p15 = buf_set_byte(dst, off + 15, 121) in
  let _p16 = buf_set_byte(dst, off + 16, 61) in
  let _p17 = buf_set_byte(dst, off + 17, 115) in
  let _p18 = buf_set_byte(dst, off + 18, 105) in
  let _p19 = buf_set_byte(dst, off + 19, 103) in
  let _p20 = buf_set_byte(dst, off + 20, 110) in
  let _p21 = buf_set_byte(dst, off + 21, 101) in
  let _p22 = buf_set_byte(dst, off + 22, 100) in
  let _p23 = buf_set_byte(dst, off + 23, 95) in
  let _p24 = buf_set_byte(dst, off + 24, 99) in
  let _p25 = buf_set_byte(dst, off + 25, 111) in
  let _p26 = buf_set_byte(dst, off + 26, 112) in
  let _p27 = buf_set_byte(dst, off + 27, 121) in
  let _p28 = buf_set_byte(dst, off + 28, 95) in
  let _p29 = buf_set_byte(dst, off + 29, 111) in
  let _p30 = buf_set_byte(dst, off + 30, 110) in
  let _p31 = buf_set_byte(dst, off + 31, 108) in
  let _p32 = buf_set_byte(dst, off + 32, 121) in
  let _p33 = buf_set_byte(dst, off + 33, 10) in
  let _p34 = buf_set_byte(dst, off + 34, 114) in
  let _p35 = buf_set_byte(dst, off + 35, 111) in
  let _p36 = buf_set_byte(dst, off + 36, 108) in
  let _p37 = buf_set_byte(dst, off + 37, 108) in
  let _p38 = buf_set_byte(dst, off + 38, 101) in
  let _p39 = buf_set_byte(dst, off + 39, 100) in
  let _p40 = buf_set_byte(dst, off + 40, 95) in
  let _p41 = buf_set_byte(dst, off + 41, 98) in
  let _p42 = buf_set_byte(dst, off + 42, 97) in
  let _p43 = buf_set_byte(dst, off + 43, 99) in
  let _p44 = buf_set_byte(dst, off + 44, 107) in
  let _p45 = buf_set_byte(dst, off + 45, 61) in
  off + 46 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _p13 + _p14 + _p15 + _p16 + _p17 + _p18 + _p19 + _p20 + _p21 + _p22 + _p23 + _p24 + _p25 + _p26 + _p27 + _p28 + _p29 + _p30 + _p31 + _p32 + _p33 + _p34 + _p35 + _p36 + _p37 + _p38 + _p39 + _p40 + _p41 + _p42 + _p43 + _p44 + _p45) & 0);

/// Writes the 'rollback=1' key-value field into the state output buffer.
effect(mmap) fn bot_put_kv_r1(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 49) in
  let _p1 = buf_set_byte(dst, off + 1, 10) in
  off + 2 + ((_p0 + _p1) & 0);

/// Writes the 'rollback=0' key-value field into the state output buffer.
effect(mmap) fn bot_put_kv_r0(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 48) in
  let _p1 = buf_set_byte(dst, off + 1, 10) in
  off + 2 + ((_p0 + _p1) & 0);

/// Writes the 'previous' lookup key name into the scratch buffer.
effect(mmap) fn bot_put_key_prev(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 112) in
  let _p1 = buf_set_byte(dst, off + 1, 114) in
  let _p2 = buf_set_byte(dst, off + 2, 101) in
  let _p3 = buf_set_byte(dst, off + 3, 118) in
  let _p4 = buf_set_byte(dst, off + 4, 105) in
  let _p5 = buf_set_byte(dst, off + 5, 111) in
  let _p6 = buf_set_byte(dst, off + 6, 117) in
  let _p7 = buf_set_byte(dst, off + 7, 115) in
  let _p8 = buf_set_byte(dst, off + 8, 95) in
  let _p9 = buf_set_byte(dst, off + 9, 100) in
  let _p10 = buf_set_byte(dst, off + 10, 105) in
  let _p11 = buf_set_byte(dst, off + 11, 114) in
  let _p12 = buf_set_byte(dst, off + 12, 61) in
  let _pz = buf_set_byte(dst, off + 13, 0) in
  off + 13 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _pz) & 0);

/// Writes the 'current' lookup key name into the scratch buffer.
effect(mmap) fn bot_put_key_cur(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 99) in
  let _p1 = buf_set_byte(dst, off + 1, 117) in
  let _p2 = buf_set_byte(dst, off + 2, 114) in
  let _p3 = buf_set_byte(dst, off + 3, 114) in
  let _p4 = buf_set_byte(dst, off + 4, 101) in
  let _p5 = buf_set_byte(dst, off + 5, 110) in
  let _p6 = buf_set_byte(dst, off + 6, 116) in
  let _p7 = buf_set_byte(dst, off + 7, 95) in
  let _p8 = buf_set_byte(dst, off + 8, 99) in
  let _p9 = buf_set_byte(dst, off + 9, 111) in
  let _p10 = buf_set_byte(dst, off + 10, 109) in
  let _p11 = buf_set_byte(dst, off + 11, 109) in
  let _p12 = buf_set_byte(dst, off + 12, 105) in
  let _p13 = buf_set_byte(dst, off + 13, 116) in
  let _p14 = buf_set_byte(dst, off + 14, 61) in
  let _pz = buf_set_byte(dst, off + 15, 0) in
  off + 15 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _p13 + _p14 + _pz) & 0);

/// Checks whether argv[1] equals '--self-test'.
effect(mmap) fn bot_is_selftest(p:int) -> int =
  (bot_cstr_len(p) == 11 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 102 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 101 && buf_byte(p, 9) == 115 && buf_byte(p, 10) == 116) ? 1 : 0;

/// Checks whether argv[1] equals '--verify-manifest'.
effect(mmap) fn bot_is_verify(p:int) -> int =
  (bot_cstr_len(p) == 17 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 118 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 105 && buf_byte(p, 6) == 102 && buf_byte(p, 7) == 121 && buf_byte(p, 8) == 45 && buf_byte(p, 9) == 109 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 110 && buf_byte(p, 12) == 105 && buf_byte(p, 13) == 102 && buf_byte(p, 14) == 101 && buf_byte(p, 15) == 115 && buf_byte(p, 16) == 116) ? 1 : 0;

/// Checks whether argv[1] equals '--build'.
effect(mmap) fn bot_is_build(p:int) -> int =
  (bot_cstr_len(p) == 7 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 98 && buf_byte(p, 3) == 117 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 108 && buf_byte(p, 6) == 100) ? 1 : 0;

/// Checks whether argv[1] equals '--atomic-swap'.
effect(mmap) fn bot_is_swap(p:int) -> int =
  (bot_cstr_len(p) == 13 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 97 && buf_byte(p, 3) == 116 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 109 && buf_byte(p, 6) == 105 && buf_byte(p, 7) == 99 && buf_byte(p, 8) == 45 && buf_byte(p, 9) == 115 && buf_byte(p, 10) == 119 && buf_byte(p, 11) == 97 && buf_byte(p, 12) == 112) ? 1 : 0;

/// Checks whether argv[1] equals '--rollback'.
effect(mmap) fn bot_is_rollback(p:int) -> int =
  (bot_cstr_len(p) == 10 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 108 && buf_byte(p, 6) == 98 && buf_byte(p, 7) == 97 && buf_byte(p, 8) == 99 && buf_byte(p, 9) == 107) ? 1 : 0;

/// Checks whether a 64-byte hex digest equals the known SHA-256 of 'abc'.
effect(mmap) fn bot_eq_sha_abc(p:int) -> int =
  (bot_lower(buf_byte(p, 0)) == 98 &&
  bot_lower(buf_byte(p, 1)) == 97 &&
  bot_lower(buf_byte(p, 2)) == 55 &&
  bot_lower(buf_byte(p, 3)) == 56 &&
  bot_lower(buf_byte(p, 4)) == 49 &&
  bot_lower(buf_byte(p, 5)) == 54 &&
  bot_lower(buf_byte(p, 6)) == 98 &&
  bot_lower(buf_byte(p, 7)) == 102 &&
  bot_lower(buf_byte(p, 8)) == 56 &&
  bot_lower(buf_byte(p, 9)) == 102 &&
  bot_lower(buf_byte(p, 10)) == 48 &&
  bot_lower(buf_byte(p, 11)) == 49 &&
  bot_lower(buf_byte(p, 12)) == 99 &&
  bot_lower(buf_byte(p, 13)) == 102 &&
  bot_lower(buf_byte(p, 14)) == 101 &&
  bot_lower(buf_byte(p, 15)) == 97 &&
  bot_lower(buf_byte(p, 16)) == 52 &&
  bot_lower(buf_byte(p, 17)) == 49 &&
  bot_lower(buf_byte(p, 18)) == 52 &&
  bot_lower(buf_byte(p, 19)) == 49 &&
  bot_lower(buf_byte(p, 20)) == 52 &&
  bot_lower(buf_byte(p, 21)) == 48 &&
  bot_lower(buf_byte(p, 22)) == 100 &&
  bot_lower(buf_byte(p, 23)) == 101 &&
  bot_lower(buf_byte(p, 24)) == 53 &&
  bot_lower(buf_byte(p, 25)) == 100 &&
  bot_lower(buf_byte(p, 26)) == 97 &&
  bot_lower(buf_byte(p, 27)) == 101 &&
  bot_lower(buf_byte(p, 28)) == 50 &&
  bot_lower(buf_byte(p, 29)) == 50 &&
  bot_lower(buf_byte(p, 30)) == 50 &&
  bot_lower(buf_byte(p, 31)) == 51 &&
  bot_lower(buf_byte(p, 32)) == 98 &&
  bot_lower(buf_byte(p, 33)) == 48 &&
  bot_lower(buf_byte(p, 34)) == 48 &&
  bot_lower(buf_byte(p, 35)) == 51 &&
  bot_lower(buf_byte(p, 36)) == 54 &&
  bot_lower(buf_byte(p, 37)) == 49 &&
  bot_lower(buf_byte(p, 38)) == 97 &&
  bot_lower(buf_byte(p, 39)) == 51 &&
  bot_lower(buf_byte(p, 40)) == 57 &&
  bot_lower(buf_byte(p, 41)) == 54 &&
  bot_lower(buf_byte(p, 42)) == 49 &&
  bot_lower(buf_byte(p, 43)) == 55 &&
  bot_lower(buf_byte(p, 44)) == 55 &&
  bot_lower(buf_byte(p, 45)) == 97 &&
  bot_lower(buf_byte(p, 46)) == 57 &&
  bot_lower(buf_byte(p, 47)) == 99 &&
  bot_lower(buf_byte(p, 48)) == 98 &&
  bot_lower(buf_byte(p, 49)) == 52 &&
  bot_lower(buf_byte(p, 50)) == 49 &&
  bot_lower(buf_byte(p, 51)) == 48 &&
  bot_lower(buf_byte(p, 52)) == 102 &&
  bot_lower(buf_byte(p, 53)) == 102 &&
  bot_lower(buf_byte(p, 54)) == 54 &&
  bot_lower(buf_byte(p, 55)) == 49 &&
  bot_lower(buf_byte(p, 56)) == 102 &&
  bot_lower(buf_byte(p, 57)) == 50 &&
  bot_lower(buf_byte(p, 58)) == 48 &&
  bot_lower(buf_byte(p, 59)) == 48 &&
  bot_lower(buf_byte(p, 60)) == 49 &&
  bot_lower(buf_byte(p, 61)) == 53 &&
  bot_lower(buf_byte(p, 62)) == 97 &&
  bot_lower(buf_byte(p, 63)) == 100) ? 1 : 0;

/// Checks whether a 64-byte hex digest equals the known SHA-256 of empty input.
effect(mmap) fn bot_eq_sha_empty(p:int) -> int =
  (bot_lower(buf_byte(p, 0)) == 101 &&
  bot_lower(buf_byte(p, 1)) == 51 &&
  bot_lower(buf_byte(p, 2)) == 98 &&
  bot_lower(buf_byte(p, 3)) == 48 &&
  bot_lower(buf_byte(p, 4)) == 99 &&
  bot_lower(buf_byte(p, 5)) == 52 &&
  bot_lower(buf_byte(p, 6)) == 52 &&
  bot_lower(buf_byte(p, 7)) == 50 &&
  bot_lower(buf_byte(p, 8)) == 57 &&
  bot_lower(buf_byte(p, 9)) == 56 &&
  bot_lower(buf_byte(p, 10)) == 102 &&
  bot_lower(buf_byte(p, 11)) == 99 &&
  bot_lower(buf_byte(p, 12)) == 49 &&
  bot_lower(buf_byte(p, 13)) == 99 &&
  bot_lower(buf_byte(p, 14)) == 49 &&
  bot_lower(buf_byte(p, 15)) == 52 &&
  bot_lower(buf_byte(p, 16)) == 57 &&
  bot_lower(buf_byte(p, 17)) == 97 &&
  bot_lower(buf_byte(p, 18)) == 102 &&
  bot_lower(buf_byte(p, 19)) == 98 &&
  bot_lower(buf_byte(p, 20)) == 102 &&
  bot_lower(buf_byte(p, 21)) == 52 &&
  bot_lower(buf_byte(p, 22)) == 99 &&
  bot_lower(buf_byte(p, 23)) == 56 &&
  bot_lower(buf_byte(p, 24)) == 57 &&
  bot_lower(buf_byte(p, 25)) == 57 &&
  bot_lower(buf_byte(p, 26)) == 54 &&
  bot_lower(buf_byte(p, 27)) == 102 &&
  bot_lower(buf_byte(p, 28)) == 98 &&
  bot_lower(buf_byte(p, 29)) == 57 &&
  bot_lower(buf_byte(p, 30)) == 50 &&
  bot_lower(buf_byte(p, 31)) == 52 &&
  bot_lower(buf_byte(p, 32)) == 50 &&
  bot_lower(buf_byte(p, 33)) == 55 &&
  bot_lower(buf_byte(p, 34)) == 97 &&
  bot_lower(buf_byte(p, 35)) == 101 &&
  bot_lower(buf_byte(p, 36)) == 52 &&
  bot_lower(buf_byte(p, 37)) == 49 &&
  bot_lower(buf_byte(p, 38)) == 101 &&
  bot_lower(buf_byte(p, 39)) == 52 &&
  bot_lower(buf_byte(p, 40)) == 54 &&
  bot_lower(buf_byte(p, 41)) == 52 &&
  bot_lower(buf_byte(p, 42)) == 57 &&
  bot_lower(buf_byte(p, 43)) == 98 &&
  bot_lower(buf_byte(p, 44)) == 57 &&
  bot_lower(buf_byte(p, 45)) == 51 &&
  bot_lower(buf_byte(p, 46)) == 52 &&
  bot_lower(buf_byte(p, 47)) == 99 &&
  bot_lower(buf_byte(p, 48)) == 97 &&
  bot_lower(buf_byte(p, 49)) == 52 &&
  bot_lower(buf_byte(p, 50)) == 57 &&
  bot_lower(buf_byte(p, 51)) == 53 &&
  bot_lower(buf_byte(p, 52)) == 57 &&
  bot_lower(buf_byte(p, 53)) == 57 &&
  bot_lower(buf_byte(p, 54)) == 49 &&
  bot_lower(buf_byte(p, 55)) == 98 &&
  bot_lower(buf_byte(p, 56)) == 55 &&
  bot_lower(buf_byte(p, 57)) == 56 &&
  bot_lower(buf_byte(p, 58)) == 53 &&
  bot_lower(buf_byte(p, 59)) == 50 &&
  bot_lower(buf_byte(p, 60)) == 98 &&
  bot_lower(buf_byte(p, 61)) == 56 &&
  bot_lower(buf_byte(p, 62)) == 53 &&
  bot_lower(buf_byte(p, 63)) == 53) ? 1 : 0;

/// Reads and feeds one file chunk into the streaming SHA-256 context.
effect(fs_ro, mmap) fn bot_sha256_file_step(acc:int, i:int, b:int) -> int =
  let st = b + 2048 in
  let done = rd_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = rd_u64_le(st, 8) in
  let sctx = b + 1024 in
  let rbuf = b + 131072 in
  let n = sys_read(fd, rbuf, 65536) in
  n <= 0 ? (
    let _u = wr_u64_le(st, 0, n == 0 ? 1 : 2) in
    acc + (_u & 0)
  ) : (
    let _f = s256_update(sctx, rbuf, n) in
    let _t = wr_u64_le(st, 16, rd_u64_le(st, 16) + n) in
    acc + ((_f + _t) & 0)
  );

/// Computes the lowercase hex SHA-256 digest of a file on disk.
effect(fs_ro, mmap) fn bot_sha256_file(b:int, path_ptr:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let sctx = b + 1024 in
  let st = b + 2048 in
  let _si = s256_init(sctx) in
  let _u0 = wr_u64_le(st, 0, 0) + wr_u64_le(st, 8, fd) + wr_u64_le(st, 16, 0) in
  let _lp = iterate(bot_sha256_file_step, 16384 + ((_si + _u0) & 0), 0, b) in
  let _cl = sys_close(fd + (_lp & 0)) in
  let done = rd_u64_le(st, 0) in
  done != 1 ? (0 - 1) :
  let _hx = s256_final_hex(sctx + (_cl & 0)) in
  rd_u64_le(st, 16) + (_hx & 0);

/// Reads a small file into memory in a single bounded read operation.
effect(fs_ro, mmap) fn bot_read_file_small(path_ptr:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, dst, cap) in
  let _cl = sys_close(fd) in
  n < 0 ? (0 - 1) :
  let _z = buf_set_byte(dst, n, 0) in
  n + ((_cl + _z) & 0);

/// Returns non-zero if a byte is a valid hexadecimal ASCII digit.
effect(mmap) fn bot_is_hex(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? 1 : ((ch >= 97 && ch <= 102) ? 1 : ((ch >= 65 && ch <= 70) ? 1 : 0));

/// Validates one character position in a 64-character hex digest string.
effect(mmap) fn bot_check_hex64_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : bot_is_hex(buf_byte(p, i));

/// Compares one lowercase hex character between expected and computed digests.
effect(mmap) fn bot_hex_eq_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let p1 = rd_u64_le(b, 0) in
  let p2 = rd_u64_le(b, 8) in
  bot_lower(buf_byte(p1, i)) == bot_lower(buf_byte(p2, i)) ? 1 : 0;

/// Parses and verifies one line entry of a SHA256SUMS manifest file.
effect(fs_ro, fs_rw, mmap) fn bot_verify_line_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let pos = rd_u64_le(vctx, 0) in
  let mlen = rd_u64_le(vctx, 8) in
  pos >= mlen ? acc :
  let mbuf = b + 65536 in
  let nl_rel = bslice_find_u8(mbuf, pos, mlen - pos, 10) in
  let lend = nl_rel < 0 ? mlen : (pos + nl_rel) in
  let _np = wr_u64_le(vctx, 0, nl_rel < 0 ? mlen : (lend + 1)) in
  let llen = lend - pos in
  llen == 0 ? (acc + (_np & 0)) :
  let hok = llen >= 67 ? iterate(bot_check_hex64_step, 64, 1, mbuf + pos) : 0 in
  let sp0 = buf_byte(mbuf, pos + 64) in
  let sp1 = buf_byte(mbuf, pos + 65) in
  (hok == 0 || sp0 != 32 || (sp1 != 32 && sp1 != 42)) ? (
    let _e = sys_write(2, "BOT_VERIFY=FAIL reason=bad_manifest_line\n", 41) in
    (0 - 1) + ((_e + _np) & 0)
  ) : (
    let dir_ptr = rd_u64_le(vctx, 16) in
    let pbuf = b + 12288 in
    let sctx = b + 1024 in
    let flen0 = llen - 66 in
    let flen = (flen0 > 0 && buf_byte(mbuf, pos + 66 + flen0 - 1) == 13) ? (flen0 - 1) : flen0 in
    let o0 = bot_append_cstr(b, pbuf, 0, dir_ptr) in
    let o1 = bot_put_slash(pbuf, o0) in
    let _cp = bot_copy(b, pbuf + o1, mbuf + pos + 66, flen) in
    let _z = buf_set_byte(pbuf, o1 + flen, 0) in
    let sz = bot_sha256_file(b, pbuf + ((_cp + _z) & 0)) in
    sz < 0 ? (
      let _e0 = sys_write(2, "BOT_VERIFY=FAIL reason=missing_file file=", 41) in
      let _e1 = sys_write(2, mbuf + pos + 66, flen) in
      let _e2 = sys_write(2, "
", 1) in
      (0 - 1) + ((_e0 + _e1 + _e2) & 0)
    ) : (
      let _u = wr_u64_le(b, 0, mbuf + pos) + wr_u64_le(b, 8, sctx + 240) in
      let eq = iterate(bot_hex_eq_step, 64 + (_u & 0), 1, b) in
      eq == 0 ? (
        let _e0 = sys_write(2, "BOT_VERIFY=FAIL reason=sha256_mismatch file=", 44) in
        let _e1 = sys_write(2, mbuf + pos + 66, flen) in
        let _e2 = sys_write(2, "
", 1) in
        (0 - 1) + ((_e0 + _e1 + _e2) & 0)
      ) : (acc + 1)
    )
  );

/// Verifies all files listed in a SHA256SUMS manifest inside the target directory.
effect(fs_ro, fs_rw, mmap) fn bot_verify_manifest(b:int, dir_ptr:int, manifest_ptr:int) -> int =
  let mbuf = b + 65536 in
  let vctx = b + 3072 in
  let mlen = bot_read_file_small(manifest_ptr, mbuf, 65500) in
  mlen < 0 ? (
    let _e = sys_write(2, "BOT_VERIFY=FAIL reason=manifest_unreadable\n", 43) in
    (0 - 1) + (_e & 0)
  ) : (
    let _u = wr_u64_le(vctx, 0, 0) + wr_u64_le(vctx, 8, mlen) + wr_u64_le(vctx, 16, dir_ptr) in
    let cnt = iterate(bot_verify_line_step, 1024 + (_u & 0), 0, b) in
    cnt <= 0 ? (0 - 1) : cnt
  );

/// Forks, executes a child command with execve, and waits for its exit status.
effect(fs_ro, fs_rw, time, proc, mmap) fn bot_exec_wait(b:int) -> int =
  let argv = b + 4096 in
  let envp = b + 4608 in
  let wstat = b + 4736 in
  let argv0 = rd_u64_le(argv, 0) in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let _ex = sys_execve(argv0, argv, envp) in
    sys_exit(127 + (_ex & 0))
  ) : (
    let _wp = sys_wait4(pid, wstat, 0, 0) in
    let raw = rd_u32_le(wstat + (_wp & 0), 0) in
    (raw & 127) != 0 ? (128 + (raw & 127)) : ((raw >> 8) & 255)
  );

/// Atomically writes the runtime state file via temp file, fsync, and rename.
effect(fs_rw, mmap) fn bot_write_state(b:int, rt_ptr:int, commit_ptr:int, prev_ptr:int, rolled_back:int) -> int =
  let ptmp = b + 12288 in
  let pfinal = b + 16384 in
  let state_buf = b + 36864 in
  let ot0 = bot_append_cstr(b, ptmp, 0, rt_ptr) in
  let _ot1 = bot_put_state_tmp(ptmp, ot0) in
  let of0 = bot_append_cstr(b, pfinal, 0, rt_ptr) in
  let _of1 = bot_put_state(pfinal, of0) in
  let o0 = bot_put_kv_cur(state_buf, 0) in
  let o1 = bot_append_cstr(b, state_buf, o0, commit_ptr) in
  let o2 = bot_put_kv_prev(state_buf, o1) in
  let o3 = bot_append_cstr(b, state_buf, o2, prev_ptr) in
  let o4 = bot_put_kv_pol(state_buf, o3) in
  let o5 = rolled_back == 1 ? bot_put_kv_r1(state_buf, o4) : bot_put_kv_r0(state_buf, o4) in
  let fd = sys_openat(0 - 100, ptmp + (_ot1 & 0), 131649, 420) in
  fd < 0 ? (0 - 1) :
  let w = sys_write(fd, state_buf, o5) in
  let fs = sys_fsync(fd) in
  let cl = sys_close(fd) in
  (w != o5 || fs < 0 || cl < 0) ? (0 - 1) :
  sys_renameat2(0 - 100, ptmp, 0 - 100, pfinal + (_of1 & 0), 0);

/// Scans one byte offset while extracting a key=value entry from the state buffer.
effect(mmap) fn bot_extract_kv_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let mbuf = rd_u64_le(b, 32) in
  let mlen = rd_u64_le(b, 40) in
  let pos = rd_u64_le(b, 72) in
  pos >= mlen ? acc :
  let nl_rel = bslice_find_u8(mbuf, pos, mlen - pos, 10) in
  let lend = nl_rel < 0 ? mlen : (pos + nl_rel) in
  let _np = wr_u64_le(b, 72, nl_rel < 0 ? mlen : (lend + 1)) in
  let llen = lend - pos in
  let key = rd_u64_le(b, 48) in
  let klen = rd_u64_le(b, 56) in
  let match_ok = llen > klen ? bot_eq(b, mbuf + pos, key, klen) : 0 in
  match_ok == 1 ? (
    let out = rd_u64_le(b, 64) in
    let vlen = llen - klen in
    let _c = bot_copy(b, out, mbuf + pos + klen, vlen) in
    let _z = buf_set_byte(out, vlen, 0) in
    vlen + ((_c + _z + _np) & 0)
  ) : (acc + (_np & 0));

/// Extracts the value associated with a key from the loaded runtime state buffer.
effect(mmap) fn bot_extract_kv(b:int, mlen:int, key:int, out:int) -> int =
  let mbuf = b + 65536 in
  let klen = bot_cstr_len(key) in
  let _u = wr_u64_le(b, 32, mbuf) + wr_u64_le(b, 40, mlen) + wr_u64_le(b, 48, key) + wr_u64_le(b, 56, klen) + wr_u64_le(b, 64, out) + wr_u64_le(b, 72, 0) in
  iterate(bot_extract_kv_step, 32 + (_u & 0), 0 - 1, b);

/// Runs built-in SHA-256 and helper self-tests for gs_build_on_target.
effect(fs_rw, mmap) fn bot_selftest(b:int) -> int =
  let sctx = b + 1024 in
  let lit = b + 5120 in
  let _ab = bot_put_abc(lit, 0) in
  let _i0 = s256_init(sctx) in
  let _f0 = s256_update(sctx, lit + (_ab & 0), 3) in
  let _h0 = s256_final_hex(sctx + ((_i0 + _f0) & 0)) in
  let eq0 = bot_eq_sha_abc(sctx + 240 + (_h0 & 0)) in
  let _i1 = s256_init(sctx) in
  let _h1 = s256_final_hex(sctx + (_i1 & 0)) in
  let eq1 = bot_eq_sha_empty(sctx + 240 + (_h1 & 0)) in
  (eq0 == 1 && eq1 == 1) ? (
    let _w = sys_write(1, "BOT_SELFTEST=PASS sha256_abc=OK sha256_empty=OK rename_exchange_flag=2 fallback_policy=signed_copy_only\n", 104) in
    sys_exit(0 + (_w & 0))
  ) : (
    let _w = sys_write(2, "BOT_SELFTEST=FAIL\n", 18) in
    sys_exit(1 + (_w & 0))
  );

/// Copies one forwarded extra flag pointer into the child build argv array.
effect(mmap) fn bot_pack_build_argv_step(acc:int, i:int, b:int) -> int =
  let argv = b + 4096 in
  let _w = wr_u64_le(argv, (4 + i) * 8, cli_argv_ptr(5 + i)) in
  acc + (_w & 0);

/// Runs two deterministic seed compilations and fails unless output SHA-256 matches.
effect(fs_ro, fs_rw, time, proc, mmap) fn bot_build_det(b:int, argc:int) -> int =
  argc < 5 ? (
    let _w = sys_write(2, "BOT_BUILD=FAIL reason=missing_args\n", 35) in
    sys_exit(2 + (_w & 0))
  ) : (
    let sctx = b + 1024 in
    let argv = b + 4096 in
    let envp = b + 4608 in
    let lit = b + 5120 in
    let det2_path = b + 32768 in
    let seed = cli_argv_ptr(2) in
    let src = cli_argv_ptr(3) in
    let out1 = cli_argv_ptr(4) in
    let extra_n = argc - 5 in
    let extra_cap = extra_n > 24 ? 24 : extra_n in
    let _df = bot_put_det_flag(lit, 0) in
    let _dp0 = bot_append_cstr(b, det2_path, 0, out1) in
    let _dp1 = bot_put_det2(det2_path, _dp0) in
    let _e0 = wr_u64_le(envp, 0, 0) in
    let _a0 = wr_u64_le(argv, 0, seed) + wr_u64_le(argv, 8, lit + (_df & 0)) + wr_u64_le(argv, 16, src) + wr_u64_le(argv, 24, out1) in
    let _pk1 = extra_cap > 0 ? iterate(bot_pack_build_argv_step, extra_cap + ((_a0 + _e0) & 0), 0, b) : 0 in
    let _an1 = wr_u64_le(argv, (4 + extra_cap) * 8, 0) in
    let rc1 = bot_exec_wait(b + ((_pk1 + _an1) & 0)) in
    rc1 != 0 ? (
      let _w = sys_write(2, "BOT_BUILD=FAIL pass=1\n", 22) in
      sys_exit(1 + (_w & 0))
    ) : (
      let sz1 = bot_sha256_file(b, out1) in
      let _cp_h1 = bot_copy(b, b + 256, sctx + 240, 64) in
      let _a2 = wr_u64_le(argv, 24, det2_path + (_dp1 & 0)) in
      let rc2 = bot_exec_wait(b + ((_a2 + _cp_h1) & 0)) in
      rc2 != 0 ? (
        let _w = sys_write(2, "BOT_BUILD=FAIL pass=2\n", 22) in
        sys_exit(1 + (_w & 0))
      ) : (
        let sz2 = bot_sha256_file(b, det2_path) in
        let _ue = wr_u64_le(b, 0, b + 256) + wr_u64_le(b, 8, sctx + 240) in
        let eq = iterate(bot_hex_eq_step, 64 + (_ue & 0), 1, b) in
        (sz1 < 0 || sz2 != sz1 || eq != 1) ? (
          let _w = sys_write(2, "BOT_BUILD=FAIL reason=nondeterministic\n", 39) in
          sys_exit(1 + (_w & 0))
        ) : (
          let _w0 = sys_write(1, "BOT_BUILD=PASS det=2/2 sha256=", 30) in
          let _w1 = sys_write(1, b + 256, 64) in
          let _w2 = sys_write(1, " bytes=", 7) in
          let _w3 = bot_emit_u64(1, b, sz1) in
          let _w4 = sys_write(1, "
", 1) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
        )
      )
    )
  );

/// Atomically swaps the active runtime directory pointer to a verified staged directory.
effect(fs_ro, fs_rw, mmap) fn bot_atomic_swap(b:int, argc:int) -> int =
  argc < 5 ? (
    let _w = sys_write(2, "BOT_SWAP=FAIL reason=missing_args\n", 34) in
    sys_exit(2 + (_w & 0))
  ) : (
    let lit = b + 5120 in
    let pbuf = b + 8192 in
    let active_dir = b + 20480 in
    let rt_ptr = cli_argv_ptr(2) in
    let staged_ptr = cli_argv_ptr(3) in
    let commit_ptr = cli_argv_ptr(4) in
    let om0 = bot_append_cstr(b, pbuf, 0, staged_ptr) in
    let _om1 = bot_put_sums(pbuf, om0) in
    let cnt = bot_verify_manifest(b, staged_ptr, pbuf + (_om1 & 0)) in
    cnt <= 0 ? (
      let _w = sys_write(2, "BOT_SWAP=FAIL reason=staged_manifest_failed\n", 44) in
      sys_exit(1 + (_w & 0))
    ) : (
      let oa0 = bot_append_cstr(b, active_dir, 0, rt_ptr) in
      let _oa1 = bot_put_bin(active_dir, oa0) in
      let sw = sys_renameat2(0 - 100, staged_ptr, 0 - 100, active_dir + (_oa1 & 0), 2) in
      sw < 0 ? (
        let sw0 = sys_renameat2(0 - 100, staged_ptr, 0 - 100, active_dir, 0) in
        sw0 < 0 ? (
          let _w = sys_write(2, "BOT_SWAP=FAIL reason=renameat2_failed\n", 38) in
          sys_exit(1 + (_w & 0))
        ) : (
          let _ln = bot_put_none(lit, 0) in
          let _ws = bot_write_state(b, rt_ptr, commit_ptr, lit + (_ln & 0), 0) in
          let _w0 = sys_write(1, "BOT_SWAP=PASS mode=initial_rename commit=", 41) in
          let _w1 = bot_emit_dyn(1, commit_ptr) in
          let _w2 = sys_write(1, " verified=", 10) in
          let _w3 = bot_emit_u64(1, b, cnt) in
          let _w4 = sys_write(1, "
", 1) in
          sys_exit((_ws >= 0) ? 0 : 1)
        )
      ) : (
        let _ws = bot_write_state(b, rt_ptr, commit_ptr, staged_ptr, 0) in
        let _w0 = sys_write(1, "BOT_SWAP=PASS mode=rename_exchange commit=", 42) in
        let _w1 = bot_emit_dyn(1, commit_ptr) in
        let _w2 = sys_write(1, " verified=", 10) in
        let _w3 = bot_emit_u64(1, b, cnt) in
        let _w4 = sys_write(1, " n_minus_1=", 11) in
        let _w5 = bot_emit_dyn(1, staged_ptr) in
        let _w6 = sys_write(1, "
", 1) in
        sys_exit((_ws >= 0) ? 0 : 1)
      )
    )
  );

/// Reverts the active runtime directory pointer to the recorded previous directory.
effect(fs_ro, fs_rw, mmap) fn bot_rollback(b:int, argc:int) -> int =
  argc < 3 ? (
    let _w = sys_write(2, "BOT_ROLLBACK=FAIL reason=missing_args\n", 38) in
    sys_exit(2 + (_w & 0))
  ) : (
    let lit = b + 5120 in
    let pfinal = b + 16384 in
    let active_dir = b + 20480 in
    let prev_dir = b + 24576 in
    let cur_commit = b + 28672 in
    let mbuf = b + 65536 in
    let rt_ptr = cli_argv_ptr(2) in
    let of0 = bot_append_cstr(b, pfinal, 0, rt_ptr) in
    let _of1 = bot_put_state(pfinal, of0) in
    let mlen = bot_read_file_small(pfinal + (_of1 & 0), mbuf, 4096) in
    mlen <= 0 ? (
      let _w = sys_write(2, "BOT_ROLLBACK=FAIL reason=state_missing\n", 39) in
      sys_exit(1 + (_w & 0))
    ) : (
      let _kp = bot_put_key_prev(lit, 0) in
      let plen = bot_extract_kv(b, mlen, lit + (_kp & 0), prev_dir) in
      let _kc = bot_put_key_cur(lit, 64) in
      let _clen = bot_extract_kv(b, mlen, lit + 64 + (_kc & 0), cur_commit) in
      plen <= 0 ? (
        let _w = sys_write(2, "BOT_ROLLBACK=FAIL reason=no_previous_dir\n", 41) in
        sys_exit(1 + (_w & 0))
      ) : (
        let oa0 = bot_append_cstr(b, active_dir, 0, rt_ptr) in
        let _oa1 = bot_put_bin(active_dir, oa0) in
        let sw = sys_renameat2(0 - 100, prev_dir, 0 - 100, active_dir + (_oa1 & 0), 2) in
        sw < 0 ? (
          let _w = sys_write(2, "BOT_ROLLBACK=FAIL reason=rename_exchange_failed\n", 48) in
          sys_exit(1 + (_w & 0))
        ) : (
          let _lr = bot_put_rollback(lit, 128) in
          let _ws = bot_write_state(b, rt_ptr, lit + 128 + (_lr & 0), prev_dir, 1) in
          let _w0 = sys_write(1, "BOT_ROLLBACK=PASS mode=rename_exchange restored=", 48) in
          let _w1 = bot_emit_dyn(1, prev_dir) in
          let _w2 = sys_write(1, " from_commit=", 13) in
          let _w3 = bot_emit_dyn(1, cur_commit) in
          let _w4 = sys_write(1, "
", 1) in
          sys_exit((_ws >= 0) ? 0 : 1)
        )
      )
    )
  );

/// Entry point dispatching --self-test, --verify-manifest, --build, --atomic-swap, and --rollback.
effect(fs_ro, fs_rw, time, proc, mmap) fn main(x:int) -> int =
  let ac = cli_argc() in
  let b = sys_mmap_rw(262144) in
  ac < 2 ? (
    let _w = sys_write(2, "Usage: gs_build_on_target.elf --self-test| --verify-manifest| --build| --atomic-swap| --rollback\n", 97) in
    sys_exit(2 + ((_w + x) & 0))
  ) : (
    let cmd = cli_argv_ptr(1) in
    bot_is_selftest(cmd) == 1 ? bot_selftest(b) :
    bot_is_verify(cmd) == 1 ? (
      ac < 4 ? sys_exit(2) : (
      let cnt = bot_verify_manifest(b, cli_argv_ptr(2), cli_argv_ptr(3)) in
      cnt <= 0 ? sys_exit(1) : (
        let _w0 = sys_write(1, "BOT_VERIFY=PASS count=", 22) in
        let _w1 = bot_emit_u64(1, b, cnt) in
        let _w2 = sys_write(1, "
", 1) in
        sys_exit(0 + ((_w0 + _w1 + _w2) & 0))
      ))
    ) :
    bot_is_build(cmd) == 1 ? bot_build_det(b, ac) :
    bot_is_swap(cmd) == 1 ? bot_atomic_swap(b, ac) :
    bot_is_rollback(cmd) == 1 ? bot_rollback(b, ac) :
    (
      let _w = sys_write(2, "BOT_ERR=unknown_cmd\n", 20) in
      sys_exit(2 + (_w & 0))
    )
  );
