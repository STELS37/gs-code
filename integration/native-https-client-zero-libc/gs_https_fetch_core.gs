// Pure-GS zero-libc Base64 strict decoder, ifname/header RFC 7230 validators, and HTTP/1.1 GET ext builder core.
// Mirrors the pure wire/parser/validator logic of gs_https_fetch.c.
// Note: live TCP/UDP/signal modes require sys_getsockname & sys_rt_sigaction (absent from gs_driver_p3.c); C binary retained.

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

effect(mmap)
fn argv_len_step(b:int, _k:int) -> int =
  let done = rd64(b, 16) in
  done != 0 ? b : (
    let i = rd64(b, 8) in
    let c = cli_argv_byte(rd64(b, 0), i) in
    c == 0 ? (let _d = wr64(b, 16, 1) in _d != 999999999 ? b : b) : (
      let _n = wr64(b, 8, i + 1) in _n != 999999999 ? b : b
    )
  );

effect(mmap)
fn argv_len(b:int, idx:int) -> int =
  let _z = wr64(b, 0, idx) + wr64(b, 8, 0) + wr64(b, 16, 0) in
  let bm = _z != 999999999 ? iterate(argv_len_step, 512, b) : b in
  rd64(bm, 8);

effect(mmap)
fn copy_argv_step(b:int, _k:int) -> int =
  let done = rd64(b, 24) in
  done != 0 ? b : (
    let i = rd64(b, 16) in
    let cap = rd64(b, 32) in
    let dst = rd64(b, 8) in
    let c = cli_argv_byte(rd64(b, 0), i) in
    (c == 0 || i >= cap) ? (
      let _e = buf_set_byte(b, dst + i, 0) in
      let _d = wr64(b, 24, 1) in
      (_e + _d) != 999999999 ? b : b
    ) : (
      let _w = buf_set_byte(b, dst + i, c) in
      let _n = wr64(b, 16, i + 1) in
      (_w + _n) != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int, cap:int) -> int =
  let _z = wr64(b, 0, idx) + wr64(b, 8, dst) + wr64(b, 32, cap) + wr64(b, 16, 0) + wr64(b, 24, 0) in
  let bm = _z != 999999999 ? iterate(copy_argv_step, cap + 1, b) : b in
  rd64(bm, 16);

effect(mmap)
fn mem_copy_step(b:int, _k:int) -> int =
  let i = rd64(b, 24) in
  let n = rd64(b, 16) in
  i >= n ? b : (
    let _w = buf_set_byte(b, rd64(b, 8) + i, buf_byte(b, rd64(b, 0) + i)) in
    let _n = wr64(b, 24, i + 1) in
    (_w + _n) != 999999999 ? b : b
  );

effect(mmap)
fn mem_copy(b:int, src:int, dst:int, n:int) -> int =
  let _z = wr64(b, 0, src) + wr64(b, 8, dst) + wr64(b, 16, n) + wr64(b, 24, 0) in
  let bm = _z != 999999999 ? iterate(mem_copy_step, n, b) : b in
  rd64(bm, 24);

fn hex_char(v:int) -> int =
  v < 10 ? (48 + v) : (87 + v);

effect(mmap, write)
fn wr_nl(b:int, fd:int) -> int =
  let _c = buf_set_byte(b, 250, 10) in
  _c != 999999999 ? sys_write(fd, b + 250, 1) : 0;

effect(mmap, write)
fn wr_err_nl(b:int, fd:int) -> int =
  let _c = buf_set_byte(b, 250, 69) + buf_set_byte(b, 251, 82) + buf_set_byte(b, 252, 82) + buf_set_byte(b, 253, 10) in
  _c != 999999999 ? sys_write(fd, b + 250, 4) : 0;

effect(mmap)
fn hex_enc_step(b:int, _k:int) -> int =
  let i = rd64(b, 24) in
  let n = rd64(b, 16) in
  i >= n ? b : (
    let v = buf_byte(b, rd64(b, 0) + i) in
    let dst = rd64(b, 8) in
    let _w0 = buf_set_byte(b, dst + (i * 2), hex_char((v >> 4) & 15)) in
    let _w1 = buf_set_byte(b, dst + (i * 2) + 1, hex_char(v & 15)) in
    let _u = wr64(b, 24, i + 1) in
    (_w0 + _w1 + _u) != 999999999 ? b : b
  );

effect(mmap)
fn hex_enc(b:int, src:int, dst:int, n:int) -> int =
  let _z = wr64(b, 0, src) + wr64(b, 8, dst) + wr64(b, 16, n) + wr64(b, 24, 0) in
  let bm = _z != 999999999 ? iterate(hex_enc_step, n, b) : b in
  rd64(bm, 24) * 2;

effect(mmap, write)
fn print_bit(b:int, fd:int, bit:int) -> int =
  let _c = buf_set_byte(b, 250, bit != 0 ? 49 : 48) + buf_set_byte(b, 251, 10) in
  _c != 999999999 ? sys_write(fd, b + 250, 2) : 0;

// --- b64_val / b64_decode_strict (RFC 4648 strict) ---
fn b64_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) : (
  (c >= 97 && c <= 122) ? (c - 97 + 26) : (
  (c >= 48 && c <= 57) ? (c - 48 + 52) : (
  c == 43 ? 62 : (c == 47 ? 63 : -1))));

// Slots: 64(src), 72(slen), 80(i), 88(dst), 96(cap), 104(olen), 112(acc), 120(bits), 128(pad), 136(err)
effect(mmap)
fn b64_dec_step(b:int, _k:int) -> int =
  let err = rd64(b, 136) in
  err != 0 ? b : (
    let i = rd64(b, 80) in
    let slen = rd64(b, 72) in
    i >= slen ? b : (
      let c = buf_byte(b, rd64(b, 64) + i) in
      (c == 32 || c == 9 || c == 13 || c == 10) ? (
        let _u = wr64(b, 80, i + 1) in _u != 999999999 ? b : b
      ) : (
        c == 61 ? (
          let pad = rd64(b, 128) + 1 in
          pad > 2 ? (let _f = wr64(b, 136, 1) in _f != 999999999 ? b : b) : (
            let _u = wr64(b, 128, pad) + wr64(b, 80, i + 1) in _u != 999999999 ? b : b
          )
        ) : (
          let pad = rd64(b, 128) in
          pad > 0 ? (let _f = wr64(b, 136, 1) in _f != 999999999 ? b : b) : (
            let v = b64_val(c) in
            v < 0 ? (let _f = wr64(b, 136, 1) in _f != 999999999 ? b : b) : (
              let acc = (rd64(b, 112) << 6) | v in
              let bits = rd64(b, 120) + 6 in
              bits >= 8 ? (
                let nbits = bits - 8 in
                let olen = rd64(b, 104) in
                olen >= rd64(b, 96) ? (let _f = wr64(b, 136, 1) in _f != 999999999 ? b : b) : (
                  let _w = buf_set_byte(b, rd64(b, 88) + olen, (acc >> nbits) & 255) in
                  let _u = wr64(b, 112, acc) + wr64(b, 120, nbits) + wr64(b, 104, olen + 1) + wr64(b, 80, i + 1) in
                  (_w + _u) != 999999999 ? b : b
                )
              ) : (
                let _u = wr64(b, 112, acc) + wr64(b, 120, bits) + wr64(b, 80, i + 1) in
                _u != 999999999 ? b : b
              )
            )
          )
        )
      )
    )
  );

// Returns decoded length >= 0 on success, -1 on error.
effect(mmap)
fn b64_decode_strict(b:int, src:int, slen:int, dst:int, cap:int) -> int =
  let _z = wr64(b, 64, src) + wr64(b, 72, slen) + wr64(b, 80, 0) + wr64(b, 88, dst)
         + wr64(b, 96, cap) + wr64(b, 104, 0) + wr64(b, 112, 0) + wr64(b, 120, 0)
         + wr64(b, 128, 0) + wr64(b, 136, 0) in
  let bm = _z != 999999999 ? iterate(b64_dec_step, slen, b) : b in
  let err = rd64(bm, 136) in
  let pad = rd64(bm, 128) in
  let bits = rd64(bm, 120) in
  let bad = ((err != 0) || (pad == 1 && bits != 2) || (pad == 2 && bits != 4) || (pad == 0 && bits != 0)) ? 1 : 0 in
  bad != 0 ? -1 : rd64(bm, 104);

// --- validate_ifname (1..15 chars [A-Za-z0-9_.-]) ---
fn is_ifname_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 46 || c == 45) ? 1 : 0;

effect(mmap)
fn ifname_step(b:int, _k:int) -> int =
  let st = rd64(b, 16) in
  st != 0 ? b : (
    let i = rd64(b, 8) in
    let c = buf_byte(b, rd64(b, 0) + i) in
    c == 0 ? (let _f = wr64(b, 16, i >= 1 ? 1 : 2) in _f != 999999999 ? b : b) : (
      let ok = is_ifname_char(c) in
      (ok == 0 || i >= 15) ? (let _f = wr64(b, 16, 2) in _f != 999999999 ? b : b) : (
        let _u = wr64(b, 8, i + 1) in _u != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn validate_ifname(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 : (
    let _z = wr64(b, 0, off) + wr64(b, 8, 0) + wr64(b, 16, 0) in
    let bm = _z != 999999999 ? iterate(ifname_step, 32, b) : b in
    rd64(bm, 16) == 1 ? 1 : 0
  );

// --- validate_custom_header (RFC 7230 token: value, len < 256) ---
fn is_hdr_sep(c:int) -> int =
  (c == 40 || c == 41 || c == 60 || c == 62 || c == 64 || c == 44 || c == 59 || c == 92 || c == 34 || c == 47 || c == 91 || c == 93 || c == 63 || c == 61 || c == 123 || c == 125) ? 1 : 0;

effect(mmap)
fn hdr_step(b:int, _k:int) -> int =
  let st = rd64(b, 24) in
  st != 0 ? b : (
    let i = rd64(b, 8) in
    let c = buf_byte(b, rd64(b, 0) + i) in
    let found = rd64(b, 16) in
    c == 0 ? (let _f = wr64(b, 24, found == 1 ? 1 : 2) in _f != 999999999 ? b : b) : (
      (i >= 256 || c == 13 || c == 10) ? (let _f = wr64(b, 24, 2) in _f != 999999999 ? b : b) : (
        found == 0 ? (
          c == 58 ? (
            i == 0 ? (let _f = wr64(b, 24, 2) in _f != 999999999 ? b : b) : (
              let _u = wr64(b, 16, 1) + wr64(b, 8, i + 1) in _u != 999999999 ? b : b
            )
          ) : (
            (c <= 32 || c >= 127 || is_hdr_sep(c) != 0) ? (let _f = wr64(b, 24, 2) in _f != 999999999 ? b : b) : (
              let _u = wr64(b, 8, i + 1) in _u != 999999999 ? b : b
            )
          )
        ) : (
          ((c < 32 && c != 9) || c == 127) ? (let _f = wr64(b, 24, 2) in _f != 999999999 ? b : b) : (
            let _u = wr64(b, 8, i + 1) in _u != 999999999 ? b : b
          )
        )
      )
    )
  );

effect(mmap)
fn validate_custom_header(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 : (
    let _z = wr64(b, 0, off) + wr64(b, 8, 0) + wr64(b, 16, 0) + wr64(b, 24, 0) in
    let bm = _z != 999999999 ? iterate(hdr_step, 260, b) : b in
    rd64(bm, 24) == 1 ? 1 : 0
  );

// --- build_http_get_ext ---
effect(mmap)
fn build_http_get_ext(b:int, out:int, host_off:int, host_len:int, path_off:int, path_len:int, hdr_off:int, hdr_len:int) -> int =
  let _p0 = buf_set_byte(b, out, 71) + buf_set_byte(b, out + 1, 69) + buf_set_byte(b, out + 2, 84) + buf_set_byte(b, out + 3, 32) in
  let _p1 = _p0 != 999999999 ? mem_copy(b, path_off, out + 4, path_len) : 0 in
  let o1 = out + 4 + path_len in
  // " HTTP/1.1\r\nHost: " (17)
  let _p2 = _p1 >= 0 ? (
    buf_set_byte(b, o1, 32) + buf_set_byte(b, o1 + 1, 72) + buf_set_byte(b, o1 + 2, 84) + buf_set_byte(b, o1 + 3, 84)
    + buf_set_byte(b, o1 + 4, 80) + buf_set_byte(b, o1 + 5, 47) + buf_set_byte(b, o1 + 6, 49) + buf_set_byte(b, o1 + 7, 46)
    + buf_set_byte(b, o1 + 8, 49) + buf_set_byte(b, o1 + 9, 13) + buf_set_byte(b, o1 + 10, 10) + buf_set_byte(b, o1 + 11, 72)
    + buf_set_byte(b, o1 + 12, 111) + buf_set_byte(b, o1 + 13, 115) + buf_set_byte(b, o1 + 14, 116) + buf_set_byte(b, o1 + 15, 58)
    + buf_set_byte(b, o1 + 16, 32)
  ) : 0 in
  let _p3 = _p2 != 999999999 ? mem_copy(b, host_off, o1 + 17, host_len) : 0 in
  let o2 = o1 + 17 + host_len in
  // "\r\nUser-Agent: gs-https-fetch/1.0\r\nAccept: */*\r\n" (47)
  let _p4 = _p3 >= 0 ? (
    buf_set_byte(b, o2, 13) + buf_set_byte(b, o2 + 1, 10)
    + buf_set_byte(b, o2 + 2, 85) + buf_set_byte(b, o2 + 3, 115) + buf_set_byte(b, o2 + 4, 101) + buf_set_byte(b, o2 + 5, 114)
    + buf_set_byte(b, o2 + 6, 45) + buf_set_byte(b, o2 + 7, 65) + buf_set_byte(b, o2 + 8, 103) + buf_set_byte(b, o2 + 9, 101)
    + buf_set_byte(b, o2 + 10, 110) + buf_set_byte(b, o2 + 11, 116) + buf_set_byte(b, o2 + 12, 58) + buf_set_byte(b, o2 + 13, 32)
    + buf_set_byte(b, o2 + 14, 103) + buf_set_byte(b, o2 + 15, 115) + buf_set_byte(b, o2 + 16, 45) + buf_set_byte(b, o2 + 17, 104)
    + buf_set_byte(b, o2 + 18, 116) + buf_set_byte(b, o2 + 19, 116) + buf_set_byte(b, o2 + 20, 112) + buf_set_byte(b, o2 + 21, 115)
    + buf_set_byte(b, o2 + 22, 45) + buf_set_byte(b, o2 + 23, 102) + buf_set_byte(b, o2 + 24, 101) + buf_set_byte(b, o2 + 25, 116)
    + buf_set_byte(b, o2 + 26, 99) + buf_set_byte(b, o2 + 27, 104) + buf_set_byte(b, o2 + 28, 47) + buf_set_byte(b, o2 + 29, 49)
    + buf_set_byte(b, o2 + 30, 46) + buf_set_byte(b, o2 + 31, 48) + buf_set_byte(b, o2 + 32, 13) + buf_set_byte(b, o2 + 33, 10)
    + buf_set_byte(b, o2 + 34, 65) + buf_set_byte(b, o2 + 35, 99) + buf_set_byte(b, o2 + 36, 99) + buf_set_byte(b, o2 + 37, 101)
    + buf_set_byte(b, o2 + 38, 112) + buf_set_byte(b, o2 + 39, 116) + buf_set_byte(b, o2 + 40, 58) + buf_set_byte(b, o2 + 41, 32)
    + buf_set_byte(b, o2 + 42, 42) + buf_set_byte(b, o2 + 43, 47) + buf_set_byte(b, o2 + 44, 42) + buf_set_byte(b, o2 + 45, 13)
    + buf_set_byte(b, o2 + 46, 10)
  ) : 0 in
  let o3 = o2 + 47 in
  let hadd = (_p4 != 999999999 && hdr_len > 0) ? (
    let _hc = mem_copy(b, hdr_off, o3, hdr_len) in
    let _he = _hc >= 0 ? (buf_set_byte(b, o3 + hdr_len, 13) + buf_set_byte(b, o3 + hdr_len + 1, 10)) : 0 in
    _he != 999999999 ? (hdr_len + 2) : 0
  ) : 0 in
  let o4 = o3 + hadd in
  // "Connection: close\r\n\r\n" (21)
  let _p5 = buf_set_byte(b, o4, 67) + buf_set_byte(b, o4 + 1, 111) + buf_set_byte(b, o4 + 2, 110) + buf_set_byte(b, o4 + 3, 110)
          + buf_set_byte(b, o4 + 4, 101) + buf_set_byte(b, o4 + 5, 99) + buf_set_byte(b, o4 + 6, 116) + buf_set_byte(b, o4 + 7, 105)
          + buf_set_byte(b, o4 + 8, 111) + buf_set_byte(b, o4 + 9, 110) + buf_set_byte(b, o4 + 10, 58) + buf_set_byte(b, o4 + 11, 32)
          + buf_set_byte(b, o4 + 12, 99) + buf_set_byte(b, o4 + 13, 108) + buf_set_byte(b, o4 + 14, 111) + buf_set_byte(b, o4 + 15, 115)
          + buf_set_byte(b, o4 + 16, 101) + buf_set_byte(b, o4 + 17, 13) + buf_set_byte(b, o4 + 18, 10) + buf_set_byte(b, o4 + 19, 13)
          + buf_set_byte(b, o4 + 20, 10) in
  _p5 != 999999999 ? (o4 + 21 - out) : 0;

// --- CLI Commands ---
effect(mmap, write)
fn cmd_b64_dec_hex(b:int) -> int =
  let slen = copy_argv(b, 2, 256, 400) in
  let olen = b64_decode_strict(b, 256, slen, 1024, 512) in
  olen < 0 ? (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1) : (
    let hlen = hex_enc(b, 1024, 4096, olen) in
    let _w = sys_write(1, b + 4096, hlen) in
    let _n = wr_nl(b, 1) in
    (_w + _n) != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn cmd_validate_ifname(b:int) -> int =
  let _l = copy_argv(b, 2, 256, 64) in
  let ok = _l >= 0 ? validate_ifname(b, 256) : 0 in
  let _w = print_bit(b, 1, ok) in
  _w != 999999999 ? (ok == 1 ? 0 : 1) : (ok == 1 ? 0 : 1);

effect(mmap, write)
fn cmd_validate_header(b:int) -> int =
  let _l = copy_argv(b, 2, 256, 300) in
  let ok = _l >= 0 ? validate_custom_header(b, 256) : 0 in
  let _w = print_bit(b, 1, ok) in
  _w != 999999999 ? (ok == 1 ? 0 : 1) : (ok == 1 ? 0 : 1);

effect(mmap, write)
fn cmd_build_get_ext(b:int, argc:int) -> int =
  let hlen = copy_argv(b, 2, 256, 200) in
  let plen = copy_argv(b, 3, 512, 300) in
  let clen = argc == 5 ? copy_argv(b, 4, 900, 260) : 0 in
  let hok = clen >= 0 ? ((argc == 5 && validate_custom_header(b, 900) == 0) ? 0 : 1) : 0 in
  (hlen == 0 || plen == 0 || hok == 0) ? (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1) : (
    let n = build_http_get_ext(b, 4096, 256, hlen, 512, plen, 900, clen) in
    let _w = sys_write(1, b + 4096, n) in
    _w != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn wr_selftest_ok(b:int) -> int =
  // "HTTPS_FETCH_CORE_SELFTEST=PASS\n" (31 bytes)
  let _s = buf_set_byte(b, 4096, 72) + buf_set_byte(b, 4097, 84) + buf_set_byte(b, 4098, 84) + buf_set_byte(b, 4099, 80)
         + buf_set_byte(b, 4100, 83) + buf_set_byte(b, 4101, 95) + buf_set_byte(b, 4102, 70) + buf_set_byte(b, 4103, 69)
         + buf_set_byte(b, 4104, 84) + buf_set_byte(b, 4105, 67) + buf_set_byte(b, 4106, 72) + buf_set_byte(b, 4107, 95)
         + buf_set_byte(b, 4108, 67) + buf_set_byte(b, 4109, 79) + buf_set_byte(b, 4110, 82) + buf_set_byte(b, 4111, 69)
         + buf_set_byte(b, 4112, 95) + buf_set_byte(b, 4113, 83) + buf_set_byte(b, 4114, 69) + buf_set_byte(b, 4115, 76)
         + buf_set_byte(b, 4116, 70) + buf_set_byte(b, 4117, 84) + buf_set_byte(b, 4118, 69) + buf_set_byte(b, 4119, 83)
         + buf_set_byte(b, 4120, 84) + buf_set_byte(b, 4121, 61) + buf_set_byte(b, 4122, 80) + buf_set_byte(b, 4123, 65)
         + buf_set_byte(b, 4124, 83) + buf_set_byte(b, 4125, 83) + buf_set_byte(b, 4126, 10) in
  _s != 999999999 ? sys_write(1, b + 4096, 31) : 0;

effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  // 1. b64_decode_strict("TWFu") -> "Man"
  let _b1 = buf_set_byte(b, 256, 84) + buf_set_byte(b, 257, 87) + buf_set_byte(b, 258, 70) + buf_set_byte(b, 259, 117) in
  let l1 = _b1 != 999999999 ? b64_decode_strict(b, 256, 4, 1024, 32) : -1 in
  let t1 = (l1 == 3 && buf_byte(b, 1024) == 77 && buf_byte(b, 1025) == 97 && buf_byte(b, 1026) == 110) ? 1 : 0 in
  // 2. b64_decode_strict("TQ==") -> "M"
  let _b2 = buf_set_byte(b, 256, 84) + buf_set_byte(b, 257, 81) + buf_set_byte(b, 258, 61) + buf_set_byte(b, 259, 61) in
  let l2 = _b2 != 999999999 ? b64_decode_strict(b, 256, 4, 1024, 32) : -1 in
  let t2 = (l2 == 1 && buf_byte(b, 1024) == 77) ? 1 : 0 in
  // 3. b64_decode_strict rejects data after padding ("TQ=A") & bad char ("T@==")
  let _b3 = buf_set_byte(b, 256, 84) + buf_set_byte(b, 257, 81) + buf_set_byte(b, 258, 61) + buf_set_byte(b, 259, 65) in
  let t3 = _b3 != 999999999 ? (b64_decode_strict(b, 256, 4, 1024, 32) == -1 ? 1 : 0) : 0 in
  let _b4 = buf_set_byte(b, 256, 84) + buf_set_byte(b, 257, 64) + buf_set_byte(b, 258, 61) + buf_set_byte(b, 259, 61) in
  let t4 = _b4 != 999999999 ? (b64_decode_strict(b, 256, 4, 1024, 32) == -1 ? 1 : 0) : 0 in
  // 4. validate_ifname positive ("eth0") & negative ("eth0;id")
  let _i1 = buf_set_byte(b, 256, 101) + buf_set_byte(b, 257, 116) + buf_set_byte(b, 258, 104) + buf_set_byte(b, 259, 48) + buf_set_byte(b, 260, 0) in
  let t5 = _i1 != 999999999 ? (validate_ifname(b, 256) == 1 ? 1 : 0) : 0 in
  let _i2 = buf_set_byte(b, 256, 101) + buf_set_byte(b, 257, 59) + buf_set_byte(b, 258, 0) in
  let t6 = _i2 != 999999999 ? (validate_ifname(b, 256) == 0 ? 1 : 0) : 0 in
  // 5. validate_custom_header positive ("X-A: 1") & negative ("X-A: 1\r\n")
  let _h1 = buf_set_byte(b, 256, 88) + buf_set_byte(b, 257, 45) + buf_set_byte(b, 258, 65) + buf_set_byte(b, 259, 58) + buf_set_byte(b, 260, 32) + buf_set_byte(b, 261, 49) + buf_set_byte(b, 262, 0) in
  let t7 = _h1 != 999999999 ? (validate_custom_header(b, 256) == 1 ? 1 : 0) : 0 in
  let _h2 = buf_set_byte(b, 262, 13) + buf_set_byte(b, 263, 0) in
  let t8 = _h2 != 999999999 ? (validate_custom_header(b, 256) == 0 ? 1 : 0) : 0 in
  let sum = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 in
  sum == 8 ? (let _ok = wr_selftest_ok(b) in _ok != 999999999 ? 0 : 0) : (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1);

effect(mmap, write)
fn wr_usage(b:int) -> int =
  let _c = buf_set_byte(b, 4096, 117) + buf_set_byte(b, 4097, 115) + buf_set_byte(b, 4098, 97) + buf_set_byte(b, 4099, 103)
         + buf_set_byte(b, 4100, 101) + buf_set_byte(b, 4101, 58) + buf_set_byte(b, 4102, 32) + buf_set_byte(b, 4103, 103)
         + buf_set_byte(b, 4104, 115) + buf_set_byte(b, 4105, 95) + buf_set_byte(b, 4106, 104) + buf_set_byte(b, 4107, 116)
         + buf_set_byte(b, 4108, 116) + buf_set_byte(b, 4109, 112) + buf_set_byte(b, 4110, 115) + buf_set_byte(b, 4111, 95)
         + buf_set_byte(b, 4112, 102) + buf_set_byte(b, 4113, 101) + buf_set_byte(b, 4114, 116) + buf_set_byte(b, 4115, 99)
         + buf_set_byte(b, 4116, 104) + buf_set_byte(b, 4117, 95) + buf_set_byte(b, 4118, 99) + buf_set_byte(b, 4119, 111)
         + buf_set_byte(b, 4120, 114) + buf_set_byte(b, 4121, 101) + buf_set_byte(b, 4122, 10) in
  _c != 999999999 ? sys_write(2, b + 4096, 27) : 0;

effect(mmap, write)
fn dispatch(b:int, argc:int) -> int =
  argc < 2 ? (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2) : (
    let l1 = argv_len(b, 1) in
    let r0 = (l1 == 10 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 9) == 116 && argc == 2) ? cmd_selftest(b) : -1 in
    let r1 = r0 >= 0 ? r0 : ((l1 == 13 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 98 && cli_argv_byte(1, 6) == 100 && cli_argv_byte(1, 12) == 120 && argc == 3) ? cmd_b64_dec_hex(b) : -1) in
    let r2 = r1 >= 0 ? r1 : ((l1 == 17 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 118 && cli_argv_byte(1, 11) == 105 && cli_argv_byte(1, 16) == 101 && argc == 3) ? cmd_validate_ifname(b) : -1) in
    let r3 = r2 >= 0 ? r2 : ((l1 == 17 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 118 && cli_argv_byte(1, 11) == 104 && cli_argv_byte(1, 16) == 114 && argc == 3) ? cmd_validate_header(b) : -1) in
    let r4 = r3 >= 0 ? r3 : ((l1 == 20 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 98 && cli_argv_byte(1, 17) == 101 && cli_argv_byte(1, 19) == 116 && (argc == 4 || argc == 5)) ? cmd_build_get_ext(b, argc) : -1) in
    r4 >= 0 ? r4 : (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2)
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(32768) in
  dispatch(b, cli_argc() + argc_dummy - argc_dummy);
