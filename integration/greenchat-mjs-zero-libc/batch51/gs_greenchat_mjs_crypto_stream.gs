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
    wr(b, 128, 0) + wr(b, 136, 0) + wr(b, 152, 0) in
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

fn is_backup_skip(ch:int) -> int =
  (ch == 45 || ch == 32 || ch == 9 || ch == 13 || ch == 10 || ch == 11 || ch == 12) ? 1 : 0;

effect(mmap)
fn feed_chunk_byte(b:int, i:int) -> int =
  let n = rd(b, 160) in
  i >= n ? b :
    (let ch0 = buf_byte(b, 4096 + i) & 255 in
     let norm = rd(b, 144) in
     norm == 0 ? sha_push_byte(b, ch0) :
       (is_backup_skip(ch0) == 1 ? b :
         (let ch = (ch0 >= 65 && ch0 <= 90) ? (ch0 + 32) : ch0 in
          sha_push_byte(b, ch))));

effect(mmap, read)
fn read_chunk_step(b:int, i:int) -> int =
  rd(b, 152) != 0 ? b :
    (let n = sys_read(0, b + 4096, 4096) in
     n <= 0 ? (wr(b, 152, 1) >= (0 - 1000000) ? b : b) :
       (let s = wr(b, 160, n) in iterate(feed_chunk_byte, n, s >= (0 - 1000000) ? b : b)));

fn hex_ch(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

effect(mmap, write)
fn emit_hex_word(b:int, i:int) -> int =
  let v = rd(b, i * 8) in
  let w =
    sys_write_byte(1, hex_ch(v >> 28)) + sys_write_byte(1, hex_ch(v >> 24)) +
    sys_write_byte(1, hex_ch(v >> 20)) + sys_write_byte(1, hex_ch(v >> 16)) +
    sys_write_byte(1, hex_ch(v >> 12)) + sys_write_byte(1, hex_ch(v >> 8)) +
    sys_write_byte(1, hex_ch(v >> 4)) + sys_write_byte(1, hex_ch(v)) in
  w >= (0 - 1000000) ? b : b;

effect(mmap, write)
fn emit_hash_nl(b:int) -> int =
  let b1 = iterate(emit_hex_word, 8, b) in
  sys_write_byte(1, 10) >= (0 - 1000000) ? b1 : b1;

fn eq_u64_prefix(ai:int, pos:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  cli_argv_byte(ai, pos) == a &&
  cli_argv_byte(ai, pos + 1) == b &&
  cli_argv_byte(ai, pos + 2) == c &&
  cli_argv_byte(ai, pos + 3) == d &&
  cli_argv_byte(ai, pos + 4) == e &&
  cli_argv_byte(ai, pos + 5) == f &&
  cli_argv_byte(ai, pos + 6) == g &&
  cli_argv_byte(ai, pos + 7) == h ? 1 : 0;

fn is_selftest_arg(ai:int) -> int =
  eq_u64_prefix(ai, 0, 45, 45, 115, 101, 108, 102, 116, 101) == 1 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 && cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_sha256_stdin_arg(ai:int) -> int =
  eq_u64_prefix(ai, 0, 45, 45, 115, 104, 97, 50, 53, 54) == 1 &&
  cli_argv_byte(ai, 8) == 45 && cli_argv_byte(ai, 9) == 115 && cli_argv_byte(ai, 10) == 116 &&
  cli_argv_byte(ai, 11) == 100 && cli_argv_byte(ai, 12) == 105 && cli_argv_byte(ai, 13) == 110 &&
  cli_argv_byte(ai, 14) == 0 ? 1 : 0;

fn is_backup_stdin_arg(ai:int) -> int =
  eq_u64_prefix(ai, 0, 45, 45, 98, 97, 99, 107, 117, 112) == 1 &&
  eq_u64_prefix(ai, 8, 45, 115, 104, 97, 50, 53, 54, 45) == 1 &&
  cli_argv_byte(ai, 16) == 115 && cli_argv_byte(ai, 17) == 116 && cli_argv_byte(ai, 18) == 100 &&
  cli_argv_byte(ai, 19) == 105 && cli_argv_byte(ai, 20) == 110 && cli_argv_byte(ai, 21) == 0 ? 1 : 0;

effect(mmap)
fn hash_eq_h01(b:int, h0:int, h1:int, h2:int, h3:int, h4:int, h5:int, h6:int, h7:int) -> int =
  rd(b, 0) == h0 && rd(b, 8) == h1 && rd(b, 16) == h2 && rd(b, 24) == h3 &&
  rd(b, 32) == h4 && rd(b, 40) == h5 && rd(b, 48) == h6 && rd(b, 56) == h7 ? 1 : 0;

effect(mmap)
fn feed_nist3_byte(b:int, i:int) -> int =
  let g = i / 4 in
  let r = i & 3 in
  let ch = 97 + g + r in
  sha_push_byte(b, ch);

effect(mmap, write, exit_group)
fn run_selftest(b:int) -> int =
  let b1 = sha_final(sha_reset(b)) in
  let ok1 = hash_eq_h01(b1, 3820012610, 2566659092, 2600203464, 2574235940, 665731556, 1687917388, 2761267483, 2018687061) in
  let b2 = sha_final(sha_push_byte(sha_push_byte(sha_push_byte(sha_reset(b1), 97), 98), 99)) in
  let ok2 = hash_eq_h01(b2, 3128432319, 2399260650, 1094795486, 1571693091, 2953011619, 2518121116, 3021012833, 4060091821) in
  let b3 = sha_final(iterate(feed_nist3_byte, 56, sha_reset(b2))) in
  let ok3 = hash_eq_h01(b3, 613247585, 3523623096, 3854575251, 205414457, 2738676825, 1694441831, 4142722516, 433784513) in
  let all_ok = (ok1 + ok2 + ok3 == 3) ? 1 : 0 in
  let w = all_ok == 1 ?
    (sys_write_byte(1, 83) + sys_write_byte(1, 69) + sys_write_byte(1, 76) + sys_write_byte(1, 70) +
     sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 83) + sys_write_byte(1, 84) +
     sys_write_byte(1, 95) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 61) +
     sys_write_byte(1, 51) + sys_write_byte(1, 47) + sys_write_byte(1, 51) + sys_write_byte(1, 10)) :
    (sys_write_byte(2, 83) + sys_write_byte(2, 69) + sys_write_byte(2, 76) + sys_write_byte(2, 70) +
     sys_write_byte(2, 84) + sys_write_byte(2, 69) + sys_write_byte(2, 83) + sys_write_byte(2, 84) +
     sys_write_byte(2, 95) + sys_write_byte(2, 70) + sys_write_byte(2, 65) + sys_write_byte(2, 73) +
     sys_write_byte(2, 76) + sys_write_byte(2, 10)) in
  sys_exit(w < (0 - 1000000) ? 99 : (all_ok == 1 ? 0 : 1));

effect(mmap, read, write, exit_group)
fn run_stream(b:int, norm:int) -> int =
  let b0 = sha_reset(b) in
  let s0 = wr(b0, 144, norm) in
  let b1 = iterate(read_chunk_step, 4096, s0 >= (0 - 1000000) ? b0 : b0) in
  let b2 = sha_final(b1) in
  let b3 = emit_hash_nl(b2) in
  sys_exit(b3 >= (0 - 1000000) ? 0 : 99);

effect(mmap, read, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(2) :
  let b0 = sys_mmap_rw(16384) in
  let b = sha_init_k(b0) in
  is_selftest_arg(1) == 1 ? run_selftest(b) :
  (is_sha256_stdin_arg(1) == 1 ? run_stream(b, 0) :
  (is_backup_stdin_arg(1) == 1 ? run_stream(b, 1) : sys_exit(2)));
