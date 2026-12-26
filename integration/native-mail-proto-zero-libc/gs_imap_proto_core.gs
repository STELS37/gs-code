// Pure-GS zero-libc IMAP4rev1 protocol/validation/literal/probe core.
// Covers CLI error parity, --probe-tcp, --parse-tagged, --parse-literal, --validate-req, and --selftest.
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
  let _s10 = buf_set_byte(b, 4106, 105) in
  let _s11 = buf_set_byte(b, 4107, 109) in
  let _s12 = buf_set_byte(b, 4108, 97) in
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
  let _s77 = buf_set_byte(b, 4173, 116) in
  let _s78 = buf_set_byte(b, 4174, 97) in
  let _s79 = buf_set_byte(b, 4175, 103) in
  let _s80 = buf_set_byte(b, 4176, 103) in
  let _s81 = buf_set_byte(b, 4177, 101) in
  let _s82 = buf_set_byte(b, 4178, 100) in
  let _s83 = buf_set_byte(b, 4179, 32) in
  let _s84 = buf_set_byte(b, 4180, 60) in
  let _s85 = buf_set_byte(b, 4181, 108) in
  let _s86 = buf_set_byte(b, 4182, 105) in
  let _s87 = buf_set_byte(b, 4183, 110) in
  let _s88 = buf_set_byte(b, 4184, 101) in
  let _s89 = buf_set_byte(b, 4185, 62) in
  let _s90 = buf_set_byte(b, 4186, 32) in
  let _s91 = buf_set_byte(b, 4187, 60) in
  let _s92 = buf_set_byte(b, 4188, 116) in
  let _s93 = buf_set_byte(b, 4189, 97) in
  let _s94 = buf_set_byte(b, 4190, 103) in
  let _s95 = buf_set_byte(b, 4191, 62) in
  let _s96 = buf_set_byte(b, 4192, 32) in
  let _s97 = buf_set_byte(b, 4193, 124) in
  let _s98 = buf_set_byte(b, 4194, 32) in
  let _s99 = buf_set_byte(b, 4195, 45) in
  let _s100 = buf_set_byte(b, 4196, 45) in
  let _s101 = buf_set_byte(b, 4197, 112) in
  let _s102 = buf_set_byte(b, 4198, 97) in
  let _s103 = buf_set_byte(b, 4199, 114) in
  let _s104 = buf_set_byte(b, 4200, 115) in
  let _s105 = buf_set_byte(b, 4201, 101) in
  let _s106 = buf_set_byte(b, 4202, 45) in
  let _s107 = buf_set_byte(b, 4203, 108) in
  let _s108 = buf_set_byte(b, 4204, 105) in
  let _s109 = buf_set_byte(b, 4205, 116) in
  let _s110 = buf_set_byte(b, 4206, 101) in
  let _s111 = buf_set_byte(b, 4207, 114) in
  let _s112 = buf_set_byte(b, 4208, 97) in
  let _s113 = buf_set_byte(b, 4209, 108) in
  let _s114 = buf_set_byte(b, 4210, 32) in
  let _s115 = buf_set_byte(b, 4211, 60) in
  let _s116 = buf_set_byte(b, 4212, 108) in
  let _s117 = buf_set_byte(b, 4213, 105) in
  let _s118 = buf_set_byte(b, 4214, 110) in
  let _s119 = buf_set_byte(b, 4215, 101) in
  let _s120 = buf_set_byte(b, 4216, 62) in
  let _s121 = buf_set_byte(b, 4217, 32) in
  let _s122 = buf_set_byte(b, 4218, 124) in
  let _s123 = buf_set_byte(b, 4219, 32) in
  let _s124 = buf_set_byte(b, 4220, 45) in
  let _s125 = buf_set_byte(b, 4221, 45) in
  let _s126 = buf_set_byte(b, 4222, 118) in
  let _s127 = buf_set_byte(b, 4223, 97) in
  let _s128 = buf_set_byte(b, 4224, 108) in
  let _s129 = buf_set_byte(b, 4225, 105) in
  let _s130 = buf_set_byte(b, 4226, 100) in
  let _s131 = buf_set_byte(b, 4227, 97) in
  let _s132 = buf_set_byte(b, 4228, 116) in
  let _s133 = buf_set_byte(b, 4229, 101) in
  let _s134 = buf_set_byte(b, 4230, 45) in
  let _s135 = buf_set_byte(b, 4231, 114) in
  let _s136 = buf_set_byte(b, 4232, 101) in
  let _s137 = buf_set_byte(b, 4233, 113) in
  let _s138 = buf_set_byte(b, 4234, 32) in
  let _s139 = buf_set_byte(b, 4235, 60) in
  let _s140 = buf_set_byte(b, 4236, 117) in
  let _s141 = buf_set_byte(b, 4237, 115) in
  let _s142 = buf_set_byte(b, 4238, 101) in
  let _s143 = buf_set_byte(b, 4239, 114) in
  let _s144 = buf_set_byte(b, 4240, 62) in
  let _s145 = buf_set_byte(b, 4241, 32) in
  let _s146 = buf_set_byte(b, 4242, 60) in
  let _s147 = buf_set_byte(b, 4243, 112) in
  let _s148 = buf_set_byte(b, 4244, 97) in
  let _s149 = buf_set_byte(b, 4245, 115) in
  let _s150 = buf_set_byte(b, 4246, 115) in
  let _s151 = buf_set_byte(b, 4247, 62) in
  let _s152 = buf_set_byte(b, 4248, 32) in
  let _s153 = buf_set_byte(b, 4249, 60) in
  let _s154 = buf_set_byte(b, 4250, 109) in
  let _s155 = buf_set_byte(b, 4251, 97) in
  let _s156 = buf_set_byte(b, 4252, 105) in
  let _s157 = buf_set_byte(b, 4253, 108) in
  let _s158 = buf_set_byte(b, 4254, 98) in
  let _s159 = buf_set_byte(b, 4255, 111) in
  let _s160 = buf_set_byte(b, 4256, 120) in
  let _s161 = buf_set_byte(b, 4257, 62) in
  let _s162 = buf_set_byte(b, 4258, 32) in
  let _s163 = buf_set_byte(b, 4259, 60) in
  let _s164 = buf_set_byte(b, 4260, 115) in
  let _s165 = buf_set_byte(b, 4261, 101) in
  let _s166 = buf_set_byte(b, 4262, 113) in
  let _s167 = buf_set_byte(b, 4263, 115) in
  let _s168 = buf_set_byte(b, 4264, 101) in
  let _s169 = buf_set_byte(b, 4265, 116) in
  let _s170 = buf_set_byte(b, 4266, 62) in
  let _s171 = buf_set_byte(b, 4267, 10) in
  sys_write(2, b + 4096 + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27 + _s28 + _s29 + _s30 + _s31 + _s32 + _s33 + _s34 + _s35 + _s36 + _s37 + _s38 + _s39 + _s40 + _s41 + _s42 + _s43 + _s44 + _s45 + _s46 + _s47 + _s48 + _s49 + _s50 + _s51 + _s52 + _s53 + _s54 + _s55 + _s56 + _s57 + _s58 + _s59 + _s60 + _s61 + _s62 + _s63 + _s64 + _s65 + _s66 + _s67 + _s68 + _s69 + _s70 + _s71 + _s72 + _s73 + _s74 + _s75 + _s76 + _s77 + _s78 + _s79 + _s80 + _s81 + _s82 + _s83 + _s84 + _s85 + _s86 + _s87 + _s88 + _s89 + _s90 + _s91 + _s92 + _s93 + _s94 + _s95 + _s96 + _s97 + _s98 + _s99 + _s100 + _s101 + _s102 + _s103 + _s104 + _s105 + _s106 + _s107 + _s108 + _s109 + _s110 + _s111 + _s112 + _s113 + _s114 + _s115 + _s116 + _s117 + _s118 + _s119 + _s120 + _s121 + _s122 + _s123 + _s124 + _s125 + _s126 + _s127 + _s128 + _s129 + _s130 + _s131 + _s132 + _s133 + _s134 + _s135 + _s136 + _s137 + _s138 + _s139 + _s140 + _s141 + _s142 + _s143 + _s144 + _s145 + _s146 + _s147 + _s148 + _s149 + _s150 + _s151 + _s152 + _s153 + _s154 + _s155 + _s156 + _s157 + _s158 + _s159 + _s160 + _s161 + _s162 + _s163 + _s164 + _s165 + _s166 + _s167 + _s168 + _s169 + _s170 + _s171) * 0, 172);

effect(mmap, write)
fn wr_selftest_hdr(b:int) -> int =
  let _s0 = buf_set_byte(b, 4608, 71) in
  let _s1 = buf_set_byte(b, 4609, 83) in
  let _s2 = buf_set_byte(b, 4610, 95) in
  let _s3 = buf_set_byte(b, 4611, 73) in
  let _s4 = buf_set_byte(b, 4612, 77) in
  let _s5 = buf_set_byte(b, 4613, 65) in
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

effect(mmap)
fn set_i_tag(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 65) in
  let _s1 = buf_set_byte(b, off + 1, 48) in
  let _s2 = buf_set_byte(b, off + 2, 48) in
  let _s3 = buf_set_byte(b, off + 3, 48) in
  let _s4 = buf_set_byte(b, off + 4, 49) in
  let _end = buf_set_byte(b, off + 5, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _end) != 999999999 ? 5 : 5;

effect(mmap)
fn set_i_ok(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 65) in
  let _s1 = buf_set_byte(b, off + 1, 48) in
  let _s2 = buf_set_byte(b, off + 2, 48) in
  let _s3 = buf_set_byte(b, off + 3, 48) in
  let _s4 = buf_set_byte(b, off + 4, 49) in
  let _s5 = buf_set_byte(b, off + 5, 32) in
  let _s6 = buf_set_byte(b, off + 6, 79) in
  let _s7 = buf_set_byte(b, off + 7, 75) in
  let _s8 = buf_set_byte(b, off + 8, 32) in
  let _s9 = buf_set_byte(b, off + 9, 100) in
  let _s10 = buf_set_byte(b, off + 10, 111) in
  let _s11 = buf_set_byte(b, off + 11, 110) in
  let _s12 = buf_set_byte(b, off + 12, 101) in
  let _end = buf_set_byte(b, off + 13, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _end) != 999999999 ? 13 : 13;

effect(mmap)
fn set_i_no(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 65) in
  let _s1 = buf_set_byte(b, off + 1, 48) in
  let _s2 = buf_set_byte(b, off + 2, 48) in
  let _s3 = buf_set_byte(b, off + 3, 48) in
  let _s4 = buf_set_byte(b, off + 4, 49) in
  let _s5 = buf_set_byte(b, off + 5, 32) in
  let _s6 = buf_set_byte(b, off + 6, 78) in
  let _s7 = buf_set_byte(b, off + 7, 79) in
  let _s8 = buf_set_byte(b, off + 8, 32) in
  let _s9 = buf_set_byte(b, off + 9, 100) in
  let _s10 = buf_set_byte(b, off + 10, 101) in
  let _s11 = buf_set_byte(b, off + 11, 110) in
  let _s12 = buf_set_byte(b, off + 12, 105) in
  let _s13 = buf_set_byte(b, off + 13, 101) in
  let _s14 = buf_set_byte(b, off + 14, 100) in
  let _end = buf_set_byte(b, off + 15, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _end) != 999999999 ? 15 : 15;

effect(mmap)
fn set_i_bad(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 65) in
  let _s1 = buf_set_byte(b, off + 1, 48) in
  let _s2 = buf_set_byte(b, off + 2, 48) in
  let _s3 = buf_set_byte(b, off + 3, 48) in
  let _s4 = buf_set_byte(b, off + 4, 49) in
  let _s5 = buf_set_byte(b, off + 5, 32) in
  let _s6 = buf_set_byte(b, off + 6, 66) in
  let _s7 = buf_set_byte(b, off + 7, 65) in
  let _s8 = buf_set_byte(b, off + 8, 68) in
  let _s9 = buf_set_byte(b, off + 9, 32) in
  let _s10 = buf_set_byte(b, off + 10, 115) in
  let _s11 = buf_set_byte(b, off + 11, 121) in
  let _s12 = buf_set_byte(b, off + 12, 110) in
  let _s13 = buf_set_byte(b, off + 13, 116) in
  let _s14 = buf_set_byte(b, off + 14, 97) in
  let _s15 = buf_set_byte(b, off + 15, 120) in
  let _end = buf_set_byte(b, off + 16, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _end) != 999999999 ? 16 : 16;

effect(mmap)
fn set_i_wtag(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 65) in
  let _s1 = buf_set_byte(b, off + 1, 57) in
  let _s2 = buf_set_byte(b, off + 2, 57) in
  let _s3 = buf_set_byte(b, off + 3, 57) in
  let _s4 = buf_set_byte(b, off + 4, 57) in
  let _s5 = buf_set_byte(b, off + 5, 32) in
  let _s6 = buf_set_byte(b, off + 6, 79) in
  let _s7 = buf_set_byte(b, off + 7, 75) in
  let _s8 = buf_set_byte(b, off + 8, 32) in
  let _s9 = buf_set_byte(b, off + 9, 119) in
  let _s10 = buf_set_byte(b, off + 10, 114) in
  let _s11 = buf_set_byte(b, off + 11, 111) in
  let _s12 = buf_set_byte(b, off + 12, 110) in
  let _s13 = buf_set_byte(b, off + 13, 103) in
  let _end = buf_set_byte(b, off + 14, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _end) != 999999999 ? 14 : 14;

effect(mmap)
fn set_i_okay(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 65) in
  let _s1 = buf_set_byte(b, off + 1, 48) in
  let _s2 = buf_set_byte(b, off + 2, 48) in
  let _s3 = buf_set_byte(b, off + 3, 48) in
  let _s4 = buf_set_byte(b, off + 4, 49) in
  let _s5 = buf_set_byte(b, off + 5, 32) in
  let _s6 = buf_set_byte(b, off + 6, 79) in
  let _s7 = buf_set_byte(b, off + 7, 75) in
  let _s8 = buf_set_byte(b, off + 8, 65) in
  let _s9 = buf_set_byte(b, off + 9, 89) in
  let _end = buf_set_byte(b, off + 10, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _end) != 999999999 ? 10 : 10;

effect(mmap)
fn set_i_lit17(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 42) in
  let _s1 = buf_set_byte(b, off + 1, 32) in
  let _s2 = buf_set_byte(b, off + 2, 49) in
  let _s3 = buf_set_byte(b, off + 3, 32) in
  let _s4 = buf_set_byte(b, off + 4, 70) in
  let _s5 = buf_set_byte(b, off + 5, 69) in
  let _s6 = buf_set_byte(b, off + 6, 84) in
  let _s7 = buf_set_byte(b, off + 7, 67) in
  let _s8 = buf_set_byte(b, off + 8, 72) in
  let _s9 = buf_set_byte(b, off + 9, 32) in
  let _s10 = buf_set_byte(b, off + 10, 40) in
  let _s11 = buf_set_byte(b, off + 11, 66) in
  let _s12 = buf_set_byte(b, off + 12, 79) in
  let _s13 = buf_set_byte(b, off + 13, 68) in
  let _s14 = buf_set_byte(b, off + 14, 89) in
  let _s15 = buf_set_byte(b, off + 15, 91) in
  let _s16 = buf_set_byte(b, off + 16, 93) in
  let _s17 = buf_set_byte(b, off + 17, 32) in
  let _s18 = buf_set_byte(b, off + 18, 123) in
  let _s19 = buf_set_byte(b, off + 19, 49) in
  let _s20 = buf_set_byte(b, off + 20, 55) in
  let _s21 = buf_set_byte(b, off + 21, 125) in
  let _end = buf_set_byte(b, off + 22, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _end) != 999999999 ? 22 : 22;

effect(mmap)
fn set_i_litbig(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 42) in
  let _s1 = buf_set_byte(b, off + 1, 32) in
  let _s2 = buf_set_byte(b, off + 2, 49) in
  let _s3 = buf_set_byte(b, off + 3, 32) in
  let _s4 = buf_set_byte(b, off + 4, 70) in
  let _s5 = buf_set_byte(b, off + 5, 69) in
  let _s6 = buf_set_byte(b, off + 6, 84) in
  let _s7 = buf_set_byte(b, off + 7, 67) in
  let _s8 = buf_set_byte(b, off + 8, 72) in
  let _s9 = buf_set_byte(b, off + 9, 32) in
  let _s10 = buf_set_byte(b, off + 10, 40) in
  let _s11 = buf_set_byte(b, off + 11, 66) in
  let _s12 = buf_set_byte(b, off + 12, 79) in
  let _s13 = buf_set_byte(b, off + 13, 68) in
  let _s14 = buf_set_byte(b, off + 14, 89) in
  let _s15 = buf_set_byte(b, off + 15, 91) in
  let _s16 = buf_set_byte(b, off + 16, 93) in
  let _s17 = buf_set_byte(b, off + 17, 32) in
  let _s18 = buf_set_byte(b, off + 18, 123) in
  let _s19 = buf_set_byte(b, off + 19, 57) in
  let _s20 = buf_set_byte(b, off + 20, 57) in
  let _s21 = buf_set_byte(b, off + 21, 57) in
  let _s22 = buf_set_byte(b, off + 22, 57) in
  let _s23 = buf_set_byte(b, off + 23, 57) in
  let _s24 = buf_set_byte(b, off + 24, 57) in
  let _s25 = buf_set_byte(b, off + 25, 125) in
  let _end = buf_set_byte(b, off + 26, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _end) != 999999999 ? 26 : 26;

effect(mmap)
fn set_i_nolit(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 42) in
  let _s1 = buf_set_byte(b, off + 1, 32) in
  let _s2 = buf_set_byte(b, off + 2, 49) in
  let _s3 = buf_set_byte(b, off + 3, 32) in
  let _s4 = buf_set_byte(b, off + 4, 70) in
  let _s5 = buf_set_byte(b, off + 5, 69) in
  let _s6 = buf_set_byte(b, off + 6, 84) in
  let _s7 = buf_set_byte(b, off + 7, 67) in
  let _s8 = buf_set_byte(b, off + 8, 72) in
  let _s9 = buf_set_byte(b, off + 9, 32) in
  let _s10 = buf_set_byte(b, off + 10, 40) in
  let _s11 = buf_set_byte(b, off + 11, 70) in
  let _s12 = buf_set_byte(b, off + 12, 76) in
  let _s13 = buf_set_byte(b, off + 13, 65) in
  let _s14 = buf_set_byte(b, off + 14, 71) in
  let _s15 = buf_set_byte(b, off + 15, 83) in
  let _s16 = buf_set_byte(b, off + 16, 32) in
  let _s17 = buf_set_byte(b, off + 17, 40) in
  let _s18 = buf_set_byte(b, off + 18, 41) in
  let _s19 = buf_set_byte(b, off + 19, 41) in
  let _end = buf_set_byte(b, off + 20, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _end) != 999999999 ? 20 : 20;

effect(mmap)
fn set_i_u(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 117) in
  let _end = buf_set_byte(b, off + 1, 0) in
  (_s0 + _end) != 999999999 ? 1 : 1;

effect(mmap)
fn set_i_p(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 112) in
  let _end = buf_set_byte(b, off + 1, 0) in
  (_s0 + _end) != 999999999 ? 1 : 1;

effect(mmap)
fn set_i_mb(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 73) in
  let _s1 = buf_set_byte(b, off + 1, 78) in
  let _s2 = buf_set_byte(b, off + 2, 66) in
  let _s3 = buf_set_byte(b, off + 3, 79) in
  let _s4 = buf_set_byte(b, off + 4, 88) in
  let _end = buf_set_byte(b, off + 5, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _end) != 999999999 ? 5 : 5;

effect(mmap)
fn set_i_seq(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 49) in
  let _s1 = buf_set_byte(b, off + 1, 58) in
  let _s2 = buf_set_byte(b, off + 2, 53) in
  let _end = buf_set_byte(b, off + 3, 0) in
  (_s0 + _s1 + _s2 + _end) != 999999999 ? 3 : 3;

effect(mmap)
fn set_i_badu(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 117) in
  let _s1 = buf_set_byte(b, off + 1, 34) in
  let _s2 = buf_set_byte(b, off + 2, 32) in
  let _s3 = buf_set_byte(b, off + 3, 76) in
  let _s4 = buf_set_byte(b, off + 4, 79) in
  let _s5 = buf_set_byte(b, off + 5, 71) in
  let _s6 = buf_set_byte(b, off + 6, 73) in
  let _s7 = buf_set_byte(b, off + 7, 78) in
  let _s8 = buf_set_byte(b, off + 8, 32) in
  let _s9 = buf_set_byte(b, off + 9, 120) in
  let _s10 = buf_set_byte(b, off + 10, 32) in
  let _s11 = buf_set_byte(b, off + 11, 34) in
  let _s12 = buf_set_byte(b, off + 12, 121) in
  let _end = buf_set_byte(b, off + 13, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _end) != 999999999 ? 13 : 13;

effect(mmap)
fn set_i_badp(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 112) in
  let _s1 = buf_set_byte(b, off + 1, 13) in
  let _s2 = buf_set_byte(b, off + 2, 10) in
  let _s3 = buf_set_byte(b, off + 3, 76) in
  let _s4 = buf_set_byte(b, off + 4, 79) in
  let _s5 = buf_set_byte(b, off + 5, 71) in
  let _s6 = buf_set_byte(b, off + 6, 79) in
  let _s7 = buf_set_byte(b, off + 7, 85) in
  let _s8 = buf_set_byte(b, off + 8, 84) in
  let _end = buf_set_byte(b, off + 9, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _end) != 999999999 ? 9 : 9;

effect(mmap)
fn set_i_badmb(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 73) in
  let _s1 = buf_set_byte(b, off + 1, 78) in
  let _s2 = buf_set_byte(b, off + 2, 66) in
  let _s3 = buf_set_byte(b, off + 3, 79) in
  let _s4 = buf_set_byte(b, off + 4, 88) in
  let _s5 = buf_set_byte(b, off + 5, 10) in
  let _s6 = buf_set_byte(b, off + 6, 68) in
  let _s7 = buf_set_byte(b, off + 7, 69) in
  let _s8 = buf_set_byte(b, off + 8, 76) in
  let _s9 = buf_set_byte(b, off + 9, 69) in
  let _s10 = buf_set_byte(b, off + 10, 84) in
  let _s11 = buf_set_byte(b, off + 11, 69) in
  let _s12 = buf_set_byte(b, off + 12, 32) in
  let _s13 = buf_set_byte(b, off + 13, 120) in
  let _end = buf_set_byte(b, off + 14, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _end) != 999999999 ? 14 : 14;

effect(mmap)
fn set_i_badseq(b:int, off:int) -> int =
  let _s0 = buf_set_byte(b, off + 0, 49) in
  let _s1 = buf_set_byte(b, off + 1, 13) in
  let _s2 = buf_set_byte(b, off + 2, 10) in
  let _end = buf_set_byte(b, off + 3, 0) in
  (_s0 + _s1 + _s2 + _end) != 999999999 ? 3 : 3;


effect(mmap)
fn starts_with_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    let p = buf_byte(b, rd64(b, 152) + i) in
    p == 0 ? ((wr64(b, 136, 1) + wr64(b, 0, 1)) != 999999999 ? b : b) : (
      buf_byte(b, rd64(b, 16) + i) == p
        ? (wr64(b, 8, i + 1) != 999999999 ? b : b)
        : ((wr64(b, 136, 0) + wr64(b, 0, 1)) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn starts_with(b:int, off:int, pfx:int) -> int =
  let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, off) + wr64(b, 152, pfx) + wr64(b, 136, 0) in
  let _b = _z != 999999999 ? iterate(starts_with_step, 128, b) : b in
  rd64(_b, 136);

effect(mmap)
fn imap_parse_tagged(b:int, line:int, tag:int) -> int =
  starts_with(b, line, tag) == 0 ? 0 : (
    let tl = cstr_len(b, tag) in
    buf_byte(b, line + tl) != 32 ? 0 : (
      let s = line + tl + 1 in
      let c0 = buf_byte(b, s + 0) in
      let c1 = buf_byte(b, s + 1) in
      let c2 = buf_byte(b, s + 2) in
      let c3 = buf_byte(b, s + 3) in
      (c0 == 79 && c1 == 75 && (c2 == 32 || c2 == 0)) ? 1 : (
        (c0 == 78 && c1 == 79 && (c2 == 32 || c2 == 0)) ? 2 : (
          (c0 == 66 && c1 == 65 && c2 == 68 && (c3 == 32 || c3 == 0)) ? 3 : 0
        )
      )
    )
  );

effect(mmap)
fn find_brace_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    i <= 0 ? ((wr64(b, 160, -1) + wr64(b, 0, 1)) != 999999999 ? b : b) : (
      buf_byte(b, rd64(b, 16) + i - 1) == 123
        ? ((wr64(b, 160, i) + wr64(b, 0, 1)) != 999999999 ? b : b)
        : (wr64(b, 8, i - 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn lit_digits_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let j = rd64(b, 8) in
    let end = rd64(b, 168) in
    let v = rd64(b, 56) in
    let d = rd64(b, 176) in
    j >= end ? (
      let out = d == 0 ? 0 : (v > 4096 ? -1 : (1000000 + v)) in
      (wr64(b, 136, out) + wr64(b, 0, 1)) != 999999999 ? b : b
    ) : (
      let ch = buf_byte(b, rd64(b, 16) + j) in
      (ch < 48 || ch > 57) ? ((wr64(b, 136, 0) + wr64(b, 0, 1)) != 999999999 ? b : b) : (
        v > 4096
          ? ((wr64(b, 136, -1) + wr64(b, 0, 1)) != 999999999 ? b : b)
          : ((wr64(b, 56, v * 10 + (ch - 48)) + wr64(b, 176, d + 1) + wr64(b, 8, j + 1)) != 999999999 ? b : b)
      )
    )
  );

effect(mmap)
fn imap_parse_trailing_literal(b:int, line:int) -> int =
  let len = cstr_len(b, line) in
  (len < 3 || buf_byte(b, line + len - 1) != 125) ? 0 : (
    let _z = wr64(b, 0, 0) + wr64(b, 8, len - 1) + wr64(b, 16, line) + wr64(b, 160, -1) in
    let _b1 = _z != 999999999 ? iterate(find_brace_step, 512, b) : b in
    let start = rd64(_b1, 160) in
    start < 0 ? 0 : (
      let _z2 = wr64(_b1, 0, 0) + wr64(_b1, 8, start) + wr64(_b1, 16, line) + wr64(_b1, 168, len - 1) + wr64(_b1, 56, 0) + wr64(_b1, 176, 0) + wr64(_b1, 136, 0) in
      let _b2 = _z2 != 999999999 ? iterate(lit_digits_step, 32, _b1) : _b1 in
      rd64(_b2, 136)
    )
  );

effect(mmap)
fn imap_validate_req(b:int, user:int, passw:int, mb:int, seqset:int) -> int =
  imap_str_ok(b, user, 128) == 0 ? 2 : (
    imap_str_ok(b, passw, 128) == 0 ? 3 : (
      imap_str_ok(b, mb, 128) == 0 ? 4 : (
        mail_token_ok(b, seqset, 32) == 0 ? 5 : 0
      )
    )
  );

effect(mmap)
fn imap_st_parsers(b:int) -> int =
  let _t = set_i_tag(b, 20000) in
  let g = _t & 0 in
  let _0 = set_i_ok(b, 20100) in
  let p0 = imap_parse_tagged(b, 20100 + (_0 & 0), 20000 + g) == 1 ? 1 : 0 in
  let _1 = set_i_no(b, 20100) in
  let p1 = imap_parse_tagged(b, 20100 + (_1 & 0), 20000 + g) == 2 ? 1 : 0 in
  let _2 = set_i_bad(b, 20100) in
  let p2 = imap_parse_tagged(b, 20100 + (_2 & 0), 20000 + g) == 3 ? 1 : 0 in
  let _3 = set_i_wtag(b, 20100) in
  let p3 = imap_parse_tagged(b, 20100 + (_3 & 0), 20000 + g) == 0 ? 1 : 0 in
  let _4 = set_i_okay(b, 20100) in
  let p4 = imap_parse_tagged(b, 20100 + (_4 & 0), 20000 + g) == 0 ? 1 : 0 in
  let _5 = set_i_lit17(b, 20100) in
  let p5 = imap_parse_trailing_literal(b, 20100 + (_5 & 0)) == 1000017 ? 1 : 0 in
  let _6 = set_i_litbig(b, 20100) in
  let p6 = imap_parse_trailing_literal(b, 20100 + (_6 & 0)) == -1 ? 1 : 0 in
  let _7 = set_i_nolit(b, 20100) in
  let p7 = imap_parse_trailing_literal(b, 20100 + (_7 & 0)) == 0 ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7;

effect(mmap)
fn imap_st_validate(b:int) -> int =
  let _a = set_i_u(b, 22000) in
  let _b = set_i_p(b, 22200) in
  let _c = set_i_mb(b, 22400) in
  let _d = set_i_seq(b, 22600) in
  let g = (_a + _b + _c + _d) * 0 in
  let p0 = imap_validate_req(b, 22000 + g, 22200, 22400, 22600) == 0 ? 1 : 0 in
  let _x1 = set_i_badu(b, 23000) in
  let p1 = imap_validate_req(b, 23000 + (_x1 & 0), 22200, 22400, 22600) == 2 ? 1 : 0 in
  let _x2 = set_i_badp(b, 23000) in
  let p2 = imap_validate_req(b, 22000, 23000 + (_x2 & 0), 22400, 22600) == 3 ? 1 : 0 in
  let _x3 = set_i_badmb(b, 23000) in
  let p3 = imap_validate_req(b, 22000, 22200, 23000 + (_x3 & 0), 22600) == 4 ? 1 : 0 in
  let _x4 = set_i_badseq(b, 23000) in
  let p4 = imap_validate_req(b, 22000, 22200, 22400, 23000 + (_x4 & 0)) == 5 ? 1 : 0 in
  let _x5 = set_bytes(b, 23000, 139, 109) in
  let p5 = imap_validate_req(b, 22000, 22200, 23000 + (_x5 & 0), 22600) == 4 ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5;

effect(mmap, net_tcp, close)
fn imap_st_tcp_neg(b:int) -> int =
  let _i0 = buf_set_byte(b, 24000, 127) in
  let _i1 = buf_set_byte(b, 24001, 0) in
  let _i2 = buf_set_byte(b, 24002, 0) in
  let _i3 = buf_set_byte(b, 24003, 1) in
  let fd = tcp_connect_raw(b, 24000 + (_i0 + _i1 + _i2 + _i3) * 0, 1) in
  fd < 0 ? 1 : (let _cl = sys_close(fd) in _cl != 999999999 ? 0 : 0);


fn imap_sm_step(state:int, cmd_id:int, status:int) -> int =
  status != 1 ? -1 :
  cmd_id == 8 ? ((state >= 1 && state <= 4) ? 5 : -1) :
  state == 0 ? (cmd_id == 0 ? 1 : -1) :
  state == 1 ? (cmd_id == 1 ? 1 : (cmd_id == 2 ? 2 : (cmd_id == 3 ? 3 : -1))) :
  state == 2 ? (cmd_id == 1 ? 2 : (cmd_id == 3 ? 3 : -1)) :
  state == 3 ? (cmd_id == 4 ? 3 : (cmd_id == 5 ? 4 : -1)) :
  state == 4 ? ((cmd_id == 5 || cmd_id == 6) ? 4 : (cmd_id == 7 ? 3 : -1)) :
  -1;

effect(mmap)
fn imap_line_kind(b:int, off:int, len:int) -> int =
  len < 4 ? -1 :
  (buf_byte(b, off) == 42 && buf_byte(b, off + 1) == 32) ? 2 :
  (buf_byte(b, off) == 43 && buf_byte(b, off + 1) == 32) ? 3 : (
    let c0 = buf_byte(b, off) in
    let alnum = ((c0 >= 65 && c0 <= 90) || (c0 >= 97 && c0 <= 122) || (c0 >= 48 && c0 <= 57)) ? 1 : 0 in
    alnum == 1 ? 1 : -1
  );

effect(mmap)
fn imap_smuggle_step(b:int, _k:int) -> int =
  rd64(b, 0) != 0 ? b : (
    let i = rd64(b, 8) in
    let off = rd64(b, 16) in
    let n = rd64(b, 24) in
    i >= n ? (wr64(b, 0, 1) != 999999999 ? b : b) : (
      let ch = buf_byte(b, off + i) in
      (ch == 13 || ch == 10 || ch == 0 || ch == 123)
        ? ((wr64(b, 136, 1) + wr64(b, 0, 1)) != 999999999 ? b : b)
        : (wr64(b, 8, i + 1) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn imap_has_inj_or_lit_smuggle(b:int, off:int, len:int) -> int =
  let _z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, off) + wr64(b, 24, len) + wr64(b, 136, 0) in
  let _b = _z != 999999999 ? iterate(imap_smuggle_step, 512, b) : b in
  rd64(_b, 136);

effect(mmap)
fn imap_st_sm_guard(b:int) -> int =
  let s0 = imap_sm_step(0, 0, 1) in
  let s1 = imap_sm_step(s0, 2, 1) in
  let s2 = imap_sm_step(s1, 3, 1) in
  let s3 = imap_sm_step(s2, 5, 1) in
  let s4 = imap_sm_step(s3, 6, 1) in
  let s5 = imap_sm_step(s4, 7, 1) in
  let s6 = imap_sm_step(s5, 8, 1) in
  let p_flow = (s0 == 1 && s1 == 2 && s2 == 3 && s3 == 4 && s4 == 4 && s5 == 3 && s6 == 5) ? 1 : 0 in
  let p_rej_sel_unauth = imap_sm_step(1, 5, 1) == -1 ? 1 : 0 in
  let p_rej_fetch_no_sel = imap_sm_step(3, 6, 1) == -1 ? 1 : 0 in
  let p_rej_dbl_tls = imap_sm_step(2, 2, 1) == -1 ? 1 : 0 in
  let p_rej_bad_status = imap_sm_step(1, 3, 0) == -1 ? 1 : 0 in
  let p_rej_logout_init = imap_sm_step(0, 8, 1) == -1 ? 1 : 0 in
  let _t0 = buf_set_byte(b, 25000, 65) in
  let _t1 = buf_set_byte(b, 25001, 49) in
  let _t2 = buf_set_byte(b, 25002, 32) in
  let _t3 = buf_set_byte(b, 25003, 79) in
  let _t4 = buf_set_byte(b, 25004, 75) in
  let p_kind_tagged = imap_line_kind(b, 25000 + (_t0 + _t1 + _t2 + _t3 + _t4) * 0, 5) == 1 ? 1 : 0 in
  let _u0 = buf_set_byte(b, 25100, 42) in
  let _u1 = buf_set_byte(b, 25101, 32) in
  let _u2 = buf_set_byte(b, 25102, 79) in
  let _u3 = buf_set_byte(b, 25103, 75) in
  let p_kind_untagged = imap_line_kind(b, 25100 + (_u0 + _u1 + _u2 + _u3) * 0, 4) == 2 ? 1 : 0 in
  let _m0 = buf_set_byte(b, 25200, 73) in
  let _m1 = buf_set_byte(b, 25201, 78) in
  let _m2 = buf_set_byte(b, 25202, 13) in
  let _m3 = buf_set_byte(b, 25203, 10) in
  let _m4 = buf_set_byte(b, 25204, 65) in
  let p_inj_crlf = imap_has_inj_or_lit_smuggle(b, 25200 + (_m0 + _m1 + _m2 + _m3 + _m4) * 0, 5) == 1 ? 1 : 0 in
  let _c0 = buf_set_byte(b, 25300, 73) in
  let _c1 = buf_set_byte(b, 25301, 78) in
  let _c2 = buf_set_byte(b, 25302, 66) in
  let _c3 = buf_set_byte(b, 25303, 79) in
  let _c4 = buf_set_byte(b, 25304, 88) in
  let _c5 = buf_set_byte(b, 25305, 47) in
  let _c6 = buf_set_byte(b, 25306, 87) in
  let p_clean_mb = imap_has_inj_or_lit_smuggle(b, 25300 + (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6) * 0, 7) == 0 ? 1 : 0 in
  p_flow + p_rej_sel_unauth + p_rej_fetch_no_sel + p_rej_dbl_tls + p_rej_bad_status + p_rej_logout_init + p_kind_tagged + p_kind_untagged + p_inj_crlf + p_clean_mb;

effect(mmap, net_tcp, close, write)
fn cmd_imap_selftest(b:int) -> int =
  let pass = imap_st_parsers(b) + imap_st_validate(b) + imap_st_tcp_neg(b) + imap_st_sm_guard(b) in
  let fail = 25 - pass in
  let _0 = wr_selftest_hdr(b) in
  let _1 = fail == 0 ? wr_pass_word(b) : wr_fail_word(b) in
  let _2 = wr_pass_kv(b) in
  let _3 = print_u32(b, 1, pass) in
  let _4 = wr_fail_kv(b) in
  let _5 = print_u32(b, 1, fail) in
  let _6 = wr_nl(b) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6) != 999999999 ? (fail == 0 ? 0 : 1) : 1;

effect(mmap, write)
fn cmd_imap_parse_tagged(b:int) -> int =
  let _l0 = copy_argv(b, 2, 12288, 511) in
  let _l1 = copy_argv(b, 3, 12850, 31) in
  let rc = imap_parse_tagged(b, 12288 + (_l0 & 0), 12850 + (_l1 & 0)) in
  let _w = print_u32(b, 1, rc) in
  let _n = wr_nl(b) in
  (_w + _n) != 999999999 ? (rc == 0 ? 1 : 0) : 1;

effect(mmap, write)
fn cmd_imap_parse_literal(b:int) -> int =
  let _l0 = copy_argv(b, 2, 12288, 511) in
  let r = imap_parse_trailing_literal(b, 12288 + (_l0 & 0)) in
  let out = r >= 1000000 ? (r - 1000000) : r in
  let _w = print_i32(b, 1, out) in
  let _n = wr_nl(b) in
  (_w + _n) != 999999999 ? (r < 0 ? 1 : 0) : 1;

effect(mmap, write)
fn cmd_imap_validate_req(b:int) -> int =
  let _l0 = copy_argv(b, 2, 12288, 255) in
  let _l1 = copy_argv(b, 3, 12600, 255) in
  let _l2 = copy_argv(b, 4, 12900, 255) in
  let _l3 = copy_argv(b, 5, 13200, 63) in
  let g = (_l0 + _l1 + _l2 + _l3) * 0 in
  let rc = imap_validate_req(b, 12288 + g, 12600, 12900, 13200) in
  let _w = print_u32(b, 1, rc) in
  let _n = wr_nl(b) in
  (_w + _n) != 999999999 ? rc : rc;


effect(mmap, net_tcp, close, write)
fn dispatch(b:int, argc:int) -> int =
  argc < 2 ? (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2) : (
    let r0 = ((argv_len(b, 1) == 10 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 102 && cli_argv_byte(1, 6) == 116 && cli_argv_byte(1, 7) == 101 && cli_argv_byte(1, 8) == 115 && cli_argv_byte(1, 9) == 116) && argc == 2) ? cmd_imap_selftest(b) : -1 in
    let r1 = r0 >= 0 ? r0 : (((argv_len(b, 1) == 11 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 112 && cli_argv_byte(1, 3) == 114 && cli_argv_byte(1, 4) == 111 && cli_argv_byte(1, 5) == 98 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 45 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 99 && cli_argv_byte(1, 10) == 112) && argc == 4) ? cmd_probe_tcp(b) : -1) in
    let r2 = r1 >= 0 ? r1 : (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 112 && cli_argv_byte(1, 3) == 97 && cli_argv_byte(1, 4) == 114 && cli_argv_byte(1, 5) == 115 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 45 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 97 && cli_argv_byte(1, 10) == 103 && cli_argv_byte(1, 11) == 103 && cli_argv_byte(1, 12) == 101 && cli_argv_byte(1, 13) == 100) && argc == 4) ? cmd_imap_parse_tagged(b) : -1) in
    let r3 = r2 >= 0 ? r2 : (((argv_len(b, 1) == 15 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 112 && cli_argv_byte(1, 3) == 97 && cli_argv_byte(1, 4) == 114 && cli_argv_byte(1, 5) == 115 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 45 && cli_argv_byte(1, 8) == 108 && cli_argv_byte(1, 9) == 105 && cli_argv_byte(1, 10) == 116 && cli_argv_byte(1, 11) == 101 && cli_argv_byte(1, 12) == 114 && cli_argv_byte(1, 13) == 97 && cli_argv_byte(1, 14) == 108) && argc == 3) ? cmd_imap_parse_literal(b) : -1) in
    let r4 = r3 >= 0 ? r3 : (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 118 && cli_argv_byte(1, 3) == 97 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 100 && cli_argv_byte(1, 7) == 97 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 101 && cli_argv_byte(1, 10) == 45 && cli_argv_byte(1, 11) == 114 && cli_argv_byte(1, 12) == 101 && cli_argv_byte(1, 13) == 113) && argc == 6) ? cmd_imap_validate_req(b) : -1) in
    r4 >= 0 ? r4 : (let _u = wr_usage(b) in _u != 999999999 ? 2 : 2)
  );

effect(mmap, net_tcp, close, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(32768) in
  dispatch(b, cli_argc() + argc_dummy - argc_dummy);

