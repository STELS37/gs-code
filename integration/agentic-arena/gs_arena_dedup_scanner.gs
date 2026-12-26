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
fn fail_pay_read(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 80) + buf_set_byte(b, 5242885, 65) + buf_set_byte(b, 5242886, 89) + buf_set_byte(b, 5242887, 76) +
    buf_set_byte(b, 5242888, 79) + buf_set_byte(b, 5242889, 65) + buf_set_byte(b, 5242890, 68) + buf_set_byte(b, 5242891, 95) +
    buf_set_byte(b, 5242892, 82) + buf_set_byte(b, 5242893, 69) + buf_set_byte(b, 5242894, 65) + buf_set_byte(b, 5242895, 68) +
    buf_set_byte(b, 5242896, 95) + buf_set_byte(b, 5242897, 70) + buf_set_byte(b, 5242898, 65) + buf_set_byte(b, 5242899, 73) +
    buf_set_byte(b, 5242900, 76) + buf_set_byte(b, 5242901, 69) + buf_set_byte(b, 5242902, 68) + buf_set_byte(b, 5242903, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 24) : 0 in
  w != 999999999 ? 52 : 52;

effect(mmap, write)
fn fail_out_open(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 79) + buf_set_byte(b, 5242885, 85) + buf_set_byte(b, 5242886, 84) + buf_set_byte(b, 5242887, 95) +
    buf_set_byte(b, 5242888, 79) + buf_set_byte(b, 5242889, 80) + buf_set_byte(b, 5242890, 69) + buf_set_byte(b, 5242891, 78) +
    buf_set_byte(b, 5242892, 95) + buf_set_byte(b, 5242893, 70) + buf_set_byte(b, 5242894, 65) + buf_set_byte(b, 5242895, 73) +
    buf_set_byte(b, 5242896, 76) + buf_set_byte(b, 5242897, 69) + buf_set_byte(b, 5242898, 68) + buf_set_byte(b, 5242899, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 20) : 0 in
  w != 999999999 ? 53 : 53;

effect(mmap, write)
fn fail_out_write(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 69) + buf_set_byte(b, 5242881, 82) + buf_set_byte(b, 5242882, 82) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 79) + buf_set_byte(b, 5242885, 85) + buf_set_byte(b, 5242886, 84) + buf_set_byte(b, 5242887, 95) +
    buf_set_byte(b, 5242888, 87) + buf_set_byte(b, 5242889, 82) + buf_set_byte(b, 5242890, 73) + buf_set_byte(b, 5242891, 84) +
    buf_set_byte(b, 5242892, 69) + buf_set_byte(b, 5242893, 95) + buf_set_byte(b, 5242894, 70) + buf_set_byte(b, 5242895, 65) +
    buf_set_byte(b, 5242896, 73) + buf_set_byte(b, 5242897, 76) + buf_set_byte(b, 5242898, 69) + buf_set_byte(b, 5242899, 68) +
    buf_set_byte(b, 5242900, 10) in
  let w = z != 999999999 ? sys_write(2, b + 5242880, 21) : 0 in
  w != 999999999 ? 54 : 54;

effect(mmap, write)
fn emit_dup_pinned(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 68) + buf_set_byte(b, 5242881, 85) + buf_set_byte(b, 5242882, 80) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 97) + buf_set_byte(b, 5242885, 99) + buf_set_byte(b, 5242886, 116) + buf_set_byte(b, 5242887, 105) +
    buf_set_byte(b, 5242888, 111) + buf_set_byte(b, 5242889, 110) + buf_set_byte(b, 5242890, 61) + buf_set_byte(b, 5242891, 75) +
    buf_set_byte(b, 5242892, 69) + buf_set_byte(b, 5242893, 69) + buf_set_byte(b, 5242894, 80) + buf_set_byte(b, 5242895, 95) +
    buf_set_byte(b, 5242896, 80) + buf_set_byte(b, 5242897, 73) + buf_set_byte(b, 5242898, 78) + buf_set_byte(b, 5242899, 78) +
    buf_set_byte(b, 5242900, 69) + buf_set_byte(b, 5242901, 68) + buf_set_byte(b, 5242902, 32) + buf_set_byte(b, 5242903, 115) +
    buf_set_byte(b, 5242904, 104) + buf_set_byte(b, 5242905, 97) + buf_set_byte(b, 5242906, 50) + buf_set_byte(b, 5242907, 53) +
    buf_set_byte(b, 5242908, 54) + buf_set_byte(b, 5242909, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 30) : 0;

effect(mmap, write)
fn emit_dup_prune(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 68) + buf_set_byte(b, 5242881, 85) + buf_set_byte(b, 5242882, 80) + buf_set_byte(b, 5242883, 32) +
    buf_set_byte(b, 5242884, 97) + buf_set_byte(b, 5242885, 99) + buf_set_byte(b, 5242886, 116) + buf_set_byte(b, 5242887, 105) +
    buf_set_byte(b, 5242888, 111) + buf_set_byte(b, 5242889, 110) + buf_set_byte(b, 5242890, 61) + buf_set_byte(b, 5242891, 80) +
    buf_set_byte(b, 5242892, 82) + buf_set_byte(b, 5242893, 85) + buf_set_byte(b, 5242894, 78) + buf_set_byte(b, 5242895, 69) +
    buf_set_byte(b, 5242896, 95) + buf_set_byte(b, 5242897, 67) + buf_set_byte(b, 5242898, 65) + buf_set_byte(b, 5242899, 78) +
    buf_set_byte(b, 5242900, 68) + buf_set_byte(b, 5242901, 73) + buf_set_byte(b, 5242902, 68) + buf_set_byte(b, 5242903, 65) +
    buf_set_byte(b, 5242904, 84) + buf_set_byte(b, 5242905, 69) + buf_set_byte(b, 5242906, 32) + buf_set_byte(b, 5242907, 115) +
    buf_set_byte(b, 5242908, 104) + buf_set_byte(b, 5242909, 97) + buf_set_byte(b, 5242910, 50) + buf_set_byte(b, 5242911, 53) +
    buf_set_byte(b, 5242912, 54) + buf_set_byte(b, 5242913, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 34) : 0;

effect(mmap, write)
fn emit_bytes_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 98) + buf_set_byte(b, 5242882, 121) + buf_set_byte(b, 5242883, 116) +
    buf_set_byte(b, 5242884, 101) + buf_set_byte(b, 5242885, 115) + buf_set_byte(b, 5242886, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 7) : 0;

effect(mmap, write)
fn emit_saved_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 115) + buf_set_byte(b, 5242882, 97) + buf_set_byte(b, 5242883, 118) +
    buf_set_byte(b, 5242884, 101) + buf_set_byte(b, 5242885, 100) + buf_set_byte(b, 5242886, 95) + buf_set_byte(b, 5242887, 98) +
    buf_set_byte(b, 5242888, 121) + buf_set_byte(b, 5242889, 116) + buf_set_byte(b, 5242890, 101) + buf_set_byte(b, 5242891, 115) +
    buf_set_byte(b, 5242892, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 13) : 0;

effect(mmap, write)
fn emit_canon_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 99) + buf_set_byte(b, 5242882, 97) + buf_set_byte(b, 5242883, 110) +
    buf_set_byte(b, 5242884, 111) + buf_set_byte(b, 5242885, 110) + buf_set_byte(b, 5242886, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 7) : 0;

effect(mmap, write)
fn emit_dup_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 100) + buf_set_byte(b, 5242882, 117) + buf_set_byte(b, 5242883, 112) +
    buf_set_byte(b, 5242884, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 5) : 0;

effect(mmap, write)
fn emit_nl(b:int) -> int =
  let z = buf_set_byte(b, 5242880, 10) in
  z != 999999999 ? sys_write(1, b + 5242880, 1) : 0;

effect(mmap, write)
fn emit_scan_ok(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 83) + buf_set_byte(b, 5242881, 67) + buf_set_byte(b, 5242882, 65) + buf_set_byte(b, 5242883, 78) +
    buf_set_byte(b, 5242884, 95) + buf_set_byte(b, 5242885, 79) + buf_set_byte(b, 5242886, 75) + buf_set_byte(b, 5242887, 32) +
    buf_set_byte(b, 5242888, 102) + buf_set_byte(b, 5242889, 105) + buf_set_byte(b, 5242890, 108) + buf_set_byte(b, 5242891, 101) +
    buf_set_byte(b, 5242892, 115) + buf_set_byte(b, 5242893, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 14) : 0;

effect(mmap, write)
fn emit_uniq_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 117) + buf_set_byte(b, 5242882, 110) + buf_set_byte(b, 5242883, 105) +
    buf_set_byte(b, 5242884, 113) + buf_set_byte(b, 5242885, 117) + buf_set_byte(b, 5242886, 101) + buf_set_byte(b, 5242887, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 8) : 0;

effect(mmap, write)
fn emit_dg_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 100) + buf_set_byte(b, 5242882, 117) + buf_set_byte(b, 5242883, 112) +
    buf_set_byte(b, 5242884, 95) + buf_set_byte(b, 5242885, 103) + buf_set_byte(b, 5242886, 114) + buf_set_byte(b, 5242887, 111) +
    buf_set_byte(b, 5242888, 117) + buf_set_byte(b, 5242889, 112) + buf_set_byte(b, 5242890, 115) + buf_set_byte(b, 5242891, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 12) : 0;

effect(mmap, write)
fn emit_df_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 100) + buf_set_byte(b, 5242882, 117) + buf_set_byte(b, 5242883, 112) +
    buf_set_byte(b, 5242884, 95) + buf_set_byte(b, 5242885, 102) + buf_set_byte(b, 5242886, 105) + buf_set_byte(b, 5242887, 108) +
    buf_set_byte(b, 5242888, 101) + buf_set_byte(b, 5242889, 115) + buf_set_byte(b, 5242890, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 11) : 0;

effect(mmap, write)
fn emit_pp_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 112) + buf_set_byte(b, 5242882, 105) + buf_set_byte(b, 5242883, 110) +
    buf_set_byte(b, 5242884, 110) + buf_set_byte(b, 5242885, 101) + buf_set_byte(b, 5242886, 100) + buf_set_byte(b, 5242887, 95) +
    buf_set_byte(b, 5242888, 112) + buf_set_byte(b, 5242889, 114) + buf_set_byte(b, 5242890, 111) + buf_set_byte(b, 5242891, 116) +
    buf_set_byte(b, 5242892, 101) + buf_set_byte(b, 5242893, 99) + buf_set_byte(b, 5242894, 116) + buf_set_byte(b, 5242895, 101) +
    buf_set_byte(b, 5242896, 100) + buf_set_byte(b, 5242897, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 18) : 0;

effect(mmap, write)
fn emit_rb_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 114) + buf_set_byte(b, 5242882, 101) + buf_set_byte(b, 5242883, 99) +
    buf_set_byte(b, 5242884, 108) + buf_set_byte(b, 5242885, 97) + buf_set_byte(b, 5242886, 105) + buf_set_byte(b, 5242887, 109) +
    buf_set_byte(b, 5242888, 97) + buf_set_byte(b, 5242889, 98) + buf_set_byte(b, 5242890, 108) + buf_set_byte(b, 5242891, 101) +
    buf_set_byte(b, 5242892, 95) + buf_set_byte(b, 5242893, 98) + buf_set_byte(b, 5242894, 121) + buf_set_byte(b, 5242895, 116) +
    buf_set_byte(b, 5242896, 101) + buf_set_byte(b, 5242897, 115) + buf_set_byte(b, 5242898, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 19) : 0;

effect(mmap, write)
fn emit_cd_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 99) + buf_set_byte(b, 5242882, 111) + buf_set_byte(b, 5242883, 114) +
    buf_set_byte(b, 5242884, 112) + buf_set_byte(b, 5242885, 117) + buf_set_byte(b, 5242886, 115) + buf_set_byte(b, 5242887, 95) +
    buf_set_byte(b, 5242888, 100) + buf_set_byte(b, 5242889, 105) + buf_set_byte(b, 5242890, 103) + buf_set_byte(b, 5242891, 101) +
    buf_set_byte(b, 5242892, 115) + buf_set_byte(b, 5242893, 116) + buf_set_byte(b, 5242894, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 15) : 0;

effect(mmap, write)
fn emit_build_ok(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 66) + buf_set_byte(b, 5242881, 85) + buf_set_byte(b, 5242882, 73) + buf_set_byte(b, 5242883, 76) +
    buf_set_byte(b, 5242884, 68) + buf_set_byte(b, 5242885, 95) + buf_set_byte(b, 5242886, 79) + buf_set_byte(b, 5242887, 75) +
    buf_set_byte(b, 5242888, 32) + buf_set_byte(b, 5242889, 98) + buf_set_byte(b, 5242890, 121) + buf_set_byte(b, 5242891, 116) +
    buf_set_byte(b, 5242892, 101) + buf_set_byte(b, 5242893, 115) + buf_set_byte(b, 5242894, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 15) : 0;

effect(mmap, write)
fn emit_bsha_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 98) + buf_set_byte(b, 5242882, 97) + buf_set_byte(b, 5242883, 115) +
    buf_set_byte(b, 5242884, 101) + buf_set_byte(b, 5242885, 108) + buf_set_byte(b, 5242886, 105) + buf_set_byte(b, 5242887, 110) +
    buf_set_byte(b, 5242888, 101) + buf_set_byte(b, 5242889, 95) + buf_set_byte(b, 5242890, 115) + buf_set_byte(b, 5242891, 104) +
    buf_set_byte(b, 5242892, 97) + buf_set_byte(b, 5242893, 50) + buf_set_byte(b, 5242894, 53) + buf_set_byte(b, 5242895, 54) +
    buf_set_byte(b, 5242896, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 17) : 0;

effect(mmap, write)
fn emit_psha_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 5242880, 32) + buf_set_byte(b, 5242881, 112) + buf_set_byte(b, 5242882, 97) + buf_set_byte(b, 5242883, 121) +
    buf_set_byte(b, 5242884, 108) + buf_set_byte(b, 5242885, 111) + buf_set_byte(b, 5242886, 97) + buf_set_byte(b, 5242887, 100) +
    buf_set_byte(b, 5242888, 95) + buf_set_byte(b, 5242889, 115) + buf_set_byte(b, 5242890, 104) + buf_set_byte(b, 5242891, 97) +
    buf_set_byte(b, 5242892, 50) + buf_set_byte(b, 5242893, 53) + buf_set_byte(b, 5242894, 54) + buf_set_byte(b, 5242895, 61) in
  z != 999999999 ? sys_write(1, b + 5242880, 16) : 0;


effect(mmap)
fn is_mode_scan(b:int, ln:int) -> int =
  ln == 13 && buf_byte(b, 5120) == 115 && buf_byte(b, 5121) == 99 && buf_byte(b, 5122) == 97 &&
  buf_byte(b, 5123) == 110 && buf_byte(b, 5124) == 45 && buf_byte(b, 5125) == 109 &&
  buf_byte(b, 5126) == 97 && buf_byte(b, 5127) == 110 && buf_byte(b, 5128) == 105 &&
  buf_byte(b, 5129) == 102 && buf_byte(b, 5130) == 101 && buf_byte(b, 5131) == 115 && buf_byte(b, 5132) == 116 ? 1 : 0;

effect(mmap)
fn is_mode_build(b:int, ln:int) -> int =
  ln == 15 && buf_byte(b, 5120) == 98 && buf_byte(b, 5121) == 117 && buf_byte(b, 5122) == 105 &&
  buf_byte(b, 5123) == 108 && buf_byte(b, 5124) == 100 && buf_byte(b, 5125) == 45 &&
  buf_byte(b, 5126) == 115 && buf_byte(b, 5127) == 99 && buf_byte(b, 5128) == 111 &&
  buf_byte(b, 5129) == 114 && buf_byte(b, 5130) == 101 && buf_byte(b, 5131) == 99 &&
  buf_byte(b, 5132) == 97 && buf_byte(b, 5133) == 114 && buf_byte(b, 5134) == 100 ? 1 : 0;

effect(mmap)
fn parse_u32_step(b:int, i:int) -> int =
  rd64(b, 2008) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 2000) + i) in
    c == 0 ? (wr64(b, 2008, 1) != 999999999 ? b : b) :
    (c < 48 || c > 57) ? (wr64(b, 2008, 2) != 999999999 ? b : b) : (
      let v = rd64(b, 2016) * 10 + (c - 48) in
      v > 4294967295 ? (wr64(b, 2008, 2) != 999999999 ? b : b) : (wr64(b, 2016, v) != 999999999 ? b : b)
    )
  );

// Parses u32 at off; returns 1 on OK (value in 2016), 0 on fail.
effect(mmap)
fn parse_u32_strict(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 : (
    let z = wr64(b, 2000, off) + wr64(b, 2008, 0) + wr64(b, 2016, 0) in
    let b1 = z != 999999999 ? iterate(parse_u32_step, 32, b) : b in
    rd64(b1, 2008) == 2 ? 0 : 1
  );

// Parses i64 limit (-1 or u32) at off; returns 1 on OK (value in 2024), 0 on fail.
effect(mmap)
fn parse_i64_limit(b:int, off:int) -> int =
  (buf_byte(b, off) == 45 && buf_byte(b, off + 1) == 49 && buf_byte(b, off + 2) == 0) ?
    (wr64(b, 2024, 0 - 1) != 999999999 ? 1 : 1) :
  parse_u32_strict(b, off) == 1 ?
    (wr64(b, 2024, rd64(b, 2016)) != 999999999 ? 1 : 1) : 0;

effect(mmap)
fn zero_hdr_step(b:int, i:int) -> int =
  buf_set_byte(b, 4864 + i, 0) != 999999999 ? b : b;

effect(mmap, write)
fn write_hex_from_raw(b:int, raw_off:int) -> int =
  let z = wr64(b, 2032, raw_off) in
  let b1 = z != 999999999 ? iterate(emit_raw_hex_step, 32, b) : b in
  sys_write(1, b1 + 4608, 64);

effect(mmap)
fn emit_raw_hex_step(b:int, i:int) -> int =
  let v = buf_byte(b, rd64(b, 2032) + i) in
  let z = buf_set_byte(b, 4608 + i * 2, hex_ch((v >> 4) & 15)) +
          buf_set_byte(b, 4608 + i * 2 + 1, hex_ch(v & 15)) in
  z != 999999999 ? b : b;

effect(mmap)
fn has_catalog_step(b:int, i:int) -> int =
  rd64(b, 2048) != 0 ? b : (
    let base = rd64(b, 2040) + i in
    (buf_byte(b, base) == 101 && buf_byte(b, base + 1) == 118 && buf_byte(b, base + 2) == 111 &&
     buf_byte(b, base + 3) == 108 && buf_byte(b, base + 4) == 117 && buf_byte(b, base + 5) == 116 &&
     buf_byte(b, base + 6) == 105 && buf_byte(b, base + 7) == 111 && buf_byte(b, base + 8) == 110 &&
     buf_byte(b, base + 9) == 47 && buf_byte(b, base + 10) == 99 && buf_byte(b, base + 11) == 97 &&
     buf_byte(b, base + 12) == 116 && buf_byte(b, base + 13) == 97 && buf_byte(b, base + 14) == 108 &&
     buf_byte(b, base + 15) == 111 && buf_byte(b, base + 16) == 103 && buf_byte(b, base + 17) == 47) ?
      (wr64(b, 2048, 1) != 999999999 ? b : b) : b
  );

effect(mmap)
fn has_evolution_catalog(b:int, off:int, ln:int) -> int =
  ln < 18 ? 0 : (
    let z = wr64(b, 2040, off) + wr64(b, 2048, 0) in
    let b1 = z != 999999999 ? iterate(has_catalog_step, ln - 17, b) : b in
    rd64(b1, 2048)
  );

// Manifest parsing state:
//   2056: pos, 2064: mlen, 2072: pool_pos, 2080: n_entries, 2088: err_code
//   2096: eol_found, 2104: eol_pos
effect(mmap)
fn scan_eol_step(b:int, i:int) -> int =
  rd64(b, 2096) != 0 ? b : (
    let p = rd64(b, 2056) + i in
    p >= rd64(b, 2064) ? (wr64(b, 2096, 1) + wr64(b, 2104, p) != 999999999 ? b : b) :
    buf_byte(b, 262144 + p) == 10 ? (wr64(b, 2096, 1) + wr64(b, 2104, p) != 999999999 ? b : b) : b
  );

effect(mmap, openat, fstat, read, close)
fn parse_manifest_step(b:int, i:int) -> int =
  (rd64(b, 2088) != 0 || rd64(b, 2056) >= rd64(b, 2064)) ? b : (
    let ls = rd64(b, 2056) in
    let mlen = rd64(b, 2064) in
    let z0 = wr64(b, 2096, 0) + wr64(b, 2104, ls) in
    let b1 = z0 != 999999999 ? iterate(scan_eol_step, mlen - ls, b) : b in
    let eol = rd64(b1, 2104) in
    let nextp = eol < mlen ? eol + 1 : eol in
    let znp = wr64(b1, 2056, nextp) in
    let b2 = znp != 999999999 ? b1 : b1 in
    let le = (eol > ls && buf_byte(b2, 262144 + eol - 1) == 13) ? eol - 1 : eol in
    (le == ls || buf_byte(b2, 262144 + ls) == 35) ? b2 : (
      let ne = rd64(b2, 2080) in
      ne >= 1024 ? (wr64(b2, 2088, 20) != 999999999 ? b2 : b2) : (
        let llen = le - ls in
        (llen < 3 || buf_byte(b2, 262144 + ls + 1) != 9) ? (wr64(b2, 2088, 21) != 999999999 ? b2 : b2) : (
          let pchar = buf_byte(b2, 262144 + ls) in
          (pchar != 48 && pchar != 49) ? (wr64(b2, 2088, 22) != 999999999 ? b2 : b2) : (
            let plen = llen - 2 in
            let ppos = rd64(b2, 2072) in
            (plen == 0 || plen >= 512) ? (wr64(b2, 2088, 23) != 999999999 ? b2 : b2) :
            (ppos + plen + 1 > 131072) ? (wr64(b2, 2088, 24) != 999999999 ? b2 : b2) : (
              let dst = 65536 + ppos in
              let b3 = copy_bytes(b2, 262144 + ls + 2, dst, plen) in
              let zt = buf_set_byte(b3, dst + plen, 0) in
              let b4 = zt != 999999999 ? read_regular_file(b3, dst, 1048576, 4194304) : b3 in
              let frc = rd64(b4, 1944) in
              frc == (0 - 2) ? (wr64(b4, 2088, 30) != 999999999 ? b4 : b4) :
              frc == (0 - 4) ? (wr64(b4, 2088, 31) != 999999999 ? b4 : b4) :
              frc == (0 - 5) ? (wr64(b4, 2088, 32) != 999999999 ? b4 : b4) :
              frc < 0 ? (wr64(b4, 2088, 33) != 999999999 ? b4 : b4) : (
                let flen = rd64(b4, 1920) in
                let bh = sha256_buf_hex(b4, 1048576, flen) in
                let eoff = 196608 + ne * 64 in
                let bc1 = copy_bytes(bh, 1600, eoff, 32) in
                let bc2 = copy_bytes(bc1, 1600, 32768 + ne * 32, 32) in
                let zf = wr64(bc2, eoff + 32, flen) +
                         wr32(bc2, eoff + 40, pchar - 48) +
                         wr32(bc2, eoff + 44, ne) +
                         wr32(bc2, eoff + 48, 0) +
                         wr32(bc2, eoff + 52, 0) +
                         wr32(bc2, eoff + 56, ppos) +
                         wr32(bc2, eoff + 60, plen) +
                         wr64(bc2, 2072, ppos + plen + 1) +
                         wr64(bc2, 2080, ne + 1) in
                zf != 999999999 ? bc2 : bc2
              )
            )
          )
        )
      )
    )
  );

// Dedup loop state:
//   2112: unique_count, 2120: dup_groups, 2128: dup_files, 2136: pinned_protected, 2144: reclaimable_bytes
//   2152: match_idx, 2160: cur_i
effect(mmap)
fn find_match_step(b:int, j:int) -> int =
  let ci = rd64(b, 2160) in
  (rd64(b, 2152) >= 0 || j >= ci) ? b : (
    let ej = 196608 + j * 64 in
    let ei = 196608 + ci * 64 in
    rd32(b, ej + 48) != 0 ? b : (
      (rd64(b, ej + 32) == rd64(b, ei + 32) && cmp_buf_eq(b, ej, ei, 32) == 1) ?
        (wr64(b, 2152, j) != 999999999 ? b : b) : b
    )
  );

effect(mmap, write)
fn dedup_step(b:int, i:int) -> int =
  let ne = rd64(b, 2080) in
  i >= ne ? b : (
    let zm = wr64(b, 2160, i) + wr64(b, 2152, 0 - 1) in
    let b1 = zm != 999999999 ? iterate(find_match_step, i, b) : b in
    let m = rd64(b1, 2152) in
    m < 0 ? (wr64(b1, 2112, rd64(b1, 2112) + 1) != 999999999 ? b1 : b1) : (
      let c0 = m in
      let d0 = i in
      let ec0 = 196608 + c0 * 64 in
      let ed0 = 196608 + d0 * 64 in
      let c_has = has_evolution_catalog(b1, 65536 + rd32(b1, ec0 + 56), rd32(b1, ec0 + 60)) in
      let d_has = has_evolution_catalog(b1, 65536 + rd32(b1, ed0 + 56), rd32(b1, ed0 + 60)) in
      let swap = (c_has == 0 && d_has == 1) ? 1 : 0 in
      let ci = swap == 1 ? d0 : c0 in
      let di = swap == 1 ? c0 : d0 in
      let ec = 196608 + ci * 64 in
      let ed = 196608 + di * 64 in
      let zg = rd32(b1, ec + 52) == 0 ?
        (wr32(b1, ec + 52, 1) + wr64(b1, 2120, rd64(b1, 2120) + 1)) : 0 in
      let zd = zg + wr32(b1, ed + 48, 1) + wr32(b1, ed + 44, ci) + wr64(b1, 2128, rd64(b1, 2128) + 1) in
      let b2 = zd != 999999999 ? b1 : b1 in
      let is_pin = (rd32(b2, ec + 40) != 0 || rd32(b2, ed + 40) != 0) ? 1 : 0 in
      let dbytes = rd64(b2, ed + 32) in
      let cp_off = 65536 + rd32(b2, ec + 56) in
      let cp_len = rd32(b2, ec + 60) in
      let dp_off = 65536 + rd32(b2, ed + 56) in
      let dp_len = rd32(b2, ed + 60) in
      is_pin == 1 ? (
        let zp = wr64(b2, 2136, rd64(b2, 2136) + 1) in
        let w0 = zp != 999999999 ? emit_dup_pinned(b2) : 0 in
        let w1 = w0 != 999999999 ? write_hex_from_raw(b2, ed) : 0 in
        let w2 = w1 != 999999999 ? emit_bytes_lbl(b2) : 0 in
        let w3 = w2 != 999999999 ? write_u64_dec(b2, 1, dbytes) : 0 in
        let w4 = w3 != 999999999 ? emit_canon_lbl(b2) : 0 in
        let w5 = w4 != 999999999 ? sys_write(1, b2 + cp_off, cp_len) : 0 in
        let w6 = w5 != 999999999 ? emit_dup_lbl(b2) : 0 in
        let w7 = w6 != 999999999 ? sys_write(1, b2 + dp_off, dp_len) : 0 in
        let w8 = w7 != 999999999 ? emit_nl(b2) : 0 in
        w8 != 999999999 ? b2 : b2
      ) : (
        let zr = wr64(b2, 2144, rd64(b2, 2144) + dbytes) in
        let w0 = zr != 999999999 ? emit_dup_prune(b2) : 0 in
        let w1 = w0 != 999999999 ? write_hex_from_raw(b2, ed) : 0 in
        let w2 = w1 != 999999999 ? emit_saved_lbl(b2) : 0 in
        let w3 = w2 != 999999999 ? write_u64_dec(b2, 1, dbytes) : 0 in
        let w4 = w3 != 999999999 ? emit_canon_lbl(b2) : 0 in
        let w5 = w4 != 999999999 ? sys_write(1, b2 + cp_off, cp_len) : 0 in
        let w6 = w5 != 999999999 ? emit_dup_lbl(b2) : 0 in
        let w7 = w6 != 999999999 ? sys_write(1, b2 + dp_off, dp_len) : 0 in
        let w8 = w7 != 999999999 ? emit_nl(b2) : 0 in
        w8 != 999999999 ? b2 : b2
      )
    )
  );

effect(mmap, openat, fstat, read, close, write)
fn cmd_scan_manifest(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 6144, 1023) in
  let b2 = copy_argv_z(b1, 3, 7168, 64) in
  parse_i64_limit(b2, 7168) == 0 ? fail_bad_max_dup(b2) : (
    let max_dup = rd64(b2, 2024) in
    let bm = read_regular_file(b2, 6144, 262144, 524288) in
    let mrc = rd64(bm, 1944) in
    mrc == (0 - 2) ? fail_man_open(bm) :
    mrc == (0 - 4) ? fail_man_not_reg(bm) :
    mrc == (0 - 5) ? fail_man_too_large(bm) :
    mrc < 0 ? fail_man_read(bm) : (
      let mlen = rd64(bm, 1920) in
      let zinit = buf_set_byte(bm, 262144 + mlen, 0) +
                  wr64(bm, 2056, 0) + wr64(bm, 2064, mlen) +
                  wr64(bm, 2072, 0) + wr64(bm, 2080, 0) + wr64(bm, 2088, 0) in
      let bp = zinit != 999999999 ? iterate(parse_manifest_step, 1024, bm) : bm in
      let ec = rd64(bp, 2088) in
      ec == 20 ? fail_too_many(bp) :
      ec == 21 ? fail_malformed(bp) :
      ec == 22 ? fail_bad_pinned(bp) :
      ec == 23 ? fail_bad_path_len(bp) :
      ec == 24 ? fail_path_pool_full(bp) :
      ec == 30 ? fail_ent_open(bp) :
      ec == 31 ? fail_ent_not_reg(bp) :
      ec == 32 ? fail_ent_too_large(bp) :
      ec == 33 ? fail_ent_read(bp) : (
        let ne = rd64(bp, 2080) in
        ne == 0 ? fail_empty_manifest(bp) : (
          let zd = wr64(bp, 2112, 0) + wr64(bp, 2120, 0) + wr64(bp, 2128, 0) + wr64(bp, 2136, 0) + wr64(bp, 2144, 0) in
          let bd = zd != 999999999 ? iterate(dedup_step, ne, bp) : bp in
          let bh = sha256_buf_hex(bd, 32768, ne * 32) in
          let w0 = emit_scan_ok(bh) in
          let w1 = w0 != 999999999 ? write_u64_dec(bh, 1, ne) : 0 in
          let w2 = w1 != 999999999 ? emit_uniq_lbl(bh) : 0 in
          let w3 = w2 != 999999999 ? write_u64_dec(bh, 1, rd64(bh, 2112)) : 0 in
          let w4 = w3 != 999999999 ? emit_dg_lbl(bh) : 0 in
          let w5 = w4 != 999999999 ? write_u64_dec(bh, 1, rd64(bh, 2120)) : 0 in
          let w6 = w5 != 999999999 ? emit_df_lbl(bh) : 0 in
          let w7 = w6 != 999999999 ? write_u64_dec(bh, 1, rd64(bh, 2128)) : 0 in
          let w8 = w7 != 999999999 ? emit_pp_lbl(bh) : 0 in
          let w9 = w8 != 999999999 ? write_u64_dec(bh, 1, rd64(bh, 2136)) : 0 in
          let w10 = w9 != 999999999 ? emit_rb_lbl(bh) : 0 in
          let w11 = w10 != 999999999 ? write_u64_dec(bh, 1, rd64(bh, 2144)) : 0 in
          let w12 = w11 != 999999999 ? emit_cd_lbl(bh) : 0 in
          let w13 = w12 != 999999999 ? sys_write(1, bh + 1664, 64) : 0 in
          let w14 = w13 != 999999999 ? emit_nl(bh) : 0 in
          let dg = rd64(bh, 2120) in
          (w14 != 999999999 && max_dup >= 0 && dg > max_dup) ? fail_dup_limit(bh) : 0
        )
      )
    )
  );

effect(mmap)
fn parse_u32_into(b:int, off:int, slot:int) -> int =
  parse_u32_strict(b, off) == 0 ? 0 : (
    let z = wr64(b, slot, rd64(b, 2016)) in
    z != 999999999 ? 1 : 1
  );

effect(mmap, openat, fstat, read, close, write)
fn cmd_build_scorecard(b:int, argc:int) -> int =
  argc != 13 ? fail_usage_build(b) : (
    let b1 = copy_argv_z(b, 2, 6144, 1023) in
    let b2 = copy_argv_z(b1, 3, 7168, 64) in
    let b3 = copy_argv_z(b2, 4, 7232, 64) in
    let b4 = copy_argv_z(b3, 5, 7296, 64) in
    let b5 = copy_argv_z(b4, 6, 7360, 64) in
    let b6 = copy_argv_z(b5, 7, 7424, 64) in
    let b7 = copy_argv_z(b6, 8, 7488, 64) in
    let b8 = copy_argv_z(b7, 9, 7552, 64) in
    let b9 = copy_argv_z(b8, 10, 7616, 64) in
    let b10 = copy_argv_z(b9, 11, 8192, 1023) in
    let b11 = copy_argv_z(b10, 12, 9216, 1023) in
    let p0 = parse_u32_into(b11, 7168, 2176) in
    p0 == 0 ? fail_bad_num(b11) : (
      let p1 = p0 != 999999999 ? parse_u32_into(b11, 7232, 2184) : 0 in
      p1 == 0 ? fail_bad_num(b11) : (
        let p2 = p1 != 999999999 ? parse_u32_into(b11, 7296, 2192) : 0 in
        p2 == 0 ? fail_bad_num(b11) : (
          let p3 = p2 != 999999999 ? parse_u32_into(b11, 7360, 2200) : 0 in
          p3 == 0 ? fail_bad_num(b11) : (
            let p4 = p3 != 999999999 ? parse_u32_into(b11, 7424, 2208) : 0 in
            p4 == 0 ? fail_bad_num(b11) : (
              let p5 = p4 != 999999999 ? parse_u32_into(b11, 7488, 2216) : 0 in
              p5 == 0 ? fail_bad_num(b11) : (
                let p6 = p5 != 999999999 ? parse_u32_into(b11, 7552, 2224) : 0 in
                p6 == 0 ? fail_bad_num(b11) : (
                  let p7 = p6 != 999999999 ? parse_u32_into(b11, 7616, 2232) : 0 in
                  p7 == 0 ? fail_bad_num(b11) : (
                    let brb = p7 != 999999999 ? read_regular_file(b11, 8192, 1048576, 4194304) : b11 in
                    rd64(brb, 1944) < 0 ? fail_base_read(brb) : (
                      let blen = rd64(brb, 1920) in
                      let bhb = sha256_buf_hex(brb, 1048576, blen) in
                      let bc1 = copy_bytes(bhb, 1600, 4352, 32) in
                      let bc2 = copy_bytes(bc1, 1664, 4480, 64) in
                      let brp = read_regular_file(bc2, 9216, 1048576, 4194304) in
                      rd64(brp, 1944) < 0 ? fail_pay_read(brp) : (
                        let plen = rd64(brp, 1920) in
                        let bhp = sha256_buf_hex(brp, 1048576, plen) in
                        let bc3 = copy_bytes(bhp, 1600, 4416, 32) in
                        let bc4 = copy_bytes(bc3, 1664, 4544, 64) in
                        let bhdr = iterate(zero_hdr_step, 128, bc4) in
                        let zh =
                          buf_set_byte(bhdr, 4864, 65) + buf_set_byte(bhdr, 4865, 83) +
                          buf_set_byte(bhdr, 4866, 67) + buf_set_byte(bhdr, 4867, 49) +
                          wr16(bhdr, 4868, 1) + wr16(bhdr, 4870, rd64(bhdr, 2176) & 65535) +
                          wr32(bhdr, 4872, rd64(bhdr, 2184)) + wr32(bhdr, 4876, rd64(bhdr, 2192)) +
                          wr32(bhdr, 4880, rd64(bhdr, 2200)) + wr32(bhdr, 4884, rd64(bhdr, 2208)) +
                          wr32(bhdr, 4888, rd64(bhdr, 2216)) + wr32(bhdr, 4892, rd64(bhdr, 2224)) +
                          wr32(bhdr, 4896, rd64(bhdr, 2232)) + wr32(bhdr, 4900, plen) in
                        let bhdr2 = zh != 999999999 ? copy_bytes(bhdr, 4416, 4904, 32) : bhdr in
                        let bhdr3 = copy_bytes(bhdr2, 4352, 4936, 32) in
                        // O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW | O_CLOEXEC = 1 | 64 | 512 | 131072 | 524288 = 655937
                        let ofd = sys_openat(0 - 100, bhdr3 + 6144, 655937, 420) in
                        ofd < 0 ? fail_out_open(bhdr3) : (
                          let w_h = sys_write(ofd, bhdr3 + 4864, 128) in
                          w_h != 128 ? (
                            let c = w_h != 999999999 ? sys_close(ofd) : 0 in
                            c != 999999999 ? fail_out_write(bhdr3) : fail_out_write(bhdr3)
                          ) : (
                            let w_p = plen > 0 ? sys_write(ofd, bhdr3 + 1048576, plen) : 0 in
                            let c = w_p != 999999999 ? sys_close(ofd) : 0 in
                            (plen > 0 && w_p != plen) ? (c != 999999999 ? fail_out_write(bhdr3) : fail_out_write(bhdr3)) : (
                              let w0 = c != 999999999 ? emit_build_ok(bhdr3) : 0 in
                              let w1 = w0 != 999999999 ? write_u64_dec(bhdr3, 1, 128 + plen) : 0 in
                              let w2 = w1 != 999999999 ? emit_bsha_lbl(bhdr3) : 0 in
                              let w3 = w2 != 999999999 ? sys_write(1, bhdr3 + 4480, 64) : 0 in
                              let w4 = w3 != 999999999 ? emit_psha_lbl(bhdr3) : 0 in
                              let w5 = w4 != 999999999 ? sys_write(1, bhdr3 + 4544, 64) : 0 in
                              let w6 = w5 != 999999999 ? emit_nl(bhdr3) : 0 in
                              w6 != 999999999 ? 0 : 0
                            )
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, close, write, exit)
fn main() -> int =
  let b = sys_mmap_rw(16777216) in
  let argc = cli_argc() in
  argc < 2 ? sys_exit(fail_usage(b)) : (
    let b1 = copy_argv_z(b, 1, 5120, 64) in
    let ml = rd64(b1, 1808) in
    (is_mode_scan(b1, ml) == 1 && argc == 4) ? sys_exit(cmd_scan_manifest(b1)) :
    is_mode_build(b1, ml) == 1 ? sys_exit(cmd_build_scorecard(b1, argc)) :
    sys_exit(fail_usage(b1))
  );
