// Pure-GS zero-libc replacement for integration/native-extra-zero-libc/gate/native_extra_suite_gate.c
// Modes: --selftest, --check-file <path> <sha256>, --verify-batch <1..33> [root], --verify-all [root]

fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255);

fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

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

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn sha_emit_hex(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let p = 1664 + i * 8 in
  let z =
    buf_set_byte(b, p, hex_ch((w >> 28) & 15)) + buf_set_byte(b, p + 1, hex_ch((w >> 24) & 15)) +
    buf_set_byte(b, p + 2, hex_ch((w >> 20) & 15)) + buf_set_byte(b, p + 3, hex_ch((w >> 16) & 15)) +
    buf_set_byte(b, p + 4, hex_ch((w >> 12) & 15)) + buf_set_byte(b, p + 5, hex_ch((w >> 8) & 15)) +
    buf_set_byte(b, p + 6, hex_ch((w >> 4) & 15)) + buf_set_byte(b, p + 7, hex_ch(w & 15)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_buf_hex(b:int, src:int, slen:int) -> int =
  let z0 = wr64(b, 256, 1779033703) + wr64(b, 264, 3144134277) +
           wr64(b, 272, 1013904242) + wr64(b, 280, 2773480762) +
           wr64(b, 288, 1359893119) + wr64(b, 296, 2600822924) +
           wr64(b, 304, 528734635) + wr64(b, 312, 1541459225) +
           wr64(b, 176, src) + wr64(b, 184, slen) in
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
  iterate(sha_emit_hex, 8, b5);

effect(mmap)
fn init_k_0(b:int) -> int =
  let z = buf_set_byte(b, 16384, 45) +
  buf_set_byte(b, 16385, 45) +
  buf_set_byte(b, 16386, 115) +
  buf_set_byte(b, 16387, 101) +
  buf_set_byte(b, 16388, 108) +
  buf_set_byte(b, 16389, 102) +
  buf_set_byte(b, 16390, 116) +
  buf_set_byte(b, 16391, 101) +
  buf_set_byte(b, 16392, 115) +
  buf_set_byte(b, 16393, 116) +
  buf_set_byte(b, 16394, 0) +
  buf_set_byte(b, 16395, 45) +
  buf_set_byte(b, 16396, 45) +
  buf_set_byte(b, 16397, 99) +
  buf_set_byte(b, 16398, 104) +
  buf_set_byte(b, 16399, 101) +
  buf_set_byte(b, 16400, 99) +
  buf_set_byte(b, 16401, 107) +
  buf_set_byte(b, 16402, 45) +
  buf_set_byte(b, 16403, 102) +
  buf_set_byte(b, 16404, 105) +
  buf_set_byte(b, 16405, 108) +
  buf_set_byte(b, 16406, 101) +
  buf_set_byte(b, 16407, 0) +
  buf_set_byte(b, 16408, 45) +
  buf_set_byte(b, 16409, 45) +
  buf_set_byte(b, 16410, 118) +
  buf_set_byte(b, 16411, 101) +
  buf_set_byte(b, 16412, 114) +
  buf_set_byte(b, 16413, 105) +
  buf_set_byte(b, 16414, 102) +
  buf_set_byte(b, 16415, 121) +
  buf_set_byte(b, 16416, 45) +
  buf_set_byte(b, 16417, 98) +
  buf_set_byte(b, 16418, 97) +
  buf_set_byte(b, 16419, 116) +
  buf_set_byte(b, 16420, 99) +
  buf_set_byte(b, 16421, 104) +
  buf_set_byte(b, 16422, 0) +
  buf_set_byte(b, 16423, 45) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_1(b:int) -> int =
  let z = buf_set_byte(b, 16424, 45) +
  buf_set_byte(b, 16425, 118) +
  buf_set_byte(b, 16426, 101) +
  buf_set_byte(b, 16427, 114) +
  buf_set_byte(b, 16428, 105) +
  buf_set_byte(b, 16429, 102) +
  buf_set_byte(b, 16430, 121) +
  buf_set_byte(b, 16431, 45) +
  buf_set_byte(b, 16432, 97) +
  buf_set_byte(b, 16433, 108) +
  buf_set_byte(b, 16434, 108) +
  buf_set_byte(b, 16435, 0) +
  buf_set_byte(b, 16436, 105) +
  buf_set_byte(b, 16437, 110) +
  buf_set_byte(b, 16438, 116) +
  buf_set_byte(b, 16439, 101) +
  buf_set_byte(b, 16440, 103) +
  buf_set_byte(b, 16441, 114) +
  buf_set_byte(b, 16442, 97) +
  buf_set_byte(b, 16443, 116) +
  buf_set_byte(b, 16444, 105) +
  buf_set_byte(b, 16445, 111) +
  buf_set_byte(b, 16446, 110) +
  buf_set_byte(b, 16447, 47) +
  buf_set_byte(b, 16448, 110) +
  buf_set_byte(b, 16449, 97) +
  buf_set_byte(b, 16450, 116) +
  buf_set_byte(b, 16451, 105) +
  buf_set_byte(b, 16452, 118) +
  buf_set_byte(b, 16453, 101) +
  buf_set_byte(b, 16454, 45) +
  buf_set_byte(b, 16455, 101) +
  buf_set_byte(b, 16456, 120) +
  buf_set_byte(b, 16457, 116) +
  buf_set_byte(b, 16458, 114) +
  buf_set_byte(b, 16459, 97) +
  buf_set_byte(b, 16460, 45) +
  buf_set_byte(b, 16461, 122) +
  buf_set_byte(b, 16462, 101) +
  buf_set_byte(b, 16463, 114) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_2(b:int) -> int =
  let z = buf_set_byte(b, 16464, 111) +
  buf_set_byte(b, 16465, 45) +
  buf_set_byte(b, 16466, 108) +
  buf_set_byte(b, 16467, 105) +
  buf_set_byte(b, 16468, 98) +
  buf_set_byte(b, 16469, 99) +
  buf_set_byte(b, 16470, 0) +
  buf_set_byte(b, 16471, 47) +
  buf_set_byte(b, 16472, 100) +
  buf_set_byte(b, 16473, 101) +
  buf_set_byte(b, 16474, 118) +
  buf_set_byte(b, 16475, 47) +
  buf_set_byte(b, 16476, 110) +
  buf_set_byte(b, 16477, 117) +
  buf_set_byte(b, 16478, 108) +
  buf_set_byte(b, 16479, 108) +
  buf_set_byte(b, 16480, 0) +
  buf_set_byte(b, 16481, 45) +
  buf_set_byte(b, 16482, 45) +
  buf_set_byte(b, 16483, 115) +
  buf_set_byte(b, 16484, 101) +
  buf_set_byte(b, 16485, 108) +
  buf_set_byte(b, 16486, 102) +
  buf_set_byte(b, 16487, 116) +
  buf_set_byte(b, 16488, 101) +
  buf_set_byte(b, 16489, 115) +
  buf_set_byte(b, 16490, 116) +
  buf_set_byte(b, 16491, 0) +
  buf_set_byte(b, 16492, 45) +
  buf_set_byte(b, 16493, 45) +
  buf_set_byte(b, 16494, 97) +
  buf_set_byte(b, 16495, 114) +
  buf_set_byte(b, 16496, 114) +
  buf_set_byte(b, 16497, 105) +
  buf_set_byte(b, 16498, 118) +
  buf_set_byte(b, 16499, 97) +
  buf_set_byte(b, 16500, 108) +
  buf_set_byte(b, 16501, 0) +
  buf_set_byte(b, 16502, 45) +
  buf_set_byte(b, 16503, 45) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_3(b:int) -> int =
  let z = buf_set_byte(b, 16504, 104) +
  buf_set_byte(b, 16505, 97) +
  buf_set_byte(b, 16506, 115) +
  buf_set_byte(b, 16507, 104) +
  buf_set_byte(b, 16508, 0) +
  buf_set_byte(b, 16509, 98) +
  buf_set_byte(b, 16510, 97) +
  buf_set_byte(b, 16511, 55) +
  buf_set_byte(b, 16512, 56) +
  buf_set_byte(b, 16513, 49) +
  buf_set_byte(b, 16514, 54) +
  buf_set_byte(b, 16515, 98) +
  buf_set_byte(b, 16516, 102) +
  buf_set_byte(b, 16517, 56) +
  buf_set_byte(b, 16518, 102) +
  buf_set_byte(b, 16519, 48) +
  buf_set_byte(b, 16520, 49) +
  buf_set_byte(b, 16521, 99) +
  buf_set_byte(b, 16522, 102) +
  buf_set_byte(b, 16523, 101) +
  buf_set_byte(b, 16524, 97) +
  buf_set_byte(b, 16525, 52) +
  buf_set_byte(b, 16526, 49) +
  buf_set_byte(b, 16527, 52) +
  buf_set_byte(b, 16528, 49) +
  buf_set_byte(b, 16529, 52) +
  buf_set_byte(b, 16530, 48) +
  buf_set_byte(b, 16531, 100) +
  buf_set_byte(b, 16532, 101) +
  buf_set_byte(b, 16533, 53) +
  buf_set_byte(b, 16534, 100) +
  buf_set_byte(b, 16535, 97) +
  buf_set_byte(b, 16536, 101) +
  buf_set_byte(b, 16537, 50) +
  buf_set_byte(b, 16538, 50) +
  buf_set_byte(b, 16539, 50) +
  buf_set_byte(b, 16540, 51) +
  buf_set_byte(b, 16541, 98) +
  buf_set_byte(b, 16542, 48) +
  buf_set_byte(b, 16543, 48) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_4(b:int) -> int =
  let z = buf_set_byte(b, 16544, 51) +
  buf_set_byte(b, 16545, 54) +
  buf_set_byte(b, 16546, 49) +
  buf_set_byte(b, 16547, 97) +
  buf_set_byte(b, 16548, 51) +
  buf_set_byte(b, 16549, 57) +
  buf_set_byte(b, 16550, 54) +
  buf_set_byte(b, 16551, 49) +
  buf_set_byte(b, 16552, 55) +
  buf_set_byte(b, 16553, 55) +
  buf_set_byte(b, 16554, 97) +
  buf_set_byte(b, 16555, 57) +
  buf_set_byte(b, 16556, 99) +
  buf_set_byte(b, 16557, 98) +
  buf_set_byte(b, 16558, 52) +
  buf_set_byte(b, 16559, 49) +
  buf_set_byte(b, 16560, 48) +
  buf_set_byte(b, 16561, 102) +
  buf_set_byte(b, 16562, 102) +
  buf_set_byte(b, 16563, 54) +
  buf_set_byte(b, 16564, 49) +
  buf_set_byte(b, 16565, 102) +
  buf_set_byte(b, 16566, 50) +
  buf_set_byte(b, 16567, 48) +
  buf_set_byte(b, 16568, 48) +
  buf_set_byte(b, 16569, 49) +
  buf_set_byte(b, 16570, 53) +
  buf_set_byte(b, 16571, 97) +
  buf_set_byte(b, 16572, 100) +
  buf_set_byte(b, 16573, 0) +
  buf_set_byte(b, 16574, 111) +
  buf_set_byte(b, 16575, 107) +
  buf_set_byte(b, 16576, 0) +
  buf_set_byte(b, 16577, 109) +
  buf_set_byte(b, 16578, 105) +
  buf_set_byte(b, 16579, 115) +
  buf_set_byte(b, 16580, 115) +
  buf_set_byte(b, 16581, 105) +
  buf_set_byte(b, 16582, 110) +
  buf_set_byte(b, 16583, 103) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_5(b:int) -> int =
  let z = buf_set_byte(b, 16584, 95) +
  buf_set_byte(b, 16585, 109) +
  buf_set_byte(b, 16586, 111) +
  buf_set_byte(b, 16587, 100) +
  buf_set_byte(b, 16588, 101) +
  buf_set_byte(b, 16589, 0) +
  buf_set_byte(b, 16590, 98) +
  buf_set_byte(b, 16591, 97) +
  buf_set_byte(b, 16592, 100) +
  buf_set_byte(b, 16593, 95) +
  buf_set_byte(b, 16594, 97) +
  buf_set_byte(b, 16595, 114) +
  buf_set_byte(b, 16596, 103) +
  buf_set_byte(b, 16597, 115) +
  buf_set_byte(b, 16598, 0) +
  buf_set_byte(b, 16599, 98) +
  buf_set_byte(b, 16600, 97) +
  buf_set_byte(b, 16601, 100) +
  buf_set_byte(b, 16602, 95) +
  buf_set_byte(b, 16603, 98) +
  buf_set_byte(b, 16604, 97) +
  buf_set_byte(b, 16605, 116) +
  buf_set_byte(b, 16606, 99) +
  buf_set_byte(b, 16607, 104) +
  buf_set_byte(b, 16608, 0) +
  buf_set_byte(b, 16609, 112) +
  buf_set_byte(b, 16610, 97) +
  buf_set_byte(b, 16611, 116) +
  buf_set_byte(b, 16612, 104) +
  buf_set_byte(b, 16613, 95) +
  buf_set_byte(b, 16614, 116) +
  buf_set_byte(b, 16615, 111) +
  buf_set_byte(b, 16616, 111) +
  buf_set_byte(b, 16617, 95) +
  buf_set_byte(b, 16618, 108) +
  buf_set_byte(b, 16619, 111) +
  buf_set_byte(b, 16620, 110) +
  buf_set_byte(b, 16621, 103) +
  buf_set_byte(b, 16622, 0) +
  buf_set_byte(b, 16623, 111) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_6(b:int) -> int =
  let z = buf_set_byte(b, 16624, 112) +
  buf_set_byte(b, 16625, 101) +
  buf_set_byte(b, 16626, 110) +
  buf_set_byte(b, 16627, 95) +
  buf_set_byte(b, 16628, 102) +
  buf_set_byte(b, 16629, 97) +
  buf_set_byte(b, 16630, 105) +
  buf_set_byte(b, 16631, 108) +
  buf_set_byte(b, 16632, 101) +
  buf_set_byte(b, 16633, 100) +
  buf_set_byte(b, 16634, 0) +
  buf_set_byte(b, 16635, 102) +
  buf_set_byte(b, 16636, 115) +
  buf_set_byte(b, 16637, 116) +
  buf_set_byte(b, 16638, 97) +
  buf_set_byte(b, 16639, 116) +
  buf_set_byte(b, 16640, 95) +
  buf_set_byte(b, 16641, 102) +
  buf_set_byte(b, 16642, 97) +
  buf_set_byte(b, 16643, 105) +
  buf_set_byte(b, 16644, 108) +
  buf_set_byte(b, 16645, 101) +
  buf_set_byte(b, 16646, 100) +
  buf_set_byte(b, 16647, 0) +
  buf_set_byte(b, 16648, 110) +
  buf_set_byte(b, 16649, 111) +
  buf_set_byte(b, 16650, 116) +
  buf_set_byte(b, 16651, 95) +
  buf_set_byte(b, 16652, 114) +
  buf_set_byte(b, 16653, 101) +
  buf_set_byte(b, 16654, 103) +
  buf_set_byte(b, 16655, 117) +
  buf_set_byte(b, 16656, 108) +
  buf_set_byte(b, 16657, 97) +
  buf_set_byte(b, 16658, 114) +
  buf_set_byte(b, 16659, 95) +
  buf_set_byte(b, 16660, 102) +
  buf_set_byte(b, 16661, 105) +
  buf_set_byte(b, 16662, 108) +
  buf_set_byte(b, 16663, 101) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_7(b:int) -> int =
  let z = buf_set_byte(b, 16664, 0) +
  buf_set_byte(b, 16665, 110) +
  buf_set_byte(b, 16666, 111) +
  buf_set_byte(b, 16667, 116) +
  buf_set_byte(b, 16668, 95) +
  buf_set_byte(b, 16669, 101) +
  buf_set_byte(b, 16670, 120) +
  buf_set_byte(b, 16671, 101) +
  buf_set_byte(b, 16672, 99) +
  buf_set_byte(b, 16673, 117) +
  buf_set_byte(b, 16674, 116) +
  buf_set_byte(b, 16675, 97) +
  buf_set_byte(b, 16676, 98) +
  buf_set_byte(b, 16677, 108) +
  buf_set_byte(b, 16678, 101) +
  buf_set_byte(b, 16679, 0) +
  buf_set_byte(b, 16680, 115) +
  buf_set_byte(b, 16681, 105) +
  buf_set_byte(b, 16682, 122) +
  buf_set_byte(b, 16683, 101) +
  buf_set_byte(b, 16684, 95) +
  buf_set_byte(b, 16685, 111) +
  buf_set_byte(b, 16686, 117) +
  buf_set_byte(b, 16687, 116) +
  buf_set_byte(b, 16688, 95) +
  buf_set_byte(b, 16689, 111) +
  buf_set_byte(b, 16690, 102) +
  buf_set_byte(b, 16691, 95) +
  buf_set_byte(b, 16692, 114) +
  buf_set_byte(b, 16693, 97) +
  buf_set_byte(b, 16694, 110) +
  buf_set_byte(b, 16695, 103) +
  buf_set_byte(b, 16696, 101) +
  buf_set_byte(b, 16697, 0) +
  buf_set_byte(b, 16698, 114) +
  buf_set_byte(b, 16699, 101) +
  buf_set_byte(b, 16700, 97) +
  buf_set_byte(b, 16701, 100) +
  buf_set_byte(b, 16702, 95) +
  buf_set_byte(b, 16703, 102) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_8(b:int) -> int =
  let z = buf_set_byte(b, 16704, 97) +
  buf_set_byte(b, 16705, 105) +
  buf_set_byte(b, 16706, 108) +
  buf_set_byte(b, 16707, 101) +
  buf_set_byte(b, 16708, 100) +
  buf_set_byte(b, 16709, 0) +
  buf_set_byte(b, 16710, 110) +
  buf_set_byte(b, 16711, 111) +
  buf_set_byte(b, 16712, 116) +
  buf_set_byte(b, 16713, 95) +
  buf_set_byte(b, 16714, 122) +
  buf_set_byte(b, 16715, 101) +
  buf_set_byte(b, 16716, 114) +
  buf_set_byte(b, 16717, 111) +
  buf_set_byte(b, 16718, 95) +
  buf_set_byte(b, 16719, 108) +
  buf_set_byte(b, 16720, 105) +
  buf_set_byte(b, 16721, 98) +
  buf_set_byte(b, 16722, 99) +
  buf_set_byte(b, 16723, 95) +
  buf_set_byte(b, 16724, 101) +
  buf_set_byte(b, 16725, 108) +
  buf_set_byte(b, 16726, 102) +
  buf_set_byte(b, 16727, 54) +
  buf_set_byte(b, 16728, 52) +
  buf_set_byte(b, 16729, 0) +
  buf_set_byte(b, 16730, 115) +
  buf_set_byte(b, 16731, 104) +
  buf_set_byte(b, 16732, 97) +
  buf_set_byte(b, 16733, 50) +
  buf_set_byte(b, 16734, 53) +
  buf_set_byte(b, 16735, 54) +
  buf_set_byte(b, 16736, 95) +
  buf_set_byte(b, 16737, 109) +
  buf_set_byte(b, 16738, 105) +
  buf_set_byte(b, 16739, 115) +
  buf_set_byte(b, 16740, 109) +
  buf_set_byte(b, 16741, 97) +
  buf_set_byte(b, 16742, 116) +
  buf_set_byte(b, 16743, 99) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_9(b:int) -> int =
  let z = buf_set_byte(b, 16744, 104) +
  buf_set_byte(b, 16745, 0) +
  buf_set_byte(b, 16746, 112) +
  buf_set_byte(b, 16747, 105) +
  buf_set_byte(b, 16748, 112) +
  buf_set_byte(b, 16749, 101) +
  buf_set_byte(b, 16750, 95) +
  buf_set_byte(b, 16751, 102) +
  buf_set_byte(b, 16752, 97) +
  buf_set_byte(b, 16753, 105) +
  buf_set_byte(b, 16754, 108) +
  buf_set_byte(b, 16755, 101) +
  buf_set_byte(b, 16756, 100) +
  buf_set_byte(b, 16757, 0) +
  buf_set_byte(b, 16758, 102) +
  buf_set_byte(b, 16759, 111) +
  buf_set_byte(b, 16760, 114) +
  buf_set_byte(b, 16761, 107) +
  buf_set_byte(b, 16762, 95) +
  buf_set_byte(b, 16763, 102) +
  buf_set_byte(b, 16764, 97) +
  buf_set_byte(b, 16765, 105) +
  buf_set_byte(b, 16766, 108) +
  buf_set_byte(b, 16767, 101) +
  buf_set_byte(b, 16768, 100) +
  buf_set_byte(b, 16769, 0) +
  buf_set_byte(b, 16770, 119) +
  buf_set_byte(b, 16771, 97) +
  buf_set_byte(b, 16772, 105) +
  buf_set_byte(b, 16773, 116) +
  buf_set_byte(b, 16774, 52) +
  buf_set_byte(b, 16775, 95) +
  buf_set_byte(b, 16776, 102) +
  buf_set_byte(b, 16777, 97) +
  buf_set_byte(b, 16778, 105) +
  buf_set_byte(b, 16779, 108) +
  buf_set_byte(b, 16780, 101) +
  buf_set_byte(b, 16781, 100) +
  buf_set_byte(b, 16782, 0) +
  buf_set_byte(b, 16783, 101) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_10(b:int) -> int =
  let z = buf_set_byte(b, 16784, 120) +
  buf_set_byte(b, 16785, 101) +
  buf_set_byte(b, 16786, 99) +
  buf_set_byte(b, 16787, 95) +
  buf_set_byte(b, 16788, 110) +
  buf_set_byte(b, 16789, 111) +
  buf_set_byte(b, 16790, 110) +
  buf_set_byte(b, 16791, 122) +
  buf_set_byte(b, 16792, 101) +
  buf_set_byte(b, 16793, 114) +
  buf_set_byte(b, 16794, 111) +
  buf_set_byte(b, 16795, 0) +
  buf_set_byte(b, 16796, 115) +
  buf_set_byte(b, 16797, 101) +
  buf_set_byte(b, 16798, 108) +
  buf_set_byte(b, 16799, 102) +
  buf_set_byte(b, 16800, 116) +
  buf_set_byte(b, 16801, 101) +
  buf_set_byte(b, 16802, 115) +
  buf_set_byte(b, 16803, 116) +
  buf_set_byte(b, 16804, 95) +
  buf_set_byte(b, 16805, 102) +
  buf_set_byte(b, 16806, 97) +
  buf_set_byte(b, 16807, 105) +
  buf_set_byte(b, 16808, 108) +
  buf_set_byte(b, 16809, 101) +
  buf_set_byte(b, 16810, 100) +
  buf_set_byte(b, 16811, 0) +
  buf_set_byte(b, 16812, 123) +
  buf_set_byte(b, 16813, 34) +
  buf_set_byte(b, 16814, 111) +
  buf_set_byte(b, 16815, 107) +
  buf_set_byte(b, 16816, 34) +
  buf_set_byte(b, 16817, 58) +
  buf_set_byte(b, 16818, 102) +
  buf_set_byte(b, 16819, 97) +
  buf_set_byte(b, 16820, 108) +
  buf_set_byte(b, 16821, 115) +
  buf_set_byte(b, 16822, 101) +
  buf_set_byte(b, 16823, 44) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_11(b:int) -> int =
  let z = buf_set_byte(b, 16824, 34) +
  buf_set_byte(b, 16825, 114) +
  buf_set_byte(b, 16826, 101) +
  buf_set_byte(b, 16827, 97) +
  buf_set_byte(b, 16828, 115) +
  buf_set_byte(b, 16829, 111) +
  buf_set_byte(b, 16830, 110) +
  buf_set_byte(b, 16831, 34) +
  buf_set_byte(b, 16832, 58) +
  buf_set_byte(b, 16833, 34) +
  buf_set_byte(b, 16834, 109) +
  buf_set_byte(b, 16835, 105) +
  buf_set_byte(b, 16836, 115) +
  buf_set_byte(b, 16837, 115) +
  buf_set_byte(b, 16838, 105) +
  buf_set_byte(b, 16839, 110) +
  buf_set_byte(b, 16840, 103) +
  buf_set_byte(b, 16841, 95) +
  buf_set_byte(b, 16842, 109) +
  buf_set_byte(b, 16843, 111) +
  buf_set_byte(b, 16844, 100) +
  buf_set_byte(b, 16845, 101) +
  buf_set_byte(b, 16846, 34) +
  buf_set_byte(b, 16847, 125) +
  buf_set_byte(b, 16848, 10) +
  buf_set_byte(b, 16849, 0) +
  buf_set_byte(b, 16850, 123) +
  buf_set_byte(b, 16851, 34) +
  buf_set_byte(b, 16852, 111) +
  buf_set_byte(b, 16853, 107) +
  buf_set_byte(b, 16854, 34) +
  buf_set_byte(b, 16855, 58) +
  buf_set_byte(b, 16856, 102) +
  buf_set_byte(b, 16857, 97) +
  buf_set_byte(b, 16858, 108) +
  buf_set_byte(b, 16859, 115) +
  buf_set_byte(b, 16860, 101) +
  buf_set_byte(b, 16861, 44) +
  buf_set_byte(b, 16862, 34) +
  buf_set_byte(b, 16863, 114) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_12(b:int) -> int =
  let z = buf_set_byte(b, 16864, 101) +
  buf_set_byte(b, 16865, 97) +
  buf_set_byte(b, 16866, 115) +
  buf_set_byte(b, 16867, 111) +
  buf_set_byte(b, 16868, 110) +
  buf_set_byte(b, 16869, 34) +
  buf_set_byte(b, 16870, 58) +
  buf_set_byte(b, 16871, 34) +
  buf_set_byte(b, 16872, 98) +
  buf_set_byte(b, 16873, 97) +
  buf_set_byte(b, 16874, 100) +
  buf_set_byte(b, 16875, 95) +
  buf_set_byte(b, 16876, 97) +
  buf_set_byte(b, 16877, 114) +
  buf_set_byte(b, 16878, 103) +
  buf_set_byte(b, 16879, 115) +
  buf_set_byte(b, 16880, 34) +
  buf_set_byte(b, 16881, 125) +
  buf_set_byte(b, 16882, 10) +
  buf_set_byte(b, 16883, 0) +
  buf_set_byte(b, 16884, 123) +
  buf_set_byte(b, 16885, 34) +
  buf_set_byte(b, 16886, 111) +
  buf_set_byte(b, 16887, 107) +
  buf_set_byte(b, 16888, 34) +
  buf_set_byte(b, 16889, 58) +
  buf_set_byte(b, 16890, 102) +
  buf_set_byte(b, 16891, 97) +
  buf_set_byte(b, 16892, 108) +
  buf_set_byte(b, 16893, 115) +
  buf_set_byte(b, 16894, 101) +
  buf_set_byte(b, 16895, 44) +
  buf_set_byte(b, 16896, 34) +
  buf_set_byte(b, 16897, 114) +
  buf_set_byte(b, 16898, 101) +
  buf_set_byte(b, 16899, 97) +
  buf_set_byte(b, 16900, 115) +
  buf_set_byte(b, 16901, 111) +
  buf_set_byte(b, 16902, 110) +
  buf_set_byte(b, 16903, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_13(b:int) -> int =
  let z = buf_set_byte(b, 16904, 58) +
  buf_set_byte(b, 16905, 34) +
  buf_set_byte(b, 16906, 98) +
  buf_set_byte(b, 16907, 97) +
  buf_set_byte(b, 16908, 100) +
  buf_set_byte(b, 16909, 95) +
  buf_set_byte(b, 16910, 98) +
  buf_set_byte(b, 16911, 97) +
  buf_set_byte(b, 16912, 116) +
  buf_set_byte(b, 16913, 99) +
  buf_set_byte(b, 16914, 104) +
  buf_set_byte(b, 16915, 34) +
  buf_set_byte(b, 16916, 125) +
  buf_set_byte(b, 16917, 10) +
  buf_set_byte(b, 16918, 0) +
  buf_set_byte(b, 16919, 123) +
  buf_set_byte(b, 16920, 34) +
  buf_set_byte(b, 16921, 111) +
  buf_set_byte(b, 16922, 107) +
  buf_set_byte(b, 16923, 34) +
  buf_set_byte(b, 16924, 58) +
  buf_set_byte(b, 16925, 116) +
  buf_set_byte(b, 16926, 114) +
  buf_set_byte(b, 16927, 117) +
  buf_set_byte(b, 16928, 101) +
  buf_set_byte(b, 16929, 44) +
  buf_set_byte(b, 16930, 34) +
  buf_set_byte(b, 16931, 109) +
  buf_set_byte(b, 16932, 111) +
  buf_set_byte(b, 16933, 100) +
  buf_set_byte(b, 16934, 101) +
  buf_set_byte(b, 16935, 34) +
  buf_set_byte(b, 16936, 58) +
  buf_set_byte(b, 16937, 34) +
  buf_set_byte(b, 16938, 115) +
  buf_set_byte(b, 16939, 101) +
  buf_set_byte(b, 16940, 108) +
  buf_set_byte(b, 16941, 102) +
  buf_set_byte(b, 16942, 116) +
  buf_set_byte(b, 16943, 101) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_14(b:int) -> int =
  let z = buf_set_byte(b, 16944, 115) +
  buf_set_byte(b, 16945, 116) +
  buf_set_byte(b, 16946, 34) +
  buf_set_byte(b, 16947, 44) +
  buf_set_byte(b, 16948, 34) +
  buf_set_byte(b, 16949, 98) +
  buf_set_byte(b, 16950, 97) +
  buf_set_byte(b, 16951, 116) +
  buf_set_byte(b, 16952, 99) +
  buf_set_byte(b, 16953, 104) +
  buf_set_byte(b, 16954, 101) +
  buf_set_byte(b, 16955, 115) +
  buf_set_byte(b, 16956, 34) +
  buf_set_byte(b, 16957, 58) +
  buf_set_byte(b, 16958, 51) +
  buf_set_byte(b, 16959, 51) +
  buf_set_byte(b, 16960, 44) +
  buf_set_byte(b, 16961, 34) +
  buf_set_byte(b, 16962, 115) +
  buf_set_byte(b, 16963, 104) +
  buf_set_byte(b, 16964, 97) +
  buf_set_byte(b, 16965, 50) +
  buf_set_byte(b, 16966, 53) +
  buf_set_byte(b, 16967, 54) +
  buf_set_byte(b, 16968, 95) +
  buf_set_byte(b, 16969, 107) +
  buf_set_byte(b, 16970, 97) +
  buf_set_byte(b, 16971, 116) +
  buf_set_byte(b, 16972, 34) +
  buf_set_byte(b, 16973, 58) +
  buf_set_byte(b, 16974, 34) +
  buf_set_byte(b, 16975, 111) +
  buf_set_byte(b, 16976, 107) +
  buf_set_byte(b, 16977, 34) +
  buf_set_byte(b, 16978, 44) +
  buf_set_byte(b, 16979, 34) +
  buf_set_byte(b, 16980, 101) +
  buf_set_byte(b, 16981, 108) +
  buf_set_byte(b, 16982, 102) +
  buf_set_byte(b, 16983, 95) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_15(b:int) -> int =
  let z = buf_set_byte(b, 16984, 110) +
  buf_set_byte(b, 16985, 101) +
  buf_set_byte(b, 16986, 103) +
  buf_set_byte(b, 16987, 34) +
  buf_set_byte(b, 16988, 58) +
  buf_set_byte(b, 16989, 34) +
  buf_set_byte(b, 16990, 111) +
  buf_set_byte(b, 16991, 107) +
  buf_set_byte(b, 16992, 34) +
  buf_set_byte(b, 16993, 125) +
  buf_set_byte(b, 16994, 10) +
  buf_set_byte(b, 16995, 0) +
  buf_set_byte(b, 16996, 123) +
  buf_set_byte(b, 16997, 34) +
  buf_set_byte(b, 16998, 111) +
  buf_set_byte(b, 16999, 107) +
  buf_set_byte(b, 17000, 34) +
  buf_set_byte(b, 17001, 58) +
  buf_set_byte(b, 17002, 102) +
  buf_set_byte(b, 17003, 97) +
  buf_set_byte(b, 17004, 108) +
  buf_set_byte(b, 17005, 115) +
  buf_set_byte(b, 17006, 101) +
  buf_set_byte(b, 17007, 44) +
  buf_set_byte(b, 17008, 34) +
  buf_set_byte(b, 17009, 109) +
  buf_set_byte(b, 17010, 111) +
  buf_set_byte(b, 17011, 100) +
  buf_set_byte(b, 17012, 101) +
  buf_set_byte(b, 17013, 34) +
  buf_set_byte(b, 17014, 58) +
  buf_set_byte(b, 17015, 34) +
  buf_set_byte(b, 17016, 115) +
  buf_set_byte(b, 17017, 101) +
  buf_set_byte(b, 17018, 108) +
  buf_set_byte(b, 17019, 102) +
  buf_set_byte(b, 17020, 116) +
  buf_set_byte(b, 17021, 101) +
  buf_set_byte(b, 17022, 115) +
  buf_set_byte(b, 17023, 116) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_16(b:int) -> int =
  let z = buf_set_byte(b, 17024, 34) +
  buf_set_byte(b, 17025, 44) +
  buf_set_byte(b, 17026, 34) +
  buf_set_byte(b, 17027, 114) +
  buf_set_byte(b, 17028, 101) +
  buf_set_byte(b, 17029, 97) +
  buf_set_byte(b, 17030, 115) +
  buf_set_byte(b, 17031, 111) +
  buf_set_byte(b, 17032, 110) +
  buf_set_byte(b, 17033, 34) +
  buf_set_byte(b, 17034, 58) +
  buf_set_byte(b, 17035, 34) +
  buf_set_byte(b, 17036, 115) +
  buf_set_byte(b, 17037, 101) +
  buf_set_byte(b, 17038, 108) +
  buf_set_byte(b, 17039, 102) +
  buf_set_byte(b, 17040, 116) +
  buf_set_byte(b, 17041, 101) +
  buf_set_byte(b, 17042, 115) +
  buf_set_byte(b, 17043, 116) +
  buf_set_byte(b, 17044, 95) +
  buf_set_byte(b, 17045, 102) +
  buf_set_byte(b, 17046, 97) +
  buf_set_byte(b, 17047, 105) +
  buf_set_byte(b, 17048, 108) +
  buf_set_byte(b, 17049, 101) +
  buf_set_byte(b, 17050, 100) +
  buf_set_byte(b, 17051, 34) +
  buf_set_byte(b, 17052, 125) +
  buf_set_byte(b, 17053, 10) +
  buf_set_byte(b, 17054, 0) +
  buf_set_byte(b, 17055, 123) +
  buf_set_byte(b, 17056, 34) +
  buf_set_byte(b, 17057, 111) +
  buf_set_byte(b, 17058, 107) +
  buf_set_byte(b, 17059, 34) +
  buf_set_byte(b, 17060, 58) +
  buf_set_byte(b, 17061, 0) +
  buf_set_byte(b, 17062, 116) +
  buf_set_byte(b, 17063, 114) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_17(b:int) -> int =
  let z = buf_set_byte(b, 17064, 117) +
  buf_set_byte(b, 17065, 101) +
  buf_set_byte(b, 17066, 0) +
  buf_set_byte(b, 17067, 102) +
  buf_set_byte(b, 17068, 97) +
  buf_set_byte(b, 17069, 108) +
  buf_set_byte(b, 17070, 115) +
  buf_set_byte(b, 17071, 101) +
  buf_set_byte(b, 17072, 0) +
  buf_set_byte(b, 17073, 44) +
  buf_set_byte(b, 17074, 34) +
  buf_set_byte(b, 17075, 114) +
  buf_set_byte(b, 17076, 101) +
  buf_set_byte(b, 17077, 97) +
  buf_set_byte(b, 17078, 115) +
  buf_set_byte(b, 17079, 111) +
  buf_set_byte(b, 17080, 110) +
  buf_set_byte(b, 17081, 34) +
  buf_set_byte(b, 17082, 58) +
  buf_set_byte(b, 17083, 34) +
  buf_set_byte(b, 17084, 0) +
  buf_set_byte(b, 17085, 34) +
  buf_set_byte(b, 17086, 125) +
  buf_set_byte(b, 17087, 10) +
  buf_set_byte(b, 17088, 0) +
  buf_set_byte(b, 17089, 123) +
  buf_set_byte(b, 17090, 34) +
  buf_set_byte(b, 17091, 111) +
  buf_set_byte(b, 17092, 107) +
  buf_set_byte(b, 17093, 34) +
  buf_set_byte(b, 17094, 58) +
  buf_set_byte(b, 17095, 0) +
  buf_set_byte(b, 17096, 44) +
  buf_set_byte(b, 17097, 34) +
  buf_set_byte(b, 17098, 98) +
  buf_set_byte(b, 17099, 97) +
  buf_set_byte(b, 17100, 116) +
  buf_set_byte(b, 17101, 99) +
  buf_set_byte(b, 17102, 104) +
  buf_set_byte(b, 17103, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_18(b:int) -> int =
  let z = buf_set_byte(b, 17104, 58) +
  buf_set_byte(b, 17105, 0) +
  buf_set_byte(b, 17106, 44) +
  buf_set_byte(b, 17107, 34) +
  buf_set_byte(b, 17108, 114) +
  buf_set_byte(b, 17109, 101) +
  buf_set_byte(b, 17110, 97) +
  buf_set_byte(b, 17111, 115) +
  buf_set_byte(b, 17112, 111) +
  buf_set_byte(b, 17113, 110) +
  buf_set_byte(b, 17114, 34) +
  buf_set_byte(b, 17115, 58) +
  buf_set_byte(b, 17116, 34) +
  buf_set_byte(b, 17117, 0) +
  buf_set_byte(b, 17118, 123) +
  buf_set_byte(b, 17119, 34) +
  buf_set_byte(b, 17120, 111) +
  buf_set_byte(b, 17121, 107) +
  buf_set_byte(b, 17122, 34) +
  buf_set_byte(b, 17123, 58) +
  buf_set_byte(b, 17124, 0) +
  buf_set_byte(b, 17125, 44) +
  buf_set_byte(b, 17126, 34) +
  buf_set_byte(b, 17127, 116) +
  buf_set_byte(b, 17128, 111) +
  buf_set_byte(b, 17129, 116) +
  buf_set_byte(b, 17130, 97) +
  buf_set_byte(b, 17131, 108) +
  buf_set_byte(b, 17132, 34) +
  buf_set_byte(b, 17133, 58) +
  buf_set_byte(b, 17134, 51) +
  buf_set_byte(b, 17135, 51) +
  buf_set_byte(b, 17136, 44) +
  buf_set_byte(b, 17137, 34) +
  buf_set_byte(b, 17138, 112) +
  buf_set_byte(b, 17139, 97) +
  buf_set_byte(b, 17140, 115) +
  buf_set_byte(b, 17141, 115) +
  buf_set_byte(b, 17142, 101) +
  buf_set_byte(b, 17143, 100) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_19(b:int) -> int =
  let z = buf_set_byte(b, 17144, 34) +
  buf_set_byte(b, 17145, 58) +
  buf_set_byte(b, 17146, 0) +
  buf_set_byte(b, 17147, 44) +
  buf_set_byte(b, 17148, 34) +
  buf_set_byte(b, 17149, 102) +
  buf_set_byte(b, 17150, 97) +
  buf_set_byte(b, 17151, 105) +
  buf_set_byte(b, 17152, 108) +
  buf_set_byte(b, 17153, 101) +
  buf_set_byte(b, 17154, 100) +
  buf_set_byte(b, 17155, 34) +
  buf_set_byte(b, 17156, 58) +
  buf_set_byte(b, 17157, 0) +
  buf_set_byte(b, 17158, 44) +
  buf_set_byte(b, 17159, 34) +
  buf_set_byte(b, 17160, 102) +
  buf_set_byte(b, 17161, 105) +
  buf_set_byte(b, 17162, 114) +
  buf_set_byte(b, 17163, 115) +
  buf_set_byte(b, 17164, 116) +
  buf_set_byte(b, 17165, 95) +
  buf_set_byte(b, 17166, 102) +
  buf_set_byte(b, 17167, 97) +
  buf_set_byte(b, 17168, 105) +
  buf_set_byte(b, 17169, 108) +
  buf_set_byte(b, 17170, 95) +
  buf_set_byte(b, 17171, 98) +
  buf_set_byte(b, 17172, 97) +
  buf_set_byte(b, 17173, 116) +
  buf_set_byte(b, 17174, 99) +
  buf_set_byte(b, 17175, 104) +
  buf_set_byte(b, 17176, 34) +
  buf_set_byte(b, 17177, 58) +
  buf_set_byte(b, 17178, 0) +
  buf_set_byte(b, 17179, 44) +
  buf_set_byte(b, 17180, 34) +
  buf_set_byte(b, 17181, 114) +
  buf_set_byte(b, 17182, 101) +
  buf_set_byte(b, 17183, 97) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_20(b:int) -> int =
  let z = buf_set_byte(b, 17184, 115) +
  buf_set_byte(b, 17185, 111) +
  buf_set_byte(b, 17186, 110) +
  buf_set_byte(b, 17187, 34) +
  buf_set_byte(b, 17188, 58) +
  buf_set_byte(b, 17189, 34) +
  buf_set_byte(b, 17190, 0) +
  buf_set_byte(b, 17191, 125) +
  buf_set_byte(b, 17192, 10) +
  buf_set_byte(b, 17193, 0) +
  buf_set_byte(b, 24576, 110) +
  buf_set_byte(b, 24577, 97) +
  buf_set_byte(b, 24578, 116) +
  buf_set_byte(b, 24579, 105) +
  buf_set_byte(b, 24580, 118) +
  buf_set_byte(b, 24581, 101) +
  buf_set_byte(b, 24582, 95) +
  buf_set_byte(b, 24583, 100) +
  buf_set_byte(b, 24584, 105) +
  buf_set_byte(b, 24585, 102) +
  buf_set_byte(b, 24586, 102) +
  buf_set_byte(b, 24587, 101) +
  buf_set_byte(b, 24588, 114) +
  buf_set_byte(b, 24589, 101) +
  buf_set_byte(b, 24590, 110) +
  buf_set_byte(b, 24591, 99) +
  buf_set_byte(b, 24592, 101) +
  buf_set_byte(b, 24593, 95) +
  buf_set_byte(b, 24594, 115) +
  buf_set_byte(b, 24595, 99) +
  buf_set_byte(b, 24596, 104) +
  buf_set_byte(b, 24597, 101) +
  buf_set_byte(b, 24598, 100) +
  buf_set_byte(b, 24599, 117) +
  buf_set_byte(b, 24600, 108) +
  buf_set_byte(b, 24601, 101) +
  buf_set_byte(b, 24602, 46) +
  buf_set_byte(b, 24603, 101) +
  buf_set_byte(b, 24604, 108) +
  buf_set_byte(b, 24605, 102) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_21(b:int) -> int =
  let z = buf_set_byte(b, 24606, 0) +
  buf_set_byte(b, 24607, 98) +
  buf_set_byte(b, 24608, 97) +
  buf_set_byte(b, 24609, 116) +
  buf_set_byte(b, 24610, 99) +
  buf_set_byte(b, 24611, 104) +
  buf_set_byte(b, 24612, 50) +
  buf_set_byte(b, 24613, 47) +
  buf_set_byte(b, 24614, 110) +
  buf_set_byte(b, 24615, 97) +
  buf_set_byte(b, 24616, 116) +
  buf_set_byte(b, 24617, 105) +
  buf_set_byte(b, 24618, 118) +
  buf_set_byte(b, 24619, 101) +
  buf_set_byte(b, 24620, 95) +
  buf_set_byte(b, 24621, 99) +
  buf_set_byte(b, 24622, 111) +
  buf_set_byte(b, 24623, 110) +
  buf_set_byte(b, 24624, 116) +
  buf_set_byte(b, 24625, 101) +
  buf_set_byte(b, 24626, 120) +
  buf_set_byte(b, 24627, 116) +
  buf_set_byte(b, 24628, 95) +
  buf_set_byte(b, 24629, 109) +
  buf_set_byte(b, 24630, 101) +
  buf_set_byte(b, 24631, 109) +
  buf_set_byte(b, 24632, 98) +
  buf_set_byte(b, 24633, 101) +
  buf_set_byte(b, 24634, 114) +
  buf_set_byte(b, 24635, 115) +
  buf_set_byte(b, 24636, 104) +
  buf_set_byte(b, 24637, 105) +
  buf_set_byte(b, 24638, 112) +
  buf_set_byte(b, 24639, 95) +
  buf_set_byte(b, 24640, 103) +
  buf_set_byte(b, 24641, 97) +
  buf_set_byte(b, 24642, 116) +
  buf_set_byte(b, 24643, 101) +
  buf_set_byte(b, 24644, 46) +
  buf_set_byte(b, 24645, 101) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_22(b:int) -> int =
  let z = buf_set_byte(b, 24646, 108) +
  buf_set_byte(b, 24647, 102) +
  buf_set_byte(b, 24648, 0) +
  buf_set_byte(b, 24649, 98) +
  buf_set_byte(b, 24650, 97) +
  buf_set_byte(b, 24651, 116) +
  buf_set_byte(b, 24652, 99) +
  buf_set_byte(b, 24653, 104) +
  buf_set_byte(b, 24654, 51) +
  buf_set_byte(b, 24655, 47) +
  buf_set_byte(b, 24656, 110) +
  buf_set_byte(b, 24657, 97) +
  buf_set_byte(b, 24658, 116) +
  buf_set_byte(b, 24659, 105) +
  buf_set_byte(b, 24660, 118) +
  buf_set_byte(b, 24661, 101) +
  buf_set_byte(b, 24662, 95) +
  buf_set_byte(b, 24663, 99) +
  buf_set_byte(b, 24664, 111) +
  buf_set_byte(b, 24665, 108) +
  buf_set_byte(b, 24666, 108) +
  buf_set_byte(b, 24667, 101) +
  buf_set_byte(b, 24668, 99) +
  buf_set_byte(b, 24669, 116) +
  buf_set_byte(b, 24670, 105) +
  buf_set_byte(b, 24671, 111) +
  buf_set_byte(b, 24672, 110) +
  buf_set_byte(b, 24673, 95) +
  buf_set_byte(b, 24674, 108) +
  buf_set_byte(b, 24675, 101) +
  buf_set_byte(b, 24676, 109) +
  buf_set_byte(b, 24677, 109) +
  buf_set_byte(b, 24678, 97) +
  buf_set_byte(b, 24679, 95) +
  buf_set_byte(b, 24680, 103) +
  buf_set_byte(b, 24681, 97) +
  buf_set_byte(b, 24682, 116) +
  buf_set_byte(b, 24683, 101) +
  buf_set_byte(b, 24684, 46) +
  buf_set_byte(b, 24685, 101) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_23(b:int) -> int =
  let z = buf_set_byte(b, 24686, 108) +
  buf_set_byte(b, 24687, 102) +
  buf_set_byte(b, 24688, 0) +
  buf_set_byte(b, 24689, 98) +
  buf_set_byte(b, 24690, 97) +
  buf_set_byte(b, 24691, 116) +
  buf_set_byte(b, 24692, 99) +
  buf_set_byte(b, 24693, 104) +
  buf_set_byte(b, 24694, 52) +
  buf_set_byte(b, 24695, 47) +
  buf_set_byte(b, 24696, 110) +
  buf_set_byte(b, 24697, 97) +
  buf_set_byte(b, 24698, 116) +
  buf_set_byte(b, 24699, 105) +
  buf_set_byte(b, 24700, 118) +
  buf_set_byte(b, 24701, 101) +
  buf_set_byte(b, 24702, 95) +
  buf_set_byte(b, 24703, 102) +
  buf_set_byte(b, 24704, 111) +
  buf_set_byte(b, 24705, 114) +
  buf_set_byte(b, 24706, 109) +
  buf_set_byte(b, 24707, 117) +
  buf_set_byte(b, 24708, 108) +
  buf_set_byte(b, 24709, 97) +
  buf_set_byte(b, 24710, 95) +
  buf_set_byte(b, 24711, 108) +
  buf_set_byte(b, 24712, 97) +
  buf_set_byte(b, 24713, 119) +
  buf_set_byte(b, 24714, 115) +
  buf_set_byte(b, 24715, 95) +
  buf_set_byte(b, 24716, 103) +
  buf_set_byte(b, 24717, 97) +
  buf_set_byte(b, 24718, 116) +
  buf_set_byte(b, 24719, 101) +
  buf_set_byte(b, 24720, 46) +
  buf_set_byte(b, 24721, 101) +
  buf_set_byte(b, 24722, 108) +
  buf_set_byte(b, 24723, 102) +
  buf_set_byte(b, 24724, 0) +
  buf_set_byte(b, 24725, 98) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_24(b:int) -> int =
  let z = buf_set_byte(b, 24726, 97) +
  buf_set_byte(b, 24727, 116) +
  buf_set_byte(b, 24728, 99) +
  buf_set_byte(b, 24729, 104) +
  buf_set_byte(b, 24730, 53) +
  buf_set_byte(b, 24731, 47) +
  buf_set_byte(b, 24732, 110) +
  buf_set_byte(b, 24733, 97) +
  buf_set_byte(b, 24734, 116) +
  buf_set_byte(b, 24735, 105) +
  buf_set_byte(b, 24736, 118) +
  buf_set_byte(b, 24737, 101) +
  buf_set_byte(b, 24738, 95) +
  buf_set_byte(b, 24739, 108) +
  buf_set_byte(b, 24740, 105) +
  buf_set_byte(b, 24741, 110) +
  buf_set_byte(b, 24742, 101) +
  buf_set_byte(b, 24743, 97) +
  buf_set_byte(b, 24744, 114) +
  buf_set_byte(b, 24745, 95) +
  buf_set_byte(b, 24746, 98) +
  buf_set_byte(b, 24747, 111) +
  buf_set_byte(b, 24748, 117) +
  buf_set_byte(b, 24749, 110) +
  buf_set_byte(b, 24750, 100) +
  buf_set_byte(b, 24751, 97) +
  buf_set_byte(b, 24752, 114) +
  buf_set_byte(b, 24753, 121) +
  buf_set_byte(b, 24754, 95) +
  buf_set_byte(b, 24755, 103) +
  buf_set_byte(b, 24756, 97) +
  buf_set_byte(b, 24757, 116) +
  buf_set_byte(b, 24758, 101) +
  buf_set_byte(b, 24759, 46) +
  buf_set_byte(b, 24760, 101) +
  buf_set_byte(b, 24761, 108) +
  buf_set_byte(b, 24762, 102) +
  buf_set_byte(b, 24763, 0) +
  buf_set_byte(b, 24764, 98) +
  buf_set_byte(b, 24765, 97) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_25(b:int) -> int =
  let z = buf_set_byte(b, 24766, 116) +
  buf_set_byte(b, 24767, 99) +
  buf_set_byte(b, 24768, 104) +
  buf_set_byte(b, 24769, 54) +
  buf_set_byte(b, 24770, 47) +
  buf_set_byte(b, 24771, 110) +
  buf_set_byte(b, 24772, 97) +
  buf_set_byte(b, 24773, 116) +
  buf_set_byte(b, 24774, 105) +
  buf_set_byte(b, 24775, 118) +
  buf_set_byte(b, 24776, 101) +
  buf_set_byte(b, 24777, 95) +
  buf_set_byte(b, 24778, 97) +
  buf_set_byte(b, 24779, 115) +
  buf_set_byte(b, 24780, 99) +
  buf_set_byte(b, 24781, 105) +
  buf_set_byte(b, 24782, 105) +
  buf_set_byte(b, 24783, 95) +
  buf_set_byte(b, 24784, 108) +
  buf_set_byte(b, 24785, 111) +
  buf_set_byte(b, 24786, 119) +
  buf_set_byte(b, 24787, 101) +
  buf_set_byte(b, 24788, 114) +
  buf_set_byte(b, 24789, 95) +
  buf_set_byte(b, 24790, 103) +
  buf_set_byte(b, 24791, 97) +
  buf_set_byte(b, 24792, 116) +
  buf_set_byte(b, 24793, 101) +
  buf_set_byte(b, 24794, 46) +
  buf_set_byte(b, 24795, 101) +
  buf_set_byte(b, 24796, 108) +
  buf_set_byte(b, 24797, 102) +
  buf_set_byte(b, 24798, 0) +
  buf_set_byte(b, 24799, 98) +
  buf_set_byte(b, 24800, 97) +
  buf_set_byte(b, 24801, 116) +
  buf_set_byte(b, 24802, 99) +
  buf_set_byte(b, 24803, 104) +
  buf_set_byte(b, 24804, 55) +
  buf_set_byte(b, 24805, 47) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_26(b:int) -> int =
  let z = buf_set_byte(b, 24806, 110) +
  buf_set_byte(b, 24807, 97) +
  buf_set_byte(b, 24808, 116) +
  buf_set_byte(b, 24809, 105) +
  buf_set_byte(b, 24810, 118) +
  buf_set_byte(b, 24811, 101) +
  buf_set_byte(b, 24812, 95) +
  buf_set_byte(b, 24813, 103) +
  buf_set_byte(b, 24814, 99) +
  buf_set_byte(b, 24815, 95) +
  buf_set_byte(b, 24816, 102) +
  buf_set_byte(b, 24817, 111) +
  buf_set_byte(b, 24818, 114) +
  buf_set_byte(b, 24819, 109) +
  buf_set_byte(b, 24820, 117) +
  buf_set_byte(b, 24821, 108) +
  buf_set_byte(b, 24822, 97) +
  buf_set_byte(b, 24823, 95) +
  buf_set_byte(b, 24824, 99) +
  buf_set_byte(b, 24825, 111) +
  buf_set_byte(b, 24826, 110) +
  buf_set_byte(b, 24827, 116) +
  buf_set_byte(b, 24828, 114) +
  buf_set_byte(b, 24829, 97) +
  buf_set_byte(b, 24830, 99) +
  buf_set_byte(b, 24831, 116) +
  buf_set_byte(b, 24832, 115) +
  buf_set_byte(b, 24833, 95) +
  buf_set_byte(b, 24834, 103) +
  buf_set_byte(b, 24835, 97) +
  buf_set_byte(b, 24836, 116) +
  buf_set_byte(b, 24837, 101) +
  buf_set_byte(b, 24838, 46) +
  buf_set_byte(b, 24839, 101) +
  buf_set_byte(b, 24840, 108) +
  buf_set_byte(b, 24841, 102) +
  buf_set_byte(b, 24842, 0) +
  buf_set_byte(b, 24843, 98) +
  buf_set_byte(b, 24844, 97) +
  buf_set_byte(b, 24845, 116) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_27(b:int) -> int =
  let z = buf_set_byte(b, 24846, 99) +
  buf_set_byte(b, 24847, 104) +
  buf_set_byte(b, 24848, 56) +
  buf_set_byte(b, 24849, 47) +
  buf_set_byte(b, 24850, 110) +
  buf_set_byte(b, 24851, 97) +
  buf_set_byte(b, 24852, 116) +
  buf_set_byte(b, 24853, 105) +
  buf_set_byte(b, 24854, 118) +
  buf_set_byte(b, 24855, 101) +
  buf_set_byte(b, 24856, 95) +
  buf_set_byte(b, 24857, 115) +
  buf_set_byte(b, 24858, 111) +
  buf_set_byte(b, 24859, 117) +
  buf_set_byte(b, 24860, 114) +
  buf_set_byte(b, 24861, 99) +
  buf_set_byte(b, 24862, 101) +
  buf_set_byte(b, 24863, 95) +
  buf_set_byte(b, 24864, 99) +
  buf_set_byte(b, 24865, 111) +
  buf_set_byte(b, 24866, 110) +
  buf_set_byte(b, 24867, 116) +
  buf_set_byte(b, 24868, 101) +
  buf_set_byte(b, 24869, 120) +
  buf_set_byte(b, 24870, 116) +
  buf_set_byte(b, 24871, 95) +
  buf_set_byte(b, 24872, 101) +
  buf_set_byte(b, 24873, 120) +
  buf_set_byte(b, 24874, 97) +
  buf_set_byte(b, 24875, 109) +
  buf_set_byte(b, 24876, 112) +
  buf_set_byte(b, 24877, 108) +
  buf_set_byte(b, 24878, 101) +
  buf_set_byte(b, 24879, 95) +
  buf_set_byte(b, 24880, 103) +
  buf_set_byte(b, 24881, 97) +
  buf_set_byte(b, 24882, 116) +
  buf_set_byte(b, 24883, 101) +
  buf_set_byte(b, 24884, 46) +
  buf_set_byte(b, 24885, 101) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_28(b:int) -> int =
  let z = buf_set_byte(b, 24886, 108) +
  buf_set_byte(b, 24887, 102) +
  buf_set_byte(b, 24888, 0) +
  buf_set_byte(b, 24889, 98) +
  buf_set_byte(b, 24890, 97) +
  buf_set_byte(b, 24891, 116) +
  buf_set_byte(b, 24892, 99) +
  buf_set_byte(b, 24893, 104) +
  buf_set_byte(b, 24894, 57) +
  buf_set_byte(b, 24895, 47) +
  buf_set_byte(b, 24896, 110) +
  buf_set_byte(b, 24897, 97) +
  buf_set_byte(b, 24898, 116) +
  buf_set_byte(b, 24899, 105) +
  buf_set_byte(b, 24900, 118) +
  buf_set_byte(b, 24901, 101) +
  buf_set_byte(b, 24902, 95) +
  buf_set_byte(b, 24903, 100) +
  buf_set_byte(b, 24904, 105) +
  buf_set_byte(b, 24905, 111) +
  buf_set_byte(b, 24906, 112) +
  buf_set_byte(b, 24907, 104) +
  buf_set_byte(b, 24908, 97) +
  buf_set_byte(b, 24909, 110) +
  buf_set_byte(b, 24910, 116) +
  buf_set_byte(b, 24911, 105) +
  buf_set_byte(b, 24912, 110) +
  buf_set_byte(b, 24913, 101) +
  buf_set_byte(b, 24914, 95) +
  buf_set_byte(b, 24915, 98) +
  buf_set_byte(b, 24916, 101) +
  buf_set_byte(b, 24917, 122) +
  buf_set_byte(b, 24918, 111) +
  buf_set_byte(b, 24919, 117) +
  buf_set_byte(b, 24920, 116) +
  buf_set_byte(b, 24921, 95) +
  buf_set_byte(b, 24922, 103) +
  buf_set_byte(b, 24923, 97) +
  buf_set_byte(b, 24924, 116) +
  buf_set_byte(b, 24925, 101) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_29(b:int) -> int =
  let z = buf_set_byte(b, 24926, 46) +
  buf_set_byte(b, 24927, 101) +
  buf_set_byte(b, 24928, 108) +
  buf_set_byte(b, 24929, 102) +
  buf_set_byte(b, 24930, 0) +
  buf_set_byte(b, 24931, 98) +
  buf_set_byte(b, 24932, 97) +
  buf_set_byte(b, 24933, 116) +
  buf_set_byte(b, 24934, 99) +
  buf_set_byte(b, 24935, 104) +
  buf_set_byte(b, 24936, 49) +
  buf_set_byte(b, 24937, 48) +
  buf_set_byte(b, 24938, 47) +
  buf_set_byte(b, 24939, 110) +
  buf_set_byte(b, 24940, 97) +
  buf_set_byte(b, 24941, 116) +
  buf_set_byte(b, 24942, 105) +
  buf_set_byte(b, 24943, 118) +
  buf_set_byte(b, 24944, 101) +
  buf_set_byte(b, 24945, 95) +
  buf_set_byte(b, 24946, 115) +
  buf_set_byte(b, 24947, 101) +
  buf_set_byte(b, 24948, 113) +
  buf_set_byte(b, 24949, 117) +
  buf_set_byte(b, 24950, 101) +
  buf_set_byte(b, 24951, 110) +
  buf_set_byte(b, 24952, 99) +
  buf_set_byte(b, 24953, 101) +
  buf_set_byte(b, 24954, 95) +
  buf_set_byte(b, 24955, 119) +
  buf_set_byte(b, 24956, 114) +
  buf_set_byte(b, 24957, 105) +
  buf_set_byte(b, 24958, 116) +
  buf_set_byte(b, 24959, 101) +
  buf_set_byte(b, 24960, 95) +
  buf_set_byte(b, 24961, 108) +
  buf_set_byte(b, 24962, 97) +
  buf_set_byte(b, 24963, 119) +
  buf_set_byte(b, 24964, 115) +
  buf_set_byte(b, 24965, 95) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_30(b:int) -> int =
  let z = buf_set_byte(b, 24966, 103) +
  buf_set_byte(b, 24967, 97) +
  buf_set_byte(b, 24968, 116) +
  buf_set_byte(b, 24969, 101) +
  buf_set_byte(b, 24970, 46) +
  buf_set_byte(b, 24971, 101) +
  buf_set_byte(b, 24972, 108) +
  buf_set_byte(b, 24973, 102) +
  buf_set_byte(b, 24974, 0) +
  buf_set_byte(b, 24975, 98) +
  buf_set_byte(b, 24976, 97) +
  buf_set_byte(b, 24977, 116) +
  buf_set_byte(b, 24978, 99) +
  buf_set_byte(b, 24979, 104) +
  buf_set_byte(b, 24980, 49) +
  buf_set_byte(b, 24981, 49) +
  buf_set_byte(b, 24982, 47) +
  buf_set_byte(b, 24983, 110) +
  buf_set_byte(b, 24984, 97) +
  buf_set_byte(b, 24985, 116) +
  buf_set_byte(b, 24986, 105) +
  buf_set_byte(b, 24987, 118) +
  buf_set_byte(b, 24988, 101) +
  buf_set_byte(b, 24989, 95) +
  buf_set_byte(b, 24990, 111) +
  buf_set_byte(b, 24991, 98) +
  buf_set_byte(b, 24992, 106) +
  buf_set_byte(b, 24993, 101) +
  buf_set_byte(b, 24994, 99) +
  buf_set_byte(b, 24995, 116) +
  buf_set_byte(b, 24996, 95) +
  buf_set_byte(b, 24997, 111) +
  buf_set_byte(b, 24998, 119) +
  buf_set_byte(b, 24999, 110) +
  buf_set_byte(b, 25000, 101) +
  buf_set_byte(b, 25001, 114) +
  buf_set_byte(b, 25002, 115) +
  buf_set_byte(b, 25003, 104) +
  buf_set_byte(b, 25004, 105) +
  buf_set_byte(b, 25005, 112) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_31(b:int) -> int =
  let z = buf_set_byte(b, 25006, 95) +
  buf_set_byte(b, 25007, 103) +
  buf_set_byte(b, 25008, 97) +
  buf_set_byte(b, 25009, 116) +
  buf_set_byte(b, 25010, 101) +
  buf_set_byte(b, 25011, 46) +
  buf_set_byte(b, 25012, 101) +
  buf_set_byte(b, 25013, 108) +
  buf_set_byte(b, 25014, 102) +
  buf_set_byte(b, 25015, 0) +
  buf_set_byte(b, 25016, 98) +
  buf_set_byte(b, 25017, 97) +
  buf_set_byte(b, 25018, 116) +
  buf_set_byte(b, 25019, 99) +
  buf_set_byte(b, 25020, 104) +
  buf_set_byte(b, 25021, 49) +
  buf_set_byte(b, 25022, 50) +
  buf_set_byte(b, 25023, 47) +
  buf_set_byte(b, 25024, 110) +
  buf_set_byte(b, 25025, 97) +
  buf_set_byte(b, 25026, 116) +
  buf_set_byte(b, 25027, 105) +
  buf_set_byte(b, 25028, 118) +
  buf_set_byte(b, 25029, 101) +
  buf_set_byte(b, 25030, 95) +
  buf_set_byte(b, 25031, 99) +
  buf_set_byte(b, 25032, 111) +
  buf_set_byte(b, 25033, 110) +
  buf_set_byte(b, 25034, 115) +
  buf_set_byte(b, 25035, 116) +
  buf_set_byte(b, 25036, 114) +
  buf_set_byte(b, 25037, 117) +
  buf_set_byte(b, 25038, 99) +
  buf_set_byte(b, 25039, 116) +
  buf_set_byte(b, 25040, 105) +
  buf_set_byte(b, 25041, 118) +
  buf_set_byte(b, 25042, 101) +
  buf_set_byte(b, 25043, 95) +
  buf_set_byte(b, 25044, 97) +
  buf_set_byte(b, 25045, 102) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_32(b:int) -> int =
  let z = buf_set_byte(b, 25046, 102) +
  buf_set_byte(b, 25047, 105) +
  buf_set_byte(b, 25048, 110) +
  buf_set_byte(b, 25049, 101) +
  buf_set_byte(b, 25050, 95) +
  buf_set_byte(b, 25051, 103) +
  buf_set_byte(b, 25052, 97) +
  buf_set_byte(b, 25053, 116) +
  buf_set_byte(b, 25054, 101) +
  buf_set_byte(b, 25055, 46) +
  buf_set_byte(b, 25056, 101) +
  buf_set_byte(b, 25057, 108) +
  buf_set_byte(b, 25058, 102) +
  buf_set_byte(b, 25059, 0) +
  buf_set_byte(b, 25060, 98) +
  buf_set_byte(b, 25061, 97) +
  buf_set_byte(b, 25062, 116) +
  buf_set_byte(b, 25063, 99) +
  buf_set_byte(b, 25064, 104) +
  buf_set_byte(b, 25065, 49) +
  buf_set_byte(b, 25066, 51) +
  buf_set_byte(b, 25067, 47) +
  buf_set_byte(b, 25068, 110) +
  buf_set_byte(b, 25069, 97) +
  buf_set_byte(b, 25070, 116) +
  buf_set_byte(b, 25071, 105) +
  buf_set_byte(b, 25072, 118) +
  buf_set_byte(b, 25073, 101) +
  buf_set_byte(b, 25074, 95) +
  buf_set_byte(b, 25075, 102) +
  buf_set_byte(b, 25076, 111) +
  buf_set_byte(b, 25077, 114) +
  buf_set_byte(b, 25078, 109) +
  buf_set_byte(b, 25079, 117) +
  buf_set_byte(b, 25080, 108) +
  buf_set_byte(b, 25081, 97) +
  buf_set_byte(b, 25082, 95) +
  buf_set_byte(b, 25083, 99) +
  buf_set_byte(b, 25084, 97) +
  buf_set_byte(b, 25085, 115) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_33(b:int) -> int =
  let z = buf_set_byte(b, 25086, 101) +
  buf_set_byte(b, 25087, 115) +
  buf_set_byte(b, 25088, 95) +
  buf_set_byte(b, 25089, 103) +
  buf_set_byte(b, 25090, 97) +
  buf_set_byte(b, 25091, 116) +
  buf_set_byte(b, 25092, 101) +
  buf_set_byte(b, 25093, 46) +
  buf_set_byte(b, 25094, 101) +
  buf_set_byte(b, 25095, 108) +
  buf_set_byte(b, 25096, 102) +
  buf_set_byte(b, 25097, 0) +
  buf_set_byte(b, 25098, 98) +
  buf_set_byte(b, 25099, 97) +
  buf_set_byte(b, 25100, 116) +
  buf_set_byte(b, 25101, 99) +
  buf_set_byte(b, 25102, 104) +
  buf_set_byte(b, 25103, 49) +
  buf_set_byte(b, 25104, 52) +
  buf_set_byte(b, 25105, 47) +
  buf_set_byte(b, 25106, 110) +
  buf_set_byte(b, 25107, 97) +
  buf_set_byte(b, 25108, 116) +
  buf_set_byte(b, 25109, 105) +
  buf_set_byte(b, 25110, 118) +
  buf_set_byte(b, 25111, 101) +
  buf_set_byte(b, 25112, 95) +
  buf_set_byte(b, 25113, 112) +
  buf_set_byte(b, 25114, 97) +
  buf_set_byte(b, 25115, 105) +
  buf_set_byte(b, 25116, 114) +
  buf_set_byte(b, 25117, 101) +
  buf_set_byte(b, 25118, 100) +
  buf_set_byte(b, 25119, 95) +
  buf_set_byte(b, 25120, 109) +
  buf_set_byte(b, 25121, 101) +
  buf_set_byte(b, 25122, 100) +
  buf_set_byte(b, 25123, 105) +
  buf_set_byte(b, 25124, 97) +
  buf_set_byte(b, 25125, 110) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_34(b:int) -> int =
  let z = buf_set_byte(b, 25126, 95) +
  buf_set_byte(b, 25127, 103) +
  buf_set_byte(b, 25128, 97) +
  buf_set_byte(b, 25129, 116) +
  buf_set_byte(b, 25130, 101) +
  buf_set_byte(b, 25131, 46) +
  buf_set_byte(b, 25132, 101) +
  buf_set_byte(b, 25133, 108) +
  buf_set_byte(b, 25134, 102) +
  buf_set_byte(b, 25135, 0) +
  buf_set_byte(b, 25136, 98) +
  buf_set_byte(b, 25137, 97) +
  buf_set_byte(b, 25138, 116) +
  buf_set_byte(b, 25139, 99) +
  buf_set_byte(b, 25140, 104) +
  buf_set_byte(b, 25141, 49) +
  buf_set_byte(b, 25142, 53) +
  buf_set_byte(b, 25143, 47) +
  buf_set_byte(b, 25144, 110) +
  buf_set_byte(b, 25145, 97) +
  buf_set_byte(b, 25146, 116) +
  buf_set_byte(b, 25147, 105) +
  buf_set_byte(b, 25148, 118) +
  buf_set_byte(b, 25149, 101) +
  buf_set_byte(b, 25150, 95) +
  buf_set_byte(b, 25151, 102) +
  buf_set_byte(b, 25152, 111) +
  buf_set_byte(b, 25153, 114) +
  buf_set_byte(b, 25154, 109) +
  buf_set_byte(b, 25155, 117) +
  buf_set_byte(b, 25156, 108) +
  buf_set_byte(b, 25157, 97) +
  buf_set_byte(b, 25158, 95) +
  buf_set_byte(b, 25159, 119) +
  buf_set_byte(b, 25160, 105) +
  buf_set_byte(b, 25161, 114) +
  buf_set_byte(b, 25162, 101) +
  buf_set_byte(b, 25163, 95) +
  buf_set_byte(b, 25164, 103) +
  buf_set_byte(b, 25165, 97) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_35(b:int) -> int =
  let z = buf_set_byte(b, 25166, 116) +
  buf_set_byte(b, 25167, 101) +
  buf_set_byte(b, 25168, 46) +
  buf_set_byte(b, 25169, 101) +
  buf_set_byte(b, 25170, 108) +
  buf_set_byte(b, 25171, 102) +
  buf_set_byte(b, 25172, 0) +
  buf_set_byte(b, 25173, 98) +
  buf_set_byte(b, 25174, 97) +
  buf_set_byte(b, 25175, 116) +
  buf_set_byte(b, 25176, 99) +
  buf_set_byte(b, 25177, 104) +
  buf_set_byte(b, 25178, 49) +
  buf_set_byte(b, 25179, 54) +
  buf_set_byte(b, 25180, 47) +
  buf_set_byte(b, 25181, 110) +
  buf_set_byte(b, 25182, 97) +
  buf_set_byte(b, 25183, 116) +
  buf_set_byte(b, 25184, 105) +
  buf_set_byte(b, 25185, 118) +
  buf_set_byte(b, 25186, 101) +
  buf_set_byte(b, 25187, 95) +
  buf_set_byte(b, 25188, 99) +
  buf_set_byte(b, 25189, 104) +
  buf_set_byte(b, 25190, 111) +
  buf_set_byte(b, 25191, 105) +
  buf_set_byte(b, 25192, 99) +
  buf_set_byte(b, 25193, 101) +
  buf_set_byte(b, 25194, 95) +
  buf_set_byte(b, 25195, 114) +
  buf_set_byte(b, 25196, 111) +
  buf_set_byte(b, 25197, 117) +
  buf_set_byte(b, 25198, 116) +
  buf_set_byte(b, 25199, 101) +
  buf_set_byte(b, 25200, 95) +
  buf_set_byte(b, 25201, 103) +
  buf_set_byte(b, 25202, 97) +
  buf_set_byte(b, 25203, 116) +
  buf_set_byte(b, 25204, 101) +
  buf_set_byte(b, 25205, 46) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_36(b:int) -> int =
  let z = buf_set_byte(b, 25206, 101) +
  buf_set_byte(b, 25207, 108) +
  buf_set_byte(b, 25208, 102) +
  buf_set_byte(b, 25209, 0) +
  buf_set_byte(b, 25210, 98) +
  buf_set_byte(b, 25211, 97) +
  buf_set_byte(b, 25212, 116) +
  buf_set_byte(b, 25213, 99) +
  buf_set_byte(b, 25214, 104) +
  buf_set_byte(b, 25215, 49) +
  buf_set_byte(b, 25216, 55) +
  buf_set_byte(b, 25217, 47) +
  buf_set_byte(b, 25218, 110) +
  buf_set_byte(b, 25219, 97) +
  buf_set_byte(b, 25220, 116) +
  buf_set_byte(b, 25221, 105) +
  buf_set_byte(b, 25222, 118) +
  buf_set_byte(b, 25223, 101) +
  buf_set_byte(b, 25224, 95) +
  buf_set_byte(b, 25225, 108) +
  buf_set_byte(b, 25226, 105) +
  buf_set_byte(b, 25227, 110) +
  buf_set_byte(b, 25228, 101) +
  buf_set_byte(b, 25229, 97) +
  buf_set_byte(b, 25230, 114) +
  buf_set_byte(b, 25231, 95) +
  buf_set_byte(b, 25232, 99) +
  buf_set_byte(b, 25233, 97) +
  buf_set_byte(b, 25234, 115) +
  buf_set_byte(b, 25235, 101) +
  buf_set_byte(b, 25236, 115) +
  buf_set_byte(b, 25237, 95) +
  buf_set_byte(b, 25238, 103) +
  buf_set_byte(b, 25239, 97) +
  buf_set_byte(b, 25240, 116) +
  buf_set_byte(b, 25241, 101) +
  buf_set_byte(b, 25242, 46) +
  buf_set_byte(b, 25243, 101) +
  buf_set_byte(b, 25244, 108) +
  buf_set_byte(b, 25245, 102) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_37(b:int) -> int =
  let z = buf_set_byte(b, 25246, 0) +
  buf_set_byte(b, 25247, 98) +
  buf_set_byte(b, 25248, 97) +
  buf_set_byte(b, 25249, 116) +
  buf_set_byte(b, 25250, 99) +
  buf_set_byte(b, 25251, 104) +
  buf_set_byte(b, 25252, 49) +
  buf_set_byte(b, 25253, 56) +
  buf_set_byte(b, 25254, 47) +
  buf_set_byte(b, 25255, 110) +
  buf_set_byte(b, 25256, 97) +
  buf_set_byte(b, 25257, 116) +
  buf_set_byte(b, 25258, 105) +
  buf_set_byte(b, 25259, 118) +
  buf_set_byte(b, 25260, 101) +
  buf_set_byte(b, 25261, 95) +
  buf_set_byte(b, 25262, 111) +
  buf_set_byte(b, 25263, 114) +
  buf_set_byte(b, 25264, 100) +
  buf_set_byte(b, 25265, 101) +
  buf_set_byte(b, 25266, 114) +
  buf_set_byte(b, 25267, 51) +
  buf_set_byte(b, 25268, 95) +
  buf_set_byte(b, 25269, 103) +
  buf_set_byte(b, 25270, 97) +
  buf_set_byte(b, 25271, 116) +
  buf_set_byte(b, 25272, 101) +
  buf_set_byte(b, 25273, 46) +
  buf_set_byte(b, 25274, 101) +
  buf_set_byte(b, 25275, 108) +
  buf_set_byte(b, 25276, 102) +
  buf_set_byte(b, 25277, 0) +
  buf_set_byte(b, 25278, 98) +
  buf_set_byte(b, 25279, 97) +
  buf_set_byte(b, 25280, 116) +
  buf_set_byte(b, 25281, 99) +
  buf_set_byte(b, 25282, 104) +
  buf_set_byte(b, 25283, 49) +
  buf_set_byte(b, 25284, 57) +
  buf_set_byte(b, 25285, 47) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_38(b:int) -> int =
  let z = buf_set_byte(b, 25286, 110) +
  buf_set_byte(b, 25287, 97) +
  buf_set_byte(b, 25288, 116) +
  buf_set_byte(b, 25289, 105) +
  buf_set_byte(b, 25290, 118) +
  buf_set_byte(b, 25291, 101) +
  buf_set_byte(b, 25292, 95) +
  buf_set_byte(b, 25293, 99) +
  buf_set_byte(b, 25294, 108) +
  buf_set_byte(b, 25295, 97) +
  buf_set_byte(b, 25296, 115) +
  buf_set_byte(b, 25297, 115) +
  buf_set_byte(b, 25298, 105) +
  buf_set_byte(b, 25299, 102) +
  buf_set_byte(b, 25300, 121) +
  buf_set_byte(b, 25301, 51) +
  buf_set_byte(b, 25302, 95) +
  buf_set_byte(b, 25303, 103) +
  buf_set_byte(b, 25304, 97) +
  buf_set_byte(b, 25305, 116) +
  buf_set_byte(b, 25306, 101) +
  buf_set_byte(b, 25307, 46) +
  buf_set_byte(b, 25308, 101) +
  buf_set_byte(b, 25309, 108) +
  buf_set_byte(b, 25310, 102) +
  buf_set_byte(b, 25311, 0) +
  buf_set_byte(b, 25312, 98) +
  buf_set_byte(b, 25313, 97) +
  buf_set_byte(b, 25314, 116) +
  buf_set_byte(b, 25315, 99) +
  buf_set_byte(b, 25316, 104) +
  buf_set_byte(b, 25317, 50) +
  buf_set_byte(b, 25318, 48) +
  buf_set_byte(b, 25319, 47) +
  buf_set_byte(b, 25320, 110) +
  buf_set_byte(b, 25321, 97) +
  buf_set_byte(b, 25322, 116) +
  buf_set_byte(b, 25323, 105) +
  buf_set_byte(b, 25324, 118) +
  buf_set_byte(b, 25325, 101) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_39(b:int) -> int =
  let z = buf_set_byte(b, 25326, 95) +
  buf_set_byte(b, 25327, 115) +
  buf_set_byte(b, 25328, 112) +
  buf_set_byte(b, 25329, 108) +
  buf_set_byte(b, 25330, 105) +
  buf_set_byte(b, 25331, 116) +
  buf_set_byte(b, 25332, 95) +
  buf_set_byte(b, 25333, 100) +
  buf_set_byte(b, 25334, 105) +
  buf_set_byte(b, 25335, 115) +
  buf_set_byte(b, 25336, 116) +
  buf_set_byte(b, 25337, 105) +
  buf_set_byte(b, 25338, 110) +
  buf_set_byte(b, 25339, 99) +
  buf_set_byte(b, 25340, 116) +
  buf_set_byte(b, 25341, 95) +
  buf_set_byte(b, 25342, 103) +
  buf_set_byte(b, 25343, 97) +
  buf_set_byte(b, 25344, 116) +
  buf_set_byte(b, 25345, 101) +
  buf_set_byte(b, 25346, 46) +
  buf_set_byte(b, 25347, 101) +
  buf_set_byte(b, 25348, 108) +
  buf_set_byte(b, 25349, 102) +
  buf_set_byte(b, 25350, 0) +
  buf_set_byte(b, 25351, 98) +
  buf_set_byte(b, 25352, 97) +
  buf_set_byte(b, 25353, 116) +
  buf_set_byte(b, 25354, 99) +
  buf_set_byte(b, 25355, 104) +
  buf_set_byte(b, 25356, 50) +
  buf_set_byte(b, 25357, 49) +
  buf_set_byte(b, 25358, 47) +
  buf_set_byte(b, 25359, 110) +
  buf_set_byte(b, 25360, 97) +
  buf_set_byte(b, 25361, 116) +
  buf_set_byte(b, 25362, 105) +
  buf_set_byte(b, 25363, 118) +
  buf_set_byte(b, 25364, 101) +
  buf_set_byte(b, 25365, 95) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_40(b:int) -> int =
  let z = buf_set_byte(b, 25366, 102) +
  buf_set_byte(b, 25367, 101) +
  buf_set_byte(b, 25368, 101) +
  buf_set_byte(b, 25369, 95) +
  buf_set_byte(b, 25370, 116) +
  buf_set_byte(b, 25371, 105) +
  buf_set_byte(b, 25372, 101) +
  buf_set_byte(b, 25373, 114) +
  buf_set_byte(b, 25374, 95) +
  buf_set_byte(b, 25375, 103) +
  buf_set_byte(b, 25376, 97) +
  buf_set_byte(b, 25377, 116) +
  buf_set_byte(b, 25378, 101) +
  buf_set_byte(b, 25379, 46) +
  buf_set_byte(b, 25380, 101) +
  buf_set_byte(b, 25381, 108) +
  buf_set_byte(b, 25382, 102) +
  buf_set_byte(b, 25383, 0) +
  buf_set_byte(b, 25384, 98) +
  buf_set_byte(b, 25385, 97) +
  buf_set_byte(b, 25386, 116) +
  buf_set_byte(b, 25387, 99) +
  buf_set_byte(b, 25388, 104) +
  buf_set_byte(b, 25389, 50) +
  buf_set_byte(b, 25390, 50) +
  buf_set_byte(b, 25391, 47) +
  buf_set_byte(b, 25392, 110) +
  buf_set_byte(b, 25393, 97) +
  buf_set_byte(b, 25394, 116) +
  buf_set_byte(b, 25395, 105) +
  buf_set_byte(b, 25396, 118) +
  buf_set_byte(b, 25397, 101) +
  buf_set_byte(b, 25398, 95) +
  buf_set_byte(b, 25399, 115) +
  buf_set_byte(b, 25400, 101) +
  buf_set_byte(b, 25401, 116) +
  buf_set_byte(b, 25402, 116) +
  buf_set_byte(b, 25403, 108) +
  buf_set_byte(b, 25404, 101) +
  buf_set_byte(b, 25405, 95) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_41(b:int) -> int =
  let z = buf_set_byte(b, 25406, 102) +
  buf_set_byte(b, 25407, 101) +
  buf_set_byte(b, 25408, 101) +
  buf_set_byte(b, 25409, 95) +
  buf_set_byte(b, 25410, 103) +
  buf_set_byte(b, 25411, 97) +
  buf_set_byte(b, 25412, 116) +
  buf_set_byte(b, 25413, 101) +
  buf_set_byte(b, 25414, 46) +
  buf_set_byte(b, 25415, 101) +
  buf_set_byte(b, 25416, 108) +
  buf_set_byte(b, 25417, 102) +
  buf_set_byte(b, 25418, 0) +
  buf_set_byte(b, 25419, 98) +
  buf_set_byte(b, 25420, 97) +
  buf_set_byte(b, 25421, 116) +
  buf_set_byte(b, 25422, 99) +
  buf_set_byte(b, 25423, 104) +
  buf_set_byte(b, 25424, 50) +
  buf_set_byte(b, 25425, 51) +
  buf_set_byte(b, 25426, 47) +
  buf_set_byte(b, 25427, 110) +
  buf_set_byte(b, 25428, 97) +
  buf_set_byte(b, 25429, 116) +
  buf_set_byte(b, 25430, 105) +
  buf_set_byte(b, 25431, 118) +
  buf_set_byte(b, 25432, 101) +
  buf_set_byte(b, 25433, 95) +
  buf_set_byte(b, 25434, 115) +
  buf_set_byte(b, 25435, 101) +
  buf_set_byte(b, 25436, 116) +
  buf_set_byte(b, 25437, 116) +
  buf_set_byte(b, 25438, 108) +
  buf_set_byte(b, 25439, 101) +
  buf_set_byte(b, 25440, 95) +
  buf_set_byte(b, 25441, 101) +
  buf_set_byte(b, 25442, 120) +
  buf_set_byte(b, 25443, 97) +
  buf_set_byte(b, 25444, 99) +
  buf_set_byte(b, 25445, 116) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_42(b:int) -> int =
  let z = buf_set_byte(b, 25446, 95) +
  buf_set_byte(b, 25447, 103) +
  buf_set_byte(b, 25448, 97) +
  buf_set_byte(b, 25449, 116) +
  buf_set_byte(b, 25450, 101) +
  buf_set_byte(b, 25451, 46) +
  buf_set_byte(b, 25452, 101) +
  buf_set_byte(b, 25453, 108) +
  buf_set_byte(b, 25454, 102) +
  buf_set_byte(b, 25455, 0) +
  buf_set_byte(b, 25456, 98) +
  buf_set_byte(b, 25457, 97) +
  buf_set_byte(b, 25458, 116) +
  buf_set_byte(b, 25459, 99) +
  buf_set_byte(b, 25460, 104) +
  buf_set_byte(b, 25461, 50) +
  buf_set_byte(b, 25462, 52) +
  buf_set_byte(b, 25463, 47) +
  buf_set_byte(b, 25464, 110) +
  buf_set_byte(b, 25465, 97) +
  buf_set_byte(b, 25466, 116) +
  buf_set_byte(b, 25467, 105) +
  buf_set_byte(b, 25468, 118) +
  buf_set_byte(b, 25469, 101) +
  buf_set_byte(b, 25470, 95) +
  buf_set_byte(b, 25471, 116) +
  buf_set_byte(b, 25472, 105) +
  buf_set_byte(b, 25473, 101) +
  buf_set_byte(b, 25474, 114) +
  buf_set_byte(b, 25475, 95) +
  buf_set_byte(b, 25476, 100) +
  buf_set_byte(b, 25477, 105) +
  buf_set_byte(b, 25478, 115) +
  buf_set_byte(b, 25479, 106) +
  buf_set_byte(b, 25480, 117) +
  buf_set_byte(b, 25481, 110) +
  buf_set_byte(b, 25482, 99) +
  buf_set_byte(b, 25483, 116) +
  buf_set_byte(b, 25484, 105) +
  buf_set_byte(b, 25485, 111) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_43(b:int) -> int =
  let z = buf_set_byte(b, 25486, 110) +
  buf_set_byte(b, 25487, 95) +
  buf_set_byte(b, 25488, 103) +
  buf_set_byte(b, 25489, 97) +
  buf_set_byte(b, 25490, 116) +
  buf_set_byte(b, 25491, 101) +
  buf_set_byte(b, 25492, 46) +
  buf_set_byte(b, 25493, 101) +
  buf_set_byte(b, 25494, 108) +
  buf_set_byte(b, 25495, 102) +
  buf_set_byte(b, 25496, 0) +
  buf_set_byte(b, 25497, 98) +
  buf_set_byte(b, 25498, 97) +
  buf_set_byte(b, 25499, 116) +
  buf_set_byte(b, 25500, 99) +
  buf_set_byte(b, 25501, 104) +
  buf_set_byte(b, 25502, 50) +
  buf_set_byte(b, 25503, 53) +
  buf_set_byte(b, 25504, 47) +
  buf_set_byte(b, 25505, 110) +
  buf_set_byte(b, 25506, 97) +
  buf_set_byte(b, 25507, 116) +
  buf_set_byte(b, 25508, 105) +
  buf_set_byte(b, 25509, 118) +
  buf_set_byte(b, 25510, 101) +
  buf_set_byte(b, 25511, 95) +
  buf_set_byte(b, 25512, 102) +
  buf_set_byte(b, 25513, 101) +
  buf_set_byte(b, 25514, 101) +
  buf_set_byte(b, 25515, 95) +
  buf_set_byte(b, 25516, 112) +
  buf_set_byte(b, 25517, 97) +
  buf_set_byte(b, 25518, 114) +
  buf_set_byte(b, 25519, 116) +
  buf_set_byte(b, 25520, 105) +
  buf_set_byte(b, 25521, 116) +
  buf_set_byte(b, 25522, 105) +
  buf_set_byte(b, 25523, 111) +
  buf_set_byte(b, 25524, 110) +
  buf_set_byte(b, 25525, 95) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_44(b:int) -> int =
  let z = buf_set_byte(b, 25526, 103) +
  buf_set_byte(b, 25527, 97) +
  buf_set_byte(b, 25528, 116) +
  buf_set_byte(b, 25529, 101) +
  buf_set_byte(b, 25530, 46) +
  buf_set_byte(b, 25531, 101) +
  buf_set_byte(b, 25532, 108) +
  buf_set_byte(b, 25533, 102) +
  buf_set_byte(b, 25534, 0) +
  buf_set_byte(b, 25535, 98) +
  buf_set_byte(b, 25536, 97) +
  buf_set_byte(b, 25537, 116) +
  buf_set_byte(b, 25538, 99) +
  buf_set_byte(b, 25539, 104) +
  buf_set_byte(b, 25540, 50) +
  buf_set_byte(b, 25541, 54) +
  buf_set_byte(b, 25542, 47) +
  buf_set_byte(b, 25543, 110) +
  buf_set_byte(b, 25544, 97) +
  buf_set_byte(b, 25545, 116) +
  buf_set_byte(b, 25546, 105) +
  buf_set_byte(b, 25547, 118) +
  buf_set_byte(b, 25548, 101) +
  buf_set_byte(b, 25549, 95) +
  buf_set_byte(b, 25550, 97) +
  buf_set_byte(b, 25551, 102) +
  buf_set_byte(b, 25552, 102) +
  buf_set_byte(b, 25553, 105) +
  buf_set_byte(b, 25554, 110) +
  buf_set_byte(b, 25555, 101) +
  buf_set_byte(b, 25556, 95) +
  buf_set_byte(b, 25557, 100) +
  buf_set_byte(b, 25558, 105) +
  buf_set_byte(b, 25559, 118) +
  buf_set_byte(b, 25560, 95) +
  buf_set_byte(b, 25561, 103) +
  buf_set_byte(b, 25562, 97) +
  buf_set_byte(b, 25563, 116) +
  buf_set_byte(b, 25564, 101) +
  buf_set_byte(b, 25565, 46) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_45(b:int) -> int =
  let z = buf_set_byte(b, 25566, 101) +
  buf_set_byte(b, 25567, 108) +
  buf_set_byte(b, 25568, 102) +
  buf_set_byte(b, 25569, 0) +
  buf_set_byte(b, 25570, 98) +
  buf_set_byte(b, 25571, 97) +
  buf_set_byte(b, 25572, 116) +
  buf_set_byte(b, 25573, 99) +
  buf_set_byte(b, 25574, 104) +
  buf_set_byte(b, 25575, 50) +
  buf_set_byte(b, 25576, 55) +
  buf_set_byte(b, 25577, 47) +
  buf_set_byte(b, 25578, 110) +
  buf_set_byte(b, 25579, 97) +
  buf_set_byte(b, 25580, 116) +
  buf_set_byte(b, 25581, 105) +
  buf_set_byte(b, 25582, 118) +
  buf_set_byte(b, 25583, 101) +
  buf_set_byte(b, 25584, 95) +
  buf_set_byte(b, 25585, 100) +
  buf_set_byte(b, 25586, 105) +
  buf_set_byte(b, 25587, 111) +
  buf_set_byte(b, 25588, 112) +
  buf_set_byte(b, 25589, 104) +
  buf_set_byte(b, 25590, 50) +
  buf_set_byte(b, 25591, 95) +
  buf_set_byte(b, 25592, 103) +
  buf_set_byte(b, 25593, 97) +
  buf_set_byte(b, 25594, 116) +
  buf_set_byte(b, 25595, 101) +
  buf_set_byte(b, 25596, 46) +
  buf_set_byte(b, 25597, 101) +
  buf_set_byte(b, 25598, 108) +
  buf_set_byte(b, 25599, 102) +
  buf_set_byte(b, 25600, 0) +
  buf_set_byte(b, 25601, 98) +
  buf_set_byte(b, 25602, 97) +
  buf_set_byte(b, 25603, 116) +
  buf_set_byte(b, 25604, 99) +
  buf_set_byte(b, 25605, 104) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_46(b:int) -> int =
  let z = buf_set_byte(b, 25606, 50) +
  buf_set_byte(b, 25607, 56) +
  buf_set_byte(b, 25608, 47) +
  buf_set_byte(b, 25609, 110) +
  buf_set_byte(b, 25610, 97) +
  buf_set_byte(b, 25611, 116) +
  buf_set_byte(b, 25612, 105) +
  buf_set_byte(b, 25613, 118) +
  buf_set_byte(b, 25614, 101) +
  buf_set_byte(b, 25615, 95) +
  buf_set_byte(b, 25616, 98) +
  buf_set_byte(b, 25617, 97) +
  buf_set_byte(b, 25618, 110) +
  buf_set_byte(b, 25619, 100) +
  buf_set_byte(b, 25620, 51) +
  buf_set_byte(b, 25621, 95) +
  buf_set_byte(b, 25622, 103) +
  buf_set_byte(b, 25623, 97) +
  buf_set_byte(b, 25624, 116) +
  buf_set_byte(b, 25625, 101) +
  buf_set_byte(b, 25626, 46) +
  buf_set_byte(b, 25627, 101) +
  buf_set_byte(b, 25628, 108) +
  buf_set_byte(b, 25629, 102) +
  buf_set_byte(b, 25630, 0) +
  buf_set_byte(b, 25631, 98) +
  buf_set_byte(b, 25632, 97) +
  buf_set_byte(b, 25633, 116) +
  buf_set_byte(b, 25634, 99) +
  buf_set_byte(b, 25635, 104) +
  buf_set_byte(b, 25636, 50) +
  buf_set_byte(b, 25637, 57) +
  buf_set_byte(b, 25638, 47) +
  buf_set_byte(b, 25639, 110) +
  buf_set_byte(b, 25640, 97) +
  buf_set_byte(b, 25641, 116) +
  buf_set_byte(b, 25642, 105) +
  buf_set_byte(b, 25643, 118) +
  buf_set_byte(b, 25644, 101) +
  buf_set_byte(b, 25645, 95) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_47(b:int) -> int =
  let z = buf_set_byte(b, 25646, 112) +
  buf_set_byte(b, 25647, 97) +
  buf_set_byte(b, 25648, 99) +
  buf_set_byte(b, 25649, 107) +
  buf_set_byte(b, 25650, 50) +
  buf_set_byte(b, 25651, 95) +
  buf_set_byte(b, 25652, 103) +
  buf_set_byte(b, 25653, 97) +
  buf_set_byte(b, 25654, 116) +
  buf_set_byte(b, 25655, 101) +
  buf_set_byte(b, 25656, 46) +
  buf_set_byte(b, 25657, 101) +
  buf_set_byte(b, 25658, 108) +
  buf_set_byte(b, 25659, 102) +
  buf_set_byte(b, 25660, 0) +
  buf_set_byte(b, 25661, 98) +
  buf_set_byte(b, 25662, 97) +
  buf_set_byte(b, 25663, 116) +
  buf_set_byte(b, 25664, 99) +
  buf_set_byte(b, 25665, 104) +
  buf_set_byte(b, 25666, 51) +
  buf_set_byte(b, 25667, 48) +
  buf_set_byte(b, 25668, 47) +
  buf_set_byte(b, 25669, 110) +
  buf_set_byte(b, 25670, 97) +
  buf_set_byte(b, 25671, 116) +
  buf_set_byte(b, 25672, 105) +
  buf_set_byte(b, 25673, 118) +
  buf_set_byte(b, 25674, 101) +
  buf_set_byte(b, 25675, 95) +
  buf_set_byte(b, 25676, 114) +
  buf_set_byte(b, 25677, 97) +
  buf_set_byte(b, 25678, 110) +
  buf_set_byte(b, 25679, 103) +
  buf_set_byte(b, 25680, 101) +
  buf_set_byte(b, 25681, 50) +
  buf_set_byte(b, 25682, 95) +
  buf_set_byte(b, 25683, 103) +
  buf_set_byte(b, 25684, 97) +
  buf_set_byte(b, 25685, 116) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_48(b:int) -> int =
  let z = buf_set_byte(b, 25686, 101) +
  buf_set_byte(b, 25687, 46) +
  buf_set_byte(b, 25688, 101) +
  buf_set_byte(b, 25689, 108) +
  buf_set_byte(b, 25690, 102) +
  buf_set_byte(b, 25691, 0) +
  buf_set_byte(b, 25692, 98) +
  buf_set_byte(b, 25693, 97) +
  buf_set_byte(b, 25694, 116) +
  buf_set_byte(b, 25695, 99) +
  buf_set_byte(b, 25696, 104) +
  buf_set_byte(b, 25697, 51) +
  buf_set_byte(b, 25698, 49) +
  buf_set_byte(b, 25699, 47) +
  buf_set_byte(b, 25700, 110) +
  buf_set_byte(b, 25701, 97) +
  buf_set_byte(b, 25702, 116) +
  buf_set_byte(b, 25703, 105) +
  buf_set_byte(b, 25704, 118) +
  buf_set_byte(b, 25705, 101) +
  buf_set_byte(b, 25706, 95) +
  buf_set_byte(b, 25707, 98) +
  buf_set_byte(b, 25708, 97) +
  buf_set_byte(b, 25709, 110) +
  buf_set_byte(b, 25710, 100) +
  buf_set_byte(b, 25711, 50) +
  buf_set_byte(b, 25712, 95) +
  buf_set_byte(b, 25713, 103) +
  buf_set_byte(b, 25714, 97) +
  buf_set_byte(b, 25715, 116) +
  buf_set_byte(b, 25716, 101) +
  buf_set_byte(b, 25717, 46) +
  buf_set_byte(b, 25718, 101) +
  buf_set_byte(b, 25719, 108) +
  buf_set_byte(b, 25720, 102) +
  buf_set_byte(b, 25721, 0) +
  buf_set_byte(b, 25722, 98) +
  buf_set_byte(b, 25723, 97) +
  buf_set_byte(b, 25724, 116) +
  buf_set_byte(b, 25725, 99) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_49(b:int) -> int =
  let z = buf_set_byte(b, 25726, 104) +
  buf_set_byte(b, 25727, 51) +
  buf_set_byte(b, 25728, 50) +
  buf_set_byte(b, 25729, 47) +
  buf_set_byte(b, 25730, 110) +
  buf_set_byte(b, 25731, 97) +
  buf_set_byte(b, 25732, 116) +
  buf_set_byte(b, 25733, 105) +
  buf_set_byte(b, 25734, 118) +
  buf_set_byte(b, 25735, 101) +
  buf_set_byte(b, 25736, 95) +
  buf_set_byte(b, 25737, 115) +
  buf_set_byte(b, 25738, 112) +
  buf_set_byte(b, 25739, 108) +
  buf_set_byte(b, 25740, 105) +
  buf_set_byte(b, 25741, 116) +
  buf_set_byte(b, 25742, 95) +
  buf_set_byte(b, 25743, 99) +
  buf_set_byte(b, 25744, 97) +
  buf_set_byte(b, 25745, 112) +
  buf_set_byte(b, 25746, 95) +
  buf_set_byte(b, 25747, 103) +
  buf_set_byte(b, 25748, 97) +
  buf_set_byte(b, 25749, 116) +
  buf_set_byte(b, 25750, 101) +
  buf_set_byte(b, 25751, 46) +
  buf_set_byte(b, 25752, 101) +
  buf_set_byte(b, 25753, 108) +
  buf_set_byte(b, 25754, 102) +
  buf_set_byte(b, 25755, 0) +
  buf_set_byte(b, 25756, 98) +
  buf_set_byte(b, 25757, 97) +
  buf_set_byte(b, 25758, 116) +
  buf_set_byte(b, 25759, 99) +
  buf_set_byte(b, 25760, 104) +
  buf_set_byte(b, 25761, 51) +
  buf_set_byte(b, 25762, 51) +
  buf_set_byte(b, 25763, 47) +
  buf_set_byte(b, 25764, 110) +
  buf_set_byte(b, 25765, 97) in
  z != 999999999 ? b : b;
effect(mmap)
fn init_k_50(b:int) -> int =
  let z = buf_set_byte(b, 25766, 116) +
  buf_set_byte(b, 25767, 105) +
  buf_set_byte(b, 25768, 118) +
  buf_set_byte(b, 25769, 101) +
  buf_set_byte(b, 25770, 95) +
  buf_set_byte(b, 25771, 98) +
  buf_set_byte(b, 25772, 97) +
  buf_set_byte(b, 25773, 108) +
  buf_set_byte(b, 25774, 97) +
  buf_set_byte(b, 25775, 110) +
  buf_set_byte(b, 25776, 99) +
  buf_set_byte(b, 25777, 101) +
  buf_set_byte(b, 25778, 95) +
  buf_set_byte(b, 25779, 100) +
  buf_set_byte(b, 25780, 105) +
  buf_set_byte(b, 25781, 111) +
  buf_set_byte(b, 25782, 112) +
  buf_set_byte(b, 25783, 104) +
  buf_set_byte(b, 25784, 95) +
  buf_set_byte(b, 25785, 103) +
  buf_set_byte(b, 25786, 97) +
  buf_set_byte(b, 25787, 116) +
  buf_set_byte(b, 25788, 101) +
  buf_set_byte(b, 25789, 46) +
  buf_set_byte(b, 25790, 101) +
  buf_set_byte(b, 25791, 108) +
  buf_set_byte(b, 25792, 102) +
  buf_set_byte(b, 25793, 0) in
  z != 999999999 ? b : b;

effect(mmap)

effect(mmap)
fn init_k_inv(b:int) -> int =
  let z = buf_set_byte(b, 17200, 123) +
  buf_set_byte(b, 17201, 34) +
  buf_set_byte(b, 17202, 111) +
  buf_set_byte(b, 17203, 107) +
  buf_set_byte(b, 17204, 34) +
  buf_set_byte(b, 17205, 58) +
  buf_set_byte(b, 17206, 102) +
  buf_set_byte(b, 17207, 97) +
  buf_set_byte(b, 17208, 108) +
  buf_set_byte(b, 17209, 115) +
  buf_set_byte(b, 17210, 101) +
  buf_set_byte(b, 17211, 44) +
  buf_set_byte(b, 17212, 34) +
  buf_set_byte(b, 17213, 114) +
  buf_set_byte(b, 17214, 101) +
  buf_set_byte(b, 17215, 97) +
  buf_set_byte(b, 17216, 115) +
  buf_set_byte(b, 17217, 111) +
  buf_set_byte(b, 17218, 110) +
  buf_set_byte(b, 17219, 34) +
  buf_set_byte(b, 17220, 58) +
  buf_set_byte(b, 17221, 34) +
  buf_set_byte(b, 17222, 105) +
  buf_set_byte(b, 17223, 110) +
  buf_set_byte(b, 17224, 118) +
  buf_set_byte(b, 17225, 97) +
  buf_set_byte(b, 17226, 108) +
  buf_set_byte(b, 17227, 105) +
  buf_set_byte(b, 17228, 100) +
  buf_set_byte(b, 17229, 95) +
  buf_set_byte(b, 17230, 98) +
  buf_set_byte(b, 17231, 97) +
  buf_set_byte(b, 17232, 116) +
  buf_set_byte(b, 17233, 99) +
  buf_set_byte(b, 17234, 104) +
  buf_set_byte(b, 17235, 34) +
  buf_set_byte(b, 17236, 125) +
  buf_set_byte(b, 17237, 10) +
  buf_set_byte(b, 17238, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_all_lits(b0:int) -> int =
  let b1 = init_k_0(b0) in
  let b2 = init_k_1(b1) in
  let b3 = init_k_2(b2) in
  let b4 = init_k_3(b3) in
  let b5 = init_k_4(b4) in
  let b6 = init_k_5(b5) in
  let b7 = init_k_6(b6) in
  let b8 = init_k_7(b7) in
  let b9 = init_k_8(b8) in
  let b10 = init_k_9(b9) in
  let b11 = init_k_10(b10) in
  let b12 = init_k_11(b11) in
  let b13 = init_k_12(b12) in
  let b14 = init_k_13(b13) in
  let b15 = init_k_14(b14) in
  let b16 = init_k_15(b15) in
  let b17 = init_k_16(b16) in
  let b18 = init_k_17(b17) in
  let b19 = init_k_18(b18) in
  let b20 = init_k_19(b19) in
  let b21 = init_k_20(b20) in
  let b22 = init_k_21(b21) in
  let b23 = init_k_22(b22) in
  let b24 = init_k_23(b23) in
  let b25 = init_k_24(b24) in
  let b26 = init_k_25(b25) in
  let b27 = init_k_26(b26) in
  let b28 = init_k_27(b27) in
  let b29 = init_k_28(b28) in
  let b30 = init_k_29(b29) in
  let b31 = init_k_30(b30) in
  let b32 = init_k_31(b31) in
  let b33 = init_k_32(b32) in
  let b34 = init_k_33(b33) in
  let b35 = init_k_34(b34) in
  let b36 = init_k_35(b35) in
  let b37 = init_k_36(b36) in
  let b38 = init_k_37(b37) in
  let b39 = init_k_38(b38) in
  let b40 = init_k_39(b39) in
  let b41 = init_k_40(b40) in
  let b42 = init_k_41(b41) in
  let b43 = init_k_42(b42) in
  let b44 = init_k_43(b43) in
  let b45 = init_k_44(b44) in
  let b46 = init_k_45(b45) in
  let b47 = init_k_46(b46) in
  let b48 = init_k_47(b47) in
  let b49 = init_k_48(b48) in
  let b50 = init_k_49(b49) in
  let b51 = init_k_50(b50) in
  init_k_inv(b51);


fn batch_mode(i:int) -> int = (i <= 16 ? (i <= 8 ? (i <= 4 ? (i <= 2 ? (i <= 1 ? (i <= 0 ? 3 : 2) : 3) : (i <= 3 ? 3 : 3)) : (i <= 6 ? (i <= 5 ? 3 : 3) : (i <= 7 ? 3 : 3))) : (i <= 12 ? (i <= 10 ? (i <= 9 ? 3 : 0) : (i <= 11 ? 3 : 3)) : (i <= 14 ? (i <= 13 ? 3 : 0) : (i <= 15 ? 3 : 3)))) : (i <= 24 ? (i <= 20 ? (i <= 18 ? (i <= 17 ? 3 : 3) : (i <= 19 ? 3 : 3)) : (i <= 22 ? (i <= 21 ? 3 : 3) : (i <= 23 ? 3 : 3))) : (i <= 28 ? (i <= 26 ? (i <= 25 ? 3 : 3) : (i <= 27 ? 3 : 3)) : (i <= 30 ? (i <= 29 ? 3 : 3) : (i <= 31 ? 3 : 3)))));
fn batch_off(i:int) -> int = (i <= 16 ? (i <= 8 ? (i <= 4 ? (i <= 2 ? (i <= 1 ? (i <= 0 ? 24576 : 24607) : 24649) : (i <= 3 ? 24689 : 24725)) : (i <= 6 ? (i <= 5 ? 24764 : 24799) : (i <= 7 ? 24843 : 24889))) : (i <= 12 ? (i <= 10 ? (i <= 9 ? 24931 : 24975) : (i <= 11 ? 25016 : 25060)) : (i <= 14 ? (i <= 13 ? 25098 : 25136) : (i <= 15 ? 25173 : 25210)))) : (i <= 24 ? (i <= 20 ? (i <= 18 ? (i <= 17 ? 25247 : 25278) : (i <= 19 ? 25312 : 25351)) : (i <= 22 ? (i <= 21 ? 25384 : 25419) : (i <= 23 ? 25456 : 25497))) : (i <= 28 ? (i <= 26 ? (i <= 25 ? 25535 : 25570) : (i <= 27 ? 25601 : 25631)) : (i <= 30 ? (i <= 29 ? 25661 : 25692) : (i <= 31 ? 25722 : 25756)))));
fn batch_len(i:int) -> int = (i <= 16 ? (i <= 8 ? (i <= 4 ? (i <= 2 ? (i <= 1 ? (i <= 0 ? 30 : 41) : 39) : (i <= 3 ? 35 : 38)) : (i <= 6 ? (i <= 5 ? 34 : 43) : (i <= 7 ? 45 : 41))) : (i <= 12 ? (i <= 10 ? (i <= 9 ? 43 : 40) : (i <= 11 ? 43 : 37)) : (i <= 14 ? (i <= 13 ? 37 : 36) : (i <= 15 ? 36 : 36)))) : (i <= 24 ? (i <= 20 ? (i <= 18 ? (i <= 17 ? 30 : 33) : (i <= 19 ? 38 : 32)) : (i <= 22 ? (i <= 21 ? 34 : 36) : (i <= 23 ? 40 : 37))) : (i <= 28 ? (i <= 26 ? (i <= 25 ? 34 : 30) : (i <= 27 ? 29 : 29)) : (i <= 30 ? (i <= 29 ? 30 : 29) : (i <= 31 ? 33 : 37)))));

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let dst = rd64(b, 440) in
  let src = rd64(b, 448) in
  buf_set_byte(b, dst + i, buf_byte(b, src + i)) != 999999999 ? b : b;

effect(mmap)
fn copy_bytes(b:int, dst:int, src:int, ln:int) -> int =
  let z = wr64(b, 440, dst) + wr64(b, 448, src) in
  z != 999999999 ? iterate(copy_bytes_step, ln, b) : b;

effect(mmap)
fn out_append_step(b:int, i:int) -> int =
  let ol = rd64(b, 24) in
  let src = rd64(b, 448) in
  let z = (ol + i < 8192) ? buf_set_byte(b, 6144 + ol + i, buf_byte(b, src + i)) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn out_append(b:int, src:int, ln:int) -> int =
  let ol = rd64(b, 24) in
  let z = wr64(b, 448, src) in
  let b1 = z != 999999999 ? iterate(out_append_step, ln, b) : b in
  let nw = ol + ln in
  wr64(b1, 24, nw < 8192 ? nw : 8192) != 999999999 ? b1 : b1;

effect(mmap)
fn out_append_num_step(b:int, i:int) -> int =
  let n = rd64(b, 32) in
  let v = rd64(b, 248) in
  let z = rd64(b, 40) != 0 ? 0 :
    (v == 0 && n > 0 ? wr64(b, 40, 1) :
      (let d = v - (v / 10) * 10 in
       buf_set_byte(b, 4864 + n, 48 + d) + wr64(b, 32, n + 1) + wr64(b, 248, v / 10))) in
  z != 999999999 ? b : b;

effect(mmap)
fn out_append_rev_step(b:int, i:int) -> int =
  let n = rd64(b, 32) in
  let ol = rd64(b, 24) in
  let z = (ol + i < 8192) ? buf_set_byte(b, 6144 + ol + i, buf_byte(b, 4864 + n - 1 - i)) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn out_append_u64(b:int, v:int) -> int =
  let z = wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 248, v) in
  let b1 = z != 999999999 ? iterate(out_append_num_step, 24, b) : b in
  let n = rd64(b1, 32) in
  let b2 = iterate(out_append_rev_step, n, b1) in
  let ol = rd64(b2, 24) in
  wr64(b2, 24, (ol + n) < 8192 ? (ol + n) : 8192) != 999999999 ? b2 : b2;

effect(mmap, write)
fn out_flush(b:int, fd:int) -> int =
  let ln = rd64(b, 24) in
  let _w = sys_write(fd, b + 6144, ln) in
  let _z = _w >= (0 - 1000000) ? wr64(b, 24, 0) : 0 in
  _z != 999999999 ? b : b;

effect(mmap)
fn set_reason(b:int, off:int, ln:int) -> int =
  (wr64(b, 56, off) + wr64(b, 64, ln)) != 999999999 ? b : b;

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  let idx = rd64(b, 456) in
  let dst = rd64(b, 440) in
  let c = cli_argv_byte(idx, i) in
  let z = rd64(b, 40) != 0 ? 0 :
    (c == 0 ? (buf_set_byte(b, dst + i, 0) + wr64(b, 40, 1)) :
              (buf_set_byte(b, dst + i, c) + wr64(b, 32, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_arg(b:int, arg_idx:int, dst:int) -> int =
  let z = wr64(b, 456, arg_idx) + wr64(b, 440, dst) + wr64(b, 40, 0) + wr64(b, 32, 0) + buf_set_byte(b, dst, 0) in
  let b1 = z != 999999999 ? iterate(copy_arg_step, 511, b) : b in
  buf_set_byte(b1, dst + rd64(b1, 32), 0) != 999999999 ? rd64(b1, 32) : rd64(b1, 32);

effect(mmap)
fn cmp_eq_step(b:int, i:int) -> int =
  let a = rd64(b, 440) in
  let c = rd64(b, 448) in
  let z = buf_byte(b, a + i) != buf_byte(b, c + i) ? wr64(b, 48, 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn buf_eq(b:int, a:int, alen:int, c:int, clen:int) -> int =
  alen != clen ? 0 :
  (let z = wr64(b, 440, a) + wr64(b, 448, c) + wr64(b, 48, 0) in
   let b1 = z != 999999999 ? iterate(cmp_eq_step, alen, b) : b in
   rd64(b1, 48) == 0 ? 1 : 0);

effect(mmap)
fn parse_u32_step(b:int, i:int) -> int =
  let c = buf_byte(b, 3072 + i) in
  let z = (c < 48 || c > 57) ? wr64(b, 240, 0) : wr64(b, 248, rd64(b, 248) * 10 + (c - 48)) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_arg2_u32(b:int, ln:int) -> int =
  ln <= 0 || ln > 9 ? (wr64(b, 240, 0) != 999999999 ? 0 : 0) :
  (let z = wr64(b, 240, 1) + wr64(b, 248, 0) in
   let b1 = z != 999999999 ? iterate(parse_u32_step, ln, b) : b in
   rd64(b1, 240) == 1 ? rd64(b1, 248) : 0);

effect(mmap)
fn check_ph_step(b:int, i:int) -> int =
  let base = rd64(b, 176) in
  let phoff = rd64(b, 200) in
  let phent = rd64(b, 208) in
  let pt = rd32(b, base + phoff + i * phent) in
  let z = (pt == 3 ? wr64(b, 160, rd64(b, 160) + 1) : 0) +
          (pt == 2 ? wr64(b, 192, rd64(b, 192) + 1) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn check_elf64_static(b:int, base:int, ln:int) -> int =
  let z0 = wr64(b, 160, 0) + wr64(b, 192, 0) + wr64(b, 176, base) in
  z0 == 999999999 ? 1 :
  ln < 64 ? 1 :
  (buf_byte(b, base) != 127 || buf_byte(b, base + 1) != 69 || buf_byte(b, base + 2) != 76 || buf_byte(b, base + 3) != 70) ? 2 :
  buf_byte(b, base + 4) != 2 ? 3 :
  buf_byte(b, base + 5) != 1 ? 4 :
  rd16(b, base + 18) != 62 ? 5 :
  (let phoff = rd64(b, base + 32) in
   let phent = rd16(b, base + 54) in
   let phnum = rd16(b, base + 56) in
   (phent < 56 || phnum == 0) ? 6 :
   (phoff < 0 || phoff + phnum * phent > ln) ? 7 :
   (let z1 = wr64(b, 200, phoff) + wr64(b, 208, phent) + wr64(b, 216, phnum) in
    let b1 = z1 != 999999999 ? iterate(check_ph_step, phnum, b) : b in
    (rd64(b1, 160) != 0 || rd64(b1, 192) != 0) ? 8 : 0));

effect(mmap, read)
fn read_loop_step(b:int, _k:int) -> int =
  let st = rd64(b, 8) in
  let fd = rd64(b, 16) in
  let tot = rd64(b, 0) in
  let sz = rd64(b, 432) in
  let z = (st != 0 || tot >= sz) ? 0 :
    (let n = sys_read(fd, b + 32768 + tot, sz - tot) in
     n <= 0 ? wr64(b, 8, 2) : wr64(b, 0, tot + n)) in
  z != 999999999 ? b : b;

effect(mmap)
fn join_path(b:int, root_off:int, root_ln:int, rel_off:int, rel_ln:int) -> int =
  let has_slash = (root_ln > 0 && buf_byte(b, root_off + root_ln - 1) == 47) ? 1 : 0 in
  let need = root_ln + (has_slash == 0 ? 1 : 0) + rel_ln in
  need >= 512 ? 0 :
  (let b1 = copy_bytes(b, 2048, root_off, root_ln) in
   let mid = has_slash == 0 ? (buf_set_byte(b1, 2048 + root_ln, 47) != 999999999 ? root_ln + 1 : root_ln + 1) : root_ln in
   let b2 = copy_bytes(b1, 2048 + mid, rel_off, rel_ln) in
   buf_set_byte(b2, 2048 + mid + rel_ln, 0) != 999999999 ? 1 : 1);

effect(mmap)
fn zero_payload(b:int, i:int) -> int =
  buf_set_byte(b, 4672 + i, 0) != 999999999 ? b : b;

effect(mmap, openat, read, write, close, fstat, fork, pipe2, dup2, execve, wait4, exit)
fn run_probe(b:int, probe_mode:int) -> int =
  let need_pipe = probe_mode != 0 ? 1 : 0 in
  let pr = need_pipe == 1 ? sys_pipe2(b + 4608, 0) : 0 in
  pr < 0 ? (set_reason(b, 16746, 11) != 999999999 ? 0 : 0) :
  (let pid = sys_fork() in
   pid < 0 ?
     (let _c = need_pipe == 1 ? (sys_close(rd32(b, 4608)) + sys_close(rd32(b, 4612))) : 0 in
      let _r = _c != 999999999 ? set_reason(b, 16758, 11) : b in
      _r != 999999999 ? 0 : 0) :
   pid == 0 ?
     (let dn = sys_openat(0 - 100, b + 16471, 1, 0) in
      let _d1 = dn >= 0 ? (sys_dup2(dn, 1) + sys_dup2(dn, 2) + (dn > 2 ? sys_close(dn) : 0)) : 0 in
      let _in = need_pipe == 1 ?
        (let rfd = rd32(b, 4608) in
         let wfd = rd32(b, 4612) in
         sys_close(wfd) + sys_dup2(rfd, 0) + (rfd > 2 ? sys_close(rfd) : 0)) :
        (let dnr = sys_openat(0 - 100, b + 16471, 0, 0) in
         dnr >= 0 ? (sys_dup2(dnr, 0) + (dnr > 2 ? sys_close(dnr) : 0)) : 0) in
      let flag_off = probe_mode == 1 ? 16492 :
                     (probe_mode == 2 ? 16502 : 16481) in
      let zarg = (_d1 + _in) != 999999999 ?
        (wr64(b, 4624, b + 2048) +
         wr64(b, 4632, probe_mode == 3 ? 0 : (b + flag_off)) +
         wr64(b, 4640, 0) +
         wr64(b, 4648, 0)) : 0 in
      let ex = zarg != 999999999 ? sys_execve(b + 2048, b + 4624, b + 4648) : 0 in
      sys_exit(ex >= (0 - 1000000) ? 127 : 127)) :
   (let _pw = need_pipe == 1 ?
      (let rfd = rd32(b, 4608) in
       let wfd = rd32(b, 4612) in
       let _cr = sys_close(rfd) in
       let _wp = _cr != 999999999 ?
         (probe_mode == 1 ?
           (let z = wr64(b, 4672, 100) in z != 999999999 ? sys_write(wfd, b + 4672, 8) : 0) :
          probe_mode == 2 ?
           (let z = buf_set_byte(b, 4672, 97) + buf_set_byte(b, 4673, 98) + buf_set_byte(b, 4674, 99) in
            z != 999999999 ? sys_write(wfd, b + 4672, 3) : 0) :
           (let b1 = iterate(zero_payload, 88, b) in
            let z = buf_set_byte(b1, 4672, 8) + buf_set_byte(b1, 4680, 8) +
                    buf_set_byte(b1, 4696, 100) + buf_set_byte(b1, 4700, 3) in
            z != 999999999 ? sys_write(wfd, b1 + 4672, 88) : 0)) : 0 in
       sys_close(wfd) + _wp) : 0 in
    let _zw = _pw != 999999999 ? wr32(b, 4616, 0) : 0 in
    let wr = _zw != 999999999 ? sys_wait4(pid, b + 4616, 0, 0) : (0 - 1) in
    wr < 0 ? (set_reason(b, 16770, 12) != 999999999 ? 0 : 0) :
    (let st = rd32(b, 4616) in
     let exited = (st & 127) == 0 ? 1 : 0 in
     let rc = (st >> 8) & 255 in
     (exited == 0 || rc != 0) ?
       (set_reason(b, 16783, 12) != 999999999 ? 0 : 0) :
       (set_reason(b, 16574, 2) != 999999999 ? 1 : 1))));

effect(mmap, openat, read, close, fstat)
fn read_and_verify_file(b:int, use_sha:int, exp_off:int) -> int =
  let fd = sys_openat(0 - 100, b + 2048, 655360, 0) in
  fd < 0 ? (set_reason(b, 16623, 11) != 999999999 ? 0 : 0) :
  (let fr = sys_fstat(fd, b + 1792) in
   fr < 0 ?
     (let _c = sys_close(fd) in
      let _r = _c != 999999999 ? set_reason(b, 16635, 12) : b in
      _r != 999999999 ? 0 : 0) :
   (let mode = rd32(b, 1792 + 24) in
    let sz = rd64(b, 1792 + 48) in
    (mode & 61440) != 32768 ?
      (let _c = sys_close(fd) in
       let _r = _c != 999999999 ? set_reason(b, 16648, 16) : b in
       _r != 999999999 ? 0 : 0) :
    (mode & 73) == 0 ?
      (let _c = sys_close(fd) in
       let _r = _c != 999999999 ? set_reason(b, 16665, 14) : b in
       _r != 999999999 ? 0 : 0) :
    (sz <= 0 || sz > 131072) ?
      (let _c = sys_close(fd) in
       let _r = _c != 999999999 ? set_reason(b, 16680, 17) : b in
       _r != 999999999 ? 0 : 0) :
    (let z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, fd) + wr64(b, 432, sz) in
     let b1 = z != 999999999 ? iterate(read_loop_step, 1024, b) : b in
     let _c = sys_close(fd) in
     let got = _c != 999999999 ? rd64(b1, 0) : 0 in
     (rd64(b1, 8) != 0 || got != sz) ?
       (set_reason(b1, 16698, 11) != 999999999 ? 0 : 0) :
     check_elf64_static(b1, 32768, got) != 0 ?
       (set_reason(b1, 16710, 19) != 999999999 ? 0 : 0) :
     use_sha == 0 ?
       (set_reason(b1, 16574, 2) != 999999999 ? 1 : 1) :
     (let b2 = sha256_buf_hex(b1, 32768, got) in
      buf_eq(b2, 1664, 64, exp_off, rd64(b2, 152)) == 0 ?
        (set_reason(b2, 16730, 15) != 999999999 ? 0 : 0) :
        (set_reason(b2, 16574, 2) != 999999999 ? 1 : 1)))));

effect(mmap)
fn zero_synth(b:int, i:int) -> int =
  buf_set_byte(b, 32768 + i, 0) != 999999999 ? b : b;

effect(mmap, write, exit)
fn do_selftest(b:int) -> int =
  let z0 = buf_set_byte(b, 1728, 97) + buf_set_byte(b, 1729, 98) + buf_set_byte(b, 1730, 99) in
  let b1 = z0 != 999999999 ? sha256_buf_hex(b, 1728, 3) : b in
  let sha_ok = buf_eq(b1, 1664, 64, 16509, 64) in
  let b2 = iterate(zero_synth, 128, b1) in
  let z1 = buf_set_byte(b2, 32768, 127) + buf_set_byte(b2, 32769, 69) + buf_set_byte(b2, 32770, 76) + buf_set_byte(b2, 32771, 70) +
           buf_set_byte(b2, 32772, 2) + buf_set_byte(b2, 32773, 1) +
           buf_set_byte(b2, 32786, 62) + buf_set_byte(b2, 32800, 64) +
           buf_set_byte(b2, 32822, 56) + buf_set_byte(b2, 32824, 1) +
           buf_set_byte(b2, 32832, 1) in
  let e1 = z1 != 999999999 ? check_elf64_static(b2, 32768, 128) : 9 in
  let z2 = buf_set_byte(b2, 32832, 3) in
  let e2 = z2 != 999999999 ? check_elf64_static(b2, 32768, 128) : 0 in
  (sha_ok == 1 && e1 == 0 && rd64(b2, 160) == 0 && rd64(b2, 192) == 0 && e2 != 0 && rd64(b2, 160) == 1) ?
    (let b3 = out_append(b, 16919, 76) in
     let _f = out_flush(b3, 1) in
     sys_exit(_f != 999999999 ? 0 : 0)) :
    (let b3 = out_append(b, 16996, 58) in
     let _f = out_flush(b3, 2) in
     sys_exit(_f != 999999999 ? 1 : 1));

effect(mmap, openat, read, write, close, fstat, fork, pipe2, dup2, execve, wait4, exit)
fn verify_all_step(b:int, i:int) -> int =
  let bnum = i + 1 in
  let pmode = batch_mode(i) in
  let roff = batch_off(i) in
  let rln = batch_len(i) in
  let j_ok = join_path(b, 2560, rd64(b, 80), roff, rln) in
  let ok = j_ok == 0 ?
    (set_reason(b, 16609, 13) != 999999999 ? 0 : 0) :
    (read_and_verify_file(b, 0, 0) == 1 ? run_probe(b, pmode) : 0) in
  ok == 1 ?
    (wr64(b, 96, rd64(b, 96) + 1) != 999999999 ? b : b) :
    (let f = rd64(b, 104) in
     let z = f == 0 ?
       (wr64(b, 112, bnum) + wr64(b, 120, rd64(b, 56)) + wr64(b, 128, rd64(b, 64))) : 0 in
     (z + wr64(b, 104, f + 1)) != 999999999 ? b : b);

effect(mmap, openat, read, write, close, fstat, fork, pipe2, dup2, execve, wait4, exit)
fn do_check_file(b:int) -> int =
  let _l2 = copy_arg(b, 2, 2048) in
  let l3 = copy_arg(b, 3, 3072) in
  let _z = wr64(b, 152, l3) in
  let ok = (_l2 >= 0 && _z != 999999999) ? read_and_verify_file(b, 1, 3072) : 0 in
  let b1 = out_append(b, 17055, 6) in
  let b2 = ok == 1 ? out_append(b1, 17062, 4) : out_append(b1, 17067, 5) in
  let b3 = out_append(b2, 17073, 11) in
  let b4 = out_append(b3, rd64(b3, 56), rd64(b3, 64)) in
  let b5 = out_append(b4, 17085, 3) in
  let _f = out_flush(b5, ok == 1 ? 1 : 2) in
  let _rc = ok == 1 ? 0 : 3 in sys_exit(_f != 999999999 ? _rc : 3);

effect(mmap, openat, read, write, close, fstat, fork, pipe2, dup2, execve, wait4, exit)
fn do_verify_batch(b:int, argc:int) -> int =
  let l2 = copy_arg(b, 2, 3072) in
  let bn = parse_arg2_u32(b, l2) in
  (rd64(b, 240) == 0 || bn < 1 || bn > 33) ?
    (let b1 = out_append(b, 17200, 38) in
     let _f = out_flush(b1, 2) in
     sys_exit(_f != 999999999 ? 2 : 2)) :
  let rlen = argc == 4 ? copy_arg(b, 3, 2560) :
     (let bd = copy_bytes(b, 2560, 16436, 34) in
      buf_set_byte(bd, 2560 + 34, 0) != 999999999 ? 34 : 34) in
   let idx = bn - 1 in
   let j_ok = join_path(b, 2560, rlen, batch_off(idx), batch_len(idx)) in
   let ok = j_ok == 0 ?
     (set_reason(b, 16609, 13) != 999999999 ? 0 : 0) :
     (read_and_verify_file(b, 0, 0) == 1 ? run_probe(b, batch_mode(idx)) : 0) in
   let b1 = out_append(b, 17089, 6) in
   let b2 = ok == 1 ? out_append(b1, 17062, 4) : out_append(b1, 17067, 5) in
   let b3 = out_append(b2, 17096, 9) in
   let b4 = out_append_u64(b3, bn) in
   let b5 = out_append(b4, 17106, 11) in
   let b6 = out_append(b5, rd64(b5, 56), rd64(b5, 64)) in
   let b7 = out_append(b6, 17085, 3) in
   let _f = out_flush(b7, ok == 1 ? 1 : 2) in
   let _rc = ok == 1 ? 0 : 3 in sys_exit(_f != 999999999 ? _rc : 3);

effect(mmap, openat, read, write, close, fstat, fork, pipe2, dup2, execve, wait4, exit)
fn do_verify_all(b:int, argc:int) -> int =
  let rlen = argc == 3 ? copy_arg(b, 2, 2560) :
     (let bd = copy_bytes(b, 2560, 16436, 34) in
      buf_set_byte(bd, 2560 + 34, 0) != 999999999 ? 34 : 34) in
  let z = wr64(b, 80, rlen) + wr64(b, 96, 0) + wr64(b, 104, 0) + wr64(b, 112, 0) in
  let b1 = z != 999999999 ? iterate(verify_all_step, 33, b) : b in
  let passed = rd64(b1, 96) in
  let failed = rd64(b1, 104) in
  let b2 = out_append(b1, 17118, 6) in
  let b3 = failed == 0 ? out_append(b2, 17062, 4) : out_append(b2, 17067, 5) in
  let b4 = out_append(b3, 17125, 21) in
  let b5 = out_append_u64(b4, passed) in
  let b6 = out_append(b5, 17147, 10) in
  let b7 = out_append_u64(b6, failed) in
  let b8 = failed > 0 ?
    (let c1 = out_append(b7, 17158, 20) in
     let c2 = out_append_u64(c1, rd64(c1, 112)) in
     let c3 = out_append(c2, 17179, 11) in
     let c4 = out_append(c3, rd64(c3, 120), rd64(c3, 128)) in
     out_append(c4, 17085, 3)) :
    out_append(b7, 17191, 2) in
  let _f = out_flush(b8, failed == 0 ? 1 : 2) in
  sys_exit(_f != 999999999 ? (failed == 0 ? 0 : 3) : 3);

effect(mmap, openat, read, write, close, fstat, fork, pipe2, dup2, execve, wait4, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(524288) in
  let b = init_all_lits(b0) in
  let argc = cli_argc() in
  argc < 2 ?
    (let b1 = out_append(b, 16812, 37) in
     let _f = out_flush(b1, 2) in
     sys_exit(_f != 999999999 ? 2 : 2)) :
  (let l1 = copy_arg(b, 1, 3584) in
   (argc == 2 && buf_eq(b, 3584, l1, 16384, 10) == 1) ? do_selftest(b) :
   (argc == 4 && buf_eq(b, 3584, l1, 16395, 12) == 1) ? do_check_file(b) :
   ((argc == 3 || argc == 4) && buf_eq(b, 3584, l1, 16408, 14) == 1) ? do_verify_batch(b, argc) :
   ((argc == 2 || argc == 3) && buf_eq(b, 3584, l1, 16423, 12) == 1) ? do_verify_all(b, argc) :
   (let b1 = out_append(b, 16850, 33) in
    let _f = out_flush(b1, 2) in
    sys_exit(_f != 999999999 ? 2 : 2)));
