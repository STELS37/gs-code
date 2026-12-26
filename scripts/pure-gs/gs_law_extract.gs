// Pure-GS zero-libc law/witness extractor & harness emitter for gs-law-verify.sh (zero recursion).
// Usage: gs_law_extract.elf <harness_out> <meta_out> <counts_out> <file1> [file2 ...]

/// Reads a little-endian 32-bit unsigned integer from buffer b at offset off.
fn w21_79f165_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Reads a little-endian 64-bit unsigned integer from buffer b at offset off.
fn w21_79f165_rd_u64(b:int, off:int) -> int =
  w21_79f165_rd_u32(b, off) + w21_79f165_rd_u32(b, off + 4) * 4294967296;

/// Writes a little-endian 32-bit unsigned integer into buffer b at offset off.
fn w21_79f165_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

/// Returns 1 if byte c is any ASCII whitespace character including newline.
fn w29_law_extrac_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

/// Returns 1 if byte c is horizontal whitespace (space or tab).
fn is_hws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

/// Returns 1 if byte c is an ASCII letter or underscore.
fn w29_law_extrac_is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// Returns 1 if byte c is an ASCII letter, digit, or underscore.
fn w21_79f165_is_alnum(c:int) -> int =
  (w29_law_extrac_is_alpha(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

/// Copies one byte within buffer b during a bounded intra-buffer copy loop.
fn w21_79f165_copy_bb_step(acc:int, k:int, b:int) -> int =
  let dst = w21_79f165_rd_u32(b, 296) in
  let src = w21_79f165_rd_u32(b, 300) in
  buf_set_byte(b, dst + k, buf_byte(b, src + k));

/// Copies len bytes within buffer b from src to dst.
fn w21_79f165_copy_bb(b:int, dst:int, src:int, len:int) -> int =
  let u0 = w21_79f165_wr_u32(b, 296, dst) in
  let u1 = w21_79f165_wr_u32(b, 300, src) in
  iterate(w21_79f165_copy_bb_step, len + (u0 + u1) * 0, 0, b);

/// Compares one byte pair within buffer b and clears equality flag on mismatch.
fn w21_79f165_eq_bb_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = w21_79f165_rd_u32(b, 296) in
  let c = w21_79f165_rd_u32(b, 300) in
  buf_byte(b, a + k) == buf_byte(b, c + k) ? 1 : 0;

/// Returns 1 if slices [a, alen) and [c, clen) in buffer b match byte-for-byte.
fn w21_79f165_eq_bb(b:int, a:int, alen:int, c:int, clen:int) -> int =
  alen != clen ? 0 :
  alen == 0 ? 1 :
  let u0 = w21_79f165_wr_u32(b, 296, a) in
  let u1 = w21_79f165_wr_u32(b, 300, c) in
  iterate(w21_79f165_eq_bb_step, alen + (u0 + u1) * 0, 1, b);

/// Appends len bytes from src into the string pool in buffer b and returns its offset.
fn w21_79f165_pool_intern(b:int, src:int, len:int) -> int =
  let off = w21_79f165_rd_u32(b, 268) in
  let base = 409600 in
  (off + len + 4 > 638976) ? (0 - 1) :
  let c = w21_79f165_copy_bb(b, base + off, src, len) in
  let z = buf_set_byte(b, base + off + len, 0) in
  let u = w21_79f165_wr_u32(b, 268, off + len + 1 + (c + z) * 0) in
  (base + off) + u * 0;

// Append [src, src+len) into law_body_buf @ b+1048576 + law_id*16384 (len in law_tbl+12)
/// Appends a law clause slice of length len to law entry lid in buffer b.
fn law_body_append(b:int, lid:int, src:int, len:int) -> int =
  let lb = 16384 + lid * 64 in
  let cur = w21_79f165_rd_u32(b, lb + 12) in
  let dst_base = 1048576 + lid * 16384 in
  (cur + len + 2 > 16384) ? 0 :
  let wn = buf_set_byte(b, dst_base + cur, 10) in
  let c = w21_79f165_copy_bb(b, dst_base + cur + 1, src, len) in
  w21_79f165_wr_u32(b, lb + 12, cur + 1 + len + (wn + c) * 0);

// Format unsigned int v into b+2048, return len
/// Counts one base-10 digit while sizing an unsigned integer for formatting.
fn fmt_u_count_step(acc:int, k:int, v:int) -> int =
  v == 0 ? acc :
  let n = acc % 1024 in
  let cur = v in
  n == 0 ? acc : acc;

/// Writes one base-10 digit in reverse order during unsigned integer formatting.
fn fmt_u_write_digits_step(acc:int, k:int, b:int) -> int =
  let v = w21_79f165_rd_u32(b, 336) in
  v == 0 ? acc :
  let w = buf_set_byte(b, 2048 + acc, 48 + (v % 10)) in
  let uv = w21_79f165_wr_u32(b, 336, v / 10) in
  acc + 1 + (w + uv) * 0;

/// Reverses one formatted digit byte into canonical left-to-right order.
fn w21_79f165_fmt_u_rev_step(acc:int, k:int, b:int) -> int =
  let n = w21_79f165_rd_u32(b, 340) in
  let i = k in
  let j = n - 1 - k in
  i >= j ? acc :
  let ci = buf_byte(b, 2048 + i) in
  let cj = buf_byte(b, 2048 + j) in
  let w0 = buf_set_byte(b, 2048 + i, cj) in
  let w1 = buf_set_byte(b, 2048 + j, ci) in
  acc + (w0 + w1) * 0;

/// Formats unsigned integer v as decimal ASCII in buffer b and returns digit count.
fn w21_79f165_fmt_u(b:int, v:int) -> int =
  v == 0 ? (
    let w = buf_set_byte(b, 2048, 48) in
    1 + w * 0
  ) : (
    let u0 = w21_79f165_wr_u32(b, 336, v) in
    let n = iterate(fmt_u_write_digits_step, 20 + u0 * 0, 0, b) in
    let u1 = w21_79f165_wr_u32(b, 340, n) in
    let rv = iterate(w21_79f165_fmt_u_rev_step, (n / 2) + u1 * 0, 0, b) in
    n + rv * 0
  );

effect(write)
/// Formats and writes unsigned integer v to file descriptor fd.
fn w21_79f165_wr_u(fd:int, b:int, v:int) -> int =
  let n = w21_79f165_fmt_u(b, v) in
  sys_write(fd, b + 2048, n);

effect(write, exit_group)
/// Writes a short fatal error code marker and exits with non-zero status code.
fn die_code(code:int) -> int =
  let a = sys_write(2, "GS_LAW_ERROR: parse or validation error\n", 40) in
  sys_exit(1 + (a + code) * 0);

// Generic scanners on b+base
/// Advances scanner state until the next newline byte or end of line buffer.
fn w21_79f165_find_nl_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_79f165_rd_u32(b, 296) in
  let endp = w21_79f165_rd_u32(b, 308) in
  (p < endp && buf_byte(b, base + p) != 10) ? (p + 1) : (1048576 + p);

/// Advances scanner state until the target delimiter character is found.
fn w21_79f165_find_char_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_79f165_rd_u32(b, 296) in
  let endp = w21_79f165_rd_u32(b, 308) in
  let ch = w21_79f165_rd_u32(b, 312) in
  (p < endp && buf_byte(b, base + p) != ch) ? (p + 1) : (1048576 + p);

/// Scans for the start of a line comment token outside literal context.
fn find_comment_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_79f165_rd_u32(b, 296) in
  let endp = w21_79f165_rd_u32(b, 308) in
  (p + 1 < endp && buf_byte(b, base + p) == 47 && buf_byte(b, base + p + 1) == 47) ? (1048576 + p) :
  p >= endp ? (1048576 + endp) : (p + 1);

/// Advances start offset past leading horizontal whitespace.
fn w21_79f165_trim_l_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_79f165_rd_u32(b, 296) in
  let endp = w21_79f165_rd_u32(b, 308) in
  (p < endp && w29_law_extrac_is_ws(buf_byte(b, base + p)) == 1) ? (p + 1) : (1048576 + p);

/// Decrements end offset past trailing horizontal whitespace.
fn w21_79f165_trim_r_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let e = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_79f165_rd_u32(b, 296) in
  let startp = w21_79f165_rd_u32(b, 304) in
  (e > startp && w29_law_extrac_is_ws(buf_byte(b, base + e - 1)) == 1) ? (e - 1) : (1048576 + e);

/// Advances scanner state across consecutive identifier characters.
fn w21_79f165_scan_ident_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_79f165_rd_u32(b, 296) in
  let endp = w21_79f165_rd_u32(b, 308) in
  (p < endp && w21_79f165_is_alnum(buf_byte(b, base + p)) == 1) ? (p + 1) : (1048576 + p);

// Find arrow "=>" in [s, e) at base
/// Scans forward for the "->" return-type arrow delimiter in a signature line.
fn w21_79f165_find_arrow_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_79f165_rd_u32(b, 296) in
  let endp = w21_79f165_rd_u32(b, 308) in
  (p + 1 < endp && buf_byte(b, base + p) == 61 && buf_byte(b, base + p + 1) == 62) ? (1048576 + p) :
  p >= endp ? (1048576 + endp) : (p + 1);

// Lookups
/// Compares the candidate law name against registered law table entry i.
fn law_lookup_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let qoff = w21_79f165_rd_u32(b, 316) in
  let qlen = w21_79f165_rd_u32(b, 320) in
  let lb = 16384 + i * 64 in
  w21_79f165_eq_bb(b, qoff, qlen, w21_79f165_rd_u32(b, lb), w21_79f165_rd_u32(b, lb + 4)) == 1 ? i : acc;

/// Returns existing law table ID for [off, len) or registers a new entry.
fn law_get_or_add(b:int, off:int, len:int) -> int =
  let cnt = w21_79f165_rd_u32(b, 256) in
  let u0 = w21_79f165_wr_u32(b, 316, off) in
  let u1 = w21_79f165_wr_u32(b, 320, len) in
  let found = iterate(law_lookup_step, cnt + (u0 + u1) * 0, 0 - 1, b) in
  found >= 0 ? found :
  cnt >= 64 ? (0 - 1) :
  let noff = w21_79f165_pool_intern(b, off, len) in
  let lb = 16384 + cnt * 64 in
  let w0 = w21_79f165_wr_u32(b, lb, noff) in
  let w1 = w21_79f165_wr_u32(b, lb + 4, len) in
  let w2 = w21_79f165_wr_u32(b, lb + 12, 0) in
  let w3 = w21_79f165_wr_u32(b, lb + 20, 0) in
  let w4 = w21_79f165_wr_u32(b, lb + 28, 0) in
  let w5 = w21_79f165_wr_u32(b, lb + 36, 0) in
  let w6 = w21_79f165_wr_u32(b, lb + 44, 0) in
  let w7 = w21_79f165_wr_u32(b, lb + 48, 0) in
  let w8 = w21_79f165_wr_u32(b, 256, cnt + 1 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) * 0) in
  cnt + w8 * 0;

/// Compares the candidate function name against registered signature entry i.
fn fn_lookup_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let qoff = w21_79f165_rd_u32(b, 316) in
  let qlen = w21_79f165_rd_u32(b, 320) in
  let fb = 32768 + i * 64 in
  w21_79f165_eq_bb(b, qoff, qlen, w21_79f165_rd_u32(b, fb), w21_79f165_rd_u32(b, fb + 4)) == 1 ? i : acc;

/// Returns signature table index for function name [off, len), or -1 if absent.
fn fn_lookup(b:int, off:int, len:int) -> int =
  let cnt = w21_79f165_rd_u32(b, 264) in
  let u0 = w21_79f165_wr_u32(b, 316, off) in
  let u1 = w21_79f165_wr_u32(b, 320, len) in
  iterate(fn_lookup_step, cnt + (u0 + u1) * 0, 0 - 1, b);

// Parse fn signature stored in b+1024..1024+len
/// Parses one parameter declaration inside a function signature list.
fn parse_param_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = w21_79f165_rd_u32(b, 324) in
  p >= endp ? (1048576 + p) :
  let u0 = w21_79f165_wr_u32(b, 296, 1024) in
  let u1 = w21_79f165_wr_u32(b, 308, endp) in
  let u2 = w21_79f165_wr_u32(b, 312, 44) in
  let ce = (iterate(w21_79f165_find_char_step, 1024 + (u0 + u1 + u2) * 0, p, b)) % 1048576 in
  let u3 = w21_79f165_wr_u32(b, 308, ce) in
  let u4 = w21_79f165_wr_u32(b, 304, p) in
  let ts = (iterate(w21_79f165_trim_l_step, 256 + (u3 + u4) * 0, p, b)) % 1048576 in
  let te = (iterate(w21_79f165_trim_r_step, 256, ce, b)) % 1048576 in
  let r = te <= ts ? 0 : (
    let u5 = w21_79f165_wr_u32(b, 308, te) in
    let u6 = w21_79f165_wr_u32(b, 312, 58) in
    let col = (iterate(w21_79f165_find_char_step, 256 + (u5 + u6) * 0, ts, b)) % 1048576 in
    let u7 = w21_79f165_wr_u32(b, 308, col) in
    let u8 = w21_79f165_wr_u32(b, 304, ts) in
    let pe = col < te ? ((iterate(w21_79f165_trim_r_step, 256 + (u7 + u8) * 0, col, b)) % 1048576) : te in
    let fid = w21_79f165_rd_u32(b, 328) in
    let fb = 32768 + fid * 64 in
    let pc = w21_79f165_rd_u32(b, fb + 8) in
    let p_total = w21_79f165_rd_u32(b, 276) in
    let poff = w21_79f165_pool_intern(b, 1024 + ts, pe - ts) in
    let w0 = w21_79f165_wr_u32(b, 65536 + p_total * 8, poff) in
    let w1 = w21_79f165_wr_u32(b, 65536 + p_total * 8 + 4, pe - ts) in
    let w2 = w21_79f165_wr_u32(b, 276, p_total + 1) in
    let w3 = w21_79f165_wr_u32(b, fb + 8, pc + 1) in
    (w0 + w1 + w2 + w3) * 0
  ) in
  (ce < endp ? (ce + 1) : endp) + r * 0;

/// Parses and stores a function signature line into the extractor table.
fn register_fn_sig(b:int, len:int) -> int =
  // expects "fn <name>(<params>)" at b+1024
  let u0 = w21_79f165_wr_u32(b, 296, 1024) in
  let u1 = w21_79f165_wr_u32(b, 308, len) in
  let ns0 = (iterate(w21_79f165_trim_l_step, 128 + (u0 + u1) * 0, 2, b)) % 1048576 in
  let ns1 = (iterate(w21_79f165_scan_ident_step, 128, ns0, b)) % 1048576 in
  let u2 = w21_79f165_wr_u32(b, 312, 40) in
  let lp = (iterate(w21_79f165_find_char_step, 1024 + u2 * 0, ns1, b)) % 1048576 in
  let u3 = w21_79f165_wr_u32(b, 312, 41) in
  let rp = (iterate(w21_79f165_find_char_step, 1024 + u3 * 0, lp + 1, b)) % 1048576 in
  (lp >= len || rp >= len || ns1 <= ns0) ? 0 :
  let fid = fn_lookup(b, 1024 + ns0, ns1 - ns0) in
  let id = fid >= 0 ? fid : (
    let cnt = w21_79f165_rd_u32(b, 264) in
    cnt >= 512 ? (0 - 1) :
    let u4 = w21_79f165_wr_u32(b, 264, cnt + 1) in
    cnt + u4 * 0
  ) in
  id < 0 ? 0 :
  let noff = w21_79f165_pool_intern(b, 1024 + ns0, ns1 - ns0) in
  let pstart = w21_79f165_rd_u32(b, 276) in
  let fb = 32768 + id * 64 in
  let w0 = w21_79f165_wr_u32(b, fb, noff) in
  let w1 = w21_79f165_wr_u32(b, fb + 4, ns1 - ns0) in
  let w2 = w21_79f165_wr_u32(b, fb + 8, 0) in
  let w3 = w21_79f165_wr_u32(b, fb + 12, pstart) in
  let u5 = w21_79f165_wr_u32(b, 324, rp) in
  let u6 = w21_79f165_wr_u32(b, 328, id) in
  let u7 = w21_79f165_wr_u32(b, 308, rp) in
  let ps0 = (iterate(w21_79f165_trim_l_step, 128 + (w0 + w1 + w2 + w3 + u5 + u6 + u7) * 0, lp + 1, b)) % 1048576 in
  ps0 < rp ? iterate(parse_param_step, 64, ps0, b) : 0;

// Keyword prefix match helpers on b+base+pos
/// Returns 1 if slice [off, len) equals the keyword "law".
fn match_kw_law(b:int, off:int, len:int) -> int =
  (len >= 4 &&
   buf_byte(b, off) == 108 && buf_byte(b, off + 1) == 97 && buf_byte(b, off + 2) == 119 &&
   is_hws(buf_byte(b, off + 3)) == 1) ? 1 : 0;

/// Returns 1 if slice [off, len) equals the keyword "fn".
fn match_kw_fn(b:int, off:int, len:int) -> int =
  (len >= 3 &&
   buf_byte(b, off) == 102 && buf_byte(b, off + 1) == 110 &&
   is_hws(buf_byte(b, off + 2)) == 1) ? 1 : 0;

/// Returns 1 if slice [off, len) equals the keyword "node".
fn match_kw_node(b:int, off:int, len:int) -> int =
  (len >= 5 &&
   buf_byte(b, off) == 110 && buf_byte(b, off + 1) == 111 && buf_byte(b, off + 2) == 100 && buf_byte(b, off + 3) == 101 &&
   (buf_byte(b, off + 4) == 40 || is_hws(buf_byte(b, off + 4)) == 1)) ? 1 : 0;

/// Returns 1 if slice [off, len) equals the keyword "effect".
fn match_kw_effect(b:int, off:int, len:int) -> int =
  (len >= 7 &&
   buf_byte(b, off) == 101 && buf_byte(b, off + 1) == 102 && buf_byte(b, off + 2) == 102 &&
   buf_byte(b, off + 3) == 101 && buf_byte(b, off + 4) == 99 && buf_byte(b, off + 5) == 116 &&
   (buf_byte(b, off + 6) == 40 || is_hws(buf_byte(b, off + 6)) == 1)) ? 1 : 0;

/// Returns 1 if slice [off, len) equals the keyword "import".
fn match_kw_import(b:int, off:int, len:int) -> int =
  (len >= 7 &&
   buf_byte(b, off) == 105 && buf_byte(b, off + 1) == 109 && buf_byte(b, off + 2) == 112 &&
   buf_byte(b, off + 3) == 111 && buf_byte(b, off + 4) == 114 && buf_byte(b, off + 5) == 116 &&
   is_hws(buf_byte(b, off + 6)) == 1) ? 1 : 0;

/// Returns 1 if slice [off, len) matches a 5-character keyword followed by colon.
fn match_kw5_colon(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (len >= 6 &&
   buf_byte(b, off) == c0 && buf_byte(b, off + 1) == c1 && buf_byte(b, off + 2) == c2 &&
   buf_byte(b, off + 3) == c3 && buf_byte(b, off + 4) == c4) ? (
    let u0 = w21_79f165_wr_u32(b, 296, off + 5) in
    let u1 = w21_79f165_wr_u32(b, 308, len - 5) in
    let sp = (iterate(w21_79f165_trim_l_step, 64 + (u0 + u1) * 0, 0, b)) % 1048576 in
    (sp < len - 5 && buf_byte(b, off + 5 + sp) == 58) ? (5 + sp + 1) : 0
  ) : 0;

/// Returns 1 if slice [off, len) matches a 4-character keyword followed by colon.
fn match_kw4_colon(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (len >= 5 &&
   buf_byte(b, off) == c0 && buf_byte(b, off + 1) == c1 && buf_byte(b, off + 2) == c2 &&
   buf_byte(b, off + 3) == c3) ? (
    let u0 = w21_79f165_wr_u32(b, 296, off + 4) in
    let u1 = w21_79f165_wr_u32(b, 308, len - 4) in
    let sp = (iterate(w21_79f165_trim_l_step, 64 + (u0 + u1) * 0, 0, b)) % 1048576 in
    (sp < len - 4 && buf_byte(b, off + 4 + sp) == 58) ? (4 + sp + 1) : 0
  ) : 0;

/// Returns 1 if slice [off, len) matches a 6-character keyword followed by colon.
fn match_kw6_colon(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  (len >= 7 &&
   buf_byte(b, off) == c0 && buf_byte(b, off + 1) == c1 && buf_byte(b, off + 2) == c2 &&
   buf_byte(b, off + 3) == c3 && buf_byte(b, off + 4) == c4 && buf_byte(b, off + 5) == c5) ? (
    let u0 = w21_79f165_wr_u32(b, 296, off + 6) in
    let u1 = w21_79f165_wr_u32(b, 308, len - 6) in
    let sp = (iterate(w21_79f165_trim_l_step, 64 + (u0 + u1) * 0, 0, b)) % 1048576 in
    (sp < len - 6 && buf_byte(b, off + 6 + sp) == 58) ? (6 + sp + 1) : 0
  ) : 0;

/// Returns 1 if slice [off, len) matches a 7-character keyword followed by colon.
fn match_kw7_colon(b:int, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  (len >= 8 &&
   buf_byte(b, off) == c0 && buf_byte(b, off + 1) == c1 && buf_byte(b, off + 2) == c2 &&
   buf_byte(b, off + 3) == c3 && buf_byte(b, off + 4) == c4 && buf_byte(b, off + 5) == c5 &&
   buf_byte(b, off + 6) == c6) ? (
    let u0 = w21_79f165_wr_u32(b, 296, off + 7) in
    let u1 = w21_79f165_wr_u32(b, 308, len - 7) in
    let sp = (iterate(w21_79f165_trim_l_step, 64 + (u0 + u1) * 0, 0, b)) % 1048576 in
    (sp < len - 7 && buf_byte(b, off + 7 + sp) == 58) ? (7 + sp + 1) : 0
  ) : 0;

// Strip leading node(...) / effect(...) prefix from line [s0, s1) in src_buf @ 147456
/// Skips leading annotation attributes on source slice [s0, s1) and returns new start.
fn strip_attr_prefix(b:int, s0:int, s1:int) -> int =
  let len = s1 - s0 in
  let p1 = match_kw_node(b, 147456 + s0, len) == 1 ? (
    let u0 = w21_79f165_wr_u32(b, 296, 147456) in
    let u1 = w21_79f165_wr_u32(b, 308, s1) in
    let u2 = w21_79f165_wr_u32(b, 312, 41) in
    let rp = (iterate(w21_79f165_find_char_step, 256 + (u0 + u1 + u2) * 0, s0 + 4, b)) % 1048576 in
    rp < s1 ? ((iterate(w21_79f165_trim_l_step, 128, rp + 1, b)) % 1048576) : s0
  ) : s0 in
  let len2 = s1 - p1 in
  match_kw_effect(b, 147456 + p1, len2) == 1 ? (
    let u0 = w21_79f165_wr_u32(b, 296, 147456) in
    let u1 = w21_79f165_wr_u32(b, 308, s1) in
    let u2 = w21_79f165_wr_u32(b, 312, 41) in
    let rp = (iterate(w21_79f165_find_char_step, 256 + (u0 + u1 + u2) * 0, p1 + 6, b)) % 1048576 in
    rp < s1 ? ((iterate(w21_79f165_trim_l_step, 128, rp + 1, b)) % 1048576) : p1
  ) : p1;

// Parse one line of source file in src_buf @ 147456 (len in b[272])
effect(write, exit_group)
/// Parses one source line to collect function signatures, imports, effects, and laws.
fn parse_src_line_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let sz = w21_79f165_rd_u32(b, 272) in
  p >= sz ? (1048576 + p) :
  let u0 = w21_79f165_wr_u32(b, 296, 147456) in
  let u1 = w21_79f165_wr_u32(b, 308, sz) in
  let le = (iterate(w21_79f165_find_nl_step, 4096 + (u0 + u1) * 0, p, b)) % 1048576 in
  let u2 = w21_79f165_wr_u32(b, 308, le) in
  let ce = (iterate(find_comment_step, 4096 + u2 * 0, p, b)) % 1048576 in
  let u3 = w21_79f165_wr_u32(b, 308, ce) in
  let u4 = w21_79f165_wr_u32(b, 304, p) in
  let s0 = (iterate(w21_79f165_trim_l_step, 512 + (u3 + u4) * 0, p, b)) % 1048576 in
  let s1 = (iterate(w21_79f165_trim_r_step, 512, ce, b)) % 1048576 in
  let in_law = w21_79f165_rd_u32(b, 280) in
  let in_fsig = w21_79f165_rd_u32(b, 288) in
  let r = in_law == 1 ? (
    let lid = w21_79f165_rd_u32(b, 284) in
    let u5 = w21_79f165_wr_u32(b, 308, s1) in
    let u6 = w21_79f165_wr_u32(b, 312, 125) in
    let rb = (iterate(w21_79f165_find_char_step, 1024 + (u5 + u6) * 0, s0, b)) % 1048576 in
    rb < s1 ? (
      let u7 = w21_79f165_wr_u32(b, 308, rb) in
      let u8 = w21_79f165_wr_u32(b, 304, s0) in
      let be = (iterate(w21_79f165_trim_r_step, 256 + (u7 + u8) * 0, rb, b)) % 1048576 in
      let wa = be > s0 ? law_body_append(b, lid, 147456 + s0, be - s0) : 0 in
      w21_79f165_wr_u32(b, 280, 0 + wa * 0)
    ) : (
      s1 > s0 ? law_body_append(b, lid, 147456 + s0, s1 - s0) : 0
    )
  ) :
  (s1 > s0 && match_kw_law(b, 147456 + s0, s1 - s0) == 1) ? (
    let u5 = w21_79f165_wr_u32(b, 308, s1) in
    let ns0 = (iterate(w21_79f165_trim_l_step, 128 + u5 * 0, s0 + 3, b)) % 1048576 in
    let ns1 = (iterate(w21_79f165_scan_ident_step, 128, ns0, b)) % 1048576 in
    let u6 = w21_79f165_wr_u32(b, 312, 123) in
    let lb = (iterate(w21_79f165_find_char_step, 1024 + u6 * 0, ns1, b)) % 1048576 in
    lb >= s1 ? 0 :
    let lid = law_get_or_add(b, 147456 + ns0, ns1 - ns0) in
    lid < 0 ? die_code(1) :
    let ur0 = w21_79f165_wr_u32(b, 296, 147456) in
    let ur1 = w21_79f165_wr_u32(b, 308, s1) in
    let u7 = w21_79f165_wr_u32(b, 312, 125) in
    let rb = (iterate(w21_79f165_find_char_step, 1024 + (ur0 + ur1 + u7) * 0, lb + 1, b)) % 1048576 in
    let u8 = w21_79f165_wr_u32(b, 308, rb < s1 ? rb : s1) in
    let bs0 = (iterate(w21_79f165_trim_l_step, 128 + u8 * 0, lb + 1, b)) % 1048576 in
    let u9 = w21_79f165_wr_u32(b, 304, bs0) in
    let bs1 = (iterate(w21_79f165_trim_r_step, 128 + u9 * 0, rb < s1 ? rb : s1, b)) % 1048576 in
    rb < s1 ? (
      law_body_append(b, lid, 147456 + bs0, bs1 - bs0)
    ) : (
      let wa = bs1 > bs0 ? law_body_append(b, lid, 147456 + bs0, bs1 - bs0) : 0 in
      let w1 = w21_79f165_wr_u32(b, 280, 1) in
      let w2 = w21_79f165_wr_u32(b, 284, lid) in
      (wa + w1 + w2) * 0
    )
  ) :
  in_fsig == 1 ? (
    let fl = w21_79f165_rd_u32(b, 292) in
    let ws = buf_set_byte(b, 1024 + fl, 32) in
    let cp_len = s1 - s0 in
    let safe = fl + 1 + cp_len < 1020 ? cp_len : (1020 - fl - 1) in
    let wc = safe > 0 ? w21_79f165_copy_bb(b, 1024 + fl + 1, 147456 + s0, safe) : 0 in
    let nfl = fl + 1 + safe + (ws + wc) * 0 in
    let wf = w21_79f165_wr_u32(b, 292, nfl) in
    let u5 = w21_79f165_wr_u32(b, 296, 147456) in
    let u6 = w21_79f165_wr_u32(b, 308, s1) in
    let u7 = w21_79f165_wr_u32(b, 312, 41) in
    let rp = (iterate(w21_79f165_find_char_step, 512 + (u5 + u6 + u7) * 0, s0, b)) % 1048576 in
    rp < s1 ? (
      let w0 = w21_79f165_wr_u32(b, 288, 0 + wf * 0) in
      register_fn_sig(b, nfl + w0 * 0)
    ) : (wf * 0)
  ) : (
    let sig_s = strip_attr_prefix(b, s0, s1) in
    (sig_s < s1 && match_kw_fn(b, 147456 + sig_s, s1 - sig_s) == 1) ? (
      let u5 = w21_79f165_wr_u32(b, 296, 147456) in
      let u6 = w21_79f165_wr_u32(b, 308, s1) in
      let u7 = w21_79f165_wr_u32(b, 312, 40) in
      let lp = (iterate(w21_79f165_find_char_step, 512 + (u5 + u6 + u7) * 0, sig_s + 2, b)) % 1048576 in
      lp >= s1 ? 0 :
      let slen = s1 - sig_s in
      let safe = slen < 1020 ? slen : 1020 in
      let wc = w21_79f165_copy_bb(b, 1024, 147456 + sig_s, safe) in
      let u8 = w21_79f165_wr_u32(b, 312, 41) in
      let rp = (iterate(w21_79f165_find_char_step, 512 + (wc + u8) * 0, lp + 1, b)) % 1048576 in
      rp < s1 ? (
        register_fn_sig(b, safe)
      ) : (
        let w0 = w21_79f165_wr_u32(b, 288, 1) in
        let w1 = w21_79f165_wr_u32(b, 292, safe) in
        (w0 + w1) * 0
      )
    ) : 0
  ) in
  (le < sz ? (le + 1) : sz) + r * 0;

// Emit stripped file contents (skipping import lines) to harness fd (b[344])
effect(write)
/// Emits retained source lines for the extracted law-check module.
fn emit_src_lines_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let sz = w21_79f165_rd_u32(b, 272) in
  p >= sz ? (1048576 + p) :
  let u0 = w21_79f165_wr_u32(b, 296, 147456) in
  let u1 = w21_79f165_wr_u32(b, 308, sz) in
  let le = (iterate(w21_79f165_find_nl_step, 4096 + (u0 + u1) * 0, p, b)) % 1048576 in
  let le2 = (le > p && buf_byte(b, 147456 + le - 1) == 13) ? (le - 1) : le in
  let u2 = w21_79f165_wr_u32(b, 308, le2) in
  let s0 = (iterate(w21_79f165_trim_l_step, 512 + u2 * 0, p, b)) % 1048576 in
  let is_imp = match_kw_import(b, 147456 + s0, le2 - s0) in
  let hfd = w21_79f165_rd_u32(b, 344) in
  let r = is_imp == 1 ? 0 : (
    let w0 = sys_write(hfd, b + 147456 + p, le2 - p) in
    let w1 = sys_write(hfd, "\n", 1) in
    w0 + w1
  ) in
  (le < sz ? (le + 1) : sz) + r * 0;

// Parse clauses in law body @ 1048576 + lid*16384 (len in law_tbl+12)
effect(write, exit_group)
/// Parses one clause inside a law declaration block into structured witness fields.
fn parse_law_clause_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let lid = w21_79f165_rd_u32(b, 332) in
  let lb = 16384 + lid * 64 in
  let base = 1048576 + lid * 16384 in
  let blen = w21_79f165_rd_u32(b, lb + 12) in
  p >= blen ? (1048576 + p) :
  let u0 = w21_79f165_wr_u32(b, 296, base) in
  let u1 = w21_79f165_wr_u32(b, 308, blen) in
  let u2 = w21_79f165_wr_u32(b, 312, 59) in
  let se = (iterate(w21_79f165_find_char_step, 4096 + (u0 + u1 + u2) * 0, p, b)) % 1048576 in
  let u3 = w21_79f165_wr_u32(b, 308, se) in
  let u4 = w21_79f165_wr_u32(b, 304, p) in
  let s0 = (iterate(w21_79f165_trim_l_step, 512 + (u3 + u4) * 0, p, b)) % 1048576 in
  let s1 = (iterate(w21_79f165_trim_r_step, 512, se, b)) % 1048576 in
  let r = s1 <= s0 ? 0 : (
    let clen = s1 - s0 in
    let m_binds = match_kw5_colon(b, base + s0, clen, 98, 105, 110, 100, 115) in
    let m_when = m_binds > 0 ? 0 : match_kw4_colon(b, base + s0, clen, 119, 104, 101, 110) in
    let m_must = (m_binds > 0 || m_when > 0) ? 0 : match_kw4_colon(b, base + s0, clen, 109, 117, 115, 116) in
    let m_forb = (m_binds > 0 || m_when > 0 || m_must > 0) ? 0 : match_kw6_colon(b, base + s0, clen, 102, 111, 114, 98, 105, 100) in
    let m_wit = (m_binds > 0 || m_when > 0 || m_must > 0 || m_forb > 0) ? 0 : match_kw7_colon(b, base + s0, clen, 119, 105, 116, 110, 101, 115, 115) in
    let m_skip = m_binds > 0 ? m_binds : m_when > 0 ? m_when : m_must > 0 ? m_must : m_forb > 0 ? m_forb : m_wit in
    m_skip == 0 ? die_code(2) :
    let u5 = w21_79f165_wr_u32(b, 296, base) in
    let u6 = w21_79f165_wr_u32(b, 308, s1) in
    let v0 = (iterate(w21_79f165_trim_l_step, 128 + (u5 + u6) * 0, s0 + m_skip, b)) % 1048576 in
    let vlen = s1 - v0 in
    m_binds > 0 ? (
      let off = w21_79f165_pool_intern(b, base + v0, vlen) in
      let w0 = w21_79f165_wr_u32(b, lb + 16, off) in
      w21_79f165_wr_u32(b, lb + 20, vlen + w0 * 0)
    ) :
    m_when > 0 ? (
      let off = w21_79f165_pool_intern(b, base + v0, vlen) in
      let w0 = w21_79f165_wr_u32(b, lb + 24, off) in
      w21_79f165_wr_u32(b, lb + 28, vlen + w0 * 0)
    ) :
    m_must > 0 ? (
      let off = w21_79f165_pool_intern(b, base + v0, vlen) in
      let w0 = w21_79f165_wr_u32(b, lb + 32, off) in
      w21_79f165_wr_u32(b, lb + 36, vlen + w0 * 0)
    ) :
    m_forb > 0 ? (
      let off = w21_79f165_pool_intern(b, base + v0, vlen) in
      let w0 = w21_79f165_wr_u32(b, lb + 40, off) in
      w21_79f165_wr_u32(b, lb + 44, vlen + w0 * 0)
    ) : (
      // witness: (<args>) => <expected>
      let ap = (iterate(w21_79f165_find_arrow_step, 1024, v0, b)) % 1048576 in
      ap >= s1 ? die_code(3) :
      let u7 = w21_79f165_wr_u32(b, 308, ap) in
      let u8 = w21_79f165_wr_u32(b, 304, v0) in
      let ie = (iterate(w21_79f165_trim_r_step, 128 + (u7 + u8) * 0, ap, b)) % 1048576 in
      let strip_p = (ie - v0 >= 2 && buf_byte(b, base + v0) == 40 && buf_byte(b, base + ie - 1) == 41) ? 1 : 0 in
      let i0_r = strip_p == 1 ? (v0 + 1) : v0 in
      let ie_r = strip_p == 1 ? (ie - 1) : ie in
      let u9 = w21_79f165_wr_u32(b, 308, ie_r) in
      let i0 = (iterate(w21_79f165_trim_l_step, 128 + u9 * 0, i0_r, b)) % 1048576 in
      let u10 = w21_79f165_wr_u32(b, 304, i0) in
      let i1 = (iterate(w21_79f165_trim_r_step, 128 + u10 * 0, ie_r, b)) % 1048576 in
      let u11 = w21_79f165_wr_u32(b, 308, s1) in
      let e0 = (iterate(w21_79f165_trim_l_step, 128 + u11 * 0, ap + 2, b)) % 1048576 in
      let wcnt = w21_79f165_rd_u32(b, lb + 48) + 1 in
      let tw = w21_79f165_rd_u32(b, 260) in
      tw >= 256 ? die_code(4) :
      let wb = 98304 + tw * 48 in
      let ioff = w21_79f165_pool_intern(b, base + i0, i1 - i0) in
      let eoff = w21_79f165_pool_intern(b, base + e0, s1 - e0) in
      let x0 = w21_79f165_wr_u32(b, wb, lid) in
      let x1 = w21_79f165_wr_u32(b, wb + 4, wcnt) in
      let x2 = w21_79f165_wr_u32(b, wb + 8, ioff) in
      let x3 = w21_79f165_wr_u32(b, wb + 12, i1 - i0) in
      let x4 = w21_79f165_wr_u32(b, wb + 16, eoff) in
      let x5 = w21_79f165_wr_u32(b, wb + 20, s1 - e0) in
      let x6 = w21_79f165_wr_u32(b, lb + 48, wcnt) in
      w21_79f165_wr_u32(b, 260, tw + 1 + (x0 + x1 + x2 + x3 + x4 + x5 + x6) * 0)
    )
  ) in
  (se < blen ? (se + 1) : blen) + r * 0;

effect(write, exit_group)
/// Iterates over registered law entries and parses each law body.
fn parse_all_laws_step(acc:int, i:int, b:int) -> int =
  let u = w21_79f165_wr_u32(b, 332, i) in
  let r = iterate(parse_law_clause_step, 256 + u * 0, 0, b) in
  let lb = 16384 + i * 64 in
  let bl = w21_79f165_rd_u32(b, lb + 20 + r * 0) in
  bl == 0 ? die_code(5) :
  let fid = fn_lookup(b, w21_79f165_rd_u32(b, lb + 16), bl) in
  fid < 0 ? die_code(6) :
  w21_79f165_rd_u32(b, lb + 48) == 0 ? die_code(7) :
  w21_79f165_wr_u32(b, lb + 52, fid);

// Count comma-separated witness args at (ioff, ilen)
/// Counts comma-separated arguments inside a law witness call expression.
fn count_args_step(acc:int, k:int, b:int) -> int =
  let ioff = w21_79f165_rd_u32(b, 296) in
  buf_byte(b, ioff + k) == 44 ? (acc + 1) : acc;

// Emit `let <pname> = (<arg>) in ` for each witness arg
effect(write)
/// Emits one generated let-binding for a witness function argument.
fn emit_arg_let_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let hfd = w21_79f165_rd_u32(b, 344) in
  let ioff = w21_79f165_rd_u32(b, 352) in
  let ilen = w21_79f165_rd_u32(b, 356) in
  let pstart = w21_79f165_rd_u32(b, 360) in
  let aidx = w21_79f165_rd_u32(b, 364) in
  p > ilen ? (1048576 + p) :
  let u0 = w21_79f165_wr_u32(b, 296, ioff) in
  let u1 = w21_79f165_wr_u32(b, 308, ilen) in
  let u2 = w21_79f165_wr_u32(b, 312, 44) in
  let ce = (iterate(w21_79f165_find_char_step, 1024 + (u0 + u1 + u2) * 0, p, b)) % 1048576 in
  let u3 = w21_79f165_wr_u32(b, 308, ce) in
  let u4 = w21_79f165_wr_u32(b, 304, p) in
  let a0 = (iterate(w21_79f165_trim_l_step, 128 + (u3 + u4) * 0, p, b)) % 1048576 in
  let a1 = (iterate(w21_79f165_trim_r_step, 128, ce, b)) % 1048576 in
  let pno = w21_79f165_rd_u32(b, 65536 + (pstart + aidx) * 8) in
  let pnl = w21_79f165_rd_u32(b, 65536 + (pstart + aidx) * 8 + 4) in
  let w0 = sys_write(hfd, "let ", 4) in
  let w1 = sys_write(hfd, b + pno, pnl) in
  let w2 = sys_write(hfd, " = (", 4) in
  let w3 = sys_write(hfd, b + ioff + a0, a1 - a0) in
  let w4 = sys_write(hfd, ") in ", 5) in
  let ua = w21_79f165_wr_u32(b, 364, aidx + 1) in
  let nxt = ce < ilen ? (ce + 1) : (1048576 + ilen + 1) in
  nxt + (w0 + w1 + w2 + w3 + w4 + ua) * 0;

effect(write)
/// Emits argument identifier ai in a generated witness call expression.
fn emit_call_args_step(acc:int, ai:int, b:int) -> int =
  let hfd = w21_79f165_rd_u32(b, 344) in
  let pstart = w21_79f165_rd_u32(b, 360) in
  let wsep = ai > 0 ? sys_write(hfd, ", ", 2) : 0 in
  let pno = w21_79f165_rd_u32(b, 65536 + (pstart + ai) * 8) in
  let pnl = w21_79f165_rd_u32(b, 65536 + (pstart + ai) * 8 + 4) in
  acc + wsep + sys_write(hfd, b + pno, pnl);

effect(write, exit_group)
/// Emits a standalone witness verification function for law entry wi.
fn emit_witness_fn_step(acc:int, wi:int, b:int) -> int =
  let hfd = w21_79f165_rd_u32(b, 344) in
  let mfd = w21_79f165_rd_u32(b, 348) in
  let wb = 98304 + wi * 48 in
  let lid = w21_79f165_rd_u32(b, wb) in
  let widx = w21_79f165_rd_u32(b, wb + 4) in
  let ioff = w21_79f165_rd_u32(b, wb + 8) in
  let ilen = w21_79f165_rd_u32(b, wb + 12) in
  let eoff = w21_79f165_rd_u32(b, wb + 16) in
  let elen = w21_79f165_rd_u32(b, wb + 20) in
  let lb = 16384 + lid * 64 in
  let lname_o = w21_79f165_rd_u32(b, lb) in
  let lname_l = w21_79f165_rd_u32(b, lb + 4) in
  let binds_o = w21_79f165_rd_u32(b, lb + 16) in
  let binds_l = w21_79f165_rd_u32(b, lb + 20) in
  let when_o = w21_79f165_rd_u32(b, lb + 24) in
  let when_l = w21_79f165_rd_u32(b, lb + 28) in
  let must_o = w21_79f165_rd_u32(b, lb + 32) in
  let must_l = w21_79f165_rd_u32(b, lb + 36) in
  let forb_o = w21_79f165_rd_u32(b, lb + 40) in
  let forb_l = w21_79f165_rd_u32(b, lb + 44) in
  let fid = w21_79f165_rd_u32(b, lb + 52) in
  let fb = 32768 + fid * 64 in
  let pcount = w21_79f165_rd_u32(b, fb + 8) in
  let pstart = w21_79f165_rd_u32(b, fb + 12) in
  let u0 = w21_79f165_wr_u32(b, 296, ioff) in
  let nargs = ilen == 0 ? 0 : (iterate(count_args_step, ilen + u0 * 0, 1, b)) in
  nargs != pcount ? die_code(8) :
  let u1 = w21_79f165_wr_u32(b, 352, ioff) in
  let u2 = w21_79f165_wr_u32(b, 356, ilen) in
  let u3 = w21_79f165_wr_u32(b, 360, pstart) in
  // __gs_law_res_<i>
  let a0 = sys_write(hfd, "fn __gs_law_res_", 16) in
  let a1 = w21_79f165_wr_u(hfd, b, wi + 1) in
  let a2 = sys_write(hfd, "(dummy: int) -> int =\n  ", 24) in
  let u4 = w21_79f165_wr_u32(b, 364, 0) in
  let a3 = pcount > 0 ? iterate(emit_arg_let_step, pcount + (u1 + u2 + u3 + u4) * 0, 0, b) : 0 in
  let a4 = sys_write(hfd, b + binds_o, binds_l) in
  let a5 = sys_write(hfd, "(", 1) in
  let a6 = iterate(emit_call_args_step, pcount, 0, b) in
  let a7 = sys_write(hfd, ");\n", 3) in
  // __gs_law_chk_<i>
  let c0 = sys_write(hfd, "fn __gs_law_chk_", 16) in
  let c1 = w21_79f165_wr_u(hfd, b, wi + 1) in
  let c2 = sys_write(hfd, "(dummy: int) -> int =\n  ", 24) in
  let u5 = w21_79f165_wr_u32(b, 364, 0) in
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
  let m0 = w21_79f165_wr_u(mfd, b, wi + 1) in
  let m1 = sys_write(mfd, "\t", 1) in
  let m2 = sys_write(mfd, b + lname_o, lname_l) in
  let m3 = sys_write(mfd, "\t", 1) in
  let m4 = w21_79f165_wr_u(mfd, b, widx) in
  let m5 = sys_write(mfd, "\t", 1) in
  let m6 = sys_write(mfd, b + binds_o, binds_l) in
  let m7 = sys_write(mfd, "\t", 1) in
  let m8 = sys_write(mfd, b + ioff, ilen) in
  let m9 = sys_write(mfd, "\t", 1) in
  let m10 = sys_write(mfd, b + eoff, elen) in
  let m11 = sys_write(mfd, "\n", 1) in
  acc + (a0+a1+a2+a3+a4+a5+a6+a7+c0+c1+c2+c3+c4+c5+c6+c7+c8+c9+c10+c11+c12+c13+c14+c15+c16+m0+m1+m2+m3+m4+m5+m6+m7+m8+m9+m10+m11) * 0;

effect(write)
/// Emits the call invocation for witness function wi inside generated main.
fn emit_runner_step(acc:int, wi:int, b:int) -> int =
  let hfd = w21_79f165_rd_u32(b, 344) in
  let tw = w21_79f165_rd_u32(b, 260) in
  let off_res = wi * 2 in
  let off_chk = off_res + 1 in
  let w0 = sys_write(hfd, "  let __r", 9) in
  let w1 = w21_79f165_wr_u(hfd, b, wi + 1) in
  let w2 = sys_write(hfd, "a = ints_set(", 13) in
  let w3 = wi == 0 ? sys_write(hfd, "r", 1) : (
    let wa = sys_write(hfd, "__r", 3) in
    let wb = w21_79f165_wr_u(hfd, b, wi) in
    let wc = sys_write(hfd, "b", 1) in
    wa + wb + wc
  ) in
  let w4 = sys_write(hfd, ", ", 2) in
  let w5 = w21_79f165_wr_u(hfd, b, off_res) in
  let w6 = sys_write(hfd, ", __gs_law_res_", 15) in
  let w7 = w21_79f165_wr_u(hfd, b, wi + 1) in
  let w8 = sys_write(hfd, "(0)) in\n", 8) in
  let w9 = wi + 1 == tw ? (
    let x0 = sys_write(hfd, "  ints_set(__r", 14) in
    let x1 = w21_79f165_wr_u(hfd, b, wi + 1) in
    let x2 = sys_write(hfd, "a, ", 3) in
    let x3 = w21_79f165_wr_u(hfd, b, off_chk) in
    let x4 = sys_write(hfd, ", __gs_law_chk_", 15) in
    let x5 = w21_79f165_wr_u(hfd, b, wi + 1) in
    let x6 = sys_write(hfd, "(0));\n", 6) in
    x0 + x1 + x2 + x3 + x4 + x5 + x6
  ) : (
    let x0 = sys_write(hfd, "  let __r", 9) in
    let x1 = w21_79f165_wr_u(hfd, b, wi + 1) in
    let x2 = sys_write(hfd, "b = ints_set(__r", 16) in
    let x3 = w21_79f165_wr_u(hfd, b, wi + 1) in
    let x4 = sys_write(hfd, "a, ", 3) in
    let x5 = w21_79f165_wr_u(hfd, b, off_chk) in
    let x6 = sys_write(hfd, ", __gs_law_chk_", 15) in
    let x7 = w21_79f165_wr_u(hfd, b, wi + 1) in
    let x8 = sys_write(hfd, "(0)) in\n", 8) in
    x0 + x1 + x2 + x3 + x4 + x5 + x6 + x7 + x8
  ) in
  acc + (w0+w1+w2+w3+w4+w5+w6+w7+w8+w9) * 0;

// Pass 1: parse each input file
effect(openat, read, write, close, exit_group)
/// Parses input source file path argument idx into the extractor state table.
fn parse_file_arg_step(acc:int, idx:int, b:int) -> int =
  let fp = cli_argv_ptr(4 + idx) in
  let fd = sys_openat(0 - 100, fp, 131072, 0) in
  fd < 0 ? die_code(10) :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? w21_79f165_rd_u64(b, 48) : 0 in
  let ok = (fst == 0 && sz >= 0 && sz <= 262144) ? 1 : 0 in
  let got = (ok == 1 && sz > 0) ? sys_read(fd, b + 147456, sz) : 0 in
  let cl = sys_close(fd) in
  (ok == 0 || got != sz || cl != 0) ? die_code(11) :
  let u0 = w21_79f165_wr_u32(b, 272, sz) in
  let u1 = w21_79f165_wr_u32(b, 280, 0) in
  let u2 = w21_79f165_wr_u32(b, 288, 0) in
  let r = sz > 0 ? iterate(parse_src_line_step, 16384 + (u0 + u1 + u2) * 0, 0, b) : 0 in
  w21_79f165_rd_u32(b, 280 + r * 0) == 1 ? die_code(12) : acc;

// Pass 2: emit stripped lines of each input file to harness_out
effect(openat, read, write, close, exit_group)
/// Emits source content loaded from input file argument idx.
fn emit_file_arg_step(acc:int, idx:int, b:int) -> int =
  let fp = cli_argv_ptr(4 + idx) in
  let fd = sys_openat(0 - 100, fp, 131072, 0) in
  fd < 0 ? die_code(13) :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? w21_79f165_rd_u64(b, 48) : 0 in
  let got = sz > 0 ? sys_read(fd, b + 147456, sz) : 0 in
  let cl = sys_close(fd) in
  (fst != 0 || got != sz || cl != 0) ? die_code(14) :
  let u0 = w21_79f165_wr_u32(b, 272, sz) in
  sz > 0 ? iterate(emit_src_lines_step, 16384 + u0 * 0, 0, b) : acc;


// =====================================================================
// Sound Reachability Slicing & Witness-Aware Dead-Branch Pruning
// (zero recursion, pure-GS, mmap arena at b+2097152..b+3145727)
//   2097152..2621439 : src_all (concatenated non-import source, <=512 KiB)
//   2621440..2883583 : out_all (pruned fn bodies, <=256 KiB)
//   2883584..2949119 : sfn_tbl (512 entries * 48 B)
//   2949120..3014655 : sfn_wvals (512 entries * 16 signed i64 = 128 B/fn)
//   3014656..3015679 : slicer state
// =====================================================================

/// Writes a little-endian 32-bit unsigned integer into slicer buffer b at off.
fn sl_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

/// Writes a signed 64-bit integer into slicer buffer b at offset off.
fn sl_wr_i64(b:int, off:int, v:int) -> int =
  let w0 = sl_wr_u32(b, off, v & 4294967295) in
  let w1 = sl_wr_u32(b, off + 4, (v >> 32) & 4294967295) in
  w0 + w1;

/// Reads a signed 64-bit integer from slicer buffer b at offset off.
fn sl_rd_i64(b:int, off:int) -> int =
  let lo = w21_79f165_rd_u32(b, off) in
  let hi = w21_79f165_rd_u32(b, off + 4) in
  lo + (hi << 32);

/// Returns 1 if byte c is an ASCII decimal digit.
fn sl_is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

// Emit non-import line from b+147456 into src_all (b+2097152)
/// Appends one source line into the slicer line buffer during file loading.
fn sl_append_line_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let sz = w21_79f165_rd_u32(b, 272) in
  p >= sz ? (1048576 + p) :
  let u0 = w21_79f165_wr_u32(b, 296, 147456) in
  let u1 = w21_79f165_wr_u32(b, 308, sz) in
  let le = (iterate(w21_79f165_find_nl_step, 4096 + (u0 + u1) * 0, p, b)) % 1048576 in
  let le2 = (le > p && buf_byte(b, 147456 + le - 1) == 13) ? (le - 1) : le in
  let u2 = w21_79f165_wr_u32(b, 308, le2) in
  let s0 = (iterate(w21_79f165_trim_l_step, 512 + u2 * 0, p, b)) % 1048576 in
  let is_imp = match_kw_import(b, 147456 + s0, le2 - s0) in
  let r = is_imp == 1 ? 0 : (
    let dst = w21_79f165_rd_u32(b, 3014656) in
    let llen = le2 - p in
    (dst + llen + 1) >= 524280 ? 0 :
    let wc = w21_79f165_copy_bb(b, 2097152 + dst, 147456 + p, llen) in
    let wn = buf_set_byte(b, 2097152 + dst + llen, 10) in
    sl_wr_u32(b, 3014656, dst + llen + 1 + (wc + wn) * 0)
  ) in
  (le < sz ? (le + 1) : sz) + r * 0;

effect(openat, read, write, close, exit_group)
/// Loads input source file idx into the slicer memory arena.
fn sl_load_file_step(acc:int, idx:int, b:int) -> int =
  let fp = cli_argv_ptr(4 + idx) in
  let fd = sys_openat(0 - 100, fp, 131072, 0) in
  fd < 0 ? die_code(13) :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? w21_79f165_rd_u64(b, 48) : 0 in
  let got = sz > 0 ? sys_read(fd, b + 147456, sz) : 0 in
  let cl = sys_close(fd) in
  (fst != 0 || got != sz || cl != 0) ? die_code(14) :
  let u0 = w21_79f165_wr_u32(b, 272, sz) in
  sz > 0 ? iterate(sl_append_line_step, 16384 + u0 * 0, 0, b) : acc;

// Scan to matching ';' outside strings/comments starting at p in src_all
/// Scans forward for a semicolon statement terminator in slicer input.
fn sl_find_semi_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = w21_79f165_rd_u32(b, 3014656) in
  p >= endp ? (1048576 + endp) :
  buf_byte(b, 2097152 + p) == 59 ? (1048576 + p) : (p + 1);

// Find '=' after ')' at depth 0 starting at p in src_all
/// Scans forward for an equals sign delimiter in slicer input.
fn sl_find_eq_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = w21_79f165_rd_u32(b, 3014656) in
  p >= endp ? (1048576 + endp) :
  buf_byte(b, 2097152 + p) == 61 ? (1048576 + p) : (p + 1);

// Skip horizontal/any whitespace in src_all starting at p (bounded by endp in 3014672)
/// Advances slicer cursor past one whitespace byte if present.
fn sl_skip_ws_src_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = w21_79f165_rd_u32(b, 3014672) in
  (p < endp && w29_law_extrac_is_ws(buf_byte(b, 2097152 + p)) == 1) ? (p + 1) : (1048576 + p);

/// Skips whitespace bytes in slicer range [p, endp) and returns updated cursor.
fn sl_skip_ws_src(b:int, p:int, endp:int) -> int =
  let u0 = sl_wr_u32(b, 3014672, endp) in
  (iterate(sl_skip_ws_src_step, 256 + u0 * 0, p, b)) % 1048576;

// Scan identifier in src_all
/// Advances slicer cursor across one identifier byte if valid.
fn sl_scan_id_src_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = w21_79f165_rd_u32(b, 3014672) in
  (p < endp && w21_79f165_is_alnum(buf_byte(b, 2097152 + p)) == 1) ? (p + 1) : (1048576 + p);

/// Scans an identifier in slicer range [p, endp) and returns its end offset.
fn sl_scan_id_src(b:int, p:int, endp:int) -> int =
  let u0 = sl_wr_u32(b, 3014672, endp) in
  (iterate(sl_scan_id_src_step, 256 + u0 * 0, p, b)) % 1048576;

// Index all top-level `fn <name>(<p0>...) ... = ...;` entries in src_all
/// Indexes one function declaration line into the slicer function table.
fn sl_index_fn_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let slen = w21_79f165_rd_u32(b, 3014656) in
  p >= slen ? (1048576 + p) :
  let at_bol = (p == 0 || buf_byte(b, 2097152 + p - 1) == 10) ? 1 : 0 in
  let is_fn = (at_bol == 1 && match_kw_fn(b, 2097152 + p, slen - p) == 1) ? 1 : 0 in
  is_fn == 0 ? (
    let u0 = w21_79f165_wr_u32(b, 296, 2097152) in
    let u1 = w21_79f165_wr_u32(b, 308, slen) in
    let le = (iterate(w21_79f165_find_nl_step, 65536 + (u0 + u1) * 0, p, b)) % 1048576 in
    le < slen ? (le + 1) : (1048576 + slen)
  ) : (
    let ns0 = sl_skip_ws_src(b, p + 2, slen) in
    let ns1 = sl_scan_id_src(b, ns0, slen) in
    let u0 = w21_79f165_wr_u32(b, 296, 2097152) in
    let u1 = w21_79f165_wr_u32(b, 308, slen) in
    let u2 = w21_79f165_wr_u32(b, 312, 40) in
    let lp = (iterate(w21_79f165_find_char_step, 256 + (u0 + u1 + u2) * 0, ns1, b)) % 1048576 in
    let p0s = sl_skip_ws_src(b, lp + 1, slen) in
    let p0e = sl_scan_id_src(b, p0s, slen) in
    let eqp = (iterate(sl_find_eq_step, 4096, p0e, b)) % 1048576 in
    let semi = (iterate(sl_find_semi_step, 65536, eqp + 1, b)) % 1048576 in
    let fcnt = w21_79f165_rd_u32(b, 3014664) in
    (fcnt >= 512 || eqp >= slen || semi >= slen) ? (1048576 + slen) : (
      let eb = 2883584 + fcnt * 48 in
      let w0 = sl_wr_u32(b, eb + 0, ns0) in
      let w1 = sl_wr_u32(b, eb + 4, ns1 - ns0) in
      let w2 = sl_wr_u32(b, eb + 8, p) in
      let w3 = sl_wr_u32(b, eb + 12, eqp + 1) in
      let w4 = sl_wr_u32(b, eb + 16, semi + 1) in
      let w5 = sl_wr_u32(b, eb + 20, p0s) in
      let w6 = sl_wr_u32(b, eb + 24, p0e - p0s) in
      let w7 = sl_wr_u32(b, eb + 28, 0) in
      let w8 = sl_wr_u32(b, eb + 32, 0) in
      let w9 = sl_wr_u32(b, eb + 36, 0) in
      let w10 = sl_wr_u32(b, eb + 40, 0) in
      let w11 = sl_wr_u32(b, eb + 44, 0) in
      let wc = sl_wr_u32(b, 3014664, fcnt + 1 + (w0+w1+w2+w3+w4+w5+w6+w7+w8+w9+w10+w11)*0) in
      (semi + 1) + wc * 0
    )
  );

// Lookup sfn index by name at absolute offset qoff, len qlen
/// Compares query function name against slicer table entry i.
fn sl_find_sfn_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let qoff = w21_79f165_rd_u32(b, 3014744) in
  let qlen = w21_79f165_rd_u32(b, 3014748) in
  let eb = 2883584 + i * 48 in
  let nlen = w21_79f165_rd_u32(b, eb + 4) in
  nlen != qlen ? acc :
  let noff = w21_79f165_rd_u32(b, eb + 0) in
  buf_byte(b, qoff) != buf_byte(b, 2097152 + noff) ? acc :
  w21_79f165_eq_bb(b, qoff, qlen, 2097152 + noff, nlen) == 1 ? i : acc;

/// Returns slicer table index for function name [qoff, qlen), or -1 if absent.
fn sl_find_sfn(b:int, qoff:int, qlen:int) -> int =
  let fcnt = w21_79f165_rd_u32(b, 3014664) in
  let u0 = sl_wr_u32(b, 3014744, qoff) in
  let u1 = sl_wr_u32(b, 3014748, qlen) in
  iterate(sl_find_sfn_step, fcnt + (u0 + u1) * 0, 0 - 1, b);

// Parse signed integer at b + base + [p, endp), storing result in 3014700, next_p in 3014708, ok in 3014696
/// Accumulates one decimal digit into the signed integer parser state.
fn sl_parse_int_digits_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = w21_79f165_rd_u32(b, 3014716) in
  let endp = w21_79f165_rd_u32(b, 3014672) in
  p >= endp ? (1048576 + p) :
  let ch = buf_byte(b, base + p) in
  sl_is_digit(ch) == 0 ? (1048576 + p) :
  let cur = sl_rd_i64(b, 3014700) in
  let u = sl_wr_i64(b, 3014700, cur * 10 + (ch - 48)) in
  (p + 1) + u * 0;

/// Parses a signed decimal integer in slicer range [p0, endp).
fn sl_parse_sint(b:int, base:int, p0:int, endp:int) -> int =
  let u0 = sl_wr_u32(b, 3014716, base) in
  let u1 = sl_wr_u32(b, 3014672, endp) in
  let neg = (p0 < endp && buf_byte(b, base + p0) == 45) ? 1 : 0 in
  let ds = p0 + neg + (u0 + u1) * 0 in
  let u2 = sl_wr_i64(b, 3014700, 0) in
  let de = (iterate(sl_parse_int_digits_step, 32 + u2 * 0, ds, b)) % 1048576 in
  de == ds ? sl_wr_u32(b, 3014696, 0) : (
    let v = sl_rd_i64(b, 3014700) in
    let sv = neg == 1 ? (0 - v) : v in
    let w0 = sl_wr_i64(b, 3014700, sv) in
    let w1 = sl_wr_u32(b, 3014708, de) in
    let w2 = sl_wr_u32(b, 3014696, 1) in
    (w0 + w1 + w2) * 0 + 1
  );

// Seed witness value sets for law.binds functions
/// Records witness integer value v into function sid value set.
fn sl_add_wval(b:int, sid:int, v:int) -> int =
  let eb = 2883584 + sid * 48 in
  let wc = w21_79f165_rd_u32(b, eb + 44) in
  wc >= 16 ? 0 :
  let w0 = sl_wr_i64(b, 2949120 + sid * 128 + wc * 8, v) in
  let w1 = sl_wr_u32(b, eb + 44, wc + 1) in
  let w2 = sl_wr_u32(b, eb + 40, 1) in
  (w0 + w1 + w2) * 0 + 1;

/// Seeds initial slicer witness value set from parsed law witness wi.
fn sl_seed_witness_step(acc:int, wi:int, b:int) -> int =
  let wb = 98304 + wi * 48 in
  let lid = w21_79f165_rd_u32(b, wb + 0) in
  let lb = 16384 + lid * 64 in
  let binds_o = w21_79f165_rd_u32(b, lb + 16) in
  let binds_l = w21_79f165_rd_u32(b, lb + 20) in
  let sid = sl_find_sfn(b, binds_o, binds_l) in
  sid < 0 ? acc :
  let eb = 2883584 + sid * 48 in
  let wm = sl_wr_u32(b, eb + 36, 1) in
  let ioff = w21_79f165_rd_u32(b, wb + 8) in
  let ilen = w21_79f165_rd_u32(b, wb + 12) in
  let pok = sl_parse_sint(b, ioff, 0, ilen) in
  pok == 0 ? (sl_wr_u32(b, eb + 40, 2) * 0 + acc + wm * 0) :
  let np = w21_79f165_rd_u32(b, 3014708) in
  let ok_end = (np >= ilen || buf_byte(b, ioff + np) == 44 || w29_law_extrac_is_ws(buf_byte(b, ioff + np)) == 1) ? 1 : 0 in
  let st = w21_79f165_rd_u32(b, eb + 40) in
  (ok_end == 0 || st == 2) ? (sl_wr_u32(b, eb + 40, 2) * 0 + acc + wm * 0) :
  let v = sl_rd_i64(b, 3014700) in
  sl_add_wval(b, sid, v) * 0 + acc + wm * 0;

// Check if integer v is in sfn[sid]'s witness set
/// Checks whether witness value entry i matches target value v.
fn sl_in_wset_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let sid = w21_79f165_rd_u32(b, 3014676) in
  let v = sl_rd_i64(b, 3014700) in
  sl_rd_i64(b, 2949120 + sid * 128 + i * 8) == v ? 1 : 0;

/// Returns 1 if value v is present in the witness set for function sid.
fn sl_in_wset(b:int, sid:int, v:int) -> int =
  let eb = 2883584 + sid * 48 in
  let wc = w21_79f165_rd_u32(b, eb + 44) in
  let u0 = sl_wr_u32(b, 3014676, sid) in
  let u1 = sl_wr_i64(b, 3014700, v) in
  iterate(sl_in_wset_step, wc + (u0 + u1) * 0, 0, b);

// Check if ANY w in sfn[sid]'s witness set satisfies lo <= w <= hi
/// Checks whether witness value entry i lies inside range [lo, hi].
fn sl_range_hit_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let sid = w21_79f165_rd_u32(b, 3014676) in
  let lo = sl_rd_i64(b, 3014700) in
  let hi = sl_rd_i64(b, 3014704) in
  let w = sl_rd_i64(b, 2949120 + sid * 128 + i * 8) in
  (w >= lo && w <= hi) ? 1 : 0;

/// Returns 1 if any witness value of function sid falls in range [lo, hi].
fn sl_range_hit(b:int, sid:int, lo:int, hi:int) -> int =
  let eb = 2883584 + sid * 48 in
  let wc = w21_79f165_rd_u32(b, eb + 44) in
  let u0 = sl_wr_u32(b, 3014676, sid) in
  let u1 = sl_wr_i64(b, 3014700, lo) in
  let u2 = sl_wr_i64(b, 3014704, hi) in
  iterate(sl_range_hit_step, wc + (u0 + u1 + u2) * 0, 0, b);

// Find matching ':' at ternary/paren depth 0 after '?' in src_all[p..endp)
// acc encodes: (done << 30) | (tdepth << 20) | p   — Wait: use state slots for clarity!
/// Scans forward for a branch colon separator in slicer expression range.
fn sl_find_colon_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = w21_79f165_rd_u32(b, 3014672) in
  p >= endp ? (1048576 + endp) :
  let ch = buf_byte(b, 2097152 + p) in
  let pb = w21_79f165_rd_u32(b, 3014728) in
  let td = w21_79f165_rd_u32(b, 3014732) in
  ch == 40 ? (sl_wr_u32(b, 3014728, pb + 1) * 0 + (p + 1)) :
  ch == 41 ? (pb == 0 ? (1048576 + endp) : (sl_wr_u32(b, 3014728, pb - 1) * 0 + (p + 1))) :
  (pb == 0 && ch == 63) ? (sl_wr_u32(b, 3014732, td + 1) * 0 + (p + 1)) :
  (pb == 0 && ch == 58) ? (
    td == 0 ? (1048576 + p) : (sl_wr_u32(b, 3014732, td - 1) * 0 + (p + 1))
  ) : (p + 1);

/// Returns offset of top-level colon separator in [p, endp), or -1 if absent.
fn sl_find_colon(b:int, p:int, endp:int) -> int =
  let u0 = sl_wr_u32(b, 3014672, endp) in
  let u1 = sl_wr_u32(b, 3014728, 0) in
  let u2 = sl_wr_u32(b, 3014732, 0) in
  (iterate(sl_find_colon_step, 32768 + (u0 + u1 + u2) * 0, p, b)) % 1048576;

// Try match dead guard at src_all[p..endp) for sfn[sid]:
//   <p0> == <K> ?  OR  <p0> >= <LO> && <p0> <= <HI> ?
// Returns new position after ':' if dead, else 0.
/// Attempts to eliminate a statically unreachable guard branch for function sid.
fn sl_try_dead_guard(b:int, sid:int, p:int, endp:int) -> int =
  let eb = 2883584 + sid * 48 in
  let p0o = w21_79f165_rd_u32(b, eb + 20) in
  let p0l = w21_79f165_rd_u32(b, eb + 24) in
  (p0l == 0 || p + p0l + 3 >= endp) ? 0 :
  (w21_79f165_eq_bb(b, 2097152 + p, p0l, 2097152 + p0o, p0l) == 0 || w21_79f165_is_alnum(buf_byte(b, 2097152 + p + p0l)) == 1) ? 0 :
  let op = sl_skip_ws_src(b, p + p0l, endp) in
  (op + 2 >= endp) ? 0 :
  let c0 = buf_byte(b, 2097152 + op) in
  let c1 = buf_byte(b, 2097152 + op + 1) in
  // Case 1: == <K> ?
  (c0 == 61 && c1 == 61) ? (
    let vp = sl_skip_ws_src(b, op + 2, endp) in
    let pok = sl_parse_sint(b, 2097152, vp, endp) in
    pok == 0 ? 0 :
    let val = sl_rd_i64(b, 3014700) in
    let np = sl_skip_ws_src(b, w21_79f165_rd_u32(b, 3014708), endp) in
    (np >= endp || buf_byte(b, 2097152 + np) != 63) ? 0 :
    sl_in_wset(b, sid, val) == 1 ? 0 :
    let col = sl_find_colon(b, np + 1, endp) in
    col >= endp ? 0 : (col + 1)
  ) :
  // Case 2: >= <LO> && <p0> <= <HI> ?
  (c0 == 62 && c1 == 61) ? (
    let lp = sl_skip_ws_src(b, op + 2, endp) in
    let lok = sl_parse_sint(b, 2097152, lp, endp) in
    lok == 0 ? 0 :
    let lo = sl_rd_i64(b, 3014700) in
    let a0 = sl_skip_ws_src(b, w21_79f165_rd_u32(b, 3014708), endp) in
    (a0 + 2 >= endp || buf_byte(b, 2097152 + a0) != 38 || buf_byte(b, 2097152 + a0 + 1) != 38) ? 0 :
    let q0 = sl_skip_ws_src(b, a0 + 2, endp) in
    (q0 + p0l + 2 >= endp || w21_79f165_eq_bb(b, 2097152 + q0, p0l, 2097152 + p0o, p0l) == 0 || w21_79f165_is_alnum(buf_byte(b, 2097152 + q0 + p0l)) == 1) ? 0 :
    let op2 = sl_skip_ws_src(b, q0 + p0l, endp) in
    (op2 + 2 >= endp || buf_byte(b, 2097152 + op2) != 60 || buf_byte(b, 2097152 + op2 + 1) != 61) ? 0 :
    let hp = sl_skip_ws_src(b, op2 + 2, endp) in
    let hok = sl_parse_sint(b, 2097152, hp, endp) in
    hok == 0 ? 0 :
    let hi = sl_rd_i64(b, 3014700) in
    let np = sl_skip_ws_src(b, w21_79f165_rd_u32(b, 3014708), endp) in
    (np >= endp || buf_byte(b, 2097152 + np) != 63) ? 0 :
    sl_range_hit(b, sid, lo, hi) == 1 ? 0 :
    let col = sl_find_colon(b, np + 1, endp) in
    col >= endp ? 0 : (col + 1)
  ) : 0;

// Emit byte into out_all
/// Appends one byte ch to the slicer output buffer in b.
fn sl_emit_b(b:int, ch:int) -> int =
  let op = w21_79f165_rd_u32(b, 3014660) in
  op >= 262140 ? 0 :
  let w0 = buf_set_byte(b, 2621440 + op, ch) in
  sl_wr_u32(b, 3014660, op + 1 + w0 * 0);

// Prune a single filtered fn body in src_all[p..endp) into out_all
/// Evaluates and prunes unreachable guard branches in one statement step.
fn sl_prune_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = w21_79f165_rd_u32(b, 3014672) in
  p >= endp ? (1048576 + p) :
  let sid = w21_79f165_rd_u32(b, 3014676) in
  let p_ws = sl_skip_ws_src(b, p, endp) in
  let ch = p_ws < endp ? buf_byte(b, 2097152 + p_ws) : 0 in
  // Check dead guard directly at p_ws OR after '(' (emitting the '(' to keep balance!)
  let dg = p_ws < endp ? sl_try_dead_guard(b, sid, p_ws, endp) : 0 in
  dg > 0 ? dg :
  (ch == 40 && p_ws + 1 < endp) ? (
    let p_in = sl_skip_ws_src(b, p_ws + 1, endp) in
    let dg2 = sl_try_dead_guard(b, sid, p_in, endp) in
    dg2 > 0 ? (sl_emit_b(b, 40) * 0 + dg2) : (
      // copy byte p verbatim and advance by 1
      sl_emit_b(b, buf_byte(b, 2097152 + p)) * 0 + (p + 1)
    )
  ) : (
    sl_emit_b(b, buf_byte(b, 2097152 + p)) * 0 + (p + 1)
  );

// Propagate witness set from marked/filtered caller sfn[sid] to callee called as callee(p0, ...)
/// Copies one witness value entry from caller to callee during propagation.
fn sl_copy_wset_step(acc:int, i:int, b:int) -> int =
  let src_id = w21_79f165_rd_u32(b, 3014676) in
  let dst_id = w21_79f165_rd_u32(b, 3014720) in
  let v = sl_rd_i64(b, 2949120 + src_id * 128 + i * 8) in
  sl_wr_i64(b, 2949120 + dst_id * 128 + i * 8, v);

/// Scans one token inside a function body for witness value propagation.
fn sl_prop_scan_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = w21_79f165_rd_u32(b, 3014672) in
  p >= endp ? (1048576 + p) :
  let ch = buf_byte(b, 2097152 + p) in
  w29_law_extrac_is_alpha(ch) == 0 ? (p + 1) :
  let id_e = sl_scan_id_src(b, p, endp) in
  let lp = sl_skip_ws_src(b, id_e, endp) in
  (lp >= endp || buf_byte(b, 2097152 + lp) != 40) ? id_e :
  let cid = sl_find_sfn(b, 2097152 + p, id_e - p) in
  let sid = w21_79f165_rd_u32(b, 3014676) in
  (cid < 0 || cid == sid) ? id_e :
  let ceb = 2883584 + cid * 48 in
  let seb = 2883584 + sid * 48 in
  let p0o = w21_79f165_rd_u32(b, seb + 20) in
  let p0l = w21_79f165_rd_u32(b, seb + 24) in
  let a0 = sl_skip_ws_src(b, lp + 1, endp) in
  let a0e = sl_scan_id_src(b, a0, endp) in
  let same_p0 = (p0l > 0 && w21_79f165_eq_bb(b, 2097152 + a0, a0e - a0, 2097152 + p0o, p0l) == 1) ? 1 : 0 in
  let cst = w21_79f165_rd_u32(b, ceb + 40) in
  (same_p0 == 1 && cst == 0) ? (
    let wc = w21_79f165_rd_u32(b, seb + 44) in
    let u0 = sl_wr_u32(b, 3014720, cid) in
    let cp = iterate(sl_copy_wset_step, wc + u0 * 0, 0, b) in
    let w0 = sl_wr_u32(b, ceb + 44, wc) in
    let w1 = sl_wr_u32(b, ceb + 40, 1) in
    id_e + (cp + w0 + w1) * 0
  ) : id_e;

/// Propagates witness sets across call edges inside function i.
fn sl_prop_fn_step(acc:int, i:int, b:int) -> int =
  let eb = 2883584 + i * 48 in
  let st = w21_79f165_rd_u32(b, eb + 40) in
  st != 1 ? acc :
  let us = sl_wr_u32(b, eb + 40, 3) in
  let bs = w21_79f165_rd_u32(b, eb + 12) in
  let fe = w21_79f165_rd_u32(b, eb + 16) in
  let u0 = sl_wr_u32(b, 3014676, i + us * 0) in
  let u1 = sl_wr_u32(b, 3014672, fe) in
  let r = iterate(sl_prop_scan_step, 32768 + (u0 + u1) * 0, bs, b) in
  acc + r * 0;

/// Runs one fixed-point witness propagation pass over all indexed functions.
fn sl_prop_pass_step(acc:int, pass:int, b:int) -> int =
  let fcnt = w21_79f165_rd_u32(b, 3014664) in
  iterate(sl_prop_fn_step, fcnt, acc, b);

// Prune all sfn bodies into out_all
/// Runs dead-guard pruning across all indexed functions in slicer table.
fn sl_prune_all_step(acc:int, i:int, b:int) -> int =
  let eb = 2883584 + i * 48 in
  let bs = w21_79f165_rd_u32(b, eb + 12) in
  let fe = w21_79f165_rd_u32(b, eb + 16) in
  let out_s = w21_79f165_rd_u32(b, 3014660) in
  let st = w21_79f165_rd_u32(b, eb + 40) in
  let r = (st == 1 || st == 3) ? (
    let u0 = sl_wr_u32(b, 3014676, i) in
    let u1 = sl_wr_u32(b, 3014672, fe) in
    iterate(sl_prune_step, 65536 + (u0 + u1) * 0, bs, b)
  ) : (
    let blen = fe - bs in
    let cp = w21_79f165_copy_bb(b, 2621440 + out_s, 2097152 + bs, blen) in
    sl_wr_u32(b, 3014660, out_s + blen + cp * 0)
  ) in
  let out_e = w21_79f165_rd_u32(b, 3014660 + r * 0) in
  let w0 = sl_wr_u32(b, eb + 28, out_s) in
  let w1 = sl_wr_u32(b, eb + 32, out_e - out_s) in
  acc + (w0 + w1) * 0;

// Mark callees found in out_all[p..endp) for marked sfn
/// Scans a marked function body to mark reachable callees.
fn sl_mark_scan_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = w21_79f165_rd_u32(b, 3014672) in
  p >= endp ? (1048576 + p) :
  let ch = buf_byte(b, 2621440 + p) in
  w29_law_extrac_is_alpha(ch) == 0 ? (p + 1) :
  let u0 = w21_79f165_wr_u32(b, 296, 2621440) in
  let u1 = w21_79f165_wr_u32(b, 308, endp) in
  let id_e = (iterate(w21_79f165_scan_ident_step, 128 + (u0 + u1) * 0, p, b)) % 1048576 in
  let cid = sl_find_sfn(b, 2621440 + p, id_e - p) in
  let mk = cid < 0 ? 0 : (
    let ceb = 2883584 + cid * 48 in
    w21_79f165_rd_u32(b, ceb + 36) != 0 ? 0 : (sl_wr_u32(b, 3014724, 1) * 0 + sl_wr_u32(b, ceb + 36, 1))
  ) in
  id_e + mk * 0;

/// Propagates reachability marks from function i to its callees.
fn sl_mark_fn_step(acc:int, i:int, b:int) -> int =
  let eb = 2883584 + i * 48 in
  w21_79f165_rd_u32(b, eb + 36) != 1 ? acc :
  let um = sl_wr_u32(b, eb + 36, 2) in
  let os = w21_79f165_rd_u32(b, eb + 28) in
  let ol = w21_79f165_rd_u32(b, eb + 32) in
  let u0 = sl_wr_u32(b, 3014672, os + ol + um * 0) in
  let r = iterate(sl_mark_scan_step, 65536 + u0 * 0, os, b) in
  acc + r * 0;

/// Runs one transitive reachability marking pass over indexed functions.
fn sl_mark_pass_step(acc:int, pass:int, b:int) -> int =
  (pass > 0 && w21_79f165_rd_u32(b, 3014724) == 0) ? acc :
  let u0 = sl_wr_u32(b, 3014724, 0) in
  let fcnt = w21_79f165_rd_u32(b, 3014664) in
  iterate(sl_mark_fn_step, fcnt + u0 * 0, acc, b);

// Emit non-fn gaps and marked (pruned) fn blocks to harness fd (b[344])
effect(write)
/// Emits diagnostic gap markers and retained reachable function definitions.
fn sl_emit_gaps_and_fns_step(acc:int, i:int, b:int) -> int =
  let hfd = w21_79f165_rd_u32(b, 344) in
  let eb = 2883584 + i * 48 in
  let fs = w21_79f165_rd_u32(b, eb + 8) in
  let bs = w21_79f165_rd_u32(b, eb + 12) in
  let fe = w21_79f165_rd_u32(b, eb + 16) in
  let gap = fs > acc ? sys_write(hfd, b + 2097152 + acc, fs - acc) : 0 in
  let mk = w21_79f165_rd_u32(b, eb + 36) in
  let fnw = mk == 0 ? 0 : (
    let os = w21_79f165_rd_u32(b, eb + 28) in
    let ol = w21_79f165_rd_u32(b, eb + 32) in
    let w0 = sys_write(hfd, b + 2097152 + fs, bs - fs) in
    let w1 = sys_write(hfd, b + 2621440 + os, ol) in
    let w2 = sys_write(hfd, "\n", 1) in
    w0 + w1 + w2
  ) in
  fe + (gap + fnw) * 0;

effect(openat, read, write, close, exit_group)
/// Runs witness seeding, propagation, pruning, reachability marking, and output emission.
fn sl_run_slice_and_emit(nfiles:int, tw:int, b:int) -> int =
  let u0 = sl_wr_u32(b, 3014656, 0) in
  let u1 = sl_wr_u32(b, 3014660, 0) in
  let u2 = sl_wr_u32(b, 3014664, 0) in
  let ld = iterate(sl_load_file_step, nfiles + (u0 + u1 + u2) * 0, 0, b) in
  let slen = w21_79f165_rd_u32(b, 3014656 + ld * 0) in
  slen <= 65536 ? (
    // Small source: emit verbatim (zero regression risk)
    sys_write(w21_79f165_rd_u32(b, 344), b + 2097152, slen)
  ) : (
    let idx = iterate(sl_index_fn_step, 16384, 0, b) in
    let fcnt = w21_79f165_rd_u32(b, 3014664 + idx * 0) in
    let sd = iterate(sl_seed_witness_step, tw, 0, b) in
    let pp = iterate(sl_prop_pass_step, 8 + sd * 0, 0, b) in
    let pr = iterate(sl_prune_all_step, fcnt + pp * 0, 0, b) in
    let mk = iterate(sl_mark_pass_step, 256 + pr * 0, 0, b) in
    let last_p = iterate(sl_emit_gaps_and_fns_step, fcnt + mk * 0, 0, b) in
    let hfd = w21_79f165_rd_u32(b, 344) in
    slen > last_p ? sys_write(hfd, b + 2097152 + last_p, slen - last_p) : 0
  );

effect(openat, read, write, close, mmap, exit_group)
/// Parses input files, extracts law witnesses, and runs the witness slicer pipeline.
fn run_extract(ac:int, b:int) -> int =
  let nfiles = ac - 4 in
  let p1 = iterate(parse_file_arg_step, nfiles, 0, b) in
  let law_n = w21_79f165_rd_u32(b, 256 + p1 * 0) in
  let cfd = sys_openat(0 - 100, cli_argv_ptr(3), 131649, 420) in
  cfd < 0 ? die_code(20) :
  law_n == 0 ? (
    let cw = sys_write(cfd, "0 0\n", 4) in
    let ccl = sys_close(cfd) in
    sys_exit((cw == 4 && ccl == 0) ? 0 : 1)
  ) : (
    let pl = iterate(parse_all_laws_step, law_n, 0, b) in
    let tw = w21_79f165_rd_u32(b, 260 + pl * 0) in
    let hfd = sys_openat(0 - 100, cli_argv_ptr(1), 131649, 420) in
    let mfd = sys_openat(0 - 100, cli_argv_ptr(2), 131649, 420) in
    (hfd < 0 || mfd < 0) ? die_code(21) :
    let u0 = w21_79f165_wr_u32(b, 344, hfd) in
    let u1 = w21_79f165_wr_u32(b, 348, mfd) in
    let p2 = sl_run_slice_and_emit(nfiles + (u0 + u1) * 0, tw, b) in
    let hdr = sys_write(hfd, "\n// [synthesized by gs-law-verify.sh]\n", 38 + p2 * 0) in
    let ew = iterate(emit_witness_fn_step, tw + hdr * 0, 0, b) in
    let rh = sys_write(hfd, "fn __gs_law_runner(r: ints) -> ints =\n", 38 + ew * 0) in
    let er = iterate(emit_runner_step, tw + rh * 0, 0, b) in
    let cw0 = w21_79f165_wr_u(cfd, b, law_n + er * 0) in
    let cw1 = sys_write(cfd, " ", 1) in
    let cw2 = w21_79f165_wr_u(cfd, b, tw) in
    let cw3 = sys_write(cfd, "\n", 1) in
    let cl0 = sys_close(hfd) in
    let cl1 = sys_close(mfd) in
    let cl2 = sys_close(cfd) in
    sys_exit((cl0 + cl1 + cl2 + (cw0 + cw1 + cw2 + cw3) * 0) == 0 ? 0 : 1)
  );

effect(openat, read, write, close, mmap, exit_group)
/// Entrypoint dispatching law extraction and witness slicing over CLI file arguments.
fn main(x:int) -> int =
  let ac = cli_argc() in
  ac < 5 ? sys_exit(2) :
  let b = sys_mmap_rw(3145728) in
  b <= 0 ? sys_exit(1) :
  run_extract(ac, b);
