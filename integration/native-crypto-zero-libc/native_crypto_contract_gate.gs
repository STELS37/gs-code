// Pure-GS zero-libc replacement for integration/native-crypto-zero-libc/native_crypto_contract_gate.c
// Zero direct recursion (iterate-only). Modes: --selftest | --sha256 | --sha3-256

fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn rotl64(x:int, n:int) -> int =
  (x << n) | ((x >> (64 - n)) & ((1 << n) - 1));

fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

fn aes_sbox(i:int) -> int =
  (i <= 127 ? (i <= 63 ? (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 99 : 124) : (i <= 2 ? 119 : 123)) : (i <= 5 ? (i <= 4 ? 242 : 107) : (i <= 6 ? 111 : 197))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 48 : 1) : (i <= 10 ? 103 : 43)) : (i <= 13 ? (i <= 12 ? 254 : 215) : (i <= 14 ? 171 : 118)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 202 : 130) : (i <= 18 ? 201 : 125)) : (i <= 21 ? (i <= 20 ? 250 : 89) : (i <= 22 ? 71 : 240))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 173 : 212) : (i <= 26 ? 162 : 175)) : (i <= 29 ? (i <= 28 ? 156 : 164) : (i <= 30 ? 114 : 192))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 183 : 253) : (i <= 34 ? 147 : 38)) : (i <= 37 ? (i <= 36 ? 54 : 63) : (i <= 38 ? 247 : 204))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 52 : 165) : (i <= 42 ? 229 : 241)) : (i <= 45 ? (i <= 44 ? 113 : 216) : (i <= 46 ? 49 : 21)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 4 : 199) : (i <= 50 ? 35 : 195)) : (i <= 53 ? (i <= 52 ? 24 : 150) : (i <= 54 ? 5 : 154))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 7 : 18) : (i <= 58 ? 128 : 226)) : (i <= 61 ? (i <= 60 ? 235 : 39) : (i <= 62 ? 178 : 117)))))) : (i <= 95 ? (i <= 79 ? (i <= 71 ? (i <= 67 ? (i <= 65 ? (i <= 64 ? 9 : 131) : (i <= 66 ? 44 : 26)) : (i <= 69 ? (i <= 68 ? 27 : 110) : (i <= 70 ? 90 : 160))) : (i <= 75 ? (i <= 73 ? (i <= 72 ? 82 : 59) : (i <= 74 ? 214 : 179)) : (i <= 77 ? (i <= 76 ? 41 : 227) : (i <= 78 ? 47 : 132)))) : (i <= 87 ? (i <= 83 ? (i <= 81 ? (i <= 80 ? 83 : 209) : (i <= 82 ? 0 : 237)) : (i <= 85 ? (i <= 84 ? 32 : 252) : (i <= 86 ? 177 : 91))) : (i <= 91 ? (i <= 89 ? (i <= 88 ? 106 : 203) : (i <= 90 ? 190 : 57)) : (i <= 93 ? (i <= 92 ? 74 : 76) : (i <= 94 ? 88 : 207))))) : (i <= 111 ? (i <= 103 ? (i <= 99 ? (i <= 97 ? (i <= 96 ? 208 : 239) : (i <= 98 ? 170 : 251)) : (i <= 101 ? (i <= 100 ? 67 : 77) : (i <= 102 ? 51 : 133))) : (i <= 107 ? (i <= 105 ? (i <= 104 ? 69 : 249) : (i <= 106 ? 2 : 127)) : (i <= 109 ? (i <= 108 ? 80 : 60) : (i <= 110 ? 159 : 168)))) : (i <= 119 ? (i <= 115 ? (i <= 113 ? (i <= 112 ? 81 : 163) : (i <= 114 ? 64 : 143)) : (i <= 117 ? (i <= 116 ? 146 : 157) : (i <= 118 ? 56 : 245))) : (i <= 123 ? (i <= 121 ? (i <= 120 ? 188 : 182) : (i <= 122 ? 218 : 33)) : (i <= 125 ? (i <= 124 ? 16 : 255) : (i <= 126 ? 243 : 210))))))) : (i <= 191 ? (i <= 159 ? (i <= 143 ? (i <= 135 ? (i <= 131 ? (i <= 129 ? (i <= 128 ? 205 : 12) : (i <= 130 ? 19 : 236)) : (i <= 133 ? (i <= 132 ? 95 : 151) : (i <= 134 ? 68 : 23))) : (i <= 139 ? (i <= 137 ? (i <= 136 ? 196 : 167) : (i <= 138 ? 126 : 61)) : (i <= 141 ? (i <= 140 ? 100 : 93) : (i <= 142 ? 25 : 115)))) : (i <= 151 ? (i <= 147 ? (i <= 145 ? (i <= 144 ? 96 : 129) : (i <= 146 ? 79 : 220)) : (i <= 149 ? (i <= 148 ? 34 : 42) : (i <= 150 ? 144 : 136))) : (i <= 155 ? (i <= 153 ? (i <= 152 ? 70 : 238) : (i <= 154 ? 184 : 20)) : (i <= 157 ? (i <= 156 ? 222 : 94) : (i <= 158 ? 11 : 219))))) : (i <= 175 ? (i <= 167 ? (i <= 163 ? (i <= 161 ? (i <= 160 ? 224 : 50) : (i <= 162 ? 58 : 10)) : (i <= 165 ? (i <= 164 ? 73 : 6) : (i <= 166 ? 36 : 92))) : (i <= 171 ? (i <= 169 ? (i <= 168 ? 194 : 211) : (i <= 170 ? 172 : 98)) : (i <= 173 ? (i <= 172 ? 145 : 149) : (i <= 174 ? 228 : 121)))) : (i <= 183 ? (i <= 179 ? (i <= 177 ? (i <= 176 ? 231 : 200) : (i <= 178 ? 55 : 109)) : (i <= 181 ? (i <= 180 ? 141 : 213) : (i <= 182 ? 78 : 169))) : (i <= 187 ? (i <= 185 ? (i <= 184 ? 108 : 86) : (i <= 186 ? 244 : 234)) : (i <= 189 ? (i <= 188 ? 101 : 122) : (i <= 190 ? 174 : 8)))))) : (i <= 223 ? (i <= 207 ? (i <= 199 ? (i <= 195 ? (i <= 193 ? (i <= 192 ? 186 : 120) : (i <= 194 ? 37 : 46)) : (i <= 197 ? (i <= 196 ? 28 : 166) : (i <= 198 ? 180 : 198))) : (i <= 203 ? (i <= 201 ? (i <= 200 ? 232 : 221) : (i <= 202 ? 116 : 31)) : (i <= 205 ? (i <= 204 ? 75 : 189) : (i <= 206 ? 139 : 138)))) : (i <= 215 ? (i <= 211 ? (i <= 209 ? (i <= 208 ? 112 : 62) : (i <= 210 ? 181 : 102)) : (i <= 213 ? (i <= 212 ? 72 : 3) : (i <= 214 ? 246 : 14))) : (i <= 219 ? (i <= 217 ? (i <= 216 ? 97 : 53) : (i <= 218 ? 87 : 185)) : (i <= 221 ? (i <= 220 ? 134 : 193) : (i <= 222 ? 29 : 158))))) : (i <= 239 ? (i <= 231 ? (i <= 227 ? (i <= 225 ? (i <= 224 ? 225 : 248) : (i <= 226 ? 152 : 17)) : (i <= 229 ? (i <= 228 ? 105 : 217) : (i <= 230 ? 142 : 148))) : (i <= 235 ? (i <= 233 ? (i <= 232 ? 155 : 30) : (i <= 234 ? 135 : 233)) : (i <= 237 ? (i <= 236 ? 206 : 85) : (i <= 238 ? 40 : 223)))) : (i <= 247 ? (i <= 243 ? (i <= 241 ? (i <= 240 ? 140 : 161) : (i <= 242 ? 137 : 13)) : (i <= 245 ? (i <= 244 ? 191 : 230) : (i <= 246 ? 66 : 104))) : (i <= 251 ? (i <= 249 ? (i <= 248 ? 65 : 153) : (i <= 250 ? 45 : 15)) : (i <= 253 ? (i <= 252 ? 176 : 84) : (i <= 254 ? 187 : 22))))))));

fn keccak_rc(i:int) -> int =
  (i <= 11 ? (i <= 5 ? (i <= 2 ? (i <= 1 ? (i <= 0 ? 1 : 32898) : -9223372036854742902) : (i <= 4 ? (i <= 3 ? -9223372034707259392 : 32907) : 2147483649)) : (i <= 8 ? (i <= 7 ? (i <= 6 ? -9223372034707259263 : -9223372036854743031) : 138) : (i <= 10 ? (i <= 9 ? 136 : 2147516425) : 2147483658))) : (i <= 17 ? (i <= 14 ? (i <= 13 ? (i <= 12 ? 2147516555 : -9223372036854775669) : -9223372036854742903) : (i <= 16 ? (i <= 15 ? -9223372036854743037 : -9223372036854743038) : -9223372036854775680)) : (i <= 20 ? (i <= 19 ? (i <= 18 ? 32778 : -9223372034707292150) : -9223372034707259263) : (i <= 22 ? (i <= 21 ? -9223372036854742912 : 2147483649) : -9223372034707259384))));

fn keccak_rotc(i:int) -> int =
  (i <= 11 ? (i <= 5 ? (i <= 2 ? (i <= 1 ? (i <= 0 ? 1 : 3) : 6) : (i <= 4 ? (i <= 3 ? 10 : 15) : 21)) : (i <= 8 ? (i <= 7 ? (i <= 6 ? 28 : 36) : 45) : (i <= 10 ? (i <= 9 ? 55 : 2) : 14))) : (i <= 17 ? (i <= 14 ? (i <= 13 ? (i <= 12 ? 27 : 41) : 56) : (i <= 16 ? (i <= 15 ? 8 : 25) : 43)) : (i <= 20 ? (i <= 19 ? (i <= 18 ? 62 : 18) : 39) : (i <= 22 ? (i <= 21 ? 61 : 20) : 44))));

fn keccak_piln(i:int) -> int =
  (i <= 11 ? (i <= 5 ? (i <= 2 ? (i <= 1 ? (i <= 0 ? 10 : 7) : 11) : (i <= 4 ? (i <= 3 ? 17 : 18) : 3)) : (i <= 8 ? (i <= 7 ? (i <= 6 ? 5 : 16) : 8) : (i <= 10 ? (i <= 9 ? 21 : 24) : 4))) : (i <= 17 ? (i <= 14 ? (i <= 13 ? (i <= 12 ? 15 : 23) : 19) : (i <= 16 ? (i <= 15 ? 13 : 12) : 2)) : (i <= 20 ? (i <= 19 ? (i <= 18 ? 20 : 14) : 22) : (i <= 22 ? (i <= 21 ? 9 : 6) : 1))));

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let _c4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let _c5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let _c6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let _c7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) != 999999999 ? 0 : 0;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off + 0)
  + (buf_byte(b, off + 1) << 8)
  + (buf_byte(b, off + 2) << 16)
  + (buf_byte(b, off + 3) << 24)
  + (buf_byte(b, off + 4) << 32)
  + (buf_byte(b, off + 5) << 40)
  + (buf_byte(b, off + 6) << 48)
  + (buf_byte(b, off + 7) << 56);

effect(mmap)
fn rd64_be(b:int, off:int) -> int =
  (buf_byte(b, off + 0) << 56)
  | (buf_byte(b, off + 1) << 48)
  | (buf_byte(b, off + 2) << 40)
  | (buf_byte(b, off + 3) << 32)
  | (buf_byte(b, off + 4) << 24)
  | (buf_byte(b, off + 5) << 16)
  | (buf_byte(b, off + 6) << 8)
  | buf_byte(b, off + 7);

effect(mmap)
fn wr64_be(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, (v >> 56) & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 48) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 40) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 32) & 255) in
  let _c4 = buf_set_byte(b, off + 4, (v >> 24) & 255) in
  let _c5 = buf_set_byte(b, off + 5, (v >> 16) & 255) in
  let _c6 = buf_set_byte(b, off + 6, (v >> 8) & 255) in
  let _c7 = buf_set_byte(b, off + 7, v & 255) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) != 999999999 ? 0 : 0;

effect(mmap)
fn rd32_be(b:int, off:int) -> int =
  (buf_byte(b, off + 0) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3);

effect(mmap)
fn wr32_be(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, (v >> 24) & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 16) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 8) & 255) in
  let _c3 = buf_set_byte(b, off + 3, v & 255) in
  (_c0 + _c1 + _c2 + _c3) != 999999999 ? 0 : 0;

// Scratch slots (1800..2047):
//   1800..1824: copy_argv_z
//   1832: mz_off
//   1840: mc_dst, 1848: mc_src
//   1856: eq_a, 1864: eq_b, 1872: eq_diff
//   1880: s3_src, 1888: s3_pos
//   1896: aes_rcon, 1900: gcm_rc
//   1904: xr_rk
//   1912: gh_z0, 1920: gh_z1, 1928: gh_v0, 1936: gh_v1, 1944: gh_byte
//   1952: gx_dst, 1960: gx_src, 1968: gx_ks
//   1976: gl_src, 1984: gl_len
//   1992: gs_pt, 2000: gs_ct, 2008: gs_len
//   2016: rd_done, 2024: rd_total
//   2032: dec_v, 2040: dec_n, 2048: dec_done (move dec buf to 3600..3631)

effect(mmap)
fn mem_zero_step(b:int, i:int) -> int =
  buf_set_byte(b, rd64(b, 1832) + i, 0) != 999999999 ? b : b;

effect(mmap)
fn mem_zero(b:int, off:int, n:int) -> int =
  n == 0 ? b : (wr64(b, 1832, off) != 999999999 ? iterate(mem_zero_step, n, b) : b);

effect(mmap)
fn mem_copy_step(b:int, i:int) -> int =
  buf_set_byte(b, rd64(b, 1840) + i, buf_byte(b, rd64(b, 1848) + i)) != 999999999 ? b : b;

effect(mmap)
fn mem_copy(b:int, dst:int, src:int, n:int) -> int =
  n == 0 ? b : (
    let z = wr64(b, 1840, dst) + wr64(b, 1848, src) in
    z != 999999999 ? iterate(mem_copy_step, n, b) : b
  );

effect(mmap)
fn mem_eq_step(b:int, i:int) -> int =
  let d = rd64(b, 1872) | (buf_byte(b, rd64(b, 1856) + i) ^ buf_byte(b, rd64(b, 1864) + i)) in
  wr64(b, 1872, d) != 999999999 ? b : b;

effect(mmap)
fn mem_eq_ct(b:int, a:int, c:int, n:int) -> int =
  let z = wr64(b, 1856, a) + wr64(b, 1864, c) + wr64(b, 1872, 0) in
  let b1 = z != 999999999 ? iterate(mem_eq_step, n, b) : b in
  rd64(b1, 1872) == 0 ? 1 : 0;

// ---------- FIPS 180-4 SHA-256 ----------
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
fn sha_emit_raw_hex(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let r = 1600 + i * 4 in
  let p = 1664 + i * 8 in
  let z =
    buf_set_byte(b, r, (w >> 24) & 255) + buf_set_byte(b, r + 1, (w >> 16) & 255) +
    buf_set_byte(b, r + 2, (w >> 8) & 255) + buf_set_byte(b, r + 3, w & 255) +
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
  iterate(sha_emit_raw_hex, 8, b5);

// ---------- FIPS 202 SHA3-256 (Keccak-f[1600]) ----------
// st[25] at 2048..2247, buf[136] at 2256..2391, bc[5] at 2400..2439, t at 2448
effect(mmap)
fn kec_theta_bc(b:int, i:int) -> int =
  let v = rd64(b, 2048 + i * 8) ^ rd64(b, 2048 + (i + 5) * 8) ^ rd64(b, 2048 + (i + 10) * 8) ^
          rd64(b, 2048 + (i + 15) * 8) ^ rd64(b, 2048 + (i + 20) * 8) in
  wr64(b, 2400 + i * 8, v) != 999999999 ? b : b;

effect(mmap)
fn kec_theta_xor(b:int, i:int) -> int =
  let t = rd64(b, 2400 + ((i + 4) % 5) * 8) ^ rotl64(rd64(b, 2400 + ((i + 1) % 5) * 8), 1) in
  let z = wr64(b, 2048 + i * 8, rd64(b, 2048 + i * 8) ^ t) +
          wr64(b, 2048 + (i + 5) * 8, rd64(b, 2048 + (i + 5) * 8) ^ t) +
          wr64(b, 2048 + (i + 10) * 8, rd64(b, 2048 + (i + 10) * 8) ^ t) +
          wr64(b, 2048 + (i + 15) * 8, rd64(b, 2048 + (i + 15) * 8) ^ t) +
          wr64(b, 2048 + (i + 20) * 8, rd64(b, 2048 + (i + 20) * 8) ^ t) in
  z != 999999999 ? b : b;

effect(mmap)
fn kec_rhopi(b:int, i:int) -> int =
  let j = keccak_piln(i) in
  let t = rd64(b, 2448) in
  let s = rd64(b, 2048 + j * 8) in
  let z = wr64(b, 2048 + j * 8, rotl64(t, keccak_rotc(i))) + wr64(b, 2448, s) in
  z != 999999999 ? b : b;

effect(mmap)
fn kec_chi_row(b:int, row:int) -> int =
  let j = row * 5 in
  let b0 = rd64(b, 2048 + j * 8) in
  let b1 = rd64(b, 2048 + (j + 1) * 8) in
  let b2 = rd64(b, 2048 + (j + 2) * 8) in
  let b3 = rd64(b, 2048 + (j + 3) * 8) in
  let b4 = rd64(b, 2048 + (j + 4) * 8) in
  let z = wr64(b, 2048 + j * 8, b0 ^ ((b1 ^ -1) & b2)) +
          wr64(b, 2048 + (j + 1) * 8, b1 ^ ((b2 ^ -1) & b3)) +
          wr64(b, 2048 + (j + 2) * 8, b2 ^ ((b3 ^ -1) & b4)) +
          wr64(b, 2048 + (j + 3) * 8, b3 ^ ((b4 ^ -1) & b0)) +
          wr64(b, 2048 + (j + 4) * 8, b4 ^ ((b0 ^ -1) & b1)) in
  z != 999999999 ? b : b;

effect(mmap)
fn kec_round(b:int, r:int) -> int =
  let b1 = iterate(kec_theta_bc, 5, b) in
  let b2 = iterate(kec_theta_xor, 5, b1) in
  let z0 = wr64(b2, 2448, rd64(b2, 2048 + 8)) in
  let b3 = z0 != 999999999 ? iterate(kec_rhopi, 24, b2) : b2 in
  let b4 = iterate(kec_chi_row, 5, b3) in
  let z1 = wr64(b4, 2048, rd64(b4, 2048) ^ keccak_rc(r)) in
  z1 != 999999999 ? b4 : b4;

effect(mmap)
fn kec_absorb_xor(b:int, w:int) -> int =
  let z = wr64(b, 2048 + w * 8, rd64(b, 2048 + w * 8) ^ rd64(b, 2256 + w * 8)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha3_byte_step(b:int, i:int) -> int =
  let pos = rd64(b, 1888) in
  let z = buf_set_byte(b, 2256 + pos, buf_byte(b, rd64(b, 1880) + i)) in
  let np = pos + 1 in
  let b0 = z != 999999999 ? b : b in
  np == 136 ? (
    let b1 = iterate(kec_absorb_xor, 17, b0) in
    let b2 = iterate(kec_round, 24, b1) in
    wr64(b2, 1888, 0) != 999999999 ? b2 : b2
  ) : (
    wr64(b0, 1888, np) != 999999999 ? b0 : b0
  );

effect(mmap)
fn sha3_emit_hex(b:int, i:int) -> int =
  let c = buf_byte(b, 1600 + i) in
  let z = buf_set_byte(b, 1664 + i * 2, hex_ch((c >> 4) & 15)) + buf_set_byte(b, 1664 + i * 2 + 1, hex_ch(c & 15)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha3_256_buf(b:int, src:int, slen:int) -> int =
  let b1 = mem_zero(b, 2048, 200) in
  let b2 = mem_zero(b1, 2256, 136) in
  let z0 = wr64(b2, 1880, src) + wr64(b2, 1888, 0) in
  let b3 = z0 != 999999999 ? iterate(sha3_byte_step, slen, b2) : b2 in
  let pos = rd64(b3, 1888) in
  let b4 = mem_zero(b3, 2256 + pos, 136 - pos) in
  let z1 = buf_set_byte(b4, 2256 + pos, 6) + buf_set_byte(b4, 2256 + 135, buf_byte(b4, 2256 + 135) | 128) in
  let b5 = z1 != 999999999 ? iterate(kec_absorb_xor, 17, b4) : b4 in
  let b6 = iterate(kec_round, 24, b5) in
  let b7 = mem_copy(b6, 1600, 2048, 32) in
  iterate(sha3_emit_hex, 32, b7);

// ---------- NIST SP 800-38D AES-256-GCM ----------
// rk[240] at 2560..2799
// zero[16] 2800, h[16] 2816, j0[16] 2832, ctr[16] 2848, y[16] 2864, ks[16] 2880, tmp[16] 2896, calc_tag[16] 2912
// s[16] 2928, t[16] 2944, gtmp[16] 2960, xtmp[16] 2976
// key[32] 3008, iv[12] 3040, aad[32] 3056, pt[80] 3088, ct[80] 3168, dec[80] 3248, tag[16] 3328
// bad_tag[16] 3344, bad_ct[80] 3360, bad_aad[32] 3440

fn aes_xtime(x:int) -> int =
  ((x << 1) ^ ((x & 128) != 0 ? 27 : 0)) & 255;

effect(mmap)
fn aes_exp_step(b:int, idx:int) -> int =
  let i = 32 + idx * 4 in
  let rcon = rd64(b, 1896) in
  let t0 = buf_byte(b, 2560 + i - 4) in
  let t1 = buf_byte(b, 2560 + i - 3) in
  let t2 = buf_byte(b, 2560 + i - 2) in
  let t3 = buf_byte(b, 2560 + i - 1) in
  (i % 32) == 0 ? (
    let z = buf_set_byte(b, 2560 + i, buf_byte(b, 2560 + i - 32) ^ (aes_sbox(t1) ^ rcon)) +
            buf_set_byte(b, 2560 + i + 1, buf_byte(b, 2560 + i - 31) ^ aes_sbox(t2)) +
            buf_set_byte(b, 2560 + i + 2, buf_byte(b, 2560 + i - 30) ^ aes_sbox(t3)) +
            buf_set_byte(b, 2560 + i + 3, buf_byte(b, 2560 + i - 29) ^ aes_sbox(t0)) +
            wr64(b, 1896, aes_xtime(rcon)) in
    z != 999999999 ? b : b
  ) :
  (i % 32) == 16 ? (
    let z = buf_set_byte(b, 2560 + i, buf_byte(b, 2560 + i - 32) ^ aes_sbox(t0)) +
            buf_set_byte(b, 2560 + i + 1, buf_byte(b, 2560 + i - 31) ^ aes_sbox(t1)) +
            buf_set_byte(b, 2560 + i + 2, buf_byte(b, 2560 + i - 30) ^ aes_sbox(t2)) +
            buf_set_byte(b, 2560 + i + 3, buf_byte(b, 2560 + i - 29) ^ aes_sbox(t3)) in
    z != 999999999 ? b : b
  ) : (
    let z = buf_set_byte(b, 2560 + i, buf_byte(b, 2560 + i - 32) ^ t0) +
            buf_set_byte(b, 2560 + i + 1, buf_byte(b, 2560 + i - 31) ^ t1) +
            buf_set_byte(b, 2560 + i + 2, buf_byte(b, 2560 + i - 30) ^ t2) +
            buf_set_byte(b, 2560 + i + 3, buf_byte(b, 2560 + i - 29) ^ t3) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn aes_expand_key(b:int, key_off:int) -> int =
  let b1 = mem_copy(b, 2560, key_off, 32) in
  let z = wr64(b1, 1896, 1) in
  z != 999999999 ? iterate(aes_exp_step, 52, b1) : b1;

effect(mmap)
fn aes_xor_rk_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, 2928 + i, buf_byte(b, 2928 + i) ^ buf_byte(b, rd64(b, 1904) + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn aes_xor_rk(b:int, rk_off:int) -> int =
  wr64(b, 1904, rk_off) != 999999999 ? iterate(aes_xor_rk_step, 16, b) : b;

effect(mmap)
fn aes_sub_shift(b:int) -> int =
  let t0 = aes_sbox(buf_byte(b, 2928 + 0)) in let t1 = aes_sbox(buf_byte(b, 2928 + 1)) in
  let t2 = aes_sbox(buf_byte(b, 2928 + 2)) in let t3 = aes_sbox(buf_byte(b, 2928 + 3)) in
  let t4 = aes_sbox(buf_byte(b, 2928 + 4)) in let t5 = aes_sbox(buf_byte(b, 2928 + 5)) in
  let t6 = aes_sbox(buf_byte(b, 2928 + 6)) in let t7 = aes_sbox(buf_byte(b, 2928 + 7)) in
  let t8 = aes_sbox(buf_byte(b, 2928 + 8)) in let t9 = aes_sbox(buf_byte(b, 2928 + 9)) in
  let t10 = aes_sbox(buf_byte(b, 2928 + 10)) in let t11 = aes_sbox(buf_byte(b, 2928 + 11)) in
  let t12 = aes_sbox(buf_byte(b, 2928 + 12)) in let t13 = aes_sbox(buf_byte(b, 2928 + 13)) in
  let t14 = aes_sbox(buf_byte(b, 2928 + 14)) in let t15 = aes_sbox(buf_byte(b, 2928 + 15)) in
  let z =
    buf_set_byte(b, 2928 + 0, t0) + buf_set_byte(b, 2928 + 1, t5) + buf_set_byte(b, 2928 + 2, t10) + buf_set_byte(b, 2928 + 3, t15) +
    buf_set_byte(b, 2928 + 4, t4) + buf_set_byte(b, 2928 + 5, t9) + buf_set_byte(b, 2928 + 6, t14) + buf_set_byte(b, 2928 + 7, t3) +
    buf_set_byte(b, 2928 + 8, t8) + buf_set_byte(b, 2928 + 9, t13) + buf_set_byte(b, 2928 + 10, t2) + buf_set_byte(b, 2928 + 11, t7) +
    buf_set_byte(b, 2928 + 12, t12) + buf_set_byte(b, 2928 + 13, t1) + buf_set_byte(b, 2928 + 14, t6) + buf_set_byte(b, 2928 + 15, t11) in
  z != 999999999 ? b : b;

effect(mmap)
fn aes_mix_col(b:int, c:int) -> int =
  let o = 2928 + c * 4 in
  let a0 = buf_byte(b, o) in let a1 = buf_byte(b, o + 1) in let a2 = buf_byte(b, o + 2) in let a3 = buf_byte(b, o + 3) in
  let xr = a0 ^ a1 ^ a2 ^ a3 in
  let z =
    buf_set_byte(b, o + 0, a0 ^ xr ^ aes_xtime(a0 ^ a1)) +
    buf_set_byte(b, o + 1, a1 ^ xr ^ aes_xtime(a1 ^ a2)) +
    buf_set_byte(b, o + 2, a2 ^ xr ^ aes_xtime(a2 ^ a3)) +
    buf_set_byte(b, o + 3, a3 ^ xr ^ aes_xtime(a3 ^ a0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn aes_enc_round(b:int, r:int) -> int =
  let rnd = r + 1 in
  let b1 = aes_sub_shift(b) in
  let b2 = rnd < 14 ? iterate(aes_mix_col, 4, b1) : b1 in
  aes_xor_rk(b2, 2560 + rnd * 16);

effect(mmap)
fn aes_enc_block(b:int, in_off:int, out_off:int) -> int =
  let b1 = mem_copy(b, 2928, in_off, 16) in
  let b2 = aes_xor_rk(b1, 2560) in
  let b3 = iterate(aes_enc_round, 14, b2) in
  mem_copy(b3, out_off, 2928, 16);

effect(mmap)
fn ghash_bit_step(b:int, bit:int) -> int =
  let by = rd64(b, 1944) in
  let z0 = rd64(b, 1912) in
  let z1 = rd64(b, 1920) in
  let v0 = rd64(b, 1928) in
  let v1 = rd64(b, 1936) in
  let mask = ((by >> (7 - bit)) & 1) != 0 ? -1 : 0 in
  let nz0 = z0 ^ (v0 & mask) in
  let nz1 = z1 ^ (v1 & mask) in
  let lsb = v1 & 1 in
  let nv1 = ((v1 >> 1) & 9223372036854775807) | (v0 << 63) in
  let nv0 = ((v0 >> 1) & 9223372036854775807) ^ (lsb != 0 ? -2233785415175766016 : 0) in
  let z = wr64(b, 1912, nz0) + wr64(b, 1920, nz1) + wr64(b, 1928, nv0) + wr64(b, 1936, nv1) in
  z != 999999999 ? b : b;

effect(mmap)
fn ghash_byte_step(b:int, i:int) -> int =
  let by = buf_byte(b, 2976 + i) in
  wr64(b, 1944, by) != 999999999 ? iterate(ghash_bit_step, 8, b) : b;

effect(mmap)
fn ghash_update_block(b:int, blk_off:int) -> int =
  let z =
    buf_set_byte(b, 2976 + 0, buf_byte(b, 2864 + 0) ^ buf_byte(b, blk_off + 0)) +
    buf_set_byte(b, 2976 + 1, buf_byte(b, 2864 + 1) ^ buf_byte(b, blk_off + 1)) +
    buf_set_byte(b, 2976 + 2, buf_byte(b, 2864 + 2) ^ buf_byte(b, blk_off + 2)) +
    buf_set_byte(b, 2976 + 3, buf_byte(b, 2864 + 3) ^ buf_byte(b, blk_off + 3)) +
    buf_set_byte(b, 2976 + 4, buf_byte(b, 2864 + 4) ^ buf_byte(b, blk_off + 4)) +
    buf_set_byte(b, 2976 + 5, buf_byte(b, 2864 + 5) ^ buf_byte(b, blk_off + 5)) +
    buf_set_byte(b, 2976 + 6, buf_byte(b, 2864 + 6) ^ buf_byte(b, blk_off + 6)) +
    buf_set_byte(b, 2976 + 7, buf_byte(b, 2864 + 7) ^ buf_byte(b, blk_off + 7)) +
    buf_set_byte(b, 2976 + 8, buf_byte(b, 2864 + 8) ^ buf_byte(b, blk_off + 8)) +
    buf_set_byte(b, 2976 + 9, buf_byte(b, 2864 + 9) ^ buf_byte(b, blk_off + 9)) +
    buf_set_byte(b, 2976 + 10, buf_byte(b, 2864 + 10) ^ buf_byte(b, blk_off + 10)) +
    buf_set_byte(b, 2976 + 11, buf_byte(b, 2864 + 11) ^ buf_byte(b, blk_off + 11)) +
    buf_set_byte(b, 2976 + 12, buf_byte(b, 2864 + 12) ^ buf_byte(b, blk_off + 12)) +
    buf_set_byte(b, 2976 + 13, buf_byte(b, 2864 + 13) ^ buf_byte(b, blk_off + 13)) +
    buf_set_byte(b, 2976 + 14, buf_byte(b, 2864 + 14) ^ buf_byte(b, blk_off + 14)) +
    buf_set_byte(b, 2976 + 15, buf_byte(b, 2864 + 15) ^ buf_byte(b, blk_off + 15)) +
    wr64(b, 1912, 0) + wr64(b, 1920, 0) +
    wr64(b, 1928, rd64_be(b, 2816)) + wr64(b, 1936, rd64_be(b, 2824)) in
  let b1 = z != 999999999 ? iterate(ghash_byte_step, 16, b) : b in
  let z2 = wr64_be(b1, 2864, rd64(b1, 1912)) + wr64_be(b1, 2872, rd64(b1, 1920)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap)
fn ghash_feed_step(b:int, idx:int) -> int =
  let off = idx * 16 in
  let src = rd64(b, 1976) in
  let slen = rd64(b, 1984) in
  let rem = slen - off in
  rem >= 16 ? ghash_update_block(b, src + off) : (
    let b1 = mem_zero(b, 2896, 16) in
    let b2 = mem_copy(b1, 2896, src + off, rem) in
    ghash_update_block(b2, 2896)
  );

effect(mmap)
fn ghash_feed(b:int, src:int, slen:int) -> int =
  slen == 0 ? b : (
    let z = wr64(b, 1976, src) + wr64(b, 1984, slen) in
    let nblk = (slen + 15) / 16 in
    z != 999999999 ? iterate(ghash_feed_step, nblk, b) : b
  );

effect(mmap)
fn gcm_inc32(b:int, ctr_off:int) -> int =
  let v = (rd32_be(b, ctr_off + 12) + 1) & 4294967295 in
  wr32_be(b, ctr_off + 12, v) != 999999999 ? b : b;

effect(mmap)
fn gcm_xor_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 1952) + i, buf_byte(b, rd64(b, 1960) + i) ^ buf_byte(b, rd64(b, 1968) + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn gcm_xor_bytes(b:int, dst:int, src:int, ks:int, n:int) -> int =
  let z = wr64(b, 1952, dst) + wr64(b, 1960, src) + wr64(b, 1968, ks) in
  z != 999999999 ? iterate(gcm_xor_step, n, b) : b;

effect(mmap)
fn gcm_seal_ct_step(b:int, idx:int) -> int =
  let off = idx * 16 in
  let pt_off = rd64(b, 1992) in
  let ct_off = rd64(b, 2000) in
  let pt_len = rd64(b, 2008) in
  let b1 = gcm_inc32(b, 2848) in
  let b2 = aes_enc_block(b1, 2848, 2880) in
  let rem = pt_len - off in
  let n = rem > 16 ? 16 : rem in
  let b3 = gcm_xor_bytes(b2, ct_off + off, pt_off + off, 2880, n) in
  n == 16 ? ghash_update_block(b3, ct_off + off) : (
    let bt = mem_zero(b3, 2896, 16) in
    ghash_update_block(mem_copy(bt, 2896, ct_off + off, n), 2896)
  );

effect(mmap)
fn gcm_open_ct_step(b:int, idx:int) -> int =
  let off = idx * 16 in
  let ct_off = rd64(b, 1992) in
  let pt_out = rd64(b, 2000) in
  let ct_len = rd64(b, 2008) in
  let b1 = gcm_inc32(b, 2848) in
  let b2 = aes_enc_block(b1, 2848, 2880) in
  let rem = ct_len - off in
  let n = rem > 16 ? 16 : rem in
  gcm_xor_bytes(b2, pt_out + off, ct_off + off, 2880, n);

effect(mmap)
fn gcm_finish_tag(b:int, aad_len:int, data_len:int, tag_off:int) -> int =
  let ab = aad_len * 8 in
  let db = data_len * 8 in
  let z0 = wr32_be(b, 2896 + 0, (ab >> 32) & 4294967295) + wr32_be(b, 2896 + 4, ab & 4294967295) +
           wr32_be(b, 2896 + 8, (db >> 32) & 4294967295) + wr32_be(b, 2896 + 12, db & 4294967295) in
  let b1 = z0 != 999999999 ? ghash_update_block(b, 2896) : b in
  let b2 = aes_enc_block(b1, 2832, 2880) in
  gcm_xor_bytes(b2, tag_off, 2864, 2880, 16);

effect(mmap)
fn aes256_gcm_seal(b:int, key_off:int, iv_off:int, aad_off:int, aad_len:int, pt_off:int, pt_len:int, ct_off:int, tag_off:int) -> int =
  let b1 = aes_expand_key(b, key_off) in
  let b2 = mem_zero(b1, 2800, 16) in
  let b3 = aes_enc_block(b2, 2800, 2816) in
  let b4 = mem_copy(b3, 2832, iv_off, 12) in
  let z0 = buf_set_byte(b4, 2832 + 12, 0) + buf_set_byte(b4, 2832 + 13, 0) + buf_set_byte(b4, 2832 + 14, 0) + buf_set_byte(b4, 2832 + 15, 1) in
  let b5 = z0 != 999999999 ? mem_copy(b4, 2848, 2832, 16) : b4 in
  let b6 = mem_zero(b5, 2864, 16) in
  let b7 = ghash_feed(b6, aad_off, aad_len) in
  let z1 = wr64(b7, 1992, pt_off) + wr64(b7, 2000, ct_off) + wr64(b7, 2008, pt_len) in
  let nblk = (pt_len + 15) / 16 in
  let b8 = (z1 != 999999999 && pt_len > 0) ? iterate(gcm_seal_ct_step, nblk, b7) : b7 in
  gcm_finish_tag(b8, aad_len, pt_len, tag_off);

effect(mmap)
fn aes256_gcm_open(b:int, key_off:int, iv_off:int, aad_off:int, aad_len:int, ct_off:int, ct_len:int, exp_tag_off:int, pt_out:int) -> int =
  let b1 = aes_expand_key(b, key_off) in
  let b2 = mem_zero(b1, 2800, 16) in
  let b3 = aes_enc_block(b2, 2800, 2816) in
  let b4 = mem_copy(b3, 2832, iv_off, 12) in
  let z0 = buf_set_byte(b4, 2832 + 12, 0) + buf_set_byte(b4, 2832 + 13, 0) + buf_set_byte(b4, 2832 + 14, 0) + buf_set_byte(b4, 2832 + 15, 1) in
  let b5 = z0 != 999999999 ? mem_zero(b4, 2864, 16) : b4 in
  let b6 = ghash_feed(b5, aad_off, aad_len) in
  let b7 = ghash_feed(b6, ct_off, ct_len) in
  let b8 = gcm_finish_tag(b7, aad_len, ct_len, 2912) in
  mem_eq_ct(b8, 2912, exp_tag_off, 16) == 0 ? (
    let bz = mem_zero(b8, pt_out, ct_len) in
    wr64(bz, 1900, -1) != 999999999 ? bz : bz
  ) : (
    let bc = mem_copy(b8, 2848, 2832, 16) in
    let z1 = wr64(bc, 1992, ct_off) + wr64(bc, 2000, pt_out) + wr64(bc, 2008, ct_len) in
    let nblk = (ct_len + 15) / 16 in
    let bd = (z1 != 999999999 && ct_len > 0) ? iterate(gcm_open_ct_step, nblk, bc) : bc in
    wr64(bd, 1900, 0) != 999999999 ? bd : bd
  );

// ---------- PQ boundary invariants ----------
fn mldsa_high(a:int, gamma:int) -> int =
  let r = a % 8380417 in
  let two_g = 2 * gamma in
  let r0_raw = r % two_g in
  let r0 = r0_raw > gamma ? (r0_raw - two_g) : r0_raw in
  (r - r0) == 8380416 ? 0 : ((r - r0) / two_g);

fn kem_select_word_ct(d:int, a:int, b:int) -> int =
  let d32 = d & 4294967295 in
  let nz = ((d32 | ((0 - d32) & 4294967295)) >> 31) & 1 in
  let mask = (0 - nz) & 4294967295 in
  ((a & (mask ^ 4294967295)) | (b & mask)) & 4294967295;

effect(mmap)
fn init_l_0(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 45) + buf_set_byte(b, 4097, 45) + buf_set_byte(b, 4098, 115) + buf_set_byte(b, 4099, 101) + buf_set_byte(b, 4100, 108) + buf_set_byte(b, 4101, 102) + buf_set_byte(b, 4102, 116) + buf_set_byte(b, 4103, 101) + buf_set_byte(b, 4104, 115) + buf_set_byte(b, 4105, 116) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_1(b:int) -> int =
  let z0 = buf_set_byte(b, 4112, 45) + buf_set_byte(b, 4113, 45) + buf_set_byte(b, 4114, 115) + buf_set_byte(b, 4115, 104) + buf_set_byte(b, 4116, 97) + buf_set_byte(b, 4117, 50) + buf_set_byte(b, 4118, 53) + buf_set_byte(b, 4119, 54) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_2(b:int) -> int =
  let z0 = buf_set_byte(b, 4128, 45) + buf_set_byte(b, 4129, 45) + buf_set_byte(b, 4130, 115) + buf_set_byte(b, 4131, 104) + buf_set_byte(b, 4132, 97) + buf_set_byte(b, 4133, 51) + buf_set_byte(b, 4134, 45) + buf_set_byte(b, 4135, 50) + buf_set_byte(b, 4136, 53) + buf_set_byte(b, 4137, 54) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_3(b:int) -> int =
  let z0 = buf_set_byte(b, 4144, 123) + buf_set_byte(b, 4145, 34) + buf_set_byte(b, 4146, 111) + buf_set_byte(b, 4147, 107) + buf_set_byte(b, 4148, 34) + buf_set_byte(b, 4149, 58) + buf_set_byte(b, 4150, 102) + buf_set_byte(b, 4151, 97) + buf_set_byte(b, 4152, 108) + buf_set_byte(b, 4153, 115) + buf_set_byte(b, 4154, 101) + buf_set_byte(b, 4155, 44) + buf_set_byte(b, 4156, 34) + buf_set_byte(b, 4157, 101) + buf_set_byte(b, 4158, 114) + buf_set_byte(b, 4159, 114) in
  let z16 = buf_set_byte(b, 4160, 34) + buf_set_byte(b, 4161, 58) + buf_set_byte(b, 4162, 34) + buf_set_byte(b, 4163, 117) + buf_set_byte(b, 4164, 115) + buf_set_byte(b, 4165, 97) + buf_set_byte(b, 4166, 103) + buf_set_byte(b, 4167, 101) + buf_set_byte(b, 4168, 58) + buf_set_byte(b, 4169, 45) + buf_set_byte(b, 4170, 45) + buf_set_byte(b, 4171, 115) + buf_set_byte(b, 4172, 101) + buf_set_byte(b, 4173, 108) + buf_set_byte(b, 4174, 102) + buf_set_byte(b, 4175, 116) in
  let z32 = buf_set_byte(b, 4176, 101) + buf_set_byte(b, 4177, 115) + buf_set_byte(b, 4178, 116) + buf_set_byte(b, 4179, 124) + buf_set_byte(b, 4180, 45) + buf_set_byte(b, 4181, 45) + buf_set_byte(b, 4182, 115) + buf_set_byte(b, 4183, 104) + buf_set_byte(b, 4184, 97) + buf_set_byte(b, 4185, 50) + buf_set_byte(b, 4186, 53) + buf_set_byte(b, 4187, 54) + buf_set_byte(b, 4188, 124) + buf_set_byte(b, 4189, 45) + buf_set_byte(b, 4190, 45) + buf_set_byte(b, 4191, 115) in
  let z48 = buf_set_byte(b, 4192, 104) + buf_set_byte(b, 4193, 97) + buf_set_byte(b, 4194, 51) + buf_set_byte(b, 4195, 45) + buf_set_byte(b, 4196, 50) + buf_set_byte(b, 4197, 53) + buf_set_byte(b, 4198, 54) + buf_set_byte(b, 4199, 34) + buf_set_byte(b, 4200, 125) + buf_set_byte(b, 4201, 10) in
  z48 != 999999999 ? b : b;

effect(mmap)
fn init_l_4(b:int) -> int =
  let z0 = buf_set_byte(b, 4208, 123) + buf_set_byte(b, 4209, 34) + buf_set_byte(b, 4210, 111) + buf_set_byte(b, 4211, 107) + buf_set_byte(b, 4212, 34) + buf_set_byte(b, 4213, 58) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_5(b:int) -> int =
  let z0 = buf_set_byte(b, 4216, 116) + buf_set_byte(b, 4217, 114) + buf_set_byte(b, 4218, 117) + buf_set_byte(b, 4219, 101) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_6(b:int) -> int =
  let z0 = buf_set_byte(b, 4224, 102) + buf_set_byte(b, 4225, 97) + buf_set_byte(b, 4226, 108) + buf_set_byte(b, 4227, 115) + buf_set_byte(b, 4228, 101) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_7(b:int) -> int =
  let z0 = buf_set_byte(b, 4232, 44) + buf_set_byte(b, 4233, 34) + buf_set_byte(b, 4234, 112) + buf_set_byte(b, 4235, 97) + buf_set_byte(b, 4236, 115) + buf_set_byte(b, 4237, 115) + buf_set_byte(b, 4238, 101) + buf_set_byte(b, 4239, 100) + buf_set_byte(b, 4240, 34) + buf_set_byte(b, 4241, 58) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_8(b:int) -> int =
  let z0 = buf_set_byte(b, 4248, 44) + buf_set_byte(b, 4249, 34) + buf_set_byte(b, 4250, 102) + buf_set_byte(b, 4251, 97) + buf_set_byte(b, 4252, 105) + buf_set_byte(b, 4253, 108) + buf_set_byte(b, 4254, 101) + buf_set_byte(b, 4255, 100) + buf_set_byte(b, 4256, 34) + buf_set_byte(b, 4257, 58) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_9(b:int) -> int =
  let z0 = buf_set_byte(b, 4264, 44) + buf_set_byte(b, 4265, 34) + buf_set_byte(b, 4266, 97) + buf_set_byte(b, 4267, 101) + buf_set_byte(b, 4268, 115) + buf_set_byte(b, 4269, 50) + buf_set_byte(b, 4270, 53) + buf_set_byte(b, 4271, 54) + buf_set_byte(b, 4272, 95) + buf_set_byte(b, 4273, 103) + buf_set_byte(b, 4274, 99) + buf_set_byte(b, 4275, 109) + buf_set_byte(b, 4276, 34) + buf_set_byte(b, 4277, 58) + buf_set_byte(b, 4278, 34) + buf_set_byte(b, 4279, 83) in
  let z16 = buf_set_byte(b, 4280, 80) + buf_set_byte(b, 4281, 56) + buf_set_byte(b, 4282, 48) + buf_set_byte(b, 4283, 48) + buf_set_byte(b, 4284, 45) + buf_set_byte(b, 4285, 51) + buf_set_byte(b, 4286, 56) + buf_set_byte(b, 4287, 68) + buf_set_byte(b, 4288, 34) + buf_set_byte(b, 4289, 44) + buf_set_byte(b, 4290, 34) + buf_set_byte(b, 4291, 115) + buf_set_byte(b, 4292, 104) + buf_set_byte(b, 4293, 97) + buf_set_byte(b, 4294, 50) + buf_set_byte(b, 4295, 53) in
  let z32 = buf_set_byte(b, 4296, 54) + buf_set_byte(b, 4297, 34) + buf_set_byte(b, 4298, 58) + buf_set_byte(b, 4299, 34) + buf_set_byte(b, 4300, 70) + buf_set_byte(b, 4301, 73) + buf_set_byte(b, 4302, 80) + buf_set_byte(b, 4303, 83) + buf_set_byte(b, 4304, 49) + buf_set_byte(b, 4305, 56) + buf_set_byte(b, 4306, 48) + buf_set_byte(b, 4307, 45) + buf_set_byte(b, 4308, 52) + buf_set_byte(b, 4309, 34) + buf_set_byte(b, 4310, 44) + buf_set_byte(b, 4311, 34) in
  let z48 = buf_set_byte(b, 4312, 115) + buf_set_byte(b, 4313, 104) + buf_set_byte(b, 4314, 97) + buf_set_byte(b, 4315, 51) + buf_set_byte(b, 4316, 95) + buf_set_byte(b, 4317, 50) + buf_set_byte(b, 4318, 53) + buf_set_byte(b, 4319, 54) + buf_set_byte(b, 4320, 34) + buf_set_byte(b, 4321, 58) + buf_set_byte(b, 4322, 34) + buf_set_byte(b, 4323, 70) + buf_set_byte(b, 4324, 73) + buf_set_byte(b, 4325, 80) + buf_set_byte(b, 4326, 83) + buf_set_byte(b, 4327, 50) in
  let z64 = buf_set_byte(b, 4328, 48) + buf_set_byte(b, 4329, 50) + buf_set_byte(b, 4330, 34) + buf_set_byte(b, 4331, 44) + buf_set_byte(b, 4332, 34) + buf_set_byte(b, 4333, 112) + buf_set_byte(b, 4334, 113) + buf_set_byte(b, 4335, 34) + buf_set_byte(b, 4336, 58) + buf_set_byte(b, 4337, 34) + buf_set_byte(b, 4338, 77) + buf_set_byte(b, 4339, 76) + buf_set_byte(b, 4340, 75) + buf_set_byte(b, 4341, 69) + buf_set_byte(b, 4342, 77) + buf_set_byte(b, 4343, 43) in
  let z80 = buf_set_byte(b, 4344, 77) + buf_set_byte(b, 4345, 76) + buf_set_byte(b, 4346, 68) + buf_set_byte(b, 4347, 83) + buf_set_byte(b, 4348, 65) + buf_set_byte(b, 4349, 34) + buf_set_byte(b, 4350, 125) + buf_set_byte(b, 4351, 10) in
  z80 != 999999999 ? b : b;

effect(mmap)
fn init_l_10(b:int) -> int =
  let z0 = buf_set_byte(b, 4360, 97) + buf_set_byte(b, 4361, 98) + buf_set_byte(b, 4362, 99) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_11(b:int) -> int =
  let z0 = buf_set_byte(b, 4368, 97) + buf_set_byte(b, 4369, 98) + buf_set_byte(b, 4370, 99) + buf_set_byte(b, 4371, 100) + buf_set_byte(b, 4372, 98) + buf_set_byte(b, 4373, 99) + buf_set_byte(b, 4374, 100) + buf_set_byte(b, 4375, 101) + buf_set_byte(b, 4376, 99) + buf_set_byte(b, 4377, 100) + buf_set_byte(b, 4378, 101) + buf_set_byte(b, 4379, 102) + buf_set_byte(b, 4380, 100) + buf_set_byte(b, 4381, 101) + buf_set_byte(b, 4382, 102) + buf_set_byte(b, 4383, 103) in
  let z16 = buf_set_byte(b, 4384, 101) + buf_set_byte(b, 4385, 102) + buf_set_byte(b, 4386, 103) + buf_set_byte(b, 4387, 104) + buf_set_byte(b, 4388, 102) + buf_set_byte(b, 4389, 103) + buf_set_byte(b, 4390, 104) + buf_set_byte(b, 4391, 105) + buf_set_byte(b, 4392, 103) + buf_set_byte(b, 4393, 104) + buf_set_byte(b, 4394, 105) + buf_set_byte(b, 4395, 106) + buf_set_byte(b, 4396, 104) + buf_set_byte(b, 4397, 105) + buf_set_byte(b, 4398, 106) + buf_set_byte(b, 4399, 107) in
  let z32 = buf_set_byte(b, 4400, 105) + buf_set_byte(b, 4401, 106) + buf_set_byte(b, 4402, 107) + buf_set_byte(b, 4403, 108) + buf_set_byte(b, 4404, 106) + buf_set_byte(b, 4405, 107) + buf_set_byte(b, 4406, 108) + buf_set_byte(b, 4407, 109) + buf_set_byte(b, 4408, 107) + buf_set_byte(b, 4409, 108) + buf_set_byte(b, 4410, 109) + buf_set_byte(b, 4411, 110) + buf_set_byte(b, 4412, 108) + buf_set_byte(b, 4413, 109) + buf_set_byte(b, 4414, 110) + buf_set_byte(b, 4415, 111) in
  let z48 = buf_set_byte(b, 4416, 109) + buf_set_byte(b, 4417, 110) + buf_set_byte(b, 4418, 111) + buf_set_byte(b, 4419, 112) + buf_set_byte(b, 4420, 110) + buf_set_byte(b, 4421, 111) + buf_set_byte(b, 4422, 112) + buf_set_byte(b, 4423, 113) in
  z48 != 999999999 ? b : b;

effect(mmap)
fn init_l_12(b:int) -> int =
  let z0 = buf_set_byte(b, 4432, 97) + buf_set_byte(b, 4433, 98) + buf_set_byte(b, 4434, 99) + buf_set_byte(b, 4435, 100) + buf_set_byte(b, 4436, 101) + buf_set_byte(b, 4437, 102) + buf_set_byte(b, 4438, 103) + buf_set_byte(b, 4439, 104) + buf_set_byte(b, 4440, 98) + buf_set_byte(b, 4441, 99) + buf_set_byte(b, 4442, 100) + buf_set_byte(b, 4443, 101) + buf_set_byte(b, 4444, 102) + buf_set_byte(b, 4445, 103) + buf_set_byte(b, 4446, 104) + buf_set_byte(b, 4447, 105) in
  let z16 = buf_set_byte(b, 4448, 99) + buf_set_byte(b, 4449, 100) + buf_set_byte(b, 4450, 101) + buf_set_byte(b, 4451, 102) + buf_set_byte(b, 4452, 103) + buf_set_byte(b, 4453, 104) + buf_set_byte(b, 4454, 105) + buf_set_byte(b, 4455, 106) + buf_set_byte(b, 4456, 100) + buf_set_byte(b, 4457, 101) + buf_set_byte(b, 4458, 102) + buf_set_byte(b, 4459, 103) + buf_set_byte(b, 4460, 104) + buf_set_byte(b, 4461, 105) + buf_set_byte(b, 4462, 106) + buf_set_byte(b, 4463, 107) in
  let z32 = buf_set_byte(b, 4464, 101) + buf_set_byte(b, 4465, 102) + buf_set_byte(b, 4466, 103) + buf_set_byte(b, 4467, 104) + buf_set_byte(b, 4468, 105) + buf_set_byte(b, 4469, 106) + buf_set_byte(b, 4470, 107) + buf_set_byte(b, 4471, 108) + buf_set_byte(b, 4472, 102) + buf_set_byte(b, 4473, 103) + buf_set_byte(b, 4474, 104) + buf_set_byte(b, 4475, 105) + buf_set_byte(b, 4476, 106) + buf_set_byte(b, 4477, 107) + buf_set_byte(b, 4478, 108) + buf_set_byte(b, 4479, 109) in
  let z48 = buf_set_byte(b, 4480, 103) + buf_set_byte(b, 4481, 104) + buf_set_byte(b, 4482, 105) + buf_set_byte(b, 4483, 106) + buf_set_byte(b, 4484, 107) + buf_set_byte(b, 4485, 108) + buf_set_byte(b, 4486, 109) + buf_set_byte(b, 4487, 110) + buf_set_byte(b, 4488, 104) + buf_set_byte(b, 4489, 105) + buf_set_byte(b, 4490, 106) + buf_set_byte(b, 4491, 107) + buf_set_byte(b, 4492, 108) + buf_set_byte(b, 4493, 109) + buf_set_byte(b, 4494, 110) + buf_set_byte(b, 4495, 111) in
  let z64 = buf_set_byte(b, 4496, 105) + buf_set_byte(b, 4497, 106) + buf_set_byte(b, 4498, 107) + buf_set_byte(b, 4499, 108) + buf_set_byte(b, 4500, 109) + buf_set_byte(b, 4501, 110) + buf_set_byte(b, 4502, 111) + buf_set_byte(b, 4503, 112) + buf_set_byte(b, 4504, 106) + buf_set_byte(b, 4505, 107) + buf_set_byte(b, 4506, 108) + buf_set_byte(b, 4507, 109) + buf_set_byte(b, 4508, 110) + buf_set_byte(b, 4509, 111) + buf_set_byte(b, 4510, 112) + buf_set_byte(b, 4511, 113) in
  let z80 = buf_set_byte(b, 4512, 107) + buf_set_byte(b, 4513, 108) + buf_set_byte(b, 4514, 109) + buf_set_byte(b, 4515, 110) + buf_set_byte(b, 4516, 111) + buf_set_byte(b, 4517, 112) + buf_set_byte(b, 4518, 113) + buf_set_byte(b, 4519, 114) + buf_set_byte(b, 4520, 108) + buf_set_byte(b, 4521, 109) + buf_set_byte(b, 4522, 110) + buf_set_byte(b, 4523, 111) + buf_set_byte(b, 4524, 112) + buf_set_byte(b, 4525, 113) + buf_set_byte(b, 4526, 114) + buf_set_byte(b, 4527, 115) in
  let z96 = buf_set_byte(b, 4528, 109) + buf_set_byte(b, 4529, 110) + buf_set_byte(b, 4530, 111) + buf_set_byte(b, 4531, 112) + buf_set_byte(b, 4532, 113) + buf_set_byte(b, 4533, 114) + buf_set_byte(b, 4534, 115) + buf_set_byte(b, 4535, 116) + buf_set_byte(b, 4536, 110) + buf_set_byte(b, 4537, 111) + buf_set_byte(b, 4538, 112) + buf_set_byte(b, 4539, 113) + buf_set_byte(b, 4540, 114) + buf_set_byte(b, 4541, 115) + buf_set_byte(b, 4542, 116) + buf_set_byte(b, 4543, 117) in
  z96 != 999999999 ? b : b;

effect(mmap)
fn init_l_13(b:int) -> int =
  let z0 = buf_set_byte(b, 4552, 83) + buf_set_byte(b, 4553, 15) + buf_set_byte(b, 4554, 138) + buf_set_byte(b, 4555, 251) + buf_set_byte(b, 4556, 199) + buf_set_byte(b, 4557, 69) + buf_set_byte(b, 4558, 54) + buf_set_byte(b, 4559, 185) + buf_set_byte(b, 4560, 169) + buf_set_byte(b, 4561, 99) + buf_set_byte(b, 4562, 180) + buf_set_byte(b, 4563, 241) + buf_set_byte(b, 4564, 196) + buf_set_byte(b, 4565, 203) + buf_set_byte(b, 4566, 115) + buf_set_byte(b, 4567, 139) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_14(b:int) -> int =
  let z0 = buf_set_byte(b, 4576, 206) + buf_set_byte(b, 4577, 167) + buf_set_byte(b, 4578, 64) + buf_set_byte(b, 4579, 61) + buf_set_byte(b, 4580, 77) + buf_set_byte(b, 4581, 96) + buf_set_byte(b, 4582, 107) + buf_set_byte(b, 4583, 110) + buf_set_byte(b, 4584, 7) + buf_set_byte(b, 4585, 78) + buf_set_byte(b, 4586, 197) + buf_set_byte(b, 4587, 211) + buf_set_byte(b, 4588, 186) + buf_set_byte(b, 4589, 243) + buf_set_byte(b, 4590, 157) + buf_set_byte(b, 4591, 24) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_15(b:int) -> int =
  let z0 = buf_set_byte(b, 4600, 208) + buf_set_byte(b, 4601, 209) + buf_set_byte(b, 4602, 200) + buf_set_byte(b, 4603, 167) + buf_set_byte(b, 4604, 153) + buf_set_byte(b, 4605, 153) + buf_set_byte(b, 4606, 107) + buf_set_byte(b, 4607, 240) + buf_set_byte(b, 4608, 38) + buf_set_byte(b, 4609, 91) + buf_set_byte(b, 4610, 152) + buf_set_byte(b, 4611, 181) + buf_set_byte(b, 4612, 212) + buf_set_byte(b, 4613, 138) + buf_set_byte(b, 4614, 185) + buf_set_byte(b, 4615, 25) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_16(b:int) -> int =
  let z0 = buf_set_byte(b, 4624, 254) + buf_set_byte(b, 4625, 255) + buf_set_byte(b, 4626, 233) + buf_set_byte(b, 4627, 146) + buf_set_byte(b, 4628, 134) + buf_set_byte(b, 4629, 101) + buf_set_byte(b, 4630, 115) + buf_set_byte(b, 4631, 28) + buf_set_byte(b, 4632, 109) + buf_set_byte(b, 4633, 106) + buf_set_byte(b, 4634, 143) + buf_set_byte(b, 4635, 148) + buf_set_byte(b, 4636, 103) + buf_set_byte(b, 4637, 48) + buf_set_byte(b, 4638, 131) + buf_set_byte(b, 4639, 8) in
  let z16 = buf_set_byte(b, 4640, 254) + buf_set_byte(b, 4641, 255) + buf_set_byte(b, 4642, 233) + buf_set_byte(b, 4643, 146) + buf_set_byte(b, 4644, 134) + buf_set_byte(b, 4645, 101) + buf_set_byte(b, 4646, 115) + buf_set_byte(b, 4647, 28) + buf_set_byte(b, 4648, 109) + buf_set_byte(b, 4649, 106) + buf_set_byte(b, 4650, 143) + buf_set_byte(b, 4651, 148) + buf_set_byte(b, 4652, 103) + buf_set_byte(b, 4653, 48) + buf_set_byte(b, 4654, 131) + buf_set_byte(b, 4655, 8) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_17(b:int) -> int =
  let z0 = buf_set_byte(b, 4664, 202) + buf_set_byte(b, 4665, 254) + buf_set_byte(b, 4666, 186) + buf_set_byte(b, 4667, 190) + buf_set_byte(b, 4668, 250) + buf_set_byte(b, 4669, 206) + buf_set_byte(b, 4670, 219) + buf_set_byte(b, 4671, 173) + buf_set_byte(b, 4672, 222) + buf_set_byte(b, 4673, 202) + buf_set_byte(b, 4674, 248) + buf_set_byte(b, 4675, 136) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_18(b:int) -> int =
  let z0 = buf_set_byte(b, 4680, 217) + buf_set_byte(b, 4681, 49) + buf_set_byte(b, 4682, 50) + buf_set_byte(b, 4683, 37) + buf_set_byte(b, 4684, 248) + buf_set_byte(b, 4685, 132) + buf_set_byte(b, 4686, 6) + buf_set_byte(b, 4687, 229) + buf_set_byte(b, 4688, 165) + buf_set_byte(b, 4689, 89) + buf_set_byte(b, 4690, 9) + buf_set_byte(b, 4691, 197) + buf_set_byte(b, 4692, 175) + buf_set_byte(b, 4693, 245) + buf_set_byte(b, 4694, 38) + buf_set_byte(b, 4695, 154) in
  let z16 = buf_set_byte(b, 4696, 134) + buf_set_byte(b, 4697, 167) + buf_set_byte(b, 4698, 169) + buf_set_byte(b, 4699, 83) + buf_set_byte(b, 4700, 21) + buf_set_byte(b, 4701, 52) + buf_set_byte(b, 4702, 247) + buf_set_byte(b, 4703, 218) + buf_set_byte(b, 4704, 46) + buf_set_byte(b, 4705, 76) + buf_set_byte(b, 4706, 48) + buf_set_byte(b, 4707, 61) + buf_set_byte(b, 4708, 138) + buf_set_byte(b, 4709, 49) + buf_set_byte(b, 4710, 138) + buf_set_byte(b, 4711, 114) in
  let z32 = buf_set_byte(b, 4712, 28) + buf_set_byte(b, 4713, 60) + buf_set_byte(b, 4714, 12) + buf_set_byte(b, 4715, 149) + buf_set_byte(b, 4716, 149) + buf_set_byte(b, 4717, 104) + buf_set_byte(b, 4718, 9) + buf_set_byte(b, 4719, 83) + buf_set_byte(b, 4720, 47) + buf_set_byte(b, 4721, 207) + buf_set_byte(b, 4722, 14) + buf_set_byte(b, 4723, 36) + buf_set_byte(b, 4724, 73) + buf_set_byte(b, 4725, 166) + buf_set_byte(b, 4726, 181) + buf_set_byte(b, 4727, 37) in
  let z48 = buf_set_byte(b, 4728, 177) + buf_set_byte(b, 4729, 106) + buf_set_byte(b, 4730, 237) + buf_set_byte(b, 4731, 245) + buf_set_byte(b, 4732, 170) + buf_set_byte(b, 4733, 13) + buf_set_byte(b, 4734, 230) + buf_set_byte(b, 4735, 87) + buf_set_byte(b, 4736, 186) + buf_set_byte(b, 4737, 99) + buf_set_byte(b, 4738, 123) + buf_set_byte(b, 4739, 57) + buf_set_byte(b, 4740, 26) + buf_set_byte(b, 4741, 175) + buf_set_byte(b, 4742, 210) + buf_set_byte(b, 4743, 85) in
  z48 != 999999999 ? b : b;

effect(mmap)
fn init_l_19(b:int) -> int =
  let z0 = buf_set_byte(b, 4752, 82) + buf_set_byte(b, 4753, 45) + buf_set_byte(b, 4754, 193) + buf_set_byte(b, 4755, 240) + buf_set_byte(b, 4756, 153) + buf_set_byte(b, 4757, 86) + buf_set_byte(b, 4758, 125) + buf_set_byte(b, 4759, 7) + buf_set_byte(b, 4760, 244) + buf_set_byte(b, 4761, 127) + buf_set_byte(b, 4762, 55) + buf_set_byte(b, 4763, 163) + buf_set_byte(b, 4764, 42) + buf_set_byte(b, 4765, 132) + buf_set_byte(b, 4766, 66) + buf_set_byte(b, 4767, 125) in
  let z16 = buf_set_byte(b, 4768, 100) + buf_set_byte(b, 4769, 58) + buf_set_byte(b, 4770, 140) + buf_set_byte(b, 4771, 220) + buf_set_byte(b, 4772, 191) + buf_set_byte(b, 4773, 229) + buf_set_byte(b, 4774, 192) + buf_set_byte(b, 4775, 201) + buf_set_byte(b, 4776, 117) + buf_set_byte(b, 4777, 152) + buf_set_byte(b, 4778, 162) + buf_set_byte(b, 4779, 189) + buf_set_byte(b, 4780, 37) + buf_set_byte(b, 4781, 85) + buf_set_byte(b, 4782, 209) + buf_set_byte(b, 4783, 170) in
  let z32 = buf_set_byte(b, 4784, 140) + buf_set_byte(b, 4785, 176) + buf_set_byte(b, 4786, 142) + buf_set_byte(b, 4787, 72) + buf_set_byte(b, 4788, 89) + buf_set_byte(b, 4789, 13) + buf_set_byte(b, 4790, 187) + buf_set_byte(b, 4791, 61) + buf_set_byte(b, 4792, 167) + buf_set_byte(b, 4793, 176) + buf_set_byte(b, 4794, 139) + buf_set_byte(b, 4795, 16) + buf_set_byte(b, 4796, 86) + buf_set_byte(b, 4797, 130) + buf_set_byte(b, 4798, 136) + buf_set_byte(b, 4799, 56) in
  let z48 = buf_set_byte(b, 4800, 197) + buf_set_byte(b, 4801, 246) + buf_set_byte(b, 4802, 30) + buf_set_byte(b, 4803, 99) + buf_set_byte(b, 4804, 147) + buf_set_byte(b, 4805, 186) + buf_set_byte(b, 4806, 122) + buf_set_byte(b, 4807, 10) + buf_set_byte(b, 4808, 188) + buf_set_byte(b, 4809, 201) + buf_set_byte(b, 4810, 246) + buf_set_byte(b, 4811, 98) + buf_set_byte(b, 4812, 137) + buf_set_byte(b, 4813, 128) + buf_set_byte(b, 4814, 21) + buf_set_byte(b, 4815, 173) in
  z48 != 999999999 ? b : b;

effect(mmap)
fn init_l_20(b:int) -> int =
  let z0 = buf_set_byte(b, 4824, 176) + buf_set_byte(b, 4825, 148) + buf_set_byte(b, 4826, 218) + buf_set_byte(b, 4827, 197) + buf_set_byte(b, 4828, 217) + buf_set_byte(b, 4829, 52) + buf_set_byte(b, 4830, 113) + buf_set_byte(b, 4831, 189) + buf_set_byte(b, 4832, 236) + buf_set_byte(b, 4833, 26) + buf_set_byte(b, 4834, 80) + buf_set_byte(b, 4835, 34) + buf_set_byte(b, 4836, 112) + buf_set_byte(b, 4837, 227) + buf_set_byte(b, 4838, 204) + buf_set_byte(b, 4839, 108) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_21(b:int) -> int =
  let z0 = buf_set_byte(b, 4848, 217) + buf_set_byte(b, 4849, 49) + buf_set_byte(b, 4850, 50) + buf_set_byte(b, 4851, 37) + buf_set_byte(b, 4852, 248) + buf_set_byte(b, 4853, 132) + buf_set_byte(b, 4854, 6) + buf_set_byte(b, 4855, 229) + buf_set_byte(b, 4856, 165) + buf_set_byte(b, 4857, 89) + buf_set_byte(b, 4858, 9) + buf_set_byte(b, 4859, 197) + buf_set_byte(b, 4860, 175) + buf_set_byte(b, 4861, 245) + buf_set_byte(b, 4862, 38) + buf_set_byte(b, 4863, 154) in
  let z16 = buf_set_byte(b, 4864, 134) + buf_set_byte(b, 4865, 167) + buf_set_byte(b, 4866, 169) + buf_set_byte(b, 4867, 83) + buf_set_byte(b, 4868, 21) + buf_set_byte(b, 4869, 52) + buf_set_byte(b, 4870, 247) + buf_set_byte(b, 4871, 218) + buf_set_byte(b, 4872, 46) + buf_set_byte(b, 4873, 76) + buf_set_byte(b, 4874, 48) + buf_set_byte(b, 4875, 61) + buf_set_byte(b, 4876, 138) + buf_set_byte(b, 4877, 49) + buf_set_byte(b, 4878, 138) + buf_set_byte(b, 4879, 114) in
  let z32 = buf_set_byte(b, 4880, 28) + buf_set_byte(b, 4881, 60) + buf_set_byte(b, 4882, 12) + buf_set_byte(b, 4883, 149) + buf_set_byte(b, 4884, 149) + buf_set_byte(b, 4885, 104) + buf_set_byte(b, 4886, 9) + buf_set_byte(b, 4887, 83) + buf_set_byte(b, 4888, 47) + buf_set_byte(b, 4889, 207) + buf_set_byte(b, 4890, 14) + buf_set_byte(b, 4891, 36) + buf_set_byte(b, 4892, 73) + buf_set_byte(b, 4893, 166) + buf_set_byte(b, 4894, 181) + buf_set_byte(b, 4895, 37) in
  let z48 = buf_set_byte(b, 4896, 177) + buf_set_byte(b, 4897, 106) + buf_set_byte(b, 4898, 237) + buf_set_byte(b, 4899, 245) + buf_set_byte(b, 4900, 170) + buf_set_byte(b, 4901, 13) + buf_set_byte(b, 4902, 230) + buf_set_byte(b, 4903, 87) + buf_set_byte(b, 4904, 186) + buf_set_byte(b, 4905, 99) + buf_set_byte(b, 4906, 123) + buf_set_byte(b, 4907, 57) in
  z48 != 999999999 ? b : b;

effect(mmap)
fn init_l_22(b:int) -> int =
  let z0 = buf_set_byte(b, 4912, 254) + buf_set_byte(b, 4913, 237) + buf_set_byte(b, 4914, 250) + buf_set_byte(b, 4915, 206) + buf_set_byte(b, 4916, 222) + buf_set_byte(b, 4917, 173) + buf_set_byte(b, 4918, 190) + buf_set_byte(b, 4919, 239) + buf_set_byte(b, 4920, 254) + buf_set_byte(b, 4921, 237) + buf_set_byte(b, 4922, 250) + buf_set_byte(b, 4923, 206) + buf_set_byte(b, 4924, 222) + buf_set_byte(b, 4925, 173) + buf_set_byte(b, 4926, 190) + buf_set_byte(b, 4927, 239) in
  let z16 = buf_set_byte(b, 4928, 171) + buf_set_byte(b, 4929, 173) + buf_set_byte(b, 4930, 218) + buf_set_byte(b, 4931, 210) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_23(b:int) -> int =
  let z0 = buf_set_byte(b, 4936, 82) + buf_set_byte(b, 4937, 45) + buf_set_byte(b, 4938, 193) + buf_set_byte(b, 4939, 240) + buf_set_byte(b, 4940, 153) + buf_set_byte(b, 4941, 86) + buf_set_byte(b, 4942, 125) + buf_set_byte(b, 4943, 7) + buf_set_byte(b, 4944, 244) + buf_set_byte(b, 4945, 127) + buf_set_byte(b, 4946, 55) + buf_set_byte(b, 4947, 163) + buf_set_byte(b, 4948, 42) + buf_set_byte(b, 4949, 132) + buf_set_byte(b, 4950, 66) + buf_set_byte(b, 4951, 125) in
  let z16 = buf_set_byte(b, 4952, 100) + buf_set_byte(b, 4953, 58) + buf_set_byte(b, 4954, 140) + buf_set_byte(b, 4955, 220) + buf_set_byte(b, 4956, 191) + buf_set_byte(b, 4957, 229) + buf_set_byte(b, 4958, 192) + buf_set_byte(b, 4959, 201) + buf_set_byte(b, 4960, 117) + buf_set_byte(b, 4961, 152) + buf_set_byte(b, 4962, 162) + buf_set_byte(b, 4963, 189) + buf_set_byte(b, 4964, 37) + buf_set_byte(b, 4965, 85) + buf_set_byte(b, 4966, 209) + buf_set_byte(b, 4967, 170) in
  let z32 = buf_set_byte(b, 4968, 140) + buf_set_byte(b, 4969, 176) + buf_set_byte(b, 4970, 142) + buf_set_byte(b, 4971, 72) + buf_set_byte(b, 4972, 89) + buf_set_byte(b, 4973, 13) + buf_set_byte(b, 4974, 187) + buf_set_byte(b, 4975, 61) + buf_set_byte(b, 4976, 167) + buf_set_byte(b, 4977, 176) + buf_set_byte(b, 4978, 139) + buf_set_byte(b, 4979, 16) + buf_set_byte(b, 4980, 86) + buf_set_byte(b, 4981, 130) + buf_set_byte(b, 4982, 136) + buf_set_byte(b, 4983, 56) in
  let z48 = buf_set_byte(b, 4984, 197) + buf_set_byte(b, 4985, 246) + buf_set_byte(b, 4986, 30) + buf_set_byte(b, 4987, 99) + buf_set_byte(b, 4988, 147) + buf_set_byte(b, 4989, 186) + buf_set_byte(b, 4990, 122) + buf_set_byte(b, 4991, 10) + buf_set_byte(b, 4992, 188) + buf_set_byte(b, 4993, 201) + buf_set_byte(b, 4994, 246) + buf_set_byte(b, 4995, 98) in
  z48 != 999999999 ? b : b;

effect(mmap)
fn init_l_24(b:int) -> int =
  let z0 = buf_set_byte(b, 5000, 118) + buf_set_byte(b, 5001, 252) + buf_set_byte(b, 5002, 110) + buf_set_byte(b, 5003, 206) + buf_set_byte(b, 5004, 15) + buf_set_byte(b, 5005, 78) + buf_set_byte(b, 5006, 23) + buf_set_byte(b, 5007, 104) + buf_set_byte(b, 5008, 205) + buf_set_byte(b, 5009, 223) + buf_set_byte(b, 5010, 136) + buf_set_byte(b, 5011, 83) + buf_set_byte(b, 5012, 187) + buf_set_byte(b, 5013, 45) + buf_set_byte(b, 5014, 85) + buf_set_byte(b, 5015, 27) in
  z0 != 999999999 ? b : b;

effect(mmap)
fn init_l_25(b:int) -> int =
  let z0 = buf_set_byte(b, 5024, 227) + buf_set_byte(b, 5025, 176) + buf_set_byte(b, 5026, 196) + buf_set_byte(b, 5027, 66) + buf_set_byte(b, 5028, 152) + buf_set_byte(b, 5029, 252) + buf_set_byte(b, 5030, 28) + buf_set_byte(b, 5031, 20) + buf_set_byte(b, 5032, 154) + buf_set_byte(b, 5033, 251) + buf_set_byte(b, 5034, 244) + buf_set_byte(b, 5035, 200) + buf_set_byte(b, 5036, 153) + buf_set_byte(b, 5037, 111) + buf_set_byte(b, 5038, 185) + buf_set_byte(b, 5039, 36) in
  let z16 = buf_set_byte(b, 5040, 39) + buf_set_byte(b, 5041, 174) + buf_set_byte(b, 5042, 65) + buf_set_byte(b, 5043, 228) + buf_set_byte(b, 5044, 100) + buf_set_byte(b, 5045, 155) + buf_set_byte(b, 5046, 147) + buf_set_byte(b, 5047, 76) + buf_set_byte(b, 5048, 164) + buf_set_byte(b, 5049, 149) + buf_set_byte(b, 5050, 153) + buf_set_byte(b, 5051, 27) + buf_set_byte(b, 5052, 120) + buf_set_byte(b, 5053, 82) + buf_set_byte(b, 5054, 184) + buf_set_byte(b, 5055, 85) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_26(b:int) -> int =
  let z0 = buf_set_byte(b, 5064, 186) + buf_set_byte(b, 5065, 120) + buf_set_byte(b, 5066, 22) + buf_set_byte(b, 5067, 191) + buf_set_byte(b, 5068, 143) + buf_set_byte(b, 5069, 1) + buf_set_byte(b, 5070, 207) + buf_set_byte(b, 5071, 234) + buf_set_byte(b, 5072, 65) + buf_set_byte(b, 5073, 65) + buf_set_byte(b, 5074, 64) + buf_set_byte(b, 5075, 222) + buf_set_byte(b, 5076, 93) + buf_set_byte(b, 5077, 174) + buf_set_byte(b, 5078, 34) + buf_set_byte(b, 5079, 35) in
  let z16 = buf_set_byte(b, 5080, 176) + buf_set_byte(b, 5081, 3) + buf_set_byte(b, 5082, 97) + buf_set_byte(b, 5083, 163) + buf_set_byte(b, 5084, 150) + buf_set_byte(b, 5085, 23) + buf_set_byte(b, 5086, 122) + buf_set_byte(b, 5087, 156) + buf_set_byte(b, 5088, 180) + buf_set_byte(b, 5089, 16) + buf_set_byte(b, 5090, 255) + buf_set_byte(b, 5091, 97) + buf_set_byte(b, 5092, 242) + buf_set_byte(b, 5093, 0) + buf_set_byte(b, 5094, 21) + buf_set_byte(b, 5095, 173) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_27(b:int) -> int =
  let z0 = buf_set_byte(b, 5104, 36) + buf_set_byte(b, 5105, 141) + buf_set_byte(b, 5106, 106) + buf_set_byte(b, 5107, 97) + buf_set_byte(b, 5108, 210) + buf_set_byte(b, 5109, 6) + buf_set_byte(b, 5110, 56) + buf_set_byte(b, 5111, 184) + buf_set_byte(b, 5112, 229) + buf_set_byte(b, 5113, 192) + buf_set_byte(b, 5114, 38) + buf_set_byte(b, 5115, 147) + buf_set_byte(b, 5116, 12) + buf_set_byte(b, 5117, 62) + buf_set_byte(b, 5118, 96) + buf_set_byte(b, 5119, 57) in
  let z16 = buf_set_byte(b, 5120, 163) + buf_set_byte(b, 5121, 60) + buf_set_byte(b, 5122, 228) + buf_set_byte(b, 5123, 89) + buf_set_byte(b, 5124, 100) + buf_set_byte(b, 5125, 255) + buf_set_byte(b, 5126, 33) + buf_set_byte(b, 5127, 103) + buf_set_byte(b, 5128, 246) + buf_set_byte(b, 5129, 236) + buf_set_byte(b, 5130, 237) + buf_set_byte(b, 5131, 212) + buf_set_byte(b, 5132, 25) + buf_set_byte(b, 5133, 219) + buf_set_byte(b, 5134, 6) + buf_set_byte(b, 5135, 193) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_28(b:int) -> int =
  let z0 = buf_set_byte(b, 5144, 207) + buf_set_byte(b, 5145, 91) + buf_set_byte(b, 5146, 22) + buf_set_byte(b, 5147, 167) + buf_set_byte(b, 5148, 120) + buf_set_byte(b, 5149, 175) + buf_set_byte(b, 5150, 131) + buf_set_byte(b, 5151, 128) + buf_set_byte(b, 5152, 3) + buf_set_byte(b, 5153, 108) + buf_set_byte(b, 5154, 229) + buf_set_byte(b, 5155, 158) + buf_set_byte(b, 5156, 123) + buf_set_byte(b, 5157, 4) + buf_set_byte(b, 5158, 146) + buf_set_byte(b, 5159, 55) in
  let z16 = buf_set_byte(b, 5160, 11) + buf_set_byte(b, 5161, 36) + buf_set_byte(b, 5162, 155) + buf_set_byte(b, 5163, 17) + buf_set_byte(b, 5164, 232) + buf_set_byte(b, 5165, 240) + buf_set_byte(b, 5166, 122) + buf_set_byte(b, 5167, 81) + buf_set_byte(b, 5168, 175) + buf_set_byte(b, 5169, 172) + buf_set_byte(b, 5170, 69) + buf_set_byte(b, 5171, 3) + buf_set_byte(b, 5172, 122) + buf_set_byte(b, 5173, 254) + buf_set_byte(b, 5174, 233) + buf_set_byte(b, 5175, 209) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_29(b:int) -> int =
  let z0 = buf_set_byte(b, 5184, 167) + buf_set_byte(b, 5185, 255) + buf_set_byte(b, 5186, 198) + buf_set_byte(b, 5187, 248) + buf_set_byte(b, 5188, 191) + buf_set_byte(b, 5189, 30) + buf_set_byte(b, 5190, 215) + buf_set_byte(b, 5191, 102) + buf_set_byte(b, 5192, 81) + buf_set_byte(b, 5193, 193) + buf_set_byte(b, 5194, 71) + buf_set_byte(b, 5195, 86) + buf_set_byte(b, 5196, 160) + buf_set_byte(b, 5197, 97) + buf_set_byte(b, 5198, 214) + buf_set_byte(b, 5199, 98) in
  let z16 = buf_set_byte(b, 5200, 245) + buf_set_byte(b, 5201, 128) + buf_set_byte(b, 5202, 255) + buf_set_byte(b, 5203, 77) + buf_set_byte(b, 5204, 228) + buf_set_byte(b, 5205, 59) + buf_set_byte(b, 5206, 73) + buf_set_byte(b, 5207, 250) + buf_set_byte(b, 5208, 130) + buf_set_byte(b, 5209, 216) + buf_set_byte(b, 5210, 10) + buf_set_byte(b, 5211, 75) + buf_set_byte(b, 5212, 128) + buf_set_byte(b, 5213, 248) + buf_set_byte(b, 5214, 67) + buf_set_byte(b, 5215, 74) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_l_30(b:int) -> int =
  let z0 = buf_set_byte(b, 5224, 58) + buf_set_byte(b, 5225, 152) + buf_set_byte(b, 5226, 93) + buf_set_byte(b, 5227, 167) + buf_set_byte(b, 5228, 79) + buf_set_byte(b, 5229, 226) + buf_set_byte(b, 5230, 37) + buf_set_byte(b, 5231, 178) + buf_set_byte(b, 5232, 4) + buf_set_byte(b, 5233, 92) + buf_set_byte(b, 5234, 23) + buf_set_byte(b, 5235, 45) + buf_set_byte(b, 5236, 107) + buf_set_byte(b, 5237, 211) + buf_set_byte(b, 5238, 144) + buf_set_byte(b, 5239, 189) in
  let z16 = buf_set_byte(b, 5240, 133) + buf_set_byte(b, 5241, 95) + buf_set_byte(b, 5242, 8) + buf_set_byte(b, 5243, 110) + buf_set_byte(b, 5244, 62) + buf_set_byte(b, 5245, 157) + buf_set_byte(b, 5246, 82) + buf_set_byte(b, 5247, 91) + buf_set_byte(b, 5248, 70) + buf_set_byte(b, 5249, 191) + buf_set_byte(b, 5250, 226) + buf_set_byte(b, 5251, 69) + buf_set_byte(b, 5252, 17) + buf_set_byte(b, 5253, 67) + buf_set_byte(b, 5254, 21) + buf_set_byte(b, 5255, 50) in
  z16 != 999999999 ? b : b;

effect(mmap)
fn init_all_lits(b0:int) -> int =
  init_l_30(init_l_29(init_l_28(init_l_27(init_l_26(init_l_25(init_l_24(init_l_23(init_l_22(init_l_21(init_l_20(init_l_19(init_l_18(init_l_17(init_l_16(init_l_15(init_l_14(init_l_13(init_l_12(init_l_11(init_l_10(init_l_9(init_l_8(init_l_7(init_l_6(init_l_5(init_l_4(init_l_3(init_l_2(init_l_1(init_l_0(b0)))))))))))))))))))))))))))))));


effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let done = rd64(b, 1800) in
  done != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1816), i) in
    c <= 0 ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, i) + buf_set_byte(b, rd64(b, 1824) + i, 0) in z != 999999999 ? b : b) : (
      let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, idx) + wr64(b, 1824, dst) + buf_set_byte(b, dst + maxn, 0) in
  z != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

effect(mmap, read)
fn read_stdin_step(b:int, _i:int) -> int =
  rd64(b, 2016) != 0 ? b : (
    let tot = rd64(b, 2024) in
    let cap = 16760832 in
    tot >= cap ? (
      let ov = sys_read(0, b + 16384 + cap, 1) in
      ov > 0 ? (let z = wr64(b, 2016, 1) + wr64(b, 2024, -2) in z != 999999999 ? b : b) :
      ov < 0 ? (let z = wr64(b, 2016, 1) + wr64(b, 2024, -1) in z != 999999999 ? b : b) :
      (wr64(b, 2016, 1) != 999999999 ? b : b)
    ) : (
      let rem = cap - tot in
      let chunk = rem > 65536 ? 65536 : rem in
      let n = sys_read(0, b + 16384 + tot, chunk) in
      n < 0 ? (let z = wr64(b, 2016, 1) + wr64(b, 2024, -1) in z != 999999999 ? b : b) :
      n == 0 ? (wr64(b, 2016, 1) != 999999999 ? b : b) :
      (wr64(b, 2024, tot + n) != 999999999 ? b : b)
    )
  );

effect(mmap, read)
fn read_all_stdin(b:int) -> int =
  let z = wr64(b, 2016, 0) + wr64(b, 2024, 0) in
  z != 999999999 ? iterate(read_stdin_step, 32768, b) : b;

effect(mmap)
fn dec_digit_step(b:int, _i:int) -> int =
  rd64(b, 2048) != 0 ? b : (
    let v = rd64(b, 2032) in
    let n = rd64(b, 2040) in
    let z = buf_set_byte(b, 3600 + n, 48 + (v % 10)) + wr64(b, 2040, n + 1) + wr64(b, 2032, v / 10) +
            (v / 10 == 0 ? wr64(b, 2048, 1) : 0) in
    z != 999999999 ? b : b
  );

effect(mmap, write)
fn dec_emit_step(b:int, i:int) -> int =
  let n = rd64(b, 2040) in
  let w = sys_write(1, b + 3600 + (n - 1 - i), 1) in
  w != 999999999 ? b : b;

effect(mmap, write)
fn write_u64_dec(b:int, v:int) -> int =
  let z = wr64(b, 2032, v) + wr64(b, 2040, 0) + wr64(b, 2048, 0) in
  let b1 = z != 999999999 ? iterate(dec_digit_step, 20, b) : b in
  iterate(dec_emit_step, rd64(b1, 2040), b1);

fn check_rate(rate:int) -> int =
  let c0 = ((0 / rate) * rate + (0 % rate) == 0) ? 1 : 0 in
  let c1 = (((rate - 1) / rate) * rate + ((rate - 1) % rate) == (rate - 1)) ? 1 : 0 in
  let c2 = ((rate / rate) * rate + (rate % rate) == rate) ? 1 : 0 in
  let c3 = (((rate + 1) / rate) * rate + ((rate + 1) % rate) == (rate + 1)) ? 1 : 0 in
  let c4 = ((2147483647 / rate) * rate + (2147483647 % rate) == 2147483647) ? 1 : 0 in
  let c5 = ((4294967295 / rate) * rate + (4294967295 % rate) == 4294967295) ? 1 : 0 in
  (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0;

effect(mmap, write)
fn run_selftest(b:int) -> int =
  let b1 = mem_zero(mem_zero(mem_zero(mem_zero(b, 3008, 32), 3040, 12), 3056, 32), 3088, 80) in
  let b2 = aes256_gcm_seal(b1, 3008, 3040, 3056, 0, 3088, 0, 3168, 3328) in
  let t13 = mem_eq_ct(b2, 3328, 4552, 16) in
  let b3 = mem_zero(b2, 3088, 16) in
  let b4 = aes256_gcm_seal(b3, 3008, 3040, 3056, 0, 3088, 16, 3168, 3328) in
  let t14_s = (mem_eq_ct(b4, 3168, 4576, 16) == 1 && mem_eq_ct(b4, 3328, 4600, 16) == 1) ? 1 : 0 in
  let b5 = aes256_gcm_open(b4, 3008, 3040, 3056, 0, 3168, 16, 3328, 3248) in
  let t14 = (t14_s == 1 && rd64(b5, 1900) == 0 && mem_eq_ct(b5, 3248, 3088, 16) == 1) ? 1 : 0 in
  let b6 = mem_copy(mem_copy(mem_copy(b5, 3008, 4624, 32), 3040, 4664, 12), 3088, 4680, 64) in
  let b7 = aes256_gcm_seal(b6, 3008, 3040, 3056, 0, 3088, 64, 3168, 3328) in
  let t15_s = (mem_eq_ct(b7, 3168, 4752, 64) == 1 && mem_eq_ct(b7, 3328, 4824, 16) == 1) ? 1 : 0 in
  let b8 = aes256_gcm_open(b7, 3008, 3040, 3056, 0, 3168, 64, 3328, 3248) in
  let t15 = (t15_s == 1 && rd64(b8, 1900) == 0 && mem_eq_ct(b8, 3248, 3088, 64) == 1) ? 1 : 0 in
  let b9 = mem_copy(mem_copy(b8, 3088, 4848, 60), 3056, 4912, 20) in
  let b10 = aes256_gcm_seal(b9, 3008, 3040, 3056, 20, 3088, 60, 3168, 3328) in
  let t16_s = (mem_eq_ct(b10, 3168, 4936, 60) == 1 && mem_eq_ct(b10, 3328, 5000, 16) == 1) ? 1 : 0 in
  let b11 = aes256_gcm_open(b10, 3008, 3040, 3056, 20, 3168, 60, 3328, 3248) in
  let t16 = (t16_s == 1 && rd64(b11, 1900) == 0 && mem_eq_ct(b11, 3248, 3088, 60) == 1) ? 1 : 0 in
  let b12 = mem_copy(mem_copy(mem_copy(b11, 3344, 3328, 16), 3360, 3168, 60), 3440, 3056, 20) in
  let zt = buf_set_byte(b12, 3344 + 15, buf_byte(b12, 3344 + 15) ^ 1) +
           buf_set_byte(b12, 3360 + 59, buf_byte(b12, 3360 + 59) ^ 1) +
           buf_set_byte(b12, 3440 + 19, buf_byte(b12, 3440 + 19) ^ 1) in
  let b13 = zt != 999999999 ? aes256_gcm_open(b12, 3008, 3040, 3056, 20, 3168, 60, 3344, 3248) : b12 in
  let tm1 = rd64(b13, 1900) != 0 ? 1 : 0 in
  let b14 = aes256_gcm_open(b13, 3008, 3040, 3056, 20, 3360, 60, 3328, 3248) in
  let tm2 = rd64(b14, 1900) != 0 ? 1 : 0 in
  let b15 = aes256_gcm_open(b14, 3008, 3040, 3440, 20, 3168, 60, 3328, 3248) in
  let tm3 = rd64(b15, 1900) != 0 ? 1 : 0 in
  let ab = 536870913 * 8 in
  let db = 1073741826 * 8 in
  let gsplit = (((ab >> 32) & 4294967295) == 1 && (ab & 4294967295) == 8 && ((db >> 32) & 4294967295) == 2 && (db & 4294967295) == 16) ? 1 : 0 in
  let b16 = sha256_buf_hex(b15, 16384, 0) in
  let s0 = mem_eq_ct(b16, 1600, 5024, 32) in
  let b17 = sha256_buf_hex(b16, 4360, 3) in
  let s1 = mem_eq_ct(b17, 1600, 5064, 32) in
  let b18 = sha256_buf_hex(b17, 4368, 56) in
  let s2 = mem_eq_ct(b18, 1600, 5104, 32) in
  let b19 = sha256_buf_hex(b18, 4432, 112) in
  let s3 = mem_eq_ct(b19, 1600, 5144, 32) in
  let b20 = sha3_256_buf(b19, 16384, 0) in
  let k0 = mem_eq_ct(b20, 1600, 5184, 32) in
  let b21 = sha3_256_buf(b20, 4360, 3) in
  let k1 = mem_eq_ct(b21, 1600, 5224, 32) in
  let pq1 = (((0 % 3329) == 0) && (((3328 * 3328) % 3329) == 1) && (((3328 * 3328) / 3329) == 3327)) ? 1 : 0 in
  let pq2 = (mldsa_high(0, 95232) == 0 && mldsa_high(8380416, 95232) == 0 && mldsa_high(95232, 95232) == 0 && mldsa_high(95233, 95232) == 1 &&
             mldsa_high(0, 261888) == 0 && mldsa_high(8380416, 261888) == 0 && mldsa_high(261888, 261888) == 0 && mldsa_high(261889, 261888) == 1 &&
             ((8380416 * 8380416) % 8380417) == 1) ? 1 : 0 in
  let pq3 = (kem_select_word_ct(0, 2863289685, 305419896) == 2863289685 &&
             kem_select_word_ct(1, 2863289685, 305419896) == 305419896 &&
             kem_select_word_ct(2147483648, 2863289685, 305419896) == 305419896 &&
             kem_select_word_ct(4294967295, 2863289685, 305419896) == 305419896) ? 1 : 0 in
  let pq4 = (check_rate(18) + check_rate(26) + check_rate(34) + check_rate(36) + check_rate(42) == 5) ? 1 : 0 in
  let passed = t13 + t14 + t15 + t16 + tm1 + tm2 + tm3 + gsplit + s0 + s1 + s2 + s3 + k0 + k1 + pq1 + pq2 + pq3 + pq4 in
  let failed = 18 - passed in
  let w0 = sys_write(1, b21 + 4208, 6) in
  let w1 = w0 != 999999999 ? (failed == 0 ? sys_write(1, b21 + 4216, 4) : sys_write(1, b21 + 4224, 5)) : 0 in
  let w2 = w1 != 999999999 ? sys_write(1, b21 + 4232, 10) : 0 in
  let bp = w2 != 999999999 ? write_u64_dec(b21, passed) : b21 in
  let w4 = sys_write(1, bp + 4248, 10) in
  let bf = w4 != 999999999 ? write_u64_dec(bp, failed) : bp in
  let w6 = sys_write(1, bf + 4264, 88) in
  w6 != 999999999 ? (failed == 0 ? 0 : 1) : 1;

effect(mmap, read, write, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(16777232) in
  let b = init_all_lits(b0) in
  let argc = cli_argc() in
  argc != 2 ? (
    let w = sys_write(2, b + 4144, 58) in
    sys_exit(w != 999999999 ? 2 : 2)
  ) : (
    let b1 = copy_argv_z(b, 1, 8192, 64) in
    let ml = rd64(b1, 1808) in
    (ml == 10 && mem_eq_ct(b1, 8192, 4096, 10) == 1) ?
      sys_exit(run_selftest(b1)) :
    (ml == 8 && mem_eq_ct(b1, 8192, 4112, 8) == 1) ? (
      let b2 = read_all_stdin(b1) in
      let n = rd64(b2, 2024) in
      n < 0 ? sys_exit(3) : (
        let b3 = sha256_buf_hex(b2, 16384, n) in
        let z = buf_set_byte(b3, 1664 + 64, 10) in
        let w = z != 999999999 ? sys_write(1, b3 + 1664, 65) : -1 in
        sys_exit(w < 0 ? 5 : 0)
      )
    ) :
    (ml == 10 && mem_eq_ct(b1, 8192, 4128, 10) == 1) ? (
      let b2 = read_all_stdin(b1) in
      let n = rd64(b2, 2024) in
      n < 0 ? sys_exit(3) : (
        let b3 = sha3_256_buf(b2, 16384, n) in
        let z = buf_set_byte(b3, 1664 + 64, 10) in
        let w = z != 999999999 ? sys_write(1, b3 + 1664, 65) : -1 in
        sys_exit(w < 0 ? 5 : 0)
      )
    ) : (
      let w = sys_write(2, b1 + 4144, 58) in
      sys_exit(w != 999999999 ? 2 : 2)
    )
  );
