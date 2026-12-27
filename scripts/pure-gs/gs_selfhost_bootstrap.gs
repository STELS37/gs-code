import "std/slice.gs"
import "std/arena.gs"

// Pure-GS zero-libc replacement for scripts/gs-selfhost-bootstrap.sh
// Usage: gs_selfhost_bootstrap.elf [--self-test | --dry-run]
// Delegates 2-generation 5/5 fixed-point bootstrap to zero-libc gs_driver_p3.elf.

// Migrated onto std/kit (--dep std/arena.gs: k_put_u32_le, k_get_u32_le, k_put_u64_le)

/// Iteration step copying one byte from raw pointer to buffer offset.
effect(mmap) fn copy_ptr_step(acc:int, i:int, b:int) -> int =
  let dst = k_get_u32_le(b, 0) in
  let src = k_get_u32_le(b, 4) in
  let is_cli = k_get_u32_le(b, 8) in
  let p = is_cli == 1 ? cli_argv_ptr(src) : src in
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
  let n = bslice_cstr_len(p, 4096) in
  let cn = n > max_len ? max_len : n in
  let u0 = k_put_u32_le(b, 0, dst_off) in
  let u1 = k_put_u32_le(b, 4, aidx) in
  let u2 = k_put_u32_le(b, 8, 1) in
  let r = iterate(copy_ptr_step, cn + (u0 + u1 + u2) * 0, 0, b) in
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

/// Copy string byte step.
fn put_str_to_step(acc:int, i:int, b:int) -> int =
  acc + 1 + b * 0;

/// Iteration step copying one literal byte into destination offset.
effect(mmap) fn copy_lit_step(acc:int, i:int, b:int) -> int =
  let dst = k_get_u32_le(b, 0) in
  let p = k_get_u32_le(b, 4) in
  buf_set_byte(b, dst + i, buf_byte(p, i)) + acc * 0;

/// Write literal string bytes of length slen into buffer at dst_off.
effect(mmap) fn put_lit_bytes(b:int, dst_off:int, s:int, slen:int) -> int =
  let u0 = k_put_u32_le(b, 0, dst_off) in
  let u1 = k_put_u32_le(b, 4, s) in
  let u2 = k_put_u32_le(b, 8, 0) in
  let r = iterate(copy_ptr_step, slen + (u0 + u1 + u2) * 0, 0, b) in
  let z = buf_set_byte(b, dst_off + slen, 0) in
  slen + (r + z) * 0;

// Helper to write a literal string via write_bytes using offset cursor
/// Emit single character.
fn emit_c(b:int, off:int, c:int) -> int =
  let w = buf_set_byte(b, off, c) in
  off + 1 + w * 0;

// Writes "/selfhost-pure-gs/bin/gs_driver_p3.elf\0" (38 chars)
/// Write driver path suffix.
fn write_driver_suffix(b:int, off:int) -> int =
  let o = emit_c(b, off, 47) in
  let o = emit_c(b, o, 115) in let o = emit_c(b, o, 101) in let o = emit_c(b, o, 108) in let o = emit_c(b, o, 102) in
  let o = emit_c(b, o, 104) in let o = emit_c(b, o, 111) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 116) in
  let o = emit_c(b, o, 45) in let o = emit_c(b, o, 112) in let o = emit_c(b, o, 117) in let o = emit_c(b, o, 114) in
  let o = emit_c(b, o, 101) in let o = emit_c(b, o, 45) in let o = emit_c(b, o, 103) in let o = emit_c(b, o, 115) in
  let o = emit_c(b, o, 47) in let o = emit_c(b, o, 98) in let o = emit_c(b, o, 105) in let o = emit_c(b, o, 110) in
  let o = emit_c(b, o, 47) in let o = emit_c(b, o, 103) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 95) in
  let o = emit_c(b, o, 100) in let o = emit_c(b, o, 114) in let o = emit_c(b, o, 105) in let o = emit_c(b, o, 118) in
  let o = emit_c(b, o, 101) in let o = emit_c(b, o, 114) in let o = emit_c(b, o, 95) in let o = emit_c(b, o, 112) in
  let o = emit_c(b, o, 51) in let o = emit_c(b, o, 46) in let o = emit_c(b, o, 101) in let o = emit_c(b, o, 108) in
  let o = emit_c(b, o, 102) in
  let z = buf_set_byte(b, o, 0) in
  (o - off) + z * 0;

// Writes "/selfhost-pure-gs/gen\0" (21 chars)
/// Write generator path suffix.
fn write_gen_suffix(b:int, off:int) -> int =
  let o = emit_c(b, off, 47) in
  let o = emit_c(b, o, 115) in let o = emit_c(b, o, 101) in let o = emit_c(b, o, 108) in let o = emit_c(b, o, 102) in
  let o = emit_c(b, o, 104) in let o = emit_c(b, o, 111) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 116) in
  let o = emit_c(b, o, 45) in let o = emit_c(b, o, 112) in let o = emit_c(b, o, 117) in let o = emit_c(b, o, 114) in
  let o = emit_c(b, o, 101) in let o = emit_c(b, o, 45) in let o = emit_c(b, o, 103) in let o = emit_c(b, o, 115) in
  let o = emit_c(b, o, 47) in let o = emit_c(b, o, 103) in let o = emit_c(b, o, 101) in let o = emit_c(b, o, 110) in
  let z = buf_set_byte(b, o, 0) in
  (o - off) + z * 0;

// Writes "--bootstrap\0" (11 chars)
/// Write --bootstrap flag.
fn write_bootstrap_flag(b:int, off:int) -> int =
  let o = emit_c(b, off, 45) in let o = emit_c(b, o, 45) in
  let o = emit_c(b, o, 98) in let o = emit_c(b, o, 111) in let o = emit_c(b, o, 111) in let o = emit_c(b, o, 116) in
  let o = emit_c(b, o, 115) in let o = emit_c(b, o, 116) in let o = emit_c(b, o, 114) in let o = emit_c(b, o, 97) in
  let o = emit_c(b, o, 112) in
  let z = buf_set_byte(b, o, 0) in
  (o - off) + z * 0;

// Writes "GS_SELFHOST_SEED_DIR=" (21 chars)
/// Write seed env key.
fn write_env_key_seed(b:int, off:int) -> int =
  let o = emit_c(b, off, 71) in let o = emit_c(b, o, 83) in let o = emit_c(b, o, 95) in
  let o = emit_c(b, o, 83) in let o = emit_c(b, o, 69) in let o = emit_c(b, o, 76) in let o = emit_c(b, o, 70) in
  let o = emit_c(b, o, 72) in let o = emit_c(b, o, 79) in let o = emit_c(b, o, 83) in let o = emit_c(b, o, 84) in
  let o = emit_c(b, o, 95) in let o = emit_c(b, o, 83) in let o = emit_c(b, o, 69) in let o = emit_c(b, o, 69) in
  let o = emit_c(b, o, 68) in let o = emit_c(b, o, 95) in let o = emit_c(b, o, 68) in let o = emit_c(b, o, 73) in
  let o = emit_c(b, o, 82) in let o = emit_c(b, o, 61) in
  o - off;

// Writes "/scripts/pure-gs/gs_selfhost_bootstrap.elf" (42 chars)
/// Write scripts path suffix.
fn write_suf_scripts(b:int, off:int) -> int =
  let o = emit_c(b, off, 47) in
  let o = emit_c(b, o, 115) in let o = emit_c(b, o, 99) in let o = emit_c(b, o, 114) in let o = emit_c(b, o, 105) in
  let o = emit_c(b, o, 112) in let o = emit_c(b, o, 116) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 47) in
  let o = emit_c(b, o, 112) in let o = emit_c(b, o, 117) in let o = emit_c(b, o, 114) in let o = emit_c(b, o, 101) in
  let o = emit_c(b, o, 45) in let o = emit_c(b, o, 103) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 47) in
  let o = emit_c(b, o, 103) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 95) in let o = emit_c(b, o, 115) in
  let o = emit_c(b, o, 101) in let o = emit_c(b, o, 108) in let o = emit_c(b, o, 102) in let o = emit_c(b, o, 104) in
  let o = emit_c(b, o, 111) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 116) in let o = emit_c(b, o, 95) in
  let o = emit_c(b, o, 98) in let o = emit_c(b, o, 111) in let o = emit_c(b, o, 111) in let o = emit_c(b, o, 116) in
  let o = emit_c(b, o, 115) in let o = emit_c(b, o, 116) in let o = emit_c(b, o, 114) in let o = emit_c(b, o, 97) in
  let o = emit_c(b, o, 112) in let o = emit_c(b, o, 46) in let o = emit_c(b, o, 101) in let o = emit_c(b, o, 108) in
  let o = emit_c(b, o, 102) in
  o - off;

// Writes "/.gs-cache/cas/gs_selfhost_bootstrap.elf" (40 chars)
/// Write CAS path suffix.
fn write_suf_cas(b:int, off:int) -> int =
  let o = emit_c(b, off, 47) in let o = emit_c(b, o, 46) in
  let o = emit_c(b, o, 103) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 45) in let o = emit_c(b, o, 99) in
  let o = emit_c(b, o, 97) in let o = emit_c(b, o, 99) in let o = emit_c(b, o, 104) in let o = emit_c(b, o, 101) in
  let o = emit_c(b, o, 47) in let o = emit_c(b, o, 99) in let o = emit_c(b, o, 97) in let o = emit_c(b, o, 115) in
  let o = emit_c(b, o, 47) in let o = emit_c(b, o, 103) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 95) in
  let o = emit_c(b, o, 115) in let o = emit_c(b, o, 101) in let o = emit_c(b, o, 108) in let o = emit_c(b, o, 102) in
  let o = emit_c(b, o, 104) in let o = emit_c(b, o, 111) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 116) in
  let o = emit_c(b, o, 95) in let o = emit_c(b, o, 98) in let o = emit_c(b, o, 111) in let o = emit_c(b, o, 111) in
  let o = emit_c(b, o, 116) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 116) in let o = emit_c(b, o, 114) in
  let o = emit_c(b, o, 97) in let o = emit_c(b, o, 112) in let o = emit_c(b, o, 46) in let o = emit_c(b, o, 101) in
  let o = emit_c(b, o, 108) in let o = emit_c(b, o, 102) in
  o - off;

// Derive repo root into b+256 (returns root length)
/// Derive repository root directory path from argv[0] prefix.
effect(mmap) fn derive_root(b:int, arg0_off:int, a0len:int) -> int =
  let l1 = write_suf_scripts(b, 81920) in
  let l2 = write_suf_cas(b, 82000) in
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

// Scan /proc/self/environ buffer at 16384 (len in k_get_u32_le(b, 12)) for key at 82100 (klen in k_get_u32_le(b, 16))
/// Iteration step locating target environment variable key in buffer.
effect(mmap) fn find_env_step(acc:int, k:int, b:int) -> int =
  let found = acc / 1048576 in
  let pos = acc % 1048576 in
  found == 1 ? acc :
  let elen = k_get_u32_le(b, 12) in
  let klen = k_get_u32_le(b, 16) in
  pos >= elen ? (2097152 + pos) :
  let ok_fit = (pos + klen <= elen) ? 1 : 0 in
  let matched = (ok_fit == 1 && buf_eq_slice(b, 16384 + pos, 82100, klen) == 1) ? 1 : 0 in
  matched == 1 ? (1048576 + pos + klen) :
  // advance to next NUL
  let next_pos = pos + 1 in
  buf_byte(b, 16384 + pos) == 0 ? next_pos : (
    // scan forward while non-zero handled by next iterations? No, we need entry boundary!
    // Use bit 22 (4194304) as "skipping to NUL" flag
    let skipping = acc / 4194304 in
    skipping == 1 ? (buf_byte(b, 16384 + pos) == 0 ? next_pos : (4194304 + next_pos)) : (4194304 + next_pos)
  );

/// Iteration step scanning one NUL-terminated env entry line.
effect(mmap) fn scan_env_entry_step(acc:int, k:int, b:int) -> int =
  // state: 0=at_start, 1=found, 2=skipping_entry, 3=done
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
        let vlen = bslice_cstr_len(b + 16384 + vpos, 4096) in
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
  let l = put_str_to_step(0, 0, 0) in
  (n == llen && buf_eq_slice(b, 82200, lit, llen) == 1) ? 1 : (0 + l * 0);

// Writes "--self-test" (11 chars)
/// Write --selftest literal.
fn write_lit_selftest(b:int, off:int) -> int =
  let o = emit_c(b, off, 45) in let o = emit_c(b, o, 45) in
  let o = emit_c(b, o, 115) in let o = emit_c(b, o, 101) in let o = emit_c(b, o, 108) in let o = emit_c(b, o, 102) in
  let o = emit_c(b, o, 45) in let o = emit_c(b, o, 116) in let o = emit_c(b, o, 101) in let o = emit_c(b, o, 115) in
  let o = emit_c(b, o, 116) in
  o - off;

// Writes "--dry-run" (9 chars)
/// Write --dry-run literal.
fn write_lit_dryrun(b:int, off:int) -> int =
  let o = emit_c(b, off, 45) in let o = emit_c(b, o, 45) in
  let o = emit_c(b, o, 100) in let o = emit_c(b, o, 114) in let o = emit_c(b, o, 121) in
  let o = emit_c(b, o, 45) in let o = emit_c(b, o, 114) in let o = emit_c(b, o, 117) in let o = emit_c(b, o, 110) in
  o - off;

/// Run self-test validating bootstrap path resolution and helpers.
effect(write, exit_group, mmap) fn do_selftest(b:int) -> int =
  // Test deriving root from "/srv/repo/scripts/pure-gs/gs_selfhost_bootstrap.elf"
  let o = emit_c(b, 6000, 47) in let o = emit_c(b, o, 115) in let o = emit_c(b, o, 114) in let o = emit_c(b, o, 118) in
  let o = emit_c(b, o, 47) in let o = emit_c(b, o, 114) in let o = emit_c(b, o, 101) in let o = emit_c(b, o, 112) in
  let o = emit_c(b, o, 111) in
  let slen = write_suf_scripts(b, o) in
  let rlen = derive_root(b, 6000, (o - 6000) + slen) in
  let ok1 = (rlen == 9 && buf_byte(b, 256) == 47 && buf_byte(b, 264) == 111) ? 1 : 0 in
  // Test CAS suffix strip
  let o2 = emit_c(b, 6200, 47) in let o2 = emit_c(b, o2, 120) in
  let clen = write_suf_cas(b, o2) in
  let rlen2 = derive_root(b, 6200, (o2 - 6200) + clen) in
  let ok2 = (rlen2 == 2 && buf_byte(b, 256) == 47 && buf_byte(b, 257) == 120) ? 1 : 0 in
  // Test fallback "."
  let rlen3 = derive_root(b, 6200, 2) in
  let ok3 = (rlen3 == 1 && buf_byte(b, 256) == 46) ? 1 : 0 in
  let ok = (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0 in
  let w = ok == 1 ? sys_write(1, "GS_SELFHOST_BOOTSTRAP_SELFTEST=PASS\n", 36) : sys_write(2, "GS_SELFHOST_BOOTSTRAP_SELFTEST=FAIL\n", 36) in
  sys_exit((ok == 1 && w >= 0) ? 0 : 1);

effect(mmap, openat, read, write, close, execve, exit_group)
/// Run self-host bootstrap CLI.
fn main(x:int) -> int =
  let b = sys_mmap_rw(131072) in
  let ac = cli_argc() in
  let is_st = ac >= 2 ? (
    let l1 = write_lit_selftest(b, 82300) in
    arg1_is(b, 82300, l1)
  ) : 0 in
  is_st == 1 ? do_selftest(b) : (
    let is_dr = ac >= 2 ? (
      let l2 = write_lit_dryrun(b, 82340) in
      arg1_is(b, 82340, l2)
    ) : 0 in
    let a0len = copy_cli_to(b, 6000, 0, 1000) in
    let rlen = derive_root(b, 6000, a0len) in
    // Build driver = <root>/selfhost-pure-gs/bin/gs_driver_p3.elf
    let cp1 = copy_bytes(b, 1280, 256, rlen) in
    let dl1 = write_driver_suffix(b, 1280 + rlen) in
    let dlen = rlen + dl1 + cp1 * 0 in
    // Build seed_dir from GS_SELFHOST_SEED_DIR or <root>/selfhost-pure-gs/gen
    let kl = write_env_key_seed(b, 82100) in
    let env_seed_len = load_env_value(b, kl, 2304, 1000) in
    let slen = env_seed_len > 0 ? env_seed_len : (
      let cp2 = copy_bytes(b, 2304, 256, rlen) in
      let gl = write_gen_suffix(b, 2304 + rlen) in
      rlen + gl + cp2 * 0
    ) in
    is_dr == 1 ? (
      let w0 = sys_write(1, b + 1280, dlen) in
      let w1 = sys_write(1, " --bootstrap ", 13) in
      let w2 = sys_write(1, b + 2304, slen) in
      let w3 = sys_write(1, "\n", 1) in
      sys_exit((w0 >= 0 && w1 >= 0 && w2 >= 0 && w3 >= 0) ? 0 : 1)
    ) : (
      let fl = write_bootstrap_flag(b, 5632) in
      let u0 = k_put_u64_le(b, 4352, b + 1280) in
      let u1 = k_put_u64_le(b, 4360, b + 5632) in
      let u2 = k_put_u64_le(b, 4368, b + 2304) in
      let u3 = k_put_u64_le(b, 4376, 0) in
      let e0 = k_put_u64_le(b, 5376, 0) in
      let ex = sys_execve(b + 1280 + (fl + u0 + u1 + u2 + u3 + e0 + x) * 0, b + 4352, b + 5376) in
      let we = sys_write(2, "ERR: execve gs_driver_p3.elf failed\n", 36) in
      sys_exit((ex < 0 && we >= 0) ? 127 : 127)
    )
  );
