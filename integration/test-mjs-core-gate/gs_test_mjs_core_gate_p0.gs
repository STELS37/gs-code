// gs_test_mjs_core_gate shard p0 of 1 — split from gs_test_mjs_core_gate.gs
// Compile entry with: --dep gs_test_mjs_core_gate_p0.gs

// Pure-GS zero-libc replacement for integration/test-mjs-core-gate/gs_test_mjs_core_gate.c
fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));

fn rd64(b:int, off:int) -> int =
  iterate(rd64_step, 8, 0, b, off);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  acc + buf_set_byte(b, off + i, (v >> (i << 3)) & 255);

fn wr64(b:int, off:int, v:int) -> int =
  iterate(wr64_step, 8, 0, b, off, v);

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
  let z = wr64(b, 512 + i * 8, w & 4294967295) in b + (z & 0);

effect(mmap)
fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = rd64(b, 512 + (i - 15) * 8) in
  let w2 = rd64(b, 512 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (rd64(b, 512 + (i - 16) * 8) + s0 + rd64(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  let z = wr64(b, 512 + i * 8, w) in b + (z & 0);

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
  b + (z & 0);

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  let z = wr64(b, 256 + i * 8, (rd64(b, 256 + i * 8) + rd64(b, 320 + i * 8)) & 4294967295) in b + (z & 0);

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  let z = wr64(b, 320 + i * 8, rd64(b, 256 + i * 8)) in b + (z & 0);

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = wr64(b, 400, blk_off) in
  let b1 = iterate(sha_load_w, 16, b + (z0 & 0)) in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_zero_tail(b:int, i:int) -> int =
  let bp = rd64(b, 168) in
  let z = (bp + i < 64) ? buf_set_byte(b, 1024 + bp + i, 0) : 0 in
  b + (z & 0);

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
  b + (z & 0);

effect(mmap)
fn sha_emit_raw_step(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let p = rd64(b, 192) + i * 4 in
  let z =
    buf_set_byte(b, p, (w >> 24) & 255) +
    buf_set_byte(b, p + 1, (w >> 16) & 255) +
    buf_set_byte(b, p + 2, (w >> 8) & 255) +
    buf_set_byte(b, p + 3, w & 255) in
  b + (z & 0);

effect(mmap)
fn sha_emit_hex_step(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let p = 1664 + i * 8 in
  let z =
    buf_set_byte(b, p, hex_ch((w >> 28) & 15)) + buf_set_byte(b, p + 1, hex_ch((w >> 24) & 15)) +
    buf_set_byte(b, p + 2, hex_ch((w >> 20) & 15)) + buf_set_byte(b, p + 3, hex_ch((w >> 16) & 15)) +
    buf_set_byte(b, p + 4, hex_ch((w >> 12) & 15)) + buf_set_byte(b, p + 5, hex_ch((w >> 8) & 15)) +
    buf_set_byte(b, p + 6, hex_ch((w >> 4) & 15)) + buf_set_byte(b, p + 7, hex_ch(w & 15)) in
  b + (z & 0);

effect(mmap)
fn sha256_to(b:int, src:int, slen:int, dst:int) -> int =
  let z0 = wr64(b, 256, 1779033703) + wr64(b, 264, 3144134277) +
           wr64(b, 272, 1013904242) + wr64(b, 280, 2773480762) +
           wr64(b, 288, 1359893119) + wr64(b, 296, 2600822924) +
           wr64(b, 304, 528734635) + wr64(b, 312, 1541459225) +
           wr64(b, 176, src) + wr64(b, 184, slen) + wr64(b, 192, dst) in
  let b0 = b + (z0 & 0) in
  let nblk = slen / 64 in
  let rem = slen - nblk * 64 in
  let b1 = iterate(sha_full_blk_step, nblk, b0) in
  let b2 = iterate(sha_tail_copy, rem, b1) in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) + wr64(b2, 168, rem + 1) in
  let b3 = iterate(sha_zero_tail, 64, b2 + (z1 & 0)) in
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
  b + (z & 0);

effect(mmap)
fn mem_eq(b:int, a:int, c:int, ln:int) -> int =
  let z = wr64(b, 16, a) + wr64(b, 24, c) + wr64(b, 32, 1) in
  let b1 = iterate(mem_eq_step, ln, b + (z & 0)) in
  rd64(b1, 32);

effect(mmap)
fn copy_b_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 72) + i, buf_byte(b, rd64(b, 64) + i)) in b + (z & 0);

effect(mmap)
fn copy_bytes(b:int, src:int, dst:int, ln:int) -> int =
  let z = wr64(b, 64, src) + wr64(b, 72, dst) in
  iterate(copy_b_step, ln, b + (z & 0));

effect(mmap)
fn hash_pair(b:int, pa:int, pb:int, dst:int) -> int =
  let b1 = copy_bytes(b, pa, 34500, 32) in
  let b2 = copy_bytes(b1, pb, 34532, 32) in
  sha256_to(b2, 34500, 64, dst);

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  rd64(b, 96) != 0 ? b : (
    let idx = rd64(b, 80) in
    let c = cli_argv_byte(idx, i) in
    let dst = rd64(b, 88) in
    let z = c == 0 ? wr64(b, 96, 1) : (buf_set_byte(b, dst + i, c) + wr64(b, 104, i + 1)) in
    b + (z & 0)
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, cap:int) -> int =
  let z = wr64(b, 80, idx) + wr64(b, 88, dst) + wr64(b, 96, 0) + wr64(b, 104, 0) in
  let b1 = iterate(copy_arg_step, cap, b + (z & 0)) in
  let ln = rd64(b1, 104) in
  let zn = buf_set_byte(b1, dst + ln, 0) in
  ln + (zn & 0);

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
  b + (z & 0);

effect(mmap)
fn u64_emit_step(b:int, i:int) -> int =
  let n = rd64(b, 136) in
  let z = out_byte(b, buf_byte(b, 3800 + (n - 1 - i))) in
  b + (z & 0);

effect(mmap)
fn out_u64_rec(b:int, v:int) -> int =
  let z = wr64(b, 128, v) + wr64(b, 136, 0) in
  let b1 = iterate(u64_dig_step, 20, b + (z & 0)) in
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
  code;

effect(mmap, clock_gettime)
fn now_ms(b:int) -> int =
  let z = wr64(b, 3584, 0) + wr64(b, 3592, 0) in
  let r = z != 999999999 ? sys_clock_gettime(1, b + 3584) : 0 in
  r != 999999999 ? (rd64(b, 3584) * 1000 + rd64(b, 3592) / 1000000) : 0;


effect(mmap)
fn pool_c0(b:int) -> int =
  let z = buf_set_byte(b, 16384, 116) + buf_set_byte(b, 16385, 101) + buf_set_byte(b, 16386, 115) + buf_set_byte(b, 16387, 116) + buf_set_byte(b, 16388, 47) + buf_set_byte(b, 16389, 97) + buf_set_byte(b, 16390, 103) + buf_set_byte(b, 16391, 101) + buf_set_byte(b, 16392, 110) + buf_set_byte(b, 16393, 116) + buf_set_byte(b, 16394, 45) + buf_set_byte(b, 16395, 101) + buf_set_byte(b, 16396, 99) + buf_set_byte(b, 16397, 111) + buf_set_byte(b, 16398, 115) + buf_set_byte(b, 16399, 121) in b + (z & 0);

effect(mmap)
fn pool_c1(b:int) -> int =
  let z = buf_set_byte(b, 16400, 115) + buf_set_byte(b, 16401, 116) + buf_set_byte(b, 16402, 101) + buf_set_byte(b, 16403, 109) + buf_set_byte(b, 16404, 46) + buf_set_byte(b, 16405, 116) + buf_set_byte(b, 16406, 101) + buf_set_byte(b, 16407, 115) + buf_set_byte(b, 16408, 116) + buf_set_byte(b, 16409, 46) + buf_set_byte(b, 16410, 109) + buf_set_byte(b, 16411, 106) + buf_set_byte(b, 16412, 115) + buf_set_byte(b, 16413, 116) + buf_set_byte(b, 16414, 101) + buf_set_byte(b, 16415, 115) in b + (z & 0);

effect(mmap)
fn pool_c2(b:int) -> int =
  let z = buf_set_byte(b, 16416, 116) + buf_set_byte(b, 16417, 47) + buf_set_byte(b, 16418, 97) + buf_set_byte(b, 16419, 103) + buf_set_byte(b, 16420, 101) + buf_set_byte(b, 16421, 110) + buf_set_byte(b, 16422, 116) + buf_set_byte(b, 16423, 45) + buf_set_byte(b, 16424, 109) + buf_set_byte(b, 16425, 99) + buf_set_byte(b, 16426, 112) + buf_set_byte(b, 16427, 46) + buf_set_byte(b, 16428, 116) + buf_set_byte(b, 16429, 101) + buf_set_byte(b, 16430, 115) + buf_set_byte(b, 16431, 116) in b + (z & 0);

effect(mmap)
fn pool_c3(b:int) -> int =
  let z = buf_set_byte(b, 16432, 46) + buf_set_byte(b, 16433, 109) + buf_set_byte(b, 16434, 106) + buf_set_byte(b, 16435, 115) + buf_set_byte(b, 16436, 116) + buf_set_byte(b, 16437, 101) + buf_set_byte(b, 16438, 115) + buf_set_byte(b, 16439, 116) + buf_set_byte(b, 16440, 47) + buf_set_byte(b, 16441, 98) + buf_set_byte(b, 16442, 101) + buf_set_byte(b, 16443, 104) + buf_set_byte(b, 16444, 97) + buf_set_byte(b, 16445, 118) + buf_set_byte(b, 16446, 105) + buf_set_byte(b, 16447, 111) in b + (z & 0);

effect(mmap)
fn pool_c4(b:int) -> int =
  let z = buf_set_byte(b, 16448, 114) + buf_set_byte(b, 16449, 46) + buf_set_byte(b, 16450, 116) + buf_set_byte(b, 16451, 101) + buf_set_byte(b, 16452, 115) + buf_set_byte(b, 16453, 116) + buf_set_byte(b, 16454, 46) + buf_set_byte(b, 16455, 109) + buf_set_byte(b, 16456, 106) + buf_set_byte(b, 16457, 115) + buf_set_byte(b, 16458, 116) + buf_set_byte(b, 16459, 101) + buf_set_byte(b, 16460, 115) + buf_set_byte(b, 16461, 116) + buf_set_byte(b, 16462, 47) + buf_set_byte(b, 16463, 99) in b + (z & 0);

effect(mmap)
fn pool_c5(b:int) -> int =
  let z = buf_set_byte(b, 16464, 104) + buf_set_byte(b, 16465, 97) + buf_set_byte(b, 16466, 110) + buf_set_byte(b, 16467, 103) + buf_set_byte(b, 16468, 101) + buf_set_byte(b, 16469, 46) + buf_set_byte(b, 16470, 116) + buf_set_byte(b, 16471, 101) + buf_set_byte(b, 16472, 115) + buf_set_byte(b, 16473, 116) + buf_set_byte(b, 16474, 46) + buf_set_byte(b, 16475, 109) + buf_set_byte(b, 16476, 106) + buf_set_byte(b, 16477, 115) + buf_set_byte(b, 16478, 116) + buf_set_byte(b, 16479, 101) in b + (z & 0);

effect(mmap)
fn pool_c6(b:int) -> int =
  let z = buf_set_byte(b, 16480, 115) + buf_set_byte(b, 16481, 116) + buf_set_byte(b, 16482, 47) + buf_set_byte(b, 16483, 99) + buf_set_byte(b, 16484, 111) + buf_set_byte(b, 16485, 110) + buf_set_byte(b, 16486, 116) + buf_set_byte(b, 16487, 114) + buf_set_byte(b, 16488, 97) + buf_set_byte(b, 16489, 99) + buf_set_byte(b, 16490, 116) + buf_set_byte(b, 16491, 115) + buf_set_byte(b, 16492, 46) + buf_set_byte(b, 16493, 116) + buf_set_byte(b, 16494, 101) + buf_set_byte(b, 16495, 115) in b + (z & 0);

effect(mmap)
fn pool_c7(b:int) -> int =
  let z = buf_set_byte(b, 16496, 116) + buf_set_byte(b, 16497, 46) + buf_set_byte(b, 16498, 109) + buf_set_byte(b, 16499, 106) + buf_set_byte(b, 16500, 115) + buf_set_byte(b, 16501, 116) + buf_set_byte(b, 16502, 101) + buf_set_byte(b, 16503, 115) + buf_set_byte(b, 16504, 116) + buf_set_byte(b, 16505, 47) + buf_set_byte(b, 16506, 100) + buf_set_byte(b, 16507, 117) + buf_set_byte(b, 16508, 114) + buf_set_byte(b, 16509, 97) + buf_set_byte(b, 16510, 98) + buf_set_byte(b, 16511, 108) in b + (z & 0);

effect(mmap)
fn pool_c8(b:int) -> int =
  let z = buf_set_byte(b, 16512, 101) + buf_set_byte(b, 16513, 45) + buf_set_byte(b, 16514, 99) + buf_set_byte(b, 16515, 97) + buf_set_byte(b, 16516, 112) + buf_set_byte(b, 16517, 116) + buf_set_byte(b, 16518, 117) + buf_set_byte(b, 16519, 114) + buf_set_byte(b, 16520, 101) + buf_set_byte(b, 16521, 46) + buf_set_byte(b, 16522, 116) + buf_set_byte(b, 16523, 101) + buf_set_byte(b, 16524, 115) + buf_set_byte(b, 16525, 116) + buf_set_byte(b, 16526, 46) + buf_set_byte(b, 16527, 109) in b + (z & 0);

effect(mmap)
fn pool_c9(b:int) -> int =
  let z = buf_set_byte(b, 16528, 106) + buf_set_byte(b, 16529, 115) + buf_set_byte(b, 16530, 116) + buf_set_byte(b, 16531, 101) + buf_set_byte(b, 16532, 115) + buf_set_byte(b, 16533, 116) + buf_set_byte(b, 16534, 47) + buf_set_byte(b, 16535, 102) + buf_set_byte(b, 16536, 108) + buf_set_byte(b, 16537, 111) + buf_set_byte(b, 16538, 119) + buf_set_byte(b, 16539, 46) + buf_set_byte(b, 16540, 116) + buf_set_byte(b, 16541, 101) + buf_set_byte(b, 16542, 115) + buf_set_byte(b, 16543, 116) in b + (z & 0);

effect(mmap)
fn pool_c10(b:int) -> int =
  let z = buf_set_byte(b, 16544, 46) + buf_set_byte(b, 16545, 109) + buf_set_byte(b, 16546, 106) + buf_set_byte(b, 16547, 115) + buf_set_byte(b, 16548, 116) + buf_set_byte(b, 16549, 101) + buf_set_byte(b, 16550, 115) + buf_set_byte(b, 16551, 116) + buf_set_byte(b, 16552, 47) + buf_set_byte(b, 16553, 102) + buf_set_byte(b, 16554, 114) + buf_set_byte(b, 16555, 97) + buf_set_byte(b, 16556, 103) + buf_set_byte(b, 16557, 109) + buf_set_byte(b, 16558, 101) + buf_set_byte(b, 16559, 110) in b + (z & 0);

effect(mmap)
fn pool_c11(b:int) -> int =
  let z = buf_set_byte(b, 16560, 116) + buf_set_byte(b, 16561, 45) + buf_set_byte(b, 16562, 100) + buf_set_byte(b, 16563, 105) + buf_set_byte(b, 16564, 114) + buf_set_byte(b, 16565, 101) + buf_set_byte(b, 16566, 99) + buf_set_byte(b, 16567, 116) + buf_set_byte(b, 16568, 111) + buf_set_byte(b, 16569, 114) + buf_set_byte(b, 16570, 121) + buf_set_byte(b, 16571, 46) + buf_set_byte(b, 16572, 116) + buf_set_byte(b, 16573, 101) + buf_set_byte(b, 16574, 115) + buf_set_byte(b, 16575, 116) in b + (z & 0);

effect(mmap)
fn pool_c12(b:int) -> int =
  let z = buf_set_byte(b, 16576, 46) + buf_set_byte(b, 16577, 109) + buf_set_byte(b, 16578, 106) + buf_set_byte(b, 16579, 115) + buf_set_byte(b, 16580, 116) + buf_set_byte(b, 16581, 101) + buf_set_byte(b, 16582, 115) + buf_set_byte(b, 16583, 116) + buf_set_byte(b, 16584, 47) + buf_set_byte(b, 16585, 102) + buf_set_byte(b, 16586, 114) + buf_set_byte(b, 16587, 97) + buf_set_byte(b, 16588, 103) + buf_set_byte(b, 16589, 109) + buf_set_byte(b, 16590, 101) + buf_set_byte(b, 16591, 110) in b + (z & 0);

effect(mmap)
fn pool_c13(b:int) -> int =
  let z = buf_set_byte(b, 16592, 116) + buf_set_byte(b, 16593, 45) + buf_set_byte(b, 16594, 115) + buf_set_byte(b, 16595, 110) + buf_set_byte(b, 16596, 97) + buf_set_byte(b, 16597, 112) + buf_set_byte(b, 16598, 115) + buf_set_byte(b, 16599, 104) + buf_set_byte(b, 16600, 111) + buf_set_byte(b, 16601, 116) + buf_set_byte(b, 16602, 46) + buf_set_byte(b, 16603, 116) + buf_set_byte(b, 16604, 101) + buf_set_byte(b, 16605, 115) + buf_set_byte(b, 16606, 116) + buf_set_byte(b, 16607, 46) in b + (z & 0);

effect(mmap)
fn pool_c14(b:int) -> int =
  let z = buf_set_byte(b, 16608, 109) + buf_set_byte(b, 16609, 106) + buf_set_byte(b, 16610, 115) + buf_set_byte(b, 16611, 116) + buf_set_byte(b, 16612, 101) + buf_set_byte(b, 16613, 115) + buf_set_byte(b, 16614, 116) + buf_set_byte(b, 16615, 47) + buf_set_byte(b, 16616, 103) + buf_set_byte(b, 16617, 114) + buf_set_byte(b, 16618, 97) + buf_set_byte(b, 16619, 112) + buf_set_byte(b, 16620, 104) + buf_set_byte(b, 16621, 46) + buf_set_byte(b, 16622, 116) + buf_set_byte(b, 16623, 101) in b + (z & 0);

effect(mmap)
fn pool_c15(b:int) -> int =
  let z = buf_set_byte(b, 16624, 115) + buf_set_byte(b, 16625, 116) + buf_set_byte(b, 16626, 46) + buf_set_byte(b, 16627, 109) + buf_set_byte(b, 16628, 106) + buf_set_byte(b, 16629, 115) + buf_set_byte(b, 16630, 116) + buf_set_byte(b, 16631, 101) + buf_set_byte(b, 16632, 115) + buf_set_byte(b, 16633, 116) + buf_set_byte(b, 16634, 47) + buf_set_byte(b, 16635, 103) + buf_set_byte(b, 16636, 115) + buf_set_byte(b, 16637, 45) + buf_set_byte(b, 16638, 109) + buf_set_byte(b, 16639, 117) in b + (z & 0);

effect(mmap)
fn pool_c16(b:int) -> int =
  let z = buf_set_byte(b, 16640, 108) + buf_set_byte(b, 16641, 116) + buf_set_byte(b, 16642, 105) + buf_set_byte(b, 16643, 114) + buf_set_byte(b, 16644, 101) + buf_set_byte(b, 16645, 103) + buf_set_byte(b, 16646, 105) + buf_set_byte(b, 16647, 111) + buf_set_byte(b, 16648, 110) + buf_set_byte(b, 16649, 45) + buf_set_byte(b, 16650, 101) + buf_set_byte(b, 16651, 50) + buf_set_byte(b, 16652, 101) + buf_set_byte(b, 16653, 45) + buf_set_byte(b, 16654, 98) + buf_set_byte(b, 16655, 101) in b + (z & 0);

effect(mmap)
fn pool_c17(b:int) -> int =
  let z = buf_set_byte(b, 16656, 110) + buf_set_byte(b, 16657, 99) + buf_set_byte(b, 16658, 104) + buf_set_byte(b, 16659, 46) + buf_set_byte(b, 16660, 116) + buf_set_byte(b, 16661, 101) + buf_set_byte(b, 16662, 115) + buf_set_byte(b, 16663, 116) + buf_set_byte(b, 16664, 46) + buf_set_byte(b, 16665, 109) + buf_set_byte(b, 16666, 106) + buf_set_byte(b, 16667, 115) + buf_set_byte(b, 16668, 116) + buf_set_byte(b, 16669, 101) + buf_set_byte(b, 16670, 115) + buf_set_byte(b, 16671, 116) in b + (z & 0);

effect(mmap)
fn pool_c18(b:int) -> int =
  let z = buf_set_byte(b, 16672, 47) + buf_set_byte(b, 16673, 105) + buf_set_byte(b, 16674, 110) + buf_set_byte(b, 16675, 99) + buf_set_byte(b, 16676, 114) + buf_set_byte(b, 16677, 101) + buf_set_byte(b, 16678, 109) + buf_set_byte(b, 16679, 101) + buf_set_byte(b, 16680, 110) + buf_set_byte(b, 16681, 116) + buf_set_byte(b, 16682, 97) + buf_set_byte(b, 16683, 108) + buf_set_byte(b, 16684, 46) + buf_set_byte(b, 16685, 116) + buf_set_byte(b, 16686, 101) + buf_set_byte(b, 16687, 115) in b + (z & 0);

effect(mmap)
fn pool_c19(b:int) -> int =
  let z = buf_set_byte(b, 16688, 116) + buf_set_byte(b, 16689, 46) + buf_set_byte(b, 16690, 109) + buf_set_byte(b, 16691, 106) + buf_set_byte(b, 16692, 115) + buf_set_byte(b, 16693, 116) + buf_set_byte(b, 16694, 101) + buf_set_byte(b, 16695, 115) + buf_set_byte(b, 16696, 116) + buf_set_byte(b, 16697, 47) + buf_set_byte(b, 16698, 109) + buf_set_byte(b, 16699, 105) + buf_set_byte(b, 16700, 103) + buf_set_byte(b, 16701, 114) + buf_set_byte(b, 16702, 97) + buf_set_byte(b, 16703, 116) in b + (z & 0);

effect(mmap)
fn pool_c20(b:int) -> int =
  let z = buf_set_byte(b, 16704, 105) + buf_set_byte(b, 16705, 111) + buf_set_byte(b, 16706, 110) + buf_set_byte(b, 16707, 46) + buf_set_byte(b, 16708, 116) + buf_set_byte(b, 16709, 101) + buf_set_byte(b, 16710, 115) + buf_set_byte(b, 16711, 116) + buf_set_byte(b, 16712, 46) + buf_set_byte(b, 16713, 109) + buf_set_byte(b, 16714, 106) + buf_set_byte(b, 16715, 115) + buf_set_byte(b, 16716, 116) + buf_set_byte(b, 16717, 101) + buf_set_byte(b, 16718, 115) + buf_set_byte(b, 16719, 116) in b + (z & 0);

effect(mmap)
fn pool_c21(b:int) -> int =
  let z = buf_set_byte(b, 16720, 47) + buf_set_byte(b, 16721, 111) + buf_set_byte(b, 16722, 98) + buf_set_byte(b, 16723, 115) + buf_set_byte(b, 16724, 101) + buf_set_byte(b, 16725, 114) + buf_set_byte(b, 16726, 118) + buf_set_byte(b, 16727, 97) + buf_set_byte(b, 16728, 116) + buf_set_byte(b, 16729, 105) + buf_set_byte(b, 16730, 111) + buf_set_byte(b, 16731, 110) + buf_set_byte(b, 16732, 45) + buf_set_byte(b, 16733, 101) + buf_set_byte(b, 16734, 112) + buf_set_byte(b, 16735, 111) in b + (z & 0);

effect(mmap)
fn pool_c22(b:int) -> int =
  let z = buf_set_byte(b, 16736, 99) + buf_set_byte(b, 16737, 104) + buf_set_byte(b, 16738, 46) + buf_set_byte(b, 16739, 116) + buf_set_byte(b, 16740, 101) + buf_set_byte(b, 16741, 115) + buf_set_byte(b, 16742, 116) + buf_set_byte(b, 16743, 46) + buf_set_byte(b, 16744, 109) + buf_set_byte(b, 16745, 106) + buf_set_byte(b, 16746, 115) + buf_set_byte(b, 16747, 116) + buf_set_byte(b, 16748, 101) + buf_set_byte(b, 16749, 115) + buf_set_byte(b, 16750, 116) + buf_set_byte(b, 16751, 47) in b + (z & 0);

effect(mmap)
fn pool_c23(b:int) -> int =
  let z = buf_set_byte(b, 16752, 112) + buf_set_byte(b, 16753, 114) + buf_set_byte(b, 16754, 111) + buf_set_byte(b, 16755, 118) + buf_set_byte(b, 16756, 105) + buf_set_byte(b, 16757, 100) + buf_set_byte(b, 16758, 101) + buf_set_byte(b, 16759, 114) + buf_set_byte(b, 16760, 115) + buf_set_byte(b, 16761, 46) + buf_set_byte(b, 16762, 116) + buf_set_byte(b, 16763, 101) + buf_set_byte(b, 16764, 115) + buf_set_byte(b, 16765, 116) + buf_set_byte(b, 16766, 46) + buf_set_byte(b, 16767, 109) in b + (z & 0);

effect(mmap)
fn pool_c24(b:int) -> int =
  let z = buf_set_byte(b, 16768, 106) + buf_set_byte(b, 16769, 115) + buf_set_byte(b, 16770, 116) + buf_set_byte(b, 16771, 101) + buf_set_byte(b, 16772, 115) + buf_set_byte(b, 16773, 116) + buf_set_byte(b, 16774, 47) + buf_set_byte(b, 16775, 115) + buf_set_byte(b, 16776, 101) + buf_set_byte(b, 16777, 108) + buf_set_byte(b, 16778, 102) + buf_set_byte(b, 16779, 104) + buf_set_byte(b, 16780, 111) + buf_set_byte(b, 16781, 115) + buf_set_byte(b, 16782, 116) + buf_set_byte(b, 16783, 45) in b + (z & 0);

effect(mmap)
fn pool_c25(b:int) -> int =
  let z = buf_set_byte(b, 16784, 100) + buf_set_byte(b, 16785, 101) + buf_set_byte(b, 16786, 115) + buf_set_byte(b, 16787, 99) + buf_set_byte(b, 16788, 114) + buf_set_byte(b, 16789, 105) + buf_set_byte(b, 16790, 112) + buf_set_byte(b, 16791, 116) + buf_set_byte(b, 16792, 105) + buf_set_byte(b, 16793, 111) + buf_set_byte(b, 16794, 110) + buf_set_byte(b, 16795, 46) + buf_set_byte(b, 16796, 116) + buf_set_byte(b, 16797, 101) + buf_set_byte(b, 16798, 115) + buf_set_byte(b, 16799, 116) in b + (z & 0);

effect(mmap)
fn pool_c26(b:int) -> int =
  let z = buf_set_byte(b, 16800, 46) + buf_set_byte(b, 16801, 109) + buf_set_byte(b, 16802, 106) + buf_set_byte(b, 16803, 115) + buf_set_byte(b, 16804, 116) + buf_set_byte(b, 16805, 101) + buf_set_byte(b, 16806, 115) + buf_set_byte(b, 16807, 116) + buf_set_byte(b, 16808, 47) + buf_set_byte(b, 16809, 115) + buf_set_byte(b, 16810, 104) + buf_set_byte(b, 16811, 97) + buf_set_byte(b, 16812, 114) + buf_set_byte(b, 16813, 101) + buf_set_byte(b, 16814, 100) + buf_set_byte(b, 16815, 45) in b + (z & 0);

effect(mmap)
fn pool_c27(b:int) -> int =
  let z = buf_set_byte(b, 16816, 99) + buf_set_byte(b, 16817, 97) + buf_set_byte(b, 16818, 112) + buf_set_byte(b, 16819, 116) + buf_set_byte(b, 16820, 117) + buf_set_byte(b, 16821, 114) + buf_set_byte(b, 16822, 101) + buf_set_byte(b, 16823, 46) + buf_set_byte(b, 16824, 116) + buf_set_byte(b, 16825, 101) + buf_set_byte(b, 16826, 115) + buf_set_byte(b, 16827, 116) + buf_set_byte(b, 16828, 46) + buf_set_byte(b, 16829, 109) + buf_set_byte(b, 16830, 106) + buf_set_byte(b, 16831, 115) in b + (z & 0);

effect(mmap)
fn pool_c28(b:int) -> int =
  let z = buf_set_byte(b, 16832, 116) + buf_set_byte(b, 16833, 101) + buf_set_byte(b, 16834, 115) + buf_set_byte(b, 16835, 116) + buf_set_byte(b, 16836, 47) + buf_set_byte(b, 16837, 115) + buf_set_byte(b, 16838, 110) + buf_set_byte(b, 16839, 97) + buf_set_byte(b, 16840, 112) + buf_set_byte(b, 16841, 115) + buf_set_byte(b, 16842, 104) + buf_set_byte(b, 16843, 111) + buf_set_byte(b, 16844, 116) + buf_set_byte(b, 16845, 45) + buf_set_byte(b, 16846, 109) + buf_set_byte(b, 16847, 101) in b + (z & 0);

effect(mmap)
fn pool_c29(b:int) -> int =
  let z = buf_set_byte(b, 16848, 114) + buf_set_byte(b, 16849, 107) + buf_set_byte(b, 16850, 108) + buf_set_byte(b, 16851, 101) + buf_set_byte(b, 16852, 46) + buf_set_byte(b, 16853, 116) + buf_set_byte(b, 16854, 101) + buf_set_byte(b, 16855, 115) + buf_set_byte(b, 16856, 116) + buf_set_byte(b, 16857, 46) + buf_set_byte(b, 16858, 109) + buf_set_byte(b, 16859, 106) + buf_set_byte(b, 16860, 115) + buf_set_byte(b, 16861, 116) + buf_set_byte(b, 16862, 101) + buf_set_byte(b, 16863, 115) in b + (z & 0);

effect(mmap)
fn pool_c30(b:int) -> int =
  let z = buf_set_byte(b, 16864, 116) + buf_set_byte(b, 16865, 47) + buf_set_byte(b, 16866, 115) + buf_set_byte(b, 16867, 110) + buf_set_byte(b, 16868, 97) + buf_set_byte(b, 16869, 112) + buf_set_byte(b, 16870, 115) + buf_set_byte(b, 16871, 104) + buf_set_byte(b, 16872, 111) + buf_set_byte(b, 16873, 116) + buf_set_byte(b, 16874, 45) + buf_set_byte(b, 16875, 115) + buf_set_byte(b, 16876, 116) + buf_set_byte(b, 16877, 111) + buf_set_byte(b, 16878, 114) + buf_set_byte(b, 16879, 101) in b + (z & 0);

effect(mmap)
fn pool_c31(b:int) -> int =
  let z = buf_set_byte(b, 16880, 46) + buf_set_byte(b, 16881, 116) + buf_set_byte(b, 16882, 101) + buf_set_byte(b, 16883, 115) + buf_set_byte(b, 16884, 116) + buf_set_byte(b, 16885, 46) + buf_set_byte(b, 16886, 109) + buf_set_byte(b, 16887, 106) + buf_set_byte(b, 16888, 115) + buf_set_byte(b, 16889, 116) + buf_set_byte(b, 16890, 101) + buf_set_byte(b, 16891, 115) + buf_set_byte(b, 16892, 116) + buf_set_byte(b, 16893, 47) + buf_set_byte(b, 16894, 115) + buf_set_byte(b, 16895, 110) in b + (z & 0);

effect(mmap)
fn pool_c32(b:int) -> int =
  let z = buf_set_byte(b, 16896, 97) + buf_set_byte(b, 16897, 112) + buf_set_byte(b, 16898, 115) + buf_set_byte(b, 16899, 104) + buf_set_byte(b, 16900, 111) + buf_set_byte(b, 16901, 116) + buf_set_byte(b, 16902, 46) + buf_set_byte(b, 16903, 116) + buf_set_byte(b, 16904, 101) + buf_set_byte(b, 16905, 115) + buf_set_byte(b, 16906, 116) + buf_set_byte(b, 16907, 46) + buf_set_byte(b, 16908, 109) + buf_set_byte(b, 16909, 106) + buf_set_byte(b, 16910, 115) + buf_set_byte(b, 16911, 116) in b + (z & 0);

effect(mmap)
fn pool_c33(b:int) -> int =
  let z = buf_set_byte(b, 16912, 101) + buf_set_byte(b, 16913, 115) + buf_set_byte(b, 16914, 116) + buf_set_byte(b, 16915, 47) + buf_set_byte(b, 16916, 116) + buf_set_byte(b, 16917, 101) + buf_set_byte(b, 16918, 115) + buf_set_byte(b, 16919, 116) + buf_set_byte(b, 16920, 45) + buf_set_byte(b, 16921, 99) + buf_set_byte(b, 16922, 111) + buf_set_byte(b, 16923, 118) + buf_set_byte(b, 16924, 101) + buf_set_byte(b, 16925, 114) + buf_set_byte(b, 16926, 97) + buf_set_byte(b, 16927, 103) in b + (z & 0);

effect(mmap)
fn pool_c34(b:int) -> int =
  let z = buf_set_byte(b, 16928, 101) + buf_set_byte(b, 16929, 46) + buf_set_byte(b, 16930, 116) + buf_set_byte(b, 16931, 101) + buf_set_byte(b, 16932, 115) + buf_set_byte(b, 16933, 116) + buf_set_byte(b, 16934, 46) + buf_set_byte(b, 16935, 109) + buf_set_byte(b, 16936, 106) + buf_set_byte(b, 16937, 115) + buf_set_byte(b, 16938, 116) + buf_set_byte(b, 16939, 101) + buf_set_byte(b, 16940, 115) + buf_set_byte(b, 16941, 116) + buf_set_byte(b, 16942, 47) + buf_set_byte(b, 16943, 116) in b + (z & 0);

effect(mmap)
fn pool_c35(b:int) -> int =
  let z = buf_set_byte(b, 16944, 101) + buf_set_byte(b, 16945, 115) + buf_set_byte(b, 16946, 116) + buf_set_byte(b, 16947, 45) + buf_set_byte(b, 16948, 112) + buf_set_byte(b, 16949, 114) + buf_set_byte(b, 16950, 105) + buf_set_byte(b, 16951, 111) + buf_set_byte(b, 16952, 114) + buf_set_byte(b, 16953, 105) + buf_set_byte(b, 16954, 116) + buf_set_byte(b, 16955, 121) + buf_set_byte(b, 16956, 46) + buf_set_byte(b, 16957, 116) + buf_set_byte(b, 16958, 101) + buf_set_byte(b, 16959, 115) in b + (z & 0);

effect(mmap)
fn pool_c36(b:int) -> int =
  let z = buf_set_byte(b, 16960, 116) + buf_set_byte(b, 16961, 46) + buf_set_byte(b, 16962, 109) + buf_set_byte(b, 16963, 106) + buf_set_byte(b, 16964, 115) + buf_set_byte(b, 16965, 116) + buf_set_byte(b, 16966, 101) + buf_set_byte(b, 16967, 115) + buf_set_byte(b, 16968, 116) + buf_set_byte(b, 16969, 47) + buf_set_byte(b, 16970, 116) + buf_set_byte(b, 16971, 101) + buf_set_byte(b, 16972, 115) + buf_set_byte(b, 16973, 116) + buf_set_byte(b, 16974, 45) + buf_set_byte(b, 16975, 114) in b + (z & 0);

effect(mmap)
fn pool_c37(b:int) -> int =
  let z = buf_set_byte(b, 16976, 117) + buf_set_byte(b, 16977, 110) + buf_set_byte(b, 16978, 110) + buf_set_byte(b, 16979, 101) + buf_set_byte(b, 16980, 114) + buf_set_byte(b, 16981, 46) + buf_set_byte(b, 16982, 116) + buf_set_byte(b, 16983, 101) + buf_set_byte(b, 16984, 115) + buf_set_byte(b, 16985, 116) + buf_set_byte(b, 16986, 46) + buf_set_byte(b, 16987, 109) + buf_set_byte(b, 16988, 106) + buf_set_byte(b, 16989, 115) + buf_set_byte(b, 16990, 116) + buf_set_byte(b, 16991, 101) in b + (z & 0);

effect(mmap)
fn pool_c38(b:int) -> int =
  let z = buf_set_byte(b, 16992, 115) + buf_set_byte(b, 16993, 116) + buf_set_byte(b, 16994, 47) + buf_set_byte(b, 16995, 116) + buf_set_byte(b, 16996, 121) + buf_set_byte(b, 16997, 112) + buf_set_byte(b, 16998, 101) + buf_set_byte(b, 16999, 115) + buf_set_byte(b, 17000, 99) + buf_set_byte(b, 17001, 114) + buf_set_byte(b, 17002, 105) + buf_set_byte(b, 17003, 112) + buf_set_byte(b, 17004, 116) + buf_set_byte(b, 17005, 45) + buf_set_byte(b, 17006, 100) + buf_set_byte(b, 17007, 105) in b + (z & 0);

effect(mmap)
fn pool_c39(b:int) -> int =
  let z = buf_set_byte(b, 17008, 97) + buf_set_byte(b, 17009, 103) + buf_set_byte(b, 17010, 110) + buf_set_byte(b, 17011, 111) + buf_set_byte(b, 17012, 115) + buf_set_byte(b, 17013, 116) + buf_set_byte(b, 17014, 105) + buf_set_byte(b, 17015, 99) + buf_set_byte(b, 17016, 115) + buf_set_byte(b, 17017, 46) + buf_set_byte(b, 17018, 116) + buf_set_byte(b, 17019, 101) + buf_set_byte(b, 17020, 115) + buf_set_byte(b, 17021, 116) + buf_set_byte(b, 17022, 46) + buf_set_byte(b, 17023, 109) in b + (z & 0);

effect(mmap)
fn pool_c40(b:int) -> int =
  let z = buf_set_byte(b, 17024, 106) + buf_set_byte(b, 17025, 115) + buf_set_byte(b, 17026, 116) + buf_set_byte(b, 17027, 101) + buf_set_byte(b, 17028, 115) + buf_set_byte(b, 17029, 116) + buf_set_byte(b, 17030, 47) + buf_set_byte(b, 17031, 119) + buf_set_byte(b, 17032, 111) + buf_set_byte(b, 17033, 114) + buf_set_byte(b, 17034, 107) + buf_set_byte(b, 17035, 115) + buf_set_byte(b, 17036, 112) + buf_set_byte(b, 17037, 97) + buf_set_byte(b, 17038, 99) + buf_set_byte(b, 17039, 101) in b + (z & 0);

effect(mmap)
fn pool_c41(b:int) -> int =
  let z = buf_set_byte(b, 17040, 46) + buf_set_byte(b, 17041, 116) + buf_set_byte(b, 17042, 101) + buf_set_byte(b, 17043, 115) + buf_set_byte(b, 17044, 116) + buf_set_byte(b, 17045, 46) + buf_set_byte(b, 17046, 109) + buf_set_byte(b, 17047, 106) + buf_set_byte(b, 17048, 115) + buf_set_byte(b, 17049, 116) + buf_set_byte(b, 17050, 101) + buf_set_byte(b, 17051, 115) + buf_set_byte(b, 17052, 116) + buf_set_byte(b, 17053, 47) + buf_set_byte(b, 17054, 122) + buf_set_byte(b, 17055, 101) in b + (z & 0);

effect(mmap)
fn pool_c42(b:int) -> int =
  let z = buf_set_byte(b, 17056, 114) + buf_set_byte(b, 17057, 111) + buf_set_byte(b, 17058, 45) + buf_set_byte(b, 17059, 100) + buf_set_byte(b, 17060, 101) + buf_set_byte(b, 17061, 112) + buf_set_byte(b, 17062, 45) + buf_set_byte(b, 17063, 116) + buf_set_byte(b, 17064, 115) + buf_set_byte(b, 17065, 45) + buf_set_byte(b, 17066, 102) + buf_set_byte(b, 17067, 114) + buf_set_byte(b, 17068, 111) + buf_set_byte(b, 17069, 110) + buf_set_byte(b, 17070, 116) + buf_set_byte(b, 17071, 101) in b + (z & 0);

effect(mmap)
fn pool_c43(b:int) -> int =
  let z = buf_set_byte(b, 17072, 110) + buf_set_byte(b, 17073, 100) + buf_set_byte(b, 17074, 46) + buf_set_byte(b, 17075, 116) + buf_set_byte(b, 17076, 101) + buf_set_byte(b, 17077, 115) + buf_set_byte(b, 17078, 116) + buf_set_byte(b, 17079, 46) + buf_set_byte(b, 17080, 109) + buf_set_byte(b, 17081, 106) + buf_set_byte(b, 17082, 115) + buf_set_byte(b, 17083, 116) + buf_set_byte(b, 17084, 101) + buf_set_byte(b, 17085, 115) + buf_set_byte(b, 17086, 116) + buf_set_byte(b, 17087, 47) in b + (z & 0);

effect(mmap)
fn pool_c44(b:int) -> int =
  let z = buf_set_byte(b, 17088, 122) + buf_set_byte(b, 17089, 101) + buf_set_byte(b, 17090, 114) + buf_set_byte(b, 17091, 111) + buf_set_byte(b, 17092, 45) + buf_set_byte(b, 17093, 100) + buf_set_byte(b, 17094, 101) + buf_set_byte(b, 17095, 112) + buf_set_byte(b, 17096, 45) + buf_set_byte(b, 17097, 116) + buf_set_byte(b, 17098, 115) + buf_set_byte(b, 17099, 45) + buf_set_byte(b, 17100, 109) + buf_set_byte(b, 17101, 105) + buf_set_byte(b, 17102, 103) + buf_set_byte(b, 17103, 114) in b + (z & 0);

effect(mmap)
fn pool_c45(b:int) -> int =
  let z = buf_set_byte(b, 17104, 97) + buf_set_byte(b, 17105, 116) + buf_set_byte(b, 17106, 105) + buf_set_byte(b, 17107, 111) + buf_set_byte(b, 17108, 110) + buf_set_byte(b, 17109, 45) + buf_set_byte(b, 17110, 115) + buf_set_byte(b, 17111, 109) + buf_set_byte(b, 17112, 111) + buf_set_byte(b, 17113, 107) + buf_set_byte(b, 17114, 101) + buf_set_byte(b, 17115, 46) + buf_set_byte(b, 17116, 116) + buf_set_byte(b, 17117, 101) + buf_set_byte(b, 17118, 115) + buf_set_byte(b, 17119, 116) in b + (z & 0);

effect(mmap)
fn pool_c46(b:int) -> int =
  let z = buf_set_byte(b, 17120, 46) + buf_set_byte(b, 17121, 109) + buf_set_byte(b, 17122, 106) + buf_set_byte(b, 17123, 115) + buf_set_byte(b, 17124, 116) + buf_set_byte(b, 17125, 101) + buf_set_byte(b, 17126, 115) + buf_set_byte(b, 17127, 116) + buf_set_byte(b, 17128, 47) + buf_set_byte(b, 17129, 102) + buf_set_byte(b, 17130, 105) + buf_set_byte(b, 17131, 120) + buf_set_byte(b, 17132, 116) + buf_set_byte(b, 17133, 117) + buf_set_byte(b, 17134, 114) + buf_set_byte(b, 17135, 101) in b + (z & 0);

effect(mmap)
fn pool_c47(b:int) -> int =
  let z = buf_set_byte(b, 17136, 115) + buf_set_byte(b, 17137, 47) + buf_set_byte(b, 17138, 110) + buf_set_byte(b, 17139, 97) + buf_set_byte(b, 17140, 116) + buf_set_byte(b, 17141, 105) + buf_set_byte(b, 17142, 118) + buf_set_byte(b, 17143, 101) + buf_set_byte(b, 17144, 45) + buf_set_byte(b, 17145, 104) + buf_set_byte(b, 17146, 116) + buf_set_byte(b, 17147, 116) + buf_set_byte(b, 17148, 112) + buf_set_byte(b, 17149, 45) + buf_set_byte(b, 17150, 100) + buf_set_byte(b, 17151, 97) in b + (z & 0);

effect(mmap)
fn pool_c48(b:int) -> int =
  let z = buf_set_byte(b, 17152, 116) + buf_set_byte(b, 17153, 101) + buf_set_byte(b, 17154, 46) + buf_set_byte(b, 17155, 109) + buf_set_byte(b, 17156, 106) + buf_set_byte(b, 17157, 115) + buf_set_byte(b, 17158, 116) + buf_set_byte(b, 17159, 101) + buf_set_byte(b, 17160, 115) + buf_set_byte(b, 17161, 116) + buf_set_byte(b, 17162, 47) + buf_set_byte(b, 17163, 101) + buf_set_byte(b, 17164, 118) + buf_set_byte(b, 17165, 111) + buf_set_byte(b, 17166, 108) + buf_set_byte(b, 17167, 117) in b + (z & 0);

effect(mmap)
fn pool_c49(b:int) -> int =
  let z = buf_set_byte(b, 17168, 116) + buf_set_byte(b, 17169, 105) + buf_set_byte(b, 17170, 111) + buf_set_byte(b, 17171, 110) + buf_set_byte(b, 17172, 45) + buf_set_byte(b, 17173, 97) + buf_set_byte(b, 17174, 103) + buf_set_byte(b, 17175, 101) + buf_set_byte(b, 17176, 110) + buf_set_byte(b, 17177, 100) + buf_set_byte(b, 17178, 97) + buf_set_byte(b, 17179, 46) + buf_set_byte(b, 17180, 116) + buf_set_byte(b, 17181, 101) + buf_set_byte(b, 17182, 115) + buf_set_byte(b, 17183, 116) in b + (z & 0);

effect(mmap)
fn pool_c50(b:int) -> int =
  let z = buf_set_byte(b, 17184, 46) + buf_set_byte(b, 17185, 109) + buf_set_byte(b, 17186, 106) + buf_set_byte(b, 17187, 115) + buf_set_byte(b, 17188, 116) + buf_set_byte(b, 17189, 101) + buf_set_byte(b, 17190, 115) + buf_set_byte(b, 17191, 116) + buf_set_byte(b, 17192, 47) + buf_set_byte(b, 17193, 101) + buf_set_byte(b, 17194, 118) + buf_set_byte(b, 17195, 111) + buf_set_byte(b, 17196, 108) + buf_set_byte(b, 17197, 117) + buf_set_byte(b, 17198, 116) + buf_set_byte(b, 17199, 105) in b + (z & 0);

effect(mmap)
fn pool_c51(b:int) -> int =
  let z = buf_set_byte(b, 17200, 111) + buf_set_byte(b, 17201, 110) + buf_set_byte(b, 17202, 45) + buf_set_byte(b, 17203, 97) + buf_set_byte(b, 17204, 108) + buf_set_byte(b, 17205, 103) + buf_set_byte(b, 17206, 111) + buf_set_byte(b, 17207, 114) + buf_set_byte(b, 17208, 105) + buf_set_byte(b, 17209, 116) + buf_set_byte(b, 17210, 104) + buf_set_byte(b, 17211, 109) + buf_set_byte(b, 17212, 46) + buf_set_byte(b, 17213, 116) + buf_set_byte(b, 17214, 101) + buf_set_byte(b, 17215, 115) in b + (z & 0);

effect(mmap)
fn pool_c52(b:int) -> int =
  let z = buf_set_byte(b, 17216, 116) + buf_set_byte(b, 17217, 46) + buf_set_byte(b, 17218, 109) + buf_set_byte(b, 17219, 106) + buf_set_byte(b, 17220, 115) + buf_set_byte(b, 17221, 116) + buf_set_byte(b, 17222, 101) + buf_set_byte(b, 17223, 115) + buf_set_byte(b, 17224, 116) + buf_set_byte(b, 17225, 47) + buf_set_byte(b, 17226, 101) + buf_set_byte(b, 17227, 118) + buf_set_byte(b, 17228, 111) + buf_set_byte(b, 17229, 108) + buf_set_byte(b, 17230, 117) + buf_set_byte(b, 17231, 116) in b + (z & 0);

effect(mmap)
fn pool_c53(b:int) -> int =
  let z = buf_set_byte(b, 17232, 105) + buf_set_byte(b, 17233, 111) + buf_set_byte(b, 17234, 110) + buf_set_byte(b, 17235, 45) + buf_set_byte(b, 17236, 99) + buf_set_byte(b, 17237, 104) + buf_set_byte(b, 17238, 97) + buf_set_byte(b, 17239, 105) + buf_set_byte(b, 17240, 110) + buf_set_byte(b, 17241, 46) + buf_set_byte(b, 17242, 116) + buf_set_byte(b, 17243, 101) + buf_set_byte(b, 17244, 115) + buf_set_byte(b, 17245, 116) + buf_set_byte(b, 17246, 46) + buf_set_byte(b, 17247, 109) in b + (z & 0);

effect(mmap)
fn pool_c54(b:int) -> int =
  let z = buf_set_byte(b, 17248, 106) + buf_set_byte(b, 17249, 115) + buf_set_byte(b, 17250, 116) + buf_set_byte(b, 17251, 101) + buf_set_byte(b, 17252, 115) + buf_set_byte(b, 17253, 116) + buf_set_byte(b, 17254, 47) + buf_set_byte(b, 17255, 101) + buf_set_byte(b, 17256, 118) + buf_set_byte(b, 17257, 111) + buf_set_byte(b, 17258, 108) + buf_set_byte(b, 17259, 117) + buf_set_byte(b, 17260, 116) + buf_set_byte(b, 17261, 105) + buf_set_byte(b, 17262, 111) + buf_set_byte(b, 17263, 110) in b + (z & 0);

effect(mmap)
fn pool_c55(b:int) -> int =
  let z = buf_set_byte(b, 17264, 45) + buf_set_byte(b, 17265, 99) + buf_set_byte(b, 17266, 111) + buf_set_byte(b, 17267, 109) + buf_set_byte(b, 17268, 112) + buf_set_byte(b, 17269, 111) + buf_set_byte(b, 17270, 110) + buf_set_byte(b, 17271, 101) + buf_set_byte(b, 17272, 110) + buf_set_byte(b, 17273, 116) + buf_set_byte(b, 17274, 46) + buf_set_byte(b, 17275, 116) + buf_set_byte(b, 17276, 101) + buf_set_byte(b, 17277, 115) + buf_set_byte(b, 17278, 116) + buf_set_byte(b, 17279, 46) in b + (z & 0);

effect(mmap)
fn pool_c56(b:int) -> int =
  let z = buf_set_byte(b, 17280, 109) + buf_set_byte(b, 17281, 106) + buf_set_byte(b, 17282, 115) + buf_set_byte(b, 17283, 116) + buf_set_byte(b, 17284, 101) + buf_set_byte(b, 17285, 115) + buf_set_byte(b, 17286, 116) + buf_set_byte(b, 17287, 47) + buf_set_byte(b, 17288, 101) + buf_set_byte(b, 17289, 118) + buf_set_byte(b, 17290, 111) + buf_set_byte(b, 17291, 108) + buf_set_byte(b, 17292, 117) + buf_set_byte(b, 17293, 116) + buf_set_byte(b, 17294, 105) + buf_set_byte(b, 17295, 111) in b + (z & 0);

effect(mmap)
fn pool_c57(b:int) -> int =
  let z = buf_set_byte(b, 17296, 110) + buf_set_byte(b, 17297, 45) + buf_set_byte(b, 17298, 99) + buf_set_byte(b, 17299, 111) + buf_set_byte(b, 17300, 109) + buf_set_byte(b, 17301, 112) + buf_set_byte(b, 17302, 111) + buf_set_byte(b, 17303, 115) + buf_set_byte(b, 17304, 105) + buf_set_byte(b, 17305, 116) + buf_set_byte(b, 17306, 105) + buf_set_byte(b, 17307, 111) + buf_set_byte(b, 17308, 110) + buf_set_byte(b, 17309, 46) + buf_set_byte(b, 17310, 116) + buf_set_byte(b, 17311, 101) in b + (z & 0);

effect(mmap)
fn pool_c58(b:int) -> int =
  let z = buf_set_byte(b, 17312, 115) + buf_set_byte(b, 17313, 116) + buf_set_byte(b, 17314, 46) + buf_set_byte(b, 17315, 109) + buf_set_byte(b, 17316, 106) + buf_set_byte(b, 17317, 115) + buf_set_byte(b, 17318, 116) + buf_set_byte(b, 17319, 101) + buf_set_byte(b, 17320, 115) + buf_set_byte(b, 17321, 116) + buf_set_byte(b, 17322, 47) + buf_set_byte(b, 17323, 101) + buf_set_byte(b, 17324, 118) + buf_set_byte(b, 17325, 111) + buf_set_byte(b, 17326, 108) + buf_set_byte(b, 17327, 117) in b + (z & 0);

effect(mmap)
fn pool_c59(b:int) -> int =
  let z = buf_set_byte(b, 17328, 116) + buf_set_byte(b, 17329, 105) + buf_set_byte(b, 17330, 111) + buf_set_byte(b, 17331, 110) + buf_set_byte(b, 17332, 45) + buf_set_byte(b, 17333, 101) + buf_set_byte(b, 17334, 99) + buf_set_byte(b, 17335, 111) + buf_set_byte(b, 17336, 110) + buf_set_byte(b, 17337, 111) + buf_set_byte(b, 17338, 109) + buf_set_byte(b, 17339, 121) + buf_set_byte(b, 17340, 46) + buf_set_byte(b, 17341, 116) + buf_set_byte(b, 17342, 101) + buf_set_byte(b, 17343, 115) in b + (z & 0);

effect(mmap)
fn pool_c60(b:int) -> int =
  let z = buf_set_byte(b, 17344, 116) + buf_set_byte(b, 17345, 46) + buf_set_byte(b, 17346, 109) + buf_set_byte(b, 17347, 106) + buf_set_byte(b, 17348, 115) + buf_set_byte(b, 17349, 116) + buf_set_byte(b, 17350, 101) + buf_set_byte(b, 17351, 115) + buf_set_byte(b, 17352, 116) + buf_set_byte(b, 17353, 47) + buf_set_byte(b, 17354, 101) + buf_set_byte(b, 17355, 118) + buf_set_byte(b, 17356, 111) + buf_set_byte(b, 17357, 108) + buf_set_byte(b, 17358, 117) + buf_set_byte(b, 17359, 116) in b + (z & 0);

effect(mmap)
fn pool_c61(b:int) -> int =
  let z = buf_set_byte(b, 17360, 105) + buf_set_byte(b, 17361, 111) + buf_set_byte(b, 17362, 110) + buf_set_byte(b, 17363, 45) + buf_set_byte(b, 17364, 101) + buf_set_byte(b, 17365, 120) + buf_set_byte(b, 17366, 99) + buf_set_byte(b, 17367, 104) + buf_set_byte(b, 17368, 97) + buf_set_byte(b, 17369, 110) + buf_set_byte(b, 17370, 103) + buf_set_byte(b, 17371, 101) + buf_set_byte(b, 17372, 46) + buf_set_byte(b, 17373, 116) + buf_set_byte(b, 17374, 101) + buf_set_byte(b, 17375, 115) in b + (z & 0);

effect(mmap)
fn pool_c62(b:int) -> int =
  let z = buf_set_byte(b, 17376, 116) + buf_set_byte(b, 17377, 46) + buf_set_byte(b, 17378, 109) + buf_set_byte(b, 17379, 106) + buf_set_byte(b, 17380, 115) + buf_set_byte(b, 17381, 116) + buf_set_byte(b, 17382, 101) + buf_set_byte(b, 17383, 115) + buf_set_byte(b, 17384, 116) + buf_set_byte(b, 17385, 47) + buf_set_byte(b, 17386, 101) + buf_set_byte(b, 17387, 118) + buf_set_byte(b, 17388, 111) + buf_set_byte(b, 17389, 108) + buf_set_byte(b, 17390, 117) + buf_set_byte(b, 17391, 116) in b + (z & 0);

effect(mmap)
fn pool_c63(b:int) -> int =
  let z = buf_set_byte(b, 17392, 105) + buf_set_byte(b, 17393, 111) + buf_set_byte(b, 17394, 110) + buf_set_byte(b, 17395, 45) + buf_set_byte(b, 17396, 102) + buf_set_byte(b, 17397, 114) + buf_set_byte(b, 17398, 105) + buf_set_byte(b, 17399, 99) + buf_set_byte(b, 17400, 116) + buf_set_byte(b, 17401, 105) + buf_set_byte(b, 17402, 111) + buf_set_byte(b, 17403, 110) + buf_set_byte(b, 17404, 46) + buf_set_byte(b, 17405, 116) + buf_set_byte(b, 17406, 101) + buf_set_byte(b, 17407, 115) in b + (z & 0);

effect(mmap)
fn pool_c64(b:int) -> int =
  let z = buf_set_byte(b, 17408, 116) + buf_set_byte(b, 17409, 46) + buf_set_byte(b, 17410, 109) + buf_set_byte(b, 17411, 106) + buf_set_byte(b, 17412, 115) + buf_set_byte(b, 17413, 116) + buf_set_byte(b, 17414, 101) + buf_set_byte(b, 17415, 115) + buf_set_byte(b, 17416, 116) + buf_set_byte(b, 17417, 47) + buf_set_byte(b, 17418, 101) + buf_set_byte(b, 17419, 118) + buf_set_byte(b, 17420, 111) + buf_set_byte(b, 17421, 108) + buf_set_byte(b, 17422, 117) + buf_set_byte(b, 17423, 116) in b + (z & 0);

effect(mmap)
fn pool_c65(b:int) -> int =
  let z = buf_set_byte(b, 17424, 105) + buf_set_byte(b, 17425, 111) + buf_set_byte(b, 17426, 110) + buf_set_byte(b, 17427, 45) + buf_set_byte(b, 17428, 103) + buf_set_byte(b, 17429, 101) + buf_set_byte(b, 17430, 110) + buf_set_byte(b, 17431, 101) + buf_set_byte(b, 17432, 114) + buf_set_byte(b, 17433, 97) + buf_set_byte(b, 17434, 108) + buf_set_byte(b, 17435, 105) + buf_set_byte(b, 17436, 122) + buf_set_byte(b, 17437, 101) + buf_set_byte(b, 17438, 45) + buf_set_byte(b, 17439, 115) in b + (z & 0);

effect(mmap)
fn pool_c66(b:int) -> int =
  let z = buf_set_byte(b, 17440, 116) + buf_set_byte(b, 17441, 114) + buf_set_byte(b, 17442, 117) + buf_set_byte(b, 17443, 99) + buf_set_byte(b, 17444, 116) + buf_set_byte(b, 17445, 117) + buf_set_byte(b, 17446, 114) + buf_set_byte(b, 17447, 97) + buf_set_byte(b, 17448, 108) + buf_set_byte(b, 17449, 46) + buf_set_byte(b, 17450, 116) + buf_set_byte(b, 17451, 101) + buf_set_byte(b, 17452, 115) + buf_set_byte(b, 17453, 116) + buf_set_byte(b, 17454, 46) + buf_set_byte(b, 17455, 109) in b + (z & 0);

effect(mmap)
fn pool_c67(b:int) -> int =
  let z = buf_set_byte(b, 17456, 106) + buf_set_byte(b, 17457, 115) + buf_set_byte(b, 17458, 116) + buf_set_byte(b, 17459, 101) + buf_set_byte(b, 17460, 115) + buf_set_byte(b, 17461, 116) + buf_set_byte(b, 17462, 47) + buf_set_byte(b, 17463, 101) + buf_set_byte(b, 17464, 118) + buf_set_byte(b, 17465, 111) + buf_set_byte(b, 17466, 108) + buf_set_byte(b, 17467, 117) + buf_set_byte(b, 17468, 116) + buf_set_byte(b, 17469, 105) + buf_set_byte(b, 17470, 111) + buf_set_byte(b, 17471, 110) in b + (z & 0);

effect(mmap)
fn pool_c68(b:int) -> int =
  let z = buf_set_byte(b, 17472, 45) + buf_set_byte(b, 17473, 103) + buf_set_byte(b, 17474, 101) + buf_set_byte(b, 17475, 110) + buf_set_byte(b, 17476, 101) + buf_set_byte(b, 17477, 114) + buf_set_byte(b, 17478, 97) + buf_set_byte(b, 17479, 108) + buf_set_byte(b, 17480, 105) + buf_set_byte(b, 17481, 122) + buf_set_byte(b, 17482, 101) + buf_set_byte(b, 17483, 46) + buf_set_byte(b, 17484, 116) + buf_set_byte(b, 17485, 101) + buf_set_byte(b, 17486, 115) + buf_set_byte(b, 17487, 116) in b + (z & 0);

effect(mmap)
fn pool_c69(b:int) -> int =
  let z = buf_set_byte(b, 17488, 46) + buf_set_byte(b, 17489, 109) + buf_set_byte(b, 17490, 106) + buf_set_byte(b, 17491, 115) + buf_set_byte(b, 17492, 116) + buf_set_byte(b, 17493, 101) + buf_set_byte(b, 17494, 115) + buf_set_byte(b, 17495, 116) + buf_set_byte(b, 17496, 47) + buf_set_byte(b, 17497, 101) + buf_set_byte(b, 17498, 118) + buf_set_byte(b, 17499, 111) + buf_set_byte(b, 17500, 108) + buf_set_byte(b, 17501, 117) + buf_set_byte(b, 17502, 116) + buf_set_byte(b, 17503, 105) in b + (z & 0);

effect(mmap)
fn pool_c70(b:int) -> int =
  let z = buf_set_byte(b, 17504, 111) + buf_set_byte(b, 17505, 110) + buf_set_byte(b, 17506, 45) + buf_set_byte(b, 17507, 105) + buf_set_byte(b, 17508, 110) + buf_set_byte(b, 17509, 116) + buf_set_byte(b, 17510, 101) + buf_set_byte(b, 17511, 110) + buf_set_byte(b, 17512, 116) + buf_set_byte(b, 17513, 46) + buf_set_byte(b, 17514, 116) + buf_set_byte(b, 17515, 101) + buf_set_byte(b, 17516, 115) + buf_set_byte(b, 17517, 116) + buf_set_byte(b, 17518, 46) + buf_set_byte(b, 17519, 109) in b + (z & 0);

effect(mmap)
fn pool_c71(b:int) -> int =
  let z = buf_set_byte(b, 17520, 106) + buf_set_byte(b, 17521, 115) + buf_set_byte(b, 17522, 116) + buf_set_byte(b, 17523, 101) + buf_set_byte(b, 17524, 115) + buf_set_byte(b, 17525, 116) + buf_set_byte(b, 17526, 47) + buf_set_byte(b, 17527, 101) + buf_set_byte(b, 17528, 118) + buf_set_byte(b, 17529, 111) + buf_set_byte(b, 17530, 108) + buf_set_byte(b, 17531, 117) + buf_set_byte(b, 17532, 116) + buf_set_byte(b, 17533, 105) + buf_set_byte(b, 17534, 111) + buf_set_byte(b, 17535, 110) in b + (z & 0);

effect(mmap)
fn pool_c72(b:int) -> int =
  let z = buf_set_byte(b, 17536, 45) + buf_set_byte(b, 17537, 107) + buf_set_byte(b, 17538, 110) + buf_set_byte(b, 17539, 111) + buf_set_byte(b, 17540, 119) + buf_set_byte(b, 17541, 108) + buf_set_byte(b, 17542, 101) + buf_set_byte(b, 17543, 100) + buf_set_byte(b, 17544, 103) + buf_set_byte(b, 17545, 101) + buf_set_byte(b, 17546, 45) + buf_set_byte(b, 17547, 101) + buf_set_byte(b, 17548, 120) + buf_set_byte(b, 17549, 99) + buf_set_byte(b, 17550, 104) + buf_set_byte(b, 17551, 97) in b + (z & 0);

effect(mmap)
fn pool_c73(b:int) -> int =
  let z = buf_set_byte(b, 17552, 110) + buf_set_byte(b, 17553, 103) + buf_set_byte(b, 17554, 101) + buf_set_byte(b, 17555, 46) + buf_set_byte(b, 17556, 116) + buf_set_byte(b, 17557, 101) + buf_set_byte(b, 17558, 115) + buf_set_byte(b, 17559, 116) + buf_set_byte(b, 17560, 46) + buf_set_byte(b, 17561, 109) + buf_set_byte(b, 17562, 106) + buf_set_byte(b, 17563, 115) + buf_set_byte(b, 17564, 116) + buf_set_byte(b, 17565, 101) + buf_set_byte(b, 17566, 115) + buf_set_byte(b, 17567, 116) in b + (z & 0);

effect(mmap)
fn pool_c74(b:int) -> int =
  let z = buf_set_byte(b, 17568, 47) + buf_set_byte(b, 17569, 101) + buf_set_byte(b, 17570, 118) + buf_set_byte(b, 17571, 111) + buf_set_byte(b, 17572, 108) + buf_set_byte(b, 17573, 117) + buf_set_byte(b, 17574, 116) + buf_set_byte(b, 17575, 105) + buf_set_byte(b, 17576, 111) + buf_set_byte(b, 17577, 110) + buf_set_byte(b, 17578, 45) + buf_set_byte(b, 17579, 108) + buf_set_byte(b, 17580, 101) + buf_set_byte(b, 17581, 97) + buf_set_byte(b, 17582, 114) + buf_set_byte(b, 17583, 110) in b + (z & 0);

effect(mmap)
fn pool_c75(b:int) -> int =
  let z = buf_set_byte(b, 17584, 101) + buf_set_byte(b, 17585, 100) + buf_set_byte(b, 17586, 46) + buf_set_byte(b, 17587, 116) + buf_set_byte(b, 17588, 101) + buf_set_byte(b, 17589, 115) + buf_set_byte(b, 17590, 116) + buf_set_byte(b, 17591, 46) + buf_set_byte(b, 17592, 109) + buf_set_byte(b, 17593, 106) + buf_set_byte(b, 17594, 115) + buf_set_byte(b, 17595, 116) + buf_set_byte(b, 17596, 101) + buf_set_byte(b, 17597, 115) + buf_set_byte(b, 17598, 116) + buf_set_byte(b, 17599, 47) in b + (z & 0);

effect(mmap)
fn pool_c76(b:int) -> int =
  let z = buf_set_byte(b, 17600, 101) + buf_set_byte(b, 17601, 118) + buf_set_byte(b, 17602, 111) + buf_set_byte(b, 17603, 108) + buf_set_byte(b, 17604, 117) + buf_set_byte(b, 17605, 116) + buf_set_byte(b, 17606, 105) + buf_set_byte(b, 17607, 111) + buf_set_byte(b, 17608, 110) + buf_set_byte(b, 17609, 45) + buf_set_byte(b, 17610, 112) + buf_set_byte(b, 17611, 97) + buf_set_byte(b, 17612, 114) + buf_set_byte(b, 17613, 97) + buf_set_byte(b, 17614, 109) + buf_set_byte(b, 17615, 101) in b + (z & 0);

effect(mmap)
fn pool_c77(b:int) -> int =
  let z = buf_set_byte(b, 17616, 116) + buf_set_byte(b, 17617, 114) + buf_set_byte(b, 17618, 105) + buf_set_byte(b, 17619, 99) + buf_set_byte(b, 17620, 46) + buf_set_byte(b, 17621, 116) + buf_set_byte(b, 17622, 101) + buf_set_byte(b, 17623, 115) + buf_set_byte(b, 17624, 116) + buf_set_byte(b, 17625, 46) + buf_set_byte(b, 17626, 109) + buf_set_byte(b, 17627, 106) + buf_set_byte(b, 17628, 115) + buf_set_byte(b, 17629, 116) + buf_set_byte(b, 17630, 101) + buf_set_byte(b, 17631, 115) in b + (z & 0);

effect(mmap)
fn pool_c78(b:int) -> int =
  let z = buf_set_byte(b, 17632, 116) + buf_set_byte(b, 17633, 47) + buf_set_byte(b, 17634, 101) + buf_set_byte(b, 17635, 118) + buf_set_byte(b, 17636, 111) + buf_set_byte(b, 17637, 108) + buf_set_byte(b, 17638, 117) + buf_set_byte(b, 17639, 116) + buf_set_byte(b, 17640, 105) + buf_set_byte(b, 17641, 111) + buf_set_byte(b, 17642, 110) + buf_set_byte(b, 17643, 45) + buf_set_byte(b, 17644, 113) + buf_set_byte(b, 17645, 117) + buf_set_byte(b, 17646, 97) + buf_set_byte(b, 17647, 108) in b + (z & 0);

effect(mmap)
fn pool_c79(b:int) -> int =
  let z = buf_set_byte(b, 17648, 105) + buf_set_byte(b, 17649, 116) + buf_set_byte(b, 17650, 121) + buf_set_byte(b, 17651, 46) + buf_set_byte(b, 17652, 116) + buf_set_byte(b, 17653, 101) + buf_set_byte(b, 17654, 115) + buf_set_byte(b, 17655, 116) + buf_set_byte(b, 17656, 46) + buf_set_byte(b, 17657, 109) + buf_set_byte(b, 17658, 106) + buf_set_byte(b, 17659, 115) + buf_set_byte(b, 17660, 116) + buf_set_byte(b, 17661, 101) + buf_set_byte(b, 17662, 115) + buf_set_byte(b, 17663, 116) in b + (z & 0);

effect(mmap)
fn pool_c80(b:int) -> int =
  let z = buf_set_byte(b, 17664, 47) + buf_set_byte(b, 17665, 101) + buf_set_byte(b, 17666, 118) + buf_set_byte(b, 17667, 111) + buf_set_byte(b, 17668, 108) + buf_set_byte(b, 17669, 117) + buf_set_byte(b, 17670, 116) + buf_set_byte(b, 17671, 105) + buf_set_byte(b, 17672, 111) + buf_set_byte(b, 17673, 110) + buf_set_byte(b, 17674, 45) + buf_set_byte(b, 17675, 114) + buf_set_byte(b, 17676, 101) + buf_set_byte(b, 17677, 116) + buf_set_byte(b, 17678, 101) + buf_set_byte(b, 17679, 110) in b + (z & 0);

effect(mmap)
fn pool_c81(b:int) -> int =
  let z = buf_set_byte(b, 17680, 116) + buf_set_byte(b, 17681, 105) + buf_set_byte(b, 17682, 111) + buf_set_byte(b, 17683, 110) + buf_set_byte(b, 17684, 46) + buf_set_byte(b, 17685, 116) + buf_set_byte(b, 17686, 101) + buf_set_byte(b, 17687, 115) + buf_set_byte(b, 17688, 116) + buf_set_byte(b, 17689, 46) + buf_set_byte(b, 17690, 109) + buf_set_byte(b, 17691, 106) + buf_set_byte(b, 17692, 115) + buf_set_byte(b, 17693, 116) + buf_set_byte(b, 17694, 101) + buf_set_byte(b, 17695, 115) in b + (z & 0);

effect(mmap)
fn pool_c82(b:int) -> int =
  let z = buf_set_byte(b, 17696, 116) + buf_set_byte(b, 17697, 47) + buf_set_byte(b, 17698, 101) + buf_set_byte(b, 17699, 118) + buf_set_byte(b, 17700, 111) + buf_set_byte(b, 17701, 108) + buf_set_byte(b, 17702, 117) + buf_set_byte(b, 17703, 116) + buf_set_byte(b, 17704, 105) + buf_set_byte(b, 17705, 111) + buf_set_byte(b, 17706, 110) + buf_set_byte(b, 17707, 45) + buf_set_byte(b, 17708, 114) + buf_set_byte(b, 17709, 101) + buf_set_byte(b, 17710, 117) + buf_set_byte(b, 17711, 115) in b + (z & 0);

effect(mmap)
fn pool_c83(b:int) -> int =
  let z = buf_set_byte(b, 17712, 101) + buf_set_byte(b, 17713, 46) + buf_set_byte(b, 17714, 116) + buf_set_byte(b, 17715, 101) + buf_set_byte(b, 17716, 115) + buf_set_byte(b, 17717, 116) + buf_set_byte(b, 17718, 46) + buf_set_byte(b, 17719, 109) + buf_set_byte(b, 17720, 106) + buf_set_byte(b, 17721, 115) + buf_set_byte(b, 17722, 116) + buf_set_byte(b, 17723, 101) + buf_set_byte(b, 17724, 115) + buf_set_byte(b, 17725, 116) + buf_set_byte(b, 17726, 47) + buf_set_byte(b, 17727, 101) in b + (z & 0);

effect(mmap)
fn pool_c84(b:int) -> int =
  let z = buf_set_byte(b, 17728, 118) + buf_set_byte(b, 17729, 111) + buf_set_byte(b, 17730, 108) + buf_set_byte(b, 17731, 117) + buf_set_byte(b, 17732, 116) + buf_set_byte(b, 17733, 105) + buf_set_byte(b, 17734, 111) + buf_set_byte(b, 17735, 110) + buf_set_byte(b, 17736, 45) + buf_set_byte(b, 17737, 114) + buf_set_byte(b, 17738, 101) + buf_set_byte(b, 17739, 119) + buf_set_byte(b, 17740, 114) + buf_set_byte(b, 17741, 105) + buf_set_byte(b, 17742, 116) + buf_set_byte(b, 17743, 101) in b + (z & 0);

effect(mmap)
fn pool_c85(b:int) -> int =
  let z = buf_set_byte(b, 17744, 46) + buf_set_byte(b, 17745, 116) + buf_set_byte(b, 17746, 101) + buf_set_byte(b, 17747, 115) + buf_set_byte(b, 17748, 116) + buf_set_byte(b, 17749, 46) + buf_set_byte(b, 17750, 109) + buf_set_byte(b, 17751, 106) + buf_set_byte(b, 17752, 115) + buf_set_byte(b, 17753, 116) + buf_set_byte(b, 17754, 101) + buf_set_byte(b, 17755, 115) + buf_set_byte(b, 17756, 116) + buf_set_byte(b, 17757, 47) + buf_set_byte(b, 17758, 101) + buf_set_byte(b, 17759, 118) in b + (z & 0);

effect(mmap)
fn pool_c86(b:int) -> int =
  let z = buf_set_byte(b, 17760, 111) + buf_set_byte(b, 17761, 108) + buf_set_byte(b, 17762, 117) + buf_set_byte(b, 17763, 116) + buf_set_byte(b, 17764, 105) + buf_set_byte(b, 17765, 111) + buf_set_byte(b, 17766, 110) + buf_set_byte(b, 17767, 46) + buf_set_byte(b, 17768, 116) + buf_set_byte(b, 17769, 101) + buf_set_byte(b, 17770, 115) + buf_set_byte(b, 17771, 116) + buf_set_byte(b, 17772, 46) + buf_set_byte(b, 17773, 109) + buf_set_byte(b, 17774, 106) + buf_set_byte(b, 17775, 115) in b + (z & 0);

effect(mmap)
fn pool_c87(b:int) -> int =
  let z = buf_set_byte(b, 17776, 45) + buf_set_byte(b, 17777, 45) + buf_set_byte(b, 17778, 115) + buf_set_byte(b, 17779, 101) + buf_set_byte(b, 17780, 108) + buf_set_byte(b, 17781, 102) + buf_set_byte(b, 17782, 116) + buf_set_byte(b, 17783, 101) + buf_set_byte(b, 17784, 115) + buf_set_byte(b, 17785, 116) + buf_set_byte(b, 17786, 118) + buf_set_byte(b, 17787, 101) + buf_set_byte(b, 17788, 114) + buf_set_byte(b, 17789, 105) + buf_set_byte(b, 17790, 102) + buf_set_byte(b, 17791, 121) in b + (z & 0);

effect(mmap)
fn pool_c88(b:int) -> int =
  let z = buf_set_byte(b, 17792, 45) + buf_set_byte(b, 17793, 97) + buf_set_byte(b, 17794, 108) + buf_set_byte(b, 17795, 108) + buf_set_byte(b, 17796, 70) + buf_set_byte(b, 17797, 65) + buf_set_byte(b, 17798, 73) + buf_set_byte(b, 17799, 76) + buf_set_byte(b, 17800, 32) + buf_set_byte(b, 17801, 85) + buf_set_byte(b, 17802, 83) + buf_set_byte(b, 17803, 65) + buf_set_byte(b, 17804, 71) + buf_set_byte(b, 17805, 69) + buf_set_byte(b, 17806, 32) + buf_set_byte(b, 17807, 118) in b + (z & 0);

effect(mmap)
fn pool_c89(b:int) -> int =
  let z = buf_set_byte(b, 17808, 101) + buf_set_byte(b, 17809, 114) + buf_set_byte(b, 17810, 105) + buf_set_byte(b, 17811, 102) + buf_set_byte(b, 17812, 121) + buf_set_byte(b, 17813, 45) + buf_set_byte(b, 17814, 97) + buf_set_byte(b, 17815, 108) + buf_set_byte(b, 17816, 108) + buf_set_byte(b, 17817, 32) + buf_set_byte(b, 17818, 60) + buf_set_byte(b, 17819, 114) + buf_set_byte(b, 17820, 101) + buf_set_byte(b, 17821, 112) + buf_set_byte(b, 17822, 111) + buf_set_byte(b, 17823, 95) in b + (z & 0);

