// Pure-GS zero-libc TLS 1.3 handshake framing & HTTP/1.1 GET builder core.
// Mirrors the pure wire/parser/validator logic of gs_https_client.c.
// Note: loopback TCP selftest requires sys_getsockname (absent from gs_driver_p3.c); C binary retained.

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
fn put_u16(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off, (v >> 8) & 255) in
  let _c1 = buf_set_byte(b, off + 1, v & 255) in
  (_c0 + _c1) != 999999999 ? 0 : 0;

effect(mmap)
fn get_u16(b:int, off:int) -> int =
  (buf_byte(b, off) << 8) | buf_byte(b, off + 1);

effect(mmap)
fn put_u24(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off, (v >> 16) & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, v & 255) in
  (_c0 + _c1 + _c2) != 999999999 ? 0 : 0;

effect(mmap)
fn get_u24(b:int, off:int) -> int =
  (buf_byte(b, off) << 16) | (buf_byte(b, off + 1) << 8) | buf_byte(b, off + 2);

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

effect(mmap)
fn mem_eq_step(b:int, _k:int) -> int =
  let bad = rd64(b, 24) in
  bad != 0 ? b : (
    let i = rd64(b, 16) in
    let n = rd64(b, 32) in
    i >= n ? b : (
      buf_byte(b, rd64(b, 0) + i) != buf_byte(b, rd64(b, 8) + i) ? (
        let _f = wr64(b, 24, 1) in _f != 999999999 ? b : b
      ) : (
        let _u = wr64(b, 16, i + 1) in _u != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn mem_eq(b:int, aoff:int, boff:int, n:int) -> int =
  let _z = wr64(b, 0, aoff) + wr64(b, 8, boff) + wr64(b, 32, n) + wr64(b, 16, 0) + wr64(b, 24, 0) in
  let bm = _z != 999999999 ? iterate(mem_eq_step, n, b) : b in
  rd64(bm, 24) == 0 ? 1 : 0;

fn hex_char(v:int) -> int =
  v < 10 ? (48 + v) : (87 + v);

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) : (
  (c >= 97 && c <= 102) ? (c - 87) : (
  (c >= 65 && c <= 70) ? (c - 55) : -1));

effect(mmap, write)
fn wr_nl(b:int, fd:int) -> int =
  let _c = buf_set_byte(b, 250, 10) in
  _c != 999999999 ? sys_write(fd, b + 250, 1) : 0;

effect(mmap, write)
fn wr_err_nl(b:int, fd:int) -> int =
  let _c = buf_set_byte(b, 250, 69) + buf_set_byte(b, 251, 82) + buf_set_byte(b, 252, 82) + buf_set_byte(b, 253, 10) in
  _c != 999999999 ? sys_write(fd, b + 250, 4) : 0;

effect(mmap)
fn fmt_u64_step(b:int, _k:int) -> int =
  let done = rd64(b, 16) in
  done != 0 ? b : (
    let v = rd64(b, 0) in
    let pos = rd64(b, 8) in
    let _w = buf_set_byte(b, 4096 + pos, 48 + (v % 10)) in
    let q = v / 10 in
    let _u = wr64(b, 0, q) + wr64(b, 8, pos + 1) in
    let _f = q == 0 ? wr64(b, 16, 1) : 0 in
    (_w + _u + _f) != 999999999 ? b : b
  );

effect(mmap)
fn rev_copy_step(b:int, _k:int) -> int =
  let i = rd64(b, 24) in
  let n = rd64(b, 8) in
  i >= n ? b : (
    let _w = buf_set_byte(b, 4200 + i, buf_byte(b, 4096 + (n - 1 - i))) in
    let _u = wr64(b, 24, i + 1) in
    (_w + _u) != 999999999 ? b : b
  );

effect(mmap, write)
fn print_u64(b:int, fd:int, v:int) -> int =
  let _z = wr64(b, 0, v) + wr64(b, 8, 0) + wr64(b, 16, 0) in
  let bm = _z != 999999999 ? iterate(fmt_u64_step, 24, b) : b in
  let n = rd64(bm, 8) in
  let _r = wr64(bm, 24, 0) in
  let br = _r != 999999999 ? iterate(rev_copy_step, n, bm) : bm in
  sys_write(fd, br + 4200, rd64(br, 24));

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

effect(mmap)
fn hex_dec_step(b:int, _k:int) -> int =
  let st = rd64(b, 32) in
  st != 0 ? b : (
    let i = rd64(b, 24) in
    let n = rd64(b, 16) in
    i >= n ? b : (
      let hi = hex_val(buf_byte(b, rd64(b, 0) + (i * 2))) in
      let lo = hex_val(buf_byte(b, rd64(b, 0) + (i * 2) + 1)) in
      (hi < 0 || lo < 0) ? (let _f = wr64(b, 32, 1) in _f != 999999999 ? b : b) : (
        let _w = buf_set_byte(b, rd64(b, 8) + i, (hi << 4) | lo) in
        let _u = wr64(b, 24, i + 1) in
        (_w + _u) != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn hex_dec(b:int, src:int, slen:int, dst:int) -> int =
  (slen & 1) != 0 ? -1 : (
    let n = slen >> 1 in
    let _z = wr64(b, 0, src) + wr64(b, 8, dst) + wr64(b, 16, n) + wr64(b, 24, 0) + wr64(b, 32, 0) in
    let bm = _z != 999999999 ? iterate(hex_dec_step, n, b) : b in
    rd64(bm, 32) == 0 ? n : -1
  );

// --- parse_u64 / parse_u16 ---
effect(mmap)
fn parse_u64_step(b:int, _k:int) -> int =
  let done = rd64(b, 24) in
  done != 0 ? b : (
    let i = rd64(b, 8) in
    let c = buf_byte(b, rd64(b, 0) + i) in
    c == 0 ? (let _f = wr64(b, 24, i > 0 ? 1 : 2) in _f != 999999999 ? b : b) : (
      (c < 48 || c > 57) ? (let _f = wr64(b, 24, 2) in _f != 999999999 ? b : b) : (
        let _u = wr64(b, 16, rd64(b, 16) * 10 + (c - 48)) + wr64(b, 8, i + 1) in
        _u != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn parse_u64(b:int, off:int) -> int =
  let _z = wr64(b, 0, off) + wr64(b, 8, 0) + wr64(b, 16, 0) + wr64(b, 24, 0) in
  let bm = _z != 999999999 ? iterate(parse_u64_step, 32, b) : b in
  rd64(bm, 24) == 1 ? rd64(bm, 16) : -1;

effect(mmap)
fn parse_u16(b:int, off:int) -> int =
  let v = parse_u64(b, off) in
  (v >= 0 && v <= 65535) ? v : -1;

// --- tls13_make_nonce (RFC 8446 5.3) ---
effect(mmap)
fn nonce_xor_step(b:int, _k:int) -> int =
  let i = rd64(b, 16) in
  let n_off = rd64(b, 0) in
  let seq = rd64(b, 8) in
  let shift = i * 8 in
  let idx = n_off + (11 - i) in
  let nv = buf_byte(b, idx) ^ ((seq >> shift) & 255) in
  let _w = buf_set_byte(b, idx, nv) in
  let _u = wr64(b, 16, i + 1) in
  (_w + _u) != 999999999 ? b : b;

effect(mmap)
fn tls13_make_nonce(b:int, iv_off:int, seq:int, nonce_off:int) -> int =
  let _c = mem_copy(b, iv_off, nonce_off, 12) in
  let _z = _c != 999999999 ? (wr64(b, 0, nonce_off) + wr64(b, 8, seq) + wr64(b, 16, 0)) : 0 in
  let bm = _z != 999999999 ? iterate(nonce_xor_step, 8, b) : b in
  rd64(bm, 16) == 8 ? 0 : 1;

// --- build_client_hello / parse_client_hello ---
effect(mmap)
fn build_client_hello(b:int, out:int, rnd_off:int, pub_off:int, sni_off:int, sni_len:int) -> int =
  let exts = 8192 in
  let e0 = (sni_len > 0 && sni_len <= 120) ? (
    let _s0 = put_u16(b, exts, 0) + put_u16(b, exts + 2, sni_len + 5)
            + put_u16(b, exts + 4, sni_len + 3) + buf_set_byte(b, exts + 6, 0)
            + put_u16(b, exts + 7, sni_len) in
    let _sc = _s0 != 999999999 ? mem_copy(b, sni_off, exts + 9, sni_len) : 0 in
    _sc >= 0 ? (9 + sni_len) : 0
  ) : 0 in
  // supported_versions (43): 0x0304
  let _x1 = put_u16(b, exts + e0, 43) + put_u16(b, exts + e0 + 2, 3) + buf_set_byte(b, exts + e0 + 4, 2) + put_u16(b, exts + e0 + 5, 772) in
  let e1 = e0 + 7 in
  // supported_groups (10): x25519 (29)
  let _x2 = put_u16(b, exts + e1, 10) + put_u16(b, exts + e1 + 2, 4) + put_u16(b, exts + e1 + 4, 2) + put_u16(b, exts + e1 + 6, 29) in
  let e2 = e1 + 8 in
  // signature_algorithms (13): 0x0403, 0x0807
  let _x3 = put_u16(b, exts + e2, 13) + put_u16(b, exts + e2 + 2, 6) + put_u16(b, exts + e2 + 4, 4) + put_u16(b, exts + e2 + 6, 1027) + put_u16(b, exts + e2 + 8, 2055) in
  let e3 = e2 + 10 in
  // psk_key_exchange_modes (45): 1, 1
  let _x4 = put_u16(b, exts + e3, 45) + put_u16(b, exts + e3 + 2, 2) + buf_set_byte(b, exts + e3 + 4, 1) + buf_set_byte(b, exts + e3 + 5, 1) in
  let e4 = e3 + 6 in
  // key_share (51): x25519 (29), len 32
  let _x5 = put_u16(b, exts + e4, 51) + put_u16(b, exts + e4 + 2, 38) + put_u16(b, exts + e4 + 4, 36) + put_u16(b, exts + e4 + 6, 29) + put_u16(b, exts + e4 + 8, 32) in
  let _cp = (_x1 + _x2 + _x3 + _x4 + _x5) != 999999999 ? mem_copy(b, pub_off, exts + e4 + 10, 32) : 0 in
  let elen = _cp >= 0 ? (e4 + 42) : 0 in
  let _h0 = put_u16(b, out + 4, 771) in
  let _hr = _h0 != 999999999 ? mem_copy(b, rnd_off, out + 6, 32) : 0 in
  let _h1 = _hr >= 0 ? (
    buf_set_byte(b, out + 38, 0)
    + put_u16(b, out + 39, 4) + put_u16(b, out + 41, 4866) + put_u16(b, out + 43, 4865)
    + buf_set_byte(b, out + 45, 1) + buf_set_byte(b, out + 46, 0)
    + put_u16(b, out + 47, elen)
  ) : 0 in
  let _he = _h1 != 999999999 ? mem_copy(b, exts, out + 49, elen) : 0 in
  let total = 49 + elen in
  let _ht = _he >= 0 ? (buf_set_byte(b, out, 1) + put_u24(b, out + 1, total - 4)) : 0 in
  _ht != 999999999 ? total : 0;

// Slots 128..168 for extension scanning
effect(mmap)
fn scan_ch_ext_step(b:int, _k:int) -> int =
  let st = rd64(b, 160) in
  st != 0 ? b : (
    let p = rd64(b, 136) in
    let end = rd64(b, 144) in
    p + 4 > end ? b : (
      let buf = rd64(b, 128) in
      let et = get_u16(b, buf + p) in
      let el = get_u16(b, buf + p + 2) in
      let p1 = p + 4 in
      p1 + el > end ? (let _f = wr64(b, 160, 2) in _f != 999999999 ? b : b) : (
        let _v13 = (et == 43 && el >= 3 && get_u16(b, buf + p1 + 1) == 772) ? wr64(b, 152, rd64(b, 152) | 1) : 0 in
        let _ks = (et == 51 && el >= 38 && get_u16(b, buf + p1 + 2) == 29 && get_u16(b, buf + p1 + 4) == 32) ? (
          let _cp = mem_copy(b, buf + p1 + 6, rd64(b, 168), 32) in
          let _fl = _cp >= 0 ? wr64(b, 152, rd64(b, 152) | 2) : 0 in
          _fl
        ) : 0 in
        let _u = wr64(b, 136, p1 + el) in
        (_v13 + _ks + _u) != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn parse_client_hello(b:int, buf:int, len:int, out_pub:int) -> int =
  (len < 42 || buf_byte(b, buf) != 1 || get_u24(b, buf + 1) + 4 != len || get_u16(b, buf + 4) != 771) ? 0 : (
    let sid_len = buf_byte(b, buf + 38) in
    let p1 = 39 + sid_len in
    p1 + 2 > len ? 0 : (
      let cs_len = get_u16(b, buf + p1) in
      let p2 = p1 + 2 + cs_len in
      (cs_len < 2 || p2 + 1 > len) ? 0 : (
        let cm_len = buf_byte(b, buf + p2) in
        let p3 = p2 + 1 + cm_len in
        (cm_len < 1 || p3 + 2 > len) ? 0 : (
          let ex_len = get_u16(b, buf + p3) in
          let p4 = p3 + 2 in
          p4 + ex_len != len ? 0 : (
            let _z = wr64(b, 128, buf) + wr64(b, 136, p4) + wr64(b, 144, len) + wr64(b, 152, 0) + wr64(b, 160, 0) + wr64(b, 168, out_pub) in
            let bm = _z != 999999999 ? iterate(scan_ch_ext_step, 32, b) : b in
            (rd64(bm, 160) == 0 && rd64(bm, 152) == 3) ? 1 : 0
          )
        )
      )
    )
  );

// --- build_server_hello / parse_server_hello ---
effect(mmap)
fn build_server_hello(b:int, out:int, rnd_off:int, suite:int, pub_off:int) -> int =
  let exts = 8192 in
  let _x1 = put_u16(b, exts, 43) + put_u16(b, exts + 2, 2) + put_u16(b, exts + 4, 772) in
  let _x2 = put_u16(b, exts + 6, 51) + put_u16(b, exts + 8, 36) + put_u16(b, exts + 10, 29) + put_u16(b, exts + 12, 32) in
  let _cp = (_x1 + _x2) != 999999999 ? mem_copy(b, pub_off, exts + 14, 32) : 0 in
  let elen = 46 in
  let _h0 = put_u16(b, out + 4, 771) in
  let _hr = (_cp >= 0 && _h0 == 0) ? mem_copy(b, rnd_off, out + 6, 32) : 0 in
  let _h1 = _hr >= 0 ? (buf_set_byte(b, out + 38, 0) + put_u16(b, out + 39, suite) + buf_set_byte(b, out + 41, 0) + put_u16(b, out + 42, elen)) : 0 in
  let _he = _h1 != 999999999 ? mem_copy(b, exts, out + 44, elen) : 0 in
  let total = 44 + elen in
  let _ht = _he >= 0 ? (buf_set_byte(b, out, 2) + put_u24(b, out + 1, total - 4)) : 0 in
  _ht != 999999999 ? total : 0;

effect(mmap)
fn scan_sh_ext_step(b:int, _k:int) -> int =
  let st = rd64(b, 160) in
  st != 0 ? b : (
    let p = rd64(b, 136) in
    let end = rd64(b, 144) in
    p + 4 > end ? b : (
      let buf = rd64(b, 128) in
      let et = get_u16(b, buf + p) in
      let el = get_u16(b, buf + p + 2) in
      let p1 = p + 4 in
      p1 + el > end ? (let _f = wr64(b, 160, 2) in _f != 999999999 ? b : b) : (
        let _v13 = (et == 43 && el == 2 && get_u16(b, buf + p1) == 772) ? wr64(b, 152, rd64(b, 152) | 1) : 0 in
        let _ks = (et == 51 && el == 36 && get_u16(b, buf + p1) == 29 && get_u16(b, buf + p1 + 2) == 32) ? (
          let _cp = mem_copy(b, buf + p1 + 4, rd64(b, 168), 32) in
          let _fl = _cp >= 0 ? wr64(b, 152, rd64(b, 152) | 2) : 0 in
          _fl
        ) : 0 in
        let _u = wr64(b, 136, p1 + el) in
        (_v13 + _ks + _u) != 999999999 ? b : b
      )
    )
  );

// Returns negotiated suite (0x1301/0x1302/0x1303) on success, 0 on error.
effect(mmap)
fn parse_server_hello(b:int, buf:int, len:int, out_pub:int) -> int =
  (len < 44 || buf_byte(b, buf) != 2 || get_u24(b, buf + 1) + 4 != len || get_u16(b, buf + 4) != 771) ? 0 : (
    let sid_len = buf_byte(b, buf + 38) in
    let p1 = 39 + sid_len in
    p1 + 5 > len ? 0 : (
      let suite = get_u16(b, buf + p1) in
      (suite != 4865 && suite != 4866 && suite != 4867) ? 0 : (
        buf_byte(b, buf + p1 + 2) != 0 ? 0 : (
          let ex_len = get_u16(b, buf + p1 + 3) in
          let p2 = p1 + 5 in
          p2 + ex_len != len ? 0 : (
            let _z = wr64(b, 128, buf) + wr64(b, 136, p2) + wr64(b, 144, len) + wr64(b, 152, 0) + wr64(b, 160, 0) + wr64(b, 168, out_pub) in
            let bm = _z != 999999999 ? iterate(scan_sh_ext_step, 32, b) : b in
            (rd64(bm, 160) == 0 && rd64(bm, 152) == 3) ? suite : 0
          )
        )
      )
    )
  );

// --- build_http_get ---
effect(mmap)
fn build_http_get(b:int, out:int, host_off:int, host_len:int, path_off:int, path_len:int) -> int =
  // "GET "
  let _p0 = buf_set_byte(b, out, 71) + buf_set_byte(b, out + 1, 69) + buf_set_byte(b, out + 2, 84) + buf_set_byte(b, out + 3, 32) in
  let _p1 = _p0 != 999999999 ? mem_copy(b, path_off, out + 4, path_len) : 0 in
  let o1 = out + 4 + path_len in
  // " HTTP/1.1\r\nHost: " (17 bytes)
  let _p2 = _p1 >= 0 ? (
    buf_set_byte(b, o1, 32) + buf_set_byte(b, o1 + 1, 72) + buf_set_byte(b, o1 + 2, 84) + buf_set_byte(b, o1 + 3, 84)
    + buf_set_byte(b, o1 + 4, 80) + buf_set_byte(b, o1 + 5, 47) + buf_set_byte(b, o1 + 6, 49) + buf_set_byte(b, o1 + 7, 46)
    + buf_set_byte(b, o1 + 8, 49) + buf_set_byte(b, o1 + 9, 13) + buf_set_byte(b, o1 + 10, 10) + buf_set_byte(b, o1 + 11, 72)
    + buf_set_byte(b, o1 + 12, 111) + buf_set_byte(b, o1 + 13, 115) + buf_set_byte(b, o1 + 14, 116) + buf_set_byte(b, o1 + 15, 58)
    + buf_set_byte(b, o1 + 16, 32)
  ) : 0 in
  let _p3 = _p2 != 999999999 ? mem_copy(b, host_off, o1 + 17, host_len) : 0 in
  let o2 = o1 + 17 + host_len in
  // "\r\nConnection: close\r\n\r\n" (23 bytes)
  let _p4 = _p3 >= 0 ? (
    buf_set_byte(b, o2, 13) + buf_set_byte(b, o2 + 1, 10) + buf_set_byte(b, o2 + 2, 67) + buf_set_byte(b, o2 + 3, 111)
    + buf_set_byte(b, o2 + 4, 110) + buf_set_byte(b, o2 + 5, 110) + buf_set_byte(b, o2 + 6, 101) + buf_set_byte(b, o2 + 7, 99)
    + buf_set_byte(b, o2 + 8, 116) + buf_set_byte(b, o2 + 9, 105) + buf_set_byte(b, o2 + 10, 111) + buf_set_byte(b, o2 + 11, 110)
    + buf_set_byte(b, o2 + 12, 58) + buf_set_byte(b, o2 + 13, 32) + buf_set_byte(b, o2 + 14, 99) + buf_set_byte(b, o2 + 15, 108)
    + buf_set_byte(b, o2 + 16, 111) + buf_set_byte(b, o2 + 17, 115) + buf_set_byte(b, o2 + 18, 101) + buf_set_byte(b, o2 + 19, 13)
    + buf_set_byte(b, o2 + 20, 10) + buf_set_byte(b, o2 + 21, 13) + buf_set_byte(b, o2 + 22, 10)
  ) : 0 in
  _p4 != 999999999 ? (4 + path_len + 17 + host_len + 23) : 0;

// --- Deterministic test vector fill ---
effect(mmap)
fn fill_seq_step(b:int, _k:int) -> int =
  let i = rd64(b, 16) in
  let base = rd64(b, 8) in
  let _w = buf_set_byte(b, rd64(b, 0) + i, (base + i) & 255) in
  let _u = wr64(b, 16, i + 1) in
  (_w + _u) != 999999999 ? b : b;

effect(mmap)
fn fill_seq(b:int, dst:int, base:int, n:int) -> int =
  let _z = wr64(b, 0, dst) + wr64(b, 8, base) + wr64(b, 16, 0) in
  let bm = _z != 999999999 ? iterate(fill_seq_step, n, b) : b in
  rd64(bm, 16);

// --- CLI Commands ---
effect(mmap, write)
fn cmd_parse_port(b:int) -> int =
  let _l = copy_argv(b, 2, 256, 32) in
  let v = _l >= 0 ? parse_u16(b, 256) : -1 in
  v < 0 ? (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1) : (
    let _w = print_u64(b, 1, v) in
    let _n = wr_nl(b, 1) in
    (_w + _n) != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn cmd_tls_nonce_hex(b:int) -> int =
  let l0 = copy_argv(b, 2, 256, 64) in
  let _l1 = copy_argv(b, 3, 336, 32) in
  let ivlen = hex_dec(b, 256, l0, 512) in
  let seq = _l1 >= 0 ? parse_u64(b, 336) : -1 in
  (ivlen != 12 || seq < 0) ? (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1) : (
    let _nc = tls13_make_nonce(b, 512, seq, 544) in
    let hl = _nc == 0 ? hex_enc(b, 544, 4096, 12) : 0 in
    let _w = sys_write(1, b + 4096, hl) in
    let _n = wr_nl(b, 1) in
    (_w + _n) != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn cmd_build_http_get(b:int) -> int =
  let hlen = copy_argv(b, 2, 256, 200) in
  let plen = copy_argv(b, 3, 512, 300) in
  (hlen == 0 || plen == 0) ? (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1) : (
    let n = build_http_get(b, 4096, 256, hlen, 512, plen) in
    let _w = sys_write(1, b + 4096, n) in
    _w != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn cmd_ch_roundtrip(b:int) -> int =
  let slen = copy_argv(b, 2, 256, 120) in
  let _f1 = fill_seq(b, 512, 16, 32) in
  let _f2 = _f1 == 32 ? fill_seq(b, 560, 64, 32) : 0 in
  let ch_len = _f2 == 32 ? build_client_hello(b, 9000, 512, 560, 256, slen) : 0 in
  let ok = ch_len > 0 ? parse_client_hello(b, 9000, ch_len, 9600) : 0 in
  (ok == 1 && mem_eq(b, 560, 9600, 32) == 1) ? (
    let _w = print_u64(b, 1, ch_len) in
    let _n = wr_nl(b, 1) in
    (_w + _n) != 999999999 ? 0 : 0
  ) : (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1);

effect(mmap, write)
fn cmd_sh_roundtrip(b:int) -> int =
  let _l = copy_argv(b, 2, 256, 32) in
  let suite = _l >= 0 ? parse_u16(b, 256) : -1 in
  let _f1 = fill_seq(b, 512, 32, 32) in
  let _f2 = _f1 == 32 ? fill_seq(b, 560, 96, 32) : 0 in
  let sh_len = (suite > 0 && _f2 == 32) ? build_server_hello(b, 9000, 512, suite, 560) : 0 in
  let got = sh_len > 0 ? parse_server_hello(b, 9000, sh_len, 9600) : 0 in
  (got == suite && mem_eq(b, 560, 9600, 32) == 1) ? (
    let _w = print_u64(b, 1, sh_len) in
    let _n = wr_nl(b, 1) in
    (_w + _n) != 999999999 ? 0 : 0
  ) : (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1);

effect(mmap, write)
fn wr_selftest_ok(b:int) -> int =
  // "HTTPS_CLIENT_CORE_SELFTEST=PASS\n" (32 bytes)
  let _s = buf_set_byte(b, 4096, 72) + buf_set_byte(b, 4097, 84) + buf_set_byte(b, 4098, 84) + buf_set_byte(b, 4099, 80)
         + buf_set_byte(b, 4100, 83) + buf_set_byte(b, 4101, 95) + buf_set_byte(b, 4102, 67) + buf_set_byte(b, 4103, 76)
         + buf_set_byte(b, 4104, 73) + buf_set_byte(b, 4105, 69) + buf_set_byte(b, 4106, 78) + buf_set_byte(b, 4107, 84)
         + buf_set_byte(b, 4108, 95) + buf_set_byte(b, 4109, 67) + buf_set_byte(b, 4110, 79) + buf_set_byte(b, 4111, 82)
         + buf_set_byte(b, 4112, 69) + buf_set_byte(b, 4113, 95) + buf_set_byte(b, 4114, 83) + buf_set_byte(b, 4115, 69)
         + buf_set_byte(b, 4116, 76) + buf_set_byte(b, 4117, 70) + buf_set_byte(b, 4118, 84) + buf_set_byte(b, 4119, 69)
         + buf_set_byte(b, 4120, 83) + buf_set_byte(b, 4121, 84) + buf_set_byte(b, 4122, 61) + buf_set_byte(b, 4123, 80)
         + buf_set_byte(b, 4124, 65) + buf_set_byte(b, 4125, 83) + buf_set_byte(b, 4126, 83) + buf_set_byte(b, 4127, 10) in
  _s != 999999999 ? sys_write(1, b + 4096, 32) : 0;

effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  // 1. parse_u16 positive & negative
  let _p1 = buf_set_byte(b, 256, 52) + buf_set_byte(b, 257, 52) + buf_set_byte(b, 258, 51) + buf_set_byte(b, 259, 0) in
  let t1 = _p1 != 999999999 ? (parse_u16(b, 256) == 443 ? 1 : 0) : 0 in
  let _p2 = buf_set_byte(b, 256, 54) + buf_set_byte(b, 257, 53) + buf_set_byte(b, 258, 53) + buf_set_byte(b, 259, 51) + buf_set_byte(b, 260, 54) + buf_set_byte(b, 261, 0) in
  let t2 = _p2 != 999999999 ? (parse_u16(b, 256) == -1 ? 1 : 0) : 0 in
  // 2. tls13_make_nonce XOR
  let _iv = fill_seq(b, 512, 0, 12) in
  let _nc = _iv == 12 ? tls13_make_nonce(b, 512, 258, 544) : 1 in
  let t3 = (_nc == 0 && buf_byte(b, 555) == (11 ^ 2) && buf_byte(b, 554) == (10 ^ 1) && buf_byte(b, 544) == 0) ? 1 : 0 in
  // 3. ClientHello roundtrip with SNI "ex.co"
  let _sn = buf_set_byte(b, 280, 101) + buf_set_byte(b, 281, 120) + buf_set_byte(b, 282, 46) + buf_set_byte(b, 283, 99) + buf_set_byte(b, 284, 111) in
  let _f1 = fill_seq(b, 600, 16, 32) in
  let _f2 = _f1 == 32 ? fill_seq(b, 640, 64, 32) : 0 in
  let chl = (_sn + _f2) != 999999999 ? build_client_hello(b, 9000, 600, 640, 280, 5) : 0 in
  let t4 = (chl > 100 && parse_client_hello(b, 9000, chl, 9600) == 1 && mem_eq(b, 640, 9600, 32) == 1) ? 1 : 0 in
  // 4. ClientHello tampered type rejected
  let _tc = buf_set_byte(b, 9000, 2) in
  let t5 = _tc != 999999999 ? (parse_client_hello(b, 9000, chl, 9600) == 0 ? 1 : 0) : 0 in
  // 5. ServerHello roundtrip suite 0x1302 (4866)
  let shl = build_server_hello(b, 9000, 600, 4866, 640) in
  let t6 = (shl == 90 && parse_server_hello(b, 9000, shl, 9600) == 4866 && mem_eq(b, 640, 9600, 32) == 1) ? 1 : 0 in
  // 6. ServerHello invalid suite rejected
  let shb = build_server_hello(b, 9000, 600, 49199, 640) in
  let t7 = parse_server_hello(b, 9000, shb, 9600) == 0 ? 1 : 0 in
  // 7. build_http_get length for host="a.co"(4), path="/x"(2) -> 4+2+17+4+23 = 50
  let _hg = buf_set_byte(b, 256, 97) + buf_set_byte(b, 257, 46) + buf_set_byte(b, 258, 99) + buf_set_byte(b, 259, 111)
          + buf_set_byte(b, 270, 47) + buf_set_byte(b, 271, 120) in
  let gl = _hg != 999999999 ? build_http_get(b, 4096, 256, 4, 270, 2) : 0 in
  let t8 = (gl == 50 && buf_byte(b, 4096) == 71 && buf_byte(b, 4145) == 10) ? 1 : 0 in
  let sum = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 in
  sum == 8 ? (let _ok = wr_selftest_ok(b) in _ok != 999999999 ? 0 : 0) : (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1);

effect(mmap, write)
fn wr_usage(b:int) -> int =
  let _c = buf_set_byte(b, 4096, 117) + buf_set_byte(b, 4097, 115) + buf_set_byte(b, 4098, 97) + buf_set_byte(b, 4099, 103)
         + buf_set_byte(b, 4100, 101) + buf_set_byte(b, 4101, 58) + buf_set_byte(b, 4102, 32) + buf_set_byte(b, 4103, 103)
         + buf_set_byte(b, 4104, 115) + buf_set_byte(b, 4105, 95) + buf_set_byte(b, 4106, 104) + buf_set_byte(b, 4107, 116)
         + buf_set_byte(b, 4108, 116) + buf_set_byte(b, 4109, 112) + buf_set_byte(b, 4110, 115) + buf_set_byte(b, 4111, 95)
         + buf_set_byte(b, 4112, 99) + buf_set_byte(b, 4113, 108) + buf_set_byte(b, 4114, 105) + buf_set_byte(b, 4115, 101)
         + buf_set_byte(b, 4116, 110) + buf_set_byte(b, 4117, 116) + buf_set_byte(b, 4118, 95) + buf_set_byte(b, 4119, 99)
         + buf_set_byte(b, 4120, 111) + buf_set_byte(b, 4121, 114) + buf_set_byte(b, 4122, 101) + buf_set_byte(b, 4123, 10) in
  _c != 999999999 ? sys_write(2, b + 4096, 28) : 0;

effect(mmap, write)
fn dispatch(b:int, argc:int) -> int =
  argc < 2 ? (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2) : (
    let l1 = argv_len(b, 1) in
    let r0 = (l1 == 10 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 9) == 116 && argc == 2) ? cmd_selftest(b) : -1 in
    let r1 = r0 >= 0 ? r0 : ((l1 == 12 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 112 && cli_argv_byte(1, 8) == 112 && cli_argv_byte(1, 11) == 116 && argc == 3) ? cmd_parse_port(b) : -1) in
    let r2 = r1 >= 0 ? r1 : ((l1 == 15 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 6) == 110 && cli_argv_byte(1, 14) == 120 && argc == 4) ? cmd_tls_nonce_hex(b) : -1) in
    let r3 = r2 >= 0 ? r2 : ((l1 == 16 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 98 && cli_argv_byte(1, 8) == 104 && cli_argv_byte(1, 15) == 116 && argc == 4) ? cmd_build_http_get(b) : -1) in
    let r4 = r3 >= 0 ? r3 : ((l1 == 14 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 99 && cli_argv_byte(1, 5) == 114 && cli_argv_byte(1, 13) == 112 && argc == 3) ? cmd_ch_roundtrip(b) : -1) in
    let r5 = r4 >= 0 ? r4 : ((l1 == 14 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 5) == 114 && cli_argv_byte(1, 13) == 112 && argc == 3) ? cmd_sh_roundtrip(b) : -1) in
    r5 >= 0 ? r5 : (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2)
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(32768) in
  dispatch(b, cli_argc() + argc_dummy - argc_dummy);
