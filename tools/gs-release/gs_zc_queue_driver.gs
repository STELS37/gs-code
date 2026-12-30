/// Pure zero-libc GS implementation of gs-zc-queue-driver (Phase 2: status, submit, flush, --selftest, --help).
/// Enforces strict fn params <= 6 and iterate() nargs <= 6; zero dynamic linking, W^X ELF64.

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
  let _z0 = wr_u32(b, 1032, 3670016) in
  let _z = iterate(zero_step, pad_len, _z0, _z0) in
  let _cp = copy_within(_z, msg_off, 3670016, msg_len) in
  let _pw = buf_set_byte(_cp, 3670016 + msg_len, 128) in
  let _p1 = _cp + (_pw & 0) in
  let bits = msg_len * 8 in
  let _l0 = wr_be32(_p1, 3670016 + pad_len - 8, (bits >> 32) & 4294967295) in
  let _l1 = wr_be32(_l0, 3670016 + pad_len - 4, bits & 4294967295) in
  let _bo = wr_u32(_l1, 1028, 3670016) in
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

/// Encodes n raw bytes at b+src_off to 2*n lowercase hex ASCII at b+dst_off.
effect(mmap) fn hex_encode(b:int, src_off:int, dst_off:int, n:int) -> int =
  let _s = wr_u32(b, 1048, src_off) in
  let _d = wr_u32(_s, 1052, dst_off) in
  iterate(hex_enc_step, n, _d, _d);


/// Read one unsigned byte at memory pointer p + off.
effect(mmap) fn zcq_rd8(p:int, off:int) -> int =
  buf_byte(p, off);

/// Write one unsigned byte at b + off and return b.
effect(mmap) fn zcq_wr8(b:int, off:int, val:int) -> int =
  let _w = buf_set_byte(b, off, val & 255) in
  b;

/// Read one 16-bit unsigned little-endian integer at p + off.
effect(mmap) fn zcq_rd16(p:int, off:int) -> int =
  buf_byte(p, off) + buf_byte(p, off + 1) * 256;

/// Store 64-bit value into arena[off] and return arena base.
effect(mmap) fn zcq_put64(b:int, off:int, v:int) -> int =
  let _w = buf_set_u64(b, off, v) in
  b;

/// Emit byte literal into b+off and return off+1.
effect(mmap) fn zcq_emit1(b:int, off:int, ch:int) -> int =
  let _w = buf_set_byte(b, off, ch & 255) in
  off + 1;

/// Measure NUL-terminated C string length (state at b+1536=len, b+1544=done, b+1552=ptr).
effect(mmap) fn zcq_cstr_step(b:int, i:int) -> int =
  buf_u64(b, 1544) != 0 ? b :
  (zcq_rd8(buf_u64(b, 1552), i) == 0 ?
    (let _l = buf_set_u64(b, 1536, i) in
     zcq_put64(b, 1544, 1)) : b);

/// Compute C string length at ptr p bounded by maxn.
effect(mmap) fn zcq_cstr_len(b:int, p:int, maxn:int) -> int =
  let _0 = zcq_put64(b, 1536, maxn) in
  let _1 = zcq_put64(b, 1544, 0) in
  let _2 = zcq_put64(b, 1552, p) in
  let _it = iterate(zcq_cstr_step, maxn, b) in
  buf_u64(b, 1536);

/// Copy one byte from ptr b+1560 to b[dst_off+i] (dst_off at b+1568).
effect(mmap) fn zcq_cpy_step(b:int, i:int) -> int =
  let src = buf_u64(b, 1560) in
  let dst = buf_u64(b, 1568) in
  zcq_wr8(b, dst + i, zcq_rd8(src, i));

/// Copy n bytes from pointer src into arena + dst_off, returning dst_off + n.
effect(mmap) fn zcq_cpy(b:int, src:int, dst_off:int, n:int) -> int =
  n <= 0 ? dst_off :
  (let _0 = zcq_put64(b, 1560, src) in
   let _1 = zcq_put64(b, 1568, dst_off) in
   let _it = iterate(zcq_cpy_step, n, b) in
   dst_off + n);

/// Compare two byte slices step (b+1576=p1, b+1584=p2, b+1592=neq).
effect(mmap) fn zcq_eq_step(b:int, i:int) -> int =
  buf_u64(b, 1592) != 0 ? b :
  (zcq_rd8(buf_u64(b, 1576), i) != zcq_rd8(buf_u64(b, 1584), i) ? zcq_put64(b, 1592, 1) : b);

/// Return 1 if n bytes at p1 equal n bytes at p2.
effect(mmap) fn zcq_mem_eq(b:int, p1:int, p2:int, n:int) -> int =
  n <= 0 ? 1 :
  (let _0 = zcq_put64(b, 1576, p1) in
   let _1 = zcq_put64(b, 1584, p2) in
   let _2 = zcq_put64(b, 1592, 0) in
   let _it = iterate(zcq_eq_step, n, b) in
   buf_u64(b, 1592) == 0 ? 1 : 0);

/// Format unsigned int step (b+1600=pos, b+1608=val, b+1616=done).
effect(mmap) fn zcq_fmt_dec_step(b:int, _i:int) -> int =
  buf_u64(b, 1616) != 0 ? b :
  (let v = buf_u64(b, 1608) in
   let pos = buf_u64(b, 1600) in
   let q = v / 10 in
   let r = v - (q * 10) in
   let _w = zcq_wr8(b, pos - 1, 48 + r) in
   let _p = buf_set_u64(b, 1600, pos - 1) in
   let _v = buf_set_u64(b, 1608, q) in
   q == 0 ? zcq_put64(b, 1616, 1) : b);

/// Format non-negative int val into b+out_off, returning new out_off.
effect(mmap) fn zcq_fmt_uint(b:int, out_off:int, val:int) -> int =
  let _0 = zcq_put64(b, 1600, 40952) in
  let _1 = zcq_put64(b, 1608, val < 0 ? 0 : val) in
  let _2 = zcq_put64(b, 1616, 0) in
  let _it = iterate(zcq_fmt_dec_step, 20, b) in
  let start = buf_u64(b, 1600) in
  zcq_cpy(b, b + start, out_off, 40952 - start);

/// Parse decimal integer step (b+1624=ptr, b+1632=val, b+1640=bad).
effect(mmap) fn zcq_parse_u_step(b:int, i:int) -> int =
  let ch = zcq_rd8(buf_u64(b, 1624), i) in
  (ch >= 48 && ch <= 57) ? zcq_put64(b, 1632, buf_u64(b, 1632) * 10 + (ch - 48)) : zcq_put64(b, 1640, 1);

/// Parse unsigned decimal integer of len n at p; returns -1 on invalid digit.
effect(mmap) fn zcq_parse_uint(b:int, p:int, n:int) -> int =
  n <= 0 ? (0 - 1) :
  (let _0 = zcq_put64(b, 1624, p) in
   let _1 = zcq_put64(b, 1632, 0) in
   let _2 = zcq_put64(b, 1640, 0) in
   let _it = iterate(zcq_parse_u_step, n, b) in
   buf_u64(b, 1640) != 0 ? (0 - 1) : buf_u64(b, 1632));

/// JSON string escape one byte step (b+1648=src_ptr, b+1656=out_off).
effect(mmap) fn zcq_jesc_step(b:int, i:int) -> int =
  let ch = zcq_rd8(buf_u64(b, 1648), i) in
  let o = buf_u64(b, 1656) in
  ch == 34 ? (let o = zcq_emit1(b, o, 92) in let o = zcq_emit1(b, o, 34) in zcq_put64(b, 1656, o)) :
  (ch == 92 ? (let o = zcq_emit1(b, o, 92) in let o = zcq_emit1(b, o, 92) in zcq_put64(b, 1656, o)) :
  (ch == 10 ? (let o = zcq_emit1(b, o, 92) in let o = zcq_emit1(b, o, 110) in zcq_put64(b, 1656, o)) :
  (ch == 13 ? (let o = zcq_emit1(b, o, 92) in let o = zcq_emit1(b, o, 114) in zcq_put64(b, 1656, o)) :
  (ch == 9 ? (let o = zcq_emit1(b, o, 92) in let o = zcq_emit1(b, o, 116) in zcq_put64(b, 1656, o)) :
   zcq_put64(b, 1656, zcq_emit1(b, o, ch))))));

/// Write JSON-escaped bytes from ptr src (len n) into b+out_off, returning new out_off.
effect(mmap) fn zcq_json_esc(b:int, src:int, out_off:int, n:int) -> int =
  n <= 0 ? out_off :
  (let _0 = zcq_put64(b, 1648, src) in
   let _1 = zcq_put64(b, 1656, out_off) in
   let _it = iterate(zcq_jesc_step, n, b) in
   buf_u64(b, 1656));

/// Closed-open [a_start, a_end) vs [b_start, b_end) overlap check; (0,0) is whole-file wildcard.
fn zcq_ranges_overlap(a_start:int, a_end:int, b_start:int, b_end:int) -> int =
  ((a_start == 0) && (a_end == 0)) ? 1 :
  (((b_start == 0) && (b_end == 0)) ? 1 :
  (((a_start < b_end) && (b_start < a_end)) ? 1 : 0));

/// Scan relative path for ".." segment (b+1664=p, b+1672=n, b+1680=bad).
effect(mmap) fn zcq_rel_scan_step(b:int, i:int) -> int =
  let p = buf_u64(b, 1664) in
  let n = buf_u64(b, 1672) in
  let c0 = zcq_rd8(p, i) in
  let c1 = (i + 1 < n) ? zcq_rd8(p, i + 1) : 0 in
  let c2 = (i + 2 < n) ? zcq_rd8(p, i + 2) : 0 in
  let c3 = (i + 3 < n) ? zcq_rd8(p, i + 3) : 0 in
  let hit = ((i == 0) && (c0 == 46) && (c1 == 46) && ((n == 2) || (c2 == 47))) ? 1 :
            (((c0 == 47) && (c1 == 46) && (c2 == 46) && ((i + 3 == n) || (c3 == 47))) ? 1 : 0) in
  hit != 0 ? zcq_put64(b, 1680, 1) : b;

/// Return 1 if path at p (len n) is a safe relative path, else 0.
effect(mmap) fn zcq_is_safe_rel(b:int, p:int, n:int) -> int =
  n <= 0 ? 0 :
  (zcq_rd8(p, 0) == 47 ? 0 :
   (let _0 = zcq_put64(b, 1664, p) in
    let _1 = zcq_put64(b, 1672, n) in
    let _2 = zcq_put64(b, 1680, 0) in
    let _it = iterate(zcq_rel_scan_step, n, b) in
    buf_u64(b, 1680) == 0 ? 1 : 0));

/// Check whether filename at p (len n) ends with ".json".
effect(mmap) fn zcq_ends_json(p:int, n:int) -> int =
  n < 6 ? 0 :
  ((zcq_rd8(p, n - 5) == 46) &&
   (zcq_rd8(p, n - 4) == 106) &&
   (zcq_rd8(p, n - 3) == 115) &&
   (zcq_rd8(p, n - 2) == 111) &&
   (zcq_rd8(p, n - 1) == 110)) ? 1 : 0;

/// Compute lowercase hex SHA-256 of b[msg_off..msg_off+msg_len) into b[hex_off..hex_off+64).
effect(mmap) fn zcq_sha256_hex(b:int, msg_off:int, msg_len:int, hex_off:int) -> int =
  let _k = sha_init_k(b) in
  let _d = sha256_buf(_k, msg_off, msg_len, 40960) in
  hex_encode(_d, 40960, hex_off, 32);

/// Read monotonic or realtime ns timestamp via sys_clock_gettime(clk_id, b+1688).
effect(clock_gettime, mmap) fn zcq_now_ns(b:int, clk_id:int) -> int =
  let _rc = sys_clock_gettime(clk_id, b + 1688) in
  buf_u64(b, 1688) * 1000000000 + buf_u64(b, 1696);

/// Sleep 50ms via sys_nanosleep.
effect(nanosleep, mmap) fn zcq_sleep_50ms(b:int) -> int =
  let _0 = buf_set_u64(b, 1704, 0) in
  let _1 = buf_set_u64(b, 1712, 50000000) in
  sys_nanosleep(b + 1704, 0);

/// Acquire exclusive flock with bounded polling (fd=b+1720, deadline_ns=b+1728, got=b+1736).
effect(fstat, clock_gettime, nanosleep, mmap) fn zcq_flock_poll_step(b:int, _i:int) -> int =
  buf_u64(b, 1736) != 0 ? b :
  (let fl = sys_flock(buf_u64(b, 1720), 6) in
   fl == 0 ? zcq_put64(b, 1736, 1) :
   (zcq_now_ns(b, 1) >= buf_u64(b, 1728) ? zcq_put64(b, 1736, 2) :
    (let _s = zcq_sleep_50ms(b) in b)));

/// Acquire exclusive flock on fd with timeout_s seconds; returns 1 on success, 0 on timeout.
effect(fstat, clock_gettime, nanosleep, mmap) fn zcq_acquire_flock(b:int, fd:int, timeout_s:int) -> int =
  let dl = zcq_now_ns(b, 1) + (timeout_s < 1 ? 1 : timeout_s) * 1000000000 in
  let _0 = zcq_put64(b, 1720, fd) in
  let _1 = zcq_put64(b, 1728, dl) in
  let _2 = zcq_put64(b, 1736, 0) in
  let _it = iterate(zcq_flock_poll_step, 12500, b) in
  buf_u64(b, 1736) == 1 ? 1 : 0;

/// Read up to maxn bytes from fd into b+dst_off (b+1744=fd, b+1752=pos, b+1760=rem, b+1768=done).
effect(read, mmap) fn zcq_read_step(b:int, _i:int) -> int =
  buf_u64(b, 1768) != 0 ? b :
  (let rem = buf_u64(b, 1760) in
   rem <= 0 ? zcq_put64(b, 1768, 1) :
   (let n = sys_read(buf_u64(b, 1744), b + buf_u64(b, 1752), rem) in
    n <= 0 ? zcq_put64(b, 1768, 1) :
    (let _p = buf_set_u64(b, 1752, buf_u64(b, 1752) + n) in
     zcq_put64(b, 1760, rem - n))));

/// Read entire file at NUL-terminated path b+path_off into b+dst_off (max maxn); returns bytes read or -1.
effect(openat, read, close, mmap) fn zcq_read_file(b:int, path_off:int, dst_off:int, maxn:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let _0 = zcq_put64(b, 1744, fd) in
   let _1 = zcq_put64(b, 1752, dst_off) in
   let _2 = zcq_put64(b, 1760, maxn) in
   let _3 = zcq_put64(b, 1768, 0) in
   let _it = iterate(zcq_read_step, 64, b) in
   let _cl = sys_close(fd) in
   buf_u64(b, 1752) - dst_off);

/// Atomically write len bytes from b+src_off to b+path_off via O_WRONLY|O_CREAT|O_TRUNC + fsync.
effect(openat, write, fsync, close, mmap) fn zcq_write_file(b:int, path_off:int, src_off:int, len:int, mode:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131649, mode) in
  fd < 0 ? (0 - 1) :
  (let nw = len > 0 ? sys_write(fd, b + src_off, len) : 0 in
   let _fs = sys_fsync(fd) in
   let _cl = sys_close(fd) in
   nw == len ? 0 : (0 - 1));

/// Ensure directory path b+path_off exists with mode 0700.
effect(mkdirat, mmap) fn zcq_mkdir_0700(b:int, path_off:int) -> int =
  let _r = sys_mkdirat(0 - 100, b + path_off, 448) in
  0;

/// Append literal into b+off.
effect(mmap) fn lit_pending_dir(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 103) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_committed_dir(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_rejected_dir(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_tmp_dir(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 112) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_help(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 32) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 122) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 113) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 118) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 32) in
  let o = zcq_emit1(b, o, 123) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 124) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 124) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 104) in
  let o = zcq_emit1(b, o, 124) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 124) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 104) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 125) in
  let o = zcq_emit1(b, o, 10) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_st_pass(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 90) in
  let o = zcq_emit1(b, o, 67) in
  let o = zcq_emit1(b, o, 81) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 76) in
  let o = zcq_emit1(b, o, 70) in
  let o = zcq_emit1(b, o, 84) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 84) in
  let o = zcq_emit1(b, o, 61) in
  let o = zcq_emit1(b, o, 80) in
  let o = zcq_emit1(b, o, 65) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 10) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_status_p(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 123) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_status_c(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_status_r(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_spooled(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 123) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 80) in
  let o = zcq_emit1(b, o, 79) in
  let o = zcq_emit1(b, o, 79) in
  let o = zcq_emit1(b, o, 76) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 68) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_f_file(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_f_range(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 91) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_f_ems(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 93) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_empty(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 123) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 77) in
  let o = zcq_emit1(b, o, 80) in
  let o = zcq_emit1(b, o, 84) in
  let o = zcq_emit1(b, o, 89) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 48) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 118) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_dry(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 123) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 68) in
  let o = zcq_emit1(b, o, 82) in
  let o = zcq_emit1(b, o, 89) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 82) in
  let o = zcq_emit1(b, o, 85) in
  let o = zcq_emit1(b, o, 78) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 119) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_committed(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 123) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 67) in
  let o = zcq_emit1(b, o, 79) in
  let o = zcq_emit1(b, o, 77) in
  let o = zcq_emit1(b, o, 77) in
  let o = zcq_emit1(b, o, 73) in
  let o = zcq_emit1(b, o, 84) in
  let o = zcq_emit1(b, o, 84) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 68) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_f_ro(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 118) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_f_rocc(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_f_rbad(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_f_dig(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_f_lwait_n(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 107) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 119) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_f_lhold(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 107) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 104) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_f_tot(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_k_agent(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 123) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_k_content(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_k_csha(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 104) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 50) in
  let o = zcq_emit1(b, o, 53) in
  let o = zcq_emit1(b, o, 54) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_k_end(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_k_exp(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 120) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 104) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_k_file(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_k_id(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_k_msg(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_k_start(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_k_ts(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_absent(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 65) in
  let o = zcq_emit1(b, o, 66) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 78) in
  let o = zcq_emit1(b, o, 84) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_jext(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 46) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 110) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_abc(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 99) in
  o;

/// Append literal into b+off.
effect(mmap) fn lit_abc_sha(b:int, off:int) -> int =
  let o = off in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 55) in
  let o = zcq_emit1(b, o, 56) in
  let o = zcq_emit1(b, o, 49) in
  let o = zcq_emit1(b, o, 54) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 56) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 48) in
  let o = zcq_emit1(b, o, 49) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 52) in
  let o = zcq_emit1(b, o, 49) in
  let o = zcq_emit1(b, o, 52) in
  let o = zcq_emit1(b, o, 49) in
  let o = zcq_emit1(b, o, 52) in
  let o = zcq_emit1(b, o, 48) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 53) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 50) in
  let o = zcq_emit1(b, o, 50) in
  let o = zcq_emit1(b, o, 50) in
  let o = zcq_emit1(b, o, 51) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 48) in
  let o = zcq_emit1(b, o, 48) in
  let o = zcq_emit1(b, o, 51) in
  let o = zcq_emit1(b, o, 54) in
  let o = zcq_emit1(b, o, 49) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 51) in
  let o = zcq_emit1(b, o, 57) in
  let o = zcq_emit1(b, o, 54) in
  let o = zcq_emit1(b, o, 49) in
  let o = zcq_emit1(b, o, 55) in
  let o = zcq_emit1(b, o, 55) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 57) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 52) in
  let o = zcq_emit1(b, o, 49) in
  let o = zcq_emit1(b, o, 48) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 54) in
  let o = zcq_emit1(b, o, 49) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 50) in
  let o = zcq_emit1(b, o, 48) in
  let o = zcq_emit1(b, o, 48) in
  let o = zcq_emit1(b, o, 49) in
  let o = zcq_emit1(b, o, 53) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 100) in
  o;

/// Match pointer p (len n) against "status".
effect(mmap) fn is_status(p:int, n:int) -> int =
  n == 6 ? ((zcq_rd8(p, 0) == 115) && (zcq_rd8(p, 1) == 116) && (zcq_rd8(p, 2) == 97) && (zcq_rd8(p, 3) == 116) && (zcq_rd8(p, 4) == 117) && (zcq_rd8(p, 5) == 115) ? 1 : 0) : 0;

/// Match pointer p (len n) against "submit".
effect(mmap) fn is_submit(p:int, n:int) -> int =
  n == 6 ? ((zcq_rd8(p, 0) == 115) && (zcq_rd8(p, 1) == 117) && (zcq_rd8(p, 2) == 98) && (zcq_rd8(p, 3) == 109) && (zcq_rd8(p, 4) == 105) && (zcq_rd8(p, 5) == 116) ? 1 : 0) : 0;

/// Match pointer p (len n) against "flush".
effect(mmap) fn is_flush(p:int, n:int) -> int =
  n == 5 ? ((zcq_rd8(p, 0) == 102) && (zcq_rd8(p, 1) == 108) && (zcq_rd8(p, 2) == 117) && (zcq_rd8(p, 3) == 115) && (zcq_rd8(p, 4) == 104) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--selftest".
effect(mmap) fn is_selftest(p:int, n:int) -> int =
  n == 10 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 115) && (zcq_rd8(p, 3) == 101) && (zcq_rd8(p, 4) == 108) && (zcq_rd8(p, 5) == 102) && (zcq_rd8(p, 6) == 116) && (zcq_rd8(p, 7) == 101) && (zcq_rd8(p, 8) == 115) && (zcq_rd8(p, 9) == 116) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--help".
effect(mmap) fn is_help(p:int, n:int) -> int =
  n == 6 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 104) && (zcq_rd8(p, 3) == 101) && (zcq_rd8(p, 4) == 108) && (zcq_rd8(p, 5) == 112) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--spool".
effect(mmap) fn is_fl_spool(p:int, n:int) -> int =
  n == 7 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 115) && (zcq_rd8(p, 3) == 112) && (zcq_rd8(p, 4) == 111) && (zcq_rd8(p, 5) == 111) && (zcq_rd8(p, 6) == 108) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--agent".
effect(mmap) fn is_fl_agent(p:int, n:int) -> int =
  n == 7 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 97) && (zcq_rd8(p, 3) == 103) && (zcq_rd8(p, 4) == 101) && (zcq_rd8(p, 5) == 110) && (zcq_rd8(p, 6) == 116) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--file".
effect(mmap) fn is_fl_file(p:int, n:int) -> int =
  n == 6 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 102) && (zcq_rd8(p, 3) == 105) && (zcq_rd8(p, 4) == 108) && (zcq_rd8(p, 5) == 101) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--start-line".
effect(mmap) fn is_fl_start(p:int, n:int) -> int =
  n == 12 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 115) && (zcq_rd8(p, 3) == 116) && (zcq_rd8(p, 4) == 97) && (zcq_rd8(p, 5) == 114) && (zcq_rd8(p, 6) == 116) && (zcq_rd8(p, 7) == 45) && (zcq_rd8(p, 8) == 108) && (zcq_rd8(p, 9) == 105) && (zcq_rd8(p, 10) == 110) && (zcq_rd8(p, 11) == 101) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--end-line".
effect(mmap) fn is_fl_end(p:int, n:int) -> int =
  n == 10 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 101) && (zcq_rd8(p, 3) == 110) && (zcq_rd8(p, 4) == 100) && (zcq_rd8(p, 5) == 45) && (zcq_rd8(p, 6) == 108) && (zcq_rd8(p, 7) == 105) && (zcq_rd8(p, 8) == 110) && (zcq_rd8(p, 9) == 101) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--expected-sha".
effect(mmap) fn is_fl_exp(p:int, n:int) -> int =
  n == 14 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 101) && (zcq_rd8(p, 3) == 120) && (zcq_rd8(p, 4) == 112) && (zcq_rd8(p, 5) == 101) && (zcq_rd8(p, 6) == 99) && (zcq_rd8(p, 7) == 116) && (zcq_rd8(p, 8) == 101) && (zcq_rd8(p, 9) == 100) && (zcq_rd8(p, 10) == 45) && (zcq_rd8(p, 11) == 115) && (zcq_rd8(p, 12) == 104) && (zcq_rd8(p, 13) == 97) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--content-file".
effect(mmap) fn is_fl_cfile(p:int, n:int) -> int =
  n == 14 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 99) && (zcq_rd8(p, 3) == 111) && (zcq_rd8(p, 4) == 110) && (zcq_rd8(p, 5) == 116) && (zcq_rd8(p, 6) == 101) && (zcq_rd8(p, 7) == 110) && (zcq_rd8(p, 8) == 116) && (zcq_rd8(p, 9) == 45) && (zcq_rd8(p, 10) == 102) && (zcq_rd8(p, 11) == 105) && (zcq_rd8(p, 12) == 108) && (zcq_rd8(p, 13) == 101) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--message".
effect(mmap) fn is_fl_msg(p:int, n:int) -> int =
  n == 9 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 109) && (zcq_rd8(p, 3) == 101) && (zcq_rd8(p, 4) == 115) && (zcq_rd8(p, 5) == 115) && (zcq_rd8(p, 6) == 97) && (zcq_rd8(p, 7) == 103) && (zcq_rd8(p, 8) == 101) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--repo".
effect(mmap) fn is_fl_repo(p:int, n:int) -> int =
  n == 6 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 114) && (zcq_rd8(p, 3) == 101) && (zcq_rd8(p, 4) == 112) && (zcq_rd8(p, 5) == 111) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--lock".
effect(mmap) fn is_fl_lock(p:int, n:int) -> int =
  n == 6 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 108) && (zcq_rd8(p, 3) == 111) && (zcq_rd8(p, 4) == 99) && (zcq_rd8(p, 5) == 107) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--lock-timeout".
effect(mmap) fn is_fl_lto(p:int, n:int) -> int =
  n == 14 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 108) && (zcq_rd8(p, 3) == 111) && (zcq_rd8(p, 4) == 99) && (zcq_rd8(p, 5) == 107) && (zcq_rd8(p, 6) == 45) && (zcq_rd8(p, 7) == 116) && (zcq_rd8(p, 8) == 105) && (zcq_rd8(p, 9) == 109) && (zcq_rd8(p, 10) == 101) && (zcq_rd8(p, 11) == 111) && (zcq_rd8(p, 12) == 117) && (zcq_rd8(p, 13) == 116) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--dry-run".
effect(mmap) fn is_fl_dry(p:int, n:int) -> int =
  n == 9 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 100) && (zcq_rd8(p, 3) == 114) && (zcq_rd8(p, 4) == 121) && (zcq_rd8(p, 5) == 45) && (zcq_rd8(p, 6) == 114) && (zcq_rd8(p, 7) == 117) && (zcq_rd8(p, 8) == 110) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--skip-kernel".
effect(mmap) fn is_fl_sk(p:int, n:int) -> int =
  n == 13 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 115) && (zcq_rd8(p, 3) == 107) && (zcq_rd8(p, 4) == 105) && (zcq_rd8(p, 5) == 112) && (zcq_rd8(p, 6) == 45) && (zcq_rd8(p, 7) == 107) && (zcq_rd8(p, 8) == 101) && (zcq_rd8(p, 9) == 114) && (zcq_rd8(p, 10) == 110) && (zcq_rd8(p, 11) == 101) && (zcq_rd8(p, 12) == 108) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--skip-atlas".
effect(mmap) fn is_fl_sa(p:int, n:int) -> int =
  n == 12 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 115) && (zcq_rd8(p, 3) == 107) && (zcq_rd8(p, 4) == 105) && (zcq_rd8(p, 5) == 112) && (zcq_rd8(p, 6) == 45) && (zcq_rd8(p, 7) == 97) && (zcq_rd8(p, 8) == 116) && (zcq_rd8(p, 9) == 108) && (zcq_rd8(p, 10) == 97) && (zcq_rd8(p, 11) == 115) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--submit-kernel".
effect(mmap) fn is_fl_skern(p:int, n:int) -> int =
  n == 15 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 115) && (zcq_rd8(p, 3) == 117) && (zcq_rd8(p, 4) == 98) && (zcq_rd8(p, 5) == 109) && (zcq_rd8(p, 6) == 105) && (zcq_rd8(p, 7) == 116) && (zcq_rd8(p, 8) == 45) && (zcq_rd8(p, 9) == 107) && (zcq_rd8(p, 10) == 101) && (zcq_rd8(p, 11) == 114) && (zcq_rd8(p, 12) == 110) && (zcq_rd8(p, 13) == 101) && (zcq_rd8(p, 14) == 108) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--atlas-bin".
effect(mmap) fn is_fl_abin(p:int, n:int) -> int =
  n == 11 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 97) && (zcq_rd8(p, 3) == 116) && (zcq_rd8(p, 4) == 108) && (zcq_rd8(p, 5) == 97) && (zcq_rd8(p, 6) == 115) && (zcq_rd8(p, 7) == 45) && (zcq_rd8(p, 8) == 98) && (zcq_rd8(p, 9) == 105) && (zcq_rd8(p, 10) == 110) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--train-kernel".
effect(mmap) fn is_fl_tkern(p:int, n:int) -> int =
  n == 14 ? ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 116) && (zcq_rd8(p, 3) == 114) && (zcq_rd8(p, 4) == 97) && (zcq_rd8(p, 5) == 105) && (zcq_rd8(p, 6) == 110) && (zcq_rd8(p, 7) == 45) && (zcq_rd8(p, 8) == 107) && (zcq_rd8(p, 9) == 101) && (zcq_rd8(p, 10) == 114) && (zcq_rd8(p, 11) == 110) && (zcq_rd8(p, 12) == 101) && (zcq_rd8(p, 13) == 108) ? 1 : 0) : 0;

/// Match pointer p (len n) against "*".
effect(mmap) fn is_fl_star(p:int, n:int) -> int =
  n == 1 ? ((zcq_rd8(p, 0) == 42) ? 1 : 0) : 0;

/// Match pointer p (len n) against "ABSENT".
effect(mmap) fn is_fl_absent(p:int, n:int) -> int =
  n == 6 ? ((zcq_rd8(p, 0) == 65) && (zcq_rd8(p, 1) == 66) && (zcq_rd8(p, 2) == 83) && (zcq_rd8(p, 3) == 69) && (zcq_rd8(p, 4) == 78) && (zcq_rd8(p, 5) == 84) ? 1 : 0) : 0;

/// Build spool subdir path in b+out_off: spool + suffix, NUL-terminated.
effect(mmap) fn zcq_mk_sub(b:int, sp_off:int, sp_len:int, out_off:int, kind:int) -> int =
  let o = zcq_cpy(b, b + sp_off, out_off, sp_len) in
  let o = kind == 0 ? lit_pending_dir(b, o) :
          (kind == 1 ? lit_committed_dir(b, o) :
          (kind == 2 ? lit_rejected_dir(b, o) : lit_tmp_dir(b, o))) in
  let _z = zcq_wr8(b, o, 0) in
  o - out_off;

/// Ensure spool/{pending,committed,rejected,tmp} all exist with mode 0700.
effect(mkdirat, mmap) fn zcq_ensure_spool(b:int, sp_off:int, sp_len:int) -> int =
  let _z0 = zcq_wr8(b, sp_off + sp_len, 0) in
  let _m0 = zcq_mkdir_0700(b, sp_off) in
  let _p0 = zcq_mk_sub(b, sp_off, sp_len, 41280, 0) in
  let _m1 = zcq_mkdir_0700(b, 41280) in
  let _p1 = zcq_mk_sub(b, sp_off, sp_len, 41280, 1) in
  let _m2 = zcq_mkdir_0700(b, 41280) in
  let _p2 = zcq_mk_sub(b, sp_off, sp_len, 41280, 2) in
  let _m3 = zcq_mkdir_0700(b, 41280) in
  let _p3 = zcq_mk_sub(b, sp_off, sp_len, 41280, 3) in
  zcq_mkdir_0700(b, 41280);

/// Parse one linux_dirent64 record counting .json files (pos=b+1776, nread=b+1784, cnt=b+1792).
effect(mmap) fn zcq_dirent_cnt_step(b:int, _i:int) -> int =
  let pos = buf_u64(b, 1776) in
  let nread = buf_u64(b, 1784) in
  pos >= nread ? b :
  (let rec = b + 8192 + pos in
   let reclen = zcq_rd16(rec, 16) in
   reclen <= 19 ? zcq_put64(b, 1776, nread) :
   (let name_p = rec + 19 in
    let nlen = zcq_cstr_len(b, name_p, reclen - 19) in
    let _c = zcq_ends_json(name_p, nlen) != 0 ? buf_set_u64(b, 1792, buf_u64(b, 1792) + 1) : 0 in
    zcq_put64(b, 1776, pos + reclen)));

/// One getdents64 chunk loop step for counting (fd=b+1800, done=b+1808).
effect(getdents64, mmap) fn zcq_dir_cnt_chunk(b:int, _i:int) -> int =
  buf_u64(b, 1808) != 0 ? b :
  (let n = sys_getdents64(buf_u64(b, 1800), b + 8192, 32768) in
   n <= 0 ? zcq_put64(b, 1808, 1) :
   (let _0 = zcq_put64(b, 1776, 0) in
    let _1 = zcq_put64(b, 1784, n) in
    let _it = iterate(zcq_dirent_cnt_step, 1024, b) in
    b));

/// Count .json files inside NUL-terminated directory b+path_off.
effect(openat, getdents64, close, mmap) fn zcq_count_json_dir(b:int, path_off:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 196608, 0) in
  fd < 0 ? 0 :
  (let _0 = zcq_put64(b, 1800, fd) in
   let _1 = zcq_put64(b, 1792, 0) in
   let _2 = zcq_put64(b, 1808, 0) in
   let _it = iterate(zcq_dir_cnt_chunk, 256, b) in
   let _cl = sys_close(fd) in
   buf_u64(b, 1792));

/// Execute status --spool <dir>.
effect(openat, getdents64, close, write, mmap) fn zcq_cmd_status(b:int, sp_p:int, sp_l:int) -> int =
  let _cp = zcq_cpy(b, sp_p, 2048, sp_l) in
  let _p0 = zcq_mk_sub(b, 2048, sp_l, 41280, 0) in
  let np = zcq_count_json_dir(b, 41280) in
  let _p1 = zcq_mk_sub(b, 2048, sp_l, 41280, 1) in
  let nc = zcq_count_json_dir(b, 41280) in
  let _p2 = zcq_mk_sub(b, 2048, sp_l, 41280, 2) in
  let nr = zcq_count_json_dir(b, 41280) in
  let o = lit_status_p(b, 4096) in
  let o = zcq_fmt_uint(b, o, np) in
  let o = lit_status_c(b, o) in
  let o = zcq_fmt_uint(b, o, nc) in
  let o = lit_status_r(b, o) in
  let o = zcq_fmt_uint(b, o, nr) in
  let o = zcq_emit1(b, o, 125) in
  let o = zcq_emit1(b, o, 10) in
  let _w = sys_write(1, b + 4096, o - 4096) in
  0;

/// Format lower 32 bits as 8 hex chars at b+out_off.
effect(mmap) fn zcq_hex8_step(b:int, i:int) -> int =
  let v = buf_u64(b, 1816) in
  let o = buf_u64(b, 1824) in
  let sh = (7 - i) * 4 in
  zcq_wr8(b, o + i, hex_char((v >> sh) & 15));

/// Emit 8 lowercase hex digits of val at b+out_off, returning out_off + 8.
effect(mmap) fn zcq_emit_hex8(b:int, out_off:int, val:int) -> int =
  let _0 = zcq_put64(b, 1816, val) in
  let _1 = zcq_put64(b, 1824, out_off) in
  let _it = iterate(zcq_hex8_step, 8, b) in
  out_off + 8;

/// Parse submit CLI flags from argv.
effect(openat, read, write, fsync, rename, mkdirat, close, clock_gettime, proc, mmap)
fn zcq_parse_submit_step(b:int, _i:int) -> int =
  let argc = cli_argc() in
  let idx = buf_u64(b, 1904) in
  idx >= argc ? b :
  (let ap = cli_argv_ptr(idx) in
   let al = zcq_cstr_len(b, ap, 64) in
   is_fl_sk(ap, al) != 0 ? zcq_put64(b, 1904, idx + 1) :
   (idx + 1 >= argc ? zcq_put64(b, 1896, 1) :
    (let vp = cli_argv_ptr(idx + 1) in
     let vl = zcq_cstr_len(b, vp, 511) in
     let _nx = zcq_put64(b, 1904, idx + 2) in
     is_fl_spool(ap, al) != 0 ? (let _c = zcq_cpy(b, vp, 2048, vl) in zcq_put64(b, 1832, vl)) :
     (is_fl_agent(ap, al) != 0 ? (let _c = zcq_cpy(b, vp, 2560, vl) in zcq_put64(b, 1840, vl)) :
     (is_fl_file(ap, al) != 0 ? (let _c = zcq_cpy(b, vp, 2816, vl) in zcq_put64(b, 1848, vl)) :
     (is_fl_start(ap, al) != 0 ? zcq_put64(b, 1856, zcq_parse_uint(b, vp, vl)) :
     (is_fl_end(ap, al) != 0 ? zcq_put64(b, 1864, zcq_parse_uint(b, vp, vl)) :
     (is_fl_exp(ap, al) != 0 ? (let _c = zcq_cpy(b, vp, 3328, vl) in zcq_put64(b, 1872, vl)) :
     (is_fl_cfile(ap, al) != 0 ? (let _c = zcq_cpy(b, vp, 3584, vl) in zcq_put64(b, 1880, vl)) :
     (is_fl_msg(ap, al) != 0 ? (let _c = zcq_cpy(b, vp, 3840, vl) in zcq_put64(b, 1888, vl)) :
     (is_fl_skern(ap, al) != 0 ? b :
      zcq_put64(b, 1896, 1))))))))))));

/// Execute submit subcommand atomically.
effect(openat, read, write, fsync, rename, mkdirat, close, clock_gettime, proc, mmap)
fn zcq_cmd_submit(b:int) -> int =
  let t0 = zcq_now_ns(b, 1) in
  let _0 = zcq_put64(b, 1832, 0) in
  let _1 = zcq_put64(b, 1840, 0) in
  let _2 = zcq_put64(b, 1848, 0) in
  let _3 = zcq_put64(b, 1856, 0) in
  let _4 = zcq_put64(b, 1864, 0) in
  let _5 = zcq_put64(b, 1872, 6) in
  let _ea = lit_absent(b, 3328) in
  let _6 = zcq_put64(b, 1880, 0) in
  let _7 = zcq_put64(b, 1888, 0) in
  let _8 = zcq_put64(b, 1896, 0) in
  let _9 = zcq_put64(b, 1904, 2) in
  let _it = iterate(zcq_parse_submit_step, 32, b) in
  let sp_l = buf_u64(b, 1832) in
  let ag_l = buf_u64(b, 1840) in
  let fl_l = buf_u64(b, 1848) in
  let sline = buf_u64(b, 1856) in
  let eline = buf_u64(b, 1864) in
  let ex_l = buf_u64(b, 1872) in
  let cf_l = buf_u64(b, 1880) in
  let ms_l = buf_u64(b, 1888) in
  (buf_u64(b, 1896) != 0 || sp_l == 0 || ag_l == 0 || fl_l == 0 || cf_l == 0 ||
   sline < 0 || eline < sline || zcq_is_safe_rel(b, b + 2816, fl_l) == 0) ? 2 :
  (let _es = zcq_ensure_spool(b, 2048, sp_l) in
   let _cz = zcq_wr8(b, 3584 + cf_l, 0) in
   let clen = zcq_read_file(b, 3584, 2621440, 262144) in
   clen < 0 ? 1 :
   (let _sh = zcq_sha256_hex(b, 2621440, clen, 41024) in
    let ts_ns = zcq_now_ns(b, 0) in
    let pid = sys_getpid() in
    let io = zcq_fmt_uint(b, 41152, ts_ns) in
    let io = zcq_emit1(b, io, 45) in
    let io = zcq_cpy(b, b + 2560, io, ag_l) in
    let io = zcq_emit1(b, io, 45) in
    let io = zcq_fmt_uint(b, io, pid) in
    let io = zcq_emit1(b, io, 45) in
    let io = zcq_emit_hex8(b, io, (ts_ns ^ (pid << 16)) & 4294967295) in
    let id_l = io - 41152 in
    let jo = lit_k_agent(b, 3145728) in
    let jo = zcq_json_esc(b, b + 2560, jo, ag_l) in
    let jo = lit_k_content(b, jo) in
    let jo = zcq_json_esc(b, b + 2621440, jo, clen) in
    let jo = lit_k_csha(b, jo) in
    let jo = zcq_cpy(b, b + 41024, jo, 64) in
    let jo = lit_k_end(b, jo) in
    let jo = zcq_fmt_uint(b, jo, eline) in
    let jo = lit_k_exp(b, jo) in
    let jo = zcq_json_esc(b, b + 3328, jo, ex_l) in
    let jo = lit_k_file(b, jo) in
    let jo = zcq_json_esc(b, b + 2816, jo, fl_l) in
    let jo = lit_k_id(b, jo) in
    let jo = zcq_cpy(b, b + 41152, jo, id_l) in
    let jo = lit_k_msg(b, jo) in
    let jo = zcq_json_esc(b, b + 3840, jo, ms_l) in
    let jo = lit_k_start(b, jo) in
    let jo = zcq_fmt_uint(b, jo, sline) in
    let jo = lit_k_ts(b, jo) in
    let jo = zcq_fmt_uint(b, jo, ts_ns) in
    let jo = zcq_emit1(b, jo, 125) in
    let jlen = jo - 3145728 in
    let tp = zcq_mk_sub(b, 2048, sp_l, 41280, 3) in
    let to = zcq_emit1(b, 41280 + tp, 47) in
    let to = zcq_cpy(b, b + 41152, to, id_l) in
    let to = lit_jext(b, to) in
    let _tz = zcq_wr8(b, to, 0) in
    let dp = zcq_mk_sub(b, 2048, sp_l, 42304, 0) in
    let do_ = zcq_emit1(b, 42304 + dp, 47) in
    let do_ = zcq_cpy(b, b + 41152, do_, id_l) in
    let do_ = lit_jext(b, do_) in
    let _dz = zcq_wr8(b, do_, 0) in
    let wr = zcq_write_file(b, 41280, 3145728, jlen, 384) in
    wr != 0 ? 1 :
    (let rn = sys_rename(b + 41280, b + 42304) in
     rn != 0 ? 1 :
     (let el_ms = (zcq_now_ns(b, 1) - t0) / 1000000 in
      let o = lit_spooled(b, 4096) in
      let o = zcq_cpy(b, b + 41152, o, id_l) in
      let o = lit_f_file(b, o) in
      let o = zcq_json_esc(b, b + 2816, o, fl_l) in
      let o = lit_f_range(b, o) in
      let o = zcq_fmt_uint(b, o, sline) in
      let o = zcq_emit1(b, o, 44) in
      let o = zcq_fmt_uint(b, o, eline) in
      let o = lit_f_ems(b, o) in
      let o = zcq_fmt_uint(b, o, el_ms) in
      let o = zcq_emit1(b, o, 125) in
      let o = zcq_emit1(b, o, 10) in
      let _w = sys_write(1, b + 4096, o - 4096) in
      0))));

/// Locate JSON string value for key at b+1920 (len klen) inside b[joff..joff+jlen].
effect(mmap) fn zcq_jfind_step(b:int, i:int) -> int =
  buf_u64(b, 1944) != 0 ? b :
  (let joff = buf_u64(b, 1952) in
   let jlen = buf_u64(b, 1960) in
   let klen = buf_u64(b, 1968) in
   i + klen >= jlen ? b :
   (zcq_mem_eq(b, b + joff + i, b + 1920, klen) != 0 ?
     (let _s = buf_set_u64(b, 1928, i + klen) in
      zcq_put64(b, 1944, 1)) : b));

/// Scan for closing unescaped quote starting at b+joff+start.
effect(mmap) fn zcq_jqend_step(b:int, i:int) -> int =
  buf_u64(b, 1992) != 0 ? b :
  (let joff = buf_u64(b, 1952) in
   let start = buf_u64(b, 1928) in
   let jlen = buf_u64(b, 1960) in
   start + i >= jlen ? zcq_put64(b, 1992, 2) :
   (let ch = zcq_rd8(b + joff, start + i) in
    buf_u64(b, 1976) != 0 ? zcq_put64(b, 1976, 0) :
    (ch == 92 ? zcq_put64(b, 1976, 1) :
    (ch == 34 ? (let _e = buf_set_u64(b, 1984, start + i) in zcq_put64(b, 1992, 1)) : b))));

/// Extract JSON string field into b+dst_off, returning raw length or -1 if missing.
effect(mmap) fn zcq_jget_str(b:int, joff:int, jlen:int, klen:int, dst_off:int) -> int =
  let _0 = zcq_put64(b, 1944, 0) in
  let _1 = zcq_put64(b, 1952, joff) in
  let _2 = zcq_put64(b, 1960, jlen) in
  let _3 = zcq_put64(b, 1968, klen) in
  let _it = iterate(zcq_jfind_step, jlen, b) in
  buf_u64(b, 1944) == 0 ? (0 - 1) :
  (let _4 = zcq_put64(b, 1976, 0) in
   let _5 = zcq_put64(b, 1992, 0) in
   let _it2 = iterate(zcq_jqend_step, jlen, b) in
   buf_u64(b, 1992) != 1 ? (0 - 1) :
   (let st = buf_u64(b, 1928) in
    let en = buf_u64(b, 1984) in
    let raw_l = en - st in
    let _cp = zcq_cpy(b, b + joff + st, dst_off, raw_l) in
    raw_l));

/// Unescape JSON string bytes from b+src_off (len n) into b+dst_off.
effect(mmap) fn zcq_junesc_step(b:int, i:int) -> int =
  let ch = zcq_rd8(b + buf_u64(b, 2016), i) in
  let o = buf_u64(b, 2008) in
  buf_u64(b, 2000) != 0 ?
    (let _e = buf_set_u64(b, 2000, 0) in
     let dc = ch == 110 ? 10 : (ch == 114 ? 13 : (ch == 116 ? 9 : ch)) in
     zcq_put64(b, 2008, zcq_emit1(b, o, dc))) :
  (ch == 92 ? zcq_put64(b, 2000, 1) :
   zcq_put64(b, 2008, zcq_emit1(b, o, ch)));

/// Unescape n JSON bytes from b+src_off to b+dst_off, returning decoded length.
effect(mmap) fn zcq_junesc(b:int, src_off:int, dst_off:int, n:int) -> int =
  n <= 0 ? 0 :
  (let _0 = zcq_put64(b, 2000, 0) in
   let _1 = zcq_put64(b, 2008, dst_off) in
   let _2 = zcq_put64(b, 2016, src_off) in
   let _it = iterate(zcq_junesc_step, n, b) in
   buf_u64(b, 2008) - dst_off);

/// Scan JSON integer field digits after key match.
effect(mmap) fn zcq_jint_step(b:int, i:int) -> int =
  buf_u64(b, 2032) != 0 ? b :
  (let joff = buf_u64(b, 1952) in
   let st = buf_u64(b, 1928) in
   let jlen = buf_u64(b, 1960) in
   st + i >= jlen ? zcq_put64(b, 2032, 1) :
   (let ch = zcq_rd8(b + joff, st + i) in
    (ch >= 48 && ch <= 57) ?
      (let _g = buf_set_u64(b, 2040, 1) in
       zcq_put64(b, 2024, buf_u64(b, 2024) * 10 + (ch - 48))) :
    zcq_put64(b, 2032, 1)));

/// Extract JSON unsigned integer field using key at b+1920 (len klen); returns -1 if missing.
effect(mmap) fn zcq_jget_uint(b:int, joff:int, jlen:int, klen:int) -> int =
  let _0 = zcq_put64(b, 1944, 0) in
  let _1 = zcq_put64(b, 1952, joff) in
  let _2 = zcq_put64(b, 1960, jlen) in
  let _3 = zcq_put64(b, 1968, klen) in
  let _it = iterate(zcq_jfind_step, jlen, b) in
  buf_u64(b, 1944) == 0 ? (0 - 1) :
  (let _4 = zcq_put64(b, 2024, 0) in
   let _5 = zcq_put64(b, 2032, 0) in
   let _6 = zcq_put64(b, 2040, 0) in
   let _it2 = iterate(zcq_jint_step, 24, b) in
   buf_u64(b, 2040) == 0 ? (0 - 1) : buf_u64(b, 2024));

/// Write key literal for file at b+1920.
effect(mmap) fn zcq_set_k_file(b:int) -> int =
  let o = zcq_emit1(b, 1920, 34) in let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 105) in let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 101) in let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in let o = zcq_emit1(b, o, 34) in o - 1920;

/// Write key literal for expected_sha at b+1920.
effect(mmap) fn zcq_set_k_exp(b:int) -> int =
  let o = zcq_emit1(b, 1920, 34) in let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 120) in let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 101) in let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 115) in let o = zcq_emit1(b, o, 104) in
  let o = zcq_emit1(b, o, 97) in let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in let o = zcq_emit1(b, o, 34) in o - 1920;

/// Write key literal for content_sha256 at b+1920.
effect(mmap) fn zcq_set_k_csha(b:int) -> int =
  let o = zcq_emit1(b, 1920, 34) in let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 116) in let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 95) in let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 104) in let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 50) in let o = zcq_emit1(b, o, 53) in
  let o = zcq_emit1(b, o, 54) in let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in let o = zcq_emit1(b, o, 34) in o - 1920;

/// Write key literal for content at b+1920.
effect(mmap) fn zcq_set_k_content(b:int) -> int =
  let o = zcq_emit1(b, 1920, 34) in let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 116) in let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 34) in let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in o - 1920;

/// Write key literal for start_line at b+1920.
effect(mmap) fn zcq_set_k_start(b:int) -> int =
  let o = zcq_emit1(b, 1920, 34) in let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 116) in let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 114) in let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 95) in let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 105) in let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 101) in let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in o - 1920;

/// Write key literal for end_line at b+1920.
effect(mmap) fn zcq_set_k_end(b:int) -> int =
  let o = zcq_emit1(b, 1920, 34) in let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 95) in let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 105) in let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 101) in let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in o - 1920;

/// Parse flush CLI flags into arena.
effect(mmap) fn zcq_parse_flush_step(b:int, _i:int) -> int =
  let argc = cli_argc() in
  let idx = buf_u64(b, 1904) in
  idx >= argc ? b :
  (let ap = cli_argv_ptr(idx) in
   let al = zcq_cstr_len(b, ap, 64) in
   (is_fl_dry(ap, al) != 0 ? (let _d = buf_set_u64(b, 1864, 1) in zcq_put64(b, 1904, idx + 1)) :
   (is_fl_sk(ap, al) != 0 ? zcq_put64(b, 1904, idx + 1) :
   (is_fl_sa(ap, al) != 0 ? (let _d = buf_set_u64(b, 1880, 1) in zcq_put64(b, 1904, idx + 1)) :
   (idx + 1 >= argc ? zcq_put64(b, 1896, 1) :
    (let vp = cli_argv_ptr(idx + 1) in
     let vl = zcq_cstr_len(b, vp, 511) in
     let _nx = zcq_put64(b, 1904, idx + 2) in
     is_fl_spool(ap, al) != 0 ? (let _c = zcq_cpy(b, vp, 2048, vl) in zcq_put64(b, 1832, vl)) :
     (is_fl_repo(ap, al) != 0 ? (let _c = zcq_cpy(b, vp, 2816, vl) in zcq_put64(b, 1848, vl)) :
     (is_fl_lock(ap, al) != 0 ? (let _c = zcq_cpy(b, vp, 3328, vl) in zcq_put64(b, 1872, vl)) :
     (is_fl_lto(ap, al) != 0 ? zcq_put64(b, 1856, zcq_parse_uint(b, vp, vl)) :
     (is_fl_abin(ap, al) != 0 || is_fl_tkern(ap, al) != 0 ? b :
      zcq_put64(b, 1896, 1)))))))))));

/// Move shard pending/<name> to dst_kind/<name>.
effect(rename, mmap) fn zcq_move_shard(b:int, sp_l:int, name_off:int, nlen:int, dst_kind:int) -> int =
  let p1 = zcq_mk_sub(b, 2048, sp_l, 41280, 0) in
  let o1 = zcq_emit1(b, 41280 + p1, 47) in
  let o1 = zcq_cpy(b, b + name_off, o1, nlen) in
  let _z1 = zcq_wr8(b, o1, 0) in
  let p2 = zcq_mk_sub(b, 2048, sp_l, 42304, dst_kind) in
  let o2 = zcq_emit1(b, 42304 + p2, 47) in
  let o2 = zcq_cpy(b, b + name_off, o2, nlen) in
  let _z2 = zcq_wr8(b, o2, 0) in
  sys_rename(b + 41280, b + 42304);

/// Check overlap against accepted ranges table.
effect(mmap) fn zcq_chk_ov_step(b:int, i:int) -> int =
  buf_u64(b, 376808) != 0 ? b :
  (i >= buf_u64(b, 376800) ? b :
   (let ent = 376832 + i * 32 in
    let ef_off = buf_u64(b, ent) in
    let ef_len = buf_u64(b, ent + 8) in
    let es = buf_u64(b, ent + 16) in
    let ee = buf_u64(b, ent + 24) in
    let cf_len = buf_u64(b, 376816) in
    (ef_len == cf_len && zcq_mem_eq(b, b + ef_off, b + 43328, cf_len) != 0 &&
     zcq_ranges_overlap(buf_u64(b, 376824), buf_u64(b, 1048568), es, ee) != 0) ?
      zcq_put64(b, 376808, 1) : b));

/// Create one missing parent directory prefix when encountering '/' in arena[42304].
effect(mkdirat, mmap) fn zcq_mkdir_p_step(b:int, i:int) -> int =
  let pos = buf_u64(b, 8256) + i in
  zcq_rd8(b, pos) != 47 ? b :
  (let _z = zcq_wr8(b, pos, 0) in
   let _m = sys_mkdirat(0 - 100, b + 42304, 493) in
   let _r = zcq_wr8(b, pos, 47) in
   b);

/// Ensure all parent directories of NUL-terminated path at arena[42304] exist (0755).
effect(mkdirat, mmap) fn zcq_mkdir_p(b:int, start_idx:int, rel_len:int) -> int =
  rel_len <= 1 ? b :
  (let _s = zcq_put64(b, 8256, 42304 + start_idx) in
   iterate(zcq_mkdir_p_step, rel_len, b));

/// Process one pending shard file during flush.
effect(openat, read, write, fsync, rename, mkdirat, close, mmap) fn zcq_flush_one(b:int, idx:int) -> int =
  let sp_l = buf_u64(b, 1832) in
  let repo_l = buf_u64(b, 1848) in
  let dry = buf_u64(b, 1864) in
  let name_off = 507904 + idx * 256 in
  let nlen = buf_u64(b, 524288 + idx * 8) in
  let p1 = zcq_mk_sub(b, 2048, sp_l, 41280, 0) in
  let o1 = zcq_emit1(b, 41280 + p1, 47) in
  let o1 = zcq_cpy(b, b + name_off, o1, nlen) in
  let _z1 = zcq_wr8(b, o1, 0) in
  let jlen = zcq_read_file(b, 41280, 1572864, 524288) in
  jlen <= 0 ?
    (let _mv = dry != 0 ? 0 : zcq_move_shard(b, sp_l, name_off, nlen, 2) in
     zcq_put64(b, 376792, buf_u64(b, 376792) + 1)) :
  (let kl_f = zcq_set_k_file(b) in
   let fl_l = zcq_jget_str(b, 1572864, jlen, kl_f, 43328) in
   let kl_s = zcq_set_k_start(b) in
   let sline = zcq_jget_uint(b, 1572864, jlen, kl_s) in
   let kl_e = zcq_set_k_end(b) in
   let eline = zcq_jget_uint(b, 1572864, jlen, kl_e) in
   let kl_ex = zcq_set_k_exp(b) in
   let ex_l = zcq_jget_str(b, 1572864, jlen, kl_ex, 44352) in
   let kl_cs = zcq_set_k_csha(b) in
   let cs_l = zcq_jget_str(b, 1572864, jlen, kl_cs, 44864) in
   let kl_ct = zcq_set_k_content(b) in
   let cr_l = zcq_jget_str(b, 1572864, jlen, kl_ct, 2097152) in
   (fl_l <= 0 || sline < 0 || eline < sline || ex_l <= 0 || cs_l != 64 || cr_l < 0 ||
    zcq_is_safe_rel(b, b + 43328, fl_l) == 0) ?
     (let _mv = dry != 0 ? 0 : zcq_move_shard(b, sp_l, name_off, nlen, 2) in
      zcq_put64(b, 376792, buf_u64(b, 376792) + 1)) :
   (let clen = zcq_junesc(b, 2097152, 2621440, cr_l) in
    let _cs = zcq_sha256_hex(b, 2621440, clen, 41024) in
    zcq_mem_eq(b, b + 41024, b + 44864, 64) == 0 ?
      (let _mv = dry != 0 ? 0 : zcq_move_shard(b, sp_l, name_off, nlen, 2) in
       zcq_put64(b, 376792, buf_u64(b, 376792) + 1)) :
    (let _ov0 = zcq_put64(b, 376808, 0) in
     let _ov1 = zcq_put64(b, 376816, fl_l) in
     let _ov2 = zcq_put64(b, 376824, sline) in
     let _ov3 = zcq_put64(b, 1048568, eline) in
     let _ovc = iterate(zcq_chk_ov_step, buf_u64(b, 376800), b) in
     buf_u64(b, 376808) != 0 ?
       (let _mv = dry != 0 ? 0 : zcq_move_shard(b, sp_l, name_off, nlen, 2) in
        zcq_put64(b, 376776, buf_u64(b, 376776) + 1)) :
     (let ro = zcq_cpy(b, b + 2816, 42304, repo_l) in
      let ro = zcq_emit1(b, ro, 47) in
      let ro = zcq_cpy(b, b + 43328, ro, fl_l) in
      let _rz = zcq_wr8(b, ro, 0) in
      let lbytes = zcq_read_file(b, 42304, 2883584, 262144) in
      let lsha_l = lbytes < 0 ? lit_absent(b, 41088) - 41088 :
                   (let _h = zcq_sha256_hex(b, 2883584, lbytes, 41088) in 64) in
      let occ_ok = is_fl_star(b + 44352, ex_l) != 0 ? 1 :
                   (ex_l == lsha_l && zcq_mem_eq(b, b + 44352, b + 41088, ex_l) != 0 ? 1 :
                   (lbytes >= 0 && is_fl_absent(b + 44352, ex_l) == 0 && ex_l < 64 &&
                    zcq_mem_eq(b, b + 44352, b + 41088, ex_l) != 0 ? 1 : 0)) in
      occ_ok == 0 ?
        (let _mv = dry != 0 ? 0 : zcq_move_shard(b, sp_l, name_off, nlen, 2) in
         zcq_put64(b, 376784, buf_u64(b, 376784) + 1)) :
      (let ac = buf_u64(b, 376800) in
       let fstore = 540672 + ac * 512 in
       let _fc = zcq_cpy(b, b + 43328, fstore, fl_l) in
       let ent = 376832 + ac * 32 in
       let _e0 = zcq_put64(b, ent, fstore) in
       let _e1 = zcq_put64(b, ent + 8, fl_l) in
       let _e2 = zcq_put64(b, ent + 16, sline) in
       let _e3 = zcq_put64(b, ent + 24, eline) in
       let _ac = zcq_put64(b, 376800, ac + 1) in
       dry != 0 ? b :
       (let _mp = zcq_mkdir_p(b, repo_l + 1, fl_l) in
        let wr = zcq_write_file(b, 42304, 2621440, clen, 420) in
        wr != 0 ?
          (let _mv = zcq_move_shard(b, sp_l, name_off, nlen, 2) in
           zcq_put64(b, 376792, buf_u64(b, 376792) + 1)) :
        (let _mv = zcq_move_shard(b, sp_l, name_off, nlen, 1) in
         zcq_put64(b, 376768, buf_u64(b, 376768) + 1))))))));

/// Collect up to 64 pending .json filenames from getdents64 buffer.
effect(mmap) fn zcq_collect_dir_step(b:int, _i:int) -> int =
  let pos = buf_u64(b, 1776) in
  let nread = buf_u64(b, 1784) in
  let cnt = buf_u64(b, 507896) in
  (pos >= nread || cnt >= 64) ? b :
  (let rec = b + 8192 + pos in
   let reclen = zcq_rd16(rec, 16) in
   reclen <= 19 ? zcq_put64(b, 1776, nread) :
   (let name_p = rec + 19 in
    let nlen = zcq_cstr_len(b, name_p, reclen - 19) in
    let _st = (zcq_ends_json(name_p, nlen) != 0 && nlen < 255) ?
      (let _cp = zcq_cpy(b, name_p, 507904 + cnt * 256, nlen) in
       let _nl = buf_set_u64(b, 524288 + cnt * 8, nlen) in
       zcq_put64(b, 507896, cnt + 1)) : b in
    zcq_put64(b, 1776, pos + reclen)));

/// One chunk step for collecting pending shard names.
effect(getdents64, mmap) fn zcq_collect_chunk(b:int, _i:int) -> int =
  buf_u64(b, 1808) != 0 ? b :
  (let n = sys_getdents64(buf_u64(b, 1800), b + 8192, 32768) in
   n <= 0 ? zcq_put64(b, 1808, 1) :
   (let _0 = zcq_put64(b, 1776, 0) in
    let _1 = zcq_put64(b, 1784, n) in
    let _it = iterate(zcq_collect_dir_step, 1024, b) in
    b));

/// Write minimal PATH env entry.
effect(mmap) fn lit_env_path(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 80) in
  let o = zcq_emit1(b, o, 65) in
  let o = zcq_emit1(b, o, 84) in
  let o = zcq_emit1(b, o, 72) in
  let o = zcq_emit1(b, o, 61) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  o;

/// Write HOME=/root env entry.
effect(mmap) fn lit_env_home(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 72) in
  let o = zcq_emit1(b, o, 79) in
  let o = zcq_emit1(b, o, 77) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 61) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 116) in
  o;

/// Write GS_ATLAS_LOCK_HELD=1 env entry.
effect(mmap) fn lit_env_lock(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 71) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 65) in
  let o = zcq_emit1(b, o, 84) in
  let o = zcq_emit1(b, o, 76) in
  let o = zcq_emit1(b, o, 65) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 76) in
  let o = zcq_emit1(b, o, 79) in
  let o = zcq_emit1(b, o, 67) in
  let o = zcq_emit1(b, o, 75) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 72) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 76) in
  let o = zcq_emit1(b, o, 68) in
  let o = zcq_emit1(b, o, 61) in
  let o = zcq_emit1(b, o, 49) in
  o;

/// Write GS_ALLOW_PERIPHERAL_STD=1 env entry.
effect(mmap) fn lit_env_pstd(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 71) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 65) in
  let o = zcq_emit1(b, o, 76) in
  let o = zcq_emit1(b, o, 76) in
  let o = zcq_emit1(b, o, 79) in
  let o = zcq_emit1(b, o, 87) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 80) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 82) in
  let o = zcq_emit1(b, o, 73) in
  let o = zcq_emit1(b, o, 80) in
  let o = zcq_emit1(b, o, 72) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 82) in
  let o = zcq_emit1(b, o, 65) in
  let o = zcq_emit1(b, o, 76) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 84) in
  let o = zcq_emit1(b, o, 68) in
  let o = zcq_emit1(b, o, 61) in
  let o = zcq_emit1(b, o, 49) in
  o;

/// Write /usr/bin/git executable path.
effect(mmap) fn lit_bin_git(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 47) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  o;

/// Write gs_atlas.elf executable path.
effect(mmap) fn lit_bin_atlas(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 47) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 98) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 120) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 46) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 102) in
  o;

/// Write git -C flag.
effect(mmap) fn lit_arg_dash_C(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 45) in
  let o = zcq_emit1(b, o, 67) in
  o;

/// Write gs_atlas sync subcommand.
effect(mmap) fn lit_arg_sync(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 115) in
  let o = zcq_emit1(b, o, 121) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 99) in
  o;

/// Write gs_atlas check subcommand.
effect(mmap) fn lit_arg_check(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 99) in
  let o = zcq_emit1(b, o, 104) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 107) in
  o;

/// Write git status subcommand.
effect(mmap) fn lit_arg_status(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 115) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  o;

/// Write --porcelain flag.
effect(mmap) fn lit_arg_porc(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 45) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  o;

/// Write -z flag.
effect(mmap) fn lit_arg_dash_z(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 45) in
  let o = zcq_emit1(b, o, 122) in
  o;

/// Write git add subcommand.
effect(mmap) fn lit_arg_add(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 97) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 100) in
  o;

/// Write git commit subcommand.
effect(mmap) fn lit_arg_commit(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 99) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  o;

/// Write --only flag.
effect(mmap) fn lit_arg_only(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 45) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 121) in
  o;

/// Write -m flag.
effect(mmap) fn lit_arg_dash_m(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 45) in
  let o = zcq_emit1(b, o, 109) in
  o;

/// Write -- separator.
effect(mmap) fn lit_arg_ddash(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 45) in
  let o = zcq_emit1(b, o, 45) in
  o;

/// Write git rev-parse subcommand.
effect(mmap) fn lit_arg_revp(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 114) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 118) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 101) in
  o;

/// Write HEAD ref arg.
effect(mmap) fn lit_arg_head(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 72) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 65) in
  let o = zcq_emit1(b, o, 68) in
  o;

/// Write epoch commit message prefix.
effect(mmap) fn lit_msg_pref(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 122) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 104) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 32) in
  let o = zcq_emit1(b, o, 102) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 32) in
  o;

/// Write epoch commit message middle.
effect(mmap) fn lit_msg_mid(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 32) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 40) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 41) in
  let o = zcq_emit1(b, o, 32) in
  let o = zcq_emit1(b, o, 91) in
  o;

/// Write canonical passport jsonl path.
effect(mmap) fn lit_pp_rel(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 97) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 46) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 46) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 108) in
  o;

/// Write evolution/atlas- prefix.
effect(mmap) fn lit_atlas_pref(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 101) in
  let o = zcq_emit1(b, o, 118) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 45) in
  o;

/// Write JSON epoch_head key prefix.
effect(mmap) fn lit_f_ehead(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 104) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 104) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 34) in
  o;

/// Extract POSIX wait4 exit status code from raw status word.
effect(mmap) fn zcq_wexit(st:int) -> int =
  (st & 127) == 0 ? ((st >> 8) & 255) : (128 + (st & 127));

/// Read one chunk from capture pipe fd into arena[1190144 + cap_len].
effect(read, mmap) fn zcq_rd_loop_step(b:int, _i:int) -> int =
  let cur = buf_u64(b, 1322752) in
  let rfd = buf_u64(b, 1048584) in
  cur >= 131000 ? b :
  (let n = sys_read(rfd, b + 1190144 + cur, 131000 - cur) in
   n <= 0 ? b : zcq_put64(b, 1322752, cur + n));

/// Write /dev/null path into arena.
effect(mmap) fn lit_dev_null(b:int, off:int) -> int =
  let o = zcq_emit1(b, off, 47) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 118) in
  let o = zcq_emit1(b, o, 47) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 108) in
  let o = zcq_emit1(b, o, 108) in
  o;

/// Spawn executable via fork+execve+wait4 with optional chdir(repo) and stdout capture into arena[1190144].
effect(openat, proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group, chdir)
fn zcq_spawn_ex(b:int, bin_off:int, ap_off:int, cap:int, use_chdir:int) -> int =
  let _pr = cap != 0 ? sys_pipe2(b + 1048576, 0) : 0 in
  let rfd = cap != 0 ? (buf_u64(b, 1048576) & 4294967295) : (0 - 1) in
  let wfd = cap != 0 ? ((buf_u64(b, 1048576) >> 32) & 4294967295) : (0 - 1) in
  let pid = sys_fork() in
  pid < 0 ? 1 :
  (pid == 0 ?
    (let _cd = use_chdir != 0 ? sys_chdir(b + 2816) : 0 in
     let _d1 = cap != 0 ? sys_dup2(wfd, 1) :
       (let ne = lit_dev_null(b, 1321216 + 192) in
        let _nz = zcq_wr8(b, ne, 0) in
        let dfd = sys_openat(0 - 100, b + 1321216 + 192, 131073, 0) in
        dfd >= 0 ? (let _dd = sys_dup2(dfd, 1) in sys_close(dfd)) : 0) in
     let _c1 = cap != 0 ? sys_close(rfd) : 0 in
     let _c2 = cap != 0 ? sys_close(wfd) : 0 in
     let _ex = sys_execve(b + bin_off, b + ap_off, b + 1321472) in
     sys_exit(127)) :
    (let _cw = cap != 0 ? sys_close(wfd) : 0 in
     let _rd = cap != 0 ?
       (let _r0 = zcq_put64(b, 1322752, 0) in
        let _r1 = zcq_put64(b, 1048584, rfd) in
        let _rl = iterate(zcq_rd_loop_step, 128, b) in
        let cl = buf_u64(b, 1322752) in
        let _rz = zcq_wr8(b, 1190144 + cl, 0) in
        let _cr = sys_close(rfd) in cl) : 0 in
     let _zw = zcq_put64(b, 1048592, 0) in
     let _w = sys_wait4(pid, b + 1048592, 0, 0) in
     zcq_wexit(buf_u64(b, 1048592) & 4294967295)));

/// Initialize minimal POSIX envp array at arena[1321472] for child git and gs_atlas processes.
effect(mmap) fn zcq_env_init(b:int) -> int =
  let o0 = 1321728 in
  let e0 = lit_env_path(b, o0) in
  let _z0 = zcq_wr8(b, e0, 0) in
  let o1 = e0 + 1 in
  let e1 = lit_env_home(b, o1) in
  let _z1 = zcq_wr8(b, e1, 0) in
  let o2 = e1 + 1 in
  let e2 = lit_env_lock(b, o2) in
  let _z2 = zcq_wr8(b, e2, 0) in
  let o3 = e2 + 1 in
  let e3 = lit_env_pstd(b, o3) in
  let _z3 = zcq_wr8(b, e3, 0) in
  let _p0 = zcq_put64(b, 1321472, b + o0) in
  let _p1 = zcq_put64(b, 1321480, b + o1) in
  let _p2 = zcq_put64(b, 1321488, b + o2) in
  let _p3 = zcq_put64(b, 1321496, b + o3) in
  zcq_put64(b, 1321504, 0);

/// Reset argv builder indices before assembling a child execve argv array.
effect(mmap) fn zcq_argv_reset(b:int) -> int =
  let _i = zcq_put64(b, 1322776, 0) in
  zcq_put64(b, 1322784, 1124608);

/// Append one NUL-terminated argument copied from arena[src_off..src_off+slen] to argv.
effect(mmap) fn zcq_push_arg(b:int, src_off:int, slen:int) -> int =
  let idx = buf_u64(b, 1322776) in
  let po = buf_u64(b, 1322784) in
  (idx >= 1020 || po + slen + 2 >= 1190144) ? b :
  (let _c = zcq_cpy(b, b + src_off, po, slen) in
   let _z = zcq_wr8(b, po + slen, 0) in
   let _p = zcq_put64(b, 1116416 + idx * 8, b + po) in
   let _n = zcq_put64(b, 1322776, idx + 1) in
   let _q = zcq_put64(b, 1322784, po + slen + 1) in
   zcq_put64(b, 1116416 + (idx + 1) * 8, 0));

/// Append one accepted relative file path onto argv.
effect(mmap) fn zcq_push_acc_step(b:int, i:int) -> int =
  let ent = 376832 + i * 32 in
  let foff = buf_u64(b, ent) in
  let flen = buf_u64(b, ent + 8) in
  zcq_push_arg(b, foff, flen);

/// Append one extra passport/atlas relative file path onto argv.
effect(mmap) fn zcq_push_extra_step(b:int, i:int) -> int =
  let foff = 1048832 + i * 512 in
  let flen = buf_u64(b, 1114368 + i * 8) in
  zcq_push_arg(b, foff, flen);

/// Check whether relative path matches apps/pure-gs/gs.projects.jsonl or evolution/atlas-* prefix.
effect(mmap) fn zcq_is_pp_or_atlas(b:int, off:int, n:int) -> int =
  let pe = lit_pp_rel(b, 1321216) in
  let plen = pe - 1321216 in
  (n == plen && zcq_mem_eq(b, b + off, b + 1321216, plen) != 0) ? 1 :
  (let ae = lit_atlas_pref(b, 1321216) in
   let alen = ae - 1321216 in
   (n >= alen && zcq_mem_eq(b, b + off, b + 1321216, alen) != 0) ? 1 : 0);

/// Scan for NUL byte starting at off up to lim in arena.
effect(mmap) fn zcq_find_nul_step(b:int, i:int) -> int =
  let found = buf_u64(b, 1322800) in
  let base = buf_u64(b, 1322808) in
  let lim = buf_u64(b, 1322752) in
  found != 0 ? b :
  (let pos = base + i in
   (pos - 1190144) >= lim ? zcq_put64(b, 1322800, 1190144 + lim + 1) :
   (zcq_rd8(b, pos) == 0 ? zcq_put64(b, 1322800, pos + 1) : b));

/// Parse one NUL-terminated entry from git status --porcelain -z and collect passport/atlas paths.
effect(mmap) fn zcq_scan_porc_step(b:int, _i:int) -> int =
  let pos = buf_u64(b, 1322768) in
  let lim = buf_u64(b, 1322752) in
  pos >= lim ? b :
  (let _f0 = zcq_put64(b, 1322800, 0) in
   let _f1 = zcq_put64(b, 1322808, 1190144 + pos) in
   let _fi = iterate(zcq_find_nul_step, 600, b) in
   let hit = buf_u64(b, 1322800) in
   let eend = hit > 0 ? (hit - 1 - 1190144) : lim in
   let elen = eend > pos ? (eend - pos) : 0 in
   let _nx = zcq_put64(b, 1322768, eend + 1) in
   let sk = buf_u64(b, 1322792) in
   sk != 0 ? zcq_put64(b, 1322792, 0) :
   (elen < 4 ? b :
    (let c0 = zcq_rd8(b, 1190144 + pos) in
     let c1 = zcq_rd8(b, 1190144 + pos + 1) in
     let _sr = (c0 == 82 || c0 == 67 || c1 == 82 || c1 == 67) ? zcq_put64(b, 1322792, 1) : b in
     let poff = 1190144 + pos + 3 in
     let plen = elen - 3 in
     (zcq_is_pp_or_atlas(b, poff, plen) != 0 && plen < 500) ?
       (let ne = buf_u64(b, 1048768) in
        ne >= 120 ? b :
        (let _cp = zcq_cpy(b, b + poff, 1048832 + ne * 512, plen) in
         let _z = zcq_wr8(b, 1048832 + ne * 512 + plen, 0) in
         let _ln = zcq_put64(b, 1114368 + ne * 8, plen) in
         zcq_put64(b, 1048768, ne + 1))) : b)));

/// Run gs_atlas sync + check (unless --skip-atlas) and auto-stage passport/atlas paths.
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group, chdir)
fn zcq_flush_atlas_and_stage(b:int, skip_atlas:int) -> int =
  skip_atlas != 0 ? 0 :
  (let be = lit_bin_atlas(b, 1115392) in
   let _bz = zcq_wr8(b, be, 0) in
   let _ar0 = zcq_argv_reset(b) in
   let _a0 = zcq_push_arg(b, 1115392, be - 1115392) in
   let se = lit_arg_sync(b, 1321216) in
   let _a1 = zcq_push_arg(b, 1321216, se - 1321216) in
   let rc_sync = zcq_spawn_ex(b, 1115392, 1116416, 0, 1) in
   rc_sync != 0 ? 11 :
   (let _ar1 = zcq_argv_reset(b) in
    let _c0 = zcq_push_arg(b, 1115392, be - 1115392) in
    let ce = lit_arg_check(b, 1321216) in
    let _c1 = zcq_push_arg(b, 1321216, ce - 1321216) in
    let rc_chk = zcq_spawn_ex(b, 1115392, 1116416, 0, 1) in
    rc_chk != 0 ? 12 :
    (let ge = lit_bin_git(b, 1115392) in
     let _gz = zcq_wr8(b, ge, 0) in
     let _ar2 = zcq_argv_reset(b) in
     let _g0 = zcq_push_arg(b, 1115392, ge - 1115392) in
     let dc = lit_arg_dash_C(b, 1321216) in
     let _g1 = zcq_push_arg(b, 1321216, dc - 1321216) in
     let _g2 = zcq_push_arg(b, 2816, buf_u64(b, 1848)) in
     let st = lit_arg_status(b, 1321216) in
     let _g3 = zcq_push_arg(b, 1321216, st - 1321216) in
     let po = lit_arg_porc(b, 1321216) in
     let _g4 = zcq_push_arg(b, 1321216, po - 1321216) in
     let dz = lit_arg_dash_z(b, 1321216) in
     let _g5 = zcq_push_arg(b, 1321216, dz - 1321216) in
     let rc_st = zcq_spawn_ex(b, 1115392, 1116416, 1, 0) in
     rc_st != 0 ? 13 :
     (let _sp0 = zcq_put64(b, 1322768, 0) in
      let _sn0 = zcq_put64(b, 1322792, 0) in
      let _si = iterate(zcq_scan_porc_step, 512, b) in
      0))));

/// Run git add -- touched, git commit --only -m ... -- touched, and capture epoch_head.
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group, chdir)
fn zcq_flush_git_commit(b:int, nacc:int, ncom:int) -> int =
  let ge = lit_bin_git(b, 1115392) in
  let _gz = zcq_wr8(b, ge, 0) in
  let repo_l = buf_u64(b, 1848) in
  let ne = buf_u64(b, 1048768) in
  let _ar0 = zcq_argv_reset(b) in
  let _g0 = zcq_push_arg(b, 1115392, ge - 1115392) in
  let dc = lit_arg_dash_C(b, 1321216) in
  let _g1 = zcq_push_arg(b, 1321216, dc - 1321216) in
  let _g2 = zcq_push_arg(b, 2816, repo_l) in
  let ae = lit_arg_add(b, 1321216) in
  let _g3 = zcq_push_arg(b, 1321216, ae - 1321216) in
  let dd = lit_arg_ddash(b, 1321216) in
  let _g4 = zcq_push_arg(b, 1321216, dd - 1321216) in
  let _pa0 = iterate(zcq_push_acc_step, nacc, b) in
  let _pe0 = iterate(zcq_push_extra_step, ne, b) in
  let rc_add = zcq_spawn_ex(b, 1115392, 1116416, 0, 0) in
  rc_add != 0 ? 14 :
  (let mo = lit_msg_pref(b, 1321216) in
   let mo = zcq_fmt_uint(b, mo, ncom) in
   let mo = lit_msg_mid(b, mo) in
   let mo = zcq_cpy(b, b + 41024, mo, 12) in
   let mo = zcq_emit1(b, mo, 93) in
   let mlen = mo - 1321216 in
   let _ar1 = zcq_argv_reset(b) in
   let _c0 = zcq_push_arg(b, 1115392, ge - 1115392) in
   let dc2 = lit_arg_dash_C(b, 1321216 + 128) in
   let _c1 = zcq_push_arg(b, 1321216 + 128, dc2 - (1321216 + 128)) in
   let _c2 = zcq_push_arg(b, 2816, repo_l) in
   let cm = lit_arg_commit(b, 1321216 + 128) in
   let _c3 = zcq_push_arg(b, 1321216 + 128, cm - (1321216 + 128)) in
   let on = lit_arg_only(b, 1321216 + 128) in
   let _c4 = zcq_push_arg(b, 1321216 + 128, on - (1321216 + 128)) in
   let dm = lit_arg_dash_m(b, 1321216 + 128) in
   let _c5 = zcq_push_arg(b, 1321216 + 128, dm - (1321216 + 128)) in
   let _c6 = zcq_push_arg(b, 1321216, mlen) in
   let dd2 = lit_arg_ddash(b, 1321216 + 128) in
   let _c7 = zcq_push_arg(b, 1321216 + 128, dd2 - (1321216 + 128)) in
   let _pa1 = iterate(zcq_push_acc_step, nacc, b) in
   let _pe1 = iterate(zcq_push_extra_step, ne, b) in
   let rc_com = zcq_spawn_ex(b, 1115392, 1116416, 0, 0) in
   rc_com != 0 ? 15 :
   (let _ar2 = zcq_argv_reset(b) in
    let _r0 = zcq_push_arg(b, 1115392, ge - 1115392) in
    let dc3 = lit_arg_dash_C(b, 1321216) in
    let _r1 = zcq_push_arg(b, 1321216, dc3 - 1321216) in
    let _r2 = zcq_push_arg(b, 2816, repo_l) in
    let rp = lit_arg_revp(b, 1321216) in
    let _r3 = zcq_push_arg(b, 1321216, rp - 1321216) in
    let hd = lit_arg_head(b, 1321216) in
    let _r4 = zcq_push_arg(b, 1321216, hd - 1321216) in
    let rc_rev = zcq_spawn_ex(b, 1115392, 1116416, 1, 0) in
    rc_rev != 0 ? 16 :
    (let cl = buf_u64(b, 1322752) in
     let hl = (cl > 0 && (zcq_rd8(b, 1190144 + cl - 1) == 10 || zcq_rd8(b, 1190144 + cl - 1) == 13)) ? (cl - 1) : cl in
     let hl2 = (hl > 0 && (zcq_rd8(b, 1190144 + hl - 1) == 10 || zcq_rd8(b, 1190144 + hl - 1) == 13)) ? (hl - 1) : hl in
     let hfin = hl2 > 60 ? 60 : hl2 in
     let _hc = zcq_cpy(b, b + 1190144, 1048624, hfin) in
     let _hl = zcq_put64(b, 1048616, hfin) in
     0)));

/// Compare one byte of two pending shard filenames in scratch slots.
effect(mmap) fn zcq_name_cmp_step(b:int, k:int) -> int =
  buf_u64(b, 8248) != 0 ? b :
  (let la = buf_u64(b, 8232) in
   let lb = buf_u64(b, 8240) in
   (k >= la || k >= lb) ?
     (let _d = zcq_put64(b, 8248, 1) in
      zcq_put64(b, 8208, la < lb ? 1 : (la > lb ? 2 : 0))) :
   (let ca = zcq_rd8(b, buf_u64(b, 8216) + k) in
    let cb = zcq_rd8(b, buf_u64(b, 8224) + k) in
    ca == cb ? b :
      (let _d = zcq_put64(b, 8248, 1) in
       zcq_put64(b, 8208, ca < cb ? 1 : 2))));

/// Swap two collected pending shard filenames and lengths in arena.
effect(mmap) fn zcq_name_swap(b:int, i:int, j:int) -> int =
  let oa = 507904 + i * 256 in
  let ob = 507904 + j * 256 in
  let la = buf_u64(b, 524288 + i * 8) in
  let lb = buf_u64(b, 524288 + j * 8) in
  let _0 = zcq_cpy(b, b + oa, 8256, la) in
  let _1 = zcq_cpy(b, b + ob, oa, lb) in
  let _2 = zcq_cpy(b, b + 8256, ob, la) in
  let _3 = buf_set_u64(b, 524288 + i * 8, lb) in
  let _4 = buf_set_u64(b, 524288 + j * 8, la) in
  b;

/// Inner pass of lexicographical bubble sort on collected shard names.
effect(mmap) fn zcq_sort_inner(b:int, j:int) -> int =
  let n = buf_u64(b, 507896) in
  (j + 1 >= n) ? b :
  (let oa = 507904 + j * 256 in
   let ob = 507904 + (j + 1) * 256 in
   let la = buf_u64(b, 524288 + j * 8) in
   let lb = buf_u64(b, 524288 + (j + 1) * 8) in
   let _0 = zcq_put64(b, 8216, oa) in
   let _1 = zcq_put64(b, 8224, ob) in
   let _2 = zcq_put64(b, 8232, la) in
   let _3 = zcq_put64(b, 8240, lb) in
   let _4 = zcq_put64(b, 8208, 0) in
   let _5 = zcq_put64(b, 8248, 0) in
   let maxl = (la > lb ? la : lb) + 1 in
   let _c = iterate(zcq_name_cmp_step, maxl, b) in
   buf_u64(b, 8208) == 2 ? zcq_name_swap(b, j, j + 1) : b);

/// Outer pass of lexicographical bubble sort on collected shard names.
effect(mmap) fn zcq_sort_outer(b:int, _i:int) -> int =
  let n = buf_u64(b, 507896) in
  n > 1 ? iterate(zcq_sort_inner, n - 1, b) : b;

/// Execute flush subcommand (flock + atomic write + overlap + SHA-256 OCC).
effect(openat, getdents64, read, write, fsync, rename, mkdirat, fstat, clock_gettime, nanosleep, close, mmap, proc, pipe2, fork, dup2, execve, wait4, exit_group, chdir)
fn zcq_cmd_flush(b:int) -> int =
  let t0 = zcq_now_ns(b, 1) in
  let _0 = zcq_put64(b, 1832, 0) in
  let _1 = zcq_put64(b, 1848, 0) in
  let _2 = zcq_put64(b, 1856, 600) in
  let _3 = zcq_put64(b, 1864, 0) in
  let _4 = zcq_put64(b, 1872, 0) in
  let _5 = zcq_put64(b, 1896, 0) in
  let _6 = zcq_put64(b, 1904, 2) in
  let _sa0 = zcq_put64(b, 1880, 0) in
  let _eh0 = zcq_put64(b, 1048616, 0) in
  let _ne0 = zcq_put64(b, 1048768, 0) in
  let _it = iterate(zcq_parse_flush_step, 32, b) in
  let sp_l = buf_u64(b, 1832) in
  let repo_l = buf_u64(b, 1848) in
  let lock_l = buf_u64(b, 1872) in
  let lto = buf_u64(b, 1856) in
  let dry = buf_u64(b, 1864) in
  (buf_u64(b, 1896) != 0 || sp_l == 0 || repo_l == 0 || lock_l == 0 || lto < 0) ? 2 :
  (let _es = zcq_ensure_spool(b, 2048, sp_l) in
   let _lz = zcq_wr8(b, 3328 + lock_l, 0) in
   let lfd = sys_openat(0 - 100, b + 3328, 131138, 384) in
   lfd < 0 ? 1 :
   (let lw0 = zcq_now_ns(b, 1) in
    let got = zcq_acquire_flock(b, lfd, lto) in
    let tl = zcq_now_ns(b, 1) in
    let wait_ms = (tl - lw0) / 1000000 in
    got == 0 ? (let _c = sys_close(lfd) in 1) :
    (let _c0 = zcq_put64(b, 376768, 0) in
     let _c1 = zcq_put64(b, 376776, 0) in
     let _c2 = zcq_put64(b, 376784, 0) in
     let _c3 = zcq_put64(b, 376792, 0) in
     let _c4 = zcq_put64(b, 376800, 0) in
     let _c5 = zcq_put64(b, 507896, 0) in
     let _p0 = zcq_mk_sub(b, 2048, sp_l, 41280, 0) in
     let dfd = sys_openat(0 - 100, b + 41280, 196608, 0) in
     let _sc = dfd < 0 ? b :
       (let _d0 = zcq_put64(b, 1800, dfd) in
        let _d1 = zcq_put64(b, 1808, 0) in
        let _di = iterate(zcq_collect_chunk, 64, b) in
        let _dc = sys_close(dfd) in b) in
     let nfiles = buf_u64(b, 507896) in
     let _so = nfiles > 1 ? iterate(zcq_sort_outer, nfiles, b) : b in
     let _fi = iterate(zcq_flush_one, nfiles, b) in
     let nacc = buf_u64(b, 376800) in
     let ncom = buf_u64(b, 376768) in
     let nrov = buf_u64(b, 376776) in
     let nrocc = buf_u64(b, 376784) in
     let nrbad = buf_u64(b, 376792) in
     let _dg = zcq_sha256_hex(b, 540672, nacc > 0 ? 64 : 0, 41024) in
     let _ei = zcq_env_init(b) in
     let sa_flag = buf_u64(b, 1880) in
     let rc_pipe = (ncom > 0 && dry == 0) ?
       (let r1 = zcq_flush_atlas_and_stage(b, sa_flag) in
        r1 != 0 ? r1 : zcq_flush_git_commit(b, nacc, ncom)) : 0 in
     let hold_ms = (zcq_now_ns(b, 1) - tl) / 1000000 in
     let tot_ms = (zcq_now_ns(b, 1) - t0) / 1000000 in
     let _ul = sys_flock(lfd, 8) in
     let _cl = sys_close(lfd) in
     let o = nacc == 0 ? lit_empty(b, 4096) :
             (dry != 0 ? (let oo = lit_dry(b, 4096) in let oo = zcq_fmt_uint(b, oo, nacc) in lit_f_ro(b, oo)) :
              (let oo = lit_committed(b, 4096) in let oo = zcq_fmt_uint(b, oo, ncom) in lit_f_ro(b, oo))) in
     let o = zcq_fmt_uint(b, o, nrov) in
     let o = lit_f_rocc(b, o) in
     let o = zcq_fmt_uint(b, o, nrocc) in
     let o = lit_f_rbad(b, o) in
     let o = zcq_fmt_uint(b, o, nrbad) in
     let o = lit_f_dig(b, o) in
     let o = zcq_cpy(b, b + 41024, o, 16) in
     let o = zcq_emit1(b, o, 34) in
     let o = lit_f_lwait_n(b, o) in
     let o = zcq_fmt_uint(b, o, wait_ms) in
     let o = lit_f_lhold(b, o) in
     let o = zcq_fmt_uint(b, o, hold_ms) in
     let o = lit_f_tot(b, o) in
     let o = zcq_fmt_uint(b, o, tot_ms) in
     let ehlen = buf_u64(b, 1048616) in
     let o = ehlen > 0 ?
       (let oe = lit_f_ehead(b, o) in
        let oe = zcq_cpy(b, b + 1048624, oe, ehlen) in
        zcq_emit1(b, oe, 34)) : o in
     let o = zcq_emit1(b, o, 125) in
     let o = zcq_emit1(b, o, 10) in
     let _w = sys_write(1, b + 4096, o - 4096) in
     rc_pipe)));

/// Self-test verifying ranges_overlap, is_safe_rel, and FIPS 180-4 SHA-256("abc").
effect(write, mmap) fn zcq_selftest(b:int) -> int =
  let t1 = zcq_ranges_overlap(0, 0, 10, 20) == 1 ? 1 : 0 in
  let t2 = zcq_ranges_overlap(1, 5, 5, 10) == 0 ? 1 : 0 in
  let t3 = zcq_ranges_overlap(1, 6, 5, 10) == 1 ? 1 : 0 in
  let t4 = zcq_ranges_overlap(10, 20, 1, 5) == 0 ? 1 : 0 in
  let o1 = zcq_emit1(b, 4096, 97) in
  let o1 = zcq_emit1(b, o1, 47) in
  let o1 = zcq_emit1(b, o1, 98) in
  let t5 = zcq_is_safe_rel(b, b + 4096, 3) == 1 ? 1 : 0 in
  let o2 = zcq_emit1(b, 4096, 46) in
  let o2 = zcq_emit1(b, o2, 46) in
  let o2 = zcq_emit1(b, o2, 47) in
  let o2 = zcq_emit1(b, o2, 97) in
  let t6 = zcq_is_safe_rel(b, b + 4096, 4) == 0 ? 1 : 0 in
  let _al = lit_abc(b, 4096) in
  let _sh = zcq_sha256_hex(b, 4096, 3, 41024) in
  let _el = lit_abc_sha(b, 41088) in
  let t7 = zcq_mem_eq(b, b + 41024, b + 41088, 64) == 1 ? 1 : 0 in
  (t1 + t2 + t3 + t4 + t5 + t6 + t7) == 7 ?
    (let eo = lit_st_pass(b, 4096) in
     let _w = sys_write(1, b + 4096, eo - 4096) in 0) : 1;

/// Write short usage message to stdout.
effect(write, mmap) fn zcq_emit_help(b:int) -> int =
  let eo = lit_help(b, 4096) in
  let _w = sys_write(1, b + 4096, eo - 4096) in
  0;

/// Program entry point dispatching status, submit, flush, --selftest, and --help.
effect(openat, getdents64, read, write, fsync, rename, mkdirat, fstat, clock_gettime, nanosleep, proc, close, mmap, exit_group, pipe2, fork, dup2, execve, wait4, chdir)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(4194304) in
  let argc = cli_argc() in
  argc < 2 ? 2 :
  (let a1 = cli_argv_ptr(1) in
   let l1 = zcq_cstr_len(b, a1, 64) in
   is_selftest(a1, l1) != 0 ? zcq_selftest(b) :
   (is_help(a1, l1) != 0 ? zcq_emit_help(b) :
   (is_submit(a1, l1) != 0 ? zcq_cmd_submit(b) :
   (is_flush(a1, l1) != 0 ? zcq_cmd_flush(b) :
   (is_status(a1, l1) != 0 && argc >= 4 ?
     (let a2 = cli_argv_ptr(2) in
      let l2 = zcq_cstr_len(b, a2, 64) in
      is_fl_spool(a2, l2) != 0 ?
        (let a3 = cli_argv_ptr(3) in
         let l3 = zcq_cstr_len(b, a3, 1024) in
         zcq_cmd_status(b, a3, l3)) : 2) : 2)))));
