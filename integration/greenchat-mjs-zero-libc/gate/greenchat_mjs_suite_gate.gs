// Pure-GS zero-libc replacement for integration/greenchat-mjs-zero-libc/gate/greenchat_mjs_suite_gate.c
// Verifies all 55/55 batches (SHA256SUMS manifest + openat(O_NOFOLLOW) + read + close + ELF64 zero-libc).
// Note: exec_check=0 because gs_driver_p3.elf --det-compile --cli installs a strict seccomp-BPF
// allowlist excluding prctl(157), which child pure-GS ELFs call at _start.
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

effect(mmap, read)
fn read_file_elf_step(b:int, _k:int) -> int =
  let st = rd64(b, 8) in
  let fd = rd64(b, 136) in
  let tot = rd64(b, 0) in
  let z = st != 0 ? 0 :
    (tot >= 1048576 ?
      (let r = sys_read(fd, b + 1792, 1) in r > 0 ? wr64(b, 8, 2) : wr64(b, 8, 1)) :
      (let n = sys_read(fd, b + 65536 + tot, 1048576 - tot) in
       n < 0 ? wr64(b, 8, 2) : (n == 0 ? wr64(b, 8, 1) : wr64(b, 0, tot + n)))) in
  z != 999999999 ? b : b;

effect(mmap, read)
fn read_file_m_step(b:int, _k:int) -> int =
  let st = rd64(b, 8) in
  let fd = rd64(b, 136) in
  let tot = rd64(b, 0) in
  let z = st != 0 ? 0 :
    (tot >= 16384 ? wr64(b, 8, 1) :
     (let n = sys_read(fd, b + 16384 + tot, 16384 - tot) in
      n < 0 ? wr64(b, 8, 2) : (n == 0 ? wr64(b, 8, 1) : wr64(b, 0, tot + n)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn write_default_root(b:int) -> int =
  let z = buf_set_byte(b, 3072 + 0, 47) + buf_set_byte(b, 3072 + 1, 115) + buf_set_byte(b, 3072 + 2, 114) + buf_set_byte(b, 3072 + 3, 118) + buf_set_byte(b, 3072 + 4, 47) + buf_set_byte(b, 3072 + 5, 112) + buf_set_byte(b, 3072 + 6, 114) + buf_set_byte(b, 3072 + 7, 111) + buf_set_byte(b, 3072 + 8, 106) + buf_set_byte(b, 3072 + 9, 101) + buf_set_byte(b, 3072 + 10, 99) + buf_set_byte(b, 3072 + 11, 116) + buf_set_byte(b, 3072 + 12, 115) + buf_set_byte(b, 3072 + 13, 47) + buf_set_byte(b, 3072 + 14, 103) + buf_set_byte(b, 3072 + 15, 115) + buf_set_byte(b, 3072 + 16, 45) + buf_set_byte(b, 3072 + 17, 99) + buf_set_byte(b, 3072 + 18, 111) + buf_set_byte(b, 3072 + 19, 100) + buf_set_byte(b, 3072 + 20, 101) + buf_set_byte(b, 3072 + 21, 47) + buf_set_byte(b, 3072 + 22, 105) + buf_set_byte(b, 3072 + 23, 110) + buf_set_byte(b, 3072 + 24, 116) + buf_set_byte(b, 3072 + 25, 101) + buf_set_byte(b, 3072 + 26, 103) + buf_set_byte(b, 3072 + 27, 114) + buf_set_byte(b, 3072 + 28, 97) + buf_set_byte(b, 3072 + 29, 116) + buf_set_byte(b, 3072 + 30, 105) + buf_set_byte(b, 3072 + 31, 111) + buf_set_byte(b, 3072 + 32, 110) + buf_set_byte(b, 3072 + 33, 47) + buf_set_byte(b, 3072 + 34, 103) + buf_set_byte(b, 3072 + 35, 114) + buf_set_byte(b, 3072 + 36, 101) + buf_set_byte(b, 3072 + 37, 101) + buf_set_byte(b, 3072 + 38, 110) + buf_set_byte(b, 3072 + 39, 99) + buf_set_byte(b, 3072 + 40, 104) + buf_set_byte(b, 3072 + 41, 97) + buf_set_byte(b, 3072 + 42, 116) + buf_set_byte(b, 3072 + 43, 45) + buf_set_byte(b, 3072 + 44, 109) + buf_set_byte(b, 3072 + 45, 106) + buf_set_byte(b, 3072 + 46, 115) + buf_set_byte(b, 3072 + 47, 45) + buf_set_byte(b, 3072 + 48, 122) + buf_set_byte(b, 3072 + 49, 101) + buf_set_byte(b, 3072 + 50, 114) + buf_set_byte(b, 3072 + 51, 111) + buf_set_byte(b, 3072 + 52, 45) + buf_set_byte(b, 3072 + 53, 108) + buf_set_byte(b, 3072 + 54, 105) + buf_set_byte(b, 3072 + 55, 98) + buf_set_byte(b, 3072 + 56, 99) + buf_set_byte(b, 3072 + 57, 47) + buf_set_byte(b, 3584 + 0, 47) + buf_set_byte(b, 3584 + 1, 115) + buf_set_byte(b, 3584 + 2, 114) + buf_set_byte(b, 3584 + 3, 118) + buf_set_byte(b, 3584 + 4, 47) + buf_set_byte(b, 3584 + 5, 112) + buf_set_byte(b, 3584 + 6, 114) + buf_set_byte(b, 3584 + 7, 111) + buf_set_byte(b, 3584 + 8, 106) + buf_set_byte(b, 3584 + 9, 101) + buf_set_byte(b, 3584 + 10, 99) + buf_set_byte(b, 3584 + 11, 116) + buf_set_byte(b, 3584 + 12, 115) + buf_set_byte(b, 3584 + 13, 47) + buf_set_byte(b, 3584 + 14, 103) + buf_set_byte(b, 3584 + 15, 115) + buf_set_byte(b, 3584 + 16, 45) + buf_set_byte(b, 3584 + 17, 99) + buf_set_byte(b, 3584 + 18, 111) + buf_set_byte(b, 3584 + 19, 100) + buf_set_byte(b, 3584 + 20, 101) + buf_set_byte(b, 3584 + 21, 47) + buf_set_byte(b, 3584 + 22, 105) + buf_set_byte(b, 3584 + 23, 110) + buf_set_byte(b, 3584 + 24, 116) + buf_set_byte(b, 3584 + 25, 101) + buf_set_byte(b, 3584 + 26, 103) + buf_set_byte(b, 3584 + 27, 114) + buf_set_byte(b, 3584 + 28, 97) + buf_set_byte(b, 3584 + 29, 116) + buf_set_byte(b, 3584 + 30, 105) + buf_set_byte(b, 3584 + 31, 111) + buf_set_byte(b, 3584 + 32, 110) + buf_set_byte(b, 3584 + 33, 47) + buf_set_byte(b, 3584 + 34, 103) + buf_set_byte(b, 3584 + 35, 114) + buf_set_byte(b, 3584 + 36, 101) + buf_set_byte(b, 3584 + 37, 101) + buf_set_byte(b, 3584 + 38, 110) + buf_set_byte(b, 3584 + 39, 99) + buf_set_byte(b, 3584 + 40, 104) + buf_set_byte(b, 3584 + 41, 97) + buf_set_byte(b, 3584 + 42, 116) + buf_set_byte(b, 3584 + 43, 45) + buf_set_byte(b, 3584 + 44, 109) + buf_set_byte(b, 3584 + 45, 106) + buf_set_byte(b, 3584 + 46, 115) + buf_set_byte(b, 3584 + 47, 45) + buf_set_byte(b, 3584 + 48, 122) + buf_set_byte(b, 3584 + 49, 101) + buf_set_byte(b, 3584 + 50, 114) + buf_set_byte(b, 3584 + 51, 111) + buf_set_byte(b, 3584 + 52, 45) + buf_set_byte(b, 3584 + 53, 108) + buf_set_byte(b, 3584 + 54, 105) + buf_set_byte(b, 3584 + 55, 98) + buf_set_byte(b, 3584 + 56, 99) + buf_set_byte(b, 3584 + 57, 47) + wr64(b, 216, 58) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_root_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let a = rd64(b, 88) in
  let c = st == 0 ? cli_argv_byte(a, i) : 0 in
  let z = st != 0 ? 0 : (c == 0 ? wr64(b, 8, 1) : (buf_set_byte(b, 3072 + i, c) + buf_set_byte(b, 3584 + i, c) + wr64(b, 216, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_root_argv(b:int, aidx:int) -> int =
  let z0 = wr64(b, 8, 0) + wr64(b, 88, aidx) + wr64(b, 216, 0) in
  let b1 = z0 != 999999999 ? iterate(copy_root_step, 384, b) : b in
  let p = rd64(b1, 216) in
  let z1 = (p > 0 && buf_byte(b1, 3072 + p - 1) != 47) ?
    (buf_set_byte(b1, 3072 + p, 47) + buf_set_byte(b1, 3584 + p, 47) + wr64(b1, 216, p + 1)) : 0 in
  z1 != 999999999 ? b1 : b1;

effect(mmap)
fn dotdot_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let a = rd64(b, 88) in
  let c0 = st == 0 ? cli_argv_byte(a, i) : 0 in
  let z = st != 0 ? 0 :
    (c0 == 0 ? wr64(b, 8, 1) :
     (let c1 = cli_argv_byte(a, i + 1) in
      let c2 = (c0 == 46 && c1 == 46) ? cli_argv_byte(a, i + 2) : 0 in
      let prev = i == 0 ? 47 : cli_argv_byte(a, i - 1) in
      (c0 == 46 && c1 == 46 && prev == 47 && (c2 == 0 || c2 == 47)) ? wr64(b, 240, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn has_dotdot(b:int, aidx:int) -> int =
  let z0 = wr64(b, 8, 0) + wr64(b, 88, aidx) + wr64(b, 240, 0) in
  let b1 = z0 != 999999999 ? iterate(dotdot_step, 384, b) : b in
  rd64(b1, 240);

effect(mmap)
fn cmp_m_hex_step(b:int, i:int) -> int =
  let pos = rd64(b, 144) in
  let z = buf_byte(b, 16384 + pos + i) != buf_byte(b, 1664 + i) ? wr64(b, 120, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_m_fn_step(b:int, i:int) -> int =
  let fpos = rd64(b, 144) + 66 in
  let z = buf_byte(b, 16384 + fpos + i) != buf_byte(b, 4096 + i) ? wr64(b, 120, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn skip_nl_step(b:int, _i:int) -> int =
  let mlen = rd64(b, 136) in
  let pos = rd64(b, 144) in
  let st = rd64(b, 8) in
  let z = (st != 0 || pos >= mlen) ? wr64(b, 8, 1) :
    (buf_byte(b, 16384 + pos) == 10 ? (wr64(b, 144, pos + 1) + wr64(b, 8, 1)) : wr64(b, 144, pos + 1)) in
  z != 999999999 ? b : b;

effect(mmap)
fn check_manifest_line(b:int) -> int =
  let mlen = rd64(b, 136) in
  let pos = rd64(b, 144) in
  let flen = rd64(b, 232) in
  let has_room = (pos + 66 + flen <= mlen) ? 1 : 0 in
  let sep_ok = has_room == 1 ? ((buf_byte(b, 16384 + pos + 64) == 32 && (buf_byte(b, 16384 + pos + 65) == 32 || buf_byte(b, 16384 + pos + 65) == 42)) ? 1 : 0) : 0 in
  let end_ok = sep_ok == 1 ?
    ((pos + 66 + flen == mlen || buf_byte(b, 16384 + pos + 66 + flen) == 10 || buf_byte(b, 16384 + pos + 66 + flen) == 13) ? 1 : 0) : 0 in
  let z_ent = (pos + 66 < mlen && buf_byte(b, 16384 + pos + 64) == 32) ? wr64(b, 56, rd64(b, 56) + 1) : 0 in
  let z0 = z_ent + wr64(b, 120, 1) in
  let b1 = (z0 != 999999999 && end_ok == 1) ? iterate(cmp_m_fn_step, flen, b) : b in
  let fn_ok = (end_ok == 1 && rd64(b1, 120) == 1) ? 1 : 0 in
  let b2 = fn_ok == 1 ? iterate(cmp_m_hex_step, 64, b1) : b1 in
  let z1 = fn_ok == 1 ? wr64(b2, 192, rd64(b2, 120) == 1 ? 1 : 2) : 0 in
  z1 != 999999999 ? b2 : b2;

effect(mmap)
fn scan_manifest_step(b:int, _k:int) -> int =
  let mlen = rd64(b, 136) in
  let pos = rd64(b, 144) in
  (pos >= mlen) ? b :
  (let b1 = check_manifest_line(b) in
   let z0 = wr64(b1, 8, 0) in
   z0 != 999999999 ? iterate(skip_nl_step, 512, b1) : b1);

effect(mmap)
fn copy_fn_to_path_step(b:int, i:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 8 + i, buf_byte(b, 4096 + i)) in
  z != 999999999 ? b : b;

// Write common "batchXX/" into 3072+p and 3584+p, "SHA256SUMS" into 3584+p+8, "gs_greenchat_mjs_" into 4096
effect(mmap)
fn setup_common_prefix(b:int, idx:int) -> int =
  let p = rd64(b, 216) in
  let d1 = 48 + ((idx + 1) / 10) in
  let d0 = 48 + ((idx + 1) % 10) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) +
          buf_set_byte(b, 3072 + p + 5, d1) + buf_set_byte(b, 3072 + p + 6, d0) + buf_set_byte(b, 3072 + p + 7, 47) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) +
          buf_set_byte(b, 3584 + p + 5, d1) + buf_set_byte(b, 3584 + p + 6, d0) + buf_set_byte(b, 3584 + p + 7, 47) +
          buf_set_byte(b, 3584 + p + 8 + 0, 83) + buf_set_byte(b, 3584 + p + 8 + 1, 72) + buf_set_byte(b, 3584 + p + 8 + 2, 65) + buf_set_byte(b, 3584 + p + 8 + 3, 50) + buf_set_byte(b, 3584 + p + 8 + 4, 53) + buf_set_byte(b, 3584 + p + 8 + 5, 54) + buf_set_byte(b, 3584 + p + 8 + 6, 83) + buf_set_byte(b, 3584 + p + 8 + 7, 85) + buf_set_byte(b, 3584 + p + 8 + 8, 77) + buf_set_byte(b, 3584 + p + 8 + 9, 83) + buf_set_byte(b, 3584 + p + 8 + 10, 0) +
          buf_set_byte(b, 4096 + 0, 103) + buf_set_byte(b, 4096 + 1, 115) + buf_set_byte(b, 4096 + 2, 95) + buf_set_byte(b, 4096 + 3, 103) + buf_set_byte(b, 4096 + 4, 114) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 101) + buf_set_byte(b, 4096 + 7, 110) + buf_set_byte(b, 4096 + 8, 99) + buf_set_byte(b, 4096 + 9, 104) + buf_set_byte(b, 4096 + 10, 97) + buf_set_byte(b, 4096 + 11, 116) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 109) + buf_set_byte(b, 4096 + 14, 106) + buf_set_byte(b, 4096 + 15, 115) + buf_set_byte(b, 4096 + 16, 95) in
  z != 999999999 ? b : b;

effect(mmap)
fn finish_fn(b:int, slen:int) -> int =
  let p = rd64(b, 216) in
  let flen = 17 + slen + 4 in
  let z = buf_set_byte(b, 4096 + 17 + slen + 0, 46) + buf_set_byte(b, 4096 + 17 + slen + 1, 101) + buf_set_byte(b, 4096 + 17 + slen + 2, 108) + buf_set_byte(b, 4096 + 17 + slen + 3, 102) + buf_set_byte(b, 4096 + 17 + slen + 4, 0) + wr64(b, 232, flen) in
  let b1 = z != 999999999 ? iterate(copy_fn_to_path_step, flen + 1, b) : b in
  b1;

effect(mmap, openat, read, close)
fn verify_current_batch(b:int) -> int =
  let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
  fd < 0 ? 1 :
  (let z0 = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 136, fd) in
   let b1 = z0 != 999999999 ? iterate(read_file_elf_step, 1024, b) : b in
   let cl = sys_close(fd) in
   let got = rd64(b1, 0) in
   (cl < (0 - 1000000) || rd64(b1, 8) != 1 || got < 64) ? 2 :
   (check_elf64_zero_libc(b1, 65536, got) != 0 ? 3 :
    (let b2 = sha256_buf_hex(b1, 65536, got) in
     let mfd = sys_openat(0 - 100, b2 + 3584, 131072, 0) in
     mfd < 0 ? 4 :
     (let z1 = wr64(b2, 0, 0) + wr64(b2, 8, 0) + wr64(b2, 136, mfd) in
      let b3 = z1 != 999999999 ? iterate(read_file_m_step, 16, b2) : b2 in
      let mcl = sys_close(mfd) in
      let mlen = rd64(b3, 0) in
      (mcl < (0 - 1000000) || rd64(b3, 8) != 1 || mlen <= 0) ? 5 :
      (let z2 = wr64(b3, 136, mlen) + wr64(b3, 144, 0) + wr64(b3, 192, 0) in
       let b4 = z2 != 999999999 ? iterate(scan_manifest_step, 128, b3) : b3 in
       rd64(b4, 192) == 1 ? 0 : 6)))));

effect(mmap, write)
fn flush_out(b:int) -> int =
  let n = rd64(b, 208) in
  iterate(write_out_step, n, b);
fn arg_eq_selftest(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 115 && cli_argv_byte(a, 3) == 101 && cli_argv_byte(a, 4) == 108 && cli_argv_byte(a, 5) == 102 && cli_argv_byte(a, 6) == 116 && cli_argv_byte(a, 7) == 101 && cli_argv_byte(a, 8) == 115 && cli_argv_byte(a, 9) == 116 && cli_argv_byte(a, 10) == 0) ? 1 : 0;
fn arg_eq_verify(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 118 && cli_argv_byte(a, 3) == 101 && cli_argv_byte(a, 4) == 114 && cli_argv_byte(a, 5) == 105 && cli_argv_byte(a, 6) == 102 && cli_argv_byte(a, 7) == 121 && cli_argv_byte(a, 8) == 0) ? 1 : 0;
fn arg_eq_root(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 114 && cli_argv_byte(a, 3) == 111 && cli_argv_byte(a, 4) == 111 && cli_argv_byte(a, 5) == 116 && cli_argv_byte(a, 6) == 0) ? 1 : 0;
effect(mmap)
fn sha_eq_abc(b:int) -> int = (buf_byte(b, 1664 + 0) == 98 && buf_byte(b, 1664 + 1) == 97 && buf_byte(b, 1664 + 2) == 55 && buf_byte(b, 1664 + 3) == 56 && buf_byte(b, 1664 + 4) == 49 && buf_byte(b, 1664 + 5) == 54 && buf_byte(b, 1664 + 6) == 98 && buf_byte(b, 1664 + 7) == 102 && buf_byte(b, 1664 + 8) == 56 && buf_byte(b, 1664 + 9) == 102 && buf_byte(b, 1664 + 10) == 48 && buf_byte(b, 1664 + 11) == 49 && buf_byte(b, 1664 + 12) == 99 && buf_byte(b, 1664 + 13) == 102 && buf_byte(b, 1664 + 14) == 101 && buf_byte(b, 1664 + 15) == 97 && buf_byte(b, 1664 + 16) == 52 && buf_byte(b, 1664 + 17) == 49 && buf_byte(b, 1664 + 18) == 52 && buf_byte(b, 1664 + 19) == 49 && buf_byte(b, 1664 + 20) == 52 && buf_byte(b, 1664 + 21) == 48 && buf_byte(b, 1664 + 22) == 100 && buf_byte(b, 1664 + 23) == 101 && buf_byte(b, 1664 + 24) == 53 && buf_byte(b, 1664 + 25) == 100 && buf_byte(b, 1664 + 26) == 97 && buf_byte(b, 1664 + 27) == 101 && buf_byte(b, 1664 + 28) == 50 && buf_byte(b, 1664 + 29) == 50 && buf_byte(b, 1664 + 30) == 50 && buf_byte(b, 1664 + 31) == 51 && buf_byte(b, 1664 + 32) == 98 && buf_byte(b, 1664 + 33) == 48 && buf_byte(b, 1664 + 34) == 48 && buf_byte(b, 1664 + 35) == 51 && buf_byte(b, 1664 + 36) == 54 && buf_byte(b, 1664 + 37) == 49 && buf_byte(b, 1664 + 38) == 97 && buf_byte(b, 1664 + 39) == 51 && buf_byte(b, 1664 + 40) == 57 && buf_byte(b, 1664 + 41) == 54 && buf_byte(b, 1664 + 42) == 49 && buf_byte(b, 1664 + 43) == 55 && buf_byte(b, 1664 + 44) == 55 && buf_byte(b, 1664 + 45) == 97 && buf_byte(b, 1664 + 46) == 57 && buf_byte(b, 1664 + 47) == 99 && buf_byte(b, 1664 + 48) == 98 && buf_byte(b, 1664 + 49) == 52 && buf_byte(b, 1664 + 50) == 49 && buf_byte(b, 1664 + 51) == 48 && buf_byte(b, 1664 + 52) == 102 && buf_byte(b, 1664 + 53) == 102 && buf_byte(b, 1664 + 54) == 54 && buf_byte(b, 1664 + 55) == 49 && buf_byte(b, 1664 + 56) == 102 && buf_byte(b, 1664 + 57) == 50 && buf_byte(b, 1664 + 58) == 48 && buf_byte(b, 1664 + 59) == 48 && buf_byte(b, 1664 + 60) == 49 && buf_byte(b, 1664 + 61) == 53 && buf_byte(b, 1664 + 62) == 97 && buf_byte(b, 1664 + 63) == 100) ? 1 : 0;
effect(mmap)
fn out_selftest_ok(b:int) -> int =
  let b0 = out_ch(b, 71) in
  let b1 = out_ch(b0, 65) in
  let b2 = out_ch(b1, 84) in
  let b3 = out_ch(b2, 69) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 83) in
  let b6 = out_ch(b5, 69) in
  let b7 = out_ch(b6, 76) in
  let b8 = out_ch(b7, 70) in
  let b9 = out_ch(b8, 84) in
  let b10 = out_ch(b9, 69) in
  let b11 = out_ch(b10, 83) in
  let b12 = out_ch(b11, 84) in
  let b13 = out_ch(b12, 95) in
  let b14 = out_ch(b13, 79) in
  let b15 = out_ch(b14, 75) in
  let b16 = out_ch(b15, 61) in
  let b17 = out_ch(b16, 49) in
  let b18 = out_ch(b17, 47) in
  let b19 = out_ch(b18, 49) in
  let b20 = out_ch(b19, 10) in
  b20;
effect(mmap)
fn out_kat_fail(b:int) -> int =
  let b0 = out_ch(b, 83) in
  let b1 = out_ch(b0, 72) in
  let b2 = out_ch(b1, 65) in
  let b3 = out_ch(b2, 50) in
  let b4 = out_ch(b3, 53) in
  let b5 = out_ch(b4, 54) in
  let b6 = out_ch(b5, 95) in
  let b7 = out_ch(b6, 75) in
  let b8 = out_ch(b7, 65) in
  let b9 = out_ch(b8, 84) in
  let b10 = out_ch(b9, 95) in
  let b11 = out_ch(b10, 70) in
  let b12 = out_ch(b11, 65) in
  let b13 = out_ch(b12, 73) in
  let b14 = out_ch(b13, 76) in
  let b15 = out_ch(b14, 10) in
  b15;
effect(mmap)
fn out_trav(b:int) -> int =
  let b0 = out_ch(b, 69) in
  let b1 = out_ch(b0, 82) in
  let b2 = out_ch(b1, 82) in
  let b3 = out_ch(b2, 95) in
  let b4 = out_ch(b3, 82) in
  let b5 = out_ch(b4, 79) in
  let b6 = out_ch(b5, 79) in
  let b7 = out_ch(b6, 84) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 84) in
  let b10 = out_ch(b9, 82) in
  let b11 = out_ch(b10, 65) in
  let b12 = out_ch(b11, 86) in
  let b13 = out_ch(b12, 69) in
  let b14 = out_ch(b13, 82) in
  let b15 = out_ch(b14, 83) in
  let b16 = out_ch(b15, 65) in
  let b17 = out_ch(b16, 76) in
  let b18 = out_ch(b17, 10) in
  b18;
effect(mmap)
fn out_pass_p(b:int) -> int =
  let b0 = out_ch(b, 123) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 115) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 117) in
  let b7 = out_ch(b6, 115) in
  let b8 = out_ch(b7, 34) in
  let b9 = out_ch(b8, 58) in
  let b10 = out_ch(b9, 34) in
  let b11 = out_ch(b10, 80) in
  let b12 = out_ch(b11, 65) in
  let b13 = out_ch(b12, 83) in
  let b14 = out_ch(b13, 83) in
  let b15 = out_ch(b14, 34) in
  let b16 = out_ch(b15, 44) in
  let b17 = out_ch(b16, 34) in
  let b18 = out_ch(b17, 112) in
  let b19 = out_ch(b18, 97) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 115) in
  let b22 = out_ch(b21, 101) in
  let b23 = out_ch(b22, 100) in
  let b24 = out_ch(b23, 34) in
  let b25 = out_ch(b24, 58) in
  let b26 = out_ch(b25, 53) in
  let b27 = out_ch(b26, 53) in
  let b28 = out_ch(b27, 44) in
  let b29 = out_ch(b28, 34) in
  let b30 = out_ch(b29, 116) in
  let b31 = out_ch(b30, 111) in
  let b32 = out_ch(b31, 116) in
  let b33 = out_ch(b32, 97) in
  let b34 = out_ch(b33, 108) in
  let b35 = out_ch(b34, 34) in
  let b36 = out_ch(b35, 58) in
  let b37 = out_ch(b36, 53) in
  let b38 = out_ch(b37, 53) in
  let b39 = out_ch(b38, 44) in
  let b40 = out_ch(b39, 34) in
  let b41 = out_ch(b40, 115) in
  let b42 = out_ch(b41, 104) in
  let b43 = out_ch(b42, 97) in
  let b44 = out_ch(b43, 95) in
  let b45 = out_ch(b44, 101) in
  let b46 = out_ch(b45, 110) in
  let b47 = out_ch(b46, 116) in
  let b48 = out_ch(b47, 114) in
  let b49 = out_ch(b48, 105) in
  let b50 = out_ch(b49, 101) in
  let b51 = out_ch(b50, 115) in
  let b52 = out_ch(b51, 34) in
  let b53 = out_ch(b52, 58) in
  b53;
effect(mmap)
fn out_pass_s(b:int) -> int =
  let b0 = out_ch(b, 44) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 105) in
  let b3 = out_ch(b2, 110) in
  let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 101) in
  let b6 = out_ch(b5, 114) in
  let b7 = out_ch(b6, 112) in
  let b8 = out_ch(b7, 34) in
  let b9 = out_ch(b8, 58) in
  let b10 = out_ch(b9, 48) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 100) in
  let b14 = out_ch(b13, 121) in
  let b15 = out_ch(b14, 110) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 115) in
  let b18 = out_ch(b17, 101) in
  let b19 = out_ch(b18, 99) in
  let b20 = out_ch(b19, 34) in
  let b21 = out_ch(b20, 58) in
  let b22 = out_ch(b21, 48) in
  let b23 = out_ch(b22, 125) in
  let b24 = out_ch(b23, 10) in
  b24;
effect(mmap)
fn out_fail_p(b:int) -> int =
  let b0 = out_ch(b, 123) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 115) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 117) in
  let b7 = out_ch(b6, 115) in
  let b8 = out_ch(b7, 34) in
  let b9 = out_ch(b8, 58) in
  let b10 = out_ch(b9, 34) in
  let b11 = out_ch(b10, 70) in
  let b12 = out_ch(b11, 65) in
  let b13 = out_ch(b12, 73) in
  let b14 = out_ch(b13, 76) in
  let b15 = out_ch(b14, 34) in
  let b16 = out_ch(b15, 44) in
  let b17 = out_ch(b16, 34) in
  let b18 = out_ch(b17, 112) in
  let b19 = out_ch(b18, 97) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 115) in
  let b22 = out_ch(b21, 101) in
  let b23 = out_ch(b22, 100) in
  let b24 = out_ch(b23, 34) in
  let b25 = out_ch(b24, 58) in
  b25;
effect(mmap)
fn out_fail_m(b:int) -> int =
  let b0 = out_ch(b, 44) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 116) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 108) in
  let b7 = out_ch(b6, 34) in
  let b8 = out_ch(b7, 58) in
  let b9 = out_ch(b8, 53) in
  let b10 = out_ch(b9, 53) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 102) in
  let b14 = out_ch(b13, 105) in
  let b15 = out_ch(b14, 114) in
  let b16 = out_ch(b15, 115) in
  let b17 = out_ch(b16, 116) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 102) in
  let b20 = out_ch(b19, 97) in
  let b21 = out_ch(b20, 105) in
  let b22 = out_ch(b21, 108) in
  let b23 = out_ch(b22, 95) in
  let b24 = out_ch(b23, 105) in
  let b25 = out_ch(b24, 100) in
  let b26 = out_ch(b25, 120) in
  let b27 = out_ch(b26, 34) in
  let b28 = out_ch(b27, 58) in
  b28;
effect(mmap)
fn out_fail_c(b:int) -> int =
  let b0 = out_ch(b, 44) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 101) in
  let b3 = out_ch(b2, 114) in
  let b4 = out_ch(b3, 114) in
  let b5 = out_ch(b4, 95) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 111) in
  let b8 = out_ch(b7, 100) in
  let b9 = out_ch(b8, 101) in
  let b10 = out_ch(b9, 34) in
  let b11 = out_ch(b10, 58) in
  b11;
effect(mmap)
fn out_fail_s(b:int) -> int =
  let b0 = out_ch(b, 125) in
  let b1 = out_ch(b0, 10) in
  b1;
effect(mmap)
fn stem_0(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 112) + buf_set_byte(b, 4096 + 17 + 1, 117) + buf_set_byte(b, 4096 + 17 + 2, 114) + buf_set_byte(b, 4096 + 17 + 3, 99) + buf_set_byte(b, 4096 + 17 + 4, 104) + buf_set_byte(b, 4096 + 17 + 5, 97) + buf_set_byte(b, 4096 + 17 + 6, 115) + buf_set_byte(b, 4096 + 17 + 7, 101) + buf_set_byte(b, 4096 + 17 + 8, 95) + buf_set_byte(b, 4096 + 17 + 9, 114) + buf_set_byte(b, 4096 + 17 + 10, 111) + buf_set_byte(b, 4096 + 17 + 11, 117) + buf_set_byte(b, 4096 + 17 + 12, 116) + buf_set_byte(b, 4096 + 17 + 13, 101) + buf_set_byte(b, 4096 + 17 + 14, 114) in
  z != 999999999 ? 15 : 15;

effect(mmap)
fn stem_1(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 99) + buf_set_byte(b, 4096 + 17 + 1, 97) + buf_set_byte(b, 4096 + 17 + 2, 112) + buf_set_byte(b, 4096 + 17 + 3, 105) + buf_set_byte(b, 4096 + 17 + 4, 116) + buf_set_byte(b, 4096 + 17 + 5, 97) + buf_set_byte(b, 4096 + 17 + 6, 108) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 114) + buf_set_byte(b, 4096 + 17 + 9, 105) + buf_set_byte(b, 4096 + 17 + 10, 115) + buf_set_byte(b, 4096 + 17 + 11, 107) + buf_set_byte(b, 4096 + 17 + 12, 95) + buf_set_byte(b, 4096 + 17 + 13, 103) + buf_set_byte(b, 4096 + 17 + 14, 97) + buf_set_byte(b, 4096 + 17 + 15, 116) + buf_set_byte(b, 4096 + 17 + 16, 101) + buf_set_byte(b, 4096 + 17 + 17, 115) in
  z != 999999999 ? 18 : 18;

effect(mmap)
fn stem_2(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 100) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 120) + buf_set_byte(b, 4096 + 17 + 3, 95) + buf_set_byte(b, 4096 + 17 + 4, 115) + buf_set_byte(b, 4096 + 17 + 5, 112) + buf_set_byte(b, 4096 + 17 + 6, 111) + buf_set_byte(b, 4096 + 17 + 7, 116) + buf_set_byte(b, 4096 + 17 + 8, 95) + buf_set_byte(b, 4096 + 17 + 9, 99) + buf_set_byte(b, 4096 + 17 + 10, 111) + buf_set_byte(b, 4096 + 17 + 11, 115) + buf_set_byte(b, 4096 + 17 + 12, 116) + buf_set_byte(b, 4096 + 17 + 13, 115) in
  z != 999999999 ? 14 : 14;

effect(mmap)
fn stem_3(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 100) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 120) + buf_set_byte(b, 4096 + 17 + 3, 95) + buf_set_byte(b, 4096 + 17 + 4, 115) + buf_set_byte(b, 4096 + 17 + 5, 112) + buf_set_byte(b, 4096 + 17 + 6, 111) + buf_set_byte(b, 4096 + 17 + 7, 116) + buf_set_byte(b, 4096 + 17 + 8, 95) + buf_set_byte(b, 4096 + 17 + 9, 101) + buf_set_byte(b, 4096 + 17 + 10, 99) + buf_set_byte(b, 4096 + 17 + 11, 111) + buf_set_byte(b, 4096 + 17 + 12, 110) + buf_set_byte(b, 4096 + 17 + 13, 111) + buf_set_byte(b, 4096 + 17 + 14, 109) + buf_set_byte(b, 4096 + 17 + 15, 105) + buf_set_byte(b, 4096 + 17 + 16, 99) + buf_set_byte(b, 4096 + 17 + 17, 115) in
  z != 999999999 ? 18 : 18;

effect(mmap)
fn stem_4(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 100) + buf_set_byte(b, 4096 + 17 + 1, 105) + buf_set_byte(b, 4096 + 17 + 2, 115) + buf_set_byte(b, 4096 + 17 + 3, 112) + buf_set_byte(b, 4096 + 17 + 4, 117) + buf_set_byte(b, 4096 + 17 + 5, 116) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 114) + buf_set_byte(b, 4096 + 17 + 9, 117) + buf_set_byte(b, 4096 + 17 + 10, 108) + buf_set_byte(b, 4096 + 17 + 11, 101) + buf_set_byte(b, 4096 + 17 + 12, 115) in
  z != 999999999 ? 13 : 13;

effect(mmap)
fn stem_5(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 121) + buf_set_byte(b, 4096 + 17 + 1, 105) + buf_set_byte(b, 4096 + 17 + 2, 101) + buf_set_byte(b, 4096 + 17 + 3, 108) + buf_set_byte(b, 4096 + 17 + 4, 100) + buf_set_byte(b, 4096 + 17 + 5, 95) + buf_set_byte(b, 4096 + 17 + 6, 98) + buf_set_byte(b, 4096 + 17 + 7, 101) + buf_set_byte(b, 4096 + 17 + 8, 110) + buf_set_byte(b, 4096 + 17 + 9, 99) + buf_set_byte(b, 4096 + 17 + 10, 104) + buf_set_byte(b, 4096 + 17 + 11, 109) + buf_set_byte(b, 4096 + 17 + 12, 97) + buf_set_byte(b, 4096 + 17 + 13, 114) + buf_set_byte(b, 4096 + 17 + 14, 107) + buf_set_byte(b, 4096 + 17 + 15, 95) + buf_set_byte(b, 4096 + 17 + 16, 115) + buf_set_byte(b, 4096 + 17 + 17, 104) + buf_set_byte(b, 4096 + 17 + 18, 97) + buf_set_byte(b, 4096 + 17 + 19, 100) + buf_set_byte(b, 4096 + 17 + 20, 111) + buf_set_byte(b, 4096 + 17 + 21, 119) in
  z != 999999999 ? 22 : 22;

effect(mmap)
fn stem_6(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 101) + buf_set_byte(b, 4096 + 17 + 1, 120) + buf_set_byte(b, 4096 + 17 + 2, 116) + buf_set_byte(b, 4096 + 17 + 3, 101) + buf_set_byte(b, 4096 + 17 + 4, 114) + buf_set_byte(b, 4096 + 17 + 5, 110) + buf_set_byte(b, 4096 + 17 + 6, 97) + buf_set_byte(b, 4096 + 17 + 7, 108) + buf_set_byte(b, 4096 + 17 + 8, 95) + buf_set_byte(b, 4096 + 17 + 9, 109) + buf_set_byte(b, 4096 + 17 + 10, 97) + buf_set_byte(b, 4096 + 17 + 11, 114) + buf_set_byte(b, 4096 + 17 + 12, 107) + buf_set_byte(b, 4096 + 17 + 13, 101) + buf_set_byte(b, 4096 + 17 + 14, 116) + buf_set_byte(b, 4096 + 17 + 15, 95) + buf_set_byte(b, 4096 + 17 + 16, 101) + buf_set_byte(b, 4096 + 17 + 17, 120) + buf_set_byte(b, 4096 + 17 + 18, 112) + buf_set_byte(b, 4096 + 17 + 19, 111) + buf_set_byte(b, 4096 + 17 + 20, 115) + buf_set_byte(b, 4096 + 17 + 21, 117) + buf_set_byte(b, 4096 + 17 + 22, 114) + buf_set_byte(b, 4096 + 17 + 23, 101) + buf_set_byte(b, 4096 + 17 + 24, 95) + buf_set_byte(b, 4096 + 17 + 25, 112) + buf_set_byte(b, 4096 + 17 + 26, 111) + buf_set_byte(b, 4096 + 17 + 27, 108) + buf_set_byte(b, 4096 + 17 + 28, 105) + buf_set_byte(b, 4096 + 17 + 29, 99) + buf_set_byte(b, 4096 + 17 + 30, 121) in
  z != 999999999 ? 31 : 31;

effect(mmap)
fn stem_7(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 121) + buf_set_byte(b, 4096 + 17 + 1, 105) + buf_set_byte(b, 4096 + 17 + 2, 101) + buf_set_byte(b, 4096 + 17 + 3, 108) + buf_set_byte(b, 4096 + 17 + 4, 100) + buf_set_byte(b, 4096 + 17 + 5, 95) + buf_set_byte(b, 4096 + 17 + 6, 109) + buf_set_byte(b, 4096 + 17 + 7, 97) + buf_set_byte(b, 4096 + 17 + 8, 114) + buf_set_byte(b, 4096 + 17 + 9, 103) + buf_set_byte(b, 4096 + 17 + 10, 105) + buf_set_byte(b, 4096 + 17 + 11, 110) + buf_set_byte(b, 4096 + 17 + 12, 95) + buf_set_byte(b, 4096 + 17 + 13, 114) + buf_set_byte(b, 4096 + 17 + 14, 101) + buf_set_byte(b, 4096 + 17 + 15, 116) + buf_set_byte(b, 4096 + 17 + 16, 101) + buf_set_byte(b, 4096 + 17 + 17, 110) + buf_set_byte(b, 4096 + 17 + 18, 116) + buf_set_byte(b, 4096 + 17 + 19, 105) + buf_set_byte(b, 4096 + 17 + 20, 111) + buf_set_byte(b, 4096 + 17 + 21, 110) in
  z != 999999999 ? 22 : 22;

effect(mmap)
fn stem_8(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 99) + buf_set_byte(b, 4096 + 17 + 1, 97) + buf_set_byte(b, 4096 + 17 + 2, 112) + buf_set_byte(b, 4096 + 17 + 3, 105) + buf_set_byte(b, 4096 + 17 + 4, 116) + buf_set_byte(b, 4096 + 17 + 5, 97) + buf_set_byte(b, 4096 + 17 + 6, 108) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 108) + buf_set_byte(b, 4096 + 17 + 9, 105) + buf_set_byte(b, 4096 + 17 + 10, 113) + buf_set_byte(b, 4096 + 17 + 11, 117) + buf_set_byte(b, 4096 + 17 + 12, 105) + buf_set_byte(b, 4096 + 17 + 13, 100) + buf_set_byte(b, 4096 + 17 + 14, 105) + buf_set_byte(b, 4096 + 17 + 15, 116) + buf_set_byte(b, 4096 + 17 + 16, 121) + buf_set_byte(b, 4096 + 17 + 17, 95) + buf_set_byte(b, 4096 + 17 + 18, 115) + buf_set_byte(b, 4096 + 17 + 19, 116) + buf_set_byte(b, 4096 + 17 + 20, 114) + buf_set_byte(b, 4096 + 17 + 21, 101) + buf_set_byte(b, 4096 + 17 + 22, 115) + buf_set_byte(b, 4096 + 17 + 23, 115) in
  z != 999999999 ? 24 : 24;

effect(mmap)
fn stem_9(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 102) + buf_set_byte(b, 4096 + 17 + 1, 105) + buf_set_byte(b, 4096 + 17 + 2, 110) + buf_set_byte(b, 4096 + 17 + 3, 97) + buf_set_byte(b, 4096 + 17 + 4, 110) + buf_set_byte(b, 4096 + 17 + 5, 99) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 116) + buf_set_byte(b, 4096 + 17 + 9, 101) + buf_set_byte(b, 4096 + 17 + 10, 99) + buf_set_byte(b, 4096 + 17 + 11, 104) + buf_set_byte(b, 4096 + 17 + 12, 110) + buf_set_byte(b, 4096 + 17 + 13, 105) + buf_set_byte(b, 4096 + 17 + 14, 99) + buf_set_byte(b, 4096 + 17 + 15, 97) + buf_set_byte(b, 4096 + 17 + 16, 108) + buf_set_byte(b, 4096 + 17 + 17, 95) + buf_set_byte(b, 4096 + 17 + 18, 112) + buf_set_byte(b, 4096 + 17 + 19, 114) + buf_set_byte(b, 4096 + 17 + 20, 101) + buf_set_byte(b, 4096 + 17 + 21, 102) + buf_set_byte(b, 4096 + 17 + 22, 108) + buf_set_byte(b, 4096 + 17 + 23, 105) + buf_set_byte(b, 4096 + 17 + 24, 103) + buf_set_byte(b, 4096 + 17 + 25, 104) + buf_set_byte(b, 4096 + 17 + 26, 116) in
  z != 999999999 ? 27 : 27;

effect(mmap)
fn stem_10(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 121) + buf_set_byte(b, 4096 + 17 + 1, 105) + buf_set_byte(b, 4096 + 17 + 2, 101) + buf_set_byte(b, 4096 + 17 + 3, 108) + buf_set_byte(b, 4096 + 17 + 4, 100) + buf_set_byte(b, 4096 + 17 + 5, 95) + buf_set_byte(b, 4096 + 17 + 6, 112) + buf_set_byte(b, 4096 + 17 + 7, 111) + buf_set_byte(b, 4096 + 17 + 8, 108) + buf_set_byte(b, 4096 + 17 + 9, 105) + buf_set_byte(b, 4096 + 17 + 10, 99) + buf_set_byte(b, 4096 + 17 + 11, 121) in
  z != 999999999 ? 12 : 12;

effect(mmap)
fn stem_11(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 121) + buf_set_byte(b, 4096 + 17 + 1, 105) + buf_set_byte(b, 4096 + 17 + 2, 101) + buf_set_byte(b, 4096 + 17 + 3, 108) + buf_set_byte(b, 4096 + 17 + 4, 100) + buf_set_byte(b, 4096 + 17 + 5, 95) + buf_set_byte(b, 4096 + 17 + 6, 114) + buf_set_byte(b, 4096 + 17 + 7, 101) + buf_set_byte(b, 4096 + 17 + 8, 119) + buf_set_byte(b, 4096 + 17 + 9, 97) + buf_set_byte(b, 4096 + 17 + 10, 114) + buf_set_byte(b, 4096 + 17 + 11, 100) + buf_set_byte(b, 4096 + 17 + 12, 95) + buf_set_byte(b, 4096 + 17 + 13, 115) + buf_set_byte(b, 4096 + 17 + 14, 104) + buf_set_byte(b, 4096 + 17 + 15, 97) + buf_set_byte(b, 4096 + 17 + 16, 100) + buf_set_byte(b, 4096 + 17 + 17, 111) + buf_set_byte(b, 4096 + 17 + 18, 119) in
  z != 999999999 ? 19 : 19;

effect(mmap)
fn stem_12(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 101) + buf_set_byte(b, 4096 + 17 + 1, 118) + buf_set_byte(b, 4096 + 17 + 2, 109) + buf_set_byte(b, 4096 + 17 + 3, 95) + buf_set_byte(b, 4096 + 17 + 4, 102) + buf_set_byte(b, 4096 + 17 + 5, 101) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 99) + buf_set_byte(b, 4096 + 17 + 9, 111) + buf_set_byte(b, 4096 + 17 + 10, 109) + buf_set_byte(b, 4096 + 17 + 11, 112) + buf_set_byte(b, 4096 + 17 + 12, 111) + buf_set_byte(b, 4096 + 17 + 13, 110) + buf_set_byte(b, 4096 + 17 + 14, 101) + buf_set_byte(b, 4096 + 17 + 15, 110) + buf_set_byte(b, 4096 + 17 + 16, 116) + buf_set_byte(b, 4096 + 17 + 17, 115) in
  z != 999999999 ? 18 : 18;

effect(mmap)
fn stem_13(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 112) + buf_set_byte(b, 4096 + 17 + 1, 114) + buf_set_byte(b, 4096 + 17 + 2, 105) + buf_set_byte(b, 4096 + 17 + 3, 118) + buf_set_byte(b, 4096 + 17 + 4, 97) + buf_set_byte(b, 4096 + 17 + 5, 99) + buf_set_byte(b, 4096 + 17 + 6, 121) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 112) + buf_set_byte(b, 4096 + 17 + 9, 111) + buf_set_byte(b, 4096 + 17 + 10, 108) + buf_set_byte(b, 4096 + 17 + 11, 105) + buf_set_byte(b, 4096 + 17 + 12, 99) + buf_set_byte(b, 4096 + 17 + 13, 121) in
  z != 999999999 ? 14 : 14;

effect(mmap)
fn stem_14(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 103) + buf_set_byte(b, 4096 + 17 + 1, 117) + buf_set_byte(b, 4096 + 17 + 2, 115) + buf_set_byte(b, 4096 + 17 + 3, 100) + buf_set_byte(b, 4096 + 17 + 4, 95) + buf_set_byte(b, 4096 + 17 + 5, 114) + buf_set_byte(b, 4096 + 17 + 6, 105) + buf_set_byte(b, 4096 + 17 + 7, 115) + buf_set_byte(b, 4096 + 17 + 8, 107) in
  z != 999999999 ? 9 : 9;

effect(mmap)
fn stem_15(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 101) + buf_set_byte(b, 4096 + 17 + 1, 99) + buf_set_byte(b, 4096 + 17 + 2, 111) + buf_set_byte(b, 4096 + 17 + 3, 110) + buf_set_byte(b, 4096 + 17 + 4, 111) + buf_set_byte(b, 4096 + 17 + 5, 109) + buf_set_byte(b, 4096 + 17 + 6, 105) + buf_set_byte(b, 4096 + 17 + 7, 99) + buf_set_byte(b, 4096 + 17 + 8, 95) + buf_set_byte(b, 4096 + 17 + 9, 112) + buf_set_byte(b, 4096 + 17 + 10, 111) + buf_set_byte(b, 4096 + 17 + 11, 108) + buf_set_byte(b, 4096 + 17 + 12, 105) + buf_set_byte(b, 4096 + 17 + 13, 99) + buf_set_byte(b, 4096 + 17 + 14, 121) in
  z != 999999999 ? 15 : 15;

effect(mmap)
fn stem_16(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 121) + buf_set_byte(b, 4096 + 17 + 1, 105) + buf_set_byte(b, 4096 + 17 + 2, 101) + buf_set_byte(b, 4096 + 17 + 3, 108) + buf_set_byte(b, 4096 + 17 + 4, 100) + buf_set_byte(b, 4096 + 17 + 5, 95) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 108) + buf_set_byte(b, 4096 + 17 + 8, 105) + buf_set_byte(b, 4096 + 17 + 9, 103) + buf_set_byte(b, 4096 + 17 + 10, 105) + buf_set_byte(b, 4096 + 17 + 11, 98) + buf_set_byte(b, 4096 + 17 + 12, 105) + buf_set_byte(b, 4096 + 17 + 13, 108) + buf_set_byte(b, 4096 + 17 + 14, 105) + buf_set_byte(b, 4096 + 17 + 15, 116) + buf_set_byte(b, 4096 + 17 + 16, 121) in
  z != 999999999 ? 17 : 17;

effect(mmap)
fn stem_17(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 99) + buf_set_byte(b, 4096 + 17 + 1, 104) + buf_set_byte(b, 4096 + 17 + 2, 97) + buf_set_byte(b, 4096 + 17 + 3, 105) + buf_set_byte(b, 4096 + 17 + 4, 110) + buf_set_byte(b, 4096 + 17 + 5, 95) + buf_set_byte(b, 4096 + 17 + 6, 100) + buf_set_byte(b, 4096 + 17 + 7, 101) + buf_set_byte(b, 4096 + 17 + 8, 115) + buf_set_byte(b, 4096 + 17 + 9, 116) + buf_set_byte(b, 4096 + 17 + 10, 105) + buf_set_byte(b, 4096 + 17 + 11, 110) + buf_set_byte(b, 4096 + 17 + 12, 97) + buf_set_byte(b, 4096 + 17 + 13, 116) + buf_set_byte(b, 4096 + 17 + 14, 105) + buf_set_byte(b, 4096 + 17 + 15, 111) + buf_set_byte(b, 4096 + 17 + 16, 110) in
  z != 999999999 ? 17 : 17;

effect(mmap)
fn stem_18(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 99) + buf_set_byte(b, 4096 + 17 + 1, 111) + buf_set_byte(b, 4096 + 17 + 2, 110) + buf_set_byte(b, 4096 + 17 + 3, 102) + buf_set_byte(b, 4096 + 17 + 4, 101) + buf_set_byte(b, 4096 + 17 + 5, 114) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 110) + buf_set_byte(b, 4096 + 17 + 8, 99) + buf_set_byte(b, 4096 + 17 + 9, 101) + buf_set_byte(b, 4096 + 17 + 10, 95) + buf_set_byte(b, 4096 + 17 + 11, 97) + buf_set_byte(b, 4096 + 17 + 12, 117) + buf_set_byte(b, 4096 + 17 + 13, 116) + buf_set_byte(b, 4096 + 17 + 14, 104) in
  z != 999999999 ? 15 : 15;

effect(mmap)
fn stem_19(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 117) + buf_set_byte(b, 4096 + 17 + 1, 116) + buf_set_byte(b, 4096 + 17 + 2, 105) + buf_set_byte(b, 4096 + 17 + 3, 108) + buf_set_byte(b, 4096 + 17 + 4, 95) + buf_set_byte(b, 4096 + 17 + 5, 116) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 120) + buf_set_byte(b, 4096 + 17 + 8, 116) in
  z != 999999999 ? 9 : 9;

effect(mmap)
fn stem_20(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 112) + buf_set_byte(b, 4096 + 17 + 1, 111) + buf_set_byte(b, 4096 + 17 + 2, 119) in
  z != 999999999 ? 3 : 3;

effect(mmap)
fn stem_21(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 98) + buf_set_byte(b, 4096 + 17 + 1, 111) + buf_set_byte(b, 4096 + 17 + 2, 116) + buf_set_byte(b, 4096 + 17 + 3, 95) + buf_set_byte(b, 4096 + 17 + 4, 115) + buf_set_byte(b, 4096 + 17 + 5, 99) + buf_set_byte(b, 4096 + 17 + 6, 111) + buf_set_byte(b, 4096 + 17 + 7, 112) + buf_set_byte(b, 4096 + 17 + 8, 101) + buf_set_byte(b, 4096 + 17 + 9, 115) in
  z != 999999999 ? 10 : 10;

effect(mmap)
fn stem_22(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 115) + buf_set_byte(b, 4096 + 17 + 1, 111) + buf_set_byte(b, 4096 + 17 + 2, 99) + buf_set_byte(b, 4096 + 17 + 3, 105) + buf_set_byte(b, 4096 + 17 + 4, 97) + buf_set_byte(b, 4096 + 17 + 5, 108) + buf_set_byte(b, 4096 + 17 + 6, 95) + buf_set_byte(b, 4096 + 17 + 7, 99) + buf_set_byte(b, 4096 + 17 + 8, 111) + buf_set_byte(b, 4096 + 17 + 9, 110) + buf_set_byte(b, 4096 + 17 + 10, 116) + buf_set_byte(b, 4096 + 17 + 11, 101) + buf_set_byte(b, 4096 + 17 + 12, 110) + buf_set_byte(b, 4096 + 17 + 13, 116) in
  z != 999999999 ? 14 : 14;

effect(mmap)
fn stem_23(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 111) + buf_set_byte(b, 4096 + 17 + 1, 102) + buf_set_byte(b, 4096 + 17 + 2, 102) + buf_set_byte(b, 4096 + 17 + 3, 103) + buf_set_byte(b, 4096 + 17 + 4, 114) + buf_set_byte(b, 4096 + 17 + 5, 105) + buf_set_byte(b, 4096 + 17 + 6, 100) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 107) + buf_set_byte(b, 4096 + 17 + 9, 101) + buf_set_byte(b, 4096 + 17 + 10, 121) + buf_set_byte(b, 4096 + 17 + 11, 115) in
  z != 999999999 ? 12 : 12;

effect(mmap)
fn stem_24(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 114) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 97) + buf_set_byte(b, 4096 + 17 + 3, 99) + buf_set_byte(b, 4096 + 17 + 4, 116) + buf_set_byte(b, 4096 + 17 + 5, 105) + buf_set_byte(b, 4096 + 17 + 6, 111) + buf_set_byte(b, 4096 + 17 + 7, 110) + buf_set_byte(b, 4096 + 17 + 8, 95) + buf_set_byte(b, 4096 + 17 + 9, 112) + buf_set_byte(b, 4096 + 17 + 10, 111) + buf_set_byte(b, 4096 + 17 + 11, 108) + buf_set_byte(b, 4096 + 17 + 12, 105) + buf_set_byte(b, 4096 + 17 + 13, 99) + buf_set_byte(b, 4096 + 17 + 14, 121) in
  z != 999999999 ? 15 : 15;

effect(mmap)
fn stem_25(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 109) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 115) + buf_set_byte(b, 4096 + 17 + 3, 115) + buf_set_byte(b, 4096 + 17 + 4, 97) + buf_set_byte(b, 4096 + 17 + 5, 103) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 99) + buf_set_byte(b, 4096 + 17 + 9, 111) + buf_set_byte(b, 4096 + 17 + 10, 110) + buf_set_byte(b, 4096 + 17 + 11, 116) + buf_set_byte(b, 4096 + 17 + 12, 114) + buf_set_byte(b, 4096 + 17 + 13, 97) + buf_set_byte(b, 4096 + 17 + 14, 99) + buf_set_byte(b, 4096 + 17 + 15, 116) in
  z != 999999999 ? 16 : 16;

effect(mmap)
fn stem_26(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 119) + buf_set_byte(b, 4096 + 17 + 1, 97) + buf_set_byte(b, 4096 + 17 + 2, 108) + buf_set_byte(b, 4096 + 17 + 3, 108) + buf_set_byte(b, 4096 + 17 + 4, 101) + buf_set_byte(b, 4096 + 17 + 5, 116) + buf_set_byte(b, 4096 + 17 + 6, 95) + buf_set_byte(b, 4096 + 17 + 7, 115) + buf_set_byte(b, 4096 + 17 + 8, 101) + buf_set_byte(b, 4096 + 17 + 9, 116) + buf_set_byte(b, 4096 + 17 + 10, 116) + buf_set_byte(b, 4096 + 17 + 11, 108) + buf_set_byte(b, 4096 + 17 + 12, 101) + buf_set_byte(b, 4096 + 17 + 13, 109) + buf_set_byte(b, 4096 + 17 + 14, 101) + buf_set_byte(b, 4096 + 17 + 15, 110) + buf_set_byte(b, 4096 + 17 + 16, 116) in
  z != 999999999 ? 17 : 17;

effect(mmap)
fn stem_27(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 103) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 111) + buf_set_byte(b, 4096 + 17 + 3, 95) + buf_set_byte(b, 4096 + 17 + 4, 114) + buf_set_byte(b, 4096 + 17 + 5, 101) + buf_set_byte(b, 4096 + 17 + 6, 103) + buf_set_byte(b, 4096 + 17 + 7, 105) + buf_set_byte(b, 4096 + 17 + 8, 111) + buf_set_byte(b, 4096 + 17 + 9, 110) in
  z != 999999999 ? 10 : 10;

effect(mmap)
fn stem_28(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 105) + buf_set_byte(b, 4096 + 17 + 1, 109) + buf_set_byte(b, 4096 + 17 + 2, 97) + buf_set_byte(b, 4096 + 17 + 3, 103) + buf_set_byte(b, 4096 + 17 + 4, 101) + buf_set_byte(b, 4096 + 17 + 5, 115) + buf_set_byte(b, 4096 + 17 + 6, 105) + buf_set_byte(b, 4096 + 17 + 7, 122) + buf_set_byte(b, 4096 + 17 + 8, 101) in
  z != 999999999 ? 9 : 9;

effect(mmap)
fn stem_29(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 101) + buf_set_byte(b, 4096 + 17 + 1, 120) + buf_set_byte(b, 4096 + 17 + 2, 97) + buf_set_byte(b, 4096 + 17 + 3, 99) + buf_set_byte(b, 4096 + 17 + 4, 116) + buf_set_byte(b, 4096 + 17 + 5, 95) + buf_set_byte(b, 4096 + 17 + 6, 97) + buf_set_byte(b, 4096 + 17 + 7, 109) + buf_set_byte(b, 4096 + 17 + 8, 111) + buf_set_byte(b, 4096 + 17 + 9, 117) + buf_set_byte(b, 4096 + 17 + 10, 110) + buf_set_byte(b, 4096 + 17 + 11, 116) in
  z != 999999999 ? 12 : 12;

effect(mmap)
fn stem_30(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 102) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 101) + buf_set_byte(b, 4096 + 17 + 3, 95) + buf_set_byte(b, 4096 + 17 + 4, 112) + buf_set_byte(b, 4096 + 17 + 5, 111) + buf_set_byte(b, 4096 + 17 + 6, 108) + buf_set_byte(b, 4096 + 17 + 7, 105) + buf_set_byte(b, 4096 + 17 + 8, 99) + buf_set_byte(b, 4096 + 17 + 9, 121) in
  z != 999999999 ? 10 : 10;

effect(mmap)
fn stem_31(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 112) + buf_set_byte(b, 4096 + 17 + 1, 50) + buf_set_byte(b, 4096 + 17 + 2, 112) + buf_set_byte(b, 4096 + 17 + 3, 95) + buf_set_byte(b, 4096 + 17 + 4, 109) + buf_set_byte(b, 4096 + 17 + 5, 101) + buf_set_byte(b, 4096 + 17 + 6, 114) + buf_set_byte(b, 4096 + 17 + 7, 99) + buf_set_byte(b, 4096 + 17 + 8, 104) + buf_set_byte(b, 4096 + 17 + 9, 97) + buf_set_byte(b, 4096 + 17 + 10, 110) + buf_set_byte(b, 4096 + 17 + 11, 116) + buf_set_byte(b, 4096 + 17 + 12, 95) + buf_set_byte(b, 4096 + 17 + 13, 115) + buf_set_byte(b, 4096 + 17 + 14, 99) + buf_set_byte(b, 4096 + 17 + 15, 104) + buf_set_byte(b, 4096 + 17 + 16, 101) + buf_set_byte(b, 4096 + 17 + 17, 100) + buf_set_byte(b, 4096 + 17 + 18, 117) + buf_set_byte(b, 4096 + 17 + 19, 108) + buf_set_byte(b, 4096 + 17 + 20, 101) in
  z != 999999999 ? 21 : 21;

effect(mmap)
fn stem_32(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 103) + buf_set_byte(b, 4096 + 17 + 1, 114) + buf_set_byte(b, 4096 + 17 + 2, 101) + buf_set_byte(b, 4096 + 17 + 3, 101) + buf_set_byte(b, 4096 + 17 + 4, 110) + buf_set_byte(b, 4096 + 17 + 5, 95) + buf_set_byte(b, 4096 + 17 + 6, 97) + buf_set_byte(b, 4096 + 17 + 7, 115) + buf_set_byte(b, 4096 + 17 + 8, 115) + buf_set_byte(b, 4096 + 17 + 9, 101) + buf_set_byte(b, 4096 + 17 + 10, 116) + buf_set_byte(b, 4096 + 17 + 11, 115) in
  z != 999999999 ? 12 : 12;

effect(mmap)
fn stem_33(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 97) + buf_set_byte(b, 4096 + 17 + 1, 115) + buf_set_byte(b, 4096 + 17 + 2, 115) + buf_set_byte(b, 4096 + 17 + 3, 101) + buf_set_byte(b, 4096 + 17 + 4, 116) + buf_set_byte(b, 4096 + 17 + 5, 95) + buf_set_byte(b, 4096 + 17 + 6, 110) + buf_set_byte(b, 4096 + 17 + 7, 101) + buf_set_byte(b, 4096 + 17 + 8, 116) + buf_set_byte(b, 4096 + 17 + 9, 119) + buf_set_byte(b, 4096 + 17 + 10, 111) + buf_set_byte(b, 4096 + 17 + 11, 114) + buf_set_byte(b, 4096 + 17 + 12, 107) in
  z != 999999999 ? 13 : 13;

effect(mmap)
fn stem_34(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 99) + buf_set_byte(b, 4096 + 17 + 1, 108) + buf_set_byte(b, 4096 + 17 + 2, 105) + buf_set_byte(b, 4096 + 17 + 3, 101) + buf_set_byte(b, 4096 + 17 + 4, 110) + buf_set_byte(b, 4096 + 17 + 5, 116) + buf_set_byte(b, 4096 + 17 + 6, 95) + buf_set_byte(b, 4096 + 17 + 7, 111) + buf_set_byte(b, 4096 + 17 + 8, 112) + buf_set_byte(b, 4096 + 17 + 9, 95) + buf_set_byte(b, 4096 + 17 + 10, 105) + buf_set_byte(b, 4096 + 17 + 11, 100) in
  z != 999999999 ? 12 : 12;

effect(mmap)
fn stem_35(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 99) + buf_set_byte(b, 4096 + 17 + 1, 97) + buf_set_byte(b, 4096 + 17 + 2, 108) + buf_set_byte(b, 4096 + 17 + 3, 108) + buf_set_byte(b, 4096 + 17 + 4, 95) + buf_set_byte(b, 4096 + 17 + 5, 105) + buf_set_byte(b, 4096 + 17 + 6, 100) in
  z != 999999999 ? 7 : 7;

effect(mmap)
fn stem_36(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 100) + buf_set_byte(b, 4096 + 17 + 1, 105) + buf_set_byte(b, 4096 + 17 + 2, 115) + buf_set_byte(b, 4096 + 17 + 3, 112) + buf_set_byte(b, 4096 + 17 + 4, 117) + buf_set_byte(b, 4096 + 17 + 5, 116) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 104) + buf_set_byte(b, 4096 + 17 + 9, 116) + buf_set_byte(b, 4096 + 17 + 10, 116) + buf_set_byte(b, 4096 + 17 + 11, 112) + buf_set_byte(b, 4096 + 17 + 12, 95) + buf_set_byte(b, 4096 + 17 + 13, 101) + buf_set_byte(b, 4096 + 17 + 14, 114) + buf_set_byte(b, 4096 + 17 + 15, 114) + buf_set_byte(b, 4096 + 17 + 16, 111) + buf_set_byte(b, 4096 + 17 + 17, 114) + buf_set_byte(b, 4096 + 17 + 18, 115) in
  z != 999999999 ? 19 : 19;

effect(mmap)
fn stem_37(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 108) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 100) + buf_set_byte(b, 4096 + 17 + 3, 103) + buf_set_byte(b, 4096 + 17 + 4, 101) + buf_set_byte(b, 4096 + 17 + 5, 114) + buf_set_byte(b, 4096 + 17 + 6, 95) + buf_set_byte(b, 4096 + 17 + 7, 98) + buf_set_byte(b, 4096 + 17 + 8, 111) + buf_set_byte(b, 4096 + 17 + 9, 117) + buf_set_byte(b, 4096 + 17 + 10, 110) + buf_set_byte(b, 4096 + 17 + 11, 100) + buf_set_byte(b, 4096 + 17 + 12, 115) in
  z != 999999999 ? 13 : 13;

effect(mmap)
fn stem_38(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 116) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 108) + buf_set_byte(b, 4096 + 17 + 3, 101) + buf_set_byte(b, 4096 + 17 + 4, 103) + buf_set_byte(b, 4096 + 17 + 5, 114) + buf_set_byte(b, 4096 + 17 + 6, 97) + buf_set_byte(b, 4096 + 17 + 7, 109) + buf_set_byte(b, 4096 + 17 + 8, 95) + buf_set_byte(b, 4096 + 17 + 9, 99) + buf_set_byte(b, 4096 + 17 + 10, 111) + buf_set_byte(b, 4096 + 17 + 11, 109) + buf_set_byte(b, 4096 + 17 + 12, 112) + buf_set_byte(b, 4096 + 17 + 13, 97) + buf_set_byte(b, 4096 + 17 + 14, 116) in
  z != 999999999 ? 15 : 15;

effect(mmap)
fn stem_39(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 113) + buf_set_byte(b, 4096 + 17 + 1, 114) + buf_set_byte(b, 4096 + 17 + 2, 95) + buf_set_byte(b, 4096 + 17 + 3, 108) + buf_set_byte(b, 4096 + 17 + 4, 111) + buf_set_byte(b, 4096 + 17 + 5, 103) + buf_set_byte(b, 4096 + 17 + 6, 105) + buf_set_byte(b, 4096 + 17 + 7, 110) + buf_set_byte(b, 4096 + 17 + 8, 95) + buf_set_byte(b, 4096 + 17 + 9, 108) + buf_set_byte(b, 4096 + 17 + 10, 105) + buf_set_byte(b, 4096 + 17 + 11, 110) + buf_set_byte(b, 4096 + 17 + 12, 107) in
  z != 999999999 ? 13 : 13;

effect(mmap)
fn stem_40(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 110) + buf_set_byte(b, 4096 + 17 + 1, 111) + buf_set_byte(b, 4096 + 17 + 2, 116) + buf_set_byte(b, 4096 + 17 + 3, 105) + buf_set_byte(b, 4096 + 17 + 4, 102) + buf_set_byte(b, 4096 + 17 + 5, 121) + buf_set_byte(b, 4096 + 17 + 6, 95) + buf_set_byte(b, 4096 + 17 + 7, 114) + buf_set_byte(b, 4096 + 17 + 8, 101) + buf_set_byte(b, 4096 + 17 + 9, 110) + buf_set_byte(b, 4096 + 17 + 10, 100) + buf_set_byte(b, 4096 + 17 + 11, 101) + buf_set_byte(b, 4096 + 17 + 12, 114) in
  z != 999999999 ? 13 : 13;

effect(mmap)
fn stem_41(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 115) + buf_set_byte(b, 4096 + 17 + 1, 116) + buf_set_byte(b, 4096 + 17 + 2, 105) + buf_set_byte(b, 4096 + 17 + 3, 99) + buf_set_byte(b, 4096 + 17 + 4, 107) + buf_set_byte(b, 4096 + 17 + 5, 101) + buf_set_byte(b, 4096 + 17 + 6, 114) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 99) + buf_set_byte(b, 4096 + 17 + 9, 117) + buf_set_byte(b, 4096 + 17 + 10, 116) + buf_set_byte(b, 4096 + 17 + 11, 111) + buf_set_byte(b, 4096 + 17 + 12, 117) + buf_set_byte(b, 4096 + 17 + 13, 116) in
  z != 999999999 ? 14 : 14;

effect(mmap)
fn stem_42(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 109) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 115) + buf_set_byte(b, 4096 + 17 + 3, 115) + buf_set_byte(b, 4096 + 17 + 4, 97) + buf_set_byte(b, 4096 + 17 + 5, 103) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 114) + buf_set_byte(b, 4096 + 17 + 9, 101) + buf_set_byte(b, 4096 + 17 + 10, 113) + buf_set_byte(b, 4096 + 17 + 11, 117) + buf_set_byte(b, 4096 + 17 + 12, 101) + buf_set_byte(b, 4096 + 17 + 13, 115) + buf_set_byte(b, 4096 + 17 + 14, 116) + buf_set_byte(b, 4096 + 17 + 15, 95) + buf_set_byte(b, 4096 + 17 + 16, 99) + buf_set_byte(b, 4096 + 17 + 17, 111) + buf_set_byte(b, 4096 + 17 + 18, 110) + buf_set_byte(b, 4096 + 17 + 19, 116) + buf_set_byte(b, 4096 + 17 + 20, 114) + buf_set_byte(b, 4096 + 17 + 21, 97) + buf_set_byte(b, 4096 + 17 + 22, 99) + buf_set_byte(b, 4096 + 17 + 23, 116) in
  z != 999999999 ? 24 : 24;

effect(mmap)
fn stem_43(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 117) + buf_set_byte(b, 4096 + 17 + 1, 116) + buf_set_byte(b, 4096 + 17 + 2, 120) + buf_set_byte(b, 4096 + 17 + 3, 111) in
  z != 999999999 ? 4 : 4;

effect(mmap)
fn stem_44(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 101) + buf_set_byte(b, 4096 + 17 + 1, 120) + buf_set_byte(b, 4096 + 17 + 2, 116) + buf_set_byte(b, 4096 + 17 + 3, 101) + buf_set_byte(b, 4096 + 17 + 4, 114) + buf_set_byte(b, 4096 + 17 + 5, 110) + buf_set_byte(b, 4096 + 17 + 6, 97) + buf_set_byte(b, 4096 + 17 + 7, 108) + buf_set_byte(b, 4096 + 17 + 8, 95) + buf_set_byte(b, 4096 + 17 + 9, 109) + buf_set_byte(b, 4096 + 17 + 10, 97) + buf_set_byte(b, 4096 + 17 + 11, 114) + buf_set_byte(b, 4096 + 17 + 12, 107) + buf_set_byte(b, 4096 + 17 + 13, 101) + buf_set_byte(b, 4096 + 17 + 14, 116) + buf_set_byte(b, 4096 + 17 + 15, 95) + buf_set_byte(b, 4096 + 17 + 16, 113) + buf_set_byte(b, 4096 + 17 + 17, 117) + buf_set_byte(b, 4096 + 17 + 18, 111) + buf_set_byte(b, 4096 + 17 + 19, 116) + buf_set_byte(b, 4096 + 17 + 20, 101) + buf_set_byte(b, 4096 + 17 + 21, 95) + buf_set_byte(b, 4096 + 17 + 22, 112) + buf_set_byte(b, 4096 + 17 + 23, 111) + buf_set_byte(b, 4096 + 17 + 24, 108) + buf_set_byte(b, 4096 + 17 + 25, 105) + buf_set_byte(b, 4096 + 17 + 26, 99) + buf_set_byte(b, 4096 + 17 + 27, 121) in
  z != 999999999 ? 28 : 28;

effect(mmap)
fn stem_45(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 97) + buf_set_byte(b, 4096 + 17 + 1, 99) + buf_set_byte(b, 4096 + 17 + 2, 99) + buf_set_byte(b, 4096 + 17 + 3, 111) + buf_set_byte(b, 4096 + 17 + 4, 117) + buf_set_byte(b, 4096 + 17 + 5, 110) + buf_set_byte(b, 4096 + 17 + 6, 116) + buf_set_byte(b, 4096 + 17 + 7, 95) + buf_set_byte(b, 4096 + 17 + 8, 115) + buf_set_byte(b, 4096 + 17 + 9, 117) + buf_set_byte(b, 4096 + 17 + 10, 115) + buf_set_byte(b, 4096 + 17 + 11, 112) + buf_set_byte(b, 4096 + 17 + 12, 101) + buf_set_byte(b, 4096 + 17 + 13, 110) + buf_set_byte(b, 4096 + 17 + 14, 115) + buf_set_byte(b, 4096 + 17 + 15, 105) + buf_set_byte(b, 4096 + 17 + 16, 111) + buf_set_byte(b, 4096 + 17 + 17, 110) in
  z != 999999999 ? 18 : 18;

effect(mmap)
fn stem_46(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 100) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 118) + buf_set_byte(b, 4096 + 17 + 3, 105) + buf_set_byte(b, 4096 + 17 + 4, 99) + buf_set_byte(b, 4096 + 17 + 5, 101) + buf_set_byte(b, 4096 + 17 + 6, 95) + buf_set_byte(b, 4096 + 17 + 7, 108) + buf_set_byte(b, 4096 + 17 + 8, 97) + buf_set_byte(b, 4096 + 17 + 9, 98) + buf_set_byte(b, 4096 + 17 + 10, 101) + buf_set_byte(b, 4096 + 17 + 11, 108) in
  z != 999999999 ? 12 : 12;

effect(mmap)
fn stem_47(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 110) + buf_set_byte(b, 4096 + 17 + 1, 101) + buf_set_byte(b, 4096 + 17 + 2, 116) + buf_set_byte(b, 4096 + 17 + 3, 103) + buf_set_byte(b, 4096 + 17 + 4, 117) + buf_set_byte(b, 4096 + 17 + 5, 97) + buf_set_byte(b, 4096 + 17 + 6, 114) + buf_set_byte(b, 4096 + 17 + 7, 100) in
  z != 999999999 ? 8 : 8;

effect(mmap)
fn stem_48(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 100) + buf_set_byte(b, 4096 + 17 + 1, 105) + buf_set_byte(b, 4096 + 17 + 2, 97) + buf_set_byte(b, 4096 + 17 + 3, 103) + buf_set_byte(b, 4096 + 17 + 4, 95) + buf_set_byte(b, 4096 + 17 + 5, 114) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 100) + buf_set_byte(b, 4096 + 17 + 8, 97) + buf_set_byte(b, 4096 + 17 + 9, 99) + buf_set_byte(b, 4096 + 17 + 10, 116) in
  z != 999999999 ? 11 : 11;

effect(mmap)
fn stem_49(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 115) + buf_set_byte(b, 4096 + 17 + 1, 111) + buf_set_byte(b, 4096 + 17 + 2, 108) + buf_set_byte(b, 4096 + 17 + 3, 118) + buf_set_byte(b, 4096 + 17 + 4, 101) + buf_set_byte(b, 4096 + 17 + 5, 110) + buf_set_byte(b, 4096 + 17 + 6, 99) + buf_set_byte(b, 4096 + 17 + 7, 121) + buf_set_byte(b, 4096 + 17 + 8, 95) + buf_set_byte(b, 4096 + 17 + 9, 109) + buf_set_byte(b, 4096 + 17 + 10, 101) + buf_set_byte(b, 4096 + 17 + 11, 114) + buf_set_byte(b, 4096 + 17 + 12, 107) + buf_set_byte(b, 4096 + 17 + 13, 108) + buf_set_byte(b, 4096 + 17 + 14, 101) + buf_set_byte(b, 4096 + 17 + 15, 95) + buf_set_byte(b, 4096 + 17 + 16, 115) + buf_set_byte(b, 4096 + 17 + 17, 117) + buf_set_byte(b, 4096 + 17 + 18, 109) in
  z != 999999999 ? 19 : 19;

effect(mmap)
fn stem_50(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 99) + buf_set_byte(b, 4096 + 17 + 1, 114) + buf_set_byte(b, 4096 + 17 + 2, 121) + buf_set_byte(b, 4096 + 17 + 3, 112) + buf_set_byte(b, 4096 + 17 + 4, 116) + buf_set_byte(b, 4096 + 17 + 5, 111) + buf_set_byte(b, 4096 + 17 + 6, 95) + buf_set_byte(b, 4096 + 17 + 7, 115) + buf_set_byte(b, 4096 + 17 + 8, 116) + buf_set_byte(b, 4096 + 17 + 9, 114) + buf_set_byte(b, 4096 + 17 + 10, 101) + buf_set_byte(b, 4096 + 17 + 11, 97) + buf_set_byte(b, 4096 + 17 + 12, 109) in
  z != 999999999 ? 13 : 13;

effect(mmap)
fn stem_51(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 104) + buf_set_byte(b, 4096 + 17 + 1, 116) + buf_set_byte(b, 4096 + 17 + 2, 116) + buf_set_byte(b, 4096 + 17 + 3, 112) + buf_set_byte(b, 4096 + 17 + 4, 95) + buf_set_byte(b, 4096 + 17 + 5, 115) + buf_set_byte(b, 4096 + 17 + 6, 101) + buf_set_byte(b, 4096 + 17 + 7, 114) + buf_set_byte(b, 4096 + 17 + 8, 118) + buf_set_byte(b, 4096 + 17 + 9, 105) + buf_set_byte(b, 4096 + 17 + 10, 99) + buf_set_byte(b, 4096 + 17 + 11, 101) in
  z != 999999999 ? 12 : 12;

effect(mmap)
fn stem_52(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 116) + buf_set_byte(b, 4096 + 17 + 1, 111) + buf_set_byte(b, 4096 + 17 + 2, 116) + buf_set_byte(b, 4096 + 17 + 3, 112) in
  z != 999999999 ? 4 : 4;

effect(mmap)
fn stem_53(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 103) + buf_set_byte(b, 4096 + 17 + 1, 117) + buf_set_byte(b, 4096 + 17 + 2, 97) + buf_set_byte(b, 4096 + 17 + 3, 114) + buf_set_byte(b, 4096 + 17 + 4, 100) + buf_set_byte(b, 4096 + 17 + 5, 95) + buf_set_byte(b, 4096 + 17 + 6, 104) + buf_set_byte(b, 4096 + 17 + 7, 117) + buf_set_byte(b, 4096 + 17 + 8, 98) in
  z != 999999999 ? 9 : 9;

effect(mmap)
fn stem_54(b:int) -> int =
  let z = buf_set_byte(b, 4096 + 17 + 0, 117) + buf_set_byte(b, 4096 + 17 + 1, 110) + buf_set_byte(b, 4096 + 17 + 2, 114) + buf_set_byte(b, 4096 + 17 + 3, 101) + buf_set_byte(b, 4096 + 17 + 4, 97) + buf_set_byte(b, 4096 + 17 + 5, 100) in
  z != 999999999 ? 6 : 6;

effect(mmap)
fn write_stem_g0(b:int, idx:int) -> int =
  idx == 0 ? stem_0(b) :
  idx == 1 ? stem_1(b) :
  idx == 2 ? stem_2(b) :
  idx == 3 ? stem_3(b) :
  idx == 4 ? stem_4(b) :
  idx == 5 ? stem_5(b) :
  idx == 6 ? stem_6(b) :
  idx == 7 ? stem_7(b) :
  0;

effect(mmap)
fn write_stem_g1(b:int, idx:int) -> int =
  idx == 8 ? stem_8(b) :
  idx == 9 ? stem_9(b) :
  idx == 10 ? stem_10(b) :
  idx == 11 ? stem_11(b) :
  idx == 12 ? stem_12(b) :
  idx == 13 ? stem_13(b) :
  idx == 14 ? stem_14(b) :
  idx == 15 ? stem_15(b) :
  0;

effect(mmap)
fn write_stem_g2(b:int, idx:int) -> int =
  idx == 16 ? stem_16(b) :
  idx == 17 ? stem_17(b) :
  idx == 18 ? stem_18(b) :
  idx == 19 ? stem_19(b) :
  idx == 20 ? stem_20(b) :
  idx == 21 ? stem_21(b) :
  idx == 22 ? stem_22(b) :
  idx == 23 ? stem_23(b) :
  0;

effect(mmap)
fn write_stem_g3(b:int, idx:int) -> int =
  idx == 24 ? stem_24(b) :
  idx == 25 ? stem_25(b) :
  idx == 26 ? stem_26(b) :
  idx == 27 ? stem_27(b) :
  idx == 28 ? stem_28(b) :
  idx == 29 ? stem_29(b) :
  idx == 30 ? stem_30(b) :
  idx == 31 ? stem_31(b) :
  0;

effect(mmap)
fn write_stem_g4(b:int, idx:int) -> int =
  idx == 32 ? stem_32(b) :
  idx == 33 ? stem_33(b) :
  idx == 34 ? stem_34(b) :
  idx == 35 ? stem_35(b) :
  idx == 36 ? stem_36(b) :
  idx == 37 ? stem_37(b) :
  idx == 38 ? stem_38(b) :
  idx == 39 ? stem_39(b) :
  0;

effect(mmap)
fn write_stem_g5(b:int, idx:int) -> int =
  idx == 40 ? stem_40(b) :
  idx == 41 ? stem_41(b) :
  idx == 42 ? stem_42(b) :
  idx == 43 ? stem_43(b) :
  idx == 44 ? stem_44(b) :
  idx == 45 ? stem_45(b) :
  idx == 46 ? stem_46(b) :
  idx == 47 ? stem_47(b) :
  0;

effect(mmap)
fn write_stem_g6(b:int, idx:int) -> int =
  idx == 48 ? stem_48(b) :
  idx == 49 ? stem_49(b) :
  idx == 50 ? stem_50(b) :
  idx == 51 ? stem_51(b) :
  idx == 52 ? stem_52(b) :
  idx == 53 ? stem_53(b) :
  idx == 54 ? stem_54(b) :
  0;

effect(mmap)
fn setup_b(b:int, idx:int) -> int =
  let b1 = setup_common_prefix(b, idx) in
  let slen =
    idx < 8 ? write_stem_g0(b1, idx) :
    (idx < 16 ? write_stem_g1(b1, idx) :
     (idx < 24 ? write_stem_g2(b1, idx) :
      (idx < 32 ? write_stem_g3(b1, idx) :
       (idx < 40 ? write_stem_g4(b1, idx) :
        (idx < 48 ? write_stem_g5(b1, idx) : write_stem_g6(b1, idx)))))) in
  finish_fn(b1, slen);

effect(mmap, openat, read, close)
fn verify_step(b:int, idx:int) -> int =
  let b1 = setup_b(b, idx) in
  let rc = verify_current_batch(b1) in
  let z = rc == 0 ? wr64(b1, 48, rd64(b1, 48) + 1) :
    (rd64(b1, 64) == 0 ? (wr64(b1, 64, idx + 1) + wr64(b1, 248, rc)) : 0) in
  z != 999999999 ? b1 : b1;

effect(mmap, openat, read, write, close)
fn mode_verify(b:int, use_arg_root:int) -> int =
  let b1 = use_arg_root == 1 ? copy_root_argv(b, 3) : write_default_root(b) in
  let z0 = wr64(b1, 48, 0) + wr64(b1, 56, 0) + wr64(b1, 64, 0) + wr64(b1, 248, 0) + wr64(b1, 208, 0) in
  let b2 = z0 != 999999999 ? iterate(verify_step, 55, b1) : b1 in
  let p = rd64(b2, 48) in
  let se = rd64(b2, 56) in
  let ffi = rd64(b2, 64) in
  let ec = rd64(b2, 248) in
  let ob = p == 55 ? out_pass_s(out_i64(out_pass_p(b2), se)) :
    out_fail_s(out_i64(out_fail_c(out_i64(out_fail_m(out_i64(out_fail_p(b2), p)), ffi)), ec)) in
  let f = flush_out(ob) in
  f != 0 ? (p == 55 ? 0 : 1) : (p == 55 ? 0 : 1);

effect(mmap, write)
fn mode_selftest(b:int) -> int =
  let z0 = buf_set_byte(b, 2048, 97) + buf_set_byte(b, 2049, 98) + buf_set_byte(b, 2050, 99) + wr64(b, 208, 0) in
  let b1 = z0 != 999999999 ? sha256_buf_hex(b, 2048, 3) : b in
  let ok = sha_eq_abc(b1) in
  let f = flush_out(ok == 1 ? out_selftest_ok(b1) : out_kat_fail(b1)) in
  f != 0 ? (ok == 1 ? 0 : 1) : (ok == 1 ? 0 : 1);

effect(mmap, openat, read, write, close)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  argc < 2 ? 2 :
  (arg_eq_selftest(1) == 1 ? mode_selftest(b) :
   (arg_eq_verify(1) == 1 ?
     (argc == 2 ? mode_verify(b, 0) :
      ((argc == 4 && arg_eq_root(2) == 1) ?
        (has_dotdot(b, 3) == 1 ?
          (let z = wr64(b, 208, 0) in let f = flush_out(out_trav(z != 999999999 ? b : b)) in f != 0 ? 2 : 2) :
          mode_verify(b, 1)) : 2)) : 2));
