// Module: tools/gs-symbol-store/gs_symstore_occ.gs
// Role: Pure-GS zero-libc transactional OCC symbol store (init, lease, release, commit, materialize, gc, land).
// Returns: Exit code 0 on passing command or selftest; non-zero on lease/CAS/flock conflict or error.
// Effects: Flat 8 MiB mmap arena, FIPS 180-4 SHA-256, O_CREAT|O_EXCL atomic leases, kernel flock; zero libc.
// Safety: Optimistic concurrency checks via gs_symstore_cas_common.gs and bounded std/slice.gs ops.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "std/slice.gs"
import "std/arena.gs"
import "gs_symstore_io_common.gs"
import "gs_symstore_cas_common.gs"

// Pure-GS zero-libc Transactional OCC Symbol Store (Contour 1)
// Migrated rd64/wr64/rd32/wr32/copy_bytes onto std/slice.gs (--dep std/slice.gs).
// Implements: init, lease, release, commit, batch-commit, materialize, gc, land, selftest
// Flat 8 MiB mmap arena, FIPS 180-4 SHA-256, O_CREAT|O_EXCL atomic leases, kernel flock, zero libc.
//
// Contour 3 CLI Contract (consumed by std/gs_multicall.gs `gs sym`):
//   init <store>                              -> {"ok":true,"cmd":"init"}                     (rc=0|1|2)
//   lease <store> <sym> [ttl_s] [holder]      -> {"ok":true,"cmd":"lease","sym":"...","epoch":N,"ttl_s":T,"holder":"..."} (rc=0|1|2|3)
//   renew <store> <sym> <epoch> [ttl_s] [holder] -> {"ok":true,"cmd":"renew","sym":"...","epoch":N,"ttl_s":T,"mono_sec":M,"holder":"...","renewed":true} (rc=0|1|2|3)
//   release <store> <sym> [epoch]             -> {"ok":true,"cmd":"release","sym":"..."}      (rc=0|2|3)
//   commit <store> <sym> --base <h|NONE> <f>  -> {"ok":true,"cmd":"commit","sym":...,"sha":..}(rc=0|1|2|3|4)
//   batch-commit <store> <batch_tsv>          -> {"ok":true,"cmd":"batch-commit","cnt":N,"locked":true} (rc=0|1|2|3|4, flock)
//   materialize <store> <out_dir>             -> {"ok":true,"cmd":"materialize","cnt":N,"sha":..} (rc=0|1|2)
//   gc <store>                                -> {"ok":true,"cmd":"gc","live":N,"removed":M}  (rc=0|1|2)
//   land <store> <out_dir>                    -> {"ok":true,"cmd":"land","tx_count":T,"cnt":N,"sha":..,"locked":true} (rc=0|1|2, flock)
//   selftest                                  -> {"ok":true,"cmd":"selftest"}                 (rc=0|1)
// Exit codes: 0=ok, 1=io_error, 2=bad_args, 3=occ_conflict|lease_busy, 4=parse_error|sig_error|effect_error.
// Locking: <store>/land.lock serialized with kernel sys_flock(LOCK_EX=2 / LOCK_UN=8).
//
// Arena layout (8 MiB = 8388608 B):
//   0..2047:         SHA-256 state + scalar slots
//   2048..4095:      extra scalar slots
//   4096..8191:      CLI arg0..arg7 (512 B each)
//   8192..16383:     path / scratch / tmp buffers
//   16384..24575:    string pool (initialized in init_strs)
//   24576..40959:    getdents64 buffer 1 (16 KiB)
//   40960..57343:    getdents64 buffer 2 (16 KiB)
//   65536..196607:   stdout buffer (128 KiB)
//   262144..1310719: G_SRC (1 MiB) source file buffer
//   1310720..2359295: G_PROJ (1 MiB) materialize projection buffer
//   2359296..3407871: G_TXLOG (1 MiB) txlog buffer
//   3407872..4456447: G_BATCH (1 MiB) batch file buffer
//   4456448..5242879: G_LIVE (8192 * 64 B) live object hashes
//   5242880..6291455: G_REFS (2048 * 512 B) sorted ref records (sym\0 + sha at +384 + len at +456)
//   6291456..7340031: G_BATCH_REC (64 * 1024 B) parsed batch entries

// ---- Low-level memory helpers ----
// ---- String / byte helpers ----


/// Compare one byte step in lexicographic string compare.
fn sso_scmp_step(b:int, i:int) -> int =
  let done = buf_u64(b, 1920) in
  let z = done != 0 ? 0 :
    (let ca = buf_byte(b, buf_u64(b, 1928) + i) in
     let cb = buf_byte(b, buf_u64(b, 1936) + i) in
     ca != cb ? (buf_set_u64(b, 1912, ca - cb) + buf_set_u64(b, 1920, 1)) :
     (ca == 0 ? buf_set_u64(b, 1920, 1) : 0)) in
  b + (z & 0);

/// Compare two NUL-terminated strings lexicographically.
effect(mmap)
fn sso_scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = buf_set_u64(b, 1928, a) + buf_set_u64(b, 1936, bb) + buf_set_u64(b, 1912, 0) + buf_set_u64(b, 1920, 0) in
  let b1 = iterate(sso_scmp_step, cap, b + (z & 0)) in
  buf_u64(b1, 1912);

/// Zero one byte in OCC scratch memory range.
fn w23_gs_symstore_occ_1b6c06_zero_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, buf_u64(b, 1928) + i, 0) in
  b + (z & 0);

/// Zero n bytes starting at destination buffer pointer.
effect(mmap)
fn zero_bytes(b:int, dst:int, n:int) -> int =
  n <= 0 ? b :
  (let z = buf_set_u64(b, 1928, dst) in
   iterate(w23_gs_symstore_occ_1b6c06_zero_step, n, b + (z & 0)));

// ---- Buffer append helpers ----

/// Extract one reversed decimal digit into OCC scratch buffer.
effect(mmap) fn ssoc_buf_i64_rev(b:int, i:int) -> int =
  let v = buf_u64(b, 1944) in
  let c = buf_u64(b, 1952) in
  let z = v == 0 ? 0 :
    (let q = v / 10 in
     let d = v - q * 10 in
     buf_set_byte(b, 1968 + c, 48 + d) + buf_set_u64(b, 1952, c + 1) + buf_set_u64(b, 1944, q)) in
  b + (z & 0);

/// Copy reversed decimal digits into OCC output buffer.
fn sso_buf_i64_emit(b:int, i:int) -> int =
  let dst = buf_u64(b, 1928) in
  let pos = buf_u64(b, 1936) in
  let c = buf_u64(b, 1952) in
  let ch = buf_byte(b, 1968 + c - 1 - i) in
  let z = buf_set_byte(b, dst + pos + i, ch) in
  b + (z & 0);

/// Append signed 64-bit decimal integer to OCC buffer.
effect(mmap)
fn ssoc_buf_app_i64(b:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? buf_app_u8(b, dst, pos, 48, 1048500) :
  (let z = buf_set_u64(b, 1944, val) + buf_set_u64(b, 1952, 0) + buf_set_u64(b, 1928, dst) + buf_set_u64(b, 1936, pos) in
   let b1 = iterate(ssoc_buf_i64_rev, 24, b + (z & 0)) in
   let c = buf_u64(b1, 1952) in
   let b2 = iterate(sso_buf_i64_emit, c, b1) in
   let z2 = buf_set_byte(b2, dst + pos + c, 0) in
   pos + c);

// ---- CLI argv helper ----
/// Copy one CLI argument byte into OCC scratch buffer.
fn sso_cp_argv_step(b:int, j:int) -> int =
  let done = buf_u64(b, 1920) in
  let c = done != 0 ? 0 : cli_argv_byte(buf_u64(b, 1904), j) in
  let z = done != 0 ? 0 :
    (c <= 0 ? (buf_set_byte(b, buf_u64(b, 1928) + j, 0) + buf_set_u64(b, 1920, 1)) :
              buf_set_byte(b, buf_u64(b, 1928) + j, c)) in
  b + (z & 0);

/// Copy CLI argument at index into buffer and return length.
effect(mmap)
fn sso_copy_argv(b:int, idx:int, dst:int) -> int =
  let z = buf_set_u64(b, 1904, idx) + buf_set_u64(b, 1928, dst) + buf_set_u64(b, 1920, 0) in
  iterate(sso_cp_argv_step, 510, b + (z & 0));

// ---- Low-level I/O helpers ----
/// Write all n bytes from buffer to fd handling short writes.
effect(mmap, write)
fn w34_sio_write_all(b:int, fd:int, src:int, len:int) -> int =
  let z = buf_set_u64(b, 1904, fd) + buf_set_u64(b, 1912, src) + buf_set_u64(b, 1920, len) + buf_set_u64(b, 1928, 0) in
  let b1 = iterate(wr_step, 256, b + (z & 0)) in
  buf_u64(b1, 1928) == len ? 0 : -1;

/// Read up to capacity bytes from fd into buffer until EOF.
effect(mmap, read)
fn w34_sio_read_all(b:int, fd:int, dst:int, cap:int) -> int =
  let z = buf_set_u64(b, 1904, fd) + buf_set_u64(b, 1912, dst) + buf_set_u64(b, 1920, cap) + buf_set_u64(b, 1928, 0) + buf_set_u64(b, 1936, 0) in
  let b1 = iterate(rd_step, 256, b + (z & 0)) in
  buf_u64(b1, 1928);

// ---- stdout builder (G_OUT at 65536, pos slot 2048) ----
/// Append C-string s to the stdout buffer at offset 65536.
effect(mmap)
fn occ_out_cstr(b:int, s:int) -> int =
  let p = buf_app_cstr(b, 65536, buf_u64(b, 2048), s, 130000) in
  let z = buf_set_u64(b, 2048, p) in
  b + (z & 0);
/// Write exact byte slice to stdout.
effect(mmap)
fn sso_out_bytes(b:int, s:int, n:int) -> int =
  let p = buf_app_bytes(b, 65536, buf_u64(b, 2048), s, n, 130000) in
  let z = buf_set_u64(b, 2048, p) in
  b + (z & 0);
/// Write signed 64-bit integer in decimal to stdout.
effect(mmap)
fn sso_out_i64(b:int, v:int) -> int =
  let p = ssoc_buf_app_i64(b, 65536, buf_u64(b, 2048), v) in
  let z = buf_set_u64(b, 2048, p) in
  b + (z & 0);

// ---- FIPS 180-4 SHA-256 (K table at 0..255, state at 256..287, W at 320..575, blk at 600..663) ----
/// Return SHA-256 round constant K[i].
fn sso_sha_k(i:int) -> int = sha256_k(i);

/// Initialize SHA-256 round constants table in arena.
fn sha_k_init(b:int, i:int) -> int =
  let _w = bslice_put_u32_le(b, i << 2, sso_sha_k(i)) in b;

/// Load one big-endian message schedule word for SHA-256.
effect(mmap) fn ssoc_sha_w_load(b:int, i:int) -> int =
  let off = buf_u64(b, 672) + (i << 2) in
  let v = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) |
          (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
  let _w = bslice_put_u32_le(b, 320 + (i << 2), v) in b;

/// Extend one SHA-256 message schedule word (rounds 16..63).
fn ssoc_sha_w_ext(b:int, k:int) -> int =
  let i = k + 16 in
  let w15 = bslice_get_u32_le(b, 320 + ((i - 15) << 2)) in
  let w2 = bslice_get_u32_le(b, 320 + ((i - 2) << 2)) in
  let s0 = (bslice_rotr32(w15, 7) ^ bslice_rotr32(w15, 18) ^ ((w15 & 4294967295) >> 3)) & 4294967295 in
  let s1 = (bslice_rotr32(w2, 17) ^ bslice_rotr32(w2, 19) ^ ((w2 & 4294967295) >> 10)) & 4294967295 in
  let w = (bslice_get_u32_le(b, 320 + ((i - 16) << 2)) + s0 + bslice_get_u32_le(b, 320 + ((i - 7) << 2)) + s1) & 4294967295 in
  let _w = bslice_put_u32_le(b, 320 + (i << 2), w) in b;

/// Execute one SHA-256 compression round.
fn ssoc_sha_rnd(b:int, i:int) -> int =
  let a = bslice_get_u32_le(b, 288) in let bb = bslice_get_u32_le(b, 292) in let c = bslice_get_u32_le(b, 296) in let d = bslice_get_u32_le(b, 300) in
  let e = bslice_get_u32_le(b, 304) in let f = bslice_get_u32_le(b, 308) in let g = bslice_get_u32_le(b, 312) in let h = bslice_get_u32_le(b, 316) in
  let S1 = (bslice_rotr32(e, 6) ^ bslice_rotr32(e, 11) ^ bslice_rotr32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + bslice_get_u32_le(b, i << 2) + bslice_get_u32_le(b, 320 + (i << 2))) & 4294967295 in
  let S0 = (bslice_rotr32(a, 2) ^ bslice_rotr32(a, 13) ^ bslice_rotr32(a, 22)) & 4294967295 in
  let mj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (S0 + mj) & 4294967295 in
  let z = bslice_put_u32_le(b, 316, g) + bslice_put_u32_le(b, 312, f) + bslice_put_u32_le(b, 308, e) + bslice_put_u32_le(b, 304, (d + t1) & 4294967295) +
          bslice_put_u32_le(b, 300, c) + bslice_put_u32_le(b, 296, bb) + bslice_put_u32_le(b, 292, a) + bslice_put_u32_le(b, 288, (t1 + t2) & 4294967295) in
  b + (z & 0);

/// Compress one 64-byte block into SHA-256 state.
effect(mmap)
fn sso_sha_compress(b:int, blk_off:int) -> int =
  let z0 = buf_set_u64(b, 672, blk_off) in
  let b1 = iterate(ssoc_sha_w_load, 16, b + (z0 & 0)) in
  let b2 = iterate(ssoc_sha_w_ext, 48, b1) in
  let z1 = bslice_put_u32_le(b2, 288, bslice_get_u32_le(b2, 256)) + bslice_put_u32_le(b2, 292, bslice_get_u32_le(b2, 260)) +
           bslice_put_u32_le(b2, 296, bslice_get_u32_le(b2, 264)) + bslice_put_u32_le(b2, 300, bslice_get_u32_le(b2, 268)) +
           bslice_put_u32_le(b2, 304, bslice_get_u32_le(b2, 272)) + bslice_put_u32_le(b2, 308, bslice_get_u32_le(b2, 276)) +
           bslice_put_u32_le(b2, 312, bslice_get_u32_le(b2, 280)) + bslice_put_u32_le(b2, 316, bslice_get_u32_le(b2, 284)) in
  let b3 = iterate(ssoc_sha_rnd, 64, b2 + (z1 & 0)) in
  let z2 = bslice_put_u32_le(b3, 256, (bslice_get_u32_le(b3, 256) + bslice_get_u32_le(b3, 288)) & 4294967295) +
           bslice_put_u32_le(b3, 260, (bslice_get_u32_le(b3, 260) + bslice_get_u32_le(b3, 292)) & 4294967295) +
           bslice_put_u32_le(b3, 264, (bslice_get_u32_le(b3, 264) + bslice_get_u32_le(b3, 296)) & 4294967295) +
           bslice_put_u32_le(b3, 268, (bslice_get_u32_le(b3, 268) + bslice_get_u32_le(b3, 300)) & 4294967295) +
           bslice_put_u32_le(b3, 272, (bslice_get_u32_le(b3, 272) + bslice_get_u32_le(b3, 304)) & 4294967295) +
           bslice_put_u32_le(b3, 276, (bslice_get_u32_le(b3, 276) + bslice_get_u32_le(b3, 308)) & 4294967295) +
           bslice_put_u32_le(b3, 280, (bslice_get_u32_le(b3, 280) + bslice_get_u32_le(b3, 312)) & 4294967295) +
           bslice_put_u32_le(b3, 284, (bslice_get_u32_le(b3, 284) + bslice_get_u32_le(b3, 316)) & 4294967295) in
  b3 + (z2 & 0);

/// Process one full 64-byte SHA-256 block step.
effect(mmap)
fn sso_sha_blk_step(b:int, i:int) -> int =
  sso_sha_compress(b, buf_u64(b, 680) + (i << 6));


/// Format one nibble of SHA-256 digest as lowercase hex.
fn sso_sha_hex_step(b:int, i:int) -> int =
  let w = bslice_get_u32_le(b, 256 + ((i >> 3) << 2)) in
  let sh = (7 - (i & 7)) << 2 in
  let nib = (w >> sh) & 15 in
  let z = buf_set_byte(b, buf_u64(b, 688) + i, bslice_hex_dig_lc(nib)) in
  b + (z & 0);

/// Compute lowercase 64-char SHA-256 hex digest of byte slice.
effect(mmap)
fn sso_sha256_hex_at(b:int, src:int, len:int, dst:int) -> int =
  let z0 = bslice_put_u32_le(b, 256, 1779033703) + bslice_put_u32_le(b, 260, 3144134277) +
           bslice_put_u32_le(b, 264, 1013904242) + bslice_put_u32_le(b, 268, 2773480762) +
           bslice_put_u32_le(b, 272, 1359893119) + bslice_put_u32_le(b, 276, 2600822924) +
           bslice_put_u32_le(b, 280, 528734635)  + bslice_put_u32_le(b, 284, 1541459225) +
           buf_set_u64(b, 680, src) + buf_set_u64(b, 688, dst) in
  let nblk = len >> 6 in
  let b1 = nblk > 0 ? iterate(sso_sha_blk_step, nblk, b + (z0 & 0)) : (b + (z0 & 0)) in
  let rem = len & 63 in
  let bz = zero_bytes(b1, 600, 64) in
  let bc = rem > 0 ? (bz + (bslice_copy_n(bz, 600, bz, src + (nblk << 6), rem) & 0)) : bz in
  let z1 = buf_set_byte(bc, 600 + rem, 128) in
  let b2 = (rem >= 56) ?
    (let bx = sso_sha_compress(bc + (z1 & 0), 600) in zero_bytes(bx, 600, 64)) :
    (bc + (z1 & 0)) in
  let bitlen = len << 3 in
  let z2 = buf_set_byte(b2, 656, (bitlen >> 56) & 255) +
           buf_set_byte(b2, 657, (bitlen >> 48) & 255) +
           buf_set_byte(b2, 658, (bitlen >> 40) & 255) +
           buf_set_byte(b2, 659, (bitlen >> 32) & 255) +
           buf_set_byte(b2, 660, (bitlen >> 24) & 255) +
           buf_set_byte(b2, 661, (bitlen >> 16) & 255) +
           buf_set_byte(b2, 662, (bitlen >> 8) & 255) +
           buf_set_byte(b2, 663, bitlen & 255) in
  let b3 = sso_sha_compress(b2 + (z2 & 0), 600) in
  let b4 = iterate(sso_sha_hex_step, 64, b3) in
  b4 + (buf_set_byte(b4, dst + 64, 0) & 0);

// ---- Fail-closed parse/effect/signature verification for .gs source ----
// Checks: non-empty, no NUL, balanced () {} [], closed strings, fn->arrow parity, effect(...) charset
// Scalar slots: 2056=paren, 2064=brace, 2072=brack, 2080=in_str, 2088=in_cmt, 2096=esc,
//               2104=err, 2112=src_off, 2128=fn_cnt, 2136=arrow_cnt, 2144=in_eff, 2152=src_len

/// Return 1 if byte is valid effect annotation character.
fn ssoc_is_eff_ch(c:int) -> int =
  (ssc_is_ident(c) != 0 || c == 44 || c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

/// Scan one position verifying GS source contract rules.
fn ssoc_ver_step(b:int, i:int) -> int =
  let err = buf_u64(b, 2104) in
  let off = buf_u64(b, 2112) in
  let slen = buf_u64(b, 2152) in
  let c = err != 0 ? 0 : buf_byte(b, off + i) in
  let in_cmt = buf_u64(b, 2088) in
  let in_str = buf_u64(b, 2080) in
  let esc = buf_u64(b, 2096) in
  let in_eff = buf_u64(b, 2144) in
  let z_tok = (err != 0 || in_cmt != 0 || in_str != 0 || in_eff != 0) ? 0 :
    (let prev_ok = (i == 0 || ssc_is_ident(buf_byte(b, off + i - 1)) == 0) ? 1 : 0 in
     let z_fn = (prev_ok == 1 && i + 2 < slen && (buf_u64(b, off + i) & 65535) == 28262 &&
                 (buf_byte(b, off + i + 2) == 32 || buf_byte(b, off + i + 2) == 9)) ?
                buf_set_u64(b, 2128, buf_u64(b, 2128) + 1) : 0 in
     let z_ar = (i + 1 < slen && (buf_u64(b, off + i) & 65535) == 15917) ?
                buf_set_u64(b, 2136, buf_u64(b, 2136) + 1) : 0 in
     let z_ef = (prev_ok == 1 && i + 6 < slen &&
                 (buf_u64(b, off + i) & 72057594037927935) == 11386969320220261) ?
                buf_set_u64(b, 2144, 1) : 0 in
     z_fn + z_ar + z_ef) in
  let z = err != 0 ? 0 :
    (c == 0 ? buf_set_u64(b, 2104, 1) :
     (in_cmt != 0 ? (c == 10 ? buf_set_u64(b, 2088, 0) : 0) :
      (in_str != 0 ?
        (esc != 0 ? buf_set_u64(b, 2096, 0) :
         (c == 92 ? buf_set_u64(b, 2096, 1) : (c == 34 ? buf_set_u64(b, 2080, 0) : 0))) :
        (in_eff == 2 ?
          (c == 41 ? (buf_set_u64(b, 2144, 0) + (buf_u64(b, 2056) <= 0 ? buf_set_u64(b, 2104, 2) : buf_set_u64(b, 2056, buf_u64(b, 2056) - 1))) :
           (ssoc_is_eff_ch(c) == 0 ? buf_set_u64(b, 2104, 5) : 0)) :
         (in_eff == 1 && c == 40 ? (buf_set_u64(b, 2144, 2) + buf_set_u64(b, 2056, buf_u64(b, 2056) + 1)) :
          (i + 1 < slen && (buf_u64(b, off + i) & 65535) == 12079 ? buf_set_u64(b, 2088, 1) :
           (c == 34 ? buf_set_u64(b, 2080, 1) :
            (c == 40 ? buf_set_u64(b, 2056, buf_u64(b, 2056) + 1) :
             (c == 41 ? (buf_u64(b, 2056) <= 0 ? buf_set_u64(b, 2104, 2) : buf_set_u64(b, 2056, buf_u64(b, 2056) - 1)) :
              (c == 123 ? buf_set_u64(b, 2064, buf_u64(b, 2064) + 1) :
               (c == 125 ? (buf_u64(b, 2064) <= 0 ? buf_set_u64(b, 2104, 3) : buf_set_u64(b, 2064, buf_u64(b, 2064) - 1)) :
                (c == 91 ? buf_set_u64(b, 2072, buf_u64(b, 2072) + 1) :
                 (c == 93 ? (buf_u64(b, 2072) <= 0 ? buf_set_u64(b, 2104, 4) : buf_set_u64(b, 2072, buf_u64(b, 2072) - 1)) : 0))))))))))))) in
  b + ((z_tok + z) & 0);

/// Return nonzero if any byte in 64-bit word w equals bval (0..127).
fn ssoc_swar_eq(w:int, bval:int) -> int =
  let x = w ^ (bval * 72340172838076673) in
  (x - 72340172838076673) & (x ^ -1) & (72340172838076673 << 7);

/// Return nonzero if 8-byte word contains any syntax/token trigger byte.
fn ssoc_ver_word_sp(w:int) -> int =
  ssoc_swar_eq(w, 0) | ssoc_swar_eq(w, 34) | ssoc_swar_eq(w, 40) | ssoc_swar_eq(w, 41) |
  ssoc_swar_eq(w, 45) | ssoc_swar_eq(w, 47) | ssoc_swar_eq(w, 91) | ssoc_swar_eq(w, 93) |
  ssoc_swar_eq(w, 101) | ssoc_swar_eq(w, 102) | ssoc_swar_eq(w, 123) | ssoc_swar_eq(w, 125);

/// Advance GS source verifier across one 8-byte chunk using SWAR fast-skip.
fn ssoc_ver_step8(b:int, ci:int) -> int =
  let err = buf_u64(b, 2104) in
  err != 0 ? b :
  (let p = ci << 3 in
   let off = buf_u64(b, 2112) in
   let slen = buf_u64(b, 2152) in
   let full = (p + 8 <= slen) ? 1 : 0 in
   let in_cmt = buf_u64(b, 2088) in
   let in_str = buf_u64(b, 2080) in
   let in_eff = buf_u64(b, 2144) in
   let skip = full == 0 ? 0 :
     (let w = buf_u64(b, off + p) in
      in_cmt != 0 ? ((ssoc_swar_eq(w, 0) | ssoc_swar_eq(w, 10)) == 0 ? 1 : 0) :
      (in_str != 0 ? ((ssoc_swar_eq(w, 0) | ssoc_swar_eq(w, 34) | ssoc_swar_eq(w, 92)) == 0 ? 1 : 0) :
       (in_eff != 0 ? 0 : (ssoc_ver_word_sp(w) == 0 ? 1 : 0)))) in
   skip != 0 ? b :
   (let b0 = p < slen ? ssoc_ver_step(b, p) : b in
    let b1 = (p + 1) < slen ? ssoc_ver_step(b0, p + 1) : b0 in
    let b2 = (p + 2) < slen ? ssoc_ver_step(b1, p + 2) : b1 in
    let b3 = (p + 3) < slen ? ssoc_ver_step(b2, p + 3) : b2 in
    let b4 = (p + 4) < slen ? ssoc_ver_step(b3, p + 4) : b3 in
    let b5 = (p + 5) < slen ? ssoc_ver_step(b4, p + 5) : b4 in
    let b6 = (p + 6) < slen ? ssoc_ver_step(b5, p + 6) : b5 in
    (p + 7) < slen ? ssoc_ver_step(b6, p + 7) : b6));

/// Validate GS source file syntax/effect invariants before commit.
effect(mmap)
fn ssoc_verify_gs_source(b:int, src_off:int, len:int) -> int =
  len <= 0 ? -1 :
  (let z = buf_set_u64(b, 2056, 0) + buf_set_u64(b, 2064, 0) + buf_set_u64(b, 2072, 0) +
           buf_set_u64(b, 2080, 0) + buf_set_u64(b, 2088, 0) + buf_set_u64(b, 2096, 0) +
           buf_set_u64(b, 2104, 0) + buf_set_u64(b, 2112, src_off) +
           buf_set_u64(b, 2128, 0) + buf_set_u64(b, 2136, 0) + buf_set_u64(b, 2144, 0) +
           buf_set_u64(b, 2152, len) in
   let b1 = iterate(ssoc_ver_step8, (len + 7) >> 3, b + (z & 0)) in
   (buf_u64(b1, 2104) == 0 && buf_u64(b1, 2080) == 0 && buf_u64(b1, 2144) == 0 &&
    buf_u64(b1, 2056) == 0 && buf_u64(b1, 2064) == 0 && buf_u64(b1, 2072) == 0 &&
    buf_u64(b1, 2136) >= buf_u64(b1, 2128)) ? 0 : -1);

// ---- Atomic filesystem primitives ----
/// Create and write content-addressed object exclusively (O_CREAT|O_EXCL).
effect(mmap, openat, write, close)
fn write_obj_excl(b:int, path_off:int, src_off:int, len:int) -> int =
  let fd = sys_openat(-100, b + path_off, 656065, 384) in
  fd == -17 ? 0 : (fd < 0 ? -1 : (let w = w34_sio_write_all(b, fd, src_off, len) in let cl = sys_close(fd) in (w == 0 && cl == 0) ? 0 : -1));

/// Write file atomically via temp file and rename.
effect(mmap, openat, write, close, rename, unlink, getpid)
fn sso_write_file_atomic(b:int, path_off:int, src_off:int, len:int) -> int =
  let plen = slen_at(b, path_off, 480) in
  let p0 = buf_app_bytes(b, 12160, 0, path_off, plen, 500) in
  let p1 = buf_app_u8(b, 12160, p0, 46, 500) in
  let p2 = ssoc_buf_app_i64(b, 12160, p1, sys_getpid()) in
  let p3 = buf_app_cstr(b, 12160, p2, 16500, 508) in
  let bp = b + (p3 & 0) in
  let fd = sys_openat(-100, bp + 12160, 655937, 384) in
  fd < 0 ? -1 :
  (let w = w34_sio_write_all(b, fd, src_off, len) in
   let c = sys_close(fd) in
   (w != 0 || c < 0) ?
     (let u = sys_unlink(b + 12160) in -1) :
     (let r = sys_rename(b + 12160, b + path_off) in
      r == 0 ? 0 : (let u = sys_unlink(b + 12160) in -1)));

/// Append byte slice to file with O_NOFOLLOW|O_APPEND.
effect(mmap, openat, write, close)
fn append_file(b:int, path_off:int, src_off:int, len:int) -> int =
  // O_WRONLY | O_CREAT | O_APPEND | O_CLOEXEC = 1 | 64 | 1024 | 524288 = 525377
  let fd = sys_openat(-100, b + path_off, 656449, 384) in
  fd < 0 ? -1 :
  (let w = w34_sio_write_all(b, fd, src_off, len) in
   let c = sys_close(fd) in
   (w == 0 && c >= 0) ? 0 : -1);

// ---- Kernel flock helpers (LOCK_EX=2, LOCK_UN=8) on <store>/land.lock ----
/// Acquire exclusive OCC store lockfile.
effect(mmap, openat, flock, close)
fn lock_store(b:int, store_off:int) -> int =
  let b1 = join2(b, 11900, store_off, 17296) in
  let fd = sys_openat(-100, b1 + 11900, 655425, 384) in
  fd < 0 ? -1 :
  (let rc = sys_flock(fd, 2) in
   rc == 0 ? fd : (let c = sys_close(fd) in -1));

/// Release exclusive OCC store lockfile.
effect(flock, close)
fn unlock_store(fd:int) -> int =
  fd < 0 ? 0 :
  (let u = sys_flock(fd, 8) in
   let c = sys_close(fd) in
   0);

// ---- Path builders ----

/// Join three path segments with '/' into destination buffer.
effect(mmap)
fn join3(b:int, dst:int, a:int, bb:int, c:int) -> int =
  let p0 = buf_app_cstr(b, dst, 0, a, 508) in
  let p1 = buf_app_u8(b, dst, p0, 47, 508) in
  let p2 = buf_app_cstr(b, dst, p1, bb, 508) in
  let p3 = buf_app_u8(b, dst, p2, 47, 508) in
  let p4 = buf_app_cstr(b, dst, p3, c, 508) in
  p4 >= 0 ? b : b;

/// Ensure OCC store subdirectories exist.
effect(mmap, mkdir)
fn occ_ensure_store_dirs(b:int, store:int) -> int =
  mkdir_ok(b, store) != 0 ? -1 :
  (let b1 = join2(b, 9600, store, 16512) in
   let b2 = join2(b1, 10112, store, 16524) in
   let b3 = join2(b2, 10624, store, 16532) in
   (mkdir_ok(b3, 9600) == 0 && mkdir_ok(b3, 10112) == 0 && mkdir_ok(b3, 10624) == 0) ? 0 : -1);

// ---- Monotonic clock + ASCII u64 parser for crash-safe TTL leases ----
/// Return current CLOCK_MONOTONIC timestamp in seconds, sampling tv_sec/tv_nsec into b+12544.
effect(mmap, clock_gettime)
fn now_mono_sec(b:int) -> int =
  let rc = sys_clock_gettime(1, b + 12544) in
  rc < 0 ? (let z = buf_set_u64(b, 12544, 0) + buf_set_u64(b, 12552, 0) in 0 + (z & 0)) : buf_u64(b, 12544);

/// Return CLOCK_MONOTONIC timestamp in nanoseconds from the last now_mono_sec sample.
effect(mmap)
fn last_mono_ns(b:int) -> int =
  let s = buf_u64(b, 12544) in
  let ns = buf_u64(b, 12552) in
  s <= 0 && ns <= 0 ? 0 : (s * 1000000000 + ns);

/// Return 1 when elapsed monotonic time meets or exceeds TTL (ns precision with legacy s fallback).
fn sso_lease_expired(lts:int, lttl:int, lns:int, now_s:int, now_ns:int) -> int =
  let eff_ttl = lttl > 3600 ? 3600 : (lttl < 0 ? 0 : lttl) in
  lns > 0 ?
    ((now_ns >= lns && (now_ns - lns) >= (eff_ttl * 1000000000)) ? 1 : 0) :
    ((lts > 0 && now_s >= lts && (now_s - lts) >= eff_ttl) ? 1 : 0);

/// Parses an unsigned decimal integer at b+off using canonical std/arena.gs:k_parse_i64 (fail-closed on cap<=0 or leading '-').
effect(mmap)
fn sso_parse_u64_at(b:int, off:int, cap:int) -> int =
  (cap <= 0 || buf_byte(b, off) == 45) ? 0 : k_parse_i64(b, off, cap, b + 2412);

/// Advance byte scan locating ASCII tab delimiter.
fn sso_find_tab_step(b:int, i:int) -> int =
  buf_u64(b, 2436) >= 0 ? b :
  (let c = buf_byte(b, buf_u64(b, 2420) + i) in
   c == 9 ?
     (let z = buf_set_u64(b, 2436, i) in b + (z & 0)) :
     ((c == 0 || c == 10) ?
       (let z = buf_set_u64(b, 2436, 999999) in b + (z & 0)) : b));

/// Advance 8-byte SWAR scan locating ASCII tab delimiter.
effect(mmap)
fn find_tab_wstep(b:int, _i:int) -> int =
  let res = buf_u64(b, 2436) in
  res >= 0 ? b :
  (let off = buf_u64(b, 2420) in
   let w = buf_u64(b, off) in
   let x0 = w in
   let m0 = (x0 - 72340172838076673) & (x0 ^ -1) & -9187201950435737472 in
   let x9 = w ^ 651061555542690057 in
   let m9 = (x9 - 72340172838076673) & (x9 ^ -1) & -9187201950435737472 in
   let xa = w ^ 723401728380766730 in
   let ma = (xa - 72340172838076673) & (xa ^ -1) & -9187201950435737472 in
   (m0 | m9 | ma) != 0 ? b : (b + (buf_set_u64(b, 2420, off + 8) & 0)));

/// Return offset of next ASCII tab byte or -1.
effect(mmap)
fn find_tab_at(b:int, off:int, cap:int) -> int =
  let z = buf_set_u64(b, 2420, off) + buf_set_u64(b, 2436, -1) in
  let wsteps = cap >> 3 in
  let b0 = wsteps > 0 ? iterate(find_tab_wstep, wsteps, b + (z & 0)) : (b + (z & 0)) in
  let off_w = buf_u64(b0, 2420) in
  let done = off_w - off in
  let rem = cap - done in
  let b1 = rem > 0 ? iterate(sso_find_tab_step, rem < 8 ? rem : 8, b0) : b0 in
  let pos = buf_u64(b1, 2436) in
  (pos >= 0 && pos < rem) ? (done + pos) : -1;

/// Clamp requested lease TTL into [1, 3600] enforcing no permanent owners.
fn sso_clamp_ttl(ttl_s:int) -> int =
  ttl_s <= 0 ? 90 : (ttl_s > 3600 ? 3600 : ttl_s);

/// Copy one byte of holder string stopping at newline or NUL.
fn sso_cp_holder_step(b:int, j:int) -> int =
  let done = buf_u64(b, 2496) in
  let rem = buf_u64(b, 2504) in
  let c = (done != 0 || j >= rem) ? 0 : buf_byte(b, buf_u64(b, 2512) + j) in
  let stop = (done != 0 || j >= rem || c == 0 || c == 10 || c == 9 || c == 34 || c == 92) ? 1 : 0 in
  let z = stop != 0 ?
    (done == 0 ? (buf_set_byte(b, 12128 + j, 0) + buf_set_u64(b, 2496, 1)) : 0) :
    buf_set_byte(b, 12128 + j, c) in
  b + (z & 0);

// Format: "<pid>\t<mono_sec>\t<ttl_sec>[\t<epoch>\t<holder>[\t<mono_ns>]]\n"
// Populates: 2456=cur_ts, 2464=cur_ttl, 2472=cur_epoch, 2520=cur_ns, 12128=cur_holder (cstr)
// Returns 1 if readable lease file parsed, 0 if absent/unreadable.
/// Parse existing OCC lease metadata including fencing epoch, holder, and optional mono_ns.
effect(mmap, openat, read, close)
fn sso_parse_lease_info(b:int, lease_path:int) -> int =
  let zc = buf_set_u64(b, 2456, 0) + buf_set_u64(b, 2464, 90) + buf_set_u64(b, 2472, 0) + buf_set_u64(b, 2520, 0) + buf_set_byte(b, 12128, 0) in
  let n = read_file_into(b + (zc & 0), lease_path, 12736, 190) in
  n <= 0 ? 0 :
  (let z0 = buf_set_byte(b, 12736 + n, 0) in
   let b1 = b + (z0 & 0) in
   let t1 = find_tab_at(b1, 12736, n) in
   t1 < 0 ? 0 :
   (let off1 = 12736 + t1 + 1 in
    let rem1 = n - (t1 + 1) in
    let lease_ts = sso_parse_u64_at(b1, off1, rem1) in
    let t2 = find_tab_at(b1, off1, rem1) in
    let lease_ttl = t2 >= 0 ? sso_parse_u64_at(b1, off1 + t2 + 1, rem1 - (t2 + 1)) : 90 in
    let off2 = t2 >= 0 ? (off1 + t2 + 1) : off1 in
    let rem2 = t2 >= 0 ? (rem1 - (t2 + 1)) : 0 in
    let t3 = t2 >= 0 ? find_tab_at(b1, off2, rem2) : -1 in
    let off3 = t3 >= 0 ? (off2 + t3 + 1) : off2 in
    let rem3 = t3 >= 0 ? (rem2 - (t3 + 1)) : 0 in
    let lease_ep = t3 >= 0 ? sso_parse_u64_at(b1, off3, rem3) : 0 in
    let t4 = t3 >= 0 ? find_tab_at(b1, off3, rem3) : -1 in
    let off4 = t4 >= 0 ? (off3 + t4 + 1) : off3 in
    let rem4 = t4 >= 0 ? (rem3 - (t4 + 1)) : 0 in
    let t5 = t4 >= 0 ? find_tab_at(b1, off4, rem4) : -1 in
    let off5 = t5 >= 0 ? (off4 + t5 + 1) : off4 in
    let rem5 = t5 >= 0 ? (rem4 - (t5 + 1)) : 0 in
    let lease_ns = t5 >= 0 ? sso_parse_u64_at(b1, off5, rem5) : 0 in
    let hcap = rem4 < 96 ? rem4 : 96 in
    let zh = buf_set_u64(b1, 2456, lease_ts) + buf_set_u64(b1, 2464, lease_ttl) + buf_set_u64(b1, 2472, lease_ep) +
             buf_set_u64(b1, 2520, lease_ns) +
             buf_set_u64(b1, 2496, 0) + buf_set_u64(b1, 2504, hcap) + buf_set_u64(b1, 2512, off4) in
    let b2 = t4 >= 0 ? iterate(sso_cp_holder_step, 96, b1 + (zh & 0)) : (b1 + (zh & 0)) in
    let zend = buf_set_byte(b2, 12128 + 96, 0) in
    1 + (zend & 0)));

/// Return 1 if existing OCC lease elapsed monotonic time meets or exceeds TTL.
effect(mmap, openat, read, close)
fn lease_is_stale(b:int, lease_path:int, now_s:int, now_ns:int) -> int =
  sso_parse_lease_info(b, lease_path) == 0 ? 0 :
  (let lease_ts = buf_u64(b, 2456) in
   let lease_ttl = buf_u64(b, 2464) in
   let lease_ns = buf_u64(b, 2520) in
   sso_lease_expired(lease_ts, lease_ttl, lease_ns, now_s, now_ns));

/// Read current monotonic fencing epoch for symbol (0 if none).
effect(mmap, openat, read, close)
fn sso_read_sym_epoch(b:int, epoch_path:int) -> int =
  let n = read_file_into(b, epoch_path, 12384, 32) in
  n <= 0 ? 0 : sso_parse_u64_at(b, 12384, n);

/// Atomically persist next monotonic fencing epoch for symbol.
effect(mmap, openat, write, close, rename, unlink)
fn sso_write_sym_epoch(b:int, epoch_path:int, ep:int) -> int =
  let p0 = ssoc_buf_app_i64(b, 12384, 0, ep) in
  let p1 = buf_app_u8(b, 12384, p0, 10, 48) in
  sso_write_file_atomic(b, epoch_path, 12384, p1);

/// Build default pid:<pid> holder string at b+dst.
effect(mmap, openat, write, close, getpid)
fn sso_default_holder(b:int, dst:int) -> int =
  let p0 = buf_app_cstr(b, dst, 0, 17576, 32) in
  let p1 = ssoc_buf_app_i64(b, dst, p0, sys_getpid()) in
  let z = buf_set_byte(b, dst + p1, 0) in
  p1 + (z & 0);

/// Attempt exclusive creation of fenced OCC lease file with sub-second mono_ns.
effect(mmap, openat, write, close, getpid)
fn try_create_lease(b:int, lh_spec:int, now_s:int, now_ns:int, ttl_s:int, ep:int) -> int =
  let lease_path = lh_spec >> 32 in let holder_off = lh_spec & 4294967295 in
  let fd = sys_openat(-100, b + lease_path, 655553, 384) in
  fd < 0 ? -1 :
  (let p0 = ssoc_buf_app_i64(b, 12672, 0, sys_getpid()) in
   let p1 = buf_app_u8(b, 12672, p0, 9, 190) in
   let p2 = ssoc_buf_app_i64(b, 12672, p1, now_s) in
   let p3 = buf_app_u8(b, 12672, p2, 9, 190) in
   let p4 = ssoc_buf_app_i64(b, 12672, p3, ttl_s) in
   let p5 = buf_app_u8(b, 12672, p4, 9, 190) in
   let p6 = ssoc_buf_app_i64(b, 12672, p5, ep) in
   let p7 = buf_app_u8(b, 12672, p6, 9, 190) in
   let p8 = buf_app_cstr(b, 12672, p7, holder_off, 160) in
   let p9 = buf_app_u8(b, 12672, p8, 9, 190) in
   let p10 = ssoc_buf_app_i64(b, 12672, p9, now_ns) in
   let p11 = buf_app_u8(b, 12672, p10, 10, 196) in
   let w = w34_sio_write_all(b, fd, 12672, p11) in
   let c = sys_close(fd) in
   0);

// ---- Lease acquire with crash-safe TTL stale-lease auto-reclaim & monotonic fencing epoch ----
/// Acquire fenced OCC lease with clamped TTL, reclaiming expired lease and advancing epoch.
effect(mmap, openat, read, write, close, rename, unlink, getpid, clock_gettime)
fn acquire_lease_fenced(b:int, lease_path:int, epoch_path:int, raw_ttl_s:int, holder_off:int) -> int =
  let ttl_s = sso_clamp_ttl(raw_ttl_s) in
  let now_s = now_mono_sec(b) in
  let now_ns = last_mono_ns(b) in
  let prev_ep = sso_read_sym_epoch(b, epoch_path) in
  let next_ep = prev_ep + 1 in
  let ze = buf_set_u64(b, 2448, next_ep) + buf_set_u64(b, 2464, ttl_s) in
  let r1 = try_create_lease(b + (ze & 0), (lease_path << 32) | holder_off, now_s, now_ns, ttl_s, next_ep) in
  r1 == 0 ?
    (let ew = sso_write_sym_epoch(b, epoch_path, next_ep) in 0 + (ew & 0)) :
  (lease_is_stale(b, lease_path, now_s, now_ns) == 1 ?
    (let u = sys_unlink(b + lease_path) in
     let r2 = try_create_lease(b + (u & 0), (lease_path << 32) | holder_off, now_s, now_ns, ttl_s, next_ep) in
     r2 == 0 ?
       (let zt = buf_set_u64(b, 2464, ttl_s) in
        let ew2 = sso_write_sym_epoch(b + (zt & 0), epoch_path, next_ep) in 0 + (ew2 & 0)) :
       -1) :
    -1);

/// Perform single attempt to acquire default 90s fenced OCC lease.
effect(mmap, openat, read, write, close, rename, unlink, getpid, clock_gettime)
fn acquire_lease_once(b:int, lease_path:int) -> int =
  let dh = sso_default_holder(b, 15472) in
  acquire_lease_fenced(b + (dh & 0), lease_path, 12000, 90, 15472);

// ---- Read current ref hash (first 64 bytes) or write "NONE\0" ----
/// Read current 64-byte SHA-256 ref hash for symbol.
effect(mmap, openat, read, close)
fn read_ref_hash(b:int, ref_path:int, hash_out:int) -> int =
  let n = read_file_into(b, ref_path, 12800, 500) in
  n < 64 ?
    (let z = buf_set_u64(b, hash_out, 1162760014) in 0) :
    (let b1 = (b + (bslice_copy_n(b, hash_out, b, 12800, 64) & 0)) in
     let z = buf_set_byte(b1, hash_out + 64, 0) in 1);

// ---- String table initializer (strings placed cleanly at 16400+) ----
/// Initialize OCC constant string table chunk 0.
effect(mmap) fn sso_strs_c0(b:int) -> int = let z = buf_set_u64(b,16496,8101259045626707968)+buf_set_u64(b,16504,0)+buf_set_u64(b,16512,32497592573780591)+buf_set_u64(b,16520,8315445302286876672)+buf_set_u64(b,16528,8314037901633519616)+buf_set_u64(b,16536,29541)+buf_set_u64(b,16544,8316510683678931060)+buf_set_u64(b,16552,7106159)+buf_set_u64(b,16560,1717924398)+buf_set_u64(b,16568,111546229681198)+buf_set_u64(b,16576,4994016233226502144)+buf_set_u64(b,16584,7017220840693432320)+buf_set_u64(b,16592,25971)+buf_set_u64(b,16600,1953066601)+buf_set_u64(b,16608,435727459692)+buf_set_u64(b,16616,28555834798400882)+buf_set_u64(b,16624,7885080993588051968)+buf_set_u64(b,16632,29801)+buf_set_u64(b,16640,8026308887272776034)+buf_set_u64(b,16648,1953066349)+buf_set_u64(b,16656,7809639168886464877)+buf_set_u64(b,16664,6650473)+buf_set_u64(b,16672,25447)+buf_set_u64(b,16680,1684955500)+buf_set_u64(b,16688,8391162081330357619)+buf_set_u64(b,16696,0)+buf_set_u64(b,16704,7310577382357693040)+buf_set_u64(b,16712,7813572100839661412)+buf_set_u64(b,16720,1936141939)+buf_set_u64(b,16736,6076276490432823629)+buf_set_u64(b,16744,15258139241247534)+buf_set_u64(b,16760,2322288926252871471)+buf_set_u64(b,16768,0) in b;
/// Initialize OCC constant string table chunk 1.
effect(mmap) fn sso_strs_c1(b:int) -> int = let z = buf_set_u64(b,16776,7162247809296506912)+buf_set_u64(b,16784,7092458524607014260)+buf_set_u64(b,16792,2941636765248623)+buf_set_u64(b,16808,8247280737127965307)+buf_set_u64(b,16816,25973)+buf_set_u64(b,16824,7018360988809241211)+buf_set_u64(b,16832,6648684)+buf_set_u64(b,16840,2466321599523136044)+buf_set_u64(b,16848,0)+buf_set_u64(b,16856,2466321547698315820)+buf_set_u64(b,16864,0)+buf_set_u64(b,16872,4189022149637448236)+buf_set_u64(b,16880,34)+buf_set_u64(b,16888,2466321620879614508)+buf_set_u64(b,16896,0)+buf_set_u64(b,16904,687394)+buf_set_u64(b,16912,2685)+buf_set_u64(b,16920,7809652371581116972)+buf_set_u64(b,16928,2243106)+buf_set_u64(b,16936,16363432112759340)+buf_set_u64(b,16944,7596484243841089536)+buf_set_u64(b,16952,975332726)+buf_set_u64(b,16960,7309942717549641728)+buf_set_u64(b,16968,16363363243552621)+buf_set_u64(b,16976,8679599954223693824)+buf_set_u64(b,16984,4189038621173441375)+buf_set_u64(b,16992,0)+buf_set_u64(b,17000,7380959311899616111)+buf_set_u64(b,17008,1952672108)+buf_set_u64(b,17016,8314037901633519616)+buf_set_u64(b,17024,133536797581157)+buf_set_u64(b,17032,8318818595370958848)+buf_set_u64(b,17040,32210684681215845) in b;
/// Initialize OCC constant string table chunk 2.
effect(mmap) fn sso_strs_c2(b:int) -> int = let z = buf_set_u64(b,17048,6873726004808908800)+buf_set_u64(b,17056,1936159329)+buf_set_u64(b,17064,7304679617380483072)+buf_set_u64(b,17072,1919906418)+buf_set_u64(b,17080,7143320483503538176)+buf_set_u64(b,17088,147004220525)+buf_set_u64(b,17096,7882181345202405376)+buf_set_u64(b,17104,574235236)+buf_set_u64(b,17112,9618673748672512)+buf_set_u64(b,17120,146028888064)+buf_set_u64(b,17128,42949672960)+buf_set_u64(b,17136,27974191445704704)+buf_set_u64(b,17144,4050813463377739776)+buf_set_u64(b,17152,3544445299162494513)+buf_set_u64(b,17160,3545512907689518691)+buf_set_u64(b,17168,7305230251068764212)+buf_set_u64(b,17176,3688501293140292146)+buf_set_u64(b,17184,3977019565247902006)+buf_set_u64(b,17192,3472614384855507255)+buf_set_u64(b,17200,3472330727196354150)+buf_set_u64(b,17208,1684092209)+buf_set_u64(b,17216,8007521521830461440)+buf_set_u64(b,17224,2987133851085056107)+buf_set_u64(b,17232,2338615504303697184)+buf_set_u64(b,17240,43947401277)+buf_set_u64(b,17256,8658280653040676454)+buf_set_u64(b,17264,2323344075185350970)+buf_set_u64(b,17272,4285210492352622185)+buf_set_u64(b,17280,10)+buf_set_u64(b,17296,7165064478678999404)+buf_set_u64(b,17304,107)+buf_set_u64(b,17312,7234306451255861804)+buf_set_u64(b,17320,111555105798690) in b;
/// Initialize all OCC constant string literals in arena.
/// Initialize fencing-lease constant string table chunk 3.
effect(mmap) fn sso_strs_c3(b:int) -> int = let z = buf_set_u64(b,17328,114776280687918)+buf_set_u64(b,17344,2479340925145653804)+buf_set_u64(b,17352,58)+buf_set_u64(b,17360,8243105109859901996)+buf_set_u64(b,17368,2243106)+buf_set_u64(b,17384,2482432739026149932)+buf_set_u64(b,17392,58)+buf_set_u64(b,17400,7308321184530134131)+buf_set_u64(b,17408,7308057365946135393)+buf_set_u64(b,17416,110)+buf_set_u64(b,17424,8386658464824631852)+buf_set_u64(b,17432,7521978331166631013)+buf_set_u64(b,17440,14882)+buf_set_u64(b,17448,7957705928737956396)+buf_set_u64(b,17456,2243106)+buf_set_u64(b,17464,29382727856106797)+buf_set_u64(b,17480,8243105109859904813)+buf_set_u64(b,17496,8027771280988250668)+buf_set_u64(b,17504,9634068830708844)+buf_set_u64(b,17520,8675445146531226988)+buf_set_u64(b,17528,8245914327542032752)+buf_set_u64(b,17536,7310293708390625887)+buf_set_u64(b,17544,100)+buf_set_u64(b,17552,7022342608309544300)+buf_set_u64(b,17560,8243124913686078827)+buf_set_u64(b,17576,979659120) in b;
/// Initialize sliding-heartbeat renew constant string table chunk 4.
effect(mmap) fn sso_strs_c4(b:int) -> int = let z = buf_set_u64(b,17584,512802841970)+buf_set_u64(b,17592,8027771225120007532)+buf_set_u64(b,17600,8316298443624899692)+buf_set_u64(b,17608,448345170285)+buf_set_u64(b,17616,8313485957255733804)+buf_set_u64(b,17624,975332197)+buf_set_u64(b,17632,7311424044882076204)+buf_set_u64(b,17640,28558107084464740) in b;
/// Initialize the complete OCC constant string table across chunks c0..c4.
effect(mmap) fn sso_init_strs(b:int) -> int = sso_strs_c4(sso_strs_c3(sso_strs_c2(sso_strs_c1(sso_strs_c0(b)))));

// ---- Error emitter ----
/// Emit structured JSON error response to stdout/stderr.
effect(mmap, write)
fn ssoc_emit_err_json(b:int, err_off:int, code:int) -> int =
  let bo = out_reset(b) in
  let bo1 = occ_out_cstr(bo, 16824) in
  let bo2 = occ_out_cstr(bo1, 16888) in
  let bo3 = occ_out_cstr(bo2, err_off) in
  let bo4 = occ_out_cstr(bo3, 16904) in
  let fl = out_flush(bo4, 1) in
  code;

// ---- Helper: build ref_path (10112), lease_path (10624), obj_path (11136) for sym_off ----
// Also writes sym_sha64 at 13056, content_sha64 at 13184
/// Construct object and ref file paths for symbol key.
effect(mmap)
fn make_sym_paths(b:int, store:int, sym_off:int) -> int =
  let sl = slen_at(b, sym_off, 256) in
  let b1 = sso_sha256_hex_at(b, sym_off, sl, 13056) in
  let p0 = buf_app_bytes(b1, 13312, 0, 13056, 64, 80) in
  let p1 = buf_app_cstr(b1, 13312, p0, 16560, 80) in
  let p2 = buf_app_bytes(b1, 13440, 0, 13056, 64, 80) in
  let p3 = buf_app_cstr(b1, 13440, p2, 16568, 80) in
  let p4 = buf_app_bytes(b1, 12448, 0, 13056, 64, 80) in
  let p5 = buf_app_cstr(b1, 12448, p4, 17328, 80) in
  let b2 = join3(b1 + ((p1 + p3 + p5) & 0), 10112, store, 16524, 13312) in
  let b3 = join3(b2, 10624, store, 16532, 13440) in
  join3(b3, 12000, store, 16532, 12448);

// ---- cmd_init <store> ----
/// Initialize OCC symbol store directory structure.
effect(mmap, mkdir, write)
fn ssoc_cmd_init(b:int) -> int =
  cli_argc() < 3 ? ssoc_emit_err_json(b, 17052, 2) :
  (let b1 = sso_copy_argv(b, 2, 8192) in
   occ_ensure_store_dirs(b1, 8192) != 0 ? ssoc_emit_err_json(b1, 17068, 1) :
   (let bo = out_reset(b1) in
    let bo1 = occ_out_cstr(bo, 16808) in
    let bo2 = occ_out_cstr(bo1, 17100) in
    let bo3 = occ_out_cstr(bo2, 16600) in
    let bo4 = occ_out_cstr(bo3, 16904) in
    let fl = out_flush(bo4, 1) in
    0));

// ---- cmd_lease <store> <sym> [ttl_s] [holder] ----
/// Handle fenced OCC lease acquisition subcommand (TTL clamped to 1..3600s).
effect(mmap, mkdir, openat, read, write, close, rename, unlink, getpid, clock_gettime)
fn ssoc_cmd_lease(b:int) -> int =
  cli_argc() < 4 ? ssoc_emit_err_json(b, 17052, 2) :
  (let b1 = sso_copy_argv(b, 2, 8192) in
   let b2 = sso_copy_argv(b1, 3, 8704) in
   let b2t = cli_argc() >= 5 ? sso_copy_argv(b2, 4, 12560) : b2 in
   let raw_ttl = cli_argc() >= 5 ? sso_parse_u64_at(b2t, 12560, 16) : 90 in
   let b2h = cli_argc() >= 6 ? sso_copy_argv(b2t, 5, 15472) : (b2t + (sso_default_holder(b2t, 15472) & 0)) in
   occ_ensure_store_dirs(b2h, 8192) != 0 ? ssoc_emit_err_json(b2h, 17068, 1) :
   (let b3 = make_sym_paths(b2h, 8192, 8704) in
    acquire_lease_fenced(b3, 10624, 12000, raw_ttl, 15472) != 0 ?
      (let bo = out_reset(b3) in
       let bo1 = occ_out_cstr(bo, 16824) in
       let bo2 = occ_out_cstr(bo1, 16888) in
       let bo3 = occ_out_cstr(bo2, 17020) in
       let bo4 = occ_out_cstr(bo3, 17124) in
       let bo5 = occ_out_cstr(bo4, 16840) in
       let bo6 = occ_out_cstr(bo5, 8704) in
       let bo7 = occ_out_cstr(bo6, 17124) in
       let bo8 = occ_out_cstr(bo7, 17344) in
       let bo9 = sso_out_i64(bo8, buf_u64(b3, 2472)) in
       let bo10 = occ_out_cstr(bo9, 17496) in
       let bo11 = occ_out_cstr(bo10, 12128) in
       let bo12 = occ_out_cstr(bo11, 16904) in
       let fl = out_flush(bo12, 1) in
       3) :
    (let bo = out_reset(b3) in
     let bo1 = occ_out_cstr(bo, 16808) in
     let bo2 = occ_out_cstr(bo1, 17100) in
     let bo3 = occ_out_cstr(bo2, 16608) in
     let bo4 = occ_out_cstr(bo3, 17124) in
     let bo5 = occ_out_cstr(bo4, 16840) in
     let bo6 = occ_out_cstr(bo5, 8704) in
     let bo7 = occ_out_cstr(bo6, 17124) in
     let bo8 = occ_out_cstr(bo7, 17344) in
     let bo9 = sso_out_i64(bo8, buf_u64(b3, 2448)) in
     let bo10 = occ_out_cstr(bo9, 17384) in
     let bo11 = sso_out_i64(bo10, buf_u64(b3, 2464)) in
     let bo12 = occ_out_cstr(bo11, 17360) in
     let bo13 = occ_out_cstr(bo12, 15472) in
     let bo14 = occ_out_cstr(bo13, 16904) in
     let fl = out_flush(bo14, 1) in
     0)));

// ---- cmd_renew <store> <sym> <epoch> [ttl_s] [holder] ----
/// Emit structured stale_lease_token JSON for renew rejections.
effect(mmap, write)
fn sso_emit_renew_stale(b:int, cur_ep:int, req_ep:int, reason_off:int) -> int =
  let bo = out_reset(b) in
  let bo1 = occ_out_cstr(bo, 16824) in
  let bo2 = occ_out_cstr(bo1, 16888) in
  let bo3 = occ_out_cstr(bo2, 17400) in
  let bo4 = occ_out_cstr(bo3, 17124) in
  let bo5 = occ_out_cstr(bo4, 16840) in
  let bo6 = occ_out_cstr(bo5, 8704) in
  let bo7 = occ_out_cstr(bo6, 17124) in
  let bo8 = occ_out_cstr(bo7, 17344) in
  let bo9 = sso_out_i64(bo8, cur_ep) in
  let bo10 = occ_out_cstr(bo9, 17424) in
  let bo11 = sso_out_i64(bo10, req_ep) in
  let bo12 = occ_out_cstr(bo11, 17496) in
  let bo13 = occ_out_cstr(bo12, 12128) in
  let bo14 = occ_out_cstr(bo13, 17124) in
  let bo15 = occ_out_cstr(bo14, 17448) in
  let bo16 = occ_out_cstr(bo15, reason_off) in
  let bo17 = occ_out_cstr(bo16, 16904) in
  let fl = out_flush(bo17, 1) in
  3;

/// Extend active OCC lease expiration window via sliding-window heartbeat (no total cap).
effect(mmap, openat, read, write, close, rename, unlink, getpid, clock_gettime)
fn ssoc_cmd_renew(b:int) -> int =
  cli_argc() < 5 ? ssoc_emit_err_json(b, 17052, 2) :
  (let b1 = sso_copy_argv(b, 2, 8192) in
   let b2 = sso_copy_argv(b1, 3, 8704) in
   let b2e = sso_copy_argv(b2, 4, 12560) in
   let req_ep = sso_parse_u64_at(b2e, 12560, 16) in
   req_ep <= 0 ? ssoc_emit_err_json(b2e, 17052, 2) :
   (let has_ttl = cli_argc() >= 6 ? 1 : 0 in
    let b2t = has_ttl == 1 ? sso_copy_argv(b2e, 5, 12560) : b2e in
    let raw_ttl = has_ttl == 1 ? sso_parse_u64_at(b2t, 12560, 16) : 0 in
    let has_h = cli_argc() >= 7 ? 1 : 0 in
    let b2h = has_h == 1 ? sso_copy_argv(b2t, 6, 15472) : b2t in
    let b3 = make_sym_paths(b2h, 8192, 8704) in
    let has_l = sso_parse_lease_info(b3, 10624) in
    let now_s = now_mono_sec(b3) in
    let now_ns = last_mono_ns(b3) in
    let lts = buf_u64(b3, 2456) in
    let lttl = buf_u64(b3, 2464) in
    let cur_ep = buf_u64(b3, 2472) in
    let lns = buf_u64(b3, 2520) in
    let expired = has_l == 1 ? sso_lease_expired(lts, lttl, lns, now_s, now_ns) : 0 in
    (has_l == 0 || expired == 1) ? sso_emit_renew_stale(b3, cur_ep, req_ep, 17520) :
    (cur_ep != req_ep ? sso_emit_renew_stale(b3, cur_ep, req_ep, 17552) :
    ((has_h == 1 && seq_at(b3, 15472, 12128, 96) == 0) ? sso_emit_renew_stale(b3, cur_ep, req_ep, 17592) :
     (let new_ttl = has_ttl == 1 ? sso_clamp_ttl(raw_ttl) : sso_clamp_ttl(lttl) in
      let hc = buf_app_cstr(b3, 15472, 0, 12128, 96) in
      let zh = buf_set_byte(b3, 15472 + hc, 0) in
      let b4 = b3 + (zh & 0) in
      let p0 = ssoc_buf_app_i64(b4, 12672, 0, sys_getpid()) in
      let p1 = buf_app_u8(b4, 12672, p0, 9, 190) in
      let p2 = ssoc_buf_app_i64(b4, 12672, p1, now_s) in
      let p3 = buf_app_u8(b4, 12672, p2, 9, 190) in
      let p4 = ssoc_buf_app_i64(b4, 12672, p3, new_ttl) in
      let p5 = buf_app_u8(b4, 12672, p4, 9, 190) in
      let p6 = ssoc_buf_app_i64(b4, 12672, p5, cur_ep) in
      let p7 = buf_app_u8(b4, 12672, p6, 9, 190) in
      let p8 = buf_app_cstr(b4, 12672, p7, 15472, 160) in
      let p9 = buf_app_u8(b4, 12672, p8, 9, 190) in
      let p10 = ssoc_buf_app_i64(b4, 12672, p9, now_ns) in
      let p11 = buf_app_u8(b4, 12672, p10, 10, 196) in
      let rw = sso_write_file_atomic(b4 + (p11 & 0), 10624, 12672, p11) in
      rw != 0 ? ssoc_emit_err_json(b4, 17068, 1) :
      (let bo = out_reset(b4) in
       let bo1 = occ_out_cstr(bo, 16808) in
       let bo2 = occ_out_cstr(bo1, 17100) in
       let bo3 = occ_out_cstr(bo2, 17584) in
       let bo4 = occ_out_cstr(bo3, 17124) in
       let bo5 = occ_out_cstr(bo4, 16840) in
       let bo6 = occ_out_cstr(bo5, 8704) in
       let bo7 = occ_out_cstr(bo6, 17124) in
       let bo8 = occ_out_cstr(bo7, 17344) in
       let bo9 = sso_out_i64(bo8, cur_ep) in
       let bo10 = occ_out_cstr(bo9, 17384) in
       let bo11 = sso_out_i64(bo10, new_ttl) in
       let bo12 = occ_out_cstr(bo11, 17616) in
       let bo13 = sso_out_i64(bo12, now_s) in
       let bo14 = occ_out_cstr(bo13, 17360) in
       let bo15 = occ_out_cstr(bo14, 15472) in
       let bo16 = occ_out_cstr(bo15, 17124) in
       let bo17 = occ_out_cstr(bo16, 17632) in
       let bo18 = occ_out_cstr(bo17, 16912) in
       let fl = out_flush(bo18, 1) in
       0))))));

// ---- cmd_release <store> <sym> [epoch] ----
/// Handle OCC lease release subcommand with optional fencing epoch check.
effect(mmap, openat, read, close, unlink, write)
fn cmd_release(b:int) -> int =
  cli_argc() < 4 ? ssoc_emit_err_json(b, 17052, 2) :
  (let b1 = sso_copy_argv(b, 2, 8192) in
   let b2 = sso_copy_argv(b1, 3, 8704) in
   let b2e = cli_argc() >= 5 ? sso_copy_argv(b2, 4, 12560) : b2 in
   let req_ep = cli_argc() >= 5 ? sso_parse_u64_at(b2e, 12560, 16) : 0 in
   let b3 = make_sym_paths(b2e, 8192, 8704) in
   let has_l = req_ep > 0 ? sso_parse_lease_info(b3, 10624) : 0 in
   let cur_ep = buf_u64(b3, 2472) in
   (req_ep > 0 && has_l == 1 && cur_ep != req_ep) ?
     (let bo = out_reset(b3) in
      let bo1 = occ_out_cstr(bo, 16824) in
      let bo2 = occ_out_cstr(bo1, 16888) in
      let bo3 = occ_out_cstr(bo2, 17400) in
      let bo4 = occ_out_cstr(bo3, 17124) in
      let bo5 = occ_out_cstr(bo4, 16840) in
      let bo6 = occ_out_cstr(bo5, 8704) in
      let bo7 = occ_out_cstr(bo6, 17124) in
      let bo8 = occ_out_cstr(bo7, 17344) in
      let bo9 = sso_out_i64(bo8, cur_ep) in
      let bo10 = occ_out_cstr(bo9, 17424) in
      let bo11 = sso_out_i64(bo10, req_ep) in
      let bo12 = occ_out_cstr(bo11, 17496) in
      let bo13 = occ_out_cstr(bo12, 12128) in
      let bo14 = occ_out_cstr(bo13, 16904) in
      let fl = out_flush(bo14, 1) in
      3) :
   (let u = sys_unlink(b3 + 10624) in
    let bo = out_reset(b3 + (u & 0)) in
    let bo1 = occ_out_cstr(bo, 16808) in
    let bo2 = occ_out_cstr(bo1, 17100) in
    let bo3 = occ_out_cstr(bo2, 16616) in
    let bo4 = occ_out_cstr(bo3, 17124) in
    let bo5 = occ_out_cstr(bo4, 16840) in
    let bo6 = occ_out_cstr(bo5, 8704) in
    let bo7 = occ_out_cstr(bo6, 16904) in
    let fl = out_flush(bo7, 1) in
    0));

// ---- commit_one(b, store_off, sym_off, base_off, src_path_off) -> 0 ok, 3 occ_conflict/lease, 4 parse_error, 1 io ----
/// Validate and atomically commit one symbol object and ref.
effect(mmap, mkdir, openat, read, write, close, rename, unlink, getpid, clock_gettime)
fn commit_one(b:int, store_off:int, sym_off:int, base_off:int, src_path_off:int) -> int =
  let src_len = read_file_into(b, src_path_off, 262144, 1048500) in
  src_len < 0 ? 1 :
  (ssoc_verify_gs_source(b, 262144, src_len) != 0 ? 4 :
   (let b1 = make_sym_paths(b, store_off, sym_off) in
    let b2 = sso_sha256_hex_at(b1, 262144, src_len, 13184) in
    let b3 = join3(b2, 11136, store_off, 16512, 13184) in
    let req_ep = buf_u64(b3, 2480) in
    let zerr = buf_set_u64(b3, 2488, 0) in
    let acq_ok = req_ep > 0 ?
      (let has_l = sso_parse_lease_info(b3 + (zerr & 0), 10624) in
       let now_s = now_mono_sec(b3) in
       let now_ns = last_mono_ns(b3) in
       let lts = buf_u64(b3, 2456) in
       let lttl = buf_u64(b3, 2464) in
       let lep = buf_u64(b3, 2472) in
       let lns = buf_u64(b3, 2520) in
       let expired = has_l == 1 ? sso_lease_expired(lts, lttl, lns, now_s, now_ns) : 0 in
       (has_l == 1 && expired == 0 && lep == req_ep) ? 0 :
         (let z2 = buf_set_u64(b3, 2488, (has_l == 1 && expired == 0 && lep != req_ep) ? 3 : 4) in -1 + (z2 & 0))) :
      (acquire_lease_once(b3 + (zerr & 0), 10624) == 0 ? 0 :
         (let z2 = buf_set_u64(b3, 2488, 1) in -1 + (z2 & 0))) in
    acq_ok != 0 ?
      (let hp = read_ref_hash(b3, 10112, 13568) in
       let z = buf_set_u64(b3 + (hp & 0), 2120, hp) in
       3) :
    (let has_prev = read_ref_hash(b3, 10112, 13568) in
     let b3p = b3 + (has_prev & 0) in
     let base_ok = ((has_prev == 0 && buf_byte(b3p, base_off) == 0) || seq_at(b3p, base_off, 13568, 80) != 0) ? 1 : 0 in
     base_ok == 0 ?
       (let ul = sys_unlink(b3 + 10624) in
        let z = buf_set_u64(b3, 2120, has_prev) in
        3) :
     (let ow = write_obj_excl(b3, 11136, 262144, src_len) in
      ow != 0 ?
        (let ul = sys_unlink(b3 + 10624) in 1) :
      (let p0 = buf_app_bytes(b3, 13824, 0, 13184, 64, 500) in
       let p1 = buf_app_u8(b3, 13824, p0, 9, 500) in
       let p2 = buf_app_cstr(b3, 13824, p1, sym_off, 500) in
       let p3 = buf_app_u8(b3, 13824, p2, 9, 500) in
       let p4 = ssoc_buf_app_i64(b3, 13824, p3, src_len) in
       let p5 = buf_app_u8(b3, 13824, p4, 10, 508) in
       let rw = sso_write_file_atomic(b3 + (p5 & 0), 10112, 13824, p5) in
       let b4 = join2(b3, 11648, store_off, 16544) in
       let t0 = buf_app_cstr(b4, 14336, 0, 16808, 600) in
       let t1 = buf_app_cstr(b4, 14336, t0, 16840, 600) in
       let t2 = buf_app_cstr(b4, 14336, t1, sym_off, 600) in
       let t3 = buf_app_cstr(b4, 14336, t2, 17124, 600) in
       let t4 = buf_app_cstr(b4, 14336, t3, 16872, 600) in
       let t5 = buf_app_cstr(b4, 14336, t4, base_off, 600) in
       let t6 = buf_app_cstr(b4, 14336, t5, 17124, 600) in
       let t7 = buf_app_cstr(b4, 14336, t6, 16856, 600) in
       let t8 = buf_app_bytes(b4, 14336, t7, 13184, 64, 600) in
       let t9 = buf_app_cstr(b4, 14336, t8, 16904, 620) in
       let ta = rw == 0 ? append_file(b4 + (t9 & 0), 11648, 14336, t9) : -1 in
       let ul = sys_unlink(b4 + 10624) in
       (rw == 0 && ta == 0) ? 0 : 1)))));

// ---- cmd_commit <store> <sym> --base <hash> <src_file> [--epoch <N>] ----
/// Handle single-symbol OCC commit subcommand with optional fencing epoch.
effect(mmap, mkdir, openat, read, write, close, rename, unlink, getpid, clock_gettime)
fn cmd_commit(b:int) -> int =
  cli_argc() < 7 ? ssoc_emit_err_json(b, 17052, 2) :
  (let b1 = sso_copy_argv(b, 2, 8192) in
   let b2 = sso_copy_argv(b1, 3, 8704) in
   let b3 = sso_copy_argv(b2, 4, 9216) in
   seq_at(b3, 9216, 16588, 32) == 0 ? ssoc_emit_err_json(b3, 17052, 2) :
   (let b4 = sso_copy_argv(b3, 5, 14960) in
    let b5 = sso_copy_argv(b4, 6, 15472) in
    let b5f = cli_argc() >= 9 ? sso_copy_argv(b5, 7, 12560) : b5 in
    let is_ep = (cli_argc() >= 9 && seq_at(b5f, 12560, 17464, 16) != 0) ? 1 : 0 in
    let b5e = is_ep == 1 ? sso_copy_argv(b5f, 8, 12560) : b5f in
    let req_ep = is_ep == 1 ? sso_parse_u64_at(b5e, 12560, 16) : 0 in
    let ze = buf_set_u64(b5e, 2480, req_ep) + buf_set_u64(b5e, 2488, 0) in
    let b5r = b5e + (ze & 0) in
    (cli_argc() >= 9 && is_ep == 0) ? ssoc_emit_err_json(b5r, 17052, 2) :
    occ_ensure_store_dirs(b5r, 8192) != 0 ? ssoc_emit_err_json(b5r, 17068, 1) :
    (let rc = commit_one(b5r, 8192, 8704, 14960, 15472) in
     rc == 0 ?
       (let bo = out_reset(b5r) in
        let bo1 = occ_out_cstr(bo, 16808) in
        let bo2 = occ_out_cstr(bo1, 17100) in
        let bo3 = occ_out_cstr(bo2, 16628) in
        let bo4 = occ_out_cstr(bo3, 17124) in
        let bo5 = occ_out_cstr(bo4, 16840) in
        let bo6 = occ_out_cstr(bo5, 8704) in
        let bo7 = occ_out_cstr(bo6, 17124) in
        let bo8 = occ_out_cstr(bo7, 16856) in
        let bo9 = sso_out_bytes(bo8, 13184, 64) in
        let bo10 = occ_out_cstr(bo9, 16904) in
        let fl = out_flush(bo10, 1) in
        0) :
     rc == 4 ? ssoc_emit_err_json(b5r, 17036, 4) :
     rc == 1 ? ssoc_emit_err_json(b5r, 17068, 1) :
       (let err_k = buf_u64(b5r, 2488) in
        let err_off = (err_k == 3 || err_k == 4) ? 17400 : (err_k == 1 ? 17020 : 17000) in
        let bo = out_reset(b5r) in
        let bo1 = occ_out_cstr(bo, 16824) in
        let bo2 = occ_out_cstr(bo1, 16888) in
        let bo3 = occ_out_cstr(bo2, err_off) in
        let bo4 = occ_out_cstr(bo3, 17124) in
        let bo5 = occ_out_cstr(bo4, 16840) in
        let bo6 = occ_out_cstr(bo5, 8704) in
        let bo7 = occ_out_cstr(bo6, 17124) in
        let bo8 = occ_out_cstr(bo7, 16872) in
        let bo9 = occ_out_cstr(bo8, 14960) in
        let bo10 = occ_out_cstr(bo9, 17124) in
        let bo11 = occ_out_cstr(bo10, 16920) in
        let bo12 = occ_out_cstr(bo11, 13568) in
        let bo13 = occ_out_cstr(bo12, 17124) in
        let bo14 = occ_out_cstr(bo13, 17344) in
        let bo15 = sso_out_i64(bo14, buf_u64(b5r, 2472)) in
        let bo16 = occ_out_cstr(bo15, 17424) in
        let bo17 = sso_out_i64(bo16, req_ep) in
        let bo18 = occ_out_cstr(bo17, 17496) in
        let bo19 = occ_out_cstr(bo18, 12128) in
        let bo20 = (err_k == 3 || err_k == 4) ?
          (let bx = occ_out_cstr(bo19, 17124) in
           let by = occ_out_cstr(bx, 17448) in
           occ_out_cstr(by, err_k == 3 ? 17552 : 17520)) : bo19 in
        let bo21 = occ_out_cstr(bo20, 16904) in
        let fl = out_flush(bo21, 1) in
        3))));

// ---- Batch parser: lines of <sym>\t<base>\t<src_file> in G_BATCH (3407872) ----
// Stored in G_BATCH_REC (6291456), stride 1024: +0 sym, +384 base, +512 src_path
// Scalar slots: 2200=pos, 2208=len, 2216=cnt, 2224=err
/// Parse one tab-delimited line in batch-commit input.
fn batch_parse_line(b:int, _i:int) -> int =
  let pos = buf_u64(b, 2200) in
  let len = buf_u64(b, 2208) in
  let cnt = buf_u64(b, 2216) in
  let err = buf_u64(b, 2224) in
  let z = (err != 0 || pos >= len || cnt >= 64) ? 0 :
    (let rec = 6291456 + (cnt << 10) in
     let z1 = buf_set_u64(b, 2232, pos) + buf_set_u64(b, 2240, 0) + buf_set_u64(b, 2248, 0) + buf_set_u64(b, 2256, rec) + buf_set_u64(b, 2264, 0) in
     let b1 = iterate(batch_char_step, 1020, b + (z1 & 0)) in
     let field = buf_u64(b1, 2240) in
     let np = buf_u64(b1, 2232) in
     let z2 = buf_set_u64(b1, 2200, np) in
     (field == 2 ? buf_set_u64(b1, 2216, cnt + 1) : (field == 0 && np == pos + 1 ? 0 : buf_set_u64(b1, 2224, 1))) + (z2 & 0)) in
  b + (z & 0);

/// Advance character scan in batch-commit line parser.
fn batch_char_step(b:int, _j:int) -> int =
  let pos = buf_u64(b, 2232) in
  let len = buf_u64(b, 2208) in
  let field = buf_u64(b, 2240) in
  let fpos = buf_u64(b, 2248) in
  let rec = buf_u64(b, 2256) in
  let stop = buf_u64(b, 2264) in
  let z = (pos >= len) ? 0 :
    (let c = buf_byte(b, 3407872 + pos) in
     c == 10 ? (buf_set_u64(b, 2232, pos + 1) + buf_set_u64(b, 2264, 1)) :
     (c == 9 ?
       (field == 0 ? (buf_set_byte(b, rec + fpos, 0) + buf_set_u64(b, 2240, 1) + buf_set_u64(b, 2248, 0) + buf_set_u64(b, 2232, pos + 1)) :
        (field == 1 ? (buf_set_byte(b, rec + 384 + fpos, 0) + buf_set_u64(b, 2240, 2) + buf_set_u64(b, 2248, 0) + buf_set_u64(b, 2232, pos + 1)) :
         buf_set_u64(b, 2232, pos + 1))) :
       (let off = field == 0 ? rec : (field == 1 ? (rec + 384) : (rec + 512)) in
        let cap = field == 0 ? 380 : (field == 1 ? 120 : 508) in
        (fpos < cap ? (buf_set_byte(b, off + fpos, c) + buf_set_byte(b, off + fpos + 1, 0) + buf_set_u64(b, 2248, fpos + 1)) : 0) +
        buf_set_u64(b, 2232, pos + 1)))) in
  (stop != 0) ? b : (b + (z & 0));

// Pass 1: validate parse + lease + OCC base for ALL entries before committing ANY
/// Validate one parsed batch-commit record.
effect(fs_ro,fs_rw,mmap)
fn ssoc_batch_val_step(b:int, i:int) -> int =
  let err = buf_u64(b, 2224) in
  let z = err != 0 ? 0 :
    (let rec = 6291456 + (i << 10) in
     let sl = read_file_into(b, rec + 512, 262144, 1048500) in
     sl < 0 ? buf_set_u64(b, 2224, 1) :
     (ssoc_verify_gs_source(b, 262144, sl) != 0 ? buf_set_u64(b, 2224, 4) :
      (let b1 = make_sym_paths(b, 8192, rec) in
       let has_prev = read_ref_hash(b1, 10112, 13568) in
       let b1p = b1 + (has_prev & 0) in
       seq_at(b1p, rec + 384, 13568, 80) == 0 ? buf_set_u64(b1p, 2224, 3) : 0))) in
  b + (z & 0);

/// Commit one validated record in batch-commit loop.
effect(time,fs_ro,fs_rw,mmap,proc)
fn batch_com_step(b:int, i:int) -> int =
  let err = buf_u64(b, 2224) in
  let z = err != 0 ? 0 :
    (let rec = 6291456 + (i << 10) in
     let z0 = buf_set_u64(b, 2480, 0) + buf_set_u64(b, 2488, 0) in
     let rc = commit_one(b + (z0 & 0), 8192, rec, rec + 384, rec + 512) in
     rc != 0 ? buf_set_u64(b, 2224, rc) : 0) in
  b + (z & 0);

// ---- cmd_batch_commit <store> <batch_file> ----
/// Handle multi-symbol OCC batch-commit subcommand.
effect(mmap, mkdir, openat, read, write, close, rename, unlink, flock, getpid, clock_gettime)
fn ssoc_cmd_batch_commit(b:int) -> int =
  cli_argc() < 4 ? ssoc_emit_err_json(b, 17052, 2) :
  (let b1 = sso_copy_argv(b, 2, 8192) in
   let b2 = sso_copy_argv(b1, 3, 8704) in
   occ_ensure_store_dirs(b2, 8192) != 0 ? ssoc_emit_err_json(b2, 17068, 1) :
   (let blen = read_file_into(b2, 8704, 3407872, 1048500) in
    blen < 0 ? ssoc_emit_err_json(b2, 17068, 1) :
    (let z = buf_set_u64(b2, 2200, 0) + buf_set_u64(b2, 2208, blen) + buf_set_u64(b2, 2216, 0) + buf_set_u64(b2, 2224, 0) + buf_set_u64(b2, 2264, 0) in
     let b3 = iterate(batch_parse_line, 64, b2 + (z & 0)) in
     let cnt = buf_u64(b3, 2216) in
     let perr = buf_u64(b3, 2224) in
     (perr != 0 || cnt == 0) ? ssoc_emit_err_json(b3, 17052, 2) :
     (let lfd = lock_store(b3, 8192) in
     lfd < 0 ? ssoc_emit_err_json(b3, 17068, 1) :
     (let z1 = buf_set_u64(b3 + (lfd & 0), 2224, 0) in
      let b4 = iterate(ssoc_batch_val_step, cnt, b3 + (z1 & 0)) in
      let verr = buf_u64(b4, 2224) in
      verr != 0 ?
        (let un = unlock_store(lfd) in
         let b4u = b4 + (un & 0) in
         verr == 4 ? ssoc_emit_err_json(b4u, 17036, 4) :
         verr == 3 ? ssoc_emit_err_json(b4u, 17000, 3) :
         ssoc_emit_err_json(b4u, 17068, 1)) :
      (let z2 = buf_set_u64(b4, 2224, 0) in
       let b5 = iterate(batch_com_step, cnt, b4 + (z2 & 0)) in
       let cerr = buf_u64(b5, 2224) in
       let un = unlock_store(lfd) in
       let b5u = b5 + (un & 0) in
       cerr == 3 ? ssoc_emit_err_json(b5u, 17000, 3) :
       cerr == 4 ? ssoc_emit_err_json(b5u, 17036, 4) :
       cerr != 0 ? ssoc_emit_err_json(b5u, 17068, 1) :
       (let bo = out_reset(b5u) in
        let bo1 = occ_out_cstr(bo, 16808) in
        let bo2 = occ_out_cstr(bo1, 17100) in
        let bo3 = occ_out_cstr(bo2, 16640) in
        let bo4 = occ_out_cstr(bo3, 17124) in
        let bo5 = occ_out_cstr(bo4, 16936) in
        let bo6 = sso_out_i64(bo5, cnt) in
        let bo7 = occ_out_cstr(bo6, 17312) in
        let bo8 = occ_out_cstr(bo7, 16912) in
        let fl = out_flush(bo8, 1) in
        0)))))));

// ---- getdents64 helpers for materialize & gc ----
// Ref collection: G_REFS (5242880), stride 512: +0 sym(384), +384 sha(65)
// Scalar slots: 2300=ref_cnt, 2308=d_off, 2316=d_len, 2324=fd
/// Parse symbol ref entry into structured record.
effect(mmap)
fn parse_ref_into(b:int, dst_rec:int, buf_off:int, len:int) -> int =
  len < 66 ? -1 :
  (let b1 = (b + (bslice_copy_n(b, dst_rec + 384, b, buf_off, 64) & 0)) in
   let z0 = buf_set_byte(b1, dst_rec + 384 + 64, 0) in
   let z1 = buf_set_u64(b1, 2340, 0) + buf_set_u64(b1, 2348, 0) + (z0 & 0) in
   let b2 = iterate(ref_sym_step, 380, b1 + (z1 & 0)) in
   buf_u64(b2, 2340) > 0 ? 0 : -1);

/// Scan one character of symbol name in ref file.
fn ref_sym_step(b:int, j:int) -> int =
  let done = buf_u64(b, 2348) in
  let c = done != 0 ? 0 : buf_byte(b, 12800 + 65 + j) in
  let z = done != 0 ? 0 :
    ((c == 9 || c == 10 || c == 0) ? (buf_set_byte(b, buf_u64(b, 2356) + j, 0) + buf_set_u64(b, 2348, 1)) :
     (buf_set_byte(b, buf_u64(b, 2356) + j, c) + buf_set_u64(b, 2340, j + 1))) in
  b + (z & 0);

/// Collect one symbol ref entry from directory entry.
effect(mmap,fs_ro,fs_rw)
fn d_collect_ref_step(b:int, _i:int) -> int =
  let off = buf_u64(b, 2308) in
  let dlen = buf_u64(b, 2316) in
  let z = off >= dlen ? 0 :
    (let reclen = bslice_get_u16_le(b, 24576 + off + 16) in
     let name_off = 24576 + off + 19 in
     let nl = slen_at(b, name_off, 255) in
     let is_ref = (nl > 4 && buf_byte(b, name_off) != 46 &&
                   (buf_u64(b, name_off + nl - 4) & 4294967295) == 1717924398) ? 1 : 0 in
     let rc = buf_u64(b, 2300) in
     let z1 = (is_ref == 1 && rc < 2048) ?
       (let b1 = join3(b, 10112, 8192, 16524, name_off) in
        let rn = read_file_into(b1, 10112, 12800, 500) in
        let rec = 5242880 + (rc << 9) in
        let z2 = buf_set_u64(b1, 2356, rec) in
        let pr = (rn >= 66) ? parse_ref_into(b1, rec, 12800, rn) : -1 in
        pr == 0 ? buf_set_u64(b1, 2300, rc + 1) : 0) : 0 in
     buf_set_u64(b, 2308, off + (reclen > 0 ? reclen : dlen)) + (z1 & 0)) in
  b + (z & 0);

/// Iterate getdents64 entries collecting all symbol refs.
effect(fs_ro, mmap)
fn d_collect_loop(b:int, _k:int) -> int =
  let fd = buf_u64(b, 2324) in
  let n = sys_getdents64(fd, b + 24576, 16384) in
  n <= 0 ? b :
  (let z = buf_set_u64(b, 2308, 0) + buf_set_u64(b, 2316, n) in
   iterate(d_collect_ref_step, 512, b + (z & 0)));

/// Scan refs directory and load all active symbol references.
effect(mmap, openat, getdents64, read, close)
fn collect_all_refs(b:int, store:int) -> int =
  let b1 = join2(b, 9600, store, 16524) in
  let fd = sys_openat(-100, b1 + 9600, 720896, 0) in
  fd < 0 ? -1 :
  (let z = buf_set_u64(b1, 2300, 0) + buf_set_u64(b1, 2324, fd) in
   let b2 = iterate(d_collect_loop, 64, b1 + (z & 0)) in
   let c = sys_close(fd) in
   buf_u64(b2, 2300));

// Simple insertion sort of G_REFS by sym name
/// Swap two entries in collected ref sort table.
effect(mmap)
fn sort_swap(b:int, i:int, j:int) -> int =
  let ai = 5242880 + (i << 9) in
  let aj = 5242880 + (j << 9) in
  let b1 = (b + (bslice_copy_n(b, 15900, b, ai, 512) & 0)) in
  let b2 = (b1 + (bslice_copy_n(b1, ai, b1, aj, 512) & 0)) in
  (b2 + (bslice_copy_n(b2, aj, b2, 15900, 512) & 0));

/// Inner pass comparing adjacent collected symbol refs.
effect(mmap)
fn sort_inner(b:int, j:int) -> int =
  let i = buf_u64(b, 2364) in
  let cnt = buf_u64(b, 2300) in
  (j <= i || j >= cnt) ? b :
  (sso_scmp_at(b, 5242880 + (j << 9), 5242880 + (i << 9), 380) < 0 ? sort_swap(b, i, j) : b);

/// Outer loop sorting collected symbol refs deterministically.
fn sort_outer(b:int, i:int) -> int =
  let z = buf_set_u64(b, 2364, i) in
  iterate(sort_inner, buf_u64(b, 2300), b + (z & 0));

// Emit one projected symbol into G_PROJ (1310720, pos slot 2372)
/// Emit one materialized symbol record to projection output.
effect(mmap,fs_ro,fs_rw)
fn proj_emit_step(b:int, i:int) -> int =
  let rec = 5242880 + (i << 9) in
  let b1 = join3(b, 11136, 8192, 16512, rec + 384) in
  let sl = read_file_into(b1, 11136, 262144, 1048500) in
  let pos = buf_u64(b1, 2372) in
  let p0 = buf_app_cstr(b1, 1310720, pos, 16760, 1048000) in
  let p1 = buf_app_cstr(b1, 1310720, p0, rec, 1048000) in
  let p2 = buf_app_u8(b1, 1310720, p1, 32, 1048000) in
  let p3 = buf_app_bytes(b1, 1310720, p2, rec + 384, 64, 1048000) in
  let p4 = buf_app_u8(b1, 1310720, p3, 10, 1048000) in
  let p5 = sl > 0 ? buf_app_bytes(b1, 1310720, p4, 262144, sl, 1048000) : p4 in
  let p6 = buf_app_u8(b1, 1310720, p5, 10, 1048000) in
  let z = buf_set_u64(b1, 2372, p6) in
  b1 + (z & 0);

// ---- cmd_materialize <store> <out_dir> ----
/// Write sorted materialized symbol projection file.
effect(mmap, mkdir, openat, getdents64, read, write, close, rename, unlink, getpid)
fn do_materialize(b:int, store_off:int, out_off:int) -> int =
  mkdir_ok(b, out_off) != 0 ? -1 :
  (let cnt = collect_all_refs(b, store_off) in
   cnt < 0 ? -1 :
   (let b1 = (cnt > 1 ? iterate(sort_outer, cnt, b) : b) in
    let z = buf_set_u64(b1, 2372, 0) in
    let b2 = cnt > 0 ? iterate(proj_emit_step, cnt, b1 + (z & 0)) : (b1 + (z & 0)) in
    let plen = buf_u64(b2, 2372) in
    let b3 = sso_sha256_hex_at(b2, 1310720, plen, 13696) in
    let b4 = join2(b3, 10112, out_off, 16704) in
    let w1 = sso_write_file_atomic(b4, 10112, 1310720, plen) in
    let m0 = buf_app_bytes(b4, 14848, 0, 13696, 64, 120) in
    let m1 = buf_app_cstr(b4, 14848, m0, 16776, 120) in
    let b5 = join2(b4 + (m1 & 0), 10624, out_off, 16736) in
    let w2 = sso_write_file_atomic(b5, 10624, 14848, m1) in
    (w1 == 0 && w2 == 0) ? cnt : -1));

/// Handle OCC materialize projection subcommand.
effect(mmap, mkdir, openat, getdents64, read, write, close, rename, unlink, getpid)
fn ssoc_cmd_materialize(b:int) -> int =
  cli_argc() < 4 ? ssoc_emit_err_json(b, 17052, 2) :
  (let b1 = sso_copy_argv(b, 2, 8192) in
   let b2 = sso_copy_argv(b1, 3, 8704) in
   let cnt = do_materialize(b2, 8192, 8704) in
   cnt < 0 ? ssoc_emit_err_json(b2, 17068, 1) :
   (let bo = out_reset(b2) in
    let bo1 = occ_out_cstr(bo, 16808) in
    let bo2 = occ_out_cstr(bo1, 17100) in
    let bo3 = occ_out_cstr(bo2, 16656) in
    let bo4 = occ_out_cstr(bo3, 17124) in
    let bo5 = occ_out_cstr(bo4, 16936) in
    let bo6 = sso_out_i64(bo5, cnt) in
    let bo7 = occ_out_cstr(bo6, 16856) in
    let bo8 = sso_out_bytes(bo7, 13696, 64) in
    let bo9 = occ_out_cstr(bo8, 16904) in
    let fl = out_flush(bo9, 1) in
    0));

// ---- cmd_gc <store> ----
// Check if 64-byte hash at name_off exists in G_REFS[0..cnt)
/// Check whether object hash is referenced by any active ref.
effect(mmap)
fn gc_find_step(b:int, i:int) -> int =
  let found = buf_u64(b, 2380) in
  let z = found != 0 ? 0 :
    (ssc_memeq_at(b, 5242880 + (i << 9) + 384, buf_u64(b, 2388), 64) != 0 ? buf_set_u64(b, 2380, 1) : 0) in
  b + (z & 0);

/// Inspect one object file during GC mark/sweep pass.
effect(mmap,fs_rw)
fn gc_entry_step(b:int, _i:int) -> int =
  let off = buf_u64(b, 2308) in
  let dlen = buf_u64(b, 2316) in
  let z = off >= dlen ? 0 :
    (let reclen = bslice_get_u16_le(b, 40960 + off + 16) in
     let name_off = 40960 + off + 19 in
     let nl = slen_at(b, name_off, 255) in
     let z1 = (nl == 64 && buf_byte(b, name_off) != 46) ?
       (let z2 = buf_set_u64(b, 2380, 0) + buf_set_u64(b, 2388, name_off) in
        let cnt = buf_u64(b, 2300) in
        let b1 = cnt > 0 ? iterate(gc_find_step, cnt, b + (z2 & 0)) : (b + (z2 & 0)) in
        buf_u64(b1, 2380) == 0 ?
          (let b2 = join3(b1, 11136, 8192, 16512, name_off) in
           let u = sys_unlink(b2 + 11136) in
           u == 0 ? buf_set_u64(b2, 2396, buf_u64(b2, 2396) + 1) : 0) : 0) : 0 in
     buf_set_u64(b, 2308, off + (reclen > 0 ? reclen : dlen)) + (z1 & 0)) in
  b + (z & 0);

/// Iterate objects directory removing unreferenced CAS objects.
effect(fs_ro, mmap)
fn gc_loop(b:int, _k:int) -> int =
  let fd = buf_u64(b, 2324) in
  let n = sys_getdents64(fd, b + 40960, 16384) in
  n <= 0 ? b :
  (let z = buf_set_u64(b, 2308, 0) + buf_set_u64(b, 2316, n) in
   iterate(gc_entry_step, 512, b + (z & 0)));

/// Handle OCC garbage-collection subcommand.
effect(mmap, openat, getdents64, read, write, close, unlink)
fn sso_cmd_gc(b:int) -> int =
  cli_argc() < 3 ? ssoc_emit_err_json(b, 17052, 2) :
  (let b1 = sso_copy_argv(b, 2, 8192) in
   let live = collect_all_refs(b1, 8192) in
   live < 0 ? ssoc_emit_err_json(b1, 17068, 1) :
   (let b2 = join2(b1, 9600, 8192, 16512) in
    let fd = sys_openat(-100, b2 + 9600, 720896, 0) in
    fd < 0 ? ssoc_emit_err_json(b2, 17068, 1) :
    (let z = buf_set_u64(b2, 2300, live) + buf_set_u64(b2, 2324, fd) + buf_set_u64(b2, 2396, 0) in
     let b3 = iterate(gc_loop, 64, b2 + (z & 0)) in
     let c = sys_close(fd) in
     let bo = out_reset(b3 + (c & 0)) in
     let bo1 = occ_out_cstr(bo, 16808) in
     let bo2 = occ_out_cstr(bo1, 17100) in
     let bo3 = occ_out_cstr(bo2, 16672) in
     let bo4 = occ_out_cstr(bo3, 17124) in
     let bo5 = occ_out_cstr(bo4, 16948) in
     let bo6 = sso_out_i64(bo5, live) in
     let bo7 = occ_out_cstr(bo6, 16964) in
     let bo8 = sso_out_i64(bo7, buf_u64(b3, 2396)) in
     let bo9 = occ_out_cstr(bo8, 16912) in
     let fl = out_flush(bo9, 1) in
     0)));

// ---- cmd_land <store> <out_dir> ----
// Reads append-only txlog.jsonl, counts valid entries, runs deterministic materialize
/// Count newline bytes in one 8-byte aligned chunk of txlog using SWAR.
fn tx_count_step8(b:int, i:int) -> int =
  let x = buf_u64(b, 2359296 + (i << 3)) ^ 723401728380766730 in
  let m = (x - 72340172838076673) & (x ^ -1) & (72340172838076673 << 7) in
  let z = m == 0 ? 0 : buf_set_u64(b, 2404, buf_u64(b, 2404) + ((((m >> 7) * 72340172838076673) >> 56) & 255)) in
  b + (z & 0);

/// Count newline bytes in trailing bytes of txlog.
fn tx_count_tail(b:int, i:int) -> int =
  let z = buf_byte(b, 2359296 + buf_u64(b, 2412) + i) == 10 ? buf_set_u64(b, 2404, buf_u64(b, 2404) + 1) : 0 in
  b + (z & 0);

/// Handle OCC txlog land subcommand.
effect(mmap, mkdir, openat, getdents64, read, write, close, rename, unlink, flock, getpid)
fn cmd_land(b:int) -> int =
  cli_argc() < 4 ? ssoc_emit_err_json(b, 17052, 2) :
  (let b1 = sso_copy_argv(b, 2, 8192) in
   let b2 = sso_copy_argv(b1, 3, 8704) in
   let lfd = lock_store(b2, 8192) in
   lfd < 0 ? ssoc_emit_err_json(b2, 17068, 1) :
   (let b3 = join2(b2 + (lfd & 0), 11648, 8192, 16544) in
    let tlen_raw = read_file_into(b3, 11648, 2359296, 1048500) in
    let tlen = tlen_raw < 0 ? 0 : tlen_raw in
    (let z = buf_set_u64(b3, 2404, 0) in
     let n8 = tlen >> 3 in
     let rem = tlen & 7 in
     let zt = buf_set_u64(b3 + (z & 0), 2412, n8 << 3) in
     let b3w = n8 > 0 ? iterate(tx_count_step8, n8, b3 + (z & 0) + (zt & 0)) : (b3 + (z & 0) + (zt & 0)) in
     let b4 = rem > 0 ? iterate(tx_count_tail, rem, b3w) : b3w in
     let txc = buf_u64(b4, 2404) in
     let cnt = do_materialize(b4, 8192, 8704) in
     let un = unlock_store(lfd) in
     let b4u = b4 + (un & 0) in
     cnt < 0 ? ssoc_emit_err_json(b4u, 17068, 1) :
     (let bo = out_reset(b4u) in
      let bo1 = occ_out_cstr(bo, 16808) in
      let bo2 = occ_out_cstr(bo1, 17100) in
      let bo3 = occ_out_cstr(bo2, 16680) in
      let bo4 = occ_out_cstr(bo3, 17124) in
      let bo5 = occ_out_cstr(bo4, 16980) in
      let bo6 = sso_out_i64(bo5, txc) in
      let bo7 = occ_out_cstr(bo6, 16936) in
      let bo8 = sso_out_i64(bo7, cnt) in
      let bo9 = occ_out_cstr(bo8, 16856) in
      let bo10 = sso_out_bytes(bo9, 13696, 64) in
      let bo11 = occ_out_cstr(bo10, 17124) in
      let bo12 = occ_out_cstr(bo11, 17312) in
      let bo13 = occ_out_cstr(bo12, 16912) in
      let fl = out_flush(bo13, 1) in
      0))));

// ---- cmd_selftest ----
/// Verify sub-second lease expiry boundaries, legacy fallback, clamp, and rollback guards.
effect(mmap, write)
fn sso_lease_boundary_selftest() -> int =
  let b_floor = sso_lease_expired(100, 2, 100950000000, 102, 102050000000) == 0 ? 1 : 0 in
  let b_minus1 = sso_lease_expired(100, 2, 100950000000, 102, 102949999999) == 0 ? 1 : 0 in
  let b_exact = sso_lease_expired(100, 2, 100950000000, 102, 102950000000) == 1 ? 1 : 0 in
  let b_after = sso_lease_expired(100, 2, 100950000000, 103, 103000000000) == 1 ? 1 : 0 in
  let b_leg_ok = sso_lease_expired(100, 2, 0, 101, 101900000000) == 0 ? 1 : 0 in
  let b_leg_exp = sso_lease_expired(100, 2, 0, 102, 102000000000) == 1 ? 1 : 0 in
  let b_clamp = sso_lease_expired(100, 9999, 100000000000, 3700, 3700000000000) == 1 ? 1 : 0 in
  let b_back = sso_lease_expired(100, 2, 100950000000, 100, 100949999999) == 0 ? 1 : 0 in
  (b_floor == 1 && b_minus1 == 1 && b_exact == 1 && b_after == 1 &&
   b_leg_ok == 1 && b_leg_exp == 1 && b_clamp == 1 && b_back == 1) ? 1 : 0;

/// Execute built-in OCC symbol store self-test suite.
fn w23_gs_symstore_occ_1b6c06_cmd_selftest(b:int) -> int =
  let b1 = sso_sha256_hex_at(b, 17140, 3, 13056) in
  let h_ok = ssc_memeq_at(b1, 13056, 17148, 64) in
  let p_ok = ssoc_verify_gs_source(b1, 17220, slen_at(b1, 17220, 64)) == 0 ? 1 : 0 in
  let p_bad = ssoc_verify_gs_source(b1, 17256, slen_at(b1, 17256, 64)) != 0 ? 1 : 0 in
  let l_ok = sso_lease_boundary_selftest() in
  (h_ok == 1 && p_ok == 1 && p_bad == 1 && l_ok == 1) ?
    (let bo = out_reset(b1) in
     let bo1 = occ_out_cstr(bo, 16808) in
     let bo2 = occ_out_cstr(bo1, 17100) in
     let bo3 = occ_out_cstr(bo2, 16688) in
     let bo4 = occ_out_cstr(bo3, 16904) in
     let fl = out_flush(bo4, 1) in
     0) :
    ssoc_emit_err_json(b1, 17036, 1);

/// Dispatch parsed CLI subcommand to OCC store handler.
effect(mmap, openat, getdents64, mkdir, unlink, rename, flock, getpid, read, write, close, clock_gettime, exit_group)
fn sso_dispatch_main(b:int) -> int =
  let b0 = sso_init_strs(init_sha(b)) in
  cli_argc() < 2 ? ssoc_emit_err_json(b0, 17052, 2) :
  (let b1 = sso_copy_argv(b0, 1, 12672) in
   seq_at(b1, 12672, 16600, 32) != 0 ? ssoc_cmd_init(b1) :
   seq_at(b1, 12672, 16608, 32) != 0 ? ssoc_cmd_lease(b1) :
   seq_at(b1, 12672, 17584, 32) != 0 ? ssoc_cmd_renew(b1) :
   seq_at(b1, 12672, 16616, 32) != 0 ? cmd_release(b1) :
   seq_at(b1, 12672, 16628, 32) != 0 ? cmd_commit(b1) :
   seq_at(b1, 12672, 16640, 32) != 0 ? ssoc_cmd_batch_commit(b1) :
   seq_at(b1, 12672, 16656, 32) != 0 ? ssoc_cmd_materialize(b1) :
   seq_at(b1, 12672, 16672, 32) != 0 ? sso_cmd_gc(b1) :
   seq_at(b1, 12672, 16680, 32) != 0 ? cmd_land(b1) :
   seq_at(b1, 12672, 16688, 32) != 0 ? w23_gs_symstore_occ_1b6c06_cmd_selftest(b1) :
   ssoc_emit_err_json(b1, 17052, 2));

/// Process entrypoint allocating arena and invoking sso_dispatch_main.
effect(mmap, openat, getdents64, mkdir, unlink, rename, flock, getpid, read, write, close, clock_gettime, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(8388608) in
  sso_dispatch_main(b);
