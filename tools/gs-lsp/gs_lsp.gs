// tools/gs-lsp/gs_lsp.gs
// GS Surface v9.6 / gs_lsp 2.2: Pure-GS Zero-Libc Language Server (stdio JSON-RPC 2.0)
// Supports initialize, shutdown, exit, didOpen, didSave, didChange,
// transitive A->B->C definition (exact uri/line/char, cycle guard, PQC cache),
// hover, completion (alias.<sym>), documentSymbol, --diag pipe bridge, --self, --self-e2e.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn lsp_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Stores two 64-bit words sequentially into buffer b at offset o.
effect(mmap) fn lsp_p2(b:int, o:int, w0:int, w1:int) -> int =
  let u = buf_set_u64(b, o, w0) + buf_set_u64(b, o + 8, w1) in u;

/// Stores four 64-bit words sequentially into buffer b at offset o.
effect(mmap) fn lsp_p4(b:int, o:int, w0:int, w1:int, w2:int, w3:int) -> int =
  let u = buf_set_u64(b, o, w0) + buf_set_u64(b, o + 8, w1) + buf_set_u64(b, o + 16, w2) + buf_set_u64(b, o + 24, w3) in u;

/// Matches a CLI argument pointer against a packed 64-bit word and optional 9th byte.
effect(mmap) fn lsp_arg_eq(p:int, w0:int, b8:int) -> int =
  (b8 == 0)
    ? ((buf_u64(p, 0) & 72057594037927935) == w0 ? 1 : 0)
    : ((buf_u64(p, 0) == w0 && buf_byte(p, 8) == b8 && buf_byte(p, 9) == 101 && buf_byte(p, 10) == 0) ? 1 : 0);
/// Match "--self-e2e" CLI flag.

/// Match "--diag" CLI flag.

/// Advances decimal digit counting while remaining quotient is nonzero.
effect(mmap) fn lsp_dec_cnt_step(acc:int, i:int, v:int) -> int =
  let cur = acc & 65535 in let rem = acc >> 16 in
  rem == 0 ? acc : ((rem / 10) << 16) | (cur + 1 + (i & 0));

/// Writes one ASCII decimal digit right-to-left during integer formatting.
effect(mmap) fn lsp_dec_wr_step(acc:int, i:int, cfg:int) -> int =
  let b = buf_u64(cfg, 0) in let pos = acc & 65535 in
  let rem = acc >> 16 in let u = buf_set_byte(b, pos, 48 + (rem % 10)) in
  ((rem / 10) << 16) | (pos - 1 + ((u + i) & 0));

/// Formats non-negative integer v as ASCII decimal digits into buffer b at offset o.
effect(mmap) fn lsp_wr_dec(b:int, o:int, v:int, sc:int) -> int =
  v <= 0 ? (let u = buf_set_byte(b, o, 48) in o + 1 + (u & 0)) : (
    let c0 = iterate(lsp_dec_cnt_step, 10, v << 16, 0) in let nd = c0 & 65535 in
    let u0 = buf_set_u64(sc, 0, b) in let u1 = iterate(lsp_dec_wr_step, nd, (v << 16) | (o + nd - 1), sc) in
    o + nd + ((u0 + u1) & 0)
  );

/// Returns the ASCII decimal digit length of non-negative integer v.
effect(mmap) fn lsp_dec_len(v:int, sc:int) -> int =
  lsp_wr_dec(sc, 0, v, sc + 64);

// Inner match helper: returns 1 if pat[0..plen-1] matches b[i..i+plen-1]
/// Compares one pattern byte against buffer b at the current candidate offset.
effect(mmap) fn lsp_match_at_step(ok:int, j:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    let b = buf_u64(cfg, 0) in let pat = buf_u64(cfg, 8) in
    let i = buf_u64(cfg, 24) in
    buf_byte(b, i + j) == buf_byte(pat, j) ? 1 : 0
  );

/// Checks for a pattern match at offset i while iterating across buffer b.
effect(mmap) fn lsp_has_sub_step(found:int, i:int, cfg:int) -> int =
  found != 0 ? 1 : (
    let plen = buf_u64(cfg, 16) in let u0 = buf_set_u64(cfg, 24, i) in
    iterate(lsp_match_at_step, plen, 1, cfg) + (u0 & 0)
  );

/// Returns 1 if byte pattern pat[0..plen-1] occurs within b[0..len-1], else 0.
effect(mmap) fn lsp_has_sub(b:int, len:int, pat:int, plen:int, cfg:int) -> int =
  plen <= 0 || len < plen ? 0 : (
    let u0 = lsp_p2(cfg, 0, b, pat) + buf_set_u64(cfg, 16, plen) in
    iterate(lsp_has_sub_step, len - plen + 1, 0, cfg) + (u0 & 0)
  );

// Diagnostics: bit 0 = unbalanced braces, bit 1 = forbidden "sys_open(" (use sys_openat)
/// Updates brace nesting depth for one byte in buffer b.
effect(mmap) fn lsp_brace_step(d:int, i:int, b:int) -> int =
  let c = buf_byte(b, i) in
  c == 123 ? (d + 1) : (c == 125 ? (d - 1) : d);

/// Detects a literal "sys_open(" substring at offset i in buffer b.
effect(mmap) fn lsp_open_step(found:int, i:int, b:int) -> int =
  found != 0 ? 1 : (
    buf_u64(b, i) == 7954887940464933235 && buf_u64(b, i + 1) == 2913377542534558585 ? 1 : 0
  );

/// Returns diagnostic bitmask for unbalanced braces (bit 0) and forbidden sys_open( (bit 1).
effect(mmap) fn lsp_diagnose(b:int, len:int) -> int =
  let b0 = iterate(lsp_brace_step, len, 0, b) != 0 ? 1 : 0 in let b1 = len >= 9 ? (iterate(lsp_open_step, len - 8, 0, b) == 1 ? 2 : 0) : 0 in
  b0 | b1;

/// Returns 1 if byte c is an ASCII identifier character, else 0.
effect(mmap) fn lsp_is_ident(c:int) -> int =
  (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 ? 1 : 0;

/// Returns 1 if byte c is an ASCII space or horizontal tab, else 0.
effect(mmap) fn lsp_is_ws(c:int) -> int =
  c == 32 || c == 9 ? 1 : 0;

/// Copies one byte from source to destination buffer during iteration.
effect(mmap) fn lsp_copy_step(acc:int, i:int, cfg:int) -> int =
  let dst = buf_u64(cfg, 0) in let src = buf_u64(cfg, 8) in
  let u = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + (u & 0);

/// Copies len bytes from src into dst using scratch pointer config cfg.
effect(mmap) fn lsp_copy_bytes(dst:int, src:int, len:int, cfg:int) -> int =
  len <= 0 ? 0 : (
    let _u = lsp_p2(cfg, 0, dst, src) in
    iterate(lsp_copy_step, len, 0, cfg) + (_u & 0)
  );

/// Measure JSON string length starting at pos until unescaped closing quote.
effect(mmap) fn lsp_str_esc_step(state:int, i:int, cfg:int) -> int =
  let found = state & 1 in let esc = (state >> 1) & 1 in
  let pos = state >> 2 in
  found != 0 ? state : (
    let b = buf_u64(cfg, 0) in let s = buf_u64(cfg, 8) in
    let lim = buf_u64(cfg, 16) in
    (s + i) >= lim ? ((s + i) << 2) | 1 : (
      let c = buf_byte(b, s + i) in
      esc == 1 ? (((s + i + 1) << 2)) : (
        c == 92 ? (((s + i + 1) << 2) | 2) : (
          c == 34 ? (((s + i) << 2) | 1) : (((s + i + 1) << 2) + (pos & 0))
        )
      )
    )
  );

/// Returns byte length of an escaped JSON string starting at pos.
effect(mmap) fn lsp_str_len_esc(src:int, slen:int, pos:int, cfg:int) -> int =
  pos < 0 || pos >= slen ? 0 : (
    let _u = lsp_p2(cfg, 0, src, pos) + buf_set_u64(cfg, 16, slen) in let st = iterate(lsp_str_esc_step, slen - pos, pos << 2, cfg) + (_u & 0) in
    let e = st >> 2 in
    e > pos ? (e - pos) : 0
  );

/// Writes Content-Length header prefix and byte length to stdout.
effect(mmap, write) fn lsp_send_hdr(hdr:int, blen:int, sc:int) -> int =
  let hl = lsp_wr_dec(hdr, 0, blen, sc) in let _h0 = sys_write(1, "Content-Length: ", 16) in
  let _h1 = sys_write(1, hdr, hl) in let _h2 = sys_write(1, "\r\n\r\n", 4) in
  ((_h0 + _h1 + _h2) & 0) + hl + 20;

/// Returns JSON-RPC initialize payload length for a decimal request id of length id_len.
fn lsp_init_blen(id_len:int) -> int = 624 + id_len;

/// Sends the JSON-RPC initialize result response with server capabilities and echoed req_id.
effect(mmap, write) fn lsp_send_init(mem:int, req_id:int) -> int =
  let id_len = lsp_dec_len(req_id, mem + 384) in
  let _hd = lsp_send_rpc_hdr(mem, req_id, lsp_init_blen(id_len)) in
  let _b0 = sys_write(1, ",\"result\":{\"capabilities\":{\"hoverProvider\":true,\"definitionProvider\":true,\"documentSymbolProvider\":true,\"workspaceSymbolProvider\":true,\"referencesProvider\":true,\"documentHighlightProvider\":true,\"foldingRangeProvider\":true,\"selectionRangeProvider\":true,\"documentFormattingProvider\":true,\"renameProvider\":{\"prepareProvider\":true},\"codeActionProvider\":true,\"signatureHelpProvider\":{\"triggerCharacters\":[\"(\",\",\"]},\"semanticTokensProvider\":{\"legend\":{\"tokenTypes\":[\"type\",\"enum\",\"function\"],\"tokenModifiers\":[]},\"full\":{\"delta\":true}},\"completionProvider\":{\"triggerCharacters\":[\".\"]},\"textDocumentSync\":2}}}", 602) in
  ((_hd + _b0) & 0) + 1;

/// Sends a JSON-RPC response with a null result payload.
effect(mmap, write) fn lsp_send_null(mem:int, req_id:int) -> int =
  let id_len = lsp_dec_len(req_id, mem + 384) in
  let _h = lsp_send_rpc_hdr(mem, req_id, 37 + id_len) in
  let _b = sys_write(1, ",\"result\":null}", 15) in
  ((_h + _b) & 0) + 1;

/// Classifies unhandled JSON-RPC frame: -32700 parse error, -32601 method not found, 0 notification.
fn lsp_rpc_unhandled_code(is_obj:int, has_method:int, has_id:int) -> int =
  (is_obj == 0 || has_method == 0) ? -32700 : (has_id == 1 ? -32601 : 0);

/// Returns 1 when method dispatch requires a uri param (includes textDocument/references).
fn lsp_rpc_ref_need(base_need:int, hrf:int) -> int = (base_need == 1 || hrf == 1) ? 1 : 0;

/// Returns 1 when callHierarchy dispatch requires a uri param (incoming/prepare/outgoing).
fn lsp_rpc_ch_need(base_need:int, hic:int, hpch:int, hoc:int) -> int = (base_need == 1 || hic == 1 || hpch == 1 || hoc == 1) ? 1 : 0;

/// Returns JSON-RPC -32602 when workspace/symbol is missing a string query param, else 0.
fn lsp_rpc_ws_q_code(mode:int, kq:int) -> int = (mode == 0 && kq < 0) ? -32602 : 0;

/// Classifies missing required uri param on handled request: -32602 or 0.
fn lsp_rpc_param_code(need_uri:int, is_notif:int, has_uri:int) -> int =
  (need_uri == 1 && is_notif == 0 && has_uri == 0) ? -32602 : 0;

/// Classifies missing or non-"2.0" jsonrpc version on object with method: -32600 or 0.
fn lsp_rpc_ver_code(is_obj:int, has_method:int, jrpc_ok:int) -> int =
  (is_obj == 1 && has_method == 1 && jrpc_ok == 0) ? -32600 : 0;

/// Sends JSON-RPC 2.0 error response (-32700, -32600, -32601, or -32602).
effect(mmap, write) fn lsp_send_rpc_err(mem:int, req_id:int, code:int) -> int =
  code == -32700 ? (
    let _h = lsp_send_hdr(mem + 2048, 75, mem + 384) in
    let _b = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32700,\"message\":\"Parse error\"}}", 75) in
    ((_h + _b) & 0) + 1
  ) : (
    code == -32600 ? (
      req_id < 0 ? (
        let _h = lsp_send_hdr(mem + 2048, 79, mem + 384) in
        let _b = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32600,\"message\":\"Invalid Request\"}}", 79) in
        ((_h + _b) & 0) + 1
      ) : (
        let id_len = lsp_dec_len(req_id, mem + 384) in
        let _h = lsp_send_rpc_hdr(mem, req_id, 75 + id_len) in
        let _b = sys_write(1, ",\"error\":{\"code\":-32600,\"message\":\"Invalid Request\"}}", 53) in
        ((_h + _b) & 0) + 1
      )
    ) : (
      let id_len = lsp_dec_len(req_id, mem + 384) in
      code == -32602 ? (
        let _h = lsp_send_rpc_hdr(mem, req_id, 74 + id_len) in
        let _b = sys_write(1, ",\"error\":{\"code\":-32602,\"message\":\"Invalid params\"}}", 52) in
        ((_h + _b) & 0) + 1
      ) : (
        let _h = lsp_send_rpc_hdr(mem, req_id, 76 + id_len) in
        let _b = sys_write(1, ",\"error\":{\"code\":-32601,\"message\":\"Method not found\"}}", 54) in
        ((_h + _b) & 0) + 1
      )
    )
  );

/// Emit byte-exact LSP publishDiagnostics frame using descriptor at mem+1216..1279.
effect(mmap, write) fn lsp_emit_diag_frame(mem:int) -> int =
  let sc = mem + 384 in let uri_ptr = buf_u64(mem, 1216) in
  let uri_len = buf_u64(mem, 1224) in let code = buf_u64(mem, 1232) in
  let line0 = buf_u64(mem, 1240) in let col0 = buf_u64(mem, 1248) in
  let msg_ptr = buf_u64(mem, 1256) in let msg_len = buf_u64(mem, 1264) in
  let add_file_pfx = buf_u64(mem, 1272) in let pfx_len = add_file_pfx == 1 ? 7 : 0 in
  let rlen = code == 0 ? 0 : lsp_wr_range(mem + 110592, 0, line0, col0, col0 + 1, sc) in let cdl = code == 0 ? 0 : lsp_wr_dec(mem + 2240, 0, code, sc) in
  let dlen = code == 0 ? 19 : (85 + rlen + cdl + msg_len) in let blen = 77 + pfx_len + uri_len + 1 + dlen in
  let _hd = lsp_send_hdr(mem + 2048, blen, sc) in
  let _b0 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"method\":\"textDocument/publishDiagnostics\",\"params\":{\"uri\":\"", 77) in
  let _bp = add_file_pfx == 1 ? sys_write(1, "file://", 7) : 0 in
  let _b1 = uri_len > 0 ? sys_write(1, uri_ptr, uri_len) : 0 in
  let _b2 = sys_write(1, "\"", 1) in
  let _b3 = code == 0 ? sys_write(1, ",\"diagnostics\":[]}}", 19) : (
    let _c0 = sys_write(1, ",\"diagnostics\":[{\"range\":", 25) in
    let _cr = sys_write(1, mem + 110592, rlen) in let _c4c = sys_write(1, ",\"severity\":1,\"code\":", 21) in
    let _c5 = sys_write(1, mem + 2240, cdl) in
    let _c6 = sys_write(1, ",\"source\":\"gs-surface\",\"message\":\"", 34) in
    let _c7 = msg_len > 0 ? sys_write(1, msg_ptr, msg_len) : 0 in
    let _c8 = sys_write(1, "\"}]}}", 5) in
    (_c0+_cr+_c4c+_c5+_c6+_c7+_c8) & 0
  ) in
  ((_hd+_b0+_bp+_b1+_b2+_b3) & 0) + 1;

/// Advances offset p past ASCII whitespace while below limit lim.
effect(mmap) fn lsp_skip_ws_step(p:int, i:int, cfg:int) -> int =
  let lim = buf_u64(cfg, 16) in
  p >= lim ? p : (lsp_is_ws(buf_byte(buf_u64(cfg, 0), p)) == 1 ? p + 1 : p);

/// Skips ASCII whitespace starting at p within [0, lim) and returns the new offset.
effect(mmap) fn lsp_skip_ws(src:int, p:int, lim:int, cfg:int) -> int =
  let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
  iterate(lsp_skip_ws_step, 32, p, cfg) + (_u & 0);

/// Scans one byte of a file URI or import path token into scratch state.
effect(mmap) fn lsp_scan_path_step(st:int, i:int, cfg:int) -> int =
  let done = st & 1 in let p = st >> 1 in
  done != 0 ? st : (
    let src = buf_u64(cfg, 0) in let lim = buf_u64(cfg, 16) in
    p >= lim ? ((p << 1) | 1) : (
      let c = buf_byte(src, p) in
      (c == 34 || (c == 92 && p + 1 < lim && buf_byte(src, p + 1) == 34)) ? ((p << 1) | 1) : ((p + 1) << 1)
    )
  );

/// Advances forward while scanning ASCII identifier characters.
effect(mmap) fn lsp_scan_id_step(st:int, i:int, cfg:int) -> int =
  let done = st & 1 in let p = st >> 1 in
  done != 0 ? st : (
    let src = buf_u64(cfg, 0) in let lim = buf_u64(cfg, 16) in
    p >= lim ? ((p << 1) | 1) : (
      lsp_is_ident(buf_byte(src, p)) == 1 ? ((p + 1) << 1) : ((p << 1) | 1)
    )
  );

/// Steps backward while scanning to the start of an ASCII identifier.
effect(mmap) fn lsp_scan_id_back_step(st:int, i:int, cfg:int) -> int =
  let done = st & 1 in let p = st >> 1 in
  done != 0 ? st : (
    let src = buf_u64(cfg, 0) in
    p <= 0 ? 1 : (
      lsp_is_ident(buf_byte(src, p - 1)) == 1 ? ((p - 1) << 1) : ((p << 1) | 1)
    )
  );

/// Index one import "<path>" as <alias> starting at src[i..lim-1] into mem+20480 (max 16 * 256 B).
effect(mmap) fn lsp_idx_step(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 32) in let lim = buf_u64(cfg, 40) in
  let mem = buf_u64(cfg, 48) in let cnt = buf_u64(mem, 20472) in
  (cnt >= 16 || i + 10 >= lim) ? acc : (
    let ok = buf_byte(src, i) == 105 && buf_byte(src, i + 1) == 109 && buf_byte(src, i + 2) == 112 &&
             buf_byte(src, i + 3) == 111 && buf_byte(src, i + 4) == 114 && buf_byte(src, i + 5) == 116 &&
             lsp_is_ws(buf_byte(src, i + 6)) == 1 ? 1 : 0 in
    ok == 0 ? acc : (
      let p0 = lsp_skip_ws(src, i + 7, lim, cfg) in let q0 = (p0 < lim && buf_byte(src, p0) == 34) ? 1 : 0 in
      q0 == 0 ? acc : (
        let ps = p0 + 1 in let _u1 = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
        let pe = (iterate(lsp_scan_path_step, 175, ps << 1, cfg) + (_u1 & 0)) >> 1 in let plen = pe - ps in
        (plen <= 0 || plen > 175 || pe >= lim || buf_byte(src, pe) != 34) ? acc : (
          let pa = lsp_skip_ws(src, pe + 1, lim, cfg) in
          let has_as = (pa + 2 < lim && buf_byte(src, pa) == 97 && buf_byte(src, pa + 1) == 115 && lsp_is_ws(buf_byte(src, pa + 2)) == 1) ? 1 : 0 in
          has_as == 0 ? acc : (
            let as0 = lsp_skip_ws(src, pa + 3, lim, cfg) in let _u2 = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
            let ae = (iterate(lsp_scan_id_step, 63, as0 << 1, cfg) + (_u2 & 0)) >> 1 in let alen = ae - as0 in
            (alen <= 0 || alen > 63) ? acc : (
              let ent = mem + 20480 + cnt * 256 in let _e0 = lsp_p2(ent, 0, alen, plen) in
              let _e1 = lsp_copy_bytes(ent + 16, src + as0, alen, cfg) in let _e2 = lsp_copy_bytes(ent + 80, src + ps, plen, cfg) in
              let _e3 = buf_set_u64(mem, 20472, cnt + 1) in
              acc + ((_e0 + _e1 + _e2 + _e3) & 0) + 1
            )
          )
        )
      )
    )
  );

/// Decodes one byte of a JSON-escaped string into the destination buffer.
effect(mmap) fn lsp_unesc_step(st:int, i:int, cfg:int) -> int =
  let skip = st & 1 in let dp = st >> 1 in
  skip == 1 ? (dp << 1) : (
    let src = buf_u64(cfg, 0) in let dst = buf_u64(cfg, 8) in
    let lim = buf_u64(cfg, 16) in
    dp >= 65536 ? (dp << 1) : (
      let c = buf_byte(src, i) in
      (c == 92 && i + 1 < lim) ? (
        let nc = buf_byte(src, i + 1) in
        nc == 34 ? (let _u = buf_set_byte(dst, dp, 34) in ((dp + 1) << 1) | 1 + (_u & 0)) : (
          nc == 110 ? (let _u = buf_set_byte(dst, dp, 10) in ((dp + 1) << 1) | 1 + (_u & 0)) : (
            nc == 92 ? (let _u = buf_set_byte(dst, dp, 92) in ((dp + 1) << 1) | 1 + (_u & 0)) : (
              nc == 116 ? (let _u = buf_set_byte(dst, dp, 9) in ((dp + 1) << 1) | 1 + (_u & 0)) : (
                let _u = buf_set_byte(dst, dp, c) in ((dp + 1) << 1) + (_u & 0)
              )
            )
          )
        )
      ) : (
        let _u = buf_set_byte(dst, dp, c) in ((dp + 1) << 1) + (_u & 0)
      )
    )
  );

/// Fast pure-GS 64-bit domain-separated PQC-style mixing hash (zero classic asymmetry).
effect(mmap) fn lsp_hash_step(h:int, i:int, cfg:int) -> int =
  let b = buf_u64(cfg, 0) in let c = buf_byte(b, i) in
  let x = h ^ (c + 2862933555777941757) in
  ((x * 1099511628211) ^ (x >> 29)) + (i & 0);

/// Computes a 64-bit mixing hash over src[0..len-1] with initial seed.
effect(mmap) fn lsp_hash64(src:int, len:int, seed:int, cfg:int) -> int =
  len <= 0 ? seed : (
    let _u = buf_set_u64(cfg, 0, src) in
    iterate(lsp_hash_step, len, seed ^ 1469598103934665, cfg) + (_u & 0)
  );

/// Compute digest over all indexed alias+path entries in mem+20480 (count mem+20472).
effect(mmap) fn lsp_imp_hash_step(h:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in let cnt = buf_u64(mem, 20472) in
  i >= cnt ? h : (
    let ent = mem + 20480 + i * 256 in let alen = buf_u64(ent, 0) in
    let plen = buf_u64(ent, 8) in let h1 = lsp_hash64(ent + 16, alen, h, cfg) in
    lsp_hash64(ent + 80, plen, h1 ^ 2862933555777941757, cfg)
  );

/// Computes a 64-bit digest over the active document import table for cache invalidation.
effect(mmap) fn lsp_imp_digest(mem:int, cfg:int) -> int =
  let cnt = buf_u64(mem, 20472) in let _c = buf_set_u64(cfg, 48, mem) in
  cnt <= 0 ? 0 : (iterate(lsp_imp_hash_step, cnt, 1469598103934665, cfg) + (_c & 0));

/// Scan symbols into an arbitrary table (dst_tbl, cnt_slot) from buf[0..lim-1].
/// Entry layout (128 B): +0 kind (3=fn,23=struct,13=enum), +8 line0, +16 col0, +24 nlen, +32 name.
effect(mmap) fn lsp_scan_tbl_step(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 32) in let lim = buf_u64(cfg, 40) in
  let tbl = buf_u64(cfg, 48) in let cnt_addr = buf_u64(cfg, 56) in
  let line0 = acc & 65535 in let lstart = acc >> 16 in
  i >= lim ? acc : (
    let c = buf_byte(src, i) in
    c == 10 ? (((i + 1) << 16) | (line0 + 1)) : (
      let cnt = buf_u64(cnt_addr, 0) in let prev_ok = (i == 0 || buf_byte(src, i - 1) == 10 || lsp_is_ws(buf_byte(src, i - 1)) == 1) ? 1 : 0 in
      (cnt >= 32 || prev_ok == 0) ? acc : (
        let is_fn = (i + 3 < lim && c == 102 && buf_byte(src, i + 1) == 110 && lsp_is_ws(buf_byte(src, i + 2)) == 1) ? 1 : 0 in
        let is_st = (i + 7 < lim && c == 115 && (buf_u64(src, i + 1) & 1099511627775) == 499884847732 && lsp_is_ws(buf_byte(src, i + 6)) == 1) ? 1 : 0 in
        let is_en = (i + 5 < lim && c == 101 && buf_byte(src, i + 1) == 110 && buf_byte(src, i + 2) == 117 && buf_byte(src, i + 3) == 109 && lsp_is_ws(buf_byte(src, i + 4)) == 1) ? 1 : 0 in
        (is_fn == 0 && is_st == 0 && is_en == 0) ? acc : (
          let kwlen = is_fn == 1 ? 3 : (is_st == 1 ? 7 : 5) in
          let kind = is_fn == 1 ? 3 : (is_st == 1 ? 23 : 13) in
          let ns = lsp_skip_ws(src, i + kwlen, lim, cfg) in let _u = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
          let ne = (iterate(lsp_scan_id_step, 87, ns << 1, cfg) + (_u & 0)) >> 1 in let nlen = ne - ns in
          (nlen <= 0 || nlen > 87) ? acc : (
            let se = tbl + cnt * 128 in let col0 = ns >= lstart ? (ns - lstart) : 0 in
            let _w0 = lsp_p4(se, 0, kind, line0, col0, nlen) in let _w1 = lsp_copy_bytes(se + 32, src + ns, nlen, cfg) in
            let _w2 = buf_set_u64(cnt_addr, 0, cnt + 1) in
            acc + ((_w0 + _w1 + _w2) & 0)
          )
        )
      )
    )
  );

/// Scans top-level fn, struct, and enum symbols from document buffer into the symbol table.
effect(mmap) fn lsp_scan_doc_syms(doc:int, ulen:int, cfg:int, mem:int) -> int =
  let _r = buf_set_u64(mem, 24696, 0) in let _c = lsp_p4(cfg, 32, doc, ulen, mem + 73728, mem + 24696) in
  let _s = ulen > 0 ? iterate(lsp_scan_tbl_step, ulen, 0, cfg) : 0 in
  buf_u64(mem, 24696) + ((_r + _c + _s) & 0);

/// Rebuild unified alias/import index, scan documentSymbol table, and keep PQC cache on body-only didChange.
effect(mmap) fn lsp_index_doc_raw(doc:int, ulen:int, cfg:int, mem:int) -> int =
  let _s0 = buf_set_u64(mem, 26608, ulen) + buf_set_u64(mem, 20472, 0) in let _s2 = lsp_p2(cfg, 32, doc, ulen) + buf_set_u64(cfg, 48, mem) in
  let nimp = iterate(lsp_idx_step, ulen, 0, cfg) + ((_s0 + _s2) & 0) in let cur_h = lsp_imp_digest(mem, cfg) in
  let cv = buf_u64(mem, 65536) in let ch = buf_u64(mem, 65544) in
  let _cc = (cv == 1 && cur_h != 0 && cur_h == ch) ? (
    buf_set_u64(mem, 65560, buf_u64(mem, 65560) + 1)
  ) : (
    lsp_p2(mem, 65536, 0, cur_h)
  ) in
  let _ds = lsp_scan_doc_syms(doc, ulen, cfg, mem) in
  nimp + ((_cc + _ds) & 0);

/// Parses document imports and symbols and updates the active index state.
effect(mmap) fn lsp_index_doc(src:int, slen:int, cfg:int, mem:int) -> int =
  let doc = mem + 196608 in let _u0 = lsp_p2(cfg, 0, src, doc) + buf_set_u64(cfg, 16, slen) in
  let ulen = (iterate(lsp_unesc_step, slen, 0, cfg) + (_u0 & 0)) >> 1 in
  lsp_index_doc_raw(doc, ulen, cfg, mem);

/// Load imported module file from disk (using path at ent+80, len at ent+8) into mem+32768 and scan symbols.
/// Find symbol matching mem+24584 (len mem+24648) inside scanned table mem+49152.
/// Check if 64-bit path hash h is already in visited set at mem+66048 (count at mem+66040).
effect(mmap) fn lsp_visited_has_step(found:int, i:int, cfg:int) -> int =
  found != 0 ? 1 : (
    let mem = buf_u64(cfg, 48) in let h = buf_u64(cfg, 32) in
    buf_u64(mem, 66048 + i * 8) == h ? 1 : 0
  );

/// Marks a module path as visited in the transitive import cycle-guard set.
effect(mmap) fn lsp_visit_mark(p_ptr:int, p_len:int, cfg:int, mem:int) -> int =
  let h = lsp_hash64(p_ptr, p_len, 1469598103934665, cfg) in let vc = buf_u64(mem, 66040) in
  let _c = buf_set_u64(cfg, 32, h) + buf_set_u64(cfg, 48, mem) in let seen = vc > 0 ? iterate(lsp_visited_has_step, vc, 0, cfg) : 0 in
  (seen != 0 || vc >= 8) ? 0 : (
    let _w = buf_set_u64(mem, 66048 + vc * 8, h) + buf_set_u64(mem, 66040, vc + 1) in
    1 + ((_c + _w) & 0)
  );

/// Copy scanned module symbols from mem+49152 (cnt mem+24664) into transitive table mem+77824 (256 B/entry, max 64).
/// Each transitive entry: +0 kind, +8 line0, +16 col0, +24 nlen, +32 plen, +40 name[88], +128 mod_path[128].
effect(mmap) fn lsp_append_trans_step(acc:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in let mp_ptr = buf_u64(cfg, 32) in
  let mp_len = buf_u64(cfg, 40) in let tcnt = buf_u64(mem, 24688) in
  (tcnt >= 64 || mp_len > 127) ? acc : (
    let se = mem + 49152 + i * 128 in let te = mem + 77824 + tcnt * 256 in
    let kind = buf_u64(se, 0) in let line0 = buf_u64(se, 8) in
    let col0 = buf_u64(se, 16) in let nlen = buf_u64(se, 24) in
    let _w0 = lsp_p4(te, 0, kind, line0, col0, nlen) + buf_set_u64(te, 32, mp_len) in let _w1 = lsp_copy_bytes(te + 40, se + 32, nlen, cfg) in
    let _w2 = lsp_copy_bytes(te + 128, mp_ptr, mp_len, cfg) in let _w3 = buf_set_u64(mem, 24688, tcnt + 1) in
    acc + ((_w0 + _w1 + _w2 + _w3) & 0) + 1
  );

/// Scan bare or aliased import "<path>" inside module buffer and enqueue into mem+66560 (max 16 * 192 B).
effect(mmap) fn lsp_find_slash_step(last:int, i:int, b:int) -> int =
  buf_byte(b, i) == 47 ? i : last;

/// Resolves and enqueues an imported module path into the transitive BFS worklist.
effect(mmap) fn lsp_enq_mod(base_ptr:int, base_len:int, imp_ptr:int, imp_len:int, cfg:int, mem:int) -> int =
  let qt = buf_u64(mem, 66552) in
  (qt >= 16 || imp_len <= 0 || imp_len > 120) ? 0 : (
    let qent = mem + 66560 + qt * 192 in let is_abs = buf_byte(imp_ptr, 0) == 47 ? 1 : 0 in
    let sl = (is_abs == 0 && base_len > 0) ? iterate(lsp_find_slash_step, base_len, -1, base_ptr) : -1 in let dir_len = sl >= 0 ? (sl + 1) : 0 in
    let tot = dir_len + imp_len in
    tot > 127 ? 0 : (
      let _w0 = dir_len > 0 ? lsp_copy_bytes(qent + 8, base_ptr, dir_len, cfg) : 0 in let _w1 = lsp_copy_bytes(qent + 8 + dir_len, imp_ptr, imp_len, cfg) in
      let _w2 = buf_set_u64(qent, 0, tot) + buf_set_u64(mem, 66552, qt + 1) in
      1 + ((_w0 + _w1 + _w2) & 0)
    )
  );

/// Scans one byte of an imported module source while extracting import statements.
effect(mmap) fn lsp_scan_mod_imp_step(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 32) in let lim = buf_u64(cfg, 40) in
  let mem = buf_u64(cfg, 48) in let base_ptr = buf_u64(cfg, 56) in
  let base_len = buf_u64(cfg, 64) in
  i + 10 >= lim ? acc : (
    let ok = buf_byte(src, i) == 105 && buf_byte(src, i + 1) == 109 && buf_byte(src, i + 2) == 112 &&
             buf_byte(src, i + 3) == 111 && buf_byte(src, i + 4) == 114 && buf_byte(src, i + 5) == 116 &&
             lsp_is_ws(buf_byte(src, i + 6)) == 1 ? 1 : 0 in
    ok == 0 ? acc : (
      let p0 = lsp_skip_ws(src, i + 7, lim, cfg) in
      (p0 >= lim || buf_byte(src, p0) != 34) ? acc : (
        let ps = p0 + 1 in let _u1 = buf_set_u64(cfg, 0, src) + buf_set_u64(cfg, 16, lim) in
        let pe = (iterate(lsp_scan_path_step, 120, ps << 1, cfg) + (_u1 & 0)) >> 1 in let plen = pe - ps in
        (plen <= 0 || pe >= lim || buf_byte(src, pe) != 34) ? acc : (
          lsp_enq_mod(base_ptr, base_len, src + ps, plen, cfg, mem) + acc
        )
      )
    )
  );

/// Index an already-loaded module buffer (mbuf[0..mlen-1], path mp_ptr[0..mp_len-1]) into transitive table & enqueue deps.
effect(mmap) fn lsp_index_mod_into_trans(mbuf:int, mlen:int, mp_ptr:int, mp_len:int, cfg:int, mem:int) -> int =
  let fresh = lsp_visit_mark(mp_ptr, mp_len, cfg, mem) in
  fresh == 0 ? 0 : (
    let _r = buf_set_u64(mem, 24664, 0) in let _c = lsp_p4(cfg, 32, mbuf, mlen, mem + 49152, mem + 24664) in
    let _s = mlen > 0 ? iterate(lsp_scan_tbl_step, mlen, 0, cfg) : 0 in let nsym = buf_u64(mem, 24664) in
    let _a = lsp_p2(cfg, 32, mp_ptr, mp_len) + buf_set_u64(cfg, 48, mem) in let _ap = nsym > 0 ? iterate(lsp_append_trans_step, nsym, 0, cfg) : 0 in
    let _si = lsp_p4(cfg, 32, mbuf, mlen, mem, mp_ptr) + buf_set_u64(cfg, 64, mp_len) in
    let _eq = mlen > 10 ? iterate(lsp_scan_mod_imp_step, mlen - 10, 0, cfg) : 0 in
    nsym + ((_r + _c + _s + _a + _ap + _si + _eq) & 0)
  );

/// One BFS step over pending module queue mem+66560 (head 66544, tail 66552).
effect(mmap, openat, read, close) fn lsp_bfs_mod_step(acc:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in let qh = buf_u64(mem, 66544) in
  let qt = buf_u64(mem, 66552) in
  (qh >= qt || i >= 8) ? acc : (
    let qent = mem + 66560 + qh * 192 in let plen = buf_u64(qent, 0) in
    let _ah = buf_set_u64(mem, 66544, qh + 1) in let pz = mem + 53248 in
    let _cp = lsp_copy_bytes(pz, qent + 8, plen, cfg) + buf_set_byte(pz, plen, 0) in let fd = sys_openat(-100, pz, 655360, 0) in
    fd < 0 ? (acc + ((_ah + _cp) & 0)) : (
      let n = sys_read(fd, mem + 32768, 16384) in let _cl = sys_close(fd) in
      let ml = n > 0 ? n : 0 in let ns = lsp_index_mod_into_trans(mem + 32768, ml, qent + 8, plen, cfg, mem) in
      acc + ns + ((_ah + _cp + _cl) & 0)
    )
  );

/// Load transitive dependency closure starting at import entry ent (using PQC cache when valid).
effect(mmap, openat, read, close) fn lsp_load_trans_syms(ent:int, cfg:int, mem:int) -> int =
  let cur_h = lsp_imp_digest(mem, cfg) in let cv = buf_u64(mem, 65536) in
  let ch = buf_u64(mem, 65544) in
  (cv == 1 && cur_h != 0 && cur_h == ch) ? (
    let _hit = buf_set_u64(mem, 65560, buf_u64(mem, 65560) + 1) in
    buf_u64(mem, 24688) + (_hit & 0)
  ) : (
    let _miss = buf_set_u64(mem, 65568, buf_u64(mem, 65568) + 1) in let _rst = buf_set_u64(mem, 24688, 0) + buf_set_u64(mem, 66040, 0) + lsp_p2(mem, 66544, 0, 0) in
    let plen = buf_u64(ent, 8) in let _e0 = lsp_enq_mod(0, 0, ent + 80, plen, cfg, mem) in
    let _cb = buf_set_u64(cfg, 48, mem) in let _bfs = iterate(lsp_bfs_mod_step, 8, 0, cfg) in
    let _sv = lsp_p2(mem, 65536, 1, cur_h) in
    buf_u64(mem, 24688) + ((_miss + _rst + _e0 + _cb + _bfs + _sv) & 0)
  );

/// Find symbol inside transitive table mem+77824 (256 B/entry, count mem+24688).
effect(mmap) fn lsp_find_trans_sym_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let mem = buf_u64(cfg, 48) in let cnt = buf_u64(mem, 24688) in
    i >= cnt ? -1 : (
      let te = mem + 77824 + i * 256 in let nlen = buf_u64(te, 24) in
      let tlen = buf_u64(cfg, 40) in
      nlen != tlen ? -1 : (
        let _u = buf_set_u64(cfg, 0, te + 40) + buf_set_u64(cfg, 8, buf_u64(cfg, 32)) + buf_set_u64(cfg, 24, 0) in
        iterate(lsp_match_at_step, nlen, 1, cfg) == 1 ? (i + (_u & 0)) : (-1 + (_u & 0))
      )
    )
  );

/// Searches transitively imported modules for a symbol definition match.
effect(mmap) fn lsp_find_trans_sym(sym_ptr:int, sym_len:int, cfg:int, mem:int) -> int =
  let cnt = buf_u64(mem, 24688) in
  (sym_len <= 0 || cnt <= 0) ? -1 : (
    let _f = lsp_p2(cfg, 32, sym_ptr, sym_len) + buf_set_u64(cfg, 48, mem) in
    iterate(lsp_find_trans_sym_step, cnt, -1, cfg) + (_f & 0)
  );

/// Compares symbol table entry i against the target identifier during lookup.
effect(mmap) fn lsp_find_doc_sym_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let mem = buf_u64(cfg, 48) in let cnt0 = buf_u64(mem, 24696) in let cnt = cnt0 > 32 ? 32 : (cnt0 < 0 ? 0 : cnt0) in
    i >= cnt ? -1 : (
      let se = mem + 73728 + i * 128 in let nlen = buf_u64(se, 24) in
      let tlen = buf_u64(cfg, 40) in
      nlen != tlen ? -1 : (
        let _u = buf_set_u64(cfg, 0, se + 32) + buf_set_u64(cfg, 8, buf_u64(cfg, 32)) + buf_set_u64(cfg, 24, 0) in
        iterate(lsp_match_at_step, nlen, 1, cfg) == 1 ? (i + (_u & 0)) : (-1 + (_u & 0))
      )
    )
  );

/// Looks up a symbol by name in the active document symbol table.
effect(mmap) fn lsp_find_doc_sym(sym_ptr:int, sym_len:int, cfg:int, mem:int) -> int =
  let cnt = buf_u64(mem, 24696) in
  (sym_len <= 0 || cnt <= 0) ? -1 : (
    let _f = lsp_p2(cfg, 32, sym_ptr, sym_len) + buf_set_u64(cfg, 48, mem) in
    iterate(lsp_find_doc_sym_step, cnt, -1, cfg) + (_f & 0)
  );

/// Write ,"character":<c> and return next offset.
effect(mmap) fn lsp_wr_pos(dst:int, p:int, l0:int, c0:int, sc:int) -> int =
  let _a = buf_set_u64(dst,p,4189022128297484923) in let p1 = lsp_wr_dec(dst, p + 8, l0, sc) in
  let _b = lsp_p2(dst, p1, 7161130645184520748, 249686025588) in let p2 = lsp_wr_dec(dst, p1 + 13, c0, sc) in
  let _c = buf_set_byte(dst, p2, 125) in
  p2 + 1 + ((_a + _b + _c) & 0);

/// Write {"start":<pos>,"end":<pos>} and return next offset.
effect(mmap) fn lsp_wr_range(dst:int, p:int, l0:int, c0:int, c1:int, sc:int) -> int =
  let _a = buf_set_u64(dst,p,2482735057479082619)+buf_set_byte(dst,p+8,58) in let p1 = lsp_wr_pos(dst, p + 9, l0, c0, sc) in
  let _b = buf_set_u64(dst,p1,16363363393413676) in let p2 = lsp_wr_pos(dst, p1 + 7, l0, c1, sc) in
  let _c = buf_set_byte(dst, p2, 125) in
  p2 + 1 + ((_a + _b + _c) & 0);

/// Append DocumentSymbol JSON into mem+110592 (16 KiB scratch).
effect(mmap) fn lsp_docsym_item_step(pos:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in let cnt0 = buf_u64(mem, 24696) in let cnt = cnt0 > 32 ? 32 : (cnt0 < 0 ? 0 : cnt0) in
  let dst = mem + 110592 in let sc = mem + 384 in
  (i >= cnt || pos >= 15000) ? pos : (
    let se = mem + 73728 + i * 128 in let l0 = buf_u64(se, 8) in
    let c0 = buf_u64(se, 16) in let nlen0 = buf_u64(se, 24) in let nlen = nlen0 > 95 ? 95 : (nlen0 < 0 ? 0 : nlen0) in
    let p0 = i > 0 ? (let _u = buf_set_byte(dst, pos, 44) in pos + 1 + (_u & 0)) : pos in
    let _k0 = buf_set_u64(dst,p0,4189022123868430971)+buf_set_byte(dst,p0+8,34) in let _cp = lsp_copy_bytes(dst + p0 + 9, se + 32, nlen, cfg) in
    let p1 = p0 + 9 + nlen in let _k1 = buf_set_u64(dst,p1,2478227094008638498)+buf_set_byte(dst,p1+8,58) in
    let p2 = lsp_wr_dec(dst, p1 + 9, buf_u64(se, 0), sc) in let _k2 = buf_set_u64(dst,p2,2478500893716259372)+buf_set_byte(dst,p2+8,58) in
    let p3 = lsp_wr_range(dst, p2 + 9, l0, c0, c0 + nlen, sc) in
    let _k3 = lsp_p2(dst, p3, 8386658447326913068, 7306930284705771369) + buf_set_u64(dst,p3+16,14882) in
    let p4 = lsp_wr_range(dst, p3 + 18, l0, c0, c0 + nlen, sc) in let _k4 = buf_set_byte(dst, p4, 125) in
    p4 + 1 + ((_k0 + _cp + _k1 + _k2 + _k3 + _k4) & 0)
  );

/// Handle textDocument/documentSymbol for currently open document.
effect(mmap) fn lsp_req_id(buf:int, n:int, cfg:int, mem:int) -> int =
  let p_id = mem + 1552 in let _ki = buf_set_u64(p_id,0,249685109026) in
  let kid = lsp_find_key(buf, n, p_id, 5, cfg) in
  lsp_parse_u_after(buf, n, kid, 1, cfg);

/// Writes a framed JSON-RPC Content-Length header and id prefix to stdout.
effect(mmap, write) fn lsp_send_rpc_hdr(mem:int, req_id:int, blen:int) -> int =
  let sc = mem + 384 in let id_len = lsp_dec_len(req_id, sc) in
  let id_s = lsp_wr_dec(mem + 24704, 0, req_id, sc) in let _hd = lsp_send_hdr(mem + 2048, blen, sc) in
  let _b0 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
  let _b1 = sys_write(1, mem + 24704, id_len) in
  ((_hd+_b0+_b1+id_s) & 0) + id_len;

/// Scans for the CRLFCRLF header terminator offset within the stdio read buffer.
effect(mmap) fn lsp_find_hdr_end_step(pos:int, i:int, cfg:int) -> int =
  let b = buf_u64(cfg, 0) in let lim = buf_u64(cfg, 8) in
  let st = buf_u64(cfg, 16) in
  (st == 1 || pos + 3 >= lim) ? pos : (
    ((buf_u64(b, pos) & 4294967295) == 168626701)
      ? (let _u = buf_set_u64(cfg, 16, 1) in pos + (_u & 0))
      : (pos + 1 + (i & 0))
  );

/// Finds the end offset of a JSON-RPC header block in b[start..lim).
effect(mmap) fn lsp_find_hdr_end(b:int, start:int, lim:int, cfg:int) -> int =
  let _s = lsp_p2(cfg, 0, b, lim) + buf_set_u64(cfg, 16, 0) in let r = iterate(lsp_find_hdr_end_step, 256, start, cfg) in
  buf_u64(cfg, 16) == 1 ? r + (_s & 0) : -1;

/// Shared zero-libc JSON-RPC header + result body emitter (is_arr=1 wraps in [...], 0 sends raw object at mem+110592).
effect(mmap, write) fn lsp_emit_json_resp(mem:int, req_id:int, items_len:int, is_arr:int) -> int =
  let id_len = lsp_dec_len(req_id, mem + 384) in let blen = (is_arr == 1 ? 35 : 33) + id_len + items_len in
  let _h = lsp_send_rpc_hdr(mem, req_id, blen) in let _b2 = is_arr == 1 ? sys_write(1, ",\"result\":[", 11) : sys_write(1, ",\"result\":", 10) in
  let _b3 = items_len > 0 ? sys_write(1, mem + 110592, items_len) : 0 in
  let _b4 = is_arr == 1 ? sys_write(1, "]}", 2) : sys_write(1, "}", 1) in
  ((_h+_b2+_b3+_b4) & 0) + 1;

/// Shared JSON-RPC 2.0 error emitter (zero-libc). kind: 0=cannot rename, 1=invalid, 2=keyword, 3=conflict
effect(mmap, write) fn lsp_emit_json_err(mem:int, req_id:int, kind:int) -> int =
  let id_len = lsp_dec_len(req_id, mem + 384) in let mlen = kind == 0 ? 20 : (kind == 3 ? 25 : 24) in
  let _h = lsp_send_rpc_hdr(mem, req_id, 60 + id_len + mlen) in
  let _b2 = sys_write(1, ",\"error\":{\"code\":-32602,\"message\":\"", 35) in
  let _b3 = kind == 0 ? sys_write(1, "cannot rename symbol", 20) : (
            kind == 2 ? sys_write(1, "rename rejected: keyword", 24) : (
            kind == 3 ? sys_write(1, "rename rejected: conflict", 25) :
            sys_write(1, "rename rejected: invalid", 24))) in
  let _b4 = sys_write(1, "\"}}", 3) in
  ((_h+_b2+_b3+_b4) & 0) + 1;

/// Check whether identifier at (p, l) is a reserved GS keyword (single u64 load).
effect(mmap) fn lsp_is_gs_kw(p:int, l:int) -> int =
  let w = buf_u64(p, 0) in
  ((l == 2 && (w & 65535) == 28262) ||
   (l == 2 && (w & 65535) == 28265) ||
   (l == 2 && (w & 65535) == 26217) ||
   (l == 3 && (w & 16777215) == 7628140) ||
   (l == 3 && (w & 16777215) == 7172966) ||
   (l == 4 && (w & 4294967295) == 1702063205) ||
   (l == 4 && (w & 4294967295) == 1836412517) ||
   (l == 4 && (w & 4294967295) == 1701869940) ||
   (l == 5 && (w & 1099511627775) == 448345170285) ||
   (l == 6 && (w & 281474976710655) == 127970521019507) ||
   (l == 6 && (w & 281474976710655) == 128034844732777) ||
   (l == 6 && (w & 281474976710655) == 127970251794021) ||
   (l == 6 && (w & 281474976710655) == 121437875889522)) ? 1 : 0;

/// Validate rename: 0=ok, 1=invalid/empty, 2=keyword, 3=conflict in transitive table.
effect(mmap) fn lsp_validate_rename(mem:int, cfg:int, sym_ptr:int, slen:int, nn_ptr:int, nn_len:int) -> int =
  (slen <= 0 || nn_len <= 0) ? 1 : (
    (lsp_is_gs_kw(sym_ptr, slen) == 1 || lsp_is_gs_kw(nn_ptr, nn_len) == 1) ? 2 : (
      (lsp_find_trans_sym(nn_ptr, nn_len, cfg, mem) >= 0 || lsp_find_doc_sym(nn_ptr, nn_len, cfg, mem) >= 0) ? 3 : 0
    )
  );

/// Serializes active document symbols into a JSON documentSymbol array payload.
effect(mmap) fn lsp_build_doc_sym(mem:int, cfg:int) -> int =
  let cnt0 = buf_u64(mem, 24696) in
  let cnt = cnt0 > 32 ? 32 : (cnt0 < 0 ? 0 : cnt0) in
  let _c0 = buf_set_u64(cfg, 48, mem) in
  cnt > 0 ? (iterate(lsp_docsym_item_step, cnt, 0, cfg) + (_c0 & 0)) : (_c0 & 0);

/// Handles textDocument/documentSymbol requests using the active document cache.
effect(mmap, write) fn lsp_handle_doc_sym(buf:int, n:int, mem:int) -> int =
  let cfg = mem + 256 in let req_id = lsp_req_id(buf, n, cfg, mem) in
  let items_len = lsp_build_doc_sym(mem, cfg) in
  let _r = lsp_emit_json_resp(mem, req_id, items_len, 1) in
  (_r & 0) + 1;

/// Encodes one indexed symbol into LSP semantic token delta integers.
effect(mmap) fn lsp_semtok_step(pos:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in let cnt = buf_u64(mem, 24696) in
  (i >= cnt || pos > 15200) ? pos : (
    let ent = mem + 73728 + i * 128 in let kind = buf_u64(ent, 0) in
    let line = buf_u64(ent, 8) in let col = buf_u64(ent, 16) in
    let nlen = buf_u64(ent, 24) in let pl = buf_u64(cfg, 56) in
    let pc = buf_u64(cfg, 64) in let dl = line - pl in
    let dc = dl == 0 ? (col - pc) : col in let tt = kind == 23 ? 0 : (kind == 13 ? 1 : 2) in
    let dst = mem + 110592 in let sc = mem + 384 in
    let p0 = i > 0 ? (buf_set_byte(dst, pos, 44) & 0) + pos + 1 : pos in let p1 = lsp_wr_dec(dst, p0, dl, sc) in
    let p2 = lsp_wr_dec(dst, p1 + 1, dc, sc) + (buf_set_byte(dst, p1, 44) & 0) in let p3 = lsp_wr_dec(dst, p2 + 1, nlen, sc) + (buf_set_byte(dst, p2, 44) & 0) in
    let p4 = lsp_wr_dec(dst, p3 + 1, tt, sc) + (buf_set_byte(dst, p3, 44) & 0) in let _c5 = buf_set_u64(dst, p4, 12332) in
    let _sv = lsp_p2(cfg, 56, line, col) in
    p4 + 2 + ((_c5 + _sv) & 0)
  );

/// Builds the semanticTokens data array JSON payload for the active document.
effect(mmap) fn lsp_build_semtok(mem:int, cfg:int) -> int =
  let dst = mem + 110592 in let cnt0 = buf_u64(mem, 24696) in let cnt = cnt0 > 32 ? 32 : (cnt0 < 0 ? 0 : cnt0) in
  let _k0 = buf_set_u64(dst, 0, 4189017755886035579) in let _k1 = buf_set_byte(dst, 8, 91) in
  let _c0 = lsp_p2(cfg, 48, mem, 0) + buf_set_u64(cfg, 64, 0) in let p1 = cnt > 0 ? iterate(lsp_semtok_step, cnt, 9, cfg) : 9 in
  let _ke = buf_set_u64(dst, p1, 32093) in
  p1 + 2 + ((_k0 + _k1 + _c0 + _ke) & 0);

// --- gs_lsp 5.0: incremental semanticTokens/full/delta + resultId cache (mem+884736) ---
// meta@884736: +0 next_id, +8 cur_id, +16 cur_cnt, +24 last_start, +32 last_del, +40 last_ins, +48 last_mode(0=full,1=delta)
// prev_data@884800 (u64[256]), cur_data@888896 (u64[256]), scratch@892992
/// Encodes one symbol entry into the current semantic token integer array.
effect(mmap) fn lsp_st_fill_step(acc:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in let cnt = buf_u64(mem, 24696) in
  let c = cnt > 32 ? 32 : cnt in
  i >= c ? acc : (
    let ent = mem + 73728 + i * 128 in let kind = buf_u64(ent, 0) in
    let line = buf_u64(ent, 8) in let col = buf_u64(ent, 16) in
    let nlen = buf_u64(ent, 24) in let pl = buf_u64(cfg, 56) in
    let pc = buf_u64(cfg, 64) in let dl = line - pl in
    let dc = dl == 0 ? (col - pc) : col in let tt = kind == 23 ? 0 : (kind == 13 ? 1 : 2) in
    let o = mem + 888896 + i * 40 in let _w0 = lsp_p4(o, 0, dl, dc, nlen, tt) + buf_set_u64(o, 32, 0) in
    let _sv = lsp_p2(cfg, 56, line, col) in
    (acc + 5) + ((_w0 + _sv) & 0)
  );

/// Populates the current semantic token array buffer from the active symbol table.
effect(mmap) fn lsp_st_fill_cur(mem:int, cfg:int) -> int =
  let cnt0 = buf_u64(mem, 24696) in let cnt = cnt0 > 32 ? 32 : cnt0 in
  let _c0 = lsp_p2(cfg, 48, mem, 0) + buf_set_u64(cfg, 64, 0) in
  cnt > 0 ? (iterate(lsp_st_fill_step, cnt, 0, cfg) + (_c0 & 0)) : 0;

/// Computes the common prefix length between previous and current semantic token arrays.
effect(mmap) fn lsp_st_pref_step(acc:int, i:int, mem:int) -> int =
  (acc & 1) != 0 ? acc : (
    buf_u64(mem + 884800, i * 8) == buf_u64(mem + 888896, i * 8)
      ? ((i + 1) << 1)
      : ((i << 1) | 1)
  );

/// Computes the common suffix length between previous and current semantic token arrays.
effect(mmap) fn lsp_st_suff_step(acc:int, i:int, st:int) -> int =
  (acc & 1) != 0 ? acc : (
    let mem = buf_u64(st, 0) in let pc = buf_u64(st, 8) in
    let cc = buf_u64(st, 16) in
    buf_u64(mem + 884800, (pc - 1 - i) * 8) == buf_u64(mem + 888896, (cc - 1 - i) * 8)
      ? ((i + 1) << 1)
      : ((i << 1) | 1)
  );

/// Serializes one semantic token integer element into a JSON array buffer.
effect(mmap) fn lsp_st_wr_arr_step(pos:int, i:int, st:int) -> int =
  let dst = buf_u64(st, 0) in let arr = buf_u64(st, 8) in
  let off = buf_u64(st, 16) in let sc = buf_u64(st, 24) in
  pos > 15200 ? pos : (
    let p0 = i > 0 ? (buf_set_byte(dst, pos, 44) & 0) + pos + 1 : pos in
    lsp_wr_dec(dst, p0, buf_u64(arr, (off + i) * 8), sc)
  );

/// Commits the current semantic token array and resultId as the previous baseline.
effect(mmap) fn lsp_st_commit_prev(mem:int, cfg:int, rid:int, ccnt:int) -> int =
  let cc = ccnt > 256 ? 256 : (ccnt < 0 ? 0 : ccnt) in let _cp = cc > 0 ? lsp_copy_bytes(mem + 884800, mem + 888896, cc * 8, cfg) : 0 in
  lsp_p2(mem, 884736, rid, rid) + buf_set_u64(mem, 884752, cc) + (_cp & 0);

/// Builds a full semanticTokens response payload with a fresh resultId.
effect(mmap) fn lsp_build_semtok_full_id(mem:int, cfg:int) -> int =
  let dst = mem + 110592 in let sc = mem + 384 in
  let ccnt = lsp_st_fill_cur(mem, cfg) in let rid = buf_u64(mem, 884736) + 1 in
  let _h = lsp_p2(dst, 0, 8389209344368059003, 147004220489) in let p1 = lsp_wr_dec(dst, 13, rid, sc) in
  let _d = buf_set_u64(dst, p1, 2477389231671094306) + buf_set_u64(dst, p1 + 8, 23354) in let st = mem + 892992 in
  let _s = lsp_p4(st, 0, dst, mem + 888896, 0, sc) in
  let p2 = ccnt > 0 ? iterate(lsp_st_wr_arr_step, ccnt, p1 + 10 + ((_h + _d + _s) & 0), st) : (p1 + 10 + ((_h + _d + _s) & 0)) in
  let _t = buf_set_u64(dst, p2, 32093) in let _cm = lsp_st_commit_prev(mem, cfg, rid, ccnt) + lsp_p4(mem, 884760, 0, 0, ccnt, 0) in
  (p2 + 2) + ((_t + _cm) & 0);

/// Builds a semanticTokens/full/delta edit payload against prev_rid.
effect(mmap) fn lsp_build_semtok_delta_id(mem:int, cfg:int, prev_rid:int) -> int =
  let cur_id = buf_u64(mem, 884744) in
  (prev_rid <= 0 || cur_id <= 0 || prev_rid != cur_id) ? lsp_build_semtok_full_id(mem, cfg) : (
    let dst = mem + 110592 in let sc = mem + 384 in
    let pcnt = buf_u64(mem, 884752) in let ccnt = lsp_st_fill_cur(mem, cfg) in
    let min_c = pcnt < ccnt ? pcnt : ccnt in let pref = min_c > 0 ? (iterate(lsp_st_pref_step, min_c, 0, mem) >> 1) : 0 in
    let rem_min = (pcnt - pref) < (ccnt - pref) ? (pcnt - pref) : (ccnt - pref) in let sst = mem + 892992 in
    let _ss = lsp_p4(sst, 0, mem, pcnt, ccnt, 0) in let suff = rem_min > 0 ? ((iterate(lsp_st_suff_step, rem_min, 0, sst) + (_ss & 0)) >> 1) : 0 in
    let del_c = pcnt - pref - suff in let ins_c = ccnt - pref - suff in
    let rid = buf_u64(mem, 884736) + 1 in let _h = lsp_p2(dst, 0, 8389209344368059003, 147004220489) in
    let p1 = lsp_wr_dec(dst, 13, rid, sc) in let _e = buf_set_u64(dst, p1, 8319390291574533154) + buf_set_u64(dst, p1 + 8, 5978658) in
    let p_end = (del_c == 0 && ins_c == 0) ? (p1 + 11) : (
      let _sh = buf_set_u64(dst, p1 + 11, 2482735057479082619) + buf_set_byte(dst, p1 + 19, 58) in let q1 = lsp_wr_dec(dst, p1 + 20, pref, sc) + (_sh & 0) in
      let _dc = lsp_p2(dst, q1, 7310579611361092140, 16363432113958723) in let q2 = lsp_wr_dec(dst, q1 + 15, del_c, sc) + (_dc & 0) in
      let _da = buf_set_u64(dst, q2, 4189017755886035500) + buf_set_byte(dst, q2 + 8, 91) in let _as = lsp_p4(sst, 0, dst, mem + 888896, pref, sc) in
      let q3 = ins_c > 0 ? iterate(lsp_st_wr_arr_step, ins_c, q2 + 9 + ((_da + _as) & 0), sst) : (q2 + 9 + ((_da + _as) & 0)) in
      let _ec = buf_set_u64(dst, q3, 32093) in
      (q3 + 2) + (_ec & 0)
    ) in
    let _t = buf_set_u64(dst, p_end, 32093) in let _cm = lsp_st_commit_prev(mem, cfg, rid, ccnt) + lsp_p4(mem, 884760, pref, del_c, ins_c, 1) in
    (p_end + 2) + ((_h + _e + _t + _cm) & 0)
  );

/// Parses previousResultId from a semanticTokens/full/delta request body.
effect(mmap) fn lsp_parse_prev_rid(buf:int, n:int, cfg:int, mem:int) -> int =
  let pk = mem + 1472 in let _kp = lsp_p2(pk, 0, 8462098182081507362, 5292974713770168947) + buf_set_u64(pk, 16, 8804) in
  let kp0 = lsp_find_key(buf, n, pk, 18, cfg) + (_kp & 0) in let kp1 = (kp0 >= 0 && kp0 < n) ? lsp_skip_ws(buf, kp0, n, cfg) : -1 in
  let kp2 = (kp1 >= 0 && kp1 < n && buf_byte(buf, kp1) == 58) ? lsp_skip_ws(buf, kp1 + 1, n, cfg) : -1 in
  let kp = (kp2 >= 0 && kp2 < n && buf_byte(buf, kp2) == 34) ? (kp2 + 1) : kp2 in
  kp >= 0 ? lsp_parse_u_after(buf, n, kp, 0, cfg) : -1;

/// Handles textDocument/semanticTokens/full and delta requests.
effect(mmap, write) fn lsp_handle_semtok(buf:int, n:int, delta_mode:int, mem:int) -> int =
  let cfg = mem + 256 in let req_id = lsp_req_id(buf, n, cfg, mem) in
  let blen = delta_mode == 1 ? lsp_build_semtok_delta_id(mem, cfg, lsp_parse_prev_rid(buf, n, cfg, mem)) : lsp_build_semtok_full_id(mem, cfg) in
  (lsp_emit_json_resp(mem, req_id, blen, 0) & 0) + 1;

/// Handle textDocument/didOpen, textDocument/didSave, or textDocument/didChange notification on stdio.
/// Auto-preload transitive imports into symbol cache on didOpen/didChange.
effect(mmap, openat, read, close) fn lsp_preload_imp_step(acc:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in let ic = buf_u64(mem, 20472) in
  i >= ic ? acc : (
    let ent = mem + 20480 + i * 256 in
    acc + (lsp_load_trans_syms(ent, cfg, mem) & 0)
  );

/// Preloads transitive imports for the active document into the symbol index.
effect(mmap, openat, read, close) fn lsp_preload_all_imps(cfg:int, mem:int) -> int =
  let ic = buf_u64(mem, 20472) in let _c = buf_set_u64(cfg, 48, mem) in
  ic > 0 ? (iterate(lsp_preload_imp_step, ic, 0, cfg) + (_c & 0)) : (_c & 0);

// --- gs_lsp 4.8: 4-slot x 64 KiB LRU document store (mem+524288 meta, +524352 descs, +528384 bufs) ---
/// Updates the rolling URI hash with one byte from the URI buffer.
effect(mmap) fn lsp_uri_hash_step(h:int, i:int, cfg:int) -> int =
  let p = buf_u64(cfg, 0) in let b = buf_byte(p, i) in
  ((h ^ b) * 1099511628211) & 9223372036854775807;

/// Computes a 64-bit hash for a document URI slice.
effect(mmap) fn lsp_uri_hash(p:int, len:int, cfg:int) -> int =
  len <= 0 ? 0 : (
    let _s = buf_set_u64(cfg, 0, p) in let h = iterate(lsp_uri_hash_step, len, 1469598103934665603, cfg) + (_s & 0) in
    h == 0 ? 1 : h
  );

/// Checks LRU cache slot i for a matching document URI.
effect(mmap) fn lsp_doc_lru_find_step(found:int, i:int, st:int) -> int =
  found >= 0 ? found : (
    let mem = buf_u64(st, 0) in let h = buf_u64(st, 8) in
    let ulen = buf_u64(st, 16) in let uptr = buf_u64(st, 24) in
    let cfg = buf_u64(st, 32) in let d = mem + 524352 + i * 320 in
    let dl = buf_u64(d, 24) in
    (dl == ulen && buf_u64(d, 0) == h && lsp_xf_uri_eq(d + 32, dl, uptr, ulen, cfg) == 1) ? i : -1
  );

/// Returns the LRU cache slot index matching the given URI, or -1 if absent.
effect(mmap) fn lsp_doc_lru_find(mem:int, cfg:int, uptr:int, ulen:int) -> int =
  let ul = ulen > 250 ? 250 : ulen in
  ul <= 0 ? -1 : (
    let h = lsp_uri_hash(uptr, ul, cfg) in let st = mem + 524000 in
    let _s = lsp_p4(st, 0, mem, h, ul, uptr) + buf_set_u64(st, 32, cfg) in
    iterate(lsp_doc_lru_find_step, 4, -1, st) + (_s & 0)
  );

/// Tracks the least-recently-used document slot during eviction selection.
effect(mmap) fn lsp_doc_lru_pick_step(best:int, i:int, mem:int) -> int =
  let d = mem + 524352 + i * 320 in let dl = buf_u64(d, 24) in
  let lu = buf_u64(d, 16) in let bd = mem + 524352 + best * 320 in
  let bdl = buf_u64(bd, 24) in let blu = buf_u64(bd, 16) in
  (bdl == 0) ? best : ((dl == 0) ? i : (lu < blu ? i : best));

/// Tracks the maximum LRU timestamp counter across document cache slots.
effect(mmap) fn lsp_doc_lru_mru_step(best:int, i:int, mem:int) -> int =
  let d = mem + 524352 + i * 320 in let dl = buf_u64(d, 24) in
  let lu = buf_u64(d, 16) in
  dl == 0 ? best : (
    best < 0 ? i : (
      let bd = mem + 524352 + best * 320 in
      lu > buf_u64(bd, 16) ? i : best
    )
  );

// gs_lsp 4.9: per-slot cached local symbol table (d+288 sym_valid, d+296 sym_cnt, mem+790528+s*4096)
/// Persists the active document text and symbol index into its assigned LRU slot.
effect(mmap) fn lsp_doc_lru_save_active(mem:int, cfg:int) -> int =
  let ul = buf_u64(mem, 471296) in
  ul <= 0 ? 0 : (
    let ul_c = ul > 250 ? 250 : ul in let dlen0 = buf_u64(mem, 26608) in
    let dlen = dlen0 > 65535 ? 65535 : dlen0 in let sc0 = buf_u64(mem, 24696) in
    let sc = sc0 > 32 ? 32 : sc0 in let up = mem + 471040 in
    let h = lsp_uri_hash(up, ul_c, cfg) in let found = lsp_doc_lru_find(mem, cfg, up, ul_c) in
    let slot = found >= 0 ? found : iterate(lsp_doc_lru_pick_step, 4, 0, mem) in let tick = buf_u64(mem, 524288) + 1 in
    let _st = lsp_p2(mem, 524288, tick, slot) in let st_id = buf_u64(mem, 884744) in
    let stc0 = buf_u64(mem, 884752) in let stc = stc0 > 256 ? 256 : (stc0 < 0 ? 0 : stc0) in
    let d = mem + 524352 + slot * 320 in let _dh = lsp_p4(d, 0, h, dlen, tick, ul_c) + lsp_p4(d, 288, 1, sc, st_id, stc) in
    let _cu = lsp_copy_bytes(d + 32, up, ul_c, cfg) in let _cd = dlen > 0 ? lsp_copy_bytes(mem + 528384 + slot * 65536, mem + 196608, dlen, cfg) : 0 in
    let _cs = sc > 0 ? lsp_copy_bytes(mem + 790528 + slot * 4096, mem + 73728, sc * 128, cfg) : 0 in
    let _ct = (st_id > 0 && stc > 0) ? lsp_copy_bytes(mem + 901120 + slot * 4096, mem + 884800, stc * 8, cfg) : 0 in
    slot + ((_st + _dh + _cu + _cd + _cs + _ct) & 0)
  );

/// Restores document text and cached symbol index from LRU slot into active buffers.
effect(mmap) fn lsp_doc_lru_load_slot(mem:int, cfg:int, slot:int, reidx:int) -> int =
  let d = mem + 524352 + slot * 320 in let ul = buf_u64(d, 24) in
  let dlen = buf_u64(d, 8) in let sv = buf_u64(d, 288) in
  let sc0 = buf_u64(d, 296) in let sc = sc0 > 32 ? 32 : sc0 in
  let tick = buf_u64(mem, 524288) + 1 in let _st = lsp_p2(mem, 524288, tick, slot) + buf_set_u64(d, 16, tick) in
  let _cu = ul > 0 ? (lsp_copy_bytes(mem + 471040, d + 32, ul, cfg) + buf_set_u64(mem, 471296, ul)) : buf_set_u64(mem, 471296, 0) in
  let _cd = dlen > 0 ? lsp_copy_bytes(mem + 196608, mem + 528384 + slot * 65536, dlen, cfg) : 0 in let st_id = buf_u64(d, 304) in
  let stc0 = buf_u64(d, 312) in let stc = stc0 > 256 ? 256 : (stc0 < 0 ? 0 : stc0) in
  let _ct = lsp_p2(mem, 884744, st_id, stc) + ((st_id > 0 && stc > 0) ? lsp_copy_bytes(mem + 884800, mem + 901120 + slot * 4096, stc * 8, cfg) : 0) in
  let _cl = buf_set_u64(mem, 26608, dlen) + (_ct & 0) in
  let _ri = sv == 1
    ? (buf_set_u64(mem, 24696, sc) + (sc > 0 ? lsp_copy_bytes(mem + 73728, mem + 790528 + slot * 4096, sc * 128, cfg) : 0))
    : ((reidx == 1 && dlen > 0)
      ? (let n = lsp_index_doc_raw(mem + 196608, dlen, cfg, mem) in
         let ns0 = buf_u64(mem, 24696) in let ns = ns0 > 32 ? 32 : ns0 in
         let _rc = buf_set_u64(mem, 524304, buf_u64(mem, 524304) + 1) in let _sv = lsp_p2(d, 288, 1, ns) in
         let _cs = ns > 0 ? lsp_copy_bytes(mem + 790528 + slot * 4096, mem + 73728, ns * 128, cfg) : 0 in
         n + ((_rc + _sv + _cs) & 0))
      : 0) in
  1 + ((_st + _cu + _cd + _cl + _ri) & 0);

/// Activates the requested document URI in the 4-slot LRU cache, reindexing if needed.
effect(mmap) fn lsp_doc_lru_activate(mem:int, cfg:int, uptr:int, ulen:int, reidx:int) -> int =
  let ul = ulen > 250 ? 250 : ulen in
  ul <= 0 ? 0 : (
    let cur_ul = buf_u64(mem, 471296) in let same = (cur_ul == ul && lsp_xf_uri_eq(mem + 471040, cur_ul, uptr, ul, cfg) == 1) ? 1 : 0 in
    same == 1 ? 0 : (
      let _sv = lsp_doc_lru_save_active(mem, cfg) in let found = lsp_doc_lru_find(mem, cfg, uptr, ul) in
      (found >= 0 ? lsp_doc_lru_load_slot(mem, cfg, found, reidx) : lsp_p2(mem, 884744, 0, 0)) + (_sv & 0)
    )
  );

/// Evicts and clears the matching document URI entry from the LRU cache.
effect(mmap) fn lsp_doc_lru_close(mem:int, cfg:int, uptr:int, ulen:int) -> int =
  let ul = ulen > 250 ? 250 : ulen in let found = ul > 0 ? lsp_doc_lru_find(mem, cfg, uptr, ul) : -1 in
  found < 0 ? 0 : (
    let d = mem + 524352 + found * 320 in let _cl = lsp_p4(d, 0, 0, 0, 0, 0) + lsp_p4(d, 288, 0, 0, 0, 0) in
    let cur_ul = buf_u64(mem, 471296) in let was_act = (cur_ul == ul && lsp_xf_uri_eq(mem + 471040, cur_ul, uptr, ul, cfg) == 1) ? 1 : 0 in
    was_act == 0 ? (1 + (_cl & 0)) : (
      let nxt = iterate(lsp_doc_lru_mru_step, 4, -1, mem) + (_cl & 0) in
      nxt >= 0 ? lsp_doc_lru_load_slot(mem, cfg, nxt, 1) : (
        let _cz = buf_set_u64(mem, 471296, 0) + buf_set_u64(mem, 26608, 0) + buf_set_u64(mem, 24696, 0) + lsp_p2(mem, 884744, 0, 0) in
        1 + (_cz & 0)
      )
    )
  );

// --- gs_lsp 4.3: incremental textDocument/didChange range splice (mem+462848 repl, mem+466944 tail) ---
/// Converts a 0-based (line, character) position to a byte offset in doc.
effect(mmap) fn lsp_pos_off(doc:int, ulen:int, ln:int, ch:int, cfg:int) -> int =
  let _c = lsp_p4(cfg, 0, doc, 0, ulen, ln) in let off0 = (iterate(lsp_line_off_step, ulen + 1, 0, cfg) >> 17) + (_c & 0) in
  let off1 = off0 + ch in
  off1 > ulen ? ulen : (off1 < 0 ? 0 : off1);

/// Applies an incremental LSP range contentChange edit to the active document buffer.
effect(mmap) fn lsp_apply_range_edit(buf:int, n_tlen:int, kr:int, kt:int, cfg:int, mem:int) -> int =
  let n = n_tlen >> 32 in let tlen = n_tlen & 4294967295 in
  let doc = mem + 196608 in let ulen = buf_u64(mem, 26608) in
  let p_st = mem + 1440 in let p_en = mem + 1448 in
  let p_ln = mem + 1456 in let p_ch = mem + 1464 in
  let _pk = lsp_p4(p_st, 0, 4189038638018097954, 63919388255522, 16363367688662050, 8386654074982392610) + buf_set_u64(p_ch, 8, 975336037) in
  let sub = buf + kr in let sn = n - kr in
  let ks = lsp_find_key(sub, sn, p_st, 8, cfg) + (_pk & 0) in let ke = lsp_find_key(sub, sn, p_en, 6, cfg) in
  (ks < 0 || ke < 0) ? 0 : (
    let l0 = lsp_parse_u_after(sub + ks, ke - ks, lsp_find_key(sub + ks, ke - ks, p_ln, 7, cfg), 0, cfg) in
    let c0 = lsp_parse_u_after(sub + ks, ke - ks, lsp_find_key(sub + ks, ke - ks, p_ch, 12, cfg), 0, cfg) in
    let l1 = lsp_parse_u_after(sub + ke, sn - ke, lsp_find_key(sub + ke, sn - ke, p_ln, 7, cfg), 0, cfg) in
    let c1 = lsp_parse_u_after(sub + ke, sn - ke, lsp_find_key(sub + ke, sn - ke, p_ch, 12, cfg), 0, cfg) in let o0 = lsp_pos_off(doc, ulen, l0, c0, cfg) in
    let o1b = lsp_pos_off(doc, ulen, l1, c1, cfg) in let o1 = o1b < o0 ? o0 : o1b in
    let rbuf = mem + 462848 in let tbuf = mem + 466944 in
    let _u0 = lsp_p2(cfg, 0, buf + kt, rbuf) + buf_set_u64(cfg, 16, tlen > 4000 ? 4000 : tlen) in
    let rlen = tlen > 0 ? ((iterate(lsp_unesc_step, tlen > 4000 ? 4000 : tlen, 0, cfg) + (_u0 & 0)) >> 1) : 0 in let tail_l = ulen > o1 ? (ulen - o1) : 0 in
    let _ct = tail_l > 0 ? lsp_copy_bytes(tbuf, doc + o1, tail_l, cfg) : 0 in let _cr = rlen > 0 ? lsp_copy_bytes(doc + o0, rbuf, rlen, cfg) : 0 in
    let new_l0 = o0 + rlen + tail_l in let new_l = new_l0 > 65535 ? 65535 : new_l0 in
    let _cb = tail_l > 0 ? lsp_copy_bytes(doc + o0 + rlen, tbuf, tail_l, cfg) : 0 in
    lsp_index_doc_raw(doc, new_l, cfg, mem) + ((_ct + _cr + _cb) & 0) + 1
  );

/// Dispatches didOpen, didChange, didSave, and didClose notifications.
effect(mmap, openat, read, close, write) fn lsp_handle_doc_notif(buf:int, n:int, cfg:int, mem:int) -> int =
  let p_uri = mem + 1280 in let p_txt = mem + 1296 in
  let _u0 = buf_set_u64(p_uri,0,9634068680570146) in let _u1 = buf_set_u64(p_txt,0,2466321629570233378) in
  let ku = lsp_find_key(buf, n, p_uri, 7, cfg) in let ulen = lsp_str_len_q(buf, n, ku, cfg) in
  let ulen_c = (ku >= 0 && ulen > 0) ? (ulen > 250 ? 250 : ulen) : 0 in
  let _suri = ulen_c > 0 ? (lsp_copy_bytes(mem + 471040, buf + ku, ulen_c, cfg) + buf_set_u64(mem, 471296, ulen_c)) : 0 in
  let kt = lsp_find_key(buf, n, p_txt, 8, cfg) in let tlen = lsp_str_len_esc(buf, n, kt, cfg) in
  let p_rng = mem + 1312 in let _pr = buf_set_u64(p_rng, 0, 4189022098315899426) in
  let kr = lsp_find_key(buf, n, p_rng, 8, cfg) + (_pr & 0) in
  let _rng_ok = (kr >= 0 && kt >= 0 && buf_u64(mem, 26608) > 0) ? lsp_apply_range_edit(buf, (((n) << 32) | ((tlen) & 4294967295)), kr, kt, cfg, mem) : 0 in
  let _idx = _rng_ok > 0 ? 0 : ((kt >= 0 && tlen > 0) ? lsp_index_doc(buf + kt, tlen, cfg, mem) : 0) in let _lsv = lsp_doc_lru_save_active(mem, cfg) in
  let _pl = (kt >= 0 && tlen > 0) ? lsp_preload_all_imps(cfg, mem) : 0 + (_lsv & 0) in let d_unesc_len = buf_u64(mem, 26608) in
  let d_ptr = (_rng_ok > 0 || d_unesc_len > 0) ? (mem + 196608) : (buf + kt) in
  let d_len = (_rng_ok > 0 || d_unesc_len > 0) ? d_unesc_len : tlen in
  let brk_sc = mem + 925696 in let brk_out = mem + 942384 in
  let brk_ec = d_len > 0 ? lsp_brk_diag(d_ptr, d_len, brk_out, brk_sc) : 0 in
  let diag = d_len > 0 ? lsp_diagnose(d_ptr, d_len) : 0 in
  let mb = mem + 1360 in
  let _m0 = (brk_ec == 0 && (diag & 2) != 0) ? (buf_set_u64(mb,0,7306074899287797606) + lsp_p2(mb, 0 + 8, 8101799204226277486, 7812726531950145125)) : 0 in
  let dcode = brk_ec != 0 ? 103 : ((diag & 2) != 0 ? 102 : 0) in
  let dline0 = brk_ec != 0 ? buf_u64(brk_sc, 72) : 0 in
  let dcol0 = brk_ec != 0 ? buf_u64(brk_sc, 80) : 0 in
  let dmsg_ptr = brk_ec != 0 ? brk_out : mb in
  let dmlen = brk_ec != 0 ? buf_u64(brk_sc, 88) : ((diag & 2) != 0 ? 24 : 0) in
  let _keep = ((_u0 + _u1 + _m0 + _idx + _pl) & 0) +
    buf_set_u64(mem, 1216, buf + ku) + lsp_p4(mem, 1224, ulen, dcode, dline0, dcol0) + lsp_p2(mem, 1256, dmsg_ptr, dmlen) + buf_set_u64(mem, 1272, 0) + buf_set_u64(mem, 458760, 0) in
  lsp_emit_diag_frame(mem) + (_keep & 0);

/// Advances byte offset while tracking line and column counts during position lookup.
effect(mmap) fn lsp_line_off_step(st:int, i:int, cfg:int) -> int =
  let cur_l = st & 65535 in let found = (st >> 16) & 1 in
  let off = st >> 17 in let target = buf_u64(cfg, 24) in
  found != 0 ? st : (
    cur_l >= target ? ((off << 17) | (1 << 16) | cur_l) : (
      let b = buf_u64(cfg, 0) in let lim = buf_u64(cfg, 16) in
      off >= lim ? ((off << 17) | (1 << 16) | cur_l) : (
        let c = buf_byte(b, off) in
        c == 10 ? (((off + 1) << 17) | (cur_l + 1)) : (((off + 1) << 17) | cur_l)
      )
    )
  );

/// Searches the symbol index table entry i for a matching symbol name.
effect(mmap) fn lsp_idx_find_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let mem = buf_u64(cfg, 48) in let cnt = buf_u64(mem, 20472) in
    i >= cnt ? -1 : (
      let ent = mem + 20480 + i * 256 in let alen = buf_u64(ent, 0) in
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
  let p_ln = mem + 1440 in let p_ch = mem + 1456 in
  let _k0 = buf_set_u64(p_ln,0,16363367688662050) in let _k1 = lsp_p2(p_ch, 0, 8386654074982392610, 975336037) in
  let kl = lsp_find_key(buf, n, p_ln, 7, cfg) in let kc = lsp_find_key(buf, n, p_ch, 12, cfg) in
  let line = lsp_parse_u_after(buf, n, kl, 0, cfg) in let ch = lsp_parse_u_after(buf, n, kc, 0, cfg) in
  let doc = mem + 196608 in let dlen = buf_u64(mem, 26608) in
  let _l0 = buf_set_u64(cfg, 0, doc) + lsp_p2(cfg, 16, dlen, line) in let loff = (iterate(lsp_line_off_step, dlen + 1, 0, cfg) + (_l0 & 0)) >> 17 in
  let pos = loff + ch in let p_s = (pos > 0 && pos <= dlen && lsp_is_ident(buf_byte(doc, pos - 1)) == 1) ? pos - 1 : pos in
  // Check if cursor is on/right after '.' (alias. or alias.sym)
  let p_dot = (p_s > 0 && p_s < dlen && buf_byte(doc, p_s) == 46) ? p_s : -1 in let _u0 = buf_set_u64(cfg, 0, doc) + buf_set_u64(cfg, 16, dlen) in
  let cur_start = p_dot >= 0 ? p_dot : (iterate(lsp_scan_id_back_step, 64, p_s << 1, cfg) + (_u0 & 0)) >> 1 in
  let cur_end = p_dot >= 0 ? p_dot : (iterate(lsp_scan_id_step, 64, cur_start << 1, cfg) + (_u0 & 0)) >> 1 in
  // If preceded by '.', then alias is before '.' and current token is symbol!
  let has_dot_before = (cur_start > 0 && buf_byte(doc, cur_start - 1) == 46) ? 1 : 0 in let a_end = has_dot_before == 1 ? (cur_start - 1) : cur_end in
  let a_start = has_dot_before == 1 ? ((iterate(lsp_scan_id_back_step, 64, a_end << 1, cfg) + (_u0 & 0)) >> 1) : cur_start in let a_len = a_end - a_start in
  // If current token is followed by '.', capture sym after '.'
  let has_dot_after = (has_dot_before == 0 && cur_end < dlen && buf_byte(doc, cur_end) == 46) ? 1 : 0 in
  let s_start = has_dot_before == 1 ? cur_start : (has_dot_after == 1 ? cur_end + 1 : cur_start) in
  let s_end = (has_dot_before == 1 || has_dot_after == 1) ? ((iterate(lsp_scan_id_step, 64, s_start << 1, cfg) + (_u0 & 0)) >> 1) : cur_end in
  let s_len = s_end > s_start ? (s_end - s_start > 63 ? 63 : s_end - s_start) : 0 in
  let _sc = s_len > 0 ? lsp_copy_bytes(mem + 24584, doc + s_start, s_len, cfg) : 0 in let _sl = buf_set_u64(mem, 24648, s_len) in
  let cnt = buf_u64(mem, 20472) in
  let idx = (a_len <= 0 || cnt <= 0) ? -1 : (
    let _f0 = buf_set_u64(cfg, 32, doc + a_start) + lsp_p2(cfg, 40, a_len, mem) in
    iterate(lsp_idx_find_step, cnt, -1, cfg) + (_f0 & 0)
  ) in
  let _r = buf_set_u64(mem, 24576, idx) in
  idx + ((_k0 + _k1 + _sc + _sl + _r) & 0);

/// Handle textDocument/definition (mode=0) or textDocument/hover (mode=1).
/// --- gs_lsp 3.1: read-only live atlas TSV index (evolution/atlas-symbols.tsv fallback) ---
/// Open live atlas TSV index file (kind=0 symbols, else callers) with fallback path.
effect(mmap, openat) fn lsp_atlas_open(mem:int, kind:int) -> int =
  let p = mem + 127000 in let r16 = kind == 0 ? 3347138173714921843 : 3347144728002716003 in
  let _w0 = lsp_p4(p, 0, 8028075858443859557, 3275068472465370990, r16, 7762804) in let fd0 = sys_openat(-100, p, 655360, 0) + (_w0 & 0) in
  fd0 >= 0 ? fd0 : (
    let a16 = kind == 0 ? 8026097854318474081 : 7308335460847022945 in let a24 = kind == 0 ? 130238242517868 : 130238242517874 in
    let _w1 = lsp_p4(p, 0, 7091318039309809199, 7814978109571295023, a16, a24) in
    sys_openat(-100, p, 655360, 0) + (_w1 & 0)
  );

/// Compares one byte of an atlas TSV symbol field against the query string.
effect(mmap) fn lsp_atlas_eq_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (buf_byte(buf_u64(cfg, 0), buf_u64(cfg, 16) + i) == buf_byte(buf_u64(cfg, 24), i) ? 1 : 0);

/// Accumulates one ASCII digit while parsing an unsigned integer from an atlas line.
effect(mmap) fn lsp_atlas_parse_u_step(acc:int, i:int, cfg:int) -> int =
  let buf = buf_u64(cfg, 0) in let lim = buf_u64(cfg, 8) in
  let p = acc & 65535 in let v = acc >> 16 in
  p >= lim ? acc : (
    let c = buf_byte(buf, p) in
    (c >= 48 && c <= 57) ? (((v * 10 + (c - 48)) << 16) | (p + 1)) : (acc | (lim & 0))
  );

/// Finds the next occurrence of a delimiter byte within an atlas line slice.
effect(mmap) fn lsp_atlas_find_byte_step(pos:int, i:int, cfg:int) -> int =
  pos >= 0 ? pos : (
    let buf = buf_u64(cfg, 0) in let lim = buf_u64(cfg, 8) in
    let st = buf_u64(cfg, 16) in let ch = buf_u64(cfg, 24) in
    let p = st + i in
    p >= lim ? -1 : (buf_byte(buf, p) == ch ? p : -1)
  );

/// Locates the next colon separator byte within an atlas symbol location field.
effect(mmap) fn lsp_atlas_colon_step(pos:int, i:int, cfg:int) -> int =
  pos >= 0 ? pos : (
    let p = buf_u64(cfg, 16) - i in
    p <= buf_u64(cfg, 24) ? -1 : (buf_byte(buf_u64(cfg, 0), p) == 58 ? p : -1)
  );

/// Shared JSON emitter for location ("uri":"file:///...","range":...).
effect(mmap) fn lsp_wr_loc_body(dst:int, p_plen:int, uri_ptr:int, l0_c0_c1:int, cfg:int, sc:int) -> int =
  let p = p_plen >> 32 in let plen = p_plen & 4294967295 in
  let l0 = l0_c0_c1 >> 40 in let c0 = (l0_c0_c1 >> 20) & 1048575 in let c1 = l0_c0_c1 & 1048575 in
  let _ku = lsp_p2(dst, p, 7359508660549219618, 13281203795094633) in let _cp = lsp_copy_bytes(dst + p + 15, uri_ptr, plen, cfg) in
  let p2 = p + 15 + plen in let _kr = lsp_p2(dst, p2, 7306930285237644322, 14882) in
  let p3 = lsp_wr_range(dst, p2 + 10, l0, c0, c1, sc) in
  p3 + ((_ku + _cp + _kr) & 0);

/// Shared JSON header for SymbolInformation: {"name":"<sym>","kind":<kind>
effect(mmap) fn lsp_wr_sym_hdr(dst:int, p0_slen:int, sym_ptr:int, kind:int, cfg:int, sc:int) -> int =
  let p0 = p0_slen >> 32 in let slen = p0_slen & 4294967295 in
  let _k0 = buf_set_u64(dst, p0, 4189022123868430971) + buf_set_byte(dst, p0 + 8, 34) in let _cn = lsp_copy_bytes(dst + p0 + 9, sym_ptr, slen, cfg) in
  let pa = p0 + 9 + slen in let _k1 = buf_set_u64(dst, pa, 2478227094008638498) + buf_set_byte(dst, pa + 8, 58) in
  let pb = lsp_wr_dec(dst, pa + 9, kind, sc) in
  pb + ((_k0 + _cn + _k1) & 0);

/// Shared CallHierarchy emitter: lmode 4 (incomingCalls "from"), 5 (prepareCallHierarchy bare), 6 (outgoingCalls "to").
effect(mmap) fn lsp_wr_ch_item(dst:int, ch5:int, sym_ptr:int, uri_ptr:int, cfg:int, sc:int) -> int =
  let p0 = ch5 >> 40 in let slen = (ch5 >> 32) & 255 in let plen = (ch5 >> 22) & 1023 in let l0 = (ch5 >> 6) & 65535 in let lmode = ch5 & 63 in
  let pre_len = lmode == 4 ? 17 : (lmode == 6 ? 15 : 9) in
  let _k0 = lmode == 4 ? (lsp_p2(dst, p0, 4189030928836076155, 4189022123868430971) + buf_set_byte(dst, p0 + 16, 34)) :
            (lmode == 6 ? (lsp_p2(dst, p0, 2484643538998141563, 9634068613128558)) :
            (buf_set_u64(dst, p0, 4189022123868430971) + buf_set_byte(dst, p0 + 8, 34))) in
  let _cn = lsp_copy_bytes(dst + p0 + pre_len, sym_ptr, slen, cfg) in let pa = p0 + pre_len + slen in
  let _k1 = lsp_p4(dst, pa, 2478227094008638498, 7598264310958272826, 4207888626788481570, 3092271) in
  let _cu = lsp_copy_bytes(dst + pa + 27, uri_ptr, plen, cfg) in let pb = pa + 27 + plen in
  let _k2 = lsp_p2(dst, pb, 7306930285237644322, 14882) in let pc = lsp_wr_range(dst, pb + 10, l0, 0, slen, sc) in
  let _k3 = lsp_p2(dst, pc, 8386658447326913068, 7306930284705771369) + buf_set_u64(dst, pc + 16, 14882) in
  let pd = lsp_wr_range(dst, pc + 18, l0, 0, slen, sc) in
  let end_p = lmode == 5 ? (
    let _k4 = buf_set_byte(dst, pd, 125) in
    pd + 1 + (_k4 & 0)
  ) : (
    let _k4 = lsp_p2(dst, pd, 5939526020702022781, 6573604485118520929) in let pe = lsp_wr_range(dst, pd + 16, l0, 0, slen, sc) in
    let _k5 = buf_set_u64(dst, pe, 32093) in
    pe + 2 + ((_k4 + _k5) & 0)
  ) in
  end_p + ((_k0 + _cn + _k1 + _cu + _k2 + _k3) & 0);

/// Emit one atlas hit into mem+110592 for list_mode 1 (ws), 2/3 (refs), 4/5/6 (callHierarchy).
effect(mmap) fn lsp_atlas_emit_item(mem:int, cfg:int, sym_ptr:int, uri_ptr:int, sl_pl:int, l0_lm:int) -> int =
  let slen = sl_pl >> 32 in let plen = sl_pl & 4294967295 in
  let l0 = l0_lm >> 32 in let lmode = l0_lm & 4294967295 in
  let out_pos = buf_u64(cfg, 96) in let out_cnt = buf_u64(cfg, 104) in
  (out_cnt >= 16 || out_pos > 14800) ? 0 : (
    let dst = mem + 110592 in let sc = mem + 384 in
    let p0 = out_cnt > 0 ? (buf_set_byte(dst, out_pos, 44) & 0) + out_pos + 1 : out_pos in
    let np = lmode >= 4 ? (
      lsp_wr_ch_item(dst, (((p0) << 40) | (((slen) & 255) << 32) | (((plen) & 1023) << 22) | (((l0) & 65535) << 6) | ((lmode) & 63)), sym_ptr, uri_ptr, cfg, sc)
    ) : (
      let p1 = lmode == 1 ? (
        let pb = lsp_wr_sym_hdr(dst, (((p0) << 32) | ((slen) & 4294967295)), sym_ptr, 12, cfg, sc) in let _k2 = lsp_p2(dst, pb, 7598805550979883564, 529256312431) in
        pb + 13 + (_k2 & 0)
      ) : (
        let _k0 = buf_set_byte(dst, p0, 123) in
        p0 + 1 + (_k0 & 0)
      ) in
      let p2 = lsp_wr_loc_body(dst, (((p1) << 32) | ((plen) & 4294967295)), uri_ptr, (((l0) << 40) | (((0) & 1048575) << 20) | ((slen) & 1048575)), cfg, sc) in let _ke = lmode == 1 ? buf_set_u64(dst, p2, 32125) : buf_set_byte(dst, p2, 125) in
      p2 + (lmode == 1 ? 2 : 1) + (_ke & 0)
    ) in
    let _sv = lsp_p2(cfg, 96, np, out_cnt + 1) in
    1 + (_sv & 0)
  );

/// Parse one TSV line [ls..le):
/// lmode 0/1/2/5 (symbols): "<path>:<line1>\t<sym>\t..."
/// lmode 3/4/6 (callers):   "<callee>\t<caller_path>:<line1>[\t<caller_fn>]"
effect(mmap) fn lsp_atlas_check_line(buf:int, ls_le:int, q:int, qlen:int, cfg:int, mem:int) -> int =
  let ls = ls_le >> 32 in let le = ls_le & 4294967295 in
  let lmode = buf_u64(cfg, 88) in let is_cal = (lmode == 3 || lmode == 4 || lmode == 6) ? 1 : 0 in
  (le <= ls + 3 || buf_byte(buf, ls) == 35 || (lmode != 1 && qlen <= 0)) ? 0 : (
    let _c0 = lsp_p4(cfg, 0, buf, le, ls, 9) in let t1 = iterate(lsp_atlas_find_byte_step, 160, -1, cfg) + (_c0 & 0) in
    t1 <= ls ? 0 : (
      let _c1 = buf_set_u64(cfg, 16, t1 + 1) in let t2 = iterate(lsp_atlas_find_byte_step, is_cal == 1 ? 180 : 96, -1, cfg) + (_c1 & 0) in
      let ne = t2 > t1 ? t2 : le in let m_off = lmode == 6 ? (t2 > t1 ? (t2 + 1) : -1) : (is_cal == 1 ? ls : (t1 + 1)) in
      let m_len = lmode == 6 ? ((t2 > t1 && le > t2 + 1) ? (le - (t2 + 1)) : 0) : (is_cal == 1 ? (t1 - ls) : (ne - (t1 + 1))) in
      let n_ptr = is_cal == 1 ? (buf + ls) : (buf + t1 + 1) in let nlen = is_cal == 1 ? (t1 - ls) : (ne - (t1 + 1)) in
      (nlen <= 0 || nlen > 95 || m_off < 0 || m_len <= 0 || m_len > 95) ? 0 : (
        let matched = lmode == 1 ? (
          qlen <= 0 ? 1 : (lsp_has_sub(buf + m_off, m_len, q, qlen, cfg) == 1 ? 1 : 0)
        ) : (
          m_len != qlen ? 0 : (
            let _ec = buf_set_u64(cfg, 0, buf) + lsp_p2(cfg, 16, m_off, q) in
            (iterate(lsp_atlas_eq_step, qlen, 1, cfg) + (_ec & 0))
          )
        ) in
        matched == 0 ? 0 : (
          let loc_s = is_cal == 1 ? (t1 + 1) : ls in let loc_e = is_cal == 1 ? ne : t1 in
          (loc_e <= loc_s) ? 0 : (
            let _cc = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 16, loc_e - 1) + buf_set_u64(cfg, 24, loc_s) in
            let cp = iterate(lsp_atlas_colon_step, 160, -1, cfg) + (_cc & 0) in
            (is_cal == 1 && cp <= loc_s) ? 0 : (
              let plen = cp > loc_s ? (cp - loc_s) : (loc_e - loc_s) in let plen_c = plen > 180 ? 180 : plen in
              let _u = cp > loc_s ? (lsp_p2(cfg, 0, buf, loc_e)) : 0 in let l1 = cp > loc_s ? (iterate(lsp_atlas_parse_u_step, 8, cp + 1, cfg) >> 16) + (_u & 0) : 1 in
              let l0 = l1 > 0 ? (l1 - 1) : 0 in let em_s = (lmode == 4 && t2 > t1 && le > t2 + 1) ? (buf + t2 + 1) : n_ptr in
              let em_l0 = (lmode == 4 && t2 > t1 && le > t2 + 1) ? (le - (t2 + 1)) : nlen in let em_l = em_l0 > 95 ? 95 : em_l0 in
              lmode == 0 ? (
                let _cp = lsp_copy_bytes(mem + 127104, buf + loc_s, plen_c, cfg) in let _sv = lsp_p2(mem, 127088, plen_c, l0) in
                1 + ((_cp + _sv) & 0)
              ) : (
                lsp_atlas_emit_item(mem, cfg, em_s, buf + loc_s, (((em_l) << 32) | ((plen_c) & 4294967295)), (((l0) << 32) | ((lmode) & 4294967295)))
              )
            )
          )
        )
      )
    )
  );

/// Scans one byte of an atlas TSV buffer to delimit and match record lines.
effect(mmap) fn lsp_atlas_scan_buf_step(st:int, i:int, cfg:int) -> int =
  let done = buf_u64(cfg, 64) in
  done != 0 ? st : (
    let buf = buf_u64(cfg, 32) in let n = buf_u64(cfg, 40) in
    let q = buf_u64(cfg, 48) in let qlen = buf_u64(cfg, 56) in
    let mem = buf_u64(cfg, 72) in let lmode = buf_u64(cfg, 88) in
    i >= n ? st : (
      buf_byte(buf, i) != 10 ? st : (
        let ok = lsp_atlas_check_line(buf, (((st) << 32) | ((i) & 4294967295)), q, qlen, cfg, mem) in
        let _sf = (ok == 1 && (lmode == 0 || buf_u64(cfg, 104) >= 16 || buf_u64(cfg, 96) > 15000)) ? buf_set_u64(cfg, 64, 1) : 0 in
        (i + 1) + (_sf & 0)
      )
    )
  );

/// Reads a chunk from the atlas TSV file descriptor into the scan buffer.
effect(mmap, read) fn lsp_atlas_read_step(done:int, i:int, cfg:int) -> int =
  done != 0 ? 1 : (
    let fd = buf_u64(cfg, 80) in let mem = buf_u64(cfg, 72) in
    let abuf = mem + 262144 in let n = sys_read(fd, abuf, 65536) in
    n <= 0 ? 1 : (
      let _c = lsp_p2(cfg, 32, abuf, n) in let _s = iterate(lsp_atlas_scan_buf_step, n, 0, cfg) in
      buf_u64(cfg, 64) + ((_c + _s) & 0)
    )
  );


// --- gs_lsp 4.0: direct AF_UNIX RAM atlas client (/run/gsd/gsd-ipc.sock) ---
// Returns 1 if local evolution/atlas-*.tsv exists (workspace/CI override).
/// Returns 1 if the local atlas TSV cache for kind is populated, else 0.
effect(mmap, openat, close) fn lsp_atlas_has_local(mem:int, kind:int) -> int =
  let p = mem + 127000 in let r16 = kind == 0 ? 3347138173714921843 : 3347144728002716003 in
  let _w0 = lsp_p4(p, 0, 8028075858443859557, 3275068472465370990, r16, 7762804) in let fd0 = sys_openat(-100, p, 655360, 0) + (_w0 & 0) in
  fd0 >= 0 ? (let _c = sys_close(fd0) in 1 + (_c & 0)) : 0;

// Connect to /run/gsd/gsd-ipc.sock (AF_UNIX=1, SOCK_STREAM=1, zero-libc).
/// Connects a zero-libc AF_UNIX socket to the resident gsd IPC endpoint.
effect(mmap, net_tcp, close) fn lsp_ipc_connect(mem:int) -> int =
  let sa = mem + 127400 in
  let _u0 = buf_set_byte(sa, 0, 1) + buf_set_byte(sa, 1, 0) +
            lsp_p2(sa, 2, 7238242479528833583, 7165342650826188591) +
            buf_set_u64(sa, 18, 461229749038) in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? -1 : (
    let rc = sys_connect(fd, sa + (_u0 & 0), 24) in
    rc == 0 ? fd : (let _c = sys_close(fd) in -1 + (_c & 0))
  );

// JSON-escape one DEF line (tabs -> space, escape '\' and '"') into dst (max 512 B) for hover markdown.
/// Escapes one source byte for JSON output while formatting a hover card string.
effect(mmap) fn lsp_hover_esc_step(pos:int, i:int, cfg:int) -> int =
  let lim = buf_u64(cfg, 16) in
  (i >= lim || pos >= 508) ? pos : (
    let c = buf_byte(buf_u64(cfg, 0), i) in let dst = buf_u64(cfg, 8) in
    (c == 13 || c == 10) ? pos : (
      (c == 34 || c == 92) ? (
        let _u = buf_set_byte(dst, pos, 92) + buf_set_byte(dst, pos + 1, c) in
        pos + 2 + (_u & 0)
      ) : (
        let oc = c == 9 ? 32 : c in let _u = buf_set_byte(dst, pos, oc) in
        pos + 1 + (_u & 0)
      )
    )
  );

/// Return 1 if byte window [p..p+len-1] contains "tools/gs-canon/".
effect(mmap) fn lsp_hv_canon_step(found:int, i:int, cfg:int) -> int =
  found != 0 ? 1 : (
    let p = buf_u64(cfg, 0) in let lim = buf_u64(cfg, 8) in
    (i + 15 > lim) ? 0 : (
      (buf_u64(p, i) == 8315667409749897076 && buf_u64(p, i + 7) == 3417791687091760499) ? 1 : 0
    )
  );

/// Check whether hover markdown bytes contain the protected tools/gs-canon/ path.
effect(mmap) fn lsp_hv_has_canon(p:int, len:int, cfg:int) -> int =
  len < 15 ? 0 : (
    let _c = lsp_p2(cfg, 0, p, len) in
    iterate(lsp_hv_canon_step, len - 14, 0, cfg) + (_c & 0)
  );

/// Write JSON-escaped protected-zone badge into dst.
effect(mmap) fn lsp_hv_put_canon_badge(dst:int) -> int =
  (buf_set_u64(dst, 0, 3038276351126433372) + buf_set_u64(dst, 8, 4995691851707011664) + buf_set_u64(dst, 16, 8317145136327303236) + buf_set_u64(dst, 24, 8029462264240367407) + buf_set_u64(dst, 32, 2322214918430535534) + buf_set_u64(dst, 40, 8295763994379183478) + buf_set_u64(dst, 48, 7310575190934315365) + buf_set_u64(dst, 56, 2334397804646326816) + buf_set_u64(dst, 64, 3343762647549568101)) & 0;

/// Step helper to locate the byte offset of 0-based line target_l0 in doc[0..dlen-1].
effect(mmap) fn lsp_hv_line_find_step(st:int, i:int, cfg:int) -> int =
  let cur_l = st & 65535 in let found = (st >> 16) & 1 in
  let target = buf_u64(cfg, 16) in
  found == 1 ? st : (
    cur_l == target ? (i | 65536 | (cur_l << 17)) : (
      let doc = buf_u64(cfg, 0) in let dlen = buf_u64(cfg, 8) in
      i >= dlen ? st : (buf_byte(doc, i) == 10 ? (cur_l + 1) : cur_l)
    )
  );

/// Return byte offset of 0-based line target_l0 in doc[0..dlen-1], or -1 if out of bounds.
effect(mmap) fn lsp_hv_line_start(doc:int, dlen:int, target_l0:int, cfg:int) -> int =
  (dlen <= 0 || target_l0 < 0) ? -1 : (
    target_l0 == 0 ? 0 : (
      let _c = lsp_p4(cfg, 0, doc, dlen, target_l0, 0) in
      let r = iterate(lsp_hv_line_find_step, dlen, 0, cfg) + (_c & 0) in
      ((r >> 16) & 1) == 1 ? (r & 65535) : -1
    )
  );

/// Step helper finding end-of-line offset before CR/LF starting at pos.
effect(mmap) fn lsp_hv_line_end_step(st:int, i:int, cfg:int) -> int =
  (st & 1) == 1 ? st : (
    let doc = buf_u64(cfg, 0) in let dlen = buf_u64(cfg, 8) in let pos = buf_u64(cfg, 16) + i in
    pos >= dlen ? ((i << 1) | 1) : (
      let c = buf_byte(doc, pos) in
      (c == 10 || c == 13) ? ((i << 1) | 1) : ((i + 1) << 1)
    )
  );

/// Return end byte offset (excluding CR/LF) for the line starting at pos in doc[0..dlen-1].
effect(mmap) fn lsp_hv_line_end(doc:int, dlen:int, pos:int, cfg:int) -> int =
  (pos < 0 || pos >= dlen) ? pos : (
    let _c = lsp_p4(cfg, 0, doc, dlen, pos, 0) in
    let rem = (dlen - pos) > 512 ? 512 : (dlen - pos) in
    let r = iterate(lsp_hv_line_end_step, rem, 0, cfg) + (_c & 0) in
    pos + (r >> 1)
  );

/// Step helper matching symbol name inside active document table mem+73728.
effect(mmap) fn lsp_hv_find_doc_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let mem = buf_u64(cfg, 0) in let sym = buf_u64(cfg, 8) in let slen = buf_u64(cfg, 16) in
    let se = mem + 73728 + i * 128 in let nlen = buf_u64(se, 24) in
    nlen != slen ? -1 : (
      lsp_xf_uri_eq(se + 32, nlen, sym, slen, cfg + 64) == 1 ? i : -1
    )
  );

/// Find active document symbol index matching sym[0..slen-1], or -1 on miss/bounds.
effect(mmap) fn lsp_hv_find_doc_sym(sym:int, slen:int, mem:int, cfg:int) -> int =
  (slen <= 0 || slen > 87) ? -1 : (
    let cnt0 = buf_u64(mem, 24696) in let cnt = cnt0 > 32 ? 32 : (cnt0 < 0 ? 0 : cnt0) in
    cnt == 0 ? -1 : (
      let _c = lsp_p4(cfg, 0, mem, sym, slen, 0) in
      iterate(lsp_hv_find_doc_step, cnt, -1, cfg) + (_c & 0)
    )
  );


/// Return 1 if 0-based line l0 in doc[0..dlen-1] starts with optional whitespace + "///".
effect(mmap) fn lsp_hv_is_doc_line(doc:int, dlen:int, l0:int, cfg:int) -> int =
  (l0 < 0 || dlen <= 0) ? 0 : (
    let ps = lsp_hv_line_start(doc, dlen, l0, cfg) in
    ps < 0 ? 0 : (
      let pe = lsp_hv_line_end(doc, dlen, ps, cfg) in
      let p0 = lsp_skip_ws(doc, ps, pe, cfg) in
      (p0 + 3 <= pe && buf_byte(doc, p0) == 47 && buf_byte(doc, p0 + 1) == 47 && buf_byte(doc, p0 + 2) == 47) ? 1 : 0
    )
  );

/// Append one stripped and JSON-escaped /// doc line at l0 into out+pos, returning new pos.
effect(mmap) fn lsp_hv_emit_doc_line(doc:int, dlen:int, l0:int, out:int, pos:int, cfg:int) -> int =
  (l0 < 0 || pos >= 960) ? pos : (
    let ps = lsp_hv_line_start(doc, dlen, l0, cfg) in
    ps < 0 ? pos : (
      let pe = lsp_hv_line_end(doc, dlen, ps, cfg) in
      let p0 = lsp_skip_ws(doc, ps, pe, cfg) in
      (p0 + 3 > pe || buf_byte(doc, p0) != 47 || buf_byte(doc, p0 + 1) != 47 || buf_byte(doc, p0 + 2) != 47) ? pos : (
        let c0 = (p0 + 3 < pe && buf_byte(doc, p0 + 3) == 32) ? (p0 + 4) : (p0 + 3) in
        let clen = pe - c0 in
        let cl_c = clen > 240 ? 240 : (clen < 0 ? 0 : clen) in
        cl_c <= 0 ? pos : (
          let _hc = lsp_p4(cfg, 0, doc + c0, out + pos, cl_c, 0) in
          let dl = iterate(lsp_hover_esc_step, cl_c, 0, cfg) + (_hc & 0) in
          pos + dl
        )
      )
    )
  );

/// Collect up to 4 contiguous /// doc lines immediately above line0 in top-to-bottom order into out.
effect(mmap) fn lsp_hv_collect_doc_lines(doc:int, dlen:int, line0:int, out:int, cfg:int) -> int =
  (line0 <= 0 || dlen <= 0) ? 0 : (
    let d1 = lsp_hv_is_doc_line(doc, dlen, line0 - 1, cfg) in
    d1 == 0 ? 0 : (
      let d2 = (line0 >= 2 && lsp_hv_is_doc_line(doc, dlen, line0 - 2, cfg) == 1) ? 1 : 0 in
      let d3 = (d2 == 1 && line0 >= 3 && lsp_hv_is_doc_line(doc, dlen, line0 - 3, cfg) == 1) ? 1 : 0 in
      let d4 = (d3 == 1 && line0 >= 4 && lsp_hv_is_doc_line(doc, dlen, line0 - 4, cfg) == 1) ? 1 : 0 in
      let cnt = 1 + d2 + d3 + d4 in
      let p1 = cnt >= 4 ? (let q = lsp_hv_emit_doc_line(doc, dlen, line0 - 4, out, 0, cfg) in let _s = buf_set_byte(out + q, 0, 92) + buf_set_byte(out + q, 1, 110) in q + 2 + (_s & 0)) : 0 in
      let p2 = cnt >= 3 ? (let q = lsp_hv_emit_doc_line(doc, dlen, line0 - 3, out, p1, cfg) in let _s = buf_set_byte(out + q, 0, 92) + buf_set_byte(out + q, 1, 110) in q + 2 + (_s & 0)) : p1 in
      let p3 = cnt >= 2 ? (let q = lsp_hv_emit_doc_line(doc, dlen, line0 - 2, out, p2, cfg) in let _s = buf_set_byte(out + q, 0, 92) + buf_set_byte(out + q, 1, 110) in q + 2 + (_s & 0)) : p2 in
      let p4 = lsp_hv_emit_doc_line(doc, dlen, line0 - 1, out, p3, cfg) in
      let _end = buf_set_u64(out + p4, 0, 1851551324) in
      p4 + 4 + (_end & 0)
    )
  );

/// Build JSON-escaped semantic hover card (optional /// doc comment + exact signature) into out.
effect(mmap) fn lsp_hv_build_local_card(doc:int, dlen:int, line0:int, out:int, cfg:int) -> int =
  (dlen <= 0 || dlen > 65536 || line0 < 0) ? 0 : (
    let ls = lsp_hv_line_start(doc, dlen, line0, cfg) in
    ls < 0 ? 0 : (
      let le = lsp_hv_line_end(doc, dlen, ls, cfg) in
      let doc_len = line0 > 0 ? lsp_hv_collect_doc_lines(doc, dlen, line0, out, cfg) : 0 in
      let _f0 = buf_set_u64(out + doc_len, 0, 31063898163535968) in
      let p_sig = doc_len + 7 in
      let slen = le - ls in
      let sl_c = slen > 508 ? 508 : (slen < 0 ? 0 : slen) in
      let _sc = lsp_p4(cfg, 0, doc + ls, out + p_sig, sl_c, 0) in
      let el = sl_c > 0 ? (iterate(lsp_hover_esc_step, sl_c, 0, cfg) + (_sc & 0)) : 0 in
      let _f1 = buf_set_u64(out + p_sig + el, 0, 413933792860) in
      (p_sig + el + 5) + ((_f0 + _f1) & 0)
    )
  );

/// Build concise 3-part JSON-escaped hover hint when a symbol is not in active doc or atlas.
effect(mmap) fn lsp_hv_build_miss_card(sym:int, slen:int, out:int, cfg:int) -> int =
  let sl = slen > 87 ? 87 : (slen < 0 ? 0 : slen) in
  let _w0 = buf_set_u64(out, 0, 8026097853780733489) + buf_set_u64(out, 3, 6926655452544334163) in
  let _ec = lsp_p4(cfg, 0, sym, out + 11, sl, 0) in
  let el = sl > 0 ? (iterate(lsp_hover_esc_step, sl, 0, cfg) + (_ec & 0)) : 0 in
  let o2 = out + 11 + el in
  let _w1 = buf_set_u64(o2, 0, 7955925901184475232) + buf_set_u64(o2, 8, 2334402177157783840) + buf_set_u64(o2, 16, 7020113879919456100) + buf_set_u64(o2, 24, 5917780704499609203) + buf_set_u64(o2, 32, 7887319652481658485) + buf_set_u64(o2, 40, 8026097853786254949) + buf_set_u64(o2, 48, 8102938293810179948) + buf_set_u64(o2, 56, 7092458523801772897) + buf_set_u64(o2, 64, 7521891478501616751) + buf_set_u64(o2, 72, 8030038433884496741) + buf_set_u64(o2, 80, 8314042301309547634) + buf_set_u64(o2, 88, 7370457647971982382) + buf_set_u64(o2, 96, 7813586423062096160) + buf_set_u64(o2, 104, 7953747463773826931) + buf_set_u64(o2, 112, 7311066419140980335) + buf_set_u64(o2, 120, 7018142177639688562) + buf_set_u64(o2, 128, 7310027630754013292) + buf_set_u64(o2, 136, 7453010382050059552) + buf_set_byte(o2, 144, 46) in
  (11 + el + 145) + ((_w0 + _w1) & 0);

/// Append "*from* `<mod_path>`" footer and optional PROTECTED badge for a transitive hover card.
effect(mmap) fn lsp_hv_append_trans_footer(out:int, pos:int, mp:int, plen:int, cfg:int) -> int =
  let pl_c = plen > 127 ? 127 : (plen < 0 ? 0 : plen) in
  let _f0 = buf_set_u64(out + pos, 0, 8030593417981226588) + buf_set_u64(out + pos, 8, 1612720749) in
  let p1 = pos + 12 in
  let _f1 = pl_c > 0 ? lsp_copy_bytes(out + p1, mp, pl_c, cfg) : 0 in
  let p2 = p1 + pl_c in
  let _f2 = buf_set_byte(out, p2, 96) in
  let p3 = p2 + 1 in
  let is_can = (pl_c >= 15 && lsp_hv_has_canon(mp, pl_c, cfg) == 1) ? 1 : 0 in
  let _cb = is_can == 1 ? lsp_hv_put_canon_badge(out + p3) : 0 in
  (is_can == 1 ? (p3 + 72) : p3) + ((_f0 + _f1 + _f2 + _cb) & 0);

/// Build semantic hover card for a transitive/imported symbol entry te (mem+77824+si*256).
/// Reuses mem+991232 (56 KiB free buffer during hover) for read-only module read.
effect(mmap, openat, read, close) fn lsp_hv_build_trans_card(te:int, out:int, cfg:int, mem:int) -> int =
  let t_l0 = buf_u64(te, 8) in let plen = buf_u64(te, 32) in let mp = te + 128 in
  (plen <= 0 || plen > 127 || t_l0 < 0) ? 0 : (
    let pbuf = mem + 922112 in
    let _cp = lsp_copy_bytes(pbuf, mp, plen, cfg) + buf_set_byte(pbuf, plen, 0) in
    let fd = sys_openat(-100, pbuf + (_cp & 0), 655360, 0) in
    fd < 0 ? 0 : (
      let rbuf = mem + 991232 in
      let rn = sys_read(fd, rbuf, 56000) in
      let _cl = sys_close(fd) in
      rn <= 0 ? (0 + (_cl & 0)) : (
        let bl = lsp_hv_build_local_card(rbuf, rn, t_l0, out, cfg) in
        bl <= 0 ? (0 + (_cl & 0)) : (lsp_hv_append_trans_footer(out, bl, mp, plen, cfg) + (_cl & 0))
      )
    )
  );

/// Backward scan step to locate enclosing call '(' and count top-level commas for activeParameter.
/// State packed: bit 0=done, bit 1=found_paren, bits 2..17=depth, bits 18..25=commas, bits 26..41=paren_off.
effect(mmap) fn lsp_sig_scan_step(st:int, i:int, cfg:int) -> int =
  (st & 1) == 1 ? st : (
    let doc = buf_u64(cfg, 0) in let base = buf_u64(cfg, 8) in let pos = base - i in
    pos < 0 ? (st | 1) : (
      let c = buf_byte(doc, pos) in
      c == 10 ? (st | 1) : (
        let depth = (st >> 2) & 65535 in
        let commas = (st >> 18) & 255 in
        c == 41 ? (
          let nd = depth < 64 ? (depth + 1) : depth in
          (nd << 2) | (commas << 18)
        ) : c == 40 ? (
          depth > 0 ? (
            ((depth - 1) << 2) | (commas << 18)
          ) : (
            1 | 2 | (commas << 18) | (pos << 26)
          )
        ) : (c == 44 && depth == 0) ? (
          let nc = commas < 15 ? (commas + 1) : commas in
          (depth << 2) | (nc << 18)
        ) : st
      )
    )
  );

/// Find enclosing call callee and activeParameter in doc[0..dlen-1] at (line0, char0).
/// On hit writes callee to mem+24584, len to mem+24648, activeParameter to cfg+120 and returns 1.
effect(mmap) fn lsp_sig_find_call(doc:int, dlen:int, line0:int, char0:int, cfg:int, mem:int) -> int =
  (dlen <= 0 || line0 < 0 || char0 < 0) ? 0 : (
    let ls = lsp_hv_line_start(doc, dlen, line0, cfg) in
    ls < 0 ? 0 : (
      let le = lsp_hv_line_end(doc, dlen, ls, cfg) in
      let cur = (ls + char0) > le ? le : (ls + char0) in
      cur <= ls ? 0 : (
        let span = (cur - ls) > 256 ? 256 : (cur - ls) in
        let _c0 = lsp_p2(cfg, 0, doc, cur - 1) in
        let st = iterate(lsp_sig_scan_step, span, 0, cfg) + (_c0 & 0) in
        ((st >> 1) & 1) == 0 ? 0 : (
          let ap = (st >> 18) & 255 in
          let pop = (st >> 26) & 65535 in
          let _u0 = lsp_p2(cfg, 0, doc, 0) + buf_set_u64(cfg, 16, dlen) in
          let ce0 = pop > ls ? (pop - 1) : pop in
          let ce = (ce0 > ls && lsp_is_ws(buf_byte(doc, ce0)) == 1) ? ce0 : pop in
          let cs = (iterate(lsp_scan_id_back_step, 64, ce << 1, cfg) + (_u0 & 0)) >> 1 in
          let slen = ce > cs ? (ce - cs > 63 ? 63 : ce - cs) : 0 in
          slen <= 0 ? 0 : (
            let _cp = lsp_copy_bytes(mem + 24584, doc + cs, slen, cfg) in
            let _sv = buf_set_u64(mem, 24648, slen) + buf_set_u64(cfg, 120, ap) in
            1 + ((_cp + _sv) & 0)
          )
        )
      )
    )
  );

// Single keep-alive exchange over cached AF_UNIX fd (mem+127688). Reconnects once on EPIPE/EOF.
/// Sends one query command over gsd AF_UNIX IPC and reads the response into abuf.
effect(mmap, net_tcp, read, write, close) fn lsp_ipc_xchg(mem:int, cmd:int, clen:int, abuf:int) -> int =
  let fd0 = buf_u64(mem, 127688) in let fd1 = fd0 >= 0 ? fd0 : lsp_ipc_connect(mem) in
  fd1 < 0 ? (let _s = buf_set_u64(mem, 127688, -1) in 0 + (_s & 0)) : (
    let w1 = sys_write(fd1, cmd, clen) in let r1 = w1 == clen ? sys_read(fd1, abuf, 65535) : -1 in
    r1 > 0 ? (
      let _s = buf_set_u64(mem, 127688, fd1) in
      r1 + (_s & 0)
    ) : (
      let _c1 = sys_close(fd1) in let fd2 = lsp_ipc_connect(mem) in
      fd2 < 0 ? (let _s = buf_set_u64(mem, 127688, -1) in 0 + ((_c1 + _s) & 0)) : (
        let w2 = sys_write(fd2, cmd, clen) in let r2 = w2 == clen ? sys_read(fd2, abuf, 65535) : -1 in
        r2 > 0 ? (
          let _s = buf_set_u64(mem, 127688, fd2) in
          r2 + ((_c1 + _s) & 0)
        ) : (
          let _c2 = sys_close(fd2) in let _s = buf_set_u64(mem, 127688, -1) in
          0 + ((_c1 + _c2 + _s) & 0)
        )
      )
    )
  );

// --- gs_lsp 6.1: ATLAS_BRIEF hover card helpers (resident RAM brief + graceful fallback) ---
/// Return 1 if raw buffer window [raw..raw+rlen-1] contains "MATCH=0\n".
effect(mmap) fn lsp_hv_brief_miss_step(found:int, i:int, cfg:int) -> int =
  found != 0 ? 1 : (
    let raw = buf_u64(cfg, 0) in let lim = buf_u64(cfg, 8) in
    (i + 8 <= lim && buf_u64(raw, i) == 734154119837925709) ? 1 : 0
  );

/// Check whether an ATLAS_BRIEF response reports a miss ("MATCH=0\n").
effect(mmap) fn lsp_hv_brief_is_miss(raw:int, rlen:int, cfg:int) -> int =
  rlen < 8 ? 1 : (
    let lim = rlen > 512 ? 512 : rlen in
    let _c = lsp_p2(cfg, 0, raw, lim) in
    iterate(lsp_hv_brief_miss_step, lim - 7, 0, cfg) + (_c & 0)
  );

/// JSON-escape one byte of an ATLAS_BRIEF response into out (capped at 1536 B).
effect(mmap) fn lsp_hv_brief_esc_step(pos:int, i:int, cfg:int) -> int =
  let lim = buf_u64(cfg, 16) in
  (i >= lim || pos >= 1532) ? pos : (
    let c = buf_byte(buf_u64(cfg, 0), i) in let dst = buf_u64(cfg, 8) in
    c == 13 ? pos : (
      c == 10 ? (
        let _u = buf_set_byte(dst, pos, 92) + buf_set_byte(dst, pos + 1, 110) in
        pos + 2 + (_u & 0)
      ) : (
        (c == 34 || c == 92) ? (
          let _u = buf_set_byte(dst, pos, 92) + buf_set_byte(dst, pos + 1, c) in
          pos + 2 + (_u & 0)
        ) : (
          let oc = (c == 9 || c < 32 || c == 127) ? 32 : c in
          let _u = buf_set_byte(dst, pos, oc) in
          pos + 1 + (_u & 0)
        )
      )
    )
  );

/// Validate and JSON-escape an ATLAS_BRIEF response into out; returns escaped length or 0 on miss/invalid.
effect(mmap) fn lsp_hv_brief_format(raw:int, rlen:int, out:int, cfg:int) -> int =
  (rlen < 12 ||
   buf_byte(raw, 0) != 66 || buf_byte(raw, 1) != 82 ||
   buf_byte(raw, 2) != 73 || buf_byte(raw, 3) != 69 ||
   buf_byte(raw, 4) != 70 || buf_byte(raw, 5) != 32 ||
   buf_byte(raw, 6) != 113 || buf_byte(raw, 7) != 61) ? 0 : (
    lsp_hv_brief_is_miss(raw, rlen, cfg) == 1 ? 0 : (
      let lim = rlen > 4096 ? 4096 : rlen in
      let _c = lsp_p2(cfg, 0, raw, out) + buf_set_u64(cfg, 16, lim) in
      iterate(lsp_hv_brief_esc_step, lim, 0, cfg) + (_c & 0)
    )
  );

/// Query resident atlas ATLAS_BRIEF <sym> via /run/gsd/gsd-ipc.sock; returns 1 on hit (len at mem+127680), 0 on miss/unavailable.
effect(mmap, net_tcp, read, write, close) fn lsp_hv_query_brief(mem:int, cfg:int, q:int, qlen:int, out:int) -> int =
  (qlen <= 0 || qlen > 95) ? 0 : (
    let cmd = mem + 127536 in
    let _p0 = lsp_p2(cmd, 0, 5927404870755439681, 541476169) in
    let _cp = lsp_copy_bytes(cmd + 12, q, qlen, cfg) + buf_set_byte(cmd, 12 + qlen, 10) in
    let abuf = mem + 262144 in
    let rn = lsp_ipc_xchg(mem, cmd + ((_p0 + _cp) & 0), 13 + qlen, abuf) in
    rn <= 0 ? 0 : (
      let flen = lsp_hv_brief_format(abuf, rn, out, cfg) in
      flen <= 0 ? 0 : (let _w = buf_set_u64(mem, 127680, flen) in 1 + (_w & 0))
    )
  );

// --- gs_lsp 6.2: evolution/atlas-roadmap.tsv status & owner_lock hover suffix (O_NOFOLLOW) ---
/// Scan hover card for first "DEF " marker; returns index right after "DEF " or -1.
effect(mmap) fn lsp_hv_rm_find_def_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let c = buf_u64(cfg, 0) in let lim = buf_u64(cfg, 8) in
    (i + 4 <= lim &&
     buf_byte(c, i) == 68 && buf_byte(c, i + 1) == 69 &&
     buf_byte(c, i + 2) == 70 && buf_byte(c, i + 3) == 32) ? (i + 4) : -1
  );

/// Copy path bytes from src[0..lim-1] until delimiter (':', tab, space, newline, backslash, backtick); returns length (0..127).
effect(mmap) fn lsp_hv_rm_cp_path_step(pos:int, i:int, cfg:int) -> int =
  pos < 0 ? pos : (
    let lim = buf_u64(cfg, 16) in
    (i >= lim || pos >= 127) ? (0 - pos - 1) : (
      let ch = buf_byte(buf_u64(cfg, 0), i) in
      (ch == 58 || ch == 9 || ch == 32 || ch == 10 || ch == 13 || ch == 92 || ch == 96)
        ? (0 - pos - 1)
        : (let _u = buf_set_byte(buf_u64(cfg, 8), pos, ch) in pos + 1 + (_u & 0))
    )
  );

/// Extract file path from hover card into out (max 127 B); returns path length or 0.
effect(mmap) fn lsp_hv_rm_extract_path(card:int, clen:int, out:int, cfg:int) -> int =
  clen < 6 ? 0 : (
    let _c0 = lsp_p2(cfg, 0, card, clen) in
    let dpos = iterate(lsp_hv_rm_find_def_step, clen - 3, -1, cfg) + (_c0 & 0) in
    dpos < 0 ? 0 : (
      let rem = clen - dpos in
      let _c1 = lsp_p2(cfg, 0, card + dpos, out) + buf_set_u64(cfg, 16, rem) in
      let r = iterate(lsp_hv_rm_cp_path_step, rem > 127 ? 127 : rem, 0, cfg) + (_c1 & 0) in
      r < 0 ? (0 - r - 1) : r
    )
  );

/// Return 1 if byte ranges a[0..len-1] and b[0..len-1] match identically.
effect(mmap) fn lsp_hv_rm_eq_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    buf_byte(buf_u64(cfg, 0), i) == buf_byte(buf_u64(cfg, 8), i) ? 1 : 0
  );

/// Match roadmap target_path against symbol file path (exact or directory prefix ending with '/').
effect(mmap) fn lsp_hv_rm_path_eq(tp:int, tplen:int, p:int, plen:int, cfg:int) -> int =
  (tplen <= 0 || plen < tplen) ? 0 : (
    let is_dir = buf_byte(tp, tplen - 1) == 47 ? 1 : 0 in
    (is_dir == 0 && plen != tplen) ? 0 : (
      let _c = lsp_p2(cfg, 0, tp, p) in
      iterate(lsp_hv_rm_eq_step, tplen, 1, cfg) + (_c & 0)
    )
  );

/// Format "\n\nROADMAP: <id> status=<st> owner_lock=<lk>" into out (max 256 B); args at cfg+232..272.
effect(mmap) fn lsp_hv_rm_fmt(out:int, cfg:int) -> int =
  let rs = buf_u64(cfg, 56) in
  let idp = buf_u64(rs, 104) in let idl = buf_u64(rs, 112) in
  let stp = buf_u64(rs, 120) in let stl = buf_u64(rs, 128) in
  let lkp = buf_u64(rs, 136) in let lkl = buf_u64(rs, 144) in
  let id_c = idl > 64 ? 64 : idl in
  let st_c = stl > 32 ? 32 : stl in
  let lk_c = lkl > 64 ? 64 : lkl in
  let _w0 = lsp_p2(out, 0, 4918299483522756188, 138417291597) in
  let _c0 = lsp_copy_bytes(out + 13, idp, id_c, cfg) in
  let p1 = 13 + id_c in
  let _w1 = buf_set_u64(out, p1, 4428012001347007264) in
  let _c1 = lsp_copy_bytes(out + p1 + 8, stp, st_c, cfg) in
  let p2 = p1 + 8 + st_c in
  let _w2 = lsp_p2(out, p2, 7809086058854313760, 1030447983) in
  let _c2 = lk_c > 0 ? lsp_copy_bytes(out + p2 + 12, lkp, lk_c, cfg) : buf_set_byte(out, p2 + 12, 45) in
  let lk_out = lk_c > 0 ? lk_c : 1 in
  p2 + 12 + lk_out + ((_w0 + _c0 + _w1 + _c1 + _w2 + _c2) & 0);

/// Locate end of line (offset of LF or tlen) starting at pos.
effect(mmap) fn lsp_hv_rm_eol_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let pos = buf_u64(cfg, 8) + i in
    buf_byte(buf_u64(cfg, 0), pos) == 10 ? pos : -1
  );

/// Count and record tab positions inside one line (cols 0..10 offsets stored at cfg+128).
effect(mmap) fn lsp_hv_rm_tab_step(col:int, i:int, cfg:int) -> int =
  let ch = buf_byte(buf_u64(cfg, 0), buf_u64(cfg, 8) + i) in
  ch == 9 ? (
    col < 11 ? (let _w = buf_set_u64(buf_u64(cfg, 56), col * 8, i) in (col + 1) + (_w & 0)) : (col + 1)
  ) : col;

/// Scan one roadmap TSV line (10-col or 6-col fallback); returns 0=no match, 1=DONE match, 2=active match.
effect(mmap) fn lsp_hv_rm_check_line(tsv:int, ls:int, le:int, path:int, plen:int, cfg:int) -> int =
  let llen = le - ls in
  (llen < 5 || buf_byte(tsv, ls) == 35) ? 0 : (
    let _c0 = lsp_p2(cfg, 0, tsv, ls) in
    let ntabs = iterate(lsp_hv_rm_tab_step, llen, 0, cfg) + (_c0 & 0) in
    ntabs < 5 ? 0 : (
      let rs = buf_u64(cfg, 56) in
      let t0 = buf_u64(rs, 0) in
      let t1 = buf_u64(rs, 8) in
      let t2 = buf_u64(rs, 16) in
      let tp = tsv + ls + t1 + 1 in
      let tplen = t2 - t1 - 1 in
      lsp_hv_rm_path_eq(tp, tplen, path, plen, cfg) == 0 ? 0 : (
        let idp = tsv + ls in let idl = t0 in
        let stp = tsv + ls + t0 + 1 in let stl = t1 - t0 - 1 in
        let has_lock = ntabs >= 9 ? 1 : 0 in
        let t8 = has_lock == 1 ? buf_u64(rs, 64) : 0 in
        let lkp = has_lock == 1 ? (tsv + ls + t8 + 1) : stp in
        let lkl_raw = has_lock == 1 ? (llen - t8 - 1) : 0 in
        let lkl = (lkl_raw > 0 && buf_byte(lkp, lkl_raw - 1) == 13) ? (lkl_raw - 1) : lkl_raw in
        let _pa = lsp_p4(rs, 104, idp, idl, stp, stl) + lsp_p2(rs, 136, lkp, has_lock == 1 ? lkl : 0) in
        let fl = lsp_hv_rm_fmt(buf_u64(cfg, 48), cfg) + (_pa & 0) in
        let is_done = (stl == 4 && (buf_u64(stp, 0) & 4294967295) == 1162760004) ? 1 : 0 in
        let _sv = buf_set_u64(rs, 96, fl) in
        (is_done == 1 ? 1 : 2) + (_sv & 0)
      )
    )
  );

/// Iterate over roadmap TSV lines; state = (ls << 2) | best_kind.
effect(mmap) fn lsp_hv_rm_scan_step(st:int, i:int, cfg:int) -> int =
  let ls = st >> 2 in let best = st & 3 in
  let tlen = buf_u64(cfg, 24) in
  (best == 2 || ls >= tlen) ? st : (
    let tsv = buf_u64(cfg, 16) in
    let _c0 = lsp_p2(cfg, 0, tsv, ls) in
    let eol0 = iterate(lsp_hv_rm_eol_step, tlen - ls, -1, cfg) + (_c0 & 0) in
    let le = eol0 >= 0 ? eol0 : tlen in
    let m = lsp_hv_rm_check_line(tsv, ls, le, buf_u64(cfg, 32), buf_u64(cfg, 40), cfg) in
    let next_best = m == 2 ? 2 : (m == 1 ? 1 : best) in
    ((le + 1) << 2) | next_best
  );

/// Pure scanner over evolution/atlas-roadmap.tsv buffer; returns formatted suffix length or 0.
effect(mmap) fn lsp_hv_rm_scan_buf(tsv:int, tlen:int, path:int, plen:int, out:int, cfg:int) -> int =
  (tlen <= 0 || plen <= 0) ? 0 : (
    let rs = out + 2048 in
    let _c = lsp_p4(cfg, 16, tsv, tlen, path, plen) + lsp_p2(cfg, 48, out, rs) + buf_set_u64(rs, 96, 0) in
    let st = iterate(lsp_hv_rm_scan_step, 128, 0, cfg) + (_c & 0) in
    (st & 3) > 0 ? buf_u64(rs, 96) : 0
  );

/// Read evolution/atlas-roadmap.tsv strictly via O_NOFOLLOW and append matching roadmap line to card; returns appended length.
effect(mmap, openat, read, close) fn lsp_hv_rm_append(card:int, clen:int, cfg:int, mem:int) -> int =
  (clen <= 0 || clen > 1650) ? 0 : (
    let pbuf = mem + 922112 in
    let plen = lsp_hv_rm_extract_path(card, clen, pbuf, cfg) in
    plen <= 0 ? 0 : (
      let fp = mem + 127000 in
      let _w = lsp_p4(fp, 0, 8028075858443859557, 3275068472465370990, 3346281645599715186, 7762804) in
      let fd = sys_openat(-100, fp + (_w & 0), 655360, 0) in
      fd < 0 ? 0 : (
        let rbuf = mem + 991232 in
        let rn = sys_read(fd, rbuf, 56000) in
        let _cl = sys_close(fd) in
        rn <= 0 ? (0 + (_cl & 0)) : (lsp_hv_rm_scan_buf(rbuf, rn, pbuf, plen, card + clen, cfg) + (_cl & 0))
      )
    )
  );


// --- gs_lsp 6.3: string/comment-aware bracket diagnostics with opener context & WHAT/WHY/FIX ---

/// Write WHAT prefix for extra closing delimiter.
effect(mmap) fn lsp_brk_wr_what_ex(out:int, pos:int) -> int =
  let _w = buf_set_u64(out, pos + 0, 8675375692092885079) + buf_set_u64(out, pos + 8, 168046981748) in pos + 13 + (_w & 0);
/// Write WHAT prefix for mismatched closing delimiter.
effect(mmap) fn lsp_brk_wr_what_mm(out:int, pos:int) -> int =
  let _w = buf_set_u64(out, pos + 0, 7959303351340976215) + buf_set_u64(out, pos + 8, 7234316346693023845) + buf_set_u64(out, pos + 10, 2819363753641076080) in pos + 18 + (_w & 0);
/// Write WHAT prefix for unclosed opening delimiter.
effect(mmap) fn lsp_brk_wr_what_un(out:int, pos:int) -> int =
  let _w = buf_set_u64(out, pos + 0, 7959303351340976215) + buf_set_u64(out, pos + 8, 2819363753625087075) in pos + 16 + (_w & 0);
/// Write ' at ' separator.
effect(mmap) fn lsp_brk_wr_at(out:int, pos:int) -> int =
  let _w = buf_set_u64(out, pos + 0, 139391475751) in pos + 5 + (_w & 0);
/// Write opener context prefix.
effect(mmap) fn lsp_brk_wr_opened(out:int, pos:int) -> int =
  let _w = buf_set_u64(out, pos + 0, 7234309758397655072) + buf_set_u64(out, pos + 2, 2819363753540546671) in pos + 10 + (_w & 0);
/// Write top-level no-opener note.
effect(mmap) fn lsp_brk_wr_no_op(out:int, pos:int) -> int =
  let _w = buf_set_u64(out, pos + 0, 7309464380321441824) + buf_set_u64(out, pos + 8, 695362926) in pos + 12 + (_w & 0);
/// Write WHY/FIX for extra closing delimiter.
effect(mmap) fn lsp_brk_wr_why_ex(out:int, pos:int) -> int =
  let _w = buf_set_u64(out, pos + 0, 2322266725097176096) + buf_set_u64(out, pos + 8, 7307199746910547573) + buf_set_u64(out, pos + 16, 7956017139123691620) + buf_set_u64(out, pos + 24, 7596844060722339943) + buf_set_u64(out, pos + 32, 5279943330630886772) + buf_set_u64(out, pos + 40, 8534160101364218456) + buf_set_u64(out, pos + 48, 2333271926516293733) + buf_set_byte(out, pos + 56, 39) in pos + 57 + (_w & 0);
/// Write WHY/FIX for mismatched closing delimiter.
effect(mmap) fn lsp_brk_wr_why_mm(out:int, pos:int) -> int =
  let _w = buf_set_u64(out, pos + 0, 2322266725097176096) + buf_set_u64(out, pos + 8, 7810121807397089911) + buf_set_u64(out, pos + 16, 7306000124107912047) + buf_set_u64(out, pos + 24, 2338042707218098540) + buf_set_u64(out, pos + 32, 7142773159870472316) + buf_set_u64(out, pos + 40, 8388366761978982252) + buf_set_u64(out, pos + 43, 2819368215928840293) in pos + 51 + (_w & 0);
/// Write WHY/FIX for unclosed opening delimiter.
effect(mmap) fn lsp_brk_wr_why_un(out:int, pos:int) -> int =
  let _w = buf_set_u64(out, pos + 0, 2322266725097176096) + buf_set_u64(out, pos + 8, 7308814890870729826) + buf_set_u64(out, pos + 16, 8317986209778525558) + buf_set_u64(out, pos + 24, 8245922028362687589) + buf_set_u64(out, pos + 32, 2340781392675545189) + buf_set_u64(out, pos + 40, 7234013692509571398) + buf_set_u64(out, pos + 48, 7956004993090284832) + buf_set_u64(out, pos + 51, 2819367090646442868) in pos + 59 + (_w & 0);
/// Write trailing single quote.
effect(mmap) fn lsp_brk_wr_q_end(out:int, pos:int) -> int =
  let _w = buf_set_byte(out, pos + 0, 39) in pos + 1 + (_w & 0);
/// Write ': ' separator.
effect(mmap) fn lsp_brk_wr_colon_sp(out:int, pos:int) -> int =
  let _w = buf_set_byte(out, pos + 0, 58) + buf_set_byte(out, pos + 1, 32) in pos + 2 + (_w & 0);
/// Write closing paren.
effect(mmap) fn lsp_brk_wr_rparen(out:int, pos:int) -> int =
  let _w = buf_set_byte(out, pos + 0, 41) in pos + 1 + (_w & 0);

/// Sanitize one byte for JSON-safe diagnostic text (replace quotes, backslash, ctrl chars with space).
effect(mmap) fn lsp_brk_safe_ch(c:int) -> int =
  (c < 32 || c == 34 || c == 92) ? 32 : c;

/// Step helper to skip leading spaces/tabs at opener line start.
effect(mmap) fn lsp_brk_skip_ind_step(p:int, i:int, src:int) -> int =
  let c = buf_byte(src, p) in
  (c == 32 || c == 9) ? (p + 1) : p;

/// Step helper to copy up to 36 JSON-safe bytes of opener line snippet.
effect(mmap) fn lsp_brk_snip_step(pos:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 0) in let len = buf_u64(cfg, 8) in
  let sp0 = buf_u64(cfg, 16) in let out = buf_u64(cfg, 24) in
  let stop = buf_u64(cfg, 32) in let p = sp0 + i in
  (stop != 0 || p >= len) ? pos : (
    let c = buf_byte(src, p) in
    (c == 10 || c == 13) ? (let _s = buf_set_u64(cfg, 32, 1) in pos + (_s & 0)) : (
      let _w = buf_set_byte(out, pos, lsp_brk_safe_ch(c)) in
      pos + 1 + (_w & 0)
    )
  );

/// Copy JSON-safe opener line snippet starting at line_start into out[pos..].
effect(mmap) fn lsp_brk_copy_snip(src:int, len:int, ls:int, out:int, pos:int, sc:int) -> int =
  let ls1 = iterate(lsp_brk_skip_ind_step, 16, ls, src) in
  let cfg = sc + 160 in
  let _c = lsp_p4(cfg, 0, src, len, ls1, out) + buf_set_u64(cfg, 32, 0) in
  let rem = len - ls1 in
  let lim = rem > 36 ? 36 : (rem < 0 ? 0 : rem) in
  lim <= 0 ? pos : (iterate(lsp_brk_snip_step, lim, pos, cfg) + (_c & 0));

/// Write 1-based line:col decimal pair into out[pos..].
effect(mmap) fn lsp_brk_wr_lc(out:int, pos:int, l0:int, c0:int, sc:int) -> int =
  let p1 = lsp_wr_dec(out, pos, l0 + 1, sc + 200) in
  let _c = buf_set_byte(out, p1, 58) in
  lsp_wr_dec(out, p1 + 1, c0 + 1, sc + 200) + (_c & 0);

/// Format 3-part WHAT:/WHY:/FIX: message for bracket error stored in sc+64..152.
effect(mmap) fn lsp_brk_fmt_msg(src:int, len:int, out:int, sc:int) -> int =
  let ecode = buf_u64(sc, 64) in
  ecode == 0 ? 0 : (
    let el0 = buf_u64(sc, 72) in let ec0 = buf_u64(sc, 80) in
    let ech = buf_u64(sc, 96) in let och = buf_u64(sc, 104) in
    let ol0 = buf_u64(sc, 112) in let oc0 = buf_u64(sc, 120) in
    let ols = buf_u64(sc, 128) in let exp_c = och == 123 ? 125 : 41 in
    ecode == 1 ? (
      let p0 = lsp_brk_wr_what_ex(out, 0) in
      let _q = buf_set_byte(out, p0, ech) in
      let p1 = lsp_brk_wr_at(out, p0 + 1) + (_q & 0) in
      let p2 = lsp_brk_wr_lc(out, p1, el0, ec0, sc) in
      let p3 = lsp_brk_wr_no_op(out, p2) in
      let p4 = lsp_brk_wr_why_ex(out, p3) in
      let _q2 = buf_set_byte(out, p4, ech) in
      lsp_brk_wr_q_end(out, p4 + 1) + (_q2 & 0)
    ) : (
      ecode == 2 ? (
        let p0 = lsp_brk_wr_what_mm(out, 0) in
        let _q = buf_set_byte(out, p0, ech) in
        let p1 = lsp_brk_wr_at(out, p0 + 1) + (_q & 0) in
        let p2 = lsp_brk_wr_lc(out, p1, el0, ec0, sc) in
        let p3 = lsp_brk_wr_opened(out, p2) in
        let _q2 = buf_set_byte(out, p3, och) in
        let p4 = lsp_brk_wr_at(out, p3 + 1) + (_q2 & 0) in
        let p5 = lsp_brk_wr_lc(out, p4, ol0, oc0, sc) in
        let p6 = lsp_brk_wr_colon_sp(out, p5) in
        let p7 = lsp_brk_copy_snip(src, len, ols, out, p6, sc) in
        let p8 = lsp_brk_wr_rparen(out, p7) in
        let p9 = lsp_brk_wr_why_mm(out, p8) in
        let _q3 = buf_set_byte(out, p9, exp_c) in
        lsp_brk_wr_q_end(out, p9 + 1) + (_q3 & 0)
      ) : (
        let p0 = lsp_brk_wr_what_un(out, 0) in
        let _q = buf_set_byte(out, p0, och) in
        let p1 = lsp_brk_wr_at(out, p0 + 1) + (_q & 0) in
        let p2 = lsp_brk_wr_lc(out, p1, ol0, oc0, sc) in
        let p3 = lsp_brk_wr_colon_sp(out, p2) in
        let p4 = lsp_brk_copy_snip(src, len, ols, out, p3, sc) in
        let p5 = lsp_brk_wr_why_un(out, p4) in
        let _q2 = buf_set_byte(out, p5, exp_c) in
        lsp_brk_wr_q_end(out, p5 + 1) + (_q2 & 0)
      )
    )
  );

/// Single-byte step of string/comment-aware bracket & delimiter scanner.
effect(mmap) fn lsp_brk_step(acc:int, i:int, sc:int) -> int =
  let ecode = buf_u64(sc, 64) in
  ecode != 0 ? acc : (
    let src = buf_u64(sc, 0) in let len = buf_u64(sc, 8) in
    let line0 = buf_u64(sc, 16) in let col0 = buf_u64(sc, 24) in
    let ls = buf_u64(sc, 32) in let mode = buf_u64(sc, 40) in
    let esc = buf_u64(sc, 48) in let sp = buf_u64(sc, 56) in
    let skip_next = buf_u64(sc, 136) in
    skip_next > 0 ? (
      let c_sk = buf_byte(src, i) in
      let _s = buf_set_u64(sc, 136, skip_next - 1) in
      let _lc = c_sk == 10 ? (lsp_p2(sc, 16, line0 + 1, 0) + buf_set_u64(sc, 32, i + 1)) : buf_set_u64(sc, 24, col0 + 1) in
      acc + ((_s + _lc) & 0)
    ) : (
      let c = buf_byte(src, i) in
      let c1 = (i + 1 < len) ? buf_byte(src, i + 1) : 0 in
      let _adv = c == 10 ? (lsp_p2(sc, 16, line0 + 1, 0) + buf_set_u64(sc, 32, i + 1)) : buf_set_u64(sc, 24, col0 + 1) in
      mode == 1 ? (
        c == 10 ? (let _m = buf_set_u64(sc, 40, 0) in acc + ((_adv + _m) & 0)) : (acc + (_adv & 0))
      ) : (
        mode == 2 ? (
          (c == 42 && c1 == 47) ? (
            let _m = buf_set_u64(sc, 40, 0) + buf_set_u64(sc, 136, 1) in acc + ((_adv + _m) & 0)
          ) : (acc + (_adv & 0))
        ) : (
          (mode == 3 || mode == 4) ? (
            esc != 0 ? (
              let _e = buf_set_u64(sc, 48, 0) in acc + ((_adv + _e) & 0)
            ) : (
              c == 92 ? (
                let _e = buf_set_u64(sc, 48, 1) in acc + ((_adv + _e) & 0)
              ) : (
                ((mode == 3 && c == 34) || (mode == 4 && c == 39)) ? (
                  let _m = buf_set_u64(sc, 40, 0) in acc + ((_adv + _m) & 0)
                ) : (acc + (_adv & 0))
              )
            )
          ) : (
            (c == 47 && c1 == 47) ? (
              let _m = buf_set_u64(sc, 40, 1) + buf_set_u64(sc, 136, 1) in acc + ((_adv + _m) & 0)
            ) : (
              (c == 47 && c1 == 42) ? (
                let _m = buf_set_u64(sc, 40, 2) + buf_set_u64(sc, 136, 1) in acc + ((_adv + _m) & 0)
              ) : (
                c == 34 ? (
                  let _m = buf_set_u64(sc, 40, 3) + buf_set_u64(sc, 48, 0) in acc + ((_adv + _m) & 0)
                ) : (
                  c == 39 ? (
                    let _m = buf_set_u64(sc, 40, 4) + buf_set_u64(sc, 48, 0) in acc + ((_adv + _m) & 0)
                  ) : (
                    (c == 123 || c == 40) ? (
                      sp < 512 ? (
                        let stk = sc + 304 + sp * 32 in
                        let _p = lsp_p4(stk, 0, c, line0, col0, ls) + buf_set_u64(sc, 56, sp + 1) in
                        acc + ((_adv + _p) & 0)
                      ) : (acc + (_adv & 0))
                    ) : (
                      (c == 125 || c == 41) ? (
                        sp <= 0 ? (
                          let _er = lsp_p4(sc, 64, 1, line0, col0, 0) + buf_set_u64(sc, 96, c) in
                          acc + ((_adv + _er) & 0)
                        ) : (
                          let nsp = sp - 1 in
                          let stk = sc + 304 + nsp * 32 in
                          let och = buf_u64(stk, 0) in
                          let ol0 = buf_u64(stk, 8) in
                          let oc0 = buf_u64(stk, 16) in
                          let ols = buf_u64(stk, 24) in
                          let exp_open = c == 125 ? 123 : 40 in
                          och == exp_open ? (
                            let _p = buf_set_u64(sc, 56, nsp) in acc + ((_adv + _p) & 0)
                          ) : (
                            let _er = lsp_p4(sc, 64, 2, line0, col0, 0) + lsp_p4(sc, 96, c, och, ol0, oc0) + buf_set_u64(sc, 128, ols) in
                            acc + ((_adv + _er) & 0)
                          )
                        )
                      ) : (acc + (_adv & 0))
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

/// Scan document for unmatched/mismatched '{','}','(',')' outside strings and comments; writes WHAT/WHY/FIX to out.
/// Returns error code (0=ok, 1=extra close, 2=mismatch, 3=unclosed) and sets sc+64..95 (code,line0,col0,msg_len).
effect(mmap) fn lsp_brk_diag(src:int, len:int, out:int, sc:int) -> int =
  let _init = lsp_p4(sc, 0, src, len, 0, 0) + lsp_p4(sc, 32, 0, 0, 0, 0) + lsp_p4(sc, 64, 0, 0, 0, 0) + lsp_p4(sc, 96, 0, 0, 0, 0) + lsp_p2(sc, 128, 0, 0) in
  len <= 0 ? (0 + (_init & 0)) : (
    let lim = len > 65536 ? 65536 : len in
    let _st = iterate(lsp_brk_step, lim, 0, sc) in
    let ec0 = buf_u64(sc, 64) in
    let sp = buf_u64(sc, 56) in
    let _eof = (ec0 == 0 && sp > 0) ? (
      let stk = sc + 304 + (sp - 1) * 32 in
      let och = buf_u64(stk, 0) in
      let ol0 = buf_u64(stk, 8) in
      let oc0 = buf_u64(stk, 16) in
      let ols = buf_u64(stk, 24) in
      lsp_p4(sc, 64, 3, ol0, oc0, 0) + lsp_p4(sc, 96, 0, och, ol0, oc0) + buf_set_u64(sc, 128, ols)
    ) : 0 in
    let ec = buf_u64(sc, 64) in
    let mlen = ec != 0 ? lsp_brk_fmt_msg(src, lim, out, sc) : 0 in
    let _sm = buf_set_u64(sc, 88, mlen) in
    ec + ((_init + _st + _eof + _sm) & 0)
  );

// --- gs_lsp 4.2: ATLAS_VERSION client cache (32 slots x 1024 B @ mem+327680, meta @ mem+458752) ---
/// Clears one entry slot in the RAM-backed atlas query cache.
effect(mmap) fn lsp_cache_clear_step(acc:int, i:int, mem:int) -> int =
  acc + (buf_set_u64(mem + 327680 + i * 4096, 0, 0) & 0);

/// Compares one byte of a cached query key against the incoming symbol name.
effect(mmap) fn lsp_cache_eq_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (buf_byte(buf_u64(cfg, 0), i) == buf_byte(buf_u64(cfg, 8), i) ? 1 : 0);

/// Checks atlas query cache slot i for a matching mode, version, and symbol key.
effect(mmap) fn lsp_cache_find_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let mem = buf_u64(cfg, 16) in let slot = mem + 327680 + i * 4096 in
    let tag = buf_u64(cfg, 24) in let ver = buf_u64(cfg, 32) in
    let slen = buf_u64(cfg, 40) in
    (buf_u64(slot, 0) == tag && buf_u64(slot, 8) == ver && buf_u64(slot, 16) == slen) ? (
      let _u = lsp_p2(cfg, 0, slot + 32, buf_u64(cfg, 48)) in
      (iterate(lsp_cache_eq_step, slen, 1, cfg) + (_u & 0)) == 1 ? i : -1
    ) : -1
  );

/// Looks up a version-validated cached atlas response for (lmode, sym, ver).
effect(mmap) fn lsp_cache_find(mem:int, cfg:int, lmode:int, sym:int, slen:int, ver:int) -> int =
  (slen <= 0 || slen > 95 || ver <= 0) ? -1 : (
    let _c = lsp_p4(cfg, 16, mem, lmode + 1, ver, slen) + buf_set_u64(cfg, 48, sym) in
    iterate(lsp_cache_find_step, 32, -1, cfg) + (_c & 0)
  );

/// Stores a version-tagged atlas query response in the bounded RAM cache.
effect(mmap) fn lsp_cache_put(mem:int, cfg:int, sym:int, data:int, lm_sl_dl:int, ver:int) -> int =
  let lmode = lm_sl_dl >> 40 in let slen = (lm_sl_dl >> 20) & 1048575 in let dlen = lm_sl_dl & 1048575 in
  (slen <= 0 || slen > 95 || ver <= 0 || dlen <= 0 || dlen > 3968) ? 0 : (
    let ex = lsp_cache_find(mem, cfg, lmode, sym, slen, ver) in let idx = ex >= 0 ? ex : (buf_u64(mem, 458784) & 31) in
    let _nx = ex >= 0 ? 0 : buf_set_u64(mem, 458784, (idx + 1) & 31) in let slot = mem + 327680 + idx * 4096 in
    let _h = lsp_p4(slot, 0, lmode + 1, ver, slen, dlen) in let _cs = lsp_copy_bytes(slot + 32, sym, slen, cfg) in
    let _cd = lsp_copy_bytes(slot + 128, data, dlen, cfg) in
    (_nx + _h + _cs + _cd) & 0
  );

/// Parses the numeric atlas version field from a gsd IPC response buffer.
effect(mmap) fn lsp_ver_parse_step(st:int, i:int, buf:int) -> int =
  let c = buf_byte(buf, i) in
  (c >= 48 && c <= 57) ? (((st & 4294967295) * 10 + (c - 48)) | 4294967296) : (
    (st & 4294967296) != 0 ? st : st
  );

/// Returns 1 when the cached atlas version should be refreshed from gsd.
effect(pure) fn lsp_ver_should_poll(probed:int, pc:int) -> int =
  (probed == 0 || (pc & 31) == 0) ? 1 : 0;

/// Returns the current atlas version counter, polling gsd IPC when due.
effect(mmap, net_tcp, read, write, close) fn lsp_atlas_ver_get(mem:int, cfg:int) -> int =
  let probed = buf_u64(mem, 458760) in let pc = buf_u64(mem, 458792) in
  let _spc = buf_set_u64(mem, 458792, pc + 1) in
  lsp_ver_should_poll(probed, pc) == 0 ? (buf_u64(mem, 458752) + (_spc & 0)) : (
    let cmd = mem + 127536 in let _p = lsp_p2(cmd, 0, 4996285647796589633, 11331453932370) in
    let abuf = mem + 262144 in let rn = lsp_ipc_xchg(mem, cmd + (_p & 0), 14, abuf) in
    let is_err = (rn <= 0 || (rn >= 4 && buf_byte(abuf, 0) == 69 && buf_byte(abuf, 1) == 82 && buf_byte(abuf, 2) == 82)) ? 1 : 0 in
    let lim = rn > 32 ? 32 : (rn > 0 ? rn : 0) in let pv = is_err == 1 ? 0 : (iterate(lsp_ver_parse_step, lim, 0, abuf) & 4294967295) in
    let ver = pv > 0 ? pv : 1 in let old = buf_u64(mem, 458752) in
    let _cl = (old != 0 && old != ver) ? iterate(lsp_cache_clear_step, 32, 0, mem) : 0 in let _sv = lsp_p2(mem, 458752, ver, 1) in
    ver + ((_cl + _sv + _spc) & 0)
  );

// Parse one OUT line: "<callee_fn>	<caller_path>:<line1>	<caller_fn>"
/// Formats one outgoing call edge line from gsd IPC into a JSON location item.
effect(mmap) fn lsp_ipc_out_line(buf:int, ls:int, le:int, cfg:int, mem:int) -> int =
  (le <= ls + 3) ? 0 : (
    let _c0 = lsp_p4(cfg, 0, buf, le, ls, 9) in let t1 = iterate(lsp_atlas_find_byte_step, 100, -1, cfg) + (_c0 & 0) in
    t1 <= ls ? 0 : (
      let _c1 = lsp_p4(cfg, 0, buf, le, t1 + 1, 9) in let t2b = iterate(lsp_atlas_find_byte_step, 200, -1, cfg) + (_c1 & 0) in
      let t2 = t2b > t1 ? t2b : le in let _cc = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 16, t2 - 1) + buf_set_u64(cfg, 24, t1 + 1) in
      let cp = iterate(lsp_atlas_colon_step, 160, -1, cfg) + (_cc & 0) in
      cp <= t1 + 1 ? 0 : (
        let plen = cp - (t1 + 1) in let plen_c = plen > 180 ? 180 : plen in
        let _u = lsp_p2(cfg, 0, buf, t2) in let l1 = (iterate(lsp_atlas_parse_u_step, 8, cp + 1, cfg) >> 16) + (_u & 0) in
        let l0 = l1 > 0 ? (l1 - 1) : 0 in let fn_l0 = t1 - ls in
        let fn_l = fn_l0 > 95 ? 95 : fn_l0 in
        lsp_atlas_emit_item(mem, cfg, buf + ls, buf + t1 + 1, (((fn_l) << 32) | ((plen_c) & 4294967295)), (((l0) << 32) | ((6) & 4294967295)))
      )
    )
  );

// Parse one CALLERS line: "<caller_path>:<line1>\t<caller_fn>"
/// Formats one incoming caller edge line from gsd IPC into a JSON location item.
effect(mmap) fn lsp_ipc_caller_line(buf:int, ls:int, le:int, cfg:int, mem:int) -> int =
  let q = buf_u64(cfg, 48) in let qlen = buf_u64(cfg, 56) in
  let lmode = buf_u64(cfg, 88) in
  (le <= ls + 3) ? 0 : (
    let _c0 = lsp_p4(cfg, 0, buf, le, ls, 9) in let t1 = iterate(lsp_atlas_find_byte_step, 200, -1, cfg) + (_c0 & 0) in
    t1 <= ls ? 0 : (
      let _cc = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 16, t1 - 1) + buf_set_u64(cfg, 24, ls) in
      let cp = iterate(lsp_atlas_colon_step, 160, -1, cfg) + (_cc & 0) in
      cp <= ls ? 0 : (
        let plen = cp - ls in let plen_c = plen > 180 ? 180 : plen in
        let _u = lsp_p2(cfg, 0, buf, t1) in let l1 = (iterate(lsp_atlas_parse_u_step, 8, cp + 1, cfg) >> 16) + (_u & 0) in
        let l0 = l1 > 0 ? (l1 - 1) : 0 in let fn_s = t1 + 1 in
        let fn_l0 = le > fn_s ? (le - fn_s) : 0 in let fn_l = fn_l0 > 95 ? 95 : fn_l0 in
        let em_s = (lmode == 4 && fn_l > 0) ? (buf + fn_s) : q in let em_l = (lmode == 4 && fn_l > 0) ? fn_l : qlen in
        lsp_atlas_emit_item(mem, cfg, em_s, buf + ls, (((em_l) << 32) | ((plen_c) & 4294967295)), (((l0) << 32) | ((lmode) & 4294967295)))
      )
    )
  );

// --- gs_lsp 4.7: cross-file WorkspaceEdit table (mem+475136, 32x256 B, cnt@475128, mask@475120) ---
/// Compares one byte of two URI buffers for cross-file rename deduplication.
effect(mmap) fn lsp_xf_eq_step(ok:int, j:int, st:int) -> int =
  ok == 0 ? 0 : (buf_byte(buf_u64(st, 0), j) == buf_byte(buf_u64(st, 8), j) ? 1 : 0);

/// Returns 1 if two URI byte slices are identical in length and content.
effect(mmap) fn lsp_xf_uri_eq(p1:int, l1:int, p2:int, l2:int, cfg:int) -> int =
  (l1 != l2 || l1 <= 0) ? 0 : (
    let _s = lsp_p2(cfg, 0, p1, p2) in
    iterate(lsp_xf_eq_step, l1, 1, cfg) + (_s & 0)
  );

/// Returns 1 if the given URI matches the currently active document URI.
effect(mmap) fn lsp_xf_matches_live(mem:int, uri_ptr:int, ulen:int, cfg:int) -> int =
  let sav_u = buf_u64(mem, 471296) in
  sav_u == 0 ? 0 : (
    let lp = mem + 471040 in let exact = lsp_xf_uri_eq(lp, sav_u, uri_ptr, ulen, cfg) in
    exact == 1 ? 1 : (
      (sav_u > 7 && sav_u - 7 == ulen) ? lsp_xf_uri_eq(lp + 7, ulen, uri_ptr, ulen, cfg) : 0
    )
  );

/// Appends a cross-file occurrence (URI, line, col) to the rename edit list.
effect(mmap) fn lsp_xf_add(mem:int, cfg:int, uri_ptr:int, ulen:int, l0:int, c0:int) -> int =
  let cnt = buf_u64(mem, 475128) in let ul = ulen > 220 ? 220 : ulen in
  (cnt >= 32 || ul <= 0 || lsp_xf_matches_live(mem, uri_ptr, ul, cfg) == 1) ? 0 : (
    let ent = mem + 475136 + cnt * 256 in let _h = lsp_p4(ent, 0, l0, c0, ul, 0) in
    let _cu = lsp_copy_bytes(ent + 24, uri_ptr, ul, cfg) in let _sc = buf_set_u64(mem, 475128, cnt + 1) in
    1 + ((_h + _cu + _sc) & 0)
  );

/// Parses one cross-file reference line from gsd IPC and records it for rename.
effect(mmap) fn lsp_ipc_xfile_line(buf:int, ls:int, le:int, cfg:int, mem:int) -> int =
  (le <= ls + 3) ? 0 : (
    let _c0 = lsp_p4(cfg, 0, buf, le, ls, 9) in let t1 = iterate(lsp_atlas_find_byte_step, 200, -1, cfg) + (_c0 & 0) in
    t1 <= ls ? 0 : (
      let _cc = buf_set_u64(cfg, 0, buf) + buf_set_u64(cfg, 16, t1 - 1) + buf_set_u64(cfg, 24, ls) in
      let cp = iterate(lsp_atlas_colon_step, 160, -1, cfg) + (_cc & 0) in
      cp <= ls ? 0 : (
        let plen = cp - ls in let _u = lsp_p2(cfg, 0, buf, t1) in
        let l1 = (iterate(lsp_atlas_parse_u_step, 8, cp + 1, cfg) >> 16) + (_u & 0) in let l0 = l1 > 0 ? (l1 - 1) : 0 in
        lsp_xf_add(mem, cfg, buf + ls, plen, l0, 0)
      )
    )
  );

/// Splits a gsd IPC response buffer into lines and dispatches matching records.
effect(mmap) fn lsp_ipc_scan_step(st:int, i:int, cfg:int) -> int =
  let done = buf_u64(cfg, 64) in
  done != 0 ? st : (
    let buf = buf_u64(cfg, 32) in let n = buf_u64(cfg, 40) in
    let q = buf_u64(cfg, 48) in let qlen = buf_u64(cfg, 56) in
    let mem = buf_u64(cfg, 72) in let lmode = buf_u64(cfg, 88) in
    let in_cal = buf_u64(cfg, 112) in
    i >= n ? st : (
      buf_byte(buf, i) != 10 ? st : (
        let llen = i - st in
        let is_def = (llen > 4 && (buf_u64(buf, st) & 4294967295) == 541476164) ? 1 : 0 in
        let ok = (lmode == 1) ? (
          lsp_atlas_check_line(buf, (((st) << 32) | ((i) & 4294967295)), q, qlen, cfg, mem)
        ) : (lmode == 7) ? (
          is_def == 1 ? (
            let _hc = lsp_p4(cfg, 0, buf + st + 4, mem + 127700, llen - 4, 0) in let hl = iterate(lsp_hover_esc_step, llen - 4, 0, cfg) + (_hc & 0) in
            let _sv = buf_set_u64(mem, 127680, hl) in
            (hl > 0 ? 1 : 0) + (_sv & 0)
          ) : 0
        ) : (lmode == 0 || lmode == 5) ? (
          is_def == 1 ? lsp_atlas_check_line(buf, (((st + 4) << 32) | ((i) & 4294967295)), q, qlen, cfg, mem) : 0
        ) : (lmode == 6) ? (
          (llen > 4 && (buf_u64(buf, st) & 4294967295) == 542397775)
            ? lsp_ipc_out_line(buf, st + 4, i, cfg, mem)
            : 0
        ) : (
          in_cal == 0 ? (
            (llen >= 8 && buf_u64(buf + st, 0) == 4418966116966875459)
              ? (let _sc = buf_set_u64(cfg, 112, 1) in (_sc & 0))
              : 0
          ) : (lmode == 8 ? lsp_ipc_xfile_line(buf, st, i, cfg, mem) : lsp_ipc_caller_line(buf, st, i, cfg, mem))
        ) in
        let _sf = (ok == 1 && (lmode == 0 || lmode == 5 || lmode == 7 || buf_u64(cfg, 104) >= 16 || buf_u64(cfg, 96) > 15000)) ? buf_set_u64(cfg, 64, 1) : 0 in
        (i + 1) + (_sf & 0)
      )
    )
  );

// Authoritative empty RAM-atlas reply check (prevents slow TSV fallback on miss).
/// Returns 1 if the gsd IPC response buffer contains no result records.
effect(mmap) fn lsp_ipc_is_empty(abuf:int, rn:int, lmode:int) -> int =
  (lmode == 1 && rn >= 1 && buf_byte(abuf, 0) == 10) ? 1 : (
    (lmode == 6 && rn >= 11 && buf_u64(abuf, 0) == 4707474734304220495 && buf_byte(abuf, 8) == 76 && buf_byte(abuf, 9) == 61 && buf_byte(abuf, 10) == 48) ? 1 : 0
  );

// Query RAM atlas via /run/gsd/gsd-ipc.sock. Returns 0 on miss/unavailable (caller falls back to TSV).
/// Queries the resident gsd daemon over AF_UNIX IPC with cache lookup and update.
effect(mmap, openat, read, close, write, net_tcp) fn lsp_ipc_query_atlas(mem:int, cfg:int, q:int, qlen:int, lmode:int) -> int =
  ((lmode != 1 && qlen <= 0) || qlen > 95) ? 0 : (
    let kind = (lmode == 3 || lmode == 4 || lmode == 6) ? 1 : 0 in
    (lmode != 1 && lsp_atlas_has_local(mem, kind) == 1) ? 0 : (
      let cmd = mem + 127536 in let plen = lmode == 1 ? 11 : (lmode == 6 ? 15 : 12) in
      let _p0 = lmode == 1
        ? lsp_p2(cmd, 0, 5280012424320930881, 2114638)
        : (lmode == 6
          ? lsp_p2(cmd, 0, 6147236827566462017, 9085600817694548)
          : lsp_p2(cmd, 0, 6147799777519883329, 542724677)) in
      let _cp = qlen > 0 ? lsp_copy_bytes(cmd + plen, q, qlen, cfg) : 0 in let _nl = buf_set_byte(cmd, plen + qlen, 10) in
      let clen = plen + qlen + 1 in let abuf = mem + 262144 in
      let rn = lsp_ipc_xchg(mem, cmd + ((_p0 + _cp + _nl) & 0), clen, abuf) in
      let _c0 = lsp_p4(cfg, 32, abuf, rn, q, qlen) + lsp_p4(cfg, 64, 0, mem, 0, lmode) + lsp_p4(cfg, 96, 0, 0, 0, 0) in
      lsp_ipc_is_empty(abuf, rn, lmode) == 1
        ? ((_c0 & 0) - 1)
        : ((rn <= 4 || ((buf_u64(abuf, 0) & 4294967295) == 542265925))
          ? (_c0 & 0)
          : (
          let _s = iterate(lsp_ipc_scan_step, rn, 0, cfg) in
          ((lmode == 0 || lmode == 7) ? (buf_u64(cfg, 64) > 0 ? 1 : 0) : (lmode == 8 ? buf_u64(mem, 475128) : buf_u64(cfg, 96))) + ((_c0 + _s) & 0)
        ))
    )
  );

/// Queries atlas symbols or callers via gsd IPC with local TSV fallback.
effect(mmap, openat, read, close, write, net_tcp) fn lsp_atlas_scan(mem:int, cfg:int, q:int, qlen:int, lmode:int) -> int =
  (lmode != 1 && qlen <= 0) ? 0 : (
    let ipc_r = lsp_ipc_query_atlas(mem, cfg, q, qlen, lmode) in
    ipc_r > 0 ? ipc_r : (ipc_r == -1 ? 0 : (
      let fd = lsp_atlas_open(mem, (lmode == 3 || lmode == 4 || lmode == 6) ? 1 : 0) in
      fd < 0 ? 0 : (
        let _c = lsp_p4(cfg, 48, q, qlen, 0, mem) + lsp_p4(cfg, 80, fd, lmode, 0, 0) in let _s = iterate(lsp_atlas_read_step, 256, 0, cfg) in
        let _cl = sys_close(fd) in
        (lmode == 0 ? (buf_u64(cfg, 64) > 0 ? 1 : 0) : buf_u64(cfg, 96)) + ((_c + _s + _cl) & 0)
      )
    ))
  );

/// Handles definition, references, hover, and callHierarchy LSP requests.
effect(mmap, openat, read, close, write, net_tcp) fn lsp_handle_query(buf:int, n:int, mode:int, mem:int) -> int =
  let cfg = mem + 256 in let sc = mem + 384 in
  let req_id = lsp_req_id(buf, n, cfg, mem) in let idx = lsp_resolve_at(buf, n, cfg, mem) in
  let id_len = lsp_dec_len(req_id, sc) in let ok = idx >= 0 ? 1 : 0 in
  let ent = ok == 1 ? (mem + 20480 + idx * 256) : mem in let alen = ok == 1 ? buf_u64(ent, 0) : 0 in
  let sym_len = buf_u64(mem, 24648) in let _ld = (ok == 1 && sym_len > 0) ? lsp_load_trans_syms(ent, cfg, mem) : 0 in
  let si = (ok == 1 && sym_len > 0) ? lsp_find_trans_sym(mem + 24584, sym_len, cfg, mem) : -1 in let need_at = ((ok == 0 || si < 0) && sym_len > 0) ? 1 : 0 in
  let aver = need_at == 1 ? lsp_atlas_ver_get(mem, cfg) : 0 in
  let c_def = (mode == 0 && need_at == 1) ? lsp_cache_find(mem, cfg, 0, mem + 24584, sym_len, aver) : -1 in
  let _cd_ld = c_def >= 0 ? (let sl = mem + 327680 + c_def * 4096 in let pl = buf_u64(sl, 136) in lsp_p2(mem, 127088, pl, buf_u64(sl, 128)) + lsp_copy_bytes(mem + 127104, sl + 144, pl, cfg)) : 0 in
  let at_hit = (mode == 0 && need_at == 1) ? (c_def >= 0 ? 1 : (let r = lsp_atlas_scan(mem, cfg, mem + 24584, sym_len, 0) in let _st = r == 1 ? (let pl = buf_u64(mem, 127088) in let tmp = mem + 110592 in let _pk = lsp_p2(tmp, 0, buf_u64(mem, 127096), pl) + lsp_copy_bytes(tmp + 16, mem + 127104, pl, cfg) in lsp_cache_put(mem, cfg, mem + 24584, tmp + (_pk & 0), (((0) << 40) | (((sym_len) & 1048575) << 20) | ((pl + 16) & 1048575)), aver)) : 0 in r + (_st & 0))) : 0 in
  let c_hv = (mode == 1 && need_at == 1) ? lsp_cache_find(mem, cfg, 7, mem + 24584, sym_len, aver) : -1 in
  let _ch_ld = c_hv >= 0 ? (let sl = mem + 327680 + c_hv * 4096 in let dl = buf_u64(sl, 24) in buf_set_u64(mem, 127680, dl) + lsp_copy_bytes(mem + 127700, sl + 128, dl, cfg)) : 0 in
  let hv_brief = (mode == 1 && need_at == 1 && c_hv < 0) ? lsp_hv_query_brief(mem, cfg, mem + 24584, sym_len, mem + 127700) : 0 in
  let hv_hit = (mode == 1 && need_at == 1) ? (c_hv >= 0 ? 1 : (hv_brief == 1 ? (let _st = lsp_cache_put(mem, cfg, mem + 24584, mem + 127700, (((7) << 40) | (((sym_len) & 1048575) << 20) | ((buf_u64(mem, 127680)) & 1048575)), aver) in 1 + (_st & 0)) : (let r = lsp_ipc_query_atlas(mem, cfg, mem + 24584, sym_len, 7) in let _st = r == 1 ? lsp_cache_put(mem, cfg, mem + 24584, mem + 127700, (((7) << 40) | (((sym_len) & 1048575) << 20) | ((buf_u64(mem, 127680)) & 1048575)), aver) : 0 in r + (_st & 0)))) : 0 in
  let hv_len0 = hv_hit == 1 ? buf_u64(mem, 127680) : 0 in
  let hv_has_prot = (hv_hit == 1 && hv_len0 > 0) ? lsp_hv_has_canon(mem + 127700, hv_len0, cfg) : 0 in
  let hv_is_brief = (hv_hit == 1 && hv_len0 >= 8 && buf_byte(mem + 127700, 0) == 66 && buf_byte(mem + 127700, 1) == 82 && buf_byte(mem + 127700, 2) == 73 && buf_byte(mem + 127700, 3) == 69 && buf_byte(mem + 127700, 4) == 70) ? 1 : 0 in
  let hv_canon = (hv_has_prot == 1 && hv_is_brief == 0) ? 1 : 0 in
  let _hv_cb = hv_canon == 1 ? lsp_hv_put_canon_badge(mem + 127700 + hv_len0) : 0 in
  let hv_len = hv_canon == 1 ? (hv_len0 + 72) : hv_len0 in
  let loc_si = (mode == 1 && ok == 0 && hv_hit == 0 && sym_len > 0) ? lsp_hv_find_doc_sym(mem + 24584, sym_len, mem, cfg) : -1 in
  let loc_len = loc_si >= 0 ? lsp_hv_build_local_card(mem + 196608, buf_u64(mem, 26608), buf_u64(mem + 73728 + loc_si * 128, 8), mem + 925696, cfg) : 0 in
  let tr_len = (mode == 1 && hv_hit == 0 && loc_len == 0 && si >= 0) ? lsp_hv_build_trans_card(mem + 77824 + si * 256, mem + 925696, cfg, mem) : 0 in
  let miss_len = (mode == 1 && ok == 0 && hv_hit == 0 && loc_len == 0 && tr_len == 0 && sym_len > 0) ? lsp_hv_build_miss_card(mem + 24584, sym_len, mem + 925696, cfg) : 0 in
  let card_ptr = hv_hit == 1 ? (mem + 127700) : (mem + 925696) in
  let card_len0 = hv_hit == 1 ? hv_len : (loc_len > 0 ? loc_len : (tr_len > 0 ? tr_len : miss_len)) in
  let rm_len = (mode == 1 && card_len0 > 0 && card_len0 <= 1650) ? lsp_hv_rm_append(card_ptr, card_len0, cfg, mem) : 0 in
  let card_len = card_len0 + rm_len in
  let _cck = (_cd_ld + _ch_ld + _hv_cb) & 0 in
  let ok2 = (ok == 1 || at_hit == 1 || hv_hit == 1 || (mode == 1 && card_len > 0)) ? 1 : 0 in let te = si >= 0 ? (mem + 77824 + si * 256) : mem in
  let uri_ptr = at_hit == 1 ? (mem + 127104) : (si >= 0 ? (te + 128) : (ent + 80)) in
  let plen = at_hit == 1 ? buf_u64(mem, 127088) : (ok == 1 ? (si >= 0 ? buf_u64(te, 32) : buf_u64(ent, 8)) : 0) in
  let l0 = at_hit == 1 ? buf_u64(mem, 127096) : (si >= 0 ? buf_u64(te, 8) : 0) in let c0 = at_hit == 1 ? 0 : (si >= 0 ? buf_u64(te, 16) : 0) in
  let c1 = at_hit == 1 ? sym_len : (si >= 0 ? (c0 + sym_len) : 1) in let rlen = (ok2 == 1 && mode == 0) ? lsp_wr_range(mem + 110592, 0, l0, c0, c1, sc) : 0 in
  let blen = ok2 == 0 ? (37 + id_len) : (
    mode == 0 ? ((buf_byte(uri_ptr, 0) == 47 ? 59 : 60) + id_len + plen + rlen) : (
      card_len > 0 ? (76 + id_len + card_len) : (91 + id_len + alen + plen)
    )
  ) in
  let _h = lsp_send_rpc_hdr(mem, req_id, blen) in
  let _b2 = ok2 == 0 ? sys_write(1, ",\"result\":null}", 15) : (
    mode == 0 ? (
      let _d0 = buf_byte(uri_ptr, 0) == 47 ? sys_write(1, ",\"result\":{\"uri\":\"file://", 25) : sys_write(1, ",\"result\":{\"uri\":\"file:///", 26) in
      let _d1 = sys_write(1, uri_ptr, plen) in
      let _d2 = sys_write(1, "\",\"range\":", 10) in
      let _d3 = sys_write(1, mem + 110592, rlen) in
      let _d4 = sys_write(1, "}}", 2) in
      (_d0+_d1+_d2+_d3+_d4) & 0
    ) : card_len > 0 ? (
      let _v0 = sys_write(1, ",\"result\":{\"contents\":{\"kind\":\"markdown\",\"value\":\"", 50) in
      let _v1 = sys_write(1, card_ptr, card_len) in
      let _v2 = sys_write(1, "\"}}}", 4) in
      (_v0 + _v1 + _v2) & 0
    ) : (
      let _v0 = sys_write(1, ",\"result\":{\"contents\":{\"kind\":\"markdown\",\"value\":\"import `", 58) in
      let _v1 = sys_write(1, ent + 16, alen) in let _v2 = sys_write(1, "` -> `", 6) in
      let _v3 = sys_write(1, uri_ptr, plen) in
      let _v4 = sys_write(1, "`\"}}}", 5) in
      (_v0 + _v1 + _v2 + _v3 + _v4) & 0
    )
  ) in
  ((_h+_b2+_ld+_cck) & 0) + 1;

/// Append completion items JSON from transitive table mem+77824 into mem+110592 (16 KiB).
effect(mmap) fn lsp_comp_item_step(pos:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in let cnt = buf_u64(mem, 24688) in
  let dst = mem + 110592 in let sc = mem + 384 in
  (i >= cnt || pos >= 15000) ? pos : (
    let te = mem + 77824 + i * 256 in let nlen = buf_u64(te, 24) in
    let p0 = i > 0 ? (let _u = buf_set_byte(dst, pos, 44) in pos + 1 + (_u & 0)) : pos in let _k0 = lsp_p2(dst, p0, 2480468967989977723, 8762) in
    let _cp = lsp_copy_bytes(dst + p0 + 10, te + 40, nlen, cfg) in let p2 = p0 + 10 + nlen in
    let _k1 = buf_set_u64(dst,p2,2478227094008638498)+buf_set_byte(dst,p2+8,58) in let p3 = lsp_wr_dec(dst, p2 + 9, buf_u64(te, 0), sc) in
    let _k2 = buf_set_byte(dst, p3, 125) in
    p3 + 1 + ((_k0 + _cp + _k1 + _k2) & 0)
  );

/// Handle textDocument/completion on alias.<sym> across transitive import graph.
effect(mmap, openat, read, close, write) fn lsp_handle_completion(buf:int, n:int, mem:int) -> int =
  let cfg = mem + 256 in let sc = mem + 384 in
  let req_id = lsp_req_id(buf, n, cfg, mem) in let idx = lsp_resolve_at(buf, n, cfg, mem) in
  let cnt = idx >= 0 ? lsp_load_trans_syms(mem + 20480 + idx * 256, cfg, mem) : 0 in let _c0 = buf_set_u64(cfg, 48, mem) in
  let items_len = cnt > 0 ? iterate(lsp_comp_item_step, cnt, 0, cfg) : 0 in let id_len = lsp_dec_len(req_id, sc) in
  let blen = 66 + id_len + items_len in let _h = lsp_send_rpc_hdr(mem, req_id, blen) in
  let _b2 = sys_write(1, ",\"result\":{\"isIncomplete\":false,\"items\":[", 41) in
  let _b3 = items_len > 0 ? sys_write(1, mem + 110592, items_len) : 0 in
  let _b4 = sys_write(1, "]}}", 3) in
  ((_h+_b2+_b3+_b4+_c0) & 0) + 1;

// lcfg layout: +0: buf, +8: hdr, +16: body, +24: pat_init, +32: pat_shut, +40: cfg, +48: sc, +56: mem
// Exact LSP method comparator (length + masked u64 words; zero writes, zero prefix collisions).
// --- gs_lsp 4.3: textDocument/signatureHelp from cached RAM-atlas DEF (0 TSV scans) ---
/// Handles textDocument/signatureHelp requests for the active call site.
effect(mmap, openat, read, close, write, net_tcp) fn lsp_handle_sig_help(buf:int, n:int, mem:int) -> int =
  let cfg = mem + 256 in let sc = mem + 384 in
  let req_id = lsp_req_id(buf, n, cfg, mem) in let id_len = lsp_dec_len(req_id, sc) in
  let p_ln = mem + 1440 in let p_ch = mem + 1456 in
  let _k0 = buf_set_u64(p_ln, 0, 16363367688662050) + lsp_p2(p_ch, 0, 8386654074982392610, 975336037) in
  let kl = lsp_find_key(buf, n, p_ln, 7, cfg) in let kc = lsp_find_key(buf, n, p_ch, 12, cfg) in
  let sline = lsp_parse_u_after(buf, n, kl, 0, cfg) in let sch = lsp_parse_u_after(buf, n, kc, 0, cfg) in
  let _ap0 = buf_set_u64(cfg, 120, 0) in
  let call_hit = lsp_sig_find_call(mem + 196608, buf_u64(mem, 26608), sline, sch, cfg, mem) + ((_k0 + _ap0) & 0) in
  let ap = call_hit == 1 ? buf_u64(cfg, 120) : 0 in
  let _ra = call_hit == 0 ? lsp_resolve_at(buf, n, cfg, mem) : 0 in
  let sym_len = buf_u64(mem, 24648) + (_ra & 0) in
  let loc_si = sym_len > 0 ? lsp_hv_find_doc_sym(mem + 24584, sym_len, mem, cfg) : -1 in
  let loc_sig_len = loc_si >= 0 ? (
    let l0 = buf_u64(mem + 73728 + loc_si * 128, 8) in
    let ls = lsp_hv_line_start(mem + 196608, buf_u64(mem, 26608), l0, cfg) in
    ls < 0 ? 0 : (
      let le = lsp_hv_line_end(mem + 196608, buf_u64(mem, 26608), ls, cfg) in
      let slen = (le - ls) > 508 ? 508 : ((le - ls) < 0 ? 0 : (le - ls)) in
      let _ec = lsp_p4(cfg, 0, mem + 196608 + ls, mem + 925696, slen, 0) in
      slen > 0 ? (iterate(lsp_hover_esc_step, slen, 0, cfg) + (_ec & 0)) : 0
    )
  ) : 0 in
  let aver = (loc_sig_len == 0 && sym_len > 0) ? lsp_atlas_ver_get(mem, cfg) : 0 in
  let c_hv = (loc_sig_len == 0 && sym_len > 0) ? lsp_cache_find(mem, cfg, 7, mem + 24584, sym_len, aver) : -1 in
  let _ch_ld = c_hv >= 0 ? (let sl = mem + 327680 + c_hv * 4096 in let dl = buf_u64(sl, 24) in buf_set_u64(mem, 127680, dl) + lsp_copy_bytes(mem + 127700, sl + 128, dl, cfg)) : 0 in
  let hv_hit = (loc_sig_len == 0 && sym_len > 0) ? (c_hv >= 0 ? 1 : (let r = lsp_ipc_query_atlas(mem, cfg, mem + 24584, sym_len, 7) in let _st = r == 1 ? lsp_cache_put(mem, cfg, mem + 24584, mem + 127700, (((7) << 40) | (((sym_len) & 1048575) << 20) | ((buf_u64(mem, 127680)) & 1048575)), aver) : 0 in r + (_st & 0))) : 0 in
  let sig_ptr = loc_sig_len > 0 ? (mem + 925696) : (mem + 127700) in
  let sig_len = loc_sig_len > 0 ? loc_sig_len : (hv_hit == 1 ? buf_u64(mem, 127680) : 0) in
  let ap_len = lsp_dec_len(ap, sc) in
  let blen = sig_len > 0 ? (117 + id_len + sig_len + ap_len) : (37 + id_len) in
  let _h = lsp_send_rpc_hdr(mem, req_id, blen) in
  let _b = sig_len == 0 ? sys_write(1, ",\"result\":null}", 15) : (
    let _s0 = sys_write(1, ",\"result\":{\"signatures\":[{\"label\":\"", 35) in
    let _s1 = sys_write(1, sig_ptr, sig_len) in
    let _s2 = sys_write(1, "\",\"parameters\":[]}],\"activeSignature\":0,\"activeParameter\":", 58) in
    let _apw = lsp_wr_dec(mem + 922112, 0, ap, sc) in
    let _s3 = sys_write(1, mem + 922112, ap_len) in
    let _s4 = sys_write(1, "}}", 2) in
    (_s0 + _s1 + _s2 + _apw + _s3 + _s4) & 0
  ) in
  ((_h + _b + _ch_ld) & 0) + 1;

/// Checks whether buffer p at offset off matches a packed little-endian 8-byte word.
effect(mmap) fn lsp_m_w(p:int, off:int, tl:int, w:int) -> int =
  let rem = tl - off in
  rem <= 0 ? 1 : (
    let mask = rem >= 8 ? -1 : ((1 << (rem * 8)) - 1) in
    ((buf_u64(p, off) & mask) == w) ? 1 : 0
  );

/// Compares an LSP method name against four packed 64-bit word constants.
effect(mmap) fn lsp_m_eq(p:int, ml_tl:int, w0:int, w1:int, w2:int, w3:int) -> int =
  let ml = ml_tl >> 32 in let tl = ml_tl & 4294967295 in
  (ml == tl && lsp_m_w(p, 0, tl, w0) == 1 && lsp_m_w(p, 8, tl, w1) == 1 && lsp_m_w(p, 16, tl, w2) == 1 && lsp_m_w(p, 24, tl, w3) == 1) ? 1 : 0;

/// Processes one framing and dispatch iteration of the stdio JSON-RPC event loop.
effect(mmap, openat, read, close, write, net_tcp, exit_group) fn lsp_stdio_step(done:int, i:int, lcfg:int) -> int =
  done != 0 ? 1 : (
    let buf = buf_u64(lcfg, 0) in let hdr = buf_u64(lcfg, 8) in
    let pi = buf_u64(lcfg, 24) in let ps = buf_u64(lcfg, 32) in
    let cfg = buf_u64(lcfg, 40) in let sc = buf_u64(lcfg, 48) in
    let mem = buf_u64(lcfg, 56) in let t = mem + 1800 in
    let bp0 = buf_u64(lcfg, 64) in let be0 = buf_u64(lcfg, 72) in
    let eof0 = buf_u64(lcfg, 80) in let he0 = be0 > bp0 ? lsp_find_hdr_end(buf, bp0, be0, cfg) : -1 in
    let _pl = buf_set_u64(t, 0, 16440397810001228) in let kl0 = he0 >= 0 ? lsp_find_key(buf + bp0, he0 - bp0, t, 7, cfg) : -1 in
    let cl0 = kl0 >= 0 ? lsp_parse_u_after(buf + bp0, he0 - bp0, kl0, 1, cfg) : -1 in let av0 = he0 >= 0 ? (be0 - (he0 + 4)) : 0 in
    let ready = (he0 >= 0 && ((cl0 >= 0 && cl0 <= av0) || (cl0 < 0 && eof0 == 1))) ? 1 : 0 in
    ready == 0 ? (
      eof0 == 1 ? 1 : (
        let rem = be0 - bp0 in let _mv = (bp0 > 0 && rem > 0) ? lsp_copy_bytes(buf, buf + bp0, rem, cfg) : 0 in
        let rn = rem < 65536 ? sys_read(0, buf + rem, 65536 - rem) : 0 in
        let _st = rn <= 0
          ? (lsp_p2(lcfg, 64, 0, rem) + buf_set_u64(lcfg, 80, 1))
          : (buf_set_u64(lcfg, 64, 0) + buf_set_u64(lcfg, 72, rem + rn) + buf_set_u64(lcfg, 80, 0)) in
        ((_mv + _st + _pl + i) & 0)
      )
    ) : (
      let fb = buf + he0 + 4 in let n = cl0 >= 0 ? cl0 : av0 in
      let nb = he0 + 4 + n in let _sc = lsp_p2(lcfg, 64, nb, be0) in
      let _pm = lsp_p2(t, 0, 2478228189380701474, 58) in let km = lsp_find_key(fb, n, t, 9, cfg) + (_pm & 0) in
      let k0 = km >= 0 ? lsp_skip_ws(fb, km, n, cfg) : -1 in let mp_i = (k0 >= 0 && buf_byte(fb, k0) == 34) ? (k0 + 1) : -1 in
      let mp = mp_i >= 0 ? (fb + mp_i) : fb in let ml = mp_i >= 0 ? lsp_str_len_q(fb, n, mp_i, cfg) : 0 in
      let hi = lsp_m_eq(mp, (((ml) << 32) | ((10) & 4294967295)), 7596553777019711081, 25978, 0, 0) in let hs = lsp_m_eq(mp, (((ml) << 32) | ((8) & 4294967295)), 7959953343641905267, 0, 0, 0) in
      let ho = lsp_m_eq(mp, (((ml) << 32) | ((20) & 4294967295)), 8458726864934430068, 7235424431327044973, 1852141647, 0) in
      let hv = lsp_m_eq(mp, (((ml) << 32) | ((20) & 4294967295)), 8458726864934430068, 7235424431327044973, 1702256979, 0) in
      let hc = lsp_m_eq(mp, (((ml) << 32) | ((22) & 4294967295)), 8458726864934430068, 7235424431327044973, 111494907914307, 0) in
      let hd = lsp_m_eq(mp, (((ml) << 32) | ((23) & 4294967295)), 8458726864934430068, 7378413719496058221, 31084746153487977, 0) in
      let hh = lsp_m_eq(mp, (((ml) << 32) | ((18) & 4294967295)), 8458726864934430068, 8534154371916522861, 29285, 0) in
      let hcp = lsp_m_eq(mp, (((ml) << 32) | ((23) & 4294967295)), 8458726864934430068, 7885630528017032557, 31084746153225328, 0) in
      let hds = lsp_m_eq(mp, (((ml) << 32) | ((27) & 4294967295)), 8458726864934430068, 7165055687149380973, 7888427981849587061, 7106402) in
      let hws = lsp_m_eq(mp, (((ml) << 32) | ((16) & 4294967295)), 7161128523522010999, 7813572100839649125, 0, 0) in
      let hrf = lsp_m_eq(mp, (((ml) << 32) | ((23) & 4294967295)), 8458726864934430068, 7378429112658847085, 32481100050035301, 0) in
      let hpr = lsp_m_eq(mp, (((ml) << 32) | ((26) & 4294967295)), 8458726864934430068, 7310028494294902125, 7020660273680900464, 25965) in
      let hrn = lsp_m_eq(mp, (((ml) << 32) | ((19) & 4294967295)), 8458726864934430068, 7954889864962270573, 6647137, 0) in
      let hca = lsp_m_eq(mp, (((ml) << 32) | ((23) & 4294967295)), 8458726864934430068, 7237112181675681133, 31084746153083237, 0) in
      let hst = lsp_m_eq(mp, (((ml) << 32) | ((32) & 4294967295)), 8458726864934430068, 7882833370435970413, 7741499070420905569, 7812748535324175973) in
      let hic = lsp_m_eq(mp, (((ml) << 32) | ((27) & 4294967295)), 8243110452749164899, 7955942415215587937, 7008559169031466851, 7564396) in
      let hpch = (lsp_m_eq(mp, (((ml) << 32) | ((33) & 4294967295)), 8458726864934430068, 7310028494294902125, 7812726395673665904, 7521981565495503176) == 1 && buf_byte(mp, 32) == 121) ? 1 : 0 in
      let hoc = lsp_m_eq(mp, (((ml) << 32) | ((27) & 4294967295)), 8243110452749164899, 8462034423341347425, 7008559169031595892, 7564396) in
      let hsh = lsp_m_eq(mp, (((ml) << 32) | ((26) & 4294967295)), 8458726864934430068, 7451613706115245421, 7298194738425127278, 28780) in
      let hcl = lsp_m_eq(mp, (((ml) << 32) | ((21) & 4294967295)), 8458726864934430068, 7235424431327044973, 435728378947, 0) in
      let hstd = (lsp_m_eq(mp, (((ml) << 32) | ((38) & 4294967295)), 8458726864934430068, 7882833370435970413, 7741499070420905569, 7812748535324175973) == 1 && (buf_u64(mp, 32) & 281474976710655) == 107152662684719) ? 1 : 0 in
      let hdh = lsp_m_eq(mp, (((ml) << 32) | ((30) & 4294967295)), 8458726864934430068, 7165055687149380973, 7451566723366743413, 127991760383080) in
      let hfr = lsp_m_eq(mp, (((ml) << 32) | ((25) & 4294967295)), 8458726864934430068, 7813576232513987949, 7453001439895251300, 101) in
      let hsr = lsp_m_eq(mp, (((ml) << 32) | ((27) & 4294967295)), 8458726864934430068, 7810775776398042477, 7012788994558944101, 6645614) in
      let hfm = lsp_m_eq(mp, (((ml) << 32) | ((23) & 4294967295)), 8458726864934430068, 8245921796741555565, 29113321805603181, 0) in
      let need_uri = lsp_rpc_ch_need(lsp_rpc_ref_need((ho == 1 || hv == 1 || hc == 1 || hcl == 1 || hd == 1 || hh == 1 || hcp == 1 || hds == 1 || hpr == 1 || hrn == 1 || hca == 1 || hst == 1 || hstd == 1 || hsh == 1 || hdh == 1 || hfr == 1 || hsr == 1 || hfm == 1) ? 1 : 0, hrf), hic, hpch, hoc) in
      let b0 = n > 0 ? lsp_skip_ws(fb, 0, n, cfg) : -1 in
      let is_obj = (b0 >= 0 && b0 < n && buf_byte(fb, b0) == 123) ? 1 : 0 in
      let has_m = mp_i >= 0 ? 1 : 0 in
      let _jk = (is_obj == 1 && has_m == 1) ? lsp_p2(t, 0, 7165352825788262946, 14882) : 0 in
      let kj = (is_obj == 1 && has_m == 1) ? (lsp_find_key(fb, n, t, 10, cfg) + (_jk & 0)) : -1 in
      let j0 = kj >= 0 ? lsp_skip_ws(fb, kj, n, cfg) : -1 in
      let jp_i = (j0 >= 0 && buf_byte(fb, j0) == 34) ? (j0 + 1) : -1 in
      let jl = jp_i >= 0 ? lsp_str_len_q(fb, n, jp_i, cfg) : -1 in
      let jrpc_ok = (jp_i >= 0 && jl == 3 && buf_byte(fb, jp_i) == 50 && buf_byte(fb, jp_i + 1) == 46 && buf_byte(fb, jp_i + 2) == 48) ? 1 : 0 in
      let ver_err = lsp_rpc_ver_code(is_obj, has_m, jrpc_ok) in
      let rok = ver_err == 0 ? 1 : 0 in
      let _uk = rok == 1 ? buf_set_u64(t, 0, 9634068680570146) : 0 in
      let lku = (rok == 1 && need_uri == 1) ? (lsp_find_key(fb, n, t, 7, cfg) + (_uk & 0)) : -1 in
      let lulen = lku >= 0 ? lsp_str_len_q(fb, n, lku, cfg) : 0 in
      let is_doc_notif = (ho == 1 || hv == 1 || hc == 1 || hcl == 1) ? 1 : 0 in
      let param_err = rok == 1 ? lsp_rpc_param_code(need_uri, is_doc_notif, lulen > 0 ? 1 : 0) : 0 in
      let _lru = (rok == 1 && hcl == 1) ? lsp_doc_lru_close(mem, cfg, fb + lku, lulen) : ((rok == 1 && lulen > 0) ? lsp_doc_lru_activate(mem, cfg, fb + lku, lulen, ho == 1 ? 0 : 1) : 0) in
      let u1 = (rok == 1 && hi == 1) ? lsp_send_init(mem, lsp_req_id(fb, n, cfg, mem)) : 0 + (_lru & 0) in let u2 = (rok == 1 && (ho == 1 || hv == 1 || hc == 1)) ? lsp_handle_doc_notif(fb, n, cfg, mem) : 0 in
      let u_pe = (rok == 1 && param_err == -32602) ? lsp_send_rpc_err(mem, lsp_req_id(fb, n, cfg, mem), -32602) : 0 in
      let u3 = (rok == 1 && param_err == 0 && hd == 1) ? lsp_handle_query(fb, n, 0, mem) : 0 in let u4 = (rok == 1 && param_err == 0 && hh == 1) ? lsp_handle_query(fb, n, 1, mem) : 0 in
      let u5 = (rok == 1 && param_err == 0 && hcp == 1) ? lsp_handle_completion(fb, n, mem) : 0 in let u5b = (rok == 1 && param_err == 0 && hds == 1) ? lsp_handle_doc_sym(fb, n, mem) : 0 in
      let u5c = (rok == 1 && hws == 1) ? lsp_handle_ws_or_ref(fb, n, 0, mem) : 0 in let u5d = (rok == 1 && param_err == 0 && hrf == 1) ? lsp_handle_ws_or_ref(fb, n, 1, mem) : 0 in
      let u5p = (rok == 1 && param_err == 0 && hpr == 1) ? lsp_handle_rename_or_ca(fb, n, 2, mem) : 0 in let u5e = (rok == 1 && param_err == 0 && hrn == 1) ? lsp_handle_rename_or_ca(fb, n, 0, mem) : 0 in
      let u5f = (rok == 1 && param_err == 0 && hca == 1) ? lsp_handle_rename_or_ca(fb, n, 1, mem) : 0 in
      let u5s = (rok == 1 && param_err == 0 && hst == 1) ? lsp_handle_semtok(fb, n, 0, mem) : ((rok == 1 && param_err == 0 && hstd == 1) ? lsp_handle_semtok(fb, n, 1, mem) : 0) in
      let u5i = (rok == 1 && param_err == 0 && hic == 1) ? lsp_handle_ws_or_ref(fb, n, 2, mem) : 0 in
      let u5pc = (rok == 1 && param_err == 0 && hpch == 1) ? lsp_handle_ws_or_ref(fb, n, 3, mem) : 0 in
      let u5oc = (rok == 1 && param_err == 0 && hoc == 1) ? lsp_handle_ws_or_ref(fb, n, 4, mem) : 0 in
      let u5sh = (rok == 1 && param_err == 0 && hsh == 1) ? lsp_handle_sig_help(fb, n, mem) : 0 in
      let u5dh = (rok == 1 && param_err == 0 && hdh == 1) ? lsp_handle_doc_highlight(fb, n, mem) : 0 in
      let u5fr = (rok == 1 && param_err == 0 && hfr == 1) ? lsp_handle_folding_range(fb, n, mem) : 0 in
      let u5sr = (rok == 1 && param_err == 0 && hsr == 1) ? lsp_handle_selection_range(fb, n, mem) : 0 in
      let u5fm = (rok == 1 && param_err == 0 && hfm == 1) ? lsp_handle_formatting(fb, n, mem) : 0 in
      let u6 = (rok == 1 && hs == 1) ? lsp_send_null(mem, lsp_req_id(fb, n, cfg, mem)) : 0 in
      let handled = (hi+hs+ho+hv+hc+hcl+hd+hh+hcp+hds+hws+hrf+hpr+hrn+hca+hst+hstd+hic+hpch+hoc+hsh+hdh+hfr+hsr+hfm) > 0 ? 1 : 0 in
      let need_id = (ver_err != 0 || handled == 0) ? 1 : 0 in
      let p_id = mem + 1552 in let _ki = need_id == 1 ? buf_set_u64(p_id, 0, 249685109026) : 0 in
      let kid = (need_id == 1 && is_obj == 1 && has_m == 1) ? (lsp_find_key(fb, n, p_id, 5, cfg) + (_ki & 0)) : -1 in
      let err_code = ver_err != 0 ? ver_err : (handled == 1 ? 0 : lsp_rpc_unhandled_code(is_obj, has_m, kid >= 0 ? 1 : 0)) in
      let err_id = ver_err == -32600 ? (kid >= 0 ? lsp_parse_u_after(fb, n, kid, 0, cfg) : -1) : (kid >= 0 ? lsp_parse_u_after(fb, n, kid, 0, cfg) : 0) in
      let u_err = err_code != 0 ? lsp_send_rpc_err(mem, err_id, err_code) : 0 in
      ((rok == 1 && hs == 1) ? 1 : 0) + ((u1+u2+u3+u4+u5+u5b+u5c+u5d+u5p+u5e+u5f+u5s+u5i+u5pc+u5oc+u5sh+u5dh+u5fr+u5sr+u5fm+u6+u_pe+u_err+_pl+_sc+i) & 0)
    )
  );

/// Scans for the next occurrence of a target ASCII byte inside a JSON slice.
effect(mmap) fn lsp_find_ch_step(pos:int, i:int, cfg:int) -> int =
  let lim = buf_u64(cfg, 16) in
  pos < lim ? pos : (
    let b = buf_u64(cfg, 0) in let s = buf_u64(cfg, 8) in
    let ch = buf_u64(cfg, 24) in
    (s + i) >= lim ? lim : (buf_byte(b, s + i) == ch ? (s + i) : lim)
  );

/// Accumulates one ASCII decimal digit while parsing an integer JSON field.
effect(mmap) fn lsp_parse_u_step(acc:int, i:int, cfg:int) -> int =
  (acc & 1) != 0 ? acc : (
    let b = buf_u64(cfg, 0) in let s = buf_u64(cfg, 8) in
    let lim = buf_u64(cfg, 16) in
    (s + i) >= lim ? (acc | 1) : (
      let c = buf_byte(b, s + i) in
      (c == 32 && acc == 0) ? 0 : (c >= 48 && c <= 57) ? (((acc >> 1) * 10 + (c - 48)) << 1) : (acc | 1)
    )
  );

/// Checks offset i for a JSON key pattern match during linear scanning.
effect(mmap) fn lsp_find_key_pos_step(found:int, i:int, cfg:int) -> int =
  found >= 0 ? found : (
    let b = buf_u64(cfg, 0) in let pat = buf_u64(cfg, 8) in
    let plen = buf_u64(cfg, 16) in let _s = buf_set_u64(cfg, 24, i) in
    let m = iterate(lsp_match_at_step, plen, 1, cfg) in
    m == 1 ? (i + plen + (_s & 0)) : (-1 + (_s & 0))
  );

/// Returns the byte offset of JSON key pat within b[0..len-1], or -1 if absent.
effect(mmap) fn lsp_find_key(b:int, len:int, pat:int, plen:int, cfg:int) -> int =
  (plen <= 0 || len < plen) ? -1 : (
    let _u = lsp_p2(cfg, 0, b, pat) + buf_set_u64(cfg, 16, plen) in
    iterate(lsp_find_key_pos_step, len - plen + 1, -1, cfg) + (_u & 0)
  );

/// Parses an unsigned integer value immediately after offset pos, falling back to dflt.
effect(mmap) fn lsp_parse_u_after(src:int, slen:int, pos:int, dflt:int, cfg:int) -> int =
  pos < 0 ? dflt : (
    let _u = lsp_p2(cfg, 0, src, pos) + buf_set_u64(cfg, 16, slen) in
    (iterate(lsp_parse_u_step, 10, 0, cfg) >> 1) + (_u & 0)
  );

/// Returns the unescaped byte length of a quoted JSON string starting at pos.
effect(mmap) fn lsp_str_len_q(src:int, slen:int, pos:int, cfg:int) -> int =
  pos < 0 ? 0 : (
    let _u = lsp_p4(cfg, 0, src, pos, slen, 34) in let e = iterate(lsp_find_ch_step, slen, slen, cfg) + (_u & 0) in
    e > pos ? (e - pos) : 0
  );

/// Emits LSP publishDiagnostics notification derived from lowerer JSON input.
effect(mmap, write) fn lsp_emit_diag_from_lower_json(src:int, slen:int, mem:int) -> int =
  let cfg = mem + 256 in let p_code = mem + 1024 in
  let p_line = mem + 1032 in let p_col = mem + 1040 in
  let p_file = mem + 1048 in let p_msg = mem + 1056 in
  let p_err = mem + 1072 in let _k0 = lsp_p4(p_code, 0, 16363367521280802, 16363367688662050, 63919522538274, 2466321564944655906) in
  let _k1 = 0 in let _k1c = 0 in
  let _k2 = 0 in let _k3 = buf_set_u64(p_err,0,4189036426395018530)+buf_set_byte(p_err,8,34) in
  let _k4 = lsp_p2(p_msg, 0, 7306916068917079330, 2243106) in let kc = lsp_find_key(src, slen, p_code, 7, cfg) in
  let kl = lsp_find_key(src, slen, p_line, 7, cfg) in let kcol = lsp_find_key(src, slen, p_col, 6, cfg) in
  let kf = lsp_find_key(src, slen, p_file, 8, cfg) in let km = lsp_find_key(src, slen, p_msg, 11, cfg) in
  let ke = km >= 0 ? km : lsp_find_key(src, slen, p_err, 9, cfg) in let code = lsp_parse_u_after(src, slen, kc, 0, cfg) in
  let line1 = lsp_parse_u_after(src, slen, kl, 1, cfg) in let line0 = line1 > 0 ? line1 - 1 : 0 in
  let col1 = lsp_parse_u_after(src, slen, kcol, code == 0 ? 0 : 1, cfg) in let col0 = col1 > 0 ? col1 - 1 : 0 in
  let flen = lsp_str_len_q(src, slen, kf, cfg) in let elen = lsp_str_len_q(src, slen, ke, cfg) in
  let _keep = ((_k0 + _k1 + _k1c + _k2 + _k3 + _k4) & 0) +
    lsp_p4(mem, 1216, src + kf, flen, code, line0) + lsp_p4(mem, 1248, col0, src + ke, elen, 1) in
  lsp_emit_diag_frame(mem) + (_keep & 0);

/// Reads one chunk from stdin into buf until EOF or buffer capacity.
effect(mmap, read) fn lsp_read_all_step(off:int, i:int, buf:int) -> int =
  off >= 65536 ? off : (
    let r = sys_read(0, buf + off, 65536 - off) in
    r <= 0 ? off : (r > 65536 - off ? off : off + r)
  );

/// Writes the primary self-E2E fixture document into buffer b.
effect(mmap) fn lsp_seed_e2e_doc(b:int) -> int =
  let _w = lsp_p4(b, 0, 2459093431389023593, 6998631700186476130, 2336917450784579699, 3251644184589328749) + lsp_p4(b, 32, 2323048667233722430, 7376738295451233901, 8391061779931801710, 8102047337286956402) + lsp_p2(b, 64, 8389758855682226976, 687392) in
  75 + (_w & 0);

/// Writes the secondary multi-tab self-E2E fixture document into buffer b.
effect(mmap) fn lsp_seed_e2e_doc2(b:int) -> int =
  let n = lsp_seed_e2e_doc(b) in
  n + (buf_set_byte(b, 50, 50) & 0);

/// Writes imported module B self-E2E fixture source into buffer b.
effect(mmap) fn lsp_seed_e2e_modb(b:int) -> int =
  let _w = lsp_p4(b, 0, 2459093431389023593, 737220843257933411, 5557569910696211571, 7582506103043286121) + lsp_p4(b, 32, 2336917451886851182, 2965741740589607277, 2338615504303697184, 43942748221) in
  61 + (_w & 0);

/// Writes transitively imported module C self-E2E fixture source into buffer b.
effect(mmap) fn lsp_seed_e2e_modc(b:int) -> int =
  let _w = lsp_p4(b, 0, 2459093431389023593, 737220843257933410, 7306320876544552549, 2340500047070317424) + lsp_p4(b, 32, 2336917451886848847, 2913378569048909156, 3251644511006833249, 2323048667233722430) + buf_set_u64(b,64,670561) in
  67 + (_w & 0);

/// Writes the self-E2E query fixture string into buffer b.
effect(mmap) fn lsp_seed_e2e_q(b:int) -> int =
  let _w = lsp_p4(b, 0, 3472620707067273851, 7598814415792644652, 7596484584118840943, 7143320548903380334) + lsp_p2(b, 32, 8243122663157031272, 137976649759266) in
  46 + (_w & 0);

/// Built-in zero-libc --self-e2e exercising init->didOpen->transitive_def->hover->completion->documentSymbol->didChange_cache->didSave->cycle_guard->shutdown.
effect(mmap, openat, read, close, write) fn lsp_run_self_e2e(mem:int) -> int =
  let cfg = mem + 256 in let doc_src = mem + 53760 in
  let dlen = lsp_seed_e2e_doc(doc_src) in let nidx = lsp_index_doc(doc_src, dlen, cfg, mem) in
  let pb = mem + 54528 in let pc = mem + 54560 in
  let _pbw = buf_set_u64(pb,0,495857380962) + buf_set_u64(pc,0,495857380963) in let pbl = 5 + (_pbw & 0) in
  let pcl = 5 in let mbl = lsp_seed_e2e_modb(mem + 32768) in
  let mcl = lsp_seed_e2e_modc(mem + 94208) in let _r0 = buf_set_u64(mem, 24688, 0) + buf_set_u64(mem, 66040, 0) + lsp_p2(mem, 66544, 0, 0) in
  let nb = lsp_index_mod_into_trans(mem + 32768, mbl, pb, pbl, cfg, mem) in let nc = lsp_index_mod_into_trans(mem + 94208, mcl, pc, pcl, cfg, mem) in
  let ncyc = lsp_index_mod_into_trans(mem + 32768, mbl, pb, pbl, cfg, mem) in let vcnt = buf_u64(mem, 66040) in
  let tcnt = buf_u64(mem, 24688) in let _sv = buf_set_u64(mem, 65536, 1) + buf_set_u64(mem, 65544, lsp_imp_digest(mem, cfg)) + buf_set_u64(mem, 65560, 0) in
  let q_def = mem + 54016 in let qlen = lsp_seed_e2e_q(q_def) in
  let aidx = lsp_resolve_at(q_def, qlen, cfg, mem) in let slen = buf_u64(mem, 24648) in
  let si = lsp_find_trans_sym(mem + 24584, slen, cfg, mem) in let te = si >= 0 ? (mem + 77824 + si * 256) : mem in
  let s_line = si >= 0 ? buf_u64(te, 8) : -1 in let s_col = si >= 0 ? buf_u64(te, 16) : -1 in
  let s_plen = si >= 0 ? buf_u64(te, 32) : -1 in let _c0 = buf_set_u64(cfg, 48, mem) in
  let clen = tcnt == 4 ? iterate(lsp_comp_item_step, 4, 0, cfg) : 0 in let dsc = buf_u64(mem, 24696) in
  let _c1 = buf_set_u64(cfg, 48, mem) in let dslen = dsc == 2 ? iterate(lsp_docsym_item_step, 2, 0, cfg) : 0 in
  let doc2 = mem + 54784 in let d2len = lsp_seed_e2e_doc2(doc2) in
  let _re = lsp_index_doc(doc2, d2len, cfg, mem) in let hits = buf_u64(mem, 65560) in
  let tb = mem + 54272 in let _t0 = buf_set_byte(tb,0,115)+buf_set_u64(tb,1,31073781017441145)+buf_set_byte(tb,8,40) in
  let d_bad = lsp_diagnose(tb, 9) in let _t1 = buf_set_u64(tb,0,32123) in
  let d_ok = lsp_diagnose(tb, 2) in let neg_cl = lsp_check_trunc_cl(9999, 2) in
  let neg_dp = lsp_depth_guard(9) in let mp = mem + 55552 in
  let _mp = lsp_p2(mp, 0, 5402022994749271855, 8390049641736793961) + buf_set_byte(mp, 16, 0) in let neg_mi = lsp_open_imp_safe(mp) in
  let _c2 = lsp_p4(cfg, 48, mem, 0, 0, 0) + buf_set_u64(cfg, 80, 0) in let wslen = tcnt == 4 ? iterate(lsp_ws_ref_step, 4, 0, cfg) : 0 in
  let _c3 = lsp_p4(cfg, 48, mem, mem + 24584, slen, 0) + buf_set_u64(cfg, 80, 1) in
  let rflen = (tcnt == 4 && slen == 7) ? iterate(lsp_ws_ref_step, 4, 0, cfg) : 0 in let nn_b = mem + 55808 in
  let _nn = buf_set_u64(nn_b, 0, 846163814) in let kw_b = mem + 55824 in
  let _kw = buf_set_u64(kw_b, 0, 28262) in let rn_ok = lsp_validate_rename(mem, cfg, mem + 24584, slen, nn_b, 4) in
  let rn_kw = lsp_validate_rename(mem, cfg, mem + 24584, slen, kw_b, 2) in let rn_cf = lsp_validate_rename(mem, cfg, mem + 24584, slen, mem + 24584, slen) in
  let prlen = si >= 0 ? lsp_build_prep_rename_body(mem, cfg, mem + 24584, slen, si) : 0 in
  let rnlen = (tcnt == 4 && slen == 7 && rn_ok == 0) ? lsp_build_rename_body(mem, cfg, mem + 24584, slen, nn_b, 4) : 0 in
  let calen = lsp_build_code_action_body(mem) in let apl = lsp_preload_all_imps(cfg, mem) in
  let qb = mem + 55840 in let _q42 = lsp_p2(qb, 0, 3617580320073261691, 125) in
  let id42 = lsp_req_id(qb, 9, cfg, mem) in let _q123 = lsp_p2(qb, 0, 3616735895143129723, 32051) in
  let id123 = lsp_req_id(qb, 10, cfg, mem) in let _h0 = buf_set_u64(qb, 0, 724246166851566147) in
  let he0 = lsp_find_hdr_end(qb, 0, 8, cfg) in let stlen = lsp_build_semtok(mem, cfg) in
  let _sp0 = lsp_p2(qb, 0, 3275364211029339971, 2322283407023695180) + buf_set_u64(qb, 16, 2829250519642162) in
  let _sp1 = buf_set_byte(qb, 23, 13) + buf_set_byte(qb, 24, 10) in let sp_part = lsp_find_hdr_end(qb, 0, 23, cfg) in
  let sp_full = lsp_find_hdr_end(qb, 0, 25, cfg) in let _big_p = buf_set_u64(mem + 1800, 0, 16440397810001228) in
  let big_k2 = lsp_find_key(qb, sp_full, mem + 1800, 7, cfg) in let big_cl = big_k2 >= 0 ? lsp_parse_u_after(qb, sp_full, big_k2, 1, cfg) : -1 in
  let st_kind = (dsc == 2 && buf_u64(mem + 73728, 0) == 3 && buf_u64(mem + 73856, 0) == 23) ? 1 : 0 in
  let st_tt_ok = (stlen > 25 && buf_byte(mem + 110592, 15) == 50 && buf_byte(mem + 110592, 25) == 48) ? 1 : 0 in
  let _fp = buf_set_byte(mem + 262144 + 16399, 0, 10) + buf_set_u64(mem + 262144 + 16400, 0, 5053166752430716019) + buf_set_u64(mem + 262144 + 16408, 0, 9041856331435438689) in
  let _fi = lsp_index_doc(mem + 262144, 16416, cfg, mem) in
  let d64_ok = (buf_u64(mem, 24696) == 1 && buf_u64(mem + 73728, 0) == 23 && buf_u64(mem + 73728, 24) == 6) ? 1 : 0 in
  let _al = buf_set_u64(mem + 56000, 0, 3419204568258601843) + buf_set_u64(mem + 56000, 8, 662646222290890337) + buf_set_u64(mem + 56000, 16, 7888427977336976449) + buf_set_u64(mem + 56000, 24, 7310034269226215433) + buf_set_u64(mem + 56000, 32, 11529) + buf_set_u64(mem + 56064, 0, 7888427977336976449) in
  let _am0 = buf_set_u64(cfg, 88, 0) in let at_ok = lsp_atlas_check_line(mem + 56000, (((0) << 32) | ((34) & 4294967295)), mem + 56064, 8, cfg, mem) + (_am0 & 0) in
  let at_l0 = at_ok == 1 ? buf_u64(mem, 127096) : -1 in let at_pl = at_ok == 1 ? buf_u64(mem, 127088) : -1 in
  let _am1 = lsp_p2(cfg, 88, 1, 0) + buf_set_u64(cfg, 104, 0) + buf_set_u64(cfg, 72, mem) in
  let at_ws = lsp_atlas_check_line(mem + 56000, (((0) << 32) | ((34) & 4294967295)), mem + 56064, 5, cfg, mem) + (_am1 & 0) in let at_ws_len = at_ws == 1 ? buf_u64(cfg, 96) : 0 in
  let _am2 = lsp_p2(cfg, 88, 2, 0) + buf_set_u64(cfg, 104, 0) + buf_set_u64(cfg, 72, mem) in
  let at_rf = lsp_atlas_check_line(mem + 56000, (((0) << 32) | ((34) & 4294967295)), mem + 56064, 8, cfg, mem) + (_am2 & 0) in let at_rf_len = at_rf == 1 ? buf_u64(cfg, 96) : 0 in
  let _clw = buf_set_u64(mem + 56128, 0, 7376726200941306211) + buf_set_u64(mem + 56128, 8, 3342004506898270574) + buf_set_u64(mem + 56128, 16, 7017462755552293735) + buf_set_u64(mem + 56128, 24, 31074807565347948) + buf_set_u64(mem + 56192, 0, 7376726200941306211) + buf_set_u64(mem + 56192, 8, 110) + buf_set_u64(mem + 56224, 0, 7520838073435778926) + buf_set_u64(mem + 56224, 8, 62917955646053) in
  let _cm3 = lsp_p2(cfg, 88, 3, 0) + buf_set_u64(cfg, 104, 0) + buf_set_u64(cfg, 72, mem) in
  let cr_ok = lsp_atlas_check_line(mem + 56128, (((0) << 32) | ((31) & 4294967295)), mem + 56192, 9, cfg, mem) + (_cm3 & 0) in let cr_len = cr_ok == 1 ? buf_u64(cfg, 96) : 0 in
  let _cm4 = lsp_p2(cfg, 88, 4, 0) + buf_set_u64(cfg, 104, 0) + buf_set_u64(cfg, 72, mem) in
  let ch_ok = lsp_atlas_check_line(mem + 56128, (((0) << 32) | ((31) & 4294967295)), mem + 56192, 9, cfg, mem) + (_cm4 & 0) in let ch_len = ch_ok == 1 ? buf_u64(cfg, 96) : 0 in
  let cn_bad = lsp_atlas_check_line(mem + 56224, (((0) << 32) | ((14) & 4294967295)), mem + 56192, 9, cfg, mem) in
  let cn_emp = lsp_atlas_check_line(mem + 56224, (((0) << 32) | ((0) & 4294967295)), mem + 56192, 9, cfg, mem) in
  let cn_lng = lsp_atlas_check_line(mem + 56224, (((0) << 32) | ((300) & 4294967295)), mem + 56192, 9, cfg, mem) in let cn_ok = (cn_bad == 0 && cn_emp == 0 && cn_lng == 0) ? 1 : 0 in
  let _cm5 = lsp_p2(cfg, 88, 5, 0) + buf_set_u64(cfg, 104, 0) + buf_set_u64(cfg, 72, mem) in
  let pc_ok = lsp_atlas_check_line(mem + 56000, (((0) << 32) | ((34) & 4294967295)), mem + 56064, 8, cfg, mem) + (_cm5 & 0) in let pc_len = pc_ok == 1 ? buf_u64(cfg, 96) : 0 in
  let _cm6 = lsp_p2(cfg, 88, 6, 0) + buf_set_u64(cfg, 104, 0) + buf_set_u64(cfg, 72, mem) in
  let oc_ok = lsp_atlas_check_line(mem + 56128, (((0) << 32) | ((31) & 4294967295)), mem + 56128 + 22, 9, cfg, mem) + (_cm6 & 0) in let oc_len = oc_ok == 1 ? buf_u64(cfg, 96) : 0 in
  let oc_neg = lsp_atlas_check_line(mem + 56128, (((0) << 32) | ((21) & 4294967295)), mem + 56128 + 22, 9, cfg, mem) in
  let _rd0 = lsp_p2(mem + 196608, 0, 2965742878868926054, 11249343544608) + buf_set_u64(mem, 26608, 14) in
  let _re0 = buf_set_u64(mem + 56448, 0, 2478500893716259451) + buf_set_u64(mem + 56448, 8, 8390876208520395578) + buf_set_u64(mem + 56448, 16, 7308895158424779298) + buf_set_u64(mem + 56448, 24, 7018969017678314018) + buf_set_u64(mem + 56448, 32, 4189036383477916018) + buf_set_u64(mem + 56448, 40, 2478227075604708659) + buf_set_u64(mem + 56448, 48, 2478508569002146618) + buf_set_u64(mem + 56448, 56, 8241983568049090618) + buf_set_u64(mem + 56448, 64, 3907473501421069153) + buf_set_u64(mem + 56448, 72, 8392569455068872061) + buf_set_u64(mem + 56448, 80, 9016903962625980962) in
  let _rapply = lsp_apply_range_edit(mem + 56448, (((88) << 32) | ((3) & 4294967295)), 8, 83, cfg, mem) + ((_rd0 + _re0) & 0) in
  let dcr_ok = (_rapply > 0 && buf_byte(mem + 196608, 3) == 98 && buf_byte(mem + 196608, 4) == 97 && buf_byte(mem + 196608, 5) == 122 && buf_u64(mem, 26608) == 14) ? 1 : 0 in
  let _cs0 = buf_set_u64(mem + 56700, 0, 15608063246294906) + lsp_p2(mem + 56720, 0, 4992314134522446401, 5426660857123069764) in
  let sh_miss = (lsp_cache_find(mem, cfg, 7, mem + 56700, 7, 1) + (_cs0 & 0)) == -1 ? 1 : 0 in
  let _cp0 = lsp_cache_put(mem, cfg, mem + 56700, mem + 56720, (((7) << 40) | (((7) & 1048575) << 20) | ((16) & 1048575)), 77) in let ci_hit = lsp_cache_find(mem, cfg, 7, mem + 56700, 7, 77) + (_cp0 & 0) in
  let csl = ci_hit >= 0 ? (mem + 327680 + ci_hit * 4096) : mem in let _ccl = iterate(lsp_cache_clear_step, 32, 0, mem) in
  let cm_ok = (ci_hit >= 0 && buf_u64(csl, 24) == 16 && buf_byte(csl + 128, 0) == 65 && buf_byte(csl + 128, 15) == 75 && lsp_cache_find(mem, cfg, 7, mem + 56700, 7, 77) == -1 && (_ccl & 0) == 0) ? 1 : 0 in
  let _ld0 = lsp_p2(mem + 56800, 0, 7376724044862746214, 7575122936771192942) + buf_set_u64(mem + 56800, 16, 737236978539459694) in
  let _lds = lsp_scan_doc_syms(mem + 56800, 24, cfg, mem) + (_ld0 & 0) in
  let _ls0 = buf_set_u64(mem + 56840, 0, 121385966071660) + buf_set_u64(mem + 56848, 0, 121385967379822) in
  let ldi = lsp_find_doc_sym(mem + 56840, 6, cfg, mem) + ((_lds + _ls0) & 0) in
  let prl_ok = (ldi >= 0 && lsp_build_prep_rename_at(mem, cfg, mem + 56840, 6, 0, 3) > 50) ? 1 : 0 in
  let rnl_ok = (ldi >= 0 && lsp_validate_rename(mem, cfg, mem + 56840, 6, mem + 56848, 6) == 0 && lsp_validate_rename(mem, cfg, mem + 56840, 6, mem + 56840, 6) == 3 && lsp_build_local_rename_body(mem, cfg, mem + 56840, mem + 56848, (((6) << 32) | ((6) & 4294967295)), (((0) << 32) | ((3) & 4294967295))) > 50) ? 1 : 0 in
  let _vb0 = lsp_p2(mem + 56880, 0, 3905519393220740438, 2877633242609203) in
  let ver_ok = ((iterate(lsp_ver_parse_step, 15, 0, mem + 56880) + (_vb0 & 0)) & 4294967295) == 2136368319 ? 1 : 0 in
  let _lu0 = lsp_p2(mem + 471040, 0, 3399988171544226150, 1936141921) + buf_set_u64(mem, 471296, 12) in
  let _md0 = lsp_p2(mem + 196608, 0, 7955150766923083366, 7955150766924966184) + buf_set_u64(mem + 196608, 16, 3877160) + buf_set_u64(mem, 26608, 19) in
  let _ms0 = lsp_p2(mem + 56920, 0, 474163935597, 2019520102) in
  let mrn_len = lsp_build_local_rename_body(mem, cfg, mem + 56920, mem + 56928, (((5) << 32) | ((4) & 4294967295)), (((0) << 32) | ((3) & 4294967295))) + ((_lu0 + _md0 + _ms0) & 0) in
  let rlu_ok = (mrn_len > 100 && buf_byte(mem + 110592, 13) == 102 && buf_byte(mem + 110592, 24) == 115) ? 1 : 0 in
  let rmo_ok = (buf_u64(mem + 471360, 80) == 2 && buf_set_u64(mem, 471296, 0) >= 0) ? 1 : 0 in
  let vtp_ok = (lsp_ver_should_poll(0, 5) == 1 && lsp_ver_should_poll(1, 1) == 0 && lsp_ver_should_poll(1, 32) == 1 && lsp_ver_should_poll(1, 64) == 1) ? 1 : 0 in
  let _xz0 = lsp_p2(mem, 475120, 0, 0) + lsp_p2(mem + 471040, 0, 7598761686353275238, 1936138543) + buf_set_u64(mem, 471296, 12) in
  let _xa0 = buf_set_u64(mem + 56960, 0, 8315666231904662131) + buf_set_u64(mem + 56968, 0, 8315666236199629427) in
  let _xfd = lsp_xf_add(mem, cfg, mem + 471040, 12, 4, 0) + ((_xz0 + _xa0) & 0) in let _xf1 = lsp_xf_add(mem, cfg, mem + 56960, 8, 9, 0) in
  let _xf2 = lsp_xf_add(mem, cfg, mem + 56960, 8, 19, 0) in let _xf3 = lsp_xf_add(mem, cfg, mem + 56968, 8, 5, 0) in
  let xfl_len = lsp_build_local_rename_body(mem, cfg, mem + 56920, mem + 56928, (((5) << 32) | ((4) & 4294967295)), (((0) << 32) | ((3) & 4294967295))) + ((_xf1 + _xf2 + _xf3) & 0) in
  let xfg_ok = (_xf1 == 1 && _xf2 == 1 && _xf3 == 1 && buf_u64(mem, 475128) == 3 && xfl_len > 220 && buf_u64(mem, 475120) == 7) ? 1 : 0 in
  let xfd_ok = (_xfd == 0) ? 1 : 0 in
  let xfc_ok = (lsp_xf_uri_eq(mem + 56960, 8, mem + 56968, 8, cfg) == 0 && lsp_xf_uri_eq(mem + 56960, 8, mem + 56960, 8, cfg) == 1 && buf_set_u64(mem, 475128, 0) >= 0 && buf_set_u64(mem, 471296, 0) >= 0) ? 1 : 0 in
  let _lu_u1 = lsp_p2(mem + 57000, 0, 3399988171544226150, 495652319604) + lsp_p2(mem + 57016, 0, 3399988171544226150, 495652319860) + lsp_p2(mem + 57032, 0, 3399988171544226150, 495652320116) + lsp_p2(mem + 57048, 0, 3399988171544226150, 495652320372) + lsp_p2(mem + 57064, 0, 3399988171544226150, 495652320628) in
  let _lu_d1 = lsp_p2(mem + 57100, 0, 8025241231697145446, 16661162379208046) + lsp_p2(mem + 57116, 0, 8385529201886785126, 16662261890838391) + lsp_p2(mem + 57132, 0, 8385529201886785126, 16663361402466920) + lsp_p2(mem + 57148, 0, 7376722885355794022, 16664460914095471) + lsp_p2(mem + 57164, 0, 7376722885355794022, 16665560425723497) in
  let _ls1 = lsp_copy_bytes(mem + 471040, mem + 57000, 12, cfg) + buf_set_u64(mem, 471296, 12) + lsp_copy_bytes(mem + 196608, mem + 57100, 15, cfg) + buf_set_u64(mem, 26608, 15) + lsp_doc_lru_save_active(mem, cfg) in
  let _ls2 = lsp_copy_bytes(mem + 471040, mem + 57016, 12, cfg) + buf_set_u64(mem, 471296, 12) + lsp_copy_bytes(mem + 196608, mem + 57116, 15, cfg) + buf_set_u64(mem, 26608, 15) + lsp_doc_lru_save_active(mem, cfg) in
  let _lsw = lsp_doc_lru_activate(mem, cfg, mem + 57000, 12, 0) + ((_lu_u1 + _lu_d1 + _ls1 + _ls2) & 0) in
  let lru_sw_ok = (buf_u64(mem, 26608) == 15 && buf_byte(mem + 196608, 7) == 111 && buf_byte(mem + 196608, 13) == 49 && (_lsw & 0) == 0) ? 1 : 0 in
  let _ls3 = lsp_copy_bytes(mem + 471040, mem + 57032, 12, cfg) + buf_set_u64(mem, 471296, 12) + lsp_copy_bytes(mem + 196608, mem + 57132, 15, cfg) + buf_set_u64(mem, 26608, 15) + lsp_doc_lru_save_active(mem, cfg) in
  let _ls4 = lsp_copy_bytes(mem + 471040, mem + 57048, 12, cfg) + buf_set_u64(mem, 471296, 12) + lsp_copy_bytes(mem + 196608, mem + 57148, 15, cfg) + buf_set_u64(mem, 26608, 15) + lsp_doc_lru_save_active(mem, cfg) in
  let _ls5 = lsp_copy_bytes(mem + 471040, mem + 57064, 12, cfg) + buf_set_u64(mem, 471296, 12) + lsp_copy_bytes(mem + 196608, mem + 57164, 15, cfg) + buf_set_u64(mem, 26608, 15) + lsp_doc_lru_save_active(mem, cfg) in
  let lru_ev_ok = (lsp_doc_lru_find(mem, cfg, mem + 57016, 12) == -1 && lsp_doc_lru_find(mem, cfg, mem + 57000, 12) >= 0 && lsp_doc_lru_find(mem, cfg, mem + 57064, 12) >= 0 && ((_ls3 + _ls4 + _ls5) & 0) == 0) ? 1 : 0 in
  let _lcl = lsp_doc_lru_close(mem, cfg, mem + 57064, 12) in
  let lru_cl_ok = (lsp_doc_lru_find(mem, cfg, mem + 57064, 12) == -1 && buf_byte(mem + 196608, 7) == 102 && buf_byte(mem + 196608, 13) == 52 && (_lcl & 0) == 0) ? 1 : 0 in
  // gs_lsp 4.9: step 51 doc_lru_sym_hit, step 52 doc_lru_sym_inval, step 53 rn_xfile_exact_col
  let _r0z = buf_set_u64(mem, 524304, 0) in let _da = lsp_p2(mem + 57200, 0, 2916185630652264038, 755795707838537769) in
  let _db = lsp_p2(mem + 57232, 0, 2916185634947231334, 755795712133505065) in
  let _ua = lsp_copy_bytes(mem + 471040, mem + 57000, 12, cfg) + buf_set_u64(mem, 471296, 12) + lsp_index_doc_raw(mem + 57200, 16, cfg, mem) + lsp_copy_bytes(mem + 196608, mem + 57200, 16, cfg) + lsp_doc_lru_save_active(mem, cfg) in
  let _ub = lsp_copy_bytes(mem + 471040, mem + 57016, 12, cfg) + buf_set_u64(mem, 471296, 12) + lsp_index_doc_raw(mem + 57232, 16, cfg, mem) + lsp_copy_bytes(mem + 196608, mem + 57232, 16, cfg) + lsp_doc_lru_save_active(mem, cfg) in
  let _sa = lsp_doc_lru_activate(mem, cfg, mem + 57000, 12, 1) + ((_r0z + _da + _db + _ua + _ub) & 0) in
  let lru_sh_ok = (buf_u64(mem, 524304) == 0 && buf_u64(mem, 24696) == 1 && buf_byte(mem + 73728, 32) == 102 && buf_byte(mem + 73728, 33) == 97 && (_sa & 0) == 0) ? 1 : 0 in
  let _sb = lsp_doc_lru_activate(mem, cfg, mem + 57016, 12, 1) in let slot_a = lsp_doc_lru_find(mem, cfg, mem + 57000, 12) + (_sb & 0) in
  let _inv = slot_a >= 0 ? buf_set_u64(mem + 524352 + slot_a * 320, 288, 0) : 0 in let _sa2 = lsp_doc_lru_activate(mem, cfg, mem + 57000, 12, 1) + (_inv & 0) in
  let lru_si_ok = (buf_u64(mem, 524304) == 1 && buf_u64(mem, 24696) == 1 && buf_byte(mem + 73728, 32) == 102 && buf_byte(mem + 73728, 33) == 97 && (_sa2 & 0) == 0) ? 1 : 0 in
  let _xc_b = lsp_p4(mem + 57300, 0, 6877666656083996518, 2314885530455269730, 723435981255106914, 0) in let _xc_s = buf_set_u64(mem + 57340, 0, 7496034) in
  let xc_col = lsp_xf_find_col_in_buf(mem + 57300, (((24) << 32) | ((1) & 4294967295)), mem + 57340, 3, cfg, mem + 872704) + ((_xc_b + _xc_s) & 0) in
  let _xc_m = lsp_p4(mem + 57360, 0, 1, 0, 16, 0) + lsp_p2(mem + 57360, 24, 7953180124313908271, 6872326332772212591) in
  let xc_neg = lsp_xf_resolve_one_col(mem, cfg, mem + 57360, mem + 57340, 3) + (_xc_m & 0) in let xcol_ok = (xc_col == 4 && xc_neg == 0) ? 1 : 0 in
  // gs_lsp 5.0: step 54 semtok_delta_noop, step 55 semtok_delta_edit, step 56 cli_arg_nul_strict
  let _st0 = lsp_p4(mem, 884736, 0, 0, 0, 0) + lsp_p4(mem + 73728, 0, 3, 0, 3, 4) + buf_set_u64(mem, 24696, 1) in
  let _sf1 = lsp_build_semtok_full_id(mem, cfg) + (_st0 & 0) in let rid1 = buf_u64(mem, 884744) in
  let _sdn = lsp_build_semtok_delta_id(mem, cfg, rid1) in
  let st_noop_ok = (_sf1 > 20 && buf_u64(mem, 884784) == 1 && buf_u64(mem, 884768) == 0 && buf_u64(mem, 884776) == 0 && _sdn > 20) ? 1 : 0 in
  let rid2 = buf_u64(mem, 884744) in let _mut = buf_set_u64(mem + 73728, 24, 9) in
  let _sde = lsp_build_semtok_delta_id(mem, cfg, rid2) + (_mut & 0) in
  let st_ed_ok = (buf_u64(mem, 884784) == 1 && buf_u64(mem, 884760) == 2 && buf_u64(mem, 884768) == 1 && buf_u64(mem, 884776) == 1 && _sde > 40) ? 1 : 0 in
  let _sdf = lsp_build_semtok_delta_id(mem, cfg, 99999) in let _pj = lsp_p4(mem + 57536, 0, 8462098182081507362, 5292974713770168947, 9625348702085732, 0) in
  let _pj_r = lsp_parse_prev_rid(mem + 57536, 23, cfg, mem) + (_pj & 0) in let st_fb_ok = (buf_u64(mem, 884784) == 0 && _sdf > 20 && _pj_r == 42) ? 1 : 0 in
  let _a1 = lsp_p2(mem + 57500, 0, 7290595987527249197, 25906) in let _a2 = lsp_p2(mem + 57516, 0, 7290595987527249197, 7955762) in
  let cli_nul_ok = (lsp_arg_eq(mem + 57500, 7290595987527249197, 50) == 1 && lsp_arg_eq(mem + 57516, 7290595987527249197, 50) == 0 && ((_a1 + _a2) & 0) == 0) ? 1 : 0 in
  // gs_lsp 5.1: step 57 semtok_lru_switch, step 58 semtok_lru_bounds
  let _l0 = lsp_p4(mem, 524288, 0, 0, 0, 0) + lsp_p4(mem + 524352, 0, 0, 0, 0, 0) + lsp_p4(mem + 524672, 0, 0, 0, 0, 0) + lsp_p4(mem + 524992, 0, 0, 0, 0, 0) + lsp_p4(mem + 525312, 0, 0, 0, 0, 0) in
  let _la = lsp_copy_bytes(mem + 471040, mem + 57000, 12, cfg) + buf_set_u64(mem, 471296, 12) + lsp_index_doc_raw(mem + 57200, 16, cfg, mem) + lsp_copy_bytes(mem + 196608, mem + 57200, 16, cfg) + buf_set_u64(mem, 26608, 16) + lsp_build_semtok_full_id(mem, cfg) + (_l0 & 0) in
  let rid_a = buf_u64(mem, 884744) + (_la & 0) in let _lsa = lsp_doc_lru_save_active(mem, cfg) in
  let _lb = lsp_copy_bytes(mem + 471040, mem + 57016, 12, cfg) + buf_set_u64(mem, 471296, 12) + lsp_index_doc_raw(mem + 57232, 16, cfg, mem) + lsp_copy_bytes(mem + 196608, mem + 57232, 16, cfg) + buf_set_u64(mem, 26608, 16) + lsp_build_semtok_full_id(mem, cfg) + (_lsa & 0) in
  let rid_b = buf_u64(mem, 884744) + (_lb & 0) in let _sw_a = lsp_doc_lru_activate(mem, cfg, mem + 57000, 12, 1) in
  let _da_hit = lsp_build_semtok_delta_id(mem, cfg, rid_a) + (_sw_a & 0) in
  let da_ok = (buf_u64(mem, 884784) == 1 && buf_u64(mem, 884768) == 0 && buf_u64(mem, 884776) == 0 && _da_hit > 20) ? 1 : 0 in
  let _sw_b = lsp_doc_lru_activate(mem, cfg, mem + 57016, 12, 1) in let _db_hit = lsp_build_semtok_delta_id(mem, cfg, rid_b) + (_sw_b & 0) in
  let db_ok = (buf_u64(mem, 884784) == 1 && buf_u64(mem, 884768) == 0 && buf_u64(mem, 884776) == 0 && _db_hit > 20) ? 1 : 0 in
  let _db_xtab = lsp_build_semtok_delta_id(mem, cfg, rid_a) in let xtab_fb = (buf_u64(mem, 884784) == 0 && _db_xtab > 20) ? 1 : 0 in
  let st_lru_sw_ok = (rid_a > 0 && rid_b > rid_a && da_ok == 1 && db_ok == 1 && xtab_fb == 1) ? 1 : 0 in let _ov = lsp_p2(mem, 884744, 777, 999) in
  let ov_sl = lsp_doc_lru_save_active(mem, cfg) + (_ov & 0) in let ov_saved = buf_u64(mem + 524352 + ov_sl * 320, 312) in
  let _clb = lsp_doc_lru_close(mem, cfg, mem + 57016, 12) in
  let cl_z = buf_u64(mem + 524352 + ov_sl * 320, 304) + buf_u64(mem + 524352 + ov_sl * 320, 312) + (_clb & 0) in
  let st_lru_bnd_ok = (ov_saved == 256 && cl_z == 0) ? 1 : 0 in
  // gs_lsp 5.2: step 59 doc_highlight, step 60 folding_range
  let _hdoc = lsp_p4(mem + 57600, 0, 737290145604591974, 737290145604591974, 175966845, 0) in
  let _hsym = buf_set_u64(mem + 57632, 0, 24934) in
  let _hcp = lsp_copy_bytes(mem + 196608, mem + 57600, 20, cfg) + buf_set_u64(mem, 26608, 20) + ((_hdoc + _hsym) & 0) in
  let dh_len = lsp_build_doc_highlight(mem, cfg, mem + 57632, 2) + (_hcp & 0) in
  let dh_neg = lsp_build_doc_highlight(mem, cfg, mem + 57632, 0) in
  let dh_ok = (dh_len > 100 && dh_neg == 2) ? 1 : 0 in
  let _frd = lsp_p4(mem + 57648, 0, 8872136519324823142, 9016241683383197706, 687370, 0) in
  let _fcp = lsp_copy_bytes(mem + 196608, mem + 57648, 19, cfg) + buf_set_u64(mem, 26608, 19) + (_frd & 0) in
  let fr_len = lsp_build_folding_range(mem, cfg) + (_fcp & 0) in
  let fr_ok = (fr_len > 40) ? 1 : 0 in
  // gs_lsp 5.3: step 61 sel_range, step 62 sel_range_nested, step 63 sel_range_lru_switch
  let _sd1 = lsp_p4(mem + 57680, 0, 7018983630045212262, 8247626271660124456, 537863987310, 0) in
  let _scp1 = lsp_copy_bytes(mem + 196608, mem + 57680, 21, cfg) + buf_set_u64(mem, 26608, 21) + (_sd1 & 0) in
  let sr_l1 = lsp_build_selection_range(mem, cfg, 0, 5) + (_scp1 & 0) in
  let sr_ok = (sr_l1 > 80) ? 1 : 0 in
  let _sd2 = lsp_p4(mem + 57712, 0, 755242615919636070, 537046907003, 0, 0) in
  let _scp2 = lsp_copy_bytes(mem + 196608, mem + 57712, 13, cfg) + buf_set_u64(mem, 26608, 13) + (_sd2 & 0) in
  let sr_l2 = lsp_build_selection_range(mem, cfg, 1, 1) + (_scp2 & 0) in
  let sr_nest_ok = (sr_l2 > 220) ? 1 : 0 in
  let _sd3 = lsp_p4(mem + 57744, 0, 2909734813044862566, 2105113385, 0, 0) in
  let _scp3 = lsp_copy_bytes(mem + 196608, mem + 57744, 12, cfg) + buf_set_u64(mem, 26608, 12) + (_sd3 & 0) in
  let sr_l3 = lsp_build_selection_range(mem, cfg, 0, 10) + (_scp3 & 0) in
  let _zlen = buf_set_u64(mem, 26608, 0) in
  let sr_neg = lsp_build_selection_range(mem, cfg, 0, 0) + (_zlen & 0) in
  let sr_lru_ok = (sr_l3 > 140 && sr_neg == 2) ? 1 : 0 in
  // gs_lsp 5.4: step 64 docsym_lru_bounds, step 65 docsym_lru_empty, step 66 docsym_lru_switch
  let _ds_z = buf_set_u64(mem, 24696, 0) in
  let ds_emp = lsp_build_doc_sym(mem, cfg) + (_ds_z & 0) in
  let ds_emp_ok = ds_emp == 0 ? 1 : 0 in
  let _ds_a = lsp_p4(mem + 73728, 0, 12, 0, 3, 5) + buf_set_u64(mem + 73728, 32, 418364025953) + buf_set_u64(mem, 24696, 1) in
  let ds_la = lsp_build_doc_sym(mem, cfg) + (_ds_a & 0) in
  let _ds_b = lsp_p4(mem + 73728, 0, 12, 0, 3, 8) + buf_set_u64(mem + 73728, 32, 7164793139875442540) + buf_set_u64(mem, 24696, 1) in
  let ds_lb = lsp_build_doc_sym(mem, cfg) + (_ds_b & 0) in
  let ds_sw_ok = (ds_la > 60 && ds_lb > ds_la) ? 1 : 0 in
  let _ds_ov = lsp_p4(mem + 73728, 0, 12, 0, 3, 200) + buf_set_u64(mem, 24696, 99) in
  let ds_ov = lsp_build_doc_sym(mem, cfg) + (_ds_ov & 0) in
  let ds_bnd_ok = (ds_ov > 0 && ds_ov <= 15600) ? 1 : 0 in
  // gs_lsp 5.5: step 67 ws_sym_bounds, step 68 ws_sym_cap_32, step 69 ws_sym_filter_neg
  let _ws_q = buf_set_u64(mem + 57760, 0, 122519838947962) in
  let _ws_ov = lsp_p4(mem + 77824, 0, 12, 0, 3, 200) + buf_set_u64(mem + 77824, 32, 200) + buf_set_u64(mem + 77824, 40, 8320223708558945377) + buf_set_u64(mem + 77824, 128, 1936141921) + buf_set_u64(mem, 24688, 150) in
  let _wc0 = lsp_p4(cfg, 48, mem, mem + 57760, 0, 0) + buf_set_u64(cfg, 80, 0) + ((_ws_q + _ws_ov) & 0) in
  let ws_ov_len = iterate(lsp_ws_ref_step, 150, 0, cfg) + (_wc0 & 0) in
  let ws_bnd_ok = (ws_ov_len > 0 && ws_ov_len <= 15600) ? 1 : 0 in
  let _ws_c40 = lsp_p4(cfg, 48, mem, mem + 57760, 0, 0) + buf_set_u64(cfg, 80, 0) + buf_set_u64(mem, 24688, 40) in
  let _wc40 = iterate(lsp_ws_ref_step, 40, 0, cfg) + (_ws_c40 & 0) in
  let ws_cap_ok = (buf_u64(cfg, 72) == 32 && _wc40 > 0) ? 1 : 0 in
  let _ws_neg = lsp_p4(cfg, 48, mem, mem + 57760, 6, 0) + buf_set_u64(cfg, 80, 0) + buf_set_u64(mem, 24688, 1) in
  let ws_neg_len = iterate(lsp_ws_ref_step, 1, 0, cfg) + (_ws_neg & 0) in
  let ws_neg_ok = ws_neg_len == 0 ? 1 : 0 in
  // gs_lsp 5.5: step 70 ws_query_parse_ws (compact {"query":"abc"}, spaced {"query": "abc"}, empty {"query":""})
  let _qp0 = lsp_p2(mem + 57776, 0, 4189044135643410722, 147696279842) + buf_set_u64(mem + 57776, 12, 32034) in
  let qpk0 = lsp_parse_q_pos(mem + 57776, 14, mem, cfg, 0) + (_qp0 & 0) in
  let qpl0 = qpk0 >= 0 ? lsp_str_len_q(mem + 57776, 14, qpk0, cfg) : -1 in
  let _qp1 = lsp_p2(mem + 57792, 0, 4189044135643410722, 35222182336471584) in
  let qpk1 = lsp_parse_q_pos(mem + 57792, 15, mem, cfg, 0) + (_qp1 & 0) in
  let qpl1 = qpk1 >= 0 ? lsp_str_len_q(mem + 57792, 15, qpk1, cfg) : -1 in
  let _qp2 = lsp_p2(mem + 57808, 0, 4189044135643410722, 8200738) in
  let qpk2 = lsp_parse_q_pos(mem + 57808, 11, mem, cfg, 0) + (_qp2 & 0) in
  let qpl2 = qpk2 >= 0 ? lsp_str_len_q(mem + 57808, 11, qpk2, cfg) : -1 in
  let ws_qp_ok = (qpk0 == 9 && qpl0 == 3 && qpk1 == 10 && qpl1 == 3 && qpk2 == 9 && qpl2 == 0) ? 1 : 0 in
  // gs_lsp 5.6: steps 71..73 (ipc_ws_empty_fast, ca_lru_allow, ca_lru_deny_kw_miss)
  let _ie0 = buf_set_byte(mem + 57824, 0, 10) in
  let _ie1 = buf_set_byte(mem + 57825, 0, 65) in
  let ipc_emp_ok = (lsp_ipc_is_empty(mem + 57824, 1, 1) == 1 && lsp_ipc_is_empty(mem + 57825, 1, 1) == 0 && lsp_ipc_is_empty(mem + 57824, 0, 1) == 0) ? (1 + ((_ie0 + _ie1) & 0)) : (0 + ((_ie0 + _ie1) & 0)) in
  let _ca_s = lsp_p4(mem + 73728, 0, 12, 0, 3, 6) + buf_set_u64(mem + 73728, 32, 107079430795110) + buf_set_u64(mem, 24696, 1) + buf_set_u64(mem, 24688, 0) in
  let _ca_nm = buf_set_u64(mem + 57840, 0, 107079430795110) in
  let _ca_kw = buf_set_u64(mem + 57848, 0, 7628140) in
  let _ca_ms = buf_set_u64(mem + 57856, 0, 120368394104686) in
  let ca_ok = lsp_ca_len(mem, cfg, mem + 57840, 6) == 70 ? (1 + ((_ca_s + _ca_nm) & 0)) : (0 + ((_ca_s + _ca_nm) & 0)) in
  let ca_deny_ok = (lsp_ca_len(mem, cfg, mem + 57848, 3) == 0 && lsp_ca_len(mem, cfg, mem + 57856, 6) == 0 && lsp_ca_len(mem, cfg, mem + 57840, 96) == 0) ? (1 + ((_ca_kw + _ca_ms) & 0)) : (0 + ((_ca_kw + _ca_ms) & 0)) in
  // gs_lsp 5.7: steps 74..76 (rn_uni_trans, rn_uni_lru, rn_uni_deny)
  let _rt = lsp_p4(mem + 77824, 0, 12, 0, 3, 6) + buf_set_u64(mem + 77824, 40, 60702373868148) + buf_set_u64(mem, 24688, 1) + buf_set_u64(mem + 57864, 0, 60702373868148) in
  let rn_tr_ok = lsp_resolve_rn_sym(mem, cfg, mem + 57864, 6) == 0 ? (1 + (_rt & 0)) : (0 + (_rt & 0)) in
  let rn_lr_ok = lsp_resolve_rn_sym(mem, cfg, mem + 57840, 6) == -2 ? 1 : 0 in
  let rn_dn_ok = (lsp_resolve_rn_sym(mem, cfg, mem + 57848, 3) == -1 && lsp_resolve_rn_sym(mem, cfg, mem + 57856, 6) == -1 && lsp_resolve_rn_sym(mem, cfg, mem + 57840, 0) == -1 && lsp_resolve_rn_sym(mem, cfg, mem + 57840, 96) == -1) ? 1 : 0 in
  // gs_lsp 5.8: steps 77..79 (fmt_trim_crlf, fmt_noop_clean, fmt_bounds_empty)
  let _fm_b = mem + 57920 in
  let _fm_s0 = buf_set_u64(_fm_b, 0, 8386557982583844454) + buf_set_u64(_fm_b, 8, 8201) in
  let _fm_fl = lsp_fmt_doc(_fm_b, 10, mem) in
  let _fm_st = mem + 922112 in
  let _fm_out = mem + 925696 in
  let fm_tc_ok = (_fm_fl == 6 && buf_u64(_fm_st, 56) == 1 && (buf_u64(_fm_out, 0) & 281474976710655) == 11494994112102 && buf_u64(_fm_st, 40) == 1) ? (1 + (_fm_s0 & 0)) : (0 + (_fm_s0 & 0)) in
  let _fm_s1 = buf_set_u64(_fm_b, 16, 11494994112102) in
  let _fm_fl1 = lsp_fmt_doc(_fm_b + 16, 6, mem) in
  let fm_np_ok = (_fm_fl1 == 6 && buf_u64(_fm_st, 56) == 0) ? (1 + (_fm_s1 & 0)) : (0 + (_fm_s1 & 0)) in
  let fm_be_ok = (lsp_fmt_doc(_fm_b, 0, mem) == 0 && lsp_fmt_doc(_fm_b, 65537, mem) == 0) ? 1 : 0 in
  // gs_lsp 5.9: steps 80..82 (hv_local_doc, hv_canon_badge, hv_miss_hint)
  let _hv_d = mem + 58048 in
  let _hv_w0 = buf_set_u64(_hv_d, 0, 8314881042908393263) + buf_set_u64(_hv_d, 8, 7955056986183069472) + buf_set_u64(_hv_d, 16, 2910561628564383776) + buf_set_u64(_hv_d, 24, 3251644511006833272) + buf_set_u64(_hv_d, 32, 2323048667233722430) + buf_set_u64(_hv_d, 40, 65082179133560) in
  let _hv_cl = lsp_hv_build_local_card(_hv_d, 46, 1, mem + 925696, cfg) in
  let hv_loc_ok = (_hv_cl >= 45 && buf_byte(mem + 925696, 0) == 65 && buf_byte(mem + 925696, 1) == 100 && buf_byte(mem + 925696, 8) == 46) ? (1 + (_hv_w0 & 0)) : (0 + (_hv_w0 & 0)) in
  let _hv_c0 = buf_set_u64(_hv_d + 64, 0, 8315667409749897076) + buf_set_u64(_hv_d + 64, 8, 7363225340646351661) + buf_set_u64(_hv_d + 64, 16, 495652335471) in
  let _hv_c1 = buf_set_u64(_hv_d + 96, 0, 8315667409749897076) + buf_set_u64(_hv_d + 96, 8, 6877954509372615725) + buf_set_u64(_hv_d + 96, 16, 126886997947244) in
  let hv_can_ok = (lsp_hv_has_canon(_hv_d + 64, 21, cfg) == 1 && lsp_hv_has_canon(_hv_d + 96, 22, cfg) == 0 && lsp_hv_has_canon(_hv_d + 64, 10, cfg) == 0) ? (1 + ((_hv_c0 + _hv_c1) & 0)) : (0 + ((_hv_c0 + _hv_c1) & 0)) in
  let _hv_m0 = buf_set_u64(_hv_d + 128, 0, 6874854187279019886) + buf_set_u64(_hv_d + 128, 2, 7955150693746439007) in
  let _hv_ml = lsp_hv_build_miss_card(_hv_d + 128, 10, mem + 925696, cfg) in
  let hv_mis_ok = (_hv_ml > 120 && buf_byte(mem + 925696, 0) == 49 && buf_byte(mem + 925696, 1) == 46 && lsp_hv_has_canon(mem + 925696, _hv_ml, cfg) == 1) ? (1 + (_hv_m0 & 0)) : (0 + (_hv_m0 & 0)) in
  // gs_lsp 6.0: steps 83..86 (hv_multiline_doc, hv_trans_card, sig_active_param, sig_active_nested)
  let _ml_d = mem + 58240 in
  let _ml_w = buf_set_u64(_ml_d, 0, 6998648023960989487) + buf_set_u64(_ml_d, 8, 3399947438007021676) + buf_set_u64(_ml_d, 16, 8387217771469742127) + buf_set_u64(_ml_d, 24, 5485436225836428897) + buf_set_u64(_ml_d, 32, 3342072715038629939) + buf_set_u64(_ml_d, 40, 7881148062514439690) + buf_set_u64(_ml_d, 48, 3203306633197332588) + buf_set_u64(_ml_d, 56, 2317511500819489312) + buf_set_u64(_ml_d, 64, 4404648453127290413) + buf_set_u64(_ml_d, 72, 16714913927946528) in
  let _ml_len = lsp_hv_build_local_card(_ml_d, 79, 3, mem + 925696, cfg) in
  let hv_ml_ok = (_ml_len >= 70 && buf_byte(mem + 925696, 0) == 76 && buf_byte(mem + 925696, 1) == 49 && buf_byte(mem + 925696, 11) == 76 && buf_byte(mem + 925696, 12) == 50) ? (1 + (_ml_w & 0)) : (0 + (_ml_w & 0)) in
  let _tr_w = buf_set_u64(_ml_d + 128, 0, 8315667409749897076) + buf_set_u64(_ml_d + 128, 8, 8372031657177342765) + buf_set_u64(_ml_d + 128, 16, 3342919338959336293) + buf_set_u64(_ml_d + 128, 18, 8315666245863956340) in
  let _tr_fl = lsp_hv_append_trans_footer(mem + 925696, 10, _ml_d + 128, 26, cfg) in
  let hv_tr_ok = (_tr_fl > 110 && lsp_hv_has_canon(mem + 925696, _tr_fl, cfg) == 1) ? (1 + (_tr_w & 0)) : (0 + (_tr_w & 0)) in
  let _sg_w = buf_set_u64(_ml_d + 192, 0, 3197881665038809453) + buf_set_u64(_ml_d + 192, 8, 8001253193695388192) + buf_set_u64(_ml_d + 192, 16, 7957413214049105013) + buf_set_u64(_ml_d + 192, 24, 2988455203103601253) + buf_set_u64(_ml_d + 192, 32, 695869484) in
  let sg_h1 = lsp_sig_find_call(_ml_d + 192, 36, 0, 12, cfg, mem) in
  let sig_ap_ok = (sg_h1 == 1 && buf_u64(cfg, 120) == 2 && buf_u64(mem, 24648) == 5 && buf_byte(mem, 24584) == 109) ? (1 + (_sg_w & 0)) : (0 + (_sg_w & 0)) in
  let sg_h2 = lsp_sig_find_call(_ml_d + 192, 36, 1, 19, cfg, mem) in
  let sig_ns_ok = (sg_h2 == 1 && buf_u64(cfg, 120) == 1 && buf_u64(mem, 24648) == 5 && buf_byte(mem, 24584) == 111) ? 1 : 0 in
  // gs_lsp 6.1: steps 87..89 (hv_brief_card, hv_brief_miss_fb, hv_brief_bounds)
  let _br_d = mem + 58624 in
  let _br_w1 = buf_set_u64(_br_d, 0, 4427355394864140866) + buf_set_u64(_br_d, 8, 8031079521690323558) + buf_set_u64(_br_d, 16, 7146495070721764463) + buf_set_u64(_br_d, 24, 7434986891179421281) + buf_set_u64(_br_d, 32, 4996192269971307123) + buf_set_u64(_br_d, 40, 8315650671940880722) + buf_set_u64(_br_d, 48, 7142835871278194989) + buf_set_u64(_br_d, 56, 44751349096) in
  let _br_fl = lsp_hv_brief_format(_br_d, 61, mem + 925696, cfg) in
  let hv_br_ok = (_br_fl > 61 && lsp_hv_has_canon(mem + 925696, _br_fl, cfg) == 1) ? (1 + (_br_w1 & 0)) : (0 + (_br_w1 & 0)) in
  let _br_w2 = buf_set_u64(_br_d + 128, 0, 4427355394864140866) + buf_set_u64(_br_d + 128, 8, 4415853463788653176) + buf_set_u64(_br_d + 128, 10, 734154119837925709) in
  let hv_bm_ok = lsp_hv_brief_format(_br_d + 128, 18, mem + 925696, cfg) == 0 ? (1 + (_br_w2 & 0)) : (0 + (_br_w2 & 0)) in
  let hv_bb_ok = (lsp_hv_brief_format(_br_d, 0, mem + 925696, cfg) == 0 && lsp_hv_brief_format(_br_d + 128, 4, mem + 925696, cfg) == 0 && lsp_hv_brief_format(_br_d, 8000, mem + 925696, cfg) <= 1536) ? 1 : 0 in
  // gs_lsp 6.2: steps 90..92 (hv_rm_10col_lock, hv_rm_6col_fb, hv_rm_prefix_miss)
  let _rm_d = mem + 58944 in
  let _rm_w1 = buf_set_u64(_rm_d, 0, 6353826213872017443) + buf_set_u64(_rm_d, 8, 8361300242797103409) + buf_set_u64(_rm_d, 16, 7434986891263111023) + buf_set_u64(_rm_d, 24, 679209512781416819) + buf_set_u64(_rm_d, 32, 7449245347684419955) + buf_set_u64(_rm_d, 40, 11232102084197) in
  let _rm_w2 = buf_set_u64(_rm_d + 128, 0, 5786854158026756935) + buf_set_u64(_rm_d + 128, 8, 8317145136325283397) + buf_set_u64(_rm_d + 128, 16, 677520660199531055) + buf_set_u64(_rm_d + 128, 24, 174918004) in
  let _rm_w3 = buf_set_u64(_rm_d + 256, 0, 5711700476348420935) + buf_set_u64(_rm_d + 256, 8, 661858121555723598) + buf_set_u64(_rm_d + 256, 16, 680898332577761639) + buf_set_u64(_rm_d + 256, 24, 11188543752566) in
  let _rm_p1 = buf_set_u64(_rm_d + 384, 0, 3342004571272605556) + buf_set_u64(_rm_d + 384, 2, 8315666231905709167) in
  let _rm_p2 = buf_set_u64(_rm_d + 416, 0, 3342286046249316212) + buf_set_u64(_rm_d + 416, 2, 8315666236200676463) in
  let _rm_p3 = buf_set_u64(_rm_d + 448, 0, 7163375924281635955) + buf_set_u64(_rm_d + 448, 8, 1936141925) in
  let _rm_p4 = buf_set_u64(_rm_d + 480, 0, 3344032079417405294) + buf_set_u64(_rm_d + 480, 2, 8315666262843028271) in
  let _rm_l1 = lsp_hv_rm_scan_buf(_rm_d, 46, _rm_d + 384, 10, mem + 925696, cfg) in
  let rm_10_ok = (_rm_l1 > 40 && buf_byte(mem + 925696, _rm_l1 - 1) == 55 && buf_byte(mem + 925696, _rm_l1 - 7) == 97) ? (1 + ((_rm_w1 + _rm_p1) & 0)) : (0 + ((_rm_w1 + _rm_p1) & 0)) in
  let _rm_l2 = lsp_hv_rm_scan_buf(_rm_d + 128, 28, _rm_d + 416, 10, mem + 925696, cfg) in
  let rm_6_ok = (_rm_l2 > 35 && buf_byte(mem + 925696, _rm_l2 - 1) == 45) ? (1 + ((_rm_w2 + _rm_p2) & 0)) : (0 + ((_rm_w2 + _rm_p2) & 0)) in
  let _rm_l3 = lsp_hv_rm_scan_buf(_rm_d + 256, 30, _rm_d + 448, 12, mem + 925696, cfg) in
  let _rm_l4 = lsp_hv_rm_scan_buf(_rm_d + 256, 30, _rm_d + 480, 10, mem + 925696, cfg) in
  let rm_pm_ok = (_rm_l3 > 35 && _rm_l4 == 0 && lsp_hv_rm_scan_buf(_rm_d, 0, _rm_d + 384, 10, mem + 925696, cfg) == 0) ? (1 + ((_rm_w3 + _rm_p3 + _rm_p4) & 0)) : (0 + ((_rm_w3 + _rm_p3 + _rm_p4) & 0)) in
  // gs_lsp 6.3: steps 93..96 (diag_brk_missing, diag_brk_extra, diag_brk_str_cmt, diag_brk_mismatch)
  let _bk_d = mem + 58944 in let _bk_sc = mem + 925696 in let _bk_out = mem + 942384 in
  let _bk_w1 = buf_set_u64(_bk_d, 0 + 0, 2965742878868926054) + buf_set_u64(_bk_d, 0 + 8, 8387228766279727904) + buf_set_u64(_bk_d, 0 + 16, 737236978539460640) in
  let _bk_w2 = buf_set_u64(_bk_d + 64, 0 + 0, 8872136519324823142) + buf_set_u64(_bk_d + 64, 0 + 4, 755771846521006376) in
  let _bk_w3 = buf_set_u64(_bk_d + 128, 0 + 0, 8872136519626813030) + buf_set_u64(_bk_d + 128, 0 + 8, 4404627227587996704) + buf_set_u64(_bk_d + 128, 0 + 16, 3395779136931439136) + buf_set_u64(_bk_d + 128, 0 + 24, 3398564590587027498) + buf_set_u64(_bk_d + 128, 0 + 32, 755771479923044128) in
  let _bk_w4 = buf_set_u64(_bk_d + 192, 0 + 0, 7582479748889079398) + buf_set_u64(_bk_d + 192, 0 + 5, 755795996908796513) in
  let _bk_c1 = lsp_brk_diag(_bk_d, 24, _bk_out, _bk_sc) in
  let bk_miss_ok = (_bk_c1 == 3 && buf_u64(_bk_sc, 72) == 0 && buf_u64(_bk_sc, 80) == 9 && buf_u64(_bk_sc, 88) > 40) ? (1 + (_bk_w1 & 0)) : (0 + (_bk_w1 & 0)) in
  let _bk_c2 = lsp_brk_diag(_bk_d + 64, 12, _bk_out, _bk_sc) in
  let bk_ext_ok = (_bk_c2 == 1 && buf_u64(_bk_sc, 72) == 1 && buf_u64(_bk_sc, 80) == 0 && buf_u64(_bk_sc, 88) > 40) ? (1 + (_bk_w2 & 0)) : (0 + (_bk_w2 & 0)) in
  let _bk_c3 = lsp_brk_diag(_bk_d + 128, 40, _bk_out, _bk_sc) in
  let bk_sc_ok = (_bk_c3 == 0 && buf_u64(_bk_sc, 88) == 0) ? (1 + (_bk_w3 & 0)) : (0 + (_bk_w3 & 0)) in
  let _bk_c4 = lsp_brk_diag(_bk_d + 192, 13, _bk_out, _bk_sc) in
  let bk_mm_ok = (_bk_c4 == 2 && buf_u64(_bk_sc, 72) == 0 && buf_u64(_bk_sc, 80) == 11 && buf_u64(_bk_sc, 88) > 50) ? (1 + (_bk_w4 & 0)) : (0 + (_bk_w4 & 0)) in
  // gs_lsp 6.4 (GS-AST-EDIT-P1): steps 97..99 (ast_occ_ok, ast_occ_bad_brk, ast_occ_stale)
  let _ae_doc = mem + 59264 in let _ae_nb = mem + 59392 in let _ae_bb = mem + 59456 in
  let _ae_nm = mem + 59520 in let _ae_dst = mem + 59584 in let _ae_sc = mem + 942592 in
  let _ae_w1 = buf_set_u64(_ae_doc, 0, 7582505037455191654) + buf_set_u64(_ae_doc, 8, 7575122936771212398) + buf_set_u64(_ae_doc, 16, 737315043865031790) + buf_set_u64(_ae_doc, 24, 7582505037471968870) + buf_set_u64(_ae_doc, 32, 7575122936771212398) + buf_set_u64(_ae_doc, 40, 3107615822745465966) + buf_set_u64(_ae_doc, 48, 7142830393546977568) + buf_set_u64(_ae_doc, 56, 2317511500819494952) + buf_set_u64(_ae_doc, 64, 4404648453127290413) + buf_set_u64(_ae_doc, 72, 737236978271025184) in
  let _ae_w2 = buf_set_u64(_ae_nb, 0, 215287996536) in
  let _ae_w3 = buf_set_u64(_ae_bb, 0, 54014232262696) in
  let _ae_w4 = buf_set_byte(_ae_nm, 0, 98) in
  let _ae_h = lsp_hash64(_ae_doc, 80, 14695981039346656037, cfg) in
  let _ae_l1 = ((buf_set_u64(_ae_sc, 0, 80) + buf_set_u64(_ae_sc, 8, 1) + buf_set_u64(_ae_sc, 16, _ae_h) + buf_set_u64(_ae_sc, 24, 80) + buf_set_u64(_ae_sc, 32, 5) + buf_set_u64(_ae_sc, 40, 256)) & 0) + lsp_ast_replace_fn_body(_ae_doc, _ae_nm, _ae_nb, _ae_dst, cfg, _ae_sc) in
  let ae_ok = (_ae_l1 == 80 && buf_byte(_ae_dst, 0) == 102 && buf_byte(_ae_dst, 45) == 120 && buf_byte(_ae_dst, 47) == 42 && buf_byte(_ae_dst, 49) == 50 && buf_byte(_ae_dst, 52) == 102) ? (1 + ((_ae_w1 + _ae_w2) & 0)) : (0 + ((_ae_w1 + _ae_w2) & 0)) in
  let _ae_s2 = buf_set_byte(_ae_dst, 0, 90) in
  let _ae_l2 = ((buf_set_u64(_ae_sc, 0, 80) + buf_set_u64(_ae_sc, 8, 1) + buf_set_u64(_ae_sc, 16, _ae_h) + buf_set_u64(_ae_sc, 24, 80) + buf_set_u64(_ae_sc, 32, 6) + buf_set_u64(_ae_sc, 40, 256)) & 0) + lsp_ast_replace_fn_body(_ae_doc, _ae_nm, _ae_bb, _ae_dst, cfg, _ae_sc) in
  let ae_bad_ok = (_ae_l2 == -3 && buf_byte(_ae_dst, 0) == 90 && buf_byte(_ae_sc + 1024, 0) == 87 && buf_u64(_ae_sc, 96) > 40) ? (1 + ((_ae_w3 + _ae_s2) & 0)) : (0 + ((_ae_w3 + _ae_s2) & 0)) in
  let _ae_s3 = buf_set_byte(_ae_dst, 0, 89) in
  let _ae_l3 = ((buf_set_u64(_ae_sc, 0, 80) + buf_set_u64(_ae_sc, 8, 1) + buf_set_u64(_ae_sc, 16, _ae_h + 1) + buf_set_u64(_ae_sc, 24, 80) + buf_set_u64(_ae_sc, 32, 5) + buf_set_u64(_ae_sc, 40, 256)) & 0) + lsp_ast_replace_fn_body(_ae_doc, _ae_nm, _ae_nb, _ae_dst, cfg, _ae_sc) in
  let ae_stale_ok = (_ae_l3 == -2 && buf_byte(_ae_dst, 0) == 89 && buf_byte(_ae_sc + 1024, 0) == 87 && buf_u64(_ae_sc, 96) > 40) ? (1 + ((_ae_w4 + _ae_s3) & 0)) : (0 + ((_ae_w4 + _ae_s3) & 0)) in
  // gs_lsp 6.5 (GS-AST-EDIT-P1 slice 2): steps 100..103 (ast_add_ok, ast_add_dup, ast_add_eff_deny, ast_add_eff_unk)
  let _af_ok = mem + 59904 in let _af_ef = mem + 59968 in let _af_uk = mem + 60032 in let _af_nm = mem + 60096 in
  let _af_w1 = buf_set_u64(_af_ok, 0, 8081837501568149093) + buf_set_u64(_af_ok, 8, 2336917544971367029) + buf_set_u64(_af_ok, 16, 2987133851085056100) + buf_set_u64(_af_ok, 24, 2338615504303697184) + buf_set_u64(_af_ok, 32, 4265507166673707069) + buf_set_u64(_af_ok, 40, 10) in
  let _af_w2 = buf_set_u64(_af_ef, 0, 7577434343302653541) + buf_set_u64(_af_ef, 8, 2910486917720058223) + buf_set_u64(_af_ef, 16, 3251644511006833272) + buf_set_u64(_af_ef, 24, 2323048667233722430) + buf_set_u64(_af_ef, 32, 2879836241207416) in
  let _af_w3 = buf_set_u64(_af_uk, 0, 8802413441947428453) + buf_set_u64(_af_uk, 8, 7214887987952843386) + buf_set_u64(_af_uk, 16, 2317511500819494952) + buf_set_u64(_af_uk, 24, 4404648453127290413) + buf_set_u64(_af_uk, 32, 737238077749098528) in
  let _af_w4 = buf_set_byte(_af_nm, 0, 100) in
  let _af_l1 = ((buf_set_u64(_ae_sc, 0, 80) + buf_set_u64(_ae_sc, 8, 1) + buf_set_u64(_ae_sc, 16, _ae_h) + buf_set_u64(_ae_sc, 24, 80) + buf_set_u64(_ae_sc, 32, 41) + buf_set_u64(_ae_sc, 40, 3) + buf_set_u64(_ae_sc, 48, 256)) & 0) + lsp_ast_add_fn(_ae_doc, _af_nm, _af_ok, _ae_dst, cfg, _ae_sc) in
  let af_ok = (_af_l1 == 121 && buf_byte(_ae_dst, 0) == 102 && buf_byte(_ae_dst, 80) == 101 && buf_byte(_ae_dst, 93) == 102) ? (1 + ((_af_w1 + _af_w4) & 0)) : (0 + ((_af_w1 + _af_w4) & 0)) in
  let _af_s2 = buf_set_byte(_ae_dst, 0, 88) in
  let _af_l2 = ((buf_set_u64(_ae_sc, 0, 80) + buf_set_u64(_ae_sc, 8, 1) + buf_set_u64(_ae_sc, 16, _ae_h) + buf_set_u64(_ae_sc, 24, 80) + buf_set_u64(_ae_sc, 32, 41) + buf_set_u64(_ae_sc, 40, 3) + buf_set_u64(_ae_sc, 48, 256)) & 0) + lsp_ast_add_fn(_ae_doc, _ae_nm, _af_ok, _ae_dst, cfg, _ae_sc) in
  let af_dup_ok = (_af_l2 == -7 && buf_byte(_ae_dst, 0) == 88 && buf_byte(_ae_sc + 1024, 0) == 87 && buf_u64(_ae_sc, 96) > 40) ? (1 + (_af_s2 & 0)) : (0 + (_af_s2 & 0)) in
  let _af_s3 = buf_set_byte(_ae_dst, 0, 87) in
  let _af_l3 = ((buf_set_u64(_ae_sc, 0, 80) + buf_set_u64(_ae_sc, 8, 1) + buf_set_u64(_ae_sc, 16, _ae_h) + buf_set_u64(_ae_sc, 24, 80) + buf_set_u64(_ae_sc, 32, 39) + buf_set_u64(_ae_sc, 40, 3) + buf_set_u64(_ae_sc, 48, 256)) & 0) + lsp_ast_add_fn(_ae_doc, _af_nm, _af_ef, _ae_dst, cfg, _ae_sc) in
  let af_eff_ok = (_af_l3 == -9 && buf_byte(_ae_dst, 0) == 87 && buf_byte(_ae_sc + 1024, 0) == 87 && buf_u64(_ae_sc, 96) > 40) ? (1 + ((_af_w2 + _af_s3) & 0)) : (0 + ((_af_w2 + _af_s3) & 0)) in
  let _af_s4 = buf_set_byte(_ae_dst, 0, 86) in
  let _af_l4 = ((buf_set_u64(_ae_sc, 0, 80) + buf_set_u64(_ae_sc, 8, 1) + buf_set_u64(_ae_sc, 16, _ae_h) + buf_set_u64(_ae_sc, 24, 80) + buf_set_u64(_ae_sc, 32, 40) + buf_set_u64(_ae_sc, 40, 63) + buf_set_u64(_ae_sc, 48, 256)) & 0) + lsp_ast_add_fn(_ae_doc, _af_nm, _af_uk, _ae_dst, cfg, _ae_sc) in
  let af_unk_ok = (_af_l4 == -9 && buf_byte(_ae_dst, 0) == 86 && buf_byte(_ae_sc + 1024, 0) == 87 && buf_u64(_ae_sc, 96) > 40) ? (1 + ((_af_w3 + _af_s4) & 0)) : (0 + ((_af_w3 + _af_s4) & 0)) in
  let rpc_err_parse_ok = (lsp_rpc_unhandled_code(0, 0, 0) == -32700 && lsp_rpc_unhandled_code(1, 0, 1) == -32700) ? 1 : 0 in
  let rpc_err_mnf_ok = (lsp_rpc_unhandled_code(1, 1, 1) == -32601 && lsp_rpc_unhandled_code(1, 1, 0) == 0) ? 1 : 0 in
  let rpc_param_miss_ok = (lsp_rpc_param_code(1, 0, 0) == -32602 && lsp_rpc_param_code(1, 0, 1) == 0) ? 1 : 0 in
  let rpc_param_notif_ok = (lsp_rpc_param_code(1, 1, 0) == 0 && lsp_rpc_param_code(0, 0, 0) == 0) ? 1 : 0 in
  let rpc_ver_bad_ok = (lsp_rpc_ver_code(1, 1, 0) == -32600 && lsp_rpc_ver_code(1, 1, 1) == 0) ? 1 : 0 in
  let rpc_ver_skip_ok = (lsp_rpc_ver_code(0, 1, 0) == 0 && lsp_rpc_ver_code(1, 0, 0) == 0) ? 1 : 0 in
  let init_id_ok = (lsp_init_blen(1) == 625 && lsp_init_blen(2) == 626 && lsp_init_blen(3) == 627) ? 1 : 0 in
  let ref_uri_ok = (lsp_rpc_ref_need(0, 1) == 1 && lsp_rpc_ref_need(0, 0) == 0 && lsp_rpc_param_code(lsp_rpc_ref_need(0, 1), 0, 0) == -32602 && lsp_rpc_param_code(lsp_rpc_ref_need(0, 1), 0, 1) == 0) ? 1 : 0 in
  let ch_uri_ok = (lsp_rpc_ch_need(0, 0, 0, 0) == 0 && lsp_rpc_ch_need(0, 1, 0, 0) == 1 && lsp_rpc_ch_need(0, 0, 1, 0) == 1 && lsp_rpc_ch_need(0, 0, 0, 1) == 1 && lsp_rpc_param_code(lsp_rpc_ch_need(0, 1, 0, 0), 0, 0) == -32602) ? 1 : 0 in
  let ws_q_ok = (lsp_rpc_ws_q_code(0, -1) == -32602 && lsp_rpc_ws_q_code(0, 0) == 0 && lsp_rpc_ws_q_code(1, -1) == 0) ? 1 : 0 in
  let ok = (ws_q_ok == 1 && ch_uri_ok == 1 && ref_uri_ok == 1 && init_id_ok == 1 && rpc_ver_bad_ok == 1 && rpc_ver_skip_ok == 1 && rpc_param_miss_ok == 1 && rpc_param_notif_ok == 1 && rpc_err_parse_ok == 1 && rpc_err_mnf_ok == 1 && af_ok == 1 && af_dup_ok == 1 && af_eff_ok == 1 && af_unk_ok == 1 && ae_ok == 1 && ae_bad_ok == 1 && ae_stale_ok == 1 && bk_miss_ok == 1 && bk_ext_ok == 1 && bk_sc_ok == 1 && bk_mm_ok == 1 && rm_10_ok == 1 && rm_6_ok == 1 && rm_pm_ok == 1 && hv_br_ok == 1 && hv_bm_ok == 1 && hv_bb_ok == 1 && hv_ml_ok == 1 && hv_tr_ok == 1 && sig_ap_ok == 1 && sig_ns_ok == 1 && hv_loc_ok == 1 && hv_can_ok == 1 && hv_mis_ok == 1 && fm_tc_ok == 1 && fm_np_ok == 1 && fm_be_ok == 1 && rn_tr_ok == 1 && rn_lr_ok == 1 && rn_dn_ok == 1 && ipc_emp_ok == 1 && ca_ok == 1 && ca_deny_ok == 1 && ws_qp_ok == 1 && ws_bnd_ok == 1 && ws_cap_ok == 1 && ws_neg_ok == 1 && ds_emp_ok == 1 && ds_sw_ok == 1 && ds_bnd_ok == 1 && sr_ok == 1 && sr_nest_ok == 1 && sr_lru_ok == 1 && dh_ok == 1 && fr_ok == 1 && st_lru_sw_ok == 1 && st_lru_bnd_ok == 1 && st_noop_ok == 1 && st_ed_ok == 1 && st_fb_ok == 1 && cli_nul_ok == 1 && lru_sh_ok == 1 && lru_si_ok == 1 && xcol_ok == 1 && lru_sw_ok == 1 && lru_ev_ok == 1 && lru_cl_ok == 1 && xfg_ok == 1 && xfd_ok == 1 && xfc_ok == 1 && rlu_ok == 1 && rmo_ok == 1 && vtp_ok == 1 && prl_ok == 1 && rnl_ok == 1 && ver_ok == 1 && dcr_ok == 1 && sh_miss == 1 && cm_ok == 1 && apl == 0 && nidx == 1 && nb == 2 && nc == 2 && ncyc == 0 && vcnt == 2 && tcnt == 4 && aidx == 0 && slen == 7 && si == 3 && s_line == 2 && s_col == 3 && s_plen == 5 && clen > 80 && dsc == 2 && dslen > 180 && hits == 1 && d_bad == 2 && d_ok == 0 && neg_cl == -1 && neg_dp == 0 && neg_mi == -28 && wslen > 100 && rflen > 40 && prlen > 70 && rn_ok == 0 && rn_kw == 2 && rn_cf == 3 && rnlen > 80 && calen == 70 && id42 == 42 && id123 == 123 && he0 == 4 && stlen > 12 && sp_part == -1 && sp_full == 21 && big_cl == 20480 && st_kind == 1 && st_tt_ok == 1 && d64_ok == 1 && at_ok == 1 && at_l0 == 11 && at_pl == 12 && at_ws == 1 && at_ws_len > 60 && at_rf == 1 && at_rf_len > 40 && cr_ok == 1 && cr_len > 40 && ch_ok == 1 && ch_len > 120 && cn_ok == 1 && pc_ok == 1 && pc_len > 90 && oc_ok == 1 && oc_len > 120 && oc_neg == 0) ? 1 : 0 in
  let _w = ok == 1 ? sys_write(1, "GS_LSP_SELF_E2E=PASS steps=113 (init,didOpen,auto_preload,transitive_def,hover,completion,documentSymbol,didChange_cache,didSave,cycle_guard,trunc_cl,deep_cycle,missing_imp,workspace_symbol,references,prepareRename,rename,rename_guard,codeAction,req_id_echo,semanticTokens,semtok_kind,split_cl,big_frame_20k,doc_64k,atlas_tsv,atlas_ws,atlas_refs,callers_refs,callers_hier,callers_neg,prep_ch,out_ch,out_ch_neg,didChange_range,sig_help_miss,cache_exact_match,prep_rn_local,rn_local_ok,ver_parse_u31,rn_live_uri,rn_multi_occ,ver_ttl_poll,rn_xfile_group,rn_xfile_uri_dedup,rn_xfile_conflict,doc_lru_switch,doc_lru_evict,doc_did_close,doc_lru_sym_hit,doc_lru_sym_inval,rn_xfile_exact_col,semtok_delta_noop,semtok_delta_edit,cli_arg_nul_strict,semtok_lru_switch,semtok_lru_bounds,doc_highlight,folding_range,sel_range,sel_range_nested,sel_range_lru_switch,docsym_lru_bounds,docsym_lru_empty,docsym_lru_switch,ws_sym_bounds,ws_sym_cap_32,ws_sym_filter_neg,ws_query_parse_ws,ipc_ws_empty_fast,ca_lru_allow,ca_lru_deny_kw_miss,rn_uni_trans,rn_uni_lru,rn_uni_deny,fmt_trim_crlf,fmt_noop_clean,fmt_bounds_empty,hv_local_doc,hv_canon_badge,hv_miss_hint,hv_multiline_doc,hv_trans_card,sig_active_param,sig_active_nested,hv_brief_card,hv_brief_miss_fb,hv_brief_bounds,hv_rm_10col_lock,hv_rm_6col_fb,hv_rm_prefix_miss,diag_brk_missing,diag_brk_extra,diag_brk_str_cmt,diag_brk_mismatch,ast_occ_ok,ast_occ_bad_brk,ast_occ_stale,ast_add_ok,ast_add_dup,ast_add_eff_deny,ast_add_eff_unk,rpc_err_32700,rpc_err_32601,rpc_err_32602_miss,rpc_err_32602_notif_ok,rpc_err_32600_bad,rpc_err_32600_skip,init_req_id,rpc_ref_need_uri,rpc_ch_need_uri,rpc_ws_q_32602,shutdown)
", 1645) : 0 in
  ok + ((_r0 + _clw + _sv + _c0 + _c1 + _c2 + _c3 + _re + _t0 + _t1 + _mp + _nn + _kw + _fp + _fi + _al + _w) & 0);



// --- gs_lsp 6.4 (GS-AST-EDIT-P1): single OCC gateway for structural fn-body replace ---
/// Return 1 when byte c is a GS identifier character ([A-Za-z0-9_]).
effect(pure) fn lsp_ast_id_ch(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

/// Match identifier needle of length nlen at src[pos..] with exact word boundaries.
effect(mmap) fn lsp_ast_match_name(src:int, len:int, pos:int, name:int, nlen:int, cfg:int) -> int =
  (pos < 0 || nlen <= 0 || pos + nlen > len) ? 0 : (
    (pos > 0 && lsp_ast_id_ch(buf_byte(src, pos - 1)) == 1) ? 0 : (
      (pos + nlen < len && lsp_ast_id_ch(buf_byte(src, pos + nlen)) == 1) ? 0 : (
        let _p = lsp_p2(cfg, 0, src + pos, name) in
        (iterate(lsp_cache_eq_step, nlen, 1, cfg) + (_p & 0)) == 1 ? 1 : 0
      )
    )
  );

/// Write a fixed 3-part WHAT/WHY/FIX error string into out buffer (return length).
effect(mmap) fn lsp_ast_err(out:int, code:int) -> int =
  code == -1 ? (
    let _c = lsp_p4(out, 0, 7017206604290410583, 7234223922986688612, 7236850772479079529, 4204471266171428979) + lsp_p4(out, 32, 2338603411055080224, 7070777194806932834, 7018332749281785199, 7310309131463519337) + lsp_p4(out, 64, 4204190817691902052, 7791345429998232352, 3417780683600260709, 31073763570705774) in 95 + (_c & 0)
  ) : (
    code == -2 ? (
      let _c = lsp_p4(out, 0, 8391085965615122519, 7310293694230654049, 7308268420974340128, 4204471266171428974) + lsp_p4(out, 32, 7310028429045485344, 8028827915941471606, 8458725949815420019, 7234224060881007218) + lsp_p4(out, 64, 5279943330630956137, 7020949527056104024, 7309940760896413796, 2334400029607685987) + lsp_p4(out, 96, 1752392040, 0, 0, 0) in 100 + (_c & 0)
    ) : (
      code == -7 ? (
        let _c = lsp_p4(out, 0, 8458921435002390615, 2334399943489973360, 2322266725097172582, 8245071809577050478) + lsp_p4(out, 32, 7599935561337692517, 8367809505449440371, 5279943297428058721, 2336070136225610328) + lsp_p4(out, 64, 7955081488971472993, 8245845062737554976, 8099004988362290464, 1701011820) in 92 + (_c & 0)
      ) : (
        code == -8 ? (
          let _c = lsp_p4(out, 0, 7955081226690316375, 2338042638363879456, 7521983764435790189, 8026012920905750304) + lsp_p4(out, 32, 8316850406946797924, 2338605601487156256, 2334392247088344678, 7162240871983237446) + lsp_p4(out, 64, 7023474808699642220, 7306934683317597283, 7018130082827214964, 7497060) in 91 + (_c & 0)
        ) : (
          code == -9 ? (
            let _c = lsp_p4(out, 0, 7378338999410182231, 7166182622142621030, 2336927755366657121, 7378696228585424983) + lsp_p4(out, 32, 7305815396256605029, 8028911400106812517, 7742639305702794615, 7020584304078571040) + lsp_p4(out, 64, 7378696229610287730, 8439871523303744357, 8029953755717919856, 2036558188) in 92 + (_c & 0)
          ) : (
            let _c = lsp_p4(out, 0, 7955925651620448343, 7955081407434088822, 8245845062587477536, 2338324109046473248) + lsp_p4(out, 32, 4692814966860226684, 8603410624852022355, 7162247766341613921, 8462952472512590708) + lsp_p4(out, 64, 7310584035474961520, 4204190817691902067, 7237124211945858592, 8315161557191503717) in 96 + (_c & 0)
          )
        )
      )
    )
  );

/// Scan one byte for locating `fn <name>(...) = <body>;` span (state in sc[0..96]).
effect(mmap) fn lsp_ast_scan_step(st:int, i:int, sc:int) -> int =
  let done = buf_u64(sc, 40) in
  done != 0 ? st : (
    let src = buf_u64(sc, 0) in let len = buf_u64(sc, 8) in
    let c = buf_byte(src, i) in
    let mode = buf_u64(sc, 16) in
    mode == 3 ? (c == 10 ? (let _m = buf_set_u64(sc, 16, buf_u64(sc, 48)) in st + (_m & 0)) : st) :
    mode == 4 ? (
      let esc = buf_u64(sc, 56) in
      esc != 0 ? (let _e = buf_set_u64(sc, 56, 0) in st + (_e & 0)) : (
        c == 92 ? (let _e = buf_set_u64(sc, 56, 1) in st + (_e & 0)) : (
          c == 34 ? (let _m = buf_set_u64(sc, 16, buf_u64(sc, 48)) in st + (_m & 0)) : st
        )
      )
    ) : (
      (c == 47 && i + 1 < len && buf_byte(src, i + 1) == 47) ? (
        let _m = lsp_p2(sc, 48, mode, 0) + buf_set_u64(sc, 16, 3) in st + (_m & 0)
      ) : (
        c == 34 ? (
          let _m = lsp_p2(sc, 48, mode, 0) + buf_set_u64(sc, 16, 4) in st + (_m & 0)
        ) : (
          mode == 0 ? (
            (c == 102 && i + 3 < len && buf_byte(src, i + 1) == 110 && buf_byte(src, i + 2) == 32 &&
             (i == 0 || lsp_ast_id_ch(buf_byte(src, i - 1)) == 0) &&
             lsp_ast_match_name(src, len, i + 3, buf_u64(sc, 24), buf_u64(sc, 32), buf_u64(sc, 64)) == 1) ? (
              let _m = buf_set_u64(sc, 16, 1) + buf_set_u64(sc, 72, 0) in st + (_m & 0)
            ) : st
          ) : (
            mode == 1 ? (
              (c == 40 || c == 91 || c == 123) ? (let _d = buf_set_u64(sc, 72, buf_u64(sc, 72) + 1) in st + (_d & 0)) :
              (c == 41 || c == 93 || c == 125) ? (let _d = buf_set_u64(sc, 72, buf_u64(sc, 72) - 1) in st + (_d & 0)) :
              (c == 61 && buf_u64(sc, 72) == 0) ? (
                let bs = (i + 1 < len && buf_byte(src, i + 1) == 32) ? (i + 2) : (i + 1) in
                let _m = buf_set_u64(sc, 16, 2) + buf_set_u64(sc, 80, bs) in st + (_m & 0)
              ) : st
            ) : (
              (c == 40 || c == 91 || c == 123) ? (let _d = buf_set_u64(sc, 72, buf_u64(sc, 72) + 1) in st + (_d & 0)) :
              (c == 41 || c == 93 || c == 125) ? (let _d = buf_set_u64(sc, 72, buf_u64(sc, 72) - 1) in st + (_d & 0)) :
              (c == 59 && buf_u64(sc, 72) == 0 && i >= buf_u64(sc, 80)) ? (
                let _m = buf_set_u64(sc, 88, i) + buf_set_u64(sc, 40, 1) in st + (_m & 0)
              ) : st
            )
          )
        )
      )
    )
  );

/// Locate exact `fn <name>(...) = <body>;` span (writes body_start to sc+80, body_end to sc+88).
effect(mmap) fn lsp_ast_find_fn(src:int, len:int, name:int, nlen:int, cfg:int, sc:int) -> int =
  let _init = lsp_p4(sc, 0, src, len, 0, name) + lsp_p4(sc, 32, nlen, 0, 0, 0) +
              lsp_p4(sc, 64, cfg, 0, 0, 0) in
  let _it = iterate(lsp_ast_scan_step, len, 0, sc) in
  buf_u64(sc, 40) == 1 ? (1 + ((_init + _it) & 0)) : (0 + ((_init + _it) & 0));

/// Single fail-closed OCC gateway for replacing a named fn body (0 writes on any error).
effect(mmap) fn lsp_ast_replace_fn_body(src:int, name:int, new_body:int, dst:int, cfg:int, sc:int) -> int =
  let len = buf_u64(sc, 0) in let nlen = buf_u64(sc, 8) in let exp_hash = buf_u64(sc, 16) in
  let exp_len = buf_u64(sc, 24) in let new_len = buf_u64(sc, 32) in let max_dst = buf_u64(sc, 40) in
  (len <= 0 || len > 65536 || nlen <= 0 || nlen > 95 || new_len <= 0 || new_len > 16384 || max_dst <= 0) ? (
    let _e = lsp_ast_err(sc + 1024, -1) in let _el = buf_set_u64(sc, 96, _e) in -1 + ((_e + _el) & 0)
  ) : (
    let cur_h = lsp_hash64(src, len, 14695981039346656037, cfg) in
    (len != exp_len || cur_h != exp_hash) ? (
      let _e = lsp_ast_err(sc + 1024, -2) in let _el = buf_set_u64(sc, 96, _e) in -2 + ((_e + _el) & 0)
    ) : (
      let brc = lsp_brk_diag(new_body, new_len, sc + 2048, sc + 4096) in
      brc != 0 ? (
        let _e = lsp_ast_err(sc + 1024, -3) in let _el = buf_set_u64(sc, 96, _e) in -3 + ((_e + _el) & 0)
      ) : (
        let found = lsp_ast_find_fn(src, len, name, nlen, cfg, sc) in
        found != 1 ? (
          let _e = lsp_ast_err(sc + 1024, -4) in let _el = buf_set_u64(sc, 96, _e) in -4 + ((_e + _el) & 0)
        ) : (
          let bs = buf_u64(sc, 80) in let be = buf_u64(sc, 88) in
          let tail_len = len - be in
          let out_len = bs + new_len + tail_len in
          (bs < 0 || be < bs || out_len > max_dst) ? (
            let _e = lsp_ast_err(sc + 1024, -5) in let _el = buf_set_u64(sc, 96, _e) in -5 + ((_e + _el) & 0)
          ) : (
            let _c1 = lsp_copy_bytes(dst, src, bs, cfg) in
            let _c2 = lsp_copy_bytes(dst + bs, new_body, new_len, cfg) in
            let _c3 = lsp_copy_bytes(dst + bs + new_len, src + be, tail_len, cfg) in
            let post = lsp_brk_diag(dst, out_len, sc + 2048, sc + 4096) in
            post != 0 ? (
              let _e = lsp_ast_err(sc + 1024, -6) in let _el = buf_set_u64(sc, 96, _e) in -6 + ((_e + _el) & 0)
            ) : (out_len + ((_c1 + _c2 + _c3) & 0))
          )
        )
      )
    )
  );

// --- gs_lsp 6.5 (GS-AST-EDIT-P1 slice 2): add-fn + fail-closed effect(...) policy gate ---
/// Map a single GS effect identifier token to its bit (unknown -> 64 fail-closed).
effect(mmap) fn lsp_ast_eff_tok_bit(src:int, pos:int, tlen:int) -> int =
  tlen == 4 ? (
    ((buf_u64(src, pos) & 4294967295) == 1701999984) ? 1 : (
      ((buf_u64(src, pos) & 4294967295) == 1885433197) ? 2 : (
        ((buf_u64(src, pos) & 4294967295) == 1668248176) ? 32 : 64
      )
    )
  ) : (
    tlen == 2 ? (
      (buf_byte(src, pos) == 105 && buf_byte(src, pos + 1) == 111) ? 4 : (
        (buf_byte(src, pos) == 102 && buf_byte(src, pos + 1) == 115) ? 8 : 64
      )
    ) : (
      (tlen == 3 && buf_byte(src, pos) == 110 && buf_byte(src, pos + 1) == 101 && buf_byte(src, pos + 2) == 116) ? 16 : 64
    )
  );

/// Scan one byte of an `effect(...)` argument list, folding token bits into st[24..32].
effect(mmap) fn lsp_ast_eff_arg_step(mask:int, i:int, sc:int) -> int =
  let src = buf_u64(sc, 0) in
  let c = buf_byte(src, i) in
  let ts = buf_u64(sc, 16) in
  let is_sep = (c == 44 || c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0 in
  is_sep == 1 ? (
    ts >= 0 ? (
      let b = lsp_ast_eff_tok_bit(src, ts, i - ts) in
      let _r = buf_set_u64(sc, 16, -1) in
      (mask | b) + (_r & 0)
    ) : mask
  ) : (
    lsp_ast_id_ch(c) == 1 ? (
      ts < 0 ? (let _r = buf_set_u64(sc, 16, i) in mask + (_r & 0)) : mask
    ) : (mask | 64)
  );

/// Scan one byte of src to collect bitmask of all declared `effect(...)` clauses.
effect(mmap) fn lsp_ast_eff_scan_step(mask:int, i:int, sc:int) -> int =
  let skip_to = buf_u64(sc, 32) in
  i < skip_to ? mask : (
    let src = buf_u64(sc, 0) in
    let len = buf_u64(sc, 8) in
    let in_eff = buf_u64(sc, 24) in
    in_eff == 1 ? (
      let c = buf_byte(src, i) in
      c == 41 ? (
        let ts = buf_u64(sc, 16) in
        let m2 = ts >= 0 ? (mask | lsp_ast_eff_tok_bit(src, ts, i - ts)) : mask in
        let _r = buf_set_u64(sc, 16, -1) + buf_set_u64(sc, 24, 0) in
        m2 + (_r & 0)
      ) : lsp_ast_eff_arg_step(mask, i, sc)
    ) : (
      (i + 7 <= len &&
       (i == 0 || lsp_ast_id_ch(buf_byte(src, i - 1)) == 0) &&
       buf_byte(src, i) == 101 && buf_byte(src, i + 1) == 102 && buf_byte(src, i + 2) == 102 &&
       buf_byte(src, i + 3) == 101 && buf_byte(src, i + 4) == 99 && buf_byte(src, i + 5) == 116 &&
       buf_byte(src, i + 6) == 40) ? (
        let _r = buf_set_u64(sc, 24, 1) + buf_set_u64(sc, 16, -1) + buf_set_u64(sc, 32, i + 7) in
        mask + (_r & 0)
      ) : mask
    )
  );

/// Return bitmask of declared `effect(...)` clauses in src[0..len] (bit 64 = unknown/unclosed).
effect(mmap) fn lsp_ast_eff_mask(src:int, len:int, sc:int) -> int =
  (len <= 0 || len > 65536) ? 64 : (
    let _init = lsp_p4(sc, 0, src, len, -1, 0) + buf_set_u64(sc, 32, 0) in
    let m0 = iterate(lsp_ast_eff_scan_step, len, 0, sc) + (_init & 0) in
    buf_u64(sc, 24) == 1 ? (m0 | 64) : m0
  );

/// Return 1 when effect bitmask is valid (no unknown/unclosed bit 64) and within max_eff.
effect(pure) fn lsp_ast_eff_allowed(mask:int, max_eff:int) -> int =
  (mask >= 0 && (mask & 64) == 0 && (mask | max_eff) == max_eff) ? 1 : 0;

/// Single fail-closed OCC gateway for appending a new named fn with effect(...) policy check.
effect(mmap) fn lsp_ast_add_fn(src:int, name:int, fn_text:int, dst:int, cfg:int, sc:int) -> int =
  let len = buf_u64(sc, 0) in let nlen = buf_u64(sc, 8) in let exp_hash = buf_u64(sc, 16) in
  let exp_len = buf_u64(sc, 24) in let fn_len = buf_u64(sc, 32) in let max_eff = buf_u64(sc, 40) in let max_dst = buf_u64(sc, 48) in
  (len <= 0 || len > 65536 || nlen <= 0 || nlen > 95 || fn_len <= 0 || fn_len > 16384 || max_dst <= 0) ? (
    let _e = lsp_ast_err(sc + 1024, -1) in let _el = buf_set_u64(sc, 96, _e) in -1 + ((_e + _el) & 0)
  ) : (
    let cur_h = lsp_hash64(src, len, 14695981039346656037, cfg) in
    (len != exp_len || cur_h != exp_hash) ? (
      let _e = lsp_ast_err(sc + 1024, -2) in let _el = buf_set_u64(sc, 96, _e) in -2 + ((_e + _el) & 0)
    ) : (
      let brc = lsp_brk_diag(fn_text, fn_len, sc + 2048, sc + 4096) in
      brc != 0 ? (
        let _e = lsp_ast_err(sc + 1024, -3) in let _el = buf_set_u64(sc, 96, _e) in -3 + ((_e + _el) & 0)
      ) : (
        let dup = lsp_ast_find_fn(src, len, name, nlen, cfg, sc) in
        dup == 1 ? (
          let _e = lsp_ast_err(sc + 1024, -7) in let _el = buf_set_u64(sc, 96, _e) in -7 + ((_e + _el) & 0)
        ) : (
          let has_hdr = lsp_ast_find_fn(fn_text, fn_len, name, nlen, cfg, sc) in
          has_hdr != 1 ? (
            let _e = lsp_ast_err(sc + 1024, -8) in let _el = buf_set_u64(sc, 96, _e) in -8 + ((_e + _el) & 0)
          ) : (
            let eff_m = lsp_ast_eff_mask(fn_text, fn_len, sc + 512) in
            lsp_ast_eff_allowed(eff_m, max_eff) != 1 ? (
              let _e = lsp_ast_err(sc + 1024, -9) in let _el = buf_set_u64(sc, 96, _e) in -9 + ((_e + _el) & 0)
            ) : (
              let sep = buf_byte(src, len - 1) == 10 ? 0 : 1 in
              let out_len = len + sep + fn_len in
              out_len > max_dst ? (
                let _e = lsp_ast_err(sc + 1024, -5) in let _el = buf_set_u64(sc, 96, _e) in -5 + ((_e + _el) & 0)
              ) : (
                let _c1 = lsp_copy_bytes(dst, src, len, cfg) in
                let _cs = sep == 1 ? buf_set_byte(dst, len, 10) : 0 in
                let _c2 = lsp_copy_bytes(dst + len + sep, fn_text, fn_len, cfg) in
                let post = lsp_brk_diag(dst, out_len, sc + 2048, sc + 4096) in
                post != 0 ? (
                  let _e = lsp_ast_err(sc + 1024, -6) in let _el = buf_set_u64(sc, 96, _e) in -6 + ((_e + _el) & 0)
                ) : (out_len + ((_c1 + _cs + _c2) & 0))
              )
            )
          )
        )
      )
    )
  );

/// --- gs_lsp 2.9: unified buf_set_u64-packed workspace/symbol (0), references (1), rename (2) ---
/// Advance one workspace/symbol, references, or rename scan step over indexed entries.
effect(mmap) fn lsp_ws_ref_step(pos:int, i:int, cfg:int) -> int =
  let mem = buf_u64(cfg, 48) in let cnt0 = buf_u64(mem, 24688) in
  let cnt = cnt0 > 64 ? 64 : (cnt0 < 0 ? 0 : cnt0) in
  let q_ptr = buf_u64(cfg, 56) in let qlen0 = buf_u64(cfg, 64) in
  let qlen = qlen0 < 0 ? 0 : qlen0 in
  let out_cnt = buf_u64(cfg, 72) in let mode = buf_u64(cfg, 80) in
  (i >= cnt || pos > 15200 || (mode == 0 && out_cnt >= 32)) ? pos : (
    let ent = mem + 77824 + i * 256 in let kind = buf_u64(ent, 0) in
    let line = buf_u64(ent, 8) in let col = buf_u64(ent, 16) in
    let nlen0 = buf_u64(ent, 24) in let nlen = nlen0 > 87 ? 87 : (nlen0 < 0 ? 0 : nlen0) in
    let plen0 = buf_u64(ent, 32) in let plen = plen0 > 127 ? 127 : (plen0 < 0 ? 0 : plen0) in
    let sc = mem + 384 in
    let match_ok = mode == 0
      ? (qlen <= 0 ? 1 : (lsp_has_sub(ent + 40, nlen, q_ptr, qlen, cfg) == 1 ? 1 : 0))
      : ((qlen > 0 && nlen == qlen && lsp_has_sub(ent + 40, nlen, q_ptr, qlen, cfg) == 1) ? 1 : 0) in
    match_ok == 0 ? pos : (
      let dst = mem + 110592 in let p0 = out_cnt > 0 ? (let _u = buf_set_byte(dst, pos, 44) in pos + 1 + (_u & 0)) : pos in
      let _oc = buf_set_u64(cfg, 72, out_cnt + 1) in
      mode == 2 ? (
        let nn_ptr = buf_u64(cfg, 88) in let nn_len = buf_u64(cfg, 96) in
        let _k0 = buf_set_u64(dst,p0,3400000450972968482) in let _cp = lsp_copy_bytes(dst + p0 + 8, ent + 128, plen, cfg) in
        let p1 = p0 + 8 + plen in let _k1 = lsp_p2(dst, p1, 7953763909337037346, 975332711) in
        let p2 = lsp_wr_range(dst, p1 + 12, line, col, col + nlen, sc) in let _k2 = lsp_p2(dst, p2, 8675433128978686508, 574235252) in
        let _cn = nn_len > 0 ? lsp_copy_bytes(dst + p2 + 12, nn_ptr, nn_len, cfg) : 0 in let p3 = p2 + 12 + nn_len in
        let _k3 = buf_set_u64(dst,p3,6126882) in
        p3 + 3 + ((_oc + _k0 + _cp + _k1 + _k2 + _cn + _k3) & 0)
      ) : (
        let p1 = mode == 0 ? (
          let pb = lsp_wr_sym_hdr(dst, (((p0) << 32) | ((nlen) & 4294967295)), ent + 40, kind, cfg, sc) in let _k2 = lsp_p2(dst, pb, 7598805550979883564, 529256312431) in
          pb + 13 + (_k2 & 0)
        ) : (
          let _k0 = buf_set_byte(dst, p0, 123) in
          p0 + 1 + (_k0 & 0)
        ) in
        let p3 = lsp_wr_loc_body(dst, (((p1) << 32) | ((plen) & 4294967295)), ent + 128, (((line) << 40) | (((col) & 1048575) << 20) | ((col + nlen) & 1048575)), cfg, sc) in
        let _ke = mode == 0 ? buf_set_u64(dst, p3, 32125) : buf_set_byte(dst, p3, 125) in
        p3 + (mode == 0 ? 2 : 1) + ((_oc + _ke) & 0)
      )
    )
  );

/// Extracts symbol text and (line, character) coordinates from a query request.
effect(mmap) fn lsp_parse_q_pos(buf:int, n:int, mem:int, cfg:int, mode:int) -> int =
  let _pq = buf_set_u64(mem + 1472, 0, (mode == 2 || mode == 4) ? 2466321564960910882 : 4189044135643410722) in
  let kq0 = lsp_find_key(buf, n, mem + 1472, 8, cfg) + (_pq & 0) in
  (kq0 < 0 || mode == 2 || mode == 4) ? kq0 : (
    let p = lsp_skip_ws(buf, kq0, n, cfg) in
    (p < n && buf_byte(buf, p) == 34) ? (p + 1) : -1
  );

/// Handles workspace/symbol and textDocument/references LSP requests.
effect(mmap, openat, read, close, write, net_tcp) fn lsp_handle_ws_or_ref(buf:int, n:int, mode:int, mem:int) -> int =
  let cfg = mem + 256 in let req_id = lsp_req_id(buf, n, cfg, mem) in
  let cnt = buf_u64(mem, 24688) in let is_pos = (mode == 1 || mode == 3) ? 1 : 0 in
  let kq = is_pos == 0 ? lsp_parse_q_pos(buf, n, mem, cfg, mode) : -1 in let qlen = (is_pos == 0 && kq >= 0) ? lsp_str_len_q(buf, n, kq, cfg) : 0 in
  let q_err = lsp_rpc_ws_q_code(mode, kq) in
  let aidx = (q_err == 0 && is_pos == 1) ? lsp_resolve_at(buf, n, cfg, mem) : -1 in let slen = (q_err == 0 && is_pos == 1) ? buf_u64(mem, 24648) : 0 in
  let items_len = q_err != 0 ? 0 : (mode == 2 || mode == 4) ? (
    qlen <= 0 ? 0 : (
      let cm = mode == 4 ? 6 : 4 in let aver = lsp_atlas_ver_get(mem, cfg) in
      let ci = lsp_cache_find(mem, cfg, cm, buf + kq, qlen, aver) in
      ci >= 0 ? (let sl = mem + 327680 + ci * 4096 in let dl = buf_u64(sl, 24) in dl + (lsp_copy_bytes(mem + 110592, sl + 128, dl, cfg) & 0)) : (
        let r = lsp_atlas_scan(mem, cfg, buf + kq, qlen, cm) in
        r + (r > 0 ? lsp_cache_put(mem, cfg, buf + kq, mem + 110592, (((cm) << 40) | (((qlen) & 1048575) << 20) | ((r) & 1048575)), aver) : 0)
      )
    )
  ) : (
    mode == 3 ? (
      slen <= 0 ? 0 : (
        let si = lsp_find_trans_sym(mem + 24584, slen, cfg, mem) in
        si >= 0 ? (
          let ent = mem + 77824 + si * 256 in
          lsp_wr_ch_item(mem + 110592, (((0) << 40) | (((buf_u64(ent, 24)) & 255) << 32) | (((buf_u64(ent, 32)) & 1023) << 22) | (((buf_u64(ent, 8)) & 65535) << 6) | ((5) & 63)), ent + 40, ent + 128, cfg, mem + 384)
        ) : lsp_atlas_scan(mem, cfg, mem + 24584, slen, 5)
      )
    ) : (
      let _c0 = buf_set_u64(cfg, 48, mem) + buf_set_u64(cfg, 56, mode == 1 ? (mem + 24584) : (buf + (kq >= 0 ? kq : 0))) +
                buf_set_u64(cfg, 64, mode == 1 ? (aidx >= 0 ? slen : 0) : qlen) + lsp_p2(cfg, 72, 0, mode) in
      let items0 = cnt > 0 ? iterate(lsp_ws_ref_step, cnt, 0, cfg) : 0 in
      items0 > 0 ? (items0 + (_c0 & 0)) : (
        mode == 0 ? lsp_atlas_scan(mem, cfg, buf + (kq >= 0 ? kq : 0), qlen, 1) : (
          slen > 0 ? (
            let aver = lsp_atlas_ver_get(mem, cfg) in let ci = lsp_cache_find(mem, cfg, 3, mem + 24584, slen, aver) in
            ci >= 0 ? (let sl = mem + 327680 + ci * 4096 in let dl = buf_u64(sl, 24) in dl + (lsp_copy_bytes(mem + 110592, sl + 128, dl, cfg) & 0)) : (
              let cl = lsp_atlas_scan(mem, cfg, mem + 24584, slen, 3) in let r = cl > 0 ? cl : lsp_atlas_scan(mem, cfg, mem + 24584, slen, 2) in
              r + (r > 0 ? lsp_cache_put(mem, cfg, mem + 24584, mem + 110592, (((3) << 40) | (((slen) & 1048575) << 20) | ((r) & 1048575)), aver) : 0)
            )
          ) : 0
        )
      ) + (_c0 & 0)
    )
  ) in
  let _r = q_err != 0 ? lsp_send_rpc_err(mem, req_id, q_err) : lsp_emit_json_resp(mem, req_id, items_len, 1) in
  (_r & 0) + 1;

/// Builds a WorkspaceEdit JSON payload for cross-file symbol rename.
effect(mmap) fn lsp_build_rename_body(mem:int, cfg:int, q_ptr:int, qlen:int, nn_ptr:int, nn_len:int) -> int =
  let cnt = buf_u64(mem, 24688) in let dst = mem + 110592 in
  let _hd = lsp_p2(dst, 0, 7306930285074129531, 2067407475) in
  let _c0 = lsp_p4(cfg, 48, mem, q_ptr, qlen, 0) + lsp_p2(cfg, 80, 2, nn_ptr) + buf_set_u64(cfg, 96, nn_len) in
  let inner = cnt > 0 ? iterate(lsp_ws_ref_step, cnt, 12, cfg) : 12 in let _tl = buf_set_u64(dst,inner,32125) in
  (inner + 2) + ((_hd + _c0 + _tl) & 0);

/// Builds a prepareRename range JSON response at the specified (line, col).
effect(mmap) fn lsp_build_prep_rename_at(mem:int, cfg:int, sym_ptr:int, slen:int, line:int, col:int) -> int =
  let dst = mem + 110592 in let sc = mem + 384 in
  let _k0 = buf_set_u64(dst,0,2478500893716259451)+buf_set_byte(dst,8,58) in let p1 = lsp_wr_range(dst, 9, line, col, col + slen, sc) in
  let _k1 = lsp_p2(dst, p1, 7522528022674547244, 2466321620661464175) in let _cs = lsp_copy_bytes(dst + p1 + 16, sym_ptr, slen, cfg) in
  let p2 = p1 + 16 + slen in let _k2 = buf_set_u64(dst,p2,32034) in
  (p2 + 2) + ((_k0 + _k1 + _cs + _k2) & 0);

/// Builds a prepareRename JSON response for indexed symbol entry si.
effect(mmap) fn lsp_build_prep_rename_body(mem:int, cfg:int, sym_ptr:int, slen:int, si:int) -> int =
  let ent = mem + 77824 + si * 256 in
  lsp_build_prep_rename_at(mem, cfg, sym_ptr, slen, buf_u64(ent, 8), buf_u64(ent, 16));

/// Compares one byte of candidate identifier text during local rename matching.
effect(mmap) fn lsp_local_rn_eq_step(ok:int, j:int, cfg:int) -> int =
  ok == 0 ? 0 : (
    let doc = buf_u64(cfg, 0) in let sym = buf_u64(cfg, 16) in
    let pos = buf_u64(cfg, 104) in
    buf_byte(doc, pos + j) == buf_byte(sym, j) ? 1 : 0
  );

/// Emits one JSON TextEdit entry for a single local rename occurrence.
effect(mmap) fn lsp_local_rn_emit_one(dst:int, p_sl_nnl:int, ln_co_ec:int, nn_ptr:int, sc:int, cfg:int) -> int =
  let p = p_sl_nnl >> 40 in let slen = (p_sl_nnl >> 20) & 1048575 in let nn_len = p_sl_nnl & 1048575 in
  let line = ln_co_ec >> 40 in let col = (ln_co_ec >> 20) & 1048575 in let ec = ln_co_ec & 1048575 in
  let _cm = ec > 0 ? buf_set_byte(dst, p, 44) : 0 in let q0 = ec > 0 ? (p + 1) : p in
  let _ro = lsp_p2(dst, q0, 2478500893716259451, 58) in let q1 = lsp_wr_range(dst, q0 + 9, line, col, col + slen, sc) in
  let _m = lsp_p2(dst, q1, 8675433128978686508, 574235252) in let _cn = lsp_copy_bytes(dst + q1 + 12, nn_ptr, nn_len, cfg) in
  let q2 = q1 + 12 + nn_len in let _t = buf_set_u64(dst, q2, 32034) in
  (q2 + 2) + ((_cm + _ro + _m + _cn + _t) & 0);

/// Scans active document byte i to emit TextEdit entries matching the target symbol.
effect(mmap) fn lsp_local_rn_step(acc:int, i:int, st:int) -> int =
  let doc = buf_u64(st, 0) in let ulen = buf_u64(st, 8) in
  let sym = buf_u64(st, 16) in let slen = buf_u64(st, 24) in
  let nn_ptr = buf_u64(st, 32) in let nn_len = buf_u64(st, 40) in
  let dst = buf_u64(st, 48) in let p = buf_u64(st, 56) in
  let line = buf_u64(st, 64) in let col = buf_u64(st, 72) in
  let ec = buf_u64(st, 80) in let sc = buf_u64(st, 88) in
  let ccfg = buf_u64(st, 96) in let b = buf_byte(doc, i) in
  let can = (slen > 0 && i + slen <= ulen && p + nn_len + 128 < 16000) ? 1 : 0 in
  let lb = (can == 1 && (i == 0 || lsp_is_ident(buf_byte(doc, i - 1)) == 0)) ? 1 : 0 in
  let rb = (lb == 1 && (i + slen == ulen || lsp_is_ident(buf_byte(doc, i + slen)) == 0)) ? 1 : 0 in
  let eq = rb == 1 ? (let _sp = buf_set_u64(st, 104, i) in iterate(lsp_local_rn_eq_step, slen, 1, st) + (_sp & 0)) : 0 in
  let np = eq == 1 ? lsp_local_rn_emit_one(dst, (((p) << 40) | (((slen) & 1048575) << 20) | ((nn_len) & 1048575)), (((line) << 40) | (((col) & 1048575) << 20) | ((ec) & 1048575)), nn_ptr, sc, ccfg) : p in let nec = eq == 1 ? (ec + 1) : ec in
  let nline = b == 10 ? (line + 1) : line in let ncol = b == 10 ? 0 : (col + 1) in
  let _u = lsp_p4(st, 56, np, nline, ncol, nec) in
  acc + (_u & 0);

/// Emits grouped TextEdit entries for all cross-file hits sharing the current URI.
effect(mmap) fn lsp_xf_emit_same_step(p:int, j:int, st:int) -> int =
  let mem = buf_u64(st, 0) in let i = buf_u64(st, 8) in
  let cnt = buf_u64(st, 16) in let dst = buf_u64(st, 24) in
  let nn_ptr = buf_u64(st, 32) in let nn_len = buf_u64(st, 40) in
  let slen = buf_u64(st, 48) in let sc = buf_u64(st, 56) in
  let cfg = buf_u64(st, 64) in let mask = buf_u64(mem, 475120) in
  let bit = 1 << j in
  (j <= i || j >= cnt || (mask & bit) != 0 || p + nn_len + 128 >= 16000) ? p : (
    let ei = mem + 475136 + i * 256 in let ej = mem + 475136 + j * 256 in
    lsp_xf_uri_eq(ei + 24, buf_u64(ei, 16), ej + 24, buf_u64(ej, 16), cfg) == 0 ? p : (
      let _sm = buf_set_u64(mem, 475120, mask | bit) in
      lsp_local_rn_emit_one(dst, (((p) << 40) | (((slen) & 1048575) << 20) | ((nn_len) & 1048575)), (((buf_u64(ej, 0)) << 40) | (((buf_u64(ej, 8)) & 1048575) << 20) | ((1) & 1048575)), nn_ptr, sc, cfg) + (_sm & 0)
    )
  );

/// Emits one per-URI changes group for cross-file rename WorkspaceEdit output.
effect(mmap) fn lsp_xf_emit_group_step(p:int, i:int, st:int) -> int =
  let mem = buf_u64(st, 0) in let cnt = buf_u64(st, 16) in
  let dst = buf_u64(st, 24) in let nn_ptr = buf_u64(st, 32) in
  let nn_len = buf_u64(st, 40) in let slen = buf_u64(st, 48) in
  let sc = buf_u64(st, 56) in let cfg = buf_u64(st, 64) in
  let mask = buf_u64(mem, 475120) in let bit = 1 << i in
  (i >= cnt || (mask & bit) != 0 || p + nn_len + 320 >= 16000) ? p : (
    let ei = mem + 475136 + i * 256 in let ul = buf_u64(ei, 16) in
    let _sm = buf_set_u64(mem, 475120, mask | bit) in let _c0 = buf_set_byte(dst, p, 44) + buf_set_byte(dst, p + 1, 34) in
    let _cu = lsp_copy_bytes(dst + p + 2, ei + 24, ul, cfg) in let p1 = p + 2 + ul in
    let _ao = buf_set_u64(dst, p1, 5978658) in let p2 = lsp_local_rn_emit_one(dst, (((p1 + 3) << 40) | (((slen) & 1048575) << 20) | ((nn_len) & 1048575)), (((buf_u64(ei, 0)) << 40) | (((buf_u64(ei, 8)) & 1048575) << 20) | ((0) & 1048575)), nn_ptr, sc, cfg) in
    let _si = buf_set_u64(st, 8, i) in let p3 = iterate(lsp_xf_emit_same_step, cnt, p2 + (_si & 0), st) in
    let _cl = buf_set_byte(dst, p3, 93) in
    (p3 + 1) + ((_sm + _c0 + _cu + _ao + _cl) & 0)
  );

/// Builds a local and cross-file WorkspaceEdit JSON response for symbol rename.
effect(mmap) fn lsp_build_local_rename_body(mem:int, cfg:int, sym_ptr:int, nn_ptr:int, sl_nnl:int, ln_co:int) -> int =
  let slen = sl_nnl >> 32 in let nn_len = sl_nnl & 4294967295 in
  let line = ln_co >> 32 in let col = ln_co & 4294967295 in
  let dst = mem + 110592 in let sc = mem + 384 in
  let doc = mem + 196608 in let ulen = buf_u64(mem, 26608) in
  let sav_u = buf_u64(mem, 471296) in let _h = lsp_p2(dst, 0, 7306930285074129531, 148096295539) in
  let _cu = sav_u > 0 ? lsp_copy_bytes(dst + 13, mem + 471040, sav_u, cfg) : buf_set_u64(dst, 13, 126886997094244) in let u_len = sav_u > 0 ? sav_u : 6 in
  let p0 = 13 + u_len in let _ao = buf_set_u64(dst, p0, 5978658) in
  let p_start = p0 + 3 in let st = mem + 471360 in
  let _s0 = lsp_p4(st, 0, doc, ulen, sym_ptr, slen) in let _s1 = lsp_p4(st, 32, nn_ptr, nn_len, dst, p_start) in
  let _s2 = lsp_p4(st, 64, line, col, 0, sc) in let _s3 = lsp_p2(st, 96, cfg, 0) in
  let _s4 = lsp_p2(st, 64, 0, 0) in let _sc = ulen > 0 ? iterate(lsp_local_rn_step, ulen, 0, st) : 0 in
  let ec = buf_u64(st, 80) in let p1 = buf_u64(st, 56) in
  let p2 = ec > 0 ? p1 : lsp_local_rn_emit_one(dst, (((p_start) << 40) | (((slen) & 1048575) << 20) | ((nn_len) & 1048575)), (((line) << 40) | (((col) & 1048575) << 20) | ((0) & 1048575)), nn_ptr, sc, cfg) in let _cb = buf_set_byte(dst, p2, 93) in
  let xcnt = buf_u64(mem, 475128) in let _cm = buf_set_u64(mem, 475120, 0) in
  let xst = mem + 471520 in let _x0 = lsp_p4(xst, 0, mem, 0, xcnt, dst) + lsp_p4(xst, 32, nn_ptr, nn_len, slen, sc) + buf_set_u64(xst, 64, cfg) in
  let p3 = xcnt > 0 ? iterate(lsp_xf_emit_group_step, xcnt, p2 + 1 + ((_cb + _cm + _x0) & 0), xst) : (p2 + 1 + ((_cb + _cm + _x0) & 0)) in
  let _t = buf_set_u64(dst, p3, 32125) in
  (p3 + 2) + ((_h + _cu + _ao + _s0 + _s1 + _s2 + _s3 + _s4 + _sc + _t) & 0);

/// Builds the JSON codeAction list response for the active diagnostic or symbol.
effect(mmap) fn lsp_build_code_action_body(mem:int) -> int =
  let dst = mem + 110592 in
  let _u0 = buf_set_u64(dst,0,2478506417178550907) + lsp_p4(dst, 0 + 8, 7308604897066361402, 2480479963308454688, 4189021028785791532, 8031153305489338914) + lsp_p2(dst, 0 + 40, 8388361638082915954, 8237210613842715237) + lsp_p2(dst, 56, 2478217237180540517, 137874715604026) in
  70 + (_u0 & 0);

// --- gs_lsp 4.9: read-only exact character column resolver for cross-file rename ---
// Buffer: mem+806912..872447 (64 KiB file scratch), mem+872448..872703 (pathz), mem+872704..872831 (state)
/// Computes the byte length of a target line inside a cross-file buffer.
effect(mmap) fn lsp_xf_line_len_step(acc:int, i:int, cfg:int) -> int =
  (acc & 1) != 0 ? acc : (
    let base = buf_u64(cfg, 0) in let lim = buf_u64(cfg, 16) in
    let pos = base + i in
    (pos >= lim || buf_byte(pos, 0) == 10) ? ((i << 1) | 1) : ((i + 1) << 1)
  );

/// Finds the exact 0-based column offset of a symbol occurrence on a target line.
effect(mmap) fn lsp_xf_col_step(found:int, col:int, st:int) -> int =
  found >= 0 ? found : (
    let lptr = buf_u64(st, 0) in let llen = buf_u64(st, 8) in
    let slen = buf_u64(st, 24) in
    (slen <= 0 || col + slen > llen) ? -1 : (
      let lb = (col == 0 || lsp_is_ident(buf_byte(lptr, col - 1)) == 0) ? 1 : 0 in
      let rb = (lb == 1 && (col + slen == llen || lsp_is_ident(buf_byte(lptr, col + slen)) == 0)) ? 1 : 0 in
      rb == 0 ? -1 : (
        let _sp = buf_set_u64(st, 104, col) in let eq = iterate(lsp_local_rn_eq_step, slen, 1, st) + (_sp & 0) in
        eq == 1 ? col : -1
      )
    )
  );

/// Locates the exact column of sym_ptr on line l0 within cross-file buffer fbuf.
effect(mmap) fn lsp_xf_find_col_in_buf(fbuf:int, flen_l0:int, sym_ptr:int, slen:int, cfg:int, st:int) -> int =
  let flen = flen_l0 >> 32 in let l0 = flen_l0 & 4294967295 in
  (flen <= 0 || slen <= 0) ? -1 : (
    let _c0 = lsp_p4(cfg, 0, fbuf, 0, flen, l0) in let loff = (iterate(lsp_line_off_step, flen + 1, 0, cfg) + (_c0 & 0)) >> 17 in
    loff >= flen ? -1 : (
      let lptr = fbuf + loff in let _c1 = lsp_p2(cfg, 0, lptr, 0) + buf_set_u64(cfg, 16, fbuf + flen) in
      let llen = (iterate(lsp_xf_line_len_step, 512, 0, cfg) + (_c1 & 0)) >> 1 in let _s0 = lsp_p4(st, 0, lptr, llen, sym_ptr, slen) in
      llen < slen ? -1 : (iterate(lsp_xf_col_step, llen, -1, st) + (_s0 & 0))
    )
  );

/// Checks whether a URI byte slice contains a forbidden NUL byte.
effect(mmap) fn lsp_xf_has_nul_step(bad:int, i:int, cfg:int) -> int =
  bad != 0 ? 1 : (buf_byte(buf_u64(cfg, 0), i) == 0 ? 1 : 0);

/// Opens a referenced file read-only to resolve the exact character column for rename.
effect(mmap, openat, read, close) fn lsp_xf_resolve_one_col(mem:int, cfg:int, ent:int, sym_ptr:int, slen:int) -> int =
  let up = ent + 24 in let ul = buf_u64(ent, 16) in
  let is_file = (ul > 7 && (buf_u64(up, 0) & 72057594037927935) == 13281251761613158) ? 1 : 0 in
  let pp = is_file == 1 ? (up + 7) : up in let pl = is_file == 1 ? (ul - 7) : ul in
  (pl <= 0 || pl > 220) ? 0 : (
    let _c0 = buf_set_u64(cfg, 0, pp) in let bad = iterate(lsp_xf_has_nul_step, pl, 0, cfg) + (_c0 & 0) in
    bad != 0 ? 0 : (
      let pz = mem + 872448 in let _cp = lsp_copy_bytes(pz, pp, pl, cfg) + buf_set_byte(pz, pl, 0) in
      let fd = sys_openat(-100, pz + (_cp & 0), 655360, 0) in
      fd < 0 ? 0 : (
        let fbuf = mem + 806912 in let n = sys_read(fd, fbuf, 65535) in
        let _cl = sys_close(fd) in
        n <= 0 ? (0 + (_cl & 0)) : (
          let col = lsp_xf_find_col_in_buf(fbuf, (((n) << 32) | ((buf_u64(ent, 0)) & 4294967295)), sym_ptr, slen, cfg, mem + 872704) in
          col >= 0 ? (let _sc = buf_set_u64(ent, 8, col) in col + ((_cl + _sc) & 0)) : (0 + (_cl & 0))
        )
      )
    )
  );

/// Resolves exact character column for cross-file rename entry i.
effect(mmap, openat, read, close) fn lsp_xf_resolve_cols_step(acc:int, i:int, st:int) -> int =
  let mem = buf_u64(st, 0) in let cnt = buf_u64(st, 8) in
  let sym_ptr = buf_u64(st, 16) in let slen = buf_u64(st, 24) in
  let cfg = buf_u64(st, 32) in
  i >= cnt ? acc : (
    let ent = mem + 475136 + i * 256 in let c = lsp_xf_resolve_one_col(mem, cfg, ent, sym_ptr, slen) in
    acc + (c > 0 ? 1 : 0)
  );

/// Resolves exact character columns across all collected cross-file rename entries.
effect(mmap, openat, read, close) fn lsp_xf_resolve_cols(mem:int, cfg:int, sym_ptr:int, slen:int) -> int =
  let cnt = buf_u64(mem, 475128) in
  (cnt <= 0 || slen <= 0) ? 0 : (
    let st = mem + 872768 in let _s = lsp_p4(st, 0, mem, cnt, sym_ptr, slen) + buf_set_u64(st, 32, cfg) in
    iterate(lsp_xf_resolve_cols_step, cnt, 0, st) + (_s & 0)
  );

/// Canonical rename-target resolver over transitive + active LRU symbol tables (0 B growth, strict bounds).
/// Returns: >= 0 transitive index, <= -2 encoded -(doc_idx + 2) for active LRU slot, -1 on miss/keyword/oob.
effect(mmap) fn lsp_resolve_rn_sym(mem:int, cfg:int, sym_ptr:int, slen:int) -> int =
  (slen <= 0 || slen > 95 || lsp_is_gs_kw(sym_ptr, slen) != 0) ? -1 : (
    let si = lsp_find_trans_sym(sym_ptr, slen, cfg, mem) in
    si >= 0 ? si : (
      let di = lsp_find_doc_sym(sym_ptr, slen, cfg, mem) in
      di >= 0 ? (0 - di - 2) : -1
    )
  );

/// Canonical codeAction gate sharing lsp_resolve_rn_sym (single source of truth).
effect(mmap) fn lsp_ca_len(mem:int, cfg:int, sym_ptr:int, slen:int) -> int =
  lsp_resolve_rn_sym(mem, cfg, sym_ptr, slen) != -1 ? lsp_build_code_action_body(mem) : 0;

/// mode: 0=rename (semantic guard), 1=codeAction, 2=prepareRename
effect(mmap, openat, read, close, write, net_tcp) fn lsp_handle_rename_or_ca(buf:int, n:int, mode:int, mem:int) -> int =
  let cfg = mem + 256 in let req_id = lsp_req_id(buf, n, cfg, mem) in
  let aidx = lsp_resolve_at(buf, n, cfg, mem) in let slen = buf_u64(mem, 24648) in
  let sym_ptr = mem + 24584 in
  mode == 2 ? (
    let ri = lsp_resolve_rn_sym(mem, cfg, sym_ptr, slen) in
    let si = ri >= 0 ? ri : -1 in
    let di = ri <= -2 ? (0 - ri - 2) : -1 in
    (si >= 0
      ? lsp_emit_json_resp(mem, req_id, lsp_build_prep_rename_body(mem, cfg, sym_ptr, slen, si), 0)
      : (di >= 0
        ? (let se = mem + 73728 + di * 128 in lsp_emit_json_resp(mem, req_id, lsp_build_prep_rename_at(mem, cfg, sym_ptr, slen, buf_u64(se, 8), buf_u64(se, 16)), 0))
        : lsp_emit_json_err(mem, req_id, 0)))
  ) : (
    mode == 1 ? (
      let body_len = (aidx >= 0 || slen > 0) ? lsp_ca_len(mem, cfg, sym_ptr, slen) : 0 in
      lsp_emit_json_resp(mem, req_id, body_len, 1)
    ) : (
      let p_nn = mem + 1680 in let _kn = lsp_p2(p_nn, 0, 7308604759930662434, 2243106) in
      let kn_pos = lsp_find_key(buf, n, p_nn, 11, cfg) in let nn_len = kn_pos >= 0 ? lsp_str_len_q(buf, n, kn_pos, cfg) : 0 in
      let nn_ptr = kn_pos >= 0 ? (buf + kn_pos) : mem in let v0 = lsp_validate_rename(mem, cfg, sym_ptr, slen, nn_ptr, nn_len) in
      let v = (v0 == 0 && nn_len > 0 && lsp_ipc_query_atlas(mem, cfg, nn_ptr, nn_len, 0) > 0) ? 3 : v0 in
      let ri = v == 0 ? lsp_resolve_rn_sym(mem, cfg, sym_ptr, slen) : -1 in
      let si = ri >= 0 ? ri : -1 in let di = ri <= -2 ? (0 - ri - 2) : -1 in
      (v != 0 ? lsp_emit_json_err(mem, req_id, v) :
        (si >= 0
          ? lsp_emit_json_resp(mem, req_id, lsp_build_rename_body(mem, cfg, sym_ptr, slen, nn_ptr, nn_len), 0)
          : (di >= 0
            ? (let _xz = lsp_p2(mem, 475120, 0, 0) in
               let _xq = lsp_ipc_query_atlas(mem, cfg, sym_ptr, slen, 8) + (_xz & 0) in let _xc = lsp_xf_resolve_cols(mem, cfg, sym_ptr, slen) + (_xq & 0) in
               let se = mem + 73728 + di * 128 in
               lsp_emit_json_resp(mem, req_id, lsp_build_local_rename_body(mem, cfg, sym_ptr, nn_ptr, (((slen) << 32) | ((nn_len) & 4294967295)), (((buf_u64(se, 8)) << 32) | ((buf_u64(se, 16)) & 4294967295))) + (_xc & 0), 0))
            : lsp_emit_json_err(mem, req_id, 0)))) + (_kn & 0)
    )
  );

// --- gs_lsp 5.2: documentHighlight & foldingRange over cached active LRU doc (mem+921600 stack, mem+922112 st) ---
/// Scans active document byte i to emit documentHighlight ranges matching sym_ptr.
effect(mmap) fn lsp_dh_step(acc:int, i:int, st:int) -> int =
  let doc = buf_u64(st, 0) in
  let ulen = buf_u64(st, 8) in
  let sym = buf_u64(st, 16) in
  let slen = buf_u64(st, 24) in
  let dst = buf_u64(st, 48) in
  let p = buf_u64(st, 56) in
  let line = buf_u64(st, 64) in
  let col = buf_u64(st, 72) in
  let ec = buf_u64(st, 80) in
  let sc = buf_u64(st, 88) in
  let b = buf_byte(doc, i) in
  let can = (slen > 0 && ec < 64 && i + slen <= ulen && p < 15200) ? 1 : 0 in
  let lb = (can == 1 && (i == 0 || lsp_is_ident(buf_byte(doc, i - 1)) == 0)) ? 1 : 0 in
  let rb = (lb == 1 && (i + slen == ulen || lsp_is_ident(buf_byte(doc, i + slen)) == 0)) ? 1 : 0 in
  let eq = rb == 1 ? (let _sp = buf_set_u64(st, 104, i) in iterate(lsp_local_rn_eq_step, slen, 1, st) + (_sp & 0)) : 0 in
  let np = eq == 1 ? (
    let _cm = ec > 0 ? buf_set_byte(dst, p, 44) : 0 in
    let q0 = ec > 0 ? (p + 1) : p in
    let _ro = lsp_p2(dst, q0, 2478500893716259451, 58) in
    let q1 = lsp_wr_range(dst, q0 + 9, line, col, col + slen, sc) in
    let _kd = lsp_p2(dst, q1, 4189021028785791532, 32049) in
    (q1 + 10) + ((_cm + _ro + _kd) & 0)
  ) : p in
  let nec = eq == 1 ? (ec + 1) : ec in
  let nl = b == 10 ? (line + 1) : line in
  let nc = b == 10 ? 0 : (col + 1) in
  let _u = lsp_p4(st, 56, np, nl, nc, nec) in
  acc + (_u & 0);

/// Builds the JSON documentHighlight array for all occurrences of sym_ptr.
effect(mmap) fn lsp_build_doc_highlight(mem:int, cfg:int, sym_ptr:int, slen:int) -> int =
  let dst = mem + 110592 in
  let dlen = buf_u64(mem, 26608) in
  (slen <= 0 || dlen <= 0) ? (let _e = buf_set_u64(dst, 0, 23899) in 2 + (_e & 0)) : (
    let st = mem + 922112 in
    let _o = buf_set_byte(dst, 0, 91) in
    let _s0 = lsp_p4(st, 0, mem + 196608, dlen, sym_ptr, slen) + lsp_p4(st, 48, dst, 1, 0, 0) + lsp_p4(st, 80, 0, mem + 384, cfg, 0) in
    let _r = iterate(lsp_dh_step, dlen, 0, st) + ((_o + _s0) & 0) in
    let p = buf_u64(st, 56) in
    let _c = buf_set_byte(dst, p, 93) in
    (p + 1) + ((_r + _c) & 0)
  );

/// Handles textDocument/documentHighlight requests over the cached active document.
effect(mmap, openat, read, close, write) fn lsp_handle_doc_highlight(buf:int, n:int, mem:int) -> int =
  let cfg = mem + 256 in
  let req_id = lsp_req_id(buf, n, cfg, mem) in
  let _ra = lsp_resolve_at(buf, n, cfg, mem) in
  let blen = lsp_build_doc_highlight(mem, cfg, mem + 24584, buf_u64(mem, 24648)) + (_ra & 0) in
  (lsp_emit_json_resp(mem, req_id, blen, 0) & 0) + 1;

/// Scans active document byte i to detect brace-delimited foldingRange spans.
effect(mmap) fn lsp_fr_step(acc:int, i:int, st:int) -> int =
  let doc = buf_u64(st, 0) in
  let stk = buf_u64(st, 8) in
  let dst = buf_u64(st, 16) in
  let p = buf_u64(st, 24) in
  let line = buf_u64(st, 32) in
  let depth = buf_u64(st, 40) in
  let ec = buf_u64(st, 48) in
  let sc = buf_u64(st, 56) in
  let b = buf_byte(doc, i) in
  let is_op = b == 123 ? 1 : 0 in
  let is_cl = b == 125 ? 1 : 0 in
  let _ps = (is_op == 1 && depth < 64) ? buf_set_u64(stk, depth * 8, line) : 0 in
  let nd0 = is_op == 1 ? (depth + 1) : (is_cl == 1 && depth > 0 ? (depth - 1) : depth) in
  let pop_ok = (is_cl == 1 && depth > 0 && depth <= 64 && ec < 64 && p < 15200) ? 1 : 0 in
  let sln = pop_ok == 1 ? buf_u64(stk, (depth - 1) * 8) : 0 in
  let emit = (pop_ok == 1 && line > sln) ? 1 : 0 in
  let np = emit == 1 ? (
    let _cm = ec > 0 ? buf_set_byte(dst, p, 44) : 0 in
    let q0 = ec > 0 ? (p + 1) : p in
    let _ob = buf_set_byte(dst, q0, 123) in
    let _sl = lsp_p2(dst, q0 + 1, 7587567506822558498, 975332718) in
    let q1 = lsp_wr_dec(dst, q0 + 13, sln, sc) + ((_cm + _ob + _sl) & 0) in
    let _el = lsp_p2(dst, q1, 7955974210959254060, 3809893) in
    let q2 = lsp_wr_dec(dst, q1 + 11, line, sc) + (_el & 0) in
    let _cb = buf_set_byte(dst, q2, 125) in
    (q2 + 1) + (_cb & 0)
  ) : p in
  let nec = emit == 1 ? (ec + 1) : ec in
  let nl = b == 10 ? (line + 1) : line in
  let _u = lsp_p4(st, 24, np, nl, nd0, nec) in
  acc + ((_ps + _u) & 0);

/// Builds the JSON foldingRange array for the cached active document.
effect(mmap) fn lsp_build_folding_range(mem:int, cfg:int) -> int =
  let dst = mem + 110592 in
  let dlen = buf_u64(mem, 26608) in
  dlen <= 0 ? (let _e = buf_set_u64(dst, 0, 23899) in 2 + (_e & 0)) : (
    let st = mem + 922112 in
    let _o = buf_set_byte(dst, 0, 91) in
    let _s0 = lsp_p4(st, 0, mem + 196608, mem + 921600, dst, 1) + lsp_p4(st, 32, 0, 0, 0, mem + 384) in
    let _r = iterate(lsp_fr_step, dlen, 0, st) + ((_o + _s0 + (cfg & 0)) & 0) in
    let p = buf_u64(st, 24) in
    let _c = buf_set_byte(dst, p, 93) in
    (p + 1) + ((_r + _c) & 0)
  );

/// Handles textDocument/foldingRange requests over the cached active document.
effect(mmap, write) fn lsp_handle_folding_range(buf:int, n:int, mem:int) -> int =
  let cfg = mem + 256 in
  let req_id = lsp_req_id(buf, n, cfg, mem) in
  let blen = lsp_build_folding_range(mem, cfg) in
  (lsp_emit_json_resp(mem, req_id, blen, 0) & 0) + 1;


// --- gs_lsp 5.3: selectionRange over cached active LRU doc (reuses mem+921600..922239, 0 extra mem) ---
/// Writes a JSON LSP range object spanning (l0, c0) to (l1, c1) into dst.
effect(mmap) fn lsp_wr_range2(dst:int, p:int, l0_c0:int, l1_c1:int, sc:int) -> int =
  let l0 = l0_c0 >> 32 in let c0 = l0_c0 & 4294967295 in
  let l1 = l1_c1 >> 32 in let c1 = l1_c1 & 4294967295 in
  let _a = lsp_p2(dst, p, 2482735057479082619, 2478508569002146618) + buf_set_byte(dst, p + 16, 58) in
  let p1 = lsp_wr_dec(dst, p + 17, l0, sc) + (_a & 0) in
  let _b = lsp_p2(dst, p1, 7161130645184520748, 249686025588) in
  let p2 = lsp_wr_dec(dst, p1 + 13, c0, sc) + (_b & 0) in
  let _c = lsp_p2(dst, p2, 4189021028713901181, 4189022128297484923) in
  let p3 = lsp_wr_dec(dst, p2 + 16, l1, sc) + (_c & 0) in
  let _d = lsp_p2(dst, p3, 7161130645184520748, 249686025588) in
  let p4 = lsp_wr_dec(dst, p3 + 13, c1, sc) + (_d & 0) in
  let _e = buf_set_byte(dst, p4, 125) + buf_set_byte(dst, p4 + 1, 125) in
  (p4 + 2) + (_e & 0);

/// Scans active document braces to record enclosing scopes for selectionRange.
effect(mmap) fn lsp_sr_scan_step(acc:int, i:int, st:int) -> int =
  let doc = buf_u64(st, 0) in
  let stk = buf_u64(st, 8) in
  let enc = buf_u64(st, 16) in
  let rl = buf_u64(st, 24) in
  let rc = buf_u64(st, 32) in
  let line = buf_u64(st, 40) in
  let col = buf_u64(st, 48) in
  let depth = buf_u64(st, 56) in
  let ec = buf_u64(st, 64) in
  let found = buf_u64(st, 72) in
  let toff = buf_u64(st, 80) in
  let b = buf_byte(doc, i) in
  let hit = (found == 0 && ((line == rl && col >= rc) || line > rl)) ? 1 : 0 in
  let nf = hit == 1 ? 1 : found in
  let ntoff = hit == 1 ? i : toff in
  let is_op = b == 123 ? 1 : 0 in
  let is_cl = b == 125 ? 1 : 0 in
  let _ps = (is_op == 1 && depth < 32) ? buf_set_u64(stk, depth * 8, (i * 1048576) + ((line * 4096) + (col & 4095))) : 0 in
  let nd = is_op == 1 ? (depth + 1) : (is_cl == 1 && depth > 0 ? (depth - 1) : depth) in
  let pop_ok = (is_cl == 1 && depth > 0 && depth <= 32 && ec < 16 && nf == 1) ? 1 : 0 in
  let pk = pop_ok == 1 ? buf_u64(stk, (depth - 1) * 8) : 0 in
  let ooff = pop_ok == 1 ? (pk / 1048576) : 0 in
  let oencl = (pop_ok == 1 && ooff < ntoff && ntoff <= i) ? 1 : 0 in
  let olc = pk & 1048575 in
  let _pe = oencl == 1 ? lsp_p2(enc, ec * 16, olc, (line * 4096) + ((col + 1) & 4095)) : 0 in
  let nec = oencl == 1 ? (ec + 1) : ec in
  let nl = b == 10 ? (line + 1) : line in
  let nc = b == 10 ? 0 : (col + 1) in
  let _u = lsp_p4(st, 40, nl, nc, nd, nec) + lsp_p2(st, 72, nf, ntoff) in
  acc + ((_ps + _pe + _u) & 0);

/// Steps backward from the cursor to find the left word boundary.
effect(mmap) fn lsp_sr_wb_l(acc:int, k:int, st:int) -> int =
  let doc = buf_u64(st, 0) in
  let pos = buf_u64(st, 88) in
  let done = buf_u64(st, 96) in
  let can = (done == 0 && pos > 0 && lsp_is_ident(buf_byte(doc, pos - 1)) == 1) ? 1 : 0 in
  let _u = can == 1 ? buf_set_u64(st, 88, pos - 1) : buf_set_u64(st, 96, 1) in
  acc + ((_u + (k & 0)) & 0);

/// Steps forward from the cursor to find the right word boundary.
effect(mmap) fn lsp_sr_wb_r(acc:int, k:int, st:int) -> int =
  let doc = buf_u64(st, 0) in
  let dlen = buf_u64(st, 104) in
  let pos = buf_u64(st, 88) in
  let done = buf_u64(st, 96) in
  let can = (done == 0 && pos < dlen && lsp_is_ident(buf_byte(doc, pos)) == 1) ? 1 : 0 in
  let _u = can == 1 ? buf_set_u64(st, 88, pos + 1) : buf_set_u64(st, 96, 1) in
  acc + ((_u + (k & 0)) & 0);

/// Emits one nested enclosing scope parent object for selectionRange output.
effect(mmap) fn lsp_sr_emit_enc(acc:int, k:int, st:int) -> int =
  let enc = buf_u64(st, 16) in
  let dst = buf_u64(st, 88) in
  let p = buf_u64(st, 96) in
  let ec = buf_u64(st, 64) in
  let sc = buf_u64(st, 104) in
  (k >= ec || p > 14500) ? acc : (
    let olc = buf_u64(enc, k * 16) in
    let clc = buf_u64(enc, k * 16 + 8) in
    let _pk = lsp_p2(dst, p, 8389754697773228588, 8075810) in
    let _rk = buf_set_u64(dst, p + 11, 4189022098315899426) in
    let p2 = lsp_wr_range2(dst, p + 19, (((olc / 4096) << 32) | ((olc & 4095) & 4294967295)), (((clc / 4096) << 32) | ((clc & 4095) & 4294967295)), sc) + ((_pk + _rk) & 0) in
    let _u = buf_set_u64(st, 96, p2) + buf_set_u64(st, 112, buf_u64(st, 112) + 1) in
    acc + (_u & 0)
  );

/// Appends closing braces for nested selectionRange parent objects.
effect(mmap) fn lsp_sr_close_br(acc:int, k:int, st:int) -> int =
  let dst = buf_u64(st, 88) in
  let p = buf_u64(st, 96) in
  let _b = buf_set_byte(dst, p, 125) in
  let _u = buf_set_u64(st, 96, p + 1) in
  acc + ((_b + _u + (k & 0)) & 0);

/// Builds the nested JSON selectionRange chain enclosing (rl, rc).
effect(mmap) fn lsp_build_selection_range(mem:int, cfg:int, rl:int, rc:int) -> int =
  let dst = mem + 110592 in
  let dlen = buf_u64(mem, 26608) in
  (dlen <= 0 || dlen > 65536) ? (let _e = buf_set_u64(dst, 0, 23899) in 2 + (_e & 0)) : (
    let st = mem + 922112 in
    let doc = mem + 196608 in
    let stk = mem + 921600 in
    let enc = mem + 921856 in
    let sc = mem + 384 in
    let _s0 = lsp_p4(st, 0, doc, stk, enc, rl) + lsp_p4(st, 32, rc, 0, 0, 0) + lsp_p4(st, 64, 0, 0, dlen, 0) in
    let _sc = iterate(lsp_sr_scan_step, dlen, 0, st) + ((_s0 + (cfg & 0)) & 0) in
    let ec = buf_u64(st, 64) in
    let last_l = buf_u64(st, 40) in
    let last_c = buf_u64(st, 48) in
    let found = buf_u64(st, 72) in
    let toff = found == 1 ? buf_u64(st, 80) : dlen in
    let _wl0 = lsp_p2(st, 88, toff, 0) in
    let _wl = iterate(lsp_sr_wb_l, 64, 0, st) + (_wl0 & 0) in
    let ws = buf_u64(st, 88) in
    let _wr0 = lsp_p4(st, 88, toff, 0, dlen, 0) in
    let _wr = iterate(lsp_sr_wb_r, 64, 0, st) + (_wr0 & 0) in
    let we = buf_u64(st, 88) in
    let wc0 = rc >= (toff - ws) ? (rc - (toff - ws)) : 0 in
    let wc1 = rc + (we - toff) in
    let _hd = lsp_p2(dst, 0, 7306930285237664603, 14882) in
    let p1 = lsp_wr_range2(dst, 10, (((rl) << 32) | ((wc0) & 4294967295)), (((rl) << 32) | ((wc1 > wc0 ? wc1 : (wc0 + 1)) & 4294967295)), sc) + ((_sc + _wl + _wr + _hd) & 0) in
    let _e0 = lsp_p4(st, 88, dst, p1, sc, 0) in
    let _ee = iterate(lsp_sr_emit_enc, ec, 0, st) + (_e0 & 0) in
    let p2 = buf_u64(st, 96) in
    let npar = buf_u64(st, 112) in
    let _dp = lsp_p2(dst, p2, 8389754697773228588, 8075810) + buf_set_u64(dst, p2 + 11, 4189022098315899426) in
    let p3 = lsp_wr_range2(dst, p2 + 19, (((0) << 32) | ((0) & 4294967295)), (((last_l) << 32) | ((last_c) & 4294967295)), sc) + ((_ee + _dp) & 0) in
    let _c0 = buf_set_u64(st, 96, p3) in
    let _cl = iterate(lsp_sr_close_br, npar + 2, 0, st) + (_c0 & 0) in
    let p4 = buf_u64(st, 96) in
    let _ar = buf_set_byte(dst, p4, 93) in
    (p4 + 1) + ((_cl + _ar) & 0)
  );

/// Handles textDocument/selectionRange requests at the cursor position.
effect(mmap, write) fn lsp_handle_selection_range(buf:int, n:int, mem:int) -> int =
  let cfg = mem + 256 in
  let req_id = lsp_req_id(buf, n, cfg, mem) in
    let p_ln = mem + 1440 in let p_ch = mem + 1456 in
  let _k0 = buf_set_u64(p_ln, 0, 16363367688662050) in let _k1 = lsp_p2(p_ch, 0, 8386654074982392610, 975336037) in
  let kl = lsp_find_key(buf, n, p_ln, 7, cfg) + (_k0 & 0) in let kc = lsp_find_key(buf, n, p_ch, 12, cfg) + (_k1 & 0) in
  let rl = lsp_parse_u_after(buf, n, kl, 0, cfg) in let rc = lsp_parse_u_after(buf, n, kc, 0, cfg) in
  let blen = lsp_build_selection_range(mem, cfg, rl >= 0 ? rl : 0, rc >= 0 ? rc : 0) in
  (lsp_emit_json_resp(mem, req_id, blen, 0) & 0) + 1;

// --- gs_lsp 5.8: textDocument/formatting over cached active LRU doc (mem+925696 raw 64 KiB, mem+991232 esc 56 KiB, 0 B extra mmap) ---
/// Formats one byte of the active document into the normalized output buffer.
effect(mmap) fn lsp_fmt_doc_step(acc:int, i:int, st:int) -> int =
  let doc = buf_u64(st, 0) in
  let out = buf_u64(st, 8) in
  let op = buf_u64(st, 16) in
  let trim_p = buf_u64(st, 24) in
  let prev_cr = buf_u64(st, 32) in
  let el = buf_u64(st, 40) in
  let ec = buf_u64(st, 48) in
  let b = buf_byte(doc, i) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let skip_lf = (is_lf == 1 && prev_cr == 1) ? 1 : 0 in
  let is_nl = (is_cr == 1 || (is_lf == 1 && skip_lf == 0)) ? 1 : 0 in
  let is_ws = (b == 32 || b == 9) ? 1 : 0 in
  let _w = skip_lf == 1 ? 0 : (
    is_nl == 1 ? (trim_p < 65520 ? buf_set_byte(out, trim_p, 10) : 0) :
    (op < 65520 ? buf_set_byte(out, op, b) : 0)
  ) in
  let nop = skip_lf == 1 ? op : (
    is_nl == 1 ? (trim_p < 65520 ? (trim_p + 1) : trim_p) :
    (op < 65520 ? (op + 1) : op)
  ) in
  let ntrim = skip_lf == 1 ? trim_p : (
    is_nl == 1 ? nop : (is_ws == 1 ? trim_p : nop)
  ) in
  let nel = is_nl == 1 ? (el + 1) : el in
  let nec = is_nl == 1 ? 0 : (skip_lf == 1 ? ec : (ec + 1)) in
  let _u = lsp_p4(st, 16, nop, ntrim, is_cr, nel) + buf_set_u64(st, 48, nec) in
  acc + ((_w + _u) & 0);

/// Checks whether formatted output byte i differs from the original document.
effect(mmap) fn lsp_fmt_same_step(diff:int, i:int, st:int) -> int =
  diff != 0 ? diff : (buf_byte(buf_u64(st, 0), i) == buf_byte(buf_u64(st, 8), i) ? 0 : 1);

/// Produces a canonically formatted copy of doc in the formatting scratch buffer.
effect(mmap) fn lsp_fmt_doc(doc:int, dlen:int, mem:int) -> int =
  let out = mem + 925696 in
  let st = mem + 922112 in
  (dlen <= 0 || dlen > 65536) ? (let _z = lsp_p4(st, 16, 0, 0, 0, 0) + buf_set_u64(st, 48, 0) + buf_set_u64(st, 56, 0) in 0 + (_z & 0)) : (
    let _s0 = lsp_p4(st, 0, doc, out, 0, 0) + lsp_p4(st, 32, 0, 0, 0, 0) in
    let _r = iterate(lsp_fmt_doc_step, dlen, 0, st) + (_s0 & 0) in
    let tp = buf_u64(st, 24) in
    let add_eof = (tp > 0 && buf_byte(out, tp - 1) != 10 && tp < 65520) ? 1 : 0 in
    let _ae = add_eof == 1 ? buf_set_byte(out, tp, 10) : 0 in
    let flen = tp + add_eof in
    let diff = flen != dlen ? 1 : iterate(lsp_fmt_same_step, dlen, 0, st) in
    let _u = buf_set_u64(st, 16, flen) + buf_set_u64(st, 56, diff) in
    flen + ((_r + _ae + _u) & 0)
  );

/// Escapes one formatted document byte for JSON TextEdit newText serialization.
effect(mmap) fn lsp_fmt_esc_step(acc:int, i:int, st:int) -> int =
  let out = buf_u64(st, 8) in
  let esc = buf_u64(st, 64) in
  let ep = buf_u64(st, 72) in
  let ov = buf_u64(st, 80) in
  (ov != 0 || ep >= 57336) ? (let _o = buf_set_u64(st, 80, 1) in acc + (_o & 0)) : (
    let b = buf_byte(out, i) in
    let _w = (b == 92 || b == 34) ? (buf_set_byte(esc, ep, 92) + buf_set_byte(esc, ep + 1, b)) :
             (b == 10 ? (buf_set_byte(esc, ep, 92) + buf_set_byte(esc, ep + 1, 110)) :
             (b == 13 ? (buf_set_byte(esc, ep, 92) + buf_set_byte(esc, ep + 1, 114)) :
             (b == 9 ? (buf_set_byte(esc, ep, 92) + buf_set_byte(esc, ep + 1, 116)) :
             buf_set_byte(esc, ep, b)))) in
    let nep = (b == 92 || b == 34 || b == 10 || b == 13 || b == 9) ? (ep + 2) : (ep + 1) in
    let _u = buf_set_u64(st, 72, nep) in
    acc + ((_w + _u) & 0)
  );

/// Handles textDocument/formatting requests returning a full-document TextEdit.
effect(mmap, write) fn lsp_handle_formatting(buf:int, n:int, mem:int) -> int =
  let cfg = mem + 256 in
  let req_id = lsp_req_id(buf, n, cfg, mem) in
  let dlen = buf_u64(mem, 26608) in
  let flen = lsp_fmt_doc(mem + 196608, dlen, mem) in
  let st = mem + 922112 in
  let diff = buf_u64(st, 56) in
  (dlen <= 0 || dlen > 65536 || flen <= 0 || flen >= 65520 || diff == 0) ? (
    let _e = buf_set_u64(mem + 110592, 0, 23899) in
    (lsp_emit_json_resp(mem, req_id, 2, 0) & 0) + 1 + (_e & 0)
  ) : (
    let esc = mem + 991232 in
    let _e0 = buf_set_u64(st, 64, esc) + buf_set_u64(st, 72, 0) + buf_set_u64(st, 80, 0) in
    let _er = iterate(lsp_fmt_esc_step, flen, 0, st) + (_e0 & 0) in
    let elen = buf_u64(st, 72) in
    let ov = buf_u64(st, 80) in
    ov != 0 ? (
      let _e = buf_set_u64(mem + 110592, 0, 23899) in
      (lsp_emit_json_resp(mem, req_id, 2, 0) & 0) + 1 + ((_er + _e) & 0)
    ) : (
      let dst = mem + 110592 in
      let sc = mem + 384 in
      let _h0 = lsp_p2(dst, 0, 7306930285237664603, 14882) in
      let p1 = lsp_wr_range2(dst, 10, (((0) << 32) | ((0) & 4294967295)), (((buf_u64(st, 40)) << 32) | ((buf_u64(st, 48)) & 4294967295)), sc) + (_h0 & 0) in
      let _nt = lsp_p2(dst, p1, 8675433128978686508, 574235252) in
      let plen = p1 + 12 + (_nt & 0) in
      let id_len = lsp_dec_len(req_id, sc) in
      let blen = 36 + id_len + plen + elen in
      let _rh = lsp_send_rpc_hdr(mem, req_id, blen) in
      let _b1 = sys_write(1, ",\"result\":", 10) in
      let _b2 = sys_write(1, dst, plen) in
      let _b3 = sys_write(1, esc, elen) in
      let _b4 = sys_write(1, "\"}]}", 4) in
      ((_er + _rh + _b1 + _b2 + _b3 + _b4) & 0) + 1
    )
  );

/// --- gs_lsp 2.4: build-graph cache lookup + negative guards ---
/// Return 1 if nesting depth d is within the safe limit (<= 8), else 0.
effect(pure) fn lsp_depth_guard(d:int) -> int = d > 8 ? 0 : 1;

/// Returns 1 if Content-Length exceeds available buffered bytes, else 0.
effect(mmap) fn lsp_check_trunc_cl(cl:int, avail:int) -> int = (cl <= 0 || cl > avail) ? -1 : cl;

/// Opens an imported module file read-only with O_NOFOLLOW.
effect(mmap, openat, close) fn lsp_open_imp_safe(path:int) -> int =
  let fd = sys_openat(-100, path, 655360, 0) in
  fd < 0 ? -28 : (sys_close(fd) * 0);

/// Entry point dispatching --diag, --self, --self-e2e, or stdio LSP server mode.
effect(mmap, openat, read, close, write, net_tcp, proc, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(1048576) in let argc = cli_argc() in
  let is_st = argc == 2 ? lsp_arg_eq(cli_argv_ptr(1), 112615744548141, 0) : 0 in
  let is_e2e = argc == 2 ? lsp_arg_eq(cli_argv_ptr(1), 7290595987527249197, 50) : 0 in
  let is_dg = argc == 2 ? lsp_arg_eq(cli_argv_ptr(1), 113668077661485, 0) : 0 in
  is_dg == 1 ? (
    let inb = mem + 4096 in let n = iterate(lsp_read_all_step, 128, 0, inb) in
    let ok = n > 0 ? lsp_emit_diag_from_lower_json(inb, n, mem) : 0 in
    sys_exit(ok == 1 ? 0 : 1)
  ) : is_e2e == 1 ? (
    let ok = lsp_run_self_e2e(mem) in
    sys_exit(ok == 1 ? 0 : 1)
  ) : is_st == 1 ? (
    let tb = mem in let u0 = lsp_p2(tb, 0, 7954887940464933235, 40) in
    let d1 = lsp_diagnose(tb, 9) in let u1 = buf_set_byte(tb, 0, 123) in
    let d2 = lsp_diagnose(tb, 1) in let ok = d1 == 2 && d2 == 1 ? 1 : 0 in
    let w = ok == 1 ? sys_write(1, "GS_LSP_SELFTEST_PASS\n", 21) : 0 in
    sys_exit(ok == 1 && w == 21 ? 0 : ((u0 + u1) & 0) + 1)
  ) : argc > 1 ? (
    sys_exit(2)
  ) : (
    let pi = mem + 128 in let ps = mem + 160 in
    let cfg = mem + 256 in let sc = mem + 384 in
    let lcfg = mem + 512 in let ui = lsp_p2(pi, 0, 7596553777019711081, 25978) in
    let us = buf_set_u64(ps,0,7959953343641905267) in let _sp = lsp_p4(mem + 127648, 0, 1, 0, 0, 0) in
    let _sg = sys_rt_sigaction(13, mem + 127648 + (_sp & 0), 0, 8) in
    let ul = lsp_p4(lcfg, 0, mem + 131072, mem + 2048, mem + 2560, pi) + lsp_p4(lcfg, 32, ps, cfg, sc, mem) + lsp_p2(lcfg, 64, 0, 0) + buf_set_u64(lcfg, 80, 0) + buf_set_u64(mem, 127688, -1) + lsp_p4(mem, 458752, 0, 0, 0, 0) + buf_set_u64(mem, 458784, 0) + (_sg & 0) in
    let r = iterate(lsp_stdio_step, 512, 0, lcfg) in let ifd = buf_u64(mem, 127688) in
    let _ic = ifd >= 0 ? sys_close(ifd) : 0 in
    sys_exit((r + ui + us + ul + _ic) & 0)
  );
