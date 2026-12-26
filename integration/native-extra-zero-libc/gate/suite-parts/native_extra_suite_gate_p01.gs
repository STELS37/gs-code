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
