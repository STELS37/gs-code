effect(mmap)
fn rd16(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) | ((buf_byte(b, off + 1) & 255) << 8);
effect(mmap)
fn wr16(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255);
effect(mmap)
fn rd32(b:int, off:int) -> int =
  rd16(b, off) | (rd16(b, off + 2) << 16);
effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  wr16(b, off, v & 65535) + wr16(b, off + 2, (v >> 16) & 65535);
effect(mmap)
fn rd(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);
effect(mmap)
fn wr(b:int, off:int, v:int) -> int =
  wr32(b, off, v & 4294967295) + wr32(b, off + 4, (v >> 32) & 4294967295);

fn rotr32(x:int, r:int) -> int =
  let u = x & 4294967295 in
  ((u >> r) | ((u << (32 - r)) & 4294967295)) & 4294967295;

effect(mmap)
fn kp(b:int, i:int, k0:int, k1:int) -> int =
  wr(b, 768 + i * 8, k0) + wr(b, 768 + (i + 1) * 8, k1);

effect(mmap)
fn sha_init_k(b:int) -> int =
  let s =
    kp(b, 0, 1116352408, 1899447441) + kp(b, 2, 3049323471, 3921009573) +
    kp(b, 4, 961987163, 1508970993) + kp(b, 6, 2453635748, 2870763221) +
    kp(b, 8, 3624381080, 310598401) + kp(b, 10, 607225278, 1426881987) +
    kp(b, 12, 1925078388, 2162078206) + kp(b, 14, 2614888103, 3248222580) +
    kp(b, 16, 3835390401, 4022224774) + kp(b, 18, 264347078, 604807628) +
    kp(b, 20, 770255983, 1249150122) + kp(b, 22, 1555081692, 1996064986) +
    kp(b, 24, 2554220882, 2821834349) + kp(b, 26, 2952996808, 3210313671) +
    kp(b, 28, 3336571891, 3584528711) + kp(b, 30, 113926993, 338241895) +
    kp(b, 32, 666307205, 773529912) + kp(b, 34, 1294757372, 1396182291) +
    kp(b, 36, 1695183700, 1986661051) + kp(b, 38, 2177026350, 2456956037) +
    kp(b, 40, 2730485921, 2820302411) + kp(b, 42, 3259730800, 3345764771) +
    kp(b, 44, 3516065817, 3600352804) + kp(b, 46, 4094571909, 275423344) +
    kp(b, 48, 430227734, 506948616) + kp(b, 50, 659060556, 883997877) +
    kp(b, 52, 958139571, 1322822218) + kp(b, 54, 1537002063, 1747873779) +
    kp(b, 56, 1955562222, 2024104815) + kp(b, 58, 2227730452, 2361852424) +
    kp(b, 60, 2428436474, 2756734187) + kp(b, 62, 3204031479, 3329325298) in
  s >= (0 - 1000000) ? b : b;

effect(mmap)
fn sha_reset(b:int) -> int =
  let s =
    wr(b, 0, 1779033703) + wr(b, 8, 3144134277) +
    wr(b, 16, 1013904242) + wr(b, 24, 2773480762) +
    wr(b, 32, 1359893119) + wr(b, 40, 2600822924) +
    wr(b, 48, 528734635) + wr(b, 56, 1541459225) +
    wr(b, 128, 0) + wr(b, 136, 0) in
  s >= (0 - 1000000) ? b : b;

effect(mmap)
fn load_w16_step(b:int, i:int) -> int =
  let p = 1280 + i * 4 in
  let v = ((buf_byte(b, p) & 255) << 24) |
          ((buf_byte(b, p + 1) & 255) << 16) |
          ((buf_byte(b, p + 2) & 255) << 8) |
          (buf_byte(b, p + 3) & 255) in
  wr(b, 256 + i * 8, v) >= (0 - 1000000) ? b : b;

effect(mmap)
fn expand_w_step(b:int, i:int) -> int =
  let idx = i + 16 in
  let w15 = rd(b, 256 + (idx - 15) * 8) in
  let w2 = rd(b, 256 + (idx - 2) * 8) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ ((w15 & 4294967295) >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ ((w2 & 4294967295) >> 10) in
  let v = (rd(b, 256 + (idx - 16) * 8) + s0 + rd(b, 256 + (idx - 7) * 8) + s1) & 4294967295 in
  wr(b, 256 + idx * 8, v) >= (0 - 1000000) ? b : b;

effect(mmap)
fn round_step(b:int, i:int) -> int =
  let va = rd(b, 64) in
  let vb = rd(b, 72) in
  let vc = rd(b, 80) in
  let vd = rd(b, 88) in
  let ve = rd(b, 96) in
  let vf = rd(b, 104) in
  let vg = rd(b, 112) in
  let vh = rd(b, 120) in
  let s1 = rotr32(ve, 6) ^ rotr32(ve, 11) ^ rotr32(ve, 25) in
  let ch = (ve & vf) ^ ((ve ^ 4294967295) & vg) in
  let t1 = (vh + s1 + ch + rd(b, 768 + i * 8) + rd(b, 256 + i * 8)) & 4294967295 in
  let s0 = rotr32(va, 2) ^ rotr32(va, 13) ^ rotr32(va, 22) in
  let maj = (va & vb) ^ (va & vc) ^ (vb & vc) in
  let t2 = (s0 + maj) & 4294967295 in
  let s =
    wr(b, 120, vg) + wr(b, 112, vf) + wr(b, 104, ve) +
    wr(b, 96, (vd + t1) & 4294967295) +
    wr(b, 88, vc) + wr(b, 80, vb) + wr(b, 72, va) +
    wr(b, 64, (t1 + t2) & 4294967295) in
  s >= (0 - 1000000) ? b : b;

effect(mmap)
fn copy_h_to_w(b:int, i:int) -> int =
  wr(b, 64 + i * 8, rd(b, i * 8)) >= (0 - 1000000) ? b : b;

effect(mmap)
fn add_w_to_h(b:int, i:int) -> int =
  wr(b, i * 8, (rd(b, i * 8) + rd(b, 64 + i * 8)) & 4294967295) >= (0 - 1000000) ? b : b;

effect(mmap)
fn sha_compress(b:int) -> int =
  let b1 = iterate(load_w16_step, 16, b) in
  let b2 = iterate(expand_w_step, 48, b1) in
  let b3 = iterate(copy_h_to_w, 8, b2) in
  let b4 = iterate(round_step, 64, b3) in
  iterate(add_w_to_h, 8, b4);

effect(mmap)
fn sha_push_byte(b:int, ch:int) -> int =
  let blen = rd(b, 136) in
  let s0 = buf_set_byte(b, 1280 + blen, ch & 255) + wr(b, 128, rd(b, 128) + 1) in
  let nlen = blen + 1 in
  nlen == 64 ?
    (let s1 = s0 + wr(b, 136, 0) in sha_compress(s1 >= (0 - 1000000) ? b : b)) :
    ((s0 + wr(b, 136, nlen)) >= (0 - 1000000) ? b : b);

effect(mmap)
fn pad_zero_step(b:int, i:int) -> int =
  let blen = rd(b, 136) in
  blen == 56 ? b :
    (let s0 = buf_set_byte(b, 1280 + blen, 0) in
     let nlen = blen + 1 in
     nlen == 64 ?
       (let s1 = s0 + wr(b, 136, 0) in sha_compress(s1 >= (0 - 1000000) ? b : b)) :
       ((s0 + wr(b, 136, nlen)) >= (0 - 1000000) ? b : b));

effect(mmap)
fn sha_final(b:int) -> int =
  let bits = rd(b, 128) * 8 in
  let blen = rd(b, 136) in
  let s0 = buf_set_byte(b, 1280 + blen, 128) in
  let nlen = blen + 1 in
  let b1 = nlen == 64 ?
    (let s1 = s0 + wr(b, 136, 0) in sha_compress(s1 >= (0 - 1000000) ? b : b)) :
    ((s0 + wr(b, 136, nlen)) >= (0 - 1000000) ? b : b) in
  let b2 = iterate(pad_zero_step, 64, b1) in
  let s2 =
    buf_set_byte(b2, 1336, (bits >> 56) & 255) +
    buf_set_byte(b2, 1337, (bits >> 48) & 255) +
    buf_set_byte(b2, 1338, (bits >> 40) & 255) +
    buf_set_byte(b2, 1339, (bits >> 32) & 255) +
    buf_set_byte(b2, 1340, (bits >> 24) & 255) +
    buf_set_byte(b2, 1341, (bits >> 16) & 255) +
    buf_set_byte(b2, 1342, (bits >> 8) & 255) +
    buf_set_byte(b2, 1343, bits & 255) in
  sha_compress(s2 >= (0 - 1000000) ? b2 : b2);

effect(write)
fn wb(c:int) -> int = sys_write_byte(1, c);

effect(mmap, write)
fn u64_loop_step(b:int, i:int) -> int =
  let v = rd(b, 208) in
  v == 0 ? b :
    (let q = v / 10 in
     let r = v - q * 10 in
     let pos = rd(b, 192) in
     let s = buf_set_byte(b, 2200 + pos, 48 + r) + wr(b, 192, pos + 1) + wr(b, 208, q) in
     s >= (0 - 1000000) ? b : b);

effect(mmap, write)
fn emit_u64_digit(b:int, i:int) -> int =
  let idx = rd(b, 192) - 1 - i in
  idx < 0 ? b : (wb(buf_byte(b, 2200 + idx) & 255) >= (0 - 1000000) ? b : b);

effect(mmap, write)
fn emit_u64(b:int, v:int) -> int =
  v == 0 ? (wb(48) >= (0 - 1000000) ? b : b) :
    (let s = wr(b, 192, 0) + wr(b, 208, v) in
     let b1 = iterate(u64_loop_step, 24, s >= (0 - 1000000) ? b : b) in
     iterate(emit_u64_digit, rd(b1, 192), b1));

fn is_lc_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn salt_check_step(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  is_lc_hex(c) == 1 ? b : (wr(b, 176, 1) >= (0 - 1000000) ? b : b);

effect(mmap)
fn salt_valid_arg2(b:int) -> int =
  cli_argv_byte(2, 16) != 0 ? 0 :
    (let s = wr(b, 176, 0) in
     let b1 = iterate(salt_check_step, 16, s >= (0 - 1000000) ? b : b) in
     rd(b1, 176) == 0 ? 1 : 0);

effect(mmap)
fn argv_len_step(b:int, i:int) -> int =
  rd(b, 176) != 0 ? b :
    (cli_argv_byte(rd(b, 184), i) == 0 ?
      (wr(b, 176, 1) >= (0 - 1000000) ? b : b) :
      (wr(b, 192, rd(b, 192) + 1) >= (0 - 1000000) ? b : b));

effect(mmap)
fn argv_len_cap(b:int, ai:int, cap:int) -> int =
  let s = wr(b, 176, 0) + wr(b, 184, ai) + wr(b, 192, 0) in
  let b1 = iterate(argv_len_step, cap, s >= (0 - 1000000) ? b : b) in
  rd(b1, 176) == 1 ? rd(b1, 192) : (cap + 1);

effect(mmap)
fn parse_u32_step(b:int, i:int) -> int =
  rd(b, 176) != 0 ? b :
    (let c = cli_argv_byte(rd(b, 184), i) in
     c == 0 ? (wr(b, 176, 1) >= (0 - 1000000) ? b : b) :
     ((c < 48 || c > 57) ? (wr(b, 176, 2) >= (0 - 1000000) ? b : b) :
       (let v = rd(b, 208) * 10 + (c - 48) in
        v > 4294967295 ? (wr(b, 176, 2) >= (0 - 1000000) ? b : b) :
          (wr(b, 208, v) >= (0 - 1000000) ? b : b))));

effect(mmap)
fn parse_u32_arg(b:int, ai:int) -> int =
  cli_argv_byte(ai, 0) == 0 ? (0 - 1) :
    (let s = wr(b, 176, 0) + wr(b, 184, ai) + wr(b, 208, 0) in
     let b1 = iterate(parse_u32_step, 16, s >= (0 - 1000000) ? b : b) in
     rd(b1, 176) == 1 ? rd(b1, 208) : (0 - 1));

fn clz32(x:int) -> int =
  let u = x & 4294967295 in
  u == 0 ? 32 :
    (let n0 = 0 in
     let u1 = (u >> 16) == 0 ? ((u << 16) & 4294967295) : u in
     let n1 = (u >> 16) == 0 ? (n0 + 16) : n0 in
     let u2 = (u1 >> 24) == 0 ? ((u1 << 8) & 4294967295) : u1 in
     let n2 = (u1 >> 24) == 0 ? (n1 + 8) : n1 in
     let u3 = (u2 >> 28) == 0 ? ((u2 << 4) & 4294967295) : u2 in
     let n3 = (u2 >> 28) == 0 ? (n2 + 4) : n2 in
     let u4 = (u3 >> 30) == 0 ? ((u3 << 2) & 4294967295) : u3 in
     let n4 = (u3 >> 30) == 0 ? (n3 + 2) : n3 in
     (u4 >> 31) == 0 ? (n4 + 1) : n4);

effect(mmap)
fn lz_step(b:int, i:int) -> int =
  rd(b, 216) != 0 ? b :
    (let w = rd(b, i * 8) & 4294967295 in
     w == 0 ? (wr(b, 224, rd(b, 224) + 32) >= (0 - 1000000) ? b : b) :
       (let s = wr(b, 224, rd(b, 224) + clz32(w)) + wr(b, 216, 1) in
        s >= (0 - 1000000) ? b : b));

effect(mmap)
fn leading_zeros(b:int) -> int =
  let s = wr(b, 216, 0) + wr(b, 224, 0) in
  let b1 = iterate(lz_step, 8, s >= (0 - 1000000) ? b : b) in
  rd(b1, 224);

effect(mmap)
fn push_salt_step(b:int, i:int) -> int =
  sha_push_byte(b, cli_argv_byte(2, i));

effect(mmap)
fn push_nonce_arg_step(b:int, i:int) -> int =
  sha_push_byte(b, cli_argv_byte(3, i));

effect(mmap)
fn pow_verify_arg(b:int, nlen:int) -> int =
  let b0 = sha_reset(b) in
  let b1 = iterate(push_salt_step, 16, b0) in
  let b2 = sha_push_byte(b1, 58) in
  let b3 = iterate(push_nonce_arg_step, nlen, b2) in
  let b4 = sha_final(b3) in
  leading_zeros(b4);

effect(mmap)
fn fmt_u32_loop(b:int, i:int) -> int =
  let v = rd(b, 232) in
  v == 0 ? b :
    (let q = v / 10 in
     let r = v - q * 10 in
     let pos = rd(b, 240) in
     let s = buf_set_byte(b, 2300 + pos, 48 + r) + wr(b, 240, pos + 1) + wr(b, 232, q) in
     s >= (0 - 1000000) ? b : b);

effect(mmap)
fn push_fmt_nonce_step(b:int, i:int) -> int =
  let idx = rd(b, 240) - 1 - i in
  sha_push_byte(b, buf_byte(b, 2300 + idx) & 255);

effect(mmap)
fn pow_eval_u32_nonce(b:int, nonce:int, use_arg_salt:int) -> int =
  let b0 = sha_reset(b) in
  let b1 = use_arg_salt == 1 ? iterate(push_salt_step, 16, b0) :
    sha_push_byte(sha_push_byte(sha_push_byte(sha_push_byte(
    sha_push_byte(sha_push_byte(sha_push_byte(sha_push_byte(
    sha_push_byte(sha_push_byte(sha_push_byte(sha_push_byte(
    sha_push_byte(sha_push_byte(sha_push_byte(sha_push_byte(b0,
      48), 49), 50), 51), 52), 53), 54), 55),
      56), 57), 97), 98), 99), 100), 101), 102) in
  let b2 = sha_push_byte(b1, 58) in
  let b3 = nonce == 0 ? sha_push_byte(b2, 48) :
    (let s = wr(b2, 232, nonce) + wr(b2, 240, 0) in
     let bf = iterate(fmt_u32_loop, 16, s >= (0 - 1000000) ? b2 : b2) in
     iterate(push_fmt_nonce_step, rd(bf, 240), bf)) in
  let b4 = sha_final(b3) in
  leading_zeros(b4);

effect(mmap)
fn solve_step(b:int, i:int) -> int =
  rd(b, 2400) != 0 ? b :
    (let nonce = (rd(b, 2408) + i) & 4294967295 in
     let lz = pow_eval_u32_nonce(b, nonce, rd(b, 2424)) in
     lz >= rd(b, 2416) ?
       (let s = wr(b, 2400, 1) + wr(b, 2432, nonce) + wr(b, 2440, lz) in
        s >= (0 - 1000000) ? b : b) : b);

effect(write)
fn emit_invalid(dummy:int) -> int =
  wb(73) + wb(78) + wb(86) + wb(65) + wb(76) + wb(73) + wb(68) + wb(10);
effect(write)
fn emit_err_args(dummy:int) -> int =
  wb(69) + wb(82) + wb(82) + wb(95) + wb(65) + wb(82) + wb(71) + wb(83) + wb(10);
effect(write)
fn emit_err_usage(dummy:int) -> int =
  wb(69) + wb(82) + wb(82) + wb(95) + wb(85) + wb(83) + wb(65) + wb(71) + wb(69) + wb(10);
effect(write)
fn emit_err_op(dummy:int) -> int =
  wb(69) + wb(82) + wb(82) + wb(95) + wb(79) + wb(80) + wb(10);

fn is_selftest_arg(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_verify_arg(ai:int) -> int =
  cli_argv_byte(ai, 0) == 118 && cli_argv_byte(ai, 1) == 101 &&
  cli_argv_byte(ai, 2) == 114 && cli_argv_byte(ai, 3) == 105 &&
  cli_argv_byte(ai, 4) == 102 && cli_argv_byte(ai, 5) == 121 &&
  cli_argv_byte(ai, 6) == 0 ? 1 : 0;

fn is_solve_arg(ai:int) -> int =
  cli_argv_byte(ai, 0) == 115 && cli_argv_byte(ai, 1) == 111 &&
  cli_argv_byte(ai, 2) == 108 && cli_argv_byte(ai, 3) == 118 &&
  cli_argv_byte(ai, 4) == 101 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

effect(mmap, write, exit_group)
fn run_selftest(b:int) -> int =
  let b1 = sha_final(sha_push_byte(sha_push_byte(sha_push_byte(sha_reset(b), 97), 98), 99)) in
  let ok1 = (rd(b1, 0) == 3128432319 && rd(b1, 56) == 4060091821) ? 1 : 0 in
  let s = wr(b1, 2400, 0) + wr(b1, 2408, 0) + wr(b1, 2416, 8) + wr(b1, 2424, 0) in
  let b2 = iterate(solve_step, 5000, s >= (0 - 1000000) ? b1 : b1) in
  let ok2 = (rd(b2, 2400) == 1 && rd(b2, 2440) >= 8) ? 1 : 0 in
  let ok = (ok1 == 1 && ok2 == 1) ? 1 : 0 in
  let w = ok == 1 ?
    (wb(83)+wb(69)+wb(76)+wb(70)+wb(84)+wb(69)+wb(83)+wb(84)+wb(95)+wb(79)+wb(75)+wb(61)+wb(52)+wb(47)+wb(52)+wb(10)) :
    (wb(83)+wb(69)+wb(76)+wb(70)+wb(84)+wb(69)+wb(83)+wb(84)+wb(95)+wb(70)+wb(65)+wb(73)+wb(76)+wb(10)) in
  sys_exit(w < (0 - 1000000) ? 99 : (ok == 1 ? 0 : 1));

effect(mmap, write, exit_group)
fn run_verify(b:int, argc:int) -> int =
  argc != 5 ? sys_exit(emit_err_args(0) >= (0 - 1000000) ? 2 : 99) :
    (let bits = parse_u32_arg(b, 4) in
     bits < 0 ? sys_exit(emit_err_args(0) >= (0 - 1000000) ? 2 : 99) :
       (let nlen = argv_len_cap(b, 3, 64) in
        (salt_valid_arg2(b) == 0 || nlen < 1 || nlen > 64 || bits < 1 || bits > 256) ?
          sys_exit(emit_invalid(0) >= (0 - 1000000) ? 1 : 99) :
          (let lz = pow_verify_arg(b, nlen) in
           let rc = lz >= bits ? 1 : 0 in
           let w0 = wb(48 + rc) + wb(44) in
           let b1 = emit_u64(w0 >= (0 - 1000000) ? b : b, lz) in
           sys_exit((b1 + wb(10)) >= (0 - 1000000) ? 0 : 99))));

effect(mmap, write, exit_group)
fn run_solve(b:int, argc:int) -> int =
  argc != 6 ? sys_exit(emit_err_args(0) >= (0 - 1000000) ? 2 : 99) :
    (let bits = parse_u32_arg(b, 3) in
     let start = parse_u32_arg(b, 4) in
     let max_it = parse_u32_arg(b, 5) in
     (bits < 0 || start < 0 || max_it < 0) ? sys_exit(emit_err_args(0) >= (0 - 1000000) ? 2 : 99) :
       ((salt_valid_arg2(b) == 0 || bits < 1 || bits > 32) ?
         sys_exit(emit_invalid(0) >= (0 - 1000000) ? 1 : 99) :
         (let s = wr(b, 2400, 0) + wr(b, 2408, start) + wr(b, 2416, bits) + wr(b, 2424, 1) in
          let b1 = iterate(solve_step, max_it, s >= (0 - 1000000) ? b : b) in
          rd(b1, 2400) == 1 ?
            (let w0 = wb(49) + wb(44) in
             let b2 = emit_u64(w0 >= (0 - 1000000) ? b1 : b1, rd(b1, 2432)) in
             let w1 = wb(44) in
             let b3 = emit_u64(w1 >= (0 - 1000000) ? b2 : b2, rd(b2, 2440)) in
             sys_exit((b3 + wb(10)) >= (0 - 1000000) ? 0 : 99)) :
            sys_exit((wb(48)+wb(44)+wb(48)+wb(44)+wb(48)+wb(10)) >= (0 - 1000000) ? 0 : 99))));

effect(mmap, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(emit_err_usage(0) >= (0 - 1000000) ? 2 : 99) :
  let b0 = sys_mmap_rw(16384) in
  let b = sha_init_k(b0) in
  is_selftest_arg(1) == 1 ? run_selftest(b) :
  (is_verify_arg(1) == 1 ? run_verify(b, argc) :
  (is_solve_arg(1) == 1 ? run_solve(b, argc) :
    sys_exit(emit_err_op(0) >= (0 - 1000000) ? 2 : 99)));
