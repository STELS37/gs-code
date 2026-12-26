// Pure-GS zero-libc replacement for integration/agentic-arena/gs_arena_dedup_gate.c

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
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 85) + buf_set_byte(b, 8437765, 83) + buf_set_byte(b, 8437766, 65) + buf_set_byte(b, 8437767, 71) +
    buf_set_byte(b, 8437768, 69) + buf_set_byte(b, 8437769, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 10) : 0 in
  w != 999999999 ? 2 : 2;

effect(mmap, write)
fn fail_open_or_symlink(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 79) + buf_set_byte(b, 8437765, 80) + buf_set_byte(b, 8437766, 69) + buf_set_byte(b, 8437767, 78) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 79) + buf_set_byte(b, 8437770, 82) + buf_set_byte(b, 8437771, 95) +
    buf_set_byte(b, 8437772, 83) + buf_set_byte(b, 8437773, 89) + buf_set_byte(b, 8437774, 77) + buf_set_byte(b, 8437775, 76) +
    buf_set_byte(b, 8437776, 73) + buf_set_byte(b, 8437777, 78) + buf_set_byte(b, 8437778, 75) + buf_set_byte(b, 8437779, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 20) : 0 in
  w != 999999999 ? 10 : 10;

effect(mmap, write)
fn fail_not_regular(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 78) + buf_set_byte(b, 8437765, 79) + buf_set_byte(b, 8437766, 84) + buf_set_byte(b, 8437767, 95) +
    buf_set_byte(b, 8437768, 82) + buf_set_byte(b, 8437769, 69) + buf_set_byte(b, 8437770, 71) + buf_set_byte(b, 8437771, 85) +
    buf_set_byte(b, 8437772, 76) + buf_set_byte(b, 8437773, 65) + buf_set_byte(b, 8437774, 82) + buf_set_byte(b, 8437775, 95) +
    buf_set_byte(b, 8437776, 70) + buf_set_byte(b, 8437777, 73) + buf_set_byte(b, 8437778, 76) + buf_set_byte(b, 8437779, 69) +
    buf_set_byte(b, 8437780, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 21) : 0 in
  w != 999999999 ? 11 : 11;

effect(mmap, write)
fn fail_file_too_large(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 70) + buf_set_byte(b, 8437765, 73) + buf_set_byte(b, 8437766, 76) + buf_set_byte(b, 8437767, 69) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 84) + buf_set_byte(b, 8437770, 79) + buf_set_byte(b, 8437771, 79) +
    buf_set_byte(b, 8437772, 95) + buf_set_byte(b, 8437773, 76) + buf_set_byte(b, 8437774, 65) + buf_set_byte(b, 8437775, 82) +
    buf_set_byte(b, 8437776, 71) + buf_set_byte(b, 8437777, 69) + buf_set_byte(b, 8437778, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 19) : 0 in
  w != 999999999 ? 12 : 12;

effect(mmap, write)
fn fail_read_failed(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 82) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 65) + buf_set_byte(b, 8437767, 68) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 70) + buf_set_byte(b, 8437770, 65) + buf_set_byte(b, 8437771, 73) +
    buf_set_byte(b, 8437772, 76) + buf_set_byte(b, 8437773, 69) + buf_set_byte(b, 8437774, 68) + buf_set_byte(b, 8437775, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 16) : 0 in
  w != 999999999 ? 13 : 13;

effect(mmap, write)
fn fail_truncated_header(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 84) + buf_set_byte(b, 8437765, 82) + buf_set_byte(b, 8437766, 85) + buf_set_byte(b, 8437767, 78) +
    buf_set_byte(b, 8437768, 67) + buf_set_byte(b, 8437769, 65) + buf_set_byte(b, 8437770, 84) + buf_set_byte(b, 8437771, 69) +
    buf_set_byte(b, 8437772, 68) + buf_set_byte(b, 8437773, 95) + buf_set_byte(b, 8437774, 72) + buf_set_byte(b, 8437775, 69) +
    buf_set_byte(b, 8437776, 65) + buf_set_byte(b, 8437777, 68) + buf_set_byte(b, 8437778, 69) + buf_set_byte(b, 8437779, 82) +
    buf_set_byte(b, 8437780, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 21) : 0 in
  w != 999999999 ? 20 : 20;

effect(mmap, write)
fn fail_bad_magic(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 66) + buf_set_byte(b, 8437765, 65) + buf_set_byte(b, 8437766, 68) + buf_set_byte(b, 8437767, 95) +
    buf_set_byte(b, 8437768, 77) + buf_set_byte(b, 8437769, 65) + buf_set_byte(b, 8437770, 71) + buf_set_byte(b, 8437771, 73) +
    buf_set_byte(b, 8437772, 67) + buf_set_byte(b, 8437773, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 14) : 0 in
  w != 999999999 ? 21 : 21;

effect(mmap, write)
fn fail_bad_version(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 66) + buf_set_byte(b, 8437765, 65) + buf_set_byte(b, 8437766, 68) + buf_set_byte(b, 8437767, 95) +
    buf_set_byte(b, 8437768, 86) + buf_set_byte(b, 8437769, 69) + buf_set_byte(b, 8437770, 82) + buf_set_byte(b, 8437771, 83) +
    buf_set_byte(b, 8437772, 73) + buf_set_byte(b, 8437773, 79) + buf_set_byte(b, 8437774, 78) + buf_set_byte(b, 8437775, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 16) : 0 in
  w != 999999999 ? 22 : 22;

effect(mmap, write)
fn fail_unknown_flags(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 85) + buf_set_byte(b, 8437765, 78) + buf_set_byte(b, 8437766, 75) + buf_set_byte(b, 8437767, 78) +
    buf_set_byte(b, 8437768, 79) + buf_set_byte(b, 8437769, 87) + buf_set_byte(b, 8437770, 78) + buf_set_byte(b, 8437771, 95) +
    buf_set_byte(b, 8437772, 70) + buf_set_byte(b, 8437773, 76) + buf_set_byte(b, 8437774, 65) + buf_set_byte(b, 8437775, 71) +
    buf_set_byte(b, 8437776, 83) + buf_set_byte(b, 8437777, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 18) : 0 in
  w != 999999999 ? 23 : 23;

effect(mmap, write)
fn fail_nonzero_reserved(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 78) + buf_set_byte(b, 8437765, 79) + buf_set_byte(b, 8437766, 78) + buf_set_byte(b, 8437767, 90) +
    buf_set_byte(b, 8437768, 69) + buf_set_byte(b, 8437769, 82) + buf_set_byte(b, 8437770, 79) + buf_set_byte(b, 8437771, 95) +
    buf_set_byte(b, 8437772, 82) + buf_set_byte(b, 8437773, 69) + buf_set_byte(b, 8437774, 83) + buf_set_byte(b, 8437775, 69) +
    buf_set_byte(b, 8437776, 82) + buf_set_byte(b, 8437777, 86) + buf_set_byte(b, 8437778, 69) + buf_set_byte(b, 8437779, 68) +
    buf_set_byte(b, 8437780, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 21) : 0 in
  w != 999999999 ? 24 : 24;

effect(mmap, write)
fn fail_parity_not_ok(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 80) + buf_set_byte(b, 8437765, 65) + buf_set_byte(b, 8437766, 82) + buf_set_byte(b, 8437767, 73) +
    buf_set_byte(b, 8437768, 84) + buf_set_byte(b, 8437769, 89) + buf_set_byte(b, 8437770, 95) + buf_set_byte(b, 8437771, 78) +
    buf_set_byte(b, 8437772, 79) + buf_set_byte(b, 8437773, 84) + buf_set_byte(b, 8437774, 95) + buf_set_byte(b, 8437775, 79) +
    buf_set_byte(b, 8437776, 75) + buf_set_byte(b, 8437777, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 18) : 0 in
  w != 999999999 ? 30 : 30;

effect(mmap, write)
fn fail_not_deterministic(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 78) + buf_set_byte(b, 8437765, 79) + buf_set_byte(b, 8437766, 84) + buf_set_byte(b, 8437767, 95) +
    buf_set_byte(b, 8437768, 68) + buf_set_byte(b, 8437769, 69) + buf_set_byte(b, 8437770, 84) + buf_set_byte(b, 8437771, 69) +
    buf_set_byte(b, 8437772, 82) + buf_set_byte(b, 8437773, 77) + buf_set_byte(b, 8437774, 73) + buf_set_byte(b, 8437775, 78) +
    buf_set_byte(b, 8437776, 73) + buf_set_byte(b, 8437777, 83) + buf_set_byte(b, 8437778, 84) + buf_set_byte(b, 8437779, 73) +
    buf_set_byte(b, 8437780, 67) + buf_set_byte(b, 8437781, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 22) : 0 in
  w != 999999999 ? 31 : 31;

effect(mmap, write)
fn fail_bad_task_count(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 66) + buf_set_byte(b, 8437765, 65) + buf_set_byte(b, 8437766, 68) + buf_set_byte(b, 8437767, 95) +
    buf_set_byte(b, 8437768, 84) + buf_set_byte(b, 8437769, 65) + buf_set_byte(b, 8437770, 83) + buf_set_byte(b, 8437771, 75) +
    buf_set_byte(b, 8437772, 95) + buf_set_byte(b, 8437773, 67) + buf_set_byte(b, 8437774, 79) + buf_set_byte(b, 8437775, 85) +
    buf_set_byte(b, 8437776, 78) + buf_set_byte(b, 8437777, 84) + buf_set_byte(b, 8437778, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 19) : 0 in
  w != 999999999 ? 32 : 32;

effect(mmap, write)
fn fail_arena_task_range(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 65) + buf_set_byte(b, 8437765, 82) + buf_set_byte(b, 8437766, 69) + buf_set_byte(b, 8437767, 78) +
    buf_set_byte(b, 8437768, 65) + buf_set_byte(b, 8437769, 95) + buf_set_byte(b, 8437770, 84) + buf_set_byte(b, 8437771, 65) +
    buf_set_byte(b, 8437772, 83) + buf_set_byte(b, 8437773, 75) + buf_set_byte(b, 8437774, 95) + buf_set_byte(b, 8437775, 67) +
    buf_set_byte(b, 8437776, 79) + buf_set_byte(b, 8437777, 85) + buf_set_byte(b, 8437778, 78) + buf_set_byte(b, 8437779, 84) +
    buf_set_byte(b, 8437780, 95) + buf_set_byte(b, 8437781, 82) + buf_set_byte(b, 8437782, 65) + buf_set_byte(b, 8437783, 78) +
    buf_set_byte(b, 8437784, 71) + buf_set_byte(b, 8437785, 69) + buf_set_byte(b, 8437786, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 27) : 0 in
  w != 999999999 ? 33 : 33;

effect(mmap, write)
fn fail_pass_mismatch(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 80) + buf_set_byte(b, 8437765, 65) + buf_set_byte(b, 8437766, 83) + buf_set_byte(b, 8437767, 83) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 67) + buf_set_byte(b, 8437770, 79) + buf_set_byte(b, 8437771, 85) +
    buf_set_byte(b, 8437772, 78) + buf_set_byte(b, 8437773, 84) + buf_set_byte(b, 8437774, 95) + buf_set_byte(b, 8437775, 77) +
    buf_set_byte(b, 8437776, 73) + buf_set_byte(b, 8437777, 83) + buf_set_byte(b, 8437778, 77) + buf_set_byte(b, 8437779, 65) +
    buf_set_byte(b, 8437780, 84) + buf_set_byte(b, 8437781, 67) + buf_set_byte(b, 8437782, 72) + buf_set_byte(b, 8437783, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 24) : 0 in
  w != 999999999 ? 34 : 34;

effect(mmap, write)
fn fail_zero_compile_ms(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 90) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 82) + buf_set_byte(b, 8437767, 79) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 67) + buf_set_byte(b, 8437770, 79) + buf_set_byte(b, 8437771, 77) +
    buf_set_byte(b, 8437772, 80) + buf_set_byte(b, 8437773, 73) + buf_set_byte(b, 8437774, 76) + buf_set_byte(b, 8437775, 69) +
    buf_set_byte(b, 8437776, 95) + buf_set_byte(b, 8437777, 77) + buf_set_byte(b, 8437778, 83) + buf_set_byte(b, 8437779, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 20) : 0 in
  w != 999999999 ? 35 : 35;

effect(mmap, write)
fn fail_zero_elf_bytes(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 90) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 82) + buf_set_byte(b, 8437767, 79) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 69) + buf_set_byte(b, 8437770, 76) + buf_set_byte(b, 8437771, 70) +
    buf_set_byte(b, 8437772, 95) + buf_set_byte(b, 8437773, 66) + buf_set_byte(b, 8437774, 89) + buf_set_byte(b, 8437775, 84) +
    buf_set_byte(b, 8437776, 69) + buf_set_byte(b, 8437777, 83) + buf_set_byte(b, 8437778, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 19) : 0 in
  w != 999999999 ? 36 : 36;

effect(mmap, write)
fn fail_zero_peak_rss(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 90) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 82) + buf_set_byte(b, 8437767, 79) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 80) + buf_set_byte(b, 8437770, 69) + buf_set_byte(b, 8437771, 65) +
    buf_set_byte(b, 8437772, 75) + buf_set_byte(b, 8437773, 95) + buf_set_byte(b, 8437774, 82) + buf_set_byte(b, 8437775, 83) +
    buf_set_byte(b, 8437776, 83) + buf_set_byte(b, 8437777, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 18) : 0 in
  w != 999999999 ? 37 : 37;

effect(mmap, write)
fn fail_payload_len(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 80) + buf_set_byte(b, 8437765, 65) + buf_set_byte(b, 8437766, 89) + buf_set_byte(b, 8437767, 76) +
    buf_set_byte(b, 8437768, 79) + buf_set_byte(b, 8437769, 65) + buf_set_byte(b, 8437770, 68) + buf_set_byte(b, 8437771, 95) +
    buf_set_byte(b, 8437772, 76) + buf_set_byte(b, 8437773, 69) + buf_set_byte(b, 8437774, 78) + buf_set_byte(b, 8437775, 95) +
    buf_set_byte(b, 8437776, 77) + buf_set_byte(b, 8437777, 73) + buf_set_byte(b, 8437778, 83) + buf_set_byte(b, 8437779, 77) +
    buf_set_byte(b, 8437780, 65) + buf_set_byte(b, 8437781, 84) + buf_set_byte(b, 8437782, 67) + buf_set_byte(b, 8437783, 72) +
    buf_set_byte(b, 8437784, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 25) : 0 in
  w != 999999999 ? 38 : 38;

effect(mmap, write)
fn fail_zero_baseline(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 90) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 82) + buf_set_byte(b, 8437767, 79) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 66) + buf_set_byte(b, 8437770, 65) + buf_set_byte(b, 8437771, 83) +
    buf_set_byte(b, 8437772, 69) + buf_set_byte(b, 8437773, 76) + buf_set_byte(b, 8437774, 73) + buf_set_byte(b, 8437775, 78) +
    buf_set_byte(b, 8437776, 69) + buf_set_byte(b, 8437777, 95) + buf_set_byte(b, 8437778, 83) + buf_set_byte(b, 8437779, 72) +
    buf_set_byte(b, 8437780, 65) + buf_set_byte(b, 8437781, 50) + buf_set_byte(b, 8437782, 53) + buf_set_byte(b, 8437783, 54) +
    buf_set_byte(b, 8437784, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 25) : 0 in
  w != 999999999 ? 39 : 39;

effect(mmap, write)
fn fail_payload_sha(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 80) + buf_set_byte(b, 8437765, 65) + buf_set_byte(b, 8437766, 89) + buf_set_byte(b, 8437767, 76) +
    buf_set_byte(b, 8437768, 79) + buf_set_byte(b, 8437769, 65) + buf_set_byte(b, 8437770, 68) + buf_set_byte(b, 8437771, 95) +
    buf_set_byte(b, 8437772, 83) + buf_set_byte(b, 8437773, 72) + buf_set_byte(b, 8437774, 65) + buf_set_byte(b, 8437775, 50) +
    buf_set_byte(b, 8437776, 53) + buf_set_byte(b, 8437777, 54) + buf_set_byte(b, 8437778, 95) + buf_set_byte(b, 8437779, 77) +
    buf_set_byte(b, 8437780, 73) + buf_set_byte(b, 8437781, 83) + buf_set_byte(b, 8437782, 77) + buf_set_byte(b, 8437783, 65) +
    buf_set_byte(b, 8437784, 84) + buf_set_byte(b, 8437785, 67) + buf_set_byte(b, 8437786, 72) + buf_set_byte(b, 8437787, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 28) : 0 in
  w != 999999999 ? 40 : 40;

effect(mmap, write)
fn fail_bad_pinned(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 66) + buf_set_byte(b, 8437765, 65) + buf_set_byte(b, 8437766, 68) + buf_set_byte(b, 8437767, 95) +
    buf_set_byte(b, 8437768, 80) + buf_set_byte(b, 8437769, 73) + buf_set_byte(b, 8437770, 78) + buf_set_byte(b, 8437771, 78) +
    buf_set_byte(b, 8437772, 69) + buf_set_byte(b, 8437773, 68) + buf_set_byte(b, 8437774, 95) + buf_set_byte(b, 8437775, 70) +
    buf_set_byte(b, 8437776, 76) + buf_set_byte(b, 8437777, 65) + buf_set_byte(b, 8437778, 71) + buf_set_byte(b, 8437779, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 20) : 0 in
  w != 999999999 ? 50 : 50;

effect(mmap, write)
fn fail_read_a(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 82) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 65) + buf_set_byte(b, 8437767, 68) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 65) + buf_set_byte(b, 8437770, 95) + buf_set_byte(b, 8437771, 70) +
    buf_set_byte(b, 8437772, 65) + buf_set_byte(b, 8437773, 73) + buf_set_byte(b, 8437774, 76) + buf_set_byte(b, 8437775, 69) +
    buf_set_byte(b, 8437776, 68) + buf_set_byte(b, 8437777, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 18) : 0 in
  w != 999999999 ? 51 : 51;

effect(mmap, write)
fn fail_read_b(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 82) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 65) + buf_set_byte(b, 8437767, 68) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 66) + buf_set_byte(b, 8437770, 95) + buf_set_byte(b, 8437771, 70) +
    buf_set_byte(b, 8437772, 65) + buf_set_byte(b, 8437773, 73) + buf_set_byte(b, 8437774, 76) + buf_set_byte(b, 8437775, 69) +
    buf_set_byte(b, 8437776, 68) + buf_set_byte(b, 8437777, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 18) : 0 in
  w != 999999999 ? 52 : 52;

effect(mmap, write)
fn fail_hash_read(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 82) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 65) + buf_set_byte(b, 8437767, 68) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 70) + buf_set_byte(b, 8437770, 65) + buf_set_byte(b, 8437771, 73) +
    buf_set_byte(b, 8437772, 76) + buf_set_byte(b, 8437773, 69) + buf_set_byte(b, 8437774, 68) + buf_set_byte(b, 8437775, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 16) : 0 in
  w != 999999999 ? 60 : 60;

effect(mmap, write)
fn fail_selftest_sha(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 83) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 76) + buf_set_byte(b, 8437767, 70) +
    buf_set_byte(b, 8437768, 84) + buf_set_byte(b, 8437769, 69) + buf_set_byte(b, 8437770, 83) + buf_set_byte(b, 8437771, 84) +
    buf_set_byte(b, 8437772, 95) + buf_set_byte(b, 8437773, 83) + buf_set_byte(b, 8437774, 72) + buf_set_byte(b, 8437775, 65) +
    buf_set_byte(b, 8437776, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 17) : 0 in
  w != 999999999 ? 1 : 1;

effect(mmap, write)
fn fail_selftest_neg(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 69) + buf_set_byte(b, 8437761, 82) + buf_set_byte(b, 8437762, 82) + buf_set_byte(b, 8437763, 32) +
    buf_set_byte(b, 8437764, 83) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 76) + buf_set_byte(b, 8437767, 70) +
    buf_set_byte(b, 8437768, 84) + buf_set_byte(b, 8437769, 69) + buf_set_byte(b, 8437770, 83) + buf_set_byte(b, 8437771, 84) +
    buf_set_byte(b, 8437772, 95) + buf_set_byte(b, 8437773, 78) + buf_set_byte(b, 8437774, 69) + buf_set_byte(b, 8437775, 71) +
    buf_set_byte(b, 8437776, 10) in
  let w = z != 999999999 ? sys_write(2, b + 8437760, 17) : 0 in
  w != 999999999 ? 1 : 1;

effect(mmap, write)
fn emit_selftest_ok(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 71) + buf_set_byte(b, 8437761, 83) + buf_set_byte(b, 8437762, 95) + buf_set_byte(b, 8437763, 65) +
    buf_set_byte(b, 8437764, 82) + buf_set_byte(b, 8437765, 69) + buf_set_byte(b, 8437766, 78) + buf_set_byte(b, 8437767, 65) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 68) + buf_set_byte(b, 8437770, 69) + buf_set_byte(b, 8437771, 68) +
    buf_set_byte(b, 8437772, 85) + buf_set_byte(b, 8437773, 80) + buf_set_byte(b, 8437774, 95) + buf_set_byte(b, 8437775, 83) +
    buf_set_byte(b, 8437776, 69) + buf_set_byte(b, 8437777, 76) + buf_set_byte(b, 8437778, 70) + buf_set_byte(b, 8437779, 84) +
    buf_set_byte(b, 8437780, 69) + buf_set_byte(b, 8437781, 83) + buf_set_byte(b, 8437782, 84) + buf_set_byte(b, 8437783, 61) +
    buf_set_byte(b, 8437784, 80) + buf_set_byte(b, 8437785, 65) + buf_set_byte(b, 8437786, 83) + buf_set_byte(b, 8437787, 83) +
    buf_set_byte(b, 8437788, 32) + buf_set_byte(b, 8437789, 115) + buf_set_byte(b, 8437790, 104) + buf_set_byte(b, 8437791, 97) +
    buf_set_byte(b, 8437792, 50) + buf_set_byte(b, 8437793, 53) + buf_set_byte(b, 8437794, 54) + buf_set_byte(b, 8437795, 61) +
    buf_set_byte(b, 8437796, 49) + buf_set_byte(b, 8437797, 32) + buf_set_byte(b, 8437798, 110) + buf_set_byte(b, 8437799, 101) +
    buf_set_byte(b, 8437800, 103) + buf_set_byte(b, 8437801, 95) + buf_set_byte(b, 8437802, 109) + buf_set_byte(b, 8437803, 105) +
    buf_set_byte(b, 8437804, 115) + buf_set_byte(b, 8437805, 115) + buf_set_byte(b, 8437806, 105) + buf_set_byte(b, 8437807, 110) +
    buf_set_byte(b, 8437808, 103) + buf_set_byte(b, 8437809, 61) + buf_set_byte(b, 8437810, 49) + buf_set_byte(b, 8437811, 10) in
  z != 999999999 ? sys_write(1, b + 8437760, 52) : 0;

effect(mmap, write)
fn emit_ok_hdr(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 79) + buf_set_byte(b, 8437761, 75) + buf_set_byte(b, 8437762, 32) + buf_set_byte(b, 8437763, 115) +
    buf_set_byte(b, 8437764, 99) + buf_set_byte(b, 8437765, 111) + buf_set_byte(b, 8437766, 114) + buf_set_byte(b, 8437767, 101) +
    buf_set_byte(b, 8437768, 99) + buf_set_byte(b, 8437769, 97) + buf_set_byte(b, 8437770, 114) + buf_set_byte(b, 8437771, 100) +
    buf_set_byte(b, 8437772, 61) + buf_set_byte(b, 8437773, 65) + buf_set_byte(b, 8437774, 83) + buf_set_byte(b, 8437775, 67) +
    buf_set_byte(b, 8437776, 49) + buf_set_byte(b, 8437777, 32) + buf_set_byte(b, 8437778, 116) + buf_set_byte(b, 8437779, 97) +
    buf_set_byte(b, 8437780, 115) + buf_set_byte(b, 8437781, 107) + buf_set_byte(b, 8437782, 95) + buf_set_byte(b, 8437783, 99) +
    buf_set_byte(b, 8437784, 111) + buf_set_byte(b, 8437785, 117) + buf_set_byte(b, 8437786, 110) + buf_set_byte(b, 8437787, 116) +
    buf_set_byte(b, 8437788, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 29) : 0;

effect(mmap, write)
fn emit_pass_count(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 112) + buf_set_byte(b, 8437762, 97) + buf_set_byte(b, 8437763, 115) +
    buf_set_byte(b, 8437764, 115) + buf_set_byte(b, 8437765, 95) + buf_set_byte(b, 8437766, 99) + buf_set_byte(b, 8437767, 111) +
    buf_set_byte(b, 8437768, 117) + buf_set_byte(b, 8437769, 110) + buf_set_byte(b, 8437770, 116) + buf_set_byte(b, 8437771, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 12) : 0;

effect(mmap, write)
fn emit_retry_count(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 114) + buf_set_byte(b, 8437762, 101) + buf_set_byte(b, 8437763, 116) +
    buf_set_byte(b, 8437764, 114) + buf_set_byte(b, 8437765, 121) + buf_set_byte(b, 8437766, 95) + buf_set_byte(b, 8437767, 99) +
    buf_set_byte(b, 8437768, 111) + buf_set_byte(b, 8437769, 117) + buf_set_byte(b, 8437770, 110) + buf_set_byte(b, 8437771, 116) +
    buf_set_byte(b, 8437772, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 13) : 0;

effect(mmap, write)
fn emit_compile_ms(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 99) + buf_set_byte(b, 8437762, 111) + buf_set_byte(b, 8437763, 109) +
    buf_set_byte(b, 8437764, 112) + buf_set_byte(b, 8437765, 105) + buf_set_byte(b, 8437766, 108) + buf_set_byte(b, 8437767, 101) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 109) + buf_set_byte(b, 8437770, 115) + buf_set_byte(b, 8437771, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 12) : 0;

effect(mmap, write)
fn emit_elf_bytes(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 101) + buf_set_byte(b, 8437762, 108) + buf_set_byte(b, 8437763, 102) +
    buf_set_byte(b, 8437764, 95) + buf_set_byte(b, 8437765, 98) + buf_set_byte(b, 8437766, 121) + buf_set_byte(b, 8437767, 116) +
    buf_set_byte(b, 8437768, 101) + buf_set_byte(b, 8437769, 115) + buf_set_byte(b, 8437770, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 11) : 0;

effect(mmap, write)
fn emit_peak_rss(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 112) + buf_set_byte(b, 8437762, 101) + buf_set_byte(b, 8437763, 97) +
    buf_set_byte(b, 8437764, 107) + buf_set_byte(b, 8437765, 95) + buf_set_byte(b, 8437766, 114) + buf_set_byte(b, 8437767, 115) +
    buf_set_byte(b, 8437768, 115) + buf_set_byte(b, 8437769, 95) + buf_set_byte(b, 8437770, 107) + buf_set_byte(b, 8437771, 105) +
    buf_set_byte(b, 8437772, 98) + buf_set_byte(b, 8437773, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 14) : 0;

effect(mmap, write)
fn emit_total_tokens(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 116) + buf_set_byte(b, 8437762, 111) + buf_set_byte(b, 8437763, 116) +
    buf_set_byte(b, 8437764, 97) + buf_set_byte(b, 8437765, 108) + buf_set_byte(b, 8437766, 95) + buf_set_byte(b, 8437767, 116) +
    buf_set_byte(b, 8437768, 111) + buf_set_byte(b, 8437769, 107) + buf_set_byte(b, 8437770, 101) + buf_set_byte(b, 8437771, 110) +
    buf_set_byte(b, 8437772, 115) + buf_set_byte(b, 8437773, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 14) : 0;

effect(mmap, write)
fn emit_payload_sha(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 112) + buf_set_byte(b, 8437762, 97) + buf_set_byte(b, 8437763, 121) +
    buf_set_byte(b, 8437764, 108) + buf_set_byte(b, 8437765, 111) + buf_set_byte(b, 8437766, 97) + buf_set_byte(b, 8437767, 100) +
    buf_set_byte(b, 8437768, 95) + buf_set_byte(b, 8437769, 115) + buf_set_byte(b, 8437770, 104) + buf_set_byte(b, 8437771, 97) +
    buf_set_byte(b, 8437772, 50) + buf_set_byte(b, 8437773, 53) + buf_set_byte(b, 8437774, 54) + buf_set_byte(b, 8437775, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 16) : 0;

effect(mmap, write)
fn emit_nl(b:int) -> int =
  let z = buf_set_byte(b, 8437760, 10) in
  z != 999999999 ? sys_write(1, b + 8437760, 1) : 0;

effect(mmap, write)
fn emit_dedup_true(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 68) + buf_set_byte(b, 8437761, 69) + buf_set_byte(b, 8437762, 68) + buf_set_byte(b, 8437763, 85) +
    buf_set_byte(b, 8437764, 80) + buf_set_byte(b, 8437765, 61) + buf_set_byte(b, 8437766, 116) + buf_set_byte(b, 8437767, 114) +
    buf_set_byte(b, 8437768, 117) + buf_set_byte(b, 8437769, 101) in
  z != 999999999 ? sys_write(1, b + 8437760, 10) : 0;

effect(mmap, write)
fn emit_dedup_false(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 68) + buf_set_byte(b, 8437761, 69) + buf_set_byte(b, 8437762, 68) + buf_set_byte(b, 8437763, 85) +
    buf_set_byte(b, 8437764, 80) + buf_set_byte(b, 8437765, 61) + buf_set_byte(b, 8437766, 102) + buf_set_byte(b, 8437767, 97) +
    buf_set_byte(b, 8437768, 108) + buf_set_byte(b, 8437769, 115) + buf_set_byte(b, 8437770, 101) in
  z != 999999999 ? sys_write(1, b + 8437760, 11) : 0;

effect(mmap, write)
fn emit_keep_pinned(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 97) + buf_set_byte(b, 8437762, 99) + buf_set_byte(b, 8437763, 116) +
    buf_set_byte(b, 8437764, 105) + buf_set_byte(b, 8437765, 111) + buf_set_byte(b, 8437766, 110) + buf_set_byte(b, 8437767, 61) +
    buf_set_byte(b, 8437768, 75) + buf_set_byte(b, 8437769, 69) + buf_set_byte(b, 8437770, 69) + buf_set_byte(b, 8437771, 80) +
    buf_set_byte(b, 8437772, 95) + buf_set_byte(b, 8437773, 80) + buf_set_byte(b, 8437774, 73) + buf_set_byte(b, 8437775, 78) +
    buf_set_byte(b, 8437776, 78) + buf_set_byte(b, 8437777, 69) + buf_set_byte(b, 8437778, 68) + buf_set_byte(b, 8437779, 32) +
    buf_set_byte(b, 8437780, 115) + buf_set_byte(b, 8437781, 104) + buf_set_byte(b, 8437782, 97) + buf_set_byte(b, 8437783, 95) +
    buf_set_byte(b, 8437784, 97) + buf_set_byte(b, 8437785, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 26) : 0;

effect(mmap, write)
fn emit_sha_b(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 115) + buf_set_byte(b, 8437762, 104) + buf_set_byte(b, 8437763, 97) +
    buf_set_byte(b, 8437764, 95) + buf_set_byte(b, 8437765, 98) + buf_set_byte(b, 8437766, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 7) : 0;

effect(mmap, write)
fn emit_prune_dup(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 68) + buf_set_byte(b, 8437761, 69) + buf_set_byte(b, 8437762, 68) + buf_set_byte(b, 8437763, 85) +
    buf_set_byte(b, 8437764, 80) + buf_set_byte(b, 8437765, 61) + buf_set_byte(b, 8437766, 116) + buf_set_byte(b, 8437767, 114) +
    buf_set_byte(b, 8437768, 117) + buf_set_byte(b, 8437769, 101) + buf_set_byte(b, 8437770, 32) + buf_set_byte(b, 8437771, 97) +
    buf_set_byte(b, 8437772, 99) + buf_set_byte(b, 8437773, 116) + buf_set_byte(b, 8437774, 105) + buf_set_byte(b, 8437775, 111) +
    buf_set_byte(b, 8437776, 110) + buf_set_byte(b, 8437777, 61) + buf_set_byte(b, 8437778, 80) + buf_set_byte(b, 8437779, 82) +
    buf_set_byte(b, 8437780, 85) + buf_set_byte(b, 8437781, 78) + buf_set_byte(b, 8437782, 69) + buf_set_byte(b, 8437783, 95) +
    buf_set_byte(b, 8437784, 68) + buf_set_byte(b, 8437785, 85) + buf_set_byte(b, 8437786, 80) + buf_set_byte(b, 8437787, 76) +
    buf_set_byte(b, 8437788, 73) + buf_set_byte(b, 8437789, 67) + buf_set_byte(b, 8437790, 65) + buf_set_byte(b, 8437791, 84) +
    buf_set_byte(b, 8437792, 69) + buf_set_byte(b, 8437793, 32) + buf_set_byte(b, 8437794, 115) + buf_set_byte(b, 8437795, 104) +
    buf_set_byte(b, 8437796, 97) + buf_set_byte(b, 8437797, 50) + buf_set_byte(b, 8437798, 53) + buf_set_byte(b, 8437799, 54) +
    buf_set_byte(b, 8437800, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 41) : 0;

effect(mmap, write)
fn emit_saved_bytes(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 115) + buf_set_byte(b, 8437762, 97) + buf_set_byte(b, 8437763, 118) +
    buf_set_byte(b, 8437764, 101) + buf_set_byte(b, 8437765, 100) + buf_set_byte(b, 8437766, 95) + buf_set_byte(b, 8437767, 98) +
    buf_set_byte(b, 8437768, 121) + buf_set_byte(b, 8437769, 116) + buf_set_byte(b, 8437770, 101) + buf_set_byte(b, 8437771, 115) +
    buf_set_byte(b, 8437772, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 13) : 0;

effect(mmap, write)
fn emit_keep_dist(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 68) + buf_set_byte(b, 8437761, 69) + buf_set_byte(b, 8437762, 68) + buf_set_byte(b, 8437763, 85) +
    buf_set_byte(b, 8437764, 80) + buf_set_byte(b, 8437765, 61) + buf_set_byte(b, 8437766, 102) + buf_set_byte(b, 8437767, 97) +
    buf_set_byte(b, 8437768, 108) + buf_set_byte(b, 8437769, 115) + buf_set_byte(b, 8437770, 101) + buf_set_byte(b, 8437771, 32) +
    buf_set_byte(b, 8437772, 97) + buf_set_byte(b, 8437773, 99) + buf_set_byte(b, 8437774, 116) + buf_set_byte(b, 8437775, 105) +
    buf_set_byte(b, 8437776, 111) + buf_set_byte(b, 8437777, 110) + buf_set_byte(b, 8437778, 61) + buf_set_byte(b, 8437779, 75) +
    buf_set_byte(b, 8437780, 69) + buf_set_byte(b, 8437781, 69) + buf_set_byte(b, 8437782, 80) + buf_set_byte(b, 8437783, 95) +
    buf_set_byte(b, 8437784, 68) + buf_set_byte(b, 8437785, 73) + buf_set_byte(b, 8437786, 83) + buf_set_byte(b, 8437787, 84) +
    buf_set_byte(b, 8437788, 73) + buf_set_byte(b, 8437789, 78) + buf_set_byte(b, 8437790, 67) + buf_set_byte(b, 8437791, 84) +
    buf_set_byte(b, 8437792, 32) + buf_set_byte(b, 8437793, 115) + buf_set_byte(b, 8437794, 104) + buf_set_byte(b, 8437795, 97) +
    buf_set_byte(b, 8437796, 95) + buf_set_byte(b, 8437797, 97) + buf_set_byte(b, 8437798, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 39) : 0;

effect(mmap, write)
fn emit_hash_pfx(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 115) + buf_set_byte(b, 8437761, 104) + buf_set_byte(b, 8437762, 97) + buf_set_byte(b, 8437763, 50) +
    buf_set_byte(b, 8437764, 53) + buf_set_byte(b, 8437765, 54) + buf_set_byte(b, 8437766, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 7) : 0;

effect(mmap, write)
fn emit_bytes_pfx(b:int) -> int =
  let z =
    buf_set_byte(b, 8437760, 32) + buf_set_byte(b, 8437761, 98) + buf_set_byte(b, 8437762, 121) + buf_set_byte(b, 8437763, 116) +
    buf_set_byte(b, 8437764, 101) + buf_set_byte(b, 8437765, 115) + buf_set_byte(b, 8437766, 61) in
  z != 999999999 ? sys_write(1, b + 8437760, 7) : 0;


effect(mmap)
fn lit_eq(b:int, off:int, ln:int, c0:int, c1:int, c2:int) -> int =
  ln >= 3 && buf_byte(b, off) == c0 && buf_byte(b, off + 1) == c1 && buf_byte(b, off + 2) == c2 ? 1 : 0;

effect(mmap)
fn is_mode_selftest(b:int, ln:int) -> int =
  ln == 10 && buf_byte(b, 5120) == 45 && buf_byte(b, 5121) == 45 && buf_byte(b, 5122) == 115 &&
  buf_byte(b, 5123) == 101 && buf_byte(b, 5124) == 108 && buf_byte(b, 5125) == 102 &&
  buf_byte(b, 5126) == 116 && buf_byte(b, 5127) == 101 && buf_byte(b, 5128) == 115 && buf_byte(b, 5129) == 116 ? 1 : 0;

effect(mmap)
fn is_mode_verify(b:int, ln:int) -> int =
  ln == 16 && buf_byte(b, 5120) == 118 && buf_byte(b, 5121) == 101 && buf_byte(b, 5122) == 114 &&
  buf_byte(b, 5123) == 105 && buf_byte(b, 5124) == 102 && buf_byte(b, 5125) == 121 &&
  buf_byte(b, 5126) == 45 && buf_byte(b, 5127) == 115 && buf_byte(b, 5128) == 99 && buf_byte(b, 5129) == 111 &&
  buf_byte(b, 5130) == 114 && buf_byte(b, 5131) == 101 && buf_byte(b, 5132) == 99 && buf_byte(b, 5133) == 97 &&
  buf_byte(b, 5134) == 114 && buf_byte(b, 5135) == 100 ? 1 : 0;

effect(mmap)
fn is_mode_dedup(b:int, ln:int) -> int =
  ln == 11 && buf_byte(b, 5120) == 99 && buf_byte(b, 5121) == 104 && buf_byte(b, 5122) == 101 &&
  buf_byte(b, 5123) == 99 && buf_byte(b, 5124) == 107 && buf_byte(b, 5125) == 45 &&
  buf_byte(b, 5126) == 100 && buf_byte(b, 5127) == 101 && buf_byte(b, 5128) == 100 &&
  buf_byte(b, 5129) == 117 && buf_byte(b, 5130) == 112 ? 1 : 0;

effect(mmap)
fn is_mode_hash(b:int, ln:int) -> int =
  ln == 9 && buf_byte(b, 5120) == 104 && buf_byte(b, 5121) == 97 && buf_byte(b, 5122) == 115 &&
  buf_byte(b, 5123) == 104 && buf_byte(b, 5124) == 45 && buf_byte(b, 5125) == 102 &&
  buf_byte(b, 5126) == 105 && buf_byte(b, 5127) == 108 && buf_byte(b, 5128) == 101 ? 1 : 0;

effect(mmap, openat, fstat, read, close, write)
fn cmd_verify_scorecard(b:int, path_off:int) -> int =
  let b1 = read_regular_file(b, path_off, 16384, 4194304) in
  let rc = rd64(b1, 1944) in
  rc == (0 - 2) ? fail_open_or_symlink(b1) :
  rc == (0 - 4) ? fail_not_regular(b1) :
  rc == (0 - 5) ? fail_file_too_large(b1) :
  rc < 0 ? fail_read_failed(b1) : (
    let fsize = rd64(b1, 1920) in
    fsize < 128 ? fail_truncated_header(b1) :
    (buf_byte(b1, 16384) != 65 || buf_byte(b1, 16385) != 83 || buf_byte(b1, 16386) != 67 || buf_byte(b1, 16387) != 49) ? fail_bad_magic(b1) :
    rd16(b1, 16388) != 1 ? fail_bad_version(b1) : (
      let flags = rd16(b1, 16390) in
      (flags & 65504) != 0 ? fail_unknown_flags(b1) :
      is_all_zero(b1, 16384 + 104, 24) == 0 ? fail_nonzero_reserved(b1) :
      (flags & 1) == 0 ? fail_parity_not_ok(b1) :
      (flags & 2) == 0 ? fail_not_deterministic(b1) : (
        let task_count = rd32(b1, 16392) in
        let pass_count = rd32(b1, 16396) in
        let retry_count = rd32(b1, 16400) in
        let compile_ms = rd32(b1, 16404) in
        let elf_bytes = rd32(b1, 16408) in
        let peak_rss = rd32(b1, 16412) in
        let total_tokens = rd32(b1, 16416) in
        let payload_len = rd32(b1, 16420) in
        ((flags & 16) != 0 && (task_count == 0 || task_count > 50)) ? fail_bad_task_count(b1) :
        ((flags & 16) == 0 && (task_count < 30 || task_count > 50)) ? fail_arena_task_range(b1) :
        pass_count != task_count ? fail_pass_mismatch(b1) :
        compile_ms == 0 ? fail_zero_compile_ms(b1) :
        elf_bytes == 0 ? fail_zero_elf_bytes(b1) :
        peak_rss == 0 ? fail_zero_peak_rss(b1) :
        payload_len != (fsize - 128) ? fail_payload_len(b1) :
        is_all_zero(b1, 16384 + 72, 32) == 1 ? fail_zero_baseline(b1) : (
          let bh = sha256_buf_hex(b1, 16384 + 128, payload_len) in
          cmp_buf_eq(bh, 1600, 16384 + 40, 32) == 0 ? fail_payload_sha(bh) : (
            let w0 = emit_ok_hdr(bh) in
            let w1 = w0 != 999999999 ? write_u64_dec(bh, 1, task_count) : 0 in
            let w2 = w1 != 999999999 ? emit_pass_count(bh) : 0 in
            let w3 = w2 != 999999999 ? write_u64_dec(bh, 1, pass_count) : 0 in
            let w4 = w3 != 999999999 ? emit_retry_count(bh) : 0 in
            let w5 = w4 != 999999999 ? write_u64_dec(bh, 1, retry_count) : 0 in
            let w6 = w5 != 999999999 ? emit_compile_ms(bh) : 0 in
            let w7 = w6 != 999999999 ? write_u64_dec(bh, 1, compile_ms) : 0 in
            let w8 = w7 != 999999999 ? emit_elf_bytes(bh) : 0 in
            let w9 = w8 != 999999999 ? write_u64_dec(bh, 1, elf_bytes) : 0 in
            let w10 = w9 != 999999999 ? emit_peak_rss(bh) : 0 in
            let w11 = w10 != 999999999 ? write_u64_dec(bh, 1, peak_rss) : 0 in
            let w12 = w11 != 999999999 ? emit_total_tokens(bh) : 0 in
            let w13 = w12 != 999999999 ? write_u64_dec(bh, 1, total_tokens) : 0 in
            let w14 = w13 != 999999999 ? emit_payload_sha(bh) : 0 in
            let w15 = w14 != 999999999 ? sys_write(1, bh + 1664, 64) : 0 in
            let w16 = w15 != 999999999 ? emit_nl(bh) : 0 in
            w16 != 999999999 ? 0 : 0
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, close, write)
fn cmd_check_dedup(b:int) -> int =
  let b1 = copy_argv_z(b, 4, 8192, 64) in
  let pl = rd64(b1, 1808) in
  let p0 = buf_byte(b1, 8192) in
  (pl != 1 || (p0 != 48 && p0 != 49)) ? fail_bad_pinned(b1) : (
    let pinned = p0 == 49 ? 1 : 0 in
    let b2 = copy_argv_z(b1, 2, 6144, 1023) in
    let b3 = copy_argv_z(b2, 3, 7168, 1023) in
    let ba = read_regular_file(b3, 6144, 16384, 4194304) in
    rd64(ba, 1944) < 0 ? fail_read_a(ba) : (
      let la = rd64(ba, 1920) in
      let bb = read_regular_file(ba, 7168, 4227072, 4194304) in
      rd64(bb, 1944) < 0 ? fail_read_b(bb) : (
        let lb = rd64(bb, 1920) in
        let bha = sha256_buf_hex(bb, 16384, la) in
        let bc1 = copy_bytes(bha, 1664, 4352, 64) in
        let bc2 = copy_bytes(bc1, 1600, 4480, 32) in
        let bhb = sha256_buf_hex(bc2, 4227072, lb) in
        let bc3 = copy_bytes(bhb, 1664, 4416, 64) in
        let same = (la == lb && cmp_buf_eq(bc3, 4480, 1600, 32) == 1) ? 1 : 0 in
        pinned == 1 ? (
          let w0 = same == 1 ? emit_dedup_true(bc3) : emit_dedup_false(bc3) in
          let w1 = w0 != 999999999 ? emit_keep_pinned(bc3) : 0 in
          let w2 = w1 != 999999999 ? sys_write(1, bc3 + 4352, 64) : 0 in
          let w3 = w2 != 999999999 ? emit_sha_b(bc3) : 0 in
          let w4 = w3 != 999999999 ? sys_write(1, bc3 + 4416, 64) : 0 in
          let w5 = w4 != 999999999 ? emit_nl(bc3) : 0 in
          w5 != 999999999 ? 0 : 0
        ) : same == 1 ? (
          let w0 = emit_prune_dup(bc3) in
          let w1 = w0 != 999999999 ? sys_write(1, bc3 + 4352, 64) : 0 in
          let w2 = w1 != 999999999 ? emit_saved_bytes(bc3) : 0 in
          let w3 = w2 != 999999999 ? write_u64_dec(bc3, 1, lb) : 0 in
          let w4 = w3 != 999999999 ? emit_nl(bc3) : 0 in
          w4 != 999999999 ? 0 : 0
        ) : (
          let w0 = emit_keep_dist(bc3) in
          let w1 = w0 != 999999999 ? sys_write(1, bc3 + 4352, 64) : 0 in
          let w2 = w1 != 999999999 ? emit_sha_b(bc3) : 0 in
          let w3 = w2 != 999999999 ? sys_write(1, bc3 + 4416, 64) : 0 in
          let w4 = w3 != 999999999 ? emit_nl(bc3) : 0 in
          w4 != 999999999 ? 0 : 0
        )
      )
    )
  );

effect(mmap, openat, fstat, read, close, write)
fn cmd_hash_file(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 6144, 1023) in
  let br = read_regular_file(b1, 6144, 16384, 4194304) in
  rd64(br, 1944) < 0 ? fail_hash_read(br) : (
    let ln = rd64(br, 1920) in
    let bh = sha256_buf_hex(br, 16384, ln) in
    let w0 = emit_hash_pfx(bh) in
    let w1 = w0 != 999999999 ? sys_write(1, bh + 1664, 64) : 0 in
    let w2 = w1 != 999999999 ? emit_bytes_pfx(bh) : 0 in
    let w3 = w2 != 999999999 ? write_u64_dec(bh, 1, ln) : 0 in
    let w4 = w3 != 999999999 ? emit_nl(bh) : 0 in
    w4 != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  let z0 = buf_set_byte(b, 16384, 97) + buf_set_byte(b, 16385, 98) + buf_set_byte(b, 16386, 99) in
  let bh = z0 != 999999999 ? sha256_buf_hex(b, 16384, 3) : b in
  // Check first 8 chars "ba7816bf" and last 8 chars "f20015ad" and a couple mid bytes
  (buf_byte(bh, 1664) == 98 && buf_byte(bh, 1665) == 97 && buf_byte(bh, 1666) == 55 && buf_byte(bh, 1667) == 56 &&
   buf_byte(bh, 1668) == 49 && buf_byte(bh, 1669) == 54 && buf_byte(bh, 1670) == 98 && buf_byte(bh, 1671) == 102 &&
   buf_byte(bh, 1720) == 102 && buf_byte(bh, 1721) == 50 && buf_byte(bh, 1722) == 48 && buf_byte(bh, 1723) == 48 &&
   buf_byte(bh, 1724) == 49 && buf_byte(bh, 1725) == 53 && buf_byte(bh, 1726) == 97 && buf_byte(bh, 1727) == 100) ?
    (let w = emit_selftest_ok(bh) in w != 999999999 ? 0 : 0) : fail_selftest_sha(bh);

effect(mmap, openat, fstat, read, close, write, exit)
fn main() -> int =
  let b = sys_mmap_rw(16777216) in
  let argc = cli_argc() in
  argc < 2 ? sys_exit(fail_usage(b)) : (
    let b1 = copy_argv_z(b, 1, 5120, 64) in
    let ml = rd64(b1, 1808) in
    (is_mode_selftest(b1, ml) == 1 && argc == 2) ? sys_exit(cmd_selftest(b1)) :
    (is_mode_verify(b1, ml) == 1 && argc == 3) ? (
      let b2 = copy_argv_z(b1, 2, 6144, 1023) in
      sys_exit(cmd_verify_scorecard(b2, 6144))
    ) :
    (is_mode_dedup(b1, ml) == 1 && argc == 5) ? sys_exit(cmd_check_dedup(b1)) :
    (is_mode_hash(b1, ml) == 1 && argc == 3) ? sys_exit(cmd_hash_file(b1)) :
    sys_exit(fail_usage(b1))
  );
