// Pure-GS zero-libc replacement for integration/src-adapters-stdlib-zero-libc/gate/src_adapters_suite_gate.c
// Verifies all 10 gate ELFs via O_NOFOLLOW, SHA256SUMS manifest check, ELF64 static check, and empty-env exec.

fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

// Memory map (b = sys_mmap_rw(262144)):
//     0: read total
//     8: stop flag
//    16: tmp
//    24: passed
//    32: match_ok
//    40: line_start
//    48: path_len
//    56: base_len
//    64: rel_len
//    72: copy_len
//    80: manifest_len
//    88: last_slash
//    96..136: elf/sha/exec state
//   144: child_argv_k / tmp
//   152: wstatus
//   160..200: sha state
//   256..383: SHA H0..H7, a..h
//   400: SHA blk_off
//   512..1023: SHA W[0..63]
//  1024..1151: SHA block buffer
//  1664..1728: SHA hex (65B)
//  1792..1855: scratch
//  2048..2559: base_dir copy
//  2560..3071: rel_path copy
//  3072..3583: full path buffer
//  3584..3647: /dev/null + envp (3600) + argv (3648)
//  4096..4607: manifest path buffer
//  4608..4863: basename buffer
//  4864..4927: selftest literal / SHA hex expected
//  5000..5031: "SHA256SUMS\0"
//  8192..24575: manifest read buffer (16384B)
// 65536..131071: elf read buffer (65536B)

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

// =====================================================================
// ELF64 zero-libc header validator
// =====================================================================
effect(mmap)
fn check_ph_step(b:int, i:int) -> int =
  let e_phoff = rd64(b, 96) in
  let e_phentsize = rd64(b, 104) in
  let foff = rd64(b, 128) in
  let p_type = rd32(b, foff + e_phoff + i * e_phentsize) in
  let z = rd64(b, 120) != 0 ? 0 : (p_type == 3 ? wr64(b, 120, 0 - 15) : (p_type == 2 ? wr64(b, 120, 0 - 16) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn check_sh_step(b:int, i:int) -> int =
  let e_shoff = rd64(b, 96) in
  let e_shentsize = rd64(b, 104) in
  let foff = rd64(b, 128) in
  let sh_type = rd32(b, foff + e_shoff + i * e_shentsize + 4) in
  let z = rd64(b, 120) != 0 ? 0 : (sh_type == 6 ? wr64(b, 120, 0 - 18) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn check_elf64_sh(b:int, foff:int, len:int) -> int =
  let e_shoff = rd64(b, foff + 40) in
  let e_shentsize = rd16(b, foff + 58) in
  let e_shnum = rd16(b, foff + 60) in
  (e_shoff == 0 || e_shnum == 0) ? 0 :
  ((e_shentsize < 64 || e_shoff + e_shentsize * e_shnum > len) ? (0 - 17) :
   (let z1 = wr64(b, 96, e_shoff) + wr64(b, 104, e_shentsize) in
    let b2 = z1 != 999999999 ? iterate(check_sh_step, e_shnum, b) : b in
    rd64(b2, 120)));

effect(mmap)
fn check_elf64_ph(b:int, foff:int, len:int) -> int =
  let e_phoff = rd64(b, foff + 32) in
  let e_phentsize = rd16(b, foff + 54) in
  let e_phnum = rd16(b, foff + 56) in
  (e_phentsize < 56 || e_phoff + e_phentsize * e_phnum > len) ? (0 - 14) :
  (let z0 = wr64(b, 120, 0) + wr64(b, 128, foff) + wr64(b, 96, e_phoff) + wr64(b, 104, e_phentsize) in
   let b1 = z0 != 999999999 ? iterate(check_ph_step, e_phnum, b) : b in
   rd64(b1, 120) != 0 ? rd64(b1, 120) : check_elf64_sh(b1, foff, len));

effect(mmap)
fn check_elf64_zero_libc(b:int, foff:int, len:int) -> int =
  let bad_magic = (buf_byte(b, foff) != 127 || buf_byte(b, foff + 1) != 69 || buf_byte(b, foff + 2) != 76 || buf_byte(b, foff + 3) != 70) ? 1 : 0 in
  let bad_class = (buf_byte(b, foff + 4) != 2 || buf_byte(b, foff + 5) != 1) ? 1 : 0 in
  let bad_mach = rd16(b, foff + 18) != 62 ? 1 : 0 in
  len < 64 ? (0 - 10) :
  (bad_magic == 1 ? (0 - 11) :
   (bad_class == 1 ? (0 - 12) :
    (bad_mach == 1 ? (0 - 13) : check_elf64_ph(b, foff, len))));


fn is_selftest(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 115 && cli_argv_byte(a, 3) == 101 && cli_argv_byte(a, 4) == 108 && cli_argv_byte(a, 5) == 102 && cli_argv_byte(a, 6) == 116 && cli_argv_byte(a, 7) == 101 && cli_argv_byte(a, 8) == 115 && cli_argv_byte(a, 9) == 116 && cli_argv_byte(a, 10) == 0) ? 1 : 0;

fn is_verify_all(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 118 && cli_argv_byte(a, 3) == 101 && cli_argv_byte(a, 4) == 114 && cli_argv_byte(a, 5) == 105 && cli_argv_byte(a, 6) == 102 && cli_argv_byte(a, 7) == 121 && cli_argv_byte(a, 8) == 45 && cli_argv_byte(a, 9) == 97 && cli_argv_byte(a, 10) == 108 && cli_argv_byte(a, 11) == 108 && cli_argv_byte(a, 12) == 0) ? 1 : 0;

effect(write)
fn write_selftest_ok() -> int =
  (sys_write_byte(1, 83) + sys_write_byte(1, 82) + sys_write_byte(1, 67) + sys_write_byte(1, 95) + sys_write_byte(1, 65) + sys_write_byte(1, 68) + sys_write_byte(1, 65) + sys_write_byte(1, 80) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 82) + sys_write_byte(1, 83) + sys_write_byte(1, 95) + sys_write_byte(1, 83) + sys_write_byte(1, 85) + sys_write_byte(1, 73) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 95) + sys_write_byte(1, 71) + sys_write_byte(1, 65) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 95) + sys_write_byte(1, 83) + sys_write_byte(1, 69) + sys_write_byte(1, 76) + sys_write_byte(1, 70) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 83) + sys_write_byte(1, 84) + sys_write_byte(1, 61) + sys_write_byte(1, 80) + sys_write_byte(1, 65) + sys_write_byte(1, 83) + sys_write_byte(1, 83) + sys_write_byte(1, 32) + sys_write_byte(1, 115) + sys_write_byte(1, 104) + sys_write_byte(1, 97) + sys_write_byte(1, 50) + sys_write_byte(1, 53) + sys_write_byte(1, 54) + sys_write_byte(1, 61) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 32) + sys_write_byte(1, 103) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 115) + sys_write_byte(1, 61) + sys_write_byte(1, 49) + sys_write_byte(1, 48) + sys_write_byte(1, 10)) >= 0 ? 0 : 0;

effect(write)
fn write_pass_all() -> int =
  (sys_write_byte(1, 83) + sys_write_byte(1, 82) + sys_write_byte(1, 67) + sys_write_byte(1, 95) + sys_write_byte(1, 65) + sys_write_byte(1, 68) + sys_write_byte(1, 65) + sys_write_byte(1, 80) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 82) + sys_write_byte(1, 83) + sys_write_byte(1, 95) + sys_write_byte(1, 83) + sys_write_byte(1, 85) + sys_write_byte(1, 73) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 95) + sys_write_byte(1, 71) + sys_write_byte(1, 65) + sys_write_byte(1, 84) + sys_write_byte(1, 69) + sys_write_byte(1, 61) + sys_write_byte(1, 80) + sys_write_byte(1, 65) + sys_write_byte(1, 83) + sys_write_byte(1, 83) + sys_write_byte(1, 58) + sys_write_byte(1, 49) + sys_write_byte(1, 48) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 70) + sys_write_byte(1, 65) + sys_write_byte(1, 73) + sys_write_byte(1, 76) + sys_write_byte(1, 58) + sys_write_byte(1, 48) + sys_write_byte(1, 10)) >= 0 ? 0 : 0;

effect(write)
fn write_fail_open() -> int =
  (sys_write_byte(2, 70) + sys_write_byte(2, 65) + sys_write_byte(2, 73) + sys_write_byte(2, 76) + sys_write_byte(2, 95) + sys_write_byte(2, 79) + sys_write_byte(2, 80) + sys_write_byte(2, 69) + sys_write_byte(2, 78) + sys_write_byte(2, 61)) >= 0 ? 0 : 0;

effect(write)
fn write_fail_stat() -> int =
  (sys_write_byte(2, 70) + sys_write_byte(2, 65) + sys_write_byte(2, 73) + sys_write_byte(2, 76) + sys_write_byte(2, 95) + sys_write_byte(2, 83) + sys_write_byte(2, 84) + sys_write_byte(2, 65) + sys_write_byte(2, 84) + sys_write_byte(2, 61)) >= 0 ? 0 : 0;

effect(write)
fn write_fail_sha() -> int =
  (sys_write_byte(2, 70) + sys_write_byte(2, 65) + sys_write_byte(2, 73) + sys_write_byte(2, 76) + sys_write_byte(2, 95) + sys_write_byte(2, 83) + sys_write_byte(2, 72) + sys_write_byte(2, 65) + sys_write_byte(2, 50) + sys_write_byte(2, 53) + sys_write_byte(2, 54) + sys_write_byte(2, 61)) >= 0 ? 0 : 0;

effect(write)
fn write_fail_elf() -> int =
  (sys_write_byte(2, 70) + sys_write_byte(2, 65) + sys_write_byte(2, 73) + sys_write_byte(2, 76) + sys_write_byte(2, 95) + sys_write_byte(2, 69) + sys_write_byte(2, 76) + sys_write_byte(2, 70) + sys_write_byte(2, 54) + sys_write_byte(2, 52) + sys_write_byte(2, 61)) >= 0 ? 0 : 0;

effect(write)
fn write_fail_exec() -> int =
  (sys_write_byte(2, 70) + sys_write_byte(2, 65) + sys_write_byte(2, 73) + sys_write_byte(2, 76) + sys_write_byte(2, 95) + sys_write_byte(2, 69) + sys_write_byte(2, 88) + sys_write_byte(2, 69) + sys_write_byte(2, 67) + sys_write_byte(2, 61)) >= 0 ? 0 : 0;

effect(mmap)
fn put_sha_empty_exp(b:int) -> int =
  (buf_set_byte(b, 4864, 101) +
  buf_set_byte(b, 4865, 51) +
  buf_set_byte(b, 4866, 98) +
  buf_set_byte(b, 4867, 48) +
  buf_set_byte(b, 4868, 99) +
  buf_set_byte(b, 4869, 52) +
  buf_set_byte(b, 4870, 52) +
  buf_set_byte(b, 4871, 50) +
  buf_set_byte(b, 4872, 57) +
  buf_set_byte(b, 4873, 56) +
  buf_set_byte(b, 4874, 102) +
  buf_set_byte(b, 4875, 99) +
  buf_set_byte(b, 4876, 49) +
  buf_set_byte(b, 4877, 99) +
  buf_set_byte(b, 4878, 49) +
  buf_set_byte(b, 4879, 52) +
  buf_set_byte(b, 4880, 57) +
  buf_set_byte(b, 4881, 97) +
  buf_set_byte(b, 4882, 102) +
  buf_set_byte(b, 4883, 98) +
  buf_set_byte(b, 4884, 102) +
  buf_set_byte(b, 4885, 52) +
  buf_set_byte(b, 4886, 99) +
  buf_set_byte(b, 4887, 56) +
  buf_set_byte(b, 4888, 57) +
  buf_set_byte(b, 4889, 57) +
  buf_set_byte(b, 4890, 54) +
  buf_set_byte(b, 4891, 102) +
  buf_set_byte(b, 4892, 98) +
  buf_set_byte(b, 4893, 57) +
  buf_set_byte(b, 4894, 50) +
  buf_set_byte(b, 4895, 52) +
  buf_set_byte(b, 4896, 50) +
  buf_set_byte(b, 4897, 55) +
  buf_set_byte(b, 4898, 97) +
  buf_set_byte(b, 4899, 101) +
  buf_set_byte(b, 4900, 52) +
  buf_set_byte(b, 4901, 49) +
  buf_set_byte(b, 4902, 101) +
  buf_set_byte(b, 4903, 52) +
  buf_set_byte(b, 4904, 54) +
  buf_set_byte(b, 4905, 52) +
  buf_set_byte(b, 4906, 57) +
  buf_set_byte(b, 4907, 98) +
  buf_set_byte(b, 4908, 57) +
  buf_set_byte(b, 4909, 51) +
  buf_set_byte(b, 4910, 52) +
  buf_set_byte(b, 4911, 99) +
  buf_set_byte(b, 4912, 97) +
  buf_set_byte(b, 4913, 52) +
  buf_set_byte(b, 4914, 57) +
  buf_set_byte(b, 4915, 53) +
  buf_set_byte(b, 4916, 57) +
  buf_set_byte(b, 4917, 57) +
  buf_set_byte(b, 4918, 49) +
  buf_set_byte(b, 4919, 98) +
  buf_set_byte(b, 4920, 55) +
  buf_set_byte(b, 4921, 56) +
  buf_set_byte(b, 4922, 53) +
  buf_set_byte(b, 4923, 50) +
  buf_set_byte(b, 4924, 98) +
  buf_set_byte(b, 4925, 56) +
  buf_set_byte(b, 4926, 53) +
  buf_set_byte(b, 4927, 53) +
  buf_set_byte(b, 4928, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_sha_abc_exp(b:int) -> int =
  (buf_set_byte(b, 4864, 98) +
  buf_set_byte(b, 4865, 97) +
  buf_set_byte(b, 4866, 55) +
  buf_set_byte(b, 4867, 56) +
  buf_set_byte(b, 4868, 49) +
  buf_set_byte(b, 4869, 54) +
  buf_set_byte(b, 4870, 98) +
  buf_set_byte(b, 4871, 102) +
  buf_set_byte(b, 4872, 56) +
  buf_set_byte(b, 4873, 102) +
  buf_set_byte(b, 4874, 48) +
  buf_set_byte(b, 4875, 49) +
  buf_set_byte(b, 4876, 99) +
  buf_set_byte(b, 4877, 102) +
  buf_set_byte(b, 4878, 101) +
  buf_set_byte(b, 4879, 97) +
  buf_set_byte(b, 4880, 52) +
  buf_set_byte(b, 4881, 49) +
  buf_set_byte(b, 4882, 52) +
  buf_set_byte(b, 4883, 49) +
  buf_set_byte(b, 4884, 52) +
  buf_set_byte(b, 4885, 48) +
  buf_set_byte(b, 4886, 100) +
  buf_set_byte(b, 4887, 101) +
  buf_set_byte(b, 4888, 53) +
  buf_set_byte(b, 4889, 100) +
  buf_set_byte(b, 4890, 97) +
  buf_set_byte(b, 4891, 101) +
  buf_set_byte(b, 4892, 50) +
  buf_set_byte(b, 4893, 50) +
  buf_set_byte(b, 4894, 50) +
  buf_set_byte(b, 4895, 51) +
  buf_set_byte(b, 4896, 98) +
  buf_set_byte(b, 4897, 48) +
  buf_set_byte(b, 4898, 48) +
  buf_set_byte(b, 4899, 51) +
  buf_set_byte(b, 4900, 54) +
  buf_set_byte(b, 4901, 49) +
  buf_set_byte(b, 4902, 97) +
  buf_set_byte(b, 4903, 51) +
  buf_set_byte(b, 4904, 57) +
  buf_set_byte(b, 4905, 54) +
  buf_set_byte(b, 4906, 49) +
  buf_set_byte(b, 4907, 55) +
  buf_set_byte(b, 4908, 55) +
  buf_set_byte(b, 4909, 97) +
  buf_set_byte(b, 4910, 57) +
  buf_set_byte(b, 4911, 99) +
  buf_set_byte(b, 4912, 98) +
  buf_set_byte(b, 4913, 52) +
  buf_set_byte(b, 4914, 49) +
  buf_set_byte(b, 4915, 48) +
  buf_set_byte(b, 4916, 102) +
  buf_set_byte(b, 4917, 102) +
  buf_set_byte(b, 4918, 54) +
  buf_set_byte(b, 4919, 49) +
  buf_set_byte(b, 4920, 102) +
  buf_set_byte(b, 4921, 50) +
  buf_set_byte(b, 4922, 48) +
  buf_set_byte(b, 4923, 48) +
  buf_set_byte(b, 4924, 49) +
  buf_set_byte(b, 4925, 53) +
  buf_set_byte(b, 4926, 97) +
  buf_set_byte(b, 4927, 100) +
  buf_set_byte(b, 4928, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_sha256sums_name(b:int) -> int =
  (buf_set_byte(b, 5000, 83) +
  buf_set_byte(b, 5001, 72) +
  buf_set_byte(b, 5002, 65) +
  buf_set_byte(b, 5003, 50) +
  buf_set_byte(b, 5004, 53) +
  buf_set_byte(b, 5005, 54) +
  buf_set_byte(b, 5006, 83) +
  buf_set_byte(b, 5007, 85) +
  buf_set_byte(b, 5008, 77) +
  buf_set_byte(b, 5009, 83) +
  buf_set_byte(b, 5010, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_devnull(b:int) -> int =
  (buf_set_byte(b, 3584, 47) +
  buf_set_byte(b, 3585, 100) +
  buf_set_byte(b, 3586, 101) +
  buf_set_byte(b, 3587, 118) +
  buf_set_byte(b, 3588, 47) +
  buf_set_byte(b, 3589, 110) +
  buf_set_byte(b, 3590, 117) +
  buf_set_byte(b, 3591, 108) +
  buf_set_byte(b, 3592, 108) +
  buf_set_byte(b, 3593, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_arg_selftest(b:int) -> int =
  (buf_set_byte(b, 3616, 45) +
  buf_set_byte(b, 3617, 45) +
  buf_set_byte(b, 3618, 115) +
  buf_set_byte(b, 3619, 101) +
  buf_set_byte(b, 3620, 108) +
  buf_set_byte(b, 3621, 102) +
  buf_set_byte(b, 3622, 116) +
  buf_set_byte(b, 3623, 101) +
  buf_set_byte(b, 3624, 115) +
  buf_set_byte(b, 3625, 116) +
  buf_set_byte(b, 3626, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_gate_0(b:int) -> int =
  (buf_set_byte(b, 2560, 115) +
  buf_set_byte(b, 2561, 116) +
  buf_set_byte(b, 2562, 100) +
  buf_set_byte(b, 2563, 108) +
  buf_set_byte(b, 2564, 105) +
  buf_set_byte(b, 2565, 98) +
  buf_set_byte(b, 2566, 95) +
  buf_set_byte(b, 2567, 116) +
  buf_set_byte(b, 2568, 97) +
  buf_set_byte(b, 2569, 114) +
  buf_set_byte(b, 2570, 103) +
  buf_set_byte(b, 2571, 101) +
  buf_set_byte(b, 2572, 116) +
  buf_set_byte(b, 2573, 115) +
  buf_set_byte(b, 2574, 95) +
  buf_set_byte(b, 2575, 103) +
  buf_set_byte(b, 2576, 97) +
  buf_set_byte(b, 2577, 116) +
  buf_set_byte(b, 2578, 101) +
  buf_set_byte(b, 2579, 46) +
  buf_set_byte(b, 2580, 101) +
  buf_set_byte(b, 2581, 108) +
  buf_set_byte(b, 2582, 102) +
  buf_set_byte(b, 2583, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_gate_1(b:int) -> int =
  (buf_set_byte(b, 2560, 97) +
  buf_set_byte(b, 2561, 100) +
  buf_set_byte(b, 2562, 97) +
  buf_set_byte(b, 2563, 112) +
  buf_set_byte(b, 2564, 116) +
  buf_set_byte(b, 2565, 101) +
  buf_set_byte(b, 2566, 114) +
  buf_set_byte(b, 2567, 115) +
  buf_set_byte(b, 2568, 95) +
  buf_set_byte(b, 2569, 112) +
  buf_set_byte(b, 2570, 117) +
  buf_set_byte(b, 2571, 114) +
  buf_set_byte(b, 2572, 101) +
  buf_set_byte(b, 2573, 95) +
  buf_set_byte(b, 2574, 108) +
  buf_set_byte(b, 2575, 111) +
  buf_set_byte(b, 2576, 103) +
  buf_set_byte(b, 2577, 105) +
  buf_set_byte(b, 2578, 99) +
  buf_set_byte(b, 2579, 95) +
  buf_set_byte(b, 2580, 103) +
  buf_set_byte(b, 2581, 97) +
  buf_set_byte(b, 2582, 116) +
  buf_set_byte(b, 2583, 101) +
  buf_set_byte(b, 2584, 46) +
  buf_set_byte(b, 2585, 101) +
  buf_set_byte(b, 2586, 108) +
  buf_set_byte(b, 2587, 102) +
  buf_set_byte(b, 2588, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_gate_2(b:int) -> int =
  (buf_set_byte(b, 2560, 112) +
  buf_set_byte(b, 2561, 104) +
  buf_set_byte(b, 2562, 97) +
  buf_set_byte(b, 2563, 115) +
  buf_set_byte(b, 2564, 101) +
  buf_set_byte(b, 2565, 50) +
  buf_set_byte(b, 2566, 47) +
  buf_set_byte(b, 2567, 104) +
  buf_set_byte(b, 2568, 116) +
  buf_set_byte(b, 2569, 116) +
  buf_set_byte(b, 2570, 112) +
  buf_set_byte(b, 2571, 95) +
  buf_set_byte(b, 2572, 109) +
  buf_set_byte(b, 2573, 101) +
  buf_set_byte(b, 2574, 116) +
  buf_set_byte(b, 2575, 104) +
  buf_set_byte(b, 2576, 111) +
  buf_set_byte(b, 2577, 100) +
  buf_set_byte(b, 2578, 95) +
  buf_set_byte(b, 2579, 115) +
  buf_set_byte(b, 2580, 104) +
  buf_set_byte(b, 2581, 97) +
  buf_set_byte(b, 2582, 112) +
  buf_set_byte(b, 2583, 101) +
  buf_set_byte(b, 2584, 95) +
  buf_set_byte(b, 2585, 103) +
  buf_set_byte(b, 2586, 97) +
  buf_set_byte(b, 2587, 116) +
  buf_set_byte(b, 2588, 101) +
  buf_set_byte(b, 2589, 46) +
  buf_set_byte(b, 2590, 101) +
  buf_set_byte(b, 2591, 108) +
  buf_set_byte(b, 2592, 102) +
  buf_set_byte(b, 2593, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_gate_3(b:int) -> int =
  (buf_set_byte(b, 2560, 112) +
  buf_set_byte(b, 2561, 104) +
  buf_set_byte(b, 2562, 97) +
  buf_set_byte(b, 2563, 115) +
  buf_set_byte(b, 2564, 101) +
  buf_set_byte(b, 2565, 50) +
  buf_set_byte(b, 2566, 47) +
  buf_set_byte(b, 2567, 112) +
  buf_set_byte(b, 2568, 121) +
  buf_set_byte(b, 2569, 95) +
  buf_set_byte(b, 2570, 112) +
  buf_set_byte(b, 2571, 97) +
  buf_set_byte(b, 2572, 116) +
  buf_set_byte(b, 2573, 104) +
  buf_set_byte(b, 2574, 95) +
  buf_set_byte(b, 2575, 103) +
  buf_set_byte(b, 2576, 117) +
  buf_set_byte(b, 2577, 97) +
  buf_set_byte(b, 2578, 114) +
  buf_set_byte(b, 2579, 100) +
  buf_set_byte(b, 2580, 95) +
  buf_set_byte(b, 2581, 103) +
  buf_set_byte(b, 2582, 97) +
  buf_set_byte(b, 2583, 116) +
  buf_set_byte(b, 2584, 101) +
  buf_set_byte(b, 2585, 46) +
  buf_set_byte(b, 2586, 101) +
  buf_set_byte(b, 2587, 108) +
  buf_set_byte(b, 2588, 102) +
  buf_set_byte(b, 2589, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_gate_4(b:int) -> int =
  (buf_set_byte(b, 2560, 112) +
  buf_set_byte(b, 2561, 104) +
  buf_set_byte(b, 2562, 97) +
  buf_set_byte(b, 2563, 115) +
  buf_set_byte(b, 2564, 101) +
  buf_set_byte(b, 2565, 51) +
  buf_set_byte(b, 2566, 47) +
  buf_set_byte(b, 2567, 116) +
  buf_set_byte(b, 2568, 115) +
  buf_set_byte(b, 2569, 95) +
  buf_set_byte(b, 2570, 116) +
  buf_set_byte(b, 2571, 121) +
  buf_set_byte(b, 2572, 112) +
  buf_set_byte(b, 2573, 101) +
  buf_set_byte(b, 2574, 95) +
  buf_set_byte(b, 2575, 115) +
  buf_set_byte(b, 2576, 99) +
  buf_set_byte(b, 2577, 97) +
  buf_set_byte(b, 2578, 110) +
  buf_set_byte(b, 2579, 110) +
  buf_set_byte(b, 2580, 101) +
  buf_set_byte(b, 2581, 114) +
  buf_set_byte(b, 2582, 95) +
  buf_set_byte(b, 2583, 103) +
  buf_set_byte(b, 2584, 97) +
  buf_set_byte(b, 2585, 116) +
  buf_set_byte(b, 2586, 101) +
  buf_set_byte(b, 2587, 46) +
  buf_set_byte(b, 2588, 101) +
  buf_set_byte(b, 2589, 108) +
  buf_set_byte(b, 2590, 102) +
  buf_set_byte(b, 2591, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_gate_5(b:int) -> int =
  (buf_set_byte(b, 2560, 112) +
  buf_set_byte(b, 2561, 104) +
  buf_set_byte(b, 2562, 97) +
  buf_set_byte(b, 2563, 115) +
  buf_set_byte(b, 2564, 101) +
  buf_set_byte(b, 2565, 51) +
  buf_set_byte(b, 2566, 47) +
  buf_set_byte(b, 2567, 99) +
  buf_set_byte(b, 2568, 97) +
  buf_set_byte(b, 2569, 99) +
  buf_set_byte(b, 2570, 104) +
  buf_set_byte(b, 2571, 101) +
  buf_set_byte(b, 2572, 95) +
  buf_set_byte(b, 2573, 114) +
  buf_set_byte(b, 2574, 101) +
  buf_set_byte(b, 2575, 115) +
  buf_set_byte(b, 2576, 105) +
  buf_set_byte(b, 2577, 100) +
  buf_set_byte(b, 2578, 101) +
  buf_set_byte(b, 2579, 110) +
  buf_set_byte(b, 2580, 99) +
  buf_set_byte(b, 2581, 121) +
  buf_set_byte(b, 2582, 95) +
  buf_set_byte(b, 2583, 117) +
  buf_set_byte(b, 2584, 116) +
  buf_set_byte(b, 2585, 102) +
  buf_set_byte(b, 2586, 49) +
  buf_set_byte(b, 2587, 54) +
  buf_set_byte(b, 2588, 95) +
  buf_set_byte(b, 2589, 103) +
  buf_set_byte(b, 2590, 97) +
  buf_set_byte(b, 2591, 116) +
  buf_set_byte(b, 2592, 101) +
  buf_set_byte(b, 2593, 46) +
  buf_set_byte(b, 2594, 101) +
  buf_set_byte(b, 2595, 108) +
  buf_set_byte(b, 2596, 102) +
  buf_set_byte(b, 2597, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_gate_6(b:int) -> int =
  (buf_set_byte(b, 2560, 112) +
  buf_set_byte(b, 2561, 104) +
  buf_set_byte(b, 2562, 97) +
  buf_set_byte(b, 2563, 115) +
  buf_set_byte(b, 2564, 101) +
  buf_set_byte(b, 2565, 52) +
  buf_set_byte(b, 2566, 47) +
  buf_set_byte(b, 2567, 109) +
  buf_set_byte(b, 2568, 105) +
  buf_set_byte(b, 2569, 103) +
  buf_set_byte(b, 2570, 114) +
  buf_set_byte(b, 2571, 97) +
  buf_set_byte(b, 2572, 116) +
  buf_set_byte(b, 2573, 105) +
  buf_set_byte(b, 2574, 111) +
  buf_set_byte(b, 2575, 110) +
  buf_set_byte(b, 2576, 95) +
  buf_set_byte(b, 2577, 112) +
  buf_set_byte(b, 2578, 114) +
  buf_set_byte(b, 2579, 111) +
  buf_set_byte(b, 2580, 111) +
  buf_set_byte(b, 2581, 102) +
  buf_set_byte(b, 2582, 95) +
  buf_set_byte(b, 2583, 111) +
  buf_set_byte(b, 2584, 112) +
  buf_set_byte(b, 2585, 95) +
  buf_set_byte(b, 2586, 103) +
  buf_set_byte(b, 2587, 97) +
  buf_set_byte(b, 2588, 116) +
  buf_set_byte(b, 2589, 101) +
  buf_set_byte(b, 2590, 46) +
  buf_set_byte(b, 2591, 101) +
  buf_set_byte(b, 2592, 108) +
  buf_set_byte(b, 2593, 102) +
  buf_set_byte(b, 2594, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_gate_7(b:int) -> int =
  (buf_set_byte(b, 2560, 112) +
  buf_set_byte(b, 2561, 104) +
  buf_set_byte(b, 2562, 97) +
  buf_set_byte(b, 2563, 115) +
  buf_set_byte(b, 2564, 101) +
  buf_set_byte(b, 2565, 52) +
  buf_set_byte(b, 2566, 47) +
  buf_set_byte(b, 2567, 102) +
  buf_set_byte(b, 2568, 108) +
  buf_set_byte(b, 2569, 111) +
  buf_set_byte(b, 2570, 119) +
  buf_set_byte(b, 2571, 95) +
  buf_set_byte(b, 2572, 108) +
  buf_set_byte(b, 2573, 97) +
  buf_set_byte(b, 2574, 121) +
  buf_set_byte(b, 2575, 111) +
  buf_set_byte(b, 2576, 117) +
  buf_set_byte(b, 2577, 116) +
  buf_set_byte(b, 2578, 95) +
  buf_set_byte(b, 2579, 103) +
  buf_set_byte(b, 2580, 97) +
  buf_set_byte(b, 2581, 116) +
  buf_set_byte(b, 2582, 101) +
  buf_set_byte(b, 2583, 46) +
  buf_set_byte(b, 2584, 101) +
  buf_set_byte(b, 2585, 108) +
  buf_set_byte(b, 2586, 102) +
  buf_set_byte(b, 2587, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_gate_8(b:int) -> int =
  (buf_set_byte(b, 2560, 112) +
  buf_set_byte(b, 2561, 104) +
  buf_set_byte(b, 2562, 97) +
  buf_set_byte(b, 2563, 115) +
  buf_set_byte(b, 2564, 101) +
  buf_set_byte(b, 2565, 53) +
  buf_set_byte(b, 2566, 47) +
  buf_set_byte(b, 2567, 100) +
  buf_set_byte(b, 2568, 105) +
  buf_set_byte(b, 2569, 97) +
  buf_set_byte(b, 2570, 103) +
  buf_set_byte(b, 2571, 95) +
  buf_set_byte(b, 2572, 114) +
  buf_set_byte(b, 2573, 101) +
  buf_set_byte(b, 2574, 117) +
  buf_set_byte(b, 2575, 115) +
  buf_set_byte(b, 2576, 101) +
  buf_set_byte(b, 2577, 95) +
  buf_set_byte(b, 2578, 103) +
  buf_set_byte(b, 2579, 97) +
  buf_set_byte(b, 2580, 116) +
  buf_set_byte(b, 2581, 101) +
  buf_set_byte(b, 2582, 46) +
  buf_set_byte(b, 2583, 101) +
  buf_set_byte(b, 2584, 108) +
  buf_set_byte(b, 2585, 102) +
  buf_set_byte(b, 2586, 0)) != 999999999 ? b : b;

effect(mmap)
fn put_gate_9(b:int) -> int =
  (buf_set_byte(b, 2560, 112) +
  buf_set_byte(b, 2561, 104) +
  buf_set_byte(b, 2562, 97) +
  buf_set_byte(b, 2563, 115) +
  buf_set_byte(b, 2564, 101) +
  buf_set_byte(b, 2565, 53) +
  buf_set_byte(b, 2566, 47) +
  buf_set_byte(b, 2567, 112) +
  buf_set_byte(b, 2568, 121) +
  buf_set_byte(b, 2569, 95) +
  buf_set_byte(b, 2570, 109) +
  buf_set_byte(b, 2571, 105) +
  buf_set_byte(b, 2572, 103) +
  buf_set_byte(b, 2573, 114) +
  buf_set_byte(b, 2574, 97) +
  buf_set_byte(b, 2575, 116) +
  buf_set_byte(b, 2576, 105) +
  buf_set_byte(b, 2577, 111) +
  buf_set_byte(b, 2578, 110) +
  buf_set_byte(b, 2579, 95) +
  buf_set_byte(b, 2580, 116) +
  buf_set_byte(b, 2581, 121) +
  buf_set_byte(b, 2582, 112) +
  buf_set_byte(b, 2583, 101) +
  buf_set_byte(b, 2584, 95) +
  buf_set_byte(b, 2585, 103) +
  buf_set_byte(b, 2586, 97) +
  buf_set_byte(b, 2587, 116) +
  buf_set_byte(b, 2588, 101) +
  buf_set_byte(b, 2589, 46) +
  buf_set_byte(b, 2590, 101) +
  buf_set_byte(b, 2591, 108) +
  buf_set_byte(b, 2592, 102) +
  buf_set_byte(b, 2593, 0)) != 999999999 ? b : b;


effect(mmap)
fn put_gate_by_idx(b:int, idx:int) -> int =
  idx == 0 ? put_gate_0(b) :
  idx == 1 ? put_gate_1(b) :
  idx == 2 ? put_gate_2(b) :
  idx == 3 ? put_gate_3(b) :
  idx == 4 ? put_gate_4(b) :
  idx == 5 ? put_gate_5(b) :
  idx == 6 ? put_gate_6(b) :
  idx == 7 ? put_gate_7(b) :
  idx == 8 ? put_gate_8(b) :
  put_gate_9(b);

effect(write)
fn write_cstr_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 16) + i) in
  let z = rd64(b, 8) != 0 ? 0 : (c == 0 ? wr64(b, 8, 1) : sys_write_byte(2, c)) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn print_err_rel(b:int, kind:int) -> int =
  let z0 = kind == 201 ? write_fail_open() :
           kind == 202 ? write_fail_stat() :
           kind == 203 ? write_fail_sha() :
           kind == 204 ? write_fail_elf() :
           write_fail_exec() in
  let z1 = wr64(b, 16, 2560) + wr64(b, 8, 0) in
  let b1 = (z0 >= 0 && z1 >= 0) ? iterate(write_cstr_step, 128, b) : b in
  let z2 = sys_write_byte(2, 10) in
  (b1 >= 0 && z2 >= 0) ? kind : kind;

effect(mmap)
fn cmp_hex_step(b:int, i:int) -> int =
  let z = buf_byte(b, 1664 + i) != buf_byte(b, 4864 + i) ? wr64(b, 32, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn run_selftest(b:int) -> int =
  let b1 = sha256_buf_hex(b, 1792, 0) in
  let b2 = put_sha_empty_exp(b1) in
  let z1 = wr64(b2, 32, 1) in
  let b3 = z1 != 999999999 ? iterate(cmp_hex_step, 64, b2) : b2 in
  rd64(b3, 32) != 1 ? 30 :
  (let z2 = buf_set_byte(b3, 1792, 97) + buf_set_byte(b3, 1793, 98) + buf_set_byte(b3, 1794, 99) in
   let b4 = z2 != 999999999 ? sha256_buf_hex(b3, 1792, 3) : b3 in
   let b5 = put_sha_abc_exp(b4) in
   let z3 = wr64(b5, 32, 1) in
   let b6 = z3 != 999999999 ? iterate(cmp_hex_step, 64, b5) : b5 in
   rd64(b6, 32) != 1 ? 30 : 0);

effect(mmap)
fn copy_base_step(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  let z = rd64(b, 8) != 0 ? 0 : (c == 0 ? wr64(b, 8, 1) : (buf_set_byte(b, 2048 + i, c) + wr64(b, 56, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_rel_to_path_step(b:int, i:int) -> int =
  let c = buf_byte(b, 2560 + i) in
  let base_l = rd64(b, 56) in
  let z = rd64(b, 8) != 0 ? 0 :
    (c == 0 ? wr64(b, 8, 1) :
     (buf_set_byte(b, 3072 + base_l + 1 + i, c) + wr64(b, 48, base_l + 2 + i))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_base_to_path_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, 3072 + i, buf_byte(b, 2048 + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn join_path(b:int) -> int =
  let bl = rd64(b, 56) in
  let b1 = iterate(copy_base_to_path_step, bl, b) in
  let z0 = buf_set_byte(b1, 3072 + bl, 47) + wr64(b1, 48, bl + 1) + wr64(b1, 8, 0) in
  let b2 = z0 != 999999999 ? iterate(copy_rel_to_path_step, 128, b1) : b1 in
  let plen = rd64(b2, 48) in
  let z1 = buf_set_byte(b2, 3072 + plen, 0) in
  z1 != 999999999 ? b2 : b2;

effect(mmap)
fn find_last_slash_step(b:int, i:int) -> int =
  let z = buf_byte(b, 3072 + i) == 47 ? wr64(b, 88, i) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_dir_to_mpath(b:int, i:int) -> int =
  let z = buf_set_byte(b, 4096 + i, buf_byte(b, 3072 + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_sumname_to_mpath(b:int, i:int) -> int =
  let ls = rd64(b, 88) in
  let z = buf_set_byte(b, 4096 + ls + 1 + i, buf_byte(b, 5000 + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_basename_step(b:int, i:int) -> int =
  let ls = rd64(b, 88) in
  let z = buf_set_byte(b, 4608 + i, buf_byte(b, 3072 + ls + 1 + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn build_manifest_and_base(b:int) -> int =
  let b0 = put_sha256sums_name(b) in
  let plen = rd64(b0, 48) in
  let z0 = wr64(b0, 88, 0) in
  let b1 = z0 != 999999999 ? iterate(find_last_slash_step, plen, b0) : b0 in
  let ls = rd64(b1, 88) in
  let b2 = iterate(copy_dir_to_mpath, ls + 1, b1) in
  let b3 = iterate(copy_sumname_to_mpath, 11, b2) in
  let blen = plen - ls - 1 in
  let b4 = iterate(copy_basename_step, blen + 1, b3) in
  wr64(b4, 64, blen) != 999999999 ? b4 : b4;

effect(mmap, read)
fn read_elf_step(b:int, _k:int) -> int =
  let st = rd64(b, 8) in
  let fd = rd64(b, 136) in
  let tot = rd64(b, 0) in
  let z = st != 0 ? 0 :
    (tot >= 65536 ?
      (let r = sys_read(fd, b + 1792, 1) in r > 0 ? wr64(b, 8, 2) : wr64(b, 8, 1)) :
      (let n = sys_read(fd, b + 65536 + tot, 65536 - tot) in
       n < 0 ? wr64(b, 8, 2) : (n == 0 ? wr64(b, 8, 1) : wr64(b, 0, tot + n)))) in
  z != 999999999 ? b : b;

effect(mmap, read)
fn read_man_step(b:int, _k:int) -> int =
  let st = rd64(b, 8) in
  let fd = rd64(b, 136) in
  let tot = rd64(b, 80) in
  let z = st != 0 ? 0 :
    (tot >= 16384 ? wr64(b, 8, 2) :
     (let n = sys_read(fd, b + 8192 + tot, 16384 - tot) in
      n < 0 ? wr64(b, 8, 2) : (n == 0 ? wr64(b, 8, 1) : wr64(b, 80, tot + n)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn match_hex_at(b:int, i:int) -> int =
  let off = rd64(b, 40) in
  let z = buf_byte(b, 8192 + off + i) != buf_byte(b, 1664 + i) ? wr64(b, 32, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn match_name_at(b:int, i:int) -> int =
  let off = rd64(b, 40) + 66 in
  let z = buf_byte(b, 8192 + off + i) != buf_byte(b, 4608 + i) ? wr64(b, 32, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn check_manifest_line(b:int, pos:int) -> int =
  let mlen = rd64(b, 80) in
  let nlen = rd64(b, 64) in
  (pos + 66 + nlen >= mlen) ? 0 :
  (let sp1 = buf_byte(b, 8192 + pos + 64) in
   let sp2 = buf_byte(b, 8192 + pos + 65) in
   let eol = buf_byte(b, 8192 + pos + 66 + nlen) in
   (sp1 != 32 || (sp2 != 32 && sp2 != 42) || (eol != 10 && eol != 13)) ? 0 :
   (let z0 = wr64(b, 40, pos) + wr64(b, 32, 1) in
    let b1 = z0 != 999999999 ? iterate(match_name_at, nlen, b) : b in
    rd64(b1, 32) != 1 ? 0 :
    (let z1 = wr64(b1, 32, 1) in
     let b2 = z1 != 999999999 ? iterate(match_hex_at, 64, b1) : b1 in
     rd64(b2, 32) == 1 ? 1 : 0)));

effect(mmap)
fn scan_manifest_step(b:int, i:int) -> int =
  let mlen = rd64(b, 80) in
  let found = rd64(b, 16) in
  let z = (found != 0 || i >= mlen) ? 0 :
    (let is_sol = (i == 0 || buf_byte(b, 8192 + i - 1) == 10) ? 1 : 0 in
     is_sol == 1 ? (check_manifest_line(b, i) == 1 ? wr64(b, 16, 1) : 0) : 0) in
  z != 999999999 ? b : b;

effect(mmap, openat, read, close)
fn verify_manifest(b:int) -> int =
  let b1 = build_manifest_and_base(b) in
  let fd = sys_openat(0 - 100, b1 + 4096, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let z0 = wr64(b1, 80, 0) + wr64(b1, 8, 0) + wr64(b1, 136, fd) in
   let b2 = z0 != 999999999 ? iterate(read_man_step, 128, b1) : b1 in
   let cl = sys_close(fd) in
   let st = cl >= (0 - 1000000) ? rd64(b2, 8) : 2 in
   let mlen = rd64(b2, 80) in
   st != 1 ? (0 - 1) :
   (let z1 = wr64(b2, 16, 0) in
    let b3 = z1 != 999999999 ? iterate(scan_manifest_step, mlen, b2) : b2 in
    rd64(b3, 16) == 1 ? 0 : (0 - 2)));

effect(mmap, openat, close, fork, execve, wait4, exit_group)
fn run_child_empty_env(b:int) -> int =
  let b0 = put_devnull(b) in
  let b1 = put_arg_selftest(b0) in
  let z0 = wr64(b1, 3600, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 3616) + wr64(b1, 3664, 0) + wr64(b1, 152, 0 - 1) in
  let pid = z0 != 999999999 ? sys_fork() : (0 - 1) in
  pid < 0 ? (0 - 30) :
  (pid == 0 ?
    (let c0 = sys_close(0) in
     let o0 = c0 >= (0 - 1000000) ? sys_openat(0 - 100, b1 + 3584, 0, 0) : 0 in
     let c1 = o0 >= (0 - 1000000) ? sys_close(1) : 0 in
     let o1 = c1 >= (0 - 1000000) ? sys_openat(0 - 100, b1 + 3584, 1, 0) : 0 in
     let c2 = o1 >= (0 - 1000000) ? sys_close(2) : 0 in
     let o2 = c2 >= (0 - 1000000) ? sys_openat(0 - 100, b1 + 3584, 1, 0) : 0 in
     let ex = o2 >= (0 - 1000000) ? sys_execve(b1 + 3072, b1 + 3648, b1 + 3600) : 0 in
     sys_exit(ex != 999999999 ? 127 : 127)) :
    (let wr = sys_wait4(pid, b1 + 152, 0, 0) in
     wr != pid ? (0 - 31) :
     (let st = rd32(b1, 152) in
      (st & 127) != 0 ? (0 - 32) :
      (((st >> 8) & 255) == 0 ? 0 : (0 - 33)))));

effect(mmap, openat, read, close, fork, execve, wait4, exit_group, write)
fn verify_one_gate(b:int, idx:int) -> int =
  let b1 = put_gate_by_idx(b, idx) in
  let b2 = join_path(b1) in
  let fd = sys_openat(0 - 100, b2 + 3072, 131072, 0) in
  fd < 0 ? print_err_rel(b2, 201) :
  (let z0 = wr64(b2, 0, 0) + wr64(b2, 8, 0) + wr64(b2, 136, fd) in
   let b3 = z0 != 999999999 ? iterate(read_elf_step, 128, b2) : b2 in
   let cl = sys_close(fd) in
   let st = cl >= (0 - 1000000) ? rd64(b3, 8) : 2 in
   let tot = rd64(b3, 0) in
   (st != 1 || tot < 4096 || tot > 65536) ? print_err_rel(b3, 202) :
   (let b4 = sha256_buf_hex(b3, 65536, tot) in
    verify_manifest(b4) != 0 ? print_err_rel(b4, 203) :
    (check_elf64_zero_libc(b4, 65536, tot) != 0 ? print_err_rel(b4, 204) :
     (run_child_empty_env(b4) != 0 ? print_err_rel(b4, 205) : 0))));

effect(mmap, openat, read, close, fork, execve, wait4, exit_group, write)
fn verify_all(b:int) -> int =
  let z0 = wr64(b, 56, 0) + wr64(b, 8, 0) in
  let b1 = z0 != 999999999 ? iterate(copy_base_step, 300, b) : b in
  let r0 = verify_one_gate(b1, 0) in r0 != 0 ? r0 :
  let r1 = verify_one_gate(b1, 1) in r1 != 0 ? r1 :
  let r2 = verify_one_gate(b1, 2) in r2 != 0 ? r2 :
  let r3 = verify_one_gate(b1, 3) in r3 != 0 ? r3 :
  let r4 = verify_one_gate(b1, 4) in r4 != 0 ? r4 :
  let r5 = verify_one_gate(b1, 5) in r5 != 0 ? r5 :
  let r6 = verify_one_gate(b1, 6) in r6 != 0 ? r6 :
  let r7 = verify_one_gate(b1, 7) in r7 != 0 ? r7 :
  let r8 = verify_one_gate(b1, 8) in r8 != 0 ? r8 :
  let r9 = verify_one_gate(b1, 9) in r9 != 0 ? r9 :
  write_pass_all();

effect(mmap, openat, read, close, fork, execve, wait4, exit_group, write)
fn main() -> int =
  let b = sys_mmap_rw(262144) in
  let ac = cli_argc() in
  let st = ac == 2 ? is_selftest(1) : 0 in
  let va = ac == 3 ? is_verify_all(1) : 0 in
  st == 1 ?
    (let rc = run_selftest(b) in rc == 0 ? write_selftest_ok() : rc) :
  (va == 1 ? verify_all(b) : 2);
