fn sha_emit_hex_step(b:int, i:int) -> int =
  let hv = rd32le(b, 2272 + i * 4) in let h0 = 4264 in
  let z = buf_set_byte(b, 2096 + i * 8 + 0, buf_byte(b, h0 + ((hv >> 28) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 1, buf_byte(b, h0 + ((hv >> 24) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 2, buf_byte(b, h0 + ((hv >> 20) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 3, buf_byte(b, h0 + ((hv >> 16) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 4, buf_byte(b, h0 + ((hv >> 12) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 5, buf_byte(b, h0 + ((hv >> 8) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 6, buf_byte(b, h0 + ((hv >> 4) & 15)))
        + buf_set_byte(b, 2096 + i * 8 + 7, buf_byte(b, h0 + (hv & 15))) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_hex(b:int, src:int, ln:int) -> int =
  let z = wr32le(b, 2272, 1779033703) + wr32le(b, 2276, 3144134277)
        + wr32le(b, 2280, 1013904242) + wr32le(b, 2284, 2773480762)
        + wr32le(b, 2288, 1359893119) + wr32le(b, 2292, 2600822924)
        + wr32le(b, 2296, 528734635)  + wr32le(b, 2300, 1541459225)
        + wr64(b, 40, src) + wr64(b, 48, ln) + wr64(b, 64, ln / 64) in
  let b1 = z != 999999999 ? iterate(sha_full_blk_step, ln / 64, b) : b in
  let rem = ln - (ln / 64) * 64 in
  let b2 = iterate(sha_clr_tail, 128, b1) in
  let b3 = rem > 0 ? iterate(sha_copy_tail, rem, b2) : b2 in
  let zp = buf_set_byte(b3, 8704 + rem, 128) in
  let tlen = rem < 56 ? 64 : 128 in let bits = ln * 8 in
  let zl = zp + wr32be(b3, 8704 + tlen - 8, (bits >> 32) & 4294967295)
              + wr32be(b3, 8704 + tlen - 4, bits & 4294967295) in
  let b4 = zl != 999999999 ? sha_compress(b3, 8704) : b3 in
  let b5 = tlen == 128 ? sha_compress(b4, 8768) : b4 in
  let b6 = iterate(sha_emit_hex_step, 8, b5) in
  buf_set_byte(b6, 2160, 0) != 999999999 ? b6 : b6;

fn is_hex_lo(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn hex64_step(b:int, i:int) -> int =
  rd64(b, 72) == 0 ? b : (is_hex_lo(buf_byte(b, rd64(b, 80) + i)) == 0 ? (wr64(b, 72, 0) != 999999999 ? b : b) : b);

effect(mmap)
fn is_hex64_buf(b:int, off:int, ln:int) -> int =
  ln != 64 ? 0 : (
    let _z0 = wr64(b, 72, 1) in
    let _z1 = _z0 != 999999999 ? wr64(b, 80, off) : 0 in
    let b1 = _z1 != 999999999 ? iterate(hex64_step, 64, b) : b in
    rd64(b1, 72)
  );

effect(mmap)
fn eq64_bufs(b:int, a:int, c:int) -> int =
  let _z0 = wr64(b, 72, 1) in
  let _z1 = _z0 != 999999999 ? wr64(b, 80, a) : 0 in
  let _z2 = _z1 != 999999999 ? wr64(b, 88, c) : 0 in
  let b1 = _z2 != 999999999 ? iterate(streq_step, 64, b) : b in
  rd64(b1, 72);

effect(mmap, read)
fn read_all_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 32) != 0) ? b : (
    let tot = rd64(b, 16) in let cap = rd64(b, 96) in
    tot >= cap ? (wr64(b, 32, 2) != 999999999 ? b : b) : (
      let r = sys_read(rd64(b, 8), b + rd64(b, 88) + tot, cap - tot) in
      r == -4 ? b : r < 0 ? (wr64(b, 32, 1) != 999999999 ? b : b) :
      r == 0 ? (wr64(b, 24, 1) != 999999999 ? b : b) :
      (wr64(b, 16, tot + r) != 999999999 ? b : b)
    )
  );

effect(mmap, openat, read, close)
fn verify_one(b:int, hex_off:int, path_off:int) -> int =
  is_hex64_buf(b, hex_off, 64) == 0 ? 0 : (
    let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
    fd < 0 ? 0 : (
      let z = wr64(b, 8, fd) + wr64(b, 16, 0) + wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 88, 262144) + wr64(b, 96, 1048576) in
      let b1 = z != 999999999 ? iterate(read_all_step, 2048, b) : b in
      let _cl = sys_close(rd64(b1, 8)) in
      _cl == 999999999 ? 0 : (rd64(b1, 32) != 0 ? 0 : (eq64_bufs(sha256_hex(b1, 262144, rd64(b1, 16)), 2096, hex_off)))
    )
  );

effect(mmap)
fn skip_nl_step(b:int, _i:int) -> int =
  let p = rd64(b, 240) in p >= rd64(b, 232) ? b : (
    let c = buf_byte(b, 16384 + p) in (c == 10 || c == 13) ? (wr64(b, 240, p + 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn find_nl_step(b:int, _i:int) -> int =
  let p = rd64(b, 240) in p >= rd64(b, 232) ? b : (
    let c = buf_byte(b, 16384 + p) in (c == 10 || c == 13) ? b : (wr64(b, 240, p + 1) != 999999999 ? b : b)
  );

effect(mmap, openat, read, write, close)
fn verify_line_step(b:int, _i:int) -> int =
  let b0 = iterate(skip_nl_step, 16, b) in
  let ls = rd64(b0, 240) in let slen = rd64(b0, 232) in
  ls >= slen ? b0 : (
    let b1 = iterate(find_nl_step, 1024, b0) in
    let le = rd64(b1, 240) in
    let z = buf_set_byte(b1, 16384 + le, 0) + wr64(b1, 240, le < slen ? le + 1 : le) in
    let b2 = z != 999999999 ? b1 : b1 in
    (le - ls < 67 || buf_byte(b2, 16384 + ls + 64) != 32 || buf_byte(b2, 16384 + ls + 65) != 32) ?
      (wr64(b2, 256, rd64(b2, 256) + 1) != 999999999 ? b2 : b2) : (
      verify_one(b2, 16384 + ls, 16384 + ls + 66) != 0 ?
        (wr64(b2, 248, rd64(b2, 248) + 1) != 999999999 ? b2 : b2) : (
        let _w0 = sys_write(2, b2 + 4376, 5) in
        let _w1 = _w0 != 999999999 ? sys_write(2, b2 + 16384 + ls + 66, le - ls - 66) : 0 in
        let _w2 = _w1 != 999999999 ? sys_write(2, b2 + 4232, 1) : 0 in
        _w2 != 999999999 ? (wr64(b2, 256, rd64(b2, 256) + 1) != 999999999 ? b2 : b2) : b2
      )
    )
  );

effect(mmap, openat, read, write, close, exit)
fn cmd_verify(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 1310720, 1023) in
  let fd = sys_openat(0 - 100, b1 + 1310720, 655360, 0) in
  fd < 0 ? exit_lit(b1, 2, 4320, 20, 2) : (
    let z = wr64(b1, 8, fd) + wr64(b1, 16, 0) + wr64(b1, 24, 0) + wr64(b1, 32, 0) + wr64(b1, 88, 16384) + wr64(b1, 96, 65535) in
    let b2 = z != 999999999 ? iterate(read_all_step, 1024, b1) : b1 in
    let _cl = sys_close(rd64(b2, 8)) in
    let slen = _cl != 999999999 ? rd64(b2, 16) : 0 in
    let z2 = buf_set_byte(b2, 16384 + slen, 0) + wr64(b2, 232, slen) + wr64(b2, 240, 0) + wr64(b2, 248, 0) + wr64(b2, 256, 0) in
    let b3 = z2 != 999999999 ? iterate(verify_line_step, 2048, b2) : b2 in
    let ok = rd64(b3, 248) in let fail = rd64(b3, 256) in
    let pass = (fail == 0 && ok > 0) ? 1 : 0 in
    let b4 = pass != 0 ? w_lit(b3, 1, 4344, 10) : w_lit(b3, 1, 4360, 10) in
    let b5 = u128_set(b4, 624, ok, 0) in
    let b6 = w_u128(b5, 1, 624) in
    let b7 = w_lit(b6, 1, 4248, 1) in
    let b8 = u128_set(b7, 624, ok + fail, 0) in
    let b9 = w_u128(b8, 1, 624) in
    exit_lit(b9, 1, 4232, 1, pass != 0 ? 0 : 1)
  );

// --- 19 Finance Commands ---
effect(mmap, write, exit)
fn cmd_selftest(b:int) -> int =
  let _b1 = u128_set(b, 768, 10000, 0) in
  let _b2 = u128_set(_b1, 784, 15, 0) in
  u128_fee_calc(_b2, 624, 768, 784) != 0 ? sys_exit(10) :
  (rd64(_b2, 624) != 15 || rd64(_b2, 632) != 0) ? sys_exit(10) :
  let _b3 = u128_set(_b2, 768, 1, 0) in
  let _b4 = u128_set(_b3, 784, 1, 0) in
  u128_fee_calc(_b4, 624, 768, 784) != 0 ? sys_exit(11) :
  (rd64(_b4, 624) != 1 || rd64(_b4, 632) != 0) ? sys_exit(11) :
  let _b5 = u128_set(_b4, 768, 1500000, 0) in
  let _b6 = u128_set(_b5, 784, 15000, 0) in
  u128_ceil_div(_b6, 624, 768, 784) != 0 ? sys_exit(12) :
  (rd64(_b6, 624) != 100 || rd64(_b6, 632) != 0) ? sys_exit(12) :
  exit_lit(_b6, 1, 4184, 43, 0);

effect(mmap, write, exit)
fn cmd_notional(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_mul(b, 624, 768, 784) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 864) in
    let b2 = w_u128(b1, 1, 640) in
    exit_lit(b2, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_fee(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_fee_calc(b, 624, 768, 784) != 0 ? sys_exit(3) : (
    let b1 = w_u128(b, 1, 624) in
    exit_lit(b1, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_fiat_m2n(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_is_zero(b, 784) != 0 ? sys_exit(2) :
  u128_mul(b, 624, 768, 864) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 784) in
    u128_is_zero(b1, 656) == 0 ? exit_lit(b1, 2, 4384, 27, 1) : (
      let b2 = w_u128(b1, 1, 640) in
      exit_lit(b2, 1, 4232, 1, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_fiat_n2u(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_is_zero(b, 784) != 0 ? sys_exit(2) :
  u128_mul(b, 624, 768, 864) != 0 ? sys_exit(3) :
  u128_ceil_div(b, 640, 624, 784) != 0 ? sys_exit(3) : (
    let b1 = w_u128(b, 1, 640) in
    exit_lit(b1, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_fx_markup(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_fee_calc(b, 624, 768, 784) != 0 ? sys_exit(3) :
  u128_add(b, 640, 768, 624) != 0 ? sys_exit(3) : (
    let b1 = w_u128(b, 1, 640) in
    exit_lit(b1, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_card_fx(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  parse_u128_to(b, 4, 800) == 0 ? sys_exit(2) :
  parse_u128_to(b, 5, 816) == 0 ? sys_exit(2) :
  parse_u128_to(b, 6, 832) == 0 ? sys_exit(2) :
  (u128_is_zero(b, 784) != 0 || u128_is_zero(b, 800) != 0) ? sys_exit(2) :
  u128_mul(b, 624, 768, 864) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 784) in
    u128_is_zero(b1, 656) == 0 ? exit_lit(b1, 2, 4384, 27, 1) :
    u128_mul(b1, 624, 640, 864) != 0 ? sys_exit(3) :
    u128_ceil_div(b1, 672, 624, 800) != 0 ? sys_exit(3) :
    u128_add(b1, 688, 816, 832) != 0 ? sys_exit(3) :
    u128_fee_calc(b1, 624, 672, 688) != 0 ? sys_exit(3) :
    u128_add(b1, 688, 672, 624) != 0 ? sys_exit(3) : (
      let b2 = w_u128(b1, 1, 640) in
      let b3 = w_lit(b2, 1, 4240, 1) in
      let b4 = w_u128(b3, 1, 672) in
      let b5 = w_lit(b4, 1, 4240, 1) in
      let b6 = w_u128(b5, 1, 688) in
      exit_lit(b6, 1, 4232, 1, 0)
    )
  );

// 7. split-pro-rata <total> <remIdx> <w0> [w1 ...]
effect(mmap)
fn spr_parse_step(b:int, i:int) -> int =
  rd64(b, 384) != 0 ? b : (
    parse_u128_to(b, 4 + i, 1024 + i * 16) == 0 ? (wr64(b, 384, 2) != 999999999 ? b : b) :
    u128_is_zero(b, 1024 + i * 16) != 0 ? (wr64(b, 384, 2) != 999999999 ? b : b) :
    u128_add(b, 928, 928, 1024 + i * 16) != 0 ? (wr64(b, 384, 3) != 999999999 ? b : b) : b
  );

effect(mmap)
fn spr_calc_step(b:int, i:int) -> int =
  rd64(b, 384) != 0 ? b : (
    u128_mul(b, 624, 960, 1024 + i * 16) != 0 ? (wr64(b, 384, 3) != 999999999 ? b : b) : (
      let b1 = u128_divmod(b, 9216 + i * 16, 656, 624, 928) in
      let _ov = u128_add(b1, 944, 944, 9216 + i * 16) in
      _ov != 999999999 ? b1 : b1
    )
  );

effect(mmap, write)
fn spr_emit_step(b:int, i:int) -> int =
  let b1 = i > 0 ? w_lit(b, 1, 4240, 1) : b in
  w_u128(b1, 1, 9216 + i * 16);

effect(mmap, write, exit)
fn cmd_split_pr(b:int, argc:int) -> int =
  let n = argc - 4 in
  (n <= 0 || n > 64) ? sys_exit(2) :
  parse_u128_to(b, 2, 960) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 392) == 0 ? sys_exit(2) :
  rd64(b, 392) >= n ? sys_exit(2) : (
    let _z0 = u128_set(b, 928, 0, 0) in
    let _z1 = u128_set(_z0, 944, 0, 0) in
    let _z2 = wr64(_z1, 384, 0) in
    let b1 = _z2 != 999999999 ? iterate(spr_parse_step, n, _z1) : _z1 in
    rd64(b1, 384) != 0 ? sys_exit(rd64(b1, 384)) : (
      let b2 = iterate(spr_calc_step, n, b1) in
      rd64(b2, 384) != 0 ? sys_exit(rd64(b2, 384)) : (
        let _s = u128_sub(b2, 624, 960, 944) in
        let ridx = _s != 999999999 ? rd64(b2, 392) : 0 in
        let _a = u128_add(b2, 9216 + ridx * 16, 9216 + ridx * 16, 624) in
        let b3 = _a != 999999999 ? iterate(spr_emit_step, n, b2) : b2 in
        exit_lit(b3, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_env_fixed(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) :
  parse_u64_to(b, 4, 408) == 0 ? sys_exit(2) :
  parse_u128_to(b, 5, 784) == 0 ? sys_exit(2) : (
    let parts = rd64(b, 400) in let idx = rd64(b, 408) in
    let _zp = u128_set(b, 624, parts, 0) in
    (parts < 1 || parts > 1000 || idx >= parts || u128_lt(_zp, 768, 624) != 0 || u128_lt(_zp, 784, 768) == 0) ? sys_exit(1) : (
      idx == parts - 1 ? (
        let _s = u128_sub(_zp, 640, 768, 784) in
        let b1 = w_u128(_zp, 1, 640) in
        exit_lit(b1, 1, 4232, 1, 0)
      ) : (
        let b1 = u128_divmod(_zp, 640, 656, 768, 624) in
        let b2 = w_u128(b1, 1, 640) in
        exit_lit(b2, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_chain_floor(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) : (
    let dec = rd64(b, 400) in
    dec > 36 ? sys_exit(2) :
    dec == 9 ? (let b1 = w_u128(b, 1, 768) in exit_lit(b1, 1, 4632, 3, 0)) :
    dec < 9 ? (
      u128_pow10(b, 624, 9 - dec) != 0 ? sys_exit(3) :
      u128_mul(b, 640, 768, 624) != 0 ? sys_exit(3) : (
        let b1 = w_u128(b, 1, 640) in exit_lit(b1, 1, 4632, 3, 0)
      )
    ) : (
      u128_pow10(b, 624, dec - 9) != 0 ? sys_exit(3) : (
        let b1 = u128_divmod(b, 640, 656, 768, 624) in
        let b2 = w_u128(b1, 1, 640) in
        let b3 = w_lit(b2, 1, 4240, 1) in
        let b4 = w_u128(b3, 1, 656) in
        exit_lit(b4, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_chain_ceil(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) : (
    let dec = rd64(b, 400) in
    dec > 36 ? sys_exit(2) :
    dec == 9 ? (let b1 = w_u128(b, 1, 768) in exit_lit(b1, 1, 4232, 1, 0)) :
    dec < 9 ? (
      u128_pow10(b, 624, 9 - dec) != 0 ? sys_exit(3) :
      u128_mul(b, 640, 768, 624) != 0 ? sys_exit(3) : (
        let b1 = w_u128(b, 1, 640) in exit_lit(b1, 1, 4232, 1, 0)
      )
    ) : (
      u128_pow10(b, 624, dec - 9) != 0 ? sys_exit(3) :
      u128_ceil_div(b, 640, 768, 624) != 0 ? sys_exit(3) : (
        let b1 = w_u128(b, 1, 640) in exit_lit(b1, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_nano_chain(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) : (
    let dec = rd64(b, 400) in
    dec > 36 ? sys_exit(2) :
    dec == 9 ? (let b1 = w_u128(b, 1, 768) in exit_lit(b1, 1, 4232, 1, 0)) :
    dec > 9 ? (
      u128_pow10(b, 624, dec - 9) != 0 ? sys_exit(3) :
      u128_mul(b, 640, 768, 624) != 0 ? sys_exit(3) : (
        let b1 = w_u128(b, 1, 640) in exit_lit(b1, 1, 4232, 1, 0)
      )
    ) : (
      u128_pow10(b, 624, 9 - dec) != 0 ? sys_exit(3) : (
        let b1 = u128_divmod(b, 640, 656, 768, 624) in
        u128_is_zero(b1, 656) == 0 ? exit_lit(b1, 2, 4416, 23, 1) : (
          let b2 = w_u128(b1, 1, 640) in exit_lit(b2, 1, 4232, 1, 0)
        )
      )
    )
  );

effect(mmap, write, exit)
fn cmd_wfee_tot(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  parse_u128_to(b, 4, 800) == 0 ? sys_exit(2) :
  u128_mul(b, 624, 768, 784) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 880) in
    let _a = u128_add(b1, 672, 768, 640) in
    let off = _a != 999999999 ? (u128_lt(b1, 800, 672) != 0 ? 672 : 800) : 672 in
    let b2 = w_u128(b1, 1, off) in
    exit_lit(b2, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_split_fee(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 64) in
  let _cl = wr64(b1, 456, rd64(b1, 144)) in
  _cl == 999999999 ? sys_exit(2) :
  parse_u128_to(b1, 3, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b1, 4, 784) == 0 ? sys_exit(2) :
  parse_u128_to(b1, 5, 800) == 0 ? sys_exit(2) :
  u128_is_zero(b1, 768) != 0 ? exit_lit(b1, 1, 4624, 4, 0) : (
    let clen = rd64(b1, 456) in
    streq_buf_lit(b1, 9216, clen, 4664, 4) != 0 ? (
      let b2 = w_u128(b1, 1, 768) in exit_lit(b2, 1, 4632, 3, 0)
    ) : (
      let is_gc = streq_buf_lit(b1, 9216, clen, 4672, 5) in
      let b2 = is_gc != 0 ? (
        let _z0 = u128_set(b1, 624, 2, 0) in
        let _d = u128_divmod(_z0, 640, 656, 784, 624) in
        let _a = u128_add(_d, 672, 880, 784) in
        _a != 999999999 ? _d : _d
      ) : (
        let _z0 = u128_copy(b1, 640, 800) in
        u128_copy(_z0, 672, 880)
      ) in
      u128_mul(b2, 624, 768, 640) != 0 ? sys_exit(3) : (
        let b3 = u128_divmod(b2, 688, 656, 624, 672) in
        let _s = u128_sub(b3, 720, 768, 688) in
        let b4 = _s != 999999999 ? w_u128(b3, 1, 720) : b3 in
        let b5 = w_lit(b4, 1, 4240, 1) in
        let b6 = w_u128(b5, 1, 688) in
        exit_lit(b6, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_split_wfee(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 64) in
  let _cl = wr64(b1, 456, rd64(b1, 144)) in
  _cl == 999999999 ? sys_exit(2) :
  parse_u128_to(b1, 3, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b1, 4, 784) == 0 ? sys_exit(2) :
  u128_is_zero(b1, 768) != 0 ? exit_lit(b1, 1, 4640, 8, 0) : (
    let clen = rd64(b1, 456) in
    streq_buf_lit(b1, 9216, clen, 4664, 4) != 0 ? (
      let b2 = w_lit(b1, 1, 4656, 2) in
      let b3 = w_u128(b2, 1, 768) in
      let b4 = w_lit(b3, 1, 4240, 1) in
      exit_lit(b4, 1, 4624, 4, 0)
    ) : (
      u128_mul(b1, 624, 768, 880) != 0 ? sys_exit(3) :
      u128_add(b1, 640, 880, 784) != 0 ? sys_exit(3) :
      u128_ceil_div(b1, 672, 624, 640) != 0 ? sys_exit(3) : (
        let b2 = u128_lt(b1, 672, 768) != 0 ? (let _s = u128_sub(b1, 688, 768, 672) in _s != 999999999 ? b1 : b1) : u128_set(b1, 688, 0, 0) in
        let _t = u128_set(b2, 624, 2, 0) in
        let b3 = u128_divmod(_t, 800, 656, 688, 624) in
        let _s2 = u128_sub(b3, 816, 688, 800) in
        let b4 = _s2 != 999999999 ? w_u128(b3, 1, 672) : b3 in
        let b5 = w_lit(b4, 1, 4680, 3) in
        let b6 = w_u128(b5, 1, 800) in
        let b7 = w_lit(b6, 1, 4240, 1) in
        let b8 = w_u128(b7, 1, 816) in
        exit_lit(b8, 1, 4232, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_asset_notional(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) :
  parse_u128_to(b, 4, 784) == 0 ? sys_exit(2) :
  u128_pow10(b, 624, rd64(b, 400)) != 0 ? sys_exit(3) :
  u128_mul(b, 640, 768, 784) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 672, 656, 640, 624) in
    let b2 = w_u128(b1, 1, 672) in
    exit_lit(b2, 1, 4232, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_rescale(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u64_to(b, 3, 400) == 0 ? sys_exit(2) :
  parse_u64_to(b, 4, 408) == 0 ? sys_exit(2) : (
    let fs = rd64(b, 400) in let ts = rd64(b, 408) in
    fs == ts ? (let b1 = w_u128(b, 1, 768) in exit_lit(b1, 1, 4232, 1, 0)) :
    ts > fs ? (
      u128_pow10(b, 624, ts - fs) != 0 ? sys_exit(3) :
      u128_mul(b, 640, 768, 624) != 0 ? sys_exit(3) : (
        let b1 = w_u128(b, 1, 640) in exit_lit(b1, 1, 4232, 1, 0)
      )
    ) : (
      u128_pow10(b, 624, fs - ts) != 0 ? sys_exit(3) : (
        let b1 = u128_divmod(b, 640, 656, 768, 624) in
        u128_is_zero(b1, 656) == 0 ? exit_lit(b1, 2, 4440, 27, 1) : (
          let b2 = w_u128(b1, 1, 640) in exit_lit(b2, 1, 4232, 1, 0)
        )
      )
    )
  );

effect(mmap, write, exit)
fn cmd_backing(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  u128_is_zero(b, 784) != 0 ? exit_lit(b, 1, 4472, 17, 0) :
  u128_mul(b, 624, 768, 880) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 784) in
    let is_def = u128_lt(b1, 768, 784) in
    let is_sur = u128_lt(b1, 784, 768) in
    let b2 = is_def != 0 ? (let _s = u128_sub(b1, 672, 784, 768) in _s != 999999999 ? b1 : b1) : u128_set(b1, 672, 0, 0) in
    let b3 = w_u128(b2, 1, 640) in
    let b4 = w_lit(b3, 1, 4240, 1) in
    let b5 = w_u128(b4, 1, 672) in
    let b6 = w_lit(b5, 1, 4240, 1) in
    is_sur != 0 ? exit_lit(b6, 1, 4496, 8, 0) :
    is_def != 0 ? exit_lit(b6, 1, 4528, 8, 1) :
    exit_lit(b6, 1, 4512, 9, 0)
  );

effect(mmap, write, exit)
fn cmd_buyback(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  parse_u128_to(b, 4, 800) == 0 ? sys_exit(2) :
  u128_is_zero(b, 784) != 0 ? sys_exit(2) :
  u128_is_zero(b, 768) != 0 ? exit_lit(b, 1, 4544, 16, 0) :
  u128_lt(b, 768, 800) != 0 ? (
    let b1 = w_lit(b, 1, 4592, 4) in
    let b2 = w_u128(b1, 1, 768) in
    exit_lit(b2, 1, 4568, 16, 0)
  ) :
  u128_mul(b, 624, 768, 864) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 784) in
    u128_is_zero(b1, 640) != 0 ? (
      let b2 = w_lit(b1, 1, 4592, 4) in
      let b3 = w_u128(b2, 1, 768) in
      exit_lit(b3, 1, 4600, 11, 0)
    ) :
    u128_mul(b1, 624, 640, 784) != 0 ? sys_exit(3) :
    u128_ceil_div(b1, 672, 624, 864) != 0 ? sys_exit(3) : (
      let b2 = u128_lt(b1, 672, 768) != 0 ? (let _s = u128_sub(b1, 688, 768, 672) in _s != 999999999 ? b1 : b1) : u128_set(b1, 688, 0, 0) in
      let b3 = w_u128(b2, 1, 640) in
      let b4 = w_lit(b3, 1, 4240, 1) in
      let b5 = w_u128(b4, 1, 672) in
      let b6 = w_lit(b5, 1, 4240, 1) in
      let b7 = w_u128(b6, 1, 688) in
      exit_lit(b7, 1, 4616, 5, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_pnl(b:int) -> int =
  parse_u128_to(b, 2, 768) == 0 ? sys_exit(2) :
  parse_u128_to(b, 3, 784) == 0 ? sys_exit(2) :
  parse_u128_to(b, 4, 800) == 0 ? sys_exit(2) :
  u128_mul(b, 624, 768, 800) != 0 ? sys_exit(3) : (
    let b1 = u128_divmod(b, 640, 656, 624, 864) in
    let b2 = w_u128(b1, 1, 640) in
    let b3 = w_lit(b2, 1, 4240, 1) in
    u128_lt(b3, 640, 784) != 0 ? (
      let _s = u128_sub(b3, 672, 784, 640) in
      let b4 = _s != 999999999 ? w_lit(b3, 1, 4256, 1) : b3 in
      let b5 = w_u128(b4, 1, 672) in
      exit_lit(b5, 1, 4232, 1, 0)
    ) : (
      let _s = u128_sub(b3, 672, 640, 784) in
      let b4 = _s != 999999999 ? w_u128(b3, 1, 672) : b3 in
      exit_lit(b4, 1, 4232, 1, 0)
    )
  );

effect(mmap, openat, read, write, close, exit)
fn dispatch_2(b:int, argc:int) -> int =
  (streq_buf_lit(b, 2560, rd64(b, 144), 4880, 18) != 0 && argc == 4) ? cmd_chain_ceil(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 4904, 19) != 0 && argc == 4) ? cmd_nano_chain(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 4928, 20) != 0 && argc == 5) ? cmd_wfee_tot(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 4952, 9) != 0 && argc == 6) ? cmd_split_fee(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 4968, 20) != 0 && argc == 5) ? cmd_split_wfee(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 4992, 19) != 0 && argc == 5) ? cmd_asset_notional(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5016, 13) != 0 && argc == 5) ? cmd_rescale(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5032, 16) != 0 && argc == 4) ? cmd_backing(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5056, 13) != 0 && argc == 5) ? cmd_buyback(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5072, 13) != 0 && argc == 5) ? cmd_pnl(b) :
  exit_lit(b, 2, 4288, 24, 2);

effect(mmap, openat, read, write, close, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(2097152) in
  let b1 = init_all_lits(b0) in
  let b2 = init_sha256_k(b1) in
  let b3 = u128_set(b2, 848, 10, 0) in
  let b4 = u128_set(b3, 864, 1000000000, 0) in
  let b5 = u128_set(b4, 880, 10000, 0) in
  let argc = cli_argc() in
  argc < 2 ? exit_lit(b5, 2, 4096, 87, 2) : (
    let b = copy_argv_z(b5, 1, 2560, 1023) in
    streq_buf_lit(b, 2560, rd64(b, 144), 4688, 10) != 0 ? cmd_selftest(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4704, 8) != 0 && argc == 3) ? cmd_verify(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4720, 8) != 0 && argc == 4) ? cmd_notional(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4736, 3) != 0 && argc == 4) ? cmd_fee(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4744, 18) != 0 && argc == 4) ? cmd_fiat_m2n(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4768, 21) != 0 && argc == 4) ? cmd_fiat_n2u(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4792, 15) != 0 && argc == 4) ? cmd_fx_markup(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4808, 7) != 0 && argc == 7) ? cmd_card_fx(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4816, 14) != 0 && argc >= 5) ? cmd_split_pr(b, argc) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4832, 20) != 0 && argc == 6) ? cmd_env_fixed(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4856, 19) != 0 && argc == 4) ? cmd_chain_floor(b) :
    dispatch_2(b, argc)
  );
