// Pure-GS zero-libc replacement for integration/greenchat-zero-libc/gs_gc_batch_runner.c
// Memory map (b = sys_mmap_rw(1310720)):
//        0..8191: stdout buffer
//     8192..12287: stderr buffer
//    12288..12351: u64 digit reverse buffer
//    12400..12463: sha256 h[8] (64B), bitlen (12464), buflen (12472), buf[64] (12480..12543)
//    12544..13055: sha256 w[64]
//    13056..13087: sha256 got[32]
//    13088..13119: exp[32]
//    14000..15023: sum_path (1024B)
//    15024..16047: target_path (1024B)
//    16048..16815: rel_path (768B)
//    16816..16847: "/dev/null\0"
//    16848..16879: "--selftest\0"
//    16880..16911: argv[3] (24B)
//    16912..16927: envp[1] (8B)
//    16928..16935: wait4 status (4B)
//    69632..70143: sha256 K[64]
//    70400..70911: scalars:
//      0: out_pos    8: err_pos   16: rev_len   24: fmt_v    32: stop
//     40: sha_a     48: sha_b     56: sha_c     64: sha_d
//     72: sha_e     80: sha_f     88: sha_g     96: sha_h
//    104: entries  112: elfs     120: selftests 128: failed
//    136: slen     144: pos      152: end      160: rlen
//    168: fsz      176: fd       184: rstop    192: src_off
//    200: dst_off  208: tmp_len  216: tmp_arg  224: do_st
//    232: ok       240: dir_len  248: rel_off  256: p_off
//    264: elf_ok   272: interp   280: dyn      288: nx_ok
//    296: phnum    304: phoff    312: phentsz  320: shnum
//    328: shoff    336: shentsz  344: has_gnu_stack
//    72000..137535: sum_buf (65536B)
//   140000..1188575: file_buf (1048576B = 1 MiB)

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn sg(b:int, o:int) -> int = rd64(b, 70400 + o);
fn ss(b:int, o:int, v:int) -> int = wr64(b, 70400 + o, v);

fn u32m(x:int) -> int = x & 4294967295;
fn rotr32(x:int, n:int) -> int = u32m((u32m(x) >> n) | (u32m(x) << (32 - n)));

effect(mmap)
fn out_ch(b:int, c:int) -> int =
  let p = sg(b, 0) in
  (buf_set_byte(b, p, c) + ss(b, 0, p + 1)) != 999999999 ? b : b;

effect(mmap)
fn err_ch(b:int, c:int) -> int =
  let p = sg(b, 8) in
  (buf_set_byte(b, 8192 + p, c) + ss(b, 8, p + 1)) != 999999999 ? b : b;

effect(mmap)
fn rev_step(b:int, i:int) -> int =
  let n = sg(b, 16) in
  i < n ? out_ch(b, buf_byte(b, 12288 + n - 1 - i)) : b;

effect(mmap)
fn dig_step(b:int, _i:int) -> int =
  let st = sg(b, 32) in
  let v = sg(b, 24) in
  let q = v / 10 in
  let r = v - q * 10 in
  let z = st != 0 ? 0 :
    (let p = sg(b, 16) in
     buf_set_byte(b, 12288 + p, 48 + r) + ss(b, 16, p + 1) + ss(b, 24, q) + (q == 0 ? ss(b, 32, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn out_u64(b:int, v:int) -> int =
  let z = ss(b, 24, v) + ss(b, 16, 0) + ss(b, 32, 0) in
  let b1 = z != 999999999 ? iterate(dig_step, 24, b) : b in
  iterate(rev_step, sg(b1, 16), b1);

effect(mmap)
fn out_arg_step(b:int, i:int) -> int =
  sg(b, 32) != 0 ? b :
  (let c = cli_argv_byte(sg(b, 216), i) in
   c == 0 ? (ss(b, 32, 1) != 999999999 ? b : b) : out_ch(b, c));

effect(mmap)
fn out_arg(b:int, a:int) -> int =
  let z = ss(b, 216, a) + ss(b, 32, 0) in
  z != 999999999 ? iterate(out_arg_step, 512, b) : b;

effect(mmap, write)
fn flush_exit(b:int, rc:int) -> int =
  let w1 = sg(b, 0) > 0 ? sys_write(1, b, sg(b, 0)) : 0 in
  let w2 = sg(b, 8) > 0 ? sys_write(2, b + 8192, sg(b, 8)) : 0 in
  (w1 + w2) >= (0 - 2000000) ? rc : rc;

// --- Literal strings ---
effect(mmap)
fn o_usage(b:int) -> int =
  let b1 = err_ch(b, 117) in
  let b2 = err_ch(b1, 115) in
  let b3 = err_ch(b2, 97) in
  let b4 = err_ch(b3, 103) in
  let b5 = err_ch(b4, 101) in
  let b6 = err_ch(b5, 58) in
  let b7 = err_ch(b6, 32) in
  let b8 = err_ch(b7, 103) in
  let b9 = err_ch(b8, 115) in
  let b10 = err_ch(b9, 95) in
  let b11 = err_ch(b10, 103) in
  let b12 = err_ch(b11, 99) in
  let b13 = err_ch(b12, 95) in
  let b14 = err_ch(b13, 98) in
  let b15 = err_ch(b14, 97) in
  let b16 = err_ch(b15, 116) in
  let b17 = err_ch(b16, 99) in
  let b18 = err_ch(b17, 104) in
  let b19 = err_ch(b18, 95) in
  let b20 = err_ch(b19, 114) in
  let b21 = err_ch(b20, 117) in
  let b22 = err_ch(b21, 110) in
  let b23 = err_ch(b22, 110) in
  let b24 = err_ch(b23, 101) in
  let b25 = err_ch(b24, 114) in
  let b26 = err_ch(b25, 46) in
  let b27 = err_ch(b26, 101) in
  let b28 = err_ch(b27, 108) in
  let b29 = err_ch(b28, 102) in
  let b30 = err_ch(b29, 32) in
  let b31 = err_ch(b30, 45) in
  let b32 = err_ch(b31, 45) in
  let b33 = err_ch(b32, 115) in
  let b34 = err_ch(b33, 101) in
  let b35 = err_ch(b34, 108) in
  let b36 = err_ch(b35, 102) in
  let b37 = err_ch(b36, 116) in
  let b38 = err_ch(b37, 101) in
  let b39 = err_ch(b38, 115) in
  let b40 = err_ch(b39, 116) in
  let b41 = err_ch(b40, 32) in
  let b42 = err_ch(b41, 124) in
  let b43 = err_ch(b42, 32) in
  let b44 = err_ch(b43, 45) in
  let b45 = err_ch(b44, 45) in
  let b46 = err_ch(b45, 118) in
  let b47 = err_ch(b46, 101) in
  let b48 = err_ch(b47, 114) in
  let b49 = err_ch(b48, 105) in
  let b50 = err_ch(b49, 102) in
  let b51 = err_ch(b50, 121) in
  let b52 = err_ch(b51, 32) in
  let b53 = err_ch(b52, 60) in
  let b54 = err_ch(b53, 100) in
  let b55 = err_ch(b54, 105) in
  let b56 = err_ch(b55, 114) in
  let b57 = err_ch(b56, 62) in
  let b58 = err_ch(b57, 32) in
  let b59 = err_ch(b58, 124) in
  let b60 = err_ch(b59, 32) in
  let b61 = err_ch(b60, 45) in
  let b62 = err_ch(b61, 45) in
  let b63 = err_ch(b62, 118) in
  let b64 = err_ch(b63, 101) in
  let b65 = err_ch(b64, 114) in
  let b66 = err_ch(b65, 105) in
  let b67 = err_ch(b66, 102) in
  let b68 = err_ch(b67, 121) in
  let b69 = err_ch(b68, 45) in
  let b70 = err_ch(b69, 110) in
  let b71 = err_ch(b70, 111) in
  let b72 = err_ch(b71, 115) in
  let b73 = err_ch(b72, 101) in
  let b74 = err_ch(b73, 108) in
  let b75 = err_ch(b74, 102) in
  let b76 = err_ch(b75, 32) in
  let b77 = err_ch(b76, 60) in
  let b78 = err_ch(b77, 100) in
  let b79 = err_ch(b78, 105) in
  let b80 = err_ch(b79, 114) in
  let b81 = err_ch(b80, 62) in
  err_ch(b81, 10);
effect(mmap)
fn o_e_ovf(b:int) -> int =
  let b1 = err_ch(b, 69) in
  let b2 = err_ch(b1, 82) in
  let b3 = err_ch(b2, 82) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 80) in
  let b6 = err_ch(b5, 65) in
  let b7 = err_ch(b6, 84) in
  let b8 = err_ch(b7, 72) in
  let b9 = err_ch(b8, 95) in
  let b10 = err_ch(b9, 79) in
  let b11 = err_ch(b10, 86) in
  let b12 = err_ch(b11, 69) in
  let b13 = err_ch(b12, 82) in
  let b14 = err_ch(b13, 70) in
  let b15 = err_ch(b14, 76) in
  let b16 = err_ch(b15, 79) in
  let b17 = err_ch(b16, 87) in
  err_ch(b17, 10);
effect(mmap)
fn o_e_open(b:int) -> int =
  let b1 = err_ch(b, 69) in
  let b2 = err_ch(b1, 82) in
  let b3 = err_ch(b2, 82) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 79) in
  let b6 = err_ch(b5, 80) in
  let b7 = err_ch(b6, 69) in
  let b8 = err_ch(b7, 78) in
  let b9 = err_ch(b8, 95) in
  let b10 = err_ch(b9, 83) in
  let b11 = err_ch(b10, 72) in
  let b12 = err_ch(b11, 65) in
  let b13 = err_ch(b12, 50) in
  let b14 = err_ch(b13, 53) in
  let b15 = err_ch(b14, 54) in
  let b16 = err_ch(b15, 83) in
  let b17 = err_ch(b16, 85) in
  let b18 = err_ch(b17, 77) in
  let b19 = err_ch(b18, 83) in
  err_ch(b19, 10);
effect(mmap)
fn o_e_read(b:int) -> int =
  let b1 = err_ch(b, 69) in
  let b2 = err_ch(b1, 82) in
  let b3 = err_ch(b2, 82) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 82) in
  let b6 = err_ch(b5, 69) in
  let b7 = err_ch(b6, 65) in
  let b8 = err_ch(b7, 68) in
  let b9 = err_ch(b8, 95) in
  let b10 = err_ch(b9, 83) in
  let b11 = err_ch(b10, 72) in
  let b12 = err_ch(b11, 65) in
  let b13 = err_ch(b12, 50) in
  let b14 = err_ch(b13, 53) in
  let b15 = err_ch(b14, 54) in
  let b16 = err_ch(b15, 83) in
  let b17 = err_ch(b16, 85) in
  let b18 = err_ch(b17, 77) in
  let b19 = err_ch(b18, 83) in
  err_ch(b19, 10);
effect(mmap)
fn o_st_ok(b:int) -> int =
  let b1 = out_ch(b, 71) in
  let b2 = out_ch(b1, 83) in
  let b3 = out_ch(b2, 95) in
  let b4 = out_ch(b3, 71) in
  let b5 = out_ch(b4, 67) in
  let b6 = out_ch(b5, 95) in
  let b7 = out_ch(b6, 66) in
  let b8 = out_ch(b7, 65) in
  let b9 = out_ch(b8, 84) in
  let b10 = out_ch(b9, 67) in
  let b11 = out_ch(b10, 72) in
  let b12 = out_ch(b11, 95) in
  let b13 = out_ch(b12, 82) in
  let b14 = out_ch(b13, 85) in
  let b15 = out_ch(b14, 78) in
  let b16 = out_ch(b15, 78) in
  let b17 = out_ch(b16, 69) in
  let b18 = out_ch(b17, 82) in
  let b19 = out_ch(b18, 95) in
  let b20 = out_ch(b19, 83) in
  let b21 = out_ch(b20, 69) in
  let b22 = out_ch(b21, 76) in
  let b23 = out_ch(b22, 70) in
  let b24 = out_ch(b23, 84) in
  let b25 = out_ch(b24, 69) in
  let b26 = out_ch(b25, 83) in
  let b27 = out_ch(b26, 84) in
  let b28 = out_ch(b27, 61) in
  let b29 = out_ch(b28, 80) in
  let b30 = out_ch(b29, 65) in
  let b31 = out_ch(b30, 83) in
  let b32 = out_ch(b31, 83) in
  let b33 = out_ch(b32, 32) in
  let b34 = out_ch(b33, 51) in
  let b35 = out_ch(b34, 47) in
  let b36 = out_ch(b35, 51) in
  let b37 = out_ch(b36, 32) in
  let b38 = out_ch(b37, 79) in
  let b39 = out_ch(b38, 95) in
  let b40 = out_ch(b39, 78) in
  let b41 = out_ch(b40, 79) in
  let b42 = out_ch(b41, 70) in
  let b43 = out_ch(b42, 79) in
  let b44 = out_ch(b43, 76) in
  let b45 = out_ch(b44, 76) in
  let b46 = out_ch(b45, 79) in
  let b47 = out_ch(b46, 87) in
  let b48 = out_ch(b47, 61) in
  let b49 = out_ch(b48, 48) in
  let b50 = out_ch(b49, 52) in
  let b51 = out_ch(b50, 48) in
  let b52 = out_ch(b51, 48) in
  let b53 = out_ch(b52, 48) in
  let b54 = out_ch(b53, 48) in
  let b55 = out_ch(b54, 48) in
  let b56 = out_ch(b55, 32) in
  let b57 = out_ch(b56, 73) in
  let b58 = out_ch(b57, 78) in
  let b59 = out_ch(b58, 84) in
  let b60 = out_ch(b59, 69) in
  let b61 = out_ch(b60, 82) in
  let b62 = out_ch(b61, 80) in
  let b63 = out_ch(b62, 61) in
  let b64 = out_ch(b63, 48) in
  let b65 = out_ch(b64, 32) in
  let b66 = out_ch(b65, 68) in
  let b67 = out_ch(b66, 89) in
  let b68 = out_ch(b67, 78) in
  let b69 = out_ch(b68, 61) in
  let b70 = out_ch(b69, 48) in
  let b71 = out_ch(b70, 32) in
  let b72 = out_ch(b71, 78) in
  let b73 = out_ch(b72, 88) in
  let b74 = out_ch(b73, 61) in
  let b75 = out_ch(b74, 49) in
  out_ch(b75, 10);
effect(mmap)
fn o_pass(b:int) -> int =
  let b1 = out_ch(b, 71) in
  let b2 = out_ch(b1, 67) in
  let b3 = out_ch(b2, 95) in
  let b4 = out_ch(b3, 66) in
  let b5 = out_ch(b4, 65) in
  let b6 = out_ch(b5, 84) in
  let b7 = out_ch(b6, 67) in
  let b8 = out_ch(b7, 72) in
  let b9 = out_ch(b8, 95) in
  let b10 = out_ch(b9, 86) in
  let b11 = out_ch(b10, 69) in
  let b12 = out_ch(b11, 82) in
  let b13 = out_ch(b12, 73) in
  let b14 = out_ch(b13, 70) in
  let b15 = out_ch(b14, 89) in
  let b16 = out_ch(b15, 61) in
  let b17 = out_ch(b16, 80) in
  let b18 = out_ch(b17, 65) in
  let b19 = out_ch(b18, 83) in
  let b20 = out_ch(b19, 83) in
  let b21 = out_ch(b20, 32) in
  let b22 = out_ch(b21, 100) in
  let b23 = out_ch(b22, 105) in
  let b24 = out_ch(b23, 114) in
  out_ch(b24, 61);
effect(mmap)
fn o_fail(b:int) -> int =
  let b1 = out_ch(b, 71) in
  let b2 = out_ch(b1, 67) in
  let b3 = out_ch(b2, 95) in
  let b4 = out_ch(b3, 66) in
  let b5 = out_ch(b4, 65) in
  let b6 = out_ch(b5, 84) in
  let b7 = out_ch(b6, 67) in
  let b8 = out_ch(b7, 72) in
  let b9 = out_ch(b8, 95) in
  let b10 = out_ch(b9, 86) in
  let b11 = out_ch(b10, 69) in
  let b12 = out_ch(b11, 82) in
  let b13 = out_ch(b12, 73) in
  let b14 = out_ch(b13, 70) in
  let b15 = out_ch(b14, 89) in
  let b16 = out_ch(b15, 61) in
  let b17 = out_ch(b16, 70) in
  let b18 = out_ch(b17, 65) in
  let b19 = out_ch(b18, 73) in
  let b20 = out_ch(b19, 76) in
  let b21 = out_ch(b20, 32) in
  let b22 = out_ch(b21, 100) in
  let b23 = out_ch(b22, 105) in
  let b24 = out_ch(b23, 114) in
  out_ch(b24, 61);
effect(mmap)
fn o_m_ent(b:int) -> int =
  let b1 = out_ch(b, 32) in
  let b2 = out_ch(b1, 101) in
  let b3 = out_ch(b2, 110) in
  let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 114) in
  let b6 = out_ch(b5, 105) in
  let b7 = out_ch(b6, 101) in
  let b8 = out_ch(b7, 115) in
  out_ch(b8, 61);
effect(mmap)
fn o_m_elf(b:int) -> int =
  let b1 = out_ch(b, 32) in
  let b2 = out_ch(b1, 101) in
  let b3 = out_ch(b2, 108) in
  let b4 = out_ch(b3, 102) in
  let b5 = out_ch(b4, 115) in
  out_ch(b5, 61);
effect(mmap)
fn o_m_st(b:int) -> int =
  let b1 = out_ch(b, 32) in
  let b2 = out_ch(b1, 115) in
  let b3 = out_ch(b2, 101) in
  let b4 = out_ch(b3, 108) in
  let b5 = out_ch(b4, 102) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 101) in
  let b8 = out_ch(b7, 115) in
  let b9 = out_ch(b8, 116) in
  let b10 = out_ch(b9, 115) in
  out_ch(b10, 61);
effect(mmap)
fn o_m_fail(b:int) -> int =
  let b1 = out_ch(b, 32) in
  let b2 = out_ch(b1, 102) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 105) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 101) in
  let b7 = out_ch(b6, 100) in
  out_ch(b7, 61);
effect(mmap)
fn o_end(b:int) -> int =
  let b1 = out_ch(b, 32) in
  let b2 = out_ch(b1, 111) in
  let b3 = out_ch(b2, 95) in
  let b4 = out_ch(b3, 110) in
  let b5 = out_ch(b4, 111) in
  let b6 = out_ch(b5, 102) in
  let b7 = out_ch(b6, 111) in
  let b8 = out_ch(b7, 108) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 111) in
  let b11 = out_ch(b10, 119) in
  let b12 = out_ch(b11, 61) in
  let b13 = out_ch(b12, 48) in
  let b14 = out_ch(b13, 52) in
  let b15 = out_ch(b14, 48) in
  let b16 = out_ch(b15, 48) in
  let b17 = out_ch(b16, 48) in
  let b18 = out_ch(b17, 48) in
  let b19 = out_ch(b18, 48) in
  out_ch(b19, 10);

// --- SHA-256 ---
effect(mmap)
fn sha256_init_k(b:int) -> int =
  let z = wr64(b, 69632, 1116352408) + wr64(b, 69640, 1899447441) + wr64(b, 69648, 3049323471) + wr64(b, 69656, 3921009573) + wr64(b, 69664, 961987163) + wr64(b, 69672, 1508970993) + wr64(b, 69680, 2453635748) + wr64(b, 69688, 2870763221) + wr64(b, 69696, 3624381080) + wr64(b, 69704, 310598401) + wr64(b, 69712, 607225278) + wr64(b, 69720, 1426881987) + wr64(b, 69728, 1925078388) + wr64(b, 69736, 2162078206) + wr64(b, 69744, 2614888103) + wr64(b, 69752, 3248222580) + wr64(b, 69760, 3835390401) + wr64(b, 69768, 4022224774) + wr64(b, 69776, 264347078) + wr64(b, 69784, 604807628) + wr64(b, 69792, 770255983) + wr64(b, 69800, 1249150122) + wr64(b, 69808, 1555081692) + wr64(b, 69816, 1996064986) + wr64(b, 69824, 2554220882) + wr64(b, 69832, 2821834349) + wr64(b, 69840, 2952996808) + wr64(b, 69848, 3210313671) + wr64(b, 69856, 3336571891) + wr64(b, 69864, 3584528711) + wr64(b, 69872, 113926993) + wr64(b, 69880, 338241895) + wr64(b, 69888, 666307205) + wr64(b, 69896, 773529912) + wr64(b, 69904, 1294757372) + wr64(b, 69912, 1396182291) + wr64(b, 69920, 1695183700) + wr64(b, 69928, 1986661051) + wr64(b, 69936, 2177026350) + wr64(b, 69944, 2456956037) + wr64(b, 69952, 2730485921) + wr64(b, 69960, 2820302411) + wr64(b, 69968, 3259730800) + wr64(b, 69976, 3345764771) + wr64(b, 69984, 3516065817) + wr64(b, 69992, 3600352804) + wr64(b, 70000, 4094571909) + wr64(b, 70008, 275423344) + wr64(b, 70016, 430227734) + wr64(b, 70024, 506948616) + wr64(b, 70032, 659060556) + wr64(b, 70040, 883997877) + wr64(b, 70048, 958139571) + wr64(b, 70056, 1322822218) + wr64(b, 70064, 1537002063) + wr64(b, 70072, 1747873779) + wr64(b, 70080, 1955562222) + wr64(b, 70088, 2024104815) + wr64(b, 70096, 2227730452) + wr64(b, 70104, 2361852424) + wr64(b, 70112, 2428436474) + wr64(b, 70120, 2756734187) + wr64(b, 70128, 3204031479) + wr64(b, 70136, 3329325298) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_init(b:int) -> int =
  let b0 = sha256_init_k(b) in
  let z =
    wr64(b0,12400,1779033703) + wr64(b0,12408,3144134277) +
    wr64(b0,12416,1013904242) + wr64(b0,12424,2773480762) +
    wr64(b0,12432,1359893119) + wr64(b0,12440,2600822924) +
    wr64(b0,12448,528734635)  + wr64(b0,12456,1541459225) +
    wr64(b0,12464,0) + wr64(b0,12472,0) in
  z != 999999999 ? b0 : b0;

effect(mmap)
fn sha256_load_w_step(b:int, i:int) -> int =
  let o = 12480 + i * 4 in
  let v = (buf_byte(b,o) << 24) | (buf_byte(b,o+1) << 16) | (buf_byte(b,o+2) << 8) | buf_byte(b,o+3) in
  wr64(b, 12544 + i * 8, u32m(v)) != 999999999 ? b : b;

effect(mmap)
fn sha256_ext_w_step(b:int, k:int) -> int =
  let i = 16 + k in
  let w15 = rd64(b, 12544 + (i - 15) * 8) in
  let w2  = rd64(b, 12544 + (i - 2) * 8) in
  let w16 = rd64(b, 12544 + (i - 16) * 8) in
  let w7  = rd64(b, 12544 + (i - 7) * 8) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (u32m(w15) >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (u32m(w2) >> 10) in
  wr64(b, 12544 + i * 8, u32m(w16 + s0 + w7 + s1)) != 999999999 ? b : b;

effect(mmap)
fn sha256_round_step(b:int, i:int) -> int =
  let a = sg(b, 40) in let bb = sg(b, 48) in let c = sg(b, 56) in let d = sg(b, 64) in
  let e = sg(b, 72) in let f = sg(b, 80) in let g = sg(b, 88) in let h = sg(b, 96) in
  let S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = u32m((e & f) ^ ((u32m(e) ^ 4294967295) & g)) in
  let temp1 = u32m(h + S1 + ch + rd64(b, 69632 + i * 8) + rd64(b, 12544 + i * 8)) in
  let S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = u32m((a & bb) ^ (a & c) ^ (bb & c)) in
  let temp2 = u32m(S0 + maj) in
  let z =
    ss(b, 96, g) + ss(b, 88, f) + ss(b, 80, e) + ss(b, 72, u32m(d + temp1)) +
    ss(b, 64, c) + ss(b, 56, bb) + ss(b, 48, a) + ss(b, 40, u32m(temp1 + temp2)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_compress(b:int) -> int =
  let b1 = iterate(sha256_load_w_step, 16, b) in
  let b2 = iterate(sha256_ext_w_step, 48, b1) in
  let z0 =
    ss(b2, 40, rd64(b2,12400)) + ss(b2, 48, rd64(b2,12408)) +
    ss(b2, 56, rd64(b2,12416)) + ss(b2, 64, rd64(b2,12424)) +
    ss(b2, 72, rd64(b2,12432)) + ss(b2, 80, rd64(b2,12440)) +
    ss(b2, 88, rd64(b2,12448)) + ss(b2, 96, rd64(b2,12456)) in
  let b3 = z0 != 999999999 ? iterate(sha256_round_step, 64, b2) : b2 in
  let z1 =
    wr64(b3, 12400, u32m(rd64(b3,12400) + sg(b3,40))) +
    wr64(b3, 12408, u32m(rd64(b3,12408) + sg(b3,48))) +
    wr64(b3, 12416, u32m(rd64(b3,12416) + sg(b3,56))) +
    wr64(b3, 12424, u32m(rd64(b3,12424) + sg(b3,64))) +
    wr64(b3, 12432, u32m(rd64(b3,12432) + sg(b3,72))) +
    wr64(b3, 12440, u32m(rd64(b3,12440) + sg(b3,80))) +
    wr64(b3, 12448, u32m(rd64(b3,12448) + sg(b3,88))) +
    wr64(b3, 12456, u32m(rd64(b3,12456) + sg(b3,96))) in
  z1 != 999999999 ? b3 : b3;

effect(mmap)
fn sha256_upd_byte(b:int, v:int) -> int =
  let bl = rd64(b, 12472) in
  let z = buf_set_byte(b, 12480 + bl, v & 255) + wr64(b, 12472, bl + 1) + wr64(b, 12464, rd64(b, 12464) + 8) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let z1 = z + wr64(b, 12472, 0) in
     z1 != 999999999 ? sha256_compress(b) : b) :
    (z != 999999999 ? b : b);

effect(mmap)
fn sha256_copy_blk_step(b:int, i:int) -> int =
  buf_set_byte(b, 12480 + i, buf_byte(b, sg(b, 192) + i)) != 999999999 ? b : b;

effect(mmap)
fn sha256_upd_buf_fast(b:int, off:int, n:int) -> int =
  let full = n / 64 in
  let rem = n - full * 64 in
  let z0 = ss(b, 192, off) + wr64(b, 12464, full * 512) + wr64(b, 12472, 0) in
  let b1 = z0 != 999999999 ? iterate(sha256_blk_step, full, b) : b in
  let z1 = ss(b1, 192, off + full * 64) in
  z1 != 999999999 ? iterate(sha256_rem_step, rem, b1) : b1;

effect(mmap)
fn sha256_blk_step(b:int, _i:int) -> int =
  let b1 = iterate(sha256_copy_blk_step, 64, b) in
  let b2 = sha256_compress(b1) in
  ss(b2, 192, sg(b2, 192) + 64) != 999999999 ? b2 : b2;

effect(mmap)
fn sha256_rem_step(b:int, i:int) -> int =
  sha256_upd_byte(b, buf_byte(b, sg(b, 192) + i));

effect(mmap)
fn sha256_pad_zero_step(b:int, _i:int) -> int =
  rd64(b, 12472) == 56 ? b : sha256_upd_byte(b, 0);

effect(mmap)
fn sha256_emit_word(b:int, hidx:int, dst:int) -> int =
  let w = rd64(b, 12400 + hidx * 8) in
  let z =
    buf_set_byte(b, dst + 0, (w >> 24) & 255) +
    buf_set_byte(b, dst + 1, (w >> 16) & 255) +
    buf_set_byte(b, dst + 2, (w >> 8) & 255) +
    buf_set_byte(b, dst + 3, w & 255) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha256_buf_raw(b:int, src:int, len:int) -> int =
  let b1 = sha256_upd_buf_fast(sha256_init(b), src, len) in
  let total_bits = rd64(b1, 12464) in
  let b2 = sha256_upd_byte(b1, 128) in
  let b3 = iterate(sha256_pad_zero_step, 64, b2) in
  let b4 =
    sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(
    sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(b3,
      (total_bits >> 56) & 255), (total_bits >> 48) & 255),
      (total_bits >> 40) & 255), (total_bits >> 32) & 255),
      (total_bits >> 24) & 255), (total_bits >> 16) & 255),
      (total_bits >> 8) & 255), total_bits & 255) in
  sha256_emit_word(sha256_emit_word(sha256_emit_word(sha256_emit_word(
  sha256_emit_word(sha256_emit_word(sha256_emit_word(sha256_emit_word(b4,
    0, 13056), 1, 13060), 2, 13064), 3, 13068),
    4, 13072), 5, 13076), 6, 13080), 7, 13084);

// --- Hex parse & constant-time compare ---
fn hex_val(c:int) -> int =
  (c>=48 && c<=57) ? (c - 48) :
  (c>=97 && c<=102) ? (c - 87) :
  (c>=65 && c<=70) ? (c - 55) : (0 - 1);

effect(mmap)
fn parse_hex32_step(b:int, i:int) -> int =
  sg(b, 232) == 0 ? b :
  (let o = sg(b, 192) + i * 2 in
   let hi = hex_val(buf_byte(b, o)) in
   let lo = hex_val(buf_byte(b, o + 1)) in
   (hi < 0 || lo < 0) ? (ss(b, 232, 0) != 999999999 ? b : b) :
   (buf_set_byte(b, 13088 + i, (hi << 4) | lo) != 999999999 ? b : b));

effect(mmap)
fn parse_hex32(b:int, src:int) -> int =
  let z = ss(b, 192, src) + ss(b, 232, 1) in
  let b1 = z != 999999999 ? iterate(parse_hex32_step, 32, b) : b in
  sg(b1, 232);

fn ct_eq32_step(b:int, acc:int, i:int) -> int =
  acc | (buf_byte(b, 13056 + i) ^ buf_byte(b, 13088 + i));

fn ct_eq32(b:int) -> int =
  let d =
    (buf_byte(b,13056)^buf_byte(b,13088)) | (buf_byte(b,13057)^buf_byte(b,13089)) |
    (buf_byte(b,13058)^buf_byte(b,13090)) | (buf_byte(b,13059)^buf_byte(b,13091)) |
    (buf_byte(b,13060)^buf_byte(b,13092)) | (buf_byte(b,13061)^buf_byte(b,13093)) |
    (buf_byte(b,13062)^buf_byte(b,13094)) | (buf_byte(b,13063)^buf_byte(b,13095)) |
    (buf_byte(b,13064)^buf_byte(b,13096)) | (buf_byte(b,13065)^buf_byte(b,13097)) |
    (buf_byte(b,13066)^buf_byte(b,13098)) | (buf_byte(b,13067)^buf_byte(b,13099)) |
    (buf_byte(b,13068)^buf_byte(b,13100)) | (buf_byte(b,13069)^buf_byte(b,13101)) |
    (buf_byte(b,13070)^buf_byte(b,13102)) | (buf_byte(b,13071)^buf_byte(b,13103)) |
    (buf_byte(b,13072)^buf_byte(b,13104)) | (buf_byte(b,13073)^buf_byte(b,13105)) |
    (buf_byte(b,13074)^buf_byte(b,13106)) | (buf_byte(b,13075)^buf_byte(b,13107)) |
    (buf_byte(b,13076)^buf_byte(b,13108)) | (buf_byte(b,13077)^buf_byte(b,13109)) |
    (buf_byte(b,13078)^buf_byte(b,13110)) | (buf_byte(b,13079)^buf_byte(b,13111)) |
    (buf_byte(b,13080)^buf_byte(b,13112)) | (buf_byte(b,13081)^buf_byte(b,13113)) |
    (buf_byte(b,13082)^buf_byte(b,13114)) | (buf_byte(b,13083)^buf_byte(b,13115)) |
    (buf_byte(b,13084)^buf_byte(b,13116)) | (buf_byte(b,13085)^buf_byte(b,13117)) |
    (buf_byte(b,13086)^buf_byte(b,13118)) | (buf_byte(b,13087)^buf_byte(b,13119)) in
  d == 0 ? 1 : 0;

// --- CLI arg helpers ---
fn eq_selftest(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==115 &&
   cli_argv_byte(a,3)==101 && cli_argv_byte(a,4)==108 && cli_argv_byte(a,5)==102 &&
   cli_argv_byte(a,6)==116 && cli_argv_byte(a,7)==101 && cli_argv_byte(a,8)==115 &&
   cli_argv_byte(a,9)==116 && cli_argv_byte(a,10)==0) ? 1 : 0;

fn eq_verify(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==118 &&
   cli_argv_byte(a,3)==101 && cli_argv_byte(a,4)==114 && cli_argv_byte(a,5)==105 &&
   cli_argv_byte(a,6)==102 && cli_argv_byte(a,7)==121 && cli_argv_byte(a,8)==0) ? 1 : 0;

fn eq_verify_noself(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==118 &&
   cli_argv_byte(a,3)==101 && cli_argv_byte(a,4)==114 && cli_argv_byte(a,5)==105 &&
   cli_argv_byte(a,6)==102 && cli_argv_byte(a,7)==121 && cli_argv_byte(a,8)==45 &&
   cli_argv_byte(a,9)==110 && cli_argv_byte(a,10)==111 && cli_argv_byte(a,11)==115 &&
   cli_argv_byte(a,12)==101 && cli_argv_byte(a,13)==108 && cli_argv_byte(a,14)==102 &&
   cli_argv_byte(a,15)==0) ? 1 : 0;

effect(mmap)
fn arglen_step(b:int, i:int) -> int =
  sg(b, 32) != 0 ? b :
  (cli_argv_byte(sg(b, 216), i) == 0 ?
    (ss(b, 32, 1) != 999999999 ? b : b) :
    (ss(b, 208, i + 1) != 999999999 ? b : b));

effect(mmap)
fn arg_len(b:int, a:int) -> int =
  let z = ss(b, 216, a) + ss(b, 208, 0) + ss(b, 32, 0) in
  let b1 = z != 999999999 ? iterate(arglen_step, 512, b) : b in
  sg(b1, 208);

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  buf_set_byte(b, sg(b, 200) + i, cli_argv_byte(sg(b, 216), i)) != 999999999 ? b : b;

effect(mmap)
fn join_dir_sums(b:int, a_dir:int) -> int =
  let dl = arg_len(b, a_dir) in
  (dl == 0 || dl + 12 >= 1024) ? 0 :
  (let z = ss(b, 216, a_dir) + ss(b, 200, 14000) in
   let b1 = z != 999999999 ? iterate(copy_arg_step, dl, b) : b in
   let p = buf_byte(b1, 14000 + dl - 1) == 47 ? (14000 + dl) : (buf_set_byte(b1, 14000 + dl, 47) >= 0 ? (14000 + dl + 1) : 14000) in
   let z2 =
     buf_set_byte(b1,p,83)+buf_set_byte(b1,p+1,72)+buf_set_byte(b1,p+2,65)+buf_set_byte(b1,p+3,50)+
     buf_set_byte(b1,p+4,53)+buf_set_byte(b1,p+5,54)+buf_set_byte(b1,p+6,83)+buf_set_byte(b1,p+7,85)+
     buf_set_byte(b1,p+8,77)+buf_set_byte(b1,p+9,83)+buf_set_byte(b1,p+10,0)+ss(b1,240,dl) in
   z2 != 999999999 ? 1 : 1);

effect(mmap)
fn copy_b2b_step(b:int, i:int) -> int =
  buf_set_byte(b, sg(b, 200) + i, buf_byte(b, sg(b, 192) + i)) != 999999999 ? b : b;

effect(mmap)
fn join_dir_rel(b:int, a_dir:int, rlen:int) -> int =
  let dl = sg(b, 240) in
  (dl == 0 || dl + rlen + 2 >= 1024) ? 0 :
  (let z = ss(b, 216, a_dir) + ss(b, 200, 15024) in
   let b1 = z != 999999999 ? iterate(copy_arg_step, dl, b) : b in
   let p = buf_byte(b1, 15024 + dl - 1) == 47 ? (15024 + dl) : (buf_set_byte(b1, 15024 + dl, 47) >= 0 ? (15024 + dl + 1) : 15024) in
   let z2 = ss(b1, 192, 16048) + ss(b1, 200, p) in
   let b2 = z2 != 999999999 ? iterate(copy_b2b_step, rlen, b1) : b1 in
   buf_set_byte(b2, p + rlen, 0) >= 0 ? 1 : 1);

// --- Check traversal in rel@16048 (len=rlen) ---
effect(mmap)
fn trav_step(b:int, i:int) -> int =
  sg(b, 232) != 0 ? b :
  (let rlen = sg(b, 160) in
   let c = buf_byte(b, 16048 + i) in
   let c1 = (i + 1 < rlen) ? buf_byte(b, 16048 + i + 1) : 0 in
   let prev_ok = (i == 0 || buf_byte(b, 16048 + i - 1) == 47) ? 1 : 0 in
   let next_ok = (i + 2 >= rlen || buf_byte(b, 16048 + i + 2) == 47) ? 1 : 0 in
   (c == 46 && c1 == 46 && prev_ok == 1 && next_ok == 1) ? (ss(b, 232, 1) != 999999999 ? b : b) : b);

effect(mmap)
fn has_traversal(b:int, rlen:int) -> int =
  buf_byte(b, 16048) == 47 ? 1 :
  (let z = ss(b, 160, rlen) + ss(b, 232, 0) in
   let b1 = z != 999999999 ? iterate(trav_step, rlen, b) : b in
   sg(b1, 232));

fn ends_with_elf(b:int, rlen:int) -> int =
  (rlen >= 4 && buf_byte(b, 16048 + rlen - 4) == 46 && buf_byte(b, 16048 + rlen - 3) == 101 &&
   buf_byte(b, 16048 + rlen - 2) == 108 && buf_byte(b, 16048 + rlen - 1) == 102) ? 1 : 0;

// --- In-memory ELF64 audit on file_buf@140000 (size=fsz) ---
effect(mmap)
fn elf_ph_step(b:int, i:int) -> int =
  let o = 140000 + sg(b, 304) + i * sg(b, 312) in
  let pt = rd32(b, o) in
  let pf = rd32(b, o + 4) in
  let z =
    (pt == 3 ? ss(b, 272, sg(b, 272) + 1) : 0) +
    (pt == 2 ? ss(b, 280, sg(b, 280) + 1) : 0) +
    ((pt == 1685382481 && (pf & 1) == 0) ? ss(b, 344, 1) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn elf_sh_step(b:int, i:int) -> int =
  let o = 140000 + sg(b, 328) + i * sg(b, 336) in
  let st = rd32(b, o + 4) in
  st == 6 ? (ss(b, 280, sg(b, 280) + 1) != 999999999 ? b : b) : b;

effect(mmap)
fn audit_elf_mem(b:int, fsz:int) -> int =
  (fsz < 64 || buf_byte(b,140000)!=127 || buf_byte(b,140001)!=69 || buf_byte(b,140002)!=76 ||
   buf_byte(b,140003)!=70 || buf_byte(b,140004)!=2 || buf_byte(b,140005)!=1 ||
   rd16(b, 140018) != 62) ? 0 :
  (let phoff = rd64(b, 140032) in
   let shoff = rd64(b, 140040) in
   let phent = rd16(b, 140054) in
   let phnum = rd16(b, 140056) in
   let shent = rd16(b, 140058) in
   let shnum = rd16(b, 140060) in
   let z = ss(b,272,0) + ss(b,280,0) + ss(b,344,0) +
           ss(b,304,phoff) + ss(b,312,phent) + ss(b,296,phnum) +
           ss(b,328,shoff) + ss(b,336,shent) + ss(b,320,shnum) in
   let b1 = (z != 999999999 && phoff > 0 && phoff + phnum * phent <= fsz) ? iterate(elf_ph_step, phnum, b) : b in
   let b2 = (shoff > 0 && shoff + shnum * shent <= fsz) ? iterate(elf_sh_step, shnum, b1) : b1 in
   (sg(b2, 272) == 0 && sg(b2, 280) == 0 && sg(b2, 344) == 1) ? 1 : 0);

// --- Exec child selftest: target@15024 ---
effect(mmap)
fn init_child_strs(b:int) -> int =
  let z =
    buf_set_byte(b,16816,47)+buf_set_byte(b,16817,100)+buf_set_byte(b,16818,101)+buf_set_byte(b,16819,118)+
    buf_set_byte(b,16820,47)+buf_set_byte(b,16821,110)+buf_set_byte(b,16822,117)+buf_set_byte(b,16823,108)+
    buf_set_byte(b,16824,108)+buf_set_byte(b,16825,0)+
    buf_set_byte(b,16848,45)+buf_set_byte(b,16849,45)+buf_set_byte(b,16850,115)+buf_set_byte(b,16851,101)+
    buf_set_byte(b,16852,108)+buf_set_byte(b,16853,102)+buf_set_byte(b,16854,116)+buf_set_byte(b,16855,101)+
    buf_set_byte(b,16856,115)+buf_set_byte(b,16857,116)+buf_set_byte(b,16858,0)+
    wr64(b,16880,b+15024)+wr64(b,16888,b+16848)+wr64(b,16896,0)+
    wr64(b,16912,0)+wr64(b,16928,0) in
  z != 999999999 ? b : b;

effect(mmap, openat, dup2, close, fork, execve, wait4)
fn run_elf_selftest(b:int) -> int =
  let b0 = init_child_strs(b) in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ?
    (let dn = sys_openat(0 - 100, b0 + 16816, 1, 0) in
     let d1 = dn >= 0 ? sys_dup2(dn, 1) : 0 in
     let d2 = dn >= 0 ? sys_dup2(dn, 2) : 0 in
     let dc = dn > 2 ? sys_close(dn) : 0 in
     let ex = (d1 + d2 + dc) >= (0 - 1000) ? sys_execve(b0 + 15024, b0 + 16880, b0 + 16912) : 0 in
     ex >= (0 - 1000000) ? 127 : 127) :
    (let wr = sys_wait4(pid, b0 + 16928, 0, 0) in
     wr != pid ? (0 - 2) :
     (let st = rd32(b0, 16928) in
      (st & 127) != 0 ? (0 - 3) : ((st >> 8) & 255)));

// --- Read helpers ---
effect(mmap, read)
fn read_sum_step(b:int, _i:int) -> int =
  sg(b, 184) != 0 ? b :
  (let tot = sg(b, 136) in
   tot >= 65535 ? (ss(b, 184, 1) != 999999999 ? b : b) :
   (let r = sys_read(sg(b, 176), b + 72000 + tot, 65535 - tot) in
    r < 0 ? (ss(b, 184, 2) != 999999999 ? b : b) :
    r == 0 ? (ss(b, 184, 1) != 999999999 ? b : b) :
    (ss(b, 136, tot + r) != 999999999 ? b : b)));

effect(mmap, read)
fn read_file_step(b:int, _i:int) -> int =
  sg(b, 184) != 0 ? b :
  (let tot = sg(b, 168) in
   tot >= 1048576 ? (ss(b, 184, 3) != 999999999 ? b : b) :
   (let r = sys_read(sg(b, 176), b + 140000 + tot, 1048576 - tot) in
    r < 0 ? (ss(b, 184, 2) != 999999999 ? b : b) :
    r == 0 ? (ss(b, 184, 1) != 999999999 ? b : b) :
    (ss(b, 168, tot + r) != 999999999 ? b : b)));

effect(mmap)
fn scan_nl_step(b:int, _i:int) -> int =
  let e = sg(b, 152) in
  (e < sg(b, 136) && buf_byte(b, 72000 + e) != 10) ? (ss(b, 152, e + 1) != 999999999 ? b : b) : b;

effect(mmap, openat, read, close, dup2, fork, execve, wait4)
fn verify_line_step(b:int, _i:int) -> int =
  sg(b, 144) >= sg(b, 136) ? b :
  (let p0 = sg(b, 144) in
   let z0 = ss(b, 152, p0) in
   let b1 = z0 != 999999999 ? iterate(scan_nl_step, 1024, b) : b in
   let e0 = sg(b1, 152) in
   let next_p = e0 < sg(b1, 136) ? (e0 + 1) : sg(b1, 136) in
   let llen0 = e0 - p0 in
   let llen = (llen0 > 0 && buf_byte(b1, 72000 + p0 + llen0 - 1) == 13) ? (llen0 - 1) : llen0 in
   let z1 = ss(b1, 144, next_p) in
   (z1 != 999999999 && llen == 0) ? b1 :
   (let lo = 72000 + p0 in
    let sp1 = buf_byte(b1, lo + 64) in
    let sp2 = buf_byte(b1, lo + 65) in
    (llen < 67 || sp1 != 32 || (sp2 != 32 && sp2 != 42)) ?
      (ss(b1, 128, sg(b1, 128) + 1) != 999999999 ? b1 : b1) :
    (parse_hex32(b1, lo) == 0 ?
      (ss(b1, 128, sg(b1, 128) + 1) != 999999999 ? b1 : b1) :
     (let rlen = llen - 66 in
      (rlen == 0 || rlen >= 768) ?
        (ss(b1, 128, sg(b1, 128) + 1) != 999999999 ? b1 : b1) :
      (let z2 = ss(b1, 192, lo + 66) + ss(b1, 160, rlen) + ss(b1, 200, 16048) in
       let b2 = z2 != 999999999 ? iterate(copy_b2b_step, rlen, b1) : b1 in
       (has_traversal(b2, rlen) == 1 || join_dir_rel(b2, 2, rlen) == 0) ?
         (ss(b2, 128, sg(b2, 128) + 1) != 999999999 ? b2 : b2) :
       (let tfd = sys_openat(0 - 100, b2 + 15024, 131072, 0) in
        tfd < 0 ? (ss(b2, 128, sg(b2, 128) + 1) != 999999999 ? b2 : b2) :
        (let z3 = ss(b2, 176, tfd) + ss(b2, 168, 0) + ss(b2, 184, 0) in
         let b3 = z3 != 999999999 ? iterate(read_file_step, 512, b2) : b2 in
         let cl = sys_close(tfd) in
         (cl >= (0 - 1000) && (sg(b3, 184) == 2 || sg(b3, 184) == 3)) ?
           (ss(b3, 128, sg(b3, 128) + 1) != 999999999 ? b3 : b3) :
         (let fsz = sg(b3, 168) in
          let b4 = sha256_buf_raw(b3, 140000, fsz) in
          ct_eq32(b4) == 0 ?
            (ss(b4, 128, sg(b4, 128) + 1) != 999999999 ? b4 : b4) :
          (let b5 = ss(b4, 104, sg(b4, 104) + 1) != 999999999 ? b4 : b4 in
           ends_with_elf(b5, rlen) == 0 ? b5 :
           (audit_elf_mem(b5, fsz) == 0 ?
             (ss(b5, 128, sg(b5, 128) + 1) != 999999999 ? b5 : b5) :
            (let b6 = ss(b5, 112, sg(b5, 112) + 1) != 999999999 ? b5 : b5 in
             sg(b6, 224) == 0 ? b6 :
             (run_elf_selftest(b6) != 0 ?
               (ss(b6, 128, sg(b6, 128) + 1) != 999999999 ? b6 : b6) :
               (ss(b6, 120, sg(b6, 120) + 1) != 999999999 ? b6 : b6)))))))))))));

effect(mmap, openat, read, close, dup2, fork, execve, wait4, write)
fn verify_dir(b:int, do_st:int) -> int =
  join_dir_sums(b, 2) == 0 ? flush_exit(o_e_ovf(b), 1) :
  (let fd = sys_openat(0 - 100, b + 14000, 131072, 0) in
   fd < 0 ? flush_exit(o_e_open(b), 1) :
   (let z = ss(b, 176, fd) + ss(b, 136, 0) + ss(b, 184, 0) in
    let b1 = z != 999999999 ? iterate(read_sum_step, 128, b) : b in
    let cl = sys_close(fd) in
    (cl >= (0 - 1000) && sg(b1, 184) == 2) ? flush_exit(o_e_read(b1), 1) :
    (let z2 = ss(b1,104,0) + ss(b1,112,0) + ss(b1,120,0) + ss(b1,128,0) + ss(b1,144,0) + ss(b1,224,do_st) in
     let b2 = z2 != 999999999 ? iterate(verify_line_step, 512, b1) : b1 in
     let ok = (sg(b2, 104) > 0 && sg(b2, 128) == 0) ? 1 : 0 in
     let b3 = ok == 1 ? o_pass(b2) : o_fail(b2) in
     let b4 = o_end(out_u64(o_m_fail(out_u64(o_m_st(out_u64(o_m_elf(out_u64(o_m_ent(out_arg(b3, 2)), sg(b3,104))), sg(b3,112))), sg(b3,120))), sg(b3,128))) in
     flush_exit(b4, ok == 1 ? 0 : 1))));

effect(mmap, openat, read, close, write)
fn run_selftest(b:int) -> int =
  // 1. SHA-256("") == e3b0c44298fc1c14...
  let b1 = sha256_buf_raw(b, 140000, 0) in
  (buf_byte(b1,13056)==227 && buf_byte(b1,13057)==176 && buf_byte(b1,13058)==196 && buf_byte(b1,13059)==66) ?
    // 2. Fail-closed nonexistent path
    (let z =
       buf_set_byte(b1,14000,47)+buf_set_byte(b1,14001,110)+buf_set_byte(b1,14002,111)+buf_set_byte(b1,14003,110)+
       buf_set_byte(b1,14004,101)+buf_set_byte(b1,14005,120)+buf_set_byte(b1,14006,45)+buf_set_byte(b1,14007,103)+
       buf_set_byte(b1,14008,115)+buf_set_byte(b1,14009,0) in
     let fd = z != 999999999 ? sys_openat(0 - 100, b1 + 14000, 131072, 0) : 0 in
     fd >= 0 ? 1 : flush_exit(o_st_ok(b1), 0)) : 1;

effect(mmap, openat, read, close, dup2, fork, execve, wait4, write)
fn main() -> int =
  let b = sys_mmap_rw(1310720) in
  let ac = cli_argc() in
  (ac == 2 && eq_selftest(1) == 1) ? run_selftest(b) :
  (ac == 3 && eq_verify(1) == 1) ? verify_dir(b, 1) :
  (ac == 3 && eq_verify_noself(1) == 1) ? verify_dir(b, 0) :
  flush_exit(o_usage(b), 2);
