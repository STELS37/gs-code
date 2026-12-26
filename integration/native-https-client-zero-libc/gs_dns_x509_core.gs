// Pure-GS zero-libc DNS A-record & X.509/ASN.1 DER validator core.
// Mirrors the pure wire/parser/validator logic of gs_dns_x509.c.
// Note: live UDP --dns-query requires sys_getsockname (absent from gs_driver_p3.c); C binary retained.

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
fn buf_zero_step(b:int, _k:int) -> int =
  let i = rd64(b, 16) in
  let n = rd64(b, 8) in
  i >= n ? b : (
    let _c = buf_set_byte(b, rd64(b, 0) + i, 0) in
    let _n = wr64(b, 16, i + 1) in
    (_c + _n) != 999999999 ? b : b
  );

effect(mmap)
fn buf_zero(b:int, off:int, n:int) -> int =
  let _z = wr64(b, 0, off) + wr64(b, 8, n) + wr64(b, 16, 0) in
  let bm = _z != 999999999 ? iterate(buf_zero_step, n, b) : b in
  rd64(bm, 16) >= 0 ? 0 : 0;

effect(mmap)
fn argv_len_step(b:int, _k:int) -> int =
  let done = rd64(b, 16) in
  done != 0 ? b : (
    let i = rd64(b, 8) in
    let idx = rd64(b, 0) in
    let c = cli_argv_byte(idx, i) in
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
    let idx = rd64(b, 0) in
    let dst = rd64(b, 8) in
    let c = cli_argv_byte(idx, i) in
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
    let v = buf_byte(b, rd64(b, 0) + i) in
    let _w = buf_set_byte(b, rd64(b, 8) + i, v) in
    let _n = wr64(b, 24, i + 1) in
    (_w + _n) != 999999999 ? b : b
  );

effect(mmap)
fn mem_copy(b:int, src:int, dst:int, n:int) -> int =
  let _z = wr64(b, 0, src) + wr64(b, 8, dst) + wr64(b, 16, n) + wr64(b, 24, 0) in
  let bm = _z != 999999999 ? iterate(mem_copy_step, n, b) : b in
  rd64(bm, 24);

fn to_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn hex_char(v:int) -> int =
  v < 10 ? (48 + v) : (87 + v);

effect(mmap, write)
fn wr_bytes(b:int, fd:int, off:int, n:int) -> int =
  sys_write(fd, b + off, n);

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
    let d = v % 10 in
    let q = v / 10 in
    let _w = buf_set_byte(b, 4096 + pos, 48 + d) in
    let _u = wr64(b, 0, q) + wr64(b, 8, pos + 1) in
    let _f = q == 0 ? wr64(b, 16, 1) : 0 in
    (_w + _u + _f) != 999999999 ? b : b
  );

effect(mmap)
fn rev_copy_step(b:int, _k:int) -> int =
  let i = rd64(b, 24) in
  let n = rd64(b, 8) in
  i >= n ? b : (
    let ch = buf_byte(b, 4096 + (n - 1 - i)) in
    let _w = buf_set_byte(b, 4200 + i, ch) in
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
  let len = rd64(br, 24) in
  sys_write(fd, br + 4200, len);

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

// --- parse_ipv4 ---
effect(mmap)
fn parse_ipv4_step(b:int, _k:int) -> int =
  let done = rd64(b, 48) in
  done != 0 ? b : (
    let i = rd64(b, 8) in
    let c = buf_byte(b, rd64(b, 0) + i) in
    let part = rd64(b, 16) in
    let digits = rd64(b, 24) in
    let val = rd64(b, 32) in
    let ok_d = (c >= 48 && c <= 57) ? 1 : 0 in
    ok_d != 0 ? (
      let nv = val * 10 + (c - 48) in
      nv > 255 ? (let _f = wr64(b, 48, 2) in _f != 999999999 ? b : b) : (
        let _u = wr64(b, 8, i + 1) + wr64(b, 24, digits + 1) + wr64(b, 32, nv) in
        _u != 999999999 ? b : b
      )
    ) : (
      (c == 46 || c == 0) ? (
        (digits == 0 || part >= 4) ? (let _f = wr64(b, 48, 2) in _f != 999999999 ? b : b) : (
          let _o = buf_set_byte(b, 64 + part, val) in
          let _u = wr64(b, 16, part + 1) + wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 8, i + 1) in
          let _f = c == 0 ? wr64(b, 48, 1) : 0 in
          (_o + _u + _f) != 999999999 ? b : b
        )
      ) : (let _f = wr64(b, 48, 2) in _f != 999999999 ? b : b)
    )
  );

// Returns >= 0 (net-order u32) on success, -1 on error.
effect(mmap)
fn parse_ipv4(b:int, off:int) -> int =
  let _z = wr64(b, 0, off) + wr64(b, 8, 0) + wr64(b, 16, 0) + wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 48, 0) in
  let bm = _z != 999999999 ? iterate(parse_ipv4_step, 32, b) : b in
  let st = rd64(bm, 48) in
  let part = rd64(bm, 16) in
  (st == 1 && part == 4) ? (
    buf_byte(bm, 64) | (buf_byte(bm, 65) << 8) | (buf_byte(bm, 66) << 16) | (buf_byte(bm, 67) << 24)
  ) : -1;

// --- parse_u64_str ---
effect(mmap)
fn parse_u64_step(b:int, _k:int) -> int =
  let done = rd64(b, 24) in
  done != 0 ? b : (
    let i = rd64(b, 8) in
    let c = buf_byte(b, rd64(b, 0) + i) in
    c == 0 ? (let _f = wr64(b, 24, i > 0 ? 1 : 2) in _f != 999999999 ? b : b) : (
      (c < 48 || c > 57) ? (let _f = wr64(b, 24, 2) in _f != 999999999 ? b : b) : (
        let v = rd64(b, 16) in
        let _u = wr64(b, 16, v * 10 + (c - 48)) + wr64(b, 8, i + 1) in
        _u != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn parse_u64(b:int, off:int) -> int =
  let _z = wr64(b, 0, off) + wr64(b, 8, 0) + wr64(b, 16, 0) + wr64(b, 24, 0) in
  let bm = _z != 999999999 ? iterate(parse_u64_step, 32, b) : b in
  rd64(bm, 24) == 1 ? rd64(bm, 16) : -1;

// --- RFC 1035 DNS QNAME encoder & A-record query builder ---
effect(mmap)
fn cstr_len_step(b:int, _k:int) -> int =
  let done = rd64(b, 16) in
  done != 0 ? b : (
    let i = rd64(b, 8) in
    let c = buf_byte(b, rd64(b, 0) + i) in
    c == 0 ? (let _f = wr64(b, 16, 1) in _f != 999999999 ? b : b) : (
      let _u = wr64(b, 8, i + 1) in _u != 999999999 ? b : b
    )
  );

effect(mmap)
fn cstr_len(b:int, off:int, cap:int) -> int =
  let _z = wr64(b, 0, off) + wr64(b, 8, 0) + wr64(b, 16, 0) in
  let bm = _z != 999999999 ? iterate(cstr_len_step, cap, b) : b in
  rd64(bm, 8);

effect(mmap)
fn dns_qname_step(b:int, _k:int) -> int =
  let done = rd64(b, 128) in
  done != 0 ? b : (
    let i = rd64(b, 88) in
    let hlen = rd64(b, 80) in
    let out = rd64(b, 96) in
    let cap = rd64(b, 104) in
    let p = rd64(b, 112) in
    let lab_pos = rd64(b, 120) in
    let lab_len = rd64(b, 136) in
    i >= hlen ? (
      // finalize last label
      (lab_len == 0 || lab_len > 63 || p + 1 > cap) ? (let _f = wr64(b, 128, 2) in _f != 999999999 ? b : b) : (
        let _w0 = buf_set_byte(b, out + lab_pos, lab_len) in
        let _w1 = buf_set_byte(b, out + p, 0) in
        let _u = wr64(b, 112, p + 1) + wr64(b, 128, 1) in
        (_w0 + _w1 + _u) != 999999999 ? b : b
      )
    ) : (
      let c = buf_byte(b, rd64(b, 72) + i) in
      c == 46 ? (
        (lab_len == 0 || lab_len > 63 || p + 2 > cap) ? (let _f = wr64(b, 128, 2) in _f != 999999999 ? b : b) : (
          let _w = buf_set_byte(b, out + lab_pos, lab_len) in
          let _u = wr64(b, 120, p) + wr64(b, 112, p + 1) + wr64(b, 136, 0) + wr64(b, 88, i + 1) in
          // If trailing dot at end of host, next step finishes? C loop stops when i == hlen!
          let _f = (i + 1 == hlen) ? (
            let _z0 = buf_set_byte(b, out + p, 0) in
            let _z1 = wr64(b, 112, p + 1) + wr64(b, 128, 1) in
            (_z0 + _z1) != 999999999 ? 0 : 0
          ) : 0 in
          (_w + _u + _f) != 999999999 ? b : b
        )
      ) : (
        (lab_len >= 63 || p + 2 > cap) ? (let _f = wr64(b, 128, 2) in _f != 999999999 ? b : b) : (
          let _w = buf_set_byte(b, out + p, c) in
          let _u = wr64(b, 112, p + 1) + wr64(b, 136, lab_len + 1) + wr64(b, 88, i + 1) in
          (_w + _u) != 999999999 ? b : b
        )
      )
    )
  );

// Encodes host (null-terminated at host_off) into out_off with cap. Returns bytes written or 0 on error.
effect(mmap)
fn dns_encode_qname(b:int, host_off:int, out_off:int, cap:int) -> int =
  let hlen = cstr_len(b, host_off, 260) in
  (hlen == 0 || hlen > 253 || cap < 3) ? 0 : (
    let _z = wr64(b, 72, host_off) + wr64(b, 80, hlen) + wr64(b, 88, 0)
           + wr64(b, 96, out_off) + wr64(b, 104, cap) + wr64(b, 112, 1)
           + wr64(b, 120, 0) + wr64(b, 128, 0) + wr64(b, 136, 0) in
    let bm = _z != 999999999 ? iterate(dns_qname_step, 260, b) : b in
    rd64(bm, 128) == 1 ? rd64(bm, 112) : 0
  );

effect(mmap)
fn dns_build_a_query(b:int, txid:int, host_off:int, pkt_off:int, cap:int) -> int =
  cap < 17 ? 0 : (
    let _z = buf_zero(b, pkt_off, 12) in
    let _h = _z != 999999999 ? (put_u16(b, pkt_off, txid) + put_u16(b, pkt_off + 2, 256) + put_u16(b, pkt_off + 4, 1)) : 0 in
    let qn = _h != 999999999 ? dns_encode_qname(b, host_off, pkt_off + 12, cap - 16) : 0 in
    qn == 0 ? 0 : (
      let p = pkt_off + 12 + qn in
      let _t = put_u16(b, p, 1) + put_u16(b, p + 2, 1) in
      _t != 999999999 ? (12 + qn + 4) : 0
    )
  );

// --- RFC 1035 DNS strict A-response parser ---
// Uses slots 144..184: pkt_off(144), len(152), cur(160), jumped(168), next_off(176), st(184)
effect(mmap)
fn dns_skip_step(b:int, _k:int) -> int =
  let st = rd64(b, 184) in
  st != 0 ? b : (
    let pkt = rd64(b, 144) in
    let len = rd64(b, 152) in
    let cur = rd64(b, 160) in
    let jumped = rd64(b, 168) in
    cur >= len ? (let _f = wr64(b, 184, 2) in _f != 999999999 ? b : b) : (
      let byte = buf_byte(b, pkt + cur) in
      byte == 0 ? (
        let _n = jumped == 0 ? wr64(b, 176, cur + 1) : 0 in
        let _f = wr64(b, 184, 1) in
        (_n + _f) != 999999999 ? b : b
      ) : (
        (byte & 192) == 192 ? (
          cur + 1 >= len ? (let _f = wr64(b, 184, 2) in _f != 999999999 ? b : b) : (
            let ptr = ((byte & 63) << 8) | buf_byte(b, pkt + cur + 1) in
            ptr >= len ? (let _f = wr64(b, 184, 2) in _f != 999999999 ? b : b) : (
              let _n = jumped == 0 ? (wr64(b, 176, cur + 2) + wr64(b, 168, 1)) : 0 in
              let _c = wr64(b, 160, ptr) in
              (_n + _c) != 999999999 ? b : b
            )
          )
        ) : (
          (byte & 192) != 0 ? (let _f = wr64(b, 184, 2) in _f != 999999999 ? b : b) : (
            cur + 1 + byte > len ? (let _f = wr64(b, 184, 2) in _f != 999999999 ? b : b) : (
              let _c = wr64(b, 160, cur + 1 + byte) in _c != 999999999 ? b : b
            )
          )
        )
      )
    )
  );

// Returns next offset (>=0) on success, -1 on error (incl. compression loop > 32 hops).
effect(mmap)
fn dns_skip_name(b:int, pkt_off:int, len:int, off:int) -> int =
  let _z = wr64(b, 144, pkt_off) + wr64(b, 152, len) + wr64(b, 160, off) + wr64(b, 168, 0) + wr64(b, 176, 0) + wr64(b, 184, 0) in
  let bm = _z != 999999999 ? iterate(dns_skip_step, 32, b) : b in
  rd64(bm, 184) == 1 ? rd64(bm, 176) : -1;

// Slots for answer parsing: 192(p), 200(i), 208(an), 216(st: 0=run,1=found,2=err), 224(ip_off)
effect(mmap)
fn dns_qd_step(b:int, _k:int) -> int =
  let st = rd64(b, 216) in
  st != 0 ? b : (
    let i = rd64(b, 200) in
    let qd = rd64(b, 208) in
    i >= qd ? b : (
      let pkt = rd64(b, 144) in
      let len = rd64(b, 152) in
      let p0 = rd64(b, 192) in
      let p1 = dns_skip_name(b, pkt, len, p0) in
      (p1 < 0 || p1 + 4 > len) ? (let _f = wr64(b, 216, 2) in _f != 999999999 ? b : b) : (
        let _u = wr64(b, 192, p1 + 4) + wr64(b, 200, i + 1) in _u != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn dns_an_step(b:int, _k:int) -> int =
  let st = rd64(b, 216) in
  st != 0 ? b : (
    let i = rd64(b, 200) in
    let an = rd64(b, 208) in
    i >= an ? b : (
      let pkt = rd64(b, 144) in
      let len = rd64(b, 152) in
      let p0 = rd64(b, 192) in
      let p1 = dns_skip_name(b, pkt, len, p0) in
      (p1 < 0 || p1 + 10 > len) ? (let _f = wr64(b, 216, 2) in _f != 999999999 ? b : b) : (
        let rtype = get_u16(b, pkt + p1) in
        let rclass = get_u16(b, pkt + p1 + 2) in
        let rdlen = get_u16(b, pkt + p1 + 8) in
        let p2 = p1 + 10 in
        p2 + rdlen > len ? (let _f = wr64(b, 216, 2) in _f != 999999999 ? b : b) : (
          (rtype == 1 && rclass == 1 && rdlen == 4) ? (
            let ip_off = rd64(b, 224) in
            let _c = mem_copy(b, pkt + p2, ip_off, 4) in
            let _f = wr64(b, 216, 1) in
            (_c + _f) != 999999999 ? b : b
          ) : (
            let _u = wr64(b, 192, p2 + rdlen) + wr64(b, 200, i + 1) in _u != 999999999 ? b : b
          )
        )
      )
    )
  );

// Returns 1 if valid A record written to ip_off (4 bytes), 0 otherwise.
effect(mmap)
fn dns_parse_a_response(b:int, pkt_off:int, len:int, expect_txid:int, ip_off:int) -> int =
  len < 12 ? 0 : (
    get_u16(b, pkt_off) != expect_txid ? 0 : (
      let flags = get_u16(b, pkt_off + 2) in
      ((flags & 32768) == 0 || (flags & 15) != 0) ? 0 : (
        let qd = get_u16(b, pkt_off + 4) in
        let an = get_u16(b, pkt_off + 6) in
        an == 0 ? 0 : (
          let _z = wr64(b, 144, pkt_off) + wr64(b, 152, len) + wr64(b, 192, 12) + wr64(b, 200, 0) + wr64(b, 208, qd) + wr64(b, 216, 0) + wr64(b, 224, ip_off) in
          let b1 = _z != 999999999 ? iterate(dns_qd_step, qd, b) : b in
          rd64(b1, 216) != 0 ? 0 : (
            let _z2 = wr64(b1, 200, 0) + wr64(b1, 208, an) in
            let b2 = _z2 != 999999999 ? iterate(dns_an_step, an, b1) : b1 in
            rd64(b2, 216) == 1 ? 1 : 0
          )
        )
      )
    )
  );

// --- ASN.1 DER TLV header parser ---
// Writes tag(out+0), val_off(out+8), vlen(out+16), total_len(out+24). Returns 1 on success, 0 on error.
effect(mmap)
fn der_len_step(b:int, _k:int) -> int =
  let i = rd64(b, 16) in
  let nlen = rd64(b, 8) in
  i >= nlen ? b : (
    let vlen = rd64(b, 24) in
    let byte = buf_byte(b, rd64(b, 0) + 2 + i) in
    let _u = wr64(b, 24, (vlen << 8) | byte) + wr64(b, 16, i + 1) in
    _u != 999999999 ? b : b
  );

effect(mmap)
fn der_read_tlv(b:int, buf_off:int, len:int, out_off:int) -> int =
  len < 2 ? 0 : (
    let tag = buf_byte(b, buf_off) in
    let lb = buf_byte(b, buf_off + 1) in
    (lb & 128) == 0 ? (
      let vlen = lb in
      (2 + vlen > len) ? 0 : (
        let _w = wr64(b, out_off, tag) + wr64(b, out_off + 8, buf_off + 2) + wr64(b, out_off + 16, vlen) + wr64(b, out_off + 24, 2 + vlen) in
        _w != 999999999 ? 1 : 1
      )
    ) : (
      let nlen = lb & 127 in
      (nlen == 0 || nlen > 4 || len < 2 + nlen) ? 0 : (
        let _z = wr64(b, 0, buf_off) + wr64(b, 8, nlen) + wr64(b, 16, 0) + wr64(b, 24, 0) in
        let bm = _z != 999999999 ? iterate(der_len_step, nlen, b) : b in
        let vlen = rd64(bm, 24) in
        let off = 2 + nlen in
        (off + vlen > len) ? 0 : (
          let _w = wr64(bm, out_off, tag) + wr64(bm, out_off + 8, buf_off + off) + wr64(bm, out_off + 16, vlen) + wr64(bm, out_off + 24, off + vlen) in
          _w != 999999999 ? 1 : 1
        )
      )
    )
  );

// --- Calendar / DER time parser (UTCTime 0x17 & GeneralizedTime 0x18) ---
fn is_leap_year(y:int) -> int =
  ((y % 4 == 0 && y % 100 != 0) || (y % 400 == 0)) ? 1 : 0;

fn mdays_of(mo:int, y:int) -> int =
  mo == 1 ? 31 : (mo == 2 ? (28 + is_leap_year(y)) : (mo == 3 ? 31 : (mo == 4 ? 30 : (mo == 5 ? 31 : (mo == 6 ? 30 : (mo == 7 ? 31 : (mo == 8 ? 31 : (mo == 9 ? 30 : (mo == 10 ? 31 : (mo == 11 ? 30 : (mo == 12 ? 31 : 0)))))))))));

effect(mmap)
fn ydays_step(b:int, _k:int) -> int =
  let yr = rd64(b, 0) in
  let target = rd64(b, 8) in
  yr >= target ? b : (
    let days = rd64(b, 16) + 365 + is_leap_year(yr) in
    let _u = wr64(b, 0, yr + 1) + wr64(b, 16, days) in
    _u != 999999999 ? b : b
  );

effect(mmap)
fn mdays_step(b:int, _k:int) -> int =
  let m = rd64(b, 0) in
  let target = rd64(b, 8) in
  m >= target ? b : (
    let y = rd64(b, 24) in
    let days = rd64(b, 16) + mdays_of(m, y) in
    let _u = wr64(b, 0, m + 1) + wr64(b, 16, days) in
    _u != 999999999 ? b : b
  );

effect(mmap)
fn ymdhms_to_unix(b:int, y:int, mo:int, d:int, hh:int, mm:int, ss:int) -> int =
  (y < 1970 || y > 2200 || mo < 1 || mo > 12 || d < 1 || hh > 23 || mm > 59 || ss > 59) ? 0 : (
    d > mdays_of(mo, y) ? 0 : (
      let _z1 = wr64(b, 0, 1970) + wr64(b, 8, y) + wr64(b, 16, 0) in
      let b1 = _z1 != 999999999 ? iterate(ydays_step, y - 1970, b) : b in
      let d1 = rd64(b1, 16) in
      let _z2 = wr64(b1, 0, 1) + wr64(b1, 8, mo) + wr64(b1, 16, d1) + wr64(b1, 24, y) in
      let b2 = _z2 != 999999999 ? iterate(mdays_step, mo - 1, b1) : b1 in
      let days = rd64(b2, 16) + (d - 1) in
      days * 86400 + hh * 3600 + mm * 60 + ss
    )
  );

effect(mmap)
fn parse_2d(b:int, off:int) -> int =
  let c0 = buf_byte(b, off) in
  let c1 = buf_byte(b, off + 1) in
  (c0 < 48 || c0 > 57 || c1 < 48 || c1 > 57) ? -1 : ((c0 - 48) * 10 + (c1 - 48));

// Parses UTCTime (tag=23, len=13, 'Z') or GeneralizedTime (tag=24, len=15, 'Z'). Returns unix epoch or 0 on error.
effect(mmap)
fn der_parse_time(b:int, tag:int, off:int, vlen:int) -> int =
  (tag == 23 && vlen == 13 && buf_byte(b, off + 12) == 90) ? (
    let yy = parse_2d(b, off) in
    let mo = parse_2d(b, off + 2) in
    let d  = parse_2d(b, off + 4) in
    let hh = parse_2d(b, off + 6) in
    let mm = parse_2d(b, off + 8) in
    let ss = parse_2d(b, off + 10) in
    (yy < 0 || mo < 0 || d < 0 || hh < 0 || mm < 0 || ss < 0) ? 0 : (
      let y = yy >= 50 ? (1900 + yy) : (2000 + yy) in
      ymdhms_to_unix(b, y, mo, d, hh, mm, ss)
    )
  ) : (
    (tag == 24 && vlen == 15 && buf_byte(b, off + 14) == 90) ? (
      let yh = parse_2d(b, off) in
      let yl = parse_2d(b, off + 2) in
      let mo = parse_2d(b, off + 4) in
      let d  = parse_2d(b, off + 6) in
      let hh = parse_2d(b, off + 8) in
      let mm = parse_2d(b, off + 10) in
      let ss = parse_2d(b, off + 12) in
      (yh < 0 || yl < 0 || mo < 0 || d < 0 || hh < 0 || mm < 0 || ss < 0) ? 0 : (
        ymdhms_to_unix(b, yh * 100 + yl, mo, d, hh, mm, ss)
      )
    ) : 0
  );

// --- RFC 6125 single-label wildcard hostname match ---
effect(mmap)
fn strcaseeq_step(b:int, _k:int) -> int =
  let bad = rd64(b, 24) in
  bad != 0 ? b : (
    let i = rd64(b, 16) in
    let n = rd64(b, 32) in
    i >= n ? b : (
      let ca = to_lower(buf_byte(b, rd64(b, 0) + i)) in
      let cb = to_lower(buf_byte(b, rd64(b, 8) + i)) in
      ca != cb ? (let _f = wr64(b, 24, 1) in _f != 999999999 ? b : b) : (
        let _u = wr64(b, 16, i + 1) in _u != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn strcaseeq_n(b:int, aoff:int, alen:int, boff:int, blen:int) -> int =
  alen != blen ? 0 : (
    let _z = wr64(b, 0, aoff) + wr64(b, 8, boff) + wr64(b, 32, alen) + wr64(b, 16, 0) + wr64(b, 24, 0) in
    let bm = _z != 999999999 ? iterate(strcaseeq_step, alen, b) : b in
    rd64(bm, 24) == 0 ? 1 : 0
  );

effect(mmap)
fn has_dot_step(b:int, _k:int) -> int =
  let found = rd64(b, 16) in
  found != 0 ? b : (
    let i = rd64(b, 8) in
    let n = rd64(b, 32) in
    i >= n ? b : (
      buf_byte(b, rd64(b, 0) + i) == 46 ? (let _f = wr64(b, 16, 1) in _f != 999999999 ? b : b) : (
        let _u = wr64(b, 8, i + 1) in _u != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn san_hostname_match(b:int, poff:int, plen:int, hoff:int, hlen:int) -> int =
  (plen == 0 || hlen == 0) ? 0 : (
    (plen >= 2 && buf_byte(b, poff) == 42 && buf_byte(b, poff + 1) == 46) ? (
      let slen = plen - 1 in
      hlen <= slen ? 0 : (
        let pre = hlen - slen in
        let _z = wr64(b, 0, hoff) + wr64(b, 8, 0) + wr64(b, 32, pre) + wr64(b, 16, 0) in
        let bm = _z != 999999999 ? iterate(has_dot_step, pre, b) : b in
        rd64(bm, 16) != 0 ? 0 : strcaseeq_n(b, poff + 1, slen, hoff + pre, slen)
      )
    ) : strcaseeq_n(b, poff, plen, hoff, hlen)
  );

// --- CLI Commands ---
effect(mmap, write)
fn cmd_parse_ipv4(b:int) -> int =
  let _l = copy_argv(b, 2, 256, 64) in
  let v = _l >= 0 ? parse_ipv4(b, 256) : -1 in
  v < 0 ? (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1) : (
    let _w = print_u64(b, 1, v) in
    let _n = wr_nl(b, 1) in
    (_w + _n) != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn cmd_dns_query_hex(b:int) -> int =
  let _l0 = copy_argv(b, 2, 256, 32) in
  let _l1 = copy_argv(b, 3, 320, 260) in
  let txid = (_l0 + _l1) >= 0 ? parse_u64(b, 256) : -1 in
  (txid < 0 || txid > 65535) ? (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1) : (
    let plen = dns_build_a_query(b, txid, 320, 1024, 512) in
    plen == 0 ? (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1) : (
      let hlen = hex_enc(b, 1024, 4096, plen) in
      let _w = wr_bytes(b, 1, 4096, hlen) in
      let _n = wr_nl(b, 1) in
      (_w + _n) != 999999999 ? 0 : 0
    )
  );

effect(mmap, write)
fn cmd_san_match(b:int) -> int =
  let plen = copy_argv(b, 2, 256, 260) in
  let hlen = copy_argv(b, 3, 560, 260) in
  let ok = san_hostname_match(b, 256, plen, 560, hlen) in
  let _w = print_u64(b, 1, ok) in
  let _n = wr_nl(b, 1) in
  (_w + _n) != 999999999 ? (ok == 1 ? 0 : 1) : (ok == 1 ? 0 : 1);

effect(mmap, write)
fn cmd_der_time(b:int) -> int =
  let l0 = copy_argv(b, 2, 256, 8) in
  let l1 = copy_argv(b, 3, 272, 32) in
  let tag = (l0 == 2 && buf_byte(b, 256) == 49 && buf_byte(b, 257) == 55) ? 23 : (
            (l0 == 2 && buf_byte(b, 256) == 49 && buf_byte(b, 257) == 56) ? 24 : 0) in
  let u = tag != 0 ? der_parse_time(b, tag, 272, l1) : 0 in
  u == 0 ? (let _e = wr_err_nl(b, 1) in _e != 999999999 ? 1 : 1) : (
    let _w = print_u64(b, 1, u) in
    let _n = wr_nl(b, 1) in
    (_w + _n) != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn wr_selftest_ok(b:int) -> int =
  // "DNS_X509_CORE_SELFTEST=PASS\n"
  let _s = buf_set_byte(b, 4096, 68) + buf_set_byte(b, 4097, 78) + buf_set_byte(b, 4098, 83) + buf_set_byte(b, 4099, 95)
         + buf_set_byte(b, 4100, 88) + buf_set_byte(b, 4101, 53) + buf_set_byte(b, 4102, 48) + buf_set_byte(b, 4103, 57)
         + buf_set_byte(b, 4104, 95) + buf_set_byte(b, 4105, 67) + buf_set_byte(b, 4106, 79) + buf_set_byte(b, 4107, 82)
         + buf_set_byte(b, 4108, 69) + buf_set_byte(b, 4109, 95) + buf_set_byte(b, 4110, 83) + buf_set_byte(b, 4111, 69)
         + buf_set_byte(b, 4112, 76) + buf_set_byte(b, 4113, 70) + buf_set_byte(b, 4114, 84) + buf_set_byte(b, 4115, 69)
         + buf_set_byte(b, 4116, 83) + buf_set_byte(b, 4117, 84) + buf_set_byte(b, 4118, 61) + buf_set_byte(b, 4119, 80)
         + buf_set_byte(b, 4120, 65) + buf_set_byte(b, 4121, 83) + buf_set_byte(b, 4122, 83) + buf_set_byte(b, 4123, 10) in
  _s != 999999999 ? sys_write(1, b + 4096, 28) : 0;

effect(mmap, write)
fn wr_selftest_fail(b:int, code:int) -> int =
  let _s = buf_set_byte(b, 4096, 70) + buf_set_byte(b, 4097, 65) + buf_set_byte(b, 4098, 73) + buf_set_byte(b, 4099, 76) + buf_set_byte(b, 4100, 32) in
  let _w = _s != 999999999 ? sys_write(1, b + 4096, 5) : 0 in
  let _c = _w != 999999999 ? print_u64(b, 1, code) : 0 in
  let _n = _c != 999999999 ? wr_nl(b, 1) : 0 in
  _n != 999999999 ? 1 : 1;

effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  // 1. parse_ipv4 positive & negative
  let _ip1 = buf_set_byte(b, 256, 49) + buf_set_byte(b, 257, 50) + buf_set_byte(b, 258, 55) + buf_set_byte(b, 259, 46)
           + buf_set_byte(b, 260, 48) + buf_set_byte(b, 261, 46) + buf_set_byte(b, 262, 48) + buf_set_byte(b, 263, 46)
           + buf_set_byte(b, 264, 49) + buf_set_byte(b, 265, 0) in
  let t1 = _ip1 != 999999999 ? (parse_ipv4(b, 256) == 16777343 ? 1 : 0) : 0 in
  let _ip2 = buf_set_byte(b, 256, 50) + buf_set_byte(b, 257, 53) + buf_set_byte(b, 258, 54) + buf_set_byte(b, 259, 46)
           + buf_set_byte(b, 260, 48) + buf_set_byte(b, 261, 46) + buf_set_byte(b, 262, 48) + buf_set_byte(b, 263, 46)
           + buf_set_byte(b, 264, 49) + buf_set_byte(b, 265, 0) in
  let t2 = _ip2 != 999999999 ? (parse_ipv4(b, 256) == -1 ? 1 : 0) : 0 in
  // 2. DNS query build for "a.co" (txid=0x1234=4660): 12 + (1+1+1+2+1) + 4 = 22 bytes
  let _h1 = buf_set_byte(b, 320, 97) + buf_set_byte(b, 321, 46) + buf_set_byte(b, 322, 99) + buf_set_byte(b, 323, 111) + buf_set_byte(b, 324, 0) in
  let qlen = _h1 != 999999999 ? dns_build_a_query(b, 4660, 320, 1024, 512) : 0 in
  let t3 = (qlen == 22 && get_u16(b, 1024) == 4660 && get_u16(b, 1026) == 256 && buf_byte(b, 1036) == 1 && buf_byte(b, 1037) == 97 && buf_byte(b, 1038) == 2) ? 1 : 0 in
  // 3. DNS response parser positive (compression ptr 0xc0 0x0c, A 93.184.216.34)
  let _r1 = mem_copy(b, 1024, 8192, 22) in
  let _r2 = _r1 != 999999999 ? (put_u16(b, 8194, 33152) + put_u16(b, 8198, 1)) : 0 in
  let _r3 = _r2 != 999999999 ? (buf_set_byte(b, 8214, 192) + buf_set_byte(b, 8215, 12)
           + put_u16(b, 8216, 1) + put_u16(b, 8218, 1) + put_u16(b, 8220, 0) + put_u16(b, 8222, 60) + put_u16(b, 8224, 4)
           + buf_set_byte(b, 8226, 93) + buf_set_byte(b, 8227, 184) + buf_set_byte(b, 8228, 216) + buf_set_byte(b, 8229, 34)) : 0 in
  let pok = _r3 != 999999999 ? dns_parse_a_response(b, 8192, 38, 4660, 8400) : 0 in
  let t4 = (pok == 1 && buf_byte(b, 8400) == 93 && buf_byte(b, 8401) == 184 && buf_byte(b, 8402) == 216 && buf_byte(b, 8403) == 34) ? 1 : 0 in
  // 4. DNS response wrong txid rejected
  let t5 = dns_parse_a_response(b, 8192, 38, 4661, 8400) == 0 ? 1 : 0 in
  // 5. DNS compression loop rejected (0xc0 0x0c pointing to itself at offset 12)
  let _lp = put_u16(b, 8300, 4660) + put_u16(b, 8302, 33152) + put_u16(b, 8304, 1) + put_u16(b, 8306, 1) + put_u16(b, 8308, 0) + put_u16(b, 8310, 0)
          + buf_set_byte(b, 8312, 192) + buf_set_byte(b, 8313, 12) + put_u16(b, 8314, 1) + put_u16(b, 8316, 1) in
  let t6 = _lp != 999999999 ? (dns_parse_a_response(b, 8300, 18, 4660, 8400) == 0 ? 1 : 0) : 0 in
  // 6. DER TLV short + indefinite length rejection
  let _d1 = buf_set_byte(b, 8500, 48) + buf_set_byte(b, 8501, 2) + buf_set_byte(b, 8502, 1) + buf_set_byte(b, 8503, 2) in
  let t7 = _d1 != 999999999 ? (der_read_tlv(b, 8500, 4, 8520) == 1 && rd64(b, 8520) == 48 && rd64(b, 8536) == 2 && rd64(b, 8544) == 4 ? 1 : 0) : 0 in
  let _d2 = buf_set_byte(b, 8500, 48) + buf_set_byte(b, 8501, 128) + buf_set_byte(b, 8502, 0) + buf_set_byte(b, 8503, 0) in
  let t8 = _d2 != 999999999 ? (der_read_tlv(b, 8500, 4, 8520) == 0 ? 1 : 0) : 0 in
  // 7. DER time parse: "260101000000Z" (2026-01-01T00:00:00Z = 1767225600)
  let _tm = buf_set_byte(b, 8600, 50) + buf_set_byte(b, 8601, 54) + buf_set_byte(b, 8602, 48) + buf_set_byte(b, 8603, 49)
          + buf_set_byte(b, 8604, 48) + buf_set_byte(b, 8605, 49) + buf_set_byte(b, 8606, 48) + buf_set_byte(b, 8607, 48)
          + buf_set_byte(b, 8608, 48) + buf_set_byte(b, 8609, 48) + buf_set_byte(b, 8610, 48) + buf_set_byte(b, 8611, 48) + buf_set_byte(b, 8612, 90) in
  let t9 = _tm != 999999999 ? (der_parse_time(b, 23, 8600, 13) == 1767225600 ? 1 : 0) : 0 in
  // 8. SAN match positive (*.example.com vs api.EXAMPLE.com) & negative (a.b.example.com)
  let _sp = buf_set_byte(b, 8700, 42) + buf_set_byte(b, 8701, 46) + buf_set_byte(b, 8702, 101) + buf_set_byte(b, 8703, 120)
          + buf_set_byte(b, 8704, 46) + buf_set_byte(b, 8705, 99) + buf_set_byte(b, 8706, 111) + buf_set_byte(b, 8707, 109) in
  let _sh1 = buf_set_byte(b, 8720, 97) + buf_set_byte(b, 8721, 46) + buf_set_byte(b, 8722, 69) + buf_set_byte(b, 8723, 88)
           + buf_set_byte(b, 8724, 46) + buf_set_byte(b, 8725, 99) + buf_set_byte(b, 8726, 111) + buf_set_byte(b, 8727, 109) in
  let _sh2 = buf_set_byte(b, 8740, 97) + buf_set_byte(b, 8741, 46) + buf_set_byte(b, 8742, 98) + buf_set_byte(b, 8743, 46)
           + buf_set_byte(b, 8744, 101) + buf_set_byte(b, 8745, 120) + buf_set_byte(b, 8746, 46) + buf_set_byte(b, 8747, 99) + buf_set_byte(b, 8748, 111) + buf_set_byte(b, 8749, 109) in
  let t10 = (_sp + _sh1 + _sh2) != 999999999 ? (san_hostname_match(b, 8700, 8, 8720, 8) == 1 && san_hostname_match(b, 8700, 8, 8740, 10) == 0 ? 1 : 0) : 0 in
  let sum = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 in
  sum == 10 ? (let _ok = wr_selftest_ok(b) in _ok != 999999999 ? 0 : 0) : wr_selftest_fail(b, sum);

effect(mmap, write)
fn wr_usage(b:int) -> int =
  // "usage: --selftest | --parse-ipv4 <ip> | --dns-query-hex <txid> <host> | --san-match <pat> <host> | --der-time-unix <17|18> <str>\n"
  let _c = buf_set_byte(b, 4096, 117) + buf_set_byte(b, 4097, 115) + buf_set_byte(b, 4098, 97) + buf_set_byte(b, 4099, 103)
         + buf_set_byte(b, 4100, 101) + buf_set_byte(b, 4101, 58) + buf_set_byte(b, 4102, 32) + buf_set_byte(b, 4103, 103)
         + buf_set_byte(b, 4104, 115) + buf_set_byte(b, 4105, 95) + buf_set_byte(b, 4106, 100) + buf_set_byte(b, 4107, 110)
         + buf_set_byte(b, 4108, 115) + buf_set_byte(b, 4109, 95) + buf_set_byte(b, 4110, 120) + buf_set_byte(b, 4111, 53)
         + buf_set_byte(b, 4112, 48) + buf_set_byte(b, 4113, 57) + buf_set_byte(b, 4114, 95) + buf_set_byte(b, 4115, 99)
         + buf_set_byte(b, 4116, 111) + buf_set_byte(b, 4117, 114) + buf_set_byte(b, 4118, 101) + buf_set_byte(b, 4119, 10) in
  _c != 999999999 ? sys_write(2, b + 4096, 24) : 0;

effect(mmap, write)
fn dispatch(b:int, argc:int) -> int =
  argc < 2 ? (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2) : (
    let l1 = argv_len(b, 1) in
    let r0 = (l1 == 10 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 9) == 116 && argc == 2) ? cmd_selftest(b) : -1 in
    let r1 = r0 >= 0 ? r0 : ((l1 == 12 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 112 && cli_argv_byte(1, 8) == 105 && cli_argv_byte(1, 11) == 52 && argc == 3) ? cmd_parse_ipv4(b) : -1) in
    let r2 = r1 >= 0 ? r1 : ((l1 == 15 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 100 && cli_argv_byte(1, 6) == 113 && cli_argv_byte(1, 14) == 120 && argc == 4) ? cmd_dns_query_hex(b) : -1) in
    let r3 = r2 >= 0 ? r2 : ((l1 == 11 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 10) == 104 && argc == 4) ? cmd_san_match(b) : -1) in
    let r4 = r3 >= 0 ? r3 : ((l1 == 15 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 2) == 100 && cli_argv_byte(1, 6) == 116 && cli_argv_byte(1, 14) == 120 && argc == 4) ? cmd_der_time(b) : -1) in
    r4 >= 0 ? r4 : (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2)
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(32768) in
  dispatch(b, cli_argc() + argc_dummy - argc_dummy);
