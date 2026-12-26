// Split module 2 of greenchat_subsystems_core.gs (Contour 5, <60KB)
// Compile entry with: --dep greenchat_subsystems_core_p2.gs


effect(mmap)
fn is_res_p_1(b:int, ln:int) -> int =
  ((((ln) >= 15 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 99 && buf_byte(b, 3072 + 7) == 111 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 112 && buf_byte(b, 3072 + 10) == 111 && buf_byte(b, 3072 + 11) == 114 && buf_byte(b, 3072 + 12) == 97 && buf_byte(b, 3072 + 13) == 116 && buf_byte(b, 3072 + 14) == 101))
  || (((ln) >= 16 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 95 && buf_byte(b, 3072 + 7) == 99 && buf_byte(b, 3072 + 8) == 111 && buf_byte(b, 3072 + 9) == 114 && buf_byte(b, 3072 + 10) == 112 && buf_byte(b, 3072 + 11) == 111 && buf_byte(b, 3072 + 12) == 114 && buf_byte(b, 3072 + 13) == 97 && buf_byte(b, 3072 + 14) == 116 && buf_byte(b, 3072 + 15) == 101))) ? 1 : 0;

effect(mmap)
fn is_reserved_username(b:int, ln:int) -> int =
  (is_res_e_0(b, ln) != 0 || is_res_e_1(b, ln) != 0 || is_res_e_2(b, ln) != 0 || is_res_e_3(b, ln) != 0 || is_res_e_4(b, ln) != 0 || is_res_e_5(b, ln) != 0 || is_res_e_6(b, ln) != 0 || is_res_e_7(b, ln) != 0 || is_res_p_0(b, ln) != 0 || is_res_p_1(b, ln) != 0) ? 1 : 0;

// === read effective UID from /proc/self/status ===
effect(mmap, openat, read, close)
fn proc_euid_find_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let ln = rd64(b, 216) in
    i + 5 >= ln ? (wr64(b, 24, 1) != 999999999 ? b : b) : (
      ((i == 0 || buf_byte(b, 1048576 + i - 1) == 10)
       && buf_byte(b, 1048576 + i) == 85
       && buf_byte(b, 1048576 + i + 1) == 105
       && buf_byte(b, 1048576 + i + 2) == 100
       && buf_byte(b, 1048576 + i + 3) == 58) ? (
        wr64(b, 24, 1) + wr64(b, 128, i + 4) != 999999999 ? b : b
      ) : b
    )
  );

effect(mmap)
fn proc_skip_ws_step(b:int, _i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let p = rd64(b, 128) in
    let c = buf_byte(b, 1048576 + p) in
    (c == 9 || c == 32) ? (wr64(b, 128, p + 1) != 999999999 ? b : b) : (wr64(b, 40, 1) != 999999999 ? b : b)
  );

effect(mmap)
fn proc_skip_num_step(b:int, _i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let p = rd64(b, 128) in
    let c = buf_byte(b, 1048576 + p) in
    (c >= 48 && c <= 57) ? (wr64(b, 128, p + 1) != 999999999 ? b : b) : (wr64(b, 40, 1) != 999999999 ? b : b)
  );

effect(mmap)
fn proc_read_num_step(b:int, _i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let p = rd64(b, 128) in
    let c = buf_byte(b, 1048576 + p) in
    (c >= 48 && c <= 57) ? (
      (wr64(b, 224, rd64(b, 224) * 10 + (c - 48)) + wr64(b, 128, p + 1)) != 999999999 ? b : b
    ) : (wr64(b, 40, 1) != 999999999 ? b : b)
  );

effect(mmap, openat, read, close)
fn get_euid_proc(b:int) -> int =
  let _wp = (buf_set_byte(b, 12288 + 0, 47) + buf_set_byte(b, 12288 + 1, 112) + buf_set_byte(b, 12288 + 2, 114) + buf_set_byte(b, 12288 + 3, 111) + buf_set_byte(b, 12288 + 4, 99) + buf_set_byte(b, 12288 + 5, 47) + buf_set_byte(b, 12288 + 6, 115) + buf_set_byte(b, 12288 + 7, 101) + buf_set_byte(b, 12288 + 8, 108) + buf_set_byte(b, 12288 + 9, 102) + buf_set_byte(b, 12288 + 10, 47) + buf_set_byte(b, 12288 + 11, 115) + buf_set_byte(b, 12288 + 12, 116) + buf_set_byte(b, 12288 + 13, 97) + buf_set_byte(b, 12288 + 14, 116) + buf_set_byte(b, 12288 + 15, 117) + buf_set_byte(b, 12288 + 16, 115) + buf_set_byte(b, 12288 + 17, 0)) in
  let fd = _wp != 999999999 ? sys_openat(-100, b + 12288, 524288, 0) : -1 in
  fd < 0 ? -1 : (
    let nr = sys_read(fd, b + 1048576, 4095) in
    let _cl = sys_close(fd) in
    (_cl != 999999999 && nr > 0) ? (
      let _z = wr64(b, 24, 0) + wr64(b, 128, -1) + wr64(b, 216, nr) + wr64(b, 224, 0) in
      let _b1 = _z != 999999999 ? iterate(proc_euid_find_step, nr, b) : b in
      rd64(_b1, 128) < 0 ? -1 : (
        let _z1 = wr64(_b1, 40, 0) in
        let _b2 = _z1 != 999999999 ? iterate(proc_skip_ws_step, 16, _b1) : _b1 in
        let _z2 = wr64(_b2, 40, 0) in
        let _b3 = _z2 != 999999999 ? iterate(proc_skip_num_step, 16, _b2) : _b2 in
        let _z3 = wr64(_b3, 40, 0) in
        let _b4 = _z3 != 999999999 ? iterate(proc_skip_ws_step, 16, _b3) : _b3 in
        let _z4 = wr64(_b4, 40, 0) in
        let _b5 = _z4 != 999999999 ? iterate(proc_read_num_step, 16, _b4) : _b4 in
        rd64(_b5, 224)
      )
    ) : -1
  );

// === read_all_fd(fd, dst_off, max_bytes) -> total bytes in 216, ok in 200 (0=ok, 1=read_err, 2=too_large) ===
effect(mmap, read)
fn read_all_step(b:int, _i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let tot = rd64(b, 216) in
    let mx = rd64(b, 120) in
    tot >= mx ? (wr64(b, 24, 1) + wr64(b, 200, 2) != 999999999 ? b : b) : (
      let r = sys_read(rd64(b, 208), b + rd64(b, 104) + tot, mx - tot) in
      r < 0 ? (wr64(b, 24, 1) + wr64(b, 200, 1) != 999999999 ? b : b)
      : (r == 0 ? (wr64(b, 24, 1) != 999999999 ? b : b)
                : (wr64(b, 216, tot + r) != 999999999 ? b : b))
    )
  );

effect(mmap, read)
fn read_all_fd(b:int, fd:int, dst_off:int, max_bytes:int) -> int =
  let _z = wr64(b, 24, 0) + wr64(b, 200, 0) + wr64(b, 208, fd) + wr64(b, 104, dst_off) + wr64(b, 120, max_bytes) + wr64(b, 216, 0) in
  let _b = _z != 999999999 ? iterate(read_all_step, 4096, b) : b in
  rd64(_b, 200);

// === --verify <SHA256SUMS> ===
effect(mmap)
fn sums_eol_step(b:int, _i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let p = rd64(b, 248) in
    let tot = rd64(b, 128) in
    (p >= tot || buf_byte(b, 16384 + p) == 10 || buf_byte(b, 16384 + p) == 0)
      ? (wr64(b, 40, 1) != 999999999 ? b : b)
      : (wr64(b, 248, p + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn sums_hex_chk_step(b:int, i:int) -> int =
  is_lower_hex(buf_byte(b, 16384 + rd64(b, 200) + i)) == 0 ? (wr64(b, 136, 0) != 999999999 ? b : b) : b;

effect(mmap)
fn sums_cp_path_step(b:int, i:int) -> int =
  buf_set_byte(b, 12288 + i, buf_byte(b, 16384 + rd64(b, 200) + 66 + i)) != 999999999 ? b : b;

effect(mmap)
fn sums_cmp_hex_step(b:int, i:int) -> int =
  buf_byte(b, 16384 + rd64(b, 200) + i) != buf_byte(b, 1600 + i) ? (wr64(b, 136, 0) != 999999999 ? b : b) : b;

effect(mmap, openat, read, write, close)
fn verify_line_step(b:int, _i:int) -> int =
  rd64(b, 16) != 0 ? b : (
    let p = rd64(b, 200) in
    let tot = rd64(b, 128) in
    p >= tot ? (wr64(b, 16, 1) != 999999999 ? b : b) : (
      let _ze = wr64(b, 40, 0) + wr64(b, 248, p) in
      let _be = _ze != 999999999 ? iterate(sums_eol_step, 4096, b) : b in
      let eol = rd64(_be, 248) in
      let llen = eol - p in
      llen == 0 ? (
        wr64(_be, 200, eol + 1) != 999999999 ? _be : _be
      ) : (
        let _zh = wr64(_be, 136, 1) in
        let _bh = (llen >= 67 && _zh != 999999999) ? iterate(sums_hex_chk_step, 64, _be) : _be in
        let sep_ok = (llen >= 67 && buf_byte(_bh, 16384 + p + 64) == 32 && (buf_byte(_bh, 16384 + p + 65) == 32 || buf_byte(_bh, 16384 + p + 65) == 42)) ? 1 : 0 in
        (llen < 67 || rd64(_bh, 136) == 0 || sep_ok == 0) ? (
          let _e = wr_fail_malformed(_bh) + wr64(_bh, 16, 1) + wr64(_bh, 224, 1) in
          _e != 999999999 ? _bh : _bh
        ) : (
          let plen = llen - 66 in
          let _bp = iterate(sums_cp_path_step, plen, _bh) in
          let _n0 = buf_set_byte(_bp, 12288 + plen, 0) in
          // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 0 | 0400000 | 02000000 = 655360
          let ffd = _n0 != 999999999 ? sys_openat(-100, _bp + 12288, 655360, 0) : -1 in
          ffd < 0 ? (
            let _e = wr_fail_open_tgt(_bp) + wr64(_bp, 16, 1) + wr64(_bp, 224, 1) in
            _e != 999999999 ? _bp : _bp
          ) : (
            let rerr = read_all_fd(_bp, ffd, 81920, 966656) in
            let _cl = sys_close(ffd) in
            rerr != 0 ? (
              let _e = (rerr == 2 ? wr_fail_tgt_large(_bp) : wr_fail_read_tgt(_bp)) + wr64(_bp, 16, 1) + wr64(_bp, 224, 1) + _cl in
              _e != 999999999 ? _bp : _bp
            ) : (
              let fsz = rd64(_bp, 216) in
              let _sh = sha256_compute(_bp, 81920, fsz) in
              let _zc = wr64(_bp, 136, 1) + wr64(_bp, 240, rd64(_bp, 240) + 1) in
              let _bc = (_sh + _zc) != 999999999 ? iterate(sums_cmp_hex_step, 64, _bp) : _bp in
              rd64(_bc, 136) == 0 ? (
                let _e = wr_fail_hash_mm(_bc) + wr64(_bc, 16, 1) + wr64(_bc, 224, 1) in
                _e != 999999999 ? _bc : _bc
              ) : (
                let _ok = wr64(_bc, 232, rd64(_bc, 232) + 1) + wr64(_bc, 200, eol + 1) in
                _ok != 999999999 ? _bc : _bc
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, write, close)
fn cmd_verify(b:int) -> int =
  let pl = copy_argv(b, 2, 12288, 4095) in
  pl < 0 ? (let _e = wr_fail_open_sums(b) in _e != 999999999 ? 1 : 1) : (
    let fd = sys_openat(-100, b + 12288, 655360, 0) in
    fd < 0 ? (let _e = wr_fail_open_sums(b) in _e != 999999999 ? 1 : 1) : (
      let rerr = read_all_fd(b, fd, 16384, 65535) in
      let _cl = sys_close(fd) in
      rerr != 0 ? (
        let _e = (rerr == 2 ? wr_fail_sums_large(b) : wr_fail_read_sums(b)) + _cl in
        _e != 999999999 ? 1 : 1
      ) : (
        let tot = rd64(b, 216) in
        let _n0 = buf_set_byte(b, 16384 + tot, 0) in
        let _z = wr64(b, 16, 0) + wr64(b, 128, tot) + wr64(b, 200, 0) + wr64(b, 224, 0) + wr64(b, 232, 0) + wr64(b, 240, 0) in
        let _bf = (_n0 + _z) != 999999999 ? iterate(verify_line_step, 1024, b) : b in
        rd64(_bf, 224) != 0 ? 1 : (
          rd64(_bf, 240) == 0 ? (let _e = wr_fail_empty_sums(_bf) in _e != 999999999 ? 1 : 1) : (
            let _o = out_reset(_bf) + out_byte(_bf, 71) + out_byte(_bf, 65) + out_byte(_bf, 84) + out_byte(_bf, 69) + out_byte(_bf, 95) + out_byte(_bf, 80) + out_byte(_bf, 65) + out_byte(_bf, 83) + out_byte(_bf, 83) + out_byte(_bf, 32)
                   + out_u64(_bf, rd64(_bf, 232)) + out_byte(_bf, 47) + out_u64(_bf, rd64(_bf, 240)) + out_byte(_bf, 10) in
            _o != 999999999 ? out_flush(_bf, 1) : 0
          )
        )
      )
    )
  );

// === --selftest ===
effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  let _wk = (buf_set_byte(b, 2304 + 0, 49) + buf_set_byte(b, 2304 + 1, 50) + buf_set_byte(b, 2304 + 2, 51) + buf_set_byte(b, 2304 + 3, 52) + buf_set_byte(b, 2304 + 4, 53) + buf_set_byte(b, 2304 + 5, 54) + buf_set_byte(b, 2304 + 6, 55) + buf_set_byte(b, 2304 + 7, 56) + buf_set_byte(b, 2304 + 8, 57) + buf_set_byte(b, 2304 + 9, 48) + buf_set_byte(b, 2304 + 10, 49) + buf_set_byte(b, 2304 + 11, 50) + buf_set_byte(b, 2304 + 12, 51) + buf_set_byte(b, 2304 + 13, 52) + buf_set_byte(b, 2304 + 14, 53) + buf_set_byte(b, 2304 + 15, 54) + buf_set_byte(b, 2304 + 16, 55) + buf_set_byte(b, 2304 + 17, 56) + buf_set_byte(b, 2304 + 18, 57) + buf_set_byte(b, 2304 + 19, 48)) in
  let _h = _wk != 999999999 ? hotp_6(b, 2304, 20, 0) : 0 in
  let t_ok = (buf_byte(b, 1052672 + 0) == 55 && buf_byte(b, 1052672 + 1) == 53 && buf_byte(b, 1052672 + 2) == 53
           && buf_byte(b, 1052672 + 3) == 50 && buf_byte(b, 1052672 + 4) == 50 && buf_byte(b, 1052672 + 5) == 52) ? 1 : 0 in
  (_h != 999999999 && t_ok == 0) ? (let _e = wr_fail_totp_st(b) in _e != 999999999 ? 1 : 1) : (
    let _w1 = (buf_set_byte(b, 3072 + 0, 49) + buf_set_byte(b, 3072 + 1, 54) + buf_set_byte(b, 3072 + 2, 57) + buf_set_byte(b, 3072 + 3, 46) + buf_set_byte(b, 3072 + 4, 50) + buf_set_byte(b, 3072 + 5, 53) + buf_set_byte(b, 3072 + 6, 52) + buf_set_byte(b, 3072 + 7, 46) + buf_set_byte(b, 3072 + 8, 49) + buf_set_byte(b, 3072 + 9, 54) + buf_set_byte(b, 3072 + 10, 57) + buf_set_byte(b, 3072 + 11, 46) + buf_set_byte(b, 3072 + 12, 50) + buf_set_byte(b, 3072 + 13, 53) + buf_set_byte(b, 3072 + 14, 52)) in
    let ok1 = (_w1 != 999999999 && parse_ipv4_mem(b, 3072, 15) != 0 && is_forbidden_v4(rd64(b, 104)) != 0) ? 1 : 0 in
    let _w2 = (buf_set_byte(b, 3072 + 0, 56) + buf_set_byte(b, 3072 + 1, 46) + buf_set_byte(b, 3072 + 2, 56) + buf_set_byte(b, 3072 + 3, 46) + buf_set_byte(b, 3072 + 4, 56) + buf_set_byte(b, 3072 + 5, 46) + buf_set_byte(b, 3072 + 6, 56)) in
    let ok2 = (_w2 != 999999999 && parse_ipv4_mem(b, 3072, 7) != 0 && is_forbidden_v4(rd64(b, 104)) == 0) ? 1 : 0 in
    (ok1 == 0 || ok2 == 0) ? 1 : (
      let _z = iterate(sha_blk_zero_step, 32, b) in
      let _sb = buf_set_byte(_z, 1052928 + 1, 32) in
      let lzb = _sb != 999999999 ? leading_zero_bits(_z, 1052928) : 0 in
      lzb != 10 ? 1 : (let _o = wr_ok_selftest(b) in _o != 999999999 ? 0 : 0)
    )
  );

// === pow-clz <hex64> ===
effect(mmap)
fn load_hex64_step(b:int, i:int) -> int =
  let hi = hex_val(cli_argv_byte(rd64(b, 208), i * 2)) in
  let lo = hex_val(cli_argv_byte(rd64(b, 208), i * 2 + 1)) in
  buf_set_byte(b, 1052928 + i, (hi << 4) | lo) != 999999999 ? b : b;

effect(mmap, write)
fn cmd_pow_clz(b:int) -> int =
  is_hex64_lower_argv(b, 2) == 0 ? (let _e = wr_err_hex64(b) in _e != 999999999 ? 1 : 1) : (
    let _z = wr64(b, 208, 2) in
    let _b1 = _z != 999999999 ? iterate(load_hex64_step, 32, b) : b in
    let lzb = leading_zero_bits(_b1, 1052928) in
    let _o = out_reset(_b1) + out_u64(_b1, lzb) + out_byte(_b1, 10) in
    _o != 999999999 ? out_flush(_b1, 1) : 0
  );

// === pow-verify <salt> <nonce> <bits> ===
effect(mmap)
fn salt_chk_step(b:int, i:int) -> int =
  is_lower_hex(cli_argv_byte(2, i)) == 0 ? (wr64(b, 200, 0) != 999999999 ? b : b) : b;

effect(mmap, write)
fn cmd_pow_verify(b:int) -> int =
  parse_u64_argv(b, 4) == 0 ? (let _e = wr_err_bits(b) in _e != 999999999 ? 1 : 1) : (
    let bits = rd64(b, 216) in
    (bits < 1 || bits > 32) ? (let _e = wr_err_bits(b) in _e != 999999999 ? 1 : 1) : (
      let _zs = wr64(b, 200, 1) in
      let _bs = (argv_len(b, 2) == 16 && _zs != 999999999) ? iterate(salt_chk_step, 16, b) : b in
      (argv_len(b, 2) != 16 || rd64(_bs, 200) == 0) ? (let _e = wr_err_salt(_bs) in _e != 999999999 ? 1 : 1) : (
        let nlen = argv_len(b, 3) in
        (nlen == 0 || nlen > 64) ? (let _e = wr_err_nonce(_bs) in _e != 999999999 ? 1 : 1) : (
          let _zm = wr64(_bs, 88, 4096) in
          let _m1 = _zm != 999999999 ? msg_append_argv(_bs, 2) : 0 in
          let _m2 = _m1 != 999999999 ? buf_set_byte(_bs, rd64(_bs, 88), 58) : 0 in
          let _m3 = _m2 != 999999999 ? wr64(_bs, 88, rd64(_bs, 88) + 1) : 0 in
          let _m4 = _m3 != 999999999 ? msg_append_argv(_bs, 3) : 0 in
          let _sh = _m4 != 999999999 ? sha256_compute(_bs, 4096, rd64(_bs, 88) - 4096) : 0 in
          let lzb = _sh != 999999999 ? leading_zero_bits(_bs, 1536) : 0 in
          lzb < bits ? (let _e = wr_reject_nl(_bs) in _e != 999999999 ? 1 : 1) : (
            let _o = out_reset(_bs) + out_byte(_bs, 79) + out_byte(_bs, 75) + out_byte(_bs, 32) + out_u64(_bs, lzb) + out_byte(_bs, 10) in
            _o != 999999999 ? out_flush(_bs, 1) : 0
          )
        )
      )
    )
  );

// === totp-code <base32> <at_sec> ===
effect(mmap, write)
fn cmd_totp_code(b:int) -> int =
  base32_decode_argv(b, 2) == 0 ? (let _e = wr_err_base32(b) in _e != 999999999 ? 1 : 1) : (
    let slen = rd64(b, 192) in
    parse_u64_argv(b, 3) == 0 ? (let _e = wr_err_at_sec(b) in _e != 999999999 ? 1 : 1) : (
      let at_sec = rd64(b, 216) in
      let _h = hotp_6(b, 2688, slen, at_sec / 30) in
      let _o = _h != 999999999 ? (out_reset(b) + out_mem(b, 1052672, 6) + out_byte(b, 10)) : 0 in
      _o != 999999999 ? out_flush(b, 1) : 0
    )
  );

// === totp-verify <base32> <code> <window> <at_sec> ===
effect(mmap)
fn totp_ver_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let win = rd64(b, 128) in
    let d = i - win in
    let cnt = rd64(b, 136) + d in
    cnt < 0 ? b : (
      let _h = hotp_6(b, 2688, rd64(b, 192), cnt) in
      let eq = (_h != 999999999
        && buf_byte(b, 1052672 + 0) == cli_argv_byte(3, 0)
        && buf_byte(b, 1052672 + 1) == cli_argv_byte(3, 1)
        && buf_byte(b, 1052672 + 2) == cli_argv_byte(3, 2)
        && buf_byte(b, 1052672 + 3) == cli_argv_byte(3, 3)
        && buf_byte(b, 1052672 + 4) == cli_argv_byte(3, 4)
        && buf_byte(b, 1052672 + 5) == cli_argv_byte(3, 5)) ? 1 : 0 in
      eq != 0 ? (wr64(b, 24, 1) + wr64(b, 144, cnt) != 999999999 ? b : b) : b
    )
  );

effect(mmap, write)
fn wr_fail_nl(b:int) -> int =
  let _o = out_reset(b) + out_byte(b, 70) + out_byte(b, 65) + out_byte(b, 73) + out_byte(b, 76) + out_byte(b, 10) in
  _o != 999999999 ? out_flush(b, 1) : 0;

effect(mmap, write)
fn cmd_totp_verify(b:int) -> int =
  argv_len(b, 3) != 6 ? (let _e = wr_fail_nl(b) in _e != 999999999 ? 1 : 1) : (
    base32_decode_argv(b, 2) == 0 ? (let _e = wr_err_base32(b) in _e != 999999999 ? 1 : 1) : (
      let slen = rd64(b, 192) in
      parse_i64_argv(b, 4) == 0 ? (let _e = wr_err_window(b) in _e != 999999999 ? 1 : 1) : (
        let win = rd64(b, 216) in
        (win < 0 || win > 10) ? (let _e = wr_err_window(b) in _e != 999999999 ? 1 : 1) : (
          parse_u64_argv(b, 5) == 0 ? (let _e = wr_err_at_sec(b) in _e != 999999999 ? 1 : 1) : (
            let cnt = rd64(b, 216) / 30 in
            let _z = wr64(b, 24, 0) + wr64(b, 128, win) + wr64(b, 136, cnt) + wr64(b, 192, slen) in
            let _bf = _z != 999999999 ? iterate(totp_ver_step, win * 2 + 1, b) : b in
            rd64(_bf, 24) == 0 ? (let _e = wr_fail_nl(_bf) in _e != 999999999 ? 1 : 1) : (
              let _o = out_reset(_bf) + out_byte(_bf, 79) + out_byte(_bf, 75) + out_byte(_bf, 32) + out_i64(_bf, rd64(_bf, 144)) + out_byte(_bf, 10) in
              _o != 999999999 ? out_flush(_bf, 1) : 0
            )
          )
        )
      )
    )
  );

effect(mmap)
fn trim_l_step(b:int, _i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let l = rd64(b, 128) in
    let r = rd64(b, 136) in
    (l < r && is_ws(buf_byte(b, 81920 + l)) != 0) ? (wr64(b, 128, l + 1) != 999999999 ? b : b)
                                                  : (wr64(b, 24, 1) != 999999999 ? b : b)
  );

effect(mmap)
fn trim_r_step(b:int, _i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let l = rd64(b, 128) in
    let r = rd64(b, 136) in
    (r > l && is_ws(buf_byte(b, 81920 + r - 1)) != 0) ? (wr64(b, 136, r - 1) != 999999999 ? b : b)
                                                      : (wr64(b, 24, 1) != 999999999 ? b : b)
  );

// === secret-file-check <path> ===
effect(mmap, openat, fstat, read, write, close)
fn cmd_secret_file_check(b:int) -> int =
  let euid = get_euid_proc(b) in
  let pl = euid >= 0 ? copy_argv(b, 2, 12288, 4095) : -1 in
  pl < 0 ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
    let fd = sys_openat(-100, b + 12288, 655360, 0) in
    (fd < 0 || euid < 0) ? (let _e = (fd >= 0 ? sys_close(fd) : 0) + wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
      let fb = sys_fstat(fd, b + 512) in
      fb != 0 ? (let _e = sys_close(fd) + wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
        let b_dev = rd64(b, 512 + 0) in
        let b_ino = rd64(b, 512 + 8) in
        let b_nlink = rd64(b, 512 + 16) in
        let b_mode = rd32le(b, 512 + 24) in
        let b_uid = rd32le(b, 512 + 28) in
        let b_size = rd64(b, 512 + 48) in
        let bad = ((b_mode & 61440) != 32768 || (b_mode & 63) != 0 || b_uid != euid || b_nlink != 1 || b_size < 1 || b_size > 4096) ? 1 : 0 in
        bad != 0 ? (let _e = sys_close(fd) + wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
          let rerr = read_all_fd(b, fd, 81920, 4097) in
          let tot = rd64(b, 216) in
          let fa = sys_fstat(fd, b + 256) in
          let _cl = sys_close(fd) in
          let same = (fa == 0
            && rd64(b, 256 + 0) == b_dev
            && rd64(b, 256 + 8) == b_ino
            && rd64(b, 256 + 16) == b_nlink
            && rd32le(b, 256 + 24) == b_mode
            && rd32le(b, 256 + 28) == b_uid
            && rd64(b, 256 + 48) == b_size
            && tot == b_size) ? 1 : 0 in
          (rerr != 0 || same == 0 || _cl == 999999999) ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
            // trim whitespace from file_buf[0..tot]
            let _zt = wr64(b, 24, 0) + wr64(b, 128, 0) + wr64(b, 136, tot) in
            let _bt1 = _zt != 999999999 ? iterate(trim_l_step, tot, b) : b in
            let _zt2 = wr64(_bt1, 24, 0) in
            let _bt2 = _zt2 != 999999999 ? iterate(trim_r_step, rd64(_bt1, 136) - rd64(_bt1, 128), _bt1) : _bt1 in
            let trimmed = rd64(_bt2, 136) - rd64(_bt2, 128) in
            trimmed == 0 ? (let _e = wr_reject_nl(_bt2) in _e != 999999999 ? 1 : 1) : (
              let _o = out_reset(_bt2) + out_byte(_bt2, 79) + out_byte(_bt2, 75) + out_byte(_bt2, 32) + out_u64(_bt2, trimmed) + out_byte(_bt2, 10) in
              _o != 999999999 ? out_flush(_bt2, 1) : 0
            )
          )
        )
      )
    )
  );

// === ratelimit-limit <group> ===
effect(mmap, write)
fn cmd_ratelimit_limit(b:int) -> int =
  ((argv_len(b, 2) == 4 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 117 && cli_argv_byte(2, 2) == 116 && cli_argv_byte(2, 3) == 104)) ? out_pair_u64(b, 20, 10) : (((argv_len(b, 2) == 3 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 112 && cli_argv_byte(2, 2) == 105)) ? out_pair_u64(b, 100, 10) : (((argv_len(b, 2) == 11 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 112 && cli_argv_byte(2, 2) == 105 && cli_argv_byte(2, 3) == 95 && cli_argv_byte(2, 4) == 105 && cli_argv_byte(2, 5) == 110 && cli_argv_byte(2, 6) == 103 && cli_argv_byte(2, 7) == 114 && cli_argv_byte(2, 8) == 101 && cli_argv_byte(2, 9) == 115 && cli_argv_byte(2, 10) == 115)) ? out_pair_u64(b, 6000, 10) : (((argv_len(b, 2) == 14 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 112 && cli_argv_byte(2, 2) == 105 && cli_argv_byte(2, 3) == 95 && cli_argv_byte(2, 4) == 99 && cli_argv_byte(2, 5) == 114 && cli_argv_byte(2, 6) == 101 && cli_argv_byte(2, 7) == 100 && cli_argv_byte(2, 8) == 101 && cli_argv_byte(2, 9) == 110 && cli_argv_byte(2, 10) == 116 && cli_argv_byte(2, 11) == 105 && cli_argv_byte(2, 12) == 97 && cli_argv_byte(2, 13) == 108)) ? out_pair_u64(b, 300, 10) : (((argv_len(b, 2) == 11 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 112 && cli_argv_byte(2, 2) == 105 && cli_argv_byte(2, 3) == 95 && cli_argv_byte(2, 4) == 115 && cli_argv_byte(2, 5) == 101 && cli_argv_byte(2, 6) == 115 && cli_argv_byte(2, 7) == 115 && cli_argv_byte(2, 8) == 105 && cli_argv_byte(2, 9) == 111 && cli_argv_byte(2, 10) == 110)) ? out_pair_u64(b, 300, 10) : (((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 109 && cli_argv_byte(2, 1) == 101 && cli_argv_byte(2, 2) == 100 && cli_argv_byte(2, 3) == 105 && cli_argv_byte(2, 4) == 97)) ? out_pair_u64(b, 240, 10) : (((argv_len(b, 2) == 4 && cli_argv_byte(2, 0) == 115 && cli_argv_byte(2, 1) == 121 && cli_argv_byte(2, 2) == 110 && cli_argv_byte(2, 3) == 99)) ? out_pair_u64(b, 300, 10) : (((argv_len(b, 2) == 16 && cli_argv_byte(2, 0) == 117 && cli_argv_byte(2, 1) == 115 && cli_argv_byte(2, 2) == 101 && cli_argv_byte(2, 3) == 114 && cli_argv_byte(2, 4) == 112 && cli_argv_byte(2, 5) == 111 && cli_argv_byte(2, 6) == 108 && cli_argv_byte(2, 7) == 108 && cli_argv_byte(2, 8) == 95 && cli_argv_byte(2, 9) == 105 && cli_argv_byte(2, 10) == 110 && cli_argv_byte(2, 11) == 103 && cli_argv_byte(2, 12) == 114 && cli_argv_byte(2, 13) == 101 && cli_argv_byte(2, 14) == 115 && cli_argv_byte(2, 15) == 115)) ? out_pair_u64(b, 6000, 10) : (((argv_len(b, 2) == 19 && cli_argv_byte(2, 0) == 117 && cli_argv_byte(2, 1) == 115 && cli_argv_byte(2, 2) == 101 && cli_argv_byte(2, 3) == 114 && cli_argv_byte(2, 4) == 112 && cli_argv_byte(2, 5) == 111 && cli_argv_byte(2, 6) == 108 && cli_argv_byte(2, 7) == 108 && cli_argv_byte(2, 8) == 95 && cli_argv_byte(2, 9) == 99 && cli_argv_byte(2, 10) == 114 && cli_argv_byte(2, 11) == 101 && cli_argv_byte(2, 12) == 100 && cli_argv_byte(2, 13) == 101 && cli_argv_byte(2, 14) == 110 && cli_argv_byte(2, 15) == 116 && cli_argv_byte(2, 16) == 105 && cli_argv_byte(2, 17) == 97 && cli_argv_byte(2, 18) == 108)) ? out_pair_u64(b, 80, 10) : (((argv_len(b, 2) == 8 && cli_argv_byte(2, 0) == 117 && cli_argv_byte(2, 1) == 115 && cli_argv_byte(2, 2) == 101 && cli_argv_byte(2, 3) == 114 && cli_argv_byte(2, 4) == 112 && cli_argv_byte(2, 5) == 111 && cli_argv_byte(2, 6) == 108 && cli_argv_byte(2, 7) == 108)) ? out_pair_u64(b, 120, 10) : (((argv_len(b, 2) == 15 && cli_argv_byte(2, 0) == 98 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 116 && cli_argv_byte(2, 3) == 112 && cli_argv_byte(2, 4) == 111 && cli_argv_byte(2, 5) == 108 && cli_argv_byte(2, 6) == 108 && cli_argv_byte(2, 7) == 95 && cli_argv_byte(2, 8) == 105 && cli_argv_byte(2, 9) == 110 && cli_argv_byte(2, 10) == 103 && cli_argv_byte(2, 11) == 114 && cli_argv_byte(2, 12) == 101 && cli_argv_byte(2, 13) == 115 && cli_argv_byte(2, 14) == 115)) ? out_pair_u64(b, 6000, 10) : (((argv_len(b, 2) == 18 && cli_argv_byte(2, 0) == 98 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 116 && cli_argv_byte(2, 3) == 112 && cli_argv_byte(2, 4) == 111 && cli_argv_byte(2, 5) == 108 && cli_argv_byte(2, 6) == 108 && cli_argv_byte(2, 7) == 95 && cli_argv_byte(2, 8) == 99 && cli_argv_byte(2, 9) == 114 && cli_argv_byte(2, 10) == 101 && cli_argv_byte(2, 11) == 100 && cli_argv_byte(2, 12) == 101 && cli_argv_byte(2, 13) == 110 && cli_argv_byte(2, 14) == 116 && cli_argv_byte(2, 15) == 105 && cli_argv_byte(2, 16) == 97 && cli_argv_byte(2, 17) == 108)) ? out_pair_u64(b, 80, 10) : (((argv_len(b, 2) == 7 && cli_argv_byte(2, 0) == 98 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 116 && cli_argv_byte(2, 3) == 112 && cli_argv_byte(2, 4) == 111 && cli_argv_byte(2, 5) == 108 && cli_argv_byte(2, 6) == 108)) ? out_pair_u64(b, 120, 10) : (((argv_len(b, 2) == 8 && cli_argv_byte(2, 0) == 100 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 119 && cli_argv_byte(2, 3) == 110 && cli_argv_byte(2, 4) == 108 && cli_argv_byte(2, 5) == 111 && cli_argv_byte(2, 6) == 97 && cli_argv_byte(2, 7) == 100)) ? out_pair_u64(b, 120, 10) : (((argv_len(b, 2) == 6 && cli_argv_byte(2, 0) == 117 && cli_argv_byte(2, 1) == 112 && cli_argv_byte(2, 2) == 108 && cli_argv_byte(2, 3) == 111 && cli_argv_byte(2, 4) == 97 && cli_argv_byte(2, 5) == 100)) ? out_pair_u64(b, 10, 60) : (wr_err_group(b) != 999999999 ? 1 : 1)))))))))))))));

// === ratelimit-refill <tok> <elapsed_ms> <cap> <win> ===
effect(mmap, write)
fn cmd_ratelimit_refill(b:int) -> int =
  let ok1 = parse_u64_argv(b, 2) in
  let _s1 = ok1 != 0 ? wr64(b, 1053080, rd64(b, 216)) : 0 in
  let ok2 = _s1 != 999999999 ? parse_i64_argv(b, 3) : 0 in
  let _s2 = ok2 != 0 ? wr64(b, 1053088, rd64(b, 216)) : 0 in
  let ok3 = _s2 != 999999999 ? parse_u64_argv(b, 4) : 0 in
  let _s3 = ok3 != 0 ? wr64(b, 1053096, rd64(b, 216)) : 0 in
  let ok4 = _s3 != 999999999 ? parse_u64_argv(b, 5) : 0 in
  let _s4 = ok4 != 0 ? wr64(b, 1053104, rd64(b, 216)) : 0 in
  let tok = rd64(b, 1053080) in
  let el  = rd64(b, 1053088) in
  let cap = rd64(b, 1053096) in
  let win = rd64(b, 1053104) in
  (_s4 == 999999999 || ok1 == 0 || ok2 == 0 || ok3 == 0 || ok4 == 0 || win == 0) ? (let _e = wr_err_args(b) in _e != 999999999 ? 1 : 1) : (
    let _mt = u64_mul_u128(b, cap, 1000) in
    let _sm = _mt != 999999999 ? (wr64(b, 1053112, rd64(b, 152)) + wr64(b, 1053120, rd64(b, 160))) : 0 in
    let _cur = (_sm != 999999999 && el > 0) ? (
      let _p = u64_mul_u128(b, el, cap) in
      let _d = _p != 999999999 ? u128_divmod_u64(b, rd64(b, 152), rd64(b, 160), win) : 0 in
      _d != 999999999 ? u128_add(b, tok, 0, rd64(b, 152), rd64(b, 160)) : 0
    ) : (wr64(b, 152, tok) + wr64(b, 160, 0)) in
    let mlo = rd64(b, 1053112) in let mhi = rd64(b, 1053120) in
    let clo = _cur != 999999999 ? rd64(b, 152) : 0 in let chi = _cur != 999999999 ? rd64(b, 160) : 0 in
    let gt = u128_gt(clo, chi, mlo, mhi) in
    let flo = gt != 0 ? mlo : clo in
    let fhi = gt != 0 ? mhi : chi in
    let _o = out_reset(b) + out_u128(b, flo, fhi) + out_byte(b, 10) in
    _o != 999999999 ? out_flush(b, 1) : 0
  );

// === ratelimit-ttl <cap> <win> <tok> ===
effect(mmap, write)
fn cmd_ratelimit_ttl(b:int) -> int =
  let ok1 = parse_u64_argv(b, 2) in
  let _s1 = ok1 != 0 ? wr64(b, 1053096, rd64(b, 216)) : 0 in
  let ok2 = _s1 != 999999999 ? parse_u64_argv(b, 3) : 0 in
  let _s2 = ok2 != 0 ? wr64(b, 1053104, rd64(b, 216)) : 0 in
  let ok3 = _s2 != 999999999 ? parse_u64_argv(b, 4) : 0 in
  let _s3 = ok3 != 0 ? wr64(b, 1053080, rd64(b, 216)) : 0 in
  let cap = rd64(b, 1053096) in
  let win = rd64(b, 1053104) in
  let tok = rd64(b, 1053080) in
  (_s3 == 999999999 || ok1 == 0 || ok2 == 0 || ok3 == 0 || cap == 0) ? (let _e = wr_err_args(b) in _e != 999999999 ? 1 : 1) : (
    let _mt = u64_mul_u128(b, cap, 1000) in
    let _sm = _mt != 999999999 ? (wr64(b, 1053112, rd64(b, 152)) + wr64(b, 1053120, rd64(b, 160))) : 0 in
    let mlo = _sm != 999999999 ? rd64(b, 1053112) : 0 in
    let mhi = _sm != 999999999 ? rd64(b, 1053120) : 0 in
    let gt = u128_gt(tok, 0, mlo, mhi) in
    let blo = gt != 0 ? mlo : tok in
    let bhi = gt != 0 ? mhi : 0 in
    let _s = u128_sub(b, mlo, mhi, blo, bhi) in
    let _ss = _s != 999999999 ? (wr64(b, 1053128, rd64(b, 152)) + wr64(b, 1053136, rd64(b, 160))) : 0 in
    let _n = _ss != 999999999 ? u128_mul_u64(b, rd64(b, 1053128), rd64(b, 1053136), win) : 0 in
    let _sn = _n != 999999999 ? (wr64(b, 1053144, rd64(b, 152)) + wr64(b, 1053152, rd64(b, 160))) : 0 in
    let _a = _sn != 999999999 ? u128_add(b, rd64(b, 1053144), rd64(b, 1053152), cap - 1, 0) : 0 in
    let _sa = _a != 999999999 ? (wr64(b, 1053160, rd64(b, 152)) + wr64(b, 1053168, rd64(b, 160))) : 0 in
    let _d = _sa != 999999999 ? u128_divmod_u64(b, rd64(b, 1053160), rd64(b, 1053168), cap) : 0 in
    let _sd = _d != 999999999 ? (wr64(b, 1053176, rd64(b, 152)) + wr64(b, 1053184, rd64(b, 160))) : 0 in
    let rlo = _sd != 999999999 ? rd64(b, 1053176) : 0 in
    let rhi = _sd != 999999999 ? rd64(b, 1053184) : 0 in
    let flo = (rlo == 0 && rhi == 0) ? 1 : rlo in
    let _o = out_reset(b) + out_u128(b, flo, rhi) + out_byte(b, 10) in
    _o != 999999999 ? out_flush(b, 1) : 0
  );

// === reaction-normalize <emoji> ===
effect(mmap)
fn utf8_chk_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 200) == 0) ? b : (
    let p = rd64(b, 128) in
    let r = rd64(b, 136) in
    p >= r ? (wr64(b, 24, 1) != 999999999 ? b : b) : (
      let b0 = buf_byte(b, 81920 + p) in
      let cp_adv = b0 < 128 ? ((b0 << 4) | 1)
        : (((b0 & 224) == 192 && p + 1 < r) ? ((((b0 & 31) << 6) | (buf_byte(b, 81920 + p + 1) & 63)) << 4 | 2)
        : (((b0 & 240) == 224 && p + 2 < r) ? ((((b0 & 15) << 12) | ((buf_byte(b, 81920 + p + 1) & 63) << 6) | (buf_byte(b, 81920 + p + 2) & 63)) << 4 | 3)
        : (((b0 & 248) == 240 && p + 3 < r) ? ((((b0 & 7) << 18) | ((buf_byte(b, 81920 + p + 1) & 63) << 12) | ((buf_byte(b, 81920 + p + 2) & 63) << 6) | (buf_byte(b, 81920 + p + 3) & 63)) << 4 | 4)
        : 0))) in
      cp_adv == 0 ? (wr64(b, 200, 0) != 999999999 ? b : b) : (
        let cp = cp_adv >> 4 in
        let adv = cp_adv & 15 in
        (cp <= 31 || cp == 127 || cp == 1564 || cp == 8206 || cp == 8207
         || (cp >= 8234 && cp <= 8238) || (cp >= 8294 && cp <= 8297))
          ? (wr64(b, 200, 0) != 999999999 ? b : b)
          : (wr64(b, 128, p + adv) + wr64(b, 144, rd64(b, 144) + 1) != 999999999 ? b : b)
      )
    )
  );

effect(mmap, write)
fn cmd_reaction_normalize(b:int) -> int =
  let ln = copy_argv(b, 2, 81920, 4095) in
  ln <= 0 ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
    let _zt = wr64(b, 24, 0) + wr64(b, 128, 0) + wr64(b, 136, ln) in
    let _bt1 = _zt != 999999999 ? iterate(trim_l_step, ln, b) : b in
    let _zt2 = wr64(_bt1, 24, 0) in
    let _bt2 = _zt2 != 999999999 ? iterate(trim_r_step, rd64(_bt1, 136) - rd64(_bt1, 128), _bt1) : _bt1 in
    let l = rd64(_bt2, 128) in
    let r = rd64(_bt2, 136) in
    l >= r ? (let _e = wr_reject_nl(_bt2) in _e != 999999999 ? 1 : 1) : (
      let _zu = wr64(_bt2, 24, 0) + wr64(_bt2, 200, 1) + wr64(_bt2, 144, 0) in
      let _bu = _zu != 999999999 ? iterate(utf8_chk_step, r - l + 1, _bt2) : _bt2 in
      let cps = rd64(_bu, 144) in
      (rd64(_bu, 200) == 0 || cps > 16) ? (let _e = wr_reject_nl(_bu) in _e != 999999999 ? 1 : 1) : (
        let _o = out_reset(_bu) + out_byte(_bu, 79) + out_byte(_bu, 75) + out_byte(_bu, 32) + out_u64(_bu, cps) + out_byte(_bu, 10) in
        _o != 999999999 ? out_flush(_bu, 1) : 0
      )
    )
  );

// === reaction-page-int <ignored> <raw> <fallback> <allow_zero> ===
effect(mmap, write)
fn cmd_reaction_page_int(b:int) -> int =
  let okf = parse_u64_argv(b, 4) in let fb = rd64(b, 216) in
  let oka = parse_u64_argv(b, 5) in let az = rd64(b, 216) in
  (okf == 0 || oka == 0) ? 1 : (
    (argv_len(b, 3) == 4 && cli_argv_byte(3, 0) == 110 && cli_argv_byte(3, 1) == 117 && cli_argv_byte(3, 2) == 108 && cli_argv_byte(3, 3) == 108) ? (
      let _o = out_reset(b) + out_u64(b, fb) + out_byte(b, 10) in
      _o != 999999999 ? out_flush(b, 1) : 0
    ) : (
      let rlen = argv_len(b, 3) in
      rlen == 0 ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
        (az != 0 && (argv_len(b, 3) == 1 && cli_argv_byte(3, 0) == 48)) ? (let _o = wr_0_nl(b) in _o != 999999999 ? 0 : 0) : (
          let c0 = cli_argv_byte(3, 0) in
          (c0 < 49 || c0 > 57) ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
            (parse_u64_argv(b, 3) == 0 || u64_lt(9007199254740991, rd64(b, 216)) != 0)
              ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1)
              : (let _o = out_reset(b) + out_u64(b, rd64(b, 216)) + out_byte(b, 10) in _o != 999999999 ? out_flush(b, 1) : 0)
          )
        )
      )
    )
  );

// === pay-limit <level> <TX|DAILY> ===
effect(mmap, write)
fn cmd_pay_limit(b:int) -> int =
  let ok = parse_u64_argv(b, 2) in
  let lvl = ok != 0 ? rd64(b, 216) : 0 in
  let sl = (lvl == 1 || lvl == 2) ? lvl : 0 in
  let is_tx = (argv_len(b, 3) == 2 && cli_argv_byte(3, 0) == 84 && cli_argv_byte(3, 1) == 88) ? 1 : 0 in
  let is_dy = (argv_len(b, 3) == 5 && cli_argv_byte(3, 0) == 68 && cli_argv_byte(3, 1) == 65 && cli_argv_byte(3, 2) == 73 && cli_argv_byte(3, 3) == 76 && cli_argv_byte(3, 4) == 89) ? 1 : 0 in
  (is_tx == 0 && is_dy == 0) ? (let _e = wr_err_kind(b) in _e != 999999999 ? 1 : 1) : (
    let usd = is_tx != 0 ? (sl == 0 ? 200 : (sl == 1 ? 1000 : 10000))
                         : (sl == 0 ? 1000 : (sl == 1 ? 5000 : 50000)) in
    let _o = out_reset(b) + out_u64(b, usd * 1000000000) + out_byte(b, 10) in
    _o != 999999999 ? out_flush(b, 1) : 0
  );

// === solvency-* ===
effect(mmap, write)
fn emit_solv_hash_sum(b:int, slo:int, shi:int) -> int =
  let _sh = sha256_compute(b, 4096, rd64(b, 88) - 4096) in
  let _o = _sh != 999999999 ? (out_reset(b) + out_mem(b, 1600, 64) + out_byte(b, 32) + out_u128(b, slo, shi) + out_byte(b, 10)) : 0 in
  _o != 999999999 ? out_flush(b, 1) : 0;

effect(mmap, write)
fn cmd_solvency_leaf(b:int) -> int =
  is_hex64_lower_argv(b, 3) == 0 ? (let _e = wr_err_hash(b) in _e != 999999999 ? 1 : 1) : (
    parse_u128_argv(b, 4) == 0 ? (let _e = wr_err_amount(b) in _e != 999999999 ? 1 : 1) : (
      let alo = rd64(b, 152) in let ahi = rd64(b, 160) in
      (alo == 0 && ahi == 0) ? (let _e = wr_err_amount(b) in _e != 999999999 ? 1 : 1) : (
        let _z = wr64(b, 88, 4096) + msg_solv_leaf_p1(b) + msg_append_argv(b, 2) + msg_solv_leaf_p2(b) + msg_append_argv(b, 3) + msg_solv_leaf_p3(b) + msg_append_u128(b, alo, ahi) + msg_solv_end(b) in
        _z != 999999999 ? emit_solv_hash_sum(b, alo, ahi) : 0
      )
    )
  );

effect(mmap, write)
fn cmd_solvency_node(b:int) -> int =
  let h1 = is_hex64_lower_argv(b, 2) in
  let h2 = is_hex64_lower_argv(b, 4) in
  let ok1 = parse_u128_argv(b, 3) in let llo = rd64(b, 152) in let lhi = rd64(b, 160) in
  let ok2 = parse_u128_argv(b, 5) in let rlo = rd64(b, 152) in let rhi = rd64(b, 160) in
  (h1 == 0 || h2 == 0 || ok1 == 0 || ok2 == 0) ? (let _e = wr_err_node(b) in _e != 999999999 ? 1 : 1) : (
    let _sa = u128_add(b, llo, lhi, rlo, rhi) in
    let slo = rd64(b, 152) in let shi = rd64(b, 160) in
    let _z = _sa + wr64(b, 88, 4096) + msg_solv_node_p1(b) + msg_append_argv(b, 2) + msg_solv_node_p2(b) + msg_append_u128(b, llo, lhi) + msg_solv_node_p3(b) + msg_append_argv(b, 4) + msg_solv_node_p4(b) + msg_append_u128(b, rlo, rhi) + msg_solv_end(b) in
    _z != 999999999 ? emit_solv_hash_sum(b, slo, shi) : 0
  );

effect(mmap, write)
fn cmd_solvency_unary(b:int) -> int =
  let h1 = is_hex64_lower_argv(b, 2) in
  let ok1 = parse_u128_argv(b, 3) in let clo = rd64(b, 152) in let chi = rd64(b, 160) in
  (h1 == 0 || ok1 == 0) ? (let _e = wr_err_unary(b) in _e != 999999999 ? 1 : 1) : (
    let _z = wr64(b, 88, 4096) + msg_solv_unary_p1(b) + msg_append_argv(b, 2) + msg_solv_unary_p2(b) + msg_append_u128(b, clo, chi) + msg_solv_end(b) in
    _z != 999999999 ? emit_solv_hash_sum(b, clo, chi) : 0
  );

effect(mmap, write)
fn cmd_solvency_empty(b:int) -> int =
  let _z = wr64(b, 88, 4096) + msg_solv_empty_p1(b) + msg_append_argv(b, 2) + msg_solv_end(b) in
  _z != 999999999 ? emit_solv_hash_sum(b, 0, 0) : 0;

// === username-check <name> ===
effect(mmap)
fn uname_low_step(b:int, i:int) -> int =
  let c = to_lower_ascii(cli_argv_byte(2, i)) in
  let ok = i == 0 ? ((c >= 97 && c <= 122) ? 1 : 0)
                  : (((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0) in
  ok == 0 ? (wr64(b, 200, 0) != 999999999 ? b : b)
          : (buf_set_byte(b, 3072 + i, c) != 999999999 ? b : b);

effect(mmap, write)
fn cmd_username_check(b:int) -> int =
  let ln = argv_len(b, 2) in
  (ln < 4 || ln > 32) ? (let _e = wr_invalid_nl(b) in _e != 999999999 ? 1 : 1) : (
    let _z = wr64(b, 200, 1) in
    let _b = _z != 999999999 ? iterate(uname_low_step, ln, b) : b in
    rd64(_b, 200) == 0 ? (let _e = wr_invalid_nl(_b) in _e != 999999999 ? 1 : 1) : (
      let _n0 = buf_set_byte(_b, 3072 + ln, 0) in
      (_n0 != 999999999 && is_reserved_username(_b, ln) != 0) ? (let _e = wr_reserved_nl(_b) in _e != 999999999 ? 1 : 1) : (
        let _o = out_reset(_b) + out_byte(_b, 79) + out_byte(_b, 75) + out_byte(_b, 32) + out_mem(_b, 3072, ln) + out_byte(_b, 10) in
        _o != 999999999 ? out_flush(_b, 1) : 0
      )
    )
  );

// === msg-kind-mime <kind> <mime> ===
effect(mmap)
fn mime_low_step(b:int, i:int) -> int =
  buf_set_byte(b, 3072 + i, to_lower_ascii(cli_argv_byte(3, i))) != 999999999 ? b : b;

effect(mmap, write)
fn cmd_msg_kind_mime(b:int) -> int =
  let raw_ln = argv_len(b, 3) in
  let ln = raw_ln > 127 ? 127 : raw_ln in
  let _b = iterate(mime_low_step, ln, b) in
  let is_ph = ((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 112 && cli_argv_byte(2, 1) == 104 && cli_argv_byte(2, 2) == 111 && cli_argv_byte(2, 3) == 116 && cli_argv_byte(2, 4) == 111)) ? 1 : 0 in
  let is_vi = ((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 118 && cli_argv_byte(2, 1) == 105 && cli_argv_byte(2, 2) == 100 && cli_argv_byte(2, 3) == 101 && cli_argv_byte(2, 4) == 111)) ? 1 : 0 in
  let is_vo = ((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 118 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 105 && cli_argv_byte(2, 3) == 99 && cli_argv_byte(2, 4) == 101)) ? 1 : 0 in
  let is_au = ((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 117 && cli_argv_byte(2, 2) == 100 && cli_argv_byte(2, 3) == 105 && cli_argv_byte(2, 4) == 111)) ? 1 : 0 in
  let ok_im = (((ln) >= 6 && buf_byte(b, 3072 + 0) == 105 && buf_byte(b, 3072 + 1) == 109 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 103 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 47)) ? 1 : 0 in
  let ok_vi = (((ln) >= 6 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 111 && buf_byte(b, 3072 + 5) == 47)) ? 1 : 0 in
  let ok_au = (((ln) >= 6 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 111 && buf_byte(b, 3072 + 5) == 47)) ? 1 : 0 in
  let bad = ((is_ph != 0 && ok_im == 0) || (is_vi != 0 && ok_vi == 0) || ((is_vo != 0 || is_au != 0) && ok_au == 0)) ? 1 : 0 in
  bad != 0 ? (let _e = wr_reject_nl(_b) in _e != 999999999 ? 1 : 1)
           : (let _o = wr_ok_nl(_b) in _o != 999999999 ? 0 : 0);

// === msg-physical-kind <kind> ===
effect(mmap, write)
fn cmd_msg_physical_kind(b:int) -> int =
  ((argv_len(b, 2) == 4 && cli_argv_byte(2, 0) == 110 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 116 && cli_argv_byte(2, 3) == 101) || (argv_len(b, 2) == 7 && cli_argv_byte(2, 0) == 99 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 110 && cli_argv_byte(2, 3) == 116 && cli_argv_byte(2, 4) == 97 && cli_argv_byte(2, 5) == 99 && cli_argv_byte(2, 6) == 116) || (argv_len(b, 2) == 8 && cli_argv_byte(2, 0) == 108 && cli_argv_byte(2, 1) == 111 && cli_argv_byte(2, 2) == 99 && cli_argv_byte(2, 3) == 97 && cli_argv_byte(2, 4) == 116 && cli_argv_byte(2, 5) == 105 && cli_argv_byte(2, 6) == 111 && cli_argv_byte(2, 7) == 110))
    ? (let _o = wr_text_nl(b) in _o != 999999999 ? 0 : 0)
  : ((argv_len(b, 2) == 5 && cli_argv_byte(2, 0) == 97 && cli_argv_byte(2, 1) == 117 && cli_argv_byte(2, 2) == 100 && cli_argv_byte(2, 3) == 105 && cli_argv_byte(2, 4) == 111)
    ? (let _o = wr_file_nl(b) in _o != 999999999 ? 0 : 0)
  : (
    let ln = copy_argv(b, 2, 3072, 511) in
    let _o = out_reset(b) + out_mem(b, 3072, ln) + out_byte(b, 10) in
    _o != 999999999 ? out_flush(b, 1) : 0
  ));

// === msg-draft-gen <text> ===
effect(mmap, write)
fn cmd_msg_draft_gen(b:int) -> int =
  let ln = copy_argv(b, 2, 81920, 4095) in
  ln <= 0 ? (let _e = wr_reject_nl(b) in _e != 999999999 ? 1 : 1) : (
    let _zt = wr64(b, 24, 0) + wr64(b, 128, 0) + wr64(b, 136, ln) in
    let _bt1 = _zt != 999999999 ? iterate(trim_l_step, ln, b) : b in
    let _zt2 = wr64(_bt1, 24, 0) in
    let _bt2 = _zt2 != 999999999 ? iterate(trim_r_step, rd64(_bt1, 136) - rd64(_bt1, 128), _bt1) : _bt1 in
    let l = rd64(_bt2, 128) in
    let tlen = rd64(_bt2, 136) - l in
    (tlen == 0 || tlen > 64) ? (let _e = wr_reject_nl(_bt2) in _e != 999999999 ? 1 : 1) : (
      let _o = out_reset(_bt2) + out_byte(_bt2, 79) + out_byte(_bt2, 75) + out_byte(_bt2, 32) + out_mem(_bt2, 81920 + l, tlen) + out_byte(_bt2, 10) in
      _o != 999999999 ? out_flush(_bt2, 1) : 0
    )
  );

// === netguard-ip <ip> ===
effect(mmap, write)
fn cmd_netguard_ip(b:int) -> int =
  let ln = copy_argv(b, 2, 3072, 255) in
  ln <= 0 ? (let _e = wr_forbidden_nl(b) in _e != 999999999 ? 1 : 1) : (
    parse_ipv4_mem(b, 3072, ln) != 0 ? (
      is_forbidden_v4(rd64(b, 104)) != 0 ? (let _e = wr_forbidden_nl(b) in _e != 999999999 ? 1 : 1)
                                         : (let _o = wr_allow_nl(b) in _o != 999999999 ? 0 : 0)
    ) : (
      parse_ipv6_mem(b, 3072, ln) != 0 ? (
        is_forbidden_v6(b) != 0 ? (let _e = wr_forbidden_nl(b) in _e != 999999999 ? 1 : 1)
                                : (let _o = wr_allow_nl(b) in _o != 999999999 ? 0 : 0)
      ) : (
        let _e = wr_forbidden_nl(b) in _e != 999999999 ? 1 : 1
      )
    )
  );

// === ops-lock-timeout <val> ===
effect(mmap, write)
fn cmd_ops_lock_timeout(b:int) -> int =
  (argv_len(b, 2) == 0 || parse_i64_argv(b, 2) == 0 || rd64(b, 216) < 0 || rd64(b, 216) > 3600)
    ? (let _o = wr_600_nl(b) in _o != 999999999 ? 0 : 0)
    : (let _o = out_reset(b) + out_i64(b, rd64(b, 216)) + out_byte(b, 10) in _o != 999999999 ? out_flush(b, 1) : 0);

// === dispatch (flat, zero deep nesting) ===
effect(mmap, openat, fstat, read, write, close)
fn dispatch_a(b:int, argc:int) -> int =
  let r0 = ((argv_len(b, 1) == 10 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 115 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 102 && cli_argv_byte(1, 6) == 116 && cli_argv_byte(1, 7) == 101 && cli_argv_byte(1, 8) == 115 && cli_argv_byte(1, 9) == 116)) ? cmd_selftest(b) : -1 in
  let r1 = r0 >= 0 ? r0 : (((argv_len(b, 1) == 8 && cli_argv_byte(1, 0) == 45 && cli_argv_byte(1, 1) == 45 && cli_argv_byte(1, 2) == 118 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 114 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 102 && cli_argv_byte(1, 7) == 121) && argc == 3) ? cmd_verify(b) : -1) in
  let r2 = r1 >= 0 ? r1 : (((argv_len(b, 1) == 7 && cli_argv_byte(1, 0) == 112 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 119 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 99 && cli_argv_byte(1, 5) == 108 && cli_argv_byte(1, 6) == 122) && argc == 3) ? cmd_pow_clz(b) : -1) in
  let r3 = r2 >= 0 ? r2 : (((argv_len(b, 1) == 10 && cli_argv_byte(1, 0) == 112 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 119 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 118 && cli_argv_byte(1, 5) == 101 && cli_argv_byte(1, 6) == 114 && cli_argv_byte(1, 7) == 105 && cli_argv_byte(1, 8) == 102 && cli_argv_byte(1, 9) == 121) && argc == 5) ? cmd_pow_verify(b) : -1) in
  let r4 = r3 >= 0 ? r3 : (((argv_len(b, 1) == 9 && cli_argv_byte(1, 0) == 116 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 112 && cli_argv_byte(1, 4) == 45 && cli_argv_byte(1, 5) == 99 && cli_argv_byte(1, 6) == 111 && cli_argv_byte(1, 7) == 100 && cli_argv_byte(1, 8) == 101) && argc == 4) ? cmd_totp_code(b) : -1) in
  let r5 = r4 >= 0 ? r4 : (((argv_len(b, 1) == 11 && cli_argv_byte(1, 0) == 116 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 112 && cli_argv_byte(1, 4) == 45 && cli_argv_byte(1, 5) == 118 && cli_argv_byte(1, 6) == 101 && cli_argv_byte(1, 7) == 114 && cli_argv_byte(1, 8) == 105 && cli_argv_byte(1, 9) == 102 && cli_argv_byte(1, 10) == 121) && argc == 6) ? cmd_totp_verify(b) : -1) in
  let r6 = r5 >= 0 ? r5 : (((argv_len(b, 1) == 17 && cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 99 && cli_argv_byte(1, 3) == 114 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 116 && cli_argv_byte(1, 6) == 45 && cli_argv_byte(1, 7) == 102 && cli_argv_byte(1, 8) == 105 && cli_argv_byte(1, 9) == 108 && cli_argv_byte(1, 10) == 101 && cli_argv_byte(1, 11) == 45 && cli_argv_byte(1, 12) == 99 && cli_argv_byte(1, 13) == 104 && cli_argv_byte(1, 14) == 101 && cli_argv_byte(1, 15) == 99 && cli_argv_byte(1, 16) == 107) && argc == 3) ? cmd_secret_file_check(b) : -1) in
  let r7 = r6 >= 0 ? r6 : (((argv_len(b, 1) == 15 && cli_argv_byte(1, 0) == 114 && cli_argv_byte(1, 1) == 97 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 7) == 105 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 45 && cli_argv_byte(1, 10) == 108 && cli_argv_byte(1, 11) == 105 && cli_argv_byte(1, 12) == 109 && cli_argv_byte(1, 13) == 105 && cli_argv_byte(1, 14) == 116) && argc == 3) ? cmd_ratelimit_limit(b) : -1) in
  let r8 = r7 >= 0 ? r7 : (((argv_len(b, 1) == 16 && cli_argv_byte(1, 0) == 114 && cli_argv_byte(1, 1) == 97 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 7) == 105 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 45 && cli_argv_byte(1, 10) == 114 && cli_argv_byte(1, 11) == 101 && cli_argv_byte(1, 12) == 102 && cli_argv_byte(1, 13) == 105 && cli_argv_byte(1, 14) == 108 && cli_argv_byte(1, 15) == 108) && argc == 6) ? cmd_ratelimit_refill(b) : -1) in
  let r9 = r8 >= 0 ? r8 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 114 && cli_argv_byte(1, 1) == 97 && cli_argv_byte(1, 2) == 116 && cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 7) == 105 && cli_argv_byte(1, 8) == 116 && cli_argv_byte(1, 9) == 45 && cli_argv_byte(1, 10) == 116 && cli_argv_byte(1, 11) == 116 && cli_argv_byte(1, 12) == 108) && argc == 5) ? cmd_ratelimit_ttl(b) : -1) in
  r9;

effect(mmap, write)
fn dispatch_b0(b:int, argc:int) -> int =
  let r0 = ((argv_len(b, 1) == 18 && cli_argv_byte(1, 0) == 114 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 97 && cli_argv_byte(1, 3) == 99 && cli_argv_byte(1, 4) == 116 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 111 && cli_argv_byte(1, 7) == 110 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 110 && cli_argv_byte(1, 10) == 111 && cli_argv_byte(1, 11) == 114 && cli_argv_byte(1, 12) == 109 && cli_argv_byte(1, 13) == 97 && cli_argv_byte(1, 14) == 108 && cli_argv_byte(1, 15) == 105 && cli_argv_byte(1, 16) == 122 && cli_argv_byte(1, 17) == 101) && argc == 3) ? cmd_reaction_normalize(b) : -1 in
  let r1 = r0 >= 0 ? r0 : (((argv_len(b, 1) == 17 && cli_argv_byte(1, 0) == 114 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 97 && cli_argv_byte(1, 3) == 99 && cli_argv_byte(1, 4) == 116 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 111 && cli_argv_byte(1, 7) == 110 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 112 && cli_argv_byte(1, 10) == 97 && cli_argv_byte(1, 11) == 103 && cli_argv_byte(1, 12) == 101 && cli_argv_byte(1, 13) == 45 && cli_argv_byte(1, 14) == 105 && cli_argv_byte(1, 15) == 110 && cli_argv_byte(1, 16) == 116) && argc == 6) ? cmd_reaction_page_int(b) : -1) in
  let r2 = r1 >= 0 ? r1 : (((argv_len(b, 1) == 9 && cli_argv_byte(1, 0) == 112 && cli_argv_byte(1, 1) == 97 && cli_argv_byte(1, 2) == 121 && cli_argv_byte(1, 3) == 45 && cli_argv_byte(1, 4) == 108 && cli_argv_byte(1, 5) == 105 && cli_argv_byte(1, 6) == 109 && cli_argv_byte(1, 7) == 105 && cli_argv_byte(1, 8) == 116) && argc == 4) ? cmd_pay_limit(b) : -1) in
  let r3 = r2 >= 0 ? r2 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 108 && cli_argv_byte(1, 3) == 118 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 110 && cli_argv_byte(1, 6) == 99 && cli_argv_byte(1, 7) == 121 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 108 && cli_argv_byte(1, 10) == 101 && cli_argv_byte(1, 11) == 97 && cli_argv_byte(1, 12) == 102) && argc == 5) ? cmd_solvency_leaf(b) : -1) in
  let r4 = r3 >= 0 ? r3 : (((argv_len(b, 1) == 13 && cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 108 && cli_argv_byte(1, 3) == 118 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 110 && cli_argv_byte(1, 6) == 99 && cli_argv_byte(1, 7) == 121 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 110 && cli_argv_byte(1, 10) == 111 && cli_argv_byte(1, 11) == 100 && cli_argv_byte(1, 12) == 101) && argc == 6) ? cmd_solvency_node(b) : -1) in
  let r5 = r4 >= 0 ? r4 : (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 108 && cli_argv_byte(1, 3) == 118 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 110 && cli_argv_byte(1, 6) == 99 && cli_argv_byte(1, 7) == 121 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 117 && cli_argv_byte(1, 10) == 110 && cli_argv_byte(1, 11) == 97 && cli_argv_byte(1, 12) == 114 && cli_argv_byte(1, 13) == 121) && argc == 4) ? cmd_solvency_unary(b) : -1) in
  let r6 = r5 >= 0 ? r5 : (((argv_len(b, 1) == 14 && cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 111 && cli_argv_byte(1, 2) == 108 && cli_argv_byte(1, 3) == 118 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 110 && cli_argv_byte(1, 6) == 99 && cli_argv_byte(1, 7) == 121 && cli_argv_byte(1, 8) == 45 && cli_argv_byte(1, 9) == 101 && cli_argv_byte(1, 10) == 109 && cli_argv_byte(1, 11) == 112 && cli_argv_byte(1, 12) == 116 && cli_argv_byte(1, 13) == 121) && argc == 3) ? cmd_solvency_empty(b) : -1) in
  r6;
