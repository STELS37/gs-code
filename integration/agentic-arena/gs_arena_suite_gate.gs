// Pure-GS zero-libc replacement for integration/agentic-arena/gs_arena_suite_gate.c
// Pins P1 gs_arena_dedup_gate.elf (119997 B, 3ceefba4)
// Pins P2 gs_arena_dedup_scanner.elf (130797 B, 22305c6e)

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

effect(mmap)
fn load_pin_p1(b:int) -> int =
  let z =
    buf_set_byte(b, 4352, 60) + buf_set_byte(b, 4353, 238) + buf_set_byte(b, 4354, 251) + buf_set_byte(b, 4355, 164) +
    buf_set_byte(b, 4356, 127) + buf_set_byte(b, 4357, 190) + buf_set_byte(b, 4358, 129) + buf_set_byte(b, 4359, 184) +
    buf_set_byte(b, 4360, 0) + buf_set_byte(b, 4361, 179) + buf_set_byte(b, 4362, 210) + buf_set_byte(b, 4363, 106) +
    buf_set_byte(b, 4364, 120) + buf_set_byte(b, 4365, 232) + buf_set_byte(b, 4366, 216) + buf_set_byte(b, 4367, 168) +
    buf_set_byte(b, 4368, 165) + buf_set_byte(b, 4369, 85) + buf_set_byte(b, 4370, 24) + buf_set_byte(b, 4371, 36) +
    buf_set_byte(b, 4372, 229) + buf_set_byte(b, 4373, 12) + buf_set_byte(b, 4374, 93) + buf_set_byte(b, 4375, 54) +
    buf_set_byte(b, 4376, 105) + buf_set_byte(b, 4377, 254) + buf_set_byte(b, 4378, 60) + buf_set_byte(b, 4379, 78) +
    buf_set_byte(b, 4380, 216) + buf_set_byte(b, 4381, 97) + buf_set_byte(b, 4382, 4) + buf_set_byte(b, 4383, 23) in
  z != 999999999 ? b : b;

effect(mmap)
fn load_pin_p2(b:int) -> int =
  let z =
    buf_set_byte(b, 4416, 34) + buf_set_byte(b, 4417, 48) + buf_set_byte(b, 4418, 92) + buf_set_byte(b, 4419, 110) +
    buf_set_byte(b, 4420, 24) + buf_set_byte(b, 4421, 134) + buf_set_byte(b, 4422, 183) + buf_set_byte(b, 4423, 230) +
    buf_set_byte(b, 4424, 55) + buf_set_byte(b, 4425, 59) + buf_set_byte(b, 4426, 164) + buf_set_byte(b, 4427, 0) +
    buf_set_byte(b, 4428, 96) + buf_set_byte(b, 4429, 159) + buf_set_byte(b, 4430, 85) + buf_set_byte(b, 4431, 173) +
    buf_set_byte(b, 4432, 250) + buf_set_byte(b, 4433, 38) + buf_set_byte(b, 4434, 57) + buf_set_byte(b, 4435, 189) +
    buf_set_byte(b, 4436, 134) + buf_set_byte(b, 4437, 36) + buf_set_byte(b, 4438, 105) + buf_set_byte(b, 4439, 197) +
    buf_set_byte(b, 4440, 91) + buf_set_byte(b, 4441, 245) + buf_set_byte(b, 4442, 14) + buf_set_byte(b, 4443, 109) +
    buf_set_byte(b, 4444, 177) + buf_set_byte(b, 4445, 89) + buf_set_byte(b, 4446, 208) + buf_set_byte(b, 4447, 248) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn fail_usage(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 85) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 65) + buf_set_byte(b, 4227079, 71) +
    buf_set_byte(b, 4227080, 69) + buf_set_byte(b, 4227081, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 10) : 0 in
  w != 999999999 ? 2 : 2;

effect(mmap, write)
fn fail_p1_open(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 80) + buf_set_byte(b, 4227077, 73) + buf_set_byte(b, 4227078, 78) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 79) + buf_set_byte(b, 4227081, 80) + buf_set_byte(b, 4227082, 69) + buf_set_byte(b, 4227083, 78) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 79) + buf_set_byte(b, 4227086, 82) + buf_set_byte(b, 4227087, 95) +
    buf_set_byte(b, 4227088, 83) + buf_set_byte(b, 4227089, 89) + buf_set_byte(b, 4227090, 77) + buf_set_byte(b, 4227091, 76) +
    buf_set_byte(b, 4227092, 73) + buf_set_byte(b, 4227093, 78) + buf_set_byte(b, 4227094, 75) + buf_set_byte(b, 4227095, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 24) : 0 in
  w != 999999999 ? 10 : 10;

effect(mmap, write)
fn fail_p1_not_reg(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 80) + buf_set_byte(b, 4227077, 73) + buf_set_byte(b, 4227078, 78) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 78) + buf_set_byte(b, 4227081, 79) + buf_set_byte(b, 4227082, 84) + buf_set_byte(b, 4227083, 95) +
    buf_set_byte(b, 4227084, 82) + buf_set_byte(b, 4227085, 69) + buf_set_byte(b, 4227086, 71) + buf_set_byte(b, 4227087, 85) +
    buf_set_byte(b, 4227088, 76) + buf_set_byte(b, 4227089, 65) + buf_set_byte(b, 4227090, 82) + buf_set_byte(b, 4227091, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 20) : 0 in
  w != 999999999 ? 11 : 11;

effect(mmap, write)
fn fail_p1_read(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 80) + buf_set_byte(b, 4227077, 73) + buf_set_byte(b, 4227078, 78) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 82) + buf_set_byte(b, 4227081, 69) + buf_set_byte(b, 4227082, 65) + buf_set_byte(b, 4227083, 68) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 70) + buf_set_byte(b, 4227086, 65) + buf_set_byte(b, 4227087, 73) +
    buf_set_byte(b, 4227088, 76) + buf_set_byte(b, 4227089, 69) + buf_set_byte(b, 4227090, 68) + buf_set_byte(b, 4227091, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 20) : 0 in
  w != 999999999 ? 12 : 12;

effect(mmap, write)
fn fail_p1_size(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 80) + buf_set_byte(b, 4227077, 73) + buf_set_byte(b, 4227078, 78) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 83) + buf_set_byte(b, 4227081, 73) + buf_set_byte(b, 4227082, 90) + buf_set_byte(b, 4227083, 69) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 77) + buf_set_byte(b, 4227086, 73) + buf_set_byte(b, 4227087, 83) +
    buf_set_byte(b, 4227088, 77) + buf_set_byte(b, 4227089, 65) + buf_set_byte(b, 4227090, 84) + buf_set_byte(b, 4227091, 67) +
    buf_set_byte(b, 4227092, 72) + buf_set_byte(b, 4227093, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 22) : 0 in
  w != 999999999 ? 13 : 13;

effect(mmap, write)
fn fail_p1_sha(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 80) + buf_set_byte(b, 4227077, 73) + buf_set_byte(b, 4227078, 78) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 83) + buf_set_byte(b, 4227081, 72) + buf_set_byte(b, 4227082, 65) + buf_set_byte(b, 4227083, 50) +
    buf_set_byte(b, 4227084, 53) + buf_set_byte(b, 4227085, 54) + buf_set_byte(b, 4227086, 95) + buf_set_byte(b, 4227087, 77) +
    buf_set_byte(b, 4227088, 73) + buf_set_byte(b, 4227089, 83) + buf_set_byte(b, 4227090, 77) + buf_set_byte(b, 4227091, 65) +
    buf_set_byte(b, 4227092, 84) + buf_set_byte(b, 4227093, 67) + buf_set_byte(b, 4227094, 72) + buf_set_byte(b, 4227095, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 24) : 0 in
  w != 999999999 ? 14 : 14;

effect(mmap, write)
fn fail_p2_open(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 80) + buf_set_byte(b, 4227077, 73) + buf_set_byte(b, 4227078, 78) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 79) + buf_set_byte(b, 4227081, 80) + buf_set_byte(b, 4227082, 69) + buf_set_byte(b, 4227083, 78) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 79) + buf_set_byte(b, 4227086, 82) + buf_set_byte(b, 4227087, 95) +
    buf_set_byte(b, 4227088, 83) + buf_set_byte(b, 4227089, 89) + buf_set_byte(b, 4227090, 77) + buf_set_byte(b, 4227091, 76) +
    buf_set_byte(b, 4227092, 73) + buf_set_byte(b, 4227093, 78) + buf_set_byte(b, 4227094, 75) + buf_set_byte(b, 4227095, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 24) : 0 in
  w != 999999999 ? 20 : 20;

effect(mmap, write)
fn fail_p2_not_reg(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 80) + buf_set_byte(b, 4227077, 73) + buf_set_byte(b, 4227078, 78) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 78) + buf_set_byte(b, 4227081, 79) + buf_set_byte(b, 4227082, 84) + buf_set_byte(b, 4227083, 95) +
    buf_set_byte(b, 4227084, 82) + buf_set_byte(b, 4227085, 69) + buf_set_byte(b, 4227086, 71) + buf_set_byte(b, 4227087, 85) +
    buf_set_byte(b, 4227088, 76) + buf_set_byte(b, 4227089, 65) + buf_set_byte(b, 4227090, 82) + buf_set_byte(b, 4227091, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 20) : 0 in
  w != 999999999 ? 21 : 21;

effect(mmap, write)
fn fail_p2_read(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 80) + buf_set_byte(b, 4227077, 73) + buf_set_byte(b, 4227078, 78) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 82) + buf_set_byte(b, 4227081, 69) + buf_set_byte(b, 4227082, 65) + buf_set_byte(b, 4227083, 68) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 70) + buf_set_byte(b, 4227086, 65) + buf_set_byte(b, 4227087, 73) +
    buf_set_byte(b, 4227088, 76) + buf_set_byte(b, 4227089, 69) + buf_set_byte(b, 4227090, 68) + buf_set_byte(b, 4227091, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 20) : 0 in
  w != 999999999 ? 22 : 22;

effect(mmap, write)
fn fail_p2_size(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 80) + buf_set_byte(b, 4227077, 73) + buf_set_byte(b, 4227078, 78) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 83) + buf_set_byte(b, 4227081, 73) + buf_set_byte(b, 4227082, 90) + buf_set_byte(b, 4227083, 69) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 77) + buf_set_byte(b, 4227086, 73) + buf_set_byte(b, 4227087, 83) +
    buf_set_byte(b, 4227088, 77) + buf_set_byte(b, 4227089, 65) + buf_set_byte(b, 4227090, 84) + buf_set_byte(b, 4227091, 67) +
    buf_set_byte(b, 4227092, 72) + buf_set_byte(b, 4227093, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 22) : 0 in
  w != 999999999 ? 23 : 23;

effect(mmap, write)
fn fail_p2_sha(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 80) + buf_set_byte(b, 4227077, 73) + buf_set_byte(b, 4227078, 78) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 83) + buf_set_byte(b, 4227081, 72) + buf_set_byte(b, 4227082, 65) + buf_set_byte(b, 4227083, 50) +
    buf_set_byte(b, 4227084, 53) + buf_set_byte(b, 4227085, 54) + buf_set_byte(b, 4227086, 95) + buf_set_byte(b, 4227087, 77) +
    buf_set_byte(b, 4227088, 73) + buf_set_byte(b, 4227089, 83) + buf_set_byte(b, 4227090, 77) + buf_set_byte(b, 4227091, 65) +
    buf_set_byte(b, 4227092, 84) + buf_set_byte(b, 4227093, 67) + buf_set_byte(b, 4227094, 72) + buf_set_byte(b, 4227095, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 24) : 0 in
  w != 999999999 ? 24 : 24;

effect(mmap, write)
fn fail_asc_open(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 79) + buf_set_byte(b, 4227081, 80) + buf_set_byte(b, 4227082, 69) + buf_set_byte(b, 4227083, 78) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 79) + buf_set_byte(b, 4227086, 82) + buf_set_byte(b, 4227087, 95) +
    buf_set_byte(b, 4227088, 83) + buf_set_byte(b, 4227089, 89) + buf_set_byte(b, 4227090, 77) + buf_set_byte(b, 4227091, 76) +
    buf_set_byte(b, 4227092, 73) + buf_set_byte(b, 4227093, 78) + buf_set_byte(b, 4227094, 75) + buf_set_byte(b, 4227095, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 24) : 0 in
  w != 999999999 ? 30 : 30;

effect(mmap, write)
fn fail_asc_not_reg(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 78) + buf_set_byte(b, 4227081, 79) + buf_set_byte(b, 4227082, 84) + buf_set_byte(b, 4227083, 95) +
    buf_set_byte(b, 4227084, 82) + buf_set_byte(b, 4227085, 69) + buf_set_byte(b, 4227086, 71) + buf_set_byte(b, 4227087, 85) +
    buf_set_byte(b, 4227088, 76) + buf_set_byte(b, 4227089, 65) + buf_set_byte(b, 4227090, 82) + buf_set_byte(b, 4227091, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 20) : 0 in
  w != 999999999 ? 31 : 31;

effect(mmap, write)
fn fail_asc_read(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 82) + buf_set_byte(b, 4227081, 69) + buf_set_byte(b, 4227082, 65) + buf_set_byte(b, 4227083, 68) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 70) + buf_set_byte(b, 4227086, 65) + buf_set_byte(b, 4227087, 73) +
    buf_set_byte(b, 4227088, 76) + buf_set_byte(b, 4227089, 69) + buf_set_byte(b, 4227090, 68) + buf_set_byte(b, 4227091, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 20) : 0 in
  w != 999999999 ? 32 : 32;

effect(mmap, write)
fn fail_asc_trunc(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 84) + buf_set_byte(b, 4227081, 82) + buf_set_byte(b, 4227082, 85) + buf_set_byte(b, 4227083, 78) +
    buf_set_byte(b, 4227084, 67) + buf_set_byte(b, 4227085, 65) + buf_set_byte(b, 4227086, 84) + buf_set_byte(b, 4227087, 69) +
    buf_set_byte(b, 4227088, 68) + buf_set_byte(b, 4227089, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 18) : 0 in
  w != 999999999 ? 33 : 33;

effect(mmap, write)
fn fail_asc_magic(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 66) + buf_set_byte(b, 4227081, 65) + buf_set_byte(b, 4227082, 68) + buf_set_byte(b, 4227083, 95) +
    buf_set_byte(b, 4227084, 77) + buf_set_byte(b, 4227085, 65) + buf_set_byte(b, 4227086, 71) + buf_set_byte(b, 4227087, 73) +
    buf_set_byte(b, 4227088, 67) + buf_set_byte(b, 4227089, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 18) : 0 in
  w != 999999999 ? 34 : 34;

effect(mmap, write)
fn fail_asc_ver(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 66) + buf_set_byte(b, 4227081, 65) + buf_set_byte(b, 4227082, 68) + buf_set_byte(b, 4227083, 95) +
    buf_set_byte(b, 4227084, 86) + buf_set_byte(b, 4227085, 69) + buf_set_byte(b, 4227086, 82) + buf_set_byte(b, 4227087, 83) +
    buf_set_byte(b, 4227088, 73) + buf_set_byte(b, 4227089, 79) + buf_set_byte(b, 4227090, 78) + buf_set_byte(b, 4227091, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 20) : 0 in
  w != 999999999 ? 35 : 35;

effect(mmap, write)
fn fail_asc_flags(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 85) + buf_set_byte(b, 4227081, 78) + buf_set_byte(b, 4227082, 75) + buf_set_byte(b, 4227083, 78) +
    buf_set_byte(b, 4227084, 79) + buf_set_byte(b, 4227085, 87) + buf_set_byte(b, 4227086, 78) + buf_set_byte(b, 4227087, 95) +
    buf_set_byte(b, 4227088, 70) + buf_set_byte(b, 4227089, 76) + buf_set_byte(b, 4227090, 65) + buf_set_byte(b, 4227091, 71) +
    buf_set_byte(b, 4227092, 83) + buf_set_byte(b, 4227093, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 22) : 0 in
  w != 999999999 ? 36 : 36;

effect(mmap, write)
fn fail_asc_res(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 78) + buf_set_byte(b, 4227081, 79) + buf_set_byte(b, 4227082, 78) + buf_set_byte(b, 4227083, 90) +
    buf_set_byte(b, 4227084, 69) + buf_set_byte(b, 4227085, 82) + buf_set_byte(b, 4227086, 79) + buf_set_byte(b, 4227087, 95) +
    buf_set_byte(b, 4227088, 82) + buf_set_byte(b, 4227089, 69) + buf_set_byte(b, 4227090, 83) + buf_set_byte(b, 4227091, 69) +
    buf_set_byte(b, 4227092, 82) + buf_set_byte(b, 4227093, 86) + buf_set_byte(b, 4227094, 69) + buf_set_byte(b, 4227095, 68) +
    buf_set_byte(b, 4227096, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 25) : 0 in
  w != 999999999 ? 37 : 37;

effect(mmap, write)
fn fail_asc_par(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 80) + buf_set_byte(b, 4227081, 65) + buf_set_byte(b, 4227082, 82) + buf_set_byte(b, 4227083, 73) +
    buf_set_byte(b, 4227084, 84) + buf_set_byte(b, 4227085, 89) + buf_set_byte(b, 4227086, 95) + buf_set_byte(b, 4227087, 78) +
    buf_set_byte(b, 4227088, 79) + buf_set_byte(b, 4227089, 84) + buf_set_byte(b, 4227090, 95) + buf_set_byte(b, 4227091, 79) +
    buf_set_byte(b, 4227092, 75) + buf_set_byte(b, 4227093, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 22) : 0 in
  w != 999999999 ? 38 : 38;

effect(mmap, write)
fn fail_asc_det(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 78) + buf_set_byte(b, 4227081, 79) + buf_set_byte(b, 4227082, 84) + buf_set_byte(b, 4227083, 95) +
    buf_set_byte(b, 4227084, 68) + buf_set_byte(b, 4227085, 69) + buf_set_byte(b, 4227086, 84) + buf_set_byte(b, 4227087, 69) +
    buf_set_byte(b, 4227088, 82) + buf_set_byte(b, 4227089, 77) + buf_set_byte(b, 4227090, 73) + buf_set_byte(b, 4227091, 78) +
    buf_set_byte(b, 4227092, 73) + buf_set_byte(b, 4227093, 83) + buf_set_byte(b, 4227094, 84) + buf_set_byte(b, 4227095, 73) +
    buf_set_byte(b, 4227096, 67) + buf_set_byte(b, 4227097, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 26) : 0 in
  w != 999999999 ? 39 : 39;

effect(mmap, write)
fn fail_asc_btc(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 66) + buf_set_byte(b, 4227081, 65) + buf_set_byte(b, 4227082, 68) + buf_set_byte(b, 4227083, 95) +
    buf_set_byte(b, 4227084, 84) + buf_set_byte(b, 4227085, 65) + buf_set_byte(b, 4227086, 83) + buf_set_byte(b, 4227087, 75) +
    buf_set_byte(b, 4227088, 95) + buf_set_byte(b, 4227089, 67) + buf_set_byte(b, 4227090, 79) + buf_set_byte(b, 4227091, 85) +
    buf_set_byte(b, 4227092, 78) + buf_set_byte(b, 4227093, 84) + buf_set_byte(b, 4227094, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 23) : 0 in
  w != 999999999 ? 40 : 40;

effect(mmap, write)
fn fail_asc_atr(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 65) + buf_set_byte(b, 4227081, 82) + buf_set_byte(b, 4227082, 69) + buf_set_byte(b, 4227083, 78) +
    buf_set_byte(b, 4227084, 65) + buf_set_byte(b, 4227085, 95) + buf_set_byte(b, 4227086, 84) + buf_set_byte(b, 4227087, 65) +
    buf_set_byte(b, 4227088, 83) + buf_set_byte(b, 4227089, 75) + buf_set_byte(b, 4227090, 95) + buf_set_byte(b, 4227091, 82) +
    buf_set_byte(b, 4227092, 65) + buf_set_byte(b, 4227093, 78) + buf_set_byte(b, 4227094, 71) + buf_set_byte(b, 4227095, 69) +
    buf_set_byte(b, 4227096, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 25) : 0 in
  w != 999999999 ? 41 : 41;

effect(mmap, write)
fn fail_asc_pm(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 80) + buf_set_byte(b, 4227081, 65) + buf_set_byte(b, 4227082, 83) + buf_set_byte(b, 4227083, 83) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 77) + buf_set_byte(b, 4227086, 73) + buf_set_byte(b, 4227087, 83) +
    buf_set_byte(b, 4227088, 77) + buf_set_byte(b, 4227089, 65) + buf_set_byte(b, 4227090, 84) + buf_set_byte(b, 4227091, 67) +
    buf_set_byte(b, 4227092, 72) + buf_set_byte(b, 4227093, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 22) : 0 in
  w != 999999999 ? 42 : 42;

effect(mmap, write)
fn fail_asc_zm(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 90) + buf_set_byte(b, 4227081, 69) + buf_set_byte(b, 4227082, 82) + buf_set_byte(b, 4227083, 79) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 77) + buf_set_byte(b, 4227086, 69) + buf_set_byte(b, 4227087, 84) +
    buf_set_byte(b, 4227088, 82) + buf_set_byte(b, 4227089, 73) + buf_set_byte(b, 4227090, 67) + buf_set_byte(b, 4227091, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 20) : 0 in
  w != 999999999 ? 43 : 43;

effect(mmap, write)
fn fail_asc_pl(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 80) + buf_set_byte(b, 4227081, 65) + buf_set_byte(b, 4227082, 89) + buf_set_byte(b, 4227083, 76) +
    buf_set_byte(b, 4227084, 79) + buf_set_byte(b, 4227085, 65) + buf_set_byte(b, 4227086, 68) + buf_set_byte(b, 4227087, 95) +
    buf_set_byte(b, 4227088, 76) + buf_set_byte(b, 4227089, 69) + buf_set_byte(b, 4227090, 78) + buf_set_byte(b, 4227091, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 20) : 0 in
  w != 999999999 ? 44 : 44;

effect(mmap, write)
fn fail_asc_zb(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 90) + buf_set_byte(b, 4227081, 69) + buf_set_byte(b, 4227082, 82) + buf_set_byte(b, 4227083, 79) +
    buf_set_byte(b, 4227084, 95) + buf_set_byte(b, 4227085, 66) + buf_set_byte(b, 4227086, 65) + buf_set_byte(b, 4227087, 83) +
    buf_set_byte(b, 4227088, 69) + buf_set_byte(b, 4227089, 76) + buf_set_byte(b, 4227090, 73) + buf_set_byte(b, 4227091, 78) +
    buf_set_byte(b, 4227092, 69) + buf_set_byte(b, 4227093, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 22) : 0 in
  w != 999999999 ? 45 : 45;

effect(mmap, write)
fn fail_asc_psha(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 69) + buf_set_byte(b, 4227073, 82) + buf_set_byte(b, 4227074, 82) + buf_set_byte(b, 4227075, 32) +
    buf_set_byte(b, 4227076, 65) + buf_set_byte(b, 4227077, 83) + buf_set_byte(b, 4227078, 67) + buf_set_byte(b, 4227079, 95) +
    buf_set_byte(b, 4227080, 80) + buf_set_byte(b, 4227081, 65) + buf_set_byte(b, 4227082, 89) + buf_set_byte(b, 4227083, 76) +
    buf_set_byte(b, 4227084, 79) + buf_set_byte(b, 4227085, 65) + buf_set_byte(b, 4227086, 68) + buf_set_byte(b, 4227087, 95) +
    buf_set_byte(b, 4227088, 83) + buf_set_byte(b, 4227089, 72) + buf_set_byte(b, 4227090, 65) + buf_set_byte(b, 4227091, 50) +
    buf_set_byte(b, 4227092, 53) + buf_set_byte(b, 4227093, 54) + buf_set_byte(b, 4227094, 10) in
  let w = z != 999999999 ? sys_write(2, b + 4227072, 23) : 0 in
  w != 999999999 ? 46 : 46;

effect(mmap, write)
fn emit_pin_p1(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 80) + buf_set_byte(b, 4227073, 73) + buf_set_byte(b, 4227074, 78) + buf_set_byte(b, 4227075, 95) +
    buf_set_byte(b, 4227076, 79) + buf_set_byte(b, 4227077, 75) + buf_set_byte(b, 4227078, 32) + buf_set_byte(b, 4227079, 112) +
    buf_set_byte(b, 4227080, 49) + buf_set_byte(b, 4227081, 95) + buf_set_byte(b, 4227082, 103) + buf_set_byte(b, 4227083, 97) +
    buf_set_byte(b, 4227084, 116) + buf_set_byte(b, 4227085, 101) + buf_set_byte(b, 4227086, 32) + buf_set_byte(b, 4227087, 98) +
    buf_set_byte(b, 4227088, 121) + buf_set_byte(b, 4227089, 116) + buf_set_byte(b, 4227090, 101) + buf_set_byte(b, 4227091, 115) +
    buf_set_byte(b, 4227092, 61) in
  z != 999999999 ? sys_write(1, b + 4227072, 21) : 0;

effect(mmap, write)
fn emit_pin_p2(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 80) + buf_set_byte(b, 4227073, 73) + buf_set_byte(b, 4227074, 78) + buf_set_byte(b, 4227075, 95) +
    buf_set_byte(b, 4227076, 79) + buf_set_byte(b, 4227077, 75) + buf_set_byte(b, 4227078, 32) + buf_set_byte(b, 4227079, 112) +
    buf_set_byte(b, 4227080, 50) + buf_set_byte(b, 4227081, 95) + buf_set_byte(b, 4227082, 115) + buf_set_byte(b, 4227083, 99) +
    buf_set_byte(b, 4227084, 97) + buf_set_byte(b, 4227085, 110) + buf_set_byte(b, 4227086, 110) + buf_set_byte(b, 4227087, 101) +
    buf_set_byte(b, 4227088, 114) + buf_set_byte(b, 4227089, 32) + buf_set_byte(b, 4227090, 98) + buf_set_byte(b, 4227091, 121) +
    buf_set_byte(b, 4227092, 116) + buf_set_byte(b, 4227093, 101) + buf_set_byte(b, 4227094, 115) + buf_set_byte(b, 4227095, 61) in
  z != 999999999 ? sys_write(1, b + 4227072, 24) : 0;

effect(mmap, write)
fn emit_sha_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 32) + buf_set_byte(b, 4227073, 115) + buf_set_byte(b, 4227074, 104) + buf_set_byte(b, 4227075, 97) +
    buf_set_byte(b, 4227076, 50) + buf_set_byte(b, 4227077, 53) + buf_set_byte(b, 4227078, 54) + buf_set_byte(b, 4227079, 61) in
  z != 999999999 ? sys_write(1, b + 4227072, 8) : 0;

effect(mmap, write)
fn emit_nl(b:int) -> int =
  let z = buf_set_byte(b, 4227072, 10) in
  z != 999999999 ? sys_write(1, b + 4227072, 1) : 0;

effect(mmap, write)
fn emit_sc_ok(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 83) + buf_set_byte(b, 4227073, 67) + buf_set_byte(b, 4227074, 79) + buf_set_byte(b, 4227075, 82) +
    buf_set_byte(b, 4227076, 69) + buf_set_byte(b, 4227077, 67) + buf_set_byte(b, 4227078, 65) + buf_set_byte(b, 4227079, 82) +
    buf_set_byte(b, 4227080, 68) + buf_set_byte(b, 4227081, 95) + buf_set_byte(b, 4227082, 79) + buf_set_byte(b, 4227083, 75) +
    buf_set_byte(b, 4227084, 32) + buf_set_byte(b, 4227085, 116) + buf_set_byte(b, 4227086, 97) + buf_set_byte(b, 4227087, 115) +
    buf_set_byte(b, 4227088, 107) + buf_set_byte(b, 4227089, 95) + buf_set_byte(b, 4227090, 99) + buf_set_byte(b, 4227091, 111) +
    buf_set_byte(b, 4227092, 117) + buf_set_byte(b, 4227093, 110) + buf_set_byte(b, 4227094, 116) + buf_set_byte(b, 4227095, 61) in
  z != 999999999 ? sys_write(1, b + 4227072, 24) : 0;

effect(mmap, write)
fn emit_pc_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 32) + buf_set_byte(b, 4227073, 112) + buf_set_byte(b, 4227074, 97) + buf_set_byte(b, 4227075, 115) +
    buf_set_byte(b, 4227076, 115) + buf_set_byte(b, 4227077, 95) + buf_set_byte(b, 4227078, 99) + buf_set_byte(b, 4227079, 111) +
    buf_set_byte(b, 4227080, 117) + buf_set_byte(b, 4227081, 110) + buf_set_byte(b, 4227082, 116) + buf_set_byte(b, 4227083, 61) in
  z != 999999999 ? sys_write(1, b + 4227072, 12) : 0;

effect(mmap, write)
fn emit_psha_lbl(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 32) + buf_set_byte(b, 4227073, 112) + buf_set_byte(b, 4227074, 97) + buf_set_byte(b, 4227075, 121) +
    buf_set_byte(b, 4227076, 108) + buf_set_byte(b, 4227077, 111) + buf_set_byte(b, 4227078, 97) + buf_set_byte(b, 4227079, 100) +
    buf_set_byte(b, 4227080, 95) + buf_set_byte(b, 4227081, 115) + buf_set_byte(b, 4227082, 104) + buf_set_byte(b, 4227083, 97) +
    buf_set_byte(b, 4227084, 50) + buf_set_byte(b, 4227085, 53) + buf_set_byte(b, 4227086, 54) + buf_set_byte(b, 4227087, 61) in
  z != 999999999 ? sys_write(1, b + 4227072, 16) : 0;

effect(mmap, write)
fn emit_pins_ok(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 83) + buf_set_byte(b, 4227073, 85) + buf_set_byte(b, 4227074, 73) + buf_set_byte(b, 4227075, 84) +
    buf_set_byte(b, 4227076, 69) + buf_set_byte(b, 4227077, 95) + buf_set_byte(b, 4227078, 80) + buf_set_byte(b, 4227079, 73) +
    buf_set_byte(b, 4227080, 78) + buf_set_byte(b, 4227081, 83) + buf_set_byte(b, 4227082, 95) + buf_set_byte(b, 4227083, 79) +
    buf_set_byte(b, 4227084, 75) + buf_set_byte(b, 4227085, 61) + buf_set_byte(b, 4227086, 50) + buf_set_byte(b, 4227087, 47) +
    buf_set_byte(b, 4227088, 50) + buf_set_byte(b, 4227089, 10) in
  z != 999999999 ? sys_write(1, b + 4227072, 18) : 0;

effect(mmap, write)
fn emit_suite_ok(b:int) -> int =
  let z =
    buf_set_byte(b, 4227072, 83) + buf_set_byte(b, 4227073, 85) + buf_set_byte(b, 4227074, 73) + buf_set_byte(b, 4227075, 84) +
    buf_set_byte(b, 4227076, 69) + buf_set_byte(b, 4227077, 95) + buf_set_byte(b, 4227078, 71) + buf_set_byte(b, 4227079, 65) +
    buf_set_byte(b, 4227080, 84) + buf_set_byte(b, 4227081, 69) + buf_set_byte(b, 4227082, 95) + buf_set_byte(b, 4227083, 79) +
    buf_set_byte(b, 4227084, 75) + buf_set_byte(b, 4227085, 61) + buf_set_byte(b, 4227086, 51) + buf_set_byte(b, 4227087, 47) +
    buf_set_byte(b, 4227088, 51) + buf_set_byte(b, 4227089, 10) in
  z != 999999999 ? sys_write(1, b + 4227072, 18) : 0;


effect(mmap)
fn is_mode_vp(b:int, ln:int) -> int =
  ln == 11 && buf_byte(b, 5120) == 118 && buf_byte(b, 5121) == 101 && buf_byte(b, 5122) == 114 &&
  buf_byte(b, 5123) == 105 && buf_byte(b, 5124) == 102 && buf_byte(b, 5125) == 121 &&
  buf_byte(b, 5126) == 45 && buf_byte(b, 5127) == 112 && buf_byte(b, 5128) == 105 &&
  buf_byte(b, 5129) == 110 && buf_byte(b, 5130) == 115 ? 1 : 0;

effect(mmap)
fn is_mode_vs(b:int, ln:int) -> int =
  ln == 12 && buf_byte(b, 5120) == 118 && buf_byte(b, 5121) == 101 && buf_byte(b, 5122) == 114 &&
  buf_byte(b, 5123) == 105 && buf_byte(b, 5124) == 102 && buf_byte(b, 5125) == 121 &&
  buf_byte(b, 5126) == 45 && buf_byte(b, 5127) == 115 && buf_byte(b, 5128) == 117 &&
  buf_byte(b, 5129) == 105 && buf_byte(b, 5130) == 116 && buf_byte(b, 5131) == 101 ? 1 : 0;

effect(mmap, openat, fstat, read, close, write)
fn verify_pin_one(b:int, which:int, path_off:int, exp_bytes:int, pin_off:int) -> int =
  let b1 = read_regular_file(b, path_off, 16384, 4194304) in
  let rc = rd64(b1, 1944) in
  rc == (0 - 2) ? (which == 1 ? fail_p1_open(b1) : fail_p2_open(b1)) :
  rc == (0 - 4) ? (which == 1 ? fail_p1_not_reg(b1) : fail_p2_not_reg(b1)) :
  rc < 0 ? (which == 1 ? fail_p1_read(b1) : fail_p2_read(b1)) : (
    let flen = rd64(b1, 1920) in
    flen != exp_bytes ? (which == 1 ? fail_p1_size(b1) : fail_p2_size(b1)) : (
      let bh = sha256_buf_hex(b1, 16384, flen) in
      cmp_buf_eq(bh, 1600, pin_off, 32) == 0 ? (which == 1 ? fail_p1_sha(bh) : fail_p2_sha(bh)) : (
        let w0 = which == 1 ? emit_pin_p1(bh) : emit_pin_p2(bh) in
        let w1 = w0 != 999999999 ? write_u64_dec(bh, 1, flen) : 0 in
        let w2 = w1 != 999999999 ? emit_sha_lbl(bh) : 0 in
        let w3 = w2 != 999999999 ? sys_write(1, bh + 1664, 64) : 0 in
        let w4 = w3 != 999999999 ? emit_nl(bh) : 0 in
        w4 != 999999999 ? 0 : 0
      )
    )
  );

effect(mmap, openat, fstat, read, close, write)
fn verify_scorecard(b:int, path_off:int) -> int =
  let b1 = read_regular_file(b, path_off, 16384, 4194304) in
  let rc = rd64(b1, 1944) in
  rc == (0 - 2) ? fail_asc_open(b1) :
  rc == (0 - 4) ? fail_asc_not_reg(b1) :
  rc < 0 ? fail_asc_read(b1) : (
    let fsize = rd64(b1, 1920) in
    fsize < 128 ? fail_asc_trunc(b1) :
    (buf_byte(b1, 16384) != 65 || buf_byte(b1, 16385) != 83 || buf_byte(b1, 16386) != 67 || buf_byte(b1, 16387) != 49) ? fail_asc_magic(b1) :
    rd16(b1, 16388) != 1 ? fail_asc_ver(b1) : (
      let flags = rd16(b1, 16390) in
      (flags & 65504) != 0 ? fail_asc_flags(b1) :
      is_all_zero(b1, 16384 + 104, 24) == 0 ? fail_asc_res(b1) :
      (flags & 1) == 0 ? fail_asc_par(b1) :
      (flags & 2) == 0 ? fail_asc_det(b1) : (
        let tc = rd32(b1, 16392) in
        let pc = rd32(b1, 16396) in
        let cms = rd32(b1, 16404) in
        let eb = rd32(b1, 16408) in
        let rss = rd32(b1, 16412) in
        let plen = rd32(b1, 16420) in
        ((flags & 16) != 0 && (tc == 0 || tc > 50)) ? fail_asc_btc(b1) :
        ((flags & 16) == 0 && (tc < 30 || tc > 50)) ? fail_asc_atr(b1) :
        pc != tc ? fail_asc_pm(b1) :
        (cms == 0 || eb == 0 || rss == 0) ? fail_asc_zm(b1) :
        plen != (fsize - 128) ? fail_asc_pl(b1) :
        is_all_zero(b1, 16384 + 72, 32) == 1 ? fail_asc_zb(b1) : (
          let bh = sha256_buf_hex(b1, 16384 + 128, plen) in
          cmp_buf_eq(bh, 1600, 16384 + 40, 32) == 0 ? fail_asc_psha(bh) : (
            let w0 = emit_sc_ok(bh) in
            let w1 = w0 != 999999999 ? write_u64_dec(bh, 1, tc) : 0 in
            let w2 = w1 != 999999999 ? emit_pc_lbl(bh) : 0 in
            let w3 = w2 != 999999999 ? write_u64_dec(bh, 1, pc) : 0 in
            let w4 = w3 != 999999999 ? emit_psha_lbl(bh) : 0 in
            let w5 = w4 != 999999999 ? sys_write(1, bh + 1664, 64) : 0 in
            let w6 = w5 != 999999999 ? emit_nl(bh) : 0 in
            w6 != 999999999 ? 0 : 0
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, close, write, exit)
fn main() -> int =
  let b0 = sys_mmap_rw(8388608) in
  let b = load_pin_p2(load_pin_p1(b0)) in
  let argc = cli_argc() in
  argc < 2 ? sys_exit(fail_usage(b)) : (
    let b1 = copy_argv_z(b, 1, 5120, 64) in
    let ml = rd64(b1, 1808) in
    (is_mode_vp(b1, ml) == 1 && argc == 4) ? (
      let b2 = copy_argv_z(b1, 2, 6144, 1023) in
      let b3 = copy_argv_z(b2, 3, 7168, 1023) in
      let r1 = verify_pin_one(b3, 1, 6144, 119997, 4352) in
      r1 != 0 ? sys_exit(r1) : (
        let r2 = verify_pin_one(b3, 2, 7168, 130797, 4416) in
        r2 != 0 ? sys_exit(r2) : (
          let w = emit_pins_ok(b3) in
          sys_exit(w != 999999999 ? 0 : 0)
        )
      )
    ) :
    (is_mode_vs(b1, ml) == 1 && argc == 5) ? (
      let b2 = copy_argv_z(b1, 2, 6144, 1023) in
      let b3 = copy_argv_z(b2, 3, 7168, 1023) in
      let b4 = copy_argv_z(b3, 4, 8192, 1023) in
      let r1 = verify_pin_one(b4, 1, 6144, 119997, 4352) in
      r1 != 0 ? sys_exit(r1) : (
        let r2 = verify_pin_one(b4, 2, 7168, 130797, 4416) in
        r2 != 0 ? sys_exit(r2) : (
          let r3 = verify_scorecard(b4, 8192) in
          r3 != 0 ? sys_exit(r3) : (
            let w = emit_suite_ok(b4) in
            sys_exit(w != 999999999 ? 0 : 0)
          )
        )
      )
    ) :
    sys_exit(fail_usage(b1))
  );
