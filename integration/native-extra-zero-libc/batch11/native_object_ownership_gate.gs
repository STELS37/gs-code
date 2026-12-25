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
fn sha_push_u32_le(b:int, v:int) -> int =
  let b1 = sha_push_byte(b, v & 255) in
  let b2 = sha_push_byte(b1, (v >> 8) & 255) in
  let b3 = sha_push_byte(b2, (v >> 16) & 255) in
  sha_push_byte(b3, (v >> 24) & 255);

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

effect(mmap)
fn rng_next(b:int) -> int =
  let x0 = rd(b, 3088) & 4294967295 in
  let x1 = (x0 ^ ((x0 << 13) & 4294967295)) & 4294967295 in
  let x2 = (x1 ^ (x1 >> 17)) & 4294967295 in
  let x3 = (x2 ^ ((x2 << 5) & 4294967295)) & 4294967295 in
  wr(b, 3088, x3) >= (0 - 1000000) ? x3 : x3;

effect(mmap)
fn zero_ref_step(b:int, i:int) -> int =
  wr(b, 3840 + i * 8, 0) >= (0 - 1000000) ? b : b;

effect(mmap)
fn gen_node_step(b:int, i:int) -> int =
  let n = rd(b, 3072) in
  i >= n ? b :
    (let frz = rng_next(b) & 1 in
     let v = rng_next(b) in
     let s0 = wr(b, 3200 + i * 8, frz) + wr(b, 3328 + i * 8, v) in
     i == 0 ?
       ((s0 + wr(b, 3456 + i * 8, 0)) >= (0 - 1000000) ? b : b) :
       (let cc = rng_next(b) % 3 in
        let s1 = s0 + wr(b, 3456 + i * 8, cc) in
        let b1 = s1 >= (0 - 1000000) ? b : b in
        let b2 = cc >= 1 ?
          (let t0 = rng_next(b1) % i in
           let r0 = rd(b1, 3840 + t0 * 8) + 1 in
           let sa = wr(b1, 3584 + i * 16, t0) + wr(b1, 3840 + t0 * 8, r0) +
                    (r0 >= 2 ? wr(b1, 3080, rd(b1, 3080) + 1) : 0) in
           sa >= (0 - 1000000) ? b1 : b1) : b1 in
        cc >= 2 ?
          (let t1 = rng_next(b2) % i in
           let r1 = rd(b2, 3840 + t1 * 8) + 1 in
           let sb = wr(b2, 3584 + i * 16 + 8, t1) + wr(b2, 3840 + t1 * 8, r1) +
                    (r1 >= 2 ? wr(b2, 3080, rd(b2, 3080) + 1) : 0) in
           sb >= (0 - 1000000) ? b2 : b2) : b2));

effect(mmap)
fn dag_generate(b:int) -> int =
  let b0 = iterate(zero_ref_step, 12, b) in
  let n = 2 + (rng_next(b0) % 11) in
  let s = wr(b0, 3072, n) + wr(b0, 3080, 0) in
  iterate(gen_node_step, n, s >= (0 - 1000000) ? b0 : b0);

effect(mmap)
fn hash_node_step(b:int, i:int) -> int =
  let b1 = sha_push_u32_le(b, rd(b, 3200 + i * 8)) in
  let b2 = sha_push_u32_le(b1, rd(b1, 3328 + i * 8)) in
  let cc = rd(b2, 3456 + i * 8) in
  let b3 = sha_push_u32_le(b2, cc) in
  let b4 = cc >= 1 ? sha_push_u32_le(b3, rd(b3, 3584 + i * 16)) : b3 in
  cc >= 2 ? sha_push_u32_le(b4, rd(b4, 3584 + i * 16 + 8)) : b4;

effect(mmap)
fn dag_hash(b:int) -> int =
  let b0 = sha_reset(b) in
  let n = rd(b0, 3072) in
  let b1 = sha_push_u32_le(b0, n) in
  let b2 = iterate(hash_node_step, n, b1) in
  sha_final(b2);

effect(mmap)
fn save_h_step(b:int, i:int) -> int =
  wr(b, 2560 + i * 8, rd(b, i * 8)) >= (0 - 1000000) ? b : b;

effect(mmap)
fn cmp_h_step(b:int, i:int) -> int =
  wr(b, 2700, rd(b, 2700) | (rd(b, 2560 + i * 8) ^ rd(b, i * 8))) >= (0 - 1000000) ? b : b;

effect(mmap)
fn h_eq_saved(b:int) -> int =
  let s = wr(b, 2700, 0) in
  let b1 = iterate(cmp_h_step, 8, s >= (0 - 1000000) ? b : b) in
  rd(b1, 2700) == 0 ? 1 : 0;

effect(mmap)
fn check_acyc_step(b:int, i:int) -> int =
  let cc = rd(b, 3456 + i * 8) in
  let bad0 = (cc >= 1 && rd(b, 3584 + i * 16) >= i) ? 1 : 0 in
  let bad1 = (cc >= 2 && rd(b, 3584 + i * 16 + 8) >= i) ? 1 : 0 in
  (bad0 == 1 || bad1 == 1) ? (wr(b, 3128, 3) >= (0 - 1000000) ? b : b) : b;

effect(mmap)
fn attempt_write(b:int, idx:int, new_val:int, is_borrowed:int) -> int =
  (idx >= rd(b, 3072) || is_borrowed == 1 || rd(b, 3200 + idx * 8) == 1) ? 0 :
    (wr(b, 3328 + idx * 8, new_val & 4294967295) >= (0 - 1000000) ? 1 : 1);

effect(mmap)
fn borrowed_step(b:int, i:int) -> int =
  attempt_write(b, i, rd(b, 3328 + i * 8) ^ 2779096485, 1) == 1 ?
    (wr(b, 3128, 3) >= (0 - 1000000) ? b : b) :
    (wr(b, 3112, rd(b, 3112) + 1) >= (0 - 1000000) ? b : b);

effect(mmap)
fn frozen_step(b:int, i:int) -> int =
  rd(b, 3200 + i * 8) == 0 ? b :
    (attempt_write(b, i, (rd(b, 3328 + i * 8) + 1) & 4294967295, 0) == 1 ?
      (wr(b, 3128, 3) >= (0 - 1000000) ? b : b) : b);

effect(mmap)
fn owned_step(b:int, i:int) -> int =
  rd(b, 3136) != 0 ? b :
    (rd(b, 3200 + i * 8) != 0 ? b :
      (let oldv = rd(b, 3328 + i * 8) in
       attempt_write(b, i, oldv ^ 1, 0) == 0 ?
         (wr(b, 3128, 3) >= (0 - 1000000) ? b : b) :
         (let bh = dag_hash(b) in
          h_eq_saved(bh) == 1 ?
            (wr(bh, 3128, 3) >= (0 - 1000000) ? bh : bh) :
            ((wr(bh, 3120, rd(bh, 3120) + 1) + wr(bh, 3136, 1)) >= (0 - 1000000) ? bh : bh))));

effect(mmap)
fn run_case_step(b:int, c:int) -> int =
  rd(b, 3128) != 0 ? b :
    (let b1 = dag_generate(b) in
     let n = rd(b1, 3072) in
     let s0 = wr(b1, 3096, rd(b1, 3096) + n) + wr(b1, 3104, rd(b1, 3104) + rd(b1, 3080)) in
     let b2 = iterate(check_acyc_step, n, s0 >= (0 - 1000000) ? b1 : b1) in
     let b3 = dag_hash(b2) in
     let b4 = iterate(save_h_step, 8, b3) in
     let b5 = dag_hash(b4) in
     let e1 = h_eq_saved(b5) == 1 ? b5 : (wr(b5, 3128, 3) >= (0 - 1000000) ? b5 : b5) in
     let b6 = iterate(borrowed_step, n, e1) in
     let b7 = dag_hash(b6) in
     let e2 = h_eq_saved(b7) == 1 ? b7 : (wr(b7, 3128, 3) >= (0 - 1000000) ? b7 : b7) in
     let b8 = iterate(frozen_step, n, e2) in
     let b9 = dag_hash(b8) in
     let e3 = h_eq_saved(b9) == 1 ? b9 : (wr(b9, 3128, 3) >= (0 - 1000000) ? b9 : b9) in
     let s1 = wr(e3, 3136, 0) in
     iterate(owned_step, n, s1 >= (0 - 1000000) ? e3 : e3));

effect(write)
fn wb(fd:int, c:int) -> int = sys_write_byte(fd, c);

fn hex_ch(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

effect(mmap, write)
fn emit_hex_word(b:int, i:int) -> int =
  let v = rd(b, i * 8) in
  let w =
    wb(1, hex_ch(v >> 28)) + wb(1, hex_ch(v >> 24)) +
    wb(1, hex_ch(v >> 20)) + wb(1, hex_ch(v >> 16)) +
    wb(1, hex_ch(v >> 12)) + wb(1, hex_ch(v >> 8)) +
    wb(1, hex_ch(v >> 4)) + wb(1, hex_ch(v)) in
  w >= (0 - 1000000) ? b : b;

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
  idx < 0 ? b : (wb(1, buf_byte(b, 2200 + idx) & 255) >= (0 - 1000000) ? b : b);

effect(mmap, write)
fn emit_u64(b:int, v:int) -> int =
  v == 0 ? (wb(1, 48) >= (0 - 1000000) ? b : b) :
    (let s = wr(b, 192, 0) + wr(b, 208, v) in
     let b1 = iterate(u64_loop_step, 24, s >= (0 - 1000000) ? b : b) in
     iterate(emit_u64_digit, rd(b1, 192), b1));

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

effect(write)
fn emit_err_domain(dummy:int) -> int =
  wb(2,69)+wb(2,82)+wb(2,82)+wb(2,95)+wb(2,68)+wb(2,79)+wb(2,77)+wb(2,65)+wb(2,73)+wb(2,78)+wb(2,10);
effect(write)
fn emit_err_usage(dummy:int) -> int =
  wb(2,69)+wb(2,82)+wb(2,82)+wb(2,95)+wb(2,85)+wb(2,83)+wb(2,65)+wb(2,71)+wb(2,69)+wb(2,10);

effect(mmap, write, exit_group)
fn run_model(b:int, seed:int, cases:int, json_mode:int) -> int =
  let s = wr(b, 3088, seed) + wr(b, 3096, 0) + wr(b, 3104, 0) +
          wr(b, 3112, 0) + wr(b, 3120, 0) + wr(b, 3128, 0) in
  let b1 = iterate(run_case_step, cases, s >= (0 - 1000000) ? b : b) in
  rd(b1, 3128) != 0 ? sys_exit(3) :
    (json_mode == 1 ?
      (let w0 = wb(1,123)+wb(1,34)+wb(1,111)+wb(1,107)+wb(1,34)+wb(1,58)+wb(1,116)+wb(1,114)+wb(1,117)+wb(1,101)+wb(1,44)+wb(1,34)+wb(1,115)+wb(1,101)+wb(1,101)+wb(1,100)+wb(1,34)+wb(1,58) in
       let b2 = emit_u64(w0 >= (0 - 1000000) ? b1 : b1, seed) in
       let w1 = wb(1,44)+wb(1,34)+wb(1,99)+wb(1,97)+wb(1,115)+wb(1,101)+wb(1,115)+wb(1,34)+wb(1,58) in
       let b3 = emit_u64(w1 >= (0 - 1000000) ? b2 : b2, cases) in
       let w2 = wb(1,44)+wb(1,34)+wb(1,118)+wb(1,101)+wb(1,114)+wb(1,116)+wb(1,105)+wb(1,99)+wb(1,101)+wb(1,115)+wb(1,95)+wb(1,99)+wb(1,104)+wb(1,101)+wb(1,99)+wb(1,107)+wb(1,101)+wb(1,100)+wb(1,34)+wb(1,58) in
       let b4 = emit_u64(w2 >= (0 - 1000000) ? b3 : b3, rd(b3, 3096)) in
       let w3 = wb(1,44)+wb(1,34)+wb(1,97)+wb(1,108)+wb(1,105)+wb(1,97)+wb(1,115)+wb(1,95)+wb(1,101)+wb(1,100)+wb(1,103)+wb(1,101)+wb(1,115)+wb(1,95)+wb(1,99)+wb(1,104)+wb(1,101)+wb(1,99)+wb(1,107)+wb(1,101)+wb(1,100)+wb(1,34)+wb(1,58) in
       let b5 = emit_u64(w3 >= (0 - 1000000) ? b4 : b4, rd(b4, 3104)) in
       let w4 = wb(1,44)+wb(1,34)+wb(1,98)+wb(1,111)+wb(1,114)+wb(1,114)+wb(1,111)+wb(1,119)+wb(1,101)+wb(1,100)+wb(1,95)+wb(1,114)+wb(1,101)+wb(1,106)+wb(1,101)+wb(1,99)+wb(1,116)+wb(1,101)+wb(1,100)+wb(1,34)+wb(1,58) in
       let b6 = emit_u64(w4 >= (0 - 1000000) ? b5 : b5, rd(b5, 3112)) in
       let w5 = wb(1,44)+wb(1,34)+wb(1,111)+wb(1,119)+wb(1,110)+wb(1,101)+wb(1,100)+wb(1,95)+wb(1,119)+wb(1,114)+wb(1,105)+wb(1,116)+wb(1,101)+wb(1,115)+wb(1,95)+wb(1,118)+wb(1,101)+wb(1,114)+wb(1,105)+wb(1,102)+wb(1,105)+wb(1,101)+wb(1,100)+wb(1,34)+wb(1,58) in
       let b7 = emit_u64(w5 >= (0 - 1000000) ? b6 : b6, rd(b6, 3120)) in
       sys_exit((b7 + wb(1,125)+wb(1,10)) >= (0 - 1000000) ? 0 : 99)) :
      (let w0 = wb(1,80)+wb(1,65)+wb(1,83)+wb(1,83)+wb(1,32)+wb(1,99)+wb(1,97)+wb(1,115)+wb(1,101)+wb(1,115)+wb(1,61) in
       let b2 = emit_u64(w0 >= (0 - 1000000) ? b1 : b1, cases) in
       let w1 = wb(1,32)+wb(1,118)+wb(1,101)+wb(1,114)+wb(1,116)+wb(1,105)+wb(1,99)+wb(1,101)+wb(1,115)+wb(1,61) in
       let b3 = emit_u64(w1 >= (0 - 1000000) ? b2 : b2, rd(b2, 3096)) in
       let w2 = wb(1,32)+wb(1,97)+wb(1,108)+wb(1,105)+wb(1,97)+wb(1,115)+wb(1,95)+wb(1,101)+wb(1,100)+wb(1,103)+wb(1,101)+wb(1,115)+wb(1,61) in
       let b4 = emit_u64(w2 >= (0 - 1000000) ? b3 : b3, rd(b3, 3104)) in
       let w3 = wb(1,32)+wb(1,98)+wb(1,111)+wb(1,114)+wb(1,114)+wb(1,111)+wb(1,119)+wb(1,101)+wb(1,100)+wb(1,95)+wb(1,114)+wb(1,101)+wb(1,106)+wb(1,101)+wb(1,99)+wb(1,116)+wb(1,101)+wb(1,100)+wb(1,61) in
       let b5 = emit_u64(w3 >= (0 - 1000000) ? b4 : b4, rd(b4, 3112)) in
       let w4 = wb(1,32)+wb(1,111)+wb(1,119)+wb(1,110)+wb(1,101)+wb(1,100)+wb(1,95)+wb(1,119)+wb(1,114)+wb(1,105)+wb(1,116)+wb(1,101)+wb(1,115)+wb(1,61) in
       let b6 = emit_u64(w4 >= (0 - 1000000) ? b5 : b5, rd(b5, 3120)) in
       sys_exit((b6 + wb(1,10)) >= (0 - 1000000) ? 0 : 99)));

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai,0)==45 && cli_argv_byte(ai,1)==45 && cli_argv_byte(ai,2)==115 &&
  cli_argv_byte(ai,3)==101 && cli_argv_byte(ai,4)==108 && cli_argv_byte(ai,5)==102 &&
  cli_argv_byte(ai,6)==116 && cli_argv_byte(ai,7)==101 && cli_argv_byte(ai,8)==115 &&
  cli_argv_byte(ai,9)==116 && cli_argv_byte(ai,10)==0 ? 1 : 0;

fn is_json(ai:int) -> int =
  cli_argv_byte(ai,0)==45 && cli_argv_byte(ai,1)==45 && cli_argv_byte(ai,2)==106 &&
  cli_argv_byte(ai,3)==115 && cli_argv_byte(ai,4)==111 && cli_argv_byte(ai,5)==110 &&
  cli_argv_byte(ai,6)==0 ? 1 : 0;

fn is_run(ai:int) -> int =
  cli_argv_byte(ai,0)==45 && cli_argv_byte(ai,1)==45 && cli_argv_byte(ai,2)==114 &&
  cli_argv_byte(ai,3)==117 && cli_argv_byte(ai,4)==110 && cli_argv_byte(ai,5)==0 ? 1 : 0;

fn is_receipt(ai:int) -> int =
  cli_argv_byte(ai,0)==45 && cli_argv_byte(ai,1)==45 && cli_argv_byte(ai,2)==114 &&
  cli_argv_byte(ai,3)==101 && cli_argv_byte(ai,4)==99 && cli_argv_byte(ai,5)==101 &&
  cli_argv_byte(ai,6)==105 && cli_argv_byte(ai,7)==112 && cli_argv_byte(ai,8)==116 &&
  cli_argv_byte(ai,9)==0 ? 1 : 0;

effect(mmap, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  let b0 = sys_mmap_rw(16384) in
  let b = sha_init_k(b0) in
  (argc == 1 || (argc == 2 && is_selftest(1) == 1)) ? run_model(b, 1779033703, 256, 0) :
  ((argc == 2 && is_json(1) == 1) ? run_model(b, 1779033703, 256, 1) :
  ((argc == 4 && is_run(1) == 1) ?
    (let seed = parse_u32_arg(b, 2) in
     let cases = parse_u32_arg(b, 3) in
     (seed <= 0 || cases <= 0 || cases > 20000) ?
       sys_exit(emit_err_domain(0) >= (0 - 1000000) ? 2 : 99) :
       run_model(b, seed, cases, 1)) :
  ((argc == 3 && is_receipt(1) == 1) ?
    (let seed = parse_u32_arg(b, 2) in
     seed <= 0 ? sys_exit(emit_err_domain(0) >= (0 - 1000000) ? 2 : 99) :
       (let s = wr(b, 3088, seed) in
        let b1 = dag_generate(s >= (0 - 1000000) ? b : b) in
        let b2 = dag_hash(b1) in
        let b3 = iterate(emit_hex_word, 8, b2) in
        sys_exit((b3 + wb(1, 10)) >= (0 - 1000000) ? 0 : 99))) :
    sys_exit(emit_err_usage(0) >= (0 - 1000000) ? 2 : 99))));
