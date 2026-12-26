// Pure-GS Unit 5: gs_driver_semantic_graph_cli.gs
// Ports runtime/gs_driver_p3.c:3531-3987 (Unified Semantic Symbol Graph Agent Loop
// & Cached Zero-Libc Build/Run/Test: query/patch/dedup/build/run/test).
// Zero libc, deterministic ELF64, ZERO new .c files.

// ---- Arena accessors (8 MiB via sys_mmap_rw) ----
fn o_stat(m:int) -> int = m + 0;
fn o_ts(m:int) -> int = m + 160;
fn o_wst(m:int) -> int = m + 192;
fn o_dig(m:int) -> int = m + 224;
fn o_dig2(m:int) -> int = m + 288;
fn o_key16(m:int) -> int = m + 352;
fn o_sregs(m:int) -> int = m + 416;
fn o_argv(m:int) -> int = m + 4096;
fn o_root(m:int) -> int = m + 6144;
fn o_self(m:int) -> int = m + 7168;
fn o_qbin(m:int) -> int = m + 8192;
fn o_dbin(m:int) -> int = m + 9216;
fn o_pbin(m:int) -> int = m + 10240;
fn o_drv(m:int) -> int = m + 11264;
fn o_idx(m:int) -> int = m + 12288;
fn o_cpath(m:int) -> int = m + 13312;
fn o_tpath(m:int) -> int = m + 14336;
fn o_tout(m:int) -> int = m + 15360;
fn o_sk(m:int) -> int = m + 16384;
fn o_sh(m:int) -> int = m + 16640;
fn o_sw(m:int) -> int = m + 16672;
fn o_sb(m:int) -> int = m + 16928;
fn o_kbuf(m:int) -> int = m + 32768;
fn o_out(m:int) -> int = m + 98304;
fn o_lit(m:int) -> int = m + 163840;
fn o_lit2(m:int) -> int = m + 229376;
fn o_fbuf(m:int) -> int = m + 294912;
fn max_file_bytes() -> int = 4194304;

// ---- Low-level byte/word helpers ----
effect(mmap)
fn rd_u16_le(b:int, o:int) -> int =
  buf_byte(b, o) + (buf_byte(b, o + 1) * 256);

effect(mmap)
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) +
  (buf_byte(b, o + 1) * 256) +
  (buf_byte(b, o + 2) * 65536) +
  (buf_byte(b, o + 3) * 16777216);

effect(mmap)
fn rd_u32_be(b:int, o:int) -> int =
  (buf_byte(b, o) * 16777216) +
  (buf_byte(b, o + 1) * 65536) +
  (buf_byte(b, o + 2) * 256) +
  buf_byte(b, o + 3);

effect(mmap)
fn wr_u32_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn wr_u32_be(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, (v >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, v & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn rd_u64_le(b:int, o:int) -> int =
  rd_u32_le(b, o) + (rd_u32_le(b, o + 4) * 4294967296);

effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = wr_u32_le(b, o, v & 4294967295) in
  let _1 = wr_u32_le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

effect(mmap)
fn zero_step(i:int, _k:int, b:int, n:int) -> int =
  i >= n ? i :
  (let _s = buf_set_byte(b, i, 0) in i + 1 + (_s & 0));

effect(mmap)
fn zero_mem(b:int, n:int) -> int =
  n <= 0 ? 0 : iterate(zero_step, n, 0, b, n);

effect(mmap)
fn copy_step(i:int, _k:int, dst:int, src:int, n:int) -> int =
  i >= n ? i :
  (let _s = buf_set_byte(dst, i, buf_byte(src, i)) in i + 1 + (_s & 0));

effect(mmap)
fn copy_mem(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(copy_step, n, 0, dst, src, n);

// ---- C-string helpers ----
effect(mmap)
fn cstr_len_step(st:int, _k:int, s:int) -> int =
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  let i = st & 4294967295 in
  buf_byte(s, i) == 0 ? (i | (1 << 32)) : (i + 1);

effect(mmap)
fn cstr_len(s:int) -> int =
  s == 0 ? 0 : (iterate(cstr_len_step, 4096, 0, s) & 4294967295);

effect(mmap)
fn cstr_eq_step(st:int, _k:int, a:int, b:int) -> int =
  // st: i (0..31) | state (32..33: 0=cont, 1=eq, 2=neq)
  let s = (st >> 32) & 3 in
  s != 0 ? st :
  let i = st & 4294967295 in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (i | (2 << 32)) :
  ca == 0 ? (i | (1 << 32)) :
  (i + 1);

effect(mmap)
fn cstr_eq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  ((iterate(cstr_eq_step, 4096, 0, a, b) >> 32) & 3) == 1 ? 1 : 0;

effect(mmap)
fn cstr_copy_step(st:int, _k:int, dst:int, src:int, cap:int) -> int =
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  let i = st & 4294967295 in
  (i + 1) >= cap ? (let _z = buf_set_byte(dst, i, 0) in (i | (1 << 32)) + (_z & 0)) :
  let c = buf_byte(src, i) in
  c == 0 ? (let _z = buf_set_byte(dst, i, 0) in (i | (1 << 32)) + (_z & 0)) :
  (let _s = buf_set_byte(dst, i, c) in (i + 1) + (_s & 0));

effect(mmap)
fn cstr_copy(dst:int, cap:int, src:int) -> int =
  cap <= 0 ? 0 : (iterate(cstr_copy_step, cap, 0, dst, src, cap) & 4294967295);

effect(mmap)
fn buf_append_bytes(dst:int, pos:int, src:int, n:int) -> int =
  let _c = copy_mem(dst + pos, src, n) in
  pos + n + (_c & 0);

effect(mmap)
fn buf_append_cstr(dst:int, pos:int, src:int) -> int =
  let n = cstr_len(src) in
  buf_append_bytes(dst, pos, src, n);

effect(mmap)
fn buf_append_byte(dst:int, pos:int, c:int) -> int =
  let _s = buf_set_byte(dst, pos, c & 255) in
  pos + 1 + (_s & 0);

effect(mmap)
fn dec_rev_step(v:int, k:int, dst:int, pos:int) -> int =
  v == 0 ? 0 :
  (let q = v / 10 in
   let r = v - (q * 10) in
   let _s = buf_set_byte(dst, pos + k, 48 + r) in
   let _z = q == 0 ? buf_set_byte(dst, pos + k + 1, 0) : 0 in
   q + ((_s + _z) & 0));

effect(mmap)
fn dec_len_step(acc:int, k:int, dst:int, pos:int) -> int =
  (acc >> 32) != 0 ? acc :
  buf_byte(dst, pos + k) == 0 ? (k | (1 << 32)) :
  (k + 1);

effect(mmap)
fn dec_digits_rev(dst:int, pos:int, v:int) -> int =
  let _0 = buf_set_byte(dst, pos, 0) in
  let _1 = iterate(dec_rev_step, 24, v + (_0 & 0), dst, pos) in
  let st = iterate(dec_len_step, 24, 0 + (_1 & 0), dst, pos) in
  pos + (st & 4294967295);

effect(mmap)
fn reverse_slice_step(st:int, _k:int, dst:int) -> int =
  let l = st & 4294967295 in
  let r = (st >> 32) & 4294967295 in
  l >= r ? st :
  let a = buf_byte(dst, l) in
  let b = buf_byte(dst, r) in
  let _1 = buf_set_byte(dst, l, b) in
  let _2 = buf_set_byte(dst, r, a) in
  ((l + 1) | ((r - 1) << 32)) + ((_1 + _2) & 0);

effect(mmap)
fn buf_append_i64(dst:int, pos:int, v:int) -> int =
  v == 0 ? buf_append_byte(dst, pos, 48) :
  v < 0 ?
    (let p1 = buf_append_byte(dst, pos, 45) in
     let e = dec_digits_rev(dst, p1, 0 - v) in
     let _r = iterate(reverse_slice_step, 32, p1 | ((e - 1) << 32), dst) in
     e + (_r & 0)) :
  (let e = dec_digits_rev(dst, pos, v) in
   let _r = iterate(reverse_slice_step, 32, pos | ((e - 1) << 32), dst) in
   e + (_r & 0));

effect(write)
fn write_all_step(st:int, _k:int, fd:int, ptr:int, len:int) -> int =
  let err = (st >> 32) & 1 in
  err != 0 ? st :
  let off = st & 4294967295 in
  off >= len ? st :
  let w = sys_write(fd, ptr + off, len - off) in
  w <= 0 ? (off | (1 << 32)) : (off + w);

effect(write)
fn write_all(fd:int, ptr:int, len:int) -> int =
  len <= 0 ? 0 :
  let st = iterate(write_all_step, 4096, 0, fd, ptr, len) in
  ((st >> 32) & 1) != 0 ? -1 : 0;

// ---- Path helpers ----
effect(mmap)
fn join_path(dst:int, cap:int, dir:int, rel:int) -> int =
  let dl = cstr_len(dir) in
  let rl = cstr_len(rel) in
  (dl == 0 || rl == 0 || (dl + rl + 2) >= cap) ?
    (let _z = buf_set_byte(dst, 0, 0) in 0 + (_z & 0)) :
  let p1 = buf_append_bytes(dst, 0, dir, dl) in
  let p2 = buf_byte(dir, dl - 1) == 47 ? p1 : buf_append_byte(dst, p1, 47) in
  let p3 = buf_append_bytes(dst, p2, rel, rl) in
  let _z = buf_set_byte(dst, p3, 0) in
  p3 + (_z & 0);

effect(mmap)
fn last_slash_step(st:int, _k:int, s:int) -> int =
  // st: i (0..15) | last+1 (16..31) | done (32)
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  let i = st & 65535 in
  let lp = (st >> 16) & 65535 in
  let c = buf_byte(s, i) in
  c == 0 ? (i | (lp << 16) | (1 << 32)) :
  let nlp = c == 47 ? (i + 1) : lp in
  (i + 1) | (nlp << 16);

effect(mmap)
fn dirname_inplace(s:int) -> int =
  let st = iterate(last_slash_step, 1024, 0, s) in
  let lp = (st >> 16) & 65535 in
  lp == 0 ? (let _z = buf_set_byte(s, 0, 0) in 0 + (_z & 0)) :
  lp == 1 ? (let _z = buf_set_byte(s, 1, 0) in 1 + (_z & 0)) :
  (let _z = buf_set_byte(s, lp - 1, 0) in (lp - 1) + (_z & 0));

// ---- Pure-GS SHA-256 ----
fn rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

effect(mmap)
fn sha_init_k(k:int) -> int =
  let _k0 = (wr_u32_le(k, 0, 1116352408) + wr_u32_le(k, 4, 1899447441) + wr_u32_le(k, 8, 3049323471) + wr_u32_le(k, 12, 3921009573)) & 0 in
  let _k1 = (wr_u32_le(k, 16, 961987163) + wr_u32_le(k, 20, 1508970993) + wr_u32_le(k, 24, 2453635748) + wr_u32_le(k, 28, 2870763221)) & 0 in
  let _k2 = (wr_u32_le(k, 32, 3624381080) + wr_u32_le(k, 36, 310598401) + wr_u32_le(k, 40, 607225278) + wr_u32_le(k, 44, 1426881987)) & 0 in
  let _k3 = (wr_u32_le(k, 48, 1925078388) + wr_u32_le(k, 52, 2162078206) + wr_u32_le(k, 56, 2614888103) + wr_u32_le(k, 60, 3248222580)) & 0 in
  let _k4 = (wr_u32_le(k, 64, 3835390401) + wr_u32_le(k, 68, 4022224774) + wr_u32_le(k, 72, 264347078) + wr_u32_le(k, 76, 604807628)) & 0 in
  let _k5 = (wr_u32_le(k, 80, 770255983) + wr_u32_le(k, 84, 1249150122) + wr_u32_le(k, 88, 1555081692) + wr_u32_le(k, 92, 1996064986)) & 0 in
  let _k6 = (wr_u32_le(k, 96, 2554220882) + wr_u32_le(k, 100, 2821834349) + wr_u32_le(k, 104, 2952996808) + wr_u32_le(k, 108, 3210313671)) & 0 in
  let _k7 = (wr_u32_le(k, 112, 3336571891) + wr_u32_le(k, 116, 3584528711) + wr_u32_le(k, 120, 113926993) + wr_u32_le(k, 124, 338241895)) & 0 in
  let _k8 = (wr_u32_le(k, 128, 666307205) + wr_u32_le(k, 132, 773529912) + wr_u32_le(k, 136, 1294757372) + wr_u32_le(k, 140, 1396182291)) & 0 in
  let _k9 = (wr_u32_le(k, 144, 1695183700) + wr_u32_le(k, 148, 1986661051) + wr_u32_le(k, 152, 2177026350) + wr_u32_le(k, 156, 2456956037)) & 0 in
  let _k10 = (wr_u32_le(k, 160, 2730485921) + wr_u32_le(k, 164, 2820302411) + wr_u32_le(k, 168, 3259730800) + wr_u32_le(k, 172, 3345764771)) & 0 in
  let _k11 = (wr_u32_le(k, 176, 3516065817) + wr_u32_le(k, 180, 3600352804) + wr_u32_le(k, 184, 4094571909) + wr_u32_le(k, 188, 275423344)) & 0 in
  let _k12 = (wr_u32_le(k, 192, 430227734) + wr_u32_le(k, 196, 506948616) + wr_u32_le(k, 200, 659060556) + wr_u32_le(k, 204, 883997877)) & 0 in
  let _k13 = (wr_u32_le(k, 208, 958139571) + wr_u32_le(k, 212, 1322822218) + wr_u32_le(k, 216, 1537002063) + wr_u32_le(k, 220, 1747873779)) & 0 in
  let _k14 = (wr_u32_le(k, 224, 1955562222) + wr_u32_le(k, 228, 2024104815) + wr_u32_le(k, 232, 2227730452) + wr_u32_le(k, 236, 2361852424)) & 0 in
  let _k15 = (wr_u32_le(k, 240, 2428436474) + wr_u32_le(k, 244, 2756734187) + wr_u32_le(k, 248, 3204031479) + wr_u32_le(k, 252, 3329325298)) & 0 in
  0 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn sha_init_h(h:int) -> int =
  let _0 = wr_u32_le(h, 0, 1779033703) in
  let _1 = wr_u32_le(h, 4, 3144134277) in
  let _2 = wr_u32_le(h, 8, 1013904242) in
  let _3 = wr_u32_le(h, 12, 2773480762) in
  let _4 = wr_u32_le(h, 16, 1359893119) in
  let _5 = wr_u32_le(h, 20, 2600822924) in
  let _6 = wr_u32_le(h, 24, 528734635) in
  let _7 = wr_u32_le(h, 28, 1541459225) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap)
fn sha_load_w_step(i:int, _k:int, w:int, blk:int) -> int =
  let _s = wr_u32_le(w, i * 4, rd_u32_be(blk, i * 4)) in
  i + 1 + (_s & 0);

effect(mmap)
fn sha_expand_w_step(i:int, _k:int, w:int) -> int =
  let w15 = rd_u32_le(w, (i - 15) * 4) in
  let w2 = rd_u32_le(w, (i - 2) * 4) in
  let w16 = rd_u32_le(w, (i - 16) * 4) in
  let w7 = rd_u32_le(w, (i - 7) * 4) in
  let s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let val = (w16 + s0 + w7 + s1) & 4294967295 in
  let _s = wr_u32_le(w, i * 4, val) in
  i + 1 + (_s & 0);

effect(mmap)
fn sha_round_step(i:int, _k:int, ktab:int, w:int, rg:int) -> int =
  let a = rd_u32_le(rg, 0) in
  let b = rd_u32_le(rg, 4) in
  let c = rd_u32_le(rg, 8) in
  let d = rd_u32_le(rg, 12) in
  let e = rd_u32_le(rg, 16) in
  let f = rd_u32_le(rg, 20) in
  let g = rd_u32_le(rg, 24) in
  let h = rd_u32_le(rg, 28) in
  let S1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + rd_u32_le(ktab, i * 4) + rd_u32_le(w, i * 4)) & 4294967295 in
  let S0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) & 4294967295 in
  let maj = ((a & b) ^ (a & c) ^ (b & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let _0 = wr_u32_le(rg, 0, (t1 + t2) & 4294967295) in
  let _1 = wr_u32_le(rg, 4, a) in
  let _2 = wr_u32_le(rg, 8, b) in
  let _3 = wr_u32_le(rg, 12, c) in
  let _4 = wr_u32_le(rg, 16, (d + t1) & 4294967295) in
  let _5 = wr_u32_le(rg, 20, e) in
  let _6 = wr_u32_le(rg, 24, f) in
  let _7 = wr_u32_le(rg, 28, g) in
  i + 1 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn sha_add_h_step(i:int, _k:int, hs:int, rg:int) -> int =
  let _s = wr_u32_le(hs, i * 4, (rd_u32_le(hs, i * 4) + rd_u32_le(rg, i * 4)) & 4294967295) in
  i + 1 + (_s & 0);

effect(mmap)
fn sha_compress(m:int, blk:int) -> int =
  let hs = o_sh(m) in
  let rg = o_sregs(m) in
  let w = o_sw(m) in
  let _l = iterate(sha_load_w_step, 16, 0, w, blk) in
  let _e = iterate(sha_expand_w_step, 48, 16 + (_l & 0), w) in
  let _c = copy_mem(rg, hs, 32 + (_e & 0)) in
  let _r = iterate(sha_round_step, 64, 0 + (_c & 0), o_sk(m), w, rg) in
  let _a = iterate(sha_add_h_step, 8, 0 + (_r & 0), hs, rg) in
  0 + (_a & 0);

effect(mmap)
fn sha_blocks_step(off:int, _k:int, m:int, data:int, len:int) -> int =
  (off + 64) > len ? off :
  (let _c = sha_compress(m, data + off) in off + 64 + (_c & 0));

effect(mmap)
fn sha_store_step(i:int, _k:int, hs:int, out:int) -> int =
  let _w = wr_u32_be(out, i * 4, rd_u32_le(hs, i * 4)) in
  i + 1 + (_w & 0);

effect(mmap)
fn gs_sha256(m:int, data:int, len:int, out:int) -> int =
  let _h = sha_init_h(o_sh(m)) in
  let nblk = len / 64 in
  let off = nblk > 0 ? iterate(sha_blocks_step, nblk, 0 + (_h & 0), m, data, len) : (0 + (_h & 0)) in
  let rem = len - off in
  let blk = o_sb(m) in
  let _z0 = zero_mem(blk, 64) in
  let _cp = copy_mem(blk + (_z0 & 0), data + off, rem) in
  let _80 = buf_set_byte(blk, rem, 128 + (_cp & 0)) in
  let _c1 = rem >= 56 ?
    (let _x = sha_compress(m, blk + (_80 & 0)) in zero_mem(blk + (_x & 0), 64)) :
    (0 + (_80 & 0)) in
  let bits = len * 8 in
  let _l0 = wr_u32_be(blk + (_c1 & 0), 56, (bits >> 32) & 4294967295) in
  let _l1 = wr_u32_be(blk + (_l0 & 0), 60, bits & 4294967295) in
  let _cf = sha_compress(m, blk + (_l1 & 0)) in
  let _sd = iterate(sha_store_step, 8, 0 + (_cf & 0), o_sh(m), out) in
  0 + (_sd & 0);

effect(mmap)
fn hex_step(i:int, _k:int, src:int, dst:int, ht:int) -> int =
  let b = buf_byte(src, i) in
  let _1 = buf_set_byte(dst, i * 2, buf_byte(ht, (b >> 4) & 15)) in
  let _2 = buf_set_byte(dst, (i * 2) + 1, buf_byte(ht, b & 15)) in
  i + 1 + ((_1 + _2) & 0);

effect(mmap)
fn hex_encode(m:int, src:int, n:int, dst:int) -> int =
  let ht = o_lit2(m) in
  let _t = lit_hex(ht) in
  let _h = n > 0 ? iterate(hex_step, n, 0 + (_t & 0), src, dst, ht) : (0 + (_t & 0)) in
  let _z = buf_set_byte(dst, n * 2, 0 + (_h & 0)) in
  (n * 2) + (_z & 0);

// ---- Literals ----
effect(mmap)
fn lit_cmd_query(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 113) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_qflag(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 113) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 121) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_patch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 112) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_pflag(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 104) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_dedup(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_dflag(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 112) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_build(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_run(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 0)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_cmd_test(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_ver(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_vshort(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 86) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_cmd_help(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_hshort(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_flag_out(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_flag_compile(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 109) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_strict(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  8 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_index(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 120) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_arg_gspatch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 45) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  8 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_proc_self_exe(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 112) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 47) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 47) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 120) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_env_qbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 81)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 85) + buf_set_byte(b, 5, 69) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 89)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 78)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_env_dbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 68)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 68) + buf_set_byte(b, 6, 85) + buf_set_byte(b, 7, 80)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 78)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_env_pbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 80)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 65) + buf_set_byte(b, 5, 84) + buf_set_byte(b, 6, 67) + buf_set_byte(b, 7, 72)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 78)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_env_drvbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 68)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 86) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 66) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 78) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_env_repo(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 82)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 80) + buf_set_byte(b, 6, 79) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 79) + buf_set_byte(b, 11, 84)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_rel_qbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 47) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 121) + buf_set_byte(b, 25, 109) + buf_set_byte(b, 26, 98) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 108) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 116)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 111) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 47)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 95) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 121) + buf_set_byte(b, 41, 109) + buf_set_byte(b, 42, 98) + buf_set_byte(b, 43, 111)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 95) + buf_set_byte(b, 46, 113) + buf_set_byte(b, 47, 117)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 121) + buf_set_byte(b, 51, 95)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 99) + buf_set_byte(b, 53, 111) + buf_set_byte(b, 54, 114) + buf_set_byte(b, 55, 101)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 46) + buf_set_byte(b, 57, 101) + buf_set_byte(b, 58, 108) + buf_set_byte(b, 59, 102)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 0)) & 0 in
  60 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_rel_pbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 47) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 121) + buf_set_byte(b, 25, 109) + buf_set_byte(b, 26, 98) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 108) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 116)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 111) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 47)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 95) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 121) + buf_set_byte(b, 41, 109) + buf_set_byte(b, 42, 98) + buf_set_byte(b, 43, 111)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 95) + buf_set_byte(b, 46, 112) + buf_set_byte(b, 47, 97)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 116) + buf_set_byte(b, 49, 99) + buf_set_byte(b, 50, 104) + buf_set_byte(b, 51, 95)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 99) + buf_set_byte(b, 53, 111) + buf_set_byte(b, 54, 114) + buf_set_byte(b, 55, 101)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 46) + buf_set_byte(b, 57, 101) + buf_set_byte(b, 58, 108) + buf_set_byte(b, 59, 102)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 0)) & 0 in
  60 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_rel_dbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 47) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 45) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 47) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 100) + buf_set_byte(b, 25, 95) + buf_set_byte(b, 26, 100) + buf_set_byte(b, 27, 101)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100) + buf_set_byte(b, 29, 117) + buf_set_byte(b, 30, 112) + buf_set_byte(b, 31, 46)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 0)) & 0 in
  35 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_rel_drvbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 98) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 47) + buf_set_byte(b, 21, 103) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 100) + buf_set_byte(b, 25, 114) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 118)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 114) + buf_set_byte(b, 30, 95) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 51) + buf_set_byte(b, 33, 46) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 108)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 102) + buf_set_byte(b, 37, 0)) & 0 in
  37 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_rel_idx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 118) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 117) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 115) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 109) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 105) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 45) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 110) + buf_set_byte(b, 25, 100) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 120)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 46) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 118)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 0)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_cache_root(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cache_sym(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 109) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cache_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 109) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cache_run(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 109) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 46) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 46) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 108) + buf_set_byte(b, 21, 102) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_ext_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_ext_tmp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_gs_err(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 124) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_gs_err_pos(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 58) + buf_set_byte(b, 1, 49) + buf_set_byte(b, 2, 58) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 124) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_missing(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 77) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 78)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 71) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_h_missing(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 104) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_e_qbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 81) + buf_set_byte(b, 3, 85)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 89) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 66) + buf_set_byte(b, 9, 73) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 77) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 83) + buf_set_byte(b, 15, 83)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 78) + buf_set_byte(b, 18, 71) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_qbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 109)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 98) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 113) + buf_set_byte(b, 17, 117) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 121) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 99) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 0)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_e_dbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 68) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 68) + buf_set_byte(b, 5, 85) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 66) + buf_set_byte(b, 9, 73) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 77) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 83) + buf_set_byte(b, 15, 83)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 78) + buf_set_byte(b, 18, 71) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_dbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 0)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_e_pbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 80) + buf_set_byte(b, 3, 65)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 84) + buf_set_byte(b, 5, 67) + buf_set_byte(b, 6, 72) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 66) + buf_set_byte(b, 9, 73) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 77) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 83) + buf_set_byte(b, 15, 83)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 78) + buf_set_byte(b, 18, 71) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_pbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 109)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 98) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 112) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 116) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 104) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 99) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 0)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_e_dedup_rej(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 68) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 68) + buf_set_byte(b, 5, 85) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 74) + buf_set_byte(b, 11, 69)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 67) + buf_set_byte(b, 13, 84) + buf_set_byte(b, 14, 69) + buf_set_byte(b, 15, 68)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_dedup_rej(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 97) + buf_set_byte(b, 14, 117) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 102) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 120)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 0)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_u_query(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 113) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 60) + buf_set_byte(b, 31, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 46)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 62) + buf_set_byte(b, 39, 32)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 60) + buf_set_byte(b, 41, 115) + buf_set_byte(b, 42, 121) + buf_set_byte(b, 43, 109)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 98) + buf_set_byte(b, 45, 111) + buf_set_byte(b, 46, 108) + buf_set_byte(b, 47, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 10) + buf_set_byte(b, 49, 0)) & 0 in
  49 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12) & 0);

effect(mmap)
fn lit_u_patch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 112) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 99)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 104) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 60) + buf_set_byte(b, 31, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 46)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 62) + buf_set_byte(b, 39, 32)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 60) + buf_set_byte(b, 41, 115) + buf_set_byte(b, 42, 121) + buf_set_byte(b, 43, 109)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 98) + buf_set_byte(b, 45, 111) + buf_set_byte(b, 46, 108) + buf_set_byte(b, 47, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 32) + buf_set_byte(b, 49, 60) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 120)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 112) + buf_set_byte(b, 53, 101) + buf_set_byte(b, 54, 99) + buf_set_byte(b, 55, 116)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 95) + buf_set_byte(b, 57, 115) + buf_set_byte(b, 58, 104) + buf_set_byte(b, 59, 97)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 50) + buf_set_byte(b, 61, 53) + buf_set_byte(b, 62, 54) + buf_set_byte(b, 63, 62)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 32) + buf_set_byte(b, 65, 60) + buf_set_byte(b, 66, 114) + buf_set_byte(b, 67, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 112) + buf_set_byte(b, 69, 108) + buf_set_byte(b, 70, 46) + buf_set_byte(b, 71, 103)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 115) + buf_set_byte(b, 73, 62) + buf_set_byte(b, 74, 32) + buf_set_byte(b, 75, 91)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 45) + buf_set_byte(b, 77, 45) + buf_set_byte(b, 78, 111) + buf_set_byte(b, 79, 117)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 116) + buf_set_byte(b, 81, 32) + buf_set_byte(b, 82, 60) + buf_set_byte(b, 83, 111)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 117) + buf_set_byte(b, 85, 116) + buf_set_byte(b, 86, 46) + buf_set_byte(b, 87, 101)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 108) + buf_set_byte(b, 89, 102) + buf_set_byte(b, 90, 62) + buf_set_byte(b, 91, 93)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 32) + buf_set_byte(b, 93, 91) + buf_set_byte(b, 94, 102) + buf_set_byte(b, 95, 108)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 97) + buf_set_byte(b, 97, 103) + buf_set_byte(b, 98, 115) + buf_set_byte(b, 99, 46)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 46) + buf_set_byte(b, 101, 46) + buf_set_byte(b, 102, 93) + buf_set_byte(b, 103, 10)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 0)) & 0 in
  104 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26) & 0);

effect(mmap)
fn lit_u_build(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 60) + buf_set_byte(b, 31, 115)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 99) + buf_set_byte(b, 34, 46) + buf_set_byte(b, 35, 103)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 115) + buf_set_byte(b, 37, 62) + buf_set_byte(b, 38, 32) + buf_set_byte(b, 39, 60)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 111) + buf_set_byte(b, 41, 117) + buf_set_byte(b, 42, 116) + buf_set_byte(b, 43, 46)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 101) + buf_set_byte(b, 45, 108) + buf_set_byte(b, 46, 102) + buf_set_byte(b, 47, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 32) + buf_set_byte(b, 49, 91) + buf_set_byte(b, 50, 102) + buf_set_byte(b, 51, 108)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 97) + buf_set_byte(b, 53, 103) + buf_set_byte(b, 54, 115) + buf_set_byte(b, 55, 46)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 46) + buf_set_byte(b, 57, 46) + buf_set_byte(b, 58, 93) + buf_set_byte(b, 59, 10)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 0)) & 0 in
  60 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_u_runtest(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 110) + buf_set_byte(b, 27, 124)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 116)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 32) + buf_set_byte(b, 33, 60) + buf_set_byte(b, 34, 115) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 99) + buf_set_byte(b, 37, 46) + buf_set_byte(b, 38, 103) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 62) + buf_set_byte(b, 41, 32) + buf_set_byte(b, 42, 91) + buf_set_byte(b, 43, 102)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 97) + buf_set_byte(b, 46, 103) + buf_set_byte(b, 47, 115)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 46) + buf_set_byte(b, 49, 46) + buf_set_byte(b, 50, 46) + buf_set_byte(b, 51, 93)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 10) + buf_set_byte(b, 53, 0)) & 0 in
  53 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_unk_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 58)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 32) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 107)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 119) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 58) + buf_set_byte(b, 18, 32) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_unk_sfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 40) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 41) + buf_set_byte(b, 13, 10) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_version(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 100)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 118) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 51)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 55) + buf_set_byte(b, 15, 32)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 40) + buf_set_byte(b, 17, 122) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 45) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 99) + buf_set_byte(b, 26, 32) + buf_set_byte(b, 27, 115)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 109) + buf_set_byte(b, 30, 103) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 97) + buf_set_byte(b, 33, 112) + buf_set_byte(b, 34, 104) + buf_set_byte(b, 35, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 113) + buf_set_byte(b, 37, 117) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 121) + buf_set_byte(b, 41, 47) + buf_set_byte(b, 42, 112) + buf_set_byte(b, 43, 97)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 116) + buf_set_byte(b, 45, 99) + buf_set_byte(b, 46, 104) + buf_set_byte(b, 47, 47)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 100) + buf_set_byte(b, 49, 101) + buf_set_byte(b, 50, 100) + buf_set_byte(b, 51, 117)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 112) + buf_set_byte(b, 53, 32) + buf_set_byte(b, 54, 43) + buf_set_byte(b, 55, 32)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 99) + buf_set_byte(b, 57, 97) + buf_set_byte(b, 58, 99) + buf_set_byte(b, 59, 104)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 100) + buf_set_byte(b, 62, 32) + buf_set_byte(b, 63, 105)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 109) + buf_set_byte(b, 65, 112) + buf_set_byte(b, 66, 111) + buf_set_byte(b, 67, 114)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 116) + buf_set_byte(b, 69, 32) + buf_set_byte(b, 70, 115) + buf_set_byte(b, 71, 116)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 100) + buf_set_byte(b, 73, 32) + buf_set_byte(b, 74, 98) + buf_set_byte(b, 75, 117)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 108) + buf_set_byte(b, 78, 100) + buf_set_byte(b, 79, 47)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 114) + buf_set_byte(b, 81, 117) + buf_set_byte(b, 82, 110) + buf_set_byte(b, 83, 47)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 116) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 115) + buf_set_byte(b, 87, 116)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 41) + buf_set_byte(b, 89, 10) + buf_set_byte(b, 90, 0)) & 0 in
  90 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22) & 0);

effect(mmap)
