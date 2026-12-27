import "std/slice.gs"
import "gs_symstore_io_common.gs"
import "gs_symstore_cas_common.gs"

// Pure-GS zero-libc deterministic multi-part symstore linker
// Migrated rd64/wr64/rd32/wr32/copy_bytes onto std/slice.gs (--dep std/slice.gs).
// Commands:
//   link-list <manifest_txt> <out_src.gs>
//   link-dir  <parts_dir>    <out_src.gs>
//   --selftest


// ---- byte / string helpers ----
effect(mmap)

effect(mmap)

effect(mmap)

effect(mmap)

effect(mmap)
/// Iteration step comparing one byte pair between two strings in buffer.
fn ssl_scmp_step(b:int, i:int) -> int =
  let a = buf_u64(b, 1944) in
  let bb = buf_u64(b, 1952) in
  let done = buf_u64(b, 1960) in
  done != 0 ? b :
  (let ca = buf_byte(b, a + i) & 255 in
   let cb = buf_byte(b, bb + i) & 255 in
   ca != cb ? (let z = bslice_put_u64_le(b, 1960, 1) + bslice_put_u64_le(b, 1968, ca < cb ? -1 : 1) in b + (z & 0)) :
   (ca == 0 ? (let z = bslice_put_u64_le(b, 1960, 1) + bslice_put_u64_le(b, 1968, 0) in b + (z & 0)) : b));

effect(mmap)
/// Compare two NUL-terminated strings in buffer up to cap bytes.
fn ssl_scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1944, a) + bslice_put_u64_le(b, 1952, bb) + bslice_put_u64_le(b, 1960, 0) + bslice_put_u64_le(b, 1968, 0) in
  let b1 = iterate(ssl_scmp_step, cap, b + (z & 0)) in
  buf_u64(b1, 1968);

/// Compare n bytes at b+a and b+bb via std/slice.gs:bslice_cmp_n (returns 1 if equal).
effect(mmap)
/// Return 1 if n bytes at buffer offsets a and bb are equal.
fn ssl_memeq_at(b:int, a:int, bb:int, n:int) -> int =
  n <= 0 ? 1 : (bslice_cmp_n(b, a, b, bb, n) == 0 ? 1 : 0);

effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)
/// Iteration step extracting decimal digits of an integer in reverse.
fn ssl_buf_i64_rev(b:int, i:int) -> int =
  let v = buf_u64(b, 1976) in
  v == 0 ? b :
  (let d = v % 10 in
   let nv = v / 10 in
   let z = buf_set_byte(b, 1992 + i, 48 + d) + bslice_put_u64_le(b, 1976, nv) + bslice_put_u64_le(b, 1984, i + 1) in
   b + (z & 0));

effect(mmap)
/// Iteration step emitting reversed decimal digits into output buffer.
fn ssl_buf_i64_emit(b:int, i:int) -> int =
  let dst = buf_u64(b, 1944) in
  let pos = buf_u64(b, 1952) in
  let cnt = buf_u64(b, 1984) in
  let z = buf_set_byte(b, dst + pos + i, buf_byte(b, 1992 + (cnt - 1 - i)) & 255) in
  b + (z & 0);

effect(mmap)
/// Append signed 64-bit decimal integer to buffer at pos.
fn ssl_buf_app_i64(b:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? buf_app_u8(b, dst, pos, 48, 65000) :
  (let p0 = val < 0 ? buf_app_u8(b, dst, pos, 45, 65000) : pos in
   let av = val < 0 ? (0 - val) : val in
   let z = bslice_put_u64_le(b, 1944, dst) + bslice_put_u64_le(b, 1952, p0) + bslice_put_u64_le(b, 1976, av) + bslice_put_u64_le(b, 1984, 0) in
   let b1 = iterate(ssl_buf_i64_rev, 20, b + (z & 0)) in
   let cnt = buf_u64(b1, 1984) in
   let b2 = iterate(ssl_buf_i64_emit, cnt, b1) in
   let z2 = buf_set_byte(b2, dst + p0 + cnt, 0) in
   p0 + cnt + (z2 & 0));

// ---- argv ----
effect(mmap)
/// Iteration step copying one byte of a CLI argument into buffer.
fn ssl_cp_argv_step(b:int, j:int) -> int =
  let done = buf_u64(b, 1960) in
  let c = done != 0 ? 0 : cli_argv_byte(buf_u64(b, 1944), j) in
  let z = done != 0 ? 0 :
    (c <= 0 ? (buf_set_byte(b, buf_u64(b, 1952) + j, 0) + bslice_put_u64_le(b, 1960, 1)) :
              buf_set_byte(b, buf_u64(b, 1952) + j, c)) in
  b + (z & 0);

effect(mmap)
/// Copy CLI argument idx into buffer at dst offset.
fn ssl_copy_argv(b:int, idx:int, dst:int) -> int =
  let z = bslice_put_u64_le(b, 1944, idx) + bslice_put_u64_le(b, 1952, dst) + bslice_put_u64_le(b, 1960, 0) in
  let b1 = iterate(ssl_cp_argv_step, 500, b + (z & 0)) in
  let z2 = buf_set_byte(b1, dst + 500, 0) in
  b1 + (z2 & 0);

// ---- low-level I/O ----
effect(mmap, fs_rw)

effect(mmap, write)
/// Write len bytes from buffer offset src to file descriptor fd.
fn w34_sio_write_all(b:int, fd:int, src:int, len:int) -> int =
  let z = bslice_put_u64_le(b, 1904, fd) + bslice_put_u64_le(b, 1912, src) + bslice_put_u64_le(b, 1920, len) + bslice_put_u64_le(b, 1928, 0) in
  let b1 = iterate(wr_step, 512, b + (z & 0)) in
  buf_u64(b1, 1928) == len ? 0 : -1;

effect(mmap, fs_rw)

effect(mmap, read)
/// Read up to cap bytes from fd into buffer offset dst.
fn w34_sio_read_all(b:int, fd:int, dst:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1904, fd) + bslice_put_u64_le(b, 1912, dst) + bslice_put_u64_le(b, 1920, cap) + bslice_put_u64_le(b, 1928, 0) + bslice_put_u64_le(b, 1936, 0) in
  let b1 = iterate(rd_step, 512, b + (z & 0)) in
  buf_u64(b1, 1928);

effect(mmap, openat, read, close)

effect(mmap, openat, write, close, getpid, rename, unlink)
/// Atomically write buffer slice to path via temp file and rename.
fn ssl_write_file_atomic(b:int, path_off:int, src_off:int, len:int) -> int =
  let plen = slen_at(b, path_off, 480) in
  let p0 = buf_app_bytes(b, 12160, 0, path_off, plen, 500) in
  let p1 = buf_app_u8(b, 12160, p0, 46, 500) in
  let p2 = ssl_buf_app_i64(b, 12160, p1, sys_getpid()) in
  let p3 = buf_app_cstr(b, 12160, p2, 16384, 508) in
  let bp = b + (p3 & 0) in
  let fd = sys_openat(-100, bp + 12160, 655937, 384) in
  fd < 0 ? -1 :
  (let w = w34_sio_write_all(b, fd, src_off, len) in
   let c = sys_close(fd) in
   (w != 0 || c < 0) ?
     (let u = sys_unlink(b + 12160) in -1) :
     (let r = sys_rename(b + 12160, b + path_off) in
      r == 0 ? 0 : (let u = sys_unlink(b + 12160) in -1)));

// ---- stdout builder (65536, pos at 2048) ----
effect(mmap)

effect(mmap)
/// Write NUL-terminated C string from buffer to stdout.
fn lnk_out_cstr(b:int, s:int) -> int =
  let pos = buf_app_cstr(b, 65536, buf_u64(b, 2048), s, 65000) in
  let z = bslice_put_u64_le(b, 2048, pos) in
  b + (z & 0);

effect(mmap)
/// Write n bytes starting at buffer offset s to stdout.
fn ssl_out_bytes(b:int, s:int, n:int) -> int =
  let pos = buf_app_bytes(b, 65536, buf_u64(b, 2048), s, n, 65000) in
  let z = bslice_put_u64_le(b, 2048, pos) in
  b + (z & 0);

effect(mmap)
/// Format and write 64-bit decimal integer to stdout.
fn ssl_out_i64(b:int, v:int) -> int =
  let pos = ssl_buf_app_i64(b, 65536, buf_u64(b, 2048), v) in
  let z = bslice_put_u64_le(b, 2048, pos) in
  b + (z & 0);

effect(mmap, write)

effect(mmap, write)
/// Emit structured JSON error payload with message and exit code.
fn ssl_emit_err_json(b:int, msg_off:int, code:int) -> int =
  let b1 = out_reset(b) in
  let b2 = lnk_out_cstr(b1, 16560) in
  let b3 = lnk_out_cstr(b2, msg_off) in
  let b4 = lnk_out_cstr(b3, 16584) in
  let fl = out_flush(b4, 2) in
  code;

effect(mmap, write)
/// Emit structured JSON success payload with part count, bytes, and SHA.
fn emit_ok_json(b:int, cmd_off:int, parts:int, bytes:int, sha_off:int) -> int =
  let b1 = out_reset(b) in
  let b2 = lnk_out_cstr(b1, 16448) in
  let b3 = lnk_out_cstr(b2, cmd_off) in
  let b4 = lnk_out_cstr(b3, 16472) in
  let b5 = ssl_out_i64(b4, parts) in
  let b6 = lnk_out_cstr(b5, 16488) in
  let b7 = ssl_out_i64(b6, bytes) in
  let b8 = lnk_out_cstr(b7, 16504) in
  let b9 = ssl_out_bytes(b8, sha_off, 64) in
  let b10 = lnk_out_cstr(b9, 16520) in
  let fl = out_flush(b10, 1) in
  0;

// ---- SHA-256 ----
/// Return SHA-256 round constant K[i].
effect(pure) fn sha_k(i:int) -> int =
  i < 8 ? (i < 4 ? (i < 2 ? (i == 0 ? 1116352408 : 1899447441) : (i == 2 ? 3049323471 : 3921009573)) :
                   (i < 6 ? (i == 4 ? 961987163 : 1508970993) : (i == 6 ? 2453635748 : 2870763221))) :
  i < 16 ? (i < 12 ? (i < 10 ? (i == 8 ? 3624381080 : 310598401) : (i == 10 ? 607225278 : 1426881987)) :
                     (i < 14 ? (i == 12 ? 1925078388 : 2162078206) : (i == 14 ? 2614888103 : 3248222580))) :
  i < 24 ? (i < 20 ? (i < 18 ? (i == 16 ? 3835390401 : 4022224774) : (i == 18 ? 264347078 : 604807628)) :
                     (i < 22 ? (i == 20 ? 770255983 : 1249150122) : (i == 22 ? 1555081692 : 1996064986))) :
  i < 32 ? (i < 28 ? (i < 26 ? (i == 24 ? 2554220882 : 2821834349) : (i == 26 ? 2952996808 : 3210313671)) :
                     (i < 30 ? (i == 28 ? 3336571891 : 3584528711) : (i == 30 ? 113926993 : 338241895))) :
  i < 40 ? (i < 36 ? (i < 34 ? (i == 32 ? 666307205 : 773529912) : (i == 34 ? 1294757372 : 1396182291)) :
                     (i < 38 ? (i == 36 ? 1695183700 : 1986661051) : (i == 38 ? 2177026350 : 2456956037))) :
  i < 48 ? (i < 44 ? (i < 42 ? (i == 40 ? 2730485921 : 2820302411) : (i == 42 ? 3259730800 : 3345764771)) :
                     (i < 46 ? (i == 44 ? 3516065817 : 3600352804) : (i == 46 ? 4094571909 : 275423344))) :
  i < 56 ? (i < 52 ? (i < 50 ? (i == 48 ? 430227734 : 506948616) : (i == 50 ? 659060556 : 883997877)) :
                     (i < 54 ? (i == 52 ? 958139571 : 1322822218) : (i == 54 ? 1537002063 : 1747873779))) :
           (i < 60 ? (i < 58 ? (i == 56 ? 1955562222 : 2024104815) : (i == 58 ? 2227730452 : 2361852424)) :
                     (i < 62 ? (i == 60 ? 2428436474 : 2756734187) : (i == 62 ? 3204031479 : 3329325298)));

effect(mmap)
/// Initialize SHA-256 round constants table inside scratch buffer.
fn sha_k_init(b:int, i:int) -> int =
  let z = bslice_put_u32_le(b, i * 4, sha_k(i)) in
  b + (z & 0);

effect(mmap)

effect(mmap)
/// Load big-endian 32-bit message schedule word i from block.
fn ssl_sha_w_load(b:int, i:int) -> int =
  let blk = buf_u64(b, 896) in
  let o = blk + i * 4 in
  let w = ((buf_byte(b, o) & 255) << 24) |
          ((buf_byte(b, o + 1) & 255) << 16) |
          ((buf_byte(b, o + 2) & 255) << 8) |
          (buf_byte(b, o + 3) & 255) in
  let z = bslice_put_u32_le(b, 576 + i * 4, w) in
  b + (z & 0);

effect(mmap)
/// Extend SHA-256 message schedule word k from prior words.
fn ssl_sha_w_ext(b:int, k:int) -> int =
  let i = k + 16 in
  let w15 = bslice_get_u32_le(b, 576 + (i - 15) * 4) in
  let w2  = bslice_get_u32_le(b, 576 + (i - 2) * 4) in
  let s0 = ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3) in
  let s1 = ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10) in
  let w = (bslice_get_u32_le(b, 576 + (i - 16) * 4) + s0 + bslice_get_u32_le(b, 576 + (i - 7) * 4) + s1) & 4294967295 in
  let z = bslice_put_u32_le(b, 576 + i * 4, w) in
  b + (z & 0);

effect(mmap)
/// Execute one SHA-256 compression round i on working state.
fn ssl_sha_rnd(b:int, i:int) -> int =
  let a = bslice_get_u32_le(b, 544) in
  let bb = bslice_get_u32_le(b, 548) in
  let c = bslice_get_u32_le(b, 552) in
  let d = bslice_get_u32_le(b, 556) in
  let e = bslice_get_u32_le(b, 560) in
  let f = bslice_get_u32_le(b, 564) in
  let g = bslice_get_u32_le(b, 568) in
  let h = bslice_get_u32_le(b, 572) in
  let s1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  let t1 = (h + s1 + ch + bslice_get_u32_le(b, i * 4) + bslice_get_u32_le(b, 576 + i * 4)) & 4294967295 in
  let s0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22) in
  let mj = (a & bb) ^ (a & c) ^ (bb & c) in
  let t2 = (s0 + mj) & 4294967295 in
  let z = bslice_put_u32_le(b, 544, (t1 + t2) & 4294967295) + bslice_put_u32_le(b, 548, a) + bslice_put_u32_le(b, 552, bb) + bslice_put_u32_le(b, 556, c) +
          bslice_put_u32_le(b, 560, (d + t1) & 4294967295) + bslice_put_u32_le(b, 564, e) + bslice_put_u32_le(b, 568, f) + bslice_put_u32_le(b, 572, g) in
  b + (z & 0);

effect(mmap)
/// Compress one 64-byte message block into SHA-256 state.
fn ssl_sha_compress(b:int, blk_off:int) -> int =
  let z0 = bslice_put_u64_le(b, 896, blk_off) in
  let b1 = iterate(ssl_sha_w_load, 16, b + (z0 & 0)) in
  let b2 = iterate(ssl_sha_w_ext, 48, b1) in
  let z1 = bslice_put_u32_le(b2, 544, bslice_get_u32_le(b2, 512)) + bslice_put_u32_le(b2, 548, bslice_get_u32_le(b2, 516)) +
           bslice_put_u32_le(b2, 552, bslice_get_u32_le(b2, 520)) + bslice_put_u32_le(b2, 556, bslice_get_u32_le(b2, 524)) +
           bslice_put_u32_le(b2, 560, bslice_get_u32_le(b2, 528)) + bslice_put_u32_le(b2, 564, bslice_get_u32_le(b2, 532)) +
           bslice_put_u32_le(b2, 568, bslice_get_u32_le(b2, 536)) + bslice_put_u32_le(b2, 572, bslice_get_u32_le(b2, 540)) in
  let b3 = iterate(ssl_sha_rnd, 64, b2 + (z1 & 0)) in
  let z2 = bslice_put_u32_le(b3, 512, (bslice_get_u32_le(b3, 512) + bslice_get_u32_le(b3, 544)) & 4294967295) +
           bslice_put_u32_le(b3, 516, (bslice_get_u32_le(b3, 516) + bslice_get_u32_le(b3, 548)) & 4294967295) +
           bslice_put_u32_le(b3, 520, (bslice_get_u32_le(b3, 520) + bslice_get_u32_le(b3, 552)) & 4294967295) +
           bslice_put_u32_le(b3, 524, (bslice_get_u32_le(b3, 524) + bslice_get_u32_le(b3, 556)) & 4294967295) +
           bslice_put_u32_le(b3, 528, (bslice_get_u32_le(b3, 528) + bslice_get_u32_le(b3, 560)) & 4294967295) +
           bslice_put_u32_le(b3, 532, (bslice_get_u32_le(b3, 532) + bslice_get_u32_le(b3, 564)) & 4294967295) +
           bslice_put_u32_le(b3, 536, (bslice_get_u32_le(b3, 536) + bslice_get_u32_le(b3, 568)) & 4294967295) +
           bslice_put_u32_le(b3, 540, (bslice_get_u32_le(b3, 540) + bslice_get_u32_le(b3, 572)) & 4294967295) in
  b3 + (z2 & 0);

effect(mmap)
/// Iteration step compressing successive 64-byte SHA-256 blocks.
fn ssl_sha_blk_step(b:int, i:int) -> int =
  ssl_sha_compress(b, buf_u64(b, 904) + i * 64);


effect(mmap)
/// Iteration step formatting one digest byte as two hex chars.
fn ssl_sha_hex_step(b:int, i:int) -> int =
  let dst = buf_u64(b, 912) in
  let v = bslice_get_u32_le(b, 512 + i * 4) in
  let z = buf_set_byte(b, dst + i * 8,     hex_ch((v >> 28) & 15)) +
          buf_set_byte(b, dst + i * 8 + 1, hex_ch((v >> 24) & 15)) +
          buf_set_byte(b, dst + i * 8 + 2, hex_ch((v >> 20) & 15)) +
          buf_set_byte(b, dst + i * 8 + 3, hex_ch((v >> 16) & 15)) +
          buf_set_byte(b, dst + i * 8 + 4, hex_ch((v >> 12) & 15)) +
          buf_set_byte(b, dst + i * 8 + 5, hex_ch((v >> 8) & 15)) +
          buf_set_byte(b, dst + i * 8 + 6, hex_ch((v >> 4) & 15)) +
          buf_set_byte(b, dst + i * 8 + 7, hex_ch(v & 15)) in
  b + (z & 0);

effect(mmap)
/// Zero-pad trailing SHA-256 final block bytes starting at i.
fn sha_zero_pad(b:int, i:int) -> int =
  let z = buf_set_byte(b, 928 + i, 0) in
  b + (z & 0);

effect(mmap)
/// Compute SHA-256 digest of buffer slice and emit 64 hex chars.
fn ssl_sha256_hex_at(b:int, src:int, len:int, dst:int) -> int =
  let z0 = bslice_put_u32_le(b, 512, 1779033703) + bslice_put_u32_le(b, 516, 3144134277) +
           bslice_put_u32_le(b, 520, 1013904242) + bslice_put_u32_le(b, 524, 2773480762) +
           bslice_put_u32_le(b, 528, 1359893119) + bslice_put_u32_le(b, 532, 2600822924) +
           bslice_put_u32_le(b, 536, 528734635)  + bslice_put_u32_le(b, 540, 1541459225) +
           bslice_put_u64_le(b, 904, src) + bslice_put_u64_le(b, 912, dst) in
  let full = len / 64 in
  let rem = len % 64 in
  let b1 = full > 0 ? iterate(ssl_sha_blk_step, full, b + (z0 & 0)) : b + (z0 & 0) in
  let b2 = iterate(sha_zero_pad, 128, b1) in
  let b3 = rem > 0 ? (b2 + (bslice_copy_n(b2, 928, b2, src + full * 64, rem) & 0)) : b2 in
  let z1 = buf_set_byte(b3, 928 + rem, 128) in
  let total_tail = rem < 56 ? 64 : 128 in
  let bits = len * 8 in
  let lo = total_tail - 8 in
  let z2 = buf_set_byte(b3 + (z1 & 0), 928 + lo,     (bits >> 56) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 1, (bits >> 48) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 2, (bits >> 40) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 3, (bits >> 32) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 4, (bits >> 24) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 5, (bits >> 16) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 6, (bits >> 8) & 255) +
           buf_set_byte(b3 + (z1 & 0), 928 + lo + 7, bits & 255) in
  let b4 = ssl_sha_compress(b3 + (z2 & 0), 928) in
  let b5 = total_tail == 128 ? ssl_sha_compress(b4, 992) : b4 in
  let b6 = iterate(ssl_sha_hex_step, 8, b5) in
  let z3 = buf_set_byte(b6, dst + 64, 0) in
  b6 + (z3 & 0);

// ---- string table ----
effect(mmap)
/// Populate first half of static string literals inside buffer.
fn ssl_init_strs_a(b:int) -> int =
  let z0 = buf_set_byte(b, 16384, 46) + buf_set_byte(b, 16385, 116) + buf_set_byte(b, 16386, 109) + buf_set_byte(b, 16387, 112) + buf_set_u64(b, 16392, 8316297129248057708) + buf_set_byte(b, 16400, 116) + buf_set_u64(b, 16408, 8244230739117107564) + buf_set_u64(b, 16424, 7310580710873705773) in
  let z1 = buf_set_byte(b, 16432, 115) + buf_set_byte(b, 16433, 116) + buf_set_byte(b, 16440, 46) + buf_set_byte(b, 16441, 103) + buf_set_byte(b, 16442, 115) + buf_set_u64(b, 16448, 8247280737127965307) + buf_set_u64(b, 16456, 2478225967503140213) + buf_set_byte(b, 16464, 58) in
  let z2 = buf_set_byte(b, 16465, 34) + buf_set_u64(b, 16472, 8319400174478830626) + buf_set_byte(b, 16480, 34) + buf_set_byte(b, 16481, 58) + buf_set_u64(b, 16488, 2482439370538361388) + buf_set_byte(b, 16496, 58) + buf_set_u64(b, 16504, 2466321547698315820) + buf_set_byte(b, 16520, 34) in
  let z3 = buf_set_byte(b, 16521, 125) + buf_set_byte(b, 16522, 10) + buf_set_u64(b, 16528, 8247280737127965307) + buf_set_u64(b, 16536, 2478225967503140213) + buf_set_u64(b, 16544, 7310580710873702970) + buf_set_byte(b, 16552, 115) + buf_set_byte(b, 16553, 116) + buf_set_byte(b, 16554, 34) in
  let z4 = buf_set_byte(b, 16555, 125) + buf_set_byte(b, 16556, 10) + buf_set_u64(b, 16560, 7018360988809241211) + buf_set_u64(b, 16568, 8246765065116939116) + buf_set_byte(b, 16576, 34) + buf_set_byte(b, 16577, 58) + buf_set_byte(b, 16578, 34) + buf_set_byte(b, 16584, 34) in
  let z5 = buf_set_byte(b, 16585, 125) + buf_set_byte(b, 16586, 10) + buf_set_u64(b, 16592, 8315740999500718434) + buf_set_byte(b, 16608, 111) + buf_set_byte(b, 16609, 112) + buf_set_byte(b, 16610, 101) in
  b + ((z0 + z1 + z2 + z3 + z4 + z5) & 0);

effect(mmap)
/// Populate second half of static string literals inside buffer.
fn ssl_init_strs_b(b:int) -> int =
  let z0 = buf_set_u64(b, 16611, 7234307576302034798) + buf_set_u64(b, 16624, 7593463006615397746) + buf_set_byte(b, 16632, 108) + buf_set_byte(b, 16633, 101) + buf_set_byte(b, 16634, 100) + buf_set_u64(b, 16640, 7018401958652899959) + buf_set_byte(b, 16648, 105) + buf_set_byte(b, 16649, 108) in
  let z1 = buf_set_byte(b, 16650, 101) + buf_set_byte(b, 16651, 100) + buf_set_u64(b, 16656, 8319400174482845550) + buf_set_u64(b, 16672, 8243124913685558626) + buf_set_byte(b, 16680, 102) + buf_set_byte(b, 16681, 108) + buf_set_byte(b, 16682, 111) + buf_set_byte(b, 16683, 119) in
  let z2 = buf_set_u64(b, 16688, 8391162081330357619) + buf_set_byte(b, 16696, 95) + buf_set_byte(b, 16697, 102) + buf_set_byte(b, 16698, 97) + buf_set_byte(b, 16699, 105) + buf_set_byte(b, 16700, 108) + buf_set_byte(b, 16704, 97) + buf_set_byte(b, 16705, 98) in
  let z3 = buf_set_byte(b, 16706, 99) + buf_set_u64(b, 16712, 7377518724610744674) + buf_set_u64(b, 16720, 7018128170539836984) + buf_set_u64(b, 16728, 7306017496223723828) + buf_set_u64(b, 16736, 3689066236800492597) + buf_set_u64(b, 16744, 3702294477532049506) + buf_set_u64(b, 16752, 7149852773204440633) + buf_set_u64(b, 16760, 3546134345682072674) in
  let z4 = buf_set_u64(b, 16768, 7233120961911861862) + buf_set_byte(b, 16784, 112) + buf_set_byte(b, 16785, 48) + buf_set_byte(b, 16786, 49) + buf_set_byte(b, 16787, 46) + buf_set_byte(b, 16788, 103) + buf_set_byte(b, 16789, 115) + buf_set_byte(b, 16792, 112) in
  let z5 = buf_set_byte(b, 16793, 48) + buf_set_byte(b, 16794, 50) + buf_set_byte(b, 16795, 46) + buf_set_byte(b, 16796, 103) + buf_set_byte(b, 16797, 115) in
  b + ((z0 + z1 + z2 + z3 + z4 + z5) & 0);

effect(mmap)
/// Initialize all static string literals used by symstore linker.
fn ssl_init_strs(b:int) -> int =
  ssl_init_strs_b(ssl_init_strs_a(b));

// ---- path join ----
effect(mmap)

// ---- check .gs suffix ----
effect(mmap)
/// Return 1 if filename at buffer offset ends with .gs extension.
fn ssl_ends_with_gs(b:int, off:int) -> int =
  let n = slen_at(b, off, 120) in
  n < 4 ? 0 :
  ((buf_byte(b, off + n - 3) & 255) == 46 &&
   (buf_byte(b, off + n - 2) & 255) == 103 &&
   (buf_byte(b, off + n - 1) & 255) == 115) ? 1 : 0;

// ---- link-dir: getdents64 -> sort -> concatenate ----
effect(mmap)
/// Iteration step collecting one .gs dirent64 record from chunk.
fn dir_entry_step(b:int, _k:int) -> int =
  let off = buf_u64(b, 2132) in
  let dlen = buf_u64(b, 2140) in
  off >= dlen ? b :
  (let rec = 24576 + off in
   let reclen = bslice_get_u16_le(b, rec + 16) in
   let name_off = rec + 19 in
   let cnt = buf_u64(b, 2100) in
   let ok_gs = ssl_ends_with_gs(b, name_off) in
   let b1 = (ok_gs == 1 && cnt < 128) ?
     (let dst = 40960 + cnt * 128 in
      let nlen = slen_at(b, name_off, 126) in
      let bb = (b + (bslice_copy_n(b, dst, b, name_off, nlen) & 0)) in
      let z0 = buf_set_byte(bb, dst + nlen, 0) + bslice_put_u64_le(bb, 2100, cnt + 1) in
      bb + (z0 & 0)) : b in
   let z1 = bslice_put_u64_le(b1, 2132, off + (reclen > 0 ? reclen : dlen)) in
   b1 + (z1 & 0));

effect(mmap, fs_ro)
/// Loop reading getdents64 chunks to gather all .gs part files.
fn dir_read_loop(b:int, _k:int) -> int =
  let fd = buf_u64(b, 2124) in
  let n = sys_getdents64(fd, b + 24576, 16384) in
  n <= 0 ? b :
  (let z = bslice_put_u64_le(b, 2132, 0) + bslice_put_u64_le(b, 2140, n) in
   iterate(dir_entry_step, 512, b + (z & 0)));

effect(mmap)
/// Inner insertion-sort step ordering collected part filenames.
fn ssl_sort_inner_step(b:int, _k:int) -> int =
  let j = buf_u64(b, 2180) in
  let i = buf_u64(b, 2172) in
  let cnt = buf_u64(b, 2100) in
  j >= cnt ? b :
  (let ai = 40960 + i * 128 in
   let aj = 40960 + j * 128 in
   let c = ssl_scmp_at(b, ai, aj, 128) in
   let b1 = c > 0 ?
     (let bs = (b + (bslice_copy_n(b, 57344, b, ai, 128) & 0)) in
      let bs2 = (bs + (bslice_copy_n(bs, ai, bs, aj, 128) & 0)) in
      (bs2 + (bslice_copy_n(bs2, aj, bs2, 57344, 128) & 0))) : b in
   let z = bslice_put_u64_le(b1, 2180, j + 1) in
   b1 + (z & 0));

effect(mmap)
/// Outer loop step sorting collected part filenames lexicographically.
fn ssl_sort_outer_step(b:int, _k:int) -> int =
  let i = buf_u64(b, 2172) in
  let cnt = buf_u64(b, 2100) in
  i >= cnt ? b :
  (let z = bslice_put_u64_le(b, 2180, i + 1) in
   let b1 = iterate(ssl_sort_inner_step, 128, b + (z & 0)) in
   let z2 = bslice_put_u64_le(b1, 2172, i + 1) in
   b1 + (z2 & 0));

effect(mmap, openat, read, close)
/// Read one .gs part file and append its bytes to link buffer.
fn append_part_file(b:int, path_off:int) -> int =
  let err = buf_u64(b, 2164) in
  err != 0 ? b :
  (let out_len = buf_u64(b, 2108) in
   let out_cap = buf_u64(b, 2116) in
   let avail = out_cap - out_len in
   avail <= 0 ? (let z = bslice_put_u64_le(b, 2164, 5) in b + (z & 0)) :
   (let n = read_file_into(b, path_off, 262144 + out_len, avail) in
    n < 0 ? (let z = bslice_put_u64_le(b, 2164, 2) in b + (z & 0)) :
    (n == avail ? (let z = bslice_put_u64_le(b, 2164, 5) in b + (z & 0)) :
     (let z = bslice_put_u64_le(b, 2108, out_len + n) in b + (z & 0)))));

effect(mmap, openat, read, close)
/// Iteration step appending one sorted .gs part file during link.
fn link_dir_step(b:int, i:int) -> int =
  let cnt = buf_u64(b, 2100) in
  i >= cnt ? b :
  (let b1 = join2(b, 9216, 8192, 40960 + i * 128) in
   append_part_file(b1, 9216));

effect(mmap, openat, getdents64, read, write, close, getpid, rename, unlink)
/// Link all sorted .gs part files in directory into single output.
fn cmd_link_dir(b:int) -> int =
  cli_argc() < 4 ? ssl_emit_err_json(b, 16592, 2) :
  (let b1 = ssl_copy_argv(b, 2, 8192) in
   let b2 = ssl_copy_argv(b1, 3, 8704) in
   let fd = sys_openat(-100, b2 + 8192, 720896, 0) in
   fd < 0 ? ssl_emit_err_json(b2, 16608, 1) :
   (let z0 = bslice_put_u64_le(b2, 2100, 0) + bslice_put_u64_le(b2, 2108, 0) + bslice_put_u64_le(b2, 2116, 4194304) + bslice_put_u64_le(b2, 2124, fd) + bslice_put_u64_le(b2, 2164, 0) in
    let b3 = iterate(dir_read_loop, 64, b2 + (z0 & 0)) in
    let cl = sys_close(fd) in
    let cnt = buf_u64(b3, 2100) in
    cnt <= 0 ? ssl_emit_err_json(b3, 16656, 3) :
    (let z1 = bslice_put_u64_le(b3, 2172, 0) in
     let b4 = iterate(ssl_sort_outer_step, 128, b3 + (z1 & 0)) in
     let b5 = iterate(link_dir_step, cnt, b4) in
     let err = buf_u64(b5, 2164) in
     err != 0 ? ssl_emit_err_json(b5, err == 5 ? 16672 : 16624, 4) :
     (let out_len = buf_u64(b5, 2108) in
      let b6 = ssl_sha256_hex_at(b5, 262144, out_len, 13184) in
      let wrc = ssl_write_file_atomic(b6, 8704, 262144, out_len) in
      wrc != 0 ? ssl_emit_err_json(b6, 16640, 5) :
      emit_ok_json(b6, 16408, cnt, out_len, 13184)))));

// ---- link-list: read manifest lines -> concatenate ----
effect(mmap)
/// Iteration step skipping ASCII whitespace in list manifest.
fn ssl_skip_ws_step(b:int, _k:int) -> int =
  let p = buf_u64(b, 2148) in
  let l = buf_u64(b, 2156) in
  p >= l ? b :
  (let c = buf_byte(b, 131072 + p) & 255 in
   (c == 10 || c == 13 || c == 32 || c == 9) ? (let z = bslice_put_u64_le(b, 2148, p + 1) in b + (z & 0)) : b);

effect(mmap)
/// Iteration step reading one path line from link list manifest.
fn read_line_step(b:int, _k:int) -> int =
  let p = buf_u64(b, 2148) in
  let l = buf_u64(b, 2156) in
  let cl = buf_u64(b, 2188) in
  p >= l ? b :
  (let c = buf_byte(b, 131072 + p) & 255 in
   (c == 10 || c == 13) ? b :
   (let z = (cl < 500 ? buf_set_byte(b, 9216 + cl, c) + bslice_put_u64_le(b, 2188, cl + 1) : 0) + bslice_put_u64_le(b, 2148, p + 1) in
    b + (z & 0)));

effect(mmap, openat, read, close)
/// Iteration step appending one listed part file into link buffer.
fn link_list_step(b:int, _k:int) -> int =
  let err = buf_u64(b, 2164) in
  let p = buf_u64(b, 2148) in
  let l = buf_u64(b, 2156) in
  (err != 0 || p >= l) ? b :
  (let b1 = iterate(ssl_skip_ws_step, 128, b) in
   let p1 = buf_u64(b1, 2148) in
   p1 >= l ? b1 :
   (let z0 = bslice_put_u64_le(b1, 2188, 0) in
    let b2 = iterate(read_line_step, 512, b1 + (z0 & 0)) in
    let cl = buf_u64(b2, 2188) in
    let z1 = buf_set_byte(b2, 9216 + cl, 0) in
    let b3 = b2 + (z1 & 0) in
    (cl == 0 || (buf_byte(b3, 9216) & 255) == 35) ? b3 :
    (let b4 = append_part_file(b3, 9216) in
     let z2 = bslice_put_u64_le(b4, 2100, buf_u64(b4, 2100) + 1) in
     b4 + (z2 & 0))));

effect(mmap, openat, read, write, close, getpid, rename, unlink)
/// Link part files specified in a newline-delimited manifest list.
fn cmd_link_list(b:int) -> int =
  cli_argc() < 4 ? ssl_emit_err_json(b, 16592, 2) :
  (let b1 = ssl_copy_argv(b, 2, 8192) in
   let b2 = ssl_copy_argv(b1, 3, 8704) in
   let mlen = read_file_into(b2, 8192, 131072, 65000) in
   mlen < 0 ? ssl_emit_err_json(b2, 16608, 1) :
   (let z0 = bslice_put_u64_le(b2, 2100, 0) + bslice_put_u64_le(b2, 2108, 0) + bslice_put_u64_le(b2, 2116, 4194304) + bslice_put_u64_le(b2, 2148, 0) + bslice_put_u64_le(b2, 2156, mlen) + bslice_put_u64_le(b2, 2164, 0) in
    let b3 = iterate(link_list_step, 512, b2 + (z0 & 0)) in
    let err = buf_u64(b3, 2164) in
    err != 0 ? ssl_emit_err_json(b3, err == 5 ? 16672 : 16624, 4) :
    (let cnt = buf_u64(b3, 2100) in
     let out_len = buf_u64(b3, 2108) in
     cnt <= 0 ? ssl_emit_err_json(b3, 16656, 3) :
     (let b4 = ssl_sha256_hex_at(b3, 262144, out_len, 13184) in
      let wrc = ssl_write_file_atomic(b4, 8704, 262144, out_len) in
      wrc != 0 ? ssl_emit_err_json(b4, 16640, 5) :
      emit_ok_json(b4, 16392, cnt, out_len, 13184)))));

// ---- selftest ----
effect(mmap, write)
/// Run built-in SHA-256 and linking helper self-test checks.
fn w23_gs_symstore_link_72bfd3_cmd_selftest(b:int) -> int =
  let b1 = ssl_sha256_hex_at(b, 16704, 3, 13184) in
  let h_ok = ssl_memeq_at(b1, 13184, 16712, 64) in
  let c_ok = ssl_scmp_at(b1, 16784, 16792, 16) < 0 ? 1 : 0 in
  let e_ok = ssl_ends_with_gs(b1, 16784) == 1 ? 1 : 0 in
  (h_ok == 1 && c_ok == 1 && e_ok == 1) ?
    (let bo = out_reset(b1) in
     let bo1 = lnk_out_cstr(bo, 16528) in
     let fl = out_flush(bo1, 1) in
     0) :
    ssl_emit_err_json(b1, 16688, 1);

effect(mmap, openat, getdents64, unlink, rename, getpid, read, write, close, exit_group)
/// Parse CLI subcommand and dispatch link-dir, link-list, or selftest.
fn ssl_dispatch_main(b:int) -> int =
  let b0 = ssl_init_strs(init_sha(b)) in
  cli_argc() < 2 ? ssl_emit_err_json(b0, 16592, 2) :
  (let b1 = ssl_copy_argv(b0, 1, 12672) in
   seq_at(b1, 12672, 16392, 32) != 0 ? cmd_link_list(b1) :
   seq_at(b1, 12672, 16408, 32) != 0 ? cmd_link_dir(b1) :
   seq_at(b1, 12672, 16424, 32) != 0 ? w23_gs_symstore_link_72bfd3_cmd_selftest(b1) :
   ssl_emit_err_json(b1, 16592, 2));

effect(mmap, openat, getdents64, unlink, rename, getpid, read, write, close, exit_group)
/// Entry point allocating scratch buffer and dispatching symstore linker.
fn main() -> int =
  let b = sys_mmap_rw(8388608) in
  ssl_dispatch_main(b);
