// tools/gs-lsp/gs_lsp.gs
// Phase 8C / v9.4 (gs_lsp 2.0): Minimal Pure-GS Zero-Libc Language Server (stdio JSON-RPC 2.0)
// Supports initialize, shutdown, exit, didOpen, didSave, didChange, definition, hover,
// and --diag pipe bridge from gs_surface_lower --json.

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

effect(mmap) fn lsp_is_ident(c:int) -> int =
  (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 ? 1 : 0;

effect(mmap) fn lsp_is_ws(c:int) -> int =
  c == 32 || c == 9 ? 1 : 0;

effect(mmap) fn lsp_copy_step(acc:int, i:int, cfg:int) -> int =
  let dst = buf_u64(cfg, 0) in
  let src = buf_u64(cfg, 8) in
  let u = lsp_sb(dst, i, lsp_ub(src, i)) in
  acc + (u & 0);

effect(mmap) fn lsp_copy_bytes(dst:int, src:int, len:int, cfg:int) -> int =
  len <= 0 ? 0 : (
    let _u = buf_set_u64(cfg, 0, dst) + buf_set_u64(cfg, 8, src) in
    iterate(lsp_copy_step, len, 0, cfg) + (_u & 0)
  );

/// Measure JSON string length starting at pos until unescaped closing quote.
effect(mmap) fn lsp_str_esc_step(state:int, i:int, cfg:int) -> int =
  let found = state & 1 in
  let esc = (state >> 1) & 1 in
  let pos = state >> 2 in
  found != 0 ? state : (
    let b = buf_u64(cfg, 0) in
    let s = buf_u64(cfg, 8) in
    let lim = buf_u64(cfg, 16) in
    (s + i) >= lim ? ((s + i) << 2) | 1 : (
      let c = lsp_ub(b, s + i) in
      esc == 1 ? (((s + i + 1) << 2)) : (
        c == 92 ? (((s + i + 1) << 2) | 2) : (
          c == 34 ? (((s + i) << 2) | 1) : (((s + i + 1) << 2) + (pos & 0))
        )
      )
    )
  );

effect(mmap) fn lsp_str_len_esc(src:int, slen:int, pos:int, cfg:int) -> int =
  pos < 0 || pos >= slen ? 0 : (
    let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, pos) + buf_set_u64(cfg, 16, slen) in
    let st = iterate(lsp_str_esc_step, slen - pos, pos << 2, cfg) + (_u & 0) in
    let e = st >> 2 in
    e > pos ? (e - pos) : 0
  );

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
          lsp_sb(dst, 72, 100) + lsp_sb(dst, 73, 101) + lsp_sb(dst, 74, 102) + lsp_sb(dst, 75, 105) +
          lsp_sb(dst, 76, 110) + lsp_sb(dst, 77, 105) + lsp_sb(dst, 78, 116) + lsp_sb(dst, 79, 105) in
  let u5 = lsp_sb(dst, 80, 111) + lsp_sb(dst, 81, 110) + lsp_sb(dst, 82, 80) + lsp_sb(dst, 83, 114) +
          lsp_sb(dst, 84, 111) + lsp_sb(dst, 85, 118) + lsp_sb(dst, 86, 105) + lsp_sb(dst, 87, 100) +
          lsp_sb(dst, 88, 101) + lsp_sb(dst, 89, 114) + lsp_sb(dst, 90, 34) + lsp_sb(dst, 91, 58) +
          lsp_sb(dst, 92, 116) + lsp_sb(dst, 93, 114) + lsp_sb(dst, 94, 117) + lsp_sb(dst, 95, 101) in
  let u6 = lsp_sb(dst, 96, 44) + lsp_sb(dst, 97, 34) + lsp_sb(dst, 98, 116) + lsp_sb(dst, 99, 101) +
          lsp_sb(dst, 100, 120) + lsp_sb(dst, 101, 116) + lsp_sb(dst, 102, 68) + lsp_sb(dst, 103, 111) +
          lsp_sb(dst, 104, 99) + lsp_sb(dst, 105, 117) + lsp_sb(dst, 106, 109) + lsp_sb(dst, 107, 101) +
          lsp_sb(dst, 108, 110) + lsp_sb(dst, 109, 116) + lsp_sb(dst, 110, 83) + lsp_sb(dst, 111, 121) in
  let u7 = lsp_sb(dst, 112, 110) + lsp_sb(dst, 113, 99) + lsp_sb(dst, 114, 34) + lsp_sb(dst, 115, 58) +
          lsp_sb(dst, 116, 49) + lsp_sb(dst, 117, 125) + lsp_sb(dst, 118, 125) + lsp_sb(dst, 119, 125) in
  120 + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7) & 0);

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

/// Emit byte-exact LSP publishDiagnostics frame using descriptor at mem+1216..1279:
/// +1216 uri_ptr, +1224 uri_len, +1232 code, +1240 line0, +1248 col0, +1256 msg_ptr, +1264 msg_len, +1272 add_file_pfx.
effect(mmap, write) fn lsp_emit_diag_frame(mem:int) -> int =
  let sc = mem + 384 in
  let uri_ptr = buf_u64(mem, 1216) in
  let uri_len = buf_u64(mem, 1224) in
  let code = buf_u64(mem, 1232) in
  let line0 = buf_u64(mem, 1240) in
  let col0 = buf_u64(mem, 1248) in
  let msg_ptr = buf_u64(mem, 1256) in
  let msg_len = buf_u64(mem, 1264) in
  let add_file_pfx = buf_u64(mem, 1272) in
  let pfx_len = add_file_pfx == 1 ? 7 : 0 in
  let dlen = code == 0 ? 19 : (146 + lsp_dec_len(line0, sc) * 2 + lsp_dec_len(col0, sc) + lsp_dec_len(col0 + 1, sc) + lsp_dec_len(code, sc) + msg_len) in
  let blen = 77 + pfx_len + uri_len + 1 + dlen in
  let hl = lsp_wr_dec(mem + 2048, 0, blen, sc) in
  let _h0 = sys_write(1, "Content-Length: ", 16) in
  let _h1 = sys_write(1, mem + 2048, hl) in
  let _h2 = sys_write(1, "\r\n\r\n", 4) in
  let _b0 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"method\":\"textDocument/publishDiagnostics\",\"params\":{\"uri\":\"", 77) in
  let _bp = add_file_pfx == 1 ? sys_write(1, "file://", 7) : 0 in
  let _b1 = uri_len > 0 ? sys_write(1, uri_ptr, uri_len) : 0 in
  let _b2 = sys_write(1, "\"", 1) in
  let _b3 = code == 0 ? sys_write(1, ",\"diagnostics\":[]}}", 19) : (
    let _c0 = sys_write(1, ",\"diagnostics\":[{\"range\":{\"start\":{\"line\":", 42) in
    let l0l = lsp_wr_dec(mem + 2176, 0, line0, sc) in
    let _c1 = sys_write(1, mem + 2176, l0l) in
    let _c2 = sys_write(1, ",\"character\":", 13) in
    let c0l = lsp_wr_dec(mem + 2208, 0, col0, sc) in
    let _c2b = sys_write(1, mem + 2208, c0l) in
    let _c2c = sys_write(1, "},\"end\":{\"line\":", 16) in
    let _c3 = sys_write(1, mem + 2176, l0l) in
    let _c4 = sys_write(1, ",\"character\":", 13) in
    let c1l = lsp_wr_dec(mem + 2224, 0, col0 + 1, sc) in
    let _c4b = sys_write(1, mem + 2224, c1l) in
    let _c4c = sys_write(1, "}},\"severity\":1,\"code\":", 23) in
    let cdl = lsp_wr_dec(mem + 2240, 0, code, sc) in
    let _c5 = sys_write(1, mem + 2240, cdl) in
    let _c6 = sys_write(1, ",\"source\":\"gs-surface\",\"message\":\"", 34) in
    let _c7 = msg_len > 0 ? sys_write(1, msg_ptr, msg_len) : 0 in
    let _c8 = sys_write(1, "\"}]}}", 5) in
    (_c0+_c1+_c2+_c2b+_c2c+_c3+_c4+_c4b+_c4c+_c5+_c6+_c7+_c8) & 0
  ) in
  ((_h0+_h1+_h2+_b0+_bp+_b1+_b2+_b3) & 0) + 1;

/// Skip whitespace in src[p..lim-1].
effect(mmap) fn lsp_skip_ws_step(p:int, i:int, cfg:int) -> int =
  let lim = buf_u64(cfg, 16) in
  p >= lim ? p : (lsp_is_ws(lsp_ub(buf_u64(cfg, 0), p)) == 1 ? p + 1 : p);

effect(mmap) fn lsp_skip_ws(src:int, p:int, lim:int, cfg:int) -> int =
  let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
  iterate(lsp_skip_ws_step, 32, p, cfg) + (_u & 0);

/// Scan path bytes ending at quote (") or JSON-escaped quote (\").
effect(mmap) fn lsp_scan_path_step(st:int, i:int, cfg:int) -> int =
  let done = st & 1 in
  let p = st >> 1 in
  done != 0 ? st : (
    let src = buf_u64(cfg, 0) in
    let lim = buf_u64(cfg, 16) in
    p >= lim ? ((p << 1) | 1) : (
      let c = lsp_ub(src, p) in
      (c == 34 || (c == 92 && p + 1 < lim && lsp_ub(src, p + 1) == 34)) ? ((p << 1) | 1) : ((p + 1) << 1)
    )
  );

/// Scan identifier bytes (alias name).
effect(mmap) fn lsp_scan_id_step(st:int, i:int, cfg:int) -> int =
  let done = st & 1 in
  let p = st >> 1 in
  done != 0 ? st : (
    let src = buf_u64(cfg, 0) in
    let lim = buf_u64(cfg, 16) in
    p >= lim ? ((p << 1) | 1) : (
      lsp_is_ident(lsp_ub(src, p)) == 1 ? ((p + 1) << 1) : ((p << 1) | 1)
    )
  );

/// Index one import "<path>" as <alias> starting at src[i..lim-1] into mem+20480 (max 16 entries * 256 B).
effect(mmap) fn lsp_idx_step(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 32) in
  let lim = buf_u64(cfg, 40) in
  let mem = buf_u64(cfg, 48) in
  let cnt = buf_u64(mem, 20472) in
  (cnt >= 16 || i + 10 >= lim) ? acc : (
    let ok = lsp_ub(src, i) == 105 && lsp_ub(src, i + 1) == 109 && lsp_ub(src, i + 2) == 112 &&
             lsp_ub(src, i + 3) == 111 && lsp_ub(src, i + 4) == 114 && lsp_ub(src, i + 5) == 116 &&
             lsp_is_ws(lsp_ub(src, i + 6)) == 1 ? 1 : 0 in
    ok == 0 ? acc : (
      let p0 = lsp_skip_ws(src, i + 7, lim, cfg) in
      let esc0 = (p0 + 1 < lim && lsp_ub(src, p0) == 92 && lsp_ub(src, p0 + 1) == 34) ? 1 : 0 in
      let q0 = (p0 < lim && lsp_ub(src, p0) == 34) ? 1 : 0 in
      (esc0 == 0 && q0 == 0) ? acc : (
        let ps = p0 + (esc0 == 1 ? 2 : 1) in
        let _u1 = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
        let pe = (iterate(lsp_scan_path_step, 175, ps << 1, cfg) + (_u1 & 0)) >> 1 in
        let plen = pe - ps in
        (plen <= 0 || plen > 175) ? acc : (
          let esc1 = (pe + 1 < lim && lsp_ub(src, pe) == 92 && lsp_ub(src, pe + 1) == 34) ? 1 : 0 in
          let q1 = (pe < lim && lsp_ub(src, pe) == 34) ? 1 : 0 in
          (esc1 == 0 && q1 == 0) ? acc : (
            let pa = lsp_skip_ws(src, pe + (esc1 == 1 ? 2 : 1), lim, cfg) in
            let has_as = (pa + 2 < lim && lsp_ub(src, pa) == 97 && lsp_ub(src, pa + 1) == 115 && lsp_is_ws(lsp_ub(src, pa + 2)) == 1) ? 1 : 0 in
            has_as == 0 ? acc : (
              let as0 = lsp_skip_ws(src, pa + 3, lim, cfg) in
              let _u2 = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
              let ae = (iterate(lsp_scan_id_step, 63, as0 << 1, cfg) + (_u2 & 0)) >> 1 in
              let alen = ae - as0 in
              (alen <= 0 || alen > 63) ? acc : (
                let ent = mem + 20480 + cnt * 256 in
                let _e0 = buf_set_u64(ent, 0, alen) + buf_set_u64(ent, 8, plen) in
                let _e1 = lsp_copy_bytes(ent + 16, src + as0, alen, cfg) in
                let _e2 = lsp_copy_bytes(ent + 80, src + ps, plen, cfg) in
                let _e3 = buf_set_u64(mem, 20472, cnt + 1) in
                acc + ((_e0 + _e1 + _e2 + _e3) & 0) + 1
              )
            )
          )
        )
      )
    )
  );

effect(mmap) fn lsp_unesc_step(st:int, i:int, cfg:int) -> int =
  let skip = st & 1 in
  let dp = st >> 1 in
  skip == 1 ? (dp << 1) : (
    let src = buf_u64(cfg, 0) in
    let dst = buf_u64(cfg, 8) in
    let lim = buf_u64(cfg, 16) in
    dp >= 6144 ? (dp << 1) : (
      let c = lsp_ub(src, i) in
      (c == 92 && i + 1 < lim) ? (
        let nc = lsp_ub(src, i + 1) in
        nc == 34 ? (let _u = lsp_sb(dst, dp, 34) in ((dp + 1) << 1) | 1 + (_u & 0)) : (
          nc == 110 ? (let _u = lsp_sb(dst, dp, 10) in ((dp + 1) << 1) | 1 + (_u & 0)) : (
            nc == 92 ? (let _u = lsp_sb(dst, dp, 92) in ((dp + 1) << 1) | 1 + (_u & 0)) : (
              nc == 116 ? (let _u = lsp_sb(dst, dp, 9) in ((dp + 1) << 1) | 1 + (_u & 0)) : (
                let _u = lsp_sb(dst, dp, c) in ((dp + 1) << 1) + (_u & 0)
              )
            )
          )
        )
      ) : (
        let _u = lsp_sb(dst, dp, c) in ((dp + 1) << 1) + (_u & 0)
      )
    )
  );

/// Rebuild unified alias/import index and save unescaped doc text at mem+26624 (len at mem+26608).
effect(mmap) fn lsp_index_doc(src:int, slen:int, cfg:int, mem:int) -> int =
  let doc = mem + 26624 in
  let _u0 = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, doc) + buf_set_u64(cfg, 16, slen) in
  let ulen = (iterate(lsp_unesc_step, slen, 0, cfg) + (_u0 & 0)) >> 1 in
  let _s0 = buf_set_u64(mem, 26608, ulen) + buf_set_u64(mem, 20472, 0) in
  let _s2 = buf_set_u64(cfg, 32, doc) + buf_set_u64(cfg, 40, ulen) + buf_set_u64(cfg, 48, mem) in
  iterate(lsp_idx_step, ulen, 0, cfg) + ((_s0 + _s2) & 0);

/// Handle textDocument/didOpen, textDocument/didSave, or textDocument/didChange notification on stdio.
effect(mmap, write) fn lsp_handle_doc_notif(buf:int, n:int, cfg:int, mem:int) -> int =
  let p_uri = mem + 1280 in
  let p_txt = mem + 1296 in
  let _u0 = lsp_sb(p_uri,0,34)+lsp_sb(p_uri,1,117)+lsp_sb(p_uri,2,114)+lsp_sb(p_uri,3,105)+lsp_sb(p_uri,4,34)+lsp_sb(p_uri,5,58)+lsp_sb(p_uri,6,34) in
  let _u1 = lsp_sb(p_txt,0,34)+lsp_sb(p_txt,1,116)+lsp_sb(p_txt,2,101)+lsp_sb(p_txt,3,120)+lsp_sb(p_txt,4,116)+lsp_sb(p_txt,5,34)+lsp_sb(p_txt,6,58)+lsp_sb(p_txt,7,34) in
  let ku = lsp_find_key(buf, n, p_uri, 7, cfg) in
  let ulen = lsp_str_len_q(buf, n, ku, cfg) in
  let kt = lsp_find_key(buf, n, p_txt, 8, cfg) in
  let tlen = lsp_str_len_esc(buf, n, kt, cfg) in
  let _idx = (kt >= 0 && tlen > 0) ? lsp_index_doc(buf + kt, tlen, cfg, mem) : 0 in
  let diag = (kt >= 0 && tlen > 0) ? lsp_diagnose(buf + kt, tlen) : 0 in
  let mb = mem + 1360 in
  let _m0 = (diag & 2) != 0 ? (
    lsp_sb(mb,0,102)+lsp_sb(mb,1,111)+lsp_sb(mb,2,114)+lsp_sb(mb,3,98)+lsp_sb(mb,4,105)+lsp_sb(mb,5,100)+
    lsp_sb(mb,6,100)+lsp_sb(mb,7,101)+lsp_sb(mb,8,110)+lsp_sb(mb,9,32)+lsp_sb(mb,10,115)+lsp_sb(mb,11,121)+
    lsp_sb(mb,12,115)+lsp_sb(mb,13,95)+lsp_sb(mb,14,111)+lsp_sb(mb,15,112)+lsp_sb(mb,16,101)+lsp_sb(mb,17,110)+
    lsp_sb(mb,18,40)+lsp_sb(mb,19,32)+lsp_sb(mb,20,99)+lsp_sb(mb,21,97)+lsp_sb(mb,22,108)+lsp_sb(mb,23,108)
  ) : (diag & 1) != 0 ? (
    lsp_sb(mb,0,117)+lsp_sb(mb,1,110)+lsp_sb(mb,2,98)+lsp_sb(mb,3,97)+lsp_sb(mb,4,108)+lsp_sb(mb,5,97)+
    lsp_sb(mb,6,110)+lsp_sb(mb,7,99)+lsp_sb(mb,8,101)+lsp_sb(mb,9,100)+lsp_sb(mb,10,32)+lsp_sb(mb,11,98)+
    lsp_sb(mb,12,114)+lsp_sb(mb,13,97)+lsp_sb(mb,14,99)+lsp_sb(mb,15,101)+lsp_sb(mb,16,115)
  ) : 0 in
  let dcode = (diag & 2) != 0 ? 102 : ((diag & 1) != 0 ? 101 : 0) in
  let dmlen = (diag & 2) != 0 ? 24 : ((diag & 1) != 0 ? 17 : 0) in
  let _keep = ((_u0 + _u1 + _m0 + _idx) & 0) +
    buf_set_u64(mem, 1216, buf + ku) + buf_set_u64(mem, 1224, ulen) +
    buf_set_u64(mem, 1232, dcode) + buf_set_u64(mem, 1240, 0) +
    buf_set_u64(mem, 1248, 0) + buf_set_u64(mem, 1256, mb) +
    buf_set_u64(mem, 1264, dmlen) + buf_set_u64(mem, 1272, 0) in
  lsp_emit_diag_frame(mem) + (_keep & 0);

/// Find byte offset of line `target_line` (0-based) inside doc, treating both real LF and JSON \n.
effect(mmap) fn lsp_line_off_step(st:int, i:int, cfg:int) -> int =
  let cur_l = st & 65535 in
  let found = (st >> 16) & 1 in
  let off = st >> 17 in
  let target = buf_u64(cfg, 24) in
  found != 0 ? st : (
    cur_l >= target ? ((off << 17) | (1 << 16) | cur_l) : (
      let b = buf_u64(cfg, 0) in
      let lim = buf_u64(cfg, 16) in
      off >= lim ? ((off << 17) | (1 << 16) | cur_l) : (
        let c = lsp_ub(b, off) in
        c == 10 ? (((off + 1) << 17) | (cur_l + 1)) : (
          (c == 92 && off + 1 < lim && lsp_ub(b, off + 1) == 110) ? (((off + 2) << 17) | (cur_l + 1)) : (
            ((off + 1) << 17) | cur_l
          )
        )
      )
    )
  );

/// Check if alias entry matches token at tok_ptr..tok_ptr+tok_len.
effect(mmap) fn lsp_idx_find_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let mem = buf_u64(cfg, 48) in
    let cnt = buf_u64(mem, 20472) in
    i >= cnt ? -1 : (
      let ent = mem + 20480 + i * 256 in
      let alen = buf_u64(ent, 0) in
      let tlen = buf_u64(cfg, 40) in
      alen != tlen ? -1 : (
        let _u = buf_set_u64(cfg, 0, ent + 16) + buf_set_u64(cfg, 8, buf_u64(cfg, 32)) + buf_set_u64(cfg, 24, 0) in
        let m = iterate(lsp_match_at_step, alen, 1, cfg) + (_u & 0) in
        m == 1 ? i : -1
      )
    )
  );

/// Resolve identifier at (line, character) in saved doc against unified alias/import index.
/// Writes matched entry index or -1 to mem+24576.
effect(mmap) fn lsp_resolve_at(buf:int, n:int, cfg:int, mem:int) -> int =
  let p_ln = mem + 1440 in
  let p_ch = mem + 1456 in
  let _k0 = lsp_sb(p_ln,0,34)+lsp_sb(p_ln,1,108)+lsp_sb(p_ln,2,105)+lsp_sb(p_ln,3,110)+lsp_sb(p_ln,4,101)+lsp_sb(p_ln,5,34)+lsp_sb(p_ln,6,58) in
  let _k1 = lsp_sb(p_ch,0,34)+lsp_sb(p_ch,1,99)+lsp_sb(p_ch,2,104)+lsp_sb(p_ch,3,97)+lsp_sb(p_ch,4,114)+lsp_sb(p_ch,5,97)+lsp_sb(p_ch,6,99)+lsp_sb(p_ch,7,116)+lsp_sb(p_ch,8,101)+lsp_sb(p_ch,9,114)+lsp_sb(p_ch,10,34)+lsp_sb(p_ch,11,58) in
  let kl = lsp_find_key(buf, n, p_ln, 7, cfg) in
  let kc = lsp_find_key(buf, n, p_ch, 12, cfg) in
  let line = lsp_parse_u_after(buf, n, kl, 0, cfg) in
  let ch = lsp_parse_u_after(buf, n, kc, 0, cfg) in
  let doc = mem + 26624 in
  let dlen = buf_u64(mem, 26608) in
  let _l0 = buf_set_u64(cfg, 0, doc) + buf_set_u64(cfg, 16, dlen) + buf_set_u64(cfg, 24, line) in
  let loff = (iterate(lsp_line_off_step, dlen + 1, 0, cfg) + (_l0 & 0)) >> 17 in
  let pos = loff + ch in
  let p_s = (pos > 0 && pos <= dlen && lsp_is_ident(lsp_ub(doc, pos - 1)) == 1) ? pos - 1 : pos in
  let _u0 = buf_set_u64(cfg, 0, doc) + buf_set_u64(cfg, 16, dlen) in
  let t0 = (iterate(lsp_scan_id_back_step, 64, p_s << 1, cfg) + (_u0 & 0)) >> 1 in
  let t1 = (iterate(lsp_scan_id_step, 64, t0 << 1, cfg) + (_u0 & 0)) >> 1 in
  let tlen = t1 - t0 in
  let cnt = buf_u64(mem, 20472) in
  let idx = (tlen <= 0 || cnt <= 0) ? -1 : (
    let _f0 = buf_set_u64(cfg, 32, doc + t0) + buf_set_u64(cfg, 40, tlen) + buf_set_u64(cfg, 48, mem) in
    iterate(lsp_idx_find_step, cnt, -1, cfg) + (_f0 & 0)
  ) in
  let _r = buf_set_u64(mem, 24576, idx) in
  idx + ((_k0 + _k1 + _r) & 0);

effect(mmap) fn lsp_scan_id_back_step(st:int, i:int, cfg:int) -> int =
  let done = st & 1 in
  let p = st >> 1 in
  done != 0 ? st : (
    let src = buf_u64(cfg, 0) in
    p <= 0 ? 1 : (
      lsp_is_ident(lsp_ub(src, p - 1)) == 1 ? ((p - 1) << 1) : ((p << 1) | 1)
    )
  );

/// Handle textDocument/definition or textDocument/hover (mode=0 definition, mode=1 hover).
effect(mmap, write) fn lsp_handle_query(buf:int, n:int, mode:int, mem:int) -> int =
  let cfg = mem + 256 in
  let sc = mem + 384 in
  let p_id = mem + 1472 in
  let _ki = lsp_sb(p_id,0,34)+lsp_sb(p_id,1,105)+lsp_sb(p_id,2,100)+lsp_sb(p_id,3,34)+lsp_sb(p_id,4,58) in
  let kid = lsp_find_key(buf, n, p_id, 5, cfg) in
  let req_id = lsp_parse_u_after(buf, n, kid, 1, cfg) in
  let idx = lsp_resolve_at(buf, n, cfg, mem) in
  let id_len = lsp_dec_len(req_id, sc) in
  let id_s = lsp_wr_dec(mem + 25600, 0, req_id, sc) in
  let ok = idx >= 0 ? 1 : 0 in
  let ent = ok == 1 ? (mem + 20480 + idx * 256) : mem in
  let alen = ok == 1 ? buf_u64(ent, 0) : 0 in
  let plen = ok == 1 ? buf_u64(ent, 8) : 0 in
  let blen = ok == 0 ? (37 + id_len) : (
    mode == 0 ? (125 + id_len + plen) : (91 + id_len + alen + plen)
  ) in
  let hl = lsp_wr_dec(mem + 2048, 0, blen, sc) in
  let _h0 = sys_write(1, "Content-Length: ", 16) in
  let _h1 = sys_write(1, mem + 2048, hl) in
  let _h2 = sys_write(1, "\r\n\r\n", 4) in
  let _b0 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
  let _b1 = sys_write(1, mem + 25600, id_len) in
  let _b2 = ok == 0 ? sys_write(1, ",\"result\":null}", 15) : (
    mode == 0 ? (
      let _d0 = sys_write(1, ",\"result\":{\"uri\":\"file:///", 26) in
      let _d1 = sys_write(1, ent + 80, plen) in
      let _d2 = sys_write(1, "\",\"range\":{\"start\":{\"line\":0,\"character\":0},\"end\":{\"line\":0,\"character\":1}}}}", 77) in
      (_d0 + _d1 + _d2) & 0
    ) : (
      let _v0 = sys_write(1, ",\"result\":{\"contents\":{\"kind\":\"markdown\",\"value\":\"import `", 58) in
      let _v1 = sys_write(1, ent + 16, alen) in
      let _v2 = sys_write(1, "` -> `", 6) in
      let _v3 = sys_write(1, ent + 80, plen) in
      let _v4 = sys_write(1, "`\"}}}", 5) in
      (_v0 + _v1 + _v2 + _v3 + _v4) & 0
    )
  ) in
  ((_h0 + _h1 + _h2 + _b0 + _b1 + _b2 + _ki + id_s) & 0) + 1;

// lcfg layout: +0: buf, +8: hdr, +16: body, +24: pat_init, +32: pat_shut, +40: cfg, +48: sc, +56: mem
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
    let mem = buf_u64(lcfg, 56) in
    let n = sys_read(0, buf, 16384) in
    n <= 0 ? 1 : (
      let hi = lsp_has_sub(buf, n, pi, 10, cfg) in
      let hs = lsp_has_sub(buf, n, ps, 8, cfg) in
      let po = mem + 1312 in
      let pv = mem + 1328 in
      let pc = mem + 1408 in
      let pd = mem + 1424 in
      let ph = mem + 1488 in
      let _o0 = lsp_sb(po,0,100)+lsp_sb(po,1,105)+lsp_sb(po,2,100)+lsp_sb(po,3,79)+lsp_sb(po,4,112)+lsp_sb(po,5,101)+lsp_sb(po,6,110) in
      let _v0 = lsp_sb(pv,0,100)+lsp_sb(pv,1,105)+lsp_sb(pv,2,100)+lsp_sb(pv,3,83)+lsp_sb(pv,4,97)+lsp_sb(pv,5,118)+lsp_sb(pv,6,101) in
      let _c0 = lsp_sb(pc,0,100)+lsp_sb(pc,1,105)+lsp_sb(pc,2,100)+lsp_sb(pc,3,67)+lsp_sb(pc,4,104)+lsp_sb(pc,5,97)+lsp_sb(pc,6,110)+lsp_sb(pc,7,103)+lsp_sb(pc,8,101) in
      let _d0 = lsp_sb(pd,0,116)+lsp_sb(pd,1,101)+lsp_sb(pd,2,120)+lsp_sb(pd,3,116)+lsp_sb(pd,4,68)+lsp_sb(pd,5,111)+lsp_sb(pd,6,99)+lsp_sb(pd,7,117)+lsp_sb(pd,8,109)+lsp_sb(pd,9,101)+lsp_sb(pd,10,110)+lsp_sb(pd,11,116)+lsp_sb(pd,12,47)+lsp_sb(pd,13,100)+lsp_sb(pd,14,101)+lsp_sb(pd,15,102) in
      let _h0 = lsp_sb(ph,0,116)+lsp_sb(ph,1,101)+lsp_sb(ph,2,120)+lsp_sb(ph,3,116)+lsp_sb(ph,4,68)+lsp_sb(ph,5,111)+lsp_sb(ph,6,99)+lsp_sb(ph,7,117)+lsp_sb(ph,8,109)+lsp_sb(ph,9,101)+lsp_sb(ph,10,110)+lsp_sb(ph,11,116)+lsp_sb(ph,12,47)+lsp_sb(ph,13,104)+lsp_sb(ph,14,111)+lsp_sb(ph,15,118) in
      let ho = lsp_has_sub(buf, n, po, 7, cfg) in
      let hv = lsp_has_sub(buf, n, pv, 7, cfg) in
      let hc = lsp_has_sub(buf, n, pc, 9, cfg) in
      let hd = lsp_has_sub(buf, n, pd, 16, cfg) in
      let hh = lsp_has_sub(buf, n, ph, 16, cfg) in
      let u1 = hi == 1 ? (
        let bl = lsp_put_init_body(body) in
        lsp_send_frame(hdr, body, bl, sc)
      ) : 0 in
      let u2 = (ho == 1 || hv == 1 || hc == 1) ? lsp_handle_doc_notif(buf, n, cfg, mem) : 0 in
      let u3 = hd == 1 ? lsp_handle_query(buf, n, 0, mem) : 0 in
      let u4 = hh == 1 ? lsp_handle_query(buf, n, 1, mem) : 0 in
      let u5 = hs == 1 ? (
        let bl = lsp_put_null_body(body) in
        lsp_send_frame(hdr, body, bl, sc)
      ) : 0 in
      (hs == 1 ? 1 : 0) + ((u1 + u2 + u3 + u4 + u5 + _o0 + _v0 + _c0 + _d0 + _h0 + i) & 0)
    )
  );

/// Match "--diag" CLI flag.
effect(mmap) fn lsp_eq_diag(p:int) -> int =
  lsp_ub(p, 0) == 45 && lsp_ub(p, 1) == 45 && lsp_ub(p, 2) == 100 &&
  lsp_ub(p, 3) == 105 && lsp_ub(p, 4) == 97 && lsp_ub(p, 5) == 103 ? 1 : 0;

/// Find byte ch in b[s..lim-1], returning index or lim.
effect(mmap) fn lsp_find_ch_step(pos:int, i:int, cfg:int) -> int =
  let lim = buf_u64(cfg, 16) in
  pos < lim ? pos : (
    let b = buf_u64(cfg, 0) in
    let s = buf_u64(cfg, 8) in
    let ch = buf_u64(cfg, 24) in
    (s + i) >= lim ? lim : (lsp_ub(b, s + i) == ch ? (s + i) : lim)
  );

/// Parse unsigned decimal integer starting at b[s..lim-1].
effect(mmap) fn lsp_parse_u_step(acc:int, i:int, cfg:int) -> int =
  (acc & 1) != 0 ? acc : (
    let b = buf_u64(cfg, 0) in
    let s = buf_u64(cfg, 8) in
    let lim = buf_u64(cfg, 16) in
    (s + i) >= lim ? (acc | 1) : (
      let c = lsp_ub(b, s + i) in
      (c >= 48 && c <= 57) ? (((acc >> 1) * 10 + (c - 48)) << 1) : (acc | 1)
    )
  );

/// Find key substring starting at cfg+0/len, return offset immediately after it or -1.
effect(mmap) fn lsp_find_key_pos_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let b = buf_u64(cfg, 0) in
    let pat = buf_u64(cfg, 8) in
    let plen = buf_u64(cfg, 16) in
    let _s = buf_set_u64(cfg, 24, i) in
    let m = iterate(lsp_match_at_step, plen, 1, cfg) in
    m == 1 ? (i + plen + (_s & 0)) : (-1 + (_s & 0))
  );

/// Find JSON key in b[0..len-1], returning value start offset or -1.
effect(mmap) fn lsp_find_key(b:int, len:int, pat:int, plen:int, cfg:int) -> int =
  (plen <= 0 || len < plen) ? -1 : (
    let _u = buf_set_u64(cfg, 0, b) + buf_set_u64(cfg, 8, pat) + buf_set_u64(cfg, 16, plen) in
    iterate(lsp_find_key_pos_step, len - plen + 1, -1, cfg) + (_u & 0)
  );

/// Parse uint value after key in JSON buffer.
effect(mmap) fn lsp_parse_u_after(src:int, slen:int, pos:int, dflt:int, cfg:int) -> int =
  pos < 0 ? dflt : (
    let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, pos) + buf_set_u64(cfg, 16, slen) in
    (iterate(lsp_parse_u_step, 10, 0, cfg) >> 1) + (_u & 0)
  );

/// Measure JSON string length starting at pos until closing quote.
effect(mmap) fn lsp_str_len_q(src:int, slen:int, pos:int, cfg:int) -> int =
  pos < 0 ? 0 : (
    let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, pos) + buf_set_u64(cfg, 16, slen) + buf_set_u64(cfg, 24, 34) in
    let e = iterate(lsp_find_ch_step, slen, slen, cfg) + (_u & 0) in
    e > pos ? (e - pos) : 0
  );

/// Decimal digit count for non-negative integer v.
effect(mmap) fn lsp_dec_len(v:int, sc:int) -> int =
  lsp_wr_dec(sc, 0, v, sc + 64);

/// Convert gs_surface_lower --json payload into LSP publishDiagnostics JSON-RPC frame.
effect(mmap, write) fn lsp_emit_diag_from_lower_json(src:int, slen:int, mem:int) -> int =
  let cfg = mem + 256 in
  let p_code = mem + 1024 in
  let p_line = mem + 1040 in
  let p_col = mem + 1096 in
  let p_file = mem + 1056 in
  let p_err = mem + 1072 in
  let p_msg = mem + 1112 in
  let _k0 = lsp_sb(p_code,0,34)+lsp_sb(p_code,1,99)+lsp_sb(p_code,2,111)+lsp_sb(p_code,3,100)+lsp_sb(p_code,4,101)+lsp_sb(p_code,5,34)+lsp_sb(p_code,6,58) in
  let _k1 = lsp_sb(p_line,0,34)+lsp_sb(p_line,1,108)+lsp_sb(p_line,2,105)+lsp_sb(p_line,3,110)+lsp_sb(p_line,4,101)+lsp_sb(p_line,5,34)+lsp_sb(p_line,6,58) in
  let _k1c = lsp_sb(p_col,0,34)+lsp_sb(p_col,1,99)+lsp_sb(p_col,2,111)+lsp_sb(p_col,3,108)+lsp_sb(p_col,4,34)+lsp_sb(p_col,5,58) in
  let _k2 = lsp_sb(p_file,0,34)+lsp_sb(p_file,1,102)+lsp_sb(p_file,2,105)+lsp_sb(p_file,3,108)+lsp_sb(p_file,4,101)+lsp_sb(p_file,5,34)+lsp_sb(p_file,6,58)+lsp_sb(p_file,7,34) in
  let _k3 = lsp_sb(p_err,0,34)+lsp_sb(p_err,1,101)+lsp_sb(p_err,2,114)+lsp_sb(p_err,3,114)+lsp_sb(p_err,4,111)+lsp_sb(p_err,5,114)+lsp_sb(p_err,6,34)+lsp_sb(p_err,7,58)+lsp_sb(p_err,8,34) in
  let _k4 = lsp_sb(p_msg,0,34)+lsp_sb(p_msg,1,109)+lsp_sb(p_msg,2,101)+lsp_sb(p_msg,3,115)+lsp_sb(p_msg,4,115)+lsp_sb(p_msg,5,97)+lsp_sb(p_msg,6,103)+lsp_sb(p_msg,7,101)+lsp_sb(p_msg,8,34)+lsp_sb(p_msg,9,58)+lsp_sb(p_msg,10,34) in
  let kc = lsp_find_key(src, slen, p_code, 7, cfg) in
  let kl = lsp_find_key(src, slen, p_line, 7, cfg) in
  let kcol = lsp_find_key(src, slen, p_col, 6, cfg) in
  let kf = lsp_find_key(src, slen, p_file, 8, cfg) in
  let km = lsp_find_key(src, slen, p_msg, 11, cfg) in
  let ke = km >= 0 ? km : lsp_find_key(src, slen, p_err, 9, cfg) in
  let code = lsp_parse_u_after(src, slen, kc, 0, cfg) in
  let line1 = lsp_parse_u_after(src, slen, kl, 1, cfg) in
  let line0 = line1 > 0 ? line1 - 1 : 0 in
  let col1 = lsp_parse_u_after(src, slen, kcol, code == 0 ? 0 : 1, cfg) in
  let col0 = col1 > 0 ? col1 - 1 : 0 in
  let flen = lsp_str_len_q(src, slen, kf, cfg) in
  let elen = lsp_str_len_q(src, slen, ke, cfg) in
  let _keep = ((_k0 + _k1 + _k1c + _k2 + _k3 + _k4) & 0) +
    buf_set_u64(mem, 1216, src + kf) + buf_set_u64(mem, 1224, flen) +
    buf_set_u64(mem, 1232, code) + buf_set_u64(mem, 1240, line0) +
    buf_set_u64(mem, 1248, col0) + buf_set_u64(mem, 1256, src + ke) +
    buf_set_u64(mem, 1264, elen) + buf_set_u64(mem, 1272, 1) in
  lsp_emit_diag_frame(mem) + (_keep & 0);

/// Read from stdin until EOF or buffer full (handles multi-write pipes).
effect(mmap, read) fn lsp_read_all_step(off:int, i:int, buf:int) -> int =
  off >= 16384 ? off : (
    let r = sys_read(0, buf + off, 16384 - off) in
    r <= 0 ? off : off + r
  );

effect(mmap, read, write, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(32768) in
  let argc = cli_argc() in
  let is_st = argc >= 2 ? lsp_eq_st(cli_argv_ptr(1)) : 0 in
  let is_dg = argc >= 2 ? lsp_eq_diag(cli_argv_ptr(1)) : 0 in
  is_dg == 1 ? (
    let inb = mem + 4096 in
    let n = iterate(lsp_read_all_step, 128, 0, inb) in
    let ok = n > 0 ? lsp_emit_diag_from_lower_json(inb, n, mem) : 0 in
    sys_exit(ok == 1 ? 0 : 1)
  ) : is_st == 1 ? (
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
             buf_set_u64(lcfg, 32, ps) + buf_set_u64(lcfg, 40, cfg) + buf_set_u64(lcfg, 48, sc) + buf_set_u64(lcfg, 56, mem) in
    let r = iterate(lsp_stdio_step, 64, 0, lcfg) in
    sys_exit((r + ui + us + ul) & 0)
  );
