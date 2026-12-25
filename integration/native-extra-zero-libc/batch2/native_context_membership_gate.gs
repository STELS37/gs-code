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

fn hex_nib(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
  ((c >= 65 && c <= 70) ? (c - 55) : (0 - 1)));

fn hex_ch(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

effect(mmap)
fn parse_pin_step(b:int, i:int) -> int =
  rd(b, 176) != 0 ? b :
  (let c0 = cli_argv_byte(2, i * 2) in
   let c1 = cli_argv_byte(2, i * 2 + 1) in
   let h = hex_nib(c0) in
   let l = hex_nib(c1) in
   (h < 0 || l < 0) ? (wr(b, 176, 1) >= (0 - 1000000) ? b : b) :
     (buf_set_byte(b, 2048 + i, (h << 4) | l) >= (0 - 1000000) ? b : b));

effect(mmap)
fn parse_pin(b:int) -> int =
  let len_ok = cli_argv_byte(2, 64) == 0 ? 1 : 0 in
  let b0 = wr(b, 176, len_ok == 1 ? 0 : 1) in
  let b1 = len_ok == 1 ? iterate(parse_pin_step, 32, b0 >= (0 - 1000000) ? b : b) : (b0 >= (0 - 1000000) ? b : b) in
  rd(b1, 176) == 0 ? 1 : 0;

effect(mmap)
fn digest_eq_step(b:int, i:int) -> int =
  let v = rd(b, i * 8) in
  let d0 = ((v >> 24) & 255) ^ (buf_byte(b, 2048 + i * 4) & 255) in
  let d1 = ((v >> 16) & 255) ^ (buf_byte(b, 2048 + i * 4 + 1) & 255) in
  let d2 = ((v >> 8) & 255) ^ (buf_byte(b, 2048 + i * 4 + 2) & 255) in
  let d3 = (v & 255) ^ (buf_byte(b, 2048 + i * 4 + 3) & 255) in
  wr(b, 184, rd(b, 184) | d0 | d1 | d2 | d3) >= (0 - 1000000) ? b : b;

effect(mmap)
fn feed_chunk_byte(b:int, i:int) -> int =
  let n = rd(b, 160) in
  i >= n ? b : sha_push_byte(b, buf_byte(b, 4096 + i) & 255);

effect(mmap, read)
fn read_chunk_step(b:int, i:int) -> int =
  rd(b, 152) != 0 ? b :
    (let tot = rd(b, 128) in
     tot >= 4194304 ?
       (let n = sys_read(0, b + 4096, 1) in
        n == (0 - 4) ? b :
        (n > 0 ? (wr(b, 152, 2) >= (0 - 1000000) ? b : b) :
          (wr(b, 152, 1) >= (0 - 1000000) ? b : b))) :
       (let rem = 4194304 - tot in
        let want = rem < 4096 ? rem : 4096 in
        let n = sys_read(0, b + 4096, want) in
        n == (0 - 4) ? b :
        (n < 0 ? (wr(b, 152, 2) >= (0 - 1000000) ? b : b) :
        (n == 0 ? (wr(b, 152, 1) >= (0 - 1000000) ? b : b) :
          (let s = wr(b, 160, n) in iterate(feed_chunk_byte, n, s >= (0 - 1000000) ? b : b))))));

effect(write)
fn wb(fd:int, c:int) -> int = sys_write_byte(fd, c);

effect(mmap, write)
fn emit_u64_digit(b:int, i:int) -> int =
  let pos = rd(b, 192) in
  let idx = pos - 1 - i in
  idx < 0 ? b :
    (wb(rd(b, 200), buf_byte(b, 2200 + idx) & 255) >= (0 - 1000000) ? b : b);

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
fn emit_u64(b:int, fd:int, v:int) -> int =
  v == 0 ? (wb(fd, 48) >= (0 - 1000000) ? b : b) :
    (let s = wr(b, 192, 0) + wr(b, 200, fd) + wr(b, 208, v) in
     let b1 = iterate(u64_loop_step, 24, s >= (0 - 1000000) ? b : b) in
     iterate(emit_u64_digit, rd(b1, 192), b1));

effect(mmap, write)
fn emit_hex_word(b:int, i:int) -> int =
  let fd = rd(b, 200) in
  let v = rd(b, i * 8) in
  let w =
    wb(fd, hex_ch(v >> 28)) + wb(fd, hex_ch(v >> 24)) +
    wb(fd, hex_ch(v >> 20)) + wb(fd, hex_ch(v >> 16)) +
    wb(fd, hex_ch(v >> 12)) + wb(fd, hex_ch(v >> 8)) +
    wb(fd, hex_ch(v >> 4)) + wb(fd, hex_ch(v)) in
  w >= (0 - 1000000) ? b : b;

effect(write)
fn emit_sha256_prefix(fd:int) -> int =
  wb(fd, 44) + wb(fd, 34) + wb(fd, 115) + wb(fd, 104) + wb(fd, 97) + wb(fd, 50) +
  wb(fd, 53) + wb(fd, 54) + wb(fd, 34) + wb(fd, 58) + wb(fd, 34);

effect(write)
fn emit_err_usage(dummy:int) -> int =
  wb(2, 69) + wb(2, 82) + wb(2, 82) + wb(2, 58) +
  wb(2, 117) + wb(2, 115) + wb(2, 97) + wb(2, 103) + wb(2, 101) + wb(2, 10);

effect(write)
fn emit_err_pin(dummy:int) -> int =
  wb(2, 69) + wb(2, 82) + wb(2, 82) + wb(2, 58) +
  wb(2, 105) + wb(2, 110) + wb(2, 118) + wb(2, 97) + wb(2, 108) + wb(2, 105) + wb(2, 100) + wb(2, 95) +
  wb(2, 112) + wb(2, 105) + wb(2, 110) + wb(2, 95) +
  wb(2, 104) + wb(2, 101) + wb(2, 120) + wb(2, 10);

effect(write)
fn emit_err_limit(dummy:int) -> int =
  wb(2, 69) + wb(2, 82) + wb(2, 82) + wb(2, 58) +
  wb(2, 115) + wb(2, 116) + wb(2, 100) + wb(2, 105) + wb(2, 110) + wb(2, 95) +
  wb(2, 108) + wb(2, 105) + wb(2, 109) + wb(2, 105) + wb(2, 116) + wb(2, 10);

effect(write)
fn emit_ok_bytes_hdr(fd:int) -> int =
  wb(fd, 123) + wb(fd, 34) + wb(fd, 111) + wb(fd, 107) + wb(fd, 34) + wb(fd, 58) +
  wb(fd, 116) + wb(fd, 114) + wb(fd, 117) + wb(fd, 101) + wb(fd, 44) +
  wb(fd, 34) + wb(fd, 98) + wb(fd, 121) + wb(fd, 116) + wb(fd, 101) + wb(fd, 115) +
  wb(fd, 34) + wb(fd, 58);

effect(write)
fn emit_pin_ok_hdr(fd:int) -> int =
  wb(fd, 123) + wb(fd, 34) + wb(fd, 111) + wb(fd, 107) + wb(fd, 34) + wb(fd, 58) +
  wb(fd, 116) + wb(fd, 114) + wb(fd, 117) + wb(fd, 101) + wb(fd, 44) +
  wb(fd, 34) + wb(fd, 109) + wb(fd, 97) + wb(fd, 116) + wb(fd, 99) + wb(fd, 104) + wb(fd, 101) + wb(fd, 100) +
  wb(fd, 34) + wb(fd, 58) + wb(fd, 116) + wb(fd, 114) + wb(fd, 117) + wb(fd, 101) + wb(fd, 44) +
  wb(fd, 34) + wb(fd, 98) + wb(fd, 121) + wb(fd, 116) + wb(fd, 101) + wb(fd, 115) +
  wb(fd, 34) + wb(fd, 58);

effect(write)
fn emit_pin_fail_hdr(fd:int) -> int =
  wb(fd, 123) + wb(fd, 34) + wb(fd, 111) + wb(fd, 107) + wb(fd, 34) + wb(fd, 58) +
  wb(fd, 102) + wb(fd, 97) + wb(fd, 108) + wb(fd, 115) + wb(fd, 101) + wb(fd, 44) +
  wb(fd, 34) + wb(fd, 109) + wb(fd, 97) + wb(fd, 116) + wb(fd, 99) + wb(fd, 104) + wb(fd, 101) + wb(fd, 100) +
  wb(fd, 34) + wb(fd, 58) + wb(fd, 102) + wb(fd, 97) + wb(fd, 108) + wb(fd, 115) + wb(fd, 101) + wb(fd, 44) +
  wb(fd, 34) + wb(fd, 98) + wb(fd, 121) + wb(fd, 116) + wb(fd, 101) + wb(fd, 115) +
  wb(fd, 34) + wb(fd, 58);

fn is_hash_arg(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 104 && cli_argv_byte(ai, 3) == 97 &&
  cli_argv_byte(ai, 4) == 115 && cli_argv_byte(ai, 5) == 104 &&
  cli_argv_byte(ai, 6) == 0 ? 1 : 0;

fn is_pin_arg(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 112 && cli_argv_byte(ai, 3) == 105 &&
  cli_argv_byte(ai, 4) == 110 && cli_argv_byte(ai, 5) == 0 ? 1 : 0;

effect(mmap, read, write, exit_group)
fn run_gate(b:int, check_pin:int) -> int =
  let b0 = sha_reset(b) in
  let b1 = iterate(read_chunk_step, 1050, b0) in
  rd(b1, 152) == 2 ? sys_exit(emit_err_limit(0) >= (0 - 1000000) ? 2 : 99) :
    (let total = rd(b1, 128) in
     let b2 = sha_final(b1) in
     check_pin == 0 ?
       (let w0 = emit_ok_bytes_hdr(1) in
        let b3 = emit_u64(w0 >= (0 - 1000000) ? b2 : b2, 1, total) in
        let w1 = emit_sha256_prefix(1) + wr(b3, 200, 1) in
        let b4 = iterate(emit_hex_word, 8, w1 >= (0 - 1000000) ? b3 : b3) in
        let w2 = wb(1, 34) + wb(1, 125) + wb(1, 10) in
        sys_exit((b4 + w2) >= (0 - 1000000) ? 0 : 99)) :
       (let s0 = wr(b2, 184, 0) in
        let b3 = iterate(digest_eq_step, 8, s0 >= (0 - 1000000) ? b2 : b2) in
        let matched = rd(b3, 184) == 0 ? 1 : 0 in
        let fd = matched == 1 ? 1 : 2 in
        let w0 = matched == 1 ? emit_pin_ok_hdr(fd) : emit_pin_fail_hdr(fd) in
        let b4 = emit_u64(w0 >= (0 - 1000000) ? b3 : b3, fd, total) in
        let w1 = emit_sha256_prefix(fd) + wr(b4, 200, fd) in
        let b5 = iterate(emit_hex_word, 8, w1 >= (0 - 1000000) ? b4 : b4) in
        let w2 = wb(fd, 34) + wb(fd, 125) + wb(fd, 10) in
        sys_exit((b5 + w2) >= (0 - 1000000) ? (matched == 1 ? 0 : 3) : 99)));

effect(mmap, read, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  let b0 = sys_mmap_rw(16384) in
  let b = sha_init_k(b0) in
  (argc == 1 || (argc == 2 && is_hash_arg(1) == 1)) ? run_gate(b, 0) :
  ((argc == 3 && is_pin_arg(1) == 1) ?
    (parse_pin(b) == 1 ? run_gate(b, 1) : sys_exit(emit_err_pin(0) >= (0 - 1000000) ? 2 : 99)) :
    sys_exit(emit_err_usage(0) >= (0 - 1000000) ? 2 : 99));
