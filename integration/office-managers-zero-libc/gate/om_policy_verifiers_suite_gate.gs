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
  let b10 = out_ch(b9, 86) in
  let b11 = out_ch(b10, 69) in
  let b12 = out_ch(b11, 82) in
  let b13 = out_ch(b12, 73) in
  let b14 = out_ch(b13, 70) in
  let b15 = out_ch(b14, 73) in
  let b16 = out_ch(b15, 69) in
  let b17 = out_ch(b16, 82) in
  let b18 = out_ch(b17, 83) in
  let b19 = out_ch(b18, 95) in
  let b20 = out_ch(b19, 83) in
  let b21 = out_ch(b20, 85) in
  let b22 = out_ch(b21, 73) in
  let b23 = out_ch(b22, 84) in
  let b24 = out_ch(b23, 69) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 71) in
  let b27 = out_ch(b26, 65) in
  let b28 = out_ch(b27, 84) in
  let b29 = out_ch(b28, 69) in
  let b30 = out_ch(b29, 32) in
  let b31 = out_ch(b30, 80) in
  let b32 = out_ch(b31, 65) in
  let b33 = out_ch(b32, 83) in
  let b34 = out_ch(b33, 83) in
  let b35 = out_ch(b34, 32) in
  let b36 = out_ch(b35, 116) in
  let b37 = out_ch(b36, 97) in
  let b38 = out_ch(b37, 114) in
  let b39 = out_ch(b38, 103) in
  let b40 = out_ch(b39, 101) in
  let b41 = out_ch(b40, 116) in
  let b42 = out_ch(b41, 115) in
  let b43 = out_ch(b42, 61) in
  b43;

effect(mmap)
fn out_hdr_fail(b:int) -> int =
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
  let b10 = out_ch(b9, 86) in
  let b11 = out_ch(b10, 69) in
  let b12 = out_ch(b11, 82) in
  let b13 = out_ch(b12, 73) in
  let b14 = out_ch(b13, 70) in
  let b15 = out_ch(b14, 73) in
  let b16 = out_ch(b15, 69) in
  let b17 = out_ch(b16, 82) in
  let b18 = out_ch(b17, 83) in
  let b19 = out_ch(b18, 95) in
  let b20 = out_ch(b19, 83) in
  let b21 = out_ch(b20, 85) in
  let b22 = out_ch(b21, 73) in
  let b23 = out_ch(b22, 84) in
  let b24 = out_ch(b23, 69) in
  let b25 = out_ch(b24, 95) in
  let b26 = out_ch(b25, 71) in
  let b27 = out_ch(b26, 65) in
  let b28 = out_ch(b27, 84) in
  let b29 = out_ch(b28, 69) in
  let b30 = out_ch(b29, 32) in
  let b31 = out_ch(b30, 70) in
  let b32 = out_ch(b31, 65) in
  let b33 = out_ch(b32, 73) in
  let b34 = out_ch(b33, 76) in
  let b35 = out_ch(b34, 32) in
  let b36 = out_ch(b35, 116) in
  let b37 = out_ch(b36, 97) in
  let b38 = out_ch(b37, 114) in
  let b39 = out_ch(b38, 103) in
  let b40 = out_ch(b39, 101) in
  let b41 = out_ch(b40, 116) in
  let b42 = out_ch(b41, 115) in
  let b43 = out_ch(b42, 61) in
  b43;

effect(mmap)
fn out_guards(b:int) -> int =
  let b0 = out_ch(b, 47) in
  let b1 = out_ch(b0, 53) in
  let b2 = out_ch(b1, 55) in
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
fn out_json_pass(b:int) -> int =
  let b0 = out_ch(b, 123) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 103) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 101) in
  let b6 = out_ch(b5, 34) in
  let b7 = out_ch(b6, 58) in
  let b8 = out_ch(b7, 34) in
  let b9 = out_ch(b8, 111) in
  let b10 = out_ch(b9, 109) in
  let b11 = out_ch(b10, 95) in
  let b12 = out_ch(b11, 112) in
  let b13 = out_ch(b12, 111) in
  let b14 = out_ch(b13, 108) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 99) in
  let b17 = out_ch(b16, 121) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 118) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 114) in
  let b22 = out_ch(b21, 105) in
  let b23 = out_ch(b22, 102) in
  let b24 = out_ch(b23, 105) in
  let b25 = out_ch(b24, 101) in
  let b26 = out_ch(b25, 114) in
  let b27 = out_ch(b26, 115) in
  let b28 = out_ch(b27, 95) in
  let b29 = out_ch(b28, 115) in
  let b30 = out_ch(b29, 117) in
  let b31 = out_ch(b30, 105) in
  let b32 = out_ch(b31, 116) in
  let b33 = out_ch(b32, 101) in
  let b34 = out_ch(b33, 95) in
  let b35 = out_ch(b34, 103) in
  let b36 = out_ch(b35, 97) in
  let b37 = out_ch(b36, 116) in
  let b38 = out_ch(b37, 101) in
  let b39 = out_ch(b38, 34) in
  let b40 = out_ch(b39, 44) in
  let b41 = out_ch(b40, 34) in
  let b42 = out_ch(b41, 115) in
  let b43 = out_ch(b42, 116) in
  let b44 = out_ch(b43, 97) in
  let b45 = out_ch(b44, 116) in
  let b46 = out_ch(b45, 117) in
  let b47 = out_ch(b46, 115) in
  let b48 = out_ch(b47, 34) in
  let b49 = out_ch(b48, 58) in
  let b50 = out_ch(b49, 34) in
  let b51 = out_ch(b50, 80) in
  let b52 = out_ch(b51, 65) in
  let b53 = out_ch(b52, 83) in
  let b54 = out_ch(b53, 83) in
  let b55 = out_ch(b54, 34) in
  let b56 = out_ch(b55, 44) in
  let b57 = out_ch(b56, 34) in
  let b58 = out_ch(b57, 116) in
  let b59 = out_ch(b58, 97) in
  let b60 = out_ch(b59, 114) in
  let b61 = out_ch(b60, 103) in
  let b62 = out_ch(b61, 101) in
  let b63 = out_ch(b62, 116) in
  let b64 = out_ch(b63, 115) in
  let b65 = out_ch(b64, 95) in
  let b66 = out_ch(b65, 112) in
  let b67 = out_ch(b66, 97) in
  let b68 = out_ch(b67, 115) in
  let b69 = out_ch(b68, 115) in
  let b70 = out_ch(b69, 101) in
  let b71 = out_ch(b70, 100) in
  let b72 = out_ch(b71, 34) in
  let b73 = out_ch(b72, 58) in
  b73;

effect(mmap)
fn out_json_fail(b:int) -> int =
  let b0 = out_ch(b, 123) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 103) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 101) in
  let b6 = out_ch(b5, 34) in
  let b7 = out_ch(b6, 58) in
  let b8 = out_ch(b7, 34) in
  let b9 = out_ch(b8, 111) in
  let b10 = out_ch(b9, 109) in
  let b11 = out_ch(b10, 95) in
  let b12 = out_ch(b11, 112) in
  let b13 = out_ch(b12, 111) in
  let b14 = out_ch(b13, 108) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 99) in
  let b17 = out_ch(b16, 121) in
  let b18 = out_ch(b17, 95) in
  let b19 = out_ch(b18, 118) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 114) in
  let b22 = out_ch(b21, 105) in
  let b23 = out_ch(b22, 102) in
  let b24 = out_ch(b23, 105) in
  let b25 = out_ch(b24, 101) in
  let b26 = out_ch(b25, 114) in
  let b27 = out_ch(b26, 115) in
  let b28 = out_ch(b27, 95) in
  let b29 = out_ch(b28, 115) in
  let b30 = out_ch(b29, 117) in
  let b31 = out_ch(b30, 105) in
  let b32 = out_ch(b31, 116) in
  let b33 = out_ch(b32, 101) in
  let b34 = out_ch(b33, 95) in
  let b35 = out_ch(b34, 103) in
  let b36 = out_ch(b35, 97) in
  let b37 = out_ch(b36, 116) in
  let b38 = out_ch(b37, 101) in
  let b39 = out_ch(b38, 34) in
  let b40 = out_ch(b39, 44) in
  let b41 = out_ch(b40, 34) in
  let b42 = out_ch(b41, 115) in
  let b43 = out_ch(b42, 116) in
  let b44 = out_ch(b43, 97) in
  let b45 = out_ch(b44, 116) in
  let b46 = out_ch(b45, 117) in
  let b47 = out_ch(b46, 115) in
  let b48 = out_ch(b47, 34) in
  let b49 = out_ch(b48, 58) in
  let b50 = out_ch(b49, 34) in
  let b51 = out_ch(b50, 70) in
  let b52 = out_ch(b51, 65) in
  let b53 = out_ch(b52, 73) in
  let b54 = out_ch(b53, 76) in
  let b55 = out_ch(b54, 34) in
  let b56 = out_ch(b55, 44) in
  let b57 = out_ch(b56, 34) in
  let b58 = out_ch(b57, 116) in
  let b59 = out_ch(b58, 97) in
  let b60 = out_ch(b59, 114) in
  let b61 = out_ch(b60, 103) in
  let b62 = out_ch(b61, 101) in
  let b63 = out_ch(b62, 116) in
  let b64 = out_ch(b63, 115) in
  let b65 = out_ch(b64, 95) in
  let b66 = out_ch(b65, 112) in
  let b67 = out_ch(b66, 97) in
  let b68 = out_ch(b67, 115) in
  let b69 = out_ch(b68, 115) in
  let b70 = out_ch(b69, 101) in
  let b71 = out_ch(b70, 100) in
  let b72 = out_ch(b71, 34) in
  let b73 = out_ch(b72, 58) in
  b73;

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
  let b17 = out_ch(b16, 53) in
  let b18 = out_ch(b17, 55) in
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
  let z = buf_set_byte(b, 3072 + 0, 47) + buf_set_byte(b, 3072 + 1, 115) + buf_set_byte(b, 3072 + 2, 114) + buf_set_byte(b, 3072 + 3, 118) + buf_set_byte(b, 3072 + 4, 47) + buf_set_byte(b, 3072 + 5, 112) + buf_set_byte(b, 3072 + 6, 114) + buf_set_byte(b, 3072 + 7, 111) + buf_set_byte(b, 3072 + 8, 106) + buf_set_byte(b, 3072 + 9, 101) + buf_set_byte(b, 3072 + 10, 99) + buf_set_byte(b, 3072 + 11, 116) + buf_set_byte(b, 3072 + 12, 115) + buf_set_byte(b, 3072 + 13, 47) + buf_set_byte(b, 3072 + 14, 103) + buf_set_byte(b, 3072 + 15, 115) + buf_set_byte(b, 3072 + 16, 45) + buf_set_byte(b, 3072 + 17, 99) + buf_set_byte(b, 3072 + 18, 111) + buf_set_byte(b, 3072 + 19, 100) + buf_set_byte(b, 3072 + 20, 101) + buf_set_byte(b, 3072 + 21, 47) + buf_set_byte(b, 3072 + 22, 105) + buf_set_byte(b, 3072 + 23, 110) + buf_set_byte(b, 3072 + 24, 116) + buf_set_byte(b, 3072 + 25, 101) + buf_set_byte(b, 3072 + 26, 103) + buf_set_byte(b, 3072 + 27, 114) + buf_set_byte(b, 3072 + 28, 97) + buf_set_byte(b, 3072 + 29, 116) + buf_set_byte(b, 3072 + 30, 105) + buf_set_byte(b, 3072 + 31, 111) + buf_set_byte(b, 3072 + 32, 110) + buf_set_byte(b, 3072 + 33, 47) + buf_set_byte(b, 3072 + 34, 111) + buf_set_byte(b, 3072 + 35, 102) + buf_set_byte(b, 3072 + 36, 102) + buf_set_byte(b, 3072 + 37, 105) + buf_set_byte(b, 3072 + 38, 99) + buf_set_byte(b, 3072 + 39, 101) + buf_set_byte(b, 3072 + 40, 45) + buf_set_byte(b, 3072 + 41, 109) + buf_set_byte(b, 3072 + 42, 97) + buf_set_byte(b, 3072 + 43, 110) + buf_set_byte(b, 3072 + 44, 97) + buf_set_byte(b, 3072 + 45, 103) + buf_set_byte(b, 3072 + 46, 101) + buf_set_byte(b, 3072 + 47, 114) + buf_set_byte(b, 3072 + 48, 115) + buf_set_byte(b, 3072 + 49, 45) + buf_set_byte(b, 3072 + 50, 122) + buf_set_byte(b, 3072 + 51, 101) + buf_set_byte(b, 3072 + 52, 114) + buf_set_byte(b, 3072 + 53, 111) + buf_set_byte(b, 3072 + 54, 45) + buf_set_byte(b, 3072 + 55, 108) + buf_set_byte(b, 3072 + 56, 105) + buf_set_byte(b, 3072 + 57, 98) + buf_set_byte(b, 3072 + 58, 99) + buf_set_byte(b, 3072 + 59, 47) + wr64(b, 216, 60) in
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
  let z = buf_set_byte(b1, 3072 + p + 0, 118) + buf_set_byte(b1, 3072 + p + 1, 101) + buf_set_byte(b1, 3072 + p + 2, 114) + buf_set_byte(b1, 3072 + p + 3, 105) + buf_set_byte(b1, 3072 + p + 4, 102) + buf_set_byte(b1, 3072 + p + 5, 121) + buf_set_byte(b1, 3072 + p + 6, 95) + buf_set_byte(b1, 3072 + p + 7, 116) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 110) + buf_set_byte(b1, 3072 + p + 10, 100) + buf_set_byte(b1, 3072 + p + 11, 101) + buf_set_byte(b1, 3072 + p + 12, 114) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 111) + buf_set_byte(b1, 3072 + p + 15, 102) + buf_set_byte(b1, 3072 + p + 16, 102) + buf_set_byte(b1, 3072 + p + 17, 101) + buf_set_byte(b1, 3072 + p + 18, 114) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 97) + buf_set_byte(b1, 3072 + p + 21, 117) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 104) + buf_set_byte(b1, 3072 + p + 24, 111) + buf_set_byte(b1, 3072 + p + 25, 114) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 116) + buf_set_byte(b1, 3072 + p + 28, 121) + buf_set_byte(b1, 3072 + p + 29, 46) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 0)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_1(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 50) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 116) + buf_set_byte(b1, 3072 + p + 18, 114) + buf_set_byte(b1, 3072 + p + 19, 97) + buf_set_byte(b1, 3072 + p + 20, 99) + buf_set_byte(b1, 3072 + p + 21, 116) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 115) + buf_set_byte(b1, 3072 + p + 24, 101) + buf_set_byte(b1, 3072 + p + 25, 109) + buf_set_byte(b1, 3072 + p + 26, 97) + buf_set_byte(b1, 3072 + p + 27, 110) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 105) + buf_set_byte(b1, 3072 + p + 30, 99) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 1)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_2(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 50) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 120) + buf_set_byte(b1, 3072 + p + 17, 95) + buf_set_byte(b1, 3072 + p + 18, 102) + buf_set_byte(b1, 3072 + p + 19, 120) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 98) + buf_set_byte(b1, 3072 + p + 22, 97) + buf_set_byte(b1, 3072 + p + 23, 115) + buf_set_byte(b1, 3072 + p + 24, 105) + buf_set_byte(b1, 3072 + p + 25, 115) + buf_set_byte(b1, 3072 + p + 26, 46) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 108) + buf_set_byte(b1, 3072 + p + 29, 102) + buf_set_byte(b1, 3072 + p + 30, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 2)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_3(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 51) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 109) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 103) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 101) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 114) + buf_set_byte(b1, 3072 + p + 28, 101) + buf_set_byte(b1, 3072 + p + 29, 103) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 116) + buf_set_byte(b1, 3072 + p + 33, 114) + buf_set_byte(b1, 3072 + p + 34, 121) + buf_set_byte(b1, 3072 + p + 35, 46) + buf_set_byte(b1, 3072 + p + 36, 101) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 102) + buf_set_byte(b1, 3072 + p + 39, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 3)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_4(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 51) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 114) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 115) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 117) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 99) + buf_set_byte(b1, 3072 + p + 21, 101) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 112) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 99) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 115) + buf_set_byte(b1, 3072 + p + 30, 110) + buf_set_byte(b1, 3072 + p + 31, 97) + buf_set_byte(b1, 3072 + p + 32, 112) + buf_set_byte(b1, 3072 + p + 33, 115) + buf_set_byte(b1, 3072 + p + 34, 104) + buf_set_byte(b1, 3072 + p + 35, 111) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 46) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 108) + buf_set_byte(b1, 3072 + p + 40, 102) + buf_set_byte(b1, 3072 + p + 41, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 4)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_5(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 51) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 112) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 99) + buf_set_byte(b1, 3072 + p + 25, 101) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 103) + buf_set_byte(b1, 3072 + p + 28, 117) + buf_set_byte(b1, 3072 + p + 29, 97) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 100) + buf_set_byte(b1, 3072 + p + 32, 46) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 102) + buf_set_byte(b1, 3072 + p + 36, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 5)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_6(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 52) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 98) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 107) + buf_set_byte(b1, 3072 + p + 18, 95) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 99) + buf_set_byte(b1, 3072 + p + 21, 111) + buf_set_byte(b1, 3072 + p + 22, 110) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 109) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 99) + buf_set_byte(b1, 3072 + p + 27, 95) + buf_set_byte(b1, 3072 + p + 28, 112) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 99) + buf_set_byte(b1, 3072 + p + 33, 121) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 6)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_7(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 52) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 101) + buf_set_byte(b1, 3072 + p + 15, 120) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 99) + buf_set_byte(b1, 3072 + p + 18, 117) + buf_set_byte(b1, 3072 + p + 19, 116) + buf_set_byte(b1, 3072 + p + 20, 105) + buf_set_byte(b1, 3072 + p + 21, 111) + buf_set_byte(b1, 3072 + p + 22, 110) + buf_set_byte(b1, 3072 + p + 23, 95) + buf_set_byte(b1, 3072 + p + 24, 111) + buf_set_byte(b1, 3072 + p + 25, 114) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 99) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 110) + buf_set_byte(b1, 3072 + p + 33, 116) + buf_set_byte(b1, 3072 + p + 34, 114) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 99) + buf_set_byte(b1, 3072 + p + 37, 116) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 7)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_8(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 52) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 113) + buf_set_byte(b1, 3072 + p + 15, 117) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 116) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 115) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 115) + buf_set_byte(b1, 3072 + p + 25, 46) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 108) + buf_set_byte(b1, 3072 + p + 28, 102) + buf_set_byte(b1, 3072 + p + 29, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 8)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_9(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 53) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 100) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 119) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 119) + buf_set_byte(b1, 3072 + p + 19, 97) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 100) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 103) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 116) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 46) + buf_set_byte(b1, 3072 + p + 28, 101) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 102) + buf_set_byte(b1, 3072 + p + 31, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 9)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_10(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 53) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 104) + buf_set_byte(b1, 3072 + p + 22, 111) + buf_set_byte(b1, 3072 + p + 23, 117) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 108) + buf_set_byte(b1, 3072 + p + 26, 121) + buf_set_byte(b1, 3072 + p + 27, 95) + buf_set_byte(b1, 3072 + p + 28, 115) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 118) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 46) + buf_set_byte(b1, 3072 + p + 36, 101) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 102) + buf_set_byte(b1, 3072 + p + 39, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 10)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_11(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 53) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 105) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 109) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 114) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 99) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 110) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 105) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 105) + buf_set_byte(b1, 3072 + p + 38, 111) + buf_set_byte(b1, 3072 + p + 39, 110) + buf_set_byte(b1, 3072 + p + 40, 46) + buf_set_byte(b1, 3072 + p + 41, 101) + buf_set_byte(b1, 3072 + p + 42, 108) + buf_set_byte(b1, 3072 + p + 43, 102) + buf_set_byte(b1, 3072 + p + 44, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 11)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_12(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 54) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 116) + buf_set_byte(b1, 3072 + p + 18, 114) + buf_set_byte(b1, 3072 + p + 19, 97) + buf_set_byte(b1, 3072 + p + 20, 99) + buf_set_byte(b1, 3072 + p + 21, 116) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 110) + buf_set_byte(b1, 3072 + p + 25, 100) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 120) + buf_set_byte(b1, 3072 + p + 28, 97) + buf_set_byte(b1, 3072 + p + 29, 116) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 110) + buf_set_byte(b1, 3072 + p + 33, 46) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 108) + buf_set_byte(b1, 3072 + p + 36, 102) + buf_set_byte(b1, 3072 + p + 37, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 12)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_13(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 54) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 117) + buf_set_byte(b1, 3072 + p + 16, 115) + buf_set_byte(b1, 3072 + p + 17, 116) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 109) + buf_set_byte(b1, 3072 + p + 20, 101) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 113) + buf_set_byte(b1, 3072 + p + 24, 117) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 108) + buf_set_byte(b1, 3072 + p + 27, 105) + buf_set_byte(b1, 3072 + p + 28, 102) + buf_set_byte(b1, 3072 + p + 29, 105) + buf_set_byte(b1, 3072 + p + 30, 99) + buf_set_byte(b1, 3072 + p + 31, 97) + buf_set_byte(b1, 3072 + p + 32, 116) + buf_set_byte(b1, 3072 + p + 33, 105) + buf_set_byte(b1, 3072 + p + 34, 111) + buf_set_byte(b1, 3072 + p + 35, 110) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 13)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_14(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 54) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 109) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 103) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 111) + buf_set_byte(b1, 3072 + p + 23, 117) + buf_set_byte(b1, 3072 + p + 24, 116) + buf_set_byte(b1, 3072 + p + 25, 114) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 99) + buf_set_byte(b1, 3072 + p + 29, 104) + buf_set_byte(b1, 3072 + p + 30, 95) + buf_set_byte(b1, 3072 + p + 31, 103) + buf_set_byte(b1, 3072 + p + 32, 117) + buf_set_byte(b1, 3072 + p + 33, 97) + buf_set_byte(b1, 3072 + p + 34, 114) + buf_set_byte(b1, 3072 + p + 35, 100) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 14)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_15(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 55) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 100) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 99) + buf_set_byte(b1, 3072 + p + 17, 105) + buf_set_byte(b1, 3072 + p + 18, 115) + buf_set_byte(b1, 3072 + p + 19, 105) + buf_set_byte(b1, 3072 + p + 20, 111) + buf_set_byte(b1, 3072 + p + 21, 110) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 102) + buf_set_byte(b1, 3072 + p + 25, 102) + buf_set_byte(b1, 3072 + p + 26, 111) + buf_set_byte(b1, 3072 + p + 27, 114) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 46) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 15)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_16(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 55) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 113) + buf_set_byte(b1, 3072 + p + 22, 117) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 116) + buf_set_byte(b1, 3072 + p + 25, 101) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 117) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 105) + buf_set_byte(b1, 3072 + p + 30, 116) + buf_set_byte(b1, 3072 + p + 31, 46) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 102) + buf_set_byte(b1, 3072 + p + 35, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 16)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_17(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 55) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 119) + buf_set_byte(b1, 3072 + p + 22, 111) + buf_set_byte(b1, 3072 + p + 23, 114) + buf_set_byte(b1, 3072 + p + 24, 107) + buf_set_byte(b1, 3072 + p + 25, 108) + buf_set_byte(b1, 3072 + p + 26, 111) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 100) + buf_set_byte(b1, 3072 + p + 29, 46) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 17)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_18(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 56) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 114) + buf_set_byte(b1, 3072 + p + 17, 114) + buf_set_byte(b1, 3072 + p + 18, 105) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 109) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 109) + buf_set_byte(b1, 3072 + p + 25, 111) + buf_set_byte(b1, 3072 + p + 26, 114) + buf_set_byte(b1, 3072 + p + 27, 121) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 114) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 115) + buf_set_byte(b1, 3072 + p + 32, 111) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 117) + buf_set_byte(b1, 3072 + p + 35, 116) + buf_set_byte(b1, 3072 + p + 36, 105) + buf_set_byte(b1, 3072 + p + 37, 111) + buf_set_byte(b1, 3072 + p + 38, 110) + buf_set_byte(b1, 3072 + p + 39, 46) + buf_set_byte(b1, 3072 + p + 40, 101) + buf_set_byte(b1, 3072 + p + 41, 108) + buf_set_byte(b1, 3072 + p + 42, 102) + buf_set_byte(b1, 3072 + p + 43, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 18)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_19(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 56) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 99) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 109) + buf_set_byte(b1, 3072 + p + 17, 109) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 99) + buf_set_byte(b1, 3072 + p + 21, 105) + buf_set_byte(b1, 3072 + p + 22, 97) + buf_set_byte(b1, 3072 + p + 23, 108) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 102) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 110) + buf_set_byte(b1, 3072 + p + 28, 97) + buf_set_byte(b1, 3072 + p + 29, 110) + buf_set_byte(b1, 3072 + p + 30, 99) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 110) + buf_set_byte(b1, 3072 + p + 33, 103) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 19)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_20(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 56) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 115) + buf_set_byte(b1, 3072 + p + 15, 97) + buf_set_byte(b1, 3072 + p + 16, 108) + buf_set_byte(b1, 3072 + p + 17, 101) + buf_set_byte(b1, 3072 + p + 18, 115) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 117) + buf_set_byte(b1, 3072 + p + 21, 110) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 116) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 110) + buf_set_byte(b1, 3072 + p + 26, 111) + buf_set_byte(b1, 3072 + p + 27, 114) + buf_set_byte(b1, 3072 + p + 28, 109) + buf_set_byte(b1, 3072 + p + 29, 97) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 122) + buf_set_byte(b1, 3072 + p + 33, 97) + buf_set_byte(b1, 3072 + p + 34, 116) + buf_set_byte(b1, 3072 + p + 35, 105) + buf_set_byte(b1, 3072 + p + 36, 111) + buf_set_byte(b1, 3072 + p + 37, 110) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 20)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_21(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 57) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 97) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 105) + buf_set_byte(b1, 3072 + p + 17, 95) + buf_set_byte(b1, 3072 + p + 18, 112) + buf_set_byte(b1, 3072 + p + 19, 117) + buf_set_byte(b1, 3072 + p + 20, 98) + buf_set_byte(b1, 3072 + p + 21, 108) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 116) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 99) + buf_set_byte(b1, 3072 + p + 35, 121) + buf_set_byte(b1, 3072 + p + 36, 99) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 46) + buf_set_byte(b1, 3072 + p + 40, 101) + buf_set_byte(b1, 3072 + p + 41, 108) + buf_set_byte(b1, 3072 + p + 42, 102) + buf_set_byte(b1, 3072 + p + 43, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 21)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_22(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 57) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 101) + buf_set_byte(b1, 3072 + p + 15, 109) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 105) + buf_set_byte(b1, 3072 + p + 18, 108) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 115) + buf_set_byte(b1, 3072 + p + 21, 101) + buf_set_byte(b1, 3072 + p + 22, 109) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 110) + buf_set_byte(b1, 3072 + p + 25, 116) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 99) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 102) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 110) + buf_set_byte(b1, 3072 + p + 32, 99) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 22)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_23(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 57) + buf_set_byte(b1, 3072 + p + 6, 47) + buf_set_byte(b1, 3072 + p + 7, 118) + buf_set_byte(b1, 3072 + p + 8, 101) + buf_set_byte(b1, 3072 + p + 9, 114) + buf_set_byte(b1, 3072 + p + 10, 105) + buf_set_byte(b1, 3072 + p + 11, 102) + buf_set_byte(b1, 3072 + p + 12, 121) + buf_set_byte(b1, 3072 + p + 13, 95) + buf_set_byte(b1, 3072 + p + 14, 116) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 100) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 112) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 118) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 101) + buf_set_byte(b1, 3072 + p + 32, 97) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 104) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 98) + buf_set_byte(b1, 3072 + p + 37, 105) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 105) + buf_set_byte(b1, 3072 + p + 40, 116) + buf_set_byte(b1, 3072 + p + 41, 121) + buf_set_byte(b1, 3072 + p + 42, 46) + buf_set_byte(b1, 3072 + p + 43, 101) + buf_set_byte(b1, 3072 + p + 44, 108) + buf_set_byte(b1, 3072 + p + 45, 102) + buf_set_byte(b1, 3072 + p + 46, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 23)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_24(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 100) + buf_set_byte(b1, 3072 + p + 16, 105) + buf_set_byte(b1, 3072 + p + 17, 115) + buf_set_byte(b1, 3072 + p + 18, 99) + buf_set_byte(b1, 3072 + p + 19, 117) + buf_set_byte(b1, 3072 + p + 20, 115) + buf_set_byte(b1, 3072 + p + 21, 115) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 110) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 114) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 108) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 95) + buf_set_byte(b1, 3072 + p + 31, 112) + buf_set_byte(b1, 3072 + p + 32, 111) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 105) + buf_set_byte(b1, 3072 + p + 35, 99) + buf_set_byte(b1, 3072 + p + 36, 121) + buf_set_byte(b1, 3072 + p + 37, 46) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 108) + buf_set_byte(b1, 3072 + p + 40, 102) + buf_set_byte(b1, 3072 + p + 41, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 24)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_25(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 108) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 103) + buf_set_byte(b1, 3072 + p + 18, 105) + buf_set_byte(b1, 3072 + p + 19, 115) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 105) + buf_set_byte(b1, 3072 + p + 22, 99) + buf_set_byte(b1, 3072 + p + 23, 115) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 100) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 108) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 103) + buf_set_byte(b1, 3072 + p + 31, 117) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 115) + buf_set_byte(b1, 3072 + p + 35, 116) + buf_set_byte(b1, 3072 + p + 36, 97) + buf_set_byte(b1, 3072 + p + 37, 116) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 46) + buf_set_byte(b1, 3072 + p + 40, 101) + buf_set_byte(b1, 3072 + p + 41, 108) + buf_set_byte(b1, 3072 + p + 42, 102) + buf_set_byte(b1, 3072 + p + 43, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 25)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_26(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 101) + buf_set_byte(b1, 3072 + p + 23, 116) + buf_set_byte(b1, 3072 + p + 24, 112) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 112) + buf_set_byte(b1, 3072 + p + 27, 105) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 97) + buf_set_byte(b1, 3072 + p + 31, 117) + buf_set_byte(b1, 3072 + p + 32, 100) + buf_set_byte(b1, 3072 + p + 33, 105) + buf_set_byte(b1, 3072 + p + 34, 116) + buf_set_byte(b1, 3072 + p + 35, 46) + buf_set_byte(b1, 3072 + p + 36, 101) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 102) + buf_set_byte(b1, 3072 + p + 39, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 26)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_27(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 49) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 109) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 105) + buf_set_byte(b1, 3072 + p + 19, 108) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 112) + buf_set_byte(b1, 3072 + p + 22, 111) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 99) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 112) + buf_set_byte(b1, 3072 + p + 29, 97) + buf_set_byte(b1, 3072 + p + 30, 99) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 116) + buf_set_byte(b1, 3072 + p + 33, 121) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 27)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_28(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 49) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 102) + buf_set_byte(b1, 3072 + p + 27, 102) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 114) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 118) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 110) + buf_set_byte(b1, 3072 + p + 34, 117) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 28)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_29(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 49) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 119) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 114) + buf_set_byte(b1, 3072 + p + 18, 107) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 112) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 116) + buf_set_byte(b1, 3072 + p + 27, 121) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 112) + buf_set_byte(b1, 3072 + p + 30, 111) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 121) + buf_set_byte(b1, 3072 + p + 35, 46) + buf_set_byte(b1, 3072 + p + 36, 101) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 102) + buf_set_byte(b1, 3072 + p + 39, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 29)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_30(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 50) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 101) + buf_set_byte(b1, 3072 + p + 16, 120) + buf_set_byte(b1, 3072 + p + 17, 101) + buf_set_byte(b1, 3072 + p + 18, 99) + buf_set_byte(b1, 3072 + p + 19, 117) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 105) + buf_set_byte(b1, 3072 + p + 22, 111) + buf_set_byte(b1, 3072 + p + 23, 110) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 108) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 110) + buf_set_byte(b1, 3072 + p + 28, 101) + buf_set_byte(b1, 3072 + p + 29, 97) + buf_set_byte(b1, 3072 + p + 30, 103) + buf_set_byte(b1, 3072 + p + 31, 101) + buf_set_byte(b1, 3072 + p + 32, 95) + buf_set_byte(b1, 3072 + p + 33, 104) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 97) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 116) + buf_set_byte(b1, 3072 + p + 38, 104) + buf_set_byte(b1, 3072 + p + 39, 46) + buf_set_byte(b1, 3072 + p + 40, 101) + buf_set_byte(b1, 3072 + p + 41, 108) + buf_set_byte(b1, 3072 + p + 42, 102) + buf_set_byte(b1, 3072 + p + 43, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 30)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_31(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 50) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 112) + buf_set_byte(b1, 3072 + p + 17, 112) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 117) + buf_set_byte(b1, 3072 + p + 22, 110) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 116) + buf_set_byte(b1, 3072 + p + 25, 121) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 112) + buf_set_byte(b1, 3072 + p + 28, 111) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 99) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 46) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 108) + buf_set_byte(b1, 3072 + p + 36, 102) + buf_set_byte(b1, 3072 + p + 37, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 31)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_32(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 50) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 115) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 115) + buf_set_byte(b1, 3072 + p + 25, 115) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 97) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 114) + buf_set_byte(b1, 3072 + p + 34, 116) + buf_set_byte(b1, 3072 + p + 35, 46) + buf_set_byte(b1, 3072 + p + 36, 101) + buf_set_byte(b1, 3072 + p + 37, 108) + buf_set_byte(b1, 3072 + p + 38, 102) + buf_set_byte(b1, 3072 + p + 39, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 32)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_33(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 51) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 105) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 98) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 117) + buf_set_byte(b1, 3072 + p + 20, 110) + buf_set_byte(b1, 3072 + p + 21, 100) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 112) + buf_set_byte(b1, 3072 + p + 24, 111) + buf_set_byte(b1, 3072 + p + 25, 108) + buf_set_byte(b1, 3072 + p + 26, 105) + buf_set_byte(b1, 3072 + p + 27, 99) + buf_set_byte(b1, 3072 + p + 28, 121) + buf_set_byte(b1, 3072 + p + 29, 46) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 33)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_34(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 51) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 109) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 97) + buf_set_byte(b1, 3072 + p + 19, 103) + buf_set_byte(b1, 3072 + p + 20, 101) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 104) + buf_set_byte(b1, 3072 + p + 24, 111) + buf_set_byte(b1, 3072 + p + 25, 115) + buf_set_byte(b1, 3072 + p + 26, 116) + buf_set_byte(b1, 3072 + p + 27, 95) + buf_set_byte(b1, 3072 + p + 28, 112) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 99) + buf_set_byte(b1, 3072 + p + 33, 121) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 34)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_35(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 51) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 112) + buf_set_byte(b1, 3072 + p + 16, 114) + buf_set_byte(b1, 3072 + p + 17, 111) + buf_set_byte(b1, 3072 + p + 18, 118) + buf_set_byte(b1, 3072 + p + 19, 105) + buf_set_byte(b1, 3072 + p + 20, 100) + buf_set_byte(b1, 3072 + p + 21, 101) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 95) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 101) + buf_set_byte(b1, 3072 + p + 26, 102) + buf_set_byte(b1, 3072 + p + 27, 95) + buf_set_byte(b1, 3072 + p + 28, 112) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 99) + buf_set_byte(b1, 3072 + p + 33, 121) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 35)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_36(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 52) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 114) + buf_set_byte(b1, 3072 + p + 18, 114) + buf_set_byte(b1, 3072 + p + 19, 105) + buf_set_byte(b1, 3072 + p + 20, 101) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 100) + buf_set_byte(b1, 3072 + p + 24, 105) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 108) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 103) + buf_set_byte(b1, 3072 + p + 29, 117) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 95) + buf_set_byte(b1, 3072 + p + 32, 112) + buf_set_byte(b1, 3072 + p + 33, 111) + buf_set_byte(b1, 3072 + p + 34, 108) + buf_set_byte(b1, 3072 + p + 35, 105) + buf_set_byte(b1, 3072 + p + 36, 99) + buf_set_byte(b1, 3072 + p + 37, 121) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 36)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_37(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 52) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 114) + buf_set_byte(b1, 3072 + p + 18, 114) + buf_set_byte(b1, 3072 + p + 19, 105) + buf_set_byte(b1, 3072 + p + 20, 101) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 112) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 121) + buf_set_byte(b1, 3072 + p + 26, 109) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 116) + buf_set_byte(b1, 3072 + p + 30, 95) + buf_set_byte(b1, 3072 + p + 31, 112) + buf_set_byte(b1, 3072 + p + 32, 111) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 105) + buf_set_byte(b1, 3072 + p + 35, 99) + buf_set_byte(b1, 3072 + p + 36, 121) + buf_set_byte(b1, 3072 + p + 37, 46) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 108) + buf_set_byte(b1, 3072 + p + 40, 102) + buf_set_byte(b1, 3072 + p + 41, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 37)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_38(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 52) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 108) + buf_set_byte(b1, 3072 + p + 17, 105) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 110) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 113) + buf_set_byte(b1, 3072 + p + 25, 117) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 115) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 99) + buf_set_byte(b1, 3072 + p + 31, 97) + buf_set_byte(b1, 3072 + p + 32, 112) + buf_set_byte(b1, 3072 + p + 33, 97) + buf_set_byte(b1, 3072 + p + 34, 99) + buf_set_byte(b1, 3072 + p + 35, 105) + buf_set_byte(b1, 3072 + p + 36, 116) + buf_set_byte(b1, 3072 + p + 37, 121) + buf_set_byte(b1, 3072 + p + 38, 46) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 108) + buf_set_byte(b1, 3072 + p + 41, 102) + buf_set_byte(b1, 3072 + p + 42, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 38)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_39(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 53) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 109) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 99) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 99) + buf_set_byte(b1, 3072 + p + 27, 97) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 103) + buf_set_byte(b1, 3072 + p + 30, 111) + buf_set_byte(b1, 3072 + p + 31, 95) + buf_set_byte(b1, 3072 + p + 32, 114) + buf_set_byte(b1, 3072 + p + 33, 105) + buf_set_byte(b1, 3072 + p + 34, 115) + buf_set_byte(b1, 3072 + p + 35, 107) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 39)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_40(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 53) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 109) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 99) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 103) + buf_set_byte(b1, 3072 + p + 27, 117) + buf_set_byte(b1, 3072 + p + 28, 97) + buf_set_byte(b1, 3072 + p + 29, 114) + buf_set_byte(b1, 3072 + p + 30, 100) + buf_set_byte(b1, 3072 + p + 31, 46) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 108) + buf_set_byte(b1, 3072 + p + 34, 102) + buf_set_byte(b1, 3072 + p + 35, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 40)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_41(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 53) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 109) + buf_set_byte(b1, 3072 + p + 18, 109) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 99) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 104) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 108) + buf_set_byte(b1, 3072 + p + 29, 100) + buf_set_byte(b1, 3072 + p + 30, 95) + buf_set_byte(b1, 3072 + p + 31, 114) + buf_set_byte(b1, 3072 + p + 32, 101) + buf_set_byte(b1, 3072 + p + 33, 118) + buf_set_byte(b1, 3072 + p + 34, 97) + buf_set_byte(b1, 3072 + p + 35, 108) + buf_set_byte(b1, 3072 + p + 36, 105) + buf_set_byte(b1, 3072 + p + 37, 100) + buf_set_byte(b1, 3072 + p + 38, 97) + buf_set_byte(b1, 3072 + p + 39, 116) + buf_set_byte(b1, 3072 + p + 40, 105) + buf_set_byte(b1, 3072 + p + 41, 111) + buf_set_byte(b1, 3072 + p + 42, 110) + buf_set_byte(b1, 3072 + p + 43, 46) + buf_set_byte(b1, 3072 + p + 44, 101) + buf_set_byte(b1, 3072 + p + 45, 108) + buf_set_byte(b1, 3072 + p + 46, 102) + buf_set_byte(b1, 3072 + p + 47, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 41)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_42(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 54) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 99) + buf_set_byte(b1, 3072 + p + 16, 117) + buf_set_byte(b1, 3072 + p + 17, 115) + buf_set_byte(b1, 3072 + p + 18, 116) + buf_set_byte(b1, 3072 + p + 19, 111) + buf_set_byte(b1, 3072 + p + 20, 109) + buf_set_byte(b1, 3072 + p + 21, 101) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 95) + buf_set_byte(b1, 3072 + p + 24, 99) + buf_set_byte(b1, 3072 + p + 25, 111) + buf_set_byte(b1, 3072 + p + 26, 117) + buf_set_byte(b1, 3072 + p + 27, 110) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 102) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 114) + buf_set_byte(b1, 3072 + p + 36, 95) + buf_set_byte(b1, 3072 + p + 37, 112) + buf_set_byte(b1, 3072 + p + 38, 111) + buf_set_byte(b1, 3072 + p + 39, 108) + buf_set_byte(b1, 3072 + p + 40, 105) + buf_set_byte(b1, 3072 + p + 41, 99) + buf_set_byte(b1, 3072 + p + 42, 121) + buf_set_byte(b1, 3072 + p + 43, 46) + buf_set_byte(b1, 3072 + p + 44, 101) + buf_set_byte(b1, 3072 + p + 45, 108) + buf_set_byte(b1, 3072 + p + 46, 102) + buf_set_byte(b1, 3072 + p + 47, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 42)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_43(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 54) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 105) + buf_set_byte(b1, 3072 + p + 16, 110) + buf_set_byte(b1, 3072 + p + 17, 116) + buf_set_byte(b1, 3072 + p + 18, 101) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 110) + buf_set_byte(b1, 3072 + p + 21, 97) + buf_set_byte(b1, 3072 + p + 22, 116) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 111) + buf_set_byte(b1, 3072 + p + 25, 110) + buf_set_byte(b1, 3072 + p + 26, 97) + buf_set_byte(b1, 3072 + p + 27, 108) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 113) + buf_set_byte(b1, 3072 + p + 30, 117) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 116) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 95) + buf_set_byte(b1, 3072 + p + 35, 99) + buf_set_byte(b1, 3072 + p + 36, 117) + buf_set_byte(b1, 3072 + p + 37, 114) + buf_set_byte(b1, 3072 + p + 38, 114) + buf_set_byte(b1, 3072 + p + 39, 101) + buf_set_byte(b1, 3072 + p + 40, 110) + buf_set_byte(b1, 3072 + p + 41, 99) + buf_set_byte(b1, 3072 + p + 42, 121) + buf_set_byte(b1, 3072 + p + 43, 46) + buf_set_byte(b1, 3072 + p + 44, 101) + buf_set_byte(b1, 3072 + p + 45, 108) + buf_set_byte(b1, 3072 + p + 46, 102) + buf_set_byte(b1, 3072 + p + 47, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 43)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_44(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 54) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 109) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 97) + buf_set_byte(b1, 3072 + p + 19, 103) + buf_set_byte(b1, 3072 + p + 20, 101) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 95) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 115) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 95) + buf_set_byte(b1, 3072 + p + 28, 112) + buf_set_byte(b1, 3072 + p + 29, 111) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 105) + buf_set_byte(b1, 3072 + p + 32, 99) + buf_set_byte(b1, 3072 + p + 33, 121) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 44)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_45(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 55) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 109) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 115) + buf_set_byte(b1, 3072 + p + 18, 115) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 110) + buf_set_byte(b1, 3072 + p + 21, 103) + buf_set_byte(b1, 3072 + p + 22, 101) + buf_set_byte(b1, 3072 + p + 23, 114) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 116) + buf_set_byte(b1, 3072 + p + 30, 105) + buf_set_byte(b1, 3072 + p + 31, 116) + buf_set_byte(b1, 3072 + p + 32, 121) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 112) + buf_set_byte(b1, 3072 + p + 35, 111) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 105) + buf_set_byte(b1, 3072 + p + 38, 99) + buf_set_byte(b1, 3072 + p + 39, 121) + buf_set_byte(b1, 3072 + p + 40, 46) + buf_set_byte(b1, 3072 + p + 41, 101) + buf_set_byte(b1, 3072 + p + 42, 108) + buf_set_byte(b1, 3072 + p + 43, 102) + buf_set_byte(b1, 3072 + p + 44, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 45)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_46(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 55) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 109) + buf_set_byte(b1, 3072 + p + 16, 105) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 105) + buf_set_byte(b1, 3072 + p + 19, 110) + buf_set_byte(b1, 3072 + p + 20, 103) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 112) + buf_set_byte(b1, 3072 + p + 23, 114) + buf_set_byte(b1, 3072 + p + 24, 111) + buf_set_byte(b1, 3072 + p + 25, 106) + buf_set_byte(b1, 3072 + p + 26, 101) + buf_set_byte(b1, 3072 + p + 27, 99) + buf_set_byte(b1, 3072 + p + 28, 116) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 112) + buf_set_byte(b1, 3072 + p + 31, 114) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 99) + buf_set_byte(b1, 3072 + p + 34, 105) + buf_set_byte(b1, 3072 + p + 35, 110) + buf_set_byte(b1, 3072 + p + 36, 103) + buf_set_byte(b1, 3072 + p + 37, 46) + buf_set_byte(b1, 3072 + p + 38, 101) + buf_set_byte(b1, 3072 + p + 39, 108) + buf_set_byte(b1, 3072 + p + 40, 102) + buf_set_byte(b1, 3072 + p + 41, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 46)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_47(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 55) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 112) + buf_set_byte(b1, 3072 + p + 17, 112) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 114) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 117) + buf_set_byte(b1, 3072 + p + 22, 110) + buf_set_byte(b1, 3072 + p + 23, 105) + buf_set_byte(b1, 3072 + p + 24, 116) + buf_set_byte(b1, 3072 + p + 25, 121) + buf_set_byte(b1, 3072 + p + 26, 95) + buf_set_byte(b1, 3072 + p + 27, 102) + buf_set_byte(b1, 3072 + p + 28, 114) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 115) + buf_set_byte(b1, 3072 + p + 31, 104) + buf_set_byte(b1, 3072 + p + 32, 110) + buf_set_byte(b1, 3072 + p + 33, 101) + buf_set_byte(b1, 3072 + p + 34, 115) + buf_set_byte(b1, 3072 + p + 35, 115) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 47)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_48(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 56) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 111) + buf_set_byte(b1, 3072 + p + 16, 117) + buf_set_byte(b1, 3072 + p + 17, 116) + buf_set_byte(b1, 3072 + p + 18, 114) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 97) + buf_set_byte(b1, 3072 + p + 21, 99) + buf_set_byte(b1, 3072 + p + 22, 104) + buf_set_byte(b1, 3072 + p + 23, 95) + buf_set_byte(b1, 3072 + p + 24, 99) + buf_set_byte(b1, 3072 + p + 25, 111) + buf_set_byte(b1, 3072 + p + 26, 112) + buf_set_byte(b1, 3072 + p + 27, 121) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 97) + buf_set_byte(b1, 3072 + p + 30, 117) + buf_set_byte(b1, 3072 + p + 31, 100) + buf_set_byte(b1, 3072 + p + 32, 105) + buf_set_byte(b1, 3072 + p + 33, 116) + buf_set_byte(b1, 3072 + p + 34, 46) + buf_set_byte(b1, 3072 + p + 35, 101) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 102) + buf_set_byte(b1, 3072 + p + 38, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 48)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_49(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 56) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 114) + buf_set_byte(b1, 3072 + p + 16, 97) + buf_set_byte(b1, 3072 + p + 17, 105) + buf_set_byte(b1, 3072 + p + 18, 108) + buf_set_byte(b1, 3072 + p + 19, 95) + buf_set_byte(b1, 3072 + p + 20, 112) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 105) + buf_set_byte(b1, 3072 + p + 23, 99) + buf_set_byte(b1, 3072 + p + 24, 105) + buf_set_byte(b1, 3072 + p + 25, 110) + buf_set_byte(b1, 3072 + p + 26, 103) + buf_set_byte(b1, 3072 + p + 27, 46) + buf_set_byte(b1, 3072 + p + 28, 101) + buf_set_byte(b1, 3072 + p + 29, 108) + buf_set_byte(b1, 3072 + p + 30, 102) + buf_set_byte(b1, 3072 + p + 31, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 49)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_50(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 56) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 114) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 115) + buf_set_byte(b1, 3072 + p + 18, 111) + buf_set_byte(b1, 3072 + p + 19, 117) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 99) + buf_set_byte(b1, 3072 + p + 22, 101) + buf_set_byte(b1, 3072 + p + 23, 95) + buf_set_byte(b1, 3072 + p + 24, 105) + buf_set_byte(b1, 3072 + p + 25, 110) + buf_set_byte(b1, 3072 + p + 26, 100) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 120) + buf_set_byte(b1, 3072 + p + 29, 46) + buf_set_byte(b1, 3072 + p + 30, 101) + buf_set_byte(b1, 3072 + p + 31, 108) + buf_set_byte(b1, 3072 + p + 32, 102) + buf_set_byte(b1, 3072 + p + 33, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 50)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_51(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 57) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 115) + buf_set_byte(b1, 3072 + p + 16, 104) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 111) + buf_set_byte(b1, 3072 + p + 20, 119) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 112) + buf_set_byte(b1, 3072 + p + 23, 111) + buf_set_byte(b1, 3072 + p + 24, 108) + buf_set_byte(b1, 3072 + p + 25, 105) + buf_set_byte(b1, 3072 + p + 26, 99) + buf_set_byte(b1, 3072 + p + 27, 121) + buf_set_byte(b1, 3072 + p + 28, 46) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 108) + buf_set_byte(b1, 3072 + p + 31, 102) + buf_set_byte(b1, 3072 + p + 32, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 51)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_52(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 57) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 115) + buf_set_byte(b1, 3072 + p + 16, 116) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 103) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 95) + buf_set_byte(b1, 3072 + p + 21, 103) + buf_set_byte(b1, 3072 + p + 22, 117) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 114) + buf_set_byte(b1, 3072 + p + 25, 100) + buf_set_byte(b1, 3072 + p + 26, 46) + buf_set_byte(b1, 3072 + p + 27, 101) + buf_set_byte(b1, 3072 + p + 28, 108) + buf_set_byte(b1, 3072 + p + 29, 102) + buf_set_byte(b1, 3072 + p + 30, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 52)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_53(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 49) + buf_set_byte(b1, 3072 + p + 6, 57) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 100) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 97) + buf_set_byte(b1, 3072 + p + 25, 100) + buf_set_byte(b1, 3072 + p + 26, 108) + buf_set_byte(b1, 3072 + p + 27, 105) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 101) + buf_set_byte(b1, 3072 + p + 30, 95) + buf_set_byte(b1, 3072 + p + 31, 119) + buf_set_byte(b1, 3072 + p + 32, 97) + buf_set_byte(b1, 3072 + p + 33, 116) + buf_set_byte(b1, 3072 + p + 34, 99) + buf_set_byte(b1, 3072 + p + 35, 104) + buf_set_byte(b1, 3072 + p + 36, 100) + buf_set_byte(b1, 3072 + p + 37, 111) + buf_set_byte(b1, 3072 + p + 38, 103) + buf_set_byte(b1, 3072 + p + 39, 46) + buf_set_byte(b1, 3072 + p + 40, 101) + buf_set_byte(b1, 3072 + p + 41, 108) + buf_set_byte(b1, 3072 + p + 42, 102) + buf_set_byte(b1, 3072 + p + 43, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 53)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_54(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 50) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 101) + buf_set_byte(b1, 3072 + p + 17, 110) + buf_set_byte(b1, 3072 + p + 18, 100) + buf_set_byte(b1, 3072 + p + 19, 101) + buf_set_byte(b1, 3072 + p + 20, 114) + buf_set_byte(b1, 3072 + p + 21, 95) + buf_set_byte(b1, 3072 + p + 22, 100) + buf_set_byte(b1, 3072 + p + 23, 101) + buf_set_byte(b1, 3072 + p + 24, 109) + buf_set_byte(b1, 3072 + p + 25, 97) + buf_set_byte(b1, 3072 + p + 26, 110) + buf_set_byte(b1, 3072 + p + 27, 100) + buf_set_byte(b1, 3072 + p + 28, 95) + buf_set_byte(b1, 3072 + p + 29, 113) + buf_set_byte(b1, 3072 + p + 30, 117) + buf_set_byte(b1, 3072 + p + 31, 97) + buf_set_byte(b1, 3072 + p + 32, 108) + buf_set_byte(b1, 3072 + p + 33, 105) + buf_set_byte(b1, 3072 + p + 34, 102) + buf_set_byte(b1, 3072 + p + 35, 105) + buf_set_byte(b1, 3072 + p + 36, 99) + buf_set_byte(b1, 3072 + p + 37, 97) + buf_set_byte(b1, 3072 + p + 38, 116) + buf_set_byte(b1, 3072 + p + 39, 105) + buf_set_byte(b1, 3072 + p + 40, 111) + buf_set_byte(b1, 3072 + p + 41, 110) + buf_set_byte(b1, 3072 + p + 42, 46) + buf_set_byte(b1, 3072 + p + 43, 101) + buf_set_byte(b1, 3072 + p + 44, 108) + buf_set_byte(b1, 3072 + p + 45, 102) + buf_set_byte(b1, 3072 + p + 46, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 54)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_55(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 50) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 116) + buf_set_byte(b1, 3072 + p + 16, 114) + buf_set_byte(b1, 3072 + p + 17, 97) + buf_set_byte(b1, 3072 + p + 18, 110) + buf_set_byte(b1, 3072 + p + 19, 115) + buf_set_byte(b1, 3072 + p + 20, 112) + buf_set_byte(b1, 3072 + p + 21, 111) + buf_set_byte(b1, 3072 + p + 22, 114) + buf_set_byte(b1, 3072 + p + 23, 116) + buf_set_byte(b1, 3072 + p + 24, 95) + buf_set_byte(b1, 3072 + p + 25, 109) + buf_set_byte(b1, 3072 + p + 26, 111) + buf_set_byte(b1, 3072 + p + 27, 100) + buf_set_byte(b1, 3072 + p + 28, 101) + buf_set_byte(b1, 3072 + p + 29, 95) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 117) + buf_set_byte(b1, 3072 + p + 33, 116) + buf_set_byte(b1, 3072 + p + 34, 101) + buf_set_byte(b1, 3072 + p + 35, 114) + buf_set_byte(b1, 3072 + p + 36, 46) + buf_set_byte(b1, 3072 + p + 37, 101) + buf_set_byte(b1, 3072 + p + 38, 108) + buf_set_byte(b1, 3072 + p + 39, 102) + buf_set_byte(b1, 3072 + p + 40, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 55)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_target_56(b:int) -> int =
  let b1 = write_root(b) in
  let p = rd64(b1, 216) in
  let z = buf_set_byte(b1, 3072 + p + 0, 98) + buf_set_byte(b1, 3072 + p + 1, 97) + buf_set_byte(b1, 3072 + p + 2, 116) + buf_set_byte(b1, 3072 + p + 3, 99) + buf_set_byte(b1, 3072 + p + 4, 104) + buf_set_byte(b1, 3072 + p + 5, 50) + buf_set_byte(b1, 3072 + p + 6, 48) + buf_set_byte(b1, 3072 + p + 7, 47) + buf_set_byte(b1, 3072 + p + 8, 118) + buf_set_byte(b1, 3072 + p + 9, 101) + buf_set_byte(b1, 3072 + p + 10, 114) + buf_set_byte(b1, 3072 + p + 11, 105) + buf_set_byte(b1, 3072 + p + 12, 102) + buf_set_byte(b1, 3072 + p + 13, 121) + buf_set_byte(b1, 3072 + p + 14, 95) + buf_set_byte(b1, 3072 + p + 15, 119) + buf_set_byte(b1, 3072 + p + 16, 111) + buf_set_byte(b1, 3072 + p + 17, 114) + buf_set_byte(b1, 3072 + p + 18, 107) + buf_set_byte(b1, 3072 + p + 19, 115) + buf_set_byte(b1, 3072 + p + 20, 116) + buf_set_byte(b1, 3072 + p + 21, 114) + buf_set_byte(b1, 3072 + p + 22, 101) + buf_set_byte(b1, 3072 + p + 23, 97) + buf_set_byte(b1, 3072 + p + 24, 109) + buf_set_byte(b1, 3072 + p + 25, 95) + buf_set_byte(b1, 3072 + p + 26, 99) + buf_set_byte(b1, 3072 + p + 27, 111) + buf_set_byte(b1, 3072 + p + 28, 110) + buf_set_byte(b1, 3072 + p + 29, 116) + buf_set_byte(b1, 3072 + p + 30, 114) + buf_set_byte(b1, 3072 + p + 31, 111) + buf_set_byte(b1, 3072 + p + 32, 108) + buf_set_byte(b1, 3072 + p + 33, 95) + buf_set_byte(b1, 3072 + p + 34, 112) + buf_set_byte(b1, 3072 + p + 35, 111) + buf_set_byte(b1, 3072 + p + 36, 108) + buf_set_byte(b1, 3072 + p + 37, 105) + buf_set_byte(b1, 3072 + p + 38, 99) + buf_set_byte(b1, 3072 + p + 39, 121) + buf_set_byte(b1, 3072 + p + 40, 46) + buf_set_byte(b1, 3072 + p + 41, 101) + buf_set_byte(b1, 3072 + p + 42, 108) + buf_set_byte(b1, 3072 + p + 43, 102) + buf_set_byte(b1, 3072 + p + 44, 0) in
  let rc = z != 999999999 ? verify_one(b1, 0, 0, 0) : (0 - 99) in
  let z2 = rc == 0 ? wr64(b1, 24, rd64(b1, 24) + 1) :
    (wr64(b1, 32, rd64(b1, 32) + 1) + (rd64(b1, 40) == 0 ? (wr64(b1, 40, rc) + wr64(b1, 48, 56)) : 0)) in
  z2 != 999999999 ? b1 : b1;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_0(b:int) -> int =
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
  t9;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_1(b:int) -> int =
  let t10 = run_target_10(b) in
  let t11 = run_target_11(t10) in
  let t12 = run_target_12(t11) in
  let t13 = run_target_13(t12) in
  let t14 = run_target_14(t13) in
  let t15 = run_target_15(t14) in
  let t16 = run_target_16(t15) in
  let t17 = run_target_17(t16) in
  let t18 = run_target_18(t17) in
  let t19 = run_target_19(t18) in
  t19;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_2(b:int) -> int =
  let t20 = run_target_20(b) in
  let t21 = run_target_21(t20) in
  let t22 = run_target_22(t21) in
  let t23 = run_target_23(t22) in
  let t24 = run_target_24(t23) in
  let t25 = run_target_25(t24) in
  let t26 = run_target_26(t25) in
  let t27 = run_target_27(t26) in
  let t28 = run_target_28(t27) in
  let t29 = run_target_29(t28) in
  t29;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_3(b:int) -> int =
  let t30 = run_target_30(b) in
  let t31 = run_target_31(t30) in
  let t32 = run_target_32(t31) in
  let t33 = run_target_33(t32) in
  let t34 = run_target_34(t33) in
  let t35 = run_target_35(t34) in
  let t36 = run_target_36(t35) in
  let t37 = run_target_37(t36) in
  let t38 = run_target_38(t37) in
  let t39 = run_target_39(t38) in
  t39;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_4(b:int) -> int =
  let t40 = run_target_40(b) in
  let t41 = run_target_41(t40) in
  let t42 = run_target_42(t41) in
  let t43 = run_target_43(t42) in
  let t44 = run_target_44(t43) in
  let t45 = run_target_45(t44) in
  let t46 = run_target_46(t45) in
  let t47 = run_target_47(t46) in
  let t48 = run_target_48(t47) in
  let t49 = run_target_49(t48) in
  t49;

effect(mmap, openat, read, close, fork, execve, wait4, exit_group)
fn run_grp_5(b:int) -> int =
  let t50 = run_target_50(b) in
  let t51 = run_target_51(t50) in
  let t52 = run_target_52(t51) in
  let t53 = run_target_53(t52) in
  let t54 = run_target_54(t53) in
  let t55 = run_target_55(t54) in
  let t56 = run_target_56(t55) in
  t56;

effect(mmap, write)
fn flush_out(b:int) -> int =
  let n = rd64(b, 208) in
  iterate(write_out_step, n, b);

effect(mmap, openat, read, write, close, fork, execve, wait4, exit_group)
fn run_suite(b:int, json_mode:int) -> int =
  let g0 = run_grp_0(b) in
  let g1 = run_grp_1(g0) in
  let g2 = run_grp_2(g1) in
  let g3 = run_grp_3(g2) in
  let g4 = run_grp_4(g3) in
  let g5 = run_grp_5(g4) in
  let gp = run_negative_self_tests(g5) in
  let tp = rd64(g5, 24) in
  let tf = rd64(g5, 32) in
  let fe = rd64(g5, 40) in
  let ff = rd64(g5, 48) in
  let gf = 8 - gp in
  let tot_fail = tf + gf in
  let z0 = wr64(g5, 208, 0) in
  let ob = z0 != 999999999 ? g5 : g5 in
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
     let s6 = tot_fail == 0 ? s5 : out_i64(out_ch(out_i64(out_fe(s5), fe), 32), ff) in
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

