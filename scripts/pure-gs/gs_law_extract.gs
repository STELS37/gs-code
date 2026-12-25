// Pure-GS zero-libc law/witness extractor & harness emitter for gs-law-verify.sh (zero recursion).
// Usage: gs_law_extract.elf <harness_out> <meta_out> <counts_out> <file1> [file2 ...]

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + rd_u32(b, off + 4) * 4294967296;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

fn is_hws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

fn is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn is_alnum(c:int) -> int =
  (is_alpha(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

fn copy_bb_step(acc:int, k:int, b:int) -> int =
  let dst = rd_u32(b, 296) in
  let src = rd_u32(b, 300) in
  buf_set_byte(b, dst + k, buf_byte(b, src + k));

fn copy_bb(b:int, dst:int, src:int, len:int) -> int =
  let u0 = wr_u32(b, 296, dst) in
  let u1 = wr_u32(b, 300, src) in
  iterate(copy_bb_step, len + (u0 + u1) * 0, 0, b);

fn eq_bb_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = rd_u32(b, 296) in
  let c = rd_u32(b, 300) in
  buf_byte(b, a + k) == buf_byte(b, c + k) ? 1 : 0;

fn eq_bb(b:int, a:int, alen:int, c:int, clen:int) -> int =
  alen != clen ? 0 :
  alen == 0 ? 1 :
  let u0 = wr_u32(b, 296, a) in
  let u1 = wr_u32(b, 300, c) in
  iterate(eq_bb_step, alen + (u0 + u1) * 0, 1, b);

fn pool_intern(b:int, src:int, len:int) -> int =
  let off = rd_u32(b, 268) in
  let base = 409600 in
  (off + len + 4 > 638976) ? (0 - 1) :
  let c = copy_bb(b, base + off, src, len) in
  let z = buf_set_byte(b, base + off + len, 0) in
  let u = wr_u32(b, 268, off + len + 1 + (c + z) * 0) in
  (base + off) + u * 0;

// Append [src, src+len) into law_body_buf @ b+1048576 + law_id*16384 (len in law_tbl+12)
fn law_body_append(b:int, lid:int, src:int, len:int) -> int =
  let lb = 16384 + lid * 64 in
  let cur = rd_u32(b, lb + 12) in
  let dst_base = 1048576 + lid * 16384 in
  (cur + len + 2 > 16384) ? 0 :
  let wn = buf_set_byte(b, dst_base + cur, 10) in
  let c = copy_bb(b, dst_base + cur + 1, src, len) in
  wr_u32(b, lb + 12, cur + 1 + len + (wn + c) * 0);

// Format unsigned int v into b+2048, return len
fn fmt_u_count_step(acc:int, k:int, v:int) -> int =
  v == 0 ? acc :
  let n = acc % 1024 in
  let cur = v in
  n == 0 ? acc : acc;

fn fmt_u_write_digits_step(acc:int, k:int, b:int) -> int =
  let v = rd_u32(b, 336) in
  v == 0 ? acc :
  let w = buf_set_byte(b, 2048 + acc, 48 + (v % 10)) in
  let uv = wr_u32(b, 336, v / 10) in
  acc + 1 + (w + uv) * 0;

fn fmt_u_rev_step(acc:int, k:int, b:int) -> int =
  let n = rd_u32(b, 340) in
  let i = k in
  let j = n - 1 - k in
  i >= j ? acc :
  let ci = buf_byte(b, 2048 + i) in
  let cj = buf_byte(b, 2048 + j) in
  let w0 = buf_set_byte(b, 2048 + i, cj) in
  let w1 = buf_set_byte(b, 2048 + j, ci) in
  acc + (w0 + w1) * 0;

fn fmt_u(b:int, v:int) -> int =
  v == 0 ? (
    let w = buf_set_byte(b, 2048, 48) in
    1 + w * 0
  ) : (
    let u0 = wr_u32(b, 336, v) in
    let n = iterate(fmt_u_write_digits_step, 20 + u0 * 0, 0, b) in
    let u1 = wr_u32(b, 340, n) in
    let rv = iterate(fmt_u_rev_step, (n / 2) + u1 * 0, 0, b) in
    n + rv * 0
  );

effect(write)
fn wr_u(fd:int, b:int, v:int) -> int =
  let n = fmt_u(b, v) in
  sys_write(fd, b + 2048, n);

effect(write, exit_group)
fn die_code(code:int) -> int =
  let a = sys_write(2, "GS_LAW_ERROR: parse or validation error\n", 40) in
  sys_exit(1 + (a + code) * 0);

// Generic scanners on b+base
fn find_nl_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let endp = rd_u32(b, 308) in
  (p < endp && buf_byte(b, base + p) != 10) ? (p + 1) : (1048576 + p);

fn find_char_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let endp = rd_u32(b, 308) in
  let ch = rd_u32(b, 312) in
  (p < endp && buf_byte(b, base + p) != ch) ? (p + 1) : (1048576 + p);

fn find_comment_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let endp = rd_u32(b, 308) in
  (p + 1 < endp && buf_byte(b, base + p) == 47 && buf_byte(b, base + p + 1) == 47) ? (1048576 + p) :
  p >= endp ? (1048576 + endp) : (p + 1);

fn trim_l_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let endp = rd_u32(b, 308) in
  (p < endp && is_ws(buf_byte(b, base + p)) == 1) ? (p + 1) : (1048576 + p);

fn trim_r_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let e = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let startp = rd_u32(b, 304) in
  (e > startp && is_ws(buf_byte(b, base + e - 1)) == 1) ? (e - 1) : (1048576 + e);

fn scan_ident_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let endp = rd_u32(b, 308) in
  (p < endp && is_alnum(buf_byte(b, base + p)) == 1) ? (p + 1) : (1048576 + p);

// Find arrow "=>" in [s, e) at base
fn find_arrow_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let endp = rd_u32(b, 308) in
  (p + 1 < endp && buf_byte(b, base + p) == 61 && buf_byte(b, base + p + 1) == 62) ? (1048576 + p) :
  p >= endp ? (1048576 + endp) : (p + 1);

// Lookups
fn law_lookup_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let qoff = rd_u32(b, 316) in
  let qlen = rd_u32(b, 320) in
  let lb = 16384 + i * 64 in
  eq_bb(b, qoff, qlen, rd_u32(b, lb), rd_u32(b, lb + 4)) == 1 ? i : acc;

fn law_get_or_add(b:int, off:int, len:int) -> int =
  let cnt = rd_u32(b, 256) in
  let u0 = wr_u32(b, 316, off) in
  let u1 = wr_u32(b, 320, len) in
  let found = iterate(law_lookup_step, cnt + (u0 + u1) * 0, 0 - 1, b) in
  found >= 0 ? found :
  cnt >= 64 ? (0 - 1) :
  let noff = pool_intern(b, off, len) in
  let lb = 16384 + cnt * 64 in
  let w0 = wr_u32(b, lb, noff) in
  let w1 = wr_u32(b, lb + 4, len) in
  let w2 = wr_u32(b, lb + 12, 0) in
  let w3 = wr_u32(b, lb + 20, 0) in
  let w4 = wr_u32(b, lb + 28, 0) in
  let w5 = wr_u32(b, lb + 36, 0) in
  let w6 = wr_u32(b, lb + 44, 0) in
  let w7 = wr_u32(b, lb + 48, 0) in
  let w8 = wr_u32(b, 256, cnt + 1 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) * 0) in
  cnt + w8 * 0;

fn fn_lookup_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let qoff = rd_u32(b, 316) in
  let qlen = rd_u32(b, 320) in
  let fb = 32768 + i * 64 in
  eq_bb(b, qoff, qlen, rd_u32(b, fb), rd_u32(b, fb + 4)) == 1 ? i : acc;

fn fn_lookup(b:int, off:int, len:int) -> int =
  let cnt = rd_u32(b, 264) in
  let u0 = wr_u32(b, 316, off) in
  let u1 = wr_u32(b, 320, len) in
  iterate(fn_lookup_step, cnt + (u0 + u1) * 0, 0 - 1, b);

// Parse fn signature stored in b+1024..1024+len
fn parse_param_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = rd_u32(b, 324) in
  p >= endp ? (1048576 + p) :
  let u0 = wr_u32(b, 296, 1024) in
  let u1 = wr_u32(b, 308, endp) in
  let u2 = wr_u32(b, 312, 44) in
  let ce = (iterate(find_char_step, 1024 + (u0 + u1 + u2) * 0, p, b)) % 1048576 in
  let u3 = wr_u32(b, 308, ce) in
  let u4 = wr_u32(b, 304, p) in
  let ts = (iterate(trim_l_step, 256 + (u3 + u4) * 0, p, b)) % 1048576 in
  let te = (iterate(trim_r_step, 256, ce, b)) % 1048576 in
  let r = te <= ts ? 0 : (
    let u5 = wr_u32(b, 308, te) in
    let u6 = wr_u32(b, 312, 58) in
    let col = (iterate(find_char_step, 256 + (u5 + u6) * 0, ts, b)) % 1048576 in
    let u7 = wr_u32(b, 308, col) in
    let u8 = wr_u32(b, 304, ts) in
    let pe = col < te ? ((iterate(trim_r_step, 256 + (u7 + u8) * 0, col, b)) % 1048576) : te in
    let fid = rd_u32(b, 328) in
    let fb = 32768 + fid * 64 in
    let pc = rd_u32(b, fb + 8) in
    let p_total = rd_u32(b, 276) in
    let poff = pool_intern(b, 1024 + ts, pe - ts) in
    let w0 = wr_u32(b, 65536 + p_total * 8, poff) in
    let w1 = wr_u32(b, 65536 + p_total * 8 + 4, pe - ts) in
    let w2 = wr_u32(b, 276, p_total + 1) in
    let w3 = wr_u32(b, fb + 8, pc + 1) in
    (w0 + w1 + w2 + w3) * 0
  ) in
  (ce < endp ? (ce + 1) : endp) + r * 0;

fn register_fn_sig(b:int, len:int) -> int =
  // expects "fn <name>(<params>)" at b+1024
  let u0 = wr_u32(b, 296, 1024) in
  let u1 = wr_u32(b, 308, len) in
  let ns0 = (iterate(trim_l_step, 128 + (u0 + u1) * 0, 2, b)) % 1048576 in
  let ns1 = (iterate(scan_ident_step, 128, ns0, b)) % 1048576 in
  let u2 = wr_u32(b, 312, 40) in
  let lp = (iterate(find_char_step, 1024 + u2 * 0, ns1, b)) % 1048576 in
  let u3 = wr_u32(b, 312, 41) in
  let rp = (iterate(find_char_step, 1024 + u3 * 0, lp + 1, b)) % 1048576 in
  (lp >= len || rp >= len || ns1 <= ns0) ? 0 :
  let fid = fn_lookup(b, 1024 + ns0, ns1 - ns0) in
  let id = fid >= 0 ? fid : (
    let cnt = rd_u32(b, 264) in
    cnt >= 512 ? (0 - 1) :
    let u4 = wr_u32(b, 264, cnt + 1) in
    cnt + u4 * 0
  ) in
  id < 0 ? 0 :
  let noff = pool_intern(b, 1024 + ns0, ns1 - ns0) in
  let pstart = rd_u32(b, 276) in
  let fb = 32768 + id * 64 in
  let w0 = wr_u32(b, fb, noff) in
  let w1 = wr_u32(b, fb + 4, ns1 - ns0) in
  let w2 = wr_u32(b, fb + 8, 0) in
  let w3 = wr_u32(b, fb + 12, pstart) in
  let u5 = wr_u32(b, 324, rp) in
  let u6 = wr_u32(b, 328, id) in
  let u7 = wr_u32(b, 308, rp) in
  let ps0 = (iterate(trim_l_step, 128 + (w0 + w1 + w2 + w3 + u5 + u6 + u7) * 0, lp + 1, b)) % 1048576 in
  ps0 < rp ? iterate(parse_param_step, 64, ps0, b) : 0;

// Keyword prefix match helpers on b+base+pos
fn match_kw_law(b:int, off:int, len:int) -> int =
  (len >= 4 &&
   buf_byte(b, off) == 108 && buf_byte(b, off + 1) == 97 && buf_byte(b, off + 2) == 119 &&
   is_hws(buf_byte(b, off + 3)) == 1) ? 1 : 0;

fn match_kw_fn(b:int, off:int, len:int) -> int =
  (len >= 3 &&
   buf_byte(b, off) == 102 && buf_byte(b, off + 1) == 110 &&
   is_hws(buf_byte(b, off + 2)) == 1) ? 1 : 0;

fn match_kw_node(b:int, off:int, len:int) -> int =
  (len >= 5 &&
   buf_byte(b, off) == 110 && buf_byte(b, off + 1) == 111 && buf_byte(b, off + 2) == 100 && buf_byte(b, off + 3) == 101 &&
   (buf_byte(b, off + 4) == 40 || is_hws(buf_byte(b, off + 4)) == 1)) ? 1 : 0;

fn match_kw_effect(b:int, off:int, len:int) -> int =
  (len >= 7 &&
   buf_byte(b, off) == 101 && buf_byte(b, off + 1) == 102 && buf_byte(b, off + 2) == 102 &&
   buf_byte(b, off + 3) == 101 && buf_byte(b, off + 4) == 99 && buf_byte(b, off + 5) == 116 &&
   (buf_byte(b, off + 6) == 40 || is_hws(buf_byte(b, off + 6)) == 1)) ? 1 : 0;

fn match_kw_import(b:int, off:int, len:int) -> int =
  (len >= 7 &&
   buf_byte(b, off) == 105 && buf_byte(b, off + 1) == 109 && buf_byte(b, off + 2) == 112 &&
   buf_byte(b, off + 3) == 111 && buf_byte(b, off + 4) == 114 && buf_byte(b, off + 5) == 116 &&
   is_hws(buf_byte(b, off + 6)) == 1) ? 1 : 0;

fn match_kw5_colon(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (len >= 6 &&
   buf_byte(b, off) == c0 && buf_byte(b, off + 1) == c1 && buf_byte(b, off + 2) == c2 &&
   buf_byte(b, off + 3) == c3 && buf_byte(b, off + 4) == c4) ? (
    let u0 = wr_u32(b, 296, off + 5) in
    let u1 = wr_u32(b, 308, len - 5) in
    let sp = (iterate(trim_l_step, 64 + (u0 + u1) * 0, 0, b)) % 1048576 in
    (sp < len - 5 && buf_byte(b, off + 5 + sp) == 58) ? (5 + sp + 1) : 0
  ) : 0;

fn match_kw4_colon(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (len >= 5 &&
   buf_byte(b, off) == c0 && buf_byte(b, off + 1) == c1 && buf_byte(b, off + 2) == c2 &&
   buf_byte(b, off + 3) == c3) ? (
    let u0 = wr_u32(b, 296, off + 4) in
    let u1 = wr_u32(b, 308, len - 4) in
    let sp = (iterate(trim_l_step, 64 + (u0 + u1) * 0, 0, b)) % 1048576 in
    (sp < len - 4 && buf_byte(b, off + 4 + sp) == 58) ? (4 + sp + 1) : 0
  ) : 0;

fn match_kw6_colon(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  (len >= 7 &&
   buf_byte(b, off) == c0 && buf_byte(b, off + 1) == c1 && buf_byte(b, off + 2) == c2 &&
   buf_byte(b, off + 3) == c3 && buf_byte(b, off + 4) == c4 && buf_byte(b, off + 5) == c5) ? (
    let u0 = wr_u32(b, 296, off + 6) in
    let u1 = wr_u32(b, 308, len - 6) in
    let sp = (iterate(trim_l_step, 64 + (u0 + u1) * 0, 0, b)) % 1048576 in
    (sp < len - 6 && buf_byte(b, off + 6 + sp) == 58) ? (6 + sp + 1) : 0
  ) : 0;

fn match_kw7_colon(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  (len >= 8 &&
   buf_byte(b, off) == c0 && buf_byte(b, off + 1) == c1 && buf_byte(b, off + 2) == c2 &&
   buf_byte(b, off + 3) == c3 && buf_byte(b, off + 4) == c4 && buf_byte(b, off + 5) == c5 &&
   buf_byte(b, off + 6) == c6) ? (
    let u0 = wr_u32(b, 296, off + 7) in
    let u1 = wr_u32(b, 308, len - 7) in
    let sp = (iterate(trim_l_step, 64 + (u0 + u1) * 0, 0, b)) % 1048576 in
    (sp < len - 7 && buf_byte(b, off + 7 + sp) == 58) ? (7 + sp + 1) : 0
  ) : 0;

// Strip leading node(...) / effect(...) prefix from line [s0, s1) in src_buf @ 147456
fn strip_attr_prefix(b:int, s0:int, s1:int) -> int =
  let len = s1 - s0 in
  let p1 = match_kw_node(b, 147456 + s0, len) == 1 ? (
    let u0 = wr_u32(b, 296, 147456) in
    let u1 = wr_u32(b, 308, s1) in
    let u2 = wr_u32(b, 312, 41) in
    let rp = (iterate(find_char_step, 256 + (u0 + u1 + u2) * 0, s0 + 4, b)) % 1048576 in
    rp < s1 ? ((iterate(trim_l_step, 128, rp + 1, b)) % 1048576) : s0
  ) : s0 in
  let len2 = s1 - p1 in
  match_kw_effect(b, 147456 + p1, len2) == 1 ? (
    let u0 = wr_u32(b, 296, 147456) in
    let u1 = wr_u32(b, 308, s1) in
    let u2 = wr_u32(b, 312, 41) in
    let rp = (iterate(find_char_step, 256 + (u0 + u1 + u2) * 0, p1 + 6, b)) % 1048576 in
    rp < s1 ? ((iterate(trim_l_step, 128, rp + 1, b)) % 1048576) : p1
  ) : p1;

// Parse one line of source file in src_buf @ 147456 (len in b[272])
effect(write, exit_group)
fn parse_src_line_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let sz = rd_u32(b, 272) in
  p >= sz ? (1048576 + p) :
  let u0 = wr_u32(b, 296, 147456) in
  let u1 = wr_u32(b, 308, sz) in
  let le = (iterate(find_nl_step, 4096 + (u0 + u1) * 0, p, b)) % 1048576 in
  let u2 = wr_u32(b, 308, le) in
  let ce = (iterate(find_comment_step, 4096 + u2 * 0, p, b)) % 1048576 in
  let u3 = wr_u32(b, 308, ce) in
  let u4 = wr_u32(b, 304, p) in
  let s0 = (iterate(trim_l_step, 512 + (u3 + u4) * 0, p, b)) % 1048576 in
  let s1 = (iterate(trim_r_step, 512, ce, b)) % 1048576 in
  let in_law = rd_u32(b, 280) in
  let in_fsig = rd_u32(b, 288) in
  let r = in_law == 1 ? (
    let lid = rd_u32(b, 284) in
    let u5 = wr_u32(b, 308, s1) in
    let u6 = wr_u32(b, 312, 125) in
    let rb = (iterate(find_char_step, 1024 + (u5 + u6) * 0, s0, b)) % 1048576 in
    rb < s1 ? (
      let u7 = wr_u32(b, 308, rb) in
      let u8 = wr_u32(b, 304, s0) in
      let be = (iterate(trim_r_step, 256 + (u7 + u8) * 0, rb, b)) % 1048576 in
      let wa = be > s0 ? law_body_append(b, lid, 147456 + s0, be - s0) : 0 in
      wr_u32(b, 280, 0 + wa * 0)
    ) : (
      s1 > s0 ? law_body_append(b, lid, 147456 + s0, s1 - s0) : 0
    )
  ) :
  (s1 > s0 && match_kw_law(b, 147456 + s0, s1 - s0) == 1) ? (
    let u5 = wr_u32(b, 308, s1) in
    let ns0 = (iterate(trim_l_step, 128 + u5 * 0, s0 + 3, b)) % 1048576 in
    let ns1 = (iterate(scan_ident_step, 128, ns0, b)) % 1048576 in
    let u6 = wr_u32(b, 312, 123) in
    let lb = (iterate(find_char_step, 1024 + u6 * 0, ns1, b)) % 1048576 in
    lb >= s1 ? 0 :
    let lid = law_get_or_add(b, 147456 + ns0, ns1 - ns0) in
    lid < 0 ? die_code(1) :
    let ur0 = wr_u32(b, 296, 147456) in
    let ur1 = wr_u32(b, 308, s1) in
    let u7 = wr_u32(b, 312, 125) in
    let rb = (iterate(find_char_step, 1024 + (ur0 + ur1 + u7) * 0, lb + 1, b)) % 1048576 in
    let u8 = wr_u32(b, 308, rb < s1 ? rb : s1) in
    let bs0 = (iterate(trim_l_step, 128 + u8 * 0, lb + 1, b)) % 1048576 in
    let u9 = wr_u32(b, 304, bs0) in
    let bs1 = (iterate(trim_r_step, 128 + u9 * 0, rb < s1 ? rb : s1, b)) % 1048576 in
    rb < s1 ? (
      law_body_append(b, lid, 147456 + bs0, bs1 - bs0)
    ) : (
      let wa = bs1 > bs0 ? law_body_append(b, lid, 147456 + bs0, bs1 - bs0) : 0 in
      let w1 = wr_u32(b, 280, 1) in
      let w2 = wr_u32(b, 284, lid) in
      (wa + w1 + w2) * 0
    )
  ) :
  in_fsig == 1 ? (
    let fl = rd_u32(b, 292) in
    let ws = buf_set_byte(b, 1024 + fl, 32) in
    let cp_len = s1 - s0 in
    let safe = fl + 1 + cp_len < 1020 ? cp_len : (1020 - fl - 1) in
    let wc = safe > 0 ? copy_bb(b, 1024 + fl + 1, 147456 + s0, safe) : 0 in
    let nfl = fl + 1 + safe + (ws + wc) * 0 in
    let wf = wr_u32(b, 292, nfl) in
    let u5 = wr_u32(b, 296, 147456) in
    let u6 = wr_u32(b, 308, s1) in
    let u7 = wr_u32(b, 312, 41) in
    let rp = (iterate(find_char_step, 512 + (u5 + u6 + u7) * 0, s0, b)) % 1048576 in
    rp < s1 ? (
      let w0 = wr_u32(b, 288, 0 + wf * 0) in
      register_fn_sig(b, nfl + w0 * 0)
    ) : (wf * 0)
  ) : (
    let sig_s = strip_attr_prefix(b, s0, s1) in
    (sig_s < s1 && match_kw_fn(b, 147456 + sig_s, s1 - sig_s) == 1) ? (
      let u5 = wr_u32(b, 296, 147456) in
      let u6 = wr_u32(b, 308, s1) in
      let u7 = wr_u32(b, 312, 40) in
      let lp = (iterate(find_char_step, 512 + (u5 + u6 + u7) * 0, sig_s + 2, b)) % 1048576 in
      lp >= s1 ? 0 :
      let slen = s1 - sig_s in
      let safe = slen < 1020 ? slen : 1020 in
      let wc = copy_bb(b, 1024, 147456 + sig_s, safe) in
      let u8 = wr_u32(b, 312, 41) in
      let rp = (iterate(find_char_step, 512 + (wc + u8) * 0, lp + 1, b)) % 1048576 in
      rp < s1 ? (
        register_fn_sig(b, safe)
      ) : (
        let w0 = wr_u32(b, 288, 1) in
        let w1 = wr_u32(b, 292, safe) in
        (w0 + w1) * 0
      )
    ) : 0
  ) in
  (le < sz ? (le + 1) : sz) + r * 0;

// Emit stripped file contents (skipping import lines) to harness fd (b[344])
effect(write)
fn emit_src_lines_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let sz = rd_u32(b, 272) in
  p >= sz ? (1048576 + p) :
  let u0 = wr_u32(b, 296, 147456) in
  let u1 = wr_u32(b, 308, sz) in
  let le = (iterate(find_nl_step, 4096 + (u0 + u1) * 0, p, b)) % 1048576 in
  let le2 = (le > p && buf_byte(b, 147456 + le - 1) == 13) ? (le - 1) : le in
  let u2 = wr_u32(b, 308, le2) in
  let s0 = (iterate(trim_l_step, 512 + u2 * 0, p, b)) % 1048576 in
  let is_imp = match_kw_import(b, 147456 + s0, le2 - s0) in
  let hfd = rd_u32(b, 344) in
  let r = is_imp == 1 ? 0 : (
    let w0 = sys_write(hfd, b + 147456 + p, le2 - p) in
    let w1 = sys_write(hfd, "\n", 1) in
    w0 + w1
  ) in
  (le < sz ? (le + 1) : sz) + r * 0;

// Parse clauses in law body @ 1048576 + lid*16384 (len in law_tbl+12)
effect(write, exit_group)
fn parse_law_clause_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let lid = rd_u32(b, 332) in
  let lb = 16384 + lid * 64 in
  let base = 1048576 + lid * 16384 in
  let blen = rd_u32(b, lb + 12) in
  p >= blen ? (1048576 + p) :
  let u0 = wr_u32(b, 296, base) in
  let u1 = wr_u32(b, 308, blen) in
  let u2 = wr_u32(b, 312, 59) in
  let se = (iterate(find_char_step, 4096 + (u0 + u1 + u2) * 0, p, b)) % 1048576 in
  let u3 = wr_u32(b, 308, se) in
  let u4 = wr_u32(b, 304, p) in
  let s0 = (iterate(trim_l_step, 512 + (u3 + u4) * 0, p, b)) % 1048576 in
  let s1 = (iterate(trim_r_step, 512, se, b)) % 1048576 in
  let r = s1 <= s0 ? 0 : (
    let clen = s1 - s0 in
    let m_binds = match_kw5_colon(b, base + s0, clen, 98, 105, 110, 100, 115) in
    let m_when = m_binds > 0 ? 0 : match_kw4_colon(b, base + s0, clen, 119, 104, 101, 110) in
    let m_must = (m_binds > 0 || m_when > 0) ? 0 : match_kw4_colon(b, base + s0, clen, 109, 117, 115, 116) in
    let m_forb = (m_binds > 0 || m_when > 0 || m_must > 0) ? 0 : match_kw6_colon(b, base + s0, clen, 102, 111, 114, 98, 105, 100) in
    let m_wit = (m_binds > 0 || m_when > 0 || m_must > 0 || m_forb > 0) ? 0 : match_kw7_colon(b, base + s0, clen, 119, 105, 116, 110, 101, 115, 115) in
    let m_skip = m_binds > 0 ? m_binds : m_when > 0 ? m_when : m_must > 0 ? m_must : m_forb > 0 ? m_forb : m_wit in
    m_skip == 0 ? die_code(2) :
    let u5 = wr_u32(b, 296, base) in
    let u6 = wr_u32(b, 308, s1) in
    let v0 = (iterate(trim_l_step, 128 + (u5 + u6) * 0, s0 + m_skip, b)) % 1048576 in
    let vlen = s1 - v0 in
    m_binds > 0 ? (
      let off = pool_intern(b, base + v0, vlen) in
      let w0 = wr_u32(b, lb + 16, off) in
      wr_u32(b, lb + 20, vlen + w0 * 0)
    ) :
    m_when > 0 ? (
      let off = pool_intern(b, base + v0, vlen) in
      let w0 = wr_u32(b, lb + 24, off) in
      wr_u32(b, lb + 28, vlen + w0 * 0)
    ) :
    m_must > 0 ? (
      let off = pool_intern(b, base + v0, vlen) in
      let w0 = wr_u32(b, lb + 32, off) in
      wr_u32(b, lb + 36, vlen + w0 * 0)
    ) :
    m_forb > 0 ? (
      let off = pool_intern(b, base + v0, vlen) in
      let w0 = wr_u32(b, lb + 40, off) in
      wr_u32(b, lb + 44, vlen + w0 * 0)
    ) : (
      // witness: (<args>) => <expected>
      let ap = (iterate(find_arrow_step, 1024, v0, b)) % 1048576 in
      ap >= s1 ? die_code(3) :
      let u7 = wr_u32(b, 308, ap) in
      let u8 = wr_u32(b, 304, v0) in
      let ie = (iterate(trim_r_step, 128 + (u7 + u8) * 0, ap, b)) % 1048576 in
      let strip_p = (ie - v0 >= 2 && buf_byte(b, base + v0) == 40 && buf_byte(b, base + ie - 1) == 41) ? 1 : 0 in
      let i0_r = strip_p == 1 ? (v0 + 1) : v0 in
      let ie_r = strip_p == 1 ? (ie - 1) : ie in
      let u9 = wr_u32(b, 308, ie_r) in
      let i0 = (iterate(trim_l_step, 128 + u9 * 0, i0_r, b)) % 1048576 in
      let u10 = wr_u32(b, 304, i0) in
      let i1 = (iterate(trim_r_step, 128 + u10 * 0, ie_r, b)) % 1048576 in
      let u11 = wr_u32(b, 308, s1) in
      let e0 = (iterate(trim_l_step, 128 + u11 * 0, ap + 2, b)) % 1048576 in
      let wcnt = rd_u32(b, lb + 48) + 1 in
      let tw = rd_u32(b, 260) in
      tw >= 256 ? die_code(4) :
      let wb = 98304 + tw * 48 in
      let ioff = pool_intern(b, base + i0, i1 - i0) in
      let eoff = pool_intern(b, base + e0, s1 - e0) in
      let x0 = wr_u32(b, wb, lid) in
      let x1 = wr_u32(b, wb + 4, wcnt) in
      let x2 = wr_u32(b, wb + 8, ioff) in
      let x3 = wr_u32(b, wb + 12, i1 - i0) in
      let x4 = wr_u32(b, wb + 16, eoff) in
      let x5 = wr_u32(b, wb + 20, s1 - e0) in
      let x6 = wr_u32(b, lb + 48, wcnt) in
      wr_u32(b, 260, tw + 1 + (x0 + x1 + x2 + x3 + x4 + x5 + x6) * 0)
    )
  ) in
  (se < blen ? (se + 1) : blen) + r * 0;

effect(write, exit_group)
fn parse_all_laws_step(acc:int, i:int, b:int) -> int =
  let u = wr_u32(b, 332, i) in
  let r = iterate(parse_law_clause_step, 256 + u * 0, 0, b) in
  let lb = 16384 + i * 64 in
  let bl = rd_u32(b, lb + 20 + r * 0) in
  bl == 0 ? die_code(5) :
  let fid = fn_lookup(b, rd_u32(b, lb + 16), bl) in
  fid < 0 ? die_code(6) :
  rd_u32(b, lb + 48) == 0 ? die_code(7) :
  wr_u32(b, lb + 52, fid);

// Count comma-separated witness args at (ioff, ilen)
fn count_args_step(acc:int, k:int, b:int) -> int =
  let ioff = rd_u32(b, 296) in
  buf_byte(b, ioff + k) == 44 ? (acc + 1) : acc;

// Emit `let <pname> = (<arg>) in ` for each witness arg
effect(write)
fn emit_arg_let_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let hfd = rd_u32(b, 344) in
  let ioff = rd_u32(b, 352) in
  let ilen = rd_u32(b, 356) in
  let pstart = rd_u32(b, 360) in
  let aidx = rd_u32(b, 364) in
  p > ilen ? (1048576 + p) :
  let u0 = wr_u32(b, 296, ioff) in
  let u1 = wr_u32(b, 308, ilen) in
  let u2 = wr_u32(b, 312, 44) in
  let ce = (iterate(find_char_step, 1024 + (u0 + u1 + u2) * 0, p, b)) % 1048576 in
  let u3 = wr_u32(b, 308, ce) in
  let u4 = wr_u32(b, 304, p) in
  let a0 = (iterate(trim_l_step, 128 + (u3 + u4) * 0, p, b)) % 1048576 in
  let a1 = (iterate(trim_r_step, 128, ce, b)) % 1048576 in
  let pno = rd_u32(b, 65536 + (pstart + aidx) * 8) in
  let pnl = rd_u32(b, 65536 + (pstart + aidx) * 8 + 4) in
  let w0 = sys_write(hfd, "let ", 4) in
  let w1 = sys_write(hfd, b + pno, pnl) in
  let w2 = sys_write(hfd, " = (", 4) in
  let w3 = sys_write(hfd, b + ioff + a0, a1 - a0) in
  let w4 = sys_write(hfd, ") in ", 5) in
  let ua = wr_u32(b, 364, aidx + 1) in
  let nxt = ce < ilen ? (ce + 1) : (1048576 + ilen + 1) in
  nxt + (w0 + w1 + w2 + w3 + w4 + ua) * 0;

effect(write)
fn emit_call_args_step(acc:int, ai:int, b:int) -> int =
  let hfd = rd_u32(b, 344) in
  let pstart = rd_u32(b, 360) in
  let wsep = ai > 0 ? sys_write(hfd, ", ", 2) : 0 in
  let pno = rd_u32(b, 65536 + (pstart + ai) * 8) in
  let pnl = rd_u32(b, 65536 + (pstart + ai) * 8 + 4) in
  acc + wsep + sys_write(hfd, b + pno, pnl);

effect(write, exit_group)
fn emit_witness_fn_step(acc:int, wi:int, b:int) -> int =
  let hfd = rd_u32(b, 344) in
  let mfd = rd_u32(b, 348) in
  let wb = 98304 + wi * 48 in
  let lid = rd_u32(b, wb) in
  let widx = rd_u32(b, wb + 4) in
  let ioff = rd_u32(b, wb + 8) in
  let ilen = rd_u32(b, wb + 12) in
  let eoff = rd_u32(b, wb + 16) in
  let elen = rd_u32(b, wb + 20) in
  let lb = 16384 + lid * 64 in
  let lname_o = rd_u32(b, lb) in
  let lname_l = rd_u32(b, lb + 4) in
  let binds_o = rd_u32(b, lb + 16) in
  let binds_l = rd_u32(b, lb + 20) in
  let when_o = rd_u32(b, lb + 24) in
  let when_l = rd_u32(b, lb + 28) in
  let must_o = rd_u32(b, lb + 32) in
  let must_l = rd_u32(b, lb + 36) in
  let forb_o = rd_u32(b, lb + 40) in
  let forb_l = rd_u32(b, lb + 44) in
  let fid = rd_u32(b, lb + 52) in
  let fb = 32768 + fid * 64 in
  let pcount = rd_u32(b, fb + 8) in
  let pstart = rd_u32(b, fb + 12) in
  let u0 = wr_u32(b, 296, ioff) in
  let nargs = ilen == 0 ? 0 : (iterate(count_args_step, ilen + u0 * 0, 1, b)) in
  nargs != pcount ? die_code(8) :
  let u1 = wr_u32(b, 352, ioff) in
  let u2 = wr_u32(b, 356, ilen) in
  let u3 = wr_u32(b, 360, pstart) in
  // __gs_law_res_<i>
  let a0 = sys_write(hfd, "fn __gs_law_res_", 16) in
  let a1 = wr_u(hfd, b, wi + 1) in
  let a2 = sys_write(hfd, "(dummy: int) -> int =\n  ", 24) in
  let u4 = wr_u32(b, 364, 0) in
  let a3 = pcount > 0 ? iterate(emit_arg_let_step, pcount + (u1 + u2 + u3 + u4) * 0, 0, b) : 0 in
  let a4 = sys_write(hfd, b + binds_o, binds_l) in
  let a5 = sys_write(hfd, "(", 1) in
  let a6 = iterate(emit_call_args_step, pcount, 0, b) in
  let a7 = sys_write(hfd, ");\n", 3) in
  // __gs_law_chk_<i>
  let c0 = sys_write(hfd, "fn __gs_law_chk_", 16) in
  let c1 = wr_u(hfd, b, wi + 1) in
  let c2 = sys_write(hfd, "(dummy: int) -> int =\n  ", 24) in
  let u5 = wr_u32(b, 364, 0) in
  let c3 = pcount > 0 ? iterate(emit_arg_let_step, pcount + u5 * 0, 0, b) : 0 in
  let c4 = sys_write(hfd, "let result = ", 13) in
  let c5 = sys_write(hfd, b + binds_o, binds_l) in
  let c6 = sys_write(hfd, "(", 1) in
  let c7 = iterate(emit_call_args_step, pcount, 0, b) in
  let c8 = sys_write(hfd, ") in\n  let __w = ((", 19) in
  let c9 = when_l > 0 ? sys_write(hfd, b + when_o, when_l) : sys_write(hfd, "1 == 1", 6) in
  let c10 = sys_write(hfd, ") ? 1 : 0) in\n  let __f = ((", 28) in
  let c11 = forb_l > 0 ? sys_write(hfd, b + forb_o, forb_l) : sys_write(hfd, "0 == 1", 6) in
  let c12 = sys_write(hfd, ") ? 1 : 0) in\n  let __m = ((", 28) in
  let c13 = must_l > 0 ? sys_write(hfd, b + must_o, must_l) : sys_write(hfd, "1 == 1", 6) in
  let c14 = sys_write(hfd, ") ? 1 : 0) in\n  (__w == 1 && __f == 1) ? 3 : ((__w == 1 && __m == 0) ? 2 : (result == (", 87) in
  let c15 = sys_write(hfd, b + eoff, elen) in
  let c16 = sys_write(hfd, ") ? 0 : 1));\n", 13) in
  // meta_out row: wi+1 \t lname \t widx \t binds \t in \t exp \n
  let m0 = wr_u(mfd, b, wi + 1) in
  let m1 = sys_write(mfd, "\t", 1) in
  let m2 = sys_write(mfd, b + lname_o, lname_l) in
  let m3 = sys_write(mfd, "\t", 1) in
  let m4 = wr_u(mfd, b, widx) in
  let m5 = sys_write(mfd, "\t", 1) in
  let m6 = sys_write(mfd, b + binds_o, binds_l) in
  let m7 = sys_write(mfd, "\t", 1) in
  let m8 = sys_write(mfd, b + ioff, ilen) in
  let m9 = sys_write(mfd, "\t", 1) in
  let m10 = sys_write(mfd, b + eoff, elen) in
  let m11 = sys_write(mfd, "\n", 1) in
  acc + (a0+a1+a2+a3+a4+a5+a6+a7+c0+c1+c2+c3+c4+c5+c6+c7+c8+c9+c10+c11+c12+c13+c14+c15+c16+m0+m1+m2+m3+m4+m5+m6+m7+m8+m9+m10+m11) * 0;

effect(write)
fn emit_runner_step(acc:int, wi:int, b:int) -> int =
  let hfd = rd_u32(b, 344) in
  let tw = rd_u32(b, 260) in
  let off_res = wi * 2 in
  let off_chk = off_res + 1 in
  let w0 = sys_write(hfd, "  let __r", 9) in
  let w1 = wr_u(hfd, b, wi + 1) in
  let w2 = sys_write(hfd, "a = ints_set(", 13) in
  let w3 = wi == 0 ? sys_write(hfd, "r", 1) : (
    let wa = sys_write(hfd, "__r", 3) in
    let wb = wr_u(hfd, b, wi) in
    let wc = sys_write(hfd, "b", 1) in
    wa + wb + wc
  ) in
  let w4 = sys_write(hfd, ", ", 2) in
  let w5 = wr_u(hfd, b, off_res) in
  let w6 = sys_write(hfd, ", __gs_law_res_", 15) in
  let w7 = wr_u(hfd, b, wi + 1) in
  let w8 = sys_write(hfd, "(0)) in\n", 8) in
  let w9 = wi + 1 == tw ? (
    let x0 = sys_write(hfd, "  ints_set(__r", 14) in
    let x1 = wr_u(hfd, b, wi + 1) in
    let x2 = sys_write(hfd, "a, ", 3) in
    let x3 = wr_u(hfd, b, off_chk) in
    let x4 = sys_write(hfd, ", __gs_law_chk_", 15) in
    let x5 = wr_u(hfd, b, wi + 1) in
    let x6 = sys_write(hfd, "(0));\n", 6) in
    x0 + x1 + x2 + x3 + x4 + x5 + x6
  ) : (
    let x0 = sys_write(hfd, "  let __r", 9) in
    let x1 = wr_u(hfd, b, wi + 1) in
    let x2 = sys_write(hfd, "b = ints_set(__r", 16) in
    let x3 = wr_u(hfd, b, wi + 1) in
    let x4 = sys_write(hfd, "a, ", 3) in
    let x5 = wr_u(hfd, b, off_chk) in
    let x6 = sys_write(hfd, ", __gs_law_chk_", 15) in
    let x7 = wr_u(hfd, b, wi + 1) in
    let x8 = sys_write(hfd, "(0)) in\n", 8) in
    x0 + x1 + x2 + x3 + x4 + x5 + x6 + x7 + x8
  ) in
  acc + (w0+w1+w2+w3+w4+w5+w6+w7+w8+w9) * 0;

// Pass 1: parse each input file
effect(openat, read, write, close, exit_group)
fn parse_file_arg_step(acc:int, idx:int, b:int) -> int =
  let fp = cli_argv_ptr(4 + idx) in
  let fd = sys_openat(0 - 100, fp, 0, 0) in
  fd < 0 ? die_code(10) :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? rd_u64(b, 48) : 0 in
  let ok = (fst == 0 && sz >= 0 && sz <= 262144) ? 1 : 0 in
  let got = (ok == 1 && sz > 0) ? sys_read(fd, b + 147456, sz) : 0 in
  let cl = sys_close(fd) in
  (ok == 0 || got != sz || cl != 0) ? die_code(11) :
  let u0 = wr_u32(b, 272, sz) in
  let u1 = wr_u32(b, 280, 0) in
  let u2 = wr_u32(b, 288, 0) in
  let r = sz > 0 ? iterate(parse_src_line_step, 16384 + (u0 + u1 + u2) * 0, 0, b) : 0 in
  rd_u32(b, 280 + r * 0) == 1 ? die_code(12) : acc;

// Pass 2: emit stripped lines of each input file to harness_out
effect(openat, read, write, close, exit_group)
fn emit_file_arg_step(acc:int, idx:int, b:int) -> int =
  let fp = cli_argv_ptr(4 + idx) in
  let fd = sys_openat(0 - 100, fp, 0, 0) in
  fd < 0 ? die_code(13) :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? rd_u64(b, 48) : 0 in
  let got = sz > 0 ? sys_read(fd, b + 147456, sz) : 0 in
  let cl = sys_close(fd) in
  (fst != 0 || got != sz || cl != 0) ? die_code(14) :
  let u0 = wr_u32(b, 272, sz) in
  sz > 0 ? iterate(emit_src_lines_step, 16384 + u0 * 0, 0, b) : acc;

effect(openat, read, write, close, mmap, exit_group)
fn run_extract(ac:int, b:int) -> int =
  let nfiles = ac - 4 in
  let p1 = iterate(parse_file_arg_step, nfiles, 0, b) in
  let law_n = rd_u32(b, 256 + p1 * 0) in
  let cfd = sys_openat(0 - 100, cli_argv_ptr(3), 577, 420) in
  cfd < 0 ? die_code(20) :
  law_n == 0 ? (
    let cw = sys_write(cfd, "0 0\n", 4) in
    let ccl = sys_close(cfd) in
    sys_exit((cw == 4 && ccl == 0) ? 0 : 1)
  ) : (
    let pl = iterate(parse_all_laws_step, law_n, 0, b) in
    let tw = rd_u32(b, 260 + pl * 0) in
    let hfd = sys_openat(0 - 100, cli_argv_ptr(1), 577, 420) in
    let mfd = sys_openat(0 - 100, cli_argv_ptr(2), 577, 420) in
    (hfd < 0 || mfd < 0) ? die_code(21) :
    let u0 = wr_u32(b, 344, hfd) in
    let u1 = wr_u32(b, 348, mfd) in
    let p2 = iterate(emit_file_arg_step, nfiles + (u0 + u1) * 0, 0, b) in
    let hdr = sys_write(hfd, "\n// [synthesized by gs-law-verify.sh]\n", 38 + p2 * 0) in
    let ew = iterate(emit_witness_fn_step, tw + hdr * 0, 0, b) in
    let rh = sys_write(hfd, "fn __gs_law_runner(r: ints) -> ints =\n", 38 + ew * 0) in
    let er = iterate(emit_runner_step, tw + rh * 0, 0, b) in
    let cw0 = wr_u(cfd, b, law_n + er * 0) in
    let cw1 = sys_write(cfd, " ", 1) in
    let cw2 = wr_u(cfd, b, tw) in
    let cw3 = sys_write(cfd, "\n", 1) in
    let cl0 = sys_close(hfd) in
    let cl1 = sys_close(mfd) in
    let cl2 = sys_close(cfd) in
    sys_exit((cl0 + cl1 + cl2 + (cw0 + cw1 + cw2 + cw3) * 0) == 0 ? 0 : 1)
  );

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let ac = cli_argc() in
  ac < 5 ? sys_exit(2) :
  let b = sys_mmap_rw(2097152) in
  b <= 0 ? sys_exit(1) :
  run_extract(ac, b);
