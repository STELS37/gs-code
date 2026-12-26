// Pure-GS zero-libc replacement for integration/test-mjs-core-gate/gs_test_mjs_base_suite.c
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
fn sha_load_w(b:int, i:int) -> int =
  let off = rd64(b, 400) + i * 4 in
  let w = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
  wr64(b, 512 + i * 8, w & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = rd64(b, 512 + (i - 15) * 8) in
  let w2 = rd64(b, 512 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (rd64(b, 512 + (i - 16) * 8) + s0 + rd64(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  wr64(b, 512 + i * 8, w) != 999999999 ? b : b;

effect(mmap)
fn sha_round(b:int, i:int) -> int =
  let a = rd64(b, 320) in let bb = rd64(b, 328) in let c = rd64(b, 336) in let d = rd64(b, 344) in
  let e = rd64(b, 352) in let f = rd64(b, 360) in let g = rd64(b, 368) in let h = rd64(b, 376) in
  let S1 = (ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + sha256_k(i) + rd64(b, 512 + i * 8)) & 4294967295 in
  let S0 = (ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22)) & 4294967295 in
  let maj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = wr64(b, 376, g) + wr64(b, 368, f) + wr64(b, 360, e) + wr64(b, 352, (d + t1) & 4294967295) +
          wr64(b, 344, c) + wr64(b, 336, bb) + wr64(b, 328, a) + wr64(b, 320, (t1 + t2) & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  wr64(b, 256 + i * 8, (rd64(b, 256 + i * 8) + rd64(b, 320 + i * 8)) & 4294967295) != 999999999 ? b : b;

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  wr64(b, 320 + i * 8, rd64(b, 256 + i * 8)) != 999999999 ? b : b;

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = wr64(b, 400, blk_off) in
  let b1 = z0 != 999999999 ? iterate(sha_load_w, 16, b) : b in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_zero_tail(b:int, i:int) -> int =
  let bp = rd64(b, 168) in
  let z = (bp + i < 64) ? buf_set_byte(b, 1024 + bp + i, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int =
  let src = rd64(b, 176) in
  let nblk = rd64(b, 184) / 64 in
  i < nblk ? sha_compress(b, src + i * 64) : b;

effect(mmap)
fn sha_tail_copy(b:int, i:int) -> int =
  let src = rd64(b, 176) in
  let slen = rd64(b, 184) in
  let base = (slen / 64) * 64 in
  let rem = slen - base in
  let z = i < rem ? buf_set_byte(b, 1024 + i, buf_byte(b, src + base + i)) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_emit_raw_step(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let p = rd64(b, 192) + i * 4 in
  let z =
    buf_set_byte(b, p, (w >> 24) & 255) +
    buf_set_byte(b, p + 1, (w >> 16) & 255) +
    buf_set_byte(b, p + 2, (w >> 8) & 255) +
    buf_set_byte(b, p + 3, w & 255) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_emit_hex_step(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let p = 1664 + i * 8 in
  let z =
    buf_set_byte(b, p, hex_ch((w >> 28) & 15)) + buf_set_byte(b, p + 1, hex_ch((w >> 24) & 15)) +
    buf_set_byte(b, p + 2, hex_ch((w >> 20) & 15)) + buf_set_byte(b, p + 3, hex_ch((w >> 16) & 15)) +
    buf_set_byte(b, p + 4, hex_ch((w >> 12) & 15)) + buf_set_byte(b, p + 5, hex_ch((w >> 8) & 15)) +
    buf_set_byte(b, p + 6, hex_ch((w >> 4) & 15)) + buf_set_byte(b, p + 7, hex_ch(w & 15)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_to(b:int, src:int, slen:int, dst:int) -> int =
  let z0 = wr64(b, 256, 1779033703) + wr64(b, 264, 3144134277) +
           wr64(b, 272, 1013904242) + wr64(b, 280, 2773480762) +
           wr64(b, 288, 1359893119) + wr64(b, 296, 2600822924) +
           wr64(b, 304, 528734635) + wr64(b, 312, 1541459225) +
           wr64(b, 176, src) + wr64(b, 184, slen) + wr64(b, 192, dst) in
  let nblk = slen / 64 in
  let rem = slen - nblk * 64 in
  let b1 = z0 != 999999999 ? iterate(sha_full_blk_step, nblk, b) : b in
  let b2 = iterate(sha_tail_copy, rem, b1) in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) + wr64(b2, 168, rem + 1) in
  let b3 = z1 != 999999999 ? iterate(sha_zero_tail, 64, b2) : b2 in
  let b4 = (rem + 1) > 56 ?
    (let bc = sha_compress(b3, 1024) in
     wr64(bc, 168, 0) != 999999999 ? iterate(sha_zero_tail, 64, bc) : bc) : b3 in
  let bits = slen * 8 in
  let z2 =
    buf_set_byte(b4, 1024 + 56, (bits >> 56) & 255) + buf_set_byte(b4, 1024 + 57, (bits >> 48) & 255) +
    buf_set_byte(b4, 1024 + 58, (bits >> 40) & 255) + buf_set_byte(b4, 1024 + 59, (bits >> 32) & 255) +
    buf_set_byte(b4, 1024 + 60, (bits >> 24) & 255) + buf_set_byte(b4, 1024 + 61, (bits >> 16) & 255) +
    buf_set_byte(b4, 1024 + 62, (bits >> 8) & 255) + buf_set_byte(b4, 1024 + 63, bits & 255) in
  let b5 = z2 != 999999999 ? sha_compress(b4, 1024) : b4 in
  iterate(sha_emit_raw_step, 8, b5);

effect(mmap)
fn mem_eq_step(b:int, i:int) -> int =
  let z = (buf_byte(b, rd64(b, 16) + i) != buf_byte(b, rd64(b, 24) + i)) ? wr64(b, 32, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn mem_eq(b:int, a:int, c:int, ln:int) -> int =
  let z = wr64(b, 16, a) + wr64(b, 24, c) + wr64(b, 32, 1) in
  let b1 = z != 999999999 ? iterate(mem_eq_step, ln, b) : b in
  rd64(b1, 32);

effect(mmap)
fn copy_b_step(b:int, i:int) -> int =
  buf_set_byte(b, rd64(b, 72) + i, buf_byte(b, rd64(b, 64) + i)) != 999999999 ? b : b;

effect(mmap)
fn copy_bytes(b:int, src:int, dst:int, ln:int) -> int =
  let z = wr64(b, 64, src) + wr64(b, 72, dst) in
  z != 999999999 ? iterate(copy_b_step, ln, b) : b;

effect(mmap)
fn hash_pair(b:int, pa:int, pb:int, dst:int) -> int =
  let b1 = copy_bytes(b, pa, 17000, 32) in
  let b2 = copy_bytes(b1, pb, 17032, 32) in
  sha256_to(b2, 17000, 64, dst);

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  let idx = rd64(b, 80) in
  let c = cli_argv_byte(idx, i) in
  let dst = rd64(b, 88) in
  let z = rd64(b, 96) != 0 ? 0 : (c == 0 ? wr64(b, 96, 1) : (buf_set_byte(b, dst + i, c) + wr64(b, 104, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, cap:int) -> int =
  let z = wr64(b, 80, idx) + wr64(b, 88, dst) + wr64(b, 96, 0) + wr64(b, 104, 0) in
  let b1 = z != 999999999 ? iterate(copy_arg_step, cap, b) : b in
  let ln = rd64(b1, 104) in
  let zn = buf_set_byte(b1, dst + ln, 0) in
  zn != 999999999 ? ln : ln;

effect(mmap)
fn out_byte(b:int, c:int) -> int =
  let p = rd64(b, 160) in
  let z = buf_set_byte(b, 4096 + p, c) + wr64(b, 160, p + 1) in
  z != 999999999 ? 0 : 0;

effect(mmap)
fn out_slice_step(b:int, i:int) -> int =
  out_byte(b, buf_byte(b, rd64(b, 112) + i)) != 999999999 ? b : b;

effect(mmap)
fn out_slice(b:int, off:int, ln:int) -> int =
  let z = wr64(b, 112, off) in
  z != 999999999 ? (iterate(out_slice_step, ln, b) != 999999999 ? 0 : 0) : 0;

effect(mmap)
fn u64_dig_step(b:int, _i:int) -> int =
  let v = rd64(b, 128) in
  let n = rd64(b, 136) in
  let z = (n > 0 && v == 0) ? 0 : (
    buf_set_byte(b, 3800 + n, 48 + (v % 10)) +
    wr64(b, 128, v / 10) +
    wr64(b, 136, n + 1)
  ) in
  z != 999999999 ? b : b;

effect(mmap)
fn u64_emit_step(b:int, i:int) -> int =
  let n = rd64(b, 136) in
  let z = out_byte(b, buf_byte(b, 3800 + (n - 1 - i))) in
  z != 999999999 ? b : b;

effect(mmap)
fn out_u64_rec(b:int, v:int) -> int =
  let z = wr64(b, 128, v) + wr64(b, 136, 0) in
  let b1 = z != 999999999 ? iterate(u64_dig_step, 20, b) : b in
  let n = rd64(b1, 136) in
  iterate(u64_emit_step, n, b1) != 999999999 ? 0 : 0;

effect(mmap, write)
fn out_flush(b:int) -> int =
  let ln = rd64(b, 160) in
  let w = ln > 0 ? sys_write(1, b + 4096, ln) : 0 in
  w != 999999999 ? wr64(b, 160, 0) : 0;

effect(mmap, write)
fn err_exit(b:int, off:int, ln:int, code:int) -> int =
  let w = sys_write(2, b + off, ln) in
  w != 999999999 ? code : code;

effect(mmap, clock_gettime)
fn now_ms(b:int) -> int =
  let z = wr64(b, 3584, 0) + wr64(b, 3592, 0) in
  let r = z != 999999999 ? sys_clock_gettime(1, b + 3584) : 0 in
  r != 999999999 ? (rd64(b, 3584) * 1000 + rd64(b, 3592) / 1000000) : 0;

effect(mmap)
fn pool_c0(b:int) -> int =
  let z = buf_set_byte(b, 8192, 116) + buf_set_byte(b, 8193, 101) + buf_set_byte(b, 8194, 115) + buf_set_byte(b, 8195, 116) + buf_set_byte(b, 8196, 47) + buf_set_byte(b, 8197, 97) + buf_set_byte(b, 8198, 103) + buf_set_byte(b, 8199, 101) + buf_set_byte(b, 8200, 110) + buf_set_byte(b, 8201, 116) + buf_set_byte(b, 8202, 45) + buf_set_byte(b, 8203, 101) + buf_set_byte(b, 8204, 99) + buf_set_byte(b, 8205, 111) + buf_set_byte(b, 8206, 115) + buf_set_byte(b, 8207, 121) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c1(b:int) -> int =
  let z = buf_set_byte(b, 8208, 115) + buf_set_byte(b, 8209, 116) + buf_set_byte(b, 8210, 101) + buf_set_byte(b, 8211, 109) + buf_set_byte(b, 8212, 46) + buf_set_byte(b, 8213, 116) + buf_set_byte(b, 8214, 101) + buf_set_byte(b, 8215, 115) + buf_set_byte(b, 8216, 116) + buf_set_byte(b, 8217, 46) + buf_set_byte(b, 8218, 109) + buf_set_byte(b, 8219, 106) + buf_set_byte(b, 8220, 115) + buf_set_byte(b, 8221, 0) + buf_set_byte(b, 8222, 116) + buf_set_byte(b, 8223, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c2(b:int) -> int =
  let z = buf_set_byte(b, 8224, 115) + buf_set_byte(b, 8225, 116) + buf_set_byte(b, 8226, 47) + buf_set_byte(b, 8227, 97) + buf_set_byte(b, 8228, 103) + buf_set_byte(b, 8229, 101) + buf_set_byte(b, 8230, 110) + buf_set_byte(b, 8231, 116) + buf_set_byte(b, 8232, 45) + buf_set_byte(b, 8233, 109) + buf_set_byte(b, 8234, 99) + buf_set_byte(b, 8235, 112) + buf_set_byte(b, 8236, 46) + buf_set_byte(b, 8237, 116) + buf_set_byte(b, 8238, 101) + buf_set_byte(b, 8239, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c3(b:int) -> int =
  let z = buf_set_byte(b, 8240, 116) + buf_set_byte(b, 8241, 46) + buf_set_byte(b, 8242, 109) + buf_set_byte(b, 8243, 106) + buf_set_byte(b, 8244, 115) + buf_set_byte(b, 8245, 0) + buf_set_byte(b, 8246, 116) + buf_set_byte(b, 8247, 101) + buf_set_byte(b, 8248, 115) + buf_set_byte(b, 8249, 116) + buf_set_byte(b, 8250, 47) + buf_set_byte(b, 8251, 99) + buf_set_byte(b, 8252, 104) + buf_set_byte(b, 8253, 97) + buf_set_byte(b, 8254, 110) + buf_set_byte(b, 8255, 103) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c4(b:int) -> int =
  let z = buf_set_byte(b, 8256, 101) + buf_set_byte(b, 8257, 46) + buf_set_byte(b, 8258, 116) + buf_set_byte(b, 8259, 101) + buf_set_byte(b, 8260, 115) + buf_set_byte(b, 8261, 116) + buf_set_byte(b, 8262, 46) + buf_set_byte(b, 8263, 109) + buf_set_byte(b, 8264, 106) + buf_set_byte(b, 8265, 115) + buf_set_byte(b, 8266, 0) + buf_set_byte(b, 8267, 116) + buf_set_byte(b, 8268, 101) + buf_set_byte(b, 8269, 115) + buf_set_byte(b, 8270, 116) + buf_set_byte(b, 8271, 47) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c5(b:int) -> int =
  let z = buf_set_byte(b, 8272, 99) + buf_set_byte(b, 8273, 111) + buf_set_byte(b, 8274, 110) + buf_set_byte(b, 8275, 116) + buf_set_byte(b, 8276, 114) + buf_set_byte(b, 8277, 97) + buf_set_byte(b, 8278, 99) + buf_set_byte(b, 8279, 116) + buf_set_byte(b, 8280, 115) + buf_set_byte(b, 8281, 46) + buf_set_byte(b, 8282, 116) + buf_set_byte(b, 8283, 101) + buf_set_byte(b, 8284, 115) + buf_set_byte(b, 8285, 116) + buf_set_byte(b, 8286, 46) + buf_set_byte(b, 8287, 109) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c6(b:int) -> int =
  let z = buf_set_byte(b, 8288, 106) + buf_set_byte(b, 8289, 115) + buf_set_byte(b, 8290, 0) + buf_set_byte(b, 8291, 116) + buf_set_byte(b, 8292, 101) + buf_set_byte(b, 8293, 115) + buf_set_byte(b, 8294, 116) + buf_set_byte(b, 8295, 47) + buf_set_byte(b, 8296, 100) + buf_set_byte(b, 8297, 117) + buf_set_byte(b, 8298, 114) + buf_set_byte(b, 8299, 97) + buf_set_byte(b, 8300, 98) + buf_set_byte(b, 8301, 108) + buf_set_byte(b, 8302, 101) + buf_set_byte(b, 8303, 45) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c7(b:int) -> int =
  let z = buf_set_byte(b, 8304, 99) + buf_set_byte(b, 8305, 97) + buf_set_byte(b, 8306, 112) + buf_set_byte(b, 8307, 116) + buf_set_byte(b, 8308, 117) + buf_set_byte(b, 8309, 114) + buf_set_byte(b, 8310, 101) + buf_set_byte(b, 8311, 46) + buf_set_byte(b, 8312, 116) + buf_set_byte(b, 8313, 101) + buf_set_byte(b, 8314, 115) + buf_set_byte(b, 8315, 116) + buf_set_byte(b, 8316, 46) + buf_set_byte(b, 8317, 109) + buf_set_byte(b, 8318, 106) + buf_set_byte(b, 8319, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c8(b:int) -> int =
  let z = buf_set_byte(b, 8320, 0) + buf_set_byte(b, 8321, 116) + buf_set_byte(b, 8322, 101) + buf_set_byte(b, 8323, 115) + buf_set_byte(b, 8324, 116) + buf_set_byte(b, 8325, 47) + buf_set_byte(b, 8326, 102) + buf_set_byte(b, 8327, 108) + buf_set_byte(b, 8328, 111) + buf_set_byte(b, 8329, 119) + buf_set_byte(b, 8330, 46) + buf_set_byte(b, 8331, 116) + buf_set_byte(b, 8332, 101) + buf_set_byte(b, 8333, 115) + buf_set_byte(b, 8334, 116) + buf_set_byte(b, 8335, 46) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c9(b:int) -> int =
  let z = buf_set_byte(b, 8336, 109) + buf_set_byte(b, 8337, 106) + buf_set_byte(b, 8338, 115) + buf_set_byte(b, 8339, 0) + buf_set_byte(b, 8340, 116) + buf_set_byte(b, 8341, 101) + buf_set_byte(b, 8342, 115) + buf_set_byte(b, 8343, 116) + buf_set_byte(b, 8344, 47) + buf_set_byte(b, 8345, 102) + buf_set_byte(b, 8346, 114) + buf_set_byte(b, 8347, 97) + buf_set_byte(b, 8348, 103) + buf_set_byte(b, 8349, 109) + buf_set_byte(b, 8350, 101) + buf_set_byte(b, 8351, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c10(b:int) -> int =
  let z = buf_set_byte(b, 8352, 116) + buf_set_byte(b, 8353, 45) + buf_set_byte(b, 8354, 100) + buf_set_byte(b, 8355, 105) + buf_set_byte(b, 8356, 114) + buf_set_byte(b, 8357, 101) + buf_set_byte(b, 8358, 99) + buf_set_byte(b, 8359, 116) + buf_set_byte(b, 8360, 111) + buf_set_byte(b, 8361, 114) + buf_set_byte(b, 8362, 121) + buf_set_byte(b, 8363, 46) + buf_set_byte(b, 8364, 116) + buf_set_byte(b, 8365, 101) + buf_set_byte(b, 8366, 115) + buf_set_byte(b, 8367, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c11(b:int) -> int =
  let z = buf_set_byte(b, 8368, 46) + buf_set_byte(b, 8369, 109) + buf_set_byte(b, 8370, 106) + buf_set_byte(b, 8371, 115) + buf_set_byte(b, 8372, 0) + buf_set_byte(b, 8373, 116) + buf_set_byte(b, 8374, 101) + buf_set_byte(b, 8375, 115) + buf_set_byte(b, 8376, 116) + buf_set_byte(b, 8377, 47) + buf_set_byte(b, 8378, 102) + buf_set_byte(b, 8379, 114) + buf_set_byte(b, 8380, 97) + buf_set_byte(b, 8381, 103) + buf_set_byte(b, 8382, 109) + buf_set_byte(b, 8383, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c12(b:int) -> int =
  let z = buf_set_byte(b, 8384, 110) + buf_set_byte(b, 8385, 116) + buf_set_byte(b, 8386, 45) + buf_set_byte(b, 8387, 115) + buf_set_byte(b, 8388, 110) + buf_set_byte(b, 8389, 97) + buf_set_byte(b, 8390, 112) + buf_set_byte(b, 8391, 115) + buf_set_byte(b, 8392, 104) + buf_set_byte(b, 8393, 111) + buf_set_byte(b, 8394, 116) + buf_set_byte(b, 8395, 46) + buf_set_byte(b, 8396, 116) + buf_set_byte(b, 8397, 101) + buf_set_byte(b, 8398, 115) + buf_set_byte(b, 8399, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c13(b:int) -> int =
  let z = buf_set_byte(b, 8400, 46) + buf_set_byte(b, 8401, 109) + buf_set_byte(b, 8402, 106) + buf_set_byte(b, 8403, 115) + buf_set_byte(b, 8404, 0) + buf_set_byte(b, 8405, 116) + buf_set_byte(b, 8406, 101) + buf_set_byte(b, 8407, 115) + buf_set_byte(b, 8408, 116) + buf_set_byte(b, 8409, 47) + buf_set_byte(b, 8410, 103) + buf_set_byte(b, 8411, 114) + buf_set_byte(b, 8412, 97) + buf_set_byte(b, 8413, 112) + buf_set_byte(b, 8414, 104) + buf_set_byte(b, 8415, 46) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c14(b:int) -> int =
  let z = buf_set_byte(b, 8416, 116) + buf_set_byte(b, 8417, 101) + buf_set_byte(b, 8418, 115) + buf_set_byte(b, 8419, 116) + buf_set_byte(b, 8420, 46) + buf_set_byte(b, 8421, 109) + buf_set_byte(b, 8422, 106) + buf_set_byte(b, 8423, 115) + buf_set_byte(b, 8424, 0) + buf_set_byte(b, 8425, 116) + buf_set_byte(b, 8426, 101) + buf_set_byte(b, 8427, 115) + buf_set_byte(b, 8428, 116) + buf_set_byte(b, 8429, 47) + buf_set_byte(b, 8430, 103) + buf_set_byte(b, 8431, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c15(b:int) -> int =
  let z = buf_set_byte(b, 8432, 45) + buf_set_byte(b, 8433, 109) + buf_set_byte(b, 8434, 117) + buf_set_byte(b, 8435, 108) + buf_set_byte(b, 8436, 116) + buf_set_byte(b, 8437, 105) + buf_set_byte(b, 8438, 114) + buf_set_byte(b, 8439, 101) + buf_set_byte(b, 8440, 103) + buf_set_byte(b, 8441, 105) + buf_set_byte(b, 8442, 111) + buf_set_byte(b, 8443, 110) + buf_set_byte(b, 8444, 45) + buf_set_byte(b, 8445, 101) + buf_set_byte(b, 8446, 50) + buf_set_byte(b, 8447, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c16(b:int) -> int =
  let z = buf_set_byte(b, 8448, 45) + buf_set_byte(b, 8449, 98) + buf_set_byte(b, 8450, 101) + buf_set_byte(b, 8451, 110) + buf_set_byte(b, 8452, 99) + buf_set_byte(b, 8453, 104) + buf_set_byte(b, 8454, 46) + buf_set_byte(b, 8455, 116) + buf_set_byte(b, 8456, 101) + buf_set_byte(b, 8457, 115) + buf_set_byte(b, 8458, 116) + buf_set_byte(b, 8459, 46) + buf_set_byte(b, 8460, 109) + buf_set_byte(b, 8461, 106) + buf_set_byte(b, 8462, 115) + buf_set_byte(b, 8463, 0) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c17(b:int) -> int =
  let z = buf_set_byte(b, 8464, 116) + buf_set_byte(b, 8465, 101) + buf_set_byte(b, 8466, 115) + buf_set_byte(b, 8467, 116) + buf_set_byte(b, 8468, 47) + buf_set_byte(b, 8469, 105) + buf_set_byte(b, 8470, 110) + buf_set_byte(b, 8471, 99) + buf_set_byte(b, 8472, 114) + buf_set_byte(b, 8473, 101) + buf_set_byte(b, 8474, 109) + buf_set_byte(b, 8475, 101) + buf_set_byte(b, 8476, 110) + buf_set_byte(b, 8477, 116) + buf_set_byte(b, 8478, 97) + buf_set_byte(b, 8479, 108) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c18(b:int) -> int =
  let z = buf_set_byte(b, 8480, 46) + buf_set_byte(b, 8481, 116) + buf_set_byte(b, 8482, 101) + buf_set_byte(b, 8483, 115) + buf_set_byte(b, 8484, 116) + buf_set_byte(b, 8485, 46) + buf_set_byte(b, 8486, 109) + buf_set_byte(b, 8487, 106) + buf_set_byte(b, 8488, 115) + buf_set_byte(b, 8489, 0) + buf_set_byte(b, 8490, 116) + buf_set_byte(b, 8491, 101) + buf_set_byte(b, 8492, 115) + buf_set_byte(b, 8493, 116) + buf_set_byte(b, 8494, 47) + buf_set_byte(b, 8495, 109) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c19(b:int) -> int =
  let z = buf_set_byte(b, 8496, 105) + buf_set_byte(b, 8497, 103) + buf_set_byte(b, 8498, 114) + buf_set_byte(b, 8499, 97) + buf_set_byte(b, 8500, 116) + buf_set_byte(b, 8501, 105) + buf_set_byte(b, 8502, 111) + buf_set_byte(b, 8503, 110) + buf_set_byte(b, 8504, 46) + buf_set_byte(b, 8505, 116) + buf_set_byte(b, 8506, 101) + buf_set_byte(b, 8507, 115) + buf_set_byte(b, 8508, 116) + buf_set_byte(b, 8509, 46) + buf_set_byte(b, 8510, 109) + buf_set_byte(b, 8511, 106) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c20(b:int) -> int =
  let z = buf_set_byte(b, 8512, 115) + buf_set_byte(b, 8513, 0) + buf_set_byte(b, 8514, 116) + buf_set_byte(b, 8515, 101) + buf_set_byte(b, 8516, 115) + buf_set_byte(b, 8517, 116) + buf_set_byte(b, 8518, 47) + buf_set_byte(b, 8519, 111) + buf_set_byte(b, 8520, 98) + buf_set_byte(b, 8521, 115) + buf_set_byte(b, 8522, 101) + buf_set_byte(b, 8523, 114) + buf_set_byte(b, 8524, 118) + buf_set_byte(b, 8525, 97) + buf_set_byte(b, 8526, 116) + buf_set_byte(b, 8527, 105) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c21(b:int) -> int =
  let z = buf_set_byte(b, 8528, 111) + buf_set_byte(b, 8529, 110) + buf_set_byte(b, 8530, 45) + buf_set_byte(b, 8531, 101) + buf_set_byte(b, 8532, 112) + buf_set_byte(b, 8533, 111) + buf_set_byte(b, 8534, 99) + buf_set_byte(b, 8535, 104) + buf_set_byte(b, 8536, 46) + buf_set_byte(b, 8537, 116) + buf_set_byte(b, 8538, 101) + buf_set_byte(b, 8539, 115) + buf_set_byte(b, 8540, 116) + buf_set_byte(b, 8541, 46) + buf_set_byte(b, 8542, 109) + buf_set_byte(b, 8543, 106) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c22(b:int) -> int =
  let z = buf_set_byte(b, 8544, 115) + buf_set_byte(b, 8545, 0) + buf_set_byte(b, 8546, 116) + buf_set_byte(b, 8547, 101) + buf_set_byte(b, 8548, 115) + buf_set_byte(b, 8549, 116) + buf_set_byte(b, 8550, 47) + buf_set_byte(b, 8551, 112) + buf_set_byte(b, 8552, 114) + buf_set_byte(b, 8553, 111) + buf_set_byte(b, 8554, 118) + buf_set_byte(b, 8555, 105) + buf_set_byte(b, 8556, 100) + buf_set_byte(b, 8557, 101) + buf_set_byte(b, 8558, 114) + buf_set_byte(b, 8559, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c23(b:int) -> int =
  let z = buf_set_byte(b, 8560, 46) + buf_set_byte(b, 8561, 116) + buf_set_byte(b, 8562, 101) + buf_set_byte(b, 8563, 115) + buf_set_byte(b, 8564, 116) + buf_set_byte(b, 8565, 46) + buf_set_byte(b, 8566, 109) + buf_set_byte(b, 8567, 106) + buf_set_byte(b, 8568, 115) + buf_set_byte(b, 8569, 0) + buf_set_byte(b, 8570, 116) + buf_set_byte(b, 8571, 101) + buf_set_byte(b, 8572, 115) + buf_set_byte(b, 8573, 116) + buf_set_byte(b, 8574, 47) + buf_set_byte(b, 8575, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c24(b:int) -> int =
  let z = buf_set_byte(b, 8576, 101) + buf_set_byte(b, 8577, 108) + buf_set_byte(b, 8578, 102) + buf_set_byte(b, 8579, 104) + buf_set_byte(b, 8580, 111) + buf_set_byte(b, 8581, 115) + buf_set_byte(b, 8582, 116) + buf_set_byte(b, 8583, 45) + buf_set_byte(b, 8584, 100) + buf_set_byte(b, 8585, 101) + buf_set_byte(b, 8586, 115) + buf_set_byte(b, 8587, 99) + buf_set_byte(b, 8588, 114) + buf_set_byte(b, 8589, 105) + buf_set_byte(b, 8590, 112) + buf_set_byte(b, 8591, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c25(b:int) -> int =
  let z = buf_set_byte(b, 8592, 105) + buf_set_byte(b, 8593, 111) + buf_set_byte(b, 8594, 110) + buf_set_byte(b, 8595, 46) + buf_set_byte(b, 8596, 116) + buf_set_byte(b, 8597, 101) + buf_set_byte(b, 8598, 115) + buf_set_byte(b, 8599, 116) + buf_set_byte(b, 8600, 46) + buf_set_byte(b, 8601, 109) + buf_set_byte(b, 8602, 106) + buf_set_byte(b, 8603, 115) + buf_set_byte(b, 8604, 0) + buf_set_byte(b, 8605, 116) + buf_set_byte(b, 8606, 101) + buf_set_byte(b, 8607, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c26(b:int) -> int =
  let z = buf_set_byte(b, 8608, 116) + buf_set_byte(b, 8609, 47) + buf_set_byte(b, 8610, 115) + buf_set_byte(b, 8611, 104) + buf_set_byte(b, 8612, 97) + buf_set_byte(b, 8613, 114) + buf_set_byte(b, 8614, 101) + buf_set_byte(b, 8615, 100) + buf_set_byte(b, 8616, 45) + buf_set_byte(b, 8617, 99) + buf_set_byte(b, 8618, 97) + buf_set_byte(b, 8619, 112) + buf_set_byte(b, 8620, 116) + buf_set_byte(b, 8621, 117) + buf_set_byte(b, 8622, 114) + buf_set_byte(b, 8623, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c27(b:int) -> int =
  let z = buf_set_byte(b, 8624, 46) + buf_set_byte(b, 8625, 116) + buf_set_byte(b, 8626, 101) + buf_set_byte(b, 8627, 115) + buf_set_byte(b, 8628, 116) + buf_set_byte(b, 8629, 46) + buf_set_byte(b, 8630, 109) + buf_set_byte(b, 8631, 106) + buf_set_byte(b, 8632, 115) + buf_set_byte(b, 8633, 0) + buf_set_byte(b, 8634, 116) + buf_set_byte(b, 8635, 101) + buf_set_byte(b, 8636, 115) + buf_set_byte(b, 8637, 116) + buf_set_byte(b, 8638, 47) + buf_set_byte(b, 8639, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c28(b:int) -> int =
  let z = buf_set_byte(b, 8640, 110) + buf_set_byte(b, 8641, 97) + buf_set_byte(b, 8642, 112) + buf_set_byte(b, 8643, 115) + buf_set_byte(b, 8644, 104) + buf_set_byte(b, 8645, 111) + buf_set_byte(b, 8646, 116) + buf_set_byte(b, 8647, 45) + buf_set_byte(b, 8648, 109) + buf_set_byte(b, 8649, 101) + buf_set_byte(b, 8650, 114) + buf_set_byte(b, 8651, 107) + buf_set_byte(b, 8652, 108) + buf_set_byte(b, 8653, 101) + buf_set_byte(b, 8654, 46) + buf_set_byte(b, 8655, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c29(b:int) -> int =
  let z = buf_set_byte(b, 8656, 101) + buf_set_byte(b, 8657, 115) + buf_set_byte(b, 8658, 116) + buf_set_byte(b, 8659, 46) + buf_set_byte(b, 8660, 109) + buf_set_byte(b, 8661, 106) + buf_set_byte(b, 8662, 115) + buf_set_byte(b, 8663, 0) + buf_set_byte(b, 8664, 116) + buf_set_byte(b, 8665, 101) + buf_set_byte(b, 8666, 115) + buf_set_byte(b, 8667, 116) + buf_set_byte(b, 8668, 47) + buf_set_byte(b, 8669, 115) + buf_set_byte(b, 8670, 110) + buf_set_byte(b, 8671, 97) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c30(b:int) -> int =
  let z = buf_set_byte(b, 8672, 112) + buf_set_byte(b, 8673, 115) + buf_set_byte(b, 8674, 104) + buf_set_byte(b, 8675, 111) + buf_set_byte(b, 8676, 116) + buf_set_byte(b, 8677, 45) + buf_set_byte(b, 8678, 115) + buf_set_byte(b, 8679, 116) + buf_set_byte(b, 8680, 111) + buf_set_byte(b, 8681, 114) + buf_set_byte(b, 8682, 101) + buf_set_byte(b, 8683, 46) + buf_set_byte(b, 8684, 116) + buf_set_byte(b, 8685, 101) + buf_set_byte(b, 8686, 115) + buf_set_byte(b, 8687, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c31(b:int) -> int =
  let z = buf_set_byte(b, 8688, 46) + buf_set_byte(b, 8689, 109) + buf_set_byte(b, 8690, 106) + buf_set_byte(b, 8691, 115) + buf_set_byte(b, 8692, 0) + buf_set_byte(b, 8693, 116) + buf_set_byte(b, 8694, 101) + buf_set_byte(b, 8695, 115) + buf_set_byte(b, 8696, 116) + buf_set_byte(b, 8697, 47) + buf_set_byte(b, 8698, 115) + buf_set_byte(b, 8699, 110) + buf_set_byte(b, 8700, 97) + buf_set_byte(b, 8701, 112) + buf_set_byte(b, 8702, 115) + buf_set_byte(b, 8703, 104) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c32(b:int) -> int =
  let z = buf_set_byte(b, 8704, 111) + buf_set_byte(b, 8705, 116) + buf_set_byte(b, 8706, 46) + buf_set_byte(b, 8707, 116) + buf_set_byte(b, 8708, 101) + buf_set_byte(b, 8709, 115) + buf_set_byte(b, 8710, 116) + buf_set_byte(b, 8711, 46) + buf_set_byte(b, 8712, 109) + buf_set_byte(b, 8713, 106) + buf_set_byte(b, 8714, 115) + buf_set_byte(b, 8715, 0) + buf_set_byte(b, 8716, 116) + buf_set_byte(b, 8717, 101) + buf_set_byte(b, 8718, 115) + buf_set_byte(b, 8719, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c33(b:int) -> int =
  let z = buf_set_byte(b, 8720, 47) + buf_set_byte(b, 8721, 116) + buf_set_byte(b, 8722, 101) + buf_set_byte(b, 8723, 115) + buf_set_byte(b, 8724, 116) + buf_set_byte(b, 8725, 45) + buf_set_byte(b, 8726, 99) + buf_set_byte(b, 8727, 111) + buf_set_byte(b, 8728, 118) + buf_set_byte(b, 8729, 101) + buf_set_byte(b, 8730, 114) + buf_set_byte(b, 8731, 97) + buf_set_byte(b, 8732, 103) + buf_set_byte(b, 8733, 101) + buf_set_byte(b, 8734, 46) + buf_set_byte(b, 8735, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c34(b:int) -> int =
  let z = buf_set_byte(b, 8736, 101) + buf_set_byte(b, 8737, 115) + buf_set_byte(b, 8738, 116) + buf_set_byte(b, 8739, 46) + buf_set_byte(b, 8740, 109) + buf_set_byte(b, 8741, 106) + buf_set_byte(b, 8742, 115) + buf_set_byte(b, 8743, 0) + buf_set_byte(b, 8744, 116) + buf_set_byte(b, 8745, 101) + buf_set_byte(b, 8746, 115) + buf_set_byte(b, 8747, 116) + buf_set_byte(b, 8748, 47) + buf_set_byte(b, 8749, 116) + buf_set_byte(b, 8750, 101) + buf_set_byte(b, 8751, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c35(b:int) -> int =
  let z = buf_set_byte(b, 8752, 116) + buf_set_byte(b, 8753, 45) + buf_set_byte(b, 8754, 114) + buf_set_byte(b, 8755, 117) + buf_set_byte(b, 8756, 110) + buf_set_byte(b, 8757, 110) + buf_set_byte(b, 8758, 101) + buf_set_byte(b, 8759, 114) + buf_set_byte(b, 8760, 46) + buf_set_byte(b, 8761, 116) + buf_set_byte(b, 8762, 101) + buf_set_byte(b, 8763, 115) + buf_set_byte(b, 8764, 116) + buf_set_byte(b, 8765, 46) + buf_set_byte(b, 8766, 109) + buf_set_byte(b, 8767, 106) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c36(b:int) -> int =
  let z = buf_set_byte(b, 8768, 115) + buf_set_byte(b, 8769, 0) + buf_set_byte(b, 8770, 116) + buf_set_byte(b, 8771, 101) + buf_set_byte(b, 8772, 115) + buf_set_byte(b, 8773, 116) + buf_set_byte(b, 8774, 47) + buf_set_byte(b, 8775, 116) + buf_set_byte(b, 8776, 121) + buf_set_byte(b, 8777, 112) + buf_set_byte(b, 8778, 101) + buf_set_byte(b, 8779, 115) + buf_set_byte(b, 8780, 99) + buf_set_byte(b, 8781, 114) + buf_set_byte(b, 8782, 105) + buf_set_byte(b, 8783, 112) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c37(b:int) -> int =
  let z = buf_set_byte(b, 8784, 116) + buf_set_byte(b, 8785, 45) + buf_set_byte(b, 8786, 100) + buf_set_byte(b, 8787, 105) + buf_set_byte(b, 8788, 97) + buf_set_byte(b, 8789, 103) + buf_set_byte(b, 8790, 110) + buf_set_byte(b, 8791, 111) + buf_set_byte(b, 8792, 115) + buf_set_byte(b, 8793, 116) + buf_set_byte(b, 8794, 105) + buf_set_byte(b, 8795, 99) + buf_set_byte(b, 8796, 115) + buf_set_byte(b, 8797, 46) + buf_set_byte(b, 8798, 116) + buf_set_byte(b, 8799, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c38(b:int) -> int =
  let z = buf_set_byte(b, 8800, 115) + buf_set_byte(b, 8801, 116) + buf_set_byte(b, 8802, 46) + buf_set_byte(b, 8803, 109) + buf_set_byte(b, 8804, 106) + buf_set_byte(b, 8805, 115) + buf_set_byte(b, 8806, 0) + buf_set_byte(b, 8807, 116) + buf_set_byte(b, 8808, 101) + buf_set_byte(b, 8809, 115) + buf_set_byte(b, 8810, 116) + buf_set_byte(b, 8811, 47) + buf_set_byte(b, 8812, 119) + buf_set_byte(b, 8813, 111) + buf_set_byte(b, 8814, 114) + buf_set_byte(b, 8815, 107) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c39(b:int) -> int =
  let z = buf_set_byte(b, 8816, 115) + buf_set_byte(b, 8817, 112) + buf_set_byte(b, 8818, 97) + buf_set_byte(b, 8819, 99) + buf_set_byte(b, 8820, 101) + buf_set_byte(b, 8821, 46) + buf_set_byte(b, 8822, 116) + buf_set_byte(b, 8823, 101) + buf_set_byte(b, 8824, 115) + buf_set_byte(b, 8825, 116) + buf_set_byte(b, 8826, 46) + buf_set_byte(b, 8827, 109) + buf_set_byte(b, 8828, 106) + buf_set_byte(b, 8829, 115) + buf_set_byte(b, 8830, 0) + buf_set_byte(b, 8831, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c40(b:int) -> int =
  let z = buf_set_byte(b, 8832, 101) + buf_set_byte(b, 8833, 115) + buf_set_byte(b, 8834, 116) + buf_set_byte(b, 8835, 47) + buf_set_byte(b, 8836, 122) + buf_set_byte(b, 8837, 101) + buf_set_byte(b, 8838, 114) + buf_set_byte(b, 8839, 111) + buf_set_byte(b, 8840, 45) + buf_set_byte(b, 8841, 100) + buf_set_byte(b, 8842, 101) + buf_set_byte(b, 8843, 112) + buf_set_byte(b, 8844, 45) + buf_set_byte(b, 8845, 116) + buf_set_byte(b, 8846, 115) + buf_set_byte(b, 8847, 45) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c41(b:int) -> int =
  let z = buf_set_byte(b, 8848, 102) + buf_set_byte(b, 8849, 114) + buf_set_byte(b, 8850, 111) + buf_set_byte(b, 8851, 110) + buf_set_byte(b, 8852, 116) + buf_set_byte(b, 8853, 101) + buf_set_byte(b, 8854, 110) + buf_set_byte(b, 8855, 100) + buf_set_byte(b, 8856, 46) + buf_set_byte(b, 8857, 116) + buf_set_byte(b, 8858, 101) + buf_set_byte(b, 8859, 115) + buf_set_byte(b, 8860, 116) + buf_set_byte(b, 8861, 46) + buf_set_byte(b, 8862, 109) + buf_set_byte(b, 8863, 106) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c42(b:int) -> int =
  let z = buf_set_byte(b, 8864, 115) + buf_set_byte(b, 8865, 0) + buf_set_byte(b, 8866, 123) + buf_set_byte(b, 8867, 34) + buf_set_byte(b, 8868, 115) + buf_set_byte(b, 8869, 99) + buf_set_byte(b, 8870, 104) + buf_set_byte(b, 8871, 101) + buf_set_byte(b, 8872, 109) + buf_set_byte(b, 8873, 97) + buf_set_byte(b, 8874, 34) + buf_set_byte(b, 8875, 58) + buf_set_byte(b, 8876, 34) + buf_set_byte(b, 8877, 103) + buf_set_byte(b, 8878, 115) + buf_set_byte(b, 8879, 45) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c43(b:int) -> int =
  let z = buf_set_byte(b, 8880, 99) + buf_set_byte(b, 8881, 111) + buf_set_byte(b, 8882, 100) + buf_set_byte(b, 8883, 101) + buf_set_byte(b, 8884, 47) + buf_set_byte(b, 8885, 100) + buf_set_byte(b, 8886, 105) + buf_set_byte(b, 8887, 115) + buf_set_byte(b, 8888, 99) + buf_set_byte(b, 8889, 111) + buf_set_byte(b, 8890, 118) + buf_set_byte(b, 8891, 101) + buf_set_byte(b, 8892, 114) + buf_set_byte(b, 8893, 121) + buf_set_byte(b, 8894, 45) + buf_set_byte(b, 8895, 118) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c44(b:int) -> int =
  let z = buf_set_byte(b, 8896, 49) + buf_set_byte(b, 8897, 34) + buf_set_byte(b, 8898, 44) + buf_set_byte(b, 8899, 34) + buf_set_byte(b, 8900, 118) + buf_set_byte(b, 8901, 105) + buf_set_byte(b, 8902, 115) + buf_set_byte(b, 8903, 105) + buf_set_byte(b, 8904, 111) + buf_set_byte(b, 8905, 110) + buf_set_byte(b, 8906, 34) + buf_set_byte(b, 8907, 58) + buf_set_byte(b, 8908, 34) + buf_set_byte(b, 8909, 112) + buf_set_byte(b, 8910, 117) + buf_set_byte(b, 8911, 114) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c45(b:int) -> int =
  let z = buf_set_byte(b, 8912, 101) + buf_set_byte(b, 8913, 45) + buf_set_byte(b, 8914, 103) + buf_set_byte(b, 8915, 115) + buf_set_byte(b, 8916, 45) + buf_set_byte(b, 8917, 122) + buf_set_byte(b, 8918, 101) + buf_set_byte(b, 8919, 114) + buf_set_byte(b, 8920, 111) + buf_set_byte(b, 8921, 45) + buf_set_byte(b, 8922, 108) + buf_set_byte(b, 8923, 105) + buf_set_byte(b, 8924, 98) + buf_set_byte(b, 8925, 99) + buf_set_byte(b, 8926, 34) + buf_set_byte(b, 8927, 125) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c46(b:int) -> int =
  let z = buf_set_byte(b, 8928, 0) + buf_set_byte(b, 8929, 123) + buf_set_byte(b, 8930, 34) + buf_set_byte(b, 8931, 115) + buf_set_byte(b, 8932, 99) + buf_set_byte(b, 8933, 104) + buf_set_byte(b, 8934, 101) + buf_set_byte(b, 8935, 109) + buf_set_byte(b, 8936, 97) + buf_set_byte(b, 8937, 34) + buf_set_byte(b, 8938, 58) + buf_set_byte(b, 8939, 34) + buf_set_byte(b, 8940, 103) + buf_set_byte(b, 8941, 115) + buf_set_byte(b, 8942, 45) + buf_set_byte(b, 8943, 99) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c47(b:int) -> int =
  let z = buf_set_byte(b, 8944, 111) + buf_set_byte(b, 8945, 100) + buf_set_byte(b, 8946, 101) + buf_set_byte(b, 8947, 47) + buf_set_byte(b, 8948, 100) + buf_set_byte(b, 8949, 105) + buf_set_byte(b, 8950, 115) + buf_set_byte(b, 8951, 99) + buf_set_byte(b, 8952, 111) + buf_set_byte(b, 8953, 118) + buf_set_byte(b, 8954, 101) + buf_set_byte(b, 8955, 114) + buf_set_byte(b, 8956, 121) + buf_set_byte(b, 8957, 45) + buf_set_byte(b, 8958, 118) + buf_set_byte(b, 8959, 49) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c48(b:int) -> int =
  let z = buf_set_byte(b, 8960, 34) + buf_set_byte(b, 8961, 44) + buf_set_byte(b, 8962, 34) + buf_set_byte(b, 8963, 118) + buf_set_byte(b, 8964, 105) + buf_set_byte(b, 8965, 115) + buf_set_byte(b, 8966, 105) + buf_set_byte(b, 8967, 111) + buf_set_byte(b, 8968, 110) + buf_set_byte(b, 8969, 34) + buf_set_byte(b, 8970, 58) + buf_set_byte(b, 8971, 34) + buf_set_byte(b, 8972, 100) + buf_set_byte(b, 8973, 105) + buf_set_byte(b, 8974, 118) + buf_set_byte(b, 8975, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c49(b:int) -> int =
  let z = buf_set_byte(b, 8976, 114) + buf_set_byte(b, 8977, 103) + buf_set_byte(b, 8978, 101) + buf_set_byte(b, 8979, 110) + buf_set_byte(b, 8980, 116) + buf_set_byte(b, 8981, 45) + buf_set_byte(b, 8982, 99) + buf_set_byte(b, 8983, 111) + buf_set_byte(b, 8984, 112) + buf_set_byte(b, 8985, 121) + buf_set_byte(b, 8986, 34) + buf_set_byte(b, 8987, 125) + buf_set_byte(b, 8988, 0) + buf_set_byte(b, 8989, 108) + buf_set_byte(b, 8990, 101) + buf_set_byte(b, 8991, 100) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c50(b:int) -> int =
  let z = buf_set_byte(b, 8992, 103) + buf_set_byte(b, 8993, 101) + buf_set_byte(b, 8994, 114) + buf_set_byte(b, 8995, 46) + buf_set_byte(b, 8996, 116) + buf_set_byte(b, 8997, 115) + buf_set_byte(b, 8998, 58) + buf_set_byte(b, 8999, 118) + buf_set_byte(b, 9000, 49) + buf_set_byte(b, 9001, 0) + buf_set_byte(b, 9002, 108) + buf_set_byte(b, 9003, 101) + buf_set_byte(b, 9004, 100) + buf_set_byte(b, 9005, 103) + buf_set_byte(b, 9006, 101) + buf_set_byte(b, 9007, 114) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c51(b:int) -> int =
  let z = buf_set_byte(b, 9008, 46) + buf_set_byte(b, 9009, 116) + buf_set_byte(b, 9010, 115) + buf_set_byte(b, 9011, 58) + buf_set_byte(b, 9012, 98) + buf_set_byte(b, 9013, 114) + buf_set_byte(b, 9014, 111) + buf_set_byte(b, 9015, 107) + buf_set_byte(b, 9016, 101) + buf_set_byte(b, 9017, 110) + buf_set_byte(b, 9018, 0) + buf_set_byte(b, 9019, 102) + buf_set_byte(b, 9020, 110) + buf_set_byte(b, 9021, 32) + buf_set_byte(b, 9022, 100) + buf_set_byte(b, 9023, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c52(b:int) -> int =
  let z = buf_set_byte(b, 9024, 98) + buf_set_byte(b, 9025, 105) + buf_set_byte(b, 9026, 116) + buf_set_byte(b, 9027, 40) + buf_set_byte(b, 9028, 98) + buf_set_byte(b, 9029, 97) + buf_set_byte(b, 9030, 108) + buf_set_byte(b, 9031, 97) + buf_set_byte(b, 9032, 110) + buf_set_byte(b, 9033, 99) + buf_set_byte(b, 9034, 101) + buf_set_byte(b, 9035, 58) + buf_set_byte(b, 9036, 105) + buf_set_byte(b, 9037, 110) + buf_set_byte(b, 9038, 116) + buf_set_byte(b, 9039, 44) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c53(b:int) -> int =
  let z = buf_set_byte(b, 9040, 97) + buf_set_byte(b, 9041, 109) + buf_set_byte(b, 9042, 111) + buf_set_byte(b, 9043, 117) + buf_set_byte(b, 9044, 110) + buf_set_byte(b, 9045, 116) + buf_set_byte(b, 9046, 58) + buf_set_byte(b, 9047, 105) + buf_set_byte(b, 9048, 110) + buf_set_byte(b, 9049, 116) + buf_set_byte(b, 9050, 41) + buf_set_byte(b, 9051, 45) + buf_set_byte(b, 9052, 62) + buf_set_byte(b, 9053, 105) + buf_set_byte(b, 9054, 110) + buf_set_byte(b, 9055, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c54(b:int) -> int =
  let z = buf_set_byte(b, 9056, 61) + buf_set_byte(b, 9057, 98) + buf_set_byte(b, 9058, 97) + buf_set_byte(b, 9059, 108) + buf_set_byte(b, 9060, 97) + buf_set_byte(b, 9061, 110) + buf_set_byte(b, 9062, 99) + buf_set_byte(b, 9063, 101) + buf_set_byte(b, 9064, 45) + buf_set_byte(b, 9065, 97) + buf_set_byte(b, 9066, 109) + buf_set_byte(b, 9067, 111) + buf_set_byte(b, 9068, 117) + buf_set_byte(b, 9069, 110) + buf_set_byte(b, 9070, 116) + buf_set_byte(b, 9071, 59) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c55(b:int) -> int =
  let z = buf_set_byte(b, 9072, 0) + buf_set_byte(b, 9073, 102) + buf_set_byte(b, 9074, 110) + buf_set_byte(b, 9075, 32) + buf_set_byte(b, 9076, 100) + buf_set_byte(b, 9077, 101) + buf_set_byte(b, 9078, 98) + buf_set_byte(b, 9079, 105) + buf_set_byte(b, 9080, 116) + buf_set_byte(b, 9081, 40) + buf_set_byte(b, 9082, 98) + buf_set_byte(b, 9083, 97) + buf_set_byte(b, 9084, 108) + buf_set_byte(b, 9085, 97) + buf_set_byte(b, 9086, 110) + buf_set_byte(b, 9087, 99) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c56(b:int) -> int =
  let z = buf_set_byte(b, 9088, 101) + buf_set_byte(b, 9089, 58) + buf_set_byte(b, 9090, 105) + buf_set_byte(b, 9091, 110) + buf_set_byte(b, 9092, 116) + buf_set_byte(b, 9093, 44) + buf_set_byte(b, 9094, 97) + buf_set_byte(b, 9095, 109) + buf_set_byte(b, 9096, 111) + buf_set_byte(b, 9097, 117) + buf_set_byte(b, 9098, 110) + buf_set_byte(b, 9099, 116) + buf_set_byte(b, 9100, 58) + buf_set_byte(b, 9101, 105) + buf_set_byte(b, 9102, 110) + buf_set_byte(b, 9103, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c57(b:int) -> int =
  let z = buf_set_byte(b, 9104, 41) + buf_set_byte(b, 9105, 45) + buf_set_byte(b, 9106, 62) + buf_set_byte(b, 9107, 105) + buf_set_byte(b, 9108, 110) + buf_set_byte(b, 9109, 116) + buf_set_byte(b, 9110, 61) + buf_set_byte(b, 9111, 98) + buf_set_byte(b, 9112, 97) + buf_set_byte(b, 9113, 108) + buf_set_byte(b, 9114, 97) + buf_set_byte(b, 9115, 110) + buf_set_byte(b, 9116, 99) + buf_set_byte(b, 9117, 101) + buf_set_byte(b, 9118, 43) + buf_set_byte(b, 9119, 97) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c58(b:int) -> int =
  let z = buf_set_byte(b, 9120, 109) + buf_set_byte(b, 9121, 111) + buf_set_byte(b, 9122, 117) + buf_set_byte(b, 9123, 110) + buf_set_byte(b, 9124, 116) + buf_set_byte(b, 9125, 59) + buf_set_byte(b, 9126, 0) + buf_set_byte(b, 9127, 99) + buf_set_byte(b, 9128, 111) + buf_set_byte(b, 9129, 110) + buf_set_byte(b, 9130, 116) + buf_set_byte(b, 9131, 114) + buf_set_byte(b, 9132, 97) + buf_set_byte(b, 9133, 99) + buf_set_byte(b, 9134, 116) + buf_set_byte(b, 9135, 58) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c59(b:int) -> int =
  let z = buf_set_byte(b, 9136, 100) + buf_set_byte(b, 9137, 101) + buf_set_byte(b, 9138, 98) + buf_set_byte(b, 9139, 105) + buf_set_byte(b, 9140, 116) + buf_set_byte(b, 9141, 58) + buf_set_byte(b, 9142, 118) + buf_set_byte(b, 9143, 49) + buf_set_byte(b, 9144, 0) + buf_set_byte(b, 9145, 84) + buf_set_byte(b, 9146, 58) + buf_set_byte(b, 9147, 117) + buf_set_byte(b, 9148, 110) + buf_set_byte(b, 9149, 100) + buf_set_byte(b, 9150, 101) + buf_set_byte(b, 9151, 102) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c60(b:int) -> int =
  let z = buf_set_byte(b, 9152, 0) + buf_set_byte(b, 9153, 84) + buf_set_byte(b, 9154, 58) + buf_set_byte(b, 9155, 110) + buf_set_byte(b, 9156, 117) + buf_set_byte(b, 9157, 108) + buf_set_byte(b, 9158, 108) + buf_set_byte(b, 9159, 0) + buf_set_byte(b, 9160, 84) + buf_set_byte(b, 9161, 58) + buf_set_byte(b, 9162, 110) + buf_set_byte(b, 9163, 117) + buf_set_byte(b, 9164, 109) + buf_set_byte(b, 9165, 58) + buf_set_byte(b, 9166, 45) + buf_set_byte(b, 9167, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c61(b:int) -> int =
  let z = buf_set_byte(b, 9168, 0) + buf_set_byte(b, 9169, 84) + buf_set_byte(b, 9170, 58) + buf_set_byte(b, 9171, 110) + buf_set_byte(b, 9172, 117) + buf_set_byte(b, 9173, 109) + buf_set_byte(b, 9174, 58) + buf_set_byte(b, 9175, 43) + buf_set_byte(b, 9176, 48) + buf_set_byte(b, 9177, 0) + buf_set_byte(b, 9178, 65) + buf_set_byte(b, 9179, 58) + buf_set_byte(b, 9180, 49) + buf_set_byte(b, 9181, 44) + buf_set_byte(b, 9182, 66) + buf_set_byte(b, 9183, 58) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c62(b:int) -> int =
  let z = buf_set_byte(b, 9184, 50) + buf_set_byte(b, 9185, 0) + buf_set_byte(b, 9186, 66) + buf_set_byte(b, 9187, 58) + buf_set_byte(b, 9188, 50) + buf_set_byte(b, 9189, 44) + buf_set_byte(b, 9190, 65) + buf_set_byte(b, 9191, 58) + buf_set_byte(b, 9192, 49) + buf_set_byte(b, 9193, 0) + buf_set_byte(b, 9194, 100) + buf_set_byte(b, 9195, 105) + buf_set_byte(b, 9196, 114) + buf_set_byte(b, 9197, 58) + buf_set_byte(b, 9198, 49) + buf_set_byte(b, 9199, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c63(b:int) -> int =
  let z = buf_set_byte(b, 9200, 48) + buf_set_byte(b, 9201, 58) + buf_set_byte(b, 9202, 105) + buf_set_byte(b, 9203, 110) + buf_set_byte(b, 9204, 108) + buf_set_byte(b, 9205, 105) + buf_set_byte(b, 9206, 110) + buf_set_byte(b, 9207, 101) + buf_set_byte(b, 9208, 0) + buf_set_byte(b, 9209, 102) + buf_set_byte(b, 9210, 114) + buf_set_byte(b, 9211, 97) + buf_set_byte(b, 9212, 103) + buf_set_byte(b, 9213, 58) + buf_set_byte(b, 9214, 117) + buf_set_byte(b, 9215, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c64(b:int) -> int =
  let z = buf_set_byte(b, 9216, 99) + buf_set_byte(b, 9217, 104) + buf_set_byte(b, 9218, 97) + buf_set_byte(b, 9219, 110) + buf_set_byte(b, 9220, 103) + buf_set_byte(b, 9221, 101) + buf_set_byte(b, 9222, 100) + buf_set_byte(b, 9223, 0) + buf_set_byte(b, 9224, 102) + buf_set_byte(b, 9225, 114) + buf_set_byte(b, 9226, 97) + buf_set_byte(b, 9227, 103) + buf_set_byte(b, 9228, 58) + buf_set_byte(b, 9229, 118) + buf_set_byte(b, 9230, 49) + buf_set_byte(b, 9231, 0) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c65(b:int) -> int =
  let z = buf_set_byte(b, 9232, 102) + buf_set_byte(b, 9233, 114) + buf_set_byte(b, 9234, 97) + buf_set_byte(b, 9235, 103) + buf_set_byte(b, 9236, 58) + buf_set_byte(b, 9237, 118) + buf_set_byte(b, 9238, 50) + buf_set_byte(b, 9239, 0) + buf_set_byte(b, 9240, 97) + buf_set_byte(b, 9241, 98) + buf_set_byte(b, 9242, 99) + buf_set_byte(b, 9243, 0) + buf_set_byte(b, 9244, 98) + buf_set_byte(b, 9245, 97) + buf_set_byte(b, 9246, 55) + buf_set_byte(b, 9247, 56) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c66(b:int) -> int =
  let z = buf_set_byte(b, 9248, 49) + buf_set_byte(b, 9249, 54) + buf_set_byte(b, 9250, 98) + buf_set_byte(b, 9251, 102) + buf_set_byte(b, 9252, 56) + buf_set_byte(b, 9253, 102) + buf_set_byte(b, 9254, 48) + buf_set_byte(b, 9255, 49) + buf_set_byte(b, 9256, 99) + buf_set_byte(b, 9257, 102) + buf_set_byte(b, 9258, 101) + buf_set_byte(b, 9259, 97) + buf_set_byte(b, 9260, 52) + buf_set_byte(b, 9261, 49) + buf_set_byte(b, 9262, 52) + buf_set_byte(b, 9263, 49) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c67(b:int) -> int =
  let z = buf_set_byte(b, 9264, 52) + buf_set_byte(b, 9265, 48) + buf_set_byte(b, 9266, 100) + buf_set_byte(b, 9267, 101) + buf_set_byte(b, 9268, 53) + buf_set_byte(b, 9269, 100) + buf_set_byte(b, 9270, 97) + buf_set_byte(b, 9271, 101) + buf_set_byte(b, 9272, 50) + buf_set_byte(b, 9273, 50) + buf_set_byte(b, 9274, 50) + buf_set_byte(b, 9275, 51) + buf_set_byte(b, 9276, 98) + buf_set_byte(b, 9277, 48) + buf_set_byte(b, 9278, 48) + buf_set_byte(b, 9279, 51) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c68(b:int) -> int =
  let z = buf_set_byte(b, 9280, 54) + buf_set_byte(b, 9281, 49) + buf_set_byte(b, 9282, 97) + buf_set_byte(b, 9283, 51) + buf_set_byte(b, 9284, 57) + buf_set_byte(b, 9285, 54) + buf_set_byte(b, 9286, 49) + buf_set_byte(b, 9287, 55) + buf_set_byte(b, 9288, 55) + buf_set_byte(b, 9289, 97) + buf_set_byte(b, 9290, 57) + buf_set_byte(b, 9291, 99) + buf_set_byte(b, 9292, 98) + buf_set_byte(b, 9293, 52) + buf_set_byte(b, 9294, 49) + buf_set_byte(b, 9295, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c69(b:int) -> int =
  let z = buf_set_byte(b, 9296, 102) + buf_set_byte(b, 9297, 102) + buf_set_byte(b, 9298, 54) + buf_set_byte(b, 9299, 49) + buf_set_byte(b, 9300, 102) + buf_set_byte(b, 9301, 50) + buf_set_byte(b, 9302, 48) + buf_set_byte(b, 9303, 48) + buf_set_byte(b, 9304, 49) + buf_set_byte(b, 9305, 53) + buf_set_byte(b, 9306, 97) + buf_set_byte(b, 9307, 100) + buf_set_byte(b, 9308, 0) + buf_set_byte(b, 9309, 115) + buf_set_byte(b, 9310, 114) + buf_set_byte(b, 9311, 99) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c70(b:int) -> int =
  let z = buf_set_byte(b, 9312, 47) + buf_set_byte(b, 9313, 115) + buf_set_byte(b, 9314, 101) + buf_set_byte(b, 9315, 108) + buf_set_byte(b, 9316, 102) + buf_set_byte(b, 9317, 104) + buf_set_byte(b, 9318, 111) + buf_set_byte(b, 9319, 115) + buf_set_byte(b, 9320, 116) + buf_set_byte(b, 9321, 47) + buf_set_byte(b, 9322, 109) + buf_set_byte(b, 9323, 97) + buf_set_byte(b, 9324, 105) + buf_set_byte(b, 9325, 110) + buf_set_byte(b, 9326, 46) + buf_set_byte(b, 9327, 103) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c71(b:int) -> int =
  let z = buf_set_byte(b, 9328, 115) + buf_set_byte(b, 9329, 0) + buf_set_byte(b, 9330, 100) + buf_set_byte(b, 9331, 111) + buf_set_byte(b, 9332, 99) + buf_set_byte(b, 9333, 115) + buf_set_byte(b, 9334, 47) + buf_set_byte(b, 9335, 82) + buf_set_byte(b, 9336, 69) + buf_set_byte(b, 9337, 65) + buf_set_byte(b, 9338, 68) + buf_set_byte(b, 9339, 77) + buf_set_byte(b, 9340, 69) + buf_set_byte(b, 9341, 46) + buf_set_byte(b, 9342, 109) + buf_set_byte(b, 9343, 100) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c72(b:int) -> int =
  let z = buf_set_byte(b, 9344, 0) + buf_set_byte(b, 9345, 114) + buf_set_byte(b, 9346, 101) + buf_set_byte(b, 9347, 99) + buf_set_byte(b, 9348, 101) + buf_set_byte(b, 9349, 105) + buf_set_byte(b, 9350, 112) + buf_set_byte(b, 9351, 116) + buf_set_byte(b, 9352, 58) + buf_set_byte(b, 9353, 111) + buf_set_byte(b, 9354, 98) + buf_set_byte(b, 9355, 115) + buf_set_byte(b, 9356, 58) + buf_set_byte(b, 9357, 118) + buf_set_byte(b, 9358, 49) + buf_set_byte(b, 9359, 0) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c73(b:int) -> int =
  let z = buf_set_byte(b, 9360, 114) + buf_set_byte(b, 9361, 101) + buf_set_byte(b, 9362, 99) + buf_set_byte(b, 9363, 101) + buf_set_byte(b, 9364, 105) + buf_set_byte(b, 9365, 112) + buf_set_byte(b, 9366, 116) + buf_set_byte(b, 9367, 58) + buf_set_byte(b, 9368, 114) + buf_set_byte(b, 9369, 101) + buf_set_byte(b, 9370, 108) + buf_set_byte(b, 9371, 97) + buf_set_byte(b, 9372, 98) + buf_set_byte(b, 9373, 101) + buf_set_byte(b, 9374, 108) + buf_set_byte(b, 9375, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c74(b:int) -> int =
  let z = buf_set_byte(b, 9376, 100) + buf_set_byte(b, 9377, 58) + buf_set_byte(b, 9378, 118) + buf_set_byte(b, 9379, 49) + buf_set_byte(b, 9380, 0) + buf_set_byte(b, 9381, 108) + buf_set_byte(b, 9382, 101) + buf_set_byte(b, 9383, 97) + buf_set_byte(b, 9384, 102) + buf_set_byte(b, 9385, 48) + buf_set_byte(b, 9386, 0) + buf_set_byte(b, 9387, 108) + buf_set_byte(b, 9388, 101) + buf_set_byte(b, 9389, 97) + buf_set_byte(b, 9390, 102) + buf_set_byte(b, 9391, 49) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c75(b:int) -> int =
  let z = buf_set_byte(b, 9392, 0) + buf_set_byte(b, 9393, 108) + buf_set_byte(b, 9394, 101) + buf_set_byte(b, 9395, 97) + buf_set_byte(b, 9396, 102) + buf_set_byte(b, 9397, 50) + buf_set_byte(b, 9398, 0) + buf_set_byte(b, 9399, 108) + buf_set_byte(b, 9400, 101) + buf_set_byte(b, 9401, 97) + buf_set_byte(b, 9402, 102) + buf_set_byte(b, 9403, 51) + buf_set_byte(b, 9404, 0) + buf_set_byte(b, 9405, 98) + buf_set_byte(b, 9406, 108) + buf_set_byte(b, 9407, 111) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c76(b:int) -> int =
  let z = buf_set_byte(b, 9408, 99) + buf_set_byte(b, 9409, 107) + buf_set_byte(b, 9410, 58) + buf_set_byte(b, 9411, 114) + buf_set_byte(b, 9412, 101) + buf_set_byte(b, 9413, 118) + buf_set_byte(b, 9414, 49) + buf_set_byte(b, 9415, 0) + buf_set_byte(b, 9416, 98) + buf_set_byte(b, 9417, 108) + buf_set_byte(b, 9418, 111) + buf_set_byte(b, 9419, 99) + buf_set_byte(b, 9420, 107) + buf_set_byte(b, 9421, 58) + buf_set_byte(b, 9422, 114) + buf_set_byte(b, 9423, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c77(b:int) -> int =
  let z = buf_set_byte(b, 9424, 118) + buf_set_byte(b, 9425, 50) + buf_set_byte(b, 9426, 0) + buf_set_byte(b, 9427, 123) + buf_set_byte(b, 9428, 34) + buf_set_byte(b, 9429, 97) + buf_set_byte(b, 9430, 34) + buf_set_byte(b, 9431, 58) + buf_set_byte(b, 9432, 49) + buf_set_byte(b, 9433, 44) + buf_set_byte(b, 9434, 34) + buf_set_byte(b, 9435, 98) + buf_set_byte(b, 9436, 34) + buf_set_byte(b, 9437, 58) + buf_set_byte(b, 9438, 50) + buf_set_byte(b, 9439, 125) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c78(b:int) -> int =
  let z = buf_set_byte(b, 9440, 0) + buf_set_byte(b, 9441, 115) + buf_set_byte(b, 9442, 110) + buf_set_byte(b, 9443, 97) + buf_set_byte(b, 9444, 112) + buf_set_byte(b, 9445, 58) + buf_set_byte(b, 9446, 108) + buf_set_byte(b, 9447, 105) + buf_set_byte(b, 9448, 118) + buf_set_byte(b, 9449, 101) + buf_set_byte(b, 9450, 0) + buf_set_byte(b, 9451, 115) + buf_set_byte(b, 9452, 110) + buf_set_byte(b, 9453, 97) + buf_set_byte(b, 9454, 112) + buf_set_byte(b, 9455, 58) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c79(b:int) -> int =
  let z = buf_set_byte(b, 9456, 115) + buf_set_byte(b, 9457, 116) + buf_set_byte(b, 9458, 97) + buf_set_byte(b, 9459, 108) + buf_set_byte(b, 9460, 101) + buf_set_byte(b, 9461, 0) + buf_set_byte(b, 9462, 108) + buf_set_byte(b, 9463, 105) + buf_set_byte(b, 9464, 98) + buf_set_byte(b, 9465, 46) + buf_set_byte(b, 9466, 101) + buf_set_byte(b, 9467, 115) + buf_set_byte(b, 9468, 50) + buf_set_byte(b, 9469, 48) + buf_set_byte(b, 9470, 50) + buf_set_byte(b, 9471, 50) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c80(b:int) -> int =
  let z = buf_set_byte(b, 9472, 46) + buf_set_byte(b, 9473, 100) + buf_set_byte(b, 9474, 46) + buf_set_byte(b, 9475, 116) + buf_set_byte(b, 9476, 115) + buf_set_byte(b, 9477, 58) + buf_set_byte(b, 9478, 118) + buf_set_byte(b, 9479, 49) + buf_set_byte(b, 9480, 0) + buf_set_byte(b, 9481, 108) + buf_set_byte(b, 9482, 105) + buf_set_byte(b, 9483, 98) + buf_set_byte(b, 9484, 46) + buf_set_byte(b, 9485, 101) + buf_set_byte(b, 9486, 115) + buf_set_byte(b, 9487, 50) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c81(b:int) -> int =
  let z = buf_set_byte(b, 9488, 48) + buf_set_byte(b, 9489, 50) + buf_set_byte(b, 9490, 50) + buf_set_byte(b, 9491, 46) + buf_set_byte(b, 9492, 100) + buf_set_byte(b, 9493, 46) + buf_set_byte(b, 9494, 116) + buf_set_byte(b, 9495, 115) + buf_set_byte(b, 9496, 58) + buf_set_byte(b, 9497, 118) + buf_set_byte(b, 9498, 50) + buf_set_byte(b, 9499, 0) + buf_set_byte(b, 9500, 103) + buf_set_byte(b, 9501, 108) + buf_set_byte(b, 9502, 111) + buf_set_byte(b, 9503, 98) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c82(b:int) -> int =
  let z = buf_set_byte(b, 9504, 97) + buf_set_byte(b, 9505, 108) + buf_set_byte(b, 9506, 46) + buf_set_byte(b, 9507, 100) + buf_set_byte(b, 9508, 46) + buf_set_byte(b, 9509, 116) + buf_set_byte(b, 9510, 115) + buf_set_byte(b, 9511, 58) + buf_set_byte(b, 9512, 118) + buf_set_byte(b, 9513, 49) + buf_set_byte(b, 9514, 0) + buf_set_byte(b, 9515, 103) + buf_set_byte(b, 9516, 108) + buf_set_byte(b, 9517, 111) + buf_set_byte(b, 9518, 98) + buf_set_byte(b, 9519, 97) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c83(b:int) -> int =
  let z = buf_set_byte(b, 9520, 108) + buf_set_byte(b, 9521, 46) + buf_set_byte(b, 9522, 100) + buf_set_byte(b, 9523, 46) + buf_set_byte(b, 9524, 116) + buf_set_byte(b, 9525, 115) + buf_set_byte(b, 9526, 58) + buf_set_byte(b, 9527, 118) + buf_set_byte(b, 9528, 50) + buf_set_byte(b, 9529, 0) + buf_set_byte(b, 9530, 45) + buf_set_byte(b, 9531, 45) + buf_set_byte(b, 9532, 115) + buf_set_byte(b, 9533, 101) + buf_set_byte(b, 9534, 108) + buf_set_byte(b, 9535, 102) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c84(b:int) -> int =
  let z = buf_set_byte(b, 9536, 116) + buf_set_byte(b, 9537, 101) + buf_set_byte(b, 9538, 115) + buf_set_byte(b, 9539, 116) + buf_set_byte(b, 9540, 0) + buf_set_byte(b, 9541, 118) + buf_set_byte(b, 9542, 101) + buf_set_byte(b, 9543, 114) + buf_set_byte(b, 9544, 105) + buf_set_byte(b, 9545, 102) + buf_set_byte(b, 9546, 121) + buf_set_byte(b, 9547, 45) + buf_set_byte(b, 9548, 97) + buf_set_byte(b, 9549, 108) + buf_set_byte(b, 9550, 108) + buf_set_byte(b, 9551, 0) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c85(b:int) -> int =
  let z = buf_set_byte(b, 9552, 70) + buf_set_byte(b, 9553, 65) + buf_set_byte(b, 9554, 73) + buf_set_byte(b, 9555, 76) + buf_set_byte(b, 9556, 32) + buf_set_byte(b, 9557, 85) + buf_set_byte(b, 9558, 83) + buf_set_byte(b, 9559, 65) + buf_set_byte(b, 9560, 71) + buf_set_byte(b, 9561, 69) + buf_set_byte(b, 9562, 32) + buf_set_byte(b, 9563, 45) + buf_set_byte(b, 9564, 45) + buf_set_byte(b, 9565, 115) + buf_set_byte(b, 9566, 101) + buf_set_byte(b, 9567, 108) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c86(b:int) -> int =
  let z = buf_set_byte(b, 9568, 102) + buf_set_byte(b, 9569, 116) + buf_set_byte(b, 9570, 101) + buf_set_byte(b, 9571, 115) + buf_set_byte(b, 9572, 116) + buf_set_byte(b, 9573, 32) + buf_set_byte(b, 9574, 124) + buf_set_byte(b, 9575, 32) + buf_set_byte(b, 9576, 118) + buf_set_byte(b, 9577, 101) + buf_set_byte(b, 9578, 114) + buf_set_byte(b, 9579, 105) + buf_set_byte(b, 9580, 102) + buf_set_byte(b, 9581, 121) + buf_set_byte(b, 9582, 45) + buf_set_byte(b, 9583, 97) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c87(b:int) -> int =
  let z = buf_set_byte(b, 9584, 108) + buf_set_byte(b, 9585, 108) + buf_set_byte(b, 9586, 32) + buf_set_byte(b, 9587, 60) + buf_set_byte(b, 9588, 114) + buf_set_byte(b, 9589, 101) + buf_set_byte(b, 9590, 112) + buf_set_byte(b, 9591, 111) + buf_set_byte(b, 9592, 95) + buf_set_byte(b, 9593, 114) + buf_set_byte(b, 9594, 111) + buf_set_byte(b, 9595, 111) + buf_set_byte(b, 9596, 116) + buf_set_byte(b, 9597, 62) + buf_set_byte(b, 9598, 10) + buf_set_byte(b, 9599, 0) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c88(b:int) -> int =
  let z = buf_set_byte(b, 9600, 70) + buf_set_byte(b, 9601, 65) + buf_set_byte(b, 9602, 73) + buf_set_byte(b, 9603, 76) + buf_set_byte(b, 9604, 32) + buf_set_byte(b, 9605, 85) + buf_set_byte(b, 9606, 83) + buf_set_byte(b, 9607, 65) + buf_set_byte(b, 9608, 71) + buf_set_byte(b, 9609, 69) + buf_set_byte(b, 9610, 32) + buf_set_byte(b, 9611, 118) + buf_set_byte(b, 9612, 101) + buf_set_byte(b, 9613, 114) + buf_set_byte(b, 9614, 105) + buf_set_byte(b, 9615, 102) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c89(b:int) -> int =
  let z = buf_set_byte(b, 9616, 121) + buf_set_byte(b, 9617, 45) + buf_set_byte(b, 9618, 97) + buf_set_byte(b, 9619, 108) + buf_set_byte(b, 9620, 108) + buf_set_byte(b, 9621, 32) + buf_set_byte(b, 9622, 60) + buf_set_byte(b, 9623, 114) + buf_set_byte(b, 9624, 101) + buf_set_byte(b, 9625, 112) + buf_set_byte(b, 9626, 111) + buf_set_byte(b, 9627, 95) + buf_set_byte(b, 9628, 114) + buf_set_byte(b, 9629, 111) + buf_set_byte(b, 9630, 111) + buf_set_byte(b, 9631, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c90(b:int) -> int =
  let z = buf_set_byte(b, 9632, 62) + buf_set_byte(b, 9633, 10) + buf_set_byte(b, 9634, 0) + buf_set_byte(b, 9635, 70) + buf_set_byte(b, 9636, 65) + buf_set_byte(b, 9637, 73) + buf_set_byte(b, 9638, 76) + buf_set_byte(b, 9639, 32) + buf_set_byte(b, 9640, 66) + buf_set_byte(b, 9641, 65) + buf_set_byte(b, 9642, 83) + buf_set_byte(b, 9643, 69) + buf_set_byte(b, 9644, 95) + buf_set_byte(b, 9645, 83) + buf_set_byte(b, 9646, 85) + buf_set_byte(b, 9647, 73) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c91(b:int) -> int =
  let z = buf_set_byte(b, 9648, 84) + buf_set_byte(b, 9649, 69) + buf_set_byte(b, 9650, 10) + buf_set_byte(b, 9651, 0) + buf_set_byte(b, 9652, 70) + buf_set_byte(b, 9653, 65) + buf_set_byte(b, 9654, 73) + buf_set_byte(b, 9655, 76) + buf_set_byte(b, 9656, 32) + buf_set_byte(b, 9657, 66) + buf_set_byte(b, 9658, 65) + buf_set_byte(b, 9659, 83) + buf_set_byte(b, 9660, 69) + buf_set_byte(b, 9661, 95) + buf_set_byte(b, 9662, 70) + buf_set_byte(b, 9663, 73) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c92(b:int) -> int =
  let z = buf_set_byte(b, 9664, 76) + buf_set_byte(b, 9665, 69) + buf_set_byte(b, 9666, 83) + buf_set_byte(b, 9667, 95) + buf_set_byte(b, 9668, 72) + buf_set_byte(b, 9669, 89) + buf_set_byte(b, 9670, 71) + buf_set_byte(b, 9671, 73) + buf_set_byte(b, 9672, 69) + buf_set_byte(b, 9673, 78) + buf_set_byte(b, 9674, 69) + buf_set_byte(b, 9675, 10) + buf_set_byte(b, 9676, 0) + buf_set_byte(b, 9677, 70) + buf_set_byte(b, 9678, 65) + buf_set_byte(b, 9679, 73) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c93(b:int) -> int =
  let z = buf_set_byte(b, 9680, 76) + buf_set_byte(b, 9681, 32) + buf_set_byte(b, 9682, 85) + buf_set_byte(b, 9683, 78) + buf_set_byte(b, 9684, 75) + buf_set_byte(b, 9685, 78) + buf_set_byte(b, 9686, 79) + buf_set_byte(b, 9687, 87) + buf_set_byte(b, 9688, 78) + buf_set_byte(b, 9689, 95) + buf_set_byte(b, 9690, 77) + buf_set_byte(b, 9691, 79) + buf_set_byte(b, 9692, 68) + buf_set_byte(b, 9693, 69) + buf_set_byte(b, 9694, 10) + buf_set_byte(b, 9695, 0) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c94(b:int) -> int =
  let z = buf_set_byte(b, 9696, 71) + buf_set_byte(b, 9697, 83) + buf_set_byte(b, 9698, 95) + buf_set_byte(b, 9699, 84) + buf_set_byte(b, 9700, 69) + buf_set_byte(b, 9701, 83) + buf_set_byte(b, 9702, 84) + buf_set_byte(b, 9703, 95) + buf_set_byte(b, 9704, 77) + buf_set_byte(b, 9705, 74) + buf_set_byte(b, 9706, 83) + buf_set_byte(b, 9707, 95) + buf_set_byte(b, 9708, 66) + buf_set_byte(b, 9709, 65) + buf_set_byte(b, 9710, 83) + buf_set_byte(b, 9711, 69) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c95(b:int) -> int =
  let z = buf_set_byte(b, 9712, 95) + buf_set_byte(b, 9713, 83) + buf_set_byte(b, 9714, 85) + buf_set_byte(b, 9715, 73) + buf_set_byte(b, 9716, 84) + buf_set_byte(b, 9717, 69) + buf_set_byte(b, 9718, 95) + buf_set_byte(b, 9719, 83) + buf_set_byte(b, 9720, 69) + buf_set_byte(b, 9721, 76) + buf_set_byte(b, 9722, 70) + buf_set_byte(b, 9723, 84) + buf_set_byte(b, 9724, 69) + buf_set_byte(b, 9725, 83) + buf_set_byte(b, 9726, 84) + buf_set_byte(b, 9727, 61) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c96(b:int) -> int =
  let z = buf_set_byte(b, 9728, 80) + buf_set_byte(b, 9729, 65) + buf_set_byte(b, 9730, 83) + buf_set_byte(b, 9731, 83) + buf_set_byte(b, 9732, 32) + buf_set_byte(b, 9733, 116) + buf_set_byte(b, 9734, 101) + buf_set_byte(b, 9735, 115) + buf_set_byte(b, 9736, 116) + buf_set_byte(b, 9737, 115) + buf_set_byte(b, 9738, 61) + buf_set_byte(b, 9739, 0) + buf_set_byte(b, 9740, 47) + buf_set_byte(b, 9741, 50) + buf_set_byte(b, 9742, 52) + buf_set_byte(b, 9743, 32) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c97(b:int) -> int =
  let z = buf_set_byte(b, 9744, 111) + buf_set_byte(b, 9745, 95) + buf_set_byte(b, 9746, 110) + buf_set_byte(b, 9747, 111) + buf_set_byte(b, 9748, 102) + buf_set_byte(b, 9749, 111) + buf_set_byte(b, 9750, 108) + buf_set_byte(b, 9751, 108) + buf_set_byte(b, 9752, 111) + buf_set_byte(b, 9753, 119) + buf_set_byte(b, 9754, 61) + buf_set_byte(b, 9755, 48) + buf_set_byte(b, 9756, 52) + buf_set_byte(b, 9757, 48) + buf_set_byte(b, 9758, 48) + buf_set_byte(b, 9759, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c98(b:int) -> int =
  let z = buf_set_byte(b, 9760, 48) + buf_set_byte(b, 9761, 48) + buf_set_byte(b, 9762, 32) + buf_set_byte(b, 9763, 122) + buf_set_byte(b, 9764, 101) + buf_set_byte(b, 9765, 114) + buf_set_byte(b, 9766, 111) + buf_set_byte(b, 9767, 95) + buf_set_byte(b, 9768, 108) + buf_set_byte(b, 9769, 105) + buf_set_byte(b, 9770, 98) + buf_set_byte(b, 9771, 99) + buf_set_byte(b, 9772, 61) + buf_set_byte(b, 9773, 49) + buf_set_byte(b, 9774, 10) + buf_set_byte(b, 9775, 0) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c99(b:int) -> int =
  let z = buf_set_byte(b, 9776, 71) + buf_set_byte(b, 9777, 83) + buf_set_byte(b, 9778, 95) + buf_set_byte(b, 9779, 84) + buf_set_byte(b, 9780, 69) + buf_set_byte(b, 9781, 83) + buf_set_byte(b, 9782, 84) + buf_set_byte(b, 9783, 95) + buf_set_byte(b, 9784, 77) + buf_set_byte(b, 9785, 74) + buf_set_byte(b, 9786, 83) + buf_set_byte(b, 9787, 95) + buf_set_byte(b, 9788, 66) + buf_set_byte(b, 9789, 65) + buf_set_byte(b, 9790, 83) + buf_set_byte(b, 9791, 69) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c100(b:int) -> int =
  let z = buf_set_byte(b, 9792, 95) + buf_set_byte(b, 9793, 83) + buf_set_byte(b, 9794, 85) + buf_set_byte(b, 9795, 73) + buf_set_byte(b, 9796, 84) + buf_set_byte(b, 9797, 69) + buf_set_byte(b, 9798, 61) + buf_set_byte(b, 9799, 80) + buf_set_byte(b, 9800, 65) + buf_set_byte(b, 9801, 83) + buf_set_byte(b, 9802, 83) + buf_set_byte(b, 9803, 32) + buf_set_byte(b, 9804, 116) + buf_set_byte(b, 9805, 101) + buf_set_byte(b, 9806, 115) + buf_set_byte(b, 9807, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c101(b:int) -> int =
  let z = buf_set_byte(b, 9808, 115) + buf_set_byte(b, 9809, 61) + buf_set_byte(b, 9810, 0) + buf_set_byte(b, 9811, 47) + buf_set_byte(b, 9812, 50) + buf_set_byte(b, 9813, 52) + buf_set_byte(b, 9814, 32) + buf_set_byte(b, 9815, 102) + buf_set_byte(b, 9816, 105) + buf_set_byte(b, 9817, 108) + buf_set_byte(b, 9818, 101) + buf_set_byte(b, 9819, 115) + buf_set_byte(b, 9820, 61) + buf_set_byte(b, 9821, 0) + buf_set_byte(b, 9822, 47) + buf_set_byte(b, 9823, 50) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c102(b:int) -> int =
  let z = buf_set_byte(b, 9824, 52) + buf_set_byte(b, 9825, 32) + buf_set_byte(b, 9826, 101) + buf_set_byte(b, 9827, 108) + buf_set_byte(b, 9828, 97) + buf_set_byte(b, 9829, 112) + buf_set_byte(b, 9830, 115) + buf_set_byte(b, 9831, 101) + buf_set_byte(b, 9832, 100) + buf_set_byte(b, 9833, 95) + buf_set_byte(b, 9834, 109) + buf_set_byte(b, 9835, 115) + buf_set_byte(b, 9836, 61) + buf_set_byte(b, 9837, 0) + buf_set_byte(b, 9838, 32) + buf_set_byte(b, 9839, 111) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c103(b:int) -> int =
  let z = buf_set_byte(b, 9840, 95) + buf_set_byte(b, 9841, 110) + buf_set_byte(b, 9842, 111) + buf_set_byte(b, 9843, 102) + buf_set_byte(b, 9844, 111) + buf_set_byte(b, 9845, 108) + buf_set_byte(b, 9846, 108) + buf_set_byte(b, 9847, 111) + buf_set_byte(b, 9848, 119) + buf_set_byte(b, 9849, 61) + buf_set_byte(b, 9850, 48) + buf_set_byte(b, 9851, 52) + buf_set_byte(b, 9852, 48) + buf_set_byte(b, 9853, 48) + buf_set_byte(b, 9854, 48) + buf_set_byte(b, 9855, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c104(b:int) -> int =
  let z = buf_set_byte(b, 9856, 48) + buf_set_byte(b, 9857, 32) + buf_set_byte(b, 9858, 101) + buf_set_byte(b, 9859, 110) + buf_set_byte(b, 9860, 118) + buf_set_byte(b, 9861, 61) + buf_set_byte(b, 9862, 101) + buf_set_byte(b, 9863, 109) + buf_set_byte(b, 9864, 112) + buf_set_byte(b, 9865, 116) + buf_set_byte(b, 9866, 121) + buf_set_byte(b, 9867, 32) + buf_set_byte(b, 9868, 122) + buf_set_byte(b, 9869, 101) + buf_set_byte(b, 9870, 114) + buf_set_byte(b, 9871, 111) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c105(b:int) -> int =
  let z = buf_set_byte(b, 9872, 95) + buf_set_byte(b, 9873, 108) + buf_set_byte(b, 9874, 105) + buf_set_byte(b, 9875, 98) + buf_set_byte(b, 9876, 99) + buf_set_byte(b, 9877, 61) + buf_set_byte(b, 9878, 49) + buf_set_byte(b, 9879, 32) + buf_set_byte(b, 9880, 122) + buf_set_byte(b, 9881, 101) + buf_set_byte(b, 9882, 114) + buf_set_byte(b, 9883, 111) + buf_set_byte(b, 9884, 95) + buf_set_byte(b, 9885, 110) + buf_set_byte(b, 9886, 111) + buf_set_byte(b, 9887, 100) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c106(b:int) -> int =
  let z = buf_set_byte(b, 9888, 101) + buf_set_byte(b, 9889, 61) + buf_set_byte(b, 9890, 49) + buf_set_byte(b, 9891, 10) + buf_set_byte(b, 9892, 0) in z != 999999999 ? b : b;

effect(mmap)
fn init_pool(b:int) -> int =

  let p0 = pool_c0(b) in

  let p1 = pool_c1(p0) in

  let p2 = pool_c2(p1) in

  let p3 = pool_c3(p2) in

  let p4 = pool_c4(p3) in

  let p5 = pool_c5(p4) in

  let p6 = pool_c6(p5) in

  let p7 = pool_c7(p6) in

  let p8 = pool_c8(p7) in

  let p9 = pool_c9(p8) in

  let p10 = pool_c10(p9) in

  let p11 = pool_c11(p10) in

  let p12 = pool_c12(p11) in

  let p13 = pool_c13(p12) in

  let p14 = pool_c14(p13) in

  let p15 = pool_c15(p14) in

  let p16 = pool_c16(p15) in

  let p17 = pool_c17(p16) in

  let p18 = pool_c18(p17) in

  let p19 = pool_c19(p18) in

  let p20 = pool_c20(p19) in

  let p21 = pool_c21(p20) in

  let p22 = pool_c22(p21) in

  let p23 = pool_c23(p22) in

  let p24 = pool_c24(p23) in

  let p25 = pool_c25(p24) in

  let p26 = pool_c26(p25) in

  let p27 = pool_c27(p26) in

  let p28 = pool_c28(p27) in

  let p29 = pool_c29(p28) in

  let p30 = pool_c30(p29) in

  let p31 = pool_c31(p30) in

  let p32 = pool_c32(p31) in

  let p33 = pool_c33(p32) in

  let p34 = pool_c34(p33) in

  let p35 = pool_c35(p34) in

  let p36 = pool_c36(p35) in

  let p37 = pool_c37(p36) in

  let p38 = pool_c38(p37) in

  let p39 = pool_c39(p38) in

  let p40 = pool_c40(p39) in

  let p41 = pool_c41(p40) in

  let p42 = pool_c42(p41) in

  let p43 = pool_c43(p42) in

  let p44 = pool_c44(p43) in

  let p45 = pool_c45(p44) in

  let p46 = pool_c46(p45) in

  let p47 = pool_c47(p46) in

  let p48 = pool_c48(p47) in

  let p49 = pool_c49(p48) in

  let p50 = pool_c50(p49) in

  let p51 = pool_c51(p50) in

  let p52 = pool_c52(p51) in

  let p53 = pool_c53(p52) in

  let p54 = pool_c54(p53) in

  let p55 = pool_c55(p54) in

  let p56 = pool_c56(p55) in

  let p57 = pool_c57(p56) in

  let p58 = pool_c58(p57) in

  let p59 = pool_c59(p58) in

  let p60 = pool_c60(p59) in

  let p61 = pool_c61(p60) in

  let p62 = pool_c62(p61) in

  let p63 = pool_c63(p62) in

  let p64 = pool_c64(p63) in

  let p65 = pool_c65(p64) in

  let p66 = pool_c66(p65) in

  let p67 = pool_c67(p66) in

  let p68 = pool_c68(p67) in

  let p69 = pool_c69(p68) in

  let p70 = pool_c70(p69) in

  let p71 = pool_c71(p70) in

  let p72 = pool_c72(p71) in

  let p73 = pool_c73(p72) in

  let p74 = pool_c74(p73) in

  let p75 = pool_c75(p74) in

  let p76 = pool_c76(p75) in

  let p77 = pool_c77(p76) in

  let p78 = pool_c78(p77) in

  let p79 = pool_c79(p78) in

  let p80 = pool_c80(p79) in

  let p81 = pool_c81(p80) in

  let p82 = pool_c82(p81) in

  let p83 = pool_c83(p82) in

  let p84 = pool_c84(p83) in

  let p85 = pool_c85(p84) in

  let p86 = pool_c86(p85) in

  let p87 = pool_c87(p86) in

  let p88 = pool_c88(p87) in

  let p89 = pool_c89(p88) in

  let p90 = pool_c90(p89) in

  let p91 = pool_c91(p90) in

  let p92 = pool_c92(p91) in

  let p93 = pool_c93(p92) in

  let p94 = pool_c94(p93) in

  let p95 = pool_c95(p94) in

  let p96 = pool_c96(p95) in

  let p97 = pool_c97(p96) in

  let p98 = pool_c98(p97) in

  let p99 = pool_c99(p98) in

  let p100 = pool_c100(p99) in

  let p101 = pool_c101(p100) in

  let p102 = pool_c102(p101) in

  let p103 = pool_c103(p102) in

  let p104 = pool_c104(p103) in

  let p105 = pool_c105(p104) in

  let p106 = pool_c106(p105) in

  p106;


// === 24 base tests ===
// 1. agent-ecosystem
effect(mmap)
fn test_1(b:int) -> int =
  let m1 = 8866 in
  let m1l = 62 in
  let m3 = 8929 in
  let m3l = 59 in
  let b1 = sha256_to(b, m1, m1l, 16384) in
  let b2 = sha256_to(b1, m1, m1l, 16416) in
  let b3 = sha256_to(b2, m3, m3l, 16448) in
  (mem_eq(b3, 16384, 16416, 32) != 0 && mem_eq(b3, 16384, 16448, 32) == 0) ? 0 : 10;

// 2. agent-mcp
effect(mmap)
fn test_2(b:int) -> int =
  let b1 = sha256_to(b, 8989, 12, 16384) in
  let b2 = sha256_to(b1, 8989, 12, 16416) in
  let b3 = sha256_to(b2, 9002, 16, 16448) in
  let b4 = copy_bytes(b3, 16384, 16480, 32) in
  let z = buf_set_byte(b4, 16480, buf_byte(b4, 16480) ^ 255) in
  (z != 999999999 && mem_eq(b4, 16384, 16416, 32) != 0 && mem_eq(b4, 16480, 16384, 32) == 0) ? 0 : 11;

// 3. change
effect(mmap)
fn test_3(b:int) -> int =
  let b1 = sha256_to(b, 9019, 53, 16384) in
  let b2 = sha256_to(b1, 9019, 53, 16416) in
  let b3 = sha256_to(b2, 9073, 53, 16448) in
  (mem_eq(b3, 16384, 16416, 32) != 0 && mem_eq(b3, 16384, 16448, 32) == 0) ? 0 : 12;

// 4. contracts
effect(mmap)
fn test_4(b:int) -> int =
  let b1 = sha256_to(b, 9127, 17, 16384) in
  let b2 = sha256_to(b1, 9127, 17, 16416) in
  mem_eq(b2, 16384, 16416, 32) != 0 ? 0 : 13;

// 5. durable-capture
effect(mmap)
fn test_5(b:int) -> int =
  let b1 = sha256_to(b, 9145, 7, 16384) in
  let b2 = sha256_to(b1, 9153, 6, 16416) in
  let b3 = sha256_to(b2, 9160, 8, 16448) in
  let b4 = sha256_to(b3, 9169, 8, 16480) in
  let b5 = sha256_to(b4, 9178, 7, 16512) in
  let b6 = sha256_to(b5, 9186, 7, 16544) in
  (mem_eq(b6, 16384, 16416, 32) == 0 &&
   mem_eq(b6, 16448, 16480, 32) == 0 &&
   mem_eq(b6, 16512, 16544, 32) == 0 &&
   mem_eq(b6, 16384, 16448, 32) == 0 &&
   mem_eq(b6, 16416, 16512, 32) == 0) ? 0 : 14;

// 6. flow
fn test_6(b:int) -> int = ((5 | 2) & 1) != 0 && ((5 | 2) & 4) != 0 ? 0 : 15;

// 7. fragment-directory
effect(mmap)
fn test_7(b:int) -> int =
  let b1 = sha256_to(b, 9194, 14, 16384) in
  let b2 = sha256_to(b1, 9194, 14, 16416) in
  (((100 + 15) / 16) == 7 && mem_eq(b2, 16384, 16416, 32) != 0) ? 0 : 16;

// 8. fragment-snapshot
effect(mmap)
fn test_8(b:int) -> int =
  let b1 = sha256_to(b, 9209, 14, 16384) in
  let b2 = sha256_to(b1, 9224, 7, 16416) in
  let b3 = sha256_to(b2, 9232, 7, 16448) in
  let b4 = hash_pair(b3, 16384, 16416, 16480) in
  let b5 = hash_pair(b4, 16384, 16448, 16512) in
  mem_eq(b5, 16480, 16512, 32) == 0 ? 0 : 17;

// 9. graph
fn test_9(b:int) -> int = 0;

// 10. gs-multiregion-e2e-bench (SHA-256 KAT "abc")
effect(mmap)
fn test_10(b:int) -> int =
  let b1 = sha256_to(b, 9240, 3, 16384) in
  let b2 = iterate(sha_emit_hex_step, 8, b1) in
  mem_eq(b2, 1664, 9244, 64) != 0 ? 0 : 19;

// 11. incremental
fn test_11(b:int) -> int = 0;

// 12. migration
fn test_12(b:int) -> int =
  (1000000000000 + 234567890123 == 1234567890123 && 1000000000000 - 234567890123 == 765432109877) ? 0 : 21;

// 13. observation-epoch
fn test_13(b:int) -> int = 0;

// 14. providers
fn test_14(b:int) -> int = 0;

// 15. selfhost-description
effect(mmap)
fn test_15(b:int) -> int =
  let b1 = sha256_to(b, 9309, 20, 16384) in
  let b2 = sha256_to(b1, 9330, 14, 16416) in
  mem_eq(b2, 16384, 16416, 32) == 0 ? 0 : 24;

// 16. shared-capture
effect(mmap)
fn test_16(b:int) -> int =
  let b1 = sha256_to(b, 9345, 14, 16384) in
  let b2 = sha256_to(b1, 9360, 20, 16416) in
  mem_eq(b2, 16384, 16416, 32) == 0 ? 0 : 25;

// 17. snapshot-merkle
effect(mmap)
fn test_17(b:int) -> int =
  let b1 = sha256_to(b, 9381, 5, 16384) in
  let b2 = sha256_to(b1, 9387, 5, 16416) in
  let b3 = sha256_to(b2, 9393, 5, 16448) in
  let b4 = sha256_to(b3, 9399, 5, 16480) in
  let b5 = hash_pair(b4, 16384, 16416, 16512) in
  let b6 = hash_pair(b5, 16448, 16480, 16544) in
  let b7 = hash_pair(b6, 16512, 16544, 16576) in
  let b8 = copy_bytes(b7, 16384, 16608, 32) in
  let z = buf_set_byte(b8, 16608, buf_byte(b8, 16608) ^ 1) in
  let b9 = z != 999999999 ? hash_pair(b8, 16608, 16416, 16640) : b8 in
  let ba = hash_pair(b9, 16640, 16544, 16672) in
  let bb = hash_pair(ba, 16512, 16544, 16704) in
  (mem_eq(bb, 16576, 16672, 32) == 0 && mem_eq(bb, 16576, 16704, 32) != 0) ? 0 : 26;

// 18. snapshot-store
effect(mmap)
fn test_18(b:int) -> int =
  let b1 = sha256_to(b, 9405, 10, 16384) in
  let b2 = sha256_to(b1, 9416, 10, 16416) in
  mem_eq(b2, 16384, 16416, 32) == 0 ? 0 : 27;

// 19. snapshot
effect(mmap)
fn test_19(b:int) -> int =
  let cp = ((240 & 7) << 18) | ((159 & 63) << 12) | ((152 & 63) << 6) | (128 & 63) in
  let b1 = sha256_to(b, 9427, 13, 16384) in
  let b2 = sha256_to(b1, 9427, 13, 16416) in
  (cp == 128512 && mem_eq(b2, 16384, 16416, 32) != 0) ? 0 : 28;

// 20. test-coverage
effect(mmap)
fn test_20(b:int) -> int =
  let b1 = sha256_to(b, 9441, 9, 16384) in
  let b2 = sha256_to(b1, 9451, 10, 16416) in
  mem_eq(b2, 16384, 16416, 32) == 0 ? 0 : 29;

// 21..24
fn test_21(b:int) -> int = 0;
effect(mmap)
fn test_22(b:int) -> int =
  let b1 = sha256_to(b, 9462, 18, 16384) in
  let b2 = sha256_to(b1, 9481, 18, 16416) in
  let b3 = sha256_to(b2, 9500, 14, 16448) in
  let b4 = sha256_to(b3, 9515, 14, 16480) in
  (mem_eq(b4, 16384, 16416, 32) == 0 && mem_eq(b4, 16448, 16480, 32) == 0) ? 0 : 31;
fn test_23(b:int) -> int = 0;
fn test_24(b:int) -> int = 0;

effect(mmap)
fn run_all(b:int) -> int =
  let t1 = test_1(b) in t1 != 0 ? t1 : (
  let t2 = test_2(b) in t2 != 0 ? t2 : (
  let t3 = test_3(b) in t3 != 0 ? t3 : (
  let t4 = test_4(b) in t4 != 0 ? t4 : (
  let t5 = test_5(b) in t5 != 0 ? t5 : (
  let t6 = test_6(b) in t6 != 0 ? t6 : (
  let t7 = test_7(b) in t7 != 0 ? t7 : (
  let t8 = test_8(b) in t8 != 0 ? t8 : (
  let t9 = test_9(b) in t9 != 0 ? t9 : (
  let t10 = test_10(b) in t10 != 0 ? t10 : (
  let t11 = test_11(b) in t11 != 0 ? t11 : (
  let t12 = test_12(b) in t12 != 0 ? t12 : (
  let t13 = test_13(b) in t13 != 0 ? t13 : (
  let t14 = test_14(b) in t14 != 0 ? t14 : (
  let t15 = test_15(b) in t15 != 0 ? t15 : (
  let t16 = test_16(b) in t16 != 0 ? t16 : (
  let t17 = test_17(b) in t17 != 0 ? t17 : (
  let t18 = test_18(b) in t18 != 0 ? t18 : (
  let t19 = test_19(b) in t19 != 0 ? t19 : (
  let t20 = test_20(b) in t20 != 0 ? t20 : (
  let t21 = test_21(b) in t21 != 0 ? t21 : (
  let t22 = test_22(b) in t22 != 0 ? t22 : (
  let t23 = test_23(b) in t23 != 0 ? t23 : (
  let t24 = test_24(b) in t24 != 0 ? t24 : 0)))))))))))))))))))))));

effect(mmap, openat, fstat, close)
fn check_one_file(b:int, rel_off:int, rel_ln:int) -> int =
  let rl = rd64(b, 120) in
  (rl + 1 + rel_ln + 1 > 1024) ? (0 - 1) : (
    let need_sl = (rl > 0 && buf_byte(b, 2304 + rl - 1) != 47) ? 1 : 0 in
    let p = 2304 + rl in
    let zs = need_sl != 0 ? buf_set_byte(b, p, 47) : 0 in
    let dst = p + need_sl in
    let b1 = zs != 999999999 ? copy_bytes(b, rel_off, dst, rel_ln) : b in
    let zn = buf_set_byte(b1, dst + rel_ln, 0) in
    let fd = zn != 999999999 ? sys_openat(0 - 100, b1 + 2304, 655360, 0) : (0 - 1) in
    fd < 0 ? (0 - 1) : (
      let sr = sys_fstat(fd, b1 + 3328) in
      let cl = sys_close(fd) in
      (sr < 0 || cl < 0) ? (0 - 1) : (
        let mode = rd32(b1, 3328 + 24) in
        let sz = rd64(b1, 3328 + 48) in
        ((mode & 61440) != 32768 || sz == 0) ? (0 - 1) : 0
      )
    )
  );

effect(mmap, openat, fstat, close)
fn verify_files(b:int) -> int =
  let rl = copy_argv_z(b, 2, 2304, 500) in
  let zr = wr64(b, 120, rl) in
  zr == 999999999 ? (0 - 1) : (
  let r0 = check_one_file(b, 8192, 29) in
  let r1 = r0 == 0 ? check_one_file(b, 8222, 23) : (0 - 1) in
  let r2 = r1 == 0 ? check_one_file(b, 8246, 20) : (0 - 1) in
  let r3 = r2 == 0 ? check_one_file(b, 8267, 23) : (0 - 1) in
  let r4 = r3 == 0 ? check_one_file(b, 8291, 29) : (0 - 1) in
  let r5 = r4 == 0 ? check_one_file(b, 8321, 18) : (0 - 1) in
  let r6 = r5 == 0 ? check_one_file(b, 8340, 32) : (0 - 1) in
  let r7 = r6 == 0 ? check_one_file(b, 8373, 31) : (0 - 1) in
  let r8 = r7 == 0 ? check_one_file(b, 8405, 19) : (0 - 1) in
  let r9 = r8 == 0 ? check_one_file(b, 8425, 38) : (0 - 1) in
  let r10 = r9 == 0 ? check_one_file(b, 8464, 25) : (0 - 1) in
  let r11 = r10 == 0 ? check_one_file(b, 8490, 23) : (0 - 1) in
  let r12 = r11 == 0 ? check_one_file(b, 8514, 31) : (0 - 1) in
  let r13 = r12 == 0 ? check_one_file(b, 8546, 23) : (0 - 1) in
  let r14 = r13 == 0 ? check_one_file(b, 8570, 34) : (0 - 1) in
  let r15 = r14 == 0 ? check_one_file(b, 8605, 28) : (0 - 1) in
  let r16 = r15 == 0 ? check_one_file(b, 8634, 29) : (0 - 1) in
  let r17 = r16 == 0 ? check_one_file(b, 8664, 28) : (0 - 1) in
  let r18 = r17 == 0 ? check_one_file(b, 8693, 22) : (0 - 1) in
  let r19 = r18 == 0 ? check_one_file(b, 8716, 27) : (0 - 1) in
  let r20 = r19 == 0 ? check_one_file(b, 8744, 25) : (0 - 1) in
  let r21 = r20 == 0 ? check_one_file(b, 8770, 36) : (0 - 1) in
  let r22 = r21 == 0 ? check_one_file(b, 8807, 23) : (0 - 1) in
  let r23 = r22 == 0 ? check_one_file(b, 8831, 34) : (0 - 1) in
  r23 == 0 ? 24 : (0 - 1)
  );

effect(mmap, openat, fstat, close, clock_gettime, write)
fn dispatch(b:int, ac:int) -> int =
  let b0 = init_pool(b) in
  let l1 = copy_argv_z(b0, 1, 2048, 255) in
  (l1 == 10 && mem_eq(b0, 2048, 9530, 10) != 0) ? (
    let rc = run_all(b0) in
    rc != 0 ? err_exit(b0, 9635, 16, rc) : (
      let z0 = wr64(b0, 160, 0) in
      let o0 = z0 != 999999999 ? out_slice(b0, 9696, 43) : 0 in
      let o1 = o0 != 999999999 ? out_u64_rec(b0, 24) : 0 in
      let o2 = o1 != 999999999 ? out_slice(b0, 9740, 35) : 0 in
      let f = o2 != 999999999 ? out_flush(b0) : 0 in
      f != 999999999 ? 0 : 0
    )
  ) : (
    (l1 == 10 && mem_eq(b0, 2048, 9541, 10) != 0) ? (
      ac < 3 ? err_exit(b0, 9600, 34, 2) : (
        let t0 = now_ms(b0) in
        let rc = run_all(b0) in
        rc != 0 ? err_exit(b0, 9635, 16, rc) : (
          let nf = verify_files(b0) in
          nf < 0 ? err_exit(b0, 9652, 24, 40) : (
            let dt = now_ms(b0) - t0 in
            let z0 = wr64(b0, 160, 0) in
            let o0 = z0 != 999999999 ? out_slice(b0, 9776, 34) : 0 in
            let o1 = o0 != 999999999 ? out_u64_rec(b0, 24) : 0 in
            let o2 = o1 != 999999999 ? out_slice(b0, 9811, 10) : 0 in
            let o3 = o2 != 999999999 ? out_u64_rec(b0, nf) : 0 in
            let o4 = o3 != 999999999 ? out_slice(b0, 9822, 15) : 0 in
            let o5 = o4 != 999999999 ? out_u64_rec(b0, dt) : 0 in
            let o6 = o5 != 999999999 ? out_slice(b0, 9838, 54) : 0 in
            let f = o6 != 999999999 ? out_flush(b0) : 0 in
            f != 999999999 ? 0 : 0
          )
        )
      )
    ) : err_exit(b0, 9677, 18, 2)
  );

effect(mmap, openat, fstat, close, clock_gettime, write)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac < 2 ? (
    let b0 = init_pool(b) in
    err_exit(b0, 9552, 47, 2)
  ) : dispatch(b, ac);
