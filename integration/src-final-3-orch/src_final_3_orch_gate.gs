// Pure-GS zero-libc replacement for integration/src-final-3-orch/src_final_3_orch_gate.c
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


// ===== Process / pipe syscalls =====
effect(proc) fn fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
effect(proc) fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc) fn fx_chdir(p:int) -> int = sys_chdir(p);
effect(proc) fn fx_fork() -> int = sys_fork();
effect(proc) fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(proc) fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);

// ===== Packed 64-bit string pool =====
effect(mmap)
fn pc0(b:int) -> int =
  let z = wr64(b, 16384, 7310580710873705773) + wr64(b, 16392, 7310222127972512883) + wr64(b, 16400, 8303921326913250924) + wr64(b, 16408, 7809644627805299570) + wr64(b, 16416, 6874854174326993759) + wr64(b, 16424, 7310594678107431271) + wr64(b, 16432, 8533869532903469936) + wr64(b, 16440, 8007533678474126653) + wr64(b, 16448, 8028911461410500191) + wr64(b, 16456, 3472328296294792567) in z != 999999999 ? b : b;

effect(mmap)
fn pc1(b:int) -> int =
  let z = wr64(b, 16464, 4198840573489383984) + wr64(b, 16472, 7956002776603063072) + wr64(b, 16480, 7165912411774348385) + wr64(b, 16488, 7290876397284188008) + wr64(b, 16496, 7310236292978075244) + wr64(b, 16504, 8944276898929993324) + wr64(b, 16512, 746821774328740896) + wr64(b, 16520, 3906083507781435438) + wr64(b, 16528, 7435212088744432979) + wr64(b, 16536, 7594862702333484915) in z != 999999999 ? b : b;

effect(mmap)
fn pc2(b:int) -> int =
  let z = wr64(b, 16544, 8245914116987576686) + wr64(b, 16552, 3242704347446798435) + wr64(b, 16560, 34171075258840621) + wr64(b, 16568, 7310312382971868020) + wr64(b, 16576, 8070568606895203117) + wr64(b, 16584, 7598263559360245618) + wr64(b, 16592, 27987447651118448) + wr64(b, 16600, 8386662871394889005) + wr64(b, 16608, 4428004243542855424) + wr64(b, 16616, 5932440574031647280) in z != 999999999 ? b : b;

effect(mmap)
fn pc3(b:int) -> int =
  let z = wr64(b, 16624, 8391086076999322181) + wr64(b, 16632, 8030879248155896178) + wr64(b, 16640, 8295758552739308398) + wr64(b, 16648, 2327315652141923616) + wr64(b, 16656, 8243124699222340723) + wr64(b, 16664, 3630297619369649769) + wr64(b, 16672, 5767549186760455733) + wr64(b, 16680, 8099007542708097857) + wr64(b, 16688, 6879642508861994557) + wr64(b, 16696, 8463167726865705075) in z != 999999999 ? b : b;

effect(mmap)
fn pc4(b:int) -> int =
  let z = wr64(b, 16704, 8315171486950257517) + wr64(b, 16712, 8391086042739983933) + wr64(b, 16720, 6874854174324781157) + wr64(b, 16728, 8391162081330357619) + wr64(b, 16736, 8391086072972529674) + wr64(b, 16744, 6874854174324781157) + wr64(b, 16752, 8391162081330357619) + wr64(b, 16760, 8391086042739983882) + wr64(b, 16768, 6874854174324781157) + wr64(b, 16776, 5767555753564071286) in z != 999999999 ? b : b;

effect(mmap)
fn pc5(b:int) -> int =
  let z = wr64(b, 16784, 8099007542708097857) + wr64(b, 16792, 7311135947032260413) + wr64(b, 16800, 5278577249055304050) + wr64(b, 16808, 8087744086874988620) + wr64(b, 16816, 7310010090108711521) + wr64(b, 16824, 7957695011165139559) + wr64(b, 16832, 8391086072972529674) + wr64(b, 16840, 7310312382972915813) + wr64(b, 16848, 8315178075418681202) + wr64(b, 16856, 8314035378045544819) in z != 999999999 ? b : b;

effect(mmap)
fn pc6(b:int) -> int =
  let z = wr64(b, 16864, 2327315652143838053) + wr64(b, 16872, 4424069071077602164) + wr64(b, 16880, 8030879247483093318) + wr64(b, 16888, 4424069071077598062) + wr64(b, 16896, 8247343400178237766) + wr64(b, 16904, 7310293699583566697) + wr64(b, 16912, 8103137141564982845) + wr64(b, 16920, 6874872857267298156) + wr64(b, 16928, 2327315652140479542) + wr64(b, 16936, 8390317587563311220) in z != 999999999 ? b : b;

effect(mmap)
fn pc7(b:int) -> int =
  let z = wr64(b, 16944, 8462017453066968936) + wr64(b, 16952, 5928237201057725812) + wr64(b, 16960, 4706366361973114719) + wr64(b, 16968, 5989844881745400659) + wr64(b, 16976, 5572451606226682184) + wr64(b, 16984, 4706297058230755155) + wr64(b, 16992, 5999150255315440466) + wr64(b, 17000, 4419806143111320389) + wr64(b, 17008, 6867743662779952485) + wr64(b, 17016, 6291331095091105614) in z != 999999999 ? b : b;

effect(mmap)
fn pc8(b:int) -> int =
  let z = wr64(b, 17024, 3472328296227942461) + wr64(b, 17032, 7234316415412341258) + wr64(b, 17040, 8386668381602735711) + wr64(b, 17048, 7310597215275085673) + wr64(b, 17056, 8459484663254689906) + wr64(b, 17064, 7575175998026834798) + wr64(b, 17072, 8872136519614557806) + wr64(b, 17080, 2336931105441411616) + wr64(b, 17088, 8387235364911201073) + wr64(b, 17096, 7308900643063624309) in z != 999999999 ? b : b;

effect(mmap)
fn pc9(b:int) -> int =
  let z = wr64(b, 17104, 5692687506381285490) + wr64(b, 17112, 7003727936497262667) + wr64(b, 17120, 8751445563564585586) + wr64(b, 17128, 8247343696935084910) + wr64(b, 17136, 7955081476321472355) + wr64(b, 17144, 7164797593650740512) + wr64(b, 17152, 7070700210640070688) + wr64(b, 17160, 4206679240134524192) + wr64(b, 17168, 4283597669000375840) + wr64(b, 17176, 7092454104025948704) in z != 999999999 ? b : b;

effect(mmap)
fn pc10(b:int) -> int =
  let z = wr64(b, 17184, 4484776166495908453) + wr64(b, 17192, 16714913927946528) + wr64(b, 17200, 7955995105790358114) + wr64(b, 17208, 7378987913640702815) + wr64(b, 17216, 2336927755366788725) + wr64(b, 17224, 7309940858368370790) + wr64(b, 17232, 8897743011487839604) + wr64(b, 17240, 5426556613416395387) + wr64(b, 17248, 8242204408040810016) + wr64(b, 17256, 7160563331393479521) in z != 999999999 ? b : b;

effect(mmap)
fn pc11(b:int) -> int =
  let z = wr64(b, 17264, 8459576967558950255) + wr64(b, 17272, 7359003215913050990) + wr64(b, 17280, 2319124149670258984) + wr64(b, 17288, 2341062746853870203) + wr64(b, 17296, 8223624777553223773) + wr64(b, 17304, 4265225980835361893) + wr64(b, 17312, 8031993388200918304) + wr64(b, 17320, 8391155458540266610) + wr64(b, 17328, 7164793139875441010) + wr64(b, 17336, 2965732644101253492) in z != 999999999 ? b : b;

effect(mmap)
fn pc12(b:int) -> int =
  let z = wr64(b, 17344, 8247626271654181664) + wr64(b, 17352, 8386668381597737070) + wr64(b, 17360, 7308041911597428585) + wr64(b, 17368, 2322487955171584296) + wr64(b, 17376, 6874009676432932989) + wr64(b, 17384, 7813865635999346281) + wr64(b, 17392, 8386668381602149473) + wr64(b, 17400, 4213161870500982633) + wr64(b, 17408, 2986560976317672992) + wr64(b, 17416, 8247626271654181664) in z != 999999999 ? b : b;

effect(mmap)
fn pc13(b:int) -> int =
  let z = wr64(b, 17424, 8028901561761538158) + wr64(b, 17432, 8873252879023236467) + wr64(b, 17440, 9016271738188627320) + wr64(b, 17448, 7592898974280999424) + wr64(b, 17456, 7383763083831959406) + wr64(b, 17464, 2336927755366788725) + wr64(b, 17472, 8247343399878994022) + wr64(b, 17480, 8223708297642339945) + wr64(b, 17488, 6570506040095634533) + wr64(b, 17496, 8371742210452380539) in z != 999999999 ? b : b;

effect(mmap)
fn pc14(b:int) -> int =
  let z = wr64(b, 17504, 2322495607416320869) + wr64(b, 17512, 8245922058415702141) + wr64(b, 17520, 7161130649328575853) + wr64(b, 17528, 8028075781168391781) + wr64(b, 17536, 2340499792492634222) + wr64(b, 17544, 3539950744989099378) + wr64(b, 17552, 8245922058415702075) + wr64(b, 17560, 7310012280440382829) + wr64(b, 17568, 8028075781168391790) + wr64(b, 17576, 8223708297625477230) in z != 999999999 ? b : b;

effect(mmap)
fn pc15(b:int) -> int =
  let z = wr64(b, 17584, 4265225980835361893) + wr64(b, 17592, 8027222551530863904) + wr64(b, 17600, 7021782930869808498) + wr64(b, 17608, 2338621024664513379) + wr64(b, 17616, 2318282175641624673) + wr64(b, 17624, 8027222551530847026) + wr64(b, 17632, 7885630733906439538) + wr64(b, 17640, 7164793140093543789) + wr64(b, 17648, 2965732644101253492) + wr64(b, 17656, 7959303281998592800) in z != 999999999 ? b : b;

effect(mmap)
fn pc16(b:int) -> int =
  let z = wr64(b, 17664, 9016316840886889571) + wr64(b, 17672, 7886488383174831360) + wr64(b, 17680, 7956016061204096101) + wr64(b, 17688, 8295758552739308391) + wr64(b, 17696, 7310589544491924768) + wr64(b, 17704, 7234316338253622642) + wr64(b, 17712, 7234316415412338747) + wr64(b, 17720, 8386103211268076639) + wr64(b, 17728, 8028075781168391781) + wr64(b, 17736, 8295694801364721774) in z != 999999999 ? b : b;

effect(mmap)
fn pc17(b:int) -> int =
  let z = wr64(b, 17744, 8872136790130651764) + wr64(b, 17752, 2336931105441411616) + wr64(b, 17760, 2333533638934684000) + wr64(b, 17768, 9034356231979432740) + wr64(b, 17776, 7277954575219319584) + wr64(b, 17784, 8169358635913274227) + wr64(b, 17792, 7164793139842281333) + wr64(b, 17800, 2965732644101253492) + wr64(b, 17808, 8247626271654181664) + wr64(b, 17816, 7096303418014310510) in z != 999999999 ? b : b;

effect(mmap)
fn pc18(b:int) -> int =
  let z = wr64(b, 17824, 8030604232956590882) + wr64(b, 17832, 7598807797348065136) + wr64(b, 17840, 2338621024664514159) + wr64(b, 17848, 3344593902697783416) + wr64(b, 17856, 7957695015192261990) + wr64(b, 17864, 7164793138680899880) + wr64(b, 17872, 7018141077944101236) + wr64(b, 17880, 8214703688097802348) + wr64(b, 17888, 8532461330234697573) + wr64(b, 17896, 7957695015192261990) in z != 999999999 ? b : b;

effect(mmap)
fn pc19(b:int) -> int =
  let z = wr64(b, 17904, 8461736184985970208) + wr64(b, 17912, 4206960377187361389) + wr64(b, 17920, 2986560976317672992) + wr64(b, 17928, 8247626271654181664) + wr64(b, 17936, 2333462943710126190) + wr64(b, 17944, 7070703231087157291) + wr64(b, 17952, 7954877568616774441) + wr64(b, 17960, 7959380562222346853) + wr64(b, 17968, 7235349935035085923) + wr64(b, 17976, 6061909386186347580) in z != 999999999 ? b : b;

effect(mmap)
fn pc20(b:int) -> int =
  let z = wr64(b, 17984, 8223708298359093801) + wr64(b, 17992, 4285210704181818469) + wr64(b, 18000, 8028901561755270432) + wr64(b, 18008, 7164224752358548851) + wr64(b, 18016, 4404647018798214767) + wr64(b, 18024, 8873252777051119648) + wr64(b, 18032, 8028901561755270449) + wr64(b, 18040, 6875994376206837107) + wr64(b, 18048, 8317708034712303717) + wr64(b, 18056, 7016643666352742516) in z != 999999999 ? b : b;

effect(mmap)
fn pc21(b:int) -> int =
  let z = wr64(b, 18064, 8430792907394409314) + wr64(b, 18072, 6873730477739238254) + wr64(b, 18080, 7957688435335456114) + wr64(b, 18088, 3395781328600331379) + wr64(b, 18096, 7453010375993418337) + wr64(b, 18104, 7310590645333091692) + wr64(b, 18112, 8459560427573109343) + wr64(b, 18120, 7359003215913050990) + wr64(b, 18128, 8387235364877642024) + wr64(b, 18136, 6736678224617435765) in z != 999999999 ? b : b;

effect(mmap)
fn pc22(b:int) -> int =
  let z = wr64(b, 18144, 7382654334126799655) + wr64(b, 18152, 6873734845486751544) + wr64(b, 18160, 2338621024664511593) + wr64(b, 18168, 16661038160199632) + wr64(b, 18176, 7957698222810887285) + wr64(b, 18184, 8026386978568363877) + wr64(b, 18192, 2323048683105710958) + wr64(b, 18200, 5351773893145296930) + wr64(b, 18208, 7022922066723881797) + wr64(b, 18216, 4064063760151898476) in z != 999999999 ? b : b;

effect(mmap)
fn pc23(b:int) -> int =
  let z = wr64(b, 18224, 7311153499841393781) + wr64(b, 18232, 7957688362472533106) + wr64(b, 18240, 2459032606207931507) + wr64(b, 18248, 7382654333019664320) + wr64(b, 18256, 7453301744243793720) + wr64(b, 18264, 8391171955409384545) + wr64(b, 18272, 11595962137408731168) + wr64(b, 18280, 4064063759612322432) + wr64(b, 18288, 8386093307208561759) + wr64(b, 18296, 2338621024664511589) in z != 999999999 ? b : b;

effect(mmap)
fn pc24(b:int) -> int =
  let z = wr64(b, 18304, 2486798580459577464) + wr64(b, 18312, 6873458881254260795) + wr64(b, 18320, 8893609212587963507) + wr64(b, 18328, 2459029316067030306) + wr64(b, 18336, 3400000511170344040) + wr64(b, 18344, 3343197528519702629) + wr64(b, 18352, 6999192144815419235) + wr64(b, 18360, 8863221695421364770) + wr64(b, 18368, 2459029316067030306) + wr64(b, 18376, 3400000511170344040) in z != 999999999 ? b : b;

effect(mmap)
fn pc25(b:int) -> int =
  let z = wr64(b, 18384, 3343197528519702629) + wr64(b, 18392, 6999192144815419235) + wr64(b, 18400, 8030879646459378210) + wr64(b, 18408, 6874021805319742318) + wr64(b, 18416, 8895856545870212963) + wr64(b, 18424, 7885630462430748682) + wr64(b, 18432, 2308795337326617965) + wr64(b, 18440, 733014853838594338) + wr64(b, 18448, 2458976529275355261) + wr64(b, 18456, 7673300546219549281) in z != 999999999 ? b : b;

effect(mmap)
fn pc26(b:int) -> int =
  let z = wr64(b, 18464, 8028900397524348787) + wr64(b, 18472, 7308618095468178275) + wr64(b, 18480, 2333744397465384046) + wr64(b, 18488, 2322206358442618666) + wr64(b, 18496, 3196759904302674267) + wr64(b, 18504, 4189017402609696893) + wr64(b, 18512, 9033431541336857376) + wr64(b, 18520, 8025261031317206131) + wr64(b, 18528, 6566312176039132011) + wr64(b, 18536, 8863221905891535921) in z != 999999999 ? b : b;

effect(mmap)
fn pc27(b:int) -> int =
  let z = wr64(b, 18544, 3184426605500064034) + wr64(b, 18552, 7598263560700768800) + wr64(b, 18560, 7811882172857414755) + wr64(b, 18568, 7885080995188665961) + wr64(b, 18576, 3539893226446158689) + wr64(b, 18584, 7163382526780669228) + wr64(b, 18592, 8317986211087343476) + wr64(b, 18600, 7308618095468176485) + wr64(b, 18608, 7959303282004554862) + wr64(b, 18616, 110386891156579) in z != 999999999 ? b : b;

effect(mmap)
fn ipb0(b:int) -> int = pc15(pc14(pc13(pc12(pc11(pc10(pc9(pc8(pc7(pc6(pc5(pc4(pc3(pc2(pc1(pc0(b))))))))))))))));

effect(mmap)
fn ipb1(b:int) -> int = pc27(pc26(pc25(pc24(pc23(pc22(pc21(pc20(pc19(pc18(pc17(pc16(b))))))))))));

effect(mmap)
fn init_pool(b:int) -> int = ipb1(ipb0(b));


effect(mmap)
fn join_path_z(b:int, dir_off:int, dir_len:int, name_off:int, name_len:int, dst:int) -> int =
  let b1 = copy_bytes(b, dir_off, dst, dir_len) in
  let need_sl = (dir_len > 0 && buf_byte(b1, dir_off + dir_len - 1) != 47) ? 1 : 0 in
  let p1 = need_sl == 1 ? (buf_set_byte(b1, dst + dir_len, 47) != 999999999 ? (dir_len + 1) : (dir_len + 1)) : dir_len in
  let b2 = copy_bytes(b1, name_off, dst + p1, name_len) in
  buf_set_byte(b2, dst + p1 + name_len, 0) != 999999999 ? (p1 + name_len) : (p1 + name_len);

effect(mmap)
fn rstrip_nl(b:int, off:int, ln:int) -> int =
  let l1 = (ln > 0 && (buf_byte(b, off + ln - 1) == 10 || buf_byte(b, off + ln - 1) == 13)) ? (ln - 1) : ln in
  let l2 = (l1 > 0 && (buf_byte(b, off + l1 - 1) == 10 || buf_byte(b, off + l1 - 1) == 13)) ? (l1 - 1) : l1 in
  l2;

effect(mmap)
fn starts_with_m(b:int, a:int, al:int, p:int, pl:int) -> int =
  al < pl ? 0 : mem_eq(b, a, p, pl);

effect(mmap, read)
fn rd_all_step(b:int, _k:int) -> int =
  (rd64(b, 655080) != 0 || rd64(b, 655072) >= rd64(b, 655056)) ? b : (
    let r = sys_read(rd64(b, 655048), b + rd64(b, 655064) + rd64(b, 655072), rd64(b, 655056) - rd64(b, 655072)) in
    r < 0 ? (wr64(b, 655080, 2) != 999999999 ? b : b) :
    r == 0 ? (wr64(b, 655080, 1) != 999999999 ? b : b) :
    (wr64(b, 655072, rd64(b, 655072) + r) != 999999999 ? b : b)
  );

effect(mmap, openat, read, close)
fn read_file_nf(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let z = wr64(b, 655048, fd) + wr64(b, 655064, dst) + wr64(b, 655056, cap) + wr64(b, 655072, 0) + wr64(b, 655080, 0) in
    let b1 = z != 999999999 ? iterate(rd_all_step, 1024, b) : b in
    let rc = sys_close(fd) in
    (rc == 0 && rd64(b1, 655080) == 1) ? rd64(b1, 655072) : (0 - 1)
  );

effect(mmap, write)
fn emit_buf_fd(b:int, fd:int, off:int, ln:int) -> int =
  sys_write(fd, b + off, ln);

effect(mmap, write)
fn emit_lit_fd(b:int, fd:int, off:int, ln:int) -> int =
  sys_write(fd, b + off, ln);

effect(mmap, write)
fn emit_u64_stdout(b:int, v:int) -> int =
  let s = wr64(b, 160, 0) + out_u64_rec(b, v) in
  s != 999999999 ? out_flush(b) : 0;

// ===== SHA256SUMS verifier (O_NOFOLLOW=0400000=131072) =====
effect(mmap)
fn find_nl_step(b:int, _k:int) -> int =
  let p = rd64(b, 655008) in
  let t = rd64(b, 655000) in
  (p >= t || buf_byte(b, 65536 + p) == 10) ? b : (wr64(b, 655008, p + 1) != 999999999 ? b : b);

effect(mmap)
fn hex_dig(n:int) -> int = n < 10 ? (48 + n) : (87 + n);

effect(mmap)
fn hex32_step(b:int, i:int) -> int =
  let v = buf_byte(b, 35840 + i) in
  (buf_set_byte(b, 35920 + i * 2, hex_dig((v >> 4) & 15)) + buf_set_byte(b, 35920 + i * 2 + 1, hex_dig(v & 15))) != 999999999 ? b : b;

effect(mmap, openat, read, close)
fn verify_line_step(b:int, _k:int) -> int =
  let bad = rd64(b, 655024) in
  let pos = rd64(b, 655008) in
  let tot = rd64(b, 655000) in
  (bad != 0 || pos >= tot) ? b : (
    let b1 = iterate(find_nl_step, tot, b) in
    let le0 = rd64(b1, 655008) in
    let nxt = le0 < tot ? (le0 + 1) : le0 in
    let le = (le0 > pos && buf_byte(b1, 65536 + le0 - 1) == 13) ? (le0 - 1) : le0 in
    let z0 = wr64(b1, 655008, nxt) in
    le == pos ? (z0 != 999999999 ? b1 : b1) : (
      let ok_hdr = (le - pos >= 67 && buf_byte(b1, 65536 + pos + 64) == 32 && buf_byte(b1, 65536 + pos + 65) == 32) ? 1 : 0 in
      let fl = le - (pos + 66) in
      (ok_hdr == 0 || fl == 0 || fl >= 255) ? (wr64(b1, 655024, 1) != 999999999 ? b1 : b1) : (
        let b2 = copy_bytes(b1, 65536 + pos + 66, 34816, fl) in
        let pl = join_path_z(b2, 32768, rd64(b2, 655040), 34816, fl, 33792) in
        let fsz = pl > 0 ? read_file_nf(b2, 33792, 131072, 262144) : (0 - 1) in
        fsz < 0 ? (wr64(b2, 655024, 1) != 999999999 ? b2 : b2) : (
          let b3 = sha256_to(b2, 131072, fsz, 35840) in
          let b4 = iterate(hex32_step, 32, b3) in
          mem_eq(b4, 65536 + pos, 35920, 64) == 1 ? (
            wr64(b4, 655016, rd64(b4, 655016) + 1) != 999999999 ? b4 : b4
          ) : (wr64(b4, 655024, 1) != 999999999 ? b4 : b4)
        )
      )
    )
  );

effect(mmap, openat, read, close)
fn verify_dir(b:int) -> int =
  let sp = join_path_z(b, 32768, rd64(b, 655040), 16522, 10, 33792) in
  let sl = sp > 0 ? read_file_nf(b, 33792, 65536, 65535) : (0 - 1) in
  sl < 0 ? (0 - 1) : (
    let z = wr64(b, 655000, sl) + wr64(b, 655008, 0) + wr64(b, 655016, 0) + wr64(b, 655024, 0) in
    let b1 = z != 999999999 ? iterate(verify_line_step, 512, b) : b in
    (rd64(b1, 655024) == 0 && rd64(b1, 655016) > 0) ? rd64(b1, 655016) : (0 - 1)
  );

// ===== Child execution (empty envp, optional stdout capture) =====
effect(mmap, proc, read, close, exit_group)
fn cap_step(b:int, _k:int) -> int =
  (rd64(b, 655096) != 0 || rd64(b, 655088) >= 255) ? b : (
    let r = sys_read(rd32(b, 39168), b + 38912 + rd64(b, 655088), 255 - rd64(b, 655088)) in
    r <= 0 ? (wr64(b, 655096, 1) != 999999999 ? b : b) : (wr64(b, 655088, rd64(b, 655088) + r) != 999999999 ? b : b)
  );

effect(mmap, proc, close, exit_group)
fn run_child_exec(b:int, do_cap:int) -> int =
  let d = do_cap == 1 ? (sys_close(rd32(b, 39168)) + fx_dup2(rd32(b, 39172), 1) + sys_close(rd32(b, 39172))) : 0 in
  let ch = (d != 999999999 && rd64(b, 655040) > 0) ? fx_chdir(b + 32768) : 0 in
  ch < 0 ? sys_exit(126) : (
    let ex = fx_execve(b + 16533, b + 36864, b + 36960) in
    ex != 999999999 ? sys_exit(127) : sys_exit(127)
  );

effect(mmap, proc, read, close, exit_group)
fn run_child_parent(b:int, do_cap:int, pid:int) -> int =
  let b1 = do_cap == 1 ? (
    let _cw = sys_close(rd32(b, 39172)) in
    let bx = _cw != 999999999 ? iterate(cap_step, 16, b) : b in
    let _cr = sys_close(rd32(bx, 39168)) in
    _cr != 999999999 ? bx : bx
  ) : b in
  let w = fx_wait4(pid, b1 + 39184) in
  w != pid ? (0 - 1) : (
    let st = rd32(b1, 39184) in
    (st & 127) != 0 ? (0 - 1) : ((st >> 8) & 255)
  );

effect(mmap, proc, read, close, exit_group)
fn run_child_after_pipe(b:int, do_cap:int) -> int =
  let pid = fx_fork() in
  pid < 0 ? (
    let _c = do_cap == 1 ? (sys_close(rd32(b, 39168)) + sys_close(rd32(b, 39172))) : 0 in
    _c != 999999999 ? (0 - 1) : (0 - 1)
  ) :
  pid == 0 ? run_child_exec(b, do_cap) :
  run_child_parent(b, do_cap, pid);

effect(mmap, proc, read, close, exit_group)
fn run_child(b:int, do_cap:int) -> int =
  let zp = wr64(b, 36960, 0) + wr64(b, 39184, 0) + wr64(b, 655088, 0) + wr64(b, 655096, 0) in
  let pok = (do_cap == 0 || fx_pipe2(b + 39168, 0) == 0) ? 1 : 0 in
  (zp == 999999999 || pok == 0) ? (0 - 1) : run_child_after_pipe(b, do_cap);

effect(mmap, proc, read, write, close, exit_group)
fn emit_orch_fail(b:int, flags:int, name_off:int, packed_lens:int, cl:int) -> int =
  let fk = (flags >> 11) & 3 in
  let fp_off = fk == 0 ? 16867 : (fk == 1 ? 16880 : 16896) in
  let fp_len = fk == 0 ? 13 : (fk == 1 ? 16 : 17) in
  let _e = emit_lit_fd(b, 2, fp_off, fp_len) + emit_buf_fd(b, 2, name_off, (packed_lens >> 16) & 65535) + emit_lit_fd(b, 2, 16949, 5) + emit_buf_fd(b, 2, 38912, cl) + emit_lit_fd(b, 2, 17033, 1) in
  _e != 999999999 ? 0 : 0;

effect(mmap, proc, read, write, close, exit_group)
fn run_orch_case(b:int, flags:int, src_off:int, exp_off:int, name_off:int, packed_lens:int) -> int =
  let za = wr64(b, 36864, b + 16533) +
           wr64(b, 36872, b + ((flags & 1) == 0 ? 16568 : 16583)) +
           wr64(b, 36880, b + src_off) +
           wr64(b, 36888, ((flags >> 1) & 1) == 1 ? (b + 16600) : 0) +
           wr64(b, 36896, 0) in
  let rc = za != 999999999 ? run_child(b, 1) : (0 - 1) in
  let cl = rstrip_nl(b, 38912, rd64(b, 655088)) in
  let el = packed_lens & 65535 in
  let m = ((flags >> 2) & 1) == 1 ? ((cl == el && mem_eq(b, 38912, exp_off, el) == 1) ? 1 : 0) : starts_with_m(b, 38912, cl, exp_off, el) in
  (rc == ((flags >> 3) & 255) && m == 1) ? 1 : emit_orch_fail(b, flags, name_off, packed_lens, cl);

// Build template nesting depth string at 37888
effect(mmap)
fn build_depth_step(b:int, i:int) -> int =
  let o = 37888 + 10 + i * 3 in
  (buf_set_byte(b, o, 96) + buf_set_byte(b, o + 1, 36) + buf_set_byte(b, o + 2, 123)) != 999999999 ? b : b;

effect(mmap)
fn build_depth_close(b:int, i:int) -> int =
  let o = rd64(b, 655088) + i * 2 in
  (buf_set_byte(b, o, 125) + buf_set_byte(b, o + 1, 96)) != 999999999 ? b : b;

effect(mmap)
fn build_depth(b:int, target:int) -> int =
  let b1 = copy_bytes(b, 16641, 37888, 10) in
  let b2 = iterate(build_depth_step, target, b1) in
  let mid = 37888 + 10 + target * 3 in
  let z1 = buf_set_byte(b2, mid, 49) + wr64(b2, 655088, mid + 1) in
  let b3 = z1 != 999999999 ? iterate(build_depth_close, target, b2) : b2 in
  let endp = mid + 1 + target * 2 in
  (buf_set_byte(b3, endp, 59) + buf_set_byte(b3, endp + 1, 0)) != 999999999 ? (endp + 1 - 37888) : 0;

effect(mmap, proc, read, write, close, exit_group)
fn reg_ts_0(b:int) -> int =
  run_orch_case(b, 4, 17043, 17111, 17034, 589832) == 1 && run_orch_case(b, 4, 17136, 16609, 17119, 1114120) == 1 && run_orch_case(b, 4, 17215, 17246, 17200, 983048) == 1 && run_orch_case(b, 4, 17270, 17246, 17254, 1048584) == 1 && run_orch_case(b, 4, 17332, 17246, 17315, 1114120) == 1 && run_orch_case(b, 4, 17395, 17246, 17378, 1114120) == 1 && run_orch_case(b, 4, 17463, 17246, 17449, 917512) == 1 ? 1 : 0;

effect(mmap, proc, read, write, close, exit_group)
fn reg_ts_1(b:int) -> int =
  run_orch_case(b, 8, 17529, 16617, 17514, 983046) == 1 && run_orch_case(b, 8, 17569, 16617, 17554, 983046) == 1 && run_orch_case(b, 8, 17610, 16617, 17595, 983046) == 1 && run_orch_case(b, 8, 17644, 16617, 17627, 1114118) == 1 && run_orch_case(b, 8, 17689, 16617, 17673, 1048582) == 1 && run_orch_case(b, 4, 17729, 17246, 17714, 983048) == 1 && run_orch_case(b, 4, 17796, 17246, 17783, 851976) == 1 ? 1 : 0;

effect(mmap, proc, read, write, close, exit_group)
fn reg_ts_2(b:int) -> int =
  run_orch_case(b, 4, 17842, 17246, 17829, 851976) == 1 && run_orch_case(b, 4, 17896, 17246, 17887, 589832) == 1 && run_orch_case(b, 4, 17965, 17246, 17957, 524296) == 1 && run_orch_case(b, 8, 18015, 16617, 18003, 786438) == 1 && run_orch_case(b, 8, 18052, 16617, 18035, 1114118) == 1 && run_orch_case(b, 8, 18085, 16617, 18071, 917510) == 1 && run_orch_case(b, 4, 18118, 17246, 18100, 1179656) == 1 ? 1 : 0;

effect(mmap, proc, read, write, close, exit_group)
fn reg_ts_3(b:int) -> int =
  run_orch_case(b, 4, 18162, 16609, 18149, 851976) == 1 && run_orch_case(b, 12, 18190, 18205, 18176, 917523) == 1 && run_orch_case(b, 12, 18237, 18205, 18224, 851987) == 1 && run_orch_case(b, 12, 18267, 18205, 18253, 917523) == 1 && run_orch_case(b, 12, 18298, 18205, 18284, 917523) == 1 ? 1 : 0;


effect(mmap, proc, read, write, close, exit_group)
fn run_depth_checks(b:int) -> int =
  let l64 = build_depth(b, 64) in
  let za = wr64(b, 36864, b + 16533) + wr64(b, 36872, b + 16568) + wr64(b, 36880, b + 37888) + wr64(b, 36888, 0) in
  let rc64 = (l64 > 0 && za != 999999999) ? run_child(b, 1) : (0 - 1) in
  let cl64 = rstrip_nl(b, 38912, rd64(b, 655088)) in
  let ok64 = (rc64 == 0 && cl64 == 8 && mem_eq(b, 38912, 16609, 8) == 1) ? 1 : 0 in
  ok64 == 0 ? (emit_lit_fd(b, 2, 16913, 18) != 999999999 ? 0 : 0) : (
    let _l65 = build_depth(b, 65) in
    let rc65 = _l65 != 999999999 ? run_child(b, 1) : (0 - 1) in
    let cl65 = rstrip_nl(b, 38912, rd64(b, 655088)) in
    let ok65 = (rc65 == 1 && starts_with_m(b, 38912, cl65, 16617, 6) == 1) ? 1 : 0 in
    ok65 == 0 ? (emit_lit_fd(b, 2, 16931, 18) != 999999999 ? 0 : 0) : 1
  );

effect(mmap, proc, read, write, close, exit_group)
fn run_jc_checks(b:int) -> int = (run_orch_case(b, 2053, 18327, 18367, 18314, 852006) == 1 && run_orch_case(b, 2053, 18423, 18450, 18405, 1179661) == 1 && run_orch_case(b, 2053, 18482, 18506, 18463, 1245198) == 1) ? 1 : 0;

effect(mmap, proc, read, write, close, exit_group)
fn run_st_checks(b:int) -> int = (run_orch_case(b, 4103, 18529, 18543, 18520, 589837) == 1 && run_orch_case(b, 4111, 18577, 16623, 18556, 1376274) == 1 && run_orch_case(b, 4111, 18610, 16623, 18587, 1507346) == 1) ? 1 : 0;

effect(mmap, proc, read, write, close, exit_group)
fn run_all_regression(b:int) -> int =
  ((reg_ts_0(b) == 1 && reg_ts_1(b) == 1 && reg_ts_2(b) == 1 && reg_ts_3(b) == 1) && run_depth_checks(b) == 1 && run_jc_checks(b) == 1 && run_st_checks(b) == 1) ? 1 : 0;

effect(mmap, proc, openat, read, write, close, exit_group)
fn gate_run(b:int) -> int =
  let checked = verify_dir(b) in
  checked < 0 ? (emit_lit_fd(b, 2, 16651, 28) != 999999999 ? 1 : 1) : (
    let _p1 = emit_lit_fd(b, 1, 16679, 34) + emit_u64_stdout(b, checked) + emit_lit_fd(b, 1, 17033, 1) in
    let z1 = wr64(b, 36864, b + 16533) + wr64(b, 36872, b + 16384) + wr64(b, 36880, 0) in
    let r1 = (z1 != 999999999 && _p1 != 999999999) ? run_child(b, 0) : (0 - 1) in
    r1 != 0 ? (emit_lit_fd(b, 2, 16713, 24) != 999999999 ? 1 : 1) : (
      let _p2 = emit_lit_fd(b, 1, 16737, 24) in
      let z2 = wr64(b, 36864, b + 16533) + wr64(b, 36872, b + 16559) + wr64(b, 36880, b + 16522) + wr64(b, 36888, 0) in
      let r2 = (z2 != 999999999 && _p2 != 999999999) ? run_child(b, 0) : (0 - 1) in
      r2 != 0 ? (emit_lit_fd(b, 2, 16761, 22) != 999999999 ? 1 : 1) : (
        let _p3 = emit_lit_fd(b, 1, 16783, 22) in
        let r3 = _p3 != 999999999 ? run_all_regression(b) : 0 in
        r3 != 1 ? (emit_lit_fd(b, 2, 16805, 28) != 999999999 ? 1 : 1) : (
          let _p4 = emit_lit_fd(b, 1, 16833, 34) + emit_u64_stdout(b, 34) + emit_lit_fd(b, 1, 17033, 1) +
                    emit_lit_fd(b, 1, 16954, 35) + emit_u64_stdout(b, checked) +
                    emit_lit_fd(b, 1, 16989, 14) + emit_u64_stdout(b, 34) +
                    emit_lit_fd(b, 1, 17003, 30) in
          _p4 != 999999999 ? 0 : 0
        )
      )
    )
  );

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  let idx = rd64(b, 655120) in
  let c = cli_argv_byte(idx, i) in
  let dst = rd64(b, 655128) in
  let z = rd64(b, 655136) != 0 ? 0 : (c == 0 ? wr64(b, 655136, 1) : (buf_set_byte(b, dst + i, c) + wr64(b, 655144, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, cap:int) -> int =
  let z = wr64(b, 655120, idx) + wr64(b, 655128, dst) + wr64(b, 655136, 0) + wr64(b, 655144, 0) in
  let b1 = z != 999999999 ? iterate(copy_arg_step, cap, b) : b in
  let ln = rd64(b1, 655144) in
  let zn = buf_set_byte(b1, dst + ln, 0) in
  zn != 999999999 ? ln : ln;

effect(mmap, proc, openat, read, write, close, exit_group)
fn main_one_arg(b:int) -> int =
  let dl = copy_argv_z(b, 1, 32768, 1020) in
  (dl == 10 && mem_eq(b, 32768, 16384, 10) == 1) ? (
    emit_lit_fd(b, 1, 16395, 71) != 999999999 ? 0 : 0
  ) : (
    let _z = wr64(b, 655040, dl) in
    _z != 999999999 ? gate_run(b) : 1
  );

effect(mmap, proc, openat, read, write, close, exit_group)
fn main() -> int =
  let b = init_pool(sys_mmap_rw(1048576)) in
  let ac = cli_argc() in
  ac == 1 ? (
    let b0 = copy_bytes(b, 16520, 32768, 2) in
    let _z = wr64(b0, 655040, 1) in
    _z != 999999999 ? gate_run(b0) : 1
  ) :
  ac == 2 ? main_one_arg(b) :
  (emit_lit_fd(b, 2, 16466, 54) != 999999999 ? 2 : 2);

