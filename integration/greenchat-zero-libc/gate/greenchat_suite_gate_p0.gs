// Split module 0 of greenchat_suite_gate.gs (Contour 5, <60KB)
// Compile entry with: --dep greenchat_suite_gate_p0.gs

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

fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));

fn rd64(b:int, off:int) -> int =
  iterate(rd64_step, 8, 0, b, off);
fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);
fn rd16(b:int, off:int) -> int = buf_byte(b, off) | (buf_byte(b, off + 1) << 8);
fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  acc + buf_set_byte(b, off + i, (v >> (i << 3)) & 255);

fn wr64(b:int, off:int, v:int) -> int =
  iterate(wr64_step, 8, 0, b, off, v);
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
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
effect(mmap)
fn sha256_copy_raw_step(b:int, i:int) -> int =
  buf_set_byte(b, 13056 + i, buf_byte(b, 18432 + i)) != 999999999 ? b : b;

effect(mmap)
fn sha256_buf_raw(b:int, src:int, len:int) -> int =
  let c = b + 18432 in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c + (_i & 0), b + src, len) in
  let _f = s256_final_hex(c + (_u & 0)) in
  let b1 = b + (_f & 0) in
  iterate(sha256_copy_raw_step, 32, b1);

fn hex_val_lo(c:int) -> int = (c>=48 && c<=57) ? (c-48) : (c>=97 && c<=102) ? (c-87) : (0-1);
effect(mmap)
fn parse_hex32_lo_step(b:int, i:int) -> int =
  sg(b,232)==0 ? b :
  (let o = sg(b,192)+i*2 in let hi = hex_val_lo(buf_byte(b,o)) in let lo = hex_val_lo(buf_byte(b,o+1)) in
   (hi<0 || lo<0) ? (ss(b,232,0)!=999999999?b:b) : (buf_set_byte(b,13088+i,(hi<<4)|lo)!=999999999?b:b));
effect(mmap)
fn parse_hex32_lo(b:int, src:int) -> int =
  let z = ss(b,192,src)+ss(b,232,1) in sg(iterate(parse_hex32_lo_step,32,b),232);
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
  b;

effect(mmap)
fn init_b_1(b:int) -> int =
  let z = buf_set_byte(b,20160,98) + buf_set_byte(b,20161,97) + buf_set_byte(b,20162,116) + buf_set_byte(b,20163,99) + buf_set_byte(b,20164,104) + buf_set_byte(b,20165,50) + buf_set_byte(b,20166,0) + buf_set_byte(b,20176,98) + buf_set_byte(b,20177,97) + buf_set_byte(b,20178,116) + buf_set_byte(b,20179,99) + buf_set_byte(b,20180,104) + buf_set_byte(b,20181,50) + buf_set_byte(b,20182,0) + buf_set_byte(b,20192,103) + buf_set_byte(b,20193,115) + buf_set_byte(b,20194,95) + buf_set_byte(b,20195,103) + buf_set_byte(b,20196,114) + buf_set_byte(b,20197,101) + buf_set_byte(b,20198,101) + buf_set_byte(b,20199,110) + buf_set_byte(b,20200,99) + buf_set_byte(b,20201,104) + buf_set_byte(b,20202,97) + buf_set_byte(b,20203,116) + buf_set_byte(b,20204,95) + buf_set_byte(b,20205,112) + buf_set_byte(b,20206,117) + buf_set_byte(b,20207,114) + buf_set_byte(b,20208,99) + buf_set_byte(b,20209,104) + buf_set_byte(b,20210,97) + buf_set_byte(b,20211,115) + buf_set_byte(b,20212,101) + buf_set_byte(b,20213,95) + buf_set_byte(b,20214,114) + buf_set_byte(b,20215,111) + buf_set_byte(b,20216,117) + buf_set_byte(b,20217,116) + buf_set_byte(b,20218,101) + buf_set_byte(b,20219,114) + buf_set_byte(b,20220,46) + buf_set_byte(b,20221,101) + buf_set_byte(b,20222,108) + buf_set_byte(b,20223,102) + buf_set_byte(b,20224,0) + wr64(b,20288,6) + wr64(b,20296,6) + wr64(b,20304,32) in
  b;

effect(mmap)
fn init_b_2(b:int) -> int =
  let z = buf_set_byte(b,20320,98) + buf_set_byte(b,20321,97) + buf_set_byte(b,20322,116) + buf_set_byte(b,20323,99) + buf_set_byte(b,20324,104) + buf_set_byte(b,20325,51) + buf_set_byte(b,20326,0) + buf_set_byte(b,20336,98) + buf_set_byte(b,20337,97) + buf_set_byte(b,20338,116) + buf_set_byte(b,20339,99) + buf_set_byte(b,20340,104) + buf_set_byte(b,20341,51) + buf_set_byte(b,20342,0) + buf_set_byte(b,20352,103) + buf_set_byte(b,20353,115) + buf_set_byte(b,20354,95) + buf_set_byte(b,20355,103) + buf_set_byte(b,20356,114) + buf_set_byte(b,20357,101) + buf_set_byte(b,20358,101) + buf_set_byte(b,20359,110) + buf_set_byte(b,20360,99) + buf_set_byte(b,20361,104) + buf_set_byte(b,20362,97) + buf_set_byte(b,20363,116) + buf_set_byte(b,20364,95) + buf_set_byte(b,20365,103) + buf_set_byte(b,20366,117) + buf_set_byte(b,20367,115) + buf_set_byte(b,20368,100) + buf_set_byte(b,20369,95) + buf_set_byte(b,20370,114) + buf_set_byte(b,20371,105) + buf_set_byte(b,20372,115) + buf_set_byte(b,20373,107) + buf_set_byte(b,20374,46) + buf_set_byte(b,20375,101) + buf_set_byte(b,20376,108) + buf_set_byte(b,20377,102) + buf_set_byte(b,20378,0) + wr64(b,20448,6) + wr64(b,20456,6) + wr64(b,20464,26) in
  b;

effect(mmap)
fn init_b_3(b:int) -> int =
  let z = buf_set_byte(b,20480,98) + buf_set_byte(b,20481,97) + buf_set_byte(b,20482,116) + buf_set_byte(b,20483,99) + buf_set_byte(b,20484,104) + buf_set_byte(b,20485,52) + buf_set_byte(b,20486,0) + buf_set_byte(b,20496,98) + buf_set_byte(b,20497,97) + buf_set_byte(b,20498,116) + buf_set_byte(b,20499,99) + buf_set_byte(b,20500,104) + buf_set_byte(b,20501,52) + buf_set_byte(b,20502,0) + buf_set_byte(b,20512,103) + buf_set_byte(b,20513,115) + buf_set_byte(b,20514,95) + buf_set_byte(b,20515,103) + buf_set_byte(b,20516,114) + buf_set_byte(b,20517,101) + buf_set_byte(b,20518,101) + buf_set_byte(b,20519,110) + buf_set_byte(b,20520,99) + buf_set_byte(b,20521,104) + buf_set_byte(b,20522,97) + buf_set_byte(b,20523,116) + buf_set_byte(b,20524,95) + buf_set_byte(b,20525,99) + buf_set_byte(b,20526,97) + buf_set_byte(b,20527,112) + buf_set_byte(b,20528,105) + buf_set_byte(b,20529,116) + buf_set_byte(b,20530,97) + buf_set_byte(b,20531,108) + buf_set_byte(b,20532,95) + buf_set_byte(b,20533,114) + buf_set_byte(b,20534,105) + buf_set_byte(b,20535,115) + buf_set_byte(b,20536,107) + buf_set_byte(b,20537,95) + buf_set_byte(b,20538,103) + buf_set_byte(b,20539,97) + buf_set_byte(b,20540,116) + buf_set_byte(b,20541,101) + buf_set_byte(b,20542,115) + buf_set_byte(b,20543,46) + buf_set_byte(b,20544,101) + buf_set_byte(b,20545,108) + buf_set_byte(b,20546,102) + buf_set_byte(b,20547,0) + wr64(b,20608,6) + wr64(b,20616,6) + wr64(b,20624,35) in
  b;

effect(mmap)
fn init_b_4(b:int) -> int =
  let z = buf_set_byte(b,20640,98) + buf_set_byte(b,20641,97) + buf_set_byte(b,20642,116) + buf_set_byte(b,20643,99) + buf_set_byte(b,20644,104) + buf_set_byte(b,20645,53) + buf_set_byte(b,20646,0) + buf_set_byte(b,20656,98) + buf_set_byte(b,20657,97) + buf_set_byte(b,20658,116) + buf_set_byte(b,20659,99) + buf_set_byte(b,20660,104) + buf_set_byte(b,20661,53) + buf_set_byte(b,20662,0) + buf_set_byte(b,20672,103) + buf_set_byte(b,20673,115) + buf_set_byte(b,20674,95) + buf_set_byte(b,20675,103) + buf_set_byte(b,20676,114) + buf_set_byte(b,20677,101) + buf_set_byte(b,20678,101) + buf_set_byte(b,20679,110) + buf_set_byte(b,20680,99) + buf_set_byte(b,20681,104) + buf_set_byte(b,20682,97) + buf_set_byte(b,20683,116) + buf_set_byte(b,20684,95) + buf_set_byte(b,20685,99) + buf_set_byte(b,20686,97) + buf_set_byte(b,20687,112) + buf_set_byte(b,20688,105) + buf_set_byte(b,20689,116) + buf_set_byte(b,20690,97) + buf_set_byte(b,20691,108) + buf_set_byte(b,20692,95) + buf_set_byte(b,20693,108) + buf_set_byte(b,20694,105) + buf_set_byte(b,20695,113) + buf_set_byte(b,20696,117) + buf_set_byte(b,20697,105) + buf_set_byte(b,20698,100) + buf_set_byte(b,20699,105) + buf_set_byte(b,20700,116) + buf_set_byte(b,20701,121) + buf_set_byte(b,20702,95) + buf_set_byte(b,20703,115) + buf_set_byte(b,20704,116) + buf_set_byte(b,20705,114) + buf_set_byte(b,20706,101) + buf_set_byte(b,20707,115) + buf_set_byte(b,20708,115) + buf_set_byte(b,20709,46) + buf_set_byte(b,20710,101) + buf_set_byte(b,20711,108) + buf_set_byte(b,20712,102) + buf_set_byte(b,20713,0) + wr64(b,20768,6) + wr64(b,20776,6) + wr64(b,20784,41) in
  b;

effect(mmap)
fn init_b_5(b:int) -> int =
  let z = buf_set_byte(b,20800,98) + buf_set_byte(b,20801,97) + buf_set_byte(b,20802,116) + buf_set_byte(b,20803,99) + buf_set_byte(b,20804,104) + buf_set_byte(b,20805,54) + buf_set_byte(b,20806,0) + buf_set_byte(b,20816,98) + buf_set_byte(b,20817,97) + buf_set_byte(b,20818,116) + buf_set_byte(b,20819,99) + buf_set_byte(b,20820,104) + buf_set_byte(b,20821,54) + buf_set_byte(b,20822,0) + buf_set_byte(b,20832,103) + buf_set_byte(b,20833,115) + buf_set_byte(b,20834,95) + buf_set_byte(b,20835,103) + buf_set_byte(b,20836,114) + buf_set_byte(b,20837,101) + buf_set_byte(b,20838,101) + buf_set_byte(b,20839,110) + buf_set_byte(b,20840,99) + buf_set_byte(b,20841,104) + buf_set_byte(b,20842,97) + buf_set_byte(b,20843,116) + buf_set_byte(b,20844,95) + buf_set_byte(b,20845,100) + buf_set_byte(b,20846,105) + buf_set_byte(b,20847,115) + buf_set_byte(b,20848,112) + buf_set_byte(b,20849,117) + buf_set_byte(b,20850,116) + buf_set_byte(b,20851,101) + buf_set_byte(b,20852,95) + buf_set_byte(b,20853,114) + buf_set_byte(b,20854,117) + buf_set_byte(b,20855,108) + buf_set_byte(b,20856,101) + buf_set_byte(b,20857,115) + buf_set_byte(b,20858,46) + buf_set_byte(b,20859,101) + buf_set_byte(b,20860,108) + buf_set_byte(b,20861,102) + buf_set_byte(b,20862,0) + wr64(b,20928,6) + wr64(b,20936,6) + wr64(b,20944,30) in
  b;

effect(mmap)
fn init_b_6(b:int) -> int =
  let z = buf_set_byte(b,20960,98) + buf_set_byte(b,20961,97) + buf_set_byte(b,20962,116) + buf_set_byte(b,20963,99) + buf_set_byte(b,20964,104) + buf_set_byte(b,20965,55) + buf_set_byte(b,20966,0) + buf_set_byte(b,20976,98) + buf_set_byte(b,20977,97) + buf_set_byte(b,20978,116) + buf_set_byte(b,20979,99) + buf_set_byte(b,20980,104) + buf_set_byte(b,20981,55) + buf_set_byte(b,20982,0) + buf_set_byte(b,20992,103) + buf_set_byte(b,20993,115) + buf_set_byte(b,20994,95) + buf_set_byte(b,20995,103) + buf_set_byte(b,20996,114) + buf_set_byte(b,20997,101) + buf_set_byte(b,20998,101) + buf_set_byte(b,20999,110) + buf_set_byte(b,21000,99) + buf_set_byte(b,21001,104) + buf_set_byte(b,21002,97) + buf_set_byte(b,21003,116) + buf_set_byte(b,21004,95) + buf_set_byte(b,21005,101) + buf_set_byte(b,21006,120) + buf_set_byte(b,21007,116) + buf_set_byte(b,21008,101) + buf_set_byte(b,21009,114) + buf_set_byte(b,21010,110) + buf_set_byte(b,21011,97) + buf_set_byte(b,21012,108) + buf_set_byte(b,21013,95) + buf_set_byte(b,21014,109) + buf_set_byte(b,21015,97) + buf_set_byte(b,21016,114) + buf_set_byte(b,21017,107) + buf_set_byte(b,21018,101) + buf_set_byte(b,21019,116) + buf_set_byte(b,21020,95) + buf_set_byte(b,21021,101) + buf_set_byte(b,21022,120) + buf_set_byte(b,21023,112) + buf_set_byte(b,21024,111) + buf_set_byte(b,21025,115) + buf_set_byte(b,21026,117) + buf_set_byte(b,21027,114) + buf_set_byte(b,21028,101) + buf_set_byte(b,21029,95) + buf_set_byte(b,21030,112) + buf_set_byte(b,21031,111) + buf_set_byte(b,21032,108) + buf_set_byte(b,21033,105) + buf_set_byte(b,21034,99) + buf_set_byte(b,21035,121) + buf_set_byte(b,21036,46) + buf_set_byte(b,21037,101) + buf_set_byte(b,21038,108) + buf_set_byte(b,21039,102) + buf_set_byte(b,21040,0) + wr64(b,21088,6) + wr64(b,21096,6) + wr64(b,21104,48) in
  b;

effect(mmap)
fn init_b_7(b:int) -> int =
  let z = buf_set_byte(b,21120,98) + buf_set_byte(b,21121,97) + buf_set_byte(b,21122,116) + buf_set_byte(b,21123,99) + buf_set_byte(b,21124,104) + buf_set_byte(b,21125,56) + buf_set_byte(b,21126,0) + buf_set_byte(b,21136,98) + buf_set_byte(b,21137,97) + buf_set_byte(b,21138,116) + buf_set_byte(b,21139,99) + buf_set_byte(b,21140,104) + buf_set_byte(b,21141,56) + buf_set_byte(b,21142,0) + buf_set_byte(b,21152,103) + buf_set_byte(b,21153,115) + buf_set_byte(b,21154,95) + buf_set_byte(b,21155,103) + buf_set_byte(b,21156,114) + buf_set_byte(b,21157,101) + buf_set_byte(b,21158,101) + buf_set_byte(b,21159,110) + buf_set_byte(b,21160,99) + buf_set_byte(b,21161,104) + buf_set_byte(b,21162,97) + buf_set_byte(b,21163,116) + buf_set_byte(b,21164,95) + buf_set_byte(b,21165,100) + buf_set_byte(b,21166,101) + buf_set_byte(b,21167,120) + buf_set_byte(b,21168,95) + buf_set_byte(b,21169,115) + buf_set_byte(b,21170,112) + buf_set_byte(b,21171,111) + buf_set_byte(b,21172,116) + buf_set_byte(b,21173,95) + buf_set_byte(b,21174,101) + buf_set_byte(b,21175,99) + buf_set_byte(b,21176,111) + buf_set_byte(b,21177,110) + buf_set_byte(b,21178,111) + buf_set_byte(b,21179,109) + buf_set_byte(b,21180,105) + buf_set_byte(b,21181,99) + buf_set_byte(b,21182,115) + buf_set_byte(b,21183,46) + buf_set_byte(b,21184,101) + buf_set_byte(b,21185,108) + buf_set_byte(b,21186,102) + buf_set_byte(b,21187,0) + wr64(b,21248,6) + wr64(b,21256,6) + wr64(b,21264,35) in
  b;

effect(mmap)
fn init_b_8(b:int) -> int =
  let z = buf_set_byte(b,21280,98) + buf_set_byte(b,21281,97) + buf_set_byte(b,21282,116) + buf_set_byte(b,21283,99) + buf_set_byte(b,21284,104) + buf_set_byte(b,21285,57) + buf_set_byte(b,21286,0) + buf_set_byte(b,21296,98) + buf_set_byte(b,21297,97) + buf_set_byte(b,21298,116) + buf_set_byte(b,21299,99) + buf_set_byte(b,21300,104) + buf_set_byte(b,21301,57) + buf_set_byte(b,21302,0) + buf_set_byte(b,21312,103) + buf_set_byte(b,21313,115) + buf_set_byte(b,21314,95) + buf_set_byte(b,21315,103) + buf_set_byte(b,21316,114) + buf_set_byte(b,21317,101) + buf_set_byte(b,21318,101) + buf_set_byte(b,21319,110) + buf_set_byte(b,21320,99) + buf_set_byte(b,21321,104) + buf_set_byte(b,21322,97) + buf_set_byte(b,21323,116) + buf_set_byte(b,21324,95) + buf_set_byte(b,21325,100) + buf_set_byte(b,21326,101) + buf_set_byte(b,21327,120) + buf_set_byte(b,21328,95) + buf_set_byte(b,21329,115) + buf_set_byte(b,21330,112) + buf_set_byte(b,21331,111) + buf_set_byte(b,21332,116) + buf_set_byte(b,21333,95) + buf_set_byte(b,21334,99) + buf_set_byte(b,21335,111) + buf_set_byte(b,21336,115) + buf_set_byte(b,21337,116) + buf_set_byte(b,21338,115) + buf_set_byte(b,21339,46) + buf_set_byte(b,21340,101) + buf_set_byte(b,21341,108) + buf_set_byte(b,21342,102) + buf_set_byte(b,21343,0) + wr64(b,21408,6) + wr64(b,21416,6) + wr64(b,21424,31) in
  b;

effect(mmap)
fn init_b_9(b:int) -> int =
  let z = buf_set_byte(b,21440,98) + buf_set_byte(b,21441,97) + buf_set_byte(b,21442,116) + buf_set_byte(b,21443,99) + buf_set_byte(b,21444,104) + buf_set_byte(b,21445,49) + buf_set_byte(b,21446,48) + buf_set_byte(b,21447,0) + buf_set_byte(b,21456,98) + buf_set_byte(b,21457,97) + buf_set_byte(b,21458,116) + buf_set_byte(b,21459,99) + buf_set_byte(b,21460,104) + buf_set_byte(b,21461,49) + buf_set_byte(b,21462,48) + buf_set_byte(b,21463,0) + buf_set_byte(b,21472,103) + buf_set_byte(b,21473,115) + buf_set_byte(b,21474,95) + buf_set_byte(b,21475,103) + buf_set_byte(b,21476,114) + buf_set_byte(b,21477,101) + buf_set_byte(b,21478,101) + buf_set_byte(b,21479,110) + buf_set_byte(b,21480,99) + buf_set_byte(b,21481,104) + buf_set_byte(b,21482,97) + buf_set_byte(b,21483,116) + buf_set_byte(b,21484,95) + buf_set_byte(b,21485,115) + buf_set_byte(b,21486,111) + buf_set_byte(b,21487,108) + buf_set_byte(b,21488,118) + buf_set_byte(b,21489,101) + buf_set_byte(b,21490,110) + buf_set_byte(b,21491,99) + buf_set_byte(b,21492,121) + buf_set_byte(b,21493,95) + buf_set_byte(b,21494,109) + buf_set_byte(b,21495,101) + buf_set_byte(b,21496,114) + buf_set_byte(b,21497,107) + buf_set_byte(b,21498,108) + buf_set_byte(b,21499,101) + buf_set_byte(b,21500,95) + buf_set_byte(b,21501,115) + buf_set_byte(b,21502,117) + buf_set_byte(b,21503,109) + buf_set_byte(b,21504,46) + buf_set_byte(b,21505,101) + buf_set_byte(b,21506,108) + buf_set_byte(b,21507,102) + buf_set_byte(b,21508,0) + wr64(b,21568,7) + wr64(b,21576,7) + wr64(b,21584,36) in
  b;

effect(mmap)
fn init_b_10(b:int) -> int =
  let z = buf_set_byte(b,21600,98) + buf_set_byte(b,21601,97) + buf_set_byte(b,21602,116) + buf_set_byte(b,21603,99) + buf_set_byte(b,21604,104) + buf_set_byte(b,21605,49) + buf_set_byte(b,21606,49) + buf_set_byte(b,21607,0) + buf_set_byte(b,21616,98) + buf_set_byte(b,21617,97) + buf_set_byte(b,21618,116) + buf_set_byte(b,21619,99) + buf_set_byte(b,21620,104) + buf_set_byte(b,21621,49) + buf_set_byte(b,21622,49) + buf_set_byte(b,21623,0) + buf_set_byte(b,21632,103) + buf_set_byte(b,21633,115) + buf_set_byte(b,21634,95) + buf_set_byte(b,21635,103) + buf_set_byte(b,21636,114) + buf_set_byte(b,21637,101) + buf_set_byte(b,21638,101) + buf_set_byte(b,21639,110) + buf_set_byte(b,21640,99) + buf_set_byte(b,21641,104) + buf_set_byte(b,21642,97) + buf_set_byte(b,21643,116) + buf_set_byte(b,21644,95) + buf_set_byte(b,21645,116) + buf_set_byte(b,21646,111) + buf_set_byte(b,21647,116) + buf_set_byte(b,21648,112) + buf_set_byte(b,21649,46) + buf_set_byte(b,21650,101) + buf_set_byte(b,21651,108) + buf_set_byte(b,21652,102) + buf_set_byte(b,21653,0) + wr64(b,21728,7) + wr64(b,21736,7) + wr64(b,21744,21) in
  b;

effect(mmap)
fn init_b_11(b:int) -> int =
  let z = buf_set_byte(b,21760,98) + buf_set_byte(b,21761,97) + buf_set_byte(b,21762,116) + buf_set_byte(b,21763,99) + buf_set_byte(b,21764,104) + buf_set_byte(b,21765,49) + buf_set_byte(b,21766,50) + buf_set_byte(b,21767,0) + buf_set_byte(b,21776,98) + buf_set_byte(b,21777,97) + buf_set_byte(b,21778,116) + buf_set_byte(b,21779,99) + buf_set_byte(b,21780,104) + buf_set_byte(b,21781,49) + buf_set_byte(b,21782,50) + buf_set_byte(b,21783,0) + buf_set_byte(b,21792,103) + buf_set_byte(b,21793,115) + buf_set_byte(b,21794,95) + buf_set_byte(b,21795,103) + buf_set_byte(b,21796,114) + buf_set_byte(b,21797,101) + buf_set_byte(b,21798,101) + buf_set_byte(b,21799,110) + buf_set_byte(b,21800,99) + buf_set_byte(b,21801,104) + buf_set_byte(b,21802,97) + buf_set_byte(b,21803,116) + buf_set_byte(b,21804,95) + buf_set_byte(b,21805,99) + buf_set_byte(b,21806,114) + buf_set_byte(b,21807,121) + buf_set_byte(b,21808,112) + buf_set_byte(b,21809,116) + buf_set_byte(b,21810,111) + buf_set_byte(b,21811,95) + buf_set_byte(b,21812,115) + buf_set_byte(b,21813,116) + buf_set_byte(b,21814,114) + buf_set_byte(b,21815,101) + buf_set_byte(b,21816,97) + buf_set_byte(b,21817,109) + buf_set_byte(b,21818,46) + buf_set_byte(b,21819,101) + buf_set_byte(b,21820,108) + buf_set_byte(b,21821,102) + buf_set_byte(b,21822,0) + wr64(b,21888,7) + wr64(b,21896,7) + wr64(b,21904,30) in
  b;

effect(mmap)
fn init_b_12(b:int) -> int =
  let z = buf_set_byte(b,21920,98) + buf_set_byte(b,21921,97) + buf_set_byte(b,21922,116) + buf_set_byte(b,21923,99) + buf_set_byte(b,21924,104) + buf_set_byte(b,21925,49) + buf_set_byte(b,21926,51) + buf_set_byte(b,21927,0) + buf_set_byte(b,21936,98) + buf_set_byte(b,21937,97) + buf_set_byte(b,21938,116) + buf_set_byte(b,21939,99) + buf_set_byte(b,21940,104) + buf_set_byte(b,21941,49) + buf_set_byte(b,21942,51) + buf_set_byte(b,21943,0) + buf_set_byte(b,21952,103) + buf_set_byte(b,21953,115) + buf_set_byte(b,21954,95) + buf_set_byte(b,21955,103) + buf_set_byte(b,21956,114) + buf_set_byte(b,21957,101) + buf_set_byte(b,21958,101) + buf_set_byte(b,21959,110) + buf_set_byte(b,21960,99) + buf_set_byte(b,21961,104) + buf_set_byte(b,21962,97) + buf_set_byte(b,21963,116) + buf_set_byte(b,21964,95) + buf_set_byte(b,21965,103) + buf_set_byte(b,21966,117) + buf_set_byte(b,21967,97) + buf_set_byte(b,21968,114) + buf_set_byte(b,21969,100) + buf_set_byte(b,21970,95) + buf_set_byte(b,21971,104) + buf_set_byte(b,21972,117) + buf_set_byte(b,21973,98) + buf_set_byte(b,21974,95) + buf_set_byte(b,21975,108) + buf_set_byte(b,21976,97) + buf_set_byte(b,21977,119) + buf_set_byte(b,21978,115) + buf_set_byte(b,21979,46) + buf_set_byte(b,21980,101) + buf_set_byte(b,21981,108) + buf_set_byte(b,21982,102) + buf_set_byte(b,21983,0) + wr64(b,22048,7) + wr64(b,22056,7) + wr64(b,22064,31) in
  b;

effect(mmap)
fn init_b_13(b:int) -> int =
  let z = buf_set_byte(b,22080,98) + buf_set_byte(b,22081,97) + buf_set_byte(b,22082,116) + buf_set_byte(b,22083,99) + buf_set_byte(b,22084,104) + buf_set_byte(b,22085,49) + buf_set_byte(b,22086,52) + buf_set_byte(b,22087,0) + buf_set_byte(b,22096,98) + buf_set_byte(b,22097,97) + buf_set_byte(b,22098,116) + buf_set_byte(b,22099,99) + buf_set_byte(b,22100,104) + buf_set_byte(b,22101,49) + buf_set_byte(b,22102,52) + buf_set_byte(b,22103,0) + buf_set_byte(b,22112,103) + buf_set_byte(b,22113,115) + buf_set_byte(b,22114,95) + buf_set_byte(b,22115,103) + buf_set_byte(b,22116,114) + buf_set_byte(b,22117,101) + buf_set_byte(b,22118,101) + buf_set_byte(b,22119,110) + buf_set_byte(b,22120,99) + buf_set_byte(b,22121,104) + buf_set_byte(b,22122,97) + buf_set_byte(b,22123,116) + buf_set_byte(b,22124,95) + buf_set_byte(b,22125,104) + buf_set_byte(b,22126,116) + buf_set_byte(b,22127,116) + buf_set_byte(b,22128,112) + buf_set_byte(b,22129,95) + buf_set_byte(b,22130,115) + buf_set_byte(b,22131,101) + buf_set_byte(b,22132,114) + buf_set_byte(b,22133,118) + buf_set_byte(b,22134,105) + buf_set_byte(b,22135,99) + buf_set_byte(b,22136,101) + buf_set_byte(b,22137,46) + buf_set_byte(b,22138,101) + buf_set_byte(b,22139,108) + buf_set_byte(b,22140,102) + buf_set_byte(b,22141,0) + wr64(b,22208,7) + wr64(b,22216,7) + wr64(b,22224,29) in
  b;

effect(mmap)
fn init_b_14(b:int) -> int =
  let z = buf_set_byte(b,22240,98) + buf_set_byte(b,22241,97) + buf_set_byte(b,22242,116) + buf_set_byte(b,22243,99) + buf_set_byte(b,22244,104) + buf_set_byte(b,22245,49) + buf_set_byte(b,22246,53) + buf_set_byte(b,22247,0) + buf_set_byte(b,22256,98) + buf_set_byte(b,22257,97) + buf_set_byte(b,22258,116) + buf_set_byte(b,22259,99) + buf_set_byte(b,22260,104) + buf_set_byte(b,22261,49) + buf_set_byte(b,22262,53) + buf_set_byte(b,22263,0) + buf_set_byte(b,22272,103) + buf_set_byte(b,22273,115) + buf_set_byte(b,22274,95) + buf_set_byte(b,22275,103) + buf_set_byte(b,22276,114) + buf_set_byte(b,22277,101) + buf_set_byte(b,22278,101) + buf_set_byte(b,22279,110) + buf_set_byte(b,22280,99) + buf_set_byte(b,22281,104) + buf_set_byte(b,22282,97) + buf_set_byte(b,22283,116) + buf_set_byte(b,22284,95) + buf_set_byte(b,22285,114) + buf_set_byte(b,22286,101) + buf_set_byte(b,22287,115) + buf_set_byte(b,22288,105) + buf_set_byte(b,22289,100) + buf_set_byte(b,22290,101) + buf_set_byte(b,22291,110) + buf_set_byte(b,22292,116) + buf_set_byte(b,22293,95) + buf_set_byte(b,22294,114) + buf_set_byte(b,22295,112) + buf_set_byte(b,22296,99) + buf_set_byte(b,22297,46) + buf_set_byte(b,22298,101) + buf_set_byte(b,22299,108) + buf_set_byte(b,22300,102) + buf_set_byte(b,22301,0) + wr64(b,22368,7) + wr64(b,22376,7) + wr64(b,22384,29) in
  b;

effect(mmap)
fn init_b_15(b:int) -> int =
  let z = buf_set_byte(b,22400,98) + buf_set_byte(b,22401,97) + buf_set_byte(b,22402,116) + buf_set_byte(b,22403,99) + buf_set_byte(b,22404,104) + buf_set_byte(b,22405,49) + buf_set_byte(b,22406,54) + buf_set_byte(b,22407,0) + buf_set_byte(b,22416,98) + buf_set_byte(b,22417,97) + buf_set_byte(b,22418,116) + buf_set_byte(b,22419,99) + buf_set_byte(b,22420,104) + buf_set_byte(b,22421,49) + buf_set_byte(b,22422,54) + buf_set_byte(b,22423,0) + buf_set_byte(b,22432,103) + buf_set_byte(b,22433,115) + buf_set_byte(b,22434,95) + buf_set_byte(b,22435,103) + buf_set_byte(b,22436,114) + buf_set_byte(b,22437,101) + buf_set_byte(b,22438,101) + buf_set_byte(b,22439,110) + buf_set_byte(b,22440,99) + buf_set_byte(b,22441,104) + buf_set_byte(b,22442,97) + buf_set_byte(b,22443,116) + buf_set_byte(b,22444,95) + buf_set_byte(b,22445,103) + buf_set_byte(b,22446,101) + buf_set_byte(b,22447,111) + buf_set_byte(b,22448,95) + buf_set_byte(b,22449,114) + buf_set_byte(b,22450,101) + buf_set_byte(b,22451,103) + buf_set_byte(b,22452,105) + buf_set_byte(b,22453,111) + buf_set_byte(b,22454,110) + buf_set_byte(b,22455,46) + buf_set_byte(b,22456,101) + buf_set_byte(b,22457,108) + buf_set_byte(b,22458,102) + buf_set_byte(b,22459,0) + wr64(b,22528,7) + wr64(b,22536,7) + wr64(b,22544,27) in
  b;

effect(mmap)
fn init_b_16(b:int) -> int =
  let z = buf_set_byte(b,22560,98) + buf_set_byte(b,22561,97) + buf_set_byte(b,22562,116) + buf_set_byte(b,22563,99) + buf_set_byte(b,22564,104) + buf_set_byte(b,22565,49) + buf_set_byte(b,22566,55) + buf_set_byte(b,22567,0) + buf_set_byte(b,22576,98) + buf_set_byte(b,22577,97) + buf_set_byte(b,22578,116) + buf_set_byte(b,22579,99) + buf_set_byte(b,22580,104) + buf_set_byte(b,22581,49) + buf_set_byte(b,22582,55) + buf_set_byte(b,22583,0) + buf_set_byte(b,22592,103) + buf_set_byte(b,22593,115) + buf_set_byte(b,22594,95) + buf_set_byte(b,22595,103) + buf_set_byte(b,22596,114) + buf_set_byte(b,22597,101) + buf_set_byte(b,22598,101) + buf_set_byte(b,22599,110) + buf_set_byte(b,22600,99) + buf_set_byte(b,22601,104) + buf_set_byte(b,22602,97) + buf_set_byte(b,22603,116) + buf_set_byte(b,22604,95) + buf_set_byte(b,22605,101) + buf_set_byte(b,22606,120) + buf_set_byte(b,22607,97) + buf_set_byte(b,22608,99) + buf_set_byte(b,22609,116) + buf_set_byte(b,22610,95) + buf_set_byte(b,22611,97) + buf_set_byte(b,22612,109) + buf_set_byte(b,22613,111) + buf_set_byte(b,22614,117) + buf_set_byte(b,22615,110) + buf_set_byte(b,22616,116) + buf_set_byte(b,22617,46) + buf_set_byte(b,22618,101) + buf_set_byte(b,22619,108) + buf_set_byte(b,22620,102) + buf_set_byte(b,22621,0) + wr64(b,22688,7) + wr64(b,22696,7) + wr64(b,22704,29) in
  b;

effect(mmap)
fn init_b_17(b:int) -> int =
  let z = buf_set_byte(b,22720,98) + buf_set_byte(b,22721,97) + buf_set_byte(b,22722,116) + buf_set_byte(b,22723,99) + buf_set_byte(b,22724,104) + buf_set_byte(b,22725,49) + buf_set_byte(b,22726,56) + buf_set_byte(b,22727,0) + buf_set_byte(b,22736,98) + buf_set_byte(b,22737,97) + buf_set_byte(b,22738,116) + buf_set_byte(b,22739,99) + buf_set_byte(b,22740,104) + buf_set_byte(b,22741,49) + buf_set_byte(b,22742,56) + buf_set_byte(b,22743,0) + buf_set_byte(b,22752,103) + buf_set_byte(b,22753,115) + buf_set_byte(b,22754,95) + buf_set_byte(b,22755,103) + buf_set_byte(b,22756,114) + buf_set_byte(b,22757,101) + buf_set_byte(b,22758,101) + buf_set_byte(b,22759,110) + buf_set_byte(b,22760,99) + buf_set_byte(b,22761,104) + buf_set_byte(b,22762,97) + buf_set_byte(b,22763,116) + buf_set_byte(b,22764,95) + buf_set_byte(b,22765,100) + buf_set_byte(b,22766,105) + buf_set_byte(b,22767,97) + buf_set_byte(b,22768,103) + buf_set_byte(b,22769,95) + buf_set_byte(b,22770,114) + buf_set_byte(b,22771,101) + buf_set_byte(b,22772,100) + buf_set_byte(b,22773,97) + buf_set_byte(b,22774,99) + buf_set_byte(b,22775,116) + buf_set_byte(b,22776,46) + buf_set_byte(b,22777,101) + buf_set_byte(b,22778,108) + buf_set_byte(b,22779,102) + buf_set_byte(b,22780,0) + wr64(b,22848,7) + wr64(b,22856,7) + wr64(b,22864,28) in
  b;

effect(mmap)
fn init_b_18(b:int) -> int =
  let z = buf_set_byte(b,22880,98) + buf_set_byte(b,22881,97) + buf_set_byte(b,22882,116) + buf_set_byte(b,22883,99) + buf_set_byte(b,22884,104) + buf_set_byte(b,22885,49) + buf_set_byte(b,22886,57) + buf_set_byte(b,22887,0) + buf_set_byte(b,22896,98) + buf_set_byte(b,22897,97) + buf_set_byte(b,22898,116) + buf_set_byte(b,22899,99) + buf_set_byte(b,22900,104) + buf_set_byte(b,22901,49) + buf_set_byte(b,22902,57) + buf_set_byte(b,22903,0) + buf_set_byte(b,22912,103) + buf_set_byte(b,22913,115) + buf_set_byte(b,22914,95) + buf_set_byte(b,22915,103) + buf_set_byte(b,22916,114) + buf_set_byte(b,22917,101) + buf_set_byte(b,22918,101) + buf_set_byte(b,22919,110) + buf_set_byte(b,22920,99) + buf_set_byte(b,22921,104) + buf_set_byte(b,22922,97) + buf_set_byte(b,22923,116) + buf_set_byte(b,22924,95) + buf_set_byte(b,22925,98) + buf_set_byte(b,22926,111) + buf_set_byte(b,22927,116) + buf_set_byte(b,22928,95) + buf_set_byte(b,22929,115) + buf_set_byte(b,22930,99) + buf_set_byte(b,22931,111) + buf_set_byte(b,22932,112) + buf_set_byte(b,22933,101) + buf_set_byte(b,22934,115) + buf_set_byte(b,22935,46) + buf_set_byte(b,22936,101) + buf_set_byte(b,22937,108) + buf_set_byte(b,22938,102) + buf_set_byte(b,22939,0) + wr64(b,23008,7) + wr64(b,23016,7) + wr64(b,23024,27) in
  b;

effect(mmap)
fn init_b_19(b:int) -> int =
  let z = buf_set_byte(b,23040,98) + buf_set_byte(b,23041,97) + buf_set_byte(b,23042,116) + buf_set_byte(b,23043,99) + buf_set_byte(b,23044,104) + buf_set_byte(b,23045,50) + buf_set_byte(b,23046,48) + buf_set_byte(b,23047,0) + buf_set_byte(b,23056,98) + buf_set_byte(b,23057,97) + buf_set_byte(b,23058,116) + buf_set_byte(b,23059,99) + buf_set_byte(b,23060,104) + buf_set_byte(b,23061,50) + buf_set_byte(b,23062,48) + buf_set_byte(b,23063,0) + buf_set_byte(b,23072,103) + buf_set_byte(b,23073,115) + buf_set_byte(b,23074,95) + buf_set_byte(b,23075,103) + buf_set_byte(b,23076,114) + buf_set_byte(b,23077,101) + buf_set_byte(b,23078,101) + buf_set_byte(b,23079,110) + buf_set_byte(b,23080,99) + buf_set_byte(b,23081,104) + buf_set_byte(b,23082,97) + buf_set_byte(b,23083,116) + buf_set_byte(b,23084,95) + buf_set_byte(b,23085,110) + buf_set_byte(b,23086,101) + buf_set_byte(b,23087,116) + buf_set_byte(b,23088,103) + buf_set_byte(b,23089,117) + buf_set_byte(b,23090,97) + buf_set_byte(b,23091,114) + buf_set_byte(b,23092,100) + buf_set_byte(b,23093,46) + buf_set_byte(b,23094,101) + buf_set_byte(b,23095,108) + buf_set_byte(b,23096,102) + buf_set_byte(b,23097,0) + wr64(b,23168,7) + wr64(b,23176,7) + wr64(b,23184,25) in
  b;
