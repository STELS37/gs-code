// Split module 1 of greenchat_subsystems_core.gs (Contour 5, <60KB)
// Compile entry with: --dep greenchat_subsystems_core_p1.gs


effect(mmap)
fn sha1_round(b:int, i:int) -> int =
  let a = rd32le(b, 1824) in let bv = rd32le(b, 1828) in
  let c = rd32le(b, 1832) in let d = rd32le(b, 1836) in let e = rd32le(b, 1840) in
  let f = i < 20 ? ((bv & c) | (((bv ^ 4294967295) & 4294967295) & d))
        : (i < 40 ? (bv ^ c ^ d)
        : (i < 60 ? ((bv & c) | (bv & d) | (c & d))
        : (bv ^ c ^ d))) in
  let k = i < 20 ? 1518500249
        : (i < 40 ? 1859775393
        : (i < 60 ? 2400959708
        : 3395469782)) in
  let tmp = (rotl32(a, 5) + (f & 4294967295) + e + k + rd32le(b, 1856 + i * 4)) & 4294967295 in
  let _z = wr32le(b, 1840, d) + wr32le(b, 1836, c) + wr32le(b, 1832, rotl32(bv, 30)) + wr32le(b, 1828, a) + wr32le(b, 1824, tmp) in
  _z != 999999999 ? b : b;

effect(mmap)
fn sha1_add_h(b:int, i:int) -> int =
  wr32le(b, 1792 + i * 4, (rd32le(b, 1792 + i * 4) + rd32le(b, 1824 + i * 4)) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha1_compress(b:int, blk_off:int) -> int =
  let _z = wr64(b, 56, blk_off) in
  let _b1 = _z != 999999999 ? iterate(sha1_w_load, 16, b) : b in
  let _b2 = iterate(sha1_w_exp, 64, _b1) in
  let _b3 = iterate(sha1_copy_h, 5, _b2) in
  let _b4 = iterate(sha1_round, 80, _b3) in
  iterate(sha1_add_h, 5, _b4);

effect(mmap)
fn sha1_full_blk_step(b:int, i:int) -> int =
  sha1_compress(b, rd64(b, 64) + i * 64);

effect(mmap)
fn sha1_emit_dig_step(b:int, i:int) -> int =
  wr32be(b, 2240 + i * 4, rd32le(b, 1792 + i * 4)) != 999999999 ? b : b;

effect(mmap)
fn sha1_compute(b:int, src:int, ln:int) -> int =
  let _i = sha1_init_h(b) + wr64(b, 64, src) in
  let nfull = ln / 64 in
  let rem = ln % 64 in
  let _b1 = _i != 999999999 ? iterate(sha1_full_blk_step, nfull, b) : b in
  let _z1 = wr64(_b1, 16, nfull * 64) in
  let _b2 = _z1 != 999999999 ? iterate(sha_blk_zero_step, 128, _b1) : _b1 in
  let _b3 = iterate(sha_blk_copy_step, rem, _b2) in
  let _p1 = buf_set_byte(_b3, 1052928 + rem, 128) in
  let tail_len = rem < 56 ? 64 : 128 in
  let bits = ln * 8 in
  let _bl = buf_set_byte(_b3, 1052928 + tail_len - 8, (bits >> 56) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 7, (bits >> 48) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 6, (bits >> 40) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 5, (bits >> 32) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 4, (bits >> 24) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 3, (bits >> 16) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 2, (bits >> 8) & 255)
          + buf_set_byte(_b3, 1052928 + tail_len - 1, bits & 255) in
  let _b4 = (_p1 + _bl) != 999999999 ? sha1_compress(_b3, 1052928) : _b3 in
  let _b5 = tail_len == 128 ? sha1_compress(_b4, 1052928 + 64) : _b4 in
  let _b6 = iterate(sha1_emit_dig_step, 5, _b5) in
  _b6 != 0 ? 0 : 0;

// === HOTP-6(key at 2304 len klen, counter) -> writes 6 ASCII digits at 1052672 ===
effect(mmap)
fn hmac_zero_k_step(b:int, i:int) -> int =
  buf_set_byte(b, 2368 + i, 0) + buf_set_byte(b, 2432 + i, 0) != 999999999 ? b : b;

effect(mmap)
fn hmac_copy_k_step(b:int, i:int) -> int =
  let kv = buf_byte(b, rd64(b, 104) + i) in
  buf_set_byte(b, 2368 + i, kv) + buf_set_byte(b, 2432 + i, kv) != 999999999 ? b : b;

effect(mmap)
fn hmac_xor_pad_step(b:int, i:int) -> int =
  let ip = buf_byte(b, 2368 + i) ^ 54 in
  let op = buf_byte(b, 2432 + i) ^ 92 in
  buf_set_byte(b, 2496 + i, ip) + buf_set_byte(b, 2432 + i, op) != 999999999 ? b : b;

effect(mmap)
fn hmac_copy_inner_dig_step(b:int, i:int) -> int =
  buf_set_byte(b, 2432 + 64 + i, buf_byte(b, 2240 + i)) != 999999999 ? b : b;

effect(mmap)
fn hotp_6(b:int, k_off:int, klen:int, counter:int) -> int =
  let _b0 = iterate(hmac_zero_k_step, 64, b) in
  let _bk = klen > 64 ? (
    let _sh = sha1_compute(_b0, k_off, klen) in
    let _z = wr64(_b0, 104, 2240) in
    (_sh + _z) != 999999999 ? iterate(hmac_copy_k_step, 20, _b0) : _b0
  ) : (
    let _z = wr64(_b0, 104, k_off) in
    _z != 999999999 ? iterate(hmac_copy_k_step, klen, _b0) : _b0
  ) in
  let _bx = iterate(hmac_xor_pad_step, 64, _bk) in
  // append 8-byte big-endian counter at 2496+64
  let _wc = buf_set_byte(_bx, 2496 + 64, (counter >> 56) & 255)
          + buf_set_byte(_bx, 2496 + 65, (counter >> 48) & 255)
          + buf_set_byte(_bx, 2496 + 66, (counter >> 40) & 255)
          + buf_set_byte(_bx, 2496 + 67, (counter >> 32) & 255)
          + buf_set_byte(_bx, 2496 + 68, (counter >> 24) & 255)
          + buf_set_byte(_bx, 2496 + 69, (counter >> 16) & 255)
          + buf_set_byte(_bx, 2496 + 70, (counter >> 8) & 255)
          + buf_set_byte(_bx, 2496 + 71, counter & 255) in
  let _h1 = _wc != 999999999 ? sha1_compute(_bx, 2496, 72) : 0 in
  let _bo = _h1 != 999999999 ? iterate(hmac_copy_inner_dig_step, 20, _bx) : _bx in
  // opad(64) || inner_dig(20) sits contiguously at 2432..2515 (Wait: 2432+64=2496!)
  let _h2 = sha1_compute(_bo, 2432, 84) in
  let off = buf_byte(_bo, 2240 + 19) & 15 in
  let bin = ((buf_byte(_bo, 2240 + off) & 127) << 24)
          | (buf_byte(_bo, 2240 + off + 1) << 16)
          | (buf_byte(_bo, 2240 + off + 2) << 8)
          | buf_byte(_bo, 2240 + off + 3) in
  let code = bin % 1000000 in
  let _wd = buf_set_byte(_bo, 1052672 + 5, 48 + (code % 10))
          + buf_set_byte(_bo, 1052672 + 4, 48 + ((code / 10) % 10))
          + buf_set_byte(_bo, 1052672 + 3, 48 + ((code / 100) % 10))
          + buf_set_byte(_bo, 1052672 + 2, 48 + ((code / 1000) % 10))
          + buf_set_byte(_bo, 1052672 + 1, 48 + ((code / 10000) % 10))
          + buf_set_byte(_bo, 1052672 + 0, 48 + ((code / 100000) % 10))
          + buf_set_byte(_bo, 1052672 + 6, 0) in
  (_h2 + _wd) != 999999999 ? 0 : 0;

// === Base32 decode argv[idx] -> 2688, length in slot 192 (returns 1/0) ===
fn b32_val(c:int) -> int =
  let u = to_upper_ascii(c) in
  (u >= 65 && u <= 90) ? (u - 65) : ((u >= 50 && u <= 55) ? (u - 24) : -1);

effect(mmap)
fn b32_step(b:int, i:int) -> int =
  rd64(b, 200) == 0 ? b : (
    let c = cli_argv_byte(rd64(b, 208), i) in
    (c == 61 || is_ws(c) != 0) ? b : (
      let v = b32_val(c) in
      v < 0 ? (wr64(b, 200, 0) != 999999999 ? b : b) : (
        let bufv = ((rd64(b, 216) << 5) | v) in
        let bits = rd64(b, 224) + 5 in
        bits >= 8 ? (
          let nbits = bits - 8 in
          let outn = rd64(b, 192) in
          outn >= 128 ? (wr64(b, 200, 0) != 999999999 ? b : b) : (
            let _w = buf_set_byte(b, 2688 + outn, (bufv >> nbits) & 255) in
            let _z = wr64(b, 192, outn + 1) + wr64(b, 216, bufv & ((1 << nbits) - 1)) + wr64(b, 224, nbits) in
            (_w + _z) != 999999999 ? b : b
          )
        ) : (
          (wr64(b, 216, bufv) + wr64(b, 224, bits)) != 999999999 ? b : b
        )
      )
    )
  );

effect(mmap)
fn base32_decode_argv(b:int, idx:int) -> int =
  let ln = argv_len(b, idx) in
  let _z = wr64(b, 200, 1) + wr64(b, 208, idx) + wr64(b, 216, 0) + wr64(b, 224, 0) + wr64(b, 192, 0) in
  let _b = _z != 999999999 ? iterate(b32_step, ln, b) : b in
  (rd64(_b, 200) != 0 && rd64(_b, 192) > 0) ? 1 : 0;

// === leading_zero_bits on 32-byte digest at off ===
effect(mmap)
fn lzb_bit_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let by = buf_byte(b, rd64(b, 104) + (i / 8)) in
    let sh = 7 - (i % 8) in
    ((by >> sh) & 1) != 0 ? (wr64(b, 24, 1) != 999999999 ? b : b)
                           : (wr64(b, 32, rd64(b, 32) + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn leading_zero_bits(b:int, off:int) -> int =
  let _z = wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 104, off) in
  let _b = _z != 999999999 ? iterate(lzb_bit_step, 256, b) : b in
  rd64(_b, 32);

// === IPv4 parser & forbidden classifier (reads from buf off, len ln; writes u32 to slot 104) ===
effect(mmap)
fn parse_v4_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 32) + i) in
    c == 46 ? (
      let digits = rd64(b, 128) in
      let oct = rd64(b, 120) in
      let part = rd64(b, 136) in
      (digits == 0 || oct >= 3 || part > 255) ? ((wr64(b, 24, 1) + wr64(b, 200, 0)) != 999999999 ? b : b) : (
        let _z = wr64(b, 104, (rd64(b, 104) << 8) | part) + wr64(b, 120, oct + 1) + wr64(b, 128, 0) + wr64(b, 136, 0) in
        _z != 999999999 ? b : b
      )
    ) : (
      (c < 48 || c > 57) ? ((wr64(b, 24, 1) + wr64(b, 200, 0)) != 999999999 ? b : b) : (
        let digits = rd64(b, 128) + 1 in
        let part = rd64(b, 136) * 10 + (c - 48) in
        (digits > 3 || part > 255) ? ((wr64(b, 24, 1) + wr64(b, 200, 0)) != 999999999 ? b : b) : (
          (wr64(b, 128, digits) + wr64(b, 136, part)) != 999999999 ? b : b
        )
      )
    )
  );

effect(mmap)
fn parse_ipv4_mem(b:int, off:int, ln:int) -> int =
  ln <= 0 ? 0 : (
    let _z = wr64(b, 24, 0) + wr64(b, 32, off) + wr64(b, 104, 0) + wr64(b, 120, 0) + wr64(b, 128, 0) + wr64(b, 136, 0) + wr64(b, 200, 1) in
    let _b = _z != 999999999 ? iterate(parse_v4_step, ln, b) : b in
    (rd64(_b, 200) != 0 && rd64(_b, 120) == 3 && rd64(_b, 128) > 0 && rd64(_b, 136) <= 255) ? (
      let _f = wr64(_b, 104, ((rd64(_b, 104) << 8) | rd64(_b, 136)) & 4294967295) in
      _f != 999999999 ? 1 : 1
    ) : 0
  );

fn v4_cidr(n:int, base:int, bits:int) -> int =
  let mask = bits == 0 ? 0 : ((4294967295 << (32 - bits)) & 4294967295) in
  ((n & mask) == (base & mask)) ? 1 : 0;

fn is_forbidden_v4(n:int) -> int =
  let c0 = v4_cidr(n, 0, 8) in
  let c1 = v4_cidr(n, 167772160, 8) in
  let c2 = v4_cidr(n, 1681915904, 10) in
  let c3 = v4_cidr(n, 2130706432, 8) in
  let c4 = v4_cidr(n, 2851995648, 16) in
  let c5 = v4_cidr(n, 2886729728, 12) in
  let c6 = v4_cidr(n, 3221225472, 24) in
  let c7 = v4_cidr(n, 3221225984, 24) in
  let c8 = v4_cidr(n, 3232235520, 16) in
  let c9 = v4_cidr(n, 3323068416, 15) in
  let c10 = v4_cidr(n, 3325256704, 24) in
  let c11 = v4_cidr(n, 3405803776, 24) in
  let c12 = v4_cidr(n, 3758096384, 4) in
  let c13 = v4_cidr(n, 4026531840, 4) in
  (c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12 + c13) != 0 ? 1 : 0;

// === IPv6 parser & forbidden classifier ===
// Slots: 2816=head(16B), 2848=tail(16B), 2880=out(16B)
effect(mmap)
fn v6_find_dc_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    let ln = rd64(b, 120) in
    i + 1 >= ln ? (wr64(b, 24, 1) != 999999999 ? b : b) : (
      let off = rd64(b, 32) in
      (buf_byte(b, off + i) == 58 && buf_byte(b, off + i + 1) == 58) ? (
        rd64(b, 128) >= 0 ? ((wr64(b, 24, 1) + wr64(b, 200, 0)) != 999999999 ? b : b)
                           : (wr64(b, 128, i) != 999999999 ? b : b)
      ) : b
    )
  );

// Parse IPv6 group list from (src_off, src_len) into dst_off; count in slot 192; ok in 200
effect(mmap)
fn v6_grp_end_step(b:int, _i:int) -> int =
  rd64(b, 40) != 0 ? b : (
    let end = rd64(b, 48) in
    let ln = rd64(b, 144) in
    (end >= ln || buf_byte(b, rd64(b, 136) + end) == 58) ? (wr64(b, 40, 1) != 999999999 ? b : b)
                                                           : (wr64(b, 48, end + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn v6_grp_hasdot_step(b:int, i:int) -> int =
  buf_byte(b, rd64(b, 136) + rd64(b, 152) + i) == 46 ? (wr64(b, 160, 1) != 999999999 ? b : b) : b;

effect(mmap)
fn v6_grp_hex_step(b:int, i:int) -> int =
  rd64(b, 200) == 0 ? b : (
    let hv = hex_val(buf_byte(b, rd64(b, 136) + rd64(b, 152) + i)) in
    hv < 0 ? (wr64(b, 200, 0) != 999999999 ? b : b)
           : (wr64(b, 168, (rd64(b, 168) << 4) | hv) != 999999999 ? b : b)
  );

effect(mmap)
fn v6_groups_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 200) == 0) ? b : (
    let pos = rd64(b, 152) in
    let ln = rd64(b, 144) in
    pos >= ln ? (wr64(b, 24, 1) != 999999999 ? b : b) : (
      let _z0 = wr64(b, 40, 0) + wr64(b, 48, pos) in
      let _b1 = _z0 != 999999999 ? iterate(v6_grp_end_step, ln + 1, b) : b in
      let end = rd64(_b1, 48) in
      let glen = end - pos in
      glen == 0 ? (wr64(_b1, 200, 0) != 999999999 ? _b1 : _b1) : (
        let _z1 = wr64(_b1, 160, 0) in
        let _b2 = _z1 != 999999999 ? iterate(v6_grp_hasdot_step, glen, _b1) : _b1 in
        let has_dot = rd64(_b2, 160) in
        let dst = rd64(_b2, 176) in
        let outn = rd64(_b2, 192) in
        let _ok = has_dot != 0 ? (
          (end != ln || outn + 4 > 16) ? wr64(_b2, 200, 0) : (
            let ok4 = parse_ipv4_mem(_b2, rd64(_b2, 136) + pos, glen) in
            ok4 == 0 ? wr64(_b2, 200, 0) : (
              let v4 = rd64(_b2, 104) in
              let _w = wr32be(_b2, dst + outn, v4) in
              _w != 999999999 ? wr64(_b2, 192, outn + 4) : 0
            )
          )
        ) : (
          (glen > 4 || outn + 2 > 16) ? wr64(_b2, 200, 0) : (
            let _zh = wr64(_b2, 168, 0) in
            let _b3 = _zh != 999999999 ? iterate(v6_grp_hex_step, glen, _b2) : _b2 in
            rd64(_b3, 200) == 0 ? 0 : (
              let hv = rd64(_b3, 168) in
              let _w = buf_set_byte(_b3, dst + outn, (hv >> 8) & 255) + buf_set_byte(_b3, dst + outn + 1, hv & 255) in
              _w != 999999999 ? wr64(_b3, 192, outn + 2) : 0
            )
          )
        ) in
        _ok != 999999999 ? (
          end == ln ? (wr64(_b2, 24, 1) != 999999999 ? _b2 : _b2) : (
            end + 1 == ln ? (wr64(_b2, 200, 0) != 999999999 ? _b2 : _b2)
                          : (wr64(_b2, 152, end + 1) != 999999999 ? _b2 : _b2)
          )
        ) : _b2
      )
    )
  );

effect(mmap)
fn parse_ipv6_groups(b:int, src_off:int, src_len:int, dst_off:int) -> int =
  let _z = wr64(b, 192, 0) + wr64(b, 200, 1) in
  src_len == 0 ? 1 : (
    let _z2 = wr64(b, 24, 0) + wr64(b, 136, src_off) + wr64(b, 144, src_len) + wr64(b, 152, 0) + wr64(b, 176, dst_off) in
    let _b = (_z + _z2) != 999999999 ? iterate(v6_groups_step, 16, b) : b in
    rd64(_b, 200)
  );

effect(mmap)
fn v6_zero_out_step(b:int, i:int) -> int = buf_set_byte(b, 2880 + i, 0) != 999999999 ? b : b;
effect(mmap)
fn v6_cp_head_step(b:int, i:int) -> int = buf_set_byte(b, 2880 + i, buf_byte(b, 2816 + i)) != 999999999 ? b : b;
effect(mmap)
fn v6_cp_tail_step(b:int, i:int) -> int = buf_set_byte(b, 2880 + rd64(b, 104) + i, buf_byte(b, 2848 + i)) != 999999999 ? b : b;

effect(mmap)
fn v6_trim_zone_step(b:int, i:int) -> int =
  rd64(b, 24) != 0 ? b : (
    buf_byte(b, rd64(b, 32) + i) == 37 ? (wr64(b, 24, 1) != 999999999 ? b : b)
                                        : (wr64(b, 120, i + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn parse_ipv6_mem(b:int, off:int, raw_len:int) -> int =
  let _zt = wr64(b, 24, 0) + wr64(b, 32, off) + wr64(b, 120, 0) in
  let _bt = _zt != 999999999 ? iterate(v6_trim_zone_step, raw_len, b) : b in
  let ln = rd64(_bt, 120) in
  ln <= 0 ? 0 : (
    let _zd = wr64(_bt, 24, 0) + wr64(_bt, 128, -1) + wr64(_bt, 200, 1) in
    let _bd = _zd != 999999999 ? iterate(v6_find_dc_step, ln, _bt) : _bt in
    rd64(_bd, 200) == 0 ? 0 : (
      let comp = rd64(_bd, 128) in
      comp >= 0 ? (
        let okh = parse_ipv6_groups(_bd, off, comp, 2816) in
        let hn = rd64(_bd, 192) in
        okh == 0 ? 0 : (
          let okt = parse_ipv6_groups(_bd, off + comp + 2, ln - comp - 2, 2848) in
          let tn = rd64(_bd, 192) in
          let missing = 16 - hn - tn in
          (okt == 0 || missing < 0) ? 0 : (
            let _b0 = iterate(v6_zero_out_step, 16, _bd) in
            let _b1 = iterate(v6_cp_head_step, hn, _b0) in
            let _zm = wr64(_b1, 104, hn + missing) in
            let _b2 = _zm != 999999999 ? iterate(v6_cp_tail_step, tn, _b1) : _b1 in
            _b2 != 0 ? 1 : 1
          )
        )
      ) : (
        let okh = parse_ipv6_groups(_bd, off, ln, 2816) in
        (okh == 0 || rd64(_bd, 192) != 16) ? 0 : (
          let _zm = wr64(_bd, 104, 0) in
          let _b1 = _zm != 999999999 ? iterate(v6_cp_head_step, 16, _bd) : _bd in
          _b1 != 0 ? 1 : 1
        )
      )
    )
  );

// Non-recursive helper for zero-range check
effect(mmap)
fn v6_zero_chk_step(b:int, i:int) -> int =
  buf_byte(b, 2880 + rd64(b, 104) + i) != 0 ? (wr64(b, 200, 0) != 999999999 ? b : b) : b;

effect(mmap)
fn v6_all_zero_iter(b:int, from_i:int, to_i:int) -> int =
  let _z = wr64(b, 104, from_i) + wr64(b, 200, 1) in
  let _b = _z != 999999999 ? iterate(v6_zero_chk_step, to_i - from_i, b) : b in
  rd64(_b, 200);

effect(mmap)
fn is_forbidden_v6(b:int) -> int =
  let b0 = buf_byte(b, 2880 + 0) in
  let b1 = buf_byte(b, 2880 + 1) in
  let b2 = buf_byte(b, 2880 + 2) in
  let b3 = buf_byte(b, 2880 + 3) in
  let b4 = buf_byte(b, 2880 + 4) in
  let b5 = buf_byte(b, 2880 + 5) in
  let b6 = buf_byte(b, 2880 + 6) in
  let b7 = buf_byte(b, 2880 + 7) in
  let b10 = buf_byte(b, 2880 + 10) in
  let b11 = buf_byte(b, 2880 + 11) in
  let b15 = buf_byte(b, 2880 + 15) in
  (v6_all_zero_iter(b, 0, 16) != 0
   || (v6_all_zero_iter(b, 0, 15) != 0 && b15 == 1)
   || (b0 == 254 && (b1 & 192) == 128)
   || ((b0 & 254) == 252)
   || b0 == 255
   || (b0 == 1 && b1 == 0 && b2 == 0 && b3 == 0 && b4 == 0 && b5 == 0 && b6 == 0 && b7 == 0)
   || (b0 == 0 && b1 == 100 && b2 == 255 && b3 == 155 && b4 == 0 && b5 == 1)
   || (b0 == 32 && b1 == 1 && b2 == 0 && b3 == 2 && b4 == 0 && b5 == 0)
   || (b0 == 32 && b1 == 1 && b2 == 13 && b3 == 184)
   || (b0 == 32 && b1 == 1 && b2 == 0 && (b3 & 240) == 32)
   || (b0 == 254 && (b1 & 192) == 192)
   || (b0 == 32 && b1 == 2 && is_forbidden_v4(rd32be(b, 2880 + 2)) != 0)
   || (v6_all_zero_iter(b, 0, 10) != 0 && b10 == 255 && b11 == 255 && is_forbidden_v4(rd32be(b, 2880 + 12)) != 0)
   || (b0 == 0 && b1 == 100 && b2 == 255 && b3 == 155 && v6_all_zero_iter(b, 4, 12) != 0 && is_forbidden_v4(rd32be(b, 2880 + 12)) != 0)
   || (v6_all_zero_iter(b, 0, 12) != 0 && is_forbidden_v4(rd32be(b, 2880 + 12)) != 0)) ? 1 : 0;

// === reserved username check (str_a at 3072, len ln) ===
effect(mmap)
fn is_res_e_0(b:int, ln:int) -> int =
  ((((ln) == 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 104 && buf_byte(b, 3072 + 7) == 97 && buf_byte(b, 3072 + 8) == 116))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 95 && buf_byte(b, 3072 + 6) == 99 && buf_byte(b, 3072 + 7) == 104 && buf_byte(b, 3072 + 8) == 97 && buf_byte(b, 3072 + 9) == 116))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 104 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 116))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 95 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 104 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 100))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 111 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 105 && buf_byte(b, 3072 + 8) == 110))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 112 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 121))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 98 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 110 && buf_byte(b, 3072 + 8) == 107))
  || (((ln) == 11 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 119 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 108 && buf_byte(b, 3072 + 9) == 101 && buf_byte(b, 3072 + 10) == 116))
  || (((ln) == 13 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 101 && buf_byte(b, 3072 + 6) == 120 && buf_byte(b, 3072 + 7) == 99 && buf_byte(b, 3072 + 8) == 104 && buf_byte(b, 3072 + 9) == 97 && buf_byte(b, 3072 + 10) == 110 && buf_byte(b, 3072 + 11) == 103 && buf_byte(b, 3072 + 12) == 101))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 108 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 99))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 95 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 108 && buf_byte(b, 3072 + 9) == 99))
  || (((ln) == 15 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 108 && buf_byte(b, 3072 + 7) == 111 && buf_byte(b, 3072 + 8) == 103 && buf_byte(b, 3072 + 9) == 105 && buf_byte(b, 3072 + 10) == 115 && buf_byte(b, 3072 + 11) == 116 && buf_byte(b, 3072 + 12) == 105 && buf_byte(b, 3072 + 13) == 99 && buf_byte(b, 3072 + 14) == 115))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 100 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110))
  || (((ln) == 13 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 100 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 116 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 97 && buf_byte(b, 3072 + 10) == 116 && buf_byte(b, 3072 + 11) == 111 && buf_byte(b, 3072 + 12) == 114))) ? 1 : 0;

effect(mmap)
fn is_res_e_1(b:int, ln:int) -> int =
  ((((ln) == 14 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 100 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 116 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 97 && buf_byte(b, 3072 + 10) == 116 && buf_byte(b, 3072 + 11) == 111 && buf_byte(b, 3072 + 12) == 114 && buf_byte(b, 3072 + 13) == 115))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 100 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 115))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 100 && buf_byte(b, 3072 + 7) == 109 && buf_byte(b, 3072 + 8) == 105 && buf_byte(b, 3072 + 9) == 110))
  || (((ln) == 11 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 95 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 100 && buf_byte(b, 3072 + 8) == 109 && buf_byte(b, 3072 + 9) == 105 && buf_byte(b, 3072 + 10) == 110))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 114 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 111 && buf_byte(b, 3072 + 3) == 116))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 117 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 101 && buf_byte(b, 3072 + 8) == 114))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 100 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 105 && buf_byte(b, 3072 + 7) == 110))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 95 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 100 && buf_byte(b, 3072 + 6) == 109 && buf_byte(b, 3072 + 7) == 105 && buf_byte(b, 3072 + 8) == 110))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 115))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 114 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 116 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 114))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 114 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 116 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 114 && buf_byte(b, 3072 + 8) == 115))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 115))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 116 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 102 && buf_byte(b, 3072 + 4) == 102))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 109))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 102 && buf_byte(b, 3072 + 2) == 102 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 99 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 108))) ? 1 : 0;

effect(mmap)
fn is_res_e_2(b:int, ln:int) -> int =
  ((((ln) == 8 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 102 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 101 && buf_byte(b, 3072 + 7) == 100))
  || (((ln) == 12 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 102 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 99 && buf_byte(b, 3072 + 7) == 97 && buf_byte(b, 3072 + 8) == 116 && buf_byte(b, 3072 + 9) == 105 && buf_byte(b, 3072 + 10) == 111 && buf_byte(b, 3072 + 11) == 110))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 102 && buf_byte(b, 3072 + 5) == 121))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 102 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 101 && buf_byte(b, 3072 + 7) == 114))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 111 && buf_byte(b, 3072 + 8) == 114))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 111 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 115))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 105 && buf_byte(b, 3072 + 8) == 111 && buf_byte(b, 3072 + 9) == 110))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 100))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 111 && buf_byte(b, 3072 + 5) == 114 && buf_byte(b, 3072 + 6) == 116))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 112))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 114))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 100 && buf_byte(b, 3072 + 5) == 101 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 107))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 95 && buf_byte(b, 3072 + 5) == 100 && buf_byte(b, 3072 + 6) == 101 && buf_byte(b, 3072 + 7) == 115 && buf_byte(b, 3072 + 8) == 107))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 118 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 101))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 118 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 101 && buf_byte(b, 3072 + 7) == 115))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 116))) ? 1 : 0;

effect(mmap)
fn is_res_e_3(b:int, ln:int) -> int =
  ((((ln) == 8 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 115))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 111 && buf_byte(b, 3072 + 3) == 102 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 108 && buf_byte(b, 3072 + 6) == 101))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 103 && buf_byte(b, 3072 + 7) == 115))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 117 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 121))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 117 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 101))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 102 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 116 && buf_byte(b, 3072 + 5) == 121))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 117 && buf_byte(b, 3072 + 3) == 115 && buf_byte(b, 3072 + 4) == 116))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 117 && buf_byte(b, 3072 + 3) == 115 && buf_byte(b, 3072 + 4) == 116 && buf_byte(b, 3072 + 5) == 101 && buf_byte(b, 3072 + 6) == 100))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 98 && buf_byte(b, 3072 + 2) == 117 && buf_byte(b, 3072 + 3) == 115 && buf_byte(b, 3072 + 4) == 101))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 110 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 115 && buf_byte(b, 3072 + 5) == 112 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 109))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 110 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 102 && buf_byte(b, 3072 + 5) == 114 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 117 && buf_byte(b, 3072 + 8) == 100))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 102 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 117 && buf_byte(b, 3072 + 4) == 100))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 109))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 114 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 114 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 108 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 108))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 108 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 119))) ? 1 : 0;

effect(mmap)
fn is_res_e_4(b:int, ln:int) -> int =
  ((((ln) == 10 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 108 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 110 && buf_byte(b, 3072 + 8) == 99 && buf_byte(b, 3072 + 9) == 101))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 107 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 99))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 109 && buf_byte(b, 3072 + 2) == 108))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 110 && buf_byte(b, 3072 + 3) == 99 && buf_byte(b, 3072 + 4) == 116 && buf_byte(b, 3072 + 5) == 105 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 110 && buf_byte(b, 3072 + 8) == 115))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 105 && buf_byte(b, 3072 + 3) == 118 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 121))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 109 && buf_byte(b, 3072 + 4) == 115))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 115))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 109 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 97))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 98 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 108 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 103))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 121 && buf_byte(b, 3072 + 3) == 109 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 116))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 121 && buf_byte(b, 3072 + 3) == 109 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 110 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 115))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 121 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 114 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 102 && buf_byte(b, 3072 + 3) == 117 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 100))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 116 && buf_byte(b, 3072 + 6) == 101))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 116 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 115))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 117 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 109 && buf_byte(b, 3072 + 5) == 101))) ? 1 : 0;

effect(mmap)
fn is_res_e_5(b:int, ln:int) -> int =
  ((((ln) == 6 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 108 && buf_byte(b, 3072 + 4) == 116 && buf_byte(b, 3072 + 5) == 104))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 114 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 115))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 108 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 115))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 100 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 116))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 105))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 118 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 108 && buf_byte(b, 3072 + 5) == 111 && buf_byte(b, 3072 + 6) == 112 && buf_byte(b, 3072 + 7) == 101 && buf_byte(b, 3072 + 8) == 114))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 118 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 108 && buf_byte(b, 3072 + 5) == 111 && buf_byte(b, 3072 + 6) == 112 && buf_byte(b, 3072 + 7) == 101 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 115))
  || (((ln) == 3 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 118))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 100 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 115))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 117 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 104))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 104))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 108 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 108 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 110 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 110))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 110 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 112))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 114 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 115 && buf_byte(b, 3072 + 5) == 116 && buf_byte(b, 3072 + 6) == 101 && buf_byte(b, 3072 + 7) == 114))) ? 1 : 0;

effect(mmap)
fn is_res_e_6(b:int, ln:int) -> int =
  ((((ln) == 8 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 115 && buf_byte(b, 3072 + 4) == 119 && buf_byte(b, 3072 + 5) == 111 && buf_byte(b, 3072 + 6) == 114 && buf_byte(b, 3072 + 7) == 100))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 105 && buf_byte(b, 3072 + 3) == 108))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 101 && buf_byte(b, 3072 + 1) == 109 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 108))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 112 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 109 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 116 && buf_byte(b, 3072 + 8) == 101 && buf_byte(b, 3072 + 9) == 114))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 119 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 98 && buf_byte(b, 3072 + 3) == 109 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 115 && buf_byte(b, 3072 + 6) == 116 && buf_byte(b, 3072 + 7) == 101 && buf_byte(b, 3072 + 8) == 114))
  || (((ln) == 10 && buf_byte(b, 3072 + 0) == 104 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 109 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 116 && buf_byte(b, 3072 + 8) == 101 && buf_byte(b, 3072 + 9) == 114))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 110 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 112 && buf_byte(b, 3072 + 5) == 108 && buf_byte(b, 3072 + 6) == 121))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 110 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 95 && buf_byte(b, 3072 + 3) == 114 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 112 && buf_byte(b, 3072 + 6) == 108 && buf_byte(b, 3072 + 7) == 121))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 102 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 110 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 101))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 110 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 121))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 104))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 98 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 110 && buf_byte(b, 3072 + 3) == 107))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 119 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 108 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 100))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 114 && buf_byte(b, 3072 + 3) == 100 && buf_byte(b, 3072 + 4) == 115))
  || (((ln) == 4 && buf_byte(b, 3072 + 0) == 118 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 97))) ? 1 : 0;

effect(mmap)
fn is_res_e_7(b:int, ln:int) -> int =
  ((((ln) == 10 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 97 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 114 && buf_byte(b, 3072 + 6) == 99 && buf_byte(b, 3072 + 7) == 97 && buf_byte(b, 3072 + 8) == 114 && buf_byte(b, 3072 + 9) == 100))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 121 && buf_byte(b, 3072 + 3) == 112 && buf_byte(b, 3072 + 4) == 116 && buf_byte(b, 3072 + 5) == 111))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 116 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 108 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 103 && buf_byte(b, 3072 + 5) == 114 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 109))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 119 && buf_byte(b, 3072 + 1) == 104 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 115 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 112 && buf_byte(b, 3072 + 7) == 112))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 103 && buf_byte(b, 3072 + 3) == 110 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 108))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 111 && buf_byte(b, 3072 + 3) == 103 && buf_byte(b, 3072 + 4) == 108 && buf_byte(b, 3072 + 5) == 101))
  || (((ln) == 5 && buf_byte(b, 3072 + 0) == 97 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 112 && buf_byte(b, 3072 + 3) == 108 && buf_byte(b, 3072 + 4) == 101))
  || (((ln) == 9 && buf_byte(b, 3072 + 0) == 109 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 114 && buf_byte(b, 3072 + 4) == 111 && buf_byte(b, 3072 + 5) == 115 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 102 && buf_byte(b, 3072 + 8) == 116))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 111 && buf_byte(b, 3072 + 1) == 112 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 110 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 105))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 104 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 103 && buf_byte(b, 3072 + 5) == 112 && buf_byte(b, 3072 + 6) == 116))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 101 && buf_byte(b, 3072 + 2) == 109 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 105))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 116 && buf_byte(b, 3072 + 3) == 104 && buf_byte(b, 3072 + 4) == 117 && buf_byte(b, 3072 + 5) == 98))
  || (((ln) == 7 && buf_byte(b, 3072 + 0) == 98 && buf_byte(b, 3072 + 1) == 105 && buf_byte(b, 3072 + 2) == 110 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 101))
  || (((ln) == 8 && buf_byte(b, 3072 + 0) == 99 && buf_byte(b, 3072 + 1) == 111 && buf_byte(b, 3072 + 2) == 105 && buf_byte(b, 3072 + 3) == 110 && buf_byte(b, 3072 + 4) == 98 && buf_byte(b, 3072 + 5) == 97 && buf_byte(b, 3072 + 6) == 115 && buf_byte(b, 3072 + 7) == 101))
  || (((ln) == 6 && buf_byte(b, 3072 + 0) == 107 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 97 && buf_byte(b, 3072 + 3) == 107 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 110))) ? 1 : 0;

effect(mmap)
fn is_res_p_0(b:int, ln:int) -> int =
  ((((ln) >= 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 104 && buf_byte(b, 3072 + 7) == 97 && buf_byte(b, 3072 + 8) == 116))
  || (((ln) >= 10 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 95 && buf_byte(b, 3072 + 6) == 99 && buf_byte(b, 3072 + 7) == 104 && buf_byte(b, 3072 + 8) == 97 && buf_byte(b, 3072 + 9) == 116))
  || (((ln) >= 5 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 104 && buf_byte(b, 3072 + 3) == 97 && buf_byte(b, 3072 + 4) == 116))
  || (((ln) >= 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 95 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 104 && buf_byte(b, 3072 + 4) == 97 && buf_byte(b, 3072 + 5) == 116))
  || (((ln) >= 4 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 117 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 100))
  || (((ln) >= 5 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 99 && buf_byte(b, 3072 + 2) == 111 && buf_byte(b, 3072 + 3) == 105 && buf_byte(b, 3072 + 4) == 110))
  || (((ln) >= 6 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 95 && buf_byte(b, 3072 + 2) == 99 && buf_byte(b, 3072 + 3) == 111 && buf_byte(b, 3072 + 4) == 105 && buf_byte(b, 3072 + 5) == 110))
  || (((ln) >= 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 99 && buf_byte(b, 3072 + 6) == 111 && buf_byte(b, 3072 + 7) == 105 && buf_byte(b, 3072 + 8) == 110))
  || (((ln) >= 8 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 112 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 121))
  || (((ln) >= 9 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 98 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 110 && buf_byte(b, 3072 + 8) == 107))
  || (((ln) >= 11 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 119 && buf_byte(b, 3072 + 6) == 97 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 108 && buf_byte(b, 3072 + 9) == 101 && buf_byte(b, 3072 + 10) == 116))
  || (((ln) >= 13 && buf_byte(b, 3072 + 0) == 103 && buf_byte(b, 3072 + 1) == 114 && buf_byte(b, 3072 + 2) == 101 && buf_byte(b, 3072 + 3) == 101 && buf_byte(b, 3072 + 4) == 110 && buf_byte(b, 3072 + 5) == 101 && buf_byte(b, 3072 + 6) == 120 && buf_byte(b, 3072 + 7) == 99 && buf_byte(b, 3072 + 8) == 104 && buf_byte(b, 3072 + 9) == 97 && buf_byte(b, 3072 + 10) == 110 && buf_byte(b, 3072 + 11) == 103 && buf_byte(b, 3072 + 12) == 101))
  || (((ln) >= 9 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 108 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 99))
  || (((ln) >= 10 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 95 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 108 && buf_byte(b, 3072 + 9) == 99))
  || (((ln) >= 15 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 108 && buf_byte(b, 3072 + 7) == 111 && buf_byte(b, 3072 + 8) == 103 && buf_byte(b, 3072 + 9) == 105 && buf_byte(b, 3072 + 10) == 115 && buf_byte(b, 3072 + 11) == 116 && buf_byte(b, 3072 + 12) == 105 && buf_byte(b, 3072 + 13) == 99 && buf_byte(b, 3072 + 14) == 115))
  || (((ln) >= 16 && buf_byte(b, 3072 + 0) == 115 && buf_byte(b, 3072 + 1) == 121 && buf_byte(b, 3072 + 2) == 115 && buf_byte(b, 3072 + 3) == 116 && buf_byte(b, 3072 + 4) == 101 && buf_byte(b, 3072 + 5) == 109 && buf_byte(b, 3072 + 6) == 95 && buf_byte(b, 3072 + 7) == 108 && buf_byte(b, 3072 + 8) == 111 && buf_byte(b, 3072 + 9) == 103 && buf_byte(b, 3072 + 10) == 105 && buf_byte(b, 3072 + 11) == 115 && buf_byte(b, 3072 + 12) == 116 && buf_byte(b, 3072 + 13) == 105 && buf_byte(b, 3072 + 14) == 99 && buf_byte(b, 3072 + 15) == 115))) ? 1 : 0;
