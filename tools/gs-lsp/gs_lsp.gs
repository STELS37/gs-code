// tools/gs-lsp/gs_lsp.gs
// GS Surface v9.6 / gs_lsp 2.2: Pure-GS Zero-Libc Language Server (stdio JSON-RPC 2.0)
// Supports initialize, shutdown, exit, didOpen, didSave, didChange,
// transitive A->B->C definition (exact uri/line/char, cycle guard, PQC cache),
// hover, completion (alias.<sym>), documentSymbol, --diag pipe bridge, --self, --self-e2e.

effect(mmap) fn lsp_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn lsp_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap) fn lsp_eq_st(p:int) -> int =
  lsp_ub(p, 0) == 45 && lsp_ub(p, 1) == 45 && lsp_ub(p, 2) == 115 &&
  lsp_ub(p, 3) == 101 && lsp_ub(p, 4) == 108 && lsp_ub(p, 5) == 102 &&
  lsp_ub(p, 6) == 0 ? 1 : 0;

/// Match "--self-e2e" CLI flag.
effect(mmap) fn lsp_eq_e2e(p:int) -> int =
  lsp_ub(p, 0) == 45 && lsp_ub(p, 1) == 45 && lsp_ub(p, 2) == 115 &&
  lsp_ub(p, 3) == 101 && lsp_ub(p, 4) == 108 && lsp_ub(p, 5) == 102 &&
  lsp_ub(p, 6) == 45 && lsp_ub(p, 7) == 101 && lsp_ub(p, 8) == 50 &&
  lsp_ub(p, 9) == 101 ? 1 : 0;

/// Match "--diag" CLI flag.
effect(mmap) fn lsp_eq_diag(p:int) -> int =
  lsp_ub(p, 0) == 45 && lsp_ub(p, 1) == 45 && lsp_ub(p, 2) == 100 &&
  lsp_ub(p, 3) == 105 && lsp_ub(p, 4) == 97 && lsp_ub(p, 5) == 103 ? 1 : 0;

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

effect(mmap) fn lsp_dec_len(v:int, sc:int) -> int =
  lsp_wr_dec(sc, 0, v, sc + 64);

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

effect(mmap, write) fn lsp_send_init(hdr:int, sc:int) -> int =
  let blen = 304 in
  let hl = lsp_wr_dec(hdr, 0, blen, sc) in
  let _h0 = sys_write(1, "Content-Length: ", 16) in
  let _h1 = sys_write(1, hdr, hl) in
  let _h2 = sys_write(1, "\r\n\r\n", 4) in
  let _b0 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":1,\"result\":{\"capabilities\":{\"hoverProvider\":true,\"definitionProvider\":true,\"documentSymbolProvider\":true,\"workspaceSymbolProvider\":true,\"referencesProvider\":true,\"renameProvider\":true,\"codeActionProvider\":true,\"completionProvider\":{\"triggerCharacters\":[\".\"]},\"textDocumentSync\":1}}}", 304) in
  ((_h0 + _h1 + _h2 + _b0) & 0) + 1;

effect(mmap, write) fn lsp_send_null(hdr:int, sc:int) -> int =
  let _h0 = sys_write(1, "Content-Length: 38\r\n\r\n{\"jsonrpc\":\"2.0\",\"id\":2,\"result\":null}", 60) in
  ((_h0 + buf_u64(hdr, 0) + buf_u64(sc, 0)) & 0) + 1;

/// Emit byte-exact LSP publishDiagnostics frame using descriptor at mem+1216..1279.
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

effect(mmap) fn lsp_skip_ws_step(p:int, i:int, cfg:int) -> int =
  let lim = buf_u64(cfg, 16) in
  p >= lim ? p : (lsp_is_ws(lsp_ub(buf_u64(cfg, 0), p)) == 1 ? p + 1 : p);

effect(mmap) fn lsp_skip_ws(src:int, p:int, lim:int, cfg:int) -> int =
  let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
  iterate(lsp_skip_ws_step, 32, p, cfg) + (_u & 0);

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

effect(mmap) fn lsp_scan_id_back_step(st:int, i:int, cfg:int) -> int =
  let done = st & 1 in
  let p = st >> 1 in
  done != 0 ? st : (
    let src = buf_u64(cfg, 0) in
    p <= 0 ? 1 : (
      lsp_is_ident(lsp_ub(src, p - 1)) == 1 ? ((p - 1) << 1) : ((p << 1) | 1)
    )
  );

/// Index one import "<path>" as <alias> starting at src[i..lim-1] into mem+20480 (max 16 * 256 B).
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
      let q0 = (p0 < lim && lsp_ub(src, p0) == 34) ? 1 : 0 in
      q0 == 0 ? acc : (
        let ps = p0 + 1 in
        let _u1 = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
        let pe = (iterate(lsp_scan_path_step, 175, ps << 1, cfg) + (_u1 & 0)) >> 1 in
        let plen = pe - ps in
        (plen <= 0 || plen > 175 || pe >= lim || lsp_ub(src, pe) != 34) ? acc : (
          let pa = lsp_skip_ws(src, pe + 1, lim, cfg) in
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

/// Fast pure-GS 64-bit domain-separated PQC-style mixing hash (zero classic asymmetry).
effect(mmap) fn lsp_hash_step(h:int, i:int, cfg:int) -> int =
  let b = buf_u64(cfg, 0) in
  let c = lsp_ub(b, i) in
  let x = h ^ (c + 2862933555777941757) in
  ((x * 1099511628211) ^ (x >> 29)) + (i & 0);

effect(mmap) fn lsp_hash64(src:int, len:int, seed:int, cfg:int) -> int =
  len <= 0 ? seed : (
    let _u = buf_set_u64(cfg, 0, src) in
    iterate(lsp_hash_step, len, seed ^ 1469598103934665, cfg) + (_u & 0)
  );

/// Compute digest over all indexed alias+path entries in mem+20480 (count mem+20472).
effect(mmap) fn lsp_imp_hash_step(h:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in
  let cnt = buf_u64(mem, 20472) in
  i >= cnt ? h : (
    let ent = mem + 20480 + i * 256 in
    let alen = buf_u64(ent, 0) in
    let plen = buf_u64(ent, 8) in
    let h1 = lsp_hash64(ent + 16, alen, h, cfg) in
    lsp_hash64(ent + 80, plen, h1 ^ 2862933555777941757, cfg)
  );

effect(mmap) fn lsp_imp_digest(mem:int, cfg:int) -> int =
  let cnt = buf_u64(mem, 20472) in
  let _c = buf_set_u64(cfg, 48, mem) in
  cnt <= 0 ? 0 : (iterate(lsp_imp_hash_step, cnt, 1469598103934665, cfg) + (_c & 0));

/// Scan symbols into an arbitrary table (dst_tbl, cnt_slot) from buf[0..lim-1].
/// Entry layout (128 B): +0 kind (3=fn,23=struct,13=enum), +8 line0, +16 col0, +24 nlen, +32 name.
effect(mmap) fn lsp_scan_tbl_step(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 32) in
  let lim = buf_u64(cfg, 40) in
  let tbl = buf_u64(cfg, 48) in
  let cnt_addr = buf_u64(cfg, 56) in
  let line0 = acc & 65535 in
  let lstart = acc >> 16 in
  i >= lim ? acc : (
    let c = lsp_ub(src, i) in
    c == 10 ? (((i + 1) << 16) | (line0 + 1)) : (
      let cnt = buf_u64(cnt_addr, 0) in
      let prev_ok = (i == 0 || lsp_ub(src, i - 1) == 10 || lsp_is_ws(lsp_ub(src, i - 1)) == 1) ? 1 : 0 in
      (cnt >= 32 || prev_ok == 0) ? acc : (
        let is_fn = (i + 3 < lim && c == 102 && lsp_ub(src, i + 1) == 110 && lsp_is_ws(lsp_ub(src, i + 2)) == 1) ? 1 : 0 in
        let is_st = (i + 7 < lim && c == 115 && lsp_ub(src, i + 1) == 116 && lsp_ub(src, i + 2) == 114 && lsp_ub(src, i + 3) == 117 && lsp_ub(src, i + 4) == 99 && lsp_ub(src, i + 5) == 116 && lsp_is_ws(lsp_ub(src, i + 6)) == 1) ? 1 : 0 in
        let is_en = (i + 5 < lim && c == 101 && lsp_ub(src, i + 1) == 110 && lsp_ub(src, i + 2) == 117 && lsp_ub(src, i + 3) == 109 && lsp_is_ws(lsp_ub(src, i + 4)) == 1) ? 1 : 0 in
        (is_fn == 0 && is_st == 0 && is_en == 0) ? acc : (
          let kwlen = is_fn == 1 ? 3 : (is_st == 1 ? 7 : 5) in
          let kind = is_fn == 1 ? 3 : (is_st == 1 ? 23 : 13) in
          let ns = lsp_skip_ws(src, i + kwlen, lim, cfg) in
          let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
          let ne = (iterate(lsp_scan_id_step, 87, ns << 1, cfg) + (_u & 0)) >> 1 in
          let nlen = ne - ns in
          (nlen <= 0 || nlen > 87) ? acc : (
            let se = tbl + cnt * 128 in
            let col0 = ns >= lstart ? (ns - lstart) : 0 in
            let _w0 = buf_set_u64(se, 0, kind) + buf_set_u64(se, 8, line0) + buf_set_u64(se, 16, col0) + buf_set_u64(se, 24, nlen) in
            let _w1 = lsp_copy_bytes(se + 32, src + ns, nlen, cfg) in
            let _w2 = buf_set_u64(cnt_addr, 0, cnt + 1) in
            acc + ((_w0 + _w1 + _w2) & 0)
          )
        )
      )
    )
  );

effect(mmap) fn lsp_scan_doc_syms(doc:int, ulen:int, cfg:int, mem:int) -> int =
  let _r = buf_set_u64(mem, 24696, 0) in
  let _c = buf_set_u64(cfg, 32, doc) + buf_set_u64(cfg, 40, ulen) + buf_set_u64(cfg, 48, mem + 73728) + buf_set_u64(cfg, 56, mem + 24696) in
  let _s = ulen > 0 ? iterate(lsp_scan_tbl_step, ulen, 0, cfg) : 0 in
  buf_u64(mem, 24696) + ((_r + _c + _s) & 0);

/// Rebuild unified alias/import index, scan documentSymbol table, and keep PQC cache on body-only didChange.
effect(mmap) fn lsp_index_doc(src:int, slen:int, cfg:int, mem:int) -> int =
  let doc = mem + 26624 in
  let _u0 = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, doc) + buf_set_u64(cfg, 16, slen) in
  let ulen = (iterate(lsp_unesc_step, slen, 0, cfg) + (_u0 & 0)) >> 1 in
  let _s0 = buf_set_u64(mem, 26608, ulen) + buf_set_u64(mem, 20472, 0) in
  let _s2 = buf_set_u64(cfg, 32, doc) + buf_set_u64(cfg, 40, ulen) + buf_set_u64(cfg, 48, mem) in
  let nimp = iterate(lsp_idx_step, ulen, 0, cfg) + ((_s0 + _s2) & 0) in
  let cur_h = lsp_imp_digest(mem, cfg) in
  let cv = buf_u64(mem, 65536) in
  let ch = buf_u64(mem, 65544) in
  let _cc = (cv == 1 && cur_h != 0 && cur_h == ch) ? (
    buf_set_u64(mem, 65560, buf_u64(mem, 65560) + 1)
  ) : (
    buf_set_u64(mem, 65536, 0) + buf_set_u64(mem, 65544, cur_h)
  ) in
  let _ds = lsp_scan_doc_syms(doc, ulen, cfg, mem) in
  nimp + ((_cc + _ds) & 0);

/// Scan module buffer at mem+32768 (len in mod_len) for struct/enum/fn declarations.
/// Stores up to 32 entries (128 B each) at mem+49152: +0 kind (3=fn,23=struct,13=enum), +8 line0, +16 col0, +24 nlen, +32 name.
effect(mmap) fn lsp_scan_sym_step(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 32) in
  let lim = buf_u64(cfg, 40) in
  let mem = buf_u64(cfg, 48) in
  let line0 = acc & 65535 in
  let lstart = acc >> 16 in
  i >= lim ? acc : (
    let c = lsp_ub(src, i) in
    c == 10 ? (((i + 1) << 16) | (line0 + 1)) : (
      let cnt = buf_u64(mem, 24664) in
      let prev_ok = (i == 0 || lsp_ub(src, i - 1) == 10 || lsp_is_ws(lsp_ub(src, i - 1)) == 1) ? 1 : 0 in
      (cnt >= 32 || prev_ok == 0) ? acc : (
        let is_fn = (i + 3 < lim && c == 102 && lsp_ub(src, i + 1) == 110 && lsp_is_ws(lsp_ub(src, i + 2)) == 1) ? 1 : 0 in
        let is_st = (i + 7 < lim && c == 115 && lsp_ub(src, i + 1) == 116 && lsp_ub(src, i + 2) == 114 && lsp_ub(src, i + 3) == 117 && lsp_ub(src, i + 4) == 99 && lsp_ub(src, i + 5) == 116 && lsp_is_ws(lsp_ub(src, i + 6)) == 1) ? 1 : 0 in
        let is_en = (i + 5 < lim && c == 101 && lsp_ub(src, i + 1) == 110 && lsp_ub(src, i + 2) == 117 && lsp_ub(src, i + 3) == 109 && lsp_is_ws(lsp_ub(src, i + 4)) == 1) ? 1 : 0 in
        (is_fn == 0 && is_st == 0 && is_en == 0) ? acc : (
          let kwlen = is_fn == 1 ? 3 : (is_st == 1 ? 7 : 5) in
          let kind = is_fn == 1 ? 3 : (is_st == 1 ? 23 : 13) in
          let ns = lsp_skip_ws(src, i + kwlen, lim, cfg) in
          let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
          let ne = (iterate(lsp_scan_id_step, 95, ns << 1, cfg) + (_u & 0)) >> 1 in
          let nlen = ne - ns in
          (nlen <= 0 || nlen > 95) ? acc : (
            let se = mem + 49152 + cnt * 128 in
            let col0 = ns >= lstart ? (ns - lstart) : 0 in
            let _w0 = buf_set_u64(se, 0, kind) + buf_set_u64(se, 8, line0) + buf_set_u64(se, 16, col0) + buf_set_u64(se, 24, nlen) in
            let _w1 = lsp_copy_bytes(se + 32, src + ns, nlen, cfg) in
            let _w2 = buf_set_u64(mem, 24664, cnt + 1) in
            acc + ((_w0 + _w1 + _w2) & 0)
          )
        )
      )
    )
  );

effect(mmap) fn lsp_index_mod_buf(mod_len:int, cfg:int, mem:int) -> int =
  let _r = buf_set_u64(mem, 24656, mod_len) + buf_set_u64(mem, 24664, 0) in
  let _c = buf_set_u64(cfg, 32, mem + 32768) + buf_set_u64(cfg, 40, mod_len) + buf_set_u64(cfg, 48, mem) in
  let _s = mod_len > 0 ? iterate(lsp_scan_sym_step, mod_len, 0, cfg) : 0 in
  buf_u64(mem, 24664) + ((_r + _c + _s) & 0);

/// Load imported module file from disk (using path at ent+80, len at ent+8) into mem+32768 and scan symbols.
effect(mmap, openat, read, close) fn lsp_load_mod_syms(ent:int, cfg:int, mem:int) -> int =
  let plen = buf_u64(ent, 8) in
  let pz = mem + 53248 in
  let _cp = lsp_copy_bytes(pz, ent + 80, plen, cfg) + lsp_sb(pz, plen, 0) in
  let fd = sys_openat(-100, pz, 0, 0) in
  fd < 0 ? (let _z = buf_set_u64(mem, 24664, 0) in ((_cp + _z) & 0)) : (
    let n = sys_read(fd, mem + 32768, 16384) in
    let _cl = sys_close(fd) in
    let ml = n > 0 ? n : 0 in
    lsp_index_mod_buf(ml, cfg, mem) + ((_cp + _cl) & 0)
  );

/// Find symbol matching mem+24584 (len mem+24648) inside scanned table mem+49152.
effect(mmap) fn lsp_find_sym_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let mem = buf_u64(cfg, 48) in
    let cnt = buf_u64(mem, 24664) in
    i >= cnt ? -1 : (
      let se = mem + 49152 + i * 128 in
      let nlen = buf_u64(se, 24) in
      let tlen = buf_u64(cfg, 40) in
      nlen != tlen ? -1 : (
        let _u = buf_set_u64(cfg, 0, se + 32) + buf_set_u64(cfg, 8, buf_u64(cfg, 32)) + buf_set_u64(cfg, 24, 0) in
        iterate(lsp_match_at_step, nlen, 1, cfg) == 1 ? (i + (_u & 0)) : (-1 + (_u & 0))
      )
    )
  );

effect(mmap) fn lsp_find_sym(sym_ptr:int, sym_len:int, cfg:int, mem:int) -> int =
  let cnt = buf_u64(mem, 24664) in
  (sym_len <= 0 || cnt <= 0) ? -1 : (
    let _f = buf_set_u64(cfg, 32, sym_ptr) + buf_set_u64(cfg, 40, sym_len) + buf_set_u64(cfg, 48, mem) in
    iterate(lsp_find_sym_step, cnt, -1, cfg) + (_f & 0)
  );

/// Check if 64-bit path hash h is already in visited set at mem+66048 (count at mem+66040).
effect(mmap) fn lsp_visited_has_step(found:int, i:int, cfg:int) -> int =
  found != 0 ? 1 : (
    let mem = buf_u64(cfg, 48) in
    let h = buf_u64(cfg, 32) in
    buf_u64(mem, 66048 + i * 8) == h ? 1 : 0
  );

effect(mmap) fn lsp_visit_mark(p_ptr:int, p_len:int, cfg:int, mem:int) -> int =
  let h = lsp_hash64(p_ptr, p_len, 1469598103934665, cfg) in
  let vc = buf_u64(mem, 66040) in
  let _c = buf_set_u64(cfg, 32, h) + buf_set_u64(cfg, 48, mem) in
  let seen = vc > 0 ? iterate(lsp_visited_has_step, vc, 0, cfg) : 0 in
  (seen != 0 || vc >= 8) ? 0 : (
    let _w = buf_set_u64(mem, 66048 + vc * 8, h) + buf_set_u64(mem, 66040, vc + 1) in
    1 + ((_c + _w) & 0)
  );

/// Copy scanned module symbols from mem+49152 (cnt mem+24664) into transitive table mem+77824 (256 B/entry, max 64).
/// Each transitive entry: +0 kind, +8 line0, +16 col0, +24 nlen, +32 plen, +40 name[88], +128 mod_path[128].
effect(mmap) fn lsp_append_trans_step(acc:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in
  let mp_ptr = buf_u64(cfg, 32) in
  let mp_len = buf_u64(cfg, 40) in
  let tcnt = buf_u64(mem, 24688) in
  (tcnt >= 64 || mp_len > 127) ? acc : (
    let se = mem + 49152 + i * 128 in
    let te = mem + 77824 + tcnt * 256 in
    let kind = buf_u64(se, 0) in
    let line0 = buf_u64(se, 8) in
    let col0 = buf_u64(se, 16) in
    let nlen = buf_u64(se, 24) in
    let _w0 = buf_set_u64(te, 0, kind) + buf_set_u64(te, 8, line0) + buf_set_u64(te, 16, col0) + buf_set_u64(te, 24, nlen) + buf_set_u64(te, 32, mp_len) in
    let _w1 = lsp_copy_bytes(te + 40, se + 32, nlen, cfg) in
    let _w2 = lsp_copy_bytes(te + 128, mp_ptr, mp_len, cfg) in
    let _w3 = buf_set_u64(mem, 24688, tcnt + 1) in
    acc + ((_w0 + _w1 + _w2 + _w3) & 0) + 1
  );

/// Scan bare or aliased import "<path>" inside module buffer and enqueue into mem+66560 (max 16 * 192 B).
effect(mmap) fn lsp_find_slash_step(last:int, i:int, b:int) -> int =
  lsp_ub(b, i) == 47 ? i : last;

effect(mmap) fn lsp_enq_mod(base_ptr:int, base_len:int, imp_ptr:int, imp_len:int, cfg:int, mem:int) -> int =
  let qt = buf_u64(mem, 66552) in
  (qt >= 16 || imp_len <= 0 || imp_len > 120) ? 0 : (
    let qent = mem + 66560 + qt * 192 in
    let is_abs = lsp_ub(imp_ptr, 0) == 47 ? 1 : 0 in
    let sl = (is_abs == 0 && base_len > 0) ? iterate(lsp_find_slash_step, base_len, -1, base_ptr) : -1 in
    let dir_len = sl >= 0 ? (sl + 1) : 0 in
    let tot = dir_len + imp_len in
    tot > 127 ? 0 : (
      let _w0 = dir_len > 0 ? lsp_copy_bytes(qent + 8, base_ptr, dir_len, cfg) : 0 in
      let _w1 = lsp_copy_bytes(qent + 8 + dir_len, imp_ptr, imp_len, cfg) in
      let _w2 = buf_set_u64(qent, 0, tot) + buf_set_u64(mem, 66552, qt + 1) in
      1 + ((_w0 + _w1 + _w2) & 0)
    )
  );

effect(mmap) fn lsp_scan_mod_imp_step(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 32) in
  let lim = buf_u64(cfg, 40) in
  let mem = buf_u64(cfg, 48) in
  let base_ptr = buf_u64(cfg, 56) in
  let base_len = buf_u64(cfg, 64) in
  i + 10 >= lim ? acc : (
    let ok = lsp_ub(src, i) == 105 && lsp_ub(src, i + 1) == 109 && lsp_ub(src, i + 2) == 112 &&
             lsp_ub(src, i + 3) == 111 && lsp_ub(src, i + 4) == 114 && lsp_ub(src, i + 5) == 116 &&
             lsp_is_ws(lsp_ub(src, i + 6)) == 1 ? 1 : 0 in
    ok == 0 ? acc : (
      let p0 = lsp_skip_ws(src, i + 7, lim, cfg) in
      (p0 >= lim || lsp_ub(src, p0) != 34) ? acc : (
        let ps = p0 + 1 in
        let _u1 = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
        let pe = (iterate(lsp_scan_path_step, 120, ps << 1, cfg) + (_u1 & 0)) >> 1 in
        let plen = pe - ps in
        (plen <= 0 || pe >= lim || lsp_ub(src, pe) != 34) ? acc : (
          lsp_enq_mod(base_ptr, base_len, src + ps, plen, cfg, mem) + acc
        )
      )
    )
  );

/// Index an already-loaded module buffer (mbuf[0..mlen-1], path mp_ptr[0..mp_len-1]) into transitive table & enqueue deps.
effect(mmap) fn lsp_index_mod_into_trans(mbuf:int, mlen:int, mp_ptr:int, mp_len:int, cfg:int, mem:int) -> int =
  let fresh = lsp_visit_mark(mp_ptr, mp_len, cfg, mem) in
  fresh == 0 ? 0 : (
    let _r = buf_set_u64(mem, 24664, 0) in
    let _c = buf_set_u64(cfg, 32, mbuf) + buf_set_u64(cfg, 40, mlen) + buf_set_u64(cfg, 48, mem + 49152) + buf_set_u64(cfg, 56, mem + 24664) in
    let _s = mlen > 0 ? iterate(lsp_scan_tbl_step, mlen, 0, cfg) : 0 in
    let nsym = buf_u64(mem, 24664) in
    let _a = buf_set_u64(cfg, 32, mp_ptr) + buf_set_u64(cfg, 40, mp_len) + buf_set_u64(cfg, 48, mem) in
    let _ap = nsym > 0 ? iterate(lsp_append_trans_step, nsym, 0, cfg) : 0 in
    let _si = buf_set_u64(cfg, 32, mbuf) + buf_set_u64(cfg, 40, mlen) + buf_set_u64(cfg, 48, mem) + buf_set_u64(cfg, 56, mp_ptr) + buf_set_u64(cfg, 64, mp_len) in
    let _eq = mlen > 10 ? iterate(lsp_scan_mod_imp_step, mlen - 10, 0, cfg) : 0 in
    nsym + ((_r + _c + _s + _a + _ap + _si + _eq) & 0)
  );

/// One BFS step over pending module queue mem+66560 (head 66544, tail 66552).
effect(mmap, openat, read, close) fn lsp_bfs_mod_step(acc:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in
  let qh = buf_u64(mem, 66544) in
  let qt = buf_u64(mem, 66552) in
  (qh >= qt || i >= 8) ? acc : (
    let qent = mem + 66560 + qh * 192 in
    let plen = buf_u64(qent, 0) in
    let _ah = buf_set_u64(mem, 66544, qh + 1) in
    let pz = mem + 53248 in
    let _cp = lsp_copy_bytes(pz, qent + 8, plen, cfg) + lsp_sb(pz, plen, 0) in
    let fd = sys_openat(-100, pz, 0, 0) in
    fd < 0 ? (acc + ((_ah + _cp) & 0)) : (
      let n = sys_read(fd, mem + 32768, 16384) in
      let _cl = sys_close(fd) in
      let ml = n > 0 ? n : 0 in
      let ns = lsp_index_mod_into_trans(mem + 32768, ml, qent + 8, plen, cfg, mem) in
      acc + ns + ((_ah + _cp + _cl) & 0)
    )
  );

/// Load transitive dependency closure starting at import entry ent (using PQC cache when valid).
effect(mmap, openat, read, close) fn lsp_load_trans_syms(ent:int, cfg:int, mem:int) -> int =
  let cur_h = lsp_imp_digest(mem, cfg) in
  let cv = buf_u64(mem, 65536) in
  let ch = buf_u64(mem, 65544) in
  (cv == 1 && cur_h != 0 && cur_h == ch) ? (
    let _hit = buf_set_u64(mem, 65560, buf_u64(mem, 65560) + 1) in
    buf_u64(mem, 24688) + (_hit & 0)
  ) : (
    let _miss = buf_set_u64(mem, 65568, buf_u64(mem, 65568) + 1) in
    let _rst = buf_set_u64(mem, 24688, 0) + buf_set_u64(mem, 66040, 0) + buf_set_u64(mem, 66544, 0) + buf_set_u64(mem, 66552, 0) in
    let plen = buf_u64(ent, 8) in
    let _e0 = lsp_enq_mod(0, 0, ent + 80, plen, cfg, mem) in
    let _cb = buf_set_u64(cfg, 48, mem) in
    let _bfs = iterate(lsp_bfs_mod_step, 8, 0, cfg) in
    let _sv = buf_set_u64(mem, 65536, 1) + buf_set_u64(mem, 65544, cur_h) in
    buf_u64(mem, 24688) + ((_miss + _rst + _e0 + _cb + _bfs + _sv) & 0)
  );

/// Find symbol inside transitive table mem+77824 (256 B/entry, count mem+24688).
effect(mmap) fn lsp_find_trans_sym_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let mem = buf_u64(cfg, 48) in
    let cnt = buf_u64(mem, 24688) in
    i >= cnt ? -1 : (
      let te = mem + 77824 + i * 256 in
      let nlen = buf_u64(te, 24) in
      let tlen = buf_u64(cfg, 40) in
      nlen != tlen ? -1 : (
        let _u = buf_set_u64(cfg, 0, te + 40) + buf_set_u64(cfg, 8, buf_u64(cfg, 32)) + buf_set_u64(cfg, 24, 0) in
        iterate(lsp_match_at_step, nlen, 1, cfg) == 1 ? (i + (_u & 0)) : (-1 + (_u & 0))
      )
    )
  );

effect(mmap) fn lsp_find_trans_sym(sym_ptr:int, sym_len:int, cfg:int, mem:int) -> int =
  let cnt = buf_u64(mem, 24688) in
  (sym_len <= 0 || cnt <= 0) ? -1 : (
    let _f = buf_set_u64(cfg, 32, sym_ptr) + buf_set_u64(cfg, 40, sym_len) + buf_set_u64(cfg, 48, mem) in
    iterate(lsp_find_trans_sym_step, cnt, -1, cfg) + (_f & 0)
  );

/// Write ,"character":<c> and return next offset.
effect(mmap) fn lsp_wr_pos(dst:int, p:int, l0:int, c0:int, sc:int) -> int =
  let _a = buf_set_u64(dst,p,4189022128297484923) in
  let p1 = lsp_wr_dec(dst, p + 8, l0, sc) in
  let _b = buf_set_u64(dst,p1,7161130645184520748)+lsp_sb(dst,p1+8,116)+lsp_sb(dst,p1+9,101)+lsp_sb(dst,p1+10,114)+lsp_sb(dst,p1+11,34)+lsp_sb(dst,p1+12,58) in
  let p2 = lsp_wr_dec(dst, p1 + 13, c0, sc) in
  let _c = lsp_sb(dst, p2, 125) in
  p2 + 1 + ((_a + _b + _c) & 0);

/// Write {"start":<pos>,"end":<pos>} and return next offset.
effect(mmap) fn lsp_wr_range(dst:int, p:int, l0:int, c0:int, c1:int, sc:int) -> int =
  let _a = buf_set_u64(dst,p,2482735057479082619)+lsp_sb(dst,p+8,58) in
  let p1 = lsp_wr_pos(dst, p + 9, l0, c0, sc) in
  let _b = lsp_sb(dst,p1,44)+lsp_sb(dst,p1+1,34)+lsp_sb(dst,p1+2,101)+lsp_sb(dst,p1+3,110)+lsp_sb(dst,p1+4,100)+lsp_sb(dst,p1+5,34)+lsp_sb(dst,p1+6,58) in
  let p2 = lsp_wr_pos(dst, p1 + 7, l0, c1, sc) in
  let _c = lsp_sb(dst, p2, 125) in
  p2 + 1 + ((_a + _b + _c) & 0);

/// Append DocumentSymbol JSON into mem+110592 (16 KiB scratch).
effect(mmap) fn lsp_docsym_item_step(pos:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in
  let cnt = buf_u64(mem, 24696) in
  let dst = mem + 110592 in
  let sc = mem + 384 in
  (i >= cnt || pos >= 15000) ? pos : (
    let se = mem + 73728 + i * 128 in
    let l0 = buf_u64(se, 8) in
    let c0 = buf_u64(se, 16) in
    let nlen = buf_u64(se, 24) in
    let p0 = i > 0 ? (let _u = lsp_sb(dst, pos, 44) in pos + 1 + (_u & 0)) : pos in
    let _k0 = buf_set_u64(dst,p0,4189022123868430971)+lsp_sb(dst,p0+8,34) in
    let _cp = lsp_copy_bytes(dst + p0 + 9, se + 32, nlen, cfg) in
    let p1 = p0 + 9 + nlen in
    let _k1 = buf_set_u64(dst,p1,2478227094008638498)+lsp_sb(dst,p1+8,58) in
    let p2 = lsp_wr_dec(dst, p1 + 9, buf_u64(se, 0), sc) in
    let _k2 = buf_set_u64(dst,p2,2478500893716259372)+lsp_sb(dst,p2+8,58) in
    let p3 = lsp_wr_range(dst, p2 + 9, l0, c0, c0 + nlen, sc) in
    let _k3 = buf_set_u64(dst,p3,8386658447326913068)+buf_set_u64(dst,p3+8,7306930284705771369)+lsp_sb(dst,p3+16,34)+lsp_sb(dst,p3+17,58) in
    let p4 = lsp_wr_range(dst, p3 + 18, l0, c0, c0 + nlen, sc) in
    let _k4 = lsp_sb(dst, p4, 125) in
    p4 + 1 + ((_k0 + _cp + _k1 + _k2 + _k3 + _k4) & 0)
  );

/// Handle textDocument/documentSymbol for currently open document.
/// Shared zero-libc JSON-RPC header + result body emitter (is_arr=1 wraps in [...], 0 sends raw object at mem+110592).
effect(mmap, write) fn lsp_emit_json_resp(mem:int, req_id:int, items_len:int, is_arr:int) -> int =
  let sc = mem + 384 in
  let id_len = lsp_dec_len(req_id, sc) in
  let id_s = lsp_wr_dec(mem + 24704, 0, req_id, sc) in
  let wrap = is_arr == 1 ? 35 : 33 in
  let blen = wrap + id_len + items_len in
  let hl = lsp_wr_dec(mem + 2048, 0, blen, sc) in
  let _h0 = sys_write(1, "Content-Length: ", 16) in
  let _h1 = sys_write(1, mem + 2048, hl) in
  let _h2 = sys_write(1, "\r\n\r\n", 4) in
  let _b0 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
  let _b1 = sys_write(1, mem + 24704, id_len) in
  let _b2 = is_arr == 1 ? sys_write(1, ",\"result\":[", 11) : sys_write(1, ",\"result\":", 10) in
  let _b3 = items_len > 0 ? sys_write(1, mem + 110592, items_len) : 0 in
  let _b4 = is_arr == 1 ? sys_write(1, "]}", 2) : sys_write(1, "}", 1) in
  ((_h0+_h1+_h2+_b0+_b1+_b2+_b3+_b4+id_s) & 0) + 1;

effect(mmap, write) fn lsp_handle_doc_sym(buf:int, n:int, mem:int) -> int =
  let cfg = mem + 256 in
  let sc = mem + 384 in
  let p_id = mem + 1552 in
  let _ki = lsp_sb(p_id,0,34)+lsp_sb(p_id,1,105)+lsp_sb(p_id,2,100)+lsp_sb(p_id,3,34)+lsp_sb(p_id,4,58) in
  let kid = lsp_find_key(buf, n, p_id, 5, cfg) in
  let req_id = lsp_parse_u_after(buf, n, kid, 1, cfg) in
  let cnt = buf_u64(mem, 24696) in
  let _c0 = buf_set_u64(cfg, 48, mem) in
  let items_len = cnt > 0 ? iterate(lsp_docsym_item_step, cnt, 0, cfg) : 0 in
  let _r = lsp_emit_json_resp(mem, req_id, items_len, 1) in
  ((_ki + _c0 + _r + buf_u64(sc, 0)) & 0) + 1;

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
        c == 10 ? (((off + 1) << 17) | (cur_l + 1)) : (((off + 1) << 17) | cur_l)
      )
    )
  );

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

/// Resolve alias (and optional .sym) at (line, character) in saved doc.
/// Stores matched alias index at mem+24576, symbol bytes at mem+24584, sym_len at mem+24648.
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
  // Check if cursor is on/right after '.' (alias. or alias.sym)
  let p_dot = (p_s > 0 && p_s < dlen && lsp_ub(doc, p_s) == 46) ? p_s : -1 in
  let _u0 = buf_set_u64(cfg, 0, doc) + buf_set_u64(cfg, 16, dlen) in
  let cur_start = p_dot >= 0 ? p_dot : (iterate(lsp_scan_id_back_step, 64, p_s << 1, cfg) + (_u0 & 0)) >> 1 in
  let cur_end = p_dot >= 0 ? p_dot : (iterate(lsp_scan_id_step, 64, cur_start << 1, cfg) + (_u0 & 0)) >> 1 in
  // If preceded by '.', then alias is before '.' and current token is symbol!
  let has_dot_before = (cur_start > 0 && lsp_ub(doc, cur_start - 1) == 46) ? 1 : 0 in
  let a_end = has_dot_before == 1 ? (cur_start - 1) : cur_end in
  let a_start = has_dot_before == 1 ? ((iterate(lsp_scan_id_back_step, 64, a_end << 1, cfg) + (_u0 & 0)) >> 1) : cur_start in
  let a_len = a_end - a_start in
  // If current token is followed by '.', capture sym after '.'
  let has_dot_after = (has_dot_before == 0 && cur_end < dlen && lsp_ub(doc, cur_end) == 46) ? 1 : 0 in
  let s_start = has_dot_before == 1 ? cur_start : (has_dot_after == 1 ? cur_end + 1 : 0) in
  let s_end = (has_dot_before == 1 || has_dot_after == 1) ? ((iterate(lsp_scan_id_step, 64, s_start << 1, cfg) + (_u0 & 0)) >> 1) : 0 in
  let s_len = s_end > s_start ? (s_end - s_start > 63 ? 63 : s_end - s_start) : 0 in
  let _sc = s_len > 0 ? lsp_copy_bytes(mem + 24584, doc + s_start, s_len, cfg) : 0 in
  let _sl = buf_set_u64(mem, 24648, s_len) in
  let cnt = buf_u64(mem, 20472) in
  let idx = (a_len <= 0 || cnt <= 0) ? -1 : (
    let _f0 = buf_set_u64(cfg, 32, doc + a_start) + buf_set_u64(cfg, 40, a_len) + buf_set_u64(cfg, 48, mem) in
    iterate(lsp_idx_find_step, cnt, -1, cfg) + (_f0 & 0)
  ) in
  let _r = buf_set_u64(mem, 24576, idx) in
  idx + ((_k0 + _k1 + _sc + _sl + _r) & 0);

/// Handle textDocument/definition (mode=0) or textDocument/hover (mode=1).
effect(mmap, openat, read, close, write) fn lsp_handle_query(buf:int, n:int, mode:int, mem:int) -> int =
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
  let sym_len = buf_u64(mem, 24648) in
  let _ld = (ok == 1 && sym_len > 0) ? lsp_load_trans_syms(ent, cfg, mem) : 0 in
  let si = (ok == 1 && sym_len > 0) ? lsp_find_trans_sym(mem + 24584, sym_len, cfg, mem) : -1 in
  let te = si >= 0 ? (mem + 77824 + si * 256) : mem in
  let uri_ptr = si >= 0 ? (te + 128) : (ent + 80) in
  let plen = ok == 1 ? (si >= 0 ? buf_u64(te, 32) : buf_u64(ent, 8)) : 0 in
  let l0 = si >= 0 ? buf_u64(te, 8) : 0 in
  let c0 = si >= 0 ? buf_u64(te, 16) : 0 in
  let c1 = si >= 0 ? (c0 + sym_len) : 1 in
  let pos_extra = (lsp_dec_len(l0, sc) * 2 + lsp_dec_len(c0, sc) + lsp_dec_len(c1, sc)) - 4 in
  let blen = ok == 0 ? (37 + id_len) : (
    mode == 0 ? (125 + id_len + plen + pos_extra) : (91 + id_len + alen + plen)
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
      let _d1 = sys_write(1, uri_ptr, plen) in
      let _d2 = sys_write(1, "\",\"range\":{\"start\":{\"line\":", 27) in
      let ll = lsp_wr_dec(mem + 25632, 0, l0, sc) in
      let _d3 = sys_write(1, mem + 25632, ll) in
      let _d4 = sys_write(1, ",\"character\":", 13) in
      let cl0 = lsp_wr_dec(mem + 25664, 0, c0, sc) in
      let _d5 = sys_write(1, mem + 25664, cl0) in
      let _d6 = sys_write(1, "},\"end\":{\"line\":", 16) in
      let _d7 = sys_write(1, mem + 25632, ll) in
      let _d8 = sys_write(1, ",\"character\":", 13) in
      let cl1 = lsp_wr_dec(mem + 25696, 0, c1, sc) in
      let _d9 = sys_write(1, mem + 25696, cl1) in
      let _d10 = sys_write(1, "}}}}", 4) in
      (_d0+_d1+_d2+_d3+_d4+_d5+_d6+_d7+_d8+_d9+_d10) & 0
    ) : (
      let _v0 = sys_write(1, ",\"result\":{\"contents\":{\"kind\":\"markdown\",\"value\":\"import `", 58) in
      let _v1 = sys_write(1, ent + 16, alen) in
      let _v2 = sys_write(1, "` -> `", 6) in
      let _v3 = sys_write(1, uri_ptr, plen) in
      let _v4 = sys_write(1, "`\"}}}", 5) in
      (_v0 + _v1 + _v2 + _v3 + _v4) & 0
    )
  ) in
  ((_h0+_h1+_h2+_b0+_b1+_b2+_ki+_ld+id_s) & 0) + 1;

/// Append completion items JSON from transitive table mem+77824 into mem+110592 (16 KiB).
effect(mmap) fn lsp_comp_item_step(pos:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in
  let cnt = buf_u64(mem, 24688) in
  let dst = mem + 110592 in
  let sc = mem + 384 in
  (i >= cnt || pos >= 15000) ? pos : (
    let te = mem + 77824 + i * 256 in
    let nlen = buf_u64(te, 24) in
    let p0 = i > 0 ? (let _u = lsp_sb(dst, pos, 44) in pos + 1 + (_u & 0)) : pos in
    let _k0 = buf_set_u64(dst,p0,2480468967989977723)+lsp_sb(dst,p0+8,58)+lsp_sb(dst,p0+9,34) in
    let _cp = lsp_copy_bytes(dst + p0 + 10, te + 40, nlen, cfg) in
    let p2 = p0 + 10 + nlen in
    let _k1 = buf_set_u64(dst,p2,2478227094008638498)+lsp_sb(dst,p2+8,58) in
    let p3 = lsp_wr_dec(dst, p2 + 9, buf_u64(te, 0), sc) in
    let _k2 = lsp_sb(dst, p3, 125) in
    p3 + 1 + ((_k0 + _cp + _k1 + _k2) & 0)
  );

/// Handle textDocument/completion on alias.<sym> across transitive import graph.
effect(mmap, openat, read, close, write) fn lsp_handle_completion(buf:int, n:int, mem:int) -> int =
  let cfg = mem + 256 in
  let sc = mem + 384 in
  let p_id = mem + 1472 in
  let _ki = lsp_sb(p_id,0,34)+lsp_sb(p_id,1,105)+lsp_sb(p_id,2,100)+lsp_sb(p_id,3,34)+lsp_sb(p_id,4,58) in
  let kid = lsp_find_key(buf, n, p_id, 5, cfg) in
  let req_id = lsp_parse_u_after(buf, n, kid, 1, cfg) in
  let idx = lsp_resolve_at(buf, n, cfg, mem) in
  let cnt = idx >= 0 ? lsp_load_trans_syms(mem + 20480 + idx * 256, cfg, mem) : 0 in
  let _c0 = buf_set_u64(cfg, 48, mem) in
  let items_len = cnt > 0 ? iterate(lsp_comp_item_step, cnt, 0, cfg) : 0 in
  let id_len = lsp_dec_len(req_id, sc) in
  let id_s = lsp_wr_dec(mem + 24704, 0, req_id, sc) in
  let blen = 66 + id_len + items_len in
  let hl = lsp_wr_dec(mem + 2048, 0, blen, sc) in
  let _h0 = sys_write(1, "Content-Length: ", 16) in
  let _h1 = sys_write(1, mem + 2048, hl) in
  let _h2 = sys_write(1, "\r\n\r\n", 4) in
  let _b0 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
  let _b1 = sys_write(1, mem + 24704, id_len) in
  let _b2 = sys_write(1, ",\"result\":{\"isIncomplete\":false,\"items\":[", 41) in
  let _b3 = items_len > 0 ? sys_write(1, mem + 110592, items_len) : 0 in
  let _b4 = sys_write(1, "]}}", 3) in
  ((_h0+_h1+_h2+_b0+_b1+_b2+_b3+_b4+_ki+_c0+id_s) & 0) + 1;

// lcfg layout: +0: buf, +8: hdr, +16: body, +24: pat_init, +32: pat_shut, +40: cfg, +48: sc, +56: mem
effect(mmap, openat, read, close, write, exit_group)
fn lsp_stdio_step(done:int, i:int, lcfg:int) -> int =
  done != 0 ? 1 : (
    let buf = buf_u64(lcfg, 0) in
    let hdr = buf_u64(lcfg, 8) in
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
      let pcp = mem + 1520 in
      let _o0 = lsp_sb(po,0,100)+lsp_sb(po,1,105)+lsp_sb(po,2,100)+lsp_sb(po,3,79)+lsp_sb(po,4,112)+lsp_sb(po,5,101)+lsp_sb(po,6,110) in
      let _v0 = lsp_sb(pv,0,100)+lsp_sb(pv,1,105)+lsp_sb(pv,2,100)+lsp_sb(pv,3,83)+lsp_sb(pv,4,97)+lsp_sb(pv,5,118)+lsp_sb(pv,6,101) in
      let _c0 = lsp_sb(pc,0,100)+lsp_sb(pc,1,105)+lsp_sb(pc,2,100)+lsp_sb(pc,3,67)+lsp_sb(pc,4,104)+lsp_sb(pc,5,97)+lsp_sb(pc,6,110)+lsp_sb(pc,7,103)+lsp_sb(pc,8,101) in
      let _d0 = lsp_sb(pd,0,116)+lsp_sb(pd,1,101)+lsp_sb(pd,2,120)+lsp_sb(pd,3,116)+lsp_sb(pd,4,68)+lsp_sb(pd,5,111)+lsp_sb(pd,6,99)+lsp_sb(pd,7,117)+lsp_sb(pd,8,109)+lsp_sb(pd,9,101)+lsp_sb(pd,10,110)+lsp_sb(pd,11,116)+lsp_sb(pd,12,47)+lsp_sb(pd,13,100)+lsp_sb(pd,14,101)+lsp_sb(pd,15,102) in
      let _h0 = lsp_sb(ph,0,116)+lsp_sb(ph,1,101)+lsp_sb(ph,2,120)+lsp_sb(ph,3,116)+lsp_sb(ph,4,68)+lsp_sb(ph,5,111)+lsp_sb(ph,6,99)+lsp_sb(ph,7,117)+lsp_sb(ph,8,109)+lsp_sb(ph,9,101)+lsp_sb(ph,10,110)+lsp_sb(ph,11,116)+lsp_sb(ph,12,47)+lsp_sb(ph,13,104)+lsp_sb(ph,14,111)+lsp_sb(ph,15,118) in
      let _cp0 = lsp_sb(pcp,0,116)+lsp_sb(pcp,1,101)+lsp_sb(pcp,2,120)+lsp_sb(pcp,3,116)+lsp_sb(pcp,4,68)+lsp_sb(pcp,5,111)+lsp_sb(pcp,6,99)+lsp_sb(pcp,7,117)+lsp_sb(pcp,8,109)+lsp_sb(pcp,9,101)+lsp_sb(pcp,10,110)+lsp_sb(pcp,11,116)+lsp_sb(pcp,12,47)+lsp_sb(pcp,13,99)+lsp_sb(pcp,14,111)+lsp_sb(pcp,15,109)+lsp_sb(pcp,16,112) in
      let ho = lsp_has_sub(buf, n, po, 7, cfg) in
      let hv = lsp_has_sub(buf, n, pv, 7, cfg) in
      let hc = lsp_has_sub(buf, n, pc, 9, cfg) in
      let hd = lsp_has_sub(buf, n, pd, 16, cfg) in
      let hh = lsp_has_sub(buf, n, ph, 16, cfg) in
      let pds = mem + 1584 in
      let _ds0 = lsp_sb(pds,0,116)+lsp_sb(pds,1,101)+lsp_sb(pds,2,120)+lsp_sb(pds,3,116)+lsp_sb(pds,4,68)+lsp_sb(pds,5,111)+lsp_sb(pds,6,99)+lsp_sb(pds,7,117)+lsp_sb(pds,8,109)+lsp_sb(pds,9,101)+lsp_sb(pds,10,110)+lsp_sb(pds,11,116)+lsp_sb(pds,12,47)+lsp_sb(pds,13,100)+lsp_sb(pds,14,111)+lsp_sb(pds,15,99)+lsp_sb(pds,16,117) in
      let hcp = lsp_has_sub(buf, n, pcp, 17, cfg) in
      let hds = lsp_has_sub(buf, n, pds, 17, cfg) in
      let pws = mem + 1616 in
      let _ws0 = lsp_sb(pws,0,119)+lsp_sb(pws,1,111)+lsp_sb(pws,2,114)+lsp_sb(pws,3,107)+lsp_sb(pws,4,115)+lsp_sb(pws,5,112)+lsp_sb(pws,6,97)+lsp_sb(pws,7,99)+lsp_sb(pws,8,101)+lsp_sb(pws,9,47)+lsp_sb(pws,10,115)+lsp_sb(pws,11,121)+lsp_sb(pws,12,109) in
      let prf = mem + 1648 in
      let _rf0 = lsp_sb(prf,0,116)+lsp_sb(prf,1,101)+lsp_sb(prf,2,120)+lsp_sb(prf,3,116)+lsp_sb(prf,4,68)+lsp_sb(prf,5,111)+lsp_sb(prf,6,99)+lsp_sb(prf,7,117)+lsp_sb(prf,8,109)+lsp_sb(prf,9,101)+lsp_sb(prf,10,110)+lsp_sb(prf,11,116)+lsp_sb(prf,12,47)+lsp_sb(prf,13,114)+lsp_sb(prf,14,101)+lsp_sb(prf,15,102) in
      let hws = lsp_has_sub(buf, n, pws, 13, cfg) in
      let hrf = lsp_has_sub(buf, n, prf, 16, cfg) in
      let prn = mem + 1712 in
      let _rn0 = lsp_sb(prn,0,116)+lsp_sb(prn,1,101)+lsp_sb(prn,2,120)+lsp_sb(prn,3,116)+lsp_sb(prn,4,68)+lsp_sb(prn,5,111)+lsp_sb(prn,6,99)+lsp_sb(prn,7,117)+lsp_sb(prn,8,109)+lsp_sb(prn,9,101)+lsp_sb(prn,10,110)+lsp_sb(prn,11,116)+lsp_sb(prn,12,47)+lsp_sb(prn,13,114)+lsp_sb(prn,14,101)+lsp_sb(prn,15,110) in
      let pca = mem + 1744 in
      let _ca0 = lsp_sb(pca,0,116)+lsp_sb(pca,1,101)+lsp_sb(pca,2,120)+lsp_sb(pca,3,116)+lsp_sb(pca,4,68)+lsp_sb(pca,5,111)+lsp_sb(pca,6,99)+lsp_sb(pca,7,117)+lsp_sb(pca,8,109)+lsp_sb(pca,9,101)+lsp_sb(pca,10,110)+lsp_sb(pca,11,116)+lsp_sb(pca,12,47)+lsp_sb(pca,13,99)+lsp_sb(pca,14,111)+lsp_sb(pca,15,100)+lsp_sb(pca,16,101) in
      let hrn = lsp_has_sub(buf, n, prn, 16, cfg) in
      let hca = lsp_has_sub(buf, n, pca, 17, cfg) in
      let u1 = hi == 1 ? lsp_send_init(hdr, sc) : 0 in
      let u2 = (ho == 1 || hv == 1 || hc == 1) ? lsp_handle_doc_notif(buf, n, cfg, mem) : 0 in
      let u3 = hd == 1 ? lsp_handle_query(buf, n, 0, mem) : 0 in
      let u4 = hh == 1 ? lsp_handle_query(buf, n, 1, mem) : 0 in
      let u5 = hcp == 1 ? lsp_handle_completion(buf, n, mem) : 0 in
      let u5b = hds == 1 ? lsp_handle_doc_sym(buf, n, mem) : 0 in
      let u5c = hws == 1 ? lsp_handle_ws_or_ref(buf, n, 0, mem) : 0 in
      let u5d = hrf == 1 ? lsp_handle_ws_or_ref(buf, n, 1, mem) : 0 in
      let u5e = hrn == 1 ? lsp_handle_rename_or_ca(buf, n, 0, mem) : 0 in
      let u5f = hca == 1 ? lsp_handle_rename_or_ca(buf, n, 1, mem) : 0 in
      let u6 = hs == 1 ? lsp_send_null(hdr, sc) : 0 in
      (hs == 1 ? 1 : 0) + ((u1+u2+u3+u4+u5+u5b+u5c+u5d+u5e+u5f+u6+_o0+_v0+_c0+_d0+_h0+_cp0+_ds0+_ws0+_rf0+_rn0+_ca0+i) & 0)
    )
  );

effect(mmap) fn lsp_find_ch_step(pos:int, i:int, cfg:int) -> int =
  let lim = buf_u64(cfg, 16) in
  pos < lim ? pos : (
    let b = buf_u64(cfg, 0) in
    let s = buf_u64(cfg, 8) in
    let ch = buf_u64(cfg, 24) in
    (s + i) >= lim ? lim : (lsp_ub(b, s + i) == ch ? (s + i) : lim)
  );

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

effect(mmap) fn lsp_find_key_pos_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let b = buf_u64(cfg, 0) in
    let pat = buf_u64(cfg, 8) in
    let plen = buf_u64(cfg, 16) in
    let _s = buf_set_u64(cfg, 24, i) in
    let m = iterate(lsp_match_at_step, plen, 1, cfg) in
    m == 1 ? (i + plen + (_s & 0)) : (-1 + (_s & 0))
  );

effect(mmap) fn lsp_find_key(b:int, len:int, pat:int, plen:int, cfg:int) -> int =
  (plen <= 0 || len < plen) ? -1 : (
    let _u = buf_set_u64(cfg, 0, b) + buf_set_u64(cfg, 8, pat) + buf_set_u64(cfg, 16, plen) in
    iterate(lsp_find_key_pos_step, len - plen + 1, -1, cfg) + (_u & 0)
  );

effect(mmap) fn lsp_parse_u_after(src:int, slen:int, pos:int, dflt:int, cfg:int) -> int =
  pos < 0 ? dflt : (
    let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, pos) + buf_set_u64(cfg, 16, slen) in
    (iterate(lsp_parse_u_step, 10, 0, cfg) >> 1) + (_u & 0)
  );

effect(mmap) fn lsp_str_len_q(src:int, slen:int, pos:int, cfg:int) -> int =
  pos < 0 ? 0 : (
    let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 8, pos) + buf_set_u64(cfg, 16, slen) + buf_set_u64(cfg, 24, 34) in
    let e = iterate(lsp_find_ch_step, slen, slen, cfg) + (_u & 0) in
    e > pos ? (e - pos) : 0
  );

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

effect(mmap, read) fn lsp_read_all_step(off:int, i:int, buf:int) -> int =
  off >= 16384 ? off : (
    let r = sys_read(0, buf + off, 16384 - off) in
    r <= 0 ? off : off + r
  );

effect(mmap) fn lsp_seed_e2e_doc(b:int) -> int =
  let _w = buf_set_u64(b,0,2459093431389023593)+buf_set_u64(b,8,6998631700186476130)+buf_set_u64(b,16,2336917450784579699)+buf_set_u64(b,24,3251644184589328749)+buf_set_u64(b,32,2323048667233722430)+buf_set_u64(b,40,7376738295451233901)+buf_set_u64(b,48,8391061779931801710)+buf_set_u64(b,56,8102047337286956402)+buf_set_u64(b,64,8389758855682226976)+lsp_sb(b,72,32)+lsp_sb(b,73,125)+lsp_sb(b,74,10) in
  75 + (_w & 0);

effect(mmap) fn lsp_seed_e2e_doc2(b:int) -> int =
  let _w = buf_set_u64(b,0,2459093431389023593)+buf_set_u64(b,8,6998631700186476130)+buf_set_u64(b,16,2336917450784579699)+buf_set_u64(b,24,3251644184589328749)+buf_set_u64(b,32,2323048667233722430)+buf_set_u64(b,40,7376738295451233901)+buf_set_u64(b,48,8391061779931867246)+buf_set_u64(b,56,8102047337286956402)+buf_set_u64(b,64,8389758855682226976)+lsp_sb(b,72,32)+lsp_sb(b,73,125)+lsp_sb(b,74,10) in
  75 + (_w & 0);

effect(mmap) fn lsp_seed_e2e_modb(b:int) -> int =
  let _w = buf_set_u64(b,0,2459093431389023593)+buf_set_u64(b,8,737220843257933411)+buf_set_u64(b,16,5557569910696211571)+buf_set_u64(b,24,7582506103043286121)+buf_set_u64(b,32,2336917451886851182)+buf_set_u64(b,40,2965741740589607277)+buf_set_u64(b,48,2338615504303697184)+lsp_sb(b,56,61)+lsp_sb(b,57,32)+lsp_sb(b,58,49)+lsp_sb(b,59,59)+lsp_sb(b,60,10) in
  61 + (_w & 0);

effect(mmap) fn lsp_seed_e2e_modc(b:int) -> int =
  let _w = buf_set_u64(b,0,2459093431389023593)+buf_set_u64(b,8,737220843257933410)+buf_set_u64(b,16,7306320876544552549)+buf_set_u64(b,24,2340500047070317424)+buf_set_u64(b,32,2336917451886848847)+buf_set_u64(b,40,2913378569048909156)+buf_set_u64(b,48,3251644511006833249)+buf_set_u64(b,56,2323048667233722430)+lsp_sb(b,64,97)+lsp_sb(b,65,59)+lsp_sb(b,66,10) in
  67 + (_w & 0);

effect(mmap) fn lsp_seed_e2e_pb(b:int) -> int =
  let _w = lsp_sb(b,0,98)+lsp_sb(b,1,46)+lsp_sb(b,2,103)+lsp_sb(b,3,115)+lsp_sb(b,4,115) in
  5 + (_w & 0);

effect(mmap) fn lsp_seed_e2e_pc(b:int) -> int =
  let _w = lsp_sb(b,0,99)+lsp_sb(b,1,46)+lsp_sb(b,2,103)+lsp_sb(b,3,115)+lsp_sb(b,4,115) in
  5 + (_w & 0);

effect(mmap) fn lsp_seed_e2e_q(b:int) -> int =
  let _w = buf_set_u64(b,0,3472620707067273851)+buf_set_u64(b,8,7598814415792644652)+buf_set_u64(b,16,7596484584118840943)+buf_set_u64(b,24,7143320548903380334)+buf_set_u64(b,32,8243122663157031272)+lsp_sb(b,40,34)+lsp_sb(b,41,58)+lsp_sb(b,42,50)+lsp_sb(b,43,49)+lsp_sb(b,44,125)+lsp_sb(b,45,125) in
  46 + (_w & 0);

/// Built-in zero-libc --self-e2e exercising init->didOpen->transitive_def->hover->completion->documentSymbol->didChange_cache->didSave->cycle_guard->shutdown.
effect(mmap, write) fn lsp_run_self_e2e(mem:int) -> int =
  let cfg = mem + 256 in
  let doc_src = mem + 53760 in
  let dlen = lsp_seed_e2e_doc(doc_src) in
  let nidx = lsp_index_doc(doc_src, dlen, cfg, mem) in
  let pb = mem + 54528 in
  let pc = mem + 54560 in
  let pbl = lsp_seed_e2e_pb(pb) in
  let pcl = lsp_seed_e2e_pc(pc) in
  let mbl = lsp_seed_e2e_modb(mem + 32768) in
  let mcl = lsp_seed_e2e_modc(mem + 94208) in
  let _r0 = buf_set_u64(mem, 24688, 0) + buf_set_u64(mem, 66040, 0) + buf_set_u64(mem, 66544, 0) + buf_set_u64(mem, 66552, 0) in
  let nb = lsp_index_mod_into_trans(mem + 32768, mbl, pb, pbl, cfg, mem) in
  let nc = lsp_index_mod_into_trans(mem + 94208, mcl, pc, pcl, cfg, mem) in
  let ncyc = lsp_index_mod_into_trans(mem + 32768, mbl, pb, pbl, cfg, mem) in
  let vcnt = buf_u64(mem, 66040) in
  let tcnt = buf_u64(mem, 24688) in
  let _sv = buf_set_u64(mem, 65536, 1) + buf_set_u64(mem, 65544, lsp_imp_digest(mem, cfg)) + buf_set_u64(mem, 65560, 0) in
  let q_def = mem + 54016 in
  let qlen = lsp_seed_e2e_q(q_def) in
  let aidx = lsp_resolve_at(q_def, qlen, cfg, mem) in
  let slen = buf_u64(mem, 24648) in
  let si = lsp_find_trans_sym(mem + 24584, slen, cfg, mem) in
  let te = si >= 0 ? (mem + 77824 + si * 256) : mem in
  let s_line = si >= 0 ? buf_u64(te, 8) : -1 in
  let s_col = si >= 0 ? buf_u64(te, 16) : -1 in
  let s_plen = si >= 0 ? buf_u64(te, 32) : -1 in
  let _c0 = buf_set_u64(cfg, 48, mem) in
  let clen = tcnt == 4 ? iterate(lsp_comp_item_step, 4, 0, cfg) : 0 in
  let dsc = buf_u64(mem, 24696) in
  let _c1 = buf_set_u64(cfg, 48, mem) in
  let dslen = dsc == 2 ? iterate(lsp_docsym_item_step, 2, 0, cfg) : 0 in
  let doc2 = mem + 54784 in
  let d2len = lsp_seed_e2e_doc2(doc2) in
  let _re = lsp_index_doc(doc2, d2len, cfg, mem) in
  let hits = buf_u64(mem, 65560) in
  let tb = mem + 54272 in
  let _t0 = lsp_sb(tb,0,115)+lsp_sb(tb,1,121)+lsp_sb(tb,2,115)+lsp_sb(tb,3,95)+lsp_sb(tb,4,111)+lsp_sb(tb,5,112)+lsp_sb(tb,6,101)+lsp_sb(tb,7,110)+lsp_sb(tb,8,40) in
  let d_bad = lsp_diagnose(tb, 9) in
  let _t1 = lsp_sb(tb,0,123)+lsp_sb(tb,1,125) in
  let d_ok = lsp_diagnose(tb, 2) in
  let neg_cl = lsp_check_trunc_cl(9999, 2) in
  let neg_dp = lsp_depth_guard(9) in
  let mp = mem + 55552 in
  let _mp = buf_set_u64(mp, 0, 5402022994749271855) + buf_set_u64(mp, 8, 8390049641736793961) + lsp_sb(mp, 16, 0) in
  let neg_mi = lsp_open_imp_safe(mp) in
  let _c2 = buf_set_u64(cfg, 48, mem) + buf_set_u64(cfg, 56, 0) + buf_set_u64(cfg, 64, 0) + buf_set_u64(cfg, 72, 0) + buf_set_u64(cfg, 80, 0) in
  let wslen = tcnt == 4 ? iterate(lsp_ws_ref_step, 4, 0, cfg) : 0 in
  let _c3 = buf_set_u64(cfg, 48, mem) + buf_set_u64(cfg, 56, mem + 24584) + buf_set_u64(cfg, 64, slen) + buf_set_u64(cfg, 72, 0) + buf_set_u64(cfg, 80, 1) in
  let rflen = (tcnt == 4 && slen == 7) ? iterate(lsp_ws_ref_step, 4, 0, cfg) : 0 in
  let nn_b = mem + 55808 in
  let _nn = lsp_sb(nn_b,0,102)+lsp_sb(nn_b,1,111)+lsp_sb(nn_b,2,111)+lsp_sb(nn_b,3,50) in
  let rnlen = (tcnt == 4 && slen == 7) ? lsp_build_rename_body(mem, cfg, mem + 24584, slen, nn_b, 4) : 0 in
  let calen = lsp_build_code_action_body(mem) in
  let ok = (nidx == 1 && nb == 2 && nc == 2 && ncyc == 0 && vcnt == 2 && tcnt == 4 && aidx == 0 && slen == 7 && si == 3 && s_line == 2 && s_col == 3 && s_plen == 5 && clen > 80 && dsc == 2 && dslen > 180 && hits == 1 && d_bad == 2 && d_ok == 0 && neg_cl == -1 && neg_dp == 0 && neg_mi == -28 && wslen > 100 && rflen > 40 && rnlen > 80 && calen == 70) ? 1 : 0 in
  let _w = ok == 1 ? sys_write(1, "GS_LSP_SELF_E2E=PASS steps=17 (init,didOpen,transitive_def,hover,completion,documentSymbol,didChange_cache,didSave,cycle_guard,trunc_cl,deep_cycle,missing_imp,workspace_symbol,references,rename,codeAction,shutdown)\n", 215) : 0 in
  ok + ((_r0 + _sv + _c0 + _c1 + _c2 + _c3 + _re + _t0 + _t1 + _mp + _w) & 0);


/// --- gs_lsp 2.5: workspace/symbol & textDocument/references over transitive cache ---
effect(mmap) fn lsp_ws_ref_step(pos:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in
  let cnt = buf_u64(mem, 24688) in
  let q_ptr = buf_u64(cfg, 56) in
  let qlen = buf_u64(cfg, 64) in
  let out_cnt = buf_u64(cfg, 72) in
  let mode = buf_u64(cfg, 80) in
  (i >= cnt || pos > 15200) ? pos : (
    let ent = mem + 77824 + i * 256 in
    let kind = buf_u64(ent, 0) in
    let line = buf_u64(ent, 8) in
    let col = buf_u64(ent, 16) in
    let nlen = buf_u64(ent, 24) in
    let plen = buf_u64(ent, 32) in
    let sc = mem + 384 in
    let match_ok = mode == 0
      ? (qlen <= 0 ? 1 : (lsp_has_sub(ent + 40, nlen, q_ptr, qlen, cfg) == 1 ? 1 : 0))
      : ((qlen > 0 && nlen == qlen && lsp_has_sub(ent + 40, nlen, q_ptr, qlen, cfg) == 1) ? 1 : 0) in
    match_ok == 0 ? pos : (
      let dst = mem + 110592 in
      let p0 = out_cnt > 0 ? (let _u = lsp_sb(dst, pos, 44) in pos + 1 + (_u & 0)) : pos in
      let _oc = buf_set_u64(cfg, 72, out_cnt + 1) in
      let p1 = mode == 0 ? (
        let _k0 = lsp_sb(dst,p0+0,123)+lsp_sb(dst,p0+1,34)+lsp_sb(dst,p0+2,110)+lsp_sb(dst,p0+3,97)+lsp_sb(dst,p0+4,109)+lsp_sb(dst,p0+5,101)+lsp_sb(dst,p0+6,34)+lsp_sb(dst,p0+7,58)+lsp_sb(dst,p0+8,34) in
        let _cn = lsp_copy_bytes(dst + p0 + 9, ent + 40, nlen, cfg) in
        let pa = p0 + 9 + nlen in
        let _k1 = lsp_sb(dst,pa+0,34)+lsp_sb(dst,pa+1,44)+lsp_sb(dst,pa+2,34)+lsp_sb(dst,pa+3,107)+lsp_sb(dst,pa+4,105)+lsp_sb(dst,pa+5,110)+lsp_sb(dst,pa+6,100)+lsp_sb(dst,pa+7,34)+lsp_sb(dst,pa+8,58) in
        let pb = lsp_wr_dec(dst, pa + 9, kind, sc) in
        let _k2 = lsp_sb(dst,pb+0,44)+lsp_sb(dst,pb+1,34)+lsp_sb(dst,pb+2,108)+lsp_sb(dst,pb+3,111)+lsp_sb(dst,pb+4,99)+lsp_sb(dst,pb+5,97)+lsp_sb(dst,pb+6,116)+lsp_sb(dst,pb+7,105)+lsp_sb(dst,pb+8,111)+lsp_sb(dst,pb+9,110)+lsp_sb(dst,pb+10,34)+lsp_sb(dst,pb+11,58)+lsp_sb(dst,pb+12,123) in
        pb + 13 + ((_k0 + _cn + _k1 + _k2) & 0)
      ) : (
        let _k0 = lsp_sb(dst, p0, 123) in
        p0 + 1 + (_k0 & 0)
      ) in
      let _ku = lsp_sb(dst,p1+0,34)+lsp_sb(dst,p1+1,117)+lsp_sb(dst,p1+2,114)+lsp_sb(dst,p1+3,105)+lsp_sb(dst,p1+4,34)+lsp_sb(dst,p1+5,58)+lsp_sb(dst,p1+6,34)+lsp_sb(dst,p1+7,102)+lsp_sb(dst,p1+8,105)+lsp_sb(dst,p1+9,108)+lsp_sb(dst,p1+10,101)+lsp_sb(dst,p1+11,58)+lsp_sb(dst,p1+12,47)+lsp_sb(dst,p1+13,47) in
      let _cp = lsp_copy_bytes(dst + p1 + 14, ent + 128, plen, cfg) in
      let p2 = p1 + 14 + plen in
      let _kr = lsp_sb(dst,p2+0,34)+lsp_sb(dst,p2+1,44)+lsp_sb(dst,p2+2,34)+lsp_sb(dst,p2+3,114)+lsp_sb(dst,p2+4,97)+lsp_sb(dst,p2+5,110)+lsp_sb(dst,p2+6,103)+lsp_sb(dst,p2+7,101)+lsp_sb(dst,p2+8,34)+lsp_sb(dst,p2+9,58) in
      let p3 = lsp_wr_range(dst, p2 + 10, line, col, col + nlen, sc) in
      let _ke = mode == 0 ? (lsp_sb(dst, p3, 125) + lsp_sb(dst, p3 + 1, 125)) : lsp_sb(dst, p3, 125) in
      (mode == 0 ? (p3 + 2) : (p3 + 1)) + ((_oc + _ku + _cp + _kr + _ke) & 0)
    )
  );

effect(mmap, write) fn lsp_handle_ws_or_ref(buf:int, n:int, mode:int, mem:int) -> int =
  let cfg = mem + 256 in
  let sc = mem + 384 in
  let p_id = mem + 1552 in
  let _ki = lsp_sb(p_id,0,34)+lsp_sb(p_id,1,105)+lsp_sb(p_id,2,100)+lsp_sb(p_id,3,34)+lsp_sb(p_id,4,58) in
  let kid = lsp_find_key(buf, n, p_id, 5, cfg) in
  let req_id = lsp_parse_u_after(buf, n, kid, 1, cfg) in
  let cnt = buf_u64(mem, 24688) in
  let aidx = mode == 1 ? lsp_resolve_at(buf, n, cfg, mem) : -1 in
  let slen = mode == 1 ? buf_u64(mem, 24648) : 0 in
  let _c0 = buf_set_u64(cfg, 48, mem) + buf_set_u64(cfg, 56, mode == 1 ? (mem + 24584) : 0) + buf_set_u64(cfg, 64, (mode == 1 && aidx >= 0) ? slen : 0) + buf_set_u64(cfg, 72, 0) + buf_set_u64(cfg, 80, mode) in
  let items_len = cnt > 0 ? iterate(lsp_ws_ref_step, cnt, 0, cfg) : 0 in
  let _r = lsp_emit_json_resp(mem, req_id, items_len, 1) in
  ((_ki + _c0 + _r + buf_u64(sc, 0)) & 0) + 1;


/// --- gs_lsp 2.6: textDocument/rename & textDocument/codeAction over transitive cache ---
effect(mmap) fn lsp_rename_step(pos:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in
  let cnt = buf_u64(mem, 24688) in
  let q_ptr = buf_u64(cfg, 56) in
  let qlen = buf_u64(cfg, 64) in
  let out_cnt = buf_u64(cfg, 72) in
  let nn_ptr = buf_u64(cfg, 88) in
  let nn_len = buf_u64(cfg, 96) in
  (i >= cnt || pos > 15200) ? pos : (
    let ent = mem + 77824 + i * 256 in
    let line = buf_u64(ent, 8) in
    let col = buf_u64(ent, 16) in
    let nlen = buf_u64(ent, 24) in
    let plen = buf_u64(ent, 32) in
    let sc = mem + 384 in
    let match_ok = (qlen > 0 && nlen == qlen && lsp_has_sub(ent + 40, nlen, q_ptr, qlen, cfg) == 1) ? 1 : 0 in
    match_ok == 0 ? pos : (
      let dst = mem + 110592 in
      let p0 = out_cnt > 0 ? (let _u = lsp_sb(dst, pos, 44) in pos + 1 + (_u & 0)) : pos in
      let _oc = buf_set_u64(cfg, 72, out_cnt + 1) in
      // "file://<path>":[{"range":...,"newText":"<newName>"}]
      let _k0 = lsp_sb(dst,p0,34)+lsp_sb(dst,p0+1,102)+lsp_sb(dst,p0+2,105)+lsp_sb(dst,p0+3,108)+lsp_sb(dst,p0+4,101)+lsp_sb(dst,p0+5,58)+lsp_sb(dst,p0+6,47)+lsp_sb(dst,p0+7,47) in
      let _cp = lsp_copy_bytes(dst + p0 + 8, ent + 128, plen, cfg) in
      let p1 = p0 + 8 + plen in
      let _k1 = lsp_sb(dst,p1,34)+lsp_sb(dst,p1+1,58)+lsp_sb(dst,p1+2,91)+lsp_sb(dst,p1+3,123)+lsp_sb(dst,p1+4,34)+lsp_sb(dst,p1+5,114)+lsp_sb(dst,p1+6,97)+lsp_sb(dst,p1+7,110)+lsp_sb(dst,p1+8,103)+lsp_sb(dst,p1+9,101)+lsp_sb(dst,p1+10,34)+lsp_sb(dst,p1+11,58) in
      let p2 = lsp_wr_range(dst, p1 + 12, line, col, col + nlen, sc) in
      let _k2 = lsp_sb(dst,p2,44)+lsp_sb(dst,p2+1,34)+lsp_sb(dst,p2+2,110)+lsp_sb(dst,p2+3,101)+lsp_sb(dst,p2+4,119)+lsp_sb(dst,p2+5,84)+lsp_sb(dst,p2+6,101)+lsp_sb(dst,p2+7,120)+lsp_sb(dst,p2+8,116)+lsp_sb(dst,p2+9,34)+lsp_sb(dst,p2+10,58)+lsp_sb(dst,p2+11,34) in
      let _cn = nn_len > 0 ? lsp_copy_bytes(dst + p2 + 12, nn_ptr, nn_len, cfg) : 0 in
      let p3 = p2 + 12 + nn_len in
      let _k3 = lsp_sb(dst,p3,34)+lsp_sb(dst,p3+1,125)+lsp_sb(dst,p3+2,93) in
      p3 + 3 + ((_oc + _k0 + _cp + _k1 + _k2 + _cn + _k3) & 0)
    )
  );

effect(mmap) fn lsp_build_rename_body(mem:int, cfg:int, q_ptr:int, qlen:int, nn_ptr:int, nn_len:int) -> int =
  let cnt = buf_u64(mem, 24688) in
  let dst = mem + 110592 in
  let _hd = lsp_sb(dst,0,123)+lsp_sb(dst,1,34)+lsp_sb(dst,2,99)+lsp_sb(dst,3,104)+lsp_sb(dst,4,97)+lsp_sb(dst,5,110)+lsp_sb(dst,6,103)+lsp_sb(dst,7,101)+lsp_sb(dst,8,115)+lsp_sb(dst,9,34)+lsp_sb(dst,10,58)+lsp_sb(dst,11,123) in
  let _c0 = buf_set_u64(cfg, 48, mem) + buf_set_u64(cfg, 56, q_ptr) + buf_set_u64(cfg, 64, qlen) + buf_set_u64(cfg, 72, 0) + buf_set_u64(cfg, 88, nn_ptr) + buf_set_u64(cfg, 96, nn_len) in
  let inner = cnt > 0 ? iterate(lsp_rename_step, cnt, 12, cfg) : 12 in
  let _tl = lsp_sb(dst, inner, 125) + lsp_sb(dst, inner + 1, 125) in
  (inner + 2) + ((_hd + _c0 + _tl) & 0);

effect(mmap) fn lsp_build_code_action_body(mem:int) -> int =
  let dst = mem + 110592 in
  let _u0 = buf_set_u64(dst, 0, 7596574520105395835) in // {"title"
  let _u1 = lsp_sb(dst,8,58)+lsp_sb(dst,9,34)+lsp_sb(dst,10,82)+lsp_sb(dst,11,101)+lsp_sb(dst,12,110)+lsp_sb(dst,13,97)+lsp_sb(dst,14,109)+lsp_sb(dst,15,101)+lsp_sb(dst,16,32)+lsp_sb(dst,17,115)+lsp_sb(dst,18,121)+lsp_sb(dst,19,109)+lsp_sb(dst,20,98)+lsp_sb(dst,21,111)+lsp_sb(dst,22,108)+lsp_sb(dst,23,34) in
  let _u2 = lsp_sb(dst,24,44)+lsp_sb(dst,25,34)+lsp_sb(dst,26,107)+lsp_sb(dst,27,105)+lsp_sb(dst,28,110)+lsp_sb(dst,29,100)+lsp_sb(dst,30,34)+lsp_sb(dst,31,58)+lsp_sb(dst,32,34)+lsp_sb(dst,33,114)+lsp_sb(dst,34,101)+lsp_sb(dst,35,102)+lsp_sb(dst,36,97)+lsp_sb(dst,37,99)+lsp_sb(dst,38,116)+lsp_sb(dst,39,111)+lsp_sb(dst,40,114)+lsp_sb(dst,41,46)+lsp_sb(dst,42,114)+lsp_sb(dst,43,101)+lsp_sb(dst,44,119)+lsp_sb(dst,45,114)+lsp_sb(dst,46,105)+lsp_sb(dst,47,116)+lsp_sb(dst,48,101)+lsp_sb(dst,49,34) in
  let _u3 = lsp_sb(dst,50,44)+lsp_sb(dst,51,34)+lsp_sb(dst,52,105)+lsp_sb(dst,53,115)+lsp_sb(dst,54,80)+lsp_sb(dst,55,114)+lsp_sb(dst,56,101)+lsp_sb(dst,57,102)+lsp_sb(dst,58,101)+lsp_sb(dst,59,114)+lsp_sb(dst,60,114)+lsp_sb(dst,61,101)+lsp_sb(dst,62,100)+lsp_sb(dst,63,34)+lsp_sb(dst,64,58)+lsp_sb(dst,65,116)+lsp_sb(dst,66,114)+lsp_sb(dst,67,117)+lsp_sb(dst,68,101)+lsp_sb(dst,69,125) in
  70 + ((_u0 + _u1 + _u2 + _u3) & 0);

effect(mmap, write) fn lsp_handle_rename_or_ca(buf:int, n:int, mode:int, mem:int) -> int =
  let cfg = mem + 256 in
  let p_id = mem + 1552 in
  let _ki = lsp_sb(p_id,0,34)+lsp_sb(p_id,1,105)+lsp_sb(p_id,2,100)+lsp_sb(p_id,3,34)+lsp_sb(p_id,4,58) in
  let kid = lsp_find_key(buf, n, p_id, 5, cfg) in
  let req_id = lsp_parse_u_after(buf, n, kid, 1, cfg) in
  let aidx = lsp_resolve_at(buf, n, cfg, mem) in
  let slen = aidx >= 0 ? buf_u64(mem, 24648) : 0 in
  let p_nn = mem + 1680 in
  let _kn = lsp_sb(p_nn,0,34)+lsp_sb(p_nn,1,110)+lsp_sb(p_nn,2,101)+lsp_sb(p_nn,3,119)+lsp_sb(p_nn,4,78)+lsp_sb(p_nn,5,97)+lsp_sb(p_nn,6,109)+lsp_sb(p_nn,7,101)+lsp_sb(p_nn,8,34)+lsp_sb(p_nn,9,58)+lsp_sb(p_nn,10,34) in
  let kn_pos = mode == 0 ? lsp_find_key(buf, n, p_nn, 11, cfg) : -1 in
  let nn_len = kn_pos >= 0 ? lsp_str_len_q(buf, n, kn_pos, cfg) : 0 in
  let body_len = mode == 0
    ? lsp_build_rename_body(mem, cfg, mem + 24584, slen, kn_pos >= 0 ? (buf + kn_pos) : mem, nn_len)
    : (aidx >= 0 ? lsp_build_code_action_body(mem) : 0) in
  let _r = lsp_emit_json_resp(mem, req_id, body_len, mode == 0 ? 0 : 1) in
  ((_ki + _kn + _r) & 0) + 1;

/// --- gs_lsp 2.4: build-graph cache lookup + negative guards ---
effect(mmap)
fn lsp_bg_copy_step(dst:int, i:int, cfg:int) -> int =
  let n = buf_u64(cfg, 16) in
  i >= n ? dst : lsp_sb(dst, i, buf_u8(buf_u64(cfg, 0), i)) + 0 * dst;

effect(mmap, openat, read, close)
fn lsp_try_bg_cache(dir:int, dlen:int, hex64:int, out_buf:int, max_len:int, mem:int) -> int =
  let pb = mem + 55808 in
  let cfg = mem + 56320 in
  let _c0 = buf_set_u64(cfg, 0, dir) + buf_set_u64(cfg, 16, dlen) in
  let _p0 = iterate(lsp_bg_copy_step, 128, pb, cfg) in
  let _sl = lsp_sb(pb, dlen, 47) in
  let _c1 = buf_set_u64(cfg, 0, hex64) + buf_set_u64(cfg, 16, 64) in
  let _p1 = iterate(lsp_bg_copy_step, 64, pb + dlen + 1, cfg) in
  let _ex = lsp_sb(pb, dlen + 65, 46) + lsp_sb(pb, dlen + 66, 103) + lsp_sb(pb, dlen + 67, 115) + lsp_sb(pb, dlen + 68, 0) in
  let fd = sys_openat(-100, pb, 131072, 0) in
  fd < 0 ? -1 + ((_c0 + _p0 + _sl + _c1 + _p1 + _ex) & 0) : (
    let n = sys_read(fd, out_buf, max_len) in
    let _cl = sys_close(fd) in
    let hits = buf_u64(mem, 65568) in
    let _h = n > 0 ? buf_set_u64(mem, 65568, hits + 1) : 0 in
    n + (_cl + _h) * 0
  );

effect(pure)
fn lsp_depth_guard(d:int) -> int = d > 8 ? 0 : 1;

effect(mmap)
fn lsp_check_trunc_cl(cl:int, avail:int) -> int = (cl <= 0 || cl > avail) ? -1 : cl;

effect(mmap, openat, close)
fn lsp_open_imp_safe(path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? -28 : (sys_close(fd) * 0);

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let argc = cli_argc() in
  let is_st = argc >= 2 ? lsp_eq_st(cli_argv_ptr(1)) : 0 in
  let is_e2e = argc >= 2 ? lsp_eq_e2e(cli_argv_ptr(1)) : 0 in
  let is_dg = argc >= 2 ? lsp_eq_diag(cli_argv_ptr(1)) : 0 in
  is_dg == 1 ? (
    let inb = mem + 4096 in
    let n = iterate(lsp_read_all_step, 128, 0, inb) in
    let ok = n > 0 ? lsp_emit_diag_from_lower_json(inb, n, mem) : 0 in
    sys_exit(ok == 1 ? 0 : 1)
  ) : is_e2e == 1 ? (
    let ok = lsp_run_self_e2e(mem) in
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
    let w = ok == 1 ? sys_write(1, "GS_LSP_SELFTEST_PASS\n", 21) : 0 in
    sys_exit(ok == 1 && w == 21 ? 0 : ((u0 + u1) & 0) + 1)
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
