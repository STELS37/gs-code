import "std/slice.gs"
// std/hash_io.gs — std/kit Layer 2 SHA-256 wrapper reusing
// selfhost-pure-gs/src-clusters/shared_sha256_pure.gs via std/manifest.tsv.
// Does NOT touch fenced src/selfhost/sha256.gs.
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

effect(mmap)
/// [hash io] sha256 blk s. Params: (buf, blk_i, c). Returns: int (negative/non-zero signals contract error).
fn sha256_blk_s(buf:int, blk_i:int, c:int) -> int =
  let _cm = s256_compress_ptr(c, buf + (blk_i << 6)) in
  buf + (_cm & 0);

effect(mmap)
/// [hash io] sha256 feed fast. Params: (ctx, ptr, n). Returns: int (negative/non-zero signals contract error).
fn sha256_feed_fast(ctx:int, ptr:int, n:int) -> int =
  n <= 0 ? 0 :
  (rd_u64_le(ctx, 104) == 0 && n >= 64) ?
    (let nblk = n >> 6 in
     let _b = iterate(sha256_blk_s, nblk, ptr, ctx) in
     let _wt = wr_u64_le(ctx + (_b & 0), 96, rd_u64_le(ctx, 96) + (nblk << 9)) in
     let tail = n & 63 in
     tail > 0 ? s256_update(ctx + (_wt & 0), ptr + (nblk << 6), tail) : (_wt & 0)) :
    s256_update(ctx, ptr, n);

effect(mmap)
/// [hash io] sha256 bytes. Params: (ctx, sl). Returns: int (negative/non-zero signals contract error).
fn sha256_bytes(ctx:int, sl:int) -> int =
  let _i = s256_init(ctx) in
  let _u = sha256_feed_fast(ctx + (_i & 0), slice_ptr(sl), slice_len(sl)) in
  let _f = s256_final_hex(ctx + (_u & 0)) in
  ctx + 240 + (_f & 0);

effect(mmap)
/// [hash io] sha256 eq hex. Params: (ctx, exp_hex, scr). Returns: int (negative/non-zero signals contract error).
fn sha256_eq_hex(ctx:int, exp_hex:int, scr:int) -> int =
  k_memeq(ctx, 240, exp_hex, 0, 64, scr);

effect(read,mmap)
/// [hash io] sha256 fd s. Params: (chunk, i, scr). Returns: int (negative/non-zero signals contract error).
fn sha256_fd_s(chunk:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 0 ? 0 :
    let r = k_fx_read(k_get_u32_le(scr, 8), chunk, k_get_u32_le(scr, 24)) in
    r < 0 ? (let _e = k_put_u32_le(scr, 4, 1) in k_put_u32_le(scr, 0, 1 + (_e & 0))) :
    r == 0 ? k_put_u32_le(scr, 0, 1) :
    sha256_feed_fast(k_get_u64_le(scr, 16), chunk, r) in
  chunk + (_u & 0);

effect(openat,read,close,mmap)
/// [hash io] sha256 file. Params: (ctx, path, chunk, cap, scr). Returns: int (negative/non-zero signals contract error).
fn sha256_file(ctx:int, path:int, chunk:int, cap:int, scr:int) -> int =
  let fd = fs_open_ro_nf(path, scr) in
  fd < 0 ? 0 :
  let _i = s256_init(ctx) in
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _2 = k_put_u32_le(scr, 8, fd) in
  let _3 = k_put_u64_le(scr, 16, ctx) in
  let _4 = k_put_u32_le(scr, 24, cap) in
  let _it = iterate(sha256_fd_s, 1024, chunk, scr + ((_i+_0+_1+_2+_3+_4) & 0)) in
  let _c = k_fx_close(fd + (_it & 0)) in
  k_get_u32_le(scr, 4 + (_c & 0)) != 0 ? 0 :
  let _f = s256_final_hex(ctx) in
  ctx + 240 + (_f & 0);

/// Stream-hash regular file descriptor `fd` (<= 972800 bytes) into SHA-256 hex digest using scratch buffer `b`.
fn hi_hash_fd_stream(fd:int, b:int) -> int =
  let _in = s256_init(b) in
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? bslice_get_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? bslice_get_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 972800) ? 1 : 0 in
  let got = is_reg == 1 ? sys_read(fd, b + 75776, sz) : (0 - 1) in
  let cl = sys_close(fd) in
  (is_reg == 0 || got != sz || cl != 0) ? 0 :
  let _u = got > 0 ? sha256_feed_fast(b, b + 75776, got) : 0 in
  let _fn = s256_final_hex(b) in
  (_in + _u + _fn) >= 0 ? 1 : 1;

/// Iterate step detecting "/../" path traversal segment in buffer `b` (len at b+9024, path at b+8448).
fn hi_has_dotdot_step(acc:int, i:int, b:int) -> int =
  let rlen = s256_get_u32(b, 9024) in
  let c0 = buf_byte(b, 8448 + i) in
  let c1 = i + 1 < rlen ? buf_byte(b, 8448 + i + 1) : 0 in
  let prev = i == 0 ? 47 : buf_byte(b, 8448 + i - 1) in
  let next = i + 2 == rlen ? 47 : buf_byte(b, 8448 + i + 2) in
  (acc == 1 || (prev == 47 && c0 == 46 && c1 == 46 && next == 47)) ? 1 : 0;

/// Iterate step reading up to 64 KiB chunk from fd at b+8448 (remaining at b+8456) and feeding SHA-256.
fn hi_stream_hash_step(acc:int, i:int, b:int) -> int =
  let rem = bslice_get_u64_le(b, 8456) in
  rem <= 0 ? 1 :
  let fd = bslice_get_u64_le(b, 8448) in
  let want = rem < 65536 ? rem : 65536 in
  let got = sys_read(fd, b + 32768, want) in
  got <= 0 ? (0 - 1) :
  let _u = sha256_feed_fast(b, b + 32768, got) in
  let _r = bslice_put_u64_le(b, 8456, rem - got) in
  (_u + _r) & 0;
