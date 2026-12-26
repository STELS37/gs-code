// Pure-GS zero-libc replacement for integration/agentic-arena/gs_arena_dedup_scanner.c

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255);

effect(mmap)
fn wr16(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255);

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
fn sha_emit_raw(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let p = 1600 + i * 4 in
  let z =
    buf_set_byte(b, p, (w >> 24) & 255) + buf_set_byte(b, p + 1, (w >> 16) & 255) +
    buf_set_byte(b, p + 2, (w >> 8) & 255) + buf_set_byte(b, p + 3, w & 255) in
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
  let b6 = iterate(sha_emit_raw, 8, b5) in
  iterate(sha_emit_hex, 8, b6);

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let src = rd64(b, 1840) in
  let dst = rd64(b, 1848) in
  buf_set_byte(b, dst + i, buf_byte(b, src + i)) != 999999999 ? b : b;

effect(mmap)
fn copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  n <= 0 ? b : (
    let z = wr64(b, 1840, src) + wr64(b, 1848, dst) in
    z != 999999999 ? iterate(copy_bytes_step, n, b) : b
  );

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 1816) != 0 ? b : (
    let ai = rd64(b, 1800) in
    let dst = rd64(b, 1824) in
    let c = cli_argv_byte(ai, i) in
    c <= 0 ? (
      let z = buf_set_byte(b, dst + i, 0) + wr64(b, 1808, i) + wr64(b, 1816, 1) in
      z != 999999999 ? b : b
    ) : (
      let z = buf_set_byte(b, dst + i, c) + wr64(b, 1808, i + 1) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, ai:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 1800, ai) + wr64(b, 1808, 0) + wr64(b, 1816, 0) + wr64(b, 1824, dst) in
  let b1 = z != 999999999 ? iterate(copy_argv_step, maxn, b) : b in
  let ln = rd64(b1, 1808) in
  let z2 = buf_set_byte(b1, dst + ln, 0) in
  z2 != 999999999 ? b1 : b1;

effect(mmap)
fn cmp_step(b:int, i:int) -> int =
  let a = rd64(b, 1864) in
  let bb = rd64(b, 1872) in
  buf_byte(b, a + i) != buf_byte(b, bb + i) ? (wr64(b, 1880, 0) != 999999999 ? b : b) : b;

effect(mmap)
fn cmp_buf_eq(b:int, a:int, bb:int, n:int) -> int =
  let z = wr64(b, 1864, a) + wr64(b, 1872, bb) + wr64(b, 1880, 1) in
  let b1 = z != 999999999 ? iterate(cmp_step, n, b) : b in
  rd64(b1, 1880);

effect(mmap)
fn is_zero_step(b:int, i:int) -> int =
  let a = rd64(b, 1864) in
  buf_byte(b, a + i) != 0 ? (wr64(b, 1880, 0) != 999999999 ? b : b) : b;

effect(mmap)
fn is_all_zero(b:int, a:int, n:int) -> int =
  let z = wr64(b, 1864, a) + wr64(b, 1880, 1) in
  let b1 = z != 999999999 ? iterate(is_zero_step, n, b) : b in
  rd64(b1, 1880);

effect(mmap)
fn u64_dec_step(b:int, i:int) -> int =
  let v = rd64(b, 1888) in
  let pos = rd64(b, 1896) in
  v == 0 ? b : (
    let np = pos - 1 in
    let d = v - (v / 10) * 10 in
    let z = buf_set_byte(b, 4608 + np, 48 + d) + wr64(b, 1888, v / 10) + wr64(b, 1896, np) in
    z != 999999999 ? b : b
  );

effect(mmap, write)
fn write_u64_dec(b:int, fd:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 4608, 48) in
    z != 999999999 ? sys_write(fd, b + 4608, 1) : 0
  ) : (
    let z = wr64(b, 1888, v) + wr64(b, 1896, 32) in
    let b1 = z != 999999999 ? iterate(u64_dec_step, 24, b) : b in
    let pos = rd64(b1, 1896) in
    sys_write(fd, b1 + 4608 + pos, 32 - pos)
  );

effect(mmap)
fn zero_stat_step(b:int, i:int) -> int =
  buf_set_byte(b, 4096 + i, 0) != 999999999 ? b : b;

effect(mmap, read)
fn read_fd_step(b:int, i:int) -> int =
  let done = rd64(b, 1912) in
  done != 0 ? b : (
    let pos = rd64(b, 1920) in
    let cap = rd64(b, 1928) in
    pos >= cap + 1 ? (wr64(b, 1912, 2) != 999999999 ? b : b) : (
      let rem = (cap + 1) - pos in
      let chunk = rem < 65536 ? rem : 65536 in
      let r = sys_read(rd64(b, 1904), b + rd64(b, 1936) + pos, chunk) in
      r < 0 ? (wr64(b, 1912, 3) != 999999999 ? b : b) :
      r == 0 ? (wr64(b, 1912, 1) != 999999999 ? b : b) : (
        wr64(b, 1920, pos + r) != 999999999 ? b : b
      )
    )
  );

// Reads regular file at path_off into dst_off with max cap bytes.
// Result code in slot 1944: 0=ok, -1=empty, -2=open/symlink, -3=fstat, -4=not_reg, -5=too_large, -6=read_err
// File length in slot 1920.
effect(mmap, openat, fstat, read, close)
fn read_regular_file(b:int, path_off:int, dst_off:int, cap:int) -> int =
  buf_byte(b, path_off) == 0 ? (wr64(b, 1944, 0 - 1) != 999999999 ? b : b) : (
    // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 0 | 0x20000 | 0x80000 = 655360
    let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
    fd < 0 ? (wr64(b, 1944, 0 - 2) != 999999999 ? b : b) : (
      let b0 = iterate(zero_stat_step, 256, b) in
      let fs = sys_fstat(fd, b0 + 4096) in
      fs < 0 ? (
        let c = sys_close(fd) in
        let z = c != 999999999 ? wr64(b0, 1944, 0 - 3) : 0 in
        z != 999999999 ? b0 : b0
      ) : (
        let mode = rd32(b0, 4096 + 24) in
        (mode & 61440) != 32768 ? (
          let c = sys_close(fd) in
          let z = c != 999999999 ? wr64(b0, 1944, 0 - 4) : 0 in
          z != 999999999 ? b0 : b0
        ) : (
          let st_sz = rd64(b0, 4096 + 48) in
          st_sz > cap ? (
            let c = sys_close(fd) in
            let z = c != 999999999 ? wr64(b0, 1944, 0 - 5) : 0 in
            z != 999999999 ? b0 : b0
          ) : (
            let z1 = wr64(b0, 1904, fd) + wr64(b0, 1912, 0) + wr64(b0, 1920, 0) + wr64(b0, 1928, cap) + wr64(b0, 1936, dst_off) in
            let b1 = z1 != 999999999 ? iterate(read_fd_step, 128, b0) : b0 in
            let c = sys_close(fd) in
            let st = rd64(b1, 1912) in
            let tot = rd64(b1, 1920) in
            let rc = st == 3 ? (0 - 6) : ((st == 2 || tot > cap) ? (0 - 5) : 0) in
            let z2 = c != 999999999 ? wr64(b1, 1944, rc) : 0 in
            z2 != 999999999 ? b1 : b1
          )
        )
      )
    )
  );

effect(mmap, write)
fn fail_usage(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 85) + buf_set_byte(b, 5242885, 83) + buf_set_byte(b, 5242886, 65) + buf_set_byte(b, 5242887, 71) +
    buf_set_byte(b, 5242888, 69) + buf_set_byte(b, 5242889, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 10) : 0 in
  w != 999999999 ? 2 : 2;

effect(mmap, write)
fn fail_bad_max_dup(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 66) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 68) + buf_set_byte(b, 5242887, 95) +
    buf_set_byte(b, 5242888, 77) + buf_set_byte(b, 5242889, 65) + buf_set_byte(b, 5242890, 88) + buf_set_byte(b, 5242891, 95) +
    buf_set_byte(b, 5242892, 68) + buf_set_byte(b, 5242893, 85) + buf_set_byte(b, 5242894, 80) + buf_set_byte(b, 5242895, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 16) : 0 in
  w != 999999999 ? 2 : 2;

effect(mmap, write)
fn fail_man_open(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 77) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 78) + buf_set_byte(b, 5242887, 73) +
    buf_set_byte(b, 5242888, 70) + buf_set_byte(b, 5242889, 69) + buf_set_byte(b, 5242890, 83) + buf_set_byte(b, 5242891, 84) +
    buf_set_byte(b, 5242892, 95) + buf_set_byte(b, 5242893, 79) + buf_set_byte(b, 5242894, 80) + buf_set_byte(b, 5242895, 69) +
    buf_set_byte(b, 5242896, 78) + buf_set_byte(b, 5242897, 95) + buf_set_byte(b, 5242898, 79) + buf_set_byte(b, 5242899, 82) +
    buf_set_byte(b, 5242900, 95) + buf_set_byte(b, 5242901, 83) + buf_set_byte(b, 5242902, 89) + buf_set_byte(b, 5242903, 77) +
    buf_set_byte(b, 5242904, 76) + buf_set_byte(b, 5242905, 73) + buf_set_byte(b, 5242906, 78) + buf_set_byte(b, 5242907, 75) +
    buf_set_byte(b, 5242908, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 29) : 0 in
  w != 999999999 ? 10 : 10;

effect(mmap, write)
fn fail_man_not_reg(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 77) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 78) + buf_set_byte(b, 5242887, 73) +
    buf_set_byte(b, 5242888, 70) + buf_set_byte(b, 5242889, 69) + buf_set_byte(b, 5242890, 83) + buf_set_byte(b, 5242891, 84) +
    buf_set_byte(b, 5242892, 95) + buf_set_byte(b, 5242893, 78) + buf_set_byte(b, 5242894, 79) + buf_set_byte(b, 5242895, 84) +
    buf_set_byte(b, 5242896, 95) + buf_set_byte(b, 5242897, 82) + buf_set_byte(b, 5242898, 69) + buf_set_byte(b, 5242899, 71) +
    buf_set_byte(b, 5242900, 85) + buf_set_byte(b, 5242901, 76) + buf_set_byte(b, 5242902, 65) + buf_set_byte(b, 5242903, 82) +
    buf_set_byte(b, 5242904, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 25) : 0 in
  w != 999999999 ? 11 : 11;

effect(mmap, write)
fn fail_man_too_large(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 77) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 78) + buf_set_byte(b, 5242887, 73) +
    buf_set_byte(b, 5242888, 70) + buf_set_byte(b, 5242889, 69) + buf_set_byte(b, 5242890, 83) + buf_set_byte(b, 5242891, 84) +
    buf_set_byte(b, 5242892, 95) + buf_set_byte(b, 5242893, 84) + buf_set_byte(b, 5242894, 79) + buf_set_byte(b, 5242895, 79) +
    buf_set_byte(b, 5242896, 95) + buf_set_byte(b, 5242897, 76) + buf_set_byte(b, 5242898, 65) + buf_set_byte(b, 5242899, 82) +
    buf_set_byte(b, 5242900, 71) + buf_set_byte(b, 5242901, 69) + buf_set_byte(b, 5242902, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 23) : 0 in
  w != 999999999 ? 12 : 12;

effect(mmap, write)
fn fail_man_read(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 77) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 78) + buf_set_byte(b, 5242887, 73) +
    buf_set_byte(b, 5242888, 70) + buf_set_byte(b, 5242889, 69) + buf_set_byte(b, 5242890, 83) + buf_set_byte(b, 5242891, 84) +
    buf_set_byte(b, 5242892, 95) + buf_set_byte(b, 5242893, 82) + buf_set_byte(b, 5242894, 69) + buf_set_byte(b, 5242895, 65) +
    buf_set_byte(b, 5242896, 68) + buf_set_byte(b, 5242897, 95) + buf_set_byte(b, 5242898, 70) + buf_set_byte(b, 5242899, 65) +
    buf_set_byte(b, 5242900, 73) + buf_set_byte(b, 5242901, 76) + buf_set_byte(b, 5242902, 69) + buf_set_byte(b, 5242903, 68) +
    buf_set_byte(b, 5242904, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 25) : 0 in
  w != 999999999 ? 13 : 13;

effect(mmap, write)
fn fail_too_many(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 84) + buf_set_byte(b, 5242885, 79) + buf_set_byte(b, 5242886, 79) + buf_set_byte(b, 5242887, 95) +
    buf_set_byte(b, 5242888, 77) + buf_set_byte(b, 5242889, 65) + buf_set_byte(b, 5242890, 78) + buf_set_byte(b, 5242891, 89) +
    buf_set_byte(b, 5242892, 95) + buf_set_byte(b, 5242893, 69) + buf_set_byte(b, 5242894, 78) + buf_set_byte(b, 5242895, 84) +
    buf_set_byte(b, 5242896, 82) + buf_set_byte(b, 5242897, 73) + buf_set_byte(b, 5242898, 69) + buf_set_byte(b, 5242899, 83) +
    buf_set_byte(b, 5242900, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 21) : 0 in
  w != 999999999 ? 20 : 20;

effect(mmap, write)
fn fail_malformed(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 77) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 76) + buf_set_byte(b, 5242887, 70) +
    buf_set_byte(b, 5242888, 79) + buf_set_byte(b, 5242889, 82) + buf_set_byte(b, 5242890, 77) + buf_set_byte(b, 5242891, 69) +
    buf_set_byte(b, 5242892, 68) + buf_set_byte(b, 5242893, 95) + buf_set_byte(b, 5242894, 77) + buf_set_byte(b, 5242895, 65) +
    buf_set_byte(b, 5242896, 78) + buf_set_byte(b, 5242897, 73) + buf_set_byte(b, 5242898, 70) + buf_set_byte(b, 5242899, 69) +
    buf_set_byte(b, 5242900, 83) + buf_set_byte(b, 5242901, 84) + buf_set_byte(b, 5242902, 95) + buf_set_byte(b, 5242903, 76) +
    buf_set_byte(b, 5242904, 73) + buf_set_byte(b, 5242905, 78) + buf_set_byte(b, 5242906, 69) + buf_set_byte(b, 5242907, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 28) : 0 in
  w != 999999999 ? 21 : 21;

effect(mmap, write)
fn fail_bad_pinned(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 66) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 68) + buf_set_byte(b, 5242887, 95) +
    buf_set_byte(b, 5242888, 80) + buf_set_byte(b, 5242889, 73) + buf_set_byte(b, 5242890, 78) + buf_set_byte(b, 5242891, 78) +
    buf_set_byte(b, 5242892, 69) + buf_set_byte(b, 5242893, 68) + buf_set_byte(b, 5242894, 95) + buf_set_byte(b, 5242895, 70) +
    buf_set_byte(b, 5242896, 76) + buf_set_byte(b, 5242897, 65) + buf_set_byte(b, 5242898, 71) + buf_set_byte(b, 5242899, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 20) : 0 in
  w != 999999999 ? 22 : 22;

effect(mmap, write)
fn fail_bad_path_len(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 66) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 68) + buf_set_byte(b, 5242887, 95) +
    buf_set_byte(b, 5242888, 80) + buf_set_byte(b, 5242889, 65) + buf_set_byte(b, 5242890, 84) + buf_set_byte(b, 5242891, 72) +
    buf_set_byte(b, 5242892, 95) + buf_set_byte(b, 5242893, 76) + buf_set_byte(b, 5242894, 69) + buf_set_byte(b, 5242895, 78) +
    buf_set_byte(b, 5242896, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 17) : 0 in
  w != 999999999 ? 23 : 23;

effect(mmap, write)
fn fail_path_pool_full(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 80) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 84) + buf_set_byte(b, 5242887, 72) +
    buf_set_byte(b, 5242888, 95) + buf_set_byte(b, 5242889, 80) + buf_set_byte(b, 5242890, 79) + buf_set_byte(b, 5242891, 79) +
    buf_set_byte(b, 5242892, 76) + buf_set_byte(b, 5242893, 95) + buf_set_byte(b, 5242894, 70) + buf_set_byte(b, 5242895, 85) +
    buf_set_byte(b, 5242896, 76) + buf_set_byte(b, 5242897, 76) + buf_set_byte(b, 5242898, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 19) : 0 in
  w != 999999999 ? 24 : 24;

effect(mmap, write)
fn fail_empty_manifest(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 69) + buf_set_byte(b, 5242885, 77) + buf_set_byte(b, 5242886, 80) + buf_set_byte(b, 5242887, 84) +
    buf_set_byte(b, 5242888, 89) + buf_set_byte(b, 5242889, 95) + buf_set_byte(b, 5242890, 77) + buf_set_byte(b, 5242891, 65) +
    buf_set_byte(b, 5242892, 78) + buf_set_byte(b, 5242893, 73) + buf_set_byte(b, 5242894, 70) + buf_set_byte(b, 5242895, 69) +
    buf_set_byte(b, 5242896, 83) + buf_set_byte(b, 5242897, 84) + buf_set_byte(b, 5242898, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 19) : 0 in
  w != 999999999 ? 25 : 25;

effect(mmap, write)
fn fail_ent_open(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 69) + buf_set_byte(b, 5242885, 78) + buf_set_byte(b, 5242886, 84) + buf_set_byte(b, 5242887, 82) +
    buf_set_byte(b, 5242888, 89) + buf_set_byte(b, 5242889, 95) + buf_set_byte(b, 5242890, 79) + buf_set_byte(b, 5242891, 80) +
    buf_set_byte(b, 5242892, 69) + buf_set_byte(b, 5242893, 78) + buf_set_byte(b, 5242894, 95) + buf_set_byte(b, 5242895, 79) +
    buf_set_byte(b, 5242896, 82) + buf_set_byte(b, 5242897, 95) + buf_set_byte(b, 5242898, 83) + buf_set_byte(b, 5242899, 89) +
    buf_set_byte(b, 5242900, 77) + buf_set_byte(b, 5242901, 76) + buf_set_byte(b, 5242902, 73) + buf_set_byte(b, 5242903, 78) +
    buf_set_byte(b, 5242904, 75) + buf_set_byte(b, 5242905, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 26) : 0 in
  w != 999999999 ? 30 : 30;

effect(mmap, write)
fn fail_ent_not_reg(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 69) + buf_set_byte(b, 5242885, 78) + buf_set_byte(b, 5242886, 84) + buf_set_byte(b, 5242887, 82) +
    buf_set_byte(b, 5242888, 89) + buf_set_byte(b, 5242889, 95) + buf_set_byte(b, 5242890, 78) + buf_set_byte(b, 5242891, 79) +
    buf_set_byte(b, 5242892, 84) + buf_set_byte(b, 5242893, 95) + buf_set_byte(b, 5242894, 82) + buf_set_byte(b, 5242895, 69) +
    buf_set_byte(b, 5242896, 71) + buf_set_byte(b, 5242897, 85) + buf_set_byte(b, 5242898, 76) + buf_set_byte(b, 5242899, 65) +
    buf_set_byte(b, 5242900, 82) + buf_set_byte(b, 5242901, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 22) : 0 in
  w != 999999999 ? 31 : 31;

effect(mmap, write)
fn fail_ent_too_large(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 69) + buf_set_byte(b, 5242885, 78) + buf_set_byte(b, 5242886, 84) + buf_set_byte(b, 5242887, 82) +
    buf_set_byte(b, 5242888, 89) + buf_set_byte(b, 5242889, 95) + buf_set_byte(b, 5242890, 84) + buf_set_byte(b, 5242891, 79) +
    buf_set_byte(b, 5242892, 79) + buf_set_byte(b, 5242893, 95) + buf_set_byte(b, 5242894, 76) + buf_set_byte(b, 5242895, 65) +
    buf_set_byte(b, 5242896, 82) + buf_set_byte(b, 5242897, 71) + buf_set_byte(b, 5242898, 69) + buf_set_byte(b, 5242899, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 20) : 0 in
  w != 999999999 ? 32 : 32;

effect(mmap, write)
fn fail_ent_read(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 69) + buf_set_byte(b, 5242885, 78) + buf_set_byte(b, 5242886, 84) + buf_set_byte(b, 5242887, 82) +
    buf_set_byte(b, 5242888, 89) + buf_set_byte(b, 5242889, 95) + buf_set_byte(b, 5242890, 82) + buf_set_byte(b, 5242891, 69) +
    buf_set_byte(b, 5242892, 65) + buf_set_byte(b, 5242893, 68) + buf_set_byte(b, 5242894, 95) + buf_set_byte(b, 5242895, 70) +
    buf_set_byte(b, 5242896, 65) + buf_set_byte(b, 5242897, 73) + buf_set_byte(b, 5242898, 76) + buf_set_byte(b, 5242899, 69) +
    buf_set_byte(b, 5242900, 68) + buf_set_byte(b, 5242901, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 22) : 0 in
  w != 999999999 ? 33 : 33;

effect(mmap, write)
fn fail_dup_limit(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 68) + buf_set_byte(b, 5242885, 85) + buf_set_byte(b, 5242886, 80) + buf_set_byte(b, 5242887, 95) +
    buf_set_byte(b, 5242888, 76) + buf_set_byte(b, 5242889, 73) + buf_set_byte(b, 5242890, 77) + buf_set_byte(b, 5242891, 73) +
    buf_set_byte(b, 5242892, 84) + buf_set_byte(b, 5242893, 95) + buf_set_byte(b, 5242894, 69) + buf_set_byte(b, 5242895, 88) +
    buf_set_byte(b, 5242896, 67) + buf_set_byte(b, 5242897, 69) + buf_set_byte(b, 5242898, 69) + buf_set_byte(b, 5242899, 68) +
    buf_set_byte(b, 5242900, 69) + buf_set_byte(b, 5242901, 68) + buf_set_byte(b, 5242902, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 23) : 0 in
  w != 999999999 ? 41 : 41;

effect(mmap, write)
fn fail_usage_build(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 85) + buf_set_byte(b, 5242885, 83) + buf_set_byte(b, 5242886, 65) + buf_set_byte(b, 5242887, 71) +
    buf_set_byte(b, 5242888, 69) + buf_set_byte(b, 5242889, 95) + buf_set_byte(b, 5242890, 66) + buf_set_byte(b, 5242891, 85) +
    buf_set_byte(b, 5242892, 73) + buf_set_byte(b, 5242893, 76) + buf_set_byte(b, 5242894, 68) + buf_set_byte(b, 5242895, 95) +
    buf_set_byte(b, 5242896, 83) + buf_set_byte(b, 5242897, 67) + buf_set_byte(b, 5242898, 79) + buf_set_byte(b, 5242899, 82) +
    buf_set_byte(b, 5242900, 69) + buf_set_byte(b, 5242901, 67) + buf_set_byte(b, 5242902, 65) + buf_set_byte(b, 5242903, 82) +
    buf_set_byte(b, 5242904, 68) + buf_set_byte(b, 5242905, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 26) : 0 in
  w != 999999999 ? 2 : 2;

effect(mmap, write)
fn fail_bad_num(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 66) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 68) + buf_set_byte(b, 5242887, 95) +
    buf_set_byte(b, 5242888, 78) + buf_set_byte(b, 5242889, 85) + buf_set_byte(b, 5242890, 77) + buf_set_byte(b, 5242891, 69) +
    buf_set_byte(b, 5242892, 82) + buf_set_byte(b, 5242893, 73) + buf_set_byte(b, 5242894, 67) + buf_set_byte(b, 5242895, 95) +
    buf_set_byte(b, 5242896, 65) + buf_set_byte(b, 5242897, 82) + buf_set_byte(b, 5242898, 71) + buf_set_byte(b, 5242899, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 20) : 0 in
  w != 999999999 ? 50 : 50;

effect(mmap, write)
fn fail_base_read(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 66) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 83) + buf_set_byte(b, 5242887, 69) +
    buf_set_byte(b, 5242888, 76) + buf_set_byte(b, 5242889, 73) + buf_set_byte(b, 5242890, 78) + buf_set_byte(b, 5242891, 69) +
    buf_set_byte(b, 5242892, 95) + buf_set_byte(b, 5242893, 82) + buf_set_byte(b, 5242894, 69) + buf_set_byte(b, 5242895, 65) +
    buf_set_byte(b, 5242896, 68) + buf_set_byte(b, 5242897, 95) + buf_set_byte(b, 5242898, 70) + buf_set_byte(b, 5242899, 65) +
    buf_set_byte(b, 5242900, 73) + buf_set_byte(b, 5242901, 76) + buf_set_byte(b, 5242902, 69) + buf_set_byte(b, 5242903, 68) +
    buf_set_byte(b, 5242904, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 25) : 0 in
  w != 999999999 ? 51 : 51;

effect(mmap, write)
