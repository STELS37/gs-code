// Pure-GS zero-libc replacement for integration/src-final-3-orch/gs_src_final_3_orch.c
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
  let b1 = copy_bytes(b, pa, 30000, 32) in
  let b2 = copy_bytes(b1, pb, 30032, 32) in
  sha256_to(b2, 30000, 64, dst);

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
fn pc0(b:int) -> int =
  let z = wr64(b, 16384, 8319108854098055749) + wr64(b, 16392, 7885080994131701353) + wr64(b, 16400, 2329014413784542817) + wr64(b, 16408, 2336936577129475701) + wr64(b, 16416, 748844802777116515) + wr64(b, 16424, 7310580710873705773) + wr64(b, 16432, 7810775711283639411) + wr64(b, 16440, 8315682807324439654) in z != 999999999 ? b : b;

effect(mmap)
fn pc1(b:int) -> int =
  let z = wr64(b, 16448, 7956002776603063135) + wr64(b, 16456, 7165912411774348385) + wr64(b, 16464, 3548118956606955624) + wr64(b, 16472, 7308345369542074425) + wr64(b, 16480, 7311080716550487411) + wr64(b, 16488, 4995689661895960946) + wr64(b, 16496, 4703739658574579295) + wr64(b, 16504, 2329296972267078996) in z != 999999999 ? b : b;

effect(mmap)
fn pc2(b:int) -> int =
  let z = wr64(b, 16512, 4995066255273626159) + wr64(b, 16520, 3461633184020776266) + wr64(b, 16528, 8318823019949814794) + wr64(b, 16536, 8315175953956237161) + wr64(b, 16544, 7312206923114836579) + wr64(b, 16552, 8515586051202183026) + wr64(b, 16560, 8246765113553717809) + wr64(b, 16568, 7738140083767571055) in z != 999999999 ? b : b;

effect(mmap)
fn pc3(b:int) -> int =
  let z = wr64(b, 16576, 7954882443254526836) + wr64(b, 16584, 7021161792967899753) + wr64(b, 16592, 7162245557575316338) + wr64(b, 16600, 7953764260217320555) + wr64(b, 16608, 3275089332987850867) + wr64(b, 16616, 8026308930256203628) + wr64(b, 16624, 4995182906892776558) + wr64(b, 16632, 8533873931487233354) in z != 999999999 ? b : b;

effect(mmap)
fn pc4(b:int) -> int =
  let z = wr64(b, 16640, 7382654471151119457) + wr64(b, 16648, 6071772907918461496) + wr64(b, 16656, 7310309131467781408) + wr64(b, 16664, 7954884633607479396) + wr64(b, 16672, 6071772907918461556) + wr64(b, 16680, 7310309131467781408) + wr64(b, 16688, 754464432342573156) + wr64(b, 16696, 8439838349594346834) in z != 999999999 ? b : b;

effect(mmap)
fn pc5(b:int) -> int =
  let z = wr64(b, 16704, 2334102053349778286) + wr64(b, 16712, 5911651184790369395) + wr64(b, 16720, 7959303462725175877) + wr64(b, 16728, 8367798494545538147) + wr64(b, 16736, 749132874807012709) + wr64(b, 16744, 8439838349594346834) + wr64(b, 16752, 7305804385234281070) + wr64(b, 16760, 8317697850688342628) in z != 999999999 ? b : b;

effect(mmap)
fn pc6(b:int) -> int =
  let z = wr64(b, 16768, 2323134367700569917) + wr64(b, 16776, 8101761846516216417) + wr64(b, 16784, 8247343778556765554) + wr64(b, 16792, 7813865635999870569) + wr64(b, 16800, 7956003919046734945) + wr64(b, 16808, 7742362182820916852) + wr64(b, 16816, 8246203546343860599) + wr64(b, 16824, 8242558622327731823) in z != 999999999 ? b : b;

effect(mmap)
fn pc7(b:int) -> int =
  let z = wr64(b, 16832, 7575753254616985705) + wr64(b, 16840, 7309475734919717476) + wr64(b, 16848, 3180232313031254899) + wr64(b, 16856, 7957695011148363298) + wr64(b, 16864, 8243129027538336290) + wr64(b, 16872, 7021218897473577583) + wr64(b, 16880, 8315168235715324258) + wr64(b, 16888, 8247620832887257634) in z != 999999999 ? b : b;

effect(mmap)
fn pc8(b:int) -> int =
  let z = wr64(b, 16896, 7525622121321293155) + wr64(b, 16904, 8245933057956260898) + wr64(b, 16912, 7809632227257643892) + wr64(b, 16920, 7378696236936885100) + wr64(b, 16928, 8512414772161176421) + wr64(b, 16936, 8028904580856507489) + wr64(b, 16944, 8103229620145103479) + wr64(b, 16952, 2482730676427449133) in z != 999999999 ? b : b;

effect(mmap)
fn pc9(b:int) -> int =
  let z = wr64(b, 16960, 3275928316255305053) + wr64(b, 16968, 8316509622721737843) + wr64(b, 16976, 8247343455494434415) + wr64(b, 16984, 4847362235530765161) + wr64(b, 16992, 8386662871394885716) + wr64(b, 17000, 8246102387147893280) + wr64(b, 17008, 7526466520682952303) + wr64(b, 17016, 7450190929512591984) in z != 999999999 ? b : b;

effect(mmap)
fn pc10(b:int) -> int =
  let z = wr64(b, 17024, 8030604752249892197) + wr64(b, 17032, 7741456262732524918) + wr64(b, 17040, 8028905680652956272) + wr64(b, 17048, 8099833281327738210) + wr64(b, 17056, 7018408550237368178) + wr64(b, 17064, 7810218554740206709) + wr64(b, 17072, 3275928316261262453) + wr64(b, 17080, 3271155366282489441) in z != 999999999 ? b : b;

effect(mmap)
fn pc11(b:int) -> int =
  let z = wr64(b, 17088, 8386654075301556067) + wr64(b, 17096, 4428010893480062313) + wr64(b, 17104, 8319400234614023456) + wr64(b, 17112, 4428002032793952317) + wr64(b, 17120, 2323140978748645664) + wr64(b, 17128, 7358949374303561844) + wr64(b, 17136, 8029744676508759141) + wr64(b, 17144, 8083244945238666612) in z != 999999999 ? b : b;

effect(mmap)
fn pc12(b:int) -> int =
  let z = wr64(b, 17152, 8317129691445295464) + wr64(b, 17160, 3419484939411156069) + wr64(b, 17168, 3271134372583928947) + wr64(b, 17176, 7434991585360899954) + wr64(b, 17184, 3399705484728279155) + wr64(b, 17192, 3419204568258601843) + wr64(b, 17200, 7002386463373878636) + wr64(b, 17208, 7435273069060973426) in z != 999999999 ? b : b;

effect(mmap)
fn pc13(b:int) -> int =
  let z = wr64(b, 17216, 7234316338320469605) + wr64(b, 17224, 3271150899650719279) + wr64(b, 17232, 3271134372583928947) + wr64(b, 17240, 7867337149588467570) + wr64(b, 17248, 8320796617462543210) + wr64(b, 17256, 7382915111375168361) + wr64(b, 17264, 8029744456409441638) + wr64(b, 17272, 8387223622006353268) in z != 999999999 ? b : b;

effect(mmap)
fn pc14(b:int) -> int =
  let z = wr64(b, 17280, 8029744844113537837) + wr64(b, 17288, 7449361081668152692) + wr64(b, 17296, 7953754356895329637) + wr64(b, 17304, 7882756700890948212) + wr64(b, 17312, 7738140083767571561) + wr64(b, 17320, 7162256321955196770) + wr64(b, 17328, 8247338198454530671) + wr64(b, 17336, 7309465758972732777) in z != 999999999 ? b : b;

effect(mmap)
fn pc15(b:int) -> int =
  let z = wr64(b, 17344, 7583349724433762660) + wr64(b, 17352, 8029755817922487406) + wr64(b, 17360, 7594320694321640811) + wr64(b, 17368, 8101253777302774126) + wr64(b, 17376, 4064063760152945505) + wr64(b, 17384, 8030867256373441853) + wr64(b, 17392, 7021787328932967029) + wr64(b, 17400, 7020092998924920173) in z != 999999999 ? b : b;

effect(mmap)
fn pc16(b:int) -> int =
  let z = wr64(b, 17408, 7810716660367182962) + wr64(b, 17416, 7809632576010415721) + wr64(b, 17424, 8243116152216121953) + wr64(b, 17432, 7959953176070285427) + wr64(b, 17440, 7593478425782743653) + wr64(b, 17448, 6877671106072751214) + wr64(b, 17456, 8606146265654715746) + wr64(b, 17464, 7593476222146995566) in z != 999999999 ? b : b;

effect(mmap)
fn pc17(b:int) -> int =
  let z = wr64(b, 17472, 6877671106072751214) + wr64(b, 17480, 7956007909306888804) + wr64(b, 17488, 7599578296194776420) + wr64(b, 17496, 7020302802881115236) + wr64(b, 17504, 4423786556920389496) + wr64(b, 17512, 3618420444932682292) + wr64(b, 17520, 7598263538819282233) + wr64(b, 17528, 7376733970349519717) in z != 999999999 ? b : b;

effect(mmap)
fn pc18(b:int) -> int =
  let z = wr64(b, 17536, 6876000890816589417) + wr64(b, 17544, 7002099555331436137) + wr64(b, 17552, 8534160101368360054) + wr64(b, 17560, 7310010064622922853) + wr64(b, 17568, 7815541046657050995) + wr64(b, 17576, 7002104997154746975) + wr64(b, 17584, 3199081176625015926) + wr64(b, 17592, 7595150838485251681) in z != 999999999 ? b : b;

effect(mmap)
fn pc19(b:int) -> int =
  let z = wr64(b, 17600, 4423782133031136879) + wr64(b, 17608, 2320539581514086501) + wr64(b, 17616, 2321673126748121463) + wr64(b, 17624, 8245931915332837741) + wr64(b, 17632, 4121135814127730020) + wr64(b, 17640, 4120851070747750969) + wr64(b, 17648, 7598263538819281209) + wr64(b, 17656, 7376733970349519717) in z != 999999999 ? b : b;

effect(mmap)
fn pc20(b:int) -> int =
  let z = wr64(b, 17664, 6876000890816589417) + wr64(b, 17672, 7002099555331436137) + wr64(b, 17680, 8534160101368360054) + wr64(b, 17688, 7310010064622922853) + wr64(b, 17696, 7815541046657050995) + wr64(b, 17704, 7002104997154746975) + wr64(b, 17712, 3199081176625015926) + wr64(b, 17720, 7595150838485251681) in z != 999999999 ? b : b;

effect(mmap)
fn pc21(b:int) -> int =
  let z = wr64(b, 17728, 6133993205777722991) + wr64(b, 17736, 8295751972866124654) + wr64(b, 17744, 8223684414269452148) + wr64(b, 17752, 7599578511999722341) + wr64(b, 17760, 8299903413545104484) + wr64(b, 17768, 7795576423940977251) + wr64(b, 17776, 8241918792446338917) + wr64(b, 17784, 7306861033256740963) in z != 999999999 ? b : b;

effect(mmap)
fn pc22(b:int) -> int =
  let z = wr64(b, 17792, 3414965967979177326) + wr64(b, 17800, 3342847896821064750) + wr64(b, 17808, 8386597938904921197) + wr64(b, 17816, 8679408649727389299) + wr64(b, 17824, 8319383462816804142) + wr64(b, 17832, 3348553222833007150) + wr64(b, 17840, 3347135922280032877) + wr64(b, 17848, 7881129354962301799) in z != 999999999 ? b : b;

effect(mmap)
fn pc23(b:int) -> int =
  let z = wr64(b, 17856, 7435006914283791471) + wr64(b, 17864, 8458451089193464937) + wr64(b, 17872, 7939411240829611113) + wr64(b, 17880, 8243124913753585765) + wr64(b, 17888, 8679965255895705441) + wr64(b, 17896, 7596558166157781293) + wr64(b, 17904, 7305794561588622702) + wr64(b, 17912, 8245918730101747817) in z != 999999999 ? b : b;

effect(mmap)
fn pc24(b:int) -> int =
  let z = wr64(b, 17920, 8243107283213626724) + wr64(b, 17928, 7598244868534985066) + wr64(b, 17936, 8371457725010769008) + wr64(b, 17944, 7957704850700788321) + wr64(b, 17952, 7020383037819872628) + wr64(b, 17960, 7310589520068896103) + wr64(b, 17968, 7594585633988633710) + wr64(b, 17976, 7163383647589921904) in z != 999999999 ? b : b;

effect(mmap)
fn pc25(b:int) -> int =
  let z = wr64(b, 17984, 7306640099799559265) + wr64(b, 17992, 7310593918082312562) + wr64(b, 18000, 7959380566769365112) + wr64(b, 18008, 7020095245130495075) + wr64(b, 18016, 8391447873033696115) + wr64(b, 18024, 7166464397818163816) + wr64(b, 18032, 7164789905982583400) + wr64(b, 18040, 8026945577803936609) in z != 999999999 ? b : b;

effect(mmap)
fn pc26(b:int) -> int =
  let z = wr64(b, 18048, 8029471065634731622) + wr64(b, 18056, 7310305803203079782) + wr64(b, 18064, 8384702347571130212) + wr64(b, 18072, 3546642062338828847) + wr64(b, 18080, 7022083106285777510) + wr64(b, 18088, 7166182935441402228) + wr64(b, 18096, 8535558710258527855) + wr64(b, 18104, 8388367118477390433) in z != 999999999 ? b : b;

effect(mmap)
fn pc27(b:int) -> int =
  let z = wr64(b, 18112, 7815259820787001443) + wr64(b, 18120, 8027221451892482676) + wr64(b, 18128, 8247328333921548146) + wr64(b, 18136, 7594872597970510713) + wr64(b, 18144, 8104637069288825198) + wr64(b, 18152, 7018422849374153061) + wr64(b, 18160, 7957689436063556963) + wr64(b, 18168, 7018408624409311596) in z != 999999999 ? b : b;

effect(mmap)
fn pc28(b:int) -> int =
  let z = wr64(b, 18176, 8461257051541435244) + wr64(b, 18184, 7234309775409112174) + wr64(b, 18192, 8392569383334540129) + wr64(b, 18200, 7813865653162765925) + wr64(b, 18208, 7954891260725390693) + wr64(b, 18216, 8102931675030121845) + wr64(b, 18224, 7020095206290973537) + wr64(b, 18232, 7021802807944635762) in z != 999999999 ? b : b;

effect(mmap)
fn pc29(b:int) -> int =
  let z = wr64(b, 18240, 4195996386147726435) + wr64(b, 18248, 4407402449844518207) + wr64(b, 18256, 2395107123735117117) + wr64(b, 18264, 4413033117594172733) + wr64(b, 18272, 3107834759766353446) + wr64(b, 18280, 34944945867794989) in z != 999999999 ? b : b;

effect(mmap)
fn ipb0(b:int) -> int = pc15(pc14(pc13(pc12(pc11(pc10(pc9(pc8(pc7(pc6(pc5(pc4(pc3(pc2(pc1(pc0(b))))))))))))))));

effect(mmap)
fn ipb1(b:int) -> int = pc29(pc28(pc27(pc26(pc25(pc24(pc23(pc22(pc21(pc20(pc19(pc18(pc17(pc16(b))))))))))))));

effect(mmap)
fn init_pool(b:int) -> int = ipb1(ipb0(b));

effect(mmap)
fn is_ts_kw(b:int, off:int, wl:int) -> int =
  (wl == 6 && mem_eq(b, off, 17999, 6) == 1) ? 1 : ((wl == 6 && mem_eq(b, off, 17993, 6) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18080, 4) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18084, 2) == 1) ? 1 : ((wl == 9 && mem_eq(b, off, 18086, 9) == 1) ? 1 : ((wl == 8 && mem_eq(b, off, 18005, 8) == 1) ? 1 : ((wl == 5 && mem_eq(b, off, 18095, 5) == 1) ? 1 : ((wl == 3 && mem_eq(b, off, 18100, 3) == 1) ? 1 : ((wl == 3 && mem_eq(b, off, 18103, 3) == 1) ? 1 : ((wl == 6 && mem_eq(b, off, 18033, 6) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18106, 2) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18060, 4) == 1) ? 1 : ((wl == 5 && mem_eq(b, off, 18023, 5) == 1) ? 1 : ((wl == 3 && mem_eq(b, off, 18057, 3) == 1) ? 1 : ((wl == 6 && mem_eq(b, off, 18108, 6) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18039, 4) == 1) ? 1 : ((wl == 7 && mem_eq(b, off, 18114, 7) == 1) ? 1 : ((wl == 5 && mem_eq(b, off, 18121, 5) == 1) ? 1 : ((wl == 3 && mem_eq(b, off, 18126, 3) == 1) ? 1 : ((wl == 5 && mem_eq(b, off, 18129, 5) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18064, 2) == 1) ? 1 : ((wl == 3 && mem_eq(b, off, 18134, 3) == 1) ? 1 : ((wl == 5 && mem_eq(b, off, 18137, 5) == 1) ? 1 : ((wl == 7 && mem_eq(b, off, 18142, 7) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18149, 4) == 1) ? 1 : ((wl == 9 && mem_eq(b, off, 18153, 9) == 1) ? 1 : ((wl == 8 && mem_eq(b, off, 18162, 8) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18170, 4) == 1) ? 1 : ((wl == 5 && mem_eq(b, off, 18174, 5) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18179, 4) == 1) ? 1 : ((wl == 9 && mem_eq(b, off, 18183, 9) == 1) ? 1 : ((wl == 6 && mem_eq(b, off, 18043, 6) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18049, 4) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18053, 2) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18055, 2) == 1) ? 1 : ((wl == 5 && mem_eq(b, off, 18192, 5) == 1) ? 1 : ((wl == 5 && mem_eq(b, off, 18018, 5) == 1) ? 1 : ((wl == 5 && mem_eq(b, off, 18013, 5) == 1) ? 1 : ((wl == 7 && mem_eq(b, off, 18197, 7) == 1) ? 1 : ((wl == 10 && mem_eq(b, off, 18204, 10) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18214, 4) == 1) ? 1 : ((wl == 9 && mem_eq(b, off, 18218, 9) == 1) ? 1 : ((wl == 7 && mem_eq(b, off, 18227, 7) == 1) ? 1 : ((wl == 8 && mem_eq(b, off, 18234, 8) == 1) ? 1 : (0))))))))))))))))))))))))))))))))))))))))))));

effect(mmap)
fn is_rp(b:int, off:int, wl:int) -> int =
  (wl == 6 && mem_eq(b, off, 18033, 6) == 1) ? 1 : ((wl == 5 && mem_eq(b, off, 18023, 5) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18039, 4) == 1) ? 1 : ((wl == 6 && mem_eq(b, off, 18043, 6) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18049, 4) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18053, 2) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18055, 2) == 1) ? 1 : ((wl == 3 && mem_eq(b, off, 18057, 3) == 1) ? 1 : ((wl == 4 && mem_eq(b, off, 18060, 4) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18064, 2) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18242, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18243, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18244, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18245, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18246, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18247, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18248, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18249, 1) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18250, 2) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18252, 2) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18254, 2) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18256, 2) == 1) ? 1 : ((wl == 3 && mem_eq(b, off, 18258, 3) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18261, 2) == 1) ? 1 : ((wl == 3 && mem_eq(b, off, 18263, 3) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18266, 1) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18267, 2) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18269, 1) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18270, 2) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18272, 2) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18274, 2) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18276, 2) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18278, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18279, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18280, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18281, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18282, 1) == 1) ? 1 : ((wl == 2 && mem_eq(b, off, 18283, 2) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18285, 1) == 1) ? 1 : ((wl == 1 && mem_eq(b, off, 18286, 1) == 1) ? 1 : (0))))))))))))))))))))))))))))))))))))))));


// ===== Char classifiers =====
fn is_alpha(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95 || c == 36 || c >= 128) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13 || c == 11 || c == 12) ? 1 : 0;
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

effect(mmap)
fn ends_with(b:int, off:int, sl:int, suf_off:int, suf_len:int) -> int =
  sl < suf_len ? 0 : mem_eq(b, off + (sl - suf_len), suf_off, suf_len);

effect(mmap)
fn starts_with(b:int, off:int, sl:int, pfx_off:int, pfx_len:int) -> int =
  sl < pfx_len ? 0 : mem_eq(b, off, pfx_off, pfx_len);

effect(mmap)
fn is_ts_or_js_ext(b:int, off:int, sl:int) -> int =
  (ends_with(b, off, sl, 17817, 3) == 1 ||
   ends_with(b, off, sl, 17820, 4) == 1 ||
   ends_with(b, off, sl, 17824, 4) == 1 ||
   ends_with(b, off, sl, 17828, 4) == 1 ||
   ends_with(b, off, sl, 17832, 3) == 1 ||
   ends_with(b, off, sl, 17839, 4) == 1 ||
   ends_with(b, off, sl, 17843, 4) == 1) ? 1 : 0;

effect(mmap)
fn is_target_kind(b:int, off:int, sl:int) -> int =
  ((sl == 11 && mem_eq(b, off, 17891, 11) == 1) || (sl == 13 && mem_eq(b, off, 17902, 13) == 1) ||
   (sl == 13 && mem_eq(b, off, 17915, 13) == 1) || (sl == 10 && mem_eq(b, off, 17928, 10) == 1) ||
   (sl == 10 && mem_eq(b, off, 17938, 10) == 1) || (sl == 14 && mem_eq(b, off, 17948, 14) == 1) ||
   (sl == 16 && mem_eq(b, off, 17962, 16) == 1) || (sl == 15 && mem_eq(b, off, 17978, 15) == 1)) ? 1 : 0;

effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  let bad = rd64(b, 655400) in
  let c = buf_byte(b, rd64(b, 655392) + i) in
  bad != 0 ? b : (
    (c < 48 || c > 57) ? (wr64(b, 655400, 1) != 999999999 ? b : b) : (
      let v = rd64(b, 655408) * 10 + (c - 48) in
      wr64(b, 655408, v) != 999999999 ? b : b
    )
  );

effect(mmap)
fn parse_u64_val(b:int, off:int, ln:int) -> int =
  ln == 0 ? -1 : (
    let z = wr64(b, 655392, off) + wr64(b, 655400, 0) + wr64(b, 655408, 0) in
    let b1 = z != 999999999 ? iterate(parse_u64_step, ln, b) : b in
    rd64(b1, 655400) == 0 ? rd64(b1, 655408) : -1
  );

// ===== UTF-8 validator (exact match to gs_src_final_3_orch.c) =====
// State: 655424=off, 655432=len, 655440=pos, 655448=ok(1)/bad(0)
effect(mmap)
fn utf8_step(b:int, _k:int) -> int =
  let ok = rd64(b, 655448) in
  let pos = rd64(b, 655440) in
  let ln = rd64(b, 655432) in
  (ok == 0 || pos >= ln) ? b : (
    let base = rd64(b, 655424) in
    let b0 = buf_byte(b, base + pos) in
    b0 < 128 ? (wr64(b, 655440, pos + 1) != 999999999 ? b : b) :
    (b0 >= 194 && b0 <= 223) ? (
      pos + 1 >= ln ? (wr64(b, 655448, 0) != 999999999 ? b : b) : (
        let b1 = buf_byte(b, base + pos + 1) in
        (b1 & 192) != 128 ? (wr64(b, 655448, 0) != 999999999 ? b : b) :
          (wr64(b, 655440, pos + 2) != 999999999 ? b : b)
      )
    ) :
    (b0 >= 224 && b0 <= 239) ? (
      pos + 2 >= ln ? (wr64(b, 655448, 0) != 999999999 ? b : b) : (
        let b1 = buf_byte(b, base + pos + 1) in
        let b2 = buf_byte(b, base + pos + 2) in
        ((b1 & 192) != 128 || (b2 & 192) != 128 || (b0 == 224 && b1 < 160) || (b0 == 237 && b1 >= 160)) ?
          (wr64(b, 655448, 0) != 999999999 ? b : b) :
          (wr64(b, 655440, pos + 3) != 999999999 ? b : b)
      )
    ) :
    (b0 >= 240 && b0 <= 244) ? (
      pos + 3 >= ln ? (wr64(b, 655448, 0) != 999999999 ? b : b) : (
        let b1 = buf_byte(b, base + pos + 1) in
        let b2 = buf_byte(b, base + pos + 2) in
        let b3 = buf_byte(b, base + pos + 3) in
        ((b1 & 192) != 128 || (b2 & 192) != 128 || (b3 & 192) != 128 || (b0 == 240 && b1 < 144) || (b0 == 244 && b1 >= 144)) ?
          (wr64(b, 655448, 0) != 999999999 ? b : b) :
          (wr64(b, 655440, pos + 4) != 999999999 ? b : b)
      )
    ) :
    (wr64(b, 655448, 0) != 999999999 ? b : b)
  );

effect(mmap)
fn validate_utf8(b:int, off:int, ln:int) -> int =
  let z = wr64(b, 655424, off) + wr64(b, 655432, ln) + wr64(b, 655440, 0) + wr64(b, 655448, 1) in
  let b1 = z != 999999999 ? iterate(utf8_step, ln, b) : b in
  rd64(b1, 655448);

// ===== --verify SHA256SUMS (O_NOFOLLOW=0400000=131072) =====
// g_sum at 65536 (64KB), g_buf at 131072 (512KB)
// Read full fd into (dst, cap) returning total bytes or -1 on error
// State: 655456=fd, 655464=dst, 655472=cap, 655480=pos, 655488=err, 655496=eof
effect(mmap, read)
fn read_all_step(b:int, _k:int) -> int =
  (rd64(b, 655488) != 0 || rd64(b, 655496) != 0) ? b : (
    let pos = rd64(b, 655480) in
    let cap = rd64(b, 655472) in
    pos >= cap ? (wr64(b, 655488, 1) != 999999999 ? b : b) : (
      let r = sys_read(rd64(b, 655456), b + rd64(b, 655464) + pos, cap - pos) in
      r < 0 ? (wr64(b, 655488, 1) != 999999999 ? b : b) :
      r == 0 ? (wr64(b, 655496, 1) != 999999999 ? b : b) :
      (wr64(b, 655480, pos + r) != 999999999 ? b : b)
    )
  );

effect(mmap, read)
fn read_all(b:int, fd:int, dst:int, cap:int) -> int =
  let z = wr64(b, 655456, fd) + wr64(b, 655464, dst) + wr64(b, 655472, cap) + wr64(b, 655480, 0) + wr64(b, 655488, 0) + wr64(b, 655496, 0) in
  let b1 = z != 999999999 ? iterate(read_all_step, 1024, b) : b in
  (rd64(b1, 655488) != 0 || rd64(b1, 655496) == 0) ? (0 - 1) : rd64(b1, 655480);

// verify_line_step: scans one line from g_sum[65536..65536+total]
// State: 655504=total, 655512=pos, 655520=checked, 655528=fail, 655536=ls, 655544=le
effect(mmap)
fn find_eol_step(b:int, _k:int) -> int =
  let p = rd64(b, 655512) in
  let tot = rd64(b, 655504) in
  (p >= tot || buf_byte(b, 65536 + p) == 10) ? b : (wr64(b, 655512, p + 1) != 999999999 ? b : b);

effect(mmap, openat, read, close)
fn verify_one_entry(b:int, ls:int, le:int) -> int =
  let le2 = (le > ls && buf_byte(b, 65536 + le - 1) == 13) ? (le - 1) : le in
  le2 == ls ? 0 : (
    (le2 - ls < 67 || buf_byte(b, 65536 + ls + 64) != 32 || buf_byte(b, 65536 + ls + 65) != 32) ? (0 - 1) : (
      let fl = le2 - (ls + 66) in
      (fl == 0 || fl >= 256) ? (0 - 1) : (
        let b1 = copy_bytes(b, 65536 + ls + 66, 655600, fl) in
        let zn = buf_set_byte(b1, 655600 + fl, 0) in
        // AT_FDCWD=-100, O_RDONLY | O_NOFOLLOW (131072) = 131072
        let ffd = zn != 999999999 ? sys_openat((0 - 100), b1 + 655600, 131072, 0) : (0 - 1) in
        ffd < 0 ? (0 - 1) : (
          let ft = read_all(b1, ffd, 131072, 524288) in
          let cl = sys_close(ffd) in
          (ft < 0 || cl < 0) ? (0 - 1) : (
            let b2 = sha256_to(b1, 131072, ft, 30200) in
            let z = wr64(b2, 32, 30200) in
            let b3 = z != 999999999 ? iterate(sha_emit_hex_step, 32, b2) : b2 in
            mem_eq(b3, 1664, 65536 + ls, 64) == 1 ? (
              wr64(b3, 655520, rd64(b3, 655520) + 1) != 999999999 ? 0 : 0
            ) : (0 - 1)
          )
        )
      )
    )
  );

effect(mmap, openat, read, close)
fn verify_line_step(b:int, _k:int) -> int =
  let tot = rd64(b, 655504) in
  let pos = rd64(b, 655512) in
  (rd64(b, 655528) != 0 || pos >= tot) ? b : (
    let ls = pos in
    let b1 = iterate(find_eol_step, 512, b) in
    let le = rd64(b1, 655512) in
    let next_p = (le < tot && buf_byte(b1, 65536 + le) == 10) ? (le + 1) : le in
    let z = wr64(b1, 655512, next_p) in
    let r = z != 999999999 ? verify_one_entry(b1, ls, le) : (0 - 1) in
    r < 0 ? (wr64(b1, 655528, 1) != 999999999 ? b1 : b1) : b1
  );

effect(mmap, openat, read, close, write)
fn cmd_verify(b:int) -> int =
  let plen = copy_argv_z(b, 2, 33792, 4090) in
  plen == 0 ? err_exit(b, 16492, 10, 1) : (
    let fd = sys_openat((0 - 100), b + 33792, 131072, 0) in
    fd < 0 ? err_exit(b, 16492, 10, 1) : (
      let tot = read_all(b, fd, 65536, 65535) in
      let cl = sys_close(fd) in
      (tot <= 0 || cl < 0) ? err_exit(b, 16492, 10, 1) : (
        let z = wr64(b, 655504, tot) + wr64(b, 655512, 0) + wr64(b, 655520, 0) + wr64(b, 655528, 0) in
        let b1 = z != 999999999 ? iterate(verify_line_step, 256, b) : b in
        let n = rd64(b1, 655520) in
        (rd64(b1, 655528) != 0 || n <= 0) ? err_exit(b1, 16492, 10, 1) : (
          let s = wr64(b1, 160, 0) + out_slice(b, 16502, 10) + out_u64_rec(b1, n) + out_slice(b, 16512, 1) + out_u64_rec(b1, n) + out_slice(b, 16513, 1) in
          s != 999999999 ? (out_flush(b1) != 999999999 ? 0 : 0) : 0
        )
      )
    )
  );


effect(mmap)
fn jc_skip_line_step(b:int, _k:int) -> int =
  let i = rd64(b, 655912) in
  let ln = rd64(b, 655984) in
  (i >= ln || buf_byte(b, rd64(b, 655900) + i) == 10) ? b : (wr64(b, 655912, i + 1) != 999999999 ? b : b);

effect(mmap)
fn jc_skip_blk_step(b:int, _k:int) -> int =
  let i = rd64(b, 655912) in
  let ln = rd64(b, 655984) in
  let src = rd64(b, 655900) in
  (i + 1 >= ln || (buf_byte(b, src + i) == 42 && buf_byte(b, src + i + 1) == 47)) ? b : (wr64(b, 655912, i + 1) != 999999999 ? b : b);

effect(mmap)
fn jc_emit(b:int, ch:int) -> int =
  let t = rd64(b, 655920) in
  t < 8190 ? ((buf_set_byte(b, 46080 + t, ch) + wr64(b, 655920, t + 1)) != 999999999 ? b : b) : b;

effect(mmap)
fn jc_p1_step(b:int, _k:int) -> int =
  let i = rd64(b, 655912) in
  let ln = rd64(b, 655984) in
  (rd64(b, 655960) != 0 || i >= ln) ? b : (
    let src = rd64(b, 655900) in
    let ch = buf_byte(b, src + i) in
    let nx = (i + 1 < ln) ? buf_byte(b, src + i + 1) : 0 in
    let in_str = rd64(b, 655928) in
    let strict = rd64(b, 655952) in
    in_str != 0 ? (
      let b1 = jc_emit(b, ch) in
      let esc = rd64(b1, 655936) in
      let q = rd64(b1, 655944) in
      let z =
        esc != 0 ? wr64(b1, 655936, 0) :
        ch == 92 ? wr64(b1, 655936, 1) :
        ch == q ? wr64(b1, 655928, 0) :
        (strict != 0 && (ch == 10 || ch == 13)) ? wr64(b1, 655960, 1) : 0
      in
      (z + wr64(b1, 655912, i + 1)) != 999999999 ? b1 : b1
    ) : (
      (ch == 34 || ch == 39) ? (
        let z = wr64(b, 655928, 1) + wr64(b, 655944, ch) + wr64(b, 655912, i + 1) in
        jc_emit(z != 999999999 ? b : b, ch)
      ) :
      (ch == 47 && nx == 47) ? (
        let b1 = iterate(jc_skip_line_step, ln, b) in
        b1
      ) :
      (ch == 47 && nx == 42) ? (
        let z = wr64(b, 655912, i + 2) in
        let b1 = iterate(jc_skip_blk_step, ln, z != 999999999 ? b : b) in
        let i2 = rd64(b1, 655912) in
        let closed = (i2 + 1 < ln && buf_byte(b1, src + i2) == 42 && buf_byte(b1, src + i2 + 1) == 47) ? 1 : 0 in
        (strict != 0 && closed == 0) ? (wr64(b1, 655960, 1) != 999999999 ? b1 : b1) :
          (wr64(b1, 655912, closed == 1 ? (i2 + 2) : ln) != 999999999 ? b1 : b1)
      ) : (
        let b1 = jc_emit(b, ch) in
        wr64(b1, 655912, i + 1) != 999999999 ? b1 : b1
      )
    )
  );

// Phase 2: strip trailing commas before '}' or ']' in tmp[46080..46080+t] -> out[54272..], out_len=655968
effect(mmap)
fn jc_skip_ws_step(b:int, _k:int) -> int =
  let m = rd64(b, 655976) in
  let t = rd64(b, 655920) in
  (m >= t || is_ws(buf_byte(b, 46080 + m)) == 0) ? b : (wr64(b, 655976, m + 1) != 999999999 ? b : b);

effect(mmap)
fn jc_p2_step(b:int, i:int) -> int =
  let ch = buf_byte(b, 46080 + i) in
  let in_str = rd64(b, 655928) in
  let strict = rd64(b, 655952) in
  let t = rd64(b, 655920) in
  let emit = (
    in_str != 0 ? (
      let esc = rd64(b, 655936) in
      let q = rd64(b, 655944) in
      let z = esc != 0 ? wr64(b, 655936, 0) : (ch == 92 ? wr64(b, 655936, 1) : (ch == q ? wr64(b, 655928, 0) : 0)) in
      z != 999999999 ? 1 : 1
    ) : (
      (ch == 34 || ch == 39) ? (
        (wr64(b, 655928, 1) + wr64(b, 655944, ch)) != 999999999 ? 1 : 1
      ) :
      ch == 44 ? (
        let z = wr64(b, 655976, i + 1) in
        let b1 = z != 999999999 ? iterate(jc_skip_ws_step, t, b) : b in
        let m = rd64(b1, 655976) in
        let nx = m < t ? buf_byte(b1, 46080 + m) : 0 in
        (nx == 125 || nx == 93) ? (
          strict != 0 ? (wr64(b1, 655960, 1) != 999999999 ? 0 : 0) : 0
        ) : 1
      ) : 1
    )
  ) in
  emit == 1 ? (
    let o = rd64(b, 655968) in
    (buf_set_byte(b, 54272 + o, ch) + wr64(b, 655968, o + 1)) != 999999999 ? b : b
  ) : b;

effect(mmap, write)
fn cmd_strip_jsonc(b:int, ac:int) -> int =
  let sl = copy_argv_z(b, 2, 33792, 4090) in
  let a3l = ac == 4 ? copy_argv_z(b, 3, 37888, 64) : 0 in
  let strict = (ac == 4 && (a3l == 8 && mem_eq(b, 37888, 16979, 8) == 1)) ? 1 : 0 in
  (ac == 4 && strict == 0) ? err_exit(b, 16404, 20, 2) : (
    let z = wr64(b, 655900, 33792) + wr64(b, 655984, sl) + wr64(b, 655912, 0) + wr64(b, 655920, 0) +
            wr64(b, 655928, 0) + wr64(b, 655936, 0) + wr64(b, 655944, 0) + wr64(b, 655952, strict) + wr64(b, 655960, 0) in
    let b1 = z != 999999999 ? iterate(jc_p1_step, sl, b) : b in
    let err1 = (rd64(b1, 655960) != 0 || (strict != 0 && rd64(b1, 655928) != 0)) ? 1 : 0 in
    err1 != 0 ? (
      let s = wr64(b1, 160, 0) + out_slice(b, 16987, 19) in
      s != 999999999 ? (out_flush(b1) != 999999999 ? 1 : 1) : 1
    ) : (
      let z2 = wr64(b1, 655928, 0) + wr64(b1, 655936, 0) + wr64(b1, 655944, 0) + wr64(b1, 655968, 0) in
      let b2 = z2 != 999999999 ? iterate(jc_p2_step, rd64(b1, 655920), b1) : b1 in
      (strict != 0 && rd64(b2, 655960) != 0) ? (
        let s = wr64(b2, 160, 0) + out_slice(b, 16987, 19) in
        s != 999999999 ? (out_flush(b2) != 999999999 ? 1 : 1) : 1
      ) : (
        let ol = rd64(b2, 655968) in
        let s = wr64(b2, 160, 0) + out_slice(b2, 54272, ol) + out_slice(b, 16513, 1) in
        s != 999999999 ? (out_flush(b2) != 999999999 ? 0 : 0) : 0
      )
    )
  );


effect(mmap)
fn tp_set_prev(b:int, off:int, ln:int) -> int =
  (wr64(b, 656072, 1) + wr64(b, 656080, off) + wr64(b, 656088, ln)) != 999999999 ? b : b;

effect(mmap)
fn tp_line_cmt_step(b:int, _k:int) -> int =
  let i = rd64(b, 656016) in
  let ln = rd64(b, 656008) in
  let c = i < ln ? buf_byte(b, 33792 + i) : 10 in
  (i >= ln || c == 10 || c == 13) ? b : (wr64(b, 656016, i + 1) != 999999999 ? b : b);

effect(mmap)
fn tp_blk_cmt_step(b:int, _k:int) -> int =
  let i = rd64(b, 656016) in
  let ln = rd64(b, 656008) in
  (i + 1 >= ln) ? b : (
    (buf_byte(b, 33792 + i) == 42 && buf_byte(b, 33792 + i + 1) == 47) ?
      ((wr64(b, 656016, i + 2) + wr64(b, 656104, 1)) != 999999999 ? b : b) :
      (wr64(b, 656016, i + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn tp_regex_step(b:int, _k:int) -> int =
  let i = rd64(b, 656016) in
  let ln = rd64(b, 656008) in
  (rd64(b, 656104) != 0 || i >= ln) ? b : (
    let ch = buf_byte(b, 33792 + i) in
    ch == 92 ? (i + 1 >= ln ? (wr64(b, 656016, ln) != 999999999 ? b : b) : (wr64(b, 656016, i + 2) != 999999999 ? b : b)) :
    ch == 91 ? ((wr64(b, 656112, 1) + wr64(b, 656016, i + 1)) != 999999999 ? b : b) :
    ch == 93 ? ((wr64(b, 656112, 0) + wr64(b, 656016, i + 1)) != 999999999 ? b : b) :
    (ch == 47 && rd64(b, 656112) == 0) ? ((wr64(b, 656016, i + 1) + wr64(b, 656104, 1)) != 999999999 ? b : b) :
    (ch == 10 || ch == 13) ? (wr64(b, 656016, ln) != 999999999 ? b : b) :
    (wr64(b, 656016, i + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn tp_flags_step(b:int, _k:int) -> int =
  let i = rd64(b, 656016) in
  let ln = rd64(b, 656008) in
  (i >= ln || is_alnum(buf_byte(b, 33792 + i)) == 0) ? b : (wr64(b, 656016, i + 1) != 999999999 ? b : b);

effect(mmap)
fn tp_str_step(b:int, _k:int) -> int =
  let i = rd64(b, 656016) in
  let ln = rd64(b, 656008) in
  (rd64(b, 656104) != 0 || i >= ln) ? b : (
    let ch = buf_byte(b, 33792 + i) in
    let q = rd64(b, 656120) in
    ch == 92 ? (i + 1 >= ln ? (wr64(b, 656016, ln) != 999999999 ? b : b) : (wr64(b, 656016, i + 2) != 999999999 ? b : b)) :
    ch == q ? ((wr64(b, 656016, i + 1) + wr64(b, 656104, 1)) != 999999999 ? b : b) :
    (ch == 10 || ch == 13) ? (wr64(b, 656016, ln) != 999999999 ? b : b) :
    (wr64(b, 656016, i + 1) != 999999999 ? b : b)
  );

effect(mmap)
fn tp_num_step(b:int, _k:int) -> int =
  let i = rd64(b, 656016) in
  let ln = rd64(b, 656008) in
  let c = i < ln ? buf_byte(b, 33792 + i) : 0 in
  (i >= ln || (is_hex(c) == 0 && c != 95 && c != 46)) ? b : (wr64(b, 656016, i + 1) != 999999999 ? b : b);

effect(mmap)
fn tp_id_step(b:int, _k:int) -> int =
  let i = rd64(b, 656016) in
  let ln = rd64(b, 656008) in
  (i >= ln || is_alnum(buf_byte(b, 33792 + i)) == 0) ? b : (wr64(b, 656016, i + 1) != 999999999 ? b : b);

effect(mmap)
fn tp_step(b:int, _k:int) -> int =
  let i = rd64(b, 656016) in
  let ln = rd64(b, 656008) in
  (rd64(b, 656096) != 0 || i >= ln) ? b : (
    let c = buf_byte(b, 33792 + i) in
    let nx = i + 1 < ln ? buf_byte(b, 33792 + i + 1) : 0 in
    rd64(b, 656064) != 0 ? (
      c == 92 ? (i + 1 >= ln ? (wr64(b, 656096, 4) != 999999999 ? b : b) : (wr64(b, 656016, i + 2) != 999999999 ? b : b)) :
      (c == 36 && nx == 123) ? (
        let top = rd64(b, 656056) in
        top >= 64 ? (wr64(b, 656096, 5) != 999999999 ? b : b) : (
          let br = rd64(b, 656032) in
          let z = wr64(b, 656200 + top * 8, br) + wr64(b, 656056, top + 1) + wr64(b, 656032, br + 1) + wr64(b, 656064, 0) + wr64(b, 656016, i + 2) in
          tp_set_prev(z != 999999999 ? b : b, 33792 + i + 1, 1)
        )
      ) :
      c == 96 ? (
        let z = wr64(b, 656064, 0) + wr64(b, 656016, i + 1) in
        tp_set_prev(z != 999999999 ? b : b, 33792 + i, 1)
      ) :
      (wr64(b, 656016, i + 1) != 999999999 ? b : b)
    ) : (
      is_ws(c) == 1 ? (wr64(b, 656016, i + 1) != 999999999 ? b : b) :
      (c == 47 && nx == 47) ? (
        iterate(tp_line_cmt_step, ln, wr64(b, 656016, i + 2) != 999999999 ? b : b)
      ) :
      (c == 47 && nx == 42) ? (
        let z = wr64(b, 656016, i + 2) + wr64(b, 656104, 0) in
        let b1 = iterate(tp_blk_cmt_step, ln, z != 999999999 ? b : b) in
        rd64(b1, 656104) == 0 ? (wr64(b1, 656096, 1) != 999999999 ? b1 : b1) : b1
      ) :
      (c == 47 && (rd64(b, 656072) == 0 || is_rp(b, rd64(b, 656080), rd64(b, 656088)) == 1)) ? (
        let z = wr64(b, 656016, i + 1) + wr64(b, 656104, 0) + wr64(b, 656112, 0) in
        let b1 = iterate(tp_regex_step, ln, z != 999999999 ? b : b) in
        rd64(b1, 656104) == 0 ? (wr64(b1, 656096, 2) != 999999999 ? b1 : b1) : (
          let b2 = iterate(tp_flags_step, ln, b1) in
          tp_set_prev(b2, 33792 + i, 1)
        )
      ) :
      (c == 34 || c == 39) ? (
        let z = wr64(b, 656016, i + 1) + wr64(b, 656104, 0) + wr64(b, 656120, c) in
        let b1 = iterate(tp_str_step, ln, z != 999999999 ? b : b) in
        rd64(b1, 656104) == 0 ? (wr64(b1, 656096, 3) != 999999999 ? b1 : b1) :
          tp_set_prev(b1, 33792 + i, rd64(b1, 656016) - i)
      ) :
      c == 96 ? (
        (wr64(b, 656064, 1) + wr64(b, 656016, i + 1)) != 999999999 ? b : b
      ) :
      c == 123 ? (
        let z = wr64(b, 656032, rd64(b, 656032) + 1) + wr64(b, 656016, i + 1) in
        tp_set_prev(z != 999999999 ? b : b, 33792 + i, 1)
      ) :
      c == 125 ? (
        let br = rd64(b, 656032) - 1 in
        br < 0 ? (wr64(b, 656096, 5) != 999999999 ? b : b) : (
          let z = wr64(b, 656032, br) + wr64(b, 656016, i + 1) in
          let b1 = z != 999999999 ? b : b in
          let top = rd64(b1, 656056) in
          (top > 0 && br == rd64(b1, 656200 + (top - 1) * 8)) ?
            ((wr64(b1, 656056, top - 1) + wr64(b1, 656064, 1)) != 999999999 ? b1 : b1) :
            tp_set_prev(b1, 33792 + i, 1)
        )
      ) :
      c == 40 ? (
        let z = wr64(b, 656040, rd64(b, 656040) + 1) + wr64(b, 656016, i + 1) in
        tp_set_prev(z != 999999999 ? b : b, 33792 + i, 1)
      ) :
      c == 41 ? (
        let p = rd64(b, 656040) - 1 in
        p < 0 ? (wr64(b, 656096, 5) != 999999999 ? b : b) : (
          let z = wr64(b, 656040, p) + wr64(b, 656016, i + 1) in
          tp_set_prev(z != 999999999 ? b : b, 33792 + i, 1)
        )
      ) :
      c == 91 ? (
        let z = wr64(b, 656048, rd64(b, 656048) + 1) + wr64(b, 656016, i + 1) in
        tp_set_prev(z != 999999999 ? b : b, 33792 + i, 1)
      ) :
      c == 93 ? (
        let br = rd64(b, 656048) - 1 in
        br < 0 ? (wr64(b, 656096, 5) != 999999999 ? b : b) : (
          let z = wr64(b, 656048, br) + wr64(b, 656016, i + 1) in
          tp_set_prev(z != 999999999 ? b : b, 33792 + i, 1)
        )
      ) :
      (is_digit(c) == 1 || (c == 46 && is_digit(nx) == 1)) ? (
        let b1 = iterate(tp_num_step, ln, wr64(b, 656016, i + 1) != 999999999 ? b : b) in
        let i2 = rd64(b1, 656016) in
        let i3 = (i2 < ln && buf_byte(b1, 33792 + i2) == 110) ? (i2 + 1) : i2 in
        tp_set_prev(wr64(b1, 656016, i3) != 999999999 ? b1 : b1, 33792 + i, i3 - i)
      ) :
      is_alpha(c) == 1 ? (
        let b1 = iterate(tp_id_step, ln, wr64(b, 656016, i + 1) != 999999999 ? b : b) in
        let wl = rd64(b1, 656016) - i in
        let is_dot = (rd64(b1, 656072) == 1 && rd64(b1, 656088) == 1 && buf_byte(b1, rd64(b1, 656080)) == 46) ? 1 : 0 in
        let is_fn = ((wl == 8 && mem_eq(b, 33792 + i, 18005, 8) == 1) && is_dot == 0) ? 1 : 0 in
        let z = is_fn == 1 ? wr64(b1, 656024, rd64(b1, 656024) + 1) : 0 in
        tp_set_prev(z != 999999999 ? b1 : b1, 33792 + i, wl)
      ) : (
        let nx2 = i + 2 < ln ? buf_byte(b, 33792 + i + 2) : 0 in
        let op3 = ((c == 61 && nx == 61 && nx2 == 61) || (c == 33 && nx == 61 && nx2 == 61) || (c == 46 && nx == 46 && nx2 == 46)) ? 1 : 0 in
        let op2 = ((c == 61 && nx == 62) || (c == 61 && nx == 61) || (c == 33 && nx == 61) || (c == 60 && nx == 61) || (c == 62 && nx == 61) || (c == 38 && nx == 38) || (c == 124 && nx == 124) || (c == 63 && nx == 63) || (c == 43 && nx == 61) || (c == 45 && nx == 61) || (c == 42 && nx == 61)) ? 1 : 0 in
        let step = op3 == 1 ? 3 : (op2 == 1 ? 2 : 1) in
        tp_set_prev(wr64(b, 656016, i + step) != 999999999 ? b : b, 33792 + i, step)
      )
    )
  );

effect(mmap, write)
fn cmd_ts_parse(b:int) -> int =
  let ln = copy_argv_z(b, 2, 33792, 4090) in
  validate_utf8(b, 33792, ln) == 0 ? (
    let s = wr64(b, 160, 0) + out_slice(b, 16630, 20) in
    s != 999999999 ? (out_flush(b) != 999999999 ? 1 : 1) : 1
  ) : (
    let z = wr64(b, 656008, ln) + wr64(b, 656016, 0) + wr64(b, 656024, 0) +
            wr64(b, 656032, 0) + wr64(b, 656040, 0) + wr64(b, 656048, 0) +
            wr64(b, 656056, 0) + wr64(b, 656064, 0) + wr64(b, 656072, 0) +
            wr64(b, 656096, 0) in
    let b1 = z != 999999999 ? iterate(tp_step, ln + 2, b) : b in
    let ec = rd64(b1, 656096) in
    let ec2 = ec != 0 ? ec : (rd64(b1, 656064) != 0 ? 4 : ((rd64(b1, 656056) != 0 || rd64(b1, 656032) != 0 || rd64(b1, 656040) != 0 || rd64(b1, 656048) != 0) ? 5 : 0)) in
    ec2 == 0 ? (
      let s = wr64(b1, 160, 0) + out_slice(b, 16762, 7) + out_u64_rec(b1, rd64(b1, 656024)) + out_slice(b, 16513, 1) in
      s != 999999999 ? (out_flush(b1) != 999999999 ? 0 : 0) : 0
    ) : (
      let s0 = wr64(b1, 160, 0) in
      let msg = s0 != 999999999 ? (
        ec2 == 1 ? out_slice(b, 16650, 24) :
        ec2 == 2 ? out_slice(b, 16674, 22) :
        ec2 == 3 ? out_slice(b, 16696, 23) :
        ec2 == 4 ? out_slice(b, 16719, 25) :
        out_slice(b, 16744, 18)
      ) : 0 in
      msg != 999999999 ? (out_flush(b1) != 999999999 ? 1 : 1) : 1
    )
  );


effect(mmap)
fn ts_err_ch_step(b:int, i:int) -> int =
  let c = buf_byte(b, 33792 + i) in
  let ok = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45) ? 1 : 0 in
  ok == 0 ? (wr64(b, 655400, 1) != 999999999 ? b : b) : b;

effect(mmap, write)
fn cmd_ts_err_check(b:int) -> int =
  let ln = copy_argv_z(b, 2, 33792, 4090) in
  let bad = (ln == 0 || ln > 64) ? 1 : (
    let b1 = iterate(ts_err_ch_step, ln, wr64(b, 655400, 0) != 999999999 ? b : b) in
    rd64(b1, 655400)
  ) in
  let s = wr64(b, 160, 0) + (bad == 0 ? out_slice(b, 16515, 3) : out_slice(b, 16518, 7)) in
  s != 999999999 ? (out_flush(b) != 999999999 ? bad : bad) : bad;

effect(mmap)
fn id_check_step(b:int, i:int) -> int =
  is_alnum(buf_byte(b, 33792 + i)) == 0 ? (wr64(b, 655400, 1) != 999999999 ? b : b) : b;

effect(mmap, write)
fn cmd_ts_lower(b:int) -> int =
  let fl = copy_argv_z(b, 2, 33792, 4090) in
  let al = copy_argv_z(b, 3, 37888, 64) in
  let arity = parse_u64_val(b, 37888, al) in
  let b1 = fl > 0 ? iterate(id_check_step, fl, wr64(b, 655400, 0) != 999999999 ? b : b) : b in
  (fl == 0 || is_alpha(buf_byte(b1, 33792)) == 0 || rd64(b1, 655400) != 0 || arity < 0 || arity > 64) ? (
    let s = wr64(b1, 160, 0) + out_slice(b, 16518, 7) in
    s != 999999999 ? (out_flush(b1) != 999999999 ? 1 : 1) : 1
  ) : (
    let s = wr64(b1, 160, 0) + out_slice(b, 16769, 6) + out_slice(b1, 33792, fl) + out_slice(b, 16775, 7) + out_u64_rec(b1, arity) + out_slice(b, 16513, 1) in
    s != 999999999 ? (out_flush(b1) != 999999999 ? 0 : 0) : 0
  );

effect(mmap)
fn slash_step(b:int, i:int) -> int =
  let c = buf_byte(b, 33792 + i) in
  out_byte(b, c == 92 ? 47 : c) != 999999999 ? b : b;

effect(mmap, write)
fn cmd_prov_slash(b:int) -> int =
  let ln = copy_argv_z(b, 2, 33792, 4090) in
  let s = wr64(b, 160, 0) in
  let b1 = s != 999999999 ? iterate(slash_step, ln, b) : b in
  let s2 = out_byte(b1, 10) in
  s2 != 999999999 ? (out_flush(b1) != 999999999 ? 0 : 0) : 0;

effect(mmap)
fn jesc_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 655392) + i) in
  let z =
    (c == 34 || c == 92) ? (out_byte(b, 92) + out_byte(b, c)) :
    c == 10 ? out_slice(b, 18066, 2) :
    c == 13 ? out_slice(b, 18068, 2) :
    c == 9 ? out_slice(b, 18070, 2) :
    out_byte(b, c)
  in z != 999999999 ? b : b;

effect(mmap)
fn out_jesc(b:int, off:int, ln:int) -> int =
  let z = out_byte(b, 34) + wr64(b, 655392, off) in
  let b1 = z != 999999999 ? iterate(jesc_step, ln, b) : b in
  out_byte(b1, 34);

effect(mmap, write)
fn cmd_prov_edge(b:int) -> int =
  let l2 = copy_argv_z(b, 2, 33792, 1024) in
  let l3 = copy_argv_z(b, 3, 37888, 1024) in
  let l4 = copy_argv_z(b, 4, 41984, 1024) in
  let s = wr64(b, 160, 0) + out_byte(b, 91) + out_jesc(b, 33792, l2) + out_byte(b, 44) + out_jesc(b, 37888, l3) + out_byte(b, 44) + out_jesc(b, 41984, l4) + out_byte(b, 93) + out_slice(b, 16513, 1) in
  s != 999999999 ? (out_flush(b) != 999999999 ? 0 : 0) : 0;

effect(mmap, write)
fn cmd_prov_ext(b:int) -> int =
  let fl = copy_argv_z(b, 2, 33792, 4090) in
  let al = copy_argv_z(b, 3, 37888, 16) in
  let allow_js = (al == 1 && mem_eq(b, 37888, 18079, 1) == 1) ? 1 : 0 in
  let is_dts = (ends_with(b, 33792, fl, 17800, 5) == 1 || ends_with(b, 33792, fl, 17805, 6) == 1 || ends_with(b, 33792, fl, 17811, 6) == 1) ? 1 : 0 in
  let is_ts = (ends_with(b, 33792, fl, 17817, 3) == 1 || ends_with(b, 33792, fl, 17820, 4) == 1 || ends_with(b, 33792, fl, 17824, 4) == 1 || ends_with(b, 33792, fl, 17828, 4) == 1) ? 1 : 0 in
  let is_js = (ends_with(b, 33792, fl, 17832, 3) == 1 || ends_with(b, 33792, fl, 17835, 4) == 1 || ends_with(b, 33792, fl, 17839, 4) == 1 || ends_with(b, 33792, fl, 17843, 4) == 1) ? 1 : 0 in
  let ok = (is_dts == 0 && (is_ts == 1 || (allow_js == 1 && is_js == 1))) ? 1 : 0 in
  let s = wr64(b, 160, 0) + (ok == 1 ? out_slice(b, 16525, 2) : out_slice(b, 16527, 2)) in
  s != 999999999 ? (out_flush(b) != 999999999 ? 0 : 0) : 0;

effect(mmap, write)
fn cmd_prov_excl(b:int) -> int =
  let nl = copy_argv_z(b, 2, 33792, 1024) in
  let ex = ((nl == 12 && mem_eq(b, 33792, 17850, 12) == 1) || (nl == 4 && mem_eq(b, 33792, 17862, 4) == 1) || (nl == 4 && mem_eq(b, 33792, 17866, 4) == 1) || (nl == 5 && mem_eq(b, 33792, 17870, 5) == 1) || (nl == 3 && mem_eq(b, 33792, 17875, 3) == 1) || (nl == 5 && mem_eq(b, 33792, 17878, 5) == 1) || (nl == 8 && mem_eq(b, 33792, 17883, 8) == 1)) ? 1 : 0 in
  let s = wr64(b, 160, 0) + (ex == 1 ? out_slice(b, 16525, 2) : out_slice(b, 16527, 2)) in
  s != 999999999 ? (out_flush(b) != 999999999 ? 0 : 0) : 0;

// ===== prov-analyze-contract =====
// State: 656800=len, 656808=i, 656816=imp, 656824=exp, 656832=fn, 656840=aw, 656848=thr, 656856=fe
effect(mmap)
fn an_word_end(b:int, _k:int) -> int =
  let i = rd64(b, 656808) in
  let ln = rd64(b, 656800) in
  (i >= ln || is_alnum(buf_byte(b, 33792 + i)) == 0) ? b : (wr64(b, 656808, i + 1) != 999999999 ? b : b);

effect(mmap)
fn an_skip_ws(b:int, _k:int) -> int =
  let j = rd64(b, 656864) in
  let ln = rd64(b, 656800) in
  (j >= ln || is_ws(buf_byte(b, 33792 + j)) == 0) ? b : (wr64(b, 656864, j + 1) != 999999999 ? b : b);

effect(mmap)
fn an_step(b:int, _k:int) -> int =
  let i = rd64(b, 656808) in
  let ln = rd64(b, 656800) in
  i >= ln ? b : (
    let c = buf_byte(b, 33792 + i) in
    let prev_ok = (i == 0 || is_alnum(buf_byte(b, 33792 + i - 1)) == 0) ? 1 : 0 in
    (is_alpha(c) == 1 && prev_ok == 1) ? (
      let b1 = iterate(an_word_end, ln, b) in
      let wl = rd64(b1, 656808) - i in
      let i2 = rd64(b1, 656808) in
      let z =
        (wl == 6 && mem_eq(b, 33792 + i, 17993, 6) == 1) ? wr64(b1, 656816, rd64(b1, 656816) + 1) :
        (wl == 6 && mem_eq(b, 33792 + i, 17999, 6) == 1) ? wr64(b1, 656824, rd64(b1, 656824) + 1) :
        ((wl == 8 && mem_eq(b, 33792 + i, 18005, 8) == 1) || (wl == 5 && mem_eq(b, 33792 + i, 18013, 5) == 1)) ? wr64(b1, 656832, rd64(b1, 656832) + 1) :
        (wl == 5 && mem_eq(b, 33792 + i, 18018, 5) == 1) ? wr64(b1, 656840, rd64(b1, 656840) + 1) :
        (wl == 5 && mem_eq(b, 33792 + i, 18023, 5) == 1) ? wr64(b1, 656848, rd64(b1, 656848) + 1) :
        (wl == 5 && mem_eq(b, 33792 + i, 18028, 5) == 1) ? (
          let b2 = iterate(an_skip_ws, ln, wr64(b1, 656864, i2) != 999999999 ? b1 : b1) in
          let j = rd64(b2, 656864) in
          (j < ln && buf_byte(b2, 33792 + j) == 40) ? wr64(b2, 656856, rd64(b2, 656856) + 1) : 0
        ) : 0
      in z != 999999999 ? b1 : b1
    ) : (wr64(b, 656808, i + 1) != 999999999 ? b : b)
  );

effect(mmap, write)
fn cmd_prov_analyze(b:int) -> int =
  let ln = copy_argv_z(b, 2, 33792, 4090) in
  let z = wr64(b, 656800, ln) + wr64(b, 656808, 0) + wr64(b, 656816, 0) + wr64(b, 656824, 0) + wr64(b, 656832, 0) + wr64(b, 656840, 0) + wr64(b, 656848, 0) + wr64(b, 656856, 0) in
  let b1 = z != 999999999 ? iterate(an_step, ln + 1, b) : b in
  let s = wr64(b1, 160, 0) +
    out_slice(b, 17096, 8) + out_u64_rec(b1, rd64(b1, 656816)) +
    out_slice(b, 17104, 9) + out_u64_rec(b1, rd64(b1, 656824)) +
    out_slice(b, 17113, 7) + out_u64_rec(b1, rd64(b1, 656832)) +
    out_slice(b, 17120, 7) + out_u64_rec(b1, rd64(b1, 656840)) +
    out_slice(b, 17127, 7) + out_u64_rec(b1, rd64(b1, 656848)) +
    out_slice(b, 17134, 7) + out_u64_rec(b1, rd64(b1, 656856)) + out_slice(b, 16513, 1) in
  s != 999999999 ? (out_flush(b1) != 999999999 ? 0 : 0) : 0;

// ===== boot-* commands =====
effect(mmap, write)
fn cmd_boot_kind(b:int) -> int =
  let ln = copy_argv_z(b, 2, 33792, 1024) in
  let ok = is_target_kind(b, 33792, ln) in
  let s = wr64(b, 160, 0) + (ok == 1 ? out_slice(b, 16515, 3) : out_slice(b, 16518, 7)) in
  s != 999999999 ? (out_flush(b) != 999999999 ? (ok == 1 ? 0 : 1) : (ok == 1 ? 0 : 1)) : 1;

effect(mmap, write)
fn cmd_boot_variant(b:int) -> int =
  let ln = copy_argv_z(b, 2, 33792, 64) in
  (ln == 1 && mem_eq(b, 33792, 18077, 1) == 1) ? (
    let s = wr64(b, 160, 0) + out_slice(b, 17485, 118) in
    s != 999999999 ? (out_flush(b) != 999999999 ? 0 : 0) : 0
  ) :
  (ln == 1 && mem_eq(b, 33792, 18078, 1) == 1) ? (
    let s = wr64(b, 160, 0) + out_slice(b, 17603, 128) in
    s != 999999999 ? (out_flush(b) != 999999999 ? 0 : 0) : 0
  ) : err_exit(b, 17731, 33, 1);

effect(mmap, write)
fn cmd_boot_emit(b:int) -> int =
  let lt = copy_argv_z(b, 2, 33792, 256) in
  let ls = copy_argv_z(b, 3, 37888, 1024) in
  let lo = copy_argv_z(b, 4, 41984, 1024) in
  let ok = (
    is_target_kind(b, 33792, lt) == 1 &&
    ends_with(b, 37888, ls, 17847, 3) == 1 &&
    lo > 0 &&
    !(lo >= 2 && buf_byte(b, 41984) == 46 && buf_byte(b, 41985) == 46 && starts_with(b, 41984, lo, 17764, 36) == 0)
  ) ? 1 : 0 in
  let s = wr64(b, 160, 0) + (ok == 1 ? out_slice(b, 16515, 3) : out_slice(b, 16518, 7)) in
  s != 999999999 ? (out_flush(b) != 999999999 ? (ok == 1 ? 0 : 1) : (ok == 1 ? 0 : 1)) : 1;

// ===== prov-glob-match (iterative backtracking with ** / * / ?) =====
// pat normalized at 46080 (plen=656900), path normalized at 54272 (slen=656908)
effect(mmap)
fn glob_norm_p_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 656916) + i) in
  let z = buf_set_byte(b, 46080 + i, c == 92 ? 47 : c) in
  z != 999999999 ? b : b;

effect(mmap)
fn glob_norm_s_step(b:int, i:int) -> int =
  let c = buf_byte(b, 37888 + i) in
  let z = buf_set_byte(b, 54272 + i, c == 92 ? 47 : c) in
  z != 999999999 ? b : b;

effect(mmap)
fn glob_has_wc_step(b:int, i:int) -> int =
  let c = buf_byte(b, 46080 + i) in
  (c == 42 || c == 63) ? (wr64(b, 656924, 1) != 999999999 ? b : b) : b;

// State: pi=656932, si=656940, star_pi=656948, star_si=656956, star_ds=656964, res=656972 (0=running,1=match,2=fail)
// Backup double-star slot: ds_pi=656980, ds_si=656988 (so inner '*' doesn't clobber outer '**')
effect(mmap)
fn glob_step(b:int, _k:int) -> int =
  rd64(b, 656972) != 0 ? b : (
    let pi = rd64(b, 656932) in
    let si = rd64(b, 656940) in
    let pl = rd64(b, 656900) in
    let sl = rd64(b, 656908) in
    (pi == pl && si == sl) ? (wr64(b, 656972, 1) != 999999999 ? b : b) :
    (pi < pl && buf_byte(b, 46080 + pi) == 42) ? (
      let ds = (pi + 1 < pl && buf_byte(b, 46080 + pi + 1) == 42) ? 1 : 0 in
      let np = ds == 1 ? ((pi + 2 < pl && buf_byte(b, 46080 + pi + 2) == 47) ? (pi + 3) : (pi + 2)) : (pi + 1) in
      let zb = ds == 1 ? (wr64(b, 656980, np) + wr64(b, 656988, si)) : 0 in
      (zb + wr64(b, 656948, np) + wr64(b, 656956, si) + wr64(b, 656964, ds) + wr64(b, 656932, np)) != 999999999 ? b : b
    ) :
    (pi < pl && si < sl && (buf_byte(b, 46080 + pi) == buf_byte(b, 54272 + si) || (buf_byte(b, 46080 + pi) == 63 && buf_byte(b, 54272 + si) != 47))) ? (
      (wr64(b, 656932, pi + 1) + wr64(b, 656940, si + 1)) != 999999999 ? b : b
    ) : (
      let sp = rd64(b, 656948) in
      let ss = rd64(b, 656956) in
      let ds = rd64(b, 656964) in
      (sp < 999999 && ss < sl && (ds == 1 || buf_byte(b, 54272 + ss) != 47)) ? (
        (wr64(b, 656956, ss + 1) + wr64(b, 656940, ss + 1) + wr64(b, 656932, sp)) != 999999999 ? b : b
      ) : (
        let dp = rd64(b, 656980) in
        let dsi = rd64(b, 656988) in
        (dp < 999999 && dsi < sl) ? (
          (wr64(b, 656988, dsi + 1) + wr64(b, 656948, dp) + wr64(b, 656956, dsi + 1) + wr64(b, 656964, 1) + wr64(b, 656940, dsi + 1) + wr64(b, 656932, dp)) != 999999999 ? b : b
        ) : (wr64(b, 656972, 2) != 999999999 ? b : b)
      )
    )
  );

effect(mmap, write)
fn cmd_prov_glob(b:int) -> int =
  let rl = copy_argv_z(b, 2, 33792, 512) in
  let sl = copy_argv_z(b, 3, 37888, 512) in
  let skip2 = (rl >= 2 && buf_byte(b, 33792) == 46 && buf_byte(b, 33792 + 1) == 47) ? 2 : 0 in
  let pl0 = rl - skip2 in
  let b1 = iterate(glob_norm_p_step, pl0, wr64(b, 656916, 33792 + skip2) != 999999999 ? b : b) in
  let b2 = iterate(glob_norm_s_step, sl, b1) in
  let b3 = iterate(glob_has_wc_step, pl0, wr64(b2, 656924, 0) != 999999999 ? b2 : b2) in
  let pl1 = (rd64(b3, 656924) == 0 && is_ts_or_js_ext(b3, 46080, pl0) == 0) ? (
    let p_trim = (pl0 > 0 && buf_byte(b3, 46080 + pl0 - 1) == 47) ? (pl0 - 1) : pl0 in
    let b4 = copy_bytes(b3, 18072, 46080 + p_trim, 5) in
    b4 != 999999999 ? (p_trim + 5) : pl0
  ) : pl0 in
  let z = wr64(b3, 656900, pl1) + wr64(b3, 656908, sl) + wr64(b3, 656932, 0) + wr64(b3, 656940, 0) + wr64(b3, 656948, 9999999) + wr64(b3, 656956, 0) + wr64(b3, 656964, 0) + wr64(b3, 656972, 0) + wr64(b3, 656980, 9999999) + wr64(b3, 656988, 0) in
  let b5 = z != 999999999 ? iterate(glob_step, (pl1 + 1) * (sl + 1) + 32, b3) : b3 in
  let ok = rd64(b5, 656972) == 1 ? 1 : 0 in
  let s = wr64(b5, 160, 0) + (ok == 1 ? out_slice(b, 16525, 2) : out_slice(b, 16527, 2)) in
  s != 999999999 ? (out_flush(b5) != 999999999 ? 0 : 0) : 0;

// ===== ts-transpile =====
// State: 657000=len, 657008=i, 657016=pdepth, 657024=o
effect(mmap)
fn tr_ws_step(b:int, _k:int) -> int =
  let j = rd64(b, 657032) in
  let ln = rd64(b, 657000) in
  (j >= ln || is_ws(buf_byte(b, 33792 + j)) == 0) ? b : (wr64(b, 657032, j + 1) != 999999999 ? b : b);

effect(mmap)
fn tr_ret_step(b:int, _k:int) -> int =
  let j = rd64(b, 657032) in
  let ln = rd64(b, 657000) in
  let c = j < ln ? buf_byte(b, 33792 + j) : 0 in
  let nx = j + 1 < ln ? buf_byte(b, 33792 + j + 1) : 0 in
  (j >= ln || c == 123 || (c == 61 && nx == 62)) ? b : (wr64(b, 657032, j + 1) != 999999999 ? b : b);

effect(mmap)
fn tr_param_step(b:int, _k:int) -> int =
  let i = rd64(b, 657008) in
  let ln = rd64(b, 657000) in
  let c = i < ln ? buf_byte(b, 33792 + i) : 0 in
  (i >= ln || c == 44 || c == 41) ? b : (wr64(b, 657008, i + 1) != 999999999 ? b : b);

effect(mmap)
fn tr_emit(b:int, c:int) -> int =
  let o = rd64(b, 657024) in
  (buf_set_byte(b, 46080 + o, c) + wr64(b, 657024, o + 1)) != 999999999 ? b : b;

effect(mmap)
fn tr_step(b:int, _k:int) -> int =
  let i = rd64(b, 657008) in
  let ln = rd64(b, 657000) in
  i >= ln ? b : (
    let c = buf_byte(b, 33792 + i) in
    let pd = rd64(b, 657016) in
    c == 40 ? (wr64(b, 657016, pd + 1) != 999999999 ? (wr64(tr_emit(b, 40), 657008, i + 1) != 999999999 ? b : b) : b) :
    c == 41 ? (
      let b1 = tr_emit(wr64(b, 657016, pd > 0 ? (pd - 1) : 0) != 999999999 ? b : b, 41) in
      let b2 = iterate(tr_ws_step, ln, wr64(b1, 657032, i + 1) != 999999999 ? b1 : b1) in
      let j = rd64(b2, 657032) in
      (j < ln && buf_byte(b2, 33792 + j) == 58) ? (
        let b3 = iterate(tr_ret_step, ln, wr64(b2, 657032, j + 1) != 999999999 ? b2 : b2) in
        let j2 = rd64(b3, 657032) in
        let b4 = (rd64(b3, 657024) > 0 && j2 < ln && buf_byte(b3, 33792 + j2) == 123) ? tr_emit(b3, 32) : b3 in
        wr64(b4, 657008, j2) != 999999999 ? b4 : b4
      ) : (wr64(b2, 657008, i + 1) != 999999999 ? b2 : b2)
    ) :
    (pd > 0 && c == 58) ? iterate(tr_param_step, ln, wr64(b, 657008, i + 1) != 999999999 ? b : b) :
    (wr64(tr_emit(b, c), 657008, i + 1) != 999999999 ? b : b)
  );

effect(mmap, write)
fn cmd_ts_transpile(b:int) -> int =
  let ln = copy_argv_z(b, 2, 33792, 4090) in
  let z = wr64(b, 657000, ln) + wr64(b, 657008, 0) + wr64(b, 657016, 0) + wr64(b, 657024, 0) in
  let b1 = z != 999999999 ? iterate(tr_step, ln + 1, b) : b in
  let s = wr64(b1, 160, 0) + out_slice(b1, 46080, rd64(b1, 657024)) + out_slice(b, 16513, 1) in
  s != 999999999 ? (out_flush(b1) != 999999999 ? 0 : 0) : 0;

// ===== ts-tokenize (exact token kind stream + count incl. eof) =====
// Reuses tp_* scanners where identical! Output kinds written to out_slice(b, 46080, o)
// State: 656008=len, 656016=i, 656072=pv, 656080=po, 656088=pl, 657100=cnt, 657108=o
effect(mmap)
fn tk_emit_kind(b:int, koff:int, klen:int) -> int =
  let cnt = rd64(b, 657100) in
  let o0 = rd64(b, 657108) in
  let o1 = cnt > 0 ? (buf_set_byte(b, 46080 + o0, 44) != 999999999 ? o0 + 1 : o0) : o0 in
  let b1 = copy_bytes(b, koff, 46080 + o1, klen) in
  (wr64(b1, 657108, o1 + klen) + wr64(b1, 657100, cnt + 1)) != 999999999 ? b1 : b1;

effect(mmap)
fn tk_step(b:int, _k:int) -> int =
  let i = rd64(b, 656016) in
  let ln = rd64(b, 656008) in
  i >= ln ? b : (
    let c = buf_byte(b, 33792 + i) in
    let nx = i + 1 < ln ? buf_byte(b, 33792 + i + 1) : 0 in
    is_ws(c) == 1 ? (wr64(b, 656016, i + 1) != 999999999 ? b : b) :
    (c == 47 && nx == 47) ? iterate(tp_line_cmt_step, ln, wr64(b, 656016, i + 2) != 999999999 ? b : b) :
    (c == 47 && nx == 42) ? (
      let b1 = iterate(tp_blk_cmt_step, ln, (wr64(b, 656016, i + 2) + wr64(b, 656104, 0)) != 999999999 ? b : b) in
      rd64(b1, 656104) == 0 ? (wr64(b1, 656016, ln) != 999999999 ? b1 : b1) : b1
    ) :
    (c == 47 && (rd64(b, 656072) == 0 || is_rp(b, rd64(b, 656080), rd64(b, 656088)) == 1)) ? (
      let b1 = iterate(tp_flags_step, ln, iterate(tp_regex_step, ln, (wr64(b, 656016, i + 1) + wr64(b, 656104, 0) + wr64(b, 656112, 0)) != 999999999 ? b : b)) in
      tk_emit_kind(tp_set_prev(b1, 33792 + i, 1), 16784, 5)
    ) :
    (c == 34 || c == 39 || c == 96) ? (
      let b1 = iterate(tp_str_step, ln, (wr64(b, 656016, i + 1) + wr64(b, 656104, 0) + wr64(b, 656120, c)) != 999999999 ? b : b) in
      tk_emit_kind(tp_set_prev(b1, 33792 + i, c == 96 ? 1 : (rd64(b1, 656016) - i)), 16789, 6)
    ) :
    (is_digit(c) == 1 || (c == 46 && is_digit(nx) == 1)) ? (
      let b1 = iterate(tp_num_step, ln, wr64(b, 656016, i + 1) != 999999999 ? b : b) in
      let i2 = rd64(b1, 656016) in
      let is_bi = (i2 < ln && buf_byte(b1, 33792 + i2) == 110) ? 1 : 0 in
      let i3 = is_bi == 1 ? (i2 + 1) : i2 in
      let b2 = tp_set_prev(wr64(b1, 656016, i3) != 999999999 ? b1 : b1, 33792 + i, i3 - i) in
      is_bi == 1 ? tk_emit_kind(b2, 16803, 6) : tk_emit_kind(b2, 16809, 6)
    ) :
    is_alpha(c) == 1 ? (
      let b1 = iterate(tp_id_step, ln, wr64(b, 656016, i + 1) != 999999999 ? b : b) in
      let wl = rd64(b1, 656016) - i in
      let b2 = tp_set_prev(b1, 33792 + i, wl) in
      is_ts_kw(b2, 33792 + i, wl) == 1 ? tk_emit_kind(b2, 16815, 2) : tk_emit_kind(b2, 16817, 2)
    ) : (
      let nx2 = i + 2 < ln ? buf_byte(b, 33792 + i + 2) : 0 in
      let op3 = ((c == 61 && nx == 61 && nx2 == 61) || (c == 33 && nx == 61 && nx2 == 61) || (c == 46 && nx == 46 && nx2 == 46)) ? 1 : 0 in
      let op2 = ((c == 61 && nx == 62) || (c == 61 && nx == 61) || (c == 33 && nx == 61) || (c == 60 && nx == 61) || (c == 62 && nx == 61) || (c == 38 && nx == 38) || (c == 124 && nx == 124) || (c == 63 && nx == 63)) ? 1 : 0 in
      let step = op3 == 1 ? 3 : (op2 == 1 ? 2 : 1) in
      tk_emit_kind(tp_set_prev(wr64(b, 656016, i + step) != 999999999 ? b : b, 33792 + i, step), 16782, 2)
    )
  );

effect(mmap, write)
fn cmd_ts_tokenize(b:int) -> int =
  let ln = copy_argv_z(b, 2, 33792, 4090) in
  let z = wr64(b, 656008, ln) + wr64(b, 656016, 0) + wr64(b, 656072, 0) + wr64(b, 657100, 0) + wr64(b, 657108, 0) in
  let b1 = z != 999999999 ? iterate(tk_step, ln + 1, b) : b in
  let b2 = tk_emit_kind(b1, 16819, 3) in
  let s = wr64(b2, 160, 0) + out_u64_rec(b2, rd64(b2, 657100)) + out_slice(b, 16514, 1) + out_slice(b2, 46080, rd64(b2, 657108)) + out_slice(b, 16513, 1) in
  s != 999999999 ? (out_flush(b2) != 999999999 ? 0 : 0) : 0;

// ===== Main dispatch =====
effect(mmap, write)
fn emit_static(b:int, off:int, ln:int) -> int =
  let s = wr64(b, 160, 0) + out_slice(b, off, ln) in
  s != 999999999 ? (out_flush(b) != 999999999 ? 0 : 0) : 0;

effect(mmap, write, openat, read, close)
fn dispatch(b:int, ac:int) -> int =
  let cl = copy_argv_z(b, 1, 32768, 1020) in
  ((cl == 10 && mem_eq(b, 32768, 16424, 10) == 1) && ac == 2) ? emit_static(b, 16434, 50) :
  ((cl == 8 && mem_eq(b, 32768, 16484, 8) == 1) && ac == 3) ? cmd_verify(b) :
  ((cl == 10 && mem_eq(b, 32768, 16529, 10) == 1) && ac == 2) ? emit_static(b, 16539, 23) :
  ((cl == 14 && mem_eq(b, 32768, 16562, 14) == 1) && ac == 3) ? cmd_ts_err_check(b) :
  ((cl == 11 && mem_eq(b, 32768, 16576, 11) == 1) && ac == 3) ? cmd_ts_tokenize(b) :
  ((cl == 14 && mem_eq(b, 32768, 16587, 14) == 1) && ac == 3) ? cmd_ts_parse(b) :
  ((cl == 12 && mem_eq(b, 32768, 16601, 12) == 1) && ac == 3) ? cmd_ts_transpile(b) :
  ((cl == 17 && mem_eq(b, 32768, 16613, 17) == 1) && ac == 4) ? cmd_ts_lower(b) :
  ((cl == 15 && mem_eq(b, 32768, 16822, 15) == 1) && ac == 2) ? emit_static(b, 16837, 126) :
  ((cl == 16 && mem_eq(b, 32768, 16963, 16) == 1) && (ac == 3 || ac == 4)) ? cmd_strip_jsonc(b, ac) :
  ((cl == 10 && mem_eq(b, 32768, 17006, 10) == 1) && ac == 3) ? cmd_prov_slash(b) :
  ((cl == 13 && mem_eq(b, 32768, 17016, 13) == 1) && ac == 5) ? cmd_prov_edge(b) :
  ((cl == 11 && mem_eq(b, 32768, 17029, 11) == 1) && ac == 4) ? cmd_prov_ext(b) :
  ((cl == 15 && mem_eq(b, 32768, 17040, 15) == 1) && ac == 4) ? cmd_prov_glob(b) :
  ((cl == 20 && mem_eq(b, 32768, 17055, 20) == 1) && ac == 3) ? cmd_prov_excl(b) :
  ((cl == 21 && mem_eq(b, 32768, 17075, 21) == 1) && ac == 3) ? cmd_prov_analyze(b) :
  ((cl == 18 && mem_eq(b, 32768, 17141, 18) == 1) && ac == 2) ? emit_static(b, 17159, 110) :
  ((cl == 16 && mem_eq(b, 32768, 17269, 16) == 1) && ac == 3) ? cmd_boot_kind(b) :
  ((cl == 20 && mem_eq(b, 32768, 17285, 20) == 1) && ac == 3) ? cmd_boot_variant(b) :
  ((cl == 15 && mem_eq(b, 32768, 17305, 15) == 1) && ac == 5) ? cmd_boot_emit(b) :
  ((cl == 19 && mem_eq(b, 32768, 17320, 19) == 1) && ac == 2) ? emit_static(b, 17339, 146) :
  err_exit(b, 16404, 20, 2);

effect(mmap, write, openat, read, close)
fn main(x:int) -> int =
  let b = init_pool(sys_mmap_rw(1048576)) in
  let ac = cli_argc() in
  ac < 2 ? err_exit(b, 16384, 20, 2) : dispatch(b, ac);
