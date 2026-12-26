// Pure-GS zero-libc Transactional OCC Symbol Store (Contour 1)
// Migrated rd64/wr64/rd32/wr32/copy_bytes onto std/slice.gs (--dep std/slice.gs).
// Implements: init, lease, release, commit, batch-commit, materialize, gc, land, selftest
// Flat 8 MiB mmap arena, FIPS 180-4 SHA-256, O_CREAT|O_EXCL atomic leases, kernel flock, zero libc.
//
// Contour 3 CLI Contract (consumed by std/gs_multicall.gs `gs sym`):
//   init <store>                              -> {"ok":true,"cmd":"init"}                     (rc=0|1|2)
//   lease <store> <sym>                       -> {"ok":true,"cmd":"lease","sym":"..."}        (rc=0|1|2|3)
//   release <store> <sym>                     -> {"ok":true,"cmd":"release","sym":"..."}      (rc=0|2)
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
fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn ror32(x:int, n:int) -> int =
  ((x & 4294967295) >> n) | (((x & 4294967295) << (32 - n)) & 4294967295);

// ---- String / byte helpers ----
fn slen_step(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 1920) in
  let z = done != 0 ? 0 :
    (buf_byte(b, bslice_get_u64_le(b, 1904) + i) == 0 ? bslice_put_u64_le(b, 1920, 1) : bslice_put_u64_le(b, 1912, i + 1)) in
  b + (z & 0);

effect(mmap)
fn slen_at(b:int, off:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1904, off) + bslice_put_u64_le(b, 1912, 0) + bslice_put_u64_le(b, 1920, 0) in
  let b1 = iterate(slen_step, cap, b + (z & 0)) in
  bslice_get_u64_le(b1, 1912);

fn seq_step(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 1920) in
  let z = done != 0 ? 0 :
    (let ca = buf_byte(b, bslice_get_u64_le(b, 1928) + i) in
     let cb = buf_byte(b, bslice_get_u64_le(b, 1936) + i) in
     ca != cb ? (bslice_put_u64_le(b, 1912, 0) + bslice_put_u64_le(b, 1920, 1)) :
     (ca == 0 ? bslice_put_u64_le(b, 1920, 1) : 0)) in
  b + (z & 0);

effect(mmap)
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1928, a) + bslice_put_u64_le(b, 1936, bb) + bslice_put_u64_le(b, 1912, 1) + bslice_put_u64_le(b, 1920, 0) in
  let b1 = iterate(seq_step, cap, b + (z & 0)) in
  bslice_get_u64_le(b1, 1912);

fn memeq_step(b:int, i:int) -> int =
  let z = buf_byte(b, bslice_get_u64_le(b, 1928) + i) != buf_byte(b, bslice_get_u64_le(b, 1936) + i) ? bslice_put_u64_le(b, 1912, 0) : 0 in
  b + (z & 0);

effect(mmap)
fn memeq_at(b:int, a:int, bb:int, n:int) -> int =
  let z = bslice_put_u64_le(b, 1928, a) + bslice_put_u64_le(b, 1936, bb) + bslice_put_u64_le(b, 1912, 1) in
  let b1 = n > 0 ? iterate(memeq_step, n, b + (z & 0)) : (b + (z & 0)) in
  bslice_get_u64_le(b1, 1912);

fn scmp_step(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 1920) in
  let z = done != 0 ? 0 :
    (let ca = buf_byte(b, bslice_get_u64_le(b, 1928) + i) in
     let cb = buf_byte(b, bslice_get_u64_le(b, 1936) + i) in
     ca != cb ? (bslice_put_u64_le(b, 1912, ca - cb) + bslice_put_u64_le(b, 1920, 1)) :
     (ca == 0 ? bslice_put_u64_le(b, 1920, 1) : 0)) in
  b + (z & 0);

effect(mmap)
fn scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1928, a) + bslice_put_u64_le(b, 1936, bb) + bslice_put_u64_le(b, 1912, 0) + bslice_put_u64_le(b, 1920, 0) in
  let b1 = iterate(scmp_step, cap, b + (z & 0)) in
  bslice_get_u64_le(b1, 1912);

fn zero_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, bslice_get_u64_le(b, 1928) + i, 0) in
  b + (z & 0);

effect(mmap)
fn zero_bytes(b:int, dst:int, n:int) -> int =
  n <= 0 ? b :
  (let z = bslice_put_u64_le(b, 1928, dst) in
   iterate(zero_step, n, b + (z & 0)));

// ---- Buffer append helpers ----
effect(mmap)
fn buf_app_bytes(b:int, dst:int, pos:int, src:int, len:int, cap:int) -> int =
  let n = pos + len > cap ? (cap - pos) : len in
  n <= 0 ? pos :
  (let b1 = (b + (bslice_copy_n(b, dst + pos, b, src, n) & 0)) in
   let z = buf_set_byte(b1, dst + pos + n, 0) in
   pos + n);

effect(mmap)
fn buf_app_cstr(b:int, dst:int, pos:int, src:int, cap:int) -> int =
  buf_app_bytes(b, dst, pos, src, slen_at(b, src, 512), cap);

effect(mmap)
fn buf_app_u8(b:int, dst:int, pos:int, ch:int, cap:int) -> int =
  pos >= cap ? pos :
  (let z = buf_set_byte(b, dst + pos, ch & 255) + buf_set_byte(b, dst + pos + 1, 0) in
   pos + 1);

fn buf_i64_rev(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 1944) in
  let c = bslice_get_u64_le(b, 1952) in
  let z = v == 0 ? 0 :
    (let q = v / 10 in
     let d = v - q * 10 in
     buf_set_byte(b, 1968 + c, 48 + d) + bslice_put_u64_le(b, 1952, c + 1) + bslice_put_u64_le(b, 1944, q)) in
  b + (z & 0);

fn buf_i64_emit(b:int, i:int) -> int =
  let dst = bslice_get_u64_le(b, 1928) in
  let pos = bslice_get_u64_le(b, 1936) in
  let c = bslice_get_u64_le(b, 1952) in
  let ch = buf_byte(b, 1968 + c - 1 - i) in
  let z = buf_set_byte(b, dst + pos + i, ch) in
  b + (z & 0);

effect(mmap)
fn buf_app_i64(b:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? buf_app_u8(b, dst, pos, 48, 1048500) :
  (let z = bslice_put_u64_le(b, 1944, val) + bslice_put_u64_le(b, 1952, 0) + bslice_put_u64_le(b, 1928, dst) + bslice_put_u64_le(b, 1936, pos) in
   let b1 = iterate(buf_i64_rev, 24, b + (z & 0)) in
   let c = bslice_get_u64_le(b1, 1952) in
   let b2 = iterate(buf_i64_emit, c, b1) in
   let z2 = buf_set_byte(b2, dst + pos + c, 0) in
   pos + c);

// ---- CLI argv helper ----
fn cp_argv_step(b:int, j:int) -> int =
  let done = bslice_get_u64_le(b, 1920) in
  let c = done != 0 ? 0 : cli_argv_byte(bslice_get_u64_le(b, 1904), j) in
  let z = done != 0 ? 0 :
    (c <= 0 ? (buf_set_byte(b, bslice_get_u64_le(b, 1928) + j, 0) + bslice_put_u64_le(b, 1920, 1)) :
              buf_set_byte(b, bslice_get_u64_le(b, 1928) + j, c)) in
  b + (z & 0);

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = bslice_put_u64_le(b, 1904, idx) + bslice_put_u64_le(b, 1928, dst) + bslice_put_u64_le(b, 1920, 0) in
  iterate(cp_argv_step, 510, b + (z & 0));

// ---- Low-level I/O helpers ----
effect(mmap, write)
fn write_all(b:int, fd:int, src:int, len:int) -> int =
  let z = bslice_put_u64_le(b, 1904, fd) + bslice_put_u64_le(b, 1912, src) + bslice_put_u64_le(b, 1920, len) + bslice_put_u64_le(b, 1928, 0) in
  let b1 = iterate(wr_step, 256, b + (z & 0)) in
  bslice_get_u64_le(b1, 1928) == len ? 0 : -1;

effect(fs_rw, mmap)
fn wr_step(b:int, _k:int) -> int =
  let pos = bslice_get_u64_le(b, 1928) in
  let len = bslice_get_u64_le(b, 1920) in
  let z = pos >= len ? 0 :
    (let n = sys_write(bslice_get_u64_le(b, 1904), b + bslice_get_u64_le(b, 1912) + pos, len - pos) in
     n <= 0 ? bslice_put_u64_le(b, 1928, len + 1) : bslice_put_u64_le(b, 1928, pos + n)) in
  b + (z & 0);

effect(fs_rw, mmap)
fn rd_step(b:int, _k:int) -> int =
  let pos = bslice_get_u64_le(b, 1928) in
  let cap = bslice_get_u64_le(b, 1920) in
  let stop = bslice_get_u64_le(b, 1936) in
  let z = (stop != 0 || pos >= cap) ? 0 :
    (let n = sys_read(bslice_get_u64_le(b, 1904), b + bslice_get_u64_le(b, 1912) + pos, cap - pos) in
     n <= 0 ? bslice_put_u64_le(b, 1936, 1) : bslice_put_u64_le(b, 1928, pos + n)) in
  b + (z & 0);

effect(mmap, read)
fn read_all(b:int, fd:int, dst:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1904, fd) + bslice_put_u64_le(b, 1912, dst) + bslice_put_u64_le(b, 1920, cap) + bslice_put_u64_le(b, 1928, 0) + bslice_put_u64_le(b, 1936, 0) in
  let b1 = iterate(rd_step, 256, b + (z & 0)) in
  bslice_get_u64_le(b1, 1928);

effect(mmap, openat, read, close)
fn read_file_into(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(-100, b + path_off, 524288, 0) in
  fd < 0 ? -1 :
  (let n = read_all(b, fd, dst, cap) in
   let c = sys_close(fd) in
   n);

effect(mmap, mkdir)
fn mkdir_ok(b:int, path_off:int) -> int =
  let rc = sys_mkdir(b + path_off, 448) in
  (rc == 0 || rc == -17) ? 0 : -1;

// ---- stdout builder (G_OUT at 65536, pos slot 2048) ----
effect(mmap)
fn out_reset(b:int) -> int =
  let z = bslice_put_u64_le(b, 2048, 0) + buf_set_byte(b, 65536, 0) in
  b + (z & 0);
effect(mmap)
fn out_cstr(b:int, s:int) -> int =
  let p = buf_app_cstr(b, 65536, bslice_get_u64_le(b, 2048), s, 130000) in
  let z = bslice_put_u64_le(b, 2048, p) in
  b + (z & 0);
effect(mmap)
fn out_bytes(b:int, s:int, n:int) -> int =
  let p = buf_app_bytes(b, 65536, bslice_get_u64_le(b, 2048), s, n, 130000) in
  let z = bslice_put_u64_le(b, 2048, p) in
  b + (z & 0);
effect(mmap)
fn out_i64(b:int, v:int) -> int =
  let p = buf_app_i64(b, 65536, bslice_get_u64_le(b, 2048), v) in
  let z = bslice_put_u64_le(b, 2048, p) in
  b + (z & 0);
effect(mmap, write)
fn out_flush(b:int, fd:int) -> int =
  write_all(b, fd, 65536, bslice_get_u64_le(b, 2048));

// ---- FIPS 180-4 SHA-256 (K table at 0..255, state at 256..287, W at 320..575, blk at 600..663) ----
fn sha_k(i:int) -> int =
  i == 0 ? 1116352408 : i == 1 ? 1899447441 : i == 2 ? 3049323471 : i == 3 ? 3921009573 :
  i == 4 ? 961987163 : i == 5 ? 1508970993 : i == 6 ? 2453635748 : i == 7 ? 2870763221 :
  i == 8 ? 3624381080 : i == 9 ? 310598401 : i == 10 ? 607225278 : i == 11 ? 1426881987 :
  i == 12 ? 1925078388 : i == 13 ? 2162078206 : i == 14 ? 2614888103 : i == 15 ? 3248222580 :
  i == 16 ? 3835390401 : i == 17 ? 4022224774 : i == 18 ? 264347078 : i == 19 ? 604807628 :
  i == 20 ? 770255983 : i == 21 ? 1249150122 : i == 22 ? 1555081692 : i == 23 ? 1996064986 :
  i == 24 ? 2554220882 : i == 25 ? 2821834349 : i == 26 ? 2952996808 : i == 27 ? 3210313671 :
  i == 28 ? 3336571891 : i == 29 ? 3584528711 : i == 30 ? 113926993 : i == 31 ? 338241895 :
  i == 32 ? 666307205 : i == 33 ? 773529912 : i == 34 ? 1294757372 : i == 35 ? 1396182291 :
  i == 36 ? 1695183700 : i == 37 ? 1986661051 : i == 38 ? 2177026350 : i == 39 ? 2456956037 :
  i == 40 ? 2730485921 : i == 41 ? 2820302411 : i == 42 ? 3259730800 : i == 43 ? 3345764771 :
  i == 44 ? 3516065817 : i == 45 ? 3600352804 : i == 46 ? 4094571909 : i == 47 ? 275423344 :
  i == 48 ? 430227734 : i == 49 ? 506948616 : i == 50 ? 659060556 : i == 51 ? 883997877 :
  i == 52 ? 958139571 : i == 53 ? 1322822218 : i == 54 ? 1537002063 : i == 55 ? 1747873779 :
  i == 56 ? 1955562222 : i == 57 ? 2024104815 : i == 58 ? 2227730452 : i == 59 ? 2361852424 :
  i == 60 ? 2428436474 : i == 61 ? 2756734187 : i == 62 ? 3204031479 : 3329325298;

fn sha_k_init(b:int, i:int) -> int =
  let _w = bslice_put_u32_le(b, i << 2, sha_k(i)) in b;

effect(mmap)
fn init_sha(b:int) -> int =
  iterate(sha_k_init, 64, b);

fn sha_w_load(b:int, i:int) -> int =
  let off = bslice_get_u64_le(b, 672) + (i << 2) in
  let v = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) |
          (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
  let _w = bslice_put_u32_le(b, 320 + (i << 2), v) in b;

fn sha_w_ext(b:int, k:int) -> int =
  let i = k + 16 in
  let w15 = bslice_get_u32_le(b, 320 + ((i - 15) << 2)) in
  let w2 = bslice_get_u32_le(b, 320 + ((i - 2) << 2)) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ ((w15 & 4294967295) >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ ((w2 & 4294967295) >> 10)) & 4294967295 in
  let w = (bslice_get_u32_le(b, 320 + ((i - 16) << 2)) + s0 + bslice_get_u32_le(b, 320 + ((i - 7) << 2)) + s1) & 4294967295 in
  let _w = bslice_put_u32_le(b, 320 + (i << 2), w) in b;

fn sha_rnd(b:int, i:int) -> int =
  let a = bslice_get_u32_le(b, 288) in let bb = bslice_get_u32_le(b, 292) in let c = bslice_get_u32_le(b, 296) in let d = bslice_get_u32_le(b, 300) in
  let e = bslice_get_u32_le(b, 304) in let f = bslice_get_u32_le(b, 308) in let g = bslice_get_u32_le(b, 312) in let h = bslice_get_u32_le(b, 316) in
  let S1 = (ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + bslice_get_u32_le(b, i << 2) + bslice_get_u32_le(b, 320 + (i << 2))) & 4294967295 in
  let S0 = (ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22)) & 4294967295 in
  let mj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (S0 + mj) & 4294967295 in
  let z = bslice_put_u32_le(b, 316, g) + bslice_put_u32_le(b, 312, f) + bslice_put_u32_le(b, 308, e) + bslice_put_u32_le(b, 304, (d + t1) & 4294967295) +
          bslice_put_u32_le(b, 300, c) + bslice_put_u32_le(b, 296, bb) + bslice_put_u32_le(b, 292, a) + bslice_put_u32_le(b, 288, (t1 + t2) & 4294967295) in
  b + (z & 0);

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = bslice_put_u64_le(b, 672, blk_off) in
  let b1 = iterate(sha_w_load, 16, b + (z0 & 0)) in
  let b2 = iterate(sha_w_ext, 48, b1) in
  let z1 = bslice_put_u32_le(b2, 288, bslice_get_u32_le(b2, 256)) + bslice_put_u32_le(b2, 292, bslice_get_u32_le(b2, 260)) +
           bslice_put_u32_le(b2, 296, bslice_get_u32_le(b2, 264)) + bslice_put_u32_le(b2, 300, bslice_get_u32_le(b2, 268)) +
           bslice_put_u32_le(b2, 304, bslice_get_u32_le(b2, 272)) + bslice_put_u32_le(b2, 308, bslice_get_u32_le(b2, 276)) +
           bslice_put_u32_le(b2, 312, bslice_get_u32_le(b2, 280)) + bslice_put_u32_le(b2, 316, bslice_get_u32_le(b2, 284)) in
  let b3 = iterate(sha_rnd, 64, b2 + (z1 & 0)) in
  let z2 = bslice_put_u32_le(b3, 256, (bslice_get_u32_le(b3, 256) + bslice_get_u32_le(b3, 288)) & 4294967295) +
           bslice_put_u32_le(b3, 260, (bslice_get_u32_le(b3, 260) + bslice_get_u32_le(b3, 292)) & 4294967295) +
           bslice_put_u32_le(b3, 264, (bslice_get_u32_le(b3, 264) + bslice_get_u32_le(b3, 296)) & 4294967295) +
           bslice_put_u32_le(b3, 268, (bslice_get_u32_le(b3, 268) + bslice_get_u32_le(b3, 300)) & 4294967295) +
           bslice_put_u32_le(b3, 272, (bslice_get_u32_le(b3, 272) + bslice_get_u32_le(b3, 304)) & 4294967295) +
           bslice_put_u32_le(b3, 276, (bslice_get_u32_le(b3, 276) + bslice_get_u32_le(b3, 308)) & 4294967295) +
           bslice_put_u32_le(b3, 280, (bslice_get_u32_le(b3, 280) + bslice_get_u32_le(b3, 312)) & 4294967295) +
           bslice_put_u32_le(b3, 284, (bslice_get_u32_le(b3, 284) + bslice_get_u32_le(b3, 316)) & 4294967295) in
  b3 + (z2 & 0);

effect(mmap)
fn sha_blk_step(b:int, i:int) -> int =
  sha_compress(b, bslice_get_u64_le(b, 680) + (i << 6));

fn hex_ch(n:int) -> int = n < 10 ? (48 + n) : (87 + n);

fn sha_hex_step(b:int, i:int) -> int =
  let w = bslice_get_u32_le(b, 256 + ((i >> 3) << 2)) in
  let sh = (7 - (i & 7)) << 2 in
  let nib = (w >> sh) & 15 in
  let z = buf_set_byte(b, bslice_get_u64_le(b, 688) + i, hex_ch(nib)) in
  b + (z & 0);

effect(mmap)
fn sha256_hex_at(b:int, src:int, len:int, dst:int) -> int =
  let z0 = bslice_put_u32_le(b, 256, 1779033703) + bslice_put_u32_le(b, 260, 3144134277) +
           bslice_put_u32_le(b, 264, 1013904242) + bslice_put_u32_le(b, 268, 2773480762) +
           bslice_put_u32_le(b, 272, 1359893119) + bslice_put_u32_le(b, 276, 2600822924) +
           bslice_put_u32_le(b, 280, 528734635)  + bslice_put_u32_le(b, 284, 1541459225) +
           bslice_put_u64_le(b, 680, src) + bslice_put_u64_le(b, 688, dst) in
  let nblk = len >> 6 in
  let b1 = nblk > 0 ? iterate(sha_blk_step, nblk, b + (z0 & 0)) : (b + (z0 & 0)) in
  let rem = len & 63 in
  let bz = zero_bytes(b1, 600, 64) in
  let bc = rem > 0 ? (bz + (bslice_copy_n(bz, 600, bz, src + (nblk << 6), rem) & 0)) : bz in
  let z1 = buf_set_byte(bc, 600 + rem, 128) in
  let b2 = (rem >= 56) ?
    (let bx = sha_compress(bc + (z1 & 0), 600) in zero_bytes(bx, 600, 64)) :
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
  let b3 = sha_compress(b2 + (z2 & 0), 600) in
  let b4 = iterate(sha_hex_step, 64, b3) in
  b4 + (buf_set_byte(b4, dst + 64, 0) & 0);

// ---- Fail-closed parse/effect/signature verification for .gs source ----
// Checks: non-empty, no NUL, balanced () {} [], closed strings, fn->arrow parity, effect(...) charset
// Scalar slots: 2056=paren, 2064=brace, 2072=brack, 2080=in_str, 2088=in_cmt, 2096=esc,
//               2104=err, 2112=src_off, 2128=fn_cnt, 2136=arrow_cnt, 2144=in_eff, 2152=src_len
fn is_id_ch(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

fn is_eff_ch(c:int) -> int =
  (is_id_ch(c) != 0 || c == 44 || c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn ver_step(b:int, i:int) -> int =
  let err = bslice_get_u64_le(b, 2104) in
  let off = bslice_get_u64_le(b, 2112) in
  let slen = bslice_get_u64_le(b, 2152) in
  let c = err != 0 ? 0 : buf_byte(b, off + i) in
  let in_cmt = bslice_get_u64_le(b, 2088) in
  let in_str = bslice_get_u64_le(b, 2080) in
  let esc = bslice_get_u64_le(b, 2096) in
  let in_eff = bslice_get_u64_le(b, 2144) in
  let z_tok = (err != 0 || in_cmt != 0 || in_str != 0 || in_eff != 0) ? 0 :
    (let prev_ok = (i == 0 || is_id_ch(buf_byte(b, off + i - 1)) == 0) ? 1 : 0 in
     let z_fn = (prev_ok == 1 && i + 2 < slen && c == 102 &&
                 buf_byte(b, off + i + 1) == 110 &&
                 (buf_byte(b, off + i + 2) == 32 || buf_byte(b, off + i + 2) == 9)) ?
                bslice_put_u64_le(b, 2128, bslice_get_u64_le(b, 2128) + 1) : 0 in
     let z_ar = (i + 1 < slen && c == 45 && buf_byte(b, off + i + 1) == 62) ?
                bslice_put_u64_le(b, 2136, bslice_get_u64_le(b, 2136) + 1) : 0 in
     let z_ef = (prev_ok == 1 && i + 6 < slen && c == 101 &&
                 buf_byte(b, off + i + 1) == 102 && buf_byte(b, off + i + 2) == 102 &&
                 buf_byte(b, off + i + 3) == 101 && buf_byte(b, off + i + 4) == 99 &&
                 buf_byte(b, off + i + 5) == 116 && buf_byte(b, off + i + 6) == 40) ?
                bslice_put_u64_le(b, 2144, 1) : 0 in
     z_fn + z_ar + z_ef) in
  let z = err != 0 ? 0 :
    (c == 0 ? bslice_put_u64_le(b, 2104, 1) :
     (in_cmt != 0 ? (c == 10 ? bslice_put_u64_le(b, 2088, 0) : 0) :
      (in_str != 0 ?
        (esc != 0 ? bslice_put_u64_le(b, 2096, 0) :
         (c == 92 ? bslice_put_u64_le(b, 2096, 1) : (c == 34 ? bslice_put_u64_le(b, 2080, 0) : 0))) :
        (in_eff == 2 ?
          (c == 41 ? (bslice_put_u64_le(b, 2144, 0) + (bslice_get_u64_le(b, 2056) <= 0 ? bslice_put_u64_le(b, 2104, 2) : bslice_put_u64_le(b, 2056, bslice_get_u64_le(b, 2056) - 1))) :
           (is_eff_ch(c) == 0 ? bslice_put_u64_le(b, 2104, 5) : 0)) :
         (in_eff == 1 && c == 40 ? (bslice_put_u64_le(b, 2144, 2) + bslice_put_u64_le(b, 2056, bslice_get_u64_le(b, 2056) + 1)) :
          (c == 47 && i + 1 < slen && buf_byte(b, off + i + 1) == 47 ? bslice_put_u64_le(b, 2088, 1) :
           (c == 34 ? bslice_put_u64_le(b, 2080, 1) :
            (c == 40 ? bslice_put_u64_le(b, 2056, bslice_get_u64_le(b, 2056) + 1) :
             (c == 41 ? (bslice_get_u64_le(b, 2056) <= 0 ? bslice_put_u64_le(b, 2104, 2) : bslice_put_u64_le(b, 2056, bslice_get_u64_le(b, 2056) - 1)) :
              (c == 123 ? bslice_put_u64_le(b, 2064, bslice_get_u64_le(b, 2064) + 1) :
               (c == 125 ? (bslice_get_u64_le(b, 2064) <= 0 ? bslice_put_u64_le(b, 2104, 3) : bslice_put_u64_le(b, 2064, bslice_get_u64_le(b, 2064) - 1)) :
                (c == 91 ? bslice_put_u64_le(b, 2072, bslice_get_u64_le(b, 2072) + 1) :
                 (c == 93 ? (bslice_get_u64_le(b, 2072) <= 0 ? bslice_put_u64_le(b, 2104, 4) : bslice_put_u64_le(b, 2072, bslice_get_u64_le(b, 2072) - 1)) : 0))))))))))))) in
  b + ((z_tok + z) & 0);

effect(mmap)
fn verify_gs_source(b:int, src_off:int, len:int) -> int =
  len <= 0 ? -1 :
  (let z = bslice_put_u64_le(b, 2056, 0) + bslice_put_u64_le(b, 2064, 0) + bslice_put_u64_le(b, 2072, 0) +
           bslice_put_u64_le(b, 2080, 0) + bslice_put_u64_le(b, 2088, 0) + bslice_put_u64_le(b, 2096, 0) +
           bslice_put_u64_le(b, 2104, 0) + bslice_put_u64_le(b, 2112, src_off) +
           bslice_put_u64_le(b, 2128, 0) + bslice_put_u64_le(b, 2136, 0) + bslice_put_u64_le(b, 2144, 0) +
           bslice_put_u64_le(b, 2152, len) in
   let b1 = iterate(ver_step, len, b + (z & 0)) in
   (bslice_get_u64_le(b1, 2104) == 0 && bslice_get_u64_le(b1, 2080) == 0 && bslice_get_u64_le(b1, 2144) == 0 &&
    bslice_get_u64_le(b1, 2056) == 0 && bslice_get_u64_le(b1, 2064) == 0 && bslice_get_u64_le(b1, 2072) == 0 &&
    bslice_get_u64_le(b1, 2136) >= bslice_get_u64_le(b1, 2128)) ? 0 : -1);

// ---- Atomic filesystem primitives ----
effect(mmap, openat, write, close)
fn write_obj_excl(b:int, path_off:int, src_off:int, len:int) -> int =
  let fd = sys_openat(-100, b + path_off, 524993, 384) in
  fd == -17 ? 0 : (fd < 0 ? -1 : (let w = write_all(b, fd, src_off, len) in let cl = sys_close(fd) in (w == 0 && cl == 0) ? 0 : -1));

effect(mmap, openat, write, close, rename, unlink, getpid)
fn write_file_atomic(b:int, path_off:int, src_off:int, len:int) -> int =
  let plen = slen_at(b, path_off, 480) in
  let p0 = buf_app_bytes(b, 12160, 0, path_off, plen, 500) in
  let p1 = buf_app_u8(b, 12160, p0, 46, 500) in
  let p2 = buf_app_i64(b, 12160, p1, sys_getpid()) in
  let p3 = buf_app_cstr(b, 12160, p2, 16500, 508) in
  let bp = b + (p3 & 0) in
  let fd = sys_openat(-100, bp + 12160, 524865, 384) in
  fd < 0 ? -1 :
  (let w = write_all(b, fd, src_off, len) in
   let c = sys_close(fd) in
   (w != 0 || c < 0) ?
     (let u = sys_unlink(b + 12160) in -1) :
     (let r = sys_rename(b + 12160, b + path_off) in
      r == 0 ? 0 : (let u = sys_unlink(b + 12160) in -1)));

effect(mmap, openat, write, close)
fn append_file(b:int, path_off:int, src_off:int, len:int) -> int =
  // O_WRONLY | O_CREAT | O_APPEND | O_CLOEXEC = 1 | 64 | 1024 | 524288 = 525377
  let fd = sys_openat(-100, b + path_off, 525377, 384) in
  fd < 0 ? -1 :
  (let w = write_all(b, fd, src_off, len) in
   let c = sys_close(fd) in
   (w == 0 && c >= 0) ? 0 : -1);

// ---- Kernel flock helpers (LOCK_EX=2, LOCK_UN=8) on <store>/land.lock ----
effect(mmap, openat, flock, close)
fn lock_store(b:int, store_off:int) -> int =
  let b1 = join2(b, 11900, store_off, 17296) in
  let fd = sys_openat(-100, b1 + 11900, 524353, 384) in
  fd < 0 ? -1 :
  (let rc = sys_flock(fd, 2) in
   rc == 0 ? fd : (let c = sys_close(fd) in -1));

effect(flock, close)
fn unlock_store(fd:int) -> int =
  fd < 0 ? 0 :
  (let u = sys_flock(fd, 8) in
   let c = sys_close(fd) in
   0);

// ---- Path builders ----
effect(mmap)
fn join2(b:int, dst:int, a:int, bb:int) -> int =
  let p0 = buf_app_cstr(b, dst, 0, a, 508) in
  let p1 = buf_app_u8(b, dst, p0, 47, 508) in
  let p2 = buf_app_cstr(b, dst, p1, bb, 508) in
  p2 >= 0 ? b : b;

effect(mmap)
fn join3(b:int, dst:int, a:int, bb:int, c:int) -> int =
  let p0 = buf_app_cstr(b, dst, 0, a, 508) in
  let p1 = buf_app_u8(b, dst, p0, 47, 508) in
  let p2 = buf_app_cstr(b, dst, p1, bb, 508) in
  let p3 = buf_app_u8(b, dst, p2, 47, 508) in
  let p4 = buf_app_cstr(b, dst, p3, c, 508) in
  p4 >= 0 ? b : b;

effect(mmap, mkdir)
fn ensure_store_dirs(b:int, store:int) -> int =
  mkdir_ok(b, store) != 0 ? -1 :
  (let b1 = join2(b, 9600, store, 16512) in
   let b2 = join2(b1, 10112, store, 16524) in
   let b3 = join2(b2, 10624, store, 16532) in
   (mkdir_ok(b3, 9600) == 0 && mkdir_ok(b3, 10112) == 0 && mkdir_ok(b3, 10624) == 0) ? 0 : -1);

// ---- Monotonic clock + ASCII u64 parser for crash-safe TTL leases ----
effect(mmap, clock_gettime)
fn now_mono_sec(b:int) -> int =
  let rc = sys_clock_gettime(1, b + 12544) in
  rc < 0 ? 0 : bslice_get_u64_le(b, 12544);

fn parse_u64_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 2428) != 0 ? b :
  (let c = buf_byte(b, bslice_get_u64_le(b, 2420) + i) in
   (c < 48 || c > 57) ?
     (let z = bslice_put_u64_le(b, 2428, 1) in b + (z & 0)) :
     (let z = bslice_put_u64_le(b, 2412, bslice_get_u64_le(b, 2412) * 10 + (c - 48)) in b + (z & 0)));

effect(mmap)
fn parse_u64_at(b:int, off:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 2412, 0) + bslice_put_u64_le(b, 2420, off) + bslice_put_u64_le(b, 2428, 0) in
  let b1 = iterate(parse_u64_step, cap, b + (z & 0)) in
  bslice_get_u64_le(b1, 2412);

fn find_tab_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 2436) >= 0 ? b :
  (let c = buf_byte(b, bslice_get_u64_le(b, 2420) + i) in
   c == 9 ?
     (let z = bslice_put_u64_le(b, 2436, i) in b + (z & 0)) :
     ((c == 0 || c == 10) ?
       (let z = bslice_put_u64_le(b, 2436, 999999) in b + (z & 0)) : b));

effect(mmap)
fn find_tab_at(b:int, off:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 2420, off) + bslice_put_u64_le(b, 2436, -1) in
  let b1 = iterate(find_tab_step, cap, b + (z & 0)) in
  let pos = bslice_get_u64_le(b1, 2436) in
  (pos >= 0 && pos < cap) ? pos : -1;

// Format: "<pid>\t<mono_sec>\t<ttl_sec>\n" (fail-closed on unreadable/legacy lease)
effect(mmap, openat, read, close)
fn lease_is_stale(b:int, lease_path:int, now_s:int) -> int =
  let n = read_file_into(b, lease_path, 12736, 60) in
  n <= 0 ? 0 :
  (let z0 = buf_set_byte(b, 12736 + n, 0) in
   let b1 = b + (z0 & 0) in
   let t1 = find_tab_at(b1, 12736, n) in
   t1 < 0 ? 0 :
   (let off1 = 12736 + t1 + 1 in
    let rem1 = n - (t1 + 1) in
    let lease_ts = parse_u64_at(b1, off1, rem1) in
    let t2 = find_tab_at(b1, off1, rem1) in
    let lease_ttl = t2 >= 0 ? parse_u64_at(b1, off1 + t2 + 1, rem1 - (t2 + 1)) : 90 in
    (lease_ts > 0 && now_s >= lease_ts && (now_s - lease_ts) >= lease_ttl) ? 1 : 0));

effect(mmap, openat, write, close, getpid)
fn try_create_lease(b:int, lease_path:int, now_s:int, ttl_s:int) -> int =
  let fd = sys_openat(-100, b + lease_path, 655553, 384) in
  fd < 0 ? -1 :
  (let p0 = buf_app_i64(b, 12672, 0, sys_getpid()) in
   let p1 = buf_app_u8(b, 12672, p0, 9, 60) in
   let p2 = buf_app_i64(b, 12672, p1, now_s) in
   let p3 = buf_app_u8(b, 12672, p2, 9, 60) in
   let p4 = buf_app_i64(b, 12672, p3, ttl_s) in
   let p5 = buf_app_u8(b, 12672, p4, 10, 60) in
   let w = write_all(b, fd, 12672, p5) in
   let c = sys_close(fd) in
   0);

// ---- Lease acquire with crash-safe TTL stale-lease auto-reclaim ----
effect(mmap, openat, read, write, close, unlink, getpid, clock_gettime)
fn acquire_lease_ttl(b:int, lease_path:int, ttl_s:int) -> int =
  let now_s = now_mono_sec(b) in
  try_create_lease(b, lease_path, now_s, ttl_s) == 0 ? 0 :
  (lease_is_stale(b, lease_path, now_s) == 1 ?
    (let u = sys_unlink(b + lease_path) in
     try_create_lease(b + (u & 0), lease_path, now_s, ttl_s)) :
    -1);

effect(mmap, openat, read, write, close, unlink, getpid, clock_gettime)
fn acquire_lease_once(b:int, lease_path:int) -> int =
  acquire_lease_ttl(b, lease_path, 90);

// ---- Read current ref hash (first 64 bytes) or write "NONE\0" ----
effect(mmap, openat, read, close)
fn read_ref_hash(b:int, ref_path:int, hash_out:int) -> int =
  let n = read_file_into(b, ref_path, 12800, 500) in
  n < 64 ?
    (let z = buf_set_byte(b, hash_out, 78) + buf_set_byte(b, hash_out + 1, 79) +
             buf_set_byte(b, hash_out + 2, 78) + buf_set_byte(b, hash_out + 3, 69) +
             buf_set_byte(b, hash_out + 4, 0) in 0) :
    (let b1 = (b + (bslice_copy_n(b, hash_out, b, 12800, 64) & 0)) in
     let z = buf_set_byte(b1, hash_out + 64, 0) in 1);

// ---- String table initializer (strings placed cleanly at 16400+) ----
effect(mmap)
fn ps(b:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  buf_set_byte(b, off, c0) + buf_set_byte(b, off + 1, c1) +
  buf_set_byte(b, off + 2, c2) + buf_set_byte(b, off + 3, c3);

effect(mmap)
fn init_strs_0(b:int) -> int =
  let z =
    // 16500: ".tmp\0"
    ps(b, 16500, 46, 116, 109, 112) + buf_set_byte(b, 16504, 0) +
    // 16512: "objects\0"
    ps(b, 16512, 111, 98, 106, 101) + ps(b, 16516, 99, 116, 115, 0) +
    // 16524: "refs\0"
    ps(b, 16524, 114, 101, 102, 115) + buf_set_byte(b, 16528, 0) +
    // 16532: "leases\0"
    ps(b, 16532, 108, 101, 97, 115) + ps(b, 16536, 101, 115, 0, 0) +
    // 16544: "txlog.jsonl\0"
    ps(b, 16544, 116, 120, 108, 111) + ps(b, 16548, 103, 46, 106, 115) + ps(b, 16552, 111, 110, 108, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs_1(b:int) -> int =
  let z =
    // 16560: ".ref\0"
    ps(b, 16560, 46, 114, 101, 102) + buf_set_byte(b, 16564, 0) +
    // 16568: ".lease\0"
    ps(b, 16568, 46, 108, 101, 97) + ps(b, 16572, 115, 101, 0, 0) +
    // 16580: "NONE\0"
    ps(b, 16580, 78, 79, 78, 69) + buf_set_byte(b, 16584, 0) +
    // 16588: "--base\0"
    ps(b, 16588, 45, 45, 98, 97) + ps(b, 16592, 115, 101, 0, 0) +
    // 16600: "init\0"
    ps(b, 16600, 105, 110, 105, 116) + buf_set_byte(b, 16604, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs_2(b:int) -> int =
  let z =
    // 16608: "lease\0"
    ps(b, 16608, 108, 101, 97, 115) + ps(b, 16612, 101, 0, 0, 0) +
    // 16616: "release\0"
    ps(b, 16616, 114, 101, 108, 101) + ps(b, 16620, 97, 115, 101, 0) +
    // 16628: "commit\0"
    ps(b, 16628, 99, 111, 109, 109) + ps(b, 16632, 105, 116, 0, 0) +
    // 16640: "batch-commit\0"
    ps(b, 16640, 98, 97, 116, 99) + ps(b, 16644, 104, 45, 99, 111) + ps(b, 16648, 109, 109, 105, 116) + buf_set_byte(b, 16652, 0) +
    // 16656: "materialize\0"
    ps(b, 16656, 109, 97, 116, 101) + ps(b, 16660, 114, 105, 97, 108) + ps(b, 16664, 105, 122, 101, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs_3(b:int) -> int =
  let z =
    // 16672: "gc\0"
    ps(b, 16672, 103, 99, 0, 0) +
    // 16680: "land\0"
    ps(b, 16680, 108, 97, 110, 100) + buf_set_byte(b, 16684, 0) +
    // 16688: "selftest\0"
    ps(b, 16688, 115, 101, 108, 102) + ps(b, 16692, 116, 101, 115, 116) + buf_set_byte(b, 16696, 0) +
    // 16704: "projected_symbols.gs\0"
    ps(b, 16704, 112, 114, 111, 106) + ps(b, 16708, 101, 99, 116, 101) + ps(b, 16712, 100, 95, 115, 121) +
    ps(b, 16716, 109, 98, 111, 108) + ps(b, 16720, 115, 46, 103, 115) + buf_set_byte(b, 16724, 0) +
    // 16736: "MANIFEST.sha256\0"
    ps(b, 16736, 77, 65, 78, 73) + ps(b, 16740, 70, 69, 83, 84) + ps(b, 16744, 46, 115, 104, 97) +
    ps(b, 16748, 50, 53, 54, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs_4(b:int) -> int =
  let z =
    // 16760: "// sym: "
    ps(b, 16760, 47, 47, 32, 115) + ps(b, 16764, 121, 109, 58, 32) + buf_set_byte(b, 16768, 0) +
    // 16776: "  projected_symbols.gs\n\0"
    ps(b, 16776, 32, 32, 112, 114) + ps(b, 16780, 111, 106, 101, 99) + ps(b, 16784, 116, 101, 100, 95) +
    ps(b, 16788, 115, 121, 109, 98) + ps(b, 16792, 111, 108, 115, 46) + ps(b, 16796, 103, 115, 10, 0) +
    // 16808: "{\"ok\":true"
    ps(b, 16808, 123, 34, 111, 107) + ps(b, 16812, 34, 58, 116, 114) + ps(b, 16816, 117, 101, 0, 0) +
    // 16824: "{\"ok\":false"
    ps(b, 16824, 123, 34, 111, 107) + ps(b, 16828, 34, 58, 102, 97) + ps(b, 16832, 108, 115, 101, 0) +
    // 16840: ",\"sym\":\""
    ps(b, 16840, 44, 34, 115, 121) + ps(b, 16844, 109, 34, 58, 34) + buf_set_byte(b, 16848, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs_5(b:int) -> int =
  let z =
    // 16856: ",\"sha\":\""
    ps(b, 16856, 44, 34, 115, 104) + ps(b, 16860, 97, 34, 58, 34) + buf_set_byte(b, 16864, 0) +
    // 16872: ",\"base\":\""
    ps(b, 16872, 44, 34, 98, 97) + ps(b, 16876, 115, 101, 34, 58) + buf_set_byte(b, 16880, 34) + buf_set_byte(b, 16881, 0) +
    // 16888: ",\"err\":\""
    ps(b, 16888, 44, 34, 101, 114) + ps(b, 16892, 114, 34, 58, 34) + buf_set_byte(b, 16896, 0) +
    // 16904: "\"}\n\0"
    ps(b, 16904, 34, 125, 10, 0) +
    // 16912: "}\n\0"
    ps(b, 16912, 125, 10, 0, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs_6(b:int) -> int =
  let z =
    // 16920: ",\"actual\":\""
    ps(b, 16920, 44, 34, 97, 99) + ps(b, 16924, 116, 117, 97, 108) + ps(b, 16928, 34, 58, 34, 0) +
    // 16936: ",\"cnt\":"
    ps(b, 16936, 44, 34, 99, 110) + ps(b, 16940, 116, 34, 58, 0) +
    // 16948: ",\"live\":"
    ps(b, 16948, 44, 34, 108, 105) + ps(b, 16952, 118, 101, 34, 58) + buf_set_byte(b, 16956, 0) +
    // 16964: ",\"removed\":"
    ps(b, 16964, 44, 34, 114, 101) + ps(b, 16968, 109, 111, 118, 101) + ps(b, 16972, 100, 34, 58, 0) +
    // 16980: ",\"tx_count\":"
    ps(b, 16980, 44, 34, 116, 120) + ps(b, 16984, 95, 99, 111, 117) + ps(b, 16988, 110, 116, 34, 58) + buf_set_byte(b, 16992, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs_7(b:int) -> int =
  let z =
    // 17000: "occ_conflict\0"
    ps(b, 17000, 111, 99, 99, 95) + ps(b, 17004, 99, 111, 110, 102) + ps(b, 17008, 108, 105, 99, 116) + buf_set_byte(b, 17012, 0) +
    // 17020: "lease_busy\0"
    ps(b, 17020, 108, 101, 97, 115) + ps(b, 17024, 101, 95, 98, 117) + ps(b, 17028, 115, 121, 0, 0) +
    // 17036: "parse_error\0"
    ps(b, 17036, 112, 97, 114, 115) + ps(b, 17040, 101, 95, 101, 114) + ps(b, 17044, 114, 111, 114, 0) +
    // 17052: "bad_args\0"
    ps(b, 17052, 98, 97, 100, 95) + ps(b, 17056, 97, 114, 103, 115) + buf_set_byte(b, 17060, 0) +
    // 17068: "io_error\0"
    ps(b, 17068, 105, 111, 95, 101) + ps(b, 17072, 114, 114, 111, 114) + buf_set_byte(b, 17076, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs_8(b:int) -> int =
  let z =
    // 17084: "\",\"cmd\":\""
    ps(b, 17084, 34, 44, 34, 99) + ps(b, 17088, 109, 100, 34, 58) + buf_set_byte(b, 17092, 34) + buf_set_byte(b, 17093, 0) +
    // 17100: ",\"cmd\":\""
    ps(b, 17100, 44, 34, 99, 109) + ps(b, 17104, 100, 34, 58, 34) + buf_set_byte(b, 17108, 0) +
    // 17116: "\",\""
    ps(b, 17116, 34, 44, 34, 0) +
    // 17124: "\"\0"
    ps(b, 17124, 34, 0, 0, 0) +
    // 17132: "\n\0"
    ps(b, 17132, 10, 0, 0, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs_9(b:int) -> int =
  let z =
    // 17140: "abc\0"
    ps(b, 17140, 97, 98, 99, 0) +
    // 17148: ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad (64B)
    ps(b, 17148, 98, 97, 55, 56) + ps(b, 17152, 49, 54, 98, 102) + ps(b, 17156, 56, 102, 48, 49) + ps(b, 17160, 99, 102, 101, 97) +
    ps(b, 17164, 52, 49, 52, 49) + ps(b, 17168, 52, 48, 100, 101) + ps(b, 17172, 53, 100, 97, 101) + ps(b, 17176, 50, 50, 50, 51) +
    ps(b, 17180, 98, 48, 48, 51) + ps(b, 17184, 54, 49, 97, 51) + ps(b, 17188, 57, 54, 49, 55) + ps(b, 17192, 55, 97, 57, 99) +
    ps(b, 17196, 98, 52, 49, 48) + ps(b, 17200, 102, 102, 54, 49) + ps(b, 17204, 102, 50, 48, 48) + ps(b, 17208, 49, 53, 97, 100) +
    buf_set_byte(b, 17212, 0) +
    // 17220: "fn ok(x:int) -> int = x;\n"
    ps(b, 17220, 102, 110, 32, 111) + ps(b, 17224, 107, 40, 120, 58) + ps(b, 17228, 105, 110, 116, 41) +
    ps(b, 17232, 32, 45, 62, 32) + ps(b, 17236, 105, 110, 116, 32) + ps(b, 17240, 61, 32, 120, 59) +
    ps(b, 17244, 10, 0, 0, 0) +
    // 17256: "fn bad(x:int -> int = x;\n"
    ps(b, 17256, 102, 110, 32, 98) + ps(b, 17260, 97, 100, 40, 120) + ps(b, 17264, 58, 105, 110, 116) +
    ps(b, 17268, 32, 45, 62, 32) + ps(b, 17272, 105, 110, 116, 32) + ps(b, 17276, 61, 32, 120, 59) +
    ps(b, 17280, 10, 0, 0, 0) +
    // 17296: "land.lock\0"
    ps(b, 17296, 108, 97, 110, 100) + ps(b, 17300, 46, 108, 111, 99) + ps(b, 17304, 107, 0, 0, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs_10(b:int) -> int =
  let z =
    // 17312: ",\"locked\":true\0"
    ps(b, 17312, 44, 34, 108, 111) + ps(b, 17316, 99, 107, 101, 100) +
    ps(b, 17320, 34, 58, 116, 114) + ps(b, 17324, 117, 101, 0, 0) in
  b + (z & 0);

effect(mmap)
fn init_strs(b:int) -> int =
  let b0 = init_strs_0(b) in
  let b1 = init_strs_1(b0) in
  let b2 = init_strs_2(b1) in
  let b3 = init_strs_3(b2) in
  let b4 = init_strs_4(b3) in
  let b5 = init_strs_5(b4) in
  let b6 = init_strs_6(b5) in
  let b7 = init_strs_7(b6) in
  let b8 = init_strs_8(b7) in
  let b9 = init_strs_9(b8) in
  init_strs_10(b9);

// ---- Error emitter ----
effect(mmap, write)
fn emit_err_json(b:int, err_off:int, code:int) -> int =
  let bo = out_reset(b) in
  let bo1 = out_cstr(bo, 16824) in
  let bo2 = out_cstr(bo1, 16888) in
  let bo3 = out_cstr(bo2, err_off) in
  let bo4 = out_cstr(bo3, 16904) in
  let fl = out_flush(bo4, 1) in
  code;

// ---- Helper: build ref_path (10112), lease_path (10624), obj_path (11136) for sym_off ----
// Also writes sym_sha64 at 13056, content_sha64 at 13184
effect(mmap)
fn make_sym_paths(b:int, store:int, sym_off:int) -> int =
  let sl = slen_at(b, sym_off, 256) in
  let b1 = sha256_hex_at(b, sym_off, sl, 13056) in
  let p0 = buf_app_bytes(b1, 13312, 0, 13056, 64, 80) in
  let p1 = buf_app_cstr(b1, 13312, p0, 16560, 80) in
  let p2 = buf_app_bytes(b1, 13440, 0, 13056, 64, 80) in
  let p3 = buf_app_cstr(b1, 13440, p2, 16568, 80) in
  let b2 = join3(b1 + ((p1 + p3) & 0), 10112, store, 16524, 13312) in
  join3(b2, 10624, store, 16532, 13440);

// ---- cmd_init <store> ----
effect(mmap, mkdir, write)
fn cmd_init(b:int) -> int =
  cli_argc() < 3 ? emit_err_json(b, 17052, 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   ensure_store_dirs(b1, 8192) != 0 ? emit_err_json(b1, 17068, 1) :
   (let bo = out_reset(b1) in
    let bo1 = out_cstr(bo, 16808) in
    let bo2 = out_cstr(bo1, 17100) in
    let bo3 = out_cstr(bo2, 16600) in
    let bo4 = out_cstr(bo3, 16904) in
    let fl = out_flush(bo4, 1) in
    0));

// ---- cmd_lease <store> <sym> ----
effect(mmap, mkdir, openat, read, write, close, unlink, getpid, clock_gettime)
fn cmd_lease(b:int) -> int =
  cli_argc() < 4 ? emit_err_json(b, 17052, 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let b2t = cli_argc() >= 5 ? copy_argv(b2, 4, 12560) : b2 in
   let ttl_s = cli_argc() >= 5 ? parse_u64_at(b2t, 12560, 16) : 90 in
   ensure_store_dirs(b2t, 8192) != 0 ? emit_err_json(b2t, 17068, 1) :
   (let b3 = make_sym_paths(b2t, 8192, 8704) in
    acquire_lease_ttl(b3, 10624, ttl_s) != 0 ? emit_err_json(b3, 17020, 3) :
    (let bo = out_reset(b3) in
     let bo1 = out_cstr(bo, 16808) in
     let bo2 = out_cstr(bo1, 17100) in
     let bo3 = out_cstr(bo2, 16608) in
     let bo4 = out_cstr(bo3, 17124) in
     let bo5 = out_cstr(bo4, 16840) in
     let bo6 = out_cstr(bo5, 8704) in
     let bo7 = out_cstr(bo6, 16904) in
     let fl = out_flush(bo7, 1) in
     0)));

// ---- cmd_release <store> <sym> ----
effect(mmap, unlink, write)
fn cmd_release(b:int) -> int =
  cli_argc() < 4 ? emit_err_json(b, 17052, 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let b3 = make_sym_paths(b2, 8192, 8704) in
   let u = sys_unlink(b3 + 10624) in
   let bo = out_reset(b3 + (u & 0)) in
   let bo1 = out_cstr(bo, 16808) in
   let bo2 = out_cstr(bo1, 17100) in
   let bo3 = out_cstr(bo2, 16616) in
   let bo4 = out_cstr(bo3, 17124) in
   let bo5 = out_cstr(bo4, 16840) in
   let bo6 = out_cstr(bo5, 8704) in
   let bo7 = out_cstr(bo6, 16904) in
   let fl = out_flush(bo7, 1) in
   0);

// ---- commit_one(b, store_off, sym_off, base_off, src_path_off) -> 0 ok, 3 occ_conflict/lease, 4 parse_error, 1 io ----
effect(mmap, mkdir, openat, read, write, close, rename, unlink, getpid, clock_gettime)
fn commit_one(b:int, store_off:int, sym_off:int, base_off:int, src_path_off:int) -> int =
  let src_len = read_file_into(b, src_path_off, 262144, 1048500) in
  src_len < 0 ? 1 :
  (verify_gs_source(b, 262144, src_len) != 0 ? 4 :
   (let b1 = make_sym_paths(b, store_off, sym_off) in
    let b2 = sha256_hex_at(b1, 262144, src_len, 13184) in
    let b3 = join3(b2, 11136, store_off, 16512, 13184) in
    acquire_lease_once(b3, 10624) != 0 ? 3 :
    (let has_prev = read_ref_hash(b3, 10112, 13568) in
     let b3p = b3 + (has_prev & 0) in
     let base_ok = ((has_prev == 0 && buf_byte(b3p, base_off) == 0) || seq_at(b3p, base_off, 13568, 80) != 0) ? 1 : 0 in
     base_ok == 0 ?
       (let ul = sys_unlink(b3 + 10624) in
        let z = bslice_put_u64_le(b3, 2120, has_prev) in
        3) :
     (let ow = write_obj_excl(b3, 11136, 262144, src_len) in
      ow != 0 ?
        (let ul = sys_unlink(b3 + 10624) in 1) :
      (let p0 = buf_app_bytes(b3, 13824, 0, 13184, 64, 500) in
       let p1 = buf_app_u8(b3, 13824, p0, 9, 500) in
       let p2 = buf_app_cstr(b3, 13824, p1, sym_off, 500) in
       let p3 = buf_app_u8(b3, 13824, p2, 9, 500) in
       let p4 = buf_app_i64(b3, 13824, p3, src_len) in
       let p5 = buf_app_u8(b3, 13824, p4, 10, 508) in
       let rw = write_file_atomic(b3 + (p5 & 0), 10112, 13824, p5) in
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

// ---- cmd_commit <store> <sym> --base <hash> <src_file> ----
effect(mmap, mkdir, openat, read, write, close, rename, unlink, getpid, clock_gettime)
fn cmd_commit(b:int) -> int =
  cli_argc() < 7 ? emit_err_json(b, 17052, 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let b3 = copy_argv(b2, 4, 9216) in
   seq_at(b3, 9216, 16588, 32) == 0 ? emit_err_json(b3, 17052, 2) :
   (let b4 = copy_argv(b3, 5, 14960) in
    let b5 = copy_argv(b4, 6, 15472) in
    ensure_store_dirs(b5, 8192) != 0 ? emit_err_json(b5, 17068, 1) :
    (let rc = commit_one(b5, 8192, 8704, 14960, 15472) in
     rc == 0 ?
       (let bo = out_reset(b5) in
        let bo1 = out_cstr(bo, 16808) in
        let bo2 = out_cstr(bo1, 17100) in
        let bo3 = out_cstr(bo2, 16628) in
        let bo4 = out_cstr(bo3, 17124) in
        let bo5 = out_cstr(bo4, 16840) in
        let bo6 = out_cstr(bo5, 8704) in
        let bo7 = out_cstr(bo6, 17124) in
        let bo8 = out_cstr(bo7, 16856) in
        let bo9 = out_bytes(bo8, 13184, 64) in
        let bo10 = out_cstr(bo9, 16904) in
        let fl = out_flush(bo10, 1) in
        0) :
     rc == 4 ? emit_err_json(b5, 17036, 4) :
     rc == 1 ? emit_err_json(b5, 17068, 1) :
       (let bo = out_reset(b5) in
        let bo1 = out_cstr(bo, 16824) in
        let bo2 = out_cstr(bo1, 16888) in
        let bo3 = out_cstr(bo2, 17000) in
        let bo4 = out_cstr(bo3, 17124) in
        let bo5 = out_cstr(bo4, 16840) in
        let bo6 = out_cstr(bo5, 8704) in
        let bo7 = out_cstr(bo6, 17124) in
        let bo8 = out_cstr(bo7, 16872) in
        let bo9 = out_cstr(bo8, 14960) in
        let bo10 = out_cstr(bo9, 17124) in
        let bo11 = out_cstr(bo10, 16920) in
        let bo12 = out_cstr(bo11, 13568) in
        let bo13 = out_cstr(bo12, 16904) in
        let fl = out_flush(bo13, 1) in
        3))));

// ---- Batch parser: lines of <sym>\t<base>\t<src_file> in G_BATCH (3407872) ----
// Stored in G_BATCH_REC (6291456), stride 1024: +0 sym, +384 base, +512 src_path
// Scalar slots: 2200=pos, 2208=len, 2216=cnt, 2224=err
fn batch_parse_line(b:int, _i:int) -> int =
  let pos = bslice_get_u64_le(b, 2200) in
  let len = bslice_get_u64_le(b, 2208) in
  let cnt = bslice_get_u64_le(b, 2216) in
  let err = bslice_get_u64_le(b, 2224) in
  let z = (err != 0 || pos >= len || cnt >= 64) ? 0 :
    (let rec = 6291456 + (cnt << 10) in
     let z1 = bslice_put_u64_le(b, 2232, pos) + bslice_put_u64_le(b, 2240, 0) + bslice_put_u64_le(b, 2248, 0) + bslice_put_u64_le(b, 2256, rec) + bslice_put_u64_le(b, 2264, 0) in
     let b1 = iterate(batch_char_step, 1020, b + (z1 & 0)) in
     let field = bslice_get_u64_le(b1, 2240) in
     let np = bslice_get_u64_le(b1, 2232) in
     let z2 = bslice_put_u64_le(b1, 2200, np) in
     (field == 2 ? bslice_put_u64_le(b1, 2216, cnt + 1) : (field == 0 && np == pos + 1 ? 0 : bslice_put_u64_le(b1, 2224, 1))) + (z2 & 0)) in
  b + (z & 0);

fn batch_char_step(b:int, _j:int) -> int =
  let pos = bslice_get_u64_le(b, 2232) in
  let len = bslice_get_u64_le(b, 2208) in
  let field = bslice_get_u64_le(b, 2240) in
  let fpos = bslice_get_u64_le(b, 2248) in
  let rec = bslice_get_u64_le(b, 2256) in
  let stop = bslice_get_u64_le(b, 2264) in
  let z = (pos >= len) ? 0 :
    (let c = buf_byte(b, 3407872 + pos) in
     c == 10 ? (bslice_put_u64_le(b, 2232, pos + 1) + bslice_put_u64_le(b, 2264, 1)) :
     (c == 9 ?
       (field == 0 ? (buf_set_byte(b, rec + fpos, 0) + bslice_put_u64_le(b, 2240, 1) + bslice_put_u64_le(b, 2248, 0) + bslice_put_u64_le(b, 2232, pos + 1)) :
        (field == 1 ? (buf_set_byte(b, rec + 384 + fpos, 0) + bslice_put_u64_le(b, 2240, 2) + bslice_put_u64_le(b, 2248, 0) + bslice_put_u64_le(b, 2232, pos + 1)) :
         bslice_put_u64_le(b, 2232, pos + 1))) :
       (let off = field == 0 ? rec : (field == 1 ? (rec + 384) : (rec + 512)) in
        let cap = field == 0 ? 380 : (field == 1 ? 120 : 508) in
        (fpos < cap ? (buf_set_byte(b, off + fpos, c) + buf_set_byte(b, off + fpos + 1, 0) + bslice_put_u64_le(b, 2248, fpos + 1)) : 0) +
        bslice_put_u64_le(b, 2232, pos + 1)))) in
  (stop != 0) ? b : (b + (z & 0));

// Pass 1: validate parse + lease + OCC base for ALL entries before committing ANY
effect(fs_ro,fs_rw,mmap)
fn batch_val_step(b:int, i:int) -> int =
  let err = bslice_get_u64_le(b, 2224) in
  let z = err != 0 ? 0 :
    (let rec = 6291456 + (i << 10) in
     let sl = read_file_into(b, rec + 512, 262144, 1048500) in
     sl < 0 ? bslice_put_u64_le(b, 2224, 1) :
     (verify_gs_source(b, 262144, sl) != 0 ? bslice_put_u64_le(b, 2224, 4) :
      (let b1 = make_sym_paths(b, 8192, rec) in
       let has_prev = read_ref_hash(b1, 10112, 13568) in
       let b1p = b1 + (has_prev & 0) in
       seq_at(b1p, rec + 384, 13568, 80) == 0 ? bslice_put_u64_le(b1p, 2224, 3) : 0))) in
  b + (z & 0);

effect(time,fs_ro,fs_rw,mmap,proc)
fn batch_com_step(b:int, i:int) -> int =
  let err = bslice_get_u64_le(b, 2224) in
  let z = err != 0 ? 0 :
    (let rec = 6291456 + (i << 10) in
     let rc = commit_one(b, 8192, rec, rec + 384, rec + 512) in
     rc != 0 ? bslice_put_u64_le(b, 2224, rc) : 0) in
  b + (z & 0);

// ---- cmd_batch_commit <store> <batch_file> ----
effect(mmap, mkdir, openat, read, write, close, rename, unlink, flock, getpid, clock_gettime)
fn cmd_batch_commit(b:int) -> int =
  cli_argc() < 4 ? emit_err_json(b, 17052, 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   ensure_store_dirs(b2, 8192) != 0 ? emit_err_json(b2, 17068, 1) :
   (let blen = read_file_into(b2, 8704, 3407872, 1048500) in
    blen < 0 ? emit_err_json(b2, 17068, 1) :
    (let z = bslice_put_u64_le(b2, 2200, 0) + bslice_put_u64_le(b2, 2208, blen) + bslice_put_u64_le(b2, 2216, 0) + bslice_put_u64_le(b2, 2224, 0) + bslice_put_u64_le(b2, 2264, 0) in
     let b3 = iterate(batch_parse_line, 64, b2 + (z & 0)) in
     let cnt = bslice_get_u64_le(b3, 2216) in
     let perr = bslice_get_u64_le(b3, 2224) in
     (perr != 0 || cnt == 0) ? emit_err_json(b3, 17052, 2) :
     (let lfd = lock_store(b3, 8192) in
     lfd < 0 ? emit_err_json(b3, 17068, 1) :
     (let z1 = bslice_put_u64_le(b3 + (lfd & 0), 2224, 0) in
      let b4 = iterate(batch_val_step, cnt, b3 + (z1 & 0)) in
      let verr = bslice_get_u64_le(b4, 2224) in
      verr != 0 ?
        (let un = unlock_store(lfd) in
         let b4u = b4 + (un & 0) in
         verr == 4 ? emit_err_json(b4u, 17036, 4) :
         verr == 3 ? emit_err_json(b4u, 17000, 3) :
         emit_err_json(b4u, 17068, 1)) :
      (let z2 = bslice_put_u64_le(b4, 2224, 0) in
       let b5 = iterate(batch_com_step, cnt, b4 + (z2 & 0)) in
       let cerr = bslice_get_u64_le(b5, 2224) in
       let un = unlock_store(lfd) in
       let b5u = b5 + (un & 0) in
       cerr == 3 ? emit_err_json(b5u, 17000, 3) :
       cerr == 4 ? emit_err_json(b5u, 17036, 4) :
       cerr != 0 ? emit_err_json(b5u, 17068, 1) :
       (let bo = out_reset(b5u) in
        let bo1 = out_cstr(bo, 16808) in
        let bo2 = out_cstr(bo1, 17100) in
        let bo3 = out_cstr(bo2, 16640) in
        let bo4 = out_cstr(bo3, 17124) in
        let bo5 = out_cstr(bo4, 16936) in
        let bo6 = out_i64(bo5, cnt) in
        let bo7 = out_cstr(bo6, 17312) in
        let bo8 = out_cstr(bo7, 16912) in
        let fl = out_flush(bo8, 1) in
        0)))))));

// ---- getdents64 helpers for materialize & gc ----
// Ref collection: G_REFS (5242880), stride 512: +0 sym(384), +384 sha(65)
// Scalar slots: 2300=ref_cnt, 2308=d_off, 2316=d_len, 2324=fd
effect(mmap)
fn parse_ref_into(b:int, dst_rec:int, buf_off:int, len:int) -> int =
  len < 66 ? -1 :
  (let b1 = (b + (bslice_copy_n(b, dst_rec + 384, b, buf_off, 64) & 0)) in
   let z0 = buf_set_byte(b1, dst_rec + 384 + 64, 0) in
   let z1 = bslice_put_u64_le(b1, 2340, 0) + bslice_put_u64_le(b1, 2348, 0) + (z0 & 0) in
   let b2 = iterate(ref_sym_step, 380, b1 + (z1 & 0)) in
   bslice_get_u64_le(b2, 2340) > 0 ? 0 : -1);

fn ref_sym_step(b:int, j:int) -> int =
  let done = bslice_get_u64_le(b, 2348) in
  let c = done != 0 ? 0 : buf_byte(b, 12800 + 65 + j) in
  let z = done != 0 ? 0 :
    ((c == 9 || c == 10 || c == 0) ? (buf_set_byte(b, bslice_get_u64_le(b, 2356) + j, 0) + bslice_put_u64_le(b, 2348, 1)) :
     (buf_set_byte(b, bslice_get_u64_le(b, 2356) + j, c) + bslice_put_u64_le(b, 2340, j + 1))) in
  b + (z & 0);

effect(mmap,fs_ro,fs_rw)
fn d_collect_ref_step(b:int, _i:int) -> int =
  let off = bslice_get_u64_le(b, 2308) in
  let dlen = bslice_get_u64_le(b, 2316) in
  let z = off >= dlen ? 0 :
    (let reclen = rd16(b, 24576 + off + 16) in
     let name_off = 24576 + off + 19 in
     let nl = slen_at(b, name_off, 255) in
     let is_ref = (nl > 4 && buf_byte(b, name_off) != 46 &&
                   buf_byte(b, name_off + nl - 4) == 46 &&
                   buf_byte(b, name_off + nl - 3) == 114 &&
                   buf_byte(b, name_off + nl - 2) == 101 &&
                   buf_byte(b, name_off + nl - 1) == 102) ? 1 : 0 in
     let rc = bslice_get_u64_le(b, 2300) in
     let z1 = (is_ref == 1 && rc < 2048) ?
       (let b1 = join3(b, 10112, 8192, 16524, name_off) in
        let rn = read_file_into(b1, 10112, 12800, 500) in
        let rec = 5242880 + (rc << 9) in
        let z2 = bslice_put_u64_le(b1, 2356, rec) in
        let pr = (rn >= 66) ? parse_ref_into(b1, rec, 12800, rn) : -1 in
        pr == 0 ? bslice_put_u64_le(b1, 2300, rc + 1) : 0) : 0 in
     bslice_put_u64_le(b, 2308, off + (reclen > 0 ? reclen : dlen)) + (z1 & 0)) in
  b + (z & 0);

effect(fs_ro, mmap)
fn d_collect_loop(b:int, _k:int) -> int =
  let fd = bslice_get_u64_le(b, 2324) in
  let n = sys_getdents64(fd, b + 24576, 16384) in
  n <= 0 ? b :
  (let z = bslice_put_u64_le(b, 2308, 0) + bslice_put_u64_le(b, 2316, n) in
   iterate(d_collect_ref_step, 512, b + (z & 0)));

effect(mmap, openat, getdents64, read, close)
fn collect_all_refs(b:int, store:int) -> int =
  let b1 = join2(b, 9600, store, 16524) in
  let fd = sys_openat(-100, b1 + 9600, 589824, 0) in
  fd < 0 ? -1 :
  (let z = bslice_put_u64_le(b1, 2300, 0) + bslice_put_u64_le(b1, 2324, fd) in
   let b2 = iterate(d_collect_loop, 64, b1 + (z & 0)) in
   let c = sys_close(fd) in
   bslice_get_u64_le(b2, 2300));

// Simple insertion sort of G_REFS by sym name
effect(mmap)
fn sort_swap(b:int, i:int, j:int) -> int =
  let ai = 5242880 + (i << 9) in
  let aj = 5242880 + (j << 9) in
  let b1 = (b + (bslice_copy_n(b, 15900, b, ai, 512) & 0)) in
  let b2 = (b1 + (bslice_copy_n(b1, ai, b1, aj, 512) & 0)) in
  (b2 + (bslice_copy_n(b2, aj, b2, 15900, 512) & 0));

effect(mmap)
fn sort_inner(b:int, j:int) -> int =
  let i = bslice_get_u64_le(b, 2364) in
  let cnt = bslice_get_u64_le(b, 2300) in
  (j <= i || j >= cnt) ? b :
  (scmp_at(b, 5242880 + (j << 9), 5242880 + (i << 9), 380) < 0 ? sort_swap(b, i, j) : b);

fn sort_outer(b:int, i:int) -> int =
  let z = bslice_put_u64_le(b, 2364, i) in
  iterate(sort_inner, bslice_get_u64_le(b, 2300), b + (z & 0));

// Emit one projected symbol into G_PROJ (1310720, pos slot 2372)
effect(mmap,fs_ro,fs_rw)
fn proj_emit_step(b:int, i:int) -> int =
  let rec = 5242880 + (i << 9) in
  let b1 = join3(b, 11136, 8192, 16512, rec + 384) in
  let sl = read_file_into(b1, 11136, 262144, 1048500) in
  let pos = bslice_get_u64_le(b1, 2372) in
  let p0 = buf_app_cstr(b1, 1310720, pos, 16760, 1048000) in
  let p1 = buf_app_cstr(b1, 1310720, p0, rec, 1048000) in
  let p2 = buf_app_u8(b1, 1310720, p1, 32, 1048000) in
  let p3 = buf_app_bytes(b1, 1310720, p2, rec + 384, 64, 1048000) in
  let p4 = buf_app_u8(b1, 1310720, p3, 10, 1048000) in
  let p5 = sl > 0 ? buf_app_bytes(b1, 1310720, p4, 262144, sl, 1048000) : p4 in
  let p6 = buf_app_u8(b1, 1310720, p5, 10, 1048000) in
  let z = bslice_put_u64_le(b1, 2372, p6) in
  b1 + (z & 0);

// ---- cmd_materialize <store> <out_dir> ----
effect(mmap, mkdir, openat, getdents64, read, write, close, rename, unlink, getpid)
fn do_materialize(b:int, store_off:int, out_off:int) -> int =
  mkdir_ok(b, out_off) != 0 ? -1 :
  (let cnt = collect_all_refs(b, store_off) in
   cnt < 0 ? -1 :
   (let b1 = (cnt > 1 ? iterate(sort_outer, cnt, b) : b) in
    let z = bslice_put_u64_le(b1, 2372, 0) in
    let b2 = cnt > 0 ? iterate(proj_emit_step, cnt, b1 + (z & 0)) : (b1 + (z & 0)) in
    let plen = bslice_get_u64_le(b2, 2372) in
    let b3 = sha256_hex_at(b2, 1310720, plen, 13696) in
    let b4 = join2(b3, 10112, out_off, 16704) in
    let w1 = write_file_atomic(b4, 10112, 1310720, plen) in
    let m0 = buf_app_bytes(b4, 14848, 0, 13696, 64, 120) in
    let m1 = buf_app_cstr(b4, 14848, m0, 16776, 120) in
    let b5 = join2(b4 + (m1 & 0), 10624, out_off, 16736) in
    let w2 = write_file_atomic(b5, 10624, 14848, m1) in
    (w1 == 0 && w2 == 0) ? cnt : -1));

effect(mmap, mkdir, openat, getdents64, read, write, close, rename, unlink, getpid)
fn cmd_materialize(b:int) -> int =
  cli_argc() < 4 ? emit_err_json(b, 17052, 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let cnt = do_materialize(b2, 8192, 8704) in
   cnt < 0 ? emit_err_json(b2, 17068, 1) :
   (let bo = out_reset(b2) in
    let bo1 = out_cstr(bo, 16808) in
    let bo2 = out_cstr(bo1, 17100) in
    let bo3 = out_cstr(bo2, 16656) in
    let bo4 = out_cstr(bo3, 17124) in
    let bo5 = out_cstr(bo4, 16936) in
    let bo6 = out_i64(bo5, cnt) in
    let bo7 = out_cstr(bo6, 16856) in
    let bo8 = out_bytes(bo7, 13696, 64) in
    let bo9 = out_cstr(bo8, 16904) in
    let fl = out_flush(bo9, 1) in
    0));

// ---- cmd_gc <store> ----
// Check if 64-byte hash at name_off exists in G_REFS[0..cnt)
effect(mmap)
fn gc_find_step(b:int, i:int) -> int =
  let found = bslice_get_u64_le(b, 2380) in
  let z = found != 0 ? 0 :
    (memeq_at(b, 5242880 + (i << 9) + 384, bslice_get_u64_le(b, 2388), 64) != 0 ? bslice_put_u64_le(b, 2380, 1) : 0) in
  b + (z & 0);

effect(mmap,fs_rw)
fn gc_entry_step(b:int, _i:int) -> int =
  let off = bslice_get_u64_le(b, 2308) in
  let dlen = bslice_get_u64_le(b, 2316) in
  let z = off >= dlen ? 0 :
    (let reclen = rd16(b, 40960 + off + 16) in
     let name_off = 40960 + off + 19 in
     let nl = slen_at(b, name_off, 255) in
     let z1 = (nl == 64 && buf_byte(b, name_off) != 46) ?
       (let z2 = bslice_put_u64_le(b, 2380, 0) + bslice_put_u64_le(b, 2388, name_off) in
        let cnt = bslice_get_u64_le(b, 2300) in
        let b1 = cnt > 0 ? iterate(gc_find_step, cnt, b + (z2 & 0)) : (b + (z2 & 0)) in
        bslice_get_u64_le(b1, 2380) == 0 ?
          (let b2 = join3(b1, 11136, 8192, 16512, name_off) in
           let u = sys_unlink(b2 + 11136) in
           u == 0 ? bslice_put_u64_le(b2, 2396, bslice_get_u64_le(b2, 2396) + 1) : 0) : 0) : 0 in
     bslice_put_u64_le(b, 2308, off + (reclen > 0 ? reclen : dlen)) + (z1 & 0)) in
  b + (z & 0);

effect(fs_ro, mmap)
fn gc_loop(b:int, _k:int) -> int =
  let fd = bslice_get_u64_le(b, 2324) in
  let n = sys_getdents64(fd, b + 40960, 16384) in
  n <= 0 ? b :
  (let z = bslice_put_u64_le(b, 2308, 0) + bslice_put_u64_le(b, 2316, n) in
   iterate(gc_entry_step, 512, b + (z & 0)));

effect(mmap, openat, getdents64, read, write, close, unlink)
fn cmd_gc(b:int) -> int =
  cli_argc() < 3 ? emit_err_json(b, 17052, 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let live = collect_all_refs(b1, 8192) in
   live < 0 ? emit_err_json(b1, 17068, 1) :
   (let b2 = join2(b1, 9600, 8192, 16512) in
    let fd = sys_openat(-100, b2 + 9600, 589824, 0) in
    fd < 0 ? emit_err_json(b2, 17068, 1) :
    (let z = bslice_put_u64_le(b2, 2300, live) + bslice_put_u64_le(b2, 2324, fd) + bslice_put_u64_le(b2, 2396, 0) in
     let b3 = iterate(gc_loop, 64, b2 + (z & 0)) in
     let c = sys_close(fd) in
     let bo = out_reset(b3 + (c & 0)) in
     let bo1 = out_cstr(bo, 16808) in
     let bo2 = out_cstr(bo1, 17100) in
     let bo3 = out_cstr(bo2, 16672) in
     let bo4 = out_cstr(bo3, 17124) in
     let bo5 = out_cstr(bo4, 16948) in
     let bo6 = out_i64(bo5, live) in
     let bo7 = out_cstr(bo6, 16964) in
     let bo8 = out_i64(bo7, bslice_get_u64_le(b3, 2396)) in
     let bo9 = out_cstr(bo8, 16912) in
     let fl = out_flush(bo9, 1) in
     0)));

// ---- cmd_land <store> <out_dir> ----
// Reads append-only txlog.jsonl, counts valid entries, runs deterministic materialize
fn tx_count_step(b:int, i:int) -> int =
  let z = buf_byte(b, 2359296 + i) == 10 ? bslice_put_u64_le(b, 2404, bslice_get_u64_le(b, 2404) + 1) : 0 in
  b + (z & 0);

effect(mmap, mkdir, openat, getdents64, read, write, close, rename, unlink, flock, getpid)
fn cmd_land(b:int) -> int =
  cli_argc() < 4 ? emit_err_json(b, 17052, 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let lfd = lock_store(b2, 8192) in
   lfd < 0 ? emit_err_json(b2, 17068, 1) :
   (let b3 = join2(b2 + (lfd & 0), 11648, 8192, 16544) in
    let tlen_raw = read_file_into(b3, 11648, 2359296, 1048500) in
    let tlen = tlen_raw < 0 ? 0 : tlen_raw in
    (let z = bslice_put_u64_le(b3, 2404, 0) in
     let b4 = tlen > 0 ? iterate(tx_count_step, tlen, b3 + (z & 0)) : (b3 + (z & 0)) in
     let txc = bslice_get_u64_le(b4, 2404) in
     let cnt = do_materialize(b4, 8192, 8704) in
     let un = unlock_store(lfd) in
     let b4u = b4 + (un & 0) in
     cnt < 0 ? emit_err_json(b4u, 17068, 1) :
     (let bo = out_reset(b4u) in
      let bo1 = out_cstr(bo, 16808) in
      let bo2 = out_cstr(bo1, 17100) in
      let bo3 = out_cstr(bo2, 16680) in
      let bo4 = out_cstr(bo3, 17124) in
      let bo5 = out_cstr(bo4, 16980) in
      let bo6 = out_i64(bo5, txc) in
      let bo7 = out_cstr(bo6, 16936) in
      let bo8 = out_i64(bo7, cnt) in
      let bo9 = out_cstr(bo8, 16856) in
      let bo10 = out_bytes(bo9, 13696, 64) in
      let bo11 = out_cstr(bo10, 17124) in
      let bo12 = out_cstr(bo11, 17312) in
      let bo13 = out_cstr(bo12, 16912) in
      let fl = out_flush(bo13, 1) in
      0))));

// ---- cmd_selftest ----
effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  let b1 = sha256_hex_at(b, 17140, 3, 13056) in
  let h_ok = memeq_at(b1, 13056, 17148, 64) in
  let p_ok = verify_gs_source(b1, 17220, slen_at(b1, 17220, 64)) == 0 ? 1 : 0 in
  let p_bad = verify_gs_source(b1, 17256, slen_at(b1, 17256, 64)) != 0 ? 1 : 0 in
  (h_ok == 1 && p_ok == 1 && p_bad == 1) ?
    (let bo = out_reset(b1) in
     let bo1 = out_cstr(bo, 16808) in
     let bo2 = out_cstr(bo1, 17100) in
     let bo3 = out_cstr(bo2, 16688) in
     let bo4 = out_cstr(bo3, 16904) in
     let fl = out_flush(bo4, 1) in
     0) :
    emit_err_json(b1, 17036, 1);

effect(mmap, openat, getdents64, mkdir, unlink, rename, flock, getpid, read, write, close, clock_gettime, exit_group)
fn dispatch_main(b:int) -> int =
  let b0 = init_strs(init_sha(b)) in
  cli_argc() < 2 ? emit_err_json(b0, 17052, 2) :
  (let b1 = copy_argv(b0, 1, 12672) in
   seq_at(b1, 12672, 16600, 32) != 0 ? cmd_init(b1) :
   seq_at(b1, 12672, 16608, 32) != 0 ? cmd_lease(b1) :
   seq_at(b1, 12672, 16616, 32) != 0 ? cmd_release(b1) :
   seq_at(b1, 12672, 16628, 32) != 0 ? cmd_commit(b1) :
   seq_at(b1, 12672, 16640, 32) != 0 ? cmd_batch_commit(b1) :
   seq_at(b1, 12672, 16656, 32) != 0 ? cmd_materialize(b1) :
   seq_at(b1, 12672, 16672, 32) != 0 ? cmd_gc(b1) :
   seq_at(b1, 12672, 16680, 32) != 0 ? cmd_land(b1) :
   seq_at(b1, 12672, 16688, 32) != 0 ? cmd_selftest(b1) :
   emit_err_json(b1, 17052, 2));

effect(mmap, openat, getdents64, mkdir, unlink, rename, flock, getpid, read, write, close, clock_gettime, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(8388608) in
  dispatch_main(b);
