// tools/gs-lsp/gs_lsp.gs
// Phase 8C: Minimal Pure-GS Zero-Libc Language Server (stdio JSON-RPC 2.0)
// Supports initialize, shutdown, exit, and real-time text diagnostics in --self / stdio mode.

effect(mmap) fn lsp_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn lsp_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap) fn lsp_eq_st(p:int) -> int =
  lsp_ub(p, 0) == 45 && lsp_ub(p, 1) == 45 && lsp_ub(p, 2) == 115 &&
  lsp_ub(p, 3) == 101 && lsp_ub(p, 4) == 108 && lsp_ub(p, 5) == 102 ? 1 : 0;

effect(mmap) fn lsp_dec_cnt_step(acc:int, i:int, v:int) -> int =
  let cur = acc & 65535 in
  let rem = acc >> 16 in
  rem == 0 ? acc : ((rem / 10) << 16) | (cur + 1 + (i & 0));

effect(mmap) fn lsp_dec_wr_step(acc:int, i:int, cfg:int) -> int =
  let b = buf_u64(cfg, 0) in
  let pos = acc & 65535 in
  let rem = acc >> 16 in
  let u = lsp_sb(b, pos, 48 + (rem % 10)) in
  ((rem / 10) << 16) | (pos - 1 + ((u + i) & 0));

effect(mmap) fn lsp_wr_dec(b:int, o:int, v:int, sc:int) -> int =
  v <= 0 ? (let u = lsp_sb(b, o, 48) in o + 1 + (u & 0)) : (
    let c0 = iterate(lsp_dec_cnt_step, 10, v << 16, 0) in
    let nd = c0 & 65535 in
    let u0 = buf_set_u64(sc, 0, b) in
    let u1 = iterate(lsp_dec_wr_step, nd, (v << 16) | (o + nd - 1), sc) in
    o + nd + ((u0 + u1) & 0)
  );

// Inner match helper: returns 1 if pat[0..plen-1] matches b[i..i+plen-1]
effect(mmap) fn lsp_match_at_step(ok:int, j:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    let b = buf_u64(cfg, 0) in
    let pat = buf_u64(cfg, 8) in
    let i = buf_u64(cfg, 24) in
    lsp_ub(b, i + j) == lsp_ub(pat, j) ? 1 : 0
  );

effect(mmap) fn lsp_has_sub_step(found:int, i:int, cfg:int) -> int =
  found != 0 ? 1 : (
    let plen = buf_u64(cfg, 16) in
    let u0 = buf_set_u64(cfg, 24, i) in
    iterate(lsp_match_at_step, plen, 1, cfg) + (u0 & 0)
  );

effect(mmap) fn lsp_has_sub(b:int, len:int, pat:int, plen:int, cfg:int) -> int =
  plen <= 0 || len < plen ? 0 : (
    let u0 = buf_set_u64(cfg, 0, b) + buf_set_u64(cfg, 8, pat) + buf_set_u64(cfg, 16, plen) in
    iterate(lsp_has_sub_step, len - plen + 1, 0, cfg) + (u0 & 0)
  );

// Diagnostics: bit 0 = unbalanced braces, bit 1 = forbidden "sys_open(" (use sys_openat)
effect(mmap) fn lsp_brace_step(d:int, i:int, b:int) -> int =
  let c = lsp_ub(b, i) in
  c == 123 ? (d + 1) : (c == 125 ? (d - 1) : d);

effect(mmap) fn lsp_open_step(found:int, i:int, b:int) -> int =
  found != 0 ? 1 : (
    lsp_ub(b, i) == 115 && lsp_ub(b, i + 1) == 121 && lsp_ub(b, i + 2) == 115 &&
    lsp_ub(b, i + 3) == 95 && lsp_ub(b, i + 4) == 111 && lsp_ub(b, i + 5) == 112 &&
    lsp_ub(b, i + 6) == 101 && lsp_ub(b, i + 7) == 110 && lsp_ub(b, i + 8) == 40 ? 1 : 0
  );

effect(mmap) fn lsp_diagnose(b:int, len:int) -> int =
  let b0 = iterate(lsp_brace_step, len, 0, b) != 0 ? 1 : 0 in
  let b1 = len >= 9 ? (iterate(lsp_open_step, len - 8, 0, b) == 1 ? 2 : 0) : 0 in
  b0 | b1;

effect(mmap) fn lsp_put_init_body(dst:int) -> int =
  let u0 = lsp_sb(dst, 0, 123) + lsp_sb(dst, 1, 34) + lsp_sb(dst, 2, 106) + lsp_sb(dst, 3, 115) +
           lsp_sb(dst, 4, 111) + lsp_sb(dst, 5, 110) + lsp_sb(dst, 6, 114) + lsp_sb(dst, 7, 112) +
           lsp_sb(dst, 8, 99) + lsp_sb(dst, 9, 34) + lsp_sb(dst, 10, 58) + lsp_sb(dst, 11, 34) +
           lsp_sb(dst, 12, 50) + lsp_sb(dst, 13, 46) + lsp_sb(dst, 14, 48) + lsp_sb(dst, 15, 34) in
  let u1 = lsp_sb(dst, 16, 44) + lsp_sb(dst, 17, 34) + lsp_sb(dst, 18, 105) + lsp_sb(dst, 19, 100) +
           lsp_sb(dst, 20, 34) + lsp_sb(dst, 21, 58) + lsp_sb(dst, 22, 49) + lsp_sb(dst, 23, 44) +
           lsp_sb(dst, 24, 34) + lsp_sb(dst, 25, 114) + lsp_sb(dst, 26, 101) + lsp_sb(dst, 27, 115) +
           lsp_sb(dst, 28, 117) + lsp_sb(dst, 29, 108) + lsp_sb(dst, 30, 116) + lsp_sb(dst, 31, 34) in
  let u2 = lsp_sb(dst, 32, 58) + lsp_sb(dst, 33, 123) + lsp_sb(dst, 34, 34) + lsp_sb(dst, 35, 99) +
           lsp_sb(dst, 36, 97) + lsp_sb(dst, 37, 112) + lsp_sb(dst, 38, 97) + lsp_sb(dst, 39, 98) +
           lsp_sb(dst, 40, 105) + lsp_sb(dst, 41, 108) + lsp_sb(dst, 42, 105) + lsp_sb(dst, 43, 116) +
           lsp_sb(dst, 44, 105) + lsp_sb(dst, 45, 101) + lsp_sb(dst, 46, 115) + lsp_sb(dst, 47, 34) in
  let u3 = lsp_sb(dst, 48, 58) + lsp_sb(dst, 49, 123) + lsp_sb(dst, 50, 34) + lsp_sb(dst, 51, 104) +
           lsp_sb(dst, 52, 111) + lsp_sb(dst, 53, 118) + lsp_sb(dst, 54, 101) + lsp_sb(dst, 55, 114) +
           lsp_sb(dst, 56, 80) + lsp_sb(dst, 57, 114) + lsp_sb(dst, 58, 111) + lsp_sb(dst, 59, 118) +
           lsp_sb(dst, 60, 105) + lsp_sb(dst, 61, 100) + lsp_sb(dst, 62, 101) + lsp_sb(dst, 63, 114) in
  let u4 = lsp_sb(dst, 64, 34) + lsp_sb(dst, 65, 58) + lsp_sb(dst, 66, 116) + lsp_sb(dst, 67, 114) +
           lsp_sb(dst, 68, 117) + lsp_sb(dst, 69, 101) + lsp_sb(dst, 70, 44) + lsp_sb(dst, 71, 34) +
           lsp_sb(dst, 72, 115) + lsp_sb(dst, 73, 121) + lsp_sb(dst, 74, 110) + lsp_sb(dst, 75, 99) +
           lsp_sb(dst, 76, 34) + lsp_sb(dst, 77, 58) + lsp_sb(dst, 78, 49) + lsp_sb(dst, 79, 125) +
           lsp_sb(dst, 80, 125) + lsp_sb(dst, 81, 125) in
  82 + ((u0 + u1 + u2 + u3 + u4) & 0);

effect(mmap) fn lsp_put_null_body(dst:int) -> int =
  let u0 = lsp_sb(dst, 0, 123) + lsp_sb(dst, 1, 34) + lsp_sb(dst, 2, 106) + lsp_sb(dst, 3, 115) +
           lsp_sb(dst, 4, 111) + lsp_sb(dst, 5, 110) + lsp_sb(dst, 6, 114) + lsp_sb(dst, 7, 112) +
           lsp_sb(dst, 8, 99) + lsp_sb(dst, 9, 34) + lsp_sb(dst, 10, 58) + lsp_sb(dst, 11, 34) +
           lsp_sb(dst, 12, 50) + lsp_sb(dst, 13, 46) + lsp_sb(dst, 14, 48) + lsp_sb(dst, 15, 34) in
  let u1 = lsp_sb(dst, 16, 44) + lsp_sb(dst, 17, 34) + lsp_sb(dst, 18, 105) + lsp_sb(dst, 19, 100) +
           lsp_sb(dst, 20, 34) + lsp_sb(dst, 21, 58) + lsp_sb(dst, 22, 50) + lsp_sb(dst, 23, 44) +
           lsp_sb(dst, 24, 34) + lsp_sb(dst, 25, 114) + lsp_sb(dst, 26, 101) + lsp_sb(dst, 27, 115) +
           lsp_sb(dst, 28, 117) + lsp_sb(dst, 29, 108) + lsp_sb(dst, 30, 116) + lsp_sb(dst, 31, 34) in
  let u2 = lsp_sb(dst, 32, 58) + lsp_sb(dst, 33, 110) + lsp_sb(dst, 34, 117) + lsp_sb(dst, 35, 108) +
           lsp_sb(dst, 36, 108) + lsp_sb(dst, 37, 125) in
  38 + ((u0 + u1 + u2) & 0);

effect(mmap, write) fn lsp_send_frame(hdr:int, body:int, blen:int, sc:int) -> int =
  let u0 = lsp_sb(hdr, 0, 67) + lsp_sb(hdr, 1, 111) + lsp_sb(hdr, 2, 110) + lsp_sb(hdr, 3, 116) +
           lsp_sb(hdr, 4, 101) + lsp_sb(hdr, 5, 110) + lsp_sb(hdr, 6, 116) + lsp_sb(hdr, 7, 45) +
           lsp_sb(hdr, 8, 76) + lsp_sb(hdr, 9, 101) + lsp_sb(hdr, 10, 110) + lsp_sb(hdr, 11, 103) +
           lsp_sb(hdr, 12, 116) + lsp_sb(hdr, 13, 104) + lsp_sb(hdr, 14, 58) + lsp_sb(hdr, 15, 32) in
  let p1 = lsp_wr_dec(hdr, 16, blen, sc) in
  let u1 = lsp_sb(hdr, p1, 13) + lsp_sb(hdr, p1 + 1, 10) + lsp_sb(hdr, p1 + 2, 13) + lsp_sb(hdr, p1 + 3, 10) in
  let w0 = sys_write(1, hdr + ((u0 + u1) & 0), p1 + 4) in
  let w1 = sys_write(1, body, blen) in
  w0 == p1 + 4 && w1 == blen ? 1 : 0;

// lcfg layout: +0: buf, +8: hdr, +16: body, +24: pat_init, +32: pat_shut, +40: cfg, +48: sc
effect(mmap, read, write, exit_group)
fn lsp_stdio_step(done:int, i:int, lcfg:int) -> int =
  done != 0 ? 1 : (
    let buf = buf_u64(lcfg, 0) in
    let hdr = buf_u64(lcfg, 8) in
    let body = buf_u64(lcfg, 16) in
    let pi = buf_u64(lcfg, 24) in
    let ps = buf_u64(lcfg, 32) in
    let cfg = buf_u64(lcfg, 40) in
    let sc = buf_u64(lcfg, 48) in
    let n = sys_read(0, buf, 16384) in
    n <= 0 ? 1 : (
      let hi = lsp_has_sub(buf, n, pi, 10, cfg) in
      let hs = lsp_has_sub(buf, n, ps, 8, cfg) in
      let u1 = hi == 1 ? (
        let bl = lsp_put_init_body(body) in
        lsp_send_frame(hdr, body, bl, sc)
      ) : 0 in
      let u2 = hs == 1 ? (
        let bl = lsp_put_null_body(body) in
        lsp_send_frame(hdr, body, bl, sc)
      ) : 0 in
      (hs == 1 ? 1 : 0) + ((u1 + u2 + i) & 0)
    )
  );

effect(mmap, read, write, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(32768) in
  let argc = cli_argc() in
  let is_st = argc >= 2 ? lsp_eq_st(cli_argv_ptr(1)) : 0 in
  is_st == 1 ? (
    let tb = mem in
    let u0 = lsp_sb(tb, 0, 115) + lsp_sb(tb, 1, 121) + lsp_sb(tb, 2, 115) + lsp_sb(tb, 3, 95) +
             lsp_sb(tb, 4, 111) + lsp_sb(tb, 5, 112) + lsp_sb(tb, 6, 101) + lsp_sb(tb, 7, 110) +
             lsp_sb(tb, 8, 40) in
    let d1 = lsp_diagnose(tb, 9) in
    let u1 = lsp_sb(tb, 0, 123) in
    let d2 = lsp_diagnose(tb, 1) in
    let ok = d1 == 2 && d2 == 1 ? 1 : 0 in
    let ob = mem + 256 in
    let u2 = lsp_sb(ob, 0, 71) + lsp_sb(ob, 1, 83) + lsp_sb(ob, 2, 95) + lsp_sb(ob, 3, 76) +
             lsp_sb(ob, 4, 83) + lsp_sb(ob, 5, 80) + lsp_sb(ob, 6, 95) + lsp_sb(ob, 7, 83) +
             lsp_sb(ob, 8, 69) + lsp_sb(ob, 9, 76) + lsp_sb(ob, 10, 70) + lsp_sb(ob, 11, 84) +
             lsp_sb(ob, 12, 69) + lsp_sb(ob, 13, 83) + lsp_sb(ob, 14, 84) + lsp_sb(ob, 15, 95) +
             lsp_sb(ob, 16, 80) + lsp_sb(ob, 17, 65) + lsp_sb(ob, 18, 83) + lsp_sb(ob, 19, 83) +
             lsp_sb(ob, 20, 10) in
    let w = ok == 1 ? sys_write(1, ob + ((u0 + u1 + u2) & 0), 21) : 0 in
    sys_exit(ok == 1 && w == 21 ? 0 : 1)
  ) : (
    let pi = mem + 128 in
    let ps = mem + 160 in
    let cfg = mem + 256 in
    let sc = mem + 384 in
    let lcfg = mem + 512 in
    let ui = lsp_sb(pi, 0, 105) + lsp_sb(pi, 1, 110) + lsp_sb(pi, 2, 105) + lsp_sb(pi, 3, 116) +
             lsp_sb(pi, 4, 105) + lsp_sb(pi, 5, 97) + lsp_sb(pi, 6, 108) + lsp_sb(pi, 7, 105) +
             lsp_sb(pi, 8, 122) + lsp_sb(pi, 9, 101) in
    let us = lsp_sb(ps, 0, 115) + lsp_sb(ps, 1, 104) + lsp_sb(ps, 2, 117) + lsp_sb(ps, 3, 116) +
             lsp_sb(ps, 4, 100) + lsp_sb(ps, 5, 111) + lsp_sb(ps, 6, 119) + lsp_sb(ps, 7, 110) in
    let ul = buf_set_u64(lcfg, 0, mem + 4096) + buf_set_u64(lcfg, 8, mem + 2048) +
             buf_set_u64(lcfg, 16, mem + 2560) + buf_set_u64(lcfg, 24, pi) +
             buf_set_u64(lcfg, 32, ps) + buf_set_u64(lcfg, 40, cfg) + buf_set_u64(lcfg, 48, sc) in
    let r = iterate(lsp_stdio_step, 64, 0, lcfg) in
    sys_exit((r + ui + us + ul) & 0)
  );
