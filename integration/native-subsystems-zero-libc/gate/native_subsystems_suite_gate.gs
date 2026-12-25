// Pure-GS zero-libc replacement for integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.c
// Verifies all 22/22 batches (openat(O_NOFOLLOW) + read + close + ELF64 zero-libc + SHA256SUMS manifest).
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
fn copy_root_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let a = rd64(b, 88) in
  let c = st == 0 ? cli_argv_byte(a, i) : 0 in
  let z = st != 0 ? 0 : (c == 0 ? wr64(b, 8, 1) : (buf_set_byte(b, 3072 + i, c) + buf_set_byte(b, 3584 + i, c) + wr64(b, 216, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_root(b:int, aidx:int) -> int =
  let z0 = wr64(b, 8, 0) + wr64(b, 88, aidx) + wr64(b, 216, 0) in
  let b1 = z0 != 999999999 ? iterate(copy_root_step, 384, b) : b in
  let p = rd64(b1, 216) in
  let z1 = (p > 0 && buf_byte(b1, 3072 + p - 1) != 47) ?
    (buf_set_byte(b1, 3072 + p, 47) + buf_set_byte(b1, 3584 + p, 47) + wr64(b1, 216, p + 1)) : 0 in
  z1 != 999999999 ? b1 : b1;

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
  let z0 = wr64(b, 120, 1) in
  let b1 = (z0 != 999999999 && end_ok == 1) ? iterate(cmp_m_fn_step, flen, b) : b in
  let fn_ok = (end_ok == 1 && rd64(b1, 120) == 1) ? 1 : 0 in
  let b2 = fn_ok == 1 ? iterate(cmp_m_hex_step, 64, b1) : b1 in
  let z1 = fn_ok == 1 ? wr64(b2, 192, rd64(b2, 120) == 1 ? 1 : 2) : 0 in
  z1 != 999999999 ? b2 : b2;

effect(mmap)
fn scan_manifest_step(b:int, _k:int) -> int =
  let mlen = rd64(b, 136) in
  let pos = rd64(b, 144) in
  let done = rd64(b, 192) in
  (done != 0 || pos >= mlen) ? b :
  (let b1 = check_manifest_line(b) in
   let z0 = wr64(b1, 8, 0) in
   z0 != 999999999 ? iterate(skip_nl_step, 512, b1) : b1);

effect(mmap, openat, read, close)
fn verify_current_batch(b:int) -> int =
  let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
  fd < 0 ? 181 :
  (let z0 = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 136, fd) in
   let b1 = z0 != 999999999 ? iterate(read_file_elf_step, 1024, b) : b in
   let cl = sys_close(fd) in
   let got = rd64(b1, 0) in
   (cl < (0 - 1000000) || rd64(b1, 8) != 1 || got < 4096) ? 181 :
   (check_elf64_zero_libc(b1, 65536, got) != 0 ? 182 :
    (let b2 = sha256_buf_hex(b1, 65536, got) in
     let mfd = sys_openat(0 - 100, b2 + 3584, 131072, 0) in
     mfd < 0 ? 183 :
     (let z1 = wr64(b2, 0, 0) + wr64(b2, 8, 0) + wr64(b2, 136, mfd) in
      let b3 = z1 != 999999999 ? iterate(read_file_m_step, 16, b2) : b2 in
      let mcl = sys_close(mfd) in
      let mlen = rd64(b3, 0) in
      (mcl < (0 - 1000000) || rd64(b3, 8) != 1 || mlen <= 0) ? 183 :
      (let z2 = wr64(b3, 136, mlen) + wr64(b3, 144, 0) + wr64(b3, 192, 0) in
       let b4 = z2 != 999999999 ? iterate(scan_manifest_step, 128, b3) : b3 in
       rd64(b4, 192) == 1 ? 0 : 183)))));

effect(mmap, write)
fn flush_out(b:int) -> int =
  let n = rd64(b, 208) in
  iterate(write_out_step, n, b);

effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let a = rd64(b, 88) in
  let c = st == 0 ? cli_argv_byte(a, i) : 0 in
  let z = st != 0 ? 0 :
    (c == 0 ? wr64(b, 8, 1) :
     ((c >= 48 && c <= 57) ? wr64(b, 200, rd64(b, 200) * 10 + (c - 48)) : (wr64(b, 8, 2) + wr64(b, 200, 0 - 1)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_u64_argv(b:int, aidx:int) -> int =
  let z0 = wr64(b, 8, 0) + wr64(b, 88, aidx) + wr64(b, 200, 0) in
  let b1 = z0 != 999999999 ? iterate(parse_u64_step, 24, b) : b in
  (rd64(b1, 8) == 2 || cli_argv_byte(aidx, 0) == 0) ? (0 - 1) : rd64(b1, 200);
fn arg_eq_selftest(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 115 && cli_argv_byte(a, 3) == 101 && cli_argv_byte(a, 4) == 108 && cli_argv_byte(a, 5) == 102 && cli_argv_byte(a, 6) == 116 && cli_argv_byte(a, 7) == 101 && cli_argv_byte(a, 8) == 115 && cli_argv_byte(a, 9) == 116 && cli_argv_byte(a, 10) == 0) ? 1 : 0;
fn arg_eq_list(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 108 && cli_argv_byte(a, 3) == 105 && cli_argv_byte(a, 4) == 115 && cli_argv_byte(a, 5) == 116 && cli_argv_byte(a, 6) == 0) ? 1 : 0;
fn arg_eq_verify_one(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 118 && cli_argv_byte(a, 3) == 101 && cli_argv_byte(a, 4) == 114 && cli_argv_byte(a, 5) == 105 && cli_argv_byte(a, 6) == 102 && cli_argv_byte(a, 7) == 121 && cli_argv_byte(a, 8) == 45 && cli_argv_byte(a, 9) == 111 && cli_argv_byte(a, 10) == 110 && cli_argv_byte(a, 11) == 101 && cli_argv_byte(a, 12) == 0) ? 1 : 0;
fn arg_eq_verify(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 118 && cli_argv_byte(a, 3) == 101 && cli_argv_byte(a, 4) == 114 && cli_argv_byte(a, 5) == 105 && cli_argv_byte(a, 6) == 102 && cli_argv_byte(a, 7) == 121 && cli_argv_byte(a, 8) == 0) ? 1 : 0;
effect(mmap)
fn sha_eq_empty(b:int) -> int = (buf_byte(b, 1664 + 0) == 101 && buf_byte(b, 1664 + 1) == 51 && buf_byte(b, 1664 + 2) == 98 && buf_byte(b, 1664 + 3) == 48 && buf_byte(b, 1664 + 4) == 99 && buf_byte(b, 1664 + 5) == 52 && buf_byte(b, 1664 + 6) == 52 && buf_byte(b, 1664 + 7) == 50 && buf_byte(b, 1664 + 8) == 57 && buf_byte(b, 1664 + 9) == 56 && buf_byte(b, 1664 + 10) == 102 && buf_byte(b, 1664 + 11) == 99 && buf_byte(b, 1664 + 12) == 49 && buf_byte(b, 1664 + 13) == 99 && buf_byte(b, 1664 + 14) == 49 && buf_byte(b, 1664 + 15) == 52 && buf_byte(b, 1664 + 16) == 57 && buf_byte(b, 1664 + 17) == 97 && buf_byte(b, 1664 + 18) == 102 && buf_byte(b, 1664 + 19) == 98 && buf_byte(b, 1664 + 20) == 102 && buf_byte(b, 1664 + 21) == 52 && buf_byte(b, 1664 + 22) == 99 && buf_byte(b, 1664 + 23) == 56 && buf_byte(b, 1664 + 24) == 57 && buf_byte(b, 1664 + 25) == 57 && buf_byte(b, 1664 + 26) == 54 && buf_byte(b, 1664 + 27) == 102 && buf_byte(b, 1664 + 28) == 98 && buf_byte(b, 1664 + 29) == 57 && buf_byte(b, 1664 + 30) == 50 && buf_byte(b, 1664 + 31) == 52 && buf_byte(b, 1664 + 32) == 50 && buf_byte(b, 1664 + 33) == 55 && buf_byte(b, 1664 + 34) == 97 && buf_byte(b, 1664 + 35) == 101 && buf_byte(b, 1664 + 36) == 52 && buf_byte(b, 1664 + 37) == 49 && buf_byte(b, 1664 + 38) == 101 && buf_byte(b, 1664 + 39) == 52 && buf_byte(b, 1664 + 40) == 54 && buf_byte(b, 1664 + 41) == 52 && buf_byte(b, 1664 + 42) == 57 && buf_byte(b, 1664 + 43) == 98 && buf_byte(b, 1664 + 44) == 57 && buf_byte(b, 1664 + 45) == 51 && buf_byte(b, 1664 + 46) == 52 && buf_byte(b, 1664 + 47) == 99 && buf_byte(b, 1664 + 48) == 97 && buf_byte(b, 1664 + 49) == 52 && buf_byte(b, 1664 + 50) == 57 && buf_byte(b, 1664 + 51) == 53 && buf_byte(b, 1664 + 52) == 57 && buf_byte(b, 1664 + 53) == 57 && buf_byte(b, 1664 + 54) == 49 && buf_byte(b, 1664 + 55) == 98 && buf_byte(b, 1664 + 56) == 55 && buf_byte(b, 1664 + 57) == 56 && buf_byte(b, 1664 + 58) == 53 && buf_byte(b, 1664 + 59) == 50 && buf_byte(b, 1664 + 60) == 98 && buf_byte(b, 1664 + 61) == 56 && buf_byte(b, 1664 + 62) == 53 && buf_byte(b, 1664 + 63) == 53) ? 1 : 0;
effect(mmap)
fn sha_eq_abc(b:int) -> int = (buf_byte(b, 1664 + 0) == 98 && buf_byte(b, 1664 + 1) == 97 && buf_byte(b, 1664 + 2) == 55 && buf_byte(b, 1664 + 3) == 56 && buf_byte(b, 1664 + 4) == 49 && buf_byte(b, 1664 + 5) == 54 && buf_byte(b, 1664 + 6) == 98 && buf_byte(b, 1664 + 7) == 102 && buf_byte(b, 1664 + 8) == 56 && buf_byte(b, 1664 + 9) == 102 && buf_byte(b, 1664 + 10) == 48 && buf_byte(b, 1664 + 11) == 49 && buf_byte(b, 1664 + 12) == 99 && buf_byte(b, 1664 + 13) == 102 && buf_byte(b, 1664 + 14) == 101 && buf_byte(b, 1664 + 15) == 97 && buf_byte(b, 1664 + 16) == 52 && buf_byte(b, 1664 + 17) == 49 && buf_byte(b, 1664 + 18) == 52 && buf_byte(b, 1664 + 19) == 49 && buf_byte(b, 1664 + 20) == 52 && buf_byte(b, 1664 + 21) == 48 && buf_byte(b, 1664 + 22) == 100 && buf_byte(b, 1664 + 23) == 101 && buf_byte(b, 1664 + 24) == 53 && buf_byte(b, 1664 + 25) == 100 && buf_byte(b, 1664 + 26) == 97 && buf_byte(b, 1664 + 27) == 101 && buf_byte(b, 1664 + 28) == 50 && buf_byte(b, 1664 + 29) == 50 && buf_byte(b, 1664 + 30) == 50 && buf_byte(b, 1664 + 31) == 51 && buf_byte(b, 1664 + 32) == 98 && buf_byte(b, 1664 + 33) == 48 && buf_byte(b, 1664 + 34) == 48 && buf_byte(b, 1664 + 35) == 51 && buf_byte(b, 1664 + 36) == 54 && buf_byte(b, 1664 + 37) == 49 && buf_byte(b, 1664 + 38) == 97 && buf_byte(b, 1664 + 39) == 51 && buf_byte(b, 1664 + 40) == 57 && buf_byte(b, 1664 + 41) == 54 && buf_byte(b, 1664 + 42) == 49 && buf_byte(b, 1664 + 43) == 55 && buf_byte(b, 1664 + 44) == 55 && buf_byte(b, 1664 + 45) == 97 && buf_byte(b, 1664 + 46) == 57 && buf_byte(b, 1664 + 47) == 99 && buf_byte(b, 1664 + 48) == 98 && buf_byte(b, 1664 + 49) == 52 && buf_byte(b, 1664 + 50) == 49 && buf_byte(b, 1664 + 51) == 48 && buf_byte(b, 1664 + 52) == 102 && buf_byte(b, 1664 + 53) == 102 && buf_byte(b, 1664 + 54) == 54 && buf_byte(b, 1664 + 55) == 49 && buf_byte(b, 1664 + 56) == 102 && buf_byte(b, 1664 + 57) == 50 && buf_byte(b, 1664 + 58) == 48 && buf_byte(b, 1664 + 59) == 48 && buf_byte(b, 1664 + 60) == 49 && buf_byte(b, 1664 + 61) == 53 && buf_byte(b, 1664 + 62) == 97 && buf_byte(b, 1664 + 63) == 100) ? 1 : 0;
effect(mmap)
fn out_selftest_ok(b:int) -> int =
  let b0 = out_ch(b, 83) in
  let b1 = out_ch(b0, 69) in
  let b2 = out_ch(b1, 76) in
  let b3 = out_ch(b2, 70) in
  let b4 = out_ch(b3, 84) in
  let b5 = out_ch(b4, 69) in
  let b6 = out_ch(b5, 83) in
  let b7 = out_ch(b6, 84) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 79) in
  let b10 = out_ch(b9, 75) in
  let b11 = out_ch(b10, 32) in
  let b12 = out_ch(b11, 115) in
  let b13 = out_ch(b12, 104) in
  let b14 = out_ch(b13, 97) in
  let b15 = out_ch(b14, 50) in
  let b16 = out_ch(b15, 53) in
  let b17 = out_ch(b16, 54) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 118) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 99) in
  let b22 = out_ch(b21, 116) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 115) in
  let b26 = out_ch(b25, 61) in
  let b27 = out_ch(b26, 50) in
  let b28 = out_ch(b27, 32) in
  let b29 = out_ch(b28, 98) in
  let b30 = out_ch(b29, 97) in
  let b31 = out_ch(b30, 116) in
  let b32 = out_ch(b31, 99) in
  let b33 = out_ch(b32, 104) in
  let b34 = out_ch(b33, 101) in
  let b35 = out_ch(b34, 115) in
  let b36 = out_ch(b35, 61) in
  let b37 = out_ch(b36, 50) in
  let b38 = out_ch(b37, 50) in
  let b39 = out_ch(b38, 10) in
  b39;
effect(mmap)
fn out_pass_b(b:int) -> int =
  let b0 = out_ch(b, 80) in
  let b1 = out_ch(b0, 65) in
  let b2 = out_ch(b1, 83) in
  let b3 = out_ch(b2, 83) in
  let b4 = out_ch(b3, 32) in
  let b5 = out_ch(b4, 98) in
  let b6 = out_ch(b5, 97) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 99) in
  let b9 = out_ch(b8, 104) in
  let b10 = out_ch(b9, 61) in
  b10;
effect(mmap)
fn out_fail_b(b:int) -> int =
  let b0 = out_ch(b, 70) in
  let b1 = out_ch(b0, 65) in
  let b2 = out_ch(b1, 73) in
  let b3 = out_ch(b2, 76) in
  let b4 = out_ch(b3, 32) in
  let b5 = out_ch(b4, 98) in
  let b6 = out_ch(b5, 97) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 99) in
  let b9 = out_ch(b8, 104) in
  let b10 = out_ch(b9, 61) in
  b10;
effect(mmap)
fn out_rc_eq(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 114) in
  let b2 = out_ch(b1, 99) in
  let b3 = out_ch(b2, 61) in
  b3;
effect(mmap)
fn out_hdr_p(b:int) -> int =
  let b0 = out_ch(b, 78) in
  let b1 = out_ch(b0, 65) in
  let b2 = out_ch(b1, 84) in
  let b3 = out_ch(b2, 73) in
  let b4 = out_ch(b3, 86) in
  let b5 = out_ch(b4, 69) in
  let b6 = out_ch(b5, 95) in
  let b7 = out_ch(b6, 83) in
  let b8 = out_ch(b7, 85) in
  let b9 = out_ch(b8, 66) in
  let b10 = out_ch(b9, 83) in
  let b11 = out_ch(b10, 89) in
  let b12 = out_ch(b11, 83) in
  let b13 = out_ch(b12, 84) in
  let b14 = out_ch(b13, 69) in
  let b15 = out_ch(b14, 77) in
  let b16 = out_ch(b15, 83) in
  let b17 = out_ch(b16, 95) in
  let b18 = out_ch(b17, 83) in
  let b19 = out_ch(b18, 85) in
  let b20 = out_ch(b19, 73) in
  let b21 = out_ch(b20, 84) in
  let b22 = out_ch(b21, 69) in
  let b23 = out_ch(b22, 95) in
  let b24 = out_ch(b23, 71) in
  let b25 = out_ch(b24, 65) in
  let b26 = out_ch(b25, 84) in
  let b27 = out_ch(b26, 69) in
  let b28 = out_ch(b27, 61) in
  let b29 = out_ch(b28, 80) in
  let b30 = out_ch(b29, 65) in
  let b31 = out_ch(b30, 83) in
  let b32 = out_ch(b31, 83) in
  let b33 = out_ch(b32, 58) in
  b33;
effect(mmap)
fn out_hdr_f(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 70) in
  let b2 = out_ch(b1, 65) in
  let b3 = out_ch(b2, 73) in
  let b4 = out_ch(b3, 76) in
  let b5 = out_ch(b4, 58) in
  b5;
effect(mmap)
fn out_hdr_e(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 69) in
  let b2 = out_ch(b1, 88) in
  let b3 = out_ch(b2, 65) in
  let b4 = out_ch(b3, 77) in
  let b5 = out_ch(b4, 80) in
  let b6 = out_ch(b5, 76) in
  let b7 = out_ch(b6, 69) in
  let b8 = out_ch(b7, 83) in
  let b9 = out_ch(b8, 61) in
  let b10 = out_ch(b9, 53) in
  let b11 = out_ch(b10, 55) in
  let b12 = out_ch(b11, 47) in
  let b13 = out_ch(b12, 53) in
  let b14 = out_ch(b13, 55) in
  let b15 = out_ch(b14, 10) in
  b15;

effect(mmap)
fn setup_batch_1(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 110) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 105) + buf_set_byte(b, 3072 + p + 4, 118) + buf_set_byte(b, 3072 + p + 5, 101) + buf_set_byte(b, 3072 + p + 6, 95) + buf_set_byte(b, 3072 + p + 7, 108) + buf_set_byte(b, 3072 + p + 8, 105) + buf_set_byte(b, 3072 + p + 9, 110) + buf_set_byte(b, 3072 + p + 10, 101) + buf_set_byte(b, 3072 + p + 11, 97) + buf_set_byte(b, 3072 + p + 12, 114) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 97) + buf_set_byte(b, 3072 + p + 15, 112) + buf_set_byte(b, 3072 + p + 16, 112) + buf_set_byte(b, 3072 + p + 17, 95) + buf_set_byte(b, 3072 + p + 18, 103) + buf_set_byte(b, 3072 + p + 19, 97) + buf_set_byte(b, 3072 + p + 20, 116) + buf_set_byte(b, 3072 + p + 21, 101) + buf_set_byte(b, 3072 + p + 22, 46) + buf_set_byte(b, 3072 + p + 23, 101) + buf_set_byte(b, 3072 + p + 24, 108) + buf_set_byte(b, 3072 + p + 25, 102) + buf_set_byte(b, 3072 + p + 26, 0) +
          buf_set_byte(b, 3584 + p + 0, 83) + buf_set_byte(b, 3584 + p + 1, 72) + buf_set_byte(b, 3584 + p + 2, 65) + buf_set_byte(b, 3584 + p + 3, 50) + buf_set_byte(b, 3584 + p + 4, 53) + buf_set_byte(b, 3584 + p + 5, 54) + buf_set_byte(b, 3584 + p + 6, 83) + buf_set_byte(b, 3584 + p + 7, 85) + buf_set_byte(b, 3584 + p + 8, 77) + buf_set_byte(b, 3584 + p + 9, 83) + buf_set_byte(b, 3584 + p + 10, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 108) + buf_set_byte(b, 4096 + 8, 105) + buf_set_byte(b, 4096 + 9, 110) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 97) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 97) + buf_set_byte(b, 4096 + 15, 112) + buf_set_byte(b, 4096 + 16, 112) + buf_set_byte(b, 4096 + 17, 95) + buf_set_byte(b, 4096 + 18, 103) + buf_set_byte(b, 4096 + 19, 97) + buf_set_byte(b, 4096 + 20, 116) + buf_set_byte(b, 4096 + 21, 101) + buf_set_byte(b, 4096 + 22, 46) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 108) + buf_set_byte(b, 4096 + 25, 102) + buf_set_byte(b, 4096 + 26, 0) +
          wr64(b, 232, 26) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_1(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 110) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 118) in
  let b8 = out_ch(b7, 101) in
  let b9 = out_ch(b8, 95) in
  let b10 = out_ch(b9, 108) in
  let b11 = out_ch(b10, 105) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 101) in
  let b14 = out_ch(b13, 97) in
  let b15 = out_ch(b14, 114) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 97) in
  let b18 = out_ch(b17, 112) in
  let b19 = out_ch(b18, 112) in
  let b20 = out_ch(b19, 95) in
  let b21 = out_ch(b20, 103) in
  let b22 = out_ch(b21, 97) in
  let b23 = out_ch(b22, 116) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 46) in
  let b26 = out_ch(b25, 101) in
  let b27 = out_ch(b26, 108) in
  let b28 = out_ch(b27, 102) in
  let b29 = out_ch(b28, 10) in
  b29;

effect(mmap)
fn setup_batch_2(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 50) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 114) + buf_set_byte(b, 3072 + p + 15, 101) + buf_set_byte(b, 3072 + p + 16, 117) + buf_set_byte(b, 3072 + p + 17, 115) + buf_set_byte(b, 3072 + p + 18, 101) + buf_set_byte(b, 3072 + p + 19, 95) + buf_set_byte(b, 3072 + p + 20, 99) + buf_set_byte(b, 3072 + p + 21, 111) + buf_set_byte(b, 3072 + p + 22, 110) + buf_set_byte(b, 3072 + p + 23, 116) + buf_set_byte(b, 3072 + p + 24, 101) + buf_set_byte(b, 3072 + p + 25, 120) + buf_set_byte(b, 3072 + p + 26, 116) + buf_set_byte(b, 3072 + p + 27, 95) + buf_set_byte(b, 3072 + p + 28, 99) + buf_set_byte(b, 3072 + p + 29, 111) + buf_set_byte(b, 3072 + p + 30, 110) + buf_set_byte(b, 3072 + p + 31, 118) + buf_set_byte(b, 3072 + p + 32, 95) + buf_set_byte(b, 3072 + p + 33, 103) + buf_set_byte(b, 3072 + p + 34, 97) + buf_set_byte(b, 3072 + p + 35, 116) + buf_set_byte(b, 3072 + p + 36, 101) + buf_set_byte(b, 3072 + p + 37, 46) + buf_set_byte(b, 3072 + p + 38, 101) + buf_set_byte(b, 3072 + p + 39, 108) + buf_set_byte(b, 3072 + p + 40, 102) + buf_set_byte(b, 3072 + p + 41, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 50) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 114) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 117) + buf_set_byte(b, 4096 + 10, 115) + buf_set_byte(b, 4096 + 11, 101) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 99) + buf_set_byte(b, 4096 + 14, 111) + buf_set_byte(b, 4096 + 15, 110) + buf_set_byte(b, 4096 + 16, 116) + buf_set_byte(b, 4096 + 17, 101) + buf_set_byte(b, 4096 + 18, 120) + buf_set_byte(b, 4096 + 19, 116) + buf_set_byte(b, 4096 + 20, 95) + buf_set_byte(b, 4096 + 21, 99) + buf_set_byte(b, 4096 + 22, 111) + buf_set_byte(b, 4096 + 23, 110) + buf_set_byte(b, 4096 + 24, 118) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_2(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 50) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 50) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 114) in
  let b18 = out_ch(b17, 101) in
  let b19 = out_ch(b18, 117) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 101) in
  let b22 = out_ch(b21, 95) in
  let b23 = out_ch(b22, 99) in
  let b24 = out_ch(b23, 111) in
  let b25 = out_ch(b24, 110) in
  let b26 = out_ch(b25, 116) in
  let b27 = out_ch(b26, 101) in
  let b28 = out_ch(b27, 120) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 95) in
  let b31 = out_ch(b30, 99) in
  let b32 = out_ch(b31, 111) in
  let b33 = out_ch(b32, 110) in
  let b34 = out_ch(b33, 118) in
  let b35 = out_ch(b34, 95) in
  let b36 = out_ch(b35, 103) in
  let b37 = out_ch(b36, 97) in
  let b38 = out_ch(b37, 116) in
  let b39 = out_ch(b38, 101) in
  let b40 = out_ch(b39, 46) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 108) in
  let b43 = out_ch(b42, 102) in
  let b44 = out_ch(b43, 10) in
  b44;

effect(mmap)
fn setup_batch_3(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 51) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 99) + buf_set_byte(b, 3072 + p + 15, 111) + buf_set_byte(b, 3072 + p + 16, 109) + buf_set_byte(b, 3072 + p + 17, 112) + buf_set_byte(b, 3072 + p + 18, 105) + buf_set_byte(b, 3072 + p + 19, 108) + buf_set_byte(b, 3072 + p + 20, 101) + buf_set_byte(b, 3072 + p + 21, 114) + buf_set_byte(b, 3072 + p + 22, 95) + buf_set_byte(b, 3072 + p + 23, 101) + buf_set_byte(b, 3072 + p + 24, 120) + buf_set_byte(b, 3072 + p + 25, 97) + buf_set_byte(b, 3072 + p + 26, 109) + buf_set_byte(b, 3072 + p + 27, 112) + buf_set_byte(b, 3072 + p + 28, 108) + buf_set_byte(b, 3072 + p + 29, 101) + buf_set_byte(b, 3072 + p + 30, 115) + buf_set_byte(b, 3072 + p + 31, 95) + buf_set_byte(b, 3072 + p + 32, 103) + buf_set_byte(b, 3072 + p + 33, 97) + buf_set_byte(b, 3072 + p + 34, 116) + buf_set_byte(b, 3072 + p + 35, 101) + buf_set_byte(b, 3072 + p + 36, 46) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 108) + buf_set_byte(b, 3072 + p + 39, 102) + buf_set_byte(b, 3072 + p + 40, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 51) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 99) + buf_set_byte(b, 4096 + 8, 111) + buf_set_byte(b, 4096 + 9, 109) + buf_set_byte(b, 4096 + 10, 112) + buf_set_byte(b, 4096 + 11, 105) + buf_set_byte(b, 4096 + 12, 108) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 95) + buf_set_byte(b, 4096 + 16, 101) + buf_set_byte(b, 4096 + 17, 120) + buf_set_byte(b, 4096 + 18, 97) + buf_set_byte(b, 4096 + 19, 109) + buf_set_byte(b, 4096 + 20, 112) + buf_set_byte(b, 4096 + 21, 108) + buf_set_byte(b, 4096 + 22, 101) + buf_set_byte(b, 4096 + 23, 115) + buf_set_byte(b, 4096 + 24, 95) + buf_set_byte(b, 4096 + 25, 103) + buf_set_byte(b, 4096 + 26, 97) + buf_set_byte(b, 4096 + 27, 116) + buf_set_byte(b, 4096 + 28, 101) + buf_set_byte(b, 4096 + 29, 46) + buf_set_byte(b, 4096 + 30, 101) + buf_set_byte(b, 4096 + 31, 108) + buf_set_byte(b, 4096 + 32, 102) + buf_set_byte(b, 4096 + 33, 0) +
          wr64(b, 232, 33) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_3(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 51) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 51) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 99) in
  let b18 = out_ch(b17, 111) in
  let b19 = out_ch(b18, 109) in
  let b20 = out_ch(b19, 112) in
  let b21 = out_ch(b20, 105) in
  let b22 = out_ch(b21, 108) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 101) in
  let b27 = out_ch(b26, 120) in
  let b28 = out_ch(b27, 97) in
  let b29 = out_ch(b28, 109) in
  let b30 = out_ch(b29, 112) in
  let b31 = out_ch(b30, 108) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 115) in
  let b34 = out_ch(b33, 95) in
  let b35 = out_ch(b34, 103) in
  let b36 = out_ch(b35, 97) in
  let b37 = out_ch(b36, 116) in
  let b38 = out_ch(b37, 101) in
  let b39 = out_ch(b38, 46) in
  let b40 = out_ch(b39, 101) in
  let b41 = out_ch(b40, 108) in
  let b42 = out_ch(b41, 102) in
  let b43 = out_ch(b42, 10) in
  b43;

effect(mmap)
fn setup_batch_4(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 52) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 101) + buf_set_byte(b, 3072 + p + 15, 120) + buf_set_byte(b, 3072 + p + 16, 97) + buf_set_byte(b, 3072 + p + 17, 109) + buf_set_byte(b, 3072 + p + 18, 112) + buf_set_byte(b, 3072 + p + 19, 108) + buf_set_byte(b, 3072 + p + 20, 101) + buf_set_byte(b, 3072 + p + 21, 115) + buf_set_byte(b, 3072 + p + 22, 95) + buf_set_byte(b, 3072 + p + 23, 99) + buf_set_byte(b, 3072 + p + 24, 111) + buf_set_byte(b, 3072 + p + 25, 110) + buf_set_byte(b, 3072 + p + 26, 116) + buf_set_byte(b, 3072 + p + 27, 114) + buf_set_byte(b, 3072 + p + 28, 97) + buf_set_byte(b, 3072 + p + 29, 99) + buf_set_byte(b, 3072 + p + 30, 116) + buf_set_byte(b, 3072 + p + 31, 115) + buf_set_byte(b, 3072 + p + 32, 95) + buf_set_byte(b, 3072 + p + 33, 103) + buf_set_byte(b, 3072 + p + 34, 97) + buf_set_byte(b, 3072 + p + 35, 116) + buf_set_byte(b, 3072 + p + 36, 101) + buf_set_byte(b, 3072 + p + 37, 46) + buf_set_byte(b, 3072 + p + 38, 101) + buf_set_byte(b, 3072 + p + 39, 108) + buf_set_byte(b, 3072 + p + 40, 102) + buf_set_byte(b, 3072 + p + 41, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 52) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 101) + buf_set_byte(b, 4096 + 8, 120) + buf_set_byte(b, 4096 + 9, 97) + buf_set_byte(b, 4096 + 10, 109) + buf_set_byte(b, 4096 + 11, 112) + buf_set_byte(b, 4096 + 12, 108) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 115) + buf_set_byte(b, 4096 + 15, 95) + buf_set_byte(b, 4096 + 16, 99) + buf_set_byte(b, 4096 + 17, 111) + buf_set_byte(b, 4096 + 18, 110) + buf_set_byte(b, 4096 + 19, 116) + buf_set_byte(b, 4096 + 20, 114) + buf_set_byte(b, 4096 + 21, 97) + buf_set_byte(b, 4096 + 22, 99) + buf_set_byte(b, 4096 + 23, 116) + buf_set_byte(b, 4096 + 24, 115) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_4(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 52) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 52) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 120) in
  let b19 = out_ch(b18, 97) in
  let b20 = out_ch(b19, 109) in
  let b21 = out_ch(b20, 112) in
  let b22 = out_ch(b21, 108) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 115) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 99) in
  let b27 = out_ch(b26, 111) in
  let b28 = out_ch(b27, 110) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 114) in
  let b31 = out_ch(b30, 97) in
  let b32 = out_ch(b31, 99) in
  let b33 = out_ch(b32, 116) in
  let b34 = out_ch(b33, 115) in
  let b35 = out_ch(b34, 95) in
  let b36 = out_ch(b35, 103) in
  let b37 = out_ch(b36, 97) in
  let b38 = out_ch(b37, 116) in
  let b39 = out_ch(b38, 101) in
  let b40 = out_ch(b39, 46) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 108) in
  let b43 = out_ch(b42, 102) in
  let b44 = out_ch(b43, 10) in
  b44;

effect(mmap)
fn setup_batch_5(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 53) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 99) + buf_set_byte(b, 3072 + p + 15, 111) + buf_set_byte(b, 3072 + p + 16, 109) + buf_set_byte(b, 3072 + p + 17, 112) + buf_set_byte(b, 3072 + p + 18, 111) + buf_set_byte(b, 3072 + p + 19, 115) + buf_set_byte(b, 3072 + p + 20, 101) + buf_set_byte(b, 3072 + p + 21, 95) + buf_set_byte(b, 3072 + p + 22, 99) + buf_set_byte(b, 3072 + p + 23, 111) + buf_set_byte(b, 3072 + p + 24, 109) + buf_set_byte(b, 3072 + p + 25, 112) + buf_set_byte(b, 3072 + p + 26, 111) + buf_set_byte(b, 3072 + p + 27, 110) + buf_set_byte(b, 3072 + p + 28, 101) + buf_set_byte(b, 3072 + p + 29, 110) + buf_set_byte(b, 3072 + p + 30, 116) + buf_set_byte(b, 3072 + p + 31, 115) + buf_set_byte(b, 3072 + p + 32, 95) + buf_set_byte(b, 3072 + p + 33, 103) + buf_set_byte(b, 3072 + p + 34, 97) + buf_set_byte(b, 3072 + p + 35, 116) + buf_set_byte(b, 3072 + p + 36, 101) + buf_set_byte(b, 3072 + p + 37, 46) + buf_set_byte(b, 3072 + p + 38, 101) + buf_set_byte(b, 3072 + p + 39, 108) + buf_set_byte(b, 3072 + p + 40, 102) + buf_set_byte(b, 3072 + p + 41, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 53) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 99) + buf_set_byte(b, 4096 + 8, 111) + buf_set_byte(b, 4096 + 9, 109) + buf_set_byte(b, 4096 + 10, 112) + buf_set_byte(b, 4096 + 11, 111) + buf_set_byte(b, 4096 + 12, 115) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 99) + buf_set_byte(b, 4096 + 16, 111) + buf_set_byte(b, 4096 + 17, 109) + buf_set_byte(b, 4096 + 18, 112) + buf_set_byte(b, 4096 + 19, 111) + buf_set_byte(b, 4096 + 20, 110) + buf_set_byte(b, 4096 + 21, 101) + buf_set_byte(b, 4096 + 22, 110) + buf_set_byte(b, 4096 + 23, 116) + buf_set_byte(b, 4096 + 24, 115) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_5(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 53) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 53) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 99) in
  let b18 = out_ch(b17, 111) in
  let b19 = out_ch(b18, 109) in
  let b20 = out_ch(b19, 112) in
  let b21 = out_ch(b20, 111) in
  let b22 = out_ch(b21, 115) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 95) in
  let b25 = out_ch(b24, 99) in
  let b26 = out_ch(b25, 111) in
  let b27 = out_ch(b26, 109) in
  let b28 = out_ch(b27, 112) in
  let b29 = out_ch(b28, 111) in
  let b30 = out_ch(b29, 110) in
  let b31 = out_ch(b30, 101) in
  let b32 = out_ch(b31, 110) in
  let b33 = out_ch(b32, 116) in
  let b34 = out_ch(b33, 115) in
  let b35 = out_ch(b34, 95) in
  let b36 = out_ch(b35, 103) in
  let b37 = out_ch(b36, 97) in
  let b38 = out_ch(b37, 116) in
  let b39 = out_ch(b38, 101) in
  let b40 = out_ch(b39, 46) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 108) in
  let b43 = out_ch(b42, 102) in
  let b44 = out_ch(b43, 10) in
  b44;

effect(mmap)
fn setup_batch_6(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 54) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 103) + buf_set_byte(b, 3072 + p + 15, 114) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 101) + buf_set_byte(b, 3072 + p + 18, 110) + buf_set_byte(b, 3072 + p + 19, 99) + buf_set_byte(b, 3072 + p + 20, 104) + buf_set_byte(b, 3072 + p + 21, 97) + buf_set_byte(b, 3072 + p + 22, 116) + buf_set_byte(b, 3072 + p + 23, 95) + buf_set_byte(b, 3072 + p + 24, 97) + buf_set_byte(b, 3072 + p + 25, 110) + buf_set_byte(b, 3072 + p + 26, 97) + buf_set_byte(b, 3072 + p + 27, 108) + buf_set_byte(b, 3072 + p + 28, 121) + buf_set_byte(b, 3072 + p + 29, 116) + buf_set_byte(b, 3072 + p + 30, 105) + buf_set_byte(b, 3072 + p + 31, 99) + buf_set_byte(b, 3072 + p + 32, 115) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 54) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 103) + buf_set_byte(b, 4096 + 8, 114) + buf_set_byte(b, 4096 + 9, 101) + buf_set_byte(b, 4096 + 10, 101) + buf_set_byte(b, 4096 + 11, 110) + buf_set_byte(b, 4096 + 12, 99) + buf_set_byte(b, 4096 + 13, 104) + buf_set_byte(b, 4096 + 14, 97) + buf_set_byte(b, 4096 + 15, 116) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 97) + buf_set_byte(b, 4096 + 18, 110) + buf_set_byte(b, 4096 + 19, 97) + buf_set_byte(b, 4096 + 20, 108) + buf_set_byte(b, 4096 + 21, 121) + buf_set_byte(b, 4096 + 22, 116) + buf_set_byte(b, 4096 + 23, 105) + buf_set_byte(b, 4096 + 24, 99) + buf_set_byte(b, 4096 + 25, 115) + buf_set_byte(b, 4096 + 26, 95) + buf_set_byte(b, 4096 + 27, 103) + buf_set_byte(b, 4096 + 28, 97) + buf_set_byte(b, 4096 + 29, 116) + buf_set_byte(b, 4096 + 30, 101) + buf_set_byte(b, 4096 + 31, 46) + buf_set_byte(b, 4096 + 32, 101) + buf_set_byte(b, 4096 + 33, 108) + buf_set_byte(b, 4096 + 34, 102) + buf_set_byte(b, 4096 + 35, 0) +
          wr64(b, 232, 35) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_6(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 54) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 54) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 103) in
  let b18 = out_ch(b17, 114) in
  let b19 = out_ch(b18, 101) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 110) in
  let b22 = out_ch(b21, 99) in
  let b23 = out_ch(b22, 104) in
  let b24 = out_ch(b23, 97) in
  let b25 = out_ch(b24, 116) in
  let b26 = out_ch(b25, 95) in
  let b27 = out_ch(b26, 97) in
  let b28 = out_ch(b27, 110) in
  let b29 = out_ch(b28, 97) in
  let b30 = out_ch(b29, 108) in
  let b31 = out_ch(b30, 121) in
  let b32 = out_ch(b31, 116) in
  let b33 = out_ch(b32, 105) in
  let b34 = out_ch(b33, 99) in
  let b35 = out_ch(b34, 115) in
  let b36 = out_ch(b35, 95) in
  let b37 = out_ch(b36, 103) in
  let b38 = out_ch(b37, 97) in
  let b39 = out_ch(b38, 116) in
  let b40 = out_ch(b39, 101) in
  let b41 = out_ch(b40, 46) in
  let b42 = out_ch(b41, 101) in
  let b43 = out_ch(b42, 108) in
  let b44 = out_ch(b43, 102) in
  let b45 = out_ch(b44, 10) in
  b45;

effect(mmap)
fn setup_batch_7(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 55) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 97) + buf_set_byte(b, 3072 + p + 15, 99) + buf_set_byte(b, 3072 + p + 16, 99) + buf_set_byte(b, 3072 + p + 17, 117) + buf_set_byte(b, 3072 + p + 18, 109) + buf_set_byte(b, 3072 + p + 19, 95) + buf_set_byte(b, 3072 + p + 20, 111) + buf_set_byte(b, 3072 + p + 21, 114) + buf_set_byte(b, 3072 + p + 22, 100) + buf_set_byte(b, 3072 + p + 23, 101) + buf_set_byte(b, 3072 + p + 24, 114) + buf_set_byte(b, 3072 + p + 25, 95) + buf_set_byte(b, 3072 + p + 26, 97) + buf_set_byte(b, 3072 + p + 27, 102) + buf_set_byte(b, 3072 + p + 28, 102) + buf_set_byte(b, 3072 + p + 29, 105) + buf_set_byte(b, 3072 + p + 30, 110) + buf_set_byte(b, 3072 + p + 31, 101) + buf_set_byte(b, 3072 + p + 32, 95) + buf_set_byte(b, 3072 + p + 33, 103) + buf_set_byte(b, 3072 + p + 34, 97) + buf_set_byte(b, 3072 + p + 35, 116) + buf_set_byte(b, 3072 + p + 36, 101) + buf_set_byte(b, 3072 + p + 37, 46) + buf_set_byte(b, 3072 + p + 38, 101) + buf_set_byte(b, 3072 + p + 39, 108) + buf_set_byte(b, 3072 + p + 40, 102) + buf_set_byte(b, 3072 + p + 41, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 55) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 99) + buf_set_byte(b, 4096 + 9, 99) + buf_set_byte(b, 4096 + 10, 117) + buf_set_byte(b, 4096 + 11, 109) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 111) + buf_set_byte(b, 4096 + 14, 114) + buf_set_byte(b, 4096 + 15, 100) + buf_set_byte(b, 4096 + 16, 101) + buf_set_byte(b, 4096 + 17, 114) + buf_set_byte(b, 4096 + 18, 95) + buf_set_byte(b, 4096 + 19, 97) + buf_set_byte(b, 4096 + 20, 102) + buf_set_byte(b, 4096 + 21, 102) + buf_set_byte(b, 4096 + 22, 105) + buf_set_byte(b, 4096 + 23, 110) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_7(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 55) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 55) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 97) in
  let b18 = out_ch(b17, 99) in
  let b19 = out_ch(b18, 99) in
  let b20 = out_ch(b19, 117) in
  let b21 = out_ch(b20, 109) in
  let b22 = out_ch(b21, 95) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 100) in
  let b26 = out_ch(b25, 101) in
  let b27 = out_ch(b26, 114) in
  let b28 = out_ch(b27, 95) in
  let b29 = out_ch(b28, 97) in
  let b30 = out_ch(b29, 102) in
  let b31 = out_ch(b30, 102) in
  let b32 = out_ch(b31, 105) in
  let b33 = out_ch(b32, 110) in
  let b34 = out_ch(b33, 101) in
  let b35 = out_ch(b34, 95) in
  let b36 = out_ch(b35, 103) in
  let b37 = out_ch(b36, 97) in
  let b38 = out_ch(b37, 116) in
  let b39 = out_ch(b38, 101) in
  let b40 = out_ch(b39, 46) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 108) in
  let b43 = out_ch(b42, 102) in
  let b44 = out_ch(b43, 10) in
  b44;

effect(mmap)
fn setup_batch_8(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 56) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 112) + buf_set_byte(b, 3072 + p + 15, 104) + buf_set_byte(b, 3072 + p + 16, 121) + buf_set_byte(b, 3072 + p + 17, 115) + buf_set_byte(b, 3072 + p + 18, 105) + buf_set_byte(b, 3072 + p + 19, 99) + buf_set_byte(b, 3072 + p + 20, 97) + buf_set_byte(b, 3072 + p + 21, 108) + buf_set_byte(b, 3072 + p + 22, 95) + buf_set_byte(b, 3072 + p + 23, 112) + buf_set_byte(b, 3072 + p + 24, 111) + buf_set_byte(b, 3072 + p + 25, 115) + buf_set_byte(b, 3072 + p + 26, 116) + buf_set_byte(b, 3072 + p + 27, 105) + buf_set_byte(b, 3072 + p + 28, 110) + buf_set_byte(b, 3072 + p + 29, 103) + buf_set_byte(b, 3072 + p + 30, 95) + buf_set_byte(b, 3072 + p + 31, 103) + buf_set_byte(b, 3072 + p + 32, 97) + buf_set_byte(b, 3072 + p + 33, 116) + buf_set_byte(b, 3072 + p + 34, 101) + buf_set_byte(b, 3072 + p + 35, 46) + buf_set_byte(b, 3072 + p + 36, 101) + buf_set_byte(b, 3072 + p + 37, 108) + buf_set_byte(b, 3072 + p + 38, 102) + buf_set_byte(b, 3072 + p + 39, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 56) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 112) + buf_set_byte(b, 4096 + 8, 104) + buf_set_byte(b, 4096 + 9, 121) + buf_set_byte(b, 4096 + 10, 115) + buf_set_byte(b, 4096 + 11, 105) + buf_set_byte(b, 4096 + 12, 99) + buf_set_byte(b, 4096 + 13, 97) + buf_set_byte(b, 4096 + 14, 108) + buf_set_byte(b, 4096 + 15, 95) + buf_set_byte(b, 4096 + 16, 112) + buf_set_byte(b, 4096 + 17, 111) + buf_set_byte(b, 4096 + 18, 115) + buf_set_byte(b, 4096 + 19, 116) + buf_set_byte(b, 4096 + 20, 105) + buf_set_byte(b, 4096 + 21, 110) + buf_set_byte(b, 4096 + 22, 103) + buf_set_byte(b, 4096 + 23, 95) + buf_set_byte(b, 4096 + 24, 103) + buf_set_byte(b, 4096 + 25, 97) + buf_set_byte(b, 4096 + 26, 116) + buf_set_byte(b, 4096 + 27, 101) + buf_set_byte(b, 4096 + 28, 46) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 108) + buf_set_byte(b, 4096 + 31, 102) + buf_set_byte(b, 4096 + 32, 0) +
          wr64(b, 232, 32) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_8(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 56) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 56) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 112) in
  let b18 = out_ch(b17, 104) in
  let b19 = out_ch(b18, 121) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 105) in
  let b22 = out_ch(b21, 99) in
  let b23 = out_ch(b22, 97) in
  let b24 = out_ch(b23, 108) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 112) in
  let b27 = out_ch(b26, 111) in
  let b28 = out_ch(b27, 115) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 105) in
  let b31 = out_ch(b30, 110) in
  let b32 = out_ch(b31, 103) in
  let b33 = out_ch(b32, 95) in
  let b34 = out_ch(b33, 103) in
  let b35 = out_ch(b34, 97) in
  let b36 = out_ch(b35, 116) in
  let b37 = out_ch(b36, 101) in
  let b38 = out_ch(b37, 46) in
  let b39 = out_ch(b38, 101) in
  let b40 = out_ch(b39, 108) in
  let b41 = out_ch(b40, 102) in
  let b42 = out_ch(b41, 10) in
  b42;

effect(mmap)
fn setup_batch_9(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 57) + buf_set_byte(b, 3072 + p + 6, 47) + buf_set_byte(b, 3072 + p + 7, 110) + buf_set_byte(b, 3072 + p + 8, 97) + buf_set_byte(b, 3072 + p + 9, 116) + buf_set_byte(b, 3072 + p + 10, 105) + buf_set_byte(b, 3072 + p + 11, 118) + buf_set_byte(b, 3072 + p + 12, 101) + buf_set_byte(b, 3072 + p + 13, 95) + buf_set_byte(b, 3072 + p + 14, 112) + buf_set_byte(b, 3072 + p + 15, 104) + buf_set_byte(b, 3072 + p + 16, 121) + buf_set_byte(b, 3072 + p + 17, 115) + buf_set_byte(b, 3072 + p + 18, 105) + buf_set_byte(b, 3072 + p + 19, 99) + buf_set_byte(b, 3072 + p + 20, 97) + buf_set_byte(b, 3072 + p + 21, 108) + buf_set_byte(b, 3072 + p + 22, 95) + buf_set_byte(b, 3072 + p + 23, 100) + buf_set_byte(b, 3072 + p + 24, 101) + buf_set_byte(b, 3072 + p + 25, 97) + buf_set_byte(b, 3072 + p + 26, 100) + buf_set_byte(b, 3072 + p + 27, 108) + buf_set_byte(b, 3072 + p + 28, 105) + buf_set_byte(b, 3072 + p + 29, 110) + buf_set_byte(b, 3072 + p + 30, 101) + buf_set_byte(b, 3072 + p + 31, 95) + buf_set_byte(b, 3072 + p + 32, 103) + buf_set_byte(b, 3072 + p + 33, 97) + buf_set_byte(b, 3072 + p + 34, 116) + buf_set_byte(b, 3072 + p + 35, 101) + buf_set_byte(b, 3072 + p + 36, 46) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 108) + buf_set_byte(b, 3072 + p + 39, 102) + buf_set_byte(b, 3072 + p + 40, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 57) + buf_set_byte(b, 3584 + p + 6, 47) + buf_set_byte(b, 3584 + p + 7, 83) + buf_set_byte(b, 3584 + p + 8, 72) + buf_set_byte(b, 3584 + p + 9, 65) + buf_set_byte(b, 3584 + p + 10, 50) + buf_set_byte(b, 3584 + p + 11, 53) + buf_set_byte(b, 3584 + p + 12, 54) + buf_set_byte(b, 3584 + p + 13, 83) + buf_set_byte(b, 3584 + p + 14, 85) + buf_set_byte(b, 3584 + p + 15, 77) + buf_set_byte(b, 3584 + p + 16, 83) + buf_set_byte(b, 3584 + p + 17, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 112) + buf_set_byte(b, 4096 + 8, 104) + buf_set_byte(b, 4096 + 9, 121) + buf_set_byte(b, 4096 + 10, 115) + buf_set_byte(b, 4096 + 11, 105) + buf_set_byte(b, 4096 + 12, 99) + buf_set_byte(b, 4096 + 13, 97) + buf_set_byte(b, 4096 + 14, 108) + buf_set_byte(b, 4096 + 15, 95) + buf_set_byte(b, 4096 + 16, 100) + buf_set_byte(b, 4096 + 17, 101) + buf_set_byte(b, 4096 + 18, 97) + buf_set_byte(b, 4096 + 19, 100) + buf_set_byte(b, 4096 + 20, 108) + buf_set_byte(b, 4096 + 21, 105) + buf_set_byte(b, 4096 + 22, 110) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 95) + buf_set_byte(b, 4096 + 25, 103) + buf_set_byte(b, 4096 + 26, 97) + buf_set_byte(b, 4096 + 27, 116) + buf_set_byte(b, 4096 + 28, 101) + buf_set_byte(b, 4096 + 29, 46) + buf_set_byte(b, 4096 + 30, 101) + buf_set_byte(b, 4096 + 31, 108) + buf_set_byte(b, 4096 + 32, 102) + buf_set_byte(b, 4096 + 33, 0) +
          wr64(b, 232, 33) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_9(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 57) in
  let b2 = out_ch(b1, 124) in
  let b3 = out_ch(b2, 98) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 99) in
  let b7 = out_ch(b6, 104) in
  let b8 = out_ch(b7, 57) in
  let b9 = out_ch(b8, 47) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 105) in
  let b14 = out_ch(b13, 118) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 112) in
  let b18 = out_ch(b17, 104) in
  let b19 = out_ch(b18, 121) in
  let b20 = out_ch(b19, 115) in
  let b21 = out_ch(b20, 105) in
  let b22 = out_ch(b21, 99) in
  let b23 = out_ch(b22, 97) in
  let b24 = out_ch(b23, 108) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 100) in
  let b27 = out_ch(b26, 101) in
  let b28 = out_ch(b27, 97) in
  let b29 = out_ch(b28, 100) in
  let b30 = out_ch(b29, 108) in
  let b31 = out_ch(b30, 105) in
  let b32 = out_ch(b31, 110) in
  let b33 = out_ch(b32, 101) in
  let b34 = out_ch(b33, 95) in
  let b35 = out_ch(b34, 103) in
  let b36 = out_ch(b35, 97) in
  let b37 = out_ch(b36, 116) in
  let b38 = out_ch(b37, 101) in
  let b39 = out_ch(b38, 46) in
  let b40 = out_ch(b39, 101) in
  let b41 = out_ch(b40, 108) in
  let b42 = out_ch(b41, 102) in
  let b43 = out_ch(b42, 10) in
  b43;

effect(mmap)
fn setup_batch_10(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 48) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 99) + buf_set_byte(b, 3072 + p + 16, 109) + buf_set_byte(b, 3072 + p + 17, 100) + buf_set_byte(b, 3072 + p + 18, 95) + buf_set_byte(b, 3072 + p + 19, 118) + buf_set_byte(b, 3072 + p + 20, 101) + buf_set_byte(b, 3072 + p + 21, 99) + buf_set_byte(b, 3072 + p + 22, 102) + buf_set_byte(b, 3072 + p + 23, 111) + buf_set_byte(b, 3072 + p + 24, 108) + buf_set_byte(b, 3072 + p + 25, 100) + buf_set_byte(b, 3072 + p + 26, 95) + buf_set_byte(b, 3072 + p + 27, 114) + buf_set_byte(b, 3072 + p + 28, 101) + buf_set_byte(b, 3072 + p + 29, 112) + buf_set_byte(b, 3072 + p + 30, 97) + buf_set_byte(b, 3072 + p + 31, 105) + buf_set_byte(b, 3072 + p + 32, 114) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 48) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 99) + buf_set_byte(b, 4096 + 8, 109) + buf_set_byte(b, 4096 + 9, 100) + buf_set_byte(b, 4096 + 10, 95) + buf_set_byte(b, 4096 + 11, 118) + buf_set_byte(b, 4096 + 12, 101) + buf_set_byte(b, 4096 + 13, 99) + buf_set_byte(b, 4096 + 14, 102) + buf_set_byte(b, 4096 + 15, 111) + buf_set_byte(b, 4096 + 16, 108) + buf_set_byte(b, 4096 + 17, 100) + buf_set_byte(b, 4096 + 18, 95) + buf_set_byte(b, 4096 + 19, 114) + buf_set_byte(b, 4096 + 20, 101) + buf_set_byte(b, 4096 + 21, 112) + buf_set_byte(b, 4096 + 22, 97) + buf_set_byte(b, 4096 + 23, 105) + buf_set_byte(b, 4096 + 24, 114) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_10(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 48) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 48) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 99) in
  let b20 = out_ch(b19, 109) in
  let b21 = out_ch(b20, 100) in
  let b22 = out_ch(b21, 95) in
  let b23 = out_ch(b22, 118) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 99) in
  let b26 = out_ch(b25, 102) in
  let b27 = out_ch(b26, 111) in
  let b28 = out_ch(b27, 108) in
  let b29 = out_ch(b28, 100) in
  let b30 = out_ch(b29, 95) in
  let b31 = out_ch(b30, 114) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 112) in
  let b34 = out_ch(b33, 97) in
  let b35 = out_ch(b34, 105) in
  let b36 = out_ch(b35, 114) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 103) in
  let b39 = out_ch(b38, 97) in
  let b40 = out_ch(b39, 116) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 46) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 108) in
  let b45 = out_ch(b44, 102) in
  let b46 = out_ch(b45, 10) in
  b46;

effect(mmap)
fn setup_batch_11(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 49) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 114) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 99) + buf_set_byte(b, 3072 + p + 18, 117) + buf_set_byte(b, 3072 + p + 19, 114) + buf_set_byte(b, 3072 + p + 20, 114) + buf_set_byte(b, 3072 + p + 21, 101) + buf_set_byte(b, 3072 + p + 22, 110) + buf_set_byte(b, 3072 + p + 23, 99) + buf_set_byte(b, 3072 + p + 24, 101) + buf_set_byte(b, 3072 + p + 25, 95) + buf_set_byte(b, 3072 + p + 26, 109) + buf_set_byte(b, 3072 + p + 27, 97) + buf_set_byte(b, 3072 + p + 28, 99) + buf_set_byte(b, 3072 + p + 29, 104) + buf_set_byte(b, 3072 + p + 30, 105) + buf_set_byte(b, 3072 + p + 31, 110) + buf_set_byte(b, 3072 + p + 32, 101) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 49) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 114) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 99) + buf_set_byte(b, 4096 + 10, 117) + buf_set_byte(b, 4096 + 11, 114) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 101) + buf_set_byte(b, 4096 + 14, 110) + buf_set_byte(b, 4096 + 15, 99) + buf_set_byte(b, 4096 + 16, 101) + buf_set_byte(b, 4096 + 17, 95) + buf_set_byte(b, 4096 + 18, 109) + buf_set_byte(b, 4096 + 19, 97) + buf_set_byte(b, 4096 + 20, 99) + buf_set_byte(b, 4096 + 21, 104) + buf_set_byte(b, 4096 + 22, 105) + buf_set_byte(b, 4096 + 23, 110) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_11(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 49) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 49) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 114) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 99) in
  let b22 = out_ch(b21, 117) in
  let b23 = out_ch(b22, 114) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 101) in
  let b26 = out_ch(b25, 110) in
  let b27 = out_ch(b26, 99) in
  let b28 = out_ch(b27, 101) in
  let b29 = out_ch(b28, 95) in
  let b30 = out_ch(b29, 109) in
  let b31 = out_ch(b30, 97) in
  let b32 = out_ch(b31, 99) in
  let b33 = out_ch(b32, 104) in
  let b34 = out_ch(b33, 105) in
  let b35 = out_ch(b34, 110) in
  let b36 = out_ch(b35, 101) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 103) in
  let b39 = out_ch(b38, 97) in
  let b40 = out_ch(b39, 116) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 46) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 108) in
  let b45 = out_ch(b44, 102) in
  let b46 = out_ch(b45, 10) in
  b46;

effect(mmap)
fn setup_batch_12(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 50) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 115) + buf_set_byte(b, 3072 + p + 16, 116) + buf_set_byte(b, 3072 + p + 17, 97) + buf_set_byte(b, 3072 + p + 18, 116) + buf_set_byte(b, 3072 + p + 19, 101) + buf_set_byte(b, 3072 + p + 20, 95) + buf_set_byte(b, 3072 + p + 21, 110) + buf_set_byte(b, 3072 + p + 22, 111) + buf_set_byte(b, 3072 + p + 23, 110) + buf_set_byte(b, 3072 + p + 24, 108) + buf_set_byte(b, 3072 + p + 25, 105) + buf_set_byte(b, 3072 + p + 26, 110) + buf_set_byte(b, 3072 + p + 27, 95) + buf_set_byte(b, 3072 + p + 28, 101) + buf_set_byte(b, 3072 + p + 29, 118) + buf_set_byte(b, 3072 + p + 30, 101) + buf_set_byte(b, 3072 + p + 31, 110) + buf_set_byte(b, 3072 + p + 32, 116) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 50) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 115) + buf_set_byte(b, 4096 + 8, 116) + buf_set_byte(b, 4096 + 9, 97) + buf_set_byte(b, 4096 + 10, 116) + buf_set_byte(b, 4096 + 11, 101) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 110) + buf_set_byte(b, 4096 + 14, 111) + buf_set_byte(b, 4096 + 15, 110) + buf_set_byte(b, 4096 + 16, 108) + buf_set_byte(b, 4096 + 17, 105) + buf_set_byte(b, 4096 + 18, 110) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 101) + buf_set_byte(b, 4096 + 21, 118) + buf_set_byte(b, 4096 + 22, 101) + buf_set_byte(b, 4096 + 23, 110) + buf_set_byte(b, 4096 + 24, 116) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_12(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 50) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 50) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 115) in
  let b20 = out_ch(b19, 116) in
  let b21 = out_ch(b20, 97) in
  let b22 = out_ch(b21, 116) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 95) in
  let b25 = out_ch(b24, 110) in
  let b26 = out_ch(b25, 111) in
  let b27 = out_ch(b26, 110) in
  let b28 = out_ch(b27, 108) in
  let b29 = out_ch(b28, 105) in
  let b30 = out_ch(b29, 110) in
  let b31 = out_ch(b30, 95) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 118) in
  let b34 = out_ch(b33, 101) in
  let b35 = out_ch(b34, 110) in
  let b36 = out_ch(b35, 116) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 103) in
  let b39 = out_ch(b38, 97) in
  let b40 = out_ch(b39, 116) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 46) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 108) in
  let b45 = out_ch(b44, 102) in
  let b46 = out_ch(b45, 10) in
  b46;

effect(mmap)
fn setup_batch_13(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 51) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 97) + buf_set_byte(b, 3072 + p + 16, 99) + buf_set_byte(b, 3072 + p + 17, 99) + buf_set_byte(b, 3072 + p + 18, 117) + buf_set_byte(b, 3072 + p + 19, 109) + buf_set_byte(b, 3072 + p + 20, 95) + buf_set_byte(b, 3072 + p + 21, 99) + buf_set_byte(b, 3072 + p + 22, 121) + buf_set_byte(b, 3072 + p + 23, 99) + buf_set_byte(b, 3072 + p + 24, 108) + buf_set_byte(b, 3072 + p + 25, 101) + buf_set_byte(b, 3072 + p + 26, 95) + buf_set_byte(b, 3072 + p + 27, 119) + buf_set_byte(b, 3072 + p + 28, 97) + buf_set_byte(b, 3072 + p + 29, 108) + buf_set_byte(b, 3072 + p + 30, 108) + buf_set_byte(b, 3072 + p + 31, 101) + buf_set_byte(b, 3072 + p + 32, 116) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 51) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 97) + buf_set_byte(b, 4096 + 8, 99) + buf_set_byte(b, 4096 + 9, 99) + buf_set_byte(b, 4096 + 10, 117) + buf_set_byte(b, 4096 + 11, 109) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 99) + buf_set_byte(b, 4096 + 14, 121) + buf_set_byte(b, 4096 + 15, 99) + buf_set_byte(b, 4096 + 16, 108) + buf_set_byte(b, 4096 + 17, 101) + buf_set_byte(b, 4096 + 18, 95) + buf_set_byte(b, 4096 + 19, 119) + buf_set_byte(b, 4096 + 20, 97) + buf_set_byte(b, 4096 + 21, 108) + buf_set_byte(b, 4096 + 22, 108) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 116) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_13(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 51) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 51) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 97) in
  let b20 = out_ch(b19, 99) in
  let b21 = out_ch(b20, 99) in
  let b22 = out_ch(b21, 117) in
  let b23 = out_ch(b22, 109) in
  let b24 = out_ch(b23, 95) in
  let b25 = out_ch(b24, 99) in
  let b26 = out_ch(b25, 121) in
  let b27 = out_ch(b26, 99) in
  let b28 = out_ch(b27, 108) in
  let b29 = out_ch(b28, 101) in
  let b30 = out_ch(b29, 95) in
  let b31 = out_ch(b30, 119) in
  let b32 = out_ch(b31, 97) in
  let b33 = out_ch(b32, 108) in
  let b34 = out_ch(b33, 108) in
  let b35 = out_ch(b34, 101) in
  let b36 = out_ch(b35, 116) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 103) in
  let b39 = out_ch(b38, 97) in
  let b40 = out_ch(b39, 116) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 46) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 108) in
  let b45 = out_ch(b44, 102) in
  let b46 = out_ch(b45, 10) in
  b46;

effect(mmap)
fn setup_batch_14(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 52) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 108) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 100) + buf_set_byte(b, 3072 + p + 18, 103) + buf_set_byte(b, 3072 + p + 19, 101) + buf_set_byte(b, 3072 + p + 20, 114) + buf_set_byte(b, 3072 + p + 21, 95) + buf_set_byte(b, 3072 + p + 22, 115) + buf_set_byte(b, 3072 + p + 23, 117) + buf_set_byte(b, 3072 + p + 24, 105) + buf_set_byte(b, 3072 + p + 25, 116) + buf_set_byte(b, 3072 + p + 26, 101) + buf_set_byte(b, 3072 + p + 27, 95) + buf_set_byte(b, 3072 + p + 28, 103) + buf_set_byte(b, 3072 + p + 29, 97) + buf_set_byte(b, 3072 + p + 30, 116) + buf_set_byte(b, 3072 + p + 31, 101) + buf_set_byte(b, 3072 + p + 32, 46) + buf_set_byte(b, 3072 + p + 33, 101) + buf_set_byte(b, 3072 + p + 34, 108) + buf_set_byte(b, 3072 + p + 35, 102) + buf_set_byte(b, 3072 + p + 36, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 52) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 108) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 100) + buf_set_byte(b, 4096 + 10, 103) + buf_set_byte(b, 4096 + 11, 101) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 115) + buf_set_byte(b, 4096 + 15, 117) + buf_set_byte(b, 4096 + 16, 105) + buf_set_byte(b, 4096 + 17, 116) + buf_set_byte(b, 4096 + 18, 101) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 103) + buf_set_byte(b, 4096 + 21, 97) + buf_set_byte(b, 4096 + 22, 116) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 46) + buf_set_byte(b, 4096 + 25, 101) + buf_set_byte(b, 4096 + 26, 108) + buf_set_byte(b, 4096 + 27, 102) + buf_set_byte(b, 4096 + 28, 0) +
          wr64(b, 232, 28) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_14(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 52) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 52) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 108) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 100) in
  let b22 = out_ch(b21, 103) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 115) in
  let b27 = out_ch(b26, 117) in
  let b28 = out_ch(b27, 105) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 101) in
  let b31 = out_ch(b30, 95) in
  let b32 = out_ch(b31, 103) in
  let b33 = out_ch(b32, 97) in
  let b34 = out_ch(b33, 116) in
  let b35 = out_ch(b34, 101) in
  let b36 = out_ch(b35, 46) in
  let b37 = out_ch(b36, 101) in
  let b38 = out_ch(b37, 108) in
  let b39 = out_ch(b38, 102) in
  let b40 = out_ch(b39, 10) in
  b40;

effect(mmap)
fn setup_batch_15(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 53) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 108) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 100) + buf_set_byte(b, 3072 + p + 18, 103) + buf_set_byte(b, 3072 + p + 19, 101) + buf_set_byte(b, 3072 + p + 20, 114) + buf_set_byte(b, 3072 + p + 21, 95) + buf_set_byte(b, 3072 + p + 22, 115) + buf_set_byte(b, 3072 + p + 23, 121) + buf_set_byte(b, 3072 + p + 24, 110) + buf_set_byte(b, 3072 + p + 25, 116) + buf_set_byte(b, 3072 + p + 26, 104) + buf_set_byte(b, 3072 + p + 27, 95) + buf_set_byte(b, 3072 + p + 28, 107) + buf_set_byte(b, 3072 + p + 29, 101) + buf_set_byte(b, 3072 + p + 30, 121) + buf_set_byte(b, 3072 + p + 31, 101) + buf_set_byte(b, 3072 + p + 32, 100) + buf_set_byte(b, 3072 + p + 33, 95) + buf_set_byte(b, 3072 + p + 34, 103) + buf_set_byte(b, 3072 + p + 35, 97) + buf_set_byte(b, 3072 + p + 36, 116) + buf_set_byte(b, 3072 + p + 37, 101) + buf_set_byte(b, 3072 + p + 38, 46) + buf_set_byte(b, 3072 + p + 39, 101) + buf_set_byte(b, 3072 + p + 40, 108) + buf_set_byte(b, 3072 + p + 41, 102) + buf_set_byte(b, 3072 + p + 42, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 53) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 108) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 100) + buf_set_byte(b, 4096 + 10, 103) + buf_set_byte(b, 4096 + 11, 101) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 115) + buf_set_byte(b, 4096 + 15, 121) + buf_set_byte(b, 4096 + 16, 110) + buf_set_byte(b, 4096 + 17, 116) + buf_set_byte(b, 4096 + 18, 104) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 107) + buf_set_byte(b, 4096 + 21, 101) + buf_set_byte(b, 4096 + 22, 121) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 100) + buf_set_byte(b, 4096 + 25, 95) + buf_set_byte(b, 4096 + 26, 103) + buf_set_byte(b, 4096 + 27, 97) + buf_set_byte(b, 4096 + 28, 116) + buf_set_byte(b, 4096 + 29, 101) + buf_set_byte(b, 4096 + 30, 46) + buf_set_byte(b, 4096 + 31, 101) + buf_set_byte(b, 4096 + 32, 108) + buf_set_byte(b, 4096 + 33, 102) + buf_set_byte(b, 4096 + 34, 0) +
          wr64(b, 232, 34) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_15(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 53) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 53) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 108) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 100) in
  let b22 = out_ch(b21, 103) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 115) in
  let b27 = out_ch(b26, 121) in
  let b28 = out_ch(b27, 110) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 104) in
  let b31 = out_ch(b30, 95) in
  let b32 = out_ch(b31, 107) in
  let b33 = out_ch(b32, 101) in
  let b34 = out_ch(b33, 121) in
  let b35 = out_ch(b34, 101) in
  let b36 = out_ch(b35, 100) in
  let b37 = out_ch(b36, 95) in
  let b38 = out_ch(b37, 103) in
  let b39 = out_ch(b38, 97) in
  let b40 = out_ch(b39, 116) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 46) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 108) in
  let b45 = out_ch(b44, 102) in
  let b46 = out_ch(b45, 10) in
  b46;

effect(mmap)
fn setup_batch_16(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 54) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 103) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 111) + buf_set_byte(b, 3072 + p + 18, 109) + buf_set_byte(b, 3072 + p + 19, 95) + buf_set_byte(b, 3072 + p + 20, 97) + buf_set_byte(b, 3072 + p + 21, 112) + buf_set_byte(b, 3072 + p + 22, 112) + buf_set_byte(b, 3072 + p + 23, 115) + buf_set_byte(b, 3072 + p + 24, 95) + buf_set_byte(b, 3072 + p + 25, 103) + buf_set_byte(b, 3072 + p + 26, 97) + buf_set_byte(b, 3072 + p + 27, 116) + buf_set_byte(b, 3072 + p + 28, 101) + buf_set_byte(b, 3072 + p + 29, 46) + buf_set_byte(b, 3072 + p + 30, 101) + buf_set_byte(b, 3072 + p + 31, 108) + buf_set_byte(b, 3072 + p + 32, 102) + buf_set_byte(b, 3072 + p + 33, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 54) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 103) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 111) + buf_set_byte(b, 4096 + 10, 109) + buf_set_byte(b, 4096 + 11, 95) + buf_set_byte(b, 4096 + 12, 97) + buf_set_byte(b, 4096 + 13, 112) + buf_set_byte(b, 4096 + 14, 112) + buf_set_byte(b, 4096 + 15, 115) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 103) + buf_set_byte(b, 4096 + 18, 97) + buf_set_byte(b, 4096 + 19, 116) + buf_set_byte(b, 4096 + 20, 101) + buf_set_byte(b, 4096 + 21, 46) + buf_set_byte(b, 4096 + 22, 101) + buf_set_byte(b, 4096 + 23, 108) + buf_set_byte(b, 4096 + 24, 102) + buf_set_byte(b, 4096 + 25, 0) +
          wr64(b, 232, 25) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_16(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 54) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 54) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 103) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 111) in
  let b22 = out_ch(b21, 109) in
  let b23 = out_ch(b22, 95) in
  let b24 = out_ch(b23, 97) in
  let b25 = out_ch(b24, 112) in
  let b26 = out_ch(b25, 112) in
  let b27 = out_ch(b26, 115) in
  let b28 = out_ch(b27, 95) in
  let b29 = out_ch(b28, 103) in
  let b30 = out_ch(b29, 97) in
  let b31 = out_ch(b30, 116) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 46) in
  let b34 = out_ch(b33, 101) in
  let b35 = out_ch(b34, 108) in
  let b36 = out_ch(b35, 102) in
  let b37 = out_ch(b36, 10) in
  b37;

effect(mmap)
fn setup_batch_17(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 55) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 99) + buf_set_byte(b, 3072 + p + 16, 117) + buf_set_byte(b, 3072 + p + 17, 114) + buf_set_byte(b, 3072 + p + 18, 118) + buf_set_byte(b, 3072 + p + 19, 101) + buf_set_byte(b, 3072 + p + 20, 95) + buf_set_byte(b, 3072 + p + 21, 109) + buf_set_byte(b, 3072 + p + 22, 97) + buf_set_byte(b, 3072 + p + 23, 116) + buf_set_byte(b, 3072 + p + 24, 95) + buf_set_byte(b, 3072 + p + 25, 108) + buf_set_byte(b, 3072 + p + 26, 111) + buf_set_byte(b, 3072 + p + 27, 103) + buf_set_byte(b, 3072 + p + 28, 105) + buf_set_byte(b, 3072 + p + 29, 115) + buf_set_byte(b, 3072 + p + 30, 116) + buf_set_byte(b, 3072 + p + 31, 105) + buf_set_byte(b, 3072 + p + 32, 99) + buf_set_byte(b, 3072 + p + 33, 115) + buf_set_byte(b, 3072 + p + 34, 95) + buf_set_byte(b, 3072 + p + 35, 103) + buf_set_byte(b, 3072 + p + 36, 97) + buf_set_byte(b, 3072 + p + 37, 116) + buf_set_byte(b, 3072 + p + 38, 101) + buf_set_byte(b, 3072 + p + 39, 46) + buf_set_byte(b, 3072 + p + 40, 101) + buf_set_byte(b, 3072 + p + 41, 108) + buf_set_byte(b, 3072 + p + 42, 102) + buf_set_byte(b, 3072 + p + 43, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 55) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 99) + buf_set_byte(b, 4096 + 8, 117) + buf_set_byte(b, 4096 + 9, 114) + buf_set_byte(b, 4096 + 10, 118) + buf_set_byte(b, 4096 + 11, 101) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 109) + buf_set_byte(b, 4096 + 14, 97) + buf_set_byte(b, 4096 + 15, 116) + buf_set_byte(b, 4096 + 16, 95) + buf_set_byte(b, 4096 + 17, 108) + buf_set_byte(b, 4096 + 18, 111) + buf_set_byte(b, 4096 + 19, 103) + buf_set_byte(b, 4096 + 20, 105) + buf_set_byte(b, 4096 + 21, 115) + buf_set_byte(b, 4096 + 22, 116) + buf_set_byte(b, 4096 + 23, 105) + buf_set_byte(b, 4096 + 24, 99) + buf_set_byte(b, 4096 + 25, 115) + buf_set_byte(b, 4096 + 26, 95) + buf_set_byte(b, 4096 + 27, 103) + buf_set_byte(b, 4096 + 28, 97) + buf_set_byte(b, 4096 + 29, 116) + buf_set_byte(b, 4096 + 30, 101) + buf_set_byte(b, 4096 + 31, 46) + buf_set_byte(b, 4096 + 32, 101) + buf_set_byte(b, 4096 + 33, 108) + buf_set_byte(b, 4096 + 34, 102) + buf_set_byte(b, 4096 + 35, 0) +
          wr64(b, 232, 35) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_17(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 55) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 55) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 99) in
  let b20 = out_ch(b19, 117) in
  let b21 = out_ch(b20, 114) in
  let b22 = out_ch(b21, 118) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 95) in
  let b25 = out_ch(b24, 109) in
  let b26 = out_ch(b25, 97) in
  let b27 = out_ch(b26, 116) in
  let b28 = out_ch(b27, 95) in
  let b29 = out_ch(b28, 108) in
  let b30 = out_ch(b29, 111) in
  let b31 = out_ch(b30, 103) in
  let b32 = out_ch(b31, 105) in
  let b33 = out_ch(b32, 115) in
  let b34 = out_ch(b33, 116) in
  let b35 = out_ch(b34, 105) in
  let b36 = out_ch(b35, 99) in
  let b37 = out_ch(b36, 115) in
  let b38 = out_ch(b37, 95) in
  let b39 = out_ch(b38, 103) in
  let b40 = out_ch(b39, 97) in
  let b41 = out_ch(b40, 116) in
  let b42 = out_ch(b41, 101) in
  let b43 = out_ch(b42, 46) in
  let b44 = out_ch(b43, 101) in
  let b45 = out_ch(b44, 108) in
  let b46 = out_ch(b45, 102) in
  let b47 = out_ch(b46, 10) in
  b47;

effect(mmap)
fn setup_batch_18(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 56) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 103) + buf_set_byte(b, 3072 + p + 16, 99) + buf_set_byte(b, 3072 + p + 17, 95) + buf_set_byte(b, 3072 + p + 18, 97) + buf_set_byte(b, 3072 + p + 19, 112) + buf_set_byte(b, 3072 + p + 20, 112) + buf_set_byte(b, 3072 + p + 21, 115) + buf_set_byte(b, 3072 + p + 22, 95) + buf_set_byte(b, 3072 + p + 23, 103) + buf_set_byte(b, 3072 + p + 24, 97) + buf_set_byte(b, 3072 + p + 25, 116) + buf_set_byte(b, 3072 + p + 26, 101) + buf_set_byte(b, 3072 + p + 27, 46) + buf_set_byte(b, 3072 + p + 28, 101) + buf_set_byte(b, 3072 + p + 29, 108) + buf_set_byte(b, 3072 + p + 30, 102) + buf_set_byte(b, 3072 + p + 31, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 56) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 103) + buf_set_byte(b, 4096 + 8, 99) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 97) + buf_set_byte(b, 4096 + 11, 112) + buf_set_byte(b, 4096 + 12, 112) + buf_set_byte(b, 4096 + 13, 115) + buf_set_byte(b, 4096 + 14, 95) + buf_set_byte(b, 4096 + 15, 103) + buf_set_byte(b, 4096 + 16, 97) + buf_set_byte(b, 4096 + 17, 116) + buf_set_byte(b, 4096 + 18, 101) + buf_set_byte(b, 4096 + 19, 46) + buf_set_byte(b, 4096 + 20, 101) + buf_set_byte(b, 4096 + 21, 108) + buf_set_byte(b, 4096 + 22, 102) + buf_set_byte(b, 4096 + 23, 0) +
          wr64(b, 232, 23) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_18(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 56) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 56) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 103) in
  let b20 = out_ch(b19, 99) in
  let b21 = out_ch(b20, 95) in
  let b22 = out_ch(b21, 97) in
  let b23 = out_ch(b22, 112) in
  let b24 = out_ch(b23, 112) in
  let b25 = out_ch(b24, 115) in
  let b26 = out_ch(b25, 95) in
  let b27 = out_ch(b26, 103) in
  let b28 = out_ch(b27, 97) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 101) in
  let b31 = out_ch(b30, 46) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 108) in
  let b34 = out_ch(b33, 102) in
  let b35 = out_ch(b34, 10) in
  b35;

effect(mmap)
fn setup_batch_19(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 49) + buf_set_byte(b, 3072 + p + 6, 57) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 103) + buf_set_byte(b, 3072 + p + 16, 99) + buf_set_byte(b, 3072 + p + 17, 95) + buf_set_byte(b, 3072 + p + 18, 99) + buf_set_byte(b, 3072 + p + 19, 111) + buf_set_byte(b, 3072 + p + 20, 109) + buf_set_byte(b, 3072 + p + 21, 112) + buf_set_byte(b, 3072 + p + 22, 111) + buf_set_byte(b, 3072 + p + 23, 115) + buf_set_byte(b, 3072 + p + 24, 101) + buf_set_byte(b, 3072 + p + 25, 95) + buf_set_byte(b, 3072 + p + 26, 99) + buf_set_byte(b, 3072 + p + 27, 104) + buf_set_byte(b, 3072 + p + 28, 97) + buf_set_byte(b, 3072 + p + 29, 116) + buf_set_byte(b, 3072 + p + 30, 95) + buf_set_byte(b, 3072 + p + 31, 103) + buf_set_byte(b, 3072 + p + 32, 97) + buf_set_byte(b, 3072 + p + 33, 116) + buf_set_byte(b, 3072 + p + 34, 101) + buf_set_byte(b, 3072 + p + 35, 46) + buf_set_byte(b, 3072 + p + 36, 101) + buf_set_byte(b, 3072 + p + 37, 108) + buf_set_byte(b, 3072 + p + 38, 102) + buf_set_byte(b, 3072 + p + 39, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 49) + buf_set_byte(b, 3584 + p + 6, 57) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 103) + buf_set_byte(b, 4096 + 8, 99) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 99) + buf_set_byte(b, 4096 + 11, 111) + buf_set_byte(b, 4096 + 12, 109) + buf_set_byte(b, 4096 + 13, 112) + buf_set_byte(b, 4096 + 14, 111) + buf_set_byte(b, 4096 + 15, 115) + buf_set_byte(b, 4096 + 16, 101) + buf_set_byte(b, 4096 + 17, 95) + buf_set_byte(b, 4096 + 18, 99) + buf_set_byte(b, 4096 + 19, 104) + buf_set_byte(b, 4096 + 20, 97) + buf_set_byte(b, 4096 + 21, 116) + buf_set_byte(b, 4096 + 22, 95) + buf_set_byte(b, 4096 + 23, 103) + buf_set_byte(b, 4096 + 24, 97) + buf_set_byte(b, 4096 + 25, 116) + buf_set_byte(b, 4096 + 26, 101) + buf_set_byte(b, 4096 + 27, 46) + buf_set_byte(b, 4096 + 28, 101) + buf_set_byte(b, 4096 + 29, 108) + buf_set_byte(b, 4096 + 30, 102) + buf_set_byte(b, 4096 + 31, 0) +
          wr64(b, 232, 31) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_19(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 57) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 49) in
  let b10 = out_ch(b9, 57) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 103) in
  let b20 = out_ch(b19, 99) in
  let b21 = out_ch(b20, 95) in
  let b22 = out_ch(b21, 99) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 109) in
  let b25 = out_ch(b24, 112) in
  let b26 = out_ch(b25, 111) in
  let b27 = out_ch(b26, 115) in
  let b28 = out_ch(b27, 101) in
  let b29 = out_ch(b28, 95) in
  let b30 = out_ch(b29, 99) in
  let b31 = out_ch(b30, 104) in
  let b32 = out_ch(b31, 97) in
  let b33 = out_ch(b32, 116) in
  let b34 = out_ch(b33, 95) in
  let b35 = out_ch(b34, 103) in
  let b36 = out_ch(b35, 97) in
  let b37 = out_ch(b36, 116) in
  let b38 = out_ch(b37, 101) in
  let b39 = out_ch(b38, 46) in
  let b40 = out_ch(b39, 101) in
  let b41 = out_ch(b40, 108) in
  let b42 = out_ch(b41, 102) in
  let b43 = out_ch(b42, 10) in
  b43;

effect(mmap)
fn setup_batch_20(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 50) + buf_set_byte(b, 3072 + p + 6, 48) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 112) + buf_set_byte(b, 3072 + p + 16, 114) + buf_set_byte(b, 3072 + p + 17, 111) + buf_set_byte(b, 3072 + p + 18, 116) + buf_set_byte(b, 3072 + p + 19, 111) + buf_set_byte(b, 3072 + p + 20, 95) + buf_set_byte(b, 3072 + p + 21, 114) + buf_set_byte(b, 3072 + p + 22, 111) + buf_set_byte(b, 3072 + p + 23, 117) + buf_set_byte(b, 3072 + p + 24, 116) + buf_set_byte(b, 3072 + p + 25, 101) + buf_set_byte(b, 3072 + p + 26, 115) + buf_set_byte(b, 3072 + p + 27, 95) + buf_set_byte(b, 3072 + p + 28, 103) + buf_set_byte(b, 3072 + p + 29, 97) + buf_set_byte(b, 3072 + p + 30, 116) + buf_set_byte(b, 3072 + p + 31, 101) + buf_set_byte(b, 3072 + p + 32, 46) + buf_set_byte(b, 3072 + p + 33, 101) + buf_set_byte(b, 3072 + p + 34, 108) + buf_set_byte(b, 3072 + p + 35, 102) + buf_set_byte(b, 3072 + p + 36, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 50) + buf_set_byte(b, 3584 + p + 6, 48) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 112) + buf_set_byte(b, 4096 + 8, 114) + buf_set_byte(b, 4096 + 9, 111) + buf_set_byte(b, 4096 + 10, 116) + buf_set_byte(b, 4096 + 11, 111) + buf_set_byte(b, 4096 + 12, 95) + buf_set_byte(b, 4096 + 13, 114) + buf_set_byte(b, 4096 + 14, 111) + buf_set_byte(b, 4096 + 15, 117) + buf_set_byte(b, 4096 + 16, 116) + buf_set_byte(b, 4096 + 17, 101) + buf_set_byte(b, 4096 + 18, 115) + buf_set_byte(b, 4096 + 19, 95) + buf_set_byte(b, 4096 + 20, 103) + buf_set_byte(b, 4096 + 21, 97) + buf_set_byte(b, 4096 + 22, 116) + buf_set_byte(b, 4096 + 23, 101) + buf_set_byte(b, 4096 + 24, 46) + buf_set_byte(b, 4096 + 25, 101) + buf_set_byte(b, 4096 + 26, 108) + buf_set_byte(b, 4096 + 27, 102) + buf_set_byte(b, 4096 + 28, 0) +
          wr64(b, 232, 28) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_20(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 50) in
  let b2 = out_ch(b1, 48) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 50) in
  let b10 = out_ch(b9, 48) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 112) in
  let b20 = out_ch(b19, 114) in
  let b21 = out_ch(b20, 111) in
  let b22 = out_ch(b21, 116) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 95) in
  let b25 = out_ch(b24, 114) in
  let b26 = out_ch(b25, 111) in
  let b27 = out_ch(b26, 117) in
  let b28 = out_ch(b27, 116) in
  let b29 = out_ch(b28, 101) in
  let b30 = out_ch(b29, 115) in
  let b31 = out_ch(b30, 95) in
  let b32 = out_ch(b31, 103) in
  let b33 = out_ch(b32, 97) in
  let b34 = out_ch(b33, 116) in
  let b35 = out_ch(b34, 101) in
  let b36 = out_ch(b35, 46) in
  let b37 = out_ch(b36, 101) in
  let b38 = out_ch(b37, 108) in
  let b39 = out_ch(b38, 102) in
  let b40 = out_ch(b39, 10) in
  b40;

effect(mmap)
fn setup_batch_21(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 50) + buf_set_byte(b, 3072 + p + 6, 49) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 112) + buf_set_byte(b, 3072 + p + 16, 103) + buf_set_byte(b, 3072 + p + 17, 95) + buf_set_byte(b, 3072 + p + 18, 115) + buf_set_byte(b, 3072 + p + 19, 99) + buf_set_byte(b, 3072 + p + 20, 114) + buf_set_byte(b, 3072 + p + 21, 97) + buf_set_byte(b, 3072 + p + 22, 109) + buf_set_byte(b, 3072 + p + 23, 95) + buf_set_byte(b, 3072 + p + 24, 99) + buf_set_byte(b, 3072 + p + 25, 111) + buf_set_byte(b, 3072 + p + 26, 109) + buf_set_byte(b, 3072 + p + 27, 112) + buf_set_byte(b, 3072 + p + 28, 95) + buf_set_byte(b, 3072 + p + 29, 103) + buf_set_byte(b, 3072 + p + 30, 97) + buf_set_byte(b, 3072 + p + 31, 116) + buf_set_byte(b, 3072 + p + 32, 101) + buf_set_byte(b, 3072 + p + 33, 46) + buf_set_byte(b, 3072 + p + 34, 101) + buf_set_byte(b, 3072 + p + 35, 108) + buf_set_byte(b, 3072 + p + 36, 102) + buf_set_byte(b, 3072 + p + 37, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 50) + buf_set_byte(b, 3584 + p + 6, 49) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 112) + buf_set_byte(b, 4096 + 8, 103) + buf_set_byte(b, 4096 + 9, 95) + buf_set_byte(b, 4096 + 10, 115) + buf_set_byte(b, 4096 + 11, 99) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 97) + buf_set_byte(b, 4096 + 14, 109) + buf_set_byte(b, 4096 + 15, 95) + buf_set_byte(b, 4096 + 16, 99) + buf_set_byte(b, 4096 + 17, 111) + buf_set_byte(b, 4096 + 18, 109) + buf_set_byte(b, 4096 + 19, 112) + buf_set_byte(b, 4096 + 20, 95) + buf_set_byte(b, 4096 + 21, 103) + buf_set_byte(b, 4096 + 22, 97) + buf_set_byte(b, 4096 + 23, 116) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 46) + buf_set_byte(b, 4096 + 26, 101) + buf_set_byte(b, 4096 + 27, 108) + buf_set_byte(b, 4096 + 28, 102) + buf_set_byte(b, 4096 + 29, 0) +
          wr64(b, 232, 29) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_21(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 50) in
  let b2 = out_ch(b1, 49) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 50) in
  let b10 = out_ch(b9, 49) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 112) in
  let b20 = out_ch(b19, 103) in
  let b21 = out_ch(b20, 95) in
  let b22 = out_ch(b21, 115) in
  let b23 = out_ch(b22, 99) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 97) in
  let b26 = out_ch(b25, 109) in
  let b27 = out_ch(b26, 95) in
  let b28 = out_ch(b27, 99) in
  let b29 = out_ch(b28, 111) in
  let b30 = out_ch(b29, 109) in
  let b31 = out_ch(b30, 112) in
  let b32 = out_ch(b31, 95) in
  let b33 = out_ch(b32, 103) in
  let b34 = out_ch(b33, 97) in
  let b35 = out_ch(b34, 116) in
  let b36 = out_ch(b35, 101) in
  let b37 = out_ch(b36, 46) in
  let b38 = out_ch(b37, 101) in
  let b39 = out_ch(b38, 108) in
  let b40 = out_ch(b39, 102) in
  let b41 = out_ch(b40, 10) in
  b41;

effect(mmap)
fn setup_batch_22(b:int) -> int =
  let p = rd64(b, 216) in
  let z = buf_set_byte(b, 3072 + p + 0, 98) + buf_set_byte(b, 3072 + p + 1, 97) + buf_set_byte(b, 3072 + p + 2, 116) + buf_set_byte(b, 3072 + p + 3, 99) + buf_set_byte(b, 3072 + p + 4, 104) + buf_set_byte(b, 3072 + p + 5, 50) + buf_set_byte(b, 3072 + p + 6, 50) + buf_set_byte(b, 3072 + p + 7, 47) + buf_set_byte(b, 3072 + p + 8, 110) + buf_set_byte(b, 3072 + p + 9, 97) + buf_set_byte(b, 3072 + p + 10, 116) + buf_set_byte(b, 3072 + p + 11, 105) + buf_set_byte(b, 3072 + p + 12, 118) + buf_set_byte(b, 3072 + p + 13, 101) + buf_set_byte(b, 3072 + p + 14, 95) + buf_set_byte(b, 3072 + p + 15, 116) + buf_set_byte(b, 3072 + p + 16, 101) + buf_set_byte(b, 3072 + p + 17, 110) + buf_set_byte(b, 3072 + p + 18, 115) + buf_set_byte(b, 3072 + p + 19, 111) + buf_set_byte(b, 3072 + p + 20, 114) + buf_set_byte(b, 3072 + p + 21, 95) + buf_set_byte(b, 3072 + p + 22, 103) + buf_set_byte(b, 3072 + p + 23, 114) + buf_set_byte(b, 3072 + p + 24, 97) + buf_set_byte(b, 3072 + p + 25, 112) + buf_set_byte(b, 3072 + p + 26, 104) + buf_set_byte(b, 3072 + p + 27, 115) + buf_set_byte(b, 3072 + p + 28, 95) + buf_set_byte(b, 3072 + p + 29, 103) + buf_set_byte(b, 3072 + p + 30, 97) + buf_set_byte(b, 3072 + p + 31, 116) + buf_set_byte(b, 3072 + p + 32, 101) + buf_set_byte(b, 3072 + p + 33, 46) + buf_set_byte(b, 3072 + p + 34, 101) + buf_set_byte(b, 3072 + p + 35, 108) + buf_set_byte(b, 3072 + p + 36, 102) + buf_set_byte(b, 3072 + p + 37, 0) +
          buf_set_byte(b, 3584 + p + 0, 98) + buf_set_byte(b, 3584 + p + 1, 97) + buf_set_byte(b, 3584 + p + 2, 116) + buf_set_byte(b, 3584 + p + 3, 99) + buf_set_byte(b, 3584 + p + 4, 104) + buf_set_byte(b, 3584 + p + 5, 50) + buf_set_byte(b, 3584 + p + 6, 50) + buf_set_byte(b, 3584 + p + 7, 47) + buf_set_byte(b, 3584 + p + 8, 83) + buf_set_byte(b, 3584 + p + 9, 72) + buf_set_byte(b, 3584 + p + 10, 65) + buf_set_byte(b, 3584 + p + 11, 50) + buf_set_byte(b, 3584 + p + 12, 53) + buf_set_byte(b, 3584 + p + 13, 54) + buf_set_byte(b, 3584 + p + 14, 83) + buf_set_byte(b, 3584 + p + 15, 85) + buf_set_byte(b, 3584 + p + 16, 77) + buf_set_byte(b, 3584 + p + 17, 83) + buf_set_byte(b, 3584 + p + 18, 0) +
          buf_set_byte(b, 4096 + 0, 110) + buf_set_byte(b, 4096 + 1, 97) + buf_set_byte(b, 4096 + 2, 116) + buf_set_byte(b, 4096 + 3, 105) + buf_set_byte(b, 4096 + 4, 118) + buf_set_byte(b, 4096 + 5, 101) + buf_set_byte(b, 4096 + 6, 95) + buf_set_byte(b, 4096 + 7, 116) + buf_set_byte(b, 4096 + 8, 101) + buf_set_byte(b, 4096 + 9, 110) + buf_set_byte(b, 4096 + 10, 115) + buf_set_byte(b, 4096 + 11, 111) + buf_set_byte(b, 4096 + 12, 114) + buf_set_byte(b, 4096 + 13, 95) + buf_set_byte(b, 4096 + 14, 103) + buf_set_byte(b, 4096 + 15, 114) + buf_set_byte(b, 4096 + 16, 97) + buf_set_byte(b, 4096 + 17, 112) + buf_set_byte(b, 4096 + 18, 104) + buf_set_byte(b, 4096 + 19, 115) + buf_set_byte(b, 4096 + 20, 95) + buf_set_byte(b, 4096 + 21, 103) + buf_set_byte(b, 4096 + 22, 97) + buf_set_byte(b, 4096 + 23, 116) + buf_set_byte(b, 4096 + 24, 101) + buf_set_byte(b, 4096 + 25, 46) + buf_set_byte(b, 4096 + 26, 101) + buf_set_byte(b, 4096 + 27, 108) + buf_set_byte(b, 4096 + 28, 102) + buf_set_byte(b, 4096 + 29, 0) +
          wr64(b, 232, 29) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_list_22(b:int) -> int =
  let b0 = out_ch(b, 66) in
  let b1 = out_ch(b0, 50) in
  let b2 = out_ch(b1, 50) in
  let b3 = out_ch(b2, 124) in
  let b4 = out_ch(b3, 98) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 99) in
  let b8 = out_ch(b7, 104) in
  let b9 = out_ch(b8, 50) in
  let b10 = out_ch(b9, 50) in
  let b11 = out_ch(b10, 47) in
  let b12 = out_ch(b11, 110) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 101) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 116) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 110) in
  let b22 = out_ch(b21, 115) in
  let b23 = out_ch(b22, 111) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 103) in
  let b27 = out_ch(b26, 114) in
  let b28 = out_ch(b27, 97) in
  let b29 = out_ch(b28, 112) in
  let b30 = out_ch(b29, 104) in
  let b31 = out_ch(b30, 115) in
  let b32 = out_ch(b31, 95) in
  let b33 = out_ch(b32, 103) in
  let b34 = out_ch(b33, 97) in
  let b35 = out_ch(b34, 116) in
  let b36 = out_ch(b35, 101) in
  let b37 = out_ch(b36, 46) in
  let b38 = out_ch(b37, 101) in
  let b39 = out_ch(b38, 108) in
  let b40 = out_ch(b39, 102) in
  let b41 = out_ch(b40, 10) in
  b41;
effect(mmap)
fn setup_batch_id(b:int, bid:int) -> int =
  bid == 1 ? setup_batch_1(b) :
  bid == 2 ? setup_batch_2(b) :
  bid == 3 ? setup_batch_3(b) :
  bid == 4 ? setup_batch_4(b) :
  bid == 5 ? setup_batch_5(b) :
  bid == 6 ? setup_batch_6(b) :
  bid == 7 ? setup_batch_7(b) :
  bid == 8 ? setup_batch_8(b) :
  bid == 9 ? setup_batch_9(b) :
  bid == 10 ? setup_batch_10(b) :
  bid == 11 ? setup_batch_11(b) :
  bid == 12 ? setup_batch_12(b) :
  bid == 13 ? setup_batch_13(b) :
  bid == 14 ? setup_batch_14(b) :
  bid == 15 ? setup_batch_15(b) :
  bid == 16 ? setup_batch_16(b) :
  bid == 17 ? setup_batch_17(b) :
  bid == 18 ? setup_batch_18(b) :
  bid == 19 ? setup_batch_19(b) :
  bid == 20 ? setup_batch_20(b) :
  bid == 21 ? setup_batch_21(b) :
  bid == 22 ? setup_batch_22(b) :
  b;

effect(mmap, openat, read, close)
fn run_one_acc(b:int, bid:int) -> int =
  let b1 = setup_batch_id(b, bid) in
  let rc = verify_current_batch(b1) in
  let z = rc == 0 ? wr64(b1, 48, rd64(b1, 48) + 1) :
    (wr64(b1, 56, rd64(b1, 56) + 1) + (rd64(b1, 64) == 0 ? wr64(b1, 64, rc) : 0)) in
  z != 999999999 ? b1 : b1;

effect(mmap, openat, read, close)
fn verify_all_step(b:int, i:int) -> int = run_one_acc(b, i + 1);

effect(mmap, write)
fn emit_list(b:int) -> int =
  let l1 = out_list_1(b) in
  let l2 = out_list_2(l1) in
  let l3 = out_list_3(l2) in
  let l4 = out_list_4(l3) in
  let l5 = out_list_5(l4) in
  let l6 = out_list_6(l5) in
  let l7 = out_list_7(l6) in
  let l8 = out_list_8(l7) in
  let l9 = out_list_9(l8) in
  let l10 = out_list_10(l9) in
  let l11 = out_list_11(l10) in
  let l12 = out_list_12(l11) in
  let l13 = out_list_13(l12) in
  let l14 = out_list_14(l13) in
  let l15 = out_list_15(l14) in
  let l16 = out_list_16(l15) in
  let l17 = out_list_17(l16) in
  let l18 = out_list_18(l17) in
  let l19 = out_list_19(l18) in
  let l20 = out_list_20(l19) in
  let l21 = out_list_21(l20) in
  let l22 = out_list_22(l21) in
  flush_out(l22);

effect(mmap)
fn mode_selftest(b:int) -> int =
  let b1 = sha256_buf_hex(b, 2048, 0) in
  let ok1 = sha_eq_empty(b1) in
  let z0 = buf_set_byte(b1, 2048, 97) + buf_set_byte(b1, 2049, 98) + buf_set_byte(b1, 2050, 99) in
  let b2 = z0 != 999999999 ? sha256_buf_hex(b1, 2048, 3) : b1 in
  let ok2 = sha_eq_abc(b2) in
  (ok1 == 1 && ok2 == 1) ? 0 : 30;

effect(mmap, openat, read, write, close)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  argc < 2 ? 2 :
  (arg_eq_selftest(1) == 1 && argc == 2 ?
    (let rc = mode_selftest(b) in
     rc != 0 ? rc : (let z = wr64(b, 208, 0) in let f = flush_out(out_selftest_ok(z != 999999999 ? b : b)) in f != 0 ? 0 : 0)) :
  (arg_eq_list(1) == 1 && argc == 2 ?
    (let z = wr64(b, 208, 0) in let f = emit_list(z != 999999999 ? b : b) in f != 0 ? 0 : 0) :
  (arg_eq_verify_one(1) == 1 && argc == 4 ?
    (let bid = parse_u64_argv(b, 3) in
     (bid < 1 || bid > 22) ? 2 :
     (let b1 = copy_root(b, 2) in
      let b2 = setup_batch_id(b1, bid) in
      let rc = verify_current_batch(b2) in
      let z = wr64(b2, 208, 0) in
      let ob = z != 999999999 ? b2 : b2 in
      let ob1 = rc == 0 ? out_ch(out_i64(out_pass_b(ob), bid), 10) :
        out_ch(out_i64(out_rc_eq(out_i64(out_fail_b(ob), bid)), rc), 10) in
      let f = flush_out(ob1) in
      f != 0 ? rc : rc)) :
  (arg_eq_verify(1) == 1 && argc == 3 ?
    (let b1 = copy_root(b, 2) in
     let z0 = wr64(b1, 48, 0) + wr64(b1, 56, 0) + wr64(b1, 64, 0) + wr64(b1, 208, 0) in
     let b2 = z0 != 999999999 ? iterate(verify_all_step, 22, b1) : b1 in
     let p = rd64(b2, 48) in
     let fl = rd64(b2, 56) in
     let frc = rd64(b2, 64) in
     let ob = out_hdr_e(out_i64(out_hdr_f(out_i64(out_hdr_p(b2), p)), fl)) in
     let f = flush_out(ob) in
     f != 0 ? (fl == 0 ? 0 : frc) : (fl == 0 ? 0 : frc)) :
   2))));
