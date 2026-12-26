// Entry module of greenchat_io_runtime.gs (Contour 5, <60KB)
// Compile: --dep greenchat_io_runtime_p0.gs --dep greenchat_io_runtime_p1.gs


effect(mmap)
fn init_k_3(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 96, 2554220882) in
  let _k1 = wr32le(b, 8192 + 100, 2821834349) in
  let _k2 = wr32le(b, 8192 + 104, 2952996808) in
  let _k3 = wr32le(b, 8192 + 108, 3210313671) in
  let _k4 = wr32le(b, 8192 + 112, 3336571891) in
  let _k5 = wr32le(b, 8192 + 116, 3584528711) in
  let _k6 = wr32le(b, 8192 + 120, 113926993) in
  let _k7 = wr32le(b, 8192 + 124, 338241895) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_4(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 128, 666307205) in
  let _k1 = wr32le(b, 8192 + 132, 773529912) in
  let _k2 = wr32le(b, 8192 + 136, 1294757372) in
  let _k3 = wr32le(b, 8192 + 140, 1396182291) in
  let _k4 = wr32le(b, 8192 + 144, 1695183700) in
  let _k5 = wr32le(b, 8192 + 148, 1986661051) in
  let _k6 = wr32le(b, 8192 + 152, 2177026350) in
  let _k7 = wr32le(b, 8192 + 156, 2456956037) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_5(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 160, 2730485921) in
  let _k1 = wr32le(b, 8192 + 164, 2820302411) in
  let _k2 = wr32le(b, 8192 + 168, 3259730800) in
  let _k3 = wr32le(b, 8192 + 172, 3345764771) in
  let _k4 = wr32le(b, 8192 + 176, 3516065817) in
  let _k5 = wr32le(b, 8192 + 180, 3600352804) in
  let _k6 = wr32le(b, 8192 + 184, 4094571909) in
  let _k7 = wr32le(b, 8192 + 188, 275423344) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_6(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 192, 430227734) in
  let _k1 = wr32le(b, 8192 + 196, 506948616) in
  let _k2 = wr32le(b, 8192 + 200, 659060556) in
  let _k3 = wr32le(b, 8192 + 204, 883997877) in
  let _k4 = wr32le(b, 8192 + 208, 958139571) in
  let _k5 = wr32le(b, 8192 + 212, 1322822218) in
  let _k6 = wr32le(b, 8192 + 216, 1537002063) in
  let _k7 = wr32le(b, 8192 + 220, 1747873779) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_k_7(b:int) -> int =
  let _k0 = wr32le(b, 8192 + 224, 1955562222) in
  let _k1 = wr32le(b, 8192 + 228, 2024104815) in
  let _k2 = wr32le(b, 8192 + 232, 2227730452) in
  let _k3 = wr32le(b, 8192 + 236, 2361852424) in
  let _k4 = wr32le(b, 8192 + 240, 2428436474) in
  let _k5 = wr32le(b, 8192 + 244, 2756734187) in
  let _k6 = wr32le(b, 8192 + 248, 3204031479) in
  let _k7 = wr32le(b, 8192 + 252, 3329325298) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) != 999999999 ? b : b;

effect(mmap)
fn init_sha256_k(b:int) -> int =
  let k0 = init_k_0(b) in
  let k1 = init_k_1(k0) in
  let k2 = init_k_2(k1) in
  let k3 = init_k_3(k2) in
  let k4 = init_k_4(k3) in
  let k5 = init_k_5(k4) in
  let k6 = init_k_6(k5) in
  let k7 = init_k_7(k6) in
  k7;

effect(mmap, write, exit)
fn exit_lit(b:int, fd:int, off:int, ln:int, rc:int) -> int =
  let _w = sys_write(fd, b + off, ln) in
  sys_exit(_w != 999999999 ? rc : rc);

// --- Write decimal u64 (unsigned-safe) ---
fn u64_lt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sb == 1 ? 1 : 0) : (a < b ? 1 : 0);

fn u64_div10(v:int) -> int =
  v >= 0 ? (v / 10) : (((v >> 1) & 9223372036854775807) / 5);

effect(mmap)
fn w_u64_rev(b:int, _i:int) -> int =
  let v = rd64(b, 208) in
  v == 0 ? b : (
    let cnt = rd64(b, 216) in
    let q = u64_div10(v) in
    let d = v - q * 10 in
    let _s0 = buf_set_byte(b, 2048 + cnt, 48 + d) in
    let _s1 = _s0 != 999999999 ? wr64(b, 216, cnt + 1) : 0 in
    let _s2 = _s1 != 999999999 ? wr64(b, 208, q) : 0 in
    _s2 != 999999999 ? b : b
  );

effect(mmap, write)
fn w_u64_emit(b:int, _i:int) -> int =
  let cnt = rd64(b, 216) in
  cnt == 0 ? b : (
    let idx = cnt - 1 in
    let w = sys_write(rd64(b, 224), b + 2048 + idx, 1) in
    w != 999999999 ? (wr64(b, 216, idx) != 999999999 ? b : b) : b
  );

effect(mmap, write)
fn w_u64(b:int, fd:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 2048, 48) in
    let w = z != 999999999 ? sys_write(fd, b + 2048, 1) : 0 in
    w != 999999999 ? b : b
  ) : (
    let _z0 = wr64(b, 208, v) in
    let _z1 = _z0 != 999999999 ? wr64(b, 216, 0) : 0 in
    let _z2 = _z1 != 999999999 ? wr64(b, 224, fd) : 0 in
    let b1 = _z2 != 999999999 ? iterate(w_u64_rev, 24, b) : b in
    iterate(w_u64_emit, 24, b1)
  );

effect(mmap, write)
fn w_lit(b:int, fd:int, off:int, ln:int) -> int =
  let w = sys_write(fd, b + off, ln) in
  w != 999999999 ? b : b;

// --- Copy argv into buffer (NUL-terminated), sets arg_len @ 144 ---
effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 136) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 152), i) in
    c <= 0 ? (
      let _s0 = buf_set_byte(b, rd64(b, 160) + i, 0) in
      let _s1 = _s0 != 999999999 ? wr64(b, 144, i) : 0 in
      let _s2 = _s1 != 999999999 ? wr64(b, 136, 1) : 0 in
      _s2 != 999999999 ? b : b
    ) : (
      buf_set_byte(b, rd64(b, 160) + i, c) != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let _z0 = wr64(b, 136, 0) in
  let _z1 = _z0 != 999999999 ? wr64(b, 144, maxn) : 0 in
  let _z2 = _z1 != 999999999 ? wr64(b, 152, idx) : 0 in
  let _z3 = _z2 != 999999999 ? wr64(b, 160, dst) : 0 in
  let _z4 = _z3 != 999999999 ? buf_set_byte(b, dst + maxn, 0) : 0 in
  _z4 != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

// --- String compare ---
effect(mmap)
fn streq_step(b:int, i:int) -> int =
  rd64(b, 72) == 0 ? b : (
    buf_byte(b, rd64(b, 80) + i) != buf_byte(b, rd64(b, 88) + i) ?
      (wr64(b, 72, 0) != 999999999 ? b : b) : b
  );

effect(mmap)
fn streq_buf_lit(b:int, off:int, ln:int, loff:int, llen:int) -> int =
  ln != llen ? 0 : (
    let _z0 = wr64(b, 72, 1) in
    let _z1 = _z0 != 999999999 ? wr64(b, 80, off) : 0 in
    let _z2 = _z1 != 999999999 ? wr64(b, 88, loff) : 0 in
    let b1 = _z2 != 999999999 ? iterate(streq_step, llen, b) : b in
    rd64(b1, 72)
  );

effect(mmap)
fn starts_with_lit(b:int, off:int, loff:int, llen:int) -> int =
  let _z0 = wr64(b, 72, 1) in
  let _z1 = _z0 != 999999999 ? wr64(b, 80, off) : 0 in
  let _z2 = _z1 != 999999999 ? wr64(b, 88, loff) : 0 in
  let b1 = _z2 != 999999999 ? iterate(streq_step, llen, b) : b in
  rd64(b1, 72);

// --- Parse u64 from buf[3584..], sets pu_ok @ 176, pu_val @ 184 ---
effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  rd64(b, 200) != 0 ? b : (
    let c = buf_byte(b, 3584 + i) in
    c == 0 ? (
      let _o = i == 0 ? wr64(b, 176, 0) : 0 in
      let _d = _o != 999999999 ? wr64(b, 200, 1) : 0 in
      _d != 999999999 ? b : b
    ) : (
      (c < 48 || c > 57) ? (
        let _o = wr64(b, 176, 0) in
        let _d = _o != 999999999 ? wr64(b, 200, 1) : 0 in
        _d != 999999999 ? b : b
      ) : (
        let d = c - 48 in
        let v = rd64(b, 184) in
        (u64_lt(1844674407370955161, v) != 0 || (v == 1844674407370955161 && d > 5)) ? (
          let _o = wr64(b, 176, 0) in
          let _d = _o != 999999999 ? wr64(b, 200, 1) : 0 in
          _d != 999999999 ? b : b
        ) : (
          let _nv = wr64(b, 184, v * 10 + d) in
          _nv != 999999999 ? b : b
        )
      )
    )
  );

effect(mmap)
fn parse_u64_to(b:int, arg_idx:int, dst_slot:int) -> int =
  let b1 = copy_argv_z(b, arg_idx, 3584, 32) in
  let _a = wr64(b1, 176, 1) in
  let _c = _a != 999999999 ? wr64(b1, 184, 0) : 0 in
  let _d = _c != 999999999 ? wr64(b1, 200, 0) : 0 in
  let b2 = _d != 999999999 ? iterate(parse_u64_step, 32, b1) : b1 in
  rd64(b2, 176) == 0 ? 0 : (wr64(b2, dst_slot, rd64(b2, 184)) != 999999999 ? 1 : 1);

effect(mmap)
fn parse_args_n(b:int, cnt:int) -> int =
  parse_u64_to(b, 2, 400) == 0 ? 0 :
  cnt == 1 ? 1 :
  parse_u64_to(b, 3, 408) == 0 ? 0 :
  cnt == 2 ? 1 :
  parse_u64_to(b, 4, 416) == 0 ? 0 :
  cnt == 3 ? 1 :
  parse_u64_to(b, 5, 424) == 0 ? 0 :
  cnt == 4 ? 1 :
  parse_u64_to(b, 6, 432) == 0 ? 0 :
  cnt == 5 ? 1 :
  parse_u64_to(b, 7, 440) == 0 ? 0 :
  cnt == 6 ? 1 :
  parse_u64_to(b, 8, 448);

// --- hex64 / safe_rel_path ---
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
fn safe_path_step(b:int, i:int) -> int =
  (rd64(b, 264) == 0 || rd64(b, 280) != 0) ? b : (
    let off = rd64(b, 272) in
    let c = buf_byte(b, off + i) in
    c == 0 ? (wr64(b, 280, 1) != 999999999 ? b : b) : (
      (c < 32 || c == 127 || c == 92) ? (wr64(b, 264, 0) != 999999999 ? b : b) : (
        let c1 = buf_byte(b, off + i + 1) in
        let c2 = buf_byte(b, off + i + 2) in
        let prev = i == 0 ? 47 : buf_byte(b, off + i - 1) in
        (c == 46 && c1 == 46 && (c2 == 47 || c2 == 0) && prev == 47) ?
          (wr64(b, 264, 0) != 999999999 ? b : b) : b
      )
    )
  );

effect(mmap)
fn is_safe_rel_buf(b:int, off:int, ln:int) -> int =
  (ln == 0 || buf_byte(b, off) == 47) ? 0 : (
    let _z0 = wr64(b, 264, 1) in
    let _z1 = _z0 != 999999999 ? wr64(b, 272, off) : 0 in
    let _z2 = _z1 != 999999999 ? wr64(b, 280, 0) : 0 in
    let _z3 = _z2 != 999999999 ? buf_set_byte(b, off + ln, 0) : 0 in
    let b1 = _z3 != 999999999 ? iterate(safe_path_step, ln + 1, b) : b in
    rd64(b1, 264)
  );

// --- SHA-256 (FIPS 180-4) ---
effect(mmap)
fn sha_w_load(b:int, i:int) -> int =
  let v = rd32be(b, rd64(b, 56) + i * 4) in
  wr32le(b, 8448 + i * 4, v) != 999999999 ? b : b;

effect(mmap)
fn sha_w_exp(b:int, i:int) -> int =
  let idx = i + 16 in
  let w15 = rd32le(b, 8448 + (idx - 15) * 4) in
  let w2 = rd32le(b, 8448 + (idx - 2) * 4) in
  let s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let wv = (rd32le(b, 8448 + (idx - 16) * 4) + s0 + rd32le(b, 8448 + (idx - 7) * 4) + s1) & 4294967295 in
  wr32le(b, 8448 + idx * 4, wv) != 999999999 ? b : b;

effect(mmap)
fn sha_round(b:int, i:int) -> int =
  let a = rd32le(b, 2240) in let bv = rd32le(b, 2244) in
  let c = rd32le(b, 2248) in let d = rd32le(b, 2252) in
  let e = rd32le(b, 2256) in let f = rd32le(b, 2260) in
  let g = rd32le(b, 2264) in let h = rd32le(b, 2268) in
  let S1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ (((e ^ 4294967295) & 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + rd32le(b, 8192 + i * 4) + rd32le(b, 8448 + i * 4)) & 4294967295 in
  let S0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) & 4294967295 in
  let maj = ((a & bv) ^ (a & c) ^ (bv & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = wr32le(b, 2268, g) + wr32le(b, 2264, f) + wr32le(b, 2260, e)
        + wr32le(b, 2256, (d + t1) & 4294967295) + wr32le(b, 2252, c)
        + wr32le(b, 2248, bv) + wr32le(b, 2244, a) + wr32le(b, 2240, (t1 + t2) & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  wr32le(b, 2272 + i * 4, (rd32le(b, 2272 + i * 4) + rd32le(b, 2240 + i * 4)) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  wr32le(b, 2240 + i * 4, rd32le(b, 2272 + i * 4)) != 999999999 ? b : b;

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z = wr64(b, 56, blk_off) in
  let b1 = z != 999999999 ? iterate(sha_w_load, 16, b) : b in
  let b2 = iterate(sha_w_exp, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int = sha_compress(b, rd64(b, 40) + i * 64);

effect(mmap)
fn sha_clr_tail(b:int, i:int) -> int = buf_set_byte(b, 8704 + i, 0) != 999999999 ? b : b;

effect(mmap)
fn sha_copy_tail(b:int, i:int) -> int =
  buf_set_byte(b, 8704 + i, buf_byte(b, rd64(b, 40) + rd64(b, 64) * 64 + i)) != 999999999 ? b : b;

effect(mmap)
fn sha_emit_hex_step(b:int, i:int) -> int =
  let hv = rd32le(b, 2272 + i * 4) in
  let h0 = 4752 in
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
  let tlen = rem < 56 ? 64 : 128 in
  let bits = ln * 8 in
  let zl = zp + wr32be(b3, 8704 + tlen - 8, (bits >> 32) & 4294967295)
              + wr32be(b3, 8704 + tlen - 4, bits & 4294967295) in
  let b4 = zl != 999999999 ? sha_compress(b3, 8704) : b3 in
  let b5 = tlen == 128 ? sha_compress(b4, 8768) : b4 in
  let b6 = iterate(sha_emit_hex_step, 8, b5) in
  buf_set_byte(b6, 2160, 0) != 999999999 ? b6 : b6;

// --- Verify SHA256SUMS ---
effect(mmap, read)
fn read_all_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 32) != 0) ? b : (
    let tot = rd64(b, 16) in
    let cap = rd64(b, 96) in
    tot >= cap ? (wr64(b, 32, 2) != 999999999 ? b : b) : (
      let r = sys_read(rd64(b, 8), b + rd64(b, 88) + tot, cap - tot) in
      r == -4 ? b :
      r < 0 ? (wr64(b, 32, 1) != 999999999 ? b : b) :
      r == 0 ? (wr64(b, 24, 1) != 999999999 ? b : b) :
      (wr64(b, 16, tot + r) != 999999999 ? b : b)
    )
  );

effect(mmap)
fn eq64_bufs(b:int, a:int, c:int) -> int =
  let _z0 = wr64(b, 72, 1) in
  let _z1 = _z0 != 999999999 ? wr64(b, 80, a) : 0 in
  let _z2 = _z1 != 999999999 ? wr64(b, 88, c) : 0 in
  let b1 = _z2 != 999999999 ? iterate(streq_step, 64, b) : b in
  rd64(b1, 72);

effect(mmap, openat, read, close)
fn verify_one(b:int, hex_off:int, path_off:int) -> int =
  is_hex64_buf(b, hex_off, 64) == 0 ? 0 : (
    let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
    fd < 0 ? 0 : (
      let z = wr64(b, 8, fd) + wr64(b, 16, 0) + wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 88, 262144) + wr64(b, 96, 1048576) in
      let b1 = z != 999999999 ? iterate(read_all_step, 2048, b) : b in
      let _cl = sys_close(rd64(b1, 8)) in
      rd64(b1, 32) != 0 ? 0 : (
        let b2 = sha256_hex(b1, 262144, rd64(b1, 16)) in
        eq64_bufs(b2, 2096, hex_off)
      )
    )
  );

effect(mmap)
fn skip_nl_step(b:int, _i:int) -> int =
  let p = rd64(b, 240) in
  p >= rd64(b, 232) ? b : (
    let c = buf_byte(b, 16384 + p) in
    (c == 10 || c == 13) ? (wr64(b, 240, p + 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn find_nl_step(b:int, _i:int) -> int =
  let p = rd64(b, 240) in
  p >= rd64(b, 232) ? b : (
    let c = buf_byte(b, 16384 + p) in
    (c == 10 || c == 13) ? b : (wr64(b, 240, p + 1) != 999999999 ? b : b)
  );

effect(mmap, openat, read, write, close)
fn verify_line_step(b:int, _i:int) -> int =
  let b0 = iterate(skip_nl_step, 16, b) in
  let ls = rd64(b0, 240) in
  let slen = rd64(b0, 232) in
  ls >= slen ? b0 : (
    let b1 = iterate(find_nl_step, 1024, b0) in
    let le = rd64(b1, 240) in
    let z = buf_set_byte(b1, 16384 + le, 0) + wr64(b1, 240, le < slen ? le + 1 : le) in
    let b2 = z != 999999999 ? b1 : b1 in
    (le - ls < 67 || buf_byte(b2, 16384 + ls + 64) != 32 || buf_byte(b2, 16384 + ls + 65) != 32) ?
      (wr64(b2, 256, rd64(b2, 256) + 1) != 999999999 ? b2 : b2) : (
      verify_one(b2, 16384 + ls, 16384 + ls + 66) != 0 ?
        (wr64(b2, 248, rd64(b2, 248) + 1) != 999999999 ? b2 : b2) : (
        let _w0 = sys_write(2, b2 + 4864, 5) in
        let _w1 = _w0 != 999999999 ? sys_write(2, b2 + 16384 + ls + 66, le - ls - 66) : 0 in
        let _w2 = _w1 != 999999999 ? sys_write(2, b2 + 4720, 1) : 0 in
        _w2 != 999999999 ? (wr64(b2, 256, rd64(b2, 256) + 1) != 999999999 ? b2 : b2) : b2
      )
    )
  );

effect(mmap, openat, read, write, close, exit)
fn cmd_verify(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 1310720, 1023) in
  let fd = sys_openat(0 - 100, b1 + 1310720, 655360, 0) in
  fd < 0 ? exit_lit(b1, 2, 4808, 20, 2) : (
    let z = wr64(b1, 8, fd) + wr64(b1, 16, 0) + wr64(b1, 24, 0) + wr64(b1, 32, 0) + wr64(b1, 88, 16384) + wr64(b1, 96, 65535) in
    let b2 = z != 999999999 ? iterate(read_all_step, 1024, b1) : b1 in
    let _cl = sys_close(rd64(b2, 8)) in
    let slen = rd64(b2, 16) in
    let z2 = buf_set_byte(b2, 16384 + slen, 0) + wr64(b2, 232, slen) + wr64(b2, 240, 0) + wr64(b2, 248, 0) + wr64(b2, 256, 0) in
    let b3 = z2 != 999999999 ? iterate(verify_line_step, 2048, b2) : b2 in
    let ok = rd64(b3, 248) in
    let fail = rd64(b3, 256) in
    let pass = (fail == 0 && ok > 0) ? 1 : 0 in
    let b4 = pass != 0 ? w_lit(b3, 1, 4832, 10) : w_lit(b3, 1, 4848, 10) in
    let b5 = w_u64(b4, 1, ok) in
    let b6 = w_lit(b5, 1, 4744, 1) in
    let b7 = w_u64(b6, 1, ok + fail) in
    exit_lit(b7, 1, 4720, 1, pass != 0 ? 0 : 1)
  );

// --- Per-command functions ---
effect(mmap, write, exit)
fn cmd_selftest(b:int) -> int =
  let bs = sha256_hex(b, 2048, 0) in
  eq64_bufs(bs, 2096, 4240) == 0 ? sys_exit(10) :
  is_safe_rel_buf(bs, 4312, 9) == 0 ? sys_exit(11) :
  is_safe_rel_buf(bs, 4328, 13) != 0 ? sys_exit(11) :
  is_safe_rel_buf(bs, 4344, 4) != 0 ? sys_exit(11) :
  exit_lit(bs, 1, 4192, 41, 0);

effect(mmap, write, exit)
fn cmd_quota(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let u = rd64(b, 400) in let inc = rd64(b, 408) in let q = rd64(b, 416) in
    let qb = q * 1048576 in
    let tot = u + inc in
    let ex = (q > 0 && tot > qb) ? 1 : 0 in
    let b1 = ex != 0 ? w_lit(b, 1, 5400, 9) : w_lit(b, 1, 5416, 3) in
    let b2 = w_u64(b1, 1, tot) in
    let b3 = w_lit(b2, 1, 4728, 1) in
    let b4 = w_u64(b3, 1, qb) in
    exit_lit(b4, 1, 4720, 1, ex)
  );

effect(mmap, write, exit)
fn cmd_disk(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let f = rd64(b, 400) in let r = rd64(b, 408) in let inc = rd64(b, 416) in let m = rd64(b, 424) in
    let fl = m * 1048576 in
    f < r + inc ? exit_lit(b, 1, 5424, 7, 1) : (
      let rem = f - (r + inc) in
      let ad = rem >= fl ? 1 : 0 in
      let b1 = ad != 0 ? w_lit(b, 1, 5432, 6) : w_lit(b, 1, 5440, 5) in
      let b2 = w_u64(b1, 1, rem) in
      exit_lit(b2, 1, 4720, 1, ad != 0 ? 0 : 1)
    )
  );

effect(mmap)
fn find_slash_step(b:int, i:int) -> int =
  buf_byte(b, 2560 + i) == 47 ? (wr64(b, 368, i) != 999999999 ? b : b) : b;

effect(mmap)
fn copy_pd_step(b:int, i:int) -> int =
  buf_set_byte(b, 9216 + i, buf_byte(b, 2560 + i)) != 999999999 ? b : b;

effect(mmap, openat, write, close, fsync, exit)
fn fc_after_open(b:int, fd:int, plen:int, tlen:int) -> int =
  fd < 0 ? (
    let err = 0 - fd in
    (err == 17 || err == 40) ? exit_lit(b, 1, 5472, 18, 3) : (
      let b1 = w_lit(b, 2, 5496, 13) in
      let b2 = w_u64(b1, 2, err) in
      exit_lit(b2, 2, 4720, 1, 2)
    )
  ) : (
    let wr = tlen > 0 ? sys_write(fd, b + 1310720, tlen) : 0 in
    wr < 0 ? (let _c = sys_close(fd) in exit_lit(b, 2, 5512, 19, 2)) : (
      let fs = sys_fsync(fd) in
      let _c = sys_close(fd) in
      fs < 0 ? exit_lit(b, 2, 5536, 19, 2) : (
        let _zs = wr64(b, 368, -1) in
        let bsl = _zs != 999999999 ? iterate(find_slash_step, plen, b) : b in
        let sl = rd64(bsl, 368) in
        let bpd = sl < 0 ? (
          let _p0 = buf_set_byte(bsl, 9216, 46) in
          let _p1 = _p0 != 999999999 ? buf_set_byte(bsl, 9217, 0) : 0 in
          _p1 != 999999999 ? bsl : bsl
        ) : sl == 0 ? (
          let _p0 = buf_set_byte(bsl, 9216, 47) in
          let _p1 = _p0 != 999999999 ? buf_set_byte(bsl, 9217, 0) : 0 in
          _p1 != 999999999 ? bsl : bsl
        ) : (
          let bcp = iterate(copy_pd_step, sl, bsl) in
          buf_set_byte(bcp, 9216 + sl, 0) != 999999999 ? bcp : bcp
        ) in
        let dfd = sys_openat(0 - 100, bpd + 9216, 720896, 0) in
        let _dfs = dfd >= 0 ? (sys_fsync(dfd) + sys_close(dfd)) : 0 in
        _dfs != 999999999 ? exit_lit(bpd, 1, 5560, 8, 0) : sys_exit(0)
      )
    )
  );

effect(mmap, openat, write, close, fsync, exit)
fn cmd_freeze_create(b:int) -> int =
  let bp = copy_argv_z(b, 2, 2560, 1023) in
  let plen = rd64(bp, 144) in
  plen == 0 ? exit_lit(bp, 2, 5448, 20, 2) : (
    let bt = copy_argv_z(bp, 3, 1310720, 1023) in
    let tlen = rd64(bt, 144) in
    fc_after_open(bt, sys_openat(0 - 100, bt + 2560, 655553, 384), plen, tlen)
  );

effect(mmap, write, exit)
fn cmd_blob_shard(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 3584, 500) in
  is_hex64_buf(b1, 3584, rd64(b1, 144)) == 0 ? exit_lit(b1, 2, 5576, 23, 2) : (
    let _z0 = buf_set_byte(b1, 9216, buf_byte(b1, 3584)) in
    let _z1 = _z0 != 999999999 ? buf_set_byte(b1, 9217, buf_byte(b1, 3585)) : 0 in
    let _z2 = _z1 != 999999999 ? buf_set_byte(b1, 9218, 47) : 0 in
    let _z3 = _z2 != 999999999 ? buf_set_byte(b1, 9219, buf_byte(b1, 3586)) : 0 in
    let _z4 = _z3 != 999999999 ? buf_set_byte(b1, 9220, buf_byte(b1, 3587)) : 0 in
    let _z5 = _z4 != 999999999 ? buf_set_byte(b1, 9221, 47) : 0 in
    let b2 = _z5 != 999999999 ? w_lit(b1, 1, 9216, 6) : b1 in
    let b3 = w_lit(b2, 1, 3584, 64) in
    exit_lit(b3, 1, 4720, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_blob_hash(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 3584, 500) in
  let b2 = sha256_hex(b1, 3584, rd64(b1, 144)) in
  let b3 = w_lit(b2, 1, 2096, 64) in
  exit_lit(b3, 1, 4720, 1, 0);

effect(mmap, write, exit)
fn cmd_chunk_frame(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let idx = rd64(b, 400) in let cs = rd64(b, 408) in let ln = rd64(b, 416) in let tot = rd64(b, 424) in
    (cs == 0 || ln == 0 || tot == 0 || ln > cs) ? sys_exit(3) : (
      let off = idx * cs in
      (off >= tot || ln > tot - off) ? sys_exit(3) : (
        let b1 = w_u64(b, 1, idx) in
        let b2 = w_lit(b1, 1, 4736, 1) in
        let b3 = w_u64(b2, 1, off) in
        let b4 = w_lit(b3, 1, 4736, 1) in
        let b5 = w_u64(b4, 1, ln) in
        let b6 = w_lit(b5, 1, 4736, 1) in
        let b7 = w_u64(b6, 1, tot) in
        (off + ln == tot) ? exit_lit(b7, 1, 5600, 3, 0) : exit_lit(b7, 1, 5608, 3, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_gc_eval(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let a = rd64(b, 400) in let g = rd64(b, 408) in let r = rd64(b, 416) in let p = rd64(b, 424) in let sz = rd64(b, 432) in
    let is_del = (p == 0 && r == 0 && a >= g) ? 1 : 0 in
    let b1 = p != 0 ? w_lit(b, 1, 5616, 11) :
             r != 0 ? w_lit(b, 1, 5632, 15) :
             a < g  ? w_lit(b, 1, 5648, 10) :
                      w_lit(b, 1, 5664, 6) in
    let b2 = w_lit(b1, 1, 4728, 1) in
    let b3 = w_u64(b2, 1, is_del != 0 ? sz : 0) in
    exit_lit(b3, 1, 4720, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_wal_policy(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let w = rd64(b, 400) in let busy = rd64(b, 408) in let r = rd64(b, 416) in let s = rd64(b, 424) in let h = rd64(b, 432) in
    h < s ? sys_exit(3) : (
      let sb = s * 1048576 in let hb = h * 1048576 in
      w >= hb ? ((r == 0 && busy == 0) ? exit_lit(b, 1, 5672, 9, 0) : exit_lit(b, 1, 5688, 8, 0)) :
      w >= sb ? (r == 0 ? exit_lit(b, 1, 5704, 8, 0) : exit_lit(b, 1, 5720, 17, 0)) :
      exit_lit(b, 1, 5744, 5, 0)
    )
  );

effect(mmap)
fn strip_cr_step(b:int, i:int) -> int =
  let c = buf_byte(b, 81920 + i) in
  c == 13 ? b : (
    let op = rd64(b, 312) in
    let _s0 = buf_set_byte(b, 147456 + op, c) in
    let _s1 = _s0 != 999999999 ? wr64(b, 312, op + 1) : 0 in
    _s1 != 999999999 ? b : b
  );

effect(mmap, read, write)
fn jsonl_step(b:int, _i:int) -> int =
  (rd64(b, 320) != 0 || rd64(b, 328) != 0) ? b : (
    let n = sys_read(0, b + 81920, 65536) in
    n < 0 ? (wr64(b, 328, 1) != 999999999 ? b : b) :
    n == 0 ? (wr64(b, 320, 1) != 999999999 ? b : b) : (
      let b1 = wr64(b, 312, 0) != 999999999 ? iterate(strip_cr_step, n, b) : b in
      let op = rd64(b1, 312) in
      op == 0 ? b1 : (sys_write(1, b1 + 147456, op) < 0 ? (wr64(b1, 328, 1) != 999999999 ? b1 : b1) : b1)
    )
  );

effect(mmap, read, write, exit)
fn cmd_jsonl_batch(b:int) -> int =
  let _z0 = wr64(b, 320, 0) in
  let _z1 = _z0 != 999999999 ? wr64(b, 328, 0) : 0 in
  let b1 = _z1 != 999999999 ? iterate(jsonl_step, 1024, b) : b in
  sys_exit(rd64(b1, 328) != 0 ? 2 : 0);

effect(mmap, write, exit)
fn cmd_freeze_statx(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let n = rd64(b, 400) in let l = rd64(b, 408) in let t = rd64(b, 416) in let e = rd64(b, 424) in
    e != 0 ? exit_lit(b, 1, 5752, 20, 0) :
    (n >= l && n - l < t) ? exit_lit(b, 1, 5776, 15, 0) :
    exit_lit(b, 1, 5792, 13, 0)
  );

effect(mmap, write, exit)
fn cmd_wal_pragma(b:int) -> int =
  parse_args_n(b, 2) == 0 ? sys_exit(2) : (
    let ram = rd64(b, 400) in let st = rd64(b, 408) in
    ram == 0 ? sys_exit(2) : (
      let ck = ram < 1024 ? 16384 : (ram >= 8192 ? 131072 : 65536) in
      let b1 = st != 0 ? w_lit(b, 1, 5808, 4) : w_lit(b, 1, 5816, 6) in
      let b2 = w_lit(b1, 1, 5824, 16) in
      let b3 = w_u64(b2, 1, ck) in
      exit_lit(b3, 1, 5848, 8, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_session_hash(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 3584, 300) in
  let ln = rd64(b1, 144) in
  (ln < 16 || ln > 256) ? sys_exit(2) : (
    let b2 = sha256_hex(b1, 3584, ln) in
    let b3 = w_lit(b2, 1, 2096, 64) in
    exit_lit(b3, 1, 4720, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_attach_allow(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 9216, 64) in
  let _el = wr64(b1, 456, rd64(b1, 144)) in
  _el == 999999999 ? sys_exit(2) :
  parse_u64_to(b1, 3, 400) == 0 ? sys_exit(2) :
  parse_u64_to(b1, 4, 408) == 0 ? sys_exit(2) : (
    let elen = rd64(b1, 456) in
    let sz = rd64(b1, 400) in let mx = rd64(b1, 408) in
    mx == 0 ? sys_exit(2) : (
      let ex_ok = (streq_buf_lit(b1, 9216, elen, 6616, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6624, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6632, 4) != 0
                || streq_buf_lit(b1, 9216, elen, 6640, 4) != 0
                || streq_buf_lit(b1, 9216, elen, 6648, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6656, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6664, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6672, 3) != 0
                || streq_buf_lit(b1, 9216, elen, 6680, 3) != 0) ? 1 : 0 in
      ex_ok == 0 ? exit_lit(b1, 1, 5864, 9, 1) :
      sz == 0 ? exit_lit(b1, 1, 5880, 11, 1) :
      sz > mx ? exit_lit(b1, 1, 5896, 10, 1) :
      exit_lit(b1, 1, 5912, 6, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_msg_env(b:int) -> int =
  parse_args_n(b, 7) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in let a5 = rd64(b, 440) in let a6 = rd64(b, 448) in
    (a0 == 0 || a0 > 128) ? exit_lit(b, 1, 5920, 12, 1) :
    (a1 == 0 && a3 == 0) ? exit_lit(b, 1, 5936, 10, 1) :
    a1 > a2 ? exit_lit(b, 1, 5952, 14, 1) :
    a3 > a4 ? exit_lit(b, 1, 5968, 17, 1) :
    a6 <= a5 ? exit_lit(b, 1, 5992, 15, 1) :
    exit_lit(b, 1, 6008, 3, 0)
  );

effect(mmap)
fn sn_step(b:int, i:int) -> int =
  rd64(b, 304) != 0 ? b : (
    let c = buf_byte(b, 2560 + i) in
    let n = rd64(b, 288) in
    (c == 0 || n >= 1022) ? (wr64(b, 304, 1) != 999999999 ? b : b) : (
      (c == 32 || c == 9 || c == 13 || c == 10) ? (
        rd64(b, 296) == 0 ? (
          let _s0 = buf_set_byte(b, 10240 + n, 32) in
          let _s1 = _s0 != 999999999 ? wr64(b, 288, n + 1) : 0 in
          let _s2 = _s1 != 999999999 ? wr64(b, 296, 1) : 0 in
          _s2 != 999999999 ? b : b
        ) : b
      ) : (
        let lo = (c >= 65 && c <= 90) ? (c + 32) : c in
        let _s0 = buf_set_byte(b, 10240 + n, lo) in
        let _s1 = _s0 != 999999999 ? wr64(b, 288, n + 1) : 0 in
        let _s2 = _s1 != 999999999 ? wr64(b, 296, 0) : 0 in
        _s2 != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn sn_trim_step(b:int, _i:int) -> int =
  let n = rd64(b, 288) in
  (n > 0 && buf_byte(b, 10240 + n - 1) == 32) ? (wr64(b, 288, n - 1) != 999999999 ? b : b) : b;

effect(mmap, write, exit)
fn cmd_search_norm(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 2560, 1022) in
  let _sn0 = wr64(b1, 288, 0) in
  let _sn1 = _sn0 != 999999999 ? wr64(b1, 296, 1) : 0 in
  let _sn2 = _sn1 != 999999999 ? wr64(b1, 304, 0) : 0 in
  let b2 = _sn2 != 999999999 ? iterate(sn_step, 1023, b1) : b1 in
  let b3 = iterate(sn_trim_step, 1024, b2) in
  let n = rd64(b3, 288) in
  let b4 = sha256_hex(b3, 10240, n) in
  let b5 = w_lit(b4, 1, 2096, 64) in
  let b6 = w_lit(b5, 1, 4728, 1) in
  let b7 = n > 0 ? w_lit(b6, 1, 10240, n) : b6 in
  exit_lit(b7, 1, 4720, 1, 0);

effect(mmap, write, exit)
fn cmd_lru_evict(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let u = rd64(b, 400) in let e = rd64(b, 408) in let m = rd64(b, 416) in
    m == 0 ? sys_exit(2) :
    e > m ? exit_lit(b, 1, 6016, 17, 0) :
    u <= m - e ? exit_lit(b, 1, 6040, 9, 0) : (
      let b1 = w_lit(b, 1, 6056, 6) in
      let b2 = w_u64(b1, 1, e - (m - u)) in
      exit_lit(b2, 1, 4720, 1, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_fsync_coalesce(b:int) -> int =
  parse_args_n(b, 6) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in let a5 = rd64(b, 440) in
    (a0 == 0 && a1 == 0) ? exit_lit(b, 1, 6064, 6, 0) :
    a0 >= a3 ? exit_lit(b, 1, 6072, 12, 0) :
    a1 >= a4 ? exit_lit(b, 1, 6088, 10, 0) :
    a2 >= a5 ? exit_lit(b, 1, 6104, 10, 0) :
    exit_lit(b, 1, 6064, 6, 0)
  );

effect(mmap, write, exit)
fn cmd_auth_expiry(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in
    a4 != 0 ? exit_lit(b, 1, 6120, 8, 1) :
    a1 < a2 ? exit_lit(b, 1, 6136, 15, 1) :
    (a2 > a0 && a2 - a0 > a3) ? exit_lit(b, 1, 6152, 14, 1) :
    (a0 >= a1 && a0 - a1 >= a3) ? exit_lit(b, 1, 6168, 8, 1) :
    exit_lit(b, 1, 6184, 6, 0)
  );

effect(mmap, write, exit)
fn cmd_member_perm(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in
    a2 != 0 ? exit_lit(b, 1, 6192, 12, 1) :
    (a4 != 0 && a3 != 0) ? exit_lit(b, 1, 6208, 11, 1) :
    a0 < a1 ? exit_lit(b, 1, 6224, 10, 1) :
    exit_lit(b, 1, 5912, 6, 0)
  );

effect(mmap, write, exit)
fn cmd_unread_delta(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in
    let bump = (a3 == 0 && a2 > a1) ? 1 : 0 in
    let nt = (bump != 0 && a4 == 0) ? 1 : 0 in
    let b1 = w_u64(b, 1, a0 + bump) in
    nt != 0 ? exit_lit(b1, 1, 6240, 3, 0) : exit_lit(b1, 1, 6248, 3, 0)
  );

effect(mmap, write, exit)
fn cmd_media_magic(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 3584, 500) in
  starts_with_lit(b1, 3584, 6688, 16) != 0 ? exit_lit(b1, 1, 6256, 4, 0) :
  starts_with_lit(b1, 3584, 6712, 6) != 0 ? exit_lit(b1, 1, 6264, 5, 0) :
  starts_with_lit(b1, 3584, 6720, 10) != 0 ? exit_lit(b1, 1, 6272, 4, 0) :
  starts_with_lit(b1, 3584, 6736, 8) != 0 ? exit_lit(b1, 1, 6280, 4, 0) :
  starts_with_lit(b1, 3584, 6752, 8) != 0 ? exit_lit(b1, 1, 6288, 5, 0) :
  exit_lit(b1, 1, 6296, 8, 1);

effect(mmap, write, exit)
fn cmd_upload_next(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let t = rd64(b, 400) in let c = rd64(b, 408) in let g = rd64(b, 416) in
    c == 0 ? sys_exit(2) : (
      let off = g * c in
      off >= t ? (
        let b1 = w_lit(b, 1, 6312, 9) in
        let b2 = w_u64(b1, 1, t) in
        exit_lit(b2, 1, 4720, 1, 0)
      ) : (
        let b1 = w_lit(b, 1, 6328, 5) in
        let b2 = w_u64(b1, 1, off) in
        let b3 = w_lit(b2, 1, 4728, 1) in
        let b4 = w_u64(b3, 1, (t - off < c) ? (t - off) : c) in
        exit_lit(b4, 1, 4720, 1, 0)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_rate_limit(b:int) -> int =
  parse_args_n(b, 5) == 0 ? sys_exit(2) : (
    let a0 = rd64(b, 400) in let a1 = rd64(b, 408) in let a2 = rd64(b, 416) in
    let a3 = rd64(b, 424) in let a4 = rd64(b, 432) in
    a1 == 0 ? sys_exit(2) : (
      let add = a2 * a3 in
      let addc = add > a1 ? a1 : add in
      let av = (a0 > a1 - addc) ? a1 : (a0 + addc) in
      av >= a4 ? (
        let b1 = w_lit(b, 1, 6336, 6) in
        let b2 = w_u64(b1, 1, av - a4) in
        exit_lit(b2, 1, 4720, 1, 0)
      ) : (
        let ws = a2 != 0 ? ((a4 - av + a2 - 1) / a2) : 999999 in
        let b1 = w_lit(b, 1, 6344, 9) in
        let b2 = w_u64(b1, 1, ws) in
        exit_lit(b2, 1, 4720, 1, 1)
      )
    )
  );

effect(mmap, write, exit)
fn cmd_receipt_ack(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let c = rd64(b, 400) in let inc = rd64(b, 408) in let m = rd64(b, 416) in
    inc > m ? exit_lit(b, 1, 6360, 17, 1) :
    inc <= c ? (
      let b1 = w_lit(b, 1, 6384, 5) in
      let b2 = w_u64(b1, 1, c) in
      exit_lit(b2, 1, 4720, 1, 0)
    ) : (
      let b1 = w_lit(b, 1, 6392, 9) in
      let b2 = w_u64(b1, 1, inc) in
      exit_lit(b2, 1, 4720, 1, 0)
    )
  );

effect(mmap, write, exit)
fn cmd_sync_cursor(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let c = rd64(b, 400) in let h = rd64(b, 408) in let m = rd64(b, 416) in
    m == 0 ? sys_exit(2) :
    c > h ? (
      let b1 = w_lit(b, 1, 6408, 7) in
      let b2 = w_u64(b1, 1, h) in
      exit_lit(b2, 1, 4720, 1, 0)
    ) :
    c == h ? (
      let b1 = w_lit(b, 1, 6416, 11) in
      let b2 = w_u64(b1, 1, h) in
      exit_lit(b2, 1, 4720, 1, 0)
    ) : (
      let tk = (h - c > m) ? m : (h - c) in
      let b1 = w_lit(b, 1, 6432, 5) in
      let b2 = w_u64(b1, 1, tk) in
      let b3 = w_lit(b2, 1, 4728, 1) in
      let b4 = w_u64(b3, 1, c + tk) in
      exit_lit(b4, 1, 4720, 1, 0)
    )
  );

effect(mmap)
fn rb_step(b:int, i:int) -> int =
  let d = rd64(b, 344) in let mx = rd64(b, 352) in
  (i >= rd64(b, 360) || d >= mx) ? b : (
    wr64(b, 344, d > mx / 2 ? mx : d * 2) != 999999999 ? b : b
  );

effect(mmap, write, exit)
fn cmd_retry_backoff(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let base = rd64(b, 400) in let att = rd64(b, 408) in let mx = rd64(b, 416) in
    let _z0 = wr64(b, 344, base) in
    let _z1 = _z0 != 999999999 ? wr64(b, 352, mx) : 0 in
    let _z2 = _z1 != 999999999 ? wr64(b, 360, att) : 0 in
    let b1 = _z2 != 999999999 ? iterate(rb_step, att > 64 ? 64 : att, b) : b in
    let d0 = rd64(b1, 344) in
    let b2 = w_u64(b1, 1, d0 > mx ? mx : d0) in
    exit_lit(b2, 1, 4720, 1, 0)
  );

effect(mmap, write, exit)
fn cmd_ws_frame(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let op = rd64(b, 400) in let ln = rd64(b, 408) in let mx = rd64(b, 416) in let msk = rd64(b, 424) in
    msk == 0 ? exit_lit(b, 1, 6440, 14, 1) :
    (op != 1 && op != 2 && op != 8 && op != 9 && op != 10) ? exit_lit(b, 1, 6456, 12, 1) :
    ln > mx ? exit_lit(b, 1, 6472, 15, 1) :
    exit_lit(b, 1, 5912, 6, 0)
  );

effect(mmap, write, exit)
fn cmd_push_ttl(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let now = rd64(b, 400) in let cr = rd64(b, 408) in let ttl = rd64(b, 416) in let pr = rd64(b, 424) in
    (now >= cr && now - cr >= ttl) ? exit_lit(b, 1, 6488, 13, 1) :
    pr >= 2 ? exit_lit(b, 1, 6504, 15, 0) :
    exit_lit(b, 1, 6520, 6, 0)
  );

effect(mmap, write, exit)
fn cmd_path_safe(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 3584, 500) in
  is_safe_rel_buf(b1, 3584, rd64(b1, 144)) == 0 ? exit_lit(b1, 1, 6528, 12, 1) : exit_lit(b1, 1, 6544, 5, 0);

effect(mmap, write, exit)
fn cmd_audit_rot(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let sz = rd64(b, 400) in let ms = rd64(b, 408) in let ag = rd64(b, 416) in let ma = rd64(b, 424) in
    (sz >= ms || ag >= ma) ? exit_lit(b, 1, 6552, 7, 0) : exit_lit(b, 1, 6560, 5, 0)
  );

effect(mmap, write, exit)
fn cmd_conn_pool(b:int) -> int =
  parse_args_n(b, 4) == 0 ? sys_exit(2) : (
    let a = rd64(b, 400) in let m = rd64(b, 408) in let q = rd64(b, 416) in let mq = rd64(b, 424) in
    a < m ? exit_lit(b, 1, 6568, 8, 0) :
    q < mq ? exit_lit(b, 1, 6584, 6, 0) :
    exit_lit(b, 1, 6592, 12, 1)
  );

effect(mmap, write, exit)
fn cmd_backup_slot(b:int) -> int =
  parse_args_n(b, 3) == 0 ? sys_exit(2) : (
    let idx = rd64(b, 400) in let kd = rd64(b, 408) in let kw = rd64(b, 416) in
    (idx < kd || (idx % 7 == 0 && idx / 7 < kw)) ? exit_lit(b, 1, 6560, 5, 0) : exit_lit(b, 1, 6608, 6, 0)
  );

effect(mmap, openat, read, write, close, fsync, exit)
fn dispatch_2(b:int, argc:int) -> int =
  (streq_buf_lit(b, 2560, rd64(b, 144), 5128, 9) != 0 && argc == 5) ? cmd_lru_evict(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5144, 14) != 0 && argc == 8) ? cmd_fsync_coalesce(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5160, 11) != 0 && argc == 7) ? cmd_auth_expiry(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5176, 11) != 0 && argc == 7) ? cmd_member_perm(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5192, 12) != 0 && argc == 7) ? cmd_unread_delta(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5208, 11) != 0 && argc == 3) ? cmd_media_magic(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5224, 11) != 0 && argc == 5) ? cmd_upload_next(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5240, 10) != 0 && argc == 7) ? cmd_rate_limit(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5256, 11) != 0 && argc == 5) ? cmd_receipt_ack(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5272, 11) != 0 && argc == 5) ? cmd_sync_cursor(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5288, 13) != 0 && argc == 5) ? cmd_retry_backoff(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5304, 14) != 0 && argc == 6) ? cmd_ws_frame(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5320, 8) != 0 && argc == 6) ? cmd_push_ttl(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5336, 9) != 0 && argc == 3) ? cmd_path_safe(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5352, 9) != 0 && argc == 6) ? cmd_audit_rot(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5368, 9) != 0 && argc == 6) ? cmd_conn_pool(b) :
  (streq_buf_lit(b, 2560, rd64(b, 144), 5384, 11) != 0 && argc == 5) ? cmd_backup_slot(b) :
  exit_lit(b, 2, 4776, 24, 2);

effect(mmap, openat, read, write, close, fsync, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(2097152) in
  let b1 = init_all_lits(b0) in
  let b2 = init_sha256_k(b1) in
  let argc = cli_argc() in
  argc < 2 ? exit_lit(b2, 2, 4096, 94, 2) : (
    let b = copy_argv_z(b2, 1, 2560, 1023) in
    streq_buf_lit(b, 2560, rd64(b, 144), 4872, 10) != 0 ? cmd_selftest(b) :
    streq_buf_lit(b, 2560, rd64(b, 144), 4888, 6) != 0 ? exit_lit(b, 1, 4352, 366, 0) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4896, 8) != 0 && argc == 3) ? cmd_verify(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4912, 5) != 0 && argc == 5) ? cmd_quota(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4920, 4) != 0 && argc == 6) ? cmd_disk(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4928, 13) != 0 && argc == 4) ? cmd_freeze_create(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4944, 10) != 0 && argc == 3) ? cmd_blob_shard(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4960, 9) != 0 && argc == 3) ? cmd_blob_hash(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4976, 11) != 0 && argc == 6) ? cmd_chunk_frame(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 4992, 7) != 0 && argc == 7) ? cmd_gc_eval(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5000, 10) != 0 && argc == 7) ? cmd_wal_policy(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5016, 11) != 0 && argc == 2) ? cmd_jsonl_batch(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5032, 18) != 0 && argc == 6) ? cmd_freeze_statx(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5056, 10) != 0 && argc == 4) ? cmd_wal_pragma(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5072, 12) != 0 && argc == 3) ? cmd_session_hash(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5088, 12) != 0 && argc == 5) ? cmd_attach_allow(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5104, 7) != 0 && argc == 9) ? cmd_msg_env(b) :
    (streq_buf_lit(b, 2560, rd64(b, 144), 5112, 11) != 0 && argc == 3) ? cmd_search_norm(b) :
    dispatch_2(b, argc)
  );
