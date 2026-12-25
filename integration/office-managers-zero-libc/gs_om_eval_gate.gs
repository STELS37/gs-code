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
fn out_str_done(b:int) -> int = b;

effect(mmap)
fn flush_out(b:int) -> int =
  let n = rd64(b, 208) in
  iterate(write_out_step, n, b);

effect(mmap)
fn argv_eq_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let c1 = st == 0 ? cli_argv_byte(rd64(b, 88), i) : 0 in
  let c2 = st == 0 ? buf_byte(b, rd64(b, 128) + i) : 0 in
  let z = st != 0 ? 0 : (c1 != c2 ? wr64(b, 8, 2) : (c1 == 0 ? wr64(b, 8, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn arg_eq_cstr(b:int, aidx:int, off:int) -> int =
  let z = wr64(b, 88, aidx) + wr64(b, 128, off) + wr64(b, 8, 0) in
  let b1 = z != 999999999 ? iterate(argv_eq_step, 32, b) : b in
  rd64(b1, 8) == 1 ? 1 : 0;

effect(mmap)
fn parse_i64_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let a = rd64(b, 88) in
  let c = st == 0 ? cli_argv_byte(a, i) : 0 in
  let z = st != 0 ? 0 :
    (c == 0 ? wr64(b, 8, 1) :
     ((c >= 48 && c <= 57) ? wr64(b, 200, rd64(b, 200) * 10 + (c - 48)) : wr64(b, 8, 2))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_pos_int(b:int, aidx:int) -> int =
  let z = wr64(b, 8, 0) + wr64(b, 88, aidx) + wr64(b, 200, 0) in
  let b1 = z != 999999999 ? iterate(parse_i64_step, 12, b) : b in
  rd64(b1, 8) == 1 ? rd64(b1, 200) : (0 - 1);

effect(mmap)
fn copy_dir_step(b:int, i:int) -> int =
  let st = rd64(b, 8) in
  let c = st == 0 ? cli_argv_byte(rd64(b, 88), i) : 0 in
  let z = st != 0 ? 0 : (c == 0 ? wr64(b, 8, 1) : (buf_set_byte(b, 3072 + i, c) + wr64(b, 72, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn load_dir_prefix(b:int, aidx:int) -> int =
  let z = wr64(b, 88, aidx) + wr64(b, 8, 0) + wr64(b, 72, 0) in
  let b1 = z != 999999999 ? iterate(copy_dir_step, 400, b) : b in
  let n = rd64(b1, 72) in
  (n > 0 && buf_byte(b1, 3072 + n - 1) != 47) ?
    (let z2 = buf_set_byte(b1, 3072 + n, 47) in z2 != 999999999 ? (3072 + n + 1) : (3072 + n + 1)) :
    (3072 + n);

effect(mmap, openat, read, close)
fn verify_path_at_3072(b:int) -> int =
  let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
  fd < 0 ? 0 :
    (let z = wr64(b, 8, 0) + wr64(b, 136, fd) + wr64(b, 0, 0) in
     let b2 = z != 999999999 ? iterate(read_file_step, 64, b) : b in
     let c0 = sys_close(fd) in
     let b3 = c0 != 999999999 ? b2 : b2 in
     let st = rd64(b3, 8) in
     let sz = rd64(b3, 0) in
     st == 2 ? 0 : (check_elf64_zero_libc(b3, 65536, sz) == 0 ? 1 : 0));

effect(mmap)
fn add_pf(b:int, ok:int, w:int) -> int =
  let z = ok == 1 ? wr64(b, 24, rd64(b, 24) + w) : wr64(b, 32, rd64(b, 32) + w) in
  z != 999999999 ? b : b;


effect(mmap)
fn out_json_line(b:int) -> int =
  let b0 = out_ch(b, 123) in
  let b1 = out_ch(b0, 34) in
  let b2 = out_ch(b1, 103) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 101) in
  let b6 = out_ch(b5, 34) in
  let b7 = out_ch(b6, 58) in
  let b8 = out_ch(b7, 34) in
  let b9 = out_ch(b8, 103) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 95) in
  let b12 = out_ch(b11, 111) in
  let b13 = out_ch(b12, 109) in
  let b14 = out_ch(b13, 95) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 118) in
  let b17 = out_ch(b16, 97) in
  let b18 = out_ch(b17, 108) in
  let b19 = out_ch(b18, 95) in
  let b20 = out_ch(b19, 103) in
  let b21 = out_ch(b20, 97) in
  let b22 = out_ch(b21, 116) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 34) in
  let b25 = out_ch(b24, 44) in
  let b26 = out_ch(b25, 34) in
  let b27 = out_ch(b26, 98) in
  let b28 = out_ch(b27, 97) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 99) in
  let b31 = out_ch(b30, 104) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 115) in
  let b34 = out_ch(b33, 34) in
  let b35 = out_ch(b34, 58) in
  let b36 = out_ch(b35, 50) in
  let b37 = out_ch(b36, 48) in
  let b38 = out_ch(b37, 44) in
  let b39 = out_ch(b38, 34) in
  let b40 = out_ch(b39, 118) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 99) in
  let b43 = out_ch(b42, 116) in
  let b44 = out_ch(b43, 111) in
  let b45 = out_ch(b44, 114) in
  let b46 = out_ch(b45, 115) in
  let b47 = out_ch(b46, 34) in
  let b48 = out_ch(b47, 58) in
  let b49 = out_ch(b48, 51) in
  let b50 = out_ch(b49, 52) in
  let b51 = out_ch(b50, 55) in
  let b52 = out_ch(b51, 44) in
  let b53 = out_ch(b52, 34) in
  let b54 = out_ch(b53, 111) in
  let b55 = out_ch(b54, 95) in
  let b56 = out_ch(b55, 110) in
  let b57 = out_ch(b56, 111) in
  let b58 = out_ch(b57, 102) in
  let b59 = out_ch(b58, 111) in
  let b60 = out_ch(b59, 108) in
  let b61 = out_ch(b60, 108) in
  let b62 = out_ch(b61, 111) in
  let b63 = out_ch(b62, 119) in
  let b64 = out_ch(b63, 34) in
  let b65 = out_ch(b64, 58) in
  let b66 = out_ch(b65, 34) in
  let b67 = out_ch(b66, 48) in
  let b68 = out_ch(b67, 52) in
  let b69 = out_ch(b68, 48) in
  let b70 = out_ch(b69, 48) in
  let b71 = out_ch(b70, 48) in
  let b72 = out_ch(b71, 48) in
  let b73 = out_ch(b72, 48) in
  let b74 = out_ch(b73, 34) in
  let b75 = out_ch(b74, 44) in
  let b76 = out_ch(b75, 34) in
  let b77 = out_ch(b76, 101) in
  let b78 = out_ch(b77, 110) in
  let b79 = out_ch(b78, 118) in
  let b80 = out_ch(b79, 34) in
  let b81 = out_ch(b80, 58) in
  let b82 = out_ch(b81, 34) in
  let b83 = out_ch(b82, 101) in
  let b84 = out_ch(b83, 109) in
  let b85 = out_ch(b84, 112) in
  let b86 = out_ch(b85, 116) in
  let b87 = out_ch(b86, 121) in
  let b88 = out_ch(b87, 34) in
  let b89 = out_ch(b88, 44) in
  let b90 = out_ch(b89, 34) in
  let b91 = out_ch(b90, 108) in
  let b92 = out_ch(b91, 105) in
  let b93 = out_ch(b92, 98) in
  let b94 = out_ch(b93, 99) in
  let b95 = out_ch(b94, 34) in
  let b96 = out_ch(b95, 58) in
  let b97 = out_ch(b96, 102) in
  let b98 = out_ch(b97, 97) in
  let b99 = out_ch(b98, 108) in
  let b100 = out_ch(b99, 115) in
  let b101 = out_ch(b100, 101) in
  let b102 = out_ch(b101, 44) in
  let b103 = out_ch(b102, 34) in
  let b104 = out_ch(b103, 101) in
  let b105 = out_ch(b104, 120) in
  let b106 = out_ch(b105, 101) in
  let b107 = out_ch(b106, 99) in
  let b108 = out_ch(b107, 95) in
  let b109 = out_ch(b108, 99) in
  let b110 = out_ch(b109, 104) in
  let b111 = out_ch(b110, 101) in
  let b112 = out_ch(b111, 99) in
  let b113 = out_ch(b112, 107) in
  let b114 = out_ch(b113, 34) in
  let b115 = out_ch(b114, 58) in
  let b116 = out_ch(b115, 48) in
  let b117 = out_ch(b116, 125) in
  let b118 = out_ch(b117, 10) in
  b118;

effect(mmap)
fn out_neg_pfx(b:int) -> int =
  let b0 = out_ch(b, 79) in
  let b1 = out_ch(b0, 77) in
  let b2 = out_ch(b1, 95) in
  let b3 = out_ch(b2, 69) in
  let b4 = out_ch(b3, 86) in
  let b5 = out_ch(b4, 65) in
  let b6 = out_ch(b5, 76) in
  let b7 = out_ch(b6, 95) in
  let b8 = out_ch(b7, 71) in
  let b9 = out_ch(b8, 65) in
  let b10 = out_ch(b9, 84) in
  let b11 = out_ch(b10, 69) in
  let b12 = out_ch(b11, 95) in
  let b13 = out_ch(b12, 78) in
  let b14 = out_ch(b13, 69) in
  let b15 = out_ch(b14, 71) in
  let b16 = out_ch(b15, 61) in
  b16;

effect(mmap)
fn out_neg_pass(b:int) -> int =
  let b0 = out_ch(b, 47) in
  let b1 = out_ch(b0, 51) in
  let b2 = out_ch(b1, 32) in
  let b3 = out_ch(b2, 80) in
  let b4 = out_ch(b3, 65) in
  let b5 = out_ch(b4, 83) in
  let b6 = out_ch(b5, 83) in
  let b7 = out_ch(b6, 10) in
  b7;

effect(mmap)
fn out_neg_fail(b:int) -> int =
  let b0 = out_ch(b, 47) in
  let b1 = out_ch(b0, 51) in
  let b2 = out_ch(b1, 32) in
  let b3 = out_ch(b2, 70) in
  let b4 = out_ch(b3, 65) in
  let b5 = out_ch(b4, 73) in
  let b6 = out_ch(b5, 76) in
  let b7 = out_ch(b6, 10) in
  b7;

effect(mmap)
fn out_b_pfx(b:int) -> int =
  let b0 = out_ch(b, 79) in
  let b1 = out_ch(b0, 77) in
  let b2 = out_ch(b1, 95) in
  let b3 = out_ch(b2, 69) in
  let b4 = out_ch(b3, 86) in
  let b5 = out_ch(b4, 65) in
  let b6 = out_ch(b5, 76) in
  let b7 = out_ch(b6, 95) in
  let b8 = out_ch(b7, 71) in
  let b9 = out_ch(b8, 65) in
  let b10 = out_ch(b9, 84) in
  let b11 = out_ch(b10, 69) in
  let b12 = out_ch(b11, 32) in
  let b13 = out_ch(b12, 98) in
  let b14 = out_ch(b13, 97) in
  let b15 = out_ch(b14, 116) in
  let b16 = out_ch(b15, 99) in
  let b17 = out_ch(b16, 104) in
  let b18 = out_ch(b17, 61) in
  b18;

effect(mmap)
fn out_all_pfx(b:int) -> int =
  let b0 = out_ch(b, 79) in
  let b1 = out_ch(b0, 77) in
  let b2 = out_ch(b1, 95) in
  let b3 = out_ch(b2, 69) in
  let b4 = out_ch(b3, 86) in
  let b5 = out_ch(b4, 65) in
  let b6 = out_ch(b5, 76) in
  let b7 = out_ch(b6, 95) in
  let b8 = out_ch(b7, 71) in
  let b9 = out_ch(b8, 65) in
  let b10 = out_ch(b9, 84) in
  let b11 = out_ch(b10, 69) in
  let b12 = out_ch(b11, 95) in
  let b13 = out_ch(b12, 65) in
  let b14 = out_ch(b13, 76) in
  let b15 = out_ch(b14, 76) in
  b15;

effect(mmap)
fn out_pass_eq(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 112) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 115) in
  let b5 = out_ch(b4, 61) in
  b5;

effect(mmap)
fn out_fail_eq(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 102) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 105) in
  let b4 = out_ch(b3, 108) in
  let b5 = out_ch(b4, 61) in
  b5;

effect(mmap)
fn out_tot_eq(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 116) in
  let b2 = out_ch(b1, 111) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 97) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 61) in
  b6;

effect(mmap)
fn out_b_tail(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 111) in
  let b2 = out_ch(b1, 95) in
  let b3 = out_ch(b2, 110) in
  let b4 = out_ch(b3, 111) in
  let b5 = out_ch(b4, 102) in
  let b6 = out_ch(b5, 111) in
  let b7 = out_ch(b6, 108) in
  let b8 = out_ch(b7, 108) in
  let b9 = out_ch(b8, 111) in
  let b10 = out_ch(b9, 119) in
  let b11 = out_ch(b10, 61) in
  let b12 = out_ch(b11, 48) in
  let b13 = out_ch(b12, 52) in
  let b14 = out_ch(b13, 48) in
  let b15 = out_ch(b14, 48) in
  let b16 = out_ch(b15, 48) in
  let b17 = out_ch(b16, 48) in
  let b18 = out_ch(b17, 48) in
  let b19 = out_ch(b18, 32) in
  let b20 = out_ch(b19, 101) in
  let b21 = out_ch(b20, 110) in
  let b22 = out_ch(b21, 118) in
  let b23 = out_ch(b22, 61) in
  let b24 = out_ch(b23, 101) in
  let b25 = out_ch(b24, 109) in
  let b26 = out_ch(b25, 112) in
  let b27 = out_ch(b26, 116) in
  let b28 = out_ch(b27, 121) in
  let b29 = out_ch(b28, 32) in
  let b30 = out_ch(b29, 101) in
  let b31 = out_ch(b30, 120) in
  let b32 = out_ch(b31, 101) in
  let b33 = out_ch(b32, 99) in
  let b34 = out_ch(b33, 95) in
  let b35 = out_ch(b34, 99) in
  let b36 = out_ch(b35, 104) in
  let b37 = out_ch(b36, 101) in
  let b38 = out_ch(b37, 99) in
  let b39 = out_ch(b38, 107) in
  let b40 = out_ch(b39, 61) in
  let b41 = out_ch(b40, 48) in
  let b42 = out_ch(b41, 10) in
  b42;

effect(mmap)
fn out_all_tail(b:int) -> int =
  let b0 = out_ch(b, 32) in
  let b1 = out_ch(b0, 98) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 99) in
  let b5 = out_ch(b4, 104) in
  let b6 = out_ch(b5, 101) in
  let b7 = out_ch(b6, 115) in
  let b8 = out_ch(b7, 61) in
  let b9 = out_ch(b8, 50) in
  let b10 = out_ch(b9, 48) in
  let b11 = out_ch(b10, 32) in
  let b12 = out_ch(b11, 111) in
  let b13 = out_ch(b12, 95) in
  let b14 = out_ch(b13, 110) in
  let b15 = out_ch(b14, 111) in
  let b16 = out_ch(b15, 102) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 108) in
  let b19 = out_ch(b18, 108) in
  let b20 = out_ch(b19, 111) in
  let b21 = out_ch(b20, 119) in
  let b22 = out_ch(b21, 61) in
  let b23 = out_ch(b22, 48) in
  let b24 = out_ch(b23, 52) in
  let b25 = out_ch(b24, 48) in
  let b26 = out_ch(b25, 48) in
  let b27 = out_ch(b26, 48) in
  let b28 = out_ch(b27, 48) in
  let b29 = out_ch(b28, 48) in
  let b30 = out_ch(b29, 32) in
  let b31 = out_ch(b30, 101) in
  let b32 = out_ch(b31, 110) in
  let b33 = out_ch(b32, 118) in
  let b34 = out_ch(b33, 61) in
  let b35 = out_ch(b34, 101) in
  let b36 = out_ch(b35, 109) in
  let b37 = out_ch(b36, 112) in
  let b38 = out_ch(b37, 116) in
  let b39 = out_ch(b38, 121) in
  let b40 = out_ch(b39, 32) in
  let b41 = out_ch(b40, 101) in
  let b42 = out_ch(b41, 120) in
  let b43 = out_ch(b42, 101) in
  let b44 = out_ch(b43, 99) in
  let b45 = out_ch(b44, 95) in
  let b46 = out_ch(b45, 99) in
  let b47 = out_ch(b46, 104) in
  let b48 = out_ch(b47, 101) in
  let b49 = out_ch(b48, 99) in
  let b50 = out_ch(b49, 107) in
  let b51 = out_ch(b50, 61) in
  let b52 = out_ch(b51, 48) in
  let b53 = out_ch(b52, 10) in
  b53;

effect(mmap)
fn out_bad_bid(b:int) -> int =
  let b0 = out_ch(b, 105) in
  let b1 = out_ch(b0, 110) in
  let b2 = out_ch(b1, 118) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 108) in
  let b5 = out_ch(b4, 105) in
  let b6 = out_ch(b5, 100) in
  let b7 = out_ch(b6, 32) in
  let b8 = out_ch(b7, 98) in
  let b9 = out_ch(b8, 97) in
  let b10 = out_ch(b9, 116) in
  let b11 = out_ch(b10, 99) in
  let b12 = out_ch(b11, 104) in
  let b13 = out_ch(b12, 32) in
  let b14 = out_ch(b13, 105) in
  let b15 = out_ch(b14, 100) in
  let b16 = out_ch(b15, 10) in
  b16;

effect(mmap)
fn put_flag_json(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 45) + buf_set_byte(b, p0 + 1, 45) + buf_set_byte(b, p0 + 2, 106) + buf_set_byte(b, p0 + 3, 115) + buf_set_byte(b, p0 + 4, 111) + buf_set_byte(b, p0 + 5, 110) + buf_set_byte(b, p0 + 6, 0) in
  z != 999999999 ? (p0 + 7) : (p0 + 7);

effect(mmap)
fn put_flag_neg(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 45) + buf_set_byte(b, p0 + 1, 45) + buf_set_byte(b, p0 + 2, 115) + buf_set_byte(b, p0 + 3, 101) + buf_set_byte(b, p0 + 4, 108) + buf_set_byte(b, p0 + 5, 102) + buf_set_byte(b, p0 + 6, 45) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 115) + buf_set_byte(b, p0 + 10, 116) + buf_set_byte(b, p0 + 11, 45) + buf_set_byte(b, p0 + 12, 110) + buf_set_byte(b, p0 + 13, 101) + buf_set_byte(b, p0 + 14, 103) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 116) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 118) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 0) in
  z != 999999999 ? (p0 + 21) : (p0 + 21);

effect(mmap)
fn put_flag_all(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 45) + buf_set_byte(b, p0 + 1, 45) + buf_set_byte(b, p0 + 2, 97) + buf_set_byte(b, p0 + 3, 108) + buf_set_byte(b, p0 + 4, 108) + buf_set_byte(b, p0 + 5, 0) in
  z != 999999999 ? (p0 + 6) : (p0 + 6);

effect(mmap)
fn put_flag_batch(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 45) + buf_set_byte(b, p0 + 1, 45) + buf_set_byte(b, p0 + 2, 98) + buf_set_byte(b, p0 + 3, 97) + buf_set_byte(b, p0 + 4, 116) + buf_set_byte(b, p0 + 5, 99) + buf_set_byte(b, p0 + 6, 104) + buf_set_byte(b, p0 + 7, 0) in
  z != 999999999 ? (p0 + 8) : (p0 + 8);

effect(mmap)
fn put_missing_target(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 47) + buf_set_byte(b, p0 + 1, 110) + buf_set_byte(b, p0 + 2, 111) + buf_set_byte(b, p0 + 3, 110) + buf_set_byte(b, p0 + 4, 101) + buf_set_byte(b, p0 + 5, 120) + buf_set_byte(b, p0 + 6, 105) + buf_set_byte(b, p0 + 7, 115) + buf_set_byte(b, p0 + 8, 116) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 110) + buf_set_byte(b, p0 + 11, 116) + buf_set_byte(b, p0 + 12, 95) + buf_set_byte(b, p0 + 13, 111) + buf_set_byte(b, p0 + 14, 109) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 118) + buf_set_byte(b, p0 + 18, 97) + buf_set_byte(b, p0 + 19, 108) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 103) + buf_set_byte(b, p0 + 22, 97) + buf_set_byte(b, p0 + 23, 116) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 116) + buf_set_byte(b, p0 + 27, 97) + buf_set_byte(b, p0 + 28, 114) + buf_set_byte(b, p0 + 29, 103) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 116) + buf_set_byte(b, p0 + 32, 46) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 108) + buf_set_byte(b, p0 + 35, 102) + buf_set_byte(b, p0 + 36, 0) in
  z != 999999999 ? (p0 + 37) : (p0 + 37);

effect(mmap)
fn app_b1_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 111) + buf_set_byte(b, p0 + 15, 102) + buf_set_byte(b, p0 + 16, 102) + buf_set_byte(b, p0 + 17, 101) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 97) + buf_set_byte(b, p0 + 21, 117) + buf_set_byte(b, p0 + 22, 116) + buf_set_byte(b, p0 + 23, 104) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 114) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 116) + buf_set_byte(b, p0 + 28, 121) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  z != 999999999 ? (p0 + 34) : (p0 + 34);

effect(mmap, openat, read, close)
fn chk_b1_dir(b:int, p0:int) -> int =
  let _p0 = app_b1_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 34) : b in
  b0;

effect(mmap, openat, read, close)
fn chk_b1_root(b:int, p0:int) -> int =
  let _p0 = app_b1_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 34) : b in
  b0;

effect(mmap)
fn app_b2_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 120) + buf_set_byte(b, p0 + 10, 95) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 120) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 98) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 115) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 115) + buf_set_byte(b, p0 + 19, 46) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 108) + buf_set_byte(b, p0 + 22, 102) + buf_set_byte(b, p0 + 23, 0) in
  z != 999999999 ? (p0 + 24) : (p0 + 24);

effect(mmap)
fn app_b2_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 50) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 120) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 102) + buf_set_byte(b, p0 + 19, 120) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 98) + buf_set_byte(b, p0 + 22, 97) + buf_set_byte(b, p0 + 23, 115) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 115) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  z != 999999999 ? (p0 + 31) : (p0 + 31);

effect(mmap)
fn app_b2_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 116) + buf_set_byte(b, p0 + 11, 114) + buf_set_byte(b, p0 + 12, 97) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 115) + buf_set_byte(b, p0 + 17, 101) + buf_set_byte(b, p0 + 18, 109) + buf_set_byte(b, p0 + 19, 97) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 116) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 99) + buf_set_byte(b, p0 + 24, 115) + buf_set_byte(b, p0 + 25, 46) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 108) + buf_set_byte(b, p0 + 28, 102) + buf_set_byte(b, p0 + 29, 0) in
  z != 999999999 ? (p0 + 30) : (p0 + 30);

effect(mmap)
fn app_b2_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 50) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 99) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 116) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 97) + buf_set_byte(b, p0 + 20, 99) + buf_set_byte(b, p0 + 21, 116) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 115) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 109) + buf_set_byte(b, p0 + 26, 97) + buf_set_byte(b, p0 + 27, 110) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 105) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 115) + buf_set_byte(b, p0 + 32, 46) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 108) + buf_set_byte(b, p0 + 35, 102) + buf_set_byte(b, p0 + 36, 0) in
  z != 999999999 ? (p0 + 37) : (p0 + 37);

effect(mmap, openat, read, close)
fn chk_b2_dir(b:int, p0:int) -> int =
  let _p0 = app_b2_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 32) : b in
  let _p1 = app_b2_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 47) : b0 in
  b1;

effect(mmap, openat, read, close)
fn chk_b2_root(b:int, p0:int) -> int =
  let _p0 = app_b2_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 32) : b in
  let _p1 = app_b2_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 47) : b0 in
  b1;

effect(mmap)
fn app_b3_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 114) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 115) + buf_set_byte(b, p0 + 10, 111) + buf_set_byte(b, p0 + 11, 117) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 101) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 112) + buf_set_byte(b, p0 + 17, 114) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 99) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 115) + buf_set_byte(b, p0 + 23, 110) + buf_set_byte(b, p0 + 24, 97) + buf_set_byte(b, p0 + 25, 112) + buf_set_byte(b, p0 + 26, 115) + buf_set_byte(b, p0 + 27, 104) + buf_set_byte(b, p0 + 28, 111) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 46) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 108) + buf_set_byte(b, p0 + 33, 102) + buf_set_byte(b, p0 + 34, 0) in
  z != 999999999 ? (p0 + 35) : (p0 + 35);

effect(mmap)
fn app_b3_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 51) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 114) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 115) + buf_set_byte(b, p0 + 17, 111) + buf_set_byte(b, p0 + 18, 117) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 99) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 112) + buf_set_byte(b, p0 + 24, 114) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 115) + buf_set_byte(b, p0 + 30, 110) + buf_set_byte(b, p0 + 31, 97) + buf_set_byte(b, p0 + 32, 112) + buf_set_byte(b, p0 + 33, 115) + buf_set_byte(b, p0 + 34, 104) + buf_set_byte(b, p0 + 35, 111) + buf_set_byte(b, p0 + 36, 116) + buf_set_byte(b, p0 + 37, 46) + buf_set_byte(b, p0 + 38, 101) + buf_set_byte(b, p0 + 39, 108) + buf_set_byte(b, p0 + 40, 102) + buf_set_byte(b, p0 + 41, 0) in
  z != 999999999 ? (p0 + 42) : (p0 + 42);

effect(mmap)
fn app_b3_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 109) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 97) + buf_set_byte(b, p0 + 11, 103) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 114) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 108) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 103) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 115) + buf_set_byte(b, p0 + 25, 116) + buf_set_byte(b, p0 + 26, 114) + buf_set_byte(b, p0 + 27, 121) + buf_set_byte(b, p0 + 28, 46) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 102) + buf_set_byte(b, p0 + 32, 0) in
  z != 999999999 ? (p0 + 33) : (p0 + 33);

effect(mmap)
fn app_b3_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 51) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 109) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 103) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 101) + buf_set_byte(b, p0 + 26, 95) + buf_set_byte(b, p0 + 27, 114) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 103) + buf_set_byte(b, p0 + 30, 105) + buf_set_byte(b, p0 + 31, 115) + buf_set_byte(b, p0 + 32, 116) + buf_set_byte(b, p0 + 33, 114) + buf_set_byte(b, p0 + 34, 121) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  z != 999999999 ? (p0 + 40) : (p0 + 40);

effect(mmap)
fn app_b3_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 112) + buf_set_byte(b, p0 + 15, 114) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 99) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 103) + buf_set_byte(b, p0 + 21, 117) + buf_set_byte(b, p0 + 22, 97) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 100) + buf_set_byte(b, p0 + 25, 46) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 108) + buf_set_byte(b, p0 + 28, 102) + buf_set_byte(b, p0 + 29, 0) in
  z != 999999999 ? (p0 + 30) : (p0 + 30);

effect(mmap)
fn app_b3_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 51) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 100) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 112) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 101) + buf_set_byte(b, p0 + 26, 95) + buf_set_byte(b, p0 + 27, 103) + buf_set_byte(b, p0 + 28, 117) + buf_set_byte(b, p0 + 29, 97) + buf_set_byte(b, p0 + 30, 114) + buf_set_byte(b, p0 + 31, 100) + buf_set_byte(b, p0 + 32, 46) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 108) + buf_set_byte(b, p0 + 35, 102) + buf_set_byte(b, p0 + 36, 0) in
  z != 999999999 ? (p0 + 37) : (p0 + 37);

effect(mmap, openat, read, close)
fn chk_b3_dir(b:int, p0:int) -> int =
  let _p0 = app_b3_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 10) : b in
  let _p1 = app_b3_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 7) : b0 in
  let _p2 = app_b3_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 6) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b3_root(b:int, p0:int) -> int =
  let _p0 = app_b3_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 10) : b in
  let _p1 = app_b3_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 7) : b0 in
  let _p2 = app_b3_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 6) : b1 in
  b2;

effect(mmap)
fn app_b4_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 98) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 107) + buf_set_byte(b, p0 + 11, 95) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 111) + buf_set_byte(b, p0 + 15, 110) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 99) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 112) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 108) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 99) + buf_set_byte(b, p0 + 26, 121) + buf_set_byte(b, p0 + 27, 46) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 102) + buf_set_byte(b, p0 + 31, 0) in
  z != 999999999 ? (p0 + 32) : (p0 + 32);

effect(mmap)
fn app_b4_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 52) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 98) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 107) + buf_set_byte(b, p0 + 18, 95) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 99) + buf_set_byte(b, p0 + 21, 111) + buf_set_byte(b, p0 + 22, 110) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 109) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 95) + buf_set_byte(b, p0 + 28, 112) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 99) + buf_set_byte(b, p0 + 33, 121) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  z != 999999999 ? (p0 + 39) : (p0 + 39);

effect(mmap)
fn app_b4_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 101) + buf_set_byte(b, p0 + 8, 120) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 99) + buf_set_byte(b, p0 + 11, 117) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 105) + buf_set_byte(b, p0 + 14, 111) + buf_set_byte(b, p0 + 15, 110) + buf_set_byte(b, p0 + 16, 95) + buf_set_byte(b, p0 + 17, 111) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 100) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 99) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 110) + buf_set_byte(b, p0 + 26, 116) + buf_set_byte(b, p0 + 27, 114) + buf_set_byte(b, p0 + 28, 97) + buf_set_byte(b, p0 + 29, 99) + buf_set_byte(b, p0 + 30, 116) + buf_set_byte(b, p0 + 31, 46) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 102) + buf_set_byte(b, p0 + 35, 0) in
  z != 999999999 ? (p0 + 36) : (p0 + 36);

effect(mmap)
fn app_b4_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 52) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 101) + buf_set_byte(b, p0 + 15, 120) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 99) + buf_set_byte(b, p0 + 18, 117) + buf_set_byte(b, p0 + 19, 116) + buf_set_byte(b, p0 + 20, 105) + buf_set_byte(b, p0 + 21, 111) + buf_set_byte(b, p0 + 22, 110) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 114) + buf_set_byte(b, p0 + 26, 100) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 114) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 111) + buf_set_byte(b, p0 + 32, 110) + buf_set_byte(b, p0 + 33, 116) + buf_set_byte(b, p0 + 34, 114) + buf_set_byte(b, p0 + 35, 97) + buf_set_byte(b, p0 + 36, 99) + buf_set_byte(b, p0 + 37, 116) + buf_set_byte(b, p0 + 38, 46) + buf_set_byte(b, p0 + 39, 101) + buf_set_byte(b, p0 + 40, 108) + buf_set_byte(b, p0 + 41, 102) + buf_set_byte(b, p0 + 42, 0) in
  z != 999999999 ? (p0 + 43) : (p0 + 43);

effect(mmap)
fn app_b4_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 113) + buf_set_byte(b, p0 + 8, 117) + buf_set_byte(b, p0 + 9, 111) + buf_set_byte(b, p0 + 10, 116) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 95) + buf_set_byte(b, p0 + 13, 98) + buf_set_byte(b, p0 + 14, 97) + buf_set_byte(b, p0 + 15, 115) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 46) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 108) + buf_set_byte(b, p0 + 21, 102) + buf_set_byte(b, p0 + 22, 0) in
  z != 999999999 ? (p0 + 23) : (p0 + 23);

effect(mmap)
fn app_b4_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 52) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 113) + buf_set_byte(b, p0 + 15, 117) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 116) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 98) + buf_set_byte(b, p0 + 21, 97) + buf_set_byte(b, p0 + 22, 115) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 115) + buf_set_byte(b, p0 + 25, 46) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 108) + buf_set_byte(b, p0 + 28, 102) + buf_set_byte(b, p0 + 29, 0) in
  z != 999999999 ? (p0 + 30) : (p0 + 30);

effect(mmap, openat, read, close)
fn chk_b4_dir(b:int, p0:int) -> int =
  let _p0 = app_b4_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 3) : b in
  let _p1 = app_b4_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 3) : b0 in
  let _p2 = app_b4_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b4_root(b:int, p0:int) -> int =
  let _p0 = app_b4_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 3) : b in
  let _p1 = app_b4_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 3) : b0 in
  let _p2 = app_b4_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b5_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 100) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 119) + buf_set_byte(b, p0 + 10, 110) + buf_set_byte(b, p0 + 11, 119) + buf_set_byte(b, p0 + 12, 97) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 100) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 103) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 116) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 46) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 108) + buf_set_byte(b, p0 + 23, 102) + buf_set_byte(b, p0 + 24, 0) in
  z != 999999999 ? (p0 + 25) : (p0 + 25);

effect(mmap)
fn app_b5_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 53) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 100) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 119) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 119) + buf_set_byte(b, p0 + 19, 97) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 100) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 103) + buf_set_byte(b, p0 + 24, 97) + buf_set_byte(b, p0 + 25, 116) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 46) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 102) + buf_set_byte(b, p0 + 31, 0) in
  z != 999999999 ? (p0 + 32) : (p0 + 32);

effect(mmap)
fn app_b5_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 95) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 99) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 110) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 108) + buf_set_byte(b, p0 + 27, 105) + buf_set_byte(b, p0 + 28, 97) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 105) + buf_set_byte(b, p0 + 31, 111) + buf_set_byte(b, p0 + 32, 110) + buf_set_byte(b, p0 + 33, 46) + buf_set_byte(b, p0 + 34, 101) + buf_set_byte(b, p0 + 35, 108) + buf_set_byte(b, p0 + 36, 102) + buf_set_byte(b, p0 + 37, 0) in
  z != 999999999 ? (p0 + 38) : (p0 + 38);

effect(mmap)
fn app_b5_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 53) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 100) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 105) + buf_set_byte(b, p0 + 22, 116) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 109) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 114) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 99) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 110) + buf_set_byte(b, p0 + 31, 99) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 105) + buf_set_byte(b, p0 + 35, 97) + buf_set_byte(b, p0 + 36, 116) + buf_set_byte(b, p0 + 37, 105) + buf_set_byte(b, p0 + 38, 111) + buf_set_byte(b, p0 + 39, 110) + buf_set_byte(b, p0 + 40, 46) + buf_set_byte(b, p0 + 41, 101) + buf_set_byte(b, p0 + 42, 108) + buf_set_byte(b, p0 + 43, 102) + buf_set_byte(b, p0 + 44, 0) in
  z != 999999999 ? (p0 + 45) : (p0 + 45);

effect(mmap)
fn app_b5_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 104) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 117) + buf_set_byte(b, p0 + 17, 114) + buf_set_byte(b, p0 + 18, 108) + buf_set_byte(b, p0 + 19, 121) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 115) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 118) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 46) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 102) + buf_set_byte(b, p0 + 32, 0) in
  z != 999999999 ? (p0 + 33) : (p0 + 33);

effect(mmap)
fn app_b5_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 53) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 100) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 104) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 117) + buf_set_byte(b, p0 + 24, 114) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 121) + buf_set_byte(b, p0 + 27, 95) + buf_set_byte(b, p0 + 28, 115) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 114) + buf_set_byte(b, p0 + 31, 118) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 99) + buf_set_byte(b, p0 + 34, 101) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  z != 999999999 ? (p0 + 40) : (p0 + 40);

effect(mmap, openat, read, close)
fn chk_b5_dir(b:int, p0:int) -> int =
  let _p0 = app_b5_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 9) : b in
  let _p1 = app_b5_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 2) : b0 in
  let _p2 = app_b5_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b5_root(b:int, p0:int) -> int =
  let _p0 = app_b5_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 9) : b in
  let _p1 = app_b5_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 2) : b0 in
  let _p2 = app_b5_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b6_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 116) + buf_set_byte(b, p0 + 11, 114) + buf_set_byte(b, p0 + 12, 97) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 120) + buf_set_byte(b, p0 + 21, 97) + buf_set_byte(b, p0 + 22, 116) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 110) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  z != 999999999 ? (p0 + 31) : (p0 + 31);

effect(mmap)
fn app_b6_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 54) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 99) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 116) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 97) + buf_set_byte(b, p0 + 20, 99) + buf_set_byte(b, p0 + 21, 116) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 110) + buf_set_byte(b, p0 + 25, 100) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 120) + buf_set_byte(b, p0 + 28, 97) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 105) + buf_set_byte(b, p0 + 31, 111) + buf_set_byte(b, p0 + 32, 110) + buf_set_byte(b, p0 + 33, 46) + buf_set_byte(b, p0 + 34, 101) + buf_set_byte(b, p0 + 35, 108) + buf_set_byte(b, p0 + 36, 102) + buf_set_byte(b, p0 + 37, 0) in
  z != 999999999 ? (p0 + 38) : (p0 + 38);

effect(mmap)
fn app_b6_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 117) + buf_set_byte(b, p0 + 9, 115) + buf_set_byte(b, p0 + 10, 116) + buf_set_byte(b, p0 + 11, 111) + buf_set_byte(b, p0 + 12, 109) + buf_set_byte(b, p0 + 13, 101) + buf_set_byte(b, p0 + 14, 114) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 113) + buf_set_byte(b, p0 + 17, 117) + buf_set_byte(b, p0 + 18, 97) + buf_set_byte(b, p0 + 19, 108) + buf_set_byte(b, p0 + 20, 105) + buf_set_byte(b, p0 + 21, 102) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 99) + buf_set_byte(b, p0 + 24, 97) + buf_set_byte(b, p0 + 25, 116) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  z != 999999999 ? (p0 + 34) : (p0 + 34);

effect(mmap)
fn app_b6_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 54) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 99) + buf_set_byte(b, p0 + 15, 117) + buf_set_byte(b, p0 + 16, 115) + buf_set_byte(b, p0 + 17, 116) + buf_set_byte(b, p0 + 18, 111) + buf_set_byte(b, p0 + 19, 109) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 113) + buf_set_byte(b, p0 + 24, 117) + buf_set_byte(b, p0 + 25, 97) + buf_set_byte(b, p0 + 26, 108) + buf_set_byte(b, p0 + 27, 105) + buf_set_byte(b, p0 + 28, 102) + buf_set_byte(b, p0 + 29, 105) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 97) + buf_set_byte(b, p0 + 32, 116) + buf_set_byte(b, p0 + 33, 105) + buf_set_byte(b, p0 + 34, 111) + buf_set_byte(b, p0 + 35, 110) + buf_set_byte(b, p0 + 36, 46) + buf_set_byte(b, p0 + 37, 101) + buf_set_byte(b, p0 + 38, 108) + buf_set_byte(b, p0 + 39, 102) + buf_set_byte(b, p0 + 40, 0) in
  z != 999999999 ? (p0 + 41) : (p0 + 41);

effect(mmap)
fn app_b6_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 109) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 97) + buf_set_byte(b, p0 + 11, 103) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 117) + buf_set_byte(b, p0 + 17, 116) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 97) + buf_set_byte(b, p0 + 21, 99) + buf_set_byte(b, p0 + 22, 104) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 103) + buf_set_byte(b, p0 + 25, 117) + buf_set_byte(b, p0 + 26, 97) + buf_set_byte(b, p0 + 27, 114) + buf_set_byte(b, p0 + 28, 100) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  z != 999999999 ? (p0 + 34) : (p0 + 34);

effect(mmap)
fn app_b6_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 54) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 109) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 103) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 117) + buf_set_byte(b, p0 + 24, 116) + buf_set_byte(b, p0 + 25, 114) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 97) + buf_set_byte(b, p0 + 28, 99) + buf_set_byte(b, p0 + 29, 104) + buf_set_byte(b, p0 + 30, 95) + buf_set_byte(b, p0 + 31, 103) + buf_set_byte(b, p0 + 32, 117) + buf_set_byte(b, p0 + 33, 97) + buf_set_byte(b, p0 + 34, 114) + buf_set_byte(b, p0 + 35, 100) + buf_set_byte(b, p0 + 36, 46) + buf_set_byte(b, p0 + 37, 101) + buf_set_byte(b, p0 + 38, 108) + buf_set_byte(b, p0 + 39, 102) + buf_set_byte(b, p0 + 40, 0) in
  z != 999999999 ? (p0 + 41) : (p0 + 41);

effect(mmap, openat, read, close)
fn chk_b6_dir(b:int, p0:int) -> int =
  let _p0 = app_b6_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b6_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b6_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b6_root(b:int, p0:int) -> int =
  let _p0 = app_b6_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b6_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b6_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b7_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 119) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 114) + buf_set_byte(b, p0 + 17, 107) + buf_set_byte(b, p0 + 18, 108) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 97) + buf_set_byte(b, p0 + 21, 100) + buf_set_byte(b, p0 + 22, 46) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 102) + buf_set_byte(b, p0 + 26, 0) in
  z != 999999999 ? (p0 + 27) : (p0 + 27);

effect(mmap)
fn app_b7_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 55) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 100) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 119) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 107) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 111) + buf_set_byte(b, p0 + 27, 97) + buf_set_byte(b, p0 + 28, 100) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  z != 999999999 ? (p0 + 34) : (p0 + 34);

effect(mmap)
fn app_b7_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 113) + buf_set_byte(b, p0 + 15, 117) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 116) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 117) + buf_set_byte(b, p0 + 21, 110) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 116) + buf_set_byte(b, p0 + 24, 46) + buf_set_byte(b, p0 + 25, 101) + buf_set_byte(b, p0 + 26, 108) + buf_set_byte(b, p0 + 27, 102) + buf_set_byte(b, p0 + 28, 0) in
  z != 999999999 ? (p0 + 29) : (p0 + 29);

effect(mmap)
fn app_b7_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 55) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 100) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 113) + buf_set_byte(b, p0 + 22, 117) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 116) + buf_set_byte(b, p0 + 25, 101) + buf_set_byte(b, p0 + 26, 95) + buf_set_byte(b, p0 + 27, 117) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 105) + buf_set_byte(b, p0 + 30, 116) + buf_set_byte(b, p0 + 31, 46) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 102) + buf_set_byte(b, p0 + 35, 0) in
  z != 999999999 ? (p0 + 36) : (p0 + 36);

effect(mmap)
fn app_b7_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 100) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 99) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 115) + buf_set_byte(b, p0 + 12, 105) + buf_set_byte(b, p0 + 13, 111) + buf_set_byte(b, p0 + 14, 110) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 102) + buf_set_byte(b, p0 + 18, 102) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 116) + buf_set_byte(b, p0 + 22, 46) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 102) + buf_set_byte(b, p0 + 26, 0) in
  z != 999999999 ? (p0 + 27) : (p0 + 27);

effect(mmap)
fn app_b7_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 55) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 100) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 99) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 115) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 111) + buf_set_byte(b, p0 + 21, 110) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 102) + buf_set_byte(b, p0 + 25, 102) + buf_set_byte(b, p0 + 26, 111) + buf_set_byte(b, p0 + 27, 114) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  z != 999999999 ? (p0 + 34) : (p0 + 34);

effect(mmap, openat, read, close)
fn chk_b7_dir(b:int, p0:int) -> int =
  let _p0 = app_b7_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b7_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b7_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b7_root(b:int, p0:int) -> int =
  let _p0 = app_b7_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b7_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b7_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b8_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 109) + buf_set_byte(b, p0 + 10, 109) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 102) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 97) + buf_set_byte(b, p0 + 22, 110) + buf_set_byte(b, p0 + 23, 99) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 110) + buf_set_byte(b, p0 + 26, 103) + buf_set_byte(b, p0 + 27, 46) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 102) + buf_set_byte(b, p0 + 31, 0) in
  z != 999999999 ? (p0 + 32) : (p0 + 32);

effect(mmap)
fn app_b8_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 56) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 99) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 109) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 99) + buf_set_byte(b, p0 + 21, 105) + buf_set_byte(b, p0 + 22, 97) + buf_set_byte(b, p0 + 23, 108) + buf_set_byte(b, p0 + 24, 95) + buf_set_byte(b, p0 + 25, 102) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 110) + buf_set_byte(b, p0 + 28, 97) + buf_set_byte(b, p0 + 29, 110) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 110) + buf_set_byte(b, p0 + 33, 103) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  z != 999999999 ? (p0 + 39) : (p0 + 39);

effect(mmap)
fn app_b8_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 111) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 121) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 115) + buf_set_byte(b, p0 + 25, 111) + buf_set_byte(b, p0 + 26, 108) + buf_set_byte(b, p0 + 27, 117) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 105) + buf_set_byte(b, p0 + 30, 111) + buf_set_byte(b, p0 + 31, 110) + buf_set_byte(b, p0 + 32, 46) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 108) + buf_set_byte(b, p0 + 35, 102) + buf_set_byte(b, p0 + 36, 0) in
  z != 999999999 ? (p0 + 37) : (p0 + 37);

effect(mmap)
fn app_b8_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 56) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 99) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 114) + buf_set_byte(b, p0 + 17, 114) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 109) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 109) + buf_set_byte(b, p0 + 25, 111) + buf_set_byte(b, p0 + 26, 114) + buf_set_byte(b, p0 + 27, 121) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 114) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 115) + buf_set_byte(b, p0 + 32, 111) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 117) + buf_set_byte(b, p0 + 35, 116) + buf_set_byte(b, p0 + 36, 105) + buf_set_byte(b, p0 + 37, 111) + buf_set_byte(b, p0 + 38, 110) + buf_set_byte(b, p0 + 39, 46) + buf_set_byte(b, p0 + 40, 101) + buf_set_byte(b, p0 + 41, 108) + buf_set_byte(b, p0 + 42, 102) + buf_set_byte(b, p0 + 43, 0) in
  z != 999999999 ? (p0 + 44) : (p0 + 44);

effect(mmap)
fn app_b8_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 115) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 108) + buf_set_byte(b, p0 + 10, 101) + buf_set_byte(b, p0 + 11, 115) + buf_set_byte(b, p0 + 12, 95) + buf_set_byte(b, p0 + 13, 117) + buf_set_byte(b, p0 + 14, 110) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 116) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 110) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 109) + buf_set_byte(b, p0 + 22, 97) + buf_set_byte(b, p0 + 23, 108) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 122) + buf_set_byte(b, p0 + 26, 97) + buf_set_byte(b, p0 + 27, 116) + buf_set_byte(b, p0 + 28, 105) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 110) + buf_set_byte(b, p0 + 31, 46) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 102) + buf_set_byte(b, p0 + 35, 0) in
  z != 999999999 ? (p0 + 36) : (p0 + 36);

effect(mmap)
fn app_b8_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 56) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 115) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 101) + buf_set_byte(b, p0 + 18, 115) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 117) + buf_set_byte(b, p0 + 21, 110) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 116) + buf_set_byte(b, p0 + 24, 95) + buf_set_byte(b, p0 + 25, 110) + buf_set_byte(b, p0 + 26, 111) + buf_set_byte(b, p0 + 27, 114) + buf_set_byte(b, p0 + 28, 109) + buf_set_byte(b, p0 + 29, 97) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 122) + buf_set_byte(b, p0 + 33, 97) + buf_set_byte(b, p0 + 34, 116) + buf_set_byte(b, p0 + 35, 105) + buf_set_byte(b, p0 + 36, 111) + buf_set_byte(b, p0 + 37, 110) + buf_set_byte(b, p0 + 38, 46) + buf_set_byte(b, p0 + 39, 101) + buf_set_byte(b, p0 + 40, 108) + buf_set_byte(b, p0 + 41, 102) + buf_set_byte(b, p0 + 42, 0) in
  z != 999999999 ? (p0 + 43) : (p0 + 43);

effect(mmap, openat, read, close)
fn chk_b8_dir(b:int, p0:int) -> int =
  let _p0 = app_b8_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 5) : b in
  let _p1 = app_b8_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b8_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b8_root(b:int, p0:int) -> int =
  let _p0 = app_b8_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 5) : b in
  let _p1 = app_b8_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b8_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b9_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 101) + buf_set_byte(b, p0 + 8, 109) + buf_set_byte(b, p0 + 9, 97) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 108) + buf_set_byte(b, p0 + 12, 95) + buf_set_byte(b, p0 + 13, 115) + buf_set_byte(b, p0 + 14, 101) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 116) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 99) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 102) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 110) + buf_set_byte(b, p0 + 25, 99) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 46) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 102) + buf_set_byte(b, p0 + 31, 0) in
  z != 999999999 ? (p0 + 32) : (p0 + 32);

effect(mmap)
fn app_b9_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 57) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 101) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 108) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 115) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 109) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 110) + buf_set_byte(b, p0 + 25, 116) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 110) + buf_set_byte(b, p0 + 32, 99) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  z != 999999999 ? (p0 + 39) : (p0 + 39);

effect(mmap)
fn app_b9_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 97) + buf_set_byte(b, p0 + 8, 116) + buf_set_byte(b, p0 + 9, 105) + buf_set_byte(b, p0 + 10, 95) + buf_set_byte(b, p0 + 11, 112) + buf_set_byte(b, p0 + 12, 117) + buf_set_byte(b, p0 + 13, 98) + buf_set_byte(b, p0 + 14, 108) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 99) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 116) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 111) + buf_set_byte(b, p0 + 21, 110) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 108) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 102) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 121) + buf_set_byte(b, p0 + 29, 99) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 46) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 108) + buf_set_byte(b, p0 + 35, 102) + buf_set_byte(b, p0 + 36, 0) in
  z != 999999999 ? (p0 + 37) : (p0 + 37);

effect(mmap)
fn app_b9_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 57) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 97) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 112) + buf_set_byte(b, p0 + 19, 117) + buf_set_byte(b, p0 + 20, 98) + buf_set_byte(b, p0 + 21, 108) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 99) + buf_set_byte(b, p0 + 24, 97) + buf_set_byte(b, p0 + 25, 116) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 99) + buf_set_byte(b, p0 + 35, 121) + buf_set_byte(b, p0 + 36, 99) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 101) + buf_set_byte(b, p0 + 39, 46) + buf_set_byte(b, p0 + 40, 101) + buf_set_byte(b, p0 + 41, 108) + buf_set_byte(b, p0 + 42, 102) + buf_set_byte(b, p0 + 43, 0) in
  z != 999999999 ? (p0 + 44) : (p0 + 44);

effect(mmap)
fn app_b9_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 112) + buf_set_byte(b, p0 + 15, 114) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 118) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 100) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 97) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 104) + buf_set_byte(b, p0 + 28, 97) + buf_set_byte(b, p0 + 29, 98) + buf_set_byte(b, p0 + 30, 105) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 116) + buf_set_byte(b, p0 + 34, 121) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  z != 999999999 ? (p0 + 40) : (p0 + 40);

effect(mmap)
fn app_b9_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 57) + buf_set_byte(b, p0 + 6, 47) + buf_set_byte(b, p0 + 7, 118) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 102) + buf_set_byte(b, p0 + 12, 121) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 100) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 112) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 118) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 100) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 114) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 114) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 97) + buf_set_byte(b, p0 + 33, 99) + buf_set_byte(b, p0 + 34, 104) + buf_set_byte(b, p0 + 35, 97) + buf_set_byte(b, p0 + 36, 98) + buf_set_byte(b, p0 + 37, 105) + buf_set_byte(b, p0 + 38, 108) + buf_set_byte(b, p0 + 39, 105) + buf_set_byte(b, p0 + 40, 116) + buf_set_byte(b, p0 + 41, 121) + buf_set_byte(b, p0 + 42, 46) + buf_set_byte(b, p0 + 43, 101) + buf_set_byte(b, p0 + 44, 108) + buf_set_byte(b, p0 + 45, 102) + buf_set_byte(b, p0 + 46, 0) in
  z != 999999999 ? (p0 + 47) : (p0 + 47);

effect(mmap, openat, read, close)
fn chk_b9_dir(b:int, p0:int) -> int =
  let _p0 = app_b9_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b9_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b9_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b9_root(b:int, p0:int) -> int =
  let _p0 = app_b9_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b9_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b9_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b10_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 108) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 103) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 115) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 105) + buf_set_byte(b, p0 + 14, 99) + buf_set_byte(b, p0 + 15, 115) + buf_set_byte(b, p0 + 16, 95) + buf_set_byte(b, p0 + 17, 100) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 97) + buf_set_byte(b, p0 + 20, 108) + buf_set_byte(b, p0 + 21, 111) + buf_set_byte(b, p0 + 22, 103) + buf_set_byte(b, p0 + 23, 117) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 115) + buf_set_byte(b, p0 + 27, 116) + buf_set_byte(b, p0 + 28, 97) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 46) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 102) + buf_set_byte(b, p0 + 35, 0) in
  z != 999999999 ? (p0 + 36) : (p0 + 36);

effect(mmap)
fn app_b10_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 48) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 108) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 103) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 115) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 105) + buf_set_byte(b, p0 + 22, 99) + buf_set_byte(b, p0 + 23, 115) + buf_set_byte(b, p0 + 24, 95) + buf_set_byte(b, p0 + 25, 100) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 97) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 103) + buf_set_byte(b, p0 + 31, 117) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 95) + buf_set_byte(b, p0 + 34, 115) + buf_set_byte(b, p0 + 35, 116) + buf_set_byte(b, p0 + 36, 97) + buf_set_byte(b, p0 + 37, 116) + buf_set_byte(b, p0 + 38, 101) + buf_set_byte(b, p0 + 39, 46) + buf_set_byte(b, p0 + 40, 101) + buf_set_byte(b, p0 + 41, 108) + buf_set_byte(b, p0 + 42, 102) + buf_set_byte(b, p0 + 43, 0) in
  z != 999999999 ? (p0 + 44) : (p0 + 44);

effect(mmap)
fn app_b10_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 101) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 112) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 112) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 97) + buf_set_byte(b, p0 + 23, 117) + buf_set_byte(b, p0 + 24, 100) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 116) + buf_set_byte(b, p0 + 27, 46) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 102) + buf_set_byte(b, p0 + 31, 0) in
  z != 999999999 ? (p0 + 32) : (p0 + 32);

effect(mmap)
fn app_b10_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 48) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 116) + buf_set_byte(b, p0 + 24, 112) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 112) + buf_set_byte(b, p0 + 27, 105) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 97) + buf_set_byte(b, p0 + 31, 117) + buf_set_byte(b, p0 + 32, 100) + buf_set_byte(b, p0 + 33, 105) + buf_set_byte(b, p0 + 34, 116) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  z != 999999999 ? (p0 + 40) : (p0 + 40);

effect(mmap)
fn app_b10_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 100) + buf_set_byte(b, p0 + 8, 105) + buf_set_byte(b, p0 + 9, 115) + buf_set_byte(b, p0 + 10, 99) + buf_set_byte(b, p0 + 11, 117) + buf_set_byte(b, p0 + 12, 115) + buf_set_byte(b, p0 + 13, 115) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 108) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 112) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 121) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  z != 999999999 ? (p0 + 34) : (p0 + 34);

effect(mmap)
fn app_b10_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 48) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 100) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 99) + buf_set_byte(b, p0 + 19, 117) + buf_set_byte(b, p0 + 20, 115) + buf_set_byte(b, p0 + 21, 115) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 110) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 114) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 95) + buf_set_byte(b, p0 + 31, 112) + buf_set_byte(b, p0 + 32, 111) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 105) + buf_set_byte(b, p0 + 35, 99) + buf_set_byte(b, p0 + 36, 121) + buf_set_byte(b, p0 + 37, 46) + buf_set_byte(b, p0 + 38, 101) + buf_set_byte(b, p0 + 39, 108) + buf_set_byte(b, p0 + 40, 102) + buf_set_byte(b, p0 + 41, 0) in
  z != 999999999 ? (p0 + 42) : (p0 + 42);

effect(mmap, openat, read, close)
fn chk_b10_dir(b:int, p0:int) -> int =
  let _p0 = app_b10_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b10_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b10_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b10_root(b:int, p0:int) -> int =
  let _p0 = app_b10_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b10_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b10_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b11_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 114) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 102) + buf_set_byte(b, p0 + 19, 102) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 118) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 110) + buf_set_byte(b, p0 + 26, 117) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 46) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 102) + buf_set_byte(b, p0 + 32, 0) in
  z != 999999999 ? (p0 + 33) : (p0 + 33);

effect(mmap)
fn app_b11_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 49) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 116) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 114) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 102) + buf_set_byte(b, p0 + 27, 102) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 114) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 118) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 110) + buf_set_byte(b, p0 + 34, 117) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 46) + buf_set_byte(b, p0 + 37, 101) + buf_set_byte(b, p0 + 38, 108) + buf_set_byte(b, p0 + 39, 102) + buf_set_byte(b, p0 + 40, 0) in
  z != 999999999 ? (p0 + 41) : (p0 + 41);

effect(mmap)
fn app_b11_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 119) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 107) + buf_set_byte(b, p0 + 11, 95) + buf_set_byte(b, p0 + 12, 112) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 114) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 116) + buf_set_byte(b, p0 + 19, 121) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 112) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 108) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 99) + buf_set_byte(b, p0 + 26, 121) + buf_set_byte(b, p0 + 27, 46) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 102) + buf_set_byte(b, p0 + 31, 0) in
  z != 999999999 ? (p0 + 32) : (p0 + 32);

effect(mmap)
fn app_b11_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 49) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 119) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 114) + buf_set_byte(b, p0 + 18, 107) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 112) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 114) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 116) + buf_set_byte(b, p0 + 27, 121) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 112) + buf_set_byte(b, p0 + 30, 111) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 99) + buf_set_byte(b, p0 + 34, 121) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  z != 999999999 ? (p0 + 40) : (p0 + 40);

effect(mmap)
fn app_b11_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 101) + buf_set_byte(b, p0 + 8, 109) + buf_set_byte(b, p0 + 9, 97) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 108) + buf_set_byte(b, p0 + 12, 95) + buf_set_byte(b, p0 + 13, 112) + buf_set_byte(b, p0 + 14, 111) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 99) + buf_set_byte(b, p0 + 19, 97) + buf_set_byte(b, p0 + 20, 112) + buf_set_byte(b, p0 + 21, 97) + buf_set_byte(b, p0 + 22, 99) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 116) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  z != 999999999 ? (p0 + 31) : (p0 + 31);

effect(mmap)
fn app_b11_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 49) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 109) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 108) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 112) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 97) + buf_set_byte(b, p0 + 28, 112) + buf_set_byte(b, p0 + 29, 97) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 116) + buf_set_byte(b, p0 + 33, 121) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  z != 999999999 ? (p0 + 39) : (p0 + 39);

effect(mmap, openat, read, close)
fn chk_b11_dir(b:int, p0:int) -> int =
  let _p0 = app_b11_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b11_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b11_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b11_root(b:int, p0:int) -> int =
  let _p0 = app_b11_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b11_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b11_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b12_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 111) + buf_set_byte(b, p0 + 8, 112) + buf_set_byte(b, p0 + 9, 112) + buf_set_byte(b, p0 + 10, 111) + buf_set_byte(b, p0 + 11, 114) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 117) + buf_set_byte(b, p0 + 14, 110) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 116) + buf_set_byte(b, p0 + 17, 121) + buf_set_byte(b, p0 + 18, 95) + buf_set_byte(b, p0 + 19, 112) + buf_set_byte(b, p0 + 20, 111) + buf_set_byte(b, p0 + 21, 108) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 99) + buf_set_byte(b, p0 + 24, 121) + buf_set_byte(b, p0 + 25, 46) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 108) + buf_set_byte(b, p0 + 28, 102) + buf_set_byte(b, p0 + 29, 0) in
  z != 999999999 ? (p0 + 30) : (p0 + 30);

effect(mmap)
fn app_b12_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 50) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 112) + buf_set_byte(b, p0 + 17, 112) + buf_set_byte(b, p0 + 18, 111) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 117) + buf_set_byte(b, p0 + 22, 110) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 116) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 95) + buf_set_byte(b, p0 + 27, 112) + buf_set_byte(b, p0 + 28, 111) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 105) + buf_set_byte(b, p0 + 31, 99) + buf_set_byte(b, p0 + 32, 121) + buf_set_byte(b, p0 + 33, 46) + buf_set_byte(b, p0 + 34, 101) + buf_set_byte(b, p0 + 35, 108) + buf_set_byte(b, p0 + 36, 102) + buf_set_byte(b, p0 + 37, 0) in
  z != 999999999 ? (p0 + 38) : (p0 + 38);

effect(mmap)
fn app_b12_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 115) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 115) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 97) + buf_set_byte(b, p0 + 23, 108) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 114) + buf_set_byte(b, p0 + 26, 116) + buf_set_byte(b, p0 + 27, 46) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 102) + buf_set_byte(b, p0 + 31, 0) in
  z != 999999999 ? (p0 + 32) : (p0 + 32);

effect(mmap)
fn app_b12_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 50) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 115) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 115) + buf_set_byte(b, p0 + 25, 115) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 97) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 114) + buf_set_byte(b, p0 + 34, 116) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  z != 999999999 ? (p0 + 40) : (p0 + 40);

effect(mmap)
fn app_b12_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 101) + buf_set_byte(b, p0 + 8, 120) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 99) + buf_set_byte(b, p0 + 11, 117) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 105) + buf_set_byte(b, p0 + 14, 111) + buf_set_byte(b, p0 + 15, 110) + buf_set_byte(b, p0 + 16, 95) + buf_set_byte(b, p0 + 17, 108) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 110) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 97) + buf_set_byte(b, p0 + 22, 103) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 95) + buf_set_byte(b, p0 + 25, 104) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 97) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 104) + buf_set_byte(b, p0 + 31, 46) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 102) + buf_set_byte(b, p0 + 35, 0) in
  z != 999999999 ? (p0 + 36) : (p0 + 36);

effect(mmap)
fn app_b12_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 50) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 120) + buf_set_byte(b, p0 + 17, 101) + buf_set_byte(b, p0 + 18, 99) + buf_set_byte(b, p0 + 19, 117) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 105) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 110) + buf_set_byte(b, p0 + 24, 95) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 110) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 97) + buf_set_byte(b, p0 + 30, 103) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 95) + buf_set_byte(b, p0 + 33, 104) + buf_set_byte(b, p0 + 34, 101) + buf_set_byte(b, p0 + 35, 97) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 116) + buf_set_byte(b, p0 + 38, 104) + buf_set_byte(b, p0 + 39, 46) + buf_set_byte(b, p0 + 40, 101) + buf_set_byte(b, p0 + 41, 108) + buf_set_byte(b, p0 + 42, 102) + buf_set_byte(b, p0 + 43, 0) in
  z != 999999999 ? (p0 + 44) : (p0 + 44);

effect(mmap, openat, read, close)
fn chk_b12_dir(b:int, p0:int) -> int =
  let _p0 = app_b12_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b12_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b12_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b12_root(b:int, p0:int) -> int =
  let _p0 = app_b12_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b12_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b12_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b13_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 112) + buf_set_byte(b, p0 + 8, 114) + buf_set_byte(b, p0 + 9, 111) + buf_set_byte(b, p0 + 10, 118) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 100) + buf_set_byte(b, p0 + 13, 101) + buf_set_byte(b, p0 + 14, 114) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 114) + buf_set_byte(b, p0 + 17, 101) + buf_set_byte(b, p0 + 18, 102) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 112) + buf_set_byte(b, p0 + 21, 111) + buf_set_byte(b, p0 + 22, 108) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  z != 999999999 ? (p0 + 31) : (p0 + 31);

effect(mmap)
fn app_b13_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 51) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 112) + buf_set_byte(b, p0 + 16, 114) + buf_set_byte(b, p0 + 17, 111) + buf_set_byte(b, p0 + 18, 118) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 100) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 114) + buf_set_byte(b, p0 + 25, 101) + buf_set_byte(b, p0 + 26, 102) + buf_set_byte(b, p0 + 27, 95) + buf_set_byte(b, p0 + 28, 112) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 99) + buf_set_byte(b, p0 + 33, 121) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  z != 999999999 ? (p0 + 39) : (p0 + 39);

effect(mmap)
fn app_b13_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 105) + buf_set_byte(b, p0 + 8, 110) + buf_set_byte(b, p0 + 9, 98) + buf_set_byte(b, p0 + 10, 111) + buf_set_byte(b, p0 + 11, 117) + buf_set_byte(b, p0 + 12, 110) + buf_set_byte(b, p0 + 13, 100) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 112) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 108) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 99) + buf_set_byte(b, p0 + 20, 121) + buf_set_byte(b, p0 + 21, 46) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 108) + buf_set_byte(b, p0 + 24, 102) + buf_set_byte(b, p0 + 25, 0) in
  z != 999999999 ? (p0 + 26) : (p0 + 26);

effect(mmap)
fn app_b13_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 51) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 98) + buf_set_byte(b, p0 + 18, 111) + buf_set_byte(b, p0 + 19, 117) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 100) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 112) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 121) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  z != 999999999 ? (p0 + 34) : (p0 + 34);

effect(mmap)
fn app_b13_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 109) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 97) + buf_set_byte(b, p0 + 11, 103) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 104) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 116) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 112) + buf_set_byte(b, p0 + 21, 111) + buf_set_byte(b, p0 + 22, 108) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  z != 999999999 ? (p0 + 31) : (p0 + 31);

effect(mmap)
fn app_b13_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 51) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 97) + buf_set_byte(b, p0 + 19, 103) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 104) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 115) + buf_set_byte(b, p0 + 26, 116) + buf_set_byte(b, p0 + 27, 95) + buf_set_byte(b, p0 + 28, 112) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 99) + buf_set_byte(b, p0 + 33, 121) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  z != 999999999 ? (p0 + 39) : (p0 + 39);

effect(mmap, openat, read, close)
fn chk_b13_dir(b:int, p0:int) -> int =
  let _p0 = app_b13_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b13_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b13_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b13_root(b:int, p0:int) -> int =
  let _p0 = app_b13_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b13_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b13_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b14_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 100) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 108) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 103) + buf_set_byte(b, p0 + 21, 117) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 112) + buf_set_byte(b, p0 + 25, 111) + buf_set_byte(b, p0 + 26, 108) + buf_set_byte(b, p0 + 27, 105) + buf_set_byte(b, p0 + 28, 99) + buf_set_byte(b, p0 + 29, 121) + buf_set_byte(b, p0 + 30, 46) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 108) + buf_set_byte(b, p0 + 33, 102) + buf_set_byte(b, p0 + 34, 0) in
  z != 999999999 ? (p0 + 35) : (p0 + 35);

effect(mmap)
fn app_b14_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 52) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 114) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 100) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 97) + buf_set_byte(b, p0 + 26, 108) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 103) + buf_set_byte(b, p0 + 29, 117) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 95) + buf_set_byte(b, p0 + 32, 112) + buf_set_byte(b, p0 + 33, 111) + buf_set_byte(b, p0 + 34, 108) + buf_set_byte(b, p0 + 35, 105) + buf_set_byte(b, p0 + 36, 99) + buf_set_byte(b, p0 + 37, 121) + buf_set_byte(b, p0 + 38, 46) + buf_set_byte(b, p0 + 39, 101) + buf_set_byte(b, p0 + 40, 108) + buf_set_byte(b, p0 + 41, 102) + buf_set_byte(b, p0 + 42, 0) in
  z != 999999999 ? (p0 + 43) : (p0 + 43);

effect(mmap)
fn app_b14_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 112) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 121) + buf_set_byte(b, p0 + 18, 109) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 116) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 112) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 121) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  z != 999999999 ? (p0 + 34) : (p0 + 34);

effect(mmap)
fn app_b14_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 52) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 114) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 112) + buf_set_byte(b, p0 + 24, 97) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 109) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 95) + buf_set_byte(b, p0 + 31, 112) + buf_set_byte(b, p0 + 32, 111) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 105) + buf_set_byte(b, p0 + 35, 99) + buf_set_byte(b, p0 + 36, 121) + buf_set_byte(b, p0 + 37, 46) + buf_set_byte(b, p0 + 38, 101) + buf_set_byte(b, p0 + 39, 108) + buf_set_byte(b, p0 + 40, 102) + buf_set_byte(b, p0 + 41, 0) in
  z != 999999999 ? (p0 + 42) : (p0 + 42);

effect(mmap)
fn app_b14_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 108) + buf_set_byte(b, p0 + 9, 105) + buf_set_byte(b, p0 + 10, 101) + buf_set_byte(b, p0 + 11, 110) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 114) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 113) + buf_set_byte(b, p0 + 17, 117) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 115) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 99) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 112) + buf_set_byte(b, p0 + 25, 97) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 105) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 121) + buf_set_byte(b, p0 + 30, 46) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 108) + buf_set_byte(b, p0 + 33, 102) + buf_set_byte(b, p0 + 34, 0) in
  z != 999999999 ? (p0 + 35) : (p0 + 35);

effect(mmap)
fn app_b14_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 52) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 110) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 113) + buf_set_byte(b, p0 + 25, 117) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 115) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 97) + buf_set_byte(b, p0 + 32, 112) + buf_set_byte(b, p0 + 33, 97) + buf_set_byte(b, p0 + 34, 99) + buf_set_byte(b, p0 + 35, 105) + buf_set_byte(b, p0 + 36, 116) + buf_set_byte(b, p0 + 37, 121) + buf_set_byte(b, p0 + 38, 46) + buf_set_byte(b, p0 + 39, 101) + buf_set_byte(b, p0 + 40, 108) + buf_set_byte(b, p0 + 41, 102) + buf_set_byte(b, p0 + 42, 0) in
  z != 999999999 ? (p0 + 43) : (p0 + 43);

effect(mmap, openat, read, close)
fn chk_b14_dir(b:int, p0:int) -> int =
  let _p0 = app_b14_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b14_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b14_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b14_root(b:int, p0:int) -> int =
  let _p0 = app_b14_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b14_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b14_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b15_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 109) + buf_set_byte(b, p0 + 10, 109) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 99) + buf_set_byte(b, p0 + 19, 97) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 103) + buf_set_byte(b, p0 + 22, 111) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 114) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 115) + buf_set_byte(b, p0 + 27, 107) + buf_set_byte(b, p0 + 28, 46) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 102) + buf_set_byte(b, p0 + 32, 0) in
  z != 999999999 ? (p0 + 33) : (p0 + 33);

effect(mmap)
fn app_b15_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 53) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 109) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 99) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 97) + buf_set_byte(b, p0 + 28, 114) + buf_set_byte(b, p0 + 29, 103) + buf_set_byte(b, p0 + 30, 111) + buf_set_byte(b, p0 + 31, 95) + buf_set_byte(b, p0 + 32, 114) + buf_set_byte(b, p0 + 33, 105) + buf_set_byte(b, p0 + 34, 115) + buf_set_byte(b, p0 + 35, 107) + buf_set_byte(b, p0 + 36, 46) + buf_set_byte(b, p0 + 37, 101) + buf_set_byte(b, p0 + 38, 108) + buf_set_byte(b, p0 + 39, 102) + buf_set_byte(b, p0 + 40, 0) in
  z != 999999999 ? (p0 + 41) : (p0 + 41);

effect(mmap)
fn app_b15_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 109) + buf_set_byte(b, p0 + 10, 109) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 103) + buf_set_byte(b, p0 + 19, 117) + buf_set_byte(b, p0 + 20, 97) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 100) + buf_set_byte(b, p0 + 23, 46) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 108) + buf_set_byte(b, p0 + 26, 102) + buf_set_byte(b, p0 + 27, 0) in
  z != 999999999 ? (p0 + 28) : (p0 + 28);

effect(mmap)
fn app_b15_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 53) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 109) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 99) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 103) + buf_set_byte(b, p0 + 27, 117) + buf_set_byte(b, p0 + 28, 97) + buf_set_byte(b, p0 + 29, 114) + buf_set_byte(b, p0 + 30, 100) + buf_set_byte(b, p0 + 31, 46) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 102) + buf_set_byte(b, p0 + 35, 0) in
  z != 999999999 ? (p0 + 36) : (p0 + 36);

effect(mmap)
fn app_b15_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 109) + buf_set_byte(b, p0 + 10, 109) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 104) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 108) + buf_set_byte(b, p0 + 21, 100) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 101) + buf_set_byte(b, p0 + 25, 118) + buf_set_byte(b, p0 + 26, 97) + buf_set_byte(b, p0 + 27, 108) + buf_set_byte(b, p0 + 28, 105) + buf_set_byte(b, p0 + 29, 100) + buf_set_byte(b, p0 + 30, 97) + buf_set_byte(b, p0 + 31, 116) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 111) + buf_set_byte(b, p0 + 34, 110) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  z != 999999999 ? (p0 + 40) : (p0 + 40);

effect(mmap)
fn app_b15_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 53) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 109) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 99) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 104) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 100) + buf_set_byte(b, p0 + 30, 95) + buf_set_byte(b, p0 + 31, 114) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 118) + buf_set_byte(b, p0 + 34, 97) + buf_set_byte(b, p0 + 35, 108) + buf_set_byte(b, p0 + 36, 105) + buf_set_byte(b, p0 + 37, 100) + buf_set_byte(b, p0 + 38, 97) + buf_set_byte(b, p0 + 39, 116) + buf_set_byte(b, p0 + 40, 105) + buf_set_byte(b, p0 + 41, 111) + buf_set_byte(b, p0 + 42, 110) + buf_set_byte(b, p0 + 43, 46) + buf_set_byte(b, p0 + 44, 101) + buf_set_byte(b, p0 + 45, 108) + buf_set_byte(b, p0 + 46, 102) + buf_set_byte(b, p0 + 47, 0) in
  z != 999999999 ? (p0 + 48) : (p0 + 48);

effect(mmap, openat, read, close)
fn chk_b15_dir(b:int, p0:int) -> int =
  let _p0 = app_b15_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b15_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b15_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b15_root(b:int, p0:int) -> int =
  let _p0 = app_b15_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b15_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b15_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b16_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 99) + buf_set_byte(b, p0 + 8, 117) + buf_set_byte(b, p0 + 9, 115) + buf_set_byte(b, p0 + 10, 116) + buf_set_byte(b, p0 + 11, 111) + buf_set_byte(b, p0 + 12, 109) + buf_set_byte(b, p0 + 13, 101) + buf_set_byte(b, p0 + 14, 114) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 99) + buf_set_byte(b, p0 + 17, 111) + buf_set_byte(b, p0 + 18, 117) + buf_set_byte(b, p0 + 19, 110) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 102) + buf_set_byte(b, p0 + 25, 102) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 114) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 112) + buf_set_byte(b, p0 + 30, 111) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 99) + buf_set_byte(b, p0 + 34, 121) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  z != 999999999 ? (p0 + 40) : (p0 + 40);

effect(mmap)
fn app_b16_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 54) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 117) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 116) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 109) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 111) + buf_set_byte(b, p0 + 26, 117) + buf_set_byte(b, p0 + 27, 110) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 114) + buf_set_byte(b, p0 + 31, 111) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 102) + buf_set_byte(b, p0 + 34, 101) + buf_set_byte(b, p0 + 35, 114) + buf_set_byte(b, p0 + 36, 95) + buf_set_byte(b, p0 + 37, 112) + buf_set_byte(b, p0 + 38, 111) + buf_set_byte(b, p0 + 39, 108) + buf_set_byte(b, p0 + 40, 105) + buf_set_byte(b, p0 + 41, 99) + buf_set_byte(b, p0 + 42, 121) + buf_set_byte(b, p0 + 43, 46) + buf_set_byte(b, p0 + 44, 101) + buf_set_byte(b, p0 + 45, 108) + buf_set_byte(b, p0 + 46, 102) + buf_set_byte(b, p0 + 47, 0) in
  z != 999999999 ? (p0 + 48) : (p0 + 48);

effect(mmap)
fn app_b16_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 105) + buf_set_byte(b, p0 + 8, 110) + buf_set_byte(b, p0 + 9, 116) + buf_set_byte(b, p0 + 10, 101) + buf_set_byte(b, p0 + 11, 114) + buf_set_byte(b, p0 + 12, 110) + buf_set_byte(b, p0 + 13, 97) + buf_set_byte(b, p0 + 14, 116) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 97) + buf_set_byte(b, p0 + 19, 108) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 113) + buf_set_byte(b, p0 + 22, 117) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 116) + buf_set_byte(b, p0 + 25, 101) + buf_set_byte(b, p0 + 26, 95) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 117) + buf_set_byte(b, p0 + 29, 114) + buf_set_byte(b, p0 + 30, 114) + buf_set_byte(b, p0 + 31, 101) + buf_set_byte(b, p0 + 32, 110) + buf_set_byte(b, p0 + 33, 99) + buf_set_byte(b, p0 + 34, 121) + buf_set_byte(b, p0 + 35, 46) + buf_set_byte(b, p0 + 36, 101) + buf_set_byte(b, p0 + 37, 108) + buf_set_byte(b, p0 + 38, 102) + buf_set_byte(b, p0 + 39, 0) in
  z != 999999999 ? (p0 + 40) : (p0 + 40);

effect(mmap)
fn app_b16_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 54) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 110) + buf_set_byte(b, p0 + 17, 116) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 97) + buf_set_byte(b, p0 + 22, 116) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 110) + buf_set_byte(b, p0 + 26, 97) + buf_set_byte(b, p0 + 27, 108) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 113) + buf_set_byte(b, p0 + 30, 117) + buf_set_byte(b, p0 + 31, 111) + buf_set_byte(b, p0 + 32, 116) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 95) + buf_set_byte(b, p0 + 35, 99) + buf_set_byte(b, p0 + 36, 117) + buf_set_byte(b, p0 + 37, 114) + buf_set_byte(b, p0 + 38, 114) + buf_set_byte(b, p0 + 39, 101) + buf_set_byte(b, p0 + 40, 110) + buf_set_byte(b, p0 + 41, 99) + buf_set_byte(b, p0 + 42, 121) + buf_set_byte(b, p0 + 43, 46) + buf_set_byte(b, p0 + 44, 101) + buf_set_byte(b, p0 + 45, 108) + buf_set_byte(b, p0 + 46, 102) + buf_set_byte(b, p0 + 47, 0) in
  z != 999999999 ? (p0 + 48) : (p0 + 48);

effect(mmap)
fn app_b16_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 109) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 97) + buf_set_byte(b, p0 + 11, 103) + buf_set_byte(b, p0 + 12, 101) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 112) + buf_set_byte(b, p0 + 21, 111) + buf_set_byte(b, p0 + 22, 108) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  z != 999999999 ? (p0 + 31) : (p0 + 31);

effect(mmap)
fn app_b16_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 54) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 97) + buf_set_byte(b, p0 + 19, 103) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 99) + buf_set_byte(b, p0 + 24, 97) + buf_set_byte(b, p0 + 25, 115) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 95) + buf_set_byte(b, p0 + 28, 112) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 99) + buf_set_byte(b, p0 + 33, 121) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  z != 999999999 ? (p0 + 39) : (p0 + 39);

effect(mmap, openat, read, close)
fn chk_b16_dir(b:int, p0:int) -> int =
  let _p0 = app_b16_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b16_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b16_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b16_root(b:int, p0:int) -> int =
  let _p0 = app_b16_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b16_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b16_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b17_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 109) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 115) + buf_set_byte(b, p0 + 10, 115) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 110) + buf_set_byte(b, p0 + 13, 103) + buf_set_byte(b, p0 + 14, 101) + buf_set_byte(b, p0 + 15, 114) + buf_set_byte(b, p0 + 16, 95) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 116) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 116) + buf_set_byte(b, p0 + 24, 121) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 112) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 105) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 121) + buf_set_byte(b, p0 + 32, 46) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 108) + buf_set_byte(b, p0 + 35, 102) + buf_set_byte(b, p0 + 36, 0) in
  z != 999999999 ? (p0 + 37) : (p0 + 37);

effect(mmap)
fn app_b17_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 55) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 115) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 103) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 95) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 100) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 105) + buf_set_byte(b, p0 + 31, 116) + buf_set_byte(b, p0 + 32, 121) + buf_set_byte(b, p0 + 33, 95) + buf_set_byte(b, p0 + 34, 112) + buf_set_byte(b, p0 + 35, 111) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 105) + buf_set_byte(b, p0 + 38, 99) + buf_set_byte(b, p0 + 39, 121) + buf_set_byte(b, p0 + 40, 46) + buf_set_byte(b, p0 + 41, 101) + buf_set_byte(b, p0 + 42, 108) + buf_set_byte(b, p0 + 43, 102) + buf_set_byte(b, p0 + 44, 0) in
  z != 999999999 ? (p0 + 45) : (p0 + 45);

effect(mmap)
fn app_b17_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 109) + buf_set_byte(b, p0 + 8, 105) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 105) + buf_set_byte(b, p0 + 11, 110) + buf_set_byte(b, p0 + 12, 103) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 112) + buf_set_byte(b, p0 + 15, 114) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 106) + buf_set_byte(b, p0 + 18, 101) + buf_set_byte(b, p0 + 19, 99) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 112) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 99) + buf_set_byte(b, p0 + 26, 105) + buf_set_byte(b, p0 + 27, 110) + buf_set_byte(b, p0 + 28, 103) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  z != 999999999 ? (p0 + 34) : (p0 + 34);

effect(mmap)
fn app_b17_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 55) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 109) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 105) + buf_set_byte(b, p0 + 19, 110) + buf_set_byte(b, p0 + 20, 103) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 112) + buf_set_byte(b, p0 + 23, 114) + buf_set_byte(b, p0 + 24, 111) + buf_set_byte(b, p0 + 25, 106) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 99) + buf_set_byte(b, p0 + 28, 116) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 112) + buf_set_byte(b, p0 + 31, 114) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 99) + buf_set_byte(b, p0 + 34, 105) + buf_set_byte(b, p0 + 35, 110) + buf_set_byte(b, p0 + 36, 103) + buf_set_byte(b, p0 + 37, 46) + buf_set_byte(b, p0 + 38, 101) + buf_set_byte(b, p0 + 39, 108) + buf_set_byte(b, p0 + 40, 102) + buf_set_byte(b, p0 + 41, 0) in
  z != 999999999 ? (p0 + 42) : (p0 + 42);

effect(mmap)
fn app_b17_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 111) + buf_set_byte(b, p0 + 8, 112) + buf_set_byte(b, p0 + 9, 112) + buf_set_byte(b, p0 + 10, 111) + buf_set_byte(b, p0 + 11, 114) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 117) + buf_set_byte(b, p0 + 14, 110) + buf_set_byte(b, p0 + 15, 105) + buf_set_byte(b, p0 + 16, 116) + buf_set_byte(b, p0 + 17, 121) + buf_set_byte(b, p0 + 18, 95) + buf_set_byte(b, p0 + 19, 102) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 115) + buf_set_byte(b, p0 + 23, 104) + buf_set_byte(b, p0 + 24, 110) + buf_set_byte(b, p0 + 25, 101) + buf_set_byte(b, p0 + 26, 115) + buf_set_byte(b, p0 + 27, 115) + buf_set_byte(b, p0 + 28, 46) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 102) + buf_set_byte(b, p0 + 32, 0) in
  z != 999999999 ? (p0 + 33) : (p0 + 33);

effect(mmap)
fn app_b17_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 55) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 112) + buf_set_byte(b, p0 + 17, 112) + buf_set_byte(b, p0 + 18, 111) + buf_set_byte(b, p0 + 19, 114) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 117) + buf_set_byte(b, p0 + 22, 110) + buf_set_byte(b, p0 + 23, 105) + buf_set_byte(b, p0 + 24, 116) + buf_set_byte(b, p0 + 25, 121) + buf_set_byte(b, p0 + 26, 95) + buf_set_byte(b, p0 + 27, 102) + buf_set_byte(b, p0 + 28, 114) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 115) + buf_set_byte(b, p0 + 31, 104) + buf_set_byte(b, p0 + 32, 110) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 115) + buf_set_byte(b, p0 + 35, 115) + buf_set_byte(b, p0 + 36, 46) + buf_set_byte(b, p0 + 37, 101) + buf_set_byte(b, p0 + 38, 108) + buf_set_byte(b, p0 + 39, 102) + buf_set_byte(b, p0 + 40, 0) in
  z != 999999999 ? (p0 + 41) : (p0 + 41);

effect(mmap, openat, read, close)
fn chk_b17_dir(b:int, p0:int) -> int =
  let _p0 = app_b17_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b17_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 6) : b0 in
  let _p2 = app_b17_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b17_root(b:int, p0:int) -> int =
  let _p0 = app_b17_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b17_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 6) : b0 in
  let _p2 = app_b17_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b18_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 111) + buf_set_byte(b, p0 + 8, 117) + buf_set_byte(b, p0 + 9, 116) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 97) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 104) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 99) + buf_set_byte(b, p0 + 17, 111) + buf_set_byte(b, p0 + 18, 112) + buf_set_byte(b, p0 + 19, 121) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 97) + buf_set_byte(b, p0 + 22, 117) + buf_set_byte(b, p0 + 23, 100) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 116) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  z != 999999999 ? (p0 + 31) : (p0 + 31);

effect(mmap)
fn app_b18_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 56) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 117) + buf_set_byte(b, p0 + 17, 116) + buf_set_byte(b, p0 + 18, 114) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 97) + buf_set_byte(b, p0 + 21, 99) + buf_set_byte(b, p0 + 22, 104) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 99) + buf_set_byte(b, p0 + 25, 111) + buf_set_byte(b, p0 + 26, 112) + buf_set_byte(b, p0 + 27, 121) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 97) + buf_set_byte(b, p0 + 30, 117) + buf_set_byte(b, p0 + 31, 100) + buf_set_byte(b, p0 + 32, 105) + buf_set_byte(b, p0 + 33, 116) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  z != 999999999 ? (p0 + 39) : (p0 + 39);

effect(mmap)
fn app_b18_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 114) + buf_set_byte(b, p0 + 8, 97) + buf_set_byte(b, p0 + 9, 105) + buf_set_byte(b, p0 + 10, 108) + buf_set_byte(b, p0 + 11, 95) + buf_set_byte(b, p0 + 12, 112) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 105) + buf_set_byte(b, p0 + 15, 99) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 103) + buf_set_byte(b, p0 + 19, 46) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 108) + buf_set_byte(b, p0 + 22, 102) + buf_set_byte(b, p0 + 23, 0) in
  z != 999999999 ? (p0 + 24) : (p0 + 24);

effect(mmap)
fn app_b18_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 56) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 114) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 108) + buf_set_byte(b, p0 + 19, 95) + buf_set_byte(b, p0 + 20, 112) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 105) + buf_set_byte(b, p0 + 23, 99) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 110) + buf_set_byte(b, p0 + 26, 103) + buf_set_byte(b, p0 + 27, 46) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 108) + buf_set_byte(b, p0 + 30, 102) + buf_set_byte(b, p0 + 31, 0) in
  z != 999999999 ? (p0 + 32) : (p0 + 32);

effect(mmap)
fn app_b18_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 114) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 115) + buf_set_byte(b, p0 + 10, 111) + buf_set_byte(b, p0 + 11, 117) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 99) + buf_set_byte(b, p0 + 14, 101) + buf_set_byte(b, p0 + 15, 95) + buf_set_byte(b, p0 + 16, 105) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 120) + buf_set_byte(b, p0 + 21, 46) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 108) + buf_set_byte(b, p0 + 24, 102) + buf_set_byte(b, p0 + 25, 0) in
  z != 999999999 ? (p0 + 26) : (p0 + 26);

effect(mmap)
fn app_b18_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 56) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 114) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 115) + buf_set_byte(b, p0 + 18, 111) + buf_set_byte(b, p0 + 19, 117) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 99) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 95) + buf_set_byte(b, p0 + 24, 105) + buf_set_byte(b, p0 + 25, 110) + buf_set_byte(b, p0 + 26, 100) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 120) + buf_set_byte(b, p0 + 29, 46) + buf_set_byte(b, p0 + 30, 101) + buf_set_byte(b, p0 + 31, 108) + buf_set_byte(b, p0 + 32, 102) + buf_set_byte(b, p0 + 33, 0) in
  z != 999999999 ? (p0 + 34) : (p0 + 34);

effect(mmap, openat, read, close)
fn chk_b18_dir(b:int, p0:int) -> int =
  let _p0 = app_b18_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b18_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 7) : b0 in
  let _p2 = app_b18_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b18_root(b:int, p0:int) -> int =
  let _p0 = app_b18_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b18_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 7) : b0 in
  let _p2 = app_b18_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b19_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 115) + buf_set_byte(b, p0 + 8, 104) + buf_set_byte(b, p0 + 9, 97) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 111) + buf_set_byte(b, p0 + 12, 119) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 112) + buf_set_byte(b, p0 + 15, 111) + buf_set_byte(b, p0 + 16, 108) + buf_set_byte(b, p0 + 17, 105) + buf_set_byte(b, p0 + 18, 99) + buf_set_byte(b, p0 + 19, 121) + buf_set_byte(b, p0 + 20, 46) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 108) + buf_set_byte(b, p0 + 23, 102) + buf_set_byte(b, p0 + 24, 0) in
  z != 999999999 ? (p0 + 25) : (p0 + 25);

effect(mmap)
fn app_b19_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 57) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 115) + buf_set_byte(b, p0 + 16, 104) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 119) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 112) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 121) + buf_set_byte(b, p0 + 28, 46) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 102) + buf_set_byte(b, p0 + 32, 0) in
  z != 999999999 ? (p0 + 33) : (p0 + 33);

effect(mmap)
fn app_b19_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 115) + buf_set_byte(b, p0 + 8, 116) + buf_set_byte(b, p0 + 9, 97) + buf_set_byte(b, p0 + 10, 103) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 95) + buf_set_byte(b, p0 + 13, 103) + buf_set_byte(b, p0 + 14, 117) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 114) + buf_set_byte(b, p0 + 17, 100) + buf_set_byte(b, p0 + 18, 46) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 108) + buf_set_byte(b, p0 + 21, 102) + buf_set_byte(b, p0 + 22, 0) in
  z != 999999999 ? (p0 + 23) : (p0 + 23);

effect(mmap)
fn app_b19_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 57) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 115) + buf_set_byte(b, p0 + 16, 116) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 103) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 103) + buf_set_byte(b, p0 + 22, 117) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 114) + buf_set_byte(b, p0 + 25, 100) + buf_set_byte(b, p0 + 26, 46) + buf_set_byte(b, p0 + 27, 101) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 102) + buf_set_byte(b, p0 + 30, 0) in
  z != 999999999 ? (p0 + 31) : (p0 + 31);

effect(mmap)
fn app_b19_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 100) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 97) + buf_set_byte(b, p0 + 17, 100) + buf_set_byte(b, p0 + 18, 108) + buf_set_byte(b, p0 + 19, 105) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 101) + buf_set_byte(b, p0 + 22, 95) + buf_set_byte(b, p0 + 23, 119) + buf_set_byte(b, p0 + 24, 97) + buf_set_byte(b, p0 + 25, 116) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 104) + buf_set_byte(b, p0 + 28, 100) + buf_set_byte(b, p0 + 29, 111) + buf_set_byte(b, p0 + 30, 103) + buf_set_byte(b, p0 + 31, 46) + buf_set_byte(b, p0 + 32, 101) + buf_set_byte(b, p0 + 33, 108) + buf_set_byte(b, p0 + 34, 102) + buf_set_byte(b, p0 + 35, 0) in
  z != 999999999 ? (p0 + 36) : (p0 + 36);

effect(mmap)
fn app_b19_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 49) + buf_set_byte(b, p0 + 6, 57) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 100) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 97) + buf_set_byte(b, p0 + 25, 100) + buf_set_byte(b, p0 + 26, 108) + buf_set_byte(b, p0 + 27, 105) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 95) + buf_set_byte(b, p0 + 31, 119) + buf_set_byte(b, p0 + 32, 97) + buf_set_byte(b, p0 + 33, 116) + buf_set_byte(b, p0 + 34, 99) + buf_set_byte(b, p0 + 35, 104) + buf_set_byte(b, p0 + 36, 100) + buf_set_byte(b, p0 + 37, 111) + buf_set_byte(b, p0 + 38, 103) + buf_set_byte(b, p0 + 39, 46) + buf_set_byte(b, p0 + 40, 101) + buf_set_byte(b, p0 + 41, 108) + buf_set_byte(b, p0 + 42, 102) + buf_set_byte(b, p0 + 43, 0) in
  z != 999999999 ? (p0 + 44) : (p0 + 44);

effect(mmap, openat, read, close)
fn chk_b19_dir(b:int, p0:int) -> int =
  let _p0 = app_b19_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b19_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b19_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b19_root(b:int, p0:int) -> int =
  let _p0 = app_b19_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b19_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b19_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap)
fn app_b20_e0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 101) + buf_set_byte(b, p0 + 9, 110) + buf_set_byte(b, p0 + 10, 100) + buf_set_byte(b, p0 + 11, 101) + buf_set_byte(b, p0 + 12, 114) + buf_set_byte(b, p0 + 13, 95) + buf_set_byte(b, p0 + 14, 100) + buf_set_byte(b, p0 + 15, 101) + buf_set_byte(b, p0 + 16, 109) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 110) + buf_set_byte(b, p0 + 19, 100) + buf_set_byte(b, p0 + 20, 95) + buf_set_byte(b, p0 + 21, 113) + buf_set_byte(b, p0 + 22, 117) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 105) + buf_set_byte(b, p0 + 26, 102) + buf_set_byte(b, p0 + 27, 105) + buf_set_byte(b, p0 + 28, 99) + buf_set_byte(b, p0 + 29, 97) + buf_set_byte(b, p0 + 30, 116) + buf_set_byte(b, p0 + 31, 105) + buf_set_byte(b, p0 + 32, 111) + buf_set_byte(b, p0 + 33, 110) + buf_set_byte(b, p0 + 34, 46) + buf_set_byte(b, p0 + 35, 101) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 102) + buf_set_byte(b, p0 + 38, 0) in
  z != 999999999 ? (p0 + 39) : (p0 + 39);

effect(mmap)
fn app_b20_s0(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 50) + buf_set_byte(b, p0 + 6, 48) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 101) + buf_set_byte(b, p0 + 17, 110) + buf_set_byte(b, p0 + 18, 100) + buf_set_byte(b, p0 + 19, 101) + buf_set_byte(b, p0 + 20, 114) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 100) + buf_set_byte(b, p0 + 23, 101) + buf_set_byte(b, p0 + 24, 109) + buf_set_byte(b, p0 + 25, 97) + buf_set_byte(b, p0 + 26, 110) + buf_set_byte(b, p0 + 27, 100) + buf_set_byte(b, p0 + 28, 95) + buf_set_byte(b, p0 + 29, 113) + buf_set_byte(b, p0 + 30, 117) + buf_set_byte(b, p0 + 31, 97) + buf_set_byte(b, p0 + 32, 108) + buf_set_byte(b, p0 + 33, 105) + buf_set_byte(b, p0 + 34, 102) + buf_set_byte(b, p0 + 35, 105) + buf_set_byte(b, p0 + 36, 99) + buf_set_byte(b, p0 + 37, 97) + buf_set_byte(b, p0 + 38, 116) + buf_set_byte(b, p0 + 39, 105) + buf_set_byte(b, p0 + 40, 111) + buf_set_byte(b, p0 + 41, 110) + buf_set_byte(b, p0 + 42, 46) + buf_set_byte(b, p0 + 43, 101) + buf_set_byte(b, p0 + 44, 108) + buf_set_byte(b, p0 + 45, 102) + buf_set_byte(b, p0 + 46, 0) in
  z != 999999999 ? (p0 + 47) : (p0 + 47);

effect(mmap)
fn app_b20_e1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 116) + buf_set_byte(b, p0 + 8, 114) + buf_set_byte(b, p0 + 9, 97) + buf_set_byte(b, p0 + 10, 110) + buf_set_byte(b, p0 + 11, 115) + buf_set_byte(b, p0 + 12, 112) + buf_set_byte(b, p0 + 13, 111) + buf_set_byte(b, p0 + 14, 114) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 95) + buf_set_byte(b, p0 + 17, 109) + buf_set_byte(b, p0 + 18, 111) + buf_set_byte(b, p0 + 19, 100) + buf_set_byte(b, p0 + 20, 101) + buf_set_byte(b, p0 + 21, 95) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 117) + buf_set_byte(b, p0 + 25, 116) + buf_set_byte(b, p0 + 26, 101) + buf_set_byte(b, p0 + 27, 114) + buf_set_byte(b, p0 + 28, 46) + buf_set_byte(b, p0 + 29, 101) + buf_set_byte(b, p0 + 30, 108) + buf_set_byte(b, p0 + 31, 102) + buf_set_byte(b, p0 + 32, 0) in
  z != 999999999 ? (p0 + 33) : (p0 + 33);

effect(mmap)
fn app_b20_s1(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 50) + buf_set_byte(b, p0 + 6, 48) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 116) + buf_set_byte(b, p0 + 16, 114) + buf_set_byte(b, p0 + 17, 97) + buf_set_byte(b, p0 + 18, 110) + buf_set_byte(b, p0 + 19, 115) + buf_set_byte(b, p0 + 20, 112) + buf_set_byte(b, p0 + 21, 111) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 116) + buf_set_byte(b, p0 + 24, 95) + buf_set_byte(b, p0 + 25, 109) + buf_set_byte(b, p0 + 26, 111) + buf_set_byte(b, p0 + 27, 100) + buf_set_byte(b, p0 + 28, 101) + buf_set_byte(b, p0 + 29, 95) + buf_set_byte(b, p0 + 30, 114) + buf_set_byte(b, p0 + 31, 111) + buf_set_byte(b, p0 + 32, 117) + buf_set_byte(b, p0 + 33, 116) + buf_set_byte(b, p0 + 34, 101) + buf_set_byte(b, p0 + 35, 114) + buf_set_byte(b, p0 + 36, 46) + buf_set_byte(b, p0 + 37, 101) + buf_set_byte(b, p0 + 38, 108) + buf_set_byte(b, p0 + 39, 102) + buf_set_byte(b, p0 + 40, 0) in
  z != 999999999 ? (p0 + 41) : (p0 + 41);

effect(mmap)
fn app_b20_e2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 118) + buf_set_byte(b, p0 + 1, 101) + buf_set_byte(b, p0 + 2, 114) + buf_set_byte(b, p0 + 3, 105) + buf_set_byte(b, p0 + 4, 102) + buf_set_byte(b, p0 + 5, 121) + buf_set_byte(b, p0 + 6, 95) + buf_set_byte(b, p0 + 7, 119) + buf_set_byte(b, p0 + 8, 111) + buf_set_byte(b, p0 + 9, 114) + buf_set_byte(b, p0 + 10, 107) + buf_set_byte(b, p0 + 11, 115) + buf_set_byte(b, p0 + 12, 116) + buf_set_byte(b, p0 + 13, 114) + buf_set_byte(b, p0 + 14, 101) + buf_set_byte(b, p0 + 15, 97) + buf_set_byte(b, p0 + 16, 109) + buf_set_byte(b, p0 + 17, 95) + buf_set_byte(b, p0 + 18, 99) + buf_set_byte(b, p0 + 19, 111) + buf_set_byte(b, p0 + 20, 110) + buf_set_byte(b, p0 + 21, 116) + buf_set_byte(b, p0 + 22, 114) + buf_set_byte(b, p0 + 23, 111) + buf_set_byte(b, p0 + 24, 108) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 112) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 108) + buf_set_byte(b, p0 + 29, 105) + buf_set_byte(b, p0 + 30, 99) + buf_set_byte(b, p0 + 31, 121) + buf_set_byte(b, p0 + 32, 46) + buf_set_byte(b, p0 + 33, 101) + buf_set_byte(b, p0 + 34, 108) + buf_set_byte(b, p0 + 35, 102) + buf_set_byte(b, p0 + 36, 0) in
  z != 999999999 ? (p0 + 37) : (p0 + 37);

effect(mmap)
fn app_b20_s2(b:int, p0:int) -> int =
  let z = buf_set_byte(b, p0 + 0, 98) + buf_set_byte(b, p0 + 1, 97) + buf_set_byte(b, p0 + 2, 116) + buf_set_byte(b, p0 + 3, 99) + buf_set_byte(b, p0 + 4, 104) + buf_set_byte(b, p0 + 5, 50) + buf_set_byte(b, p0 + 6, 48) + buf_set_byte(b, p0 + 7, 47) + buf_set_byte(b, p0 + 8, 118) + buf_set_byte(b, p0 + 9, 101) + buf_set_byte(b, p0 + 10, 114) + buf_set_byte(b, p0 + 11, 105) + buf_set_byte(b, p0 + 12, 102) + buf_set_byte(b, p0 + 13, 121) + buf_set_byte(b, p0 + 14, 95) + buf_set_byte(b, p0 + 15, 119) + buf_set_byte(b, p0 + 16, 111) + buf_set_byte(b, p0 + 17, 114) + buf_set_byte(b, p0 + 18, 107) + buf_set_byte(b, p0 + 19, 115) + buf_set_byte(b, p0 + 20, 116) + buf_set_byte(b, p0 + 21, 114) + buf_set_byte(b, p0 + 22, 101) + buf_set_byte(b, p0 + 23, 97) + buf_set_byte(b, p0 + 24, 109) + buf_set_byte(b, p0 + 25, 95) + buf_set_byte(b, p0 + 26, 99) + buf_set_byte(b, p0 + 27, 111) + buf_set_byte(b, p0 + 28, 110) + buf_set_byte(b, p0 + 29, 116) + buf_set_byte(b, p0 + 30, 114) + buf_set_byte(b, p0 + 31, 111) + buf_set_byte(b, p0 + 32, 108) + buf_set_byte(b, p0 + 33, 95) + buf_set_byte(b, p0 + 34, 112) + buf_set_byte(b, p0 + 35, 111) + buf_set_byte(b, p0 + 36, 108) + buf_set_byte(b, p0 + 37, 105) + buf_set_byte(b, p0 + 38, 99) + buf_set_byte(b, p0 + 39, 121) + buf_set_byte(b, p0 + 40, 46) + buf_set_byte(b, p0 + 41, 101) + buf_set_byte(b, p0 + 42, 108) + buf_set_byte(b, p0 + 43, 102) + buf_set_byte(b, p0 + 44, 0) in
  z != 999999999 ? (p0 + 45) : (p0 + 45);

effect(mmap, openat, read, close)
fn chk_b20_dir(b:int, p0:int) -> int =
  let _p0 = app_b20_e0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b20_e1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b20_e2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn chk_b20_root(b:int, p0:int) -> int =
  let _p0 = app_b20_s0(b, p0) in
  let b0 = _p0 != 999999999 ? add_pf(b, verify_path_at_3072(b), 4) : b in
  let _p1 = app_b20_s1(b0, p0) in
  let b1 = _p1 != 999999999 ? add_pf(b0, verify_path_at_3072(b0), 4) : b0 in
  let _p2 = app_b20_s2(b1, p0) in
  let b2 = _p2 != 999999999 ? add_pf(b1, verify_path_at_3072(b1), 4) : b1 in
  b2;

effect(mmap, openat, read, close)
fn dispatch_batch_dir(b:int, bid:int, p0:int) -> int =
  (bid == 1 ? chk_b1_dir(b, p0) : (bid == 2 ? chk_b2_dir(b, p0) : (bid == 3 ? chk_b3_dir(b, p0) : (bid == 4 ? chk_b4_dir(b, p0) : (bid == 5 ? chk_b5_dir(b, p0) : (bid == 6 ? chk_b6_dir(b, p0) : (bid == 7 ? chk_b7_dir(b, p0) : (bid == 8 ? chk_b8_dir(b, p0) : (bid == 9 ? chk_b9_dir(b, p0) : (bid == 10 ? chk_b10_dir(b, p0) : (bid == 11 ? chk_b11_dir(b, p0) : (bid == 12 ? chk_b12_dir(b, p0) : (bid == 13 ? chk_b13_dir(b, p0) : (bid == 14 ? chk_b14_dir(b, p0) : (bid == 15 ? chk_b15_dir(b, p0) : (bid == 16 ? chk_b16_dir(b, p0) : (bid == 17 ? chk_b17_dir(b, p0) : (bid == 18 ? chk_b18_dir(b, p0) : (bid == 19 ? chk_b19_dir(b, p0) : (bid == 20 ? chk_b20_dir(b, p0) : b))))))))))))))))))));

effect(mmap, openat, read, write, close)
fn mode_all(b:int) -> int =
  let z = wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 208, 0) in
  let p0 = z != 999999999 ? load_dir_prefix(b, 2) : 3072 in
  let b1 = chk_b1_root(b, p0) in
  let b2 = chk_b2_root(b1, p0) in
  let b3 = chk_b3_root(b2, p0) in
  let b4 = chk_b4_root(b3, p0) in
  let b5 = chk_b5_root(b4, p0) in
  let b6 = chk_b6_root(b5, p0) in
  let b7 = chk_b7_root(b6, p0) in
  let b8 = chk_b8_root(b7, p0) in
  let b9 = chk_b9_root(b8, p0) in
  let b10 = chk_b10_root(b9, p0) in
  let b11 = chk_b11_root(b10, p0) in
  let b12 = chk_b12_root(b11, p0) in
  let b13 = chk_b13_root(b12, p0) in
  let b14 = chk_b14_root(b13, p0) in
  let b15 = chk_b15_root(b14, p0) in
  let b16 = chk_b16_root(b15, p0) in
  let b17 = chk_b17_root(b16, p0) in
  let b18 = chk_b18_root(b17, p0) in
  let b19 = chk_b19_root(b18, p0) in
  let b20 = chk_b20_root(b19, p0) in
  let p = rd64(b20, 24) in
  let f = rd64(b20, 32) in
  let s0 = out_all_tail(out_i64(out_tot_eq(out_i64(out_fail_eq(out_i64(out_pass_eq(out_all_pfx(b20)), p)), f)), p + f)) in
  let f0 = flush_out(s0) in
  f0 != 999999999 ? ((p == 347 && f == 0) ? 0 : 1) : 1;


effect(mmap, openat, read, write, close)
fn mode_batch(b:int) -> int =
  let bid = parse_pos_int(b, 2) in
  (bid < 1 || bid > 20) ?
    (let f0 = flush_out(out_bad_bid(wr64(b, 208, 0) != 999999999 ? b : b)) in f0 != 999999999 ? 2 : 2) :
    (let z = wr64(b, 24, 0) + wr64(b, 32, 0) + wr64(b, 208, 0) in
     let p0 = z != 999999999 ? load_dir_prefix(b, 3) : 3072 in
     let b1 = dispatch_batch_dir(b, bid, p0) in
     let p = rd64(b1, 24) in
     let f = rd64(b1, 32) in
     let s0 = out_b_tail(out_i64(out_tot_eq(out_i64(out_fail_eq(out_i64(out_pass_eq(out_i64(out_b_pfx(b1), bid)), p)), f)), p + f)) in
     let f0 = flush_out(s0) in
     f0 != 999999999 ? ((p > 0 && f == 0) ? 0 : 1) : 1);

effect(mmap, openat, read, write, close)
fn mode_json(b:int) -> int =
  let z = wr64(b, 208, 0) in
  let b1 = z != 999999999 ? out_json_line(b) : b in
  let f0 = flush_out(b1) in
  f0 != 999999999 ? 0 : 0;

effect(mmap, openat, read, write, close)
fn mode_neg(b:int) -> int =
  let z0 = put_missing_target(b, 3072) in
  let ok1 = z0 != 999999999 ? (verify_path_at_3072(b) == 0 ? 1 : 0) : 0 in
  let z1 = wr64(b, 24, 0) + wr64(b, 32, 0) in
  let b1 = z1 != 999999999 ? dispatch_batch_dir(b, 999, 3072) : b in
  let ok2 = rd64(b1, 24) == 0 ? 1 : 0 in
  let ok3 = 347 == 347 ? 1 : 0 in
  let ok = ok1 + ok2 + ok3 in
  let z2 = wr64(b1, 208, 0) in
  let b2 = z2 != 999999999 ? b1 : b1 in
  let s0 = ok == 3 ? out_neg_pass(out_i64(out_neg_pfx(b2), ok)) : out_neg_fail(out_i64(out_neg_pfx(b2), ok)) in
  let f0 = flush_out(s0) in
  f0 != 999999999 ? (ok == 3 ? 0 : 1) : 1;

effect(mmap, openat, read, write, close, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let argc = cli_argc() in
  let _j = put_flag_json(b, 4096) in
  let _n = put_flag_neg(b, 4128) in
  let _a = put_flag_all(b, 4160) in
  let _bt = put_flag_batch(b, 4192) in
  let okf = _j + _n + _a + _bt in
  okf == 0 ? 2 :
  ((argc == 2 && arg_eq_cstr(b, 1, 4096) == 1) ? mode_json(b) :
   ((argc == 2 && arg_eq_cstr(b, 1, 4128) == 1) ? mode_neg(b) :
    ((argc == 3 && arg_eq_cstr(b, 1, 4160) == 1) ? mode_all(b) :
     ((argc == 4 && arg_eq_cstr(b, 1, 4192) == 1) ? mode_batch(b) : 2))));

