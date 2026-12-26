import "std/slice.gs"

// Pure-GS zero-libc semantic audit analyzer for gs-xray.sh audit (zero recursion).
// Usage: gs_xray_audit.elf <0|1> <file1> [file2 ...]

fn w21_9564ad_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn w21_9564ad_rd_u64(b:int, off:int) -> int =
  w21_9564ad_rd_u32(b, off) + w21_9564ad_rd_u32(b, off + 4) * 4294967296;

fn w21_9564ad_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

fn w29_xray_audit_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

fn w29_xray_audit_is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn w21_9564ad_is_alnum(c:int) -> int =
  (w29_xray_audit_is_alpha(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

fn w21_9564ad_copy_bb_step(acc:int, k:int, b:int) -> int =
  let dst = w21_9564ad_rd_u32(b, 296) in
  let src = w21_9564ad_rd_u32(b, 300) in
  buf_set_byte(b, dst + k, buf_byte(b, src + k));

fn w21_9564ad_copy_bb(b:int, dst:int, src:int, len:int) -> int =
  let u0 = w21_9564ad_wr_u32(b, 296, dst) in
  let u1 = w21_9564ad_wr_u32(b, 300, src) in
  iterate(w21_9564ad_copy_bb_step, len + (u0 + u1) * 0, 0, b);

fn w21_9564ad_eq_bb_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = w21_9564ad_rd_u32(b, 296) in
  let c = w21_9564ad_rd_u32(b, 300) in
  buf_byte(b, a + k) == buf_byte(b, c + k) ? 1 : 0;

fn w21_9564ad_eq_bb(b:int, a:int, alen:int, c:int, clen:int) -> int =
  alen != clen ? 0 :
  alen == 0 ? 1 :
  let u0 = w21_9564ad_wr_u32(b, 296, a) in
  let u1 = w21_9564ad_wr_u32(b, 300, c) in
  iterate(w21_9564ad_eq_bb_step, alen + (u0 + u1) * 0, 1, b);

fn w21_9564ad_pool_intern(b:int, src:int, len:int) -> int =
  let off = w21_9564ad_rd_u32(b, 268) in
  let base = 524288 in
  (off + len + 4 > 524288) ? (0 - 1) :
  let c = w21_9564ad_copy_bb(b, base + off, src, len) in
  let z = buf_set_byte(b, base + off + len, 0) in
  let u = w21_9564ad_wr_u32(b, 268, off + len + 1 + (c + z) * 0) in
  (base + off) + u * 0;

// Arena layout (2 MB mmap):
//   0..255: fstat
//   256..511: scalars
//     256: want_json
//     260: tot_files, 264: cov_files, 268: str_pos
//     272: tot_top, 276: tot_en, 280: tot_mc, 284: tot_lw, 288: tot_wt
//     292: tot_fn, 296..320: scratch
//     324: tot_nd, 328: tot_auto, 332: tot_tforb, 336: tot_uncov
//     340: cur_sz, 344: in_topo, 348: in_law, 352: cur_fn, 356: pnode_off, 360: pnode_len
//     364: tp, 368: en, 372: mc, 376: lw, 380: wt, 384: fn_cnt, 388: nd
//     392: forb_cnt, 396: node_cnt, 400: tforb, 404: auto_cnt, 408: uncov_cnt
//     412: fmt_v, 416: fmt_n
//     420: cur_file_idx, 424: cur_q_head, 428: cur_q_tail, 432: cur_n1
//     436: body_pool_pos
//   2048..3071: num_buf
//   4096..8191: fnode_names (64 nodes * 16B: off, len)
//   8192..16383: forb_tbl (256 edges * 8B: n1, n2)
//   16384..49151: fn_tbl (512 fns * 64B:
//     +0 name_off, +4 name_len, +8 node_id (0xFFFFFFFF=none),
//     +12 body_off, +16 body_len, +20 owner_id (0=unowned, 1+nid=node, 0xFFFFFFFE=Shared),
//     +24 cal_off, +28 cal_cnt)
//   49152..81919: call_edges (512*16 = 8192 u32 slots -> 32768 B; Wait: per-fn adjacency bitset!)
//   65536..98303: bfs_vis (512 B) + bfs_q (512*4 = 2048 B)
//   98304..131071: adj_bits (512 * 512 bits = 32768 B! 64 B per fn row!)
//   131072..393215: src_buf (256 KB)
//   524288..1048575: str_pool (512 KB, reset per file!)
//   1048576..2097151: body_pool (1 MB, reset per file!)

fn w21_9564ad_fmt_u_step(acc:int, k:int, b:int) -> int =
  let v = w21_9564ad_rd_u32(b, 412) in
  v == 0 ? acc :
  let w = buf_set_byte(b, 2048 + acc, 48 + (v % 10)) in
  let uv = w21_9564ad_wr_u32(b, 412, v / 10) in
  acc + 1 + (w + uv) * 0;

fn w21_9564ad_fmt_u_rev_step(acc:int, k:int, b:int) -> int =
  let n = w21_9564ad_rd_u32(b, 416) in
  let j = n - 1 - k in
  k >= j ? acc :
  let ci = buf_byte(b, 2048 + k) in
  let cj = buf_byte(b, 2048 + j) in
  let w0 = buf_set_byte(b, 2048 + k, cj) in
  let w1 = buf_set_byte(b, 2048 + j, ci) in
  acc + (w0 + w1) * 0;

fn w21_9564ad_fmt_u(b:int, v:int) -> int =
  v == 0 ? (
    let w = buf_set_byte(b, 2048, 48) in
    1 + w * 0
  ) : (
    let u0 = w21_9564ad_wr_u32(b, 412, v) in
    let n = iterate(w21_9564ad_fmt_u_step, 20 + u0 * 0, 0, b) in
    let u1 = w21_9564ad_wr_u32(b, 416, n) in
    let rv = iterate(w21_9564ad_fmt_u_rev_step, (n / 2) + u1 * 0, 0, b) in
    n + rv * 0
  );

effect(write, mmap)
fn w21_9564ad_wr_u(b:int, v:int) -> int =
  let n = w21_9564ad_fmt_u(b, v) in
  sys_write(1, b + 2048, n);

effect(write)
fn wr_spaces(n:int) -> int =
  n <= 0 ? 0 :
  let w = sys_write(1, " ", 1) in
  n == 1 ? w :
  w + (n >= 2 ? sys_write(1, " ", 1) : 0) +
  (n >= 3 ? sys_write(1, " ", 1) : 0) +
  (n >= 4 ? sys_write(1, " ", 1) : 0) +
  (n >= 5 ? sys_write(1, " ", 1) : 0) +
  (n >= 6 ? sys_write(1, " ", 1) : 0) +
  (n >= 7 ? sys_write(1, " ", 1) : 0) +
  (n >= 8 ? sys_write(1, " ", 1) : 0);

effect(write)
fn wr_sp_step(acc:int, k:int, d:int) -> int =
  acc + sys_write(1, " ", 1);

effect(write, mmap)
fn wr_pad_left(b:int, v:int, width:int) -> int =
  let n = w21_9564ad_fmt_u(b, v) in
  let sp = width > n ? iterate(wr_sp_step, width - n, 0, 0) : 0 in
  let w = sys_write(1, b + 2048, n) in
  sp + w;

effect(write, mmap)
fn wr_pad_right(b:int, v:int, width:int) -> int =
  let n = w21_9564ad_fmt_u(b, v) in
  let w = sys_write(1, b + 2048, n) in
  let sp = width > n ? iterate(wr_sp_step, width - n, 0, 0) : 0 in
  w + sp;

effect(write, mmap)
fn wr_jesc_byte(c:int) -> int =
  c == 92 ? sys_write(1, "\\\\", 2) :
  c == 34 ? sys_write(1, "\\\"", 2) :
  0;

effect(write)
fn w22_gs_xray_audit_9564ad_wr_jesc_step(acc:int, k:int, p:int) -> int =
  let c = buf_byte(p, k) in
  acc + ((c == 92 || c == 34) ? wr_jesc_byte(c) : sys_write(1, p + k, 1));

effect(write)
fn w22_gs_xray_audit_9564ad_wr_jesc(p:int, len:int) -> int =
  iterate(w22_gs_xray_audit_9564ad_wr_jesc_step, len, 0, p);

// Generic scanners on b+base
fn w21_9564ad_find_nl_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_9564ad_rd_u32(b, 296) in
  let endp = w21_9564ad_rd_u32(b, 308) in
  (p < endp && buf_byte(b, base + p) != 10) ? (p + 1) : (1048576 + p);

fn w21_9564ad_find_char_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_9564ad_rd_u32(b, 296) in
  let endp = w21_9564ad_rd_u32(b, 308) in
  let ch = w21_9564ad_rd_u32(b, 312) in
  (p < endp && buf_byte(b, base + p) != ch) ? (p + 1) : (1048576 + p);

fn w22_gs_xray_audit_9564ad_find_comment_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_9564ad_rd_u32(b, 296) in
  let endp = w21_9564ad_rd_u32(b, 308) in
  (p + 1 < endp && buf_byte(b, base + p) == 47 && buf_byte(b, base + p + 1) == 47) ? (1048576 + p) :
  p >= endp ? (1048576 + endp) : (p + 1);

fn w21_9564ad_trim_l_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_9564ad_rd_u32(b, 296) in
  let endp = w21_9564ad_rd_u32(b, 308) in
  (p < endp && w29_xray_audit_is_ws(buf_byte(b, base + p)) == 1) ? (p + 1) : (1048576 + p);

fn w21_9564ad_trim_r_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let e = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_9564ad_rd_u32(b, 296) in
  let startp = w21_9564ad_rd_u32(b, 304) in
  (e > startp && w29_xray_audit_is_ws(buf_byte(b, base + e - 1)) == 1) ? (e - 1) : (1048576 + e);

fn w21_9564ad_scan_ident_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_9564ad_rd_u32(b, 296) in
  let endp = w21_9564ad_rd_u32(b, 308) in
  (p < endp && w21_9564ad_is_alnum(buf_byte(b, base + p)) == 1) ? (p + 1) : (1048576 + p);

fn w21_9564ad_find_arrow_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_9564ad_rd_u32(b, 296) in
  let endp = w21_9564ad_rd_u32(b, 308) in
  (p + 1 < endp && buf_byte(b, base + p) == 45 && buf_byte(b, base + p + 1) == 62) ? (1048576 + p) :
  p >= endp ? (1048576 + endp) : (p + 1);

// Clear memory range [off, off+len)
fn w22_gs_xray_audit_9564ad_zero_step(acc:int, k:int, b:int) -> int =
  let off = w21_9564ad_rd_u32(b, 296) in
  buf_set_byte(b, off + k, 0);

fn w22_gs_xray_audit_9564ad_zero_range(b:int, off:int, len:int) -> int =
  let u = w21_9564ad_wr_u32(b, 296, off) in
  iterate(w22_gs_xray_audit_9564ad_zero_step, len + u * 0, 0, b);

// Node name table (max 64)
fn node_find_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let qoff = w21_9564ad_rd_u32(b, 316) in
  let qlen = w21_9564ad_rd_u32(b, 320) in
  let nb = 4096 + i * 16 in
  w21_9564ad_eq_bb(b, qoff, qlen, w21_9564ad_rd_u32(b, nb), w21_9564ad_rd_u32(b, nb + 4)) == 1 ? i : acc;

fn node_get_or_add(b:int, off:int, len:int) -> int =
  let cnt = w21_9564ad_rd_u32(b, 396) in
  let u0 = w21_9564ad_wr_u32(b, 316, off) in
  let u1 = w21_9564ad_wr_u32(b, 320, len) in
  let found = iterate(node_find_step, cnt + (u0 + u1) * 0, 0 - 1, b) in
  found >= 0 ? found :
  cnt >= 64 ? (0 - 1) :
  let noff = w21_9564ad_pool_intern(b, off, len) in
  let nb = 4096 + cnt * 16 in
  let w0 = w21_9564ad_wr_u32(b, nb, noff) in
  let w1 = w21_9564ad_wr_u32(b, nb + 4, len) in
  let w2 = w21_9564ad_wr_u32(b, 396, cnt + 1 + (w0 + w1) * 0) in
  cnt + w2 * 0;

// fn_tbl lookup (max 512)
fn fn_find_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let qoff = w21_9564ad_rd_u32(b, 316) in
  let qlen = w21_9564ad_rd_u32(b, 320) in
  let fb = 16384 + i * 64 in
  w21_9564ad_eq_bb(b, qoff, qlen, w21_9564ad_rd_u32(b, fb), w21_9564ad_rd_u32(b, fb + 4)) == 1 ? i : acc;

fn fn_find(b:int, off:int, len:int) -> int =
  let cnt = w21_9564ad_rd_u32(b, 384) in
  let u0 = w21_9564ad_wr_u32(b, 316, off) in
  let u1 = w21_9564ad_wr_u32(b, 320, len) in
  iterate(fn_find_step, cnt + (u0 + u1) * 0, 0 - 1, b);

// Append bytes to current fn body in body_pool @ 1048576
fn body_append(b:int, fid:int, src:int, len:int) -> int =
  let fb = 16384 + fid * 64 in
  let boff = w21_9564ad_rd_u32(b, fb + 12) in
  let blen = w21_9564ad_rd_u32(b, fb + 16) in
  let pos = w21_9564ad_rd_u32(b, 436) in
  let dst = (blen == 0) ? (1048576 + pos) : (boff + blen) in
  (dst + len + 2 >= 2097152) ? 0 :
  let ws = blen > 0 ? buf_set_byte(b, dst, 32) : 0 in
  let dst2 = blen > 0 ? (dst + 1) : dst in
  let c = w21_9564ad_copy_bb(b, dst2, src, len) in
  let w0 = blen == 0 ? w21_9564ad_wr_u32(b, fb + 12, dst) : 0 in
  let nlen = blen == 0 ? len : (blen + 1 + len) in
  let w1 = w21_9564ad_wr_u32(b, fb + 16, nlen + (ws + c + w0) * 0) in
  let w2 = w21_9564ad_wr_u32(b, 436, (dst2 + len) - 1048576) in
  (w1 + w2) * 0;

// Keyword checks
fn kw_is(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (len >= 5 && buf_byte(b, off) == c0 && buf_byte(b, off + 1) == c1 &&
   buf_byte(b, off + 2) == c2 && buf_byte(b, off + 3) == c3 && w29_xray_audit_is_ws(buf_byte(b, off + 4)) == 1) ? 1 : 0;

fn kw_law(b:int, off:int, len:int) -> int =
  (len >= 4 && buf_byte(b, off) == 108 && buf_byte(b, off + 1) == 97 && buf_byte(b, off + 2) == 119 && w29_xray_audit_is_ws(buf_byte(b, off + 3)) == 1) ? 1 : 0;

fn w22_gs_xray_audit_9564ad_kw_fn(b:int, off:int, len:int) -> int =
  (len >= 3 && buf_byte(b, off) == 102 && buf_byte(b, off + 1) == 110 && w29_xray_audit_is_ws(buf_byte(b, off + 2)) == 1) ? 1 : 0;

fn kw_topo(b:int, off:int, len:int) -> int =
  (len >= 9 && buf_byte(b, off) == 116 && buf_byte(b, off + 1) == 111 && buf_byte(b, off + 2) == 112 &&
   buf_byte(b, off + 3) == 111 && buf_byte(b, off + 4) == 108 && buf_byte(b, off + 5) == 111 &&
   buf_byte(b, off + 6) == 103 && buf_byte(b, off + 7) == 121 && w29_xray_audit_is_ws(buf_byte(b, off + 8)) == 1) ? 1 : 0;

fn kw_mach(b:int, off:int, len:int) -> int =
  (len >= 8 && buf_byte(b, off) == 109 && buf_byte(b, off + 1) == 97 && buf_byte(b, off + 2) == 99 &&
   buf_byte(b, off + 3) == 104 && buf_byte(b, off + 4) == 105 && buf_byte(b, off + 5) == 110 &&
   buf_byte(b, off + 6) == 101 && w29_xray_audit_is_ws(buf_byte(b, off + 7)) == 1) ? 1 : 0;

fn kw_forbid(b:int, off:int, len:int) -> int =
  (len >= 7 && buf_byte(b, off) == 102 && buf_byte(b, off + 1) == 111 && buf_byte(b, off + 2) == 114 &&
   buf_byte(b, off + 3) == 98 && buf_byte(b, off + 4) == 105 && buf_byte(b, off + 5) == 100 &&
   w29_xray_audit_is_ws(buf_byte(b, off + 6)) == 1) ? 1 : 0;

fn kw_node_attr(b:int, off:int, len:int) -> int =
  (len >= 5 && buf_byte(b, off) == 110 && buf_byte(b, off + 1) == 111 && buf_byte(b, off + 2) == 100 &&
   buf_byte(b, off + 3) == 101 && (buf_byte(b, off + 4) == 40 || w29_xray_audit_is_ws(buf_byte(b, off + 4)) == 1)) ? 1 : 0;

fn kw_effect_attr(b:int, off:int, len:int) -> int =
  (len >= 7 && buf_byte(b, off) == 101 && buf_byte(b, off + 1) == 102 && buf_byte(b, off + 2) == 102 &&
   buf_byte(b, off + 3) == 101 && buf_byte(b, off + 4) == 99 && buf_byte(b, off + 5) == 116 &&
   (buf_byte(b, off + 6) == 40 || w29_xray_audit_is_ws(buf_byte(b, off + 6)) == 1)) ? 1 : 0;

fn kw_witness(b:int, off:int, len:int) -> int =
  (len >= 8 && buf_byte(b, off) == 119 && buf_byte(b, off + 1) == 105 && buf_byte(b, off + 2) == 116 &&
   buf_byte(b, off + 3) == 110 && buf_byte(b, off + 4) == 101 && buf_byte(b, off + 5) == 115 &&
   buf_byte(b, off + 6) == 115) ? (
    let u0 = w21_9564ad_wr_u32(b, 296, off + 7) in
    let u1 = w21_9564ad_wr_u32(b, 308, len - 7) in
    let sp = (iterate(w21_9564ad_trim_l_step, 64 + (u0 + u1) * 0, 0, b)) % 1048576 in
    (sp < len - 7 && buf_byte(b, off + 7 + sp) == 58) ? 1 : 0
  ) : 0;

// Add forbid edge n1 -> n2 in forb_tbl @ 8192 (max 256)
fn add_forb(b:int, s0:int, s1:int) -> int =
  let u0 = w21_9564ad_wr_u32(b, 296, 131072) in
  let u1 = w21_9564ad_wr_u32(b, 308, s1) in
  let u2 = w21_9564ad_wr_u32(b, 312, 59) in
  let semi = (iterate(w21_9564ad_find_char_step, 256 + (u0 + u1 + u2) * 0, s0, b)) % 1048576 in
  let u3 = w21_9564ad_wr_u32(b, 308, semi) in
  let ap = (iterate(w21_9564ad_find_arrow_step, 256 + u3 * 0, s0, b)) % 1048576 in
  ap >= semi ? 0 :
  let u4 = w21_9564ad_wr_u32(b, 304, s0) in
  let l0 = (iterate(w21_9564ad_trim_l_step, 64 + u4 * 0, s0, b)) % 1048576 in
  let u5 = w21_9564ad_wr_u32(b, 308, ap) in
  let l1 = (iterate(w21_9564ad_trim_r_step, 64 + u5 * 0, ap, b)) % 1048576 in
  let u6 = w21_9564ad_wr_u32(b, 308, semi) in
  let r0 = (iterate(w21_9564ad_trim_l_step, 64 + u6 * 0, ap + 2, b)) % 1048576 in
  let u7 = w21_9564ad_wr_u32(b, 304, r0) in
  let r1 = (iterate(w21_9564ad_trim_r_step, 64 + u7 * 0, semi, b)) % 1048576 in
  let n1 = node_get_or_add(b, 131072 + l0, l1 - l0) in
  let n2 = node_get_or_add(b, 131072 + r0, r1 - r0) in
  let fc = w21_9564ad_rd_u32(b, 392) in
  (n1 < 0 || n2 < 0 || fc >= 256) ? 0 :
  let w0 = w21_9564ad_wr_u32(b, 8192 + fc * 8, n1) in
  let w1 = w21_9564ad_wr_u32(b, 8192 + fc * 8 + 4, n2) in
  w21_9564ad_wr_u32(b, 392, fc + 1 + (w0 + w1) * 0);

fn has_forb_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let n1 = w21_9564ad_rd_u32(b, 432) in
  let n2 = w21_9564ad_rd_u32(b, 440) in
  (w21_9564ad_rd_u32(b, 8192 + i * 8) == n1 && w21_9564ad_rd_u32(b, 8192 + i * 8 + 4) == n2) ? 1 : 0;

fn has_forb(b:int, n1:int, n2:int) -> int =
  let u0 = w21_9564ad_wr_u32(b, 432, n1) in
  let u1 = w21_9564ad_wr_u32(b, 440, n2) in
  iterate(has_forb_step, w21_9564ad_rd_u32(b, 392) + (u0 + u1) * 0, 0, b);

// Parse one source line from src_buf @ 131072 (sz in b[340])
fn parse_line_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let sz = w21_9564ad_rd_u32(b, 340) in
  p >= sz ? (1048576 + p) :
  let u0 = w21_9564ad_wr_u32(b, 296, 131072) in
  let u1 = w21_9564ad_wr_u32(b, 308, sz) in
  let le = (iterate(w21_9564ad_find_nl_step, 4096 + (u0 + u1) * 0, p, b)) % 1048576 in
  let u2 = w21_9564ad_wr_u32(b, 308, le) in
  let ce = (iterate(w22_gs_xray_audit_9564ad_find_comment_step, 4096 + u2 * 0, p, b)) % 1048576 in
  let u3 = w21_9564ad_wr_u32(b, 308, ce) in
  let u4 = w21_9564ad_wr_u32(b, 304, p) in
  let s0 = (iterate(w21_9564ad_trim_l_step, 512 + (u3 + u4) * 0, p, b)) % 1048576 in
  let s1 = (iterate(w21_9564ad_trim_r_step, 512, ce, b)) % 1048576 in
  let r = s1 <= s0 ? 0 : (
    let in_topo = w21_9564ad_rd_u32(b, 344) in
    let in_law = w21_9564ad_rd_u32(b, 348) in
    in_topo == 1 ? (
      let u5 = w21_9564ad_wr_u32(b, 308, s1) in
      let u6 = w21_9564ad_wr_u32(b, 312, 125) in
      let rb = (iterate(w21_9564ad_find_char_step, 512 + (u5 + u6) * 0, s0, b)) % 1048576 in
      rb < s1 ? w21_9564ad_wr_u32(b, 344, 0) :
      kw_forbid(b, 131072 + s0, s1 - s0) == 1 ? add_forb(b, s0 + 7, s1) : 0
    ) : (
      let after_topo = kw_topo(b, 131072 + s0, s1 - s0) == 1 ? (
        let wt = w21_9564ad_wr_u32(b, 364, w21_9564ad_rd_u32(b, 364) + 1) in
        let u5 = w21_9564ad_wr_u32(b, 308, s1) in
        let u6 = w21_9564ad_wr_u32(b, 312, 125) in
        let rb = (iterate(w21_9564ad_find_char_step, 512 + (u5 + u6) * 0, s0, b)) % 1048576 in
        rb >= s1 ? w21_9564ad_wr_u32(b, 344, 1 + wt * 0) : (wt * 0)
      ) :
      kw_is(b, 131072 + s0, s1 - s0, 101, 110, 117, 109) == 1 ? w21_9564ad_wr_u32(b, 368, w21_9564ad_rd_u32(b, 368) + 1) :
      kw_mach(b, 131072 + s0, s1 - s0) == 1 ? w21_9564ad_wr_u32(b, 372, w21_9564ad_rd_u32(b, 372) + 1) :
      kw_law(b, 131072 + s0, s1 - s0) == 1 ? (
        let wl = w21_9564ad_wr_u32(b, 376, w21_9564ad_rd_u32(b, 376) + 1) in
        w21_9564ad_wr_u32(b, 348, 1 + wl * 0)
      ) :
      (in_law == 1 && kw_witness(b, 131072 + s0, s1 - s0) == 1) ? w21_9564ad_wr_u32(b, 380, w21_9564ad_rd_u32(b, 380) + 1) :
      (in_law == 1 && buf_byte(b, 131072 + s0) == 125) ? w21_9564ad_wr_u32(b, 348, 0) : 0 in
      // Handle node(...) prefix
      let s0_n = kw_node_attr(b, 131072 + s0, s1 - s0) == 1 ? (
        let u5 = w21_9564ad_wr_u32(b, 296, 131072) in
        let u6 = w21_9564ad_wr_u32(b, 308, s1) in
        let u7 = w21_9564ad_wr_u32(b, 312, 40) in
        let lp = (iterate(w21_9564ad_find_char_step, 256 + (u5 + u6 + u7) * 0, s0, b)) % 1048576 in
        let u8 = w21_9564ad_wr_u32(b, 312, 41) in
        let rp = (iterate(w21_9564ad_find_char_step, 256 + u8 * 0, lp + 1, b)) % 1048576 in
        (lp < s1 && rp < s1) ? (
          let u9 = w21_9564ad_wr_u32(b, 308, rp) in
          let n0 = (iterate(w21_9564ad_trim_l_step, 64 + u9 * 0, lp + 1, b)) % 1048576 in
          let u10 = w21_9564ad_wr_u32(b, 304, n0) in
          let n1 = (iterate(w21_9564ad_trim_r_step, 64 + u10 * 0, rp, b)) % 1048576 in
          let nid = node_get_or_add(b, 131072 + n0, n1 - n0) in
          let wn0 = w21_9564ad_wr_u32(b, 388, w21_9564ad_rd_u32(b, 388) + 1) in
          let wn1 = w21_9564ad_wr_u32(b, 356, nid + wn0 * 0) in
          let wn2 = w21_9564ad_wr_u32(b, 360, 1 + wn1 * 0) in
          let u11 = w21_9564ad_wr_u32(b, 296, 131072) in
          let u12 = w21_9564ad_wr_u32(b, 308, s1) in
          (iterate(w21_9564ad_trim_l_step, 64 + (u11 + u12 + wn2) * 0, rp + 1, b)) % 1048576
        ) : s0
      ) : s0 in
      // Handle optional effect(...) before fn
      let s0_f = (s0_n < s1 && kw_effect_attr(b, 131072 + s0_n, s1 - s0_n) == 1) ? (
        let u5 = w21_9564ad_wr_u32(b, 296, 131072) in
        let u6 = w21_9564ad_wr_u32(b, 308, s1) in
        let u7 = w21_9564ad_wr_u32(b, 312, 41) in
        let rp = (iterate(w21_9564ad_find_char_step, 256 + (u5 + u6 + u7) * 0, s0_n + 6, b)) % 1048576 in
        rp < s1 ? ((iterate(w21_9564ad_trim_l_step, 64, rp + 1, b)) % 1048576) : s0_n
      ) : s0_n in
      (s0_f < s1 && w22_gs_xray_audit_9564ad_kw_fn(b, 131072 + s0_f, s1 - s0_f) == 1) ? (
        let u5 = w21_9564ad_wr_u32(b, 296, 131072) in
        let u6 = w21_9564ad_wr_u32(b, 308, s1) in
        let ns0 = (iterate(w21_9564ad_trim_l_step, 64 + (u5 + u6) * 0, s0_f + 2, b)) % 1048576 in
        let ns1 = (iterate(w21_9564ad_scan_ident_step, 64, ns0, b)) % 1048576 in
        let u7 = w21_9564ad_wr_u32(b, 312, 40) in
        let lp = (iterate(w21_9564ad_find_char_step, 256 + u7 * 0, ns1, b)) % 1048576 in
        (ns1 > ns0 && lp < s1) ? (
          let fcnt = w21_9564ad_rd_u32(b, 384) in
          fcnt >= 512 ? 0 :
          let noff = w21_9564ad_pool_intern(b, 131072 + ns0, ns1 - ns0) in
          let fb = 16384 + fcnt * 64 in
          let w0 = w21_9564ad_wr_u32(b, fb, noff) in
          let w1 = w21_9564ad_wr_u32(b, fb + 4, ns1 - ns0) in
          let has_pn = w21_9564ad_rd_u32(b, 360) in
          let w2 = w21_9564ad_wr_u32(b, fb + 8, has_pn == 1 ? w21_9564ad_rd_u32(b, 356) : 4294967295) in
          let w3 = w21_9564ad_wr_u32(b, fb + 12, 0) in
          let w4 = w21_9564ad_wr_u32(b, fb + 16, 0) in
          let w5 = w21_9564ad_wr_u32(b, fb + 20, 4294967295) in
          let w6 = w21_9564ad_wr_u32(b, 360, 0) in
          let w7 = w21_9564ad_wr_u32(b, 352, fcnt) in
          let w8 = w21_9564ad_wr_u32(b, 384, fcnt + 1) in
          let ba = body_append(b, fcnt, 131072 + s0_n, s1 - s0_n) in
          (after_topo + w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + ba) * 0
        ) : (after_topo * 0)
      ) : (
        let cur_fn = w21_9564ad_rd_u32(b, 352) in
        let ba = cur_fn < 512 ? body_append(b, cur_fn, 131072 + s0_n, s1 - s0_n) : 0 in
        (after_topo + ba) * 0
      )
    )
  ) in
  (le < sz ? (le + 1) : sz) + r * 0;

// Find body '=' in [off, off+len) skipping <=, >=, ==, !=
fn w22_gs_xray_audit_9564ad_find_body_eq_step(acc:int, k:int, b:int) -> int =
  acc >= 0 ? acc :
  let base = w21_9564ad_rd_u32(b, 296) in
  let len = w21_9564ad_rd_u32(b, 308) in
  buf_byte(b, base + k) != 61 ? acc :
  let prev = k > 0 ? buf_byte(b, base + k - 1) : 0 in
  let nxt = k + 1 < len ? buf_byte(b, base + k + 1) : 0 in
  (prev != 60 && prev != 62 && prev != 61 && prev != 33 && nxt != 61) ? k : acc;

// Set adjacency bit (src_fn -> dst_fn) in adj_bits @ 98304 (64 B per row)
fn w22_gs_xray_audit_9564ad_pow2(e:int) -> int =
  e == 0 ? 1 : e == 1 ? 2 : e == 2 ? 4 : e == 3 ? 8 :
  e == 4 ? 16 : e == 5 ? 32 : e == 6 ? 64 : 128;

fn adj_set(b:int, src:int, dst:int) -> int =
  src == dst ? 0 :
  let byte_off = 98304 + src * 64 + (dst / 8) in
  let cur = buf_byte(b, byte_off) in
  let bit = w22_gs_xray_audit_9564ad_pow2(dst % 8) in
  ((cur / bit) % 2) == 1 ? 0 : buf_set_byte(b, byte_off, cur + bit);

fn w22_gs_xray_audit_9564ad_adj_get(b:int, src:int, dst:int) -> int =
  let cur = buf_byte(b, 98304 + src * 64 + (dst / 8)) in
  ((cur / w22_gs_xray_audit_9564ad_pow2(dst % 8)) % 2);

// Scan body of fn fid for calls id( and HOF callbacks (iterate|fold|map|filter|reduce)(id,
fn scan_body_calls_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_9564ad_rd_u32(b, 444) in
  let endp = w21_9564ad_rd_u32(b, 448) in
  let fid = w21_9564ad_rd_u32(b, 452) in
  p >= endp ? (1048576 + p) :
  w29_xray_audit_is_alpha(buf_byte(b, base + p)) == 0 ? (p + 1) :
  let u0 = w21_9564ad_wr_u32(b, 296, base) in
  let u1 = w21_9564ad_wr_u32(b, 308, endp) in
  let id_end = (iterate(w21_9564ad_scan_ident_step, 128 + (u0 + u1) * 0, p, b)) % 1048576 in
  let u2 = w21_9564ad_wr_u32(b, 296, base) in
  let u3 = w21_9564ad_wr_u32(b, 308, endp) in
  let sp = (iterate(w21_9564ad_trim_l_step, 32 + (u2 + u3) * 0, id_end, b)) % 1048576 in
  let r = (sp < endp && buf_byte(b, base + sp) == 40) ? (
    let tid = fn_find(b, base + p, id_end - p) in
    let s1 = tid >= 0 ? adj_set(b, fid, tid) : 0 in
    // Also check first argument inside parens if preceded by comma (HOF callback)
    let u4 = w21_9564ad_wr_u32(b, 296, base) in
    let u5 = w21_9564ad_wr_u32(b, 308, endp) in
    let a0 = (iterate(w21_9564ad_trim_l_step, 32 + (u4 + u5) * 0, sp + 1, b)) % 1048576 in
    let s2 = (a0 < endp && w29_xray_audit_is_alpha(buf_byte(b, base + a0)) == 1) ? (
      let a1 = (iterate(w21_9564ad_scan_ident_step, 128, a0, b)) % 1048576 in
      let a2 = (iterate(w21_9564ad_trim_l_step, 32, a1, b)) % 1048576 in
      (a2 < endp && buf_byte(b, base + a2) == 44) ? (
        let cid = fn_find(b, base + a0, a1 - a0) in
        cid >= 0 ? adj_set(b, fid, cid) : 0
      ) : 0
    ) : 0 in
    (s1 + s2) * 0
  ) : 0 in
  id_end + r * 0;

fn build_cg_step(acc:int, fid:int, b:int) -> int =
  let fb = 16384 + fid * 64 in
  let boff = w21_9564ad_rd_u32(b, fb + 12) in
  let blen = w21_9564ad_rd_u32(b, fb + 16) in
  blen == 0 ? acc :
  let u0 = w21_9564ad_wr_u32(b, 296, boff) in
  let u1 = w21_9564ad_wr_u32(b, 308, blen) in
  let eqp = iterate(w22_gs_xray_audit_9564ad_find_body_eq_step, blen + (u0 + u1) * 0, 0 - 1, b) in
  eqp < 0 ? acc :
  let u2 = w21_9564ad_wr_u32(b, 444, boff + eqp + 1) in
  let u3 = w21_9564ad_wr_u32(b, 448, blen - eqp - 1) in
  let u4 = w21_9564ad_wr_u32(b, 452, fid) in
  let r = iterate(scan_body_calls_step, blen + (u2 + u3 + u4) * 0, 0, b) in
  acc + r * 0;

// BFS ownership & transitive forbid propagation
fn bfs_push_callees_step(acc:int, dst:int, b:int) -> int =
  let src = w21_9564ad_rd_u32(b, 456) in
  w22_gs_xray_audit_9564ad_adj_get(b, src, dst) == 0 ? acc :
  buf_byte(b, 65536 + dst) == 1 ? acc :
  let w0 = buf_set_byte(b, 65536 + dst, 1) in
  let qt = w21_9564ad_rd_u32(b, 428) in
  let w1 = w21_9564ad_wr_u32(b, 66048 + qt * 4, dst) in
  let w2 = w21_9564ad_wr_u32(b, 428, qt + 1) in
  acc + (w0 + w1 + w2) * 0;

fn w22_gs_xray_audit_9564ad_bfs_pop_step(acc:int, k:int, b:int) -> int =
  let qh = w21_9564ad_rd_u32(b, 424) in
  let qt = w21_9564ad_rd_u32(b, 428) in
  qh >= qt ? acc :
  let c = w21_9564ad_rd_u32(b, 66048 + qh * 4) in
  let uh = w21_9564ad_wr_u32(b, 424, qh + 1) in
  let n1 = w21_9564ad_rd_u32(b, 432) in
  let cb = 16384 + c * 64 in
  let n2 = w21_9564ad_rd_u32(b, cb + 8) in
  n2 != 4294967295 ? (
    let vf = (n1 != n2 && has_forb(b, n1, n2) == 1) ? w21_9564ad_wr_u32(b, 400, w21_9564ad_rd_u32(b, 400) + 1) : 0 in
    acc + (uh + vf) * 0
  ) : (
    let own = w21_9564ad_rd_u32(b, cb + 20) in
    let wo = own == 4294967295 ? w21_9564ad_wr_u32(b, cb + 20, n1) :
             (own != n1 ? w21_9564ad_wr_u32(b, cb + 20, 4294967294) : 0) in
    let us = w21_9564ad_wr_u32(b, 456, c) in
    let p = iterate(bfs_push_callees_step, w21_9564ad_rd_u32(b, 384) + (uh + wo + us) * 0, 0, b) in
    acc + p * 0
  );

fn prop_node_step(acc:int, fid:int, b:int) -> int =
  let fb = 16384 + fid * 64 in
  let n1 = w21_9564ad_rd_u32(b, fb + 8) in
  n1 == 4294967295 ? acc :
  let z = w22_gs_xray_audit_9564ad_zero_range(b, 65536, 512) in
  let wv = buf_set_byte(b, 65536 + fid, 1) in
  let wo = w21_9564ad_wr_u32(b, fb + 20, n1) in
  let uq0 = w21_9564ad_wr_u32(b, 424, 0) in
  let uq1 = w21_9564ad_wr_u32(b, 428, 0) in
  let un1 = w21_9564ad_wr_u32(b, 432, n1) in
  let us = w21_9564ad_wr_u32(b, 456, fid) in
  let fcnt = w21_9564ad_rd_u32(b, 384) in
  let p0 = iterate(bfs_push_callees_step, fcnt + (z + wv + wo + uq0 + uq1 + un1 + us) * 0, 0, b) in
  let p1 = iterate(w22_gs_xray_audit_9564ad_bfs_pop_step, fcnt + p0 * 0, 0, b) in
  acc + p1 * 0;

fn count_cov_step(acc:int, fid:int, b:int) -> int =
  let own = w21_9564ad_rd_u32(b, 16384 + fid * 64 + 20) in
  own != 4294967295 ? (acc + 1) : acc;

effect(write)
fn emit_uncov_json_step(acc:int, fid:int, b:int) -> int =
  let fb = 16384 + fid * 64 in
  w21_9564ad_rd_u32(b, fb + 20) != 4294967295 ? acc :
  let wsep = acc > 0 ? sys_write(1, ",", 1) : 0 in
  let w0 = sys_write(1, "\"", 1) in
  let w1 = w22_gs_xray_audit_9564ad_wr_jesc(b + w21_9564ad_rd_u32(b, fb), w21_9564ad_rd_u32(b, fb + 4)) in
  let w2 = sys_write(1, "\"", 1) in
  acc + 1 + (wsep + w0 + w1 + w2) * 0;

effect(write)
fn emit_uncov_txt_step(acc:int, fid:int, b:int) -> int =
  let fb = 16384 + fid * 64 in
  w21_9564ad_rd_u32(b, fb + 20) != 4294967295 ? acc :
  let wsep = acc > 0 ? sys_write(1, ",", 1) : 0 in
  let w1 = sys_write(1, b + w21_9564ad_rd_u32(b, fb), w21_9564ad_rd_u32(b, fb + 4)) in
  acc + 1 + (wsep + w1) * 0;

effect(openat, read, write, close, exit_group)
fn audit_one_file_step(acc:int, idx:int, b:int) -> int =
  let fp = cli_argv_ptr(2 + idx) in
  let fplen = bslice_cstr_len(fp, 4096) in
  let fd = sys_openat(0 - 100, fp, 131072, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b) : (0 - 1) in
  let sz = fst == 0 ? w21_9564ad_rd_u64(b, 48) : 0 in
  let ok = (fd >= 0 && fst == 0 && sz >= 0 && sz <= 262144) ? 1 : 0 in
  let got = (ok == 1 && sz > 0) ? sys_read(fd, b + 131072, sz) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  // Reset per-file state
  let r0 = w21_9564ad_wr_u32(b, 268, 0) in
  let r1 = w21_9564ad_wr_u32(b, 436, 0) in
  let r2 = w21_9564ad_wr_u32(b, 340, (ok == 1 && got == sz && cl == 0) ? sz : 0) in
  let r3 = w21_9564ad_wr_u32(b, 344, 0) in
  let r4 = w21_9564ad_wr_u32(b, 348, 0) in
  let r5 = w21_9564ad_wr_u32(b, 352, 4294967295) in
  let r6 = w21_9564ad_wr_u32(b, 360, 0) in
  let r7 = w21_9564ad_wr_u32(b, 364, 0) in
  let r8 = w21_9564ad_wr_u32(b, 368, 0) in
  let r9 = w21_9564ad_wr_u32(b, 372, 0) in
  let r10 = w21_9564ad_wr_u32(b, 376, 0) in
  let r11 = w21_9564ad_wr_u32(b, 380, 0) in
  let r12 = w21_9564ad_wr_u32(b, 384, 0) in
  let r13 = w21_9564ad_wr_u32(b, 388, 0) in
  let r14 = w21_9564ad_wr_u32(b, 392, 0) in
  let r15 = w21_9564ad_wr_u32(b, 396, 0) in
  let r16 = w21_9564ad_wr_u32(b, 400, 0) in
  let zadj = w22_gs_xray_audit_9564ad_zero_range(b, 98304, 32768) in
  let p = (ok == 1 && got > 0) ? iterate(parse_line_step, 16384 + (r0+r1+r2+r3+r4+r5+r6+r7+r8+r9+r10+r11+r12+r13+r14+r15+r16+zadj)*0, 0, b) : 0 in
  let fcnt = w21_9564ad_rd_u32(b, 384 + p * 0) in
  let cg = iterate(build_cg_step, fcnt, 0, b) in
  let pr = iterate(prop_node_step, fcnt + cg * 0, 0, b) in
  let auto_cnt = iterate(count_cov_step, fcnt + pr * 0, 0, b) in
  let uncov_cnt = fcnt - auto_cnt in
  let auto_pct = fcnt > 0 ? ((auto_cnt * 100) / fcnt) : 100 in
  let tp = w21_9564ad_rd_u32(b, 364) in
  let en = w21_9564ad_rd_u32(b, 368) in
  let mc = w21_9564ad_rd_u32(b, 372) in
  let lw = w21_9564ad_rd_u32(b, 376) in
  let wt = w21_9564ad_rd_u32(b, 380) in
  let nd = w21_9564ad_rd_u32(b, 388) in
  let tforb = w21_9564ad_rd_u32(b, 400) in
  // Update totals
  let t0 = w21_9564ad_wr_u32(b, 260, w21_9564ad_rd_u32(b, 260) + 1) in
  let t1 = (tp > 0 || en > 0 || mc > 0 || lw > 0) ? w21_9564ad_wr_u32(b, 264, w21_9564ad_rd_u32(b, 264) + 1) : 0 in
  let t2 = w21_9564ad_wr_u32(b, 272, w21_9564ad_rd_u32(b, 272) + tp) in
  let t3 = w21_9564ad_wr_u32(b, 276, w21_9564ad_rd_u32(b, 276) + en) in
  let t4 = w21_9564ad_wr_u32(b, 280, w21_9564ad_rd_u32(b, 280) + mc) in
  let t5 = w21_9564ad_wr_u32(b, 284, w21_9564ad_rd_u32(b, 284) + lw) in
  let t6 = w21_9564ad_wr_u32(b, 288, w21_9564ad_rd_u32(b, 288) + wt) in
  let t7 = w21_9564ad_wr_u32(b, 292, w21_9564ad_rd_u32(b, 292) + fcnt) in
  let t8 = w21_9564ad_wr_u32(b, 324, w21_9564ad_rd_u32(b, 324) + nd) in
  let t9 = w21_9564ad_wr_u32(b, 328, w21_9564ad_rd_u32(b, 328) + auto_cnt) in
  let t10 = w21_9564ad_wr_u32(b, 332, w21_9564ad_rd_u32(b, 332) + tforb) in
  let t11 = w21_9564ad_wr_u32(b, 336, w21_9564ad_rd_u32(b, 336) + uncov_cnt) in
  let want_json = w21_9564ad_rd_u32(b, 256) in
  let e = want_json == 1 ? (
    let j0 = idx > 0 ? sys_write(1, ",", 1) : 0 in
    let j1 = sys_write(1, "{\"file\":\"", 9) in
    let j2 = w22_gs_xray_audit_9564ad_wr_jesc(fp, fplen) in
    let j3 = sys_write(1, "\",\"topologies\":", 15) in
    let j4 = w21_9564ad_wr_u(b, tp) in
    let j5 = sys_write(1, ",\"enums\":", 9) in
    let j6 = w21_9564ad_wr_u(b, en) in
    let j7 = sys_write(1, ",\"machines\":", 12) in
    let j8 = w21_9564ad_wr_u(b, mc) in
    let j9 = sys_write(1, ",\"laws\":", 8) in
    let j10 = w21_9564ad_wr_u(b, lw) in
    let j11 = sys_write(1, ",\"witnesses\":", 13) in
    let j12 = w21_9564ad_wr_u(b, wt) in
    let j13 = sys_write(1, ",\"functions\":", 13) in
    let j14 = w21_9564ad_wr_u(b, fcnt) in
    let j15 = sys_write(1, ",\"node_annotated\":", 18) in
    let j16 = w21_9564ad_wr_u(b, nd) in
    let j17 = sys_write(1, ",\"auto_covered\":", 16) in
    let j18 = w21_9564ad_wr_u(b, auto_cnt) in
    let j19 = sys_write(1, ",\"auto_pct\":", 12) in
    let j20 = w21_9564ad_wr_u(b, auto_pct) in
    let j21 = sys_write(1, ",\"transitive_forbid_violations\":", 32) in
    let j22 = w21_9564ad_wr_u(b, tforb) in
    let j23 = sys_write(1, ",\"uncovered_fns\":[", 18) in
    let j24 = iterate(emit_uncov_json_step, fcnt, 0, b) in
    let j25 = sys_write(1, "]}", 2) in
    (j0+j1+j2+j3+j4+j5+j6+j7+j8+j9+j10+j11+j12+j13+j14+j15+j16+j17+j18+j19+j20+j21+j22+j23+j24+j25) * 0
  ) : (
    let p0 = sys_write(1, fp, fplen) in
    let p1 = fplen < 42 ? iterate(wr_sp_step, 42 - fplen, 0, 0) : 0 in
    let p2 = sys_write(1, " ", 1) in
    let p3 = wr_pad_left(b, tp, 4) in
    let p4 = sys_write(1, " ", 1) in
    let p5 = wr_pad_left(b, en, 4) in
    let p6 = sys_write(1, " ", 1) in
    let p7 = wr_pad_left(b, mc, 4) in
    let p8 = sys_write(1, " ", 1) in
    let p9 = wr_pad_left(b, lw, 4) in
    let p10 = sys_write(1, " ", 1) in
    let p11 = wr_pad_left(b, wt, 4) in
    let p12 = sys_write(1, " ", 1) in
    let p13 = wr_pad_left(b, fcnt, 5) in
    let p14 = sys_write(1, " ", 1) in
    let p15 = wr_pad_left(b, nd, 5) in
    let p16 = sys_write(1, " ", 1) in
    let p17 = wr_pad_left(b, auto_cnt, 4) in
    let p18 = sys_write(1, "/", 1) in
    let p19 = wr_pad_right(b, fcnt, 3) in
    let p20 = sys_write(1, "\n", 1) in
    let p21 = uncov_cnt > 0 ? (
      let u0 = sys_write(1, "  UNCOVERED(", 12) in
      let u1 = w21_9564ad_wr_u(b, uncov_cnt) in
      let u2 = sys_write(1, "): ", 3) in
      let u3 = iterate(emit_uncov_txt_step, fcnt, 0, b) in
      let u4 = sys_write(1, "\n", 1) in
      u0 + u1 + u2 + u3 + u4
    ) : 0 in
    (p0+p1+p2+p3+p4+p5+p6+p7+p8+p9+p10+p11+p12+p13+p14+p15+p16+p17+p18+p19+p20+p21) * 0
  ) in
  acc + (t0+t1+t2+t3+t4+t5+t6+t7+t8+t9+t10+t11+e) * 0;

effect(openat, read, write, close, mmap, exit_group)
fn run_audit(ac:int, want_json:int, b:int) -> int =
  let u0 = w21_9564ad_wr_u32(b, 256, want_json) in
  let hdr = want_json == 1 ? sys_write(1, "{\"files\":[", 10 + u0 * 0) :
    sys_write(1, "FILE                                       TOPO ENUM MACH LAWS WITN   FNS EXPLI AUTO_COV\n", 89 + u0 * 0) in
  let nfiles = ac - 2 in
  let r = iterate(audit_one_file_step, nfiles + hdr * 0, 0, b) in
  let tot_files = w21_9564ad_rd_u32(b, 260 + r * 0) in
  let cov_files = w21_9564ad_rd_u32(b, 264) in
  let tot_top = w21_9564ad_rd_u32(b, 272) in
  let tot_en = w21_9564ad_rd_u32(b, 276) in
  let tot_mc = w21_9564ad_rd_u32(b, 280) in
  let tot_lw = w21_9564ad_rd_u32(b, 284) in
  let tot_wt = w21_9564ad_rd_u32(b, 288) in
  let tot_fn = w21_9564ad_rd_u32(b, 292) in
  let tot_nd = w21_9564ad_rd_u32(b, 324) in
  let tot_auto = w21_9564ad_rd_u32(b, 328) in
  let tot_tforb = w21_9564ad_rd_u32(b, 332) in
  let tot_uncov = w21_9564ad_rd_u32(b, 336) in
  let tot_pct = tot_fn > 0 ? ((tot_auto * 100) / tot_fn) : 100 in
  let ok = tot_tforb == 0 ? 1 : 0 in
  let ftr = want_json == 1 ? (
    let j0 = sys_write(1, "],\"ok\":", 7) in
    let j1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
    let j2 = sys_write(1, ",\"summary\":{\"files\":", 20) in
    let j3 = w21_9564ad_wr_u(b, tot_files) in
    let j4 = sys_write(1, ",\"semantic_files\":", 18) in
    let j5 = w21_9564ad_wr_u(b, cov_files) in
    let j6 = sys_write(1, ",\"topologies\":", 14) in
    let j7 = w21_9564ad_wr_u(b, tot_top) in
    let j8 = sys_write(1, ",\"enums\":", 9) in
    let j9 = w21_9564ad_wr_u(b, tot_en) in
    let j10 = sys_write(1, ",\"machines\":", 12) in
    let j11 = w21_9564ad_wr_u(b, tot_mc) in
    let j12 = sys_write(1, ",\"laws\":", 8) in
    let j13 = w21_9564ad_wr_u(b, tot_lw) in
    let j14 = sys_write(1, ",\"witnesses\":", 13) in
    let j15 = w21_9564ad_wr_u(b, tot_wt) in
    let j16 = sys_write(1, ",\"functions\":", 13) in
    let j17 = w21_9564ad_wr_u(b, tot_fn) in
    let j18 = sys_write(1, ",\"node_annotated\":", 18) in
    let j19 = w21_9564ad_wr_u(b, tot_nd) in
    let j20 = sys_write(1, ",\"auto_covered\":", 16) in
    let j21 = w21_9564ad_wr_u(b, tot_auto) in
    let j22 = sys_write(1, ",\"auto_pct\":", 12) in
    let j23 = w21_9564ad_wr_u(b, tot_pct) in
    let j24 = sys_write(1, ",\"uncovered_count\":", 19) in
    let j25 = w21_9564ad_wr_u(b, tot_uncov) in
    let j26 = sys_write(1, ",\"transitive_forbid_violations\":", 32) in
    let j27 = w21_9564ad_wr_u(b, tot_tforb) in
    let j28 = sys_write(1, "}}\n", 3) in
    (j0+j1+j2+j3+j4+j5+j6+j7+j8+j9+j10+j11+j12+j13+j14+j15+j16+j17+j18+j19+j20+j21+j22+j23+j24+j25+j26+j27+j28) * 0
  ) : (
    let p0 = sys_write(1, "GS_SEMANTIC_AUDIT=", 18) in
    let p1 = ok == 1 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4) in
    let p2 = sys_write(1, " files=", 7) in
    let p3 = w21_9564ad_wr_u(b, tot_files) in
    let p4 = sys_write(1, " semantic_files=", 16) in
    let p5 = w21_9564ad_wr_u(b, cov_files) in
    let p6 = sys_write(1, "/", 1) in
    let p7 = w21_9564ad_wr_u(b, tot_files) in
    let p8 = sys_write(1, " topologies=", 12) in
    let p9 = w21_9564ad_wr_u(b, tot_top) in
    let p10 = sys_write(1, " enums=", 7) in
    let p11 = w21_9564ad_wr_u(b, tot_en) in
    let p12 = sys_write(1, " machines=", 10) in
    let p13 = w21_9564ad_wr_u(b, tot_mc) in
    let p14 = sys_write(1, " laws=", 6) in
    let p15 = w21_9564ad_wr_u(b, tot_lw) in
    let p16 = sys_write(1, " witnesses=", 11) in
    let p17 = w21_9564ad_wr_u(b, tot_wt) in
    let p18 = sys_write(1, " functions=", 11) in
    let p19 = w21_9564ad_wr_u(b, tot_fn) in
    let p20 = sys_write(1, " node_annotated=", 16) in
    let p21 = w21_9564ad_wr_u(b, tot_nd) in
    let p22 = sys_write(1, " auto_covered=", 14) in
    let p23 = w21_9564ad_wr_u(b, tot_auto) in
    let p24 = sys_write(1, "/", 1) in
    let p25 = w21_9564ad_wr_u(b, tot_fn) in
    let p26 = sys_write(1, "(", 1) in
    let p27 = w21_9564ad_wr_u(b, tot_pct) in
    let p28 = sys_write(1, "%) transitive_forbid_violations=", 32) in
    let p29 = w21_9564ad_wr_u(b, tot_tforb) in
    let p30 = sys_write(1, "\n", 1) in
    (p0+p1+p2+p3+p4+p5+p6+p7+p8+p9+p10+p11+p12+p13+p14+p15+p16+p17+p18+p19+p20+p21+p22+p23+p24+p25+p26+p27+p28+p29+p30) * 0
  ) in
  sys_exit((ok == 1 ? 0 : 1) + ftr * 0);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let ac = cli_argc() in
  ac < 3 ? sys_exit(2) :
  let jp = cli_argv_ptr(1) in
  let want_json = buf_byte(jp, 0) == 49 ? 1 : 0 in
  let b = sys_mmap_rw(2097152) in
  b <= 0 ? sys_exit(1) :
  run_audit(ac, want_json, b);
