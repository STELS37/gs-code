import "std/slice.gs"
import "std/arena.gs"

// Pure-GS zero-libc replacement for scripts/build-pure-gs.sh
// Usage: gs_build_pure_gs.elf <input.gs> <output.elf> [extra gs_launcher_p2 flags...]
//        gs_build_pure_gs.elf --self-test | --dry-run [args...]

// Migrated onto std/kit (--dep std/arena.gs: k_put_u32_le, k_get_u32_le, k_put_u64_le)

/// Return length of a NUL-terminated C string.
effect(mmap) fn cstr_len(p:int) -> int =
  let r = bslice_find_u8(p, 0, 4096, 0) in
  r < 0 ? 4096 : r;

/// Iteration step copying one byte from raw pointer to buffer offset.
effect(mmap) fn copy_ptr_step(acc:int, i:int, b:int) -> int =
  let dst = k_get_u32_le(b, 0) in
  let aidx = k_get_u32_le(b, 4) in
  let p = cli_argv_ptr(aidx) in
  buf_set_byte(b, dst + i, buf_byte(p, i)) + acc * 0;

/// Iteration step copying one byte between offsets inside buffer.
effect(mmap) fn copy_from_buf_step(acc:int, i:int, b:int) -> int =
  let dst = k_get_u32_le(b, 0) in
  let src = k_get_u32_le(b, 4) in
  buf_set_byte(b, dst + i, buf_byte(b, src + i)) + acc * 0;

/// Copy len bytes from src_off to dst_off within scratch buffer.
effect(mmap) fn copy_bytes(b:int, dst_off:int, src_off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = k_put_u32_le(b, 0, dst_off) in
  let u1 = k_put_u32_le(b, 4, src_off) in
  iterate(copy_from_buf_step, len + (u0 + u1) * 0, 0, b);

/// Copy CLI argument aidx into buffer offset up to max_len bytes.
effect(mmap) fn copy_cli_to(b:int, dst_off:int, aidx:int, max_len:int) -> int =
  let p = cli_argv_ptr(aidx) in
  let n = cstr_len(p) in
  let cn = n > max_len ? max_len : n in
  let u0 = k_put_u32_le(b, 0, dst_off) in
  let u1 = k_put_u32_le(b, 4, aidx) in
  let r = iterate(copy_ptr_step, cn + (u0 + u1) * 0, 0, b) in
  let z = buf_set_byte(b, dst_off + cn, 0) in
  cn + (r + z) * 0;

/// Iteration step comparing one byte pair across two buffer slices.
effect(mmap) fn cmp_buf_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let o1 = k_get_u32_le(b, 0) in
  let o2 = k_get_u32_le(b, 4) in
  buf_byte(b, o1 + i) == buf_byte(b, o2 + i) ? 1 : 0;

/// Return 1 if len bytes at offsets o1 and o2 match exactly.
effect(mmap) fn buf_eq_slice(b:int, o1:int, o2:int, len:int) -> int =
  len <= 0 ? 1 :
  let u0 = k_put_u32_le(b, 0, o1) in
  let u1 = k_put_u32_le(b, 4, o2) in
  iterate(cmp_buf_step, len + (u0 + u1) * 0, 1, b);

/// Emit single character to output.
fn w23_gs_build_pure_gs_6039ab_emit_c(b:int, off:int, c:int) -> int =
  let w = buf_set_byte(b, off, c) in
  off + 1 + w * 0;

// "/selfhost-pure-gs/bin/gs_env_exec.elf\0"
/// Write exec env key suffix.
fn write_env_exec_suffix(b:int, off:int) -> int =
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, off, 47) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 102) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 104) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 111) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 116) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 112) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 117) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 47) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 98) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 105) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 110) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 47) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 110) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 118) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 120) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 99) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 46) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 102) in
  let z = buf_set_byte(b, o, 0) in
  (o - off) + z * 0;

// "/selfhost-pure-gs/bin/gs_launcher_p2.elf\0"
/// Write launcher path suffix.
fn write_launcher_suffix(b:int, off:int) -> int =
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, off, 47) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 102) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 104) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 111) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 116) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 112) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 117) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 47) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 98) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 105) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 110) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 47) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 97) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 117) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 110) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 99) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 104) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 112) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 50) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 46) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 102) in
  let z = buf_set_byte(b, o, 0) in
  (o - off) + z * 0;

// "/selfhost-pure-gs/gen\0"
/// Write generator path suffix.
fn w23_gs_build_pure_gs_6039ab_write_gen_suffix(b:int, off:int) -> int =
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, off, 47) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 102) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 104) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 111) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 116) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 112) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 117) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 47) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 110) in
  let z = buf_set_byte(b, o, 0) in
  (o - off) + z * 0;

// "GS_SELFHOST_GEN_DIR=" (20 chars)
/// Write generator env key.
fn write_env_key_gen(b:int, off:int) -> int =
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, off, 71) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 83) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 83) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 69) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 76) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 70) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 72) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 79) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 83) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 84) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 71) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 69) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 78) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 68) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 73) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 82) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 61) in
  o - off;

// "GS_LAUNCHER=" (12 chars)
/// Write launcher env key.
fn write_env_key_launcher(b:int, off:int) -> int =
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, off, 71) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 83) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 76) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 65) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 85) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 78) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 67) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 72) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 69) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 82) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 61) in
  o - off;

// "/scripts/pure-gs/gs_build_pure_gs.elf" (37 chars)
/// Write scripts path suffix.
fn w23_gs_build_pure_gs_6039ab_write_suf_scripts(b:int, off:int) -> int =
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, off, 47) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 99) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 105) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 112) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 116) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 47) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 112) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 117) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 47) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 98) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 117) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 105) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 100) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 112) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 117) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 46) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 102) in
  o - off;

// "/.gs-cache/cas/gs_build_pure_gs.elf" (35 chars)
/// Write CAS path suffix.
fn w23_gs_build_pure_gs_6039ab_write_suf_cas(b:int, off:int) -> int =
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, off, 47) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 46) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 99) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 97) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 99) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 104) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 47) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 99) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 97) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 47) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 98) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 117) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 105) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 100) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 112) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 117) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 95) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 103) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 46) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 102) in
  o - off;

/// Write --selftest literal.
fn w23_gs_build_pure_gs_6039ab_write_lit_selftest(b:int, off:int) -> int =
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, off, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 108) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 102) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 116) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 115) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 116) in
  o - off;

/// Write --dry-run literal.
fn w23_gs_build_pure_gs_6039ab_write_lit_dryrun(b:int, off:int) -> int =
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, off, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 100) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 121) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 45) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 117) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 110) in
  o - off;

/// Derive repository root directory path from argv[0] prefix.
effect(mmap) fn derive_root(b:int, arg0_off:int, a0len:int) -> int =
  let l1 = w23_gs_build_pure_gs_6039ab_write_suf_scripts(b, 81920) in
  let l2 = w23_gs_build_pure_gs_6039ab_write_suf_cas(b, 82000) in
  let m1 = (a0len >= l1 && buf_eq_slice(b, arg0_off + a0len - l1, 81920, l1) == 1) ? 1 : 0 in
  let m2 = (m1 == 0 && a0len >= l2 && buf_eq_slice(b, arg0_off + a0len - l2, 82000, l2) == 1) ? 1 : 0 in
  m1 == 1 ? (
    let rlen = a0len - l1 in
    rlen <= 0 ? (let w0 = buf_set_byte(b, 256, 47) in let w1 = buf_set_byte(b, 257, 0) in 1 + (w0 + w1) * 0) :
    (let cp = copy_bytes(b, 256, arg0_off, rlen) in let w1 = buf_set_byte(b, 256 + rlen, 0) in rlen + (cp + w1) * 0)
  ) :
  m2 == 1 ? (
    let rlen = a0len - l2 in
    rlen <= 0 ? (let w0 = buf_set_byte(b, 256, 47) in let w1 = buf_set_byte(b, 257, 0) in 1 + (w0 + w1) * 0) :
    (let cp = copy_bytes(b, 256, arg0_off, rlen) in let w1 = buf_set_byte(b, 256 + rlen, 0) in rlen + (cp + w1) * 0)
  ) : (
    let w0 = buf_set_byte(b, 256, 46) in
    let w1 = buf_set_byte(b, 257, 0) in
    1 + (w0 + w1) * 0
  );

/// Iteration step scanning one NUL-terminated env entry line.
effect(mmap) fn scan_env_entry_step(acc:int, k:int, b:int) -> int =
  let st = acc / 1048576 in
  let pos = acc % 1048576 in
  (st == 1 || st == 3) ? acc :
  let elen = k_get_u32_le(b, 12) in
  let klen = k_get_u32_le(b, 16) in
  pos >= elen ? (3145728 + pos) :
  st == 2 ? (
    buf_byte(b, 16384 + pos) == 0 ? (pos + 1) : (2097152 + pos + 1)
  ) : (
    let ok_fit = (pos + klen <= elen) ? 1 : 0 in
    let matched = (ok_fit == 1 && buf_eq_slice(b, 16384 + pos, 82100, klen) == 1) ? 1 : 0 in
    matched == 1 ? (1048576 + pos + klen) :
    buf_byte(b, 16384 + pos) == 0 ? (pos + 1) : (2097152 + pos + 1)
  );

/// Read /proc/self/environ and copy value for key into buffer.
effect(openat, read, close, mmap) fn load_env_value(b:int, klen:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(131072 - 100, "/proc/self/environ\0", 0, 0) in
  fd < 0 ? 0 : (
    let n = sys_read(fd, b + 16384, 65000) in
    let cl = sys_close(fd) in
    n <= 0 ? (0 + cl * 0) : (
      let u0 = k_put_u32_le(b, 12, n) in
      let u1 = k_put_u32_le(b, 16, klen) in
      let r = iterate(scan_env_entry_step, n + 1 + (u0 + u1 + cl) * 0, 0, b) in
      let st = r / 1048576 in
      let vpos = r % 1048576 in
      st != 1 ? 0 : (
        let vlen = cstr_len(b + 16384 + vpos) in
        vlen <= 0 ? 0 : (
          let cn = vlen > max_len ? max_len : vlen in
          let cp = copy_bytes(b, dst_off, 16384 + vpos, cn) in
          let z = buf_set_byte(b, dst_off + cn, 0) in
          cn + (cp + z) * 0
        )
      )
    )
  );

/// Return 1 if first CLI argument matches the given literal string.
effect(mmap) fn arg1_is(b:int, lit:int, llen:int) -> int =
  let n = copy_cli_to(b, 82200, 1, 64) in
  (n == llen && buf_eq_slice(b, 82200, lit, llen) == 1) ? 1 : 0;

/// Iteration step packing forwarded CLI argument pointers.
effect(mmap) fn pack_fwd_step(acc:int, i:int, b:int) -> int =
  let base_idx = k_get_u32_le(b, 20) in
  let p = cli_argv_ptr(base_idx + i) in
  let w = k_put_u64_le(b, 4352 + (4 + i) * 8, p) in
  acc + 1 + w * 0;

/// Run self-test validating build wrapper path and arg helpers.
effect(write, exit_group, mmap) fn do_selftest(b:int) -> int =
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, 6000, 47) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 114) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 101) in
  let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 112) in let o = w23_gs_build_pure_gs_6039ab_emit_c(b, o, 111) in
  let slen = w23_gs_build_pure_gs_6039ab_write_suf_scripts(b, o) in
  let rlen = derive_root(b, 6000, (o - 6000) + slen) in
  let ok1 = (rlen == 5 && buf_byte(b, 256) == 47 && buf_byte(b, 260) == 111) ? 1 : 0 in
  let o2 = w23_gs_build_pure_gs_6039ab_emit_c(b, 6200, 47) in let o2 = w23_gs_build_pure_gs_6039ab_emit_c(b, o2, 122) in
  let clen = w23_gs_build_pure_gs_6039ab_write_suf_cas(b, o2) in
  let rlen2 = derive_root(b, 6200, (o2 - 6200) + clen) in
  let ok2 = (rlen2 == 2 && buf_byte(b, 256) == 47 && buf_byte(b, 257) == 122) ? 1 : 0 in
  let rlen3 = derive_root(b, 6200, 2) in
  let ok3 = (rlen3 == 1 && buf_byte(b, 256) == 46) ? 1 : 0 in
  let ok = (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0 in
  let w = ok == 1 ? sys_write(1, "GS_BUILD_PURE_GS_SELFTEST=PASS\n", 31) : sys_write(2, "GS_BUILD_PURE_GS_SELFTEST=FAIL\n", 31) in
  sys_exit((ok == 1 && w >= 0) ? 0 : 1);

effect(write, exit_group)
/// Print usage text and exit.
fn print_usage_exit(b:int, a0len:int) -> int =
  let w0 = sys_write(2, "Usage: ", 7) in
  let w1 = sys_write(2, b + 6000, a0len) in
  let w2 = sys_write(2, " <input.gs> <output.elf> [extra gs_launcher_p2 flags...]\n", 57) in
  sys_exit((w0 >= 0 && w1 >= 0 && w2 >= 0) ? 2 : 2);

effect(mmap, openat, read, write, close, execve, exit_group)
/// Run pure-GS build orchestrator CLI.
fn main(x:int) -> int =
  let b = sys_mmap_rw(131072) in
  let ac = cli_argc() in
  let a0len = copy_cli_to(b, 6000, 0, 1000) in
  let is_st = ac >= 2 ? (
    let l1 = w23_gs_build_pure_gs_6039ab_write_lit_selftest(b, 82300) in
    arg1_is(b, 82300, l1)
  ) : 0 in
  is_st == 1 ? do_selftest(b) : (
    let is_dr = ac >= 2 ? (
      let l2 = w23_gs_build_pure_gs_6039ab_write_lit_dryrun(b, 82340) in
      arg1_is(b, 82340, l2)
    ) : 0 in
    (is_dr == 0 && ac < 3) ? print_usage_exit(b, a0len) : (
      let rlen = derive_root(b, 6000, a0len) in
      // env_exec = <root>/selfhost-pure-gs/bin/gs_env_exec.elf
      let cp0 = copy_bytes(b, 1280, 256, rlen) in
      let eel = write_env_exec_suffix(b, 1280 + rlen) in
      let env_exec_len = rlen + eel + cp0 * 0 in
      // gen_dir = $GS_SELFHOST_GEN_DIR or <root>/selfhost-pure-gs/gen
      let kg = write_env_key_gen(b, 82100) in
      let eg_len = load_env_value(b, kg, 2304, 1000) in
      let glen = eg_len > 0 ? eg_len : (
        let cp1 = copy_bytes(b, 2304, 256, rlen) in
        let gl = w23_gs_build_pure_gs_6039ab_write_gen_suffix(b, 2304 + rlen) in
        rlen + gl + cp1 * 0
      ) in
      // env_kv = "GS_SELFHOST_GEN_DIR=<gen_dir>\0" at 5632
      let kgl = write_env_key_gen(b, 5632) in
      let cp2 = copy_bytes(b, 5632 + kgl, 2304, glen) in
      let z2 = buf_set_byte(b, 5632 + kgl + glen, 0) in
      let kv_len = kgl + glen + (cp2 + z2) * 0 in
      // launcher = $GS_LAUNCHER or <root>/selfhost-pure-gs/bin/gs_launcher_p2.elf
      let kl = write_env_key_launcher(b, 82100) in
      let el_len = load_env_value(b, kl, 3328, 1000) in
      let llen = el_len > 0 ? el_len : (
        let cp3 = copy_bytes(b, 3328, 256, rlen) in
        let ll = write_launcher_suffix(b, 3328 + rlen) in
        rlen + ll + cp3 * 0
      ) in
      is_dr == 1 ? (
        let w0 = sys_write(1, b + 1280, env_exec_len) in
        let w1 = sys_write(1, " -e ", 4) in
        let w2 = sys_write(1, b + 5632, kv_len) in
        let w3 = sys_write(1, " ", 1) in
        let w4 = sys_write(1, b + 3328, llen) in
        let w5 = sys_write(1, "\n", 1) in
        sys_exit((w0 >= 0 && w1 >= 0 && w2 >= 0 && w3 >= 0 && w4 >= 0 && w5 >= 0) ? 0 : 1)
      ) : (
        // "-e\0" at 5600
        let ef0 = buf_set_byte(b, 5600, 45) in
        let ef1 = buf_set_byte(b, 5601, 101) in
        let ef2 = buf_set_byte(b, 5602, 0) in
        let u0 = k_put_u64_le(b, 4352, b + 1280) in
        let u1 = k_put_u64_le(b, 4360, b + 5600) in
        let u2 = k_put_u64_le(b, 4368, b + 5632) in
        let u3 = k_put_u64_le(b, 4376, b + 3328) in
        let fwd_n = ac - 1 in
        let fwd_cap = fwd_n > 60 ? 60 : fwd_n in
        let ub = k_put_u32_le(b, 20, 1) in
        let pk = iterate(pack_fwd_step, fwd_cap + (ub + ef0 + ef1 + ef2) * 0, 0, b) in
        let un = k_put_u64_le(b, 4352 + (4 + fwd_cap) * 8, 0) in
        let e0 = k_put_u64_le(b, 5376, 0) in
        let ex = sys_execve(b + 1280 + (u0 + u1 + u2 + u3 + pk + un + e0 + x) * 0, b + 4352, b + 5376) in
        let we = sys_write(2, "ERR: execve gs_env_exec.elf failed\n", 35) in
        sys_exit((ex < 0 && we >= 0) ? 127 : 127)
      )
    )
  );
