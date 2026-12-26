// Pure-GS zero-libc HTTP probe parser/validator core for native-http-probe-zero-libc/.
// Covers IPv4 parsing, URL parsing (http://, numeric/localhost, port 1..65535, path/query),
// RFC 7230 header validation (tchar + strict CRLF/CTL rejection), HTTP/1.1 chunked decoder,
// status-line code parsing, and --selftest.
// Full socket C probe gs_http_probe.c retired (Contour 3/4, C: 7 -> 6); zero live callers.

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let _c4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let _c5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let _c6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let _c7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) != 999999999 ? 0 : 0;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off + 0)
  | (buf_byte(b, off + 1) << 8)
  | (buf_byte(b, off + 2) << 16)
  | (buf_byte(b, off + 3) << 24)
  | (buf_byte(b, off + 4) << 32)
  | (buf_byte(b, off + 5) << 40)
  | (buf_byte(b, off + 6) << 48)
  | (buf_byte(b, off + 7) << 56);

fn gs_lower(c:int) -> int = (c >= 65 && c <= 90) ? c + 32 : c;
fn gs_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn gs_hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? c - 48 :
  (c >= 97 && c <= 102) ? c - 87 :
  (c >= 65 && c <= 70) ? c - 55 : -1;

fn gs_is_tchar(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 :
  (c == 33 || c == 35 || c == 36 || c == 37 || c == 38 || c == 39
   || c == 42 || c == 43 || c == 45 || c == 46 || c == 94 || c == 95
   || c == 96 || c == 124 || c == 126) ? 1 : 0;

// Scratch slots:
//  0..63: copy_argv / loop control
// 64..127: parse_ipv4 state
// 128..255: parse_url state
// 256..319: validate_header state
// 320..383: decode_chunked state
// 400: output buffer cursor
// 1024..2047: argv[2] scratch (1024B)
// 4096..8191: decoded output scratch (4096B)
// 12288..12799: text output buffer

effect(mmap)
fn out_reset(b:int) -> int = wr64(b, 400, 12288);

effect(mmap)
fn ob(b:int, c:int) -> int =
  let p = rd64(b, 400) in
  let _s = buf_set_byte(b, p, c) in
  let _n = wr64(b, 400, p + 1) in
  (_s + _n) != 999999999 ? 0 : 0;

effect(mmap, write)
fn out_flush(b:int) -> int =
  let len = rd64(b, 400) - 12288 in
  let _w = sys_write(1, b + 12288, len) in
  _w != 999999999 ? 0 : 0;

effect(mmap, write)
fn wr_u32_step(b:int, _k:int) -> int =
  let v = rd64(b, 48) in
  let started = rd64(b, 56) in
  v == 0 ? b : (
    let d = v % 10 in
    let _s = buf_set_byte(b, 12700 + started, 48 + d) in
    let _n = wr64(b, 48, v / 10) + wr64(b, 56, started + 1) in
    (_s + _n) != 999999999 ? b : b
  );

effect(mmap, write)
fn wr_u32_rev_step(b:int, _k:int) -> int =
  let n = rd64(b, 56) in
  n <= 0 ? b : (
    let _o = ob(b, buf_byte(b, 12700 + n - 1)) in
    let _d = wr64(b, 56, n - 1) in
    (_o + _d) != 999999999 ? b : b
  );

effect(mmap, write)
fn print_int_ln(b:int, v:int) -> int =
  let _p = out_reset(b) in
  let _neg = v < 0 ? ob(b, 45) : 0 in
  let av = v < 0 ? (0 - v) : v in
  let _w = av == 0 ? ob(b, 48) : (
    let _z = wr64(b, 48, av) + wr64(b, 56, 0) in
    let b1 = _z != 999999999 ? iterate(wr_u32_step, 16, b) : b in
    let b2 = iterate(wr_u32_rev_step, 16, b1) in
    (b2 & 0)
  ) in
  let _nl = ob(b, 10) in
  (_p + _neg + _w + _nl) != 999999999 ? out_flush(b) : 0;

effect(mmap)
fn argv_len_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let l = rd64(b, 8) in
    cli_argv_byte(rd64(b, 16), l) == 0
      ? (wr64(b, 0, 1) != 999999999 ? b : b)
      : (wr64(b, 8, l + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn argv_len(b:int, idx:int) -> int =
  let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, idx) in
  let _b = _z != 999999999 ? iterate(argv_len_step, 512, b) : b in
  rd64(_b, 8);

effect(mmap)
fn copy_argv_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    let mx = rd64(b, 24) in
    i >= mx ? (
      let _e = buf_set_byte(b, rd64(b, 48) + i, 0) in
      let _d = wr64(b, 0, 1) in
      (_e + _d) != 999999999 ? b : b
    ) : (
      let ch = cli_argv_byte(rd64(b, 40), i) in
      ch == 0 ? (
        let _e = buf_set_byte(b, rd64(b, 48) + i, 0) in
        let _d = wr64(b, 0, 1) in
        (_e + _d) != 999999999 ? b : b
      ) : (
        let _c = buf_set_byte(b, rd64(b, 48) + i, ch) in
        let _n = wr64(b, 8, i + 1) in
        (_c + _n) != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn copy_argv(b:int, argi:int, dst:int, maxlen:int) -> int =
  let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 24, maxlen) + wr64(b, 40, argi) + wr64(b, 48, dst) in
  let _b = _z != 999999999 ? iterate(copy_argv_step, maxlen + 1, b) : b in
  rd64(_b, 8);

// --- 1. parse_ipv4(b, off, len) -> 1 valid, 0 invalid (stores octets in 96..99) ---
// 64: base, 72: pos, 80: len, 88: octet_idx, 96: cur_val, 104: digits, 112: fail
effect(mmap)
fn ipv4_step(b:int, _k:int) -> int =
  (rd64(b, 112) != 0 || rd64(b, 72) >= rd64(b, 80)) ? b : (
    let pos = rd64(b, 72) in
    let c = buf_byte(b, rd64(b, 64) + pos) in
    gs_is_digit(c) == 1 ? (
      let nv = rd64(b, 96) * 10 + (c - 48) in
      let nd = rd64(b, 104) + 1 in
      (nv > 255 || nd > 3) ? (let _e = wr64(b, 112, 1) in (_e != 999999999 ? b : b)) : (
        let _u = wr64(b, 96, nv) + wr64(b, 104, nd) + wr64(b, 72, pos + 1) in
        (_u != 999999999 ? b : b)
      )
    ) : c == 46 ? (
      let d = rd64(b, 104) in
      let oi = rd64(b, 88) in
      (d == 0 || oi >= 3) ? (let _e = wr64(b, 112, 1) in (_e != 999999999 ? b : b)) : (
        let _u = wr64(b, 88, oi + 1) + wr64(b, 96, 0) + wr64(b, 104, 0) + wr64(b, 72, pos + 1) in
        (_u != 999999999 ? b : b)
      )
    ) : (let _e = wr64(b, 112, 1) in (_e != 999999999 ? b : b))
  );

effect(mmap)
fn parse_ipv4(b:int, off:int, len:int) -> int =
  (len < 7 || len > 15) ? 0 : (
    let _z = wr64(b, 64, off) + wr64(b, 72, 0) + wr64(b, 80, len)
           + wr64(b, 88, 0) + wr64(b, 96, 0) + wr64(b, 104, 0) + wr64(b, 112, 0) in
    let bo = _z != 999999999 ? iterate(ipv4_step, len, b) : b in
    (rd64(bo, 112) == 0 && rd64(bo, 88) == 3 && rd64(bo, 104) > 0 && rd64(bo, 72) == len) ? 1 : 0
  );

// --- 2. gs_validate_header(b, off, len) -> 1 valid RFC 7230, 0 invalid ---
// 256: base, 264: pos, 272: len, 280: state(0=name,1=val), 288: name_len, 296: fail
effect(mmap)
fn hdr_step(b:int, _k:int) -> int =
  (rd64(b, 296) != 0 || rd64(b, 264) >= rd64(b, 272)) ? b : (
    let pos = rd64(b, 264) in
    let c = buf_byte(b, rd64(b, 256) + pos) in
    rd64(b, 280) == 0 ? (
      c == 58 ? (
        rd64(b, 288) == 0 ? (let _e = wr64(b, 296, 1) in (_e != 999999999 ? b : b)) : (
          let _u = wr64(b, 280, 1) + wr64(b, 264, pos + 1) in
          (_u != 999999999 ? b : b)
        )
      ) : gs_is_tchar(c) == 1 ? (
        let _u = wr64(b, 288, rd64(b, 288) + 1) + wr64(b, 264, pos + 1) in
        (_u != 999999999 ? b : b)
      ) : (let _e = wr64(b, 296, 1) in (_e != 999999999 ? b : b))
    ) : (
      (c == 13 || c == 10 || c == 127 || (c != 9 && c < 32)) ? (let _e = wr64(b, 296, 1) in (_e != 999999999 ? b : b)) : (
        let _u = wr64(b, 264, pos + 1) in
        (_u != 999999999 ? b : b)
      )
    )
  );

effect(mmap)
fn gs_validate_header(b:int, off:int, len:int) -> int =
  len <= 0 ? 0 : (
    let _z = wr64(b, 256, off) + wr64(b, 264, 0) + wr64(b, 272, len)
           + wr64(b, 280, 0) + wr64(b, 288, 0) + wr64(b, 296, 0) in
    let bo = _z != 999999999 ? iterate(hdr_step, len, b) : b in
    (rd64(bo, 296) == 0 && rd64(bo, 280) == 1 && rd64(bo, 288) > 0) ? 1 : 0
  );

// --- 3. parse_url(b, off, len) -> port (1..65535) if valid http:// numeric/localhost URL, else 0 ---
effect(mmap)
fn is_localhost_span(b:int, off:int, len:int) -> int =
  len == 9
  && gs_lower(buf_byte(b, off + 0)) == 108
  && gs_lower(buf_byte(b, off + 1)) == 111
  && gs_lower(buf_byte(b, off + 2)) == 99
  && gs_lower(buf_byte(b, off + 3)) == 97
  && gs_lower(buf_byte(b, off + 4)) == 108
  && gs_lower(buf_byte(b, off + 5)) == 104
  && gs_lower(buf_byte(b, off + 6)) == 111
  && gs_lower(buf_byte(b, off + 7)) == 115
  && gs_lower(buf_byte(b, off + 8)) == 116 ? 1 : 0;

effect(mmap)
fn scan_host_end_step(b:int, _k:int) -> int =
  let p = rd64(b, 136) in
  let lim = rd64(b, 144) in
  (rd64(b, 152) != 0 || p >= lim) ? b : (
    let c = buf_byte(b, p) in
    (c == 58 || c == 47 || c == 63) ? (let _e = wr64(b, 152, 1) in (_e != 999999999 ? b : b)) : (let _e = wr64(b, 136, p + 1) in (_e != 999999999 ? b : b))
  );

effect(mmap)
fn scan_port_step(b:int, _k:int) -> int =
  let p = rd64(b, 136) in
  let lim = rd64(b, 144) in
  (rd64(b, 152) != 0 || rd64(b, 168) != 0 || p >= lim) ? b : (
    let c = buf_byte(b, p) in
    gs_is_digit(c) == 1 ? (
      let pv = rd64(b, 160) * 10 + (c - 48) in
      let dg = rd64(b, 176) + 1 in
      (pv > 65535 || dg > 5) ? (let _e = wr64(b, 168, 1) in (_e != 999999999 ? b : b)) : (
        let _u = wr64(b, 160, pv) + wr64(b, 176, dg) + wr64(b, 136, p + 1) in
        (_u != 999999999 ? b : b)
      )
    ) : (let _e = wr64(b, 152, 1) in (_e != 999999999 ? b : b))
  );

effect(mmap)
fn parse_url_port(b:int, off:int, len:int) -> int =
  (len < 8
   || gs_lower(buf_byte(b, off + 0)) != 104
   || gs_lower(buf_byte(b, off + 1)) != 116
   || gs_lower(buf_byte(b, off + 2)) != 116
   || gs_lower(buf_byte(b, off + 3)) != 112
   || buf_byte(b, off + 4) != 58
   || buf_byte(b, off + 5) != 47
   || buf_byte(b, off + 6) != 47) ? 0 : (
    let hstart = off + 7 in
    let lim = off + len in
    let _z = wr64(b, 136, hstart) + wr64(b, 144, lim) + wr64(b, 152, 0) in
    let bh = _z != 999999999 ? iterate(scan_host_end_step, len, b) : b in
    let hend = rd64(bh, 136) in
    let hlen = hend - hstart in
    (hlen == 0 || (parse_ipv4(bh, hstart, hlen) == 0 && is_localhost_span(bh, hstart, hlen) == 0)) ? 0 : (
      hend >= lim ? 80 : (
        let sep = buf_byte(bh, hend) in
        (sep == 47 || sep == 63) ? 80 :
        sep != 58 ? 0 : (
          let _pz = wr64(bh, 136, hend + 1) + wr64(bh, 144, lim) + wr64(bh, 152, 0)
                  + wr64(bh, 160, 0) + wr64(bh, 168, 0) + wr64(bh, 176, 0) in
          let bp = _pz != 999999999 ? iterate(scan_port_step, 8, bh) : bh in
          let pend = rd64(bp, 136) in
          let pv = rd64(bp, 160) in
          let dg = rd64(bp, 176) in
          let bad = rd64(bp, 168) in
          (bad != 0 || dg == 0 || pv == 0 || pv > 65535) ? 0 :
          (pend >= lim || buf_byte(bp, pend) == 47 || buf_byte(bp, pend) == 63) ? pv : 0
        )
      )
    )
  );

// --- 4. parse_http_status(b, off, len) -> status code (100..599) or 0 ---
effect(mmap)
fn parse_http_status(b:int, off:int, len:int) -> int =
  (len < 12
   || buf_byte(b, off + 0) != 72 || buf_byte(b, off + 1) != 84
   || buf_byte(b, off + 2) != 84 || buf_byte(b, off + 3) != 80
   || buf_byte(b, off + 4) != 47 || buf_byte(b, off + 5) != 49
   || buf_byte(b, off + 6) != 46
   || (buf_byte(b, off + 7) != 48 && buf_byte(b, off + 7) != 49)
   || buf_byte(b, off + 8) != 32) ? 0 : (
    let d0 = buf_byte(b, off + 9) in
    let d1 = buf_byte(b, off + 10) in
    let d2 = buf_byte(b, off + 11) in
    (gs_is_digit(d0) == 1 && gs_is_digit(d1) == 1 && gs_is_digit(d2) == 1) ?
      ((d0 - 48) * 100 + (d1 - 48) * 10 + (d2 - 48)) : 0
  );

// --- 5. decode_chunked_len(b, off, len) -> decoded bytes (>=0) or -1 invalid ---
// 320: base, 328: pos, 336: lim, 344: out, 352: done, 360: err, 368: size, 376: digits, 384: phase(0=hex,1=skipln,2=copy,3=cr,4=lf)
effect(mmap)
fn chunk_step(b:int, _k:int) -> int =
  (rd64(b, 352) != 0 || rd64(b, 360) != 0) ? b : (
    let pos = rd64(b, 328) in
    let lim = rd64(b, 336) in
    let ph = rd64(b, 384) in
    ph == 0 ? (
      pos >= lim ? (let _e = wr64(b, 360, 1) in (_e != 999999999 ? b : b)) : (
        let c = buf_byte(b, rd64(b, 320) + pos) in
        let hv = gs_hex_val(c) in
        hv >= 0 ? (
          let sz = rd64(b, 368) in
          sz > 268435455 ? (let _e = wr64(b, 360, 1) in (_e != 999999999 ? b : b)) : (
            let _u = wr64(b, 368, (sz << 4) | hv) + wr64(b, 376, rd64(b, 376) + 1) + wr64(b, 328, pos + 1) in
            (_u != 999999999 ? b : b)
          )
        ) : rd64(b, 376) == 0 ? (let _e = wr64(b, 360, 1) in (_e != 999999999 ? b : b)) : (let _e = wr64(b, 384, 1) in (_e != 999999999 ? b : b))
      )
    ) : ph == 1 ? (
      pos >= lim ? (let _e = wr64(b, 360, 1) in (_e != 999999999 ? b : b)) : (
        let c = buf_byte(b, rd64(b, 320) + pos) in
        let _p = wr64(b, 328, pos + 1) in
        c == 10 ? (
          rd64(b, 368) == 0 ? (let _e = wr64(b, 352, 1) in ((_p + _e) != 999999999 ? b : b)) : (
            _p != 999999999 ? (let _e = wr64(b, 384, 2) in (_e != 999999999 ? b : b)) : b
          )
        ) : (_p != 999999999 ? b : b)
      )
    ) : ph == 2 ? (
      let sz = rd64(b, 368) in
      sz == 0 ? (let _e = wr64(b, 384, 3) in (_e != 999999999 ? b : b)) :
      pos >= lim ? (let _e = wr64(b, 360, 1) in (_e != 999999999 ? b : b)) : (
        let out = rd64(b, 344) in
        let _cp = out < 4096 ? buf_set_byte(b, 4096 + out, buf_byte(b, rd64(b, 320) + pos)) : 0 in
        let _u = wr64(b, 344, out + 1) + wr64(b, 328, pos + 1) + wr64(b, 368, sz - 1) in
        (_cp + _u) != 999999999 ? b : b
      )
    ) : ph == 3 ? (
      pos >= lim ? (let _e = wr64(b, 360, 1) in (_e != 999999999 ? b : b)) : (
        let c = buf_byte(b, rd64(b, 320) + pos) in
        c == 13 ? (let _u = wr64(b, 328, pos + 1) + wr64(b, 384, 4) in (_u != 999999999 ? b : b)) :
        c == 10 ? (let _u = wr64(b, 328, pos + 1) + wr64(b, 368, 0) + wr64(b, 376, 0) + wr64(b, 384, 0) in (_u != 999999999 ? b : b)) :
        (let _e = wr64(b, 360, 1) in (_e != 999999999 ? b : b))
      )
    ) : (
      pos >= lim ? (let _e = wr64(b, 360, 1) in (_e != 999999999 ? b : b)) : (
        buf_byte(b, rd64(b, 320) + pos) != 10 ? (let _e = wr64(b, 360, 1) in (_e != 999999999 ? b : b)) : (
          let _u = wr64(b, 328, pos + 1) + wr64(b, 368, 0) + wr64(b, 376, 0) + wr64(b, 384, 0) in
          (_u != 999999999 ? b : b)
        )
      )
    )
  );

effect(mmap)
fn decode_chunked_len(b:int, off:int, len:int) -> int =
  let _z = wr64(b, 320, off) + wr64(b, 328, 0) + wr64(b, 336, len) + wr64(b, 344, 0)
         + wr64(b, 352, 0) + wr64(b, 360, 0) + wr64(b, 368, 0) + wr64(b, 376, 0) + wr64(b, 384, 0) in
  let bo = _z != 999999999 ? iterate(chunk_step, len * 3 + 16, b) : b in
  (rd64(bo, 360) == 0 && rd64(bo, 352) == 1) ? rd64(bo, 344) : -1;

// --- CLI handlers ---
effect(mmap, write)
fn wr_usage(b:int) -> int =
  // "USAGE\n"
  let _p = out_reset(b) + ob(b, 85) + ob(b, 83) + ob(b, 65) + ob(b, 71) + ob(b, 69) + ob(b, 10) in
  _p != 999999999 ? out_flush(b) : 2;

effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  // Test 1: valid IPv4 "127.0.0.1"
  let _s0 = buf_set_byte(b, 1024, 49) + buf_set_byte(b, 1025, 50) + buf_set_byte(b, 1026, 55)
          + buf_set_byte(b, 1027, 46) + buf_set_byte(b, 1028, 48) + buf_set_byte(b, 1029, 46)
          + buf_set_byte(b, 1030, 48) + buf_set_byte(b, 1031, 46) + buf_set_byte(b, 1032, 49) in
  let t1 = _s0 != 999999999 ? parse_ipv4(b, 1024, 9) : 0 in
  // Test 2: invalid IPv4 "999.0.0.1"
  let _s1 = buf_set_byte(b, 1024, 57) + buf_set_byte(b, 1025, 57) + buf_set_byte(b, 1026, 57) in
  let t2 = _s1 != 999999999 ? parse_ipv4(b, 1024, 9) : 1 in
  // Test 3: valid header "X-Ok: yes"
  let _s2 = buf_set_byte(b, 1024, 88) + buf_set_byte(b, 1025, 45) + buf_set_byte(b, 1026, 79)
          + buf_set_byte(b, 1027, 107) + buf_set_byte(b, 1028, 58) + buf_set_byte(b, 1029, 32)
          + buf_set_byte(b, 1030, 121) + buf_set_byte(b, 1031, 101) + buf_set_byte(b, 1032, 115) in
  let t3 = _s2 != 999999999 ? gs_validate_header(b, 1024, 9) : 0 in
  // Test 4: CRLF injection header "X-Ok: y\nes"
  let _s3 = buf_set_byte(b, 1030, 10) in
  let t4 = _s3 != 999999999 ? gs_validate_header(b, 1024, 9) : 1 in
  // Test 5: HTTP status "HTTP/1.1 200 OK"
  let _s4 = buf_set_byte(b, 1024, 72) + buf_set_byte(b, 1025, 84) + buf_set_byte(b, 1026, 84)
          + buf_set_byte(b, 1027, 80) + buf_set_byte(b, 1028, 47) + buf_set_byte(b, 1029, 49)
          + buf_set_byte(b, 1030, 46) + buf_set_byte(b, 1031, 49) + buf_set_byte(b, 1032, 32)
          + buf_set_byte(b, 1033, 50) + buf_set_byte(b, 1034, 48) + buf_set_byte(b, 1035, 48) in
  let t5 = _s4 != 999999999 ? parse_http_status(b, 1024, 12) : 0 in
  // Test 6: chunked "5\r\nhello\r\n0\r\n\r\n" -> 5
  let _s5 = buf_set_byte(b, 1024, 53) + buf_set_byte(b, 1025, 13) + buf_set_byte(b, 1026, 10)
          + buf_set_byte(b, 1027, 104) + buf_set_byte(b, 1028, 101) + buf_set_byte(b, 1029, 108)
          + buf_set_byte(b, 1030, 108) + buf_set_byte(b, 1031, 111) + buf_set_byte(b, 1032, 13)
          + buf_set_byte(b, 1033, 10) + buf_set_byte(b, 1034, 48) + buf_set_byte(b, 1035, 13)
          + buf_set_byte(b, 1036, 10) + buf_set_byte(b, 1037, 13) + buf_set_byte(b, 1038, 10) in
  let t6 = _s5 != 999999999 ? decode_chunked_len(b, 1024, 15) : -1 in
  let ok = (t1 == 1 && t2 == 0 && t3 == 1 && t4 == 0 && t5 == 200 && t6 == 5) ? 1 : 0 in
  let _p = print_int_ln(b, ok == 1 ? 6 : 0) in
  _p != 999999999 ? (ok == 1 ? 0 : 1) : 1;

effect(mmap, write)
fn cmd_parse_ipv4(b:int) -> int =
  let n = copy_argv(b, 2, 1024, 511) in
  let r = parse_ipv4(b, 1024, n) in
  let _p = print_int_ln(b, r) in
  _p != 999999999 ? (r == 1 ? 0 : 1) : 1;

effect(mmap, write)
fn cmd_validate_hdr(b:int) -> int =
  let n = copy_argv(b, 2, 1024, 511) in
  let r = gs_validate_header(b, 1024, n) in
  let _p = print_int_ln(b, r) in
  _p != 999999999 ? (r == 1 ? 0 : 1) : 1;

effect(mmap, write)
fn cmd_parse_url(b:int) -> int =
  let n = copy_argv(b, 2, 1024, 511) in
  let r = parse_url_port(b, 1024, n) in
  let _p = print_int_ln(b, r) in
  _p != 999999999 ? (r > 0 ? 0 : 1) : 1;

effect(mmap, write)
fn cmd_parse_status(b:int) -> int =
  let n = copy_argv(b, 2, 1024, 511) in
  let r = parse_http_status(b, 1024, n) in
  let _p = print_int_ln(b, r) in
  _p != 999999999 ? (r >= 100 && r <= 599 ? 0 : 1) : 1;

effect(mmap, write)
fn cmd_decode_chunked(b:int) -> int =
  let n = copy_argv(b, 2, 1024, 511) in
  let r = decode_chunked_len(b, 1024, n) in
  let _p = print_int_ln(b, r) in
  _p != 999999999 ? (r >= 0 ? 0 : 1) : 1;

effect(mmap, write)
fn dispatch(b:int, argc:int) -> int =
  argc < 2 ? (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2) : (
    let r0 = ((argv_len(b, 1) == 10 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 102 && cli_argv_byte(1, 6) == 116 && cli_argv_byte(1, 7) == 101 && cli_argv_byte(1, 8) == 115 && cli_argv_byte(1, 9) == 116) && argc == 2) ? cmd_selftest(b) : -1 in
    let r1 = r0 >= 0 ? r0 : (((argv_len(b, 1) == 12 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 112 && cli_argv_byte(1, 3) == 97 && cli_argv_byte(1, 4) == 114 && cli_argv_byte(1, 5) == 115 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 45 && cli_argv_byte(1, 8) == 105 && cli_argv_byte(1, 9) == 112 && cli_argv_byte(1, 10) == 118 && cli_argv_byte(1, 11) == 52) && argc == 3) ? cmd_parse_ipv4(b) : -1) in
    let r2 = r1 >= 0 ? r1 : (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 118 && cli_argv_byte(1, 3) == 97 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 100 && cli_argv_byte(1, 7) == 97 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 101 && cli_argv_byte(1, 10) == 45 && cli_argv_byte(1, 11) == 104 && cli_argv_byte(1, 12) == 100 && cli_argv_byte(1, 13) == 114) && argc == 3) ? cmd_validate_hdr(b) : -1) in
    let r3 = r2 >= 0 ? r2 : (((argv_len(b, 1) == 11 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 112 && cli_argv_byte(1, 3) == 97 && cli_argv_byte(1, 4) == 114 && cli_argv_byte(1, 5) == 115 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 45 && cli_argv_byte(1, 8) == 117 && cli_argv_byte(1, 9) == 114 && cli_argv_byte(1, 10) == 108) && argc == 3) ? cmd_parse_url(b) : -1) in
    let r4 = r3 >= 0 ? r3 : (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 112 && cli_argv_byte(1, 3) == 97 && cli_argv_byte(1, 4) == 114 && cli_argv_byte(1, 5) == 115 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 45 && cli_argv_byte(1, 8) == 115 && cli_argv_byte(1, 9) == 116 && cli_argv_byte(1, 10) == 97 && cli_argv_byte(1, 11) == 116 && cli_argv_byte(1, 12) == 117 && cli_argv_byte(1, 13) == 115) && argc == 3) ? cmd_parse_status(b) : -1) in
    let r5 = r4 >= 0 ? r4 : (((argv_len(b, 1) == 16 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 100 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 99 && cli_argv_byte(1, 5) == 111 && cli_argv_byte(1, 6) == 100 && cli_argv_byte(1, 7) == 101 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 99 && cli_argv_byte(1, 10) == 104 && cli_argv_byte(1, 11) == 117 && cli_argv_byte(1, 12) == 110 && cli_argv_byte(1, 13) == 107 && cli_argv_byte(1, 14) == 101 && cli_argv_byte(1, 15) == 100) && argc == 3) ? cmd_decode_chunked(b) : -1) in
    r5 >= 0 ? r5 : (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2)
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  dispatch(b, cli_argc() + argc_dummy - argc_dummy);
