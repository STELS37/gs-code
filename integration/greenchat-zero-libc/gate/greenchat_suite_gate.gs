// Pure-GS zero-libc replacement for integration/greenchat-zero-libc/gate/greenchat_suite_gate.c
// Memory map (b = sys_mmap_rw(2359296)):
//        0..8191: stdout buffer
//     8192..12287: stderr buffer
//    12288..12351: u64 digit reverse buffer
//    12400..12463: sha256 h[8], bitlen (12464), buflen (12472), buf[64] (12480..12543)
//    12544..13055: sha256 w[64]
//    13056..13087: sha256 got[32]
//    13088..13119: exp[32]
//    14000..14511: dir_path (512B)
//    14512..15023: sum_path (512B)
//    15024..15535: elf_path (512B)
//    15536..16047: fpath (512B)
//    16048..16303: fname (256B)
//    16816..16847: "/dev/null\0"
//    16848..16879: "--selftest\0"
//    16880..16911: argv[3]
//    16912..16927: envp[1]
//    16928..16935: wait4 status
//    17000..17511: root_path (512B)
//    20000..29119: 57 BatchSpec entries (stride 160B)
//    69632..70143: sha256 K[64]
//    70400..70911: scalars:
//      0: out_pos    8: err_pos   16: rev_len   24: fmt_v    32: stop
//     40: sha_a     48: sha_b     56: sha_c     64: sha_d
//     72: sha_e     80: sha_f     88: sha_g     96: sha_h
//    104: passed   112: sha_entries 120: ff_idx 128: ff_reason
//    136: slen     144: pos      152: end      160: flen
//    168: fsz      176: fd       184: rstop    192: src_off
//    200: dst_off  208: tmp_len  216: tmp_arg  224: dir_len
//    232: ok       240: root_len 248: saw_tgt  256: b_entries
//    264: err_code 272: interp   280: dyn      288: phoff
//    296: phent    304: phnum    312: shoff    320: shent
//    328: shnum    336: cur_bidx 344: tmp_len2
//    72000..80191: sum_buf (8192B)
//    81920..2179071: file_buf (2097152B = 2 MiB)

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) | (buf_byte(b, off + 5) << 40) | (buf_byte(b, off + 6) << 48) | (buf_byte(b, off + 7) << 56);
fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);
fn rd16(b:int, off:int) -> int = buf_byte(b, off) | (buf_byte(b, off + 1) << 8);
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) + buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) + buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) + buf_set_byte(b, off + 7, (v >> 56) & 255);
fn sg(b:int, o:int) -> int = rd64(b, 70400 + o);
fn ss(b:int, o:int, v:int) -> int = wr64(b, 70400 + o, v);
fn u32m(x:int) -> int = x & 4294967295;
fn rotr32(x:int, n:int) -> int = u32m((u32m(x) >> n) | (u32m(x) << (32 - n)));

effect(mmap)
fn out_ch(b:int, c:int) -> int =
  let p = sg(b, 0) in (buf_set_byte(b, p, c) + ss(b, 0, p + 1)) != 999999999 ? b : b;
effect(mmap)
fn err_ch(b:int, c:int) -> int =
  let p = sg(b, 8) in (buf_set_byte(b, 8192 + p, c) + ss(b, 8, p + 1)) != 999999999 ? b : b;
effect(mmap)
fn out_buf_step(b:int, i:int) -> int = out_ch(b, buf_byte(b, sg(b, 192) + i));
effect(mmap)
fn out_buf(b:int, off:int, n:int) -> int =
  let z = ss(b, 192, off) in z != 999999999 ? iterate(out_buf_step, n, b) : b;
effect(mmap)
fn rev_step(b:int, i:int) -> int =
  let n = sg(b, 16) in i < n ? out_ch(b, buf_byte(b, 12288 + n - 1 - i)) : b;
effect(mmap)
fn dig_step(b:int, _i:int) -> int =
  let st = sg(b, 32) in let v = sg(b, 24) in let q = v / 10 in let r = v - q * 10 in
  let z = st != 0 ? 0 : (let p = sg(b, 16) in buf_set_byte(b, 12288 + p, 48 + r) + ss(b, 16, p + 1) + ss(b, 24, q) + (q == 0 ? ss(b, 32, 1) : 0)) in
  z != 999999999 ? b : b;
effect(mmap)
fn out_u64(b:int, v:int) -> int =
  let z = ss(b, 24, v) + ss(b, 16, 0) + ss(b, 32, 0) in
  let b1 = z != 999999999 ? iterate(dig_step, 24, b) : b in
  iterate(rev_step, sg(b1, 16), b1);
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
  let b8 = err_ch(b7, 45) in
  let b9 = err_ch(b8, 45) in
  let b10 = err_ch(b9, 115) in
  let b11 = err_ch(b10, 101) in
  let b12 = err_ch(b11, 108) in
  let b13 = err_ch(b12, 102) in
  let b14 = err_ch(b13, 116) in
  let b15 = err_ch(b14, 101) in
  let b16 = err_ch(b15, 115) in
  let b17 = err_ch(b16, 116) in
  let b18 = err_ch(b17, 32) in
  let b19 = err_ch(b18, 124) in
  let b20 = err_ch(b19, 32) in
  let b21 = err_ch(b20, 45) in
  let b22 = err_ch(b21, 45) in
  let b23 = err_ch(b22, 118) in
  let b24 = err_ch(b23, 101) in
  let b25 = err_ch(b24, 114) in
  let b26 = err_ch(b25, 105) in
  let b27 = err_ch(b26, 102) in
  let b28 = err_ch(b27, 121) in
  let b29 = err_ch(b28, 32) in
  let b30 = err_ch(b29, 91) in
  let b31 = err_ch(b30, 45) in
  let b32 = err_ch(b31, 45) in
  let b33 = err_ch(b32, 114) in
  let b34 = err_ch(b33, 111) in
  let b35 = err_ch(b34, 111) in
  let b36 = err_ch(b35, 116) in
  let b37 = err_ch(b36, 32) in
  let b38 = err_ch(b37, 60) in
  let b39 = err_ch(b38, 100) in
  let b40 = err_ch(b39, 105) in
  let b41 = err_ch(b40, 114) in
  let b42 = err_ch(b41, 62) in
  let b43 = err_ch(b42, 93) in
  err_ch(b43, 10);
effect(mmap)
fn o_inval(b:int) -> int =
  let b1 = err_ch(b, 105) in
  let b2 = err_ch(b1, 110) in
  let b3 = err_ch(b2, 118) in
  let b4 = err_ch(b3, 97) in
  let b5 = err_ch(b4, 108) in
  let b6 = err_ch(b5, 105) in
  let b7 = err_ch(b6, 100) in
  let b8 = err_ch(b7, 32) in
  let b9 = err_ch(b8, 97) in
  let b10 = err_ch(b9, 114) in
  let b11 = err_ch(b10, 103) in
  let b12 = err_ch(b11, 117) in
  let b13 = err_ch(b12, 109) in
  let b14 = err_ch(b13, 101) in
  let b15 = err_ch(b14, 110) in
  let b16 = err_ch(b15, 116) in
  let b17 = err_ch(b16, 115) in
  err_ch(b17, 10);
effect(mmap)
fn o_trav(b:int) -> int =
  let b1 = err_ch(b, 69) in
  let b2 = err_ch(b1, 82) in
  let b3 = err_ch(b2, 82) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 82) in
  let b6 = err_ch(b5, 79) in
  let b7 = err_ch(b6, 79) in
  let b8 = err_ch(b7, 84) in
  let b9 = err_ch(b8, 95) in
  let b10 = err_ch(b9, 84) in
  let b11 = err_ch(b10, 82) in
  let b12 = err_ch(b11, 65) in
  let b13 = err_ch(b12, 86) in
  let b14 = err_ch(b13, 69) in
  let b15 = err_ch(b14, 82) in
  let b16 = err_ch(b15, 83) in
  let b17 = err_ch(b16, 65) in
  let b18 = err_ch(b17, 76) in
  err_ch(b18, 10);
effect(mmap)
fn o_st_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 101) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 102) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 101) in
  let b9 = out_ch(b8, 115) in
  let b10 = out_ch(b9, 116) in
  let b11 = out_ch(b10, 95) in
  let b12 = out_ch(b11, 112) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 115) in
  let b15 = out_ch(b14, 115) in
  let b16 = out_ch(b15, 34) in
  out_ch(b16, 58);
effect(mmap)
fn o_st_end(b:int) -> int =
  let b1 = out_ch(b, 44) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 101) in
  let b5 = out_ch(b4, 108) in
  let b6 = out_ch(b5, 102) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 101) in
  let b9 = out_ch(b8, 115) in
  let b10 = out_ch(b9, 116) in
  let b11 = out_ch(b10, 95) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 111) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 97) in
  let b16 = out_ch(b15, 108) in
  let b17 = out_ch(b16, 34) in
  let b18 = out_ch(b17, 58) in
  let b19 = out_ch(b18, 52) in
  let b20 = out_ch(b19, 125) in
  out_ch(b20, 10);
effect(mmap)
fn o_pass_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 117) in
  let b8 = out_ch(b7, 115) in
  let b9 = out_ch(b8, 34) in
  let b10 = out_ch(b9, 58) in
  let b11 = out_ch(b10, 34) in
  let b12 = out_ch(b11, 80) in
  let b13 = out_ch(b12, 65) in
  let b14 = out_ch(b13, 83) in
  let b15 = out_ch(b14, 83) in
  let b16 = out_ch(b15, 34) in
  let b17 = out_ch(b16, 44) in
  let b18 = out_ch(b17, 34) in
  let b19 = out_ch(b18, 112) in
  let b20 = out_ch(b19, 97) in
  let b21 = out_ch(b20, 115) in
  let b22 = out_ch(b21, 115) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 100) in
  let b25 = out_ch(b24, 34) in
  let b26 = out_ch(b25, 58) in
  let b27 = out_ch(b26, 53) in
  let b28 = out_ch(b27, 55) in
  let b29 = out_ch(b28, 44) in
  let b30 = out_ch(b29, 34) in
  let b31 = out_ch(b30, 116) in
  let b32 = out_ch(b31, 111) in
  let b33 = out_ch(b32, 116) in
  let b34 = out_ch(b33, 97) in
  let b35 = out_ch(b34, 108) in
  let b36 = out_ch(b35, 34) in
  let b37 = out_ch(b36, 58) in
  let b38 = out_ch(b37, 53) in
  let b39 = out_ch(b38, 55) in
  let b40 = out_ch(b39, 44) in
  let b41 = out_ch(b40, 34) in
  let b42 = out_ch(b41, 115) in
  let b43 = out_ch(b42, 104) in
  let b44 = out_ch(b43, 97) in
  let b45 = out_ch(b44, 95) in
  let b46 = out_ch(b45, 101) in
  let b47 = out_ch(b46, 110) in
  let b48 = out_ch(b47, 116) in
  let b49 = out_ch(b48, 114) in
  let b50 = out_ch(b49, 105) in
  let b51 = out_ch(b50, 101) in
  let b52 = out_ch(b51, 115) in
  let b53 = out_ch(b52, 34) in
  out_ch(b53, 58);
effect(mmap)
fn o_pass_end(b:int) -> int =
  let b1 = out_ch(b, 44) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 105) in
  let b4 = out_ch(b3, 110) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 101) in
  let b7 = out_ch(b6, 114) in
  let b8 = out_ch(b7, 112) in
  let b9 = out_ch(b8, 34) in
  let b10 = out_ch(b9, 58) in
  let b11 = out_ch(b10, 48) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 100) in
  let b15 = out_ch(b14, 121) in
  let b16 = out_ch(b15, 110) in
  let b17 = out_ch(b16, 95) in
  let b18 = out_ch(b17, 115) in
  let b19 = out_ch(b18, 101) in
  let b20 = out_ch(b19, 99) in
  let b21 = out_ch(b20, 34) in
  let b22 = out_ch(b21, 58) in
  let b23 = out_ch(b22, 48) in
  let b24 = out_ch(b23, 125) in
  out_ch(b24, 10);
effect(mmap)
fn o_fail_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 116) in
  let b5 = out_ch(b4, 97) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 117) in
  let b8 = out_ch(b7, 115) in
  let b9 = out_ch(b8, 34) in
  let b10 = out_ch(b9, 58) in
  let b11 = out_ch(b10, 34) in
  let b12 = out_ch(b11, 70) in
  let b13 = out_ch(b12, 65) in
  let b14 = out_ch(b13, 73) in
  let b15 = out_ch(b14, 76) in
  let b16 = out_ch(b15, 34) in
  let b17 = out_ch(b16, 44) in
  let b18 = out_ch(b17, 34) in
  let b19 = out_ch(b18, 112) in
  let b20 = out_ch(b19, 97) in
  let b21 = out_ch(b20, 115) in
  let b22 = out_ch(b21, 115) in
  let b23 = out_ch(b22, 101) in
  let b24 = out_ch(b23, 100) in
  let b25 = out_ch(b24, 34) in
  out_ch(b25, 58);
effect(mmap)
fn o_fail_mid(b:int) -> int =
  let b1 = out_ch(b, 44) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 111) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 97) in
  let b7 = out_ch(b6, 108) in
  let b8 = out_ch(b7, 34) in
  let b9 = out_ch(b8, 58) in
  let b10 = out_ch(b9, 53) in
  let b11 = out_ch(b10, 55) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 102) in
  let b15 = out_ch(b14, 105) in
  let b16 = out_ch(b15, 114) in
  let b17 = out_ch(b16, 115) in
  let b18 = out_ch(b17, 116) in
  let b19 = out_ch(b18, 95) in
  let b20 = out_ch(b19, 102) in
  let b21 = out_ch(b20, 97) in
  let b22 = out_ch(b21, 105) in
  let b23 = out_ch(b22, 108) in
  let b24 = out_ch(b23, 34) in
  let b25 = out_ch(b24, 58) in
  out_ch(b25, 34);
effect(mmap)
fn o_fail_end(b:int) -> int =
  let b1 = out_ch(b, 34) in
  let b2 = out_ch(b1, 125) in
  out_ch(b2, 10);
effect(mmap)
fn er_po(b:int) -> int =
  let b1 = out_ch(b, 112) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 104) in
  let b5 = out_ch(b4, 95) in
  let b6 = out_ch(b5, 111) in
  let b7 = out_ch(b6, 118) in
  let b8 = out_ch(b7, 101) in
  let b9 = out_ch(b8, 114) in
  let b10 = out_ch(b9, 102) in
  let b11 = out_ch(b10, 108) in
  let b12 = out_ch(b11, 111) in
  out_ch(b12, 119);
effect(mmap)
fn er_ms(b:int) -> int =
  let b1 = out_ch(b, 109) in
  let b2 = out_ch(b1, 105) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 115) in
  let b5 = out_ch(b4, 105) in
  let b6 = out_ch(b5, 110) in
  let b7 = out_ch(b6, 103) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 115) in
  let b10 = out_ch(b9, 104) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 50) in
  let b13 = out_ch(b12, 53) in
  let b14 = out_ch(b13, 54) in
  let b15 = out_ch(b14, 115) in
  let b16 = out_ch(b15, 117) in
  let b17 = out_ch(b16, 109) in
  out_ch(b17, 115);
effect(mmap)
fn er_stl(b:int) -> int =
  let b1 = out_ch(b, 115) in
  let b2 = out_ch(b1, 104) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 50) in
  let b5 = out_ch(b4, 53) in
  let b6 = out_ch(b5, 54) in
  let b7 = out_ch(b6, 115) in
  let b8 = out_ch(b7, 117) in
  let b9 = out_ch(b8, 109) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 95) in
  let b12 = out_ch(b11, 116) in
  let b13 = out_ch(b12, 111) in
  let b14 = out_ch(b13, 111) in
  let b15 = out_ch(b14, 95) in
  let b16 = out_ch(b15, 108) in
  let b17 = out_ch(b16, 97) in
  let b18 = out_ch(b17, 114) in
  let b19 = out_ch(b18, 103) in
  out_ch(b19, 101);
effect(mmap)
fn er_srf(b:int) -> int =
  let b1 = out_ch(b, 115) in
  let b2 = out_ch(b1, 104) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 50) in
  let b5 = out_ch(b4, 53) in
  let b6 = out_ch(b5, 54) in
  let b7 = out_ch(b6, 115) in
  let b8 = out_ch(b7, 117) in
  let b9 = out_ch(b8, 109) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 95) in
  let b12 = out_ch(b11, 114) in
  let b13 = out_ch(b12, 101) in
  let b14 = out_ch(b13, 97) in
  let b15 = out_ch(b14, 100) in
  let b16 = out_ch(b15, 95) in
  let b17 = out_ch(b16, 102) in
  let b18 = out_ch(b17, 97) in
  let b19 = out_ch(b18, 105) in
  out_ch(b19, 108);
effect(mmap)
fn er_msl(b:int) -> int =
  let b1 = out_ch(b, 109) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 108) in
  let b4 = out_ch(b3, 102) in
  let b5 = out_ch(b4, 111) in
  let b6 = out_ch(b5, 114) in
  let b7 = out_ch(b6, 109) in
  let b8 = out_ch(b7, 101) in
  let b9 = out_ch(b8, 100) in
  let b10 = out_ch(b9, 95) in
  let b11 = out_ch(b10, 115) in
  let b12 = out_ch(b11, 104) in
  let b13 = out_ch(b12, 97) in
  let b14 = out_ch(b13, 95) in
  let b15 = out_ch(b14, 108) in
  let b16 = out_ch(b15, 105) in
  let b17 = out_ch(b16, 110) in
  out_ch(b17, 101);
effect(mmap)
fn er_bsh(b:int) -> int =
  let b1 = out_ch(b, 98) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 100) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 115) in
  let b6 = out_ch(b5, 104) in
  let b7 = out_ch(b6, 97) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 104) in
  let b10 = out_ch(b9, 101) in
  out_ch(b10, 120);
effect(mmap)
fn er_bss(b:int) -> int =
  let b1 = out_ch(b, 98) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 100) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 115) in
  let b6 = out_ch(b5, 104) in
  let b7 = out_ch(b6, 97) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 115) in
  let b10 = out_ch(b9, 101) in
  out_ch(b10, 112);
effect(mmap)
fn er_bsf(b:int) -> int =
  let b1 = out_ch(b, 98) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 100) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 115) in
  let b6 = out_ch(b5, 104) in
  let b7 = out_ch(b6, 97) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 102) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 109) in
  out_ch(b12, 101);
effect(mmap)
fn er_htm(b:int) -> int =
  let b1 = out_ch(b, 104) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 104) in
  let b5 = out_ch(b4, 95) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 97) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 103) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 116) in
  let b12 = out_ch(b11, 95) in
  let b13 = out_ch(b12, 109) in
  let b14 = out_ch(b13, 105) in
  let b15 = out_ch(b14, 115) in
  let b16 = out_ch(b15, 115) in
  let b17 = out_ch(b16, 105) in
  let b18 = out_ch(b17, 110) in
  out_ch(b18, 103);
effect(mmap)
fn er_smm(b:int) -> int =
  let b1 = out_ch(b, 115) in
  let b2 = out_ch(b1, 104) in
  let b3 = out_ch(b2, 97) in
  let b4 = out_ch(b3, 50) in
  let b5 = out_ch(b4, 53) in
  let b6 = out_ch(b5, 54) in
  let b7 = out_ch(b6, 95) in
  let b8 = out_ch(b7, 109) in
  let b9 = out_ch(b8, 105) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 109) in
  let b12 = out_ch(b11, 97) in
  let b13 = out_ch(b12, 116) in
  let b14 = out_ch(b13, 99) in
  out_ch(b14, 104);
effect(mmap)
fn er_tni(b:int) -> int =
  let b1 = out_ch(b, 116) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 114) in
  let b4 = out_ch(b3, 103) in
  let b5 = out_ch(b4, 101) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 95) in
  let b8 = out_ch(b7, 110) in
  let b9 = out_ch(b8, 111) in
  let b10 = out_ch(b9, 116) in
  let b11 = out_ch(b10, 95) in
  let b12 = out_ch(b11, 105) in
  let b13 = out_ch(b12, 110) in
  let b14 = out_ch(b13, 95) in
  let b15 = out_ch(b14, 115) in
  let b16 = out_ch(b15, 104) in
  let b17 = out_ch(b16, 97) in
  let b18 = out_ch(b17, 50) in
  let b19 = out_ch(b18, 53) in
  let b20 = out_ch(b19, 54) in
  let b21 = out_ch(b20, 115) in
  let b22 = out_ch(b21, 117) in
  let b23 = out_ch(b22, 109) in
  out_ch(b23, 115);
effect(mmap)
fn er_oe(b:int) -> int =
  let b1 = out_ch(b, 111) in
  let b2 = out_ch(b1, 112) in
  let b3 = out_ch(b2, 101) in
  let b4 = out_ch(b3, 110) in
  let b5 = out_ch(b4, 95) in
  let b6 = out_ch(b5, 101) in
  let b7 = out_ch(b6, 108) in
  let b8 = out_ch(b7, 102) in
  let b9 = out_ch(b8, 95) in
  let b10 = out_ch(b9, 102) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 105) in
  out_ch(b12, 108);
effect(mmap)
fn er_et(b:int) -> int =
  let b1 = out_ch(b, 101) in
  let b2 = out_ch(b1, 108) in
  let b3 = out_ch(b2, 102) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 111) in
  let b7 = out_ch(b6, 111) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 115) in
  let b10 = out_ch(b9, 109) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 108) in
  out_ch(b12, 108);
effect(mmap)
fn er_bem(b:int) -> int =
  let b1 = out_ch(b, 98) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 100) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 101) in
  let b6 = out_ch(b5, 108) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 109) in
  let b10 = out_ch(b9, 97) in
  let b11 = out_ch(b10, 103) in
  let b12 = out_ch(b11, 105) in
  out_ch(b12, 99);
effect(mmap)
fn er_nel(b:int) -> int =
  let b1 = out_ch(b, 110) in
  let b2 = out_ch(b1, 111) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 101) in
  let b6 = out_ch(b5, 108) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 54) in
  let b9 = out_ch(b8, 52) in
  let b10 = out_ch(b9, 95) in
  let b11 = out_ch(b10, 108) in
  out_ch(b11, 101);
effect(mmap)
fn er_nx8(b:int) -> int =
  let b1 = out_ch(b, 110) in
  let b2 = out_ch(b1, 111) in
  let b3 = out_ch(b2, 116) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 120) in
  let b6 = out_ch(b5, 56) in
  let b7 = out_ch(b6, 54) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 54) in
  out_ch(b9, 52);
effect(mmap)
fn er_hpi(b:int) -> int =
  let b1 = out_ch(b, 104) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 112) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 95) in
  let b8 = out_ch(b7, 105) in
  let b9 = out_ch(b8, 110) in
  let b10 = out_ch(b9, 116) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 114) in
  out_ch(b12, 112);
effect(mmap)
fn er_hpd(b:int) -> int =
  let b1 = out_ch(b, 104) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 112) in
  let b6 = out_ch(b5, 116) in
  let b7 = out_ch(b6, 95) in
  let b8 = out_ch(b7, 100) in
  let b9 = out_ch(b8, 121) in
  let b10 = out_ch(b9, 110) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 109) in
  let b13 = out_ch(b12, 105) in
  out_ch(b13, 99);
effect(mmap)
fn er_hsd(b:int) -> int =
  let b1 = out_ch(b, 104) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 95) in
  let b5 = out_ch(b4, 115) in
  let b6 = out_ch(b5, 104) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 95) in
  let b9 = out_ch(b8, 100) in
  let b10 = out_ch(b9, 121) in
  let b11 = out_ch(b10, 110) in
  let b12 = out_ch(b11, 97) in
  let b13 = out_ch(b12, 109) in
  let b14 = out_ch(b13, 105) in
  out_ch(b14, 99);
effect(mmap)
fn er_stf(b:int) -> int =
  let b1 = out_ch(b, 115) in
  let b2 = out_ch(b1, 101) in
  let b3 = out_ch(b2, 108) in
  let b4 = out_ch(b3, 102) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 101) in
  let b7 = out_ch(b6, 115) in
  let b8 = out_ch(b7, 116) in
  let b9 = out_ch(b8, 95) in
  let b10 = out_ch(b9, 102) in
  let b11 = out_ch(b10, 97) in
  let b12 = out_ch(b11, 105) in
  let b13 = out_ch(b12, 108) in
  let b14 = out_ch(b13, 101) in
  out_ch(b14, 100);

effect(mmap)
fn out_err_reason(b:int, code:int) -> int =
  code == 1 ? er_po(b) : code == 2 ? er_ms(b) : code == 3 ? er_stl(b) : code == 4 ? er_srf(b) :
  code == 5 ? er_msl(b) : code == 6 ? er_bsh(b) : code == 7 ? er_bss(b) : code == 8 ? er_bsf(b) :
  code == 9 ? er_htm(b) : code == 10 ? er_smm(b) : code == 11 ? er_tni(b) : code == 12 ? er_oe(b) :
  code == 13 ? er_et(b) : code == 14 ? er_bem(b) : code == 15 ? er_nel(b) : code == 16 ? er_nx8(b) :
  code == 17 ? er_hpi(b) : code == 18 ? er_hpd(b) : code == 19 ? er_hsd(b) : er_stf(b);

// --- SHA-256 ---
effect(mmap)
fn sha256_init_k(b:int) -> int =
  let z = wr64(b, 69632, 1116352408) + wr64(b, 69640, 1899447441) + wr64(b, 69648, 3049323471) + wr64(b, 69656, 3921009573) + wr64(b, 69664, 961987163) + wr64(b, 69672, 1508970993) + wr64(b, 69680, 2453635748) + wr64(b, 69688, 2870763221) + wr64(b, 69696, 3624381080) + wr64(b, 69704, 310598401) + wr64(b, 69712, 607225278) + wr64(b, 69720, 1426881987) + wr64(b, 69728, 1925078388) + wr64(b, 69736, 2162078206) + wr64(b, 69744, 2614888103) + wr64(b, 69752, 3248222580) + wr64(b, 69760, 3835390401) + wr64(b, 69768, 4022224774) + wr64(b, 69776, 264347078) + wr64(b, 69784, 604807628) + wr64(b, 69792, 770255983) + wr64(b, 69800, 1249150122) + wr64(b, 69808, 1555081692) + wr64(b, 69816, 1996064986) + wr64(b, 69824, 2554220882) + wr64(b, 69832, 2821834349) + wr64(b, 69840, 2952996808) + wr64(b, 69848, 3210313671) + wr64(b, 69856, 3336571891) + wr64(b, 69864, 3584528711) + wr64(b, 69872, 113926993) + wr64(b, 69880, 338241895) + wr64(b, 69888, 666307205) + wr64(b, 69896, 773529912) + wr64(b, 69904, 1294757372) + wr64(b, 69912, 1396182291) + wr64(b, 69920, 1695183700) + wr64(b, 69928, 1986661051) + wr64(b, 69936, 2177026350) + wr64(b, 69944, 2456956037) + wr64(b, 69952, 2730485921) + wr64(b, 69960, 2820302411) + wr64(b, 69968, 3259730800) + wr64(b, 69976, 3345764771) + wr64(b, 69984, 3516065817) + wr64(b, 69992, 3600352804) + wr64(b, 70000, 4094571909) + wr64(b, 70008, 275423344) + wr64(b, 70016, 430227734) + wr64(b, 70024, 506948616) + wr64(b, 70032, 659060556) + wr64(b, 70040, 883997877) + wr64(b, 70048, 958139571) + wr64(b, 70056, 1322822218) + wr64(b, 70064, 1537002063) + wr64(b, 70072, 1747873779) + wr64(b, 70080, 1955562222) + wr64(b, 70088, 2024104815) + wr64(b, 70096, 2227730452) + wr64(b, 70104, 2361852424) + wr64(b, 70112, 2428436474) + wr64(b, 70120, 2756734187) + wr64(b, 70128, 3204031479) + wr64(b, 70136, 3329325298) in
  z != 999999999 ? b : b;
effect(mmap)
fn sha256_init(b:int) -> int =
  let b0 = sha256_init_k(b) in
  let z = wr64(b0,12400,1779033703)+wr64(b0,12408,3144134277)+wr64(b0,12416,1013904242)+wr64(b0,12424,2773480762)+
          wr64(b0,12432,1359893119)+wr64(b0,12440,2600822924)+wr64(b0,12448,528734635)+wr64(b0,12456,1541459225)+
          wr64(b0,12464,0)+wr64(b0,12472,0) in
  z != 999999999 ? b0 : b0;
effect(mmap)
fn sha256_load_w_step(b:int, i:int) -> int =
  let o = 12480 + i * 4 in
  wr64(b, 12544 + i * 8, u32m((buf_byte(b,o)<<24)|(buf_byte(b,o+1)<<16)|(buf_byte(b,o+2)<<8)|buf_byte(b,o+3))) != 999999999 ? b : b;
effect(mmap)
fn sha256_ext_w_step(b:int, k:int) -> int =
  let i = 16 + k in let w15 = rd64(b,12544+(i-15)*8) in let w2 = rd64(b,12544+(i-2)*8) in
  let s0 = rotr32(w15,7)^rotr32(w15,18)^(u32m(w15)>>3) in let s1 = rotr32(w2,17)^rotr32(w2,19)^(u32m(w2)>>10) in
  wr64(b, 12544 + i * 8, u32m(rd64(b,12544+(i-16)*8) + s0 + rd64(b,12544+(i-7)*8) + s1)) != 999999999 ? b : b;
effect(mmap)
fn sha256_round_step(b:int, i:int) -> int =
  let a=sg(b,40) in let bb=sg(b,48) in let c=sg(b,56) in let d=sg(b,64) in
  let e=sg(b,72) in let f=sg(b,80) in let g=sg(b,88) in let h=sg(b,96) in
  let S1 = rotr32(e,6)^rotr32(e,11)^rotr32(e,25) in
  let ch = u32m((e & f) ^ ((u32m(e)^4294967295) & g)) in
  let t1 = u32m(h + S1 + ch + rd64(b,69632+i*8) + rd64(b,12544+i*8)) in
  let S0 = rotr32(a,2)^rotr32(a,13)^rotr32(a,22) in
  let t2 = u32m(S0 + u32m((a&bb)^(a&c)^(bb&c))) in
  let z = ss(b,96,g)+ss(b,88,f)+ss(b,80,e)+ss(b,72,u32m(d+t1))+ss(b,64,c)+ss(b,56,bb)+ss(b,48,a)+ss(b,40,u32m(t1+t2)) in
  z != 999999999 ? b : b;
effect(mmap)
fn sha256_compress(b:int) -> int =
  let b2 = iterate(sha256_ext_w_step, 48, iterate(sha256_load_w_step, 16, b)) in
  let z0 = ss(b2,40,rd64(b2,12400))+ss(b2,48,rd64(b2,12408))+ss(b2,56,rd64(b2,12416))+ss(b2,64,rd64(b2,12424))+
           ss(b2,72,rd64(b2,12432))+ss(b2,80,rd64(b2,12440))+ss(b2,88,rd64(b2,12448))+ss(b2,96,rd64(b2,12456)) in
  let b3 = z0 != 999999999 ? iterate(sha256_round_step, 64, b2) : b2 in
  let z1 = wr64(b3,12400,u32m(rd64(b3,12400)+sg(b3,40)))+wr64(b3,12408,u32m(rd64(b3,12408)+sg(b3,48)))+
           wr64(b3,12416,u32m(rd64(b3,12416)+sg(b3,56)))+wr64(b3,12424,u32m(rd64(b3,12424)+sg(b3,64)))+
           wr64(b3,12432,u32m(rd64(b3,12432)+sg(b3,72)))+wr64(b3,12440,u32m(rd64(b3,12440)+sg(b3,80)))+
           wr64(b3,12448,u32m(rd64(b3,12448)+sg(b3,88)))+wr64(b3,12456,u32m(rd64(b3,12456)+sg(b3,96))) in
  z1 != 999999999 ? b3 : b3;
effect(mmap)
fn sha256_upd_byte(b:int, v:int) -> int =
  let bl = rd64(b,12472) in
  let z = buf_set_byte(b,12480+bl,v&255)+wr64(b,12472,bl+1)+wr64(b,12464,rd64(b,12464)+8) in
  (bl + 1) == 64 ? ((z + wr64(b,12472,0)) != 999999999 ? sha256_compress(b) : b) : (z != 999999999 ? b : b);
effect(mmap)
fn sha256_copy_blk_step(b:int, i:int) -> int =
  buf_set_byte(b,12480+i,buf_byte(b,sg(b,192)+i)) != 999999999 ? b : b;
effect(mmap)
fn sha256_blk_step(b:int, _i:int) -> int =
  let b2 = sha256_compress(iterate(sha256_copy_blk_step, 64, b)) in
  ss(b2, 192, sg(b2, 192) + 64) != 999999999 ? b2 : b2;
effect(mmap)
fn sha256_rem_step(b:int, i:int) -> int = sha256_upd_byte(b, buf_byte(b, sg(b, 192) + i));
effect(mmap)
fn sha256_upd_buf_fast(b:int, off:int, n:int) -> int =
  let full = n / 64 in let rem = n - full * 64 in
  let z0 = ss(b,192,off)+wr64(b,12464,full*512)+wr64(b,12472,0) in
  let b1 = z0 != 999999999 ? iterate(sha256_blk_step, full, b) : b in
  let z1 = ss(b1,192,off+full*64) in
  z1 != 999999999 ? iterate(sha256_rem_step, rem, b1) : b1;
effect(mmap)
fn sha256_pad_zero_step(b:int, _i:int) -> int = rd64(b,12472) == 56 ? b : sha256_upd_byte(b, 0);
effect(mmap)
fn sha256_emit_word(b:int, hidx:int, dst:int) -> int =
  let w = rd64(b,12400+hidx*8) in
  let z = buf_set_byte(b,dst,(w>>24)&255)+buf_set_byte(b,dst+1,(w>>16)&255)+buf_set_byte(b,dst+2,(w>>8)&255)+buf_set_byte(b,dst+3,w&255) in
  z != 999999999 ? b : b;
effect(mmap)
fn sha256_buf_raw(b:int, src:int, len:int) -> int =
  let b1 = sha256_upd_buf_fast(sha256_init(b), src, len) in
  let tb = rd64(b1,12464) in
  let b3 = iterate(sha256_pad_zero_step, 64, sha256_upd_byte(b1, 128)) in
  let b4 = sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(
           sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(sha256_upd_byte(b3,
             (tb>>56)&255),(tb>>48)&255),(tb>>40)&255),(tb>>32)&255),
             (tb>>24)&255),(tb>>16)&255),(tb>>8)&255),tb&255) in
  sha256_emit_word(sha256_emit_word(sha256_emit_word(sha256_emit_word(
  sha256_emit_word(sha256_emit_word(sha256_emit_word(sha256_emit_word(b4,
    0,13056),1,13060),2,13064),3,13068),4,13072),5,13076),6,13080),7,13084);

fn hex_val_lo(c:int) -> int = (c>=48 && c<=57) ? (c-48) : (c>=97 && c<=102) ? (c-87) : (0-1);
effect(mmap)
fn parse_hex32_lo_step(b:int, i:int) -> int =
  sg(b,232)==0 ? b :
  (let o = sg(b,192)+i*2 in let hi = hex_val_lo(buf_byte(b,o)) in let lo = hex_val_lo(buf_byte(b,o+1)) in
   (hi<0 || lo<0) ? (ss(b,232,0)!=999999999?b:b) : (buf_set_byte(b,13088+i,(hi<<4)|lo)!=999999999?b:b));
effect(mmap)
fn parse_hex32_lo(b:int, src:int) -> int =
  let z = ss(b,192,src)+ss(b,232,1) in sg(z!=999999999?iterate(parse_hex32_lo_step,32,b):b,232);
fn ct_eq32(b:int) -> int =
  ((buf_byte(b,13056)^buf_byte(b,13088))|(buf_byte(b,13057)^buf_byte(b,13089))|
   (buf_byte(b,13058)^buf_byte(b,13090))|(buf_byte(b,13059)^buf_byte(b,13091))|
   (buf_byte(b,13060)^buf_byte(b,13092))|(buf_byte(b,13061)^buf_byte(b,13093))|
   (buf_byte(b,13062)^buf_byte(b,13094))|(buf_byte(b,13063)^buf_byte(b,13095))|
   (buf_byte(b,13064)^buf_byte(b,13096))|(buf_byte(b,13065)^buf_byte(b,13097))|
   (buf_byte(b,13066)^buf_byte(b,13098))|(buf_byte(b,13067)^buf_byte(b,13099))|
   (buf_byte(b,13068)^buf_byte(b,13100))|(buf_byte(b,13069)^buf_byte(b,13101))|
   (buf_byte(b,13070)^buf_byte(b,13102))|(buf_byte(b,13071)^buf_byte(b,13103))|
   (buf_byte(b,13072)^buf_byte(b,13104))|(buf_byte(b,13073)^buf_byte(b,13105))|
   (buf_byte(b,13074)^buf_byte(b,13106))|(buf_byte(b,13075)^buf_byte(b,13107))|
   (buf_byte(b,13076)^buf_byte(b,13108))|(buf_byte(b,13077)^buf_byte(b,13109))|
   (buf_byte(b,13078)^buf_byte(b,13110))|(buf_byte(b,13079)^buf_byte(b,13111))|
   (buf_byte(b,13080)^buf_byte(b,13112))|(buf_byte(b,13081)^buf_byte(b,13113))|
   (buf_byte(b,13082)^buf_byte(b,13114))|(buf_byte(b,13083)^buf_byte(b,13115))|
   (buf_byte(b,13084)^buf_byte(b,13116))|(buf_byte(b,13085)^buf_byte(b,13117))|
   (buf_byte(b,13086)^buf_byte(b,13118))|(buf_byte(b,13087)^buf_byte(b,13119))) == 0 ? 1 : 0;

// --- Batch metadata init ---
effect(mmap)
fn init_b_0(b:int) -> int =
  let z = buf_set_byte(b,20000,98) + buf_set_byte(b,20001,97) + buf_set_byte(b,20002,116) + buf_set_byte(b,20003,99) + buf_set_byte(b,20004,104) + buf_set_byte(b,20005,49) + buf_set_byte(b,20006,0) + buf_set_byte(b,20016,0) + buf_set_byte(b,20032,103) + buf_set_byte(b,20033,115) + buf_set_byte(b,20034,95) + buf_set_byte(b,20035,103) + buf_set_byte(b,20036,114) + buf_set_byte(b,20037,101) + buf_set_byte(b,20038,101) + buf_set_byte(b,20039,110) + buf_set_byte(b,20040,99) + buf_set_byte(b,20041,104) + buf_set_byte(b,20042,97) + buf_set_byte(b,20043,116) + buf_set_byte(b,20044,95) + buf_set_byte(b,20045,117) + buf_set_byte(b,20046,110) + buf_set_byte(b,20047,114) + buf_set_byte(b,20048,101) + buf_set_byte(b,20049,97) + buf_set_byte(b,20050,100) + buf_set_byte(b,20051,95) + buf_set_byte(b,20052,111) + buf_set_byte(b,20053,114) + buf_set_byte(b,20054,97) + buf_set_byte(b,20055,99) + buf_set_byte(b,20056,108) + buf_set_byte(b,20057,101) + buf_set_byte(b,20058,46) + buf_set_byte(b,20059,101) + buf_set_byte(b,20060,108) + buf_set_byte(b,20061,102) + buf_set_byte(b,20062,0) + wr64(b,20128,6) + wr64(b,20136,0) + wr64(b,20144,30) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_1(b:int) -> int =
  let z = buf_set_byte(b,20160,98) + buf_set_byte(b,20161,97) + buf_set_byte(b,20162,116) + buf_set_byte(b,20163,99) + buf_set_byte(b,20164,104) + buf_set_byte(b,20165,50) + buf_set_byte(b,20166,0) + buf_set_byte(b,20176,98) + buf_set_byte(b,20177,97) + buf_set_byte(b,20178,116) + buf_set_byte(b,20179,99) + buf_set_byte(b,20180,104) + buf_set_byte(b,20181,50) + buf_set_byte(b,20182,0) + buf_set_byte(b,20192,103) + buf_set_byte(b,20193,115) + buf_set_byte(b,20194,95) + buf_set_byte(b,20195,103) + buf_set_byte(b,20196,114) + buf_set_byte(b,20197,101) + buf_set_byte(b,20198,101) + buf_set_byte(b,20199,110) + buf_set_byte(b,20200,99) + buf_set_byte(b,20201,104) + buf_set_byte(b,20202,97) + buf_set_byte(b,20203,116) + buf_set_byte(b,20204,95) + buf_set_byte(b,20205,112) + buf_set_byte(b,20206,117) + buf_set_byte(b,20207,114) + buf_set_byte(b,20208,99) + buf_set_byte(b,20209,104) + buf_set_byte(b,20210,97) + buf_set_byte(b,20211,115) + buf_set_byte(b,20212,101) + buf_set_byte(b,20213,95) + buf_set_byte(b,20214,114) + buf_set_byte(b,20215,111) + buf_set_byte(b,20216,117) + buf_set_byte(b,20217,116) + buf_set_byte(b,20218,101) + buf_set_byte(b,20219,114) + buf_set_byte(b,20220,46) + buf_set_byte(b,20221,101) + buf_set_byte(b,20222,108) + buf_set_byte(b,20223,102) + buf_set_byte(b,20224,0) + wr64(b,20288,6) + wr64(b,20296,6) + wr64(b,20304,32) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_2(b:int) -> int =
  let z = buf_set_byte(b,20320,98) + buf_set_byte(b,20321,97) + buf_set_byte(b,20322,116) + buf_set_byte(b,20323,99) + buf_set_byte(b,20324,104) + buf_set_byte(b,20325,51) + buf_set_byte(b,20326,0) + buf_set_byte(b,20336,98) + buf_set_byte(b,20337,97) + buf_set_byte(b,20338,116) + buf_set_byte(b,20339,99) + buf_set_byte(b,20340,104) + buf_set_byte(b,20341,51) + buf_set_byte(b,20342,0) + buf_set_byte(b,20352,103) + buf_set_byte(b,20353,115) + buf_set_byte(b,20354,95) + buf_set_byte(b,20355,103) + buf_set_byte(b,20356,114) + buf_set_byte(b,20357,101) + buf_set_byte(b,20358,101) + buf_set_byte(b,20359,110) + buf_set_byte(b,20360,99) + buf_set_byte(b,20361,104) + buf_set_byte(b,20362,97) + buf_set_byte(b,20363,116) + buf_set_byte(b,20364,95) + buf_set_byte(b,20365,103) + buf_set_byte(b,20366,117) + buf_set_byte(b,20367,115) + buf_set_byte(b,20368,100) + buf_set_byte(b,20369,95) + buf_set_byte(b,20370,114) + buf_set_byte(b,20371,105) + buf_set_byte(b,20372,115) + buf_set_byte(b,20373,107) + buf_set_byte(b,20374,46) + buf_set_byte(b,20375,101) + buf_set_byte(b,20376,108) + buf_set_byte(b,20377,102) + buf_set_byte(b,20378,0) + wr64(b,20448,6) + wr64(b,20456,6) + wr64(b,20464,26) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_3(b:int) -> int =
  let z = buf_set_byte(b,20480,98) + buf_set_byte(b,20481,97) + buf_set_byte(b,20482,116) + buf_set_byte(b,20483,99) + buf_set_byte(b,20484,104) + buf_set_byte(b,20485,52) + buf_set_byte(b,20486,0) + buf_set_byte(b,20496,98) + buf_set_byte(b,20497,97) + buf_set_byte(b,20498,116) + buf_set_byte(b,20499,99) + buf_set_byte(b,20500,104) + buf_set_byte(b,20501,52) + buf_set_byte(b,20502,0) + buf_set_byte(b,20512,103) + buf_set_byte(b,20513,115) + buf_set_byte(b,20514,95) + buf_set_byte(b,20515,103) + buf_set_byte(b,20516,114) + buf_set_byte(b,20517,101) + buf_set_byte(b,20518,101) + buf_set_byte(b,20519,110) + buf_set_byte(b,20520,99) + buf_set_byte(b,20521,104) + buf_set_byte(b,20522,97) + buf_set_byte(b,20523,116) + buf_set_byte(b,20524,95) + buf_set_byte(b,20525,99) + buf_set_byte(b,20526,97) + buf_set_byte(b,20527,112) + buf_set_byte(b,20528,105) + buf_set_byte(b,20529,116) + buf_set_byte(b,20530,97) + buf_set_byte(b,20531,108) + buf_set_byte(b,20532,95) + buf_set_byte(b,20533,114) + buf_set_byte(b,20534,105) + buf_set_byte(b,20535,115) + buf_set_byte(b,20536,107) + buf_set_byte(b,20537,95) + buf_set_byte(b,20538,103) + buf_set_byte(b,20539,97) + buf_set_byte(b,20540,116) + buf_set_byte(b,20541,101) + buf_set_byte(b,20542,115) + buf_set_byte(b,20543,46) + buf_set_byte(b,20544,101) + buf_set_byte(b,20545,108) + buf_set_byte(b,20546,102) + buf_set_byte(b,20547,0) + wr64(b,20608,6) + wr64(b,20616,6) + wr64(b,20624,35) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_4(b:int) -> int =
  let z = buf_set_byte(b,20640,98) + buf_set_byte(b,20641,97) + buf_set_byte(b,20642,116) + buf_set_byte(b,20643,99) + buf_set_byte(b,20644,104) + buf_set_byte(b,20645,53) + buf_set_byte(b,20646,0) + buf_set_byte(b,20656,98) + buf_set_byte(b,20657,97) + buf_set_byte(b,20658,116) + buf_set_byte(b,20659,99) + buf_set_byte(b,20660,104) + buf_set_byte(b,20661,53) + buf_set_byte(b,20662,0) + buf_set_byte(b,20672,103) + buf_set_byte(b,20673,115) + buf_set_byte(b,20674,95) + buf_set_byte(b,20675,103) + buf_set_byte(b,20676,114) + buf_set_byte(b,20677,101) + buf_set_byte(b,20678,101) + buf_set_byte(b,20679,110) + buf_set_byte(b,20680,99) + buf_set_byte(b,20681,104) + buf_set_byte(b,20682,97) + buf_set_byte(b,20683,116) + buf_set_byte(b,20684,95) + buf_set_byte(b,20685,99) + buf_set_byte(b,20686,97) + buf_set_byte(b,20687,112) + buf_set_byte(b,20688,105) + buf_set_byte(b,20689,116) + buf_set_byte(b,20690,97) + buf_set_byte(b,20691,108) + buf_set_byte(b,20692,95) + buf_set_byte(b,20693,108) + buf_set_byte(b,20694,105) + buf_set_byte(b,20695,113) + buf_set_byte(b,20696,117) + buf_set_byte(b,20697,105) + buf_set_byte(b,20698,100) + buf_set_byte(b,20699,105) + buf_set_byte(b,20700,116) + buf_set_byte(b,20701,121) + buf_set_byte(b,20702,95) + buf_set_byte(b,20703,115) + buf_set_byte(b,20704,116) + buf_set_byte(b,20705,114) + buf_set_byte(b,20706,101) + buf_set_byte(b,20707,115) + buf_set_byte(b,20708,115) + buf_set_byte(b,20709,46) + buf_set_byte(b,20710,101) + buf_set_byte(b,20711,108) + buf_set_byte(b,20712,102) + buf_set_byte(b,20713,0) + wr64(b,20768,6) + wr64(b,20776,6) + wr64(b,20784,41) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_5(b:int) -> int =
  let z = buf_set_byte(b,20800,98) + buf_set_byte(b,20801,97) + buf_set_byte(b,20802,116) + buf_set_byte(b,20803,99) + buf_set_byte(b,20804,104) + buf_set_byte(b,20805,54) + buf_set_byte(b,20806,0) + buf_set_byte(b,20816,98) + buf_set_byte(b,20817,97) + buf_set_byte(b,20818,116) + buf_set_byte(b,20819,99) + buf_set_byte(b,20820,104) + buf_set_byte(b,20821,54) + buf_set_byte(b,20822,0) + buf_set_byte(b,20832,103) + buf_set_byte(b,20833,115) + buf_set_byte(b,20834,95) + buf_set_byte(b,20835,103) + buf_set_byte(b,20836,114) + buf_set_byte(b,20837,101) + buf_set_byte(b,20838,101) + buf_set_byte(b,20839,110) + buf_set_byte(b,20840,99) + buf_set_byte(b,20841,104) + buf_set_byte(b,20842,97) + buf_set_byte(b,20843,116) + buf_set_byte(b,20844,95) + buf_set_byte(b,20845,100) + buf_set_byte(b,20846,105) + buf_set_byte(b,20847,115) + buf_set_byte(b,20848,112) + buf_set_byte(b,20849,117) + buf_set_byte(b,20850,116) + buf_set_byte(b,20851,101) + buf_set_byte(b,20852,95) + buf_set_byte(b,20853,114) + buf_set_byte(b,20854,117) + buf_set_byte(b,20855,108) + buf_set_byte(b,20856,101) + buf_set_byte(b,20857,115) + buf_set_byte(b,20858,46) + buf_set_byte(b,20859,101) + buf_set_byte(b,20860,108) + buf_set_byte(b,20861,102) + buf_set_byte(b,20862,0) + wr64(b,20928,6) + wr64(b,20936,6) + wr64(b,20944,30) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_6(b:int) -> int =
  let z = buf_set_byte(b,20960,98) + buf_set_byte(b,20961,97) + buf_set_byte(b,20962,116) + buf_set_byte(b,20963,99) + buf_set_byte(b,20964,104) + buf_set_byte(b,20965,55) + buf_set_byte(b,20966,0) + buf_set_byte(b,20976,98) + buf_set_byte(b,20977,97) + buf_set_byte(b,20978,116) + buf_set_byte(b,20979,99) + buf_set_byte(b,20980,104) + buf_set_byte(b,20981,55) + buf_set_byte(b,20982,0) + buf_set_byte(b,20992,103) + buf_set_byte(b,20993,115) + buf_set_byte(b,20994,95) + buf_set_byte(b,20995,103) + buf_set_byte(b,20996,114) + buf_set_byte(b,20997,101) + buf_set_byte(b,20998,101) + buf_set_byte(b,20999,110) + buf_set_byte(b,21000,99) + buf_set_byte(b,21001,104) + buf_set_byte(b,21002,97) + buf_set_byte(b,21003,116) + buf_set_byte(b,21004,95) + buf_set_byte(b,21005,101) + buf_set_byte(b,21006,120) + buf_set_byte(b,21007,116) + buf_set_byte(b,21008,101) + buf_set_byte(b,21009,114) + buf_set_byte(b,21010,110) + buf_set_byte(b,21011,97) + buf_set_byte(b,21012,108) + buf_set_byte(b,21013,95) + buf_set_byte(b,21014,109) + buf_set_byte(b,21015,97) + buf_set_byte(b,21016,114) + buf_set_byte(b,21017,107) + buf_set_byte(b,21018,101) + buf_set_byte(b,21019,116) + buf_set_byte(b,21020,95) + buf_set_byte(b,21021,101) + buf_set_byte(b,21022,120) + buf_set_byte(b,21023,112) + buf_set_byte(b,21024,111) + buf_set_byte(b,21025,115) + buf_set_byte(b,21026,117) + buf_set_byte(b,21027,114) + buf_set_byte(b,21028,101) + buf_set_byte(b,21029,95) + buf_set_byte(b,21030,112) + buf_set_byte(b,21031,111) + buf_set_byte(b,21032,108) + buf_set_byte(b,21033,105) + buf_set_byte(b,21034,99) + buf_set_byte(b,21035,121) + buf_set_byte(b,21036,46) + buf_set_byte(b,21037,101) + buf_set_byte(b,21038,108) + buf_set_byte(b,21039,102) + buf_set_byte(b,21040,0) + wr64(b,21088,6) + wr64(b,21096,6) + wr64(b,21104,48) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_7(b:int) -> int =
  let z = buf_set_byte(b,21120,98) + buf_set_byte(b,21121,97) + buf_set_byte(b,21122,116) + buf_set_byte(b,21123,99) + buf_set_byte(b,21124,104) + buf_set_byte(b,21125,56) + buf_set_byte(b,21126,0) + buf_set_byte(b,21136,98) + buf_set_byte(b,21137,97) + buf_set_byte(b,21138,116) + buf_set_byte(b,21139,99) + buf_set_byte(b,21140,104) + buf_set_byte(b,21141,56) + buf_set_byte(b,21142,0) + buf_set_byte(b,21152,103) + buf_set_byte(b,21153,115) + buf_set_byte(b,21154,95) + buf_set_byte(b,21155,103) + buf_set_byte(b,21156,114) + buf_set_byte(b,21157,101) + buf_set_byte(b,21158,101) + buf_set_byte(b,21159,110) + buf_set_byte(b,21160,99) + buf_set_byte(b,21161,104) + buf_set_byte(b,21162,97) + buf_set_byte(b,21163,116) + buf_set_byte(b,21164,95) + buf_set_byte(b,21165,100) + buf_set_byte(b,21166,101) + buf_set_byte(b,21167,120) + buf_set_byte(b,21168,95) + buf_set_byte(b,21169,115) + buf_set_byte(b,21170,112) + buf_set_byte(b,21171,111) + buf_set_byte(b,21172,116) + buf_set_byte(b,21173,95) + buf_set_byte(b,21174,101) + buf_set_byte(b,21175,99) + buf_set_byte(b,21176,111) + buf_set_byte(b,21177,110) + buf_set_byte(b,21178,111) + buf_set_byte(b,21179,109) + buf_set_byte(b,21180,105) + buf_set_byte(b,21181,99) + buf_set_byte(b,21182,115) + buf_set_byte(b,21183,46) + buf_set_byte(b,21184,101) + buf_set_byte(b,21185,108) + buf_set_byte(b,21186,102) + buf_set_byte(b,21187,0) + wr64(b,21248,6) + wr64(b,21256,6) + wr64(b,21264,35) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_8(b:int) -> int =
  let z = buf_set_byte(b,21280,98) + buf_set_byte(b,21281,97) + buf_set_byte(b,21282,116) + buf_set_byte(b,21283,99) + buf_set_byte(b,21284,104) + buf_set_byte(b,21285,57) + buf_set_byte(b,21286,0) + buf_set_byte(b,21296,98) + buf_set_byte(b,21297,97) + buf_set_byte(b,21298,116) + buf_set_byte(b,21299,99) + buf_set_byte(b,21300,104) + buf_set_byte(b,21301,57) + buf_set_byte(b,21302,0) + buf_set_byte(b,21312,103) + buf_set_byte(b,21313,115) + buf_set_byte(b,21314,95) + buf_set_byte(b,21315,103) + buf_set_byte(b,21316,114) + buf_set_byte(b,21317,101) + buf_set_byte(b,21318,101) + buf_set_byte(b,21319,110) + buf_set_byte(b,21320,99) + buf_set_byte(b,21321,104) + buf_set_byte(b,21322,97) + buf_set_byte(b,21323,116) + buf_set_byte(b,21324,95) + buf_set_byte(b,21325,100) + buf_set_byte(b,21326,101) + buf_set_byte(b,21327,120) + buf_set_byte(b,21328,95) + buf_set_byte(b,21329,115) + buf_set_byte(b,21330,112) + buf_set_byte(b,21331,111) + buf_set_byte(b,21332,116) + buf_set_byte(b,21333,95) + buf_set_byte(b,21334,99) + buf_set_byte(b,21335,111) + buf_set_byte(b,21336,115) + buf_set_byte(b,21337,116) + buf_set_byte(b,21338,115) + buf_set_byte(b,21339,46) + buf_set_byte(b,21340,101) + buf_set_byte(b,21341,108) + buf_set_byte(b,21342,102) + buf_set_byte(b,21343,0) + wr64(b,21408,6) + wr64(b,21416,6) + wr64(b,21424,31) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_9(b:int) -> int =
  let z = buf_set_byte(b,21440,98) + buf_set_byte(b,21441,97) + buf_set_byte(b,21442,116) + buf_set_byte(b,21443,99) + buf_set_byte(b,21444,104) + buf_set_byte(b,21445,49) + buf_set_byte(b,21446,48) + buf_set_byte(b,21447,0) + buf_set_byte(b,21456,98) + buf_set_byte(b,21457,97) + buf_set_byte(b,21458,116) + buf_set_byte(b,21459,99) + buf_set_byte(b,21460,104) + buf_set_byte(b,21461,49) + buf_set_byte(b,21462,48) + buf_set_byte(b,21463,0) + buf_set_byte(b,21472,103) + buf_set_byte(b,21473,115) + buf_set_byte(b,21474,95) + buf_set_byte(b,21475,103) + buf_set_byte(b,21476,114) + buf_set_byte(b,21477,101) + buf_set_byte(b,21478,101) + buf_set_byte(b,21479,110) + buf_set_byte(b,21480,99) + buf_set_byte(b,21481,104) + buf_set_byte(b,21482,97) + buf_set_byte(b,21483,116) + buf_set_byte(b,21484,95) + buf_set_byte(b,21485,115) + buf_set_byte(b,21486,111) + buf_set_byte(b,21487,108) + buf_set_byte(b,21488,118) + buf_set_byte(b,21489,101) + buf_set_byte(b,21490,110) + buf_set_byte(b,21491,99) + buf_set_byte(b,21492,121) + buf_set_byte(b,21493,95) + buf_set_byte(b,21494,109) + buf_set_byte(b,21495,101) + buf_set_byte(b,21496,114) + buf_set_byte(b,21497,107) + buf_set_byte(b,21498,108) + buf_set_byte(b,21499,101) + buf_set_byte(b,21500,95) + buf_set_byte(b,21501,115) + buf_set_byte(b,21502,117) + buf_set_byte(b,21503,109) + buf_set_byte(b,21504,46) + buf_set_byte(b,21505,101) + buf_set_byte(b,21506,108) + buf_set_byte(b,21507,102) + buf_set_byte(b,21508,0) + wr64(b,21568,7) + wr64(b,21576,7) + wr64(b,21584,36) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_10(b:int) -> int =
  let z = buf_set_byte(b,21600,98) + buf_set_byte(b,21601,97) + buf_set_byte(b,21602,116) + buf_set_byte(b,21603,99) + buf_set_byte(b,21604,104) + buf_set_byte(b,21605,49) + buf_set_byte(b,21606,49) + buf_set_byte(b,21607,0) + buf_set_byte(b,21616,98) + buf_set_byte(b,21617,97) + buf_set_byte(b,21618,116) + buf_set_byte(b,21619,99) + buf_set_byte(b,21620,104) + buf_set_byte(b,21621,49) + buf_set_byte(b,21622,49) + buf_set_byte(b,21623,0) + buf_set_byte(b,21632,103) + buf_set_byte(b,21633,115) + buf_set_byte(b,21634,95) + buf_set_byte(b,21635,103) + buf_set_byte(b,21636,114) + buf_set_byte(b,21637,101) + buf_set_byte(b,21638,101) + buf_set_byte(b,21639,110) + buf_set_byte(b,21640,99) + buf_set_byte(b,21641,104) + buf_set_byte(b,21642,97) + buf_set_byte(b,21643,116) + buf_set_byte(b,21644,95) + buf_set_byte(b,21645,116) + buf_set_byte(b,21646,111) + buf_set_byte(b,21647,116) + buf_set_byte(b,21648,112) + buf_set_byte(b,21649,46) + buf_set_byte(b,21650,101) + buf_set_byte(b,21651,108) + buf_set_byte(b,21652,102) + buf_set_byte(b,21653,0) + wr64(b,21728,7) + wr64(b,21736,7) + wr64(b,21744,21) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_11(b:int) -> int =
  let z = buf_set_byte(b,21760,98) + buf_set_byte(b,21761,97) + buf_set_byte(b,21762,116) + buf_set_byte(b,21763,99) + buf_set_byte(b,21764,104) + buf_set_byte(b,21765,49) + buf_set_byte(b,21766,50) + buf_set_byte(b,21767,0) + buf_set_byte(b,21776,98) + buf_set_byte(b,21777,97) + buf_set_byte(b,21778,116) + buf_set_byte(b,21779,99) + buf_set_byte(b,21780,104) + buf_set_byte(b,21781,49) + buf_set_byte(b,21782,50) + buf_set_byte(b,21783,0) + buf_set_byte(b,21792,103) + buf_set_byte(b,21793,115) + buf_set_byte(b,21794,95) + buf_set_byte(b,21795,103) + buf_set_byte(b,21796,114) + buf_set_byte(b,21797,101) + buf_set_byte(b,21798,101) + buf_set_byte(b,21799,110) + buf_set_byte(b,21800,99) + buf_set_byte(b,21801,104) + buf_set_byte(b,21802,97) + buf_set_byte(b,21803,116) + buf_set_byte(b,21804,95) + buf_set_byte(b,21805,99) + buf_set_byte(b,21806,114) + buf_set_byte(b,21807,121) + buf_set_byte(b,21808,112) + buf_set_byte(b,21809,116) + buf_set_byte(b,21810,111) + buf_set_byte(b,21811,95) + buf_set_byte(b,21812,115) + buf_set_byte(b,21813,116) + buf_set_byte(b,21814,114) + buf_set_byte(b,21815,101) + buf_set_byte(b,21816,97) + buf_set_byte(b,21817,109) + buf_set_byte(b,21818,46) + buf_set_byte(b,21819,101) + buf_set_byte(b,21820,108) + buf_set_byte(b,21821,102) + buf_set_byte(b,21822,0) + wr64(b,21888,7) + wr64(b,21896,7) + wr64(b,21904,30) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_12(b:int) -> int =
  let z = buf_set_byte(b,21920,98) + buf_set_byte(b,21921,97) + buf_set_byte(b,21922,116) + buf_set_byte(b,21923,99) + buf_set_byte(b,21924,104) + buf_set_byte(b,21925,49) + buf_set_byte(b,21926,51) + buf_set_byte(b,21927,0) + buf_set_byte(b,21936,98) + buf_set_byte(b,21937,97) + buf_set_byte(b,21938,116) + buf_set_byte(b,21939,99) + buf_set_byte(b,21940,104) + buf_set_byte(b,21941,49) + buf_set_byte(b,21942,51) + buf_set_byte(b,21943,0) + buf_set_byte(b,21952,103) + buf_set_byte(b,21953,115) + buf_set_byte(b,21954,95) + buf_set_byte(b,21955,103) + buf_set_byte(b,21956,114) + buf_set_byte(b,21957,101) + buf_set_byte(b,21958,101) + buf_set_byte(b,21959,110) + buf_set_byte(b,21960,99) + buf_set_byte(b,21961,104) + buf_set_byte(b,21962,97) + buf_set_byte(b,21963,116) + buf_set_byte(b,21964,95) + buf_set_byte(b,21965,103) + buf_set_byte(b,21966,117) + buf_set_byte(b,21967,97) + buf_set_byte(b,21968,114) + buf_set_byte(b,21969,100) + buf_set_byte(b,21970,95) + buf_set_byte(b,21971,104) + buf_set_byte(b,21972,117) + buf_set_byte(b,21973,98) + buf_set_byte(b,21974,95) + buf_set_byte(b,21975,108) + buf_set_byte(b,21976,97) + buf_set_byte(b,21977,119) + buf_set_byte(b,21978,115) + buf_set_byte(b,21979,46) + buf_set_byte(b,21980,101) + buf_set_byte(b,21981,108) + buf_set_byte(b,21982,102) + buf_set_byte(b,21983,0) + wr64(b,22048,7) + wr64(b,22056,7) + wr64(b,22064,31) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_13(b:int) -> int =
  let z = buf_set_byte(b,22080,98) + buf_set_byte(b,22081,97) + buf_set_byte(b,22082,116) + buf_set_byte(b,22083,99) + buf_set_byte(b,22084,104) + buf_set_byte(b,22085,49) + buf_set_byte(b,22086,52) + buf_set_byte(b,22087,0) + buf_set_byte(b,22096,98) + buf_set_byte(b,22097,97) + buf_set_byte(b,22098,116) + buf_set_byte(b,22099,99) + buf_set_byte(b,22100,104) + buf_set_byte(b,22101,49) + buf_set_byte(b,22102,52) + buf_set_byte(b,22103,0) + buf_set_byte(b,22112,103) + buf_set_byte(b,22113,115) + buf_set_byte(b,22114,95) + buf_set_byte(b,22115,103) + buf_set_byte(b,22116,114) + buf_set_byte(b,22117,101) + buf_set_byte(b,22118,101) + buf_set_byte(b,22119,110) + buf_set_byte(b,22120,99) + buf_set_byte(b,22121,104) + buf_set_byte(b,22122,97) + buf_set_byte(b,22123,116) + buf_set_byte(b,22124,95) + buf_set_byte(b,22125,104) + buf_set_byte(b,22126,116) + buf_set_byte(b,22127,116) + buf_set_byte(b,22128,112) + buf_set_byte(b,22129,95) + buf_set_byte(b,22130,115) + buf_set_byte(b,22131,101) + buf_set_byte(b,22132,114) + buf_set_byte(b,22133,118) + buf_set_byte(b,22134,105) + buf_set_byte(b,22135,99) + buf_set_byte(b,22136,101) + buf_set_byte(b,22137,46) + buf_set_byte(b,22138,101) + buf_set_byte(b,22139,108) + buf_set_byte(b,22140,102) + buf_set_byte(b,22141,0) + wr64(b,22208,7) + wr64(b,22216,7) + wr64(b,22224,29) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_14(b:int) -> int =
  let z = buf_set_byte(b,22240,98) + buf_set_byte(b,22241,97) + buf_set_byte(b,22242,116) + buf_set_byte(b,22243,99) + buf_set_byte(b,22244,104) + buf_set_byte(b,22245,49) + buf_set_byte(b,22246,53) + buf_set_byte(b,22247,0) + buf_set_byte(b,22256,98) + buf_set_byte(b,22257,97) + buf_set_byte(b,22258,116) + buf_set_byte(b,22259,99) + buf_set_byte(b,22260,104) + buf_set_byte(b,22261,49) + buf_set_byte(b,22262,53) + buf_set_byte(b,22263,0) + buf_set_byte(b,22272,103) + buf_set_byte(b,22273,115) + buf_set_byte(b,22274,95) + buf_set_byte(b,22275,103) + buf_set_byte(b,22276,114) + buf_set_byte(b,22277,101) + buf_set_byte(b,22278,101) + buf_set_byte(b,22279,110) + buf_set_byte(b,22280,99) + buf_set_byte(b,22281,104) + buf_set_byte(b,22282,97) + buf_set_byte(b,22283,116) + buf_set_byte(b,22284,95) + buf_set_byte(b,22285,114) + buf_set_byte(b,22286,101) + buf_set_byte(b,22287,115) + buf_set_byte(b,22288,105) + buf_set_byte(b,22289,100) + buf_set_byte(b,22290,101) + buf_set_byte(b,22291,110) + buf_set_byte(b,22292,116) + buf_set_byte(b,22293,95) + buf_set_byte(b,22294,114) + buf_set_byte(b,22295,112) + buf_set_byte(b,22296,99) + buf_set_byte(b,22297,46) + buf_set_byte(b,22298,101) + buf_set_byte(b,22299,108) + buf_set_byte(b,22300,102) + buf_set_byte(b,22301,0) + wr64(b,22368,7) + wr64(b,22376,7) + wr64(b,22384,29) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_15(b:int) -> int =
  let z = buf_set_byte(b,22400,98) + buf_set_byte(b,22401,97) + buf_set_byte(b,22402,116) + buf_set_byte(b,22403,99) + buf_set_byte(b,22404,104) + buf_set_byte(b,22405,49) + buf_set_byte(b,22406,54) + buf_set_byte(b,22407,0) + buf_set_byte(b,22416,98) + buf_set_byte(b,22417,97) + buf_set_byte(b,22418,116) + buf_set_byte(b,22419,99) + buf_set_byte(b,22420,104) + buf_set_byte(b,22421,49) + buf_set_byte(b,22422,54) + buf_set_byte(b,22423,0) + buf_set_byte(b,22432,103) + buf_set_byte(b,22433,115) + buf_set_byte(b,22434,95) + buf_set_byte(b,22435,103) + buf_set_byte(b,22436,114) + buf_set_byte(b,22437,101) + buf_set_byte(b,22438,101) + buf_set_byte(b,22439,110) + buf_set_byte(b,22440,99) + buf_set_byte(b,22441,104) + buf_set_byte(b,22442,97) + buf_set_byte(b,22443,116) + buf_set_byte(b,22444,95) + buf_set_byte(b,22445,103) + buf_set_byte(b,22446,101) + buf_set_byte(b,22447,111) + buf_set_byte(b,22448,95) + buf_set_byte(b,22449,114) + buf_set_byte(b,22450,101) + buf_set_byte(b,22451,103) + buf_set_byte(b,22452,105) + buf_set_byte(b,22453,111) + buf_set_byte(b,22454,110) + buf_set_byte(b,22455,46) + buf_set_byte(b,22456,101) + buf_set_byte(b,22457,108) + buf_set_byte(b,22458,102) + buf_set_byte(b,22459,0) + wr64(b,22528,7) + wr64(b,22536,7) + wr64(b,22544,27) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_16(b:int) -> int =
  let z = buf_set_byte(b,22560,98) + buf_set_byte(b,22561,97) + buf_set_byte(b,22562,116) + buf_set_byte(b,22563,99) + buf_set_byte(b,22564,104) + buf_set_byte(b,22565,49) + buf_set_byte(b,22566,55) + buf_set_byte(b,22567,0) + buf_set_byte(b,22576,98) + buf_set_byte(b,22577,97) + buf_set_byte(b,22578,116) + buf_set_byte(b,22579,99) + buf_set_byte(b,22580,104) + buf_set_byte(b,22581,49) + buf_set_byte(b,22582,55) + buf_set_byte(b,22583,0) + buf_set_byte(b,22592,103) + buf_set_byte(b,22593,115) + buf_set_byte(b,22594,95) + buf_set_byte(b,22595,103) + buf_set_byte(b,22596,114) + buf_set_byte(b,22597,101) + buf_set_byte(b,22598,101) + buf_set_byte(b,22599,110) + buf_set_byte(b,22600,99) + buf_set_byte(b,22601,104) + buf_set_byte(b,22602,97) + buf_set_byte(b,22603,116) + buf_set_byte(b,22604,95) + buf_set_byte(b,22605,101) + buf_set_byte(b,22606,120) + buf_set_byte(b,22607,97) + buf_set_byte(b,22608,99) + buf_set_byte(b,22609,116) + buf_set_byte(b,22610,95) + buf_set_byte(b,22611,97) + buf_set_byte(b,22612,109) + buf_set_byte(b,22613,111) + buf_set_byte(b,22614,117) + buf_set_byte(b,22615,110) + buf_set_byte(b,22616,116) + buf_set_byte(b,22617,46) + buf_set_byte(b,22618,101) + buf_set_byte(b,22619,108) + buf_set_byte(b,22620,102) + buf_set_byte(b,22621,0) + wr64(b,22688,7) + wr64(b,22696,7) + wr64(b,22704,29) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_17(b:int) -> int =
  let z = buf_set_byte(b,22720,98) + buf_set_byte(b,22721,97) + buf_set_byte(b,22722,116) + buf_set_byte(b,22723,99) + buf_set_byte(b,22724,104) + buf_set_byte(b,22725,49) + buf_set_byte(b,22726,56) + buf_set_byte(b,22727,0) + buf_set_byte(b,22736,98) + buf_set_byte(b,22737,97) + buf_set_byte(b,22738,116) + buf_set_byte(b,22739,99) + buf_set_byte(b,22740,104) + buf_set_byte(b,22741,49) + buf_set_byte(b,22742,56) + buf_set_byte(b,22743,0) + buf_set_byte(b,22752,103) + buf_set_byte(b,22753,115) + buf_set_byte(b,22754,95) + buf_set_byte(b,22755,103) + buf_set_byte(b,22756,114) + buf_set_byte(b,22757,101) + buf_set_byte(b,22758,101) + buf_set_byte(b,22759,110) + buf_set_byte(b,22760,99) + buf_set_byte(b,22761,104) + buf_set_byte(b,22762,97) + buf_set_byte(b,22763,116) + buf_set_byte(b,22764,95) + buf_set_byte(b,22765,100) + buf_set_byte(b,22766,105) + buf_set_byte(b,22767,97) + buf_set_byte(b,22768,103) + buf_set_byte(b,22769,95) + buf_set_byte(b,22770,114) + buf_set_byte(b,22771,101) + buf_set_byte(b,22772,100) + buf_set_byte(b,22773,97) + buf_set_byte(b,22774,99) + buf_set_byte(b,22775,116) + buf_set_byte(b,22776,46) + buf_set_byte(b,22777,101) + buf_set_byte(b,22778,108) + buf_set_byte(b,22779,102) + buf_set_byte(b,22780,0) + wr64(b,22848,7) + wr64(b,22856,7) + wr64(b,22864,28) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_18(b:int) -> int =
  let z = buf_set_byte(b,22880,98) + buf_set_byte(b,22881,97) + buf_set_byte(b,22882,116) + buf_set_byte(b,22883,99) + buf_set_byte(b,22884,104) + buf_set_byte(b,22885,49) + buf_set_byte(b,22886,57) + buf_set_byte(b,22887,0) + buf_set_byte(b,22896,98) + buf_set_byte(b,22897,97) + buf_set_byte(b,22898,116) + buf_set_byte(b,22899,99) + buf_set_byte(b,22900,104) + buf_set_byte(b,22901,49) + buf_set_byte(b,22902,57) + buf_set_byte(b,22903,0) + buf_set_byte(b,22912,103) + buf_set_byte(b,22913,115) + buf_set_byte(b,22914,95) + buf_set_byte(b,22915,103) + buf_set_byte(b,22916,114) + buf_set_byte(b,22917,101) + buf_set_byte(b,22918,101) + buf_set_byte(b,22919,110) + buf_set_byte(b,22920,99) + buf_set_byte(b,22921,104) + buf_set_byte(b,22922,97) + buf_set_byte(b,22923,116) + buf_set_byte(b,22924,95) + buf_set_byte(b,22925,98) + buf_set_byte(b,22926,111) + buf_set_byte(b,22927,116) + buf_set_byte(b,22928,95) + buf_set_byte(b,22929,115) + buf_set_byte(b,22930,99) + buf_set_byte(b,22931,111) + buf_set_byte(b,22932,112) + buf_set_byte(b,22933,101) + buf_set_byte(b,22934,115) + buf_set_byte(b,22935,46) + buf_set_byte(b,22936,101) + buf_set_byte(b,22937,108) + buf_set_byte(b,22938,102) + buf_set_byte(b,22939,0) + wr64(b,23008,7) + wr64(b,23016,7) + wr64(b,23024,27) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_19(b:int) -> int =
  let z = buf_set_byte(b,23040,98) + buf_set_byte(b,23041,97) + buf_set_byte(b,23042,116) + buf_set_byte(b,23043,99) + buf_set_byte(b,23044,104) + buf_set_byte(b,23045,50) + buf_set_byte(b,23046,48) + buf_set_byte(b,23047,0) + buf_set_byte(b,23056,98) + buf_set_byte(b,23057,97) + buf_set_byte(b,23058,116) + buf_set_byte(b,23059,99) + buf_set_byte(b,23060,104) + buf_set_byte(b,23061,50) + buf_set_byte(b,23062,48) + buf_set_byte(b,23063,0) + buf_set_byte(b,23072,103) + buf_set_byte(b,23073,115) + buf_set_byte(b,23074,95) + buf_set_byte(b,23075,103) + buf_set_byte(b,23076,114) + buf_set_byte(b,23077,101) + buf_set_byte(b,23078,101) + buf_set_byte(b,23079,110) + buf_set_byte(b,23080,99) + buf_set_byte(b,23081,104) + buf_set_byte(b,23082,97) + buf_set_byte(b,23083,116) + buf_set_byte(b,23084,95) + buf_set_byte(b,23085,110) + buf_set_byte(b,23086,101) + buf_set_byte(b,23087,116) + buf_set_byte(b,23088,103) + buf_set_byte(b,23089,117) + buf_set_byte(b,23090,97) + buf_set_byte(b,23091,114) + buf_set_byte(b,23092,100) + buf_set_byte(b,23093,46) + buf_set_byte(b,23094,101) + buf_set_byte(b,23095,108) + buf_set_byte(b,23096,102) + buf_set_byte(b,23097,0) + wr64(b,23168,7) + wr64(b,23176,7) + wr64(b,23184,25) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_20(b:int) -> int =
  let z = buf_set_byte(b,23200,98) + buf_set_byte(b,23201,97) + buf_set_byte(b,23202,116) + buf_set_byte(b,23203,99) + buf_set_byte(b,23204,104) + buf_set_byte(b,23205,50) + buf_set_byte(b,23206,49) + buf_set_byte(b,23207,0) + buf_set_byte(b,23216,98) + buf_set_byte(b,23217,97) + buf_set_byte(b,23218,116) + buf_set_byte(b,23219,99) + buf_set_byte(b,23220,104) + buf_set_byte(b,23221,50) + buf_set_byte(b,23222,49) + buf_set_byte(b,23223,0) + buf_set_byte(b,23232,103) + buf_set_byte(b,23233,115) + buf_set_byte(b,23234,95) + buf_set_byte(b,23235,103) + buf_set_byte(b,23236,114) + buf_set_byte(b,23237,101) + buf_set_byte(b,23238,101) + buf_set_byte(b,23239,110) + buf_set_byte(b,23240,99) + buf_set_byte(b,23241,104) + buf_set_byte(b,23242,97) + buf_set_byte(b,23243,116) + buf_set_byte(b,23244,95) + buf_set_byte(b,23245,109) + buf_set_byte(b,23246,101) + buf_set_byte(b,23247,115) + buf_set_byte(b,23248,115) + buf_set_byte(b,23249,97) + buf_set_byte(b,23250,103) + buf_set_byte(b,23251,101) + buf_set_byte(b,23252,95) + buf_set_byte(b,23253,99) + buf_set_byte(b,23254,111) + buf_set_byte(b,23255,110) + buf_set_byte(b,23256,116) + buf_set_byte(b,23257,114) + buf_set_byte(b,23258,97) + buf_set_byte(b,23259,99) + buf_set_byte(b,23260,116) + buf_set_byte(b,23261,46) + buf_set_byte(b,23262,101) + buf_set_byte(b,23263,108) + buf_set_byte(b,23264,102) + buf_set_byte(b,23265,0) + wr64(b,23328,7) + wr64(b,23336,7) + wr64(b,23344,33) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_21(b:int) -> int =
  let z = buf_set_byte(b,23360,98) + buf_set_byte(b,23361,97) + buf_set_byte(b,23362,116) + buf_set_byte(b,23363,99) + buf_set_byte(b,23364,104) + buf_set_byte(b,23365,50) + buf_set_byte(b,23366,50) + buf_set_byte(b,23367,0) + buf_set_byte(b,23376,98) + buf_set_byte(b,23377,97) + buf_set_byte(b,23378,116) + buf_set_byte(b,23379,99) + buf_set_byte(b,23380,104) + buf_set_byte(b,23381,50) + buf_set_byte(b,23382,50) + buf_set_byte(b,23383,0) + buf_set_byte(b,23392,103) + buf_set_byte(b,23393,115) + buf_set_byte(b,23394,95) + buf_set_byte(b,23395,103) + buf_set_byte(b,23396,114) + buf_set_byte(b,23397,101) + buf_set_byte(b,23398,101) + buf_set_byte(b,23399,110) + buf_set_byte(b,23400,99) + buf_set_byte(b,23401,104) + buf_set_byte(b,23402,97) + buf_set_byte(b,23403,116) + buf_set_byte(b,23404,95) + buf_set_byte(b,23405,114) + buf_set_byte(b,23406,101) + buf_set_byte(b,23407,97) + buf_set_byte(b,23408,99) + buf_set_byte(b,23409,116) + buf_set_byte(b,23410,105) + buf_set_byte(b,23411,111) + buf_set_byte(b,23412,110) + buf_set_byte(b,23413,95) + buf_set_byte(b,23414,112) + buf_set_byte(b,23415,111) + buf_set_byte(b,23416,108) + buf_set_byte(b,23417,105) + buf_set_byte(b,23418,99) + buf_set_byte(b,23419,121) + buf_set_byte(b,23420,46) + buf_set_byte(b,23421,101) + buf_set_byte(b,23422,108) + buf_set_byte(b,23423,102) + buf_set_byte(b,23424,0) + wr64(b,23488,7) + wr64(b,23496,7) + wr64(b,23504,32) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_22(b:int) -> int =
  let z = buf_set_byte(b,23520,98) + buf_set_byte(b,23521,97) + buf_set_byte(b,23522,116) + buf_set_byte(b,23523,99) + buf_set_byte(b,23524,104) + buf_set_byte(b,23525,50) + buf_set_byte(b,23526,51) + buf_set_byte(b,23527,0) + buf_set_byte(b,23536,98) + buf_set_byte(b,23537,97) + buf_set_byte(b,23538,116) + buf_set_byte(b,23539,99) + buf_set_byte(b,23540,104) + buf_set_byte(b,23541,50) + buf_set_byte(b,23542,51) + buf_set_byte(b,23543,0) + buf_set_byte(b,23552,103) + buf_set_byte(b,23553,115) + buf_set_byte(b,23554,95) + buf_set_byte(b,23555,103) + buf_set_byte(b,23556,114) + buf_set_byte(b,23557,101) + buf_set_byte(b,23558,101) + buf_set_byte(b,23559,110) + buf_set_byte(b,23560,99) + buf_set_byte(b,23561,104) + buf_set_byte(b,23562,97) + buf_set_byte(b,23563,116) + buf_set_byte(b,23564,95) + buf_set_byte(b,23565,112) + buf_set_byte(b,23566,50) + buf_set_byte(b,23567,112) + buf_set_byte(b,23568,95) + buf_set_byte(b,23569,109) + buf_set_byte(b,23570,101) + buf_set_byte(b,23571,114) + buf_set_byte(b,23572,99) + buf_set_byte(b,23573,104) + buf_set_byte(b,23574,97) + buf_set_byte(b,23575,110) + buf_set_byte(b,23576,116) + buf_set_byte(b,23577,95) + buf_set_byte(b,23578,115) + buf_set_byte(b,23579,99) + buf_set_byte(b,23580,104) + buf_set_byte(b,23581,101) + buf_set_byte(b,23582,100) + buf_set_byte(b,23583,117) + buf_set_byte(b,23584,108) + buf_set_byte(b,23585,101) + buf_set_byte(b,23586,46) + buf_set_byte(b,23587,101) + buf_set_byte(b,23588,108) + buf_set_byte(b,23589,102) + buf_set_byte(b,23590,0) + wr64(b,23648,7) + wr64(b,23656,7) + wr64(b,23664,38) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_23(b:int) -> int =
  let z = buf_set_byte(b,23680,98) + buf_set_byte(b,23681,97) + buf_set_byte(b,23682,116) + buf_set_byte(b,23683,99) + buf_set_byte(b,23684,104) + buf_set_byte(b,23685,50) + buf_set_byte(b,23686,52) + buf_set_byte(b,23687,0) + buf_set_byte(b,23696,98) + buf_set_byte(b,23697,97) + buf_set_byte(b,23698,116) + buf_set_byte(b,23699,99) + buf_set_byte(b,23700,104) + buf_set_byte(b,23701,50) + buf_set_byte(b,23702,52) + buf_set_byte(b,23703,0) + buf_set_byte(b,23712,103) + buf_set_byte(b,23713,115) + buf_set_byte(b,23714,95) + buf_set_byte(b,23715,103) + buf_set_byte(b,23716,114) + buf_set_byte(b,23717,101) + buf_set_byte(b,23718,101) + buf_set_byte(b,23719,110) + buf_set_byte(b,23720,99) + buf_set_byte(b,23721,104) + buf_set_byte(b,23722,97) + buf_set_byte(b,23723,116) + buf_set_byte(b,23724,95) + buf_set_byte(b,23725,119) + buf_set_byte(b,23726,97) + buf_set_byte(b,23727,108) + buf_set_byte(b,23728,108) + buf_set_byte(b,23729,101) + buf_set_byte(b,23730,116) + buf_set_byte(b,23731,95) + buf_set_byte(b,23732,115) + buf_set_byte(b,23733,101) + buf_set_byte(b,23734,116) + buf_set_byte(b,23735,116) + buf_set_byte(b,23736,108) + buf_set_byte(b,23737,101) + buf_set_byte(b,23738,109) + buf_set_byte(b,23739,101) + buf_set_byte(b,23740,110) + buf_set_byte(b,23741,116) + buf_set_byte(b,23742,46) + buf_set_byte(b,23743,101) + buf_set_byte(b,23744,108) + buf_set_byte(b,23745,102) + buf_set_byte(b,23746,0) + wr64(b,23808,7) + wr64(b,23816,7) + wr64(b,23824,34) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_24(b:int) -> int =
  let z = buf_set_byte(b,23840,98) + buf_set_byte(b,23841,97) + buf_set_byte(b,23842,116) + buf_set_byte(b,23843,99) + buf_set_byte(b,23844,104) + buf_set_byte(b,23845,50) + buf_set_byte(b,23846,53) + buf_set_byte(b,23847,0) + buf_set_byte(b,23856,98) + buf_set_byte(b,23857,97) + buf_set_byte(b,23858,116) + buf_set_byte(b,23859,99) + buf_set_byte(b,23860,104) + buf_set_byte(b,23861,50) + buf_set_byte(b,23862,53) + buf_set_byte(b,23863,0) + buf_set_byte(b,23872,103) + buf_set_byte(b,23873,115) + buf_set_byte(b,23874,95) + buf_set_byte(b,23875,103) + buf_set_byte(b,23876,114) + buf_set_byte(b,23877,101) + buf_set_byte(b,23878,101) + buf_set_byte(b,23879,110) + buf_set_byte(b,23880,99) + buf_set_byte(b,23881,104) + buf_set_byte(b,23882,97) + buf_set_byte(b,23883,116) + buf_set_byte(b,23884,95) + buf_set_byte(b,23885,113) + buf_set_byte(b,23886,114) + buf_set_byte(b,23887,95) + buf_set_byte(b,23888,108) + buf_set_byte(b,23889,111) + buf_set_byte(b,23890,103) + buf_set_byte(b,23891,105) + buf_set_byte(b,23892,110) + buf_set_byte(b,23893,95) + buf_set_byte(b,23894,108) + buf_set_byte(b,23895,105) + buf_set_byte(b,23896,110) + buf_set_byte(b,23897,107) + buf_set_byte(b,23898,46) + buf_set_byte(b,23899,101) + buf_set_byte(b,23900,108) + buf_set_byte(b,23901,102) + buf_set_byte(b,23902,0) + wr64(b,23968,7) + wr64(b,23976,7) + wr64(b,23984,30) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_25(b:int) -> int =
  let z = buf_set_byte(b,24000,98) + buf_set_byte(b,24001,97) + buf_set_byte(b,24002,116) + buf_set_byte(b,24003,99) + buf_set_byte(b,24004,104) + buf_set_byte(b,24005,50) + buf_set_byte(b,24006,54) + buf_set_byte(b,24007,0) + buf_set_byte(b,24016,98) + buf_set_byte(b,24017,97) + buf_set_byte(b,24018,116) + buf_set_byte(b,24019,99) + buf_set_byte(b,24020,104) + buf_set_byte(b,24021,50) + buf_set_byte(b,24022,54) + buf_set_byte(b,24023,0) + buf_set_byte(b,24032,103) + buf_set_byte(b,24033,115) + buf_set_byte(b,24034,95) + buf_set_byte(b,24035,103) + buf_set_byte(b,24036,114) + buf_set_byte(b,24037,101) + buf_set_byte(b,24038,101) + buf_set_byte(b,24039,110) + buf_set_byte(b,24040,99) + buf_set_byte(b,24041,104) + buf_set_byte(b,24042,97) + buf_set_byte(b,24043,116) + buf_set_byte(b,24044,95) + buf_set_byte(b,24045,100) + buf_set_byte(b,24046,101) + buf_set_byte(b,24047,118) + buf_set_byte(b,24048,105) + buf_set_byte(b,24049,99) + buf_set_byte(b,24050,101) + buf_set_byte(b,24051,95) + buf_set_byte(b,24052,108) + buf_set_byte(b,24053,97) + buf_set_byte(b,24054,98) + buf_set_byte(b,24055,101) + buf_set_byte(b,24056,108) + buf_set_byte(b,24057,46) + buf_set_byte(b,24058,101) + buf_set_byte(b,24059,108) + buf_set_byte(b,24060,102) + buf_set_byte(b,24061,0) + wr64(b,24128,7) + wr64(b,24136,7) + wr64(b,24144,29) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_26(b:int) -> int =
  let z = buf_set_byte(b,24160,98) + buf_set_byte(b,24161,97) + buf_set_byte(b,24162,116) + buf_set_byte(b,24163,99) + buf_set_byte(b,24164,104) + buf_set_byte(b,24165,50) + buf_set_byte(b,24166,55) + buf_set_byte(b,24167,0) + buf_set_byte(b,24176,98) + buf_set_byte(b,24177,97) + buf_set_byte(b,24178,116) + buf_set_byte(b,24179,99) + buf_set_byte(b,24180,104) + buf_set_byte(b,24181,50) + buf_set_byte(b,24182,55) + buf_set_byte(b,24183,0) + buf_set_byte(b,24192,103) + buf_set_byte(b,24193,115) + buf_set_byte(b,24194,95) + buf_set_byte(b,24195,103) + buf_set_byte(b,24196,114) + buf_set_byte(b,24197,101) + buf_set_byte(b,24198,101) + buf_set_byte(b,24199,110) + buf_set_byte(b,24200,99) + buf_set_byte(b,24201,104) + buf_set_byte(b,24202,97) + buf_set_byte(b,24203,116) + buf_set_byte(b,24204,95) + buf_set_byte(b,24205,102) + buf_set_byte(b,24206,101) + buf_set_byte(b,24207,101) + buf_set_byte(b,24208,95) + buf_set_byte(b,24209,112) + buf_set_byte(b,24210,111) + buf_set_byte(b,24211,108) + buf_set_byte(b,24212,105) + buf_set_byte(b,24213,99) + buf_set_byte(b,24214,121) + buf_set_byte(b,24215,46) + buf_set_byte(b,24216,101) + buf_set_byte(b,24217,108) + buf_set_byte(b,24218,102) + buf_set_byte(b,24219,0) + wr64(b,24288,7) + wr64(b,24296,7) + wr64(b,24304,27) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_27(b:int) -> int =
  let z = buf_set_byte(b,24320,98) + buf_set_byte(b,24321,97) + buf_set_byte(b,24322,116) + buf_set_byte(b,24323,99) + buf_set_byte(b,24324,104) + buf_set_byte(b,24325,50) + buf_set_byte(b,24326,56) + buf_set_byte(b,24327,0) + buf_set_byte(b,24336,98) + buf_set_byte(b,24337,97) + buf_set_byte(b,24338,116) + buf_set_byte(b,24339,99) + buf_set_byte(b,24340,104) + buf_set_byte(b,24341,50) + buf_set_byte(b,24342,56) + buf_set_byte(b,24343,0) + buf_set_byte(b,24352,103) + buf_set_byte(b,24353,115) + buf_set_byte(b,24354,95) + buf_set_byte(b,24355,103) + buf_set_byte(b,24356,114) + buf_set_byte(b,24357,101) + buf_set_byte(b,24358,101) + buf_set_byte(b,24359,110) + buf_set_byte(b,24360,99) + buf_set_byte(b,24361,104) + buf_set_byte(b,24362,97) + buf_set_byte(b,24363,116) + buf_set_byte(b,24364,95) + buf_set_byte(b,24365,112) + buf_set_byte(b,24366,111) + buf_set_byte(b,24367,119) + buf_set_byte(b,24368,46) + buf_set_byte(b,24369,101) + buf_set_byte(b,24370,108) + buf_set_byte(b,24371,102) + buf_set_byte(b,24372,0) + wr64(b,24448,7) + wr64(b,24456,7) + wr64(b,24464,20) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_28(b:int) -> int =
  let z = buf_set_byte(b,24480,98) + buf_set_byte(b,24481,97) + buf_set_byte(b,24482,116) + buf_set_byte(b,24483,99) + buf_set_byte(b,24484,104) + buf_set_byte(b,24485,50) + buf_set_byte(b,24486,57) + buf_set_byte(b,24487,0) + buf_set_byte(b,24496,98) + buf_set_byte(b,24497,97) + buf_set_byte(b,24498,116) + buf_set_byte(b,24499,99) + buf_set_byte(b,24500,104) + buf_set_byte(b,24501,50) + buf_set_byte(b,24502,57) + buf_set_byte(b,24503,0) + buf_set_byte(b,24512,103) + buf_set_byte(b,24513,115) + buf_set_byte(b,24514,95) + buf_set_byte(b,24515,103) + buf_set_byte(b,24516,114) + buf_set_byte(b,24517,101) + buf_set_byte(b,24518,101) + buf_set_byte(b,24519,110) + buf_set_byte(b,24520,99) + buf_set_byte(b,24521,104) + buf_set_byte(b,24522,97) + buf_set_byte(b,24523,116) + buf_set_byte(b,24524,95) + buf_set_byte(b,24525,121) + buf_set_byte(b,24526,105) + buf_set_byte(b,24527,101) + buf_set_byte(b,24528,108) + buf_set_byte(b,24529,100) + buf_set_byte(b,24530,95) + buf_set_byte(b,24531,109) + buf_set_byte(b,24532,97) + buf_set_byte(b,24533,114) + buf_set_byte(b,24534,103) + buf_set_byte(b,24535,105) + buf_set_byte(b,24536,110) + buf_set_byte(b,24537,95) + buf_set_byte(b,24538,114) + buf_set_byte(b,24539,101) + buf_set_byte(b,24540,116) + buf_set_byte(b,24541,101) + buf_set_byte(b,24542,110) + buf_set_byte(b,24543,116) + buf_set_byte(b,24544,105) + buf_set_byte(b,24545,111) + buf_set_byte(b,24546,110) + buf_set_byte(b,24547,46) + buf_set_byte(b,24548,101) + buf_set_byte(b,24549,108) + buf_set_byte(b,24550,102) + buf_set_byte(b,24551,0) + wr64(b,24608,7) + wr64(b,24616,7) + wr64(b,24624,39) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_29(b:int) -> int =
  let z = buf_set_byte(b,24640,98) + buf_set_byte(b,24641,97) + buf_set_byte(b,24642,116) + buf_set_byte(b,24643,99) + buf_set_byte(b,24644,104) + buf_set_byte(b,24645,51) + buf_set_byte(b,24646,48) + buf_set_byte(b,24647,0) + buf_set_byte(b,24656,98) + buf_set_byte(b,24657,97) + buf_set_byte(b,24658,116) + buf_set_byte(b,24659,99) + buf_set_byte(b,24660,104) + buf_set_byte(b,24661,51) + buf_set_byte(b,24662,48) + buf_set_byte(b,24663,0) + buf_set_byte(b,24672,103) + buf_set_byte(b,24673,115) + buf_set_byte(b,24674,95) + buf_set_byte(b,24675,103) + buf_set_byte(b,24676,114) + buf_set_byte(b,24677,101) + buf_set_byte(b,24678,101) + buf_set_byte(b,24679,110) + buf_set_byte(b,24680,99) + buf_set_byte(b,24681,104) + buf_set_byte(b,24682,97) + buf_set_byte(b,24683,116) + buf_set_byte(b,24684,95) + buf_set_byte(b,24685,121) + buf_set_byte(b,24686,105) + buf_set_byte(b,24687,101) + buf_set_byte(b,24688,108) + buf_set_byte(b,24689,100) + buf_set_byte(b,24690,95) + buf_set_byte(b,24691,112) + buf_set_byte(b,24692,111) + buf_set_byte(b,24693,108) + buf_set_byte(b,24694,105) + buf_set_byte(b,24695,99) + buf_set_byte(b,24696,121) + buf_set_byte(b,24697,46) + buf_set_byte(b,24698,101) + buf_set_byte(b,24699,108) + buf_set_byte(b,24700,102) + buf_set_byte(b,24701,0) + wr64(b,24768,7) + wr64(b,24776,7) + wr64(b,24784,29) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_30(b:int) -> int =
  let z = buf_set_byte(b,24800,98) + buf_set_byte(b,24801,97) + buf_set_byte(b,24802,116) + buf_set_byte(b,24803,99) + buf_set_byte(b,24804,104) + buf_set_byte(b,24805,51) + buf_set_byte(b,24806,49) + buf_set_byte(b,24807,0) + buf_set_byte(b,24816,98) + buf_set_byte(b,24817,97) + buf_set_byte(b,24818,116) + buf_set_byte(b,24819,99) + buf_set_byte(b,24820,104) + buf_set_byte(b,24821,51) + buf_set_byte(b,24822,49) + buf_set_byte(b,24823,0) + buf_set_byte(b,24832,103) + buf_set_byte(b,24833,115) + buf_set_byte(b,24834,95) + buf_set_byte(b,24835,103) + buf_set_byte(b,24836,114) + buf_set_byte(b,24837,101) + buf_set_byte(b,24838,101) + buf_set_byte(b,24839,110) + buf_set_byte(b,24840,99) + buf_set_byte(b,24841,104) + buf_set_byte(b,24842,97) + buf_set_byte(b,24843,116) + buf_set_byte(b,24844,95) + buf_set_byte(b,24845,115) + buf_set_byte(b,24846,111) + buf_set_byte(b,24847,99) + buf_set_byte(b,24848,105) + buf_set_byte(b,24849,97) + buf_set_byte(b,24850,108) + buf_set_byte(b,24851,95) + buf_set_byte(b,24852,99) + buf_set_byte(b,24853,111) + buf_set_byte(b,24854,110) + buf_set_byte(b,24855,116) + buf_set_byte(b,24856,101) + buf_set_byte(b,24857,110) + buf_set_byte(b,24858,116) + buf_set_byte(b,24859,46) + buf_set_byte(b,24860,101) + buf_set_byte(b,24861,108) + buf_set_byte(b,24862,102) + buf_set_byte(b,24863,0) + wr64(b,24928,7) + wr64(b,24936,7) + wr64(b,24944,31) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_31(b:int) -> int =
  let z = buf_set_byte(b,24960,98) + buf_set_byte(b,24961,97) + buf_set_byte(b,24962,116) + buf_set_byte(b,24963,99) + buf_set_byte(b,24964,104) + buf_set_byte(b,24965,51) + buf_set_byte(b,24966,50) + buf_set_byte(b,24967,0) + buf_set_byte(b,24976,98) + buf_set_byte(b,24977,97) + buf_set_byte(b,24978,116) + buf_set_byte(b,24979,99) + buf_set_byte(b,24980,104) + buf_set_byte(b,24981,51) + buf_set_byte(b,24982,50) + buf_set_byte(b,24983,0) + buf_set_byte(b,24992,103) + buf_set_byte(b,24993,115) + buf_set_byte(b,24994,95) + buf_set_byte(b,24995,103) + buf_set_byte(b,24996,114) + buf_set_byte(b,24997,101) + buf_set_byte(b,24998,101) + buf_set_byte(b,24999,110) + buf_set_byte(b,25000,99) + buf_set_byte(b,25001,104) + buf_set_byte(b,25002,97) + buf_set_byte(b,25003,116) + buf_set_byte(b,25004,95) + buf_set_byte(b,25005,99) + buf_set_byte(b,25006,104) + buf_set_byte(b,25007,97) + buf_set_byte(b,25008,105) + buf_set_byte(b,25009,110) + buf_set_byte(b,25010,95) + buf_set_byte(b,25011,100) + buf_set_byte(b,25012,101) + buf_set_byte(b,25013,115) + buf_set_byte(b,25014,116) + buf_set_byte(b,25015,105) + buf_set_byte(b,25016,110) + buf_set_byte(b,25017,97) + buf_set_byte(b,25018,116) + buf_set_byte(b,25019,105) + buf_set_byte(b,25020,111) + buf_set_byte(b,25021,110) + buf_set_byte(b,25022,46) + buf_set_byte(b,25023,101) + buf_set_byte(b,25024,108) + buf_set_byte(b,25025,102) + buf_set_byte(b,25026,0) + wr64(b,25088,7) + wr64(b,25096,7) + wr64(b,25104,34) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_32(b:int) -> int =
  let z = buf_set_byte(b,25120,98) + buf_set_byte(b,25121,97) + buf_set_byte(b,25122,116) + buf_set_byte(b,25123,99) + buf_set_byte(b,25124,104) + buf_set_byte(b,25125,51) + buf_set_byte(b,25126,51) + buf_set_byte(b,25127,0) + buf_set_byte(b,25136,98) + buf_set_byte(b,25137,97) + buf_set_byte(b,25138,116) + buf_set_byte(b,25139,99) + buf_set_byte(b,25140,104) + buf_set_byte(b,25141,51) + buf_set_byte(b,25142,51) + buf_set_byte(b,25143,0) + buf_set_byte(b,25152,103) + buf_set_byte(b,25153,115) + buf_set_byte(b,25154,95) + buf_set_byte(b,25155,103) + buf_set_byte(b,25156,114) + buf_set_byte(b,25157,101) + buf_set_byte(b,25158,101) + buf_set_byte(b,25159,110) + buf_set_byte(b,25160,99) + buf_set_byte(b,25161,104) + buf_set_byte(b,25162,97) + buf_set_byte(b,25163,116) + buf_set_byte(b,25164,95) + buf_set_byte(b,25165,114) + buf_set_byte(b,25166,101) + buf_set_byte(b,25167,97) + buf_set_byte(b,25168,99) + buf_set_byte(b,25169,116) + buf_set_byte(b,25170,105) + buf_set_byte(b,25171,111) + buf_set_byte(b,25172,110) + buf_set_byte(b,25173,95) + buf_set_byte(b,25174,112) + buf_set_byte(b,25175,111) + buf_set_byte(b,25176,108) + buf_set_byte(b,25177,105) + buf_set_byte(b,25178,99) + buf_set_byte(b,25179,121) + buf_set_byte(b,25180,95) + buf_set_byte(b,25181,106) + buf_set_byte(b,25182,115) + buf_set_byte(b,25183,111) + buf_set_byte(b,25184,110) + buf_set_byte(b,25185,46) + buf_set_byte(b,25186,101) + buf_set_byte(b,25187,108) + buf_set_byte(b,25188,102) + buf_set_byte(b,25189,0) + wr64(b,25248,7) + wr64(b,25256,7) + wr64(b,25264,37) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_33(b:int) -> int =
  let z = buf_set_byte(b,25280,98) + buf_set_byte(b,25281,97) + buf_set_byte(b,25282,116) + buf_set_byte(b,25283,99) + buf_set_byte(b,25284,104) + buf_set_byte(b,25285,51) + buf_set_byte(b,25286,52) + buf_set_byte(b,25287,0) + buf_set_byte(b,25296,98) + buf_set_byte(b,25297,97) + buf_set_byte(b,25298,116) + buf_set_byte(b,25299,99) + buf_set_byte(b,25300,104) + buf_set_byte(b,25301,51) + buf_set_byte(b,25302,52) + buf_set_byte(b,25303,0) + buf_set_byte(b,25312,103) + buf_set_byte(b,25313,115) + buf_set_byte(b,25314,95) + buf_set_byte(b,25315,103) + buf_set_byte(b,25316,114) + buf_set_byte(b,25317,101) + buf_set_byte(b,25318,101) + buf_set_byte(b,25319,110) + buf_set_byte(b,25320,99) + buf_set_byte(b,25321,104) + buf_set_byte(b,25322,97) + buf_set_byte(b,25323,116) + buf_set_byte(b,25324,95) + buf_set_byte(b,25325,99) + buf_set_byte(b,25326,111) + buf_set_byte(b,25327,110) + buf_set_byte(b,25328,102) + buf_set_byte(b,25329,101) + buf_set_byte(b,25330,114) + buf_set_byte(b,25331,101) + buf_set_byte(b,25332,110) + buf_set_byte(b,25333,99) + buf_set_byte(b,25334,101) + buf_set_byte(b,25335,95) + buf_set_byte(b,25336,97) + buf_set_byte(b,25337,117) + buf_set_byte(b,25338,116) + buf_set_byte(b,25339,104) + buf_set_byte(b,25340,46) + buf_set_byte(b,25341,101) + buf_set_byte(b,25342,108) + buf_set_byte(b,25343,102) + buf_set_byte(b,25344,0) + wr64(b,25408,7) + wr64(b,25416,7) + wr64(b,25424,32) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_34(b:int) -> int =
  let z = buf_set_byte(b,25440,98) + buf_set_byte(b,25441,97) + buf_set_byte(b,25442,116) + buf_set_byte(b,25443,99) + buf_set_byte(b,25444,104) + buf_set_byte(b,25445,51) + buf_set_byte(b,25446,53) + buf_set_byte(b,25447,0) + buf_set_byte(b,25456,98) + buf_set_byte(b,25457,97) + buf_set_byte(b,25458,116) + buf_set_byte(b,25459,99) + buf_set_byte(b,25460,104) + buf_set_byte(b,25461,51) + buf_set_byte(b,25462,53) + buf_set_byte(b,25463,0) + buf_set_byte(b,25472,103) + buf_set_byte(b,25473,115) + buf_set_byte(b,25474,95) + buf_set_byte(b,25475,103) + buf_set_byte(b,25476,114) + buf_set_byte(b,25477,101) + buf_set_byte(b,25478,101) + buf_set_byte(b,25479,110) + buf_set_byte(b,25480,99) + buf_set_byte(b,25481,104) + buf_set_byte(b,25482,97) + buf_set_byte(b,25483,116) + buf_set_byte(b,25484,95) + buf_set_byte(b,25485,105) + buf_set_byte(b,25486,109) + buf_set_byte(b,25487,97) + buf_set_byte(b,25488,103) + buf_set_byte(b,25489,101) + buf_set_byte(b,25490,115) + buf_set_byte(b,25491,105) + buf_set_byte(b,25492,122) + buf_set_byte(b,25493,101) + buf_set_byte(b,25494,46) + buf_set_byte(b,25495,101) + buf_set_byte(b,25496,108) + buf_set_byte(b,25497,102) + buf_set_byte(b,25498,0) + wr64(b,25568,7) + wr64(b,25576,7) + wr64(b,25584,26) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_35(b:int) -> int =
  let z = buf_set_byte(b,25600,98) + buf_set_byte(b,25601,97) + buf_set_byte(b,25602,116) + buf_set_byte(b,25603,99) + buf_set_byte(b,25604,104) + buf_set_byte(b,25605,51) + buf_set_byte(b,25606,54) + buf_set_byte(b,25607,0) + buf_set_byte(b,25616,98) + buf_set_byte(b,25617,97) + buf_set_byte(b,25618,116) + buf_set_byte(b,25619,99) + buf_set_byte(b,25620,104) + buf_set_byte(b,25621,51) + buf_set_byte(b,25622,54) + buf_set_byte(b,25623,0) + buf_set_byte(b,25632,103) + buf_set_byte(b,25633,115) + buf_set_byte(b,25634,95) + buf_set_byte(b,25635,103) + buf_set_byte(b,25636,114) + buf_set_byte(b,25637,101) + buf_set_byte(b,25638,101) + buf_set_byte(b,25639,110) + buf_set_byte(b,25640,99) + buf_set_byte(b,25641,104) + buf_set_byte(b,25642,97) + buf_set_byte(b,25643,116) + buf_set_byte(b,25644,95) + buf_set_byte(b,25645,111) + buf_set_byte(b,25646,102) + buf_set_byte(b,25647,102) + buf_set_byte(b,25648,103) + buf_set_byte(b,25649,114) + buf_set_byte(b,25650,105) + buf_set_byte(b,25651,100) + buf_set_byte(b,25652,95) + buf_set_byte(b,25653,107) + buf_set_byte(b,25654,101) + buf_set_byte(b,25655,121) + buf_set_byte(b,25656,115) + buf_set_byte(b,25657,46) + buf_set_byte(b,25658,101) + buf_set_byte(b,25659,108) + buf_set_byte(b,25660,102) + buf_set_byte(b,25661,0) + wr64(b,25728,7) + wr64(b,25736,7) + wr64(b,25744,29) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_36(b:int) -> int =
  let z = buf_set_byte(b,25760,98) + buf_set_byte(b,25761,97) + buf_set_byte(b,25762,116) + buf_set_byte(b,25763,99) + buf_set_byte(b,25764,104) + buf_set_byte(b,25765,51) + buf_set_byte(b,25766,55) + buf_set_byte(b,25767,0) + buf_set_byte(b,25776,98) + buf_set_byte(b,25777,97) + buf_set_byte(b,25778,116) + buf_set_byte(b,25779,99) + buf_set_byte(b,25780,104) + buf_set_byte(b,25781,51) + buf_set_byte(b,25782,55) + buf_set_byte(b,25783,0) + buf_set_byte(b,25792,103) + buf_set_byte(b,25793,115) + buf_set_byte(b,25794,95) + buf_set_byte(b,25795,103) + buf_set_byte(b,25796,114) + buf_set_byte(b,25797,101) + buf_set_byte(b,25798,101) + buf_set_byte(b,25799,110) + buf_set_byte(b,25800,99) + buf_set_byte(b,25801,104) + buf_set_byte(b,25802,97) + buf_set_byte(b,25803,116) + buf_set_byte(b,25804,95) + buf_set_byte(b,25805,117) + buf_set_byte(b,25806,116) + buf_set_byte(b,25807,105) + buf_set_byte(b,25808,108) + buf_set_byte(b,25809,95) + buf_set_byte(b,25810,116) + buf_set_byte(b,25811,101) + buf_set_byte(b,25812,120) + buf_set_byte(b,25813,116) + buf_set_byte(b,25814,46) + buf_set_byte(b,25815,101) + buf_set_byte(b,25816,108) + buf_set_byte(b,25817,102) + buf_set_byte(b,25818,0) + wr64(b,25888,7) + wr64(b,25896,7) + wr64(b,25904,26) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_37(b:int) -> int =
  let z = buf_set_byte(b,25920,98) + buf_set_byte(b,25921,97) + buf_set_byte(b,25922,116) + buf_set_byte(b,25923,99) + buf_set_byte(b,25924,104) + buf_set_byte(b,25925,51) + buf_set_byte(b,25926,56) + buf_set_byte(b,25927,0) + buf_set_byte(b,25936,98) + buf_set_byte(b,25937,97) + buf_set_byte(b,25938,116) + buf_set_byte(b,25939,99) + buf_set_byte(b,25940,104) + buf_set_byte(b,25941,51) + buf_set_byte(b,25942,56) + buf_set_byte(b,25943,0) + buf_set_byte(b,25952,103) + buf_set_byte(b,25953,115) + buf_set_byte(b,25954,95) + buf_set_byte(b,25955,103) + buf_set_byte(b,25956,114) + buf_set_byte(b,25957,101) + buf_set_byte(b,25958,101) + buf_set_byte(b,25959,110) + buf_set_byte(b,25960,99) + buf_set_byte(b,25961,104) + buf_set_byte(b,25962,97) + buf_set_byte(b,25963,116) + buf_set_byte(b,25964,95) + buf_set_byte(b,25965,101) + buf_set_byte(b,25966,118) + buf_set_byte(b,25967,109) + buf_set_byte(b,25968,95) + buf_set_byte(b,25969,102) + buf_set_byte(b,25970,101) + buf_set_byte(b,25971,101) + buf_set_byte(b,25972,95) + buf_set_byte(b,25973,99) + buf_set_byte(b,25974,111) + buf_set_byte(b,25975,109) + buf_set_byte(b,25976,112) + buf_set_byte(b,25977,111) + buf_set_byte(b,25978,110) + buf_set_byte(b,25979,101) + buf_set_byte(b,25980,110) + buf_set_byte(b,25981,116) + buf_set_byte(b,25982,115) + buf_set_byte(b,25983,46) + buf_set_byte(b,25984,101) + buf_set_byte(b,25985,108) + buf_set_byte(b,25986,102) + buf_set_byte(b,25987,0) + wr64(b,26048,7) + wr64(b,26056,7) + wr64(b,26064,35) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_38(b:int) -> int =
  let z = buf_set_byte(b,26080,98) + buf_set_byte(b,26081,97) + buf_set_byte(b,26082,116) + buf_set_byte(b,26083,99) + buf_set_byte(b,26084,104) + buf_set_byte(b,26085,51) + buf_set_byte(b,26086,57) + buf_set_byte(b,26087,0) + buf_set_byte(b,26096,98) + buf_set_byte(b,26097,97) + buf_set_byte(b,26098,116) + buf_set_byte(b,26099,99) + buf_set_byte(b,26100,104) + buf_set_byte(b,26101,51) + buf_set_byte(b,26102,57) + buf_set_byte(b,26103,0) + buf_set_byte(b,26112,103) + buf_set_byte(b,26113,115) + buf_set_byte(b,26114,95) + buf_set_byte(b,26115,103) + buf_set_byte(b,26116,114) + buf_set_byte(b,26117,101) + buf_set_byte(b,26118,101) + buf_set_byte(b,26119,110) + buf_set_byte(b,26120,99) + buf_set_byte(b,26121,104) + buf_set_byte(b,26122,97) + buf_set_byte(b,26123,116) + buf_set_byte(b,26124,95) + buf_set_byte(b,26125,101) + buf_set_byte(b,26126,99) + buf_set_byte(b,26127,111) + buf_set_byte(b,26128,110) + buf_set_byte(b,26129,111) + buf_set_byte(b,26130,109) + buf_set_byte(b,26131,105) + buf_set_byte(b,26132,99) + buf_set_byte(b,26133,95) + buf_set_byte(b,26134,112) + buf_set_byte(b,26135,111) + buf_set_byte(b,26136,108) + buf_set_byte(b,26137,105) + buf_set_byte(b,26138,99) + buf_set_byte(b,26139,121) + buf_set_byte(b,26140,46) + buf_set_byte(b,26141,101) + buf_set_byte(b,26142,108) + buf_set_byte(b,26143,102) + buf_set_byte(b,26144,0) + wr64(b,26208,7) + wr64(b,26216,7) + wr64(b,26224,32) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_39(b:int) -> int =
  let z = buf_set_byte(b,26240,98) + buf_set_byte(b,26241,97) + buf_set_byte(b,26242,116) + buf_set_byte(b,26243,99) + buf_set_byte(b,26244,104) + buf_set_byte(b,26245,52) + buf_set_byte(b,26246,48) + buf_set_byte(b,26247,0) + buf_set_byte(b,26256,98) + buf_set_byte(b,26257,97) + buf_set_byte(b,26258,116) + buf_set_byte(b,26259,99) + buf_set_byte(b,26260,104) + buf_set_byte(b,26261,52) + buf_set_byte(b,26262,48) + buf_set_byte(b,26263,0) + buf_set_byte(b,26272,103) + buf_set_byte(b,26273,115) + buf_set_byte(b,26274,95) + buf_set_byte(b,26275,103) + buf_set_byte(b,26276,114) + buf_set_byte(b,26277,101) + buf_set_byte(b,26278,101) + buf_set_byte(b,26279,110) + buf_set_byte(b,26280,99) + buf_set_byte(b,26281,104) + buf_set_byte(b,26282,97) + buf_set_byte(b,26283,116) + buf_set_byte(b,26284,95) + buf_set_byte(b,26285,121) + buf_set_byte(b,26286,105) + buf_set_byte(b,26287,101) + buf_set_byte(b,26288,108) + buf_set_byte(b,26289,100) + buf_set_byte(b,26290,95) + buf_set_byte(b,26291,98) + buf_set_byte(b,26292,101) + buf_set_byte(b,26293,110) + buf_set_byte(b,26294,99) + buf_set_byte(b,26295,104) + buf_set_byte(b,26296,109) + buf_set_byte(b,26297,97) + buf_set_byte(b,26298,114) + buf_set_byte(b,26299,107) + buf_set_byte(b,26300,95) + buf_set_byte(b,26301,115) + buf_set_byte(b,26302,104) + buf_set_byte(b,26303,97) + buf_set_byte(b,26304,100) + buf_set_byte(b,26305,111) + buf_set_byte(b,26306,119) + buf_set_byte(b,26307,46) + buf_set_byte(b,26308,101) + buf_set_byte(b,26309,108) + buf_set_byte(b,26310,102) + buf_set_byte(b,26311,0) + wr64(b,26368,7) + wr64(b,26376,7) + wr64(b,26384,39) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_40(b:int) -> int =
  let z = buf_set_byte(b,26400,98) + buf_set_byte(b,26401,97) + buf_set_byte(b,26402,116) + buf_set_byte(b,26403,99) + buf_set_byte(b,26404,104) + buf_set_byte(b,26405,52) + buf_set_byte(b,26406,49) + buf_set_byte(b,26407,0) + buf_set_byte(b,26416,98) + buf_set_byte(b,26417,97) + buf_set_byte(b,26418,116) + buf_set_byte(b,26419,99) + buf_set_byte(b,26420,104) + buf_set_byte(b,26421,52) + buf_set_byte(b,26422,49) + buf_set_byte(b,26423,0) + buf_set_byte(b,26432,103) + buf_set_byte(b,26433,115) + buf_set_byte(b,26434,95) + buf_set_byte(b,26435,103) + buf_set_byte(b,26436,114) + buf_set_byte(b,26437,101) + buf_set_byte(b,26438,101) + buf_set_byte(b,26439,110) + buf_set_byte(b,26440,99) + buf_set_byte(b,26441,104) + buf_set_byte(b,26442,97) + buf_set_byte(b,26443,116) + buf_set_byte(b,26444,95) + buf_set_byte(b,26445,102) + buf_set_byte(b,26446,105) + buf_set_byte(b,26447,110) + buf_set_byte(b,26448,97) + buf_set_byte(b,26449,110) + buf_set_byte(b,26450,99) + buf_set_byte(b,26451,101) + buf_set_byte(b,26452,95) + buf_set_byte(b,26453,116) + buf_set_byte(b,26454,101) + buf_set_byte(b,26455,99) + buf_set_byte(b,26456,104) + buf_set_byte(b,26457,110) + buf_set_byte(b,26458,105) + buf_set_byte(b,26459,99) + buf_set_byte(b,26460,97) + buf_set_byte(b,26461,108) + buf_set_byte(b,26462,95) + buf_set_byte(b,26463,112) + buf_set_byte(b,26464,114) + buf_set_byte(b,26465,101) + buf_set_byte(b,26466,102) + buf_set_byte(b,26467,108) + buf_set_byte(b,26468,105) + buf_set_byte(b,26469,103) + buf_set_byte(b,26470,104) + buf_set_byte(b,26471,116) + buf_set_byte(b,26472,46) + buf_set_byte(b,26473,101) + buf_set_byte(b,26474,108) + buf_set_byte(b,26475,102) + buf_set_byte(b,26476,0) + wr64(b,26528,7) + wr64(b,26536,7) + wr64(b,26544,44) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_41(b:int) -> int =
  let z = buf_set_byte(b,26560,98) + buf_set_byte(b,26561,97) + buf_set_byte(b,26562,116) + buf_set_byte(b,26563,99) + buf_set_byte(b,26564,104) + buf_set_byte(b,26565,52) + buf_set_byte(b,26566,50) + buf_set_byte(b,26567,0) + buf_set_byte(b,26576,98) + buf_set_byte(b,26577,97) + buf_set_byte(b,26578,116) + buf_set_byte(b,26579,99) + buf_set_byte(b,26580,104) + buf_set_byte(b,26581,52) + buf_set_byte(b,26582,50) + buf_set_byte(b,26583,0) + buf_set_byte(b,26592,103) + buf_set_byte(b,26593,115) + buf_set_byte(b,26594,95) + buf_set_byte(b,26595,103) + buf_set_byte(b,26596,114) + buf_set_byte(b,26597,101) + buf_set_byte(b,26598,101) + buf_set_byte(b,26599,110) + buf_set_byte(b,26600,99) + buf_set_byte(b,26601,104) + buf_set_byte(b,26602,97) + buf_set_byte(b,26603,116) + buf_set_byte(b,26604,95) + buf_set_byte(b,26605,101) + buf_set_byte(b,26606,120) + buf_set_byte(b,26607,116) + buf_set_byte(b,26608,101) + buf_set_byte(b,26609,114) + buf_set_byte(b,26610,110) + buf_set_byte(b,26611,97) + buf_set_byte(b,26612,108) + buf_set_byte(b,26613,95) + buf_set_byte(b,26614,109) + buf_set_byte(b,26615,97) + buf_set_byte(b,26616,114) + buf_set_byte(b,26617,107) + buf_set_byte(b,26618,101) + buf_set_byte(b,26619,116) + buf_set_byte(b,26620,95) + buf_set_byte(b,26621,113) + buf_set_byte(b,26622,117) + buf_set_byte(b,26623,111) + buf_set_byte(b,26624,116) + buf_set_byte(b,26625,101) + buf_set_byte(b,26626,95) + buf_set_byte(b,26627,112) + buf_set_byte(b,26628,111) + buf_set_byte(b,26629,108) + buf_set_byte(b,26630,105) + buf_set_byte(b,26631,99) + buf_set_byte(b,26632,121) + buf_set_byte(b,26633,46) + buf_set_byte(b,26634,101) + buf_set_byte(b,26635,108) + buf_set_byte(b,26636,102) + buf_set_byte(b,26637,0) + wr64(b,26688,7) + wr64(b,26696,7) + wr64(b,26704,45) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_42(b:int) -> int =
  let z = buf_set_byte(b,26720,98) + buf_set_byte(b,26721,97) + buf_set_byte(b,26722,116) + buf_set_byte(b,26723,99) + buf_set_byte(b,26724,104) + buf_set_byte(b,26725,52) + buf_set_byte(b,26726,51) + buf_set_byte(b,26727,0) + buf_set_byte(b,26736,98) + buf_set_byte(b,26737,97) + buf_set_byte(b,26738,116) + buf_set_byte(b,26739,99) + buf_set_byte(b,26740,104) + buf_set_byte(b,26741,52) + buf_set_byte(b,26742,51) + buf_set_byte(b,26743,0) + buf_set_byte(b,26752,103) + buf_set_byte(b,26753,115) + buf_set_byte(b,26754,95) + buf_set_byte(b,26755,103) + buf_set_byte(b,26756,114) + buf_set_byte(b,26757,101) + buf_set_byte(b,26758,101) + buf_set_byte(b,26759,110) + buf_set_byte(b,26760,99) + buf_set_byte(b,26761,104) + buf_set_byte(b,26762,97) + buf_set_byte(b,26763,116) + buf_set_byte(b,26764,95) + buf_set_byte(b,26765,110) + buf_set_byte(b,26766,111) + buf_set_byte(b,26767,116) + buf_set_byte(b,26768,105) + buf_set_byte(b,26769,102) + buf_set_byte(b,26770,121) + buf_set_byte(b,26771,95) + buf_set_byte(b,26772,114) + buf_set_byte(b,26773,101) + buf_set_byte(b,26774,110) + buf_set_byte(b,26775,100) + buf_set_byte(b,26776,101) + buf_set_byte(b,26777,114) + buf_set_byte(b,26778,46) + buf_set_byte(b,26779,101) + buf_set_byte(b,26780,108) + buf_set_byte(b,26781,102) + buf_set_byte(b,26782,0) + wr64(b,26848,7) + wr64(b,26856,7) + wr64(b,26864,30) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_43(b:int) -> int =
  let z = buf_set_byte(b,26880,98) + buf_set_byte(b,26881,97) + buf_set_byte(b,26882,116) + buf_set_byte(b,26883,99) + buf_set_byte(b,26884,104) + buf_set_byte(b,26885,52) + buf_set_byte(b,26886,52) + buf_set_byte(b,26887,0) + buf_set_byte(b,26896,98) + buf_set_byte(b,26897,97) + buf_set_byte(b,26898,116) + buf_set_byte(b,26899,99) + buf_set_byte(b,26900,104) + buf_set_byte(b,26901,52) + buf_set_byte(b,26902,52) + buf_set_byte(b,26903,0) + buf_set_byte(b,26912,103) + buf_set_byte(b,26913,115) + buf_set_byte(b,26914,95) + buf_set_byte(b,26915,103) + buf_set_byte(b,26916,114) + buf_set_byte(b,26917,101) + buf_set_byte(b,26918,101) + buf_set_byte(b,26919,110) + buf_set_byte(b,26920,99) + buf_set_byte(b,26921,104) + buf_set_byte(b,26922,97) + buf_set_byte(b,26923,116) + buf_set_byte(b,26924,95) + buf_set_byte(b,26925,117) + buf_set_byte(b,26926,116) + buf_set_byte(b,26927,120) + buf_set_byte(b,26928,111) + buf_set_byte(b,26929,46) + buf_set_byte(b,26930,101) + buf_set_byte(b,26931,108) + buf_set_byte(b,26932,102) + buf_set_byte(b,26933,0) + wr64(b,27008,7) + wr64(b,27016,7) + wr64(b,27024,21) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_44(b:int) -> int =
  let z = buf_set_byte(b,27040,98) + buf_set_byte(b,27041,97) + buf_set_byte(b,27042,116) + buf_set_byte(b,27043,99) + buf_set_byte(b,27044,104) + buf_set_byte(b,27045,52) + buf_set_byte(b,27046,53) + buf_set_byte(b,27047,0) + buf_set_byte(b,27056,98) + buf_set_byte(b,27057,97) + buf_set_byte(b,27058,116) + buf_set_byte(b,27059,99) + buf_set_byte(b,27060,104) + buf_set_byte(b,27061,52) + buf_set_byte(b,27062,53) + buf_set_byte(b,27063,0) + buf_set_byte(b,27072,103) + buf_set_byte(b,27073,115) + buf_set_byte(b,27074,95) + buf_set_byte(b,27075,103) + buf_set_byte(b,27076,114) + buf_set_byte(b,27077,101) + buf_set_byte(b,27078,101) + buf_set_byte(b,27079,110) + buf_set_byte(b,27080,99) + buf_set_byte(b,27081,104) + buf_set_byte(b,27082,97) + buf_set_byte(b,27083,116) + buf_set_byte(b,27084,95) + buf_set_byte(b,27085,109) + buf_set_byte(b,27086,101) + buf_set_byte(b,27087,115) + buf_set_byte(b,27088,115) + buf_set_byte(b,27089,97) + buf_set_byte(b,27090,103) + buf_set_byte(b,27091,101) + buf_set_byte(b,27092,95) + buf_set_byte(b,27093,114) + buf_set_byte(b,27094,101) + buf_set_byte(b,27095,113) + buf_set_byte(b,27096,117) + buf_set_byte(b,27097,101) + buf_set_byte(b,27098,115) + buf_set_byte(b,27099,116) + buf_set_byte(b,27100,95) + buf_set_byte(b,27101,99) + buf_set_byte(b,27102,111) + buf_set_byte(b,27103,110) + buf_set_byte(b,27104,116) + buf_set_byte(b,27105,114) + buf_set_byte(b,27106,97) + buf_set_byte(b,27107,99) + buf_set_byte(b,27108,116) + buf_set_byte(b,27109,46) + buf_set_byte(b,27110,101) + buf_set_byte(b,27111,108) + buf_set_byte(b,27112,102) + buf_set_byte(b,27113,0) + wr64(b,27168,7) + wr64(b,27176,7) + wr64(b,27184,41) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_45(b:int) -> int =
  let z = buf_set_byte(b,27200,98) + buf_set_byte(b,27201,97) + buf_set_byte(b,27202,116) + buf_set_byte(b,27203,99) + buf_set_byte(b,27204,104) + buf_set_byte(b,27205,52) + buf_set_byte(b,27206,54) + buf_set_byte(b,27207,0) + buf_set_byte(b,27216,98) + buf_set_byte(b,27217,97) + buf_set_byte(b,27218,116) + buf_set_byte(b,27219,99) + buf_set_byte(b,27220,104) + buf_set_byte(b,27221,52) + buf_set_byte(b,27222,54) + buf_set_byte(b,27223,0) + buf_set_byte(b,27232,103) + buf_set_byte(b,27233,115) + buf_set_byte(b,27234,95) + buf_set_byte(b,27235,103) + buf_set_byte(b,27236,114) + buf_set_byte(b,27237,101) + buf_set_byte(b,27238,101) + buf_set_byte(b,27239,110) + buf_set_byte(b,27240,99) + buf_set_byte(b,27241,104) + buf_set_byte(b,27242,97) + buf_set_byte(b,27243,116) + buf_set_byte(b,27244,95) + buf_set_byte(b,27245,121) + buf_set_byte(b,27246,105) + buf_set_byte(b,27247,101) + buf_set_byte(b,27248,108) + buf_set_byte(b,27249,100) + buf_set_byte(b,27250,95) + buf_set_byte(b,27251,114) + buf_set_byte(b,27252,101) + buf_set_byte(b,27253,119) + buf_set_byte(b,27254,97) + buf_set_byte(b,27255,114) + buf_set_byte(b,27256,100) + buf_set_byte(b,27257,95) + buf_set_byte(b,27258,115) + buf_set_byte(b,27259,104) + buf_set_byte(b,27260,97) + buf_set_byte(b,27261,100) + buf_set_byte(b,27262,111) + buf_set_byte(b,27263,119) + buf_set_byte(b,27264,46) + buf_set_byte(b,27265,101) + buf_set_byte(b,27266,108) + buf_set_byte(b,27267,102) + buf_set_byte(b,27268,0) + wr64(b,27328,7) + wr64(b,27336,7) + wr64(b,27344,36) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_46(b:int) -> int =
  let z = buf_set_byte(b,27360,98) + buf_set_byte(b,27361,97) + buf_set_byte(b,27362,116) + buf_set_byte(b,27363,99) + buf_set_byte(b,27364,104) + buf_set_byte(b,27365,52) + buf_set_byte(b,27366,55) + buf_set_byte(b,27367,0) + buf_set_byte(b,27376,98) + buf_set_byte(b,27377,97) + buf_set_byte(b,27378,116) + buf_set_byte(b,27379,99) + buf_set_byte(b,27380,104) + buf_set_byte(b,27381,52) + buf_set_byte(b,27382,55) + buf_set_byte(b,27383,0) + buf_set_byte(b,27392,103) + buf_set_byte(b,27393,115) + buf_set_byte(b,27394,95) + buf_set_byte(b,27395,103) + buf_set_byte(b,27396,114) + buf_set_byte(b,27397,101) + buf_set_byte(b,27398,101) + buf_set_byte(b,27399,110) + buf_set_byte(b,27400,99) + buf_set_byte(b,27401,104) + buf_set_byte(b,27402,97) + buf_set_byte(b,27403,116) + buf_set_byte(b,27404,95) + buf_set_byte(b,27405,100) + buf_set_byte(b,27406,105) + buf_set_byte(b,27407,115) + buf_set_byte(b,27408,112) + buf_set_byte(b,27409,117) + buf_set_byte(b,27410,116) + buf_set_byte(b,27411,101) + buf_set_byte(b,27412,95) + buf_set_byte(b,27413,104) + buf_set_byte(b,27414,116) + buf_set_byte(b,27415,116) + buf_set_byte(b,27416,112) + buf_set_byte(b,27417,95) + buf_set_byte(b,27418,101) + buf_set_byte(b,27419,114) + buf_set_byte(b,27420,114) + buf_set_byte(b,27421,111) + buf_set_byte(b,27422,114) + buf_set_byte(b,27423,115) + buf_set_byte(b,27424,46) + buf_set_byte(b,27425,101) + buf_set_byte(b,27426,108) + buf_set_byte(b,27427,102) + buf_set_byte(b,27428,0) + wr64(b,27488,7) + wr64(b,27496,7) + wr64(b,27504,36) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_47(b:int) -> int =
  let z = buf_set_byte(b,27520,98) + buf_set_byte(b,27521,97) + buf_set_byte(b,27522,116) + buf_set_byte(b,27523,99) + buf_set_byte(b,27524,104) + buf_set_byte(b,27525,52) + buf_set_byte(b,27526,56) + buf_set_byte(b,27527,0) + buf_set_byte(b,27536,98) + buf_set_byte(b,27537,97) + buf_set_byte(b,27538,116) + buf_set_byte(b,27539,99) + buf_set_byte(b,27540,104) + buf_set_byte(b,27541,52) + buf_set_byte(b,27542,56) + buf_set_byte(b,27543,0) + buf_set_byte(b,27552,103) + buf_set_byte(b,27553,115) + buf_set_byte(b,27554,95) + buf_set_byte(b,27555,103) + buf_set_byte(b,27556,114) + buf_set_byte(b,27557,101) + buf_set_byte(b,27558,101) + buf_set_byte(b,27559,110) + buf_set_byte(b,27560,99) + buf_set_byte(b,27561,104) + buf_set_byte(b,27562,97) + buf_set_byte(b,27563,116) + buf_set_byte(b,27564,95) + buf_set_byte(b,27565,112) + buf_set_byte(b,27566,114) + buf_set_byte(b,27567,105) + buf_set_byte(b,27568,118) + buf_set_byte(b,27569,97) + buf_set_byte(b,27570,99) + buf_set_byte(b,27571,121) + buf_set_byte(b,27572,95) + buf_set_byte(b,27573,112) + buf_set_byte(b,27574,111) + buf_set_byte(b,27575,108) + buf_set_byte(b,27576,105) + buf_set_byte(b,27577,99) + buf_set_byte(b,27578,121) + buf_set_byte(b,27579,46) + buf_set_byte(b,27580,101) + buf_set_byte(b,27581,108) + buf_set_byte(b,27582,102) + buf_set_byte(b,27583,0) + wr64(b,27648,7) + wr64(b,27656,7) + wr64(b,27664,31) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_48(b:int) -> int =
  let z = buf_set_byte(b,27680,98) + buf_set_byte(b,27681,97) + buf_set_byte(b,27682,116) + buf_set_byte(b,27683,99) + buf_set_byte(b,27684,104) + buf_set_byte(b,27685,52) + buf_set_byte(b,27686,57) + buf_set_byte(b,27687,0) + buf_set_byte(b,27696,98) + buf_set_byte(b,27697,97) + buf_set_byte(b,27698,116) + buf_set_byte(b,27699,99) + buf_set_byte(b,27700,104) + buf_set_byte(b,27701,52) + buf_set_byte(b,27702,57) + buf_set_byte(b,27703,0) + buf_set_byte(b,27712,103) + buf_set_byte(b,27713,115) + buf_set_byte(b,27714,95) + buf_set_byte(b,27715,103) + buf_set_byte(b,27716,114) + buf_set_byte(b,27717,101) + buf_set_byte(b,27718,101) + buf_set_byte(b,27719,110) + buf_set_byte(b,27720,99) + buf_set_byte(b,27721,104) + buf_set_byte(b,27722,97) + buf_set_byte(b,27723,116) + buf_set_byte(b,27724,95) + buf_set_byte(b,27725,121) + buf_set_byte(b,27726,105) + buf_set_byte(b,27727,101) + buf_set_byte(b,27728,108) + buf_set_byte(b,27729,100) + buf_set_byte(b,27730,95) + buf_set_byte(b,27731,101) + buf_set_byte(b,27732,108) + buf_set_byte(b,27733,105) + buf_set_byte(b,27734,103) + buf_set_byte(b,27735,105) + buf_set_byte(b,27736,98) + buf_set_byte(b,27737,105) + buf_set_byte(b,27738,108) + buf_set_byte(b,27739,105) + buf_set_byte(b,27740,116) + buf_set_byte(b,27741,121) + buf_set_byte(b,27742,46) + buf_set_byte(b,27743,101) + buf_set_byte(b,27744,108) + buf_set_byte(b,27745,102) + buf_set_byte(b,27746,0) + wr64(b,27808,7) + wr64(b,27816,7) + wr64(b,27824,34) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_49(b:int) -> int =
  let z = buf_set_byte(b,27840,98) + buf_set_byte(b,27841,97) + buf_set_byte(b,27842,116) + buf_set_byte(b,27843,99) + buf_set_byte(b,27844,104) + buf_set_byte(b,27845,53) + buf_set_byte(b,27846,48) + buf_set_byte(b,27847,0) + buf_set_byte(b,27856,98) + buf_set_byte(b,27857,97) + buf_set_byte(b,27858,116) + buf_set_byte(b,27859,99) + buf_set_byte(b,27860,104) + buf_set_byte(b,27861,53) + buf_set_byte(b,27862,48) + buf_set_byte(b,27863,0) + buf_set_byte(b,27872,103) + buf_set_byte(b,27873,115) + buf_set_byte(b,27874,95) + buf_set_byte(b,27875,103) + buf_set_byte(b,27876,114) + buf_set_byte(b,27877,101) + buf_set_byte(b,27878,101) + buf_set_byte(b,27879,110) + buf_set_byte(b,27880,99) + buf_set_byte(b,27881,104) + buf_set_byte(b,27882,97) + buf_set_byte(b,27883,116) + buf_set_byte(b,27884,95) + buf_set_byte(b,27885,115) + buf_set_byte(b,27886,116) + buf_set_byte(b,27887,105) + buf_set_byte(b,27888,99) + buf_set_byte(b,27889,107) + buf_set_byte(b,27890,101) + buf_set_byte(b,27891,114) + buf_set_byte(b,27892,95) + buf_set_byte(b,27893,99) + buf_set_byte(b,27894,117) + buf_set_byte(b,27895,116) + buf_set_byte(b,27896,111) + buf_set_byte(b,27897,117) + buf_set_byte(b,27898,116) + buf_set_byte(b,27899,46) + buf_set_byte(b,27900,101) + buf_set_byte(b,27901,108) + buf_set_byte(b,27902,102) + buf_set_byte(b,27903,0) + wr64(b,27968,7) + wr64(b,27976,7) + wr64(b,27984,31) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_50(b:int) -> int =
  let z = buf_set_byte(b,28000,98) + buf_set_byte(b,28001,97) + buf_set_byte(b,28002,116) + buf_set_byte(b,28003,99) + buf_set_byte(b,28004,104) + buf_set_byte(b,28005,53) + buf_set_byte(b,28006,49) + buf_set_byte(b,28007,0) + buf_set_byte(b,28016,98) + buf_set_byte(b,28017,97) + buf_set_byte(b,28018,116) + buf_set_byte(b,28019,99) + buf_set_byte(b,28020,104) + buf_set_byte(b,28021,53) + buf_set_byte(b,28022,49) + buf_set_byte(b,28023,0) + buf_set_byte(b,28032,103) + buf_set_byte(b,28033,115) + buf_set_byte(b,28034,95) + buf_set_byte(b,28035,103) + buf_set_byte(b,28036,114) + buf_set_byte(b,28037,101) + buf_set_byte(b,28038,101) + buf_set_byte(b,28039,110) + buf_set_byte(b,28040,99) + buf_set_byte(b,28041,104) + buf_set_byte(b,28042,97) + buf_set_byte(b,28043,116) + buf_set_byte(b,28044,95) + buf_set_byte(b,28045,97) + buf_set_byte(b,28046,99) + buf_set_byte(b,28047,99) + buf_set_byte(b,28048,111) + buf_set_byte(b,28049,117) + buf_set_byte(b,28050,110) + buf_set_byte(b,28051,116) + buf_set_byte(b,28052,95) + buf_set_byte(b,28053,115) + buf_set_byte(b,28054,117) + buf_set_byte(b,28055,115) + buf_set_byte(b,28056,112) + buf_set_byte(b,28057,101) + buf_set_byte(b,28058,110) + buf_set_byte(b,28059,115) + buf_set_byte(b,28060,105) + buf_set_byte(b,28061,111) + buf_set_byte(b,28062,110) + buf_set_byte(b,28063,46) + buf_set_byte(b,28064,101) + buf_set_byte(b,28065,108) + buf_set_byte(b,28066,102) + buf_set_byte(b,28067,0) + wr64(b,28128,7) + wr64(b,28136,7) + wr64(b,28144,35) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_51(b:int) -> int =
  let z = buf_set_byte(b,28160,98) + buf_set_byte(b,28161,97) + buf_set_byte(b,28162,116) + buf_set_byte(b,28163,99) + buf_set_byte(b,28164,104) + buf_set_byte(b,28165,53) + buf_set_byte(b,28166,50) + buf_set_byte(b,28167,0) + buf_set_byte(b,28176,98) + buf_set_byte(b,28177,97) + buf_set_byte(b,28178,116) + buf_set_byte(b,28179,99) + buf_set_byte(b,28180,104) + buf_set_byte(b,28181,53) + buf_set_byte(b,28182,50) + buf_set_byte(b,28183,0) + buf_set_byte(b,28192,103) + buf_set_byte(b,28193,115) + buf_set_byte(b,28194,95) + buf_set_byte(b,28195,103) + buf_set_byte(b,28196,114) + buf_set_byte(b,28197,101) + buf_set_byte(b,28198,101) + buf_set_byte(b,28199,110) + buf_set_byte(b,28200,99) + buf_set_byte(b,28201,104) + buf_set_byte(b,28202,97) + buf_set_byte(b,28203,116) + buf_set_byte(b,28204,95) + buf_set_byte(b,28205,97) + buf_set_byte(b,28206,115) + buf_set_byte(b,28207,115) + buf_set_byte(b,28208,101) + buf_set_byte(b,28209,116) + buf_set_byte(b,28210,95) + buf_set_byte(b,28211,110) + buf_set_byte(b,28212,101) + buf_set_byte(b,28213,116) + buf_set_byte(b,28214,119) + buf_set_byte(b,28215,111) + buf_set_byte(b,28216,114) + buf_set_byte(b,28217,107) + buf_set_byte(b,28218,46) + buf_set_byte(b,28219,101) + buf_set_byte(b,28220,108) + buf_set_byte(b,28221,102) + buf_set_byte(b,28222,0) + wr64(b,28288,7) + wr64(b,28296,7) + wr64(b,28304,30) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_52(b:int) -> int =
  let z = buf_set_byte(b,28320,98) + buf_set_byte(b,28321,97) + buf_set_byte(b,28322,116) + buf_set_byte(b,28323,99) + buf_set_byte(b,28324,104) + buf_set_byte(b,28325,53) + buf_set_byte(b,28326,51) + buf_set_byte(b,28327,0) + buf_set_byte(b,28336,98) + buf_set_byte(b,28337,97) + buf_set_byte(b,28338,116) + buf_set_byte(b,28339,99) + buf_set_byte(b,28340,104) + buf_set_byte(b,28341,53) + buf_set_byte(b,28342,51) + buf_set_byte(b,28343,0) + buf_set_byte(b,28352,103) + buf_set_byte(b,28353,115) + buf_set_byte(b,28354,95) + buf_set_byte(b,28355,103) + buf_set_byte(b,28356,114) + buf_set_byte(b,28357,101) + buf_set_byte(b,28358,101) + buf_set_byte(b,28359,110) + buf_set_byte(b,28360,99) + buf_set_byte(b,28361,104) + buf_set_byte(b,28362,97) + buf_set_byte(b,28363,116) + buf_set_byte(b,28364,95) + buf_set_byte(b,28365,99) + buf_set_byte(b,28366,97) + buf_set_byte(b,28367,108) + buf_set_byte(b,28368,108) + buf_set_byte(b,28369,95) + buf_set_byte(b,28370,105) + buf_set_byte(b,28371,100) + buf_set_byte(b,28372,46) + buf_set_byte(b,28373,101) + buf_set_byte(b,28374,108) + buf_set_byte(b,28375,102) + buf_set_byte(b,28376,0) + wr64(b,28448,7) + wr64(b,28456,7) + wr64(b,28464,24) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_53(b:int) -> int =
  let z = buf_set_byte(b,28480,98) + buf_set_byte(b,28481,97) + buf_set_byte(b,28482,116) + buf_set_byte(b,28483,99) + buf_set_byte(b,28484,104) + buf_set_byte(b,28485,53) + buf_set_byte(b,28486,52) + buf_set_byte(b,28487,0) + buf_set_byte(b,28496,98) + buf_set_byte(b,28497,97) + buf_set_byte(b,28498,116) + buf_set_byte(b,28499,99) + buf_set_byte(b,28500,104) + buf_set_byte(b,28501,53) + buf_set_byte(b,28502,52) + buf_set_byte(b,28503,0) + buf_set_byte(b,28512,103) + buf_set_byte(b,28513,115) + buf_set_byte(b,28514,95) + buf_set_byte(b,28515,103) + buf_set_byte(b,28516,114) + buf_set_byte(b,28517,101) + buf_set_byte(b,28518,101) + buf_set_byte(b,28519,110) + buf_set_byte(b,28520,99) + buf_set_byte(b,28521,104) + buf_set_byte(b,28522,97) + buf_set_byte(b,28523,116) + buf_set_byte(b,28524,95) + buf_set_byte(b,28525,116) + buf_set_byte(b,28526,101) + buf_set_byte(b,28527,108) + buf_set_byte(b,28528,101) + buf_set_byte(b,28529,103) + buf_set_byte(b,28530,114) + buf_set_byte(b,28531,97) + buf_set_byte(b,28532,109) + buf_set_byte(b,28533,95) + buf_set_byte(b,28534,99) + buf_set_byte(b,28535,111) + buf_set_byte(b,28536,109) + buf_set_byte(b,28537,112) + buf_set_byte(b,28538,97) + buf_set_byte(b,28539,116) + buf_set_byte(b,28540,46) + buf_set_byte(b,28541,101) + buf_set_byte(b,28542,108) + buf_set_byte(b,28543,102) + buf_set_byte(b,28544,0) + wr64(b,28608,7) + wr64(b,28616,7) + wr64(b,28624,32) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_54(b:int) -> int =
  let z = buf_set_byte(b,28640,98) + buf_set_byte(b,28641,97) + buf_set_byte(b,28642,116) + buf_set_byte(b,28643,99) + buf_set_byte(b,28644,104) + buf_set_byte(b,28645,53) + buf_set_byte(b,28646,53) + buf_set_byte(b,28647,0) + buf_set_byte(b,28656,98) + buf_set_byte(b,28657,97) + buf_set_byte(b,28658,116) + buf_set_byte(b,28659,99) + buf_set_byte(b,28660,104) + buf_set_byte(b,28661,53) + buf_set_byte(b,28662,53) + buf_set_byte(b,28663,0) + buf_set_byte(b,28672,103) + buf_set_byte(b,28673,115) + buf_set_byte(b,28674,95) + buf_set_byte(b,28675,103) + buf_set_byte(b,28676,114) + buf_set_byte(b,28677,101) + buf_set_byte(b,28678,101) + buf_set_byte(b,28679,110) + buf_set_byte(b,28680,99) + buf_set_byte(b,28681,104) + buf_set_byte(b,28682,97) + buf_set_byte(b,28683,116) + buf_set_byte(b,28684,95) + buf_set_byte(b,28685,99) + buf_set_byte(b,28686,108) + buf_set_byte(b,28687,105) + buf_set_byte(b,28688,101) + buf_set_byte(b,28689,110) + buf_set_byte(b,28690,116) + buf_set_byte(b,28691,95) + buf_set_byte(b,28692,111) + buf_set_byte(b,28693,112) + buf_set_byte(b,28694,95) + buf_set_byte(b,28695,105) + buf_set_byte(b,28696,100) + buf_set_byte(b,28697,46) + buf_set_byte(b,28698,101) + buf_set_byte(b,28699,108) + buf_set_byte(b,28700,102) + buf_set_byte(b,28701,0) + wr64(b,28768,7) + wr64(b,28776,7) + wr64(b,28784,29) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_55(b:int) -> int =
  let z = buf_set_byte(b,28800,98) + buf_set_byte(b,28801,97) + buf_set_byte(b,28802,116) + buf_set_byte(b,28803,99) + buf_set_byte(b,28804,104) + buf_set_byte(b,28805,53) + buf_set_byte(b,28806,54) + buf_set_byte(b,28807,0) + buf_set_byte(b,28816,98) + buf_set_byte(b,28817,97) + buf_set_byte(b,28818,116) + buf_set_byte(b,28819,99) + buf_set_byte(b,28820,104) + buf_set_byte(b,28821,53) + buf_set_byte(b,28822,54) + buf_set_byte(b,28823,0) + buf_set_byte(b,28832,103) + buf_set_byte(b,28833,115) + buf_set_byte(b,28834,95) + buf_set_byte(b,28835,103) + buf_set_byte(b,28836,114) + buf_set_byte(b,28837,101) + buf_set_byte(b,28838,101) + buf_set_byte(b,28839,110) + buf_set_byte(b,28840,99) + buf_set_byte(b,28841,104) + buf_set_byte(b,28842,97) + buf_set_byte(b,28843,116) + buf_set_byte(b,28844,95) + buf_set_byte(b,28845,103) + buf_set_byte(b,28846,114) + buf_set_byte(b,28847,101) + buf_set_byte(b,28848,101) + buf_set_byte(b,28849,110) + buf_set_byte(b,28850,95) + buf_set_byte(b,28851,97) + buf_set_byte(b,28852,115) + buf_set_byte(b,28853,115) + buf_set_byte(b,28854,101) + buf_set_byte(b,28855,116) + buf_set_byte(b,28856,115) + buf_set_byte(b,28857,46) + buf_set_byte(b,28858,101) + buf_set_byte(b,28859,108) + buf_set_byte(b,28860,102) + buf_set_byte(b,28861,0) + wr64(b,28928,7) + wr64(b,28936,7) + wr64(b,28944,29) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_b_56(b:int) -> int =
  let z = buf_set_byte(b,28960,98) + buf_set_byte(b,28961,97) + buf_set_byte(b,28962,116) + buf_set_byte(b,28963,99) + buf_set_byte(b,28964,104) + buf_set_byte(b,28965,53) + buf_set_byte(b,28966,55) + buf_set_byte(b,28967,0) + buf_set_byte(b,28976,98) + buf_set_byte(b,28977,97) + buf_set_byte(b,28978,116) + buf_set_byte(b,28979,99) + buf_set_byte(b,28980,104) + buf_set_byte(b,28981,53) + buf_set_byte(b,28982,55) + buf_set_byte(b,28983,0) + buf_set_byte(b,28992,103) + buf_set_byte(b,28993,115) + buf_set_byte(b,28994,95) + buf_set_byte(b,28995,103) + buf_set_byte(b,28996,114) + buf_set_byte(b,28997,101) + buf_set_byte(b,28998,101) + buf_set_byte(b,28999,110) + buf_set_byte(b,29000,99) + buf_set_byte(b,29001,104) + buf_set_byte(b,29002,97) + buf_set_byte(b,29003,116) + buf_set_byte(b,29004,95) + buf_set_byte(b,29005,108) + buf_set_byte(b,29006,101) + buf_set_byte(b,29007,100) + buf_set_byte(b,29008,103) + buf_set_byte(b,29009,101) + buf_set_byte(b,29010,114) + buf_set_byte(b,29011,95) + buf_set_byte(b,29012,98) + buf_set_byte(b,29013,111) + buf_set_byte(b,29014,117) + buf_set_byte(b,29015,110) + buf_set_byte(b,29016,100) + buf_set_byte(b,29017,115) + buf_set_byte(b,29018,46) + buf_set_byte(b,29019,101) + buf_set_byte(b,29020,108) + buf_set_byte(b,29021,102) + buf_set_byte(b,29022,0) + wr64(b,29088,7) + wr64(b,29096,7) + wr64(b,29104,30) in
  z != 999999999 ? b : b;

effect(mmap)
fn init_batches(b:int) -> int =
  let b0 = init_b_0(b) in
  let b1 = init_b_1(b0) in
  let b2 = init_b_2(b1) in
  let b3 = init_b_3(b2) in
  let b4 = init_b_4(b3) in
  let b5 = init_b_5(b4) in
  let b6 = init_b_6(b5) in
  let b7 = init_b_7(b6) in
  let b8 = init_b_8(b7) in
  let b9 = init_b_9(b8) in
  let b10 = init_b_10(b9) in
  let b11 = init_b_11(b10) in
  let b12 = init_b_12(b11) in
  let b13 = init_b_13(b12) in
  let b14 = init_b_14(b13) in
  let b15 = init_b_15(b14) in
  let b16 = init_b_16(b15) in
  let b17 = init_b_17(b16) in
  let b18 = init_b_18(b17) in
  let b19 = init_b_19(b18) in
  let b20 = init_b_20(b19) in
  let b21 = init_b_21(b20) in
  let b22 = init_b_22(b21) in
  let b23 = init_b_23(b22) in
  let b24 = init_b_24(b23) in
  let b25 = init_b_25(b24) in
  let b26 = init_b_26(b25) in
  let b27 = init_b_27(b26) in
  let b28 = init_b_28(b27) in
  let b29 = init_b_29(b28) in
  let b30 = init_b_30(b29) in
  let b31 = init_b_31(b30) in
  let b32 = init_b_32(b31) in
  let b33 = init_b_33(b32) in
  let b34 = init_b_34(b33) in
  let b35 = init_b_35(b34) in
  let b36 = init_b_36(b35) in
  let b37 = init_b_37(b36) in
  let b38 = init_b_38(b37) in
  let b39 = init_b_39(b38) in
  let b40 = init_b_40(b39) in
  let b41 = init_b_41(b40) in
  let b42 = init_b_42(b41) in
  let b43 = init_b_43(b42) in
  let b44 = init_b_44(b43) in
  let b45 = init_b_45(b44) in
  let b46 = init_b_46(b45) in
  let b47 = init_b_47(b46) in
  let b48 = init_b_48(b47) in
  let b49 = init_b_49(b48) in
  let b50 = init_b_50(b49) in
  let b51 = init_b_51(b50) in
  let b52 = init_b_52(b51) in
  let b53 = init_b_53(b52) in
  let b54 = init_b_54(b53) in
  let b55 = init_b_55(b54) in
  init_b_56(b55);

effect(mmap)
fn init_default_root(b:int) -> int =
  let z = buf_set_byte(b,17000,47) + buf_set_byte(b,17001,115) + buf_set_byte(b,17002,114) + buf_set_byte(b,17003,118) + buf_set_byte(b,17004,47) + buf_set_byte(b,17005,112) + buf_set_byte(b,17006,114) + buf_set_byte(b,17007,111) + buf_set_byte(b,17008,106) + buf_set_byte(b,17009,101) + buf_set_byte(b,17010,99) + buf_set_byte(b,17011,116) + buf_set_byte(b,17012,115) + buf_set_byte(b,17013,47) + buf_set_byte(b,17014,103) + buf_set_byte(b,17015,115) + buf_set_byte(b,17016,45) + buf_set_byte(b,17017,99) + buf_set_byte(b,17018,111) + buf_set_byte(b,17019,100) + buf_set_byte(b,17020,101) + buf_set_byte(b,17021,47) + buf_set_byte(b,17022,105) + buf_set_byte(b,17023,110) + buf_set_byte(b,17024,116) + buf_set_byte(b,17025,101) + buf_set_byte(b,17026,103) + buf_set_byte(b,17027,114) + buf_set_byte(b,17028,97) + buf_set_byte(b,17029,116) + buf_set_byte(b,17030,105) + buf_set_byte(b,17031,111) + buf_set_byte(b,17032,110) + buf_set_byte(b,17033,47) + buf_set_byte(b,17034,103) + buf_set_byte(b,17035,114) + buf_set_byte(b,17036,101) + buf_set_byte(b,17037,101) + buf_set_byte(b,17038,110) + buf_set_byte(b,17039,99) + buf_set_byte(b,17040,104) + buf_set_byte(b,17041,97) + buf_set_byte(b,17042,116) + buf_set_byte(b,17043,45) + buf_set_byte(b,17044,122) + buf_set_byte(b,17045,101) + buf_set_byte(b,17046,114) + buf_set_byte(b,17047,111) + buf_set_byte(b,17048,45) + buf_set_byte(b,17049,108) + buf_set_byte(b,17050,105) + buf_set_byte(b,17051,98) + buf_set_byte(b,17052,99) + buf_set_byte(b,17053,0) + ss(b,240,53) in z != 999999999 ? b : b;

// --- Copy helpers ---
effect(mmap)
fn copy_b2b_step(b:int, i:int) -> int = buf_set_byte(b, sg(b,200)+i, buf_byte(b, sg(b,192)+i)) != 999999999 ? b : b;
effect(mmap)
fn copy_b2b(b:int, src:int, dst:int, n:int) -> int =
  let z = ss(b,192,src)+ss(b,200,dst) in z != 999999999 ? iterate(copy_b2b_step, n, b) : b;
effect(mmap)
fn eq_b2b_step(b:int, i:int) -> int =
  sg(b,232)==0 ? b : (buf_byte(b,sg(b,192)+i)==buf_byte(b,sg(b,200)+i) ? b : (ss(b,232,0)!=999999999?b:b));
effect(mmap)
fn eq_b2b(b:int, o1:int, o2:int, n:int) -> int =
  let z = ss(b,192,o1)+ss(b,200,o2)+ss(b,232,1) in sg(z!=999999999?iterate(eq_b2b_step,n,b):b,232);

// --- CLI helpers ---
fn eq_selftest(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==115 && cli_argv_byte(a,3)==101 &&
   cli_argv_byte(a,4)==108 && cli_argv_byte(a,5)==102 && cli_argv_byte(a,6)==116 && cli_argv_byte(a,7)==101 &&
   cli_argv_byte(a,8)==115 && cli_argv_byte(a,9)==116 && cli_argv_byte(a,10)==0) ? 1 : 0;
fn eq_verify(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==118 && cli_argv_byte(a,3)==101 &&
   cli_argv_byte(a,4)==114 && cli_argv_byte(a,5)==105 && cli_argv_byte(a,6)==102 && cli_argv_byte(a,7)==121 &&
   cli_argv_byte(a,8)==0) ? 1 : 0;
fn eq_root_flag(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==114 && cli_argv_byte(a,3)==111 &&
   cli_argv_byte(a,4)==111 && cli_argv_byte(a,5)==116 && cli_argv_byte(a,6)==0) ? 1 : 0;
effect(mmap)
fn copy_root_step(b:int, i:int) -> int =
  sg(b,32)!=0 ? b : (let c = cli_argv_byte(sg(b,216),i) in
   (buf_set_byte(b,17000+i,c)+(c==0?ss(b,32,1):ss(b,240,i+1)))!=999999999?b:b);
effect(mmap)
fn trav_root_step(b:int, i:int) -> int =
  sg(b,232)!=0 ? b :
  (let n = sg(b,240) in let c = buf_byte(b,17000+i) in let c1 = (i+1<n)?buf_byte(b,17000+i+1):0 in
   let po = (i==0||buf_byte(b,17000+i-1)==47)?1:0 in let no = (i+2>=n||buf_byte(b,17000+i+2)==47)?1:0 in
   (c==46&&c1==46&&po==1&&no==1) ? (ss(b,232,1)!=999999999?b:b) : b);

// --- Path builders ---
effect(mmap)
fn build_paths(b:int, idx:int) -> int =
  let base = 20000 + idx * 160 in
  let rlen = sg(b,240) in let slen = rd64(b,base+136) in let elen = rd64(b,base+144) in
  (rlen + slen + elen + 16 >= 512) ? 0 :
  (let b1 = copy_b2b(b, 17000, 14000, rlen) in
   let dp = slen == 0 ? (14000 + rlen) :
     (let p0 = buf_byte(b1,14000+rlen-1)==47 ? (14000+rlen) : (buf_set_byte(b1,14000+rlen,47)>=0?(14000+rlen+1):14000) in
      let b1s = copy_b2b(b1, base+16, p0, slen) in b1s != 999999999 ? (p0 + slen) : (p0 + slen)) in
   let z1 = buf_set_byte(b1,dp,0) + ss(b1,224,dp-14000) in
   let dl = dp - 14000 in
   let b2 = z1 != 999999999 ? copy_b2b(b1, 14000, 14512, dl) : b1 in
   let sp = buf_byte(b2,14512+dl-1)==47 ? (14512+dl) : (buf_set_byte(b2,14512+dl,47)>=0?(14512+dl+1):14512) in
   let z2 = buf_set_byte(b2,sp,83)+buf_set_byte(b2,sp+1,72)+buf_set_byte(b2,sp+2,65)+buf_set_byte(b2,sp+3,50)+
            buf_set_byte(b2,sp+4,53)+buf_set_byte(b2,sp+5,54)+buf_set_byte(b2,sp+6,83)+buf_set_byte(b2,sp+7,85)+
            buf_set_byte(b2,sp+8,77)+buf_set_byte(b2,sp+9,83)+buf_set_byte(b2,sp+10,0) in
   let b3 = z2 != 999999999 ? copy_b2b(b2, 14000, 15024, dl) : b2 in
   let ep = buf_byte(b3,15024+dl-1)==47 ? (15024+dl) : (buf_set_byte(b3,15024+dl,47)>=0?(15024+dl+1):15024) in
   let b4 = copy_b2b(b3, base+32, ep, elen) in
   buf_set_byte(b4, ep+elen, 0) >= 0 ? 1 : 1);

effect(mmap)
fn join_dir_fname(b:int, flen:int) -> int =
  let dl = sg(b,224) in (dl + flen + 2 >= 512) ? 0 :
  (let b1 = copy_b2b(b, 14000, 15536, dl) in
   let fp = buf_byte(b1,15536+dl-1)==47 ? (15536+dl) : (buf_set_byte(b1,15536+dl,47)>=0?(15536+dl+1):15536) in
   let b2 = copy_b2b(b1, 16048, fp, flen) in
   buf_set_byte(b2, fp+flen, 0) >= 0 ? 1 : 1);

// --- Read helpers ---
effect(mmap, read)
fn read_sum_step(b:int, _i:int) -> int =
  sg(b,184)!=0 ? b : (let tot = sg(b,136) in tot >= 8191 ? (ss(b,184,3)!=999999999?b:b) :
   (let r = sys_read(sg(b,176), b+72000+tot, 8191-tot) in
    r<0 ? (ss(b,184,2)!=999999999?b:b) : r==0 ? (ss(b,184,1)!=999999999?b:b) : (ss(b,136,tot+r)!=999999999?b:b)));
effect(mmap, read)
fn read_file_step(b:int, _i:int) -> int =
  sg(b,184)!=0 ? b : (let tot = sg(b,168) in tot >= 2097152 ? (ss(b,184,3)!=999999999?b:b) :
   (let r = sys_read(sg(b,176), b+81920+tot, 2097152-tot) in
    r<0 ? (ss(b,184,2)!=999999999?b:b) : r==0 ? (ss(b,184,1)!=999999999?b:b) : (ss(b,168,tot+r)!=999999999?b:b)));

// --- ELF64 check (in-memory) ---
effect(mmap)
fn elf_ph_step(b:int, i:int) -> int =
  sg(b,264)!=0 ? b :
  (let pt = rd32(b, 81920 + sg(b,288) + i * sg(b,296)) in
   pt == 3 ? (ss(b,264,17)!=999999999?b:b) : pt == 2 ? (ss(b,264,18)!=999999999?b:b) : b);
effect(mmap)
fn elf_sh_step(b:int, i:int) -> int =
  sg(b,264)!=0 ? b :
  (rd32(b, 81920 + sg(b,312) + i * sg(b,320) + 4) == 6 ? (ss(b,264,19)!=999999999?b:b) : b);

effect(mmap, openat, read, close)
fn check_elf(b:int) -> int =
  let fd = sys_openat(0-100, b+15024, 131072, 0) in
  fd < 0 ? 12 :
  (let z = ss(b,176,fd)+ss(b,168,0)+ss(b,184,0)+ss(b,264,0) in
   let b1 = z != 999999999 ? iterate(read_file_step, 1024, b) : b in
   let cl = sys_close(fd) in
   let fsz = sg(b1,168) in
   (cl < (0-1000) || sg(b1,184) == 2 || fsz < 64) ? 13 :
   (buf_byte(b1,81920)!=127||buf_byte(b1,81921)!=69||buf_byte(b1,81922)!=76||buf_byte(b1,81923)!=70) ? 14 :
   (buf_byte(b1,81924)!=2||buf_byte(b1,81925)!=1) ? 15 :
   rd16(b1,81938)!=62 ? 16 :
   (let z2 = ss(b1,288,rd64(b1,81952))+ss(b1,312,rd64(b1,81960))+ss(b1,296,rd16(b1,81974))+
             ss(b1,304,rd16(b1,81976))+ss(b1,320,rd16(b1,81978))+ss(b1,328,rd16(b1,81980)) in
    let b2 = z2 != 999999999 ? iterate(elf_ph_step, sg(b1,304), b1) : b1 in
    sg(b2,264)!=0 ? sg(b2,264) :
    (let b3 = sg(b2,328)>0 ? iterate(elf_sh_step, sg(b2,328), b2) : b2 in
     sg(b3,264))));

// --- Child selftest ---
effect(mmap)
fn init_child_strs(b:int) -> int =
  let z =
    buf_set_byte(b,16816,47)+buf_set_byte(b,16817,100)+buf_set_byte(b,16818,101)+buf_set_byte(b,16819,118)+
    buf_set_byte(b,16820,47)+buf_set_byte(b,16821,110)+buf_set_byte(b,16822,117)+buf_set_byte(b,16823,108)+
    buf_set_byte(b,16824,108)+buf_set_byte(b,16825,0)+
    buf_set_byte(b,16848,45)+buf_set_byte(b,16849,45)+buf_set_byte(b,16850,115)+buf_set_byte(b,16851,101)+
    buf_set_byte(b,16852,108)+buf_set_byte(b,16853,102)+buf_set_byte(b,16854,116)+buf_set_byte(b,16855,101)+
    buf_set_byte(b,16856,115)+buf_set_byte(b,16857,116)+buf_set_byte(b,16858,0)+
    wr64(b,16880,b+15024)+wr64(b,16888,b+16848)+wr64(b,16896,0)+wr64(b,16912,0)+wr64(b,16928,0) in
  z != 999999999 ? b : b;
effect(mmap, openat, dup2, close, fork, execve, wait4)
fn run_child(b:int) -> int =
  let b0 = init_child_strs(b) in
  let pid = sys_fork() in
  pid < 0 ? 0 :
  pid == 0 ?
    (let dn = sys_openat(0-100, b0+16816, 1, 0) in
     let d1 = dn >= 0 ? sys_dup2(dn, 1) : 0 in
     let d2 = dn >= 0 ? sys_dup2(dn, 2) : 0 in
     let dc = dn > 2 ? sys_close(dn) : 0 in
     let ex = (d1+d2+dc) >= (0-1000) ? sys_execve(b0+15024, b0+16880, b0+16912) : 0 in
     ex >= (0-1000000) ? 127 : 127) :
    (let w = sys_wait4(pid, b0+16928, 0, 0) in
     let st = rd32(b0, 16928) in
     (w == pid && (st & 127) == 0 && ((st >> 8) & 255) == 0) ? 1 : 0);

// --- SHA256SUMS line checker ---
effect(mmap)
fn scan_eol_step(b:int, _i:int) -> int =
  let p = sg(b,152) in (p < sg(b,136) && buf_byte(b,72000+p) != 10 && buf_byte(b,72000+p) != 13) ? (ss(b,152,p+1)!=999999999?b:b) : b;
effect(mmap)
fn skip_eol_step(b:int, _i:int) -> int =
  let p = sg(b,144) in (p < sg(b,136) && (buf_byte(b,72000+p) == 10 || buf_byte(b,72000+p) == 13)) ? (ss(b,144,p+1)!=999999999?b:b) : b;

effect(mmap, openat, read, close)
fn sha_line_step(b:int, _i:int) -> int =
  (sg(b,264)!=0 || sg(b,144)>=sg(b,136)) ? b :
  (let p0 = sg(b,144) in
   let b1 = ss(b,152,p0)!=999999999 ? iterate(scan_eol_step, 512, b) : b in
   let e0 = sg(b1,152) in
   let b2 = ss(b1,144,e0)!=999999999 ? iterate(skip_eol_step, 8, b1) : b1 in
   let llen = e0 - p0 in
   llen == 0 ? b2 :
   llen < 67 ? (ss(b2,264,5)!=999999999?b2:b2) :
   parse_hex32_lo(b2, 72000+p0) == 0 ? (ss(b2,264,6)!=999999999?b2:b2) :
   (buf_byte(b2,72000+p0+64)!=32 || (buf_byte(b2,72000+p0+65)!=32 && buf_byte(b2,72000+p0+65)!=42)) ? (ss(b2,264,7)!=999999999?b2:b2) :
   (let flen = llen - 66 in
    (flen==0 || flen>=256) ? (ss(b2,264,8)!=999999999?b2:b2) :
    (let b3 = copy_b2b(b2, 72000+p0+66, 16048, flen) in
     join_dir_fname(b3, flen) == 0 ? (ss(b3,264,1)!=999999999?b3:b3) :
     (let fd = sys_openat(0-100, b3+15536, 131072, 0) in
      fd < 0 ? (ss(b3,264,9)!=999999999?b3:b3) :
      (let z = ss(b3,176,fd)+ss(b3,168,0)+ss(b3,184,0) in
       let b4 = z!=999999999 ? iterate(read_file_step, 1024, b3) : b3 in
       let cl = sys_close(fd) in
       (cl<(0-1000) || sg(b4,184)==2) ? (ss(b4,264,9)!=999999999?b4:b4) :
       (let b5 = sha256_buf_raw(b4, 81920, sg(b4,168)) in
        ct_eq32(b5) == 0 ? (ss(b5,264,10)!=999999999?b5:b5) :
        (let base = 20000 + sg(b5,336)*160 in
         let elen = rd64(b5, base+144) in
         let st = (flen == elen && eq_b2b(b5, 16048, base+32, elen) == 1) ? 1 : sg(b5,248) in
         (ss(b5,248,st)+ss(b5,256,sg(b5,256)+1))!=999999999?b5:b5)))))));

effect(mmap, openat, read, close, dup2, fork, execve, wait4)
fn verify_batch_step(b:int, idx:int) -> int =
  let z0 = ss(b,336,idx)+ss(b,264,0)+ss(b,248,0)+ss(b,256,0) in
  let b0 = z0!=999999999 ? b : b in
  let e1 = build_paths(b0, idx) == 0 ? 1 : 0 in
  let e2 = e1 != 0 ? e1 :
    (let fd = sys_openat(0-100, b0+14512, 131072, 0) in
     fd < 0 ? 2 :
     (let z = ss(b0,176,fd)+ss(b0,136,0)+ss(b0,184,0) in
      let b1 = z!=999999999 ? iterate(read_sum_step, 32, b0) : b0 in
      let cl = sys_close(fd) in
      (cl<(0-1000) || sg(b1,184)==3) ? 3 :
      sg(b1,184)==2 ? 4 :
      (let b2 = ss(b1,144,0)!=999999999 ? iterate(sha_line_step, 128, b1) : b1 in
       sg(b2,264)!=0 ? sg(b2,264) :
       (sg(b2,256)==0 || sg(b2,248)==0) ? 11 :
       (let ec = check_elf(b2) in ec != 0 ? ec : (run_child(b2) == 1 ? 0 : 20))))) in
  e2 == 0 ?
    ((ss(b0,104,sg(b0,104)+1)+ss(b0,112,sg(b0,112)+sg(b0,256)))!=999999999?b0:b0) :
    (sg(b0,128)==0 ? ((ss(b0,120,idx)+ss(b0,128,e2))!=999999999?b0:b0) : b0);

effect(mmap, write)
fn run_selftest(b:int) -> int =
  let z = buf_set_byte(b,81920,97)+buf_set_byte(b,81921,98)+buf_set_byte(b,81922,99) in
  let b1 = z!=999999999 ? sha256_buf_raw(b, 81920, 3) : b in
  let ok_sha = (buf_byte(b1,13056)==186 && buf_byte(b1,13057)==120 && buf_byte(b1,13058)==22 && buf_byte(b1,13059)==191) ? 1 : 0 in
  let p = ok_sha + 3 in
  flush_exit(o_st_end(out_u64(o_st_pre(b1), p)), p == 4 ? 0 : 1);

effect(mmap, openat, read, close, dup2, fork, execve, wait4, write)
fn verify_all(b:int) -> int =
  let b0 = init_batches(b) in
  let z = ss(b0,104,0)+ss(b0,112,0)+ss(b0,120,0)+ss(b0,128,0) in
  let b1 = z!=999999999 ? iterate(verify_batch_step, 57, b0) : b0 in
  sg(b1,104) == 57 ?
    flush_exit(o_pass_end(out_u64(o_pass_pre(b1), sg(b1,112))), 0) :
    (let fbase = 20000 + sg(b1,120)*160 in
     let flen = rd64(b1, fbase+128) in
     flush_exit(o_fail_end(out_err_reason(out_ch(out_buf(o_fail_mid(out_u64(o_fail_pre(b1), sg(b1,104))), fbase, flen), 58), sg(b1,128))), 1));

effect(mmap, openat, read, close, dup2, fork, execve, wait4, write)
fn main() -> int =
  let b = sys_mmap_rw(2359296) in
  let ac = cli_argc() in
  ac < 2 ? flush_exit(o_usage(b), 2) :
  eq_selftest(1) == 1 ? run_selftest(b) :
  eq_verify(1) == 1 ?
    (ac == 2 ? verify_all(init_default_root(b)) :
     (ac == 4 && eq_root_flag(2) == 1) ?
       (let z = ss(b,216,3)+ss(b,32,0)+ss(b,240,0) in
        let b1 = z!=999999999 ? iterate(copy_root_step, 500, b) : b in
        let b2 = ss(b1,232,0)!=999999999 ? iterate(trav_root_step, sg(b1,240), b1) : b1 in
        (sg(b2,240)==0 || sg(b2,232)==1) ? flush_exit(o_trav(b2), 2) : verify_all(b2)) :
     flush_exit(o_inval(b), 2)) :
  flush_exit(o_inval(b), 2);
