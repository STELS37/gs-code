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
    wr(b, 128, 0) + wr(b, 136, 0) + wr(b, 152, 0) + wr(b, 168, 0) in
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

fn is_hex_ch(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

fn hex_ch(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

effect(write)
fn wb(c:int) -> int = sys_write_byte(1, c);

effect(mmap, write)
fn emit_hex_word(b:int, i:int) -> int =
  let v = rd(b, i * 8) in
  let w =
    wb(hex_ch(v >> 28)) + wb(hex_ch(v >> 24)) +
    wb(hex_ch(v >> 20)) + wb(hex_ch(v >> 16)) +
    wb(hex_ch(v >> 12)) + wb(hex_ch(v >> 8)) +
    wb(hex_ch(v >> 4)) + wb(hex_ch(v)) in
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
  idx < 0 ? b : (wb(buf_byte(b, 2200 + idx) & 255) >= (0 - 1000000) ? b : b);

effect(mmap, write)
fn emit_u64(b:int, v:int) -> int =
  v == 0 ? (wb(48) >= (0 - 1000000) ? b : b) :
    (let s = wr(b, 192, 0) + wr(b, 208, v) in
     let b1 = iterate(u64_loop_step, 24, s >= (0 - 1000000) ? b : b) in
     iterate(emit_u64_digit, rd(b1, 192), b1));

effect(mmap)
fn feed_chunk_byte(b:int, i:int) -> int =
  let n = rd(b, 160) in
  i >= n ? b :
    (let ch0 = buf_byte(b, 4096 + i) & 255 in
     rd(b, 144) == 0 ? sha_push_byte(b, ch0) :
       (is_backup_skip(ch0) == 1 ? b :
         (let ch = (ch0 >= 65 && ch0 <= 90) ? (ch0 + 32) : ch0 in
          let s = wr(b, 168, rd(b, 168) + 1) in
          sha_push_byte(s >= (0 - 1000000) ? b : b, ch))));

effect(mmap, read)
fn read_chunk_step(b:int, i:int) -> int =
  rd(b, 152) != 0 ? b :
    (let n = sys_read(0, b + 4096, 4096) in
     n < 0 ? (wr(b, 152, 2) >= (0 - 1000000) ? b : b) :
     (n == 0 ? (wr(b, 152, 1) >= (0 - 1000000) ? b : b) :
       (let s = wr(b, 160, n) in iterate(feed_chunk_byte, n, s >= (0 - 1000000) ? b : b))));

effect(mmap)
fn feed_arg_step(b:int, i:int) -> int =
  rd(b, 152) != 0 ? b :
    (let ch0 = cli_argv_byte(2, i) in
     ch0 == 0 ? (wr(b, 152, 1) >= (0 - 1000000) ? b : b) :
       (rd(b, 144) == 0 ? sha_push_byte(b, ch0) :
         (is_backup_skip(ch0) == 1 ? b :
           (let ch = (ch0 >= 65 && ch0 <= 90) ? (ch0 + 32) : ch0 in
            let s = wr(b, 168, rd(b, 168) + 1) in
            sha_push_byte(s >= (0 - 1000000) ? b : b, ch)))));

effect(mmap)
fn s2_scan_salt(b:int, i:int) -> int =
  rd(b, 176) != 0 ? b :
    (let c = cli_argv_byte(2, 3 + i) in
     c == 58 ? (wr(b, 176, 1) >= (0 - 1000000) ? b : b) :
     (c == 0 || is_hex_ch(c) == 0 ? (wr(b, 176, 2) >= (0 - 1000000) ? b : b) :
       (wr(b, 184, rd(b, 184) + 1) >= (0 - 1000000) ? b : b)));

effect(mmap)
fn s2_scan_hash(b:int, i:int) -> int =
  rd(b, 176) != 0 ? b :
    (let base = 4 + rd(b, 184) in
     let c = cli_argv_byte(2, base + i) in
     c == 0 ? (wr(b, 176, 1) >= (0 - 1000000) ? b : b) :
     (c == 58 || is_hex_ch(c) == 0 ? (wr(b, 176, 2) >= (0 - 1000000) ? b : b) :
       (wr(b, 192, rd(b, 192) + 1) >= (0 - 1000000) ? b : b)));

effect(mmap)
fn verify_s2_arg(b:int) -> int =
  (cli_argv_byte(2, 0) != 115 || cli_argv_byte(2, 1) != 50 || cli_argv_byte(2, 2) != 58) ? 0 :
    (let s0 = wr(b, 176, 0) + wr(b, 184, 0) + wr(b, 192, 0) in
     let b1 = iterate(s2_scan_salt, 256, s0 >= (0 - 1000000) ? b : b) in
     let slen = rd(b1, 184) in
     (rd(b1, 176) != 1 || slen == 0 || (slen & 1) != 0) ? 0 :
       (let s1 = wr(b1, 176, 0) in
        let b2 = iterate(s2_scan_hash, 256, s1 >= (0 - 1000000) ? b1 : b1) in
        (rd(b2, 176) == 1 && rd(b2, 192) == 128) ? 1 : 0));

effect(write)
fn emit_ok_sha_hdr(dummy:int) -> int =
  wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(116)+wb(114)+wb(117)+wb(101)+wb(44)+
  wb(34)+wb(115)+wb(104)+wb(97)+wb(50)+wb(53)+wb(54)+wb(34)+wb(58)+wb(34);

effect(write)
fn emit_bytes_key(dummy:int) -> int =
  wb(34)+wb(44)+wb(34)+wb(98)+wb(121)+wb(116)+wb(101)+wb(115)+wb(34)+wb(58);

effect(write)
fn emit_norm_bytes_key(dummy:int) -> int =
  wb(34)+wb(44)+wb(34)+wb(110)+wb(111)+wb(114)+wb(109)+wb(95)+wb(98)+wb(121)+wb(116)+wb(101)+wb(115)+wb(34)+wb(58);

effect(write)
fn emit_err_invalid_args(dummy:int) -> int =
  wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(102)+wb(97)+wb(108)+wb(115)+wb(101)+wb(44)+
  wb(34)+wb(101)+wb(114)+wb(114)+wb(111)+wb(114)+wb(34)+wb(58)+wb(34)+
  wb(105)+wb(110)+wb(118)+wb(97)+wb(108)+wb(105)+wb(100)+wb(32)+wb(97)+wb(114)+wb(103)+wb(115)+
  wb(34)+wb(125)+wb(10);

effect(write)
fn emit_err_read(dummy:int) -> int =
  wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(102)+wb(97)+wb(108)+wb(115)+wb(101)+wb(44)+
  wb(34)+wb(101)+wb(114)+wb(114)+wb(111)+wb(114)+wb(34)+wb(58)+wb(34)+
  wb(114)+wb(101)+wb(97)+wb(100)+wb(32)+wb(102)+wb(97)+wb(105)+wb(108)+wb(101)+wb(100)+
  wb(34)+wb(125)+wb(10);

effect(mmap, read, write, exit_group)
fn run_stream(b:int, norm:int) -> int =
  let b0 = sha_reset(b) in
  let s = wr(b0, 144, norm) in
  let b1 = iterate(read_chunk_step, 4096, s >= (0 - 1000000) ? b0 : b0) in
  rd(b1, 152) == 2 ? sys_exit(emit_err_read(0) >= (0 - 1000000) ? 1 : 99) :
    (let cnt = norm == 1 ? rd(b1, 168) : rd(b1, 128) in
     let b2 = sha_final(b1) in
     let w0 = emit_ok_sha_hdr(0) in
     let b3 = iterate(emit_hex_word, 8, w0 >= (0 - 1000000) ? b2 : b2) in
     let w1 = norm == 1 ? emit_norm_bytes_key(0) : emit_bytes_key(0) in
     let b4 = emit_u64(w1 >= (0 - 1000000) ? b3 : b3, cnt) in
     sys_exit((b4 + wb(125)+wb(10)) >= (0 - 1000000) ? 0 : 99));

effect(mmap, write, exit_group)
fn run_arg(b:int, argc:int, norm:int) -> int =
  argc != 3 ? sys_exit(emit_err_invalid_args(0) >= (0 - 1000000) ? 1 : 99) :
    (let b0 = sha_reset(b) in
     let s = wr(b0, 144, norm) in
     let b1 = iterate(feed_arg_step, 4096, s >= (0 - 1000000) ? b0 : b0) in
     let cnt = norm == 1 ? rd(b1, 168) : rd(b1, 128) in
     let b2 = sha_final(b1) in
     let w0 = emit_ok_sha_hdr(0) in
     let b3 = iterate(emit_hex_word, 8, w0 >= (0 - 1000000) ? b2 : b2) in
     let w1 = norm == 1 ? emit_norm_bytes_key(0) : emit_bytes_key(0) in
     let b4 = emit_u64(w1 >= (0 - 1000000) ? b3 : b3, cnt) in
     sys_exit((b4 + wb(125)+wb(10)) >= (0 - 1000000) ? 0 : 99));

fn eq_prefix(ai:int, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  cli_argv_byte(ai,p)==a && cli_argv_byte(ai,p+1)==b && cli_argv_byte(ai,p+2)==c &&
  cli_argv_byte(ai,p+3)==d && cli_argv_byte(ai,p+4)==e && cli_argv_byte(ai,p+5)==f ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_prefix(ai,0,45,45,115,101,108,102)==1 &&
  cli_argv_byte(ai,6)==116 && cli_argv_byte(ai,7)==101 && cli_argv_byte(ai,8)==115 &&
  cli_argv_byte(ai,9)==116 && cli_argv_byte(ai,10)==0 ? 1 : 0;

fn is_sha256(ai:int) -> int =
  eq_prefix(ai,0,45,45,115,104,97,50)==1 &&
  cli_argv_byte(ai,6)==53 && cli_argv_byte(ai,7)==54 && cli_argv_byte(ai,8)==0 ? 1 : 0;

fn is_sha256_arg(ai:int) -> int =
  eq_prefix(ai,0,45,45,115,104,97,50)==1 &&
  eq_prefix(ai,6,53,54,45,97,114,103)==1 && cli_argv_byte(ai,12)==0 ? 1 : 0;

fn is_backup(ai:int) -> int =
  eq_prefix(ai,0,45,45,98,97,99,107)==1 &&
  eq_prefix(ai,6,117,112,45,104,97,115)==1 &&
  cli_argv_byte(ai,12)==104 && cli_argv_byte(ai,13)==0 ? 1 : 0;

fn is_backup_arg(ai:int) -> int =
  eq_prefix(ai,0,45,45,98,97,99,107)==1 &&
  eq_prefix(ai,6,117,112,45,104,97,115)==1 &&
  eq_prefix(ai,12,104,45,97,114,103,0)==1 ? 1 : 0;

fn is_verify_s2(ai:int) -> int =
  eq_prefix(ai,0,45,45,118,101,114,105)==1 &&
  eq_prefix(ai,6,102,121,45,115,50,45)==1 &&
  eq_prefix(ai,12,102,111,114,109,97,116)==1 && cli_argv_byte(ai,18)==0 ? 1 : 0;

effect(mmap, write, exit_group)
fn run_selftest(b:int) -> int =
  let b1 = sha_final(sha_push_byte(sha_push_byte(sha_push_byte(sha_reset(b), 97), 98), 99)) in
  let ok1 = (rd(b1, 0) == 3128432319 && rd(b1, 56) == 4060091821) ? 1 : 0 in
  let w = ok1 == 1 ?
    (wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(116)+wb(114)+wb(117)+wb(101)+wb(44)+
     wb(34)+wb(115)+wb(101)+wb(108)+wb(102)+wb(116)+wb(101)+wb(115)+wb(116)+wb(34)+wb(58)+wb(51)+wb(125)+wb(10)) :
    (wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(102)+wb(97)+wb(108)+wb(115)+wb(101)+wb(125)+wb(10)) in
  sys_exit(w < (0 - 1000000) ? 99 : (ok1 == 1 ? 0 : 1));

effect(mmap, write, exit_group)
fn run_verify_s2(b:int, argc:int) -> int =
  argc != 3 ? sys_exit(emit_err_invalid_args(0) >= (0 - 1000000) ? 1 : 99) :
    (verify_s2_arg(b) == 1 ?
      sys_exit((wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(116)+wb(114)+wb(117)+wb(101)+wb(44)+
        wb(34)+wb(102)+wb(111)+wb(114)+wb(109)+wb(97)+wb(116)+wb(34)+wb(58)+wb(34)+wb(115)+wb(50)+wb(34)+wb(125)+wb(10)) >= (0 - 1000000) ? 0 : 99) :
      sys_exit((wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(102)+wb(97)+wb(108)+wb(115)+wb(101)+wb(44)+
        wb(34)+wb(101)+wb(114)+wb(114)+wb(111)+wb(114)+wb(34)+wb(58)+wb(34)+
        wb(105)+wb(110)+wb(118)+wb(97)+wb(108)+wb(105)+wb(100)+wb(32)+wb(115)+wb(50)+wb(32)+
        wb(102)+wb(111)+wb(114)+wb(109)+wb(97)+wb(116)+wb(34)+wb(125)+wb(10)) >= (0 - 1000000) ? 1 : 99));

effect(mmap, read, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ?
    sys_exit((wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(102)+wb(97)+wb(108)+wb(115)+wb(101)+wb(44)+
      wb(34)+wb(101)+wb(114)+wb(114)+wb(111)+wb(114)+wb(34)+wb(58)+wb(34)+
      wb(109)+wb(105)+wb(115)+wb(115)+wb(105)+wb(110)+wb(103)+wb(32)+
      wb(99)+wb(111)+wb(109)+wb(109)+wb(97)+wb(110)+wb(100)+wb(34)+wb(125)+wb(10)) >= (0 - 1000000) ? 1 : 99) :
  let b0 = sys_mmap_rw(16384) in
  let b = sha_init_k(b0) in
  is_selftest(1) == 1 ? run_selftest(b) :
  (is_sha256(1) == 1 ? run_stream(b, 0) :
  (is_sha256_arg(1) == 1 ? run_arg(b, argc, 0) :
  (is_backup(1) == 1 ? run_stream(b, 1) :
  (is_backup_arg(1) == 1 ? run_arg(b, argc, 1) :
  (is_verify_s2(1) == 1 ? run_verify_s2(b, argc) :
    sys_exit((wb(123)+wb(34)+wb(111)+wb(107)+wb(34)+wb(58)+wb(102)+wb(97)+wb(108)+wb(115)+wb(101)+wb(44)+
      wb(34)+wb(101)+wb(114)+wb(114)+wb(111)+wb(114)+wb(34)+wb(58)+wb(34)+
      wb(117)+wb(110)+wb(107)+wb(110)+wb(111)+wb(119)+wb(110)+wb(32)+
      wb(99)+wb(111)+wb(109)+wb(109)+wb(97)+wb(110)+wb(100)+wb(34)+wb(125)+wb(10)) >= (0 - 1000000) ? 1 : 99))))));
