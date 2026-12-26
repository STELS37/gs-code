import "std/slice.gs"

// Pure-GS zero-libc whole-program X-Ray & impact analyzer for gs-xray.sh (zero recursion).
// Usage: gs_xray_map.elf <map|impact> <0|1> <entry_display> <target_fn> <file1> [file2 ...]

/// W21 2dc03c rd u16 (b, off) -> int.
fn w21_2dc03c_rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

/// W21 2dc03c wr u16 (b, off, v) -> int.
fn w21_2dc03c_wr_u16(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  w0 + w1;

/// W21 2dc03c rd u32 (b, off) -> int.
fn w21_2dc03c_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// W21 2dc03c rd u64 (b, off) -> int.
fn w21_2dc03c_rd_u64(b:int, off:int) -> int =
  w21_2dc03c_rd_u32(b, off) + w21_2dc03c_rd_u32(b, off + 4) * 4294967296;

/// W21 2dc03c wr u32 (b, off, v) -> int.
fn w21_2dc03c_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

/// W29 xray map is ws (c) -> int.
fn w29_xray_map_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

/// W29 xray map is alpha (c) -> int.
fn w29_xray_map_is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// W21 2dc03c is alnum (c) -> int.
fn w21_2dc03c_is_alnum(c:int) -> int =
  (w29_xray_map_is_alpha(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

/// Pow2 8 (e) -> int.
fn pow2_8(e:int) -> int =
  e == 0 ? 1 : e == 1 ? 2 : e == 2 ? 4 : e == 3 ? 8 :
  e == 4 ? 16 : e == 5 ? 32 : e == 6 ? 64 : 128;



/// W21 2dc03c copy bb step (acc, k, b) -> int.
fn w21_2dc03c_copy_bb_step(acc:int, k:int, b:int) -> int =
  let dst = w21_2dc03c_rd_u32(b, 296) in
  let src = w21_2dc03c_rd_u32(b, 300) in
  buf_set_byte(b, dst + k, buf_byte(b, src + k));

/// W21 2dc03c copy bb (b, dst, src, len) -> int.
fn w21_2dc03c_copy_bb(b:int, dst:int, src:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = w21_2dc03c_wr_u32(b, 296, dst) in
  let u1 = w21_2dc03c_wr_u32(b, 300, src) in
  iterate(w21_2dc03c_copy_bb_step, len + (u0 + u1) * 0, 0, b);

/// Copy pb step (acc, k, b) -> int.
fn copy_pb_step(acc:int, k:int, b:int) -> int =
  let dst = w21_2dc03c_rd_u32(b, 296) in
  let ptr = w21_2dc03c_rd_u32(b, 300) + w21_2dc03c_rd_u32(b, 304) * 4294967296 in
  buf_set_byte(b, dst + k, buf_byte(ptr, k));

/// Copy ptr to b (b, dst, ptr, len) -> int.
fn copy_ptr_to_b(b:int, dst:int, ptr:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = w21_2dc03c_wr_u32(b, 296, dst) in
  let u1 = w21_2dc03c_wr_u32(b, 300, ptr % 4294967296) in
  let u2 = w21_2dc03c_wr_u32(b, 304, ptr / 4294967296) in
  iterate(copy_pb_step, len + (u0 + u1 + u2) * 0, 0, b);

/// W21 2dc03c eq bb step (acc, k, b) -> int.
fn w21_2dc03c_eq_bb_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = w21_2dc03c_rd_u32(b, 296) in
  let c = w21_2dc03c_rd_u32(b, 300) in
  buf_byte(b, a + k) == buf_byte(b, c + k) ? 1 : 0;

/// W21 2dc03c eq bb (b, a, alen, c, clen) -> int.
fn w21_2dc03c_eq_bb(b:int, a:int, alen:int, c:int, clen:int) -> int =
  alen != clen ? 0 :
  alen == 0 ? 1 :
  let u0 = w21_2dc03c_wr_u32(b, 296, a) in
  let u1 = w21_2dc03c_wr_u32(b, 300, c) in
  iterate(w21_2dc03c_eq_bb_step, alen + (u0 + u1) * 0, 1, b);

// Output helpers
effect(write)
/// W22 gs xray map 2dc03c wr slice (fd, b, off, len) -> int.
fn w22_gs_xray_map_2dc03c_wr_slice(fd:int, b:int, off:int, len:int) -> int =
  len <= 0 ? 0 : sys_write(fd, b + off, len);

effect(write, mmap)
/// W22 gs xray map 2dc03c wr cstr (fd, p) -> int.
fn w22_gs_xray_map_2dc03c_wr_cstr(fd:int, p:int) -> int =
  let n = bslice_cstr_len(p, 65536) in
  n <= 0 ? 0 : sys_write(fd, p, n);

/// W21 2dc03c fmt u step (acc, k, b) -> int.
fn w21_2dc03c_fmt_u_step(acc:int, k:int, b:int) -> int =
  let v = w21_2dc03c_rd_u32(b, 412) in
  v == 0 ? acc :
  let w = buf_set_byte(b, 1024 + acc, 48 + (v % 10)) in
  let uv = w21_2dc03c_wr_u32(b, 412, v / 10) in
  acc + 1 + (w + uv) * 0;

/// W21 2dc03c fmt u rev step (acc, k, b) -> int.
fn w21_2dc03c_fmt_u_rev_step(acc:int, k:int, b:int) -> int =
  let n = w21_2dc03c_rd_u32(b, 416) in
  buf_set_byte(b, 1056 + k, buf_byte(b, 1024 + (n - 1 - k)));

effect(write, mmap)
/// Write uint (fd, b, v) -> int.
fn wr_uint(fd:int, b:int, v:int) -> int =
  v == 0 ? sys_write(fd, "0", 1) :
  let u0 = w21_2dc03c_wr_u32(b, 412, v) in
  let n = iterate(w21_2dc03c_fmt_u_step, 16 + u0 * 0, 0, b) in
  let u1 = w21_2dc03c_wr_u32(b, 416, n) in
  let r = iterate(w21_2dc03c_fmt_u_rev_step, n + u1 * 0, 0, b) in
  sys_write(fd, b + 1056 + r * 0, n);

effect(write, mmap)
/// W22 gs xray map 2dc03c wr jesc step (acc, k, b) -> int.
fn w22_gs_xray_map_2dc03c_wr_jesc_step(acc:int, k:int, b:int) -> int =
  let off = w21_2dc03c_rd_u32(b, 440) in
  let fd = w21_2dc03c_rd_u32(b, 444) in
  let c = buf_byte(b, off + k) in
  c == 92 ? (let s0 = buf_set_byte(b, 1088, 92) in let s1 = buf_set_byte(b, 1089, 92) in let w = sys_write(fd, b + 1088 + (s0 + s1) * 0, 2) in acc + w) :
  c == 34 ? (let s0 = buf_set_byte(b, 1088, 92) in let s1 = buf_set_byte(b, 1089, 34) in let w = sys_write(fd, b + 1088 + (s0 + s1) * 0, 2) in acc + w) :
  c == 9 ? (let w = sys_write(fd, " ", 1) in acc + w) :
  (let w = sys_write(fd, b + off + k, 1) in acc + w);

effect(write, mmap)
/// W22 gs xray map 2dc03c wr jesc (fd, b, off, len) -> int.
fn w22_gs_xray_map_2dc03c_wr_jesc(fd:int, b:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = w21_2dc03c_wr_u32(b, 440, off) in
  let u1 = w21_2dc03c_wr_u32(b, 444, fd) in
  iterate(w22_gs_xray_map_2dc03c_wr_jesc_step, len + (u0 + u1) * 0, 0, b);

// Pool allocators
// str_pool: 524288..1572863 (1 MB), cursor @ 268
// body_pool: 1572864..3670015 (2 MB), cursor @ 272
/// W22 gs xray map 2dc03c str intern (b, src, len) -> int.
fn w22_gs_xray_map_2dc03c_str_intern(b:int, src:int, len:int) -> int =
  let pos = w21_2dc03c_rd_u32(b, 268) in
  let dst = 524288 + pos in
  let c = w21_2dc03c_copy_bb(b, dst, src, len) in
  let z = buf_set_byte(b, dst + len, 0) in
  let u = w21_2dc03c_wr_u32(b, 268, pos + len + 1 + (c + z) * 0) in
  dst + u * 0;

/// Body append sp (b, cur_off, cur_len, src, add_len) -> int.
fn body_append_sp(b:int, cur_off:int, cur_len:int, src:int, add_len:int) -> int =
  add_len <= 0 ? cur_off :
  let dst = cur_len == 0 ? (1572864 + w21_2dc03c_rd_u32(b, 272)) : cur_off in
  let s = buf_set_byte(b, dst + cur_len, 32) in
  let c = w21_2dc03c_copy_bb(b, dst + cur_len + 1, src, add_len) in
  let new_len = cur_len + 1 + add_len in
  let u = w21_2dc03c_wr_u32(b, 272, (dst - 1572864) + new_len + (s + c) * 0) in
  dst + u * 0;

// Arena scalars:
//   256: mode (0=map, 1=impact)
//   260: want_json
//   264: cur_sz
//   268: str_pos
//   272: body_pos
//   276: fn_cnt
//   280..292: bcount[0..4] (topology=0, enum=1, record=2, machine=3, law=4)
//   296..308: scratch copy/eq
//   312: edge_cnt
//   316: in_bkind (0xFFFFFFFF=none, 0..4)
//   320: in_bidx
//   324: cur_fn (0xFFFFFFFF=none)
//   328: in_fnsig
//   332: pnode_off, 336: pnode_len
//   340: peff_off, 344: peff_len
//   348: cur_fn_idx
//   352: cur_line_s, 356: cur_line_e
//   360: bidx, 364: lidx, 368: tmp_off, 372: tmp_len
//   376: up_cnt, 380: dn_cnt, 384: q_head, 388: q_tail
//   392: target_off, 396: target_len, 400: entry_off, 404: entry_len
//   408: cur_node_off, 412: fmt_v, 416: fmt_n, 420: cur_node_len
//   424: comma_flag, 428: cur_fn_scan, 432: cur_body_end
//   436: match_pos, 440..448: scratch
//   452: bcount[4] (law)
//   Note: bcount[k] is at 280 + k*4 for k=0..4 -> 280,284,288,292,296! Collision!
//   Fix: move bcount[0..4] to 460..476!

/// Bcount get (b, k) -> int.
fn bcount_get(b:int, k:int) -> int = w21_2dc03c_rd_u32(b, 460 + k * 4);
/// Bcount set (b, k, v) -> int.
fn bcount_set(b:int, k:int, v:int) -> int = w21_2dc03c_wr_u32(b, 460 + k * 4, v);

// Block table @ 4096: 5 kinds * 64 blocks * 16 B
//   +0 name_off, +4 name_len, +8 body_off, +12 body_len
/// Blk addr (kind, idx) -> int.
fn blk_addr(kind:int, idx:int) -> int = 4096 + (kind * 64 + idx) * 16;

// Law meta @ 12288: 64 * 40 B
//   +0 binds_off, +4 binds_len, +8 when_off, +12 when_len,
//   +16 must_off, +20 must_len, +24 forb_off, +28 forb_len, +32 wcount
/// Law check addr (idx) -> int.
fn law_addr(idx:int) -> int = 12288 + idx * 40;

// Fn table @ 16384: 512 * 64 B = 32768 B (16384..49151)
//   +0 name_off, +4 name_len
//   +8 sig_off, +12 sig_len
//   +16 node_off, +20 node_len
//   +24 eff_off, +28 eff_len
//   +32 body_off, +36 body_len
//   +40 laws_off, +44 laws_len
//   +48 inf_off, +52 inf_len, +56 inf_flag (0=none,1=inferred,2=Shared)
/// W22 gs xray map 2dc03c fn addr (idx) -> int.
fn w22_gs_xray_map_2dc03c_fn_addr(idx:int) -> int = 16384 + idx * 64;

// Flat body buffer append helper for blocks & fns (uses separate staging in 2048..4095? No, append in place via body_pool!).
// Wait: if we append multiple blocks interleaved, body_pool can't grow in place unless we use fixed slots OR copy-on-grow!
// Using copy-on-grow is trivial: if cur_off+cur_len != 1572864+body_pos, copy cur_off..cur_len to new tail first!
/// Pool append str (b, cur_off, cur_len, src, ...) -> int.
fn pool_append_str(b:int, cur_off:int, cur_len:int, src:int, add_len:int, add_sep:int) -> int =
  add_len <= 0 ? cur_off :
  let tail = 1572864 + w21_2dc03c_rd_u32(b, 272) in
  let need_copy = (cur_len > 0 && cur_off + cur_len != tail) ? 1 : 0 in
  let base = cur_len == 0 ? tail : (need_copy == 1 ? tail : cur_off) in
  let cp = need_copy == 1 ? w21_2dc03c_copy_bb(b, base, cur_off, cur_len) : 0 in
  let s = add_sep == 0 ? 0 : buf_set_byte(b, base + cur_len, add_sep) in
  let sep_n = add_sep == 0 ? 0 : 1 in
  let c = w21_2dc03c_copy_bb(b, base + cur_len + sep_n, src, add_len) in
  let new_len = cur_len + sep_n + add_len in
  let u = w21_2dc03c_wr_u32(b, 272, (base - 1572864) + new_len + (cp + s + c) * 0) in
  base + u * 0;

// Trim whitespace helpers on absolute arena range [s, e)
/// Trim s step (acc, k, b) -> int.
fn trim_s_step(acc:int, k:int, b:int) -> int =
  let done = acc / 4194304 in
  let p = acc % 4194304 in
  done == 1 ? acc :
  let e = w21_2dc03c_rd_u32(b, 448) in
  (p < e && w29_xray_map_is_ws(buf_byte(b, p)) == 1) ? (p + 1) : (4194304 + p);

/// W22 gs xray map 2dc03c trim s (b, s, e) -> int.
fn w22_gs_xray_map_2dc03c_trim_s(b:int, s:int, e:int) -> int =
  let u = w21_2dc03c_wr_u32(b, 448, e) in
  (iterate(trim_s_step, (e > s ? e - s : 0) + u * 0, s, b)) % 4194304;

/// Trim e step (acc, k, b) -> int.
fn trim_e_step(acc:int, k:int, b:int) -> int =
  let done = acc / 4194304 in
  let e = acc % 4194304 in
  done == 1 ? acc :
  let s = w21_2dc03c_rd_u32(b, 448) in
  (e > s && w29_xray_map_is_ws(buf_byte(b, e - 1)) == 1) ? (e - 1) : (4194304 + e);

/// Trim e (b, s, e) -> int.
fn trim_e(b:int, s:int, e:int) -> int =
  let u = w21_2dc03c_wr_u32(b, 448, s) in
  (iterate(trim_e_step, (e > s ? e - s : 0) + u * 0, e, b)) % 4194304;

/// W22 gs xray map 2dc03c find ch step (acc, k, b) -> int.
fn w22_gs_xray_map_2dc03c_find_ch_step(acc:int, k:int, b:int) -> int =
  acc != 4194304 ? acc :
  let s = w21_2dc03c_rd_u32(b, 448) in
  let ch = w21_2dc03c_rd_u32(b, 452) in
  buf_byte(b, s + k) == ch ? (s + k) : acc;

/// W22 gs xray map 2dc03c find ch (b, s, e, ch) -> int.
fn w22_gs_xray_map_2dc03c_find_ch(b:int, s:int, e:int, ch:int) -> int =
  e <= s ? (0 - 1) :
  let u0 = w21_2dc03c_wr_u32(b, 448, s) in
  let u1 = w21_2dc03c_wr_u32(b, 452, ch) in
  let r = iterate(w22_gs_xray_map_2dc03c_find_ch_step, (e - s) + (u0 + u1) * 0, 4194304, b) in
  r == 4194304 ? (0 - 1) : r;

/// Strip comment step (acc, k, b) -> int.
fn strip_comment_step(acc:int, k:int, b:int) -> int =
  acc != 4194304 ? acc :
  let s = w21_2dc03c_rd_u32(b, 448) in
  (buf_byte(b, s + k) == 47 && buf_byte(b, s + k + 1) == 47) ? (s + k) : acc;

/// Strip comment end (b, s, e) -> int.
fn strip_comment_end(b:int, s:int, e:int) -> int =
  e - s < 2 ? e :
  let u = w21_2dc03c_wr_u32(b, 448, s) in
  let r = iterate(strip_comment_step, (e - s - 1) + u * 0, 4194304, b) in
  r == 4194304 ? e : r;

/// W22 gs xray map 2dc03c skip ident step (acc, k, b) -> int.
fn w22_gs_xray_map_2dc03c_skip_ident_step(acc:int, k:int, b:int) -> int =
  let done = acc / 4194304 in
  let p = acc % 4194304 in
  done == 1 ? acc :
  let e = w21_2dc03c_rd_u32(b, 448) in
  (p < e && w21_2dc03c_is_alnum(buf_byte(b, p)) == 1) ? (p + 1) : (4194304 + p);

/// W22 gs xray map 2dc03c skip ident (b, s, e) -> int.
fn w22_gs_xray_map_2dc03c_skip_ident(b:int, s:int, e:int) -> int =
  let u = w21_2dc03c_wr_u32(b, 448, e) in
  (iterate(w22_gs_xray_map_2dc03c_skip_ident_step, (e > s ? e - s : 0) + u * 0, s, b)) % 4194304;

// Match keyword at s..e (flat helpers to avoid S2 deep ternary)
/// Kw match (b, s, e, a, klen) -> int.
fn kw_match(b:int, s:int, e:int, a:int, klen:int) -> int =
  e - s < klen ? 0 :
  a == 1 ? (buf_byte(b, s)==101 && buf_byte(b, s+1)==110 && buf_byte(b, s+2)==117 && buf_byte(b, s+3)==109 ? 1 : 0) :
  a == 2 ? (buf_byte(b, s)==114 && buf_byte(b, s+1)==101 && buf_byte(b, s+2)==99 && buf_byte(b, s+3)==111 && buf_byte(b, s+4)==114 && buf_byte(b, s+5)==100 ? 1 : 0) :
  a == 3 ? (buf_byte(b, s)==118 && buf_byte(b, s+1)==105 && buf_byte(b, s+2)==101 && buf_byte(b, s+3)==119 ? 1 : 0) :
  a == 4 ? (buf_byte(b, s)==109 && buf_byte(b, s+1)==97 && buf_byte(b, s+2)==99 && buf_byte(b, s+3)==104 && buf_byte(b, s+4)==105 && buf_byte(b, s+5)==110 && buf_byte(b, s+6)==101 ? 1 : 0) :
  a == 5 ? (buf_byte(b, s)==116 && buf_byte(b, s+1)==111 && buf_byte(b, s+2)==112 && buf_byte(b, s+3)==111 && buf_byte(b, s+4)==108 && buf_byte(b, s+5)==111 && buf_byte(b, s+6)==103 && buf_byte(b, s+7)==121 ? 1 : 0) :
  a == 6 ? (buf_byte(b, s)==108 && buf_byte(b, s+1)==97 && buf_byte(b, s+2)==119 ? 1 : 0) :
  a == 7 ? (buf_byte(b, s)==110 && buf_byte(b, s+1)==111 && buf_byte(b, s+2)==100 && buf_byte(b, s+3)==101 ? 1 : 0) :
  0;

/// Kw match2 (b, s, e, a, klen) -> int.
fn kw_match2(b:int, s:int, e:int, a:int, klen:int) -> int =
  e - s < klen ? 0 :
  a == 8 ? (buf_byte(b, s)==101 && buf_byte(b, s+1)==102 && buf_byte(b, s+2)==102 && buf_byte(b, s+3)==101 && buf_byte(b, s+4)==99 && buf_byte(b, s+5)==116 ? 1 : 0) :
  a == 9 ? (buf_byte(b, s)==102 && buf_byte(b, s+1)==110 ? 1 : 0) :
  a == 10 ? (buf_byte(b, s)==98 && buf_byte(b, s+1)==105 && buf_byte(b, s+2)==110 && buf_byte(b, s+3)==100 && buf_byte(b, s+4)==115 ? 1 : 0) :
  a == 11 ? (buf_byte(b, s)==119 && buf_byte(b, s+1)==104 && buf_byte(b, s+2)==101 && buf_byte(b, s+3)==110 ? 1 : 0) :
  a == 12 ? (buf_byte(b, s)==109 && buf_byte(b, s+1)==117 && buf_byte(b, s+2)==115 && buf_byte(b, s+3)==116 ? 1 : 0) :
  a == 13 ? (buf_byte(b, s)==102 && buf_byte(b, s+1)==111 && buf_byte(b, s+2)==114 && buf_byte(b, s+3)==98 && buf_byte(b, s+4)==105 && buf_byte(b, s+5)==100 ? 1 : 0) :
  a == 14 ? (buf_byte(b, s)==119 && buf_byte(b, s+1)==105 && buf_byte(b, s+2)==116 && buf_byte(b, s+3)==110 && buf_byte(b, s+4)==101 && buf_byte(b, s+5)==115 && buf_byte(b, s+6)==115 ? 1 : 0) :
  0;

/// Kw at (b, s, e, a, klen) -> int.
fn kw_at(b:int, s:int, e:int, a:int, klen:int) -> int =
  a <= 7 ? kw_match(b, s, e, a, klen) : kw_match2(b, s, e, a, klen);

// Lookup/insert block
/// Find blk step (acc, k, b) -> int.
fn find_blk_step(acc:int, k:int, b:int) -> int =
  acc != 9999 ? acc :
  let kind = w21_2dc03c_rd_u32(b, 480) in
  let no = w21_2dc03c_rd_u32(b, 484) in
  let nl = w21_2dc03c_rd_u32(b, 488) in
  let a = blk_addr(kind, k) in
  w21_2dc03c_eq_bb(b, w21_2dc03c_rd_u32(b, a), w21_2dc03c_rd_u32(b, a + 4), no, nl) == 1 ? k : acc;

/// Find or add blk (b, kind, no, nl) -> int.
fn find_or_add_blk(b:int, kind:int, no:int, nl:int) -> int =
  let cnt = bcount_get(b, kind) in
  let u0 = w21_2dc03c_wr_u32(b, 480, kind) in
  let u1 = w21_2dc03c_wr_u32(b, 484, no) in
  let u2 = w21_2dc03c_wr_u32(b, 488, nl) in
  let f = iterate(find_blk_step, cnt + (u0 + u1 + u2) * 0, 9999, b) in
  f != 9999 ? f :
  cnt >= 64 ? 63 :
  let io = w22_gs_xray_map_2dc03c_str_intern(b, no, nl) in
  let a = blk_addr(kind, cnt) in
  let w0 = w21_2dc03c_wr_u32(b, a, io) in
  let w1 = w21_2dc03c_wr_u32(b, a + 4, nl) in
  let w2 = w21_2dc03c_wr_u32(b, a + 8, 0) in
  let w3 = w21_2dc03c_wr_u32(b, a + 12, 0) in
  let uc = bcount_set(b, kind, cnt + 1 + (w0 + w1 + w2 + w3) * 0) in
  cnt + uc * 0;

/// Blk append body (b, kind, idx, src, len) -> int.
fn blk_append_body(b:int, kind:int, idx:int, src:int, len:int) -> int =
  len <= 0 ? 0 :
  let a = blk_addr(kind, idx) in
  let bo = w21_2dc03c_rd_u32(b, a + 8) in
  let bl = w21_2dc03c_rd_u32(b, a + 12) in
  let nb = pool_append_str(b, bo, bl, src, len, bl == 0 ? 0 : 32) in
  let w0 = w21_2dc03c_wr_u32(b, a + 8, nb) in
  let w1 = w21_2dc03c_wr_u32(b, a + 12, bl == 0 ? len : (bl + 1 + len)) in
  w0 + w1;

// Lookup/insert fn
/// W21 2dc03c find fn step (acc, k, b) -> int.
fn w21_2dc03c_find_fn_step(acc:int, k:int, b:int) -> int =
  acc != 9999 ? acc :
  let no = w21_2dc03c_rd_u32(b, 484) in
  let nl = w21_2dc03c_rd_u32(b, 488) in
  let a = w22_gs_xray_map_2dc03c_fn_addr(k) in
  w21_2dc03c_eq_bb(b, w21_2dc03c_rd_u32(b, a), w21_2dc03c_rd_u32(b, a + 4), no, nl) == 1 ? k : acc;

/// W21 2dc03c find fn (b, no, nl) -> int.
fn w21_2dc03c_find_fn(b:int, no:int, nl:int) -> int =
  let cnt = w21_2dc03c_rd_u32(b, 276) in
  let u1 = w21_2dc03c_wr_u32(b, 484, no) in
  let u2 = w21_2dc03c_wr_u32(b, 488, nl) in
  let f = iterate(w21_2dc03c_find_fn_step, cnt + (u1 + u2) * 0, 9999, b) in
  f == 9999 ? (0 - 1) : f;

/// Find or add fn (b, no, nl) -> int.
fn find_or_add_fn(b:int, no:int, nl:int) -> int =
  let f = w21_2dc03c_find_fn(b, no, nl) in
  f >= 0 ? f :
  let cnt = w21_2dc03c_rd_u32(b, 276) in
  cnt >= 512 ? 511 :
  let io = w22_gs_xray_map_2dc03c_str_intern(b, no, nl) in
  let a = w22_gs_xray_map_2dc03c_fn_addr(cnt) in
  let w0 = w21_2dc03c_wr_u32(b, a, io) in
  let w1 = w21_2dc03c_wr_u32(b, a + 4, nl) in
  let uc = w21_2dc03c_wr_u32(b, 276, cnt + 1 + (w0 + w1) * 0) in
  cnt + uc * 0;

// find_body_eq(b, s, e): first '=' where prev not in {'<','>','=','!'} and next != '='
/// W22 gs xray map 2dc03c find eq step (acc, k, b) -> int.
fn w22_gs_xray_map_2dc03c_find_eq_step(acc:int, k:int, b:int) -> int =
  acc != 4194304 ? acc :
  let s = w21_2dc03c_rd_u32(b, 448) in
  let e = w21_2dc03c_rd_u32(b, 452) in
  let p = s + k in
  buf_byte(b, p) != 61 ? acc :
  let prev = p > s ? buf_byte(b, p - 1) : 0 in
  let nextc = p + 1 < e ? buf_byte(b, p + 1) : 0 in
  (prev != 60 && prev != 62 && prev != 61 && prev != 33 && nextc != 61) ? p : acc;

/// Find body eq (b, s, e) -> int.
fn find_body_eq(b:int, s:int, e:int) -> int =
  e <= s ? (0 - 1) :
  let u0 = w21_2dc03c_wr_u32(b, 448, s) in
  let u1 = w21_2dc03c_wr_u32(b, 452, e) in
  let r = iterate(w22_gs_xray_map_2dc03c_find_eq_step, (e - s) + (u0 + u1) * 0, 4194304, b) in
  r == 4194304 ? (0 - 1) : r;

// Block header check: ^(enum|record|view|machine|topology|law)[ \t]+IDENT[ \t]*{
// Returns kind (0..4) or -1
/// Parse blk kind (b, s, e) -> int.
fn parse_blk_kind(b:int, s:int, e:int) -> int =
  (kw_at(b, s, e, 5, 8) == 1 && w29_xray_map_is_ws(buf_byte(b, s + 8)) == 1) ? 0 :
  (kw_at(b, s, e, 1, 4) == 1 && w29_xray_map_is_ws(buf_byte(b, s + 4)) == 1) ? 1 :
  (kw_at(b, s, e, 2, 6) == 1 && w29_xray_map_is_ws(buf_byte(b, s + 6)) == 1) ? 2 :
  (kw_at(b, s, e, 3, 4) == 1 && w29_xray_map_is_ws(buf_byte(b, s + 4)) == 1) ? 2 :
  (kw_at(b, s, e, 4, 7) == 1 && w29_xray_map_is_ws(buf_byte(b, s + 7)) == 1) ? 3 :
  (kw_at(b, s, e, 6, 3) == 1 && w29_xray_map_is_ws(buf_byte(b, s + 3)) == 1) ? 4 :
  (0 - 1);

/// Parse blk kw len (b, s, e) -> int.
fn parse_blk_kw_len(b:int, s:int, e:int) -> int =
  kw_at(b, s, e, 5, 8) == 1 ? 8 :
  kw_at(b, s, e, 1, 4) == 1 ? 4 :
  kw_at(b, s, e, 2, 6) == 1 ? 6 :
  kw_at(b, s, e, 3, 4) == 1 ? 4 :
  kw_at(b, s, e, 4, 7) == 1 ? 7 :
  kw_at(b, s, e, 6, 3) == 1 ? 3 : 0;

// Handle one trimmed line [s, e) in parse_file
/// Handle line in blk (b, s, e) -> int.
fn handle_line_in_blk(b:int, s:int, e:int) -> int =
  let bk = w21_2dc03c_rd_u32(b, 316) in
  let bi = w21_2dc03c_rd_u32(b, 320) in
  let cl = w22_gs_xray_map_2dc03c_find_ch(b, s, e, 125) in
  cl >= 0 ? (
    let te = trim_e(b, s, cl) in
    let ap = te > s ? blk_append_body(b, bk, bi, s, te - s) : 0 in
    let c0 = w21_2dc03c_wr_u32(b, 316, 4294967295) in
    ap + c0
  ) : blk_append_body(b, bk, bi, s, e - s);

/// Try start blk (b, s, e) -> int.
fn try_start_blk(b:int, s:int, e:int) -> int =
  let bk = parse_blk_kind(b, s, e) in
  bk < 0 ? 0 :
  let kl = parse_blk_kw_len(b, s, e) in
  let ns = w22_gs_xray_map_2dc03c_trim_s(b, s + kl, e) in
  (ns >= e || w29_xray_map_is_alpha(buf_byte(b, ns)) == 0) ? 0 :
  let ne = w22_gs_xray_map_2dc03c_skip_ident(b, ns, e) in
  let bs = w22_gs_xray_map_2dc03c_trim_s(b, ne, e) in
  (bs >= e || buf_byte(b, bs) != 123) ? 0 :
  let bi = find_or_add_blk(b, bk, ns, ne - ns) in
  let after = bs + 1 in
  let cl = w22_gs_xray_map_2dc03c_find_ch(b, after, e, 125) in
  cl >= 0 ? (
    let ts = w22_gs_xray_map_2dc03c_trim_s(b, after, cl) in
    let te = trim_e(b, ts, cl) in
    let ap = te > ts ? blk_append_body(b, bk, bi, ts, te - ts) : 0 in
    1 + ap * 0
  ) : (
    let ts = w22_gs_xray_map_2dc03c_trim_s(b, after, e) in
    let ap = ts < e ? blk_append_body(b, bk, bi, ts, e - ts) : 0 in
    let u0 = w21_2dc03c_wr_u32(b, 316, bk) in
    let u1 = w21_2dc03c_wr_u32(b, 320, bi) in
    1 + (ap + u0 + u1) * 0
  );

/// Try node line (b, s, e) -> int.
fn try_node_line(b:int, s:int, e:int) -> int =
  kw_at(b, s, e, 7, 4) == 0 ? 0 :
  let p = w22_gs_xray_map_2dc03c_trim_s(b, s + 4, e) in
  (p >= e || buf_byte(b, p) != 40) ? 0 :
  let ns = w22_gs_xray_map_2dc03c_trim_s(b, p + 1, e) in
  (ns >= e || w29_xray_map_is_alpha(buf_byte(b, ns)) == 0) ? 0 :
  let ne = w22_gs_xray_map_2dc03c_skip_ident(b, ns, e) in
  let rp = w22_gs_xray_map_2dc03c_trim_s(b, ne, e) in
  (rp >= e || buf_byte(b, rp) != 41) ? 0 :
  let io = w22_gs_xray_map_2dc03c_str_intern(b, ns, ne - ns) in
  let u0 = w21_2dc03c_wr_u32(b, 332, io) in
  let u1 = w21_2dc03c_wr_u32(b, 336, ne - ns) in
  let after = w22_gs_xray_map_2dc03c_trim_s(b, rp + 1, e) in
  after >= e ? (1 + (u0 + u1) * 0) :
  // inline node(...) <rest>: update line start and return 2
  (let u2 = w21_2dc03c_wr_u32(b, 352, after) in 2 + (u0 + u1 + u2) * 0);

/// Try eff line (b, s, e) -> int.
fn try_eff_line(b:int, s:int, e:int) -> int =
  kw_at(b, s, e, 8, 6) == 0 ? 0 :
  let p = w22_gs_xray_map_2dc03c_trim_s(b, s + 6, e) in
  (p >= e || buf_byte(b, p) != 40) ? 0 :
  let rp = w22_gs_xray_map_2dc03c_find_ch(b, p + 1, e, 41) in
  rp < 0 ? 0 :
  let after = w22_gs_xray_map_2dc03c_trim_s(b, rp + 1, e) in
  after >= e ? (
    let io = w22_gs_xray_map_2dc03c_str_intern(b, p + 1, rp - (p + 1)) in
    let u0 = w21_2dc03c_wr_u32(b, 340, io) in
    let u1 = w21_2dc03c_wr_u32(b, 344, rp - (p + 1)) in
    1 + (u0 + u1) * 0
  ) :
  (kw_at(b, after, e, 9, 2) == 1 && w29_xray_map_is_ws(buf_byte(b, after + 2)) == 1) ? (
    let io = w22_gs_xray_map_2dc03c_str_intern(b, p + 1, rp - (p + 1)) in
    let u0 = w21_2dc03c_wr_u32(b, 340, io) in
    let u1 = w21_2dc03c_wr_u32(b, 344, rp - (p + 1)) in
    let u2 = w21_2dc03c_wr_u32(b, 352, after) in
    2 + (u0 + u1 + u2) * 0
  ) : 0;

/// Handle fn decl (b, s, e) -> int.
fn handle_fn_decl(b:int, s:int, e:int) -> int =
  let ns = w22_gs_xray_map_2dc03c_trim_s(b, s + 2, e) in
  (ns >= e || w29_xray_map_is_alpha(buf_byte(b, ns)) == 0) ? 0 :
  let ne = w22_gs_xray_map_2dc03c_skip_ident(b, ns, e) in
  let lp = w22_gs_xray_map_2dc03c_trim_s(b, ne, e) in
  (lp >= e || buf_byte(b, lp) != 40) ? 0 :
  let fi = find_or_add_fn(b, ns, ne - ns) in
  let a = w22_gs_xray_map_2dc03c_fn_addr(fi) in
  let ucf = w21_2dc03c_wr_u32(b, 324, fi) in
  let eqp = find_body_eq(b, s, e) in
  let s_res = eqp >= 0 ? (
    let te = trim_e(b, s, eqp) in
    let so = w22_gs_xray_map_2dc03c_str_intern(b, s, te - s) in
    let w0 = w21_2dc03c_wr_u32(b, a + 8, so) in
    let w1 = w21_2dc03c_wr_u32(b, a + 12, te - s) in
    let w2 = w21_2dc03c_wr_u32(b, 328, 0) in
    w0 + w1 + w2
  ) : (
    let so = w22_gs_xray_map_2dc03c_str_intern(b, s, e - s) in
    let w0 = w21_2dc03c_wr_u32(b, a + 8, so) in
    let w1 = w21_2dc03c_wr_u32(b, a + 12, e - s) in
    let w2 = w21_2dc03c_wr_u32(b, 328, 1) in
    w0 + w1 + w2
  ) in
  let pnl = w21_2dc03c_rd_u32(b, 336) in
  let pn_res = pnl > 0 ? (
    let w0 = w21_2dc03c_wr_u32(b, a + 16, w21_2dc03c_rd_u32(b, 332)) in
    let w1 = w21_2dc03c_wr_u32(b, a + 20, pnl) in
    let w2 = w21_2dc03c_wr_u32(b, 336, 0) in
    w0 + w1 + w2
  ) : 0 in
  let pel = w21_2dc03c_rd_u32(b, 344) in
  let pe_res = pel > 0 ? (
    let w0 = w21_2dc03c_wr_u32(b, a + 24, w21_2dc03c_rd_u32(b, 340)) in
    let w1 = w21_2dc03c_wr_u32(b, a + 28, pel) in
    let w2 = w21_2dc03c_wr_u32(b, 344, 0) in
    w0 + w1 + w2
  ) : 0 in
  let bo = pool_append_str(b, 0, 0, s, e - s, 0) in
  let bw0 = w21_2dc03c_wr_u32(b, a + 32, bo) in
  let bw1 = w21_2dc03c_wr_u32(b, a + 36, e - s) in
  1 + (ucf + s_res + pn_res + pe_res + bw0 + bw1) * 0;

/// Handle fn cont (b, s, e) -> int.
fn handle_fn_cont(b:int, s:int, e:int) -> int =
  let fi = w21_2dc03c_rd_u32(b, 324) in
  fi == 4294967295 ? 0 :
  let a = w22_gs_xray_map_2dc03c_fn_addr(fi) in
  let ins = w21_2dc03c_rd_u32(b, 328) in
  let s_res = ins == 1 ? (
    let so = w21_2dc03c_rd_u32(b, a + 8) in
    let sl = w21_2dc03c_rd_u32(b, a + 12) in
    let nso = pool_append_str(b, so, sl, s, e - s, 32) in
    let nsl = sl + 1 + (e - s) in
    let eqp = find_body_eq(b, s, e) in
    eqp >= 0 ? (
      let feq = find_body_eq(b, nso, nso + nsl) in
      let te = feq >= 0 ? trim_e(b, nso, feq) : (nso + nsl) in
      let w0 = w21_2dc03c_wr_u32(b, a + 8, nso) in
      let w1 = w21_2dc03c_wr_u32(b, a + 12, te - nso) in
      let w2 = w21_2dc03c_wr_u32(b, 328, 0) in
      w0 + w1 + w2
    ) : (
      let w0 = w21_2dc03c_wr_u32(b, a + 8, nso) in
      let w1 = w21_2dc03c_wr_u32(b, a + 12, nsl) in
      w0 + w1
    )
  ) : 0 in
  let bo = w21_2dc03c_rd_u32(b, a + 32) in
  let bl = w21_2dc03c_rd_u32(b, a + 36) in
  let nbo = pool_append_str(b, bo, bl, s, e - s, 32) in
  let bw0 = w21_2dc03c_wr_u32(b, a + 32, nbo) in
  let bw1 = w21_2dc03c_wr_u32(b, a + 36, bl + 1 + (e - s)) in
  s_res + bw0 + bw1;

/// W21 2dc03c process line (b, raw_s, raw_e) -> int.
fn w21_2dc03c_process_line(b:int, raw_s:int, raw_e:int) -> int =
  let ce = strip_comment_end(b, raw_s, raw_e) in
  let s0 = w22_gs_xray_map_2dc03c_trim_s(b, raw_s, ce) in
  let e = trim_e(b, s0, ce) in
  s0 >= e ? 0 :
  w21_2dc03c_rd_u32(b, 316) != 4294967295 ? handle_line_in_blk(b, s0, e) :
  try_start_blk(b, s0, e) == 1 ? 0 :
  let u = w21_2dc03c_wr_u32(b, 352, s0) in
  let nr = try_node_line(b, s0, e) in
  nr == 1 ? (u * 0) :
  let s1 = nr == 2 ? w21_2dc03c_rd_u32(b, 352) : s0 in
  let er = try_eff_line(b, s1, e) in
  er == 1 ? (u * 0) :
  let s2 = er == 2 ? w21_2dc03c_rd_u32(b, 352) : s1 in
  (kw_at(b, s2, e, 9, 2) == 1 && w29_xray_map_is_ws(buf_byte(b, s2 + 2)) == 1) ?
    handle_fn_decl(b, s2, e) :
    handle_fn_cont(b, s2, e);

/// W22 gs xray map 2dc03c parse file step (acc, k, b) -> int.
fn w22_gs_xray_map_2dc03c_parse_file_step(acc:int, k:int, b:int) -> int =
  let sz = w21_2dc03c_rd_u32(b, 264) in
  let base = 262144 in
  let done = acc / 4194304 in
  let pos = acc % 4194304 in
  done == 1 ? acc :
  pos >= sz ? (4194304 + pos) :
  let nl = w22_gs_xray_map_2dc03c_find_ch(b, base + pos, base + sz, 10) in
  let le = nl < 0 ? (base + sz) : nl in
  let pr = w21_2dc03c_process_line(b, base + pos, le) in
  let nxt = nl < 0 ? sz : (nl - base + 1) in
  nxt + pr * 0;

effect(openat, read, close, mmap)
/// W21 2dc03c parse file (b, fp) -> int.
fn w21_2dc03c_parse_file(b:int, fp:int) -> int =
  let fd = sys_openat(0 - 100, fp, 131072, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, b + 262144, 262140) in
  let cl = sys_close(fd) in
  n <= 0 ? (cl * 0) :
  let u0 = w21_2dc03c_wr_u32(b, 264, n) in
  let u1 = w21_2dc03c_wr_u32(b, 316, 4294967295) in
  let u2 = w21_2dc03c_wr_u32(b, 324, 4294967295) in
  let u3 = w21_2dc03c_wr_u32(b, 328, 0) in
  let u4 = w21_2dc03c_wr_u32(b, 336, 0) in
  let u5 = w21_2dc03c_wr_u32(b, 344, 0) in
  let r = iterate(w22_gs_xray_map_2dc03c_parse_file_step, 16384 + (cl + u0 + u1 + u2 + u3 + u4 + u5) * 0, 0, b) in
  r * 0;

// Parse laws (kind=4)
/// Parse law stmt (b, lidx, s, e) -> int.
fn parse_law_stmt(b:int, lidx:int, s:int, e:int) -> int =
  let ts = w22_gs_xray_map_2dc03c_trim_s(b, s, e) in
  let te = trim_e(b, ts, e) in
  ts >= te ? 0 :
  let la = law_addr(lidx) in
  (kw_at(b, ts, te, 10, 5) == 1) ? (
    let cp = w22_gs_xray_map_2dc03c_find_ch(b, ts + 5, te, 58) in
    cp < 0 ? 0 :
    let vs = w22_gs_xray_map_2dc03c_trim_s(b, cp + 1, te) in
    let io = w22_gs_xray_map_2dc03c_str_intern(b, vs, te - vs) in
    w21_2dc03c_wr_u32(b, la, io) + w21_2dc03c_wr_u32(b, la + 4, te - vs)
  ) : (kw_at(b, ts, te, 11, 4) == 1) ? (
    let cp = w22_gs_xray_map_2dc03c_find_ch(b, ts + 4, te, 58) in
    cp < 0 ? 0 :
    let vs = w22_gs_xray_map_2dc03c_trim_s(b, cp + 1, te) in
    let io = w22_gs_xray_map_2dc03c_str_intern(b, vs, te - vs) in
    w21_2dc03c_wr_u32(b, la + 8, io) + w21_2dc03c_wr_u32(b, la + 12, te - vs)
  ) : (kw_at(b, ts, te, 12, 4) == 1) ? (
    let cp = w22_gs_xray_map_2dc03c_find_ch(b, ts + 4, te, 58) in
    cp < 0 ? 0 :
    let vs = w22_gs_xray_map_2dc03c_trim_s(b, cp + 1, te) in
    let io = w22_gs_xray_map_2dc03c_str_intern(b, vs, te - vs) in
    w21_2dc03c_wr_u32(b, la + 16, io) + w21_2dc03c_wr_u32(b, la + 20, te - vs)
  ) : (kw_at(b, ts, te, 13, 6) == 1) ? (
    let cp = w22_gs_xray_map_2dc03c_find_ch(b, ts + 6, te, 58) in
    cp < 0 ? 0 :
    let vs = w22_gs_xray_map_2dc03c_trim_s(b, cp + 1, te) in
    let io = w22_gs_xray_map_2dc03c_str_intern(b, vs, te - vs) in
    w21_2dc03c_wr_u32(b, la + 24, io) + w21_2dc03c_wr_u32(b, la + 28, te - vs)
  ) : (kw_at(b, ts, te, 14, 7) == 1) ? (
    let cp = w22_gs_xray_map_2dc03c_find_ch(b, ts + 7, te, 58) in
    cp < 0 ? 0 :
    w21_2dc03c_wr_u32(b, la + 32, w21_2dc03c_rd_u32(b, la + 32) + 1)
  ) : 0;

/// Parse law stmts step (acc, k, b) -> int.
fn parse_law_stmts_step(acc:int, k:int, b:int) -> int =
  let done = acc / 4194304 in
  let pos = acc % 4194304 in
  let endp = w21_2dc03c_rd_u32(b, 432) in
  done == 1 ? acc :
  pos >= endp ? (4194304 + pos) :
  let sc = w22_gs_xray_map_2dc03c_find_ch(b, pos, endp, 59) in
  let se = sc < 0 ? endp : sc in
  let lidx = w21_2dc03c_rd_u32(b, 364) in
  let r = parse_law_stmt(b, lidx, pos, se) in
  (sc < 0 ? endp : sc + 1) + r * 0;

/// Parse law one (acc, lidx, b) -> int.
fn parse_law_one(acc:int, lidx:int, b:int) -> int =
  let ba = blk_addr(4, lidx) in
  let bo = w21_2dc03c_rd_u32(b, ba + 8) in
  let bl = w21_2dc03c_rd_u32(b, ba + 12) in
  let u0 = w21_2dc03c_wr_u32(b, 364, lidx) in
  let u1 = w21_2dc03c_wr_u32(b, 432, bo + bl) in
  let r = iterate(parse_law_stmts_step, 128 + (u0 + u1) * 0, bo, b) in
  let la = law_addr(lidx) in
  let bno = w21_2dc03c_rd_u32(b, la) in
  let bnl = w21_2dc03c_rd_u32(b, la + 4) in
  let fi = bnl > 0 ? w21_2dc03c_find_fn(b, bno, bnl) : (0 - 1) in
  fi < 0 ? (r * 0) :
  let fa = w22_gs_xray_map_2dc03c_fn_addr(fi) in
  let lo = w21_2dc03c_rd_u32(b, fa + 40) in
  let ll = w21_2dc03c_rd_u32(b, fa + 44) in
  let lno = w21_2dc03c_rd_u32(b, ba) in
  let lnl = w21_2dc03c_rd_u32(b, ba + 4) in
  let nlo = pool_append_str(b, lo, ll, lno, lnl, ll == 0 ? 0 : 44) in
  let nll = ll == 0 ? lnl : (ll + 1 + lnl) in
  let w0 = w21_2dc03c_wr_u32(b, fa + 40, nlo) in
  let w1 = w21_2dc03c_wr_u32(b, fa + 44, nll) in
  (r + w0 + w1) * 0;

/// Parse laws (b) -> int.
fn parse_laws(b:int) -> int =
  iterate(parse_law_one, bcount_get(b, 4), 0, b);

// Edge helpers (dedup via adj_bits @ 65536, 512 * 64 B)
// Flat edge list @ 131072 (from u16 * 8192) and 147456 (to u16 * 8192)
/// W22 gs xray map 2dc03c adj get (b, u, v) -> int.
fn w22_gs_xray_map_2dc03c_adj_get(b:int, u:int, v:int) -> int =
  let bi = 65536 + u * 64 + (v / 8) in
  let bit = pow2_8(v % 8) in
  ((buf_byte(b, bi) / bit) % 2);

/// W22 gs xray map 2dc03c add edge (b, u, v) -> int.
fn w22_gs_xray_map_2dc03c_add_edge(b:int, u:int, v:int) -> int =
  u == v ? 0 :
  w22_gs_xray_map_2dc03c_adj_get(b, u, v) == 1 ? 0 :
  let bi = 65536 + u * 64 + (v / 8) in
  let bit = pow2_8(v % 8) in
  let w0 = buf_set_byte(b, bi, buf_byte(b, bi) + bit) in
  let ec = w21_2dc03c_rd_u32(b, 312) in
  ec >= 8192 ? (w0 * 0) :
  let w1 = w21_2dc03c_wr_u16(b, 131072 + ec * 2, u) in
  let w2 = w21_2dc03c_wr_u16(b, 147456 + ec * 2, v) in
  let w3 = w21_2dc03c_wr_u32(b, 312, ec + 1) in
  (w0 + w1 + w2 + w3) * 0;

/// Check whether hof kw (b, s, e) -> int.
fn is_hof_kw(b:int, s:int, e:int) -> int =
  let n = e - s in
  (n == 7 && buf_byte(b,s)==105 && buf_byte(b,s+1)==116 && buf_byte(b,s+2)==101 && buf_byte(b,s+3)==114 && buf_byte(b,s+4)==97 && buf_byte(b,s+5)==116 && buf_byte(b,s+6)==101) ? 1 :
  (n == 4 && buf_byte(b,s)==102 && buf_byte(b,s+1)==111 && buf_byte(b,s+2)==108 && buf_byte(b,s+3)==100) ? 1 :
  (n == 3 && buf_byte(b,s)==109 && buf_byte(b,s+1)==97 && buf_byte(b,s+2)==112) ? 1 :
  (n == 6 && buf_byte(b,s)==102 && buf_byte(b,s+1)==105 && buf_byte(b,s+2)==108 && buf_byte(b,s+3)==116 && buf_byte(b,s+4)==101 && buf_byte(b,s+5)==114) ? 1 :
  (n == 6 && buf_byte(b,s)==114 && buf_byte(b,s+1)==101 && buf_byte(b,s+2)==100 && buf_byte(b,s+3)==117 && buf_byte(b,s+4)==99 && buf_byte(b,s+5)==101) ? 1 : 0;

/// Scan calls p1 step (acc, k, b) -> int.
fn scan_calls_p1_step(acc:int, k:int, b:int) -> int =
  let done = acc / 4194304 in
  let pos = acc % 4194304 in
  let endp = w21_2dc03c_rd_u32(b, 432) in
  done == 1 ? acc :
  pos >= endp ? (4194304 + pos) :
  w29_xray_map_is_alpha(buf_byte(b, pos)) == 0 ? (pos + 1) :
  let ie = w22_gs_xray_map_2dc03c_skip_ident(b, pos, endp) in
  let ws = w22_gs_xray_map_2dc03c_trim_s(b, ie, endp) in
  (ws < endp && buf_byte(b, ws) == 40) ? (
    let tgt = w21_2dc03c_find_fn(b, pos, ie - pos) in
    let src = w21_2dc03c_rd_u32(b, 428) in
    let ae = tgt >= 0 ? w22_gs_xray_map_2dc03c_add_edge(b, src, tgt) : 0 in
    (ws + 1) + ae * 0
  ) : ie;

/// Scan calls p2 step (acc, k, b) -> int.
fn scan_calls_p2_step(acc:int, k:int, b:int) -> int =
  let done = acc / 4194304 in
  let pos = acc % 4194304 in
  let endp = w21_2dc03c_rd_u32(b, 432) in
  done == 1 ? acc :
  pos >= endp ? (4194304 + pos) :
  w29_xray_map_is_alpha(buf_byte(b, pos)) == 0 ? (pos + 1) :
  let ie = w22_gs_xray_map_2dc03c_skip_ident(b, pos, endp) in
  is_hof_kw(b, pos, ie) == 0 ? ie :
  let ws = w22_gs_xray_map_2dc03c_trim_s(b, ie, endp) in
  (ws >= endp || buf_byte(b, ws) != 40) ? ie :
  let cs = w22_gs_xray_map_2dc03c_trim_s(b, ws + 1, endp) in
  (cs >= endp || w29_xray_map_is_alpha(buf_byte(b, cs)) == 0) ? (ws + 1) :
  let ce = w22_gs_xray_map_2dc03c_skip_ident(b, cs, endp) in
  let cm = w22_gs_xray_map_2dc03c_trim_s(b, ce, endp) in
  (cm < endp && buf_byte(b, cm) == 44) ? (
    let tgt = w21_2dc03c_find_fn(b, cs, ce - cs) in
    let src = w21_2dc03c_rd_u32(b, 428) in
    let ae = tgt >= 0 ? w22_gs_xray_map_2dc03c_add_edge(b, src, tgt) : 0 in
    (cm + 1) + ae * 0
  ) : ce;

/// Build cg one (acc, fi, b) -> int.
fn build_cg_one(acc:int, fi:int, b:int) -> int =
  let fa = w22_gs_xray_map_2dc03c_fn_addr(fi) in
  let bo = w21_2dc03c_rd_u32(b, fa + 32) in
  let bl = w21_2dc03c_rd_u32(b, fa + 36) in
  let eqp = find_body_eq(b, bo, bo + bl) in
  eqp < 0 ? 0 :
  let u0 = w21_2dc03c_wr_u32(b, 428, fi) in
  let u1 = w21_2dc03c_wr_u32(b, 432, bo + bl) in
  let r1 = iterate(scan_calls_p1_step, bl + (u0 + u1) * 0, eqp + 1, b) in
  let r2 = iterate(scan_calls_p2_step, bl + r1 * 0, eqp + 1, b) in
  r2 * 0;

// Propagate inferred topology nodes via BFS
/// Clear vis step (acc, k, b) -> int.
fn clear_vis_step(acc:int, k:int, b:int) -> int =
  buf_set_byte(b, w21_2dc03c_rd_u32(b, 440) + k, 0);

/// Bfs inf push step (acc, e, b) -> int.
fn bfs_inf_push_step(acc:int, e:int, b:int) -> int =
  let cur = w21_2dc03c_rd_u32(b, 436) in
  w21_2dc03c_rd_u16(b, 131072 + e * 2) != cur ? acc :
  let nxt = w21_2dc03c_rd_u16(b, 147456 + e * 2) in
  buf_byte(b, 198656 + nxt) == 1 ? acc :
  let qt = w21_2dc03c_rd_u32(b, 388) in
  let w0 = buf_set_byte(b, 198656 + nxt, 1) in
  let w1 = w21_2dc03c_wr_u32(b, 196608 + qt * 4, nxt) in
  let w2 = w21_2dc03c_wr_u32(b, 388, qt + 1) in
  acc + (w0 + w1 + w2) * 0;

/// Bfs inf pop step (acc, k, b) -> int.
fn bfs_inf_pop_step(acc:int, k:int, b:int) -> int =
  let qh = w21_2dc03c_rd_u32(b, 384) in
  let qt = w21_2dc03c_rd_u32(b, 388) in
  qh >= qt ? acc :
  let cur = w21_2dc03c_rd_u32(b, 196608 + qh * 4) in
  let u0 = w21_2dc03c_wr_u32(b, 384, qh + 1) in
  let ca = w22_gs_xray_map_2dc03c_fn_addr(cur) in
  w21_2dc03c_rd_u32(b, ca + 20) > 0 ? (acc + u0 * 0) :
  let n1o = w21_2dc03c_rd_u32(b, 408) in
  let n1l = w21_2dc03c_rd_u32(b, 420) in
  let ifl = w21_2dc03c_rd_u32(b, ca + 56) in
  let upd = ifl == 0 ? (
    w21_2dc03c_wr_u32(b, ca + 48, n1o) + w21_2dc03c_wr_u32(b, ca + 52, n1l) + w21_2dc03c_wr_u32(b, ca + 56, 1)
  ) : (ifl == 1 && w21_2dc03c_eq_bb(b, w21_2dc03c_rd_u32(b, ca + 48), w21_2dc03c_rd_u32(b, ca + 52), n1o, n1l) == 0) ? (
    w21_2dc03c_wr_u32(b, ca + 56, 2)
  ) : 0 in
  let u1 = w21_2dc03c_wr_u32(b, 436, cur) in
  let r = iterate(bfs_inf_push_step, w21_2dc03c_rd_u32(b, 312) + (u0 + upd + u1) * 0, 0, b) in
  acc + r * 0;

/// Inf one fn (acc, fi, b) -> int.
fn inf_one_fn(acc:int, fi:int, b:int) -> int =
  let fa = w22_gs_xray_map_2dc03c_fn_addr(fi) in
  let nl = w21_2dc03c_rd_u32(b, fa + 20) in
  nl == 0 ? 0 :
  let cv = w21_2dc03c_wr_u32(b, 440, 198656) in
  let z = iterate(clear_vis_step, 512 + cv * 0, 0, b) in
  let w0 = buf_set_byte(b, 198656 + fi, 1) in
  let w1 = w21_2dc03c_wr_u32(b, 408, w21_2dc03c_rd_u32(b, fa + 16)) in
  let w2 = w21_2dc03c_wr_u32(b, 420, nl) in
  let w3 = w21_2dc03c_wr_u32(b, 384, 0) in
  let w4 = w21_2dc03c_wr_u32(b, 388, 0) in
  let w5 = w21_2dc03c_wr_u32(b, 436, fi) in
  let p0 = iterate(bfs_inf_push_step, w21_2dc03c_rd_u32(b, 312) + (z + w0 + w1 + w2 + w3 + w4 + w5) * 0, 0, b) in
  let r = iterate(bfs_inf_pop_step, 512 + p0 * 0, 0, b) in
  r * 0;

/// Build call graph (b) -> int.
fn build_call_graph(b:int) -> int =
  let n = w21_2dc03c_rd_u32(b, 276) in
  let r1 = iterate(build_cg_one, n, 0, b) in
  let r2 = iterate(inf_one_fn, n + r1 * 0, 0, b) in
  r2 * 0;

// Impact BFS (upstream callers / downstream callees)
/// Bfs up push (acc, e, b) -> int.
fn bfs_up_push(acc:int, e:int, b:int) -> int =
  let cur = w21_2dc03c_rd_u32(b, 436) in
  w21_2dc03c_rd_u16(b, 147456 + e * 2) != cur ? acc :
  let c = w21_2dc03c_rd_u16(b, 131072 + e * 2) in
  buf_byte(b, 199168 + c) == 1 ? acc :
  let qt = w21_2dc03c_rd_u32(b, 388) in
  let uc = w21_2dc03c_rd_u32(b, 376) in
  let w0 = buf_set_byte(b, 199168 + c, 1) in
  let w1 = w21_2dc03c_wr_u32(b, 196608 + qt * 4, c) in
  let w2 = w21_2dc03c_wr_u32(b, 388, qt + 1) in
  let w3 = w21_2dc03c_wr_u32(b, 200704 + uc * 4, c) in
  let w4 = w21_2dc03c_wr_u32(b, 376, uc + 1) in
  acc + (w0 + w1 + w2 + w3 + w4) * 0;

/// Bfs up pop (acc, k, b) -> int.
fn bfs_up_pop(acc:int, k:int, b:int) -> int =
  let qh = w21_2dc03c_rd_u32(b, 384) in
  let qt = w21_2dc03c_rd_u32(b, 388) in
  qh >= qt ? acc :
  let cur = w21_2dc03c_rd_u32(b, 196608 + qh * 4) in
  let u0 = w21_2dc03c_wr_u32(b, 384, qh + 1) in
  let u1 = w21_2dc03c_wr_u32(b, 436, cur) in
  iterate(bfs_up_push, w21_2dc03c_rd_u32(b, 312) + (u0 + u1) * 0, 0, b);

/// Bfs dn push (acc, e, b) -> int.
fn bfs_dn_push(acc:int, e:int, b:int) -> int =
  let cur = w21_2dc03c_rd_u32(b, 436) in
  w21_2dc03c_rd_u16(b, 131072 + e * 2) != cur ? acc :
  let c = w21_2dc03c_rd_u16(b, 147456 + e * 2) in
  buf_byte(b, 199680 + c) == 1 ? acc :
  let qt = w21_2dc03c_rd_u32(b, 388) in
  let dc = w21_2dc03c_rd_u32(b, 380) in
  let w0 = buf_set_byte(b, 199680 + c, 1) in
  let w1 = w21_2dc03c_wr_u32(b, 196608 + qt * 4, c) in
  let w2 = w21_2dc03c_wr_u32(b, 388, qt + 1) in
  let w3 = w21_2dc03c_wr_u32(b, 202752 + dc * 4, c) in
  let w4 = w21_2dc03c_wr_u32(b, 380, dc + 1) in
  acc + (w0 + w1 + w2 + w3 + w4) * 0;

/// Bfs dn pop (acc, k, b) -> int.
fn bfs_dn_pop(acc:int, k:int, b:int) -> int =
  let qh = w21_2dc03c_rd_u32(b, 384) in
  let qt = w21_2dc03c_rd_u32(b, 388) in
  qh >= qt ? acc :
  let cur = w21_2dc03c_rd_u32(b, 196608 + qh * 4) in
  let u0 = w21_2dc03c_wr_u32(b, 384, qh + 1) in
  let u1 = w21_2dc03c_wr_u32(b, 436, cur) in
  iterate(bfs_dn_push, w21_2dc03c_rd_u32(b, 312) + (u0 + u1) * 0, 0, b);

// Output helpers for callers/callees/csv
effect(write, mmap)
/// Emit callers step (acc, e, b) -> int.
fn emit_callers_step(acc:int, e:int, b:int) -> int =
  let fi = w21_2dc03c_rd_u32(b, 428) in
  w21_2dc03c_rd_u16(b, 147456 + e * 2) != fi ? acc :
  let c = w21_2dc03c_rd_u16(b, 131072 + e * 2) in
  let ca = w22_gs_xray_map_2dc03c_fn_addr(c) in
  let sep = acc > 0 ? sys_write(1, ",", 1) : 0 in
  let w = w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, ca), w21_2dc03c_rd_u32(b, ca + 4)) in
  acc + 1 + (sep + w) * 0;

effect(write, mmap)
/// Emit callees step (acc, e, b) -> int.
fn emit_callees_step(acc:int, e:int, b:int) -> int =
  let fi = w21_2dc03c_rd_u32(b, 428) in
  w21_2dc03c_rd_u16(b, 131072 + e * 2) != fi ? acc :
  let c = w21_2dc03c_rd_u16(b, 147456 + e * 2) in
  let ca = w22_gs_xray_map_2dc03c_fn_addr(c) in
  let sep = acc > 0 ? sys_write(1, ",", 1) : 0 in
  let w = w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, ca), w21_2dc03c_rd_u32(b, ca + 4)) in
  acc + 1 + (sep + w) * 0;

effect(write, mmap)
/// Emit jcallers step (acc, e, b) -> int.
fn emit_jcallers_step(acc:int, e:int, b:int) -> int =
  let fi = w21_2dc03c_rd_u32(b, 428) in
  w21_2dc03c_rd_u16(b, 147456 + e * 2) != fi ? acc :
  let c = w21_2dc03c_rd_u16(b, 131072 + e * 2) in
  let ca = w22_gs_xray_map_2dc03c_fn_addr(c) in
  let sep = acc > 0 ? sys_write(1, ",", 1) : 0 in
  let q0 = sys_write(1, "\"", 1) in
  let w = w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, ca), w21_2dc03c_rd_u32(b, ca + 4)) in
  let q1 = sys_write(1, "\"", 1) in
  acc + 1 + (sep + q0 + w + q1) * 0;

effect(write, mmap)
/// Emit jcallees step (acc, e, b) -> int.
fn emit_jcallees_step(acc:int, e:int, b:int) -> int =
  let fi = w21_2dc03c_rd_u32(b, 428) in
  w21_2dc03c_rd_u16(b, 131072 + e * 2) != fi ? acc :
  let c = w21_2dc03c_rd_u16(b, 147456 + e * 2) in
  let ca = w22_gs_xray_map_2dc03c_fn_addr(c) in
  let sep = acc > 0 ? sys_write(1, ",", 1) : 0 in
  let q0 = sys_write(1, "\"", 1) in
  let w = w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, ca), w21_2dc03c_rd_u32(b, ca + 4)) in
  let q1 = sys_write(1, "\"", 1) in
  acc + 1 + (sep + q0 + w + q1) * 0;

effect(write, mmap)
/// Emit jcsv step (acc, k, b) -> int.
fn emit_jcsv_step(acc:int, k:int, b:int) -> int =
  let done = acc / 4194304 in
  let pos = acc % 4194304 in
  let endp = w21_2dc03c_rd_u32(b, 432) in
  done == 1 ? acc :
  pos >= endp ? (4194304 + pos) :
  let cm = w22_gs_xray_map_2dc03c_find_ch(b, pos, endp, 44) in
  let se = cm < 0 ? endp : cm in
  let sep = w21_2dc03c_rd_u32(b, 424) > 0 ? sys_write(1, ",", 1) : 0 in
  let u0 = w21_2dc03c_wr_u32(b, 424, 1) in
  let q0 = sys_write(1, "\"", 1) in
  let w = w22_gs_xray_map_2dc03c_wr_jesc(1, b, pos, se - pos) in
  let q1 = sys_write(1, "\"", 1) in
  (cm < 0 ? endp : cm + 1) + (sep + u0 + q0 + w + q1) * 0;

effect(write, mmap)
/// Emit jcsv (b, off, len) -> int.
fn emit_jcsv(b:int, off:int, len:int) -> int =
  let o = sys_write(1, "[", 1) in
  let u0 = w21_2dc03c_wr_u32(b, 424, 0) in
  let u1 = w21_2dc03c_wr_u32(b, 432, off + len) in
  let m = len > 0 ? iterate(emit_jcsv_step, 128 + (u0 + u1) * 0, off, b) : 0 in
  let c = sys_write(1, "]", 1) in
  o + m * 0 + c;

effect(write, mmap)
/// Emit jorder step (acc, i, b) -> int.
fn emit_jorder_step(acc:int, i:int, b:int) -> int =
  let arr_base = w21_2dc03c_rd_u32(b, 448) in
  let fi = w21_2dc03c_rd_u32(b, arr_base + i * 4) in
  let fa = w22_gs_xray_map_2dc03c_fn_addr(fi) in
  let sep = i > 0 ? sys_write(1, ",", 1) : 0 in
  let q0 = sys_write(1, "\"", 1) in
  let w = w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, fa), w21_2dc03c_rd_u32(b, fa + 4)) in
  let q1 = sys_write(1, "\"", 1) in
  acc + sep + q0 + w + q1;

effect(write, mmap)
/// Emit order step (acc, i, b) -> int.
fn emit_order_step(acc:int, i:int, b:int) -> int =
  let arr_base = w21_2dc03c_rd_u32(b, 448) in
  let fi = w21_2dc03c_rd_u32(b, arr_base + i * 4) in
  let fa = w22_gs_xray_map_2dc03c_fn_addr(fi) in
  let sep = i > 0 ? sys_write(1, ",", 1) : 0 in
  let w = w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, fa), w21_2dc03c_rd_u32(b, fa + 4)) in
  acc + sep + w;

// Map text emitters
effect(write, mmap)
/// Emit map blk step (acc, i, b) -> int.
fn emit_map_blk_step(acc:int, i:int, b:int) -> int =
  let kind = w21_2dc03c_rd_u32(b, 480) in
  let ba = blk_addr(kind, i) in
  let s0 = sys_write(1, "  ", 2) in
  let w0 = w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, ba), w21_2dc03c_rd_u32(b, ba + 4)) in
  let s1 = kind == 0 ? sys_write(1, ": ", 2) : sys_write(1, " { ", 3) in
  let w1 = w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, ba + 8), w21_2dc03c_rd_u32(b, ba + 12)) in
  let s2 = kind == 0 ? sys_write(1, "\n", 1) : sys_write(1, " }\n", 3) in
  acc + s0 + w0 + s1 + w1 + s2;

effect(write, mmap)
/// Emit map law txt step (acc, i, b) -> int.
fn emit_map_law_txt_step(acc:int, i:int, b:int) -> int =
  let ba = blk_addr(4, i) in
  let la = law_addr(i) in
  let p0 = sys_write(1, "  law ", 6) in
  let p1 = w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, ba), w21_2dc03c_rd_u32(b, ba + 4)) in
  let p2 = sys_write(1, " -> binds ", 10) in
  let p3 = w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, la), w21_2dc03c_rd_u32(b, la + 4)) in
  let p4 = sys_write(1, " (witnesses=", 12) in
  let p5 = wr_uint(1, b, w21_2dc03c_rd_u32(b, la + 32)) in
  let p6 = sys_write(1, ")\n", 2) in
  let wl = w21_2dc03c_rd_u32(b, la + 12) in
  let p7 = wl > 0 ? (sys_write(1, "    when:   ", 12) + w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, la + 8), wl) + sys_write(1, "\n", 1)) : 0 in
  let ml = w21_2dc03c_rd_u32(b, la + 20) in
  let p8 = ml > 0 ? (sys_write(1, "    must:   ", 12) + w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, la + 16), ml) + sys_write(1, "\n", 1)) : 0 in
  let fl = w21_2dc03c_rd_u32(b, la + 28) in
  let p9 = fl > 0 ? (sys_write(1, "    forbid: ", 12) + w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, la + 24), fl) + sys_write(1, "\n", 1)) : 0 in
  acc + p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

/// Count callers step (acc, e, b) -> int.
fn count_callers_step(acc:int, e:int, b:int) -> int =
  w21_2dc03c_rd_u16(b, 147456 + e * 2) == w21_2dc03c_rd_u32(b, 428) ? (acc + 1) : acc;

/// Count callees step (acc, e, b) -> int.
fn count_callees_step(acc:int, e:int, b:int) -> int =
  w21_2dc03c_rd_u16(b, 131072 + e * 2) == w21_2dc03c_rd_u32(b, 428) ? (acc + 1) : acc;

effect(write, mmap)
/// Emit map fn txt step (acc, i, b) -> int.
fn emit_map_fn_txt_step(acc:int, i:int, b:int) -> int =
  let fa = w22_gs_xray_map_2dc03c_fn_addr(i) in
  let p0 = sys_write(1, "  fn ", 5) in
  let p1 = w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, fa), w21_2dc03c_rd_u32(b, fa + 4)) in
  let nl = w21_2dc03c_rd_u32(b, fa + 20) in
  let p2 = nl > 0 ? (sys_write(1, " [node:", 7) + w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, fa + 16), nl) + sys_write(1, "]", 1)) : 0 in
  let el = w21_2dc03c_rd_u32(b, fa + 28) in
  let p3 = el > 0 ? (sys_write(1, " [effect:", 9) + w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, fa + 24), el) + sys_write(1, "]", 1)) : 0 in
  let ll = w21_2dc03c_rd_u32(b, fa + 44) in
  let p4 = ll > 0 ? (sys_write(1, " [LAWS:", 7) + w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, fa + 40), ll) + sys_write(1, "]", 1)) : 0 in
  let p5 = sys_write(1, "\n", 1) in
  let u = w21_2dc03c_wr_u32(b, 428, i) in
  let has_cr = iterate(count_callers_step, w21_2dc03c_rd_u32(b, 312) + u * 0, 0, b) in
  let p6 = has_cr > 0 ? (sys_write(1, "    <- callers: ", 16) + iterate(emit_callers_step, w21_2dc03c_rd_u32(b, 312), 0, b) + sys_write(1, "\n", 1)) : 0 in
  let has_ce = iterate(count_callees_step, w21_2dc03c_rd_u32(b, 312), 0, b) in
  let p7 = has_ce > 0 ? (sys_write(1, "    -> callees: ", 16) + iterate(emit_callees_step, w21_2dc03c_rd_u32(b, 312), 0, b) + sys_write(1, "\n", 1)) : 0 in
  acc + p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7;

// Map JSON emitters
effect(write, mmap)
/// Emit jblk step (acc, i, b) -> int.
fn emit_jblk_step(acc:int, i:int, b:int) -> int =
  let kind = w21_2dc03c_rd_u32(b, 480) in
  let ba = blk_addr(kind, i) in
  let sep = i > 0 ? sys_write(1, ",", 1) : 0 in
  let p0 = sys_write(1, "{\"name\":\"", 9) in
  let p1 = w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, ba), w21_2dc03c_rd_u32(b, ba + 4)) in
  let p2 = sys_write(1, "\",\"body\":\"", 10) in
  let p3 = w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, ba + 8), w21_2dc03c_rd_u32(b, ba + 12)) in
  let p4 = sys_write(1, "\"}", 2) in
  acc + sep + p0 + p1 + p2 + p3 + p4;

effect(write, mmap)
/// Emit jlaw step (acc, i, b) -> int.
fn emit_jlaw_step(acc:int, i:int, b:int) -> int =
  let ba = blk_addr(4, i) in
  let la = law_addr(i) in
  let sep = i > 0 ? sys_write(1, ",", 1) : 0 in
  let p0 = sys_write(1, "{\"name\":\"", 9) + w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, ba), w21_2dc03c_rd_u32(b, ba + 4)) in
  let p1 = sys_write(1, "\",\"binds\":\"", 11) + w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, la), w21_2dc03c_rd_u32(b, la + 4)) in
  let p2 = sys_write(1, "\",\"when\":\"", 10) + w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, la + 8), w21_2dc03c_rd_u32(b, la + 12)) in
  let p3 = sys_write(1, "\",\"must\":\"", 10) + w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, la + 16), w21_2dc03c_rd_u32(b, la + 20)) in
  let p4 = sys_write(1, "\",\"forbid\":\"", 12) + w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, la + 24), w21_2dc03c_rd_u32(b, la + 28)) in
  let p5 = sys_write(1, "\",\"witnesses\":", 14) + wr_uint(1, b, w21_2dc03c_rd_u32(b, la + 32)) + sys_write(1, "}", 1) in
  acc + sep + p0 + p1 + p2 + p3 + p4 + p5;

effect(write, mmap)
/// Emit jfn step (acc, i, b) -> int.
fn emit_jfn_step(acc:int, i:int, b:int) -> int =
  let fa = w22_gs_xray_map_2dc03c_fn_addr(i) in
  let u = w21_2dc03c_wr_u32(b, 428, i) in
  let sep = i > 0 ? sys_write(1, ",", 1) : 0 in
  let p0 = sys_write(1, "{\"name\":\"", 9) + w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, fa), w21_2dc03c_rd_u32(b, fa + 4)) in
  let p1 = sys_write(1, "\",\"node\":\"", 10) + w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, fa + 16), w21_2dc03c_rd_u32(b, fa + 20)) in
  let p2 = sys_write(1, "\",\"effect\":\"", 12) + w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, fa + 24), w21_2dc03c_rd_u32(b, fa + 28)) in
  let p3 = sys_write(1, "\",\"callers\":[", 13) + iterate(emit_jcallers_step, w21_2dc03c_rd_u32(b, 312) + u * 0, 0, b) + sys_write(1, "]", 1) in
  let p4 = sys_write(1, ",\"callees\":[", 12) + iterate(emit_jcallees_step, w21_2dc03c_rd_u32(b, 312), 0, b) + sys_write(1, "]", 1) in
  let p5 = sys_write(1, ",\"laws\":", 8) + emit_jcsv(b, w21_2dc03c_rd_u32(b, fa + 40), w21_2dc03c_rd_u32(b, fa + 44)) + sys_write(1, "}", 1) in
  acc + sep + p0 + p1 + p2 + p3 + p4 + p5;

// Impact law collector (checks if binds fn is in bfs_vis_up @ 199168)
effect(write, mmap)
/// Emit imp law txt step (acc, i, b) -> int.
fn emit_imp_law_txt_step(acc:int, i:int, b:int) -> int =
  let la = law_addr(i) in
  let bno = w21_2dc03c_rd_u32(b, la) in
  let bnl = w21_2dc03c_rd_u32(b, la + 4) in
  let fi = bnl > 0 ? w21_2dc03c_find_fn(b, bno, bnl) : (0 - 1) in
  (fi < 0 || buf_byte(b, 199168 + fi) == 0) ? acc :
  let ba = blk_addr(4, i) in
  let p0 = sys_write(1, "    [LAW ", 9) + w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, ba), w21_2dc03c_rd_u32(b, ba + 4)) in
  let p1 = sys_write(1, "] binds=", 8) + w22_gs_xray_map_2dc03c_wr_slice(1, b, bno, bnl) in
  let wl = w21_2dc03c_rd_u32(b, la + 12) in
  let p2 = wl > 0 ? (sys_write(1, " | when: ", 9) + w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, la + 8), wl)) : 0 in
  let ml = w21_2dc03c_rd_u32(b, la + 20) in
  let p3 = ml > 0 ? (sys_write(1, " | must: ", 9) + w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, la + 16), ml)) : 0 in
  let fl = w21_2dc03c_rd_u32(b, la + 28) in
  let p4 = fl > 0 ? (sys_write(1, " | forbid: ", 11) + w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, la + 24), fl)) : 0 in
  let p5 = sys_write(1, " (witnesses=", 12) + wr_uint(1, b, w21_2dc03c_rd_u32(b, la + 32)) + sys_write(1, ")\n", 2) in
  acc + p0 + p1 + p2 + p3 + p4 + p5;

effect(write, mmap)
/// Emit imp law csv step (acc, i, b) -> int.
fn emit_imp_law_csv_step(acc:int, i:int, b:int) -> int =
  let la = law_addr(i) in
  let bno = w21_2dc03c_rd_u32(b, la) in
  let bnl = w21_2dc03c_rd_u32(b, la + 4) in
  let fi = bnl > 0 ? w21_2dc03c_find_fn(b, bno, bnl) : (0 - 1) in
  (fi < 0 || buf_byte(b, 199168 + fi) == 0) ? acc :
  let ba = blk_addr(4, i) in
  let sep = acc > 0 ? sys_write(1, ",", 1) : 0 in
  let j = w21_2dc03c_rd_u32(b, 260) in
  let w = j == 1 ?
    (sys_write(1, "\"", 1) + w22_gs_xray_map_2dc03c_wr_jesc(1, b, w21_2dc03c_rd_u32(b, ba), w21_2dc03c_rd_u32(b, ba + 4)) + sys_write(1, "\"", 1)) :
    w22_gs_xray_map_2dc03c_wr_slice(1, b, w21_2dc03c_rd_u32(b, ba), w21_2dc03c_rd_u32(b, ba + 4)) in
  acc + 1 + (sep + w) * 0;

/// Count imp laws step (acc, i, b) -> int.
fn count_imp_laws_step(acc:int, i:int, b:int) -> int =
  let la = law_addr(i) in
  let bno = w21_2dc03c_rd_u32(b, la) in
  let bnl = w21_2dc03c_rd_u32(b, la + 4) in
  let fi = bnl > 0 ? w21_2dc03c_find_fn(b, bno, bnl) : (0 - 1) in
  (fi >= 0 && buf_byte(b, 199168 + fi) == 1) ? (acc + 1) : acc;

effect(write, exit_group, mmap)
/// Emit impact (b) -> int.
fn emit_impact(b:int) -> int =
  let to = w21_2dc03c_rd_u32(b, 392) in
  let tl = w21_2dc03c_rd_u32(b, 396) in
  let fi = w21_2dc03c_find_fn(b, to, tl) in
  fi < 0 ? (
    let e0 = sys_write(2, "GS_XRAY_ERROR: symbol not found: ", 33) in
    let e1 = w22_gs_xray_map_2dc03c_wr_slice(2, b, to, tl) in
    let e2 = sys_write(2, "\n", 1) in
    sys_exit(1 + (e0 + e1 + e2) * 0)
  ) :
  let w0 = buf_set_byte(b, 199168 + fi, 1) in
  let w1 = w21_2dc03c_wr_u32(b, 384, 0) in
  let w2 = w21_2dc03c_wr_u32(b, 388, 0) in
  let w3 = w21_2dc03c_wr_u32(b, 376, 0) in
  let w4 = w21_2dc03c_wr_u32(b, 436, fi) in
  let p0 = iterate(bfs_up_push, w21_2dc03c_rd_u32(b, 312) + (w0 + w1 + w2 + w3 + w4) * 0, 0, b) in
  let r0 = iterate(bfs_up_pop, 512 + p0 * 0, 0, b) in
  let d0 = buf_set_byte(b, 199680 + fi, 1) in
  let d1 = w21_2dc03c_wr_u32(b, 384, 0) in
  let d2 = w21_2dc03c_wr_u32(b, 388, 0) in
  let d3 = w21_2dc03c_wr_u32(b, 380, 0) in
  let d4 = w21_2dc03c_wr_u32(b, 436, fi) in
  let q0 = iterate(bfs_dn_push, w21_2dc03c_rd_u32(b, 312) + (r0 + d0 + d1 + d2 + d3 + d4) * 0, 0, b) in
  let r1 = iterate(bfs_dn_pop, 512 + q0 * 0, 0, b) in
  let b1 = b + r1 * 0 in
  let fa = w22_gs_xray_map_2dc03c_fn_addr(fi) in
  let en = w21_2dc03c_rd_u32(b1, 400) in
  let el = w21_2dc03c_rd_u32(b1, 404) in
  let no = w21_2dc03c_rd_u32(b1, fa + 16) in
  let nl = w21_2dc03c_rd_u32(b1, fa + 20) in
  let ifl = w21_2dc03c_rd_u32(b1, fa + 56) in
  let j = w21_2dc03c_rd_u32(b1, 260) in
  let uc = w21_2dc03c_rd_u32(b1, 376) in
  let dc = w21_2dc03c_rd_u32(b1, 380) in
  let lc = iterate(count_imp_laws_step, bcount_get(b1, 4), 0, b1) in
  let ufi = w21_2dc03c_wr_u32(b1, 428, fi) in
  j == 1 ? (
    let o0 = sys_write(1, "{\"ok\":true,\"mode\":\"impact\",\"entry\":\"", 36) in
    let o0b = w22_gs_xray_map_2dc03c_wr_jesc(1, b1, en, el) in
    let o1 = sys_write(1, "\",\"symbol\":\"", 12) + w22_gs_xray_map_2dc03c_wr_jesc(1, b1, to, tl) in
    let o2 = sys_write(1, "\",\"signature\":\"", 15) + w22_gs_xray_map_2dc03c_wr_jesc(1, b1, w21_2dc03c_rd_u32(b1, fa + 8), w21_2dc03c_rd_u32(b1, fa + 12)) in
    let o3 = sys_write(1, "\",\"node\":\"", 10) + (nl > 0 ? w22_gs_xray_map_2dc03c_wr_jesc(1, b1, no, nl) : ifl == 1 ? w22_gs_xray_map_2dc03c_wr_jesc(1, b1, w21_2dc03c_rd_u32(b1, fa + 48), w21_2dc03c_rd_u32(b1, fa + 52)) : ifl == 2 ? sys_write(1, "Shared", 6) : 0) in
    let o4 = sys_write(1, "\",\"node_source\":\"", 17) + (nl > 0 ? sys_write(1, "explicit", 8) : ifl > 0 ? sys_write(1, "inferred", 8) : sys_write(1, "unassigned", 10)) in
    let o5 = sys_write(1, "\",\"effect\":\"", 12) + w22_gs_xray_map_2dc03c_wr_jesc(1, b1, w21_2dc03c_rd_u32(b1, fa + 24), w21_2dc03c_rd_u32(b1, fa + 28)) in
    let o6 = sys_write(1, "\",\"direct_callers\":[", 20) + iterate(emit_jcallers_step, w21_2dc03c_rd_u32(b1, 312) + (ufi + o0 + o0b + o1 + o2 + o3 + o4 + o5) * 0, 0, b1) + sys_write(1, "]", 1) in
    let o7a = w21_2dc03c_wr_u32(b1, 448, 200704) in
    let o7 = sys_write(1, ",\"transitive_callers\":[", 23) + iterate(emit_jorder_step, uc + (o6 + o7a) * 0, 0, b1) + sys_write(1, "]", 1) in
    let o8 = sys_write(1, ",\"direct_callees\":[", 19) + iterate(emit_jcallees_step, w21_2dc03c_rd_u32(b1, 312) + o7 * 0, 0, b1) + sys_write(1, "]", 1) in
    let o9a = w21_2dc03c_wr_u32(b1, 448, 202752) in
    let o9 = sys_write(1, ",\"transitive_callees\":[", 23) + iterate(emit_jorder_step, dc + (o8 + o9a) * 0, 0, b1) + sys_write(1, "]", 1) in
    let oa = sys_write(1, ",\"direct_laws\":", 15) + emit_jcsv(b1 + o9 * 0, w21_2dc03c_rd_u32(b1, fa + 40), w21_2dc03c_rd_u32(b1, fa + 44)) in
    let ob = sys_write(1, ",\"impacted_laws\":[", 18) + iterate(emit_imp_law_csv_step, bcount_get(b1, 4) + oa * 0, 0, b1) + sys_write(1, "]}\n", 3) in
    sys_exit((o0 + o0b + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + oa + ob) * 0)
  ) : (
    let o0 = sys_write(1, "=== GS IMPACT: ", 15) + w22_gs_xray_map_2dc03c_wr_slice(1, b1, to, tl) + sys_write(1, " (", 2) + w22_gs_xray_map_2dc03c_wr_slice(1, b1, en, el) + sys_write(1, ") ===\n", 6) in
    let o1 = sys_write(1, "  signature:          ", 22) + w22_gs_xray_map_2dc03c_wr_slice(1, b1, w21_2dc03c_rd_u32(b1, fa + 8), w21_2dc03c_rd_u32(b1, fa + 12)) + sys_write(1, "\n", 1) in
    let o2 = sys_write(1, "  topology_node:      ", 22) + (nl > 0 ? (w22_gs_xray_map_2dc03c_wr_slice(1, b1, no, nl) + sys_write(1, " (explicit)\n", 12)) : ifl == 1 ? (w22_gs_xray_map_2dc03c_wr_slice(1, b1, w21_2dc03c_rd_u32(b1, fa + 48), w21_2dc03c_rd_u32(b1, fa + 52)) + sys_write(1, " (inferred)\n", 12)) : ifl == 2 ? sys_write(1, "Shared (inferred)\n", 18) : sys_write(1, "(unassigned)\n", 13)) in
    let o3 = sys_write(1, "  effect:             ", 22) + (w21_2dc03c_rd_u32(b1, fa + 28) > 0 ? w22_gs_xray_map_2dc03c_wr_slice(1, b1, w21_2dc03c_rd_u32(b1, fa + 24), w21_2dc03c_rd_u32(b1, fa + 28)) : sys_write(1, "(pure/default)", 14)) + sys_write(1, "\n", 1) in
    let has_cr = iterate(count_callers_step, w21_2dc03c_rd_u32(b1, 312) + (ufi + o0 + o1 + o2 + o3) * 0, 0, b1) in
    let o4 = sys_write(1, "  direct_callers:     ", 22) + (has_cr > 0 ? iterate(emit_callers_step, w21_2dc03c_rd_u32(b1, 312), 0, b1) : sys_write(1, "(none)", 6)) + sys_write(1, "\n", 1) in
    let o5a = w21_2dc03c_wr_u32(b1, 448, 200704) in
    let o5 = sys_write(1, "  transitive_callers: ", 22) + (uc > 0 ? iterate(emit_order_step, uc + (o4 + o5a) * 0, 0, b1) : sys_write(1, "(none)", 6)) + sys_write(1, "\n", 1) in
    let has_ce = iterate(count_callees_step, w21_2dc03c_rd_u32(b1, 312) + o5 * 0, 0, b1) in
    let o6 = sys_write(1, "  direct_callees:     ", 22) + (has_ce > 0 ? iterate(emit_callees_step, w21_2dc03c_rd_u32(b1, 312), 0, b1) : sys_write(1, "(none)", 6)) + sys_write(1, "\n", 1) in
    let o7a = w21_2dc03c_wr_u32(b1, 448, 202752) in
    let o7 = sys_write(1, "  transitive_callees: ", 22) + (dc > 0 ? iterate(emit_order_step, dc + (o6 + o7a) * 0, 0, b1) : sys_write(1, "(none)", 6)) + sys_write(1, "\n", 1) in
    let o8 = sys_write(1, "  impacted_laws:      ", 22) + (lc > 0 ? iterate(emit_imp_law_csv_step, bcount_get(b1, 4) + o7 * 0, 0, b1) : sys_write(1, "(none)", 6)) + sys_write(1, "\n", 1) in
    let o9 = lc > 0 ? iterate(emit_imp_law_txt_step, bcount_get(b1, 4) + o8 * 0, 0, b1) : 0 in
    sys_exit((o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9) * 0)
  );

effect(write, exit_group, mmap)
/// Emit map (b) -> int.
fn emit_map(b:int) -> int =
  let j = w21_2dc03c_rd_u32(b, 260) in
  let en = w21_2dc03c_rd_u32(b, 400) in
  let el = w21_2dc03c_rd_u32(b, 404) in
  let ct = bcount_get(b, 0) in
  let ce = bcount_get(b, 1) in
  let cr = bcount_get(b, 2) in
  let cm = bcount_get(b, 3) in
  let cl = bcount_get(b, 4) in
  let cf = w21_2dc03c_rd_u32(b, 276) in
  j == 1 ? (
    let o0 = sys_write(1, "{\"ok\":true,\"mode\":\"xray\",\"entry\":\"", 34) + w22_gs_xray_map_2dc03c_wr_jesc(1, b, en, el) in
    let o1 = sys_write(1, "\",\"counts\":{\"topologies\":", 25) + wr_uint(1, b, ct) + sys_write(1, ",\"enums\":", 9) + wr_uint(1, b, ce) + sys_write(1, ",\"records\":", 11) + wr_uint(1, b, cr) + sys_write(1, ",\"machines\":", 12) + wr_uint(1, b, cm) + sys_write(1, ",\"laws\":", 8) + wr_uint(1, b, cl) + sys_write(1, ",\"functions\":", 13) + wr_uint(1, b, cf) + sys_write(1, "},", 2) in
    let o2 = sys_write(1, "\"enums\":[", 9) + (w21_2dc03c_wr_u32(b, 480, 1) * 0 + iterate(emit_jblk_step, ce, 0, b)) + sys_write(1, "]", 1) in
    let o3 = sys_write(1, ",\"machines\":[", 13) + (w21_2dc03c_wr_u32(b, 480, 3) * 0 + iterate(emit_jblk_step, cm, 0, b)) + sys_write(1, "]", 1) in
    let o4 = sys_write(1, ",\"topologies\":[", 15) + (w21_2dc03c_wr_u32(b, 480, 0) * 0 + iterate(emit_jblk_step, ct, 0, b)) + sys_write(1, "]", 1) in
    let o5 = sys_write(1, ",\"laws\":[", 9) + iterate(emit_jlaw_step, cl, 0, b) + sys_write(1, "]", 1) in
    let o6 = sys_write(1, ",\"functions\":[", 14) + iterate(emit_jfn_step, cf, 0, b) + sys_write(1, "]}\n", 3) in
    sys_exit((o0 + o1 + o2 + o3 + o4 + o5 + o6) * 0)
  ) : (
    let o0 = sys_write(1, "=== GS ZERO-MD PROGRAM X-RAY: ", 30) + w22_gs_xray_map_2dc03c_wr_slice(1, b, en, el) + sys_write(1, " ===\n", 5) in
    let o1 = sys_write(1, "Summary: topologies=", 20) + wr_uint(1, b, ct) + sys_write(1, " enums=", 7) + wr_uint(1, b, ce) + sys_write(1, " records=", 9) + wr_uint(1, b, cr) + sys_write(1, " machines=", 10) + wr_uint(1, b, cm) + sys_write(1, " laws=", 6) + wr_uint(1, b, cl) + sys_write(1, " functions=", 11) + wr_uint(1, b, cf) + sys_write(1, "\n", 1) in
    let o2 = ct > 0 ? (sys_write(1, "\n[TOPOLOGY]\n", 12) + (w21_2dc03c_wr_u32(b, 480, 0) * 0 + iterate(emit_map_blk_step, ct, 0, b))) : 0 in
    let o3 = ce > 0 ? (sys_write(1, "\n[ENUMS]\n", 9) + (w21_2dc03c_wr_u32(b, 480, 1) * 0 + iterate(emit_map_blk_step, ce, 0, b))) : 0 in
    let o4 = cr > 0 ? (sys_write(1, "\n[RECORDS]\n", 11) + (w21_2dc03c_wr_u32(b, 480, 2) * 0 + iterate(emit_map_blk_step, cr, 0, b))) : 0 in
    let o5 = cm > 0 ? (sys_write(1, "\n[STATE MACHINES]\n", 18) + (w21_2dc03c_wr_u32(b, 480, 3) * 0 + iterate(emit_map_blk_step, cm, 0, b))) : 0 in
    let o6 = cl > 0 ? (sys_write(1, "\n[DOMAIN LAWS (INVARIANTS)]\n", 28) + iterate(emit_map_law_txt_step, cl, 0, b)) : 0 in
    let o7 = sys_write(1, "\n[FUNCTIONS & CALL GRAPH]\n", 26) + iterate(emit_map_fn_txt_step, cf, 0, b) in
    sys_exit((o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7) * 0)
  );

effect(openat, read, close, mmap)
/// Parse files step (acc, k, b) -> int.
fn parse_files_step(acc:int, k:int, b:int) -> int =
  let fp = cli_argv_ptr(5 + k) in
  w21_2dc03c_parse_file(b, fp);

effect(openat, read, write, close, mmap, exit_group)
/// Run xray (b, argc, is_imp) -> int.
fn run_xray(b:int, argc:int, is_imp:int) -> int =
  let pf = iterate(parse_files_step, argc - 5, 0, b) in
  let pl = parse_laws(b + pf * 0) in
  let cg = build_call_graph(b + pl * 0) in
  is_imp == 1 ? emit_impact(b + cg * 0) : emit_map(b + cg * 0);

effect(openat, read, write, close, mmap, exit_group)
/// Entry point for gs_xray_map.
fn main(x:int) -> int =
  let argc = cli_argc() + x * 0 in
  argc < 6 ? (let e = sys_write(2, "GS_XRAY_ERROR: bad args\n", 24) in sys_exit(2 + e * 0)) :
  let b = sys_mmap_rw(4194304) in
  let mp = cli_argv_ptr(1) in
  let is_imp = buf_byte(mp, 0) == 105 ? 1 : 0 in
  let jp = cli_argv_ptr(2) in
  let want_j = buf_byte(jp, 0) == 49 ? 1 : 0 in
  let ep = cli_argv_ptr(3) in
  let el = bslice_cstr_len(ep, 65536) in
  let eo = 524288 in
  let ce = copy_ptr_to_b(b, eo, ep, el) in
  let tp = cli_argv_ptr(4) in
  let tl = bslice_cstr_len(tp, 65536) in
  let to_off = 524288 + el + 1 in
  let ct = copy_ptr_to_b(b, to_off, tp, tl) in
  let u0 = w21_2dc03c_wr_u32(b, 256, is_imp) in
  let u1 = w21_2dc03c_wr_u32(b, 260, want_j) in
  let u2 = w21_2dc03c_wr_u32(b, 268, el + tl + 2) in
  let u3 = w21_2dc03c_wr_u32(b, 400, eo) in
  let u4 = w21_2dc03c_wr_u32(b, 404, el) in
  let u5 = w21_2dc03c_wr_u32(b, 392, to_off) in
  let u6 = w21_2dc03c_wr_u32(b, 396, tl) in
  run_xray(b + (ce + ct + u0 + u1 + u2 + u3 + u4 + u5 + u6) * 0, argc, is_imp);
