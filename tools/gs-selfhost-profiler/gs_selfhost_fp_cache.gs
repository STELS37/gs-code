/// Pure-GS zero-libc content-addressed fixed-point stage-cache gate (286640).
/// Streams the 5 live selfhost stage sources, SHA256SUMS, and gs-seed via sys_openat/sys_read.
/// Contract: emits FP_CACHE_FAIL (rc=1) on key mismatch; non-strict gs-selfhost-fp-check self-heals
/// only after verifying gs-seed --fixed-point 5/5 (rc=0), then atomically refreshes the key.
/// Zero direct recursion: all loops use iterate(...). Zero fn > 6 params.
/// Memory layout inside sys_mmap_rw(131072):
///   0..7       : active fd
///   8..15      : done flag (0/1)
///   16..23     : err flag (0/1)
///   24..31     : bytes read for current file
///   32..47     : 16-byte lowercase hex key output
///   4096..69631 : 64 KiB read chunk buffer

/// Shifts non-negative integer v right by 1 bit while step i < k.
fn fp_shr_step(v:int, i:int, k:int) -> int =
  i < k ? (v / 2) : v;

/// Logical right shift of non-negative 63-bit integer v by k bits via iterate.
fn fp_shr(v:int, k:int) -> int =
  iterate(fp_shr_step, 64, v, k);

/// Accumulates one little-endian byte into an 8-byte integer slot.
effect(mmap) fn fp_rd8_step(acc:int, i:int, ptr:int) -> int =
  (acc * 256) + buf_byte(ptr, 7 - i);

/// Reads an aligned 64-bit integer slot from scratch buffer b at byte offset off.
effect(mmap) fn fp_st_get(b:int, off:int) -> int =
  iterate(fp_rd8_step, 8, 0, b + off);

/// Writes an aligned 64-bit integer slot in scratch buffer b at byte offset off.
effect(mmap) fn fp_st_set(b:int, off:int, v:int) -> int =
  buf_set_u64(b + off, 0, v) & 0;

/// Computes a deterministic 63-bit FNV-1a step over one byte.
fn fp_fnv1a_step(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 1099511628211) & 9223372036854775807;

/// Iterates FNV-1a over a memory slice starting at ptr for n bytes.
effect(mmap) fn fp_hash_loop(acc:int, i:int, ptr:int) -> int =
  fp_fnv1a_step(acc, buf_byte(ptr, i));

/// Computes a deterministic non-negative 63-bit FNV-1a digest of ptr[0..n).
effect(mmap) fn fp_hash_buf(ptr:int, n:int, seed:int) -> int =
  iterate(fp_hash_loop, n, seed, ptr);

/// Combines two 63-bit digests with golden-ratio mixing.
fn fp_mix(a:int, b:int) -> int =
  ((a * 6364136223846793005) ^ (b + 1442695040888963407)) & 9223372036854775807;

/// Evaluates cache decision: 1=HIT, 0=MISS (source or seed digest changed).
fn fp_cache_hit(cached_key:int, cur_key:int, cache_valid:int) -> int =
  (cache_valid == 1 && cached_key == cur_key) ? 1 : 0;

/// Checks whether all 5 bootstrap stages passed exact fixed-point verification.
fn fp_all5_ok(mask:int) -> int = (mask & 31) == 31 ? 1 : 0;

/// Evaluates a single tamper-invalidation probe against an expected digest.
fn fp_tamper_rejected(expected:int, mutated:int) -> int =
  fp_cache_hit(expected, mutated, 1) == 0 ? 1 : 0;

/// Streams up to 64 KiB chunk per step into rolling 63-bit FNV-1a hash.
effect(read, mmap) fn fp_chunk_step(h:int, iter:int, b:int) -> int =
  fp_st_get(b, 8) == 1 ? h :
  let fd = fp_st_get(b, 0) in
  let nr = sys_read(fd, b + 4096, 65536) in
  nr < 0 ? ((fp_st_set(b, 8, 1) + fp_st_set(b, 16, 1)) & 0) + h :
  nr == 0 ? (fp_st_set(b, 8, 1) & 0) + h :
  let _t = fp_st_set(b, 24, fp_st_get(b, 24) + nr) in
  fp_hash_buf(b + 4096, nr, h) + (_t & 0);

/// Stream-hashes an open file descriptor fd, closes it, and returns -1 on any error.
effect(read, close, mmap) fn fp_hash_fd(b:int, fd:int) -> int =
  fd < 0 ? (0 - 1) :
  let _f = fp_st_set(b, 0, fd) in
  let _d = fp_st_set(b, 8, 0) in
  let _e = fp_st_set(b, 16, 0) in
  let _t = fp_st_set(b, 24, 0) in
  let h = iterate(fp_chunk_step, 4096, 1469598103934665603, b) in
  let _cl = sys_close(fd) in
  let err = fp_st_get(b, 16) in
  let sz = fp_st_get(b, 24) in
  err == 1 ? (0 - 1) : (fp_mix(h, sz) + ((_f + _d + _e + _t + _cl) & 0));

/// Converts nibble 0..15 to lowercase ASCII hex byte.
fn fp_hex_char(n:int) -> int =
  n < 10 ? (48 + n) : (87 + n);

/// Writes one lowercase hex nibble of v into b+32+i from high nibble to low nibble.
effect(mmap) fn fp_hex_step(v:int, i:int, b:int) -> int =
  let sh = (15 - i) * 4 in
  let nib = fp_shr(v, sh) & 15 in
  let _w = buf_set_byte(b + 32, i, fp_hex_char(nib)) in
  v + (_w & 0);

/// Encodes a 63-bit key as 16 lowercase hex bytes at b+32.
effect(mmap) fn fp_encode_hex16(b:int, v:int) -> int =
  iterate(fp_hex_step, 16, v & 9223372036854775807, b);

/// Decodes one lowercase hex byte to 0..15, or -1 if invalid.
fn fp_hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (0 - 1);

/// Accumulates one hex byte from b+4096 into acc; sets -1 on invalid digit.
effect(mmap) fn fp_parse_hex_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (0 - 1) :
  let d = fp_hex_val(buf_byte(b + 4096, i)) in
  d < 0 ? (0 - 1) :
  ((acc * 16) + d);

/// Parses 16 lowercase hex bytes at b+4096 into a 63-bit non-negative key, or -1 on error.
effect(mmap) fn fp_parse_hex16(b:int) -> int =
  iterate(fp_parse_hex_step, 16, 0, b);

/// Verifies or initializes .gs-cache/selfhost-fp.key against cur_key (fail-closed on mismatch).
effect(openat, read, write, close, mmap) fn fp_check_or_write_key(b:int, cur_key:int) -> int =
  let _enc = fp_encode_hex16(b, cur_key) in
  let cfd = sys_openat(0 - 100, ".gs-cache/selfhost-fp.key\0", 131072, 0) in
  cfd >= 0 ? (
    let nr = sys_read(cfd, b + 4096, 32) in
    let _cl = sys_close(cfd) in
    let parsed = nr == 16 ? fp_parse_hex16(b) : (0 - 1) in
    fp_cache_hit(parsed, cur_key, parsed >= 0 ? 1 : 0) == 1 ? (
      let _w = sys_write(1, "FP_CACHE_HIT\n", 13) in
      0 + ((_enc + _cl + _w) & 0)
    ) : (
      let _w = sys_write(1, "FP_CACHE_FAIL\n", 14) in
      1 + ((_enc + _cl + _w) & 0)
    )
  ) : (
    let wfd = sys_openat(0 - 100, ".gs-cache/selfhost-fp.key\0", 131649, 420) in
    wfd < 0 ? (
      let _w = sys_write(1, "FP_CACHE_KEY_WRITE_ERR\n", 23) in
      1 + ((_enc + _w) & 0)
    ) : (
      let nw = sys_write(wfd, b + 32, 16) in
      let _cl = sys_close(wfd) in
      nw == 16 ? (
        let _w = sys_write(1, "FP_CACHE_COLD_WRITTEN\n", 22) in
        0 + ((_enc + _cl + _w) & 0)
      ) : (
        let _w = sys_write(1, "FP_CACHE_KEY_WRITE_ERR\n", 23) in
        1 + ((_enc + _cl + _w) & 0)
      )
    )
  );

/// Hashes all 5 live stage sources, SHA256SUMS, and gs-seed; returns 0 on valid/cold-init, 1 on fail.
effect(openat, read, write, close, mmap) fn fp_gate_live() -> int =
  let b = sys_mmap_rw(131072) in
  b <= 0 ? 1 :
  let h1 = fp_hash_fd(b, sys_openat(0 - 100, "src/selfhost/record-elf-linker.gs\0", 131072, 0)) in
  let h2 = fp_hash_fd(b, sys_openat(0 - 100, "src/selfhost/record-emitter.gs\0", 131072, 0)) in
  let h3 = fp_hash_fd(b, sys_openat(0 - 100, "src/selfhost/record-projector.gs\0", 131072, 0)) in
  let h4 = fp_hash_fd(b, sys_openat(0 - 100, "src/selfhost/source-inventory-builder.gs\0", 131072, 0)) in
  let h5 = fp_hash_fd(b, sys_openat(0 - 100, "src/selfhost/source-inventory-resolver.gs\0", 131072, 0)) in
  let hs = fp_hash_fd(b, sys_openat(0 - 100, "bootstrap/stages/SHA256SUMS\0", 131072, 0)) in
  let hb = fp_hash_fd(b, sys_openat(0 - 100, "bootstrap/gs-seed.x86_64.elf\0", 131072, 0)) in
  (h1 < 0 || h2 < 0 || h3 < 0 || h4 < 0 || h5 < 0 || hs < 0 || hb < 0) ? (
    let _w = sys_write(1, "FP_CACHE_MISSING_INPUT\n", 23) in
    1 + (_w & 0)
  ) : (
    let k1 = fp_mix(fp_mix(h1, h2), fp_mix(h3, h4)) in
    let cur = fp_mix(k1, fp_mix(h5, fp_mix(hs, hb))) in
    fp_check_or_write_key(b, cur)
  );

/// Builds a synthetic stage-bundle digest from 5 stage hashes plus seed hash.
fn fp_bundle_key(h1:int, h2:int, h3:int, h4:int, h5:int, hseed:int) -> int =
  fp_mix(fp_mix(fp_mix(h1, h2), fp_mix(h3, h4)), fp_mix(h5, hseed));

/// Runs deterministic self-test covering HIT, MISS, tamper-rejection, and 5/5 mask invariants.
fn fp_selftest() -> int =
  let k_base = fp_bundle_key(101, 202, 303, 404, 505, 606) in
  let k_same = fp_bundle_key(101, 202, 303, 404, 505, 606) in
  let k_mut  = fp_bundle_key(101, 202, 303, 404, 505, 607) in
  let ok_hit = fp_cache_hit(k_base, k_same, 1) in
  let ok_cold = fp_cache_hit(k_base, k_same, 0) == 0 ? 1 : 0 in
  let ok_tamper = fp_tamper_rejected(k_base, k_mut) in
  let ok_mask = fp_all5_ok(31) == 1 && fp_all5_ok(30) == 0 ? 1 : 0 in
  (ok_hit == 1 && ok_cold == 1 && ok_tamper == 1 && ok_mask == 1) ? 0 : 1;

/// Program entry point running self-test and fail-closed live content-addressed gate.
effect(openat, read, write, close, mmap) fn main() -> int =
  fp_selftest() != 0 ? 1 : fp_gate_live();
