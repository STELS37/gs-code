/// Pure-GS zero-libc release manifest generator CLI.
/// Emits a canonical 7-key release manifest compatible with gs_release_verify.
/// Usage: gen <version> <elf_count> <sha256_64hex>
/// Exit: 0 = emitted manifest to stdout, 1 = fail-closed (empty stdout).
/// Arena layout (64 KiB mmap):
///   0..127      : argv[1] version (NUL-terminated, max 64 B)
///   256..319    : argv[2] elf_count (NUL-terminated, max 10 B)
///   320..447    : argv[3] sha256 (NUL-terminated, exactly 64 lowercase hex)
///   1024..1407  : 8-byte aligned scratch state slots
///   4096..8191  : formatted stdout buffer (zero .rodata)

/// Read one byte at arena offset off via u64 load + mask.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte at arena offset off via read-modify-write u64, returning b.
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let w = buf_u64(b, off) in
  let _s = buf_set_u64(b, off, (w & (0 - 256)) | (val & 255)) in
  b;

/// Copy one byte of argv[slot 1032] into arena[slot 1024 + i], recording len in slot 1048.
effect(mmap) fn copy_argv_step(b: int, i: int) -> int =
  buf_u64(b, 1040) != 0 ? b :
  (let idx = buf_u64(b, 1032) in
   let dst = buf_u64(b, 1024) in
   let ch = cli_argv_byte(idx, i) in
   ch <= 0 ?
     (let _w = wr_u8(b, dst + i, 0) in
      let _l = buf_set_u64(b, 1048, i) in
      let _d = buf_set_u64(b, 1040, 1) in
      b) :
     wr_u8(b, dst + i, ch));

/// Copy NUL-terminated CLI argument idx into arena[dst .. dst+maxn], storing length in slot 1048.
effect(mmap) fn copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _p0 = buf_set_u64(b, 1024, dst) in
  let _p1 = buf_set_u64(b, 1032, idx) in
  let _p2 = buf_set_u64(b, 1040, 0) in
  let _p3 = buf_set_u64(b, 1048, maxn) in
  iterate(copy_argv_step, maxn, b);

/// Check byte ch is safe version char [A-Za-z0-9._-].
fn is_ver_ch(ch: int) -> int =
  ((ch >= 48) && (ch <= 57)) ? 1 :
  ((ch >= 65) && (ch <= 90)) ? 1 :
  ((ch >= 97) && (ch <= 122)) ? 1 :
  (ch == 46 || ch == 95 || ch == 45) ? 1 : 0;

/// Check byte ch is lowercase hex [0-9a-f].
fn is_lhex(ch: int) -> int =
  ((ch >= 48) && (ch <= 57)) ? 1 :
  ((ch >= 97) && (ch <= 102)) ? 1 : 0;

/// Validate all version bytes in [0, vlen); set slot 1064=1 on invalid char.
effect(mmap) fn ver_chk_step(b: int, i: int) -> int =
  let ch = rd_u8(b, i) in
  is_ver_ch(ch) == 1 ? b :
  (let _f = buf_set_u64(b, 1064, 1) in b);

/// Check argv[1] version is non-empty, <= 64 B, and safe charset only.
effect(mmap) fn check_version(b: int, vlen: int) -> int =
  (vlen <= 0 || vlen > 64) ? 1 :
  (let _f = buf_set_u64(b, 1064, 0) in
   let bc = iterate(ver_chk_step, vlen, b) in
   buf_u64(bc, 1064));

/// Validate all elf_count bytes in [256, 256+elen) are decimal digits; accumulate in slot 1072.
effect(mmap) fn ecnt_chk_step(b: int, i: int) -> int =
  let ch = rd_u8(b, 256 + i) in
  (ch < 48 || ch > 57) ?
    (let _e = buf_set_u64(b, 1080, 1) in b) :
    (let _a = buf_set_u64(b, 1072, buf_u64(b, 1072) * 10 + (ch - 48)) in b);

/// Check argv[2] elf_count is non-empty decimal integer >= 1.
effect(mmap) fn check_elf_count(b: int, elen: int) -> int =
  (elen <= 0 || elen > 10) ? 1 :
  (let _a = buf_set_u64(b, 1072, 0) in
   let _e = buf_set_u64(b, 1080, 0) in
   let bc = iterate(ecnt_chk_step, elen, b) in
   (buf_u64(bc, 1080) != 0 || buf_u64(bc, 1072) < 1) ? 1 : 0);

/// Validate all 64 bytes of argv[3] at offset 320 are lowercase hex.
effect(mmap) fn hex_chk_step(b: int, i: int) -> int =
  is_lhex(rd_u8(b, 320 + i)) == 1 ? b :
  (let _e = buf_set_u64(b, 1088, 1) in b);

/// Check argv[3] sha256 is exactly 64 lowercase hex digits.
effect(mmap) fn check_sha256(b: int, hlen: int) -> int =
  hlen != 64 ? 1 :
  (let _e = buf_set_u64(b, 1088, 0) in
   let bc = iterate(hex_chk_step, 64, b) in
   buf_u64(bc, 1088));

/// Append one byte to stdout buffer (arena[4096]) using cursor at slot 1104.
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let p = buf_u64(b, 1104) in
  let _w = wr_u8(b, 4096 + p, ch) in
  let _u = buf_set_u64(b, 1104, p + 1) in
  b;

/// Copy slice byte arena[slot 1112 + i] to stdout buffer.
effect(mmap) fn copy_out_step(b: int, i: int) -> int =
  out_ch(b, rd_u8(b, buf_u64(b, 1112) + i));

/// Append arena[off .. off+slen) to stdout buffer.
effect(mmap) fn out_slice(b: int, off: int, slen: int) -> int =
  let _s = buf_set_u64(b, 1112, off) in
  iterate(copy_out_step, slen, b);

/// Emit "version=" prefix (8 B).
effect(mmap) fn emit_k_version(b: int) -> int =
  out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 118), 101), 114), 115), 105), 111), 110), 61);

/// Emit "\nelf_count=" prefix (11 B).
effect(mmap) fn emit_k_elf_count(b: int) -> int =
  let b1 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 10), 101), 108), 102), 95), 99) in
  out_ch(out_ch(out_ch(out_ch(out_ch(b1, 111), 117), 110), 116), 61);

/// Emit "\ntar_det=1\n" (11 B).
effect(mmap) fn emit_k_tar_det(b: int) -> int =
  let b1 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 10), 116), 97), 114), 95), 100) in
  out_ch(out_ch(out_ch(out_ch(out_ch(b1, 101), 116), 61), 49), 10);

/// Emit "python_calls=0\n" (15 B).
effect(mmap) fn emit_k_py(b: int) -> int =
  let b1 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 112), 121), 116), 104), 111), 110), 95), 99) in
  out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 97), 108), 108), 115), 61), 48), 10);

/// Emit "internal_leaks=0\n" (17 B).
effect(mmap) fn emit_k_leaks(b: int) -> int =
  let b1 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 105), 110), 116), 101), 114), 110), 97), 108), 95) in
  out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 108), 101), 97), 107), 115), 61), 48), 10);

/// Emit "post_uninstall_files=0\n" (23 B).
effect(mmap) fn emit_k_post(b: int) -> int =
  let b1 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 112), 111), 115), 116), 95), 117), 110), 105) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b1, 110), 115), 116), 97), 108), 108), 95), 102) in
  out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b2, 105), 108), 101), 115), 61), 48), 10);

/// Emit "sha256=" prefix (7 B).
effect(mmap) fn emit_k_sha(b: int) -> int =
  out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 115), 104), 97), 50), 53), 54), 61);

/// Format and write complete canonical manifest to stdout (fd 1).
effect(mmap, write) fn emit_manifest(b: int, vlen: int, elen: int) -> int =
  let _z = buf_set_u64(b, 1104, 0) in
  let b1 = out_slice(emit_k_version(b), 0, vlen) in
  let b2 = out_slice(emit_k_elf_count(b1), 256, elen) in
  let b3 = emit_k_post(emit_k_leaks(emit_k_py(emit_k_tar_det(b2)))) in
  let b4 = out_ch(out_slice(emit_k_sha(b3), 320, 64), 10) in
  let n = buf_u64(b4, 1104) in
  let _w = sys_write(1, b4 + 4096, n) in
  0;

/// Entrypoint: validate 3 CLI arguments and emit canonical release manifest.
effect(mmap, write) fn main() -> int =
  let argc = cli_argc() in
  argc != 4 ? 1 :
  (let b0 = sys_mmap_rw(65536) in
   let b1 = copy_argv_z(b0, 1, 0, 65) in
   let vlen = buf_u64(b1, 1048) in
   check_version(b1, vlen) != 0 ? 1 :
   (let b2 = copy_argv_z(b1, 2, 256, 12) in
    let elen = buf_u64(b2, 1048) in
    check_elf_count(b2, elen) != 0 ? 1 :
    (let b3 = copy_argv_z(b2, 3, 320, 66) in
     let hlen = buf_u64(b3, 1048) in
     check_sha256(b3, hlen) != 0 ? 1 :
     emit_manifest(b3, vlen, elen))));
