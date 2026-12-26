// Mission 4.4 (GS-PURE-VPN-TRANSPORT-PROTOTYPE) — Contour 4
// Autonomous Pure-GS Zero-Libc VPN Transport Facade & Loopback Tunnel Prototype
//
// Reuses ONLY proven, verified cryptographic primitives from tls13_aead_fetch.gs:
//   - RFC 7748 X25519 ECDH key exchange (mod 2^255-19, low-order/all-zero rejection)
//   - FIPS 180-4 SHA-256 + RFC 2104 HMAC-SHA256 + RFC 5869 HKDF-SHA256 key schedule
//   - NIST SP 800-38D constant-time AES-256-GCM AEAD (0x1302)
//   - RFC 8446 TLS 1.3 TLSCiphertext record framing & per-record nonce derivation
// Zero custom/invented ciphers. Zero libc, zero C, zero Python/Shell at runtime.
//
// Modes (CLI argv[1]):
//   selftest               : deterministic in-process crypto/framing/anti-replay/active-probe suite
//   server <port> <max_c>  : epoll TCP VPN transport facade on 127.0.0.1:<port>
//                            active probes receive strict static decoy HTTP/1.1 200 OK
//   client <port> <prof>   : net_tcp client executing X25519+HKDF+AES-256-GCM encrypted echo
//
// Exit codes (fail-closed):
//   0  = PASS
//   2  = invalid CLI arguments
//   6  = socket / bind / listen / epoll / connect failure
//   7  = handshake IO failure
//   8  = invalid ClientHello / ServerHello / auth HMAC mismatch (active probe decoy sent)
//   9  = unsupported polymorphic profile / truncated record
//   10 = X25519 low-order / all-zero shared secret
//   11 = AES-256-GCM authentication tag mismatch / tampered record
//   12 = replay sequence violation / malformed TLSInnerPlaintext / echo mismatch
//   13 = selftest invariant failure
//
fn u32(x:int) -> int =
  x & 4294967295;
fn u32_and(a:int, b:int) -> int =
  (a & b) & 4294967295;
fn u32_or(a:int, b:int) -> int =
  (a | b) & 4294967295;
fn u32_xor(a:int, b:int) -> int =
  (a ^ b) & 4294967295;
fn u32_shl(a:int, n:int) -> int =
  ((a & 4294967295) << n) & 4294967295;
fn u32_shr(a:int, n:int) -> int =
  (a & 4294967295) >> n;
fn u32_rotl(a:int, n:int) -> int =
  let u = a & 4294967295 in
  ((u << n) | (u >> (32 - n))) & 4294967295;
fn u32_rotr(a:int, n:int) -> int =
  let u = a & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;
fn u32_mul(a:int, b:int) -> int =
  ((a & 4294967295) * (b & 4294967295)) & 4294967295;
effect(mmap)
fn rd8(b:int, o:int) -> int =
  buf_byte(b, o) & 255;
effect(mmap)
fn wr8(b:int, o:int, v:int) -> int =
  let z = buf_set_byte(b, o, v & 255) in
  b + z * 0;
effect(mmap)
fn rd16be(b:int, o:int) -> int =
  ((buf_byte(b, o) & 255) << 8) | (buf_byte(b, o + 1) & 255);
effect(mmap)
fn wr16be(b:int, o:int, v:int) -> int =
  let z0 = buf_set_byte(b, o, (v >> 8) & 255) in
  let z1 = buf_set_byte(b, o + 1, v & 255) in
  b + (z0 + z1) * 0;
effect(mmap)
fn rd32be(b:int, o:int) -> int =
  (((buf_byte(b, o) & 255) << 24) |
   ((buf_byte(b, o + 1) & 255) << 16) |
   ((buf_byte(b, o + 2) & 255) << 8) |
   (buf_byte(b, o + 3) & 255)) & 4294967295;
effect(mmap)
fn wr32be(b:int, o:int, v:int) -> int =
  let z0 = buf_set_byte(b, o, (v >> 24) & 255) in
  let z1 = buf_set_byte(b, o + 1, (v >> 16) & 255) in
  let z2 = buf_set_byte(b, o + 2, (v >> 8) & 255) in
  let z3 = buf_set_byte(b, o + 3, v & 255) in
  b + (z0 + z1 + z2 + z3) * 0;
effect(mmap)
fn rd64(b:int, o:int) -> int =
  (buf_byte(b, o) & 255) |
  ((buf_byte(b, o + 1) & 255) << 8) |
  ((buf_byte(b, o + 2) & 255) << 16) |
  ((buf_byte(b, o + 3) & 255) << 24) |
  ((buf_byte(b, o + 4) & 255) << 32) |
  ((buf_byte(b, o + 5) & 255) << 40) |
  ((buf_byte(b, o + 6) & 255) << 48) |
  ((buf_byte(b, o + 7) & 255) << 56);
effect(mmap)
fn wr64(b:int, o:int, v:int) -> int =
  let z0 = buf_set_byte(b, o, v & 255) in
  let z1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let z2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let z3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let z4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let z5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let z6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let z7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  b + (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) * 0;
effect(mmap)
fn gw_get(b:int, i:int) -> int =
  rd32be(b, 1536 + i * 4);
effect(mmap)
fn gw_set(b:int, i:int, v:int) -> int =
  wr32be(b, 1536 + i * 4, v);
effect(mmap)
fn zero_bytes_step(b:int, i:int) -> int =
  let dst = rd64(b, 112) in
  wr8(b, dst + i, 0);
effect(mmap)
fn zero_bytes(b:int, dst:int, n:int) -> int =
  n <= 0 ? b : iterate(zero_bytes_step, n, wr64(b, 112, dst));
effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let src = rd64(b, 112) in
  let dst = rd64(b, 120) in
  wr8(b, dst + i, rd8(b, src + i));
effect(mmap)
fn copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  n <= 0 ? b : iterate(copy_bytes_step, n, wr64(wr64(b, 112, src), 120, dst));
effect(mmap)
fn ct_eq_step(b:int, i:int) -> int =
  let a = rd64(b, 112) in
  let c = rd64(b, 120) in
  let diff = rd64(b, 104) | (rd8(b, a + i) ^ rd8(b, c + i)) in
  wr64(b, 104, diff);
effect(mmap)
fn ct_eq(b:int, a:int, c:int, n:int) -> int =
  let b1 = iterate(ct_eq_step, n, wr64(wr64(wr64(b, 112, a), 120, c), 104, 0)) in
  rd64(b1, 104) == 0 ? 1 : 0;
effect(mmap)
fn fe_get(b:int, base:int, k:int) -> int =
  rd64(b, base + k * 8);
effect(mmap)
fn fe_set(b:int, base:int, k:int, v:int) -> int =
  wr64(b, base + k * 8, v);
effect(mmap)
fn fe_zero_step(b:int, k:int) -> int =
  let base = rd64(b, 112) in
  fe_set(b, base, k, 0);
effect(mmap)
fn fe_zero(b:int, base:int) -> int =
  iterate(fe_zero_step, 16, wr64(b, 112, base));
effect(mmap)
fn fe_one(b:int, base:int) -> int =
  fe_set(fe_zero(b, base), base, 0, 1);
effect(mmap)
fn fe_copy_step(b:int, k:int) -> int =
  let src = rd64(b, 112) in
  let dst = rd64(b, 120) in
  fe_set(b, dst, k, fe_get(b, src, k));
effect(mmap)
fn fe_copy(b:int, dst:int, src:int) -> int =
  iterate(fe_copy_step, 16, wr64(wr64(b, 112, src), 120, dst));
effect(mmap)
fn fe_carry_step(b:int, k:int) -> int =
  let base = rd64(b, 112) in
  let c = rd64(b, 39296) in
  let v = fe_get(b, base, k) + c in
  wr64(fe_set(b, base, k, v & 65535), 39296, v >> 16);
effect(mmap)
fn fe_carry_pass(b:int, _iter:int) -> int =
  let base = rd64(b, 112) in
  let b1 = iterate(fe_carry_step, 16, wr64(b, 39296, 0)) in
  let c = rd64(b1, 39296) in
  c == 0 ? b1 : (
    let v0 = fe_get(b1, base, 0) + c * 38 in
    let b2 = fe_set(b1, base, 0, v0 & 65535) in
    fe_set(b2, base, 1, fe_get(b2, base, 1) + (v0 >> 16))
  );
effect(mmap)
fn fe_carry(b:int, base:int) -> int =
  iterate(fe_carry_pass, 3, wr64(b, 112, base));
effect(mmap)
fn fe_carry_signed_step(b:int, k:int) -> int =
  let base = rd64(b, 112) in
  let c = rd64(b, 39296) in
  let v = fe_get(b, base, k) + c in
  let lo = v & 65535 in
  let hi = (v - lo) / 65536 in
  wr64(fe_set(b, base, k, lo), 39296, hi);
effect(mmap)
fn fe_sub_step(b:int, k:int) -> int =
  let dst = rd64(b, 112) in
  let a = rd64(b, 120) in
  let c = rd64(b, 104) in
  let bias = k == 0 ? 130996 : 131070 in
  fe_set(b, dst, k, fe_get(b, a, k) + bias - fe_get(b, c, k));
effect(mmap)
fn fe_add_step(b:int, k:int) -> int =
  let dst = rd64(b, 112) in
  let a = rd64(b, 120) in
  let c = rd64(b, 104) in
  fe_set(b, dst, k, fe_get(b, a, k) + fe_get(b, c, k));
effect(mmap)
fn fe_add(b:int, dst:int, a:int, c:int) -> int =
  fe_carry(iterate(fe_add_step, 16, wr64(wr64(wr64(b, 112, dst), 120, a), 104, c)), dst);
effect(mmap)
fn fe_sub(b:int, dst:int, a:int, c:int) -> int =
  fe_carry(iterate(fe_sub_step, 16, wr64(wr64(wr64(b, 112, dst), 120, a), 104, c)), dst);
effect(mmap)
fn fe_mul_inner(b:int, j:int) -> int =
  let i = rd64(b, 88) in
  let a = rd64(b, 120) in
  let c = rd64(b, 104) in
  let dst = rd64(b, 112) in
  let prod = fe_get(b, a, i) * fe_get(b, c, j) in
  let idx = i + j in
  idx < 16
    ? fe_set(b, dst, idx, fe_get(b, dst, idx) + prod)
    : fe_set(b, dst, idx - 16, fe_get(b, dst, idx - 16) + prod * 38);
effect(mmap)
fn fe_mul_outer(b:int, i:int) -> int =
  iterate(fe_mul_inner, 16, wr64(b, 88, i));
effect(mmap)
fn fe_mul(b:int, dst:int, a:int, c:int) -> int =
  let t = 38656 in
  let b0 = fe_zero(b, t) in
  let b1 = iterate(fe_mul_outer, 16, wr64(wr64(wr64(b0, 112, t), 120, a), 104, c)) in
  let b2 = fe_carry(fe_carry(b1, t), t) in
  fe_copy(b2, dst, t);
effect(mmap)
fn fe_cswap_step(b:int, k:int) -> int =
  let p = rd64(b, 112) in
  let q = rd64(b, 120) in
  let mask = rd64(b, 104) in
  let x = fe_get(b, p, k) in
  let y = fe_get(b, q, k) in
  let t = mask & (x ^ y) in
  fe_set(fe_set(b, p, k, x ^ t), q, k, y ^ t);
effect(mmap)
fn fe_cswap(b:int, swap:int, p:int, q:int) -> int =
  let mask = swap != 0 ? 65535 : 0 in
  iterate(fe_cswap_step, 16, wr64(wr64(wr64(b, 112, p), 120, q), 104, mask));
effect(mmap)
fn fe_load_step(b:int, k:int) -> int =
  let src = rd64(b, 112) in
  let dst = rd64(b, 120) in
  let lo = rd8(b, src + k * 2) in
  let hi = rd8(b, src + k * 2 + 1) in
  let hi2 = k == 15 ? (hi & 127) : hi in
  fe_set(b, dst, k, lo | (hi2 << 8));
effect(mmap)
fn fe_load(b:int, dst:int, src:int) -> int =
  iterate(fe_load_step, 16, wr64(wr64(b, 112, src), 120, dst));
effect(mmap)
fn fe_store_step(b:int, k:int) -> int =
  let src = rd64(b, 112) in
  let dst = rd64(b, 120) in
  let v = fe_get(b, src, k) in
  wr8(wr8(b, dst + k * 2, v & 255), dst + k * 2 + 1, (v >> 8) & 255);
effect(mmap)
fn fe_reduce(b:int, src:int) -> int =
  let b1 = fe_carry(fe_carry(b, src), src) in
  let t = 38912 in
  let b2 = fe_copy(b1, t, src) in
  let b3 = fe_carry(fe_set(b2, t, 0, fe_get(b2, t, 0) + 19), t) in
  let ge = (fe_get(b3, t, 15) >> 15) & 1 in
  ge == 1
    ? fe_set(b3, t, 15, fe_get(b3, t, 15) & 32767)
    : b3;
effect(mmap)
fn fe_store(b:int, dst:int, src:int) -> int =
  let b1 = fe_carry(fe_carry(b, src), src) in
  let t = 38912 in
  let b2 = fe_copy(b1, t, src) in
  let b3 = fe_carry(fe_set(b2, t, 0, fe_get(b2, t, 0) + 19), t) in
  let top = fe_get(b3, t, 15) in
  let ge = (top >> 15) & 1 in
  let b4 = ge == 1 ? fe_set(b3, t, 15, top & 32767) : b3 in
  let chosen = ge == 1 ? t : src in
  iterate(fe_store_step, 16, wr64(wr64(b4, 112, chosen), 120, dst));
effect(mmap)
fn fe_inv_step(b:int, i:int) -> int =
  let bit_idx = 253 - i in
  let c = 39040 in
  let out = 38912 in
  let b1 = fe_mul(b, c, c, c) in
  let keep = (bit_idx != 2 && bit_idx != 4) ? 1 : 0 in
  keep == 1 ? fe_mul(b1, c, c, out) : b1;
effect(mmap)
fn fe_inv(b:int, dst:int, z:int) -> int =
  let b1 = fe_copy(b, 38912, z) in
  let b2 = fe_copy(b1, 39040, z) in
  let b3 = iterate(fe_inv_step, 254, b2) in
  fe_copy(b3, dst, 39040);
effect(mmap)
fn x25519_ladder_step(b:int, i:int) -> int =
  let pos = 254 - i in
  let kt = (rd8(b, 39168 + (pos >> 3)) >> (pos & 7)) & 1 in
  let prev = rd64(b, 39424) in
  let swap = prev ^ kt in
  let b0 = wr64(b, 39424, kt) in
  let b1 = fe_cswap(b0, swap, 36992, 37248) in
  let b2 = fe_cswap(b1, swap, 37120, 37376) in
  let b3 = fe_add(b2, 37504, 36992, 37120) in
  let b4 = fe_mul(b3, 37632, 37504, 37504) in
  let b5 = fe_sub(b4, 37760, 36992, 37120) in
  let b6 = fe_mul(b5, 37888, 37760, 37760) in
  let b7 = fe_sub(b6, 38016, 37632, 37888) in
  let b8 = fe_add(b7, 38144, 37248, 37376) in
  let b9 = fe_sub(b8, 38272, 37248, 37376) in
  let b10 = fe_mul(b9, 38400, 38272, 37504) in
  let b11 = fe_mul(b10, 38528, 38144, 37760) in
  let b12 = fe_add(b11, 38144, 38400, 38528) in
  let b13 = fe_mul(b12, 37248, 38144, 38144) in
  let b14 = fe_sub(b13, 38272, 38400, 38528) in
  let b15 = fe_mul(b14, 38144, 38272, 38272) in
  let b16 = fe_mul(b15, 37376, 36864, 38144) in
  let b17 = fe_mul(b16, 36992, 37632, 37888) in
  let b18 = fe_zero(b17, 38272) in
  let b19 = fe_set(fe_set(b18, 38272, 0, 56129), 38272, 1, 1) in
  let b20 = fe_mul(b19, 38144, 38272, 38016) in
  let b21 = fe_add(b20, 38272, 37632, 38144) in
  fe_mul(b21, 37120, 38016, 38272);
effect(mmap)
fn x25519_scalarmult(b:int, out_off:int, k_off:int, u_off:int) -> int =
  let b0 = copy_bytes(b, k_off, 39168, 32) in
  let b1 = wr8(b0, 39168, rd8(b0, 39168) & 248) in
  let b2 = wr8(b1, 39199, (rd8(b1, 39199) & 127) | 64) in
  let b3 = fe_load(b2, 36864, u_off) in
  let b4 = fe_one(b3, 36992) in
  let b5 = fe_zero(b4, 37120) in
  let b6 = fe_copy(b5, 37248, 36864) in
  let b7 = fe_one(b6, 37376) in
  let b8 = iterate(x25519_ladder_step, 255, wr64(b7, 39424, 0)) in
  let swap = rd64(b8, 39424) in
  let b9 = fe_cswap(b8, swap, 36992, 37248) in
  let b10 = fe_cswap(b9, swap, 37120, 37376) in
  let b11 = fe_inv(b10, 37504, 37120) in
  let b12 = fe_mul(b11, 37632, 36992, 37504) in
  fe_store(b12, out_off, 37632);
effect(mmap)
fn x25519_base(b:int, out_off:int, k_off:int) -> int =
  let u9 = 1408 in
  let b0 = zero_bytes(b, u9, 32) in
  let b1 = wr8(b0, u9, 9) in
  x25519_scalarmult(b1, out_off, k_off, u9);
fn sha256_k(i:int) -> int =
  i < 32 ? (
    i < 16 ? (
      i < 8 ? (
        i == 0 ? 1116352408 : i == 1 ? 1899447441 : i == 2 ? 3049323471 : i == 3 ? 3921009573 :
        i == 4 ? 961987163  : i == 5 ? 1508970993 : i == 6 ? 2453635748 : 2870763221
      ) : (
        i == 8 ? 3624381080 : i == 9 ? 310598401  : i == 10 ? 607225278  : i == 11 ? 1426881987 :
        i == 12 ? 1925078388 : i == 13 ? 2162078206 : i == 14 ? 2614888103 : 3248222580
      )
    ) : (
      i < 24 ? (
        i == 16 ? 3835390401 : i == 17 ? 4022224774 : i == 18 ? 264347078  : i == 19 ? 604807628 :
        i == 20 ? 770255983  : i == 21 ? 1249150122 : i == 22 ? 1555081692 : 1996064986
      ) : (
        i == 24 ? 2554220882 : i == 25 ? 2821834349 : i == 26 ? 2952996808 : i == 27 ? 3210313671 :
        i == 28 ? 3336571891 : i == 29 ? 3584528711 : i == 30 ? 113926993  : 338241895
      )
    )
  ) : (
    i < 48 ? (
      i < 40 ? (
        i == 32 ? 666307205  : i == 33 ? 773529912  : i == 34 ? 1294757372 : i == 35 ? 1396182291 :
        i == 36 ? 1695183700 : i == 37 ? 1986661051 : i == 38 ? 2177026350 : 2456956037
      ) : (
        i == 40 ? 2730485921 : i == 41 ? 2820302411 : i == 42 ? 3259730800 : i == 43 ? 3345764771 :
        i == 44 ? 3516065817 : i == 45 ? 3600352804 : i == 46 ? 4094571909 : 275423344
      )
    ) : (
      i < 56 ? (
        i == 48 ? 430227734  : i == 49 ? 506948616  : i == 50 ? 659060556  : i == 51 ? 883997877 :
        i == 52 ? 958139571  : i == 53 ? 1322822218 : i == 54 ? 1537002063 : 1747873779
      ) : (
        i == 56 ? 1955562222 : i == 57 ? 2024104815 : i == 58 ? 2227730452 : i == 59 ? 2361852424 :
        i == 60 ? 2428436474 : i == 61 ? 2756734187 : i == 62 ? 3204031479 : 3329325298
      )
    )
  );
effect(mmap)
fn sha256_init(b:int) -> int =
  let b0 = wr32be(b, 128, 1779033703) in
  let b1 = wr32be(b0, 132, 3144134277) in
  let b2 = wr32be(b1, 136, 1013904242) in
  let b3 = wr32be(b2, 140, 2773480762) in
  let b4 = wr32be(b3, 144, 1359893119) in
  let b5 = wr32be(b4, 148, 2600822924) in
  let b6 = wr32be(b5, 152, 528734635) in
  wr32be(b6, 156, 1541459225);
effect(mmap)
fn sha256_w_load(b:int, i:int) -> int =
  wr32be(b, 160 + i * 4, rd32be(b, 416 + i * 4));
effect(mmap)
fn sha256_w_exp(b:int, k:int) -> int =
  let i = k + 16 in
  let w15 = rd32be(b, 160 + (i - 15) * 4) in
  let w2 = rd32be(b, 160 + (i - 2) * 4) in
  let s0 = u32_xor(u32_xor(u32_rotr(w15, 7), u32_rotr(w15, 18)), u32_shr(w15, 3)) in
  let s1 = u32_xor(u32_xor(u32_rotr(w2, 17), u32_rotr(w2, 19)), u32_shr(w2, 10)) in
  let v = u32(rd32be(b, 160 + (i - 16) * 4) + s0 + rd32be(b, 160 + (i - 7) * 4) + s1) in
  wr32be(b, 160 + i * 4, v);
effect(mmap)
fn sha256_round(b:int, i:int) -> int =
  let av = rd32be(b, 480) in
  let bv = rd32be(b, 484) in
  let cv = rd32be(b, 488) in
  let dv = rd32be(b, 492) in
  let ev = rd32be(b, 496) in
  let fv = rd32be(b, 500) in
  let gv = rd32be(b, 504) in
  let hv = rd32be(b, 508) in
  let big1 = u32_xor(u32_xor(u32_rotr(ev, 6), u32_rotr(ev, 11)), u32_rotr(ev, 25)) in
  let ch = u32_xor(u32_and(ev, fv), u32_and(u32_xor(ev, 4294967295), gv)) in
  let t1 = u32(hv + big1 + ch + sha256_k(i) + rd32be(b, 160 + i * 4)) in
  let big0 = u32_xor(u32_xor(u32_rotr(av, 2), u32_rotr(av, 13)), u32_rotr(av, 22)) in
  let maj = u32_xor(u32_xor(u32_and(av, bv), u32_and(av, cv)), u32_and(bv, cv)) in
  let t2 = u32(big0 + maj) in
  let b0 = wr32be(b, 508, gv) in
  let b1 = wr32be(b0, 504, fv) in
  let b2 = wr32be(b1, 500, ev) in
  let b3 = wr32be(b2, 496, u32(dv + t1)) in
  let b4 = wr32be(b3, 492, cv) in
  let b5 = wr32be(b4, 488, bv) in
  let b6 = wr32be(b5, 484, av) in
  wr32be(b6, 480, u32(t1 + t2));
effect(mmap)
fn sha256_acc_step(b:int, i:int) -> int =
  wr32be(b, 128 + i * 4, u32(rd32be(b, 128 + i * 4) + rd32be(b, 480 + i * 4)));
effect(mmap)
fn sha256_compress(b:int) -> int =
  let b0 = iterate(sha256_w_load, 16, b) in
  let b1 = iterate(sha256_w_exp, 48, b0) in
  let b2 = copy_bytes(b1, 128, 480, 32) in
  let b3 = iterate(sha256_round, 64, b2) in
  iterate(sha256_acc_step, 8, b3);
effect(mmap)
fn sha256_blk_step(b:int, blk:int) -> int =
  let msg = rd64(b, 96) in
  let b1 = copy_bytes(b, msg + blk * 64, 416, 64) in
  sha256_compress(b1);
effect(mmap)
fn sha256_digest(b:int, msg_off:int, msg_len:int, out_off:int) -> int =
  let nblk = msg_len >> 6 in
  let rem = msg_len & 63 in
  let b0 = sha256_init(b) in
  let b1 = nblk == 0 ? b0 : iterate(sha256_blk_step, nblk, wr64(b0, 96, msg_off)) in
  let b2 = zero_bytes(b1, 416, 64) in
  let b3 = copy_bytes(b2, msg_off + nblk * 64, 416, rem) in
  let b4 = wr8(b3, 416 + rem, 128) in
  let b5 = rem < 56 ? b4 : (
    let c1 = sha256_compress(b4) in
    zero_bytes(c1, 416, 64)
  ) in
  let bits = msg_len * 8 in
  let b6 = wr32be(b5, 472, (bits >> 32) & 4294967295) in
  let b7 = wr32be(b6, 476, bits & 4294967295) in
  let b8 = sha256_compress(b7) in
  copy_bytes(b8, 128, out_off, 32);
effect(mmap)
fn hmac_pad_step(b:int, i:int) -> int =
  let k = rd8(b, 512 + i) in
  wr8(wr8(b, 512 + i, k ^ 54), 576 + i, k ^ 92);
effect(mmap)
fn hmac_sha256(b:int, k_off:int, k_len:int, m_off:int, m_len:int, out_off:int) -> int =
  let b0 = zero_bytes(b, 512, 64) in
  let b1 = k_len <= 64
    ? copy_bytes(b0, k_off, 512, k_len)
    : sha256_digest(b0, k_off, k_len, 512) in
  let b2 = iterate(hmac_pad_step, 64, b1) in
  let b3 = copy_bytes(b2, 512, 14336, 64) in
  let b4 = copy_bytes(b3, m_off, 14400, m_len) in
  let b5 = sha256_digest(b4, 14336, 64 + m_len, 640) in
  let b6 = copy_bytes(b5, 576, 14336, 64) in
  let b7 = copy_bytes(b6, 640, 14400, 32) in
  sha256_digest(b7, 14336, 96, out_off);
effect(mmap)
fn hkdf_extract(b:int, salt_off:int, salt_len:int, ikm_off:int, ikm_len:int, out_off:int) -> int =
  hmac_sha256(b, salt_off, salt_len, ikm_off, ikm_len, out_off);
effect(mmap)
fn hkdf_expand_1blk(b:int, prk_off:int, info_off:int, info_len:int, out_off:int, out_len:int) -> int =
  let b0 = copy_bytes(b, info_off, 15360, info_len) in
  let b1 = wr8(b0, 15360 + info_len, 1) in
  let b2 = hmac_sha256(b1, prk_off, 32, 15360, info_len + 1, 640) in
  copy_bytes(b2, 640, out_off, out_len);
effect(mmap)
fn hkdf_expand_label(b:int, secret_off:int, label_off:int, label_len:int, ctx_off:int, ctx_len:int, out_off:int, out_len:int) -> int =
  let b0 = wr16be(b, 704, out_len) in
  let b1 = wr8(b0, 706, 6 + label_len) in
  let b2 = wr8(wr8(wr8(wr8(wr8(wr8(b1, 707, 116), 708, 108), 709, 115), 710, 49), 711, 51), 712, 32) in
  let b3 = copy_bytes(b2, label_off, 713, label_len) in
  let p = 713 + label_len in
  let b4 = wr8(b3, p, ctx_len) in
  let b5 = ctx_len > 0 ? copy_bytes(b4, ctx_off, p + 1, ctx_len) : b4 in
  hkdf_expand_1blk(b5, secret_off, 704, 10 + label_len + ctx_len, out_off, out_len);
effect(mmap)
fn tls13_derive_hs_keys(b:int, ch_body_off:int, ch_body_len:int, sh_body_off:int, sh_body_len:int) -> int =
  let b0 = zero_bytes(b, 1344, 32) in
  let b1 = sha256_digest(b0, 1344, 0, 1088) in
  let b2 = copy_bytes(b1, ch_body_off, 14336, ch_body_len) in
  let b3 = copy_bytes(b2, sh_body_off, 14336 + ch_body_len, sh_body_len) in
  let b4 = sha256_digest(b3, 14336, ch_body_len + sh_body_len, 1120) in
  let b5 = hkdf_extract(b4, 1344, 32, 1344, 32, 1152) in
  let b6 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(b5, 1408, 100), 1409, 101), 1410, 114), 1411, 105), 1412, 118), 1413, 101), 1414, 100) in
  let b7 = hkdf_expand_label(b6, 1152, 1408, 7, 1088, 32, 1184, 32) in
  let b8 = hkdf_extract(b7, 1184, 32, 1056, 32, 1216) in
  let b9 = wr8(wr8(wr8(wr8(wr8(wr8(b8, 1408, 115), 1409, 32), 1410, 104), 1411, 115), 1412, 32), 1413, 116) in
  let b10 = wr8(wr8(wr8(wr8(wr8(wr8(b9, 1414, 114), 1415, 97), 1416, 102), 1417, 102), 1418, 105), 1419, 99) in
  let b11 = hkdf_expand_label(b10, 1216, 1408, 12, 1120, 32, 1248, 32) in
  let b12 = wr8(wr8(wr8(b11, 1408, 107), 1409, 101), 1410, 121) in
  let b13 = hkdf_expand_label(b12, 1248, 1408, 3, 1344, 0, 1280, 32) in
  let b14 = wr8(wr8(b13, 1408, 105), 1409, 118) in
  let b15 = hkdf_expand_label(b14, 1248, 1408, 2, 1344, 0, 1312, 12) in
  let b16 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b15, 1408, 102), 1409, 105), 1410, 110), 1411, 105), 1412, 115), 1413, 104), 1414, 101), 1415, 100) in
  let b17 = hkdf_expand_label(b16, 1248, 1408, 8, 1344, 0, 2128, 32) in
  let b18 = wr8(wr8(wr8(wr8(wr8(wr8(b17, 1408, 99), 1409, 32), 1410, 104), 1411, 115), 1412, 32), 1413, 116) in
  let b19 = wr8(wr8(wr8(wr8(wr8(wr8(b18, 1414, 114), 1415, 97), 1416, 102), 1417, 102), 1418, 105), 1419, 99) in
  let b20 = hkdf_expand_label(b19, 1216, 1408, 12, 1120, 32, 2048, 32) in
  let b21 = wr8(wr8(wr8(b20, 1408, 107), 1409, 101), 1410, 121) in
  let b22 = hkdf_expand_label(b21, 2048, 1408, 3, 1344, 0, 2080, 32) in
  let b23 = wr8(wr8(b22, 1408, 105), 1409, 118) in
  hkdf_expand_label(b23, 2048, 1408, 2, 1344, 0, 2112, 12);
fn aes_xtime(x:int) -> int =
  u32_xor(u32_and(u32_shl(x, 1), 4278124286), u32(u32_shr(u32_and(x, 2155905152), 7) * 27));
fn aes_basis_in(x:int) -> int =
  u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(
    u32_and(x, 16843009),
    u32_mul(u32_and(u32_shr(x, 1), 16843009), 43)),
    u32_mul(u32_and(u32_shr(x, 2), 16843009), 67)),
    u32_mul(u32_and(u32_shr(x, 3), 16843009), 73)),
    u32_mul(u32_and(u32_shr(x, 4), 16843009), 59)),
    u32_mul(u32_and(u32_shr(x, 5), 16843009), 214)),
    u32_mul(u32_and(u32_shr(x, 6), 16843009), 51)),
    u32_mul(u32_and(u32_shr(x, 7), 16843009), 225));
fn aes_basis_affine(x:int) -> int =
  u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(
    u32_mul(u32_and(x, 16843009), 31),
    u32_mul(u32_and(u32_shr(x, 1), 16843009), 178)),
    u32_mul(u32_and(u32_shr(x, 2), 16843009), 171)),
    u32_mul(u32_and(u32_shr(x, 3), 16843009), 54)),
    u32_mul(u32_and(u32_shr(x, 4), 16843009), 207)),
    u32_mul(u32_and(u32_shr(x, 5), 16843009), 165)),
    u32_mul(u32_and(u32_shr(x, 6), 16843009), 209)),
    u32_mul(u32_and(u32_shr(x, 7), 16843009), 228)),
    1667457891);
fn aes16_xtime(a:int) -> int =
  u32_xor(u32_and(u32_shl(a, 1), 235802126), u32_mul(u32_shr(u32_and(a, 134744072), 3), 3));
fn aes16_mask(x:int) -> int =
  u32_mul(u32_and(x, 16843009), 15);
fn aes16_mul(a:int, c:int) -> int =
  let a1 = aes16_xtime(a) in
  let a2 = aes16_xtime(a1) in
  let a3 = aes16_xtime(a2) in
  u32_xor(u32_xor(u32_xor(
    u32_and(a, aes16_mask(c)),
    u32_and(a1, aes16_mask(u32_shr(c, 1)))),
    u32_and(a2, aes16_mask(u32_shr(c, 2)))),
    u32_and(a3, aes16_mask(u32_shr(c, 3))));
fn aes16_square(a:int) -> int =
  u32_xor(u32_xor(u32_xor(
    u32_and(a, 16843009),
    u32_mul(u32_and(u32_shr(a, 1), 16843009), 4)),
    u32_mul(u32_and(u32_shr(a, 2), 16843009), 3)),
    u32_mul(u32_and(u32_shr(a, 3), 16843009), 12));
fn aes16_norm_square(a:int) -> int =
  u32_xor(u32_xor(u32_xor(
    u32_mul(u32_and(a, 16843009), 11),
    u32_mul(u32_and(u32_shr(a, 1), 16843009), 10)),
    u32_mul(u32_and(u32_shr(a, 2), 16843009), 14)),
    u32_mul(u32_and(u32_shr(a, 3), 16843009), 13));
fn aes16_inverse(a:int) -> int =
  let b0 = u32_and(a, 16843009) in
  let b1 = u32_and(u32_shr(a, 1), 16843009) in
  let b2 = u32_and(u32_shr(a, 2), 16843009) in
  let b3 = u32_and(u32_shr(a, 3), 16843009) in
  u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(
    b0,
    u32_mul(b1, 9)),
    u32_mul(u32_and(b0, b1), 6)),
    u32_mul(b2, 13)),
    u32_mul(u32_and(b0, b2), 7)),
    u32_mul(u32_and(b1, b2), 3)),
    u32_and(u32_and(b0, b1), b2)),
    u32_mul(b3, 15)),
    u32_mul(u32_and(b0, b3), 12)),
    u32_mul(u32_and(b1, b3), 10)),
    u32_mul(u32_and(u32_and(b0, b1), b3), 2)),
    u32_mul(u32_and(b2, b3), 8)),
    u32_mul(u32_and(u32_and(b0, b2), b3), 4)),
    u32_mul(u32_and(u32_and(b1, b2), b3), 9));
fn aes_subword(x:int) -> int =
  let basis = aes_basis_in(x) in
  let a = u32_and(basis, 252645135) in
  let c = u32_and(u32_shr(basis, 4), 252645135) in
  let norm = u32_xor(u32_xor(aes16_square(a), aes16_mul(a, c)), aes16_norm_square(c)) in
  let ni = aes16_inverse(norm) in
  aes_basis_affine(u32_or(aes16_mul(u32_xor(a, c), ni), u32_shl(aes16_mul(c, ni), 4)));
fn aes_rcon(i:int) -> int =
  i == 0 ? 16777216 : i == 1 ? 33554432 : i == 2 ? 67108864 : i == 3 ? 134217728 :
  i == 4 ? 268435456 : i == 5 ? 536870912 : 1073741824;
effect(mmap)
fn aes_expand_step(b:int, i:int) -> int =
  let at = 8 + 8 * i in
  let w0 = u32_xor(u32_xor(gw_get(b, at - 8), aes_subword(u32_rotl(gw_get(b, at - 1), 8))), aes_rcon(i)) in
  let w1 = u32_xor(w0, gw_get(b, at - 7)) in
  let w2 = u32_xor(w1, gw_get(b, at - 6)) in
  let w3 = u32_xor(w2, gw_get(b, at - 5)) in
  let w4 = u32_xor(aes_subword(w3), gw_get(b, at - 4)) in
  let w5 = u32_xor(w4, gw_get(b, at - 3)) in
  let w6 = u32_xor(w5, gw_get(b, at - 2)) in
  let w7 = u32_xor(w6, gw_get(b, at - 1)) in
  let t = gw_set(gw_set(gw_set(gw_set(b, at, w0), at + 1, w1), at + 2, w2), at + 3, w3) in
  i == 6 ? t : gw_set(gw_set(gw_set(gw_set(t, at + 4, w4), at + 5, w5), at + 6, w6), at + 7, w7);
effect(mmap)
fn aes256_expand(b:int) -> int =
  iterate(aes_expand_step, 7, b);
fn aes_mix(x:int) -> int =
  let r = u32_rotl(x, 8) in
  let total = u32_xor(u32_xor(u32_xor(x, r), u32_rotl(x, 16)), u32_rotl(x, 24)) in
  u32_xor(u32_xor(x, total), aes_xtime(u32_xor(x, r)));
effect(mmap)
fn aes_shift_col(b:int, i:int) -> int =
  u32_xor(u32_xor(u32_xor(
    u32_and(gw_get(b, 64 + i), 4278190080),
    u32_and(gw_get(b, 64 + u32_and(i + 1, 3)), 16711680)),
    u32_and(gw_get(b, 64 + u32_and(i + 2, 3)), 65280)),
    u32_and(gw_get(b, 64 + u32_and(i + 3, 3)), 255));
effect(mmap)
fn aes_sub_step(b:int, i:int) -> int =
  gw_set(b, 64 + i, aes_subword(gw_get(b, 60 + i)));
effect(mmap)
fn aes_round_step(b:int, i:int) -> int =
  let round = rd64(b, 88) in
  let x = aes_shift_col(b, i) in
  let m = round == 14 ? x : aes_mix(x) in
  gw_set(b, 60 + i, u32_xor(m, gw_get(b, 4 * round + i)));
effect(mmap)
fn aes_round(b:int, i:int) -> int =
  let b0 = iterate(aes_sub_step, 4, b) in
  iterate(aes_round_step, 4, wr64(b0, 88, i + 1));
effect(mmap)
fn aes_initial_step(b:int, i:int) -> int =
  gw_set(b, 60 + i, u32_xor(gw_get(b, 60 + i), gw_get(b, i)));
effect(mmap)
fn aes256_block(b:int) -> int =
  iterate(aes_round, 14, iterate(aes_initial_step, 4, b));
effect(mmap)
fn gcm_mul_step(b:int, i:int) -> int =
  let word = u32_shr(i, 5) in
  let bit = 31 - u32_and(i, 31) in
  let mask = u32(0 - u32_and(u32_shr(gw_get(b, 84 + word), bit), 1)) in
  let va = gw_get(b, 76) in
  let vb = gw_get(b, 77) in
  let vc = gw_get(b, 78) in
  let vd = gw_get(b, 79) in
  let z0 = u32_xor(gw_get(b, 80), u32_and(va, mask)) in
  let z1 = u32_xor(gw_get(b, 81), u32_and(vb, mask)) in
  let z2 = u32_xor(gw_get(b, 82), u32_and(vc, mask)) in
  let z3 = u32_xor(gw_get(b, 83), u32_and(vd, mask)) in
  let red = u32_and(u32(0 - u32_and(vd, 1)), 3774873600) in
  let b0 = gw_set(b, 76, u32_xor(u32_shr(va, 1), red)) in
  let b1 = gw_set(b0, 77, u32_or(u32_shr(vb, 1), u32_shl(va, 31))) in
  let b2 = gw_set(b1, 78, u32_or(u32_shr(vc, 1), u32_shl(vb, 31))) in
  let b3 = gw_set(b2, 79, u32_or(u32_shr(vd, 1), u32_shl(vc, 31))) in
  let b4 = gw_set(b3, 80, z0) in
  let b5 = gw_set(b4, 81, z1) in
  let b6 = gw_set(b5, 82, z2) in
  gw_set(b6, 83, z3);
effect(mmap)
fn gcm_begin_mul(b:int, i:int) -> int =
  let b0 = gw_set(b, 76 + i, gw_get(b, 68 + i)) in
  let b1 = gw_set(b0, 80 + i, 0) in
  gw_set(b1, 84 + i, u32_xor(gw_get(b1, 84 + i), gw_get(b1, 72 + i)));
effect(mmap)
fn gcm_copy_z_to_y(b:int, i:int) -> int =
  gw_set(b, 72 + i, gw_get(b, 80 + i));
effect(mmap)
fn gcm_hash_block(b:int) -> int =
  iterate(gcm_copy_z_to_y, 4, iterate(gcm_mul_step, 128, iterate(gcm_begin_mul, 4, b)));
effect(mmap)
fn gcm_init_from_key_nonce(b:int, key_off:int, nonce_off:int) -> int =
  let b0 = copy_bytes(b, key_off, 1536, 32) in
  let b1 = aes256_expand(b0) in
  let b2 = zero_bytes(b1, 1536 + 60 * 4, 16) in
  let b3 = aes256_block(b2) in
  let b4 = copy_bytes(b3, 1536 + 60 * 4, 1536 + 68 * 4, 16) in
  let b5 = zero_bytes(b4, 1536 + 72 * 4, 16) in
  let b6 = copy_bytes(b5, nonce_off, 1536 + 88 * 4, 12) in
  let b7 = gw_set(b6, 91, 1) in
  let b8 = copy_bytes(b7, 1536 + 88 * 4, 1536 + 60 * 4, 16) in
  let b9 = aes256_block(b8) in
  copy_bytes(b9, 1536 + 60 * 4, 1536 + 92 * 4, 16);
effect(mmap)
fn gcm_ghash_padded(b:int, off:int, len:int) -> int =
  let b0 = zero_bytes(b, 1536 + 84 * 4, 16) in
  let b1 = len > 0 ? copy_bytes(b0, off, 1536 + 84 * 4, len) : b0 in
  gcm_hash_block(b1);
effect(mmap)
fn gcm_ct_hash_step(b:int, blk:int) -> int =
  let ct_off = rd64(b, 96) in
  let ct_len = rd64(b, 104) in
  let pos = blk * 16 in
  let rem = ct_len - pos in
  let take = rem >= 16 ? 16 : rem in
  gcm_ghash_padded(b, ct_off + pos, take);
effect(mmap)
fn gcm_ctr_dec_step(b:int, blk:int) -> int =
  let ct_off = rd64(b, 96) in
  let ct_len = rd64(b, 104) in
  let pt_off = rd64(b, 72) in
  let pos = blk * 16 in
  let rem = ct_len - pos in
  let take = rem >= 16 ? 16 : rem in
  let b0 = copy_bytes(b, 1536 + 88 * 4, 1536 + 60 * 4, 12) in
  let b1 = gw_set(b0, 63, 2 + blk) in
  let b2 = aes256_block(b1) in
  let b3 = wr64(wr64(b2, 120, pos), 88, take) in
  let ks = 1536 + 60 * 4 in
  let i = 0 in
  let z0  = i + 0  < take ? wr8(b3, pt_off + pos + 0,  rd8(b3, ct_off + pos + 0)  ^ rd8(b3, ks + 0))  : b3 in
  let z1  = i + 1  < take ? wr8(z0, pt_off + pos + 1,  rd8(z0, ct_off + pos + 1)  ^ rd8(z0, ks + 1))  : z0 in
  let z2  = i + 2  < take ? wr8(z1, pt_off + pos + 2,  rd8(z1, ct_off + pos + 2)  ^ rd8(z1, ks + 2))  : z1 in
  let z3  = i + 3  < take ? wr8(z2, pt_off + pos + 3,  rd8(z2, ct_off + pos + 3)  ^ rd8(z2, ks + 3))  : z2 in
  let z4  = i + 4  < take ? wr8(z3, pt_off + pos + 4,  rd8(z3, ct_off + pos + 4)  ^ rd8(z3, ks + 4))  : z3 in
  let z5  = i + 5  < take ? wr8(z4, pt_off + pos + 5,  rd8(z4, ct_off + pos + 5)  ^ rd8(z4, ks + 5))  : z4 in
  let z6  = i + 6  < take ? wr8(z5, pt_off + pos + 6,  rd8(z5, ct_off + pos + 6)  ^ rd8(z5, ks + 6))  : z5 in
  let z7  = i + 7  < take ? wr8(z6, pt_off + pos + 7,  rd8(z6, ct_off + pos + 7)  ^ rd8(z6, ks + 7))  : z6 in
  let z8  = i + 8  < take ? wr8(z7, pt_off + pos + 8,  rd8(z7, ct_off + pos + 8)  ^ rd8(z7, ks + 8))  : z7 in
  let z9  = i + 9  < take ? wr8(z8, pt_off + pos + 9,  rd8(z8, ct_off + pos + 9)  ^ rd8(z8, ks + 9))  : z8 in
  let z10 = i + 10 < take ? wr8(z9, pt_off + pos + 10, rd8(z9, ct_off + pos + 10) ^ rd8(z9, ks + 10)) : z9 in
  let z11 = i + 11 < take ? wr8(z10, pt_off + pos + 11, rd8(z10, ct_off + pos + 11) ^ rd8(z10, ks + 11)) : z10 in
  let z12 = i + 12 < take ? wr8(z11, pt_off + pos + 12, rd8(z11, ct_off + pos + 12) ^ rd8(z11, ks + 12)) : z11 in
  let z13 = i + 13 < take ? wr8(z12, pt_off + pos + 13, rd8(z12, ct_off + pos + 13) ^ rd8(z12, ks + 13)) : z12 in
  let z14 = i + 14 < take ? wr8(z13, pt_off + pos + 14, rd8(z13, ct_off + pos + 14) ^ rd8(z13, ks + 14)) : z13 in
  i + 15 < take ? wr8(z14, pt_off + pos + 15, rd8(z14, ct_off + pos + 15) ^ rd8(z14, ks + 15)) : z14;
effect(mmap)
fn gcm_tag_xor_step(b:int, i:int) -> int =
  let y = gw_get(b, 72 + i) in
  let e = gw_get(b, 92 + i) in
  wr32be(b, 1920 + i * 4, u32_xor(y, e));
effect(mmap)
fn aes256_gcm_open(b:int, key_off:int, nonce_off:int, aad_off:int, ct_off:int, ct_len:int, pt_off:int) -> int =
  let b0 = gcm_init_from_key_nonce(b, key_off, nonce_off) in
  let b1 = gcm_ghash_padded(b0, aad_off, 5) in
  let nblk = (ct_len + 15) >> 4 in
  let b2 = nblk == 0 ? b1 : iterate(gcm_ct_hash_step, nblk, wr64(wr64(b1, 96, ct_off), 104, ct_len)) in
  let b3 = zero_bytes(b2, 1536 + 84 * 4, 16) in
  let b4 = gw_set(b3, 85, 40) in
  let b5 = gw_set(b4, 87, ct_len * 8) in
  let b6 = gcm_hash_block(b5) in
  let b7 = iterate(gcm_tag_xor_step, 4, b6) in
  let ok = ct_eq(b7, 1920, ct_off + ct_len, 16) in
  ok != 1 ? 0 : (
    let b8 = nblk == 0 ? b7 : iterate(gcm_ctr_dec_step, nblk, wr64(wr64(wr64(b7, 96, ct_off), 104, ct_len), 72, pt_off)) in
    1 + b8 * 0
  );
effect(mmap)
fn aes256_gcm_seal(b:int, key_off:int, nonce_off:int, pt_off:int, pt_len:int, out_rec_off:int) -> int =
  let b0 = wr8(wr8(wr8(wr16be(b, out_rec_off + 3, pt_len + 16), out_rec_off, 23), out_rec_off + 1, 3), out_rec_off + 2, 3) in
  let b1 = gcm_init_from_key_nonce(b0, key_off, nonce_off) in
  let nblk = (pt_len + 15) >> 4 in
  let b2 = nblk == 0 ? b1 : iterate(gcm_ctr_dec_step, nblk, wr64(wr64(wr64(b1, 96, pt_off), 104, pt_len), 72, out_rec_off + 5)) in
  let b3 = gcm_ghash_padded(b2, out_rec_off, 5) in
  let b4 = nblk == 0 ? b3 : iterate(gcm_ct_hash_step, nblk, wr64(wr64(b3, 96, out_rec_off + 5), 104, pt_len)) in
  let b5 = zero_bytes(b4, 1536 + 84 * 4, 16) in
  let b6 = gw_set(gw_set(b5, 85, 40), 87, pt_len * 8) in
  let b7 = iterate(gcm_tag_xor_step, 4, gcm_hash_block(b6)) in
  copy_bytes(b7, 1920, out_rec_off + 5 + pt_len, 16);
effect(mmap)
fn make_tls13_nonce_step(b:int, i:int) -> int =
  let seq = rd64(b, 80) in
  let iv_off = rd64(b, 2296) in
  let sb = i < 4 ? 0 : ((seq >> ((11 - i) * 8)) & 255) in
  wr8(b, 1328 + i, rd8(b, iv_off + i) ^ sb);
effect(mmap)
fn make_tls13_nonce_from(b:int, iv_off:int, seq:int) -> int =
  iterate(make_tls13_nonce_step, 12, wr64(wr64(b, 2296, iv_off), 80, seq));
effect(mmap)
fn make_tls13_nonce(b:int, seq:int) -> int =
  make_tls13_nonce_from(b, 1312, seq);
effect(mmap)
fn gsvt_z32_step(b:int, i:int) -> int =
  let x = rd8(b, rd64(b, 96) + i) in
  let exp_p = i == 0 ? 237 : (i == 31 ? 127 : 255) in
  wr64(wr64(b, 104, rd64(b, 104) | x), 112, rd64(b, 112) | (x ^ exp_p));
effect(mmap)
fn gsvt_is_zero32(b:int, off:int) -> int =
  let b0 = iterate(gsvt_z32_step, 32, wr64(wr64(wr64(b, 96, off), 104, 0), 112, 0)) in
  (rd64(b0, 104) == 0 || rd64(b0, 112) == 0) ? 1 : 0;
fn gsvt_profile_stride(prof:int) -> int =
  prof == 0 ? 16 : (prof == 1 ? 32 : (prof == 2 ? 64 : (prof == 3 ? 48 : 0)));
fn gsvt_profile_valid(prof:int) -> int =
  (prof >= 0 && prof <= 3) ? 1 : 0;
fn gsvt_padded_len(payload_len:int, prof:int) -> int =
  let stride = gsvt_profile_stride(prof) in
  let min_len = payload_len + 2 in
  let rem = min_len % stride in
  rem == 0 ? min_len : (min_len + stride - rem);
effect(mmap)
fn gsvt_wr32le(b:int, o:int, v:int) -> int =
  wr8(wr8(wr8(wr8(b, o, v & 255), o + 1, (v >> 8) & 255), o + 2, (v >> 16) & 255), o + 3, (v >> 24) & 255);
effect(mmap)
fn gsvt_rd64be(b:int, o:int) -> int =
  (rd8(b, o) << 56) | (rd8(b, o + 1) << 48) | (rd8(b, o + 2) << 40) | (rd8(b, o + 3) << 32) |
  (rd8(b, o + 4) << 24) | (rd8(b, o + 5) << 16) | (rd8(b, o + 6) << 8) | rd8(b, o + 7);
effect(mmap)
fn gsvt_wr64be(b:int, o:int, v:int) -> int =
  let b0 = wr8(wr8(wr8(wr8(b, o, (v >> 56) & 255), o + 1, (v >> 48) & 255), o + 2, (v >> 40) & 255), o + 3, (v >> 32) & 255) in
  wr8(wr8(wr8(wr8(b0, o + 4, (v >> 24) & 255), o + 5, (v >> 16) & 255), o + 6, (v >> 8) & 255), o + 7, v & 255);
effect(mmap)
fn gsvt_init_keys_step(b:int, i:int) -> int =
  let sp = (i * 13 + 71) & 255 in
  let cp = (i * 29 + 113) & 255 in
  let pk = (i * 43 + 19) & 255 in
  let pb = (i * 61 + 7) & 255 in
  wr8(wr8(wr8(wr8(b, 20640 + i, sp), 20864 + i, cp), 20704 + i, pk), 21248 + i, pb);
effect(mmap)
fn gsvt_init_crypto(b:int) -> int =
  let b0 = zero_bytes(b, 1344, 32) in
  let b1 = iterate(gsvt_init_keys_step, 32, b0) in
  let b2 = wr8(wr8(wr8(b1, 20640, rd8(b1, 20640) & 248), 20671, (rd8(b1, 20671) & 127) | 64), 20864, rd8(b1, 20864) & 248) in
  let b3 = wr8(b2, 20895, (rd8(b2, 20895) & 127) | 64) in
  let b4 = wr8(wr8(b3, 21248, rd8(b3, 21248) & 248), 21279, (rd8(b3, 21279) & 127) | 64) in
  let b5 = x25519_base(b4, 20672, 20640) in
  let b6 = x25519_base(b5, 20896, 20864) in
  x25519_base(b6, 21280, 21248);
effect(mmap)
fn gsvt_init_crypto_srv(b:int) -> int =
  let b0 = zero_bytes(b, 1344, 32) in
  let b1 = iterate(gsvt_init_keys_step, 32, b0) in
  let b2 = wr8(wr8(b1, 20640, rd8(b1, 20640) & 248), 20671, (rd8(b1, 20671) & 127) | 64) in
  x25519_base(b2, 20672, 20640);
effect(mmap)
fn gsvt_init_crypto_cli(b:int) -> int =
  let b0 = zero_bytes(b, 1344, 32) in
  let b1 = iterate(gsvt_init_keys_step, 32, b0) in
  let b2 = wr8(wr8(b1, 20864, rd8(b1, 20864) & 248), 20895, (rd8(b1, 20895) & 127) | 64) in
  x25519_base(b2, 20896, 20864);
effect(mmap)
fn gsvt_build_decoy(b:int) -> int =
  let o = 28672 in
  let b0 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b, o+0, 72), o+1, 84), o+2, 84), o+3, 80), o+4, 47), o+5, 49), o+6, 46), o+7, 49) in
  let b1 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b0, o+8, 32), o+9, 50), o+10, 48), o+11, 48), o+12, 32), o+13, 79), o+14, 75), o+15, 13) in
  let b2 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b1, o+16, 10), o+17, 83), o+18, 101), o+19, 114), o+20, 118), o+21, 101), o+22, 114), o+23, 58) in
  let b3 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b2, o+24, 32), o+25, 110), o+26, 103), o+27, 105), o+28, 110), o+29, 120), o+30, 13), o+31, 10) in
  let b4 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b3, o+32, 67), o+33, 111), o+34, 110), o+35, 116), o+36, 101), o+37, 110), o+38, 116), o+39, 45) in
  let b5 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b4, o+40, 84), o+41, 121), o+42, 112), o+43, 101), o+44, 58), o+45, 32), o+46, 116), o+47, 101) in
  let b6 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b5, o+48, 120), o+49, 116), o+50, 47), o+51, 112), o+52, 108), o+53, 97), o+54, 105), o+55, 110) in
  let b7 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b6, o+56, 13), o+57, 10), o+58, 67), o+59, 111), o+60, 110), o+61, 116), o+62, 101), o+63, 110) in
  let b8 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b7, o+64, 116), o+65, 45), o+66, 76), o+67, 101), o+68, 110), o+69, 103), o+70, 116), o+71, 104) in
  let b9 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b8, o+72, 58), o+73, 32), o+74, 49), o+75, 50), o+76, 13), o+77, 10), o+78, 67), o+79, 111) in
  let b10 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b9, o+80, 110), o+81, 110), o+82, 101), o+83, 99), o+84, 116), o+85, 105), o+86, 111), o+87, 110) in
  let b11 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b10, o+88, 58), o+89, 32), o+90, 99), o+91, 108), o+92, 111), o+93, 115), o+94, 101), o+95, 13) in
  let b12 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b11, o+96, 10), o+97, 13), o+98, 10), o+99, 83), o+100, 101), o+101, 114), o+102, 118), o+103, 105) in
  wr8(wr8(wr8(wr8(wr8(wr8(wr8(b12, o+104, 99), o+105, 101), o+106, 32), o+107, 79), o+108, 75), o+109, 33), o+110, 10);
effect(mmap)
fn gsvt_set_label8(b:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b, 20960, c0), 20961, c1), 20962, c2), 20963, c3), 20964, c4), 20965, c5), 20966, c6), 20967, c7);
effect(mmap)
fn gsvt_derive_keys(b:int, ss_off:int, tr_off:int, tr_len:int) -> int =
  let b0 = sha256_digest(b, tr_off, tr_len, 1120) in
  let b1 = hkdf_extract(b0, 20704, 32, ss_off, 32, 21120) in
  let b2 = gsvt_set_label8(b1, 103, 115, 118, 116, 95, 99, 50, 115) in
  let b3 = hkdf_expand_label(b2, 21120, 20960, 8, 1120, 32, 20736, 32) in
  let b4 = gsvt_set_label8(b3, 103, 115, 118, 116, 95, 99, 105, 118) in
  let b5 = hkdf_expand_label(b4, 21120, 20960, 8, 1120, 32, 20768, 12) in
  let b6 = gsvt_set_label8(b5, 103, 115, 118, 116, 95, 115, 50, 99) in
  let b7 = hkdf_expand_label(b6, 21120, 20960, 8, 1120, 32, 20800, 32) in
  let b8 = gsvt_set_label8(b7, 103, 115, 118, 116, 95, 115, 105, 118) in
  hkdf_expand_label(b8, 21120, 20960, 8, 1120, 32, 20832, 12);
effect(mmap)
fn gsvt_build_client_hello(b:int, out_off:int, prof:int, pub_off:int) -> int =
  let b0 = wr8(wr8(wr8(wr8(wr8(wr8(b, out_off, 71), out_off+1, 83), out_off+2, 86), out_off+3, 84), out_off+4, 1), out_off+5, prof) in
  let b1 = copy_bytes(b0, pub_off, out_off + 6, 32) in
  let b2 = hmac_sha256(b1, 20704, 32, out_off, 38, 20928) in
  copy_bytes(b2, 20928, out_off + 38, 16);
effect(mmap)
fn gsvt_verify_client_hello(b:int, ch_off:int, n:int) -> int =
  n != 54 ? 0 : (
    (rd8(b, ch_off) != 71 || rd8(b, ch_off+1) != 83 || rd8(b, ch_off+2) != 86 || rd8(b, ch_off+3) != 84 || rd8(b, ch_off+4) != 1) ? 0 : (
      gsvt_profile_valid(rd8(b, ch_off+5)) != 1 ? 0 : (
        let b0 = hmac_sha256(b, 20704, 32, ch_off, 38, 20928) in
        ct_eq(b0, 20928, ch_off + 38, 16)
      )
    )
  );
effect(mmap)
fn gsvt_build_server_hello(b:int, out_off:int, ch_off:int, prof:int, srv_pub_off:int) -> int =
  let b0 = copy_bytes(b, ch_off, 20992, 38) in
  let b1 = copy_bytes(b0, srv_pub_off, 21030, 32) in
  let b2 = hmac_sha256(b1, 20704, 32, 20992, 70, 20928) in
  let b3 = wr8(wr8(wr8(wr8(wr8(wr8(b2, out_off, 71), out_off+1, 83), out_off+2, 86), out_off+3, 83), out_off+4, 1), out_off+5, prof) in
  let b4 = copy_bytes(b3, srv_pub_off, out_off + 6, 32) in
  copy_bytes(b4, 20928, out_off + 38, 16);
effect(mmap)
fn gsvt_verify_server_hello(b:int, sh_off:int, n:int, ch_off:int, exp_prof:int) -> int =
  n != 54 ? 0 : (
    (rd8(b, sh_off) != 71 || rd8(b, sh_off+1) != 83 || rd8(b, sh_off+2) != 86 || rd8(b, sh_off+3) != 83 || rd8(b, sh_off+4) != 1 || rd8(b, sh_off+5) != exp_prof) ? 0 : (
      let b0 = copy_bytes(b, ch_off, 20992, 38) in
      let b1 = copy_bytes(b0, sh_off + 6, 21030, 32) in
      let b2 = hmac_sha256(b1, 20704, 32, 20992, 70, 20928) in
      ct_eq(b2, 20928, sh_off + 38, 16)
    )
  );
effect(mmap)
fn gsvt_pack_inner_pt(b:int, pay_off:int, pl:int, prof:int) -> int =
  let tot = gsvt_padded_len(pl, prof) in
  let pad = tot - pl - 2 in
  let b0 = zero_bytes(b, 24576, tot) in
  let b1 = copy_bytes(b0, pay_off, 24576, pl) in
  let b2 = wr8(b1, 24576 + tot - 2, pad) in
  let b3 = wr8(b2, 24576 + tot - 1, 23) in
  tot + b3 * 0;
effect(mmap)
fn gsvt_check_zero_step(b:int, i:int) -> int =
  let off = rd64(b, 96) in
  let acc = rd64(b, 104) in
  wr64(b, 104, acc | rd8(b, off + i));
effect(mmap)
fn gsvt_unpack_inner_pt(b:int, dec_off:int, tot:int, out_off:int) -> int =
  tot < 2 ? (0 - 1) : (
    rd8(b, dec_off + tot - 1) != 23 ? (0 - 1) : (
      let pad = rd8(b, dec_off + tot - 2) in
      pad > tot - 2 ? (0 - 1) : (
        let pl = tot - 2 - pad in
        let b0 = pad == 0 ? b : iterate(gsvt_check_zero_step, pad, wr64(wr64(b, 96, dec_off + pl), 104, 0)) in
        (pad > 0 && rd64(b0, 104) != 0) ? (0 - 1) : (
          let b1 = copy_bytes(b0, dec_off, out_off, pl) in
          pl + b1 * 0
        )
      )
    )
  );
effect(mmap)
fn gsvt_seal_record(b:int, key_off:int, iv_off:int, seq:int, pay_off:int, pl:int, prof:int, out_off:int) -> int =
  let tot = gsvt_pack_inner_pt(b, pay_off, pl, prof) in
  let b0 = gsvt_wr64be(b, out_off, seq) in
  let b1 = make_tls13_nonce_from(b0, iv_off, seq) in
  let b2 = aes256_gcm_seal(b1, key_off, 1328, 24576, tot, out_off + 8) in
  (29 + tot) + b2 * 0;
effect(mmap)
fn gsvt_open_record(b:int, key_off:int, iv_off:int, expected_seq:int, rec_off:int, wire_len:int, out_off:int) -> int =
  wire_len < 31 ? (0 - 9) : (
    let seq = gsvt_rd64be(b, rec_off) in
    seq != expected_seq ? (0 - 12) : (
      let tls_off = rec_off + 8 in
      (rd8(b, tls_off) != 23 || rd8(b, tls_off + 1) != 3 || rd8(b, tls_off + 2) != 3) ? (0 - 9) : (
        let rlen = rd16be(b, tls_off + 3) in
        (rlen < 18 || rlen + 13 != wire_len) ? (0 - 9) : (
          let ct_len = rlen - 16 in
          let b0 = make_tls13_nonce_from(b, iv_off, seq) in
          let ok = aes256_gcm_open(b0, key_off, 1328, tls_off, tls_off + 5, ct_len, 26624) in
          ok != 1 ? (0 - 11) : (
            let pl = gsvt_unpack_inner_pt(b0, 26624, ct_len, out_off) in
            pl < 0 ? (0 - 12) : pl
          )
        )
      )
    )
  );
effect(mmap)
fn gsvt_set_payload(b:int, o:int) -> int =
  let b0 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b, o+0, 71), o+1, 83), o+2, 86), o+3, 84), o+4, 45), o+5, 76), o+6, 79), o+7, 79) in
  wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b0, o+8, 80), o+9, 66), o+10, 65), o+11, 67), o+12, 75), o+13, 45), o+14, 79), o+15, 75);
effect(mmap)
fn gsvt_print_tag(b:int, ok:int) -> int =
  let o = 29696 in
  let b0 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b, o+0, 71), o+1, 83), o+2, 86), o+3, 84), o+4, 95), o+5, 79), o+6, 75), o+7, 61) in
  let b1 = wr8(wr8(b0, o+8, ok == 1 ? 49 : 48), o+9, 10) in
  b1;
effect(mmap, write)
fn gsvt_emit_pass_str(b:int) -> int =
  let b0 = gsvt_print_tag(b, 1) in
  sys_write(1, b0 + 29696, 10);
effect(mmap, write)
fn gsvt_selftest_profile(b:int, prof:int) -> int =
  let b0 = gsvt_set_payload(b, 30720) in
  let wlen = gsvt_seal_record(b0, 20736, 20768, 0, 30720, 16, prof, 22528) in
  let exp_tot = gsvt_padded_len(16, prof) in
  wlen != 29 + exp_tot ? 0 : (
    let pl = gsvt_open_record(b0, 20736, 20768, 0, 22528, wlen, 32768) in
    (pl != 16 || ct_eq(b0, 30720, 32768, 16) != 1) ? 0 : (
      let rpl = gsvt_open_record(b0, 20736, 20768, 1, 22528, wlen, 32768) in
      rpl != (0 - 12) ? 0 : (
        let b1 = wr8(b0, 22528 + 13, rd8(b0, 22528 + 13) ^ 1) in
        let tct = gsvt_open_record(b1, 20736, 20768, 0, 22528, wlen, 32768) in
        let b2 = wr8(b1, 22528 + 13, rd8(b1, 22528 + 13) ^ 1) in
        tct != (0 - 11) ? 0 : (
          let b3 = wr8(b2, 22528 + wlen - 1, rd8(b2, 22528 + wlen - 1) ^ 1) in
          let ttg = gsvt_open_record(b3, 20736, 20768, 0, 22528, wlen, 32768) in
          ttg == (0 - 11) ? 1 : 0
        )
      )
    )
  );
effect(mmap, write)
fn gsvt_run_selftest(b:int) -> int =
  let b0 = gsvt_init_crypto(b) in
  let b1 = x25519_scalarmult(b0, 21184, 20640, 20896) in
  let b2 = x25519_scalarmult(b1, 21216, 20864, 20672) in
  (gsvt_is_zero32(b2, 21184) == 1 || ct_eq(b2, 21184, 21216, 32) != 1) ? 13 : (
    let b3z = zero_bytes(b2, 21312, 32) in
    let b3 = x25519_scalarmult(b3z, 21152, 20640, 21312) in
    gsvt_is_zero32(b3, 21152) != 1 ? 10 : (
      let b4 = gsvt_build_client_hello(b3, 34816, 2, 20896) in
      gsvt_verify_client_hello(b4, 34816, 54) != 1 ? 8 : (
        let b5 = gsvt_build_server_hello(b4, 34880, 34816, 2, 20672) in
        gsvt_verify_server_hello(b5, 34880, 54, 34816, 2) != 1 ? 8 : (
          let b6 = wr8(b5, 34816 + 50, rd8(b5, 34816 + 50) ^ 128) in
          let bad_ch = gsvt_verify_client_hello(b6, 34816, 54) in
          let b7 = wr8(b6, 34816 + 50, rd8(b6, 34816 + 50) ^ 128) in
          bad_ch != 0 ? 8 : (
            let b8 = copy_bytes(b7, 34816, 20992, 54) in
            let b9 = copy_bytes(b8, 34880, 21046, 42) in
            let b10 = gsvt_derive_keys(b9, 21184, 20992, 96) in
            ct_eq(b10, 20736, 20800, 32) == 1 ? 13 : (
              (gsvt_selftest_profile(b10, 0) != 1 ||
               gsvt_selftest_profile(b10, 1) != 1 ||
               gsvt_selftest_profile(b10, 2) != 1 ||
               gsvt_selftest_profile(b10, 3) != 1) ? 11 : (
                let w = gsvt_emit_pass_str(b10) in
                w == 10 ? 0 : 13
              )
            )
          )
        )
      )
    )
  );
// ---- Net TCP Active-Probe Verification Client ----
effect(net_tcp, read, write, close, mmap)
fn gsvt_run_probe(b:int, port:int) -> int =
  let b0 = gsvt_build_decoy(b) in
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? 6 : (
    let b1 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b0, 20480, 2), 20481, 0), 20482, (port >> 8) & 255), 20483, port & 255), 20484, 127), 20485, 0), 20486, 0), 20487, 1) in
    let b2 = wr64(b1, 20488, 0) in
    let cr = sys_connect(fd, b2 + 20480, 16) in
    cr < 0 ? (let _c = sys_close(fd) in 6) : (
      let o = 21504 in
      let b3 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b2, o, 71), o+1, 69), o+2, 84), o+3, 32), o+4, 47), o+5, 32), o+6, 72), o+7, 84) in
      let b4 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b3, o+8, 84), o+9, 80), o+10, 47), o+11, 49), o+12, 46), o+13, 49), o+14, 13), o+15, 10) in
      let b5 = wr8(wr8(b4, o+16, 13), o+17, 10) in
      let sw = sys_write(fd, b5 + o, 18) in
      sw != 18 ? (let _c = sys_close(fd) in 7) : (
        let rn = sys_read(fd, b5 + 26624, 256) in
        let _c = sys_close(fd) in
        (rn < 111 || ct_eq(b5, 26624, 28672, 111) != 1) ? 8 : (
          let w = gsvt_emit_pass_str(b5) in
          w == 10 ? 0 : 8
        )
      )
    )
  );

// ---- Net TCP Encrypted Tunnel Client ----
effect(net_tcp, read, write, close, mmap)
fn gsvt_run_client(b:int, port:int, prof:int) -> int =
  let b0 = gsvt_init_crypto_cli(b) in
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? 6 : (
    let b1 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b0, 20480, 2), 20481, 0), 20482, (port >> 8) & 255), 20483, port & 255), 20484, 127), 20485, 0), 20486, 0), 20487, 1) in
    let b2 = wr64(b1, 20488, 0) in
    let cr = sys_connect(fd, b2 + 20480, 16) in
    cr < 0 ? (let _c = sys_close(fd) in 6) : (
      let b3 = gsvt_build_client_hello(b2, 34816, prof, 20896) in
      let sw1 = sys_write(fd, b3 + 34816, 54) in
      sw1 != 54 ? (let _c = sys_close(fd) in 7) : (
        let shn = sys_read(fd, b3 + 34880, 54) in
        gsvt_verify_server_hello(b3, 34880, shn, 34816, prof) != 1 ? (let _c = sys_close(fd) in 8) : (
          let b4 = x25519_scalarmult(b3, 21184, 20864, 34880 + 6) in
          gsvt_is_zero32(b4, 21184) == 1 ? (let _c = sys_close(fd) in 10) : (
            let b5 = copy_bytes(b4, 34816, 20992, 54) in
            let b6 = copy_bytes(b5, 34880, 21046, 42) in
            let b7 = gsvt_derive_keys(b6, 21184, 20992, 96) in
            let b8 = gsvt_set_payload(b7, 30720) in
            let wlen = gsvt_seal_record(b8, 20736, 20768, 0, 30720, 16, prof, 22528) in
            let sw2 = sys_write(fd, b8 + 22528, wlen) in
            sw2 != wlen ? (let _c = sys_close(fd) in 7) : (
              let rn = sys_read(fd, b8 + 21504, 1024) in
              let _c = sys_close(fd) in
              let pl = gsvt_open_record(b8, 20800, 20832, 0, 21504, rn, 32768) in
              pl < 0 ? (0 - pl) : (
                (pl != 16 || ct_eq(b8, 30720, 32768, 16) != 1) ? 12 : (
                  let w = gsvt_emit_pass_str(b8) in
                  w == 10 ? 0 : 12
                )
              )
            )
          )
        )
      )
    )
  );


// ---- Keep-Alive Multi-Record Data-Plane Helpers (512 KiB arena) ----
// High non-overlapping slots:
//   65536..147455: KA_PACK_OFF (80 KiB)
//  147456..229375: KA_SEAL_OFF (80 KiB)
//  229376..311295: KA_RX_OFF   (80 KiB)
//  311296..393215: KA_DEC_OFF  (80 KiB)
//  393216..475135: KA_PAY_OFF  (80 KiB)
//  475136..475263: KA/IO state scratch

effect(read, mmap)
fn gsvt_read_exact_step(b:int, _i:int) -> int =
  let rem = rd64(b, 475152) in
  let err = rd64(b, 475160) in
  (rem <= 0 || err != 0) ? b : (
    let fd = rd64(b, 475136) in
    let ptr = rd64(b, 475144) in
    let n = sys_read(fd, b + ptr, rem) in
    n <= 0 ? wr64(b, 475160, 1) :
      wr64(wr64(b, 475144, ptr + n), 475152, rem - n)
  );

effect(read, mmap)
fn gsvt_read_exact(b:int, fd:int, off:int, total:int) -> int =
  total <= 0 ? 0 : (
    let b0 = wr64(wr64(wr64(wr64(b, 475136, fd), 475144, off), 475152, total), 475160, 0) in
    let b1 = iterate(gsvt_read_exact_step, 256, b0) in
    (rd64(b1, 475160) == 0 && rd64(b1, 475152) == 0) ? total : (0 - 1)
  );

effect(write, mmap)
fn gsvt_write_all_step(b:int, _i:int) -> int =
  let rem = rd64(b, 475152) in
  let err = rd64(b, 475160) in
  (rem <= 0 || err != 0) ? b : (
    let fd = rd64(b, 475136) in
    let ptr = rd64(b, 475144) in
    let n = sys_write(fd, b + ptr, rem) in
    n <= 0 ? wr64(b, 475160, 1) :
      wr64(wr64(b, 475144, ptr + n), 475152, rem - n)
  );

effect(write, mmap)
fn gsvt_write_all(b:int, fd:int, off:int, total:int) -> int =
  total <= 0 ? 0 : (
    let b0 = wr64(wr64(wr64(wr64(b, 475136, fd), 475144, off), 475152, total), 475160, 0) in
    let b1 = iterate(gsvt_write_all_step, 256, b0) in
    (rd64(b1, 475160) == 0 && rd64(b1, 475152) == 0) ? total : (0 - 1)
  );

effect(mmap)
fn gsvt_ka_seal_record(b:int, key_off:int, iv_off:int, seq:int, pay_off:int, pl:int, out_off:int) -> int =
  let tot = pl + 2 in
  let b0 = copy_bytes(b, pay_off, 65536, pl) in
  let b1 = wr8(wr8(b0, 65536 + pl, 0), 65536 + pl + 1, 23) in
  let b2 = gsvt_wr64be(b1, out_off, seq) in
  let b3 = make_tls13_nonce_from(b2, iv_off, seq) in
  let b4 = aes256_gcm_seal(b3, key_off, 1328, 65536, tot, out_off + 8) in
  (29 + tot) + b4 * 0;

effect(mmap)
fn gsvt_ka_open_record(b:int, key_off:int, iv_off:int, expected_seq:int, rec_off:int, wire_len:int, out_off:int) -> int =
  wire_len < 31 ? (0 - 9) : (
    let seq = gsvt_rd64be(b, rec_off) in
    seq != expected_seq ? (0 - 12) : (
      let tls_off = rec_off + 8 in
      (rd8(b, tls_off) != 23 || rd8(b, tls_off + 1) != 3 || rd8(b, tls_off + 2) != 3) ? (0 - 9) : (
        let rlen = rd16be(b, tls_off + 3) in
        (rlen < 18 || rlen + 13 != wire_len) ? (0 - 9) : (
          let ct_len = rlen - 16 in
          let b0 = make_tls13_nonce_from(b, iv_off, seq) in
          let ok = aes256_gcm_open(b0, key_off, 1328, tls_off, tls_off + 5, ct_len, 311296) in
          ok != 1 ? (0 - 11) : (
            let pl = gsvt_unpack_inner_pt(b0, 311296, ct_len, out_off) in
            pl < 0 ? (0 - 12) : pl
          )
        )
      )
    )
  );

// Read one framed record (13-byte header + rlen payload) using exact I/O
effect(read, mmap)
fn gsvt_ka_recv_rec(b:int, fd:int, rx_off:int) -> int =
  let h = gsvt_read_exact(b, fd, rx_off, 13) in
  h != 13 ? (0 - 1) : (
    (rd8(b, rx_off + 8) != 23 || rd8(b, rx_off + 9) != 3 || rd8(b, rx_off + 10) != 3) ? (0 - 1) : (
      let rlen = rd16be(b, rx_off + 11) in
      (rlen < 18 || rlen > 65535) ? (0 - 1) : (
        let rn = gsvt_read_exact(b, fd, rx_off + 13, rlen) in
        rn != rlen ? (0 - 1) : (13 + rlen)
      )
    )
  );

effect(mmap)
fn gsvt_fill_pattern_step(b:int, i:int) -> int =
  wr8(b, 393216 + i, (i * 37 + 17) & 255);

// ---- Net TCP Epoll Server (HTTP/1.1 Decoy + Keep-Alive X25519/AES-256-GCM Echo) ----
effect(mmap)
fn gsvt_ipv4_step(b:int, i:int) -> int =
  let st = rd64(b, 41648) in
  st != 0 ? b : (
    let c = cli_argv_byte(2, i) in
    let part = rd64(b, 41624) in
    let val = rd64(b, 41632) in
    let digs = rd64(b, 41640) in
    c == 0 ? (
      (part == 3 && digs > 0 && val <= 255) ?
        wr64(wr8(b, 41600 + part, val), 41648, 1) :
        wr64(b, 41648, 2)
    ) : (
      c == 46 ? (
        (part < 3 && digs > 0 && val <= 255) ?
          wr64(wr64(wr64(wr8(b, 41600 + part, val), 41624, part + 1), 41632, 0), 41640, 0) :
          wr64(b, 41648, 2)
      ) : (
        (c >= 48 && c <= 57 && digs < 3) ?
          wr64(wr64(b, 41632, val * 10 + (c - 48)), 41640, digs + 1) :
          wr64(b, 41648, 2)
      )
    )
  );

effect(mmap)
fn gsvt_parse_ipv4(b:int) -> int =
  let b0 = wr64(wr64(wr64(wr64(b, 41624, 0), 41632, 0), 41640, 0), 41648, 0) in
  let b1 = iterate(gsvt_ipv4_step, 16, b0) in
  rd64(b1, 41648) == 1 ? 1 : 0;

effect(net_tcp, read, write, close, mmap)
fn gsvt_send_decoy_and_close(b:int, cfd:int) -> int =
  let _w = sys_write(cfd, b + 28672, 111) in
  let _c = sys_close(cfd) in
  0;

// State slots for keep-alive conn loop:
//   475168 = cfd, 475176 = seq, 475184 = done, 475192 = prof
effect(net_tcp, read, write, close, mmap)
fn gsvt_ka_srv_step(b:int, _i:int) -> int =
  rd64(b, 475184) != 0 ? b : (
    let cfd = rd64(b, 475168) in
    let seq = rd64(b, 475176) in
    let wlen_rx = gsvt_ka_recv_rec(b, cfd, 229376) in
    wlen_rx < 31 ? wr64(b, 475184, 1) : (
      let pl = gsvt_ka_open_record(b, 20736, 20768, seq, 229376, wlen_rx, 393216) in
      pl < 0 ? wr64(b, 475184, 1) : (
        let wlen_tx = gsvt_ka_seal_record(b, 20800, 20832, seq, 393216, pl, 147456) in
        let sw = gsvt_write_all(b, cfd, 147456, wlen_tx) in
        sw != wlen_tx ? wr64(b, 475184, 1) :
          wr64(b, 475176, seq + 1)
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn gsvt_handle_conn(b:int, cfd:int) -> int =
  let n = sys_read(cfd, b + 34816, 54) in
  n <= 0 ? (let _c = sys_close(cfd) in 0) : (
    gsvt_verify_client_hello(b, 34816, n) != 1 ? gsvt_send_decoy_and_close(b, cfd) : (
      let prof = rd8(b, 34816 + 5) in
      let b0 = gsvt_build_server_hello(b, 34880, 34816, prof, 20672) in
      let sw1 = gsvt_write_all(b0, cfd, 34880, 54) in
      sw1 != 54 ? (let _c = sys_close(cfd) in 0) : (
        let b1 = x25519_scalarmult(b0, 21184, 20640, 34816 + 6) in
        gsvt_is_zero32(b1, 21184) == 1 ? (let _c = sys_close(cfd) in 0) : (
          let b2 = copy_bytes(b1, 34816, 20992, 54) in
          let b3 = copy_bytes(b2, 34880, 21046, 42) in
          let b4 = gsvt_derive_keys(b3, 21184, 20992, 96) in
          let b5 = wr64(wr64(wr64(wr64(b4, 475168, cfd), 475176, 0), 475184, 0), 475192, prof) in
          let _bf = iterate(gsvt_ka_srv_step, 1024, b5) in
          let _c = sys_close(cfd) in
          0
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn gsvt_srv_step(b:int, _i:int) -> int =
  let stop = rd64(b, 41248) in
  let max_c = rd64(b, 41232) in
  let cnt = rd64(b, 41240) in
  (stop != 0 || (max_c > 0 && cnt >= max_c)) ? b : (
    let lfd = rd64(b, 41216) in
    let ep = rd64(b, 41224) in
    let nev = sys_epoll_wait(ep, b + 40992, 16, 1000) in
    nev < 0 ? wr64(b, 41248, 1) : (
      nev == 0 ? b : (
        let cfd = sys_accept(lfd, 0, 0) in
        cfd < 0 ? b : (
          let _h = gsvt_handle_conn(b, cfd) in
          wr64(b, 41240, cnt + 1)
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn gsvt_run_server(b:int, port:int, max_c:int) -> int =
  let b0 = gsvt_init_crypto_srv(b) in
  let b1 = gsvt_build_decoy(b0) in
  let lfd = sys_socket(2, 1, 0) in
  lfd < 0 ? 6 : (
    let b2 = wr64(b1, 41472, 1) in
    let _so = sys_setsockopt(lfd, 1, 2, b2 + 41472, 4) in
    let b3 = wr8(wr8(wr8(wr8(b2, 20480, 2), 20481, 0), 20482, (port >> 8) & 255), 20483, port & 255) in
    let b4 = wr8(wr8(wr8(wr8(b3, 20484, rd8(b3, 41600)), 20485, rd8(b3, 41601)), 20486, rd8(b3, 41602)), 20487, rd8(b3, 41603)) in
    let b5 = wr64(b4, 20488, 0) in
    let br = sys_bind(lfd, b5 + 20480, 16) in
    br < 0 ? (let _c = sys_close(lfd) in 6) : (
      let lr = sys_listen(lfd, 64) in
      lr < 0 ? (let _c = sys_close(lfd) in 6) : (
        let ep = sys_epoll_create1(0) in
        ep < 0 ? (let _c = sys_close(lfd) in 6) : (
          let b6 = wr64(wr64(b5, 40960, 1), 40964, lfd) in
          let ec = sys_epoll_ctl(ep, 1, lfd, b6 + 40960) in
          ec < 0 ? (let _ce = sys_close(ep) in let _cl = sys_close(lfd) in 6) : (
            let b7 = wr64(wr64(wr64(wr64(wr64(b6, 41216, lfd), 41224, ep), 41232, max_c), 41240, 0), 41248, 0) in
            let n_iters = max_c + 64 in
            let _bf = iterate(gsvt_srv_step, n_iters, b7) in
            let _ce = sys_close(ep) in
            let _cl = sys_close(lfd) in
            0
          )
        )
      )
    )
  );

// ---- Keep-Alive Data-Plane Benchmark Client: bench <port> <prof> <frame_len> <n_frames> ----
// State slots: 475200=fd, 475208=seq, 475216=frame_len, 475224=err
effect(net_tcp, read, write, close, mmap)
fn gsvt_ka_cli_step(b:int, _i:int) -> int =
  rd64(b, 475224) != 0 ? b : (
    let fd = rd64(b, 475200) in
    let seq = rd64(b, 475208) in
    let flen = rd64(b, 475216) in
    let wlen_tx = gsvt_ka_seal_record(b, 20736, 20768, seq, 393216, flen, 147456) in
    let sw = gsvt_write_all(b, fd, 147456, wlen_tx) in
    sw != wlen_tx ? wr64(b, 475224, 7) : (
      let wlen_rx = gsvt_ka_recv_rec(b, fd, 229376) in
      wlen_rx < 31 ? wr64(b, 475224, 9) : (
        let pl = gsvt_ka_open_record(b, 20800, 20832, seq, 229376, wlen_rx, 311296) in
        (pl != flen || ct_eq(b, 393216, 311296, flen) != 1) ? wr64(b, 475224, 12) :
          wr64(b, 475208, seq + 1)
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn gsvt_run_bench(b:int, port:int, prof:int, flen:int, n_frames:int) -> int =
  let b0 = gsvt_init_crypto_cli(b) in
  let b1 = iterate(gsvt_fill_pattern_step, flen, b0) in
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? 6 : (
    let b2 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b1, 20480, 2), 20481, 0), 20482, (port >> 8) & 255), 20483, port & 255), 20484, 127), 20485, 0), 20486, 0), 20487, 1) in
    let b3 = wr64(b2, 20488, 0) in
    let cr = sys_connect(fd, b3 + 20480, 16) in
    cr < 0 ? (let _c = sys_close(fd) in 6) : (
      let b4 = gsvt_build_client_hello(b3, 34816, prof, 20896) in
      let sw1 = gsvt_write_all(b4, fd, 34816, 54) in
      sw1 != 54 ? (let _c = sys_close(fd) in 7) : (
        let shn = gsvt_read_exact(b4, fd, 34880, 54) in
        gsvt_verify_server_hello(b4, 34880, shn, 34816, prof) != 1 ? (let _c = sys_close(fd) in 8) : (
          let b5 = x25519_scalarmult(b4, 21184, 20864, 34880 + 6) in
          gsvt_is_zero32(b5, 21184) == 1 ? (let _c = sys_close(fd) in 10) : (
            let b6 = copy_bytes(b5, 34816, 20992, 54) in
            let b7 = copy_bytes(b6, 34880, 21046, 42) in
            let b8 = gsvt_derive_keys(b7, 21184, 20992, 96) in
            let b9 = wr64(wr64(wr64(wr64(b8, 475200, fd), 475208, 0), 475216, flen), 475224, 0) in
            let bf = iterate(gsvt_ka_cli_step, n_frames, b9) in
            let _c = sys_close(fd) in
            let err = rd64(bf, 475224) in
            err != 0 ? err : (
              let w = gsvt_emit_pass_str(bf) in
              w == 10 ? 0 : 12
            )
          )
        )
      )
    )
  );

// ---- Warm Handshake Benchmark Client: warm_hs <port> <n_hs> ----
// Calls gsvt_init_crypto_cli ONCE, then runs n_hs sequential TCP handshakes.
// State slots: 475232=port, 475240=err
effect(net_tcp, read, write, close, mmap)
fn gsvt_warm_hs_step(b:int, _i:int) -> int =
  rd64(b, 475240) != 0 ? b : (
    let port = rd64(b, 475232) in
    let fd = sys_socket(2, 1, 0) in
    fd < 0 ? wr64(b, 475240, 6) : (
      let b1 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b, 20480, 2), 20481, 0), 20482, (port >> 8) & 255), 20483, port & 255), 20484, 127), 20485, 0), 20486, 0), 20487, 1) in
      let b2 = wr64(b1, 20488, 0) in
      let cr = sys_connect(fd, b2 + 20480, 16) in
      cr < 0 ? (let _c = sys_close(fd) in wr64(b2, 475240, 6)) : (
        let b3 = gsvt_build_client_hello(b2, 34816, 2, 20896) in
        let sw1 = gsvt_write_all(b3, fd, 34816, 54) in
        sw1 != 54 ? (let _c = sys_close(fd) in wr64(b3, 475240, 7)) : (
          let shn = gsvt_read_exact(b3, fd, 34880, 54) in
          gsvt_verify_server_hello(b3, 34880, shn, 34816, 2) != 1 ? (let _c = sys_close(fd) in wr64(b3, 475240, 8)) : (
            let b4 = x25519_scalarmult(b3, 21184, 20864, 34880 + 6) in
            gsvt_is_zero32(b4, 21184) == 1 ? (let _c = sys_close(fd) in wr64(b4, 475240, 10)) : (
              let b5 = copy_bytes(b4, 34816, 20992, 54) in
              let b6 = copy_bytes(b5, 34880, 21046, 42) in
              let b7 = gsvt_derive_keys(b6, 21184, 20992, 96) in
              let b8 = gsvt_set_payload(b7, 393216) in
              let wlen = gsvt_ka_seal_record(b8, 20736, 20768, 0, 393216, 16, 147456) in
              let sw2 = gsvt_write_all(b8, fd, 147456, wlen) in
              sw2 != wlen ? (let _c = sys_close(fd) in wr64(b8, 475240, 7)) : (
                let rxn = gsvt_ka_recv_rec(b8, fd, 229376) in
                let _c = sys_close(fd) in
                let pl = gsvt_ka_open_record(b8, 20800, 20832, 0, 229376, rxn, 311296) in
                (pl != 16 || ct_eq(b8, 393216, 311296, 16) != 1) ? wr64(b8, 475240, 12) : b8
              )
            )
          )
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn gsvt_run_warm_hs(b:int, port:int, n_hs:int) -> int =
  let b0 = gsvt_init_crypto_cli(b) in
  let b1 = wr64(wr64(b0, 475232, port), 475240, 0) in
  let bf = iterate(gsvt_warm_hs_step, n_hs, b1) in
  let err = rd64(bf, 475240) in
  err != 0 ? err : (
    let w = gsvt_emit_pass_str(bf) in
    w == 10 ? 0 : 12
  );

// ---- CLI Argument Parsers ----
effect(mmap)
fn gsvt_parse_uint_step(b:int, i:int) -> int =
  let done = rd64(b, 8) in
  done != 0 ? b : (
    let ai = rd64(b, 56) in
    let c = cli_argv_byte(ai, i) in
    c == 0 ? wr64(b, 8, 1) : (
      (c >= 48 && c <= 57) ? wr64(b, 0, rd64(b, 0) * 10 + (c - 48)) : wr64(b, 8, 2)
    )
  );

effect(mmap)
fn gsvt_parse_uint(b:int, argv_idx:int) -> int =
  cli_argv_byte(argv_idx, 0) == 0 ? (0 - 1) : (
    let b0 = wr64(wr64(wr64(b, 0, 0), 8, 0), 56, argv_idx) in
    let b1 = iterate(gsvt_parse_uint_step, 16, b0) in
    rd64(b1, 8) == 2 ? (0 - 1) : rd64(b1, 0)
  );

fn gsvt_is_selftest() -> int =
  cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 108 &&
  cli_argv_byte(1, 3) == 102 && cli_argv_byte(1, 4) == 116 && cli_argv_byte(1, 5) == 101 &&
  cli_argv_byte(1, 6) == 115 && cli_argv_byte(1, 7) == 116 && cli_argv_byte(1, 8) == 0 ? 1 : 0;

fn gsvt_is_probe() -> int =
  cli_argv_byte(1, 0) == 112 && cli_argv_byte(1, 1) == 114 && cli_argv_byte(1, 2) == 111 &&
  cli_argv_byte(1, 3) == 98 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 0 ? 1 : 0;

fn gsvt_is_client() -> int =
  cli_argv_byte(1, 0) == 99 && cli_argv_byte(1, 1) == 108 && cli_argv_byte(1, 2) == 105 &&
  cli_argv_byte(1, 3) == 101 && cli_argv_byte(1, 4) == 110 && cli_argv_byte(1, 5) == 116 &&
  cli_argv_byte(1, 6) == 0 ? 1 : 0;

fn gsvt_is_server() -> int =
  cli_argv_byte(1, 0) == 115 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 114 &&
  cli_argv_byte(1, 3) == 118 && cli_argv_byte(1, 4) == 101 && cli_argv_byte(1, 5) == 114 &&
  cli_argv_byte(1, 6) == 0 ? 1 : 0;

fn gsvt_is_bench() -> int =
  cli_argv_byte(1, 0) == 98 && cli_argv_byte(1, 1) == 101 && cli_argv_byte(1, 2) == 110 &&
  cli_argv_byte(1, 3) == 99 && cli_argv_byte(1, 4) == 104 && cli_argv_byte(1, 5) == 0 ? 1 : 0;

fn gsvt_is_warm_hs() -> int =
  cli_argv_byte(1, 0) == 119 && cli_argv_byte(1, 1) == 97 && cli_argv_byte(1, 2) == 114 &&
  cli_argv_byte(1, 3) == 109 && cli_argv_byte(1, 4) == 95 && cli_argv_byte(1, 5) == 104 &&
  cli_argv_byte(1, 6) == 115 && cli_argv_byte(1, 7) == 0 ? 1 : 0;

effect(net_tcp, read, write, close, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(524288) in
  let ac = cli_argc() in
  (ac == 2 && gsvt_is_selftest() == 1) ? gsvt_run_selftest(b) : (
    (ac == 3 && gsvt_is_probe() == 1) ? (
      let port = gsvt_parse_uint(b, 2) in
      (port < 1 || port > 65535) ? 2 : gsvt_run_probe(b, port)
    ) : (
      (ac == 4 && gsvt_is_client() == 1) ? (
        let port = gsvt_parse_uint(b, 2) in
        let prof = gsvt_parse_uint(b, 3) in
        (port < 1 || port > 65535 || gsvt_profile_valid(prof) != 1) ? 2 : gsvt_run_client(b, port, prof)
      ) : (
        (ac == 5 && gsvt_is_server() == 1) ? (
          let ok_ip = gsvt_parse_ipv4(b) in
          let port = gsvt_parse_uint(b, 3) in
          let max_c = gsvt_parse_uint(b, 4) in
          (ok_ip != 1 || port < 1 || port > 65535 || max_c < 1 || max_c > 1000000) ? 2 : gsvt_run_server(b, port, max_c)
        ) : (
          (ac == 6 && gsvt_is_bench() == 1) ? (
            let port = gsvt_parse_uint(b, 2) in
            let prof = gsvt_parse_uint(b, 3) in
            let flen = gsvt_parse_uint(b, 4) in
            let n_frames = gsvt_parse_uint(b, 5) in
            (port < 1 || port > 65535 || gsvt_profile_valid(prof) != 1 || flen < 1 || flen > 65500 || n_frames < 1 || n_frames > 1024) ? 2 : gsvt_run_bench(b, port, prof, flen, n_frames)
          ) : (
            (ac == 4 && gsvt_is_warm_hs() == 1) ? (
              let port = gsvt_parse_uint(b, 2) in
              let n_hs = gsvt_parse_uint(b, 3) in
              (port < 1 || port > 65535 || n_hs < 1 || n_hs > 1024) ? 2 : gsvt_run_warm_hs(b, port, n_hs)
            ) : 2
          )
        )
      )
    )
  );
