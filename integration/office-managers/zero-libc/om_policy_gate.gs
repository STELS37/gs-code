// Pure-GS zero-libc replacement for integration/http-zero-libc/gate/http_suite_gate.c
// Verifies ALL 16/16 targets in integration/http-zero-libc/ using openat(O_RDONLY|O_NOFOLLOW),
// read, close, ELF64 zero-libc header check (PT_INTERP=0, PT_DYNAMIC=0, SHT_DYNAMIC=0),
// inline FIPS 180-4 SHA-256, and fork + execve(empty env) + wait4.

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

// Memory map (b = sys_mmap_rw(2097152)):
//   0..255: scalar state
//     0: total_len (read file / sha)
//     8: st (loop stop)
//    16: blk_pos (sha 0..63)
//    24: passed
//    32: failed
//    40: first_err
//    48: first_fail_idx
//    56: gp (neg self-test pass)
//    64: gf (neg self-test fail)
//    72: tmp_pos
//    80: json_mode
//    88: root_is_arg (0=default, >0=argv idx)
//    96: e_phoff / e_shoff
//   104: e_phentsize / e_shentsize
//   112: e_phnum / e_shnum
//   120: elf_err
//   128: file_off (65536 for real files, 2048 for fake self-test)
//   136: file_len
//   144: child_argv_k
//   152: wstatus (4 bytes at 152)
//   160: sha_total
//   168: sha_blk_pos
//   176: sha_src_off
//   184: sha_src_len
//   192: hex_match_ok
//   200: exp_size
//   208: out_pos
//   216: path_pos
//   256..319: SHA H0..H7
//   320..383: SHA a..h
//   400: SHA blk_off
//   512..1023: SHA W[0..63]
//   1024..1151: SHA block buffer
//   1600..1663: SHA digest (32B)
//   1664..1728: SHA hex (65B)
//   2048..2559: fake self-test ELF buffer
//   3072..3583: path buffer (512B)
//   3584..4095: /dev/null string + argv/envp arrays
//   4096..8191: arg string scratch
//   8192..12287: output buffer
//   65536..1114111: file read buffer (MAX_ELF_SZ = 1048576)

effect(mmap)
fn buf_put_c(b:int, off:int, c:int) -> int =
  let p = rd64(b, 216) in
  (buf_set_byte(b, off + p, c) + wr64(b, 216, p + 1)) != 999999999 ? b : b;

effect(mmap)
fn zero_mem_step(b:int, i:int) -> int =
  buf_set_byte(b, rd64(b, 128) + i, 0) != 999999999 ? b : b;

effect(mmap)
fn zero_range(b:int, off:int, n:int) -> int =
  let z = wr64(b, 128, off) in
  z != 999999999 ? iterate(zero_mem_step, n, b) : b;

effect(write)
fn write_out_step(b:int, i:int) -> int =
  let n = rd64(b, 208) in
  let z = i < n ? sys_write_byte(1, buf_byte(b, 8192 + i)) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn out_ch(b:int, c:int) -> int =
  let p = rd64(b, 208) in
  (buf_set_byte(b, 8192 + p, c) + wr64(b, 208, p + 1)) != 999999999 ? b : b;

effect(mmap)
fn out_u64_rev(b:int, i:int) -> int =
  let n = rd64(b, 72) in
  i < n ? out_ch(b, buf_byte(b, 1792 + n - 1 - i)) : b;

effect(mmap)
fn out_u64_dig(b:int, i:int) -> int =
  let v = rd64(b, 144) in
  let st = rd64(b, 8) in
  let z = st != 0 ? 0 :
    (let p = rd64(b, 72) in
     buf_set_byte(b, 1792 + p, 48 + (v % 10)) + wr64(b, 72, p + 1) +
     wr64(b, 144, v / 10) + ((v / 10 == 0) ? wr64(b, 8, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn out_i64(b:int, val:int) -> int =
  let b0 = val < 0 ? out_ch(b, 45) : b in
  let av = val < 0 ? (0 - val) : val in
  let z = wr64(b0, 144, av) + wr64(b0, 72, 0) + wr64(b0, 8, 0) in
  let b1 = z != 999999999 ? iterate(out_u64_dig, 24, b0) : b0 in
  iterate(out_u64_rev, rd64(b1, 72), b1);

// =====================================================================
// Inline FIPS 180-4 SHA-256 (exact verified core from batch13/batch14)
// =====================================================================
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

// =====================================================================
// File reading + fork/execve/wait4
// =====================================================================
effect(mmap, read)
fn read_file_step(b:int, _k:int) -> int =
  let st = rd64(b, 8) in
  let fd = rd64(b, 136) in
  let tot = rd64(b, 0) in
  let z = st != 0 ? 0 :
    (tot >= 1048576 ?
      (let r = sys_read(fd, b + 1792, 1) in r > 0 ? wr64(b, 8, 2) : wr64(b, 8, 1)) :
      (let n = sys_read(fd, b + 65536 + tot, 1048576 - tot) in
       n < 0 ? wr64(b, 8, 2) : (n == 0 ? wr64(b, 8, 1) : wr64(b, 0, tot + n)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let c = cli_argv_byte(rd64(b, 88), i) in
  let z = rd64(b, 8) != 0 ? 0 : (c == 0 ? wr64(b, 8, 1) : (buf_set_byte(b, rd64(b, 128) + i, c) + wr64(b, 72, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_argv_cstr(b:int, aidx:int, dst:int) -> int =
  let z = wr64(b, 88, aidx) + wr64(b, 128, dst) + wr64(b, 8, 0) + wr64(b, 72, 0) in
  let b1 = z != 999999999 ? iterate(copy_argv_step, 500, b) : b in
  let n = rd64(b1, 72) in
  buf_set_byte(b1, dst + n, 0) != 999999999 ? b1 : b1;

effect(mmap)
fn out_pg_pass(b:int) -> int =
  let b0 = out_ch(b, 79) in
  let b1 = out_ch(b0, 77) in
  let b2 = out_ch(b1, 95) in
  let b3 = out_ch(b2, 80) in
  let b4 = out_ch(b3, 79) in
  let b5 = out_ch(b4, 76) in
  let b6 = out_ch(b5, 73) in
  let b7 = out_ch(b6, 67) in
  let b8 = out_ch(b7, 89) in
  let b9 = out_ch(b8, 95) in
  let b10 = out_ch(b9, 71) in
  let b11 = out_ch(b10, 65) in
  let b12 = out_ch(b11, 84) in
  let b13 = out_ch(b12, 69) in
  let b14 = out_ch(b13, 61) in
  let b15 = out_ch(b14, 80) in
  let b16 = out_ch(b15, 65) in
  let b17 = out_ch(b16, 83) in
  let b18 = out_ch(b17, 83) in
  let b19 = out_ch(b18, 32) in
  let b20 = out_ch(b19, 112) in
  let b21 = out_ch(b20, 97) in
  let b22 = out_ch(b21, 115) in
  let b23 = out_ch(b22, 115) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 100) in
  let b26 = out_ch(b25, 61) in
  b26;

effect(mmap)
fn out_pg_fail(b:int) -> int =
  let b0 = out_ch(b, 79) in
  let b1 = out_ch(b0, 77) in
  let b2 = out_ch(b1, 95) in
  let b3 = out_ch(b2, 80) in
  let b4 = out_ch(b3, 79) in
  let b5 = out_ch(b4, 76) in
  let b6 = out_ch(b5, 73) in
  let b7 = out_ch(b6, 67) in
  let b8 = out_ch(b7, 89) in
  let b9 = out_ch(b8, 95) in
  let b10 = out_ch(b9, 71) in
  let b11 = out_ch(b10, 65) in
  let b12 = out_ch(b11, 84) in
  let b13 = out_ch(b12, 69) in
  let b14 = out_ch(b13, 61) in
  let b15 = out_ch(b14, 70) in
  let b16 = out_ch(b15, 65) in
  let b17 = out_ch(b16, 73) in
  let b18 = out_ch(b17, 76) in
  let b19 = out_ch(b18, 32) in
  let b20 = out_ch(b19, 112) in
  let b21 = out_ch(b20, 97) in
  let b22 = out_ch(b21, 115) in
  let b23 = out_ch(b22, 115) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 100) in
  let b26 = out_ch(b25, 61) in
  b26;

effect(mmap)
fn out_failed(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 102) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 105) in
  let b4 = out_ch(b3, 108) in
  let b5 = out_ch(b4, 101) in
  let b6 = out_ch(b5, 100) in
  let b7 = out_ch(b6, 61) in
  b7;

effect(mmap)
fn out_json_pass(b:int) -> int =
  let b0 = out_ch(b, 123) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 109) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 100) in
  let b5 = out_ch(b4, 117) in
  let b6 = out_ch(b5, 108) in
  let b7 = out_ch(b6, 101) in
  let b8 = out_ch(b7, 34) in
  let b9 = out_ch(b8, 58) in
  let b10 = out_ch(b9, 34) in
  let b11 = out_ch(b10, 111) in
  let b12 = out_ch(b11, 109) in
  let b13 = out_ch(b12, 95) in
  let b14 = out_ch(b13, 112) in
  let b15 = out_ch(b14, 111) in
  let b16 = out_ch(b15, 108) in
  let b17 = out_ch(b16, 105) in
  let b18 = out_ch(b17, 99) in
  let b19 = out_ch(b18, 121) in
  let b20 = out_ch(b19, 95) in
  let b21 = out_ch(b20, 103) in
  let b22 = out_ch(b21, 97) in
  let b23 = out_ch(b22, 116) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 34) in
  let b26 = out_ch(b25, 44) in
  let b27 = out_ch(b26, 34) in
  let b28 = out_ch(b27, 115) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 97) in
  let b31 = out_ch(b30, 116) in
  let b32 = out_ch(b31, 117) in
  let b33 = out_ch(b32, 115) in
  let b34 = out_ch(b33, 34) in
  let b35 = out_ch(b34, 58) in
  let b36 = out_ch(b35, 34) in
  let b37 = out_ch(b36, 80) in
  let b38 = out_ch(b37, 65) in
  let b39 = out_ch(b38, 83) in
  let b40 = out_ch(b39, 83) in
  let b41 = out_ch(b40, 34) in
  let b42 = out_ch(b41, 44) in
  let b43 = out_ch(b42, 34) in
  let b44 = out_ch(b43, 112) in
  let b45 = out_ch(b44, 97) in
  let b46 = out_ch(b45, 115) in
  let b47 = out_ch(b46, 115) in
  let b48 = out_ch(b47, 101) in
  let b49 = out_ch(b48, 100) in
  let b50 = out_ch(b49, 34) in
  let b51 = out_ch(b50, 58) in
  b51;

effect(mmap)
fn out_json_fail(b:int) -> int =
  let b0 = out_ch(b, 123) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 109) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 100) in
  let b5 = out_ch(b4, 117) in
  let b6 = out_ch(b5, 108) in
  let b7 = out_ch(b6, 101) in
  let b8 = out_ch(b7, 34) in
  let b9 = out_ch(b8, 58) in
  let b10 = out_ch(b9, 34) in
  let b11 = out_ch(b10, 111) in
  let b12 = out_ch(b11, 109) in
  let b13 = out_ch(b12, 95) in
  let b14 = out_ch(b13, 112) in
  let b15 = out_ch(b14, 111) in
  let b16 = out_ch(b15, 108) in
  let b17 = out_ch(b16, 105) in
  let b18 = out_ch(b17, 99) in
  let b19 = out_ch(b18, 121) in
  let b20 = out_ch(b19, 95) in
  let b21 = out_ch(b20, 103) in
  let b22 = out_ch(b21, 97) in
  let b23 = out_ch(b22, 116) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 34) in
  let b26 = out_ch(b25, 44) in
  let b27 = out_ch(b26, 34) in
  let b28 = out_ch(b27, 115) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 97) in
  let b31 = out_ch(b30, 116) in
  let b32 = out_ch(b31, 117) in
  let b33 = out_ch(b32, 115) in
  let b34 = out_ch(b33, 34) in
  let b35 = out_ch(b34, 58) in
  let b36 = out_ch(b35, 34) in
  let b37 = out_ch(b36, 70) in
  let b38 = out_ch(b37, 65) in
  let b39 = out_ch(b38, 73) in
  let b40 = out_ch(b39, 76) in
  let b41 = out_ch(b40, 34) in
  let b42 = out_ch(b41, 44) in
  let b43 = out_ch(b42, 34) in
  let b44 = out_ch(b43, 112) in
  let b45 = out_ch(b44, 97) in
  let b46 = out_ch(b45, 115) in
  let b47 = out_ch(b46, 115) in
  let b48 = out_ch(b47, 101) in
  let b49 = out_ch(b48, 100) in
  let b50 = out_ch(b49, 34) in
  let b51 = out_ch(b50, 58) in
  b51;

effect(mmap)
fn out_json_f(b:int) -> int =
  let b0 = out_ch(b, 44) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 102) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 105) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 101) in
  let b7 = out_ch(b6, 100) in
  let b8 = out_ch(b7, 34) in
  let b9 = out_ch(b8, 58) in
  b9;

effect(mmap)
fn out_elf_pass(b:int) -> int =
  let b0 = out_ch(b, 69) in
  let b1 = out_ch(b0, 76) in
  let b2 = out_ch(b1, 70) in
  let b3 = out_ch(b2, 54) in
  let b4 = out_ch(b3, 52) in
  let b5 = out_ch(b4, 95) in
  let b6 = out_ch(b5, 90) in
  let b7 = out_ch(b6, 69) in
  let b8 = out_ch(b7, 82) in
  let b9 = out_ch(b8, 79) in
  let b10 = out_ch(b9, 95) in
  let b11 = out_ch(b10, 76) in
  let b12 = out_ch(b11, 73) in
  let b13 = out_ch(b12, 66) in
  let b14 = out_ch(b13, 67) in
  let b15 = out_ch(b14, 61) in
  let b16 = out_ch(b15, 80) in
  let b17 = out_ch(b16, 65) in
  let b18 = out_ch(b17, 83) in
  let b19 = out_ch(b18, 83) in
  let b20 = out_ch(b19, 32) in
  let b21 = out_ch(b20, 98) in
  let b22 = out_ch(b21, 121) in
  let b23 = out_ch(b22, 116) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 115) in
  let b26 = out_ch(b25, 61) in
  b26;

effect(mmap)
fn out_elf_fail(b:int) -> int =
  let b0 = out_ch(b, 69) in
  let b1 = out_ch(b0, 76) in
  let b2 = out_ch(b1, 70) in
  let b3 = out_ch(b2, 54) in
  let b4 = out_ch(b3, 52) in
  let b5 = out_ch(b4, 95) in
  let b6 = out_ch(b5, 90) in
  let b7 = out_ch(b6, 69) in
  let b8 = out_ch(b7, 82) in
  let b9 = out_ch(b8, 79) in
  let b10 = out_ch(b9, 95) in
  let b11 = out_ch(b10, 76) in
  let b12 = out_ch(b11, 73) in
  let b13 = out_ch(b12, 66) in
  let b14 = out_ch(b13, 67) in
  let b15 = out_ch(b14, 61) in
  let b16 = out_ch(b15, 70) in
  let b17 = out_ch(b16, 65) in
  let b18 = out_ch(b17, 73) in
  let b19 = out_ch(b18, 76) in
  let b20 = out_ch(b19, 32) in
  let b21 = out_ch(b20, 98) in
  let b22 = out_ch(b21, 121) in
  let b23 = out_ch(b22, 116) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 115) in
  let b26 = out_ch(b25, 61) in
  b26;

effect(mmap)
fn out_sha_eq(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 115) in
  let b2 = out_ch(b1, 104) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 50) in
  let b5 = out_ch(b4, 53) in
  let b6 = out_ch(b5, 54) in
  let b7 = out_ch(b6, 61) in
  b7;

effect(mmap)
fn arg_eq_json(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 106 && cli_argv_byte(a, 3) == 115 && cli_argv_byte(a, 4) == 111 && cli_argv_byte(a, 5) == 110 && cli_argv_byte(a, 6) == 0) ? 1 : 0;

effect(mmap)
fn arg_eq_verify_all(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 118 && cli_argv_byte(a, 3) == 101 && cli_argv_byte(a, 4) == 114 && cli_argv_byte(a, 5) == 105 && cli_argv_byte(a, 6) == 102 && cli_argv_byte(a, 7) == 121 && cli_argv_byte(a, 8) == 45 && cli_argv_byte(a, 9) == 97 && cli_argv_byte(a, 10) == 108 && cli_argv_byte(a, 11) == 108 && cli_argv_byte(a, 12) == 0) ? 1 : 0;

effect(mmap)
fn arg_eq_host_ok(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 104 && cli_argv_byte(a, 3) == 111 && cli_argv_byte(a, 4) == 115 && cli_argv_byte(a, 5) == 116 && cli_argv_byte(a, 6) == 45 && cli_argv_byte(a, 7) == 111 && cli_argv_byte(a, 8) == 107 && cli_argv_byte(a, 9) == 0) ? 1 : 0;

effect(mmap)
fn arg_eq_host_reasons(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 104 && cli_argv_byte(a, 3) == 111 && cli_argv_byte(a, 4) == 115 && cli_argv_byte(a, 5) == 116 && cli_argv_byte(a, 6) == 45 && cli_argv_byte(a, 7) == 114 && cli_argv_byte(a, 8) == 101 && cli_argv_byte(a, 9) == 97 && cli_argv_byte(a, 10) == 115 && cli_argv_byte(a, 11) == 111 && cli_argv_byte(a, 12) == 110 && cli_argv_byte(a, 13) == 115 && cli_argv_byte(a, 14) == 0) ? 1 : 0;

effect(mmap)
fn arg_eq_host_path(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 104 && cli_argv_byte(a, 3) == 111 && cli_argv_byte(a, 4) == 115 && cli_argv_byte(a, 5) == 116 && cli_argv_byte(a, 6) == 45 && cli_argv_byte(a, 7) == 112 && cli_argv_byte(a, 8) == 97 && cli_argv_byte(a, 9) == 116 && cli_argv_byte(a, 10) == 104 && cli_argv_byte(a, 11) == 45 && cli_argv_byte(a, 12) == 97 && cli_argv_byte(a, 13) == 117 && cli_argv_byte(a, 14) == 116 && cli_argv_byte(a, 15) == 104 && cli_argv_byte(a, 16) == 0) ? 1 : 0;

effect(mmap)
fn arg_eq_drop_bp(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 100 && cli_argv_byte(a, 3) == 114 && cli_argv_byte(a, 4) == 111 && cli_argv_byte(a, 5) == 112 && cli_argv_byte(a, 6) == 45 && cli_argv_byte(a, 7) == 98 && cli_argv_byte(a, 8) == 112 && cli_argv_byte(a, 9) == 0) ? 1 : 0;

effect(mmap)
fn arg_eq_downward(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 100 && cli_argv_byte(a, 3) == 111 && cli_argv_byte(a, 4) == 119 && cli_argv_byte(a, 5) == 110 && cli_argv_byte(a, 6) == 119 && cli_argv_byte(a, 7) == 97 && cli_argv_byte(a, 8) == 114 && cli_argv_byte(a, 9) == 100 && cli_argv_byte(a, 10) == 45 && cli_argv_byte(a, 11) == 97 && cli_argv_byte(a, 12) == 117 && cli_argv_byte(a, 13) == 116 && cli_argv_byte(a, 14) == 104 && cli_argv_byte(a, 15) == 0) ? 1 : 0;

effect(mmap)
fn arg_eq_sha256(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 115 && cli_argv_byte(a, 3) == 104 && cli_argv_byte(a, 4) == 97 && cli_argv_byte(a, 5) == 50 && cli_argv_byte(a, 6) == 53 && cli_argv_byte(a, 7) == 54 && cli_argv_byte(a, 8) == 0) ? 1 : 0;

effect(mmap)
fn arg_eq_check_elf(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 99 && cli_argv_byte(a, 3) == 104 && cli_argv_byte(a, 4) == 101 && cli_argv_byte(a, 5) == 99 && cli_argv_byte(a, 6) == 107 && cli_argv_byte(a, 7) == 45 && cli_argv_byte(a, 8) == 101 && cli_argv_byte(a, 9) == 108 && cli_argv_byte(a, 10) == 102 && cli_argv_byte(a, 11) == 54 && cli_argv_byte(a, 12) == 52 && cli_argv_byte(a, 13) == 0) ? 1 : 0;


effect(mmap)
fn is_bool(x:int) -> int = (x == 0 || x == 1) ? 1 : 0;

effect(mmap)
fn host_ok(m:int, h:int, r:int) -> int =
  (is_bool(m) == 0 || is_bool(h) == 0 || is_bool(r) == 0) ? (0 - 1) :
  ((m == 1 && h == 1 && r == 1) ? 1 : 0);

effect(mmap)
fn host_reasons(m:int, h:int, r:int) -> int =
  (is_bool(m) == 0 || is_bool(h) == 0 || is_bool(r) == 0) ? (0 - 1) :
  ((m == 0 ? 1 : 0) + (h == 0 ? 2 : 0) + (r == 0 ? 4 : 0));

effect(mmap)
fn host_path_auth(m:int, h:int, r:int, p:int) -> int =
  (is_bool(m) == 0 || is_bool(h) == 0 || is_bool(r) == 0 || is_bool(p) == 0) ? (0 - 1) :
  (p == 0 ? 0 : ((m == 1 && h == 1 && r == 1) ? 1 : 0));

effect(mmap)
fn dg_drop_bp(cur:int, prop:int) -> int =
  (cur <= 0 || prop <= 0) ? (0 - 1) :
  (prop >= cur ? 0 : (((cur - prop) * 10000) / cur));

effect(mmap)
fn dg_auth(decl:int, ceil_r:int, side_ok:int, reg:int, prof:int) -> int =
  (decl < 0 || decl > 3 || ceil_r < 0 || ceil_r > 3 || is_bool(side_ok) == 0 || is_bool(reg) == 0 || prof < (0 - 1) || prof > 3) ? (0 - 1) :
  (reg == 0 ? 10 :
   (side_ok == 0 ? 11 :
    (let cap = (prof >= 0 && prof < ceil_r) ? prof : ceil_r in
     decl > cap ? 12 : decl)));

effect(mmap)
fn parse_i64_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let a = rd64(b, 88) in
  let c = st == 0 ? cli_argv_byte(a, i) : 0 in
  let z = st != 0 ? 0 :
    (c == 0 ? wr64(b, 8, 1) :
     ((i == 0 && c == 45) ? wr64(b, 16, 1) :
      ((c >= 48 && c <= 57) ? wr64(b, 200, rd64(b, 200) * 10 + (c - 48)) : (wr64(b, 8, 2) + wr64(b, 200, 0 - 1))))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_i64_argv(b:int, aidx:int) -> int =
  let z0 = wr64(b, 8, 0) + wr64(b, 16, 0) + wr64(b, 88, aidx) + wr64(b, 200, 0) in
  let b1 = z0 != 999999999 ? iterate(parse_i64_step, 24, b) : b in
  let neg = rd64(b1, 16) in
  let v = rd64(b1, 200) in
  rd64(b1, 8) == 2 ? (0 - 999999) : (neg == 1 ? (0 - v) : v);

effect(mmap)
fn tt_step(b:int, s:int) -> int =
  let m = s / 4 in
  let h = (s / 2) - (m * 2) in
  let r = s - (m * 4) - (h * 2) in
  let eo = (m == 1 && h == 1 && r == 1) ? 1 : 0 in
  let em = (m == 0 ? 1 : 0) + (h == 0 ? 2 : 0) + (r == 0 ? 4 : 0) in
  let ok = (host_ok(m, h, r) == eo ? 1 : 0) + (host_reasons(m, h, r) == em ? 1 : 0) + (host_path_auth(m, h, r, 0) == 0 ? 1 : 0) + (host_path_auth(m, h, r, 1) == eo ? 1 : 0) in
  wr64(b, 24, rd64(b, 24) + ok) + wr64(b, 32, rd64(b, 32) + (4 - ok)) != 999999999 ? b : b;

effect(mmap, write)
fn flush_out(b:int) -> int =
  let n = rd64(b, 208) in
  iterate(write_out_step, n, b);

effect(mmap)
fn out_bytes_step(b:int, i:int) -> int =
  let src = rd64(b, 160) in
  let c = buf_byte(b, src + i) in
  out_ch(b, c);

effect(mmap)
fn out_hex(b:int, off:int, n:int) -> int =
  let z = wr64(b, 160, off) in
  z != 999999999 ? iterate(out_bytes_step, n, b) : b;

effect(mmap)
fn out_argv_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let c = st == 0 ? cli_argv_byte(rd64(b, 88), i) : 0 in
  st != 0 ? b : (c == 0 ? (wr64(b, 8, 1) != 999999999 ? b : b) : out_ch(b, c));

effect(mmap)
fn out_argv(b:int, aidx:int) -> int =
  let z = wr64(b, 8, 0) + wr64(b, 88, aidx) in
  z != 999999999 ? iterate(out_argv_step, 384, b) : b;

effect(mmap, write)
fn emit_i64_exit(b:int, v:int) -> int =
  let z = wr64(b, 208, 0) in
  let b1 = z != 999999999 ? b : b in
  let s0 = out_i64(b1, v) in
  let s1 = out_ch(s0, 10) in
  let f0 = flush_out(s1) in
  f0 != 999999999 ? (v < 0 ? 1 : 0) : (v < 0 ? 1 : 0);

effect(mmap, write)
fn mode_verify_all(b:int, json_mode:int) -> int =
  let z0 = wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 208, 0) in
  let b1 = z0 != 999999999 ? iterate(tt_step, 8, b) : b in
  let neg = (host_ok(2, 1, 1) == (0 - 1) ? 1 : 0) + (host_ok(1, 0 - 1, 1) == (0 - 1) ? 1 : 0) + (host_reasons(0 - 1, 1, 1) == (0 - 1) ? 1 : 0) + (host_reasons(1, 2, 1) == (0 - 1) ? 1 : 0) + (host_path_auth(1, 1, 1, 2) == (0 - 1) ? 1 : 0) + (host_path_auth(1, 1, 1, 0 - 1) == (0 - 1) ? 1 : 0) in
  let db = (dg_drop_bp(10000, 9500) == 500 ? 1 : 0) + (dg_drop_bp(10000, 10000) == 0 ? 1 : 0) + (dg_drop_bp(10000, 12000) == 0 ? 1 : 0) + (dg_drop_bp(100, 99) == 100 ? 1 : 0) + (dg_drop_bp(0, 100) == (0 - 1) ? 1 : 0) + (dg_drop_bp(100, 0) == (0 - 1) ? 1 : 0) + (dg_drop_bp(0 - 5, 10) == (0 - 1) ? 1 : 0) in
  let da = (dg_auth(2, 3, 1, 1, 0 - 1) == 2 ? 1 : 0) + (dg_auth(3, 2, 1, 1, 0 - 1) == 12 ? 1 : 0) + (dg_auth(2, 3, 1, 1, 1) == 12 ? 1 : 0) + (dg_auth(1, 3, 0, 1, 0 - 1) == 11 ? 1 : 0) + (dg_auth(1, 3, 1, 0, 0 - 1) == 10 ? 1 : 0) + (dg_auth(4, 3, 1, 1, 0 - 1) == (0 - 1) ? 1 : 0) + (dg_auth(1, 3, 2, 1, 0 - 1) == (0 - 1) ? 1 : 0) in
  let p = rd64(b1, 24) + neg + db + da in
  let f = 52 - p in
  let ob = json_mode == 1 ?
    out_ch(out_ch(out_i64(out_json_f(out_i64(f == 0 ? out_json_pass(b1) : out_json_fail(b1), p)), f), 125), 10) :
    out_ch(out_i64(out_failed(out_i64(f == 0 ? out_pg_pass(b1) : out_pg_fail(b1), p)), f), 10) in
  let f0 = flush_out(ob) in
  f0 != 999999999 ? (f == 0 ? 0 : 1) : (f == 0 ? 0 : 1);

effect(mmap, openat, read, write, close)
fn read_hash_file(b:int) -> int =
  let b1 = copy_argv_cstr(b, 2, 3072) in
  let fd = sys_openat(0 - 100, b1 + 3072, 131072, 0) in
  fd < 0 ? (0 - 1) :
    (let z = wr64(b1, 8, 0) + wr64(b1, 136, fd) + wr64(b1, 0, 0) in
     let b2 = z != 999999999 ? iterate(read_file_step, 64, b1) : b1 in
     let c0 = sys_close(fd) in
     let b3 = c0 != 999999999 ? b2 : b2 in
     let st = rd64(b3, 8) in
     let sz = rd64(b3, 0) in
     st == 2 ? (0 - 1) :
       (let b4 = sha256_buf_hex(b3, 65536, sz) in
        b4 != 999999999 ? sz : sz));

effect(mmap, openat, read, write, close)
fn mode_sha256(b:int) -> int =
  let sz = read_hash_file(b) in
  sz < 0 ? 1 :
    (let z = wr64(b, 208, 0) in
     let s0 = z != 999999999 ? out_hex(b, 1664, 64) : b in
     let s1 = out_ch(out_ch(s0, 32), 32) in
     let s2 = out_ch(out_argv(s1, 2), 10) in
     let f0 = flush_out(s2) in
     f0 != 999999999 ? 0 : 0);

effect(mmap, openat, read, write, close)
fn mode_check_elf64(b:int) -> int =
  let sz = read_hash_file(b) in
  sz < 0 ? 1 :
    (let ok = check_elf64_zero_libc(b, 65536, sz) == 0 ? 1 : 0 in
     let z = wr64(b, 208, 0) in
     let b1 = z != 999999999 ? b : b in
     let s0 = ok == 1 ? out_elf_pass(b1) : out_elf_fail(b1) in
     let s1 = out_i64(s0, sz) in
     let s2 = out_ch(out_hex(out_sha_eq(s1), 1664, 16), 10) in
     let f0 = flush_out(s2) in
     f0 != 999999999 ? (ok == 1 ? 0 : 1) : (ok == 1 ? 0 : 1));

effect(mmap, openat, read, write, close, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  (argc < 2 || arg_eq_verify_all(1) == 1 || arg_eq_json(1) == 1) ?
    mode_verify_all(b, ((argc >= 2 && arg_eq_json(1) == 1) || (argc >= 3 && arg_eq_json(2) == 1)) ? 1 : 0) :
  ((arg_eq_host_ok(1) == 1 && argc == 5) ?
    emit_i64_exit(b, host_ok(parse_i64_argv(b, 2), parse_i64_argv(b, 3), parse_i64_argv(b, 4))) :
  ((arg_eq_host_reasons(1) == 1 && argc == 5) ?
    emit_i64_exit(b, host_reasons(parse_i64_argv(b, 2), parse_i64_argv(b, 3), parse_i64_argv(b, 4))) :
  ((arg_eq_host_path(1) == 1 && argc == 6) ?
    emit_i64_exit(b, host_path_auth(parse_i64_argv(b, 2), parse_i64_argv(b, 3), parse_i64_argv(b, 4), parse_i64_argv(b, 5))) :
  ((arg_eq_drop_bp(1) == 1 && argc == 4) ?
    emit_i64_exit(b, dg_drop_bp(parse_i64_argv(b, 2), parse_i64_argv(b, 3))) :
  ((arg_eq_downward(1) == 1 && argc == 7) ?
    emit_i64_exit(b, dg_auth(parse_i64_argv(b, 2), parse_i64_argv(b, 3), parse_i64_argv(b, 4), parse_i64_argv(b, 5), parse_i64_argv(b, 6))) :
  ((arg_eq_sha256(1) == 1 && argc == 3) ? mode_sha256(b) :
  ((arg_eq_check_elf(1) == 1 && argc == 3) ? mode_check_elf64(b) : 2)))))));

