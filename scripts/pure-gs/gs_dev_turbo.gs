// Pure-GS zero-libc GS Dev Turbo CLI (stat-digest, verify-token, --selftest)
// Zero hardcoded host paths, zero libc, zero recursion, strict nargs<=6 and iterate() nargs<=6.

// Memory layout in mmap buffer b (262144 bytes):
//   [0..255]        : SHA-256 K[0..63] (64 x u32 LE)
//   [256..287]      : SHA-256 H[0..7] (8 x u32 LE)
//   [288..319]      : SHA-256 working a..h (8 x u32 LE)
//   [320..575]      : SHA-256 W[0..63] (64 x u32 LE)
//   [576..607]      : digest output (32 bytes)
//   [608..671]      : hex digest output (64 bytes)
//   [768..831]      : HMAC key block (64 bytes)
//   [832..895]      : HMAC ipad block (64 bytes)
//   [896..959]      : HMAC opad block (64 bytes)
//   [960..991]      : HMAC inner digest (32 bytes)
//   [1024..1087]    : loop state scratch (u64 slots)
//   [2048..6143]    : key / token / expected buffers
//   [65536..196607] : file / message input buffer
//   [196608..262143]: SHA-256 padded message scratch

/// Writes a 32-bit little-endian integer v into buffer b at offset off.
effect(mmap) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);

/// Writes a 64-bit little-endian integer v into buffer b at offset off.
effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = wr_u32(b, off, v & 4294967295) in
  wr_u32(w0, off + 4, (v >> 32) & 4294967295);

/// Reads an unsigned 32-bit little-endian integer from buffer b at offset off.
effect(mmap) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Reads an unsigned 32-bit big-endian integer from buffer b at offset off.
effect(mmap) fn rd_be32(b:int, off:int) -> int =
  buf_byte(b, off) * 16777216 + buf_byte(b, off + 1) * 65536 + buf_byte(b, off + 2) * 256 + buf_byte(b, off + 3);

/// Writes an unsigned 32-bit big-endian integer v into buffer b at offset off.
effect(mmap) fn wr_be32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 16) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 8) & 255) in
  let w3 = buf_set_byte(b, off + 3, v & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);

/// Returns 32-bit unsigned right rotation of x by n bits.
fn rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | ((u << (32 - n)) & 4294967295)) & 4294967295;

/// Initializes FIPS 180-4 SHA-256 K[0..63] constants in buffer b at offset 0.
effect(mmap) fn sha_init_k(b:int) -> int =
  let _k0 = wr_u64(b, 0, 8158064640682241944) in
  let _k2 = wr_u64(b, 8, (0 - 1606136187322303537)) in
  let _k4 = wr_u64(b, 16, 6480981066509632091) in
  let _k6 = wr_u64(b, 24, (0 - 6116909922501295452)) in
  let _k8 = wr_u64(b, 32, 1334009978109274776) in
  let _k10 = wr_u64(b, 40, 6128411470023722430) in
  let _k12 = wr_u64(b, 48, (0 - 9160688885620122252)) in
  let _k14 = wr_u64(b, 56, (0 - 4495734319865919833)) in
  let _k16 = wr_u64(b, 64, (0 - 1171420208383170111)) in
  let _k18 = wr_u64(b, 72, 2597628982895680966) in
  let _k20 = wr_u64(b, 80, 5365058922554666095) in
  let _k22 = wr_u64(b, 88, 8573033837115779548) in
  let _k24 = wr_u64(b, 96, (0 - 6327057827470880430)) in
  let _k26 = wr_u64(b, 104, (0 - 4658551843909851192)) in
  let _k28 = wr_u64(b, 112, (0 - 3051310485054944269)) in
  let _k30 = wr_u64(b, 120, 1452737877275992913) in
  let _k32 = wr_u64(b, 128, 3322285675184065157) in
  let _k34 = wr_u64(b, 136, 5996557280394112508) in
  let _k36 = wr_u64(b, 144, 8532644243977171796) in
  let _k38 = wr_u64(b, 152, (0 - 7894198244907759314)) in
  let _k40 = wr_u64(b, 160, (0 - 6333637450904115039)) in
  let _k42 = wr_u64(b, 168, (0 - 4076793798895891600)) in
  let _k44 = wr_u64(b, 176, (0 - 2983346522951587815)) in
  let _k46 = wr_u64(b, 184, 1182934259129529733) in
  let _k48 = wr_u64(b, 192, 2177327726902690070) in
  let _k50 = wr_u64(b, 200, 3796741972107491148) in
  let _k52 = wr_u64(b, 208, 5681478165690322099) in
  let _k54 = wr_u64(b, 216, 7507060719877933647) in
  let _k56 = wr_u64(b, 224, 8693463986056692462) in
  let _k58 = wr_u64(b, 232, (0 - 8302665152423495660)) in
  let _k60 = wr_u64(b, 240, (0 - 6606660894350966790)) in
  let _k62 = wr_u64(b, 248, (0 - 4147400797850065929)) in
  _k62;

/// Initializes FIPS 180-4 SHA-256 H[0..7] chaining values in buffer b at offset 256.
effect(mmap) fn sha_init_h(b:int) -> int =
  let h0 = wr_u64(b, 256, (0 - 4942790177982912921)) in
  let h1 = wr_u64(h0, 264, (0 - 6534734903820487822)) in
  let h2 = wr_u64(h1, 272, (0 - 7276294671082564993)) in
  wr_u64(h2, 280, 6620516960021240235);

/// Single step loading message schedule W[i] from padded block offset stored at slot 1024.
effect(mmap) fn sha_load_w_step(b:int, i:int, _buf:int) -> int =
  let moff = rd_u32(b, 1024) in
  wr_u32(b, 320 + i * 4, rd_be32(b, moff + i * 4));

/// Single step expanding message schedule W[16+i].
effect(mmap) fn sha_exp_w_step(b:int, idx:int, _buf:int) -> int =
  let i = idx + 16 in
  let w15 = rd_u32(b, 320 + (i - 15) * 4) in
  let w2 = rd_u32(b, 320 + (i - 2) * 4) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ ((w15 & 4294967295) >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ ((w2 & 4294967295) >> 10) in
  let nv = (rd_u32(b, 320 + (i - 16) * 4) + s0 + rd_u32(b, 320 + (i - 7) * 4) + s1) & 4294967295 in
  wr_u32(b, 320 + i * 4, nv);

/// Executes one SHA-256 compression round i on working state at offset 288.
effect(mmap) fn sha_round_step(b:int, i:int, _buf:int) -> int =
  let a = rd_u32(b, 288) in
  let b0 = rd_u32(b, 292) in
  let c = rd_u32(b, 296) in
  let d = rd_u32(b, 300) in
  let e = rd_u32(b, 304) in
  let f = rd_u32(b, 308) in
  let g = rd_u32(b, 312) in
  let h = rd_u32(b, 316) in
  let s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  let t1 = (h + s1 + ch + rd_u32(b, i * 4) + rd_u32(b, 320 + i * 4)) & 4294967295 in
  let s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = (a & b0) ^ (a & c) ^ (b0 & c) in
  let t2 = (s0 + maj) & 4294967295 in
  let _0 = wr_u32(b, 316, g) in
  let _1 = wr_u32(_0, 312, f) in
  let _2 = wr_u32(_1, 308, e) in
  let _3 = wr_u32(_2, 304, (d + t1) & 4294967295) in
  let _4 = wr_u32(_3, 300, c) in
  let _5 = wr_u32(_4, 296, b0) in
  let _6 = wr_u32(_5, 292, a) in
  wr_u32(_6, 288, (t1 + t2) & 4294967295);

/// Single step copying H[i] into working state a..h.
effect(mmap) fn sha_copy_h_step(b:int, i:int, _buf:int) -> int =
  wr_u32(b, 288 + i * 4, rd_u32(b, 256 + i * 4));

/// Single step adding working state into H[i].
effect(mmap) fn sha_add_h_step(b:int, i:int, _buf:int) -> int =
  wr_u32(b, 256 + i * 4, (rd_u32(b, 256 + i * 4) + rd_u32(b, 288 + i * 4)) & 4294967295);

/// Compresses one 64-byte block at moff = base_off + blk * 64.
effect(mmap) fn sha_block_step(b:int, blk:int, _buf:int) -> int =
  let base_off = rd_u32(b, 1028) in
  let _m = wr_u32(b, 1024, base_off + blk * 64) in
  let _l = iterate(sha_load_w_step, 16, _m, _m) in
  let _e = iterate(sha_exp_w_step, 48, _l, _l) in
  let _c = iterate(sha_copy_h_step, 8, _e, _e) in
  let _r = iterate(sha_round_step, 64, _c, _c) in
  iterate(sha_add_h_step, 8, _r, _r);

/// Single step zeroing byte at base + i (base stored at slot 1032).
effect(mmap) fn zero_step(b:int, i:int, _buf:int) -> int =
  let off = rd_u32(b, 1032) in
  let _w = buf_set_byte(b, off + i, 0) in
  b + (_w & 0);

/// Single step copying byte from b[src_off+i] to b[dst_off+i] (slots 1036, 1040).
effect(mmap) fn copy_in_step(b:int, i:int, _buf:int) -> int =
  let src_off = rd_u32(b, 1036) in
  let dst_off = rd_u32(b, 1040) in
  let _w = buf_set_byte(b, dst_off + i, buf_byte(b, src_off + i)) in
  b + (_w & 0);

/// Copies len bytes within buffer b from src_off to dst_off.
effect(mmap) fn copy_within(b:int, src_off:int, dst_off:int, len:int) -> int =
  let _s = wr_u32(b, 1036, src_off) in
  let _d = wr_u32(_s, 1040, dst_off) in
  iterate(copy_in_step, len, _d, _d);

/// Single step copying byte i from C pointer at slot 1076 to b[dst_off+i] (slot 1040).
effect(mmap) fn copy_cstr_step(b:int, i:int, _buf:int) -> int =
  let done = rd_u32(b, 1068) in
  done > 0 ? b :
  let dst_off = rd_u32(b, 1040) in
  let ptr = rd_u32(b, 1072) + rd_u32(b, 1076) * 4294967296 in
  let ch = buf_byte(ptr, i) in
  ch == 0 ? wr_u32(b, 1068, i + 1) :
  let _w = buf_set_byte(b, dst_off + i, ch) in b + (_w & 0);

/// Single step storing big-endian digest word H[i] to out_off (slot 1044).
effect(mmap) fn sha_store_step(b:int, i:int, _buf:int) -> int =
  let out_off = rd_u32(b, 1044) in
  wr_be32(b, out_off + i * 4, rd_u32(b, 256 + i * 4));

/// Computes FIPS 180-4 SHA-256 of b[msg_off..msg_off+msg_len) into b[out_off..out_off+32).
effect(mmap) fn sha256_buf(b:int, msg_off:int, msg_len:int, out_off:int) -> int =
  let pad_len = (((msg_len + 9) + 63) / 64) * 64 in
  let _z0 = wr_u32(b, 1032, 196608) in
  let _z = iterate(zero_step, pad_len, _z0, _z0) in
  let _cp = copy_within(_z, msg_off, 196608, msg_len) in
  let _pw = buf_set_byte(_cp, 196608 + msg_len, 128) in
  let _p1 = _cp + (_pw & 0) in
  let bits = msg_len * 8 in
  let _l0 = wr_be32(_p1, 196608 + pad_len - 8, (bits >> 32) & 4294967295) in
  let _l1 = wr_be32(_l0, 196608 + pad_len - 4, bits & 4294967295) in
  let _bo = wr_u32(_l1, 1028, 196608) in
  let _ih = sha_init_h(_bo) in
  let nblk = pad_len / 64 in
  let _bl = iterate(sha_block_step, nblk, _ih, _ih) in
  let _oo = wr_u32(_bl, 1044, out_off) in
  iterate(sha_store_step, 8, _oo, _oo);

/// Returns ASCII lowercase hex char for nibble 0..15.
fn hex_char(nib:int) -> int =
  nib < 10 ? 48 + nib : 87 + nib;

/// Single step encoding raw byte i from src_off (slot 1048) to hex at dst_off (slot 1052).
effect(mmap) fn hex_enc_step(b:int, i:int, _buf:int) -> int =
  let src_off = rd_u32(b, 1048) in
  let dst_off = rd_u32(b, 1052) in
  let by = buf_byte(b, src_off + i) in
  let _0 = buf_set_byte(b, dst_off + i * 2, hex_char((by >> 4) & 15)) in
  let _1 = buf_set_byte(b, dst_off + i * 2 + 1, hex_char(by & 15)) in
  b + ((_0 + _1) & 0);

/// Encodes 32 raw bytes at src_off into 64 lowercase hex ASCII bytes at dst_off.
effect(mmap) fn hex_encode_32(b:int, src_off:int, dst_off:int) -> int =
  let _s = wr_u32(b, 1048, src_off) in
  let _d = wr_u32(_s, 1052, dst_off) in
  iterate(hex_enc_step, 32, _d, _d);

/// Single step building HMAC ipad (832) and opad (896) from key block (768).
effect(mmap) fn hmac_pad_step(b:int, i:int, _buf:int) -> int =
  let kb = buf_byte(b, 768 + i) in
  let _0 = buf_set_byte(b, 832 + i, kb ^ 54) in
  let _1 = buf_set_byte(b, 896 + i, kb ^ 92) in
  b + ((_0 + _1) & 0);

/// Computes RFC 2104 HMAC-SHA256 using key at b[key_off..+key_len) and msg at b[msg_off..+msg_len) into b[576..+32).
effect(mmap) fn hmac_sha256_buf(b:int, key_off:int, key_len:int, msg_off:int, msg_len:int) -> int =
  let _z0 = wr_u32(b, 1032, 768) in
  let _zk = iterate(zero_step, 64, _z0, _z0) in
  let _k = key_len > 64 ? sha256_buf(_zk, key_off, key_len, 768) : copy_within(_zk, key_off, 768, key_len) in
  let _p = iterate(hmac_pad_step, 64, _k, _k) in
  let _ci = copy_within(_p, 832, 131072, 64) in
  let _cm = copy_within(_ci, msg_off, 131136, msg_len) in
  let _hi = sha256_buf(_cm, 131072, 64 + msg_len, 960) in
  let _co = copy_within(_hi, 896, 131072, 64) in
  let _cd = copy_within(_co, 960, 131136, 32) in
  sha256_buf(_cd, 131072, 96, 576);

/// Constant-time equality accumulator step (off_a at 1056, off_b at 1060, acc at 1064).
effect(mmap) fn ct_eq_step(b:int, i:int, _buf:int) -> int =
  let oa = rd_u32(b, 1056) in
  let ob = rd_u32(b, 1060) in
  let acc = rd_u32(b, 1064) in
  wr_u32(b, 1064, acc | (buf_byte(b, oa + i) ^ buf_byte(b, ob + i)));

/// Returns 0 if b[off_a..+len) == b[off_b..+len) in constant time, nonzero otherwise.
effect(mmap) fn ct_eq_range(b:int, off_a:int, off_b:int, len:int) -> int =
  let _a = wr_u32(b, 1056, off_a) in
  let _b = wr_u32(_a, 1060, off_b) in
  let _z = wr_u32(_b, 1064, 0) in
  let _r = iterate(ct_eq_step, len, _z, _z) in
  rd_u32(_r, 1064);

/// Copies up to max_len bytes from NUL-terminated C string ptr to b[dst_off..], returning length.
effect(mmap) fn copy_cstr(b:int, dst_off:int, ptr:int, max_len:int) -> int =
  let _z = wr_u32(b, 1068, 0) in
  let _d = wr_u32(_z, 1040, dst_off) in
  let _p = wr_u64(_d, 1072, ptr) in
  let _r = iterate(copy_cstr_step, max_len, _p, _p) in
  let d = rd_u32(_r, 1068) in
  d > 0 ? (d - 1) : max_len;

/// Single step scanning b[start+i] for target byte ch (slots 1080=start, 1084=ch, 1088=found+1).
effect(mmap) fn find_byte_step(b:int, i:int, _buf:int) -> int =
  rd_u32(b, 1088) > 0 ? b :
  buf_byte(b, rd_u32(b, 1080) + i) == rd_u32(b, 1084) ? wr_u32(b, 1088, i + 1) : b;

/// Finds first occurrence of byte ch in b[start..start+len), or -1 if absent.
effect(mmap) fn find_byte(b:int, start:int, len:int, ch:int) -> int =
  let _s = wr_u32(b, 1080, start) in
  let _c = wr_u32(_s, 1084, ch) in
  let _z = wr_u32(_c, 1088, 0) in
  let _r = iterate(find_byte_step, len, _z, _z) in
  let d = rd_u32(_r, 1088) in
  d > 0 ? (d - 1) : (0 - 1);

/// Reads an entire file at path_ptr into b[dst_off..], returning byte count or -1.
effect(openat, read, close, mmap) fn read_file_to(b:int, path_ptr:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, b + dst_off, max_len) in
  let _cl = sys_close(fd) in
  n;

/// Checks if command string in b[off..+len) equals "verify-token".
effect(mmap) fn is_verify_token(b:int, off:int, ln:int) -> int =
  (ln == 12 &&
   buf_byte(b, off) == 118 && buf_byte(b, off + 1) == 101 && buf_byte(b, off + 2) == 114 &&
   buf_byte(b, off + 3) == 105 && buf_byte(b, off + 4) == 102 && buf_byte(b, off + 5) == 121 &&
   buf_byte(b, off + 6) == 45 && buf_byte(b, off + 7) == 116 && buf_byte(b, off + 8) == 111 &&
   buf_byte(b, off + 9) == 107 && buf_byte(b, off + 10) == 101 && buf_byte(b, off + 11) == 110) ? 1 : 0;

/// Checks if command string in b[off..+len) equals "stat-digest".
effect(mmap) fn is_stat_digest(b:int, off:int, ln:int) -> int =
  (ln == 11 &&
   buf_byte(b, off) == 115 && buf_byte(b, off + 1) == 116 && buf_byte(b, off + 2) == 97 &&
   buf_byte(b, off + 3) == 116 && buf_byte(b, off + 4) == 45 && buf_byte(b, off + 5) == 100 &&
   buf_byte(b, off + 6) == 105 && buf_byte(b, off + 7) == 103 && buf_byte(b, off + 8) == 101 &&
   buf_byte(b, off + 9) == 115 && buf_byte(b, off + 10) == 116) ? 1 : 0;

/// Checks if command string in b[off..+len) equals "--selftest".
effect(mmap) fn is_selftest(b:int, off:int, ln:int) -> int =
  (ln == 10 &&
   buf_byte(b, off) == 45 && buf_byte(b, off + 1) == 45 && buf_byte(b, off + 2) == 115 &&
   buf_byte(b, off + 3) == 101 && buf_byte(b, off + 4) == 108 && buf_byte(b, off + 5) == 102 &&
   buf_byte(b, off + 6) == 116 && buf_byte(b, off + 7) == 101 && buf_byte(b, off + 8) == 115 &&
   buf_byte(b, off + 9) == 116) ? 1 : 0;

/// Handles verify-token <key_file> <token> <expected_head> <expected_tree>.
effect(openat, read, write, close, mmap) fn cmd_verify_token(b:int) -> int =
  let ac = cli_argc() in
  ac < 6 ? (let _w = sys_write(1, "INLOCK_TOKEN=FAIL REASON=BAD_ARGS\n", 34) in 1) :
  let klen = read_file_to(b, cli_argv_ptr(2), 2048, 256) in
  klen <= 0 ? (let _w = sys_write(1, "INLOCK_TOKEN=FAIL REASON=MISSING_KEY_FILE\n", 42) in 1) :
  let tlen = copy_cstr(b, 2560, cli_argv_ptr(3), 512) in
  (tlen < 72 || buf_byte(b, 2560) != 118 || buf_byte(b, 2561) != 49 || buf_byte(b, 2562) != 58) ?
    (let _w = sys_write(1, "INLOCK_TOKEN=FAIL REASON=BAD_FORMAT\n", 36) in 1) :
  let c1 = 2 in
  let c2_rel = find_byte(b, 2560 + c1 + 1, tlen - c1 - 1, 58) in
  let c2 = c2_rel < 0 ? (0 - 1) : c1 + 1 + c2_rel in
  let c3_rel = c2 < 0 ? (0 - 1) : find_byte(b, 2560 + c2 + 1, tlen - c2 - 1, 58) in
  let c3 = c3_rel < 0 ? (0 - 1) : c2 + 1 + c3_rel in
  let c4_rel = c3 < 0 ? (0 - 1) : find_byte(b, 2560 + c3 + 1, tlen - c3 - 1, 58) in
  let c4 = c4_rel < 0 ? (0 - 1) : c3 + 1 + c4_rel in
  (c2 < 0 || c3 < 0 || c4 < 0 || (tlen - c4 - 1) != 64) ?
    (let _w = sys_write(1, "INLOCK_TOKEN=FAIL REASON=BAD_FORMAT\n", 36) in 1) :
  let _hm = hmac_sha256_buf(b, 2048, klen, 2560, c4) in
  let _hx = hex_encode_32(_hm, 576, 608) in
  ct_eq_range(_hx, 608, 2560 + c4 + 1, 64) != 0 ?
    (let _w = sys_write(1, "INLOCK_TOKEN=FAIL REASON=BAD_HMAC\n", 34) in 1) :
  let ehlen = copy_cstr(_hx, 3200, cli_argv_ptr(4), 128) in
  let thlen = c2 - c1 - 1 in
  (thlen != ehlen || ct_eq_range(_hx, 3200, 2560 + c1 + 1, ehlen) != 0) ?
    (let _w = sys_write(1, "INLOCK_TOKEN=FAIL REASON=HEAD_MISMATCH\n", 39) in 1) :
  let erlen = copy_cstr(_hx, 3400, cli_argv_ptr(5), 128) in
  let trlen = c3 - c2 - 1 in
  (trlen != erlen || ct_eq_range(_hx, 3400, 2560 + c2 + 1, erlen) != 0) ?
    (let _w = sys_write(1, "INLOCK_TOKEN=FAIL REASON=TREE_MISMATCH\n", 39) in 1) :
  (let _w = sys_write(1, "INLOCK_TOKEN=PASS REASON=OK\n", 28) in 0);

/// Handles stat-digest <file> -> prints SHA256=<hex>\n.
effect(openat, read, write, close, mmap) fn cmd_stat_digest(b:int) -> int =
  cli_argc() < 3 ? 1 :
  let n = read_file_to(b, cli_argv_ptr(2), 65536, 65536) in
  n < 0 ? 1 :
  let _h = sha256_buf(b, 65536, n, 576) in
  let _x = hex_encode_32(_h, 576, 608) in
  let _w0 = sys_write(1, "SHA256=", 7) in
  let _w1 = sys_write(1, _x + 608, 64) in
  let _w2 = sys_write(1, "\n", 1) in
  0;

/// Runs internal FIPS 180-4 empty SHA-256 selftest.
effect(write, mmap) fn cmd_selftest(b:int) -> int =
  let _h = sha256_buf(b, 65536, 0, 576) in
  let _x = hex_encode_32(_h, 576, 608) in
  let ok = (buf_byte(_x, 608) == 101 && buf_byte(_x, 609) == 51 &&
            buf_byte(_x, 610) == 98 && buf_byte(_x, 611) == 48 &&
            buf_byte(_x, 670) == 53 && buf_byte(_x, 671) == 53) ? 1 : 0 in
  ok == 1 ?
    (let _w = sys_write(1, "GS_DEV_TURBO_SELFTEST=PASS\n", 27) in 0) :
    (let _w = sys_write(1, "GS_DEV_TURBO_SELFTEST=FAIL\n", 27) in 1);

/// Dispatches CLI subcommand using already-copied command buffer at offset 3800.
effect(openat, read, write, close, mmap) fn dispatch_cmd(b:int, ac:int, cln:int) -> int =
  ac < 2 ? cmd_selftest(b) :
  is_selftest(b, 3800, cln) == 1 ? cmd_selftest(b) :
  is_stat_digest(b, 3800, cln) == 1 ? cmd_stat_digest(b) :
  is_verify_token(b, 3800, cln) == 1 ? cmd_verify_token(b) : 2;

/// Program entry point dispatching --selftest, stat-digest, and verify-token.
effect(openat, read, write, close, mmap, exit_group) fn main(x:int) -> int =
  let b = sys_mmap_rw(262144) in
  let _k = sha_init_k(b) in
  let ac = cli_argc() in
  let cln = ac >= 2 ? copy_cstr(_k, 3800, cli_argv_ptr(1), 32) : 0 in
  let rc = dispatch_cmd(_k, ac, cln) in
  sys_exit(rc + (x & 0));
