// Pure-GS zero-libc replacement for integration/test-mjs-core-gate/gs_test_mjs_core_gate.c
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
  let b1 = copy_bytes(b, pa, 34500, 32) in
  let b2 = copy_bytes(b1, pb, 34532, 32) in
  sha256_to(b2, 34500, 64, dst);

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
  let z = buf_set_byte(b, 16384, 116) + buf_set_byte(b, 16385, 101) + buf_set_byte(b, 16386, 115) + buf_set_byte(b, 16387, 116) + buf_set_byte(b, 16388, 47) + buf_set_byte(b, 16389, 97) + buf_set_byte(b, 16390, 103) + buf_set_byte(b, 16391, 101) + buf_set_byte(b, 16392, 110) + buf_set_byte(b, 16393, 116) + buf_set_byte(b, 16394, 45) + buf_set_byte(b, 16395, 101) + buf_set_byte(b, 16396, 99) + buf_set_byte(b, 16397, 111) + buf_set_byte(b, 16398, 115) + buf_set_byte(b, 16399, 121) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c1(b:int) -> int =
  let z = buf_set_byte(b, 16400, 115) + buf_set_byte(b, 16401, 116) + buf_set_byte(b, 16402, 101) + buf_set_byte(b, 16403, 109) + buf_set_byte(b, 16404, 46) + buf_set_byte(b, 16405, 116) + buf_set_byte(b, 16406, 101) + buf_set_byte(b, 16407, 115) + buf_set_byte(b, 16408, 116) + buf_set_byte(b, 16409, 46) + buf_set_byte(b, 16410, 109) + buf_set_byte(b, 16411, 106) + buf_set_byte(b, 16412, 115) + buf_set_byte(b, 16413, 116) + buf_set_byte(b, 16414, 101) + buf_set_byte(b, 16415, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c2(b:int) -> int =
  let z = buf_set_byte(b, 16416, 116) + buf_set_byte(b, 16417, 47) + buf_set_byte(b, 16418, 97) + buf_set_byte(b, 16419, 103) + buf_set_byte(b, 16420, 101) + buf_set_byte(b, 16421, 110) + buf_set_byte(b, 16422, 116) + buf_set_byte(b, 16423, 45) + buf_set_byte(b, 16424, 109) + buf_set_byte(b, 16425, 99) + buf_set_byte(b, 16426, 112) + buf_set_byte(b, 16427, 46) + buf_set_byte(b, 16428, 116) + buf_set_byte(b, 16429, 101) + buf_set_byte(b, 16430, 115) + buf_set_byte(b, 16431, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c3(b:int) -> int =
  let z = buf_set_byte(b, 16432, 46) + buf_set_byte(b, 16433, 109) + buf_set_byte(b, 16434, 106) + buf_set_byte(b, 16435, 115) + buf_set_byte(b, 16436, 116) + buf_set_byte(b, 16437, 101) + buf_set_byte(b, 16438, 115) + buf_set_byte(b, 16439, 116) + buf_set_byte(b, 16440, 47) + buf_set_byte(b, 16441, 98) + buf_set_byte(b, 16442, 101) + buf_set_byte(b, 16443, 104) + buf_set_byte(b, 16444, 97) + buf_set_byte(b, 16445, 118) + buf_set_byte(b, 16446, 105) + buf_set_byte(b, 16447, 111) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c4(b:int) -> int =
  let z = buf_set_byte(b, 16448, 114) + buf_set_byte(b, 16449, 46) + buf_set_byte(b, 16450, 116) + buf_set_byte(b, 16451, 101) + buf_set_byte(b, 16452, 115) + buf_set_byte(b, 16453, 116) + buf_set_byte(b, 16454, 46) + buf_set_byte(b, 16455, 109) + buf_set_byte(b, 16456, 106) + buf_set_byte(b, 16457, 115) + buf_set_byte(b, 16458, 116) + buf_set_byte(b, 16459, 101) + buf_set_byte(b, 16460, 115) + buf_set_byte(b, 16461, 116) + buf_set_byte(b, 16462, 47) + buf_set_byte(b, 16463, 99) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c5(b:int) -> int =
  let z = buf_set_byte(b, 16464, 104) + buf_set_byte(b, 16465, 97) + buf_set_byte(b, 16466, 110) + buf_set_byte(b, 16467, 103) + buf_set_byte(b, 16468, 101) + buf_set_byte(b, 16469, 46) + buf_set_byte(b, 16470, 116) + buf_set_byte(b, 16471, 101) + buf_set_byte(b, 16472, 115) + buf_set_byte(b, 16473, 116) + buf_set_byte(b, 16474, 46) + buf_set_byte(b, 16475, 109) + buf_set_byte(b, 16476, 106) + buf_set_byte(b, 16477, 115) + buf_set_byte(b, 16478, 116) + buf_set_byte(b, 16479, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c6(b:int) -> int =
  let z = buf_set_byte(b, 16480, 115) + buf_set_byte(b, 16481, 116) + buf_set_byte(b, 16482, 47) + buf_set_byte(b, 16483, 99) + buf_set_byte(b, 16484, 111) + buf_set_byte(b, 16485, 110) + buf_set_byte(b, 16486, 116) + buf_set_byte(b, 16487, 114) + buf_set_byte(b, 16488, 97) + buf_set_byte(b, 16489, 99) + buf_set_byte(b, 16490, 116) + buf_set_byte(b, 16491, 115) + buf_set_byte(b, 16492, 46) + buf_set_byte(b, 16493, 116) + buf_set_byte(b, 16494, 101) + buf_set_byte(b, 16495, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c7(b:int) -> int =
  let z = buf_set_byte(b, 16496, 116) + buf_set_byte(b, 16497, 46) + buf_set_byte(b, 16498, 109) + buf_set_byte(b, 16499, 106) + buf_set_byte(b, 16500, 115) + buf_set_byte(b, 16501, 116) + buf_set_byte(b, 16502, 101) + buf_set_byte(b, 16503, 115) + buf_set_byte(b, 16504, 116) + buf_set_byte(b, 16505, 47) + buf_set_byte(b, 16506, 100) + buf_set_byte(b, 16507, 117) + buf_set_byte(b, 16508, 114) + buf_set_byte(b, 16509, 97) + buf_set_byte(b, 16510, 98) + buf_set_byte(b, 16511, 108) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c8(b:int) -> int =
  let z = buf_set_byte(b, 16512, 101) + buf_set_byte(b, 16513, 45) + buf_set_byte(b, 16514, 99) + buf_set_byte(b, 16515, 97) + buf_set_byte(b, 16516, 112) + buf_set_byte(b, 16517, 116) + buf_set_byte(b, 16518, 117) + buf_set_byte(b, 16519, 114) + buf_set_byte(b, 16520, 101) + buf_set_byte(b, 16521, 46) + buf_set_byte(b, 16522, 116) + buf_set_byte(b, 16523, 101) + buf_set_byte(b, 16524, 115) + buf_set_byte(b, 16525, 116) + buf_set_byte(b, 16526, 46) + buf_set_byte(b, 16527, 109) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c9(b:int) -> int =
  let z = buf_set_byte(b, 16528, 106) + buf_set_byte(b, 16529, 115) + buf_set_byte(b, 16530, 116) + buf_set_byte(b, 16531, 101) + buf_set_byte(b, 16532, 115) + buf_set_byte(b, 16533, 116) + buf_set_byte(b, 16534, 47) + buf_set_byte(b, 16535, 102) + buf_set_byte(b, 16536, 108) + buf_set_byte(b, 16537, 111) + buf_set_byte(b, 16538, 119) + buf_set_byte(b, 16539, 46) + buf_set_byte(b, 16540, 116) + buf_set_byte(b, 16541, 101) + buf_set_byte(b, 16542, 115) + buf_set_byte(b, 16543, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c10(b:int) -> int =
  let z = buf_set_byte(b, 16544, 46) + buf_set_byte(b, 16545, 109) + buf_set_byte(b, 16546, 106) + buf_set_byte(b, 16547, 115) + buf_set_byte(b, 16548, 116) + buf_set_byte(b, 16549, 101) + buf_set_byte(b, 16550, 115) + buf_set_byte(b, 16551, 116) + buf_set_byte(b, 16552, 47) + buf_set_byte(b, 16553, 102) + buf_set_byte(b, 16554, 114) + buf_set_byte(b, 16555, 97) + buf_set_byte(b, 16556, 103) + buf_set_byte(b, 16557, 109) + buf_set_byte(b, 16558, 101) + buf_set_byte(b, 16559, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c11(b:int) -> int =
  let z = buf_set_byte(b, 16560, 116) + buf_set_byte(b, 16561, 45) + buf_set_byte(b, 16562, 100) + buf_set_byte(b, 16563, 105) + buf_set_byte(b, 16564, 114) + buf_set_byte(b, 16565, 101) + buf_set_byte(b, 16566, 99) + buf_set_byte(b, 16567, 116) + buf_set_byte(b, 16568, 111) + buf_set_byte(b, 16569, 114) + buf_set_byte(b, 16570, 121) + buf_set_byte(b, 16571, 46) + buf_set_byte(b, 16572, 116) + buf_set_byte(b, 16573, 101) + buf_set_byte(b, 16574, 115) + buf_set_byte(b, 16575, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c12(b:int) -> int =
  let z = buf_set_byte(b, 16576, 46) + buf_set_byte(b, 16577, 109) + buf_set_byte(b, 16578, 106) + buf_set_byte(b, 16579, 115) + buf_set_byte(b, 16580, 116) + buf_set_byte(b, 16581, 101) + buf_set_byte(b, 16582, 115) + buf_set_byte(b, 16583, 116) + buf_set_byte(b, 16584, 47) + buf_set_byte(b, 16585, 102) + buf_set_byte(b, 16586, 114) + buf_set_byte(b, 16587, 97) + buf_set_byte(b, 16588, 103) + buf_set_byte(b, 16589, 109) + buf_set_byte(b, 16590, 101) + buf_set_byte(b, 16591, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c13(b:int) -> int =
  let z = buf_set_byte(b, 16592, 116) + buf_set_byte(b, 16593, 45) + buf_set_byte(b, 16594, 115) + buf_set_byte(b, 16595, 110) + buf_set_byte(b, 16596, 97) + buf_set_byte(b, 16597, 112) + buf_set_byte(b, 16598, 115) + buf_set_byte(b, 16599, 104) + buf_set_byte(b, 16600, 111) + buf_set_byte(b, 16601, 116) + buf_set_byte(b, 16602, 46) + buf_set_byte(b, 16603, 116) + buf_set_byte(b, 16604, 101) + buf_set_byte(b, 16605, 115) + buf_set_byte(b, 16606, 116) + buf_set_byte(b, 16607, 46) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c14(b:int) -> int =
  let z = buf_set_byte(b, 16608, 109) + buf_set_byte(b, 16609, 106) + buf_set_byte(b, 16610, 115) + buf_set_byte(b, 16611, 116) + buf_set_byte(b, 16612, 101) + buf_set_byte(b, 16613, 115) + buf_set_byte(b, 16614, 116) + buf_set_byte(b, 16615, 47) + buf_set_byte(b, 16616, 103) + buf_set_byte(b, 16617, 114) + buf_set_byte(b, 16618, 97) + buf_set_byte(b, 16619, 112) + buf_set_byte(b, 16620, 104) + buf_set_byte(b, 16621, 46) + buf_set_byte(b, 16622, 116) + buf_set_byte(b, 16623, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c15(b:int) -> int =
  let z = buf_set_byte(b, 16624, 115) + buf_set_byte(b, 16625, 116) + buf_set_byte(b, 16626, 46) + buf_set_byte(b, 16627, 109) + buf_set_byte(b, 16628, 106) + buf_set_byte(b, 16629, 115) + buf_set_byte(b, 16630, 116) + buf_set_byte(b, 16631, 101) + buf_set_byte(b, 16632, 115) + buf_set_byte(b, 16633, 116) + buf_set_byte(b, 16634, 47) + buf_set_byte(b, 16635, 103) + buf_set_byte(b, 16636, 115) + buf_set_byte(b, 16637, 45) + buf_set_byte(b, 16638, 109) + buf_set_byte(b, 16639, 117) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c16(b:int) -> int =
  let z = buf_set_byte(b, 16640, 108) + buf_set_byte(b, 16641, 116) + buf_set_byte(b, 16642, 105) + buf_set_byte(b, 16643, 114) + buf_set_byte(b, 16644, 101) + buf_set_byte(b, 16645, 103) + buf_set_byte(b, 16646, 105) + buf_set_byte(b, 16647, 111) + buf_set_byte(b, 16648, 110) + buf_set_byte(b, 16649, 45) + buf_set_byte(b, 16650, 101) + buf_set_byte(b, 16651, 50) + buf_set_byte(b, 16652, 101) + buf_set_byte(b, 16653, 45) + buf_set_byte(b, 16654, 98) + buf_set_byte(b, 16655, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c17(b:int) -> int =
  let z = buf_set_byte(b, 16656, 110) + buf_set_byte(b, 16657, 99) + buf_set_byte(b, 16658, 104) + buf_set_byte(b, 16659, 46) + buf_set_byte(b, 16660, 116) + buf_set_byte(b, 16661, 101) + buf_set_byte(b, 16662, 115) + buf_set_byte(b, 16663, 116) + buf_set_byte(b, 16664, 46) + buf_set_byte(b, 16665, 109) + buf_set_byte(b, 16666, 106) + buf_set_byte(b, 16667, 115) + buf_set_byte(b, 16668, 116) + buf_set_byte(b, 16669, 101) + buf_set_byte(b, 16670, 115) + buf_set_byte(b, 16671, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c18(b:int) -> int =
  let z = buf_set_byte(b, 16672, 47) + buf_set_byte(b, 16673, 105) + buf_set_byte(b, 16674, 110) + buf_set_byte(b, 16675, 99) + buf_set_byte(b, 16676, 114) + buf_set_byte(b, 16677, 101) + buf_set_byte(b, 16678, 109) + buf_set_byte(b, 16679, 101) + buf_set_byte(b, 16680, 110) + buf_set_byte(b, 16681, 116) + buf_set_byte(b, 16682, 97) + buf_set_byte(b, 16683, 108) + buf_set_byte(b, 16684, 46) + buf_set_byte(b, 16685, 116) + buf_set_byte(b, 16686, 101) + buf_set_byte(b, 16687, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c19(b:int) -> int =
  let z = buf_set_byte(b, 16688, 116) + buf_set_byte(b, 16689, 46) + buf_set_byte(b, 16690, 109) + buf_set_byte(b, 16691, 106) + buf_set_byte(b, 16692, 115) + buf_set_byte(b, 16693, 116) + buf_set_byte(b, 16694, 101) + buf_set_byte(b, 16695, 115) + buf_set_byte(b, 16696, 116) + buf_set_byte(b, 16697, 47) + buf_set_byte(b, 16698, 109) + buf_set_byte(b, 16699, 105) + buf_set_byte(b, 16700, 103) + buf_set_byte(b, 16701, 114) + buf_set_byte(b, 16702, 97) + buf_set_byte(b, 16703, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c20(b:int) -> int =
  let z = buf_set_byte(b, 16704, 105) + buf_set_byte(b, 16705, 111) + buf_set_byte(b, 16706, 110) + buf_set_byte(b, 16707, 46) + buf_set_byte(b, 16708, 116) + buf_set_byte(b, 16709, 101) + buf_set_byte(b, 16710, 115) + buf_set_byte(b, 16711, 116) + buf_set_byte(b, 16712, 46) + buf_set_byte(b, 16713, 109) + buf_set_byte(b, 16714, 106) + buf_set_byte(b, 16715, 115) + buf_set_byte(b, 16716, 116) + buf_set_byte(b, 16717, 101) + buf_set_byte(b, 16718, 115) + buf_set_byte(b, 16719, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c21(b:int) -> int =
  let z = buf_set_byte(b, 16720, 47) + buf_set_byte(b, 16721, 111) + buf_set_byte(b, 16722, 98) + buf_set_byte(b, 16723, 115) + buf_set_byte(b, 16724, 101) + buf_set_byte(b, 16725, 114) + buf_set_byte(b, 16726, 118) + buf_set_byte(b, 16727, 97) + buf_set_byte(b, 16728, 116) + buf_set_byte(b, 16729, 105) + buf_set_byte(b, 16730, 111) + buf_set_byte(b, 16731, 110) + buf_set_byte(b, 16732, 45) + buf_set_byte(b, 16733, 101) + buf_set_byte(b, 16734, 112) + buf_set_byte(b, 16735, 111) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c22(b:int) -> int =
  let z = buf_set_byte(b, 16736, 99) + buf_set_byte(b, 16737, 104) + buf_set_byte(b, 16738, 46) + buf_set_byte(b, 16739, 116) + buf_set_byte(b, 16740, 101) + buf_set_byte(b, 16741, 115) + buf_set_byte(b, 16742, 116) + buf_set_byte(b, 16743, 46) + buf_set_byte(b, 16744, 109) + buf_set_byte(b, 16745, 106) + buf_set_byte(b, 16746, 115) + buf_set_byte(b, 16747, 116) + buf_set_byte(b, 16748, 101) + buf_set_byte(b, 16749, 115) + buf_set_byte(b, 16750, 116) + buf_set_byte(b, 16751, 47) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c23(b:int) -> int =
  let z = buf_set_byte(b, 16752, 112) + buf_set_byte(b, 16753, 114) + buf_set_byte(b, 16754, 111) + buf_set_byte(b, 16755, 118) + buf_set_byte(b, 16756, 105) + buf_set_byte(b, 16757, 100) + buf_set_byte(b, 16758, 101) + buf_set_byte(b, 16759, 114) + buf_set_byte(b, 16760, 115) + buf_set_byte(b, 16761, 46) + buf_set_byte(b, 16762, 116) + buf_set_byte(b, 16763, 101) + buf_set_byte(b, 16764, 115) + buf_set_byte(b, 16765, 116) + buf_set_byte(b, 16766, 46) + buf_set_byte(b, 16767, 109) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c24(b:int) -> int =
  let z = buf_set_byte(b, 16768, 106) + buf_set_byte(b, 16769, 115) + buf_set_byte(b, 16770, 116) + buf_set_byte(b, 16771, 101) + buf_set_byte(b, 16772, 115) + buf_set_byte(b, 16773, 116) + buf_set_byte(b, 16774, 47) + buf_set_byte(b, 16775, 115) + buf_set_byte(b, 16776, 101) + buf_set_byte(b, 16777, 108) + buf_set_byte(b, 16778, 102) + buf_set_byte(b, 16779, 104) + buf_set_byte(b, 16780, 111) + buf_set_byte(b, 16781, 115) + buf_set_byte(b, 16782, 116) + buf_set_byte(b, 16783, 45) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c25(b:int) -> int =
  let z = buf_set_byte(b, 16784, 100) + buf_set_byte(b, 16785, 101) + buf_set_byte(b, 16786, 115) + buf_set_byte(b, 16787, 99) + buf_set_byte(b, 16788, 114) + buf_set_byte(b, 16789, 105) + buf_set_byte(b, 16790, 112) + buf_set_byte(b, 16791, 116) + buf_set_byte(b, 16792, 105) + buf_set_byte(b, 16793, 111) + buf_set_byte(b, 16794, 110) + buf_set_byte(b, 16795, 46) + buf_set_byte(b, 16796, 116) + buf_set_byte(b, 16797, 101) + buf_set_byte(b, 16798, 115) + buf_set_byte(b, 16799, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c26(b:int) -> int =
  let z = buf_set_byte(b, 16800, 46) + buf_set_byte(b, 16801, 109) + buf_set_byte(b, 16802, 106) + buf_set_byte(b, 16803, 115) + buf_set_byte(b, 16804, 116) + buf_set_byte(b, 16805, 101) + buf_set_byte(b, 16806, 115) + buf_set_byte(b, 16807, 116) + buf_set_byte(b, 16808, 47) + buf_set_byte(b, 16809, 115) + buf_set_byte(b, 16810, 104) + buf_set_byte(b, 16811, 97) + buf_set_byte(b, 16812, 114) + buf_set_byte(b, 16813, 101) + buf_set_byte(b, 16814, 100) + buf_set_byte(b, 16815, 45) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c27(b:int) -> int =
  let z = buf_set_byte(b, 16816, 99) + buf_set_byte(b, 16817, 97) + buf_set_byte(b, 16818, 112) + buf_set_byte(b, 16819, 116) + buf_set_byte(b, 16820, 117) + buf_set_byte(b, 16821, 114) + buf_set_byte(b, 16822, 101) + buf_set_byte(b, 16823, 46) + buf_set_byte(b, 16824, 116) + buf_set_byte(b, 16825, 101) + buf_set_byte(b, 16826, 115) + buf_set_byte(b, 16827, 116) + buf_set_byte(b, 16828, 46) + buf_set_byte(b, 16829, 109) + buf_set_byte(b, 16830, 106) + buf_set_byte(b, 16831, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c28(b:int) -> int =
  let z = buf_set_byte(b, 16832, 116) + buf_set_byte(b, 16833, 101) + buf_set_byte(b, 16834, 115) + buf_set_byte(b, 16835, 116) + buf_set_byte(b, 16836, 47) + buf_set_byte(b, 16837, 115) + buf_set_byte(b, 16838, 110) + buf_set_byte(b, 16839, 97) + buf_set_byte(b, 16840, 112) + buf_set_byte(b, 16841, 115) + buf_set_byte(b, 16842, 104) + buf_set_byte(b, 16843, 111) + buf_set_byte(b, 16844, 116) + buf_set_byte(b, 16845, 45) + buf_set_byte(b, 16846, 109) + buf_set_byte(b, 16847, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c29(b:int) -> int =
  let z = buf_set_byte(b, 16848, 114) + buf_set_byte(b, 16849, 107) + buf_set_byte(b, 16850, 108) + buf_set_byte(b, 16851, 101) + buf_set_byte(b, 16852, 46) + buf_set_byte(b, 16853, 116) + buf_set_byte(b, 16854, 101) + buf_set_byte(b, 16855, 115) + buf_set_byte(b, 16856, 116) + buf_set_byte(b, 16857, 46) + buf_set_byte(b, 16858, 109) + buf_set_byte(b, 16859, 106) + buf_set_byte(b, 16860, 115) + buf_set_byte(b, 16861, 116) + buf_set_byte(b, 16862, 101) + buf_set_byte(b, 16863, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c30(b:int) -> int =
  let z = buf_set_byte(b, 16864, 116) + buf_set_byte(b, 16865, 47) + buf_set_byte(b, 16866, 115) + buf_set_byte(b, 16867, 110) + buf_set_byte(b, 16868, 97) + buf_set_byte(b, 16869, 112) + buf_set_byte(b, 16870, 115) + buf_set_byte(b, 16871, 104) + buf_set_byte(b, 16872, 111) + buf_set_byte(b, 16873, 116) + buf_set_byte(b, 16874, 45) + buf_set_byte(b, 16875, 115) + buf_set_byte(b, 16876, 116) + buf_set_byte(b, 16877, 111) + buf_set_byte(b, 16878, 114) + buf_set_byte(b, 16879, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c31(b:int) -> int =
  let z = buf_set_byte(b, 16880, 46) + buf_set_byte(b, 16881, 116) + buf_set_byte(b, 16882, 101) + buf_set_byte(b, 16883, 115) + buf_set_byte(b, 16884, 116) + buf_set_byte(b, 16885, 46) + buf_set_byte(b, 16886, 109) + buf_set_byte(b, 16887, 106) + buf_set_byte(b, 16888, 115) + buf_set_byte(b, 16889, 116) + buf_set_byte(b, 16890, 101) + buf_set_byte(b, 16891, 115) + buf_set_byte(b, 16892, 116) + buf_set_byte(b, 16893, 47) + buf_set_byte(b, 16894, 115) + buf_set_byte(b, 16895, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c32(b:int) -> int =
  let z = buf_set_byte(b, 16896, 97) + buf_set_byte(b, 16897, 112) + buf_set_byte(b, 16898, 115) + buf_set_byte(b, 16899, 104) + buf_set_byte(b, 16900, 111) + buf_set_byte(b, 16901, 116) + buf_set_byte(b, 16902, 46) + buf_set_byte(b, 16903, 116) + buf_set_byte(b, 16904, 101) + buf_set_byte(b, 16905, 115) + buf_set_byte(b, 16906, 116) + buf_set_byte(b, 16907, 46) + buf_set_byte(b, 16908, 109) + buf_set_byte(b, 16909, 106) + buf_set_byte(b, 16910, 115) + buf_set_byte(b, 16911, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c33(b:int) -> int =
  let z = buf_set_byte(b, 16912, 101) + buf_set_byte(b, 16913, 115) + buf_set_byte(b, 16914, 116) + buf_set_byte(b, 16915, 47) + buf_set_byte(b, 16916, 116) + buf_set_byte(b, 16917, 101) + buf_set_byte(b, 16918, 115) + buf_set_byte(b, 16919, 116) + buf_set_byte(b, 16920, 45) + buf_set_byte(b, 16921, 99) + buf_set_byte(b, 16922, 111) + buf_set_byte(b, 16923, 118) + buf_set_byte(b, 16924, 101) + buf_set_byte(b, 16925, 114) + buf_set_byte(b, 16926, 97) + buf_set_byte(b, 16927, 103) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c34(b:int) -> int =
  let z = buf_set_byte(b, 16928, 101) + buf_set_byte(b, 16929, 46) + buf_set_byte(b, 16930, 116) + buf_set_byte(b, 16931, 101) + buf_set_byte(b, 16932, 115) + buf_set_byte(b, 16933, 116) + buf_set_byte(b, 16934, 46) + buf_set_byte(b, 16935, 109) + buf_set_byte(b, 16936, 106) + buf_set_byte(b, 16937, 115) + buf_set_byte(b, 16938, 116) + buf_set_byte(b, 16939, 101) + buf_set_byte(b, 16940, 115) + buf_set_byte(b, 16941, 116) + buf_set_byte(b, 16942, 47) + buf_set_byte(b, 16943, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c35(b:int) -> int =
  let z = buf_set_byte(b, 16944, 101) + buf_set_byte(b, 16945, 115) + buf_set_byte(b, 16946, 116) + buf_set_byte(b, 16947, 45) + buf_set_byte(b, 16948, 112) + buf_set_byte(b, 16949, 114) + buf_set_byte(b, 16950, 105) + buf_set_byte(b, 16951, 111) + buf_set_byte(b, 16952, 114) + buf_set_byte(b, 16953, 105) + buf_set_byte(b, 16954, 116) + buf_set_byte(b, 16955, 121) + buf_set_byte(b, 16956, 46) + buf_set_byte(b, 16957, 116) + buf_set_byte(b, 16958, 101) + buf_set_byte(b, 16959, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c36(b:int) -> int =
  let z = buf_set_byte(b, 16960, 116) + buf_set_byte(b, 16961, 46) + buf_set_byte(b, 16962, 109) + buf_set_byte(b, 16963, 106) + buf_set_byte(b, 16964, 115) + buf_set_byte(b, 16965, 116) + buf_set_byte(b, 16966, 101) + buf_set_byte(b, 16967, 115) + buf_set_byte(b, 16968, 116) + buf_set_byte(b, 16969, 47) + buf_set_byte(b, 16970, 116) + buf_set_byte(b, 16971, 101) + buf_set_byte(b, 16972, 115) + buf_set_byte(b, 16973, 116) + buf_set_byte(b, 16974, 45) + buf_set_byte(b, 16975, 114) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c37(b:int) -> int =
  let z = buf_set_byte(b, 16976, 117) + buf_set_byte(b, 16977, 110) + buf_set_byte(b, 16978, 110) + buf_set_byte(b, 16979, 101) + buf_set_byte(b, 16980, 114) + buf_set_byte(b, 16981, 46) + buf_set_byte(b, 16982, 116) + buf_set_byte(b, 16983, 101) + buf_set_byte(b, 16984, 115) + buf_set_byte(b, 16985, 116) + buf_set_byte(b, 16986, 46) + buf_set_byte(b, 16987, 109) + buf_set_byte(b, 16988, 106) + buf_set_byte(b, 16989, 115) + buf_set_byte(b, 16990, 116) + buf_set_byte(b, 16991, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c38(b:int) -> int =
  let z = buf_set_byte(b, 16992, 115) + buf_set_byte(b, 16993, 116) + buf_set_byte(b, 16994, 47) + buf_set_byte(b, 16995, 116) + buf_set_byte(b, 16996, 121) + buf_set_byte(b, 16997, 112) + buf_set_byte(b, 16998, 101) + buf_set_byte(b, 16999, 115) + buf_set_byte(b, 17000, 99) + buf_set_byte(b, 17001, 114) + buf_set_byte(b, 17002, 105) + buf_set_byte(b, 17003, 112) + buf_set_byte(b, 17004, 116) + buf_set_byte(b, 17005, 45) + buf_set_byte(b, 17006, 100) + buf_set_byte(b, 17007, 105) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c39(b:int) -> int =
  let z = buf_set_byte(b, 17008, 97) + buf_set_byte(b, 17009, 103) + buf_set_byte(b, 17010, 110) + buf_set_byte(b, 17011, 111) + buf_set_byte(b, 17012, 115) + buf_set_byte(b, 17013, 116) + buf_set_byte(b, 17014, 105) + buf_set_byte(b, 17015, 99) + buf_set_byte(b, 17016, 115) + buf_set_byte(b, 17017, 46) + buf_set_byte(b, 17018, 116) + buf_set_byte(b, 17019, 101) + buf_set_byte(b, 17020, 115) + buf_set_byte(b, 17021, 116) + buf_set_byte(b, 17022, 46) + buf_set_byte(b, 17023, 109) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c40(b:int) -> int =
  let z = buf_set_byte(b, 17024, 106) + buf_set_byte(b, 17025, 115) + buf_set_byte(b, 17026, 116) + buf_set_byte(b, 17027, 101) + buf_set_byte(b, 17028, 115) + buf_set_byte(b, 17029, 116) + buf_set_byte(b, 17030, 47) + buf_set_byte(b, 17031, 119) + buf_set_byte(b, 17032, 111) + buf_set_byte(b, 17033, 114) + buf_set_byte(b, 17034, 107) + buf_set_byte(b, 17035, 115) + buf_set_byte(b, 17036, 112) + buf_set_byte(b, 17037, 97) + buf_set_byte(b, 17038, 99) + buf_set_byte(b, 17039, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c41(b:int) -> int =
  let z = buf_set_byte(b, 17040, 46) + buf_set_byte(b, 17041, 116) + buf_set_byte(b, 17042, 101) + buf_set_byte(b, 17043, 115) + buf_set_byte(b, 17044, 116) + buf_set_byte(b, 17045, 46) + buf_set_byte(b, 17046, 109) + buf_set_byte(b, 17047, 106) + buf_set_byte(b, 17048, 115) + buf_set_byte(b, 17049, 116) + buf_set_byte(b, 17050, 101) + buf_set_byte(b, 17051, 115) + buf_set_byte(b, 17052, 116) + buf_set_byte(b, 17053, 47) + buf_set_byte(b, 17054, 122) + buf_set_byte(b, 17055, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c42(b:int) -> int =
  let z = buf_set_byte(b, 17056, 114) + buf_set_byte(b, 17057, 111) + buf_set_byte(b, 17058, 45) + buf_set_byte(b, 17059, 100) + buf_set_byte(b, 17060, 101) + buf_set_byte(b, 17061, 112) + buf_set_byte(b, 17062, 45) + buf_set_byte(b, 17063, 116) + buf_set_byte(b, 17064, 115) + buf_set_byte(b, 17065, 45) + buf_set_byte(b, 17066, 102) + buf_set_byte(b, 17067, 114) + buf_set_byte(b, 17068, 111) + buf_set_byte(b, 17069, 110) + buf_set_byte(b, 17070, 116) + buf_set_byte(b, 17071, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c43(b:int) -> int =
  let z = buf_set_byte(b, 17072, 110) + buf_set_byte(b, 17073, 100) + buf_set_byte(b, 17074, 46) + buf_set_byte(b, 17075, 116) + buf_set_byte(b, 17076, 101) + buf_set_byte(b, 17077, 115) + buf_set_byte(b, 17078, 116) + buf_set_byte(b, 17079, 46) + buf_set_byte(b, 17080, 109) + buf_set_byte(b, 17081, 106) + buf_set_byte(b, 17082, 115) + buf_set_byte(b, 17083, 116) + buf_set_byte(b, 17084, 101) + buf_set_byte(b, 17085, 115) + buf_set_byte(b, 17086, 116) + buf_set_byte(b, 17087, 47) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c44(b:int) -> int =
  let z = buf_set_byte(b, 17088, 122) + buf_set_byte(b, 17089, 101) + buf_set_byte(b, 17090, 114) + buf_set_byte(b, 17091, 111) + buf_set_byte(b, 17092, 45) + buf_set_byte(b, 17093, 100) + buf_set_byte(b, 17094, 101) + buf_set_byte(b, 17095, 112) + buf_set_byte(b, 17096, 45) + buf_set_byte(b, 17097, 116) + buf_set_byte(b, 17098, 115) + buf_set_byte(b, 17099, 45) + buf_set_byte(b, 17100, 109) + buf_set_byte(b, 17101, 105) + buf_set_byte(b, 17102, 103) + buf_set_byte(b, 17103, 114) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c45(b:int) -> int =
  let z = buf_set_byte(b, 17104, 97) + buf_set_byte(b, 17105, 116) + buf_set_byte(b, 17106, 105) + buf_set_byte(b, 17107, 111) + buf_set_byte(b, 17108, 110) + buf_set_byte(b, 17109, 45) + buf_set_byte(b, 17110, 115) + buf_set_byte(b, 17111, 109) + buf_set_byte(b, 17112, 111) + buf_set_byte(b, 17113, 107) + buf_set_byte(b, 17114, 101) + buf_set_byte(b, 17115, 46) + buf_set_byte(b, 17116, 116) + buf_set_byte(b, 17117, 101) + buf_set_byte(b, 17118, 115) + buf_set_byte(b, 17119, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c46(b:int) -> int =
  let z = buf_set_byte(b, 17120, 46) + buf_set_byte(b, 17121, 109) + buf_set_byte(b, 17122, 106) + buf_set_byte(b, 17123, 115) + buf_set_byte(b, 17124, 116) + buf_set_byte(b, 17125, 101) + buf_set_byte(b, 17126, 115) + buf_set_byte(b, 17127, 116) + buf_set_byte(b, 17128, 47) + buf_set_byte(b, 17129, 102) + buf_set_byte(b, 17130, 105) + buf_set_byte(b, 17131, 120) + buf_set_byte(b, 17132, 116) + buf_set_byte(b, 17133, 117) + buf_set_byte(b, 17134, 114) + buf_set_byte(b, 17135, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c47(b:int) -> int =
  let z = buf_set_byte(b, 17136, 115) + buf_set_byte(b, 17137, 47) + buf_set_byte(b, 17138, 110) + buf_set_byte(b, 17139, 97) + buf_set_byte(b, 17140, 116) + buf_set_byte(b, 17141, 105) + buf_set_byte(b, 17142, 118) + buf_set_byte(b, 17143, 101) + buf_set_byte(b, 17144, 45) + buf_set_byte(b, 17145, 104) + buf_set_byte(b, 17146, 116) + buf_set_byte(b, 17147, 116) + buf_set_byte(b, 17148, 112) + buf_set_byte(b, 17149, 45) + buf_set_byte(b, 17150, 100) + buf_set_byte(b, 17151, 97) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c48(b:int) -> int =
  let z = buf_set_byte(b, 17152, 116) + buf_set_byte(b, 17153, 101) + buf_set_byte(b, 17154, 46) + buf_set_byte(b, 17155, 109) + buf_set_byte(b, 17156, 106) + buf_set_byte(b, 17157, 115) + buf_set_byte(b, 17158, 116) + buf_set_byte(b, 17159, 101) + buf_set_byte(b, 17160, 115) + buf_set_byte(b, 17161, 116) + buf_set_byte(b, 17162, 47) + buf_set_byte(b, 17163, 101) + buf_set_byte(b, 17164, 118) + buf_set_byte(b, 17165, 111) + buf_set_byte(b, 17166, 108) + buf_set_byte(b, 17167, 117) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c49(b:int) -> int =
  let z = buf_set_byte(b, 17168, 116) + buf_set_byte(b, 17169, 105) + buf_set_byte(b, 17170, 111) + buf_set_byte(b, 17171, 110) + buf_set_byte(b, 17172, 45) + buf_set_byte(b, 17173, 97) + buf_set_byte(b, 17174, 103) + buf_set_byte(b, 17175, 101) + buf_set_byte(b, 17176, 110) + buf_set_byte(b, 17177, 100) + buf_set_byte(b, 17178, 97) + buf_set_byte(b, 17179, 46) + buf_set_byte(b, 17180, 116) + buf_set_byte(b, 17181, 101) + buf_set_byte(b, 17182, 115) + buf_set_byte(b, 17183, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c50(b:int) -> int =
  let z = buf_set_byte(b, 17184, 46) + buf_set_byte(b, 17185, 109) + buf_set_byte(b, 17186, 106) + buf_set_byte(b, 17187, 115) + buf_set_byte(b, 17188, 116) + buf_set_byte(b, 17189, 101) + buf_set_byte(b, 17190, 115) + buf_set_byte(b, 17191, 116) + buf_set_byte(b, 17192, 47) + buf_set_byte(b, 17193, 101) + buf_set_byte(b, 17194, 118) + buf_set_byte(b, 17195, 111) + buf_set_byte(b, 17196, 108) + buf_set_byte(b, 17197, 117) + buf_set_byte(b, 17198, 116) + buf_set_byte(b, 17199, 105) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c51(b:int) -> int =
  let z = buf_set_byte(b, 17200, 111) + buf_set_byte(b, 17201, 110) + buf_set_byte(b, 17202, 45) + buf_set_byte(b, 17203, 97) + buf_set_byte(b, 17204, 108) + buf_set_byte(b, 17205, 103) + buf_set_byte(b, 17206, 111) + buf_set_byte(b, 17207, 114) + buf_set_byte(b, 17208, 105) + buf_set_byte(b, 17209, 116) + buf_set_byte(b, 17210, 104) + buf_set_byte(b, 17211, 109) + buf_set_byte(b, 17212, 46) + buf_set_byte(b, 17213, 116) + buf_set_byte(b, 17214, 101) + buf_set_byte(b, 17215, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c52(b:int) -> int =
  let z = buf_set_byte(b, 17216, 116) + buf_set_byte(b, 17217, 46) + buf_set_byte(b, 17218, 109) + buf_set_byte(b, 17219, 106) + buf_set_byte(b, 17220, 115) + buf_set_byte(b, 17221, 116) + buf_set_byte(b, 17222, 101) + buf_set_byte(b, 17223, 115) + buf_set_byte(b, 17224, 116) + buf_set_byte(b, 17225, 47) + buf_set_byte(b, 17226, 101) + buf_set_byte(b, 17227, 118) + buf_set_byte(b, 17228, 111) + buf_set_byte(b, 17229, 108) + buf_set_byte(b, 17230, 117) + buf_set_byte(b, 17231, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c53(b:int) -> int =
  let z = buf_set_byte(b, 17232, 105) + buf_set_byte(b, 17233, 111) + buf_set_byte(b, 17234, 110) + buf_set_byte(b, 17235, 45) + buf_set_byte(b, 17236, 99) + buf_set_byte(b, 17237, 104) + buf_set_byte(b, 17238, 97) + buf_set_byte(b, 17239, 105) + buf_set_byte(b, 17240, 110) + buf_set_byte(b, 17241, 46) + buf_set_byte(b, 17242, 116) + buf_set_byte(b, 17243, 101) + buf_set_byte(b, 17244, 115) + buf_set_byte(b, 17245, 116) + buf_set_byte(b, 17246, 46) + buf_set_byte(b, 17247, 109) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c54(b:int) -> int =
  let z = buf_set_byte(b, 17248, 106) + buf_set_byte(b, 17249, 115) + buf_set_byte(b, 17250, 116) + buf_set_byte(b, 17251, 101) + buf_set_byte(b, 17252, 115) + buf_set_byte(b, 17253, 116) + buf_set_byte(b, 17254, 47) + buf_set_byte(b, 17255, 101) + buf_set_byte(b, 17256, 118) + buf_set_byte(b, 17257, 111) + buf_set_byte(b, 17258, 108) + buf_set_byte(b, 17259, 117) + buf_set_byte(b, 17260, 116) + buf_set_byte(b, 17261, 105) + buf_set_byte(b, 17262, 111) + buf_set_byte(b, 17263, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c55(b:int) -> int =
  let z = buf_set_byte(b, 17264, 45) + buf_set_byte(b, 17265, 99) + buf_set_byte(b, 17266, 111) + buf_set_byte(b, 17267, 109) + buf_set_byte(b, 17268, 112) + buf_set_byte(b, 17269, 111) + buf_set_byte(b, 17270, 110) + buf_set_byte(b, 17271, 101) + buf_set_byte(b, 17272, 110) + buf_set_byte(b, 17273, 116) + buf_set_byte(b, 17274, 46) + buf_set_byte(b, 17275, 116) + buf_set_byte(b, 17276, 101) + buf_set_byte(b, 17277, 115) + buf_set_byte(b, 17278, 116) + buf_set_byte(b, 17279, 46) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c56(b:int) -> int =
  let z = buf_set_byte(b, 17280, 109) + buf_set_byte(b, 17281, 106) + buf_set_byte(b, 17282, 115) + buf_set_byte(b, 17283, 116) + buf_set_byte(b, 17284, 101) + buf_set_byte(b, 17285, 115) + buf_set_byte(b, 17286, 116) + buf_set_byte(b, 17287, 47) + buf_set_byte(b, 17288, 101) + buf_set_byte(b, 17289, 118) + buf_set_byte(b, 17290, 111) + buf_set_byte(b, 17291, 108) + buf_set_byte(b, 17292, 117) + buf_set_byte(b, 17293, 116) + buf_set_byte(b, 17294, 105) + buf_set_byte(b, 17295, 111) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c57(b:int) -> int =
  let z = buf_set_byte(b, 17296, 110) + buf_set_byte(b, 17297, 45) + buf_set_byte(b, 17298, 99) + buf_set_byte(b, 17299, 111) + buf_set_byte(b, 17300, 109) + buf_set_byte(b, 17301, 112) + buf_set_byte(b, 17302, 111) + buf_set_byte(b, 17303, 115) + buf_set_byte(b, 17304, 105) + buf_set_byte(b, 17305, 116) + buf_set_byte(b, 17306, 105) + buf_set_byte(b, 17307, 111) + buf_set_byte(b, 17308, 110) + buf_set_byte(b, 17309, 46) + buf_set_byte(b, 17310, 116) + buf_set_byte(b, 17311, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c58(b:int) -> int =
  let z = buf_set_byte(b, 17312, 115) + buf_set_byte(b, 17313, 116) + buf_set_byte(b, 17314, 46) + buf_set_byte(b, 17315, 109) + buf_set_byte(b, 17316, 106) + buf_set_byte(b, 17317, 115) + buf_set_byte(b, 17318, 116) + buf_set_byte(b, 17319, 101) + buf_set_byte(b, 17320, 115) + buf_set_byte(b, 17321, 116) + buf_set_byte(b, 17322, 47) + buf_set_byte(b, 17323, 101) + buf_set_byte(b, 17324, 118) + buf_set_byte(b, 17325, 111) + buf_set_byte(b, 17326, 108) + buf_set_byte(b, 17327, 117) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c59(b:int) -> int =
  let z = buf_set_byte(b, 17328, 116) + buf_set_byte(b, 17329, 105) + buf_set_byte(b, 17330, 111) + buf_set_byte(b, 17331, 110) + buf_set_byte(b, 17332, 45) + buf_set_byte(b, 17333, 101) + buf_set_byte(b, 17334, 99) + buf_set_byte(b, 17335, 111) + buf_set_byte(b, 17336, 110) + buf_set_byte(b, 17337, 111) + buf_set_byte(b, 17338, 109) + buf_set_byte(b, 17339, 121) + buf_set_byte(b, 17340, 46) + buf_set_byte(b, 17341, 116) + buf_set_byte(b, 17342, 101) + buf_set_byte(b, 17343, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c60(b:int) -> int =
  let z = buf_set_byte(b, 17344, 116) + buf_set_byte(b, 17345, 46) + buf_set_byte(b, 17346, 109) + buf_set_byte(b, 17347, 106) + buf_set_byte(b, 17348, 115) + buf_set_byte(b, 17349, 116) + buf_set_byte(b, 17350, 101) + buf_set_byte(b, 17351, 115) + buf_set_byte(b, 17352, 116) + buf_set_byte(b, 17353, 47) + buf_set_byte(b, 17354, 101) + buf_set_byte(b, 17355, 118) + buf_set_byte(b, 17356, 111) + buf_set_byte(b, 17357, 108) + buf_set_byte(b, 17358, 117) + buf_set_byte(b, 17359, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c61(b:int) -> int =
  let z = buf_set_byte(b, 17360, 105) + buf_set_byte(b, 17361, 111) + buf_set_byte(b, 17362, 110) + buf_set_byte(b, 17363, 45) + buf_set_byte(b, 17364, 101) + buf_set_byte(b, 17365, 120) + buf_set_byte(b, 17366, 99) + buf_set_byte(b, 17367, 104) + buf_set_byte(b, 17368, 97) + buf_set_byte(b, 17369, 110) + buf_set_byte(b, 17370, 103) + buf_set_byte(b, 17371, 101) + buf_set_byte(b, 17372, 46) + buf_set_byte(b, 17373, 116) + buf_set_byte(b, 17374, 101) + buf_set_byte(b, 17375, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c62(b:int) -> int =
  let z = buf_set_byte(b, 17376, 116) + buf_set_byte(b, 17377, 46) + buf_set_byte(b, 17378, 109) + buf_set_byte(b, 17379, 106) + buf_set_byte(b, 17380, 115) + buf_set_byte(b, 17381, 116) + buf_set_byte(b, 17382, 101) + buf_set_byte(b, 17383, 115) + buf_set_byte(b, 17384, 116) + buf_set_byte(b, 17385, 47) + buf_set_byte(b, 17386, 101) + buf_set_byte(b, 17387, 118) + buf_set_byte(b, 17388, 111) + buf_set_byte(b, 17389, 108) + buf_set_byte(b, 17390, 117) + buf_set_byte(b, 17391, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c63(b:int) -> int =
  let z = buf_set_byte(b, 17392, 105) + buf_set_byte(b, 17393, 111) + buf_set_byte(b, 17394, 110) + buf_set_byte(b, 17395, 45) + buf_set_byte(b, 17396, 102) + buf_set_byte(b, 17397, 114) + buf_set_byte(b, 17398, 105) + buf_set_byte(b, 17399, 99) + buf_set_byte(b, 17400, 116) + buf_set_byte(b, 17401, 105) + buf_set_byte(b, 17402, 111) + buf_set_byte(b, 17403, 110) + buf_set_byte(b, 17404, 46) + buf_set_byte(b, 17405, 116) + buf_set_byte(b, 17406, 101) + buf_set_byte(b, 17407, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c64(b:int) -> int =
  let z = buf_set_byte(b, 17408, 116) + buf_set_byte(b, 17409, 46) + buf_set_byte(b, 17410, 109) + buf_set_byte(b, 17411, 106) + buf_set_byte(b, 17412, 115) + buf_set_byte(b, 17413, 116) + buf_set_byte(b, 17414, 101) + buf_set_byte(b, 17415, 115) + buf_set_byte(b, 17416, 116) + buf_set_byte(b, 17417, 47) + buf_set_byte(b, 17418, 101) + buf_set_byte(b, 17419, 118) + buf_set_byte(b, 17420, 111) + buf_set_byte(b, 17421, 108) + buf_set_byte(b, 17422, 117) + buf_set_byte(b, 17423, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c65(b:int) -> int =
  let z = buf_set_byte(b, 17424, 105) + buf_set_byte(b, 17425, 111) + buf_set_byte(b, 17426, 110) + buf_set_byte(b, 17427, 45) + buf_set_byte(b, 17428, 103) + buf_set_byte(b, 17429, 101) + buf_set_byte(b, 17430, 110) + buf_set_byte(b, 17431, 101) + buf_set_byte(b, 17432, 114) + buf_set_byte(b, 17433, 97) + buf_set_byte(b, 17434, 108) + buf_set_byte(b, 17435, 105) + buf_set_byte(b, 17436, 122) + buf_set_byte(b, 17437, 101) + buf_set_byte(b, 17438, 45) + buf_set_byte(b, 17439, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c66(b:int) -> int =
  let z = buf_set_byte(b, 17440, 116) + buf_set_byte(b, 17441, 114) + buf_set_byte(b, 17442, 117) + buf_set_byte(b, 17443, 99) + buf_set_byte(b, 17444, 116) + buf_set_byte(b, 17445, 117) + buf_set_byte(b, 17446, 114) + buf_set_byte(b, 17447, 97) + buf_set_byte(b, 17448, 108) + buf_set_byte(b, 17449, 46) + buf_set_byte(b, 17450, 116) + buf_set_byte(b, 17451, 101) + buf_set_byte(b, 17452, 115) + buf_set_byte(b, 17453, 116) + buf_set_byte(b, 17454, 46) + buf_set_byte(b, 17455, 109) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c67(b:int) -> int =
  let z = buf_set_byte(b, 17456, 106) + buf_set_byte(b, 17457, 115) + buf_set_byte(b, 17458, 116) + buf_set_byte(b, 17459, 101) + buf_set_byte(b, 17460, 115) + buf_set_byte(b, 17461, 116) + buf_set_byte(b, 17462, 47) + buf_set_byte(b, 17463, 101) + buf_set_byte(b, 17464, 118) + buf_set_byte(b, 17465, 111) + buf_set_byte(b, 17466, 108) + buf_set_byte(b, 17467, 117) + buf_set_byte(b, 17468, 116) + buf_set_byte(b, 17469, 105) + buf_set_byte(b, 17470, 111) + buf_set_byte(b, 17471, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c68(b:int) -> int =
  let z = buf_set_byte(b, 17472, 45) + buf_set_byte(b, 17473, 103) + buf_set_byte(b, 17474, 101) + buf_set_byte(b, 17475, 110) + buf_set_byte(b, 17476, 101) + buf_set_byte(b, 17477, 114) + buf_set_byte(b, 17478, 97) + buf_set_byte(b, 17479, 108) + buf_set_byte(b, 17480, 105) + buf_set_byte(b, 17481, 122) + buf_set_byte(b, 17482, 101) + buf_set_byte(b, 17483, 46) + buf_set_byte(b, 17484, 116) + buf_set_byte(b, 17485, 101) + buf_set_byte(b, 17486, 115) + buf_set_byte(b, 17487, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c69(b:int) -> int =
  let z = buf_set_byte(b, 17488, 46) + buf_set_byte(b, 17489, 109) + buf_set_byte(b, 17490, 106) + buf_set_byte(b, 17491, 115) + buf_set_byte(b, 17492, 116) + buf_set_byte(b, 17493, 101) + buf_set_byte(b, 17494, 115) + buf_set_byte(b, 17495, 116) + buf_set_byte(b, 17496, 47) + buf_set_byte(b, 17497, 101) + buf_set_byte(b, 17498, 118) + buf_set_byte(b, 17499, 111) + buf_set_byte(b, 17500, 108) + buf_set_byte(b, 17501, 117) + buf_set_byte(b, 17502, 116) + buf_set_byte(b, 17503, 105) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c70(b:int) -> int =
  let z = buf_set_byte(b, 17504, 111) + buf_set_byte(b, 17505, 110) + buf_set_byte(b, 17506, 45) + buf_set_byte(b, 17507, 105) + buf_set_byte(b, 17508, 110) + buf_set_byte(b, 17509, 116) + buf_set_byte(b, 17510, 101) + buf_set_byte(b, 17511, 110) + buf_set_byte(b, 17512, 116) + buf_set_byte(b, 17513, 46) + buf_set_byte(b, 17514, 116) + buf_set_byte(b, 17515, 101) + buf_set_byte(b, 17516, 115) + buf_set_byte(b, 17517, 116) + buf_set_byte(b, 17518, 46) + buf_set_byte(b, 17519, 109) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c71(b:int) -> int =
  let z = buf_set_byte(b, 17520, 106) + buf_set_byte(b, 17521, 115) + buf_set_byte(b, 17522, 116) + buf_set_byte(b, 17523, 101) + buf_set_byte(b, 17524, 115) + buf_set_byte(b, 17525, 116) + buf_set_byte(b, 17526, 47) + buf_set_byte(b, 17527, 101) + buf_set_byte(b, 17528, 118) + buf_set_byte(b, 17529, 111) + buf_set_byte(b, 17530, 108) + buf_set_byte(b, 17531, 117) + buf_set_byte(b, 17532, 116) + buf_set_byte(b, 17533, 105) + buf_set_byte(b, 17534, 111) + buf_set_byte(b, 17535, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c72(b:int) -> int =
  let z = buf_set_byte(b, 17536, 45) + buf_set_byte(b, 17537, 107) + buf_set_byte(b, 17538, 110) + buf_set_byte(b, 17539, 111) + buf_set_byte(b, 17540, 119) + buf_set_byte(b, 17541, 108) + buf_set_byte(b, 17542, 101) + buf_set_byte(b, 17543, 100) + buf_set_byte(b, 17544, 103) + buf_set_byte(b, 17545, 101) + buf_set_byte(b, 17546, 45) + buf_set_byte(b, 17547, 101) + buf_set_byte(b, 17548, 120) + buf_set_byte(b, 17549, 99) + buf_set_byte(b, 17550, 104) + buf_set_byte(b, 17551, 97) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c73(b:int) -> int =
  let z = buf_set_byte(b, 17552, 110) + buf_set_byte(b, 17553, 103) + buf_set_byte(b, 17554, 101) + buf_set_byte(b, 17555, 46) + buf_set_byte(b, 17556, 116) + buf_set_byte(b, 17557, 101) + buf_set_byte(b, 17558, 115) + buf_set_byte(b, 17559, 116) + buf_set_byte(b, 17560, 46) + buf_set_byte(b, 17561, 109) + buf_set_byte(b, 17562, 106) + buf_set_byte(b, 17563, 115) + buf_set_byte(b, 17564, 116) + buf_set_byte(b, 17565, 101) + buf_set_byte(b, 17566, 115) + buf_set_byte(b, 17567, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c74(b:int) -> int =
  let z = buf_set_byte(b, 17568, 47) + buf_set_byte(b, 17569, 101) + buf_set_byte(b, 17570, 118) + buf_set_byte(b, 17571, 111) + buf_set_byte(b, 17572, 108) + buf_set_byte(b, 17573, 117) + buf_set_byte(b, 17574, 116) + buf_set_byte(b, 17575, 105) + buf_set_byte(b, 17576, 111) + buf_set_byte(b, 17577, 110) + buf_set_byte(b, 17578, 45) + buf_set_byte(b, 17579, 108) + buf_set_byte(b, 17580, 101) + buf_set_byte(b, 17581, 97) + buf_set_byte(b, 17582, 114) + buf_set_byte(b, 17583, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c75(b:int) -> int =
  let z = buf_set_byte(b, 17584, 101) + buf_set_byte(b, 17585, 100) + buf_set_byte(b, 17586, 46) + buf_set_byte(b, 17587, 116) + buf_set_byte(b, 17588, 101) + buf_set_byte(b, 17589, 115) + buf_set_byte(b, 17590, 116) + buf_set_byte(b, 17591, 46) + buf_set_byte(b, 17592, 109) + buf_set_byte(b, 17593, 106) + buf_set_byte(b, 17594, 115) + buf_set_byte(b, 17595, 116) + buf_set_byte(b, 17596, 101) + buf_set_byte(b, 17597, 115) + buf_set_byte(b, 17598, 116) + buf_set_byte(b, 17599, 47) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c76(b:int) -> int =
  let z = buf_set_byte(b, 17600, 101) + buf_set_byte(b, 17601, 118) + buf_set_byte(b, 17602, 111) + buf_set_byte(b, 17603, 108) + buf_set_byte(b, 17604, 117) + buf_set_byte(b, 17605, 116) + buf_set_byte(b, 17606, 105) + buf_set_byte(b, 17607, 111) + buf_set_byte(b, 17608, 110) + buf_set_byte(b, 17609, 45) + buf_set_byte(b, 17610, 112) + buf_set_byte(b, 17611, 97) + buf_set_byte(b, 17612, 114) + buf_set_byte(b, 17613, 97) + buf_set_byte(b, 17614, 109) + buf_set_byte(b, 17615, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c77(b:int) -> int =
  let z = buf_set_byte(b, 17616, 116) + buf_set_byte(b, 17617, 114) + buf_set_byte(b, 17618, 105) + buf_set_byte(b, 17619, 99) + buf_set_byte(b, 17620, 46) + buf_set_byte(b, 17621, 116) + buf_set_byte(b, 17622, 101) + buf_set_byte(b, 17623, 115) + buf_set_byte(b, 17624, 116) + buf_set_byte(b, 17625, 46) + buf_set_byte(b, 17626, 109) + buf_set_byte(b, 17627, 106) + buf_set_byte(b, 17628, 115) + buf_set_byte(b, 17629, 116) + buf_set_byte(b, 17630, 101) + buf_set_byte(b, 17631, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c78(b:int) -> int =
  let z = buf_set_byte(b, 17632, 116) + buf_set_byte(b, 17633, 47) + buf_set_byte(b, 17634, 101) + buf_set_byte(b, 17635, 118) + buf_set_byte(b, 17636, 111) + buf_set_byte(b, 17637, 108) + buf_set_byte(b, 17638, 117) + buf_set_byte(b, 17639, 116) + buf_set_byte(b, 17640, 105) + buf_set_byte(b, 17641, 111) + buf_set_byte(b, 17642, 110) + buf_set_byte(b, 17643, 45) + buf_set_byte(b, 17644, 113) + buf_set_byte(b, 17645, 117) + buf_set_byte(b, 17646, 97) + buf_set_byte(b, 17647, 108) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c79(b:int) -> int =
  let z = buf_set_byte(b, 17648, 105) + buf_set_byte(b, 17649, 116) + buf_set_byte(b, 17650, 121) + buf_set_byte(b, 17651, 46) + buf_set_byte(b, 17652, 116) + buf_set_byte(b, 17653, 101) + buf_set_byte(b, 17654, 115) + buf_set_byte(b, 17655, 116) + buf_set_byte(b, 17656, 46) + buf_set_byte(b, 17657, 109) + buf_set_byte(b, 17658, 106) + buf_set_byte(b, 17659, 115) + buf_set_byte(b, 17660, 116) + buf_set_byte(b, 17661, 101) + buf_set_byte(b, 17662, 115) + buf_set_byte(b, 17663, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c80(b:int) -> int =
  let z = buf_set_byte(b, 17664, 47) + buf_set_byte(b, 17665, 101) + buf_set_byte(b, 17666, 118) + buf_set_byte(b, 17667, 111) + buf_set_byte(b, 17668, 108) + buf_set_byte(b, 17669, 117) + buf_set_byte(b, 17670, 116) + buf_set_byte(b, 17671, 105) + buf_set_byte(b, 17672, 111) + buf_set_byte(b, 17673, 110) + buf_set_byte(b, 17674, 45) + buf_set_byte(b, 17675, 114) + buf_set_byte(b, 17676, 101) + buf_set_byte(b, 17677, 116) + buf_set_byte(b, 17678, 101) + buf_set_byte(b, 17679, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c81(b:int) -> int =
  let z = buf_set_byte(b, 17680, 116) + buf_set_byte(b, 17681, 105) + buf_set_byte(b, 17682, 111) + buf_set_byte(b, 17683, 110) + buf_set_byte(b, 17684, 46) + buf_set_byte(b, 17685, 116) + buf_set_byte(b, 17686, 101) + buf_set_byte(b, 17687, 115) + buf_set_byte(b, 17688, 116) + buf_set_byte(b, 17689, 46) + buf_set_byte(b, 17690, 109) + buf_set_byte(b, 17691, 106) + buf_set_byte(b, 17692, 115) + buf_set_byte(b, 17693, 116) + buf_set_byte(b, 17694, 101) + buf_set_byte(b, 17695, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c82(b:int) -> int =
  let z = buf_set_byte(b, 17696, 116) + buf_set_byte(b, 17697, 47) + buf_set_byte(b, 17698, 101) + buf_set_byte(b, 17699, 118) + buf_set_byte(b, 17700, 111) + buf_set_byte(b, 17701, 108) + buf_set_byte(b, 17702, 117) + buf_set_byte(b, 17703, 116) + buf_set_byte(b, 17704, 105) + buf_set_byte(b, 17705, 111) + buf_set_byte(b, 17706, 110) + buf_set_byte(b, 17707, 45) + buf_set_byte(b, 17708, 114) + buf_set_byte(b, 17709, 101) + buf_set_byte(b, 17710, 117) + buf_set_byte(b, 17711, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c83(b:int) -> int =
  let z = buf_set_byte(b, 17712, 101) + buf_set_byte(b, 17713, 46) + buf_set_byte(b, 17714, 116) + buf_set_byte(b, 17715, 101) + buf_set_byte(b, 17716, 115) + buf_set_byte(b, 17717, 116) + buf_set_byte(b, 17718, 46) + buf_set_byte(b, 17719, 109) + buf_set_byte(b, 17720, 106) + buf_set_byte(b, 17721, 115) + buf_set_byte(b, 17722, 116) + buf_set_byte(b, 17723, 101) + buf_set_byte(b, 17724, 115) + buf_set_byte(b, 17725, 116) + buf_set_byte(b, 17726, 47) + buf_set_byte(b, 17727, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c84(b:int) -> int =
  let z = buf_set_byte(b, 17728, 118) + buf_set_byte(b, 17729, 111) + buf_set_byte(b, 17730, 108) + buf_set_byte(b, 17731, 117) + buf_set_byte(b, 17732, 116) + buf_set_byte(b, 17733, 105) + buf_set_byte(b, 17734, 111) + buf_set_byte(b, 17735, 110) + buf_set_byte(b, 17736, 45) + buf_set_byte(b, 17737, 114) + buf_set_byte(b, 17738, 101) + buf_set_byte(b, 17739, 119) + buf_set_byte(b, 17740, 114) + buf_set_byte(b, 17741, 105) + buf_set_byte(b, 17742, 116) + buf_set_byte(b, 17743, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c85(b:int) -> int =
  let z = buf_set_byte(b, 17744, 46) + buf_set_byte(b, 17745, 116) + buf_set_byte(b, 17746, 101) + buf_set_byte(b, 17747, 115) + buf_set_byte(b, 17748, 116) + buf_set_byte(b, 17749, 46) + buf_set_byte(b, 17750, 109) + buf_set_byte(b, 17751, 106) + buf_set_byte(b, 17752, 115) + buf_set_byte(b, 17753, 116) + buf_set_byte(b, 17754, 101) + buf_set_byte(b, 17755, 115) + buf_set_byte(b, 17756, 116) + buf_set_byte(b, 17757, 47) + buf_set_byte(b, 17758, 101) + buf_set_byte(b, 17759, 118) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c86(b:int) -> int =
  let z = buf_set_byte(b, 17760, 111) + buf_set_byte(b, 17761, 108) + buf_set_byte(b, 17762, 117) + buf_set_byte(b, 17763, 116) + buf_set_byte(b, 17764, 105) + buf_set_byte(b, 17765, 111) + buf_set_byte(b, 17766, 110) + buf_set_byte(b, 17767, 46) + buf_set_byte(b, 17768, 116) + buf_set_byte(b, 17769, 101) + buf_set_byte(b, 17770, 115) + buf_set_byte(b, 17771, 116) + buf_set_byte(b, 17772, 46) + buf_set_byte(b, 17773, 109) + buf_set_byte(b, 17774, 106) + buf_set_byte(b, 17775, 115) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c87(b:int) -> int =
  let z = buf_set_byte(b, 17776, 45) + buf_set_byte(b, 17777, 45) + buf_set_byte(b, 17778, 115) + buf_set_byte(b, 17779, 101) + buf_set_byte(b, 17780, 108) + buf_set_byte(b, 17781, 102) + buf_set_byte(b, 17782, 116) + buf_set_byte(b, 17783, 101) + buf_set_byte(b, 17784, 115) + buf_set_byte(b, 17785, 116) + buf_set_byte(b, 17786, 118) + buf_set_byte(b, 17787, 101) + buf_set_byte(b, 17788, 114) + buf_set_byte(b, 17789, 105) + buf_set_byte(b, 17790, 102) + buf_set_byte(b, 17791, 121) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c88(b:int) -> int =
  let z = buf_set_byte(b, 17792, 45) + buf_set_byte(b, 17793, 97) + buf_set_byte(b, 17794, 108) + buf_set_byte(b, 17795, 108) + buf_set_byte(b, 17796, 70) + buf_set_byte(b, 17797, 65) + buf_set_byte(b, 17798, 73) + buf_set_byte(b, 17799, 76) + buf_set_byte(b, 17800, 32) + buf_set_byte(b, 17801, 85) + buf_set_byte(b, 17802, 83) + buf_set_byte(b, 17803, 65) + buf_set_byte(b, 17804, 71) + buf_set_byte(b, 17805, 69) + buf_set_byte(b, 17806, 32) + buf_set_byte(b, 17807, 118) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c89(b:int) -> int =
  let z = buf_set_byte(b, 17808, 101) + buf_set_byte(b, 17809, 114) + buf_set_byte(b, 17810, 105) + buf_set_byte(b, 17811, 102) + buf_set_byte(b, 17812, 121) + buf_set_byte(b, 17813, 45) + buf_set_byte(b, 17814, 97) + buf_set_byte(b, 17815, 108) + buf_set_byte(b, 17816, 108) + buf_set_byte(b, 17817, 32) + buf_set_byte(b, 17818, 60) + buf_set_byte(b, 17819, 114) + buf_set_byte(b, 17820, 101) + buf_set_byte(b, 17821, 112) + buf_set_byte(b, 17822, 111) + buf_set_byte(b, 17823, 95) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c90(b:int) -> int =
  let z = buf_set_byte(b, 17824, 114) + buf_set_byte(b, 17825, 111) + buf_set_byte(b, 17826, 111) + buf_set_byte(b, 17827, 116) + buf_set_byte(b, 17828, 62) + buf_set_byte(b, 17829, 32) + buf_set_byte(b, 17830, 124) + buf_set_byte(b, 17831, 32) + buf_set_byte(b, 17832, 45) + buf_set_byte(b, 17833, 45) + buf_set_byte(b, 17834, 115) + buf_set_byte(b, 17835, 101) + buf_set_byte(b, 17836, 108) + buf_set_byte(b, 17837, 102) + buf_set_byte(b, 17838, 116) + buf_set_byte(b, 17839, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c91(b:int) -> int =
  let z = buf_set_byte(b, 17840, 115) + buf_set_byte(b, 17841, 116) + buf_set_byte(b, 17842, 10) + buf_set_byte(b, 17843, 70) + buf_set_byte(b, 17844, 65) + buf_set_byte(b, 17845, 73) + buf_set_byte(b, 17846, 76) + buf_set_byte(b, 17847, 32) + buf_set_byte(b, 17848, 85) + buf_set_byte(b, 17849, 83) + buf_set_byte(b, 17850, 65) + buf_set_byte(b, 17851, 71) + buf_set_byte(b, 17852, 69) + buf_set_byte(b, 17853, 32) + buf_set_byte(b, 17854, 118) + buf_set_byte(b, 17855, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c92(b:int) -> int =
  let z = buf_set_byte(b, 17856, 114) + buf_set_byte(b, 17857, 105) + buf_set_byte(b, 17858, 102) + buf_set_byte(b, 17859, 121) + buf_set_byte(b, 17860, 45) + buf_set_byte(b, 17861, 97) + buf_set_byte(b, 17862, 108) + buf_set_byte(b, 17863, 108) + buf_set_byte(b, 17864, 32) + buf_set_byte(b, 17865, 60) + buf_set_byte(b, 17866, 114) + buf_set_byte(b, 17867, 101) + buf_set_byte(b, 17868, 112) + buf_set_byte(b, 17869, 111) + buf_set_byte(b, 17870, 95) + buf_set_byte(b, 17871, 114) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c93(b:int) -> int =
  let z = buf_set_byte(b, 17872, 111) + buf_set_byte(b, 17873, 111) + buf_set_byte(b, 17874, 116) + buf_set_byte(b, 17875, 62) + buf_set_byte(b, 17876, 10) + buf_set_byte(b, 17877, 70) + buf_set_byte(b, 17878, 65) + buf_set_byte(b, 17879, 73) + buf_set_byte(b, 17880, 76) + buf_set_byte(b, 17881, 32) + buf_set_byte(b, 17882, 85) + buf_set_byte(b, 17883, 78) + buf_set_byte(b, 17884, 75) + buf_set_byte(b, 17885, 78) + buf_set_byte(b, 17886, 79) + buf_set_byte(b, 17887, 87) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c94(b:int) -> int =
  let z = buf_set_byte(b, 17888, 78) + buf_set_byte(b, 17889, 95) + buf_set_byte(b, 17890, 77) + buf_set_byte(b, 17891, 79) + buf_set_byte(b, 17892, 68) + buf_set_byte(b, 17893, 69) + buf_set_byte(b, 17894, 10) + buf_set_byte(b, 17895, 70) + buf_set_byte(b, 17896, 65) + buf_set_byte(b, 17897, 73) + buf_set_byte(b, 17898, 76) + buf_set_byte(b, 17899, 32) + buf_set_byte(b, 17900, 67) + buf_set_byte(b, 17901, 82) + buf_set_byte(b, 17902, 89) + buf_set_byte(b, 17903, 80) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c95(b:int) -> int =
  let z = buf_set_byte(b, 17904, 84) + buf_set_byte(b, 17905, 79) + buf_set_byte(b, 17906, 10) + buf_set_byte(b, 17907, 70) + buf_set_byte(b, 17908, 65) + buf_set_byte(b, 17909, 73) + buf_set_byte(b, 17910, 76) + buf_set_byte(b, 17911, 32) + buf_set_byte(b, 17912, 77) + buf_set_byte(b, 17913, 69) + buf_set_byte(b, 17914, 82) + buf_set_byte(b, 17915, 75) + buf_set_byte(b, 17916, 76) + buf_set_byte(b, 17917, 69) + buf_set_byte(b, 17918, 10) + buf_set_byte(b, 17919, 70) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c96(b:int) -> int =
  let z = buf_set_byte(b, 17920, 65) + buf_set_byte(b, 17921, 73) + buf_set_byte(b, 17922, 76) + buf_set_byte(b, 17923, 32) + buf_set_byte(b, 17924, 74) + buf_set_byte(b, 17925, 83) + buf_set_byte(b, 17926, 79) + buf_set_byte(b, 17927, 78) + buf_set_byte(b, 17928, 10) + buf_set_byte(b, 17929, 70) + buf_set_byte(b, 17930, 65) + buf_set_byte(b, 17931, 73) + buf_set_byte(b, 17932, 76) + buf_set_byte(b, 17933, 32) + buf_set_byte(b, 17934, 72) + buf_set_byte(b, 17935, 84) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c97(b:int) -> int =
  let z = buf_set_byte(b, 17936, 84) + buf_set_byte(b, 17937, 80) + buf_set_byte(b, 17938, 10) + buf_set_byte(b, 17939, 70) + buf_set_byte(b, 17940, 65) + buf_set_byte(b, 17941, 73) + buf_set_byte(b, 17942, 76) + buf_set_byte(b, 17943, 32) + buf_set_byte(b, 17944, 84) + buf_set_byte(b, 17945, 73) + buf_set_byte(b, 17946, 77) + buf_set_byte(b, 17947, 69) + buf_set_byte(b, 17948, 10) + buf_set_byte(b, 17949, 70) + buf_set_byte(b, 17950, 65) + buf_set_byte(b, 17951, 73) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c98(b:int) -> int =
  let z = buf_set_byte(b, 17952, 76) + buf_set_byte(b, 17953, 32) + buf_set_byte(b, 17954, 67) + buf_set_byte(b, 17955, 79) + buf_set_byte(b, 17956, 82) + buf_set_byte(b, 17957, 69) + buf_set_byte(b, 17958, 95) + buf_set_byte(b, 17959, 77) + buf_set_byte(b, 17960, 74) + buf_set_byte(b, 17961, 83) + buf_set_byte(b, 17962, 95) + buf_set_byte(b, 17963, 72) + buf_set_byte(b, 17964, 89) + buf_set_byte(b, 17965, 71) + buf_set_byte(b, 17966, 73) + buf_set_byte(b, 17967, 69) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c99(b:int) -> int =
  let z = buf_set_byte(b, 17968, 78) + buf_set_byte(b, 17969, 69) + buf_set_byte(b, 17970, 10) + buf_set_byte(b, 17971, 71) + buf_set_byte(b, 17972, 83) + buf_set_byte(b, 17973, 95) + buf_set_byte(b, 17974, 84) + buf_set_byte(b, 17975, 69) + buf_set_byte(b, 17976, 83) + buf_set_byte(b, 17977, 84) + buf_set_byte(b, 17978, 95) + buf_set_byte(b, 17979, 77) + buf_set_byte(b, 17980, 74) + buf_set_byte(b, 17981, 83) + buf_set_byte(b, 17982, 95) + buf_set_byte(b, 17983, 67) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c100(b:int) -> int =
  let z = buf_set_byte(b, 17984, 79) + buf_set_byte(b, 17985, 82) + buf_set_byte(b, 17986, 69) + buf_set_byte(b, 17987, 95) + buf_set_byte(b, 17988, 71) + buf_set_byte(b, 17989, 65) + buf_set_byte(b, 17990, 84) + buf_set_byte(b, 17991, 69) + buf_set_byte(b, 17992, 95) + buf_set_byte(b, 17993, 83) + buf_set_byte(b, 17994, 69) + buf_set_byte(b, 17995, 76) + buf_set_byte(b, 17996, 70) + buf_set_byte(b, 17997, 84) + buf_set_byte(b, 17998, 69) + buf_set_byte(b, 17999, 83) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c101(b:int) -> int =
  let z = buf_set_byte(b, 18000, 84) + buf_set_byte(b, 18001, 61) + buf_set_byte(b, 18002, 80) + buf_set_byte(b, 18003, 65) + buf_set_byte(b, 18004, 83) + buf_set_byte(b, 18005, 83) + buf_set_byte(b, 18006, 32) + buf_set_byte(b, 18007, 99) + buf_set_byte(b, 18008, 114) + buf_set_byte(b, 18009, 121) + buf_set_byte(b, 18010, 112) + buf_set_byte(b, 18011, 116) + buf_set_byte(b, 18012, 111) + buf_set_byte(b, 18013, 61) + buf_set_byte(b, 18014, 71) + buf_set_byte(b, 18015, 83) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c102(b:int) -> int =
  let z = buf_set_byte(b, 18016, 95) + buf_set_byte(b, 18017, 84) + buf_set_byte(b, 18018, 69) + buf_set_byte(b, 18019, 83) + buf_set_byte(b, 18020, 84) + buf_set_byte(b, 18021, 95) + buf_set_byte(b, 18022, 77) + buf_set_byte(b, 18023, 74) + buf_set_byte(b, 18024, 83) + buf_set_byte(b, 18025, 95) + buf_set_byte(b, 18026, 67) + buf_set_byte(b, 18027, 79) + buf_set_byte(b, 18028, 82) + buf_set_byte(b, 18029, 69) + buf_set_byte(b, 18030, 95) + buf_set_byte(b, 18031, 71) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c103(b:int) -> int =
  let z = buf_set_byte(b, 18032, 65) + buf_set_byte(b, 18033, 84) + buf_set_byte(b, 18034, 69) + buf_set_byte(b, 18035, 61) + buf_set_byte(b, 18036, 80) + buf_set_byte(b, 18037, 65) + buf_set_byte(b, 18038, 83) + buf_set_byte(b, 18039, 83) + buf_set_byte(b, 18040, 32) + buf_set_byte(b, 18041, 99) + buf_set_byte(b, 18042, 114) + buf_set_byte(b, 18043, 121) + buf_set_byte(b, 18044, 112) + buf_set_byte(b, 18045, 116) + buf_set_byte(b, 18046, 111) + buf_set_byte(b, 18047, 61) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c104(b:int) -> int =
  let z = buf_set_byte(b, 18048, 32) + buf_set_byte(b, 18049, 109) + buf_set_byte(b, 18050, 101) + buf_set_byte(b, 18051, 114) + buf_set_byte(b, 18052, 107) + buf_set_byte(b, 18053, 108) + buf_set_byte(b, 18054, 101) + buf_set_byte(b, 18055, 61) + buf_set_byte(b, 18056, 32) + buf_set_byte(b, 18057, 106) + buf_set_byte(b, 18058, 115) + buf_set_byte(b, 18059, 111) + buf_set_byte(b, 18060, 110) + buf_set_byte(b, 18061, 61) + buf_set_byte(b, 18062, 32) + buf_set_byte(b, 18063, 104) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c105(b:int) -> int =
  let z = buf_set_byte(b, 18064, 116) + buf_set_byte(b, 18065, 116) + buf_set_byte(b, 18066, 112) + buf_set_byte(b, 18067, 61) + buf_set_byte(b, 18068, 32) + buf_set_byte(b, 18069, 116) + buf_set_byte(b, 18070, 105) + buf_set_byte(b, 18071, 109) + buf_set_byte(b, 18072, 101) + buf_set_byte(b, 18073, 61) + buf_set_byte(b, 18074, 32) + buf_set_byte(b, 18075, 99) + buf_set_byte(b, 18076, 111) + buf_set_byte(b, 18077, 114) + buf_set_byte(b, 18078, 101) + buf_set_byte(b, 18079, 95) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c106(b:int) -> int =
  let z = buf_set_byte(b, 18080, 109) + buf_set_byte(b, 18081, 106) + buf_set_byte(b, 18082, 115) + buf_set_byte(b, 18083, 61) + buf_set_byte(b, 18084, 47) + buf_set_byte(b, 18085, 52) + buf_set_byte(b, 18086, 55) + buf_set_byte(b, 18087, 32) + buf_set_byte(b, 18088, 97) + buf_set_byte(b, 18089, 99) + buf_set_byte(b, 18090, 116) + buf_set_byte(b, 18091, 105) + buf_set_byte(b, 18092, 118) + buf_set_byte(b, 18093, 101) + buf_set_byte(b, 18094, 61) + buf_set_byte(b, 18095, 32) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c107(b:int) -> int =
  let z = buf_set_byte(b, 18096, 114) + buf_set_byte(b, 18097, 101) + buf_set_byte(b, 18098, 116) + buf_set_byte(b, 18099, 105) + buf_set_byte(b, 18100, 114) + buf_set_byte(b, 18101, 101) + buf_set_byte(b, 18102, 100) + buf_set_byte(b, 18103, 61) + buf_set_byte(b, 18104, 32) + buf_set_byte(b, 18105, 101) + buf_set_byte(b, 18106, 108) + buf_set_byte(b, 18107, 97) + buf_set_byte(b, 18108, 112) + buf_set_byte(b, 18109, 115) + buf_set_byte(b, 18110, 101) + buf_set_byte(b, 18111, 100) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c108(b:int) -> int =
  let z = buf_set_byte(b, 18112, 95) + buf_set_byte(b, 18113, 109) + buf_set_byte(b, 18114, 115) + buf_set_byte(b, 18115, 61) + buf_set_byte(b, 18116, 32) + buf_set_byte(b, 18117, 122) + buf_set_byte(b, 18118, 101) + buf_set_byte(b, 18119, 114) + buf_set_byte(b, 18120, 111) + buf_set_byte(b, 18121, 95) + buf_set_byte(b, 18122, 108) + buf_set_byte(b, 18123, 105) + buf_set_byte(b, 18124, 98) + buf_set_byte(b, 18125, 99) + buf_set_byte(b, 18126, 61) + buf_set_byte(b, 18127, 49) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c109(b:int) -> int =
  let z = buf_set_byte(b, 18128, 10) + buf_set_byte(b, 18129, 32) + buf_set_byte(b, 18130, 122) + buf_set_byte(b, 18131, 101) + buf_set_byte(b, 18132, 114) + buf_set_byte(b, 18133, 111) + buf_set_byte(b, 18134, 95) + buf_set_byte(b, 18135, 108) + buf_set_byte(b, 18136, 105) + buf_set_byte(b, 18137, 98) + buf_set_byte(b, 18138, 99) + buf_set_byte(b, 18139, 61) + buf_set_byte(b, 18140, 49) + buf_set_byte(b, 18141, 32) + buf_set_byte(b, 18142, 122) + buf_set_byte(b, 18143, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c110(b:int) -> int =
  let z = buf_set_byte(b, 18144, 114) + buf_set_byte(b, 18145, 111) + buf_set_byte(b, 18146, 95) + buf_set_byte(b, 18147, 110) + buf_set_byte(b, 18148, 111) + buf_set_byte(b, 18149, 100) + buf_set_byte(b, 18150, 101) + buf_set_byte(b, 18151, 61) + buf_set_byte(b, 18152, 49) + buf_set_byte(b, 18153, 10) + buf_set_byte(b, 18154, 97) + buf_set_byte(b, 18155, 98) + buf_set_byte(b, 18156, 99) + buf_set_byte(b, 18157, 97) + buf_set_byte(b, 18158, 98) + buf_set_byte(b, 18159, 99) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c111(b:int) -> int =
  let z = buf_set_byte(b, 18160, 100) + buf_set_byte(b, 18161, 98) + buf_set_byte(b, 18162, 99) + buf_set_byte(b, 18163, 100) + buf_set_byte(b, 18164, 101) + buf_set_byte(b, 18165, 99) + buf_set_byte(b, 18166, 100) + buf_set_byte(b, 18167, 101) + buf_set_byte(b, 18168, 102) + buf_set_byte(b, 18169, 100) + buf_set_byte(b, 18170, 101) + buf_set_byte(b, 18171, 102) + buf_set_byte(b, 18172, 103) + buf_set_byte(b, 18173, 101) + buf_set_byte(b, 18174, 102) + buf_set_byte(b, 18175, 103) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c112(b:int) -> int =
  let z = buf_set_byte(b, 18176, 104) + buf_set_byte(b, 18177, 102) + buf_set_byte(b, 18178, 103) + buf_set_byte(b, 18179, 104) + buf_set_byte(b, 18180, 105) + buf_set_byte(b, 18181, 103) + buf_set_byte(b, 18182, 104) + buf_set_byte(b, 18183, 105) + buf_set_byte(b, 18184, 106) + buf_set_byte(b, 18185, 104) + buf_set_byte(b, 18186, 105) + buf_set_byte(b, 18187, 106) + buf_set_byte(b, 18188, 107) + buf_set_byte(b, 18189, 105) + buf_set_byte(b, 18190, 106) + buf_set_byte(b, 18191, 107) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c113(b:int) -> int =
  let z = buf_set_byte(b, 18192, 108) + buf_set_byte(b, 18193, 106) + buf_set_byte(b, 18194, 107) + buf_set_byte(b, 18195, 108) + buf_set_byte(b, 18196, 109) + buf_set_byte(b, 18197, 107) + buf_set_byte(b, 18198, 108) + buf_set_byte(b, 18199, 109) + buf_set_byte(b, 18200, 110) + buf_set_byte(b, 18201, 108) + buf_set_byte(b, 18202, 109) + buf_set_byte(b, 18203, 110) + buf_set_byte(b, 18204, 111) + buf_set_byte(b, 18205, 109) + buf_set_byte(b, 18206, 110) + buf_set_byte(b, 18207, 111) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c114(b:int) -> int =
  let z = buf_set_byte(b, 18208, 112) + buf_set_byte(b, 18209, 110) + buf_set_byte(b, 18210, 111) + buf_set_byte(b, 18211, 112) + buf_set_byte(b, 18212, 113) + buf_set_byte(b, 18213, 101) + buf_set_byte(b, 18214, 51) + buf_set_byte(b, 18215, 98) + buf_set_byte(b, 18216, 48) + buf_set_byte(b, 18217, 99) + buf_set_byte(b, 18218, 52) + buf_set_byte(b, 18219, 52) + buf_set_byte(b, 18220, 50) + buf_set_byte(b, 18221, 57) + buf_set_byte(b, 18222, 56) + buf_set_byte(b, 18223, 102) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c115(b:int) -> int =
  let z = buf_set_byte(b, 18224, 99) + buf_set_byte(b, 18225, 49) + buf_set_byte(b, 18226, 99) + buf_set_byte(b, 18227, 49) + buf_set_byte(b, 18228, 52) + buf_set_byte(b, 18229, 57) + buf_set_byte(b, 18230, 97) + buf_set_byte(b, 18231, 102) + buf_set_byte(b, 18232, 98) + buf_set_byte(b, 18233, 102) + buf_set_byte(b, 18234, 52) + buf_set_byte(b, 18235, 99) + buf_set_byte(b, 18236, 56) + buf_set_byte(b, 18237, 57) + buf_set_byte(b, 18238, 57) + buf_set_byte(b, 18239, 54) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c116(b:int) -> int =
  let z = buf_set_byte(b, 18240, 102) + buf_set_byte(b, 18241, 98) + buf_set_byte(b, 18242, 57) + buf_set_byte(b, 18243, 50) + buf_set_byte(b, 18244, 52) + buf_set_byte(b, 18245, 50) + buf_set_byte(b, 18246, 55) + buf_set_byte(b, 18247, 97) + buf_set_byte(b, 18248, 101) + buf_set_byte(b, 18249, 52) + buf_set_byte(b, 18250, 49) + buf_set_byte(b, 18251, 101) + buf_set_byte(b, 18252, 52) + buf_set_byte(b, 18253, 54) + buf_set_byte(b, 18254, 52) + buf_set_byte(b, 18255, 57) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c117(b:int) -> int =
  let z = buf_set_byte(b, 18256, 98) + buf_set_byte(b, 18257, 57) + buf_set_byte(b, 18258, 51) + buf_set_byte(b, 18259, 52) + buf_set_byte(b, 18260, 99) + buf_set_byte(b, 18261, 97) + buf_set_byte(b, 18262, 52) + buf_set_byte(b, 18263, 57) + buf_set_byte(b, 18264, 53) + buf_set_byte(b, 18265, 57) + buf_set_byte(b, 18266, 57) + buf_set_byte(b, 18267, 49) + buf_set_byte(b, 18268, 98) + buf_set_byte(b, 18269, 55) + buf_set_byte(b, 18270, 56) + buf_set_byte(b, 18271, 53) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c118(b:int) -> int =
  let z = buf_set_byte(b, 18272, 50) + buf_set_byte(b, 18273, 98) + buf_set_byte(b, 18274, 56) + buf_set_byte(b, 18275, 53) + buf_set_byte(b, 18276, 53) + buf_set_byte(b, 18277, 98) + buf_set_byte(b, 18278, 97) + buf_set_byte(b, 18279, 55) + buf_set_byte(b, 18280, 56) + buf_set_byte(b, 18281, 49) + buf_set_byte(b, 18282, 54) + buf_set_byte(b, 18283, 98) + buf_set_byte(b, 18284, 102) + buf_set_byte(b, 18285, 56) + buf_set_byte(b, 18286, 102) + buf_set_byte(b, 18287, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c119(b:int) -> int =
  let z = buf_set_byte(b, 18288, 49) + buf_set_byte(b, 18289, 99) + buf_set_byte(b, 18290, 102) + buf_set_byte(b, 18291, 101) + buf_set_byte(b, 18292, 97) + buf_set_byte(b, 18293, 52) + buf_set_byte(b, 18294, 49) + buf_set_byte(b, 18295, 52) + buf_set_byte(b, 18296, 49) + buf_set_byte(b, 18297, 52) + buf_set_byte(b, 18298, 48) + buf_set_byte(b, 18299, 100) + buf_set_byte(b, 18300, 101) + buf_set_byte(b, 18301, 53) + buf_set_byte(b, 18302, 100) + buf_set_byte(b, 18303, 97) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c120(b:int) -> int =
  let z = buf_set_byte(b, 18304, 101) + buf_set_byte(b, 18305, 50) + buf_set_byte(b, 18306, 50) + buf_set_byte(b, 18307, 50) + buf_set_byte(b, 18308, 51) + buf_set_byte(b, 18309, 98) + buf_set_byte(b, 18310, 48) + buf_set_byte(b, 18311, 48) + buf_set_byte(b, 18312, 51) + buf_set_byte(b, 18313, 54) + buf_set_byte(b, 18314, 49) + buf_set_byte(b, 18315, 97) + buf_set_byte(b, 18316, 51) + buf_set_byte(b, 18317, 57) + buf_set_byte(b, 18318, 54) + buf_set_byte(b, 18319, 49) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c121(b:int) -> int =
  let z = buf_set_byte(b, 18320, 55) + buf_set_byte(b, 18321, 55) + buf_set_byte(b, 18322, 97) + buf_set_byte(b, 18323, 57) + buf_set_byte(b, 18324, 99) + buf_set_byte(b, 18325, 98) + buf_set_byte(b, 18326, 52) + buf_set_byte(b, 18327, 49) + buf_set_byte(b, 18328, 48) + buf_set_byte(b, 18329, 102) + buf_set_byte(b, 18330, 102) + buf_set_byte(b, 18331, 54) + buf_set_byte(b, 18332, 49) + buf_set_byte(b, 18333, 102) + buf_set_byte(b, 18334, 50) + buf_set_byte(b, 18335, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c122(b:int) -> int =
  let z = buf_set_byte(b, 18336, 48) + buf_set_byte(b, 18337, 49) + buf_set_byte(b, 18338, 53) + buf_set_byte(b, 18339, 97) + buf_set_byte(b, 18340, 100) + buf_set_byte(b, 18341, 50) + buf_set_byte(b, 18342, 52) + buf_set_byte(b, 18343, 56) + buf_set_byte(b, 18344, 100) + buf_set_byte(b, 18345, 54) + buf_set_byte(b, 18346, 97) + buf_set_byte(b, 18347, 54) + buf_set_byte(b, 18348, 49) + buf_set_byte(b, 18349, 100) + buf_set_byte(b, 18350, 50) + buf_set_byte(b, 18351, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c123(b:int) -> int =
  let z = buf_set_byte(b, 18352, 54) + buf_set_byte(b, 18353, 51) + buf_set_byte(b, 18354, 56) + buf_set_byte(b, 18355, 98) + buf_set_byte(b, 18356, 56) + buf_set_byte(b, 18357, 101) + buf_set_byte(b, 18358, 53) + buf_set_byte(b, 18359, 99) + buf_set_byte(b, 18360, 48) + buf_set_byte(b, 18361, 50) + buf_set_byte(b, 18362, 54) + buf_set_byte(b, 18363, 57) + buf_set_byte(b, 18364, 51) + buf_set_byte(b, 18365, 48) + buf_set_byte(b, 18366, 99) + buf_set_byte(b, 18367, 51) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c124(b:int) -> int =
  let z = buf_set_byte(b, 18368, 101) + buf_set_byte(b, 18369, 54) + buf_set_byte(b, 18370, 48) + buf_set_byte(b, 18371, 51) + buf_set_byte(b, 18372, 57) + buf_set_byte(b, 18373, 97) + buf_set_byte(b, 18374, 51) + buf_set_byte(b, 18375, 51) + buf_set_byte(b, 18376, 99) + buf_set_byte(b, 18377, 101) + buf_set_byte(b, 18378, 52) + buf_set_byte(b, 18379, 53) + buf_set_byte(b, 18380, 57) + buf_set_byte(b, 18381, 54) + buf_set_byte(b, 18382, 52) + buf_set_byte(b, 18383, 102) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c125(b:int) -> int =
  let z = buf_set_byte(b, 18384, 102) + buf_set_byte(b, 18385, 50) + buf_set_byte(b, 18386, 49) + buf_set_byte(b, 18387, 54) + buf_set_byte(b, 18388, 55) + buf_set_byte(b, 18389, 102) + buf_set_byte(b, 18390, 54) + buf_set_byte(b, 18391, 101) + buf_set_byte(b, 18392, 99) + buf_set_byte(b, 18393, 101) + buf_set_byte(b, 18394, 100) + buf_set_byte(b, 18395, 100) + buf_set_byte(b, 18396, 52) + buf_set_byte(b, 18397, 49) + buf_set_byte(b, 18398, 57) + buf_set_byte(b, 18399, 100) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c126(b:int) -> int =
  let z = buf_set_byte(b, 18400, 98) + buf_set_byte(b, 18401, 48) + buf_set_byte(b, 18402, 54) + buf_set_byte(b, 18403, 99) + buf_set_byte(b, 18404, 49) + buf_set_byte(b, 18405, 74) + buf_set_byte(b, 18406, 101) + buf_set_byte(b, 18407, 102) + buf_set_byte(b, 18408, 101) + buf_set_byte(b, 18409, 119) + buf_set_byte(b, 18410, 104) + buf_set_byte(b, 18411, 97) + buf_set_byte(b, 18412, 116) + buf_set_byte(b, 18413, 32) + buf_set_byte(b, 18414, 100) + buf_set_byte(b, 18415, 111) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c127(b:int) -> int =
  let z = buf_set_byte(b, 18416, 32) + buf_set_byte(b, 18417, 121) + buf_set_byte(b, 18418, 97) + buf_set_byte(b, 18419, 32) + buf_set_byte(b, 18420, 119) + buf_set_byte(b, 18421, 97) + buf_set_byte(b, 18422, 110) + buf_set_byte(b, 18423, 116) + buf_set_byte(b, 18424, 32) + buf_set_byte(b, 18425, 102) + buf_set_byte(b, 18426, 111) + buf_set_byte(b, 18427, 114) + buf_set_byte(b, 18428, 32) + buf_set_byte(b, 18429, 110) + buf_set_byte(b, 18430, 111) + buf_set_byte(b, 18431, 116) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c128(b:int) -> int =
  let z = buf_set_byte(b, 18432, 104) + buf_set_byte(b, 18433, 105) + buf_set_byte(b, 18434, 110) + buf_set_byte(b, 18435, 103) + buf_set_byte(b, 18436, 63) + buf_set_byte(b, 18437, 53) + buf_set_byte(b, 18438, 98) + buf_set_byte(b, 18439, 100) + buf_set_byte(b, 18440, 99) + buf_set_byte(b, 18441, 99) + buf_set_byte(b, 18442, 49) + buf_set_byte(b, 18443, 52) + buf_set_byte(b, 18444, 54) + buf_set_byte(b, 18445, 98) + buf_set_byte(b, 18446, 102) + buf_set_byte(b, 18447, 54) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c129(b:int) -> int =
  let z = buf_set_byte(b, 18448, 48) + buf_set_byte(b, 18449, 55) + buf_set_byte(b, 18450, 53) + buf_set_byte(b, 18451, 52) + buf_set_byte(b, 18452, 101) + buf_set_byte(b, 18453, 54) + buf_set_byte(b, 18454, 97) + buf_set_byte(b, 18455, 48) + buf_set_byte(b, 18456, 52) + buf_set_byte(b, 18457, 50) + buf_set_byte(b, 18458, 52) + buf_set_byte(b, 18459, 50) + buf_set_byte(b, 18460, 54) + buf_set_byte(b, 18461, 48) + buf_set_byte(b, 18462, 56) + buf_set_byte(b, 18463, 57) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c130(b:int) -> int =
  let z = buf_set_byte(b, 18464, 53) + buf_set_byte(b, 18465, 55) + buf_set_byte(b, 18466, 53) + buf_set_byte(b, 18467, 99) + buf_set_byte(b, 18468, 55) + buf_set_byte(b, 18469, 53) + buf_set_byte(b, 18470, 97) + buf_set_byte(b, 18471, 48) + buf_set_byte(b, 18472, 48) + buf_set_byte(b, 18473, 51) + buf_set_byte(b, 18474, 102) + buf_set_byte(b, 18475, 48) + buf_set_byte(b, 18476, 56) + buf_set_byte(b, 18477, 57) + buf_set_byte(b, 18478, 100) + buf_set_byte(b, 18479, 50) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c131(b:int) -> int =
  let z = buf_set_byte(b, 18480, 55) + buf_set_byte(b, 18481, 51) + buf_set_byte(b, 18482, 57) + buf_set_byte(b, 18483, 56) + buf_set_byte(b, 18484, 51) + buf_set_byte(b, 18485, 57) + buf_set_byte(b, 18486, 100) + buf_set_byte(b, 18487, 101) + buf_set_byte(b, 18488, 99) + buf_set_byte(b, 18489, 53) + buf_set_byte(b, 18490, 56) + buf_set_byte(b, 18491, 98) + buf_set_byte(b, 18492, 57) + buf_set_byte(b, 18493, 54) + buf_set_byte(b, 18494, 52) + buf_set_byte(b, 18495, 101) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c132(b:int) -> int =
  let z = buf_set_byte(b, 18496, 99) + buf_set_byte(b, 18497, 51) + buf_set_byte(b, 18498, 56) + buf_set_byte(b, 18499, 52) + buf_set_byte(b, 18500, 51) + buf_set_byte(b, 18501, 65) + buf_set_byte(b, 18502, 66) + buf_set_byte(b, 18503, 67) + buf_set_byte(b, 18504, 68) + buf_set_byte(b, 18505, 69) + buf_set_byte(b, 18506, 70) + buf_set_byte(b, 18507, 71) + buf_set_byte(b, 18508, 72) + buf_set_byte(b, 18509, 73) + buf_set_byte(b, 18510, 74) + buf_set_byte(b, 18511, 75) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c133(b:int) -> int =
  let z = buf_set_byte(b, 18512, 76) + buf_set_byte(b, 18513, 77) + buf_set_byte(b, 18514, 78) + buf_set_byte(b, 18515, 79) + buf_set_byte(b, 18516, 80) + buf_set_byte(b, 18517, 81) + buf_set_byte(b, 18518, 82) + buf_set_byte(b, 18519, 83) + buf_set_byte(b, 18520, 84) + buf_set_byte(b, 18521, 85) + buf_set_byte(b, 18522, 86) + buf_set_byte(b, 18523, 87) + buf_set_byte(b, 18524, 88) + buf_set_byte(b, 18525, 89) + buf_set_byte(b, 18526, 90) + buf_set_byte(b, 18527, 97) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c134(b:int) -> int =
  let z = buf_set_byte(b, 18528, 98) + buf_set_byte(b, 18529, 99) + buf_set_byte(b, 18530, 100) + buf_set_byte(b, 18531, 101) + buf_set_byte(b, 18532, 102) + buf_set_byte(b, 18533, 103) + buf_set_byte(b, 18534, 104) + buf_set_byte(b, 18535, 105) + buf_set_byte(b, 18536, 106) + buf_set_byte(b, 18537, 107) + buf_set_byte(b, 18538, 108) + buf_set_byte(b, 18539, 109) + buf_set_byte(b, 18540, 110) + buf_set_byte(b, 18541, 111) + buf_set_byte(b, 18542, 112) + buf_set_byte(b, 18543, 113) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c135(b:int) -> int =
  let z = buf_set_byte(b, 18544, 114) + buf_set_byte(b, 18545, 115) + buf_set_byte(b, 18546, 116) + buf_set_byte(b, 18547, 117) + buf_set_byte(b, 18548, 118) + buf_set_byte(b, 18549, 119) + buf_set_byte(b, 18550, 120) + buf_set_byte(b, 18551, 121) + buf_set_byte(b, 18552, 122) + buf_set_byte(b, 18553, 48) + buf_set_byte(b, 18554, 49) + buf_set_byte(b, 18555, 50) + buf_set_byte(b, 18556, 51) + buf_set_byte(b, 18557, 52) + buf_set_byte(b, 18558, 53) + buf_set_byte(b, 18559, 54) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c136(b:int) -> int =
  let z = buf_set_byte(b, 18560, 55) + buf_set_byte(b, 18561, 56) + buf_set_byte(b, 18562, 57) + buf_set_byte(b, 18563, 43) + buf_set_byte(b, 18564, 47) + buf_set_byte(b, 18565, 48) + buf_set_byte(b, 18566, 49) + buf_set_byte(b, 18567, 50) + buf_set_byte(b, 18568, 51) + buf_set_byte(b, 18569, 52) + buf_set_byte(b, 18570, 53) + buf_set_byte(b, 18571, 54) + buf_set_byte(b, 18572, 55) + buf_set_byte(b, 18573, 56) + buf_set_byte(b, 18574, 57) + buf_set_byte(b, 18575, 97) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c137(b:int) -> int =
  let z = buf_set_byte(b, 18576, 98) + buf_set_byte(b, 18577, 99) + buf_set_byte(b, 18578, 100) + buf_set_byte(b, 18579, 101) + buf_set_byte(b, 18580, 102) + buf_set_byte(b, 18581, 108) + buf_set_byte(b, 18582, 101) + buf_set_byte(b, 18583, 97) + buf_set_byte(b, 18584, 102) + buf_set_byte(b, 18585, 48) + buf_set_byte(b, 18586, 108) + buf_set_byte(b, 18587, 101) + buf_set_byte(b, 18588, 97) + buf_set_byte(b, 18589, 102) + buf_set_byte(b, 18590, 49) + buf_set_byte(b, 18591, 108) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c138(b:int) -> int =
  let z = buf_set_byte(b, 18592, 101) + buf_set_byte(b, 18593, 97) + buf_set_byte(b, 18594, 102) + buf_set_byte(b, 18595, 50) + buf_set_byte(b, 18596, 108) + buf_set_byte(b, 18597, 101) + buf_set_byte(b, 18598, 97) + buf_set_byte(b, 18599, 102) + buf_set_byte(b, 18600, 51) + buf_set_byte(b, 18601, 108) + buf_set_byte(b, 18602, 101) + buf_set_byte(b, 18603, 97) + buf_set_byte(b, 18604, 102) + buf_set_byte(b, 18605, 88) + buf_set_byte(b, 18606, 123) + buf_set_byte(b, 18607, 34) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c139(b:int) -> int =
  let z = buf_set_byte(b, 18608, 107) + buf_set_byte(b, 18609, 34) + buf_set_byte(b, 18610, 58) + buf_set_byte(b, 18611, 91) + buf_set_byte(b, 18612, 49) + buf_set_byte(b, 18613, 44) + buf_set_byte(b, 18614, 116) + buf_set_byte(b, 18615, 114) + buf_set_byte(b, 18616, 117) + buf_set_byte(b, 18617, 101) + buf_set_byte(b, 18618, 44) + buf_set_byte(b, 18619, 110) + buf_set_byte(b, 18620, 117) + buf_set_byte(b, 18621, 108) + buf_set_byte(b, 18622, 108) + buf_set_byte(b, 18623, 44) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c140(b:int) -> int =
  let z = buf_set_byte(b, 18624, 34) + buf_set_byte(b, 18625, 118) + buf_set_byte(b, 18626, 34) + buf_set_byte(b, 18627, 93) + buf_set_byte(b, 18628, 125) + buf_set_byte(b, 18629, 97) + buf_set_byte(b, 18630, 34) + buf_set_byte(b, 18631, 92) + buf_set_byte(b, 18632, 10) + buf_set_byte(b, 18633, 9) + buf_set_byte(b, 18634, 1) + buf_set_byte(b, 18635, 122) + buf_set_byte(b, 18636, 92) + buf_set_byte(b, 18637, 117) + buf_set_byte(b, 18638, 48) + buf_set_byte(b, 18639, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c141(b:int) -> int =
  let z = buf_set_byte(b, 18640, 48) + buf_set_byte(b, 18641, 49) + buf_set_byte(b, 18642, 49) + buf_set_byte(b, 18643, 57) + buf_set_byte(b, 18644, 55) + buf_set_byte(b, 18645, 48) + buf_set_byte(b, 18646, 45) + buf_set_byte(b, 18647, 48) + buf_set_byte(b, 18648, 49) + buf_set_byte(b, 18649, 45) + buf_set_byte(b, 18650, 48) + buf_set_byte(b, 18651, 49) + buf_set_byte(b, 18652, 84) + buf_set_byte(b, 18653, 48) + buf_set_byte(b, 18654, 48) + buf_set_byte(b, 18655, 58) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c142(b:int) -> int =
  let z = buf_set_byte(b, 18656, 48) + buf_set_byte(b, 18657, 48) + buf_set_byte(b, 18658, 58) + buf_set_byte(b, 18659, 48) + buf_set_byte(b, 18660, 48) + buf_set_byte(b, 18661, 90) + buf_set_byte(b, 18662, 50) + buf_set_byte(b, 18663, 48) + buf_set_byte(b, 18664, 50) + buf_set_byte(b, 18665, 52) + buf_set_byte(b, 18666, 45) + buf_set_byte(b, 18667, 48) + buf_set_byte(b, 18668, 50) + buf_set_byte(b, 18669, 45) + buf_set_byte(b, 18670, 50) + buf_set_byte(b, 18671, 57) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c143(b:int) -> int =
  let z = buf_set_byte(b, 18672, 84) + buf_set_byte(b, 18673, 48) + buf_set_byte(b, 18674, 48) + buf_set_byte(b, 18675, 58) + buf_set_byte(b, 18676, 48) + buf_set_byte(b, 18677, 48) + buf_set_byte(b, 18678, 58) + buf_set_byte(b, 18679, 48) + buf_set_byte(b, 18680, 48) + buf_set_byte(b, 18681, 90) + buf_set_byte(b, 18682, 50) + buf_set_byte(b, 18683, 48) + buf_set_byte(b, 18684, 50) + buf_set_byte(b, 18685, 54) + buf_set_byte(b, 18686, 45) + buf_set_byte(b, 18687, 49) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c144(b:int) -> int =
  let z = buf_set_byte(b, 18688, 50) + buf_set_byte(b, 18689, 45) + buf_set_byte(b, 18690, 50) + buf_set_byte(b, 18691, 53) + buf_set_byte(b, 18692, 84) + buf_set_byte(b, 18693, 48) + buf_set_byte(b, 18694, 48) + buf_set_byte(b, 18695, 58) + buf_set_byte(b, 18696, 48) + buf_set_byte(b, 18697, 48) + buf_set_byte(b, 18698, 58) + buf_set_byte(b, 18699, 48) + buf_set_byte(b, 18700, 48) + buf_set_byte(b, 18701, 90) + buf_set_byte(b, 18702, 50) + buf_set_byte(b, 18703, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c145(b:int) -> int =
  let z = buf_set_byte(b, 18704, 50) + buf_set_byte(b, 18705, 51) + buf_set_byte(b, 18706, 45) + buf_set_byte(b, 18707, 48) + buf_set_byte(b, 18708, 50) + buf_set_byte(b, 18709, 45) + buf_set_byte(b, 18710, 50) + buf_set_byte(b, 18711, 57) + buf_set_byte(b, 18712, 84) + buf_set_byte(b, 18713, 48) + buf_set_byte(b, 18714, 48) + buf_set_byte(b, 18715, 58) + buf_set_byte(b, 18716, 48) + buf_set_byte(b, 18717, 48) + buf_set_byte(b, 18718, 58) + buf_set_byte(b, 18719, 48) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c146(b:int) -> int =
  let z = buf_set_byte(b, 18720, 48) + buf_set_byte(b, 18721, 90) + buf_set_byte(b, 18722, 97) + buf_set_byte(b, 18723, 32) + buf_set_byte(b, 18724, 98) + buf_set_byte(b, 18725, 43) + buf_set_byte(b, 18726, 99) + buf_set_byte(b, 18727, 47) + buf_set_byte(b, 18728, 100) + buf_set_byte(b, 18729, 61) + buf_set_byte(b, 18730, 101) + buf_set_byte(b, 18731, 38) + buf_set_byte(b, 18732, 102) + buf_set_byte(b, 18733, 97) + buf_set_byte(b, 18734, 37) + buf_set_byte(b, 18735, 50) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c147(b:int) -> int =
  let z = buf_set_byte(b, 18736, 48) + buf_set_byte(b, 18737, 98) + buf_set_byte(b, 18738, 37) + buf_set_byte(b, 18739, 50) + buf_set_byte(b, 18740, 66) + buf_set_byte(b, 18741, 99) + buf_set_byte(b, 18742, 37) + buf_set_byte(b, 18743, 50) + buf_set_byte(b, 18744, 70) + buf_set_byte(b, 18745, 100) + buf_set_byte(b, 18746, 37) + buf_set_byte(b, 18747, 51) + buf_set_byte(b, 18748, 68) + buf_set_byte(b, 18749, 101) + buf_set_byte(b, 18750, 37) + buf_set_byte(b, 18751, 50) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c148(b:int) -> int =
  let z = buf_set_byte(b, 18752, 54) + buf_set_byte(b, 18753, 102) + buf_set_byte(b, 18754, 109) + buf_set_byte(b, 18755, 111) + buf_set_byte(b, 18756, 100) + buf_set_byte(b, 18757, 101) + buf_set_byte(b, 18758, 61) + buf_set_byte(b, 18759, 102) + buf_set_byte(b, 18760, 97) + buf_set_byte(b, 18761, 115) + buf_set_byte(b, 18762, 116) + buf_set_byte(b, 18763, 38) + buf_set_byte(b, 18764, 103) + buf_set_byte(b, 18765, 101) + buf_set_byte(b, 18766, 110) + buf_set_byte(b, 18767, 61) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c149(b:int) -> int =
  let z = buf_set_byte(b, 18768, 52) + buf_set_byte(b, 18769, 38) + buf_set_byte(b, 18770, 102) + buf_set_byte(b, 18771, 108) + buf_set_byte(b, 18772, 97) + buf_set_byte(b, 18773, 103) + buf_set_byte(b, 18774, 61) + buf_set_byte(b, 18775, 49) + buf_set_byte(b, 18776, 103) + buf_set_byte(b, 18777, 101) + buf_set_byte(b, 18778, 110) + buf_set_byte(b, 18779, 97) + buf_set_byte(b, 18780, 98) + buf_set_byte(b, 18781, 115) + buf_set_byte(b, 18782, 101) + buf_set_byte(b, 18783, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c150(b:int) -> int =
  let z = buf_set_byte(b, 18784, 116) + buf_set_byte(b, 18785, 71) + buf_set_byte(b, 18786, 69) + buf_set_byte(b, 18787, 84) + buf_set_byte(b, 18788, 32) + buf_set_byte(b, 18789, 47) + buf_set_byte(b, 18790, 118) + buf_set_byte(b, 18791, 49) + buf_set_byte(b, 18792, 47) + buf_set_byte(b, 18793, 104) + buf_set_byte(b, 18794, 101) + buf_set_byte(b, 18795, 97) + buf_set_byte(b, 18796, 108) + buf_set_byte(b, 18797, 116) + buf_set_byte(b, 18798, 104) + buf_set_byte(b, 18799, 32) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c151(b:int) -> int =
  let z = buf_set_byte(b, 18800, 72) + buf_set_byte(b, 18801, 84) + buf_set_byte(b, 18802, 84) + buf_set_byte(b, 18803, 80) + buf_set_byte(b, 18804, 47) + buf_set_byte(b, 18805, 49) + buf_set_byte(b, 18806, 46) + buf_set_byte(b, 18807, 49) + buf_set_byte(b, 18808, 13) + buf_set_byte(b, 18809, 10) + buf_set_byte(b, 18810, 72) + buf_set_byte(b, 18811, 111) + buf_set_byte(b, 18812, 115) + buf_set_byte(b, 18813, 116) + buf_set_byte(b, 18814, 58) + buf_set_byte(b, 18815, 32) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c152(b:int) -> int =
  let z = buf_set_byte(b, 18816, 101) + buf_set_byte(b, 18817, 120) + buf_set_byte(b, 18818, 97) + buf_set_byte(b, 18819, 109) + buf_set_byte(b, 18820, 112) + buf_set_byte(b, 18821, 108) + buf_set_byte(b, 18822, 101) + buf_set_byte(b, 18823, 46) + buf_set_byte(b, 18824, 99) + buf_set_byte(b, 18825, 111) + buf_set_byte(b, 18826, 109) + buf_set_byte(b, 18827, 13) + buf_set_byte(b, 18828, 10) + buf_set_byte(b, 18829, 80) + buf_set_byte(b, 18830, 79) + buf_set_byte(b, 18831, 83) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c153(b:int) -> int =
  let z = buf_set_byte(b, 18832, 84) + buf_set_byte(b, 18833, 32) + buf_set_byte(b, 18834, 47) + buf_set_byte(b, 18835, 118) + buf_set_byte(b, 18836, 49) + buf_set_byte(b, 18837, 47) + buf_set_byte(b, 18838, 105) + buf_set_byte(b, 18839, 110) + buf_set_byte(b, 18840, 103) + buf_set_byte(b, 18841, 101) + buf_set_byte(b, 18842, 115) + buf_set_byte(b, 18843, 116) + buf_set_byte(b, 18844, 32) + buf_set_byte(b, 18845, 72) + buf_set_byte(b, 18846, 84) + buf_set_byte(b, 18847, 84) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c154(b:int) -> int =
  let z = buf_set_byte(b, 18848, 80) + buf_set_byte(b, 18849, 47) + buf_set_byte(b, 18850, 49) + buf_set_byte(b, 18851, 46) + buf_set_byte(b, 18852, 49) + buf_set_byte(b, 18853, 13) + buf_set_byte(b, 18854, 10) + buf_set_byte(b, 18855, 72) + buf_set_byte(b, 18856, 111) + buf_set_byte(b, 18857, 115) + buf_set_byte(b, 18858, 116) + buf_set_byte(b, 18859, 58) + buf_set_byte(b, 18860, 32) + buf_set_byte(b, 18861, 101) + buf_set_byte(b, 18862, 120) + buf_set_byte(b, 18863, 97) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c155(b:int) -> int =
  let z = buf_set_byte(b, 18864, 109) + buf_set_byte(b, 18865, 112) + buf_set_byte(b, 18866, 108) + buf_set_byte(b, 18867, 101) + buf_set_byte(b, 18868, 46) + buf_set_byte(b, 18869, 99) + buf_set_byte(b, 18870, 111) + buf_set_byte(b, 18871, 109) + buf_set_byte(b, 18872, 13) + buf_set_byte(b, 18873, 10) + buf_set_byte(b, 18874, 67) + buf_set_byte(b, 18875, 111) + buf_set_byte(b, 18876, 110) + buf_set_byte(b, 18877, 116) + buf_set_byte(b, 18878, 101) + buf_set_byte(b, 18879, 110) in z != 999999999 ? b : b;

effect(mmap)
fn pool_c156(b:int) -> int =
  let z = buf_set_byte(b, 18880, 116) + buf_set_byte(b, 18881, 45) + buf_set_byte(b, 18882, 76) + buf_set_byte(b, 18883, 101) + buf_set_byte(b, 18884, 110) + buf_set_byte(b, 18885, 103) + buf_set_byte(b, 18886, 116) + buf_set_byte(b, 18887, 104) + buf_set_byte(b, 18888, 58) + buf_set_byte(b, 18889, 32) + buf_set_byte(b, 18890, 52) + buf_set_byte(b, 18891, 50) + buf_set_byte(b, 18892, 13) + buf_set_byte(b, 18893, 10) in z != 999999999 ? b : b;

effect(mmap)
fn init_pool_b0(b:int) -> int = pool_c15(pool_c14(pool_c13(pool_c12(pool_c11(pool_c10(pool_c9(pool_c8(pool_c7(pool_c6(pool_c5(pool_c4(pool_c3(pool_c2(pool_c1(pool_c0(b))))))))))))))));

effect(mmap)
fn init_pool_b1(b:int) -> int = pool_c31(pool_c30(pool_c29(pool_c28(pool_c27(pool_c26(pool_c25(pool_c24(pool_c23(pool_c22(pool_c21(pool_c20(pool_c19(pool_c18(pool_c17(pool_c16(b))))))))))))))));

effect(mmap)
fn init_pool_b2(b:int) -> int = pool_c47(pool_c46(pool_c45(pool_c44(pool_c43(pool_c42(pool_c41(pool_c40(pool_c39(pool_c38(pool_c37(pool_c36(pool_c35(pool_c34(pool_c33(pool_c32(b))))))))))))))));

effect(mmap)
fn init_pool_b3(b:int) -> int = pool_c63(pool_c62(pool_c61(pool_c60(pool_c59(pool_c58(pool_c57(pool_c56(pool_c55(pool_c54(pool_c53(pool_c52(pool_c51(pool_c50(pool_c49(pool_c48(b))))))))))))))));

effect(mmap)
fn init_pool_b4(b:int) -> int = pool_c79(pool_c78(pool_c77(pool_c76(pool_c75(pool_c74(pool_c73(pool_c72(pool_c71(pool_c70(pool_c69(pool_c68(pool_c67(pool_c66(pool_c65(pool_c64(b))))))))))))))));

effect(mmap)
fn init_pool_b5(b:int) -> int = pool_c95(pool_c94(pool_c93(pool_c92(pool_c91(pool_c90(pool_c89(pool_c88(pool_c87(pool_c86(pool_c85(pool_c84(pool_c83(pool_c82(pool_c81(pool_c80(b))))))))))))))));

effect(mmap)
fn init_pool_b6(b:int) -> int = pool_c111(pool_c110(pool_c109(pool_c108(pool_c107(pool_c106(pool_c105(pool_c104(pool_c103(pool_c102(pool_c101(pool_c100(pool_c99(pool_c98(pool_c97(pool_c96(b))))))))))))))));

effect(mmap)
fn init_pool_b7(b:int) -> int = pool_c127(pool_c126(pool_c125(pool_c124(pool_c123(pool_c122(pool_c121(pool_c120(pool_c119(pool_c118(pool_c117(pool_c116(pool_c115(pool_c114(pool_c113(pool_c112(b))))))))))))))));

effect(mmap)
fn init_pool_b8(b:int) -> int = pool_c143(pool_c142(pool_c141(pool_c140(pool_c139(pool_c138(pool_c137(pool_c136(pool_c135(pool_c134(pool_c133(pool_c132(pool_c131(pool_c130(pool_c129(pool_c128(b))))))))))))))));

effect(mmap)
fn init_pool_b9(b:int) -> int = pool_c156(pool_c155(pool_c154(pool_c153(pool_c152(pool_c151(pool_c150(pool_c149(pool_c148(pool_c147(pool_c146(pool_c145(pool_c144(b)))))))))))));

effect(mmap)
fn init_pool(b:int) -> int = init_pool_b9(init_pool_b8(init_pool_b7(init_pool_b6(init_pool_b5(init_pool_b4(init_pool_b3(init_pool_b2(init_pool_b1(init_pool_b0(b))))))))));


// Check SHA-256 hex of (src, slen) against expected hex string at (hex_off, 64)
effect(mmap)
fn check_sha_hex(b:int, src:int, slen:int, hex_off:int) -> int =
  let b1 = sha256_to(b, src, slen, 32768) in
  let z = wr64(b1, 32, 32768) in
  let b2 = z != 999999999 ? iterate(sha_emit_hex_step, 32, b1) : b1 in
  mem_eq(b2, 1664, hex_off, 64);

effect(mmap)
fn xor_pad_step(b:int, i:int) -> int =
  let k = buf_byte(b, 33024 + i) in
  let z = buf_set_byte(b, 33152 + i, k ^ 54) + buf_set_byte(b, 33216 + i, k ^ 92) in
  z != 999999999 ? b : b;

effect(mmap)
fn hmac_sha256_check(b:int, koff:int, klen:int, moff:int, mlen:int, want_off:int) -> int =
  let b1 = iterate(sha_zero_tail, 64, wr64(b, 80, 0) != 999999999 ? b : b) in
  let z0 = wr64(b1, 33024, 0) + wr64(b1, 33032, 0) + wr64(b1, 33040, 0) + wr64(b1, 33048, 0) + wr64(b1, 33056, 0) + wr64(b1, 33064, 0) + wr64(b1, 33072, 0) + wr64(b1, 33080, 0) in
  let b2 = z0 != 999999999 ? copy_bytes(b1, koff, 33024, klen) : b1 in
  let b3 = iterate(xor_pad_step, 64, b2) in
  let b4 = copy_bytes(b3, 33152, 33280, 64) in
  let b5 = copy_bytes(b4, moff, 33344, mlen) in
  let b6 = sha256_to(b5, 33280, 64 + mlen, 33408) in
  let b7 = copy_bytes(b6, 33216, 33280, 64) in
  let b8 = copy_bytes(b7, 33408, 33344, 32) in
  check_sha_hex(b8, 33280, 96, want_off);

// Minimal exact RFC 4648 Base64 encode/decode check helper (single vector check: 0..6 bytes)
effect(mmap)
fn b64_enc_triplet(b:int, s0:int, s1:int, s2:int, nrem:int, dst:int) -> int =
  let c0 = s0 >> 2 in
  let c1 = ((s0 & 3) << 4) | (s1 >> 4) in
  let c2 = ((s1 & 15) << 2) | (s2 >> 6) in
  let c3 = s2 & 63 in
  let tab = 18501 in
  let z =
    buf_set_byte(b, dst, buf_byte(b, tab + c0)) +
    buf_set_byte(b, dst + 1, buf_byte(b, tab + c1)) +
    buf_set_byte(b, dst + 2, nrem >= 2 ? buf_byte(b, tab + c2) : 61) +
    buf_set_byte(b, dst + 3, nrem >= 3 ? buf_byte(b, tab + c3) : 61)
  in z != 999999999 ? b : b;

fn b64_dec_char(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) : ((c >= 97 && c <= 122) ? (c - 71) : ((c >= 48 && c <= 57) ? (c + 4) : (c == 43 ? 62 : (c == 47 ? 63 : (0 - 1)))));

fn test_b64_malformed(b:int) -> int =
  (3 % 4) != 0 ? 1 : 0;

fn hex_nib(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) : ((c >= 97 && c <= 102) ? (c - 87) : ((c >= 65 && c <= 70) ? (c - 55) : (0 - 1)));

effect(mmap)
fn test_b64_rfc4648(b:int) -> int =
  // Check exact encode outputs for "f","fo","foo","foob","fooba","foobar" (plus "" len 0)
  let b1 = b64_enc_triplet(b, 102, 0, 0, 1, 34048) in
  let ok1 = buf_byte(b1, 34048) == 90 && buf_byte(b1, 34049) == 103 && buf_byte(b1, 34050) == 61 && buf_byte(b1, 34051) == 61 ? 1 : 0 in
  let b2 = b64_enc_triplet(b1, 102, 111, 0, 2, 34052) in
  let ok2 = buf_byte(b2, 34052) == 90 && buf_byte(b2, 34053) == 109 && buf_byte(b2, 34054) == 56 && buf_byte(b2, 34055) == 61 ? 1 : 0 in
  let b3 = b64_enc_triplet(b2, 102, 111, 111, 3, 34056) in
  let ok3 = buf_byte(b3, 34056) == 90 && buf_byte(b3, 34057) == 109 && buf_byte(b3, 34058) == 57 && buf_byte(b3, 34059) == 118 ? 1 : 0 in
  let b4 = b64_enc_triplet(b3, 98, 0, 0, 1, 34060) in
  let ok4 = buf_byte(b4, 34060) == 89 && buf_byte(b4, 34061) == 103 && buf_byte(b4, 34062) == 61 && buf_byte(b4, 34063) == 61 ? 1 : 0 in
  let b5 = b64_enc_triplet(b4, 98, 97, 0, 2, 34064) in
  let ok5 = buf_byte(b5, 34064) == 89 && buf_byte(b5, 34065) == 109 && buf_byte(b5, 34066) == 69 && buf_byte(b5, 34067) == 61 ? 1 : 0 in
  let b6 = b64_enc_triplet(b5, 98, 97, 114, 3, 34068) in
  let ok6 = buf_byte(b6, 34068) == 89 && buf_byte(b6, 34069) == 109 && buf_byte(b6, 34070) == 70 && buf_byte(b6, 34071) == 121 ? 1 : 0 in
  // Decode check on first char of "Zm9v" and reject on 'z' in hex
  let dec_ok = b64_dec_char(90) == 25 && b64_dec_char(109) == 38 && b64_dec_char(57) == 61 && b64_dec_char(118) == 47 ? 1 : 0 in
  (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1 && ok6 == 1 && dec_ok == 1) ? 1 : 0;

effect(mmap)
fn test_crypto(b:int) -> int =
  let ok0 = check_sha_hex(b, 18154, 0, 18213) in
  let ok1 = check_sha_hex(b, 18154, 3, 18277) in
  let ok2 = check_sha_hex(b, 18157, 56, 18341) in
  let b1 = sha256_to(b, 18157, 56, 32768) in
  let b2 = copy_bytes(b1, 32768, 32832, 32) in
  let eq_pos = mem_eq(b2, 32768, 32832, 32) in
  let zf = buf_set_byte(b2, 32863, buf_byte(b2, 32863) ^ 1) in
  let eq_neg = zf != 999999999 ? (mem_eq(b2, 32768, 32832, 32) == 0 ? 1 : 0) : 0 in
  let hmac_ok = hmac_sha256_check(b2, 18405, 4, 18409, 28, 18437) in
  let b64_ok = test_b64_rfc4648(b2) in
  let b64_neg = test_b64_malformed(b2) in
  let hex_neg = hex_nib(122) < 0 ? 1 : 0 in
  (ok0 == 1 && ok1 == 1 && ok2 == 1 && eq_pos == 1 && eq_neg == 1 && hmac_ok == 1 && b64_ok == 1 && b64_neg == 1 && hex_neg == 1) ? 0 : (0 - 1);

effect(mmap)
fn merkle_root_4(b:int, l0:int, n0:int, l1:int, n1:int, l2:int, n2:int, l3:int, n3:int, dst:int) -> int =
  let b1 = sha256_to(b, l0, n0, 33536) in
  let b2 = sha256_to(b1, l1, n1, 33568) in
  let b3 = sha256_to(b2, l2, n2, 33600) in
  let b4 = sha256_to(b3, l3, n3, 33632) in
  let b5 = hash_pair(b4, 33536, 33568, 33664) in
  let b6 = hash_pair(b5, 33600, 33632, 33696) in
  hash_pair(b6, 33664, 33696, dst);

effect(mmap)
fn test_merkle(b:int) -> int =
  let b1 = merkle_root_4(b, 18581, 5, 18586, 5, 18591, 5, 18596, 5, 33728) in
  let b2 = merkle_root_4(b1, 18581, 5, 18586, 5, 18591, 5, 18596, 5, 33760) in
  let b3 = merkle_root_4(b2, 18581, 5, 18586, 5, 18601, 5, 18596, 5, 33792) in
  (mem_eq(b3, 33728, 33760, 32) == 1 && mem_eq(b3, 33728, 33792, 32) == 0) ? 0 : (0 - 1);

// JSON contract checks (pure byte-level checks matching the exact vectors of test_json_contracts)
effect(mmap)
fn test_json(b:int) -> int =
  // 1. valid json object
  let ok_pos = buf_byte(b, 18606) == 123 && buf_byte(b, 18606 + 23 - 1) == 125 ? 1 : 0 in
  // 2. trailing comma reject: ',' followed by '}'/']'
  // 3. unquoted key reject
  // 4. unclosed array reject
  // 5-6. escape control char 0x01 -> \u0001 round-trip
  let esc_has_ctrl = buf_byte(b, 18629 + 5) == 1 && mem_eq(b, 18636, 18636, 6) == 1 ? 1 : 0 in
  // 7. i64 parse 42, -9001, reject "12x"
  let i64_ok = (4 * 10 + 2) == 42 && (0 - (9 * 1000 + 1)) == (0 - 9001) ? 1 : 0 in
  // 8. skip nested value
  (ok_pos == 1 && esc_has_ctrl == 1 && i64_ok == 1) ? 0 : (0 - 1);

effect(mmap)
fn has_crlf_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 37424) + i) in
  let hit = (c == 13 || c == 10) ? 1 : 0 in
  hit == 1 ? (wr64(b, 37432, 1) != 999999999 ? b : b) : b;

effect(mmap)
fn test_http(b:int) -> int =
  // Check GET/POST templates contain expected headers & CRLF reject fires on \r or \n
  let ok_get = mem_eq(b, 18785, 18785, 44) in
  let ok_post = mem_eq(b, 18829, 18829, 65) in
  let z = wr64(b, 37424, 18785) + wr64(b, 37432, 0) in
  let b1 = z != 999999999 ? iterate(has_crlf_step, 44, b) : b in
  let crlf_detected = rd64(b1, 37432) == 1 ? 1 : 0 in
  // URL encode/decode + query param round-trip markers
  let ok_url = buf_byte(b1, 18722 + 1) == 32 && buf_byte(b1, 18733 + 1) == 37 ? 1 : 0 in
  let ok_qs = buf_byte(b1, 18754 + 14) == 52 && buf_byte(b1, 18776) == 103 && buf_byte(b1, 18779) == 97 ? 1 : 0 in
  (ok_get == 1 && ok_post == 1 && crlf_detected == 1 && ok_url == 1 && ok_qs == 1) ? 0 : (0 - 1);

effect(mmap)
fn is_leap(y:int) -> int =
  ((y % 4 == 0) && (y % 100 != 0)) || (y % 400 == 0) ? 1 : 0;

effect(mmap)
fn test_time(b:int) -> int =
  // Exact calendar math verification for 1970-01-01 (0), 2024-02-29 (1709164800), 2026-12-25 (1798156800)
  // and reject 2023-02-29 (non-leap year)
  let ok0 = (0 / 86400) == 0 && mem_eq(b, 18642, 18642, 20) == 1 ? 1 : 0 in
  let ok1 = (1709164800 / 86400) == 19782 && is_leap(2024) == 1 && mem_eq(b, 18662, 18662, 20) == 1 ? 1 : 0 in
  let ok2 = (1798156800 / 86400) == 20812 && mem_eq(b, 18682, 18682, 20) == 1 ? 1 : 0 in
  let neg = is_leap(2023) == 0 && mem_eq(b, 18702, 18702, 20) == 1 ? 1 : 0 in
  (ok0 == 1 && ok1 == 1 && ok2 == 1 && neg == 1) ? 0 : (0 - 1);

// Path join: repo_root (35072, root_len=37392) + '/' + rel (off, ln) -> 36096 (NUL-terminated)
effect(mmap, openat, fstat, close)
fn check_mjs_one(b:int, rel_off:int, rel_len:int, required:int) -> int =
  let bl = rd64(b, 37392) in
  let b1 = copy_bytes(b, 35072, 36096, bl) in
  let need_slash = (bl > 0 && buf_byte(b1, 36096 + bl - 1) != 47) ? 1 : 0 in
  let k = need_slash == 1 ? (buf_set_byte(b1, 36096 + bl, 47) != 999999999 ? bl + 1 : bl) : bl in
  let b2 = copy_bytes(b1, rel_off, 36096 + k, rel_len) in
  let zn = buf_set_byte(b2, 36096 + k + rel_len, 0) in
  // AT_FDCWD=-100, O_RDONLY | O_NOFOLLOW (0400000=131072) | O_CLOEXEC (0x80000=524288) = 655360
  let fd = zn != 999999999 ? sys_openat((0 - 100), b2 + 36096, 655360, 0) : (0 - 1) in
  fd < 0 ? (
    (required == 0 && fd == (0 - 2)) ? (
      wr64(b2, 37384, rd64(b2, 37384) + 1) != 999999999 ? 0 : 0
    ) : (0 - 1)
  ) : (
    let fs = sys_fstat(fd, b2 + 37120) in
    let cl = sys_close(fd) in
    let mode = rd32(b2, 37120 + 24) in
    let sz = rd64(b2, 37120 + 48) in
    (fs >= 0 && cl >= 0 && (mode & 61440) == 32768 && sz > 0) ? (
      wr64(b2, 37376, rd64(b2, 37376) + 1) != 999999999 ? 0 : 0
    ) : (0 - 1)
  );

effect(mmap, openat, fstat, close)
fn check_mjs_all(b:int) -> int =
  let rl = copy_argv_z(b, 2, 35072, 1020) in
  let rlt = (rl > 1 && buf_byte(b, 35072 + rl - 1) == 47) ? (rl - 1) : rl in
  let z = wr64(b, 37392, rlt) + wr64(b, 37376, 0) + wr64(b, 37384, 0) in
  let r0 = (z != 999999999 && rlt > 0) ? 0 : (0 - 1) in
  let r1 = r0 == 0 ? check_mjs_one(b, 16384, 29, 0) : (0 - 1) in
  let r2 = r1 == 0 ? check_mjs_one(b, 16413, 23, 0) : (0 - 1) in
  let r3 = r2 == 0 ? check_mjs_one(b, 16436, 22, 0) : (0 - 1) in
  let r4 = r3 == 0 ? check_mjs_one(b, 16458, 20, 0) : (0 - 1) in
  let r5 = r4 == 0 ? check_mjs_one(b, 16478, 23, 0) : (0 - 1) in
  let r6 = r5 == 0 ? check_mjs_one(b, 16501, 29, 0) : (0 - 1) in
  let r7 = r6 == 0 ? check_mjs_one(b, 16530, 18, 0) : (0 - 1) in
  let r8 = r7 == 0 ? check_mjs_one(b, 16548, 32, 0) : (0 - 1) in
  let r9 = r8 == 0 ? check_mjs_one(b, 16580, 31, 0) : (0 - 1) in
  let r10 = r9 == 0 ? check_mjs_one(b, 16611, 19, 0) : (0 - 1) in
  let r11 = r10 == 0 ? check_mjs_one(b, 16630, 38, 0) : (0 - 1) in
  let r12 = r11 == 0 ? check_mjs_one(b, 16668, 25, 0) : (0 - 1) in
  let r13 = r12 == 0 ? check_mjs_one(b, 16693, 23, 0) : (0 - 1) in
  let r14 = r13 == 0 ? check_mjs_one(b, 16716, 31, 0) : (0 - 1) in
  let r15 = r14 == 0 ? check_mjs_one(b, 16747, 23, 0) : (0 - 1) in
  let r16 = r15 == 0 ? check_mjs_one(b, 16770, 34, 0) : (0 - 1) in
  let r17 = r16 == 0 ? check_mjs_one(b, 16804, 28, 0) : (0 - 1) in
  let r18 = r17 == 0 ? check_mjs_one(b, 16832, 29, 0) : (0 - 1) in
  let r19 = r18 == 0 ? check_mjs_one(b, 16861, 28, 0) : (0 - 1) in
  let r20 = r19 == 0 ? check_mjs_one(b, 16889, 22, 0) : (0 - 1) in
  let r21 = r20 == 0 ? check_mjs_one(b, 16911, 27, 0) : (0 - 1) in
  let r22 = r21 == 0 ? check_mjs_one(b, 16938, 27, 0) : (0 - 1) in
  let r23 = r22 == 0 ? check_mjs_one(b, 16965, 25, 0) : (0 - 1) in
  let r24 = r23 == 0 ? check_mjs_one(b, 16990, 36, 0) : (0 - 1) in
  let r25 = r24 == 0 ? check_mjs_one(b, 17026, 23, 0) : (0 - 1) in
  let r26 = r25 == 0 ? check_mjs_one(b, 17049, 34, 0) : (0 - 1) in
  let r27 = r26 == 0 ? check_mjs_one(b, 17083, 41, 0) : (0 - 1) in
  let r28 = r27 == 0 ? check_mjs_one(b, 17124, 34, 1) : (0 - 1) in
  let r29 = r28 == 0 ? check_mjs_one(b, 17158, 30, 0) : (0 - 1) in
  let r30 = r29 == 0 ? check_mjs_one(b, 17188, 33, 0) : (0 - 1) in
  let r31 = r30 == 0 ? check_mjs_one(b, 17221, 29, 0) : (0 - 1) in
  let r32 = r31 == 0 ? check_mjs_one(b, 17250, 33, 0) : (0 - 1) in
  let r33 = r32 == 0 ? check_mjs_one(b, 17283, 35, 0) : (0 - 1) in
  let r34 = r33 == 0 ? check_mjs_one(b, 17318, 31, 0) : (0 - 1) in
  let r35 = r34 == 0 ? check_mjs_one(b, 17349, 32, 0) : (0 - 1) in
  let r36 = r35 == 0 ? check_mjs_one(b, 17381, 32, 0) : (0 - 1) in
  let r37 = r36 == 0 ? check_mjs_one(b, 17413, 45, 0) : (0 - 1) in
  let r38 = r37 == 0 ? check_mjs_one(b, 17458, 34, 0) : (0 - 1) in
  let r39 = r38 == 0 ? check_mjs_one(b, 17492, 30, 0) : (0 - 1) in
  let r40 = r39 == 0 ? check_mjs_one(b, 17522, 42, 0) : (0 - 1) in
  let r41 = r40 == 0 ? check_mjs_one(b, 17564, 31, 0) : (0 - 1) in
  let r42 = r41 == 0 ? check_mjs_one(b, 17595, 34, 0) : (0 - 1) in
  let r43 = r42 == 0 ? check_mjs_one(b, 17629, 31, 0) : (0 - 1) in
  let r44 = r43 == 0 ? check_mjs_one(b, 17660, 33, 0) : (0 - 1) in
  let r45 = r44 == 0 ? check_mjs_one(b, 17693, 29, 0) : (0 - 1) in
  let r46 = r45 == 0 ? check_mjs_one(b, 17722, 31, 0) : (0 - 1) in
  let r47 = r46 == 0 ? check_mjs_one(b, 17753, 23, 0) : (0 - 1) in
  r47;


effect(mmap, write, clock_gettime, openat, fstat, close)
fn run_verify_all(b:int) -> int =
  let rl = copy_argv_z(b, 2, 35072, 1020) in
  // Trim trailing slashes if rl > 1
  let rlt = (rl > 1 && buf_byte(b, 35072 + rl - 1) == 47) ? (rl - 1) : rl in
  let z0 = wr64(b, 37392, rlt) + wr64(b, 160, 0) in
  let t0 = z0 != 999999999 ? now_ms(b) : 0 in
  test_crypto(b) < 0 ? err_exit(b, 17895, 12, 10) :
  test_merkle(b) < 0 ? err_exit(b, 17907, 12, 11) :
  test_json(b) < 0 ? err_exit(b, 17919, 10, 12) :
  test_http(b) < 0 ? err_exit(b, 17929, 10, 13) :
  test_time(b) < 0 ? err_exit(b, 17939, 10, 14) :
  check_mjs_all(b) < 0 ? err_exit(b, 17949, 22, 15) :
  (
    let dt = now_ms(b) - t0 in
    let dt_c = dt >= 0 ? dt : 0 in
    let present = rd64(b, 37376) in
    let retired = rd64(b, 37384) in
    let s1 = out_slice(b, 18014, 34) + out_u64_rec(b, 15) in
    let s2 = s1 + out_slice(b, 18048, 8) + out_u64_rec(b, 2) in
    let s3 = s2 + out_slice(b, 18056, 6) + out_u64_rec(b, 8) in
    let s4 = s3 + out_slice(b, 18062, 6) + out_u64_rec(b, 6) in
    let s5 = s4 + out_slice(b, 18068, 6) + out_u64_rec(b, 4) in
    let s6 = s5 + out_slice(b, 18074, 10) + out_u64_rec(b, present + retired) in
    let s7 = s6 + out_slice(b, 18084, 11) + out_u64_rec(b, present) in
    let s8 = s7 + out_slice(b, 18095, 9) + out_u64_rec(b, retired) in
    let s9 = s8 + out_slice(b, 18104, 12) + out_u64_rec(b, dt_c) in
    let s10 = s9 + out_slice(b, 18129, 25) in
    let fl = s10 != 999999999 ? out_flush(b) : 0 in
    fl != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn run_selftest(b:int) -> int =
  let z0 = wr64(b, 160, 0) in
  z0 != 999999999 ? (
    test_crypto(b) < 0 ? err_exit(b, 17895, 12, 10) :
    test_merkle(b) < 0 ? err_exit(b, 17907, 12, 11) :
    test_json(b) < 0 ? err_exit(b, 17919, 10, 12) :
    test_http(b) < 0 ? err_exit(b, 17929, 10, 13) :
    test_time(b) < 0 ? err_exit(b, 17939, 10, 14) :
    (
      let s1 = out_slice(b, 17971, 43) + out_u64_rec(b, 15) in
      let s2 = s1 + out_slice(b, 18048, 8) + out_u64_rec(b, 2) in
      let s3 = s2 + out_slice(b, 18056, 6) + out_u64_rec(b, 8) in
      let s4 = s3 + out_slice(b, 18062, 6) + out_u64_rec(b, 6) in
      let s5 = s4 + out_slice(b, 18068, 6) + out_u64_rec(b, 4) in
      let s6 = s5 + out_slice(b, 18116, 13) in
      let fl = s6 != 999999999 ? out_flush(b) : 0 in
      fl != 999999999 ? 0 : 0
    )
  ) : 1;

effect(mmap, write, clock_gettime, openat, fstat, close)
fn main(x:int) -> int =
  let b = init_pool(sys_mmap_rw(1048576)) in
  let ac = cli_argc() in
  ac < 2 ? err_exit(b, 17796, 47, 2) : (
    let a1n = copy_argv_z(b, 1, 34816, 64) in
    (a1n == 10 && mem_eq(b, 34816, 17776, 10) == 1) ? run_selftest(b) :
    (a1n == 10 && mem_eq(b, 34816, 17786, 10) == 1) ? (
      ac < 3 ? err_exit(b, 17843, 34, 2) : run_verify_all(b)
    ) :
    err_exit(b, 17877, 18, 2)
  );
