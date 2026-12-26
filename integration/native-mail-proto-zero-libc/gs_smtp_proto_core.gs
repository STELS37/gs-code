// Pure-GS zero-libc SMTP protocol/validation/base64/probe core.
// Covers CLI error parity, --probe-tcp, --parse-reply, --b64-enc, --validate-req, and --selftest.
// Note: --loopback-selftest requires sys_getsockname (absent from gs_driver_p3.c); C binary retained.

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
fn buf_zero_step(b:int, _k:int) -> int =
  let i = rd64(b, 232) in
  let n = rd64(b, 224) in
  i >= n ? b : (
    let _c = buf_set_byte(b, rd64(b, 216) + i, 0) in
    let _n = wr64(b, 232, i + 1) in
    (_c + _n) != 999999999 ? b : b
  );

effect(mmap)
fn buf_zero(b:int, off:int, n:int) -> int =
  let _z = wr64(b, 216, off) + wr64(b, 224, n) + wr64(b, 232, 0) in
  let _b = _z != 999999999 ? iterate(buf_zero_step, n, b) : b in
  (_b & 0);

effect(mmap)
fn set_bytes_step(b:int, _k:int) -> int =
  let i = rd64(b, 232) in
  let n = rd64(b, 224) in
  i >= n ? b : (
    let _c = buf_set_byte(b, rd64(b, 216) + i, rd64(b, 208)) in
    let _n = wr64(b, 232, i + 1) in
    (_c + _n) != 999999999 ? b : b
  );

effect(mmap)
fn set_bytes(b:int, off:int, n:int, val:int) -> int =
  let _z = wr64(b, 208, val) + wr64(b, 216, off) + wr64(b, 224, n) + wr64(b, 232, 0) in
  let _b = _z != 999999999 ? iterate(set_bytes_step, n, b) : b in
  let _e = buf_set_byte(_b, off + n, 0) in
  _e != 999999999 ? n : n;

effect(mmap)
fn argv_len_step(b:int, _k:int) -> int =
  rd64(b, 184) != 0 ? b : (
    let l = rd64(b, 192) in
    cli_argv_byte(rd64(b, 200), l) == 0
      ? (wr64(b, 184, 1) != 999999999 ? b : b)
      : (wr64(b, 192, l + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn argv_len(b:int, idx:int) -> int =
  let _z = wr64(b, 184, 0) + wr64(b, 192, 0) + wr64(b, 200, idx) in
  let _b = _z != 999999999 ? iterate(argv_len_step, 512, b) : b in
  rd64(_b, 192);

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

effect(mmap)
fn cstr_len_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    buf_byte(b, rd64(b, 16) + i) == 0
      ? (wr64(b, 0, 1) != 999999999 ? b : b)
      : (wr64(b, 8, i + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn cstr_len(b:int, off:int) -> int =
  let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, off) in
  let _b = _z != 999999999 ? iterate(cstr_len_step, 512, b) : b in
  rd64(_b, 8);

effect(mmap)
fn has_ctl_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    let ch = buf_byte(b, rd64(b, 16) + i) in
    ch == 0 ? (wr64(b, 0, 1) != 999999999 ? b : b) : (
      (i >= rd64(b, 24) || ch < 32 || ch == 127)
        ? ((wr64(b, 136, 1) + wr64(b, 0, 1)) != 999999999 ? b : b)
        : (wr64(b, 8, i + 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn has_crlf_or_ctl(b:int, off:int, maxlen:int) -> int =
  let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, off) + wr64(b, 24, maxlen) + wr64(b, 136, 0) in
  let _b = _z != 999999999 ? iterate(has_ctl_step, 512, b) : b in
  rd64(_b, 136);

effect(mmap)
fn mail_tok_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    let ch = buf_byte(b, rd64(b, 16) + i) in
    ch == 0 ? (wr64(b, 0, 1) != 999999999 ? b : b) : (
      (ch == 32 || ch == 60 || ch == 62)
        ? ((wr64(b, 136, 0) + wr64(b, 0, 1)) != 999999999 ? b : b)
        : (wr64(b, 8, i + 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn mail_token_ok(b:int, off:int, maxlen:int) -> int =
  buf_byte(b, off) == 0 ? 0 : (
    has_crlf_or_ctl(b, off, maxlen) != 0 ? 0 : (
      let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, off) + wr64(b, 136, 1) in
      let _b = _z != 999999999 ? iterate(mail_tok_step, 512, b) : b in
      rd64(_b, 136)
    )
  );

effect(mmap)
fn imap_str_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    let ch = buf_byte(b, rd64(b, 16) + i) in
    ch == 0 ? (wr64(b, 0, 1) != 999999999 ? b : b) : (
      (ch == 34 || ch == 92)
        ? ((wr64(b, 136, 0) + wr64(b, 0, 1)) != 999999999 ? b : b)
        : (wr64(b, 8, i + 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn imap_str_ok(b:int, off:int, maxlen:int) -> int =
  buf_byte(b, off) == 0 ? 0 : (
    has_crlf_or_ctl(b, off, maxlen) != 0 ? 0 : (
      let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, off) + wr64(b, 136, 1) in
      let _b = _z != 999999999 ? iterate(imap_str_step, 512, b) : b in
      rd64(_b, 136)
    )
  );

effect(mmap)
fn parse_u16_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    let acc = rd64(b, 144) in
    let ch = buf_byte(b, rd64(b, 16) + i) in
    ch == 0 ? (
      let ok = (i > 0 && acc >= 1 && acc <= 65535) ? acc : -1 in
      (wr64(b, 136, ok) + wr64(b, 0, 1)) != 999999999 ? b : b
    ) : (
      (ch < 48 || ch > 57) ? ((wr64(b, 136, -1) + wr64(b, 0, 1)) != 999999999 ? b : b) : (
        let nv = acc * 10 + (ch - 48) in
        nv > 65535
          ? ((wr64(b, 136, -1) + wr64(b, 0, 1)) != 999999999 ? b : b)
          : ((wr64(b, 144, nv) + wr64(b, 8, i + 1)) != 999999999 ? b : b)
      )
    )
  );

effect(mmap)
fn parse_u16(b:int, off:int) -> int =
  let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, off) + wr64(b, 144, 0) + wr64(b, 136, -1) in
  let _b = _z != 999999999 ? iterate(parse_u16_step, 32, b) : b in
  rd64(_b, 136);

effect(mmap)
fn parse_ipv4_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    let octs = rd64(b, 64) in
    let val = rd64(b, 56) in
    let digs = rd64(b, 72) in
    let ch = buf_byte(b, rd64(b, 16) + i) in
    ch == 0 ? (
      (octs == 3 && digs > 0 && val <= 255) ? (
        let _w = buf_set_byte(b, rd64(b, 32) + 3, val) in
        let _r = wr64(b, 136, 1) + wr64(b, 0, 1) in
        (_w + _r) != 999999999 ? b : b
      ) : ((wr64(b, 136, 0) + wr64(b, 0, 1)) != 999999999 ? b : b)
    ) : (
      ch == 46 ? (
        (octs < 3 && digs > 0 && val <= 255) ? (
          let _w = buf_set_byte(b, rd64(b, 32) + octs, val) in
          let _r = wr64(b, 64, octs + 1) + wr64(b, 56, 0) + wr64(b, 72, 0) + wr64(b, 8, i + 1) in
          (_w + _r) != 999999999 ? b : b
        ) : ((wr64(b, 136, 0) + wr64(b, 0, 1)) != 999999999 ? b : b)
      ) : (
        (ch < 48 || ch > 57 || digs >= 3)
          ? ((wr64(b, 136, 0) + wr64(b, 0, 1)) != 999999999 ? b : b)
          : (
            let nv = val * 10 + (ch - 48) in
            nv > 255
              ? ((wr64(b, 136, 0) + wr64(b, 0, 1)) != 999999999 ? b : b)
              : ((wr64(b, 56, nv) + wr64(b, 72, digs + 1) + wr64(b, 8, i + 1)) != 999999999 ? b : b)
          )
      )
    )
  );

effect(mmap)
fn parse_ipv4_be(b:int, off:int, out:int) -> int =
  let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, off) + wr64(b, 32, out) + wr64(b, 56, 0) + wr64(b, 64, 0) + wr64(b, 72, 0) + wr64(b, 136, 0) in
  let _b = _z != 999999999 ? iterate(parse_ipv4_step, 64, b) : b in
  rd64(_b, 136);

effect(mmap, net_tcp, close)
fn tcp_connect_raw(b:int, ip_off:int, port:int) -> int =
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? -1 : (
    let sa = 16384 in
    let _z = buf_zero(b, sa, 16) in
    let _s0 = buf_set_byte(b, sa + 0, 2) in
    let _s1 = buf_set_byte(b, sa + 1, 0) in
    let _s2 = buf_set_byte(b, sa + 2, (port >> 8) & 255) in
    let _s3 = buf_set_byte(b, sa + 3, port & 255) in
    let _s4 = buf_set_byte(b, sa + 4, buf_byte(b, ip_off + 0)) in
    let _s5 = buf_set_byte(b, sa + 5, buf_byte(b, ip_off + 1)) in
    let _s6 = buf_set_byte(b, sa + 6, buf_byte(b, ip_off + 2)) in
    let _s7 = buf_set_byte(b, sa + 7, buf_byte(b, ip_off + 3)) in
    let cr = sys_connect(fd, b + sa + (_z + _s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7) * 0, 16) in
    cr < 0 ? (let _cl = sys_close(fd) in _cl != 999999999 ? -1 : -1) : fd
  );

effect(mmap)
fn b64_char(v:int) -> int =
  v < 26 ? (65 + v) : (
    v < 52 ? (97 + v - 26) : (
      v < 62 ? (48 + v - 52) : (v == 62 ? 43 : 47)
    )
  );

effect(mmap)
fn b64_enc_step(b:int, _k:int) -> int =
  let i = rd64(b, 8) in
  let in_len = rd64(b, 88) in
  i >= in_len ? b : (
    let in_off = rd64(b, 80) in
    let out_off = rd64(b, 96) in
    let o = rd64(b, 104) in
    let b0 = buf_byte(b, in_off + i) in
    let b1 = (i + 1 < in_len) ? buf_byte(b, in_off + i + 1) : 0 in
    let b2 = (i + 2 < in_len) ? buf_byte(b, in_off + i + 2) : 0 in
    let n = (b0 << 16) | (b1 << 8) | b2 in
    let _c0 = buf_set_byte(b, out_off + o + 0, b64_char((n >> 18) & 63)) in
    let _c1 = buf_set_byte(b, out_off + o + 1, b64_char((n >> 12) & 63)) in
    let _c2 = buf_set_byte(b, out_off + o + 2, (i + 1 < in_len) ? b64_char((n >> 6) & 63) : 61) in
    let _c3 = buf_set_byte(b, out_off + o + 3, (i + 2 < in_len) ? b64_char(n & 63) : 61) in
    let _u = wr64(b, 8, i + 3) + wr64(b, 104, o + 4) in
    (_c0 + _c1 + _c2 + _c3 + _u) != 999999999 ? b : b
  );

effect(mmap)
fn b64_enc(b:int, in_off:int, in_len:int, out_off:int) -> int =
  let _z = wr64(b, 8, 0) + wr64(b, 80, in_off) + wr64(b, 88, in_len) + wr64(b, 96, out_off) + wr64(b, 104, 0) in
  let _b = _z != 999999999 ? iterate(b64_enc_step, 128, b) : b in
  let o = rd64(_b, 104) in
  let _e = buf_set_byte(_b, out_off + o, 0) in
  _e != 999999999 ? o : o;

effect(mmap)
fn u32_rev_step(b:int, _k:int) -> int =
  rd64(b, 240) != 0 ? b : (
    let v = rd64(b, 248) in
    let l = rd64(b, 256) in
    v == 0 ? (
      l == 0
        ? ((buf_set_byte(b, rd64(b, 264), 48) + wr64(b, 256, 1) + wr64(b, 240, 1)) != 999999999 ? b : b)
        : (wr64(b, 240, 1) != 999999999 ? b : b)
    ) : (
      let _c = buf_set_byte(b, rd64(b, 264) + l, 48 + (v % 10)) in
      let _u = wr64(b, 248, v / 10) + wr64(b, 256, l + 1) in
      (_c + _u) != 999999999 ? b : b
    )
  );

effect(mmap)
fn rev_step(b:int, _k:int) -> int =
  let i = rd64(b, 8) in
  let l = rd64(b, 120) in
  i >= l ? b : (
    let _c = buf_set_byte(b, rd64(b, 48) + i, buf_byte(b, rd64(b, 112) + l - 1 - i)) in
    let _u = wr64(b, 8, i + 1) in
    (_c + _u) != 999999999 ? b : b
  );

effect(mmap, write)
fn print_u32(b:int, fd:int, v:int) -> int =
  let _z = wr64(b, 240, 0) + wr64(b, 248, v) + wr64(b, 256, 0) + wr64(b, 264, 8192) in
  let _b1 = _z != 999999999 ? iterate(u32_rev_step, 24, b) : b in
  let n = rd64(_b1, 256) in
  let _z2 = wr64(_b1, 8, 0) + wr64(_b1, 112, 8192) + wr64(_b1, 48, 8256) + wr64(_b1, 120, n) in
  let _b2 = _z2 != 999999999 ? iterate(rev_step, n, _b1) : _b1 in
  sys_write(fd, _b2 + 8256, n);

effect(mmap, write)
fn print_i32(b:int, fd:int, v:int) -> int =
  v < 0 ? (
    let _m = buf_set_byte(b, 8255, 45) in
    let _w = sys_write(fd, b + 8255 + (_m & 0), 1) in
    _w != 999999999 ? print_u32(b, fd, 0 - v) : 0
  ) : print_u32(b, fd, v);

effect(mmap)
fn eq_lit_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    let l = rd64(b, 120) in
    i >= l ? (
      let ok = buf_byte(b, rd64(b, 16) + i) == 0 ? 1 : 0 in
      (wr64(b, 136, ok) + wr64(b, 0, 1)) != 999999999 ? b : b
    ) : (
      buf_byte(b, rd64(b, 16) + i) == buf_byte(b, rd64(b, 128) + i)
        ? (wr64(b, 8, i + 1) != 999999999 ? b : b)
        : ((wr64(b, 136, 0) + wr64(b, 0, 1)) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn buf_eq_lit(b:int, off:int, len:int, lit_off:int) -> int =
  let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, off) + wr64(b, 120, len) + wr64(b, 128, lit_off) + wr64(b, 136, 0) in
  let _b = _z != 999999999 ? iterate(eq_lit_step, len + 1, b) : b in
  rd64(_b, 136);

effect(mmap, net_tcp, close)
fn cmd_probe_tcp(b:int) -> int =
  let _l1 = copy_argv(b, 2, 12288, 63) in
  let _l2 = copy_argv(b, 3, 12352, 15) in
  let ok_ip = parse_ipv4_be(b, 12288 + (_l1 & 0), 12400) in
  let port = parse_u16(b, 12352 + (_l2 & 0)) in
  (ok_ip == 0 || port < 1) ? 2 : (
    let fd = tcp_connect_raw(b, 12400, port) in
    fd < 0 ? 4 : (let _cl = sys_close(fd) in _cl != 999999999 ? 0 : 0)
  );

effect(mmap, write)
fn wr_usage(b:int) -> int =
  let _s0 = buf_set_byte(b, 4096, 117) in
  let _s1 = buf_set_byte(b, 4097, 115) in
  let _s2 = buf_set_byte(b, 4098, 97) in
  let _s3 = buf_set_byte(b, 4099, 103) in
  let _s4 = buf_set_byte(b, 4100, 101) in
  let _s5 = buf_set_byte(b, 4101, 58) in
  let _s6 = buf_set_byte(b, 4102, 32) in
  let _s7 = buf_set_byte(b, 4103, 103) in
  let _s8 = buf_set_byte(b, 4104, 115) in
  let _s9 = buf_set_byte(b, 4105, 95) in
  let _s10 = buf_set_byte(b, 4106, 115) in
  let _s11 = buf_set_byte(b, 4107, 109) in
  let _s12 = buf_set_byte(b, 4108, 116) in
  let _s13 = buf_set_byte(b, 4109, 112) in
  let _s14 = buf_set_byte(b, 4110, 95) in
  let _s15 = buf_set_byte(b, 4111, 112) in
  let _s16 = buf_set_byte(b, 4112, 114) in
  let _s17 = buf_set_byte(b, 4113, 111) in
  let _s18 = buf_set_byte(b, 4114, 116) in
  let _s19 = buf_set_byte(b, 4115, 111) in
  let _s20 = buf_set_byte(b, 4116, 95) in
  let _s21 = buf_set_byte(b, 4117, 99) in
  let _s22 = buf_set_byte(b, 4118, 111) in
  let _s23 = buf_set_byte(b, 4119, 114) in
  let _s24 = buf_set_byte(b, 4120, 101) in
  let _s25 = buf_set_byte(b, 4121, 46) in
  let _s26 = buf_set_byte(b, 4122, 101) in
  let _s27 = buf_set_byte(b, 4123, 108) in
  let _s28 = buf_set_byte(b, 4124, 102) in
  let _s29 = buf_set_byte(b, 4125, 32) in
  let _s30 = buf_set_byte(b, 4126, 45) in
  let _s31 = buf_set_byte(b, 4127, 45) in
  let _s32 = buf_set_byte(b, 4128, 115) in
  let _s33 = buf_set_byte(b, 4129, 101) in
  let _s34 = buf_set_byte(b, 4130, 108) in
  let _s35 = buf_set_byte(b, 4131, 102) in
  let _s36 = buf_set_byte(b, 4132, 116) in
  let _s37 = buf_set_byte(b, 4133, 101) in
  let _s38 = buf_set_byte(b, 4134, 115) in
  let _s39 = buf_set_byte(b, 4135, 116) in
  let _s40 = buf_set_byte(b, 4136, 32) in
  let _s41 = buf_set_byte(b, 4137, 124) in
  let _s42 = buf_set_byte(b, 4138, 32) in
  let _s43 = buf_set_byte(b, 4139, 45) in
  let _s44 = buf_set_byte(b, 4140, 45) in
  let _s45 = buf_set_byte(b, 4141, 112) in
  let _s46 = buf_set_byte(b, 4142, 114) in
  let _s47 = buf_set_byte(b, 4143, 111) in
  let _s48 = buf_set_byte(b, 4144, 98) in
  let _s49 = buf_set_byte(b, 4145, 101) in
  let _s50 = buf_set_byte(b, 4146, 45) in
  let _s51 = buf_set_byte(b, 4147, 116) in
  let _s52 = buf_set_byte(b, 4148, 99) in
  let _s53 = buf_set_byte(b, 4149, 112) in
  let _s54 = buf_set_byte(b, 4150, 32) in
  let _s55 = buf_set_byte(b, 4151, 60) in
  let _s56 = buf_set_byte(b, 4152, 105) in
  let _s57 = buf_set_byte(b, 4153, 112) in
  let _s58 = buf_set_byte(b, 4154, 62) in
  let _s59 = buf_set_byte(b, 4155, 32) in
  let _s60 = buf_set_byte(b, 4156, 60) in
  let _s61 = buf_set_byte(b, 4157, 112) in
  let _s62 = buf_set_byte(b, 4158, 111) in
  let _s63 = buf_set_byte(b, 4159, 114) in
  let _s64 = buf_set_byte(b, 4160, 116) in
  let _s65 = buf_set_byte(b, 4161, 62) in
  let _s66 = buf_set_byte(b, 4162, 32) in
  let _s67 = buf_set_byte(b, 4163, 124) in
  let _s68 = buf_set_byte(b, 4164, 32) in
  let _s69 = buf_set_byte(b, 4165, 45) in
  let _s70 = buf_set_byte(b, 4166, 45) in
  let _s71 = buf_set_byte(b, 4167, 112) in
  let _s72 = buf_set_byte(b, 4168, 97) in
  let _s73 = buf_set_byte(b, 4169, 114) in
  let _s74 = buf_set_byte(b, 4170, 115) in
  let _s75 = buf_set_byte(b, 4171, 101) in
  let _s76 = buf_set_byte(b, 4172, 45) in
  let _s77 = buf_set_byte(b, 4173, 114) in
  let _s78 = buf_set_byte(b, 4174, 101) in
  let _s79 = buf_set_byte(b, 4175, 112) in
  let _s80 = buf_set_byte(b, 4176, 108) in
  let _s81 = buf_set_byte(b, 4177, 121) in
  let _s82 = buf_set_byte(b, 4178, 32) in
  let _s83 = buf_set_byte(b, 4179, 60) in
  let _s84 = buf_set_byte(b, 4180, 108) in
  let _s85 = buf_set_byte(b, 4181, 105) in
  let _s86 = buf_set_byte(b, 4182, 110) in
  let _s87 = buf_set_byte(b, 4183, 101) in
  let _s88 = buf_set_byte(b, 4184, 62) in
  let _s89 = buf_set_byte(b, 4185, 32) in
  let _s90 = buf_set_byte(b, 4186, 124) in
  let _s91 = buf_set_byte(b, 4187, 32) in
  let _s92 = buf_set_byte(b, 4188, 45) in
  let _s93 = buf_set_byte(b, 4189, 45) in
  let _s94 = buf_set_byte(b, 4190, 98) in
  let _s95 = buf_set_byte(b, 4191, 54) in
  let _s96 = buf_set_byte(b, 4192, 52) in
  let _s97 = buf_set_byte(b, 4193, 45) in
  let _s98 = buf_set_byte(b, 4194, 101) in
  let _s99 = buf_set_byte(b, 4195, 110) in
  let _s100 = buf_set_byte(b, 4196, 99) in
  let _s101 = buf_set_byte(b, 4197, 32) in
  let _s102 = buf_set_byte(b, 4198, 60) in
  let _s103 = buf_set_byte(b, 4199, 115) in
  let _s104 = buf_set_byte(b, 4200, 116) in
  let _s105 = buf_set_byte(b, 4201, 114) in
  let _s106 = buf_set_byte(b, 4202, 62) in
  let _s107 = buf_set_byte(b, 4203, 32) in
  let _s108 = buf_set_byte(b, 4204, 124) in
  let _s109 = buf_set_byte(b, 4205, 32) in
  let _s110 = buf_set_byte(b, 4206, 45) in
  let _s111 = buf_set_byte(b, 4207, 45) in
  let _s112 = buf_set_byte(b, 4208, 118) in
  let _s113 = buf_set_byte(b, 4209, 97) in
  let _s114 = buf_set_byte(b, 4210, 108) in
  let _s115 = buf_set_byte(b, 4211, 105) in
  let _s116 = buf_set_byte(b, 4212, 100) in
  let _s117 = buf_set_byte(b, 4213, 97) in
  let _s118 = buf_set_byte(b, 4214, 116) in
  let _s119 = buf_set_byte(b, 4215, 101) in
  let _s120 = buf_set_byte(b, 4216, 45) in
  let _s121 = buf_set_byte(b, 4217, 114) in
  let _s122 = buf_set_byte(b, 4218, 101) in
  let _s123 = buf_set_byte(b, 4219, 113) in
  let _s124 = buf_set_byte(b, 4220, 32) in
  let _s125 = buf_set_byte(b, 4221, 60) in
  let _s126 = buf_set_byte(b, 4222, 101) in
  let _s127 = buf_set_byte(b, 4223, 104) in
  let _s128 = buf_set_byte(b, 4224, 108) in
  let _s129 = buf_set_byte(b, 4225, 111) in
  let _s130 = buf_set_byte(b, 4226, 62) in
  let _s131 = buf_set_byte(b, 4227, 32) in
  let _s132 = buf_set_byte(b, 4228, 60) in
  let _s133 = buf_set_byte(b, 4229, 102) in
  let _s134 = buf_set_byte(b, 4230, 114) in
  let _s135 = buf_set_byte(b, 4231, 111) in
  let _s136 = buf_set_byte(b, 4232, 109) in
  let _s137 = buf_set_byte(b, 4233, 62) in
  let _s138 = buf_set_byte(b, 4234, 32) in
  let _s139 = buf_set_byte(b, 4235, 60) in
  let _s140 = buf_set_byte(b, 4236, 116) in
  let _s141 = buf_set_byte(b, 4237, 111) in
  let _s142 = buf_set_byte(b, 4238, 62) in
  let _s143 = buf_set_byte(b, 4239, 32) in
  let _s144 = buf_set_byte(b, 4240, 60) in
  let _s145 = buf_set_byte(b, 4241, 97) in
  let _s146 = buf_set_byte(b, 4242, 117) in
  let _s147 = buf_set_byte(b, 4243, 116) in
  let _s148 = buf_set_byte(b, 4244, 104) in
  let _s149 = buf_set_byte(b, 4245, 95) in
  let _s150 = buf_set_byte(b, 4246, 109) in
  let _s151 = buf_set_byte(b, 4247, 111) in
  let _s152 = buf_set_byte(b, 4248, 100) in
  let _s153 = buf_set_byte(b, 4249, 101) in
  let _s154 = buf_set_byte(b, 4250, 62) in
  let _s155 = buf_set_byte(b, 4251, 32) in
  let _s156 = buf_set_byte(b, 4252, 60) in
  let _s157 = buf_set_byte(b, 4253, 117) in
  let _s158 = buf_set_byte(b, 4254, 115) in
  let _s159 = buf_set_byte(b, 4255, 101) in
  let _s160 = buf_set_byte(b, 4256, 114) in
  let _s161 = buf_set_byte(b, 4257, 62) in
  let _s162 = buf_set_byte(b, 4258, 32) in
  let _s163 = buf_set_byte(b, 4259, 60) in
  let _s164 = buf_set_byte(b, 4260, 112) in
  let _s165 = buf_set_byte(b, 4261, 97) in
  let _s166 = buf_set_byte(b, 4262, 115) in
  let _s167 = buf_set_byte(b, 4263, 115) in
  let _s168 = buf_set_byte(b, 4264, 62) in
  let _s169 = buf_set_byte(b, 4265, 10) in
  sys_write(2, b + 4096 + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27 + _s28 + _s29 + _s30 + _s31 + _s32 + _s33 + _s34 + _s35 + _s36 + _s37 + _s38 + _s39 + _s40 + _s41 + _s42 + _s43 + _s44 + _s45 + _s46 + _s47 + _s48 + _s49 + _s50 + _s51 + _s52 + _s53 + _s54 + _s55 + _s56 + _s57 + _s58 + _s59 + _s60 + _s61 + _s62 + _s63 + _s64 + _s65 + _s66 + _s67 + _s68 + _s69 + _s70 + _s71 + _s72 + _s73 + _s74 + _s75 + _s76 + _s77 + _s78 + _s79 + _s80 + _s81 + _s82 + _s83 + _s84 + _s85 + _s86 + _s87 + _s88 + _s89 + _s90 + _s91 + _s92 + _s93 + _s94 + _s95 + _s96 + _s97 + _s98 + _s99 + _s100 + _s101 + _s102 + _s103 + _s104 + _s105 + _s106 + _s107 + _s108 + _s109 + _s110 + _s111 + _s112 + _s113 + _s114 + _s115 + _s116 + _s117 + _s118 + _s119 + _s120 + _s121 + _s122 + _s123 + _s124 + _s125 + _s126 + _s127 + _s128 + _s129 + _s130 + _s131 + _s132 + _s133 + _s134 + _s135 + _s136 + _s137 + _s138 + _s139 + _s140 + _s141 + _s142 + _s143 + _s144 + _s145 + _s146 + _s147 + _s148 + _s149 + _s150 + _s151 + _s152 + _s153 + _s154 + _s155 + _s156 + _s157 + _s158 + _s159 + _s160 + _s161 + _s162 + _s163 + _s164 + _s165 + _s166 + _s167 + _s168 + _s169) * 0, 170);

effect(mmap, write)
fn wr_selftest_hdr(b:int) -> int =
  let _s0 = buf_set_byte(b, 4608, 71) in
  let _s1 = buf_set_byte(b, 4609, 83) in
  let _s2 = buf_set_byte(b, 4610, 95) in
  let _s3 = buf_set_byte(b, 4611, 83) in
  let _s4 = buf_set_byte(b, 4612, 77) in
  let _s5 = buf_set_byte(b, 4613, 84) in
  let _s6 = buf_set_byte(b, 4614, 80) in
  let _s7 = buf_set_byte(b, 4615, 95) in
  let _s8 = buf_set_byte(b, 4616, 80) in
  let _s9 = buf_set_byte(b, 4617, 82) in
  let _s10 = buf_set_byte(b, 4618, 79) in
  let _s11 = buf_set_byte(b, 4619, 84) in
  let _s12 = buf_set_byte(b, 4620, 79) in
  let _s13 = buf_set_byte(b, 4621, 95) in
  let _s14 = buf_set_byte(b, 4622, 67) in
  let _s15 = buf_set_byte(b, 4623, 79) in
  let _s16 = buf_set_byte(b, 4624, 82) in
  let _s17 = buf_set_byte(b, 4625, 69) in
  let _s18 = buf_set_byte(b, 4626, 95) in
  let _s19 = buf_set_byte(b, 4627, 83) in
  let _s20 = buf_set_byte(b, 4628, 69) in
  let _s21 = buf_set_byte(b, 4629, 76) in
  let _s22 = buf_set_byte(b, 4630, 70) in
  let _s23 = buf_set_byte(b, 4631, 84) in
  let _s24 = buf_set_byte(b, 4632, 69) in
  let _s25 = buf_set_byte(b, 4633, 83) in
  let _s26 = buf_set_byte(b, 4634, 84) in
  let _s27 = buf_set_byte(b, 4635, 61) in
  sys_write(1, b + 4608 + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27) * 0, 28);

effect(mmap, write)
fn wr_pass_word(b:int) -> int =
  let _s0 = buf_set_byte(b, 4640, 80) in
  let _s1 = buf_set_byte(b, 4641, 65) in
  let _s2 = buf_set_byte(b, 4642, 83) in
  let _s3 = buf_set_byte(b, 4643, 83) in
  sys_write(1, b + 4640 + (_s0 + _s1 + _s2 + _s3) * 0, 4);

effect(mmap, write)
fn wr_fail_word(b:int) -> int =
  let _s0 = buf_set_byte(b, 4656, 70) in
  let _s1 = buf_set_byte(b, 4657, 65) in
  let _s2 = buf_set_byte(b, 4658, 73) in
  let _s3 = buf_set_byte(b, 4659, 76) in
  sys_write(1, b + 4656 + (_s0 + _s1 + _s2 + _s3) * 0, 4);

effect(mmap, write)
fn wr_pass_kv(b:int) -> int =
  let _s0 = buf_set_byte(b, 4672, 32) in
  let _s1 = buf_set_byte(b, 4673, 112) in
  let _s2 = buf_set_byte(b, 4674, 97) in
  let _s3 = buf_set_byte(b, 4675, 115) in
  let _s4 = buf_set_byte(b, 4676, 115) in
  let _s5 = buf_set_byte(b, 4677, 61) in
  sys_write(1, b + 4672 + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5) * 0, 6);

effect(mmap, write)
fn wr_fail_kv(b:int) -> int =
  let _s0 = buf_set_byte(b, 4688, 32) in
  let _s1 = buf_set_byte(b, 4689, 102) in
  let _s2 = buf_set_byte(b, 4690, 97) in
  let _s3 = buf_set_byte(b, 4691, 105) in
  let _s4 = buf_set_byte(b, 4692, 108) in
  let _s5 = buf_set_byte(b, 4693, 61) in
  sys_write(1, b + 4688 + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5) * 0, 6);

effect(mmap, write)
fn wr_nl(b:int) -> int =
  let _s0 = buf_set_byte(b, 4704, 10) in
  sys_write(1, b + 4704 + (_s0) * 0, 1);

effect(mmap, write)
fn wr_sp(b:int) -> int =
  let _s0 = buf_set_byte(b, 4720, 32) in
  sys_write(1, b + 4720 + (_s0) * 0, 1);

effect(mmap)
fn set_s_250_ok(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 50) in
  let _s1 = buf_set_byte(b, off + 1, 53) in
  let _s2 = buf_set_byte(b, off + 2, 48) in
  let _s3 = buf_set_byte(b, off + 3, 32) in
  let _s4 = buf_set_byte(b, off + 4, 79) in
  let _s5 = buf_set_byte(b, off + 5, 75) in
  let _end = buf_set_byte(b, off + 6, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _end) != 999999999 ? 6 : 6;

effect(mmap)
fn set_s_250_st(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 50) in
  let _s1 = buf_set_byte(b, off + 1, 53) in
  let _s2 = buf_set_byte(b, off + 2, 48) in
  let _s3 = buf_set_byte(b, off + 3, 45) in
  let _s4 = buf_set_byte(b, off + 4, 83) in
  let _s5 = buf_set_byte(b, off + 5, 84) in
  let _s6 = buf_set_byte(b, off + 6, 65) in
  let _s7 = buf_set_byte(b, off + 7, 82) in
  let _s8 = buf_set_byte(b, off + 8, 84) in
  let _s9 = buf_set_byte(b, off + 9, 84) in
  let _s10 = buf_set_byte(b, off + 10, 76) in
  let _s11 = buf_set_byte(b, off + 11, 83) in
  let _end = buf_set_byte(b, off + 12, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _end) != 999999999 ? 12 : 12;

effect(mmap)
fn set_s_535(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 53) in
  let _s1 = buf_set_byte(b, off + 1, 51) in
  let _s2 = buf_set_byte(b, off + 2, 53) in
  let _end = buf_set_byte(b, off + 3, 0) in
  (_s0 + _s1 + _s2 + _end) != 999999999 ? 3 : 3;

effect(mmap)
fn set_s_2x0(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 50) in
  let _s1 = buf_set_byte(b, off + 1, 88) in
  let _s2 = buf_set_byte(b, off + 2, 48) in
  let _s3 = buf_set_byte(b, off + 3, 32) in
  let _s4 = buf_set_byte(b, off + 4, 98) in
  let _s5 = buf_set_byte(b, off + 5, 97) in
  let _s6 = buf_set_byte(b, off + 6, 100) in
  let _end = buf_set_byte(b, off + 7, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _end) != 999999999 ? 7 : 7;

effect(mmap)
fn set_s_199(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 49) in
  let _s1 = buf_set_byte(b, off + 1, 57) in
  let _s2 = buf_set_byte(b, off + 2, 57) in
  let _s3 = buf_set_byte(b, off + 3, 32) in
  let _s4 = buf_set_byte(b, off + 4, 108) in
  let _s5 = buf_set_byte(b, off + 5, 111) in
  let _s6 = buf_set_byte(b, off + 6, 119) in
  let _end = buf_set_byte(b, off + 7, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _end) != 999999999 ? 7 : 7;

effect(mmap)
fn set_s_250c(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 50) in
  let _s1 = buf_set_byte(b, off + 1, 53) in
  let _s2 = buf_set_byte(b, off + 2, 48) in
  let _s3 = buf_set_byte(b, off + 3, 58) in
  let _s4 = buf_set_byte(b, off + 4, 98) in
  let _s5 = buf_set_byte(b, off + 5, 97) in
  let _s6 = buf_set_byte(b, off + 6, 100) in
  let _s7 = buf_set_byte(b, off + 7, 115) in
  let _s8 = buf_set_byte(b, off + 8, 101) in
  let _s9 = buf_set_byte(b, off + 9, 112) in
  let _end = buf_set_byte(b, off + 10, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _end) != 999999999 ? 10 : 10;

effect(mmap)
fn set_s_25(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 50) in
  let _s1 = buf_set_byte(b, off + 1, 53) in
  let _end = buf_set_byte(b, off + 2, 0) in
  (_s0 + _s1 + _end) != 999999999 ? 2 : 2;

effect(mmap)
fn set_s_b64_1_exp(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 65) in
  let _s1 = buf_set_byte(b, off + 1, 72) in
  let _s2 = buf_set_byte(b, off + 2, 86) in
  let _s3 = buf_set_byte(b, off + 3, 122) in
  let _s4 = buf_set_byte(b, off + 4, 90) in
  let _s5 = buf_set_byte(b, off + 5, 88) in
  let _s6 = buf_set_byte(b, off + 6, 73) in
  let _s7 = buf_set_byte(b, off + 7, 65) in
  let _s8 = buf_set_byte(b, off + 8, 99) in
  let _s9 = buf_set_byte(b, off + 9, 50) in
  let _s10 = buf_set_byte(b, off + 10, 86) in
  let _s11 = buf_set_byte(b, off + 11, 106) in
  let _s12 = buf_set_byte(b, off + 12, 99) in
  let _s13 = buf_set_byte(b, off + 13, 109) in
  let _s14 = buf_set_byte(b, off + 14, 86) in
  let _s15 = buf_set_byte(b, off + 15, 48) in
  let _end = buf_set_byte(b, off + 16, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _end) != 999999999 ? 16 : 16;

effect(mmap)
fn set_s_user(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 117) in
  let _s1 = buf_set_byte(b, off + 1, 115) in
  let _s2 = buf_set_byte(b, off + 2, 101) in
  let _s3 = buf_set_byte(b, off + 3, 114) in
  let _end = buf_set_byte(b, off + 4, 0) in
  (_s0 + _s1 + _s2 + _s3 + _end) != 999999999 ? 4 : 4;

effect(mmap)
fn set_s_b64_2_exp(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 100) in
  let _s1 = buf_set_byte(b, off + 1, 88) in
  let _s2 = buf_set_byte(b, off + 2, 78) in
  let _s3 = buf_set_byte(b, off + 3, 108) in
  let _s4 = buf_set_byte(b, off + 4, 99) in
  let _s5 = buf_set_byte(b, off + 5, 103) in
  let _s6 = buf_set_byte(b, off + 6, 61) in
  let _s7 = buf_set_byte(b, off + 7, 61) in
  let _end = buf_set_byte(b, off + 8, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _end) != 999999999 ? 8 : 8;

effect(mmap)
fn set_s_ok_local(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 111) in
  let _s1 = buf_set_byte(b, off + 1, 107) in
  let _s2 = buf_set_byte(b, off + 2, 46) in
  let _s3 = buf_set_byte(b, off + 3, 108) in
  let _s4 = buf_set_byte(b, off + 4, 111) in
  let _s5 = buf_set_byte(b, off + 5, 99) in
  let _s6 = buf_set_byte(b, off + 6, 97) in
  let _s7 = buf_set_byte(b, off + 7, 108) in
  let _end = buf_set_byte(b, off + 8, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _end) != 999999999 ? 8 : 8;

effect(mmap)
fn set_s_from(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 97) in
  let _s1 = buf_set_byte(b, off + 1, 64) in
  let _s2 = buf_set_byte(b, off + 2, 103) in
  let _s3 = buf_set_byte(b, off + 3, 115) in
  let _s4 = buf_set_byte(b, off + 4, 46) in
  let _s5 = buf_set_byte(b, off + 5, 108) in
  let _s6 = buf_set_byte(b, off + 6, 111) in
  let _s7 = buf_set_byte(b, off + 7, 99) in
  let _s8 = buf_set_byte(b, off + 8, 97) in
  let _s9 = buf_set_byte(b, off + 9, 108) in
  let _end = buf_set_byte(b, off + 10, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _end) != 999999999 ? 10 : 10;

effect(mmap)
fn set_s_to(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 98) in
  let _s1 = buf_set_byte(b, off + 1, 64) in
  let _s2 = buf_set_byte(b, off + 2, 103) in
  let _s3 = buf_set_byte(b, off + 3, 115) in
  let _s4 = buf_set_byte(b, off + 4, 46) in
  let _s5 = buf_set_byte(b, off + 5, 108) in
  let _s6 = buf_set_byte(b, off + 6, 111) in
  let _s7 = buf_set_byte(b, off + 7, 99) in
  let _s8 = buf_set_byte(b, off + 8, 97) in
  let _s9 = buf_set_byte(b, off + 9, 108) in
  let _end = buf_set_byte(b, off + 10, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _end) != 999999999 ? 10 : 10;

effect(mmap)
fn set_s_u(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 117) in
  let _end = buf_set_byte(b, off + 1, 0) in
  (_s0 + _end) != 999999999 ? 1 : 1;

effect(mmap)
fn set_s_p(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 112) in
  let _end = buf_set_byte(b, off + 1, 0) in
  (_s0 + _end) != 999999999 ? 1 : 1;

effect(mmap)
fn set_s_bad_ehlo(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 101) in
  let _s1 = buf_set_byte(b, off + 1, 118) in
  let _s2 = buf_set_byte(b, off + 2, 105) in
  let _s3 = buf_set_byte(b, off + 3, 108) in
  let _s4 = buf_set_byte(b, off + 4, 13) in
  let _s5 = buf_set_byte(b, off + 5, 10) in
  let _s6 = buf_set_byte(b, off + 6, 77) in
  let _s7 = buf_set_byte(b, off + 7, 65) in
  let _s8 = buf_set_byte(b, off + 8, 73) in
  let _s9 = buf_set_byte(b, off + 9, 76) in
  let _s10 = buf_set_byte(b, off + 10, 32) in
  let _s11 = buf_set_byte(b, off + 11, 70) in
  let _s12 = buf_set_byte(b, off + 12, 82) in
  let _s13 = buf_set_byte(b, off + 13, 79) in
  let _s14 = buf_set_byte(b, off + 14, 77) in
  let _s15 = buf_set_byte(b, off + 15, 58) in
  let _s16 = buf_set_byte(b, off + 16, 60) in
  let _s17 = buf_set_byte(b, off + 17, 120) in
  let _s18 = buf_set_byte(b, off + 18, 62) in
  let _end = buf_set_byte(b, off + 19, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _end) != 999999999 ? 19 : 19;

effect(mmap)
fn set_s_bad_from(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 97) in
  let _s1 = buf_set_byte(b, off + 1, 64) in
  let _s2 = buf_set_byte(b, off + 2, 98) in
  let _s3 = buf_set_byte(b, off + 3, 10) in
  let _s4 = buf_set_byte(b, off + 4, 82) in
  let _s5 = buf_set_byte(b, off + 5, 67) in
  let _s6 = buf_set_byte(b, off + 6, 80) in
  let _s7 = buf_set_byte(b, off + 7, 84) in
  let _s8 = buf_set_byte(b, off + 8, 32) in
  let _s9 = buf_set_byte(b, off + 9, 84) in
  let _s10 = buf_set_byte(b, off + 10, 79) in
  let _s11 = buf_set_byte(b, off + 11, 58) in
  let _s12 = buf_set_byte(b, off + 12, 60) in
  let _s13 = buf_set_byte(b, off + 13, 99) in
  let _s14 = buf_set_byte(b, off + 14, 64) in
  let _s15 = buf_set_byte(b, off + 15, 100) in
  let _s16 = buf_set_byte(b, off + 16, 62) in
  let _end = buf_set_byte(b, off + 17, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _end) != 999999999 ? 17 : 17;

effect(mmap)
fn set_s_bad_to(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 98) in
  let _s1 = buf_set_byte(b, off + 1, 64) in
  let _s2 = buf_set_byte(b, off + 2, 103) in
  let _s3 = buf_set_byte(b, off + 3, 115) in
  let _s4 = buf_set_byte(b, off + 4, 46) in
  let _s5 = buf_set_byte(b, off + 5, 108) in
  let _s6 = buf_set_byte(b, off + 6, 111) in
  let _s7 = buf_set_byte(b, off + 7, 99) in
  let _s8 = buf_set_byte(b, off + 8, 97) in
  let _s9 = buf_set_byte(b, off + 9, 108) in
  let _s10 = buf_set_byte(b, off + 10, 13) in
  let _end = buf_set_byte(b, off + 11, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _end) != 999999999 ? 11 : 11;

effect(mmap)
fn set_s_bad_u(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 117) in
  let _s1 = buf_set_byte(b, off + 1, 13) in
  let _s2 = buf_set_byte(b, off + 2, 10) in
  let _s3 = buf_set_byte(b, off + 3, 81) in
  let _s4 = buf_set_byte(b, off + 4, 85) in
  let _s5 = buf_set_byte(b, off + 5, 73) in
  let _s6 = buf_set_byte(b, off + 6, 84) in
  let _end = buf_set_byte(b, off + 7, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _end) != 999999999 ? 7 : 7;

effect(mmap)
fn set_s_bad_p(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 112) in
  let _s1 = buf_set_byte(b, off + 1, 10) in
  let _s2 = buf_set_byte(b, off + 2, 68) in
  let _s3 = buf_set_byte(b, off + 3, 65) in
  let _s4 = buf_set_byte(b, off + 4, 84) in
  let _s5 = buf_set_byte(b, off + 5, 65) in
  let _end = buf_set_byte(b, off + 6, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _end) != 999999999 ? 6 : 6;


effect(mmap)
fn smtp_parse_reply_line(b:int, off:int) -> int =
  let len = cstr_len(b, off) in
  len < 3 ? 0 : (
    let c0 = buf_byte(b, off + 0) in
    let c1 = buf_byte(b, off + 1) in
    let c2 = buf_byte(b, off + 2) in
    (c0 < 48 || c0 > 57 || c1 < 48 || c1 > 57 || c2 < 48 || c2 > 57) ? 0 : (
      let code = (c0 - 48) * 100 + (c1 - 48) * 10 + (c2 - 48) in
      (code < 200 || code > 599) ? 0 : (
        len == 3 ? (1 | (code << 2)) : (
          let sep = buf_byte(b, off + 3) in
          sep == 45 ? (1 | 2 | (code << 2)) : (sep == 32 ? (1 | (code << 2)) : 0)
        )
      )
    )
  );

effect(mmap)
fn smtp_validate_req_hdr(b:int, ehlo:int, mfrom:int, rto:int) -> int =
  mail_token_ok(b, ehlo, 128) == 0 ? 2 : (
    mail_token_ok(b, mfrom, 254) == 0 ? 3 : (
      mail_token_ok(b, rto, 254) == 0 ? 4 : 0
    )
  );

effect(mmap)
fn smtp_validate_req_auth(b:int, auth_mode:int, user:int, passw:int) -> int =
  auth_mode == 0 ? 0 : (
    (has_crlf_or_ctl(b, user, 128) != 0 || buf_byte(b, user) == 0) ? 5 : (
      (has_crlf_or_ctl(b, passw, 128) != 0 || buf_byte(b, passw) == 0) ? 6 : 0
    )
  );

effect(mmap)
fn smtp_st_parsers(b:int) -> int =
  let _0 = set_s_250_ok(b, 20000) in
  let r0 = smtp_parse_reply_line(b, 20000 + (_0 & 0)) in
  let p0 = ((r0 & 1) == 1 && (r0 >> 2) == 250 && ((r0 >> 1) & 1) == 0) ? 1 : 0 in
  let _1 = set_s_250_st(b, 20000) in
  let r1 = smtp_parse_reply_line(b, 20000 + (_1 & 0)) in
  let p1 = ((r1 & 1) == 1 && (r1 >> 2) == 250 && ((r1 >> 1) & 1) == 1) ? 1 : 0 in
  let _2 = set_s_535(b, 20000) in
  let r2 = smtp_parse_reply_line(b, 20000 + (_2 & 0)) in
  let p2 = ((r2 & 1) == 1 && (r2 >> 2) == 535 && ((r2 >> 1) & 1) == 0) ? 1 : 0 in
  let _3 = set_s_2x0(b, 20000) in
  let p3 = (smtp_parse_reply_line(b, 20000 + (_3 & 0)) == 0) ? 1 : 0 in
  let _4 = set_s_199(b, 20000) in
  let p4 = (smtp_parse_reply_line(b, 20000 + (_4 & 0)) == 0) ? 1 : 0 in
  let _5 = set_s_250c(b, 20000) in
  let p5 = (smtp_parse_reply_line(b, 20000 + (_5 & 0)) == 0) ? 1 : 0 in
  let _6 = set_s_25(b, 20000) in
  let p6 = (smtp_parse_reply_line(b, 20000 + (_6 & 0)) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6;

effect(mmap)
fn smtp_st_b64(b:int) -> int =
  let _p0 = buf_set_byte(b, 21000, 0) in
  let _p1 = set_s_user(b, 21001) in
  let _p2 = buf_set_byte(b, 21005, 0) in
  let _p3 = buf_set_byte(b, 21006, 115) in
  let _p4 = buf_set_byte(b, 21007, 101) in
  let _p5 = buf_set_byte(b, 21008, 99) in
  let _p6 = buf_set_byte(b, 21009, 114) in
  let _p7 = buf_set_byte(b, 21010, 101) in
  let _p8 = buf_set_byte(b, 21011, 116) in
  let n0 = b64_enc(b, 21000 + (_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8) * 0, 12, 21100) in
  let _e0 = set_s_b64_1_exp(b, 21200) in
  let ok0 = (n0 == 16 && buf_eq_lit(b, 21100, 16, 21200 + (_e0 & 0)) == 1) ? 1 : 0 in
  let _u1 = set_s_user(b, 21000) in
  let n1 = b64_enc(b, 21000 + (_u1 & 0), 4, 21100) in
  let _e1 = set_s_b64_2_exp(b, 21200) in
  let ok1 = (n1 == 8 && buf_eq_lit(b, 21100, 8, 21200 + (_e1 & 0)) == 1) ? 1 : 0 in
  ok0 + ok1;

effect(mmap)
fn smtp_st_validate(b:int) -> int =
  let _a = set_s_ok_local(b, 22000) in
  let _b = set_s_from(b, 22200) in
  let _c = set_s_to(b, 22400) in
  let _d = set_s_u(b, 22600) in
  let _e = set_s_p(b, 22800) in
  let g = (_a + _b + _c + _d + _e) * 0 in
  let h0 = smtp_validate_req_hdr(b, 22000 + g, 22200, 22400) in
  let p0 = (h0 == 0 && smtp_validate_req_auth(b, 1, 22600, 22800) == 0) ? 1 : 0 in
  let _x1 = set_s_bad_ehlo(b, 23000) in
  let p1 = smtp_validate_req_hdr(b, 23000 + (_x1 & 0), 22200, 22400) == 2 ? 1 : 0 in
  let _x2 = set_s_bad_from(b, 23000) in
  let p2 = smtp_validate_req_hdr(b, 22000, 23000 + (_x2 & 0), 22400) == 3 ? 1 : 0 in
  let _x3 = set_s_bad_to(b, 23000) in
  let p3 = smtp_validate_req_hdr(b, 22000, 22200, 23000 + (_x3 & 0)) == 4 ? 1 : 0 in
  let _x4 = set_s_bad_u(b, 23000) in
  let p4 = smtp_validate_req_auth(b, 1, 23000 + (_x4 & 0), 22800) == 5 ? 1 : 0 in
  let _x5 = set_s_bad_p(b, 23000) in
  let p5 = smtp_validate_req_auth(b, 1, 22600, 23000 + (_x5 & 0)) == 6 ? 1 : 0 in
  let _x6 = set_bytes(b, 23000, 139, 97) in
  let p6 = smtp_validate_req_hdr(b, 23000 + (_x6 & 0), 22200, 22400) == 2 ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6;

effect(mmap, net_tcp, close)
fn smtp_st_tcp_neg(b:int) -> int =
  let _i0 = buf_set_byte(b, 24000, 127) in
  let _i1 = buf_set_byte(b, 24001, 0) in
  let _i2 = buf_set_byte(b, 24002, 0) in
  let _i3 = buf_set_byte(b, 24003, 1) in
  let fd = tcp_connect_raw(b, 24000 + (_i0 + _i1 + _i2 + _i3) * 0, 1) in
  fd < 0 ? 1 : (let _cl = sys_close(fd) in _cl != 999999999 ? 0 : 0);


fn smtp_sm_step(state:int, cmd_id:int, code:int) -> int =
  cmd_id == 8 ? ((state >= 1 && state <= 8 && code == 221) ? 9 : -1) :
  state == 0 ? ((cmd_id == 0 && code == 220) ? 1 : -1) :
  state == 1 ? ((cmd_id == 1 && code == 250) ? 2 : -1) :
  state == 2 ? ((cmd_id == 2 && code == 220) ? 3 : -1) :
  state == 3 ? ((cmd_id == 1 && code == 250) ? 3 : ((cmd_id == 3 && code == 235) ? 4 : -1)) :
  state == 4 ? ((cmd_id == 4 && code == 250) ? 5 : -1) :
  state == 5 ? ((cmd_id == 5 && code == 250) ? 6 : -1) :
  state == 6 ? ((cmd_id == 5 && code == 250) ? 6 : ((cmd_id == 6 && code == 354) ? 7 : -1)) :
  state == 7 ? ((cmd_id == 7 && code == 250) ? 8 : -1) :
  -1;

effect(mmap)
fn smtp_eom_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    let off = rd64(b, 16) in
    let n = rd64(b, 24) in
    i >= n ? (wr64(b, 0, 1) != 999999999 ? b : b) : (
      let hit =
        (i + 4 < n && buf_byte(b, off + i) == 13 && buf_byte(b, off + i + 1) == 10 && buf_byte(b, off + i + 2) == 46 && buf_byte(b, off + i + 3) == 13 && buf_byte(b, off + i + 4) == 10) ? 1 :
        (i + 2 < n && buf_byte(b, off + i) == 10 && buf_byte(b, off + i + 1) == 46 && buf_byte(b, off + i + 2) == 10) ? 1 :
        (i + 3 < n && buf_byte(b, off + i) == 10 && buf_byte(b, off + i + 1) == 46 && buf_byte(b, off + i + 2) == 13 && buf_byte(b, off + i + 3) == 10) ? 1 :
        (i + 3 < n && buf_byte(b, off + i) == 13 && buf_byte(b, off + i + 1) == 10 && buf_byte(b, off + i + 2) == 46 && buf_byte(b, off + i + 3) == 10) ? 1 : 0 in
      hit == 1
        ? ((wr64(b, 136, 1) + wr64(b, 0, 1)) != 999999999 ? b : b)
        : (wr64(b, 8, i + 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn smtp_has_eom_smuggle(b:int, off:int, len:int) -> int =
  let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, off) + wr64(b, 24, len) + wr64(b, 136, 0) in
  let _b = _z != 999999999 ? iterate(smtp_eom_step, 512, b) : b in
  rd64(_b, 136);

effect(mmap)
fn smtp_st_sm_guard(b:int) -> int =
  let s0 = smtp_sm_step(0, 0, 220) in
  let s1 = smtp_sm_step(s0, 1, 250) in
  let s2 = smtp_sm_step(s1, 2, 220) in
  let s2b = smtp_sm_step(s2, 1, 250) in
  let s3 = smtp_sm_step(s2b, 3, 235) in
  let s4 = smtp_sm_step(s3, 4, 250) in
  let s5 = smtp_sm_step(s4, 5, 250) in
  let s5b = smtp_sm_step(s5, 5, 250) in
  let s6 = smtp_sm_step(s5b, 6, 354) in
  let s7 = smtp_sm_step(s6, 7, 250) in
  let s8 = smtp_sm_step(s7, 8, 221) in
  let p_flow = (s0 == 1 && s1 == 2 && s2 == 3 && s2b == 3 && s3 == 4 && s4 == 5 && s5 == 6 && s5b == 6 && s6 == 7 && s7 == 8 && s8 == 9) ? 1 : 0 in
  let p_rej_auth = smtp_sm_step(2, 3, 235) == -1 ? 1 : 0 in
  let p_rej_mail = smtp_sm_step(3, 4, 250) == -1 ? 1 : 0 in
  let p_rej_data = smtp_sm_step(5, 6, 354) == -1 ? 1 : 0 in
  let p_rej_code = smtp_sm_step(1, 1, 550) == -1 ? 1 : 0 in
  let p_rej_quit = smtp_sm_step(0, 8, 221) == -1 ? 1 : 0 in
  let _m0 = buf_set_byte(b, 25000, 97) in
  let _m1 = buf_set_byte(b, 25001, 13) in
  let _m2 = buf_set_byte(b, 25002, 10) in
  let _m3 = buf_set_byte(b, 25003, 46) in
  let _m4 = buf_set_byte(b, 25004, 13) in
  let _m5 = buf_set_byte(b, 25005, 10) in
  let _m6 = buf_set_byte(b, 25006, 98) in
  let p_smug_crlf = smtp_has_eom_smuggle(b, 25000 + (_m0 + _m1 + _m2 + _m3 + _m4 + _m5 + _m6) * 0, 7) == 1 ? 1 : 0 in
  let _n0 = buf_set_byte(b, 25100, 120) in
  let _n1 = buf_set_byte(b, 25101, 10) in
  let _n2 = buf_set_byte(b, 25102, 46) in
  let _n3 = buf_set_byte(b, 25103, 10) in
  let _n4 = buf_set_byte(b, 25104, 121) in
  let p_smug_lf = smtp_has_eom_smuggle(b, 25100 + (_n0 + _n1 + _n2 + _n3 + _n4) * 0, 5) == 1 ? 1 : 0 in
  let _c0 = buf_set_byte(b, 25200, 104) in
  let _c1 = buf_set_byte(b, 25201, 101) in
  let _c2 = buf_set_byte(b, 25202, 108) in
  let _c3 = buf_set_byte(b, 25203, 108) in
  let _c4 = buf_set_byte(b, 25204, 111) in
  let _c5 = buf_set_byte(b, 25205, 13) in
  let _c6 = buf_set_byte(b, 25206, 10) in
  let _c7 = buf_set_byte(b, 25207, 46) in
  let _c8 = buf_set_byte(b, 25208, 46) in
  let _c9 = buf_set_byte(b, 25209, 13) in
  let _c10 = buf_set_byte(b, 25210, 10) in
  let p_clean_dot = smtp_has_eom_smuggle(b, 25200 + (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _c9 + _c10) * 0, 11) == 0 ? 1 : 0 in
  p_flow + p_rej_auth + p_rej_mail + p_rej_data + p_rej_code + p_rej_quit + p_smug_crlf + p_smug_lf + p_clean_dot;

effect(mmap, net_tcp, close, write)
fn cmd_smtp_selftest(b:int) -> int =
  let pass = smtp_st_parsers(b) + smtp_st_b64(b) + smtp_st_validate(b) + smtp_st_tcp_neg(b) + smtp_st_sm_guard(b) in
  let fail = 26 - pass in
  let _0 = wr_selftest_hdr(b) in
  let _1 = fail == 0 ? wr_pass_word(b) : wr_fail_word(b) in
  let _2 = wr_pass_kv(b) in
  let _3 = print_u32(b, 1, pass) in
  let _4 = wr_fail_kv(b) in
  let _5 = print_u32(b, 1, fail) in
  let _6 = wr_nl(b) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6) != 999999999 ? (fail == 0 ? 0 : 1) : 1;

effect(mmap, write)
fn cmd_smtp_parse_reply(b:int) -> int =
  let _l = copy_argv(b, 2, 12288, 511) in
  let r = smtp_parse_reply_line(b, 12288 + (_l & 0)) in
  (r & 1) == 0 ? (let _w = print_u32(b, 1, 0) in let _n = wr_nl(b) in (_w + _n) != 999999999 ? 1 : 1) : (
    let _w0 = print_u32(b, 1, r >> 2) in
    let _w1 = wr_sp(b) in
    let _w2 = print_u32(b, 1, (r >> 1) & 1) in
    let _w3 = wr_nl(b) in
    (_w0 + _w1 + _w2 + _w3) != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn cmd_smtp_b64_enc(b:int) -> int =
  let n = copy_argv(b, 2, 12288, 255) in
  let out_n = b64_enc(b, 12288, n, 13000) in
  let _w = sys_write(1, b + 13000, out_n) in
  let _n = wr_nl(b) in
  (_w + _n) != 999999999 ? 0 : 0;

effect(mmap, write)
fn cmd_smtp_validate_req(b:int) -> int =
  let _l0 = copy_argv(b, 2, 12288, 255) in
  let _l1 = copy_argv(b, 3, 12600, 300) in
  let _l2 = copy_argv(b, 4, 12950, 300) in
  let _l3 = copy_argv(b, 5, 13300, 15) in
  let _l4 = copy_argv(b, 6, 13350, 255) in
  let _l5 = copy_argv(b, 7, 13650, 255) in
  let g = (_l0 + _l1 + _l2 + _l3 + _l4 + _l5) * 0 in
  let h = smtp_validate_req_hdr(b, 12288 + g, 12600, 12950) in
  let am = buf_byte(b, 13300) == 48 ? 0 : 1 in
  let rc = h != 0 ? h : smtp_validate_req_auth(b, am, 13350, 13650) in
  let _w = print_u32(b, 1, rc) in
  let _n = wr_nl(b) in
  (_w + _n) != 999999999 ? rc : rc;


effect(mmap, net_tcp, close, write)
fn dispatch(b:int, argc:int) -> int =
  argc < 2 ? (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2) : (
    let r0 = ((argv_len(b, 1) == 10 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 102 && cli_argv_byte(1, 6) == 116 && cli_argv_byte(1, 7) == 101 && cli_argv_byte(1, 8) == 115 && cli_argv_byte(1, 9) == 116) && argc == 2) ? cmd_smtp_selftest(b) : -1 in
    let r1 = r0 >= 0 ? r0 : (((argv_len(b, 1) == 11 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 112 && cli_argv_byte(1, 3) == 114 && cli_argv_byte(1, 4) == 111 && cli_argv_byte(1, 5) == 98 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 45 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 99 && cli_argv_byte(1, 10) == 112) && argc == 4) ? cmd_probe_tcp(b) : -1) in
    let r2 = r1 >= 0 ? r1 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 112 && cli_argv_byte(1, 3) == 97 && cli_argv_byte(1, 4) == 114 && cli_argv_byte(1, 5) == 115 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 45 && cli_argv_byte(1, 8) == 114 && cli_argv_byte(1, 9) == 101 && cli_argv_byte(1, 10) == 112 && cli_argv_byte(1, 11) == 108 && cli_argv_byte(1, 12) == 121) && argc == 3) ? cmd_smtp_parse_reply(b) : -1) in
    let r3 = r2 >= 0 ? r2 : (((argv_len(b, 1) == 9 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 98 && cli_argv_byte(1, 3) == 54 && cli_argv_byte(1, 4) == 52 && cli_argv_byte(1, 5) == 45 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 110 && cli_argv_byte(1, 8) == 99) && argc == 3) ? cmd_smtp_b64_enc(b) : -1) in
    let r4 = r3 >= 0 ? r3 : (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 118 && cli_argv_byte(1, 3) == 97 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 100 && cli_argv_byte(1, 7) == 97 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 101 && cli_argv_byte(1, 10) == 45 && cli_argv_byte(1, 11) == 114 && cli_argv_byte(1, 12) == 101 && cli_argv_byte(1, 13) == 113) && argc == 8) ? cmd_smtp_validate_req(b) : -1) in
    r4 >= 0 ? r4 : (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2)
  );

effect(mmap, net_tcp, close, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(32768) in
  dispatch(b, cli_argc() + argc_dummy - argc_dummy);

