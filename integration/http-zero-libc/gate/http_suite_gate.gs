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
fn cmp_hex64_step(b:int, i:int) -> int =
  let z = buf_byte(b, 1664 + i) != cli_argv_byte(rd64(b, 88), i) ? wr64(b, 192, 0) : 0 in
  z != 999999999 ? b : b;

// Runs child at path b+3072 with argv pointers stored at b+3648.. and empty envp at b+3600
effect(mmap, openat, close, fork, execve, wait4, exit_group)
fn run_child_empty_env(b:int) -> int =
  let z0 = buf_set_byte(b, 3584, 47) + buf_set_byte(b, 3585, 100) + buf_set_byte(b, 3586, 101) +
           buf_set_byte(b, 3587, 118) + buf_set_byte(b, 3588, 47) + buf_set_byte(b, 3589, 110) +
           buf_set_byte(b, 3590, 117) + buf_set_byte(b, 3591, 108) + buf_set_byte(b, 3592, 108) +
           buf_set_byte(b, 3593, 0) + wr64(b, 3600, 0) + wr64(b, 152, 0 - 1) in
  let pid = z0 != 999999999 ? sys_fork() : (0 - 1) in
  pid < 0 ? (0 - 30) :
  (pid == 0 ?
    (let c0 = sys_close(0) in
     let o0 = c0 >= (0 - 1000000) ? sys_openat(0 - 100, b + 3584, 0, 0) : 0 in
     let c1 = o0 >= (0 - 1000000) ? sys_close(1) : 0 in
     let c2 = c1 >= (0 - 1000000) ? sys_close(2) : 0 in
     let ex = c2 >= (0 - 1000000) ? sys_execve(b + 3072, b + 3648, b + 3600) : 0 in
     sys_exit(ex != 999999999 ? 127 : 127)) :
    (let wr = sys_wait4(pid, b + 152, 0, 0) in
     wr != pid ? (0 - 31) :
     (let st = rd32(b, 152) in
      (st & 127) != 0 ? (0 - 32) :
      (((st >> 8) & 255) == 0 ? 0 : (0 - 33)))));

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn verify_one(b:int, exp_size:int, sha_argv_idx:int, exec_check:int) -> int =
  let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let z0 = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 136, fd) in
   let b1 = z0 != 999999999 ? iterate(read_file_step, 1024, b) : b in
   let cl = sys_close(fd) in
   let st = cl >= (0 - 1000000) ? rd64(b1, 8) : 2 in
   let got = rd64(b1, 0) in
   st != 1 ? (0 - 5) :
   (got <= 0 ? (0 - 5) :
    ((exp_size != 0 && got != exp_size) ? (0 - 6) :
     (let ec = check_elf64_zero_libc(b1, 65536, got) in
      ec != 0 ? ec :
      (let b2 = sha_argv_idx > 0 ? sha256_buf_hex(b1, 65536, got) : b1 in
       let sha_ok = sha_argv_idx <= 0 ? 1 :
         (let z1 = wr64(b2, 88, sha_argv_idx) + wr64(b2, 192, 1) in
          let b3 = z1 != 999999999 ? iterate(cmp_hex64_step, 64, b2) : b2 in
          (cli_argv_byte(sha_argv_idx, 64) == 0 && rd64(b3, 192) == 1) ? 1 : 0) in
       sha_ok == 0 ? (0 - 20) :
       (exec_check == 1 ? run_child_empty_env(b2) : 0))))));

// =====================================================================
// Negative self-tests (8 guards)
// =====================================================================
effect(mmap)
fn eq_empty_sha_step(b:int, i:int) -> int =
  let exp = (i==0 ? 101 : (i==1 ? 51 : (i==2 ? 98 : (i==3 ? 48 : (i==4 ? 99 : (i==5 ? 52 : (i==6 ? 52 : (i==7 ? 50 :
            (i==8 ? 57 : (i==9 ? 56 : (i==10 ? 102 : (i==11 ? 99 : (i==12 ? 49 : (i==13 ? 99 : (i==14 ? 49 : (i==15 ? 52 :
            (i==16 ? 57 : (i==17 ? 97 : (i==18 ? 102 : (i==19 ? 98 : (i==20 ? 102 : (i==21 ? 52 : (i==22 ? 99 : (i==23 ? 56 :
            (i==24 ? 57 : (i==25 ? 57 : (i==26 ? 54 : (i==27 ? 102 : (i==28 ? 98 : (i==29 ? 57 : (i==30 ? 50 : (i==31 ? 52 :
            (i==32 ? 50 : (i==33 ? 55 : (i==34 ? 97 : (i==35 ? 101 : (i==36 ? 52 : (i==37 ? 49 : (i==38 ? 101 : (i==39 ? 52 :
            (i==40 ? 54 : (i==41 ? 52 : (i==42 ? 57 : (i==43 ? 98 : (i==44 ? 57 : (i==45 ? 51 : (i==46 ? 52 : (i==47 ? 99 :
            (i==48 ? 97 : (i==49 ? 52 : (i==50 ? 57 : (i==51 ? 53 : (i==52 ? 57 : (i==53 ? 57 : (i==54 ? 49 : (i==55 ? 98 :
            (i==56 ? 55 : (i==57 ? 56 : (i==58 ? 53 : (i==59 ? 50 : (i==60 ? 98 : (i==61 ? 56 : (i==62 ? 53 : 53))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))) in
  let z = buf_byte(b, 1664 + i) != exp ? wr64(b, 192, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_negative_self_tests(b:int) -> int =
  let g1 = check_elf64_zero_libc(b, 2048, 0) == (0 - 10) ? 1 : 0 in
  let b1 = zero_range(b, 2048, 128) in
  let g2 = check_elf64_zero_libc(b1, 2048, 64) == (0 - 11) ? 1 : 0 in
  let z1 = buf_set_byte(b1, 2048, 127) + buf_set_byte(b1, 2048+1, 69) + buf_set_byte(b1, 2048+2, 76) +
           buf_set_byte(b1, 2048+3, 70) + buf_set_byte(b1, 2048+4, 1) + buf_set_byte(b1, 2048+5, 1) in
  let g3 = z1 != 999999999 ? (check_elf64_zero_libc(b1, 2048, 64) == (0 - 12) ? 1 : 0) : 0 in
  let z2 = buf_set_byte(b1, 2048+4, 2) + buf_set_byte(b1, 2048+18, 3) + buf_set_byte(b1, 2048+19, 0) in
  let g4 = z2 != 999999999 ? (check_elf64_zero_libc(b1, 2048, 64) == (0 - 13) ? 1 : 0) : 0 in
  let z3 = buf_set_byte(b1, 2048+18, 62) + buf_set_byte(b1, 2048+32, 64) + buf_set_byte(b1, 2048+54, 56) +
           buf_set_byte(b1, 2048+56, 1) + buf_set_byte(b1, 2048+64, 3) in
  let g5 = z3 != 999999999 ? (check_elf64_zero_libc(b1, 2048, 120) == (0 - 15) ? 1 : 0) : 0 in
  let z4 = buf_set_byte(b1, 2048+64, 2) in
  let g6 = z4 != 999999999 ? (check_elf64_zero_libc(b1, 2048, 120) == (0 - 16) ? 1 : 0) : 0 in
  // Missing file check: "/nonexistent/http_gate_missing.elf"
  let z5 = buf_set_byte(b1, 3072, 47) + buf_set_byte(b1, 3073, 110) + buf_set_byte(b1, 3074, 111) +
           buf_set_byte(b1, 3075, 110) + buf_set_byte(b1, 3076, 101) + buf_set_byte(b1, 3077, 120) +
           buf_set_byte(b1, 3078, 105) + buf_set_byte(b1, 3079, 115) + buf_set_byte(b1, 3080, 116) +
           buf_set_byte(b1, 3081, 101) + buf_set_byte(b1, 3082, 110) + buf_set_byte(b1, 3083, 116) +
           buf_set_byte(b1, 3084, 0) in
  let g7 = z5 != 999999999 ? (verify_one(b1, 0, 0, 0) == (0 - 1) ? 1 : 0) : 0 in
  let b2 = sha256_buf_hex(b1, 2048, 0) in
  let z6 = wr64(b2, 192, 1) in
  let b3 = z6 != 999999999 ? iterate(eq_empty_sha_step, 64, b2) : b2 in
  let g8 = rd64(b3, 192) == 1 ? 1 : 0 in
  let gp = g1 + g2 + g3 + g4 + g5 + g6 + g7 + g8 in
  let z7 = wr64(b3, 56, gp) + wr64(b3, 64, 8 - gp) in
  z7 != 999999999 ? gp : gp;

fn arg_eq_self_test(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 115 && cli_argv_byte(a, 3) == 101 && cli_argv_byte(a, 4) == 108 && cli_argv_byte(a, 5) == 102 && cli_argv_byte(a, 6) == 45 && cli_argv_byte(a, 7) == 116 && cli_argv_byte(a, 8) == 101 && cli_argv_byte(a, 9) == 115 && cli_argv_byte(a, 10) == 116 && cli_argv_byte(a, 11) == 45 && cli_argv_byte(a, 12) == 110 && cli_argv_byte(a, 13) == 101 && cli_argv_byte(a, 14) == 103 && cli_argv_byte(a, 15) == 97 && cli_argv_byte(a, 16) == 116 && cli_argv_byte(a, 17) == 105 && cli_argv_byte(a, 18) == 118 && cli_argv_byte(a, 19) == 101 && cli_argv_byte(a, 20) == 0) ? 1 : 0;
fn arg_eq_check_file(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 99 && cli_argv_byte(a, 3) == 104 && cli_argv_byte(a, 4) == 101 && cli_argv_byte(a, 5) == 99 && cli_argv_byte(a, 6) == 107 && cli_argv_byte(a, 7) == 45 && cli_argv_byte(a, 8) == 102 && cli_argv_byte(a, 9) == 105 && cli_argv_byte(a, 10) == 108 && cli_argv_byte(a, 11) == 101 && cli_argv_byte(a, 12) == 0) ? 1 : 0;
fn arg_eq_root(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 114 && cli_argv_byte(a, 3) == 111 && cli_argv_byte(a, 4) == 111 && cli_argv_byte(a, 5) == 116 && cli_argv_byte(a, 6) == 0) ? 1 : 0;
fn arg_eq_json(a:int) -> int = (cli_argv_byte(a, 0) == 45 && cli_argv_byte(a, 1) == 45 && cli_argv_byte(a, 2) == 106 && cli_argv_byte(a, 3) == 115 && cli_argv_byte(a, 4) == 111 && cli_argv_byte(a, 5) == 110 && cli_argv_byte(a, 6) == 0) ? 1 : 0;
effect(mmap)
fn out_neg_pass(b:int) -> int =
  let b0 = out_ch(b, 78) in
  let b1 = out_ch(b0, 69) in
  let b2 = out_ch(b1, 71) in
  let b3 = out_ch(b2, 95) in
  let b4 = out_ch(b3, 83) in
  let b5 = out_ch(b4, 69) in
  let b6 = out_ch(b5, 76) in
  let b7 = out_ch(b6, 70) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 84) in
  let b10 = out_ch(b9, 69) in
  let b11 = out_ch(b10, 83) in
  let b12 = out_ch(b11, 84) in
  let b13 = out_ch(b12, 32) in
  let b14 = out_ch(b13, 80) in
  let b15 = out_ch(b14, 65) in
  let b16 = out_ch(b15, 83) in
  let b17 = out_ch(b16, 83) in
  let b18 = out_ch(b17, 32) in
  b18;
effect(mmap)
fn out_neg_fail(b:int) -> int =
  let b0 = out_ch(b, 78) in
  let b1 = out_ch(b0, 69) in
  let b2 = out_ch(b1, 71) in
  let b3 = out_ch(b2, 95) in
  let b4 = out_ch(b3, 83) in
  let b5 = out_ch(b4, 69) in
  let b6 = out_ch(b5, 76) in
  let b7 = out_ch(b6, 70) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 84) in
  let b10 = out_ch(b9, 69) in
  let b11 = out_ch(b10, 83) in
  let b12 = out_ch(b11, 84) in
  let b13 = out_ch(b12, 32) in
  let b14 = out_ch(b13, 70) in
  let b15 = out_ch(b14, 65) in
  let b16 = out_ch(b15, 73) in
  let b17 = out_ch(b16, 76) in
  let b18 = out_ch(b17, 32) in
  b18;
effect(mmap)
fn out_chk_prefix(b:int) -> int =
  let b0 = out_ch(b, 67) in
  let b1 = out_ch(b0, 72) in
  let b2 = out_ch(b1, 69) in
  let b3 = out_ch(b2, 67) in
  let b4 = out_ch(b3, 75) in
  let b5 = out_ch(b4, 95) in
  let b6 = out_ch(b5, 70) in
  let b7 = out_ch(b6, 73) in
  let b8 = out_ch(b7, 76) in
  let b9 = out_ch(b8, 69) in
  let b10 = out_ch(b9, 95) in
  let b11 = out_ch(b10, 82) in
  let b12 = out_ch(b11, 67) in
  let b13 = out_ch(b12, 61) in
  b13;
effect(mmap)
fn out_hdr_pass(b:int) -> int =
  let b0 = out_ch(b, 72) in
  let b1 = out_ch(b0, 84) in
  let b2 = out_ch(b1, 84) in
  let b3 = out_ch(b2, 80) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 83) in
  let b6 = out_ch(b5, 85) in
  let b7 = out_ch(b6, 73) in
  let b8 = out_ch(b7, 84) in
  let b9 = out_ch(b8, 69) in
  let b10 = out_ch(b9, 95) in
  let b11 = out_ch(b10, 71) in
  let b12 = out_ch(b11, 65) in
  let b13 = out_ch(b12, 84) in
  let b14 = out_ch(b13, 69) in
  let b15 = out_ch(b14, 32) in
  let b16 = out_ch(b15, 80) in
  let b17 = out_ch(b16, 65) in
  let b18 = out_ch(b17, 83) in
  let b19 = out_ch(b18, 83) in
  let b20 = out_ch(b19, 32) in
  let b21 = out_ch(b20, 116) in
  let b22 = out_ch(b21, 97) in
  let b23 = out_ch(b22, 114) in
  let b24 = out_ch(b23, 103) in
  let b25 = out_ch(b24, 101) in
  let b26 = out_ch(b25, 116) in
  let b27 = out_ch(b26, 115) in
  let b28 = out_ch(b27, 61) in
  b28;
effect(mmap)
fn out_hdr_fail(b:int) -> int =
  let b0 = out_ch(b, 72) in
  let b1 = out_ch(b0, 84) in
  let b2 = out_ch(b1, 84) in
  let b3 = out_ch(b2, 80) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 83) in
  let b6 = out_ch(b5, 85) in
  let b7 = out_ch(b6, 73) in
  let b8 = out_ch(b7, 84) in
  let b9 = out_ch(b8, 69) in
  let b10 = out_ch(b9, 95) in
  let b11 = out_ch(b10, 71) in
  let b12 = out_ch(b11, 65) in
  let b13 = out_ch(b12, 84) in
  let b14 = out_ch(b13, 69) in
  let b15 = out_ch(b14, 32) in
  let b16 = out_ch(b15, 70) in
  let b17 = out_ch(b16, 65) in
  let b18 = out_ch(b17, 73) in
  let b19 = out_ch(b18, 76) in
  let b20 = out_ch(b19, 32) in
  let b21 = out_ch(b20, 116) in
  let b22 = out_ch(b21, 97) in
  let b23 = out_ch(b22, 114) in
  let b24 = out_ch(b23, 103) in
  let b25 = out_ch(b24, 101) in
  let b26 = out_ch(b25, 116) in
  let b27 = out_ch(b26, 115) in
  let b28 = out_ch(b27, 61) in
  b28;
effect(mmap)
fn out_guards(b:int) -> int =
  let b0 = out_ch(b, 47) in
  let b1 = out_ch(b0, 49) in
  let b2 = out_ch(b1, 54) in
  let b3 = out_ch(b2, 32) in
  let b4 = out_ch(b3, 103) in
  let b5 = out_ch(b4, 117) in
  let b6 = out_ch(b5, 97) in
  let b7 = out_ch(b6, 114) in
  let b8 = out_ch(b7, 100) in
  let b9 = out_ch(b8, 115) in
  let b10 = out_ch(b9, 61) in
  b10;
effect(mmap)
fn out_failed(b:int) -> int =
  let b0 = out_ch(b, 47) in
  let b1 = out_ch(b0, 56) in
  let b2 = out_ch(b1, 32) in
  let b3 = out_ch(b2, 102) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 105) in
  let b6 = out_ch(b5, 108) in
  let b7 = out_ch(b6, 101) in
  let b8 = out_ch(b7, 100) in
  let b9 = out_ch(b8, 61) in
  b9;
effect(mmap)
fn out_ff(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 102) in
  let b2 = out_ch(b1, 105) in
  let b3 = out_ch(b2, 114) in
  let b4 = out_ch(b3, 115) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 95) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 105) in
  let b10 = out_ch(b9, 108) in
  let b11 = out_ch(b10, 61) in
  b11;
effect(mmap)
fn out_fe(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 102) in
  let b2 = out_ch(b1, 105) in
  let b3 = out_ch(b2, 114) in
  let b4 = out_ch(b3, 115) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 95) in
  let b7 = out_ch(b6, 101) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 114) in
  let b10 = out_ch(b9, 61) in
  b10;
effect(mmap)
fn out_json_pass(b:int) -> int =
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
  let b18 = out_ch(b17, 116) in
  let b19 = out_ch(b18, 97) in
  let b20 = out_ch(b19, 114) in
  let b21 = out_ch(b20, 103) in
  let b22 = out_ch(b21, 101) in
  let b23 = out_ch(b22, 116) in
  let b24 = out_ch(b23, 115) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 112) in
  let b27 = out_ch(b26, 97) in
  let b28 = out_ch(b27, 115) in
  let b29 = out_ch(b28, 115) in
  let b30 = out_ch(b29, 101) in
  let b31 = out_ch(b30, 100) in
  let b32 = out_ch(b31, 34) in
  let b33 = out_ch(b32, 58) in
  b33;
effect(mmap)
fn out_json_fail(b:int) -> int =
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
  let b18 = out_ch(b17, 116) in
  let b19 = out_ch(b18, 97) in
  let b20 = out_ch(b19, 114) in
  let b21 = out_ch(b20, 103) in
  let b22 = out_ch(b21, 101) in
  let b23 = out_ch(b22, 116) in
  let b24 = out_ch(b23, 115) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 112) in
  let b27 = out_ch(b26, 97) in
  let b28 = out_ch(b27, 115) in
  let b29 = out_ch(b28, 115) in
  let b30 = out_ch(b29, 101) in
  let b31 = out_ch(b30, 100) in
  let b32 = out_ch(b31, 34) in
  let b33 = out_ch(b32, 58) in
  b33;
effect(mmap)
fn out_json_g(b:int) -> int =
  let b0 = out_ch(b, 44) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 116) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 114) in
  let b5 = out_ch(b4, 103) in
  let b6 = out_ch(b5, 101) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 115) in
  let b9 = out_ch(b8, 95) in
  let b10 = out_ch(b9, 116) in
  let b11 = out_ch(b10, 111) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 108) in
  let b15 = out_ch(b14, 34) in
  let b16 = out_ch(b15, 58) in
  let b17 = out_ch(b16, 49) in
  let b18 = out_ch(b17, 54) in
  let b19 = out_ch(b18, 44) in
  let b20 = out_ch(b19, 34) in
  let b21 = out_ch(b20, 103) in
  let b22 = out_ch(b21, 117) in
  let b23 = out_ch(b22, 97) in
  let b24 = out_ch(b23, 114) in
  let b25 = out_ch(b24, 100) in
  let b26 = out_ch(b25, 115) in
  let b27 = out_ch(b26, 95) in
  let b28 = out_ch(b27, 112) in
  let b29 = out_ch(b28, 97) in
  let b30 = out_ch(b29, 115) in
  let b31 = out_ch(b30, 115) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 100) in
  let b34 = out_ch(b33, 34) in
  let b35 = out_ch(b34, 58) in
  b35;
effect(mmap)
fn out_json_f(b:int) -> int =
  let b0 = out_ch(b, 44) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 103) in
  let b3 = out_ch(b2, 117) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 114) in
  let b6 = out_ch(b5, 100) in
  let b7 = out_ch(b6, 115) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 116) in
  let b10 = out_ch(b9, 111) in
  let b11 = out_ch(b10, 116) in
  let b12 = out_ch(b11, 97) in
  let b13 = out_ch(b12, 108) in
  let b14 = out_ch(b13, 34) in
  let b15 = out_ch(b14, 58) in
  let b16 = out_ch(b15, 56) in
  let b17 = out_ch(b16, 44) in
  let b18 = out_ch(b17, 34) in
  let b19 = out_ch(b18, 102) in
  let b20 = out_ch(b19, 97) in
  let b21 = out_ch(b20, 105) in
  let b22 = out_ch(b21, 108) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 100) in
  let b25 = out_ch(b24, 34) in
  let b26 = out_ch(b25, 58) in
  b26;

effect(mmap)
fn write_default_root(b:int) -> int =
  let z = buf_set_byte(b, 3072 + 0, 47) + buf_set_byte(b, 3072 + 1, 115) + buf_set_byte(b, 3072 + 2, 114) + buf_set_byte(b, 3072 + 3, 118) + buf_set_byte(b, 3072 + 4, 47) + buf_set_byte(b, 3072 + 5, 112) + buf_set_byte(b, 3072 + 6, 114) + buf_set_byte(b, 3072 + 7, 111) + buf_set_byte(b, 3072 + 8, 106) + buf_set_byte(b, 3072 + 9, 101) + buf_set_byte(b, 3072 + 10, 99) + buf_set_byte(b, 3072 + 11, 116) + buf_set_byte(b, 3072 + 12, 115) + buf_set_byte(b, 3072 + 13, 47) + buf_set_byte(b, 3072 + 14, 103) + buf_set_byte(b, 3072 + 15, 115) + buf_set_byte(b, 3072 + 16, 45) + buf_set_byte(b, 3072 + 17, 99) + buf_set_byte(b, 3072 + 18, 111) + buf_set_byte(b, 3072 + 19, 100) + buf_set_byte(b, 3072 + 20, 101) + buf_set_byte(b, 3072 + 21, 47) + buf_set_byte(b, 3072 + 22, 105) + buf_set_byte(b, 3072 + 23, 110) + buf_set_byte(b, 3072 + 24, 116) + buf_set_byte(b, 3072 + 25, 101) + buf_set_byte(b, 3072 + 26, 103) + buf_set_byte(b, 3072 + 27, 114) + buf_set_byte(b, 3072 + 28, 97) + buf_set_byte(b, 3072 + 29, 116) + buf_set_byte(b, 3072 + 30, 105) + buf_set_byte(b, 3072 + 31, 111) + buf_set_byte(b, 3072 + 32, 110) + buf_set_byte(b, 3072 + 33, 47) + buf_set_byte(b, 3072 + 34, 104) + buf_set_byte(b, 3072 + 35, 116) + buf_set_byte(b, 3072 + 36, 116) + buf_set_byte(b, 3072 + 37, 112) + buf_set_byte(b, 3072 + 38, 45) + buf_set_byte(b, 3072 + 39, 122) + buf_set_byte(b, 3072 + 40, 101) + buf_set_byte(b, 3072 + 41, 114) + buf_set_byte(b, 3072 + 42, 111) + buf_set_byte(b, 3072 + 43, 45) + buf_set_byte(b, 3072 + 44, 108) + buf_set_byte(b, 3072 + 45, 105) + buf_set_byte(b, 3072 + 46, 98) + buf_set_byte(b, 3072 + 47, 99) + buf_set_byte(b, 3072 + 48, 47) + wr64(b, 216, 49) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_root_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let a = rd64(b, 88) in
  let c = st == 0 ? cli_argv_byte(a, i) : 0 in
  let z = st != 0 ? 0 : (c == 0 ? wr64(b, 8, 1) : (buf_set_byte(b, 3072 + i, c) + wr64(b, 216, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn write_root(b:int) -> int =
  let ridx = rd64(b, 88) in
  ridx <= 0 ? write_default_root(b) :
    (let z0 = wr64(b, 8, 0) + wr64(b, 216, 0) in
     let b1 = z0 != 999999999 ? iterate(copy_root_step, 384, b) : b in
     let p = rd64(b1, 216) in
     let z1 = (p > 0 && buf_byte(b1, 3072 + p - 1) != 47) ? (buf_set_byte(b1, 3072 + p, 47) + wr64(b1, 216, p + 1)) : 0 in
     z1 != 999999999 ? b1 : b1);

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
  rd64(b1, 8) == 2 ? (0 - 1) : rd64(b1, 200);

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_0(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 103) + buf_set_byte(b1, 3072 + p + 1, 115) + buf_set_byte(b1, 3072 + p + 2, 95) + buf_set_byte(b1, 3072 + p + 3, 103) + buf_set_byte(b1, 3072 + p + 4, 114) + buf_set_byte(b1, 3072 + p + 5, 101) + buf_set_byte(b1, 3072 + p + 6, 101) + buf_set_byte(b1, 3072 + p + 7, 110) + buf_set_byte(b1, 3072 + p + 8, 99) + buf_set_byte(b1, 3072 + p + 9, 104) + buf_set_byte(b1, 3072 + p + 10, 97) + buf_set_byte(b1, 3072 + p + 11, 116) + buf_set_byte(b1, 3072 + p + 12, 95) + buf_set_byte(b1, 3072 + p + 13, 104) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 112) + buf_set_byte(b1, 3072 + p + 17, 95) + buf_set_byte(b1, 3072 + p + 18, 99) + buf_set_byte(b1, 3072 + p + 19, 111) + buf_set_byte(b1, 3072 + p + 20, 110) + buf_set_byte(b1, 3072 + p + 21, 116) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 99) + buf_set_byte(b1, 3072 + p + 25, 116) + buf_set_byte(b1, 3072 + p + 26, 115) + buf_set_byte(b1, 3072 + p + 27, 46) + buf_set_byte(b1, 3072 + p + 28, 101) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 102) + buf_set_byte(b1, 3072 + p + 31, 0) + buf_set_byte(b1, 4096 + 0, 100) + buf_set_byte(b1, 4096 + 1, 105) + buf_set_byte(b1, 4096 + 2, 115) + buf_set_byte(b1, 4096 + 3, 112) + buf_set_byte(b1, 4096 + 4, 117) + buf_set_byte(b1, 4096 + 5, 116) + buf_set_byte(b1, 4096 + 6, 101) + buf_set_byte(b1, 4096 + 7, 45) + buf_set_byte(b1, 4096 + 8, 115) + buf_set_byte(b1, 4096 + 9, 116) + buf_set_byte(b1, 4096 + 10, 97) + buf_set_byte(b1, 4096 + 11, 116) + buf_set_byte(b1, 4096 + 12, 117) + buf_set_byte(b1, 4096 + 13, 115) + buf_set_byte(b1, 4096 + 14, 0) + buf_set_byte(b1, 4111 + 0, 111) + buf_set_byte(b1, 4111 + 1, 112) + buf_set_byte(b1, 4111 + 2, 101) + buf_set_byte(b1, 4111 + 3, 110) + buf_set_byte(b1, 4111 + 4, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4111) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 0)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_1(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 103) + buf_set_byte(b1, 3072 + p + 1, 99) + buf_set_byte(b1, 3072 + p + 2, 45) + buf_set_byte(b1, 3072 + p + 3, 98) + buf_set_byte(b1, 3072 + p + 4, 97) + buf_set_byte(b1, 3072 + p + 5, 116) + buf_set_byte(b1, 3072 + p + 6, 99) + buf_set_byte(b1, 3072 + p + 7, 104) + buf_set_byte(b1, 3072 + p + 8, 50) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 103) + buf_set_byte(b1, 3072 + p + 11, 115) + buf_set_byte(b1, 3072 + p + 12, 95) + buf_set_byte(b1, 3072 + p + 13, 103) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 95) + buf_set_byte(b1, 3072 + p + 16, 98) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 116) + buf_set_byte(b1, 3072 + p + 19, 99) + buf_set_byte(b1, 3072 + p + 20, 104) + buf_set_byte(b1, 3072 + p + 21, 50) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 118) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 108) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 100) + buf_set_byte(b1, 3072 + p + 28, 97) + buf_set_byte(b1, 3072 + p + 29, 116) + buf_set_byte(b1, 3072 + p + 30, 111) + buf_set_byte(b1, 3072 + p + 31, 114) + buf_set_byte(b1, 3072 + p + 32, 115) + buf_set_byte(b1, 3072 + p + 33, 46) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 108) + buf_set_byte(b1, 3072 + p + 36, 102) + buf_set_byte(b1, 3072 + p + 37, 0) + buf_set_byte(b1, 4096 + 0, 105) + buf_set_byte(b1, 4096 + 1, 115) + buf_set_byte(b1, 4096 + 2, 115) + buf_set_byte(b1, 4096 + 3, 117) + buf_set_byte(b1, 4096 + 4, 97) + buf_set_byte(b1, 4096 + 5, 110) + buf_set_byte(b1, 4096 + 6, 99) + buf_set_byte(b1, 4096 + 7, 101) + buf_set_byte(b1, 4096 + 8, 45) + buf_set_byte(b1, 4096 + 9, 109) + buf_set_byte(b1, 4096 + 10, 111) + buf_set_byte(b1, 4096 + 11, 100) + buf_set_byte(b1, 4096 + 12, 101) + buf_set_byte(b1, 4096 + 13, 0) + buf_set_byte(b1, 4110 + 0, 71) + buf_set_byte(b1, 4110 + 1, 67) + buf_set_byte(b1, 4110 + 2, 78) + buf_set_byte(b1, 4110 + 3, 0) + buf_set_byte(b1, 4114 + 0, 102) + buf_set_byte(b1, 4114 + 1, 105) + buf_set_byte(b1, 4114 + 2, 120) + buf_set_byte(b1, 4114 + 3, 101) + buf_set_byte(b1, 4114 + 4, 100) + buf_set_byte(b1, 4114 + 5, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4110) + wr64(b1, 3672, b1 + 4114) + wr64(b1, 3680, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 1)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_2(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 103) + buf_set_byte(b1, 3072 + p + 1, 99) + buf_set_byte(b1, 3072 + p + 2, 45) + buf_set_byte(b1, 3072 + p + 3, 98) + buf_set_byte(b1, 3072 + p + 4, 97) + buf_set_byte(b1, 3072 + p + 5, 116) + buf_set_byte(b1, 3072 + p + 6, 99) + buf_set_byte(b1, 3072 + p + 7, 104) + buf_set_byte(b1, 3072 + p + 8, 51) + buf_set_byte(b1, 3072 + p + 9, 47) + buf_set_byte(b1, 3072 + p + 10, 103) + buf_set_byte(b1, 3072 + p + 11, 115) + buf_set_byte(b1, 3072 + p + 12, 95) + buf_set_byte(b1, 3072 + p + 13, 103) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 95) + buf_set_byte(b1, 3072 + p + 16, 98) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 116) + buf_set_byte(b1, 3072 + p + 19, 99) + buf_set_byte(b1, 3072 + p + 20, 104) + buf_set_byte(b1, 3072 + p + 21, 51) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 118) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 108) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 100) + buf_set_byte(b1, 3072 + p + 28, 97) + buf_set_byte(b1, 3072 + p + 29, 116) + buf_set_byte(b1, 3072 + p + 30, 111) + buf_set_byte(b1, 3072 + p + 31, 114) + buf_set_byte(b1, 3072 + p + 32, 115) + buf_set_byte(b1, 3072 + p + 33, 46) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 108) + buf_set_byte(b1, 3072 + p + 36, 102) + buf_set_byte(b1, 3072 + p + 37, 0) + buf_set_byte(b1, 4096 + 0, 112) + buf_set_byte(b1, 4096 + 1, 114) + buf_set_byte(b1, 4096 + 2, 105) + buf_set_byte(b1, 4096 + 3, 118) + buf_set_byte(b1, 4096 + 4, 97) + buf_set_byte(b1, 4096 + 5, 99) + buf_set_byte(b1, 4096 + 6, 121) + buf_set_byte(b1, 4096 + 7, 45) + buf_set_byte(b1, 4096 + 8, 100) + buf_set_byte(b1, 4096 + 9, 101) + buf_set_byte(b1, 4096 + 10, 102) + buf_set_byte(b1, 4096 + 11, 97) + buf_set_byte(b1, 4096 + 12, 117) + buf_set_byte(b1, 4096 + 13, 108) + buf_set_byte(b1, 4096 + 14, 116) + buf_set_byte(b1, 4096 + 15, 0) + buf_set_byte(b1, 4112 + 0, 101) + buf_set_byte(b1, 4112 + 1, 118) + buf_set_byte(b1, 4112 + 2, 101) + buf_set_byte(b1, 4112 + 3, 114) + buf_set_byte(b1, 4112 + 4, 121) + buf_set_byte(b1, 4112 + 5, 98) + buf_set_byte(b1, 4112 + 6, 111) + buf_set_byte(b1, 4112 + 7, 100) + buf_set_byte(b1, 4112 + 8, 121) + buf_set_byte(b1, 4112 + 9, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4112) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 2)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_3(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 52) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 103) + buf_set_byte(b1, 3072 + p + 8, 115) + buf_set_byte(b1, 3072 + p + 9, 95) + buf_set_byte(b1, 3072 + p + 10, 103) + buf_set_byte(b1, 3072 + p + 11, 99) + buf_set_byte(b1, 3072 + p + 12, 95) + buf_set_byte(b1, 3072 + p + 13, 98) + buf_set_byte(b1, 3072 + p + 14, 97) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 99) + buf_set_byte(b1, 3072 + p + 17, 104) + buf_set_byte(b1, 3072 + p + 18, 52) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 118) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 108) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 100) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 116) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 115) + buf_set_byte(b1, 3072 + p + 30, 46) + buf_set_byte(b1, 3072 + p + 31, 101) + buf_set_byte(b1, 3072 + p + 32, 108) + buf_set_byte(b1, 3072 + p + 33, 102) + buf_set_byte(b1, 3072 + p + 34, 0) + buf_set_byte(b1, 4096 + 0, 98) + buf_set_byte(b1, 4096 + 1, 101) + buf_set_byte(b1, 4096 + 2, 110) + buf_set_byte(b1, 4096 + 3, 99) + buf_set_byte(b1, 4096 + 4, 104) + buf_set_byte(b1, 4096 + 5, 45) + buf_set_byte(b1, 4096 + 6, 114) + buf_set_byte(b1, 4096 + 7, 101) + buf_set_byte(b1, 4096 + 8, 97) + buf_set_byte(b1, 4096 + 9, 100) + buf_set_byte(b1, 4096 + 10, 121) + buf_set_byte(b1, 4096 + 11, 0) + buf_set_byte(b1, 4108 + 0, 49) + buf_set_byte(b1, 4108 + 1, 0) + buf_set_byte(b1, 4110 + 0, 49) + buf_set_byte(b1, 4110 + 1, 0) + buf_set_byte(b1, 4112 + 0, 49) + buf_set_byte(b1, 4112 + 1, 0) + buf_set_byte(b1, 4114 + 0, 49) + buf_set_byte(b1, 4114 + 1, 0) + buf_set_byte(b1, 4116 + 0, 49) + buf_set_byte(b1, 4116 + 1, 0) + buf_set_byte(b1, 4118 + 0, 49) + buf_set_byte(b1, 4118 + 1, 0) + buf_set_byte(b1, 4120 + 0, 49) + buf_set_byte(b1, 4120 + 1, 0) + buf_set_byte(b1, 4122 + 0, 49) + buf_set_byte(b1, 4122 + 1, 0) + buf_set_byte(b1, 4124 + 0, 49) + buf_set_byte(b1, 4124 + 1, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4108) + wr64(b1, 3672, b1 + 4110) + wr64(b1, 3680, b1 + 4112) + wr64(b1, 3688, b1 + 4114) + wr64(b1, 3696, b1 + 4116) + wr64(b1, 3704, b1 + 4118) + wr64(b1, 3712, b1 + 4120) + wr64(b1, 3720, b1 + 4122) + wr64(b1, 3728, b1 + 4124) + wr64(b1, 3736, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 3)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_4(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 53) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 103) + buf_set_byte(b1, 3072 + p + 8, 115) + buf_set_byte(b1, 3072 + p + 9, 95) + buf_set_byte(b1, 3072 + p + 10, 103) + buf_set_byte(b1, 3072 + p + 11, 99) + buf_set_byte(b1, 3072 + p + 12, 95) + buf_set_byte(b1, 3072 + p + 13, 98) + buf_set_byte(b1, 3072 + p + 14, 97) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 99) + buf_set_byte(b1, 3072 + p + 17, 104) + buf_set_byte(b1, 3072 + p + 18, 53) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 118) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 108) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 100) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 116) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 115) + buf_set_byte(b1, 3072 + p + 30, 46) + buf_set_byte(b1, 3072 + p + 31, 101) + buf_set_byte(b1, 3072 + p + 32, 108) + buf_set_byte(b1, 3072 + p + 33, 102) + buf_set_byte(b1, 3072 + p + 34, 0) + buf_set_byte(b1, 4096 + 0, 116) + buf_set_byte(b1, 4096 + 1, 122) + buf_set_byte(b1, 4096 + 2, 45) + buf_set_byte(b1, 4096 + 3, 99) + buf_set_byte(b1, 4096 + 4, 104) + buf_set_byte(b1, 4096 + 5, 101) + buf_set_byte(b1, 4096 + 6, 99) + buf_set_byte(b1, 4096 + 7, 107) + buf_set_byte(b1, 4096 + 8, 0) + buf_set_byte(b1, 4105 + 0, 85) + buf_set_byte(b1, 4105 + 1, 84) + buf_set_byte(b1, 4105 + 2, 67) + buf_set_byte(b1, 4105 + 3, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4105) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 4)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_5(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 54) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 103) + buf_set_byte(b1, 3072 + p + 8, 115) + buf_set_byte(b1, 3072 + p + 9, 95) + buf_set_byte(b1, 3072 + p + 10, 103) + buf_set_byte(b1, 3072 + p + 11, 99) + buf_set_byte(b1, 3072 + p + 12, 95) + buf_set_byte(b1, 3072 + p + 13, 98) + buf_set_byte(b1, 3072 + p + 14, 97) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 99) + buf_set_byte(b1, 3072 + p + 17, 104) + buf_set_byte(b1, 3072 + p + 18, 54) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 118) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 108) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 100) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 116) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 115) + buf_set_byte(b1, 3072 + p + 30, 46) + buf_set_byte(b1, 3072 + p + 31, 101) + buf_set_byte(b1, 3072 + p + 32, 108) + buf_set_byte(b1, 3072 + p + 33, 102) + buf_set_byte(b1, 3072 + p + 34, 0) + buf_set_byte(b1, 4096 + 0, 110) + buf_set_byte(b1, 4096 + 1, 111) + buf_set_byte(b1, 4096 + 2, 116) + buf_set_byte(b1, 4096 + 3, 105) + buf_set_byte(b1, 4096 + 4, 102) + buf_set_byte(b1, 4096 + 5, 121) + buf_set_byte(b1, 4096 + 6, 45) + buf_set_byte(b1, 4096 + 7, 109) + buf_set_byte(b1, 4096 + 8, 111) + buf_set_byte(b1, 4096 + 9, 100) + buf_set_byte(b1, 4096 + 10, 101) + buf_set_byte(b1, 4096 + 11, 0) + buf_set_byte(b1, 4108 + 0, 48) + buf_set_byte(b1, 4108 + 1, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4108) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 5)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_6(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 55) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 103) + buf_set_byte(b1, 3072 + p + 8, 115) + buf_set_byte(b1, 3072 + p + 9, 95) + buf_set_byte(b1, 3072 + p + 10, 103) + buf_set_byte(b1, 3072 + p + 11, 99) + buf_set_byte(b1, 3072 + p + 12, 95) + buf_set_byte(b1, 3072 + p + 13, 98) + buf_set_byte(b1, 3072 + p + 14, 97) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 99) + buf_set_byte(b1, 3072 + p + 17, 104) + buf_set_byte(b1, 3072 + p + 18, 55) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 118) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 108) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 100) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 116) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 115) + buf_set_byte(b1, 3072 + p + 30, 46) + buf_set_byte(b1, 3072 + p + 31, 101) + buf_set_byte(b1, 3072 + p + 32, 108) + buf_set_byte(b1, 3072 + p + 33, 102) + buf_set_byte(b1, 3072 + p + 34, 0) + buf_set_byte(b1, 4096 + 0, 111) + buf_set_byte(b1, 4096 + 1, 103) + buf_set_byte(b1, 4096 + 2, 45) + buf_set_byte(b1, 4096 + 3, 107) + buf_set_byte(b1, 4096 + 4, 101) + buf_set_byte(b1, 4096 + 5, 121) + buf_set_byte(b1, 4096 + 6, 45) + buf_set_byte(b1, 4096 + 7, 105) + buf_set_byte(b1, 4096 + 8, 100) + buf_set_byte(b1, 4096 + 9, 0) + buf_set_byte(b1, 4106 + 0, 97) + buf_set_byte(b1, 4106 + 1, 98) + buf_set_byte(b1, 4106 + 2, 99) + buf_set_byte(b1, 4106 + 3, 49) + buf_set_byte(b1, 4106 + 4, 50) + buf_set_byte(b1, 4106 + 5, 51) + buf_set_byte(b1, 4106 + 6, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4106) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 6)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_7(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 56) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 103) + buf_set_byte(b1, 3072 + p + 8, 115) + buf_set_byte(b1, 3072 + p + 9, 95) + buf_set_byte(b1, 3072 + p + 10, 103) + buf_set_byte(b1, 3072 + p + 11, 99) + buf_set_byte(b1, 3072 + p + 12, 95) + buf_set_byte(b1, 3072 + p + 13, 98) + buf_set_byte(b1, 3072 + p + 14, 97) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 99) + buf_set_byte(b1, 3072 + p + 17, 104) + buf_set_byte(b1, 3072 + p + 18, 56) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 118) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 108) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 100) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 116) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 115) + buf_set_byte(b1, 3072 + p + 30, 46) + buf_set_byte(b1, 3072 + p + 31, 101) + buf_set_byte(b1, 3072 + p + 32, 108) + buf_set_byte(b1, 3072 + p + 33, 102) + buf_set_byte(b1, 3072 + p + 34, 0) + buf_set_byte(b1, 4096 + 0, 99) + buf_set_byte(b1, 4096 + 1, 111) + buf_set_byte(b1, 4096 + 2, 110) + buf_set_byte(b1, 4096 + 3, 102) + buf_set_byte(b1, 4096 + 4, 45) + buf_set_byte(b1, 4096 + 5, 116) + buf_set_byte(b1, 4096 + 6, 116) + buf_set_byte(b1, 4096 + 7, 108) + buf_set_byte(b1, 4096 + 8, 0) + buf_set_byte(b1, 4105 + 0, 49) + buf_set_byte(b1, 4105 + 1, 0) + buf_set_byte(b1, 4107 + 0, 49) + buf_set_byte(b1, 4107 + 1, 0) + buf_set_byte(b1, 4109 + 0, 49) + buf_set_byte(b1, 4109 + 1, 0) + buf_set_byte(b1, 4111 + 0, 49) + buf_set_byte(b1, 4111 + 1, 48) + buf_set_byte(b1, 4111 + 2, 48) + buf_set_byte(b1, 4111 + 3, 48) + buf_set_byte(b1, 4111 + 4, 0) + buf_set_byte(b1, 4116 + 0, 51) + buf_set_byte(b1, 4116 + 1, 54) + buf_set_byte(b1, 4116 + 2, 48) + buf_set_byte(b1, 4116 + 3, 48) + buf_set_byte(b1, 4116 + 4, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4105) + wr64(b1, 3672, b1 + 4107) + wr64(b1, 3680, b1 + 4109) + wr64(b1, 3688, b1 + 4111) + wr64(b1, 3696, b1 + 4116) + wr64(b1, 3704, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 7)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_8(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 57) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 103) + buf_set_byte(b1, 3072 + p + 8, 115) + buf_set_byte(b1, 3072 + p + 9, 95) + buf_set_byte(b1, 3072 + p + 10, 103) + buf_set_byte(b1, 3072 + p + 11, 99) + buf_set_byte(b1, 3072 + p + 12, 95) + buf_set_byte(b1, 3072 + p + 13, 98) + buf_set_byte(b1, 3072 + p + 14, 97) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 99) + buf_set_byte(b1, 3072 + p + 17, 104) + buf_set_byte(b1, 3072 + p + 18, 57) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 118) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 108) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 100) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 116) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 115) + buf_set_byte(b1, 3072 + p + 30, 46) + buf_set_byte(b1, 3072 + p + 31, 101) + buf_set_byte(b1, 3072 + p + 32, 108) + buf_set_byte(b1, 3072 + p + 33, 102) + buf_set_byte(b1, 3072 + p + 34, 0) + buf_set_byte(b1, 4096 + 0, 98) + buf_set_byte(b1, 4096 + 1, 111) + buf_set_byte(b1, 4096 + 2, 116) + buf_set_byte(b1, 4096 + 3, 45) + buf_set_byte(b1, 4096 + 4, 115) + buf_set_byte(b1, 4096 + 5, 99) + buf_set_byte(b1, 4096 + 6, 111) + buf_set_byte(b1, 4096 + 7, 112) + buf_set_byte(b1, 4096 + 8, 101) + buf_set_byte(b1, 4096 + 9, 45) + buf_set_byte(b1, 4096 + 10, 98) + buf_set_byte(b1, 4096 + 11, 105) + buf_set_byte(b1, 4096 + 12, 116) + buf_set_byte(b1, 4096 + 13, 0) + buf_set_byte(b1, 4110 + 0, 114) + buf_set_byte(b1, 4110 + 1, 101) + buf_set_byte(b1, 4110 + 2, 97) + buf_set_byte(b1, 4110 + 3, 100) + buf_set_byte(b1, 4110 + 4, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4110) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 8)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_9(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 48) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 100) + buf_set_byte(b1, 4096 + 1, 105) + buf_set_byte(b1, 4096 + 2, 115) + buf_set_byte(b1, 4096 + 3, 112) + buf_set_byte(b1, 4096 + 4, 117) + buf_set_byte(b1, 4096 + 5, 116) + buf_set_byte(b1, 4096 + 6, 101) + buf_set_byte(b1, 4096 + 7, 45) + buf_set_byte(b1, 4096 + 8, 115) + buf_set_byte(b1, 4096 + 9, 116) + buf_set_byte(b1, 4096 + 10, 97) + buf_set_byte(b1, 4096 + 11, 116) + buf_set_byte(b1, 4096 + 12, 117) + buf_set_byte(b1, 4096 + 13, 115) + buf_set_byte(b1, 4096 + 14, 0) + buf_set_byte(b1, 4111 + 0, 111) + buf_set_byte(b1, 4111 + 1, 112) + buf_set_byte(b1, 4111 + 2, 101) + buf_set_byte(b1, 4111 + 3, 110) + buf_set_byte(b1, 4111 + 4, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4111) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 9)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_10(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 49) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 49) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 110) + buf_set_byte(b1, 4096 + 1, 101) + buf_set_byte(b1, 4096 + 2, 116) + buf_set_byte(b1, 4096 + 3, 103) + buf_set_byte(b1, 4096 + 4, 117) + buf_set_byte(b1, 4096 + 5, 97) + buf_set_byte(b1, 4096 + 6, 114) + buf_set_byte(b1, 4096 + 7, 100) + buf_set_byte(b1, 4096 + 8, 0) + buf_set_byte(b1, 4105 + 0, 104) + buf_set_byte(b1, 4105 + 1, 116) + buf_set_byte(b1, 4105 + 2, 116) + buf_set_byte(b1, 4105 + 3, 112) + buf_set_byte(b1, 4105 + 4, 115) + buf_set_byte(b1, 4105 + 5, 58) + buf_set_byte(b1, 4105 + 6, 47) + buf_set_byte(b1, 4105 + 7, 47) + buf_set_byte(b1, 4105 + 8, 101) + buf_set_byte(b1, 4105 + 9, 120) + buf_set_byte(b1, 4105 + 10, 97) + buf_set_byte(b1, 4105 + 11, 109) + buf_set_byte(b1, 4105 + 12, 112) + buf_set_byte(b1, 4105 + 13, 108) + buf_set_byte(b1, 4105 + 14, 101) + buf_set_byte(b1, 4105 + 15, 46) + buf_set_byte(b1, 4105 + 16, 99) + buf_set_byte(b1, 4105 + 17, 111) + buf_set_byte(b1, 4105 + 18, 109) + buf_set_byte(b1, 4105 + 19, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4105) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 10)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_11(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 50) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 50) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 101) + buf_set_byte(b1, 4096 + 1, 112) + buf_set_byte(b1, 4096 + 2, 45) + buf_set_byte(b1, 4096 + 3, 109) + buf_set_byte(b1, 4096 + 4, 97) + buf_set_byte(b1, 4096 + 5, 114) + buf_set_byte(b1, 4096 + 6, 107) + buf_set_byte(b1, 4096 + 7, 117) + buf_set_byte(b1, 4096 + 8, 112) + buf_set_byte(b1, 4096 + 9, 0) + buf_set_byte(b1, 4106 + 0, 49) + buf_set_byte(b1, 4106 + 1, 48) + buf_set_byte(b1, 4106 + 2, 48) + buf_set_byte(b1, 4106 + 3, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4106) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 11)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_12(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 51) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 51) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 102) + buf_set_byte(b1, 4096 + 1, 112) + buf_set_byte(b1, 4096 + 2, 45) + buf_set_byte(b1, 4096 + 3, 99) + buf_set_byte(b1, 4096 + 4, 108) + buf_set_byte(b1, 4096 + 5, 97) + buf_set_byte(b1, 4096 + 6, 115) + buf_set_byte(b1, 4096 + 7, 115) + buf_set_byte(b1, 4096 + 8, 0) + buf_set_byte(b1, 4105 + 0, 49) + buf_set_byte(b1, 4105 + 1, 48) + buf_set_byte(b1, 4105 + 2, 48) + buf_set_byte(b1, 4105 + 3, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4105) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 12)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_13(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 52) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 52) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 100) + buf_set_byte(b1, 4096 + 1, 105) + buf_set_byte(b1, 4096 + 2, 97) + buf_set_byte(b1, 4096 + 3, 103) + buf_set_byte(b1, 4096 + 4, 45) + buf_set_byte(b1, 4096 + 5, 115) + buf_set_byte(b1, 4096 + 6, 97) + buf_set_byte(b1, 4096 + 7, 110) + buf_set_byte(b1, 4096 + 8, 105) + buf_set_byte(b1, 4096 + 9, 116) + buf_set_byte(b1, 4096 + 10, 105) + buf_set_byte(b1, 4096 + 11, 122) + buf_set_byte(b1, 4096 + 12, 101) + buf_set_byte(b1, 4096 + 13, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 13)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_14(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 53) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 53) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 103) + buf_set_byte(b1, 4096 + 1, 101) + buf_set_byte(b1, 4096 + 2, 111) + buf_set_byte(b1, 4096 + 3, 45) + buf_set_byte(b1, 4096 + 4, 112) + buf_set_byte(b1, 4096 + 5, 97) + buf_set_byte(b1, 4096 + 6, 114) + buf_set_byte(b1, 4096 + 7, 115) + buf_set_byte(b1, 4096 + 8, 101) + buf_set_byte(b1, 4096 + 9, 45) + buf_set_byte(b1, 4096 + 10, 105) + buf_set_byte(b1, 4096 + 11, 112) + buf_set_byte(b1, 4096 + 12, 0) + buf_set_byte(b1, 4109 + 0, 49) + buf_set_byte(b1, 4109 + 1, 46) + buf_set_byte(b1, 4109 + 2, 50) + buf_set_byte(b1, 4109 + 3, 46) + buf_set_byte(b1, 4109 + 4, 51) + buf_set_byte(b1, 4109 + 5, 46) + buf_set_byte(b1, 4109 + 6, 52) + buf_set_byte(b1, 4109 + 7, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, b1 + 4109) + wr64(b1, 3672, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 14)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_15(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 54) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 103) + buf_set_byte(b1, 3072 + p + 9, 115) + buf_set_byte(b1, 3072 + p + 10, 95) + buf_set_byte(b1, 3072 + p + 11, 103) + buf_set_byte(b1, 3072 + p + 12, 99) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 104) + buf_set_byte(b1, 3072 + p + 19, 49) + buf_set_byte(b1, 3072 + p + 20, 54) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 118) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) + buf_set_byte(b1, 4096 + 0, 104) + buf_set_byte(b1, 4096 + 1, 116) + buf_set_byte(b1, 4096 + 2, 116) + buf_set_byte(b1, 4096 + 3, 112) + buf_set_byte(b1, 4096 + 4, 45) + buf_set_byte(b1, 4096 + 5, 115) + buf_set_byte(b1, 4096 + 6, 101) + buf_set_byte(b1, 4096 + 7, 114) + buf_set_byte(b1, 4096 + 8, 118) + buf_set_byte(b1, 4096 + 9, 105) + buf_set_byte(b1, 4096 + 10, 99) + buf_set_byte(b1, 4096 + 11, 101) + buf_set_byte(b1, 4096 + 12, 45) + buf_set_byte(b1, 4096 + 13, 104) + buf_set_byte(b1, 4096 + 14, 101) + buf_set_byte(b1, 4096 + 15, 97) + buf_set_byte(b1, 4096 + 16, 108) + buf_set_byte(b1, 4096 + 17, 116) + buf_set_byte(b1, 4096 + 18, 104) + buf_set_byte(b1, 4096 + 19, 0) + wr64(b1, 3648, b1 + 3072) + wr64(b1, 3656, b1 + 4096) + wr64(b1, 3664, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 15)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, write)
fn flush_out(b:int) -> int =
  let n = rd64(b, 208) in
  iterate(write_out_step, n, b);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn run_suite(b:int, json_mode:int) -> int =
  let t0 = run_target_0(b) in
  let t1 = run_target_1(t0) in
  let t2 = run_target_2(t1) in
  let t3 = run_target_3(t2) in
  let t4 = run_target_4(t3) in
  let t5 = run_target_5(t4) in
  let t6 = run_target_6(t5) in
  let t7 = run_target_7(t6) in
  let t8 = run_target_8(t7) in
  let t9 = run_target_9(t8) in
  let t10 = run_target_10(t9) in
  let t11 = run_target_11(t10) in
  let t12 = run_target_12(t11) in
  let t13 = run_target_13(t12) in
  let t14 = run_target_14(t13) in
  let t15 = run_target_15(t14) in
  let gp = run_negative_self_tests(t15) in
  let tp = rd64(t15, 24) in
  let tf = rd64(t15, 32) in
  let gf = 8 - gp in
  let tot_fail = tf + gf in
  let fe = rd64(t15, 40) in
  let ff = rd64(t15, 48) in
  let z0 = wr64(t15, 208, 0) in
  let ob = z0 != 999999999 ? t15 : t15 in
  let ob1 = json_mode == 1 ?
    (let s0 = tot_fail == 0 ? out_json_pass(ob) : out_json_fail(ob) in
     let s1 = out_i64(s0, tp) in
     let s2 = out_json_g(s1) in
     let s3 = out_i64(s2, gp) in
     let s4 = out_json_f(s3) in
     let s5 = out_i64(s4, tot_fail) in
     let s6 = out_ch(s5, 125) in
     out_ch(s6, 10)) :
    (let s0 = tot_fail == 0 ? out_hdr_pass(ob) : out_hdr_fail(ob) in
     let s1 = out_i64(s0, tp) in
     let s2 = out_guards(s1) in
     let s3 = out_i64(s2, gp) in
     let s4 = out_failed(s3) in
     let s5 = out_i64(s4, tot_fail) in
     let s6 = tot_fail == 0 ? s5 : out_i64(out_fe(out_i64(out_ff(s5), ff)), fe) in
     out_ch(s6, 10)) in
  let f0 = flush_out(ob1) in
  f0 != 0 ? (tot_fail == 0 ? 0 : 1) : (tot_fail == 0 ? 0 : 1);

effect(mmap)
fn scan_flag_step(b:int, i:int) -> int =
  let a = i + 1 in
  let argc = cli_argc() in
  let z = a >= argc ? 0 :
    (arg_eq_json(a) == 1 ? wr64(b, 80, 1) :
     ((arg_eq_root(a) == 1 && (a + 1) < argc) ? wr64(b, 88, a + 1) : 0)) in
  z != 999999999 ? b : b;


effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn mode_self_test(b:int) -> int =
  let gp = run_negative_self_tests(b) in
  let z0 = wr64(b, 208, 0) in
  let ob = z0 != 999999999 ? b : b in
  let s0 = gp == 8 ? out_neg_pass(ob) : out_neg_fail(ob) in
  let s1 = out_i64(s0, gp) in
  let s2 = out_ch(s1, 10) in
  let f0 = flush_out(s2) in
  f0 != 0 ? (gp == 8 ? 0 : 1) : (gp == 8 ? 0 : 1);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn mode_check_file(b:int, argc:int) -> int =
  let b1 = copy_argv_cstr(b, 2, 3072) in
  let exp_sz = parse_u64_argv(b1, 3) in
  let sha_idx = argc >= 5 ? 4 : 0 in
  let rc = exp_sz < 0 ? (0 - 6) : verify_one(b1, exp_sz, sha_idx, 0) in
  let z0 = wr64(b1, 208, 0) in
  let ob = z0 != 999999999 ? b1 : b1 in
  let s0 = out_chk_prefix(ob) in
  let s1 = out_i64(s0, rc) in
  let s2 = out_ch(s1, 10) in
  let f0 = flush_out(s2) in
  f0 != 0 ? (rc == 0 ? 0 : 1) : (rc == 0 ? 0 : 1);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn mode_suite(b:int) -> int =
  let z0 = wr64(b, 80, 0) + wr64(b, 88, 0) + wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 40, 0) + wr64(b, 48, 0) in
  let b1 = z0 != 999999999 ? iterate(scan_flag_step, 16, b) : b in
  run_suite(b1, rd64(b1, 80));

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  let is_st = argc >= 2 ? arg_eq_self_test(1) : 0 in
  let is_cf = argc >= 4 ? arg_eq_check_file(1) : 0 in
  is_st == 1 ? mode_self_test(b) : (is_cf == 1 ? mode_check_file(b, argc) : mode_suite(b));
